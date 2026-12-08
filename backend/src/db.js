// Lapisan database. Default: MySQL 8 (mysql2). Opsi uji cepat: SQLite (DB_DRIVER=sqlite).
require('dotenv').config();
const fs = require('fs');
const path = require('path');

const driver = (process.env.DB_DRIVER || 'mysql').toLowerCase();
const schemaFile = path.join(__dirname, '..', '..', 'database', 'schema.sql');

function statementsFromSchema(sql) {
  return sql
    .split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')
    .split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean);
}
const clean = (a) => (a || []).map((v) => (v === undefined ? null : typeof v === 'boolean' ? +v : v));

let api;

if (driver === 'sqlite') {
  const { DatabaseSync } = require('node:sqlite');
  const file = process.env.SQLITE_FILE || path.join(__dirname, '..', 'sidak.sqlite');
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  const query = async (sql, p) => db.prepare(sql).all(...clean(p)).map((r) => ({ ...r }));
  const run = async (sql, p) => {
    const r = db.prepare(sql).run(...clean(p));
    return { insertId: Number(r.lastInsertRowid), affectedRows: Number(r.changes) };
  };
  let chain = Promise.resolve();
  api = {
    driver, query, run,
    tx(fn) {
      const res = chain.then(async () => {
        db.exec('BEGIN');
        try { const out = await fn({ query, run }); db.exec('COMMIT'); return out; }
        catch (e) { db.exec('ROLLBACK'); throw e; }
      });
      chain = res.catch(() => {});
      return res;
    },
    async reset() {
      for (const t of ['notifikasi','mutasi','pengaduan','lampiran_dokumen','pengajuan_surat','jenis_surat','warga_profil','kartu_keluarga','users']) db.exec(`DROP TABLE IF EXISTS ${t}`);
      const toSqlite = (s) => s.replace(/BIGINT AUTO_INCREMENT PRIMARY KEY/g, 'INTEGER PRIMARY KEY AUTOINCREMENT')
        .replace(/ENUM\([^)]*\)/g, 'TEXT').replace(/\)\s*ENGINE=[^;]*$/g, ')');
      for (const s of statementsFromSchema(fs.readFileSync(schemaFile, 'utf8'))) db.exec(toSqlite(s));
    },
    async close() { db.close(); },
  };
} else {
  const mysql = require('mysql2/promise');
  const cfg = {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    charset: 'utf8mb4',
    dateStrings: true,
    flags: ['+FOUND_ROWS'],
    connectionLimit: 10,
        ssl: process.env.DB_SSL === 'true'
      ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
      : undefined,
      port: process.env.DB_PORT || 3306,
  ssl: process.env.DB_SSL === 'true'
    ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
    : undefined,
  };
  const dbName = process.env.DB_NAME || 'sidak';
  let pool;
  const getPool = () => (pool ||= mysql.createPool({ ...cfg, database: dbName }));
  const query = async (sql, p) => { const [rows] = await getPool().query(sql, clean(p)); return rows; };
  const run = async (sql, p) => {
    const [r] = await getPool().query(sql, clean(p));
    return { insertId: Number(r.insertId || 0), affectedRows: Number(r.affectedRows || 0) };
  };
  api = {
    driver, query, run,
    async tx(fn) {
      const conn = await getPool().getConnection();
      try {
        await conn.beginTransaction();
        const out = await fn({
          query: async (s, p) => (await conn.query(s, clean(p)))[0],
          run: async (s, p) => { const [r] = await conn.query(s, clean(p)); return { insertId: Number(r.insertId || 0), affectedRows: Number(r.affectedRows || 0) }; },
        });
        await conn.commit();
        return out;
      } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
    },
    async reset() {
      const admin = await mysql.createConnection(cfg);
      await admin.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
      await admin.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
      await admin.changeUser({ database: dbName });
      for (const s of statementsFromSchema(fs.readFileSync(schemaFile, 'utf8'))) await admin.query(s);
      await admin.end();
    },
    async close() { if (pool) await pool.end(); },
  };
}
module.exports = api;
