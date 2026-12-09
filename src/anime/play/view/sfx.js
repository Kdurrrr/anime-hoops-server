// play/view/sfx.js - the sounds of ordinary basketball's big moments (A8; directive 07 §9.8, §10.4, §14.11, §17.5),
// original synthesis on the fx audio engine (fx/sfx.js helpers). The engine already plays the physical sounds (bounce,
// rim clang, board, net swish, steps) from main.js's ballFx; these are the anime accents layered on the play events.
//   play.steal   crisp possession change: a snatch of noise and a rising two-note blip
//   play.ankle   a dry crack, a low drop and a falling whoosh
//   play.block   a heavy palm slap on the ball: low thump + bright noise + a short metallic edge
//   play.swish   a soft airy net brush with a sparkle on top (a clean make)
//   play.rim     a short ringing rim accent (a make off the iron)
//   play.dunk    thud + rim ring + a little shatter of metal (the rim frame)
//   play.burst   the evasive dribble's short whoosh (quiet)
//   play.charge  a charge coming back (UI, quiet)
//   play.fail    a soft low blip for a refused action (UI, very quiet)
import { defineSfx } from '../../fx/index.js';

defineSfx('play.steal', (s) => {
  s.noise(0.035, { type: 'bandpass', f0: 2600, f1: 1400, q: 1.8, gain: 0.42 });
  s.osc('square', 660, 660, 0.045, { gain: 0.09, lp: 5000, at: 0.02 });
  s.osc('square', 990, 990, 0.08, { gain: 0.09, lp: 5000, at: 0.065 });
  s.osc('sine', 180, 90, 0.08, { gain: 0.25 });
  return 0.16;
});
defineSfx('play.ankle', (s) => {
  s.noise(0.02, { type: 'highpass', f0: 3800, gain: 0.5 });
  s.osc('square', 420, 160, 0.05, { gain: 0.08, lp: 3000 });
  s.osc('sine', 130, 45, 0.3, { gain: 0.55, at: 0.03 });
  s.sweep(1800, 300, 0.32, { gain: 0.18, at: 0.02 });
  return 0.38;
});
defineSfx('play.block', (s) => {
  s.osc('sine', 170, 50, 0.18, { gain: 0.65 });
  s.noise(0.06, { type: 'bandpass', f0: 1700, f1: 700, q: 1.2, gain: 0.55 });
  s.noise(0.02, { type: 'highpass', f0: 5000, gain: 0.3 });
  s.metal(520, 0.05, { gain: 0.04 });
  return 0.22;
});
defineSfx('play.swish', (s) => {
  s.sweep(5200, 1600, 0.22, { gain: 0.16, q: 1.4 });
  s.bell(2349, 0.35, { gain: 0.035, at: 0.06, index: 1 });
  return 0.4;
});
defineSfx('play.rim', (s) => {
  s.metal(610, 0.18, { gain: 0.06, hp: 1500 });
  s.bell(988, 0.3, { gain: 0.04, index: 2.5, ratio: 2.7 });
  return 0.32;
});
defineSfx('play.dunk', (s) => {
  s.osc('sine', 110, 38, 0.42, { gain: 0.8 });
  s.noise(0.1, { type: 'lowpass', f0: 900, f1: 250, gain: 0.45 });
  s.metal(480, 0.32, { gain: 0.08, hp: 1400 });
  for (let i = 0; i < 3; i++) s.metal(1200 + i * 700, 0.08, { gain: 0.03, at: 0.02 + i * 0.025, hp: 2400 });
  return 0.45;
});
defineSfx('play.burst', (s) => { s.sweep(500, 2400, 0.14, { gain: 0.16 }); return 0.16; });
defineSfx('play.charge', (s) => { s.osc('square', 1320, 1320, 0.04, { gain: 0.05, lp: 6000 }); s.osc('square', 1760, 1760, 0.07, { gain: 0.05, lp: 6000, at: 0.045 }); return 0.12; });
defineSfx('play.fail', (s) => { s.osc('triangle', 240, 180, 0.07, { gain: 0.12 }); return 0.08; });

export const SFX = Object.freeze(['play.steal', 'play.ankle', 'play.block', 'play.swish', 'play.rim', 'play.dunk', 'play.burst', 'play.charge', 'play.fail']);
