// KING sounds (request 13 s.9): heavy and physical - deep booms, a firm leather snap on the pass, sneaker skids, a
// brass-like swell for the royal moments. All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the look away: a short low whoosh
  defineSfx('king.look', (s) => { s.sweep(500, 1300, 0.12, { gain: 0.07, q: 1.4, attack: 0.02 }); return 0.14; });
  // the pass: a firm leather snap and a fast whip
  defineSfx('king.pass', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1300, q: 2.2, gain: 0.5, attack: 0.0005 }); s.sweep(1800, 3600, 0.1, { gain: 0.1, q: 2, at: 0.01 }); return 0.13; });
  // the catch flash at the receiver
  defineSfx('king.catch', (s) => { s.noise(0.018, { type: 'bandpass', f0: 1500, q: 2.5, gain: 0.3, attack: 0.0006 }); return 0.04; });
  // the brace: a low grunt-like thud of planted feet
  defineSfx('king.brace', (s) => { s.osc('sine', 120, 80, 0.12, { gain: 0.2 }); return 0.14; });
  // the flop contact: a body thump, a sneaker skid
  defineSfx('king.contact', (s) => {
    s.noise(0.04, { type: 'lowpass', f0: 600, gain: 0.5, attack: 0.001 });
    s.osc('sine', 95, 45, 0.25, { gain: 0.45, attack: 0.002 });
    s.osc('square', 2200, 2900, 0.2, { gain: 0.02, lp: 3800, at: 0.05 });
    return 0.3;
  });
  // the fail: a soft flop on the floor
  defineSfx('king.fail', (s) => { s.noise(0.15, { type: 'lowpass', f0: 400, gain: 0.18 }); s.osc('sine', 80, 50, 0.2, { gain: 0.2 }); return 0.22; });
  // the drive: heavy steps and a low rush
  defineSfx('king.drive', (s) => { s.sweep(200, 900, 0.25, { gain: 0.16, q: 1, attack: 0.01 }); s.osc('sine', 70, 55, 0.2, { gain: 0.25 }); return 0.27; });
  // the toss up: a rising whistle of air
  defineSfx('king.toss', (s) => { s.sweep(700, 2400, 0.3, { gain: 0.1, q: 2.5, attack: 0.02 }); return 0.32; });
  // the leap: a heavy push off the floor
  defineSfx('king.leap', (s) => { s.osc('sine', 110, 60, 0.18, { gain: 0.4, attack: 0.002 }); s.sweep(400, 1800, 0.25, { gain: 0.1, q: 1.4, at: 0.02 }); return 0.28; });
  // the block: a hard slap and a deep boom under it
  defineSfx('king.block', (s) => {
    s.noise(0.03, { type: 'bandpass', f0: 1500, q: 2, gain: 0.7, attack: 0.0005 });
    s.osc('sine', 90, 35, 0.5, { gain: 0.6, attack: 0.002 });
    s.sweep(2400, 300, 0.2, { gain: 0.14, q: 2, at: 0.01 });
    return 0.55;
  });
  // the lock-down: a low tremor, a held drone
  defineSfx('king.lock', (s) => { s.osc('sawtooth', 55, 58, 0.45, { gain: 0.06, lp: 400, attack: 0.05 }); s.noise(0.4, { type: 'lowpass', f0: 300, gain: 0.08, attack: 0.05 }); return 0.5; });
  // the royal swell: two stacked tones rising (brass-like), for the Awakening and the big moments
  defineSfx('king.royal', (s) => {
    s.osc('sawtooth', 220, 262, 0.6, { gain: 0.05, lp: 1400, attack: 0.08 });
    s.osc('sawtooth', 330, 392, 0.6, { gain: 0.04, lp: 1600, attack: 0.1 });
    s.bell(1047, 0.8, { gain: 0.04, index: 0.8, ratio: 2, at: 0.3 });
    return 0.9;
  });
  // a miss: a dull puff
  defineSfx('king.whiff', (s) => { s.noise(0.12, { type: 'lowpass', f0: 600, gain: 0.06 }); return 0.14; });
}
