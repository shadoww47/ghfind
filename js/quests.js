// player page: quests, trophies, stats, leaderboards
import { h, clear, fmt, fmtFull, timeAgo, dateStr } from './util.js';
import { G, levelInfo, titleFor, dailyQuests, weeklyQuests, questProgress, BADGES, dayStr, need } from './game.js';
import { setParams, href } from './router.js';
import { tabs, empty } from './ui.js';
import { gh } from './api.js';
import { avatar } from './cards.js';
import { isoDaysAgo } from './util.js';

export function questsView(root, ctx) {
  const tab = ['quests', 'trophies', 'stats', 'boards'].includes(ctx.params.get('tab')) ? ctx.params.get('tab') : 'quests';
  const view = h('div.view.quests');
  root.append(view);
  const li = levelInfo(), [, title, icon] = titleFor(li.level);
  view.append(h('section.playercard',
    h('div.pc-emblem', icon, h('b', String(li.level))),
    h('div.grow', h('div.pc-title', title), h('h1', 'Level ' + li.level),
      h('div.xpbar.big', h('i', { style: { width: li.pct + '%' } }), h('span', `${li.cur} / ${li.span} XP`)),
      h('p.dim', `${fmtFull(G.xp)} XP total · ${li.span - li.cur} XP to level ${li.level + 1}`)),
    h('div.pc-stats', h('div', h('b', '🔥 ' + G.streak), h('em', 'day streak')), h('div', h('b', '🏅 ' + Object.keys(G.badges).length + '/' + BADGES.length), h('em', 'badges')), h('div', h('b', '📅 ' + G.days), h('em', 'days played')))),
    tabs([['quests', '🎯 Quests'], ['trophies', '🏅 Trophies'], ['stats', '📊 Stats'], ['boards', '🏆 Leaderboards']], tab, k => setParams({ tab: k === 'quests' ? '' : k })));
  const body = h('div.tabbody'); view.append(body);
  ({ quests, trophies, stats, boards })[tab](body);
}

function questCard(q, scope) {
  const done = !!G[scope].done[q.id], p = questProgress(q, scope);
  return h('div.quest', { class: done ? 'done' : '' }, h('div.q-main', h('b', q.text), h('div.bar', h('i', { style: { width: (p / q.n) * 100 + '%' } })), h('small.dim', `${p} / ${q.n}`)),
    h('div.q-rw', done ? h('span.stamp', 'DONE') : h('span', '+' + q.xp), h('em', 'XP')));
}

function quests(body) {
  const left = Math.max(0, new Date(new Date().setHours(24, 0, 0, 0)) - Date.now());
  const hh = Math.floor(left / 36e5), mm = Math.floor((left % 36e5) / 6e4);
  body.append(h('section.panel', h('div.row.between', h('h3', '🌞 Daily quests'), h('span.dim', `resets in ${hh}h ${mm}m`)), dailyQuests().map(q => questCard(q, 'daily'))),
    h('section.panel', h('h3', '📆 Weekly quests'), weeklyQuests().map(q => questCard(q, 'weekly'))));
  const days = Array.from({ length: 28 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (27 - i)); return dayStr(d); });
  body.append(h('section.panel', h('h3', '🔥 Streak calendar'), h('div.cal', days.map(d => h('i', { class: G.history.includes(d) ? 'on' : '', title: d }))),
    h('p.dim', `Best streak: ${G.best} days. Come back every day to keep the flame alive.`)));
}

function trophies(body) {
  const got = BADGES.filter(b => G.badges[b.id]).length;
  body.append(h('p.dim', `${got} of ${BADGES.length} unlocked`), h('div.badges', BADGES.map(b => {
    const on = !!G.badges[b.id];
    return h('div.badge-card', { class: (on ? 'on r-' + b.r : 'locked') }, h('div.bc-i', on ? b.icon : '🔒'), h('b', on ? b.name : '???'), h('small', b.desc),
      h('em', on ? dateStr(new Date(G.badges[b.id]).toISOString()) : b.r));
  })));
}

function stats(body) {
  const rows = [['🔎 Searches', 'searches'], ['📖 Repo pages opened', 'repoViews'], ['★ Repos saved', 'saves'], ['🎬 Discover cards seen', 'slides'], ['⚔️ Battles', 'battles'],
    ['🏆 Tier lists', 'tiers'], ['🧬 Developers analyzed', 'analyses'], ['⚖️ Comparisons', 'compares'], ['📖 Reader triage', 'reads'], ['🌟 Awesome entries explored', 'awesomes'], ['📤 Exports', 'exports']];
  body.append(h('section.panel', h('h3', 'Lifetime stats'), rows.map(([l, k]) => h('div.kv', h('span', l), h('b', fmtFull(G.stats[k] || 0)))),
    h('div.kv', h('span', '🎯 Quests completed'), h('b', String(G.questsDone))), h('div.kv', h('span', '⚡ Best XP in one day'), h('b', String(G.bestDay))),
    h('div.kv', h('span', '🌍 Languages browsed'), h('b', String(G.langs.length)))));
}

function board(title, load, row) {
  const box = h('section.panel', h('h3', title), h('div.skel.sk', { style: 'height:120px' }));
  load().then(items => { box.replaceChildren(h('h3', title), h('ol.lb', items.map((x, i) => h('li', h('span.rank', String(i + 1)), row(x))))); })
    .catch(e => box.replaceChildren(h('h3', title), h('p.dim', e.message)));
  return box;
}
function boards(body) {
  body.append(h('p.dim', 'Live GitHub leaderboards. Open the Hall of Fame for every language.'),
    h('div.insights',
      board('🏛 Most starred ever', async () => (await gh('/search/repositories', { params: { q: 'stars:>1000', sort: 'stars', order: 'desc', per_page: 8 } })).data.items,
        r => [avatar(r.owner.avatar_url, 64, 'av sm'), h('a', { href: href(['repo', ...r.full_name.split('/')]) }, r.full_name), h('em', '★ ' + fmt(r.stargazers_count))]),
      board('🚀 Rising this week', async () => (await gh('/search/repositories', { params: { q: `created:>${isoDaysAgo(7)} stars:>20`, sort: 'stars', order: 'desc', per_page: 8 } })).data.items,
        r => [avatar(r.owner.avatar_url, 64, 'av sm'), h('a', { href: href(['repo', ...r.full_name.split('/')]) }, r.full_name), h('em', '★ ' + fmt(r.stargazers_count))]),
      board('🧑‍💻 Most followed', async () => (await gh('/search/users', { params: { q: 'followers:>1000', sort: 'followers', order: 'desc', per_page: 8 } })).data.items,
        u => [avatar(u.avatar_url, 64, 'av sm'), h('a', { href: href(['analyze', u.login]) }, u.login), h('a.btn.sm', { href: href(['analyze', u.login]) }, 'Analyze')])),
    h('div.row.center', h('a.btn.primary', { href: '#/fame' }, '👑 Full Hall of Fame')));
}
