// live/ult.js - LIVE ULTIMATES: the same picture an Awakening gets, on a move that is PLAYED.
// An ultimate is not a cutscene: the sim keeps running, the Style's own move animates the body, the game's camera and
// the move's own shots stay. So nothing is taken over. While the move is on, the court goes dark around the REAL
// player (a pool of light on him), his aura grows off his real outline, he leaves his own afterimages where he ran or
// blinked, and every real moment of the move - its start, its steps, a hit, the rim, the score - is answered by that
// Style's own effects, at the place it happened.
//
//   the move      'ability:start' of an ultimate (slot a3, or one in EXTRA) ... 'ability:end' / 'ability:cancel'
//   its beats     start | step | hit | finish, stamped by the GAME: the ability's phases and commit, the impact frames
//                 of the move's own timeline, the rim frame, the basket, a steal, a block, the release of the shot
//   a shot in the air when the ability ends keeps the stage up until it lands
//
// Presentation only (nothing here writes game state; the bus is only listened to). An unseen Phantom is never given
// away (the runner hides the whole overlay from a viewer who cannot see him).
import { TAU, sat, lerp } from './kit.js';
import { SCRIPTS } from './scripts/index.js';
import { directorFor } from '../anim/timeline.js';

// the awakened specials that get the stage besides the slot-a3 ultimates
export const EXTRA = new Set(['star.meteor']);
// a3 moves that are a long FIELD, not a strike (the Emperor's Defense: a sphere held for seconds, drawn by the Style
// itself): the stage answers the call, then gives the court back. A dark court for six seconds would hide the play.
export const BRIEF = new Map([['emperor.defense', 1.1]]);
const FLIGHT = 5;            // s the stage waits for a shot that is in the air when the move ends (a full-court heave)

// ---------------------------------------------------------------- item helpers (an item: { t, d, pass, fn(g, lt, C, b) })
// b is the beat the item belongs to: { x, y, z (where it happened), seed, kind }.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const addZ = (z, b) => (Array.isArray(z) ? [z[0] + b, z[1] + b] : (z ?? 0) + b);
// a ring over time; on the floor, or (air: true, when the beat is off the floor) standing in the air at the chest
const wave = (t, dur, o) => it(t, dur, o.air ? 'split' : 'ground', (g, lt, C, b) => {
  const up = o.air && b.z > 1.2;
  if (o.air && !up) return;
  g.wave({ x: b.x, y: b.y, z: up ? b.z + 3.2 : 0, sq: up ? 0.86 : undefined, lt, dur, seed: b.seed + (o.sd || 0), split: up, ...o });
}, 'waves');
const parts = (t, d, o, pass = 'split') => it(t, d, pass, (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: pass === 'split', ...o, seed: b.seed + (o.sd || 0), z: addZ(o.z, o.floor ? 0 : b.z) }), o.tag || 'sparks');
const glow = (t, d, rpx, col, a, zc = 3.2) => it(t, d, 'front', (g, lt, C, b) => { const u = lt / d; g.glow(b.x, b.y, b.z + zc, rpx * (1 - 0.35 * u), col, a * (1 - u), 1, 3); }, 'light');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x + (o.dx || 0), y: b.y + (o.dy || 0), z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
// what follows the hero the whole time (k = the overlay's strength, 0..1)
const amb = (fn, tag = 'sparks') => ({ t: 0, pass: 'split', tag, fn: (g, lt, C) => { if (C.env > 0.03) fn(g, lt, C, C.env); } });
const ground = (fn, tag = 'waves') => ({ t: 0, pass: 'ground', tag, fn: (g, lt, C) => { if (C.env > 0.03) fn(g, lt, C, C.env); } });
// a blink: the line he crossed (b.x, b.y -> b.x1, b.y1)
const streak = (d, o) => it(0, d, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, alpha: 1 - sat(lt / d), ...o }), 'waves');

