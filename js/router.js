// hash router:  #/name/part/part?key=value
export function parse() {
  const raw = location.hash.slice(1) || '/';
  const qi = raw.indexOf('?');
  const path = qi < 0 ? raw : raw.slice(0, qi);
  const params = new URLSearchParams(qi < 0 ? '' : raw.slice(qi + 1));
  const parts = path.split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  return { name: parts[0] || 'search', parts: parts.slice(1), params };
}

export function href(path, params) {
  const segs = (Array.isArray(path) ? path : String(path).split('/')).filter(Boolean).map(encodeURIComponent).join('/');
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) if (v !== '' && v != null) q.set(k, v);
  const s = q.toString();
  return '#/' + segs + (s ? '?' + s : '');
}

export const go = (path, params) => { location.hash = href(path, params); };

/** update query params of the current route without adding history entries */
export function setParams(updates, { push = false } = {}) {
  const { name, parts, params } = parse();
  for (const [k, v] of Object.entries(updates)) { if (v === '' || v == null) params.delete(k); else params.set(k, v); }
  const s = params.toString();
  const next = '#/' + [name, ...parts].map(encodeURIComponent).join('/') + (s ? '?' + s : '');
  if (push) location.hash = next;
  else { history.replaceState(null, '', next); dispatchEvent(new Event('ghf:route')); }
}
