// persistent state: settings, token, saved repos + collections, history, watches
import { uid } from './util.js';

const P = 'ghf2_';
export const bus = new EventTarget();
export const emit = (n, d) => bus.dispatchEvent(new CustomEvent(n, { detail: d }));
export const on = (n, fn) => { bus.addEventListener(n, fn); return () => bus.removeEventListener(n, fn); };

export const store = {
  get(k, d) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(P + k); } catch {} },
};

export const DEFAULTS = { theme: 'arcade', accent: '', motion: true, perPage: 12, view: 'grid', notify: false, particles: true, sound: false, music: false, mascot: true, me: '' };
export const settings = { ...DEFAULTS, ...store.get('settings', {}) };
export function saveSettings(patch = {}) {
  Object.assign(settings, patch);
  store.set('settings', settings);
  emit('settings');
}

// token: tab-only by default. "remember" keeps it in localStorage (user opt-in).
export const token = {
  get() { try { return sessionStorage.getItem(P + 'tok') || localStorage.getItem(P + 'tok') || ''; } catch { return ''; } },
  remembered() { try { return !!localStorage.getItem(P + 'tok'); } catch { return false; } },
  set(v, remember = false) {
    try {
      sessionStorage.removeItem(P + 'tok'); localStorage.removeItem(P + 'tok');
      if (v) (remember ? localStorage : sessionStorage).setItem(P + 'tok', v);
    } catch {}
    emit('token');
  },
  valid: v => /^[\w.-]{8,255}$/.test(v || ''),
};

// ── library: collections + saved repos ────────────────────────────
export const FAV = 'fav';
const lib = store.get('lib', null) || { collections: [{ id: FAV, name: 'Favorites', emoji: '⭐' }], items: {} };
if (!lib.collections.some(c => c.id === FAV)) lib.collections.unshift({ id: FAV, name: 'Favorites', emoji: '⭐' });

function migrate() {
  if (store.get('migrated')) return;
  try {
    const old = JSON.parse(localStorage.getItem('ghf_favs') || '[]');
    for (const f of old) {
      if (!f || !f.full_name || lib.items[f.full_name]) continue;
      lib.items[f.full_name] = { full_name: f.full_name, html_url: f.html_url || `https://github.com/${f.full_name}`,
        description: f.description || '', language: '', stars: f.stars || 0, avatar: f.owner || '',
        col: FAV, tags: [], note: '', added: Date.now() };
    }
    const oh = JSON.parse(localStorage.getItem('ghf_hist') || '[]');
    if (Array.isArray(oh) && !store.get('hist')) store.set('hist', oh.slice(0, 50));
  } catch {}
  store.set('migrated', 1);
}
migrate();

const persist = () => { store.set('lib', lib); emit('lib'); };
export const library = lib;
export const isSaved = fn => !!lib.items[fn];
export function saveRepo(r, col = FAV) {
  const fn = r.full_name;
  if (lib.items[fn]) { lib.items[fn].col = col; persist(); return lib.items[fn]; }
  lib.items[fn] = { full_name: fn, html_url: r.html_url || `https://github.com/${fn}`,
    description: r.description || '', language: r.language || '', stars: r.stargazers_count ?? r.stars ?? 0,
    avatar: r.owner?.avatar_url || r.avatar || '', col, tags: [], note: '', added: Date.now() };
  persist();
  return lib.items[fn];
}
export function unsave(fn) { delete lib.items[fn]; persist(); }
export function patchItem(fn, patch) { if (lib.items[fn]) { Object.assign(lib.items[fn], patch); persist(); } }
export function addCollection(name, emoji = '📁') {
  const c = { id: uid(), name: String(name).trim().slice(0, 40) || 'Untitled', emoji };
  lib.collections.push(c); persist(); return c;
}
export function renameCollection(id, name, emoji) {
  const c = lib.collections.find(x => x.id === id);
  if (c) { c.name = name.trim().slice(0, 40) || c.name; if (emoji) c.emoji = emoji; persist(); }
}
export function removeCollection(id) {
  if (id === FAV) return;
  lib.collections = lib.collections.filter(c => c.id !== id);
  for (const it of Object.values(lib.items)) if (it.col === id) it.col = FAV;
  persist();
}
export const allTags = () => {
  const n = {};
  for (const it of Object.values(lib.items)) for (const t of it.tags || []) n[t] = (n[t] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1]);
};
export function importLibrary(data) {
  let added = 0;
  if (!data || typeof data !== 'object') throw new Error('not a ghfind export');
  const cols = Array.isArray(data.collections) ? data.collections : [];
  for (const c of cols) if (c && c.id && c.name && !lib.collections.some(x => x.id === c.id))
    lib.collections.push({ id: String(c.id).slice(0, 20), name: String(c.name).slice(0, 40), emoji: String(c.emoji || '📁').slice(0, 4) });
  const items = Array.isArray(data.items) ? data.items : Object.values(data.items || {});
  for (const it of items) {
    if (!it || !/^[\w.-]+\/[\w.-]+$/.test(it.full_name || '') || lib.items[it.full_name]) continue;
    lib.items[it.full_name] = {
      full_name: it.full_name, html_url: `https://github.com/${it.full_name}`,
      description: String(it.description || '').slice(0, 300), language: String(it.language || '').slice(0, 30),
      stars: +it.stars || 0, avatar: /^https:\/\/avatars\.githubusercontent\.com\//.test(it.avatar || '') ? it.avatar : '',
      col: lib.collections.some(c => c.id === it.col) ? it.col : FAV,
      tags: (it.tags || []).map(t => String(t).slice(0, 24)).slice(0, 12), note: String(it.note || '').slice(0, 2000),
      added: +it.added || Date.now() };
    added++;
  }
  persist();
  return added;
}

// ── history + watches ─────────────────────────────────────────────
export const history = {
  list: () => store.get('hist', []),
  push(entry) {
    const key = JSON.stringify(entry);
    const l = [entry, ...history.list().filter(e => JSON.stringify(e) !== key)].slice(0, 40);
    store.set('hist', l);
  },
  clear: () => store.del('hist'),
};

export const selection = new Set();   // repos ticked for compare/bulk, not persisted
export const selEmit = () => emit('selection');

// ── read-later queue ──────────────────────────────────────────────
export const readlist = {
  list: () => store.get('readlist', []),
  has: fn => readlist.list().some(x => x.fn === fn),
  add(fn) { const l = readlist.list(); if (!l.some(x => x.fn === fn)) { l.unshift({ fn, added: Date.now(), done: false }); store.set('readlist', l.slice(0, 200)); emit('readlist'); return true; } return false; },
  remove(fn) { store.set('readlist', readlist.list().filter(x => x.fn !== fn)); emit('readlist'); },
  done(fn, v = true) { const l = readlist.list(); const x = l.find(i => i.fn === fn); if (x) { x.done = v; store.set('readlist', l); emit('readlist'); } },
};
