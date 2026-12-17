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
}

let janji = null;
// Middleware: tunggu migrasi selesai. Jika gagal, dicoba lagi di request berikutnya.
module.exports = function pastikanSkema(req, res, next) {
  if (!janji) janji = jalankan().catch((e) => { janji = null; throw e; });
  janji.then(() => next(), next);
};
