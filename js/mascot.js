// Byte, the pixel mascot. Reacts to XP, level-ups and quiet time.
import { h, $ } from './util.js';
import { on, emit, settings, saveSettings } from './store.js';

const PAL = { k: '#1a1033', b: 'var(--a2)', w: '#ffffff', p: 'var(--a1)', y: '#ffd23f', g: 'var(--a3)' };
const BASE = ['.....yy.....', '......k.....', '..kkkkkkkk..', '.kbbbbbbbbk.', '.kbwkbbwkbk.', '.kbwkbbwkbk.', '.kbbbbbbbbk.', '.kbpbkkbpbk.', '.kbbbbbbbbk.', '..kkkkkkkk..', '..kb.kk.bk..', '..kk.kk.kk..'];
const MOODS = {
  idle: BASE,
  blink: BASE.map((r, i) => i === 4 ? '.kbkkbbkkbk.' : i === 5 ? '.kbbbbbbbbk.' : r),
  cheer: BASE.map((r, i) => i === 7 ? '.kbpbwwbpbk.' : i === 8 ? '.kbbkwwkbbk.' : r),
  sleep: BASE.map((r, i) => i === 4 ? '.kbkkbbkkbk.' : i === 5 ? '.kbbbbbbbbk.' : i === 7 ? '.kbpbbbbpbk.' : r),
};
const TIPS = ['Press Ctrl/⌘ K for the command palette.', 'Double-tap a Discover card to save it.', 'Try the Repo Arena: pick two repos and make them fight!', 'Daily quests reset at midnight. Keep your streak alive 🔥', 'Open an awesome list and explore it section by section.', 'The Reader turns READMEs into quick flash cards.', 'Level up to unlock new themes in Settings.', 'Analyze any developer to get a share card.', 'Press ? to see every keyboard shortcut.'];

function art(mood) {
  const rects = [];
  MOODS[mood].forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') rects.push(h('rect', { x, y, width: 1, height: 1, fill: PAL[c] })); }));
  if (mood === 'sleep') rects.push(h('text', { x: 9, y: 3, class: 'zzz', 'font-size': 3 }, 'z'));
  return h('svg', { viewBox: '0 0 12 12', 'shape-rendering': 'crispEdges', role: 'img', 'aria-label': 'Byte the mascot' }, rects);
}

export function initMascot() {
  if (!settings.mascot) return;
  const box = h('button#mascot.mascot', { 'aria-label': 'mascot tips', title: 'Byte' });
  const bubble = h('div.bubble', { hidden: true });
  const body = h('div.mbody');
  box.append(body);
  document.body.append(bubble, box);
  let mood = 'idle', idleT, sayT, tip = 0;
  const set = m => { mood = m; body.replaceChildren(art(m)); box.dataset.mood = m; };
  const say = (t, ms = 3600) => { bubble.textContent = t; bubble.hidden = false; clearTimeout(sayT); sayT = setTimeout(() => { bubble.hidden = true; }, ms); };
  const wake = () => { if (mood === 'sleep') { set('idle'); say('Welcome back!'); } clearTimeout(idleT); idleT = setTimeout(() => { set('sleep'); }, 90000); };
  set('idle'); wake();
  ['pointermove', 'keydown', 'scroll', 'pointerdown'].forEach(ev => addEventListener(ev, wake, { passive: true }));
  setInterval(() => { if (mood === 'idle') { set('blink'); setTimeout(() => mood === 'blink' && set('idle'), 160); } }, 4200);
  box.addEventListener('click', () => { set('cheer'); say(TIPS[tip++ % TIPS.length], 5000); setTimeout(() => set('idle'), 1200); });
  on('mascot', e => { set('cheer'); say(e.detail.say || 'Nice!', 3200); box.classList.add('jump'); setTimeout(() => { box.classList.remove('jump'); set('idle'); }, 1400); });
  setTimeout(() => say('Hi! I am Byte. Tap me for tips.', 4200), 1500);
}
export const mascotCheer = say => emit('mascot', { say });
