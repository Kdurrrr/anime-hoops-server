// BASKETBALL GOD sounds (request 11 §21: thunderous, golden, spectacular): a heavy floor boom per Reverse Dunk
// dribble that grows each beat, a whip for the Shammgod's pull-back and a scuff on the cut, a rising roar for the
// flight over heaven, an engine rumble and a horn-like chord for the Jeep, a metal bank off its roof, a bright crack of
// gold lightning (noise and oscillators only - never a voice). All synthesized here (fx/sfx.js helpers): original
// sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  defineSfx('basketballgod.drib1', (s) => { s.osc('sine', 80, 46, 0.2, { gain: 0.22 }); s.noise(0.08, { type: 'lowpass', f0: 600, gain: 0.08, attack: 0.002 }); return 0.22; });
  defineSfx('basketballgod.drib2', (s) => { s.osc('sine', 74, 40, 0.24, { gain: 0.28 }); s.noise(0.1, { type: 'lowpass', f0: 700, gain: 0.11, attack: 0.002 }); return 0.26; });
  defineSfx('basketballgod.drib3', (s) => { s.osc('sine', 68, 34, 0.28, { gain: 0.34 }); s.noise(0.14, { type: 'lowpass', f0: 900, gain: 0.14, attack: 0.002 }); s.bell(660, 0.2, { gain: 0.02, index: 2 }); return 0.3; });
  defineSfx('basketballgod.drib4', (s) => { s.osc('sine', 60, 26, 0.36, { gain: 0.42 }); s.noise(0.2, { type: 'lowpass', f0: 1000, gain: 0.18, attack: 0.002 }); return 0.38; });
  defineSfx('basketballgod.boom', (s) => { s.osc('sine', 62, 22, 0.8, { gain: 0.45 }); s.noise(0.45, { type: 'lowpass', f0: 900, gain: 0.24, attack: 0.002 }); s.bell(523, 0.5, { gain: 0.03, index: 2.6 }); return 0.82; });
  defineSfx('basketballgod.whip', (s) => { s.noise(0.12, { type: 'bandpass', f0: 2400, f1: 700, q: 1.6, gain: 0.12, attack: 0.004 }); s.osc('triangle', 880, 440, 0.1, { gain: 0.03 }); return 0.14; });
  defineSfx('basketballgod.scuff', (s) => { s.noise(0.1, { type: 'highpass', f0: 2600, gain: 0.08, attack: 0.002 }); s.osc('square', 1400, 1100, 0.05, { gain: 0.02 }); return 0.12; });
  defineSfx('basketballgod.rise', (s) => { s.osc('sawtooth', 90, 360, 0.9, { gain: 0.05, lp: 1600, attack: 0.1 }); s.noise(0.9, { type: 'bandpass', f0: 500, f1: 2200, q: 1.2, gain: 0.06, attack: 0.2 }); return 0.95; });
  defineSfx('basketballgod.engine', (s) => { s.osc('sawtooth', 38, 62, 0.9, { gain: 0.07, lp: 320, attack: 0.08 }); s.osc('square', 76, 124, 0.9, { gain: 0.025, lp: 500, attack: 0.08 }); s.noise(0.8, { type: 'lowpass', f0: 380, gain: 0.07, attack: 0.1 }); return 0.95; });
  defineSfx('basketballgod.horn', (s) => { s.osc('square', 392, 392, 0.28, { gain: 0.03, lp: 1800 }); s.osc('square', 494, 494, 0.28, { gain: 0.025, lp: 1800 }); return 0.3; });
  defineSfx('basketballgod.bank', (s) => { s.bell(784, 0.3, { gain: 0.05, index: 3 }); s.noise(0.06, { type: 'highpass', f0: 1800, gain: 0.1, attack: 0.001 }); s.osc('sine', 160, 90, 0.14, { gain: 0.1 }); return 0.32; });
  defineSfx('basketballgod.zap', (s) => { s.noise(0.18, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.001 }); s.osc('sawtooth', 1200, 300, 0.16, { gain: 0.03, lp: 4000 }); return 0.2; });
  defineSfx('basketballgod.swish', (s) => { s.noise(0.22, { type: 'bandpass', f0: 3000, f1: 1600, q: 1.2, gain: 0.08, attack: 0.01 }); s.bell(988, 0.35, { gain: 0.03, index: 1.6 }); return 0.38; });
}
