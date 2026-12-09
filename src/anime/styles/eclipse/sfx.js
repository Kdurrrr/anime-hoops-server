// ECLIPSE sounds (request 12 §21, §32 "sharp energy slashes, quiet anticipation and clone transitions"): thin, clean,
// cold - a drawn edge, a short air cut, a low hum, a glassy seam for the clones. All synthesized here (fx/sfx.js
// helpers): original sounds only, never a voice. fx.js plays them only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the edge: a thin high slash, a heavier one (the vault), the quiet before it
  defineSfx('eclipse.slash', (s) => { s.noise(0.05, { type: 'highpass', f0: 5200, gain: 0.16, attack: 0.0005 }); s.sweep(4200, 1600, 0.08, { gain: 0.05, q: 6 }); return 0.09; });
  defineSfx('eclipse.cut', (s) => { s.noise(0.07, { type: 'bandpass', f0: 3000, q: 2, gain: 0.2, attack: 0.0005 }); s.sweep(2600, 600, 0.12, { gain: 0.07, q: 4 }); s.osc('sine', 880, 440, 0.12, { gain: 0.03 }); return 0.14; });
  defineSfx('eclipse.hum', (s) => { s.osc('sine', 98, 98, 0.5, { gain: 0.05, attack: 0.15 }); s.osc('sine', 147, 147, 0.5, { gain: 0.03, attack: 0.2 }); return 0.52; });
  // the dribble legs and a dash: short air cuts
  defineSfx('eclipse.leg', (s) => { s.noise(0.04, { type: 'bandpass', f0: 1800, q: 2, gain: 0.1, attack: 0.001 }); s.osc('triangle', 660, 520, 0.05, { gain: 0.025 }); return 0.06; });
  defineSfx('eclipse.dash', (s) => { s.sweep(5200, 900, 0.1, { gain: 0.08, q: 4 }); s.noise(0.04, { type: 'highpass', f0: 4200, gain: 0.08, attack: 0.0005 }); return 0.11; });
  // the field: the corners ring, a low pressure tone while it stands
  defineSfx('eclipse.corner', (s) => { s.osc('sine', 1568, 1568, 0.18, { gain: 0.035 }); s.osc('sine', 1576, 1576, 0.18, { gain: 0.03 }); s.noise(0.02, { type: 'highpass', f0: 6000, gain: 0.06 }); return 0.2; });
  defineSfx('eclipse.field', (s) => { s.osc('sine', 110, 104, 0.6, { gain: 0.06, attack: 0.08 }); s.sweep(300, 1200, 0.35, { gain: 0.02, q: 6 }); return 0.62; });
  // the clones: a glassy seam opening, a soft swap, the dissolve
  defineSfx('eclipse.seam', (s) => { s.osc('sine', 1320, 1980, 0.16, { gain: 0.03 }); s.osc('sine', 1327, 1990, 0.16, { gain: 0.03 }); s.noise(0.03, { type: 'bandpass', f0: 5000, q: 5, gain: 0.06 }); return 0.18; });
  defineSfx('eclipse.swap', (s) => { s.sweep(900, 2400, 0.07, { gain: 0.04, q: 5 }); s.noise(0.02, { type: 'highpass', f0: 3800, gain: 0.05 }); return 0.08; });
  defineSfx('eclipse.fade', (s) => { s.sweep(2400, 600, 0.3, { gain: 0.03, q: 3 }); s.osc('sine', 660, 330, 0.3, { gain: 0.02 }); return 0.32; });
  // contact: a steal, a stun, the dunk's crescent impact, a release
  defineSfx('eclipse.steal', (s) => { s.osc('triangle', 1760, 2349, 0.07, { gain: 0.04 }); s.noise(0.03, { type: 'highpass', f0: 3600, gain: 0.08, attack: 0.001 }); return 0.08; });
  defineSfx('eclipse.stun', (s) => { s.noise(0.12, { type: 'highpass', f0: 4200, gain: 0.05, attack: 0.002 }); s.osc('sine', 740, 620, 0.12, { gain: 0.03 }); return 0.14; });
  defineSfx('eclipse.impact', (s) => {
    s.noise(0.03, { type: 'highpass', f0: 2400, gain: 0.3, attack: 0.0004 });
    s.osc('sine', 90, 36, 0.55, { gain: 0.3, at: 0.01 });
    s.noise(0.45, { type: 'lowpass', f0: 1200, f1: 120, gain: 0.14, at: 0.02 });
    s.sweep(3600, 900, 0.2, { gain: 0.05, q: 4, at: 0.02 });
    return 0.6;
  });
  defineSfx('eclipse.release', (s) => { s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.001 }); s.osc('triangle', 1175, 1568, 0.1, { gain: 0.04 }); return 0.12; });
  defineSfx('eclipse.fall', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1500, gain: 0.25, attack: 0.0005 }); s.osc('sine', 110, 50, 0.25, { gain: 0.2 }); return 0.27; });
  defineSfx('eclipse.fizzle', (s) => { s.osc('sine', 330, 220, 0.12, { gain: 0.03 }); s.noise(0.05, { type: 'lowpass', f0: 900, gain: 0.03, attack: 0.002 }); return 0.13; });
  // the Zone: a drawn edge and a held note
  defineSfx('eclipse.zone', (s) => { s.noise(0.06, { type: 'highpass', f0: 5000, gain: 0.12 }); s.osc('sine', 392, 392, 0.5, { gain: 0.04, attack: 0.05, at: 0.04 }); s.osc('sine', 587, 587, 0.45, { gain: 0.025, at: 0.08 }); return 0.55; });
}
