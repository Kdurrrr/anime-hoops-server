// VALENTINE sounds (request 12 §17, §38 "Spatial transitions, mirrored energy and golden impacts"): a glassy two-tone
// seam that opens and closes, sharp sneaker-like ticks for the zigzag, a whoosh for the dash, a mirrored shimmer for
// the duplicates, a soft pressure thump for the flag, a detuned swell for the inverted world, bright bell transfers for
// the relay and a heavy golden boom for the dunk. All synthesized here (fx/sfx.js helpers): original sounds only, never
// a voice. fx.js plays them only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the dimensional seam: two close tones that beat against each other, a glassy edge
  defineSfx('valentine.seam', (s) => { s.osc('sine', 660, 990, 0.18, { gain: 0.04, attack: 0.01 }); s.osc('sine', 667, 1001, 0.18, { gain: 0.04, attack: 0.01 }); s.noise(0.02, { type: 'bandpass', f0: 5200, q: 5, gain: 0.12 }); return 0.2; });
  defineSfx('valentine.close', (s) => { s.osc('sine', 990, 520, 0.14, { gain: 0.035 }); s.osc('sine', 1001, 527, 0.14, { gain: 0.03 }); return 0.15; });
  // Flag Breaker: the zig ticks, the dash, the knockdown
  defineSfx('valentine.zig', (s) => { s.noise(0.025, { type: 'bandpass', f0: 2600, q: 3, gain: 0.22, attack: 0.0005 }); s.osc('triangle', 900, 1300, 0.05, { gain: 0.03 }); return 0.06; });
  defineSfx('valentine.dash', (s) => { s.noise(0.22, { type: 'bandpass', f0: 900, f1: 2600, q: 1.2, gain: 0.12, attack: 0.02 }); s.osc('sine', 330, 660, 0.2, { gain: 0.03 }); return 0.24; });
  defineSfx('valentine.knock', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2200, gain: 0.35, attack: 0.0005 }); s.osc('sine', 130, 55, 0.25, { gain: 0.22 }); return 0.27; });
  // Flag Slam: the duplicate steps out (mirrored shimmer), the flag's contact
  defineSfx('valentine.mirror', (s) => { s.osc('sine', 1320, 1320, 0.25, { gain: 0.02, attack: 0.04 }); s.osc('sine', 1326, 1326, 0.25, { gain: 0.02, attack: 0.04 }); s.osc('triangle', 2640, 2640, 0.12, { gain: 0.01, at: 0.06 }); return 0.27; });
  defineSfx('valentine.flag', (s) => { s.noise(0.06, { type: 'bandpass', f0: 1200, q: 1.5, gain: 0.18, attack: 0.002 }); s.osc('sine', 180, 70, 0.3, { gain: 0.26 }); s.noise(0.02, { type: 'highpass', f0: 4000, gain: 0.15, at: 0.005 }); return 0.32; });
  // Inverted World: a detuned swell that turns over, a small tick when someone enters
  defineSfx('valentine.invert', (s) => { s.osc('sine', 220, 440, 0.5, { gain: 0.05, attack: 0.15 }); s.osc('sine', 440, 220, 0.5, { gain: 0.04, attack: 0.15 }); s.noise(0.4, { type: 'bandpass', f0: 700, q: 2, gain: 0.03, attack: 0.2 }); return 0.52; });
  defineSfx('valentine.enter', (s) => { s.osc('triangle', 880, 587, 0.12, { gain: 0.03 }); return 0.13; });
  // Sky Block: the tall opening, the contact
  defineSfx('valentine.sky', (s) => { s.sweep(400, 2400, 0.12, { gain: 0.05, q: 4 }); s.osc('sine', 784, 1175, 0.12, { gain: 0.03 }); return 0.14; });
  defineSfx('valentine.block', (s) => { s.noise(0.02, { type: 'lowpass', f0: 3000, gain: 0.4, attack: 0.0004 }); s.osc('sine', 220, 90, 0.2, { gain: 0.18 }); s.osc('sine', 1568, 1568, 0.25, { gain: 0.02, at: 0.02 }); return 0.27; });
  // Duplication / Dirty Dunks: the relay bells, the buff, the rise, the golden boom
  defineSfx('valentine.pass', (s) => { s.osc('sine', 1047, 1047, 0.16, { gain: 0.035 }); s.osc('sine', 1568, 1568, 0.12, { gain: 0.02, at: 0.01 }); s.noise(0.03, { type: 'highpass', f0: 3500, gain: 0.08 }); return 0.17; });
  defineSfx('valentine.buff', (s) => { s.osc('sine', 523, 784, 0.4, { gain: 0.05, attack: 0.05 }); s.osc('sine', 659, 988, 0.4, { gain: 0.03, attack: 0.08 }); return 0.42; });
  defineSfx('valentine.rise', (s) => { s.sweep(300, 1800, 0.3, { gain: 0.06, q: 3 }); s.osc('sine', 196, 392, 0.3, { gain: 0.05 }); return 0.32; });
  defineSfx('valentine.boom', (s) => {
    s.noise(0.03, { type: 'lowpass', f0: 2600, gain: 0.6, attack: 0.0004 });
    s.osc('sine', 80, 30, 0.9, { gain: 0.42 });
    s.noise(0.7, { type: 'lowpass', f0: 1300, f1: 130, gain: 0.17, at: 0.02 });
    s.osc('sine', 784, 784, 0.6, { gain: 0.025, at: 0.04 });
    s.osc('sine', 1175, 1175, 0.5, { gain: 0.015, at: 0.06 });
    return 0.95;
  });
  // LoveTrain: the redirect (a turn-over chime), the hop back, the Zone, a fizzle
  defineSfx('valentine.redirect', (s) => { s.osc('sine', 1175, 587, 0.18, { gain: 0.04 }); s.osc('sine', 587, 1175, 0.18, { gain: 0.03, at: 0.04 }); return 0.23; });
  defineSfx('valentine.back', (s) => { s.sweep(2000, 600, 0.16, { gain: 0.05, q: 3 }); return 0.17; });
  defineSfx('valentine.zone', (s) => { s.osc('sine', 392, 523, 0.35, { gain: 0.06 }); s.osc('sine', 784, 784, 0.3, { gain: 0.02, attack: 0.05 }); return 0.36; });
  defineSfx('valentine.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 900, q: 1.5, gain: 0.07, attack: 0.01 }); return 0.12; });
  // the Awakening without the live layer
  defineSfx('valentine.chime', (s) => { s.osc('sine', 587, 587, 0.8, { gain: 0.05, attack: 0.1 }); s.osc('sine', 740, 740, 0.8, { gain: 0.04, attack: 0.15 }); s.osc('sine', 880, 880, 0.8, { gain: 0.03, attack: 0.2 }); return 0.85; });
  defineSfx('valentine.pulse', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2800, gain: 0.45, attack: 0.0005 }); s.osc('sine', 100, 34, 0.6, { gain: 0.32 }); s.osc('sine', 1175, 1175, 0.4, { gain: 0.02, at: 0.03 }); return 0.65; });
}
