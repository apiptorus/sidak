// Password, kode aktivasi, dan pembatas percobaan.
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { HttpError } = require('./util');

const hashPassword = (pw) => bcrypt.hash(String(pw), 10);
// Password acak untuk akun yang belum diaktivasi (tidak diketahui siapa pun).
const hashAcak = () => hashPassword(crypto.randomBytes(24).toString('hex'));

function cekPassword(pw) {
  const s = String(pw || '');
  if (s.length < 6 || s.length > 72) throw new HttpError(400, 'Password 6 sampai 72 karakter.');
  return s;
}

// Tanpa huruf/angka yang mirip (0/O, 1/I/L) supaya mudah disalin dari kertas.
const HURUF = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const kodeBaru = () => Array.from({ length: 8 }, () => HURUF[crypto.randomInt(HURUF.length)]).join('');

// Pembatas sederhana di memori (per instans server).
const catatan = new Map();
const JENDELA = 15 * 60 * 1000;
function batasi(kunci, maks) {
  const now = Date.now();
  const x = catatan.get(kunci);
  if (x && now - x.mulai < JENDELA && x.n >= maks) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
}
function hitung(kunci) {
  const now = Date.now();
  const x = catatan.get(kunci);
  if (!x || now - x.mulai >= JENDELA) catatan.set(kunci, { mulai: now, n: 1 });
  else x.n++;
  if (catatan.size > 5000) catatan.clear();
}

module.exports = { hashPassword, hashAcak, cekPassword, kodeBaru, batasi, hitung };
