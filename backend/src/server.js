require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { auth, allow } = require('./auth');

const app = express();
// https://localhost & capacitor://localhost = asal permintaan dari aplikasi APK/iOS.
app.use(cors({ origin: [process.env.FRONTEND_URL || 'http://localhost:5173', 'https://localhost', 'capacitor://localhost'], exposedHeaders: ['X-Token'] }));
app.use(express.json({ limit: '1mb' }));

// Cek kesehatan + status migrasi kolom WhatsApp (migrasi: "ok" bila kolom sudah ada).
app.get('/api/health', async (req, res) => {
  let migrasi = 'ok';
  try { await require('./migrate').cek(); } catch (e) { console.error(e); migrasi = 'gagal: ' + (e.code || 'error'); }
  res.json({ ok: true, migrasi });
});
app.use('/api', require('./migrate'));
app.use('/api/auth', require('./routes/auth'));

// Semua rute di bawah wajib login. Pembatasan role & wilayah ada di tiap rute (lihat scope.js).
app.use('/api/dashboard', auth, require('./routes/dashboard'));
app.use('/api/kk', auth, allow('admin', 'rt', 'rw', 'warga'), require('./routes/kk'));
app.use('/api/penduduk', auth, allow('admin', 'rt', 'rw', 'warga'), require('./routes/penduduk'));
app.use('/api/jenis-surat', auth, require('./routes/jenisSurat'));
app.use('/api/pengajuan', auth, require('./routes/pengajuan'));
app.use('/api/pengaduan', auth, allow('admin', 'rt', 'rw', 'warga'), require('./routes/pengaduan'));
app.use('/api/mutasi', auth, allow('admin', 'rt', 'rw', 'warga'), require('./routes/mutasi'));
app.use('/api/users', auth, allow('admin'), require('./routes/users'));
app.use('/api/rt', auth, allow('rw', 'admin'), require('./routes/rt'));
app.use('/api/laporan', auth, allow('admin'), require('./routes/laporan'));
app.use('/api/notifikasi', auth, require('./routes/notifikasi'));
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan.' }));

// Sajikan frontend hasil build (opsional): frontend/dist
const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => { // eslint-disable-line
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'Ukuran berkas maksimal 5 MB.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Terjadi kesalahan pada server.' : err.message });
});

const port = Number(process.env.PORT || 3001);
if (require.main === module) app.listen(port, () => console.log(`SIDAK API berjalan di http://localhost:${port}`));
module.exports = app;
