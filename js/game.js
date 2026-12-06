// the game layer: XP, levels, streaks, badges, quests, sound
import { h, $, toast, fmt } from './util.js';
import { store, emit, on, settings } from './store.js';
import { confetti } from './fx.js';

const KEY = 'game';
const blank = () => ({ xp: 0, stats: {}, badges: {}, last: '', streak: 0, best: 0, days: 0, history: [], questsDone: 0,
  daily: { date: '', c: {}, done: {} }, weekly: { week: '', c: {}, done: {} }, seen: {}, today: { date: '', xp: 0 }, bestDay: 0, langs: [] });
export const G = Object.assign(blank(), store.get(KEY, {}));
const persist = () => { store.set(KEY, G); emit('game'); };

const pad = n => String(n).padStart(2, '0');
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const weekStr = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayStr(d); };
const hash = s => { let x = 7; for (const c of s) x = (x * 33 + c.charCodeAt(0)) >>> 0; return x; };

// ── levels ────────────────────────────────────────────────────────
export const need = L => Math.round(30 * Math.pow(Math.max(0, L - 1), 1.8));
export function levelInfo(xp = G.xp) {
  let L = 1; while (xp >= need(L + 1)) L++;
  const a = need(L), b = need(L + 1);
  return { level: L, cur: xp - a, span: b - a, pct: Math.round(((xp - a) / (b - a)) * 100), next: b };
}
const TITLES = [[1, 'Rookie', '🐣'], [3, 'Scout', '🔭'], [5, 'Explorer', '🧭'], [8, 'Ranger', '🏹'], [12, 'Pathfinder', '🗺️'], [16, 'Hacker', '💻'], [20, 'Wizard', '🧙'], [25, 'Architect', '🏛️'], [30, 'Legend', '👑']];
export const titleFor = L => [...TITLES].reverse().find(t => L >= t[0]);

// ── rarity (used for repo cards, battles, share images) ───────────
export const RARITIES = [['common', 'Common', 0], ['uncommon', 'Uncommon', 1000], ['rare', 'Rare', 5000], ['epic', 'Epic', 20000], ['legendary', 'Legendary', 60000]];
export function rarityOf(stars) {
  let r = RARITIES[0];
  for (const x of RARITIES) if ((stars || 0) >= x[2]) r = x;
  return { id: r[0], name: r[1] };
}

