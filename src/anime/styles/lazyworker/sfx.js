// LAZY WORKER sounds (request 13 s.16): soft, unbothered sounds that turn sharp at the exact moment - a yawn of filtered
// noise, shoe squeaks, a hard trap clap, a pan's sizzle, a time clock's clunk and bell. All synthesized (fx/sfx.js
// helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('lazyworker.yawn', (s) => { s.noise(0.35, { type: 'lowpass', f0: 600, f1: 300, gain: 0.05, attack: 0.12 }); return 0.36; });
  defineSfx('lazyworker.step', (s) => { s.osc('square', 2600, 3100, 0.05, { gain: 0.03, lp: 4200 }); s.noise(0.02, { type: 'bandpass', f0: 1000, q: 2.2, gain: 0.35, at: 0.02 }); return 0.1; });
  defineSfx('lazyworker.dash', (s) => { s.sweep(500, 1900, 0.16, { gain: 0.08, q: 1.4 }); s.osc('square', 2800, 3300, 0.04, { gain: 0.03, lp: 4200 }); return 0.18; });
  // the trap: both hands slap shut on the ball
  defineSfx('lazyworker.trap', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1600, q: 1.5, gain: 0.55, attack: 0.0005 }); s.osc('sine', 180, 90, 0.12, { gain: 0.35 }); s.bell(1568, 0.25, { gain: 0.03, index: 0.8, ratio: 2, at: 0.03 }); return 0.28; });
  defineSfx('lazyworker.release', (s) => { s.sweep(1200, 2800, 0.08, { gain: 0.07, q: 2.5 }); return 0.1; });
  // the 360: a whirl that climbs
  defineSfx('lazyworker.spin', (s) => { s.sweep(300, 1600, 0.45, { gain: 0.08, q: 1.2 }); s.noise(0.45, { type: 'bandpass', f0: 1200, q: 1.5, gain: 0.03, attack: 0.1 }); return 0.5; });
  defineSfx('lazyworker.score', (s) => { s.bell(1046, 0.4, { gain: 0.04, index: 0.8, ratio: 2 }); s.bell(1568, 0.45, { gain: 0.04, index: 0.8, ratio: 2, at: 0.1 }); return 0.55; });
  // the cook: a sizzle (dense high noise with crackle ticks), the food's little reveal
  defineSfx('lazyworker.sizzle', (s) => { s.noise(0.7, { type: 'highpass', f0: 3500, gain: 0.05, attack: 0.05 }); for (let i = 0; i < 8; i++) s.noise(0.008, { type: 'highpass', f0: 4500, gain: 0.12, at: 0.05 + i * 0.08 + (i % 3) * 0.013 }); return 0.75; });
  defineSfx('lazyworker.burger', (s) => { s.bell(784, 0.3, { gain: 0.05, index: 0.6, ratio: 2 }); s.bell(1046, 0.3, { gain: 0.05, index: 0.6, ratio: 2, at: 0.1 }); s.bell(1318, 0.45, { gain: 0.05, index: 0.6, ratio: 2, at: 0.2 }); return 0.7; });
  defineSfx('lazyworker.fries', (s) => { s.sweep(600, 2600, 0.3, { gain: 0.08, q: 1.6 }); s.bell(1318, 0.3, { gain: 0.04, index: 0.6, ratio: 2, at: 0.15 }); return 0.5; });
  // the toss: the ball pulled in (a rising whistle of air), caught, tossed
  defineSfx('lazyworker.pull', (s) => { s.sweep(400, 1800, 0.3, { gain: 0.07, q: 2 }); return 0.32; });
  defineSfx('lazyworker.catch', (s) => { s.noise(0.025, { type: 'bandpass', f0: 1100, q: 2, gain: 0.35, attack: 0.0008 }); s.osc('sine', 150, 90, 0.1, { gain: 0.25 }); return 0.14; });
  defineSfx('lazyworker.toss', (s) => { s.sweep(900, 2000, 0.12, { gain: 0.06, q: 2 }); return 0.14; });
  // the time clock: a clunk and its bell
  defineSfx('lazyworker.punch', (s) => { s.noise(0.04, { type: 'bandpass', f0: 1200, q: 2, gain: 0.4, attack: 0.0008 }); s.osc('sine', 140, 70, 0.2, { gain: 0.35 }); s.bell(2093, 0.4, { gain: 0.04, index: 1, ratio: 2, at: 0.05 }); return 0.45; });
  defineSfx('lazyworker.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
