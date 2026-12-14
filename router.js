// Router hash sederhana (tanpa library): #/surat/12?status=diajukan
import { useEffect, useState } from 'react';

function parse() {
  const h = (window.location.hash || '#/').slice(1) || '/';
  const [path, qs] = h.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export function useRoute() {
  const [r, setR] = useState(parse);
  useEffect(() => {
    const f = () => setR(parse());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}
export const go = (to, replace) => {
  if (replace) window.location.replace('#' + to); else window.location.hash = to;
};
export const back = () => (window.history.length > 1 ? window.history.back() : go('/'));

// routes: [[pola, Komponen], ...] pola mis. '/surat/:id'
export function matchRoute(routes, path) {
  for (const [pattern, Comp, roles] of routes) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    const m = re.exec(path);
    if (m) return { Comp, roles, params: Object.fromEntries(keys.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}
