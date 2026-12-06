// visual effects: particles, confetti, tilt. All off when motion is disabled.
import { h, $, motionOn } from './util.js';
import { settings } from './store.js';

let raf = 0, pts = [], cv, ctx, W = 0, H = 0, mouse = { x: -999, y: -999 };

function colors() {
  const s = getComputedStyle(document.documentElement);
  return [s.getPropertyValue('--a1').trim(), s.getPropertyValue('--a2').trim(), s.getPropertyValue('--a3').trim()];
}

export function startParticles() {
  stopParticles();
  if (!motionOn() || !settings.particles) return;
  cv = $('#fx'); if (!cv) return;
  ctx = cv.getContext('2d');
  const size = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  size(); addEventListener('resize', size);
  const cols = colors();
  const n = innerWidth < 700 ? 30 : 70;
  pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .4, vy: (Math.random() - .5) * .4, r: Math.random() * 2 + .6, c: cols[Math.floor(Math.random() * 3)] }));
  addEventListener('pointermove', onMove);
  const frame = () => {
    if (document.hidden) { raf = requestAnimationFrame(frame); return; }
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 120 && d > 0) { p.x += (dx / d) * 1.4; p.y += (dy / d) * 1.4; }
      for (let j = i + 1; j < pts.length; j++) {
        const q = pts[j], dd = Math.hypot(p.x - q.x, p.y - q.y);
        if (dd < 110) { ctx.globalAlpha = .16 * (1 - dd / 110); ctx.strokeStyle = p.c; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
      }
      ctx.globalAlpha = .8; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}
const onMove = e => { mouse.x = e.clientX; mouse.y = e.clientY; };
export function stopParticles() {
  cancelAnimationFrame(raf); raf = 0;
  removeEventListener('pointermove', onMove);
  const c = $('#fx'); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
}

/** burst of confetti from a point (e.g. when saving a repo) */
export function confetti(x = innerWidth / 2, y = innerHeight / 3) {
  if (!motionOn()) return;
  const c = h('canvas.confetti', { width: innerWidth, height: innerHeight });
  document.body.append(c);
  const g = c.getContext('2d'), cols = colors().concat(['#ffd23f', '#2cf5a0']);
  const ps = Array.from({ length: 46 }, () => {
    const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 6;
    return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, w: 5 + Math.random() * 5, hh: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.floor(Math.random() * cols.length)] };
  });
  let t = 0;
  const step = () => {
    g.clearRect(0, 0, c.width, c.height);
    for (const p of ps) { p.vy += .22; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vx *= .99;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.max(0, 1 - t / 70); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.hh / 2, p.w, p.hh); g.restore(); }
    if (++t < 70) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}

/** 3D hover tilt for a card element */
export function tilt(el) {
  if (!motionOn() || matchMedia('(hover: none)').matches) return;
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    el.style.setProperty('--mx', x + 'px'); el.style.setProperty('--my', y + 'px');
    el.style.transform = `perspective(900px) rotateX(${((y / r.height) - .5) * -5}deg) rotateY(${((x / r.width) - .5) * 5}deg) translateY(-2px)`;
  });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
}
