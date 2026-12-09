// GHOST sounds (request 12 §9 "Sound": cold, hollow, airy): a hollow whoosh for the dash, a ground rumble and rising
// moans of air for From the Dead, a soft lift-off and a snap back for Out of Body, a doubled release for the twin, a
// two-tone ring for the call. All synthesized here (fx/sfx.js helpers): original sounds only. fx.js plays them only
// at positions the listener can see.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // Ghost Dash: the body thins (a breath in), the dash (a hollow rushing whoosh), the cut (a short swish)
  defineSfx('ghost.thin', (s) => { s.noise(0.12, { type: 'bandpass', f0: 1800, f1: 3200, q: 3, gain: 0.06, attack: 0.08 }); return 0.14; });
  defineSfx('ghost.dash', (s) => {
    s.sweep(500, 2600, 0.36, { gain: 0.12, q: 1.4, attack: 0.04 });
    s.noise(0.4, { type: 'bandpass', f0: 900, f1: 1800, q: 1.2, gain: 0.08, attack: 0.02 });
    s.osc('sine', 330, 220, 0.3, { gain: 0.03 });
    return 0.42;
  });
  defineSfx('ghost.cut', (s) => { s.sweep(2400, 900, 0.12, { gain: 0.08, q: 2 }); return 0.14; });
  // From the Dead: a low rumble under the floor, a rising hollow moan of air, the grab (a dull knock), the sink
  defineSfx('ghost.rumble', (s) => { s.osc('sine', 46, 38, 0.6, { gain: 0.22, attack: 0.15 }); s.noise(0.6, { type: 'lowpass', f0: 220, gain: 0.08, attack: 0.2 }); return 0.65; });
  defineSfx('ghost.rise', (s) => {
    s.osc('triangle', 196, 330, 0.5, { gain: 0.04, attack: 0.25, lp: 1200 });
    s.osc('triangle', 147, 262, 0.5, { gain: 0.03, attack: 0.3, lp: 1000 });
    s.noise(0.5, { type: 'bandpass', f0: 700, f1: 1400, q: 4, gain: 0.04, attack: 0.3 });
    return 0.55;
  });
  defineSfx('ghost.grab', (s) => { s.noise(0.03, { type: 'lowpass', f0: 1400, gain: 0.35, attack: 0.0006 }); s.osc('sine', 120, 50, 0.18, { gain: 0.25 }); return 0.2; });
  defineSfx('ghost.sink', (s) => { s.sweep(1400, 200, 0.3, { gain: 0.05, q: 1.5 }); return 0.32; });
  defineSfx('ghost.miss', (s) => { s.noise(0.14, { type: 'lowpass', f0: 600, f1: 200, gain: 0.07, attack: 0.02 }); return 0.16; });
  // Out of Body: the lift-off (a hollow rising tone), the snap back (a reversed rush into a thud)
  defineSfx('ghost.leave', (s) => { s.sweep(300, 1800, 0.4, { gain: 0.08, q: 2, attack: 0.15 }); s.osc('sine', 220, 440, 0.4, { gain: 0.03, attack: 0.2 }); return 0.42; });
  defineSfx('ghost.return', (s) => { s.sweep(3000, 300, 0.18, { gain: 0.1, q: 1.4, attack: 0.12 }); s.osc('sine', 90, 45, 0.2, { gain: 0.25, at: 0.16 }); return 0.4; });
  // Phantom Twin: the split (an airy chord), the doubled release
  defineSfx('ghost.split', (s) => { s.bell(660, 0.3, { gain: 0.03, index: 0.6 }); s.bell(990, 0.3, { gain: 0.02, at: 0.04, index: 0.6 }); s.noise(0.2, { type: 'highpass', f0: 3000, gain: 0.03, attack: 0.1 }); return 0.34; });
  defineSfx('ghost.release', (s) => { s.noise(0.02, { type: 'bandpass', f0: 2000, q: 3, gain: 0.25, attack: 0.0005 }); s.noise(0.02, { type: 'bandpass', f0: 1700, q: 3, gain: 0.18, at: 0.05, attack: 0.0005 }); s.sweep(1800, 3600, 0.2, { gain: 0.05, q: 2 }); return 0.26; });
  // Incoming Call: the ring (two tones, four pulses), the pick-up, the take
  defineSfx('ghost.ring', (s) => {
    for (let i = 0; i < 4; i++) { s.osc('sine', 1180, 1175, 0.05, { gain: 0.05, at: i * 0.075 }); s.osc('sine', 1480, 1470, 0.05, { gain: 0.04, at: i * 0.075 + 0.0375 }); }
    return 0.32;
  });
  defineSfx('ghost.answer', (s) => { s.noise(0.015, { type: 'bandpass', f0: 2600, q: 4, gain: 0.2, attack: 0.0004 }); s.osc('square', 440, 430, 0.06, { gain: 0.02, lp: 1800 }); return 0.1; });
  defineSfx('ghost.take', (s) => { s.noise(0.02, { type: 'lowpass', f0: 1500, gain: 0.4, attack: 0.0005 }); s.sweep(3000, 500, 0.2, { gain: 0.08, at: 0.02, q: 2 }); s.osc('sine', 98, 49, 0.25, { gain: 0.18 }); return 0.3; });
  // Spooky: a cold swell on, a hiss on each dunk guard
  defineSfx('ghost.spooky', (s) => { s.sweep(200, 1600, 0.5, { gain: 0.08, q: 1.2, attack: 0.3 }); s.noise(0.5, { type: 'bandpass', f0: 2200, q: 3, gain: 0.03, attack: 0.3 }); return 0.55; });
  defineSfx('ghost.fizzle', (s) => { s.noise(0.1, { type: 'bandpass', f0: 700, q: 1.5, gain: 0.08, attack: 0.01 }); return 0.12; });
}
