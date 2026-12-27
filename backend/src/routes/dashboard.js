const router = require('express').Router();
const db = require('../db');
const { wilayah } = require('../scope');
const { wrap, ph } = require('../util');

const GRUP = {
  menunggu: ['diajukan'],
  diproses: ['divalidasi_rt', 'disetujui_rw'],
  selesai: ['dicetak'],
};

router.get('/', wrap(async (req, res) => {
  const u = req.user;
  const w = wilayah(u, 'k');
  const one = async (sql, p = []) => Number((await db.query(sql, p))[0].c);
  const surat = async (statuses) => one(
    `SELECT COUNT(*) c FROM pengajuan_surat p JOIN warga_profil wp ON wp.id=p.warga_id JOIN kartu_keluarga k ON k.id=wp.kk_id
     WHERE 1=1${w.sql}${statuses ? ` AND p.status IN (${ph(statuses)})` : ''}`, [...w.params, ...(statuses || [])]);
  const penduduk = () => one(`SELECT COUNT(*) c FROM warga_profil wp JOIN kartu_keluarga k ON k.id=wp.kk_id WHERE 1=1${w.sql}`, w.params);
  const kk = (extra = '') => one(`SELECT COUNT(*) c FROM kartu_keluarga k WHERE 1=1${w.sql}${extra}`, w.params);
  const pengaduan = () => one(`SELECT COUNT(*) c FROM pengaduan g JOIN kartu_keluarga k ON k.id=g.kk_id WHERE g.status <> 'selesai'${w.sql}`, w.params);
  const mutasi = () => one(`SELECT COUNT(*) c FROM mutasi m JOIN warga_profil wp ON wp.id=m.warga_id JOIN kartu_keluarga k ON k.id=wp.kk_id WHERE 1=1${w.sql}`, w.params);

  const status = {
    menunggu: await surat(GRUP.menunggu),
    diproses: await surat(GRUP.diproses),
    selesai: await surat(GRUP.selesai),
  };
  let stats = {};
  if (u.role === 'admin') {
    stats = { penduduk: await penduduk(), kk: await kk(), surat: await surat(), pengaduan: await pengaduan(), mutasi: await mutasi() };
  } else if (u.role === 'operator') {
    stats = { disetujui_rw: await surat(['disetujui_rw']), selesai: status.selesai };
  } else if (u.role === 'rt') {
    stats = { penduduk: await penduduk(), kk: await kk(), aktivasi: await kk(" AND k.status_aktivasi = 'menunggu'"), validasi: await surat(['diajukan']) };
  } else if (u.role === 'rw') {
    stats = {
      perlu_disetujui: await surat(['divalidasi_rt']), disetujui: await surat(['disetujui_rw', 'dicetak']),
      ditolak: await surat(['ditolak_rw']),
      jumlah_rt: await one("SELECT COUNT(*) c FROM users WHERE role='rt' AND no_rw_binaan = ?", [u.no_rw_binaan]),
    };
  } else {
    stats = {
      aktif: await surat(['diajukan', 'divalidasi_rt', 'disetujui_rw']), selesai: status.selesai, pengaduan: await pengaduan(),
    };
  }
  const aktivitas = await db.query(
    `SELECT p.id, p.kode_pengajuan, p.status, p.created_at, js.nama_surat, wp.nama AS nama_warga
     FROM pengajuan_surat p JOIN warga_profil wp ON wp.id=p.warga_id JOIN kartu_keluarga k ON k.id=wp.kk_id
     JOIN jenis_surat js ON js.id=p.jenis_surat_id WHERE 1=1${w.sql}${u.role === 'operator' ? " AND p.status IN ('disetujui_rw','dicetak')" : ''} ORDER BY p.id DESC LIMIT 5`, w.params);
  res.json({ stats, status, aktivitas });
}));

module.exports = router;
