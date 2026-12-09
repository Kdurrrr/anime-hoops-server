// QUICK sounds (request 11 §12: sustained speed, air displacement - not Flash's electric snaps): a lean (shoes
// gripping), a rising air rush for the dash and a short whoosh per turn, a pressure puff for Boost, a tight swish and
// a rubber slap for the automatic dribble. All synthesized here (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('quick.grip', (s) => { s.osc('square', 2300, 2600, 0.04, { gain: 0.025, lp: 5000 }); s.osc('sine', 110, 70, 0.06, { gain: 0.14 }); return 0.08; });
  defineSfx('quick.rush', (s, o = {}) => { const d = o.dur ?? 0.8; s.noise(d, { type: 'bandpass', f0: 500, f1: 2600, q: 0.9, gain: 0.1, attack: 0.06 }); s.noise(d * 0.8, { type: 'highpass', f0: 3000, gain: 0.03, attack: 0.1 }); return d; });
  defineSfx('quick.turn', (s) => { s.sweep(1800, 700, 0.12, { gain: 0.05, q: 1.4 }); return 0.14; });
  defineSfx('quick.settle', (s) => { s.osc('square', 2000, 1700, 0.06, { gain: 0.025, lp: 4800 }); s.noise(0.08, { type: 'lowpass', f0: 900, gain: 0.06 }); return 0.1; });
  defineSfx('quick.boost', (s) => { s.sweep(300, 2200, 0.18, { gain: 0.1, q: 0.9 }); s.noise(0.06, { type: 'lowpass', f0: 1200, gain: 0.14, attack: 0.002 }); return 0.22; });
  defineSfx('quick.fade', (s) => { s.sweep(1600, 500, 0.3, { gain: 0.04, q: 1 }); return 0.32; });
  defineSfx('quick.speed', (s) => { s.sweep(200, 3000, 0.35, { gain: 0.12, q: 0.8 }); s.osc('sine', 80, 50, 0.3, { gain: 0.22 }); s.noise(0.4, { type: 'highpass', f0: 2500, gain: 0.04, attack: 0.05 }); return 0.45; });
  defineSfx('quick.evade', (s) => { s.noise(0.08, { type: 'bandpass', f0: 4200, f1: 1800, q: 1.6, gain: 0.12, attack: 0.002 }); s.osc('sine', 170, 90, 0.06, { gain: 0.2, at: 0.02 }); s.osc('square', 2400, 2800, 0.04, { gain: 0.025, lp: 5000, at: 0.01 }); return 0.12; });
  defineSfx('quick.zone', (s) => { s.sweep(700, 1600, 0.12, { gain: 0.04, q: 1.6 }); return 0.14; });
  // the Awakening: a low wind bed, the plant, the accelerating steps, the burst, the title
  defineSfx('quick.title', (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.26 }); s.bell(784, 0.4, { gain: 0.04, at: 0.02, index: 0.8 }); return 0.5; });
}
