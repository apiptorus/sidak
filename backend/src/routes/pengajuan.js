const router = require('express').Router();
const db = require('../db');
const { allow } = require('../auth');
const { wilayah } = require('../scope');
const { upload, removeFiles, removeNames, sendStored } = require('../upload');
const { notify, rtOf, rwOf, byRole, wargaOfKk } = require('../notify');
const { suratPdf } = require('../pdf');
const { periksaIsian, daftarIsian } = require('../surat');
const { wrap, HttpError, str, ph, nowStr, todayStr } = require('../util');

const BASE = `SELECT p.*, js.nama_surat, js.kode_surat, js.kategori, js.syarat_dokumen,
  wp.nama AS nama_warga, wp.nik, wp.alamat AS alamat_warga, wp.tempat_lahir, wp.tanggal_lahir,
  k.no_kk, k.no_rt, k.no_rw, k.no_wa AS no_wa_warga,
  (SELECT u.no_wa FROM users u WHERE u.role = 'rt' AND u.no_rt_binaan = k.no_rt AND u.no_rw_binaan = k.no_rw AND u.status_akun = 'aktif' ORDER BY u.id LIMIT 1) AS no_wa_rt
  FROM pengajuan_surat p
  JOIN warga_profil wp ON wp.id = p.warga_id
  JOIN kartu_keluarga k ON k.id = wp.kk_id
  JOIN jenis_surat js ON js.id = p.jenis_surat_id
  WHERE 1=1`;

// Operator hanya melihat surat yang sudah lolos validasi (siap cetak / sudah dicetak).
const khususOperator = (user) => (user.role === 'operator' ? " AND p.status IN ('disetujui_rw','dicetak')" : '');

async function getOne(user, id) {
  const w = wilayah(user, 'k');
  const r = await db.query(`${BASE}${w.sql}${khususOperator(user)} AND p.id = ?`, [...w.params, id]);
  if (!r[0]) throw new HttpError(404, 'Pengajuan tidak ditemukan.');
  return r[0];
}

