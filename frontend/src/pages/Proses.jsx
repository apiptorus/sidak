import React, { useState } from 'react';
import { api, fetchBlob, openBlob } from '../api.js';
import { useApi, fmtDate } from '../hooks.js';
import { go } from '../router.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Badge, Field, SecTitle, useUi } from '../ui.jsx';

// FR-TRX-01: cari surat dengan kode -> data warga tampil otomatis -> input jumlah -> cetak
export default function Proses({ unread }) {
  const ui = useUi();
  const [kode, setKode] = useState('');
  const [found, setFound] = useState(null);
  const [jumlah, setJumlah] = useState(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const queue = useApi('/api/pengajuan?status=disetujui_rw');

  const cari = async (e, kodeArg) => {
    e && e.preventDefault(); setErr(''); setFound(null);
    const k = (kodeArg || kode).trim();
    if (!k) return;
    try { setFound(await api.get('/api/pengajuan/kode/' + encodeURIComponent(k))); setJumlah(1); }
    catch (ex) { setErr(ex.message); }
  };
  const cetak = async () => {
    setBusy(true);
    try {
      await api.post(`/api/pengajuan/${found.id}/cetak`, { jumlah: Number(jumlah) });
      const blob = await fetchBlob(`/api/pengajuan/${found.id}/pdf`);
      openBlob(blob, found.kode_pengajuan.replace(/\//g, '-') + '.pdf');
      ui.toast('Surat dicetak. Beri tahu warga lewat tombol WhatsApp di halaman detail surat.');
      setFound(null); setKode(''); queue.reload();
    } catch (ex) { ui.toast(ex.message, 'bad'); } finally { setBusy(false); }
  };

  return (
    <Page title="Proses Surat" unread={unread} noBack>
      <form className="card" onSubmit={cari}>
        <Field label="Kode surat" hint="Contoh: SRT/261021/001">
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" value={kode} onChange={(e) => setKode(e.target.value)} placeholder="Ketik kode surat" autoCapitalize="characters" />
            <button className="btn sm" style={{ minWidth: 52 }} aria-label="Cari"><Icon name="search" size={18} /></button>
          </div>
        </Field>
        {err && <div className="err" style={{ marginBottom: 0 }}>{err}</div>}
      </form>

      {found && (
        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <div><b>{found.nama_surat}</b><div className="mono hint">{found.kode_pengajuan}</div></div><Badge status={found.status} />
          </div>
          <hr className="sep" />
          <dl className="kv">
            <dt>Nama</dt><dd>{found.nama_warga}</dd><dt>NIK</dt><dd className="mono">{found.nik}</dd>
            <dt>No. KK</dt><dd className="mono">{found.no_kk}</dd><dt>Alamat</dt><dd>{found.alamat_warga}, RT {found.no_rt}/RW {found.no_rw}</dd>
            <dt>Keperluan</dt><dd>{found.keperluan || '-'}</dd>
          </dl>
          {found.status === 'disetujui_rw' ? (
            <>
              <hr className="sep" />
              <Field label="Jumlah lembar (quantity)"><input className="input" type="number" min="1" max="50" value={jumlah} onChange={(e) => setJumlah(e.target.value)} /></Field>
              <button className="btn" disabled={busy} onClick={cetak}><Icon name="printer" size={18} /> {busy ? 'Memproses...' : 'Cetak Surat'}</button>
            </>
          ) : (
            <div className="hint" style={{ marginTop: 12 }}>
              {found.status === 'dicetak' ? 'Surat ini sudah dicetak.' : 'Surat belum disetujui RW, belum bisa dicetak.'}
              <button className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => go('/surat/' + found.id)}>Lihat detail</button>
            </div>)}
        </div>)}

      <SecTitle title="Menunggu dicetak" hint="Sudah disetujui RW" />
      <ErrorBox error={queue.error} onRetry={queue.reload} />
      {queue.loading && !queue.data ? <Loading /> : queue.data && queue.data.length === 0
        ? <div className="card"><Empty icon="printer" title="Tidak ada antrean" text="Surat yang disetujui RW akan muncul di sini" /></div>
        : queue.data && queue.data.map((p) => (
          <button key={p.id} className="item" onClick={() => { setKode(p.kode_pengajuan); cari(null, p.kode_pengajuan); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <div className="top"><span className="t">{p.nama_surat}</span><span className="badge amber">Siap cetak</span></div>
            <div className="s">{p.nama_warga} · RT {p.no_rt}/RW {p.no_rw}</div>
            <div className="meta"><span className="mono">{p.kode_pengajuan}</span><span>{fmtDate(p.tanggal_pengajuan)}</span></div>
          </button>))}
    </Page>
  );
}
