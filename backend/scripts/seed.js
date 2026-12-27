// Data contoh untuk demo/uji. Password akun uji tercantum di README.
const bcrypt = require('bcryptjs');
const db = require('../src/db');
const { nowStr, todayStr, addDays } = require('../src/util');
const { pasangJenisSurat, formFields, getJenisSurat, JENIS_SURAT } = require('../src/surat');

const pad = (n, l = 2) => String(n).padStart(l, '0');

async function seed() {
  const hash = {};
  const h = async (pw) => (hash[pw] ||= await bcrypt.hash(pw, 10));
  const now = nowStr();
  const user = async (username, pw, nama, role, rt, rw, noKk) =>
    (await db.run('INSERT INTO users (username,password,nama_lengkap,role,no_rt_binaan,no_rw_binaan,no_kk,status_akun,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
      [username, await h(pw), nama, role, rt || null, rw || null, noKk || null, 'aktif', now])).insertId;

  await user('admin', 'admin123', 'Administrator', 'admin');
  const op = await user('operator', 'operator123', 'Operator Desa', 'operator');
  await user('rw01', 'rw123', 'Ketua RW 01', 'rw', null, '01');
  await user('rw02', 'rw123', 'Ketua RW 02', 'rw', null, '02');
  const rtId = {};
  rtId['01-01'] = await user('rt01', 'rt123', 'Ketua RT 01/01', 'rt', '01', '01');
  rtId['02-01'] = await user('rt02', 'rt123', 'Ketua RT 02/01', 'rt', '02', '01');
  rtId['03-02'] = await user('rt03', 'rt123', 'Ketua RT 03/02', 'rt', '03', '02');

  await pasangJenisSurat(db); // 21 jenis surat resmi (template desa)
  const jenisRows = await db.query('SELECT id, kode_surat FROM jenis_surat ORDER BY id');
  const jenisIds = jenisRows.map((r) => r.id);
  // isian contoh agar surat demo terisi lengkap
  const isianContoh = (kode) => {
    const o = {};
    for (const f of formFields(getJenisSurat(kode))) o[f.key] = f.type === 'select' ? f.options[0] : f.type === 'date' ? todayStr() : f.type === 'nik' ? '3604010101900001' : `Contoh ${f.label}`;
    return JSON.stringify(o);
  };

  // [rt, rw, kepala, istri, anak, aktif?]
  const keluarga = [
    ['01', '01', 'Ahmad Fauzi', 'Siti Aminah', 'Rizky Fauzi', true],
    ['01', '01', 'Budi Santoso', 'Dewi Lestari', 'Andi Santoso', true],
    ['01', '01', 'Hendra Wijaya', 'Rina Marlina', null, true],
    ['01', '01', 'Joko Susilo', 'Sri Wahyuni', 'Putri Susilo', false],
    ['02', '01', 'Maman Sulaiman', 'Euis Komalasari', 'Dede Sulaiman', true],
    ['02', '01', 'Ujang Hermawan', 'Neneng Hasanah', null, true],
    ['02', '01', 'Slamet Riyadi', 'Tuti Handayani', 'Bagas Riyadi', true],
    ['03', '02', 'Asep Saepudin', 'Imas Masitoh', 'Rani Saepudin', true],
    ['03', '02', 'Dadang Kurnia', 'Yuyun Yuniar', null, true],
    ['03', '02', 'Nur Hidayat', 'Lilis Suryani', 'Fajar Hidayat', true],
  ];
  const wargaIds = []; // [id, rt, rw]
  let nik = 1;
  for (let i = 0; i < keluarga.length; i++) {
    const [rt, rw, kepala, istri, anak, aktif] = keluarga[i];
    const noKk = `3604010101${pad(rw)}${pad(rt)}`.slice(0, 12) + pad(i + 1, 4);
    const alamat = `Kp. Kragilan No. ${i + 10}, RT ${rt}/RW ${rw}`;
    const kk = await db.run('INSERT INTO kartu_keluarga (no_kk,kepala_keluarga,alamat,no_rt,no_rw,status_aktivasi,diaktifkan_oleh_id,created_at) VALUES (?,?,?,?,?,?,?,?)',
      [noKk, kepala, alamat, rt, rw, aktif ? 'aktif' : 'menunggu', aktif ? rtId[`${rt}-${rw}`] : null, now]);
    const uid = await user(noKk, 'warga123', kepala, 'warga', null, null, noKk);
    if (!aktif) await db.run("UPDATE users SET status_akun='nonaktif' WHERE id=?", [uid]);
    const anggota = [[kepala, 'Kepala Keluarga', 'Serang', '1980-03-12'], [istri, 'Istri', 'Serang', '1984-07-21']];
    if (anak) anggota.push([anak, 'Anak', 'Serang', '2008-11-02']);
    for (let j = 0; j < anggota.length; j++) {
      const [nama, hub, tl, tgl] = anggota[j];
      const w = await db.run('INSERT INTO warga_profil (user_id,kk_id,hubungan_keluarga,nik,nama,alamat,no_rt,no_rw,tempat_lahir,tanggal_lahir) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [j === 0 ? uid : null, kk.insertId, hub, `3604010101${pad(nik++, 6)}`, nama, alamat, rt, rw, tl, tgl]);
      if (j === 0 && aktif) wargaIds.push({ id: w.insertId, rt, rw, noKk, kk: kk.insertId, uid });
    }
  }

  // Satu akun demo yang belum diaktivasi (kode: DEMO2345)
  await db.run('UPDATE users SET perlu_aktivasi=1, kode_aktivasi=? WHERE no_kk=?', [await h('DEMO2345'), wargaIds[2].noKk]);

  // Pengajuan contoh tersebar 28 hari, status beragam
  const statuses = ['dicetak', 'dicetak', 'dicetak', 'disetujui_rw', 'divalidasi_rt', 'diajukan', 'ditolak_rt', 'ditolak_rw', 'dicetak', 'diajukan'];
  const perDay = {};
  for (let i = 0; i < 26; i++) {
    const w = wargaIds[i % wargaIds.length];
    const tgl = addDays(todayStr(), -((i * 3) % 28));
    const st = statuses[i % statuses.length];
    perDay[tgl] = (perDay[tgl] || 0) + 1;
    const kode = `SRT/${tgl.slice(2, 4)}${tgl.slice(5, 7)}${tgl.slice(8, 10)}/${pad(perDay[tgl], 3)}`;
    const rtU = rtId[`${w.rt}-${w.rw}`];
    const rwU = (await db.query("SELECT id FROM users WHERE role='rw' AND no_rw_binaan=?", [w.rw]))[0].id;
    await db.run(`INSERT INTO pengajuan_surat (kode_pengajuan,warga_id,jenis_surat_id,tanggal_pengajuan,keperluan,data_surat,jumlah,status,validated_by_rt_id,approved_by_rw_id,printed_by_id,catatan,dicetak_at,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [kode, w.id, jenisIds[i % jenisIds.length], tgl, 'Keperluan administrasi', isianContoh(jenisRows[i % jenisRows.length].kode_surat), st === 'dicetak' ? 1 + (i % 3) : 1, st,
        ['divalidasi_rt', 'disetujui_rw', 'dicetak', 'ditolak_rw'].includes(st) ? rtU : st === 'ditolak_rt' ? rtU : null,
        ['disetujui_rw', 'dicetak', 'ditolak_rw'].includes(st) ? rwU : null,
        st === 'dicetak' ? op : null,
        st.startsWith('ditolak') ? 'Dokumen kurang jelas, mohon ajukan ulang.' : null,
        st === 'dicetak' ? `${tgl} 10:00:00` : null, `${tgl} 08:30:00`]);
  }

  const w0 = wargaIds[0], w4 = wargaIds[3];
  await db.run('INSERT INTO pengaduan (kk_id,diajukan_oleh_id,judul,isi,status,created_at) VALUES (?,?,?,?,?,?)', [w0.kk, w0.uid, 'Lampu jalan mati', 'Lampu jalan depan masjid mati sejak seminggu.', 'menunggu', now]);
  await db.run('INSERT INTO pengaduan (kk_id,diajukan_oleh_id,judul,isi,status,tanggapan,ditanggapi_oleh_id,created_at) VALUES (?,?,?,?,?,?,?,?)', [w4.kk, w4.uid, 'Saluran air tersumbat', 'Saluran di gang 2 tersumbat sampah.', 'diproses', 'Akan dibersihkan kerja bakti Minggu.', rtId['02-01'], now]);
  await db.run('INSERT INTO mutasi (warga_id,diajukan_oleh_id,jenis,keterangan,tanggal_kejadian,status,created_at) VALUES (?,?,?,?,?,?,?)', [w0.id, w0.uid, 'pindah', 'Pindah ke Kota Serang', todayStr(), 'menunggu', now]);
  await db.run('INSERT INTO mutasi (warga_id,diajukan_oleh_id,jenis,keterangan,tanggal_kejadian,status,validated_by_rt_id,created_at) VALUES (?,?,?,?,?,?,?,?)', [w4.id, w4.uid, 'kelahiran', 'Anak ketiga lahir', todayStr(), 'divalidasi_rt', rtId['02-01'], now]);
}
module.exports = { seed };
