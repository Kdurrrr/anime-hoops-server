// CYBER sounds (request 12 §10): electronic and mechanical - activation clicks, a low servo hum for the implants,
// a charged synthetic whine and a hard electronic crack for the Projectile, a filtered whoosh with digital transients
// for the dashes, a binary chirp for Try Me, a heavy electronic bass impact for the Moon, a time-stretch swell for
// Hyperthought, a failing hum for the crash. All synthesized here (fx/sfx.js helpers): original sounds only. fx.js
// plays them only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // activation clicks (a short pair of square ticks)
  defineSfx('cyber.click', (s) => { s.osc('square', 3200, 3000, 0.012, { gain: 0.04, lp: 6000 }); s.osc('square', 2600, 2500, 0.012, { gain: 0.035, lp: 6000, at: 0.03 }); return 0.05; });
  // the implant: a servo hum rising, then the attach (a bright clack and a shimmer)
  defineSfx('cyber.scan', (s) => { s.osc('sawtooth', 110, 220, 0.6, { gain: 0.04, lp: 900, attack: 0.08 }); s.sweep(800, 2600, 0.6, { gain: 0.03, q: 6 }); return 0.62; });
  defineSfx('cyber.attach', (s) => { s.noise(0.015, { type: 'highpass', f0: 2600, gain: 0.3, attack: 0.0004 }); s.osc('triangle', 1400, 900, 0.08, { gain: 0.06 }); s.osc('sine', 2400, 2400, 0.18, { gain: 0.02, at: 0.04 }); return 0.22; });
  // the Projectile: the charge (a whine up) and the launch (a hard crack and a thin whistle)
  defineSfx('cyber.charge', (s) => { s.osc('sawtooth', 300, 1400, 0.35, { gain: 0.035, lp: 2400, attack: 0.05 }); s.osc('sine', 60, 90, 0.35, { gain: 0.08 }); return 0.36; });
  defineSfx('cyber.launch', (s) => {
    s.noise(0.02, { type: 'lowpass', f0: 4200, gain: 0.5, attack: 0.0003 });
    s.osc('sine', 160, 40, 0.22, { gain: 0.24 });
    s.sweep(4200, 1600, 0.25, { gain: 0.05, q: 5, at: 0.01 });
    return 0.26;
  });
  // the dash: a filtered whoosh with digital transients
  defineSfx('cyber.dash', (s) => {
    s.noise(0.3, { type: 'bandpass', f0: 600, f1: 2400, q: 1.2, gain: 0.12, attack: 0.01 });
    for (let i = 0; i < 4; i++) s.osc('square', 1800 + i * 300, 1800 + i * 300, 0.01, { gain: 0.025, lp: 5000, at: 0.03 + i * 0.05 });
    return 0.32;
  });
  defineSfx('cyber.stop', (s) => { s.noise(0.05, { type: 'lowpass', f0: 900, gain: 0.15 }); s.osc('sine', 120, 70, 0.08, { gain: 0.08 }); return 0.1; });
  // Try Me: a binary chirp on, a bright hit on the counter, a dropping tone when it collapses
  defineSfx('cyber.dare', (s) => { for (let i = 0; i < 5; i++) s.osc('square', i % 2 ? 1200 : 1800, i % 2 ? 1200 : 1800, 0.025, { gain: 0.025, lp: 4000, at: i * 0.04 }); return 0.22; });
  defineSfx('cyber.counter', (s) => { s.noise(0.02, { type: 'highpass', f0: 1800, gain: 0.45, attack: 0.0004 }); s.osc('sine', 220, 60, 0.25, { gain: 0.2 }); s.sweep(600, 3000, 0.2, { gain: 0.04, q: 4, at: 0.02 }); return 0.27; });
  defineSfx('cyber.fail', (s) => { s.osc('triangle', 700, 220, 0.25, { gain: 0.05 }); return 0.26; });
  // Mine: the lock tick and the steal
  defineSfx('cyber.lock', (s) => { s.osc('square', 2400, 2400, 0.02, { gain: 0.03, lp: 5000 }); s.osc('square', 2400, 2400, 0.02, { gain: 0.03, lp: 5000, at: 0.06 }); return 0.09; });
  defineSfx('cyber.steal', (s) => { s.noise(0.02, { type: 'bandpass', f0: 2200, q: 2, gain: 0.35, attack: 0.0005 }); s.osc('sine', 500, 1100, 0.12, { gain: 0.05 }); return 0.14; });
  defineSfx('cyber.whiff', (s) => { s.noise(0.12, { type: 'bandpass', f0: 1200, f1: 400, q: 1.4, gain: 0.08 }); return 0.13; });
  // the Psycho meter: the burst (a distorted rise), the warning (a pulsing tone), the crash (a failing hum)
  defineSfx('cyber.psycho', (s) => { s.osc('sawtooth', 80, 320, 0.5, { gain: 0.06, lp: 1200, attack: 0.05 }); s.noise(0.4, { type: 'bandpass', f0: 1400, q: 1, gain: 0.06 }); return 0.52; });
  defineSfx('cyber.warn', (s) => { for (let i = 0; i < 3; i++) s.osc('square', 880, 880, 0.06, { gain: 0.03, lp: 3000, at: i * 0.14 }); return 0.4; });
  defineSfx('cyber.crash', (s) => { s.osc('sawtooth', 220, 40, 0.8, { gain: 0.06, lp: 800 }); s.noise(0.3, { type: 'lowpass', f0: 600, f1: 100, gain: 0.1 }); return 0.82; });
  // the Moon: the assembly (mechanical clacks), the shockwave (a heavy electronic bass impact)
  defineSfx('cyber.build', (s) => { for (let i = 0; i < 6; i++) s.noise(0.015, { type: 'bandpass', f0: 900 + i * 220, q: 3, gain: 0.18, attack: 0.0005, at: i * 0.07 }); s.osc('sawtooth', 50, 90, 0.45, { gain: 0.05, lp: 500 }); return 0.48; });
  defineSfx('cyber.moon', (s) => {
    s.noise(0.02, { type: 'lowpass', f0: 2600, gain: 0.45, attack: 0.0005 });
    s.osc('sine', 90, 28, 0.8, { gain: 0.38 });
    s.osc('square', 55, 45, 0.5, { gain: 0.04, lp: 400 });
    s.noise(0.5, { type: 'lowpass', f0: 1600, f1: 160, gain: 0.12, at: 0.02 });
    return 0.82;
  });
  // Hyperthought: time stretched (a falling swell), time back (a rising one)
  defineSfx('cyber.hyper', (s) => { s.sweep(3000, 200, 0.6, { gain: 0.06, q: 3 }); s.osc('sine', 300, 80, 0.6, { gain: 0.08 }); return 0.62; });
  defineSfx('cyber.restore', (s) => { s.sweep(200, 2400, 0.35, { gain: 0.05, q: 3 }); s.noise(0.02, { type: 'highpass', f0: 2000, gain: 0.2, at: 0.33 }); return 0.38; });
  defineSfx('cyber.zone', (s) => { s.osc('square', 660, 990, 0.12, { gain: 0.03, lp: 3000 }); s.osc('square', 990, 1320, 0.12, { gain: 0.03, lp: 3000, at: 0.1 }); return 0.24; });
}
