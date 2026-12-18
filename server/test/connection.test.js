import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createApiPool, createPool } from '../src/db/connection.js';
import { databaseBusy } from '../src/db/busy.js';

test('only Vercel API uses transaction pooling on shared hosts and bundles the trusted CA', async t => {
  process.env.VERCEL = '1';
  process.env.DATABASE_SSL_CA_FILE = 'certs/supabase-root-ca.crt';
  process.env.DATABASE_URL = 'postgresql://postgres.demo@aws-0-example.pooler.supabase.com:5432/postgres?sslmode=disable';
  const api = createApiPool();
  const migration = createPool();
  t.after(() => Promise.all([api.end(), migration.end()]));
  assert.equal(new URL(api.options.connectionString).port, '6543');
  assert.equal(new URL(migration.options.connectionString).port, '5432');
  assert.equal(api.options.max, 2);
  assert.equal(api.options.ssl.rejectUnauthorized, true);
  assert.equal(api.options.ssl.ca, readFileSync(new URL('../certs/supabase-root-ca.crt', import.meta.url), 'utf8'));
  const local = createPool('postgresql://localhost:5432/demo', 1, { serverless: true });
  assert.equal(new URL(local.options.connectionString).port, '5432');
  await local.end();
});

test('pool exhaustion returns a temporary response without leaking diagnostics', () => {
  const res = {
    set(key, value) { assert.equal(key, 'Retry-After'); assert.equal(value, '5'); return this; },
    status(code) { assert.equal(code, 503); return this; },
    json(body) { assert.equal(body.code, 'DATABASE_BUSY'); assert.doesNotMatch(body.message, /EMAXCONNSESSION/); },
  };
  assert.equal(databaseBusy({ cause: { code: 'XX000', message: '(EMAXCONNSESSION) max clients' } }, res), true);
  assert.equal(databaseBusy({ code: '53300' }, res), true);
  assert.equal(databaseBusy({ code: 'XX000' }, res), false);
});
