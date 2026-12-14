import React from 'react';
import { useApi, fmtDate } from '../hooks.js';
import { go } from '../router.js';
import { Icon, Loading, ErrorBox, Badge, SecTitle, Empty } from '../ui.jsx';
import { BellButton, Logo } from '../components/Layout.jsx';

const NAMA = { admin: 'Administrator', operator: 'Operator Desa', rt: 'Ketua RT', rw: 'Ketua RW', warga: 'Warga' };
const INISIAL = { admin: 'AD', operator: 'OP', rt: 'RT', rw: 'RW', warga: 'WK' };

// Konfigurasi dashboard per role: kartu ringkasan, akses cepat, subteks (mengikuti desain)
const CFG = {
  admin: {
    sub: 'Pantau seluruh layanan Desa Kragilan',
    cards: [['penduduk', 'Total Penduduk', 'users', '/penduduk'], ['kk', 'Total KK', 'kk', '/kk'], ['surat', 'Total Surat', 'file', '/surat'], ['pengaduan', 'Pengaduan', 'message', '/pengaduan', true], ['mutasi', 'Total Mutasi', 'swap', '/mutasi']],
    quick: [['Penduduk', 'users', '/penduduk'], ['Data KK', 'kk', '/kk'], ['Pengajuan', 'file', '/surat'], ['Pengaduan', 'message', '/pengaduan']],
  },
  operator: {
    sub: 'Proses surat yang telah disetujui RW',
    cards: [['disetujui_rw', 'Disetujui RW', 'check', '/proses'], ['diproses', 'Diproses', 'users', '/riwayat?status=diajukan,divalidasi_rt'], ['selesai', 'Surat Selesai', 'printer', '/riwayat']],
    quick: [['Proses Surat', 'printer', '/proses'], ['Riwayat', 'history', '/riwayat'], ['Penduduk', 'users', '/penduduk'], ['Laporan', 'chart', '/laporan']],
  },
  rt: {
    sub: 'Kelola layanan warga di wilayah Anda',
    cards: [['penduduk', 'Penduduk RT', 'users', '/penduduk'], ['kk', 'KK Wilayah', 'kk', '/kk'], ['aktivasi', 'Aktivasi KK', 'check', '/kk?status=menunggu'], ['validasi', 'Validasi Surat', 'file', '/surat?status=diajukan']],
    quick: [['Penduduk', 'users', '/penduduk'], ['Aktivasi KK', 'kk', '/kk?status=menunggu'], ['Surat', 'file', '/surat'], ['Pengaduan', 'message', '/pengaduan']],
  },
  rw: {
    sub: 'Pantau RT dan setujui pengajuan warga',
    cards: [['perlu_disetujui', 'Perlu Disetujui', 'file', '/surat?status=divalidasi_rt'], ['disetujui', 'Disetujui', 'check', '/surat?status=disetujui_rw,dicetak'], ['ditolak', 'Ditolak', 'x', '/surat?status=ditolak_rw'], ['jumlah_rt', 'Jumlah RT', 'users', '/rt']],
    quick: [['Persetujuan', 'file', '/surat?status=divalidasi_rt'], ['Daftar RT', 'map', '/rt'], ['Penduduk', 'users', '/penduduk'], ['Riwayat', 'history', '/riwayat']],
  },
  warga: {
    sub: 'Ajukan dan pantau layanan administrasi Anda',
    cards: [['aktif', 'Pengajuan Aktif', 'file', '/surat'], ['selesai', 'Selesai', 'check', '/riwayat'], ['pengaduan', 'Pengaduan', 'message', '/pengaduan', true]],
    quick: [['Ajukan Surat', 'file', '/surat/baru'], ['Pengaduan', 'message', '/pengaduan'], ['Mutasi', 'swap', '/mutasi'], ['Riwayat', 'history', '/riwayat']],
  },
};
const fmt = (n) => Number(n || 0).toLocaleString('id-ID');
const STATUS_ROWS = [
  ['menunggu', 'Menunggu', 'blue', 'diajukan'],
  ['diproses', 'Diproses', 'amber', 'divalidasi_rt,disetujui_rw'],
  ['selesai', 'Selesai', 'green', 'dicetak'],
];

