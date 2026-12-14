import React from 'react';
import { useApi } from '../hooks.js';
import { go } from '../router.js';
import { Page } from '../components/Layout.jsx';
import { Loading, ErrorBox, Empty, Badge } from '../ui.jsx';

export default function DaftarRT({ user, unread }) {
  const { data, loading, error, reload } = useApi('/api/rt');
  return (
    <Page title={user.role === 'rw' ? `RT di RW ${user.no_rw_binaan}` : 'Daftar RT'} unread={unread}>
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0 ? <div className="card"><Empty icon="users" title="Belum ada RT" /></div>
        : data && data.map((r) => (
          <div key={r.id} className="item" style={{ cursor: 'default' }}>
            <div className="top"><span className="t">RT {r.no_rt} / RW {r.no_rw}</span><Badge status={r.status_akun} /></div>
            <div className="s">{r.nama_lengkap}</div>
            <div className="meta"><span>{r.jumlah_kk} KK · {r.jumlah_penduduk} penduduk</span>
              <span className={r.surat_menunggu ? 'badge amber' : ''}>{r.surat_menunggu ? `${r.surat_menunggu} surat menunggu RT` : ''}</span></div>
            <div className="btnRow">
              <button className="btn ghost sm" onClick={() => go('/kk?rt=' + r.no_rt)}>Lihat KK</button>
              <button className="btn ghost sm" onClick={() => go('/surat?status=&rt=' + r.no_rt)}>Lihat surat</button>
            </div>
          </div>))}
    </Page>
  );
}
