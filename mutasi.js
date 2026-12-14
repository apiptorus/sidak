const router = require('express').Router();
const db = require('../db');
const { allow } = require('../auth');
const { wilayah } = require('../scope');
const { notify, rtOf, byRole, wargaOfKk } = require('../notify');
const { wrap, HttpError, str, nowStr } = require('../util');

const BASE = `SELECT m.*, wp.nama AS nama_warga, wp.nik, k.no_kk, k.no_rt, k.no_rw
  FROM mutasi m JOIN warga_profil wp ON wp.id = m.warga_id JOIN kartu_keluarga k ON k.id = wp.kk_id WHERE 1=1`;

async function getOne(user, id) {
  const w = wilayah(user, 'k');
  const r = await db.query(`${BASE}${w.sql} AND m.id = ?`, [...w.params, id]);
  if (!r[0]) throw new HttpError(404, 'Data mutasi tidak ditemukan.');
  return r[0];
}

router.get('/', wrap(async (req, res) => {
  const w = wilayah(req.user, 'k');
  const p = [...w.params];
  let sql = BASE + w.sql;
  if (str(req.query.status)) { sql += ' AND m.status = ?'; p.push(str(req.query.status)); }
  sql += ' ORDER BY m.id DESC LIMIT 300';
  res.json(await db.query(sql, p));
}));

router.post('/', allow('warga'), wrap(async (req, res) => {
  const jenis = str(req.body.jenis);
  if (!['kelahiran', 'kematian', 'pindah', 'datang'].includes(jenis)) throw new HttpError(400, 'Jenis mutasi tidak valid.');
  const [w] = await db.query('SELECT wp.id, wp.nama, k.no_rt, k.no_rw FROM warga_profil wp JOIN kartu_keluarga k ON k.id=wp.kk_id WHERE wp.id=? AND k.no_kk=?', [Number(req.body.warga_id), req.user.no_kk]);
  if (!w) throw new HttpError(400, 'Pilih anggota keluarga Anda.');
  const r = await db.run('INSERT INTO mutasi (warga_id,diajukan_oleh_id,jenis,keterangan,tanggal_kejadian,status,created_at) VALUES (?,?,?,?,?,?,?)',
    [w.id, req.user.id, jenis, str(req.body.keterangan) || null, str(req.body.tanggal_kejadian) || null, 'menunggu', nowStr()]);
  await notify(await rtOf(w.no_rt, w.no_rw), 'Pengajuan mutasi baru', `${w.nama} - ${jenis}`, '/mutasi');
  res.status(201).json({ id: r.insertId });
}));

// RT memvalidasi / menolak
router.put('/:id/validasi', allow('rt'), wrap(async (req, res) => {
  const m = await getOne(req.user, req.params.id);
  const aksi = str(req.body.aksi), catatan = str(req.body.catatan);
  if (m.status !== 'menunggu') throw new HttpError(409, 'Mutasi sudah diproses.');
  if (!['setuju', 'tolak'].includes(aksi)) throw new HttpError(400, 'Aksi tidak valid.');
  if (aksi === 'tolak' && !catatan) throw new HttpError(400, 'Catatan penolakan wajib diisi.');
  const baru = aksi === 'setuju' ? 'divalidasi_rt' : 'ditolak';
  await db.run('UPDATE mutasi SET status=?, validated_by_rt_id=?, catatan=? WHERE id=?', [baru, req.user.id, catatan || null, m.id]);
  await notify(await wargaOfKk(m.no_kk), 'Mutasi ' + (aksi === 'setuju' ? 'divalidasi RT' : 'ditolak RT'), catatan || m.nama_warga, '/mutasi');
  if (aksi === 'setuju') await notify(await byRole('admin'), 'Mutasi perlu direkap', `${m.nama_warga} - ${m.jenis}`, '/mutasi');
  res.json({ status: baru });
}));

// Admin merekap (selesai) setelah divalidasi RT, atau menolak
router.put('/:id/selesai', allow('admin'), wrap(async (req, res) => {
  const m = await getOne(req.user, req.params.id);
  if (m.status !== 'divalidasi_rt') throw new HttpError(409, 'Mutasi harus divalidasi RT lebih dulu.');
  const aksi = str(req.body.aksi) || 'setuju', catatan = str(req.body.catatan);
  if (aksi === 'tolak' && !catatan) throw new HttpError(400, 'Catatan penolakan wajib diisi.');
  const baru = aksi === 'tolak' ? 'ditolak' : 'selesai';
  await db.run('UPDATE mutasi SET status=?, catatan=? WHERE id=?', [baru, catatan || m.catatan, m.id]);
  await notify(await wargaOfKk(m.no_kk), 'Mutasi ' + baru, m.nama_warga, '/mutasi');
  res.json({ status: baru });
}));

module.exports = router;