// ---------------------------------------------------------------- the twelve looks
// Each: stage (how dark, the pool, the outline), trail (his afterimages), amb (what rides with him), beat kinds,
// dash (a blink). No two share a shape language: chips and cards, thin rings and stars, hexes and shards, bolts,
// vertical regal lines, glass squares, broken ground, mist, blue static, fire, cut gold, and a pull INWARD.
const KITS = {
  jackpot: (P) => ({
    stage: { dark: 0.5, pool: 42, rim: 0.7, rimCol: P.hot, floor: 0.34, floorCol: P.mid },
    trail: { col: P.mid, tint: 0.55, life: 0.34, alpha: 0.5 },
    fx: [amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 1.2], lt, n: 8, seed: C.seed + 3, loop: 0.9, life: [0.55, 0.9], up: [3, 6.5], r: [0.5, 1.5], radial: false, shape: 'chip', size: [1, 1.7], spin: 11, cols: [P.core, P.hot, P.mid], core: P.core, alpha: k, split: true }))],
    start: () => [wave(0, 0.45, { kind: 'dash', n: 10, frac: 0.55, r0: 0.4, r1: 3.2, w0: 2, cols: [P.core, P.hot, P.mid], glow: P.hot }), parts(0, 0.8, { n: 10, shape: 'chip', speed: [1, 4], up: [7, 13], grav: 30, rest: 0.3, life: [0.6, 0.9], size: [1.2, 2], spin: 12, cols: [P.core, P.hot], core: P.core, shadow: true }), glint(0.02, 0.24, { col: P.core, glow: P.hot, r: 6 })],
    step: () => [parts(0, 0.5, { n: 5, shape: 'chip', speed: [1, 3], up: [5, 9], grav: 30, life: [0.3, 0.5], size: [1, 1.6], cols: [P.core, P.hot], core: P.core })],
    hit: () => [wave(0, 0.3, { kind: 'dash', n: 8, r0: 0.3, r1: 2.2, w0: 2, cols: [P.core, P.hot] }), parts(0, 0.8, { n: 9, z: 3, shape: 'card', speed: [3, 9], up: [3, 10], grav: 22, drag: 1.2, life: [0.5, 0.8], size: [2, 3], spin: 10, cols: [P.core, '#fff8e0'], back: P.mid, core: '#e0263a' })],
    finish: () => [
      wave(0, 0.5, { kind: 'dash', n: 12, frac: 0.6, r0: 0.5, r1: 6, w0: 3, cols: [P.core, P.hot, P.mid], glow: P.hot }), wave(0.07, 0.6, { kind: 'circle', r0: 0.3, r1: 4.4, w0: 2, cols: [P.hot, P.mid, P.deep], sd: 1 }),
      wave(0, 0.4, { air: true, kind: 'dash', n: 10, r0: 0.4, r1: 4, w0: 2, cols: [P.core, P.hot] }),
      parts(0, 1.6, { n: 24, z: 2.5, shape: 'chip', speed: [3, 13], up: [5, 17], grav: 34, rest: 0.35, drag: 0.8, life: [1, 1.5], size: [1.2, 2.2], spin: 12, cols: [P.core, P.hot, P.hot, P.mid], colMode: 'random', core: P.core, shadow: true, glow: P.hot, glowK: 0.5 }),
      parts(0.02, 1.3, { n: 12, z: 3, shape: 'card', sd: 2, speed: [3, 10], up: [4, 13], grav: 18, drag: 1.4, life: [0.8, 1.2], size: [2, 3.2], spin: 9, cols: [P.core, '#fff8e0'], back: P.mid, core: '#e0263a' }),
      parts(0.02, 1.3, { n: 5, z: 2.5, shape: 'die', sd: 3, speed: [3, 9], up: [8, 15], grav: 36, rest: 0.4, life: [1, 1.3], size: 3, cols: [P.core], dark: P.ink, shadow: true }),
      glow(0, 0.3, 34, P.hot, 0.6), glint(0.04, 0.3, { col: P.core, glow: P.hot, r: 8 }), glint(0.16, 0.26, { col: P.core, glow: P.mid, r: 5, dx: 1.6, z: 5 }), glint(0.26, 0.24, { col: P.core, glow: P.hot, r: 5, dx: -1.8, z: 2.4 }),
    ],
    dash: () => [streak(0.3, { col: P.hot, dash: 1.2, w: 1, glow: P.hot })],
  }),

  sniper: (P) => ({
    stage: { dark: 0.56, pool: 38, rim: 0.85, rimCol: P.core, floor: 0.22, floorCol: P.mid },
    trail: { col: P.hot, tint: 0.7, life: 0.26, alpha: 0.4 },
    fx: [
      amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 5], lt, n: 9, seed: C.seed + 3, loop: 1.4, life: [0.9, 1.4], up: [0.8, 1.8], r: [0.6, 2.4], radial: false, shape: 'px', size: 1, cols: [P.core, P.hot, P.mid], alpha: 0.9 * k, split: true })),
      ground((g, lt, C, k) => g.ring({ x: C.hx, y: C.hy, r: 1.5, w: 1, kind: 'dash', n: 16, frac: 0.35, rot: lt * 0.7, col: P.mid, alpha: 0.7 * k })),
    ],
    start: () => [wave(0, 0.4, { r0: 5, r1: 1.4, w0: 1, w1: 1, ease: 'in3', cols: [P.deep, P.mid, P.core] }), wave(0.4, 0.3, { r0: 1.4, r1: 2.2, w0: 1, cols: [P.core, P.mid], sd: 1 }), glint(0.36, 0.26, { col: P.core, glow: P.mid, r: 7 })],
    step: () => [glint(0, 0.2, { col: P.core, glow: P.mid, r: 4 })],
    hit: () => [wave(0, 0.32, { r0: 0.4, r1: 2.6, w0: 1, cols: [P.core, P.hot, P.mid] }), glint(0, 0.24, { col: P.core, glow: P.mid, r: 6 }), parts(0, 0.6, { n: 5, z: [2, 5], shape: 'star', speed: [1, 4], up: [0, 2], life: [0.35, 0.6], size: [2, 3], cols: [P.core, P.hot], glow: P.mid })],
    finish: () => [
      it(0, 0.5, 'split', (g, lt, C, b) => g.beam({ x: b.x, y: b.y, z0: 0, z1: 26, w: lt < 0.1 ? 3 : 1, cols: [P.core, P.hot], alpha: 1 - sat((lt - 0.14) / 0.36) }), 'light'),
      wave(0, 0.5, { r0: 0.4, r1: 5.2, w0: 1, w1: 1, cols: [P.core, P.hot, P.mid] }), wave(0.1, 0.55, { r0: 0.3, r1: 3.4, w0: 1, w1: 1, cols: [P.core, P.mid, P.deep], sd: 1 }), wave(0.2, 0.6, { r0: 0.2, r1: 2, w0: 1, w1: 1, cols: [P.hot, P.deep], sd: 2 }),
      wave(0, 0.4, { air: true, r0: 0.3, r1: 3.6, w0: 1, w1: 1, cols: [P.core, P.hot, P.mid] }),
      parts(0, 1.2, { n: 14, z: [1, 6], shape: 'star', speed: [2, 9], up: [-1, 4], drag: 2.2, life: [0.6, 1.1], size: [2, 4], cols: [P.core, P.hot, P.mid], glow: P.mid, glowK: 0.6 }),
      parts(0, 0.5, { n: 16, z: 3.4, sd: 2, shape: 'streak', speed: [10, 22], up: [-2, 6], drag: 3, life: [0.18, 0.36], len: 0.05, cols: [P.core, P.hot, P.mid], core: P.core }),
      glow(0, 0.26, 30, P.mid, 0.55), glint(0, 0.34, { col: P.core, glow: P.hot, r: 11 }),
    ],
    dash: () => [streak(0.25, { col: P.core, w: 1, glow: P.mid })],
  }),

  lock: (P) => ({
    stage: { dark: 0.56, pool: 40, rim: 0.75, rimCol: P.hot, floor: 0.3, floorCol: P.mid },
    trail: { col: P.mid, tint: 0.6, life: 0.3, alpha: 0.45 },
    fx: [
      ground((g, lt, C, k) => { g.ring({ x: C.hx, y: C.hy, r: 1.9, w: 1, kind: 'poly', n: 6, rot: lt * 0.5, col: P.mid, alpha: 0.85 * k, glow: P.mid }); g.ring({ x: C.hx, y: C.hy, r: 1.3, w: 1, kind: 'poly', n: 6, rot: -lt * 0.8, col: P.hot, alpha: 0.6 * k }); }),
      amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 2], lt, n: 6, seed: C.seed + 3, loop: 1.2, life: [0.7, 1.1], up: [1.4, 3], r: [0.8, 2], radial: false, shape: 'hex', size: [1.5, 2.5], spin: 2, cols: [P.core, P.hot, P.mid], alpha: 0.8 * k, split: true })),
    ],
    start: () => [wave(0, 0.3, { kind: 'poly', n: 6, r0: 6, r1: 1.9, w0: 1, w1: 2, ease: 'in3', cols: [P.deep, P.mid, P.core], glow: P.mid }), wave(0.3, 0.35, { kind: 'poly', n: 6, r0: 1.9, r1: 3.2, w0: 2, cols: [P.core, P.hot, P.mid], sd: 1 }), parts(0.3, 0.6, { n: 8, z: 0.3, floor: true, shape: 'shard', speed: [3, 8], up: [4, 10], grav: 34, life: [0.4, 0.6], size: [2, 3], cols: [P.core, P.hot, P.mid], core: P.core })],
    step: () => [wave(0, 0.26, { kind: 'poly', n: 6, r0: 0.5, r1: 1.7, w0: 1, cols: [P.core, P.hot] })],
    hit: () => [wave(0, 0.34, { kind: 'poly', n: 6, r0: 0.5, r1: 3, w0: 2, cols: [P.core, P.hot, P.mid], glow: P.mid }), parts(0, 0.7, { n: 10, z: 3, shape: 'shard', speed: [4, 11], up: [2, 9], grav: 30, drag: 1, life: [0.4, 0.65], size: [2, 3.4], cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid })],
    finish: () => [
      it(0, 1.5, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.18, r: 4.6, n: 6, seed: b.seed, cols: [P.core, P.mid, P.ink], life: 1.5 }), 'ground'),
      wave(0, 0.42, { kind: 'poly', n: 6, r0: 0.6, r1: 5.6, w0: 3, cols: [P.core, P.hot, P.mid], glow: P.mid }), wave(0.09, 0.5, { kind: 'poly', n: 6, rot: 0.52, r0: 0.4, r1: 4, w0: 2, cols: [P.hot, P.mid, P.deep], sd: 1 }),
      wave(0, 0.36, { air: true, kind: 'poly', n: 6, r0: 0.5, r1: 3.8, w0: 2, cols: [P.core, P.hot, P.mid] }),
      parts(0, 1.2, { n: 22, z: 2.6, shape: 'shard', speed: [5, 15], up: [3, 15], grav: 36, rest: 0.25, drag: 0.8, life: [0.7, 1.1], size: [2, 4], spin: 9, cols: [P.core, P.hot, P.mid, P.deep], colMode: 'random', core: P.core, glow: P.mid, shadow: true }),
      parts(0, 0.5, { n: 12, z: 3, sd: 2, shape: 'hex', speed: [2, 7], up: [1, 5], drag: 2, life: [0.3, 0.5], size: [2, 3], spin: 3, cols: [P.core, P.hot] }),
      it(0, 1.2, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 9, seed: b.seed + 5, r0: 0.6, r1: 4.2, life: [0.7, 1.1], size: [2, 4], cols: ['#9a8cb8', '#42305f', '#150a26'], alpha: 0.6 }), 'dust'),
      glow(0, 0.28, 34, P.mid, 0.6), glint(0, 0.3, { col: P.core, glow: P.hot, r: 8 }),
    ],
    dash: () => [streak(0.3, { col: P.hot, w: 1, ticks: 1.5, glow: P.mid })],
  }),

  flash: (P) => {
    const BOLT = [P.core, P.hot, P.mid];
    const bolt = (t, d, dx, zTop = 30) => it(t, d, 'front', (g, lt, C, b) => g.bolt({ x0: b.x + dx, y0: b.y, z0: b.z + zTop, x1: b.x, y1: b.y, z1: b.z + 0.2, seed: b.seed + Math.round(dx * 7), regen: 0.04, disp: 0.1, depth: 5, branches: 2, w: lt < 0.06 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.06) / (d - 0.06)) }), 'lightning');
    return {
      stage: { dark: 0.55, pool: 40, rim: 0.85, rimCol: P.hot, floor: 0.36, floorCol: P.mid },
      trail: { col: P.hot, tint: 0.7, life: 0.24, alpha: 0.55, step: 1.8 },
      fx: [amb((g, lt, C, k) => g.arcs({ x: C.hx, y: C.hy, n: 3, seed: C.seed + 3, r: 1.2, z0: C.hz + 0.3, z1: C.hz + 6, reach: 3, regen: 0.07, cols: BOLT, split: true, alpha: k, chance: 0.6 }), 'lightning')],
      start: () => [bolt(0, 0.2, -2.2), wave(0.02, 0.32, { kind: 'jagged', jag: 0.2, regen: 0.05, r0: 0.4, r1: 3.4, w0: 2, cols: BOLT, glow: P.mid }), parts(0.02, 0.4, { n: 14, z: 0.3, floor: true, shape: 'streak', speed: [8, 20], up: [1, 8], grav: 26, drag: 2.5, life: [0.15, 0.32], len: 0.045, cols: BOLT, core: P.core, glow: P.hot }), glow(0, 0.2, 30, P.hot, 0.6)],
      step: () => [parts(0, 0.3, { n: 7, z: 0.3, floor: true, shape: 'streak', speed: [6, 15], up: [1, 6], grav: 24, drag: 2.5, life: [0.12, 0.26], len: 0.045, cols: BOLT, core: P.core })],
      hit: () => [bolt(0, 0.16, 1.6, 22), wave(0, 0.26, { kind: 'jagged', jag: 0.22, regen: 0.05, r0: 0.3, r1: 2.6, w0: 2, cols: BOLT }), parts(0, 0.36, { n: 12, z: 2.6, shape: 'streak', speed: [8, 20], up: [-2, 8], grav: 22, drag: 2.5, life: [0.14, 0.3], len: 0.045, cols: BOLT, core: P.core, glow: P.hot })],
      finish: () => [
        bolt(0, 0.24, -3, 34), bolt(0.05, 0.22, 2.4, 30), bolt(0.11, 0.2, 0.6, 28),
        wave(0, 0.4, { kind: 'jagged', jag: 0.24, regen: 0.05, r0: 0.5, r1: 6, w0: 3, cols: BOLT, glow: P.mid }), wave(0.08, 0.45, { kind: 'jagged', jag: 0.3, regen: 0.06, r0: 0.4, r1: 4, w0: 1, cols: [P.hot, P.mid, P.deep], sd: 1 }),
        wave(0, 0.34, { air: true, kind: 'jagged', jag: 0.24, regen: 0.05, r0: 0.4, r1: 4, w0: 2, cols: BOLT }),
        parts(0, 0.6, { n: 36, z: 2.4, shape: 'streak', speed: [9, 26], up: [-2, 14], grav: 26, drag: 2.3, life: [0.18, 0.5], len: 0.045, size: [1, 2], cols: BOLT, core: P.core, glow: P.hot }),
        it(0.1, 0.7, 'ground', (g, lt, C, b) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5, L = 3.4 + (i % 3) * 1.1; g.bolt({ x0: b.x, y0: b.y, z0: 0.1, x1: b.x + Math.cos(a) * L, y1: b.y + Math.sin(a) * L * 0.62, z1: 0.1, seed: b.seed + 40 + i, regen: 0.06, disp: 0.14, depth: 4, branches: 1, cols: BOLT, alpha: 1 - sat(lt / 0.7) }); } }, 'lightning'),
        glow(0, 0.24, 40, P.hot, 0.7),
      ],
      dash: () => [it(0, 0.22, 'front', (g, lt, C, b) => g.bolt({ x0: b.x, y0: b.y, z0: 3, x1: b.x1, y1: b.y1, z1: 3, seed: b.seed, regen: 0.04, disp: 0.07, depth: 5, branches: 2, w: lt < 0.08 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.08) / 0.14) }), 'lightning')],
    };
  },

  emperor: (P) => ({
    stage: { dark: 0.58, pool: 40, rim: 0.8, rimCol: P.hot, floor: 0.3, floorCol: P.mid },
    trail: { col: P.mid, tint: 0.62, life: 0.36, alpha: 0.5 },
    fx: [
      ground((g, lt, C, k) => g.ring({ x: C.hx, y: C.hy, r: 1.7, w: 1, col: P.mid, alpha: 0.8 * k, glow: P.mid })),
      amb((g, lt, C, k) => g.column({ x: C.hx, y: C.hy, r: 1.5, h: 7, n: 12, seed: C.seed + 3, lt, speed: 9, cols: [P.hot, P.mid, P.deep], len: 5, k: 0.8 * k, core: P.core, split: true })),
    ],
    start: () => [wave(0, 0.6, { r0: 0.4, r1: 4.6, w0: 1, w1: 1, ease: 'out', cols: [P.core, P.hot, P.mid], glow: P.mid }), parts(0, 0.7, { n: 12, z: 0, floor: true, r: [0.6, 1.8], radial: false, shape: 'vline', up: [9, 17], life: [0.3, 0.55], len: 6, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.hot })],
    step: () => [parts(0, 0.4, { n: 5, z: 0.2, floor: true, r: [0.4, 1.2], radial: false, shape: 'vline', up: [8, 14], life: [0.2, 0.36], len: 4, cols: [P.hot, P.mid], core: P.core })],
    hit: () => [wave(0, 0.36, { r0: 0.3, r1: 3, w0: 1, w1: 1, cols: [P.core, P.hot, P.mid] }), parts(0, 0.5, { n: 9, z: [1, 4], shape: 'vline', speed: [1, 5], up: [6, 13], life: [0.25, 0.45], len: 5, cols: [P.core, P.hot], core: P.core, glow: P.hot }), glint(0, 0.22, { col: P.hot, glow: P.mid, r: 6 })],
    finish: () => [
      it(0, 0.6, 'split', (g, lt, C, b) => g.beam({ x: b.x, y: b.y, z0: 0, z1: 28, w: lt < 0.12 ? 5 : lt < 0.3 ? 3 : 1, cols: [P.core, P.mid], alpha: 1 - sat((lt - 0.2) / 0.4) }), 'light'),
      wave(0, 0.55, { r0: 0.5, r1: 6, w0: 2, w1: 1, cols: [P.core, P.hot, P.mid], glow: P.mid }), wave(0.12, 0.6, { r0: 0.4, r1: 4.2, w0: 1, w1: 1, cols: [P.hot, P.mid, P.deep], sd: 1 }),
      wave(0, 0.4, { air: true, r0: 0.4, r1: 4, w0: 2, w1: 1, cols: [P.core, P.hot, P.mid] }),
      parts(0, 0.9, { n: 26, z: 0, floor: true, r: [0.4, 3.4], radial: false, shape: 'vline', up: [10, 24], life: [0.35, 0.7], stagger: 0.2, len: 8, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.hot }),
      parts(0, 0.9, { n: 14, z: 3, sd: 2, shape: 'diamond', speed: [3, 10], up: [2, 9], grav: 16, drag: 1.4, life: [0.5, 0.85], size: [1, 2], cols: [P.core, P.hot], glow: P.hot }),
      glow(0, 0.3, 36, P.mid, 0.6), glint(0, 0.3, { col: P.core, glow: P.hot, r: 9 }),
    ],
    dash: () => [streak(0.4, { col: P.mid, w: 1, node: P.hot, glow: P.mid })],
  }),

  copycat: (P) => ({
    stage: { dark: 0.52, pool: 42, rim: 0.75, rimCol: P.hot, floor: 0.3, floorCol: P.mid },
    trail: { col: P.hot, tint: 0.45, life: 0.42, alpha: 0.6, step: 2 },
    fx: [amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.3, 5.5], lt, n: 7, seed: C.seed + 3, loop: 1.1, life: [0.6, 1], up: [0.6, 2], r: [0.7, 2], radial: false, shape: 'diamond', size: [1, 2], cols: [P.core, P.hot, P.mid], alpha: 0.9 * k, split: true }))],
    start: () => [wave(0, 0.36, { kind: 'poly', n: 4, rot: 0.785, r0: 0.4, r1: 3.6, w0: 2, cols: [P.core, P.hot, P.mid], glow: P.hot }), wave(0.08, 0.36, { kind: 'poly', n: 4, r0: 0.3, r1: 2.6, w0: 1, cols: [P.hot, P.mid], sd: 1 }), glint(0, 0.26, { col: P.core, glow: P.hot, r: 7 })],
    step: () => [it(0, 0.24, 'split', (g, lt, C, b) => g.poly({ x: b.x, y: b.y, z: b.z + 3.4, r: 0.6 + lt * 5, n: 4, rot: 0.785, w: 1, col: lt < 0.1 ? P.core : P.hot, alpha: 1 - lt / 0.24 }), 'waves')],
    hit: () => [it(0, 0.3, 'split', (g, lt, C, b) => g.poly({ x: b.x, y: b.y, z: b.z + 3.4, r: 0.8 + lt * 8, n: 4, rot: 0.785 + lt * 2, w: lt < 0.1 ? 2 : 1, col: lt < 0.1 ? P.core : P.hot, alpha: 1 - lt / 0.3 }), 'waves'), parts(0, 0.6, { n: 10, z: 3.2, shape: 'shard', speed: [4, 11], up: [1, 8], grav: 26, drag: 1.2, life: [0.35, 0.55], size: [2, 3], cols: [P.core, P.hot, P.mid], core: P.core, glow: P.hot })],
    finish: () => [
      it(0, 0.5, 'split', (g, lt, C, b) => { const a = 1 - sat(lt / 0.5); g.poly({ x: b.x, y: b.y, z: b.z + 3.4, r: 1 + lt * 11, n: 4, rot: 0.785 + lt * 1.5, w: lt < 0.12 ? 3 : 1, col: lt < 0.12 ? P.core : P.hot, alpha: a }); g.poly({ x: b.x, y: b.y, z: b.z + 3.4, r: 0.6 + lt * 7, n: 4, rot: -lt * 2, w: 1, col: P.mid, alpha: a }); }, 'waves'),
      wave(0, 0.45, { kind: 'poly', n: 4, rot: 0.785, r0: 0.5, r1: 5.6, w0: 2, cols: [P.core, P.hot, P.mid], glow: P.hot }),
      parts(0, 1.1, { n: 30, z: 3, shape: 'shard', speed: [5, 16], up: [1, 13], grav: 30, rest: 0.25, drag: 1, life: [0.6, 1], size: [2, 4], spin: 10, cols: [P.core, P.core, P.hot, P.mid], colMode: 'random', core: P.core, glow: P.hot, shadow: true }),
      parts(0.02, 0.9, { n: 12, z: 3, sd: 2, shape: 'diamond', speed: [2, 8], up: [2, 8], grav: 12, drag: 1.4, life: [0.5, 0.9], size: [1, 2], cols: [P.core, P.hot], glow: P.hot }),
      glow(0, 0.28, 34, P.hot, 0.6), glint(0, 0.3, { col: P.core, glow: P.hot, r: 9 }), glint(0.14, 0.24, { col: P.core, glow: P.hot, r: 5, dx: 1.8, z: 5 }),
    ],
    dash: () => [streak(0.34, { col: P.hot, w: 1, dash: 0.9 })],
  }),

  giant: (P) => {
    const SM = ['#c98ab0', '#553a66', '#24142f'];
    return {
      stage: { dark: 0.56, pool: 44, rim: 0.8, rimCol: P.hot, floor: 0.4, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.6, life: 0.3, alpha: 0.45, step: 2.6 },
      fx: [amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0, 1.5], lt, n: 12, seed: C.seed + 3, loop: 0.9, life: [0.7, 1.2], up: [2.2, 5.5], turb: 0.3, r: [0.3, 2.2], radial: false, shape: 'ember', size: [1, 2], cols: [P.core, P.hot, P.pink || P.hot, P.mid, P.deep], glow: P.mid, alpha: k, split: true }))],
      start: () => [
        it(0, 1.1, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.16, r: 3.4, n: 7, seed: b.seed, cols: [P.core, P.hot, P.ink || '#0a0412'], life: 1.1 }), 'ground'),
        it(0, 0.9, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 8, seed: b.seed + 1, r0: 0.5, r1: 3.4, life: [0.6, 0.9], size: [2, 4], cols: SM, alpha: 0.6 }), 'dust'),
        wave(0, 0.34, { kind: 'jagged', jag: 0.14, r0: 0.4, r1: 3.6, w0: 3, cols: [P.core, P.hot, P.mid], glow: P.mid }),
        parts(0, 0.9, { n: 8, z: 0.2, floor: true, shape: 'chunk', r: [0.4, 1.6], speed: [2, 6], up: [6, 13], grav: 40, rest: 0.25, life: [0.7, 0.9], size: [2, 3], cols: [P.deep, P.dark, '#3a2648'], colMode: 'random', dark: '#0a0412', shadow: true, tag: 'debris' }),
      ],
      step: () => [it(0, 0.6, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 4, seed: b.seed, r0: 0.3, r1: 1.8, life: [0.4, 0.6], size: [2, 3], cols: SM, alpha: 0.5 }), 'dust')],
      hit: () => [
        it(0, 1.0, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.14, r: 3, n: 6, seed: b.seed, cols: [P.core, P.hot, '#0a0412'], life: 1.0 }), 'ground'),
        wave(0, 0.3, { kind: 'jagged', jag: 0.14, r0: 0.4, r1: 3.2, w0: 3, cols: [P.core, P.hot, P.mid] }),
        parts(0, 0.5, { n: 16, z: 2.6, shape: 'streak', speed: [8, 20], up: [0, 11], grav: 26, drag: 2.3, life: [0.18, 0.4], len: 0.045, size: [1, 2], cols: [P.core, P.hot, P.mid], core: P.core, glow: P.hot }),
      ],
      finish: () => [
        // (his ultimate is a dunk: the dunk system breaks the floor itself - cracks only here, never a second crater)
        it(0, 2.2, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.2, r: 6.5, n: 9, seed: b.seed, cols: [P.core, P.hot, '#0a0412'], life: 2.2 }), 'ground'),
        wave(0, 0.42, { kind: 'jagged', jag: 0.16, r0: 0.6, r1: 7, w0: 4, cols: [P.core, P.hot, P.mid], glow: P.mid }), wave(0.08, 0.5, { kind: 'circle', r0: 0.4, r1: 5, w0: 2, cols: [P.hot, P.mid, P.deep], sd: 1 }),
        wave(0, 0.36, { air: true, kind: 'jagged', jag: 0.14, r0: 0.5, r1: 4.4, w0: 3, cols: [P.core, P.hot, P.mid] }),
        parts(0, 1.6, { n: 26, z: 0.2, floor: true, r: [0.3, 1.8], shape: 'chunk', speed: [4, 15], up: [6, 22], grav: 46, rest: 0.25, life: [0.9, 1.5], size: [1.4, 3], cols: [P.deep, P.dark, '#3a2648', '#52386a'], colMode: 'random', dark: '#0a0412', shadow: true, tag: 'debris' }),
        parts(0, 0.6, { n: 40, z: 0.3, floor: true, sd: 2, shape: 'streak', speed: [9, 26], up: [2, 17], grav: 28, drag: 2.3, life: [0.2, 0.55], len: 0.045, size: [1, 2], cols: [P.core, P.hot, P.pink || P.hot, P.mid], core: P.core, glow: P.hot }),
        it(0, 1.6, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 14, seed: b.seed + 5, r0: 0.8, r1: 6, life: [0.9, 1.5], size: [3, 5], cols: SM, alpha: 0.65 }), 'dust'),
        glow(0, 0.3, 44, P.hot, 0.7, 1),
      ],
      dash: () => [streak(0.3, { col: P.hot, w: 2, glow: P.mid })],
    };
  },

  phantom: (P) => ({
    stage: { dark: 0.5, pool: 40, rim: 0.6, rimCol: P.hot, floor: 0.22, floorCol: P.mid },
    trail: { col: P.hot, tint: 0.75, life: 0.5, alpha: 0.38, step: 1.9 },
    fx: [{ t: 0, pass: 'split', tag: 'mist', fn: (g, lt, C) => { if (C.env > 0.03) g.mist({ x: C.hx, y: C.hy, lt, n: 7, seed: C.seed + 3, r: [0.4, 2.4], z: [0.1, 1.6], w: [7, 15], cols: [P.core, P.hot, P.mid], alpha: 0.5 * C.env, swirl: 0.7, split: true }); } }],
    start: () => [wave(0, 0.6, { r0: 0.4, r1: 4.4, w0: 1, w1: 1, ease: 'out', cols: [P.core, P.hot, P.mid] }), it(0, 1, 'split', (g, lt, C, b) => g.mist({ x: b.x, y: b.y, lt, n: 8, seed: b.seed, r: [0.5, 3 + lt * 3], z: [0.1, 1.4], w: [9, 18], cols: [P.core, P.hot, P.mid], alpha: 0.55 * (1 - lt), swirl: 1.2, split: true }), 'mist')],
    step: () => [parts(0, 0.5, { n: 4, z: [0.5, 4], shape: 'px', r: [0.3, 1], radial: false, up: [1, 3], life: [0.3, 0.5], cols: [P.core, P.hot] })],
    hit: () => [wave(0, 0.4, { r0: 0.3, r1: 3, w0: 1, w1: 1, cols: [P.core, P.hot, P.mid] }), glint(0, 0.22, { col: P.core, glow: P.hot, r: 5 })],
    finish: () => [
      wave(0, 0.6, { r0: 0.4, r1: 6, w0: 1, w1: 1, cols: [P.core, P.hot, P.mid], glow: P.mid }), wave(0.14, 0.6, { r0: 0.3, r1: 4, w0: 1, w1: 1, cols: [P.hot, P.mid, P.deep], sd: 1 }),
      wave(0, 0.44, { air: true, r0: 0.4, r1: 4, w0: 1, w1: 1, cols: [P.core, P.hot, P.mid] }),
      it(0, 1.5, 'split', (g, lt, C, b) => g.mist({ x: b.x, y: b.y, lt, n: 12, seed: b.seed, r: [0.6, 2.5 + lt * 4], z: [0.1, 2], w: [10, 22], cols: [P.core, P.hot, P.mid], alpha: 0.6 * (1 - lt / 1.5), swirl: 1.6, split: true }), 'mist'),
      parts(0, 0.9, { n: 16, z: [1, 5], shape: 'px', speed: [2, 9], up: [0, 4], drag: 2.4, life: [0.5, 0.9], cols: [P.core, P.hot, P.mid], glow: P.mid }),
      glow(0, 0.3, 30, P.mid, 0.5), glint(0, 0.3, { col: P.core, glow: P.hot, r: 8 }),
    ],
    dash: () => [streak(0.5, { col: P.mid, w: 1, dash: 0.7 })],
  }),

  ace: (P) => {
    const BOLT = [P.core, P.hot, P.mid];
    return {
      stage: { dark: 0.56, pool: 40, rim: 0.85, rimCol: P.hot, floor: 0.36, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.58, life: 0.3, alpha: 0.55, step: 1.9 },
      fx: [
        amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 3], lt, n: 12, seed: C.seed + 3, loop: 0.5, life: [0.25, 0.45], up: [7, 15], r: [0.4, 1.4], radial: false, shape: 'streak', len: 0.05, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, alpha: k, split: true })),
        amb((g, lt, C, k) => g.arcs({ x: C.hx, y: C.hy, n: 2, seed: C.seed + 5, r: 1.1, z0: C.hz + 0.5, z1: C.hz + 5.5, reach: 2.5, regen: 0.09, cols: BOLT, split: true, alpha: k, chance: 0.45 }), 'lightning'),
      ],
      start: () => [wave(0, 0.34, { kind: 'jagged', jag: 0.26, regen: 0.06, r0: 0.4, r1: 3.6, w0: 2, cols: BOLT, glow: P.mid }), parts(0, 0.5, { n: 18, z: 0.2, floor: true, r: [0.3, 1.4], radial: false, shape: 'streak', up: [12, 26], life: [0.2, 0.4], len: 0.05, cols: BOLT, core: P.core, glow: P.hot }), glow(0, 0.22, 30, P.mid, 0.6)],
      step: () => [parts(0, 0.3, { n: 7, z: [0.5, 4], shape: 'streak', speed: [6, 14], up: [0, 6], drag: 2.5, life: [0.12, 0.26], len: 0.05, cols: BOLT, core: P.core })],
      hit: () => [wave(0, 0.28, { kind: 'jagged', jag: 0.26, regen: 0.06, r0: 0.3, r1: 2.8, w0: 2, cols: BOLT }), it(0, 0.24, 'split', (g, lt, C, b) => g.arcs({ x: b.x, y: b.y, n: 5, seed: b.seed, r: 1.5, z0: b.z + 0.5, z1: b.z + 6, reach: 4, regen: 0.05, cols: BOLT, split: true, alpha: 1 - lt / 0.24 }), 'lightning'), parts(0, 0.4, { n: 14, z: 3, shape: 'streak', speed: [9, 22], up: [-2, 9], grav: 20, drag: 2.5, life: [0.14, 0.32], len: 0.05, cols: BOLT, core: P.core, glow: P.hot })],
      finish: () => [
        wave(0, 0.4, { kind: 'jagged', jag: 0.28, regen: 0.05, r0: 0.5, r1: 6.4, w0: 3, cols: BOLT, glow: P.mid }), wave(0.1, 0.46, { kind: 'jagged', jag: 0.34, regen: 0.07, r0: 0.4, r1: 4.2, w0: 1, cols: [P.hot, P.mid, P.deep], sd: 1 }),
        wave(0, 0.34, { air: true, kind: 'jagged', jag: 0.26, regen: 0.05, r0: 0.4, r1: 4.2, w0: 2, cols: BOLT }),
        it(0, 0.4, 'split', (g, lt, C, b) => g.arcs({ x: b.x, y: b.y, n: 8, seed: b.seed, r: 2.2, z0: b.z + 0.3, z1: b.z + 7, reach: 5, regen: 0.05, cols: BOLT, split: true, alpha: 1 - lt / 0.4 }), 'lightning'),
        parts(0, 0.6, { n: 38, z: 3, shape: 'streak', speed: [10, 28], up: [-3, 14], grav: 22, drag: 2.4, life: [0.18, 0.5], len: 0.05, size: [1, 2], cols: BOLT, core: P.core, glow: P.hot }),
        parts(0.02, 0.9, { n: 14, z: 0, floor: true, sd: 2, r: [0.4, 3], radial: false, shape: 'streak', up: [10, 24], life: [0.25, 0.5], stagger: 0.3, len: 0.06, cols: [P.hot, P.mid, P.deep], core: P.core }),
        glow(0, 0.26, 40, P.mid, 0.7), glint(0, 0.3, { col: P.core, glow: P.hot, r: 9 }),
      ],
      dash: () => [streak(0.3, { col: P.hot, w: 2, glow: P.mid })],
    };
  },

  star: (P) => {
    const FIRE = [P.core, P.hot, P.mid, P.deep, P.dark];
    const SM = ['#d8823a', '#5c2a16', '#1e0e08'];
    const flames = (t, d, r, h, n) => it(t, d, 'split', (g, lt, C, b) => g.flames({ x: b.x, y: b.y, z: 0, r, n, h, lt, seed: b.seed, cols: FIRE, w: 3, amp: 2.4, speed: 1.6, k: Math.min(1, lt / 0.08) * (1 - sat((lt - d * 0.45) / (d * 0.55))), split: true }), 'energy');
    return {
      stage: { dark: 0.56, pool: 42, rim: 0.85, rimCol: P.hot, floor: 0.42, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.62, life: 0.3, alpha: 0.5, step: 2 },
      fx: [amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0, 2], lt, n: 14, seed: C.seed + 3, loop: 0.7, life: [0.5, 0.95], up: [3, 7.5], turb: 0.3, r: [0.3, 1.8], radial: false, shape: 'ember', size: [1, 2], cols: FIRE, glow: P.mid, alpha: k, split: true }))],
      start: () => [flames(0, 0.7, 1.3, 4.5, 9), wave(0, 0.36, { kind: 'jagged', jag: 0.18, regen: 0.07, r0: 0.4, r1: 3.6, w0: 3, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid }), parts(0, 0.6, { n: 16, z: 0.2, floor: true, shape: 'streak', speed: [3, 10], up: [8, 20], grav: 34, drag: 1.8, life: [0.25, 0.5], len: 0.045, cols: FIRE, core: P.core, glow: P.hot })],
      step: () => [parts(0, 0.5, { n: 7, z: [0.2, 2], shape: 'ember', r: [0.2, 1], radial: false, up: [4, 9], turb: 0.3, life: [0.3, 0.5], size: [1, 2], cols: FIRE, glow: P.mid })],
      hit: () => [flames(0, 0.45, 1.1, 3.4, 7), wave(0, 0.3, { kind: 'jagged', jag: 0.18, regen: 0.07, r0: 0.3, r1: 2.8, w0: 2, cols: [P.core, P.hot, P.mid] }), parts(0, 0.45, { n: 14, z: 2.8, shape: 'streak', speed: [7, 18], up: [0, 12], grav: 28, drag: 2, life: [0.18, 0.4], len: 0.045, cols: FIRE, core: P.core, glow: P.hot })],
      finish: () => [
        flames(0, 1.3, 2.2, 6.5, 13), flames(0.04, 0.9, 1.1, 8, 7),
        it(0, 3, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 2.6, col: '#120402', alpha: 0.5 * (1 - sat((lt - 1.8) / 1.2)), dither: true }), 'ground'),
        wave(0, 0.44, { kind: 'jagged', jag: 0.2, regen: 0.07, r0: 0.5, r1: 6.6, w0: 4, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid }), wave(0.1, 0.5, { kind: 'jagged', jag: 0.26, regen: 0.08, r0: 0.4, r1: 4.4, w0: 2, cols: [P.hot, P.mid, P.deep], sd: 1 }),
        wave(0, 0.36, { air: true, kind: 'jagged', jag: 0.2, regen: 0.07, r0: 0.4, r1: 4.4, w0: 3, cols: [P.core, P.hot, P.mid] }),
        parts(0, 0.7, { n: 40, z: 1.5, shape: 'streak', speed: [6, 22], up: [3, 22], grav: 34, drag: 1.9, life: [0.22, 0.6], len: 0.045, size: [1, 2], cols: FIRE, core: P.core, glow: P.hot }),
        parts(0.05, 1.6, { n: 26, z: [0, 2], sd: 2, r: [0.3, 3.4], radial: false, shape: 'ember', up: [3, 9], turb: 0.4, life: [0.7, 1.3], stagger: 0.4, size: [1, 2], cols: FIRE, glow: P.mid }),
        parts(0, 1, { n: 7, z: [2, 6], sd: 3, shape: 'star', speed: [3, 9], up: [1, 6], drag: 2, life: [0.5, 0.9], size: [2, 4], cols: [P.core, P.hot], glow: P.hot }),
        it(0.05, 1.5, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 10, seed: b.seed + 5, r0: 0.8, r1: 5, life: [0.8, 1.3], size: [2, 4], cols: SM, alpha: 0.55, rise: 2.4 }), 'dust'),
        glow(0, 0.3, 44, P.mid, 0.75, 2),
      ],
      dash: () => [streak(0.34, { col: P.mid, w: 2, glow: P.mid })],
    };
  },

  gold: (P) => ({
    stage: { dark: 0.54, pool: 40, rim: 0.85, rimCol: P.hot, floor: 0.34, floorCol: P.mid },
    trail: { col: P.hot, tint: 0.6, life: 0.32, alpha: 0.5 },
    fx: [
      ground((g, lt, C, k) => g.ring({ x: C.hx, y: C.hy, r: 1.8, w: 1, kind: 'poly', n: 8, rot: lt * 0.4, col: P.mid, alpha: 0.85 * k, glow: P.mid })),
      amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.3, 6], lt, n: 7, seed: C.seed + 3, loop: 1.3, life: [0.35, 0.6], r: [0.5, 1.8], radial: false, shape: 'star', size: [1.5, 3], cols: [P.core, P.hot], glow: P.hot, alpha: k, split: true })),
    ],
    start: () => [wave(0, 0.4, { kind: 'poly', n: 8, r0: 0.4, r1: 3.6, w0: 2, cols: [P.core, P.hot, P.mid], glow: P.hot }), glint(0, 0.3, { col: P.core, glow: P.hot, r: 9 }), parts(0, 0.7, { n: 8, z: [1, 5], shape: 'diamond', speed: [2, 6], up: [1, 5], drag: 2, life: [0.4, 0.65], size: [1, 2], cols: [P.core, P.hot], glow: P.hot })],
    step: () => [glint(0, 0.2, { col: P.core, glow: P.hot, r: 4, z: 4.5 })],
    hit: () => [wave(0, 0.32, { kind: 'poly', n: 8, r0: 0.3, r1: 2.8, w0: 2, cols: [P.core, P.hot, P.mid] }), parts(0, 0.6, { n: 10, z: 3, shape: 'diamond', speed: [4, 11], up: [2, 9], grav: 20, drag: 1.4, life: [0.35, 0.55], size: [1, 2.4], cols: [P.core, P.hot, P.mid], glow: P.hot }), glint(0, 0.22, { col: P.core, glow: P.hot, r: 6 })],
    finish: () => [
      wave(0, 0.46, { kind: 'poly', n: 8, r0: 0.5, r1: 6, w0: 3, cols: [P.core, P.hot, P.mid], glow: P.hot }), wave(0.1, 0.5, { kind: 'poly', n: 8, rot: 0.39, r0: 0.4, r1: 4.2, w0: 1, cols: [P.hot, P.mid, P.deep], sd: 1 }),
      wave(0, 0.38, { air: true, kind: 'poly', n: 8, r0: 0.4, r1: 4, w0: 2, cols: [P.core, P.hot, P.mid] }),
      it(0, 1.6, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 0.5 + 2.6 * sat(lt / 0.3), col: P.mid, alpha: 0.4 * (1 - sat((lt - 0.7) / 0.9)), dither: true }), 'waves'),
      parts(0, 1.2, { n: 28, z: 3, shape: 'diamond', speed: [4, 15], up: [3, 15], grav: 30, rest: 0.35, drag: 1, life: [0.7, 1.1], size: [1, 2.6], cols: [P.core, P.hot, P.hot, P.mid], colMode: 'random', glow: P.hot, glowK: 0.6, shadow: true }),
      parts(0, 0.5, { n: 14, z: 3.2, sd: 2, shape: 'streak', speed: [10, 22], up: [-2, 8], drag: 2.8, life: [0.16, 0.34], len: 0.05, cols: [P.core, P.hot, P.mid], core: P.core }),
      glow(0, 0.3, 36, P.hot, 0.65), glint(0, 0.34, { col: P.core, glow: P.hot, r: 12 }), glint(0.12, 0.26, { col: P.core, glow: P.hot, r: 6, dx: 2, z: 5.5 }), glint(0.22, 0.24, { col: P.core, glow: P.hot, r: 5, dx: -1.7, z: 2 }), glint(0.32, 0.22, { col: P.core, glow: P.hot, r: 4, dx: 0.8, z: 6.5 }),
    ],
    dash: () => [streak(0.34, { col: P.hot, w: 1, node: P.core, glow: P.hot })],
  }),

  thief: (P) => {
    const CRIM = '#e0263a';
    const pull = (t, d, r, n) => it(t, d, 'split', (g, lt, C, b) => g.gather({ x: b.x, y: b.y, z: b.z + 3.2, lt, n, seed: b.seed, dur: [d * 0.6, d], r, z0: [0, 6], swirl: 0.9, pow: 2.4, len: 0.06, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true }), 'energy');
    return {
      stage: { dark: 0.62, pool: 36, rim: 0.85, rimCol: P.hot, floor: 0.2, floorCol: P.mid },
      trail: { col: P.deep, tint: 0.8, life: 0.4, alpha: 0.55, step: 1.9 },
      fx: [
        ground((g, lt, C, k) => g.pool({ x: C.hx, y: C.hy, r: 1.9, col: '#07030f', alpha: 0.5 * k })),
        amb((g, lt, C, k) => g.gather({ x: C.hx, y: C.hy, z: C.hz + 3, lt, n: 9, seed: C.seed + 3, loop: 0.6, dur: [0.35, 0.55], r: [2.2, 4], z0: [0, 5], swirl: 1.1, pow: 2, len: 0.06, cols: [P.deep, P.mid, P.hot], alpha: k, split: true }), 'energy'),
      ],
      start: () => [pull(0, 0.4, [3, 6], 22), wave(0.02, 0.4, { kind: 'jagged', jag: 0.18, regen: 0.08, r0: 5, r1: 0.6, w0: 1, w1: 2, ease: 'in3', cols: [P.deep, P.mid, P.hot] })],
      step: () => [pull(0, 0.26, [1.5, 3], 8)],
      hit: () => [pull(0, 0.3, [2.5, 5], 16), wave(0.22, 0.3, { kind: 'jagged', jag: 0.2, regen: 0.07, r0: 0.3, r1: 2.8, w0: 2, cols: [P.core, P.hot, P.mid], sd: 1 }), glint(0.2, 0.22, { col: CRIM, glow: P.mid, r: 6 })],
      finish: () => [
        pull(0, 0.24, [3, 7], 30),
        it(0.2, 1.9, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 0.6 + 2.8 * sat(lt / 0.25), col: '#07030f', alpha: 0.5 * (1 - sat((lt - 1.0) / 0.9)) }), 'waves'),
        wave(0.2, 0.44, { kind: 'jagged', jag: 0.2, regen: 0.06, r0: 0.5, r1: 6.2, w0: 3, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, sd: 1 }), wave(0.28, 0.5, { kind: 'dash', n: 14, frac: 0.45, r0: 0.4, r1: 4.4, w0: 2, cols: [CRIM, '#7a2cc8', P.deep], sd: 2 }),
        wave(0.2, 0.36, { air: true, kind: 'jagged', jag: 0.2, regen: 0.06, r0: 0.4, r1: 4, w0: 2, cols: [P.core, P.hot, P.mid], sd: 3 }),
        parts(0.2, 0.7, { n: 30, z: 3, shape: 'streak', speed: [8, 22], up: [-2, 12], grav: 22, drag: 2.4, life: [0.2, 0.5], len: 0.05, size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.mid }),
        parts(0.22, 1.1, { n: 12, z: [1, 5], sd: 2, shape: 'shard', speed: [3, 10], up: [2, 9], grav: 22, drag: 1.2, life: [0.6, 0.9], size: [2, 3], cols: [P.hot, P.mid, CRIM], colMode: 'random', core: P.core }),
        glow(0.2, 0.28, 34, P.mid, 0.6), glint(0.2, 0.3, { col: CRIM, glow: P.mid, r: 9 }),
      ],
      dash: () => [streak(0.4, { col: P.mid, w: 1, dash: 0.6, glow: P.mid })],
    };
  },
};

