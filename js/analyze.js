// developer analyzer: activity, languages, top repositories, and a side-by-side comparison
import { h, clear, fmt, fmtFull, dateStr, langColor, copy, toast, countUp } from './util.js';
import { gh } from './api.js';
import { href, setParams, go } from './router.js';
import { donut, hbars } from './charts.js';
import { avatar, repoCard } from './cards.js';
import { errorBox, skeleton } from './ui.js';
import { icon } from './icons.js';

const day = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

export async function profileOf(login) {
  const [{ data: u }, repos, ev] = await Promise.all([
    gh('/users/' + login),
    gh(`/users/${login}/repos`, { params: { per_page: 100, sort: 'pushed', type: 'owner' } }).then(r => r.data).catch(() => []),
    Promise.all([1, 2, 3].map(p => gh(`/users/${login}/events/public`, { params: { per_page: 100, page: p } }).then(r => r.data).catch(() => []))).then(a => a.flat()),
  ]);
  const own = repos.filter(r => !r.fork);
  const langCount = {};
  for (const r of own) if (r.language) langCount[r.language] = (langCount[r.language] || 0) + 1;
  const days = {};
  for (const e of ev) { const d = day(e.created_at); days[d] = (days[d] || 0) + 1; }
  let streak = 0, longest = 0, run = 0;
  for (let i = 0; i < 90; i++) { const d = new Date(); d.setDate(d.getDate() - i); if (days[day(d)]) { run++; longest = Math.max(longest, run); } else { if (i > 0 && !streak) streak = run; run = 0; } }
  if (!streak) streak = run;
  const types = {};
  for (const e of ev) { const t = e.type.replace('Event', ''); types[t] = (types[t] || 0) + 1; }
  return { u, repos, own, events: ev, days, activeDays: Object.keys(days).length, streak, longest, langCount, types,
    topLangs: Object.entries(langCount).sort((a, b) => b[1] - a[1]).map(x => x[0]),
    stars: own.reduce((a, r) => a + r.stargazers_count, 0), forks: own.reduce((a, r) => a + r.forks_count, 0) };
}

