// awesome-lists browser: find curated lists, then explore them section by section
import { h, clear, fmt, validFn, debounce, toast, timeAgo } from './util.js';
import { gh } from './api.js';
import { href, setParams } from './router.js';
import { store, saveRepo, isSaved } from './store.js';
import { repoCard, avatar } from './cards.js';
import { chips, skeleton, errorBox, empty, popover, closePop } from './ui.js';
import { track } from './game.js';
import { rarityOf } from './game.js';

const TOPICS = [['', 'All'], ['python', 'Python'], ['javascript', 'JavaScript'], ['rust', 'Rust'], ['go', 'Go'], ['lua', 'Lua'], ['linux', 'Linux'], ['security', 'Security'], ['machine-learning', 'ML'], ['selfhosted', 'Self-hosted'], ['game', 'Games'], ['react', 'React'], ['vim', 'Vim']];

export function awesomeView(root, ctx) {
  const [owner, name] = ctx.parts;
  return validFn((owner || '') + '/' + (name || '')) ? browse(root, owner + '/' + name) : hub(root, ctx);
}

function hub(root, ctx) {
  const kw = (ctx.params.get('k') || '').replace(/[^\w-]/g, '');
  const view = h('div.view.awesome');
  const out = h('div');
  view.append(h('header.pagehead', h('h1', '🌟 ', h('span.grad', 'Awesome lists')), h('p.sub', 'Hand-curated collections of the best tools in every area. Open one and explore it section by section.')),
    h('div.filters.open', chips(TOPICS, kw, v => setParams({ k: v }), { custom: true, ph: 'topic' })), out);
  root.append(view);
  let alive = true;
  out.append(skeleton(6));
  gh('/search/repositories', { params: { q: `${kw ? kw + ' ' : ''}awesome in:name stars:>300 archived:false`, sort: 'stars', order: 'desc', per_page: 18 } }).then(({ data }) => {
    if (!alive) return; clear(out);
    if (!data.items.length) return out.append(empty('🫥', 'No lists found', 'Try another topic.'));
    out.append(h('div.grid', data.items.map(r => {
      const c = repoCard(r, { onTopic: t => { location.hash = href('search', { q: 'topic:' + t }); } });
      c.querySelector('.card-a')?.prepend(h('a.btn.sm.primary', { href: href(['awesome', ...r.full_name.split('/')]) }, '🌟 Browse list'));
      return c;
    })));
  }).catch(e => alive && clear(out).append(errorBox(e, () => location.reload())));
  return () => { alive = false; };
}

