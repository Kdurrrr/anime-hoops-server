// POPSTAR sounds (request 13 s.17): original synthesis on the one tempo (beat.js, 120 BPM): kicks and hats that fall
// on the beat grid, a plucked saw "guitar", a detuned power chord, bright bells for the groove. Nothing recorded,
// nothing quoted (fx/sfx.js helpers).
import { defineSfx } from '../../fx/index.js';
import { BEAT } from './beat.js';

const kick = (s, at = 0, g = 0.5) => s.osc('sine', 140, 45, 0.2, { gain: g, at, attack: 0.002 });
const hat = (s, at = 0, g = 0.05) => s.noise(0.03, { type: 'highpass', f0: 7000, gain: g, at });
const pluck = (s, f, at = 0, g = 0.04, d = 0.25) => s.osc('sawtooth', f, f, d, { gain: g, lp: 2200, at, attack: 0.003 });

export function installSfx() {
  defineSfx('popstar.step', (s) => { s.osc('square', 2600, 3100, 0.05, { gain: 0.03, lp: 4200 }); kick(s, 0, 0.25); return 0.2; });
  defineSfx('popstar.bound', (s) => { kick(s, 0, 0.3); kick(s, BEAT / 2, 0.3); hat(s, BEAT / 4); return BEAT + 0.1; });
  defineSfx('popstar.flip', (s) => { s.sweep(300, 2000, 0.4, { gain: 0.08, q: 1.3 }); return 0.42; });
  defineSfx('popstar.slam', (s) => { s.noise(0.04, { type: 'highpass', f0: 2400, gain: 0.4, attack: 0.0005 }); s.osc('sine', 95, 32, 0.5, { gain: 0.6 }); for (const f of [196, 294, 392]) pluck(s, f, 0.01, 0.04, 0.5); return 0.6; });
  defineSfx('popstar.groove', (s) => { s.bell(1046, 0.3, { gain: 0.04, index: 0.8, ratio: 2 }); s.bell(1318, 0.3, { gain: 0.04, index: 0.8, ratio: 2, at: BEAT / 4 }); s.bell(1568, 0.4, { gain: 0.04, index: 0.8, ratio: 2, at: BEAT / 2 }); return BEAT + 0.2; });
  // the auto-dribble: three seconds of beat - a kick on every beat, a hat between (six beats at 120 BPM)
  defineSfx('popstar.beat', (s) => { for (let i = 0; i < 6; i++) { kick(s, i * BEAT, 0.35); hat(s, i * BEAT + BEAT / 2); } return 6 * BEAT; });
  defineSfx('popstar.fling', (s) => { s.sweep(500, 2400, 0.2, { gain: 0.09, q: 1.5 }); s.noise(0.03, { type: 'bandpass', f0: 1400, q: 2, gain: 0.35, attack: 0.0008 }); return 0.24; });
  // the strum: four down-strokes on the half beats (an original C - G figure)
  defineSfx('popstar.strum', (s) => { const ch = [[262, 330, 392], [262, 330, 392], [196, 247, 294], [196, 247, 294]]; ch.forEach((c, i) => c.forEach((f, j) => pluck(s, f, i * BEAT / 2 + j * 0.012, 0.035, 0.3))); return 2 * BEAT; });
  defineSfx('popstar.chord', (s) => { kick(s, 0, 0.5); for (const f of [131, 196, 262, 392]) { pluck(s, f, 0, 0.035, 0.8); pluck(s, f * 1.006, 0, 0.025, 0.8); } return 0.85; });
  defineSfx('popstar.leap', (s) => { s.sweep(400, 3000, 0.45, { gain: 0.09, q: 1.2 }); s.bell(2093, 0.4, { gain: 0.03, index: 1, ratio: 2, at: 0.2 }); return 0.6; });
  defineSfx('popstar.charge', (s) => { s.sweep(200, 1600, BEAT, { gain: 0.08, q: 2 }); hat(s, BEAT / 2, 0.06); return BEAT + 0.05; });
  defineSfx('popstar.beam', (s) => { s.noise(0.05, { type: 'highpass', f0: 2000, gain: 0.45, attack: 0.0005 }); s.osc('sine', 80, 28, 0.9, { gain: 0.7 }); s.osc('square', 523, 523, 0.6, { gain: 0.03, lp: 3000, attack: 0.01 }); s.osc('square', 784, 784, 0.6, { gain: 0.025, lp: 3000, attack: 0.01 }); return 1.0; });
  defineSfx('popstar.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
