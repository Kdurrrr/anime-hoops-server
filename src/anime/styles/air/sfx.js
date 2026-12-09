// AIR sounds (request 13 s.8): clean and light - sneaker squeaks, air whooshes, a crisp swish, a glassy "stopped
// moment" for Air Freeze, a hard slap for the block, a bright chime for the champion's moves. All synthesized
// (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the fake pass: a short shoulder whoosh
  defineSfx('air.fake', (s) => { s.sweep(900, 2200, 0.12, { gain: 0.08, q: 1.6, attack: 0.02 }); return 0.14; });
  // the plant: a sneaker squeak and a soft thud
  defineSfx('air.plant', (s) => { s.osc('square', 2400, 3100, 0.06, { gain: 0.03, lp: 4000 }); s.osc('sine', 140, 70, 0.1, { gain: 0.16, at: 0.02 }); return 0.14; });
  // a side step: a lighter squeak
  defineSfx('air.step', (s) => { s.osc('square', 2600, 3300, 0.045, { gain: 0.022, lp: 4200 }); return 0.06; });
  // the rise: an air whoosh going up
  defineSfx('air.rise', (s) => { s.sweep(500, 2800, 0.3, { gain: 0.14, q: 1.8, attack: 0.03 }); s.noise(0.2, { type: 'highpass', f0: 3200, gain: 0.03, attack: 0.02 }); return 0.32; });
  // the dash: a quick low whoosh
  defineSfx('air.dash', (s) => { s.sweep(300, 1400, 0.2, { gain: 0.14, q: 1.2, attack: 0.01 }); return 0.22; });
  // Air Freeze: a glassy stop - a high held tone with a low hum under it, the air sucked out
  defineSfx('air.freeze', (s) => {
    s.sweep(3200, 600, 0.16, { gain: 0.1, q: 3, attack: 0.005 });
    s.bell(2637, 0.5, { gain: 0.05, index: 1.4, ratio: 3.5, at: 0.03 });
    s.osc('sine', 70, 66, 0.4, { gain: 0.16, attack: 0.04 });
    return 0.55;
  });
  // the block: a hard slap on leather and a downward whip
  defineSfx('air.block', (s) => {
    s.noise(0.025, { type: 'bandpass', f0: 1600, q: 2, gain: 0.6, attack: 0.0005 });
    s.sweep(2600, 400, 0.18, { gain: 0.16, q: 2, at: 0.01 });
    s.osc('sine', 120, 50, 0.2, { gain: 0.35, at: 0.005 });
    return 0.24;
  });
  // a miss of the freeze: a soft puff
  defineSfx('air.whiff', (s) => { s.noise(0.12, { type: 'lowpass', f0: 700, gain: 0.06 }); return 0.14; });
  // the swish of a made fadeaway
  defineSfx('air.swish', (s) => { s.noise(0.18, { type: 'bandpass', f0: 4200, f1: 2600, q: 1.2, gain: 0.08, attack: 0.01 }); return 0.2; });
  // an aerial catch
  defineSfx('air.catch', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1500, q: 2.5, gain: 0.32, attack: 0.0006 }); return 0.05; });
  // the take: a quick snatch
  defineSfx('air.snatch', (s) => { s.noise(0.015, { type: 'bandpass', f0: 2200, q: 3, gain: 0.32, attack: 0.0006 }); s.sweep(2600, 900, 0.1, { gain: 0.07, q: 2, at: 0.01 }); return 0.13; });
  // the champion's chime (the Awakening, the trophy, the Flying Dunk's 3)
  defineSfx('air.chime', (s) => {
    s.bell(1568, 0.7, { gain: 0.05, index: 1.0, ratio: 2 });
    s.bell(2349, 0.6, { gain: 0.04, index: 0.8, ratio: 2, at: 0.07 });
    s.bell(3136, 0.5, { gain: 0.03, index: 0.7, ratio: 2, at: 0.14 });
    return 0.8;
  });
}
