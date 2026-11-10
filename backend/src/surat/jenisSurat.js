// =====================================================================
//  SIDAK — Definisi 21 Jenis Surat (dari "Template dok 1.docx")
//  Dipakai backend: form pengajuan (via /api/jenis-surat) & cetak PDF (render.js).
//
//  Placeholder  {{key}}  diisi dari data form. Kosong → ………
//  Tipe blok:
//    p     : paragraf            { t:'p', x:'teks', indent:true, bold:true }
//    kv    : baris "Label : isi" { t:'kv', rows:[['Label','{{key}}'], ...] }
//    bio   : biodata 7 baris     { t:'bio', pre:'' | 'suami_' | ... }
//    list  : daftar bernomor     { t:'list', items:[...], title:'Keterangan :' }
//    note  : catatan kecil       { t:'note', x:'...' }
//    gap   : spasi kosong
//  ttd: 'kades' | 'kades_saksi' | 'kades_pemilik' | 'izin_keluarga'
// =====================================================================

/** Kolom biodata standar. pre = prefix key ('' untuk pemohon utama). */
const bioFields = (pre = '', ket = '') => [
  { key: pre + 'nama',         label: `Nama${ket}`,                type: 'text',   required: true },
  { key: pre + 'nik',          label: `NIK${ket}`,                 type: 'nik',    required: true },
  { key: pre + 'ttl',          label: `Tempat, Tanggal Lahir${ket}`, type: 'text', required: true },
  { key: pre + 'jk',           label: `Jenis Kelamin${ket}`,       type: 'select', options: ['Laki-laki', 'Perempuan'], required: true },
  { key: pre + 'agama',        label: `Agama${ket}`,               type: 'select', options: ['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'], required: true },
  { key: pre + 'status_kawin', label: `Status Perkawinan${ket}`,   type: 'select', options: ['Belum Kawin', 'Kawin', 'Cerai Hidup', 'Cerai Mati'], required: true },
  { key: pre + 'alamat',       label: `Alamat${ket}`,              type: 'textarea', required: true },
];

/** Biodata format "Template dok 2": + Kewarganegaraan, Alamat Domisili. */
const bioFields2 = (pre = '', ket = '') => {
  const f = bioFields(pre, ket);
  const i = f.findIndex((x) => x.key === pre + 'status_kawin');
  f.splice(i + 1, 0, { key: pre + 'kewarganegaraan', label: `Kewarganegaraan${ket}`, type: 'select', options: ['WNI', 'WNA'], required: false });
  return f;
};

const T = (key, label, extra = {}) => ({ key, label, type: 'text', required: true, ...extra });
const wilayah = (pre = '') => [
  T(pre + 'kampung', 'Kampung'), T(pre + 'rt', 'RT', { w: 'sm' }), T(pre + 'rw', 'RW', { w: 'sm' }),
];
const pengantar = [T('no_sp', 'Nomor Surat Pengantar RT', { required: false })];

// Penutup yang sering dipakai
const P_TUTUP_1 = 'Demikian surat keterangan ini dibuat untuk dapat diketahui dan dipergunakan sebagaimana mestinya.';
const P_TUTUP_2 = 'Demikian surat keterangan ini dibuat agar yang berkepentingan menjadi maklum dan untuk dipergunakan sebagaimana mestinya.';
const P_TUTUP_3 = 'Demikian surat keterangan ini dibuat agar pihak yang berkepentingan mengetahui dan untuk dipergunakan sebagaimana mestinya.';
const BUKA_STD = 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, dengan ini menerangkan dengan sesungguhnya bahwa :';
const BUKA_PROV = 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten, menerangkan dengan sebenarnya bahwa :';
const SP_RT = (perihal) =>
  `Menindaklanjuti Surat Pengantar dari Ketua Rukun Tetangga (RT) {{rt}} Rukun Warga (RW) {{rw}} Kampung {{kampung}} Desa Kragilan Nomor : {{no_sp}}, Perihal Surat Pengantar ${perihal}, dengan ini Kepala Desa Kragilan menerangkan bahwa nama tersebut di bawah ini :`;

