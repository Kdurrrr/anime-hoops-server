// CURSE KING sounds (request 11 §29: "sharp cutting sounds, dense slicing layers, dark domain atmosphere"): a thin
// high slice, a dense layered multi-cut, a heavy cleave, the shrine's low pad, the kneel's thud. All synthesized here
// (fx/sfx.js helpers): original sounds only; the loud ones are layered, never pushed in gain.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('curseking.slash', (s) => { s.noise(0.09, { type: 'highpass', f0: 4200, gain: 0.07, attack: 0.002 }); s.osc('sawtooth', 1800, 600, 0.08, { gain: 0.02, lp: 5000 }); return 0.1; });
  defineSfx('curseking.cut', (s) => { s.noise(0.06, { type: 'highpass', f0: 5000, gain: 0.08, attack: 0.001 }); s.noise(0.12, { type: 'bandpass', f0: 2600, f1: 900, q: 3, gain: 0.05, attack: 0.002 }); s.osc('sine', 180, 80, 0.12, { gain: 0.12 }); return 0.14; });
  defineSfx('curseking.step', (s) => { s.osc('sine', 240, 110, 0.06, { gain: 0.09 }); s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.04, attack: 0.002 }); return 0.07; });
  defineSfx('curseking.cleave', (s) => { s.osc('sine', 90, 32, 0.5, { gain: 0.32 }); s.noise(0.25, { type: 'lowpass', f0: 1200, gain: 0.16, attack: 0.002 }); s.noise(0.1, { type: 'highpass', f0: 4500, gain: 0.07, attack: 0.001 }); return 0.52; });
  defineSfx('curseking.shrine', (s) => { s.osc('sine', 48, 44, 1.2, { gain: 0.1, attack: 0.25 }); s.osc('sawtooth', 96, 90, 1.0, { gain: 0.02, lp: 500, attack: 0.3 }); s.noise(0.9, { type: 'bandpass', f0: 300, f1: 180, q: 2, gain: 0.03, attack: 0.3 }); return 1.2; });
  defineSfx('curseking.slam', (s) => { s.osc('sine', 72, 26, 0.8, { gain: 0.36 }); s.noise(0.35, { type: 'lowpass', f0: 900, gain: 0.2, attack: 0.002 }); s.noise(0.08, { type: 'highpass', f0: 4800, gain: 0.06, attack: 0.001 }); return 0.8; });
  defineSfx('curseking.kneel', (s) => { s.osc('sine', 110, 45, 0.35, { gain: 0.22 }); s.noise(0.15, { type: 'lowpass', f0: 700, gain: 0.1, attack: 0.002 }); return 0.36; });
}
