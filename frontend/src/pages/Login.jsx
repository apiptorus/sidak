import React, { useState } from 'react';
import { api, session } from '../api.js';
import { Icon, Field } from '../ui.jsx';
import { Logo } from '../components/Layout.jsx';

export default function Login({ onLogin }) {
  const [warga, setWarga] = useState(false);
  const [layar, setLayar] = useState('masuk'); // masuk | aktivasi | daftar
  const [info, setInfo] = useState('');
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const body = warga ? { mode: 'warga', no_kk: id, password: pw } : { username: id, password: pw };
      const r = await api.post('/api/auth/login', body);
      session.save(r.token); onLogin(r.user);
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const switchMode = () => { setWarga(!warga); setId(''); setPw(''); setErr(''); };

  if (layar === 'aktivasi') return <Aktivasi onBack={() => setLayar('masuk')} onLogin={onLogin} />;
  if (layar === 'daftar') return <Daftar onBack={() => setLayar('masuk')} onDone={() => { setInfo('Pendaftaran terkirim. Akun bisa dipakai setelah disahkan RT/RW.'); setLayar('masuk'); }} />;

  return (
    <div className="login">
      <div className="brandRow">
        <Logo />
        <div className="brandTxt"><b>SIDAK</b><small>Sistem Informasi Desa Kragilan</small></div>
      </div>
      <div className="chipPortal"><Icon name="shield" size={16} /> Portal Pelayanan Administrasi</div>
      <div className="eyebrow">DESA KRAGILAN</div>
      <h1>Pelayanan desa,<em>lebih dekat.</em></h1>
      <div className="where">Kecamatan Kragilan · Kabupaten Serang · Banten</div>

      <form className="loginCard" onSubmit={submit}>
        <div className="head">
          <div><h2>{warga ? 'Masuk sebagai Warga' : 'Selamat datang'}</h2>
            <div className="sub">{warga ? 'Masuk dengan Nomor KK dan password.' : 'Masuk untuk mengelola pelayanan desa.'}</div></div>
          <div className="lockBadge"><Icon name="lock" size={17} /></div>
        </div>
        {info && <div className="hint" role="status" style={{ marginBottom: 12, color: '#15803d', fontWeight: 700 }}>{info}</div>}
        {err && <div className="err" role="alert">{err}</div>}
        <Field label={warga ? 'Nomor KK' : 'Username'}>
          <div className="inputIcon"><Icon name={warga ? 'kk' : 'user'} size={18} className="lead" />
            <input className="input" value={id} onChange={(e) => setId(e.target.value)} inputMode={warga ? 'numeric' : 'text'}
              placeholder={warga ? 'Masukkan 16 digit Nomor KK' : 'Masukkan username'} autoComplete="username" autoCapitalize="none" required /></div>
        </Field>
        <Field label="Password">
          <div className="inputIcon"><Icon name="lock" size={18} className="lead" />
            <input className="input" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)}
              placeholder="Masukkan password" autoComplete="current-password" required />
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Tampilkan password"><Icon name={show ? 'eyeOff' : 'eye'} size={19} /></button></div>
        </Field>
        <button className="btn" disabled={busy}>{busy ? 'Memeriksa...' : 'Masuk'}</button>
        <div className="or">atau</div>
        <button type="button" className="btn ghost" onClick={switchMode}>
          <Icon name={warga ? 'user' : 'users'} size={18} /> {warga ? 'Masuk sebagai Petugas' : 'Masuk sebagai Warga'}
        </button>
        {warga && <>
          <div className="btnRow" style={{ marginTop: 10 }}>
            <button type="button" className="btn ghost sm" onClick={() => setLayar('daftar')}>Daftar mandiri</button>
            <button type="button" className="btn ghost sm" onClick={() => setLayar('aktivasi')}>Aktivasi akun</button>
          </div>
          <div className="hint" style={{ textAlign: 'center', marginTop: 10 }}>Sudah didaftarkan Admin Desa? Pilih Aktivasi akun.</div>
        </>}
      </form>
      <div className="foot"><Icon name="shield" size={14} /> Data dilindungi · Sesi berakhir otomatis setelah 30 menit</div>
    </div>
  );
}

function Bingkai({ judul, sub, err, onBack, onSubmit, children }) {
  return (
    <div className="login">
      <form className="loginCard" onSubmit={onSubmit}>
        <div className="head"><div><h2>{judul}</h2><div className="sub">{sub}</div></div></div>
        {err && <div className="err" role="alert">{err}</div>}
        {children}
        <div style={{ height: 8 }} />
        <button type="button" className="btn ghost" onClick={onBack}>Kembali</button>
      </form>
    </div>
  );
}

