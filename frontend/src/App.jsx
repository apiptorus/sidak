import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, session, setUnauthorizedHandler } from './api.js';
import { go, matchRoute, useRoute } from './router.js';
import { UiProvider, useUi, Loading } from './ui.jsx';
import { BottomTabs } from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Beranda from './pages/Beranda.jsx';
import { SuratList, SuratDetail } from './pages/Surat.jsx';
import AjukanSurat from './pages/AjukanSurat.jsx';
import Proses from './pages/Proses.jsx';
import Penduduk from './pages/Penduduk.jsx';
import { KKList, KKDetail, KKBaru } from './pages/KK.jsx';
import Pengaduan from './pages/Pengaduan.jsx';
import Mutasi from './pages/Mutasi.jsx';
import Laporan from './pages/Laporan.jsx';
import Akun from './pages/Akun.jsx';
import JenisSurat from './pages/JenisSurat.jsx';
import DaftarRT from './pages/DaftarRT.jsx';
import { Lainnya, Profil, Bantuan, Notifikasi } from './pages/Lainnya.jsx';

const ALL = null;
const STAF = ['admin', 'operator', 'rt', 'rw'];
const ROUTES = [
  ['/', Beranda, ALL],
  ['/surat', SuratList, ['admin', 'operator', 'rt', 'rw', 'warga']],
  ['/surat/baru', AjukanSurat, ['warga']],
  ['/surat/:id', SuratDetail, ALL],
  ['/riwayat', (p) => <SuratList {...p} mode="riwayat" />, ALL],
  ['/proses', Proses, ['operator', 'admin']],
  ['/penduduk', Penduduk, STAF],
  ['/kk', KKList, ['admin', 'operator', 'rt', 'rw']],
  ['/kk/baru', KKBaru, ['admin', 'rt']],
  ['/kk/:id', KKDetail, ALL],
  ['/pengaduan', Pengaduan, ALL],
  ['/mutasi', Mutasi, ALL],
  ['/laporan', Laporan, ['admin', 'operator']],
  ['/akun', Akun, ['admin', 'operator']],
  ['/jenis-surat', JenisSurat, ['admin']],
  ['/rt', DaftarRT, ['admin', 'operator', 'rw']],
  ['/lainnya', Lainnya, ALL],
  ['/profil', Profil, ALL],
  ['/bantuan', Bantuan, ALL],
  ['/notifikasi', Notifikasi, ALL],
];
const IDLE_MS = 30 * 60 * 1000;

function Shell() {
  const ui = useUi();
  const route = useRoute();
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(!!session.token);
  const [unread, setUnread] = useState(0);
  const last = useRef(Date.now());

  const logout = useCallback((msg) => {
    session.clear(); setUser(null); setUnread(0); go('/', true);
    if (msg) ui.toast(msg, 'bad');
  }, [ui]);

  useEffect(() => { setUnauthorizedHandler((m) => logout(m || 'Sesi berakhir, silakan masuk kembali.')); }, [logout]);

  useEffect(() => {
    if (!session.token) return;
    api.get('/api/auth/me').then((r) => setUser(r.user)).catch(() => session.clear()).finally(() => setBooting(false));
  }, []);

  // Sesi berakhir otomatis setelah 30 menit tanpa aktivitas
  useEffect(() => {
    if (!user) return undefined;
    const touch = () => { last.current = Date.now(); };
    ['click', 'keydown', 'touchstart', 'scroll'].forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const t = setInterval(() => { if (Date.now() - last.current > IDLE_MS) logout('Sesi berakhir karena tidak ada aktivitas 30 menit.'); }, 30000);
    return () => { ['click', 'keydown', 'touchstart', 'scroll'].forEach((e) => window.removeEventListener(e, touch)); clearInterval(t); };
  }, [user, logout]);

  const refreshUnread = useCallback(() => {
    if (!session.token) return;
    api.get('/api/notifikasi/jumlah').then((r) => setUnread(r.belum_dibaca)).catch(() => {});
  }, []);
  useEffect(() => { if (user) refreshUnread(); }, [user, route.path, refreshUnread]);
  useEffect(() => { if (!user) return undefined; const t = setInterval(refreshUnread, 60000); return () => clearInterval(t); }, [user, refreshUnread]);

  if (booting) return <div className="app noTabs"><Loading /></div>;
  if (!user) return <div className="app noTabs"><Login onLogin={(u) => { last.current = Date.now(); setUser(u); go('/', true); }} /></div>;

  const hit = matchRoute(ROUTES, route.path);
  const content = !hit || (hit.roles && !hit.roles.includes(user.role))
    ? <Redirect />
    : <hit.Comp user={user} params={hit.params} query={route.query} unread={unread} refreshUnread={refreshUnread} logout={() => logout()} />;
  return (
    <div className="app">
      <div key={route.path + JSON.stringify(route.query)}>{content}</div>
      <BottomTabs role={user.role} path={route.path} />
    </div>
  );
}
function Redirect() { useEffect(() => go('/', true), []); return null; }

export default function App() {
  return <UiProvider><Shell /></UiProvider>;
}
