// PSYCHIC's Awakening, "YO, BUDDY!", as a live cinematic with the real player, and his live ultimate overlay. Pure
// data + draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched (the sim already moved him to
// center court; the ball the cinematic juggles is his held ball, back in his hand at the end).
//
// The request's timeline (request 11 §24), adapted (the wiki's summary; observed mIY5XeE5R3U 4:00-4:20): the camera
// closes in; the ball spins on his raised strong hand, a small coffee-jelly cube floats at his weak hand; the shout
// "YO, BUDDY!" comes from off screen (the title: no second character is drawn); he flinches, the ball drops and
// bounces away, the jelly falls and breaks in two on the floor; he goes still; the two small limiter pins over his
// head lift away, energy gathers inward, the pins fracture into bright chips and a massive pink-violet wave rolls out
// with floating debris; the ball floats back up into his hand; the camera restores. No face, no head drawn around the
// limiter, no character: the real player carries it.
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFF4FD', hot: '#FFFFFF', mid: '#FF4FD8', deep: '#3A1466', gold: '#9FF4FF', pink: '#FF4FD8', pinkLo: '#6A1E7A', ink: '#140A24', dark: '#221038', bright: '#9A5CFF' };
const JELLY = { body: '#5A3420', hi: '#7E4C2C', cream: '#F3E7CF', rim: '#2E1A10' };
const PIN = { a: '#7FE3FF', b: '#2F8FD8', hi: '#FFFFFF' };
const DUR = AWAKEN.hold;                      // 3.4
const T_IN = 0.2, T_YO = 1.0, T_DROP = 1.12, T_STILL = 1.55, T_PINS = 1.9, T_BREAK = 2.35, T_TITLE = 1.0;
const FLOOR = 0.4;

// the ball: spinning on the raised strong hand, dropped at the shout (two bounces away), floated back up at the wave
const BALL = [
  [0, [0.35, 0.45, 4.2, 1]], [T_IN, [0.3, 0.45, 7.0, 1], 'io'], [T_YO, [0.3, 0.45, 7.05, 1]],
  [T_DROP, [0.5, 0.7, 5.2, 0], 'in'], [T_DROP + 0.2, [0.8, 0.9, FLOOR, 0], 'in'], [T_DROP + 0.38, [1.1, 1.1, 1.6, 0], 'out'],
  [T_DROP + 0.55, [1.3, 1.25, FLOOR, 0], 'in'], [T_DROP + 0.7, [1.4, 1.3, 0.9, 0], 'out'], [T_DROP + 0.82, [1.45, 1.32, FLOOR, 0], 'in'],
  [T_BREAK, [1.45, 1.32, FLOOR, 0]], [T_BREAK + 0.45, [0.6, 0.6, 3.6, 0], 'out3'], [T_BREAK + 0.6, [0.5, 0.55, 3.4, 1], 'io'], [DUR, [0.45, 0.5, 3.3, 1], 'io'],
];
// the athlete's height (feet), for the limiter over his head
const tall = (C) => { const h = C.who?.d?.heightIn ?? C.who?.d?.height ?? 76; return (Number.isFinite(h) ? h : 76) / 12; };
// the coffee-jelly cube: a small pixel prop (cream top, dark body) - floating at his weak hand, then fallen in two
function jelly(g, x, y, z, a, split = 0) {
  if (a <= 0) return;
  const c = g.c, s = Math.max(2, Math.round(g.PPF * 0.42)), px = Math.round(g.X(x)), py = Math.round(g.Y(y, z));
  c.globalAlpha = a;
  const half = (dx, w) => {
    c.fillStyle = JELLY.rim; c.fillRect(px + dx - 1, py - s - 1, w + 2, s + 2);
    c.fillStyle = JELLY.body; c.fillRect(px + dx, py - s, w, s);
    c.fillStyle = JELLY.hi; c.fillRect(px + dx, py - s, Math.max(1, Math.round(w * 0.3)), s);
    c.fillStyle = JELLY.cream; c.fillRect(px + dx, py - s, w, Math.max(1, Math.round(s * 0.3)));
  };
  if (split <= 0) half(-Math.floor(s / 2), s);
  else { const gap = Math.round(1 + split * s * 0.5); half(-Math.floor(s / 2) - gap, Math.ceil(s / 2)); half(gap, Math.floor(s / 2)); }
  c.globalAlpha = 1;
}
// the limiter: two small pins above the head (a polished little accessory: light blue with a white catch-light)
function pins(g, C, z, a, lift = 0) {
  if (a <= 0) return;
  const c = g.c, w = Math.max(2, Math.round(g.PPF * 0.12)), h = Math.max(3, Math.round(g.PPF * 0.3));
  c.globalAlpha = a;
  for (const k of [-1, 1]) {
    const px = Math.round(g.X(C.hx + k * 0.28 + k * lift * 0.6)), py = Math.round(g.Y(C.hy, z + lift));
    c.fillStyle = PIN.b; c.fillRect(px - 1, py - h - 1, w + 2, h + 2);
    c.fillStyle = PIN.a; c.fillRect(px, py - h, w, h);
    c.fillStyle = PIN.hi; c.fillRect(px, py - h, 1, 1);
  }
  c.globalAlpha = 1;
}

