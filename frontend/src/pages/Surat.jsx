import React, { useState } from 'react';
import { api, fetchBlob, openBlob } from '../api.js';
import { useApi, useDebounced, qs, fmtDate, fmtDateTime, waLink, pesanKeWarga, pesanKeRt } from '../hooks.js';
import { go } from '../router.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Badge, Chips, SearchBox, SecTitle, AuthImage, useUi, Field } from '../ui.jsx';

const CHIPS = [
  { value: '', label: 'Semua' }, { value: 'diajukan', label: 'Diajukan' }, { value: 'divalidasi_rt', label: 'Divalidasi RT' },
  { value: 'disetujui_rw', label: 'Disetujui RW' }, { value: 'dicetak', label: 'Dicetak' }, { value: 'ditolak_rt,ditolak_rw', label: 'Ditolak' },
];
const RIWAYAT = 'dicetak,ditolak_rt,ditolak_rw';
const DEFAULT_STATUS = { rt: 'diajukan', rw: 'divalidasi_rt' };

export function SuratList({ user, query, unread, mode }) {
  const riwayat = mode === 'riwayat';
  const initial = query.status !== undefined ? query.status : riwayat ? '' : DEFAULT_STATUS[user.role] || '';
  const [status, setStatus] = useState(initial);
  const [q, setQ] = useState('');
  const [rt, setRt] = useState(query.rt || '');
  const dq = useDebounced(q);
  const showRt = ['rw', 'admin', 'operator'].includes(user.role);
  const rts = useApi(showRt ? '/api/rt' : null);
  const effective = riwayat ? (status || RIWAYAT) : status;
  const { data, loading, error, reload } = useApi('/api/pengajuan' + qs({ status: effective, q: dq, rt }), [effective, dq, rt]);
  const chips = riwayat ? CHIPS.filter((c) => ['', 'dicetak', 'ditolak_rt,ditolak_rw'].includes(c.value)) : CHIPS;
  const known = chips.some((c) => c.value === status);

  const title = riwayat ? 'Riwayat Surat' : user.role === 'rt' ? 'Validasi Surat' : user.role === 'rw' ? 'Persetujuan Surat' : user.role === 'warga' ? 'Surat Saya' : 'Daftar Pengajuan';
  return (
    <Page title={title} unread={unread} noBack>
      {user.role === 'warga' && !riwayat && <button className="btn" style={{ marginBottom: 14 }} onClick={() => go('/surat/baru')}><Icon name="plus" size={18} /> Ajukan Surat</button>}
      {user.role !== 'warga' && <SearchBox value={q} onChange={setQ} placeholder="Cari kode, nama, atau NIK" />}
      <Chips options={chips} value={known ? status : '__custom'} onChange={setStatus} />
      {showRt && rts.data && rts.data.length > 0 && (
        <Field><select className="input" value={rt} onChange={(e) => setRt(e.target.value)}>
          <option value="">Semua RT{user.role === 'rw' ? ` di RW ${user.no_rw_binaan}` : ''}</option>
          {rts.data.map((r) => <option key={r.id} value={r.no_rt}>RT {r.no_rt} / RW {r.no_rw}</option>)}
        </select></Field>)}
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0 ? (
        <div className="card"><Empty icon="file" title="Tidak ada surat" text="Belum ada pengajuan pada filter ini" /></div>
      ) : data && data.map((p) => (
        <button key={p.id} className="item" onClick={() => go('/surat/' + p.id)}>
          <div className="top"><span className="t">{p.nama_surat}</span><Badge status={p.status} /></div>
          <div className="s">{p.nama_warga} · RT {p.no_rt}/RW {p.no_rw}</div>
          <div className="meta"><span className="mono">{p.kode_pengajuan}</span><span>{fmtDate(p.tanggal_pengajuan)}</span></div>
        </button>))}
    </Page>
  );
}

// Petunjuk "apa yang harus dilakukan selanjutnya" untuk warga, sesuai status surat
function Langkah({ p }) {
  const T = {
    diajukan: ['Menunggu validasi RT', 'Pengajuan Anda sedang diperiksa Ketua RT. Belum perlu datang ke kantor desa.'],
    divalidasi_rt: ['Menunggu persetujuan RW', 'Sudah divalidasi RT dan kini menunggu persetujuan Ketua RW. Belum perlu datang ke kantor desa.'],
    disetujui_rw: ['Sudah disetujui. Surat sedang disiapkan operator desa', 'Belum perlu datang ke kantor desa. Anda akan mendapat notifikasi (dan pesan WhatsApp dari petugas) saat surat sudah dicetak dan siap diambil. Datanglah setelah status berubah menjadi "Dicetak".'],
    dicetak: ['Surat siap diambil', null],
  }[p.status];
  if (!T) return null;
  const ambil = p.status === 'dicetak';
  return (
    <div className="card" style={{ marginTop: 12, borderLeft: '4px solid ' + (ambil ? '#16a34a' : '#1e88e5') }}>
      <b>{T[0]}</b>
      {ambil ? (
        <ol style={{ margin: '8px 0 0', paddingLeft: 18, color: '#475569' }}>
          <li>Surat Anda sudah dicetak dan siap diambil di <b>Kantor Desa Kragilan</b>.</li>
          <li>Sebutkan kode surat <b className="mono">{p.kode_pengajuan}</b> kepada operator.</li>
          <li>Sebaiknya bawa KTP asli pemohon.</li>
        </ol>
      ) : <div className="hint" style={{ margin: '6px 0 0' }}>{T[1]}</div>}
    </div>
  );
}

