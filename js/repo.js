// repository detail page: overview, files, issues, PRs, commits, releases, insights
import { h, clear, fmt, fmtFull, kb, bytes, timeAgo, dateStr, countUp, copy, toast, langColor, hexOk, highlight, validFn } from './util.js';
import { gh } from './api.js';
import { md } from './md.js';
import { href, setParams, parse } from './router.js';
import { tabs as tabBar, errorBox, empty, skeleton, modal, field, chips } from './ui.js';
import { avatar, saveButton, collectionMenu, langPill, label } from './cards.js';
import { lineChart, barChart, donut, ring, hbars } from './charts.js';
import { findVideos, videoEmbed, buzzPanel } from './media.js';
import { selection, selEmit } from './store.js';
import { badgeModal } from './badges.js';
import { track, noteLang, rarityOf } from './game.js';
import { readlist } from './store.js';
import { powerStats } from './power.js';
import { repoCardCanvas, savePng } from './share.js';

const TABS = [['overview', 'Overview'], ['files', 'Files'], ['issues', 'Issues'], ['pulls', 'Pull requests'], ['commits', 'Commits'], ['releases', 'Releases'], ['insights', 'Insights']];

export function healthScore(r, comm, releases, contributors) {
  const checks = [];
  let score = 0;
  const add = (ok, pts, label, hint) => { checks.push({ ok: !!ok, pts, label, hint }); if (ok) score += pts; };
  const days = (Date.now() - new Date(r.pushed_at)) / 864e5;
  const f = comm?.files || {};
  add(!r.archived, 10, 'Not archived', 'Archived repositories are read-only.');
  add(days < 90, 15, 'Pushed in the last 90 days', `Last push was ${Math.round(days)} days ago.`);
  add(!!r.license, 10, 'Has a license', 'Without a license, others have no right to reuse the code.');
  add(!!r.description, 5, 'Has a description', 'A one-line description helps people find it.');
  add((r.topics || []).length > 0, 5, 'Has topics', 'Topics make a repository discoverable.');
  add(f.readme, 10, 'Has a README', 'A README is the front door of a project.');
  add(f.contributing, 5, 'Contributing guide', 'Tells newcomers how to help.');
  add(f.code_of_conduct, 5, 'Code of conduct', 'Sets expectations for the community.');
  add(f.issue_template || f.pull_request_template, 5, 'Issue or PR templates', 'Templates keep reports useful.');
  add(releases > 0, 10, 'Has releases', 'Tagged releases signal stable versions.');
  add(contributors >= 3, 10, '3+ contributors', 'More than one maintainer lowers bus-factor risk.');
  add(r.open_issues_count < 200 || r.open_issues_count / Math.max(1, r.stargazers_count) < 0.05, 5, 'Manageable issue backlog', 'A huge backlog can mean the project is stretched thin.');
  add(r.stargazers_count >= 50, 5, 'Community interest (50+ stars)', 'Stars are a rough sign that others find it useful.');
  const grade = score >= 85 ? ['Excellent', 'var(--ok)'] : score >= 65 ? ['Good', 'var(--a3)'] : score >= 40 ? ['Fair', 'var(--warn)'] : ['Needs care', 'var(--err)'];
  return { score, checks, label: grade[0], color: grade[1] };
}

export function repoView(root, ctx) {
  const [owner, name, tab = 'overview', ...rest] = ctx.parts;
  const fn = owner + '/' + name;
  const view = h('div.view.repo');
  root.append(view);
  if (!validFn(fn)) { view.append(empty('🤷', 'That is not a repository', 'Names look like owner/name.')); return; }
  let alive = true;
  view.append(skeleton(1));
  (async () => {
    try {
      const { data: r } = await gh('/repos/' + fn);
      if (!alive) return;
      clear(view);
      draw(view, r, TABS.some(t => t[0] === tab) ? tab : 'overview', rest, ctx, () => alive);
    } catch (e) { if (alive) clear(view).append(errorBox(e, () => location.reload())); }
  })();
  return () => { alive = false; };
}

