# SIDAK — Sistem Informasi Desa Kragilan

Aplikasi pelayanan surat Desa Kragilan (mobile-first, bisa dibungkus jadi APK Android).
Sesuai SRS: **Node.js + MySQL 8**, 5 role (Admin, Operator, RT, RW, Warga).

```
sidak/
├─ database/schema.sql      Skema MySQL (users, kartu_keluarga, warga_profil, jenis_surat,
│                           pengajuan_surat, lampiran_dokumen, pengaduan, mutasi, notifikasi)
├─ backend/                 API Express (port 3001)
│  ├─ src/scope.js          ← aturan isolasi wilayah (warga / RT / RW)
│  ├─ src/routes/*.js       ← semua fitur
│  └─ scripts/              initdb.js (buat DB + data contoh), smoke-test.js (uji otomatis)
└─ frontend/                React + Vite (port 5173)
```

## Cara menjalankan (VS Code)

Syarat: **Node.js 20+** dan **MySQL 8** (bisa lewat XAMPP / Laragon / MySQL Installer).

### 1. Backend
```bash
cd backend
npm install
copy .env.example .env        # Windows (Mac/Linux: cp .env.example .env)
```
Buka `.env`, isi `DB_USER` / `DB_PASSWORD` MySQL Anda dan ganti `JWT_SECRET` dengan teks acak.

```bash
npm run db:setup              # membuat database "sidak" KOSONG, hanya akun admin (MENGHAPUS data lama)
npm run db:demo               # sama, tetapi diisi data contoh untuk demo (MENGHAPUS data lama)
npm run dev                   # API di http://localhost:3001
```

> Belum punya MySQL? Untuk uji coba cepat, di `.env` ganti `DB_DRIVER=sqlite` (tanpa install apa pun,
> butuh Node 22.5+). Untuk penggunaan sebenarnya tetap pakai MySQL.

### 2. Frontend (terminal baru)
```bash
cd frontend
npm install
npm run dev                   # buka http://localhost:5173
```
Di HP (satu Wi-Fi): buka `http://IP-KOMPUTER:5173` (Vite sudah memakai `--host`).

### 3. Uji otomatis (opsional)
```bash
cd backend
npm test        # ±125 pengecekan: alur surat, isolasi wilayah, hak akses, laporan (memakai SQLite sementara)
```

## Akun awal (hasil `db:setup`)

Database kosong dengan satu akun: **admin / admindesa13**. Ganti password setelah login pertama (Lainnya → Manajemen Akun → Reset password).
Urutan mengisi data: Admin daftarkan KK (Data KK → Daftarkan KK) → tambah Master Jenis Surat → pilih warga menjadi RT/RW (Manajemen Akun → Jadikan Warga RT/RW).

## Akun uji (hasil `db:demo`)

| Role | Login | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Operator | `operator` | `operator123` |
| RW 01 / RW 02 | `rw01` / `rw02` | `rw123` |
| RT 01 & 02 (RW 01) / RT 03 (RW 02) | `rt01` / `rt02` / `rt03` | `rt123` |
| Warga | tombol **Masuk sebagai Warga** → Nomor KK (lihat Data KK sebagai Admin, mis. `3604010101010001`) | `warga123` (aktivasi: KK ke-3, kode `DEMO2345`) |

Satu KK sengaja berstatus *menunggu* (RT 01); Admin dapat mengaktifkannya di Data KK.
**Hapus/ganti semua akun contoh sebelum dipakai sungguhan.**

## Aturan yang diterapkan

- **Dua cara menambah warga.** Admin mendaftarkan KK + anggota + akun (menu *Data KK → Daftarkan KK*). Login warga = Nomor KK + password (bcrypt). Warga juga bisa **daftar mandiri** (disahkan RT/RW). Akun yang didaftarkan petugas harus **diaktivasi** warga memakai kode aktivasi.
- **Hak RT:** hanya melihat data wilayahnya, memvalidasi surat, dan mengesahkan pendaftar mandiri. Tambah/ubah/hapus data penduduk dan penetapan RT/RW khusus Admin.
- **Hak Operator:** hanya melihat dan mencetak surat yang sudah divalidasi RT dan disetujui RW.
- **Isolasi data** (di backend, `src/scope.js`, bukan hanya tampilan):
  warga hanya data keluarganya; RT hanya RT-nya (tidak bisa melihat RT lain); RW melihat semua RT di bawah RW-nya, bukan RW lain; Admin semua.
- **Alur surat:** Warga → RT (validasi/tolak) → RW (setujui/tolak) → Operator/Admin (cari kode, input jumlah, cetak PDF) → Dicetak.
  Status: Diajukan, Divalidasi RT, Disetujui RW, Dicetak, **Ditolak RT**, **Ditolak RW** (dengan catatan).
- Kode surat otomatis `SRT/YYMMDD/XXX`. Cetak = satu transaksi (atomic) + PDF surat resmi (jumlah lembar sesuai input).
- Password di-hash **bcrypt**; semua query memakai parameter (anti SQL Injection); sesi berakhir otomatis **30 menit** tanpa aktivitas.
- Laporan (Admin): filter tanggal, kategori, periode (radio), status (radio) → KPI, grafik, tabel berubah langsung. **Ekspor PDF & Excel hanya Admin.**
- Foto KTP/KK tersimpan di `backend/uploads/` (hanya bisa dibuka pemilik, RT/RW wilayahnya, Operator, Admin).
- Tidak ada: QR Code, kasir/POS, iuran/pembayaran, UMKM, kegiatan desa, cetak online.

