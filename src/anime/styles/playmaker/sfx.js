// PLAYMAKER sounds (request 11 §14: quick, clever, a little showy): a low ball skip under the legs, a sneaker cut,
// a clean glass knock for the oop, a teal-bright pluck at the catch, a short thump for the Push Off's plant. All
// synthesized here (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // Nutmeg: the lowered dribble, the bounce under the legs (a low skip and a whisk), the defender's stun (a short
  // dull knock), the cut (two squeaks), the catch
  defineSfx('playmaker.low', (s) => { s.osc('sine', 150, 110, 0.06, { gain: 0.16 }); return 0.07; });
  defineSfx('playmaker.bounce', (s) => { s.osc('sine', 190, 90, 0.08, { gain: 0.24 }); s.noise(0.05, { type: 'bandpass', f0: 3600, f1: 2200, q: 1.4, gain: 0.08, at: 0.02, attack: 0.004 }); return 0.1; });
  defineSfx('playmaker.stun', (s) => { s.osc('triangle', 520, 260, 0.12, { gain: 0.05 }); s.osc('sine', 130, 80, 0.08, { gain: 0.14 }); return 0.14; });
  defineSfx('playmaker.cut', (s) => { s.osc('square', 2300, 2600, 0.04, { gain: 0.026, lp: 5200 }); s.osc('square', 2000, 2400, 0.04, { gain: 0.022, lp: 5200, at: 0.07 }); return 0.12; });
  defineSfx('playmaker.catch', (s) => { s.osc('sine', 180, 110, 0.05, { gain: 0.2 }); s.noise(0.02, { type: 'lowpass', f0: 1200, gain: 0.12, attack: 0.0005 }); s.osc('triangle', 990, 1480, 0.06, { gain: 0.03, at: 0.02 }); return 0.09; });
  // Alley Oop: the wind (an air pull), the throw (a whoosh), the glass (a bright knock with a ring), the rise, the slam
  defineSfx('playmaker.wind', (s) => { s.sweep(500, 1100, 0.14, { gain: 0.05, q: 1.2 }); return 0.15; });
  defineSfx('playmaker.throw', (s) => { s.noise(0.18, { type: 'bandpass', f0: 1800, f1: 3800, q: 1.1, gain: 0.08, attack: 0.02 }); return 0.2; });
  defineSfx('playmaker.glass', (s) => { s.noise(0.03, { type: 'highpass', f0: 2600, gain: 0.18, attack: 0.0004 }); s.bell(1320, 0.3, { gain: 0.045, index: 1.4 }); s.osc('sine', 240, 160, 0.08, { gain: 0.12 }); return 0.32; });
  defineSfx('playmaker.rise', (s) => { s.sweep(700, 1700, 0.16, { gain: 0.05, q: 1.5 }); s.osc('sine', 110, 70, 0.08, { gain: 0.14 }); return 0.18; });
  defineSfx('playmaker.slam', (s) => { s.osc('sine', 90, 40, 0.35, { gain: 0.3 }); s.noise(0.06, { type: 'lowpass', f0: 1800, gain: 0.24, attack: 0.0005 }); s.bell(523, 0.3, { gain: 0.04, at: 0.03, index: 1.8 }); return 0.4; });
  // Push Off: the jab (a stamp), the plant (a short thump and a tight shock tone), the fade's flick, the make
  defineSfx('playmaker.jab', (s) => { s.osc('sine', 120, 70, 0.07, { gain: 0.2 }); s.osc('square', 2100, 2300, 0.035, { gain: 0.022, lp: 4800, at: 0.01 }); return 0.09; });
  defineSfx('playmaker.push', (s) => { s.osc('sine', 95, 45, 0.25, { gain: 0.3 }); s.noise(0.04, { type: 'lowpass', f0: 2000, gain: 0.22, attack: 0.0005 }); s.osc('sawtooth', 440, 660, 0.1, { gain: 0.025, lp: 2400, at: 0.02 }); return 0.3; });
  defineSfx('playmaker.flick', (s) => { s.noise(0.03, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.001 }); s.osc('triangle', 880, 1320, 0.07, { gain: 0.04 }); return 0.1; });
  defineSfx('playmaker.swish', (s) => { s.noise(0.2, { type: 'bandpass', f0: 5200, f1: 3200, q: 1.3, gain: 0.12, attack: 0.01 }); s.bell(784, 0.3, { gain: 0.03, at: 0.08, index: 0.6 }); return 0.32; });
  // the Zone: a short tight lift when the press starts
  defineSfx('playmaker.press', (s) => { s.sweep(900, 1900, 0.1, { gain: 0.04, q: 1.6 }); return 0.12; });
}
