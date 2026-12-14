import React, { useState } from 'react';
import { api } from '../api.js';
import { useApi, fmtDateTime } from '../hooks.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Badge, Chips, Field, Sheet, AuthImage, useUi } from '../ui.jsx';

export default function Pengaduan({ user, unread }) {
  const ui = useUi();
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useApi('/api/pengaduan' + (status ? '?status=' + status : ''), [status]);
  const [open, setOpen] = useState(null);
  const [baru, setBaru] = useState(null);
  const [resp, setResp] = useState({ status: 'diproses', tanggapan: '' });
  const [busy, setBusy] = useState(false);
  const canRespond = ['rt', 'admin'].includes(user.role);

  const kirim = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const fd = new FormData(); fd.append('judul', baru.judul); fd.append('isi', baru.isi); if (baru.foto) fd.append('foto', baru.foto);
      await api.upload('/api/pengaduan', fd); setBaru(null); ui.toast('Pengaduan terkirim ke RT'); reload();
    } catch (ex) { ui.toast(ex.message, 'bad'); } finally { setBusy(false); }
  };
  const tanggapi = async (g) => {
    try { await api.put('/api/pengaduan/' + g.id, resp); ui.toast('Tanggapan tersimpan'); setOpen(null); reload(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };

  return (
    <Page title="Pengaduan" unread={unread} noBack={user.role === 'warga'}>
      {user.role === 'warga' && <button className="btn" style={{ marginBottom: 14 }} onClick={() => setBaru({ judul: '', isi: '', foto: null })}><Icon name="plus" size={18} /> Buat Pengaduan</button>}
      <Chips value={status} onChange={setStatus} options={[{ value: '', label: 'Semua' }, { value: 'menunggu', label: 'Menunggu' }, { value: 'diproses', label: 'Diproses' }, { value: 'selesai', label: 'Selesai' }]} />
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0
        ? <div className="card"><Empty icon="message" title="Belum ada pengaduan" /></div>
        : data && data.map((g) => (
          <div key={g.id} className="item">
            <button style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer' }} onClick={() => { setOpen(open === g.id ? null : g.id); setResp({ status: g.status === 'menunggu' ? 'diproses' : g.status, tanggapan: g.tanggapan || '' }); }}>
              <div className="top"><span className="t">{g.judul}</span><Badge status={g.status} /></div>
              <div className="s">{g.kepala_keluarga} · RT {g.no_rt}/RW {g.no_rw}</div>
              <div className="meta"><span>{fmtDateTime(g.created_at)}</span></div>
            </button>
            {open === g.id && (
              <div style={{ marginTop: 10 }}>
                <hr className="sep" />
                <p style={{ margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>{g.isi}</p>
                {g.foto_path && <div className="thumb" style={{ marginBottom: 10 }}><AuthImage path={`/api/pengaduan/${g.id}/foto`} alt="Foto pengaduan" /></div>}
                {g.tanggapan && <div className="card" style={{ background: '#f1f8ff', boxShadow: 'none' }}><small className="hint">Tanggapan{g.ditanggapi_oleh ? ' - ' + g.ditanggapi_oleh : ''}</small><div>{g.tanggapan}</div></div>}
                {canRespond && (
                  <div style={{ marginTop: 10 }}>
                    <Field label="Status"><select className="input" value={resp.status} onChange={(e) => setResp({ ...resp, status: e.target.value })}>
                      <option value="menunggu">Menunggu</option><option value="diproses">Diproses</option><option value="selesai">Selesai</option></select></Field>
                    <Field label="Tanggapan"><textarea className="input" value={resp.tanggapan} onChange={(e) => setResp({ ...resp, tanggapan: e.target.value })} /></Field>
                    <button className="btn" onClick={() => tanggapi(g)}>Simpan tanggapan</button>
                  </div>)}
              </div>)}
          </div>))}
      {baru && (
        <Sheet title="Buat pengaduan" onClose={() => setBaru(null)}>
          <form onSubmit={kirim}>
            <Field label="Judul"><input className="input" value={baru.judul} onChange={(e) => setBaru({ ...baru, judul: e.target.value })} required /></Field>
            <Field label="Isi pengaduan"><textarea className="input" value={baru.isi} onChange={(e) => setBaru({ ...baru, isi: e.target.value })} required /></Field>
            <Field label="Foto (opsional)">
              <label className="btn ghost" style={{ justifyContent: 'flex-start', cursor: 'pointer' }}><Icon name="camera" size={18} /> {baru.foto ? baru.foto.name : 'Ambil / pilih foto'}
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={(e) => setBaru({ ...baru, foto: e.target.files[0] || null })} /></label>
            </Field>
            <div className="btnRow"><button type="button" className="btn ghost" onClick={() => setBaru(null)}>Batal</button><button className="btn" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim'}</button></div>
          </form>
        </Sheet>)}
    </Page>
  );
}
