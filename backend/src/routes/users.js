const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { wrap, HttpError, str, pad2, nowStr, normalWa } = require('../util');

// FR-ATH-02 Manajemen akun (Operator / Admin; dipasang dengan allow() di server.js)
// Penentuan RT/RW khusus Admin. Operator hanya boleh reset password RT/RW.
const bolehKelola = (user, role) => {
  if (user.role !== 'admin' && !['rt', 'rw'].includes(role)) throw new HttpError(403, 'Hanya admin yang dapat mengelola akun ini.');
};
async function target(req) {
  const [t] = await db.query('SELECT id, role FROM users WHERE id=?', [req.params.id]);
  if (!t) throw new HttpError(404, 'Akun tidak ditemukan.');
  bolehKelola(req.user, t.role);
  return t;
}
router.get('/', wrap(async (req, res) => {
  const p = [];
  let sql = 'SELECT id, username, nama_lengkap, role, no_rt_binaan, no_rw_binaan, no_kk, no_wa, warga_id, status_akun, created_at FROM users WHERE 1=1';
  if (str(req.query.role)) { sql += ' AND role = ?'; p.push(str(req.query.role)); }
  if (str(req.query.q)) { sql += ' AND (username LIKE ? OR nama_lengkap LIKE ?)'; p.push(`%${str(req.query.q)}%`, `%${str(req.query.q)}%`); }
  sql += ' ORDER BY role, username LIMIT 500';
  res.json(await db.query(sql, p));
}));

