// Fungsi bantu umum
function nowStr() {
  // "YYYY-MM-DD HH:MM:SS" dalam zona waktu WIB
  return new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' });
}
function todayStr() { return nowStr().slice(0, 10); }
function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const ph = (arr) => arr.map(() => '?').join(',');
const str = (v) => (v === undefined || v === null ? '' : String(v).trim());
const isDigits = (v, n) => new RegExp('^\\d{' + n + '}$').test(String(v || ''));
const pad2 = (v) => String(v).trim().padStart(2, '0');
// Nomor WhatsApp -> format internasional tanpa "+" (contoh 6281234567890). Kosong -> null. Tidak valid -> HttpError 400.
function normalWa(v) {
  const raw = str(v);
  if (!raw) return null;
  let d = raw.replace(/[\s().-]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (!/^\d+$/.test(d)) throw new HttpError(400, 'Nomor WhatsApp hanya boleh berisi angka.');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  if (!/^62\d{8,13}$/.test(d)) throw new HttpError(400, 'Nomor WhatsApp tidak valid. Contoh: 081234567890.');
  return d;
}
module.exports = { nowStr, todayStr, addDays, HttpError, wrap, ph, str, isDigits, pad2, normalWa };
