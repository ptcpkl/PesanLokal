import { Router } from 'express';
import { and, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { db, query } from '../db.js';
import { businesses, users } from '../db/schema.js';
import rateLimit from 'express-rate-limit';
import { validateId } from '../middlewares/id.middleware.js';
import { recordBusinessMetrics } from '../businessMetrics.js';
import { requireAuth, requireVerifiedEmail, optionalAuth } from '../middlewares/auth.middleware.js';
import { parseBusiness, PUBLIC_COLUMNS } from '../validators/business.js';
import { parseQuery, searchBusinesses, describe } from '../../../shared/smartSearch.mjs';
import { getSettings, lockSettings, refreshAutoHidden } from '../services/settings.js';
import { transaction } from '../services/adminActivity.js';
import { encryptOwnerData } from '../services/privateOwnerData.js';

const router = Router();
router.param('id', validateId);
const publicLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false });
const reviewLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 5, standardHeaders: true, legacyHeaders: false, message: { message: 'Terlalu banyak mengirim ulasan. Coba lagi nanti.' } });

const locationOf = ({ lat, lng }) => {
  const toNumber = value => typeof value === 'string' && value.trim() ? Number(value) : NaN;
  const coordinates = [toNumber(lat), toNumber(lng)];
  return Math.abs(coordinates[0]) <= 90 && Math.abs(coordinates[1]) <= 180 ? coordinates : null;
};

const distance = `6371 * acos(GREATEST(-1, LEAST(1,
  cos(radians($1)) * cos(radians(latitude)) * cos(radians(longitude) - radians($2)) +
  sin(radians($1)) * sin(radians(latitude))
)))`;

const ratingColumns = `(SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published') AS rating,
  (SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published')::int AS reviews`;

router.get('/', publicLimiter, async (req, res) => {
  const location = locationOf(req.query);
  if (!location) {
    return res.status(400).json({ message: 'Lokasi (lat, lng) tidak valid' });
  }

  // Tampilkan seluruh usaha aktif yang sudah disetujui, tanpa batas radius/jumlah.
  // Lokasi pengguna hanya dipakai untuk mengurutkan hasil dari yang terdekat.
  const { rows } = await query(
    `SELECT ${PUBLIC_COLUMNS}, ${ratingColumns}, ${distance} AS distance_km
     FROM businesses b
     WHERE status = 'approved' AND NOT suspended AND NOT auto_hidden
     ORDER BY distance_km ASC NULLS LAST, id ASC`,
    location
  );
  res.json(rows);
});

router.get('/search', publicLimiter, async (req, res) => {
  const location = locationOf(req.query);
  if (!location) return res.status(400).json({ message: 'Lokasi (lat, lng) tidak valid' });
  const term = String(req.query.q ?? '').trim().slice(0, 100);
  const parsed = parseQuery(term);
  // Jangan batasi hasil pencarian berdasarkan radius; usaha yang lebih jauh
  // tetap ditampilkan dan tetap diurutkan berdasarkan jarak dari titik pengguna.
  const { rows } = await query(
    `SELECT ${PUBLIC_COLUMNS}, ${ratingColumns}, ${distance} AS distance_km
     FROM businesses b WHERE status = 'approved' AND NOT suspended AND NOT auto_hidden
     ORDER BY distance_km, id LIMIT 500`, location
  );
  const { results, sortedBy, areaMatchedByAddress } = searchBusinesses(rows, parsed, location, { limit: 100 });
  if (term) {
    await recordBusinessMetrics(results.map(({ biz }) => biz.id), 'search')
      .catch(error => console.error('Search metrics failed:', error.code || error.name));
  }
  res.json({
    parsed: { ...parsed, chips: describe(parsed), sortedBy, areaMatchedByAddress },
    results: results.map((r) => ({ ...r.biz, distance_km: r.dist, why: r.why })),
  });
});

