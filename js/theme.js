import { settings, saveSettings } from './store.js';
import { startParticles, stopParticles } from './fx.js';

export const THEMES = {
  neon:     { name: 'Neon',     sw: ['#ff3d9a', '#7c4dff', '#00e5ff'], dark: true },
  sunset:   { name: 'Sunset',   sw: ['#ff6b35', '#ffb703', '#ff3d7f'], dark: true },
  aurora:   { name: 'Aurora',   sw: ['#00f5a0', '#00d9f5', '#7c4dff'], dark: true },
  midnight: { name: 'Midnight', sw: ['#4f8bff', '#a855f7', '#22d3ee'], dark: true },
  candy:    { name: 'Candy',    sw: ['#ff4fa3', '#8b5cf6', '#22d3ee'], dark: false },
  daylight: { name: 'Daylight', sw: ['#2563eb', '#f59e0b', '#10b981'], dark: false },
};

export function applyTheme() {
  const r = document.documentElement;
  const t = THEMES[settings.theme] ? settings.theme : 'neon';
  r.dataset.theme = t;
  r.dataset.motion = settings.motion ? 'on' : 'off';
  if (/^#[0-9a-f]{6}$/i.test(settings.accent)) r.style.setProperty('--a1', settings.accent); else r.style.removeProperty('--a1');
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = THEMES[t].dark ? '#0b0a1a' : '#fff7fb';
  if (settings.motion && settings.particles) startParticles(); else stopParticles();
}

export function firstRun() {
  // respect the OS "reduce motion" preference the first time
  if (localStorage.getItem('ghf2_settings') == null && matchMedia('(prefers-reduced-motion: reduce)').matches) saveSettings({ motion: false });
  if (localStorage.getItem('ghf2_settings') == null && matchMedia('(prefers-color-scheme: light)').matches) saveSettings({ theme: 'daylight' });
}