// ---------------------------------------------------------------- the scripts (one per Style; kind: overlay)
const AURA_H = 0.8;          // the game camera is not pushed in on an ultimate: the Awakening's flame, a size down
function build(id) {
  const base = SCRIPTS[id], mk = KITS[id]; if (!base || !mk) return null;
  const P = base.pal || {}, k = mk(P), A = base.aura || {};
  return {
    id: `ult.${id}`, style: id, overlay: true, pal: P, tail: k.tail ?? 2.4, linger: k.linger ?? 0.7, max: k.max ?? 10,
    stage: k.stage, trail: k.trail, fx: k.fx || [],
    impactFrames: [{ bg: P.ink || '#05030a', lines: P.hot, sil: P.core, others: P.deep || P.mid }, { bg: P.dark || '#0a0612', lines: P.mid, sil: '#ffffff', others: P.deep || P.mid }],
    aura: { ...A, k: null, h: Math.max(8, Math.round((A.h ?? 14) * AURA_H)), base: k.auraBase ?? 0.7 },
    beat: (kind) => (k[kind] ? k[kind]() : null),
    dash: () => (k.dash ? k.dash() : null),
  };
}
export const ULT = {};
for (const id of Object.keys(KITS)) { const sc = build(id); if (sc) ULT[id] = sc; }
export const ultFor = (abilityId) => ULT[String(abilityId || '').split('.')[0]] || null;
// anime-34 (Styles vol IV, docs/anime/styles4-core.md s.14): a Style adds its live ultimate from its own files -
// registerUlt(styleId, kit(P) -> { stage, trail, fx, start, step, hit, finish, dash, tail, linger, max }) - built like
// the twelve above against its live script's palette (registerLiveScript first). Returns an off().
export function registerUlt(id, kit) {
  KITS[id] = kit;
  const sc = build(id);
  if (!sc) { delete KITS[id]; throw new Error(`registerUlt: no live script '${id}' (registerLiveScript first)`); }
  ULT[id] = sc;
  return () => { if (KITS[id] === kit) { delete KITS[id]; delete ULT[id]; } };
}
export const BEATS = ['start', 'step', 'hit', 'finish'];

