import { databaseBusy } from '../db/busy.js';
import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { and, count, eq, inArray, lt, sql } from 'drizzle-orm';
import { db } from '../db.js';
import { jwtSecret, otpConfig } from '../config.js';
import { businesses, emailVerifications, users } from '../db/schema.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { EmailDeliveryError, sendPasswordResetEmail, sendVerificationEmail } from '../services/email.js';
import { createOtp, hashOtp, matchesOtp } from '../services/otp.js';
import { PASSWORD_RULE, PHONE_PATTERN, normalizeEmail, validEmail, validPassword } from '../validators/account.js';

const router = Router();
const limiter = limit => rateLimit({
  windowMs: 15 * 60 * 1000, limit, standardHeaders: true, legacyHeaders: false,
  message: { code: 'AUTH_RATE_LIMIT', message: 'Terlalu banyak percobaan. Coba lagi dalam beberapa menit.' },
});
const authLimiter = limiter(20);
const verifyLimiter = limiter(40);
const resendLimiter = limiter(10);
const ACCOUNT_TYPES = ['konsumen', 'pelaku'];

const signToken = user => jwt.sign(
  { id: user.id, role: user.role, version: user.token_version ?? 0 }, jwtSecret(), { expiresIn: '7d' },
);

function authError(status, code, message, fields = {}) {
  return Object.assign(new Error(message), { status, code, fields });
}

function respondError(res, error, email, retryAction = 'resend-otp') {
  if ((error.cause?.code ?? error.code) === '23505') {
    return res.status(409).json({ code: 'ACCOUNT_EXISTS', message: 'Nomor HP atau email sudah terdaftar. Login atau kirim ulang OTP.' });
  }
  if (error.status) {
    if (error.fields?.retry_after) res.set('Retry-After', String(error.fields.retry_after));
    return res.status(error.status).json({
      code: error.code, message: error.message, ...error.fields,
      ...(error instanceof EmailDeliveryError && email ? {
        verification_required: retryAction === 'resend-otp', email, retry_action: retryAction,
        ...(retryAction === 'change-email' ? { message: 'Email baru belum dikirim. Periksa konfigurasi SMTP, lalu ulangi perubahan email.' } : {}),
      } : {}),
    });
  }
  if (databaseBusy(error, res)) return;
  console.error('Auth request failed:', error.cause?.code ?? error.code ?? error.name);
  return res.status(500).json({ message: 'Terjadi kesalahan server' });
}

function verificationResponse(email, message = 'Kode verifikasi telah dikirim. Periksa inbox dan folder spam.') {
  const config = otpConfig();
  return { message, verification_required: true, email, expires_in: config.ttlSeconds, resend_after: config.resendSeconds };
}

