// live/sound.js - the live cinematics' sound: original synthesized layers (fx/sfx.js recipes), one recipe per phase of
// a cinematic so a cue stays in step with the picture: anticipation (low, sparse), accumulation (rising), climax (a
// transient + a body + a tail) and aftermath (texture). Everything goes through the fx master and its compressor.
import { defineSfx } from '../fx/sfx.js';

let done = false;
export function installLiveSfx() {
  if (done) return; done = true;

  // ---------------------------------------------------------------- GIANT: weight. Sub, rock, pressure.
  defineSfx('live.giant.thrum', (s) => {
    s.osc('sine', 44, 38, 1.2, { gain: 0.5, attack: 0.5 });
    s.osc('sawtooth', 55, 49, 1.2, { gain: 0.07, attack: 0.6, lp: 220 });
    s.noise(1.2, { type: 'lowpass', f0: 140, f1: 260, gain: 0.16, attack: 0.7 });
    return 1.3;
  });
  defineSfx('live.giant.pulse', (s) => {
    s.osc('sine', 70, 34, 0.28, { gain: 0.6, attack: 0.012 });
    s.noise(0.18, { type: 'lowpass', f0: 220, f1: 90, gain: 0.2, attack: 0.02 });
    s.sweep(1800, 300, 0.24, { gain: 0.05, q: 3 });
    return 0.32;
  });
  defineSfx('live.giant.bloom', (s) => {
    s.noise(0.03, { type: 'highpass', f0: 5200, gain: 0.5, attack: 0.001 });
    s.crackle(0.45, { rate: 70, gain: 0.26, f0: 3400 });
    s.osc('square', 880, 220, 0.3, { gain: 0.06, lp: 2600 });
    s.osc('sine', 150, 60, 0.4, { gain: 0.3 });
    return 0.5;
  });
  defineSfx('live.giant.rise', (s) => {
    s.sweep(180, 2400, 0.46, { gain: 0.2, q: 2, attack: 0.36 });
    s.osc('sine', 52, 150, 0.46, { gain: 0.3, attack: 0.3 });
    s.osc('sawtooth', 70, 210, 0.46, { gain: 0.05, attack: 0.36, lp: 900 });
    return 0.5;
  });
  defineSfx('live.giant.stomp', (s) => {
    s.noise(0.04, { type: 'highpass', f0: 2600, gain: 0.7, attack: 0.001 });                     // the crack
    s.osc('sine', 96, 26, 1.1, { gain: 1.0, attack: 0.004 });                                     // the boom
    s.osc('triangle', 150, 42, 0.4, { gain: 0.5, attack: 0.003 });                                // the body
    s.noise(0.9, { type: 'lowpass', f0: 520, f1: 90, gain: 0.5, attack: 0.008 });                 // rubble
    s.noise(0.5, { type: 'bandpass', f0: 1400, f1: 300, q: 1.2, gain: 0.22, attack: 0.01 });
    s.crackle(0.8, { rate: 42, gain: 0.2, f0: 1100, at: 0.1 });                                   // pieces landing
    s.metal(190, 0.5, { gain: 0.04, at: 0.02 });
    return 1.3;
  });
  defineSfx('live.giant.after', (s) => {
    s.osc('sine', 58, 30, 0.6, { gain: 0.5, attack: 0.01 });
    s.noise(0.7, { type: 'lowpass', f0: 300, f1: 100, gain: 0.2 });
    s.crackle(0.9, { rate: 26, gain: 0.14, f0: 900, at: 0.15 });
    const h = s.osc('sawtooth', 55, 55, 1.2, { gain: 0.05, attack: 0.3, lp: 320 }); s.trem(h, 9, 0.6);
    return 1.3;
  });

  // ---------------------------------------------------------------- FLASH: speed. Whine, zips, one thunderclap.
  defineSfx('live.flash.charge', (s) => {
    s.osc('sine', 380, 2600, 0.7, { gain: 0.1, attack: 0.5 });
    s.osc('square', 190, 1300, 0.7, { gain: 0.025, attack: 0.5, lp: 3000 });
    s.crackle(0.7, { rate: 90, gain: 0.16, f0: 4200 });
    return 0.75;
  });
  defineSfx('live.flash.zip', (s) => {
    s.noise(0.07, { type: 'bandpass', f0: 5200, f1: 900, q: 1.4, gain: 0.42, attack: 0.002 });
    s.osc('square', 2600, 700, 0.06, { gain: 0.06, lp: 5000 });
    s.noise(0.012, { type: 'highpass', f0: 6500, gain: 0.4, attack: 0.0005 });
    s.osc('sine', 110, 60, 0.09, { gain: 0.25 });
    return 0.12;
  });
  defineSfx('live.flash.hush', (s) => { s.osc('sine', 52, 44, 0.22, { gain: 0.3, attack: 0.05 }); s.sweep(2400, 500, 0.2, { gain: 0.04, q: 4 }); return 0.25; });
  defineSfx('live.flash.strike', (s) => {
    s.noise(0.035, { type: 'highpass', f0: 3000, gain: 0.9, attack: 0.0005 });
    s.noise(0.7, { type: 'lowpass', f0: 3200, f1: 160, gain: 0.5, attack: 0.004 });
    s.osc('sine', 130, 34, 0.6, { gain: 0.8, attack: 0.003 });
    s.osc('square', 1900, 300, 0.12, { gain: 0.1, lp: 4500 });
    s.crackle(0.7, { rate: 110, gain: 0.26, f0: 3800, at: 0.03 });
    return 0.9;
  });
  defineSfx('live.flash.buzz', (s) => {
    const h = s.osc('square', 118, 126, 0.9, { gain: 0.05, attack: 0.05, lp: 1100 }); s.trem(h, 44, 0.8);
    s.crackle(0.9, { rate: 60, gain: 0.14, f0: 4600 });
    s.bell(2093, 0.5, { gain: 0.05, index: 1.2, at: 0.05 });
    return 1.0;
  });

  // ---------------------------------------------------------------- PHANTOM: absence. Air, a bell, almost nothing.
  defineSfx('live.phantom.hush', (s) => {
    s.sweep(2600, 320, 1.0, { gain: 0.1, q: 1.6, attack: 0.5 });
    s.osc('sine', 196, 98, 1.0, { gain: 0.1, attack: 0.5 });
    return 1.1;
  });
  defineSfx('live.phantom.dome', (s) => {
    s.bell(660, 0.9, { gain: 0.12, index: 1.4, ratio: 2 });
    s.bell(990, 0.8, { gain: 0.07, index: 1.1, ratio: 2, at: 0.06 });
    s.sweep(300, 2200, 0.6, { gain: 0.07, q: 3, attack: 0.5 });
    return 1.0;
  });
  defineSfx('live.phantom.bounce', (s) => { s.osc('sine', 118, 62, 0.13, { gain: 0.3, attack: 0.003 }); s.noise(0.02, { type: 'lowpass', f0: 900, gain: 0.1 }); return 0.16; });
  defineSfx('live.phantom.cut', (s) => { s.noise(0.008, { type: 'highpass', f0: 7000, gain: 0.3, attack: 0.0005 }); s.osc('sine', 60, 40, 0.12, { gain: 0.3 }); return 0.14; });
  defineSfx('live.phantom.appear', (s) => {
    s.sweep(380, 3400, 0.22, { gain: 0.16, q: 2.4, attack: 0.2 });
    s.bell(1320, 1.0, { gain: 0.1, index: 1.3, ratio: 2, at: 0.2 });
    s.bell(1980, 1.1, { gain: 0.07, index: 1.1, ratio: 2, at: 0.24 });
    s.bell(2640, 1.2, { gain: 0.05, index: 1.0, ratio: 2, at: 0.29 });
    s.osc('sine', 74, 48, 0.5, { gain: 0.4, attack: 0.01, at: 0.2 });
    s.noise(0.7, { type: 'bandpass', f0: 1800, f1: 600, q: 0.8, gain: 0.08, attack: 0.1, at: 0.2 });
    return 1.5;
  });
  defineSfx('live.phantom.mist', (s) => { s.noise(1.3, { type: 'bandpass', f0: 800, f1: 1300, q: 0.7, gain: 0.07, attack: 0.5 }); s.osc('sine', 392, 388, 1.3, { gain: 0.03, attack: 0.6 }); return 1.4; });

  // ---------------------------------------------------------------- EMPEROR: authority. A held chord, a decree.
  defineSfx('live.emperor.flash', (s) => { s.noise(0.09, { type: 'highpass', f0: 4200, gain: 0.4, attack: 0.001 }); s.bell(2200, 0.4, { gain: 0.08, index: 1.2 }); s.osc('sine', 80, 40, 0.3, { gain: 0.45 }); return 0.45; });
  defineSfx('live.emperor.pad', (s) => {
    for (const [f, g2] of [[73.4, 0.3], [110, 0.2], [146.8, 0.14], [220, 0.07]]) s.osc('sine', f, f, 1.5, { gain: g2, attack: 0.6 });
    s.osc('sawtooth', 73.4, 73.4, 1.5, { gain: 0.035, attack: 0.8, lp: 500 });
    return 1.6;
  });
  defineSfx('live.emperor.line', (s) => { s.metal(1500, 0.05, { gain: 0.05 }); s.osc('sine', 1760, 1760, 0.08, { gain: 0.04 }); return 0.1; });
  defineSfx('live.emperor.lock', (s) => { s.bell(880, 0.5, { gain: 0.12, index: 1.6 }); s.noise(0.01, { type: 'highpass', f0: 5000, gain: 0.3, attack: 0.0005 }); s.osc('sine', 110, 70, 0.14, { gain: 0.3 }); return 0.5; });
  defineSfx('live.emperor.decree', (s) => {
    s.sweep(4600, 420, 0.2, { gain: 0.3, q: 2, attack: 0.01 });
    s.osc('sawtooth', 220, 104, 0.45, { gain: 0.1, lp: 1800 });
    s.osc('sine', 86, 36, 0.7, { gain: 0.8, attack: 0.004 });
    s.metal(820, 0.4, { gain: 0.06 });
    s.noise(0.5, { type: 'lowpass', f0: 800, f1: 150, gain: 0.2, attack: 0.01 });
    return 0.9;
  });
  defineSfx('live.emperor.crown', (s) => { [523.3, 784, 1046.5].forEach((f, i) => s.bell(f, 1.0, { gain: 0.07, index: 1.2, ratio: 2, at: i * 0.09 })); s.osc('sine', 73.4, 73.4, 0.9, { gain: 0.2, attack: 0.2 }); return 1.3; });
}
