// Top repositories by language, and the most followed developers
import { h, clear, fmt, countUp, langColor, toast } from './util.js';
import { gh, hasToken, rate } from './api.js';
import { setParams, href } from './router.js';
import { chips, field, empty } from './ui.js';
import { avatar } from './cards.js';
import { isoDaysAgo } from './util.js';
import { icon } from './icons.js';

const LANGS = ['JavaScript', 'Python', 'TypeScript', 'Java', 'Go', 'Rust', 'C++', 'C', 'C#', 'PHP', 'Ruby', 'Swift', 'Kotlin', 'Lua', 'Zig', 'Shell', 'Dart', 'Scala', 'Haskell', 'Elixir', 'Vim Script', 'Nix', 'HTML', 'CSS'];
const PERIODS = [['all', 'All time'], ['year', 'This year'], ['month', 'Rising, last 30 days']];
const qFor = (period, lang) => {
  const l = lang ? ` language:${/\s/.test(lang) ? '"' + lang + '"' : lang}` : '';
  return (period === 'month' ? `created:>${isoDaysAgo(30)} stars:>10` : period === 'year' ? `created:>${isoDaysAgo(365)} stars:>50` : 'stars:>1000') + l;
};

export function fameView(root, ctx) {
  const period = PERIODS.some(p => p[0] === ctx.params.get('p')) ? ctx.params.get('p') : 'all';
  const showAll = ctx.params.get('all') === '1';
  const view = h('div.view.fame'); 
  const grid = h('div.fame-grid');
  const people = h('div.panel');
  view.append(h('header.pagehead', h('h1', 'Top repositories by language'), h('p.sub', 'The number one repository in every language. Open a card to see the top ten.')),
    h('div.filters.open', field('Ranking', chips(PERIODS, period, v => setParams({ p: v === 'all' ? '' : v })))),
    h('div.champion', h('div.dim', 'loading the champion')), grid,
    !showAll && h('div.row.center', h('button.btn', { onclick: () => setParams({ all: '1' }) }, `Show ${LANGS.length - 12} more languages`)),
    h('header.pagehead', h('h2', 'Most followed developers')), people);
  root.append(view);
  let alive = true;
  const queue = [];
  let running = false;
  const pump = async () => {
    if (running) return; running = true;
    while (queue.length && alive) {
      if (rate.search && rate.search.remaining < 1 && Date.now() < rate.search.reset) {
        queue.splice(0).forEach(job => job.fail(new Error(hasToken() ? 'Search limit reached. Retry in a minute.' : 'Search limit reached. Add a token for 3x more.')));
        break;
      }
      const job = queue.shift();
      await job.run();
      await new Promise(r => setTimeout(r, 450));
    }
    running = false;
  };
  const enqueue = (run, fail) => { queue.push({ run, fail }); pump(); };

  // champion across everything
  const champ = $c(view, '.champion');
  enqueue(async () => {
    try {
      const { data } = await gh('/search/repositories', { params: { q: qFor(period, ''), sort: 'stars', order: 'desc', per_page: 1 } });
      const r = data.items[0]; if (!alive || !r) return;
      const n = h('b', '0'); countUp(n, r.stargazers_count, 1400);
      clear(champ).append(h('div.crown', icon('star-fill')), avatar(r.owner.avatar_url, 200, 'av xl'),
        h('div', h('div.dim', 'Most starred overall, ' + PERIODS.find(p => p[0] === period)[1]), h('h2', h('a', { href: href(['repo', ...r.full_name.split('/')]) }, r.full_name)),
          h('p', r.description || ''), h('div.bigstat', '★ ', n)));
    } catch (e) { clear(champ).append(h('p.dim', e.message)); }
  }, e => clear(champ).append(h('p.dim', e.message)));

  const langs = showAll ? LANGS : LANGS.slice(0, 12);
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target); e.target._load();
  }), { rootMargin: '200px' });
  langs.forEach((lang, i) => {
    const c = h('article.card.famecard', { style: { '--lc': langColor(lang) } }, h('div.fc-h', h('i.dot', { style: { background: langColor(lang) } }), h('b', lang), h('span.crown.sm', icon('star-fill'))), h('div.skel.sk', { style: 'height:90px' }));
    c._load = () => enqueue(async () => {
      try {
        const { data } = await gh('/search/repositories', { params: { q: qFor(period, lang), sort: 'stars', order: 'desc', per_page: 10 } });
        if (!alive) return;
        const items = data.items || [];
        clear(c).append(h('div.fc-h', h('i.dot', { style: { background: langColor(lang) } }), h('b', lang), h('span.crown.sm', icon('star-fill'))));
        if (!items.length) { c.append(h('p.dim', 'Nothing here.')); return; }
        const top = items[0], n = h('b', '0'); countUp(n, top.stargazers_count, 1000);
        const list = h('ol.top10', { hidden: true }, items.slice(1).map(r => h('li', h('a', { href: href(['repo', ...r.full_name.split('/')]) }, r.full_name), h('em', '★ ' + fmt(r.stargazers_count)))));
        const tog = h('button.btn.sm', { onclick: () => { list.hidden = !list.hidden; tog.replaceChildren(...[].concat(list.hidden ? ['Top 10 ', icon('chevron-down')] : ['Top 10 ', icon('chevron-up')])); } }, 'Top 10 ', icon('chevron-down'));
        c.append(h('div.fc-no1', avatar(top.owner.avatar_url, 96), h('div', h('a.name', { href: href(['repo', ...top.full_name.split('/')]) }, top.full_name), h('div.dim.clip', top.description || ''))),
          h('div.row.between', h('span.bigstat.sm', '★ ', n), tog), list);
      } catch (e) { clear(c).append(h('div.fc-h', h('b', lang)), h('p.dim', e.message), h('button.btn.sm', { onclick: () => { clear(c).append(h('div.skel.sk', { style: 'height:90px' })); c._load(); } }, 'Retry')); }
    }, e => { clear(c).append(h('div.fc-h', h('b', lang)), h('p.dim', e.message), h('button.btn.sm', { onclick: () => c._load() }, 'Retry')); });
    grid.append(c); io.observe(c);
  });

  const peopleLoad = () => enqueue(async () => {
    try {
      const { data } = await gh('/search/users', { params: { q: 'followers:>1000', sort: 'followers', order: 'desc', per_page: 10 } });
      if (!alive) return;
      clear(people).append(h('ol.people', data.items.map((u, i) => h('li', h('span.rank', String(i + 1)), avatar(u.avatar_url, 80), h('a', { href: href(['user', u.login]) }, u.login)))));
    } catch (e) { clear(people).append(h('p.dim', e.message)); }
  }, e => clear(people).append(h('p.dim', e.message)));
  people.append(h('div.skel.sk', { style: 'height:120px' }));
  peopleLoad();
  return () => { alive = false; io.disconnect(); queue.length = 0; };
}
const $c = (r, s) => r.querySelector(s);
