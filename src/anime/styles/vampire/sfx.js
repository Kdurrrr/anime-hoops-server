// VAMPIRE sounds (request 12 §14): theatrical and oppressive - a dry clock tick and a glassy snap for the skips, a
// rewinding swell for Go Back, a thin crystalline ring for the freeze contact, a heavy mechanical drop and boom for the
// road roller, and for Time Stop a sudden compression (a chord that stops dead), a low held hum while time is stopped
// and a gold-white release. All synthesized here (fx/sfx.js helpers): original sounds only, never a voice. fx.js plays
// them only at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the skips: a clock tick, a glassy fracture, a dry snap of air at the landing
  defineSfx('vampire.tick', (s) => { s.osc('square', 2600, 2500, 0.018, { gain: 0.03, lp: 4200 }); s.osc('square', 1900, 1850, 0.018, { gain: 0.025, lp: 4200, at: 0.06 }); return 0.09; });
  defineSfx('vampire.snap', (s) => { s.noise(0.02, { type: 'highpass', f0: 3000, gain: 0.3, attack: 0.0004 }); s.osc('triangle', 1400, 2600, 0.05, { gain: 0.04 }); s.osc('sine', 160, 70, 0.12, { gain: 0.12 }); return 0.14; });
  defineSfx('vampire.back', (s) => { s.sweep(2600, 400, 0.18, { gain: 0.05, q: 3 }); s.osc('sine', 240, 520, 0.16, { gain: 0.05 }); return 0.2; });
  // the freeze: a thin glassy ring at the contact, a soft held shimmer
  defineSfx('vampire.stance', (s) => { s.osc('sine', 880, 880, 0.3, { gain: 0.025, attack: 0.05 }); s.osc('sine', 1320, 1320, 0.3, { gain: 0.012, attack: 0.08 }); return 0.32; });
  defineSfx('vampire.crystal', (s) => { s.noise(0.015, { type: 'bandpass', f0: 5000, q: 4, gain: 0.25, attack: 0.0004 }); s.osc('sine', 2093, 2093, 0.45, { gain: 0.05 }); s.osc('sine', 3136, 3136, 0.35, { gain: 0.025 }); return 0.46; });
  defineSfx('vampire.grab', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1800, gain: 0.25, attack: 0.001 }); s.osc('sine', 300, 180, 0.08, { gain: 0.08 }); return 0.09; });
  // the road roller: a whistling fall, the heavy mechanical boom, debris, a creaking lift
  defineSfx('vampire.fall', (s) => { s.sweep(1800, 300, 0.6, { gain: 0.05, q: 3 }); s.noise(0.6, { type: 'lowpass', f0: 500, gain: 0.05, attack: 0.3 }); return 0.62; });
  defineSfx('vampire.boom', (s) => {
    s.noise(0.03, { type: 'lowpass', f0: 2400, gain: 0.6, attack: 0.0004 });
    s.osc('sine', 70, 28, 0.9, { gain: 0.42 });
    s.osc('square', 110, 60, 0.18, { gain: 0.06, lp: 600 });
    s.noise(0.8, { type: 'lowpass', f0: 1200, f1: 120, gain: 0.18, at: 0.02 });
    s.noise(0.3, { type: 'bandpass', f0: 2200, q: 1, gain: 0.06, at: 0.08 });
    return 0.95;
  });
  defineSfx('vampire.lift', (s) => { s.osc('sawtooth', 90, 130, 0.3, { gain: 0.03, lp: 700 }); s.noise(0.25, { type: 'bandpass', f0: 600, q: 2, gain: 0.04 }); return 0.32; });
  // Time Stop: the compression (a bright chord cut dead), the held hum, the release
  defineSfx('vampire.stop', (s) => {
    s.osc('sine', 392, 392, 0.22, { gain: 0.08, attack: 0.005 });
    s.osc('sine', 494, 494, 0.22, { gain: 0.06, attack: 0.005 });
    s.osc('sine', 587, 587, 0.22, { gain: 0.05, attack: 0.005 });
    s.noise(0.04, { type: 'highpass', f0: 3000, gain: 0.25, at: 0.21, attack: 0.0005 });
    s.osc('sine', 120, 40, 0.7, { gain: 0.3, at: 0.22 });
    return 0.95;
  });
  defineSfx('vampire.hum', (s) => { s.osc('sine', 55, 55, 1.2, { gain: 0.08, attack: 0.2 }); s.osc('sine', 82, 82, 1.2, { gain: 0.03, attack: 0.3 }); return 1.2; });
  defineSfx('vampire.mark', (s) => { s.osc('triangle', 1760, 1760, 0.06, { gain: 0.03 }); s.noise(0.02, { type: 'bandpass', f0: 4000, q: 3, gain: 0.05 }); return 0.07; });
  defineSfx('vampire.resume', (s) => { s.sweep(200, 3000, 0.35, { gain: 0.06, q: 2 }); s.osc('sine', 60, 140, 0.35, { gain: 0.14 }); s.noise(0.02, { type: 'highpass', f0: 2600, gain: 0.2, at: 0.33 }); return 0.4; });
  // the Awakening without the live layer; the Zone; a fizzle
  defineSfx('vampire.chime', (s) => { s.osc('sine', 523, 523, 0.8, { gain: 0.05, attack: 0.1 }); s.osc('sine', 659, 659, 0.8, { gain: 0.04, attack: 0.15 }); s.osc('sine', 784, 784, 0.8, { gain: 0.03, attack: 0.2 }); return 0.85; });
  defineSfx('vampire.pulse', (s) => { s.noise(0.02, { type: 'lowpass', f0: 2800, gain: 0.45, attack: 0.0005 }); s.osc('sine', 95, 32, 0.6, { gain: 0.34 }); s.noise(0.5, { type: 'lowpass', f0: 1400, f1: 160, gain: 0.12, at: 0.02 }); return 0.65; });
  defineSfx('vampire.zone', (s) => { s.osc('sine', 98, 147, 0.35, { gain: 0.1 }); s.osc('sine', 392, 392, 0.3, { gain: 0.02, attack: 0.05 }); return 0.36; });
  defineSfx('vampire.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 800, q: 1.5, gain: 0.07, attack: 0.01 }); return 0.12; });
}
