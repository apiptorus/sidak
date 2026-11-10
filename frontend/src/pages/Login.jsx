import React, { useState } from 'react';
import { api, session } from '../api.js';
import { Icon, Field } from '../ui.jsx';
import { Logo } from '../components/Layout.jsx';

export default function Login({ onLogin }) {
  const [warga, setWarga] = useState(false);
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const body = warga ? { mode: 'warga', no_kk: id } : { username: id, password: pw };
      const r = await api.post('/api/auth/login', body);
      session.save(r.token); onLogin(r.user);
    } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const switchMode = () => { setWarga(!warga); setId(''); setPw(''); setErr(''); };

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
            <div className="sub">{warga ? 'Masuk dengan Nomor KK keluarga Anda.' : 'Masuk untuk mengelola pelayanan desa.'}</div></div>
          <div className="lockBadge"><Icon name="lock" size={17} /></div>
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <Field label={warga ? 'Nomor KK' : 'Username'}>
          <div className="inputIcon"><Icon name={warga ? 'kk' : 'user'} size={18} className="lead" />
            <input className="input" value={id} onChange={(e) => setId(e.target.value)} inputMode={warga ? 'numeric' : 'text'}
              placeholder={warga ? 'Masukkan 16 digit Nomor KK' : 'Masukkan username'} autoComplete="username" autoCapitalize="none" required /></div>
        </Field>
        {!warga && <Field label="Password">
          <div className="inputIcon"><Icon name="lock" size={18} className="lead" />
            <input className="input" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)}
              placeholder="Masukkan password" autoComplete="current-password" required={!warga} />
            <button type="button" className="eye" onClick={() => setShow(!show)} aria-label="Tampilkan password"><Icon name={show ? 'eyeOff' : 'eye'} size={19} /></button></div>
        </Field>}
        <button className="btn" disabled={busy}>{busy ? 'Memeriksa...' : 'Masuk'}</button>
        <div className="or">atau</div>
        <button type="button" className="btn ghost" onClick={switchMode}>
          <Icon name={warga ? 'user' : 'users'} size={18} /> {warga ? 'Masuk sebagai Petugas' : 'Masuk sebagai Warga'}
        </button>
        {warga && <div className="hint" style={{ textAlign: 'center', marginTop: 12 }}>Belum punya akun? Akun warga didaftarkan oleh Ketua RT setempat.</div>}
      </form>
      <div className="foot"><Icon name="shield" size={14} /> Data dilindungi · Sesi berakhir otomatis setelah 30 menit</div>
    </div>
  );
}
