// STAR sounds (directive 10 s.7.2 "Star"): flame whooshes, a launch with real lift, a light-but-solid landing (an
// athlete, not GIANT's quake), the glass crack of the backboard, the falling roar of the meteor, a celestial chime for
// THE BRIGHTEST STAR. All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the crouch: a low coiled breath of fire gathering
  defineSfx('star.crouch', (s) => { s.noise(0.3, { type: 'lowpass', f0: 300, f1: 900, gain: 0.1, attack: 0.25 }); s.osc('sine', 90, 140, 0.3, { gain: 0.06, attack: 0.25 }); return 0.32; });
  // a flame whoosh: a rising band of noise, a little crackle on top
  defineSfx('star.whoosh', (s) => {
    s.sweep(350, 2600, 0.32, { gain: 0.16, q: 1.4, attack: 0.05 });
    s.noise(0.25, { type: 'highpass', f0: 3000, gain: 0.04, attack: 0.02 });
    s.osc('sawtooth', 110, 220, 0.18, { gain: 0.03, lp: 900 });
    return 0.34;
  });
  // ignition (Sprint, the advance, the Zone): a short flare
  defineSfx('star.ignite', (s) => { s.noise(0.05, { type: 'bandpass', f0: 1200, q: 2, gain: 0.25, attack: 0.002 }); s.sweep(600, 3200, 0.2, { gain: 0.1, q: 2, at: 0.02 }); return 0.24; });
  // a clean aerial catch: a firm slap and a bright tick
  defineSfx('star.catch', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1500, q: 2.5, gain: 0.35, attack: 0.0006 }); s.bell(1975, 0.16, { gain: 0.04, index: 0.6 }); return 0.18; });
  // the landing: solid and short (heels, a thump, a puff of dust), never a quake
  defineSfx('star.land', (s) => { s.osc('sine', 130, 60, 0.12, { gain: 0.22 }); s.noise(0.1, { type: 'lowpass', f0: 700, f1: 250, gain: 0.12 }); return 0.16; });
  // the contact steal / the stumble
  defineSfx('star.snatch', (s) => { s.noise(0.015, { type: 'bandpass', f0: 2200, q: 3, gain: 0.35, attack: 0.0006 }); s.sweep(2800, 900, 0.12, { gain: 0.08, q: 2, at: 0.01 }); return 0.16; });
  defineSfx('star.stumble', (s) => { s.osc('triangle', 300, 120, 0.25, { gain: 0.07 }); s.noise(0.12, { type: 'lowpass', f0: 600, gain: 0.1, at: 0.08 }); return 0.32; });
  // a crossover's squeak and bounce
  defineSfx('star.cross', (s) => { s.osc('sine', 160, 90, 0.07, { gain: 0.16 }); s.osc('square', 2400, 2100, 0.05, { gain: 0.02, at: 0.05, lp: 5000 }); return 0.12; });
  // the throw at the glass / a hard pass
  defineSfx('star.throw', (s) => { s.noise(0.01, { type: 'highpass', f0: 4000, gain: 0.3, attack: 0.0005 }); s.sweep(4000, 1400, 0.16, { gain: 0.12, q: 3 }); return 0.18; });
  // the glass: a bright crack, a ring of the board, a scatter of tiny fragments
  defineSfx('star.glass', (s) => {
    s.noise(0.015, { type: 'highpass', f0: 5000, gain: 0.45, attack: 0.0004 });
    s.bell(3520, 0.35, { gain: 0.05, index: 1.4 });
    s.bell(4699, 0.25, { gain: 0.03, at: 0.02, index: 1.2 });
    for (const t of [0.04, 0.07, 0.11, 0.16]) s.noise(0.008, { type: 'highpass', f0: 7000, gain: 0.1, at: t, attack: 0.0004 });
    return 0.4;
  });
  // the meteor's falling roar into the slam
  defineSfx('star.roar', (s) => { s.sweep(2400, 250, 0.45, { gain: 0.16, q: 0.9, attack: 0.1 }); s.noise(0.45, { type: 'lowpass', f0: 1800, f1: 300, gain: 0.08, attack: 0.15 }); s.osc('sawtooth', 70, 45, 0.4, { gain: 0.04, lp: 400, attack: 0.2 }); return 0.5; });
  // THE BRIGHTEST STAR: a celestial chime cluster over a rising fire bed
  defineSfx('star.chime', (s) => {
    s.sweep(200, 1400, 1.2, { gain: 0.08, q: 0.8, attack: 0.9 });
    for (const [f, a] of [[1568, 0.3], [2093, 0.45], [2637, 0.6], [3136, 0.8], [4186, 1.0]]) s.bell(f, 0.7, { gain: 0.035, at: a, index: 0.5 });
    return 1.7;
  });
  // a refusal / a miss: a small fizzle of embers
  defineSfx('star.fizzle', (s) => { s.noise(0.14, { type: 'highpass', f0: 2500, f1: 1200, gain: 0.06, attack: 0.01 }); s.osc('sine', 300, 200, 0.1, { gain: 0.03 }); return 0.16; });
}
