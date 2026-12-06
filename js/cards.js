// result cards: repos, people, issues, code hits
import { h, fmt, timeAgo, langColor, hexOk, copy, toast } from './util.js';
import { saveRepo, unsave, isSaved, library, selection, selEmit, FAV, addCollection, patchItem, on, readlist } from './store.js';
import { href } from './router.js';
import { popover, closePop, askText } from './ui.js';
import { tilt, confetti } from './fx.js';
import { rarityOf, track } from './game.js';

export const repoMap = new Map();
const AV = /^https:\/\/avatars\.githubusercontent\.com\//;
export const avatar = (u, size = 80, cls = 'av') => AV.test(u || '')
  ? h('img', { class: cls, src: u + (u.includes('?') ? '&' : '?') + 's=' + size, alt: '', loading: 'lazy', width: size / 2, height: size / 2 })
  : h('span', { class: cls + ' av-ph' });

export function langPill(l) {
  return l ? h('span.pill', h('i.dot', { style: { background: langColor(l) } }), l) : null;
}

export function collectionMenu(anchor, repo) {
  const render = () => h('div.menu',
    h('div.menu-t', 'Save to collection'),
    library.collections.map(c => h('button.menu-i', {
      onclick: () => {
        const it = saveRepo(repo, c.id); track('save', repo.full_name);
        toast(`saved to ${c.emoji} ${c.name}`, 'ok'); confetti(anchor.getBoundingClientRect().x, anchor.getBoundingClientRect().y); closePop();
        return it;
      } }, h('span', c.emoji), h('span', c.name), library.items[repo.full_name]?.col === c.id && h('span.menu-ck', '✓'))),
    h('button.menu-i', { onclick: () => { toast(readlist.add(repo.full_name) ? '🕮 added to Read later' : 'already queued', 'ok'); closePop(); } }, h('span', '🕮'), h('span', 'Read later')),
    isSaved(repo.full_name) && h('button.menu-i.danger', { onclick: () => { unsave(repo.full_name); toast('removed'); closePop(); } }, h('span', '🗑'), h('span', 'Remove from library')),
    h('button.menu-i', { onclick: async () => {
      closePop();
      const n = await askText('New collection', { placeholder: 'e.g. Neovim plugins', ok: 'Create' });
      if (n) { const c = addCollection(n); saveRepo(repo, c.id); toast(`saved to ${c.name}`, 'ok'); }
    } }, h('span', '＋'), h('span', 'New collection…')));
  popover(anchor, render());
}

export function saveButton(repo) {
  const b = h('button.iconbtn.savebtn', { title: 'Save (f)', 'aria-label': 'save' });
  const sync = () => { const s = isSaved(repo.full_name); b.textContent = s ? '★' : '☆'; b.classList.toggle('on', s); };
  b.addEventListener('click', e => {
    if (isSaved(repo.full_name)) { unsave(repo.full_name); toast('removed from library'); }
    else { saveRepo(repo); track('save', repo.full_name); toast('★ saved to Favorites', 'ok'); confetti(e.clientX, e.clientY); }
  });
  b.addEventListener('contextmenu', e => { e.preventDefault(); collectionMenu(b, repo); });
  const off = on('lib', () => { if (!b.isConnected) off(); else sync(); });
  sync();
  return b;
}

export function selectBox(fn) {
  const c = h('input.selbox', { type: 'checkbox', title: 'Select for compare/bulk (x)', 'aria-label': 'select ' + fn, checked: selection.has(fn) });
  c.addEventListener('change', () => { c.checked ? selection.add(fn) : selection.delete(fn); selEmit(); });
  return c;
}

