// library: collections, tags, notes, import/export, shareable lists
import { h, clear, fmt, toast, copy, download, b64u, unb64u, langColor, validFn, debounce, timeAgo } from './util.js';
import { library, saveRepo, unsave, patchItem, addCollection, renameCollection, removeCollection, allTags, importLibrary, on, FAV, isSaved } from './store.js';
import { href, setParams, parse } from './router.js';
import { askText, confirmBox, empty, field } from './ui.js';
import { avatar } from './cards.js';
import { saveAs, toJSON } from './exporter.js';
import { donut } from './charts.js';
import { track } from './game.js';

export function collectionsView(root, ctx) {
  const p = ctx.params;
  const view = h('div.view.library');
  root.append(view);
  const draw = () => {
    clear(view);
    const col = p.get('c') || '*', tag = p.get('t') || '', s = (p.get('s') || '').toLowerCase(), o = p.get('o') || 'added';
    let items = Object.values(library.items);
    const total = items.length;
    if (col !== '*') items = items.filter(i => i.col === col);
    if (tag) items = items.filter(i => (i.tags || []).includes(tag));
    if (s) items = items.filter(i => (i.full_name + ' ' + i.description + ' ' + (i.note || '') + ' ' + (i.tags || []).join(' ')).toLowerCase().includes(s));
    items.sort(o === 'stars' ? (a, b) => b.stars - a.stars : o === 'name' ? (a, b) => a.full_name.localeCompare(b.full_name) : (a, b) => b.added - a.added);

    const count = id => Object.values(library.items).filter(i => i.col === id).length;
    const cur = library.collections.find(c => c.id === col);
    const aside = h('aside.sidebar',
      h('button.side', { class: col === '*' ? 'on' : '', onclick: () => setParams({ c: '', t: '' }) }, h('span', '🗂'), 'All saved', h('em', String(total))),
      library.collections.map(c => h('button.side', { class: col === c.id ? 'on' : '', onclick: () => setParams({ c: c.id, t: '' }) }, h('span', c.emoji), c.name, h('em', String(count(c.id))))),
      h('button.side.add', { onclick: async () => { const n = await askText('New collection', { placeholder: 'Name', ok: 'Create' }); if (n) { const c = addCollection(n); track('collection', c.id); setParams({ c: c.id }); } } }, h('span', '＋'), 'New collection'),
      cur && cur.id !== FAV ? h('div.row.wrap',
        h('button.btn.sm', { onclick: async () => { const n = await askText('Rename collection', { value: cur.name }); if (n) { renameCollection(cur.id, n); draw(); } } }, 'Rename'),
        h('button.btn.sm.danger', { onclick: async () => { if (await confirmBox(`Delete “${cur.name}”? Its repos move to Favorites.`, 'Delete')) { removeCollection(cur.id); setParams({ c: '' }); } } }, 'Delete')) : null,
      allTags().length ? h('div.tagcloud', h('div.menu-t', 'Tags'), allTags().slice(0, 30).map(([t, n]) =>
        h('button.topic', { class: t === tag ? 'on' : '', onclick: () => setParams({ t: t === tag ? '' : t }) }, '#' + t + ' ' + n))) : null);

    const langs = {};
    for (const i of Object.values(library.items)) langs[i.language || 'Other'] = (langs[i.language || 'Other'] || 0) + 1;
    const search = h('input.txt', { type: 'search', placeholder: 'Search your library…', value: p.get('s') || '', 'aria-label': 'search library' });
    search.addEventListener('input', debounce(() => { setParams({ s: search.value.trim() }); setTimeout(() => { const i = view.querySelector('input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0); }, 350));
    const sortSel = h('select', { 'aria-label': 'sort' }, [['added', 'Recently saved'], ['stars', 'Most stars'], ['name', 'Name']].map(([v, t]) => h('option', { value: v, selected: v === o }, t)));
    sortSel.addEventListener('change', () => setParams({ o: sortSel.value === 'added' ? '' : sortSel.value }));

    const fileIn = h('input', { type: 'file', accept: 'application/json', hidden: true });
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files[0]; if (!f) return;
      try { const n = importLibrary(JSON.parse(await f.text())); toast(`imported ${n} repos`, 'ok'); }
      catch (e) { toast('could not import: ' + e.message, 'err'); }
    });
    const tools = h('div.row.wrap',
      search, sortSel, h('span.grow'),
      h('button.btn.sm', { disabled: !items.length, onclick: () => { saveAs.csv(items, 'ghfind-library'); toast('CSV downloaded'); } }, '⬇ CSV'),
      h('button.btn.sm', { disabled: !items.length, onclick: () => { saveAs.md(items, 'ghfind-library', cur ? cur.name : 'ghfind library'); toast('Markdown downloaded'); } }, 'MD'),
      h('button.btn.sm', { onclick: () => { saveAs.json(Object.values(library.items), 'ghfind-library', { collections: library.collections }); toast('backup downloaded'); } }, 'JSON backup'),
      h('button.btn.sm', { onclick: () => fileIn.click() }, '⬆ Import'), fileIn,
      h('button.btn.sm', { disabled: !items.length, onclick: () => copy(shareLink(items, cur?.name), 'share link copied') }, '🔗 Share list'));

    const main = h('div.libmain', h('header.pagehead', h('h1', h('span.grad', 'Library'), cur ? ' · ' + cur.emoji + ' ' + cur.name : ''),
      h('p.sub', `${total} saved · ${library.collections.length} collections · everything stays in this browser`)), tools);

    if (Object.keys(langs).length > 1) main.append(h('div.panel.langpanel', donut(Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, v]) => ({ label: l, value: v, color: langColor(l) })), { size: 120, center: String(total) }),
      h('div.langlegend', Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, n]) => h('span.stat', h('i.dot', { style: { background: langColor(l) } }), l, h('b', String(n)))))));

    if (!items.length) main.append(empty('📚', total ? 'No matches' : 'Your library is empty', total ? 'Try another collection, tag or search.' : 'Press ☆ on any repository (or right-click it for collections) to save it here.', h('a.btn.primary', { href: '#/search' }, 'Go find something')));
    else main.append(h('div.grid.libgrid', items.map(libCard)));
    view.append(h('div.libwrap', aside, main));
  };
  draw();
  const off = on('lib', () => {
    if (!view.isConnected) return;
    const ae = document.activeElement;
    if (ae && ae.matches && ae.matches('textarea.note')) return;        // don't clobber a note being typed
    const tagFor = ae && ae.classList && ae.classList.contains('tagin') ? ae.closest('.libcard')?.dataset.fn : null;
    draw();
    if (tagFor) { const i = [...view.querySelectorAll('.libcard')].find(c => c.dataset.fn === tagFor); i && i.querySelector('.tagin')?.focus(); }
  });
  return off;
}

