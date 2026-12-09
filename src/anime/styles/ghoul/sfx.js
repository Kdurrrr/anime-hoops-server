// GHOUL sounds (request 13 s.21): wet-free, tense whip cracks, a low organic hum, a sharp grab, heavy stamps. All
// synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('ghoul.lash', (s) => { s.noise(0.05, { type: 'highpass', f0: 2200, gain: 0.35, attack: 0.0005 }); s.sweep(2600, 500, 0.12, { gain: 0.07, q: 3 }); s.osc('sawtooth', 90, 60, 0.15, { gain: 0.05, lp: 500 }); return 0.16; });
  defineSfx('ghoul.dash', (s) => { s.sweep(300, 1300, 0.2, { gain: 0.1, q: 1.4, attack: 0.01 }); s.osc('sawtooth', 70, 50, 0.2, { gain: 0.05, lp: 400 }); return 0.22; });
  defineSfx('ghoul.grab', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1100, q: 2.5, gain: 0.5, attack: 0.0005 }); s.osc('sine', 120, 55, 0.2, { gain: 0.35 }); return 0.22; });
  defineSfx('ghoul.stun', (s) => { s.noise(0.04, { type: 'lowpass', f0: 800, gain: 0.4, attack: 0.001 }); s.osc('sine', 100, 40, 0.25, { gain: 0.45 }); return 0.28; });
  defineSfx('ghoul.hum', (s) => { s.osc('sawtooth', 55, 52, 0.9, { gain: 0.05, lp: 300, attack: 0.2 }); s.osc('sine', 110, 104, 0.9, { gain: 0.05, attack: 0.25 }); return 0.95; });
  defineSfx('ghoul.launch', (s) => { s.sweep(500, 2600, 0.3, { gain: 0.09, q: 2 }); s.noise(0.03, { type: 'bandpass', f0: 1600, q: 2, gain: 0.25 }); return 0.32; });
  defineSfx('ghoul.score', (s) => { s.osc('sawtooth', 110, 104, 0.6, { gain: 0.05, lp: 900, attack: 0.02 }); s.bell(660, 0.5, { gain: 0.045, index: 1.6, ratio: 1.41, at: 0.05 }); return 0.65; });
  defineSfx('ghoul.feed', (s) => { s.bell(440, 0.3, { gain: 0.04, index: 2, ratio: 1.41 }); s.sweep(900, 300, 0.25, { gain: 0.05, q: 2 }); return 0.32; });
  defineSfx('ghoul.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
