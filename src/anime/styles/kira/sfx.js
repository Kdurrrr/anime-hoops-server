// KIRA sounds (request 12 §15): quiet and deliberate - a pen scratch, a low pulse under a mark, a dry thud when a
// curse lands, a hard air rush for the drive, a rising warning before the strike, crackling for the New World.
// All synthesized here (fx/sfx.js helpers): original sounds only, never a voice. fx.js plays them only at positions
// the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // writing: the pen scratch, the mark landing on a target
  defineSfx('kira.write', (s) => { s.noise(0.12, { type: 'bandpass', f0: 2800, f1: 4200, q: 5, gain: 0.06, attack: 0.004 }); s.noise(0.08, { type: 'bandpass', f0: 3400, f1: 2400, q: 5, gain: 0.05, attack: 0.004, at: 0.13 }); return 0.22; });
  defineSfx('kira.mark', (s) => { s.osc('sine', 196, 147, 0.3, { gain: 0.06, attack: 0.01 }); s.osc('sine', 1245, 1245, 0.15, { gain: 0.02, at: 0.02 }); return 0.32; });
  // a knockdown and the curse landing
  defineSfx('kira.fall', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1600, gain: 0.3, attack: 0.0005 }); s.osc('sine', 110, 44, 0.3, { gain: 0.24 }); return 0.32; });
  defineSfx('kira.curse', (s) => { s.osc('sine', 98, 49, 0.45, { gain: 0.2 }); s.osc('sine', 311, 233, 0.4, { gain: 0.04, attack: 0.01 }); s.noise(0.05, { type: 'lowpass', f0: 1200, gain: 0.2, attack: 0.0005, at: 0.05 }); return 0.47; });
  // Heart Attack: a quiet pulse at each counted action, and the mark fading unused
  defineSfx('kira.tick', (s) => { s.osc('sine', 82, 60, 0.12, { gain: 0.16 }); s.osc('sine', 82, 60, 0.1, { gain: 0.1, at: 0.15 }); return 0.26; });
  defineSfx('kira.fade', (s) => { s.osc('sine', 330, 220, 0.3, { gain: 0.03, attack: 0.05 }); return 0.31; });
  // Death Drive: the compression and the rush
  defineSfx('kira.crouch', (s) => { s.sweep(1200, 300, 0.12, { gain: 0.05, q: 2 }); return 0.13; });
  defineSfx('kira.rush', (s) => { s.sweep(400, 3600, 0.3, { gain: 0.08, q: 1.4 }); s.osc('sine', 90, 60, 0.25, { gain: 0.1 }); return 0.32; });
  // Cause of Death: the rising warning, the strike
  defineSfx('kira.warn', (s) => { s.osc('square', 440, 466, 0.5, { gain: 0.025, attack: 0.05 }); s.sweep(200, 1600, 0.5, { gain: 0.04, q: 3 }); return 0.52; });
  defineSfx('kira.strike', (s) => { s.noise(0.04, { type: 'lowpass', f0: 2200, gain: 0.4, attack: 0.0004 }); s.osc('sine', 80, 30, 0.45, { gain: 0.34 }); s.noise(0.3, { type: 'lowpass', f0: 600, f1: 150, gain: 0.08, attack: 0.01, at: 0.04 }); return 0.5; });
  // New World: the dark court arriving, a trip
  defineSfx('kira.world', (s) => { s.osc('sine', 73, 55, 0.8, { gain: 0.12, attack: 0.1 }); s.noise(0.5, { type: 'highpass', f0: 3200, gain: 0.04, attack: 0.02, at: 0.1 }); return 0.82; });
  defineSfx('kira.trip', (s) => { s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.12, attack: 0.001 }); s.osc('sine', 140, 70, 0.15, { gain: 0.14, at: 0.03 }); return 0.18; });
  // Final Judgment: the freeze, the judgment
  defineSfx('kira.freeze', (s) => { s.sweep(3000, 200, 0.5, { gain: 0.06, q: 6 }); s.osc('sine', 98, 98, 0.6, { gain: 0.08, attack: 0.05 }); return 0.62; });
  defineSfx('kira.judgment', (s) => { s.osc('sine', 147, 147, 0.8, { gain: 0.06 }); s.osc('sine', 220, 220, 0.8, { gain: 0.04, at: 0.05 }); s.osc('sine', 311, 311, 0.7, { gain: 0.03, at: 0.1 }); return 0.85; });
  // Manipulator: the Zone, a forced dunk
  defineSfx('kira.zone', (s) => { s.osc('sine', 147, 220, 0.35, { gain: 0.05 }); s.sweep(400, 1400, 0.3, { gain: 0.03, q: 5 }); return 0.37; });
  defineSfx('kira.dunk', (s) => { s.noise(0.03, { type: 'lowpass', f0: 2000, gain: 0.3, attack: 0.0005 }); s.osc('sine', 120, 50, 0.3, { gain: 0.2 }); return 0.32; });
  // refusals, the Awakening's stand-in pulse
  defineSfx('kira.fizzle', (s) => { s.osc('sine', 220, 160, 0.12, { gain: 0.03 }); return 0.13; });
  defineSfx('kira.pulse', (s) => { s.noise(0.02, { type: 'highpass', f0: 2400, gain: 0.25, attack: 0.0004 }); s.osc('sine', 98, 32, 0.5, { gain: 0.26 }); return 0.52; });
}
