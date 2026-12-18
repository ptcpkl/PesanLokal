import { users } from './db/schema.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { db, query } from './db.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import businessRoutes from './routes/business.routes.js';
import favoriteRoutes from './routes/favorite.routes.js';
import profileRoutes from './routes/profile.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import consumerRoutes from './routes/consumer.routes.js';

export const app = express();
const origins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').split(',').map(origin => origin.trim().replace(/\/+$/, ''));

// Only this production API is paired with the PesanLokal frontend.
// Keep custom origins and local/preview installations independent.
if (process.env.VERCEL_ENV === 'production' &&
    process.env.VERCEL_PROJECT_PRODUCTION_URL === 'umkm-edit-magi.vercel.app') {
  origins.push('https://pesan-local.vercel.app');
}

if (process.env.VERCEL === '1') {
  app.set('trust proxy', 1);
  // Express uses X-Forwarded-For at the Vercel edge.
  app.use((req, _res, next) => { delete req.headers.forwarded; next(); });
}
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '18mb' }));

app.get('/api/health', async (_req, res) => {
  await db.select().from(users).limit(0);
  const { rows } = await query('SELECT NOW() AS time');
  res.json({ status: 'ok', dbTime: rows[0].time });
});

app.use('/api/auth', authRoutes);
app.use('/api/auth', profileRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin', notificationRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/consumer', consumerRoutes);
app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Data JSON tidak valid' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Ukuran data melebihi batas' });

  // Keep the detailed database diagnostics in server logs only. Never return them
  // to the browser, where they could disclose schema or infrastructure details.
  const dbError = err.cause ?? err;
  const code = dbError.code ?? err.code;
  console.error('API request failed:', {
    path: req.originalUrl,
    code: code ?? err.name,
    message: dbError.message ?? err.message,
    detail: dbError.detail,
    hint: dbError.hint,
    where: dbError.where,
    schema: dbError.schema,
    table: dbError.table,
    column: dbError.column,
    constraint: dbError.constraint,
    routine: dbError.routine,
  });

  if (code === 'XX000') {
    console.error('PostgreSQL XX000: periksa DATABASE_URL di environment deployment. Untuk Supabase Shared Session Pooler, host dan username harus disalin persis dari Connect; username biasanya postgres.<PROJECT_REF>.');
  }
  res.status(500).json({ message: 'Terjadi kesalahan server' });
});

// Vercel detects this Express entry point automatically.
// The named export remains available to the local src/index.js launcher.
export default app;
