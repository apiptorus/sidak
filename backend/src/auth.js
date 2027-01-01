const jwt = require('jsonwebtoken');
const db = require('./db');
const { HttpError } = require('./util');

const SECRET = process.env.JWT_SECRET || 'dev-secret-ubah-di-env';
const MINUTES = Math.max(Number(process.env.SESSION_MINUTES) || 30, 30);

const signToken = (u) => jwt.sign({ id: u.id }, SECRET, { expiresIn: MINUTES * 60 });
const habis = () => new HttpError(401, 'Sesi berakhir, silakan masuk kembali.');

// Wajib login. Token diperbarui di setiap request (sesi geser).
async function auth(req, res, next) {
  let payload;
  try {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) throw new Error('no token');
    payload = jwt.verify(h.slice(7), SECRET);
  } catch (e) {
        const p = jwt.decode((req.headers.authorization || '').slice(7));
    console.error('token ditolak:', e.message, p ? `umur=${p.exp - p.iat}s lewat=${Math.floor(Date.now() / 1000) - p.exp}s` : '');
    return next(habis());
  }
  try {
    const rows = await db.query(
      'SELECT id, username, nama_lengkap, role, no_rt_binaan, no_rw_binaan, no_kk, no_wa, status_akun, perlu_aktivasi FROM users WHERE id = ?', [payload.id]);
    const u = rows[0];
    if (!u || u.status_akun !== 'aktif' || u.perlu_aktivasi) return next(habis());
    req.user = u;
    res.setHeader('X-Token', signToken(u));
    res.setHeader('Access-Control-Expose-Headers', 'X-Token');
    next();
  } catch (e) {
    next(e); // gangguan database: jangan logout
  }
}
const allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, 'Anda tidak memiliki akses.'));

module.exports = { auth, allow, signToken };
