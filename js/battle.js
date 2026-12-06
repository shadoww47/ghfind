// repo battles: two repos fight on RPG stats, fighting-game style
import { h, clear, fmt, validFn, toast, copy, isoDaysAgo } from './util.js';
import { gh } from './api.js';
import { href, go } from './router.js';
import { powerStats, totalPower } from './power.js';
import { rarityOf, track, sfx } from './game.js';
import { repoCardCanvas, savePng } from './share.js';
import { library, selection } from './store.js';
import { avatar } from './cards.js';
import { confetti } from './fx.js';
import { errorBox, skeleton } from './ui.js';

const STATS = [['POWER', '⭐', 'stars'], ['REACH', '🍴', 'forks'], ['SPEED', '⚡', 'freshness'], ['DEFENSE', '🛡', 'health'], ['STAMINA', '🏔', 'age']];

export function battleView(root, ctx) {
  const a = ctx.params.get('a') || '', b = ctx.params.get('b') || '';
  const view = h('div.view.battle');
  root.append(view);
  let alive = true; const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(() => alive && fn(), ms));
  const cleanup = () => { alive = false; timers.forEach(clearTimeout); };

  if (!validFn(a) || !validFn(b)) { picker(view, a, b); return cleanup; }
  view.append(skeleton(2));
  (async () => {
    try {
      const [ra, rb] = await Promise.all([gh('/repos/' + a), gh('/repos/' + b)]).then(x => x.map(y => y.data));
      if (!alive) return;
      clear(view); fight(view, ra, rb, later); track('battle', a.toLowerCase() + '|' + b.toLowerCase());
    } catch (e) { if (alive) clear(view).append(errorBox(e, () => location.reload())); }
  })();
  return cleanup;
}

function picker(view, a, b) {
  const ia = h('input.txt', { placeholder: 'owner/name', value: a, maxlength: 80, 'aria-label': 'fighter 1' });
  const ib = h('input.txt', { placeholder: 'owner/name', value: b, maxlength: 80, 'aria-label': 'fighter 2' });
  const go2 = () => { if (validFn(ia.value.trim()) && validFn(ib.value.trim())) go('battle', { a: ia.value.trim(), b: ib.value.trim() }); else toast('enter two repos like owner/name'); };
  const quick = [...new Set([...selection, ...Object.keys(library.items)])].slice(0, 8);
  view.append(h('header.pagehead', h('h1', '⚔️ ', h('span.grad', 'Repo Arena')), h('p.sub', 'Pick two repositories and watch them fight on POWER, REACH, SPEED, DEFENSE and STAMINA.')),
    h('div.versus-pick', ia, h('span.vs', 'VS'), ib), h('div.row.wrap', h('button.btn.primary.lg', { onclick: go2 }, 'FIGHT! ⚔'),
      h('button.btn.lg', { onclick: async e => {
        const btn = e.currentTarget; btn.disabled = true;
        try {
          const lang = ['lua', 'rust', 'go', 'python', 'javascript', 'zig'][Math.floor(Math.random() * 6)];
          const { data } = await gh('/search/repositories', { params: { q: `language:${lang} stars:>2000`, sort: 'stars', per_page: 30 } });
          const pool = data.items.sort(() => Math.random() - .5);
          go('battle', { a: pool[0].full_name, b: pool[1].full_name });
        } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
      } }, '🎲 Random matchup')),
    quick.length ? h('div', h('p.dim', 'Your repos:'), h('div.ideas', quick.map(q => h('button.idea', { onclick: () => { (!ia.value ? ia : ib).value = q; } }, q)))) : null,
    h('p.dim', 'Examples: neovim/neovim vs helix-editor/helix · denoland/deno vs oven-sh/bun'));
}

