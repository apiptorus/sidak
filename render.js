// Cetak surat resmi (template "Template dok 1") ke PDF memakai pdfkit.
const path = require('path');

const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const ROMAWI = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const KOSONG = '………………………………';
const LOGO = path.join(__dirname, '..', 'assets', 'logo.png');

const PAGE_H = 841.89, M = { l: 71, r: 57, t: 48, b: 52 }, W = 595.28 - M.l - M.r;
const FONT = 'Times-Roman', BOLD = 'Times-Bold';

const tglIndo = (s) => {
  if (!s) return '';
  const [y, m, d] = String(s).slice(0, 10).split('-');
  return y && m && d ? `${Number(d)} ${BULAN[Number(m) - 1]} ${y}` : String(s);
};

// {{key}} atau {{key|tgl}}; kosong -> ………
const isi = (tpl, data) =>
  String(tpl).replace(/\{\{\s*(\w+)\s*(?:\|\s*(\w+))?\s*\}\}/g, (_, k, fmt) => {
    let v = data[k];
    if (v === undefined || v === null || String(v).trim() === '') return KOSONG;
    if (fmt === 'tgl') v = tglIndo(v);
    return String(v);
  });

// Biodata format "Template dok 2"
const BIO2 = [['Nama', 'nama'], ['Tempat, Tgl Lahir', 'ttl'], ['NIK', 'nik'], ['Jenis Kelamin', 'jk'], ['Status Perkawinan', 'status_kawin'], ['Kewarganegaraan', 'kewarganegaraan'], ['Alamat Domisili', 'alamat']];
const BIO = [['Nama', 'nama'], ['NIK', 'nik'], ['Tempat, Tanggal Lahir', 'ttl'], ['Jenis Kelamin', 'jk'], ['Agama', 'agama'], ['Status Perkawinan', 'status_kawin'], ['Alamat', 'alamat']];

/** Data lengkap untuk template: isian warga + biodata pemohon dari data penduduk. */
function buatData(p) {
  const extra = typeof p.data_surat === 'string' ? safeJson(p.data_surat) : p.data_surat || {};
  return {
    rt: p.no_rt, rw: p.no_rw,
    ...extra,
    nama: p.nama_warga, nik: p.nik,
    ttl: `${p.tempat_lahir || '-'}, ${tglIndo(p.tanggal_lahir) || '-'}`,
    alamat: `${p.alamat_warga}, RT ${p.no_rt} / RW ${p.no_rw}`,
    ...(extra.rt ? { rt: extra.rt } : {}), ...(extra.rw ? { rw: extra.rw } : {}),
  };
}
function safeJson(s) { try { return JSON.parse(s) || {}; } catch { return {}; } }

function nomorSurat(def, p, tanggal) {
  const d = new Date(tanggal);
  return def.nomor.replace('{no}', String(p.id).padStart(3, '0')).replace('{bln}', ROMAWI[d.getMonth()]).replace('{thn}', d.getFullYear());
}

function ruang(doc, butuh) { if (doc.y + butuh > PAGE_H - M.b) doc.addPage(); }

function kop(doc) {
  doc.image(LOGO, M.l, M.t, { width: 58 });
  const x = M.l + 66, w = W - 66;
  doc.font(BOLD).fontSize(14).text('PEMERINTAH KABUPATEN SERANG', x, M.t + 2, { width: w, align: 'center' });
  doc.text('KECAMATAN KRAGILAN', x, doc.y, { width: w, align: 'center' });
  doc.fontSize(17).text('DESA KRAGILAN', x, doc.y, { width: w, align: 'center' });
  doc.font(FONT).fontSize(10).text('Jalan Raya Serang-Jakarta Km.15 Kragilan Kode Pos 42184', x, doc.y, { width: w, align: 'center' });
  const y = Math.max(doc.y, M.t + 72) + 4;
  doc.lineWidth(2).moveTo(M.l, y).lineTo(M.l + W, y).stroke();
  doc.lineWidth(0.6).moveTo(M.l, y + 3).lineTo(M.l + W, y + 3).stroke();
  doc.x = M.l; doc.y = y + 12;
}

