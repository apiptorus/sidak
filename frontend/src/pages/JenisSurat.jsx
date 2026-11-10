import React, { useState } from 'react';
import { api } from '../api.js';
import { useApi } from '../hooks.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Field, Sheet, useUi } from '../ui.jsx';

export default function JenisSurat({ unread }) {
  const ui = useUi();
  const { data, loading, error, reload } = useApi('/api/jenis-surat');
  const [form, setForm] = useState(null);
  const simpan = async (e) => {
    e.preventDefault();
    try { if (form.id) await api.put('/api/jenis-surat/' + form.id, form); else await api.post('/api/jenis-surat', form); setForm(null); ui.toast('Jenis surat disimpan'); reload(); }
    catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  const hapus = async (j) => {
    if (await ui.confirm({ title: 'Hapus jenis surat?', text: j.nama_surat, danger: true, okText: 'Hapus' }))
      try { await api.del('/api/jenis-surat/' + j.id); ui.toast('Dihapus'); reload(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  return (
    <Page title="Master Jenis Surat" unread={unread}>
      <button className="btn" style={{ marginBottom: 14 }} onClick={() => setForm({ kode_surat: '', nama_surat: '', kategori: '', syarat_dokumen: '' })}><Icon name="plus" size={18} /> Tambah Jenis Surat</button>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0 ? <div className="card"><Empty icon="tag" title="Belum ada jenis surat" /></div>
        : data && data.map((j) => (
          <div key={j.id} className="item">
            <div className="top"><span className="t">{j.nama_surat}</span><span className="badge gray">{j.kode_surat}</span></div>
            <div className="s">{j.kategori}{j.syarat_dokumen ? ' · ' + j.syarat_dokumen : ''}</div>
            <div className="btnRow">
              <button className="btn ghost sm" onClick={() => setForm({ ...j, syarat_dokumen: j.syarat_dokumen || '' })}><Icon name="edit" size={15} /> Ubah</button>
              <button className="btn danger sm" onClick={() => hapus(j)}><Icon name="trash" size={15} /> Hapus</button>
            </div>
          </div>))}
      {form && (
        <Sheet title={form.id ? 'Ubah jenis surat' : 'Tambah jenis surat'} onClose={() => setForm(null)}>
          <form onSubmit={simpan}>
            <Field label="Kode surat (unik)"><input className="input" value={form.kode_surat} onChange={(e) => setForm({ ...form, kode_surat: e.target.value })} autoCapitalize="characters" required /></Field>
            <Field label="Nama surat"><input className="input" value={form.nama_surat} onChange={(e) => setForm({ ...form, nama_surat: e.target.value })} required /></Field>
            <Field label="Kategori"><input className="input" value={form.kategori} onChange={(e) => setForm({ ...form, kategori: e.target.value })} required /></Field>
            <Field label="Syarat dokumen"><textarea className="input" value={form.syarat_dokumen} onChange={(e) => setForm({ ...form, syarat_dokumen: e.target.value })} /></Field>
            <div className="btnRow"><button type="button" className="btn ghost" onClick={() => setForm(null)}>Batal</button><button className="btn">Simpan</button></div>
          </form>
        </Sheet>)}
    </Page>
  );
}
