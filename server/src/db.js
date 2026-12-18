import { drizzle } from 'drizzle-orm/node-postgres';
import { createApiPool } from './db/connection.js';

export const pool = createApiPool();
export const db = drizzle(pool);
export const query = (text, params) => pool.query(text, params);
