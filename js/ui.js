// shared UI pieces: modal, popover, prompt, pager, chips, error/empty states
import { h, $, $$, clear, motionOn } from './util.js';
import { icon } from './icons.js';

export function modal(content, { title = '', wide = false, onClose } = {}) {
  const close = () => {
    document.removeEventListener('keydown', esc, true);
    box.classList.remove('on');
    setTimeout(() => box.remove(), 220);
    onClose && onClose();
  };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const box = h('div.modal',
    h('div.modal-back', { onclick: close }),
    h('div.modal-card', { class: wide ? 'wide' : '', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div.modal-h', h('h3', title), h('button.iconbtn', { onclick: close, 'aria-label': 'close' }, '✕')),
      h('div.modal-b', content)));
  document.body.append(box);
  document.addEventListener('keydown', esc, true);
  requestAnimationFrame(() => box.classList.add('on'));
  const f = box.querySelector('input,textarea,select,button.primary');
  if (f) { f.focus(); setTimeout(() => f.focus(), 60); }
  return { close, el: box };
}

export function askText(title, { value = '', placeholder = '', ok = 'Save', multiline = false } = {}) {
  return new Promise(res => {
    let done = false;
    const fin = v => { if (!done) { done = true; res(v); m.close(); } };
    const inp = multiline ? h('textarea', { rows: 5, placeholder, value }) : h('input', { type: 'text', placeholder, value, maxlength: 120 });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && (!multiline || e.ctrlKey)) fin(inp.value); });
    const m = modal(h('div.stack', inp, h('div.row.end',
      h('button.btn', { onclick: () => fin(null) }, 'Cancel'),
      h('button.btn.primary', { onclick: () => fin(inp.value) }, ok))), { title, onClose: () => { if (!done) { done = true; res(null); } } });
  });
}

export function confirmBox(msg, ok = 'Confirm', danger = true) {
  return new Promise(res => {
    let done = false;
    const fin = v => { if (!done) { done = true; res(v); m.close(); } };
    const m = modal(h('div.stack', h('p', msg), h('div.row.end',
      h('button.btn', { onclick: () => fin(false) }, 'Cancel'),
      h('button.btn.primary', { class: danger ? 'danger' : '', onclick: () => fin(true) }, ok))),
      { title: 'Are you sure?', onClose: () => { if (!done) { done = true; res(false); } } });
  });
}

let openPop = null;
export function popover(anchor, content) {
  closePop();
  const p = h('div.pop', content);
  document.body.append(p);
  const r = anchor.getBoundingClientRect();
  const left = Math.min(innerWidth - p.offsetWidth - 8, Math.max(8, r.left));
  const below = r.bottom + 6 + p.offsetHeight < innerHeight;
  p.style.left = left + 'px';
  p.style.top = (below ? r.bottom + 6 : Math.max(8, r.top - p.offsetHeight - 6)) + 'px';
  requestAnimationFrame(() => p.classList.add('on'));
  const away = e => { if (!p.contains(e.target) && !anchor.contains(e.target)) closePop(); };
  const key = e => { if (e.key === 'Escape') closePop(); };
  setTimeout(() => { document.addEventListener('pointerdown', away); document.addEventListener('keydown', key); }, 0);
  openPop = { p, away, key };
  return p;
}
export function closePop() {
  if (!openPop) return;
  document.removeEventListener('pointerdown', openPop.away);
  document.removeEventListener('keydown', openPop.key);
  openPop.p.remove(); openPop = null;
}

/** group of selectable chips. opts: [[value,label]] */
export function chips(opts, value, onPick, { custom = false, ph = '' } = {}) {
  const known = opts.some(o => o[0] === value);
  const wrap = h('div.chips', opts.map(([v, l]) =>
    h('button.chip', { class: v === value ? 'on' : '', type: 'button', onclick: e => { wrap.querySelectorAll('.chip').forEach(c => c.classList.remove('on')); e.currentTarget.classList.add('on'); onPick(v); } }, l)));
  if (custom) {
    const inp = h('input.chip.chip-in', { type: 'text', placeholder: ph || 'other', value: known ? '' : value, 'aria-label': ph });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') onPick(inp.value.trim()); });
    inp.addEventListener('change', () => { if (inp.value.trim() !== (known ? '' : value)) onPick(inp.value.trim()); });
    wrap.append(inp);
  }
  return wrap;
}

export function field(label, ...ctrl) { return h('div.field', h('label', label), ...ctrl); }

export function pager(page, pages, onPage) {
  if (pages <= 1) return h('span');
  const nums = new Set([1, pages, page, page - 1, page + 1, page - 2, page + 2]);
  const list = [...nums].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = [h('button.pg', { disabled: page <= 1, onclick: () => onPage(page - 1) }, '‹ Prev')];
  let prev = 0;
  for (const n of list) {
    if (n - prev > 1) out.push(h('span.pg-gap', icon('dot')));
    out.push(h('button.pg', { class: n === page ? 'on' : '', onclick: () => onPage(n) }, String(n)));
    prev = n;
  }
  out.push(h('button.pg', { disabled: page >= pages, onclick: () => onPage(page + 1) }, 'Next ›'));
  return h('nav.pager', { 'aria-label': 'pages' }, out);
}

export function skeleton(n = 6, cls = '') {
  return h('div.grid', { class: cls }, Array.from({ length: n }, () =>
    h('div.card.skel', h('div.sk.sk-t'), h('div.sk'), h('div.sk.w70'), h('div.sk.w40'))));
}

export function empty(icon, title, sub, ...actions) {
  return h('div.empty', h('div.empty-i', icon), h('h3', title), sub && h('p.muted', sub), actions.length ? h('div.row.center', actions) : null);
}

export function errorBox(err, retry) {
  return h('div.empty.err', h('div.empty-i', err?.offline ? '📡' : '⚠️'), h('h3', err?.needsToken ? 'Token needed' : 'Something went wrong'),
    h('p.muted', err?.message || 'Unknown error'),
    h('div.row.center', retry && h('button.btn.primary', { onclick: retry }, 'Try again'),
      (err?.needsToken || err?.status === 429) && h('a.btn', { href: '#/settings' }, 'Open settings')));
}

export function tabs(items, active, onPick) {
  return h('div.tabs', { role: 'tablist' }, items.map(([k, label, count]) =>
    h('button.tab', { class: k === active ? 'on' : '', role: 'tab', 'aria-selected': k === active, onclick: () => onPick(k) },
      label, count != null && h('span.tab-n', String(count)))));
}

export function stagger(container) {
  if (!motionOn()) return;
  [...container.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 14)));
}
