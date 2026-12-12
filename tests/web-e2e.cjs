// Browser end-to-end test with a faked GitHub API. Needs: npm i playwright && npx playwright install chromium
// Run:  python3 -m http.server 8765 &   then   node tests/web-e2e.cjs   (BASE=http://host:port/ to override)
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const owner = n => ({ login: n, avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4', type: 'User', html_url: 'https://github.com/' + n });
const repo = (fn, i = 0) => ({ full_name: fn, name: fn.split('/')[1], owner: owner(fn.split('/')[0]), html_url: 'https://github.com/' + fn, clone_url: `https://github.com/${fn}.git`,
  description: 'A <b>test</b> repo ' + fn, language: ['Lua', 'Rust', 'Vim Script', null][i % 4], stargazers_count: 1500 - i * 100, forks_count: 30 + i, open_issues_count: 5, watchers_count: 9, subscribers_count: 4,
  size: 2048, topics: ['cli', 'tui'], archived: false, fork: false, license: { spdx_id: 'MIT' }, created_at: '2023-01-02T00:00:00Z', pushed_at: new Date(Date.now() - 864e5 * 3).toISOString(), default_branch: 'main', homepage: 'https://example.com' });
const b64 = s => Buffer.from(s).toString('base64');
const errs = [], log = [];
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } }); const pg = await ctx.newPage(); pg.setDefaultTimeout(5000);
  pg.on('pageerror', e => errs.push('PAGEERR ' + e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' | '))); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await ctx.route('https://api.github.com/**', r => {
    const u = new URL(r.request().url()), p = u.pathname, h = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'x-ratelimit-remaining': '55', 'x-ratelimit-limit': '60', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 600), 'x-ratelimit-resource': p.startsWith('/search') ? 'search' : 'core' };
    log.push(p + u.search.slice(0, 80));
    const J = j => r.fulfill({ headers: h, json: j });
    if (p === '/search/repositories') return J({ total_count: 3456, items: Array.from({ length: +u.searchParams.get('per_page') || 12 }, (_, i) => repo(`user${i}/proj${i}`, i)) });
    if (p === '/search/users') return J({ total_count: 2, items: [owner('alice'), { ...owner('acme'), type: 'Organization' }] });
    if (p === '/search/issues') return J({ total_count: 1, items: [{ title: 'Bug in thing', number: 7, state: 'open', comments: 2, html_url: 'https://github.com/a/b/issues/7', repository_url: 'https://api.github.com/repos/a/b', labels: [{ name: 'bug', color: 'd73a4a' }], user: { login: 'bob' }, created_at: '2024-01-01T00:00:00Z' }] });
    if (p === '/search/code') return J({ total_count: 1, items: [{ path: 'src/x.lua', html_url: 'https://github.com/a/b/blob/main/src/x.lua', repository: { full_name: 'a/b' }, text_matches: [{ fragment: 'local x = foo()', matches: [{ indices: [6, 7] }] }] }] });
    if (/awesome-x\/readme$/.test(p)) return r.fulfill({ headers: h, body: '# Awesome X\n\n## Contents\n- [Tools](#tools)\n\n## Tools\n- [Alpha](https://github.com/owner/alpha) - The first tool.\n- [Beta](https://example.com/beta) - Second.\n\n## Libs\n- [Gamma](https://github.com/owner/gamma) - A lib.\n' });
    if (/\/readme$/.test(p)) return r.fulfill({ headers: h, body: '# Title\nSome intro paragraph that is long enough to be a teaser for the card ok?\n\n[x](javascript:alert(1)) <img src=x onerror=1> [ok](https://a.com)\n\nWatch https://youtu.be/dQw4w9WgXcQ\n\n```lua\nprint(1)\n```\n- a\n  - b\n' });
    if (/community\/profile/.test(p)) return J({ health_percentage: 80, files: { readme: {}, contributing: null, code_of_conduct: {}, issue_template: null } });
    if (/releases$/.test(p)) return J([{ name: 'v1', tag_name: 'v1', published_at: '2024-01-01T00:00:00Z', body: '## notes', html_url: 'https://github.com/a/b/releases/v1', assets: [{ name: 'a.zip', size: 2000, download_count: 5, browser_download_url: 'https://github.com/a/b/a.zip' }] }]);
    if (/contributors$/.test(p)) return J([{ login: 'alice', contributions: 50 }, { login: 'bob', contributions: 10 }, { login: 'c', contributions: 3 }]);
    if (/languages$/.test(p)) return J({ Lua: 9000, C: 1000 });
    if (/stats\/commit_activity/.test(p)) return J(Array.from({ length: 52 }, (_, i) => ({ week: 1700000000 + i * 604800, total: i % 9, days: [1, 2, 0, 3, 1, 0, 1] })));
    if (/stargazers$/.test(p)) return J([{ starred_at: '2023-02-01T00:00:00Z' }, { starred_at: '2024-02-01T00:00:00Z' }]);
    if (/\/branches$/.test(p)) return J([{ name: 'main' }, { name: 'dev' }]);
    if (/\/contents\/src\/x\.lua$/.test(p)) return J({ name: 'x.lua', type: 'file', size: 30, html_url: 'https://github.com/a/b/blob/main/src/x.lua', content: b64('-- hi\nlocal x = "str" + 12\nreturn x\n') });
    if (/\/contents\/?/.test(p)) return J([{ name: 'src', type: 'dir', size: 0 }, { name: 'README.md', type: 'file', size: 120 }]);
    if (/\/commits$/.test(p)) return J([{ sha: 'a'.repeat(40), html_url: 'https://github.com/a/b/commit/aaa', commit: { message: 'fix: things\n\nbody', author: { name: 'Al', date: '2024-03-01T00:00:00Z' }, verification: { verified: true } }, author: owner('al') }]);
    if (/\/issues$/.test(p)) return J([{ number: 3, title: 'An issue', state: 'open', html_url: 'https://github.com/a/b/issues/3', user: { login: 'zed' }, created_at: '2024-01-01T00:00:00Z', comments: 1, labels: [{ name: 'good first issue', color: '7057ff' }] }]);
    if (/\/issues\/3\/comments/.test(p)) return J([{ user: { login: 'q' }, created_at: '2024-01-02T00:00:00Z', body: 'a comment' }]);
    if (/\/issues\/3$/.test(p)) return J({ body: 'issue body', comments: 1 });
    if (/\/pulls$/.test(p)) return J([{ number: 4, title: 'A PR', state: 'open', html_url: 'https://github.com/a/b/pull/4', user: { login: 'zed' }, created_at: '2024-01-01T00:00:00Z', labels: [] }]);
    if (/\/events\/public$/.test(p)) return J(Array.from({ length: 40 }, (_, i) => ({ type: i % 3 ? 'PushEvent' : 'PullRequestEvent', created_at: new Date(Date.now() - i * 864e5 * 1.4).toISOString() })));
    if (/^\/users\/[^/]+\/starred$/.test(p)) return J([repo('x/starred1', 1)]);
    if (/^\/users\/[^/]+\/repos$/.test(p)) return J([repo('alice/one', 1), repo('alice/two', 2)]);
    if (/^\/users\/[^/]+\/orgs$/.test(p)) return J([owner('acme')]);
    if (/^\/users\/[^/]+$/.test(p)) return J({ ...owner('alice'), name: 'Alice', bio: 'hi', public_repos: 2, followers: 10, following: 1, created_at: '2015-01-01T00:00:00Z', location: 'Berlin' });
    if (/^\/repos\/[^/]+\/[^/]+$/.test(p)) return J({ ...repo(p.slice(7)), parent: null });
    return r.fulfill({ status: 404, headers: h, json: { message: 'Not Found' } });
  });
  await ctx.route(/youtube|hn\.algolia|img\.shields|fonts/, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, json: { hits: [{ objectID: '1', title: 'HN story', points: 5, num_comments: 2, created_at: '2024-01-01T00:00:00Z' }] } }));
  const base = process.env.BASE || 'http://127.0.0.1:8765/';
  const step = async (name, fn) => { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, '-', process.env.FULL ? e.message.slice(0, 900) : e.message.split('\n')[0]); console.log('  errs so far:', JSON.stringify(errs.slice(-3))); } };
  await pg.goto(base);
  await step('home hero', async () => { await pg.waitForSelector('.toolgrid .tool'); if (await pg.locator('.tool').count() < 10) throw new Error('few tools'); await pg.waitForSelector('.featured-card .card.repo'); });
  await step('search repos', async () => { await pg.goto(base + '#/search?q=tui'); await pg.waitForSelector('.card.repo'); if (await pg.locator('.card.repo').count() < 6) throw new Error('few cards'); });
  await step('filters + pager', async () => { await pg.click('.filters .chip:text("100+")'); await pg.waitForSelector('.pager'); await pg.click('.pager .pg:text("2")'); await pg.waitForSelector('.card.repo'); });
  await step('users/issues/code modes', async () => { await pg.goto(base + '#/search?q=a&m=users'); await pg.waitForSelector('.card.user'); await pg.goto(base + '#/search?q=bug&m=issues'); await pg.waitForSelector('.card.issue'); });
  await step('code needs token msg', async () => { await pg.goto(base + '#/search?q=foo&m=code'); await pg.waitForSelector('.empty'); });
  await step('save + library', async () => { await pg.goto(base + '#/search?q=tui'); await pg.waitForSelector('.card.repo'); await pg.locator('.savebtn').first().click(); await pg.goto(base + '#/collections'); await pg.waitForSelector('.libcard'); });
  await step('library tag+note', async () => { await pg.fill('.tagin', 'neovim'); await pg.press('.tagin', 'Enter'); await pg.waitForSelector('.libcard .topic.on'); });
  await step('trending', async () => { await pg.goto(base + '#/trending'); await pg.waitForSelector('.grid.ranked .card'); });
  await step('repo overview', async () => { await pg.goto(base + '#/repo/a/b'); await pg.waitForSelector('.checks li'); await pg.waitForSelector('.readme .md'); await pg.waitForSelector('.video-play'); });
  await step('readme xss-safe', async () => { if (await pg.locator('.readme a[href^=javascript]').count() || await pg.locator('.readme img').count()) throw new Error('unsafe'); });
  for (const t of ['files', 'files/src/x.lua', 'issues', 'pulls', 'commits', 'releases', 'insights']) await step('repo tab ' + t, async () => { await pg.goto(base + '#/repo/a/b/' + t); await pg.waitForSelector('.tabbody > *:not(.skel)'); await pg.waitForTimeout(500); });
  await step('star history', async () => { await pg.click('text=Load star history'); await pg.waitForSelector('svg.chart .line', { timeout: 5000 }); });
  await step('badges modal', async () => { await pg.goto(base + '#/repo/a/b'); await pg.click('text=Badges'); await pg.waitForSelector('textarea.mono'); const v = await pg.inputValue('textarea.mono'); if (!v.includes('img.shields.io')) throw new Error(v); await pg.keyboard.press('Escape'); });
  await step('user page', async () => { await pg.goto(base + '#/user/alice'); await pg.waitForSelector('.tile'); await pg.waitForSelector('.card.repo'); });
  await step('compare', async () => { await pg.goto(base + '#/compare?r=a/b,c/d'); await pg.waitForSelector('table.cmp'); const t = await pg.textContent('table.cmp'); if (t.includes('NaN')) throw new Error('NaN'); });
  await step('hall of fame', async () => { await pg.goto(base + '#/fame'); await pg.waitForSelector('.champion h2'); await pg.waitForSelector('.famecard .fc-no1', { timeout: 8000 }); });
  await step('discover feed', async () => { await pg.goto(base + '#/discover?t=trending'); await pg.waitForSelector('.slide .stitle'); await pg.keyboard.press('j'); await pg.waitForTimeout(1500); await pg.waitForSelector('.slide:not(.intro).active'); });
  await step('discover save (s)', async () => { await pg.keyboard.press('s'); await pg.waitForSelector('.toast', { timeout: 3000 }); });
  await step('ask me quiz', async () => { await pg.goto(base + '#/discover?t=foryou'); await pg.waitForSelector('.slide.intro .btn.primary'); await pg.click('.slide.intro .btn.primary'); await pg.waitForSelector('.bigchip'); await pg.click('.bigchip >> nth=1'); for (let i = 0; i < 4; i++) { await pg.click('.askme .btn.primary'); await pg.waitForTimeout(120); } await pg.waitForSelector('.slide:not(.intro) .stitle', { timeout: 6000 }); });
  await step('alerts', async () => { await pg.goto(base + '#/alerts'); await pg.fill('.formgrid input', 'neovim'); await pg.click('text=Watch it'); await pg.waitForSelector('.watch'); });
  await step('palette', async () => { await pg.keyboard.press('Control+k'); await pg.waitForSelector('.cmd'); await pg.keyboard.type('trend'); await pg.keyboard.press('Enter'); await pg.waitForFunction(() => location.hash.includes('trending')); });
  await step('settings theme+token', async () => { await pg.goto(base + '#/settings'); await pg.click('.themecard:has-text("Dark") >> nth=0'); const t = await pg.getAttribute('html', 'data-theme'); if (t !== 'dark') throw new Error(t); await pg.fill('input[type=password]', 'ghp_abcdefghijklmnop1234'); await pg.click('text=Save >> nth=0'); });
  await step('shared link', async () => { await pg.goto(base + '#/shared?d=' + Buffer.from(JSON.stringify({ n: 'T', r: [['a/b', ['x']]] })).toString('base64url')); await pg.waitForSelector('.card'); });

  await step('analyze', async () => { await pg.goto(base + '#/analyze/alice'); await pg.waitForSelector('.heat i'); await pg.waitForSelector('.tile'); });
  await step('analyze compare', async () => { await pg.goto(base + '#/analyze/alice?vs=bob'); await pg.waitForSelector('table.cmp'); });
  await step('awesome hub + browse', async () => { await pg.goto(base + '#/awesome'); await pg.waitForSelector('.card.repo'); await pg.goto(base + '#/awesome/awesome/awesome-x'); await pg.waitForSelector('.aw-entry'); const n = await pg.locator('.aw-entry').count(); if (n < 2) throw new Error('entries ' + n); await pg.fill('input[aria-label="filter entries"]', 'gamma'); await pg.waitForTimeout(500); const m = await pg.locator('.aw-entry').count(); if (m !== 1) throw new Error('filter ' + m); });
  await step('reader deck', async () => { await pg.goto(base + '#/read?s=trending'); await pg.waitForSelector('.rcard.top'); await pg.waitForSelector('.rsum .sumh'); await pg.keyboard.press('ArrowDown'); await pg.waitForTimeout(500); const t = await pg.textContent('.rcard.top .badge'); if (!t.startsWith('2/')) throw new Error(t); });
  await step('reader queue', async () => { await pg.goto(base + '#/read?tab=queue'); await pg.waitForSelector('.row-item'); });
  await step('dashboard', async () => { await pg.goto(base + '#/dashboard'); await pg.fill('input[aria-label="your username"]', 'alice'); await pg.press('input[aria-label="your username"]', 'Enter'); await pg.waitForSelector('.tile'); await pg.click('text=Check releases'); await pg.waitForSelector('.feeditem'); });
  await step('readlater menu', async () => { await pg.goto(base + '#/search?q=tui'); await pg.waitForSelector('.card.repo'); await pg.locator('.card.repo .iconbtn[aria-label=collections]').first().click(); await pg.click('.pop .menu-i:has-text("Read later")'); });

  await step('no emoji or text symbols on any page', async () => {
    const routes = ['', '#/search?q=tui', '#/search?q=a&m=users', '#/trending', '#/repo/a/b', '#/repo/a/b/insights', '#/repo/a/b/issues', '#/user/alice', '#/fame', '#/discover?t=trending', '#/collections', '#/alerts', '#/compare?r=a/b,c/d', '#/quests', '#/quests?tab=trophies', '#/quests?tab=boards', '#/analyze/alice', '#/battle?a=a/b&b=c/d', '#/battle', '#/tiers', '#/awesome', '#/awesome/awesome/awesome-x', '#/read?s=trending', '#/read?tab=queue', '#/dashboard', '#/settings'];
    const bad = [];
    for (const r of routes) {
      await pg.goto(base + r); await pg.waitForTimeout(1300);
      const t = await pg.evaluate(() => document.body.innerText + ' ' + [...document.querySelectorAll('[title],[aria-label],[placeholder]')].map(e => (e.title || '') + (e.getAttribute('aria-label') || '') + (e.getAttribute('placeholder') || '')).join(' '));
      const m = t.match(/[\p{Extended_Pictographic}★☆⌥⌘⎘↗✓✔✕✗▶▾▴⚙♥♡⬇⬆●○◷⇄⑂]/u);
      if (m) bad.push(r + ' -> ' + m[0] + ' ...' + t.slice(Math.max(0, t.indexOf(m[0]) - 25), t.indexOf(m[0]) + 15).replace(/\n/g, ' '));
    }
    if (bad.length) throw new Error(bad.join(' || '));
  });

  await step('no emoji or symbols anywhere', async () => {
    const BAD = /[\p{Extended_Pictographic}\u00b7\u2026\u2014\u00d7\u2605\u2606\u2325\u2318\u2398\u2197\u2713\u2715\u2717\u25b6\u25be\u25b4\u2699\u2665\u2661\u2b07\u2b06\u2192\u2190\u2191\u2193\u25cf\u25cb\u25b2\uff0b]/u;
    const routes = ['#/', '#/search?q=tui', '#/search?q=bug&m=issues', '#/trending', '#/fame', '#/discover?t=trending', '#/repo/a/b', '#/repo/a/b/files', '#/repo/a/b/issues', '#/repo/a/b/commits', '#/repo/a/b/releases', '#/repo/a/b/insights', '#/user/alice', '#/collections', '#/alerts', '#/analyze/alice', '#/awesome', '#/awesome/awesome/awesome-x', '#/read?s=trending', '#/read?tab=queue', '#/dashboard', '#/settings', '#/compare?r=a/b,c/d'];
    const bad = [];
    for (const r of routes) {
      await pg.goto(base + r); await pg.waitForTimeout(900);
      const found = await pg.evaluate(src => { const re = new RegExp(src, 'u'); const out = []; const txt = document.body.innerText; const m = txt.match(re); if (m) out.push('text:' + m[0] + ' in ' + txt.slice(Math.max(0, m.index - 30), m.index + 20).replace(/\n/g, ' ')); for (const el of document.querySelectorAll('[title],[placeholder],[aria-label],[alt]')) for (const a of ['title', 'placeholder', 'aria-label', 'alt']) { const v = el.getAttribute(a); if (v && re.test(v)) out.push(a + ':' + v); } return out; }, BAD.source);
      if (found.length) bad.push(r + ' => ' + found.slice(0, 3).join(' | '));
    }
    if (bad.length) throw new Error(bad.join('\n'));
  });
  await step('sw + manifest', async () => { const m = await pg.evaluate(() => fetch('manifest.webmanifest').then(r => r.json())); if (!m.icons.length) throw new Error('no icons'); await pg.waitForTimeout(800); const sw = await pg.evaluate(() => navigator.serviceWorker.getRegistration().then(r => !!r)); if (!sw) throw new Error('no sw'); });
  await step('mobile layout', async () => { await pg.setViewportSize({ width: 390, height: 800 }); await pg.goto(base + '#/search?q=tui'); await pg.waitForSelector('.card.repo'); const w = await pg.evaluate(() => document.documentElement.scrollWidth); if (w > 400) throw new Error('overflow ' + w); });
  await pg.setViewportSize({ width: 1280, height: 900 });
  
  await pg.goto(base + '#/discover?t=trending'); await pg.waitForSelector('.slide .stitle'); await pg.keyboard.press('j'); await pg.waitForTimeout(1500); await pg.screenshot({ path: '/tmp/shot-feed.png' });
  await pg.goto(base + '#/repo/a/b'); await pg.waitForSelector('.checks li'); await pg.waitForTimeout(1500); await pg.screenshot({ path: '/tmp/shot-repo.png' });
  console.log('errors:', JSON.stringify([...new Set(errs)], null, 1));
  await br.close();
})();
