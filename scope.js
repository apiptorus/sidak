// ISOLASI DATA PER WILAYAH - dipakai di SETIAP query yang menyangkut data warga.
//  - warga   : hanya keluarganya sendiri (no_kk)
//  - rt      : hanya RT-nya (no_rt + no_rw), tidak bisa melihat RT lain
//  - rw      : semua RT di bawah RW-nya, tidak bisa melihat RW lain
//  - admin / operator : seluruh wilayah
// `a` = alias tabel kartu_keluarga pada query.
function wilayah(user, a = 'k') {
  switch (user.role) {
    case 'rt': return { sql: ` AND ${a}.no_rt = ? AND ${a}.no_rw = ?`, params: [user.no_rt_binaan, user.no_rw_binaan] };
    case 'rw': return { sql: ` AND ${a}.no_rw = ?`, params: [user.no_rw_binaan] };
    case 'warga': return { sql: ` AND ${a}.no_kk = ?`, params: [user.no_kk] };
    default: return { sql: '', params: [] };
  }
}
module.exports = { wilayah };
