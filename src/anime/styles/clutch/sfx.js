// CLUTCH sounds (request 11 §11 "Sound": controlled, precise, confident - no flash): a sharp sneaker squeak for the
// stop, a clean ball catch, a tight rising tone for the pressure, a crisp swish and a low pulse for the Clutch 3. All
// synthesized here (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // Jump Stop: the gather (the ball slapped into both hands), the hop (a short air push), the two-foot stop (a squeak
  // pair and a thud), the rise (a tight click)
  defineSfx('clutch.catch', (s) => { s.osc('sine', 180, 110, 0.05, { gain: 0.2 }); s.noise(0.02, { type: 'lowpass', f0: 1200, gain: 0.14, attack: 0.0005 }); return 0.07; });
  defineSfx('clutch.hop', (s) => { s.sweep(600, 1400, 0.14, { gain: 0.06, q: 1.4 }); return 0.16; });
  defineSfx('clutch.stop', (s) => {
    s.osc('square', 2100, 2350, 0.045, { gain: 0.03, lp: 5000 }); s.osc('square', 1900, 2200, 0.04, { gain: 0.025, lp: 5000, at: 0.03 });
    s.osc('sine', 95, 50, 0.1, { gain: 0.22, at: 0.01 });
    return 0.14;
  });
  // (q14) the clock and the cold: ticks, a heartbeat, glassy bells - never playmaker's marimba
  defineSfx('clutch.rise', (s) => { s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.12, attack: 0.0003 }); s.osc('square', 3150, 3150, 0.012, { gain: 0.02, lp: 6500 }); s.bell(2637, 0.12, { gain: 0.025, index: 2, ratio: 1.41, at: 0.01 }); return 0.14; });
  defineSfx('clutch.swish', (s) => { s.noise(0.2, { type: 'bandpass', f0: 5200, f1: 3200, q: 1.3, gain: 0.12, attack: 0.01 }); return 0.22; });
  defineSfx('clutch.clank', (s) => { s.bell(494, 0.25, { gain: 0.08, index: 2.6 }); s.noise(0.02, { type: 'highpass', f0: 2000, gain: 0.14, attack: 0.0004 }); return 0.28; });
  // Pressure Defense: the low stance (a short tight tone), the slide (shoe scrapes), the knock (a palm on leather),
  // the ankle break of the beaten slide (a squeak gone wrong and a thump)
  defineSfx('clutch.stance', (s) => { s.noise(0.008, { type: 'highpass', f0: 4000, gain: 0.1, attack: 0.0003 }); s.noise(0.008, { type: 'highpass', f0: 3600, gain: 0.08, attack: 0.0003, at: 0.12 }); s.osc('sine', 64, 40, 0.12, { gain: 0.2, at: 0.02 }); return 0.16; });
  defineSfx('clutch.slide', (s) => { for (let i = 0; i < 3; i++) s.noise(0.04, { type: 'bandpass', f0: 2600 - i * 300, q: 2.5, gain: 0.05, at: i * 0.09, attack: 0.004 }); return 0.3; });
  defineSfx('clutch.knock', (s) => { s.osc('sine', 210, 120, 0.06, { gain: 0.22 }); s.noise(0.03, { type: 'lowpass', f0: 1600, gain: 0.18, attack: 0.0004 }); s.osc('triangle', 880, 1320, 0.08, { gain: 0.03, at: 0.03 }); return 0.12; });
  defineSfx('clutch.beaten', (s) => { s.osc('square', 2400, 1300, 0.12, { gain: 0.03, lp: 4000 }); s.osc('sine', 110, 55, 0.16, { gain: 0.2, at: 0.1 }); return 0.28; });
  // Clutch 3: the jab (a stamp), the plant, the fade's release (a clean flick), the make's low confident pulse
  defineSfx('clutch.jab', (s) => { s.osc('sine', 120, 70, 0.07, { gain: 0.2 }); s.osc('square', 2000, 2200, 0.035, { gain: 0.022, lp: 4800, at: 0.01 }); return 0.09; });
  defineSfx('clutch.flick', (s) => { s.noise(0.02, { type: 'highpass', f0: 3600, gain: 0.1, attack: 0.001 }); s.bell(2637, 0.4, { gain: 0.04, index: 3, ratio: 1.41 }); s.crackle(0.12, { rate: 60, f0: 6500, gain: 0.04 }); return 0.4; });
  defineSfx('clutch.pulse', (s) => { s.osc('sine', 64, 38, 0.16, { gain: 0.36 }); s.osc('sine', 82, 50, 0.11, { gain: 0.26, at: 0.14 }); s.bell(3951, 0.5, { gain: 0.025, at: 0.02, index: 2.4, ratio: 1.41 }); s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.1, attack: 0.0003, at: 0.3 }); return 0.55; });
  // the Zone: a short tight lift when the ball goes loose
  defineSfx('clutch.hustle', (s) => { s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.1, attack: 0.0003 }); s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.1, attack: 0.0003, at: 0.06 }); return 0.08; });
  // the Awakening: a low steady heartbeat bed, the settle (the ball caught still), the title hit
  defineSfx('clutch.bed', (s, o = {}) => {
    const d = o.dur ?? 2.4;
    for (let t = 0; t < d - 0.2; t += 0.62) { s.osc('sine', 60, 42, 0.12, { gain: 0.24, at: t }); s.osc('sine', 58, 40, 0.1, { gain: 0.15, at: t + 0.2 }); }
    s.osc('sawtooth', 110, 110, d, { gain: 0.012, lp: 400, attack: d * 0.4 });
    return d;
  });
  defineSfx('clutch.settle', (s) => { s.osc('sine', 160, 100, 0.08, { gain: 0.22 }); s.noise(0.25, { type: 'highpass', f0: 4000, f1: 2500, gain: 0.03, at: 0.05, attack: 0.05 }); return 0.3; });
  defineSfx('clutch.title', (s) => { s.osc('sine', 82, 41, 0.5, { gain: 0.3 }); s.bell(698, 0.45, { gain: 0.045, at: 0.02, index: 0.9 }); s.noise(0.05, { type: 'lowpass', f0: 2000, gain: 0.2, attack: 0.0005 }); return 0.6; });
}
