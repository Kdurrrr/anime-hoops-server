// SNIPER sounds (directive s.11 "Sniper"; video research: silence before the release, then the swish): crystalline
// ticks, a rising precision tone while aiming, a sharp clean release, celestial chimes, a soft starfield shimmer and a
// low, calm swell for the Awakening. All synthesized here with the fx/sfx.js helpers: original sounds only. Every
// ability and every outcome has its own voice. Presentation only.
import { defineSfx } from '../../fx/index.js';

// a pentatonic set over A (the "celestial" chimes stay consonant whatever order they ring in)
const A5 = 880, NOTE = (n) => A5 * Math.pow(2, n / 12);
const STAR = [0, 3, 5, 7, 10, 12, 15, 17].map(NOTE);

export function installSfx() {
  // the reticle snapping on: a crystalline double tick
  defineSfx('sniper.tick', (s, o = {}) => {
    const f = o.f ?? 3520;
    s.bell(f, 0.12, { gain: 0.07, ratio: 2.76, index: 0.8 });
    s.noise(0.006, { type: 'highpass', f0: 7000, gain: 0.18, attack: 0.0004 });
    s.bell(f * 1.5, 0.09, { gain: 0.04, at: 0.035, ratio: 2.76, index: 0.6 });
    return 0.16;
  });
  // the aim: a thin, rising precision tone (opts.dur), the rest of the court gone quiet under it
  defineSfx('sniper.aim', (s, o = {}) => {
    const d = Math.max(0.08, o.dur ?? 0.16);
    s.osc('sine', 1320, 2640, d, { gain: 0.05, attack: d * 0.8 });
    s.osc('triangle', 2640, 5280, d, { gain: 0.015, attack: d * 0.9, lp: 7000 });
    return d + 0.02;
  });
  // the release: a sharp, clean snap and one glassy ping (no bass: calm, not loud)
  defineSfx('sniper.release', (s) => {
    s.noise(0.01, { type: 'highpass', f0: 6000, gain: 0.35, attack: 0.0004 });
    s.osc('square', 3100, 1550, 0.025, { gain: 0.05, lp: 8000 });
    s.bell(2637, 0.5, { gain: 0.08, index: 1.2 });
    s.sweep(5000, 1800, 0.18, { gain: 0.08, at: 0.01, q: 3 });          // the air it leaves through
    return 0.5;
  });
  // Quick Release: the same voice, shorter and higher, almost a click
  defineSfx('sniper.quick', (s) => {
    s.noise(0.006, { type: 'highpass', f0: 7500, gain: 0.4, attack: 0.0003 });
    s.osc('square', 4200, 2100, 0.018, { gain: 0.05, lp: 9000 });
    s.bell(3520, 0.28, { gain: 0.07, index: 1 });
    return 0.3;
  });
  // the ball in flight: a soft starfield shimmer (opts.dur)
  defineSfx('sniper.shimmer', (s, o = {}) => {
    const d = o.dur ?? 1.2;
    for (let i = 0; i < 5; i++) s.bell(STAR[(i * 3) % STAR.length] * 2, 0.5, { gain: 0.018, at: (i / 5) * d, index: 0.6 });
    s.sweep(6000, 9000, d, { gain: 0.03, q: 6 });
    return d + 0.5;
  });
  // the make: the swish, then the celestial chime climbing (opts.n = how many stars ring: mastery)
  defineSfx('sniper.swish', (s, o = {}) => {
    const n = Math.max(3, Math.min(STAR.length, o.n ?? 3));
    s.noise(0.22, { type: 'bandpass', f0: 2400, f1: 5200, q: 1.2, gain: 0.22, attack: 0.03 });
    for (let i = 0; i < n; i++) s.bell(STAR[i], 0.9, { gain: 0.07 - i * 0.005, at: 0.12 + i * 0.07, index: 1.6 });
    return 0.12 + n * 0.07 + 0.9;
  });
  // the miss: one dull, falling bell (no drama)
  defineSfx('sniper.miss', (s) => {
    s.bell(NOTE(-5), 0.5, { gain: 0.05, index: 0.8 });
    s.osc('sine', 660, 440, 0.25, { gain: 0.03 });
    return 0.5;
  });
  // blocked: the light shatters (glass, high and bright, then a falling glitter)
  defineSfx('sniper.shatter', (s) => {
    s.noise(0.05, { type: 'highpass', f0: 3800, gain: 0.35, attack: 0.0005 });
    for (let i = 0; i < 6; i++) s.metal(2600 + i * 530, 0.1 + i * 0.03, { gain: 0.035, at: i * 0.018 });
    s.arp([NOTE(15), NOTE(10), NOTE(5), NOTE(0)], 0.05, { type: 'triangle', gain: 0.03, at: 0.06, lp: 6000 });
    s.osc('sine', 180, 90, 0.12, { gain: 0.12 });
    return 0.45;
  });
  // mastery climbs: a short rising pair, higher with each make (opts.n)
  defineSfx('sniper.mastery', (s, o = {}) => {
    const n = Math.max(1, Math.min(6, o.n ?? 1));
    s.bell(STAR[Math.min(STAR.length - 1, n)], 0.4, { gain: 0.05, index: 1 });
    s.bell(STAR[Math.min(STAR.length - 1, n + 1)], 0.4, { gain: 0.045, at: 0.06, index: 1 });
    return 0.5;
  });
  // mastery lost: two notes down
  defineSfx('sniper.reset', (s) => { s.bell(NOTE(3), 0.3, { gain: 0.04, index: 0.8 }); s.bell(NOTE(-2), 0.4, { gain: 0.04, at: 0.07, index: 0.8 }); return 0.5; });
  // a refusal (cooldown, too close, not facing): a soft glass tap, no tone
  defineSfx('sniper.refuse', (s) => { s.noise(0.012, { type: 'bandpass', f0: 3000, q: 5, gain: 0.15 }); s.osc('sine', 520, 500, 0.06, { gain: 0.02 }); return 0.08; });
  // Full Court: the turn (glasses, the inhale), then the ignition when the ball catches emerald fire
  defineSfx('sniper.turn', (s) => {
    s.osc('sine', 220, 330, 0.6, { gain: 0.06, attack: 0.5 });
    s.bell(NOTE(-12), 0.9, { gain: 0.05, index: 0.5, at: 0.05 });
    s.sweep(800, 4000, 0.55, { gain: 0.05, q: 4 });
    return 0.9;
  });
  defineSfx('sniper.ignite', (s) => {
    s.noise(0.3, { type: 'bandpass', f0: 900, f1: 3000, q: 0.8, gain: 0.18, attack: 0.04 });
    s.crackle(0.35, { rate: 90, gain: 0.08, f0: 2200 });
    s.osc('sawtooth', 110, 220, 0.4, { gain: 0.05, lp: 900 });
    return 0.45;
  });
  // the relay: the call (a two-tone star ping), the pass link (a glassy rise), the leap
  defineSfx('sniper.call', (s) => { s.bell(STAR[2], 0.3, { gain: 0.06, index: 1.2 }); s.bell(STAR[5], 0.35, { gain: 0.05, at: 0.08, index: 1.2 }); return 0.45; });
  defineSfx('sniper.link', (s) => { s.sweep(1500, 6500, 0.22, { gain: 0.12, q: 4 }); s.bell(STAR[4], 0.3, { gain: 0.05, at: 0.12 }); return 0.4; });
  // a zone: Limitless (wide, open chord) / Quick Draw (a fast rising arpeggio)
  defineSfx('sniper.limitless', (s) => {
    for (let i = 0; i < 4; i++) s.bell(STAR[i * 2] / 2, 1.4, { gain: 0.045, at: i * 0.03, index: 1 });
    s.sweep(1200, 8000, 0.6, { gain: 0.06, q: 5 });
    return 1.5;
  });
  defineSfx('sniper.quickDraw', (s) => { s.arp(STAR.slice(0, 6), 0.035, { type: 'triangle', gain: 0.05, lp: 8000 }); s.bell(STAR[7], 0.4, { gain: 0.05, at: 0.22 }); return 0.65; });
  // the Awakening: a calm low swell, the stars ringing in one by one, then one bright chord on the title
  defineSfx('sniper.awaken', (s) => {
    s.osc('sine', 110, 110, 2.4, { gain: 0.08, attack: 1.2 });
    s.osc('sine', 165, 165, 2.4, { gain: 0.05, attack: 1.4 });
    for (let i = 0; i < STAR.length; i++) s.bell(STAR[i], 0.8, { gain: 0.035, at: 0.25 + i * 0.16, index: 1.4 });
    return 2.6;
  });
  defineSfx('sniper.align', (s) => {
    for (const n of [0, 7, 12, 16, 19]) s.bell(NOTE(n), 1.6, { gain: 0.05, index: 1.8 });
    s.noise(0.02, { type: 'highpass', f0: 6000, gain: 0.2, attack: 0.0005 });
    return 1.7;
  });
  // an effect ending (Awakening / Zone): the stars going out, down
  defineSfx('sniper.fade', (s) => { s.arp([STAR[5], STAR[3], STAR[1], STAR[0]], 0.07, { type: 'sine', gain: 0.03 }); return 0.5; });
}
