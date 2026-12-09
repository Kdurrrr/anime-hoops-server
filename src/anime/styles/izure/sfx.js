// IZURE sounds (request 11 §15: extremely fast, crackling, hard to follow): a dry electric zip for the burst, short
// blink ticks for each displacement, a crack for Instinct III, a buzzing bolt for Fast Step. All synthesized here
// (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('izure.zip', (s) => { s.sweep(1800, 5200, 0.08, { gain: 0.06, q: 2.2 }); s.noise(0.03, { type: 'highpass', f0: 4200, gain: 0.08, attack: 0.001 }); return 0.1; });
  defineSfx('izure.blink', (s) => { s.osc('square', 2600, 3400, 0.03, { gain: 0.02, lp: 6000 }); s.noise(0.02, { type: 'bandpass', f0: 5200, q: 2, gain: 0.06, attack: 0.0005 }); return 0.05; });
  defineSfx('izure.crack', (s) => { s.noise(0.06, { type: 'highpass', f0: 2400, gain: 0.2, attack: 0.0004 }); s.osc('sawtooth', 880, 220, 0.18, { gain: 0.03, lp: 3000 }); s.osc('sine', 110, 60, 0.15, { gain: 0.16 }); return 0.22; });
  defineSfx('izure.ready', (s) => { s.bell(1175, 0.3, { gain: 0.04, index: 1.4 }); s.bell(1568, 0.3, { gain: 0.03, at: 0.06, index: 1.2 }); s.sweep(1200, 3800, 0.2, { gain: 0.03, q: 2 }); return 0.4; });
  defineSfx('izure.bolt', (s) => { s.noise(0.2, { type: 'bandpass', f0: 3000, f1: 6000, q: 1.6, gain: 0.08, attack: 0.005 }); s.osc('sawtooth', 160, 120, 0.18, { gain: 0.025, lp: 1800 }); return 0.22; });
  defineSfx('izure.hit', (s) => { s.osc('sine', 140, 70, 0.1, { gain: 0.2 }); s.noise(0.03, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.0005 }); return 0.12; });
  defineSfx('izure.on', (s) => { s.sweep(900, 2400, 0.12, { gain: 0.04, q: 1.8 }); s.osc('triangle', 1320, 1760, 0.08, { gain: 0.02, at: 0.04 }); return 0.14; });
  defineSfx('izure.flick', (s) => { s.noise(0.025, { type: 'highpass', f0: 3600, gain: 0.12, attack: 0.001 }); s.osc('triangle', 988, 1480, 0.06, { gain: 0.04 }); return 0.08; });
  defineSfx('izure.swish', (s) => { s.noise(0.18, { type: 'bandpass', f0: 5600, f1: 3400, q: 1.3, gain: 0.12, attack: 0.01 }); return 0.2; });
  defineSfx('izure.three', (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.28 }); s.bell(1175, 0.4, { gain: 0.04, at: 0.02, index: 1.2 }); s.noise(0.05, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.0005 }); return 0.5; });
}
