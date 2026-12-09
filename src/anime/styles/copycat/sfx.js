// COPYCAT sounds (directive 08 s.6.2 "crystalline, glassy, mirrored"): glass pings and shimmering bells, a rising
// scan, the absorb's inward sweep, glassy steps, a bright burst, the menu's chime, the chain's beats and the awakening.
// All synthesized here (fx/sfx.js helpers): original sounds only. The timeline cues of Perfect Copy and Copy Chain
// (copycat.awaken.*, copycat.ult.*) reach these through cine.js.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // Copy: the frame lands and the scan bands cross him - a rising glassy shimmer
  defineSfx('copycat.scan', (s) => {
    s.bell(1568, 0.25, { gain: 0.05, index: 2.2 });
    s.sweep(1200, 5200, 0.2, { gain: 0.14, q: 4 });
    s.osc('triangle', 880, 1760, 0.18, { gain: 0.04, at: 0.02 });
    return 0.3;
  });
  // the absorption: shards pulled inward (a falling sweep) into a bright two-bell chord
  defineSfx('copycat.absorb', (s) => {
    s.sweep(6400, 900, 0.14, { gain: 0.2, q: 3 });
    s.noise(0.02, { type: 'highpass', f0: 6000, gain: 0.25, at: 0.13, attack: 0.0006 });
    s.bell(2093, 0.45, { gain: 0.08, at: 0.14, index: 1.8 });
    s.bell(3136, 0.4, { gain: 0.05, at: 0.17, index: 1.4 });
    return 0.6;
  });
  // a copy fading / a refusal: a glass note bending down
  defineSfx('copycat.fade', (s) => { s.osc('triangle', 1400, 700, 0.18, { gain: 0.05 }); s.bell(1046, 0.2, { gain: 0.03, index: 3 }); return 0.22; });
  // Flowstep's steps: a squeak and a glass tick (opts.pitch)
  defineSfx('copycat.step', (s) => {
    s.osc('triangle', 2200, 1600, 0.04, { gain: 0.06 });
    s.noise(0.02, { type: 'highpass', f0: 5200, gain: 0.25, attack: 0.0006 });
    s.bell(2637, 0.12, { gain: 0.035, at: 0.01, index: 2.5 });
    return 0.14;
  });
  // BURST open: a short rising ping pair
  defineSfx('copycat.ready', (s) => { s.bell(1760, 0.2, { gain: 0.06, index: 1.4 }); s.bell(2349, 0.25, { gain: 0.05, at: 0.06, index: 1.2 }); return 0.32; });
  // BURST: a whoosh with shattering glass on the front
  defineSfx('copycat.burst', (s) => {
    s.noise(0.015, { type: 'highpass', f0: 5000, gain: 0.45, attack: 0.0005 });
    s.sweep(800, 4800, 0.16, { gain: 0.26, q: 1.4 });
    s.crackle(0.1, { rate: 260, gain: 0.14, f0: 6000, at: 0.02 });
    s.osc('sine', 140, 70, 0.1, { gain: 0.22 });
    return 0.22;
  });
  // the 100% Copy menu: a crystalline arpeggio
  defineSfx('copycat.menu', (s) => { [1319, 1568, 2093, 2637].forEach((f, i) => s.bell(f, 0.3, { gain: 0.05, at: i * 0.05, index: 1.6 })); return 0.5; });
  // Copy Chain: one beat (a glass hit and a thump) and the dunk (a low boom under a shimmering chord)
  defineSfx('copycat.beat', (s) => { s.noise(0.03, { type: 'bandpass', f0: 3200, q: 2, gain: 0.3 }); s.osc('sine', 110, 55, 0.12, { gain: 0.25 }); s.bell(2349, 0.2, { gain: 0.05, index: 2 }); return 0.22; });
  defineSfx('copycat.slam', (s) => {
    s.osc('sine', 90, 38, 0.4, { gain: 0.4 });
    s.noise(0.08, { type: 'lowpass', f0: 900, gain: 0.35 });
    [1046, 1568, 2093].forEach((f, i) => s.bell(f, 0.7, { gain: 0.05, at: 0.03 + i * 0.02, index: 1.5 }));
    s.sweep(5200, 1200, 0.4, { gain: 0.12, q: 2, at: 0.05 });
    return 0.8;
  });
  // the awakening: silence -> a mirrored swell -> the glass shatter (the template's phases)
  defineSfx('copycat.swell', (s) => { s.osc('sawtooth', 220, 880, 0.7, { gain: 0.05, attack: 0.6, lp: 2400 }); s.sweep(400, 4800, 0.7, { gain: 0.1, attack: 0.5 }); return 0.75; });
  defineSfx('copycat.shatter', (s) => {
    s.noise(0.25, { type: 'highpass', f0: 3800, gain: 0.35, attack: 0.001 });
    s.crackle(0.35, { rate: 320, gain: 0.2, f0: 6500 });
    [1568, 2093, 2637, 3136].forEach((f, i) => s.bell(f, 0.6, { gain: 0.05, at: i * 0.03, index: 2 }));
    s.osc('sine', 70, 40, 0.3, { gain: 0.3 });
    return 0.7;
  });
}
// the timeline cue -> the sound (cine.js routes the director's sfx cues here)
export const CUE_SFX = {
  'copycat.awaken.silence': ['copycat.scan', 0.4], 'copycat.awaken.build': ['copycat.swell', 0.8], 'copycat.awaken.peak': ['copycat.menu', 0.6],
  'copycat.awaken.release': ['copycat.shatter', 0.9],
  'copycat.ult.lock': ['copycat.scan', 0.6], 'copycat.ult.jackpot': ['copycat.step', 0.7], 'copycat.ult.ace': ['copycat.burst', 0.7],
  'copycat.ult.clutch': ['copycat.step', 0.8], 'copycat.ult.beat': ['copycat.beat', 0.8], 'copycat.ult.afterimage': ['copycat.ready', 0.4],
  'copycat.ult.shock': ['copycat.beat', 0.6], 'copycat.ult.dunk360': ['copycat.swell', 0.6], 'copycat.ult.score': ['copycat.slam', 1],
};
