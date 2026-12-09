// JOHNNY sounds (request 12 §19, §38 "rotation, wormholes, golden spin"): a rising swirl for a wormhole opening and a
// falling one for its closing, short spatial pops for the dribble's transitions, a suction and a bell for the ball
// through the wormhole, a low rumble underground and a bright crack for the emergence, a tightening whirr for the
// spin round the ball, dull hoofbeat thumps for the launch (abstract: no animal sound), a golden swell for the
// presence and a bright chord for the score. All synthesized here (fx/sfx.js helpers): original sounds only, never a
// voice. fx.js plays them only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the wormhole: opening (a rising swirl with a beating pair), closing (the reverse)
  defineSfx('johnny.open', (s) => { s.sweep(300, 1600, 0.2, { gain: 0.05, q: 5 }); s.osc('sine', 392, 784, 0.2, { gain: 0.035, attack: 0.02 }); s.osc('sine', 398, 796, 0.2, { gain: 0.03, attack: 0.02 }); return 0.22; });
  defineSfx('johnny.close', (s) => { s.sweep(1600, 300, 0.16, { gain: 0.04, q: 5 }); s.osc('sine', 784, 392, 0.16, { gain: 0.025 }); return 0.17; });
  // Wormhole Dribble: the transitions, the knockdown
  defineSfx('johnny.hop', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1800, q: 3, gain: 0.2, attack: 0.0005 }); s.osc('sine', 880, 330, 0.08, { gain: 0.04 }); return 0.09; });
  defineSfx('johnny.knock', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2200, gain: 0.35, attack: 0.0005 }); s.osc('sine', 140, 55, 0.25, { gain: 0.22 }); return 0.27; });
  // Wormhole Pass: the ball sucked in, out at the receiver
  defineSfx('johnny.through', (s) => { s.sweep(2400, 500, 0.2, { gain: 0.05, q: 4 }); s.noise(0.15, { type: 'bandpass', f0: 900, f1: 200, q: 2, gain: 0.06 }); return 0.22; });
  defineSfx('johnny.out', (s) => { s.sweep(500, 2400, 0.12, { gain: 0.045, q: 4 }); s.osc('sine', 1175, 1175, 0.2, { gain: 0.03, at: 0.04 }); s.osc('sine', 1568, 1568, 0.16, { gain: 0.02, at: 0.06 }); return 0.24; });
  // Underground Wormhole / Emerge
  defineSfx('johnny.sink', (s) => { s.sweep(900, 150, 0.3, { gain: 0.05, q: 3 }); s.osc('sine', 110, 55, 0.35, { gain: 0.12 }); return 0.36; });
  defineSfx('johnny.rise', (s) => { s.sweep(150, 1400, 0.18, { gain: 0.05, q: 3 }); s.noise(0.02, { type: 'highpass', f0: 3500, gain: 0.15, at: 0.15 }); return 0.2; });
  defineSfx('johnny.steal', (s) => { s.noise(0.02, { type: 'bandpass', f0: 2600, q: 2, gain: 0.3, attack: 0.0005 }); s.osc('sine', 1047, 1568, 0.12, { gain: 0.04 }); return 0.14; });
  // Wormhole Shot: the spin tightening round the ball, the release
  defineSfx('johnny.spin', (s) => { s.sweep(600, 2400, 0.16, { gain: 0.04, q: 8 }); s.osc('triangle', 660, 990, 0.16, { gain: 0.02 }); return 0.17; });
  defineSfx('johnny.release', (s) => { s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.18, attack: 0.001 }); s.osc('sine', 1319, 1319, 0.18, { gain: 0.03 }); return 0.2; });
  // Horse Launch: dull alternating thumps (abstract hoofbeats), the fling, the landing pressure
  defineSfx('johnny.hoof', (s) => { s.osc('sine', 120, 70, 0.07, { gain: 0.18 }); s.noise(0.02, { type: 'lowpass', f0: 900, gain: 0.12 }); s.osc('sine', 110, 65, 0.07, { gain: 0.15, at: 0.09 }); s.noise(0.02, { type: 'lowpass', f0: 900, gain: 0.1, at: 0.09 }); return 0.17; });
  defineSfx('johnny.launch', (s) => { s.noise(0.3, { type: 'bandpass', f0: 700, f1: 2400, q: 1.2, gain: 0.12, attack: 0.02 }); s.osc('sine', 220, 440, 0.25, { gain: 0.04 }); return 0.32; });
  defineSfx('johnny.land', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1800, gain: 0.35, attack: 0.0005 }); s.osc('sine', 90, 38, 0.4, { gain: 0.3 }); return 0.42; });
  // Tusk Dribble
  defineSfx('johnny.tusk', (s) => { s.sweep(400, 3000, 0.45, { gain: 0.06, q: 6 }); s.noise(0.5, { type: 'bandpass', f0: 1200, f1: 3000, q: 1.5, gain: 0.09, attack: 0.03 }); s.osc('sine', 196, 392, 0.45, { gain: 0.05 }); return 0.52; });
  // CHIMIMIN!: the presence, a deflection off it
  defineSfx('johnny.chim', (s) => { s.osc('sine', 523, 523, 0.5, { gain: 0.05, attack: 0.08 }); s.osc('sine', 659, 659, 0.5, { gain: 0.04, attack: 0.12 }); s.osc('sine', 847, 847, 0.45, { gain: 0.03, attack: 0.16 }); s.sweep(400, 1600, 0.3, { gain: 0.03, q: 6 }); return 0.55; });
  defineSfx('johnny.deflect', (s) => { s.noise(0.02, { type: 'lowpass', f0: 3000, gain: 0.4, attack: 0.0004 }); s.osc('sine', 260, 110, 0.18, { gain: 0.16 }); s.osc('sine', 1568, 1568, 0.22, { gain: 0.02, at: 0.02 }); return 0.24; });
  // Golden Rotation: the swell, the release core, the score
  defineSfx('johnny.gold', (s) => { s.sweep(200, 1800, 0.6, { gain: 0.05, q: 4 }); s.osc('sine', 262, 524, 0.6, { gain: 0.05, attack: 0.1 }); s.osc('sine', 392, 784, 0.6, { gain: 0.03, attack: 0.15 }); return 0.62; });
  defineSfx('johnny.score', (s) => { s.osc('sine', 523, 523, 0.7, { gain: 0.05 }); s.osc('sine', 659, 659, 0.7, { gain: 0.04, at: 0.04 }); s.osc('sine', 784, 784, 0.7, { gain: 0.035, at: 0.08 }); s.osc('sine', 1047, 1047, 0.6, { gain: 0.03, at: 0.12 }); return 0.85; });
  // GoldenSpin: a stack (a little higher every stack: the caller passes v), the Zone, a fizzle
  defineSfx('johnny.stack', (s) => { s.osc('sine', 988, 1319, 0.14, { gain: 0.04 }); s.osc('sine', 1319, 1760, 0.12, { gain: 0.025, at: 0.03 }); return 0.16; });
  defineSfx('johnny.zone', (s) => { s.osc('sine', 392, 523, 0.35, { gain: 0.06 }); s.sweep(500, 2000, 0.3, { gain: 0.03, q: 6 }); return 0.36; });
  defineSfx('johnny.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 900, q: 1.5, gain: 0.07, attack: 0.01 }); return 0.12; });
  // the Awakening without the live layer
  defineSfx('johnny.chime', (s) => { s.osc('sine', 523, 523, 0.8, { gain: 0.05, attack: 0.1 }); s.osc('sine', 847, 847, 0.8, { gain: 0.035, attack: 0.15 }); s.osc('sine', 1370, 1370, 0.8, { gain: 0.02, attack: 0.2 }); return 0.85; });
  defineSfx('johnny.pulse', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2800, gain: 0.45, attack: 0.0005 }); s.osc('sine', 100, 34, 0.6, { gain: 0.32 }); s.osc('sine', 1319, 1319, 0.4, { gain: 0.02, at: 0.03 }); return 0.65; });
}
