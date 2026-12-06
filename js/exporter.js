// export helpers: CSV / Markdown / JSON for repo lists and the library
import { download, csvCell } from './util.js';
import { library } from './store.js';
import { track } from './game.js';

const colName = id => library.collections.find(c => c.id === id)?.name || '';

export function repoRows(items) {
  return items.map(r => ({
    full_name: r.full_name, url: r.html_url || `https://github.com/${r.full_name}`,
    description: r.description || '', language: r.language || '',
    stars: r.stargazers_count ?? r.stars ?? 0, forks: r.forks_count ?? '', license: r.license?.spdx_id || '',
    collection: r.col ? colName(r.col) : '', tags: r.tags || [], note: r.note || '',
    pushed: (r.pushed_at || '').slice(0, 10), added: r.added ? new Date(r.added).toISOString().slice(0, 10) : '',
  }));
}

export function toCSV(items) {
  const rows = repoRows(items);
  const cols = ['full_name', 'url', 'description', 'language', 'stars', 'forks', 'license', 'collection', 'tags', 'note', 'pushed', 'added'];
  return [cols.join(','), ...rows.map(r => cols.map(c => csvCell(r[c])).join(','))].join('\n') + '\n';
}

const mdEsc = s => String(s).replace(/([\\`*_{}\[\]<>|])/g, '\\$1').replace(/\s+/g, ' ');
export function toMarkdown(items, title = 'ghfind export') {
  const rows = repoRows(items);
  const groups = new Map();
  for (const r of rows) { const k = r.collection || 'Results'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  let out = `# ${mdEsc(title)}\n\n_${rows.length} repositories, exported ${new Date().toISOString().slice(0, 10)}_\n`;
  for (const [g, list] of groups) {
    out += `\n## ${mdEsc(g)}\n\n`;
    for (const r of list) {
      out += `- [${mdEsc(r.full_name)}](${r.url})`;
      if (r.stars !== '') out += ` ★ ${r.stars}`;
      if (r.language) out += ` · ${mdEsc(r.language)}`;
      if (r.description) out += `\n  ${mdEsc(r.description)}`;
      if (r.tags.length) out += `\n  tags: ${r.tags.map(t => '`' + t.replace(/`/g, '') + '`').join(' ')}`;
      if (r.note) out += `\n  > ${mdEsc(r.note)}`;
      out += '\n';
    }
  }
  return out;
}

export function toJSON(items, extra = {}) {
  return JSON.stringify({ app: 'ghfind', version: 2, exported: new Date().toISOString(), ...extra, items: items.map(i => ({ ...i })) }, null, 2);
}

export const saveAs = {
  csv: (items, name = 'ghfind') => track('export', name + Date.now()) || download(name + '.csv', toCSV(items), 'text/csv'),
  md: (items, name = 'ghfind', title) => download(name + '.md', toMarkdown(items, title), 'text/markdown'),
  json: (items, name = 'ghfind', extra) => download(name + '.json', toJSON(items, extra), 'application/json'),
};
