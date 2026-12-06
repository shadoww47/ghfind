// "Ask me": a short quiz that builds a taste profile used by the For-you feed
import { h, clear, isoDaysAgo, toast } from './util.js';
import { store } from './store.js';
import { modal } from './ui.js';
import { confetti } from './fx.js';
import { track } from './game.js';

export const getProfile = () => store.get('profile', null);
export const clearProfile = () => store.del('profile');

const INTERESTS = [
  ['web', '🌐', 'Web apps', 'web framework'], ['cli', '⌨️', 'CLI & TUI', 'cli terminal'], ['games', '🎮', 'Games', 'game engine'],
  ['ai', '🧠', 'AI & ML', 'machine learning llm'], ['devops', '🛠', 'Self-hosting & DevOps', 'self-hosted docker'],
  ['mobile', '📱', 'Mobile', 'android ios app'], ['security', '🔐', 'Security', 'security tool'], ['data', '📊', 'Data & science', 'data visualization'],
  ['editors', '📝', 'Editors & dotfiles', 'neovim dotfiles'], ['embedded', '🔌', 'Embedded & IoT', 'esp32 embedded'],
  ['design', '🎨', 'Design & UI', 'ui components design system'], ['learn', '📚', 'Learning resources', 'awesome tutorial'],
];
const LANGS = ['JavaScript', 'TypeScript', 'Python', 'Rust', 'Go', 'Lua', 'C', 'C++', 'Java', 'Kotlin', 'Swift', 'Zig'];
const GOALS = [['use', '🧰', 'Tools I can use today'], ['learn', '🎓', 'Code to learn from'], ['contribute', '🤝', 'Projects to contribute to'], ['fun', '🎉', 'Just inspire me']];
const MOODS = [['fav', '🏆', 'Proven favorites'], ['rising', '🚀', 'Rising stars'], ['gems', '💎', 'Hidden gems'], ['any', '🎲', 'Surprise me']];

/** turn a profile into a few search queries */
export function profileQueries(p) {
  if (!p) return [];
  const langs = (p.langs || []).slice(0, 3);
  const ints = (p.interests || []).map(k => INTERESTS.find(i => i[0] === k)).filter(Boolean);
  const mood = { fav: 'stars:>3000', rising: `created:>${isoDaysAgo(180)} stars:>150`, gems: `stars:60..1200 pushed:>${isoDaysAgo(60)}`, any: 'stars:>200' }[p.mood] || 'stars:>200';
  const goal = p.goal === 'contribute' ? ' good-first-issues:>2' : p.goal === 'learn' ? ' awesome' : '';
  const out = [];
  const topics = ints.length ? ints : [['x', '', 'projects', 'open source']];
  for (const t of topics.slice(0, 6)) {
    const l = langs.length ? langs[out.length % langs.length] : '';
    out.push({ q: `${t[3]}${goal} ${mood}${l ? ' language:' + l.toLowerCase().replace(/\s/g, '') : ''} archived:false`, label: t[2] });
  }
  return out;
}

export function openAskMe(onDone) {
  const p = { interests: [], langs: [], goal: '', mood: '', ...(getProfile() || {}) };
  const STEPS = [
    { q: 'What are you into?', sub: 'Pick as many as you like.', multi: 'interests', opts: INTERESTS.map(i => [i[0], i[1] + ' ' + i[2]]) },
    { q: 'Which languages do you enjoy?', sub: 'Leave empty for any.', multi: 'langs', opts: LANGS.map(l => [l, l]) },
    { q: 'What are you hoping to find?', sub: 'Pick one.', single: 'goal', opts: GOALS.map(g => [g[0], g[1] + ' ' + g[2]]) },
    { q: 'What kind of repos feel right?', sub: 'Pick one.', single: 'mood', opts: MOODS.map(g => [g[0], g[1] + ' ' + g[2]]) },
  ];
  let i = 0;
  const body = h('div.askme');
  const bar = h('div.progress', h('i'));
  const m = modal(h('div', bar, body), { title: '✨ Ask me', wide: true });
  const show = () => {
    clear(body);
    bar.firstChild.style.width = (i / STEPS.length) * 100 + '%';
    const s = STEPS[i];
    body.append(h('h2', s.q), h('p.dim', s.sub),
      h('div.bigchips', s.opts.map(([v, label]) => {
        const on = () => s.multi ? p[s.multi].includes(v) : p[s.single] === v;
        const b = h('button.bigchip', { class: on() ? 'on' : '', type: 'button', onclick: () => {
          if (s.multi) { const a = p[s.multi]; a.includes(v) ? a.splice(a.indexOf(v), 1) : a.push(v); }
          else { p[s.single] = v; }
          if (s.single) { body.querySelectorAll('.bigchip').forEach(x => x.classList.remove('on')); b.classList.add('on'); }
          else b.classList.toggle('on', on());
        } }, label);
        return b;
      })),
      h('div.row.between', i > 0 ? h('button.btn', { onclick: () => { i--; show(); } }, '← Back') : h('span'),
        h('button.btn.primary', { onclick: () => { if (i < STEPS.length - 1) { i++; show(); } else finish(); } }, i < STEPS.length - 1 ? 'Next →' : 'Show me ✨')));
  };
  const finish = () => {
    store.set('profile', p); track('quiz');
    bar.firstChild.style.width = '100%';
    m.close(); confetti(); toast('profile saved. Your For-you feed is ready', 'ok');
    onDone && onDone(p);
  };
  show();
}
