// FLASH sounds (directive s.11 "Flash"): sharp electrical crackles, whip-like bursts, sneaker squeaks, rapid wind,
// rising charge, directional sweeps, compressed bass on the big impacts; the I HAVE ALREADY WON impact lands late.
// All synthesized here (fx/sfx.js helpers): original sounds only. Every ability and outcome has its own voice.
import { defineSfx } from '../../fx/index.js';

export function installSfx() {
  // the burst: a whip-crack (a very fast noise snap + a falling saw) with a squeak and a gust behind it
  defineSfx('flash.whip', (s) => {
    s.noise(0.018, { type: 'highpass', f0: 5200, q: 0.6, gain: 0.55, attack: 0.0006 });
    s.osc('sawtooth', 3400, 420, 0.06, { gain: 0.16, lp: 7000 });
    s.crackle(0.08, { rate: 220, gain: 0.22, f0: 4200, at: 0.004 });
    s.osc('triangle', 1650, 2300, 0.035, { gain: 0.05, at: 0.01 });             // the sneaker squeak
    s.sweep(2600, 520, 0.2, { gain: 0.22, at: 0.012, q: 1.6 });                  // the wind it leaves
    return 0.24;
  });
  // the compression before the burst: a short rising whine (opts.dur scales it)
  defineSfx('flash.charge', (s, o = {}) => {
    const d = Math.max(0.04, o.dur ?? 0.08) + 0.04;
    s.osc('sawtooth', 300, 1900, d, { gain: 0.08, attack: d * 0.8, lp: 3200 });
    s.sweep(600, 5200, d, { gain: 0.12 });
    return d + 0.02;
  });
  // a foot plant: squeak + a dry crackle of current into the floor
  defineSfx('flash.plant', (s) => {
    s.osc('triangle', 2100, 1500, 0.05, { gain: 0.07 });
    s.noise(0.05, { type: 'bandpass', f0: 2400, f1: 900, q: 3, gain: 0.25 });
    s.crackle(0.12, { rate: 140, gain: 0.25, f0: 3000, at: 0.01 });
    s.osc('sine', 120, 60, 0.07, { gain: 0.25 });
    return 0.16;
  });
  // the Quickstep's plant: lighter, quicker
  defineSfx('flash.step', (s) => {
    s.osc('triangle', 2400, 1800, 0.035, { gain: 0.07 });
    s.noise(0.025, { type: 'highpass', f0: 4200, gain: 0.25, attack: 0.0008 });
    s.crackle(0.06, { rate: 160, gain: 0.16, f0: 3600 });
    return 0.08;
  });
  // ambient electricity (opts.dur)
  defineSfx('flash.crackle', (s, o = {}) => { const d = o.dur ?? 0.15; s.crackle(d, { rate: 180, gain: 0.22, f0: 3800 }); s.osc('square', 60, 60, d, { gain: 0.02, lp: 400 }); return d; });
  // the Zone's dribble tick: a tiny zap on the bounce
  defineSfx('flash.tick', (s) => { s.noise(0.01, { type: 'highpass', f0: 6500, gain: 0.25, attack: 0.0005 }); s.osc('square', 3200, 1800, 0.015, { gain: 0.03, lp: 6000 }); return 0.03; });
  // failure / refusal / the end of an effect: a dull sputter, downward
  defineSfx('flash.fizzle', (s) => {
    s.crackle(0.16, { rate: 70, gain: 0.14, f0: 1600 });
    s.osc('sawtooth', 520, 140, 0.18, { gain: 0.05, lp: 1200 });
    return 0.2;
  });
  // SHOOT! unlocked: a bright two-note ping, rising
  defineSfx('flash.ready', (s) => { s.bell(1760, 0.3, { gain: 0.08, index: 1.5 }); s.bell(2637, 0.35, { gain: 0.07, at: 0.05, index: 1.2 }); s.crackle(0.06, { rate: 120, gain: 0.1, f0: 5000 }); return 0.4; });
  // a lateral reposition (SHOOT!, the zigzag): a directional sweep with a crack at each end
  defineSfx('flash.zip', (s) => {
    s.noise(0.012, { type: 'highpass', f0: 5000, gain: 0.4, attack: 0.0005 });
    s.sweep(900, 6200, 0.09, { gain: 0.3, q: 3, attack: 0.02 });
    s.sweep(6200, 1400, 0.12, { gain: 0.18, q: 2, at: 0.08 });
    s.noise(0.015, { type: 'highpass', f0: 4200, gain: 0.35, at: 0.1, attack: 0.0005 });
    s.crackle(0.12, { rate: 200, gain: 0.18, f0: 4500, at: 0.02 });
    return 0.24;
  });
  // SHOOT!'s release: a clean high snap
  defineSfx('flash.release', (s) => { s.osc('square', 2600, 1300, 0.04, { gain: 0.06, lp: 6000 }); s.bell(2093, 0.25, { gain: 0.06, index: 1 }); s.noise(0.02, { type: 'highpass', f0: 6000, gain: 0.18 }); return 0.28; });
  // the stillness before I HAVE ALREADY WON: everything drops to a low hum
  defineSfx('flash.hush', (s) => { s.osc('sine', 55, 48, 0.3, { gain: 0.18, attack: 0.05 }); s.sweep(3000, 400, 0.25, { gain: 0.05, q: 4 }); return 0.32; });
  // the delayed impact: a split second of silence, then a compressed bass crack and a long electric tail
  defineSfx('flash.won', (s) => {
    s.noise(0.01, { type: 'highpass', f0: 7000, gain: 0.3, attack: 0.0005 });
    const at = 0.07;
    s.osc('sine', 140, 34, 0.45, { gain: 0.8, at });
    s.osc('sawtooth', 2800, 200, 0.14, { gain: 0.16, lp: 6000, at });
    s.noise(0.06, { type: 'lowpass', f0: 1600, f1: 300, gain: 0.5, at });
    s.crackle(0.5, { rate: 90, gain: 0.25, f0: 3800, at: at + 0.02 });
    s.bell(1568, 0.7, { gain: 0.05, at: at + 0.05, index: 2.5 });
    return 0.7;
  });
  // a defender's ankles: the contact zap and the floor thump
  defineSfx('flash.ankle', (s) => {
    s.osc('sawtooth', 2400, 260, 0.1, { gain: 0.14, lp: 5000 });
    s.crackle(0.16, { rate: 170, gain: 0.3, f0: 3500 });
    s.osc('sine', 95, 36, 0.32, { gain: 0.6, at: 0.03 });
    s.noise(0.1, { type: 'lowpass', f0: 420, gain: 0.3, at: 0.03 });
    return 0.36;
  });
  // the Zone turning on: a rising hum that locks into a buzz
  defineSfx('flash.zoneOn', (s) => {
    const o = s.osc('sawtooth', 110, 220, 0.5, { gain: 0.08, attack: 0.2, lp: 1800 });
    s.trem(o, 28, 0.5);
    s.sweep(500, 6000, 0.35, { gain: 0.14 });
    s.crackle(0.4, { rate: 120, gain: 0.18, f0: 4000, at: 0.1 });
    return 0.55;
  });
  // the Awakening's cinematic beats
  defineSfx('flash.rise', (s) => {
    const o = s.osc('sawtooth', 90, 1400, 1.2, { gain: 0.09, attack: 1.0, lp: 3000 });
    s.trem(o, 18, 0.5);
    s.sweep(300, 7000, 1.2, { gain: 0.16 });
    s.crackle(1.2, { rate: 40, gain: 0.16, f0: 3600 });
    return 1.25;
  });
  defineSfx('flash.awaken', (s) => {
    s.noise(0.015, { type: 'highpass', f0: 6000, gain: 0.5, attack: 0.0005 });
    s.osc('sine', 160, 30, 0.7, { gain: 0.9 });
    s.osc('sawtooth', 3600, 300, 0.2, { gain: 0.16, lp: 7000 });
    s.crackle(0.8, { rate: 120, gain: 0.3, f0: 4200, at: 0.02 });
    s.bell(1318, 1.0, { gain: 0.06, index: 3 });
    s.bell(2637, 0.8, { gain: 0.04, at: 0.06, index: 2 });
    return 1.0;
  });
}
