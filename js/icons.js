// SVG icon set (24x24, stroke based, drawn for ghfind). Emoji and text symbols are mapped to icons
// automatically wherever UI text is created, so no emoji ever reaches the screen.
import { h, setTextHook, setAttrHook, $$ } from './util.js';

// 16x16 grid, 1.5px strokes, round joins: clean outline icons in the spirit of GitHub's Octicons.
const C = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const R = (x, y, w, hh, r = 1.5) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${hh - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(hh - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const D = (x, y) => '!' + C(x, y, .9);                  // filled dot ('!' prefix = fill instead of stroke)
const STAR = 'M8 1.800l1.900 4.100 4.500.5-3.300 3.100.9 4.400L8 11.600l-4 2.300.9-4.400L1.600 6.400l4.500-.5z';
const HEART = 'M8 13.500S2 10 2 6.200A3 3 0 0 1 8 5a3 3 0 0 1 6 1.200C14 10 8 13.500 8 13.500z';

export const PATHS = {
  search: [C(6.800, 6.800, 4.600), 'M10.200 10.200L14 14'],
  flame: ['M8 1.500c.7 2.300 4.200 3.300 4.200 7.200a4.200 4.200 0 0 1-8.400 0c0-1.500.8-2.700 1.700-3.500.2 1.200.7 1.900 1.400 2.100.4-2.100.2-3.800 1.100-5.800z'],
  crown: ['M1.800 5.200l3.200 2.800L8 2.800 11 8l3.200-2.800-1.300 7.300H3.100z'],
  star: [STAR], 'star-fill': ['!' + STAR], heart: [HEART], 'heart-fill': ['!' + HEART],
  fork: [C(4, 3.500, 1.500), C(12, 3.500, 1.500), C(8, 12.500, 1.500), 'M4 5v.8a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V5M8 8v3'],
  eye: ['M1.200 8S3.500 3.800 8 3.800 14.800 8 14.800 8 12.500 12.200 8 12.200 1.200 8 1.200 8z', C(8, 8, 2)],
  issue: [C(8, 8, 6.200), D(8, 8)],
  'check-circle': [C(8, 8, 6.200), 'M5.300 8.200l2 2L10.800 6'],
  pr: [C(4, 3.500, 1.500), C(4, 12.500, 1.500), C(12, 12.500, 1.500), 'M4 5v6M12 11V7.500A2.500 2.500 0 0 0 9.500 5H8.200M9.800 3.200L8.100 5l1.700 1.800'],
  merge: [C(4, 3.500, 1.500), C(4, 12.500, 1.500), C(12, 8, 1.500), 'M4 5v6M4 6.500C4 8 5 8 10.500 8'],
  commit: [C(8, 8, 2.500), 'M1 8h4.500M10.500 8H15'],
  tag: ['M1.700 2.700v5.500a1 1 0 0 0 .3.700l5.200 5.200a1 1 0 0 0 1.400 0l4.800-4.800a1 1 0 0 0 0-1.400L8.200 2a1 1 0 0 0-.7-.3H2.700a1 1 0 0 0-1 1z', D(4.600, 4.600)],
  book: ['M3 12.500V3a1.500 1.500 0 0 1 1.500-1.500H13V11H4.500A1.500 1.500 0 0 0 3 12.500zM3 12.500A1.500 1.500 0 0 0 4.500 14H13v-3'],
  repo: ['M3 12.500v-10a1 1 0 0 1 1-1h8.500a.5.5 0 0 1 .5.5V11H4.500A1.500 1.500 0 0 0 3 12.500zM3 12.500A1.500 1.500 0 0 0 4.500 14H13v-3', 'M6 4.500h4'],
  bookmark: ['M4 1.500h8v13L8 11.200 4 14.500z'],
  folder: ['M1.500 3.500a1 1 0 0 1 1-1h3.300l1.500 1.500h6.200a1 1 0 0 1 1 1v7.500a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z'],
  file: ['M3.500 1.500h5l4 4v8a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1z', 'M8.500 1.500v4h4'],
  code: ['M5.500 4L1.500 8l4 4M10.500 4l4 4-4 4M9.200 2.500l-2.400 11'],
  terminal: [R(1.500, 2.500, 13, 11), 'M4.500 6.200l2.300 1.800-2.300 1.800M8.500 10.200h3'],
  download: ['M8 2v8M4.500 6.800L8 10.300l3.500-3.500M2.500 13.500h11'],
  upload: ['M8 10.500v-8M4.500 6L8 2.500 11.500 6M2.500 13.500h11'],
  share: [C(12, 3.500, 1.700), C(4, 8, 1.700), C(12, 12.500, 1.700), 'M5.500 7.200l5-2.900M5.500 8.800l5 2.900'],
  link: ['M6.800 9.200a2.500 2.500 0 0 0 3.500 0l2.200-2.200a2.500 2.500 0 0 0-3.500-3.500l-.8.800', 'M9.200 6.800a2.500 2.500 0 0 0-3.500 0L3.500 9a2.500 2.500 0 0 0 3.500 3.500l.8-.8'],
  external: ['M9 2h5v5M14 2L7.500 8.500M12 9.500v3a1 1 0 0 1-1 1H3.500a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3'],
  copy: [R(5.500, 5.500, 8.500, 8.500), 'M10.500 5.500v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2'],
  plus: ['M8 3v10M3 8h10'], check: ['M3 8.600l3.200 3.200L13 4.800'], x: ['M3.500 3.500l9 9M12.500 3.500l-9 9'],
  bell: ['M3.800 6.500a4.200 4.200 0 0 1 8.400 0c0 3.500 1.500 4.500 1.500 4.500H2.300s1.500-1 1.500-4.500z', 'M6.500 13.500a1.500 1.500 0 0 0 3 0'],
  command: ['M5.500 5.500V4A1.500 1.500 0 1 0 4 5.500h8A1.500 1.500 0 1 0 10.500 4v8A1.500 1.500 0 1 0 12 10.500H4A1.500 1.500 0 1 0 5.500 12z'],
  gear: [C(8, 8, 2.200), C(8, 8, 5.200), 'M8 1.200v1.600M8 13.200v1.600M1.200 8h1.600M13.200 8h1.600M3.200 3.200l1.100 1.100M11.700 11.700l1.100 1.100M3.200 12.800l1.100-1.100M11.700 4.300l1.100-1.100'],
  compass: [C(8, 8, 6.200), 'M10.600 5.400L9.200 9.200 5.400 10.600 6.800 6.800z'],
  globe: [C(8, 8, 6.200), 'M1.800 8h12.400M8 1.800c2.200 2 2.200 10.400 0 12.400M8 1.800c-2.200 2-2.200 10.400 0 12.400'],
  map: ['M1.500 4.200l4-1.700 5 1.700 4-1.700v9.300l-4 1.700-5-1.700-4 1.700z', 'M5.500 2.500v9.300M10.500 4.200v9.300'],
  'play-circle': [C(8, 8, 6.200), '!M6.600 5.500v5l4-2.500z'], play: ['!M4.500 2.500v11l9-5.500z'],
  swords: ['M2 2l9 9M2 2h3.500M2 2v3.500M14 2L5 11M14 2h-3.500M14 2v3.500M9.500 12.500l2 2M6.500 12.500l-2 2'],
  trophy: ['M4.500 1.800h7v4.700a3.500 3.500 0 0 1-7 0z', 'M4.500 3.300H2.300v1a2.500 2.500 0 0 0 2.500 2.500M11.500 3.300h2.200v1a2.500 2.500 0 0 1-2.500 2.500M8 10v3M5.500 14.200h5'],
  'id-card': [R(1.500, 3, 13, 10), C(5.500, 7.500, 1.300), 'M3.500 11c0-1.700 4-1.700 4 0M9.500 6.500h3M9.500 9.500h3'],
  chart: ['M3.500 13V8M8 13V3M12.500 13V6M1.500 14.500h13'], trending: ['M1.500 11.500L6 7l3 3 5-5.500M10.500 4.500h4v4'],
  library: [R(1.500, 2.500, 3, 11, .8), R(5.500, 2.500, 3, 11, .8), 'M10.500 3.600l2.900-.7 2 9.800-2.900.7z'],
  target: [C(8, 8, 6.200), C(8, 8, 3.400), D(8, 8)],
  medal: [C(8, 10, 3.500), 'M5.300 1.500l2.200 4.500M10.700 1.500L8.500 6'],
  calendar: [R(1.500, 2.500, 13, 12), 'M1.500 6.500h13M5 1v3M11 1v3'],
  clock: [C(8, 8, 6.200), 'M8 4.500V8l2.300 1.500'],
  user: [C(8, 5, 2.800), 'M2.500 14c0-3 2.500-4.500 5.500-4.500s5.500 1.500 5.500 4.500'],
  users: [C(6, 5.500, 2.300), 'M1.500 13.500c0-2.700 2-4 4.500-4s4.500 1.300 4.500 4', C(11.500, 6, 1.800), 'M11.800 9.700c2 .1 3 1.300 3 3.300'],
  building: [R(3, 1.500, 10, 13, 1), 'M6 5h1M9 5h1M6 8h1M9 8h1M6.500 14.500v-3h3v3'],
  location: ['M8 14.500S3 10.200 3 6.500a5 5 0 0 1 10 0c0 3.700-5 8-5 8z', C(8, 6.500, 1.700)],
  scale: ['M8 2v12M5 14h6M3 4.500h10M3 4.500L1.500 9a2 2 0 0 0 3 0zM13 4.500L11.500 9a2 2 0 0 0 3 0z'],
  lock: [R(3, 7, 10, 7), 'M5.500 7V4.800a2.500 2.500 0 0 1 5 0V7'],
  key: [C(5, 10.500, 2.800), 'M7 8.500L13.500 2M11 4.500l1.800 1.800M9.500 6l1.500 1.500'],
  warning: ['M8 2L14.500 13.500h-13z', 'M8 6.500v3.200', D(8, 11.500)],
  info: [C(8, 8, 6.200), 'M8 7.200v4', D(8, 5)],
  help: [C(8, 8, 6.200), 'M6.200 6.200a1.900 1.900 0 1 1 2.700 1.700C8.300 8.300 8 8.700 8 9.500', D(8, 11.300)],
  sparkle: ['M7 2l1.300 3.700L12 7 8.300 8.300 7 12 5.700 8.300 2 7l3.700-1.300z', 'M12 1.500v2.500M10.750 2.750h2.500'],
  dice: [R(2, 2, 12, 12, 2.500), D(5.500, 5.500), D(10.500, 5.500), D(5.500, 10.500), D(10.500, 10.500), D(8, 8)],
  gem: ['M4.500 2h7l3 4L8 14.500 1.500 6z', 'M1.500 6h13M6.500 2L5.500 6 8 14.500 10.500 6l-1-4'],
  shield: ['M8 1.500l5.500 2v4.500c0 3.500-2.500 5.500-5.500 6.500-3-1-5.500-3-5.500-6.500V3.500z'],
  bolt: ['M9 1.500L3 9h4.500L7 14.500 13 7H8.500z'], mountain: ['M1 13.500L6 5l3 5 2-3 4 6.500z'],
  rocket: ['M8 1.500c3 1.500 4.500 4.500 4.500 7.500l-2.200 2.200H5.700L3.500 9C3.500 6 5 3 8 1.500z', C(8, 6.200, 1.200), 'M5.700 11.200L4 13.500M10.300 11.200L12 13.500M7 14.500h2'],
  seedling: ['M8 14V7.500M8 7.500c0-2.800-2-4.500-5.500-4.500C2.500 5.800 4.500 7.500 8 7.500zM8 9.500c0-2 1.500-3.800 5-3.800 0 2-1.500 3.800-5 3.800z'],
  sun: [C(8, 8, 2.800), 'M8 1.500v1.700M8 12.800v1.700M1.500 8h1.700M12.800 8h1.700M3.400 3.400l1.200 1.200M11.400 11.400l1.200 1.200M3.400 12.600l1.200-1.200M11.400 4.600l1.200-1.200'],
  moon: ['M13.500 9.500A5.500 5.500 0 1 1 6.500 2.500a4.500 4.500 0 0 0 7 7z'],
  flag: ['M3.500 14.500V2M3.500 2.500h8l-1.600 3 1.600 3h-8'], home: ['M1.500 7.500L8 1.800l6.500 5.700M3.500 6.500v7.500h9V6.500'],
  filter: ['M1.500 3h13L9.500 9v4.500l-3 1.500V9z'], grid: [R(2, 2, 5, 5, 1), R(9, 2, 5, 5, 1), R(2, 9, 5, 5, 1), R(9, 9, 5, 5, 1)],
  list: ['M5.500 4h8.500M5.500 8h8.500M5.500 12h8.500M2 4h.01M2 8h.01M2 12h.01'], sort: ['M4.500 2.500v11M1.500 5.500l3-3 3 3M11.500 13.500v-11M8.500 10.500l3 3 3-3'],
  trash: ['M2 4h12M6 4V2h4v2M3.500 4l.8 10h7.400l.8-10M6.500 7v4.500M9.500 7v4.500'],
  edit: ['M2 14l.8-3.500L11 2.300a1.200 1.200 0 0 1 1.700 0l1 1a1.200 1.200 0 0 1 0 1.700L5.500 13.200z', 'M9.500 3.800l2.700 2.700'],
  refresh: ['M13.500 8a5.500 5.500 0 1 1-1.700-4', 'M13.500 2.500v3.500H10'],
  'arrow-right': ['M2.500 8h11M9 3.500L13.500 8 9 12.500'], 'arrow-left': ['M13.500 8h-11M7 3.500L2.500 8 7 12.500'],
  'arrow-up': ['M8 13.500v-11M3.500 7L8 2.500 12.500 7'], 'arrow-down': ['M8 2.500v11M3.500 9L8 13.500 12.500 9'],
  'chevron-down': ['M4 6l4 4 4-4'], 'chevron-up': ['M4 10l4-4 4 4'], 'chevron-left': ['M10 4L6 8l4 4'], 'chevron-right': ['M6 4l4 4-4 4'],
  music: ['M5.500 12V3.500l8-1.500v9', C(4, 12, 1.600), C(12, 11, 1.600)],
  volume: ['M2 6v4h2.500L8 13V3L4.500 6z', 'M10.500 5.500a3.500 3.500 0 0 1 0 5M12.500 3.500a6 6 0 0 1 0 9'],
  package: ['M8 1.500l6 3.300v6.400L8 14.500l-6-3.300V4.800z', 'M2 4.800l6 3.300 6-3.300M8 8.100v6.400'],
  bug: ['M5.500 5.500a2.500 2.500 0 0 1 5 0', 'M5.500 5.500v4a2.500 2.500 0 0 0 5 0v-4z', 'M2 7h3.500M10.500 7H14M2 11.500h3.200M10.800 11.500H14M8 7.500v6M6 2.500l1 1.500M10 2.500L9 4'],
  comment: ['M2.500 3h11a1 1 0 0 1 1 1v6.500a1 1 0 0 1-1 1H8L4.500 14v-2.500h-2a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z'],
  news: [R(2, 2, 12, 12), 'M5 5.500h6M5 8h6M5 10.500h3.500'],
  inbox: ['M1.500 8.500l2-5.500h9l2 5.500v4a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z', 'M1.500 8.500h3.500l1 2h4l1-2h3.500'],
  image: [R(1.500, 2.500, 13, 11), C(5.500, 6, 1.200), 'M1.500 11.500l3.500-3 3 2.500 2-1.500 4.500 3'],
  server: [R(1.500, 2, 13, 5, 1.200), R(1.500, 9, 13, 5, 1.200), D(4.500, 4.500), D(4.500, 11.500)],
  database: ['M2.500 4c0-1.100 2.500-2 5.500-2s5.500.9 5.500 2-2.500 2-5.500 2-5.500-.9-5.500-2z', 'M2.500 4v8c0 1.100 2.500 2 5.500 2s5.500-.9 5.500-2V4M2.500 8c0 1.100 2.500 2 5.500 2s5.500-.9 5.500-2'],
  phone: [R(4.500, 1, 7, 14), 'M7 12.500h2'],
  cpu: [R(4, 4, 8, 8, 1), R(6.500, 6.500, 3, 3, .5), 'M6.500 1.500v2.500M9.500 1.500v2.500M6.500 12v2.500M9.500 12v2.500M1.500 6.500H4M1.500 9.500H4M12 6.500h2.500M12 9.500h2.500'],
  gamepad: [R(1, 5, 14, 7, 3.500), 'M5 7v3M3.500 8.500h3', D(10.500, 7.500), D(12, 9.500)],
  bot: [R(2.500, 5.500, 11, 8, 2), 'M8 5.500V3', C(8, 2.300, .9), D(5.800, 9.500), D(10.200, 9.500), 'M1 9.500h1.500M13.500 9.500H15'],
  cap: ['M1 6l7-3.500L15 6 8 9.500z', 'M4 8v3c0 1.200 1.800 2 4 2s4-.8 4-2V8'],
  palette: ['M8 1.500a6.500 6.500 0 1 0 0 13c1 0 1.400-.7 1-1.600-.4-.9.2-1.700 1.200-1.700H12a2.500 2.500 0 0 0 2.500-2.500C14.500 4 11.700 1.500 8 1.500z', D(5, 7.500), D(6.800, 4.500), D(10, 4.500)],
  camera: [R(1, 4.500, 14, 9), 'M5.500 4.500l1-2h3l1 2', C(8, 9, 2.600)],
  gift: [R(1.500, 5, 13, 3, .8), 'M2.500 8v6h11V8M8 5v9M8 5C6 5 5 4 5 3s1.500-1.500 3 2C9.500 1.500 11 2 11 3s-1 2-3 2z'],
  archive: [R(1.500, 2, 13, 3.500, .8), 'M2.500 5.500v7.500a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V5.500M6.500 8.500h3'],
  dot: ['!' + C(8, 8, 4)], circle: [C(8, 8, 5.500)], square: [R(2.500, 2.500, 11, 11)],
  'check-square': [R(2, 2, 12, 12, 2), 'M5 8.200l2.200 2.200L11 5.800'],
  logo: [C(7, 7, 4.800), 'M10.500 10.500L14 14', D(7, 7)],
};

export function icon(name, o = {}) {
  const defs = PATHS[name] || PATHS.dot;
  const svg = h('svg.ic', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false', 'data-i': name, fill: 'none', stroke: 'currentColor', 'stroke-width': o.w || 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    defs.map(d => d[0] === '!' ? h('path', { d: d.slice(1), fill: 'currentColor', stroke: 'none' }) : h('path', { d })));
  if (o.size) { svg.setAttribute('width', o.size); svg.setAttribute('height', o.size); }
  return svg;
}

/** the ghfind mark: a lens with a dot inside a rounded square */
export function logoMark(size = 22) {
  return h('svg.logomark', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' },
    h('circle', { cx: 10.500, cy: 10.500, r: 5.500 }), h('path', { d: 'M14.600 14.600L20 20' }), h('circle', { cx: 10.500, cy: 10.500, r: 1.400, fill: 'currentColor', stroke: 'none' }));
}

// emoji / symbol  ->  icon name
const MAP = {};
const add = (name, chars) => { for (const c of [...chars.replace(/\s/g, '')]) MAP[c] = name; };
add('star-fill', '★⭐'); add('star', '☆'); add('sparkle', '✨🌟🧙🎉🆕🌠'); add('flame', '🔥🌋☄'); add('external', '↗');
add('link', '🔗'); add('id-card', '🧬'); add('target', '🎯🏹'); add('swords', '⚔🏟'); add('book', '📖'); add('bookmark', '🕮');
add('check', '✓✔'); add('x', '✗✕𝕏'); add('crown', '👑'); add('bell', '🔔🔕📣'); add('library', '📚🗂🃏'); add('play', '▶');
add('package', '📦'); add('users', '👥🤝'); add('user', '👤🧑'); add('trophy', '🏆'); add('arrow-right', '→'); add('arrow-left', '←↰');
add('arrow-up', '↑▲'); add('arrow-down', '↓'); add('plus', '＋➕'); add('scale', '⚖📜'); add('download', '⬇💾'); add('upload', '⬆📤');
add('chart', '📊'); add('trending', '📈'); add('fork', '⌥🍴'); add('search', '🔎🔭🕵'); add('play-circle', '🎬🎞'); add('image', '🖼');
add('bolt', '⚡🧪'); add('dice', '🎲'); add('copy', '⎘📋'); add('command', '⌘'); add('gem', '💎'); add('eye', '👁');
add('terminal', '💻⌨'); add('trash', '🗑'); add('map', '🗺'); add('folder', '📁'); add('calendar', '📅🗓📆'); add('globe', '🌐🌍📡');
add('palette', '🎨'); add('rocket', '🚀'); add('tag', '🏷'); add('inbox', '🫥🌵📭'); add('comment', '💬👽🟧'); add('medal', '🏅');
add('lock', '🔒'); add('building', '🏛🏢'); add('seedling', '🌱🐣'); add('gear', '⚙🛠🧰'); add('heart-fill', '♥'); add('heart', '♡');
add('location', '📍'); add('help', '🤷'); add('merge', '⑂'); add('pr', '⇄'); add('dot', '●'); add('refresh', '↻'); add('warning', '⚠');
add('gift', '🎁'); add('key', '🔑'); add('archive', '🗄'); add('bug', '🐛'); add('chevron-down', '▾'); add('chevron-up', '▴');
add('chevron-left', '‹'); add('chevron-right', '›'); add('compass', '🧭'); add('gamepad', '🕹🎮'); add('flag', '🏁'); add('bot', '🧠');
add('phone', '📱📲'); add('shield', '🛡🔐'); add('edit', '📝✎✍'); add('cpu', '🔌'); add('cap', '🎓'); add('file', '📄'); add('mountain', '🏔');
add('sun', '🌞'); add('circle', '○'); add('clock', '◷🕘'); add('grid', '▦'); add('list', '☰'); add('moon', '🦉'); add('camera', '📸');
add('square', '☐'); add('check-square', '☑'); add('issue', '❗'); add('server', '🖥'); add('home', '🏠'); add('database', '🗃');
add('bell', '🔔');

const PICT = /\p{Extended_Pictographic}/u;
const SYM = new RegExp('[' + Object.keys(MAP).map(c => c.replace(/[\]\\^-]/g, '\\$&')).join('') + ']|\\p{Extended_Pictographic}\\uFE0F?', 'gu');

export function iconizeText(s) {
  if (!/[^\x00-\u2000]/.test(s) || !(PICT.test(s) || SYM.test(s))) return s;
  SYM.lastIndex = 0;
  const out = []; let last = 0, m;
  while ((m = SYM.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const ch = m[0].replace(/\uFE0F/g, '');
    if (MAP[ch]) out.push(icon(MAP[ch]));
    last = SYM.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out.map(x => typeof x === 'string' ? x.replace(/[\uFE0F\u200D]/g, '') : x);
}
const stripAttr = s => String(s).replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/[★☆⌥⌘⎘↗✓✕✗▶▾▴⚙♥♡⬇⬆]/g, '').replace(/\s{2,}/g, ' ').trim();
setTextHook(iconizeText);
setAttrHook(stripAttr);

/** convert emoji in static markup (header) to icons */
export function iconizeEl(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) { const r = iconizeText(n.nodeValue); if (r !== n.nodeValue) n.replaceWith(...[].concat(r).map(x => typeof x === 'string' ? document.createTextNode(x) : x)); }
}
export const iconNames = () => Object.keys(PATHS);
