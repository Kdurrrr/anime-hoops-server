// SWITCHER sounds (request 11 §25: "a strong synchronized clap-like sound marks the actual exchange"): the clap (a hard
// two-layer transient), the dash's heavy footfall pulse, the friend's arrival hum. Original sounds only (fx/sfx.js).
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('switcher.clap', (s) => { s.noise(0.05, { type: 'bandpass', f0: 2200, q: 1.2, gain: 0.16, attack: 0.001 }); s.noise(0.09, { type: 'lowpass', f0: 1200, gain: 0.08, attack: 0.001 }); s.osc('sine', 300, 140, 0.06, { gain: 0.08 }); return 0.1; });
  defineSfx('switcher.dash', (s) => { s.osc('sine', 120, 50, 0.2, { gain: 0.22 }); s.noise(0.25, { type: 'bandpass', f0: 900, f1: 300, q: 1.5, gain: 0.06, attack: 0.01 }); return 0.26; });
  defineSfx('switcher.trip', (s) => { s.osc('sine', 160, 70, 0.12, { gain: 0.14 }); s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.05, attack: 0.001 }); return 0.13; });
  defineSfx('switcher.friend', (s) => { s.osc('sine', 220, 330, 0.5, { gain: 0.04, attack: 0.15 }); s.bell(880, 0.5, { gain: 0.02, index: 1.6 }); return 0.5; });
  defineSfx('switcher.slam', (s) => { s.osc('sine', 72, 26, 0.7, { gain: 0.34 }); s.noise(0.3, { type: 'lowpass', f0: 900, gain: 0.18, attack: 0.002 }); return 0.7; });
}
