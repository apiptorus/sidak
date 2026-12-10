const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { Readable } = require('stream');
const { put, get, del } = require('@vercel/blob');
const { HttpError } = require('./util');

// Di Vercel -> Blob Private. Di laptop -> folder uploads (seperti sebelumnya).
const useBlob = !!process.env.VERCEL;
const dir = path.join(__dirname, '..', 'uploads');
if (!useBlob) fs.mkdirSync(dir, { recursive: true });

const mem = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.mimetype)),
});

// Setelah multer membaca file ke memori, simpan ke Blob / disk.
// f.path diisi nama file, jadi path.basename(f.path) di route tetap bekerja.
async function simpan(req, res, next) {
  try {
    const files = Object.values(req.files || {}).flat();
    await Promise.all(files.map(async (f) => {
      const name = crypto.randomBytes(12).toString('hex') + path.extname(f.originalname || '').toLowerCase();
      if (useBlob) await put(name, f.buffer, { access: 'private', contentType: f.mimetype, addRandomSuffix: false });
      else fs.writeFileSync(path.join(dir, name), f.buffer);
      f.path = name;
      f.filename = name;
      delete f.buffer;
    }));
    next();
  } catch (e) { next(e); }
}

const upload = { fields: (spec) => [mem.fields(spec), simpan] };

const removeNames = async (names) => {
  const list = (names || []).filter(Boolean).map((n) => path.basename(n));
  if (!list.length) return;
  try {
    if (useBlob) await del(list);
    else list.forEach((n) => fs.unlink(path.join(dir, n), () => {}));
  } catch (e) { console.error('hapus berkas gagal:', e.message); }
};
const removeFiles = (files) => removeNames(Object.values(files || {}).flat().map((f) => f.path));

async function sendStored(res, name) {
  const n = path.basename(name);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  if (!useBlob) {
    const f = path.join(dir, n);
    if (!fs.existsSync(f)) throw new HttpError(404, 'Berkas tidak ada di server.');
    return res.sendFile(f);
  }
  const r = await get(n, { access: 'private' });
  if (!r || r.statusCode !== 200) throw new HttpError(404, 'Berkas tidak ditemukan.');
  res.setHeader('Content-Type', r.blob.contentType);
  Readable.fromWeb(r.stream).pipe(res);
}

module.exports = { upload, removeFiles, removeNames, sendStored };