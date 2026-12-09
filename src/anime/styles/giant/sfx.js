// GIANT sounds (directive 08 s.11 "Giant"): heavy footfalls, bodies meeting, floor cracks, a low pressure rumble, the
// rim taking a beating without breaking, a catch slapped out of the air. All synthesized here with the fx/sfx.js
// helpers: original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // one heavy step: a low thump with a dusty scuff
  defineSfx('giant.step', (s) => {
    s.osc('sine', 90, 45, 0.12, { gain: 0.35 });
    s.noise(0.06, { type: 'lowpass', f0: 700, gain: 0.25 });
    return 0.14;
  });
  // two bodies meeting (the post engage, a shove): a dull chest thud, cloth, a grunt of air
  defineSfx('giant.bump', (s, o = {}) => {
    const g = o.v ?? 1;
    s.osc('sine', 140, 55, 0.16, { gain: 0.5 * g });
    s.noise(0.09, { type: 'bandpass', f0: 420, f1: 260, q: 1.2, gain: 0.35 * g });
    s.noise(0.05, { type: 'highpass', f0: 2600, gain: 0.08 * g, at: 0.01 });
    return 0.18;
  });
  // the back-down: a held, grinding low rumble (opts.dur)
  defineSfx('giant.grind', (s, o = {}) => {
    const d = o.dur ?? 0.6;
    s.osc('sawtooth', 48, 42, d, { gain: 0.1, attack: 0.08, lp: 260 });
    s.noise(d, { type: 'lowpass', f0: 380, gain: 0.12, attack: 0.1 });
    s.trem(s.osc('sine', 62, 58, d, { gain: 0.06, attack: 0.1 }), 7, 0.4);
    return d;
  });
  // the floor cracking: a sharp splintering snap over a sub drop
  defineSfx('giant.crack', (s) => {
    s.noise(0.025, { type: 'highpass', f0: 3000, gain: 0.4, attack: 0.0008 });
    s.crackle(0.18, { rate: 90, gain: 0.3, f0: 1800, at: 0.006 });
    s.osc('sine', 80, 32, 0.3, { gain: 0.45, at: 0.004 });
    return 0.32;
  });
  // the Charge: a wind-up rumble then a rush of air (opts.dur)
  defineSfx('giant.rush', (s, o = {}) => {
    const d = o.dur ?? 0.35;
    s.osc('sine', 60, 110, d, { gain: 0.25, attack: d * 0.4 });
    s.sweep(300, 1400, d, { gain: 0.18, q: 0.8 });
    return d;
  });
  // a body hit and sent down: a heavy impact and a skid
  defineSfx('giant.hit', (s) => {
    s.osc('sine', 160, 40, 0.22, { gain: 0.6 });
    s.noise(0.04, { type: 'bandpass', f0: 900, q: 0.8, gain: 0.45, attack: 0.0006 });
    s.noise(0.3, { type: 'bandpass', f0: 500, f1: 200, q: 1.5, gain: 0.15, at: 0.06 });
    return 0.36;
  });
  // the slam: a big low boom, the rim's metal ring and shudder (never a break), the floor answering
  defineSfx('giant.slam', (s) => {
    s.osc('sine', 110, 28, 0.55, { gain: 0.7 });
    s.noise(0.05, { type: 'lowpass', f0: 1200, gain: 0.5, attack: 0.0008 });
    s.metal(420, 0.6, { gain: 0.18, at: 0.01 });
    s.osc('triangle', 380, 360, 0.5, { gain: 0.06, at: 0.02 });
    s.crackle(0.25, { rate: 70, gain: 0.18, f0: 1500, at: 0.05 });
    return 0.62;
  });
  // Snatch Block: the leap (an upward whoosh) and the catch (a palm slapping leather, held)
  defineSfx('giant.leap', (s) => { s.sweep(200, 1100, 0.25, { gain: 0.16, q: 0.9 }); s.osc('sine', 85, 60, 0.1, { gain: 0.3 }); return 0.26; });
  defineSfx('giant.catch', (s) => {
    s.noise(0.02, { type: 'bandpass', f0: 1800, q: 1.4, gain: 0.55, attack: 0.0005 });
    s.osc('sine', 220, 120, 0.12, { gain: 0.35 });
    s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.12, at: 0.02 });
    return 0.16;
  });
  // the pressure aura switching on (the Zone, the Awakening): a deep swell
  defineSfx('giant.swell', (s, o = {}) => {
    const d = o.dur ?? 0.9;
    s.osc('sawtooth', 36, 58, d, { gain: 0.14, attack: d * 0.6, lp: 300 });
    s.noise(d, { type: 'lowpass', f0: 240, f1: 600, gain: 0.14, attack: d * 0.5 });
    return d;
  });
  // the hook's release: a soft high roll off the fingertips
  defineSfx('giant.hook', (s) => { s.noise(0.05, { type: 'bandpass', f0: 1400, q: 2, gain: 0.2 }); s.osc('sine', 300, 380, 0.08, { gain: 0.08 }); return 0.1; });
  // a refused or failed move: a dull low thud
  defineSfx('giant.dull', (s) => { s.osc('sine', 70, 50, 0.1, { gain: 0.25 }); return 0.1; });
}
