// dependency-free SVG charts
import { h, $, fmt, motionOn } from './util.js';

let tip;
function showTip(e, text) {
  if (!tip) { tip = h('div#tip'); document.body.append(tip); }
  tip.textContent = text; tip.classList.add('on');
  const x = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14);
  tip.style.left = Math.max(8, x) + 'px';
  tip.style.top = Math.max(8, e.clientY - 34) + 'px';
}
const hideTip = () => tip && tip.classList.remove('on');

const nice = max => {
  if (max <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  const f = max / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
};

/** points: [{x:number(ms or index), y:number, label:string}] */
export function lineChart(points, { w = 680, hgt = 260, fmtX = v => v, fmtY = fmt } = {}) {
  if (points.length < 2) return h('p.muted', 'Not enough data to chart.');
  const m = { l: 46, r: 14, t: 14, b: 28 };
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = nice(Math.max(...ys));
  const X = v => m.l + ((v - x0) / (x1 - x0 || 1)) * (w - m.l - m.r);
  const Y = v => hgt - m.b - (v / y1) * (hgt - m.t - m.b);
  const d = points.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join('');
  const area = d + `L${X(x1)} ${Y(0)}L${X(x0)} ${Y(0)}Z`;
  const gid = 'g' + Math.random().toString(36).slice(2, 7);
  const svg = h('svg.chart', { viewBox: `0 0 ${w} ${hgt}`, role: 'img' },
    h('defs', h('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 },
      h('stop', { offset: '0%', 'stop-color': 'var(--a1)', 'stop-opacity': '.55' }),
      h('stop', { offset: '100%', 'stop-color': 'var(--a2)', 'stop-opacity': '0' }))),
    [0, 1, 2, 3, 4].map(i => {
      const v = (y1 / 4) * i, y = Y(v);
      return [h('line', { x1: m.l, x2: w - m.r, y1: y, y2: y, class: 'gl' }),
        h('text', { x: m.l - 8, y: y + 4, class: 'axis', 'text-anchor': 'end' }, fmtY(v))];
    }),
    [0, 1, 2, 3].map(i => {
      const v = x0 + ((x1 - x0) / 3) * i;
      return h('text', { x: X(v), y: hgt - 8, class: 'axis', 'text-anchor': i === 0 ? 'start' : i === 3 ? 'end' : 'middle' }, fmtX(v));
    }),
    h('path', { d: area, fill: `url(#${gid})`, class: 'area' }),
    h('path', { d, class: 'line', pathLength: 1, fill: 'none' }));
  const dot = h('circle', { r: 5, class: 'dot', cy: -20, cx: -20 });
  svg.append(dot);
  svg.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * w;
    let best = points[0], bd = Infinity;
    for (const p of points) { const dd = Math.abs(X(p.x) - px); if (dd < bd) { bd = dd; best = p; } }
    dot.setAttribute('cx', X(best.x)); dot.setAttribute('cy', Y(best.y));
    showTip(e, `${best.label ?? fmtX(best.x)}: ${fmt(best.y)}`);
  });
  svg.addEventListener('pointerleave', () => { dot.setAttribute('cy', -20); hideTip(); });
  return svg;
}

/** vertical bars. items: [{label, value}] */
export function barChart(items, { w = 680, hgt = 180, color = 'var(--a3)' } = {}) {
  const m = { l: 34, r: 8, t: 10, b: 22 };
  const max = nice(Math.max(1, ...items.map(i => i.value)));
  const bw = (w - m.l - m.r) / items.length;
  const svg = h('svg.chart', { viewBox: `0 0 ${w} ${hgt}`, role: 'img' },
    [0, 2, 4].map(i => {
      const v = (max / 4) * i, y = hgt - m.b - (v / max) * (hgt - m.t - m.b);
      return [h('line', { x1: m.l, x2: w - m.r, y1: y, y2: y, class: 'gl' }), h('text', { x: m.l - 6, y: y + 4, class: 'axis', 'text-anchor': 'end' }, fmt(v))];
    }),
    items.map((it, i) => {
      const bh = (it.value / max) * (hgt - m.t - m.b);
      const r = h('rect', { class: 'bar', x: m.l + i * bw + 1, y: hgt - m.b - bh, width: Math.max(1, bw - 2), height: Math.max(0, bh), rx: 2, fill: color,
        style: motionOn() ? `animation-delay:${i * 12}ms` : '' });
      r.addEventListener('pointermove', e => showTip(e, `${it.label}: ${it.value}`));
      r.addEventListener('pointerleave', hideTip);
      return r;
    }));
  return svg;
}

