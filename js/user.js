import { h, clear, fmt, fmtFull, dateStr, langColor, countUp, validFn } from './util.js';
import { gh } from './api.js';
import { href, setParams } from './router.js';
import { avatar, repoCard } from './cards.js';
import { donut, hbars } from './charts.js';
import { errorBox, empty, chips, skeleton, field } from './ui.js';

export function userView(root, ctx) {
  const login = ctx.parts[0];
  const view = h('div.view.user');
  root.append(view);
  if (!/^[\w-]{1,39}$/.test(login || '')) { view.append(empty('🤷', 'Not a valid user name')); return; }
  let alive = true;
  view.append(skeleton(1));
  (async () => {
    try {
      const { data: u } = await gh('/users/' + login);
      const [repos, orgs] = await Promise.all([
        gh(`/users/${login}/repos`, { params: { per_page: 100, sort: 'pushed', type: 'owner' } }).then(r => r.data).catch(() => []),
        u.type === 'User' ? gh(`/users/${login}/orgs`).then(r => r.data).catch(() => []) : gh(`/orgs/${login}/public_members`, { params: { per_page: 12 } }).then(r => r.data).catch(() => []),
      ]);
      if (!alive) return;
      clear(view);
      draw(view, u, repos.filter(r => !r.fork || true), orgs, ctx);
    } catch (e) { if (alive) clear(view).append(errorBox(e, () => location.reload())); }
  })();
  return () => { alive = false; };
}

function draw(view, u, repos, side, ctx) {
  const sort = ctx.params.get('s') || 'stars', showForks = ctx.params.get('f') === '1';
  const own = repos.filter(r => showForks || !r.fork);
  const totalStars = repos.filter(r => !r.fork).reduce((a, r) => a + r.stargazers_count, 0);
  const lang = {};
  for (const r of repos) if (r.language && !r.fork) lang[r.language] = (lang[r.language] || 0) + 1;
  const ent = Object.entries(lang).sort((a, b) => b[1] - a[1]);
  const sorted = [...own].sort(sort === 'updated' ? (a, b) => new Date(b.pushed_at) - new Date(a.pushed_at) : sort === 'name' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => b.stargazers_count - a.stargazers_count);
  const tile = (icon, label, v) => { const n = h('b', '0'); countUp(n, v, 900); return h('div.tile', h('span.ti', icon), n, h('em', label)); };
  document.title = u.login + ' on ghfind';
  view.append(h('header.repohead', h('div.rh-top', avatar(u.avatar_url, 200, 'av xl'),
    h('div.grow', h('h1', u.name || u.login, h('span.dim', u.name ? '  @' + u.login : '')), u.type === 'Organization' && h('span.badge', 'organization'),
      u.bio && h('p.lead', u.bio),
      h('div.meta', u.location && h('span.m', '📍 ' + u.location), u.company && h('span.m', '🏢 ' + u.company), u.blog && /^https?:\/\//.test(u.blog) && h('a.m', { href: u.blog, target: '_blank', rel: 'noopener noreferrer' }, '🌐 ' + u.blog.replace(/^https?:\/\//, '')),
        h('span.m', 'joined ' + dateStr(u.created_at)))),
    h('a.btn.primary', { href: u.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub ↗'))),
    h('div.tiles.wide', tile('📦', 'repos', u.public_repos), tile('★', 'stars earned', totalStars), tile('👥', 'followers', u.followers), tile('➕', 'following', u.following || 0)),
    h('div.twocol',
      h('div.main', h('div.filters.open', field('Sort', chips([['stars', 'Stars'], ['updated', 'Recent'], ['name', 'Name']], sort, v => setParams({ s: v === 'stars' ? '' : v }))),
        field('Forks', chips([['', 'hide'], ['1', 'show']], showForks ? '1' : '', v => setParams({ f: v })))),
        sorted.length ? h('div.grid', sorted.slice(0, 30).map(r => repoCard(r, { onTopic: t => { location.hash = href('search', { q: 'topic:' + t }); } }))) : empty('📭', 'No public repositories')),
      h('aside.side', ent.length ? h('div.panel', h('h3', 'Languages'), h('div.row.wrap', donut(ent.slice(0, 8).map(([k, v]) => ({ label: k, value: v, color: langColor(k) })), { size: 140, center: String(ent.length) }),
        hbars(ent.slice(0, 8).map(([k, v]) => ({ label: k, value: v, color: langColor(k), sub: v + ' repos' }))))) : null,
        side.length ? h('div.panel', h('h3', u.type === 'User' ? 'Organizations' : 'Public members'), h('div.avatars', side.map(o => h('a', { href: href(['user', o.login]), title: o.login }, avatar(o.avatar_url, 96, 'av lg'))))) : null)));
}
