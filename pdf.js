const PDFDocument = require('pdfkit');
const { getJenisSurat } = require('./surat/jenisSurat');
const { gambarSurat } = require('./surat/render');

const STATUS_LABEL = {
  diajukan: 'Diajukan', divalidasi_rt: 'Divalidasi RT', disetujui_rw: 'Disetujui RW',
  dicetak: 'Dicetak', ditolak_rt: 'Ditolak RT', ditolak_rw: 'Ditolak RW',
};
const tgl = (s) => {
  if (!s) return '-';
  const [y, m, d] = String(s).slice(0, 10).split('-');
  const bln = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  return `${Number(d)} ${bln[Number(m) - 1]} ${y}`;
};

// Surat resmi desa (satu halaman per lembar sesuai jumlah)
function suratPdf(p, res) {
  const def = getJenisSurat(p.kode_surat);
  if (def) return suratResmiPdf(def, p, res);
  return suratUmumPdf(p, res);
}

// Surat resmi sesuai template desa (21 jenis surat)
function suratResmiPdf(def, p, res) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 48, bottom: 52, left: 71, right: 57 } });
  doc.pipe(res);
  const lembar = Math.max(1, Number(p.jumlah) || 1);
  const tanggal = (p.dicetak_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
  for (let i = 0; i < lembar; i++) {
    if (i > 0) doc.addPage();
    gambarSurat(doc, def, p, { tanggal, namaKades: process.env.KEPALA_DESA || '' });
  }
  doc.end();
}

// Cadangan untuk jenis surat buatan admin yang belum punya template khusus
function suratUmumPdf(p, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 64 });
  doc.pipe(res);
  const lembar = Math.max(1, Number(p.jumlah) || 1);
  for (let i = 0; i < lembar; i++) {
    if (i > 0) doc.addPage();
    doc.font('Helvetica-Bold').fontSize(13).text('PEMERINTAH KABUPATEN SERANG', { align: 'center' });
    doc.text('KECAMATAN KRAGILAN', { align: 'center' });
    doc.fontSize(15).text('DESA KRAGILAN', { align: 'center' });
    doc.font('Helvetica').fontSize(9).text('Kantor Desa Kragilan, Kec. Kragilan, Kab. Serang, Banten', { align: 'center' });
    doc.moveDown(0.4);
    const y = doc.y;
    doc.moveTo(64, y).lineTo(531, y).lineWidth(2).stroke();
    doc.moveTo(64, y + 3).lineTo(531, y + 3).lineWidth(0.5).stroke();
    doc.moveDown(1.2);
    doc.font('Helvetica-Bold').fontSize(13).text(String(p.nama_surat).toUpperCase(), { align: 'center', underline: true });
    doc.font('Helvetica').fontSize(11).text(`Nomor: ${p.kode_pengajuan}`, { align: 'center' });
    doc.moveDown(1.5);
    doc.fontSize(11).text('Yang bertanda tangan di bawah ini, Kepala Desa Kragilan, Kecamatan Kragilan, Kabupaten Serang, menerangkan bahwa:', { align: 'justify' });
    doc.moveDown(0.8);
    const rows = [
      ['Nama', p.nama_warga],
      ['NIK', p.nik],
      ['Tempat/Tgl. Lahir', `${p.tempat_lahir || '-'}, ${tgl(p.tanggal_lahir)}`],
      ['No. KK', p.no_kk],
      ['Alamat', `${p.alamat_warga}, RT ${p.no_rt} / RW ${p.no_rw}`],
      ['Keperluan', p.keperluan || '-'],
    ];
    rows.forEach(([k, v]) => {
      const yy = doc.y;
      doc.text(k, 80, yy, { width: 130 });
      doc.text(': ' + (v ?? '-'), 210, yy, { width: 320 });
    });
    doc.x = 64;
    doc.moveDown(1);
    doc.text('Orang tersebut benar warga Desa Kragilan dan telah melalui proses validasi RT serta persetujuan RW. Surat ini dibuat untuk dipergunakan sebagaimana mestinya.', 64, doc.y, { align: 'justify', width: 467 });
    doc.moveDown(2.5);
    doc.text(`Kragilan, ${tgl((p.dicetak_at || '').slice(0, 10) || new Date().toISOString().slice(0, 10))}`, 330, doc.y, { width: 200, align: 'center' });
    doc.text('Kepala Desa Kragilan', 330, doc.y, { width: 200, align: 'center' });
    doc.moveDown(4);
    doc.text('(............................)', 330, doc.y, { width: 200, align: 'center' });
    doc.fontSize(8).fillColor('#666').text(`Lembar ${i + 1} dari ${lembar} - dicetak melalui SIDAK`, 64, 740, { width: 467, align: 'center' });
    doc.fillColor('#000');
  }
  doc.end();
}

// Laporan rekap (PDF)
function laporanPdf(data, filter, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 40, layout: 'landscape' });
  doc.pipe(res);
  doc.font('Helvetica-Bold').fontSize(15).text('LAPORAN PELAYANAN SURAT - DESA KRAGILAN', { align: 'center' });
  doc.font('Helvetica').fontSize(10).text(`Periode: ${tgl(filter.from)} s.d. ${tgl(filter.to)}   |   Kategori: ${filter.kategori || 'Semua'}   |   Status: ${filter.status || 'Semua'}`, { align: 'center' });
  doc.moveDown();
  const k = data.kpi;
  doc.font('Helvetica-Bold').fontSize(11).text(`Total surat: ${k.total}   Menunggu: ${k.menunggu}   Diproses: ${k.diproses}   Selesai: ${k.selesai}   Ditolak: ${k.ditolak}   Penduduk: ${k.penduduk}   KK: ${k.kk}`);
  doc.moveDown(0.6);
  const cols = [['Kode', 120], ['Tanggal', 70], ['Nama Warga', 150], ['Jenis Surat', 170], ['Kategori', 90], ['RT/RW', 50], ['Status', 90]];
  const row = (vals, bold) => {
    if (doc.y > 530) { doc.addPage(); }
    const y = doc.y; let x = 40;
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
    vals.forEach((v, i) => { doc.text(String(v ?? ''), x, y, { width: cols[i][1] - 4, lineBreak: false, ellipsis: true }); x += cols[i][1]; });
    doc.y = y + 14;
  };
  row(cols.map((c) => c[0]), true);
  data.rows.forEach((r) => row([r.kode_pengajuan, r.tanggal_pengajuan, r.nama_warga, r.nama_surat, r.kategori, `${r.no_rt}/${r.no_rw}`, STATUS_LABEL[r.status] || r.status], false));
  doc.end();
}

module.exports = { suratPdf, laporanPdf, STATUS_LABEL };
