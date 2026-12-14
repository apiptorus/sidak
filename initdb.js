// Membuat ulang database (HAPUS SEMUA DATA) dalam keadaan KOSONG: hanya 1 akun admin.
// Data contoh untuk demo: npm run db:demo
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const db = require('../src/db');
const { nowStr } = require('../src/util');
const { pasangJenisSurat } = require('../src/surat');

(async () => {
  console.log(`Driver: ${db.driver}. Membuat ulang database...`);
  await db.reset();
  await db.run('INSERT INTO users (username,password,nama_lengkap,role,status_akun,created_at) VALUES (?,?,?,?,?,?)',
    ['admin', await bcrypt.hash('admindesa13', 10), 'Administrator', 'admin', 'aktif', nowStr()]);
  const j = await pasangJenisSurat(db);
  console.log(`${j.baru} jenis surat resmi terpasang.`);
  console.log('Selesai. Database kosong (kecuali master jenis surat). Akun admin: admin / admindesa13 (segera ganti password setelah login).');
  await db.close();
})().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