## Jenis surat resmi (29 jenis: 21 dari "Template dok 1" + 8 dari "Template dok 2")
- Definisi semua surat (kolom form, isi surat, format nomor, tanda tangan): `backend/src/surat/jenisSurat.js`
- Cetak PDF sesuai template desa (kop + logo): `backend/src/surat/render.js` (dipanggil `suratPdf` di `backend/src/pdf.js`)
- Form pengajuan warga otomatis menampilkan kolom khusus tiap surat; biodata pemohon (nama, NIK, TTL, alamat) diambil dari data penduduk.
  Isian disimpan di kolom `pengajuan_surat.data_surat` (JSON) dan tampil di Detail Surat untuk RT/RW/Operator.
- Database baru: `npm run db:setup` / `npm run db:demo` sudah memasang 29 jenis surat.
- **Database yang sudah berisi data:** jalankan `npm run surat:update` di folder backend (menambah kolom, memasang 21 jenis surat,
  menghapus 6 jenis lama SKD/SKTM/SKU/SKCK/SKL/SKM bila belum pernah dipakai).
- Surat dari Template dok 2 ditandatangani "An. Kepala Desa": isi `PEJABAT_JABATAN`, `PEJABAT_NAMA`, `PEJABAT_NRPD` di `backend/.env`.
- Nama Kepala Desa di tanda tangan (surat dok 1): isi `KEPALA_DESA=` di `backend/.env` (kosong = garis titik-titik).
- Nomor surat memakai format template (mis. `474 / 007 / DS.2001 / X / 2026`; 007 = nomor urut pengajuan).
- Menambah/mengubah surat: edit `jenisSurat.js`, lalu `npm run surat:update`. Jenis surat buatan Admin lewat Master Jenis Surat
  tetap bisa dipakai (dicetak dengan format umum tanpa kolom khusus).

## Build produksi
```bash
cd frontend && npm run build      # hasil di frontend/dist
cd ../backend && npm start        # API otomatis menyajikan frontend/dist di http://localhost:3001
```
Untuk Apache: jadikan reverse proxy ke port 3001 (`ProxyPass / http://localhost:3001/`), aktifkan HTTPS.

## Jadi aplikasi di HP (PWA — paling mudah)
Setelah SIDAK online dengan **HTTPS** (lihat langkah hosting), warga cukup membuka alamat webnya di Chrome HP lalu pilih
menu ⋮ → **Instal aplikasi / Tambahkan ke layar utama**. Ikon SIDAK muncul di layar HP dan terbuka layar penuh seperti aplikasi.
(File pendukung: `frontend/public/manifest.webmanifest`, `sw.js`, `icon-*.png`.) Di iPhone: Safari → Bagikan → Tambahkan ke Layar Utama.

## Jadi APK Android (Capacitor)
**Cara mudah (GitHub):** unggah proyek ke repositori GitHub (termasuk folder `.github`), buka tab **Actions → Build APK → Run workflow**, lalu unduh `sidak-apk` setelah selesai.
Server harus sudah memakai kode terbaru. Atau build manual:
```bash
cd frontend
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init SIDAK id.desa.kragilan.sidak --web-dir=dist
npm run build && npx cap add android && npx cap sync
npx cap open android              # build APK dari Android Studio
```
Isi `frontend/.env.production` dengan `VITE_API_URL=https://alamat-server-anda` sebelum `npm run build`
(server harus HTTPS dan mengizinkan CORS — sudah aktif di backend).

## Catatan teknis
- Tabel `users` memakai `username` = Nomor KK untuk akun warga. RT juga menyimpan `no_rw_binaan` (RW induknya) agar nomor RT yang sama di RW berbeda tidak tercampur.
- Menambah role/fitur baru: tambahkan rute di `backend/src/routes`, **selalu pakai `wilayah(user)`** dari `scope.js` pada query data warga.

## Update: alamat otomatis & tombol WhatsApp

- Form **Ajukan Surat** menampilkan alamat dari data KK (read-only). Jika alamat kosong, tombol kirim dinonaktifkan dan warga diminta menghubungi RT.
- Tombol **WhatsApp** (tautan `wa.me`, tanpa API/biaya): petugas (RT/RW/Operator/Admin) mendapat "Kirim Pengingat via WhatsApp" dengan pesan sesuai status surat; warga mendapat "Hubungi RT via WhatsApp".
- Nomor WA warga disimpan per KK (diisi Admin saat Daftarkan KK atau lewat tombol "No. WA" di Data KK). Nomor WA petugas diisi admin di Manajemen Akun atau sendiri di Lainnya → Profil.
- **Database yang sudah berisi data** harus dimigrasi sekali (tidak menghapus data): `cd backend && npm run db:migrate-wa`. Database baru (`db:setup`) sudah otomatis memuat kolomnya.
