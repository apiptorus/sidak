import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Ambil data dari API. deps berubah -> ambil ulang.
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api.get(path);
      if (id === seq.current) setState({ data, loading: false, error: null });
    } catch (e) { if (id === seq.current) setState({ data: null, loading: false, error: e.message }); }
  }, [path]); // eslint-disable-line
  useEffect(() => { load(); }, [load, ...deps]); // eslint-disable-line
  return { ...state, reload: load };
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export const qs = (obj) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? '?' + s : '';
};

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export function fmtDate(s) {
  if (!s) return '-';
  const [y, m, d] = String(s).slice(0, 10).split('-');
  return `${Number(d)} ${BLN[Number(m) - 1]} ${y}`;
}
export function fmtDateTime(s) {
  if (!s) return '-';
  return `${fmtDate(s)}, ${String(s).slice(11, 16)}`;
}
export const STATUS = {
  diajukan: { label: 'Diajukan', tone: 'blue' },
  divalidasi_rt: { label: 'Divalidasi RT', tone: 'amber' },
  disetujui_rw: { label: 'Disetujui RW', tone: 'amber' },
  dicetak: { label: 'Dicetak', tone: 'green' },
  ditolak_rt: { label: 'Ditolak RT', tone: 'red' },
  ditolak_rw: { label: 'Ditolak RW', tone: 'red' },
  menunggu: { label: 'Menunggu', tone: 'blue' },
  diproses: { label: 'Diproses', tone: 'amber' },
  selesai: { label: 'Selesai', tone: 'green' },
  aktif: { label: 'Aktif', tone: 'green' },
  nonaktif: { label: 'Nonaktif', tone: 'gray' },
  ditolak: { label: 'Ditolak', tone: 'red' },
};

// ---- WhatsApp (tautan wa.me, tanpa API) ----
export const waLink = (no, text) => (no ? `https://wa.me/${no}?text=${encodeURIComponent(text || '')}` : null);
export const tampilWa = (no) => (no ? '0' + String(no).replace(/^62/, '') : '-');

// Pesan pengingat dari petugas ke warga, sesuai status surat
export function pesanKeWarga(p) {
  // Alamat aplikasi (otomatis mengikuti alamat tempat SIDAK dibuka) ditambahkan di akhir pesan
  const link = typeof window !== 'undefined' ? ` Buka SIDAK: ${window.location.origin}` : '';
  return isiPesanKeWarga(p) + link;
}
function isiPesanKeWarga(p) {
  const nama = p.nama_warga, js = p.nama_surat;
  switch (p.status) {
    case 'diajukan': return `Halo ${nama}, permohonan ${js} Anda sudah kami terima dan sedang diproses RT. Cek status di SIDAK.`;
    case 'divalidasi_rt': return `Halo ${nama}, permohonan ${js} Anda sudah divalidasi RT dan diteruskan ke RW.`;
    case 'disetujui_rw': return `Halo ${nama}, permohonan ${js} Anda sudah disetujui RT dan RW dan sedang disiapkan operator desa. Kami kabari lagi saat surat siap diambil, belum perlu datang ke kantor desa.`;
    case 'ditolak_rt': case 'ditolak_rw': return `Halo ${nama}, permohonan ${js} Anda ditolak. Alasan: ${p.catatan || '-'}. Silakan ajukan ulang di SIDAK.`;
    case 'dicetak': return `Halo ${nama}, surat ${js} Anda sudah dicetak dan SIAP DIAMBIL di kantor Desa Kragilan. Sebutkan kode surat ${p.kode_pengajuan} dan sebaiknya bawa KTP asli.`;
    default: return `Halo ${nama}, ada pembaruan permohonan ${js} Anda di SIDAK.`;
  }
}
// Pesan awal dari warga ke RT
export const pesanKeRt = (p) => `Halo Pak/Bu RT, saya ${p.nama_warga} (KK ${p.no_kk}) ingin menanyakan permohonan ${p.nama_surat} saya (${p.kode_pengajuan}).`;
