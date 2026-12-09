// JUDGEMENT sounds (request 12 §18): formal and heavy - a short wooden gavel knock, a deep boom on the slam, a dry
// electric crackle for the stun brackets, rolling thunder, a low courtroom hum for the trial and two distinct verdict
// chords. All synthesized here (fx/sfx.js helpers): original sounds only, never a voice. fx.js plays them only at
// positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the gavel: a short hard knock (wood on wood), and the heavy boom of a slam
  defineSfx('judgement.gavel', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1800, q: 3, gain: 0.35, attack: 0.0004 }); s.osc('sine', 330, 180, 0.12, { gain: 0.2 }); s.osc('sine', 110, 70, 0.2, { gain: 0.15, at: 0.01 }); return 0.22; });
  defineSfx('judgement.boom', (s) => { s.noise(0.04, { type: 'lowpass', f0: 2000, gain: 0.45, attack: 0.0004 }); s.osc('sine', 70, 28, 0.6, { gain: 0.4 }); s.noise(0.4, { type: 'lowpass', f0: 500, f1: 120, gain: 0.1, attack: 0.01, at: 0.05 }); return 0.62; });
  // the dribble's decisive beat, a knockdown
  defineSfx('judgement.tap', (s) => { s.osc('sine', 180, 120, 0.08, { gain: 0.16 }); s.noise(0.02, { type: 'highpass', f0: 2600, gain: 0.08, attack: 0.0005 }); return 0.1; });
  defineSfx('judgement.fall', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1500, gain: 0.3, attack: 0.0005 }); s.osc('sine', 100, 45, 0.28, { gain: 0.22 }); return 0.3; });
  // the swap: brackets snapping shut, the stun crackle
  defineSfx('judgement.bracket', (s) => { s.osc('square', 880, 1320, 0.06, { gain: 0.03 }); s.osc('square', 1320, 1760, 0.05, { gain: 0.025, at: 0.1 }); return 0.16; });
  defineSfx('judgement.stun', (s) => { s.noise(0.18, { type: 'highpass', f0: 3400, gain: 0.07, attack: 0.002 }); s.osc('sawtooth', 220, 180, 0.15, { gain: 0.03 }); return 0.2; });
  // the drive and the teleport
  defineSfx('judgement.step', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1400, q: 2, gain: 0.08, attack: 0.001 }); return 0.04; });
  defineSfx('judgement.rush', (s) => { s.sweep(500, 3000, 0.26, { gain: 0.07, q: 1.4 }); s.osc('sine', 100, 70, 0.2, { gain: 0.08 }); return 0.28; });
  defineSfx('judgement.blink', (s) => { s.sweep(2400, 600, 0.1, { gain: 0.05, q: 4 }); s.osc('sine', 660, 990, 0.06, { gain: 0.03 }); return 0.12; });
  // thunder: the charge, the strike
  defineSfx('judgement.charge', (s) => { s.sweep(200, 2600, 0.8, { gain: 0.05, q: 6 }); s.noise(0.8, { type: 'highpass', f0: 3000, gain: 0.03, attack: 0.3 }); return 0.82; });
  defineSfx('judgement.thunder', (s) => { s.noise(0.03, { type: 'highpass', f0: 2000, gain: 0.4, attack: 0.0003 }); s.noise(1.0, { type: 'lowpass', f0: 700, f1: 90, gain: 0.22, attack: 0.02, at: 0.03 }); s.osc('sine', 55, 30, 0.9, { gain: 0.3 }); return 1.05; });
  // the trial: the court hum, each vote, the two verdicts
  defineSfx('judgement.court', (s) => { s.osc('sine', 98, 98, 1.2, { gain: 0.06, attack: 0.2 }); s.osc('sine', 147, 147, 1.2, { gain: 0.03, attack: 0.3 }); return 1.25; });
  defineSfx('judgement.vote', (s) => { s.osc('triangle', 660, 660, 0.06, { gain: 0.04 }); return 0.07; });
  defineSfx('judgement.guilty', (s) => { s.osc('sine', 147, 147, 0.7, { gain: 0.08 }); s.osc('sine', 175, 175, 0.7, { gain: 0.05, at: 0.02 }); s.osc('sine', 220, 220, 0.6, { gain: 0.04, at: 0.04 }); return 0.75; });
  defineSfx('judgement.acquit', (s) => { s.osc('sine', 196, 196, 0.6, { gain: 0.06 }); s.osc('sine', 247, 247, 0.6, { gain: 0.04, at: 0.03 }); s.osc('sine', 294, 294, 0.5, { gain: 0.03, at: 0.06 }); return 0.65; });
  // the Zone: on, a punishment
  defineSfx('judgement.zone', (s) => { s.osc('sine', 147, 196, 0.35, { gain: 0.05 }); s.sweep(400, 1200, 0.3, { gain: 0.03, q: 5 }); return 0.37; });
  defineSfx('judgement.punish', (s) => { s.noise(0.03, { type: 'highpass', f0: 2400, gain: 0.3, attack: 0.0004 }); s.osc('sine', 90, 40, 0.4, { gain: 0.25 }); return 0.42; });
  defineSfx('judgement.fizzle', (s) => { s.osc('sine', 220, 160, 0.12, { gain: 0.03 }); return 0.13; });
}
