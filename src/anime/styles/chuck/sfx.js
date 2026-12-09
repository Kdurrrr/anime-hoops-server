// CHUCK sounds (request 11 §10 "Sound": confident, cocky, warm): a fire whoosh for the heat, a crisp swish, a dry
// clank for the brick, quick squeaks and rubber slaps for the crossovers, a sloppy bounce for the fumble, a hollow
// bonk (no injury sound) for the ball on his head. All synthesized here (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // Heat Check: the heat gathering (a soft warm swell), the hop (an air push), the release (a bright flick)
  defineSfx('chuck.heat', (s) => { s.noise(0.16, { type: 'bandpass', f0: 600, f1: 1800, q: 1.2, gain: 0.08, attack: 0.08 }); s.osc('sine', 220, 330, 0.16, { gain: 0.04, attack: 0.1 }); return 0.18; });
  defineSfx('chuck.hop', (s) => { s.sweep(500, 1600, 0.18, { gain: 0.08, q: 1.1 }); s.osc('sine', 120, 70, 0.08, { gain: 0.12, at: 0.28 }); return 0.36; });
  defineSfx('chuck.flick', (s) => { s.noise(0.03, { type: 'highpass', f0: 2800, gain: 0.12, attack: 0.001 }); s.osc('triangle', 880, 1320, 0.07, { gain: 0.04 }); return 0.1; });
  // the made Heat Check: a fire whoosh up and a clean swish; the range stack: a rising warm chime per stack
  defineSfx('chuck.make', (s, o = {}) => {
    s.sweep(300, 2400, 0.3, { gain: 0.1, q: 0.8, attack: 0.04 });
    s.noise(0.18, { type: 'highpass', f0: 3500, f1: 6000, gain: 0.06, at: 0.05, attack: 0.02 });
    const n = Math.max(1, o.n | 0);
    for (let i = 0; i < n; i++) s.bell(523 * Math.pow(1.26, i), 0.2, { gain: 0.025, at: 0.08 + i * 0.06, index: 0.6 });
    return 0.4;
  });
  // cooled off: a hiss of steam dropping
  defineSfx('chuck.cool', (s) => { s.noise(0.3, { type: 'bandpass', f0: 2400, f1: 500, q: 1.5, gain: 0.06, attack: 0.02 }); return 0.32; });
  // the block of a Heat Check: the energy snaps
  defineSfx('chuck.snuff', (s) => { s.noise(0.04, { type: 'lowpass', f0: 1400, gain: 0.25, attack: 0.0006 }); s.sweep(1800, 300, 0.12, { gain: 0.06, q: 2 }); return 0.16; });
  // Dribble King: the rubber slap and the sneaker squeak of each crossover
  defineSfx('chuck.slap', (s, o = {}) => { const k = o.k ?? 1; s.osc('sine', 150 * k, 80, 0.06, { gain: 0.18 }); s.noise(0.02, { type: 'lowpass', f0: 900, gain: 0.12, attack: 0.0006 }); return 0.08; });
  defineSfx('chuck.squeak', (s, o = {}) => { const f = o.f ?? 1900; s.osc('square', f, f * 1.15, 0.05, { gain: 0.025, lp: 4200 }); return 0.06; });
  // the winning burst and the defender's fall; the fumble's sloppy bounce and the dazed ring
  defineSfx('chuck.burst', (s) => { s.sweep(400, 2200, 0.2, { gain: 0.09, q: 1 }); s.osc('sine', 90, 45, 0.18, { gain: 0.22, at: 0.06 }); return 0.26; });
  defineSfx('chuck.fumble', (s) => {
    s.osc('sine', 170, 110, 0.09, { gain: 0.2 }); s.osc('sine', 150, 90, 0.08, { gain: 0.12, at: 0.16 }); s.osc('sine', 140, 80, 0.07, { gain: 0.07, at: 0.28 });
    s.osc('triangle', 400, 250, 0.2, { gain: 0.03, at: 0.02 });
    return 0.36;
  });
  defineSfx('chuck.daze', (s) => { s.osc('sine', 988, 930, 0.35, { gain: 0.02 }); s.osc('sine', 1046, 990, 0.35, { gain: 0.016 }); return 0.36; });
  // Let Me Cook!: the lock (a sizzle onset), the fast crosses, the give-up (a drop), the sure shot (a big warm whoosh),
  // the brick (a dry clank) and the bonk (a hollow comedic knock - no injury sound)
  defineSfx('chuck.sizzle', (s, o = {}) => { const d = o.dur ?? 0.5; s.noise(d, { type: 'highpass', f0: 3000, f1: 5000, gain: 0.04, attack: 0.05 }); s.osc('sawtooth', 110, 130, d, { gain: 0.025, lp: 700, attack: 0.1 }); return d; });
  defineSfx('chuck.giveUp', (s) => { s.osc('sine', 220, 55, 0.4, { gain: 0.14 }); s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.1, at: 0.25 }); return 0.45; });
  defineSfx('chuck.swish', (s) => { s.noise(0.22, { type: 'bandpass', f0: 5000, f1: 3000, q: 1.2, gain: 0.12, attack: 0.01 }); s.bell(784, 0.3, { gain: 0.03, at: 0.05, index: 0.4 }); return 0.36; });
  defineSfx('chuck.clank', (s) => { s.bell(523, 0.35, { gain: 0.12, index: 3.2 }); s.bell(415, 0.3, { gain: 0.06, at: 0.01, index: 2.4 }); s.noise(0.02, { type: 'highpass', f0: 2000, gain: 0.2, attack: 0.0004 }); return 0.4; });
  defineSfx('chuck.bonk', (s) => { s.osc('sine', 330, 160, 0.12, { gain: 0.2 }); s.osc('square', 660, 300, 0.05, { gain: 0.03, lp: 2000 }); return 0.16; });
  // the Awakening: a low heat bed, a gas-flame ignition, the gold title hit
  defineSfx('chuck.ignite', (s) => { s.sweep(200, 3000, 0.5, { gain: 0.12, q: 0.7, attack: 0.3 }); s.noise(0.6, { type: 'lowpass', f0: 900, f1: 2400, gain: 0.08, attack: 0.25 }); return 0.7; });
  defineSfx('chuck.bed', (s, o = {}) => { const d = o.dur ?? 2.4; s.osc('sawtooth', 55, 62, d, { gain: 0.05, lp: 500, attack: d * 0.3 }); s.noise(d, { type: 'bandpass', f0: 800, q: 0.8, gain: 0.03, attack: d * 0.4 }); return d; });
  defineSfx('chuck.title', (s) => { s.osc('sine', 82, 41, 0.5, { gain: 0.3 }); s.bell(659, 0.5, { gain: 0.05, at: 0.02, index: 1 }); s.noise(0.05, { type: 'lowpass', f0: 2000, gain: 0.2, attack: 0.0005 }); return 0.6; });
}