/** segments: [{label,value,color}] */
export function donut(segs, { size = 180, center = '' } = {}) {
  const total = segs.reduce((a, s) => a + s.value, 0) || 1;
  const r = 70, c = 2 * Math.PI * r;
  let off = 0;
  const svg = h('svg.donut', { viewBox: '0 0 200 200', width: size, height: size, role: 'img' },
    h('circle', { cx: 100, cy: 100, r, fill: 'none', class: 'donut-bg', 'stroke-width': 26 }),
    segs.map((s, i) => {
      const len = (s.value / total) * c;
      const el = h('circle', { cx: 100, cy: 100, r, fill: 'none', stroke: s.color, 'stroke-width': 26, class: 'seg',
        'stroke-dasharray': `${Math.max(0, len - 1.5)} ${c}`, 'stroke-dashoffset': -off, transform: 'rotate(-90 100 100)',
        style: motionOn() ? `animation-delay:${i * 90}ms` : '' });
      el.addEventListener('pointermove', e => showTip(e, `${s.label}: ${((s.value / total) * 100).toFixed(1)}%`));
      el.addEventListener('pointerleave', hideTip);
      off += len;
      return el;
    }),
    h('text', { x: 100, y: 108, class: 'donut-c', 'text-anchor': 'middle' }, center));
  return svg;
}

/** progress ring 0-100 */
export function ring(pct, { size = 140, color = 'var(--ok)', label = '' } = {}) {
  const r = 54, c = 2 * Math.PI * r;
  return h('svg.ring', { viewBox: '0 0 140 140', width: size, height: size, role: 'img', 'aria-label': `${pct} out of 100` },
    h('circle', { cx: 70, cy: 70, r, fill: 'none', class: 'donut-bg', 'stroke-width': 12 }),
    h('circle', { cx: 70, cy: 70, r, fill: 'none', stroke: color, 'stroke-width': 12, 'stroke-linecap': 'round', class: 'seg',
      'stroke-dasharray': `${(pct / 100) * c} ${c}`, transform: 'rotate(-90 70 70)' }),
    h('text', { x: 70, y: 76, class: 'ring-n', 'text-anchor': 'middle' }, String(pct)),
    h('text', { x: 70, y: 96, class: 'axis', 'text-anchor': 'middle' }, label));
}

export function sparkline(values, { w = 90, hgt = 26 } = {}) {
  if (values.length < 2) return h('span');
  const max = Math.max(...values, 1), min = Math.min(...values);
  const d = values.map((v, i) => (i ? 'L' : 'M') + ((i / (values.length - 1)) * w).toFixed(1) + ' ' + (hgt - 2 - ((v - min) / (max - min || 1)) * (hgt - 4)).toFixed(1)).join('');
  return h('svg.spark', { viewBox: `0 0 ${w} ${hgt}`, width: w, height: hgt }, h('path', { d, fill: 'none', class: 'line', pathLength: 1 }));
}

/** horizontal bars as HTML: [{label, value, color, sub, href}] */
export function hbars(items) {
  const max = Math.max(1, ...items.map(i => i.value));
  return h('div.hbars', items.map((it, i) => h('div.hb',
    it.href ? h('a.hb-l', { href: it.href }, it.label) : h('span.hb-l', it.label),
    h('div.hb-t', h('div.hb-f', { style: { width: (it.value / max) * 100 + '%', background: it.color || 'var(--a2)', animationDelay: i * 50 + 'ms' } })),
    h('span.hb-v', it.sub ?? fmt(it.value)))));
}

/** radar chart. series: [{name,color,values:{LABEL:0-100}}] */
export function radar(series, { size = 280 } = {}) {
  const labels = Object.keys(series[0].values), n = labels.length, c = size / 2, R = size / 2 - 42;
  const pt = (i, v) => { const a = (Math.PI * 2 * i) / n - Math.PI / 2; return [c + Math.cos(a) * R * (v / 100), c + Math.sin(a) * R * (v / 100)]; };
  const ring = k => labels.map((_, i) => pt(i, k * 25).join(',')).join(' ');
  return h('svg.radar', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, role: 'img' },
    [1, 2, 3, 4].map(k => h('polygon', { points: ring(k), class: 'rgrid' })),
    labels.map((l, i) => { const [x, y] = pt(i, 100); return [h('line', { x1: c, y1: c, x2: x, y2: y, class: 'rgrid' }), h('text', { x: pt(i, 118)[0], y: pt(i, 118)[1] + 4, class: 'axis', 'text-anchor': 'middle' }, l.slice(0, 5))]; }),
    series.map((s, k) => h('polygon', { points: labels.map((l, i) => pt(i, s.values[l]).join(',')).join(' '), class: 'rpoly', fill: s.color, stroke: s.color, style: { animationDelay: k * 150 + 'ms' } })));
}