const SKIP = /^(contents|table of contents|toc|license|contributing|contributors|footnotes?|related lists?|about|sponsors?)$/i;
const plain = s => String(s || '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]|<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const ENTRY = /^\s*[-*+]\s+(?:\*\*)?\[([^\]]+)\]\(\s*<?([^)\s>]+)>?[^)]*\)(?:\*\*)?\s*(?:[-–—:]\s*(.*))?$/;

export function parseAwesome(md) {
  const sections = []; let cur = { title: 'Overview', entries: [] };
  for (const ln of String(md).split(/\r?\n/)) {
    const hm = ln.match(/^#{2,4}\s+(.*?)\s*#*$/);
    if (hm) { if (cur.entries.length) sections.push(cur); const t = plain(hm[1]); cur = { title: t, entries: [], skip: SKIP.test(t) }; continue; }
    const m = ln.match(ENTRY);
    if (m && /^https?:\/\//i.test(m[2]) && !cur.skip) cur.entries.push({ name: plain(m[1]), url: m[2], desc: plain(m[3] || '') });
  }
  if (cur.entries.length) sections.push(cur);
  return sections;
}
const ghRepo = u => { const m = u.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?(?:[#?].*)?$/); return m ? `${m[1]}/${m[2]}` : null; };

function browse(root, fn) {
  const view = h('div.view.awesome');
  root.append(view);
  let alive = true;
  view.append(skeleton(2));
  (async () => {
    try {
      const [{ data: r }, { data: md }] = await Promise.all([gh('/repos/' + fn), gh(`/repos/${fn}/readme`, { accept: 'application/vnd.github.raw+json', raw: true })]);
      if (!alive) return;
      const sections = parseAwesome(md), total = sections.reduce((a, s) => a + s.entries.length, 0);
      const seen = new Set(store.get('awseen:' + fn, []));
      const body = h('div.aw-body'), toc = h('nav.aw-toc'), stat = h('span.dim');
      const updStat = () => { stat.textContent = `${total} entries in ${sections.length} sections · explored ${seen.size}`; };
      const q = h('input.txt', { type: 'search', placeholder: `Filter ${total} entries…`, 'aria-label': 'filter entries' });
      const entryRow = e => {
        const g = ghRepo(e.url), key = e.url;
        const row = h('div.aw-entry', { class: seen.has(key) ? 'seen' : '' },
          g ? h('a.aw-name', { href: href(['repo', ...g.split('/')]), onclick: () => mark(key, row) }, e.name) : h('a.aw-name', { href: e.url, target: '_blank', rel: 'noopener noreferrer', onclick: () => mark(key, row) }, e.name, ' ↗'),
          h('span.aw-desc', e.desc),
          g && h('button.iconbtn', { title: 'Peek at stats', 'aria-label': 'peek', onclick: async ev => { const a = ev.currentTarget; popover(a, h('div.menu', h('div.menu-t', 'loading…'))); try { const { data: x } = await gh('/repos/' + g); const rr = rarityOf(x.stargazers_count); closePop(); popover(a, h('div.menu.peek', h('b', x.full_name), h('p.dim', x.description || ''), h('div.meta', h('span.pill', rr.name), h('span.m', '★ ' + fmt(x.stargazers_count)), x.language && h('span.m', x.language), h('span.m.dim', timeAgo(x.pushed_at))))); mark(key, row); } catch (er) { closePop(); toast(er.message, 'err'); } } }, '👁'),
          g && h('button.iconbtn', { title: 'Save', 'aria-label': 'save', onclick: ev => { saveRepo({ full_name: g, html_url: 'https://github.com/' + g, description: e.desc }); toast('★ saved ' + g, 'ok'); ev.currentTarget.textContent = '★'; } }, isSaved(g) ? '★' : '☆'));
        return row;
      };
      const mark = (key, row) => { if (!seen.has(key)) { seen.add(key); store.set('awseen:' + fn, [...seen].slice(-3000)); row.classList.add('seen'); track('awesome', key); updStat(); } };
      const fill = (det, s, filter) => {
        const list = filter ? s.entries.filter(e => (e.name + ' ' + e.desc).toLowerCase().includes(filter)) : s.entries;
        clear(det.querySelector('.aw-list')).append(list.slice(0, 300).map(entryRow), list.length > 300 ? h('p.dim', `…and ${list.length - 300} more. Use the filter.`) : null);
        det.dataset.filled = filter || 1;
      };
      const draw = () => {
        const f = q.value.trim().toLowerCase();
        clear(body); clear(toc);
        sections.forEach((s, i) => {
          const hits = f ? s.entries.filter(e => (e.name + ' ' + e.desc).toLowerCase().includes(f)).length : s.entries.length;
          if (f && !hits) return;
          const det = h('details.aw-sec', { id: 'aws' + i, open: f ? true : i < 2 }, h('summary', h('b', s.title), h('em', String(hits))), h('div.aw-list'));
          det.addEventListener('toggle', () => { if (det.open && det.dataset.filled !== (f || '1')) fill(det, s, f); });
          body.append(det); if (det.open) fill(det, s, f);
          toc.append(h('a', { href: 'javascript:void 0', onclick: e => { e.preventDefault(); det.open = true; det.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, s.title, h('em', String(hits))));
        });
        if (!body.children.length) body.append(empty('🫥', 'No matching entries'));
      };
      q.addEventListener('input', debounce(draw, 250));
      clear(view).append(h('header.repohead', h('div.rh-top', avatar(r.owner.avatar_url, 128, 'av xl'), h('div.grow', h('h1', '🌟 ', r.name), h('p.lead', r.description || '')), h('a.btn', { href: href(['repo', ...fn.split('/')]) }, 'Repo page')), stat),
        h('div.row.wrap', q), h('div.aw-layout', toc, body));
      updStat(); draw();
    } catch (e) { if (alive) clear(view).append(errorBox(e, () => location.reload())); }
  })();
  return () => { alive = false; closePop(); };
}