function baris(doc, label, nilai) {
  const lx = M.l + 24, lw = 138, cx = lx + lw, vx = cx + 12, vw = M.l + W - vx;
  const indent = /^ {3}/.test(label) ? 14 : 0;
  const lbl = label.trim();
  doc.font(FONT).fontSize(12);
  const h = Math.max(doc.heightOfString(lbl, { width: lw - indent }), nilai === '' ? 0 : doc.heightOfString(nilai, { width: vw }));
  ruang(doc, h + 2);
  const y = doc.y;
  doc.text(lbl, lx + indent, y, { width: lw - indent });
  if (nilai !== '') { doc.text(':', cx, y, { width: 10 }); doc.text(nilai, vx, y, { width: vw }); }
  doc.x = M.l; doc.y = y + h + 2;
}

function blok(doc, b, data) {
  doc.font(FONT).fontSize(12);
  if (b.t === 'p') {
    const t = isi(b.x, data);
    doc.font(b.bold ? BOLD : FONT);
    ruang(doc, doc.heightOfString(t, { width: W }) + 8);
    doc.text(t, M.l, doc.y, { width: W, align: b.center ? 'center' : 'justify', indent: b.indent ? 34 : 0, lineGap: 1.5 });
    doc.moveDown(0.5);
  } else if (b.t === 'bio') {
    const pre = b.pre || '';
    const tabel = b.fmt === 2 ? BIO2 : BIO;
    tabel.filter(([, k]) => k !== b.skip).forEach(([l, k]) => baris(doc, l, k === 'kewarganegaraan' && !data[pre + k] ? 'WNI' : isi(`{{${pre + k}}}`, data)));
    doc.moveDown(0.5);
  } else if (b.t === 'kv') {
    b.rows.forEach(([l, v]) => baris(doc, l, v ? isi(v, data) : ''));
    doc.moveDown(0.5);
  } else if (b.t === 'list') {
    daftar(doc, b.items, 12);
  } else if (b.t === 'note') {
    doc.fontSize(9.5).text(isi(b.x, data), M.l, doc.y, { width: W, align: 'justify' });
  }
}

function daftar(doc, items, size) {
  doc.font(FONT).fontSize(size);
  items.forEach((t, i) => {
    ruang(doc, doc.heightOfString(t, { width: W - 30 }) + 4);
    const y = doc.y;
    doc.text(`${i + 1}.`, M.l + 8, y, { width: 20 });
    doc.text(t, M.l + 30, y, { width: W - 30, align: 'justify' });
    doc.x = M.l; doc.y = doc.y + 3;
  });
  doc.moveDown(0.4);
}

// Satu kolom tanda tangan. Elemen: teks | null (ruang tanda tangan) | { nama } (nama tebal bergaris bawah)
function kolom(doc, x, w, y, baris) {
  let yy = y;
  baris.forEach((t) => {
    if (t === null) { yy += 52; return; }
    if (typeof t === 'object') { doc.font(BOLD).text(t.nama || '……………………………', x, yy, { width: w, align: 'center', underline: true }); yy = doc.y; return; }
    doc.font(FONT).text(t || '\u00A0', x, yy, { width: w, align: 'center' }); yy = doc.y;
  });
  return yy;
}

