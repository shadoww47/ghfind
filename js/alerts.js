// saved-search alerts. They run while a ghfind tab is open (no server involved).
import { h, clear, timeAgo, toast, uid, isoDaysAgo } from './util.js';
import { store, emit, settings, saveSettings, on } from './store.js';
import { gh, rate } from './api.js';
import { href } from './router.js';
import { empty, field, confirmBox } from './ui.js';
import { track } from './game.js';

const KEY = 'watches';
export const getWatches = () => store.get(KEY, []);
const put = w => { store.set(KEY, w); emit('watches'); };
export const unreadTotal = () => getWatches().reduce((a, w) => a + (w.unread || 0), 0);

export function addWatch({ q, params = {}, every = 15, track: mode = 'new' }) {
  const list = getWatches();
  const keep = {};
  for (const k of ['l', 'st', 'fk', 'ag', 'lic', 'tp', 'ar', 'sr']) if (params[k]) keep[k] = params[k];
  const w = { id: uid(), q: String(q).slice(0, 100), params: keep, every, track: mode, enabled: true,
    created: Date.now(), baseline: isoDaysAgo(0), last: 0, seen: [], feed: [], unread: 0 };
  list.unshift(w); put(list.slice(0, 20)); track('watch', w.q.toLowerCase());
  setTimeout(() => runWatch(w.id), 300);
  return w;
}

async function runWatch(id) {
  const list = getWatches();
  const w = list.find(x => x.id === id);
  if (!w) return;
  const { buildQuery } = await import('./search.js');
  const p = new URLSearchParams({ ...w.params, q: w.q });
  let q = buildQuery('repos', p);
  if (w.track === 'new') q += ` created:>=${w.baseline}`;
  try {
    const { data } = await gh('/search/repositories', { params: { q, per_page: 30, sort: w.params.sr || '', order: w.params.sr ? 'desc' : '' }, fresh: true });
    const items = data.items || [];
    const seen = new Set(w.seen);
    const fresh = items.filter(r => !seen.has(r.full_name));
    if (w.last && fresh.length) {
      w.feed = [...fresh.map(r => ({ fn: r.full_name, d: r.description || '', s: r.stargazers_count, l: r.language || '', t: Date.now() })), ...w.feed].slice(0, 60);
      w.unread = (w.unread || 0) + fresh.length;
      toast(`🔔 ${fresh.length} new for “${w.q}”`, 'ok');
      if (settings.notify && 'Notification' in window && Notification.permission === 'granted') {
        try { new Notification('ghfind: ' + w.q, { body: fresh.slice(0, 3).map(r => r.full_name).join(', '), icon: 'assets/icon-192.png' }); } catch {}
      }
    }
    for (const r of items) seen.add(r.full_name);
    w.seen = [...seen].slice(-600);
    w.last = Date.now(); w.error = '';
  } catch (e) { w.error = e.message; w.last = Date.now(); }
  put(list);
}

let timer;
async function tick() {
  for (const w of getWatches()) {
    if (!w.enabled || Date.now() - w.last < w.every * 60000) continue;
    if (rate.search && rate.search.remaining < 3 && Date.now() < rate.search.reset) return;
    await runWatch(w.id);
    await new Promise(r => setTimeout(r, 1500));
  }
}
export function startAlerts() {
  clearInterval(timer);
  timer = setInterval(tick, 30000);
  setTimeout(tick, 4000);
}

