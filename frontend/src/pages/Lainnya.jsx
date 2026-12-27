import React, { useState } from 'react';
import { api } from '../api.js';
import { useApi, fmtDateTime } from '../hooks.js';
import { go } from '../router.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, Field, useUi } from '../ui.jsx';

const MENU = {
  admin: [['Daftarkan KK & Akun Warga', 'plus', '/kk/baru'], ['Laporan & Statistik', 'chart', '/laporan'], ['Master Jenis Surat', 'tag', '/jenis-surat'], ['Manajemen Akun', 'users', '/akun'], ['Daftar RT', 'map', '/rt'], ['Pengaduan', 'message', '/pengaduan'], ['Mutasi Penduduk', 'swap', '/mutasi'], ['Riwayat Surat', 'history', '/riwayat']],
  operator: [['Proses Surat', 'printer', '/proses'], ['Riwayat Surat', 'history', '/riwayat']],
  rt: [['Pengesahan Warga', 'check', '/kk?status=menunggu'], ['Pengaduan', 'message', '/pengaduan'], ['Mutasi Penduduk', 'swap', '/mutasi'], ['Riwayat Surat', 'history', '/riwayat']],
  rw: [['Pengesahan Warga', 'check', '/kk?status=menunggu'], ['Daftar RT', 'map', '/rt'], ['Data KK', 'kk', '/kk'], ['Pengaduan', 'message', '/pengaduan'], ['Mutasi Penduduk', 'swap', '/mutasi']],
  warga: [['Ajukan Surat', 'file', '/surat/baru'], ['Data Keluarga Anda', 'kk', '/kk/saya'], ['Mutasi Penduduk', 'swap', '/mutasi']],
};

export function Lainnya({ user, unread, logout }) {
  const ui = useUi();
  const keluar = async () => { if (await ui.confirm({ title: 'Keluar dari SIDAK?', okText: 'Keluar' })) logout(); };
  const Row = ({ label, icon, to, onClick, danger }) => (
    <button className="item" onClick={onClick || (() => go(to))}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="mi" style={{ width: 38, height: 38, borderRadius: 12, background: danger ? '#fdeaea' : 'var(--soft)', color: danger ? '#dc2626' : 'var(--blue)', display: 'grid', placeItems: 'center' }}><Icon name={icon} size={19} /></span>
        <span style={{ flex: 1, fontWeight: 600, color: danger ? '#dc2626' : undefined }}>{label}</span>{!danger && <Icon name="chevR" size={18} />}
      </div>
    </button>);
  return (
    <Page title="Lainnya" unread={unread} noBack>
      <div className="card" style={{ marginBottom: 14, display: 'flex', gap: 12, alignItems: 'center' }}>
        <div className="avatar">{user.nama_lengkap.slice(0, 2).toUpperCase()}</div>
        <div><b>{user.nama_lengkap}</b><div className="hint" style={{ margin: 0 }}>{user.role.toUpperCase()}{user.no_rt_binaan ? ` · RT ${user.no_rt_binaan}/RW ${user.no_rw_binaan}` : user.no_rw_binaan ? ` · RW ${user.no_rw_binaan}` : ''}</div></div>
      </div>
      {MENU[user.role].map(([l, i, t]) => <Row key={t} label={l} icon={i} to={t} />)}
      <Row label="Notifikasi" icon="bell" to="/notifikasi" />
      <Row label="Profil & Ganti Password" icon="user" to="/profil" />
      <Row label="Bantuan" icon="help" to="/bantuan" />
      <Row label="Keluar" icon="logout" onClick={keluar} danger />
    </Page>
  );
}

