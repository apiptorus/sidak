const router = require('express').Router();
const db = require('../db');
const { wrap } = require('../util');

// Daftar RT. RW hanya melihat RT di bawah RW-nya; Admin/Operator semua.
router.get('/', wrap(async (req, res) => {
  const p = [];
  let sql = `SELECT u.id, u.username, u.nama_lengkap, u.no_rt_binaan AS no_rt, u.no_rw_binaan AS no_rw, u.status_akun,
    (SELECT COUNT(*) FROM kartu_keluarga k WHERE k.no_rt=u.no_rt_binaan AND k.no_rw=u.no_rw_binaan) AS jumlah_kk,
    (SELECT COUNT(*) FROM warga_profil w WHERE w.no_rt=u.no_rt_binaan AND w.no_rw=u.no_rw_binaan) AS jumlah_penduduk,
    (SELECT COUNT(*) FROM pengajuan_surat ps JOIN warga_profil w ON w.id=ps.warga_id
       WHERE w.no_rt=u.no_rt_binaan AND w.no_rw=u.no_rw_binaan AND ps.status='diajukan') AS surat_menunggu
    FROM users u WHERE u.role='rt'`;
  if (req.user.role === 'rw') { sql += ' AND u.no_rw_binaan = ?'; p.push(req.user.no_rw_binaan); }
  sql += ' ORDER BY u.no_rw_binaan, u.no_rt_binaan';
  res.json(await db.query(sql, p));
}));
module.exports = router;