function draw(view, r, tab, rest, ctx, alive) {
  const fn = r.full_name, [owner, name] = fn.split('/');
  const ref = ctx.params.get('ref') || r.default_branch;
  document.title = fn + ' · ghfind'; track('repoview', fn.toLowerCase()); noteLang(r.language);
  const social = h('button.btn.sm', { onclick: e => badgeModal(r) }, '🏷 Badges');
  view.append(h('header.repohead', { class: 'rarity r-' + rarityOf(r.stargazers_count).id },
    h('div.rh-top', avatar(r.owner.avatar_url, 128, 'av xl'),
      h('div.grow', h('h1', h('a', { href: href(['user', owner]) }, owner), ' / ', h('b', name)),
        h('div.row.wrap', r.archived && h('span.badge.warn', 'archived'), r.fork && h('span.badge', 'fork'), r.private && h('span.badge', 'private'),
          langPill(r.language), r.license && h('span.pill', '📜 ' + r.license.spdx_id))),
      h('div.row', saveButton(r), h('button.iconbtn', { 'aria-label': 'collections', title: 'Collections', onclick: e => collectionMenu(e.currentTarget, r) }, '＋'))),
    h('p.lead', r.description || 'No description'),
    r.topics?.length ? h('div.topics', r.topics.map(t => h('a.topic', { href: href('search', { q: 'topic:' + t }) }, '#' + t))) : null,
    h('div.row.wrap',
      h('a.btn.primary', { href: r.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'Open on GitHub ↗'),
      r.homepage && /^https?:\/\//.test(r.homepage) ? h('a.btn', { href: r.homepage, target: '_blank', rel: 'noopener noreferrer' }, '🌐 Website') : null,
      h('button.btn', { onclick: () => copy(`git clone ${r.clone_url}`, 'clone command copied') }, '⎘ Clone'),
      h('button.btn', { onclick: () => copy(location.href, 'link copied') }, '🔗 Share'),
      h('button.btn', { onclick: () => toast(readlist.add(fn) ? '🕮 added to Read later' : 'already queued', 'ok') }, '🕮 Later'),
      h('button.btn', { onclick: async e => { const btn = e.currentTarget; btn.disabled = true; savePng(await repoCardCanvas(r, powerStats(r)), 'ghfind-' + r.name); track('share', 'card' + fn); btn.disabled = false; } }, '🖼 Card'),
      h('a.btn', { href: href('battle', { a: fn }) }, '⚔ Battle'),
      h('button.btn', { onclick: () => { selection.add(fn); selEmit(); if (selection.size >= 2) location.hash = href('compare', { r: [...selection].slice(0, 4).join(',') }); else toast('added. open another repo and press Compare again', 'ok'); } }, '⚖ Compare'),
      social)));
  view.append(tabBar(TABS.map(([k, l]) => [k, l, k === 'issues' ? r.open_issues_count : null]), tab, k => { location.hash = href(['repo', owner, name, k], ref !== r.default_branch ? { ref } : {}); }));
  const body = h('div.tabbody'); view.append(body);
  const T = { overview, files, issues: (b, r) => issues(b, r, false), pulls: (b, r) => issues(b, r, true), commits, releases, insights };
  T[tab](body, r, { rest, ref, alive, ctx });
}

// ── overview ──────────────────────────────────────────────
function overview(body, r, { alive }) {
  const fn = r.full_name;
  const side = h('aside.side');
  const main = h('div.main');
  body.append(h('div.twocol', main, side));

  const stat = (icon, label, v, f = fmt) => { const n = h('b', '0'); countUp(n, v, 900, f); return h('div.tile', h('span.ti', icon), n, h('em', label)); };
  side.append(h('div.tiles',
    stat('★', 'stars', r.stargazers_count), stat('⌥', 'forks', r.forks_count),
    stat('👁', 'watching', r.subscribers_count ?? r.watchers_count), stat('!', 'open issues', r.open_issues_count)));
  side.append(h('div.panel.mini', h('div.kv', h('span', 'Created'), h('b', dateStr(r.created_at))), h('div.kv', h('span', 'Last push'), h('b', timeAgo(r.pushed_at))),
    h('div.kv', h('span', 'Size'), h('b', kb(r.size))), h('div.kv', h('span', 'Default branch'), h('b', r.default_branch)),
    r.parent && h('div.kv', h('span', 'Forked from'), h('a', { href: href(['repo', ...r.parent.full_name.split('/')]) }, r.parent.full_name))));

  const health = h('div.panel', h('h3', 'Health score'), h('div.skel.sk', { style: 'height:120px' }));
  const langs = h('div.panel', h('h3', 'Languages'), h('div.skel.sk', { style: 'height:90px' }));
  const people = h('div.panel', h('h3', 'Top contributors'), h('div.skel.sk', { style: 'height:90px' }));
  side.append(health, langs, people, h('div.panel', h('h3', 'Social & buzz'), buzzPanel(r)));

  const readme = h('div.panel.readme', h('h3', '📖 README'), h('div.skel.sk', { style: 'height:200px' }));
  main.append(readme);

  const safe = (p, d) => p.catch(() => d);
  Promise.all([
    safe(gh(`/repos/${fn}/community/profile`).then(x => x.data), null),
    safe(gh(`/repos/${fn}/releases?per_page=1`).then(x => ({ n: x.data.length, link: x.link })), { n: 0 }),
    safe(gh(`/repos/${fn}/contributors?per_page=10`).then(x => x.data), []),
    safe(gh(`/repos/${fn}/languages`).then(x => x.data), {}),
  ]).then(([comm, rel, contrib, lang]) => {
    if (!alive()) return;
    const hs = healthScore(r, comm, rel.n, Array.isArray(contrib) ? contrib.length : 0);
    clear(health).append(h('h3', 'Health score'), h('div.healthtop', ring(hs.score, { color: hs.color, label: hs.label }),
      h('div.dim', 'A rough check of how cared-for this project looks. It is a guide, not a verdict.')),
      h('ul.checks', hs.checks.map(c => h('li', { class: c.ok ? 'ok' : 'no', title: c.hint }, h('span', c.ok ? '✓' : '✗'), c.label, h('em', (c.ok ? '+' : '') + c.pts)))));
    const total = Object.values(lang).reduce((a, b) => a + b, 0) || 1;
    const ent = Object.entries(lang).sort((a, b) => b[1] - a[1]);
    clear(langs).append(h('h3', 'Languages'), ent.length ? h('div', h('div.stackbar', ent.map(([k, v]) => h('i', { title: k, style: { width: (v / total) * 100 + '%', background: langColor(k) } }))),
      h('div.langlegend', ent.slice(0, 8).map(([k, v]) => h('span.stat', h('i.dot', { style: { background: langColor(k) } }), k, h('b', ((v / total) * 100).toFixed(1) + '%'))))) : h('p.dim', 'No language data.'));
    clear(people).append(h('h3', 'Top contributors'), contrib.length ? hbars(contrib.map(c => ({ label: c.login, value: c.contributions, href: href(['user', c.login]), color: 'var(--a3)' }))) : h('p.dim', 'No contributor data.'));
  });

  gh(`/repos/${fn}/readme`, { accept: 'application/vnd.github.raw+json', raw: true }).then(({ data }) => {
    if (!alive()) return;
    const vids = findVideos(data);
    clear(readme).append(h('h3', '📖 README'),
      vids.youtube.length || vids.direct.length ? h('div.videos', vids.youtube.map(id => videoEmbed(id, r.name + ' demo')),
        vids.direct.map(u => h('a.btn.sm', { href: u, target: '_blank', rel: 'noopener noreferrer' }, '▶ Demo video on GitHub ↗'))) : null,
      md(data, { repo: fn, branch: r.default_branch }));
  }).catch(e => { if (alive()) clear(readme).append(h('h3', '📖 README'), h('p.dim', e.status === 404 ? 'This repository has no README.' : e.message)); });
}

// ── generic "load more" list ──────────────────────────────
function pagedList(box, url, params, item, emptyMsg, alive) {
  let page = 1, busy = false;
  const list = h('div.rows'), more = h('button.btn', { onclick: () => load() }, 'Load more');
  box.append(list, h('div.row.center', more));
  async function load() {
    if (busy) return; busy = true; more.disabled = true; more.textContent = 'loading…';
    try {
      const { data, link } = await gh(url, { params: { ...params, per_page: 20, page } });
      if (!alive()) return;
      const arr = Array.isArray(data) ? data : [];
      if (page === 1 && !arr.length) { clear(box).append(empty('🫥', emptyMsg)); return; }
      for (const x of arr) { const el = item(x); if (el) list.append(el); }
      page++;
      more.hidden = !link.next && arr.length < 20;
    } catch (e) { if (alive()) { more.hidden = true; box.append(errorBox(e, () => { box.querySelector('.empty')?.remove(); more.hidden = false; load(); })); } }
    busy = false; more.disabled = false; more.textContent = 'Load more';
  }
  load();
}

// ── issues + PRs ──────────────────────────────────────────
function issues(body, r, pulls, ) {
  const ctxP = parse().params;
  const state = ctxP.get('state') || 'open';
  const lab = ctxP.get('label') || '';
  const fn = r.full_name;
  body.append(h('div.filters.open', field('State', chips([['open', 'Open'], ['closed', 'Closed'], ['all', 'All']], state, v => setParams({ state: v === 'open' ? '' : v }))),
    !pulls && field('Label', h('input.txt.sm', { placeholder: 'bug, help wanted…', value: lab, onchange: e => setParams({ label: e.target.value.trim() }) }))));
  const box = h('div'); body.append(box);
  const alive = () => box.isConnected;
  const url = pulls ? `/repos/${fn}/pulls` : `/repos/${fn}/issues`;
  pagedList(box, url, { state, labels: lab || undefined, sort: 'created', direction: 'desc' }, it => {
    if (!pulls && it.pull_request) return null;
    const merged = pulls && it.merged_at;
    const st = merged ? 'merged' : it.state;
    const detail = h('div.detail', { hidden: true });
    const row = h('article.row-item', h('div.ri-h', h('span.state', { class: st }, pulls ? (merged ? '⑂' : '⇄') : (it.state === 'open' ? '●' : '✓')),
      h('button.ri-t', { onclick: async () => {
        detail.hidden = !detail.hidden;
        if (!detail.hidden && !detail.dataset.loaded) {
          detail.dataset.loaded = 1; detail.append(h('p.dim', 'loading…'));
          try {
            const [{ data: full }, { data: cm }] = await Promise.all([gh(`/repos/${fn}/issues/${it.number}`), gh(`/repos/${fn}/issues/${it.number}/comments`, { params: { per_page: 5 } })]);
            clear(detail).append(full.body ? md(full.body, { repo: fn }) : h('p.dim', 'No description.'),
              cm.map(c => h('div.comment', h('b', c.user?.login || 'ghost'), h('span.dim', ' ' + timeAgo(c.created_at)), md(c.body || '', { repo: fn }))),
              full.comments > 5 ? h('p.dim', `…and ${full.comments - 5} more comments on GitHub.`) : null);
          } catch (e) { clear(detail).append(h('p.errtxt', e.message)); }
        }
      } }, it.title),
      h('a.ext', { href: it.html_url, target: '_blank', rel: 'noopener noreferrer', title: 'open on GitHub' }, '↗')),
      h('div.meta', h('span.m', '#' + it.number), h('span.m', (it.user?.login || '') + ' · ' + timeAgo(it.created_at)), it.comments ? h('span.m', '💬 ' + it.comments) : null,
        it.draft && h('span.badge', 'draft'), (it.labels || []).slice(0, 5).map(l => label(l))), detail);
    return row;
  }, pulls ? 'No pull requests here.' : 'No issues here.', alive);
}

// ── commits ───────────────────────────────────────────────
function commits(body, r, { ref }) {
  const box = h('div'); body.append(box);
  const alive = () => box.isConnected;
  pagedList(box, `/repos/${r.full_name}/commits`, { sha: ref }, c => {
    const first = (c.commit.message || '').split('\n')[0];
    return h('article.row-item', h('div.ri-h', avatar(c.author?.avatar_url, 64, 'av sm'),
      h('b.ri-t', first), c.commit.verification?.verified && h('span.badge.ok', 'verified'),
      h('button.btn.sm', { title: 'copy full hash', onclick: () => copy(c.sha, 'hash copied') }, c.sha.slice(0, 7)),
      h('a.ext', { href: c.html_url, target: '_blank', rel: 'noopener noreferrer' }, '↗')),
      h('div.meta', h('span.m', c.commit.author?.name || ''), h('span.m.dim', timeAgo(c.commit.author?.date))));
  }, 'No commits found.', alive);
}

// ── releases ──────────────────────────────────────────────
function releases(body, r) {
  const box = h('div'); body.append(box);
  const alive = () => box.isConnected;
  pagedList(box, `/repos/${r.full_name}/releases`, {}, rel => {
    const notes = h('div.detail', { hidden: true }, rel.body ? md(rel.body, { repo: r.full_name }) : h('p.dim', 'No release notes.'));
    return h('article.row-item', h('div.ri-h', h('span.state.open', '🏷'), h('button.ri-t', { onclick: () => { notes.hidden = !notes.hidden; } }, rel.name || rel.tag_name),
      rel.prerelease && h('span.badge.warn', 'pre-release'), h('span.badge', rel.tag_name),
      h('a.ext', { href: rel.html_url, target: '_blank', rel: 'noopener noreferrer' }, '↗')),
      h('div.meta', h('span.m.dim', dateStr(rel.published_at)), (rel.assets || []).slice(0, 6).map(a => h('a.chip', { href: a.browser_download_url, target: '_blank', rel: 'noopener noreferrer' }, `⬇ ${a.name} · ${bytes(a.size)} · ${fmt(a.download_count)}`))), notes);
  }, 'No releases yet.', alive);
}

// ── files ─────────────────────────────────────────────────
const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));

