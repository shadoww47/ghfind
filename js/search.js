// search view: repositories, people/orgs, code, issues/PRs
import { h, clear, $, fmt, fmtFull, countUp, isoDaysAgo, langColor, toast, copy, debounce } from './util.js';
import { gh, hasToken } from './api.js';
import { settings, saveSettings, history, store, selection, on } from './store.js';
import { parse, href, setParams, go } from './router.js';
import { chips, pager, skeleton, empty, errorBox, field, stagger } from './ui.js';
import { repoCard, userCard, issueCard, codeCard } from './cards.js';
import { saveAs } from './exporter.js';
import { addWatch } from './alerts.js';
import { track, noteLang } from './game.js';

const MODES = {
  repos:  { label: 'Repositories', icon: '📦', path: '/search/repositories', sorts: [['', 'Best match'], ['stars', 'Stars'], ['forks', 'Forks'], ['updated', 'Recently updated'], ['help-wanted-issues', 'Help wanted']] },
  users:  { label: 'People & orgs', icon: '👥', path: '/search/users', sorts: [['', 'Best match'], ['followers', 'Followers'], ['repositories', 'Repos'], ['joined', 'Joined']] },
  code:   { label: 'Code', icon: '🧬', path: '/search/code', sorts: [['', 'Best match'], ['indexed', 'Recently indexed']] },
  issues: { label: 'Issues & PRs', icon: '🐛', path: '/search/issues', sorts: [['', 'Best match'], ['comments', 'Most comments'], ['reactions', 'Reactions'], ['created', 'Newest'], ['updated', 'Recently updated']] },
};
const LANGS = [['', 'any'], ['lua', 'Lua'], ['python', 'Python'], ['rust', 'Rust'], ['go', 'Go'], ['javascript', 'JS'], ['typescript', 'TS'], ['c', 'C'], ['c++', 'C++'], ['zig', 'Zig']];
const NUM = (a, unit = '') => [['', 'any'], ...a.map(n => [String(n), (n >= 1000 ? n / 1000 + 'k' : n) + '+' + unit])];

const FILTERS = {
  repos: [
    { k: 'l', label: 'Language', opts: LANGS, custom: true },
    { k: 'st', label: 'Stars', opts: NUM([10, 100, 1000, 10000]) },
    { k: 'fk', label: 'Forks', opts: NUM([10, 100, 1000]) },
    { k: 'ag', label: 'Pushed within', opts: [['', 'any'], ['7', '7d'], ['30', '30d'], ['90', '90d'], ['365', '1y']] },
    { k: 'lic', label: 'License', opts: [['', 'any'], ['mit', 'MIT'], ['apache-2.0', 'Apache-2'], ['gpl-3.0', 'GPL-3'], ['bsd-3-clause', 'BSD-3'], ['isc', 'ISC'], ['unlicense', 'Unlicense']] },
    { k: 'tp', label: 'Topics', text: 'cli, tui' },
    { k: 'ar', label: 'Archived', opts: [['', 'hide'], ['only', 'only'], ['any', 'show']] },
  ],
  users: [
    { k: 'ty', label: 'Type', opts: [['', 'any'], ['user', 'people'], ['org', 'orgs']] },
    { k: 'fo', label: 'Followers', opts: NUM([10, 100, 1000, 10000]) },
    { k: 'l', label: 'Language', opts: LANGS, custom: true },
    { k: 'lo', label: 'Location', text: 'Berlin' },
  ],
  code: [
    { k: 'sc', label: 'Scope (required)', text: 'repo:owner/name  or  user:name', wide: true },
    { k: 'l', label: 'Language', opts: LANGS, custom: true },
    { k: 'ex', label: 'Extension', text: 'lua' },
  ],
  issues: [
    { k: 'is', label: 'Kind', opts: [['', 'issues'], ['pr', 'pull requests']] },
    { k: 'ss', label: 'State', opts: [['', 'any'], ['open', 'open'], ['closed', 'closed']] },
    { k: 'lb', label: 'Label', text: 'good first issue' },
    { k: 'l', label: 'Language', opts: LANGS, custom: true },
  ],
};

