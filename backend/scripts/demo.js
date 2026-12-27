// Membuat ulang database (HAPUS SEMUA DATA) lalu mengisi data contoh untuk demo/uji.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const db = require('../src/db');
const { seed } = require('./seed');

(async () => {
  console.log(`Driver: ${db.driver}. Membuat ulang database + data contoh...`);
  await db.reset();
  await seed();
  console.log('Selesai. Akun uji: admin/admin123, operator/operator123, rw01/rw123, rt01/rt123, warga: No. KK + warga123. Aktivasi: KK ke-3, kode DEMO2345.');
  await db.close();
})().catch((e) => { console.error('GAGAL:', e.message); process.exit(1); });
