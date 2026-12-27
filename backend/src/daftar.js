// Penyimpanan KK + anggota + akun warga. Dipakai petugas (routes/kk.js) dan daftar mandiri (routes/auth.js).
const db = require('./db');
const { HttpError, str, isDigits, pad2, nowStr, normalWa } = require('./util');

function periksaKk(b) {
  const no_kk = str(b.no_kk);
  const alamat = str(b.alamat);
  const anggota = Array.isArray(b.anggota) ? b.anggota : [];
  if (!isDigits(no_kk, 16)) throw new HttpError(400, 'No. KK harus 16 digit angka.');
  if (!alamat) throw new HttpError(400, 'Alamat wajib diisi.');
  if (!anggota.length || anggota.length > 20) throw new HttpError(400, 'Isi 1 sampai 20 anggota keluarga (yang pertama kepala keluarga).');
  const niks = new Set();
  anggota.forEach((a, i) => {
    if (!a || !isDigits(a.nik, 16)) throw new HttpError(400, `NIK anggota ke-${i + 1} harus 16 digit angka.`);
    if (!str(a.nama)) throw new HttpError(400, `Nama anggota ke-${i + 1} wajib diisi.`);
    if (niks.has(a.nik)) throw new HttpError(400, 'Ada NIK ganda pada daftar anggota.');
    niks.add(a.nik);
  });
  return { no_kk, alamat, anggota, no_wa: normalWa(b.no_wa) };
}

const nomorWilayah = (v, label) => {
  if (!/^\d{1,3}$/.test(str(v))) throw new HttpError(400, `${label} wajib diisi dengan angka.`);
  return pad2(v);
};

async function simpanKk({ no_kk, alamat, anggota, no_wa }, { rt, rw, hash, aktif, mandiri, olehId, kodeHash }) {
  if ((await db.query('SELECT id FROM kartu_keluarga WHERE no_kk=?', [no_kk])).length) throw new HttpError(409, 'No. KK sudah terdaftar.');
  for (const a of anggota) if ((await db.query('SELECT id FROM warga_profil WHERE nik=?', [a.nik])).length) throw new HttpError(409, `NIK ${a.nik} sudah terdaftar.`);
  const kepala = str(anggota[0].nama);
  return db.tx(async (t) => {
    const k = await t.run('INSERT INTO kartu_keluarga (no_kk,kepala_keluarga,alamat,no_rt,no_rw,no_wa,status_aktivasi,diaktifkan_oleh_id,daftar_mandiri,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [no_kk, kepala, alamat, rt, rw, no_wa, aktif ? 'aktif' : 'menunggu', aktif ? olehId : null, mandiri ? 1 : 0, nowStr()]);
    const usr = await t.run('INSERT INTO users (username,password,nama_lengkap,role,no_kk,status_akun,dibuat_oleh_id,perlu_aktivasi,kode_aktivasi,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [no_kk, hash, kepala, 'warga', no_kk, aktif ? 'aktif' : 'nonaktif', olehId || null, kodeHash ? 1 : 0, kodeHash || null, nowStr()]);
    for (let i = 0; i < anggota.length; i++) {
      const a = anggota[i];
      await t.run('INSERT INTO warga_profil (user_id,kk_id,hubungan_keluarga,nik,nama,alamat,no_rt,no_rw,tempat_lahir,tanggal_lahir) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [i === 0 ? usr.insertId : null, k.insertId, str(a.hubungan_keluarga) || (i === 0 ? 'Kepala Keluarga' : 'Anggota'), a.nik, str(a.nama), alamat, rt, rw, str(a.tempat_lahir) || null, str(a.tanggal_lahir) || null]);
    }
    return k.insertId;
  });
}

module.exports = { periksaKk, nomorWilayah, simpanKk };
