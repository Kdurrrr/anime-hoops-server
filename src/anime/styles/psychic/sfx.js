// PSYCHIC sounds (request 11 §29: "telekinetic harmonics, spatial movement, supernatural pressure"): a soft rising
// harmonic for the Ordinary Shot's lift and a glassy release, a pinched pop for the Teleport (in, then out), a bell
// pair for the Teleport Pass (sender, receiver), a detuned wobble for Confusion, a pressure whoosh and thumps for the
// Blitz, a bright zip for the Self Pass, a deep pulling drone and a heavy release for True Power. All synthesized here
// (fx/sfx.js helpers): original sounds only; the loud ones are layered, never pushed in gain.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('psychic.lift', (s) => { s.osc('sine', 440, 880, 0.5, { gain: 0.05, attack: 0.1 }); s.osc('sine', 660, 1320, 0.5, { gain: 0.03, attack: 0.15 }); s.noise(0.4, { type: 'bandpass', f0: 2000, f1: 4000, q: 2, gain: 0.02, attack: 0.1 }); return 0.5; });
  defineSfx('psychic.release', (s) => { s.bell(1046, 0.5, { gain: 0.04, index: 1.6 }); s.osc('sine', 523, 784, 0.3, { gain: 0.05 }); return 0.5; });
  defineSfx('psychic.blinkIn', (s) => { s.osc('sine', 1400, 300, 0.08, { gain: 0.08 }); s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.05, attack: 0.002 }); return 0.09; });
  defineSfx('psychic.blinkOut', (s) => { s.osc('sine', 300, 1600, 0.1, { gain: 0.07 }); s.bell(1568, 0.25, { gain: 0.025, index: 2 }); return 0.26; });
  defineSfx('psychic.pass', (s) => { s.bell(880, 0.3, { gain: 0.04, index: 1.4 }); s.bell(1318, 0.3, { gain: 0.03, index: 1.4, at: 0.06 }); return 0.38; });
  defineSfx('psychic.wobble', (s) => { s.osc('triangle', 520, 380, 0.5, { gain: 0.04 }); s.osc('triangle', 532, 372, 0.5, { gain: 0.04 }); s.osc('sine', 260, 200, 0.5, { gain: 0.03 }); return 0.5; });
  defineSfx('psychic.whoosh', (s) => { s.noise(0.45, { type: 'bandpass', f0: 500, f1: 1800, q: 1.2, gain: 0.12, attack: 0.03 }); s.osc('sawtooth', 110, 220, 0.45, { gain: 0.03, lp: 900 }); return 0.46; });
  defineSfx('psychic.thump', (s) => { s.osc('sine', 120, 50, 0.22, { gain: 0.25 }); s.noise(0.1, { type: 'lowpass', f0: 900, gain: 0.1, attack: 0.002 }); return 0.24; });
  defineSfx('psychic.zip', (s) => { s.osc('square', 600, 2200, 0.16, { gain: 0.03, lp: 3000 }); s.noise(0.14, { type: 'bandpass', f0: 2500, q: 2, gain: 0.04, attack: 0.01 }); return 0.18; });
  defineSfx('psychic.pull', (s) => { s.osc('sawtooth', 55, 110, 0.9, { gain: 0.05, lp: 500, attack: 0.1 }); s.osc('sine', 220, 440, 0.9, { gain: 0.03, attack: 0.2 }); return 0.9; });
  defineSfx('psychic.slam', (s) => { s.osc('sine', 80, 28, 0.7, { gain: 0.38 }); s.noise(0.35, { type: 'lowpass', f0: 800, gain: 0.2, attack: 0.002 }); s.bell(660, 0.5, { gain: 0.03, index: 2.5 }); return 0.72; });
  defineSfx('psychic.limiter', (s) => { s.bell(2093, 0.25, { gain: 0.04, index: 3 }); s.noise(0.2, { type: 'highpass', f0: 4000, gain: 0.06, attack: 0.002 }); return 0.26; });
}
