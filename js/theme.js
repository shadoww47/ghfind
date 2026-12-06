import { settings, saveSettings } from './store.js';
import { startParticles, stopParticles } from './fx.js';
import { levelInfo } from './game.js';

// lvl = level needed to unlock
export const THEMES = {
  arcade:    { name: 'Arcade Night', sw: ['#ffd23f', '#ff3d9a', '#00e5ff'], dark: true, lvl: 1 },
  neon:      { name: 'Neon',         sw: ['#ff3d9a', '#7c4dff', '#00e5ff'], dark: true, lvl: 1 },
  sunny:     { name: 'Sunny Day',    sw: ['#ff9f1c', '#ffd23f', '#2ec4f1'], dark: false, lvl: 1 },
  daylight:  { name: 'Daylight',     sw: ['#2563eb', '#f59e0b', '#10b981'], dark: false, lvl: 1 },
  candy:     { name: 'Candy',        sw: ['#ff4fa3', '#8b5cf6', '#22d3ee'], dark: false, lvl: 2 },
  sunset:    { name: 'Sunset',       sw: ['#ff6b35', '#ffb703', '#ff3d7f'], dark: true, lvl: 3 },
  gameboy:   { name: 'Game Boy',     sw: ['#9bbc0f', '#8bac0f', '#306230'], dark: true, lvl: 4 },
  aurora:    { name: 'Aurora',       sw: ['#00f5a0', '#00d9f5', '#7c4dff'], dark: true, lvl: 5 },
  midnight:  { name: 'Midnight',     sw: ['#4f8bff', '#a855f7', '#22d3ee'], dark: true, lvl: 7 },
  synthwave: { name: 'Synthwave',    sw: ['#ff2e97', '#ffcc00', '#00f0ff'], dark: true, lvl: 9 },
  golden:    { name: 'Golden Hour',  sw: ['#ffd700', '#ff8c00', '#fff1a8'], dark: true, lvl: 12 },
};
export const unlocked = k => THEMES[k] && levelInfo().level >= THEMES[k].lvl;

export function applyTheme() {
  const r = document.documentElement;
  const t = unlocked(settings.theme) ? settings.theme : 'arcade';
  r.dataset.theme = t;
  r.dataset.motion = settings.motion ? 'on' : 'off';
  if (/^#[0-9a-f]{6}$/i.test(settings.accent)) r.style.setProperty('--a1', settings.accent); else r.style.removeProperty('--a1');
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = THEMES[t].dark ? '#120a2b' : '#fff7e0';
  if (settings.motion && settings.particles) startParticles(); else stopParticles();
}

export function firstRun() {
  // respect the OS "reduce motion" preference the first time
  if (localStorage.getItem('ghf2_settings') == null && matchMedia('(prefers-reduced-motion: reduce)').matches) saveSettings({ motion: false });
}