// Coordinate uniqueness across the users and pending email-change tables, including separate processes.
const lockEmail = (tx, email) => tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 0))`);

async function pruneExpiredReservation(email) {
  // Clean expired reservations before locking any user, so deleting another user's old challenge cannot deadlock.
  await db.transaction(async tx => {
    await lockEmail(tx, email);
    await tx.delete(emailVerifications).where(and(eq(emailVerifications.email, email), lt(emailVerifications.expires_at, new Date())));
  });
}

function assertCurrentSession(user, session) {
  if (!user || user.token_version !== session.token_version) throw authError(401, 'SESSION_EXPIRED', 'Sesi tidak valid, silakan login ulang');
  if (user.suspended_at) throw authError(403, 'ACCOUNT_SUSPENDED', 'Akun ditangguhkan');
}

// Callers lock target email, then the user, then its challenge. Password/logout only need the user lock.
async function issueChallenge(tx, user, email, purpose) {
  const config = otpConfig();
  const [existing] = await tx.select().from(emailVerifications).where(eq(emailVerifications.user_id, user.id)).for('update');
  if (existing && existing.resend_available_at.getTime() > Date.now()) {
    throw authError(429, 'OTP_COOLDOWN', 'Tunggu sebelum mengirim ulang OTP.', {
      retry_after: Math.ceil((existing.resend_available_at.getTime() - Date.now()) / 1000),
    });
  }
  let otp = createOtp();
  let codeHash = hashOtp({ userId: user.id, email, purpose, otp });
  while (codeHash === existing?.code_hash) {
    otp = createOtp();
    codeHash = hashOtp({ userId: user.id, email, purpose, otp });
  }
  const now = Date.now();
  const challenge = {
    user_id: user.id, email, purpose,
    code_hash: codeHash,
    expires_at: new Date(now + config.ttlSeconds * 1000),
    resend_available_at: new Date(now + config.resendSeconds * 1000),
    attempts: 0,
  };
  await tx.insert(emailVerifications).values(challenge).onConflictDoUpdate({ target: emailVerifications.user_id, set: challenge });
  // SMTP failure rolls back the new challenge, preserving the old one. Transport timeouts bound the lock.
  const deliver = purpose === 'password_reset' ? sendPasswordResetEmail : sendVerificationEmail;
  await deliver({ email, otp, expiresInSeconds: config.ttlSeconds });
}

// Navigation is derived from persisted roles/account type, never client claims.
export async function profileOf(user) {
  const { id, name, phone, email, email_verified_at, role, created_at } = user;
  const safe = { id, name, phone, email, email_verified_at, email_verified: Boolean(email_verified_at), role, created_at };
  const [{ businessCount }] = await db.select({ businessCount: count() }).from(businesses).where(eq(businesses.owner_id, user.id));
  let accountType = ACCOUNT_TYPES.includes(user.account_type) ? user.account_type : 'konsumen';
  if (businessCount > 0 && accountType !== 'pelaku') {
    accountType = 'pelaku';
    await db.update(users).set({ account_type: 'pelaku' }).where(eq(users.id, user.id));
  }
  // pengguna selalu masuk ke beranda; pendaftaran usaha dimulai dari tombol "Daftarkan Usaha" di sana
  const landing = user.role === 'admin' ? '/admin' : accountType === 'konsumen' ? '/akun' : '/';
  return { ...safe, account_type: accountType, business_count: businessCount, landing };
}

router.post('/register', authLimiter, async (req, res) => {
  const { password } = req.body ?? {};
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = normalizeEmail(req.body?.email);
  if (req.body?.consent !== true) return res.status(400).json({ message: 'Setujui syarat dan pengelolaan data pribadi untuk membuat akun.' });
  const consent = { consent_at: new Date(), consent_version: '2026-12-18' };
  // Semua pendaftaran publik membuat akun konsumen. Status pelaku usaha diberikan setelah usaha didaftarkan.
  const accountType = 'konsumen';
  if (!name || name.length > 100 || !PHONE_PATTERN.test(phone) || !validEmail(email)) {
    return res.status(400).json({ message: 'Nama, nomor HP, dan email yang valid wajib diisi' });
  }
  if (!validPassword(password)) return res.status(400).json({ message: PASSWORD_RULE });
  try {
    const hash = await bcrypt.hash(password, 10);
    await pruneExpiredReservation(email);
    const user = await db.transaction(async tx => {
      await lockEmail(tx, email);
      const [pendingUser] = await tx.select().from(users).where(eq(users.phone, phone)).for('update');
      if (pendingUser && (!pendingUser.email || pendingUser.email_verified_at || pendingUser.suspended_at
        || !(await bcrypt.compare(password, pendingUser.password)))) {
        throw authError(409, 'ACCOUNT_EXISTS', 'Nomor HP atau email sudah terdaftar. Login atau kirim ulang OTP.');
      }
      const [reserved] = await tx.select({ id: emailVerifications.user_id }).from(emailVerifications).where(eq(emailVerifications.email, email));
      if (reserved && reserved.id !== pendingUser?.id) throw authError(409, 'ACCOUNT_EXISTS', 'Email sedang menunggu verifikasi akun lain');
      const [emailOwner] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email));
      if (emailOwner && emailOwner.id !== pendingUser?.id) throw authError(409, 'ACCOUNT_EXISTS', 'Email sudah terdaftar');
      if (pendingUser) {
        const [previous] = await tx.select().from(emailVerifications).where(eq(emailVerifications.user_id, pendingUser.id));
        if (previous?.resend_available_at.getTime() > Date.now()) {
          throw authError(429, 'OTP_COOLDOWN', 'Tunggu sebelum memperbarui email atau mengirim ulang OTP.', {
            retry_after: Math.ceil((previous.resend_available_at.getTime() - Date.now()) / 1000),
          });
        }
        if (pendingUser.email !== email) {
          await tx.delete(emailVerifications).where(eq(emailVerifications.user_id, pendingUser.id));
          const [corrected] = await tx.update(users).set({ email, account_type: accountType, ...consent }).where(eq(users.id, pendingUser.id)).returning();
          return corrected;
        }
        // Correct credentials recover SMTP failures or an expired signup; public signup remains a consumer account.
        const [updatedPending] = await tx.update(users).set({ account_type: accountType, ...consent }).where(eq(users.id, pendingUser.id)).returning();
        return updatedPending;
      }
      const [created] = await tx.insert(users).values({ name, phone, email, password: hash, account_type: accountType, ...consent }).returning();
      return created;
    });
    // Keep the pending account on SMTP failure so /resend-otp can recover it.
    await db.transaction(async tx => {
      await lockEmail(tx, email);
      const [locked] = await tx.select().from(users).where(eq(users.id, user.id)).for('update');
      if (!locked || locked.email !== email || locked.email_verified_at || locked.suspended_at) {
        throw authError(409, 'ACCOUNT_CHANGED', 'Status pendaftaran berubah. Login atau coba lagi dengan data terbaru.');
      }
      await issueChallenge(tx, locked, email, 'signup');
    });
    return res.status(201).json(verificationResponse(email));
  } catch (error) {
    return respondError(res, error, email);
  }
});

router.post('/resend-otp', resendLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!validEmail(email)) return res.status(400).json({ message: 'Email tidak valid' });
  try {
    const [pending] = await db.select().from(emailVerifications).where(eq(emailVerifications.email, email));
    const [account] = await db.select().from(users).where(pending ? eq(users.id, pending.user_id) : eq(users.email, email));
    if (account && !account.suspended_at) {
      await db.transaction(async tx => {
        await lockEmail(tx, email);
        const [user] = await tx.select().from(users).where(eq(users.id, account.id)).for('update');
        if (!user || user.suspended_at) return;
        const [challenge] = await tx.select().from(emailVerifications).where(eq(emailVerifications.user_id, user.id));
        if (challenge?.email === email && challenge.purpose === 'email_change') {
          await issueChallenge(tx, user, email, 'email_change');
        } else if (user.email === email && !user.email_verified_at) {
          await issueChallenge(tx, user, email, 'signup');
        }
      });
    }
    return res.status(202).json(verificationResponse(email, 'Jika email menunggu verifikasi, kode OTP telah dikirim.'));
  } catch (error) {
    return respondError(res, error, email);
  }
});

router.post('/forgot-password', resendLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!validEmail(email)) return res.status(400).json({ message: 'Email tidak valid' });
  try {
    const [account] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    // Respons selalu sama agar alamat email terdaftar tidak dapat ditebak.
    if (account && account.email_verified_at && !account.suspended_at) {
      await db.transaction(async tx => {
        await lockEmail(tx, email);
        const [user] = await tx.select().from(users).where(eq(users.id, account.id)).for('update');
        if (user?.email === email && user.email_verified_at && !user.suspended_at) {
          await issueChallenge(tx, user, email, 'password_reset');
        }
      });
    }
    return res.status(202).json({ message: 'Jika email terdaftar dan terverifikasi, kode pemulihan akan dikirim. Periksa inbox dan folder spam.' });
  } catch (error) {
    return respondError(res, error, email, 'forgot-password');
  }
});

router.post('/verify-otp', verifyLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const otp = req.body?.otp;
  if (!validEmail(email) || typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
    return res.status(400).json({ code: 'OTP_INVALID', message: 'Isi email dan kode OTP enam digit yang valid' });
  }
  try {
    const [pending] = await db.select().from(emailVerifications).where(eq(emailVerifications.email, email));
    if (!pending) return res.status(400).json({ code: 'OTP_INVALID', message: 'Kode OTP tidak valid atau sudah digunakan' });
    const result = await db.transaction(async tx => {
      await lockEmail(tx, email);
      const [user] = await tx.select().from(users).where(eq(users.id, pending.user_id)).for('update');
      const [challenge] = await tx.select().from(emailVerifications)
        .where(and(eq(emailVerifications.user_id, pending.user_id), eq(emailVerifications.email, email))).for('update');
      if (!user || !challenge) return { error: authError(400, 'OTP_INVALID', 'Kode OTP tidak valid atau sudah digunakan') };
      if (user.suspended_at) return { error: authError(403, 'ACCOUNT_SUSPENDED', 'Akun ditangguhkan') };
      if (challenge.expires_at.getTime() <= Date.now()) return { error: authError(400, 'OTP_EXPIRED', 'Kode OTP kedaluwarsa. Kirim ulang OTP.') };
      if (challenge.attempts >= otpConfig().maxAttempts) {
        return { error: authError(429, 'OTP_ATTEMPTS_EXCEEDED', 'Batas percobaan OTP tercapai. Kirim ulang OTP.') };
      }
      if (!matchesOtp(challenge, otp)) {
        const attempts = challenge.attempts + 1;
        await tx.update(emailVerifications).set({ attempts }).where(eq(emailVerifications.user_id, user.id));
        return { error: attempts >= otpConfig().maxAttempts
          ? authError(429, 'OTP_ATTEMPTS_EXCEEDED', 'Batas percobaan OTP tercapai. Kirim ulang OTP.')
          : authError(400, 'OTP_INVALID', 'Kode OTP tidak valid') };
      }
      if (challenge.purpose === 'password_reset') {
        const nextPassword = req.body?.new_password;
        if (!validPassword(nextPassword)) {
          return { error: authError(400, 'PASSWORD_INVALID', PASSWORD_RULE) };
        }
        if (user.email !== email || !user.email_verified_at) {
          return { error: authError(400, 'OTP_INVALID', 'Kode OTP tidak valid atau sudah digunakan') };
        }
        const [updated] = await tx.update(users).set({
          password: await bcrypt.hash(nextPassword, 10),
          token_version: sql`${users.token_version} + 1`,
        }).where(eq(users.id, user.id)).returning();
        await tx.delete(emailVerifications).where(eq(emailVerifications.user_id, user.id));
        return { reset: true, user: updated };
      }
      if (challenge.purpose === 'signup' && (user.email !== email || user.email_verified_at)) {
        return { error: authError(400, 'OTP_INVALID', 'Kode OTP tidak valid atau sudah digunakan') };
      }
      const [verified] = await tx.update(users).set({
        email, email_verified_at: new Date(),
        ...(challenge.purpose === 'email_change' ? { token_version: sql`${users.token_version} + 1` } : {}),
      }).where(eq(users.id, user.id)).returning();
      await tx.delete(emailVerifications).where(eq(emailVerifications.user_id, user.id));
      return { user: verified };
    });
    if (result.error) return respondError(res, result.error);
    if (result.reset) return res.json({ message: 'Password berhasil direset. Silakan masuk dengan password baru.' });
    return res.json({ token: signToken(result.user), user: await profileOf(result.user) });
  } catch (error) {
    return respondError(res, error);
  }
});

router.post('/login', authLimiter, async (req, res) => {
  const { password } = req.body ?? {};
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const email = normalizeEmail(req.body?.email);
  if ((!email && (!phone || phone.length > 20)) || (email && !validEmail(email))
    || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Nomor HP atau email dan password wajib diisi' });
  }
  try {
    let [user] = await db.select().from(users).where(email ? eq(users.email, email) : eq(users.phone, phone)).limit(1);
    // Keep exact legacy matches. Never guess between duplicate local/international numbers.
    if (!user && !email) {
      const compact = phone.replace(/[ ()-]/g, '');
      if (PHONE_PATTERN.test(compact)) {
        const digits = compact.replace(/^(?:\+?62|0)/, '');
        const matches = await db.select().from(users).where(inArray(users.phone, ['0'+digits, '62'+digits, '+62'+digits])).limit(2);
        if (matches.length === 1) [user] = matches;
      }
    }
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Nomor HP, email, atau password salah' });
    if (user.suspended_at) return res.status(403).json({ message: 'Akun ditangguhkan' });
    // admin dikelola lewat server/.env, jadi tidak pernah diminta verifikasi email/OTP
    if (user.role !== 'admin' && user.email && !user.email_verified_at) {
      return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', message: 'Verifikasi email terlebih dahulu.', verification_required: true, email: user.email });
    }
    // Legacy accounts without an email keep access and can enroll with /change-email.
    return res.json({ token: signToken(user), user: await profileOf(user) });
  } catch (error) {
    return respondError(res, error);
  }
});

router.post('/change-email', authLimiter, requireAuth, async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.current_password;
  if (!validEmail(email) || typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Email baru dan password saat ini wajib diisi' });
  }
  try {
    await pruneExpiredReservation(email);
    await db.transaction(async tx => {
      await lockEmail(tx, email);
      const [user] = await tx.select().from(users).where(eq(users.id, req.user.id)).for('update');
      assertCurrentSession(user, req.user);
      if (!user || !(await bcrypt.compare(password, user.password))) throw authError(401, 'PASSWORD_INVALID', 'Password saat ini salah');
      if (user.email === email) throw authError(409, 'EMAIL_UNCHANGED', 'Email tersebut sudah digunakan oleh akun ini');
      const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email));
      if (existing) throw authError(409, 'ACCOUNT_EXISTS', 'Email sudah terdaftar');
      const [reserved] = await tx.select({ id: emailVerifications.user_id }).from(emailVerifications).where(eq(emailVerifications.email, email));
      if (reserved && reserved.id !== user.id) throw authError(409, 'ACCOUNT_EXISTS', 'Email sedang menunggu verifikasi akun lain');
      await issueChallenge(tx, user, email, 'email_change');
    });
    return res.status(202).json(verificationResponse(email));
  } catch (error) {
    return respondError(res, error, email, 'change-email');
  }
});

router.patch('/password', authLimiter, requireAuth, async (req, res) => {
  const { current_password: currentPassword, password } = req.body ?? {};
  if (!validPassword(password) || typeof currentPassword !== 'string' || !currentPassword || Buffer.byteLength(currentPassword) > 72) {
    return res.status(400).json({ message: `Isi password saat ini dan password baru. ${PASSWORD_RULE}.` });
  }
  try {
    const user = await db.transaction(async tx => {
      const [current] = await tx.select().from(users).where(eq(users.id, req.user.id)).for('update');
      assertCurrentSession(current, req.user);
      if (!current || !(await bcrypt.compare(currentPassword, current.password))) throw authError(401, 'PASSWORD_INVALID', 'Password saat ini salah');
      const [updated] = await tx.update(users).set({ password: await bcrypt.hash(password, 10), token_version: sql`${users.token_version} + 1` })
        .where(eq(users.id, current.id)).returning();
      // Password replacement invalidates pending email changes as well as sessions.
      await tx.delete(emailVerifications).where(eq(emailVerifications.user_id, current.id));
      return updated;
    });
    return res.json({ message: 'Password diperbarui. Sesi lainnya telah dicabut.', token: signToken(user), user: await profileOf(user) });
  } catch (error) {
    return respondError(res, error);
  }
});

router.post('/logout', requireAuth, async (req, res) => {
  try {
    await db.transaction(async tx => {
      const [current] = await tx.select().from(users).where(eq(users.id, req.user.id)).for('update');
      assertCurrentSession(current, req.user);
      await tx.update(users).set({ token_version: sql`${users.token_version} + 1` }).where(eq(users.id, req.user.id));
      await tx.delete(emailVerifications).where(eq(emailVerifications.user_id, req.user.id));
    });
    return res.status(204).end();
  } catch (error) {
    return respondError(res, error);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.user.id));
    if (!user) return res.status(404).json({ message: 'Akun tidak ditemukan' });
    return res.json(await profileOf(user));
  } catch (error) {
    return respondError(res, error);
  }
});

export default router;
