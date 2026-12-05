import { h, clear, copy } from './util.js';
import { modal, chips, field } from './ui.js';

const KINDS = [
  ['stars', 'Stars', fn => `github/stars/${fn}`], ['forks', 'Forks', fn => `github/forks/${fn}`],
  ['license', 'License', fn => `github/license/${fn}`], ['commit', 'Last commit', fn => `github/last-commit/${fn}`],
  ['issues', 'Open issues', fn => `github/issues/${fn}`], ['lang', 'Top language', fn => `github/languages/top/${fn}`],
  ['release', 'Release', fn => `github/v/release/${fn}`], ['size', 'Repo size', fn => `github/repo-size/${fn}`],
];
const STYLES = ['flat', 'flat-square', 'plastic', 'for-the-badge', 'social'];

export function badgeModal(r) {
  const st = { kinds: new Set(['stars', 'license', 'commit']), style: 'flat', fmt: 'md', preview: false };
  const out = h('textarea.mono', { rows: 6, readonly: true, 'aria-label': 'badge code' });
  const prev = h('div.badge-prev');
  const build = () => {
    const items = KINDS.filter(k => st.kinds.has(k[0])).map(([, label, path]) => {
      const img = `https://img.shields.io/${path(r.full_name)}?style=${st.style}`;
      return { label, img };
    });
    const link = r.html_url;
    out.value = items.map(i => st.fmt === 'md' ? `[![${i.label}](${i.img})](${link})`
      : st.fmt === 'html' ? `<a href="${link}"><img src="${i.img}" alt="${i.label}"></a>`
      : `.. image:: ${i.img}\n   :target: ${link}`).join(st.fmt === 'rst' ? '\n\n' : '\n');
    clear(prev);
    if (st.preview) prev.append(items.map(i => h('img', { src: i.img, alt: i.label, referrerpolicy: 'no-referrer' })));
  };
  const kindBox = h('div.chips', KINDS.map(([k, label]) => {
    const b = h('button.chip', { class: st.kinds.has(k) ? 'on' : '', type: 'button', onclick: () => { st.kinds.has(k) ? st.kinds.delete(k) : st.kinds.add(k); b.classList.toggle('on'); build(); } }, label);
    return b;
  }));
  const content = h('div.stack',
    h('p.dim', 'Badges are rendered by shields.io when someone views your README. ghfind only builds the text.'),
    field('Badges', kindBox),
    field('Style', chips(STYLES.map(s => [s, s]), st.style, v => { st.style = v; build(); modal_refresh(); })),
    field('Format', chips([['md', 'Markdown'], ['html', 'HTML'], ['rst', 'reStructuredText']], st.fmt, v => { st.fmt = v; build(); modal_refresh(); })),
    out, prev,
    h('div.row', h('button.btn.primary', { onclick: () => copy(out.value, 'badge code copied') }, '⎘ Copy'),
      h('button.btn', { onclick: () => { st.preview = !st.preview; build(); } }, '👁 Toggle live preview (contacts shields.io)')));
  function modal_refresh() { /* chips re-render on next open; state is already applied */ }
  build();
  modal(content, { title: `Badges for ${r.full_name}`, wide: true });
}
