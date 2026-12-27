const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth, signToken } = require('../auth');
const { wrap, HttpError, str, normalWa } = require('../util');
const { hashPassword, cekPassword, batasi, hitung } = require('../akun');
const { periksaKk, nomorWilayah, simpanKk } = require('../daftar');
const { notify, rtOf, rwOf, wargaOfKk } = require('../notify');

const ipOf = (req) => (process.env.VERCEL && String(req.headers['x-forwarded-for'] || '').split(',')[0]) || req.ip;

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
  const warga = mode === 'warga';
  const kunci = `login:${ipOf(req)}:${warga ? str(no_kk) : str(username)}`;
  batasi(kunci, 10);
  const salah = () => { hitung(kunci); throw new HttpError(401, warga ? 'Nomor KK atau password salah.' : 'Username atau Password Salah!'); };
  if (!u) salah();
  if (warga && u.perlu_aktivasi) throw new HttpError(403, 'Akun belum diaktivasi. Pilih "Aktivasi akun" dan masukkan kode dari Admin Desa.');
  if (!(await bcrypt.compare(String(password || ''), u.password))) salah();
  if (u.status_akun !== 'aktif') {
    const [kk] = warga ? await db.query('SELECT status_aktivasi, daftar_mandiri FROM kartu_keluarga WHERE no_kk=?', [u.no_kk]) : [];
    if (kk && kk.daftar_mandiri && kk.status_aktivasi === 'menunggu') throw new HttpError(403, 'Pendaftaran Anda masih menunggu pengesahan RT/RW.');
    throw new HttpError(403, 'Akun belum aktif atau dinonaktifkan. Hubungi RT atau Operator.');
  }
  res.json({ token: signToken(u), user: publicUser(u) });
}));

// Daftar mandiri: akun belum bisa dipakai sampai disahkan RT / RW setempat.
router.post('/daftar', wrap(async (req, res) => {
  const b = req.body || {};
  const kunci = `daftar:${ipOf(req)}`;
  batasi(kunci, 10);
  hitung(kunci);
  const data = periksaKk(b);
  const rt = nomorWilayah(b.no_rt, 'RT');
  const rw = nomorWilayah(b.no_rw, 'RW');
  const petugas = [...(await rtOf(rt, rw)), ...(await rwOf(rw))];
  if (!petugas.length) throw new HttpError(400, `RT ${rt}/RW ${rw} belum terdaftar. Periksa nomornya atau hubungi kantor desa.`);
  const id = await simpanKk(data, { rt, rw, aktif: false, mandiri: true, hash: await hashPassword(cekPassword(b.password)) });
  await notify(petugas, 'Pendaftaran warga baru', `${str(data.anggota[0].nama)} menunggu pengesahan`, `/kk/${id}`);
  res.status(201).json({ ok: true });
}));

// Aktivasi akun yang didaftarkan petugas: Nomor KK + kode aktivasi -> warga membuat password.
router.post('/aktivasi', wrap(async (req, res) => {
  const { no_kk, kode, password } = req.body || {};
  const kunci = `aktivasi:${ipOf(req)}:${str(no_kk)}`;
  batasi(kunci, 5);
  const [u] = await db.query("SELECT * FROM users WHERE no_kk = ? AND role = 'warga'", [str(no_kk)]);
  if (!u || !u.perlu_aktivasi || !u.kode_aktivasi || !(await bcrypt.compare(str(kode).toUpperCase(), u.kode_aktivasi))) {
    hitung(kunci);
    throw new HttpError(400, 'Nomor KK atau kode aktivasi salah.');
  }
  if (u.status_akun !== 'aktif') throw new HttpError(403, 'KK belum diaktifkan. Hubungi Admin Desa.');
  await db.run('UPDATE users SET password=?, kode_aktivasi=NULL, perlu_aktivasi=0 WHERE id=?', [await hashPassword(cekPassword(password)), u.id]);
  await notify(await wargaOfKk(u.no_kk), 'Akun diaktivasi', 'Password Anda sudah dibuat.', '/');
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
  const { password_lama, password_baru } = req.body || {};
  cekPassword(password_baru);
  const [u] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(String(password_lama || ''), u.password))) throw new HttpError(400, 'Password lama salah.');
  await db.run('UPDATE users SET password = ? WHERE id = ?', [await bcrypt.hash(String(password_baru), 10), u.id]);
  res.json({ ok: true });
}));

module.exports = router;