// Daftar pengajuan (terfilter wilayah). Filter: q, status (boleh dipisah koma), rt, kategori, from, to
router.get('/', wrap(async (req, res) => {
  const w = wilayah(req.user, 'k');
  const p = [...w.params];
  let sql = BASE + w.sql + khususOperator(req.user);
  const q = str(req.query.q);
  if (q) { sql += ' AND (p.kode_pengajuan LIKE ? OR wp.nama LIKE ? OR wp.nik LIKE ?)'; p.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const st = str(req.query.status).split(',').filter(Boolean);
  if (st.length) { sql += ` AND p.status IN (${ph(st)})`; p.push(...st); }
  if (str(req.query.rt)) { sql += ' AND k.no_rt = ?'; p.push(str(req.query.rt).padStart(2, '0')); }
  if (str(req.query.kategori)) { sql += ' AND js.kategori = ?'; p.push(str(req.query.kategori)); }
  if (str(req.query.from)) { sql += ' AND p.tanggal_pengajuan >= ?'; p.push(str(req.query.from)); }
  if (str(req.query.to)) { sql += ' AND p.tanggal_pengajuan <= ?'; p.push(str(req.query.to)); }
  sql += ' ORDER BY p.id DESC LIMIT 300';
  res.json(await db.query(sql, p));
}));

// Cari surat berdasarkan kode (FR-TRX-01) - Admin/Operator
router.get('/kode/:kode', allow('operator', 'admin'), wrap(async (req, res) => {
  const r = await db.query(`${BASE}${khususOperator(req.user)} AND UPPER(p.kode_pengajuan) = UPPER(?)`, [str(req.params.kode)]);
  if (!r[0]) throw new HttpError(404, 'Kode surat tidak ditemukan atau belum selesai divalidasi.');
  res.json(r[0]);
}));

// Lampiran (foto KTP/KK) - hanya yang berhak melihat pengajuan tsb
router.get('/lampiran/:lid', wrap(async (req, res) => {
  const [l] = await db.query('SELECT * FROM lampiran_dokumen WHERE id = ?', [req.params.lid]);
  if (!l) throw new HttpError(404, 'Lampiran tidak ditemukan.');
  await getOne(req.user, l.pengajuan_id);
 await sendStored(res, l.file_path);
}));

router.get('/:id', wrap(async (req, res) => {
  const p = await getOne(req.user, req.params.id);
  const lampiran = await db.query('SELECT id, jenis_dokumen, uploaded_at FROM lampiran_dokumen WHERE pengajuan_id = ?', [p.id]);
  const nm = async (id) => (id ? (await db.query('SELECT nama_lengkap FROM users WHERE id=?', [id]))[0]?.nama_lengkap : null);
  res.json({ ...p, isian: daftarIsian(p.kode_surat, p.data_surat), lampiran, divalidasi_oleh: await nm(p.validated_by_rt_id), disetujui_oleh: await nm(p.approved_by_rw_id), dicetak_oleh: await nm(p.printed_by_id) });
}));

// Warga mengajukan surat (+ foto KTP & KK)
router.post('/', allow('warga'), upload.fields([{ name: 'ktp', maxCount: 1 }, { name: 'kk', maxCount: 1 }]), wrap(async (req, res) => {
  try {
    const u = req.user;
    const wargaId = Number(req.body.warga_id);
    const jenisId = Number(req.body.jenis_surat_id);
    const keperluan = str(req.body.keperluan);
    if (!req.files || !req.files.ktp || !req.files.kk) throw new HttpError(400, 'Foto KTP dan KK wajib diunggah (format JPG/PNG/PDF, maks. 5 MB).');
    if (!keperluan) throw new HttpError(400, 'Keperluan wajib diisi.');
    const [w] = await db.query('SELECT wp.*, k.no_kk, k.status_aktivasi FROM warga_profil wp JOIN kartu_keluarga k ON k.id=wp.kk_id WHERE wp.id=? AND k.no_kk=?', [wargaId, u.no_kk]);
    if (!w) throw new HttpError(400, 'Pemohon harus anggota keluarga Anda.');
    if (w.status_aktivasi !== 'aktif') throw new HttpError(403, 'KK belum aktif.');
    const [js] = await db.query('SELECT id, kode_surat FROM jenis_surat WHERE id=?', [jenisId]);
    if (!js) throw new HttpError(400, 'Jenis surat tidak valid.');
    const [kkRow] = await db.query('SELECT no_rt, no_rw FROM kartu_keluarga WHERE no_kk=?', [u.no_kk]);
    const isian = periksaIsian(js.kode_surat, req.body.data_surat, { rt: kkRow.no_rt, rw: kkRow.no_rw });
    if (isian.error) throw new HttpError(400, isian.error);

    const hari = todayStr();
    const yymmdd = hari.slice(2, 4) + hari.slice(5, 7) + hari.slice(8, 10);
    const id = await db.tx(async (t) => {
      let n = Number((await t.query('SELECT COUNT(*) c FROM pengajuan_surat WHERE tanggal_pengajuan = ?', [hari]))[0].c) + 1;
      let kode;
      do { kode = `SRT/${yymmdd}/${String(n++).padStart(3, '0')}`; }
      while ((await t.query('SELECT id FROM pengajuan_surat WHERE kode_pengajuan=?', [kode])).length);
      const r = await t.run('INSERT INTO pengajuan_surat (kode_pengajuan,warga_id,jenis_surat_id,tanggal_pengajuan,keperluan,data_surat,jumlah,status,created_at) VALUES (?,?,?,?,?,?,1,?,?)',
        [kode, wargaId, jenisId, hari, keperluan, isian.data ? JSON.stringify(isian.data) : null, 'diajukan', nowStr()]);
      for (const [jenis, f] of [['KTP', req.files.ktp[0]], ['KK', req.files.kk[0]]])
        await t.run('INSERT INTO lampiran_dokumen (pengajuan_id,jenis_dokumen,file_path,uploaded_at) VALUES (?,?,?,?)', [r.insertId, jenis, require('path').basename(f.path), nowStr()]);
      return r.insertId;
    });
    const p = await getOne(u, id);
    await notify(await rtOf(p.no_rt, p.no_rw), 'Pengajuan surat baru', `${p.nama_warga} mengajukan ${p.nama_surat}`, `/surat/${id}`);
    res.status(201).json({ id, kode_pengajuan: p.kode_pengajuan });
  } catch (e) { removeFiles(req.files); throw e; }
}));

// Warga membatalkan pengajuan yang belum diproses
router.delete('/:id', allow('warga'), wrap(async (req, res) => {
  const p = await getOne(req.user, req.params.id);
  if (p.status !== 'diajukan') throw new HttpError(409, 'Pengajuan sudah diproses, tidak bisa dibatalkan.');
  const files = await db.query('SELECT file_path FROM lampiran_dokumen WHERE pengajuan_id=?', [p.id]);
  await db.tx(async (t) => {
    await t.run('DELETE FROM lampiran_dokumen WHERE pengajuan_id=?', [p.id]);
    await t.run('DELETE FROM pengajuan_surat WHERE id=?', [p.id]);
  });
  await removeNames(files.map((f) => f.file_path));
  res.json({ ok: true });
}));

// RT: validasi / tolak
router.post('/:id/validasi-rt', allow('rt'), wrap(async (req, res) => {
  const p = await getOne(req.user, req.params.id);
  const aksi = str(req.body.aksi), catatan = str(req.body.catatan);
  if (!['setuju', 'tolak'].includes(aksi)) throw new HttpError(400, 'Aksi tidak valid.');
  if (aksi === 'tolak' && !catatan) throw new HttpError(400, 'Catatan alasan penolakan wajib diisi.');
  const baru = aksi === 'setuju' ? 'divalidasi_rt' : 'ditolak_rt';
  const r = await db.run("UPDATE pengajuan_surat SET status=?, validated_by_rt_id=?, catatan=? WHERE id=? AND status='diajukan'", [baru, req.user.id, catatan || null, p.id]);
  if (!r.affectedRows) throw new HttpError(409, 'Status pengajuan sudah berubah.');
  const warga = await wargaOfKk(p.no_kk);
  if (aksi === 'setuju') {
    await notify(warga, 'Surat divalidasi RT', `${p.nama_surat} sudah divalidasi RT, menunggu persetujuan RW.`, `/surat/${p.id}`);
    await notify(await rwOf(p.no_rw), 'Surat perlu disetujui', `${p.kode_pengajuan} - ${p.nama_warga}`, `/surat/${p.id}`);
  } else await notify(warga, 'Surat ditolak RT', catatan, `/surat/${p.id}`);
  res.json({ status: baru });
}));

// RW: setujui / tolak
router.post('/:id/approve-rw', allow('rw'), wrap(async (req, res) => {
  const p = await getOne(req.user, req.params.id);
  const aksi = str(req.body.aksi), catatan = str(req.body.catatan);
  if (!['setuju', 'tolak'].includes(aksi)) throw new HttpError(400, 'Aksi tidak valid.');
  if (aksi === 'tolak' && !catatan) throw new HttpError(400, 'Catatan alasan penolakan wajib diisi.');
  const baru = aksi === 'setuju' ? 'disetujui_rw' : 'ditolak_rw';
  const r = await db.run("UPDATE pengajuan_surat SET status=?, approved_by_rw_id=?, catatan=? WHERE id=? AND status='divalidasi_rt'", [baru, req.user.id, catatan || null, p.id]);
  if (!r.affectedRows) throw new HttpError(409, 'Pengajuan belum divalidasi RT atau sudah berubah.');
  const warga = await wargaOfKk(p.no_kk);
  if (aksi === 'setuju') {
    await notify(warga, 'Surat disetujui RW', `${p.nama_surat} sudah disetujui RW dan sedang disiapkan operator desa. Anda akan diberi tahu saat surat siap diambil, belum perlu datang.`, `/surat/${p.id}`);
    await notify(await byRole('operator'), 'Surat siap dicetak', `${p.kode_pengajuan} - ${p.nama_warga}`, `/proses`);
  } else {
    await notify(warga, 'Surat ditolak RW', catatan, `/surat/${p.id}`);
    await notify(await rtOf(p.no_rt, p.no_rw), 'Surat ditolak RW', `${p.kode_pengajuan}: ${catatan}`, `/surat/${p.id}`);
  }
  res.json({ status: baru });
}));

// Operator/Admin: cetak (satu transaksi atomic)
router.post('/:id/cetak', allow('operator', 'admin'), wrap(async (req, res) => {
  const p = await getOne(req.user, req.params.id);
  const jumlah = Math.floor(Number(req.body.jumlah));
  if (!(jumlah >= 1 && jumlah <= 50)) throw new HttpError(400, 'Jumlah lembar harus 1 - 50.');
  await db.tx(async (t) => {
    const r = await t.run("UPDATE pengajuan_surat SET status='dicetak', jumlah=?, printed_by_id=?, dicetak_at=? WHERE id=? AND status='disetujui_rw'", [jumlah, req.user.id, nowStr(), p.id]);
    if (!r.affectedRows) throw new HttpError(409, 'Surat belum disetujui RW atau sudah dicetak.');
  });
  await notify(await wargaOfKk(p.no_kk), 'Surat siap diambil', `${p.nama_surat} sudah dicetak dan siap diambil di kantor Desa Kragilan. Sebutkan kode ${p.kode_pengajuan} dan sebaiknya bawa KTP asli.`, `/surat/${p.id}`);
  res.json({ status: 'dicetak' });
}));

router.get('/:id/pdf', allow('operator', 'admin'), wrap(async (req, res) => {
  const p = await getOne(req.user, req.params.id);
  if (p.status !== 'dicetak') throw new HttpError(409, 'Surat belum dicetak.');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${p.kode_pengajuan.replace(/\//g, '-')}.pdf"`);
  const nm = async (id) => (id ? (await db.query('SELECT nama_lengkap FROM users WHERE id=?', [id]))[0]?.nama_lengkap : null);
  suratPdf({ ...p, nama_rt: await nm(p.validated_by_rt_id), nama_rw: await nm(p.approved_by_rw_id) }, res);
}));

module.exports = router;
