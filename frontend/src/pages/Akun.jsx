import React, { useState } from 'react';
import { api } from '../api.js';
import { useApi, useDebounced, qs } from '../hooks.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Badge, Chips, SearchBox, Field, Sheet, useUi } from '../ui.jsx';

const ROLE = { admin: 'Admin', operator: 'Operator', rt: 'RT', rw: 'RW', warga: 'Warga' };

// Admin memilih warga terdaftar -> ditetapkan sebagai Ketua RT / Ketua RW (wilayah diambil dari data KK warga)
function JadikanRtRw({ onClose, onDone }) {
  const ui = useUi();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const cari = dq.trim().length >= 2;
  const { data, loading, error } = useApi(cari ? '/api/penduduk' + qs({ q: dq.trim() }) : null, [cari, dq]);
  const [w, setW] = useState(null);
  const [f, setF] = useState({ role: 'rt', username: '', password: '' });
  const pilih = (x) => { setW(x); setF({ role: 'rt', username: `rt${x.no_rt}rw${x.no_rw}`, password: '' }); };
  const ganti = (role) => setF({ ...f, role, username: role === 'rt' ? `rt${w.no_rt}rw${w.no_rw}` : `rw${w.no_rw}` });
  const simpan = async (e) => {
    e.preventDefault();
    try { await api.post('/api/users/dari-warga', { warga_id: w.id, ...f }); ui.toast(`${w.nama} ditetapkan sebagai ${f.role.toUpperCase()}`); onDone(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  return (
    <Sheet title="Jadikan warga RT / RW" onClose={onClose}>
      {!w ? (
        <>
          <SearchBox value={q} onChange={setQ} placeholder="Cari nama, NIK, atau No. KK (min. 2 huruf)" />
          <ErrorBox error={error} />
          {!cari ? <div className="hint">Ketik nama atau NIK warga yang sudah terdaftar.</div>
            : loading && !data ? <Loading />
            : data && data.length === 0 ? <Empty icon="users" title="Warga tidak ditemukan" />
            : data && data.slice(0, 20).map((x) => (
              <button key={x.id} type="button" className="item" onClick={() => pilih(x)}>
                <div className="top"><span className="t">{x.nama}</span></div>
                <div className="s"><span className="mono">{x.nik}</span> · RT {x.no_rt}/RW {x.no_rw}</div>
              </button>))}
        </>
      ) : (
        <form onSubmit={simpan}>
          <div className="card" style={{ marginBottom: 12 }}>
            <b>{w.nama}</b>
            <div className="hint" style={{ margin: 0 }}><span className="mono">{w.nik}</span> · RT {w.no_rt}/RW {w.no_rw}</div>
            <button type="button" className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setW(null)}>Pilih warga lain</button>
          </div>
          <Field label="Jabatan"><select className="input" value={f.role} onChange={(e) => ganti(e.target.value)}>
            <option value="rt">Ketua RT {w.no_rt} / RW {w.no_rw}</option><option value="rw">Ketua RW {w.no_rw}</option></select></Field>
          <Field label="Username"><input className="input" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} autoCapitalize="none" required /></Field>
          <Field label="Password"><input className="input" type="text" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} minLength={6} required /></Field>
          <div className="hint" style={{ marginBottom: 12 }}>Data warga dan akun keluarganya tidak berubah. Warga ini mendapat akun petugas tambahan dengan username di atas. Untuk mencabut jabatan, nonaktifkan akun petugasnya.</div>
          <div className="btnRow"><button type="button" className="btn ghost" onClick={onClose}>Batal</button><button className="btn">Tetapkan</button></div>
        </form>)}
    </Sheet>
  );
}

