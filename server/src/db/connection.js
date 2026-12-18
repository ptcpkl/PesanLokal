import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import supabaseCA from './supabase-ca.js';
import '../config.js';

export function createPool(connectionString = process.env.DATABASE_URL, max = 5, { serverless = false } = {}) {
  if (!connectionString) throw new Error('Isi DATABASE_URL di server/.env.');

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('DATABASE_URL harus berupa URL PostgreSQL yang valid.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw new Error('DATABASE_URL harus berupa URL PostgreSQL yang valid.');
  }

  // Transactions stay on a single checked-out client. Do not rewrite migration
  // or scheduler connections, which hold session-level advisory locks.
  const shared = url.hostname.endsWith('.pooler.supabase.com');
  if (serverless && shared && (!url.port || url.port === '5432')) url.port = '6543';

  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const sslMode = url.searchParams.get('sslmode');
  // node-postgres otherwise lets SSL URL options override the explicit certificate settings.
  for (const key of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'uselibpqcompat']) {
    url.searchParams.delete(key);
  }
  const tls = !local || (sslMode && sslMode !== 'disable');
  const certDir = fileURLToPath(new URL('../..', import.meta.url));
  const file = process.env.DATABASE_SSL_CA_FILE?.trim();
  const path = file && resolve(certDir, file);
  const bundled = path === resolve(certDir, 'certs/supabase-root-ca.crt');
  const ssl = tls ? { rejectUnauthorized: true } : false;
  if (tls && path) ssl.ca = bundled ? supabaseCA : readFileSync(path, 'utf8');

  return new pg.Pool({
    connectionString: url.href, ssl, max, connectionTimeoutMillis: 8_000,
    idleTimeoutMillis: serverless ? 3_000 : 10_000,
    ...(serverless && { allowExitOnIdle: true, application_name: 'pesanlokal-api' }),
  });
}

export function createApiPool() {
  const serverless = process.env.VERCEL === '1';
  const pool = createPool(process.env.DATABASE_URL, serverless ? 2 : 5, { serverless });
  if (serverless) pool.on('error', err => console.error('Idle PostgreSQL connection closed:', err.code));
  return pool;
}
