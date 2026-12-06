// Reader: swipe through README summaries, triage into Save / Later / Skip
import { h, clear, fmt, timeAgo, isoDaysAgo, toast, validFn } from './util.js';
import { gh } from './api.js';
import { setParams, href } from './router.js';
import { readlist, saveRepo, library, on } from './store.js';
import { avatar, langPill } from './cards.js';
import { chips, empty, errorBox, tabs } from './ui.js';
import { rarityOf, track, sfx } from './game.js';
import { getProfile, profileQueries } from './askme.js';
import { confetti } from './fx.js';

export function summarize(text = '') {
  const clean = String(text).replace(/<!--[\s\S]*?-->/g, '').replace(/```[\s\S]*?```/g, m => '\n' + m.replace(/[^\n]/g, '') + '\n');
  const paras = clean.replace(/<[^>]+>/g, ' ').split(/\n\s*\n/)
    .map(p => p.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[#>\s*_`|=-]+/gm, '').replace(/\s+/g, ' ').trim())
    .filter(p => p.length > 50 && !/^(table of contents|license|build status)/i.test(p));
  const outline = [...text.matchAll(/^#{2,3}\s+(.+)$/gm)].map(m => m[1].replace(/[`*_\[\]()]|<[^>]+>/g, '').trim()).filter(x => x && !/table of contents|^contents$/i.test(x)).slice(0, 6);
  let install = '';
  for (const m of text.matchAll(/```[\w-]*\n([\s\S]*?)```/g)) { if (/\b(npm|pnpm|yarn|pip|pipx|cargo|go (install|get)|brew|apt|git clone|curl|docker|gem|luarocks|nix)\b/.test(m[1])) { install = m[1].trim().split('\n').slice(0, 3).join('\n'); break; } }
  return { tldr: (paras[0] || '').slice(0, 320), outline, install };
}

async function deck(src) {
  const search = async (q, extra = {}) => (await gh('/search/repositories', { params: { q, per_page: 20, ...extra } })).data.items || [];
  if (src === 'queue') return (await Promise.all(readlist.list().filter(x => !x.done).slice(0, 20).map(x => gh('/repos/' + x.fn).then(r => r.data).catch(() => null)))).filter(Boolean);
  if (src === 'library') return (await Promise.all(Object.keys(library.items).slice(0, 20).map(fn => gh('/repos/' + fn).then(r => r.data).catch(() => null)))).filter(Boolean);
  if (src === 'foryou') { const qs = profileQueries(getProfile()); if (qs.length) return (await search(qs[Math.floor(Math.random() * qs.length)].q, { sort: 'stars', page: 1 + Math.floor(Math.random() * 3) })).sort(() => Math.random() - .5); }
  return search(`created:>${isoDaysAgo(45)} stars:>40`, { sort: 'stars', order: 'desc', page: 1 + Math.floor(Math.random() * 2) });
}

export function readerView(root, ctx) {
  const tab = ctx.params.get('tab') === 'queue' ? 'queue' : 'deck';
  const src = ['queue', 'trending', 'foryou', 'library'].includes(ctx.params.get('s')) ? ctx.params.get('s') : (readlist.list().some(x => !x.done) ? 'queue' : getProfile() ? 'foryou' : 'trending');
  const view = h('div.view.reader');
  view.append(h('header.pagehead', h('h1', '📖 ', h('span.grad', 'Reader')), h('p.sub', 'Skim README summaries like flash cards. Swipe right to save, down for read later, left to skip.')),
    tabs([['deck', '🃏 Swipe deck'], ['queue', `🕮 Read later (${readlist.list().filter(x => !x.done).length})`]], tab, k => setParams({ tab: k === 'deck' ? '' : k })));
  root.append(view);
  if (tab === 'queue') { queue(view); return; }
  view.append(h('div.filters.open', chips([['queue', '🕮 Queue'], ['trending', '🔥 Trending'], ['foryou', '✨ For you'], ['library', '📚 Library']], src, v => setParams({ s: v }))));
  const stage = h('div.deckstage', h('div.spin')); view.append(stage);
  let alive = true, items = [], i = 0, stats = { save: 0, later: 0, skip: 0 };
  const keyH = e => {
    if (e.target.closest('input,textarea,select') || document.querySelector('.modal')) return;
    if (e.key === 'ArrowRight') act('save'); else if (e.key === 'ArrowLeft') act('skip'); else if (e.key === 'ArrowDown') { e.preventDefault(); act('later'); } else if (e.key === 'Enter') stage.querySelector('.rcard.top .open')?.click();
  };
  addEventListener('keydown', keyH);
  function act(kind) {
    const r = items[i]; if (!r) return;
    if (kind === 'save') { saveRepo(r); confetti(innerWidth / 2, innerHeight / 2); } else if (kind === 'later') { readlist.add(r.full_name); }
    stats[kind]++; track('read', r.full_name); sfx('click');
    const el = stage.querySelector('.rcard.top');
    if (el) { el.classList.add('fly-' + kind); setTimeout(() => { i++; render(); }, 280); } else { i++; render(); }
  }
  function render() {
    clear(stage);
    if (!alive) return;
    if (i >= items.length) {
      stage.append(empty('🏁', 'Deck cleared!', `Saved ${stats.save} · Later ${stats.later} · Skipped ${stats.skip}`, h('button.btn.primary', { onclick: () => location.reload() }, 'New deck'), h('a.btn', { href: '#/read?tab=queue' }, 'Open queue')));
      return;
    }
    const r = items[i], rar = rarityOf(r.stargazers_count);
    const sum = h('div.rsum', h('p.dim', 'reading README…'));
    const card = h('article.rcard.top', { class: 'r-' + rar.id },
      h('div.rc-h', avatar(r.owner.avatar_url, 128, 'av lg'), h('div.grow', h('a.open.rc-name', { href: href(['repo', ...r.full_name.split('/')]) }, r.full_name), h('div.dim', rar.name + ' · pushed ' + timeAgo(r.pushed_at))), h('span.badge.glow', `${i + 1}/${items.length}`)),
      h('p.lead', r.description || ''), h('div.meta', langPill(r.language), h('span.m', '★ ' + fmt(r.stargazers_count)), h('span.m', '⌥ ' + fmt(r.forks_count))), sum);
    gh(`/repos/${r.full_name}/readme`, { accept: 'application/vnd.github.raw+json', raw: true }).then(({ data }) => {
      const s = summarize(data); if (!card.isConnected) return;
      clear(sum).append(s.tldr ? h('div', h('b.sumh', 'TL;DR'), h('p', s.tldr)) : null,
        s.outline.length ? h('div', h('b.sumh', 'Inside'), h('div.topics', s.outline.map(o => h('span.topic', o)))) : null,
        s.install ? h('div', h('b.sumh', 'Try it'), h('pre.code', h('code', s.install))) : null,
        !s.tldr && !s.outline.length ? h('p.dim', 'No readable README summary.') : null);
    }).catch(() => clear(sum).append(h('p.dim', 'No README found.')));
    // drag to swipe
    let sx = 0, dx = 0, dy = 0, drag = false;
    card.addEventListener('pointerdown', e => { if (e.target.closest('a,button,pre')) return; drag = true; sx = e.clientX; card.setPointerCapture(e.pointerId); card.style.transition = 'none'; });
    card.addEventListener('pointermove', e => { if (!drag) return; dx = e.clientX - sx; card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; card.dataset.hint = dx > 60 ? 'SAVE' : dx < -60 ? 'SKIP' : ''; });
    card.addEventListener('pointerup', () => { if (!drag) return; drag = false; card.style.transition = ''; if (dx > 110) act('save'); else if (dx < -110) act('skip'); else { card.style.transform = ''; card.dataset.hint = ''; } dx = 0; });
    stage.append(h('div.rcard.under'), card, h('div.rbtns', h('button.btn.lg', { onclick: () => act('skip') }, '✕ Skip'), h('button.btn.lg', { onclick: () => act('later') }, '🕮 Later'), h('button.btn.primary.lg', { onclick: () => act('save') }, '★ Save')),
      h('p.dim.center', '← skip · ↓ later · → save · Enter open'));
  }
  deck(src).then(list => { if (!alive) return; items = list; render(); }).catch(e => alive && clear(stage).append(errorBox(e, () => location.reload())));
  return () => { alive = false; removeEventListener('keydown', keyH); };
}

function queue(view) {
  const box = h('div.rows'); view.append(box);
  const draw = () => {
    clear(box); const l = readlist.list();
    if (!l.length) return box.append(empty('🕮', 'Nothing queued', 'Use “Later” in the deck, or the menu on any repo card.'));
    l.forEach(x => { const [o, n] = x.fn.split('/'); box.append(h('article.row-item', { class: x.done ? 'doneitem' : '' }, h('div.ri-h',
      h('input', { type: 'checkbox', checked: x.done, 'aria-label': 'done', onchange: e => { readlist.done(x.fn, e.target.checked); draw(); } }),
      h('a.ri-t', { href: href(['repo', o, n]) }, x.fn), h('span.dim', timeAgo(new Date(x.added).toISOString())),
      h('button.iconbtn', { 'aria-label': 'remove', onclick: () => { readlist.remove(x.fn); draw(); } }, '✕')))); });
  };
  draw();
}
