// Pemasangan 21 jenis surat resmi ke tabel jenis_surat + validasi isian form pengajuan.
const { JENIS_SURAT, getJenisSurat, formFields } = require('./jenisSurat');

/** Masukkan/perbarui 21 jenis surat (kunci: kode_surat). Mengembalikan jumlah baru/diperbarui. */
async function pasangJenisSurat(db) {
  let baru = 0, ubah = 0;
  for (const j of JENIS_SURAT) {
    const ada = await db.query('SELECT id FROM jenis_surat WHERE kode_surat=?', [j.kode]);
    if (ada.length) {
      await db.run('UPDATE jenis_surat SET nama_surat=?, kategori=?, syarat_dokumen=? WHERE id=?', [j.nama, j.kategori, j.syarat, ada[0].id]); ubah++;
    } else {
      await db.run('INSERT INTO jenis_surat (kode_surat,nama_surat,kategori,syarat_dokumen) VALUES (?,?,?,?)', [j.kode, j.nama, j.kategori, j.syarat]); baru++;
    }
  }
  return { baru, ubah };
}

/**
 * Bersihkan & validasi isian warga sesuai definisi surat.
 * Mengembalikan { data, error }. Jenis surat tanpa template (buatan admin) -> data null.
 */
function periksaIsian(kode, mentah, defaults = {}) {
  const def = getJenisSurat(kode);
  if (!def) return { data: null };
  let src = mentah;
  if (typeof src === 'string') { try { src = JSON.parse(src); } catch { src = {}; } }
  src = src && typeof src === 'object' ? src : {};
  const data = {};
  for (const f of formFields(def)) {
    let v = String(src[f.key] ?? '').trim().slice(0, 500);
    if (!v && defaults[f.key]) v = defaults[f.key];
    if (v && f.type === 'select' && !f.options.includes(v)) return { error: `Pilihan "${f.label}" tidak valid.` };
    if (v && f.type === 'nik' && !/^\d{16}$/.test(v)) return { error: `${f.label} harus 16 digit angka.` };
    if (v && f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { error: `Tanggal pada "${f.label}" tidak valid.` };
    if (!v && f.required) return { error: `Kolom "${f.label}" wajib diisi.` };
    if (v) data[f.key] = v;
  }
  return { data };
}

/** Isian dalam bentuk daftar [{label, value}] untuk ditampilkan ke RT/RW/Operator. */
function daftarIsian(kode, dataSurat) {
  const def = getJenisSurat(kode);
  if (!def || !dataSurat) return [];
  let d = dataSurat;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { return []; } }
  return formFields(def).filter((f) => d[f.key]).map((f) => ({ label: f.label, value: d[f.key] }));
}

module.exports = { pasangJenisSurat, periksaIsian, daftarIsian, getJenisSurat, formFields, JENIS_SURAT };
