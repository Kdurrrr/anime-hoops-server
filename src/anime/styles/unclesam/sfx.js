// UNCLE SAM sounds (request 13 s.15): a short original three-note brass call, the rhythmic beat of the blades above, the
// launcher's hollow thump (a cannon-shaped basketball prop: a soft air pop, never a gunshot), parchment, wings of light
// and a heavy slam. All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

// a brass note: a sawtooth through a low-pass with a soft attack and a square an octave down
function brass(s, f, { dur = 0.18, gain = 0.045, at = 0 } = {}) {
  s.osc('sawtooth', f, f, dur, { gain, lp: 1900, at, attack: 0.02 });
  s.osc('square', f / 2, f / 2, dur, { gain: gain * 0.3, lp: 900, at, attack: 0.02 });
  return at + dur;
}
// the hollow pop of the launcher prop: a short low air burst and a tube resonance
function pop(s, { gain = 0.4, at = 0 } = {}) {
  s.noise(0.06, { type: 'lowpass', f0: 900, gain, at, attack: 0.002 });
  s.osc('sine', 160, 70, 0.18, { gain: gain * 0.9, at, attack: 0.002 });
  s.osc('triangle', 520, 380, 0.1, { gain: gain * 0.15, at: at + 0.01 });
  return at + 0.2;
}

export function installSfx() {
  defineSfx('unclesam.step', (s) => { s.osc('square', 2600, 3200, 0.06, { gain: 0.03, lp: 4200 }); s.noise(0.02, { type: 'bandpass', f0: 1000, q: 2.2, gain: 0.4, at: 0.02 }); return 0.1; });
  // the Declaration: the parchment unrolled and the call
  defineSfx('unclesam.declare', (s) => { for (let i = 0; i < 4; i++) s.noise(0.03, { type: 'bandpass', f0: 3000 - i * 300, q: 2, gain: 0.1, at: i * 0.035 }); brass(s, 392, { at: 0.12 }); brass(s, 523, { at: 0.26, dur: 0.24 }); return 0.55; });
  // the wings of light opening, the glide
  defineSfx('unclesam.wings', (s) => { s.sweep(300, 1400, 0.25, { gain: 0.08, q: 1.2 }); s.bell(1568, 0.3, { gain: 0.03, index: 0.6, ratio: 2, at: 0.05 }); return 0.32; });
  defineSfx('unclesam.glide', (s) => { s.sweep(500, 2200, 0.45, { gain: 0.07, q: 1.4 }); s.noise(0.45, { type: 'bandpass', f0: 1400, q: 1, gain: 0.04, attack: 0.1 }); return 0.5; });
  defineSfx('unclesam.launch', (s) => { s.sweep(400, 2400, 0.22, { gain: 0.1, q: 1.6 }); s.osc('sine', 110, 60, 0.16, { gain: 0.3 }); return 0.24; });
  // the launcher: a metallic clack as the ball goes in, the hollow pop as it leaves
  defineSfx('unclesam.load', (s) => { s.noise(0.03, { type: 'bandpass', f0: 2400, q: 4, gain: 0.25, attack: 0.001 }); s.osc('triangle', 880, 660, 0.06, { gain: 0.05, at: 0.02 }); s.osc('sine', 140, 90, 0.1, { gain: 0.2, at: 0.05 }); return 0.18; });
  defineSfx('unclesam.fire', (s) => { pop(s, { gain: 0.5 }); s.sweep(800, 2800, 0.3, { gain: 0.06, q: 2, at: 0.04 }); brass(s, 659, { at: 0.08, dur: 0.14, gain: 0.03 }); return 0.4; });
  defineSfx('unclesam.cannon', (s) => { pop(s, { gain: 0.42 }); s.sweep(600, 1800, 0.2, { gain: 0.05, q: 2, at: 0.03 }); return 0.28; });
  // the slam: a deep boom with a bright crack
  defineSfx('unclesam.slam', (s) => {
    s.noise(0.04, { type: 'highpass', f0: 2600, gain: 0.5, attack: 0.0005 });
    s.osc('sine', 90, 30, 0.7, { gain: 0.8, attack: 0.003 });
    s.noise(0.6, { type: 'lowpass', f0: 500, f1: 180, gain: 0.2, attack: 0.01 });
    return 0.8;
  });
  defineSfx('unclesam.score', (s) => { brass(s, 523, { dur: 0.12 }); brass(s, 659, { dur: 0.12, at: 0.12 }); brass(s, 784, { dur: 0.3, at: 0.24 }); return 0.6; });
  // Freedom!: the call, the blades above, the gathering light, the strike from the sky
  defineSfx('unclesam.freedom', (s) => { brass(s, 392, { dur: 0.16 }); brass(s, 392, { dur: 0.1, at: 0.18 }); brass(s, 523, { dur: 0.16, at: 0.3 }); brass(s, 659, { dur: 0.4, at: 0.48 }); return 0.95; });
  defineSfx('unclesam.rotor', (s) => {
    for (let i = 0; i < 10; i++) { const g = Math.min(1, (i + 2) / 5) * (i > 6 ? (10 - i) / 3 : 1); s.noise(0.05, { type: 'lowpass', f0: 380, gain: 0.2 * g, at: i * 0.09, attack: 0.004 }); s.osc('sine', 70, 52, 0.06, { gain: 0.22 * g, at: i * 0.09 }); }
    return 0.95;
  });
  defineSfx('unclesam.charge', (s) => { s.osc('sine', 220, 660, 0.7, { gain: 0.06, attack: 0.15 }); s.sweep(500, 2600, 0.7, { gain: 0.05, q: 2 }); return 0.72; });
  defineSfx('unclesam.strike', (s) => { s.sweep(3200, 600, 0.4, { gain: 0.08, q: 1.5 }); s.noise(0.4, { type: 'highpass', f0: 3000, gain: 0.03 }); return 0.42; });
  defineSfx('unclesam.zone', (s) => { brass(s, 523, { dur: 0.14 }); brass(s, 784, { dur: 0.3, at: 0.14 }); s.bell(1046, 0.5, { gain: 0.03, index: 0.7, ratio: 2, at: 0.2 }); return 0.6; });
  defineSfx('unclesam.whiff', (s) => { s.noise(0.1, { type: 'lowpass', f0: 600, gain: 0.05 }); return 0.12; });
}
