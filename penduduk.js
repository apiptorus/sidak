const router = require('express').Router();
const db = require('../db');
const { allow } = require('../auth');
const { wilayah } = require('../scope');
const { wrap, HttpError, str, isDigits, pad2 } = require('../util');

router.get('/', wrap(async (req, res) => {
  const w = wilayah(req.user, 'k');
  const p = [...w.params];
  let sql = `SELECT wp.*, k.no_kk, k.status_aktivasi FROM warga_profil wp JOIN kartu_keluarga k ON k.id = wp.kk_id WHERE 1=1${w.sql}`;
  const q = str(req.query.q);
  if (q) { sql += ' AND (wp.nama LIKE ? OR wp.nik LIKE ? OR k.no_kk LIKE ?)'; p.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (str(req.query.rt)) { sql += ' AND k.no_rt = ?'; p.push(pad2(req.query.rt)); }
  sql += ' ORDER BY k.no_rw, k.no_rt, wp.nama LIMIT 500';
  res.json(await db.query(sql, p));
}));

async function getWarga(user, id) {
  const w = wilayah(user, 'k');
  const r = await db.query(`SELECT wp.*, k.no_kk FROM warga_profil wp JOIN kartu_keluarga k ON k.id=wp.kk_id WHERE wp.id=?${w.sql}`, [id, ...w.params]);
  if (!r[0]) throw new HttpError(404, 'Data penduduk tidak ditemukan.');
  return r[0];
}
function fields(b) {
  const f = { nama: str(b.nama), nik: str(b.nik), hubungan_keluarga: str(b.hubungan_keluarga) || 'Anggota', tempat_lahir: str(b.tempat_lahir) || null, tanggal_lahir: str(b.tanggal_lahir) || null };
  if (!isDigits(f.nik, 16)) throw new HttpError(400, 'NIK harus 16 digit angka.');
  if (!f.nama) throw new HttpError(400, 'Nama wajib diisi.');
  return f;
}

// Tambah anggota ke KK yang sudah ada
router.post('/', allow('rt', 'admin'), wrap(async (req, res) => {
  const w = wilayah(req.user, 'k');
  const kk = (await db.query(`SELECT k.* FROM kartu_keluarga k WHERE k.id=?${w.sql}`, [req.body.kk_id, ...w.params]))[0];
  if (!kk) throw new HttpError(404, 'KK tidak ditemukan di wilayah Anda.');
  const f = fields(req.body);
  if ((await db.query('SELECT id FROM warga_profil WHERE nik=?', [f.nik])).length) throw new HttpError(409, 'NIK sudah terdaftar.');
  const r = await db.run('INSERT INTO warga_profil (user_id,kk_id,hubungan_keluarga,nik,nama,alamat,no_rt,no_rw,tempat_lahir,tanggal_lahir) VALUES (NULL,?,?,?,?,?,?,?,?,?)',
    [kk.id, f.hubungan_keluarga, f.nik, f.nama, kk.alamat, kk.no_rt, kk.no_rw, f.tempat_lahir, f.tanggal_lahir]);
  res.status(201).json({ id: r.insertId });
}));

router.put('/:id', allow('rt', 'admin'), wrap(async (req, res) => {
  const cur = await getWarga(req.user, req.params.id);
  const f = fields(req.body);
  if ((await db.query('SELECT id FROM warga_profil WHERE nik=? AND id<>?', [f.nik, cur.id])).length) throw new HttpError(409, 'NIK sudah dipakai warga lain.');
  await db.run('UPDATE warga_profil SET nama=?, nik=?, hubungan_keluarga=?, tempat_lahir=?, tanggal_lahir=? WHERE id=?',
    [f.nama, f.nik, f.hubungan_keluarga, f.tempat_lahir, f.tanggal_lahir, cur.id]);
  if (cur.user_id) await db.run('UPDATE users SET nama_lengkap=? WHERE id=?', [f.nama, cur.user_id]);
  res.json({ ok: true });
}));

router.delete('/:id', allow('rt', 'admin'), wrap(async (req, res) => {
  const cur = await getWarga(req.user, req.params.id);
  if (cur.user_id) throw new HttpError(409, 'Ini pemegang akun keluarga. Nonaktifkan KK-nya bila perlu.');
  const used = await db.query('SELECT 1 FROM pengajuan_surat WHERE warga_id=? LIMIT 1', [cur.id]);
  const used2 = await db.query('SELECT 1 FROM mutasi WHERE warga_id=? LIMIT 1', [cur.id]);
  if (used.length || used2.length) throw new HttpError(409, 'Warga memiliki riwayat surat/mutasi, tidak bisa dihapus.');
  await db.run('DELETE FROM warga_profil WHERE id=?', [cur.id]);
  res.json({ ok: true });
}));

module.exports = router;
