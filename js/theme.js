import { settings, saveSettings } from './store.js';
import { startParticles, stopParticles } from './fx.js';

export const THEMES = {
  light:     { name: 'Light',           sw: ['#ffffff', '#0969da', '#1f883d'], dark: false },
  dark:      { name: 'Dark',            sw: ['#0d1117', '#4493f8', '#3fb950'], dark: true },
  dimmed:    { name: 'Dark Dimmed',     sw: ['#22272e', '#539bf5', '#57ab5a'], dark: true },
  solarized: { name: 'Solarized Light', sw: ['#fdf6e3', '#268bd2', '#859900'], dark: false },
  nord:      { name: 'Nord',            sw: ['#2e3440', '#88c0d0', '#a3be8c'], dark: true },
  dracula:   { name: 'Dracula',         sw: ['#282a36', '#bd93f9', '#50fa7b'], dark: true },
  gruvbox:   { name: 'Gruvbox',         sw: ['#282828', '#83a598', '#b8bb26'], dark: true },
};

export function applyTheme() {
  const r = document.documentElement;
  const t = THEMES[settings.theme] ? settings.theme : 'light';
  r.dataset.theme = t;
  r.dataset.motion = settings.motion ? 'on' : 'off';
  if (/^#[0-9a-f]{6}$/i.test(settings.accent)) { r.style.setProperty('--a1', settings.accent); r.style.setProperty('--link', settings.accent); }
  else { r.style.removeProperty('--a1'); r.style.removeProperty('--link'); }
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = THEMES[t].sw[0];
  if (settings.motion && settings.particles) startParticles(); else stopParticles();
}

export function firstRun() {
  if (localStorage.getItem('ghf2_settings') == null) {
    const patch = {};
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) patch.motion = false;
    if (matchMedia('(prefers-color-scheme: dark)').matches) patch.theme = 'dark';
    if (Object.keys(patch).length) saveSettings(patch);
  }
}
