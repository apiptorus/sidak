const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const db = require('../db');
const { allow } = require('../auth');
const { wilayah } = require('../scope');
const { upload, removeFiles, filePath } = require('../upload');
const { notify, rtOf, wargaOfKk } = require('../notify');
const { wrap, HttpError, str, nowStr } = require('../util');

const BASE = `SELECT g.*, k.no_kk, k.kepala_keluarga, k.no_rt, k.no_rw, u.nama_lengkap AS ditanggapi_oleh
  FROM pengaduan g JOIN kartu_keluarga k ON k.id = g.kk_id LEFT JOIN users u ON u.id = g.ditanggapi_oleh_id WHERE 1=1`;

async function getOne(user, id) {
  const w = wilayah(user, 'k');
  const r = await db.query(`${BASE}${w.sql} AND g.id = ?`, [...w.params, id]);
  if (!r[0]) throw new HttpError(404, 'Pengaduan tidak ditemukan.');
  return r[0];
}

router.get('/', wrap(async (req, res) => {
  const w = wilayah(req.user, 'k');
  const p = [...w.params];
  let sql = BASE + w.sql;
  if (str(req.query.status)) { sql += ' AND g.status = ?'; p.push(str(req.query.status)); }
  sql += ' ORDER BY g.id DESC LIMIT 300';
  res.json(await db.query(sql, p));
}));

router.get('/:id', wrap(async (req, res) => res.json(await getOne(req.user, req.params.id))));

router.get('/:id/foto', wrap(async (req, res) => {
  const g = await getOne(req.user, req.params.id);
  if (!g.foto_path) throw new HttpError(404, 'Tidak ada foto.');
  const f = filePath(g.foto_path);
  if (!fs.existsSync(f)) throw new HttpError(404, 'Berkas tidak ada di server.');
  res.sendFile(f);
}));

router.post('/', allow('warga'), upload.fields([{ name: 'foto', maxCount: 1 }]), wrap(async (req, res) => {
  try {
    const judul = str(req.body.judul), isi = str(req.body.isi);
    if (!judul || !isi) throw new HttpError(400, 'Judul dan isi pengaduan wajib diisi.');
    const [kk] = await db.query('SELECT * FROM kartu_keluarga WHERE no_kk = ?', [req.user.no_kk]);
    const foto = req.files && req.files.foto ? path.basename(req.files.foto[0].path) : null;
    const r = await db.run('INSERT INTO pengaduan (kk_id,diajukan_oleh_id,judul,isi,foto_path,status,created_at) VALUES (?,?,?,?,?,?,?)',
      [kk.id, req.user.id, judul, isi, foto, 'menunggu', nowStr()]);
    await notify(await rtOf(kk.no_rt, kk.no_rw), 'Pengaduan baru', judul, `/pengaduan/${r.insertId}`);
    res.status(201).json({ id: r.insertId });
  } catch (e) { removeFiles(req.files); throw e; }
}));

// RT (wilayahnya) / Admin menanggapi
router.put('/:id', allow('rt', 'admin'), wrap(async (req, res) => {
  const g = await getOne(req.user, req.params.id);
  const status = str(req.body.status), tanggapan = str(req.body.tanggapan);
  if (!['menunggu', 'diproses', 'selesai'].includes(status)) throw new HttpError(400, 'Status tidak valid.');
  await db.run('UPDATE pengaduan SET status=?, tanggapan=?, ditanggapi_oleh_id=? WHERE id=?', [status, tanggapan || g.tanggapan, req.user.id, g.id]);
  await notify(await wargaOfKk(g.no_kk), 'Pengaduan ' + status, tanggapan || g.judul, `/pengaduan/${g.id}`);
  res.json({ ok: true });
}));

module.exports = router;
