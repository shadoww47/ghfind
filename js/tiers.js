// tier lists: drag repos into S/A/B/C/D, export as image or link
import { h, clear, debounce, toast, copy, validFn, b64u, unb64u, uid } from './util.js';
import { store, library, emit } from './store.js';
import { gh } from './api.js';
import { avatar } from './cards.js';
import { modal, askText, confirmBox } from './ui.js';
import { tiersCanvas, savePng } from './share.js';
import { track } from './game.js';
import { href, setParams } from './router.js';

const TIERS = ['S', 'A', 'B', 'C', 'D'];
const COL = { S: '#ff5470', A: '#ff9f43', B: '#ffd23f', C: '#2cf5a0', D: '#4f8bff' };
const blank = name => ({ id: uid(), name, rows: Object.fromEntries(TIERS.map(t => [t, []])), pool: [] });
const load = () => { const d = store.get('tiers', null); return d && d.lists?.length ? d : { cur: null, lists: [] }; };
const save = d => store.set('tiers', d);

export function tiersView(root, ctx) {
  let data = load();
  const shared = ctx.params.get('d');
  let ro = null;
  if (shared) {
    try { const j = JSON.parse(unb64u(shared)); ro = blank(String(j.n || 'Shared tier list').slice(0, 60)); for (const t of TIERS) ro.rows[t] = (j.t?.[t] || []).filter(validFn).slice(0, 30); ro.pool = (j.p || []).filter(validFn).slice(0, 30); } catch { /* ignore broken link */ }
  }
  if (!data.lists.length) { const l = blank('My tier list'); data = { cur: l.id, lists: [l] }; save(data); }
  let list = ro || data.lists.find(l => l.id === data.cur) || data.lists[0];
  let picked = null;
  const view = h('div.view.tiers');
  root.append(view);

  const persist = () => { if (!ro) save(data); };
  const move = (fn, to) => {
    for (const t of TIERS) list.rows[t] = list.rows[t].filter(x => x !== fn);
    list.pool = list.pool.filter(x => x !== fn);
    if (to === 'pool') list.pool.push(fn); else if (to) list.rows[to].push(fn);
    persist(); if (to && to !== 'pool') track('tier', list.id); draw();
  };
  const add = fn => {
    if (!validFn(fn)) return false;
    if ([...list.pool, ...TIERS.flatMap(t => list.rows[t])].includes(fn)) { toast('already on the list'); return false; }
    list.pool.push(fn); persist(); draw(); return true;
  };

  function chip(fn) {
    const [o, n] = fn.split('/');
    const c = h('div.tchip', { draggable: true, tabindex: 0, class: picked === fn ? 'sel' : '', title: `${fn}  (keys: S A B C D = tier, P = pool, Del = remove)` },
      avatar(`https://avatars.githubusercontent.com/${encodeURIComponent(o)}`, 64, 'av sm'), h('span', n),
      h('button.tx', { 'aria-label': 'remove', onclick: e => { e.stopPropagation(); move(fn, null); } }, '✕'));
    c.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', fn); e.dataTransfer.effectAllowed = 'move'; c.classList.add('drag'); });
    c.addEventListener('dragend', () => c.classList.remove('drag'));
    c.addEventListener('click', () => { picked = picked === fn ? null : fn; draw(); });
    c.addEventListener('keydown', e => {
      const k = e.key.toUpperCase();
      if (TIERS.includes(k)) { e.preventDefault(); move(fn, k); } else if (k === 'P') move(fn, 'pool'); else if (e.key === 'Delete' || e.key === 'Backspace') move(fn, null);
    });
    return c;
  }
  const zone = (to, ...kids) => {
    const z = h('div.tzone', { data: { to } }, ...kids);
    z.addEventListener('dragover', e => { e.preventDefault(); z.classList.add('over'); });
    z.addEventListener('dragleave', () => z.classList.remove('over'));
    z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); const fn = e.dataTransfer.getData('text/plain'); if (validFn(fn)) move(fn, to); });
    z.addEventListener('click', e => { if (picked && !e.target.closest('.tchip')) { const p = picked; picked = null; move(p, to); } });
    return z;
  };

  function draw() {
    clear(view);
    const title = h('input.txt.title', { value: list.name, maxlength: 60, 'aria-label': 'list title', readonly: !!ro });
    title.addEventListener('change', () => { list.name = title.value.trim() || 'Tier list'; persist(); });
    const addIn = h('input.txt', { placeholder: 'add owner/name, or type to search…', 'aria-label': 'add repo', maxlength: 80 });
    const sugg = h('div.sugg');
    const find = debounce(async () => {
      const q = addIn.value.trim(); clear(sugg);
      if (q.length < 3 || validFn(q)) return;
      try { const { data: d } = await gh('/search/repositories', { params: { q, per_page: 6, sort: 'stars' } }); d.items.forEach(r => sugg.append(h('button.chip', { onclick: () => { add(r.full_name); addIn.value = ''; clear(sugg); } }, r.full_name))); } catch { /* ignore */ }
    }, 450);
    addIn.addEventListener('input', find);
    addIn.addEventListener('keydown', e => { if (e.key === 'Enter' && add(addIn.value.trim())) addIn.value = ''; });
    const snapshot = () => ({ n: list.name, t: Object.fromEntries(TIERS.map(t => [t, list.rows[t]])), p: list.pool });
    view.append(h('header.pagehead', h('h1', '🏆 ', h('span.grad', 'Tier lists')), ro ? h('p.sub', 'Someone shared this tier list with you.') : h('p.sub', 'Drag repos into tiers, or click a chip and then a tier. Keyboard: focus a chip and press S A B C D.')),
      h('div.row.wrap', title, !ro && h('select', { 'aria-label': 'switch list', onchange: e => { data.cur = e.target.value; save(data); list = data.lists.find(l => l.id === data.cur); picked = null; draw(); } },
        data.lists.map(l => h('option', { value: l.id, selected: l.id === list.id }, l.name))),
        !ro && h('button.btn.sm', { onclick: async () => { const n = await askText('New tier list', { placeholder: 'e.g. Best CLI tools', ok: 'Create' }); if (n) { const l = blank(n); data.lists.push(l); data.cur = l.id; list = l; save(data); draw(); } } }, '＋ New'),
        !ro && data.lists.length > 1 && h('button.btn.sm.danger', { onclick: async () => { if (await confirmBox(`Delete “${list.name}”?`, 'Delete')) { data.lists = data.lists.filter(l => l.id !== list.id); data.cur = data.lists[0].id; list = data.lists[0]; save(data); draw(); } } }, '🗑'),
        ro && h('button.btn.primary', { onclick: () => { const l = { ...list, id: uid() }; data.lists.push(l); data.cur = l.id; save(data); setParams({ d: '' }); } }, 'Save a copy')),
      h('div.tierboard', TIERS.map(t => h('div.trow', h('div.tlabel', { style: { background: COL[t] } }, t), zone(t, list.rows[t].map(chip))))),
      h('section.panel', h('h3', 'Pool'), zone('pool', list.pool.length ? list.pool.map(chip) : h('span.dim', 'Add repositories below, then place them.')),
        !ro && h('div.row.wrap', addIn, h('button.btn.sm', { onclick: () => { const fresh = Object.keys(library.items).filter(f => !list.pool.includes(f) && !TIERS.some(t => list.rows[t].includes(f))).slice(0, 20); fresh.forEach(f => list.pool.push(f)); persist(); draw(); toast(fresh.length ? `added ${fresh.length} from your library` : 'nothing new in your library'); } }, '📚 From library')), sugg),
      h('div.row.wrap.center', h('button.btn.primary', { onclick: () => { savePng(tiersCanvas(list), 'ghfind-tiers'); track('tier', list.id + 'x'); toast('image saved', 'ok'); } }, '🖼 Download image'),
        h('button.btn', { onclick: () => copy(location.origin + location.pathname + href('tiers', { d: b64u(JSON.stringify(snapshot())) }), 'share link copied') }, '🔗 Share link')));
  }
  draw();
}
