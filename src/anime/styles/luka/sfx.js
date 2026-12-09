// LUKA sounds (request 12 §23): basketball first - hard dribble thumps, sneaker squeaks on every plant, the snap of a
// crossover, the soft release of a floater, the crisp hiss of a pass and the floor thud of a bounce pass. The time
// effects are restrained: a falling tape-slow warble for Illusion, a quick rising rewind for the return, a dull grey
// "drop" when the court loses its colour. All synthesized here (fx/sfx.js helpers): original sounds only, never a voice.
// fx.js plays them only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the footwork: a dribble thump, a sneaker squeak, the crossover snap, a hop
  defineSfx('luka.dribble', (s) => { s.osc('sine', 120, 70, 0.09, { gain: 0.22 }); s.noise(0.025, { type: 'lowpass', f0: 1400, gain: 0.14, attack: 0.0005 }); return 0.1; });
  defineSfx('luka.squeak', (s) => { s.osc('square', 2100, 2600, 0.06, { gain: 0.03, attack: 0.004 }); s.osc('sine', 3200, 3900, 0.05, { gain: 0.025, at: 0.01 }); return 0.07; });
  defineSfx('luka.cross', (s) => { s.osc('sine', 140, 80, 0.07, { gain: 0.2 }); s.noise(0.04, { type: 'bandpass', f0: 2400, f1: 900, q: 2, gain: 0.08, attack: 0.002 }); s.osc('sine', 130, 75, 0.07, { gain: 0.16, at: 0.08 }); return 0.16; });
  defineSfx('luka.hop', (s) => { s.noise(0.05, { type: 'bandpass', f0: 900, f1: 400, q: 1.5, gain: 0.08, attack: 0.002 }); s.osc('sine', 95, 60, 0.08, { gain: 0.12, at: 0.06 }); return 0.15; });
  // the grade: the court losing its colour (a low muted drop), and getting it back
  defineSfx('luka.grey', (s) => { s.osc('sine', 330, 165, 0.35, { gain: 0.05, attack: 0.02 }); s.noise(0.3, { type: 'lowpass', f0: 600, f1: 200, gain: 0.04, attack: 0.03 }); return 0.36; });
  defineSfx('luka.color', (s) => { s.osc('sine', 165, 330, 0.25, { gain: 0.04, attack: 0.05 }); return 0.26; });
  // knockdowns: a body on the floor, and the small gold sting under it
  defineSfx('luka.knock', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1800, gain: 0.3, attack: 0.0005 }); s.osc('sine', 120, 48, 0.28, { gain: 0.24 }); s.osc('sine', 1319, 1319, 0.12, { gain: 0.02, at: 0.02 }); return 0.3; });
  // shots: the release (a clean flick), the floater's soft touch, the shot fake
  defineSfx('luka.release', (s) => { s.noise(0.05, { type: 'highpass', f0: 2800, gain: 0.14, attack: 0.001 }); s.osc('sine', 988, 1319, 0.12, { gain: 0.025 }); return 0.14; });
  defineSfx('luka.float', (s) => { s.noise(0.08, { type: 'bandpass', f0: 1800, f1: 3200, q: 2, gain: 0.07, attack: 0.01 }); s.osc('sine', 784, 1175, 0.25, { gain: 0.025, attack: 0.03 }); return 0.27; });
  defineSfx('luka.fake', (s) => { s.noise(0.06, { type: 'bandpass', f0: 1200, f1: 2200, q: 1.5, gain: 0.06, attack: 0.01 }); return 0.07; });
  // the drive: a rising rush with dribble thumps under it
  defineSfx('luka.drive', (s) => { s.sweep(500, 2600, 0.35, { gain: 0.06, q: 1.6 }); s.osc('sine', 120, 70, 0.08, { gain: 0.18 }); s.osc('sine', 120, 70, 0.08, { gain: 0.16, at: 0.14 }); s.osc('sine', 120, 70, 0.08, { gain: 0.14, at: 0.27 }); return 0.38; });
  // passes: a crisp hiss, the rocket, the floor bounce, the reception
  defineSfx('luka.pass', (s) => { s.sweep(2800, 1200, 0.16, { gain: 0.06, q: 3 }); return 0.17; });
  defineSfx('luka.rocket', (s) => { s.sweep(3600, 900, 0.3, { gain: 0.08, q: 2 }); s.osc('sine', 220, 110, 0.2, { gain: 0.08 }); return 0.32; });
  defineSfx('luka.bounce', (s) => { s.osc('sine', 150, 70, 0.12, { gain: 0.3 }); s.noise(0.02, { type: 'lowpass', f0: 2400, gain: 0.25, attack: 0.0004 }); s.osc('sine', 1568, 1568, 0.1, { gain: 0.02, at: 0.01 }); return 0.14; });
  defineSfx('luka.catch', (s) => { s.noise(0.02, { type: 'lowpass', f0: 1600, gain: 0.25, attack: 0.0005 }); s.osc('sine', 1047, 1568, 0.12, { gain: 0.03, at: 0.01 }); return 0.14; });
  // Luka Illusion: a falling tape-slow warble; the return: a quick rising rewind sweep
  defineSfx('luka.illusion', (s) => { s.osc('sine', 660, 330, 0.6, { gain: 0.05, attack: 0.04 }); s.osc('sine', 668, 322, 0.6, { gain: 0.04, attack: 0.04 }); s.sweep(2400, 400, 0.5, { gain: 0.04, q: 4 }); return 0.62; });
  defineSfx('luka.restore', (s) => { s.sweep(300, 3000, 0.28, { gain: 0.06, q: 4 }); s.osc('sine', 330, 660, 0.25, { gain: 0.04 }); return 0.3; });
  // Luka Trick, a steal, Luka Vision's read and its score
  defineSfx('luka.trick', (s) => { s.osc('square', 2200, 2700, 0.05, { gain: 0.025 }); s.osc('square', 2000, 2500, 0.05, { gain: 0.025, at: 0.12 }); s.osc('sine', 130, 75, 0.07, { gain: 0.18, at: 0.05 }); s.osc('sine', 130, 75, 0.07, { gain: 0.16, at: 0.18 }); return 0.26; });
  defineSfx('luka.steal', (s) => { s.noise(0.02, { type: 'bandpass', f0: 2600, q: 2, gain: 0.3, attack: 0.0005 }); s.osc('sine', 988, 1480, 0.12, { gain: 0.04 }); return 0.14; });
  defineSfx('luka.vision', (s) => { s.osc('sine', 392, 392, 0.7, { gain: 0.04, attack: 0.15 }); s.osc('sine', 587, 587, 0.7, { gain: 0.03, attack: 0.2 }); s.sweep(400, 1800, 0.5, { gain: 0.03, q: 6 }); return 0.72; });
  defineSfx('luka.score', (s) => { s.osc('sine', 523, 523, 0.6, { gain: 0.05 }); s.osc('sine', 659, 659, 0.6, { gain: 0.04, at: 0.05 }); s.osc('sine', 988, 988, 0.5, { gain: 0.03, at: 0.1 }); return 0.7; });
  // Luka Magic: the Zone, a push-stun, a refusal
  defineSfx('luka.zone', (s) => { s.osc('sine', 392, 587, 0.3, { gain: 0.05 }); s.sweep(600, 2000, 0.3, { gain: 0.03, q: 5 }); return 0.32; });
  defineSfx('luka.push', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2000, gain: 0.25, attack: 0.0005 }); s.osc('sine', 180, 90, 0.12, { gain: 0.14 }); return 0.14; });
  defineSfx('luka.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 900, q: 1.5, gain: 0.06, attack: 0.01 }); return 0.12; });
  // the Awakening without the live layer
  defineSfx('luka.chime', (s) => { s.osc('sine', 392, 392, 0.8, { gain: 0.05, attack: 0.1 }); s.osc('sine', 587, 587, 0.8, { gain: 0.035, attack: 0.15 }); s.osc('sine', 988, 988, 0.8, { gain: 0.02, attack: 0.2 }); return 0.85; });
  defineSfx('luka.pulse', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2800, gain: 0.4, attack: 0.0005 }); s.osc('sine', 100, 34, 0.55, { gain: 0.3 }); s.osc('sine', 1175, 1175, 0.4, { gain: 0.02, at: 0.03 }); return 0.6; });
}