export function analyzeView(root, ctx) {
  const login = ctx.parts[0], vs = (ctx.params.get('vs') || '').replace(/[^\w-]/g, '');
  const view = h('div.view.analyze');
  root.append(view);
  if (!login) {
    const inp = h('input.txt.big', { placeholder: 'GitHub username, for example torvalds', maxlength: 39, 'aria-label': 'username' });
    const run = () => { const v = inp.value.trim().replace(/^@/, ''); if (/^[\w-]{1,39}$/.test(v)) go(['analyze', v]); else toast('Enter a valid username'); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    view.append(h('header.pagehead', h('h1', 'Developer analyzer'), h('p.sub', 'Activity, languages, top repositories and recent events for any public GitHub profile.')),
      h('div.row', inp, h('button.btn.primary.lg', { onclick: run }, 'Analyze')),
      h('div.ideas', ['torvalds', 'gaearon', 'sindresorhus', 'tj', 'antirez', 'yyx990803'].map(n => h('a.idea', { href: href(['analyze', n]) }, '@' + n))));
    return;
  }
  let alive = true;
  view.append(skeleton(2));
  (async () => {
    try {
      const d = await profileOf(login);
      const d2 = vs ? await profileOf(vs).catch(() => null) : null;
      if (!alive) return;
      clear(view); draw(view, d, d2);
    } catch (e) { if (alive) clear(view).append(errorBox(e, () => location.reload())); }
  })();
  return () => { alive = false; };
}

function compareTable(a, b) {
  const rows = [['Repositories', d => d.u.public_repos], ['Stars on own repositories', d => d.stars], ['Forks', d => d.forks], ['Followers', d => d.u.followers], ['Active days, last 90', d => d.activeDays], ['Current streak, days', d => d.streak], ['Longest streak, days', d => d.longest], ['Languages used', d => d.topLangs.length]];
  return h('div.tablewrap', h('table.cmp', h('thead', h('tr', h('th'), h('th', h('a', { href: href(['analyze', a.u.login]) }, '@' + a.u.login)), h('th', h('a', { href: href(['analyze', b.u.login]) }, '@' + b.u.login)))),
    h('tbody', rows.map(([l, f]) => { const x = f(a), y = f(b); return h('tr', h('th', l), h('td', { class: x > y ? 'win' : '' }, fmtFull(x)), h('td', { class: y > x ? 'win' : '' }, fmtFull(y))); }))));
}

function draw(view, d, d2) {
  document.title = '@' + d.u.login + ' on ghfind';
  const heat = [];
  const today = new Date(); const start = new Date(today); start.setDate(start.getDate() - (13 * 7 + today.getDay()));
  for (let i = 0; i < 14 * 7; i++) { const x = new Date(start); x.setDate(start.getDate() + i); if (x > today) break; heat.push([day(x), d.days[day(x)] || 0]); }
  const max = Math.max(1, ...heat.map(x => x[1]));
  const vsInp = h('input.txt.sm', { placeholder: 'Compare with', value: d2?.u.login || '', 'aria-label': 'compare with' });
  vsInp.addEventListener('keydown', e => { if (e.key === 'Enter') setParams({ vs: vsInp.value.trim().replace(/^@/, '') }); });
  const tile = (ic, l, v) => { const n = h('b', '0'); countUp(n, v, 700); return h('div.tile', h('span.ti', icon(ic)), n, h('em', l)); };

  view.append(h('header.repohead',
    h('div.rh-top', avatar(d.u.avatar_url, 200, 'av xl'),
      h('div.grow', h('h1', d.u.name || d.u.login, h('span.dim', '  @' + d.u.login)), h('div.row.wrap', d.u.type === 'Organization' && h('span.badge', 'Organization'), d.u.location && h('span.badge', icon('location'), d.u.location), d.u.company && h('span.badge', icon('building'), d.u.company), h('span.badge', 'Joined ' + dateStr(d.u.created_at))),
        d.u.bio && h('p.lead', d.u.bio)),
      h('div.row.wrap', h('a.btn', { href: href(['user', d.u.login]) }, 'Repositories'), h('a.btn', { href: d.u.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'Open on GitHub', icon('external')))),
    h('div.row.wrap', h('button.btn', { onclick: () => copy(location.href, 'Link copied') }, icon('link'), 'Copy link'), vsInp, h('button.btn', { onclick: () => setParams({ vs: vsInp.value.trim().replace(/^@/, '') }) }, 'Compare'))),
    h('div.tiles.wide', tile('repo', 'repositories', d.u.public_repos), tile('star', 'stars on own repos', d.stars), tile('users', 'followers', d.u.followers), tile('calendar', 'active days, last 90', d.activeDays), tile('flame', 'current streak', d.streak), tile('clock', 'longest streak', d.longest)),
    d2 ? h('section.panel', h('h3', 'Side by side'), compareTable(d, d2)) : null,
    h('div.twocol',
      h('div.main',
        h('section.panel', h('h3', 'Activity, last 14 weeks'), h('p.dim', 'Based on GitHub’s public event feed, which covers roughly the last 90 days and 300 events.'),
          h('div.heat', heat.map(([dd, n]) => h('i', { title: `${dd}: ${n} events`, data: { lv: n === 0 ? 0 : Math.ceil((n / max) * 4) } })))),
        h('section.panel', h('h3', 'Recent events'), Object.keys(d.types).length ? hbars(Object.entries(d.types).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => ({ label: k.replace(/([A-Z])/g, ' $1').trim(), value: v, color: 'var(--a1)' }))) : h('p.dim', 'No recent public activity.')),
        h('section.panel', h('h3', 'Top repositories'), d.own.length ? h('div.grid', [...d.own].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 4).map(r => repoCard(r))) : h('p.dim', 'No public repositories.'))),
      h('aside.side',
        h('section.panel', h('h3', 'Languages'), d.topLangs.length ? h('div.row.wrap', donut(d.topLangs.slice(0, 8).map(l => ({ label: l, value: d.langCount[l], color: langColor(l) })), { size: 130, center: String(d.topLangs.length) }),
          h('div.langlegend', d.topLangs.slice(0, 8).map(l => h('span.stat', h('i.dot', { style: { background: langColor(l) } }), l, h('b', String(d.langCount[l])))))) : h('p.dim', 'No languages detected.')))));
}
