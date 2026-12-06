// canvas share cards (PNG). Cross-origin avatars are drawn only when the host allows it.
import { rarityOf } from './game.js';
import { toast, fmt } from './util.js';

export const RCOL = { common: ['#9aa0c8', '#4a4f7a'], uncommon: ['#2cf5a0', '#0a8f5a'], rare: ['#5b9bff', '#1c3fb0'], epic: ['#c06bff', '#6a1fb8'], legendary: ['#ffd23f', '#ff7a1a'] };

export function loadImg(url) {
  return new Promise(res => {
    if (!/^https:\/\/avatars\.githubusercontent\.com\//.test(url || '')) return res(null);
    const i = new Image(); i.crossOrigin = 'anonymous';
    const t = setTimeout(() => res(null), 3500);
    i.onload = () => { clearTimeout(t); res(i); }; i.onerror = () => { clearTimeout(t); res(null); };
    i.src = url + (url.includes('?') ? '&' : '?') + 's=200';
  });
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function wrap(c, text, x, y, maxW, lh, maxLines) {
  const words = String(text || '').split(/\s+/); let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines - 1) { break; } } else line = t;
  }
  if (line) c.fillText(n >= maxLines - 1 && words.join(' ').length > line.length + 3 ? line.replace(/.{3}$/, '') + '…' : line, x, y);
}
function base(w, h, rid, label) {
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = cv.getContext('2d'), [a, b] = RCOL[rid];
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0b0a1a'); g.addColorStop(1, '#1b1450');
  c.fillStyle = g; rr(c, 0, 0, w, h, 36); c.fill();
  const fr = c.createLinearGradient(0, 0, w, h); fr.addColorStop(0, a); fr.addColorStop(1, b);
  c.lineWidth = 12; c.strokeStyle = fr; rr(c, 10, 10, w - 20, h - 20, 30); c.stroke();
  c.fillStyle = a; c.font = '800 24px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(label.toUpperCase(), w - 40, 58); c.textAlign = 'left';
  return { cv, c, a, b };
}
function bars(c, entries, x, y, w, color) {
  c.font = '700 20px system-ui, sans-serif';
  entries.forEach(([k, v], i) => {
    const yy = y + i * 44;
    c.fillStyle = '#c9c6ee'; c.fillText(k, x, yy + 18);
    c.fillStyle = '#ffffff22'; rr(c, x + 150, yy, w - 210, 22, 11); c.fill();
    c.fillStyle = color; rr(c, x + 150, yy, Math.max(22, ((w - 210) * v) / 100), 22, 11); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'right'; c.fillText(String(v), x + w, yy + 18); c.textAlign = 'left';
  });
}

export async function repoCardCanvas(r, power) {
  const rid = rarityOf(r.stargazers_count).id;
  const { cv, c, a } = base(600, 840, rid, rarityOf(r.stargazers_count).name);
  const img = await loadImg(r.owner?.avatar_url);
  if (img) { c.save(); rr(c, 40, 80, 160, 160, 28); c.clip(); c.drawImage(img, 40, 80, 160, 160); c.restore(); }
  else { c.fillStyle = a; rr(c, 40, 80, 160, 160, 28); c.fill(); c.fillStyle = '#0b0a1a'; c.font = '900 96px system-ui'; c.textAlign = 'center'; c.fillText((r.name || '?')[0].toUpperCase(), 120, 190); c.textAlign = 'left'; }
  c.fillStyle = '#fff'; c.font = '900 40px system-ui, sans-serif'; wrap(c, r.name, 224, 130, 340, 44, 2);
  c.fillStyle = '#a29dcf'; c.font = '600 24px system-ui'; c.fillText(r.owner?.login || '', 224, 220);
  c.fillStyle = '#e9e7ff'; c.font = '500 22px system-ui'; wrap(c, r.description || 'No description', 40, 290, 520, 30, 3);
  bars(c, Object.entries(power), 40, 420, 520, a);
  c.fillStyle = '#ffffff14'; rr(c, 40, 680, 520, 100, 20); c.fill();
  c.fillStyle = '#fff'; c.font = '800 30px system-ui'; c.fillText('★ ' + fmt(r.stargazers_count), 64, 740);
  c.fillText('⌥ ' + fmt(r.forks_count), 250, 740); c.fillStyle = a; c.fillText(r.language || '', 400, 740);
  c.fillStyle = '#7a77a8'; c.font = '600 18px system-ui'; c.fillText('ghfind · github.com/' + r.full_name, 40, 810);
  return cv;
}