// ── badges ────────────────────────────────────────────────────────
const S = k => G.stats[k] || 0;
export const BADGES = [
  { id: 'first', icon: '🐣', name: 'Hatchling', desc: 'Run your first search', r: 'common', t: () => S('searches') >= 1 },
  { id: 's25', icon: '🔎', name: 'Detective', desc: 'Run 25 searches', r: 'common', t: () => S('searches') >= 25 },
  { id: 's250', icon: '🕵️', name: 'Sherlock', desc: 'Run 250 searches', r: 'rare', t: () => S('searches') >= 250 },
  { id: 'v25', icon: '🧭', name: 'Explorer', desc: 'Open 25 repository pages', r: 'common', t: () => S('repoViews') >= 25 },
  { id: 'v200', icon: '🗺️', name: 'Cartographer', desc: 'Open 200 repository pages', r: 'rare', t: () => S('repoViews') >= 200 },
  { id: 'save10', icon: '📚', name: 'Collector', desc: 'Save 10 repos', r: 'common', t: () => S('saves') >= 10 },
  { id: 'save50', icon: '🗄️', name: 'Hoarder', desc: 'Save 50 repos', r: 'rare', t: () => S('saves') >= 50 },
  { id: 'slide100', icon: '🎬', name: 'Binge Scroller', desc: 'See 100 Discover cards', r: 'rare', t: () => S('slides') >= 100 },
  { id: 'quiz', icon: '✨', name: 'Self-aware', desc: 'Finish the Ask me quiz', r: 'common', t: () => S('quizzes') >= 1 },
  { id: 'battle1', icon: '⚔️', name: 'First Blood', desc: 'Fight a repo battle', r: 'common', t: () => S('battles') >= 1 },
  { id: 'battle10', icon: '🏟️', name: 'Gladiator', desc: 'Fight 10 battles', r: 'epic', t: () => S('battles') >= 10 },
  { id: 'tier1', icon: '🏆', name: 'Critic', desc: 'Build a tier list', r: 'common', t: () => S('tiers') >= 1 },
  { id: 'an5', icon: '🧬', name: 'Profiler', desc: 'Analyze 5 developers', r: 'rare', t: () => S('analyses') >= 5 },
  { id: 'cmp', icon: '⚖️', name: 'Judge', desc: 'Compare repos 5 times', r: 'common', t: () => S('compares') >= 5 },
  { id: 'watch', icon: '🔔', name: 'Lookout', desc: 'Create an alert watch', r: 'common', t: () => S('watches') >= 1 },
  { id: 'exp3', icon: '📤', name: 'Archivist', desc: 'Export data 3 times', r: 'common', t: () => S('exports') >= 3 },
  { id: 'read50', icon: '📖', name: 'Bookworm', desc: 'Triage 50 repos in Reader', r: 'rare', t: () => S('reads') >= 50 },
  { id: 'aw50', icon: '🌟', name: 'Completionist', desc: 'Explore 50 awesome-list entries', r: 'rare', t: () => S('awesomes') >= 50 },
  { id: 'lang8', icon: '🌍', name: 'Polyglot', desc: 'Browse 8 different languages', r: 'rare', t: () => G.langs.length >= 8 },
  { id: 'st3', icon: '🔥', name: 'On Fire', desc: '3 day streak', r: 'common', t: () => G.best >= 3 },
  { id: 'st7', icon: '🌋', name: 'Unstoppable', desc: '7 day streak', r: 'rare', t: () => G.best >= 7 },
  { id: 'st30', icon: '☄️', name: 'Eternal Flame', desc: '30 day streak', r: 'legendary', t: () => G.best >= 30 },
  { id: 'lv5', icon: '⭐', name: 'Level 5', desc: 'Reach level 5', r: 'common', t: () => levelInfo().level >= 5 },
  { id: 'lv10', icon: '🌠', name: 'Level 10', desc: 'Reach level 10', r: 'epic', t: () => levelInfo().level >= 10 },
  { id: 'lv25', icon: '👑', name: 'Level 25', desc: 'Reach level 25', r: 'legendary', t: () => levelInfo().level >= 25 },
  { id: 'q10', icon: '🎯', name: 'Quest Hunter', desc: 'Complete 10 quests', r: 'rare', t: () => G.questsDone >= 10 },
  { id: 'night', icon: '🦉', name: 'Night Owl', desc: 'Visit between midnight and 5am', r: 'common', t: () => S('night') >= 1 },
  { id: 'konami', icon: '🕹️', name: 'Cheat Code', desc: '↑↑↓↓←→←→ B A', r: 'epic', t: () => S('konami') >= 1 },
];
const BXP = { common: 15, rare: 50, epic: 120, legendary: 300 };

// ── quests ────────────────────────────────────────────────────────
const DAILY = [
  { id: 'd-search', text: 'Run 3 searches', stat: 'searches', n: 3, xp: 20 }, { id: 'd-repo', text: 'Open 3 repository pages', stat: 'repoViews', n: 3, xp: 20 },
  { id: 'd-save', text: 'Save 2 repos', stat: 'saves', n: 2, xp: 25 }, { id: 'd-slide', text: 'See 10 Discover cards', stat: 'slides', n: 10, xp: 25 },
  { id: 'd-read', text: 'Triage 5 repos in Reader', stat: 'reads', n: 5, xp: 25 }, { id: 'd-battle', text: 'Fight 1 repo battle', stat: 'battles', n: 1, xp: 30 },
  { id: 'd-aw', text: 'Explore 5 awesome-list entries', stat: 'awesomes', n: 5, xp: 25 }, { id: 'd-cmp', text: 'Compare repos once', stat: 'compares', n: 1, xp: 20 },
  { id: 'd-an', text: 'Analyze a developer', stat: 'analyses', n: 1, xp: 25 }, { id: 'd-tier', text: 'Work on a tier list', stat: 'tiers', n: 1, xp: 30 },
];
const WEEKLY = [
  { id: 'w-search', text: 'Run 25 searches', stat: 'searches', n: 25, xp: 120 }, { id: 'w-save', text: 'Save 10 repos', stat: 'saves', n: 10, xp: 120 },
  { id: 'w-battle', text: 'Fight 5 battles', stat: 'battles', n: 5, xp: 150 }, { id: 'w-view', text: 'Open 30 repository pages', stat: 'repoViews', n: 30, xp: 130 },
  { id: 'w-slide', text: 'See 60 Discover cards', stat: 'slides', n: 60, xp: 120 }, { id: 'w-read', text: 'Triage 25 repos in Reader', stat: 'reads', n: 25, xp: 130 },
];
const pickQuests = (pool, seed, n) => [...pool].sort((a, b) => hash(a.id + seed) - hash(b.id + seed)).slice(0, n);
export const dailyQuests = () => pickQuests(DAILY, G.daily.date || dayStr(), 3);
export const weeklyQuests = () => pickQuests(WEEKLY, G.weekly.week || weekStr(), 2);
export const questProgress = (q, scope = 'daily') => Math.min(q.n, (G[scope].c[q.stat] || 0));

