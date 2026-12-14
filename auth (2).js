const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth, signToken } = require('../auth');
const { wrap, HttpError, str, normalWa } = require('../util');

const publicUser = (u) => ({
  id: u.id, username: u.username, nama_lengkap: u.nama_lengkap, role: u.role,
  no_rt_binaan: u.no_rt_binaan, no_rw_binaan: u.no_rw_binaan, no_kk: u.no_kk, no_wa: u.no_wa || null,
});

// FR-ATH-01  Login. Warga: mode "warga" + no_kk. Lainnya: username.
router.post('/login', wrap(async (req, res) => {
  const { mode, username, no_kk, password } = req.body || {};
  const rows = mode === 'warga'
    ? await db.query("SELECT * FROM users WHERE no_kk = ? AND role = 'warga'", [str(no_kk)])
    : await db.query("SELECT * FROM users WHERE username = ? AND role <> 'warga'", [str(username)]);
  const u = rows[0];
  // Warga masuk hanya dengan Nomor KK (tanpa password); petugas tetap memakai username + password.
  if (mode === 'warga') { if (!u) throw new HttpError(401, 'Nomor KK tidak terdaftar.'); }
  else if (!(u && (await bcrypt.compare(String(password || ''), u.password)))) throw new HttpError(401, 'Username atau Password Salah!');
  if (u.status_akun !== 'aktif') throw new HttpError(403, 'Akun belum aktif atau dinonaktifkan. Hubungi RT atau Operator.');
  res.json({ token: signToken(u), user: publicUser(u) });
}));

router.get('/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

// Petugas (RT/RW/Operator/Admin) mengisi nomor WhatsApp sendiri. Nomor warga disimpan di data KK.
router.put('/wa', auth, wrap(async (req, res) => {
  if (req.user.role === 'warga') throw new HttpError(403, 'Nomor WhatsApp warga diubah RT lewat Data KK.');
  const no_wa = normalWa(req.body && req.body.no_wa);
  await db.run('UPDATE users SET no_wa=? WHERE id=?', [no_wa, req.user.id]);
  res.json({ no_wa });
}));

router.post('/ganti-password', auth, wrap(async (req, res) => {
  if (req.user.role === 'warga') throw new HttpError(403, 'Akun warga masuk dengan Nomor KK, tidak memakai password.');
  const { password_lama, password_baru } = req.body || {};
  if (str(password_baru).length < 6) throw new HttpError(400, 'Password baru minimal 6 karakter.');
  const [u] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(String(password_lama || ''), u.password))) throw new HttpError(400, 'Password lama salah.');
  await db.run('UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(String(password_baru), 10), u.id]);
  res.json({ ok: true });
}));

module.exports = router;
