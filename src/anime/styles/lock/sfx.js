// LOCK sounds (directive s.8 audio): heavy, low, controlled. The dome hums; impacts are dense glass-and-steel thuds
// with a sub drop; interceptions snap with weight; CLAMPS is a chain locking shut and then a hammer. All synthesized
// here with the fx/sfx.js helpers: original sounds only.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the dome going up: a floor thud, a rising pressurised hum and a glassy shimmer as the panels lock in
  defineSfx('lock.fieldUp', (s) => {
    s.osc('sine', 110, 42, 0.32, { gain: 0.5 });
    s.noise(0.08, { type: 'lowpass', f0: 900, gain: 0.35 });
    s.osc('sawtooth', 70, 140, 0.4, { gain: 0.08, lp: 700, attack: 0.12 });
    s.sweep(300, 2600, 0.3, { gain: 0.16, at: 0.04 });
    s.bell(880, 0.5, { gain: 0.05, at: 0.16, index: 1.2, ratio: 2.76 });
    s.bell(1318, 0.45, { gain: 0.04, at: 0.2, index: 1.1, ratio: 2.76 });
    return 0.6;
  });
  // the hum while it stands (re-triggered by fx.js every ~0.9 s): a low drone with a slow beat
  defineSfx('lock.hum', (s) => {
    s.osc('sine', 55, 55, 1.0, { gain: 0.16, attack: 0.15 });
    s.osc('sine', 56.5, 56.5, 1.0, { gain: 0.12, attack: 0.15 });
    s.osc('square', 110, 110, 1.0, { gain: 0.02, lp: 320, attack: 0.2 });
    return 1.0;
  });
  // something hits the dome: a dense glass-and-steel knock with a sub drop under it
  defineSfx('lock.fieldHit', (s, o = {}) => {
    const k = Math.max(0.4, Math.min(1.4, o.k ?? 1));
    s.osc('sine', 150, 48, 0.22, { gain: 0.55 * k });
    s.noise(0.05, { type: 'bandpass', f0: 1800, f1: 600, q: 1.4, gain: 0.4 * k });
    s.metal(420, 0.18, { gain: 0.07 * k, hp: 1400 });
    s.bell(620, 0.4, { gain: 0.06 * k, index: 2.4, ratio: 2.76, at: 0.005 });
    s.crackle(0.12, { rate: 140, gain: 0.16 * k, f0: 3600, at: 0.01 });
    return 0.45;
  });
  // the dome failing: a falling sweep, panels ticking off
  defineSfx('lock.fieldDown', (s) => {
    s.sweep(2400, 220, 0.32, { gain: 0.14 });
    s.osc('sawtooth', 160, 50, 0.34, { gain: 0.07, lp: 600 });
    s.crackle(0.25, { rate: 50, gain: 0.12, f0: 2600, at: 0.05 });
    return 0.4;
  });
  // reading the lanes: a quick radar sweep and two ticks
  defineSfx('lock.scan', (s) => {
    s.sweep(600, 3200, 0.16, { gain: 0.12 });
    s.osc('square', 1760, 1760, 0.02, { gain: 0.04, lp: 5000, at: 0.06 });
    s.osc('square', 2349, 2349, 0.02, { gain: 0.04, lp: 5000, at: 0.11 });
    return 0.2;
  });
  // the interception: a hard snap of the hands, a weighty boom, glass shards
  defineSfx('lock.capture', (s) => {
    s.noise(0.02, { type: 'highpass', f0: 3000, gain: 0.5, attack: 0.0006 });
    s.osc('sine', 180, 38, 0.36, { gain: 0.6 });
    s.osc('square', 90, 45, 0.18, { gain: 0.08, lp: 500 });
    s.metal(640, 0.12, { gain: 0.06 });
    s.crackle(0.2, { rate: 120, gain: 0.14, f0: 4200, at: 0.02 });
    return 0.45;
  });
  // the outlet: a heavy whoosh
  defineSfx('lock.outlet', (s) => { s.sweep(1800, 400, 0.22, { gain: 0.2 }); s.osc('sine', 90, 60, 0.12, { gain: 0.18 }); return 0.25; });
  // CLAMPS locking on: chain links clanking shut, tension rising
  defineSfx('lock.clampsLock', (s) => {
    for (let i = 0; i < 4; i++) s.metal(300 + i * 40, 0.06, { gain: 0.07, at: i * 0.055, hp: 1200 });
    s.osc('sawtooth', 60, 180, 0.32, { gain: 0.07, lp: 900, attack: 0.25 });
    s.sweep(200, 1400, 0.3, { gain: 0.12 });
    return 0.36;
  });
  // CLAMPS striking: the hammer, a sub drop, the chain breaking
  defineSfx('lock.clampsStrike', (s) => {
    s.noise(0.09, { type: 'lowpass', f0: 1400, gain: 0.6, attack: 0.001 });
    s.osc('sine', 200, 30, 0.5, { gain: 0.7 });
    s.osc('square', 70, 35, 0.3, { gain: 0.1, lp: 400 });
    s.metal(280, 0.3, { gain: 0.1, hp: 900 });
    for (let i = 0; i < 5; i++) s.metal(700 + i * 130, 0.05, { gain: 0.04, at: 0.06 + i * 0.03 });
    return 0.6;
  });
  // the ball off the glass
  defineSfx('lock.bank', (s) => { s.noise(0.04, { type: 'bandpass', f0: 1200, q: 2, gain: 0.35 }); s.osc('sine', 260, 140, 0.12, { gain: 0.25 }); s.bell(990, 0.3, { gain: 0.05, index: 1.5 }); return 0.3; });
  // UNBREAKABLE resisting an ankle break: a shield clang that doesn't give
  defineSfx('lock.resist', (s) => {
    s.bell(392, 0.7, { gain: 0.12, index: 2, ratio: 2.76 });
    s.metal(350, 0.2, { gain: 0.08 });
    s.osc('sine', 120, 90, 0.2, { gain: 0.35 });
    return 0.7;
  });
  // UNBREAKABLE on: shield harmonics settling
  defineSfx('lock.zoneOn', (s) => {
    s.osc('sine', 80, 50, 0.3, { gain: 0.35 });
    [523, 659, 784].forEach((f, i) => s.bell(f, 0.8, { gain: 0.05, at: 0.05 + i * 0.07, index: 1.3, ratio: 2 }));
    s.sweep(400, 2000, 0.35, { gain: 0.08 });
    return 0.9;
  });
  // ONLY DEFENDER: the drop of the world, then the boom when the violet floods in
  defineSfx('lock.awakenLow', (s) => {
    s.osc('sine', 70, 34, 1.6, { gain: 0.35, attack: 0.5 });
    s.osc('sawtooth', 55, 55, 1.6, { gain: 0.05, lp: 260, attack: 0.6 });
    s.sweep(120, 700, 1.4, { gain: 0.08, attack: 1.0 });
    return 1.7;
  });
  defineSfx('lock.awakenBoom', (s) => {
    s.noise(0.25, { type: 'lowpass', f0: 1100, f1: 200, gain: 0.7, attack: 0.001 });
    s.osc('sine', 160, 28, 1.0, { gain: 0.8 });
    [55, 82.4, 110, 164.8].forEach((f, i) => s.osc('sawtooth', f, f, 1.3, { gain: 0.045, lp: 900, detune: i * 7, attack: 0.08 }));
    s.bell(220, 1.2, { gain: 0.08, index: 2.5, ratio: 2.76, at: 0.02 });
    s.crackle(0.6, { rate: 60, gain: 0.12, f0: 2400, at: 0.05 });
    return 1.4;
  });
  // refused (cooldown, no pass): a dull, low knock
  defineSfx('lock.deny', (s) => { s.osc('sine', 120, 80, 0.1, { gain: 0.22 }); s.noise(0.03, { type: 'lowpass', f0: 600, gain: 0.2 }); return 0.12; });
}
