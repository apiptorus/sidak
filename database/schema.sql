-- SIDAK - Sistem Informasi Desa Kragilan | Skema MySQL 8
-- Dijalankan otomatis oleh: npm run db:setup (di folder backend)

CREATE TABLE users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  nama_lengkap VARCHAR(100) NOT NULL,
  role ENUM('admin','operator','rw','rt','warga') NOT NULL,
  no_rt_binaan VARCHAR(10) NULL,
  no_rw_binaan VARCHAR(10) NULL,
  no_kk VARCHAR(16) NULL UNIQUE,
  no_wa VARCHAR(20) NULL,
  status_akun ENUM('aktif','nonaktif') NOT NULL DEFAULT 'aktif',
  dibuat_oleh_id BIGINT NULL,
  warga_id BIGINT NULL,
  perlu_aktivasi TINYINT NOT NULL DEFAULT 0,
  kode_aktivasi VARCHAR(255) NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE kartu_keluarga (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  no_kk VARCHAR(16) NOT NULL UNIQUE,
  kepala_keluarga VARCHAR(100) NOT NULL,
  alamat VARCHAR(255) NOT NULL,
  no_rt VARCHAR(10) NOT NULL,
  no_rw VARCHAR(10) NOT NULL,
  no_wa VARCHAR(20) NULL,
  status_aktivasi ENUM('menunggu','aktif','nonaktif') NOT NULL DEFAULT 'aktif',
  diaktifkan_oleh_id BIGINT NULL,
  daftar_mandiri TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE warga_profil (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NULL UNIQUE,
  kk_id BIGINT NOT NULL,
  hubungan_keluarga VARCHAR(30) NULL,
  nik VARCHAR(16) NOT NULL UNIQUE,
  nama VARCHAR(100) NOT NULL,
  alamat VARCHAR(255) NOT NULL,
  no_rt VARCHAR(10) NOT NULL,
  no_rw VARCHAR(10) NOT NULL,
  tempat_lahir VARCHAR(50) NULL,
  tanggal_lahir DATE NULL,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE jenis_surat (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  kode_surat VARCHAR(40) NOT NULL UNIQUE,
  nama_surat VARCHAR(100) NOT NULL,
  kategori VARCHAR(50) NOT NULL,
  syarat_dokumen TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE pengajuan_surat (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  kode_pengajuan VARCHAR(50) NOT NULL UNIQUE,
  warga_id BIGINT NOT NULL,
  jenis_surat_id BIGINT NOT NULL,
  tanggal_pengajuan DATE NOT NULL,
  keperluan VARCHAR(255) NULL,
  data_surat TEXT NULL,          -- isian khusus jenis surat (JSON), lihat backend/src/surat/jenisSurat.js
  jumlah INT NOT NULL DEFAULT 1,
  status ENUM('diajukan','divalidasi_rt','disetujui_rw','dicetak','ditolak_rt','ditolak_rw') NOT NULL DEFAULT 'diajukan',
  validated_by_rt_id BIGINT NULL,
  approved_by_rw_id BIGINT NULL,
  printed_by_id BIGINT NULL,
  catatan TEXT NULL,
  dicetak_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (warga_id) REFERENCES warga_profil(id),
  FOREIGN KEY (jenis_surat_id) REFERENCES jenis_surat(id),
  FOREIGN KEY (validated_by_rt_id) REFERENCES users(id),
  FOREIGN KEY (approved_by_rw_id) REFERENCES users(id),
  FOREIGN KEY (printed_by_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE lampiran_dokumen (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  pengajuan_id BIGINT NOT NULL,
  jenis_dokumen VARCHAR(30) NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  uploaded_at DATETIME NOT NULL,
  FOREIGN KEY (pengajuan_id) REFERENCES pengajuan_surat(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE pengaduan (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  kk_id BIGINT NOT NULL,
  diajukan_oleh_id BIGINT NOT NULL,
  judul VARCHAR(150) NOT NULL,
  isi TEXT NOT NULL,
  foto_path VARCHAR(255) NULL,
  status ENUM('menunggu','diproses','selesai') NOT NULL DEFAULT 'menunggu',
  tanggapan TEXT NULL,
  ditanggapi_oleh_id BIGINT NULL,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (kk_id) REFERENCES kartu_keluarga(id),
  FOREIGN KEY (diajukan_oleh_id) REFERENCES users(id),
  FOREIGN KEY (ditanggapi_oleh_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE mutasi (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  warga_id BIGINT NOT NULL,
  diajukan_oleh_id BIGINT NOT NULL,
  jenis ENUM('kelahiran','kematian','pindah','datang') NOT NULL,
  keterangan VARCHAR(255) NULL,
  tanggal_kejadian DATE NULL,
  status ENUM('menunggu','divalidasi_rt','selesai','ditolak') NOT NULL DEFAULT 'menunggu',
  validated_by_rt_id BIGINT NULL,
  catatan TEXT NULL,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (warga_id) REFERENCES warga_profil(id),
  FOREIGN KEY (diajukan_oleh_id) REFERENCES users(id),
  FOREIGN KEY (validated_by_rt_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE notifikasi (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  judul VARCHAR(150) NOT NULL,
  isi VARCHAR(255) NULL,
  tautan VARCHAR(100) NULL,
  dibaca TINYINT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_pengajuan_status ON pengajuan_surat(status);
CREATE INDEX idx_pengajuan_tanggal ON pengajuan_surat(tanggal_pengajuan);
CREATE INDEX idx_pengajuan_warga ON pengajuan_surat(warga_id);
CREATE INDEX idx_warga_kk ON warga_profil(kk_id);
CREATE INDEX idx_kk_wilayah ON kartu_keluarga(no_rw, no_rt);
CREATE INDEX idx_notif_user ON notifikasi(user_id, dibaca);
