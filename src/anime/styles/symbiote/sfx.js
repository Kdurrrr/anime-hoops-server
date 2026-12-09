// SYMBIOTE sounds (request 12 §12: heavy, wet, organic): a whip-lash for a tendril going out, a wet slap when it
// latches, a low stretch for a pull, a reel, a growl-like rumble (synth, no voice) and a deep distorted boom for the
// slam. All synthesized here (fx/sfx.js helpers): original sounds only. fx.js plays them only at positions the
// listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // a tendril going out: a low whip and a wet edge
  defineSfx('symbiote.lash', (s) => { s.sweep(1400, 300, 0.14, { gain: 0.09, q: 2 }); s.noise(0.1, { type: 'bandpass', f0: 900, f1: 400, q: 2, gain: 0.08, attack: 0.004 }); return 0.16; });
  // it latches: a wet slap
  defineSfx('symbiote.latch', (s) => { s.noise(0.04, { type: 'lowpass', f0: 1400, gain: 0.3, attack: 0.001 }); s.osc('sine', 140, 70, 0.12, { gain: 0.12 }); return 0.14; });
  // a pull / a swing: a long stretch, then the rush
  defineSfx('symbiote.stretch', (s) => { s.osc('sawtooth', 80, 160, 0.3, { gain: 0.04, lp: 500, attack: 0.05 }); s.noise(0.3, { type: 'bandpass', f0: 400, f1: 1300, q: 1.5, gain: 0.07, attack: 0.1 }); return 0.32; });
  defineSfx('symbiote.rush', (s) => { s.noise(0.25, { type: 'bandpass', f0: 600, f1: 1800, q: 1.2, gain: 0.08, attack: 0.02 }); return 0.26; });
  // the ball reeled in; a take
  defineSfx('symbiote.reel', (s) => { s.sweep(500, 1500, 0.18, { gain: 0.07, q: 2 }); return 0.2; });
  defineSfx('symbiote.take', (s) => { s.noise(0.03, { type: 'bandpass', f0: 1100, q: 2, gain: 0.3, attack: 0.0008 }); s.osc('sine', 220, 110, 0.1, { gain: 0.06 }); return 0.12; });
  // the dribble's dash, an evade, the stun
  defineSfx('symbiote.dash', (s) => { s.noise(0.22, { type: 'bandpass', f0: 500, f1: 1100, q: 1.3, gain: 0.08, attack: 0.02 }); s.osc('sine', 70, 55, 0.2, { gain: 0.06 }); return 0.24; });
  defineSfx('symbiote.curl', (s) => { s.noise(0.3, { type: 'bandpass', f0: 300, f1: 600, q: 3, gain: 0.05, attack: 0.08 }); return 0.32; });
  defineSfx('symbiote.evade', (s) => { s.sweep(300, 1200, 0.16, { gain: 0.08, q: 2 }); s.noise(0.05, { type: 'highpass', f0: 2000, gain: 0.08 }); return 0.18; });
  defineSfx('symbiote.stun', (s) => { s.osc('sawtooth', 90, 45, 0.35, { gain: 0.07, lp: 700 }); s.noise(0.05, { type: 'lowpass', f0: 1200, gain: 0.25, attack: 0.001 }); return 0.36; });
  // misses and refusals
  defineSfx('symbiote.miss', (s) => { s.sweep(600, 200, 0.14, { gain: 0.05, q: 1 }); return 0.15; });
  defineSfx('symbiote.fizzle', (s) => { s.osc('triangle', 220, 160, 0.1, { gain: 0.04 }); return 0.11; });
  // RAHHHHH: the roar (a rumble, no voice), a cut, the slam
  defineSfx('symbiote.roar', (s) => { s.osc('sawtooth', 55, 75, 0.5, { gain: 0.08, lp: 500, attack: 0.06 }); s.noise(0.5, { type: 'lowpass', f0: 600, f1: 250, gain: 0.1, attack: 0.05 }); return 0.52; });
  defineSfx('symbiote.cut', (s) => { s.noise(0.14, { type: 'bandpass', f0: 700, f1: 1600, q: 1.5, gain: 0.1, attack: 0.005 }); s.osc('sine', 90, 60, 0.1, { gain: 0.07 }); return 0.15; });
  defineSfx('symbiote.slam', (s) => {
    s.noise(0.02, { type: 'lowpass', f0: 2000, gain: 0.5, attack: 0.0005 });
    s.osc('sine', 85, 26, 0.7, { gain: 0.42 });
    s.osc('sawtooth', 60, 30, 0.5, { gain: 0.06, lp: 300 });
    s.noise(0.7, { type: 'lowpass', f0: 600, f1: 100, gain: 0.15, at: 0.02 });
    return 0.8;
  });
  // the Zone
  defineSfx('symbiote.zone', (s) => { s.osc('sine', 70, 110, 0.4, { gain: 0.08, attack: 0.1 }); s.noise(0.4, { type: 'lowpass', f0: 500, gain: 0.05, attack: 0.15 }); return 0.42; });
}
