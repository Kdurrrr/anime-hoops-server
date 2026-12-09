// FETCH sounds (request 11 §13: the animation itself provides the excitement): a shoe squeak and a low push for the
// dive, a body thud and a rubbery roll on the floor, a soft slap when the hands take the ball; two sneaker plants for
// the euro step and a light flick for the floater; a low, dry pressure for the Awakening. All synthesized here
// (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('fetch.load', (s) => { s.osc('square', 2400, 2700, 0.05, { gain: 0.025, lp: 5200 }); s.osc('sine', 120, 70, 0.08, { gain: 0.16 }); return 0.1; });
  defineSfx('fetch.push', (s) => { s.noise(0.22, { type: 'bandpass', f0: 380, f1: 1600, q: 0.9, gain: 0.12, attack: 0.02 }); s.osc('sine', 90, 55, 0.12, { gain: 0.2 }); return 0.24; });
  defineSfx('fetch.grab', (s) => { s.noise(0.04, { type: 'lowpass', f0: 1800, gain: 0.22, attack: 0.001 }); s.osc('sine', 210, 120, 0.06, { gain: 0.2 }); return 0.08; });
  defineSfx('fetch.thud', (s) => { s.osc('sine', 85, 40, 0.18, { gain: 0.3 }); s.noise(0.06, { type: 'lowpass', f0: 700, gain: 0.14, attack: 0.002 }); return 0.2; });
  defineSfx('fetch.roll', (s) => { s.noise(0.28, { type: 'bandpass', f0: 500, f1: 260, q: 1.2, gain: 0.07, attack: 0.03 }); return 0.3; });
  defineSfx('fetch.plant', (s) => { s.osc('square', 2100, 2500, 0.05, { gain: 0.03, lp: 5000 }); s.osc('sine', 130, 80, 0.05, { gain: 0.12 }); return 0.07; });
  defineSfx('fetch.flick', (s) => { s.sweep(900, 2400, 0.12, { gain: 0.05, q: 1.6 }); s.noise(0.03, { type: 'highpass', f0: 3500, gain: 0.04, attack: 0.002 }); return 0.14; });
  defineSfx('fetch.swish', (s) => { s.noise(0.2, { type: 'bandpass', f0: 3000, f1: 1500, q: 1.2, gain: 0.06, attack: 0.01 }); return 0.22; });
  defineSfx('fetch.lock', (s) => { s.sweep(2600, 1200, 0.08, { gain: 0.06, q: 2.2 }); s.osc('square', 1400, 1100, 0.04, { gain: 0.02, lp: 4000 }); return 0.1; });
  defineSfx('fetch.snatch', (s) => { s.noise(0.05, { type: 'lowpass', f0: 2600, gain: 0.26, attack: 0.001 }); s.osc('sine', 160, 70, 0.14, { gain: 0.26 }); s.noise(0.25, { type: 'highpass', f0: 3200, f1: 1800, gain: 0.04, attack: 0.005 }); return 0.28; });
  defineSfx('fetch.awaken', (s) => { s.osc('sine', 55, 38, 0.9, { gain: 0.24 }); s.noise(0.9, { type: 'lowpass', f0: 300, gain: 0.06, attack: 0.3 }); return 0.9; });
  defineSfx('fetch.title', (s) => { s.osc('sine', 73, 37, 0.5, { gain: 0.26 }); s.bell(659, 0.4, { gain: 0.03, at: 0.02, index: 1.1 }); return 0.5; });
}
