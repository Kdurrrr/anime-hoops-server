// SKARP sounds (request 13 s.18 "Audio"): a sharp electrical crack, a low thump under it, a quick crackle; the clap a
// hard double report; PapayaVision a warm click. All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the charge: a fast rising whine of current with crackle ticks
  defineSfx('skarp.charge', (s) => { s.sweep(300, 2400, 0.12, { gain: 0.06, q: 2 }); for (let i = 0; i < 4; i++) s.noise(0.006, { type: 'highpass', f0: 5000, gain: 0.12, at: 0.01 + i * 0.025 }); return 0.14; });
  // a thin zip of a burst
  defineSfx('skarp.zip', (s) => { s.sweep(1800, 600, 0.09, { gain: 0.08, q: 3 }); s.noise(0.04, { type: 'highpass', f0: 4000, gain: 0.08 }); return 0.1; });
  // the crack: a hard broadband snap, the low thump under it, then the crackle tail
  defineSfx('skarp.crack', (s) => {
    s.noise(0.02, { type: 'highpass', f0: 2500, gain: 0.6, attack: 0.0004 });
    s.osc('sine', 110, 45, 0.18, { gain: 0.45 });
    for (let i = 0; i < 7; i++) s.noise(0.005, { type: 'highpass', f0: 4500, gain: 0.18 - i * 0.02, at: 0.03 + i * 0.022 + (i % 3) * 0.007 });
    return 0.22;
  });
  // the dash: a long tearing streak
  defineSfx('skarp.dash', (s) => { s.sweep(2600, 500, 0.28, { gain: 0.08, q: 1.5 }); s.noise(0.28, { type: 'bandpass', f0: 3000, q: 1.2, gain: 0.05, attack: 0.01 }); s.osc('sine', 90, 50, 0.12, { gain: 0.3, at: 0.02 }); return 0.3; });
  // the clap: two reports close together, a deep thump and a long crackle
  defineSfx('skarp.clap', (s) => {
    s.noise(0.025, { type: 'bandpass', f0: 1800, q: 1, gain: 0.7, attack: 0.0003 });
    s.noise(0.02, { type: 'highpass', f0: 3000, gain: 0.5, attack: 0.0003, at: 0.045 });
    s.osc('sine', 80, 35, 0.3, { gain: 0.55 });
    for (let i = 0; i < 10; i++) s.noise(0.005, { type: 'highpass', f0: 5000, gain: 0.14, at: 0.06 + i * 0.03 + (i % 2) * 0.009 });
    return 0.4;
  });
  // the thunder: a low roll with a crack on top (a basket, the clap's path)
  defineSfx('skarp.thunder', (s) => { s.noise(0.015, { type: 'highpass', f0: 2500, gain: 0.45, attack: 0.0004 }); s.noise(0.6, { type: 'lowpass', f0: 380, gain: 0.12, attack: 0.02 }); s.osc('sine', 70, 40, 0.4, { gain: 0.3 }); return 0.65; });
  defineSfx('skarp.fizzle', (s) => { s.noise(0.12, { type: 'highpass', f0: 3500, gain: 0.05 }); s.sweep(900, 300, 0.1, { gain: 0.04, q: 2 }); return 0.14; });
  // PapayaVision: a warm swell, and the click of a lock
  defineSfx('skarp.papaya', (s) => { s.bell(523, 0.4, { gain: 0.05, index: 0.5, ratio: 2 }); s.bell(784, 0.45, { gain: 0.05, index: 0.5, ratio: 2, at: 0.08 }); s.sweep(400, 1200, 0.3, { gain: 0.04, q: 1.5 }); return 0.55; });
  defineSfx('skarp.click', (s) => { s.noise(0.008, { type: 'bandpass', f0: 2400, q: 3, gain: 0.4, attack: 0.0003 }); s.bell(1318, 0.15, { gain: 0.03, index: 0.6, ratio: 2, at: 0.01 }); return 0.18; });
}
