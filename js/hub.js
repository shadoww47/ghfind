// home: the world map. Shows progress, today's quests and every area of the site.
import { h, clear, fmt, toast } from './util.js';
import { gh } from './api.js';
import { href, go } from './router.js';
import { G, levelInfo, titleFor, dailyQuests, questProgress, rarityOf, dayStr } from './game.js';
import { history } from './store.js';
import { repoCard } from './cards.js';
import { getProfile, openAskMe } from './askme.js';

const ZONES = [
  ['discover', '🎬', 'Discover', 'Swipe through repos like reels', '#/discover'], ['search', '🔎', 'Search', 'Repos, people, code, issues', '#/search'],
  ['trending', '🔥', 'Trending', 'What is hot right now', '#/trending'], ['fame', '👑', 'Hall of Fame', 'The No. 1 repo in every language', '#/fame'],
  ['awesome', '🌟', 'Awesome Lists', 'Curated treasure maps', '#/awesome', 1], ['read', '📖', 'Reader', 'README flash cards', '#/read', 1],
  ['battle', '⚔️', 'Repo Arena', 'Make two repos fight', '#/battle', 1], ['tiers', '🏆', 'Tier Lists', 'Rank your favorites S to D', '#/tiers', 1],
  ['analyze', '🧬', 'Dev Analyzer', 'An RPG sheet for any developer', '#/analyze', 1], ['dashboard', '📊', 'Dashboard', 'Your repos, releases, issues', '#/dashboard', 1],
  ['collections', '📚', 'Library', 'Collections, tags and notes', '#/collections'], ['alerts', '🔔', 'Alerts', 'Watch a search for new repos', '#/alerts'],
  ['quests', '🎯', 'Quests', 'XP, trophies, leaderboards', '#/quests', 1], ['compare', '⚖️', 'Compare', 'Repos side by side', '#/compare'],
];
const hashOf = s => { let x = 5; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };

export function hubView(root) {
  const view = h('div.view.hub');
  root.append(view);
  const li = levelInfo(), [, title, icon] = titleFor(li.level);
  const q = h('input.txt.big', { placeholder: 'Search GitHub…', 'aria-label': 'search GitHub' });
  q.addEventListener('keydown', e => { if (e.key === 'Enter' && q.value.trim()) go('search', { q: q.value.trim() }); });
  const rec = history.list().slice(0, 6);
  const day = h('div.rotd', h('h3', '🎁 Repo of the day'), h('div.skel.sk', { style: 'height:140px' }));

  view.append(h('section.hubtop',
    h('div.logo-big', h('span', 'GH'), h('span.y', 'FIND')), h('p.pressstart', 'PRESS START'),
    h('div.hubsearch', q, h('button.btn.primary.lg', { onclick: () => q.value.trim() ? go('search', { q: q.value.trim() }) : q.focus() }, 'GO ▶')),
    rec.length ? h('div.ideas', rec.map(e => { const t = typeof e === 'string' ? e : e.q; return h('a.idea.ghost', { href: href('search', { q: t, m: e.m && e.m !== 'repos' ? e.m : '' }) }, t); })) : null),
    h('section.hudrow',
      h('a.panel.lvlcard', { href: '#/quests' }, h('div.pc-emblem', icon, h('b', String(li.level))), h('div.grow', h('div.pc-title', title), h('div.xpbar.big', h('i', { style: { width: li.pct + '%' } }), h('span', `${li.cur}/${li.span} XP`)),
        h('div.dim', `🔥 ${G.streak} day streak · 🏅 ${Object.keys(G.badges).length} badges`))),
      h('div.panel.todayq', h('div.row.between', h('h3', '🎯 Today’s quests'), h('a', { href: '#/quests' }, 'all →')),
        dailyQuests().map(qq => { const p = questProgress(qq), done = !!G.daily.done[qq.id];
          return h('div.minique', { class: done ? 'done' : '' }, h('span', done ? '✔' : '○'), h('b', qq.text), h('div.bar', h('i', { style: { width: (p / qq.n) * 100 + '%' } })), h('em', `+${qq.xp}`)); }))),
    !getProfile() ? h('div.panel.callout', h('b', '✨ New here?'), ' Answer 4 quick questions and Byte will tune your Discover feed. ', h('button.btn.primary.sm', { onclick: () => openAskMe(() => go('discover', { t: 'foryou' })) }, 'Ask me')) : null,
    h('h2.zonehead', 'WORLD MAP'),
    h('div.zones', ZONES.map(([k, ic, name, tag, link, isNew]) => h('a.zone', { href: link, data: { z: k } }, isNew ? h('span.newtag', 'NEW') : null, h('span.zi', ic), h('b', name), h('small', tag)))),
    day);

  gh('/search/repositories', { params: { q: 'stars:>3000 pushed:>' + new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10) + ' archived:false', sort: 'stars', order: 'desc', per_page: 30, page: 1 + (hashOf(dayStr()) % 3) } }).then(({ data }) => {
    if (!day.isConnected || !data.items.length) return;
    const r = data.items[hashOf(dayStr()) % data.items.length];
    day.replaceChildren(h('h3', '🎁 Repo of the day · ' + rarityOf(r.stargazers_count).name), h('div.rotd-card', repoCard(r)));
  }).catch(() => { day.remove(); });
}