export default function Akun({ user, unread }) {
  const ui = useUi();
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const { data, loading, error, reload } = useApi('/api/users' + qs({ role, q: dq }), [role, dq]);
  const [form, setForm] = useState(null);
  const [promosi, setPromosi] = useState(false);

  const simpan = async (e) => {
    e.preventDefault();
    try { if (form.id) await api.put(`/api/users/${form.id}`, form); else await api.post('/api/users', form); setForm(null); ui.toast(form.id ? 'Akun diperbarui' : 'Akun dibuat'); reload(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  const toggle = async (u) => {
    try { await api.put(`/api/users/${u.id}/status`, { status_akun: u.status_akun === 'aktif' ? 'nonaktif' : 'aktif' }); ui.toast('Status diubah'); reload(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  const reset = async (u) => {
    const pw = await ui.prompt({ title: 'Reset password', text: u.nama_lengkap, label: 'Password baru (min. 6 karakter)', minLength: 6, required: true, okText: 'Reset' });
    if (pw) try { await api.post(`/api/users/${u.id}/reset-password`, { password: pw }); ui.toast('Password direset'); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  return (
    <Page title="Manajemen Akun" unread={unread}>
      {user.role === 'admin' && <button className="btn" style={{ marginBottom: 14 }} onClick={() => setForm({ username: '', password: '', nama_lengkap: '', role: 'rt', no_rt_binaan: '', no_rw_binaan: '', no_wa: '' })}><Icon name="plus" size={18} /> Tambah Akun Petugas</button>}
      {user.role === 'admin' && <button className="btn ghost" style={{ marginBottom: 14 }} onClick={() => setPromosi(true)}><Icon name="users" size={18} /> Jadikan Warga RT / RW</button>}
      <SearchBox value={q} onChange={setQ} placeholder="Cari username atau nama" />
      <Chips value={role} onChange={setRole} options={[{ value: '', label: 'Semua' }, ...Object.entries(ROLE).map(([value, label]) => ({ value, label }))]} />
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0 ? <div className="card"><Empty icon="users" title="Tidak ada akun" /></div>
        : data && data.map((u) => (
          <div key={u.id} className="item">
            <div className="top"><span className="t">{u.nama_lengkap}</span><Badge status={u.status_akun} /></div>
            <div className="s"><span className="mono">{u.username}</span> · {ROLE[u.role]}{u.no_rt_binaan ? ` · RT ${u.no_rt_binaan}` : ''}{u.no_rw_binaan ? ` / RW ${u.no_rw_binaan}` : ''}{u.warga_id ? ' · dari data warga' : ''}</div>
            <div className="btnRow">
              {user.role === 'admin' && u.role !== 'warga' && <button className="btn ghost sm" onClick={() => setForm({ id: u.id, username: u.username, nama_lengkap: u.nama_lengkap, role: u.role, no_rt_binaan: u.no_rt_binaan || '', no_rw_binaan: u.no_rw_binaan || '', no_wa: u.no_wa ? '0' + u.no_wa.replace(/^62/, '') : '' })}><Icon name="edit" size={15} /> Ubah</button>}
              {u.role !== 'warga' && (user.role === 'admin' || ['rt', 'rw'].includes(u.role)) && <button className="btn ghost sm" onClick={() => reset(u)}><Icon name="key" size={15} /> Reset password</button>}
              {user.role === 'admin' && u.id !== user.id && <button className={'btn sm ' + (u.status_akun === 'aktif' ? 'danger' : 'green')} onClick={() => toggle(u)}>{u.status_akun === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</button>}
            </div>
          </div>))}
      {promosi && <JadikanRtRw onClose={() => setPromosi(false)} onDone={() => { setPromosi(false); reload(); }} />}
      {form && (
        <Sheet title={form.id ? 'Ubah akun' : 'Tambah akun petugas'} onClose={() => setForm(null)}>
          <form onSubmit={simpan}>
            <Field label="Nama lengkap"><input className="input" value={form.nama_lengkap} onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })} required /></Field>
            <Field label="Username"><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoCapitalize="none" required /></Field>
            {!form.id && <Field label="Password"><input className="input" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={6} required /></Field>}
            <Field label="Role"><select className="input" value={form.role} disabled={!!form.id && !(['rt', 'rw'].includes(form.role))} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="rt">RT</option><option value="rw">RW</option>{(!form.id || !(['rt', 'rw'].includes(form.role))) && <><option value="operator">Operator</option><option value="admin">Admin</option></>}</select></Field>
            <Field label="Nomor WhatsApp" hint="Dipakai warga untuk menghubungi petugas (boleh dikosongkan)"><input className="input" inputMode="tel" placeholder="081234567890" value={form.no_wa || ''} onChange={(e) => setForm({ ...form, no_wa: e.target.value })} /></Field>
            {['rt', 'rw'].includes(form.role) && (
              <div className="split">
                {form.role === 'rt' && <Field label="No. RT"><input className="input" inputMode="numeric" value={form.no_rt_binaan} onChange={(e) => setForm({ ...form, no_rt_binaan: e.target.value })} required /></Field>}
                <Field label="No. RW"><input className="input" inputMode="numeric" value={form.no_rw_binaan} onChange={(e) => setForm({ ...form, no_rw_binaan: e.target.value })} required /></Field>
              </div>)}
            <div className="hint" style={{ marginBottom: 12 }}>{form.id ? 'Password diubah lewat tombol Reset password.' : 'Akun warga dibuat oleh RT lewat pendaftaran KK.'}</div>
            <div className="btnRow"><button type="button" className="btn ghost" onClick={() => setForm(null)}>Batal</button><button className="btn">Simpan</button></div>
          </form>
        </Sheet>)}
    </Page>
  );
}
