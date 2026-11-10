import React, { useState } from 'react';
import { api } from '../api.js';
import { useApi, fmtDate } from '../hooks.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Badge, Chips, Field, Sheet, useUi } from '../ui.jsx';

const JENIS = { kelahiran: 'Kelahiran', kematian: 'Kematian', pindah: 'Pindah keluar', datang: 'Pindah datang' };

export default function Mutasi({ user, unread }) {
  const ui = useUi();
  const [status, setStatus] = useState('');
  const { data, loading, error, reload } = useApi('/api/mutasi' + (status ? '?status=' + status : ''), [status]);
  const kk = useApi(user.role === 'warga' ? '/api/kk/saya' : null);
  const [baru, setBaru] = useState(null);

  const kirim = async (e) => {
    e.preventDefault();
    try { await api.post('/api/mutasi', baru); setBaru(null); ui.toast('Pengajuan mutasi terkirim ke RT'); reload(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  const aksi = async (m, path, a) => {
    let catatan = '';
    if (a === 'tolak') { catatan = await ui.prompt({ title: 'Tolak mutasi', label: 'Alasan penolakan', required: true, multiline: true, okText: 'Tolak', danger: true }); if (!catatan) return; }
    try { await api.put(`/api/mutasi/${m.id}/${path}`, { aksi: a, catatan }); ui.toast('Tersimpan'); reload(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };

  return (
    <Page title="Mutasi Penduduk" unread={unread}>
      {user.role === 'warga' && <button className="btn" style={{ marginBottom: 14 }} onClick={() => setBaru({ warga_id: '', jenis: 'kelahiran', tanggal_kejadian: '', keterangan: '' })}><Icon name="plus" size={18} /> Ajukan Mutasi</button>}
      <Chips value={status} onChange={setStatus} options={[{ value: '', label: 'Semua' }, { value: 'menunggu', label: 'Menunggu RT' }, { value: 'divalidasi_rt', label: 'Divalidasi RT' }, { value: 'selesai', label: 'Selesai' }, { value: 'ditolak', label: 'Ditolak' }]} />
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0 ? <div className="card"><Empty icon="swap" title="Belum ada data mutasi" /></div>
        : data && data.map((m) => (
          <div key={m.id} className="item">
            <div className="top"><span className="t">{JENIS[m.jenis]} · {m.nama_warga}</span><Badge status={m.status} /></div>
            <div className="s">{m.keterangan || '-'}</div>
            <div className="meta"><span>RT {m.no_rt}/RW {m.no_rw}</span><span>{fmtDate(m.tanggal_kejadian || m.created_at)}</span></div>
            {m.catatan && m.status === 'ditolak' && <div className="err" style={{ marginTop: 8, marginBottom: 0 }}>{m.catatan}</div>}
            {user.role === 'rt' && m.status === 'menunggu' && (
              <div className="btnRow"><button className="btn danger sm" onClick={() => aksi(m, 'validasi', 'tolak')}>Tolak</button><button className="btn green sm" onClick={() => aksi(m, 'validasi', 'setuju')}>Validasi</button></div>)}
            {user.role === 'admin' && m.status === 'divalidasi_rt' && (
              <div className="btnRow"><button className="btn danger sm" onClick={() => aksi(m, 'selesai', 'tolak')}>Tolak</button><button className="btn green sm" onClick={() => aksi(m, 'selesai', 'setuju')}>Rekap / Selesai</button></div>)}
          </div>))}
      {baru && kk.data && (
        <Sheet title="Ajukan mutasi" onClose={() => setBaru(null)}>
          <form onSubmit={kirim}>
            <Field label="Anggota keluarga"><select className="input" value={baru.warga_id} onChange={(e) => setBaru({ ...baru, warga_id: e.target.value })} required>
              <option value="">Pilih anggota</option>{kk.data.anggota.map((a) => <option key={a.id} value={a.id}>{a.nama}</option>)}</select></Field>
            <Field label="Jenis mutasi"><select className="input" value={baru.jenis} onChange={(e) => setBaru({ ...baru, jenis: e.target.value })}>
              {Object.entries(JENIS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="Tanggal kejadian"><input className="input" type="date" value={baru.tanggal_kejadian} onChange={(e) => setBaru({ ...baru, tanggal_kejadian: e.target.value })} /></Field>
            <Field label="Keterangan"><textarea className="input" value={baru.keterangan} onChange={(e) => setBaru({ ...baru, keterangan: e.target.value })} /></Field>
            <div className="btnRow"><button type="button" className="btn ghost" onClick={() => setBaru(null)}>Batal</button><button className="btn">Kirim</button></div>
          </form>
        </Sheet>)}
    </Page>
  );
}
