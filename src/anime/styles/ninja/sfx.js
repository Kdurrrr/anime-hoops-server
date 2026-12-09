// NINJA sounds (request 13 s.19): smoke puffs, chakra whooshes, a glassy swirl, a block snap, a low sphere hum and
// burst. All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('ninja.puff', (s) => { s.noise(0.22, { type: 'bandpass', f0: 1200, f1: 500, q: 1.1, gain: 0.14, attack: 0.005 }); s.osc('sine', 160, 80, 0.12, { gain: 0.12 }); return 0.25; });
  defineSfx('ninja.burst', (s) => { s.sweep(400, 1800, 0.16, { gain: 0.1, q: 1.4, attack: 0.01 }); s.noise(0.08, { type: 'highpass', f0: 2000, gain: 0.08 }); return 0.18; });
  defineSfx('ninja.pop', (s) => { s.noise(0.12, { type: 'bandpass', f0: 900, q: 1.3, gain: 0.18, attack: 0.002 }); s.osc('sine', 220, 90, 0.1, { gain: 0.1 }); return 0.14; });
  defineSfx('ninja.swirl', (s) => { s.bell(1046, 0.3, { gain: 0.04, index: 1.6, ratio: 1.5 }); s.sweep(1800, 600, 0.25, { gain: 0.05, q: 3 }); return 0.32; });
  defineSfx('ninja.blink', (s) => { s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.25, attack: 0.0005 }); s.sweep(2400, 500, 0.1, { gain: 0.06, q: 2 }); return 0.12; });
  defineSfx('ninja.vortex', (s) => { s.noise(0.2, { type: 'bandpass', f0: 400, f1: 1600, q: 1.6, gain: 0.12, attack: 0.02 }); return 0.22; });
  defineSfx('ninja.block', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1400, q: 2, gain: 0.5, attack: 0.0005 }); s.osc('sine', 150, 60, 0.18, { gain: 0.35 }); return 0.2; });
  defineSfx('ninja.toss', (s) => { s.sweep(700, 2000, 0.2, { gain: 0.07, q: 2 }); return 0.22; });
  defineSfx('ninja.catch', (s) => { s.noise(0.025, { type: 'bandpass', f0: 1300, q: 2.2, gain: 0.45, attack: 0.0005 }); s.bell(1568, 0.2, { gain: 0.04, index: 0.8, ratio: 2 }); return 0.22; });
  defineSfx('ninja.run', (s) => { s.sweep(300, 900, 0.3, { gain: 0.05, q: 1.2, attack: 0.05 }); return 0.32; });
  defineSfx('ninja.slash', (s) => { s.noise(0.08, { type: 'highpass', f0: 2600, gain: 0.3, attack: 0.001 }); s.sweep(3000, 800, 0.12, { gain: 0.08, q: 2 }); return 0.14; });
  defineSfx('ninja.smash', (s) => { s.noise(0.04, { type: 'lowpass', f0: 900, gain: 0.5, attack: 0.001 }); s.osc('sine', 90, 35, 0.4, { gain: 0.6, attack: 0.003 }); return 0.42; });
  defineSfx('ninja.tails', (s) => { s.osc('sine', 82, 82, 0.8, { gain: 0.08, attack: 0.2 }); s.sweep(500, 1300, 0.6, { gain: 0.05, q: 1.2, attack: 0.15 }); return 0.85; });
  defineSfx('ninja.charge', (s) => { s.osc('sawtooth', 55, 110, 0.45, { gain: 0.05, lp: 600, attack: 0.1 }); s.noise(0.45, { type: 'bandpass', f0: 300, f1: 900, q: 2, gain: 0.07, attack: 0.1 }); return 0.48; });
  defineSfx('ninja.boom', (s) => { s.noise(0.05, { type: 'highpass', f0: 2000, gain: 0.4, attack: 0.0005 }); s.osc('sine', 80, 28, 0.7, { gain: 0.7, attack: 0.003 }); s.noise(0.6, { type: 'lowpass', f0: 700, f1: 200, gain: 0.2 }); return 0.75; });
  defineSfx('ninja.score', (s) => { s.bell(784, 0.35, { gain: 0.05, index: 1, ratio: 2 }); s.bell(1175, 0.4, { gain: 0.045, index: 1, ratio: 2, at: 0.08 }); return 0.5; });
  defineSfx('ninja.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
