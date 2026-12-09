// THIEF sounds (directive 10 §9.2 "Sound": predatory, dark, inward): a tearing rip and an inward suck for Pillage, a
// low shoulder thud for Rough Play, rough heavy bounces, a short hiss for the spin and a dry snap for the nutmeg, a deep
// inward drone for Total Theft with dull ticks, a whisper and a hard silence cut for It's Mine, a sinking pull for
// Devour. All synthesized here (fx/sfx.js helpers): original sounds only. fx.js plays them only at positions the
// listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // Pillage: the focus - a thin rising whine; the rip - torn noise falling; the absorb - a reversed swell pulled in
  defineSfx('thief.focus', (s) => { s.osc('sine', 880, 1320, 0.14, { gain: 0.03, attack: 0.08 }); s.noise(0.1, { type: 'bandpass', f0: 3000, q: 6, gain: 0.04, attack: 0.05 }); return 0.16; });
  defineSfx('thief.rip', (s) => {
    s.noise(0.16, { type: 'bandpass', f0: 2200, f1: 500, q: 1.6, gain: 0.3, attack: 0.004 });
    s.osc('sawtooth', 220, 70, 0.14, { gain: 0.05, lp: 1800 });
    s.noise(0.05, { type: 'highpass', f0: 4000, gain: 0.12, at: 0.03 });
    return 0.2;
  });
  defineSfx('thief.absorb', (s) => {
    s.sweep(3600, 300, 0.24, { gain: 0.14, q: 2, attack: 0.2 });
    s.osc('sine', 330, 110, 0.24, { gain: 0.06, attack: 0.18 });
    s.osc('sine', 55, 45, 0.18, { gain: 0.14, at: 0.2 });
    return 0.42;
  });
  // a stolen move runs out unused / the victim's move returns: a dry hollow exhale
  defineSfx('thief.expire', (s) => { s.noise(0.18, { type: 'lowpass', f0: 700, f1: 200, gain: 0.1, attack: 0.03 }); s.osc('triangle', 196, 130, 0.16, { gain: 0.03 }); return 0.2; });
  defineSfx('thief.restore', (s) => { s.bell(784, 0.2, { gain: 0.03, index: 0.5 }); s.sweep(400, 1400, 0.15, { gain: 0.04, q: 1.2 }); return 0.24; });
  // Rough Play: the shoulder lowered (a grunt of air), the charge (a dark whoosh), the contact (a heavy body thud)
  defineSfx('thief.lower', (s) => { s.noise(0.08, { type: 'lowpass', f0: 500, gain: 0.12, attack: 0.02 }); return 0.1; });
  defineSfx('thief.charge', (s) => { s.sweep(300, 1200, 0.3, { gain: 0.1, q: 0.9, attack: 0.08 }); s.noise(0.3, { type: 'lowpass', f0: 900, f1: 400, gain: 0.07 }); return 0.32; });
  defineSfx('thief.contact', (s) => {
    s.osc('sine', 110, 40, 0.16, { gain: 0.4 });
    s.noise(0.04, { type: 'lowpass', f0: 1200, gain: 0.35, attack: 0.0008 });
    s.noise(0.1, { type: 'bandpass', f0: 700, q: 2, gain: 0.08, at: 0.03 });
    return 0.2;
  });
  defineSfx('thief.blocked', (s) => { s.osc('square', 180, 160, 0.05, { gain: 0.05, lp: 1500 }); s.noise(0.03, { type: 'bandpass', f0: 1400, q: 3, gain: 0.15, attack: 0.0006 }); return 0.08; });
  // the rough dribbles: two heavy bounces, the second harder
  defineSfx('thief.bounce', (s, o = {}) => { const k = o.hard ? 1.3 : 1; s.osc('sine', 140 * k, 70, 0.1, { gain: 0.22 * k }); s.noise(0.025, { type: 'lowpass', f0: 600, gain: 0.12 * k, attack: 0.0006 }); return 0.12; });
  // Stolen Drive: the spin hiss and the nutmeg snap
  defineSfx('thief.spin', (s) => { s.sweep(900, 3000, 0.2, { gain: 0.08, q: 1.8 }); s.noise(0.16, { type: 'highpass', f0: 2500, gain: 0.04, attack: 0.04 }); return 0.22; });
  defineSfx('thief.nutmeg', (s) => { s.noise(0.012, { type: 'bandpass', f0: 2200, q: 4, gain: 0.35, attack: 0.0005 }); s.osc('triangle', 660, 330, 0.06, { gain: 0.05 }); s.sweep(2600, 600, 0.12, { gain: 0.08, at: 0.02, q: 2 }); return 0.16; });
  defineSfx('thief.stun', (s) => { s.osc('sine', 1046, 980, 0.3, { gain: 0.025 }); s.osc('sine', 1108, 1040, 0.3, { gain: 0.02 }); s.noise(0.06, { type: 'lowpass', f0: 800, gain: 0.08 }); return 0.32; });
  // Total Theft: the open (a deep inward drone, a swell sucked back), the ticks of the last seconds, the end
  defineSfx('thief.totalOpen', (s) => {
    s.osc('sawtooth', 55, 41, 0.9, { gain: 0.08, lp: 600, attack: 0.1 });
    s.sweep(4000, 200, 0.7, { gain: 0.1, q: 1.5, attack: 0.5 });
    s.osc('sine', 110, 82, 0.8, { gain: 0.06, attack: 0.3 });
    return 1.0;
  });
  defineSfx('thief.tick', (s, o = {}) => { s.osc('square', o.last ? 330 : 440, o.last ? 300 : 420, 0.04, { gain: 0.04, lp: 2500 }); s.noise(0.01, { type: 'bandpass', f0: 1800, q: 4, gain: 0.08, attack: 0.0005 }); return 0.06; });
  defineSfx('thief.totalEnd', (s) => { s.osc('sine', 165, 55, 0.5, { gain: 0.08 }); s.noise(0.4, { type: 'lowpass', f0: 600, f1: 120, gain: 0.06, attack: 0.05 }); return 0.55; });
  // It's Mine: a whisper of air, the blackout's hard cut, the appearance, the snatch
  defineSfx('thief.whisper', (s) => { s.noise(0.3, { type: 'bandpass', f0: 2800, f1: 1800, q: 3, gain: 0.05, attack: 0.15 }); return 0.32; });
  defineSfx('thief.cut', (s) => { s.osc('sine', 60, 30, 0.25, { gain: 0.35 }); s.noise(0.02, { type: 'highpass', f0: 3000, gain: 0.2, attack: 0.0004 }); return 0.28; });
  defineSfx('thief.appear', (s) => { s.sweep(200, 2400, 0.12, { gain: 0.12, q: 2, attack: 0.1 }); s.noise(0.015, { type: 'bandpass', f0: 2000, q: 3, gain: 0.3, at: 0.11, attack: 0.0004 }); return 0.2; });
  defineSfx('thief.snatch', (s) => { s.noise(0.02, { type: 'lowpass', f0: 1500, gain: 0.4, attack: 0.0005 }); s.osc('sine', 98, 49, 0.3, { gain: 0.2 }); s.sweep(3000, 500, 0.2, { gain: 0.08, at: 0.02, q: 2 }); return 0.35; });
  // the Awakening's bed (real time: the hold freezes the sim): a low hush, fragments cracking, the collapse inward
  defineSfx('thief.hush', (s, o = {}) => { const d = o.dur ?? 1.1; s.osc('sine', 49, 44, d, { gain: 0.1, attack: d * 0.4 }); s.noise(d, { type: 'lowpass', f0: 300, gain: 0.05, attack: d * 0.5 }); return d; });
  defineSfx('thief.crack', (s) => { s.noise(0.03, { type: 'highpass', f0: 3500, gain: 0.25, attack: 0.0004 }); s.bell(1661, 0.2, { gain: 0.03, at: 0.01, index: 1.4 }); return 0.22; });
  defineSfx('thief.collapse', (s) => { s.sweep(5000, 150, 0.45, { gain: 0.14, q: 1.4, attack: 0.35 }); s.osc('sine', 82, 36, 0.6, { gain: 0.25, at: 0.4 }); return 1.0; });
  // Devour: a sinking pull, a pressure drop
  defineSfx('thief.devour', (s) => { s.osc('sine', 98, 41, 0.7, { gain: 0.2, attack: 0.05 }); s.sweep(2400, 250, 0.6, { gain: 0.1, q: 1.2, attack: 0.4 }); s.noise(0.5, { type: 'lowpass', f0: 400, f1: 100, gain: 0.06, attack: 0.2 }); return 0.8; });
  // a refusal: a short dry scrape
  defineSfx('thief.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 600, q: 1.5, gain: 0.1, attack: 0.01 }); s.osc('sine', 165, 120, 0.08, { gain: 0.03 }); return 0.12; });
}
