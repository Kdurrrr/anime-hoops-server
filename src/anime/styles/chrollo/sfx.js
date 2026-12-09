// CHROLLO sounds (request 11 §19: a supernatural administrator): a dry snap and a low swish for the Creator's Dribble,
// a thin tear for the Cut and a clap for the Cut Back, a muffled low hum for the Cloak, a short backward suck for the
// Snatchback, a held breath and a soft release for the Delayed Floater, a sharp catch for the Intercept, a falling
// drone for Time Erasure and a ticking stutter for the Time Skip, a hard reversal crack for the Counter, a page turn
// and a rising chord for Creator's Secret. All synthesized here (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('chrollo.snap', (s) => { s.noise(0.05, { type: 'highpass', f0: 2500, gain: 0.09, attack: 0.001 }); s.osc('sine', 180, 70, 0.14, { gain: 0.12 }); return 0.15; });
  defineSfx('chrollo.swish', (s) => { s.noise(0.22, { type: 'bandpass', f0: 1800, f1: 600, q: 1.4, gain: 0.08, attack: 0.01 }); return 0.23; });
  defineSfx('chrollo.stun', (s) => { s.bell(1760, 0.2, { gain: 0.03, index: 3 }); s.osc('square', 220, 160, 0.12, { gain: 0.03, lp: 1200 }); return 0.22; });
  defineSfx('chrollo.tear', (s) => { s.noise(0.18, { type: 'bandpass', f0: 3000, f1: 900, q: 2, gain: 0.07, attack: 0.005 }); s.osc('sawtooth', 90, 60, 0.18, { gain: 0.03, lp: 700 }); return 0.19; });
  defineSfx('chrollo.clap', (s) => { s.noise(0.04, { type: 'bandpass', f0: 1400, q: 1, gain: 0.18, attack: 0.001 }); s.noise(0.05, { type: 'bandpass', f0: 1100, q: 1, gain: 0.12, attack: 0.001, at: 0.03 }); return 0.1; });
  defineSfx('chrollo.hum', (s) => { s.osc('sawtooth', 55, 52, 0.6, { gain: 0.05, lp: 300, attack: 0.08 }); s.osc('sine', 110, 104, 0.6, { gain: 0.04, attack: 0.1 }); return 0.6; });
  defineSfx('chrollo.suck', (s) => { s.noise(0.16, { type: 'bandpass', f0: 600, f1: 2600, q: 1.5, gain: 0.08, attack: 0.08 }); s.osc('sine', 300, 140, 0.16, { gain: 0.05 }); return 0.17; });
  defineSfx('chrollo.hold', (s) => { s.osc('sine', 330, 336, 0.45, { gain: 0.03, attack: 0.1 }); return 0.45; });
  defineSfx('chrollo.release', (s) => { s.osc('triangle', 392, 523, 0.2, { gain: 0.05 }); s.noise(0.08, { type: 'highpass', f0: 3500, gain: 0.03 }); return 0.22; });
  defineSfx('chrollo.catch', (s) => { s.noise(0.04, { type: 'bandpass', f0: 2200, q: 2, gain: 0.12, attack: 0.001 }); s.osc('sine', 880, 440, 0.1, { gain: 0.05 }); return 0.12; });
  defineSfx('chrollo.erase', (s) => { s.osc('sawtooth', 220, 55, 1.0, { gain: 0.05, lp: 600, attack: 0.02 }); s.osc('sine', 440, 110, 1.0, { gain: 0.04 }); s.noise(0.6, { type: 'lowpass', f0: 500, gain: 0.04, attack: 0.1 }); return 1.0; });
  defineSfx('chrollo.tick', (s) => { s.noise(0.02, { type: 'highpass', f0: 4000, gain: 0.08, attack: 0.001 }); s.osc('square', 1200, 1200, 0.03, { gain: 0.02, lp: 4000 }); return 0.04; });
  defineSfx('chrollo.skip', (s) => { s.osc('sine', 1600, 200, 0.12, { gain: 0.06 }); s.noise(0.05, { type: 'highpass', f0: 3000, gain: 0.05, attack: 0.001 }); return 0.13; });
  defineSfx('chrollo.counter', (s) => { s.noise(0.06, { type: 'highpass', f0: 2000, gain: 0.14, attack: 0.001 }); s.osc('sine', 140, 50, 0.3, { gain: 0.2 }); s.bell(1318, 0.3, { gain: 0.03, index: 2.5 }); return 0.32; });
  defineSfx('chrollo.page', (s) => { s.noise(0.25, { type: 'bandpass', f0: 3500, f1: 1500, q: 0.8, gain: 0.05, attack: 0.03 }); return 0.26; });
  defineSfx('chrollo.chord', (s) => { s.osc('triangle', 220, 220, 0.8, { gain: 0.04, attack: 0.15 }); s.osc('triangle', 277, 277, 0.8, { gain: 0.03, attack: 0.2 }); s.osc('triangle', 330, 330, 0.8, { gain: 0.03, attack: 0.25 }); return 0.8; });
  defineSfx('chrollo.pulse', (s) => { s.osc('sine', 70, 35, 0.6, { gain: 0.3 }); s.noise(0.3, { type: 'lowpass', f0: 700, gain: 0.12, attack: 0.002 }); return 0.6; });
}
