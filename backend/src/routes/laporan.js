const router = require('express').Router();
const ExcelJS = require('exceljs');
const db = require('../db');
const { allow } = require('../auth');
const { laporanPdf, STATUS_LABEL } = require('../pdf');
const { wrap, HttpError, str, ph, todayStr, addDays } = require('../util');

const GRUP = {
  menunggu: ['diajukan'], diproses: ['divalidasi_rt', 'disetujui_rw'],
  selesai: ['dicetak'], ditolak: ['ditolak_rt', 'ditolak_rw'],
};

function weekStart(d) {
  const dt = new Date(d + 'T00:00:00Z');
  const day = (dt.getUTCDay() + 6) % 7; // Senin = 0
  dt.setUTCDate(dt.getUTCDate() - day);
  return dt.toISOString().slice(0, 10);
}
const keyOf = (periode, d) => (periode === 'bulanan' ? d.slice(0, 7) : periode === 'mingguan' ? weekStart(d) : d);

async function build(q) {
  const filter = {
    from: str(q.from) || addDays(todayStr(), -30),
    to: str(q.to) || todayStr(),
    kategori: str(q.kategori),
    periode: ['harian', 'mingguan', 'bulanan'].includes(str(q.periode)) ? str(q.periode) : 'harian',
    status: GRUP[str(q.status)] ? str(q.status) : '',
  };
  const p = [filter.from, filter.to];
  let sql = `SELECT p.id, p.kode_pengajuan, p.tanggal_pengajuan, p.status, p.jumlah, js.nama_surat, js.kategori,
      wp.nama AS nama_warga, k.no_rt, k.no_rw
    FROM pengajuan_surat p JOIN warga_profil wp ON wp.id=p.warga_id JOIN kartu_keluarga k ON k.id=wp.kk_id
    JOIN jenis_surat js ON js.id=p.jenis_surat_id WHERE p.tanggal_pengajuan >= ? AND p.tanggal_pengajuan <= ?`;
  if (filter.kategori) { sql += ' AND js.kategori = ?'; p.push(filter.kategori); }
  sql += ' ORDER BY p.tanggal_pengajuan DESC, p.id DESC';
  const all = await db.query(sql, p); // KPI dihitung dari rentang+kategori (tanpa filter status)
  const inGrup = (g) => all.filter((r) => GRUP[g].includes(r.status)).length;
  const rows = filter.status ? all.filter((r) => GRUP[filter.status].includes(r.status)) : all;

  const seriesMap = {};
  rows.forEach((r) => { const k = keyOf(filter.periode, r.tanggal_pengajuan); seriesMap[k] = (seriesMap[k] || 0) + 1; });
  const series = Object.keys(seriesMap).sort().map((label) => ({ label, total: seriesMap[label] }));
  const katMap = {};
  rows.forEach((r) => { katMap[r.kategori] = (katMap[r.kategori] || 0) + 1; });
  const per_kategori = Object.keys(katMap).map((kategori) => ({ kategori, total: katMap[kategori] })).sort((a, b) => b.total - a.total);

  const penduduk = Number((await db.query('SELECT COUNT(*) c FROM warga_profil'))[0].c);
  const kk = Number((await db.query('SELECT COUNT(*) c FROM kartu_keluarga'))[0].c);
  const kategori = (await db.query('SELECT DISTINCT kategori FROM jenis_surat ORDER BY kategori')).map((r) => r.kategori);
  return {
    filter, kategori_tersedia: kategori,
    kpi: { total: all.length, menunggu: inGrup('menunggu'), diproses: inGrup('diproses'), selesai: inGrup('selesai'), ditolak: inGrup('ditolak'), penduduk, kk },
    series, per_kategori, rows: rows.slice(0, 500), total_rows: rows.length,
  };
}

router.get('/', allow('admin', 'operator'), wrap(async (req, res) => res.json(await build(req.query))));

// Ekspor PDF / Excel (Admin)
router.get('/export', allow('admin'), wrap(async (req, res) => {
  const fmt = str(req.query.format);
  const data = await build(req.query);
  if (fmt === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-sidak.pdf"');
    return laporanPdf(data, data.filter, res);
  }
  if (fmt === 'xlsx') {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Ringkasan');
    ws.addRows([
      ['LAPORAN PELAYANAN SURAT - DESA KRAGILAN'],
      ['Periode', `${data.filter.from} s.d. ${data.filter.to}`],
      ['Kategori', data.filter.kategori || 'Semua'],
      ['Status', data.filter.status || 'Semua'],
      [],
      ['Total surat', data.kpi.total], ['Menunggu', data.kpi.menunggu], ['Diproses', data.kpi.diproses],
      ['Selesai', data.kpi.selesai], ['Ditolak', data.kpi.ditolak], ['Total penduduk', data.kpi.penduduk], ['Total KK', data.kpi.kk],
    ]);
    ws.getRow(1).font = { bold: true, size: 13 };
    ws.getColumn(1).width = 24; ws.getColumn(2).width = 28;
    const w2 = wb.addWorksheet('Riwayat Surat');
    w2.columns = [
      { header: 'Kode', key: 'kode_pengajuan', width: 20 }, { header: 'Tanggal', key: 'tanggal_pengajuan', width: 14 },
      { header: 'Nama Warga', key: 'nama_warga', width: 28 }, { header: 'Jenis Surat', key: 'nama_surat', width: 30 },
      { header: 'Kategori', key: 'kategori', width: 18 }, { header: 'RT', key: 'no_rt', width: 6 }, { header: 'RW', key: 'no_rw', width: 6 },
      { header: 'Jumlah', key: 'jumlah', width: 9 }, { header: 'Status', key: 'status_label', width: 16 },
    ];
    w2.getRow(1).font = { bold: true };
    data.rows.forEach((r) => w2.addRow({ ...r, status_label: STATUS_LABEL[r.status] || r.status }));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-sidak.xlsx"');
    await wb.xlsx.write(res);
    return res.end();
  }
  throw new HttpError(400, 'Format harus pdf atau xlsx.');
}));

module.exports = router;