export async function devCardCanvas(d) {
  const { cv, c, a } = base(600, 840, d.rarity.id, d.rarity.id);
  const img = await loadImg(d.u.avatar_url);
  if (img) { c.save(); rr(c, 40, 80, 160, 160, 80); c.clip(); c.drawImage(img, 40, 80, 160, 160); c.restore(); }
  else { c.fillStyle = a; c.beginPath(); c.arc(120, 160, 80, 0, 7); c.fill(); c.fillStyle = '#0b0a1a'; c.font = '900 90px system-ui'; c.textAlign = 'center'; c.fillText(d.u.login[0].toUpperCase(), 120, 192); c.textAlign = 'left'; }
  c.fillStyle = '#fff'; c.font = '900 38px system-ui'; wrap(c, d.u.name || d.u.login, 224, 130, 340, 42, 2);
  c.fillStyle = '#a29dcf'; c.font = '600 24px system-ui'; c.fillText('@' + d.u.login, 224, 200);
  c.fillStyle = a; c.font = '800 28px system-ui'; c.fillText('Class: ' + d.cls, 224, 238);
  bars(c, Object.entries(d.attrs), 40, 300, 520, a);
  c.fillStyle = '#ffffff14'; rr(c, 40, 590, 520, 190, 20); c.fill();
  c.fillStyle = '#fff'; c.font = '800 28px system-ui';
  c.fillText('★ ' + fmt(d.stars) + '   👥 ' + fmt(d.u.followers) + '   📦 ' + d.u.public_repos, 64, 640);
  c.font = '600 22px system-ui'; c.fillStyle = '#c9c6ee';
  c.fillText('Active days (90d): ' + d.activeDays + '   Streak: ' + d.streak, 64, 686);
  c.fillText('Top languages: ' + d.topLangs.slice(0, 4).join(', '), 64, 730);
  c.fillStyle = '#7a77a8'; c.font = '600 18px system-ui'; c.fillText('ghfind · dev score ' + d.rarity.score, 40, 810);
  return cv;
}

const TIERC = { S: '#ff5470', A: '#ff9f43', B: '#ffd23f', C: '#2cf5a0', D: '#4f8bff' };
export function tiersCanvas(list) {
  const W = 1000, rowH = 120, H = 120 + Object.keys(list.rows).length * rowH + 40;
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = cv.getContext('2d');
  c.fillStyle = '#0b0a1a'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; c.font = '900 44px system-ui'; c.fillText(list.name || 'Tier list', 30, 70);
  Object.entries(list.rows).forEach(([t, names], i) => {
    const y = 110 + i * rowH;
    c.fillStyle = TIERC[t] || '#888'; c.fillRect(20, y, 110, rowH - 8);
    c.fillStyle = '#0b0a1a'; c.font = '900 56px system-ui'; c.textAlign = 'center'; c.fillText(t, 75, y + 76); c.textAlign = 'left';
    c.fillStyle = '#1b1745'; c.fillRect(130, y, W - 150, rowH - 8);
    c.fillStyle = '#fff'; c.font = '700 20px system-ui';
    names.slice(0, 12).forEach((n, k) => {
      const col = k % 6, row = Math.floor(k / 6);
      c.fillStyle = '#ffffff1c'; rr(c, 140 + col * 140, y + 6 + row * 52, 132, 44, 10); c.fill();
      c.fillStyle = '#fff'; c.font = '700 15px system-ui'; c.fillText(n.split('/')[1].slice(0, 15), 148 + col * 140, y + 34 + row * 52);
    });
  });
  c.fillStyle = '#7a77a8'; c.font = '600 18px system-ui'; c.fillText('made with ghfind', W - 200, H - 14);
  return cv;
}

export function savePng(cv, name) {
  try {
    cv.toBlob(b => {
      if (!b) return toast('could not render image', 'err');
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: name + '.png' });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    }, 'image/png');
  } catch { toast('image export blocked by the browser', 'err'); }
}