function fighter(r, side) {
  const rar = rarityOf(r.stargazers_count);
  const hp = h('i', { style: { width: '100%' } });
  return { r, side, hp, el: h('div.fighter', { class: `${side} r-${rar.id}` },
    h('div.hpbar', hp), avatar(r.owner.avatar_url, 240, 'av fav'), h('div.rarity-tag', rar.name),
    h('h2', h('a', { href: href(['repo', ...r.full_name.split('/')]) }, r.name)), h('div.dim', r.owner.login),
    h('div.meta', r.language && h('span.pill', r.language), h('span.m', '★ ' + fmt(r.stargazers_count)), h('span.m', '⌥ ' + fmt(r.forks_count)))) };
}

function fight(view, ra, rb, later) {
  const sa = powerStats(ra), sb = powerStats(rb);
  const A = fighter(ra, 'left'), B = fighter(rb, 'right');
  const log = h('div.battlelog'), score = h('div.score', '0 : 0');
  const rows = STATS.map(([k, ic, hint]) => {
    const fa = h('i', { style: { width: '0%' } }), fb = h('i', { style: { width: '0%' } });
    return { k, fa, fb, el: h('div.brow', h('span.bv', '0'), h('div.bbar.l', fa), h('div.blabel', h('b', ic + ' ' + k), h('small', hint)), h('div.bbar.r', fb), h('span.bv', '0')) };
  });
  const arena = h('div.arena', A.el, h('div.mid', h('div.vsbig', 'VS'), score, ...rows.map(r => r.el)), B.el);
  view.append(h('header.pagehead', h('h1', '⚔️ ', h('span.grad', ra.name + ' vs ' + rb.name))), arena, log,
    h('div.row.wrap.center', h('button.btn', { onclick: () => location.reload() }, '↻ Rematch'), h('a.btn', { href: '#/battle' }, '🆕 New fight'),
      h('button.btn', { onclick: () => copy(location.href, 'battle link copied') }, '🔗 Share fight')));

  let wa = 0, wb = 0, lostA = 0, lostB = 0;
  rows.forEach((row, i) => later(() => {
    const va = sa[row.k], vb = sb[row.k];
    row.fa.style.width = va + '%'; row.fb.style.width = vb + '%';
    row.el.children[0].textContent = va; row.el.children[4].textContent = vb;
    const win = va === vb ? 0 : va > vb ? 1 : -1;
    row.el.classList.add(win > 0 ? 'wl' : win < 0 ? 'wr' : 'tie');
    if (win > 0) { wa++; lostB++; B.hp.style.width = Math.max(0, 100 - lostB * 20) + '%'; B.el.classList.add('hit'); setTimeout(() => B.el.classList.remove('hit'), 500); }
    if (win < 0) { wb++; lostA++; A.hp.style.width = Math.max(0, 100 - lostA * 20) + '%'; A.el.classList.add('hit'); setTimeout(() => A.el.classList.remove('hit'), 500); }
    score.textContent = `${wa} : ${wb}`; sfx('click');
    log.append(h('p', `Round ${i + 1} · ${row.k}: ${win === 0 ? 'draw' : (win > 0 ? ra.name : rb.name) + ' wins'} (${va} vs ${vb})`));
  }, 900 + i * 1100));

  later(() => {
    const ta = totalPower(sa), tb = totalPower(sb);
    const winner = wa !== wb ? (wa > wb ? A : B) : (ta >= tb ? A : B), loser = winner === A ? B : A;
    winner.el.classList.add('winner'); loser.el.classList.add('loser'); loser.hp.style.width = '0%'; sfx('level');
    confetti(winner.side === 'left' ? innerWidth * .25 : innerWidth * .75, innerHeight * .4);
    const pw = winner === A ? sa : sb;
    log.append(h('div.ko', h('b', 'K.O.!'), ` ${winner.r.full_name} wins ${Math.max(wa, wb)}-${Math.min(wa, wb)}` + (wa === wb ? ` on total power (${ta} vs ${tb})` : '')),
      h('div.row.center', h('button.btn.primary', { onclick: async e => { const btn = e.currentTarget; btn.disabled = true; savePng(await repoCardCanvas(winner.r, pw), 'ghfind-' + winner.r.name); toast('winner card saved', 'ok'); btn.disabled = false; } }, '🖼 Download winner card')));
  }, 900 + STATS.length * 1100 + 400);
}