async function files(body, r, { rest, ref, alive }) {
  const path = rest.join('/');
  const crumbs = h('div.crumbs', h('a', { href: href(['repo', ...r.full_name.split('/'), 'files']) }, r.name),
    rest.map((seg, i) => [h('span', ' / '), h('a', { href: href(['repo', ...r.full_name.split('/'), 'files', ...rest.slice(0, i + 1)]) }, seg)]));
  const branchSel = h('select.branch', { 'aria-label': 'branch' }, h('option', ref));
  gh(`/repos/${r.full_name}/branches`, { params: { per_page: 100 } }).then(({ data }) => {
    clear(branchSel).append(data.map(b => h('option', { value: b.name, selected: b.name === ref }, b.name)));
  }).catch(() => {});
  branchSel.addEventListener('change', () => { location.hash = href(['repo', ...r.full_name.split('/'), 'files', ...rest], branchSel.value === r.default_branch ? {} : { ref: branchSel.value }); });
  body.append(h('div.row.wrap.between', crumbs, branchSel));
  const box = h('div.panel.filebox', h('div.skel.sk', { style: 'height:160px' })); body.append(box);
  try {
    const enc = path.split('/').filter(Boolean).map(encodeURIComponent).join('/');
    const { data } = await gh(`/repos/${r.full_name}/contents/${enc}`, { params: { ref } });
    if (!alive()) return;
    clear(box);
    if (Array.isArray(data)) {
      data.sort((a, b) => (a.type === 'dir' ? 0 : 1) - (b.type === 'dir' ? 0 : 1) || a.name.localeCompare(b.name));
      if (path) box.append(h('a.frow', { href: href(['repo', ...r.full_name.split('/'), 'files', ...rest.slice(0, -1)], ref !== r.default_branch ? { ref } : {}) }, h('span.fi', '↰'), '..'));
      for (const f of data) box.append(h('a.frow', { href: href(['repo', ...r.full_name.split('/'), 'files', ...rest, f.name], ref !== r.default_branch ? { ref } : {}) },
        h('span.fi', f.type === 'dir' ? '📁' : f.type === 'submodule' ? '🔗' : '📄'), h('span.fn', f.name), f.type === 'file' && h('em', bytes(f.size))));
    } else {
      const f = data;
      const bar = h('div.row.wrap.between', h('b', f.name), h('span.dim', bytes(f.size)), h('span.grow'),
        h('a.btn.sm', { href: f.html_url, target: '_blank', rel: 'noopener noreferrer' }, 'GitHub ↗'));
      box.append(bar);
      if (f.size > 1000000 || !f.content) { box.append(h('p.dim', 'This file is too large to preview here.')); return; }
      let text; try { text = decode(f.content); } catch { text = ''; }
      if (text.includes('\u0000')) { box.append(h('p.dim', 'Binary file. Open it on GitHub to download.')); return; }
      const isMd = /\.(md|markdown)$/i.test(f.name);
      const pane = h('div');
      const showCode = () => { clear(pane).append(h('div.codewrap', h('div.gutter', text.split('\n').map((_, i) => h('span', String(i + 1)))), h('pre.code', h('code', highlight(text, f.name))))); };
      const showMd = () => clear(pane).append(md(text, { repo: r.full_name, branch: ref, dir: path.includes('/') ? path.replace(/[^/]+$/, '') : '' }));
      bar.append(h('button.btn.sm', { onclick: () => copy(text, 'file copied') }, '⎘ Copy'));
      if (isMd) { let m = true; const t = h('button.btn.sm', { onclick: () => { m = !m; t.textContent = m ? 'Show source' : 'Show rendered'; m ? showMd() : showCode(); } }, 'Show source'); bar.append(t); showMd(); }
      else showCode();
      box.append(pane);
    }
  } catch (e) { if (alive()) clear(box).append(errorBox(e, () => location.reload())); }
}