// daftarkan usaha baru — status awal pending (PRD F10)
router.post('/', requireAuth, requireVerifiedEmail, async (req, res) => {
  if (req.user.role === 'admin') return res.status(403).json({ message: 'Akun admin tidak dapat mendaftarkan usaha. Gunakan akun pelaku usaha.' });
  const [existingBusiness] = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.owner_id, req.user.id)).limit(1);
  if (existingBusiness) return res.status(409).json({ message: 'Akun ini sudah memiliki usaha. Kelola menu dari Dashboard Usaha.' });
  const settings = await getSettings();
  const { errors, values } = parseBusiness(req.body, { strict: settings.strict });
  if (!/^\d{16}$/.test(values.owner_nik ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(values.owner_birth_date ?? '') || !values.owner_address || !values.owner_id_doc || !values.owner_face_doc) {
    errors.push('Foto KTP, foto wajah, NIK, tanggal lahir, dan alamat pemilik wajib dilengkapi.');
  }
  if (values.owner_birth_date) {
    const birth = new Date(values.owner_birth_date);
    if (!Number.isFinite(birth.getTime()) || birth.toISOString().slice(0, 10) !== values.owner_birth_date || birth >= new Date()) errors.push('Tanggal lahir pemilik tidak valid.');
  }
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  const business = await db.transaction(async tx => {
    // Email verification is not evidence that a business owner has been vetted.
    // Trust requires an active business explicitly approved by an administrator.
    const [trusted] = settings.autoPub ? await tx.select({ id: businesses.id }).from(businesses).where(and(
      eq(businesses.owner_id, req.user.id), eq(businesses.status, 'approved'), isNotNull(businesses.reviewed_by),
      eq(businesses.suspended, false), eq(businesses.auto_hidden, false),
    )).limit(1) : [];
    const [created] = await tx.insert(businesses).values({
      ...values,
      owner_id_doc: encryptOwnerData(values.owner_id_doc), owner_face_doc: encryptOwnerData(values.owner_face_doc),
      owner_nik: encryptOwnerData(values.owner_nik), owner_birth_date: encryptOwnerData(values.owner_birth_date), owner_address: encryptOwnerData(values.owner_address),
      owner_id: req.user.id, status: trusted ? 'approved' : 'pending',
      reviewed_at: trusted ? new Date() : null,
    }).returning({
      id: businesses.id, status: businesses.status, created_at: businesses.created_at,
    });
    await tx.update(users).set({ account_type: 'pelaku' })
      .where(and(eq(users.id, req.user.id), ne(users.account_type, 'pelaku')));
    return created;
  });
  res.status(201).json(business);
});

// perbarui daftar menu tanpa mengubah status verifikasi usaha
router.patch('/:id/menu', requireAuth, async (req, res) => {
  const menu = req.body?.menu;
  if (!Array.isArray(menu) || menu.length > 50) return res.status(400).json({ message: 'Daftar menu tidak valid (maksimal 50 item)' });
  const clean = [];
  let totalImageChars = 0;
  for (const item of menu) {
    const name = typeof item?.name === 'string' ? item.name.trim().slice(0, 60) : '';
    const desc = typeof item?.desc === 'string' ? item.desc.trim().slice(0, 80) : '';
    const price = item?.price == null || item.price === '' ? null : Number(item.price);
    if (!name || (price != null && (!Number.isFinite(price) || price < 0 || price > 1000000000))) {
      return res.status(400).json({ message: 'Nama atau harga menu tidak valid' });
    }
    const image = item?.image ?? null;
    if (image != null && (typeof image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 2000000)) {
      return res.status(400).json({ message: 'Foto menu harus JPG/PNG/WEBP dan maksimal ±1,5 MB setelah kompresi' });
    }
    totalImageChars += image?.length ?? 0;
    if (totalImageChars > 9000000) return res.status(413).json({ message: 'Total ukuran seluruh foto menu terlalu besar. Kurangi jumlah foto.' });
    clean.push({ name, price, ...(desc ? { desc } : {}), ...(image ? { image } : {}) });
  }
  const { rows: [business] } = await query(
    `UPDATE businesses SET menu = $1::jsonb, updated_at = NOW()
     WHERE id = $2 AND owner_id = $3 AND status = 'approved' AND NOT suspended AND NOT auto_hidden
     RETURNING id, menu, updated_at`,
    [JSON.stringify(clean), req.params.id, req.user.id]
  );
  if (!business) return res.status(404).json({ message: 'Usaha aktif tidak ditemukan' });
  res.json(business);
});

