// Discover: a full-screen vertical feed of repositories (swipe/scroll, double-tap to save)
import { h, clear, fmt, countUp, langColor, copy, toast, isoDaysAgo, timeAgo, motionOn } from './util.js';
import { gh } from './api.js';
import { md } from './md.js';
import { href, setParams } from './router.js';
import { isSaved, saveRepo, unsave, on } from './store.js';
import { avatar } from './cards.js';
import { confetti } from './fx.js';
import { findVideos, videoEmbed, buzzPanel } from './media.js';
import { getProfile, profileQueries, openAskMe } from './askme.js';
import { modal } from './ui.js';
import { track } from './game.js';

const TABS = [['foryou', '✨ For you'], ['trending', '🔥 Trending'], ['gems', '💎 Hidden gems'], ['random', '🎲 Random']];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// each source: async (batchNo) => repo[]
function source(tab) {
  const search = async (q, extra = {}) => (await gh('/search/repositories', { params: { q, per_page: 10, ...extra } })).data.items || [];
  if (tab === 'trending') return async n => search(`created:>${isoDaysAgo(30)} stars:>30`, { sort: 'stars', order: 'desc', page: n + 1 });
  if (tab === 'gems') return async () => shuffle(await search(`stars:100..1500 pushed:>${isoDaysAgo(45)} archived:false`, { sort: 'stars', order: 'desc', page: 1 + Math.floor(Math.random() * 8) }));
  if (tab === 'random') return async () => shuffle(await search('stars:>300 archived:false', { page: 1 + Math.floor(Math.random() * 25) }));
  const qs = profileQueries(getProfile());
  return async n => {
    if (!qs.length) return search(`created:>${isoDaysAgo(14)} stars:>30`, { sort: 'stars', order: 'desc', page: n + 1 });
    const q = qs[n % qs.length];
    return shuffle(await search(q.q, { sort: 'stars', order: 'desc', page: 1 + Math.floor(n / qs.length) })).map(r => ({ ...r, _why: q.label }));
  };
}

