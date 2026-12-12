// small DOM + formatting helpers shared by every view
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let textHook = null, attrHook = null;
export const setTextHook = f => { textHook = f; };
export const setAttrHook = f => { attrHook = f; };
const ATTR_STRIP = new Set(['title', 'aria-label', 'placeholder', 'alt']);

const SVGNS = 'http://www.w3.org/2000/svg';
const SVG_TAGS = new Set(['svg', 'g', 'path', 'circle', 'rect', 'line', 'text', 'defs',
  'linearGradient', 'stop', 'title', 'polyline', 'polygon', 'clipPath']);

// h('div.card#id', {class, style, onclick, data, ...attrs}, ...children)
// children are always inserted as text nodes or Nodes, never as HTML.
export function h(sel, props, ...kids) {
  const m = String(sel).match(/^([A-Za-z][\w]*)((?:[.#][\w-]+)*)$/);
  const tag = m ? m[1] : 'div';
  const el = SVG_TAGS.has(tag) ? document.createElementNS(SVGNS, tag) : document.createElement(tag);
  const classes = [];
  if (m && m[2]) for (const t of m[2].match(/[.#][\w-]+/g)) {
    if (t[0] === '.') classes.push(t.slice(1)); else el.id = t.slice(1);
  }
  if (props != null && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) {
    kids.unshift(props); props = null;
  }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') classes.push(...String(v).split(/\s+/).filter(Boolean));
    else if (k === 'style') {
      if (typeof v === 'string') el.style.cssText = v;
      else for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; }
    }
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value' && !SVG_TAGS.has(tag)) el.value = v;
    else el.setAttribute(k, v === true ? '' : (attrHook && ATTR_STRIP.has(k) && typeof v === 'string' ? attrHook(v) : v));
  }
  if (classes.length) el.setAttribute('class', classes.join(' '));
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else {
      const t = textHook ? textHook(String(k)) : String(k);
      if (Array.isArray(t)) add(el, t); else el.appendChild(document.createTextNode(t));
    }
  }
}
// make el.append()/prepend() behave like h(): flatten arrays, skip null/false
Element.prototype.append = function (...kids) { add(this, kids); };
Element.prototype.prepend = function (...kids) { const f = document.createDocumentFragment(); add(f, kids); this.insertBefore(f, this.firstChild); };
export const frag = (...kids) => { const f = document.createDocumentFragment(); add(f, kids); return f; };
export const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

export const fmt = n => Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(+n || 0);
export const fmtFull = n => (+n || 0).toLocaleString('en');
export const kb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' GB' : n >= 1024 ? (n / 1024).toFixed(1) + ' MB' : n + ' KB';
export const bytes = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n >= 1024 ? (n / 1024).toFixed(1) + ' KB' : n + ' B';
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const isoDaysAgo = d => new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
export const validFn = s => /^[\w.-]+\/[\w.-]+$/.test(s || '');

export function timeAgo(iso) {
  const t = new Date(iso).getTime();
  if (!t) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  const u = [[31536000, 'y'], [2592000, 'mo'], [604800, 'w'], [86400, 'd'], [3600, 'h'], [60, 'm']];
  for (const [n, l] of u) if (s >= n) return Math.floor(s / n) + l + ' ago';
  return 'just now';
}
export const dateStr = iso => iso ? new Date(iso).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' }) : '';

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export function toast(msg, kind = '') {
  let box = $('#toasts');
  if (!box) { box = h('div#toasts', { 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div.toast', { class: kind }, msg);
  box.append(t);
  requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 2400);
}

export async function copy(text, msg = 'copied') {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = h('textarea', { style: 'position:fixed;opacity:0' }, text);
    document.body.append(ta); ta.select();
    try { document.execCommand('copy'); } catch {}
    ta.remove();
  }
  toast(msg, 'ok');
}

export function download(name, text, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const motionOn = () => document.documentElement.dataset.motion !== 'off';

export function countUp(el, to, ms = 900, f = fmt) {
  to = +to || 0;
  if (!motionOn() || to < 20) { el.textContent = f(to); return; }
  const t0 = performance.now();
  const step = t => {
    const p = Math.min(1, (t - t0) / ms);
    el.textContent = f(Math.round(to * (1 - Math.pow(1 - p, 3))));
    if (p < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const LANG = {
  JavaScript: '#f7df1e', TypeScript: '#3178c6', Python: '#3776ab', Rust: '#ff7043', Go: '#00add8',
  Lua: '#5c6bff', C: '#8a9099', 'C++': '#f34b7d', 'C#': '#9b4f96', Java: '#e76f00', Kotlin: '#a97bff',
  Swift: '#fa7343', Ruby: '#cc342d', PHP: '#8892bf', Zig: '#f7a41d', Dart: '#00b4ab', Shell: '#4eaa25',
  HTML: '#e34c26', CSS: '#7c4dff', Vue: '#41b883', Svelte: '#ff3e00', Nix: '#7ebae4', 'Vim Script': '#199f4b',
  Haskell: '#a07de8', Elixir: '#8e5cc4', Scala: '#dc322f', Jupyter: '#f37626', 'Jupyter Notebook': '#f37626'
};
export function langColor(l) {
  if (!l) return '#8a8fb0';
  if (LANG[l]) return LANG[l];
  let x = 0; for (const c of l) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${x % 360} 80% 60%)`;
}

export const hexOk = c => /^[0-9a-f]{6}$/i.test(c || '');
export const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function csvCell(v) {
  let s = Array.isArray(v) ? v.join(' ') : String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;           // block spreadsheet formula injection
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// tiny syntax colouring, good enough for a preview pane
const KW = new Set(('function return if else for while do break continue const let var class new import export from default ' +
  'async await try catch finally throw switch case in of typeof this null true false undefined def lambda elif pass ' +
  'with as yield self None True False fn pub mut impl struct enum trait use mod match let loop where type interface ' +
  'package func go defer chan range select local then end nil and or not repeat until void int long char float double ' +
  'static public private protected extends implements namespace using string bool').split(' '));
export function highlight(code, name = '') {
  if (code.length > 60000) return [document.createTextNode(code)];
  const hash = /\.(py|rb|sh|bash|zsh|ya?ml|toml|conf|mk|r|pl)$|^(Makefile|Dockerfile)$/i.test(name);
  const dash = /\.(lua|sql|hs)$/i.test(name);
  const re = new RegExp(
    (hash ? '(#[^\\n]*)' : dash ? '(--[^\\n]*)' : '(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)') +
    '|("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)|\\b(\\d[\\d_.]*)\\b|\\b([A-Za-z_]\\w*)\\b', 'g');
  const out = []; let last = 0, m;
  while ((m = re.exec(code))) {
    if (m.index > last) out.push(document.createTextNode(code.slice(last, m.index)));
    const cls = m[1] ? 'tk-c' : m[2] ? 'tk-s' : m[3] ? 'tk-n' : KW.has(m[4]) ? 'tk-k' : null;
    out.push(cls ? h('span', { class: cls }, m[0]) : document.createTextNode(m[0]));
    last = re.lastIndex;
  }
  if (last < code.length) out.push(document.createTextNode(code.slice(last)));
  return out;
}
