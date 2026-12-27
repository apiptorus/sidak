// Penambahan kolom otomatis (aman dijalankan berulang, tidak menghapus data).
// Dipanggil satu kali per instans server sebelum request pertama diproses.
const db = require('./db');

async function ada(tabel, kolom) {
  if (db.driver === 'sqlite') return (await db.query(`PRAGMA table_info(${tabel})`)).some((c) => c.name === kolom);
  const r = await db.query('SELECT COUNT(*) c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?', [tabel, kolom]);
  return Number(r[0].c) > 0;
}

async function jalankan() {
  for (const t of ['kartu_keluarga', 'users']) {
    if (!(await ada(t, 'no_wa'))) {
      try { await db.run(`ALTER TABLE ${t} ADD COLUMN no_wa VARCHAR(20) NULL`); console.log(`Migrasi: ${t}.no_wa ditambahkan.`); }
      catch (e) { if (!(await ada(t, 'no_wa'))) throw e; } // lolos jika instans lain sudah menambahkannya
    }
  }
  // Kolom untuk aktivasi akun & daftar mandiri.
  const kolom = [
    ['kartu_keluarga', 'daftar_mandiri', 'TINYINT NOT NULL DEFAULT 0'],
    ['users', 'kode_aktivasi', 'VARCHAR(255) NULL'],
    ['users', 'perlu_aktivasi', 'TINYINT NOT NULL DEFAULT 0'],
  ];
  for (const [t, k, tipe] of kolom) {
    if (await ada(t, k)) continue;
    try { await db.run(`ALTER TABLE ${t} ADD COLUMN ${k} ${tipe}`); console.log(`Migrasi: ${t}.${k} ditambahkan.`); }
    catch (e) { if (!(await ada(t, k))) throw e; continue; }
    // Akun warga lama belum punya password sendiri -> wajib aktivasi dulu.
    if (k === 'perlu_aktivasi') await db.run("UPDATE users SET perlu_aktivasi = 1 WHERE role = 'warga'");
  }
}

let janji = null;
// Menjalankan migrasi sekali per instans. Jika gagal, dicoba lagi pada pemanggilan berikutnya.
const cek = () => {
  if (!janji) janji = jalankan().catch((e) => { janji = null; throw e; });
  return janji;
};
// Middleware: tunggu migrasi selesai sebelum request diproses.
function pastikanSkema(req, res, next) { cek().then(() => next(), next); }
pastikanSkema.cek = cek;
module.exports = pastikanSkema;