// ── events ────────────────────────────────────────────────────────
const EV = {
  search: { xp: 2, cap: 10, stat: 'searches' }, repoview: { xp: 3, cap: 15, stat: 'repoViews' }, save: { xp: 5, cap: 20, stat: 'saves' },
  slide: { xp: 1, cap: 30, stat: 'slides' }, quiz: { xp: 25, cap: 1, stat: 'quizzes' }, compare: { xp: 8, cap: 5, stat: 'compares' },
  battle: { xp: 15, cap: 6, stat: 'battles' }, tier: { xp: 20, cap: 3, stat: 'tiers' }, analyze: { xp: 8, cap: 6, stat: 'analyses' },
  watch: { xp: 10, cap: 3, stat: 'watches' }, collection: { xp: 10, cap: 3, stat: 'collections' }, export: { xp: 5, cap: 3, stat: 'exports' },
  read: { xp: 2, cap: 20, stat: 'reads' }, awesome: { xp: 1, cap: 20, stat: 'awesomes' }, share: { xp: 3, cap: 5, stat: 'shares' },
  video: { xp: 4, cap: 5, stat: 'videos' }, hall: { xp: 3, cap: 2, stat: 'halls' }, konami: { xp: 100, cap: 1, stat: 'konami' },
};

let busy = false, pendingXp = 0, floatTimer = 0;
const popups = [];
let popping = false;
const pump = () => {
  if (popping || !popups.length) return;
  popping = true; const f = popups.shift(); f();
  setTimeout(() => { popping = false; pump(); }, 1500);
};

function rollover() {
  const today = dayStr();
  if (G.daily.date !== today) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    G.streak = G.last === dayStr(y) ? G.streak + 1 : 1;
    G.best = Math.max(G.best, G.streak);
    G.last = today; G.days++;
    G.history = [...G.history.filter(d => d !== today), today].slice(-120);
    G.daily = { date: today, c: {}, done: {} }; G.seen = {};
    G.today = { date: today, xp: 0 };
    if (new Date().getHours() < 5) G.stats.night = 1;
    gain(10 + Math.min(20, G.streak * 2), 'daily bonus');
  }
  if (G.weekly.week !== weekStr()) G.weekly = { week: weekStr(), c: {}, done: {} };
}

function gain(n, why = '') {
  const before = levelInfo().level;
  G.xp += n; G.today.xp += n; G.bestDay = Math.max(G.bestDay, G.today.xp);
  pendingXp += n;
  clearTimeout(floatTimer);
  floatTimer = setTimeout(() => { floatXp(pendingXp, why); pendingXp = 0; }, 350);
  const after = levelInfo().level;
  if (after > before) popups.push(() => levelUp(after)), pump();
}

function floatXp(n, why) {
  const hud = $('#hud'); if (!hud) return;
  const r = hud.getBoundingClientRect();
  const el = h('div.xpfloat', { style: { left: r.left + r.width / 2 + 'px', top: r.bottom + 'px' } }, `+${n} XP`, why && h('small', why));
  document.body.append(el); sfx('xp');
  setTimeout(() => el.remove(), 1400);
}

