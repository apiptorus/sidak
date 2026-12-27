const router = require('express').Router();
const { hashPassword, hashAcak, kodeBaru } = require('../akun');
const { periksaKk, nomorWilayah, simpanKk } = require('../daftar');
const db = require('../db');
const { allow } = require('../auth');
const { wilayah } = require('../scope');
const { notify, wargaOfKk } = require('../notify');
const { wrap, HttpError, str, pad2, normalWa } = require('../util');

// Ambil 1 KK sesuai wilayah user (404 bila di luar jangkauan)
async function getKk(user, idParam) {
  const w = wilayah(user, 'k');
  const where = idParam === 'saya' ? ' AND k.no_kk = ?' : ' AND k.id = ?';
  const arg = idParam === 'saya' ? user.no_kk : idParam;
  const rows = await db.query(`SELECT k.* FROM kartu_keluarga k WHERE 1=1${w.sql}${where}`, [...w.params, arg]);
  if (!rows[0]) throw new HttpError(404, 'Data KK tidak ditemukan.');
  return rows[0];
}

router.get('/', wrap(async (req, res) => {
  const w = wilayah(req.user, 'k');
  const p = [...w.params];
  let sql = `SELECT k.*, (SELECT COUNT(*) FROM warga_profil x WHERE x.kk_id = k.id) AS jumlah_anggota,
             (SELECT u.status_akun FROM users u WHERE u.no_kk = k.no_kk LIMIT 1) AS status_akun
             FROM kartu_keluarga k WHERE 1=1${w.sql}`;
  if (str(req.query.q)) { sql += ' AND (k.no_kk LIKE ? OR k.kepala_keluarga LIKE ?)'; p.push(`%${str(req.query.q)}%`, `%${str(req.query.q)}%`); }
  if (str(req.query.status)) { sql += ' AND k.status_aktivasi = ?'; p.push(str(req.query.status)); }
  if (str(req.query.rt)) { sql += ' AND k.no_rt = ?'; p.push(pad2(req.query.rt)); }
  sql += ' ORDER BY k.no_rw, k.no_rt, k.kepala_keluarga LIMIT 500';
  res.json(await db.query(sql, p));
}));

router.get('/:id', wrap(async (req, res) => {
  const kk = await getKk(req.user, req.params.id);
  const anggota = await db.query('SELECT * FROM warga_profil WHERE kk_id = ? ORDER BY id', [kk.id]);
  const akun = (await db.query('SELECT username, status_akun, perlu_aktivasi, created_at FROM users WHERE no_kk = ?', [kk.no_kk]))[0] || null;
  res.json({ ...kk, anggota, akun });
}));

// Pendaftaran oleh Admin. Warga lalu mengaktivasi akunnya dengan kode aktivasi.
router.post('/', allow('admin'), wrap(async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  const data = periksaKk(b);
  const rt = nomorWilayah(b.no_rt, 'RT');
  const rw = nomorWilayah(b.no_rw, 'RW');
  const kode = kodeBaru();
  const id = await simpanKk(data, { rt, rw, aktif: b.aktif !== false, olehId: u.id, hash: await hashAcak(), kodeHash: await hashPassword(kode) });
  res.status(201).json({ id, username: data.no_kk, kode_aktivasi: kode });
}));

// Kode aktivasi baru (kode hilang / lupa password). Password lama langsung tidak berlaku.
router.post('/:id/kode-aktivasi', allow('admin'), wrap(async (req, res) => {
  const kk = await getKk(req.user, req.params.id);
  if (kk.daftar_mandiri && kk.status_aktivasi === 'menunggu') throw new HttpError(409, 'Sahkan pendaftaran ini dulu.');
  const kode = kodeBaru();
  await db.run("UPDATE users SET password=?, kode_aktivasi=?, perlu_aktivasi=1 WHERE no_kk=? AND role='warga'",
    [await hashAcak(), await hashPassword(kode), kk.no_kk]);
  res.json({ kode_aktivasi: kode });
}));