// ── insights ──────────────────────────────────────────────
function insights(body, r, { alive }) {
  const fn = r.full_name;
  const act = h('div.panel', h('h3', '📈 Commit activity, last 52 weeks'), h('div.skel.sk', { style: 'height:140px' }));
  const stars = h('div.panel', h('h3', '⭐ Star history'));
  body.append(h('div.insights', stars, act));

  const sampleCost = Math.min(24, Math.ceil(r.stargazers_count / 100));
  const go = h('button.btn.primary', { onclick: async () => {
    go.disabled = true;
    const prog = h('p.dim', 'sampling…'); stars.append(prog);
    try {
      const pts = await starHistory(r, (a, b) => { prog.textContent = `sampling ${a}/${b}…`; });
      if (!alive()) return;
      prog.remove(); go.remove();
      stars.append(lineChart(pts, { fmtX: v => new Date(v).toLocaleDateString('en', { year: '2-digit', month: 'short' }) }), h('p.dim', 'Sampled from GitHub’s stargazer pages, so the curve is approximate between points.'));
    } catch (e) { prog.textContent = e.message; go.disabled = false; }
  } }, `Load star history (~${sampleCost} requests)`);
  if (r.stargazers_count < 2) stars.append(h('p.dim', 'Not enough stars to chart.')); else stars.append(h('p.dim', 'Uses a few API requests, so it only runs when you ask.'), go);

  (async () => {
    for (let i = 0; i < 4; i++) {
      try {
        const { data, status } = await gh(`/repos/${fn}/stats/commit_activity`, { fresh: i > 0 });
        if (!alive()) return;
        if (status === 202 || !Array.isArray(data)) { await new Promise(res => setTimeout(res, 1800)); continue; }
        const weeks = data.map(w => ({ label: dateStr(new Date(w.week * 1000).toISOString()) + ' · ' + w.total + ' commits', value: w.total }));
        const dow = [0, 0, 0, 0, 0, 0, 0]; data.forEach(w => w.days.forEach((d, k) => dow[k] += d));
        const total = weeks.reduce((a, w) => a + w.value, 0);
        clear(act).append(h('h3', '📈 Commit activity, last 52 weeks'), h('p.dim', `${fmtFull(total)} commits in a year`), barChart(weeks),
          h('h4', 'By weekday'), hbars(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, k) => ({ label: d, value: dow[k], color: 'var(--a2)' }))));
        return;
      } catch (e) { if (alive()) clear(act).append(h('h3', '📈 Commit activity'), h('p.dim', e.message)); return; }
    }
    if (alive()) clear(act).append(h('h3', '📈 Commit activity'), h('p.dim', 'GitHub is still computing these stats. Try again in a minute.'));
  })();

  const lang = h('div.panel', h('h3', '🧬 Languages')), con = h('div.panel', h('h3', '👥 Contributors'));
  body.append(h('div.insights', lang, con));
  gh(`/repos/${fn}/languages`).then(({ data }) => {
    if (!alive()) return;
    const total = Object.values(data).reduce((a, b) => a + b, 0) || 1;
    const ent = Object.entries(data).sort((a, b) => b[1] - a[1]);
    lang.append(ent.length ? h('div.row.wrap', donut(ent.slice(0, 8).map(([k, v]) => ({ label: k, value: v, color: langColor(k) })), { size: 150, center: String(ent.length) }),
      hbars(ent.slice(0, 8).map(([k, v]) => ({ label: k, value: v, color: langColor(k), sub: bytes(v) })))) : h('p.dim', 'No data.'));
  }).catch(e => lang.append(h('p.dim', e.message)));
  gh(`/repos/${fn}/contributors`, { params: { per_page: 15 } }).then(({ data }) => {
    if (!alive()) return;
    con.append(Array.isArray(data) && data.length ? hbars(data.map(c => ({ label: c.login, value: c.contributions, href: href(['user', c.login]), color: 'var(--a3)' }))) : h('p.dim', 'No data.'));
  }).catch(e => con.append(h('p.dim', e.message)));
}

async function starHistory(r, progress) {
  const total = r.stargazers_count, per = 100, pages = Math.ceil(total / per);
  const want = pages <= 24 ? Array.from({ length: pages }, (_, i) => i + 1)
    : [...new Set(Array.from({ length: 24 }, (_, i) => 1 + Math.round((i * (pages - 1)) / 23)))];
  const acc = 'application/vnd.github.star+json';
  const pts = [];
  let done = 0;
  for (let i = 0; i < want.length; i += 4) {
    const chunk = want.slice(i, i + 4);
    const res = await Promise.all(chunk.map(pg => gh(`/repos/${r.full_name}/stargazers`, { params: { per_page: per, page: pg }, accept: acc }).then(x => ({ pg, data: x.data }))));
    for (const { pg, data } of res) {
      if (!data.length) continue;
      pts.push({ x: new Date(data[0].starred_at).getTime(), y: (pg - 1) * per + 1 });
      if (pg === pages) pts.push({ x: new Date(data[data.length - 1].starred_at).getTime(), y: (pg - 1) * per + data.length });
    }
    done += chunk.length; progress(done, want.length);
  }
  pts.sort((a, b) => a.x - b.x);
  pts.push({ x: Date.now(), y: total });
  return pts;
}