const Isian = ({ label, value, set, ...p }) => (
  <Field label={label}><input className="input" value={value} onChange={(e) => set(e.target.value)} {...p} /></Field>
);

function Aktivasi({ onBack, onLogin }) {
  const [f, setF] = useState({ no_kk: '', kode: '', password: '', ulang: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.password !== f.ulang) return setErr('Konfirmasi password tidak sama.');
    setBusy(true);
    try { const r = await api.post('/api/auth/aktivasi', f); session.save(r.token); onLogin(r.user); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  return (
    <Bingkai judul="Aktivasi akun" sub="Masukkan kode dari Admin Desa, lalu buat password." err={err} onBack={onBack} onSubmit={submit}>
      <Isian label="Nomor KK" value={f.no_kk} set={set('no_kk')} inputMode="numeric" maxLength={16} required />
      <Isian label="Kode aktivasi" value={f.kode} set={set('kode')} autoCapitalize="characters" maxLength={8} required />
      <Isian label="Password baru (minimal 6 karakter)" value={f.password} set={set('password')} type="password" minLength={6} autoComplete="new-password" required />
      <Isian label="Ulangi password" value={f.ulang} set={set('ulang')} type="password" autoComplete="new-password" required />
      <button className="btn" disabled={busy}>{busy ? 'Memproses...' : 'Aktifkan & masuk'}</button>
    </Bingkai>
  );
}

const orang = (hub) => ({ nik: '', nama: '', hubungan_keluarga: hub, tempat_lahir: '', tanggal_lahir: '' });

function Daftar({ onBack, onDone }) {
  const [f, setF] = useState({ no_kk: '', alamat: '', no_rt: '', no_rw: '', no_wa: '', password: '', ulang: '' });
  const [anggota, setAnggota] = useState([orang('Kepala Keluarga')]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const setA = (i, k) => (v) => setAnggota((l) => l.map((a, j) => (j === i ? { ...a, [k]: v } : a)));
  const gagal = (m) => { setErr(m); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (f.password !== f.ulang) return gagal('Konfirmasi password tidak sama.');
    setBusy(true);
    try { await api.post('/api/auth/daftar', { ...f, anggota }); onDone(); }
    catch (ex) { gagal(ex.message); } finally { setBusy(false); }
  };
  return (
    <Bingkai judul="Daftar mandiri" sub="Akun aktif setelah disahkan RT/RW." err={err} onBack={onBack} onSubmit={submit}>
      <Isian label="Nomor KK (16 digit)" value={f.no_kk} set={set('no_kk')} inputMode="numeric" maxLength={16} required />
      <Isian label="Alamat" value={f.alamat} set={set('alamat')} required />
      <div className="split">
        <Isian label="RT" value={f.no_rt} set={set('no_rt')} inputMode="numeric" maxLength={3} required />
        <Isian label="RW" value={f.no_rw} set={set('no_rw')} inputMode="numeric" maxLength={3} required />
      </div>
      <Isian label="Nomor WhatsApp (boleh kosong)" value={f.no_wa} set={set('no_wa')} inputMode="tel" />
      {anggota.map((a, i) => (
        <div key={i} className="formBlock">
          <Isian label={i === 0 ? 'Nama kepala keluarga' : `Nama anggota ${i + 1}`} value={a.nama} set={setA(i, 'nama')} required />
          <Isian label="NIK (16 digit)" value={a.nik} set={setA(i, 'nik')} inputMode="numeric" maxLength={16} required />
          {i > 0 && <Field label="Hubungan"><select className="input" value={a.hubungan_keluarga} onChange={(e) => setA(i, 'hubungan_keluarga')(e.target.value)}>
            {['Istri', 'Suami', 'Anak', 'Orang Tua', 'Famili Lain'].map((h) => <option key={h}>{h}</option>)}</select></Field>}
          <div className="split">
            <Isian label="Tempat lahir" value={a.tempat_lahir} set={setA(i, 'tempat_lahir')} />
            <Isian label="Tanggal lahir" value={a.tanggal_lahir} set={setA(i, 'tanggal_lahir')} type="date" />
          </div>
          {i > 0 && <button type="button" className="btn danger sm" onClick={() => setAnggota(anggota.filter((_, j) => j !== i))}>Hapus anggota</button>}
        </div>))}
      <button type="button" className="btn ghost" onClick={() => setAnggota([...anggota, orang('Anak')])}>Tambah anggota</button>
      <div style={{ height: 12 }} />
      <Isian label="Buat password (minimal 6 karakter)" value={f.password} set={set('password')} type="password" minLength={6} autoComplete="new-password" required />
      <Isian label="Ulangi password" value={f.ulang} set={set('ulang')} type="password" autoComplete="new-password" required />
      <button className="btn" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim pendaftaran'}</button>
    </Bingkai>
  );
}
