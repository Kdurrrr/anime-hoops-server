// PERFECTION sounds (request 11 §18: controlled, clean, overwhelming): a crisp lime zip for the dashes, a tight
// compressed pop for the Perfect Shot, a glassy attraction hum for Instant Grab, an angular snap for the teleport, a
// hollow collapse for Ability Missed, a heavy boom for the slams, a low pulse for the control. All synthesized here
// (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('perfection.zip', (s) => { s.noise(0.14, { type: 'bandpass', f0: 1400, f1: 3200, q: 2, gain: 0.12, attack: 0.004 }); s.osc('triangle', 660, 990, 0.08, { gain: 0.06 }); return 0.16; });
  defineSfx('perfection.pop', (s) => { s.osc('sine', 180, 90, 0.12, { gain: 0.2 }); s.noise(0.04, { type: 'highpass', f0: 2600, gain: 0.14, attack: 0.0005 }); s.bell(1320, 0.25, { gain: 0.03, at: 0.02, index: 1.2 }); return 0.26; });
  defineSfx('perfection.hum', (s) => { s.osc('sine', 330, 660, 0.4, { gain: 0.07, attack: 0.04 }); s.osc('triangle', 495, 990, 0.4, { gain: 0.03, attack: 0.04 }); return 0.42; });
  defineSfx('perfection.snap', (s) => { s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.2, attack: 0.0004 }); s.osc('square', 880, 220, 0.07, { gain: 0.05 }); s.osc('sine', 120, 60, 0.14, { gain: 0.16 }); return 0.16; });
  defineSfx('perfection.collapse', (s) => { s.osc('sine', 440, 110, 0.3, { gain: 0.08 }); s.noise(0.2, { type: 'lowpass', f0: 900, f1: 200, gain: 0.06, attack: 0.01 }); return 0.32; });
  defineSfx('perfection.boom', (s) => { s.osc('sine', 78, 30, 0.55, { gain: 0.34 }); s.noise(0.22, { type: 'lowpass', f0: 700, gain: 0.2, attack: 0.002 }); s.bell(990, 0.3, { gain: 0.03, at: 0.03, index: 1.4 }); return 0.56; });
  defineSfx('perfection.pulse', (s) => { s.osc('sawtooth', 60, 60, 0.4, { gain: 0.05, lp: 420, attack: 0.05 }); s.osc('sine', 120, 240, 0.35, { gain: 0.06, attack: 0.05 }); return 0.42; });
  defineSfx('perfection.on', (s) => { s.bell(660, 0.3, { gain: 0.035, index: 1.3 }); s.bell(990, 0.3, { gain: 0.03, at: 0.06, index: 1.2 }); return 0.36; });
}
