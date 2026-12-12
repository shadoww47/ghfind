// command palette (Ctrl/Cmd+K), keyboard shortcuts and the help sheet
import { h, $, $$, clear, copy, toast, download } from './util.js';
import { settings, saveSettings, library, history, selection, selEmit, on } from './store.js';
import { THEMES, applyTheme } from './theme.js';
import { go, href } from './router.js';
import { modal } from './ui.js';
import { openAskMe } from './askme.js';
import { icon, iconNames } from './icons.js';
import { toJSON } from './exporter.js';

const NAV = [['Home', 'home', 'home'], ['Search', 'search', 'search'], ['Discover feed', 'discover', 'play-circle'], ['Trending', 'trending', 'trending'], ['Top repositories by language', 'fame', 'star'], ['Awesome lists', 'awesome', 'book'], ['Reader', 'read', 'bookmark'], ['Developer analyzer', 'analyze', 'user'], ['Dashboard', 'dashboard', 'chart'], ['Compare repositories', 'compare', 'scale'], ['Library', 'collections', 'library'], ['Alerts', 'alerts', 'bell'], ['Settings', 'settings', 'gear']];

function commands() {
  const c = [];
  for (const [l, p, i] of NAV) c.push({ icon: i, label: 'Go to ' + l, run: () => go(p) });
  c.push({ icon: 'sparkle', label: 'Personalize my feed', run: () => openAskMe(() => go('discover', { t: 'foryou' })) });
  c.push({ icon: 'dice', label: 'Random repositories', run: () => go('discover', { t: 'random' }) });
  c.push({ icon: 'gem', label: 'Hidden gems', run: () => go('discover', { t: 'gems' }) });
  for (const [k, t] of Object.entries(THEMES)) c.push({ icon: '🎨', label: 'Theme: ' + t.name, run: () => { saveSettings({ theme: k }); applyTheme(); } });
  c.push({ icon: '🎞', label: (settings.motion ? 'Turn off' : 'Turn on') + ' animations', run: () => { saveSettings({ motion: !settings.motion }); applyTheme(); } });
  c.push({ icon: '🔗', label: 'Copy link to this page', run: () => copy(location.href, 'link copied') });
  c.push({ icon: '⬇', label: 'Download library backup (JSON)', run: () => download('ghfind-library.json', toJSON(Object.values(library.items), { collections: library.collections }), 'application/json') });
  c.push({ icon: '⌨️', label: 'Keyboard shortcuts', run: help });
  for (const it of Object.values(library.items).slice(0, 40)) c.push({ icon: '★', label: it.full_name, hint: 'saved', run: () => go(['repo', ...it.full_name.split('/')]) });
  for (const e of history.list().slice(0, 10)) { const q = typeof e === 'string' ? e : e.q; c.push({ icon: '🕘', label: q, hint: 'recent search', run: () => go('search', { q, m: e.m && e.m !== 'repos' ? e.m : '' }) }); }
  return c;
}

const score = (q, s) => {
  s = s.toLowerCase(); q = q.toLowerCase();
  if (!q) return 1;
  if (s.includes(q)) return 100 - s.indexOf(q);
  let i = 0; for (const ch of s) if (ch === q[i]) i++;
  return i === q.length ? 10 : 0;
};

export function openPalette() {
  const all = commands();
  let sel = 0, shown = all;
  const input = h('input.txt.big', { placeholder: 'Type a command, repo or search', 'aria-label': 'command palette' });
  const list = h('div.cmdlist', { role: 'listbox' });
  const m = modal(h('div', input, list), { title: '⌘ Command palette' });
  const draw = () => {
    clear(list);
    shown.slice(0, 12).forEach((c, i) => list.append(h('button.cmd', { class: i === sel ? 'on' : '', role: 'option', onclick: () => { m.close(); c.run(); } },
      h('span.ci', iconNames().includes(c.icon) ? icon(c.icon) : c.icon), h('b', c.label), c.hint && h('em', c.hint))));
    if (input.value.trim()) list.append(h('button.cmd', { class: shown.length === 0 ? 'on' : '', onclick: () => { m.close(); go('search', { q: input.value.trim() }); } }, h('span', '🔎'), h('b', `Search GitHub for “${input.value.trim()}”`)));
  };
  input.addEventListener('input', () => {
    shown = all.map(c => [score(input.value.trim(), c.label), c]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    sel = 0; draw();
  });
  input.addEventListener('keydown', e => {
    const n = Math.min(12, shown.length);
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(1, n); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + Math.max(1, n)) % Math.max(1, n); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); const c = shown[sel]; m.close(); if (c) c.run(); else if (input.value.trim()) go('search', { q: input.value.trim() }); }
  });
  draw();
}

export function help() {
  const row = (k, d) => h('div.kv', h('span', d), h('kbd', k));
  modal(h('div.twocol.even',
    h('div', h('h4', 'Anywhere'), row('Ctrl or Cmd, K', 'Command palette'), row('/', 'Focus search'), row('?', 'This sheet'), row('g d', 'Discover'), row('g s', 'Search'), row('g t', 'Trending'), row('g h', 'Top by language'), row('g l', 'Library'), row('g a', 'Alerts')),
    h('div', h('h4', 'Lists'), row('j and k', 'Next and previous'), row('Enter', 'Open'), row('f', 'Save'), row('x', 'Select for compare'), h('h4', 'Discover feed'), row('Down or j', 'Next repo'), row('Up or k', 'Previous'), row('s or double click', 'Save'), row('o', 'Open repo'))), { title: 'Keyboard shortcuts', wide: true });
}

export function initKeys() {
  let pending = 0, t;
  const MAP = { d: 'discover', s: 'search', t: 'trending', h: 'fame', l: 'collections', a: 'alerts', c: 'compare', ',': 'settings' };
  addEventListener('keydown', e => {
    const typing = e.target.closest?.('input,textarea,select,[contenteditable]');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal')) return;
    if (pending) { pending = 0; clearTimeout(t); if (MAP[e.key]) { e.preventDefault(); go(MAP[e.key]); return; } }
    if (e.key === 'g') { pending = 1; t = setTimeout(() => pending = 0, 900); return; }
    if (e.key === '/') { e.preventDefault(); $('#gq')?.focus(); return; }
    if (e.key === '?') { help(); return; }
    if (document.querySelector('.feed')) return;           // the feed has its own keys
    const items = $$('.res');
    if (!items.length) return;
    let i = items.findIndex(x => x.classList.contains('kfocus'));
    const focus = n => { items.forEach(x => x.classList.remove('kfocus')); const el = items[Math.max(0, Math.min(items.length - 1, n))]; el.classList.add('kfocus'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    if (e.key === 'j') focus(i + 1); else if (e.key === 'k') focus(i < 0 ? 0 : i - 1);
    else if (i >= 0 && e.key === 'Enter') items[i].querySelector('.open')?.click();
    else if (i >= 0 && e.key === 'f') items[i].querySelector('.savebtn')?.click();
    else if (i >= 0 && e.key === 'x') items[i].querySelector('.selbox')?.click();
  });
}
