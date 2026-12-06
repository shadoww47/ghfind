import { $, $$, h, clear, toast, timeAgo, copy, fmt, download } from './util.js';
import { settings, saveSettings, on, library, selection, selEmit, store, history } from './store.js';
import { parse, go, href } from './router.js';
import { applyTheme, firstRun } from './theme.js';
import { rate } from './api.js';
import { searchView } from './search.js';
import { trendingView } from './trending.js';
import { repoView } from './repo.js';
import { userView } from './user.js';
import { collectionsView, sharedView } from './collections.js';
import { alertsView, startAlerts, unreadTotal } from './alerts.js';
import { compareView } from './compare.js';
import { settingsView } from './settings.js';
import { discoverView } from './discover.js';
import { fameView } from './fame.js';
import { initKeys, openPalette } from './palette.js';
import { closePop, errorBox } from './ui.js';
import { openAskMe, getProfile } from './askme.js';
import { repoMap } from './cards.js';
import { saveAs } from './exporter.js';
import { saveRepo } from './store.js';
import { hubView } from './hub.js';
import { questsView } from './quests.js';
import { analyzeView } from './analyze.js';
import { battleView } from './battle.js';
import { tiersView } from './tiers.js';
import { awesomeView } from './awesome.js';
import { readerView } from './reader.js';
import { dashboardView } from './dashboard.js';
import { initGame } from './game.js';
import { initMascot } from './mascot.js';
import { initMusic } from './music.js';

const VIEWS = { hub: hubView, quests: questsView, analyze: analyzeView, battle: battleView, tiers: tiersView, awesome: awesomeView, read: readerView, reader: readerView, dashboard: dashboardView, search: searchView, trending: trendingView, repo: repoView, user: userView, collections: collectionsView, library: collectionsView,
  alerts: alertsView, compare: compareView, shared: sharedView, settings: settingsView, discover: discoverView, fame: fameView };
const NAVKEY = { library: 'collections' };

firstRun();
applyTheme();
on('settings', () => document.documentElement.dataset.motion = settings.motion ? 'on' : 'off');

const app = $('#app');
let cleanup = null, lastKey = '';

function render() {
  closePop();
  try { cleanup && cleanup(); } catch {}
  cleanup = null;
  const r = parse();
  const key = r.name + '/' + r.parts.join('/');
  const keep = key === lastKey ? scrollY : 0;
  lastKey = key;
  const view = VIEWS[r.name] || hubView;
  const page = h('div.page');
  clear(app).append(page);
  document.title = 'ghfind';
  document.body.classList.toggle('is-feed', r.name === 'discover');
  document.body.dataset.route = r.name;
  try { cleanup = view(page, { ...r }) || null; }
  catch (e) { console.error(e); page.append(errorBox({ message: e.message })); }
  const navName = NAVKEY[r.name] || r.name;
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === navName));
  const q = $('#gq');
  if (q && document.activeElement !== q) q.value = r.name === 'search' ? (r.params.get('q') || '') : '';
  const gm = $('#gmode'); if (gm && r.name === 'search') gm.value = r.params.get('m') || 'repos';
  scrollTo(0, keep);
}
addEventListener('hashchange', render);
addEventListener('ghf:route', render);

// header search
$('#gform').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('#gq').value.trim(), m = $('#gmode').value;
  if (q) go('search', { q, m: m === 'repos' ? '' : m });
});
$('#cmdk').addEventListener('click', openPalette);

// badges + rate meter
const syncBadges = () => {
  const n = Object.keys(library.items).length;
  $('#b-lib').textContent = n || '';
  const u = unreadTotal();
  $('#b-alerts').textContent = u || '';
  document.title = (u ? `(${u}) ` : '') + document.title.replace(/^\(\d+\)\s/, '');
};
on('lib', syncBadges); on('watches', syncBadges); syncBadges();
on('rate', () => {
  const c = rate.core, s = rate.search;
  const el = $('#rate');
  const low = (c && c.remaining < 10) || (s && s.remaining < 2);
  el.textContent = c ? `${c.remaining}/${c.limit}` : '';
  el.classList.toggle('low', !!low);
  const t = x => new Date(x.reset).toLocaleTimeString();
  el.title = [c && `core ${c.remaining}/${c.limit}, resets ${t(c)}`, s && `search ${s.remaining}/${s.limit}, resets ${t(s)}`].filter(Boolean).join('  ·  ');
});

// bulk bar for ticked repos
const bulk = $('#bulk');
const drawBulk = () => {
  clear(bulk);
  bulk.classList.toggle('on', selection.size > 0);
  if (!selection.size) return;
  const names = [...selection];
  const data = () => names.map(n => repoMap.get(n)).filter(Boolean);
  bulk.append(h('b', `${selection.size} selected`),
    h('button.btn.sm.primary', { disabled: selection.size < 2 || selection.size > 4, title: 'compare 2 to 4', onclick: () => go('compare', { r: names.slice(0, 4).join(',') }) }, '⚖ Compare'),
    h('button.btn.sm', { onclick: () => { names.forEach(n => { const r = repoMap.get(n); if (r) saveRepo(r); }); toast(`saved ${names.length}`, 'ok'); } }, '★ Save all'),
    h('button.btn.sm', { onclick: () => copy(names.map(n => 'https://github.com/' + n).join('\n'), 'URLs copied') }, '⎘ URLs'),
    h('button.btn.sm', { onclick: () => saveAs.csv(data(), 'ghfind-selection') }, '⬇ CSV'),
    h('button.btn.sm', { onclick: () => saveAs.md(data(), 'ghfind-selection', 'Selection') }, 'MD'),
    h('button.btn.sm', { onclick: () => { selection.clear(); $$('.selbox').forEach(c => c.checked = false); selEmit(); } }, '✕'));
};
on('selection', drawBulk);

// connection state
addEventListener('offline', () => { document.body.classList.add('offline'); toast('You are offline. Saved data still works.', 'err'); });
addEventListener('online', () => { document.body.classList.remove('offline'); toast('Back online', 'ok'); });
if (!navigator.onLine) document.body.classList.add('offline');

// install prompt + service worker
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__installPrompt = e; });
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

initGame();
initKeys();
startAlerts();
render();
initMascot();
initMusic();

// gentle nudge to take the quiz, once
if (!getProfile() && !store.get('askdismiss') && parse().name !== 'discover') {
  setTimeout(() => {
    if (document.querySelector('.modal') || getProfile()) return;
    const n = h('div.nudge', h('span', '✨ Want a feed tuned to you?'),
      h('button.btn.sm.primary', { onclick: () => { n.remove(); openAskMe(() => go('discover', { t: 'foryou' })); } }, 'Ask me'),
      h('button.btn.sm', { onclick: () => { store.set('askdismiss', 1); n.remove(); } }, 'Not now'));
    document.body.append(n);
    setTimeout(() => n.classList.add('on'), 30);
  }, 6000);
}
