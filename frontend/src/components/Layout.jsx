import React from 'react';
import { Icon } from '../ui.jsx';
import { back, go } from '../router.js';

// Tab bawah per role (mengikuti desain Figma)
export const TABS = {
  admin: [['Beranda', 'home', '/'], ['Penduduk', 'users', '/penduduk'], ['Data KK', 'kk', '/kk'], ['Surat', 'file', '/surat'], ['Lainnya', 'grid', '/lainnya']],
  operator: [['Beranda', 'home', '/'], ['Surat', 'file', '/proses'], ['Penduduk', 'users', '/penduduk'], ['Riwayat', 'history', '/riwayat'], ['Lainnya', 'grid', '/lainnya']],
  rt: [['Beranda', 'home', '/'], ['Penduduk', 'users', '/penduduk'], ['Data KK', 'kk', '/kk'], ['Surat', 'file', '/surat'], ['Lainnya', 'grid', '/lainnya']],
  rw: [['Beranda', 'home', '/'], ['Surat', 'file', '/surat'], ['Penduduk', 'users', '/penduduk'], ['Riwayat', 'history', '/riwayat'], ['Lainnya', 'grid', '/lainnya']],
  warga: [['Beranda', 'home', '/'], ['Surat', 'file', '/surat'], ['Pengaduan', 'message', '/pengaduan'], ['Riwayat', 'history', '/riwayat'], ['Lainnya', 'grid', '/lainnya']],
};

export function BottomTabs({ role, path }) {
  const on = (to) => (to === '/' ? path === '/' : path === to || path.startsWith(to + '/'));
  return (
    <nav className="tabs" aria-label="Menu utama">
      {(TABS[role] || []).map(([label, icon, to]) => (
        <button key={to} className={'tab' + (on(to) ? ' on' : '')} onClick={() => go(to)} aria-current={on(to) ? 'page' : undefined}>
          <Icon name={icon} size={21} />{label}
        </button>))}
    </nav>
  );
}

export function Logo() {
  return <div className="logoBox"><Icon name="landmark" size={22} /></div>;
}

export function BellButton({ unread }) {
  return (
    <button className="iconBtn" onClick={() => go('/notifikasi')} aria-label="Notifikasi">
      <Icon name="bell" size={19} />{unread > 0 && <span className="badgeDot">{unread > 9 ? '9+' : unread}</span>}
    </button>
  );
}

// Kerangka halaman biasa: bar judul + isi
export function Page({ title, children, right, unread, noBack }) {
  return (
    <>
      <header className="hero compact">
        <div className="topbar">
          {!noBack && <button className="iconBtn" onClick={back} aria-label="Kembali"><Icon name="chevL" size={20} /></button>}
          <h2>{title}</h2>
          {right}
          <BellButton unread={unread} />
        </div>
      </header>
      <main className="content">{children}</main>
    </>
  );
}
