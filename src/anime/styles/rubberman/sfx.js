// RUBBERMAN sounds (request 12 §13): springy and playful - a rubbery boing for the stretch, a wet snap for the
// retraction, a slap, a gear clunk, soft rhythmic drum hits for the rings and the Liberation, a deep boom for the
// Drums slam. All synthesized here (fx/sfx.js helpers): original sounds only. fx.js plays them only at positions the
// listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the stretch: a rising rubbery boing; the snap back: a quick falling twang with a slap of air
  defineSfx('rubberman.stretch', (s) => { s.osc('triangle', 180, 620, 0.16, { gain: 0.09, lp: 2400 }); s.osc('sine', 90, 260, 0.16, { gain: 0.06 }); s.noise(0.08, { type: 'bandpass', f0: 900, f1: 2200, q: 1.5, gain: 0.05 }); return 0.18; });
  defineSfx('rubberman.snap', (s) => { s.osc('triangle', 700, 160, 0.12, { gain: 0.08, lp: 2600 }); s.noise(0.02, { type: 'highpass', f0: 2600, gain: 0.18, attack: 0.0005 }); return 0.14; });
  defineSfx('rubberman.wobble', (s) => { s.osc('sine', 240, 180, 0.22, { gain: 0.05 }); s.osc('sine', 250, 300, 0.22, { gain: 0.03, at: 0.05 }); return 0.26; });
  // contact: a palm on the ball (a bright clap)
  defineSfx('rubberman.grab', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1700, q: 2, gain: 0.35, attack: 0.0006 }); s.osc('sine', 300, 180, 0.08, { gain: 0.06 }); return 0.09; });
  // Gum Slap: a wide whoosh then a sharp slap
  defineSfx('rubberman.whoosh', (s) => { s.noise(0.22, { type: 'bandpass', f0: 500, f1: 1800, q: 1.3, gain: 0.09, attack: 0.03 }); return 0.24; });
  defineSfx('rubberman.slap', (s) => { s.noise(0.03, { type: 'lowpass', f0: 3000, gain: 0.45, attack: 0.0004 }); s.osc('triangle', 420, 200, 0.06, { gain: 0.05 }); return 0.07; });
  // the gears: defense a low clunk, offense a bright lift
  defineSfx('rubberman.gearDef', (s) => { s.osc('sine', 120, 70, 0.18, { gain: 0.14 }); s.noise(0.04, { type: 'lowpass', f0: 800, gain: 0.12, attack: 0.002 }); return 0.2; });
  defineSfx('rubberman.gearOff', (s) => { s.osc('triangle', 520, 1040, 0.16, { gain: 0.05, lp: 3000 }); s.osc('sine', 1040, 1560, 0.2, { gain: 0.03, at: 0.05 }); return 0.24; });
  // Observe: a calm soft ring; a dodge: a quick rubbery skid
  defineSfx('rubberman.calm', (s) => { s.osc('sine', 520, 520, 0.4, { gain: 0.035, attack: 0.12 }); s.osc('sine', 780, 780, 0.4, { gain: 0.015, attack: 0.15 }); return 0.42; });
  defineSfx('rubberman.dodge', (s) => { s.osc('square', 1800, 2400, 0.05, { gain: 0.02, lp: 3200 }); s.osc('triangle', 300, 520, 0.1, { gain: 0.05, lp: 2000 }); return 0.11; });
  // Undetermined Shot: the toss, the punch (a crack and a whip)
  defineSfx('rubberman.toss', (s) => { s.sweep(500, 1300, 0.16, { gain: 0.05, q: 2 }); return 0.18; });
  defineSfx('rubberman.punch', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2600, gain: 0.5, attack: 0.0004 }); s.osc('sine', 160, 60, 0.18, { gain: 0.2 }); s.sweep(2400, 600, 0.14, { gain: 0.06, q: 2, at: 0.01 }); return 0.2; });
  // the rings: a soft drum per ring (the next one higher), a miss (a dull thud and a falling tone)
  defineSfx('rubberman.drum', (s) => { s.osc('sine', 150, 60, 0.18, { gain: 0.22 }); s.noise(0.03, { type: 'bandpass', f0: 900, q: 1.4, gain: 0.08, attack: 0.001 }); return 0.2; });
  defineSfx('rubberman.tick', (s) => { s.osc('sine', 1600, 1500, 0.03, { gain: 0.03 }); return 0.04; });
  defineSfx('rubberman.fail', (s) => { s.osc('triangle', 420, 140, 0.3, { gain: 0.06, lp: 1600 }); s.noise(0.2, { type: 'lowpass', f0: 500, f1: 150, gain: 0.06 }); return 0.32; });
  // the Liberation wave: a drum roll into a wide boom
  defineSfx('rubberman.wave', (s) => {
    for (let i = 0; i < 4; i++) s.osc('sine', 140, 70, 0.08, { gain: 0.12, at: i * 0.05 });
    s.osc('sine', 90, 32, 0.6, { gain: 0.32, at: 0.2 });
    s.noise(0.6, { type: 'lowpass', f0: 1200, f1: 150, gain: 0.12, at: 0.2 });
    return 0.8;
  });
  // Drums: the throw at the glass, the board bang, the bound, the slam boom with the final drum
  defineSfx('rubberman.throw', (s) => { s.sweep(400, 1600, 0.22, { gain: 0.08, q: 1.3 }); return 0.24; });
  defineSfx('rubberman.board', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1200, q: 1.2, gain: 0.3, attack: 0.0005 }); s.osc('triangle', 220, 160, 0.12, { gain: 0.06 }); return 0.14; });
  defineSfx('rubberman.boom', (s) => {
    s.noise(0.02, { type: 'lowpass', f0: 2600, gain: 0.5, attack: 0.0005 });
    s.osc('sine', 100, 32, 0.6, { gain: 0.4 });
    s.osc('sine', 150, 60, 0.18, { gain: 0.2, at: 0.06 });
    s.noise(0.7, { type: 'lowpass', f0: 1000, f1: 150, gain: 0.14, at: 0.02 });
    return 0.8;
  });
  // the Zone: a springy double boing; its extra stun: a short sting
  defineSfx('rubberman.zone', (s) => { s.osc('triangle', 200, 600, 0.18, { gain: 0.05, lp: 2400 }); s.osc('triangle', 300, 900, 0.18, { gain: 0.04, lp: 2400, at: 0.12 }); return 0.32; });
  defineSfx('rubberman.sting', (s) => { s.osc('square', 900, 400, 0.12, { gain: 0.03, lp: 2400 }); s.noise(0.05, { type: 'highpass', f0: 2000, gain: 0.08 }); return 0.13; });
  defineSfx('rubberman.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 700, q: 1.5, gain: 0.08, attack: 0.01 }); return 0.12; });
}
