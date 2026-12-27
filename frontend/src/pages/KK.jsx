import React, { useState } from 'react';
import { api } from '../api.js';
import { useApi, useDebounced, qs, fmtDate, tampilWa } from '../hooks.js';
import { go } from '../router.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Badge, Chips, SearchBox, SecTitle, Field, Sheet, useUi } from '../ui.jsx';

const HUB = ['Kepala Keluarga', 'Istri', 'Suami', 'Anak', 'Orang Tua', 'Famili Lain'];

export function KKList({ user, query, unread }) {
  const ui = useUi();
  const [status, setStatus] = useState(query.status || '');
  const [rt, setRt] = useState(query.rt || '');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const showRt = ['rw', 'admin', 'operator'].includes(user.role);
  const rts = useApi(showRt ? '/api/rt' : null);
  const { data, loading, error, reload } = useApi('/api/kk' + qs({ q: dq, status, rt }), [dq, status, rt]);
  const canEdit = user.role === 'admin';
  const aktifkan = async (k, e) => {
    e.stopPropagation();
    try { await api.put(`/api/kk/${k.id}/status`, { status_aktivasi: 'aktif' }); ui.toast('KK diaktifkan, warga bisa login'); reload(); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  return (
    <Page title={status === 'menunggu' ? 'Aktivasi KK' : 'Data KK'} unread={unread} noBack>
      <SearchBox value={q} onChange={setQ} placeholder="Cari No. KK atau kepala keluarga" />
      <Chips value={status} onChange={setStatus} options={[{ value: '', label: 'Semua' }, { value: 'aktif', label: 'Aktif' }, { value: 'menunggu', label: 'Menunggu aktivasi' }, { value: 'nonaktif', label: 'Nonaktif' }]} />
      {showRt && rts.data && rts.data.length > 0 && (
        <Field><select className="input" value={rt} onChange={(e) => setRt(e.target.value)}>
          <option value="">Semua RT</option>{rts.data.map((r) => <option key={r.id} value={r.no_rt}>RT {r.no_rt} / RW {r.no_rw}</option>)}
        </select></Field>)}
      {canEdit && <button className="btn" style={{ marginBottom: 14 }} onClick={() => go('/kk/baru')}><Icon name="plus" size={18} /> Daftarkan KK Baru</button>}
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0
        ? <div className="card"><Empty icon="kk" title="Belum ada KK" text="Data KK tidak ditemukan" /></div>
        : data && data.map((k) => (
          <button key={k.id} className="item" onClick={() => go('/kk/' + k.id)}>
            <div className="top"><span className="t">{k.kepala_keluarga}</span><Badge status={k.status_aktivasi} /></div>
            <div className="s mono">{k.no_kk}</div>
            <div className="meta"><span>{k.daftar_mandiri && k.status_aktivasi === 'menunggu' ? 'Daftar mandiri · ' : ''}{k.jumlah_anggota} anggota · RT {k.no_rt}/RW {k.no_rw}</span>
              {canEdit && !k.daftar_mandiri && k.status_aktivasi === 'menunggu' && <span className="badge blue" role="button" onClick={(e) => aktifkan(k, e)}>Aktifkan</span>}</div>
          </button>))}
    </Page>
  );
}

export function KKDetail({ user, params, unread }) {
  const ui = useUi();
  const { data: k, loading, error, reload } = useApi('/api/kk/' + params.id);
  const [form, setForm] = useState(null); // form anggota
  const [kode, setKode] = useState(null);
  const canEdit = user.role === 'admin';
  const act = async (fn, msg) => { try { await fn(); if (msg) ui.toast(msg); reload(); } catch (e) { ui.toast(e.message, 'bad'); } };

  if (loading && !k) return <Page title="Data KK" unread={unread}><Loading /></Page>;
  if (!k) return <Page title="Data KK" unread={unread}><ErrorBox error={error || 'Tidak ditemukan'} /></Page>;

  const menunggu = !!k.daftar_mandiri && k.status_aktivasi === 'menunggu';
  const sahkan = async (aksi) => {
    const tolak = aksi === 'tolak';
    if (!(await ui.confirm({ title: tolak ? 'Tolak pendaftaran?' : 'Sahkan pendaftaran?', text: tolak ? 'Data pendaftaran akan dihapus.' : 'Pastikan data sesuai dengan KK asli.', danger: tolak, okText: tolak ? 'Tolak' : 'Sahkan' }))) return;
    try {
      await api.post(`/api/kk/${k.id}/pengesahan`, { aksi });
      ui.toast(tolak ? 'Pendaftaran ditolak' : 'Pendaftaran disahkan');
      if (tolak) go('/kk', true); else reload();
    } catch (e) { ui.toast(e.message, 'bad'); }
  };
  const buatKode = async () => {
    if (!(await ui.confirm({ title: 'Buat kode aktivasi baru?', text: 'Password lama tidak bisa dipakai lagi.', okText: 'Buat kode' }))) return;
    act(async () => setKode((await api.post(`/api/kk/${k.id}/kode-aktivasi`)).kode_aktivasi));
  };

  const ubahAlamat = async () => {
    const a = await ui.prompt({ title: 'Ubah alamat', label: 'Alamat', initial: k.alamat, required: true });
    if (a) act(() => api.put('/api/kk/' + k.id, { alamat: a }), 'Alamat diperbarui');
  };
  const ubahWa = async () => {
    const a = await ui.prompt({ title: 'Nomor WhatsApp keluarga', label: 'Nomor WhatsApp (contoh 081234567890)', initial: k.no_wa ? '0' + k.no_wa.replace(/^62/, '') : '' });
    if (a !== null && a !== undefined) act(() => api.put('/api/kk/' + k.id, { no_wa: a }), 'Nomor WhatsApp disimpan');
  };
  const hapusKk = async () => {
    if (await ui.confirm({ title: 'Hapus KK?', text: 'Semua anggota dan akun keluarga ini akan dihapus.', danger: true, okText: 'Hapus' }))
      act(async () => { await api.del('/api/kk/' + k.id); ui.toast('KK dihapus'); go('/kk', true); });
  };
  const hapusAnggota = async (a) => {
    if (await ui.confirm({ title: 'Hapus anggota?', text: a.nama, danger: true, okText: 'Hapus' })) act(() => api.del('/api/penduduk/' + a.id), 'Anggota dihapus');
  };
  const simpanAnggota = async (e) => {
    e.preventDefault();
    try {
      const body = { ...form, kk_id: k.id };
      if (form.id) await api.put('/api/penduduk/' + form.id, body); else await api.post('/api/penduduk', body);
      setForm(null); ui.toast('Data anggota disimpan'); reload();
    } catch (ex) { ui.toast(ex.message, 'bad'); }
  };

  return (
    <Page title="Data Keluarga" unread={unread}>
      {kode && <KodeAktivasi kode={kode} noKk={k.no_kk} />}
      {menunggu && ['rt', 'rw', 'admin'].includes(user.role) && (
        <div className="card" style={{ marginBottom: 14 }}>
          <b>Pendaftaran mandiri menunggu pengesahan</b>
          <div className="btnRow" style={{ marginTop: 10 }}>
            <button className="btn ghost" onClick={() => sahkan('tolak')}>Tolak</button>
            <button className="btn green" onClick={() => sahkan('setuju')}>Sahkan</button>
          </div>
        </div>)}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <div><div style={{ fontWeight: 800, fontSize: 16 }}>{k.kepala_keluarga}</div><div className="mono hint">{k.no_kk}</div></div>
          <Badge status={k.status_aktivasi} />
        </div>
        <hr className="sep" />
        <dl className="kv">
          <dt>Alamat</dt><dd>{k.alamat}</dd><dt>Wilayah</dt><dd>RT {k.no_rt} / RW {k.no_rw}</dd><dt>No. WhatsApp</dt><dd>{tampilWa(k.no_wa)}</dd>
          {k.akun && <><dt>Akun login</dt><dd><span className="mono">{k.akun.username}</span> · <Badge status={k.akun.status_akun} /></dd></>}
          <dt>Terdaftar</dt><dd>{fmtDate(k.created_at)}</dd>
        </dl>
        {(canEdit || user.role === 'operator') && (
          <div className="btnRow" style={{ flexWrap: 'wrap' }}>
            {canEdit && !menunggu && (k.status_aktivasi === 'aktif'
              ? <button className="btn ghost sm" onClick={() => act(() => api.put(`/api/kk/${k.id}/status`, { status_aktivasi: 'nonaktif' }), 'KK dinonaktifkan')}>Nonaktifkan</button>
              : <button className="btn green sm" onClick={() => act(() => api.put(`/api/kk/${k.id}/status`, { status_aktivasi: 'aktif' }), 'KK diaktifkan')}><Icon name="check" size={15} /> Aktifkan KK</button>)}
            {canEdit && !menunggu && <button className="btn ghost sm" onClick={buatKode}>Kode aktivasi</button>}
            {canEdit && <button className="btn ghost sm" onClick={ubahAlamat}><Icon name="edit" size={15} /> Alamat</button>}
            {canEdit && <button className="btn ghost sm" onClick={ubahWa}><Icon name="edit" size={15} /> No. WA</button>}
            {user.role === 'admin' && <button className="btn danger sm" onClick={hapusKk}><Icon name="trash" size={15} /> Hapus</button>}
          </div>)}
      </div>

      <SecTitle title={`Anggota keluarga (${k.anggota.length})`} right={canEdit ? '+ Tambah' : null} onRight={() => setForm({ nik: '', nama: '', hubungan_keluarga: 'Anak', tempat_lahir: '', tanggal_lahir: '' })} />
      <div className="card" style={{ padding: '4px 16px' }}>
        {k.anggota.map((a) => (
          <div key={a.id} className="anggota">
            <div className="grow"><b>{a.nama}</b><div className="hint mono" style={{ margin: 0 }}>NIK {a.nik}</div>
              <div className="hint" style={{ margin: 0 }}>{a.hubungan_keluarga} · {a.tempat_lahir || '-'}, {fmtDate(a.tanggal_lahir)}</div></div>
            {canEdit && <>
              <button className="iconBtn" style={{ background: '#eef4fc', color: '#1e88e5' }} aria-label="Ubah" onClick={() => setForm({ ...a, tanggal_lahir: (a.tanggal_lahir || '').slice(0, 10), tempat_lahir: a.tempat_lahir || '' })}><Icon name="edit" size={16} /></button>
              {!a.user_id && <button className="iconBtn" style={{ background: '#fdeaea', color: '#dc2626' }} aria-label="Hapus" onClick={() => hapusAnggota(a)}><Icon name="trash" size={16} /></button>}
            </>}
          </div>))}
      </div>

      {form && (
        <Sheet title={form.id ? 'Ubah anggota' : 'Tambah anggota'} onClose={() => setForm(null)}>
          <form onSubmit={simpanAnggota}>
            <Field label="NIK (16 digit)"><input className="input" inputMode="numeric" maxLength={16} value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })} required /></Field>
            <Field label="Nama lengkap"><input className="input" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} required /></Field>
            <Field label="Hubungan keluarga"><select className="input" value={form.hubungan_keluarga} onChange={(e) => setForm({ ...form, hubungan_keluarga: e.target.value })}>{HUB.map((h) => <option key={h}>{h}</option>)}</select></Field>
            <div className="split">
              <Field label="Tempat lahir"><input className="input" value={form.tempat_lahir} onChange={(e) => setForm({ ...form, tempat_lahir: e.target.value })} /></Field>
              <Field label="Tanggal lahir"><input className="input" type="date" value={form.tanggal_lahir} onChange={(e) => setForm({ ...form, tanggal_lahir: e.target.value })} /></Field>
            </div>
            <div className="btnRow"><button type="button" className="btn ghost" onClick={() => setForm(null)}>Batal</button><button className="btn">Simpan</button></div>
          </form>
        </Sheet>)}
    </Page>
  );
}