export function repoCard(r, { rank, velocity, onTopic, onLang } = {}) {
  const [owner, name] = r.full_name.split('/');
  repoMap.set(r.full_name, r);
  const rar = rarityOf(r.stargazers_count);
  const el = h('article.card.repo.res', { class: 'r-' + rar.id, data: { fn: r.full_name } },
    rar.id !== 'common' ? h('span.gem', rar.name) : null,
    h('div.card-h',
      rank != null && h('span.rank', String(rank)),
      avatar(r.owner?.avatar_url),
      h('a.name.open', { href: href(['repo', owner, name]) }, h('span.own', owner + '/'), h('b', name)),
      r.archived && h('span.badge.warn', 'archived'),
      r.fork && h('span.badge', 'fork'),
      selectBox(r.full_name)),
    h('p.desc', r.description || 'No description'),
    r.topics?.length ? h('div.topics', r.topics.slice(0, 5).map(t => h('button.topic', { onclick: () => onTopic && onTopic(t) }, '#' + t))) : null,
    h('div.meta', langPill(r.language),
      h('span.m', '★ ' + fmt(r.stargazers_count)), h('span.m', '⌥ ' + fmt(r.forks_count)),
      h('span.m', '! ' + fmt(r.open_issues_count)),
      velocity ? h('span.m.hot', '🔥 ' + velocity + '/day') : null,
      h('span.m.dim', '◷ ' + timeAgo(r.pushed_at))),
    h('div.card-a',
      h('a.btn.sm', { href: href(['repo', owner, name]) }, 'Details'),
      h('a.btn.sm', { href: r.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub ↗'),
      h('button.btn.sm', { onclick: () => copy(`git clone ${r.clone_url || r.html_url + '.git'}`, 'clone command copied') }, 'Clone'),
      h('span.grow'),
      h('button.iconbtn', { title: 'Save to a collection', 'aria-label': 'collections', onclick: e => collectionMenu(e.currentTarget, r) }, '＋'),
      saveButton(r)));
  tilt(el);
  return el;
}

export function userCard(u) {
  const el = h('article.card.user.res',
    h('div.card-h', avatar(u.avatar_url, 128, 'av lg'),
      h('div.grow', h('a.name.open', { href: href(['user', u.login]) }, h('b', u.login)),
        h('div.dim', u.type === 'Organization' ? '🏢 Organization' : '👤 User')),
      u.site_admin && h('span.badge', 'staff')),
    h('div.card-a', h('a.btn.sm', { href: href(['user', u.login]) }, 'Profile'),
      h('a.btn.sm', { href: u.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub ↗')));
  tilt(el);
  return el;
}

export function issueCard(i) {
  const repo = (i.repository_url || '').split('/repos/')[1] || '';
  const pr = !!i.pull_request;
  const merged = pr && i.pull_request?.merged_at;
  const state = merged ? 'merged' : i.state;
  const el = h('article.card.issue.res',
    h('div.card-h', h('span.state', { class: state }, pr ? (merged ? '⑂' : '⇄') : (i.state === 'open' ? '●' : '✓')),
      h('a.name.open', { href: i.html_url, target: '_blank', rel: 'noopener noreferrer' }, h('b', i.title))),
    h('div.meta',
      repo && h('a.m', { href: href(['repo', ...repo.split('/')]) }, repo),
      h('span.m', '#' + i.number), h('span.m', pr ? 'pull request' : 'issue'), h('span.m', '💬 ' + i.comments),
      h('span.m.dim', (i.user?.login || '') + ' · ' + timeAgo(i.created_at))),
    i.labels?.length ? h('div.labels', i.labels.slice(0, 6).map(l => label(l))) : null);
  return el;
}

export function label(l) {
  const c = hexOk(l.color) ? '#' + l.color : '#888';
  return h('span.label', { style: { '--lc': c } }, l.name);
}

export function codeCard(c) {
  const frags = (c.text_matches || []).slice(0, 2);
  return h('article.card.code.res',
    h('div.card-h', h('a.name', { href: href(['repo', ...c.repository.full_name.split('/')]) }, c.repository.full_name),
      h('a.open.path', { href: c.html_url, target: '_blank', rel: 'noopener noreferrer' }, c.path)),
    frags.map(f => h('pre.snip', highlightFrag(f))));
}

function highlightFrag(f) {
  const t = f.fragment || '', out = []; let last = 0;
  for (const m of (f.matches || []).slice().sort((a, b) => a.indices[0] - b.indices[0])) {
    const [s, e] = m.indices;
    if (s < last) continue;
    out.push(t.slice(last, s), h('mark', t.slice(s, e))); last = e;
  }
  out.push(t.slice(last));
  return out;
}
