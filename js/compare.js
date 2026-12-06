import { h, clear, fmt, fmtFull, kb, dateStr, copy, validFn, langColor } from './util.js';
import { gh } from './api.js';
import { href } from './router.js';
import { empty, errorBox, skeleton } from './ui.js';
import { avatar } from './cards.js';
import { selection } from './store.js';
import { track } from './game.js';

export function compareView(root, ctx) {
  const names = (ctx.params.get('r') || '').split(',').filter(validFn).slice(0, 4);
  const view = h('div.view.compare');
  root.append(view);
  view.append(h('header.pagehead', h('h1', h('span.grad', 'Compare'))));
  if (names.length < 2) { view.append(empty('⚖️', 'Pick 2 to 4 repositories', 'Tick the checkbox on result cards, then press Compare in the bar at the bottom.', h('a.btn.primary', { href: '#/search' }, 'Search'))); return; }
  const body = h('div'); view.append(body);
  let alive = true; track('compare', names.join(',').toLowerCase());
  (async () => {
    body.append(skeleton(2));
    try {
      const data = await Promise.all(names.map(n => gh('/repos/' + n).then(r => r.data)));
      if (!alive) return;
      const langs = await Promise.all(names.map(n => gh(`/repos/${n}/languages`).then(r => r.data).catch(() => ({}))));
      clear(body);
      const rows = [
        ['★ Stars', r => r.stargazers_count, 'max', fmtFull], ['⌥ Forks', r => r.forks_count, 'max', fmtFull],
        ['👁 Watchers', r => r.subscribers_count ?? r.watchers_count, 'max', fmtFull], ['! Open issues', r => r.open_issues_count, 'min', fmtFull],
        ['💾 Size', r => r.size, null, kb], ['🌱 Created', r => r.created_at, null, dateStr], ['⚡ Last push', r => r.pushed_at, 'newest', dateStr],
        ['📜 License', r => r.license?.spdx_id || '—', null, v => v], ['🧪 Language', r => r.language || '—', null, v => v],
        ['🏷 Topics', r => (r.topics || []).length, 'max', v => String(v)], ['🗄 Archived', r => r.archived ? 'yes' : 'no', null, v => v]];
      const best = (vals, mode) => {
        if (!mode) return -1;
        const nums = vals.map(v => mode === 'newest' ? new Date(v).getTime() : +v);
        const t = mode === 'min' ? Math.min(...nums) : Math.max(...nums);
        return nums.every(n => n === t) ? -1 : nums.indexOf(t);
      };
      const table = h('table.cmp', h('thead', h('tr', h('th'), data.map(r => h('th', h('a', { href: href(['repo', ...r.full_name.split('/')]) }, avatar(r.owner.avatar_url), h('b', r.full_name)))))),
        h('tbody', rows.map(([label, get, mode, f]) => {
          const vals = data.map(get), b = best(vals, mode);
          const max = Math.max(1, ...vals.filter(v => typeof v === 'number'));
          return h('tr', h('th', label), vals.map((v, i) => h('td', { class: i === b ? 'win' : '' }, f(v),
            typeof v === 'number' && mode && mode !== 'newest' ? h('div.mini-bar', h('i', { style: { width: (v / max) * 100 + '%' } })) : null)));
        }),
          h('tr', h('th', '🧬 Languages'), langs.map(l => { const tot = Object.values(l).reduce((a, c) => a + c, 0) || 1;
            return h('td', h('div.stackbar', Object.entries(l).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => h('i', { title: k + ' ' + ((v / tot) * 100).toFixed(0) + '%', style: { width: (v / tot) * 100 + '%', background: langColor(k) } })))); }))));
      const md = '| | ' + data.map(r => r.full_name).join(' | ') + ' |\n|---|' + data.map(() => '---|').join('') + '\n' +
        rows.map(([label, get, , f]) => `| ${label} | ${data.map(r => f(get(r))).join(' | ')} |`).join('\n') + '\n';
      body.append(h('div.row.wrap', h('button.btn', { onclick: () => copy(md, 'markdown table copied') }, '📋 Copy as Markdown'),
        h('button.btn', { onclick: () => { selection.clear(); location.hash = '#/search'; } }, 'Clear selection')),
        h('div.tablewrap', table));
    } catch (e) { clear(body).append(errorBox(e, () => location.reload())); }
  })();
  return () => { alive = false; };
}