export default function Beranda({ user, unread }) {
  const { data, loading, error, reload } = useApi('/api/dashboard');
  const cfg = CFG[user.role];
  const nama = ['admin', 'operator'].includes(user.role) ? NAMA[user.role] : user.role === 'warga' ? 'Warga' : NAMA[user.role];
  const statusPath = (q) => (user.role === 'operator' ? '/riwayat?status=' + q : '/surat?status=' + q);
  return (
    <>
      <header className="hero">
        <div className="brandRow">
          <Logo />
          <div className="brandTxt"><b>SIDAK</b><small>Sistem Informasi Desa</small></div>
          <BellButton unread={unread} />
        </div>
        <div className="welcome">
          <div className="who"><small>Selamat datang,</small><h1>{nama}</h1><p>{cfg.sub}</p></div>
          <div className="avatar">{INISIAL[user.role]}</div>
        </div>
      </header>
      <main className="content">
        {!['admin', 'operator'].includes(user.role) && user.nama_lengkap && (
          <div className="hint" style={{ margin: '-4px 2px 10px' }}>{user.nama_lengkap}{user.no_rt_binaan ? ` · RT ${user.no_rt_binaan}/RW ${user.no_rw_binaan}` : user.no_rw_binaan ? ` · RW ${user.no_rw_binaan}` : ''}</div>
        )}
        <SecTitle title="Ringkasan hari ini" hint="Data real-time" />
        <ErrorBox error={error} onRetry={reload} />
        {loading && !data ? <Loading /> : data && (
          <div className="statGrid">
            {cfg.cards.map(([key, label, icon, to, warn]) => {
              const n = data.stats[key];
              const alert = warn && n > 0;
              return (
                <button key={key} className={'stat' + (alert ? ' warn' : '')} onClick={() => go(to)}>
                  <div className="ico"><Icon name={icon} size={18} /></div>
                  {alert && <span className="tag">Perlu tindakan</span>}
                  <div className="num">{fmt(n)}</div><div className="lbl">{label}</div>
                </button>);
            })}
          </div>
        )}

        <SecTitle title="Akses cepat" />
        <div className="card quick">
          {cfg.quick.map(([label, icon, to]) => (
            <button key={label} onClick={() => go(to)}><span className="qi"><Icon name={icon} size={21} /></span>{label}</button>))}
        </div>

        {user.role === 'warga' && (
          <button className="banner" onClick={() => go('/kk/saya')}>
            <span className="bi"><Icon name="kk" size={21} /></span>
            <span style={{ flex: 1 }}><small>Kartu Keluarga</small><b>Data keluarga Anda</b><span>Lihat anggota dan status KK</span></span>
            <Icon name="chevR" size={20} />
          </button>)}

        <SecTitle title={user.role === 'warga' ? 'Aktivitas terbaru' : 'Status pelayanan'} right="Lihat semua" onRight={() => go(user.role === 'operator' ? '/riwayat' : '/surat')} />
        <div className="card rows">
          {STATUS_ROWS.map(([k, label, tone, q]) => (
            <button key={k} className="row" onClick={() => go(statusPath(q))}>
              <span className={'dot ' + tone} /><span className="grow">{label}</span><b className="val">{fmt(data?.status[k])}</b>
            </button>))}
        </div>
        <div style={{ height: 12 }} />
        {data && data.aktivitas.length === 0 ? (
          <div className="card"><Empty icon="file" title="Belum ada aktivitas" text="Aktivitas pelayanan terbaru akan tampil di sini" /></div>
        ) : data && data.aktivitas.map((a) => (
          <button key={a.id} className="item" onClick={() => go('/surat/' + a.id)}>
            <div className="top"><span className="t">{a.nama_surat}</span><Badge status={a.status} /></div>
            <div className="s">{a.nama_warga}</div>
            <div className="meta"><span className="mono">{a.kode_pengajuan}</span><span>{fmtDate(a.created_at)}</span></div>
          </button>))}
      </main>
    </>
  );
}