function levelUp(L) {
  const [, title, icon] = titleFor(L);
  sfx('level'); confetti(innerWidth / 2, innerHeight / 3); emit('mascot', { say: 'LEVEL UP! You are a ' + title + '!' });
  const el = h('div.levelbanner', { role: 'status', onclick: () => el.remove() }, h('span.lu-icon', icon), h('div', h('div.lu-lv', 'LEVEL ' + L), h('b', 'You are now a ' + title + '!'), h('small', 'New themes and badges may have unlocked')));
  document.body.append(el); requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 500); }, 4200);
}

function unlock(b) {
  G.badges[b.id] = Date.now();
  gain(BXP[b.r] || 15, 'badge');
  popups.push(() => {
    sfx('badge'); emit('mascot', { say: 'New badge: ' + b.name + '!' });
    const t = h('div.badgetoast', { class: 'r-' + b.r }, h('span.bt-i', b.icon), h('div', h('b', 'Badge unlocked: ' + b.name), h('small', b.desc)));
    document.body.append(t); requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 400); }, 3200);
  }); pump();
}

function checkBadges() { for (const b of BADGES) if (!G.badges[b.id] && b.t()) unlock(b); }
function checkQuests() {
  for (const [scope, list] of [['daily', dailyQuests()], ['weekly', weeklyQuests()]]) {
    for (const q of list) {
      if (!G[scope].done[q.id] && (G[scope].c[q.stat] || 0) >= q.n) {
        G[scope].done[q.id] = 1; G.questsDone++; gain(q.xp, 'quest');
        toast(`🎯 Quest complete: ${q.text} (+${q.xp} XP)`, 'ok'); sfx('quest'); emit('mascot', { say: 'Quest complete!' });
      }
    }
  }
}

/** record something the user did. key de-duplicates per day (e.g. the same repo opened twice) */
export function track(ev, key = '') {
  const e = EV[ev]; if (!e || busy) return;
  busy = true;
  try {
    rollover();
    const dk = ev + ':' + key;
    if (key && G.seen[dk]) return;
    if (key) G.seen[dk] = 1;
    G.stats[e.stat] = (G.stats[e.stat] || 0) + 1;
    for (const sc of ['daily', 'weekly']) G[sc].c[e.stat] = (G[sc].c[e.stat] || 0) + 1;
    const used = G.daily.c['xp_' + ev] || 0;
    if (used < e.cap) { G.daily.c['xp_' + ev] = used + 1; gain(e.xp); }
    checkQuests(); checkBadges();
  } finally { busy = false; persist(); }
}
export function noteLang(l) {
  if (!l) return; l = String(l).toLowerCase();
  if (!G.langs.includes(l)) { G.langs.push(l); G.langs = G.langs.slice(-40); checkBadges(); persist(); }
}

// ── sound (tiny synth, off by default) ────────────────────────────
let ac;
const NOTES = { xp: [[880, .05]], quest: [[660, .08], [880, .08], [1100, .12]], badge: [[523, .1], [659, .1], [784, .1], [1046, .2]], level: [[392, .1], [523, .1], [659, .1], [784, .1], [1046, .3]], click: [[440, .03]] };
export function sfx(kind) {
  if (!settings.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    let t = ac.currentTime;
    for (const [f, d] of NOTES[kind] || []) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); t += d;
    }
  } catch {}
}

// ── HUD ───────────────────────────────────────────────────────────
export function renderHud() {
  const el = $('#hud'); if (!el) return;
  const li = levelInfo(), [, title, icon] = titleFor(li.level);
  el.replaceChildren(h('span.hud-ic', icon), h('div.hud-mid', h('div.hud-top', h('b', 'LV ' + li.level), h('span', title)),
    h('div.xpbar', h('i', { style: { width: li.pct + '%' } }))), h('span.hud-st', { title: 'day streak' }, '🔥' + G.streak));
  el.title = `${fmt(G.xp)} XP · ${li.span - li.cur} to level ${li.level + 1}`;
}

export function initGame() {
  rollover(); checkQuests(); checkBadges(); persist();
  renderHud();
  on('game', renderHud);
  const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let i = 0;
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea,select')) return;
    i = e.key.toLowerCase() === seq[i].toLowerCase() ? i + 1 : (e.key === 'ArrowUp' ? 1 : 0);
    if (i === seq.length) { i = 0; toast('🕹️ +30 lives. Just kidding. +100 XP!', 'ok'); track('konami'); }
  });
}
