// LUH sounds (request 13 s.20): heavy bass hits, a beat under the dash, a high equaliser sweep, an engine, a bell.
// All synthesized (fx/sfx.js helpers): original sounds only - no samples, no song.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('luh.kick', (s) => { s.osc('sine', 120, 42, 0.22, { gain: 0.6, attack: 0.002 }); s.noise(0.02, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.0005 }); return 0.24; });
  defineSfx('luh.bass', (s) => { s.osc('sine', 60, 38, 0.5, { gain: 0.55, attack: 0.004 }); s.osc('sawtooth', 55, 40, 0.4, { gain: 0.06, lp: 240 }); s.noise(0.25, { type: 'lowpass', f0: 300, gain: 0.08 }); return 0.52; });
  defineSfx('luh.dash', (s) => { s.osc('sine', 110, 46, 0.18, { gain: 0.45, attack: 0.002 }); s.sweep(400, 1800, 0.16, { gain: 0.07, q: 2, attack: 0.005 }); s.osc('sine', 100, 44, 0.16, { gain: 0.35, at: 0.24 }); return 0.42; });
  defineSfx('luh.hat', (s) => { s.noise(0.035, { type: 'highpass', f0: 6500, gain: 0.18, attack: 0.0005 }); return 0.05; });
  defineSfx('luh.eq', (s) => { s.sweep(300, 3200, 0.3, { gain: 0.08, q: 6 }); s.osc('square', 220, 440, 0.25, { gain: 0.03, lp: 1800 }); return 0.32; });
  defineSfx('luh.pull', (s) => { s.sweep(2600, 300, 0.45, { gain: 0.08, q: 5 }); s.osc('sine', 80, 60, 0.45, { gain: 0.25, attack: 0.03 }); return 0.48; });
  defineSfx('luh.catch', (s) => { s.osc('sine', 140, 50, 0.2, { gain: 0.45, attack: 0.002 }); s.noise(0.03, { type: 'bandpass', f0: 1500, q: 2, gain: 0.25 }); return 0.22; });
  defineSfx('luh.engine', (s) => { s.osc('sawtooth', 48, 70, 0.9, { gain: 0.08, lp: 420, attack: 0.05 }); s.osc('square', 24, 34, 0.9, { gain: 0.05, lp: 200 }); s.noise(0.8, { type: 'bandpass', f0: 180, q: 1.5, gain: 0.05 }); return 0.95; });
  defineSfx('luh.brake', (s) => { s.noise(0.25, { type: 'bandpass', f0: 2400, f1: 1600, q: 6, gain: 0.08 }); s.osc('sine', 90, 50, 0.2, { gain: 0.3 }); return 0.28; });
  defineSfx('luh.dome', (s) => { s.osc('sine', 52, 34, 1.0, { gain: 0.6, attack: 0.01 }); s.noise(0.7, { type: 'lowpass', f0: 500, f1: 150, gain: 0.12 }); s.sweep(1800, 400, 0.4, { gain: 0.05, q: 3 }); return 1.0; });
  defineSfx('luh.tick', (s) => { s.osc('sine', 90, 50, 0.16, { gain: 0.4, attack: 0.002 }); s.noise(0.02, { type: 'highpass', f0: 4500, gain: 0.1 }); return 0.18; });
  defineSfx('luh.rip', (s) => { s.noise(0.06, { type: 'highpass', f0: 1800, gain: 0.4, attack: 0.0005 }); s.osc('sine', 70, 34, 0.6, { gain: 0.6 }); s.sweep(2400, 400, 0.3, { gain: 0.06, q: 3 }); return 0.62; });
  defineSfx('luh.bell', (s) => { s.bell(392, 1.6, { gain: 0.09, index: 2.4, ratio: 2.76 }); s.bell(196, 1.8, { gain: 0.06, index: 1.4, ratio: 1.41 }); s.osc('sine', 60, 40, 0.5, { gain: 0.4, attack: 0.003 }); return 1.8; });
  defineSfx('luh.slam', (s) => { s.noise(0.05, { type: 'highpass', f0: 2000, gain: 0.4, attack: 0.0005 }); s.osc('sine', 90, 32, 0.6, { gain: 0.7 }); s.noise(0.4, { type: 'lowpass', f0: 600, gain: 0.15 }); return 0.62; });
  defineSfx('luh.score', (s) => { s.osc('sine', 82, 41, 0.4, { gain: 0.45 }); s.bell(784, 0.5, { gain: 0.035, index: 1.6, ratio: 2, at: 0.05 }); return 0.55; });
  defineSfx('luh.zone', (s) => { s.sweep(200, 2400, 0.5, { gain: 0.06, q: 4 }); s.bell(988, 0.6, { gain: 0.03, index: 1.2, ratio: 1.5, at: 0.2 }); return 0.8; });
  defineSfx('luh.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
