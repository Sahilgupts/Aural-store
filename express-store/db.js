import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

const pool = process.env.DATABASE_URL ? new pg.Pool({connectionString: process.env.DATABASE_URL}) : null;
const sqlite = pool ? null : new DatabaseSync(process.env.SQLITE_PATH || 'store.sqlite3');
if (sqlite) sqlite.exec('PRAGMA busy_timeout = 5000');
let pending = Promise.resolve();
function serial(fn) {
  const next = pending.then(fn);
  pending = next.catch(() => {});
  return next;
}
function sqliteQuery(sql, args) {
  const stmt = sqlite.prepare(sql);
  if (/^\s*(SELECT|WITH|PRAGMA)/i.test(sql) || /\bRETURNING\b/i.test(sql)) {
    const rows = stmt.all(...args);
    return {rows, rowCount: rows.length};
  }
  const result = stmt.run(...args);
  return {rows: [], rowCount: Number(result.changes)};
}
function pgSql(sql) {
  let n = 0;
  return sql.replace(/\?/g, () => '$' + (++n));
}
export async function query(sql, args = []) {
  if (pool) return pool.query(pgSql(sql), args);
  return serial(() => sqliteQuery(sql, args));
}
export async function transaction(fn) {
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn((sql, args = []) => client.query(pgSql(sql), args));
      await client.query('COMMIT');
      return result;
    } catch (e) { await client.query('ROLLBACK'); throw e; }
    finally { client.release(); }
  }
  return serial(async () => {
    sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn(async (sql, args = []) => sqliteQuery(sql, args));
      sqlite.exec('COMMIT');
      return result;
    } catch (e) { sqlite.exec('ROLLBACK'); throw e; }
  });
}
export async function initialize(products) {
  const id = pool ? 'BIGSERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const statements = [
    `CREATE TABLE IF NOT EXISTS products (id ${id}, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, price INTEGER NOT NULL, image TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 25)`,
    `CREATE TABLE IF NOT EXISTS users (id ${id}, username TEXT UNIQUE NOT NULL, password TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS orders (id ${id}, user_id BIGINT NOT NULL REFERENCES users(id), full_name TEXT NOT NULL, address TEXT NOT NULL, total INTEGER NOT NULL, created TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS order_items (id ${id}, order_id BIGINT NOT NULL REFERENCES orders(id), product_id BIGINT NOT NULL REFERENCES products(id), name TEXT NOT NULL, price INTEGER NOT NULL, quantity INTEGER NOT NULL)`,
    'CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, data TEXT NOT NULL, expires BIGINT NOT NULL)'
  ];
  for (const sql of statements) await query(sql);
  for (const [name, category, price, image] of products) {
    const slug = image.replace(/\.jpg$/, '');
    await query('INSERT INTO products (slug,name,category,price,image,stock) VALUES (?,?,?,?,?,?) ON CONFLICT (slug) DO NOTHING',
      [slug, name, category, Math.round(Number(price) * 100), image, 25]);
  }
}
