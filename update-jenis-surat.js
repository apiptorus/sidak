// Memasang 29 jenis surat resmi ke database YANG SUDAH BERISI DATA (tanpa menghapus data lain).
//   npm run surat:update
// - menambah kolom pengajuan_surat.data_surat (bila belum ada) & melebarkan kode_surat
// - menambah/memperbarui 21 jenis surat
// - menghapus 6 jenis surat bawaan lama (SKD, SKTM, SKU, SKCK, SKL, SKM) JIKA belum dipakai pengajuan
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../src/db');
const { pasangJenisSurat } = require('../src/surat');

const LAMA = ['SKD', 'SKTM', 'SKU', 'SKCK', 'SKL', 'SKM'];

(async () => {
  console.log(`Driver: ${db.driver}`);
  try { await db.run('ALTER TABLE pengajuan_surat ADD COLUMN data_surat TEXT NULL'); console.log('+ kolom data_surat ditambahkan'); }
  catch (e) { if (!/duplicate|exists/i.test(e.message)) throw e; console.log('= kolom data_surat sudah ada'); }
  if (db.driver === 'mysql') await db.run('ALTER TABLE jenis_surat MODIFY kode_surat VARCHAR(40) NOT NULL');

  const r = await pasangJenisSurat(db);
  console.log(`+ jenis surat resmi: ${r.baru} baru, ${r.ubah} diperbarui`);

  for (const kode of LAMA) {
    const [j] = await db.query('SELECT id, nama_surat FROM jenis_surat WHERE kode_surat=?', [kode]);
    if (!j) continue;
    const [{ c }] = await db.query('SELECT COUNT(*) c FROM pengajuan_surat WHERE jenis_surat_id=?', [j.id]);
    if (Number(c) > 0) console.log(`! ${kode} (${j.nama_surat}) dipertahankan: sudah dipakai ${c} pengajuan`);
    else { await db.run('DELETE FROM jenis_surat WHERE id=?', [j.id]); console.log(`- ${kode} (${j.nama_surat}) dihapus`); }
  }
  // Role Manager sudah dihapus dari aplikasi: nonaktifkan akun manager lama (bila ada) agar tidak bisa dipakai
  const mg = await db.run("UPDATE users SET status_akun='nonaktif' WHERE role='manager'");
  if (mg.affectedRows) console.log(`! ${mg.affectedRows} akun role manager lama dinonaktifkan (role ini sudah dihapus)`);
  await db.close();
})().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