const script = {
  id: 'psychic', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.6, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.15], [T_YO, 0.15], [T_YO + 0.08, -0.35, 'snap'], [T_STILL, -0.1, 'io'], [T_BREAK, 0, 'snap'], [DUR, 0]],
    // relaxed, then the jolt at the shout, then perfectly still, then upright at the wave
    crouch: [[0, 0.2], [T_YO, 0.2], [T_YO + 0.07, 0.55, 'snap'], [T_STILL, 0.35, 'io'], [T_BREAK - 0.1, 0.4], [T_BREAK, 0.05, 'snap'], [DUR, 0.15, 'io']],
    lf: [[0, 0], [T_YO + 0.07, 0.3, 'snap'], [T_STILL, 0.12, 'io'], [T_BREAK, -0.05, 'snap'], [DUR, 0, 'io']],
    lr: [[0, 0.05], [T_YO + 0.07, -0.12, 'snap'], [T_STILL, 0, 'io'], [DUR, 0]],
    nod: [[0, 0], [T_YO + 0.07, -0.2, 'snap'], [T_STILL, 0.45, 'io'], [T_BREAK - 0.1, 0.5], [T_BREAK, -0.1, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.3], [T_YO + 0.07, 0.45, 'snap'], [T_BREAK, 0.55, 'snap'], [DUR, 0.4, 'io']],
    hS: [[0, [0.35, 0.45, -0.8]], [T_IN, [0.3, 0.45, 1.6], 'io'], [T_YO, [0.3, 0.45, 1.6]], [T_YO + 0.08, [0.6, 0.8, 0.2], 'snap'], [T_STILL, [0.3, 0.5, -1.4], 'io'], [T_BREAK - 0.1, [0.3, 0.5, -1.4]], [T_BREAK, [0.4, 0.9, -0.2], 'snap'], [T_BREAK + 0.6, [0.5, 0.55, -0.7], 'io'], [DUR, [0.45, 0.5, -0.8], 'io']],
    hW: [[0, [0.4, 0.5, -1.0]], [T_IN, [0.45, 0.55, -0.6], 'io'], [T_YO, [0.45, 0.55, -0.6]], [T_YO + 0.08, [0.6, 0.9, 0.0], 'snap'], [T_STILL, [0.3, 0.5, -1.5], 'io'], [T_PINS, [0.1, 0.25, 2.2], 'io'], [T_BREAK - 0.05, [0.15, 0.3, 2.3]], [T_BREAK, [0.4, 1.0, 0.3], 'snap'], [DUR, [0.4, 0.5, -1.0], 'io']],
    pS: [[0, 3]], pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    fn: (Pm, p, T) => { const k = sat((T - T_YO) / 0.04) * (1 - sat((T - T_YO - 0.2) / 0.1)); Pm.lr += Math.sin(T * 60) * 0.015 * k; },
  },
  lens: {
    follow: 0.7,
    z: [[0, 1], [T_IN, 1.35, 'io'], [T_YO, 1.5, 'io'], [T_YO + 0.06, 1.42, 'snap'], [T_STILL, 1.7, 'io'], [T_BREAK - 0.05, 1.85, 'io'], [T_BREAK, 1.55, 'snap'], [T_BREAK + 0.5, 1.45, 'out3'], [DUR - 0.05, 1, 'io']],
    ox: [[0, 0]], oy: [[0, 0], [T_STILL, -0.04, 'io'], [T_BREAK, 0, 'snap']],
    roll: [[0, 0], [T_YO + 0.06, -1.2, 'snap'], [T_STILL, 0, 'io']],
    fz: [[0, 3.0], [T_STILL, 4.0, 'io'], [T_BREAK, 3.2, 'snap'], [DUR, 3.0]],
  },
  shake: [{ t: T_YO + 0.06, amp: 0.7, f: 14, d: 10 }, { t: T_BREAK, amp: 1.3, f: 11, d: 5 }],
  stage: {
    col: '#0A0414',
    dark: [[0, 0], [T_IN, 0.45, 'io'], [T_STILL, 0.6, 'io'], [T_BREAK - 0.05, 0.85, 'io'], [T_BREAK, 0.4], [DUR - 0.05, 0, 'io']],
    pool: [[0, 70], [T_IN, 52, 'io'], [T_STILL, 40, 'io'], [T_BREAK - 0.05, 30, 'io'], [T_BREAK, 64, 'snap'], [DUR - 0.05, 80]],
    bars: [[0, 0], [T_IN, 0.12, 'io'], [3.0, 0.12], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [T_STILL, 0.4], [T_BREAK, 1, 'snap'], [3.0, 0.5], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_STILL, 0.1], [T_BREAK - 0.05, 0.3], [T_BREAK, 0.75, 'snap'], [3.0, 0.35], [DUR, 0]],
    floorR: [[0, 2], [T_BREAK - 0.05, 2.4, 'io'], [T_BREAK, 6, 'snap'], [DUR, 4.5]],
    vignCol: '#06020C', vign: [[0, 0], [T_IN, 0.5], [3.0, 0.5], [DUR - 0.05, 0]],
    mono: [[0, 0], [T_STILL, 0, 'io'], [T_STILL + 0.15, 0.6, 'io'], [T_BREAK - 0.05, 0.6], [T_BREAK, 0, 'snap']],
  },
  aura: {
    k: [[0, 0], [T_PINS, 0.15, 'io'], [T_BREAK - 0.05, 0.55, 'io'], [T_BREAK, 1.2, 'snap'], [3.0, 0.75], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 1.4, speed: 1.1, side: 1, w: 1, alpha: 0.75, cols: [P.core, P.mid, P.bright, P.deep],
  },
  lines: [{ t: T_PINS, d: T_BREAK - T_PINS, col: P.bright, n: 12, inner: 0.5, a: 0.25 }, { t: T_BREAK, d: 0.16, col: P.mid, n: 20, inner: 0.35, a: 0.55 }],
  cues: [
    { t: 0.0, sfx: 'live.psychic.hum', v: 0.7 },
    { t: T_YO, sfx: 'live.psychic.yo', v: 0.9 },
    { t: T_DROP + 0.2, sfx: 'live.psychic.bounce', v: 0.6 },
    { t: T_DROP + 0.32, sfx: 'live.psychic.crack', v: 0.7 },
    { t: T_PINS, sfx: 'live.psychic.gather', v: 0.8 },
    { t: T_BREAK, sfx: 'live.psychic.burst', v: 1 },
  ],
  fx: [
    // -- the spin: two thin magenta arcs turning round the ball on his fingertip
    { t: T_IN, d: T_YO - T_IN, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const a = lt * 9, z = 7.05, R = 0.55, c = g.c;
      for (let i = 0; i < 6; i++) {
        const u = a + i * 0.35, x = C.hx + Math.cos(u) * R * 0.45, y = C.hy, zz = z + Math.sin(u) * R * 0.2;
        c.globalAlpha = 0.85 - i * 0.12; c.fillStyle = i < 2 ? P.core : P.mid;
        c.fillRect(Math.round(g.X(x + 0.3)), Math.round(g.Y(y, zz)), 1, 1);
      }
      c.globalAlpha = 1;
    } },
    // -- the coffee jelly: floating at his weak hand, then dropped and broken in two on the floor
    { t: T_IN, d: DUR + 1.4 - T_IN, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = lt + T_IN, side = -(C.m || 1) * 0.75;
      if (T < T_DROP) { jelly(g, C.hx + side, C.hy + 0.2, 3.4 + 0.08 * Math.sin(T * 5), sat((T - T_IN) / 0.15)); return; }
      const u = sat((T - T_DROP) / 0.32), z = 3.4 * (1 - u * u);
      const fade = 1 - sat((T - (DUR + 0.6)) / 0.8);
      jelly(g, C.hx + side + u * 0.2, C.hy + 0.3, Math.max(0.05, z), fade, u >= 1 ? 1 : 0);
    } },
    { t: T_DROP + 0.32, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx - (C.m || 1) * 0.55, y: C.hy + 0.3, z: [0.05, 0.2], lt, n: 6, seed: C.seed + 1, shape: 'chip', speed: [1, 3], up: [1, 2.5], grav: 14, drag: 1, life: [0.25, 0.4], size: [1, 1], cols: [JELLY.cream, JELLY.body], split: true }) },
    // -- the limiter: two pins over his head; they lift off as his hand comes up, shake, then fracture
    { t: 0, d: T_BREAK, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const top = tall(C) * 0.97 - 0.15, lift = sat((lt - T_PINS) / 0.3) * 0.35, sh = lt > T_PINS + 0.3 ? Math.sin(lt * 70) * 0.02 : 0;
      pins(g, { ...C, hx: C.hx + sh }, top, 1, lift);
    } },
    // -- the gather: still, grey, energy drawn inward to the pins
    { t: T_PINS, d: T_BREAK - T_PINS, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: tall(C) + 0.2, lt, n: 22, seed: C.seed + 2, r: [3, 6], z0: [0.5, 6], dur: [0.3, 0.45], stagger: 0.1, loop: 0.45, until: T_BREAK - T_PINS - 0.2, swirl: 1.2, len: 0.06, cols: [P.bright, P.mid, P.core], core: P.core, split: true }) },
    { t: T_PINS + 0.1, d: T_BREAK - T_PINS, pass: 'back', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.hx, y: C.hy, lt, n: 6, seed: C.seed + 3, r: [1.5, 3], z: [0.5, 4], w: [10, 22], cols: [P.mid, P.deep, P.bright], alpha: 0.35 * sat(lt / 0.3), swirl: 1.4, pull: 1 - 0.5 * sat(lt / 0.45) }) },
    // -- the break: the pins in bright chips, a white-pink core flash, the big pink-violet wave, debris floating up
    { t: T_BREAK, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [tall(C) - 0.1, tall(C) + 0.3], lt, n: 16, seed: C.seed + 4, shape: 'chip', speed: [3, 8], up: [2, 6], grav: 12, drag: 2, life: [0.3, 0.55], size: [1, 2], cols: [PIN.hi, PIN.a, PIN.b], core: PIN.hi, split: true }) },
    { t: T_BREAK, d: 0.18, pass: 'front', tag: 'light', fn: (g, lt, C) => g.glint({ x: C.hx, y: C.hy, z: tall(C) * 0.55, lt, dur: 0.16, r: 8, col: P.core, glow: P.mid }) },
    { t: T_BREAK, d: 0.6, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.6, r1: 13, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.mid, P.bright], split: true, glow: P.mid, glowA: 0.22 }) },
    { t: T_BREAK + 0.08, d: 0.7, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.62, r0: 0.4, r1: 9, w0: 2, w1: 1, ease: 'out3', cols: [P.gold, P.bright] }) },
    { t: T_BREAK + 0.16, d: 0.7, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.5 + lt * 9, w: 1, col: P.bright, alpha: 0.5 * (1 - sat(lt / 0.65)), kind: 'jagged', jag: 0.25, n: 20, seed: C.seed + 5 }) },
    { t: T_BREAK, d: DUR - T_BREAK + 1.6, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0, 0.3], lt, n: 14, seed: C.seed + 6, shape: 'shard', r: [1.5, 4.5], speed: [0.2, 0.8], up: [0.8, 1.8], grav: -0.2, drag: 0.8, life: [1.2, 1.8], size: [1, 2], cols: [P.deep, P.ink, P.bright], split: true }) },
    { t: T_BREAK, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [1.4, 4], lt, n: 20, seed: C.seed + 7, shape: 'streak', speed: [6, 14], up: [1, 6], grav: 8, drag: 3, life: [0.25, 0.45], len: 0.04, size: [1, 1], cols: [P.core, P.mid, P.gold], core: P.core, split: true }) },
    // -- after: a soft magenta pool and a thin turning dashed ring under him
    { t: T_BREAK + 0.1, d: DUR - T_BREAK + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 2.4, col: P.pinkLo, alpha: 0.3 * (1 - sat((lt - 0.8) / 1.4)), dither: true }) },
    { t: T_BREAK + 0.2, d: DUR - T_BREAK + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.2, w: 1, col: P.mid, alpha: 0.6 * (1 - sat((lt - 0.8) / 1.4)), kind: 'dash', n: 14, frac: 0.5, rot: lt * 0.9 }) },
  ],
  sounds: {
    'live.psychic.hum': (s) => { s.osc('sine', 330, 340, 1.0, { gain: 0.025, attack: 0.3 }); s.osc('sine', 495, 505, 1.0, { gain: 0.015, attack: 0.3 }); return 1.0; },
    'live.psychic.yo': (s) => { s.noise(0.18, { type: 'bandpass', f0: 1200, f1: 700, q: 1.5, gain: 0.1, attack: 0.01 }); s.osc('square', 260, 180, 0.16, { gain: 0.03, lp: 1500 }); return 0.2; },
    'live.psychic.bounce': (s) => { s.osc('sine', 140, 70, 0.1, { gain: 0.2 }); s.osc('sine', 130, 66, 0.08, { gain: 0.12, at: 0.35 }); return 0.5; },
    'live.psychic.crack': (s) => { s.noise(0.08, { type: 'highpass', f0: 1800, gain: 0.08, attack: 0.002 }); s.osc('sine', 600, 300, 0.06, { gain: 0.04 }); return 0.1; },
    'live.psychic.gather': (s) => { s.osc('sine', 220, 660, 0.45, { gain: 0.04, attack: 0.2 }); s.osc('sine', 330, 990, 0.45, { gain: 0.03, attack: 0.25 }); s.noise(0.45, { type: 'bandpass', f0: 1500, f1: 3000, q: 2, gain: 0.03, attack: 0.3 }); return 0.46; },
    'live.psychic.burst': (s) => { s.osc('sine', 70, 26, 0.8, { gain: 0.38 }); s.noise(0.35, { type: 'lowpass', f0: 900, gain: 0.2, attack: 0.002 }); s.bell(1318, 0.6, { gain: 0.035, index: 2.4 }); s.bell(880, 0.7, { gain: 0.03, index: 2 }); return 0.8; },
  },
};

