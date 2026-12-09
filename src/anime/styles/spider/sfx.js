// SPIDER sounds (request 12 §11 "Sound": quick, springy, precise): a short web "thwip", a cloth-and-sneaker roll, a
// soft perception hum for the senses, a taut snap when a web pulls, a whoosh for a throw, a heavy boom for the slam.
// All synthesized here (fx/sfx.js helpers): original sounds only. fx.js plays them only at positions the listener
// can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the web: a quick bright thwip; the pull: a taut snap; the release: a short slack twang
  defineSfx('spider.web', (s) => { s.noise(0.05, { type: 'bandpass', f0: 3200, f1: 1800, q: 4, gain: 0.16, attack: 0.002 }); s.sweep(2600, 900, 0.08, { gain: 0.06, q: 3 }); return 0.1; });
  defineSfx('spider.snap', (s) => { s.noise(0.015, { type: 'highpass', f0: 3000, gain: 0.3, attack: 0.0004 }); s.osc('triangle', 520, 260, 0.08, { gain: 0.05 }); return 0.1; });
  defineSfx('spider.slack', (s) => { s.osc('triangle', 330, 180, 0.14, { gain: 0.04, lp: 1600 }); return 0.15; });
  // Roll Away: the tuck (a sneaker squeak), the roll (a cloth rush)
  defineSfx('spider.tuck', (s) => { s.osc('square', 1900, 2300, 0.05, { gain: 0.02, lp: 3000 }); return 0.06; });
  defineSfx('spider.roll', (s) => { s.noise(0.3, { type: 'bandpass', f0: 700, f1: 1500, q: 1.2, gain: 0.09, attack: 0.03 }); s.osc('sine', 90, 70, 0.25, { gain: 0.06 }); return 0.32; });
  // the senses: a soft rising hum (on), a quick tick (a ball close), the catch (a palm clap and a snap)
  defineSfx('spider.sense', (s) => { s.osc('sine', 660, 990, 0.3, { gain: 0.04, attack: 0.1 }); s.osc('sine', 1320, 1980, 0.3, { gain: 0.015, attack: 0.12 }); return 0.32; });
  defineSfx('spider.tick', (s) => { s.osc('sine', 2400, 2300, 0.03, { gain: 0.04 }); return 0.04; });
  defineSfx('spider.catch', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1600, q: 2, gain: 0.35, attack: 0.0006 }); s.noise(0.04, { type: 'bandpass', f0: 3000, f1: 1500, q: 4, gain: 0.12, at: 0.02 }); return 0.08; });
  // Say Hi / Teamwork: the yank up (a rising zip), the throw (a whoosh), the swipe
  defineSfx('spider.yank', (s) => { s.sweep(400, 2600, 0.25, { gain: 0.1, q: 2 }); s.noise(0.2, { type: 'bandpass', f0: 1200, f1: 3000, q: 2, gain: 0.05 }); return 0.28; });
  defineSfx('spider.throw', (s) => { s.sweep(500, 1800, 0.3, { gain: 0.1, q: 1.2, attack: 0.03 }); s.noise(0.35, { type: 'bandpass', f0: 800, f1: 1600, q: 1.2, gain: 0.07 }); return 0.38; });
  defineSfx('spider.swipe', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1800, gain: 0.3, attack: 0.0005 }); s.sweep(2200, 700, 0.1, { gain: 0.06, q: 2 }); return 0.12; });
  defineSfx('spider.miss', (s) => { s.noise(0.14, { type: 'lowpass', f0: 600, f1: 200, gain: 0.07, attack: 0.02 }); return 0.16; });
  // Catch: the flip (a doubled whoosh), the toss, the slam (a boom with a high crack)
  defineSfx('spider.flip', (s) => { s.sweep(300, 1400, 0.25, { gain: 0.08, q: 1.4 }); s.sweep(1400, 400, 0.25, { gain: 0.06, q: 1.4, at: 0.22 }); return 0.5; });
  defineSfx('spider.toss', (s) => { s.sweep(600, 1800, 0.18, { gain: 0.05, q: 2 }); return 0.2; });
  defineSfx('spider.land', (s) => {
    s.noise(0.02, { type: 'lowpass', f0: 2400, gain: 0.45, attack: 0.0005 });
    s.osc('sine', 110, 38, 0.45, { gain: 0.35 });
    s.noise(0.5, { type: 'lowpass', f0: 900, f1: 180, gain: 0.12, at: 0.02 });
    s.sweep(3200, 800, 0.18, { gain: 0.05, q: 2, at: 0.03 });
    return 0.6;
  });
  // the Zone: a bright double hum
  defineSfx('spider.zone', (s) => { s.osc('sine', 880, 1320, 0.4, { gain: 0.05, attack: 0.15 }); s.osc('sine', 1760, 2640, 0.4, { gain: 0.02, attack: 0.2 }); return 0.42; });
  defineSfx('spider.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 700, q: 1.5, gain: 0.08, attack: 0.01 }); return 0.12; });
}
