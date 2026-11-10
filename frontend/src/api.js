// Pemanggil API + penyimpanan sesi. Token diperbarui otomatis (header X-Token) -> sesi 30 menit sejak aktivitas terakhir.
const BASE = import.meta.env.VITE_API_URL || '';
const KEY = 'sidak_token';
let memToken = null;

const store = {
  get() { try { return localStorage.getItem(KEY) || memToken; } catch { return memToken; } },
  set(t) { memToken = t; try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* abaikan */ } },
};
export const session = {
  get token() { return store.get(); },
  clear() { store.set(null); },
  save(t) { store.set(t); },
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(path, { method = 'GET', body, form, raw } = {}) {
  const headers = {};
  if (session.token) headers.Authorization = 'Bearer ' + session.token;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(BASE + path, { method, headers, body: payload }); }
  catch { throw new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda.'); }
  const fresh = res.headers.get('X-Token');
  if (fresh) session.save(fresh);
  if (!res.ok) {
    let msg = 'Terjadi kesalahan.';
    try { msg = (await res.json()).message || msg; } catch { /* bukan JSON */ }
    if (res.status === 401 && session.token && !path.startsWith('/api/auth/login')) onUnauthorized(msg);
    throw new Error(msg);
  }
  if (raw) return res;
  const ct = res.headers.get('content-type') || '';
  return ct.includes('json') ? res.json() : res;
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body: body || {} }),
  put: (p, body) => request(p, { method: 'PUT', body: body || {} }),
  del: (p) => request(p, { method: 'DELETE' }),
  upload: (p, form, method = 'POST') => request(p, { method, form }),
};

// Ambil berkas (PDF/Excel/gambar) dengan token, kembalikan Blob
export async function fetchBlob(path) {
  const res = await request(path, { raw: true });
  return res.blob();
}
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function openBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const w = window.open(url, '_blank');
  if (!w) saveBlob(blob, filename); // popup diblokir -> unduh saja
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
