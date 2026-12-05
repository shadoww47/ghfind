// safe markdown renderer. Builds DOM nodes only, never innerHTML.
import { h, frag } from './util.js';

function safeUrl(u, ctx) {
  u = (u || '').trim();
  if (/^(https?:|mailto:)/i.test(u)) return u;
  if (!u || u.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//')) return null;
  if (ctx.repo) {
    const path = (ctx.dir || '') + u.replace(/^\.?\//, '');
    return `https://github.com/${ctx.repo}/blob/${ctx.branch || 'HEAD'}/${path.replace(/^\/+/, '')}`;
  }
  return null;
}

const INL = new RegExp([
  '(`+)([^`]+?)\\1',                                   // 1,2 code
  '\\*\\*([^*]+?)\\*\\*', '__([^_]+?)__',              // 3,4 bold
  '~~([^~]+?)~~',                                      // 5 strike
  '(?<![*\\w])\\*([^*\\s][^*]*?)\\*(?!\\*)',           // 6 em
  '(?<!\\w)_([^_\\s][^_]*?)_(?!\\w)',                  // 7 em
  '(!?)\\[((?:[^\\[\\]]|\\[[^\\]]*\\])*)\\]\\(\\s*<?([^)\\s>]*)>?(?:\\s+"[^"]*")?\\s*\\)', // 8,9,10
  '(https?:\\/\\/[^\\s<>()\\]]+[^\\s<>()\\].,;:!?\'"])' // 11 bare url
].join('|'), 'g');

const BADGE = /shields\.io|badge|travis-ci|codecov|coveralls|circleci|github\.com\/[^/]+\/[^/]+\/(workflows|actions)/i;

export function inline(text, ctx = {}) {
  const out = []; let last = 0, m;
  const re = new RegExp(INL.source, 'g');      // per call: recursion must not share lastIndex
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    last = re.lastIndex;
    if (m[2] != null) out.push(h('code', m[2]));
    else if (m[3] != null) out.push(h('strong', inline(m[3], ctx)));
    else if (m[4] != null) out.push(h('strong', inline(m[4], ctx)));
    else if (m[5] != null) out.push(h('del', inline(m[5], ctx)));
    else if (m[6] != null) out.push(h('em', inline(m[6], ctx)));
    else if (m[7] != null) out.push(h('em', inline(m[7], ctx)));
    else if (m[10] != null) {
      const url = safeUrl(m[10], ctx);
      if (m[8] === '!') {
        if (url && !BADGE.test(url)) out.push(h('a.imgchip', { href: url, target: '_blank', rel: 'noopener noreferrer' }, '🖼 ' + (m[9] || 'image')));
      } else if (url) out.push(h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, inline(m[9], ctx)));
      else out.push(...inlineNodes(m[9], ctx));
    } else if (m[11]) out.push(h('a', { href: m[11], target: '_blank', rel: 'noopener noreferrer' }, m[11]));
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
const inlineNodes = (t, c) => inline(t, c);

// README HTML is never rendered: convert the handful of tags people use into markdown first
function stripHtml(line) {
  return line
    .replace(/<img[^>]*?alt=["']([^"']*)["'][^>]*?src=["']([^"']+)["'][^>]*>/gi, '![$1]($2)')
    .replace(/<img[^>]*?src=["']([^"']+)["'][^>]*?alt=["']([^"']*)["'][^>]*>/gi, '![$2]($1)')
    .replace(/<img[^>]*?src=["']([^"']+)["'][^>]*>/gi, '![]($1)')
    .replace(/<a[^>]*?href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, '[$2]($1)')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
}

const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

export function md(src, ctx = {}) {
  const root = h('div.md');
  const lines = String(src).replace(/\r\n?/g, '\n').split('\n');
  let i = 0, m;
  const isBlockStart = l => /^\s*(#{1,6}\s|>|```|~~~)/.test(l) || ITEM.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l);
  while (i < lines.length) {
    const ln = lines[i];
    if (/^\s*$/.test(ln)) { i++; continue; }
    if ((m = ln.match(/^\s*(`{3,}|~{3,})/))) {
      const fence = m[1], buf = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) buf.push(lines[i++]);
      i++;
      root.append(h('pre.code', h('code', buf.join('\n'))));
      continue;
    }
    if ((m = ln.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {
      root.append(h('h' + Math.min(6, m[1].length + 1), inline(stripHtml(m[2]), ctx))); i++; continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(ln)) { root.append(h('hr')); i++; continue; }
    if (/^\s*>/.test(ln)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      root.append(h('blockquote', [...md(buf.join('\n'), ctx).childNodes]));
      continue;
    }
    if (ITEM.test(ln)) {
      const items = [];
      while (i < lines.length) {
        const l = lines[i];
        if ((m = l.match(ITEM))) items.push({ ind: m[1].length, ord: /\d/.test(m[2]), text: m[3] });
        else if (/^\s*$/.test(l) && i + 1 < lines.length && (ITEM.test(lines[i + 1]) || /^\s{2,}\S/.test(lines[i + 1]))) { /* loose list */ }
        else if (/^\s{2,}\S/.test(l) && items.length) items[items.length - 1].text += ' ' + l.trim();
        else break;
        i++;
      }
      const build = (start, ind) => {
        const list = h(items[start].ord ? 'ol' : 'ul'); let k = start;
        while (k < items.length && items[k].ind >= ind) {
          if (items[k].ind > ind) { const [sub, nk] = build(k, items[k].ind); (list.lastElementChild || list).append(sub); k = nk; continue; }
          let t = stripHtml(items[k].text), box = null;
          const tm = t.match(/^\[([ xX])\]\s+(.*)$/);
          if (tm) { box = h('span.task', tm[1] === ' ' ? '☐' : '☑'); t = tm[2]; }
          list.append(h('li', box, inline(t, ctx))); k++;
        }
        return [list, k];
      };
      root.append(build(0, items[0].ind)[0]);
      continue;
    }
    if (ln.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = cells(ln); i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
      root.append(h('div.tablewrap', h('table',
        h('thead', h('tr', head.map(c => h('th', inline(stripHtml(c), ctx))))),
        h('tbody', rows.map(r => h('tr', r.map(c => h('td', inline(stripHtml(c), ctx)))))))));
      continue;
    }
    const buf = [];
    while (i < lines.length && !/^\s*$/.test(lines[i]) && (buf.length === 0 || !isBlockStart(lines[i]))) buf.push(lines[i++]);
    const text = stripHtml(buf.join(' ')).trim();
    if (text) root.append(h('p', inline(text, ctx)));
  }
  return root;
}
export { frag };