const Step = ({ cls, title, sub }) => <li className={cls}><span className="pt" /><b>{title}</b>{sub && <small>{sub}</small>}</li>;

export function SuratDetail({ user, params, unread }) {
  const ui = useUi();
  const { data: p, loading, error, reload } = useApi('/api/pengajuan/' + params.id);
  const [busy, setBusy] = useState(false);
  const [jumlah, setJumlah] = useState(1);
  const [viewer, setViewer] = useState(null);

  const run = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); if (okMsg) ui.toast(okMsg); reload(); } catch (e) { ui.toast(e.message, 'bad'); } finally { setBusy(false); }
  };
  const tolak = async (path, label) => {
    const catatan = await ui.prompt({ title: label, label: 'Alasan penolakan (akan dilihat warga)', multiline: true, required: true, okText: 'Tolak', danger: true });
    if (catatan) run(() => api.post(path, { aksi: 'tolak', catatan }), 'Pengajuan ditolak');
  };
  const cetak = async () => {
    setBusy(true);
    try {
      await api.post(`/api/pengajuan/${p.id}/cetak`, { jumlah: Number(jumlah) });
      ui.toast('Surat dicetak. Beri tahu warga lewat tombol WhatsApp di halaman detail surat.');
      const blob = await fetchBlob(`/api/pengajuan/${p.id}/pdf`);
      openBlob(blob, p.kode_pengajuan.replace(/\//g, '-') + '.pdf');
      reload();
    } catch (e) { ui.toast(e.message, 'bad'); } finally { setBusy(false); }
  };
  const lihatPdf = () => run(async () => {
    const blob = await fetchBlob(`/api/pengajuan/${p.id}/pdf`); openBlob(blob, p.kode_pengajuan.replace(/\//g, '-') + '.pdf');
  });
  const batal = async () => {
    if (await ui.confirm({ title: 'Batalkan pengajuan?', text: 'Pengajuan dan lampirannya akan dihapus.', okText: 'Batalkan', danger: true }))
      run(async () => { await api.del('/api/pengajuan/' + p.id); ui.toast('Pengajuan dibatalkan'); go('/surat', true); });
  };

  if (loading && !p) return <Page title="Detail Surat" unread={unread}><Loading /></Page>;
  if (!p) return <Page title="Detail Surat" unread={unread}><ErrorBox error={error || 'Tidak ditemukan'} /></Page>;
  const rtOk = p.status !== 'ditolak_rt';
  const tolakRt = p.status === 'ditolak_rt', tolakRw = p.status === 'ditolak_rw';
  const afterRt = ['divalidasi_rt', 'disetujui_rw', 'dicetak', 'ditolak_rw'].includes(p.status);
  const afterRw = ['disetujui_rw', 'dicetak'].includes(p.status);

  return (
    <Page title="Detail Surat" unread={unread}>
      <div className="card">
        <div className="top" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <div><div style={{ fontWeight: 800, fontSize: 16 }}>{p.nama_surat}</div><div className="mono hint">{p.kode_pengajuan}</div></div>
          <Badge status={p.status} />
        </div>
        <hr className="sep" />
        <dl className="kv">
          <dt>Pemohon</dt><dd>{p.nama_warga}</dd>
          <dt>NIK</dt><dd className="mono">{p.nik}</dd>
          <dt>No. KK</dt><dd className="mono">{p.no_kk}</dd>
          <dt>Wilayah</dt><dd>RT {p.no_rt} / RW {p.no_rw}</dd>
          <dt>Keperluan</dt><dd>{p.keperluan || '-'}</dd>
          {(p.isian || []).map((x) => <React.Fragment key={x.label}><dt>{x.label}</dt><dd>{x.value}</dd></React.Fragment>)}
          <dt>Tgl. pengajuan</dt><dd>{fmtDate(p.tanggal_pengajuan)}</dd>
          {p.status === 'dicetak' && <><dt>Jumlah cetak</dt><dd>{p.jumlah} lembar</dd></>}
        </dl>
      </div>

      {p.catatan && (tolakRt || tolakRw) && <div className="err" style={{ marginTop: 12 }}>Alasan penolakan: {p.catatan}</div>}

      {user.role === 'warga' && <Langkah p={p} />}

      <SecTitle title="Dokumen persyaratan" />
      {p.lampiran.length === 0 ? <div className="card"><Empty icon="file" title="Tidak ada lampiran" /></div> : (
        <div className="thumbs">{p.lampiran.map((l) => (
          <div key={l.id} className="thumb"><AuthImage path={'/api/pengajuan/lampiran/' + l.id} alt={l.jenis_dokumen} onClick={setViewer} /><span>{l.jenis_dokumen}</span></div>))}</div>)}

      <SecTitle title="Riwayat proses" />
      <div className="card"><ul className="tl">
        <Step cls="done" title="Diajukan warga" sub={fmtDateTime(p.created_at)} />
        {tolakRt ? <Step cls="bad" title="Ditolak RT" sub={p.divalidasi_oleh} />
          : <Step cls={afterRt ? 'done' : 'now'} title="Validasi RT" sub={afterRt ? `oleh ${p.divalidasi_oleh || '-'}` : 'Menunggu validasi RT'} />}
        {!tolakRt && (tolakRw ? <Step cls="bad" title="Ditolak RW" sub={p.disetujui_oleh} />
          : <Step cls={afterRw ? 'done' : afterRt ? 'now' : ''} title="Persetujuan RW" sub={afterRw ? `oleh ${p.disetujui_oleh || '-'}` : afterRt ? 'Menunggu persetujuan RW' : null} />)}
        {rtOk && !tolakRw && <Step cls={p.status === 'dicetak' ? 'done' : afterRw ? 'now' : ''} title="Dicetak di kantor desa" sub={p.status === 'dicetak' ? `${p.dicetak_oleh || ''} · ${fmtDateTime(p.dicetak_at)}` : afterRw ? 'Menunggu dicetak operator' : null} />}
      </ul></div>

      <div style={{ marginTop: 14 }}>
        {user.role === 'warga' ? (
          p.no_wa_rt
            ? <a className="btn wa" href={waLink(p.no_wa_rt, pesanKeRt(p))} target="_blank" rel="noopener noreferrer" style={{ marginBottom: 12 }}><Icon name="chat" size={18} /> Hubungi RT via WhatsApp</a>
            : <button className="btn wa" disabled style={{ marginBottom: 12 }}>Nomor WhatsApp RT belum diisi</button>
        ) : (
          p.no_wa_warga
            ? <a className="btn wa" href={waLink(p.no_wa_warga, pesanKeWarga(p))} target="_blank" rel="noopener noreferrer" style={{ marginBottom: 12 }}><Icon name="chat" size={18} /> Kirim Pengingat via WhatsApp</a>
            : <button className="btn wa" disabled style={{ marginBottom: 12 }}>Nomor WhatsApp belum diisi</button>
        )}
        {user.role === 'rt' && p.status === 'diajukan' && (
          <div className="btnRow">
            <button className="btn danger" disabled={busy} onClick={() => tolak(`/api/pengajuan/${p.id}/validasi-rt`, 'Tolak pengajuan')}><Icon name="x" size={18} /> Tolak</button>
            <button className="btn green" disabled={busy} onClick={() => run(() => api.post(`/api/pengajuan/${p.id}/validasi-rt`, { aksi: 'setuju' }), 'Surat divalidasi')}><Icon name="check" size={18} /> Validasi</button>
          </div>)}
        {user.role === 'rw' && p.status === 'divalidasi_rt' && (
          <div className="btnRow">
            <button className="btn danger" disabled={busy} onClick={() => tolak(`/api/pengajuan/${p.id}/approve-rw`, 'Tolak pengajuan')}><Icon name="x" size={18} /> Tolak</button>
            <button className="btn green" disabled={busy} onClick={() => run(() => api.post(`/api/pengajuan/${p.id}/approve-rw`, { aksi: 'setuju' }), 'Surat disetujui')}><Icon name="check" size={18} /> Setujui</button>
          </div>)}
        {['operator', 'admin'].includes(user.role) && p.status === 'disetujui_rw' && (
          <div className="card">
            <Field label="Jumlah lembar yang dicetak"><input className="input" type="number" min="1" max="50" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></Field>
            <button className="btn" disabled={busy} onClick={cetak}><Icon name="printer" size={18} /> Cetak Surat</button>
          </div>)}
        {['operator', 'admin'].includes(user.role) && p.status === 'dicetak' && (
          <button className="btn ghost" disabled={busy} onClick={lihatPdf}><Icon name="printer" size={18} /> Cetak ulang / lihat PDF</button>)}
        {user.role === 'warga' && p.status === 'diajukan' && <button className="btn ghost" disabled={busy} onClick={batal}>Batalkan pengajuan</button>}

      </div>
      {viewer && <div className="overlay" onClick={() => setViewer(null)} style={{ alignItems: 'center' }}><img src={viewer} alt="Dokumen" style={{ maxWidth: '94%', maxHeight: '90vh', borderRadius: 12 }} /></div>}
    </Page>
  );
}