function shareLink(items, title) {
  const d = b64u(JSON.stringify({ n: title || 'Shared list', r: items.slice(0, 80).map(i => [i.full_name, (i.tags || []).slice(0, 5)]) }));
  return location.origin + location.pathname + href('shared', { d });
}

function libCard(it) {
  const [owner, name] = it.full_name.split('/');
  const tagIn = h('input.tagin', { type: 'text', placeholder: '+ tag', maxlength: 24, 'aria-label': 'add tag' });
  const addTag = () => {
    const t = tagIn.value.trim().toLowerCase().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');
    if (t && !(it.tags || []).includes(t) && (it.tags || []).length < 12) patchItem(it.full_name, { tags: [...(it.tags || []), t] });
    tagIn.value = '';
  };
  tagIn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } });
  const note = h('textarea.note', { rows: 2, placeholder: 'Private note…', maxlength: 2000, 'aria-label': 'note' }, it.note || '');
  note.addEventListener('change', () => patchItem(it.full_name, { note: note.value }));
  const sel = h('select.colsel', { 'aria-label': 'collection' }, library.collections.map(c => h('option', { value: c.id, selected: c.id === it.col }, c.emoji + ' ' + c.name)));
  sel.addEventListener('change', () => patchItem(it.full_name, { col: sel.value }));
  return h('article.card.libcard', { data: { fn: it.full_name } },
    h('div.card-h', avatar(it.avatar), h('a.name', { href: href(['repo', owner, name]) }, h('span.own', owner + '/'), h('b', name)), h('span.grow'),
      h('button.iconbtn.on', { title: 'Remove', 'aria-label': 'remove', onclick: async () => { if (await confirmBox(`Remove ${it.full_name} from your library?`, 'Remove')) { unsave(it.full_name); toast('removed'); } } }, '★')),
    h('p.desc', it.description || 'No description'),
    h('div.meta', it.language && h('span.pill', h('i.dot', { style: { background: langColor(it.language) } }), it.language), h('span.m', '★ ' + fmt(it.stars)), h('span.m.dim', 'saved ' + timeAgo(new Date(it.added).toISOString()))),
    h('div.topics', (it.tags || []).map(t => h('button.topic.on', { title: 'remove tag', onclick: () => patchItem(it.full_name, { tags: it.tags.filter(x => x !== t) }) }, '#' + t + ' ✕')), tagIn),
    note, h('div.card-a', sel, h('span.grow'), h('a.btn.sm', { href: it.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub ↗')));
}

export function sharedView(root, ctx) {
  const view = h('div.view.shared');
  root.append(view);
  let data;
  try { data = JSON.parse(unb64u(ctx.params.get('d') || '')); if (!Array.isArray(data.r)) throw 0; }
  catch { view.append(empty('🔗', 'That share link is broken', 'Ask for a fresh one.')); return; }
  const list = data.r.filter(r => Array.isArray(r) && validFn(r[0])).slice(0, 80);
  const title = String(data.n || 'Shared list').slice(0, 60);
  view.append(h('header.pagehead', h('h1', h('span.grad', title)), h('p.sub', `${list.length} repositories shared with you. Nothing is saved until you press the button.`)),
    h('div.row', h('button.btn.primary', { onclick: () => {
      const c = addCollection(title, '🔗');
      for (const [fn, tags] of list) { saveRepo({ full_name: fn, html_url: 'https://github.com/' + fn }, c.id); patchItem(fn, { tags: (Array.isArray(tags) ? tags : []).map(t => String(t).slice(0, 24)) }); }
      toast(`saved ${list.length} repos`, 'ok'); location.hash = href('collections', { c: c.id });
    } }, '＋ Save all to my library')),
    h('div.grid', list.map(([fn, tags]) => {
      const [o, n] = fn.split('/');
      return h('article.card', h('div.card-h', h('a.name', { href: href(['repo', o, n]) }, h('span.own', o + '/'), h('b', n))),
        h('div.topics', (Array.isArray(tags) ? tags : []).map(t => h('span.topic', '#' + String(t).slice(0, 24)))));
    })));
}
