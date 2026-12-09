// SILVER sounds (request 11 §17: heavy, physical): a deep take-off thump, a sharp swat crack, a heavy shove thud, a
// low rumble for the charge, a pressure whoosh for the dashes, a crater boom for the slams. All synthesized here
// (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('silver.launch', (s) => { s.osc('sine', 110, 45, 0.28, { gain: 0.3 }); s.noise(0.12, { type: 'lowpass', f0: 700, gain: 0.14, attack: 0.002 }); return 0.3; });
  defineSfx('silver.swat', (s) => { s.noise(0.05, { type: 'highpass', f0: 2400, gain: 0.22, attack: 0.0004 }); s.osc('triangle', 520, 180, 0.09, { gain: 0.12 }); s.osc('sine', 90, 50, 0.2, { gain: 0.2 }); return 0.22; });
  defineSfx('silver.whoosh', (s) => { s.noise(0.3, { type: 'bandpass', f0: 600, f1: 1800, q: 1.2, gain: 0.12, attack: 0.02 }); return 0.32; });
  defineSfx('silver.shove', (s) => { s.osc('sine', 130, 55, 0.18, { gain: 0.28 }); s.noise(0.05, { type: 'bandpass', f0: 900, q: 1.5, gain: 0.16, attack: 0.0005 }); return 0.2; });
  defineSfx('silver.grip', (s) => { s.osc('sawtooth', 70, 60, 0.25, { gain: 0.05, lp: 500 }); s.noise(0.08, { type: 'lowpass', f0: 600, gain: 0.08, attack: 0.005 }); return 0.26; });
  defineSfx('silver.rumble', (s) => { s.osc('sawtooth', 42, 60, 0.5, { gain: 0.07, lp: 300, attack: 0.1 }); s.noise(0.5, { type: 'lowpass', f0: 300, gain: 0.08, attack: 0.1 }); return 0.5; });
  defineSfx('silver.boom', (s) => { s.osc('sine', 70, 28, 0.6, { gain: 0.36 }); s.noise(0.25, { type: 'lowpass', f0: 500, gain: 0.2, attack: 0.002 }); s.osc('triangle', 220, 90, 0.12, { gain: 0.08 }); return 0.62; });
  defineSfx('silver.three', (s) => { s.osc('sine', 82, 41, 0.45, { gain: 0.26 }); s.bell(880, 0.4, { gain: 0.035, at: 0.02, index: 1.3 }); s.bell(1318, 0.4, { gain: 0.03, at: 0.1, index: 1.2 }); return 0.5; });
  defineSfx('silver.on', (s) => { s.osc('sawtooth', 55, 55, 0.35, { gain: 0.04, lp: 400 }); s.bell(440, 0.3, { gain: 0.03, index: 1.4 }); return 0.36; });
}
