import { h, clear, toast, download, copy } from './util.js';
import { settings, saveSettings, token, library, importLibrary, store, history, DEFAULTS } from './store.js';
import { THEMES, applyTheme, unlocked } from './theme.js';
import { setMusic } from './music.js';
import { levelInfo } from './game.js';
import { rate, clearCache } from './api.js';
import { confirmBox, field, chips } from './ui.js';
import { getProfile, clearProfile, openAskMe } from './askme.js';
import { toJSON } from './exporter.js';

const RISKY = /^(repo|user|gist|security_events|delete_repo|workflow|notifications|admin:.*|write:.*|delete.*|manage_.*)$/;

async function checkToken(out) {
  const t = token.get();
  clear(out);
  if (!t) { out.append(h('p.dim', 'No token set. You are using the anonymous limits (60 core and 10 search requests per hour/minute).')); return; }
  out.append(h('p.dim', 'checking…'));
  try {
    const res = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json' } });
    clear(out);
    if (res.status === 401) { out.append(h('p.errtxt', '✗ GitHub rejected this token.')); return; }
    const sc = res.headers.get('x-oauth-scopes');
    const lim = res.headers.get('x-ratelimit-limit');
    if (sc == null) out.append(h('p', '✓ No scope header: a fine-grained token, which is safe here.'));
    else if (!sc.trim()) out.append(h('p.okk', '✓ Zero scopes. This is the ideal token for ghfind.'));
    else sc.split(/,\s*/).forEach(s => out.append(h('p', { class: RISKY.test(s) ? 'errtxt' : 'okk' }, (RISKY.test(s) ? '✗ ' : '✓ ') + s + (RISKY.test(s) ? '  not needed, please revoke' : ''))));
    if (lim) out.append(h('p.dim', `Core limit: ${res.headers.get('x-ratelimit-remaining')}/${lim} left.`));
  } catch { clear(out).append(h('p.errtxt', 'Could not reach GitHub.')); }
}