export function alertsView(root) {
  const view = h('div.view.alerts');
  const body = h('div');
  view.append(h('header.pagehead', h('h1', h('span.grad', 'Alerts')),
    h('p.sub', 'Watch a search and get told when something new matches. Checks run while this tab is open, nothing is sent to any server.')), body);
  root.append(view);

  const draw = () => {
    clear(body);
    const list = getWatches();
    const notifyOn = settings.notify && 'Notification' in window && Notification.permission === 'granted';
    body.append(h('div.row.wrap',
      'Notification' in window && h('button.btn', { onclick: async () => {
        if (notifyOn) { saveSettings({ notify: false }); }
        else { const r = await Notification.requestPermission(); saveSettings({ notify: r === 'granted' }); if (r !== 'granted') toast('permission was not granted'); }
        draw(); } }, notifyOn ? '🔔 Browser notifications on' : '🔕 Enable browser notifications'),
      list.some(w => w.unread) && h('button.btn', { onclick: () => { const l = getWatches(); l.forEach(w => w.unread = 0); put(l); } }, 'Mark all read')));

    const q = h('input.txt', { placeholder: 'e.g. neovim plugin', maxlength: 100 });
    const l = h('input.txt.sm', { placeholder: 'language (optional)', maxlength: 30 });
    const ev = h('select', [[5, '5 min'], [15, '15 min'], [30, '30 min'], [60, '1 hour']].map(([v, t]) => h('option', { value: v, selected: v === 15 }, t)));
    const tr = h('select', h('option', { value: 'new' }, 'only brand-new repos'), h('option', { value: 'any' }, 'anything entering the top 30'));
    const add = () => {
      if (!q.value.trim()) return toast('type a search first');
      addWatch({ q: q.value.trim(), params: { l: l.value.trim().toLowerCase() }, every: +ev.value, track: tr.value });
      toast('🔔 watching', 'ok'); draw();
    };
    q.addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    body.append(h('section.panel', h('h3', 'New watch'), h('div.formgrid', field('Search', q), field('Language', l), field('Check every', ev), field('Notify about', tr)),
      h('div.row', h('button.btn.primary', { onclick: add }, '＋ Watch it'))));

    if (!list.length) { body.append(empty('📡', 'No watches yet', 'Add one above, or press “🔔 Watch” on any repository search.')); return; }
    for (const w of list) {
      body.append(h('section.panel.watch', { class: w.enabled ? '' : 'off' },
        h('div.row.between', h('div', h('h3', w.q, w.unread ? h('span.count', String(w.unread)) : null),
          h('div.dim', [w.params.l && 'lang: ' + w.params.l, w.track === 'new' ? 'new repos only' : 'top 30', 'every ' + w.every + ' min', w.last ? 'checked ' + timeAgo(new Date(w.last).toISOString()) : 'not checked yet'].filter(Boolean).join(' · '))),
          h('div.row',
            h('button.btn.sm', { onclick: async () => { await runWatch(w.id); draw(); toast('checked'); } }, '↻ Check now'),
            h('button.btn.sm', { onclick: () => { const x = getWatches(); const t = x.find(i => i.id === w.id); t.enabled = !t.enabled; put(x); draw(); } }, w.enabled ? 'Pause' : 'Resume'),
            h('a.btn.sm', { href: href('search', { q: w.q, l: w.params.l }) }, 'Open search'),
            h('button.btn.sm.danger', { onclick: async () => { if (await confirmBox(`Delete the watch “${w.q}”?`, 'Delete')) { put(getWatches().filter(i => i.id !== w.id)); draw(); } } }, '🗑'))),
        w.error && h('p.errtxt', '⚠ ' + w.error),
        w.feed.length ? h('div.feed', w.feed.slice(0, 8).map(f => h('a.feeditem', { href: href(['repo', ...f.fn.split('/')]) },
          h('b', f.fn), h('span.dim', ' ★ ' + f.s + (f.l ? ' · ' + f.l : '') + ' · ' + timeAgo(new Date(f.t).toISOString())), f.d && h('div.dim.clip', f.d)))) : h('p.dim', 'Nothing new yet.'),
        w.unread ? h('button.btn.sm', { onclick: () => { const x = getWatches(); x.find(i => i.id === w.id).unread = 0; put(x); draw(); } }, 'Mark read') : null));
    }
  };
  draw();
  const off = on('watches', () => { if (view.isConnected) draw(); });
  return off;
}
