// home: a plain landing page. Search first, then the tools.
import { h, clear } from './util.js';
import { gh } from './api.js';
import { href, go } from './router.js';
import { history } from './store.js';
import { repoCard } from './cards.js';
import { icon } from './icons.js';
import { isoDaysAgo } from './util.js';

const TOOLS = [
  ['search', 'Search', 'Repositories, people, code, issues and pull requests.', '#/search'],
  ['play-circle', 'Discover', 'A vertical feed of repositories, tuned to your interests.', '#/discover'],
  ['trending', 'Trending', 'New and active repositories by period and language.', '#/trending'],
  ['star', 'Top by language', 'The most starred repository in every language.', '#/fame'],
  ['book', 'Awesome lists', 'Browse curated lists section by section.', '#/awesome'],
  ['bookmark', 'Reader', 'Skim README summaries and keep what matters.', '#/read'],
  ['user', 'Developer analyzer', 'Activity, languages and top repositories of any profile.', '#/analyze'],
  ['chart', 'Dashboard', 'Your repositories, release feed and open issues.', '#/dashboard'],
  ['scale', 'Compare', 'Put two to four repositories side by side.', '#/compare'],
  ['library', 'Library', 'Saved repositories with collections, tags and notes.', '#/collections'],
  ['bell', 'Alerts', 'Get notified when a search has new results.', '#/alerts'],
];
const hashOf = s => { let x = 5; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };

export function homeView(root) {
  const view = h('div.view.home');
  root.append(view);
  const q = h('input.txt.big', { placeholder: 'Search repositories, people, code and issues', 'aria-label': 'search GitHub', autocomplete: 'off', spellcheck: 'false' });
  const go2 = () => { if (q.value.trim()) go('search', { q: q.value.trim() }); else q.focus(); };
  q.addEventListener('keydown', e => { if (e.key === 'Enter') go2(); });
  const rec = history.list().slice(0, 6);
  const featured = h('section.featured', h('h2', 'Featured repository'), h('div.skel.sk', { style: 'height:120px;max-width:560px' }));

  view.append(h('section.homehero', h('h1', 'Find and follow great repositories'),
    h('p.sub', 'Search GitHub, explore what is trending, and keep track of the projects you care about. No account and no tracking.'),
    h('div.homesearch', q, h('button.btn.primary.lg', { onclick: go2 }, icon('search'), 'Search')),
    rec.length ? h('div.ideas', h('span.dim', 'Recent'), rec.map(e => { const t = typeof e === 'string' ? e : e.q; return h('a.idea', { href: href('search', { q: t, m: e.m && e.m !== 'repos' ? e.m : '' }) }, t); })) : null),
    h('h2.sectionhead', 'Tools'),
    h('div.toolgrid', TOOLS.map(([ic, name, text, link]) => h('a.tool', { href: link }, h('span.ti2', icon(ic)), h('div', h('b', name), h('small', text))))),
    featured);

  gh('/search/repositories', { params: { q: 'stars:>3000 pushed:>' + isoDaysAgo(30) + ' archived:false', sort: 'stars', order: 'desc', per_page: 30, page: 1 + (hashOf(new Date().toDateString()) % 3) } }).then(({ data }) => {
    if (!featured.isConnected || !data.items.length) return;
    const r = data.items[hashOf(new Date().toDateString()) % data.items.length];
    featured.replaceChildren(h('h2', 'Featured repository'), h('div.featured-card', repoCard(r)));
  }).catch(() => featured.remove());
}