export function Profil({ user, unread }) {
  const ui = useUi();
  const [f, setF] = useState({ password_lama: '', password_baru: '', ulang: '' });
  const [err, setErr] = useState('');
  const [wa, setWa] = useState(user.no_wa ? '0' + user.no_wa.replace(/^62/, '') : '');
  const simpanWa = async (e) => {
    e.preventDefault();
    try { await api.put('/api/auth/wa', { no_wa: wa }); ui.toast('Nomor WhatsApp disimpan'); } catch (ex) { ui.toast(ex.message, 'bad'); }
  };
  const simpan = async (e) => {
    e.preventDefault(); setErr('');
    if (f.password_baru !== f.ulang) return setErr('Konfirmasi password tidak sama.');
    try { await api.post('/api/auth/ganti-password', f); ui.toast('Password diganti'); setF({ password_lama: '', password_baru: '', ulang: '' }); } catch (ex) { setErr(ex.message); }
  };
  return (
    <Page title="Profil" unread={unread}>
      <div className="card"><dl className="kv">
        <dt>Nama</dt><dd>{user.nama_lengkap}</dd><dt>{user.role === 'warga' ? 'No. KK' : 'Username'}</dt><dd className="mono">{user.role === 'warga' ? user.no_kk : user.username}</dd>
        <dt>Role</dt><dd>{user.role.toUpperCase()}</dd>
        {user.no_rt_binaan && <><dt>Wilayah</dt><dd>RT {user.no_rt_binaan} / RW {user.no_rw_binaan}</dd></>}
        {!user.no_rt_binaan && user.no_rw_binaan && <><dt>Wilayah</dt><dd>RW {user.no_rw_binaan}</dd></>}
      </dl></div>
      {user.role !== 'warga' && <form className="card" onSubmit={simpanWa} style={{ marginTop: 12 }}>
        <b style={{ display: 'block', marginBottom: 12 }}>Nomor WhatsApp</b>
        <Field label="Nomor WhatsApp Anda" hint="Dipakai warga untuk menghubungi Anda lewat tombol WhatsApp"><input className="input" inputMode="tel" placeholder="081234567890" value={wa} onChange={(e) => setWa(e.target.value)} /></Field>
        <button className="btn">Simpan nomor</button>
      </form>}
      {<form className="card" onSubmit={simpan} style={{ marginTop: 12 }}>
        <b style={{ display: 'block', marginBottom: 12 }}>Ganti password</b>
        {err && <div className="err">{err}</div>}
        <Field label="Password lama"><input className="input" type="password" value={f.password_lama} onChange={(e) => setF({ ...f, password_lama: e.target.value })} required /></Field>
        <Field label="Password baru"><input className="input" type="password" minLength={6} value={f.password_baru} onChange={(e) => setF({ ...f, password_baru: e.target.value })} required /></Field>
        <Field label="Ulangi password baru"><input className="input" type="password" value={f.ulang} onChange={(e) => setF({ ...f, ulang: e.target.value })} required /></Field>
        <button className="btn">Simpan password</button>
      </form>}
    </Page>
  );
}

export function Bantuan({ unread }) {
  return (
    <Page title="Bantuan" unread={unread}>
      <div className="card">
        <b>Alur pengajuan surat</b>
        <ol style={{ paddingLeft: 18, color: '#475569' }}>
          <li>Warga mengisi formulir dan mengunggah foto KTP &amp; KK.</li><li>Ketua RT memvalidasi surat pengantar.</li>
          <li>Ketua RW menyetujui pengajuan.</li><li>Operator mencetak surat di kantor desa, lalu menyerahkannya ke warga.</li>
        </ol>
        <hr className="sep" />
        <b>Lupa password?</b>
        <p style={{ color: '#475569' }}>Warga: minta kode aktivasi baru ke Admin Desa. RT/RW: hubungi Admin Desa Kragilan.</p>
        <hr className="sep" />
        <b>Belum punya akun?</b>
        <p style={{ color: '#475569', marginBottom: 0 }}>Daftar mandiri dari halaman masuk warga, atau minta didaftarkan Admin Desa.</p>
      </div>
    </Page>
  );
}

export function Notifikasi({ unread, refreshUnread }) {
  const { data, loading, error, reload } = useApi('/api/notifikasi');
  const baca = async (n) => { await api.post('/api/notifikasi/baca', { id: n.id }).catch(() => {}); refreshUnread(); if (n.tautan) go(n.tautan); else reload(); };
  const semua = async () => { await api.post('/api/notifikasi/baca', {}); refreshUnread(); reload(); };
  return (
    <Page title="Notifikasi" unread={unread}>
      {data && data.belum_dibaca > 0 && <button className="btn ghost sm" style={{ marginBottom: 12 }} onClick={semua}>Tandai semua dibaca</button>}
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.items.length === 0 ? <div className="card"><Empty icon="bell" title="Belum ada notifikasi" text="Perubahan status surat Anda akan muncul di sini" /></div>
        : data && data.items.map((n) => (
          <button key={n.id} className="item" onClick={() => baca(n)} style={n.dibaca ? { opacity: 0.7 } : { borderColor: '#bcd9f7' }}>
            <div className="top"><span className="t">{n.judul}</span>{!n.dibaca && <span className="badge blue">Baru</span>}</div>
            {n.isi && <div className="s">{n.isi}</div>}
            <div className="meta"><span>{fmtDateTime(n.created_at)}</span></div>
          </button>))}
    </Page>
  );
}
