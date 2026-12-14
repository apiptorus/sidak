const router = require('express').Router();
const db = require('../db');
const { allow } = require('../auth');
const { wrap, HttpError, str } = require('../util');
const { getJenisSurat, formFields } = require('../surat/jenisSurat');

router.get('/', wrap(async (req, res) => {
  const rows = await db.query('SELECT * FROM jenis_surat ORDER BY kategori, nama_surat');
  // fields = kolom isian tambahan di form pengajuan (kosong untuk jenis surat buatan admin tanpa template)
  res.json(rows.map((r) => ({ ...r, ada_template: !!getJenisSurat(r.kode_surat), fields: formFields(getJenisSurat(r.kode_surat)) })));
}));

function body(req) {
  const b = { kode_surat: str(req.body.kode_surat).toUpperCase(), nama_surat: str(req.body.nama_surat), kategori: str(req.body.kategori), syarat_dokumen: str(req.body.syarat_dokumen) || null };
  if (!b.kode_surat || !b.nama_surat || !b.kategori) throw new HttpError(400, 'Kode, nama, dan kategori surat wajib diisi.');
  return b;
}
router.post('/', allow('admin'), wrap(async (req, res) => {
  const b = body(req);
  if ((await db.query('SELECT id FROM jenis_surat WHERE kode_surat=?', [b.kode_surat])).length) throw new HttpError(409, 'Kode surat sudah dipakai.');
  const r = await db.run('INSERT INTO jenis_surat (kode_surat,nama_surat,kategori,syarat_dokumen) VALUES (?,?,?,?)', [b.kode_surat, b.nama_surat, b.kategori, b.syarat_dokumen]);
  res.status(201).json({ id: r.insertId });
}));
router.put('/:id', allow('admin'), wrap(async (req, res) => {
  const b = body(req);
  if ((await db.query('SELECT id FROM jenis_surat WHERE kode_surat=? AND id<>?', [b.kode_surat, req.params.id])).length) throw new HttpError(409, 'Kode surat sudah dipakai.');
  const r = await db.run('UPDATE jenis_surat SET kode_surat=?, nama_surat=?, kategori=?, syarat_dokumen=? WHERE id=?', [b.kode_surat, b.nama_surat, b.kategori, b.syarat_dokumen, req.params.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Jenis surat tidak ditemukan.');
  res.json({ ok: true });
}));
router.delete('/:id', allow('admin'), wrap(async (req, res) => {
  if ((await db.query('SELECT id FROM pengajuan_surat WHERE jenis_surat_id=? LIMIT 1', [req.params.id])).length)
    throw new HttpError(409, 'Jenis surat sudah dipakai pada pengajuan, tidak bisa dihapus.');
  await db.run('DELETE FROM jenis_surat WHERE id=?', [req.params.id]);
  res.json({ ok: true });
}));
module.exports = router;