function ttd(doc, def, data, ctx) {
  doc.fontSize(12);
  const v = (k) => (data[k] ? String(data[k]) : '……………………………');
  const kades = ctx.namaKades || '……………………………';
  const lebar = 205, kanan = M.l + W - lebar;
  ruang(doc, 190);
  doc.moveDown(0.6);
  if (def.ttd === 'izin_keluarga') {
    doc.font(FONT).text(`Kragilan, ${ctx.tanggalSurat}`, M.l, doc.y, { width: W, align: 'right' });
    const y = doc.y + 6, w = 150, gap = (W - 3 * w) / 2;
    kolom(doc, M.l, w, y, ['Yang diberi izin', null, { nama: v('nama') }]);
    kolom(doc, M.l + w + gap, w, y, ['Yang memberi izin', null, { nama: v('suami_nama') }]);
    const yy = kolom(doc, M.l + 2 * (w + gap), w, y, ['Mengetahui', 'Kepala Desa Kragilan', null, { nama: kades }]);
    doc.x = M.l; doc.y = yy + 8; return;
  }
  const y = doc.y;
  let yk;
  if (def.ttd === 'an_kades') {
    // Format dok 2: "An. Kepala Desa" ditandatangani perangkat desa (nama & NRPD dari .env)
    const jab = process.env.PEJABAT_JABATAN || 'Sekretaris Desa';
    yk = kolom(doc, kanan, lebar, y, [`Kragilan, ${ctx.tanggalSurat}`, 'Kepala Desa Kragilan', `An. ${jab}`, null, { nama: process.env.PEJABAT_NAMA || '' }, `NRPD. ${process.env.PEJABAT_NRPD || '………………………'}`]);
    doc.x = M.l; doc.y = yk + 8; return;
  }
  if (def.ttd === 'kades_pemilik') kolom(doc, M.l, lebar, y, ['', 'Pemilik Rumah / Kontrakan', null, { nama: v('pemilik_nama') }]);
  if (def.ttd === 'kades_saksi') {
    doc.font(FONT).text('Mengetahui,', M.l, y);
    const ys = doc.y + 2;
    kolom(doc, M.l, lebar, ys, ['Saksi-Saksi', `Ketua RW. ${data.rw || '…'}`, null, { nama: data.nama_rw }, `Ketua RT. ${data.rt || '…'}`, null, { nama: data.nama_rt }]);
  }
  yk = kolom(doc, kanan, lebar, y, [`Kragilan, ${ctx.tanggalSurat}`, 'Kepala Desa Kragilan', null, { nama: kades }]);
  doc.x = M.l; doc.y = yk + 8;
}

/**
 * Menggambar satu lembar surat ke `doc`.
 * @param p   baris pengajuan (hasil BASE query di routes/pengajuan.js, sudah ada data_surat)
 * @param ctx { tanggal:'YYYY-MM-DD', namaKades }
 */
function gambarSurat(doc, def, p, ctx) {
  const data = buatData(p);
  const tanggal = ctx.tanggal;
  const c = { ...ctx, tanggalSurat: tglIndo(tanggal) };
  if (def.ttd === 'kades_saksi') { data.nama_rt = p.nama_rt; data.nama_rw = p.nama_rw; }
  kop(doc);
  doc.font(BOLD).fontSize(14).text(def.judul, M.l, doc.y, { width: W, align: 'center', underline: true });
  doc.font(FONT).fontSize(12).text(`Nomor : ${nomorSurat(def, p, tanggal)}`, M.l, doc.y, { width: W, align: 'center' });
  doc.moveDown(0.9);
  def.blocks.forEach((b) => blok(doc, b, data));
  ttd(doc, def, data, c);
  if (def.catatan) {
    ruang(doc, 50);
    doc.font(BOLD).fontSize(9.5).text('Catatan :', M.l, doc.y);
    doc.font(FONT).text(def.catatan, M.l, doc.y, { width: W, align: 'justify' });
  }
  if (def.lampiran) {
    ruang(doc, 60);
    doc.moveDown(0.5).font(BOLD).fontSize(10).text(def.lampiran.title, M.l, doc.y);
    daftar(doc, def.lampiran.items, 10);
  }
}

module.exports = { gambarSurat, tglIndo, buatData, nomorSurat };