export function discoverView(root, ctx) {
  const tab = TABS.some(t => t[0] === ctx.params.get('t')) ? ctx.params.get('t') : (getProfile() ? 'foryou' : 'trending');
  const view = h('div.view.discover');
  const feed = h('div.feed', { tabindex: 0, 'aria-label': 'repository feed' });
  const tabsEl = h('div.feedtabs', TABS.map(([k, l]) => h('button.ftab', { class: k === tab ? 'on' : '', onclick: () => setParams({ t: k }) }, l)),
    h('button.ftab.ask', { onclick: () => openAskMe(() => setParams({ t: 'foryou' })) }, getProfile() ? '✎ Retune' : '✨ Ask me'));
  view.append(tabsEl, feed);
  root.append(view);

  const next = source(tab);
  const seen = new Set();
  let batch = 0, loading = false, done = false, alive = true;
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) { e.target.classList.remove('active'); return; }
    const el = e.target;
    el.classList.add('active');
    if (!el._shown) { el._shown = true; el._activate && el._activate(); }
    if (el === feed.lastElementChild || el.nextElementSibling === feed.lastElementChild) more();
  }), { root: feed, threshold: 0.6 });

  async function more() {
    if (loading || done || !alive) return;
    loading = true;
    const spinner = h('section.slide.loading', h('div.spin'), h('p.dim', 'finding more…'));
    feed.append(spinner);
    try {
      let items = (await next(batch++)).filter(r => !seen.has(r.full_name));
      spinner.remove();
      if (!items.length && batch > 6) { done = true; feed.append(h('section.slide', h('div.slidebody', h('h2', 'That’s the end of the line 🏁'), h('p.dim', 'Switch tabs or retune your taste for more.')))); return; }
      for (const r of items) { seen.add(r.full_name); const s = slide(r, seen.size); feed.append(s); io.observe(s); }
      if (!items.length) { loading = false; more(); return; }
    } catch (e) {
      spinner.remove();
      feed.append(h('section.slide', h('div.slidebody', h('h2', 'Hit a snag'), h('p.dim', e.message),
        h('div.row', h('button.btn.primary', { onclick: e2 => { e2.currentTarget.closest('.slide').remove(); loading = false; more(); } }, 'Try again'), h('a.btn', { href: '#/settings' }, 'Add token')))));
      done = true;
    }
    loading = false;
  }

  const slides = () => [...feed.querySelectorAll('.slide:not(.loading)')];
  const go = d => { const s = slides(); const i = Math.round(feed.scrollTop / Math.max(1, feed.clientHeight)); const t = s[Math.max(0, Math.min(s.length - 1, i + d))]; t && t.scrollIntoView({ behavior: motionOn() ? 'smooth' : 'auto', block: 'start' }); };
  const onKey = e => {
    if (e.target.closest('input,textarea,select') || e.ctrlKey || e.metaKey) return;
    if (['ArrowDown', 'j', 'PageDown'].includes(e.key)) { e.preventDefault(); go(1); }
    else if (['ArrowUp', 'k', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
    else if (e.key === 's' || e.key === 'f') feed.querySelector('.slide.active:not(.intro) .heart')?.click();
    else if (e.key === 'o' || e.key === 'Enter') feed.querySelector('.slide.active:not(.intro) .open')?.click();
  };
  addEventListener('keydown', onKey);

  if (tab === 'foryou' && !getProfile()) {
    feed.append(h('section.slide.intro', h('div.slidebody', h('div.bigemoji', '✨'), h('h2', 'Let’s tune this feed'), h('p.lead', 'Answer four quick questions and I’ll fill it with repos you’ll actually like.'),
      h('div.row.center', h('button.btn.primary.lg', { onclick: () => openAskMe(() => setParams({ t: 'foryou' })) }, 'Ask me ✨'), h('button.btn.lg', { onclick: () => setParams({ t: 'trending' }) }, 'Skip, show trending')))));
  } else {
    feed.append(h('section.slide.intro', h('div.slidebody', h('div.bigemoji', tab === 'gems' ? '💎' : tab === 'random' ? '🎲' : tab === 'trending' ? '🔥' : '✨'),
      h('h2', 'Swipe up to explore'), h('p.lead', 'Scroll, use ↑ ↓ or j / k. Double-tap (or press s) to save. Each card loads its README and demo video on demand.'),
      h('div.hint', '↓'))));
    more();
  }
  feed.querySelectorAll('.slide.intro').forEach(x => io.observe(x));
  feed.focus({ preventScroll: true });
  return () => { alive = false; io.disconnect(); removeEventListener('keydown', onKey); };
}

function slide(r, n) {
  const [owner, name] = r.full_name.split('/');
  const col = langColor(r.language);
  const heartBig = h('div.heartpop', '♥');
  const heart = h('button.rail-b.heart', { 'aria-label': 'save', onclick: e => { e.stopPropagation(); toggle(e.clientX, e.clientY); } });
  const syncHeart = () => { const s = isSaved(r.full_name); heart.textContent = s ? '♥' : '♡'; heart.classList.toggle('on', s); };
  const toggle = (x, y) => {
    if (isSaved(r.full_name)) { unsave(r.full_name); toast('removed'); }
    else { saveRepo(r); toast('♥ saved to Favorites', 'ok'); confetti(x, y); }
    syncHeart();
  };
  const stars = h('b.big', '0'), forks = h('b', '0');
  const teaser = h('p.teaser-txt.dim', 'loading README…');
  const vids = h('div.slidevid');
  const el = h('section.slide', { style: { '--lc': col }, data: { fn: r.full_name } },
    h('div.slidebg'), avatar(r.owner?.avatar_url, 400, 'slideav'),
    h('div.slidebody',
      h('div.row.wrap', h('span.badge.glow', '#' + n), r._why && h('span.badge', '✨ ' + r._why), r.language && h('span.pill', h('i.dot', { style: { background: col } }), r.language), r.archived && h('span.badge.warn', 'archived')),
      h('h2.stitle', h('a.open', { href: href(['repo', owner, name]) }, h('span.own', owner + '/'), name)),
      h('p.lead', r.description || 'No description'),
      r.topics?.length ? h('div.topics', r.topics.slice(0, 6).map(t => h('a.topic', { href: href('search', { q: 'topic:' + t }) }, '#' + t))) : null,
      h('div.bigstats', h('div', stars, h('em', 'stars')), h('div', forks, h('em', 'forks')), h('div', h('b', timeAgo(r.pushed_at).replace(' ago', '')), h('em', 'since last push'))),
      teaser, vids,
      h('div.row.wrap', h('a.btn.primary', { href: href(['repo', owner, name]) }, 'Explore repo →'), h('a.btn', { href: r.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub ↗'))),
    h('div.rail', heart,
      h('button.rail-b', { 'aria-label': 'details', onclick: () => { location.hash = href(['repo', owner, name]); } }, '📖', h('small', 'repo')),
      h('button.rail-b', { 'aria-label': 'buzz', onclick: () => modal(buzzPanel(r), { title: `Buzz: ${r.full_name}` }) }, '📣', h('small', 'buzz')),
      h('button.rail-b', { 'aria-label': 'share', onclick: () => copy(location.origin + location.pathname + href(['repo', owner, name]), 'link copied') }, '🔗', h('small', 'share')),
      h('button.rail-b', { 'aria-label': 'clone', onclick: () => copy(`git clone ${r.clone_url}`, 'clone command copied') }, '⎘', h('small', 'clone'))),
    heartBig);
  syncHeart();
  const off = on('lib', () => { if (!el.isConnected) off(); else syncHeart(); });
  el.addEventListener('dblclick', e => {
    if (e.target.closest('a,button')) return;
    if (!isSaved(r.full_name)) toggle(e.clientX, e.clientY);
    heartBig.classList.remove('go'); void heartBig.offsetWidth; heartBig.classList.add('go');
  });
  el._activate = () => {
    countUp(stars, r.stargazers_count, 1100); countUp(forks, r.forks_count, 900); track('slide', r.full_name);
    gh(`/repos/${r.full_name}/readme`, { accept: 'application/vnd.github.raw+json', raw: true }).then(({ data }) => {
      const v = findVideos(data);
      const para = data.replace(/^#.*$/gm, '').replace(/<[^>]+>/g, ' ').split(/\n\s*\n/).map(s => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#>*_`|-]+/g, ' ').replace(/\s+/g, ' ').trim()).find(s => s.length > 60 && !/^(\[|!)/.test(s));
      teaser.textContent = para ? (para.length > 280 ? para.slice(0, 277) + '…' : para) : '';
      if (v.youtube[0]) vids.append(videoEmbed(v.youtube[0], r.name + ' demo'));
      else if (v.direct[0]) vids.append(h('a.btn.sm', { href: v.direct[0], target: '_blank', rel: 'noopener noreferrer' }, '▶ Demo video ↗'));
    }).catch(() => { teaser.textContent = ''; });
  };
  return el;
}
