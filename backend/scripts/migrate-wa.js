// Migrasi sekali jalan untuk database yang SUDAH berisi data: menambah kolom no_wa
// (kartu_keluarga = nomor WhatsApp keluarga/warga, users = nomor WhatsApp petugas).
// Aman dijalankan berulang. Tidak menghapus data.  Jalankan: npm run db:migrate-wa
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../src/db');

async function ada(tabel, kolom) {
  if (db.driver === 'sqlite') return (await db.query(`PRAGMA table_info(${tabel})`)).some((c) => c.name === kolom);
  const r = await db.query('SELECT COUNT(*) c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?', [tabel, kolom]);
  return Number(r[0].c) > 0;
}

(async () => {
  for (const t of ['kartu_keluarga', 'users']) {
    if (await ada(t, 'no_wa')) { console.log(`${t}.no_wa sudah ada, dilewati.`); continue; }
    await db.run(`ALTER TABLE ${t} ADD COLUMN no_wa VARCHAR(20) NULL`);
    console.log(`${t}.no_wa ditambahkan.`);
  }
  await db.close();
})().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
