// tiny chiptune loop on WebAudio. Off by default, toggled in Settings.
import { settings } from './store.js';
let ac, timer, step = 0, gain;
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];          // minor pentatonic
const BASS = [0, 0, 5, 3];
const hz = n => 110 * Math.pow(2, n / 12);

function tick() {
  if (!ac) return;
  const t = ac.currentTime, bar = Math.floor(step / 8) % 4;
  const notes = [SCALE[(step * 3 + bar) % 8], SCALE[(step * 5 + 2) % 8]];
  const voice = (f, type, d, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(gain); o.start(t); o.stop(t + d); };
  voice(hz(notes[0] + 12), 'square', .16, .035);
  if (step % 2 === 0) voice(hz(BASS[bar] - 12), 'triangle', .3, .08);
  if (step % 4 === 2) voice(hz(notes[1] + 24), 'square', .08, .02);
  step++;
}
export function setMusic(on) {
  clearInterval(timer); timer = 0;
  if (!on) { if (gain) gain.gain.value = 0; return; }
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    gain = gain || ac.createGain(); gain.gain.value = .7; gain.connect(ac.destination);
    timer = setInterval(tick, 190);
  } catch { /* audio blocked */ }
}
export const initMusic = () => { if (settings.music) addEventListener('pointerdown', () => setMusic(true), { once: true }); };
