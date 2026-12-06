// demo videos + social buzz. Nothing third-party loads until the user clicks.
import { h, clear, fmt, timeAgo } from './util.js';
import { track } from './game.js';

/** pull YouTube ids and direct GitHub video links out of README text */
export function findVideos(text = '') {
  const ids = new Set(), direct = [];
  for (const m of text.matchAll(/(?:youtube\.com\/(?:watch\?[^\s)"']*v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/g)) ids.add(m[1]);
  for (const m of text.matchAll(/https:\/\/github\.com\/user-attachments\/assets\/[\w-]+|https:\/\/[\w./-]+\.(?:mp4|webm|mov)\b/g)) direct.push(m[0]);
  return { youtube: [...ids].slice(0, 3), direct: [...new Set(direct)].slice(0, 3) };
}

/** click-to-load, privacy friendly embed (youtube-nocookie) */
export function videoEmbed(id, title = 'demo video') {
  const box = h('div.video', h('button.video-play', { 'aria-label': 'play ' + title, onclick: () => {
    track('video', id);
    clear(box).append(h('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, title,
      allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: true, referrerpolicy: 'no-referrer', loading: 'lazy' }));
  } }, h('span.play', '▶'), h('b', 'Play demo'), h('small', 'loads from youtube-nocookie.com only when you press play')));
  return box;
}

export function socialLinks(r) {
  const name = r.name, fn = r.full_name, url = r.html_url;
  const tag = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const e = encodeURIComponent;
  return [
    ['▶', 'YouTube', `https://www.youtube.com/results?search_query=${e(name + ' github')}`],
    ['📸', 'Instagram', `https://www.instagram.com/explore/tags/${e(tag || 'github')}/`],
    ['👽', 'Reddit', `https://www.reddit.com/search/?q=${e(fn)}`],
    ['🟧', 'Hacker News', `https://hn.algolia.com/?q=${e(url)}`],
    ['𝕏', 'X / Twitter', `https://x.com/search?q=${e(url)}`],
    ['✍️', 'DEV', `https://dev.to/search?q=${e(name)}`],
  ];
}

export function buzzPanel(r) {
  const list = h('div.hn');
  const btn = h('button.btn.sm', { onclick: async () => {
    btn.disabled = true; btn.textContent = 'loading…';
    try {
      const res = await fetch(`https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=5&query=${encodeURIComponent(r.html_url)}`);
      const d = await res.json();
      btn.remove();
      if (!d.hits?.length) { list.append(h('p.dim', 'No Hacker News stories found for this repo.')); return; }
      for (const s of d.hits) list.append(h('a.feeditem', { href: `https://news.ycombinator.com/item?id=${encodeURIComponent(s.objectID)}`, target: '_blank', rel: 'noopener noreferrer' },
        h('b', s.title || '(untitled)'), h('span.dim', ` ▲ ${fmt(s.points || 0)} · 💬 ${fmt(s.num_comments || 0)} · ${timeAgo(s.created_at)}`)));
    } catch { btn.disabled = false; btn.textContent = 'Could not load. Retry'; }
  } }, '🟧 Load Hacker News stories');
  return h('div.buzz',
    h('div.sociallinks', socialLinks(r).map(([i, l, u]) => h('a.chip', { href: u, target: '_blank', rel: 'noopener noreferrer' }, i + ' ' + l))),
    h('p.dim', 'These open each site’s own search. Instagram and X do not offer public embeds, so ghfind links out instead of loading their scripts.'),
    btn, list);
}
