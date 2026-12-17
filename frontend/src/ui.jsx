import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { fetchBlob } from './api.js';
import { STATUS } from './hooks.js';

/* ---------- Ikon (garis, 24x24) ---------- */
const P = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><circle cx="17" cy="9" r="2.5" /><path d="M17 14.5c2.4 0 4 1.7 4 4.5" /></>,
  kk: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M7 10h4M7 14h4M15 10h2M15 14h2" /></>,
  file: <><path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M14 3v5h5M9 13h6M9 17h6" /></>,
  message: <><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" /><path d="M8 10h8M8 13h5" /></>,
  chat: <path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.7-5.3A8.4 8.4 0 1 1 21 11.5z" />,
  swap: <path d="M7 7h13M16 3l4 4-4 4M17 17H4M8 13l-4 4 4 4" />,
  history: <><path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" /><path d="M12 7v5l3 2" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  bell: <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" /></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /><path d="M4 4l16 16" /></>,
  printer: <path d="M7 9V3h10v6M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v7H7z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  chevR: <path d="M9 5l7 7-7 7" />,
  chevL: <path d="M15 5l-7 7 7 7" />,
  shield: <><path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
  landmark: <path d="M3 10l9-6 9 6zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 21h18" />,
  logout: <path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13.5" r="3.5" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 6l3 3" /></>,
  trash: <path d="M5 7h14M10 4h4M7 7l1 13h8l1-13" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01" /></>,
  tag: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1" /></>,
  map: <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" />,
};
export function Icon({ name, size = 20, className, stroke = 1.9 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{P[name] || P.file}</svg>
  );
}

/* ---------- Komponen kecil ---------- */
export const Badge = ({ status, children }) => {
  const s = STATUS[status] || { label: status, tone: 'gray' };
  return <span className={'badge ' + s.tone}>{children || s.label}</span>;
};
export const Loading = ({ text = 'Memuat...' }) => <div className="loading">{text}</div>;
export const ErrorBox = ({ error, onRetry }) => error ? (
  <div className="err">{error} {onRetry && <button className="link" style={{ background: 'none', border: 0, color: 'inherit', textDecoration: 'underline', fontWeight: 700 }} onClick={onRetry}>Coba lagi</button>}</div>
) : null;
export const Empty = ({ icon = 'file', title, text }) => (
  <div className="empty"><div className="ei"><Icon name={icon} /></div><b>{title}</b>{text && <span>{text}</span>}</div>
);
export const Field = ({ label, hint, children }) => (
  <div className="field">{label && <label>{label}</label>}{children}{hint && <div className="hint">{hint}</div>}</div>
);
export const SecTitle = ({ title, right, onRight, hint }) => (
  <div className="secTitle"><h3>{title}</h3>
    {right ? <button className="link" onClick={onRight}>{right}</button> : hint ? <span>{hint}</span> : null}</div>
);
export const Chips = ({ options, value, onChange }) => (
  <div className="chips">{options.map((o) => (
    <button key={o.value} className={'chip' + (value === o.value ? ' on' : '')} onClick={() => onChange(o.value)}>{o.label}</button>))}</div>
);
export const Radios = ({ name, options, value, onChange }) => (
  <div className="radios">{options.map((o) => (
    <label key={o.value}><input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} /><span>{o.label}</span></label>))}</div>
);
export const SearchBox = ({ value, onChange, placeholder = 'Cari...' }) => (
  <div className="inputIcon search"><Icon name="search" size={18} className="lead" />
    <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} /></div>
);

// Gambar yang butuh token (lampiran KTP/KK, foto pengaduan)
export function AuthImage({ path, alt, onClick }) {
  const [src, setSrc] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url, dead = false;
    fetchBlob(path).then((b) => { if (dead) return; url = URL.createObjectURL(b); setSrc({ url, type: b.type }); }).catch(() => !dead && setFailed(true));
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
  }, [path]);
  if (failed) return <div style={{ padding: 18, fontSize: 12, color: '#94a3b8' }}>Berkas tidak tersedia</div>;
  if (!src) return <div style={{ padding: 18, fontSize: 12, color: '#94a3b8' }}>Memuat...</div>;
  if (src.type === 'application/pdf') return <a href={src.url} target="_blank" rel="noreferrer" style={{ display: 'block', padding: 18 }}>Buka PDF</a>;
  return <img src={src.url} alt={alt} onClick={() => onClick && onClick(src.url)} />;
}

/* ---------- UI global: toast, konfirmasi, input teks ---------- */
const UiCtx = createContext(null);
export const useUi = () => useContext(UiCtx);

export function UiProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [dlg, setDlg] = useState(null);
  const timer = useRef();
  const show = useCallback((msg, type = 'ok') => {
    setToast({ msg, type }); clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  const confirm = useCallback((opts) => new Promise((res) => setDlg({ kind: 'confirm', ...opts, res })), []);
  const prompt = useCallback((opts) => new Promise((res) => setDlg({ kind: 'prompt', ...opts, res })), []);
  const close = (v) => { dlg.res(v); setDlg(null); };
  return (
    <UiCtx.Provider value={{ toast: show, confirm, prompt }}>
      {children}
      {toast && <div className={'toast ' + toast.type} role="status">{toast.msg}</div>}
      {dlg && <Dialog dlg={dlg} close={close} />}
    </UiCtx.Provider>
  );
}
function Dialog({ dlg, close }) {
  const [val, setVal] = useState(dlg.initial || '');
  const [err, setErr] = useState('');
  const submit = () => {
    if (dlg.kind === 'prompt') {
      if (dlg.required && !val.trim()) return setErr('Wajib diisi.');
      if (dlg.minLength && val.trim().length < dlg.minLength) return setErr(`Minimal ${dlg.minLength} karakter.`);
      return close(val.trim());
    }
    close(true);
  };
  return (
    <div className="overlay" onClick={() => close(dlg.kind === 'prompt' ? null : false)}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <h3>{dlg.title}</h3>
        {dlg.text && <p style={{ marginTop: -6, color: '#64748b' }}>{dlg.text}</p>}
        {dlg.kind === 'prompt' && (
          <Field label={dlg.label}>
            {dlg.multiline
              ? <textarea className="input" value={val} onChange={(e) => setVal(e.target.value)} autoFocus />
              : <input className="input" type={dlg.type || 'text'} value={val} onChange={(e) => setVal(e.target.value)} autoFocus />}
            {err && <div className="hint" style={{ color: '#dc2626' }}>{err}</div>}
          </Field>
        )}
        <div className="btnRow">
          <button className="btn ghost" onClick={() => close(dlg.kind === 'prompt' ? null : false)}>Batal</button>
          <button className={'btn ' + (dlg.danger ? 'danger' : '')} onClick={submit}>{dlg.okText || 'Ya'}</button>
        </div>
      </div>
    </div>
  );
}

// Lembar form (bottom sheet) untuk form yang lebih panjang
export function Sheet({ title, onClose, children }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}><div className="grab" /><h3>{title}</h3>{children}</div>
    </div>
  );
}