const clean = s => String(s || '').replace(/[\r\n"]/g, ' ').trim();
const word = s => clean(s).replace(/[^\w.+#-]/g, '');

export function buildQuery(mode, p) {
  const g = k => p.get(k) || '';
  let q = clean(g('q'));
  const lang = word(g('l'));
  const add = s => { q += ' ' + s; };
  if (mode === 'repos') {
    if (lang) add('language:' + lang);
    if (+g('st')) add('stars:>=' + +g('st'));
    if (+g('fk')) add('forks:>=' + +g('fk'));
    if (+g('ag')) add('pushed:>' + isoDaysAgo(+g('ag')));
    if (g('lic')) add('license:' + word(g('lic')));
    for (const t of g('tp').split(/[,\s]+/).map(word).filter(Boolean)) add('topic:' + t);
    const ar = g('ar'); if (ar === 'only') add('archived:true'); else if (ar !== 'any') add('archived:false');
  } else if (mode === 'users') {
    if (g('ty')) add('type:' + (g('ty') === 'org' ? 'org' : 'user'));
    if (+g('fo')) add('followers:>=' + +g('fo'));
    if (lang) add('language:' + lang);
    if (clean(g('lo'))) add(`location:"${clean(g('lo'))}"`);
  } else if (mode === 'code') {
    if (lang) add('language:' + lang);
    if (word(g('ex'))) add('extension:' + word(g('ex')));
    for (const t of g('sc').split(/\s+/)) if (/^(repo|user|org|path|filename|extension):[\w./-]+$/.test(t)) add(t);
  } else {
    add(g('is') === 'pr' ? 'is:pr' : 'is:issue');
    if (g('ss')) add('state:' + g('ss'));
    if (clean(g('lb'))) add(`label:"${clean(g('lb'))}"`);
    if (lang) add('language:' + lang);
  }
  return q.trim();
}

export function activeCount(mode, p) {
  return FILTERS[mode].filter(f => p.get(f.k)).length + (p.get('sr') ? 1 : 0);
}

export async function runSearch(mode, p, signal) {
  const per = settings.perPage, page = Math.max(1, +p.get('pg') || 1);
  const q = buildQuery(mode, p);
  const params = { q, per_page: per, page };
  const sr = p.get('sr');
  if (sr && MODES[mode].sorts.some(s => s[0] === sr)) { params.sort = sr; params.order = 'desc'; }
  const accept = mode === 'code' ? 'application/vnd.github.text-match+json' : undefined;
  const { data } = await gh(MODES[mode].path, { params, accept, signal });
  const total = data.total_count || 0;
  return { items: data.items || [], total, pages: Math.max(1, Math.ceil(Math.min(total, 1000) / per)), page, q };
}

const IDEAS = ['tui file manager', 'neovim plugin', 'static site generator', 'rust cli', 'self hosted', 'game engine', 'lua http server', 'dotfiles'];

export function searchView(root, ctx) {
  const p = ctx.params;
  const mode = MODES[p.get('m')] ? p.get('m') : 'repos';
  const M = MODES[mode];
  const q = p.get('q') || '';
  let ac, alive = true;
  const set = (u, push) => setParams({ ...u, pg: u.pg ?? '' }, { push });
  const view = h('div.view.search');

  // mode tabs
  const modeBar = h('div.modes', Object.entries(MODES).map(([k, m]) =>
    h('button.mode', { class: k === mode ? 'on' : '', onclick: () => { store.set('mode', k); setParams({ m: k === 'repos' ? '' : k, sr: '', pg: '' }); } }, h('span', m.icon), m.label)));

  // filter panel
  const fl = FILTERS[mode];
  const nActive = activeCount(mode, p);
  const panel = h('div.filters', { hidden: !(nActive > 0 || store.get('fopen', true)) },
    fl.map(f => f.opts
      ? field(f.label, chips(f.opts, p.get(f.k) || '', v => set({ [f.k]: v }), { custom: f.custom, ph: 'other' }))
      : field(f.label, (() => {
        const i = h('input.txt', { type: 'text', placeholder: f.text, value: p.get(f.k) || '', maxlength: 80, class: f.wide ? 'wide' : '' });
        const commit = () => { if (i.value.trim() !== (p.get(f.k) || '')) set({ [f.k]: i.value.trim() }); };
        i.addEventListener('keydown', e => { if (e.key === 'Enter') commit(); });
        i.addEventListener('blur', commit);
        return i;
      })())),
    field('Sort', chips(M.sorts, p.get('sr') || '', v => set({ sr: v }))));
  const filterBtn = h('button.btn.sm', { onclick: () => { panel.hidden = !panel.hidden; store.set('fopen', !panel.hidden); } },
    '⚙ Filters', nActive ? h('span.count', String(nActive)) : null);

  const out = h('div.results');
  view.append(modeBar);

  if (!q) {
    view.append(hero(mode), h('div.filterbar', filterBtn), panel);
    root.append(view);
    loadTeaser(view);
    return () => { alive = false; };
  }

  const bar = h('div.resbar');
  view.append(h('div.filterbar', filterBtn,
    h('button.btn.sm', { onclick: () => { setParams({ l: '', st: '', fk: '', ag: '', lic: '', tp: '', ar: '', ty: '', fo: '', lo: '', sc: '', ex: '', is: '', ss: '', lb: '', sr: '', pg: '' }); } }, '✕ Reset')), panel, bar, out);
  root.append(view);

  async function load() {
    if (ac) ac.abort(); ac = new AbortController();
    clear(out).append(skeleton(Math.min(settings.perPage, 9), settings.view === 'list' ? 'list' : ''));
    clear(bar);
    if (mode === 'code' && !hasToken()) {
      clear(out).append(empty('🔑', 'Code search needs a token', 'GitHub only allows code search for signed-in requests. A classic token with no scopes is enough.', h('a.btn.primary', { href: '#/settings' }, 'Add a token')));
      return;
    }
    if (mode === 'code' && !/(^|\s)(repo|user|org):/.test(p.get('sc') || '')) {
      clear(out).append(empty('🎯', 'Add a scope for code search', 'GitHub requires repo:owner/name, user:name or org:name. Type one in the Scope filter above.'));
      panel.hidden = false;
      return;
    }
    try {
      const r = await runSearch(mode, p, ac.signal);
      if (!alive) return;
      history.push({ q, m: mode }); track('search', (mode + q).toLowerCase()); if (p.get('l')) noteLang(p.get('l'));
      draw(r);
    } catch (e) {
      if (e.name === 'AbortError' || !alive) return;
      clear(out).append(errorBox(e, load));
    }
  }

  function draw(r) {
    clear(out); clear(bar);
    const n = h('b', '0');
    const list = settings.view === 'list';
    bar.append(
      h('div.rescount', n, ' results', r.total > 1000 ? h('span.dim', ' (first 1000 shown)') : null),
      h('span.grow'),
      mode === 'repos' && h('button.btn.sm', { title: 'Get notified about new matches', onclick: () => {
        const w = addWatch({ q, mode: 'repos', params: Object.fromEntries(p) });
        toast('🔔 watching this search', 'ok'); go('alerts'); return w; } }, '🔔 Watch'),
      h('button.btn.sm', { onclick: async () => { await copy(location.href, 'link copied'); } }, '🔗 Share'),
      mode === 'repos' && r.items.length && exportMenu(r.items),
      h('button.iconbtn', { title: 'Grid / list', 'aria-label': 'toggle layout', onclick: () => { saveSettings({ view: list ? 'grid' : 'list' }); draw(r); } }, list ? '▦' : '☰'));
    countUp(n, r.total, 700, fmtFull);

    if (!r.items.length) {
      out.append(empty('🔭', 'Nothing found', 'Try fewer filters or different words.', h('button.btn', { onclick: () => setParams({ l: '', st: '', fk: '', ag: '', lic: '', tp: '', ar: '', ty: '', fo: '', lo: '', sc: '', ex: '', ss: '', lb: '', pg: '' }) }, 'Clear filters')));
      return;
    }
    if (mode === 'repos') out.append(langStats(r.items, l => set({ l: l.toLowerCase() })));
    const grid = h('div.grid', { class: list ? 'list' : '' });
    const onTopic = t => set({ tp: t });
    for (const it of r.items) {
      grid.append(mode === 'repos' ? repoCard(it, { onTopic }) : mode === 'users' ? userCard(it) : mode === 'code' ? codeCard(it) : issueCard(it));
    }
    stagger(grid);
    out.append(grid, pager(r.page, r.pages, pg => { set({ pg: pg === 1 ? '' : String(pg) }, true); scrollTo({ top: 0, behavior: 'smooth' }); }));
  }

  load();
  return () => { alive = false; if (ac) ac.abort(); };
}

function exportMenu(items) {
  const sel = () => selection.size ? items.filter(i => selection.has(i.full_name)) : items;
  const name = 'ghfind-results';
  return h('div.split',
    h('button.btn.sm', { onclick: () => { saveAs.csv(sel(), name); toast('CSV downloaded'); } }, '⬇ CSV'),
    h('button.btn.sm', { onclick: () => { saveAs.md(sel(), name, 'ghfind results'); toast('Markdown downloaded'); } }, 'MD'),
    h('button.btn.sm', { onclick: () => { saveAs.json(sel(), name); toast('JSON downloaded'); } }, 'JSON'));
}

function langStats(items, onPick) {
  const c = {};
  for (const r of items) { const l = r.language || 'Other'; c[l] = (c[l] || 0) + 1; }
  const entries = Object.entries(c).sort((a, b) => b[1] - a[1]);
  if (entries.length < 2) return h('span');
  return h('div.langbar', entries.map(([l, n]) =>
    h('button.stat', { disabled: l === 'Other', onclick: () => onPick(l) }, h('i.dot', { style: { background: langColor(l) } }), l, h('b', String(n)))));
}

function hero(mode) {
  const rec = history.list().slice(0, 8);
  return h('section.hero',
    h('h1.title', h('span.grad', 'Find'), ' the repo', h('br'), 'you didn’t know existed'),
    h('p.sub', 'Search repositories, people, code and issues. Save finds into collections, watch searches and dig into any repo without leaving this page.'),
    h('div.cta', h('a.btn.primary.lg', { href: '#/discover' }, '🎬 Open the Discover feed'), h('button.btn.lg', { onclick: () => document.getElementById('askme').click() }, '✨ Ask me'), h('a.btn.lg', { href: '#/fame' }, '👑 Hall of Fame')),
    h('div.ideas', IDEAS.map(i => h('button.idea', { onclick: () => setParams({ q: i, m: mode === 'repos' ? '' : mode }, { push: true }) }, i))),
    rec.length ? h('div.recent', h('span.dim', 'Recent'), rec.map(e => {
      const q = typeof e === 'string' ? e : e.q, m = typeof e === 'string' ? 'repos' : e.m;
      return h('a.idea.ghost', { href: href('search', { q, m: m === 'repos' ? '' : m }) }, q);
    })) : null,
    h('div#teaser.teaser'));
}

async function loadTeaser(view) {
  const t = $('#teaser', view);
  if (!t) return;
  try {
    const { data } = await gh('/search/repositories', { params: { q: `created:>${isoDaysAgo(7)} stars:>20`, sort: 'stars', order: 'desc', per_page: 6 } });
    if (!t.isConnected || !data.items?.length) return;
    t.append(h('div.teaser-h', h('b', '🔥 Rising this week'), h('a', { href: '#/trending' }, 'See all →')),
      h('div.teaser-g', data.items.map(r => h('a.mini', { href: href(['repo', ...r.full_name.split('/')]) },
        h('b', r.full_name), h('span.dim', '★ ' + fmt(r.stargazers_count) + (r.language ? ' · ' + r.language : ''))))));
  } catch { /* teaser is optional */ }
}