// Pengesahan pendaftaran mandiri oleh RT / RW setempat (atau Admin).
router.post('/:id/pengesahan', allow('rt', 'rw', 'admin'), wrap(async (req, res) => {
  const kk = await getKk(req.user, req.params.id);
  const aksi = str(req.body.aksi);
  if (!['setuju', 'tolak'].includes(aksi)) throw new HttpError(400, 'Aksi tidak valid.');
  if (!kk.daftar_mandiri || kk.status_aktivasi !== 'menunggu') throw new HttpError(409, 'Tidak ada pendaftaran yang menunggu pengesahan.');
  if (aksi === 'setuju') {
    await db.run("UPDATE kartu_keluarga SET status_aktivasi='aktif', diaktifkan_oleh_id=? WHERE id=?", [req.user.id, kk.id]);
    await db.run("UPDATE users SET status_akun='aktif' WHERE no_kk=? AND role='warga'", [kk.no_kk]);
    await notify(await wargaOfKk(kk.no_kk), 'Pendaftaran disahkan', 'Akun keluarga Anda sudah aktif.', '/');
  } else {
    // Ditolak: data dihapus supaya warga bisa mendaftar ulang dengan data yang benar.
    await db.tx((t) => hapusKeluarga(t, kk));
  }
  res.json({ ok: true });
}));

async function hapusKeluarga(t, kk) {
  await t.run('DELETE FROM mutasi WHERE warga_id IN (SELECT id FROM warga_profil WHERE kk_id=?)', [kk.id]);
  await t.run('DELETE FROM warga_profil WHERE kk_id=?', [kk.id]);
  await t.run('DELETE FROM notifikasi WHERE user_id IN (SELECT id FROM users WHERE no_kk=?)', [kk.no_kk]);
  await t.run('DELETE FROM users WHERE no_kk=?', [kk.no_kk]);
  await t.run('DELETE FROM kartu_keluarga WHERE id=?', [kk.id]);
}

router.put('/:id', allow('admin'), wrap(async (req, res) => {
  const kk = await getKk(req.user, req.params.id);
  const b = req.body || {};
  if (b.alamat === undefined && b.no_wa === undefined) throw new HttpError(400, 'Tidak ada data yang diubah.');
  if (b.alamat !== undefined) {
    const alamat = str(b.alamat);
    if (!alamat) throw new HttpError(400, 'Alamat wajib diisi.');
    await db.run('UPDATE kartu_keluarga SET alamat=? WHERE id=?', [alamat, kk.id]);
    await db.run('UPDATE warga_profil SET alamat=? WHERE kk_id=?', [alamat, kk.id]);
  }
  if (b.no_wa !== undefined) await db.run('UPDATE kartu_keluarga SET no_wa=? WHERE id=?', [normalWa(b.no_wa), kk.id]);
  res.json({ ok: true });
}));

// Aktivasi KK (aktif / nonaktif / menunggu) -> ikut mengubah status akun login keluarga
router.put('/:id/status', allow('admin'), wrap(async (req, res) => {
  const kk = await getKk(req.user, req.params.id);
  const st = str(req.body.status_aktivasi);
  if (!['aktif', 'nonaktif', 'menunggu'].includes(st)) throw new HttpError(400, 'Status tidak valid.');
  if (kk.daftar_mandiri && kk.status_aktivasi === 'menunggu') throw new HttpError(409, 'Pendaftaran mandiri diproses lewat tombol Sahkan / Tolak.');
  await db.run('UPDATE kartu_keluarga SET status_aktivasi=?, diaktifkan_oleh_id=? WHERE id=?', [st, req.user.id, kk.id]);
  await db.run('UPDATE users SET status_akun=? WHERE no_kk=? AND role=?', [st === 'aktif' ? 'aktif' : 'nonaktif', kk.no_kk, 'warga']);
  if (st === 'aktif') await notify(await wargaOfKk(kk.no_kk), 'Akun diaktifkan', 'Akun keluarga Anda sudah aktif.', '/');
  res.json({ ok: true });
}));

router.delete('/:id', allow('admin'), wrap(async (req, res) => {
  const kk = await getKk(req.user, req.params.id);
  const used = await db.query(
    `SELECT 1 FROM pengajuan_surat p JOIN warga_profil w ON w.id=p.warga_id WHERE w.kk_id=? LIMIT 1`, [kk.id]);
  const used2 = await db.query('SELECT 1 FROM pengaduan WHERE kk_id=? LIMIT 1', [kk.id]);
  if (used.length || used2.length) throw new HttpError(409, 'KK memiliki riwayat surat/pengaduan, tidak bisa dihapus. Nonaktifkan saja.');
  await db.tx((t) => hapusKeluarga(t, kk));
  res.json({ ok: true });
}));

module.exports = router;
