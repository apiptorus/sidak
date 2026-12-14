const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { allow } = require('../auth');
const { wilayah } = require('../scope');
const { notify, wargaOfKk } = require('../notify');
const { wrap, HttpError, str, isDigits, pad2, nowStr, normalWa } = require('../util');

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
  const akun = (await db.query('SELECT username, status_akun, created_at FROM users WHERE no_kk = ?', [kk.no_kk]))[0] || null;
  res.json({ ...kk, anggota, akun });
}));

// Pendaftaran KK + anggota + akun warga (oleh RT / Admin). Warga tidak bisa mendaftar sendiri.
router.post('/', allow('rt', 'admin'), wrap(async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  const no_kk = str(b.no_kk);
  const rt = u.role === 'rt' ? u.no_rt_binaan : pad2(b.no_rt);
  const rw = u.role === 'rt' ? u.no_rw_binaan : pad2(b.no_rw);
  const alamat = str(b.alamat);
  const noWa = normalWa(b.no_wa);
  const anggota = Array.isArray(b.anggota) ? b.anggota : [];
  if (!isDigits(no_kk, 16)) throw new HttpError(400, 'No. KK harus 16 digit angka.');
  if (!alamat) throw new HttpError(400, 'Alamat wajib diisi.');
  if (!str(b.no_rt) && u.role === 'admin') throw new HttpError(400, 'RT dan RW wajib diisi.');
  if (!anggota.length) throw new HttpError(400, 'Minimal satu anggota keluarga (kepala keluarga).');
  const niks = new Set();
  anggota.forEach((a, i) => {
    if (!isDigits(a.nik, 16)) throw new HttpError(400, `NIK anggota ke-${i + 1} harus 16 digit angka.`);
    if (!str(a.nama)) throw new HttpError(400, `Nama anggota ke-${i + 1} wajib diisi.`);
    if (niks.has(a.nik)) throw new HttpError(400, 'Ada NIK ganda pada daftar anggota.');
    niks.add(a.nik);
  });
  if ((await db.query('SELECT id FROM kartu_keluarga WHERE no_kk=?', [no_kk])).length) throw new HttpError(409, 'No. KK sudah terdaftar.');
  for (const a of anggota) if ((await db.query('SELECT id FROM warga_profil WHERE nik=?', [a.nik])).length) throw new HttpError(409, `NIK ${a.nik} sudah terdaftar.`);

  const aktif = b.aktif !== false;
  // Warga login hanya dengan No. KK; kolom password diisi nilai acak yang tidak pernah dipakai.
  const hash = await bcrypt.hash(require('crypto').randomBytes(24).toString('hex'), 10);
  const kepala = str(anggota[0].nama);
  const kkId = await db.tx(async (t) => {
    const k = await t.run('INSERT INTO kartu_keluarga (no_kk,kepala_keluarga,alamat,no_rt,no_rw,no_wa,status_aktivasi,diaktifkan_oleh_id,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
      [no_kk, kepala, alamat, rt, rw, noWa, aktif ? 'aktif' : 'menunggu', aktif ? u.id : null, nowStr()]);
    const usr = await t.run('INSERT INTO users (username,password,nama_lengkap,role,no_kk,status_akun,dibuat_oleh_id,created_at) VALUES (?,?,?,?,?,?,?,?)',
      [no_kk, hash, kepala, 'warga', no_kk, aktif ? 'aktif' : 'nonaktif', u.id, nowStr()]);
    for (let i = 0; i < anggota.length; i++) {
      const a = anggota[i];
      await t.run('INSERT INTO warga_profil (user_id,kk_id,hubungan_keluarga,nik,nama,alamat,no_rt,no_rw,tempat_lahir,tanggal_lahir) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [i === 0 ? usr.insertId : null, k.insertId, str(a.hubungan_keluarga) || (i === 0 ? 'Kepala Keluarga' : 'Anggota'), a.nik, str(a.nama), alamat, rt, rw, str(a.tempat_lahir) || null, str(a.tanggal_lahir) || null]);
    }
    return k.insertId;
  });
  res.status(201).json({ id: kkId, username: no_kk });
}));

router.put('/:id', allow('rt', 'admin'), wrap(async (req, res) => {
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
router.put('/:id/status', allow('rt', 'admin'), wrap(async (req, res) => {
  const kk = await getKk(req.user, req.params.id);
  const st = str(req.body.status_aktivasi);
  if (!['aktif', 'nonaktif', 'menunggu'].includes(st)) throw new HttpError(400, 'Status tidak valid.');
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
  await db.tx(async (t) => {
    await t.run('DELETE FROM mutasi WHERE warga_id IN (SELECT id FROM warga_profil WHERE kk_id=?)', [kk.id]);
    await t.run('DELETE FROM warga_profil WHERE kk_id=?', [kk.id]);
    await t.run('DELETE FROM notifikasi WHERE user_id IN (SELECT id FROM users WHERE no_kk=?)', [kk.no_kk]);
    await t.run('DELETE FROM users WHERE no_kk=?', [kk.no_kk]);
    await t.run('DELETE FROM kartu_keluarga WHERE id=?', [kk.id]);
  });
  res.json({ ok: true });
}));

module.exports = router;