// ---------------------------------------------------------------- the wiring: the game's events drive it
// api = the live runner (index.js): api.ult = { start(script, who, o), beat(kind, at), end(linger, force), soft(on) }, api.run.
export function installUlt(anime, api) {
  const bus = anime?.layer?.bus;
  if (!bus?.on || !api?.ult) return null;
  const U = api.ult, report = (e) => { try { (globalThis.__reportError || console.error)(e, 'live ult'); } catch { /* (fine) */ } };
  let cur = null;          // the move the stage is on: { who, run, id, sc, ended, flight, tl, marks, mi, wait }
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e || {}); } catch (err) { report(err); } });
  const onNow = () => !!(cur && api.run?.ov && api.run.who === cur.who);
  const mine = (e) => onNow() && (e.run ? e.run === cur.run : e.who === cur.who);
  const his = (who) => onNow() && who === cur.who;
  const tlOn = () => !!(cur?.tl && !cur.tl.ended);
  const isUlt = (e) => e.slot === 'a3' || EXTRA.has(e.ab?.id);
  const close = (linger) => { if (tlOn()) { cur.wait = true; return; } U.end(linger ?? cur.sc.linger); };

  const offs = [
    on('ability:start', (e) => {
      if (!e.who || !e.ab || !isUlt(e)) return;
      const sc = ultFor(e.ab.id); if (!sc) return;
      if (!U.start(sc, e.who, { tag: e.ab.id })) return;
      cur = { who: e.who, run: e.run || null, id: e.ab.id, sc, ended: false, flight: false, tl: null, marks: null, mi: 0, wait: false };
      adoptRecent();
      U.beat('start');
      if (BRIEF.has(e.ab.id)) U.end(BRIEF.get(e.ab.id));
    }),
    on('ability:phase', (e) => { if (mine(e)) U.beat('step'); }),
    on('ability:commit', (e) => { if (mine(e)) U.beat('hit'); }),
    on('ability:resolve', (e) => { if (mine(e) && e.ok) U.beat('hit'); }),
    on('ability:cancel', (e) => { if (mine(e)) { cur.ended = true; if (!tlOn()) U.end(0.12); else cur.wait = true; } }),
    on('ability:end', (e) => { if (mine(e)) { cur.ended = true; if (cur.flight) U.soft(true); close(cur.flight ? FLIGHT : null); } }),
    // the game's own moments, by him, while the stage is up
    on('play:shoot.release', (e) => shot(e.who)),
    on('sniper:shot', (e) => shot(e.who)), on('sniper:release', (e) => shot(e.who)),          // (the Sniper's shots announce themselves)
    on('ball:release', (e) => { if (e.kind === 'shot') shot(e.who); }),                      // (the exact launches: the full-court shot, the missile)
    on('play:ball.release', (e) => { if (!e.to && e.kind !== 'pass' && e.kind !== 'drop' && e.kind !== 'loose') shot(e.who); }),
    on('play:finish.rim', (e) => finish(e.who)),
    on('play:dunk.impact', (e) => finish(e.who ?? e.by ?? e.dunker)),
    on('play:ball.score', (e) => finish(e.who)),
    on('play:shoot.scored', (e) => finish(e.who)),
    on('play:act.steal', (e) => { if (his(e.who) && e.target && e.result !== 'whiff' && e.result !== 'miss' && e.result !== 'fail') U.beat('finish'); }),
    on('ball:block', (e) => { if (his(e.who)) U.beat('finish'); }),
  ];
  function shot(who) { if (!his(who) || cur.flight) return; cur.flight = true; U.beat('hit'); if (cur.ended && !tlOn()) { U.soft(true); U.end(FLIGHT, true); } }
  function finish(who) {
    if (!his(who)) return;
    const was = cur.flight;
    U.beat('finish'); cur.flight = false; U.soft(false);
    if (cur.ended && !tlOn()) U.end(0.9, was);
  }

  // the move's own timeline (the Emperor's run, Copy Chain, the contact dunk, the oop, Volume III's pictures): its
  // impact frames are the picture's hits, the last one the finish. Its dim, its vignette and its flat-colour impact
  // shot are switched off (shot.off, the timeline's own switch): the stage is the darkness, and the finish draws its
  // own impact frame with the real silhouettes. Nothing else of the timeline is touched (logic, poses, camera, title).
  // A Style may start its timeline in the ability's start hook, BEFORE 'ability:start' is announced: those wait in
  // `recent` and are adopted when the move is announced (within a frame or two: a room's headless director has
  // already jumped the opening hold, so the timeline's own clock says nothing about how new it is).
  const OFF = new Set(['dim', 'vignette', 'impact']);
  const recent = []; let frameNo = 0;
  const castHas = (def, who) => { for (const p of Object.values(def?.cast || {})) if (p === who) return true; return false; };
  function adopt(tl, def) {
    const ev = def.events || [], imp = ev.filter((e) => e.type === 'impact').map((e) => e.at || 0).sort((a, b) => a - b);
    const marks = imp.map((at, i) => ({ at, kind: i === imp.length - 1 ? 'finish' : 'hit' }));
    for (const e of ev) if (e.type === 'fx' && (e.at || 0) > 0.15 && !imp.some((t) => Math.abs(t - e.at) < 0.2)) marks.push({ at: e.at, kind: 'step' });
    marks.sort((a, b) => a.at - b.at);
    cur.tl = tl; cur.marks = marks; cur.mi = 0;
    while (cur.mi < marks.length && marks[cur.mi].at <= (tl.T ?? 0) - 0.05) cur.mi++;       // (already behind it)
    for (const sh of tl.pres || []) if (OFF.has(sh.type)) sh.off = true;
  }
  api.tlStarted = (tl, def) => {
    if (!tl || tl.ok === false || !def?.cast || def.live) return;
    if (onNow() && castHas(def, cur.who)) { adopt(tl, def); return; }
    recent.push({ tl, def, f: frameNo }); if (recent.length > 4) recent.shift();
  };
  const adoptRecent = () => {
    for (let i = recent.length - 1; i >= 0; i--) { const r = recent[i]; if (!r.tl.ended && frameNo - r.f <= 2 && castHas(r.def, cur.who)) { adopt(r.tl, r.def); break; } }
    recent.length = 0;
  };
  // a room's sim director (headless: it never presents) is only watched, for the same marks
  try {
    const SD = directorFor(anime.hooks);
    if (SD?.play && SD !== anime.anim?.director) { const p0 = SD.play; SD.play = (def) => { const tl = p0(def); try { api.tlStarted(tl, def); } catch (e) { report(e); } return tl; }; }
  } catch (e) { report(e); }

  const frame = () => {
    frameNo++;
    if (!cur) return;
    if (!onNow()) { cur = null; return; }
    const tl = cur.tl; if (!tl) return;
    const T = tl.T ?? 0, M = cur.marks;
    while (M && cur.mi < M.length && M[cur.mi].at <= T + 1e-6) { if (!tl.cancelled) U.beat(M[cur.mi].kind); cur.mi++; }
    if (tl.ended && cur.wait) { cur.wait = false; U.end(tl.cancelled ? 0.12 : cur.flight ? FLIGHT : cur.sc.linger); if (cur.flight && !tl.cancelled) U.soft(true); }
  };
  anime.hooks?.frame?.push(() => { try { frame(); } catch (e) { report(e); } });
  void lerp;
  return { get cur() { return cur; }, off: () => { for (const o of offs) { try { o?.(); } catch { /* (fine) */ } } } };
}
