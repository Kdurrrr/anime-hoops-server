// BASKETBALL UNC sounds (request 11 §16: personality from real movement and props): a dry wooden cane knock (two of
// them, the second heavier), a soft pass snap, a rattling wheel roll, an old engine's growl and horn, a cane swish. All
// synthesized here (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('basketballunc.knock', (s) => { s.osc('triangle', 420, 260, 0.05, { gain: 0.12 }); s.noise(0.03, { type: 'bandpass', f0: 1400, q: 3, gain: 0.12, attack: 0.0005 }); return 0.07; });
  defineSfx('basketballunc.slam', (s) => { s.osc('sine', 150, 60, 0.16, { gain: 0.24 }); s.osc('triangle', 360, 200, 0.06, { gain: 0.1 }); s.noise(0.06, { type: 'bandpass', f0: 900, q: 1.5, gain: 0.14, attack: 0.0005 }); return 0.2; });
  defineSfx('basketballunc.snap', (s) => { s.noise(0.03, { type: 'highpass', f0: 2600, gain: 0.08, attack: 0.001 }); s.osc('sine', 660, 880, 0.05, { gain: 0.04 }); return 0.07; });
  defineSfx('basketballunc.roll', (s) => { s.noise(0.5, { type: 'bandpass', f0: 380, f1: 240, q: 2.4, gain: 0.08, attack: 0.02 }); s.osc('square', 34, 26, 0.5, { gain: 0.012, lp: 400 }); return 0.5; });
  defineSfx('basketballunc.squeak', (s) => { s.osc('sine', 1900, 2300, 0.08, { gain: 0.02 }); return 0.09; });
  defineSfx('basketballunc.engine', (s) => { s.osc('sawtooth', 55, 90, 0.7, { gain: 0.05, lp: 700, attack: 0.05 }); s.noise(0.7, { type: 'lowpass', f0: 500, gain: 0.05, attack: 0.05 }); return 0.7; });
  defineSfx('basketballunc.horn', (s) => { s.osc('square', 392, 392, 0.22, { gain: 0.03, lp: 1800 }); s.osc('square', 494, 494, 0.22, { gain: 0.025, lp: 1800 }); return 0.24; });
  defineSfx('basketballunc.swish', (s) => { s.noise(0.12, { type: 'bandpass', f0: 2400, f1: 900, q: 1.4, gain: 0.12, attack: 0.005 }); return 0.14; });
  defineSfx('basketballunc.thud', (s) => { s.osc('sine', 90, 40, 0.3, { gain: 0.28 }); s.noise(0.05, { type: 'lowpass', f0: 900, gain: 0.12, attack: 0.001 }); return 0.32; });
  defineSfx('basketballunc.three', (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.26 }); s.bell(988, 0.4, { gain: 0.04, at: 0.02, index: 1.1 }); s.bell(1318, 0.4, { gain: 0.03, at: 0.1, index: 1 }); return 0.5; });
  defineSfx('basketballunc.on', (s) => { s.bell(587, 0.3, { gain: 0.035, index: 1.1 }); s.osc('triangle', 294, 294, 0.2, { gain: 0.03 }); return 0.32; });
}
