// SKARP sounds (request 13 s.18 "Audio"): a sharp electrical crack, a low thump under it, a quick crackle; the clap a
// hard double report; PapayaVision a warm click. All synthesized (fx/sfx.js helpers): original sounds only.
// (q14) The timbre family is BODY PERCUSSION UNDER CURRENT: dry, close, no tonal sweetener - a real skin slap at the
// slap's contact, a real hand clap at the Thunder Clap's flash, a dull foot thud with a spark tick at every burst's
// plant, and a dry mains buzz while Rumble and Flash is open; each sits on the electrical crack of its event.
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
  // (q14) the slap's contact: a flat, close skin slap (a short mid band burst with a body thump), the crack follows
  defineSfx('skarp.slapHit', (s) => {
    s.noise(0.018, { type: 'bandpass', f0: 1400, q: 0.9, gain: 0.75, attack: 0.0004 });
    s.noise(0.01, { type: 'highpass', f0: 3800, gain: 0.35, attack: 0.0003, at: 0.002 });
    s.osc('sine', 180, 90, 0.07, { gain: 0.3 });
    return 0.1;
  });
  // (q14) the hands meeting: a real clap is a few micro-bursts a couple of ms apart, mid band, then a short room tail
  defineSfx('skarp.handclap', (s) => {
    for (let i = 0; i < 3; i++) s.noise(0.009, { type: 'bandpass', f0: 1100 + i * 180, q: 1.4, gain: 0.55 - i * 0.12, attack: 0.0003, at: i * 0.006 });
    s.noise(0.08, { type: 'bandpass', f0: 1300, q: 0.8, gain: 0.08, attack: 0.002, at: 0.02 });
    return 0.12;
  });
  // (q14) a plant at speed: a dull foot thud and one bright spark tick on top
  defineSfx('skarp.plant', (s) => { s.osc('sine', 140, 55, 0.06, { gain: 0.28 }); s.noise(0.012, { type: 'lowpass', f0: 600, gain: 0.25 }); s.noise(0.004, { type: 'highpass', f0: 6500, gain: 0.2, at: 0.008 }); return 0.08; });
  // (q14) Rumble and Flash open: a dry mains buzz with two ticks, short (it answers the drive's end)
  defineSfx('skarp.static', (s) => { s.osc('sawtooth', 100, 98, 0.22, { gain: 0.035, lp: 2400, attack: 0.01 }); s.osc('square', 200, 200, 0.18, { gain: 0.012, lp: 1800, at: 0.02 }); s.noise(0.005, { type: 'highpass', f0: 5000, gain: 0.15, at: 0.05 }); s.noise(0.005, { type: 'highpass', f0: 5000, gain: 0.12, at: 0.13 }); return 0.24; });
  defineSfx('skarp.click', (s) => { s.noise(0.008, { type: 'bandpass', f0: 2400, q: 3, gain: 0.4, attack: 0.0003 }); s.bell(1318, 0.15, { gain: 0.03, index: 0.6, ratio: 2, at: 0.01 }); return 0.18; });
}
