// TATLIS sounds (request 11 §19: undead, cold, heavy): a breathy whoosh for the Phantom Step, a low hollow drone for
// Soul Walk, a choked grab for Soul Catch, a heartbeat thud for the Stare Down prompt and a dull fail for MISS, a wet
// brush stroke for Death Painting, a rising distorted howl for the Scream (noise and oscillators only - never a voice),
// a deep swallow for Deadly Distance. All synthesized here (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('tatlis.whoosh', (s) => { s.noise(0.22, { type: 'bandpass', f0: 900, f1: 300, q: 1.4, gain: 0.12, attack: 0.02 }); s.osc('sine', 220, 110, 0.2, { gain: 0.04 }); return 0.24; });
  defineSfx('tatlis.drone', (s) => { s.osc('sawtooth', 55, 50, 0.8, { gain: 0.05, lp: 300, attack: 0.1 }); s.osc('sine', 110, 104, 0.8, { gain: 0.05, attack: 0.1 }); return 0.8; });
  defineSfx('tatlis.grab', (s) => { s.noise(0.08, { type: 'lowpass', f0: 1200, gain: 0.18, attack: 0.002 }); s.osc('square', 150, 70, 0.14, { gain: 0.05 }); return 0.16; });
  defineSfx('tatlis.beat', (s) => { s.osc('sine', 62, 40, 0.18, { gain: 0.3 }); s.osc('sine', 58, 38, 0.16, { gain: 0.22, at: 0.22 }); return 0.4; });
  defineSfx('tatlis.hit', (s) => { s.bell(392, 0.35, { gain: 0.04, index: 2.4 }); s.osc('sine', 98, 49, 0.3, { gain: 0.18 }); return 0.36; });
  defineSfx('tatlis.fail', (s) => { s.osc('triangle', 220, 110, 0.35, { gain: 0.07 }); s.noise(0.25, { type: 'lowpass', f0: 500, gain: 0.05, attack: 0.01 }); return 0.36; });
  defineSfx('tatlis.brush', (s) => { s.noise(0.4, { type: 'bandpass', f0: 600, f1: 1800, q: 1.2, gain: 0.1, attack: 0.03 }); s.osc('sine', 140, 70, 0.4, { gain: 0.06 }); return 0.42; });
  defineSfx('tatlis.howl', (s) => { s.osc('sawtooth', 180, 420, 0.7, { gain: 0.05, lp: 1400, attack: 0.08 }); s.osc('sawtooth', 186, 430, 0.7, { gain: 0.04, lp: 1200, attack: 0.08 }); s.noise(0.7, { type: 'bandpass', f0: 800, f1: 1600, q: 1.5, gain: 0.06, attack: 0.1 }); return 0.75; });
  defineSfx('tatlis.swallow', (s) => { s.osc('sine', 90, 30, 0.6, { gain: 0.3 }); s.noise(0.3, { type: 'lowpass', f0: 400, gain: 0.1, attack: 0.01 }); return 0.62; });
  defineSfx('tatlis.rise', (s) => { s.osc('sawtooth', 41, 55, 1.4, { gain: 0.05, lp: 240, attack: 0.3 }); s.noise(1.2, { type: 'lowpass', f0: 300, gain: 0.06, attack: 0.4 }); return 1.4; });
  defineSfx('tatlis.erupt', (s) => { s.osc('sine', 70, 26, 0.7, { gain: 0.4 }); s.noise(0.35, { type: 'lowpass', f0: 700, gain: 0.2, attack: 0.002 }); return 0.72; });
}
