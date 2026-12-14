import React, { useState } from 'react';
import { useApi, useDebounced, qs } from '../hooks.js';
import { go } from '../router.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Empty, SearchBox, Field } from '../ui.jsx';

export default function Penduduk({ user, unread }) {
  const [q, setQ] = useState('');
  const [rt, setRt] = useState('');
  const dq = useDebounced(q);
  const showRt = ['rw', 'admin', 'operator'].includes(user.role);
  const rts = useApi(showRt ? '/api/rt' : null);
  const { data, loading, error, reload } = useApi('/api/penduduk' + qs({ q: dq, rt }), [dq, rt]);
  return (
    <Page title={user.role === 'rt' ? `Penduduk RT ${user.no_rt_binaan}` : 'Data Penduduk'} unread={unread} noBack>
      <SearchBox value={q} onChange={setQ} placeholder="Cari nama, NIK, atau No. KK" />
      {showRt && rts.data && rts.data.length > 0 && (
        <Field><select className="input" value={rt} onChange={(e) => setRt(e.target.value)}>
          <option value="">Semua RT</option>{rts.data.map((r) => <option key={r.id} value={r.no_rt}>RT {r.no_rt} / RW {r.no_rw}</option>)}
        </select></Field>)}
      {['rt', 'admin'].includes(user.role) && <button className="btn" style={{ marginBottom: 14 }} onClick={() => go('/kk/baru')}><Icon name="plus" size={18} /> Daftarkan KK &amp; Akun Warga</button>}
      <ErrorBox error={error} onRetry={reload} />
      {loading && !data ? <Loading /> : data && data.length === 0
        ? <div className="card"><Empty icon="users" title="Tidak ada data" text="Data penduduk tidak ditemukan" /></div>
        : data && <>
          <div className="hint" style={{ margin: '0 2px 8px' }}>{data.length} penduduk</div>
          {data.map((p) => (
            <button key={p.id} className="item" onClick={() => go('/kk/' + p.kk_id)}>
              <div className="top"><span className="t">{p.nama}</span><span className="badge gray">{p.hubungan_keluarga || '-'}</span></div>
              <div className="s mono">NIK {p.nik}</div>
              <div className="meta"><span className="mono">KK {p.no_kk}</span><span>RT {p.no_rt}/RW {p.no_rw}</span></div>
            </button>))}
        </>}
    </Page>
  );
}
