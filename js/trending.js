import { h, clear, isoDaysAgo, fmt, copy, toast } from './util.js';
import { gh } from './api.js';
import { settings } from './store.js';
import { setParams } from './router.js';
import { chips, skeleton, empty, errorBox, field, stagger } from './ui.js';
import { repoCard } from './cards.js';
import { saveAs } from './exporter.js';

const PERIODS = [['1', 'Today'], ['7', 'This week'], ['30', 'This month'], ['90', '3 months']];
const LANGS = [['', 'any'], ['javascript', 'JS'], ['typescript', 'TS'], ['python', 'Python'], ['rust', 'Rust'], ['go', 'Go'], ['lua', 'Lua'], ['c', 'C'], ['c++', 'C++'], ['java', 'Java'], ['kotlin', 'Kotlin'], ['swift', 'Swift'], ['zig', 'Zig']];
const MIN = { 1: 5, 7: 20, 30: 50, 90: 100 };

export function trendingView(root, ctx) {
  const p = ctx.params;
  const days = PERIODS.some(x => x[0] === p.get('p')) ? p.get('p') : '7';
  const kind = p.get('k') === 'active' ? 'active' : 'new';
  const lang = (p.get('l') || '').replace(/[^\w.+#-]/g, '');
  let alive = true, ac;

  const view = h('div.view.trending');
  const out = h('div.results');
  view.append(
    h('header.pagehead', h('h1', h('span.grad', 'Trending'), ' on GitHub'),
      h('p.sub', kind === 'new' ? 'Brand-new repositories that are gaining stars fastest.' : 'Established projects that are being actively pushed to right now.')),
    h('div.filters.open',
      field('Period', chips(PERIODS, days, v => setParams({ p: v }))),
      field('What', chips([['new', '🌱 New repos'], ['active', '⚡ Active favorites']], kind, v => setParams({ k: v === 'new' ? '' : v }))),
      field('Language', chips(LANGS, lang, v => setParams({ l: v }), { custom: true, ph: 'other' }))),
    out);
  root.append(view);

  async function load() {
    if (ac) ac.abort(); ac = new AbortController();
    clear(out).append(skeleton(9));
    const since = isoDaysAgo(+days);
    let q = kind === 'new' ? `created:>${since} stars:>${MIN[days]}` : `pushed:>${since} stars:>1000`;
    if (lang) q += ' language:' + lang;
    try {
      const { data } = await gh('/search/repositories', { params: { q, sort: 'stars', order: 'desc', per_page: 30 }, signal: ac.signal });
      if (!alive) return;
      clear(out);
      const items = data.items || [];
      if (!items.length) { out.append(empty('🌵', 'Nothing trending here', 'Try a longer period or another language.')); return; }
      out.append(h('div.resbar', h('div.rescount', h('b', String(items.length)), ' repositories'), h('span.grow'),
        h('button.btn.sm', { onclick: () => copy(location.href, 'link copied') }, '🔗 Share'),
        h('button.btn.sm', { onclick: () => { saveAs.csv(items, 'ghfind-trending'); toast('CSV downloaded'); } }, '⬇ CSV'),
        h('button.btn.sm', { onclick: () => { saveAs.md(items, 'ghfind-trending', 'Trending'); toast('Markdown downloaded'); } }, 'MD')));
      const top = items[0].stargazers_count || 1;
      const grid = h('div.grid.ranked', { class: settings.view === 'list' ? 'list' : '' });
      items.forEach((r, i) => {
        const age = Math.max(1, (Date.now() - new Date(r.created_at)) / 864e5);
        const card = repoCard(r, { rank: i + 1, velocity: kind === 'new' ? Math.round(r.stargazers_count / age) : 0,
          onTopic: t => location.hash = `#/search?q=${encodeURIComponent('topic:' + t)}` });
        card.append(h('div.bar', h('i', { style: { width: Math.max(4, (r.stargazers_count / top) * 100) + '%' } })));
        grid.append(card);
      });
      stagger(grid);
      out.append(grid);
    } catch (e) { if (e.name !== 'AbortError' && alive) clear(out).append(errorBox(e, load)); }
  }
  load();
  return () => { alive = false; ac && ac.abort(); };
}
