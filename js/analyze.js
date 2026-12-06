// developer analyzer: RPG attributes, activity heatmap, share card, duel
import { h, clear, fmt, fmtFull, dateStr, langColor, copy, toast, countUp } from './util.js';
import { gh } from './api.js';
import { href, setParams, go } from './router.js';
import { radar, donut, hbars } from './charts.js';
import { devAttrs, devClass, devRarity } from './power.js';
import { devCardCanvas, savePng, RCOL } from './share.js';
import { avatar, repoCard } from './cards.js';
import { errorBox, empty, skeleton } from './ui.js';
import { track } from './game.js';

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
  const activeDays = Object.keys(days).length;
  let streak = 0, longest = 0, run = 0;
  for (let i = 0; i < 90; i++) { const d = new Date(); d.setDate(d.getDate() - i); if (days[day(d)]) { run++; longest = Math.max(longest, run); } else { if (i > 0 && !streak) streak = run; run = 0; } }
  if (!streak) streak = run;
  const topLangs = Object.entries(langCount).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const attrs = devAttrs({ u, repos, events: ev, activeDays, langs: topLangs.length });
  const types = {};
  for (const e of ev) { const t = e.type.replace('Event', ''); types[t] = (types[t] || 0) + 1; }
  return { u, repos, own, events: ev, days, activeDays, streak, longest, langCount, topLangs, attrs, types,
    stars: own.reduce((a, r) => a + r.stargazers_count, 0), forks: own.reduce((a, r) => a + r.forks_count, 0), cls: devClass(attrs), rarity: devRarity(attrs) };
}

export function analyzeView(root, ctx) {
  const login = ctx.parts[0], vs = (ctx.params.get('vs') || '').replace(/[^\w-]/g, '');
  const view = h('div.view.analyze');
  root.append(view);
  if (!login) {
    const inp = h('input.txt.big', { placeholder: 'GitHub username, e.g. torvalds', maxlength: 39, 'aria-label': 'username' });
    const run = () => { const v = inp.value.trim().replace(/^@/, ''); if (/^[\w-]{1,39}$/.test(v)) go(['analyze', v]); else toast('enter a valid username'); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    view.append(h('header.pagehead', h('h1', '🧬 ', h('span.grad', 'Developer analyzer')), h('p.sub', 'Turn any public profile into an RPG character sheet: attributes, class, activity heatmap and a shareable card.')),
      h('div.row', inp, h('button.btn.primary.lg', { onclick: run }, 'Analyze ▶')),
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
      clear(view); draw(view, d, d2); track('analyze', login.toLowerCase());
    } catch (e) { if (alive) clear(view).append(errorBox(e, () => location.reload())); }
  })();
  return () => { alive = false; };
}

function draw(view, d, d2) {
  const [ac] = RCOL[d.rarity.id];
  document.title = '@' + d.u.login + ' · ghfind';
  const heat = [];
  const today = new Date(); const start = new Date(today); start.setDate(start.getDate() - (13 * 7 + today.getDay()));
  for (let i = 0; i < 14 * 7; i++) { const x = new Date(start); x.setDate(start.getDate() + i); if (x > today) break; heat.push([day(x), d.days[day(x)] || 0]); }
  const max = Math.max(1, ...heat.map(x => x[1]));
  const vsInp = h('input.txt.sm', { placeholder: 'duel: username', value: d2?.u.login || '', 'aria-label': 'duel opponent' });
  vsInp.addEventListener('keydown', e => { if (e.key === 'Enter') setParams({ vs: vsInp.value.trim().replace(/^@/, '') }); });
  const tile = (i, l, v) => { const n = h('b', '0'); countUp(n, v, 900); return h('div.tile', h('span.ti', i), n, h('em', l)); };
  const series = [{ name: d.u.login, color: ac, values: d.attrs }];
  if (d2) series.push({ name: d2.u.login, color: '#ff3d9a', values: d2.attrs });

  view.append(h('header.repohead.rarity', { class: 'r-' + d.rarity.id },
    h('div.rh-top', avatar(d.u.avatar_url, 200, 'av xl'),
      h('div.grow', h('h1', d.u.name || d.u.login, h('span.dim', '  @' + d.u.login)), h('div.row.wrap', h('span.badge.glow', 'Class: ' + d.cls), h('span.badge', d.rarity.id + ' · dev score ' + d.rarity.score), d.u.location && h('span.badge', '📍 ' + d.u.location)),
        d.u.bio && h('p.lead', d.u.bio)),
      h('div.row.wrap', h('a.btn', { href: href(['user', d.u.login]) }, 'Repos'), h('a.btn', { href: d.u.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub ↗'))),
    h('div.row.wrap',
      h('button.btn.primary', { onclick: async e => { const btn = e.currentTarget; btn.disabled = true; savePng(await devCardCanvas(d), `ghfind-${d.u.login}`); toast('card saved', 'ok'); track('share', 'dev' + d.u.login); btn.disabled = false; } }, '🖼 Download share card'),
      h('button.btn', { onclick: () => copy(location.href, 'link copied') }, '🔗 Copy link'), vsInp, h('button.btn', { onclick: () => setParams({ vs: vsInp.value.trim().replace(/^@/, '') }) }, '⚔ Duel'))),
    h('div.tiles.wide', tile('📦', 'repos', d.u.public_repos), tile('★', 'stars earned', d.stars), tile('👥', 'followers', d.u.followers), tile('📅', 'active days (90d)', d.activeDays), tile('🔥', 'current streak', d.streak), tile('⚡', 'longest streak', d.longest)),
    h('div.twocol',
      h('div.main',
        h('section.panel', h('h3', '🗓 Activity, last 14 weeks'), h('p.dim', 'From GitHub’s public event feed (it covers about the last 90 days and 300 events).'),
          h('div.heat', heat.map(([dd, n]) => h('i', { title: `${dd}: ${n} events`, style: { '--lv': n === 0 ? 0 : Math.ceil((n / max) * 4) } })))),
        h('section.panel', h('h3', '🎯 What they do'), Object.keys(d.types).length ? hbars(Object.entries(d.types).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => ({ label: k.replace(/([A-Z])/g, ' $1').trim(), value: v, color: 'var(--a3)' }))) : h('p.dim', 'No recent public activity.')),
        h('section.panel', h('h3', '⭐ Top repositories'), d.own.length ? h('div.grid', [...d.own].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 4).map(r => repoCard(r))) : h('p.dim', 'No public repositories.'))),
      h('aside.side',
        h('section.panel', h('h3', '🧙 Character sheet'), h('div.center', radar(series, { size: 300 })),
          d2 ? h('p.dim', `${d.u.login} ${d.rarity.score >= d2.rarity.score ? 'wins' : 'loses'} the duel: ${d.rarity.score} vs ${d2.rarity.score} dev score.`) : null,
          hbars(Object.entries(d.attrs).map(([k, v]) => ({ label: k, value: v, color: ac, sub: String(v) })))),
        h('section.panel', h('h3', '🧬 Languages'), d.topLangs.length ? h('div.row.wrap', donut(d.topLangs.slice(0, 8).map(l => ({ label: l, value: d.langCount[l], color: langColor(l) })), { size: 130, center: String(d.topLangs.length) }),
          h('div.langlegend', d.topLangs.slice(0, 8).map(l => h('span.stat', h('i.dot', { style: { background: langColor(l) } }), l, h('b', String(d.langCount[l])))))) : h('p.dim', 'No languages detected.')))));
}