router.post('/', wrap(async (req, res) => {
  const b = req.body || {};
  const role = str(b.role), username = str(b.username).toLowerCase(), nama = str(b.nama_lengkap), pw = str(b.password);
  if (!['admin', 'operator', 'rt', 'rw'].includes(role)) throw new HttpError(400, 'Role harus admin, operator, rt, atau rw. Akun warga dibuat lewat pendaftaran KK.');
  if (req.user.role !== 'admin') throw new HttpError(403, 'Hanya admin yang dapat membuat akun.');
  if (!/^[a-z0-9_.-]{3,50}$/.test(username)) throw new HttpError(400, 'Username 3-50 karakter (huruf kecil, angka, titik, strip).');
  if (!nama) throw new HttpError(400, 'Nama lengkap wajib diisi.');
  if (pw.length < 6) throw new HttpError(400, 'Password minimal 6 karakter.');
  const noWa = normalWa(b.no_wa);
  const rt = str(b.no_rt_binaan) ? pad2(b.no_rt_binaan) : null, rw = str(b.no_rw_binaan) ? pad2(b.no_rw_binaan) : null;
  if (role === 'rt' && (!rt || !rw)) throw new HttpError(400, 'Akun RT wajib mengisi nomor RT dan RW.');
  if (role === 'rw' && !rw) throw new HttpError(400, 'Akun RW wajib mengisi nomor RW.');
  if ((await db.query('SELECT id FROM users WHERE username=?', [username])).length) throw new HttpError(409, 'Username sudah dipakai.');
  const r = await db.run('INSERT INTO users (username,password,nama_lengkap,role,no_rt_binaan,no_rw_binaan,no_wa,status_akun,dibuat_oleh_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [username, await bcrypt.hash(pw, 10), nama, role, role === 'rt' ? rt : null, role === 'rt' || role === 'rw' ? rw : null, noWa, 'aktif', req.user.id, nowStr()]);
  res.status(201).json({ id: r.insertId });
}));

// Admin menunjuk warga yang sudah terdaftar menjadi Ketua RT / Ketua RW.
// Data warga (KK, anggota, riwayat surat) tidak diubah; warga mendapat akun petugas tambahan.
// Mencabut jabatan = menonaktifkan akun petugas (PUT /:id/status).
router.post('/dari-warga', wrap(async (req, res) => {
  if (req.user.role !== 'admin') throw new HttpError(403, 'Hanya admin yang dapat menetapkan RT/RW.');
  const b = req.body || {};
  const role = str(b.role), username = str(b.username).toLowerCase(), pw = str(b.password);
  if (!['rt', 'rw'].includes(role)) throw new HttpError(400, 'Jabatan harus RT atau RW.');
  if (!/^[a-z0-9_.-]{3,50}$/.test(username)) throw new HttpError(400, 'Username 3-50 karakter (huruf kecil, angka, titik, strip).');
  if (pw.length < 6) throw new HttpError(400, 'Password minimal 6 karakter.');
  const w = (await db.query('SELECT wp.id, wp.nama, k.no_rt, k.no_rw, k.no_wa FROM warga_profil wp JOIN kartu_keluarga k ON k.id=wp.kk_id WHERE wp.id=?', [b.warga_id]))[0];
  if (!w) throw new HttpError(404, 'Data warga tidak ditemukan.');
  if ((await db.query("SELECT id FROM users WHERE warga_id=? AND status_akun='aktif'", [w.id])).length)
    throw new HttpError(409, `${w.nama} sudah memegang jabatan aktif. Nonaktifkan akun jabatannya dulu.`);
  const dup = role === 'rt'
    ? await db.query("SELECT nama_lengkap FROM users WHERE role='rt' AND no_rt_binaan=? AND no_rw_binaan=? AND status_akun='aktif'", [w.no_rt, w.no_rw])
    : await db.query("SELECT nama_lengkap FROM users WHERE role='rw' AND no_rw_binaan=? AND status_akun='aktif'", [w.no_rw]);
  if (dup.length) throw new HttpError(409, `${role === 'rt' ? `RT ${w.no_rt}/RW ${w.no_rw}` : `RW ${w.no_rw}`} sudah dijabat ${dup[0].nama_lengkap}. Nonaktifkan akunnya dulu.`);
  if ((await db.query('SELECT id FROM users WHERE username=?', [username])).length) throw new HttpError(409, 'Username sudah dipakai.');
  const r = await db.run('INSERT INTO users (username,password,nama_lengkap,role,no_rt_binaan,no_rw_binaan,no_wa,status_akun,dibuat_oleh_id,warga_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    [username, await bcrypt.hash(pw, 10), w.nama, role, role === 'rt' ? w.no_rt : null, w.no_rw, w.no_wa || null, 'aktif', req.user.id, w.id, nowStr()]);
  res.status(201).json({ id: r.insertId });
}));

// Admin mengubah akun petugas: nama, username, dan (untuk RT/RW) jabatan + wilayah.
router.put('/:id', wrap(async (req, res) => {
  if (req.user.role !== 'admin') throw new HttpError(403, 'Hanya admin yang dapat mengubah akun.');
  const t = (await db.query('SELECT * FROM users WHERE id=?', [req.params.id]))[0];
  if (!t) throw new HttpError(404, 'Akun tidak ditemukan.');
  if (t.role === 'warga') throw new HttpError(400, 'Akun warga diubah lewat data KK.');
  const b = req.body || {};
  const nama = str(b.nama_lengkap), username = str(b.username).toLowerCase();
  if (!nama) throw new HttpError(400, 'Nama lengkap wajib diisi.');
  if (!/^[a-z0-9_.-]{3,50}$/.test(username)) throw new HttpError(400, 'Username 3-50 karakter (huruf kecil, angka, titik, strip).');
  if ((await db.query('SELECT id FROM users WHERE username=? AND id<>?', [username, t.id])).length) throw new HttpError(409, 'Username sudah dipakai.');
  let role = t.role, rt = t.no_rt_binaan, rw = t.no_rw_binaan;
  if (['rt', 'rw'].includes(t.role)) {
    role = ['rt', 'rw'].includes(str(b.role)) ? str(b.role) : t.role;
    rw = str(b.no_rw_binaan) ? pad2(b.no_rw_binaan) : null;
    rt = role === 'rt' && str(b.no_rt_binaan) ? pad2(b.no_rt_binaan) : null;
    if (role === 'rt' && (!rt || !rw)) throw new HttpError(400, 'Akun RT wajib mengisi nomor RT dan RW.');
    if (role === 'rw' && !rw) throw new HttpError(400, 'Akun RW wajib mengisi nomor RW.');
    if (t.status_akun === 'aktif') {
      const dup = role === 'rt'
        ? await db.query("SELECT nama_lengkap FROM users WHERE role='rt' AND no_rt_binaan=? AND no_rw_binaan=? AND status_akun='aktif' AND id<>?", [rt, rw, t.id])
        : await db.query("SELECT nama_lengkap FROM users WHERE role='rw' AND no_rw_binaan=? AND status_akun='aktif' AND id<>?", [rw, t.id]);
      if (dup.length) throw new HttpError(409, `${role === 'rt' ? `RT ${rt}/RW ${rw}` : `RW ${rw}`} sudah dijabat ${dup[0].nama_lengkap}. Nonaktifkan akunnya dulu.`);
    }
  }
  const noWa = b.no_wa === undefined ? t.no_wa : normalWa(b.no_wa);
  await db.run('UPDATE users SET nama_lengkap=?, username=?, role=?, no_rt_binaan=?, no_rw_binaan=?, no_wa=? WHERE id=?', [nama, username, role, rt, rw, noWa, t.id]);
  res.json({ ok: true });
}));

router.put('/:id/status', wrap(async (req, res) => {
  const st = str(req.body.status_akun);
  if (!['aktif', 'nonaktif'].includes(st)) throw new HttpError(400, 'Status tidak valid.');
  if (Number(req.params.id) === req.user.id) throw new HttpError(400, 'Tidak bisa mengubah status akun sendiri.');
  if (req.user.role !== 'admin') throw new HttpError(403, 'Hanya admin yang dapat mengubah status akun.');
  await target(req);
  await db.run('UPDATE users SET status_akun=? WHERE id=?', [st, req.params.id]);
  res.json({ ok: true });
}));

router.post('/:id/reset-password', wrap(async (req, res) => {
  const pw = str(req.body.password);
  if (pw.length < 6) throw new HttpError(400, 'Password minimal 6 karakter.');
  if ((await target(req)).role === 'warga') throw new HttpError(400, 'Password warga direset lewat kode aktivasi di Data KK.');
  await db.run('UPDATE users SET password=? WHERE id=?', [await bcrypt.hash(pw, 10), req.params.id]);
  res.json({ ok: true });
}));

module.exports = router;