const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const wave = (t, dur, o) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, seed: b.seed + (o.sd || 0), ...o }), 'waves');
const parts = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.3, pool: 50, rim: 0.5, rimCol: P2.mid, floor: 0.2, floorCol: '#FF4FD8' },
    trail: { col: P2.mid, tint: 0.5, life: 0.18, alpha: 0.5 },
    fx: [],
    start: () => [wave(0, 0.3, { r0: 0.3, r1: 2.4, w0: 2, w1: 1, cols: [P2.core, P2.mid] })],
    step: () => [parts(0, 0.35, { n: 5, z: [0.4, 2.4], shape: 'dot', r: [0.2, 0.7], speed: [0.5, 1.5], up: [0.6, 1.4], drag: 2, life: [0.25, 0.4], cols: [P2.mid, '#9A5CFF', '#9FF4FF'] })],
    hit: () => [wave(0, 0.26, { r0: 0.3, r1: 2.6, w0: 2, w1: 1, cols: [P2.core, P2.mid] }), glint(0, 0.16, { col: P2.core, glow: P2.mid, r: 4 })],
    finish: () => [
      wave(0, 0.42, { r0: 0.4, r1: 5.5, w0: 2, w1: 1, cols: [P2.core, P2.hot, P2.mid], glow: P2.mid }),
      wave(0.05, 0.5, { r0: 0.3, r1: 4, w0: 2, w1: 1, cols: ['#9A5CFF', '#3A1466'] }),
      parts(0, 0.8, { n: 14, z: [0.2, 1], shape: 'shard', speed: [1, 3], up: [2, 4], drag: 1, grav: 3, life: [0.5, 0.8], size: [1, 2], cols: ['#3A1466', '#9A5CFF', P2.mid] }),
      glint(0, 0.2, { col: P2.core, glow: P2.mid, r: 6, z: 3 }),
    ],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'psychic live sfx'); }
  registerUlt('psychic', kit);
  return script;
}
export default script;
