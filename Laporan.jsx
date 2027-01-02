import React, { useState } from 'react';
import { fetchBlob, saveBlob } from '../api.js';
import { useApi, qs, fmtDate } from '../hooks.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Badge, Radios, Field, SecTitle, useUi } from '../ui.jsx';

const ymd = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = new Date();
const monthAgo = new Date(today.getTime() - 30 * 86400000);

export default function Laporan({ user, unread }) {
  const ui = useUi();
  const [f, setF] = useState({ from: ymd(monthAgo), to: ymd(today), kategori: '', periode: 'harian', status: '' });
  const [busy, setBusy] = useState('');
  const path = '/api/laporan' + qs(f);
  const { data, loading, error, reload } = useApi(path, [path]); // filter berubah -> data langsung berubah
  const set = (k) => (v) => setF({ ...f, [k]: v && v.target ? v.target.value : v });
  const max = data ? Math.max(1, ...data.series.map((s) => s.total)) : 1;
  const maxK = data ? Math.max(1, ...data.per_kategori.map((s) => s.total)) : 1;
  const ekspor = async (format) => {
    setBusy(format);
    try { await saveBlob(await fetchBlob('/api/laporan/export' + qs({ ...f, format })), `laporan-sidak.${format}`); ui.toast('Laporan siap'); }
    catch (e) { ui.toast(e.message, 'bad'); } finally { setBusy(''); }
  };
  const lbl = (s) => (f.periode === 'bulanan' ? s : fmtDate(s));
  return (
    <Page title="Laporan & Statistik" unread={unread}>
      <div className="card">
        <div className="split">
          <Field label="Dari tanggal"><input className="input" type="date" value={f.from} onChange={set('from')} /></Field>
          <Field label="Sampai tanggal"><input className="input" type="date" value={f.to} onChange={set('to')} /></Field>
        </div>
        <Field label="Kategori surat"><select className="input" value={f.kategori} onChange={set('kategori')}>
          <option value="">Semua kategori</option>{(data?.kategori_tersedia || []).map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Periode"><Radios name="periode" value={f.periode} onChange={set('periode')} options={[{ value: 'harian', label: 'Harian' }, { value: 'mingguan', label: 'Mingguan' }, { value: 'bulanan', label: 'Bulanan' }]} /></Field>
        <Field label="Status"><Radios name="status" value={f.status} onChange={set('status')} options={[{ value: '', label: 'Semua' }, { value: 'menunggu', label: 'Menunggu' }, { value: 'diproses', label: 'Diproses' }, { value: 'selesai', label: 'Selesai' }, { value: 'ditolak', label: 'Ditolak' }]} /></Field>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && (
        <>
          <SecTitle title="Ringkasan" hint={`${fmtDate(data.filter.from)} - ${fmtDate(data.filter.to)}`} />
          <div className="statGrid">
            {[['Total Surat', data.kpi.total, 'file'], ['Menunggu', data.kpi.menunggu, 'history'], ['Diproses', data.kpi.diproses, 'users'], ['Selesai', data.kpi.selesai, 'printer'], ['Ditolak', data.kpi.ditolak, 'x'], ['Penduduk', data.kpi.penduduk, 'users']].map(([l, n, i]) => (
              <div key={l} className="stat"><div className="ico"><Icon name={i} size={18} /></div><div className="num">{Number(n).toLocaleString('id-ID')}</div><div className="lbl">{l}</div></div>))}
          </div>

          <SecTitle title="Grafik pengajuan" hint={f.periode} />
          <div className="card">
            {data.series.length === 0 ? <Empty icon="chart" title="Tidak ada data" text="Ubah rentang tanggal atau filter" /> : (
              <><div className="bars">{data.series.map((s) => <div key={s.label} className="b" title={`${lbl(s.label)}: ${s.total}`} style={{ height: `${(s.total / max) * 100}%` }}><span>{s.total}</span></div>)}</div>
                <div className="barLbl"><span>{lbl(data.series[0].label)}</span><span>{lbl(data.series[data.series.length - 1].label)}</span></div></>)}
          </div>
          {data.per_kategori.length > 0 && <div className="card">{data.per_kategori.map((k) => (
            <div key={k.kategori} className="hbar"><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{k.kategori}</span><b>{k.total}</b></div><div className="tr"><i style={{ width: `${(k.total / maxK) * 100}%` }} /></div></div>))}</div>}

          <SecTitle title="Riwayat surat" hint={`${data.total_rows} data`} />
          <div className="card"><div className="scrollx"><table className="table">
            <thead><tr><th>Kode</th><th>Pemohon / Jenis</th><th>Status</th></tr></thead>
            <tbody>{data.rows.slice(0, 100).map((r) => (
              <tr key={r.id}><td className="mono">{r.kode_pengajuan}<div className="hint">{fmtDate(r.tanggal_pengajuan)}</div></td>
                <td><b>{r.nama_warga}</b><div className="hint">{r.nama_surat} · RT {r.no_rt}/{r.no_rw}</div></td><td><Badge status={r.status} /></td></tr>))}
              {data.rows.length === 0 && <tr><td colSpan="3" style={{ textAlign: 'center', color: '#94a3b8' }}>Tidak ada data</td></tr>}</tbody>
          </table></div></div>
          {user.role === 'admin' ? (
            <div className="btnRow">
              <button className="btn ghost" disabled={!!busy} onClick={() => ekspor('pdf')}><Icon name="download" size={18} /> {busy === 'pdf' ? 'Menyiapkan...' : 'Ekspor PDF'}</button>
              <button className="btn" disabled={!!busy} onClick={() => ekspor('xlsx')}><Icon name="download" size={18} /> {busy === 'xlsx' ? 'Menyiapkan...' : 'Ekspor Excel'}</button>
            </div>) : <div className="hint" style={{ textAlign: 'center', marginTop: 10 }}>Ekspor laporan hanya tersedia untuk Admin.</div>}
        </>)}
    </Page>
  );
}