// perbaiki/perbarui data usaha — hanya pemilik; perubahan apa pun kembali ke antrean verifikasi
router.put('/:id', requireAuth, requireVerifiedEmail, async (req, res) => {
  const { errors, values } = parseBusiness(req.body, { strict: (await getSettings()).strict });
  if (errors.length) return res.status(400).json({ message: errors[0], errors });
  const [business] = await db.update(businesses)
    .set({
      ...values,
      owner_id_doc: values.owner_id_doc ? encryptOwnerData(values.owner_id_doc) : sql`${businesses.owner_id_doc}`,
      owner_face_doc: values.owner_face_doc ? encryptOwnerData(values.owner_face_doc) : sql`${businesses.owner_face_doc}`,
      owner_nik: values.owner_nik ? encryptOwnerData(values.owner_nik) : sql`${businesses.owner_nik}`,
      owner_birth_date: values.owner_birth_date ? encryptOwnerData(values.owner_birth_date) : sql`${businesses.owner_birth_date}`,
      owner_address: values.owner_address ? encryptOwnerData(values.owner_address) : sql`${businesses.owner_address}`,
      status: 'pending', review_note: null, reviewed_at: null, reviewed_by: null, updated_at: sql`NOW()`,
    })
    .where(and(
      eq(businesses.id, Number(req.params.id)), eq(businesses.owner_id, req.user.id),
      inArray(businesses.status, ['pending', 'rejected', 'approved']), eq(businesses.suspended, false),
    )).returning({ id: businesses.id, status: businesses.status, updated_at: businesses.updated_at });
  if (!business) return res.status(404).json({ message: 'Usaha tidak ditemukan atau tidak bisa diubah' });
  res.json(business);
});

// info operasional harian (promo & status buka) — tidak perlu verifikasi ulang
router.patch('/:id/ops', requireAuth, async (req, res) => {
  const data = req.body ?? {};
  const hasPromo = Object.hasOwn(data, 'promo');
  const hasOpen = Object.hasOwn(data, 'is_open');
  const hasLocation = ['latitude', 'longitude', 'address'].some((key) => Object.hasOwn(data, key));
  const latitude = Number(data.latitude);
  const longitude = Number(data.longitude);
  const address = typeof data.address === 'string' ? data.address.trim().slice(0, 500) : '';
  if ((!hasPromo && !hasOpen && !hasLocation)
      || (hasPromo && data.promo !== null && typeof data.promo !== 'string')
      || (hasOpen && data.is_open !== null && typeof data.is_open !== 'boolean')
      || (hasLocation && (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180 || !address))) {
    return res.status(400).json({ message: 'Data operasional tidak valid' });
  }
  const promo = hasPromo && data.promo ? data.promo.trim().slice(0, 80) || null : null;
  if (hasPromo && data.promo_until != null && typeof data.promo_until !== 'string') {
    return res.status(400).json({ message: 'Akhir promo tidak valid' });
  }
  const until = promo && data.promo_until ? new Date(data.promo_until) : null;
  if (until && !(until.getTime() > Date.now())) return res.status(400).json({ message: 'Akhir promo harus setelah waktu sekarang' });
  const { rows: [business] } = await query(
    `UPDATE businesses SET promo = CASE WHEN $1 THEN $2 ELSE promo END,
       is_open = CASE WHEN $3 THEN $4 ELSE is_open END,
       promo_until = CASE WHEN $1 THEN $5 ELSE promo_until END,
       latitude = CASE WHEN $6 THEN $7 ELSE latitude END,
       longitude = CASE WHEN $6 THEN $8 ELSE longitude END,
       address = CASE WHEN $6 THEN $9 ELSE address END,
       updated_at = NOW()
     WHERE id = $10 AND owner_id = $11 AND status = 'approved' AND NOT suspended AND NOT auto_hidden
     RETURNING id, promo, promo_until, is_open, latitude, longitude, address, updated_at`,
    [hasPromo, promo, hasOpen, data.is_open ?? null, until, hasLocation, latitude, longitude, address, req.params.id, req.user.id]
  );
  if (!business) return res.status(404).json({ message: 'Usaha aktif tidak ditemukan' });
  res.json(business);
});

