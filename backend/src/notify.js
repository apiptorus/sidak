const db = require('./db');
const { nowStr } = require('./util');

async function notify(userIds, judul, isi, tautan) {
  const ids = [...new Set(userIds.filter(Boolean))];
  for (const id of ids) {
    await db.run('INSERT INTO notifikasi (user_id, judul, isi, tautan, dibaca, created_at) VALUES (?,?,?,?,0,?)',
      [id, judul, isi || null, tautan || null, nowStr()]);
  }
}
const idsOf = (rows) => rows.map((r) => r.id);
const rtOf = async (rt, rw) => idsOf(await db.query("SELECT id FROM users WHERE role='rt' AND no_rt_binaan=? AND no_rw_binaan=? AND status_akun='aktif'", [rt, rw]));
const rwOf = async (rw) => idsOf(await db.query("SELECT id FROM users WHERE role='rw' AND no_rw_binaan=? AND status_akun='aktif'", [rw]));
const byRole = async (role) => idsOf(await db.query("SELECT id FROM users WHERE role=? AND status_akun='aktif'", [role]));
const wargaOfKk = async (noKk) => idsOf(await db.query("SELECT id FROM users WHERE role='warga' AND no_kk=?", [noKk]));
module.exports = { notify, rtOf, rwOf, byRole, wargaOfKk };
