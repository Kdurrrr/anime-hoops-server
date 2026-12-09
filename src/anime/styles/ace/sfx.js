// ACE sounds (directive 10 §6, §15 "ACE: explosive acceleration; electric crackle; sharp sneaker squeaks; fast
// whooshes; a low cobalt pressure"). All synthesized here (fx/sfx.js helpers): original sounds only, nothing sampled.
// The dunk's electric crack is A08's shared accent (fx/sfx.js, the 'ace' dunk variant) - not repeated here.
// Reviewed in code; nobody has listened to them yet.
import { defineSfx } from '../../fx/index.js';

// a short electric crackle: a few clipped high noise ticks at uneven (fixed) spacings
function crackle(s, at, k = 1, n = 4) {
  const gaps = [0, 0.017, 0.031, 0.052, 0.07, 0.093];
  for (let i = 0; i < n && i < gaps.length; i++) s.noise(0.008, { type: 'highpass', f0: 4200 + i * 500, gain: 0.18 * k, at: at + gaps[i], attack: 0.0004 });
}

export function installSfx() {
  // the loose stance: a lazy low dribble and a squeak as the weight drops
  defineSfx('ace.loose', (s) => {
    s.osc('sine', 150, 90, 0.08, { gain: 0.16 });
    s.osc('square', 2400, 3100, 0.05, { gain: 0.03, lp: 6000, at: 0.06 });
    return 0.14;
  });
  // the first step: a hard sneaker squeak and a crackle burst
  defineSfx('ace.step', (s) => {
    s.osc('square', 2800, 3600, 0.07, { gain: 0.05, lp: 7000 });
    s.noise(0.05, { type: 'bandpass', f0: 1400, f1: 600, q: 2, gain: 0.2, attack: 0.001 });
    crackle(s, 0.01, 0.9, 4);
    return 0.14;
  });
  // the extended drive: a fast whoosh with a low cobalt pressure under it
  defineSfx('ace.drive', (s) => {
    s.sweep(600, 2800, 0.35, { gain: 0.13, q: 1.8, attack: 0.04 });
    s.osc('sine', 55, 45, 0.4, { gain: 0.1, attack: 0.05 });
    crackle(s, 0.05, 0.6, 3);
    return 0.45;
  });
  // ankles going: a thump, a squeal, a crack
  defineSfx('ace.ankle', (s) => {
    s.osc('sine', 120, 50, 0.2, { gain: 0.24 });
    s.osc('square', 3300, 1800, 0.08, { gain: 0.035, lp: 6500, at: 0.01 });
    crackle(s, 0.02, 1, 5);
    return 0.24;
  });
  // Instinct Dash: a quick inhale (rising band) then a snap
  defineSfx('ace.instinct', (s) => {
    s.sweep(800, 4200, 0.12, { gain: 0.1, q: 3, attack: 0.08 });
    s.noise(0.01, { type: 'highpass', f0: 5000, gain: 0.25, at: 0.12, attack: 0.0004 });
    return 0.2;
  });
  defineSfx('ace.turn', (s, o = {}) => { const k = o.v ?? 1; s.osc('square', 3000, 3800, 0.05, { gain: 0.04 * k, lp: 7000 }); crackle(s, 0, 0.5 * k, 2); return 0.08; });
  // the reach: a slap on the ball and a bright crackle
  defineSfx('ace.intercept', (s) => {
    s.noise(0.02, { type: 'bandpass', f0: 1100, q: 2.5, gain: 0.4, attack: 0.0004 });
    s.osc('sine', 200, 120, 0.06, { gain: 0.15 });
    crackle(s, 0.015, 0.8, 4);
    return 0.12;
  });
  // a whiff: an empty swish, falling
  defineSfx('ace.whiff', (s, o = {}) => { const k = o.v ?? 1; s.sweep(3000, 700, 0.22, { gain: 0.1 * k, q: 1.5 }); return 0.24; });
  // a crossover: a dry floor contact, a squeak; o.rate speeds Too Easy's escalating beats
  defineSfx('ace.cross', (s, o = {}) => {
    const k = o.v ?? 1, r = o.rate ?? 1;
    s.osc('sine', 170 * r, 95 * r, 0.07 / r, { gain: 0.2 * k });
    s.noise(0.016, { type: 'bandpass', f0: 2000 * r, q: 4, gain: 0.3 * k, attack: 0.0005 });
    s.osc('square', 2600 * r, 3300 * r, 0.04, { gain: 0.025 * k, lp: 7000, at: 0.02 });
    return 0.12;
  });
  // the fade drift: a backward whoosh
  defineSfx('ace.fadeDash', (s) => { s.sweep(2600, 900, 0.3, { gain: 0.11, q: 1.6, attack: 0.02 }); crackle(s, 0.02, 0.5, 2); return 0.32; });
  // the release: a flick and a short rising tail
  defineSfx('ace.release', (s) => { s.noise(0.012, { type: 'bandpass', f0: 1800, q: 3, gain: 0.3, attack: 0.0004 }); s.sweep(1200, 3800, 0.18, { gain: 0.06, q: 4, at: 0.01 }); return 0.2; });
  // 100% Drive: the court hushes (a falling band), the route locks (two clicks), the launch (a long whoosh + crackle)
  defineSfx('ace.planOpen', (s) => { s.sweep(3000, 400, 0.5, { gain: 0.08, q: 2 }); s.osc('sine', 48, 40, 0.8, { gain: 0.08, attack: 0.3 }); return 0.8; });
  defineSfx('ace.planLock', (s) => { s.osc('square', 1800, 1800, 0.02, { gain: 0.04, lp: 5000 }); s.osc('square', 2400, 2400, 0.02, { gain: 0.04, lp: 5000, at: 0.06 }); return 0.1; });
  defineSfx('ace.hundredGo', (s) => {
    s.osc('sine', 60, 35, 0.6, { gain: 0.25 });
    s.sweep(400, 5200, 0.6, { gain: 0.16, q: 1.4, attack: 0.03 });
    crackle(s, 0.03, 1, 6); crackle(s, 0.25, 0.7, 4);
    return 0.7;
  });
  // Too Easy: the lock (a single high tone, a glint) and the leap (a rising roar)
  defineSfx('ace.lock', (s) => { s.osc('sine', 3520, 3520, 0.25, { gain: 0.03, attack: 0.02 }); s.osc('sine', 52, 46, 0.5, { gain: 0.12, attack: 0.1 }); return 0.5; });
  defineSfx('ace.leap', (s) => { s.sweep(300, 3600, 0.45, { gain: 0.15, q: 1.3, attack: 0.05 }); crackle(s, 0.1, 0.8, 5); return 0.5; });
  // Missile: the hop gathers (a rising hum), the throw cracks like a whip, the net snaps
  defineSfx('ace.missileCharge', (s) => { s.osc('sawtooth', 110, 330, 0.3, { gain: 0.05, lp: 1800, attack: 0.15 }); crackle(s, 0.15, 0.6, 3); return 0.32; });
  defineSfx('ace.missile', (s) => {
    s.noise(0.015, { type: 'highpass', f0: 3200, gain: 0.45, attack: 0.0003 });
    s.sweep(5000, 1500, 0.35, { gain: 0.12, q: 5, at: 0.01 });
    crackle(s, 0.02, 1, 5);
    return 0.38;
  });
  defineSfx('ace.missileScore', (s) => { s.noise(0.12, { type: 'bandpass', f0: 4200, f1: 2600, q: 1.5, gain: 0.25, attack: 0.002 }); crackle(s, 0.02, 0.7, 4); return 0.16; });
  // BEST OF THE BEST: a low cobalt pressure building, crackle sweeping through, the final electric hit
  defineSfx('ace.awakenBed', (s, o = {}) => {
    const d = o.dur ?? 2.2;
    s.osc('sine', 38, 55, d, { gain: 0.1, attack: d * 0.6 });
    s.sweep(200, 2600, d * 0.9, { gain: 0.06, q: 2, attack: d * 0.5 });
    for (let i = 0; i < 5; i++) crackle(s, 0.2 + i * 0.27, 0.35 + i * 0.08, 3);
    return d;
  });
  defineSfx('ace.awakenHit', (s) => {
    s.osc('sine', 60, 26, 0.8, { gain: 0.38 });
    s.noise(0.4, { type: 'lowpass', f0: 3000, f1: 150, gain: 0.24, attack: 0.002 });
    crackle(s, 0.005, 1.2, 6);
    return 0.9;
  });
  // the Zones on: Street Dribbler (quick squeaks and a crackle), Formless (a soft rising blue tone)
  defineSfx('ace.zoneOn', (s) => { s.osc('square', 2700, 3400, 0.05, { gain: 0.035, lp: 7000 }); s.osc('square', 3000, 3700, 0.05, { gain: 0.035, lp: 7000, at: 0.08 }); crackle(s, 0.1, 0.7, 4); return 0.25; });
  defineSfx('ace.formlessOn', (s) => { s.sweep(500, 3000, 0.5, { gain: 0.07, q: 3, attack: 0.35 }); s.osc('sine', 880, 1320, 0.5, { gain: 0.03, attack: 0.3 }); return 0.6; });
  // a refusal: a short muted fizz
  defineSfx('ace.fizzle', (s) => { s.noise(0.06, { type: 'lowpass', f0: 700, f1: 250, gain: 0.1, attack: 0.01 }); s.osc('sine', 420, 300, 0.06, { gain: 0.025 }); return 0.08; });
}