router.delete('/:id', requireAuth, async (req, res) => {
  const [deleted] = await db.delete(businesses)
    .where(and(eq(businesses.id, Number(req.params.id)), eq(businesses.owner_id, req.user.id)))
    .returning({ id: businesses.id });
  if (!deleted) return res.status(404).json({ message: 'Usaha tidak ditemukan' });
  res.status(204).end();
});

// usaha milik user yang sedang login (Business Dashboard) + ringkasan ulasan per usaha
router.get('/mine', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT b.*, CASE WHEN b.promo_until IS NULL OR b.promo_until > NOW() THEN b.promo END AS promo,
       (SELECT jsonb_build_object('views', COALESCE(SUM(m.views), 0), 'search', COALESCE(SUM(m.search_impressions), 0),
          'contacts', COALESCE(SUM(m.contact_clicks), 0))
        FROM business_metrics m WHERE m.business_id = b.id AND m.day >= CURRENT_DATE - 6) AS metrics,
       (SELECT ROUND(AVG(r.rating)::numeric, 1) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published') AS rating,
       (SELECT COUNT(*) FROM reviews r WHERE r.business_id = b.id AND r.moderation_status = 'published')::int AS review_count,
       (SELECT COUNT(*) FROM reports p WHERE p.business_id = b.id AND p.status = 'open')::int AS open_reports
     FROM businesses b WHERE owner_id = $1 ORDER BY created_at DESC`,
    [req.user.id]
  );
  res.json(rows.map(({ owner_id_doc, owner_face_doc, owner_nik, owner_birth_date, owner_address, ...business }) => business));
});

router.get('/:id', publicLimiter, async (req, res) => {
  const { rows: [business] } = await query(
    `SELECT ${PUBLIC_COLUMNS}, ${ratingColumns} FROM businesses b WHERE id = $1 AND status = 'approved' AND NOT suspended AND NOT auto_hidden`,
    [req.params.id]
  );
  if (!business) return res.status(404).json({ message: 'Usaha tidak ditemukan' });
  res.json(business);
});

router.post('/:id/visit', requireAuth, async (req, res) => {
  if (req.user.account_type !== 'konsumen' || req.user.role === 'admin') {
    return res.status(403).json({ message: 'Riwayat kunjungan hanya tersedia untuk akun konsumen.' });
  }
  const { rowCount } = await query(
    `INSERT INTO consumer_business_visits (user_id, business_id, last_visited, visit_count)
     SELECT $1, id, NOW(), 1 FROM businesses
     WHERE id = $2 AND status = 'approved' AND NOT suspended AND NOT auto_hidden
     ON CONFLICT (user_id, business_id) DO UPDATE
       SET last_visited = NOW(), visit_count = consumer_business_visits.visit_count + 1`,
    [req.user.id, req.params.id]
  );
  if (!rowCount) return res.status(404).json({ message: 'Usaha tidak ditemukan.' });
  res.status(204).end();
});

router.post('/:id/metrics', publicLimiter, async (req, res) => {
  const kind = req.body?.kind;
  if (!['view', 'contact'].includes(kind)) return res.status(400).json({ message: 'Jenis aktivitas tidak valid' });
  await recordBusinessMetrics([Number(req.params.id)], kind);
  res.status(204).end();
});

const REPORT_REASONS = ['not_found', 'closed', 'wrong_location', 'wrong_info', 'fake', 'other'];

// ulasan publik untuk satu usaha (PRD F3, F7)
router.get('/:id/reviews', async (req, res) => {
  const { rows } = await query(
    `SELECT r.id, r.user_id, r.rating, r.comment, r.created_at, COALESCE(u.name, r.author_name) AS user_name
     FROM reviews r LEFT JOIN users u ON u.id = r.user_id JOIN businesses b ON b.id = r.business_id
     WHERE r.business_id = $1 AND b.status = 'approved' AND NOT b.suspended AND NOT b.auto_hidden
       AND r.moderation_status = 'published' ORDER BY r.created_at DESC LIMIT 50`,
    [req.params.id]
  );
  res.json(rows);
});

// ulasan publik — pengunjung cukup mengisi nama dan email, tanpa akun/login
router.post('/:id/reviews', reviewLimiter, optionalAuth, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
  const rating = Number(req.body?.rating);
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : '';
  if (name.length < 2) return res.status(400).json({ message: 'Nama minimal 2 karakter' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Alamat email tidak valid' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ message: 'Rating harus 1–5' });
  }
  if (!comment) return res.status(400).json({ message: 'Tulis komentar ulasan terlebih dahulu' });
  const moderationStatus = (await getSettings()).reviewMod ? 'pending' : 'published';
  const { rows } = await query(
    `INSERT INTO reviews (business_id, user_id, author_name, author_email, rating, comment, moderation_status)
     SELECT id, $7, $2, $3, $4, $5, $6
     FROM businesses WHERE id = $1 AND status = 'approved' AND NOT suspended AND NOT auto_hidden
     ON CONFLICT (business_id, user_id) DO UPDATE SET
       rating = EXCLUDED.rating, comment = EXCLUDED.comment, created_at = NOW(),
       author_name = EXCLUDED.author_name, author_email = EXCLUDED.author_email,
       moderation_status = EXCLUDED.moderation_status, moderated_by = NULL,
       moderated_at = NULL, moderation_note = NULL
     RETURNING id, business_id, user_id, author_name AS user_name, rating, comment, created_at, moderation_status`,
    [req.params.id, name || null, email || null, rating, comment, moderationStatus, req.user?.id ?? null]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Usaha tidak ditemukan' });
  res.status(201).json(rows[0]);
});

router.delete('/:id/reviews/mine', requireAuth, async (req, res) => {
  const { rowCount } = await query('DELETE FROM reviews WHERE business_id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (!rowCount) return res.status(404).json({ message: 'Ulasan tidak ditemukan' });
  res.status(204).end();
});

// laporan konsumen → masuk antrean admin (PRD F9)
router.post('/:id/reports', requireAuth, async (req, res) => {
  const { reason } = req.body ?? {};
  const detail = typeof req.body?.detail === 'string' ? req.body.detail.trim().slice(0, 1000) : null;
  if (!REPORT_REASONS.includes(reason)) {
    return res.status(400).json({ message: 'Alasan laporan tidak valid' });
  }
  const result = await transaction(async client => {
    await lockSettings(client);
    const { rows: [business] } = await client.query(
      `SELECT id, auto_hidden FROM businesses WHERE id = $1 AND status = 'approved' AND NOT suspended FOR UPDATE`,
      [req.params.id]
    );
    if (!business) return { status: 404, message: 'Usaha tidak ditemukan' };
    const { rowCount: duplicate } = await client.query(
      `SELECT 1 FROM reports WHERE business_id = $1 AND user_id = $2 AND status = 'open'`,
      [business.id, req.user.id]
    );
    if (duplicate) return { status: 409, message: 'Laporan kamu untuk usaha ini masih menunggu tinjauan' };
    if (business.auto_hidden) return { status: 404, message: 'Usaha tidak ditemukan' };
    const { rows: [report] } = await client.query(
      `INSERT INTO reports (business_id, user_id, reason, detail) VALUES ($1, $2, $3, $4) RETURNING *`,
      [business.id, req.user.id, reason, detail]
    );
    await refreshAutoHidden(client, (await getSettings(client)).autoHide, business.id);
    return { status: 201, report };
  });
  res.status(result.status).json(result.report ?? { message: result.message });
});

export default router;