export function settingsView(root) {
  const view = h('div.view.settings');
  root.append(view);
  const draw = () => {
    clear(view);
    const tokIn = h('input.txt', { type: 'password', placeholder: 'ghp_… or github_pat_…', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'token' });
    const rem = h('input', { type: 'checkbox', checked: token.remembered() });
    const out = h('div.tokout');
    const acc = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(settings.accent) ? settings.accent : '#ff3d9a', 'aria-label': 'accent color' });
    acc.addEventListener('input', () => { saveSettings({ accent: acc.value }); applyTheme(); });
    const fileIn = h('input', { type: 'file', accept: 'application/json', hidden: true });
    fileIn.addEventListener('change', async () => {
      try { const n = importLibrary(JSON.parse(await fileIn.files[0].text())); toast(`imported ${n} repos`, 'ok'); } catch (e) { toast('could not import: ' + e.message, 'err'); }
    });
    const prof = getProfile();

    view.append(h('header.pagehead', h('h1', h('span.grad', 'Settings'))),
      h('section.panel', h('h3', '🎨 Appearance'),
        h('p.dim', `Level ${levelInfo().level}. Earn XP to unlock more themes.`),
        h('div.themes', Object.entries(THEMES).map(([k, t]) => h('button.themecard', { class: (settings.theme === k ? 'on ' : '') + (unlocked(k) ? '' : 'locked'), 'aria-disabled': !unlocked(k), title: unlocked(k) ? t.name : `Unlocks at level ${t.lvl}`, onclick: () => { if (!unlocked(k)) return toast(`🔒 Reach level ${t.lvl} to unlock ${t.name}`); saveSettings({ theme: k, accent: '' }); applyTheme(); draw(); } },
          h('div.sw', t.sw.map(c => h('i', { style: { background: c } }))), unlocked(k) ? t.name : `🔒 LV ${t.lvl}`))),
        h('div.row.wrap', field('Accent color', h('div.row', acc, h('button.btn.sm', { onclick: () => { saveSettings({ accent: '' }); applyTheme(); draw(); } }, 'Reset'))),
          field('Results per page', chips([['12', '12'], ['24', '24'], ['48', '48']], String(settings.perPage), v => { saveSettings({ perPage: +v }); draw(); })),
          field('Layout', chips([['grid', 'Grid'], ['list', 'List']], settings.view, v => { saveSettings({ view: v }); draw(); }))),
        h('label.check', h('input', { type: 'checkbox', checked: settings.motion, onchange: e => { saveSettings({ motion: e.target.checked }); applyTheme(); } }), ' Animations'),
        h('label.check', h('input', { type: 'checkbox', checked: settings.sound, onchange: e => saveSettings({ sound: e.target.checked }) }), ' Sound effects'),
        h('label.check', h('input', { type: 'checkbox', checked: settings.music, onchange: e => { saveSettings({ music: e.target.checked }); setMusic(e.target.checked); } }), ' Chiptune music'),
        h('label.check', h('input', { type: 'checkbox', checked: settings.mascot, onchange: e => { saveSettings({ mascot: e.target.checked }); toast('mascot ' + (e.target.checked ? 'on' : 'off') + ' after reload'); } }), ' Byte the mascot'),
        h('label.check', h('input', { type: 'checkbox', checked: settings.particles, onchange: e => { saveSettings({ particles: e.target.checked }); applyTheme(); } }), ' Floating particles background')),
      h('section.panel', h('h3', '🔑 GitHub token'),
        h('p.dim', 'Optional. A classic token with zero scopes raises the search limit from 10 to 30 requests per minute and unlocks code search. It is only ever sent to api.github.com.'),
        h('div.row.wrap', tokIn, h('button.btn.primary', { onclick: () => {
          const v = tokIn.value.trim();
          if (v && !token.valid(v)) return toast('that does not look like a token', 'err');
          token.set(v, rem.checked); clearCache(); toast(v ? 'token saved' : 'token removed', 'ok'); draw();
        } }, 'Save'), h('button.btn', { onclick: () => { token.set(''); clearCache(); toast('token removed'); draw(); } }, 'Remove'), h('button.btn', { onclick: () => checkToken(out) }, 'Check scopes')),
        h('label.check', rem, ' Remember on this device (stored in localStorage; otherwise it is forgotten when the tab closes)'),
        h('p.dim', token.get() ? '✓ A token is active.' : 'No token set.'), out,
        h('p.dim', rate.core ? `Core: ${rate.core.remaining}/${rate.core.limit}` + (rate.search ? ` · Search: ${rate.search.remaining}/${rate.search.limit}` : '') : '')),
      h('section.panel', h('h3', '✨ Taste profile'),
        h('p.dim', prof ? `Interests: ${(prof.interests || []).join(', ') || 'any'} · languages: ${(prof.langs || []).join(', ') || 'any'}` : 'Not set yet. The quiz tunes the For-you feed.'),
        h('div.row', h('button.btn.primary', { onclick: () => openAskMe(draw) }, prof ? 'Retake the quiz' : 'Ask me ✨'), prof && h('button.btn', { onclick: () => { clearProfile(); toast('profile cleared'); draw(); } }, 'Clear'))),
      h('section.panel', h('h3', '💾 Your data'),
        h('p.dim', `Everything lives in this browser: ${Object.keys(library.items).length} saved repos, ${history.list().length} recent searches. Nothing is uploaded.`),
        h('div.row.wrap', h('button.btn', { onclick: () => download('ghfind-library.json', toJSON(Object.values(library.items), { collections: library.collections }), 'application/json') }, '⬇ Backup (JSON)'),
          h('button.btn', { onclick: () => fileIn.click() }, '⬆ Import backup'), fileIn,
          h('button.btn', { onclick: () => { history.clear(); toast('history cleared'); draw(); } }, 'Clear history'),
          h('button.btn.danger', { onclick: async () => { if (await confirmBox('Erase ALL ghfind data in this browser (library, watches, settings, token)?', 'Erase everything')) { localStorage.clear(); sessionStorage.clear(); location.hash = ''; location.reload(); } } }, '🗑 Erase everything'))),
      h('section.panel', h('h3', '📲 Install'),
        h('p.dim', 'ghfind works offline as an installed app: the interface loads without a network, and your library stays available.'),
        window.__installPrompt ? h('button.btn.primary', { onclick: async () => { window.__installPrompt.prompt(); await window.__installPrompt.userChoice; window.__installPrompt = null; draw(); } }, 'Install ghfind') : h('p.dim', 'Use your browser’s “Install” or “Add to Home Screen” menu item when it is offered.')),
      h('section.panel', h('h3', 'About'), h('p.dim', 'ghfind · open source · no tracking, no analytics, no accounts, no third-party scripts or fonts. The only servers it talks to are api.github.com, plus hn.algolia.com, youtube-nocookie.com and img.shields.io when you explicitly press a button that needs them.')));
  };
  draw();
}
