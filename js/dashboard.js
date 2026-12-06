// personal dashboard: my repos, release feed, issue radar, library growth (public data only)
import { h, clear, fmt, timeAgo, toast, validFn } from './util.js';
import { gh } from './api.js';
import { settings, saveSettings, library, store } from './store.js';
import { href, go } from './router.js';
import { avatar } from './cards.js';
import { errorBox, empty } from './ui.js';

async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); } }));
  return out;
}
const section = (title, sub) => { const body = h('div'); return { body, el: h('section.panel', h('h3', title), sub && h('p.dim', sub), body) }; };

export function dashboardView(root) {
  const view = h('div.view.dashboard');
  root.append(view);
  const me = settings.me;
  if (!me) {
    const inp = h('input.txt.big', { placeholder: 'your GitHub username', maxlength: 39, 'aria-label': 'your username' });
    const ok = () => { const v = inp.value.trim().replace(/^@/, ''); if (/^[\w-]{1,39}$/.test(v)) { saveSettings({ me: v }); location.reload(); } else toast('enter a valid username'); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    view.append(h('header.pagehead', h('h1', '📊 ', h('span.grad', 'Dashboard')), h('p.sub', 'Track your repositories, new releases of projects you follow, and your open issues. It only reads public GitHub data, and your username is stored in this browser.')),
      h('div.row', inp, h('button.btn.primary.lg', { onclick: ok }, 'Start ▶')));
    return;
  }
  let alive = true;
  view.append(h('header.pagehead', h('h1', '📊 ', h('span.grad', 'Dashboard')), h('div.row.wrap', h('span.dim', 'Showing public data for @' + me), h('a.btn.sm', { href: href(['analyze', me]) }, '🧬 My dev card'),
    h('button.btn.sm', { onclick: () => { saveSettings({ me: '' }); location.reload(); } }, 'Change user'))));

  const snap = section('🧑‍💻 Snapshot'), mine = section('📦 My repositories', 'Sorted by what needs attention first.'),
    rel = section('🚀 Release feed', 'Latest releases from your saved and starred repos.'), radar = section('🎯 Issue radar'), grow = section('📈 Library growth', 'Stars gained since you saved each repo.');
  view.append(snap.el, h('div.twocol.even', rel.el, radar.el), mine.el, grow.el);

  (async () => {
    try {
      const [{ data: u }, { data: repos }] = await Promise.all([gh('/users/' + me), gh(`/users/${me}/repos`, { params: { per_page: 100, sort: 'pushed', type: 'owner' } })]);
      if (!alive) return;
      const own = repos.filter(r => !r.fork), stars = own.reduce((a, r) => a + r.stargazers_count, 0), issues = own.reduce((a, r) => a + r.open_issues_count, 0);
      snap.body.append(h('div.tiles.wide', ...[['📦', 'repos', u.public_repos], ['★', 'stars', stars], ['👥', 'followers', u.followers], ['❗', 'open issues', issues]].map(([i, l, v]) => h('div.tile', h('span.ti', i), h('b', fmt(v)), h('em', l)))));
      const score = r => (r.open_issues_count * 2) + ((Date.now() - new Date(r.pushed_at)) / 864e5 > 180 ? 50 : 0) + (r.license ? 0 : 20) + (r.description ? 0 : 10);
      const rows = [...own].sort((a, b) => score(b) - score(a)).slice(0, 12);
      mine.body.append(rows.length ? h('div.tablewrap', h('table.cmp', h('thead', h('tr', ['Repo', '★', 'Issues', 'Pushed', 'Notes'].map(t => h('th', t)))),
        h('tbody', rows.map(r => { const stale = (Date.now() - new Date(r.pushed_at)) / 864e5 > 180, notes = [stale && 'stale', !r.license && 'no license', !r.description && 'no description', r.archived && 'archived'].filter(Boolean);
          return h('tr', h('td', h('a', { href: href(['repo', ...r.full_name.split('/')]) }, r.name)), h('td', fmt(r.stargazers_count)), h('td', String(r.open_issues_count)), h('td', timeAgo(r.pushed_at)), h('td', notes.length ? h('span.errtxt', notes.join(', ')) : h('span.okk', '✓ healthy'))); })))) : empty('📭', 'No public repositories yet'));
    } catch (e) { if (alive) snap.body.append(errorBox(e, () => location.reload())); }
  })();

  // issue radar (2 search calls)
  (async () => {
    try {
      const run = q => gh('/search/issues', { params: { q, sort: 'updated', order: 'desc', per_page: 6 } }).then(r => r.data);
      const [a, b] = await Promise.all([run(`author:${me} is:pr is:open`), run(`involves:${me} is:issue is:open -author:${me}`)]);
      if (!alive) return;
      const list = (title, d) => h('div', h('h4', `${title} (${fmt(d.total_count)})`), d.items.length ? d.items.map(i => h('a.feeditem', { href: i.html_url, target: '_blank', rel: 'noopener noreferrer' }, h('b', i.title), h('span.dim', ` ${(i.repository_url || '').split('/repos/')[1] || ''} · ${timeAgo(i.updated_at)}`))) : h('p.dim', 'All clear ✓'));
      radar.body.append(list('My open pull requests', a), list('Issues that involve me', b));
    } catch (e) { if (alive) radar.body.append(h('p.dim', e.message)); }
  })();

  // release feed (explicit, because it uses many requests)
  const runRel = async btn => {
    btn.disabled = true; btn.textContent = 'checking…';
    try {
      let names = Object.keys(library.items).slice(0, 15);
      try { const { data } = await gh(`/users/${me}/starred`, { params: { per_page: 20 } }); names = [...new Set([...names, ...data.map(r => r.full_name)])].slice(0, 30); } catch { /* starred is optional */ }
      const res = await pool(names, 4, fn => gh(`/repos/${fn}/releases`, { params: { per_page: 1 } }).then(r => ({ fn, r: r.data[0] })));
      if (!alive) return;
      const seen = store.get('relseen', {}), list = res.filter(x => x && x.r).sort((a, b) => new Date(b.r.published_at) - new Date(a.r.published_at)).slice(0, 12);
      clear(rel.body);
      if (!list.length) return rel.body.append(h('p.dim', 'No releases found for your saved or starred repos.'));
      rel.body.append(h('div.row.wrap', h('button.btn.sm', { onclick: () => { const m = {}; list.forEach(x => m[x.fn] = x.r.tag_name); store.set('relseen', { ...seen, ...m }); toast('marked as seen'); runRel(btn); } }, 'Mark all seen')),
        list.map(x => h('a.feeditem', { href: x.r.html_url, target: '_blank', rel: 'noopener noreferrer' }, seen[x.fn] !== x.r.tag_name && h('span.badge.glow', 'NEW'), ' ', h('b', x.fn), h('span.dim', ` ${x.r.tag_name} · ${timeAgo(x.r.published_at)}`))));
    } catch (e) { rel.body.append(h('p.dim', e.message)); }
    btn.disabled = false; btn.textContent = 'Check again';
  };
  const rb = h('button.btn.primary', { onclick: e => runRel(e.currentTarget) }, 'Check releases (~30 requests)');
  rel.body.append(rb);

  const gb = h('button.btn.primary', { onclick: async e => {
    e.currentTarget.disabled = true;
    const items = Object.values(library.items).slice(0, 12);
    const res = await pool(items, 4, it => gh('/repos/' + it.full_name).then(r => ({ it, now: r.data.stargazers_count })));
    if (!alive) return; clear(grow.body);
    const rows = res.filter(Boolean).map(x => ({ ...x, d: x.now - (x.it.stars || 0) })).sort((a, b) => b.d - a.d);
    grow.body.append(rows.length ? rows.map(x => h('div.kv', h('a', { href: href(['repo', ...x.it.full_name.split('/')]) }, x.it.full_name), h('b', { class: x.d > 0 ? 'okk' : 'dim' }, (x.d > 0 ? '▲ +' : '') + fmt(x.d) + '  (★ ' + fmt(x.now) + ')'))) : h('p.dim', 'Save some repos first.'));
  } }, Object.keys(library.items).length ? 'Check growth' : 'Save repos to track them');
  gb.disabled = !Object.keys(library.items).length;
  grow.body.append(gb);
  return () => { alive = false; };
}