const JENIS_SURAT = [
  // 1 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_PERBEDAAN_NAMA',
    nama: 'Surat Keterangan Perbedaan Nama',
    judul: 'SURAT KETERANGAN',
    nomor: '474 / {no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields(), T('nama_sertifikat', 'Nama di Sertifikat'), T('nama_ktp', 'Nama di KTP')],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini, Kepala Desa Kragilan Kecamatan Kragilan menerangkan dan memberitahukan bahwa :' },
      { t: 'bio' },
      { t: 'p', x: 'Nama tersebut di atas adalah benar warga kami, namun terdapat perbedaan nama di Sertifikat dengan nama di Kartu Tanda Penduduk.' },
      { t: 'p', x: 'Adapun data yang tercantum di Sertifikat adalah :' },
      { t: 'kv', rows: [['Nama', '{{nama_sertifikat}}']] },
      { t: 'p', x: 'Adapun data yang tercantum di Kartu Tanda Penduduk adalah :' },
      { t: 'kv', rows: [['Nama', '{{nama_ktp}}']] },
      { t: 'p', x: 'Data tersebut di atas adalah BENAR DATA SATU ORANG YANG SAMA.', bold: true },
      { t: 'p', x: 'Demikian surat keterangan ini dibuat untuk diketahui dan dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'kades',
  },
  // 2 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_KENAL_LAHIR',
    nama: 'Surat Keterangan Kenal Lahir',
    judul: 'SURAT KETERANGAN KENAL LAHIR',
    nomor: '474.1 / {no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields(), T('ayah', 'Nama Ayah'), T('ibu', 'Nama Ibu'), T('anak_ke', 'Anak Ke-', { w: 'sm' })],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, dengan ini menerangkan dengan sesungguhnya bahwa :' },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami sampai dengan saat ini dan menurut pengakuan keterangan yang bersangkutan bahwa benar anak sah dari perkawinan antara seorang :' },
      { t: 'kv', rows: [['Ayah bernama', '{{ayah}}'], ['Ibu bernama', '{{ibu}}'], ['Anak ke', '{{anak_ke}}']] },
      { t: 'p', indent: true, x: 'Demikian surat keterangan kenal lahir ini dibuat untuk dapat diketahui dan dipergunakan sesuai dengan kepentingannya.' },
    ],
    ttd: 'kades',
  },
  // 3 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_BELUM_PUNYA_RUMAH',
    nama: 'Surat Keterangan Belum Memiliki Rumah',
    judul: 'SURAT KETERANGAN BELUM MEMILIKI RUMAH',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields(),
      { key: 'status_tinggal', label: 'Status Tinggal', type: 'select', options: ['Masih tinggal bersama', 'Mengontrak di'], required: true },
      T('pemilik_nama', 'Nama Bapak/Ibu (Pemilik Rumah)'), T('pemilik_umur', 'Umur Pemilik', { w: 'sm' }),
      T('pemilik_pekerjaan', 'Pekerjaan Pemilik'), { key: 'pemilik_alamat', label: 'Alamat Pemilik', type: 'textarea', required: true },
    ],
    blocks: [
      { t: 'p', indent: true, x: BUKA_STD },
      { t: 'bio' },
      { t: 'p', x: 'Nama tersebut di atas adalah warga kami dan berkelakuan baik serta benar yang bersangkutan hingga saat ini belum mempunyai/memiliki tempat tinggal sendiri dan {{status_tinggal}} Bapak/Ibu :' },
      { t: 'kv', rows: [['Nama', '{{pemilik_nama}}'], ['Umur', '{{pemilik_umur}} tahun'], ['Pekerjaan', '{{pemilik_pekerjaan}}'], ['Alamat', '{{pemilik_alamat}}']] },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat agar yang berkepentingan menjadi maklum dan untuk dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'kades_pemilik',
  },
  // 4 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_DOMISILI_USAHA',
    nama: 'Surat Keterangan Domisili Usaha',
    judul: 'SURAT KETERANGAN DOMISILI USAHA',
    nomor: '510 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields(),
      T('nama_usaha', 'Nama Perusahaan'), T('jenis_usaha', 'Jenis Usaha'), T('jenis_barang', 'Barang / Produk', { required: false }),
      T('no_sertifikat', 'No. Sertifikat Pendirian', { required: false }), T('jml_karyawan', 'Jumlah Karyawan', { w: 'sm' }),
      T('penanggung_jawab', 'Penanggung Jawab'), { key: 'alamat_kantor', label: 'Alamat Kantor', type: 'textarea', required: true },
      { key: 'berlaku_dari', label: 'Berlaku dari Tanggal', type: 'date', required: true },
    ],
    blocks: [
      { t: 'p', indent: true, x: BUKA_PROV },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut di atas memiliki usaha dengan jenis usaha :' },
      { t: 'kv', rows: [
        ['Nama Perusahaan', '“ {{nama_usaha}} ”'], ['Jenis Usaha', '{{jenis_usaha}}'], ['Barang', '{{jenis_barang}}'],
        ['No. Sertifikat Pendirian', '{{no_sertifikat}}'], ['Jumlah Karyawan', '{{jml_karyawan}} Orang'],
        ['Penanggung Jawab', '{{penanggung_jawab}}'], ['Alamat Kantor', '{{alamat_kantor}}'] ] },
      { t: 'p', x: 'Keterangan Domisili Usaha ini berlaku dari tanggal : {{berlaku_dari|tgl}}' },
      { t: 'p', indent: true, x: P_TUTUP_3 },
    ],
    ttd: 'kades',
  },
  // 5 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_USAHA',
    nama: 'Surat Keterangan Usaha',
    judul: 'SURAT KETERANGAN USAHA',
    nomor: '512 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...wilayah(), ...pengantar, ...bioFields(),
      T('nama_usaha', 'Nama Perusahaan / Usaha'), T('jenis_usaha', 'Jenis Usaha'),
      { key: 'alamat_usaha', label: 'Alamat Usaha', type: 'textarea', required: true },
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Menindaklanjuti Surat Pengantar dari Ketua Rukun Tetangga (RT) {{rt}} Rukun Warga (RW) {{rw}} Kp. {{kampung}} Nomor : {{no_sp}}, Perihal Surat Pengantar Keterangan Usaha, dengan ini Kepala Desa Kragilan menerangkan bahwa nama tersebut di bawah ini :' },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami yang saat ini membuka / mempunyai usaha sebagaimana tersebut di bawah ini :' },
      { t: 'kv', rows: [['Nama Perusahaan', '{{nama_usaha}}'], ['Jenis Usaha', '{{jenis_usaha}}'], ['Alamat', '{{alamat_usaha}}']] },
      { t: 'p', indent: true, x: P_TUTUP_3 },
    ],
    ttd: 'kades',
    lampiran: {
      title: 'Keterangan :',
      items: [
        'Pemohon wajib menyelesaikan izin-izin lainnya yang diatur oleh Pemerintah Kabupaten Serang.',
        'Pemohon wajib memelihara ketertiban, kebersihan, keindahan lingkungan Tempat Usaha.',
        'Dilarang melakukan aktivitas atau kegiatan yang dapat meresahkan dan berdampak negatif ke masyarakat.',
        'Dilarang menjual dan mengedarkan barang yang dilarang oleh peraturan dan perundangan Negara.',
        'Bilamana kemudian hari terjadi penyimpangan/perubahan usaha yang menyebabkan adanya gugatan atau tuntutan dari pihak lain, itu semua di luar wewenang Pemerintah Desa dan segala risiko menjadi tanggung jawab pemohon serta Surat Keterangan ini dapat dicabut dan tidak berlaku lagi gugur dengan sendirinya.',
      ],
    },
  },
  // 6 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_TERDAMPAK_BANJIR',
    nama: 'Surat Keterangan Terdampak Banjir',
    judul: 'SURAT KETERANGAN',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [...wilayah(), ...bioFields(), T('tgl_banjir', 'Tanggal Kejadian Banjir', { ph: 'cth: 12 – 13 Januari 2026' })],
    blocks: [
      { t: 'p', indent: true, x: 'Menindaklanjuti laporan dari Ketua Rukun Tetangga (RT) {{rt}} Rukun Warga (RW) {{rw}} Kampung {{kampung}}, yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten, menerangkan bahwa :' },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami dan yang bersangkutan telah melaporkan ke Rukun Tetangga dan ke Pemerintah Desa Kragilan bahwa hingga saat ini, akibat saluran air irigasi (SPAL) tidak berfungsi dan intensitas curah hujan yang tinggi mengakibatkan rumah yang bersangkutan di atas tergenang air dampak dari musibah banjir pada tanggal {{tgl_banjir}}.' },
      { t: 'p', x: 'Demikian keterangan ini dibuat untuk dapat diketahui dan dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'kades',
  },
  // 7 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_TIDAK_TERBIT_SPPT',
    nama: 'Surat Keterangan Tidak Terbit SPPT PBB',
    judul: 'SURAT KETERANGAN TIDAK TERBIT SPPT PBB',
    nomor: '470 / {no} / DS.2001 / {thn}',
    fields: [...bioFields(), ...wilayah('tanah_'), T('no_sppt', 'Nomor Sertipikat / SPPT')],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten menerangkan bahwa :' },
      { t: 'bio' },
      { t: 'p', indent: true, x: 'Benar nama tersebut di atas adalah warga Desa Kragilan, dan yang bersangkutan mempunyai sebidang tanah yang beralamat di Kp. {{tanah_kampung}} RT. {{tanah_rt}}/RW. {{tanah_rw}} Desa Kragilan Kecamatan Kragilan dengan Sertipikat nomor SPPT. {{no_sppt}} sampai dengan saat ini SPPT PBB yang bersangkutan TIDAK TERBIT.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat dengan sebenar-benarnya untuk diketahui dan dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'kades',
  },
  // 8 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_BELUM_MENIKAH',
    nama: 'Surat Keterangan Belum Menikah',
    judul: 'SURAT KETERANGAN BELUM MENIKAH',
    nomor: '474.2 / {no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields(), { key: 'ket_nikah', label: 'Keterangan', type: 'select', options: ['Belum Menikah', 'Belum Mempunyai Suami', 'Belum Mempunyai Istri'], required: true }],
    blocks: [
      { t: 'p', indent: true, x: BUKA_STD },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami dan sampai saat ini yang bersangkutan serta sepengetahuan kami nama tersebut di atas :' },
      { t: 'p', center: true, bold: true, x: '=========== {{ket_nikah}} ===========' },
      { t: 'p', indent: true, x: P_TUTUP_2 },
    ],
    ttd: 'kades',
  },
  // 9 ─────────────────────────────────────────────────────────────
  {
    kode: 'SK_DISPENSASI_BANJIR',
    nama: 'Surat Keterangan Dispensasi (Cuti) Terdampak Banjir',
    judul: 'SURAT KETERANGAN',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields(), ...wilayah(),
      T('jml_hari', 'Lama Dispensasi (hari)', { w: 'sm' }), T('tgl_cuti', 'Tanggal Cuti', { ph: 'cth: 12 s/d 14 Januari 2026' }),
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Berdasarkan surat ini kami selaku Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, menerangkan dengan sebenarnya bahwa :' },
      { t: 'bio' },
      { t: 'p', indent: true, x: 'Berdasarkan catatan kependudukan yang ada di kantor kami, nama tersebut di atas adalah benar warga kami di Desa Kragilan dan pada saat ini di Kp. {{kampung}} RT. {{rt}} RW. {{rw}} Desa Kragilan Kecamatan Kragilan telah terdampak bencana banjir akibat meluapnya air yang mengakibatkan rumah terendam. Maka dari itu kami memohon kepada pihak perusahaan untuk memberikan dispensasi (cuti) selama {{jml_hari}} hari, yakni pada tanggal : {{tgl_cuti}}.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan laporan ini kami buat dengan sebenar-benarnya dan atas perhatiannya kami ucapkan terima kasih.' },
    ],
    ttd: 'kades',
  },
  // 10 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_CUTI_KHITANAN',
    nama: 'Surat Keterangan Cuti (Resepsi Khitanan)',
    judul: 'SURAT KETERANGAN CUTI',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields(), T('nama_anak', 'Nama Anak yang Dikhitan'), T('hari', 'Hari', { w: 'sm' }),
      { key: 'tanggal', label: 'Tanggal Resepsi', type: 'text', required: true, ph: 'cth: 8 dan 9 Juni 2026' },
      { key: 'tempat', label: 'Bertempat di', type: 'textarea', required: true }, T('perusahaan', 'Nama Perusahaan Tujuan'),
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten menerangkan :' },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut adalah warga kami, dan menurut pengakuan yang bersangkutan akan melaksanakan Resepsi Khitanan anak yang bernama {{nama_anak}} yang dilaksanakan pada :' },
      { t: 'kv', rows: [['Hari', '{{hari}}'], ['Tanggal', '{{tanggal}}'], ['Bertempat di', '{{tempat}}']] },
      { t: 'p', indent: true, x: 'Surat Keterangan ini dibuat untuk pengajuan persyaratan permohonan izin Cuti Resepsi Khitanan Anak pada tanggal {{tanggal}} ke Perusahaan {{perusahaan}}, berkaitan hal tersebut agar kiranya pihak perusahaan menindaklanjutinya berdasarkan prosedur yang berlaku di perusahaan dan atas bantuan serta kerja samanya kami ucapkan terima kasih.' },
    ],
    ttd: 'kades',
  },
  // 11 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_DOMISILI_LEMBAGA_PENGURUS',
    nama: 'Surat Keterangan Domisili Lembaga (Jumlah Pengurus)',
    judul: 'SURAT KETERANGAN DOMISILI LEMBAGA',
    nomor: '425 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      T('nama_lembaga', 'Nama Lembaga'), T('jml_pengurus', 'Jumlah Pengurus', { w: 'sm' }),
      { key: 'alamat_kantor', label: 'Alamat Kantor', type: 'textarea', required: true },
      T('penanggung_jawab', 'Penanggung Jawab'), T('jabatan', 'Jabatan'),
      { key: 'alamat_pj', label: 'Alamat Penanggung Jawab', type: 'textarea', required: true }, ...wilayah(),
    ],
    blocks: [
      { t: 'p', indent: true, x: BUKA_PROV },
      { t: 'kv', rows: [
        ['Nama Lembaga', '{{nama_lembaga}}'], ['Jumlah Pengurus', '{{jml_pengurus}} Orang'], ['Alamat Kantor', '{{alamat_kantor}}'],
        ['Penanggung Jawab', '{{penanggung_jawab}}'], ['Jabatan', '{{jabatan}}'], ['Alamat', '{{alamat_pj}}'] ] },
      { t: 'p', x: 'Benar bahwa Lembaga “ {{nama_lembaga}} ” tersebut berdomisili di wilayah Kp. {{kampung}} RT. {{rt}} RW. {{rw}} Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten.' },
      { t: 'p', indent: true, x: P_TUTUP_1 },
    ],
    ttd: 'kades',
  },
  // 12 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_DOMISILI_ANAK',
    nama: 'Surat Keterangan Domisili (Anak / Orang Tua)',
    judul: 'SURAT KETERANGAN DOMISILI',
    nomor: '471.1 / {no} / DS.2001 / {bln} / {thn}',
    fields: [...wilayah(), ...pengantar, ...bioFields(), T('ayah', 'Nama Ayah'), T('ibu', 'Nama Ibu'),
      ...wilayah('tinggal_'), T('nama_rw', 'Nama Ketua RW', { required: false }), T('nama_rt', 'Nama Ketua RT', { required: false })],
    blocks: [
      { t: 'p', indent: true, x: SP_RT('Domisili') },
      { t: 'bio' },
      { t: 'p', x: 'Adapun orang tua tersebut di atas adalah :' },
      { t: 'kv', rows: [['Ayah bernama', '{{ayah}}'], ['Ibu bernama', '{{ibu}}']] },
      { t: 'p', x: 'Dan benar pada saat ini bertempat tinggal di Kp. {{tinggal_kampung}} RT. {{tinggal_rt}} RW. {{tinggal_rw}} Desa Kragilan Kecamatan Kragilan Kabupaten Serang.' },
      { t: 'p', indent: true, x: P_TUTUP_3 },
    ],
    ttd: 'kades_saksi',
  },
  // 13 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_DOMISILI_LEMBAGA_PIMPINAN',
    nama: 'Surat Keterangan Domisili Lembaga (Pimpinan)',
    judul: 'SURAT KETERANGAN DOMISILI LEMBAGA',
    nomor: '425 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      T('nama_lembaga', 'Nama Lembaga'), T('tahun_pendirian', 'Tahun Pendirian', { w: 'sm' }), T('nama_pimpinan', 'Nama Pimpinan'),
      { key: 'alamat_kantor', label: 'Alamat Kantor', type: 'textarea', required: true }, ...wilayah(),
    ],
    blocks: [
      { t: 'p', indent: true, x: BUKA_PROV },
      { t: 'kv', rows: [['Nama Lembaga', '{{nama_lembaga}}'], ['Tahun Pendirian', '{{tahun_pendirian}}'], ['Nama Pimpinan', '{{nama_pimpinan}}'], ['Alamat Kantor', '{{alamat_kantor}}']] },
      { t: 'p', x: 'Benar bahwa {{nama_lembaga}} berdomisili di wilayah Kp. {{kampung}} RT. {{rt}} RW. {{rw}} Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten.' },
      { t: 'p', indent: true, x: P_TUTUP_1 },
    ],
    ttd: 'kades',
  },
  // 14 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_DOMISILI_DEWASA',
    nama: 'Surat Keterangan Domisili (Dewasa / Pendatang)',
    judul: 'SURAT KETERANGAN DOMISILI',
    nomor: '478 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...wilayah(), ...pengantar, ...bioFields(), T('pekerjaan', 'Pekerjaan'),
      T('asal_kampung', 'Asal: Kampung'), T('asal_desa', 'Asal: Desa/Kelurahan'), T('asal_kec', 'Asal: Kecamatan'),
      T('asal_kab', 'Asal: Kabupaten/Kota'), T('asal_prov', 'Asal: Provinsi'),
      ...wilayah('tinggal_'),
      { key: 'status_huni', label: 'Status Hunian', type: 'select', options: ['Mengontrak', 'Bertempat tinggal di rumah'], required: true },
      T('pemilik_rumah', 'Nama Bapak/Ibu Pemilik Rumah'),
      { key: 'berlaku_dari', label: 'Berlaku dari', type: 'date', required: true }, { key: 'berlaku_sampai', label: 'Berlaku s/d', type: 'date', required: true },
    ],
    blocks: [
      { t: 'p', indent: true, x: SP_RT('Domisili') },
      { t: 'bio', skip: 'alamat' },
      { t: 'kv', rows: [['Pekerjaan', '{{pekerjaan}}'], ['Alamat Asal', ''], ['   Kampung', '{{asal_kampung}}'], ['   Desa/Kelurahan', '{{asal_desa}}'],
        ['   Kecamatan', '{{asal_kec}}'], ['   Kabupaten/Kota', '{{asal_kab}}'], ['   Provinsi', '{{asal_prov}}']] },
      { t: 'p', x: 'Menurut keterangan Ketua Rukun Tetangga (RT) setempat adalah : benar pada saat ini bertempat tinggal di Kp. {{tinggal_kampung}} RT. {{tinggal_rt}} RW. {{tinggal_rw}} Desa Kragilan Kecamatan Kragilan Kabupaten Serang, yang bersangkutan {{status_huni}} rumah Bapak/Ibu : {{pemilik_rumah}}.' },
      { t: 'p', x: 'Surat Keterangan ini berlaku : {{berlaku_dari|tgl}} s/d {{berlaku_sampai|tgl}}' },
      { t: 'p', indent: true, x: P_TUTUP_3 },
    ],
    ttd: 'kades',
    catatan: 'Surat keterangan ini tidak dapat dipergunakan sebagai bukti dasar untuk proses Izin Nikah / Numpang Nikah dan proses transaksi keuangan serta pengajuan kredit apapun. Apabila hal tersebut dilegalkan pihak-pihak tertentu, tanggung jawab di luar Pemerintah Desa Kragilan.',
  },
  // 15 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_JANDA',
    nama: 'Surat Keterangan Janda',
    judul: 'SURAT KETERANGAN JANDA',
    nomor: '474.2 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields(), { key: 'status_janda', label: 'Status', type: 'select', options: ['Janda Cerai Mati', 'Janda Cerai Hidup'], required: true },
      T('suami_nama', 'Nama Suami'), T('suami_nik', 'NIK Suami', { type: 'nik', required: false }), T('suami_agama', 'Agama Suami'),
      T('suami_pekerjaan', 'Pekerjaan Terakhir Suami'), { key: 'suami_alamat', label: 'Alamat Terakhir Suami', type: 'textarea', required: true },
    ],
    blocks: [
      { t: 'p', indent: true, x: BUKA_STD },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami, menurut pengakuan dan keterangan yang bersangkutan sampai saat ini yang bersangkutan berstatus {{status_janda}} atas suami :' },
      { t: 'kv', rows: [['Nama', '{{suami_nama}}'], ['NIK', '{{suami_nik}}'], ['Agama', '{{suami_agama}}'], ['Pekerjaan Terakhir', '{{suami_pekerjaan}}'], ['Alamat Terakhir', '{{suami_alamat}}']] },
      { t: 'p', indent: true, x: P_TUTUP_2 },
    ],
    ttd: 'kades',
  },
  // 16 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_HAK_ASUH_ANAK',
    nama: 'Surat Keterangan Hak Asuh Anak',
    judul: 'SURAT KETERANGAN HAK ASUH ANAK',
    nomor: '145 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields('', ' (Anak)'), T('ayah', 'Nama Bapak Kandung'), T('ibu', 'Nama Ibu Kandung'),
      T('hubungan_asuh', 'Hubungan Pengasuh dgn Anak', { ph: 'cth: Ibu, Kakek, Paman' }),
      ...bioFields('asuh_', ' (Pengasuh)'),
    ],
    blocks: [
      { t: 'p', indent: true, x: BUKA_PROV.replace('menerangkan dengan sebenarnya bahwa :', 'menerangkan bahwa :') },
      { t: 'bio' },
      { t: 'kv', rows: [['Nama Orang Tua', ''], ['   Nama Bapak Kandung', '{{ayah}}'], ['   Nama Ibu Kandung', '{{ibu}}']] },
      { t: 'p', x: 'Nama tersebut di atas adalah benar warga kami yang berdomisili sesuai dengan alamat tersebut di atas dan menurut sepengetahuan kami pada saat ini, nama tersebut di atas diasuh oleh {{hubungan_asuh}}-nya, yang bernama :' },
      { t: 'bio', pre: 'asuh_' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat dengan sebenarnya, untuk dapat diketahui dan dipergunakan sesuai kepentingannya.' },
    ],
    ttd: 'kades',
  },
  // 17 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_IZIN_KELUARGA',
    nama: 'Surat Keterangan Izin Keluarga (TKI)',
    judul: 'SURAT KETERANGAN IZIN KELUARGA',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields('', ' (Istri)'), ...bioFields('suami_', ' (Suami)'),
      T('negara', 'Negara Tujuan'), T('pt', 'Melalui PT.'), T('lama_angka', 'Lama (tahun)', { w: 'sm' }), T('lama_huruf', 'Lama (huruf)', { w: 'sm' }),
    ],
    blocks: [
      { t: 'p', x: 'Yang bertanda tangan di bawah ini :' },
      { t: 'bio' },
      { t: 'p', x: 'Selaku Istri dari :' },
      { t: 'bio', pre: 'suami_' },
      { t: 'p', x: 'Dengan ini saya mengizinkan Istri saya untuk bekerja ke luar negeri sebagai Tenaga Kerja Indonesia (TKI) dengan negara tujuan {{negara}} melalui PT. {{pt}} selama {{lama_angka}} ({{lama_huruf}}) tahun atau sesuai dengan perjanjian kontrak kerja yang telah disepakati bersama.' },
      { t: 'p', x: 'Demikian surat izin ini saya buat dengan sebenar-benarnya tanpa ada unsur paksaan dari pihak manapun dan dapat dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'izin_keluarga',
    // pada surat ini, pembuat surat = istri (pemohon utama) & pemberi izin = suami
  },
  // 18 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_KEPEMILIKAN_KENDARAAN',
    nama: 'Surat Keterangan Kepemilikan Kendaraan',
    judul: 'SURAT KETERANGAN',
    nomor: '142 / {no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields(), T('plat', 'Nomor Plat Polisi'), T('thn_rakit', 'Tahun Perakitan', { w: 'sm' }), T('silinder', 'Silinder (cc)', { w: 'sm' }),
      T('warna', 'Warna'), T('model', 'Model Mobil'), T('atas_nama', 'Atas Nama')],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini, Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, menerangkan bahwa :' },
      { t: 'bio' },
      { t: 'p', x: 'Bahwa benar nama tersebut di atas adalah warga kami sampai dengan saat ini, yang bersangkutan pada saat ini masih berstatus pemilik yang sah atas kendaraan bermotor roda empat dengan nomor plat polisi {{plat}} tahun perakitan {{thn_rakit}} silinder {{silinder}} warna {{warna}} model mobil {{model}} atas nama {{atas_nama}} dan kendaraan tersebut milik nama yang tertera di atas.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat, agar dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'kades',
  },
  // 19 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_KEPEMILIKAN_RUMAH',
    nama: 'Surat Keterangan Kepemilikan Rumah',
    judul: 'SURAT KETERANGAN KEPEMILIKAN RUMAH',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields(), T('pemilik_rumah', 'Rumah Keluarga Atas Nama'), T('saudara_dari', 'Saudara dari'), T('nama_listrik', 'Rekening Listrik Atas Nama')],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, menerangkan bahwa :' },
      { t: 'bio' },
      { t: 'p', indent: true, x: 'Dengan ini menyatakan bahwa nama tersebut benar menempati rumah keluarga dengan atas nama {{pemilik_rumah}} yang merupakan saudara dari {{saudara_dari}} dan juga memiliki rekening listrik atas nama {{nama_listrik}}.' },
      { t: 'p', indent: true, x: P_TUTUP_3 },
    ],
    ttd: 'kades',
  },
  // 20 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_IZIN_KERAMAIAN',
    nama: 'Surat Keterangan Izin Keramaian',
    judul: 'SURAT KETERANGAN IZIN KERAMAIAN',
    nomor: '300 / {no} / TRANTIB / {bln} / {thn}',
    fields: [
      T('nama', 'Nama Pemohon'), T('ttl', 'Tempat, Tanggal Lahir'), T('pekerjaan', 'Pekerjaan'),
      { key: 'alamat', label: 'Alamat Domisili', type: 'textarea', required: true },
      T('hari', 'Hari / Tanggal'), T('waktu', 'Waktu'), T('tempat', 'Tempat Keramaian'), T('maksud', 'Maksud Mengadakan Keramaian'),
      T('hiburan', 'Hiburan', { ph: 'cth: Organ Tunggal' }), T('hiburan_ket', 'Keterangan Hiburan', { required: false }),
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Pemerintah Desa Kragilan Kecamatan Kragilan Kabupaten Serang dalam rangka memenuhi permohonan izin keramaian dari :' },
      { t: 'kv', rows: [['Nama', '{{nama}}'], ['Tempat, Tanggal Lahir', '{{ttl}}'], ['Pekerjaan', '{{pekerjaan}}'], ['Alamat Domisili', '{{alamat}}'],
        ['Hari', '{{hari}}'], ['Waktu', '{{waktu}}'], ['Tempat Keramaian', '{{tempat}}'], ['Maksud mengadakan Keramaian', '{{maksud}}'], ['Dengan Hiburan', '{{hiburan}} ( {{hiburan_ket}} )']] },
      { t: 'p', x: 'Dengan ini menerangkan bahwa pada prinsipnya tidak keberatan atas permohonan yang bersangkutan dengan ketentuan sebagai berikut :' },
      { t: 'list', items: [
        'Pada waktu dilaksanakan keramaian harus disertai dengan ketenteraman dan ketertiban dalam lingkungannya, baik hubungan dengan tetangga, menghargai waktu-waktu ibadah dan menciptakan kerukunan umat beragama maupun kebersihan setelah selesai keramaian.',
        'Pada waktu dilaksanakan keramaian tidak dibenarkan/dilarang melakukan hal-hal yang bertentangan dengan adat istiadat bangsa.',
        'Selalu menjaga kebersihan lingkungan sekitarnya.',
        'Pengunjung dan tamu undangan tidak diperbolehkan membawa dan mengonsumsi minuman keras.',
      ] },
    ],
    ttd: 'kades',
  },
  // 21 ────────────────────────────────────────────────────────────
  {
    kode: 'SK_ORANG_TUA',
    nama: 'Surat Keterangan Orang Tua',
    judul: 'SURAT KETERANGAN ORANG TUA',
    nomor: '474.1 / {no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields(), T('ayah', 'Nama Ayah'), T('ibu', 'Nama Ibu')],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, dengan ini menerangkan dengan sesungguhnya bahwa :' },
      { t: 'bio' },
      { t: 'p', x: 'Benar nama tersebut di atas adalah anak sah dari perkawinan antara seorang :' },
      { t: 'kv', rows: [['Ayah bernama', '{{ayah}}'], ['Ibu bernama', '{{ibu}}']] },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat untuk dapat diketahui dan dipergunakan sesuai dengan kepentingannya.' },
    ],
    ttd: 'kades',
  },

  // ═════════ TEMPLATE DOK 2 (biodata ada Kewarganegaraan; tanda tangan "An. Kepala Desa" + NRPD) ═════════
  {
    kode: 'SK_PEKERJAAN', nama: 'Surat Keterangan Pekerjaan', judul: 'SURAT KETERANGAN PEKERJAAN',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields2(), T('status_kerja', 'Status Pekerjaan Saat Ini', { ph: 'cth: Wiraswasta / Buruh Harian Lepas' })],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, dengan ini menerangkan dengan sesungguhnya bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami dan sepengetahuan kami nama tersebut status pekerjaannya saat ini {{status_kerja}}.' },
      { t: 'p', indent: true, x: 'Demikian keterangan ini dibuat agar yang berkepentingan menjadi maklum dan untuk dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'an_kades',
  },
  {
    kode: 'SK_PENGHASILAN', nama: 'Surat Keterangan Penghasilan', judul: 'SURAT KETERANGAN PENGHASILAN',
    nomor: '{no} / SKP / DS.2001 / {bln} / {thn}',
    fields: [...bioFields2(), ...wilayah(), T('penghasilan', 'Keterangan Penghasilan', { ph: 'cth: Berpenghasilan rata-rata Rp 3.000.000 per bulan' })],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini, Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang menerangkan bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', x: 'Benar bahwa nama tersebut di atas adalah warga yang berdomisili dan mempunyai usaha di Kp. {{kampung}} RT. {{rt}}/{{rw}} Desa Kragilan Kecamatan Kragilan Kabupaten Serang dan menurut pengakuan yang bersangkutan serta sepengetahuan kami bahwa nama tersebut di atas saat ini :' },
      { t: 'p', center: true, bold: true, x: '=========== {{penghasilan}} ===========' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan penghasilan ini kami buat untuk dapat diketahui dan dipergunakan sesuai kepentingannya.' },
    ],
    ttd: 'an_kades',
  },
  {
    kode: 'SK_PENGUBURAN', nama: 'Surat Keterangan Penguburan', judul: 'SURAT KETERANGAN PENGUBURAN',
    nomor: '474.3 / {no} / KESRA / {bln} / {thn}',
    fields: [
      ...bioFields2('', ' (Almarhum/ah)'), T('keadaan', 'Telah …', { ph: 'cth: Meninggal Dunia' }),
      T('wafat_hari', 'Meninggal: Hari', { w: 'sm' }), { key: 'wafat_tgl', label: 'Meninggal: Tanggal', type: 'date', required: true },
      T('wafat_jam', 'Meninggal: Jam', { w: 'sm' }), T('wafat_di', 'Meninggal: Di'),
      T('makam_hari', 'Dimakamkan: Hari', { w: 'sm' }), { key: 'makam_tgl', label: 'Dimakamkan: Tanggal', type: 'date', required: true },
      T('makam_waktu', 'Dimakamkan: Waktu', { w: 'sm' }), { key: 'makam_tempat', label: 'Dimakamkan: Tempat', type: 'textarea', required: true },
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten, dengan ini menerangkan dengan sesungguhnya bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', x: 'Adalah benar nama tersebut di atas telah {{keadaan}} pada :' },
      { t: 'kv', rows: [['Hari', '{{wafat_hari}}'], ['Tanggal', '{{wafat_tgl|tgl}}'], ['Jam', '{{wafat_jam}}'], ['Di', '{{wafat_di}}']] },
      { t: 'p', x: 'Dimakamkan pada :' },
      { t: 'kv', rows: [['Hari', '{{makam_hari}}'], ['Tanggal', '{{makam_tgl|tgl}}'], ['Waktu', '{{makam_waktu}}'], ['Tempat', '{{makam_tempat}}']] },
      { t: 'p', indent: true, x: 'Demikian surat ini kami buat agar yang berkepentingan menjadi maklum dan untuk dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'an_kades',
  },
  {
    kode: 'SK_PERWALIAN', nama: 'Surat Keterangan Perwalian', judul: 'SURAT KETERANGAN PERWALIAN',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields2('', ' (Wali)'), T('hubungan_wali', 'Hubungan Wali dengan Anak', { ph: 'cth: Kakek, Paman, Kakak' }),
      ...bioFields2('anak_', ' (Anak)'), T('an_nama', 'Atas Nama (yang mengasuh/menanggung)'), T('an_ket', 'Keterangan', { ph: 'cth: tinggal bersama dan diasuh' }), ...wilayah('tinggal_'),
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten menerangkan bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', x: 'Benar nama tersebut adalah warga kami dan menurut sepengetahuan kami, nama tersebut juga adalah wali ( {{hubungan_wali}} ) dari anak yang bernama :' },
      { t: 'bio', fmt: 2, pre: 'anak_' },
      { t: 'p', x: 'Dan hingga saat ini atas nama {{an_nama}} benar {{an_ket}} di Kp. {{tinggal_kampung}} RT. {{tinggal_rt}} RW. {{tinggal_rw}} Desa Kragilan Kecamatan Kragilan.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat dengan sebenarnya, untuk dapat diketahui dan dipergunakan sesuai kepentingannya.' },
    ],
    ttd: 'an_kades',
  },
  {
    kode: 'SK_PINDAH_ALAMAT', nama: 'Surat Keterangan Pindah Alamat', judul: 'SURAT KETERANGAN PINDAH ALAMAT',
    nomor: '{no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields2(), T('lama_kampung', 'Alamat Lama: Kampung'), T('lama_rt', 'Alamat Lama: RT', { w: 'sm' }), T('lama_rw', 'Alamat Lama: RW', { w: 'sm' }),
      T('lama_desa', 'Alamat Lama: Desa', { ph: 'Kragilan' }),
      T('baru_dusun', 'Alamat Baru: Dusun/Kampung'), T('baru_rt', 'Alamat Baru: RT', { w: 'sm' }), T('baru_rw', 'Alamat Baru: RW', { w: 'sm' }),
      T('baru_desa', 'Alamat Baru: Desa'), T('baru_kec', 'Alamat Baru: Kecamatan'), T('baru_kab', 'Alamat Baru: Kabupaten/Kota'), T('baru_prov', 'Alamat Baru: Provinsi'),
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, dengan ini menerangkan dengan sesungguhnya bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', x: 'Nama tersebut di atas benar pernah bertempat tinggal di Kp. {{lama_kampung}} RT. {{lama_rt}}/{{lama_rw}} Desa {{lama_desa}}. Namun saat ini sudah pindah domisili/alamat di Dusun {{baru_dusun}} RT. {{baru_rt}}/{{baru_rw}} Desa {{baru_desa}} Kecamatan {{baru_kec}} Kabupaten {{baru_kab}} Provinsi {{baru_prov}}.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'an_kades',
  },
  {
    kode: 'SK_SUDAH_MENIKAH', nama: 'Surat Keterangan Sudah Menikah', judul: 'SURAT KETERANGAN SUDAH MENIKAH',
    nomor: '474.2 / {no} / DS.2001 / {bln} / {thn}',
    fields: [
      ...bioFields2(), T('kua', 'Tercatat di KUA', { ph: 'cth: KUA Kecamatan Kragilan Kabupaten Serang' }),
      ...bioFields2('pasangan_', ' (Istri)'), T('status_kini', 'Status Saat Ini', { ph: 'cth: Masih terikat pernikahan (suami istri)' }),
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang, dengan ini menerangkan dengan sesungguhnya bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami dan menurut keterangannya telah menikah secara resmi dan tercatat di {{kua}} dengan seorang perempuan, di bawah ini :' },
      { t: 'bio', fmt: 2, pre: 'pasangan_' },
      { t: 'p', x: 'Dan hingga saat ini mereka masih berstatus {{status_kini}}.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat agar yang berkepentingan menjadi maklum dan dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'an_kades',
  },
  {
    kode: 'SK_TIDAK_TERBIT_SPPT_TAHUN', nama: 'Surat Keterangan Tidak Terbit SPPT PBB (Periode Tahun)', judul: 'SURAT KETERANGAN TIDAK TERBIT SPPT PBB',
    nomor: '470 / {no} / DS.2001 / {thn}',
    fields: [
      ...bioFields2(), ...wilayah('tanah_'), T('tanah_desa', 'Desa Lokasi Tanah', { ph: 'Kragilan' }),
      T('sppt_ket', 'Keterangan SPPT', { ph: 'cth: SPPT PBB atas nama yang bersangkutan' }), T('tahun_dari', 'Tidak terbit dari tahun', { w: 'sm' }), T('tahun_sampai', 'Sampai tahun', { w: 'sm' }),
    ],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini Kepala Desa Kragilan Kecamatan Kragilan Kabupaten Serang Provinsi Banten menerangkan bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', indent: true, x: 'Benar nama tersebut di atas adalah warga Desa Kragilan, dan yang bersangkutan mempunyai sebidang tanah yang beralamat di Kp. {{tanah_kampung}} RT. {{tanah_rt}}/{{tanah_rw}} Desa {{tanah_desa}}, sampai dengan saat ini {{sppt_ket}} yang bersangkutan TIDAK TERBIT dari tahun {{tahun_dari}} s/d {{tahun_sampai}}.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat dengan sebenar-benarnya untuk diketahui dan dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'an_kades',
  },
  {
    kode: 'SK_DATA_GANDA', nama: 'Surat Keterangan Data Kependudukan Ganda', judul: 'SURAT KETERANGAN',
    nomor: '474 / {no} / DS.2001 / {bln} / {thn}',
    fields: [...bioFields2(), T('nik_benar', 'NIK yang Benar', { type: 'nik' }), T('kk_benar', 'No. KK yang Benar', { type: 'nik' })],
    blocks: [
      { t: 'p', indent: true, x: 'Yang bertanda tangan di bawah ini, Kepala Desa Kragilan Kecamatan Kragilan menerangkan dan memberitahukan bahwa :' },
      { t: 'bio', fmt: 2 },
      { t: 'p', x: 'Benar nama tersebut di atas adalah warga kami sampai dengan saat ini, dan yang bersangkutan di atas memiliki data kependudukan ganda dengan orang lain, namun data dengan Nomor Induk Kependudukan (NIK) {{nik_benar}} dan Nomor Kartu Keluarga (KK) {{kk_benar}} adalah data yang bersangkutan di atas yang sebenarnya.' },
      { t: 'p', indent: true, x: 'Demikian surat keterangan ini dibuat untuk diketahui dan dipergunakan sebagaimana mestinya.' },
    ],
    ttd: 'an_kades',
  },
];


// Kategori tiap surat (dipakai filter Laporan). Syarat dokumen: foto KTP & KK diunggah di form.
const KATEGORI = {
  SK_PERBEDAAN_NAMA: 'Keterangan', SK_KENAL_LAHIR: 'Kependudukan', SK_BELUM_PUNYA_RUMAH: 'Keterangan',
  SK_DOMISILI_USAHA: 'Usaha', SK_USAHA: 'Usaha', SK_TERDAMPAK_BANJIR: 'Keterangan', SK_TIDAK_TERBIT_SPPT: 'Pertanahan',
  SK_BELUM_MENIKAH: 'Kependudukan', SK_DISPENSASI_BANJIR: 'Keterangan', SK_CUTI_KHITANAN: 'Keterangan',
  SK_DOMISILI_LEMBAGA_PENGURUS: 'Domisili', SK_DOMISILI_ANAK: 'Domisili', SK_DOMISILI_LEMBAGA_PIMPINAN: 'Domisili',
  SK_DOMISILI_DEWASA: 'Domisili', SK_JANDA: 'Kependudukan', SK_HAK_ASUH_ANAK: 'Kependudukan', SK_IZIN_KELUARGA: 'Kependudukan',
  SK_PEKERJAAN: 'Keterangan', SK_PENGHASILAN: 'Usaha', SK_PENGUBURAN: 'Kependudukan', SK_PERWALIAN: 'Kependudukan', SK_PINDAH_ALAMAT: 'Kependudukan',
  SK_SUDAH_MENIKAH: 'Kependudukan', SK_TIDAK_TERBIT_SPPT_TAHUN: 'Pertanahan', SK_DATA_GANDA: 'Kependudukan',
  SK_KEPEMILIKAN_KENDARAAN: 'Kepemilikan', SK_KEPEMILIKAN_RUMAH: 'Kepemilikan', SK_IZIN_KERAMAIAN: 'Izin', SK_ORANG_TUA: 'Kependudukan',
};
JENIS_SURAT.forEach((j) => { j.kategori = KATEGORI[j.kode] || 'Keterangan'; j.syarat = 'Foto KTP, Foto KK'; });

// Biodata pemohon utama diambil otomatis dari data penduduk (tidak diisi ulang di form).
const AUTO_KEYS = ['nama', 'nik', 'ttl', 'alamat'];
const getJenisSurat = (kode) => JENIS_SURAT.find((j) => j.kode === kode) || null;
/** Kolom yang harus diisi warga di form. rt/rw otomatis dari KK bila dikosongkan. */
const formFields = (def) => (def ? def.fields.filter((f) => !AUTO_KEYS.includes(f.key)).map((f) => (f.key === 'rt' || f.key === 'rw' ? { ...f, required: false } : f)) : []);

module.exports = { JENIS_SURAT, getJenisSurat, formFields, AUTO_KEYS, bioFields };
