// PHANTOM sounds (directive 08 §12 "Phantom"): soft wind, air displacement, faint mist, subtle disappearing effects, a
// sharp Bullet Pass release, a clean one-touch confirmation; Vanishing Point: wind, distant bounces, crystalline tones,
// a reversed-feeling swell. All synthesized here (fx/sfx.js helpers): original sounds only, quiet by design (never
// Giant's bass). fx.js never plays a sound at a position the listener can't see (it would give him away).
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the vanish: a breath of air drawn in and gone (a soft falling sweep, a faint high shimmer)
  defineSfx('phantom.vanish', (s) => {
    s.sweep(2400, 700, 0.28, { gain: 0.12, q: 1.2, attack: 0.08 });
    s.osc('sine', 1320, 990, 0.22, { gain: 0.025, attack: 0.05 });
    s.noise(0.2, { type: 'lowpass', f0: 900, f1: 300, gain: 0.08, attack: 0.06 });
    return 0.3;
  });
  // the reappearance: a quick inward rush, then a tiny clear ping (the silhouette reconstructs)
  defineSfx('phantom.reappear', (s) => {
    s.sweep(500, 3200, 0.09, { gain: 0.14, q: 1.8, attack: 0.07 });
    s.bell(2637, 0.22, { gain: 0.05, at: 0.08, index: 0.8 });
    return 0.3;
  });
  // the one-touch redirect: a clean dry tap and a whisk of air leaving
  defineSfx('phantom.touch', (s) => {
    s.noise(0.012, { type: 'bandpass', f0: 2600, q: 4, gain: 0.35, attack: 0.0006 });
    s.osc('triangle', 880, 660, 0.05, { gain: 0.05 });
    s.sweep(3600, 1200, 0.14, { gain: 0.1, at: 0.01, q: 2 });
    return 0.18;
  });
  // Phantom Drive's feint: a muffled bounce and a sideways gust
  defineSfx('phantom.feint', (s) => {
    s.osc('sine', 150, 90, 0.08, { gain: 0.18 });
    s.noise(0.04, { type: 'lowpass', f0: 600, gain: 0.12 });
    s.sweep(800, 2600, 0.2, { gain: 0.08, at: 0.05, q: 1.5 });
    return 0.26;
  });
  // Bullet Pass: rings of air converging (rising), then the sharp release crack and a thin whistle
  defineSfx('phantom.charge', (s) => {
    s.sweep(300, 4200, 0.3, { gain: 0.12, q: 2.5, attack: 0.25 });
    s.osc('sine', 660, 1320, 0.3, { gain: 0.03, attack: 0.25 });
    return 0.32;
  });
  defineSfx('phantom.bullet', (s) => {
    s.noise(0.01, { type: 'highpass', f0: 6000, gain: 0.5, attack: 0.0004 });
    s.osc('square', 2400, 900, 0.04, { gain: 0.05, lp: 6000 });
    s.sweep(7000, 2500, 0.18, { gain: 0.16, q: 6, at: 0.005 });
    s.osc('sine', 3100, 2900, 0.16, { gain: 0.02, at: 0.01 });
    return 0.22;
  });
  // a crisp catch at the end of a Bullet Pass / a Dime pulse on the receiver
  defineSfx('phantom.catch', (s) => { s.noise(0.015, { type: 'bandpass', f0: 1800, q: 3, gain: 0.3, attack: 0.0006 }); s.bell(1760, 0.18, { gain: 0.04, index: 0.6 }); return 0.2; });
  defineSfx('phantom.dime', (s) => { s.bell(1568, 0.25, { gain: 0.05, index: 0.7 }); s.bell(2349, 0.25, { gain: 0.04, at: 0.05, index: 0.6 }); s.sweep(1500, 4500, 0.15, { gain: 0.06, q: 2 }); return 0.32; });
  // a refusal: a little hollow puff
  defineSfx('phantom.fizzle', (s) => { s.noise(0.12, { type: 'lowpass', f0: 500, f1: 200, gain: 0.12, attack: 0.02 }); s.osc('sine', 330, 220, 0.1, { gain: 0.03 }); return 0.14; });
  // Vanishing Point: wind rising, distant bounces, a crystalline cluster, a swell that fades backward
  defineSfx('phantom.wind', (s, o = {}) => { const d = o.dur ?? 1.2; s.sweep(300, 900, d, { gain: 0.1, q: 0.7, attack: d * 0.5 }); s.noise(d, { type: 'lowpass', f0: 700, f1: 400, gain: 0.06, attack: d * 0.4 }); return d; });
  defineSfx('phantom.bounce', (s) => { s.osc('sine', 120, 70, 0.1, { gain: 0.14 }); s.noise(0.03, { type: 'lowpass', f0: 500, gain: 0.06 }); return 0.12; });
  defineSfx('phantom.crystal', (s) => { for (const [f, a] of [[2093, 0], [2637, 0.06], [3136, 0.12], [3951, 0.2]]) s.bell(f, 0.6, { gain: 0.035, at: a, index: 0.5 }); return 0.85; });
  defineSfx('phantom.swell', (s) => { s.osc('sine', 440, 660, 0.5, { gain: 0.05, attack: 0.45 }); s.sweep(600, 3000, 0.5, { gain: 0.07, attack: 0.45, q: 1.2 }); s.bell(1318, 0.5, { gain: 0.04, at: 0.5, index: 0.6 }); return 1.0; });
  // the Zone turning on: a soft rising wind with a high glint
  defineSfx('phantom.zoneOn', (s) => { s.sweep(400, 2800, 0.4, { gain: 0.1, q: 1, attack: 0.3 }); s.bell(2637, 0.4, { gain: 0.04, at: 0.3, index: 0.7 }); return 0.7; });
}