const KodeAktivasi = ({ kode, noKk }) => (
  <div className="card" style={{ textAlign: 'center', marginBottom: 14 }}>
    <div className="hint">Kode aktivasi untuk KK <span className="mono">{noKk}</span></div>
    <div className="mono" style={{ fontSize: 30, fontWeight: 800, letterSpacing: 4, margin: '10px 0' }}>{kode}</div>
    <div className="hint">Catat dan berikan ke warga. Kode hanya ditampilkan sekali. Warga membuka Masuk sebagai Warga → Aktivasi akun.</div>
  </div>
);

const kosong = (hub) => ({ nik: '', nama: '', hubungan_keluarga: hub, tempat_lahir: '', tanggal_lahir: '' });

// Pendaftaran KK + anggota + akun warga oleh Admin
export function KKBaru({ user, unread }) {
  const ui = useUi();
  const [f, setF] = useState({ no_kk: '', alamat: '', no_wa: '', no_rt: '', no_rw: '', aktif: true });
  const [anggota, setAnggota] = useState([kosong('Kepala Keluarga')]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const setA = (i, k, v) => setAnggota(anggota.map((a, j) => (j === i ? { ...a, [k]: v } : a)));

  const [hasil, setHasil] = useState(null);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const r = await api.post('/api/kk', { ...f, anggota });
      setHasil(r); window.scrollTo(0, 0);
    } catch (ex) { setErr(ex.message); window.scrollTo({ top: 0, behavior: 'smooth' }); } finally { setBusy(false); }
  };
  if (hasil) return (
    <Page title="KK terdaftar" unread={unread}>
      <KodeAktivasi kode={hasil.kode_aktivasi} noKk={hasil.username} />
      <button className="btn" onClick={() => go('/kk/' + hasil.id, true)}>Buka data KK</button>
    </Page>
  );
  return (
    <Page title="Daftarkan KK & Akun" unread={unread}>
      <form onSubmit={submit}>
        {err && <div className="err" role="alert">{err}</div>}
        <div className="card">
          <Field label="Nomor KK (16 digit)" hint="Nomor KK dipakai warga untuk login"><input className="input" inputMode="numeric" maxLength={16} value={f.no_kk} onChange={(e) => setF({ ...f, no_kk: e.target.value })} required /></Field>
          <Field label="Alamat"><input className="input" value={f.alamat} onChange={(e) => setF({ ...f, alamat: e.target.value })} required /></Field>
          <Field label="Nomor WhatsApp keluarga" hint="Dipakai untuk pengingat status surat lewat WhatsApp (boleh dikosongkan)"><input className="input" inputMode="tel" placeholder="081234567890" value={f.no_wa} onChange={(e) => setF({ ...f, no_wa: e.target.value })} /></Field>
          {user.role === 'admin'
            ? <div className="split"><Field label="RT"><input className="input" inputMode="numeric" value={f.no_rt} onChange={(e) => setF({ ...f, no_rt: e.target.value })} required /></Field>
              <Field label="RW"><input className="input" inputMode="numeric" value={f.no_rw} onChange={(e) => setF({ ...f, no_rw: e.target.value })} required /></Field></div>
            : <div className="hint" style={{ marginBottom: 14 }}>Wilayah otomatis: RT {user.no_rt_binaan} / RW {user.no_rw_binaan}</div>}
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600 }}><input type="checkbox" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} /> Aktifkan akun sekarang</label>
        </div>
        <SecTitle title="Anggota keluarga" hint="Yang pertama = kepala keluarga" />
        {anggota.map((a, i) => (
          <div key={i} className="formBlock">
            <Field label={i === 0 ? 'Kepala keluarga' : `Anggota ${i + 1}`} />
            <Field label="NIK (16 digit)"><input className="input" inputMode="numeric" maxLength={16} value={a.nik} onChange={(e) => setA(i, 'nik', e.target.value)} required /></Field>
            <Field label="Nama lengkap"><input className="input" value={a.nama} onChange={(e) => setA(i, 'nama', e.target.value)} required /></Field>
            {i > 0 && <Field label="Hubungan"><select className="input" value={a.hubungan_keluarga} onChange={(e) => setA(i, 'hubungan_keluarga', e.target.value)}>{HUB.slice(1).map((h) => <option key={h}>{h}</option>)}</select></Field>}
            <div className="split">
              <Field label="Tempat lahir"><input className="input" value={a.tempat_lahir} onChange={(e) => setA(i, 'tempat_lahir', e.target.value)} /></Field>
              <Field label="Tanggal lahir"><input className="input" type="date" value={a.tanggal_lahir} onChange={(e) => setA(i, 'tanggal_lahir', e.target.value)} /></Field>
            </div>
            {i > 0 && <button type="button" className="btn danger sm" onClick={() => setAnggota(anggota.filter((_, j) => j !== i))}>Hapus anggota</button>}
          </div>))}
        <button type="button" className="btn ghost" onClick={() => setAnggota([...anggota, kosong('Anak')])}><Icon name="plus" size={17} /> Tambah anggota</button>
        <div style={{ height: 12 }} />
        <button className="btn" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan & Buat Akun Warga'}</button>
      </form>
    </Page>
  );
}
