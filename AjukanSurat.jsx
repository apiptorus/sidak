import React, { useState } from 'react';
import { api } from '../api.js';
import { useApi } from '../hooks.js';
import { go } from '../router.js';
import { Page } from '../components/Layout.jsx';
import { Icon, Loading, ErrorBox, Field, useUi } from '../ui.jsx';

function FilePick({ label, file, onChange }) {
  return (
    <Field label={label} hint="Foto dari kamera/galeri atau PDF, maks. 5 MB">
      <label className="btn ghost" style={{ justifyContent: 'flex-start', cursor: 'pointer' }}>
        <Icon name="camera" size={18} /> {file ? file.name : 'Pilih / ambil foto'}
        <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={(e) => onChange(e.target.files[0] || null)} />
      </label>
    </Field>
  );
}

// Kolom isian khusus tiap jenis surat (dibuat otomatis dari definisi di backend/src/surat/jenisSurat.js)
function IsianSurat({ fields, value, onChange }) {
  if (!fields || fields.length === 0) return null;
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <>
      <div className="hint" style={{ margin: '4px 0 10px', fontWeight: 700 }}>Data untuk surat ini</div>
      {fields.map((fl) => (
        <Field key={fl.key} label={fl.label + (fl.required ? ' *' : '')} hint={fl.ph ? 'Contoh: ' + fl.ph.replace(/^cth:\s*/i, '') : undefined}>
          {fl.type === 'select' ? (
            <select className="input" value={value[fl.key] || ''} onChange={set(fl.key)} required={fl.required}>
              <option value="">Pilih</option>
              {fl.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          ) : fl.type === 'textarea' ? (
            <textarea className="input" value={value[fl.key] || ''} onChange={set(fl.key)} required={fl.required} />
          ) : (
            <input className="input" type={fl.type === 'date' ? 'date' : 'text'} inputMode={fl.type === 'nik' ? 'numeric' : undefined}
              maxLength={fl.type === 'nik' ? 16 : 200} value={value[fl.key] || ''} onChange={set(fl.key)} required={fl.required} />
          )}
        </Field>))}
    </>
  );
}

export default function AjukanSurat({ unread }) {
  const ui = useUi();
  const jenis = useApi('/api/jenis-surat');
  const kk = useApi('/api/kk/saya');
  const [f, setF] = useState({ warga_id: '', jenis_surat_id: '', keperluan: '' });
  const [isian, setIsian] = useState({});
  const [ktp, setKtp] = useState(null);
  const [kkFile, setKkFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); if (k === 'jenis_surat_id') setIsian({}); };
  const selected = jenis.data?.find((j) => String(j.id) === f.jenis_surat_id);

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!f.warga_id || !f.jenis_surat_id) return setErr('Pilih pemohon dan jenis surat.');
    const kurang = (selected?.fields || []).find((fl) => fl.required && !String(isian[fl.key] || '').trim());
    if (kurang) return setErr(`Kolom "${kurang.label}" wajib diisi.`);
    if (!ktp || !kkFile) return setErr('Foto KTP dan KK wajib diunggah.');
    const fd = new FormData();
    fd.append('warga_id', f.warga_id); fd.append('jenis_surat_id', f.jenis_surat_id); fd.append('keperluan', f.keperluan); fd.append('data_surat', JSON.stringify(isian));
    fd.append('ktp', ktp); fd.append('kk', kkFile);
    setBusy(true);
    try { const r = await api.upload('/api/pengajuan', fd); ui.toast('Pengajuan terkirim: ' + r.kode_pengajuan); go('/surat/' + r.id, true); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };

  return (
    <Page title="Ajukan Surat" unread={unread}>
      {(jenis.loading || kk.loading) && <Loading />}
      <ErrorBox error={jenis.error || kk.error} />
      {jenis.data && kk.data && (
        <form className="card" onSubmit={submit}>
          {err && <div className="err" role="alert">{err}</div>}
          <Field label="Pemohon">
            <select className="input" value={f.warga_id} onChange={set('warga_id')} required>
              <option value="">Pilih anggota keluarga</option>
              {kk.data.anggota.map((a) => <option key={a.id} value={a.id}>{a.nama} ({a.hubungan_keluarga})</option>)}
            </select>
          </Field>
          <Field label="Alamat" hint={kk.data.alamat ? 'Alamat diambil dari data KK. Jika salah, hubungi RT.' : undefined}>
            <input className="input" value={kk.data.alamat ? `${kk.data.alamat}, RT ${kk.data.no_rt} / RW ${kk.data.no_rw}` : ''} readOnly disabled placeholder="Alamat belum terisi" />
          </Field>
          {!kk.data.alamat && <div className="err" role="alert">Alamat belum terisi, silakan hubungi RT.</div>}
          <Field label="Jenis surat" hint={selected?.syarat_dokumen ? 'Syarat: ' + selected.syarat_dokumen : undefined}>
            <select className="input" value={f.jenis_surat_id} onChange={set('jenis_surat_id')} required>
              <option value="">Pilih jenis surat</option>
              {jenis.data.map((j) => <option key={j.id} value={j.id}>{j.nama_surat}</option>)}
            </select>
          </Field>
          <IsianSurat fields={selected?.fields} value={isian} onChange={setIsian} />
          <Field label="Keperluan"><textarea className="input" value={f.keperluan} onChange={set('keperluan')} placeholder="Contoh: Persyaratan melamar pekerjaan" required /></Field>
          <FilePick label="Foto KTP" file={ktp} onChange={setKtp} />
          <FilePick label="Foto Kartu Keluarga (KK)" file={kkFile} onChange={setKkFile} />
          <button className="btn" disabled={busy || !kk.data.alamat}>{busy ? 'Mengirim...' : 'Kirim Pengajuan'}</button>
          <div className="hint" style={{ textAlign: 'center', marginTop: 10 }}>Surat dicetak di kantor desa setelah divalidasi RT dan disetujui RW.</div>
        </form>)}
    </Page>
  );
}
