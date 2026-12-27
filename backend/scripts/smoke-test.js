// Uji menyeluruh API (alur surat, isolasi wilayah, hak akses). Jalankan: npm test
// Memakai SQLite sementara (tidak menyentuh database MySQL Anda) kecuali SMOKE_USE_ENV_DB=1.
const path = require('path');
const os = require('os');
if (!process.env.SMOKE_USE_ENV_DB) {
  process.env.DB_DRIVER = 'sqlite';
  process.env.SQLITE_FILE = path.join(os.tmpdir(), `sidak-smoke-${Date.now()}.sqlite`);
}
process.env.JWT_SECRET = 'smoke-secret';
const db = require('../src/db');
const { seed } = require('./seed');
const app = require('../src/server');

let pass = 0, fail = 0;
const ok = (cond, name, extra) => { if (cond) { pass++; console.log('  ok  ', name); } else { fail++; console.log('  GAGAL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };
let base;
async function call(method, url, { token, body } = {}) {
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  let payload;
  if (body && body.__files) { // unggah berkas sungguhan (multipart), seperti dari aplikasi
    payload = new FormData();
    for (const [k, v] of Object.entries(body)) if (k !== '__files') payload.append(k, String(v));
    for (const [k, f] of Object.entries(body.__files)) payload.append(k, new Blob([Buffer.from(f.b64, 'base64')], { type: f.type }), f.name);
  } else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + url, { method, headers, body: payload });
  const ct = r.headers.get('content-type') || '';
  const data = ct.includes('json') ? await r.json() : await r.text();
  return { status: r.status, data, headers: r.headers };
}
const login = async (username, password) => (await call('POST', '/api/auth/login', { body: { username, password } })).data.token;
const loginWarga = async (no_kk, password = 'warga123') => (await call('POST', '/api/auth/login', { body: { mode: 'warga', no_kk, password } })).data.token;
const fakeImg = (name) => ({ name, type: 'image/png', b64: Buffer.from('fakepng').toString('base64') });

(async () => {
  await db.reset(); await seed();
  const server = app.listen(0); await new Promise((r) => setTimeout(r, 100));
  base = `http://127.0.0.1:${server.address().port}`;

  console.log('1. Login');
  let r = await call('POST', '/api/auth/login', { body: { username: 'admin', password: 'salah' } });
  ok(r.status === 401 && r.data.message === 'Username atau Password Salah!', 'password salah -> pesan keamanan', r.data);
  r = await call('POST', '/api/auth/login', { body: { username: 'tidakada', password: 'x' } });
  ok(r.status === 401 && r.data.message === 'Username atau Password Salah!', 'username salah -> pesan sama');
  const T = {};
  for (const [k, u, p] of [['admin', 'admin', 'admin123'], ['op', 'operator', 'operator123'], ['rw1', 'rw01', 'rw123'], ['rw2', 'rw02', 'rw123'], ['rt1', 'rt01', 'rt123'], ['rt2', 'rt02', 'rt123'], ['rt3', 'rt03', 'rt123']]) {
    T[k] = await login(u, p); ok(!!T[k], `login ${u}`);
  }
  const kkRows = await db.query("SELECT u.no_kk FROM users u WHERE u.role='warga' ORDER BY u.id");
  const kkA = kkRows[0].no_kk, kkB = kkRows[4].no_kk; // A di RT01/RW01, B di RT02/RW01
  T.wA = await loginWarga(kkA); T.wB = await loginWarga(kkB);
  ok(!!T.wA && !!T.wB, 'login warga via Nomor KK + password');
  r = await call('POST', '/api/auth/login', { body: { mode: 'warga', no_kk: 'admin' } });
  ok(r.status === 401, 'akun staf tidak bisa login lewat mode warga');
  r = await call('POST', '/api/auth/login', { body: { username: kkA, password: 'warga123' } });
  ok(r.status === 401, 'warga tidak bisa login lewat form username staf');
  const inactive = (await db.query("SELECT no_kk FROM users WHERE role='warga' AND status_akun='nonaktif'"))[0].no_kk;
  r = await call('POST', '/api/auth/login', { body: { mode: 'warga', no_kk: inactive, password: 'warga123' } });
  ok(r.status === 403, 'KK belum diaktifkan RT tidak bisa login', r.data);
  r = await call('GET', '/api/dashboard');
  ok(r.status === 401, 'tanpa token ditolak');
  r = await call('GET', '/api/dashboard', { token: T.admin });
  ok(!!r.headers.get('x-token'), 'token sesi diperbarui di tiap request');

  console.log('2. Dashboard per role (angka dari database)');
  for (const k of ['admin', 'op', 'rt1', 'rw1', 'wA']) {
    r = await call('GET', '/api/dashboard', { token: T[k] });
    ok(r.status === 200 && r.data.stats && r.data.status, `dashboard ${k}`, r.data);
  }
  r = await call('GET', '/api/dashboard', { token: T.admin });
  const totalPenduduk = r.data.stats.penduduk;
  const dbCount = Number((await db.query('SELECT COUNT(*) c FROM warga_profil'))[0].c);
  ok(totalPenduduk === dbCount, 'Total Penduduk admin = isi tabel', [totalPenduduk, dbCount]);
  r = await call('GET', '/api/dashboard', { token: T.rt1 });
  const rt1Pop = Number((await db.query("SELECT COUNT(*) c FROM warga_profil WHERE no_rt='01' AND no_rw='01'"))[0].c);
  ok(r.data.stats.penduduk === rt1Pop, 'angka dashboard RT hanya wilayahnya', [r.data.stats.penduduk, rt1Pop]);
  r = await call('GET', '/api/dashboard', { token: T.rw1 });
  ok(r.data.stats.jumlah_rt === 2, 'RW01 punya 2 RT', r.data.stats);

  console.log('3. Isolasi wilayah');
  r = await call('GET', '/api/kk', { token: T.rt1 });
  ok(r.data.length > 0 && r.data.every((k) => k.no_rt === '01' && k.no_rw === '01'), 'RT01 hanya melihat KK RT01');
  r = await call('GET', '/api/kk', { token: T.rw1 });
  ok(r.data.some((k) => k.no_rt === '01') && r.data.some((k) => k.no_rt === '02') && r.data.every((k) => k.no_rw === '01'), 'RW01 melihat RT01 & RT02, bukan RW02');
  r = await call('GET', '/api/kk', { token: T.rw2 });
  ok(r.data.every((k) => k.no_rw === '02') && r.data.length > 0, 'RW02 hanya RW02');
  const kkRt2 = (await db.query("SELECT id FROM kartu_keluarga WHERE no_rt='02' AND no_rw='01'"))[0].id;
  const kkRt3 = (await db.query("SELECT id FROM kartu_keluarga WHERE no_rt='03' AND no_rw='02'"))[0].id;
  r = await call('GET', `/api/kk/${kkRt2}`, { token: T.rt1 });
  ok(r.status === 404, 'RT01 tidak bisa buka KK RT02 (ubah ID)');
  r = await call('GET', `/api/kk/${kkRt2}`, { token: T.rw1 });
  ok(r.status === 200, 'RW01 bisa buka KK RT02 (di bawahnya)');
  r = await call('GET', `/api/kk/${kkRt3}`, { token: T.rw1 });
  ok(r.status === 404, 'RW01 tidak bisa buka KK RT03/RW02');
  r = await call('GET', '/api/kk', { token: T.wA });
  ok(r.data.length === 1 && r.data[0].no_kk === kkA, 'warga hanya melihat KK sendiri');
  const kkOther = (await db.query('SELECT id FROM kartu_keluarga WHERE no_kk<>?', [kkA]))[0].id;
  r = await call('GET', `/api/kk/${kkOther}`, { token: T.wA });
  ok(r.status === 404, 'warga tidak bisa buka KK warga lain');
  r = await call('GET', '/api/kk/saya', { token: T.wA });
  ok(r.status === 200 && r.data.no_kk === kkA && r.data.anggota.length >= 2, 'warga: Data keluarga Anda');
  r = await call('GET', '/api/penduduk', { token: T.wA });
  ok(r.data.every((p) => p.no_kk === kkA), 'penduduk: warga hanya keluarganya');
  r = await call('GET', '/api/penduduk', { token: T.rt2 });
  ok(r.data.every((p) => p.no_rt === '02' && p.no_rw === '01'), 'penduduk: RT02 hanya wilayahnya');
  r = await call('GET', '/api/rt', { token: T.rw1 });
  ok(r.data.length === 2 && r.data.every((x) => x.no_rw === '01'), 'Daftar RT untuk RW01 = 2 RT di bawahnya', r.data);
  r = await call('GET', '/api/rt', { token: T.rt1 });
  ok(r.status === 403, 'RT tidak boleh membuka daftar RT');
  r = await call('GET', '/api/users', { token: T.rt1 });
  ok(r.status === 403, 'RT tidak boleh kelola akun');
  r = await call('GET', '/api/laporan', { token: T.wA });
  ok(r.status === 403, 'warga tidak boleh buka laporan');

  console.log('4. Admin mendaftarkan KK + akun warga (warga aktivasi dengan kode)');
  r = await call('POST', '/api/kk', { token: T.wA, body: { no_kk: '1111111111111111' } });
  ok(r.status === 403, 'warga tidak bisa mendaftar KK');
  const baru = { no_kk: '3604019999990001', alamat: 'Kp. Baru No. 1', no_rt: '1', no_rw: '1',
    anggota: [{ nik: '3604019999990101', nama: 'Warga Baru', hubungan_keluarga: 'Kepala Keluarga', tempat_lahir: 'Serang', tanggal_lahir: '1990-01-01' }, { nik: '3604019999990102', nama: 'Istri Baru', hubungan_keluarga: 'Istri' }] };
  r = await call('POST', '/api/kk', { token: T.admin, body: { ...baru, no_kk: '123' } });
  ok(r.status === 400, 'validasi No. KK 16 digit');
  r = await call('POST', '/api/kk', { token: T.rt1, body: baru });
  ok(r.status === 403, 'RT tidak bisa menambah KK');
  const r2 = await call('POST', '/api/kk', { token: T.admin, body: baru });
  ok(r2.status === 201 && r2.data.kode_aktivasi, 'Admin mendaftarkan KK baru', r2.data);
  const newKk = (await db.query('SELECT * FROM kartu_keluarga WHERE no_kk=?', [baru.no_kk]))[0];
  ok(newKk.no_rt === '01' && newKk.no_rw === '01', 'wilayah KK baru sesuai isian admin', newKk);
  r = await call('POST', '/api/kk', { token: T.admin, body: baru });
  ok(r.status === 409, 'No. KK ganda ditolak');
  const kodeAkt = r2.data.kode_aktivasi;
  r = await call('POST', '/api/auth/login', { body: { mode: 'warga', no_kk: baru.no_kk } });
  ok(r.status === 403, 'sebelum aktivasi tidak bisa login');
  r = await call('POST', '/api/auth/aktivasi', { body: { no_kk: baru.no_kk, kode: 'SALAH123', password: 'rahasia1' } });
  ok(r.status === 400, 'kode aktivasi salah ditolak');
  r = await call('POST', '/api/auth/aktivasi', { body: { no_kk: baru.no_kk, kode: kodeAkt.toLowerCase(), password: 'rahasia1' } });
  ok(r.status === 200, 'aktivasi membuat password', r.data);
  r = await call('POST', '/api/auth/aktivasi', { body: { no_kk: baru.no_kk, kode: kodeAkt, password: 'lainlagi' } });
  ok(r.status === 400, 'kode hanya sekali pakai');
  T.wN = await loginWarga(baru.no_kk, 'rahasia1');
  ok(!!T.wN, 'warga baru login setelah aktivasi');
  const [akunN] = await db.query('SELECT password FROM users WHERE no_kk=?', [baru.no_kk]);
  ok(akunN.password.startsWith('$2') && !akunN.password.includes('rahasia1'), 'password warga di-hash bcrypt');
  r = await call('GET', '/api/kk', { token: T.rt2 });
  ok(!r.data.some((k) => k.no_kk === baru.no_kk), 'RT02 tidak melihat KK baru milik RT01');
  r = await call('PUT', `/api/kk/${newKk.id}/status`, { token: T.rt1, body: { status_aktivasi: 'nonaktif' } });
  ok(r.status === 403, 'RT tidak bisa mengubah status KK');
  r = await call('PUT', `/api/kk/${(await db.query("SELECT id FROM kartu_keluarga WHERE status_aktivasi='menunggu'"))[0].id}/status`, { token: T.admin, body: { status_aktivasi: 'aktif' } });
  ok(r.status === 200, 'Admin mengaktifkan KK yang menunggu');
  r = await call('POST', '/api/auth/login', { body: { mode: 'warga', no_kk: inactive, password: 'warga123' } });
  ok(r.status === 200, 'akun yang diaktifkan Admin bisa login');

  console.log('5. Alur surat: Warga -> RT -> RW -> Operator');
  const wargaIdN = (await db.query('SELECT id FROM warga_profil WHERE nik=?', ['3604019999990101']))[0].id;
  const jenis = (await db.query("SELECT id FROM jenis_surat WHERE kode_surat='SK_ORANG_TUA'"))[0].id;
  const DS = JSON.stringify({ ayah: 'Budi Santoso', ibu: 'Siti Aminah', jk: 'Laki-laki', agama: 'Islam', status_kawin: 'Belum Kawin' });
  r = await call('POST', '/api/pengajuan', { token: T.wN, body: { warga_id: wargaIdN, jenis_surat_id: jenis, keperluan: 'Melamar kerja' } });
  ok(r.status === 400, 'ajukan tanpa foto KTP/KK ditolak', r.data);
  r = await call('POST', '/api/pengajuan', { token: T.wN, body: { warga_id: (await db.query('SELECT id FROM warga_profil WHERE kk_id<>?', [newKk.id]))[0].id, jenis_surat_id: jenis, keperluan: 'x', data_surat: DS, __files: { ktp: fakeImg('a.png'), kk: fakeImg('b.png') } } });
  ok(r.status === 400, 'tidak bisa mengajukan untuk anggota keluarga lain', r.data);
  r = await call('POST', '/api/pengajuan', { token: T.wN, body: { warga_id: wargaIdN, jenis_surat_id: jenis, keperluan: 'Melamar kerja', data_surat: DS, __files: { ktp: fakeImg('ktp.png'), kk: fakeImg('kk.png') } } });
  ok(r.status === 201 && /^SRT\/\d{6}\/\d{3}$/.test(r.data.kode_pengajuan), 'warga mengajukan surat, kode otomatis SRT/YYMMDD/XXX', r.data);
  const pid = r.data.id, kode = r.data.kode_pengajuan;
  r = await call('POST', '/api/pengajuan', { token: T.wN, body: { warga_id: wargaIdN, jenis_surat_id: jenis, keperluan: 'x', data_surat: JSON.stringify({ ayah: 'Budi' }), __files: { ktp: fakeImg('k.png'), kk: fakeImg('k.png') } } });
  ok(r.status === 400 && /wajib diisi/.test(r.data.message), 'isian wajib surat (nama ibu, agama, dll) divalidasi', r.data);
  r = await call('POST', '/api/pengajuan', { token: T.wN, body: { warga_id: wargaIdN, jenis_surat_id: jenis, keperluan: 'x', data_surat: JSON.stringify({ ayah: 'B', ibu: 'S', jk: 'Banci', agama: 'Islam', status_kawin: 'Kawin' }), __files: { ktp: fakeImg('k.png'), kk: fakeImg('k.png') } } });
  ok(r.status === 400, 'pilihan di luar daftar ditolak', r.data);
  r = await call('GET', '/api/jenis-surat', { token: T.wN });
  ok(r.data.length >= 29 && r.data.every((j) => j.ada_template && j.fields.length > 0), '29 jenis surat resmi terpasang dengan kolom isian', r.data.length);
  ok(!r.data.flatMap((j) => j.fields).some((f) => ['nama', 'nik', 'ttl', 'alamat'].includes(f.key)), 'biodata pemohon tidak diminta ulang (otomatis dari data penduduk)');
  r = await call('GET', `/api/pengajuan/${pid}`, { token: T.wN });
  ok(r.data.status === 'diajukan' && r.data.lampiran.length === 2, 'status Diajukan + 2 lampiran');
  const lid = r.data.lampiran[0].id;
  ok(r.data.isian.some((x) => x.label === 'Nama Ayah' && x.value === 'Budi Santoso'), 'isian surat tersimpan & tampil di detail', r.data.isian);
  r = await call('GET', `/api/pengajuan/lampiran/${lid}`, { token: T.wN });
  ok(r.status === 200, 'pemilik bisa lihat lampiran');
  r = await call('GET', `/api/pengajuan/lampiran/${lid}`, { token: T.wA });
  ok(r.status === 404, 'warga lain tidak bisa lihat lampiran');
  r = await call('GET', `/api/pengajuan/lampiran/${lid}`, { token: T.rt2 });
  ok(r.status === 404, 'RT02 tidak bisa lihat lampiran milik RT01');
  r = await call('GET', `/api/pengajuan/${pid}`, { token: T.wA });
  ok(r.status === 404, 'warga lain tidak bisa melihat pengajuan (ubah ID)');
  r = await call('GET', `/api/pengajuan/${pid}`, { token: T.rt2 });
  ok(r.status === 404, 'RT02 tidak bisa melihat pengajuan RT01');
  r = await call('GET', `/api/pengajuan?status=diajukan`, { token: T.rt1 });
  ok(r.data.some((x) => x.id === pid), 'muncul di antrean RT01');
  r = await call('GET', `/api/pengajuan?status=diajukan`, { token: T.rt2 });
  ok(!r.data.some((x) => x.id === pid), 'tidak muncul di antrean RT02');
  r = await call('POST', `/api/pengajuan/${pid}/approve-rw`, { token: T.rw1, body: { aksi: 'setuju' } });
  ok(r.status === 409, 'RW tidak bisa menyetujui sebelum divalidasi RT');
  r = await call('POST', `/api/pengajuan/${pid}/validasi-rt`, { token: T.rt2, body: { aksi: 'setuju' } });
  ok(r.status === 404, 'RT02 tidak bisa memvalidasi surat RT01');
  r = await call('POST', `/api/pengajuan/${pid}/cetak`, { token: T.op, body: { jumlah: 1 } });
  ok(r.status === 404, 'Operator tidak bisa cetak sebelum disetujui RW');
  r = await call('POST', `/api/pengajuan/${pid}/validasi-rt`, { token: T.rt1, body: { aksi: 'setuju' } });
  ok(r.status === 200 && r.data.status === 'divalidasi_rt', 'RT01 validasi');
  r = await call('POST', `/api/pengajuan/${pid}/approve-rw`, { token: T.rw2, body: { aksi: 'setuju' } });
  ok(r.status === 404, 'RW02 tidak bisa menyetujui surat RW01');
  r = await call('POST', `/api/pengajuan/${pid}/approve-rw`, { token: T.rt1, body: { aksi: 'setuju' } });
  ok(r.status === 403, 'RT tidak boleh approve sebagai RW');
  r = await call('GET', `/api/pengajuan?status=divalidasi_rt`, { token: T.rw1 });
  ok(r.data.some((x) => x.id === pid), 'muncul di antrean RW01');
  r = await call('POST', `/api/pengajuan/${pid}/approve-rw`, { token: T.rw1, body: { aksi: 'setuju' } });
  ok(r.status === 200 && r.data.status === 'disetujui_rw', 'RW01 menyetujui');
  r = await call('GET', `/api/pengajuan/kode/${encodeURIComponent(kode.toLowerCase())}`, { token: T.op });
  ok(r.status === 200 && r.data.nama_warga === 'Warga Baru' && r.data.status === 'disetujui_rw', 'Operator cari kode -> data warga tampil otomatis', r.data);
  r = await call('GET', `/api/pengajuan/kode/${encodeURIComponent(kode)}`, { token: T.rt1 });
  ok(r.status === 403, 'RT tidak boleh memakai pencarian kode operator');
  r = await call('POST', `/api/pengajuan/${pid}/cetak`, { token: T.op, body: { jumlah: 0 } });
  ok(r.status === 400, 'jumlah 0 ditolak');
  r = await call('POST', `/api/pengajuan/${pid}/cetak`, { token: T.op, body: { jumlah: 2 } });
  ok(r.status === 200 && r.data.status === 'dicetak', 'Operator cetak 2 lembar');
  r = await call('POST', `/api/pengajuan/${pid}/cetak`, { token: T.op, body: { jumlah: 1 } });
  ok(r.status === 409, 'tidak bisa dicetak dua kali');
  r = await call('GET', `/api/pengajuan/${pid}/pdf`, { token: T.op });
  ok(r.status === 200 && (r.headers.get('content-type') || '').includes('pdf'), 'PDF surat tersedia');
  r = await call('GET', `/api/pengajuan/${pid}/pdf`, { token: T.wN });
  ok(r.status === 403, 'warga tidak bisa cetak PDF (cetak hanya di kantor desa)');
  r = await call('GET', `/api/pengajuan/${pid}`, { token: T.wN });
  ok(r.data.status === 'dicetak' && r.data.jumlah === 2 && r.data.dicetak_oleh === 'Operator Desa' && r.data.disetujui_oleh && r.data.divalidasi_oleh, 'riwayat lengkap: validator, penyetuju, pencetak', r.data);
  r = await call('DELETE', `/api/pengajuan/${pid}`, { token: T.wN });
  ok(r.status === 409, 'surat yang sudah diproses tidak bisa dibatalkan');
  r = await call('GET', '/api/notifikasi', { token: T.wN });
  ok(r.data.items.length >= 3 && r.data.belum_dibaca >= 3, 'warga menerima notifikasi tiap perubahan status', r.data.items.map((i) => i.judul));
  await call('POST', '/api/notifikasi/baca', { token: T.wN, body: {} });
  r = await call('GET', '/api/notifikasi/jumlah', { token: T.wN });
  ok(r.data.belum_dibaca === 0, 'tandai notifikasi dibaca');
  r = await call('GET', '/api/notifikasi', { token: T.wA });
  ok(!r.data.items.some((i) => i.isi && i.isi.includes('Warga Baru')), 'notifikasi tidak bocor ke warga lain');

  console.log('6. Penolakan RT & RW + pembatalan');
  async function ajukan(token, wid, ket) {
    const x = await call('POST', '/api/pengajuan', { token, body: { warga_id: wid, jenis_surat_id: jenis, keperluan: ket, data_surat: DS, __files: { ktp: fakeImg('k.png'), kk: fakeImg('k.png') } } });
    return x.data.id;
  }
  const p2 = await ajukan(T.wN, wargaIdN, 'Tes tolak RT');
  r = await call('POST', `/api/pengajuan/${p2}/validasi-rt`, { token: T.rt1, body: { aksi: 'tolak' } });
  ok(r.status === 400, 'tolak tanpa catatan ditolak');
  r = await call('POST', `/api/pengajuan/${p2}/validasi-rt`, { token: T.rt1, body: { aksi: 'tolak', catatan: 'Foto KTP buram' } });
  ok(r.data.status === 'ditolak_rt', 'RT menolak -> Ditolak RT');
  r = await call('GET', `/api/pengajuan/${p2}`, { token: T.wN });
  ok(r.data.status === 'ditolak_rt' && r.data.catatan === 'Foto KTP buram', 'warga melihat catatan penolakan');
  const p3 = await ajukan(T.wN, wargaIdN, 'Tes tolak RW');
  await call('POST', `/api/pengajuan/${p3}/validasi-rt`, { token: T.rt1, body: { aksi: 'setuju' } });
  r = await call('POST', `/api/pengajuan/${p3}/approve-rw`, { token: T.rw1, body: { aksi: 'tolak', catatan: 'Data tidak sesuai' } });
  ok(r.data.status === 'ditolak_rw', 'RW menolak -> Ditolak RW (dibedakan dari Ditolak RT)');
  const p4 = await ajukan(T.wN, wargaIdN, 'Tes batal');
  r = await call('DELETE', `/api/pengajuan/${p4}`, { token: T.wN });
  ok(r.status === 200, 'warga membatalkan pengajuan yang belum diproses');

  console.log('7. Pengaduan');
  r = await call('POST', '/api/pengaduan', { token: T.wN, body: { judul: 'Jalan rusak', isi: 'Jalan depan rumah berlubang' } });
  ok(r.status === 201, 'warga kirim pengaduan'); const gid = r.data.id;
  r = await call('GET', '/api/pengaduan', { token: T.rt1 });
  ok(r.data.some((g) => g.id === gid), 'RT01 melihat pengaduan'); 
  r = await call('GET', '/api/pengaduan', { token: T.rt2 });
  ok(!r.data.some((g) => g.id === gid), 'RT02 tidak melihat pengaduan RT01');
  r = await call('GET', '/api/pengaduan', { token: T.rw1 });
  ok(r.data.some((g) => g.id === gid), 'RW01 melihat pengaduan RT di bawahnya');
  r = await call('GET', '/api/pengaduan', { token: T.wA });
  ok(!r.data.some((g) => g.id === gid), 'warga lain tidak melihat pengaduan');
  r = await call('PUT', `/api/pengaduan/${gid}`, { token: T.rt2, body: { status: 'selesai' } });
  ok(r.status === 404, 'RT02 tidak bisa menanggapi');
  r = await call('PUT', `/api/pengaduan/${gid}`, { token: T.rw1, body: { status: 'selesai' } });
  ok(r.status === 403, 'RW hanya melihat, tidak menanggapi');
  r = await call('PUT', `/api/pengaduan/${gid}`, { token: T.rt1, body: { status: 'diproses', tanggapan: 'Akan diperbaiki' } });
  ok(r.status === 200, 'RT01 menanggapi');
  r = await call('GET', `/api/pengaduan/${gid}`, { token: T.wN });
  ok(r.data.status === 'diproses' && r.data.tanggapan === 'Akan diperbaiki', 'warga melihat tanggapan');

  console.log('8. Mutasi');
  r = await call('POST', '/api/mutasi', { token: T.wN, body: { warga_id: wargaIdN, jenis: 'pindah', keterangan: 'Pindah kota' } });
  ok(r.status === 201, 'warga ajukan mutasi'); const mid = r.data.id;
  r = await call('PUT', `/api/mutasi/${mid}/selesai`, { token: T.admin, body: {} });
  ok(r.status === 409, 'admin tidak bisa rekap sebelum RT validasi');
  r = await call('PUT', `/api/mutasi/${mid}/validasi`, { token: T.rt2, body: { aksi: 'setuju' } });
  ok(r.status === 404, 'RT02 tidak bisa validasi mutasi RT01');
  r = await call('PUT', `/api/mutasi/${mid}/validasi`, { token: T.rt1, body: { aksi: 'setuju' } });
  ok(r.data.status === 'divalidasi_rt', 'RT01 validasi mutasi');
  r = await call('PUT', `/api/mutasi/${mid}/selesai`, { token: T.admin, body: {} });
  ok(r.data.status === 'selesai', 'admin rekap mutasi');
  r = await call('GET', '/api/dashboard', { token: T.admin });
  ok(r.data.stats.mutasi >= 3, 'Total Mutasi di dashboard admin dari database', r.data.stats);

  console.log('9. Master data & akun');
  r = await call('POST', '/api/jenis-surat', { token: T.op, body: { kode_surat: 'X1', nama_surat: 'Tes', kategori: 'Tes' } });
  ok(r.status === 403, 'operator tidak boleh ubah master jenis surat');
  r = await call('POST', '/api/jenis-surat', { token: T.admin, body: { kode_surat: 'sktes', nama_surat: 'Surat Tes', kategori: 'Tes' } });
  ok(r.status === 201, 'admin tambah jenis surat'); const jid = r.data.id;
  r = await call('POST', '/api/jenis-surat', { token: T.admin, body: { kode_surat: 'SKTES', nama_surat: 'Dobel', kategori: 'Tes' } });
  ok(r.status === 409, 'kode surat unik');
  r = await call('PUT', `/api/jenis-surat/${jid}`, { token: T.admin, body: { kode_surat: 'SKTES', nama_surat: 'Surat Tes 2', kategori: 'Tes' } });
  ok(r.status === 200, 'admin ubah jenis surat');
  r = await call('DELETE', `/api/jenis-surat/${jid}`, { token: T.admin });
  ok(r.status === 200, 'admin hapus jenis surat');
  r = await call('DELETE', `/api/jenis-surat/${jenis}`, { token: T.admin });
  ok(r.status === 409, 'jenis surat yang dipakai tidak bisa dihapus');
  r = await call('POST', '/api/users', { token: T.admin, body: { username: 'rt04', password: 'rt12345', nama_lengkap: 'Ketua RT 04', role: 'rt', no_rt_binaan: '4', no_rw_binaan: '1' } });
  ok(r.status === 201, 'admin membuat akun RT');
  const t4 = await login('rt04', 'rt12345');
  r = await call('GET', '/api/kk', { token: t4 });
  ok(r.status === 200 && r.data.length === 0, 'RT04 baru: wilayahnya kosong (tidak melihat RT lain)');
  r = await call('POST', '/api/users', { token: T.admin, body: { username: 'warga9', password: 'abcdef', nama_lengkap: 'X', role: 'warga' } });
  ok(r.status === 400, 'akun warga tidak dibuat lewat manajemen akun');
  const rt4Id = (await db.query("SELECT id FROM users WHERE username='rt04'"))[0].id;
  r = await call('PUT', `/api/users/${rt4Id}/status`, { token: T.op, body: { status_akun: 'nonaktif' } });
  ok(r.status === 403, 'operator tidak bisa menonaktifkan RT');
  r = await call('PUT', `/api/users/${rt4Id}/status`, { token: T.admin, body: { status_akun: 'nonaktif' } });
  ok(r.status === 200, 'admin menonaktifkan akun');
  r = await call('GET', '/api/dashboard', { token: t4 });
  ok(r.status === 401, 'akun nonaktif langsung ditolak walau token masih ada');
  r = await call('POST', `/api/users/${rt4Id}/reset-password`, { token: T.op, body: { password: 'baru1234' } });
  ok(r.status === 403, 'operator tidak bisa reset password');
  r = await call('POST', `/api/users/${rt4Id}/reset-password`, { token: T.admin, body: { password: 'baru1234' } });
  ok(r.status === 200, 'admin reset password');
  r = await call('POST', '/api/auth/ganti-password', { token: T.wN, body: { password_lama: 'rahasia1', password_baru: 'baru1234' } });
  ok(r.status === 200 && !!(await loginWarga(baru.no_kk, 'baru1234')), 'warga bisa ganti password');
  const adminId = (await db.query("SELECT id FROM users WHERE username='admin'"))[0].id;
  for (const [m, u, body] of [['POST', `/api/users/${adminId}/reset-password`, { password: 'curi1234' }], ['PUT', `/api/users/${adminId}/status`, { status_akun: 'nonaktif' }], ['POST', '/api/users', { username: 'adm2', password: 'curi1234', nama_lengkap: 'x', role: 'admin' }]]) {
    r = await call(m, u, { token: T.op, body });
    ok(r.status === 403, `operator ditolak: ${m} ${u}`);
  }
  r = await call('POST', `/api/kk/${newKk.id}/kode-aktivasi`, { token: T.rt1 });
  ok(r.status === 403, 'RT tidak bisa membuat kode aktivasi');
  r = await call('POST', `/api/kk/${newKk.id}/kode-aktivasi`, { token: T.admin });
  ok(r.status === 200 && !(await loginWarga(baru.no_kk, 'baru1234')), 'kode baru membatalkan password lama');
  r = await call('GET', '/api/dashboard', { token: T.wN });
  ok(r.status === 401, 'sesi lama ikut berakhir');
  r = await call('POST', '/api/auth/login', { body: { mode: 'warga', no_kk: '0000000000000000' } });
  ok(r.status === 401, 'Nomor KK yang tidak terdaftar ditolak');
  const pw = (await db.query("SELECT password FROM users WHERE username='admin'"))[0].password;
  ok(pw !== 'admin123' && pw.length > 20, 'password tersimpan ter-hash');
  r = await call('POST', '/api/penduduk', { token: T.admin, body: { kk_id: newKk.id, nik: '3604019999990103', nama: 'Anak Baru', hubungan_keluarga: 'Anak' } });
  ok(r.status === 201, 'admin tambah anggota KK');
  for (const m of ['PUT', 'DELETE']) {
    r = await call(m, `/api/penduduk/${wargaIdN}`, { token: T.rt1, body: { nama: 'x', nik: '3604019999990101' } });
    ok(r.status === 403, `RT tidak bisa ${m} penduduk`);
  }
  r = await call('POST', '/api/penduduk', { token: T.rt2, body: { kk_id: newKk.id, nik: '3604019999990104', nama: 'Intruder' } });
  ok(r.status === 403, 'RT tidak bisa tambah anggota');

  console.log('9b. Daftar mandiri -> disahkan RT/RW');
  const mandiri = (n) => ({ no_kk: `360401888888000${n}`, alamat: 'Kp. Mandiri', no_rt: '1', no_rw: '1', password: 'mandiri1', anggota: [{ nik: `360401888888010${n}`, nama: `Mandiri ${n}` }] });
  r = await call('POST', '/api/auth/daftar', { body: { ...mandiri(1), no_rt: '77' , no_rw: '77' } });
  ok(r.status === 400, 'wilayah yang tidak ada ditolak');
  r = await call('POST', '/api/auth/daftar', { body: { ...mandiri(1), password: '123' } });
  ok(r.status === 400, 'password pendek ditolak');
  for (const n of [1, 2]) { r = await call('POST', '/api/auth/daftar', { body: mandiri(n) }); ok(r.status === 201, `daftar mandiri ${n}`, r.data); }
  const masuk = (n) => call('POST', '/api/auth/login', { body: { mode: 'warga', no_kk: mandiri(n).no_kk, password: 'mandiri1' } });
  r = await masuk(1);
  ok(r.status === 403 && /pengesahan/.test(r.data.message), 'belum disahkan -> belum bisa login', r.data);
  const idKk = async (n) => (await db.query('SELECT id FROM kartu_keluarga WHERE no_kk=?', [mandiri(n).no_kk]))[0]?.id;
  const k1 = await idKk(1), k2 = await idKk(2);
  r = await call('POST', `/api/kk/${k1}/pengesahan`, { token: T.rt2, body: { aksi: 'setuju' } });
  ok(r.status === 404, 'RT lain tidak bisa mengesahkan');
  r = await call('POST', `/api/kk/${k1}/pengesahan`, { token: T.rw2, body: { aksi: 'setuju' } });
  ok(r.status === 404, 'RW lain tidak bisa mengesahkan');
  r = await call('POST', `/api/kk/${k1}/pengesahan`, { token: T.wA, body: { aksi: 'setuju' } });
  ok(r.status === 403, 'warga tidak bisa mengesahkan');
  r = await call('POST', `/api/kk/${k1}/pengesahan`, { token: T.rw1, body: { aksi: 'setuju' } });
  ok(r.status === 200 && (await masuk(1)).status === 200, 'RW mengesahkan -> bisa login');
  r = await call('POST', `/api/kk/${k2}/pengesahan`, { token: T.rt1, body: { aksi: 'tolak' } });
  ok(r.status === 200 && !(await idKk(2)), 'RT menolak -> data dihapus');

  console.log('9c. Perbaikan bug foto pengaduan');
  r = await call('POST', '/api/pengaduan', { token: T.wA, body: { judul: 'a', isi: 'b', __files: { foto: fakeImg('a.png') } } });
  r = await call('GET', `/api/pengaduan/${r.data.id}/foto`, { token: T.wA });
  ok(r.status === 200, 'foto pengaduan bisa dibuka');

  console.log('9d. Operator hanya cetak surat');
  for (const u of ['/api/kk', '/api/penduduk', '/api/pengaduan', '/api/mutasi', '/api/users', '/api/rt', '/api/laporan']) {
    r = await call('GET', u, { token: T.op });
    ok(r.status === 403, `operator ditolak: ${u}`);
  }
  r = await call('GET', '/api/pengajuan', { token: T.op });
  ok(r.status === 200 && r.data.length > 0 && r.data.every((x) => ['disetujui_rw', 'dicetak'].includes(x.status)), 'operator hanya melihat surat siap cetak / dicetak');
  const [belum] = await db.query("SELECT id, kode_pengajuan FROM pengajuan_surat WHERE status='divalidasi_rt' LIMIT 1");
  r = await call('GET', `/api/pengajuan/${belum.id}`, { token: T.op });
  ok(r.status === 404, 'operator tidak bisa membuka surat yang belum disetujui');

  console.log('10. Laporan & ekspor');
  r = await call('GET', '/api/laporan?periode=harian', { token: T.admin });
  ok(r.status === 200 && r.data.kpi.total > 0 && r.data.series.length > 0 && r.data.rows.length > 0, 'laporan admin berisi data nyata', r.data.kpi);
  const total = r.data.kpi.total;
  r = await call('GET', '/api/laporan?status=selesai', { token: T.admin });
  ok(r.status === 200 && r.data.rows.every((x) => x.status === 'dicetak') && r.data.kpi.total === total, 'filter status mengubah tabel, KPI tetap');
  r = await call('GET', '/api/laporan?periode=bulanan', { token: T.admin });
  ok(r.data.series.every((s) => /^\d{4}-\d{2}$/.test(s.label)), 'periode bulanan');
  r = await call('GET', '/api/laporan?periode=mingguan', { token: T.admin });
  ok(r.data.series.length > 0, 'periode mingguan');
  const kat = r.data.kategori_tersedia[0];
  r = await call('GET', `/api/laporan?kategori=${encodeURIComponent(kat)}`, { token: T.admin });
  ok(r.data.rows.every((x) => x.kategori === kat), 'filter kategori');
  r = await call('GET', `/api/laporan?from=2000-01-01&to=2000-01-02`, { token: T.admin });
  ok(r.data.kpi.total === 0, 'filter rentang tanggal');
  r = await call('GET', '/api/laporan/export?format=pdf', { token: T.admin });
  ok(r.status === 200, 'ekspor PDF');
  r = await call('GET', '/api/laporan/export?format=xlsx', { token: T.admin });
  ok(r.status === 200, 'ekspor Excel');
  r = await call('GET', '/api/laporan/export?format=xlsx', { token: T.op });
  ok(r.status === 403, 'operator tidak bisa ekspor laporan');

  console.log(`\nHasil: ${pass} lulus, ${fail} gagal`);
  server.close(); await db.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
