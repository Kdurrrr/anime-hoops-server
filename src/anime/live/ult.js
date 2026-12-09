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
// (request 14) Styles with no a3: their signature awakened move carries the Style's ult overlay
export const EXTRA = new Set(['star.meteor', 'vampire.timeStop', 'switcher.imagination']);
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
  // (q14) Jackpot: chips, dice and the wheel (no cards: those are the Dealer's and the Joker's). The start throws a
  // stack of chips up; a step kicks chips off the floor; a hit is a die thrown down that bounces; the finish spins a
  // roulette wheel out under the point with a white ball running round its rim, chips and dice raining onto it. It
  // never lands on a number. No flat finish frame.
  jackpot: (P) => {
    const D = SCRIPTS.jackpot?.ultDraw;
    return {
      impactFrames: false,
      stage: { dark: 0.5, pool: 42, rim: 0.7, rimCol: P.hot, floor: 0.34, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.55, life: 0.34, alpha: 0.5 },
      fx: [amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 1.2], lt, n: 8, seed: C.seed + 3, loop: 0.9, life: [0.55, 0.9], up: [3, 6.5], r: [0.5, 1.5], radial: false, shape: 'chip', size: [1, 1.7], spin: 11, cols: [P.core, P.hot, P.mid], core: P.core, alpha: k, split: true }))],
      start: () => [
        it(0, 0.9, 'ground', (g, lt, C, b) => { const u = 1 - Math.pow(1 - sat(lt / 0.12), 3); D.wheel(g, b.x, b.y, 0.6 + 2.0 * u, lt, 1 - sat((lt - 0.55) / 0.3)); }, 'ground'),
        it(0, 0.9, 'split', (g, lt, C, b) => D.thrown(g, { x: b.x, y: b.y, z: 2.5, lt, n: 12, seed: b.seed + 4, speed: [1, 4], up: [6, 11], grav: 30, drag: 1.3, rest: 0.35, life: [0.75, 0.9], spin: 13, mix: [0.85, 0, 0.15], size: [2.6, 3.6], stagger: 0.05 }), 'props'),
        glint(0.02, 0.24, { col: P.core, glow: P.hot, r: 6 }),
      ],
      step: () => [it(0, 0.55, 'split', (g, lt, C, b) => D.thrown(g, { x: b.x, y: b.y, z: 0.05, lt, n: 5, seed: b.seed + 6, speed: [0.6, 2.4], up: [3, 6], grav: 30, drag: 1.4, rest: 0.35, life: [0.45, 0.55], spin: 14, mix: [0.9, 0, 0.1], size: [2.4, 3.2], stagger: 0.02 }), 'props')],
      hit: () => [
        it(0, 1.0, 'split', (g, lt, C, b) => D.thrown(g, { x: b.x, y: b.y, z: b.z + 3, lt, n: 4, seed: b.seed + 7, speed: [3, 7], up: [-1, 4], grav: 34, drag: 1.2, rest: 0.45, life: [0.85, 1.0], spin: 16, mix: [0, 0, 1], size: [3.4, 4], stagger: 0.03 }), 'props'),
        wave(0, 0.3, { kind: 'dash', n: 8, r0: 0.3, r1: 2.2, w0: 2, cols: [P.core, P.hot] }),
      ],
      finish: () => [
        it(0, 1.7, 'ground', (g, lt, C, b) => { const u = 1 - Math.pow(1 - sat(lt / 0.1), 3); D.wheel(g, b.x, b.y, 0.8 + 3.4 * u, lt, 1 - sat((lt - 1.2) / 0.45)); }, 'ground'),
        it(0.05, 1.6, 'back', (g, lt, C, b) => D.ball(g, b.x, b.y, 4.1, lt + 0.05, 1 - sat((lt - 1.15) / 0.4)), 'props'),
        it(0, 1.7, 'split', (g, lt, C, b) => D.thrown(g, { x: b.x, y: b.y, z: b.z + 2.5, lt, n: 30, seed: b.seed + 10, speed: [3, 12], up: [2, 9], grav: 36, drag: 1.3, rest: 0.42, life: [1.4, 1.7], spin: 13, mix: [0.75, 0, 0.25], size: [3, 4.4], stagger: 0.06 }), 'props'),
        wave(0, 0.46, { r0: 0.5, r1: 6.5, w0: 2, w1: 1, cols: [P.core, P.hot, P.mid, P.deep], glow: P.hot }),
        glint(0.04, 0.3, { col: P.core, glow: P.hot, r: 8 }),
      ],
      dash: () => [streak(0.3, { col: P.hot, dash: 1.2, w: 1, glow: P.hot })],
    };
  },

  // (q14) Sniper: precision, not force. The finish rules one ticked line on the floor from him to the rim he attacks,
  // a ring and a dashed ring close down on the rim and lock, and small stars open round it and hang. No light column,
  // no flat finish frame.
  sniper: (P) => {
    // the rim he attacks (or 16 ft along his facing), pinned to the beat
    const aim = (b, C) => b.aim ?? (b.aim = (() => {
      let h = null; try { h = (C.anime || globalThis.anime)?.layer?.engine?.attackHoop?.(C.who); } catch { /* (no hoop) */ }
      if (h && Number.isFinite(h.x)) return { x: h.x, y: h.y, z: 10 };
      const f = C.who?.bodyFacing ?? C.who?.facing ?? 0; return { x: b.x + Math.cos(f) * 16, y: b.y + Math.sin(f) * 10, z: 6 };
    })());
    const ruled = () => it(0, 1.3, 'ground', (g, lt, C, b) => { const A = aim(b, C), u = 1 - Math.pow(1 - sat(lt / 0.22), 3), k = 1 - sat((lt - 0.8) / 0.5); g.floorLine({ x0: b.x, y0: b.y, x1: A.x, y1: A.y, u, col: lt < 0.25 ? P.core : P.hot, w: lt < 0.25 ? 2 : 1, ticks: 3, node: P.core, alpha: k, glow: P.mid }); }, 'energy');
    const lockOn = () => it(0, 1.4, 'back', (g, lt, C, b) => {
      const A = aim(b, C), u = 1 - Math.pow(1 - sat(lt / 0.3), 3), k = 1 - sat((lt - 0.9) / 0.5), flare = lt > 0.3 && lt < 0.42;
      g.ring({ x: A.x, y: A.y, z: A.z, r: lerp(4.5, 1.0, u) + (flare ? (lt - 0.3) * 8 : 0), w: 1, col: flare ? P.core : P.hot, alpha: k, sq: 1 });
      g.ring({ x: A.x, y: A.y, z: A.z, r: lerp(6.5, 1.6, u), w: 1, col: P.mid, alpha: 0.8 * k, sq: 1, kind: 'dash', n: 16, frac: 0.45, rot: lt * 0.6 });
      if (u > 0.95) g.ring({ x: A.x, y: A.y, z: A.z, r: 0.6, w: 1, col: P.core, alpha: k, sq: 1, kind: 'poly', n: 8, rot: TAU / 16 });
      g.lineW(A.x, A.y, 0, A.x, A.y, A.z * sat(lt / 0.3), P.deep, 1, 0.7 * k);
    }, 'energy');
    const starsAt = () => it(0.32, 1.4, 'back', (g, lt, C, b) => { const A = aim(b, C); g.parts({ x: A.x, y: A.y, z: A.z, lt, n: 12, seed: b.seed + 9, shape: 'star', speed: [2, 5], up: [-0.5, 1], drag: 3.2, life: [0.7, 1.1], size: [2, 3], cols: [P.core, P.hot, P.mid], glow: P.mid, glowK: 0.5 }); }, 'sparks');
    return {
      stage: { dark: 0.56, pool: 38, rim: 0.85, rimCol: P.core, floor: 0.22, floorCol: P.mid },
      trail: { col: P.hot, tint: 0.7, life: 0.26, alpha: 0.4 },
      impactFrames: false,
      fx: [
        amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 5], lt, n: 9, seed: C.seed + 3, loop: 1.4, life: [0.9, 1.4], up: [0.8, 1.8], r: [0.6, 2.4], radial: false, shape: 'px', size: 1, cols: [P.core, P.hot, P.mid], alpha: 0.9 * k, split: true })),
        ground((g, lt, C, k) => g.ring({ x: C.hx, y: C.hy, r: 1.5, w: 1, kind: 'dash', n: 16, frac: 0.35, rot: lt * 0.7, col: P.mid, alpha: 0.7 * k })),
      ],
      start: () => [wave(0, 0.4, { r0: 5, r1: 1.4, w0: 1, w1: 1, ease: 'in3', cols: [P.deep, P.mid, P.core] }), wave(0.4, 0.3, { r0: 1.4, r1: 2.2, w0: 1, cols: [P.core, P.mid], sd: 1 }), glint(0.36, 0.26, { col: P.core, glow: P.mid, r: 7 })],
      step: () => [glint(0, 0.2, { col: P.core, glow: P.mid, r: 4 })],
      hit: () => [wave(0, 0.32, { r0: 0.4, r1: 2.6, w0: 1, cols: [P.core, P.hot, P.mid] }), glint(0, 0.24, { col: P.core, glow: P.mid, r: 6 }), parts(0, 0.6, { n: 5, z: [2, 5], shape: 'star', speed: [1, 4], up: [0, 2], life: [0.35, 0.6], size: [2, 3], cols: [P.core, P.hot], glow: P.mid })],
      finish: () => [
        ruled(), lockOn(), starsAt(),
        wave(0, 0.5, { r0: 1.4, r1: 5, w0: 1, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid] }), wave(0.06, 0.5, { r0: 1.4, r1: 3.6, w0: 1, w1: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep], sd: 1 }),
        parts(0, 1.2, { n: 10, z: [1, 6], shape: 'star', speed: [2, 7], up: [-1, 3], drag: 2.2, life: [0.6, 1.1], size: [2, 3], cols: [P.core, P.hot, P.mid], glow: P.mid, glowK: 0.6 }),
        glint(0, 0.34, { col: P.core, glow: P.mid, r: 9 }),
      ],
      dash: () => [streak(0.25, { col: P.core, w: 1, glow: P.mid })],
    };
  },

  // (q14) Lock: a combination lock. A notched dial at his feet turns in clicks; the finish stops its rings one by one,
  // a ring of chain links pulls in round the spot and the floor is squeezed inward once, then a slow pulse. No hexagons
  // or grid (Genius's), no squares or pillars (Judgement's), no flat finish frame.
  lock: (P) => {
    const STEP = (TAU / 24) * 2;
    // a ring of links: long dashes and short ones half a step round, so it reads as a chain
    const links = (g, x, y, r, a, col, col2) => { g.ring({ x, y, r, w: 2, col, alpha: a, kind: 'dash', n: 28, frac: 0.5, rot: 0 }); g.ring({ x, y, r, w: 1, col: col2, alpha: a, kind: 'dash', n: 28, frac: 0.28, rot: (TAU / 28) * 0.61 }); };
    const dialRing = (t, d, r, n, dir, stopAt) => it(t, d, 'ground', (g, lt, C, b) => {
      const k = Math.floor(Math.min(lt, stopAt) / 0.08), rot = dir * k * STEP * 0.5, a = 1 - sat((lt - d * 0.7) / (d * 0.3)), hot = lt >= stopAt && lt < stopAt + 0.08;
      g.ring({ x: b.x, y: b.y, r, w: 1, col: P.mid, alpha: 0.7 * a });
      g.ring({ x: b.x, y: b.y, r: r + 0.2, w: 2, col: hot ? P.core : P.hot, alpha: a, kind: 'dash', n, frac: 0.22, rot });
    }, 'ground');
    const chainIn = (t, d, r0, r1) => it(t, d, 'ground', (g, lt, C, b) => { const u = 1 - Math.pow(1 - sat(lt / 0.24), 3), a = 1 - sat((lt - d * 0.6) / (d * 0.4)), kick = lt > 0.22 && lt < 0.32; links(g, b.x, b.y, lerp(r0, r1, u), a, kick ? P.core : P.hot, kick ? P.hot : P.mid); }, 'props');
    return {
      stage: { dark: 0.56, pool: 40, rim: 0.75, rimCol: P.hot, floor: 0.3, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.6, life: 0.3, alpha: 0.45 },
      impactFrames: false,
      fx: [
        // the dial at his feet, its notches turning in dry steps (two rings, each its own way)
        ground((g, lt, C, k) => { const s = Math.floor(lt / 0.25); g.ring({ x: C.hx, y: C.hy, r: 1.6, w: 1, kind: 'dash', n: 16, frac: 0.22, rot: s * STEP * 0.5, col: P.hot, alpha: 0.85 * k }); g.ring({ x: C.hx, y: C.hy, r: 2.2, w: 1, kind: 'dash', n: 24, frac: 0.22, rot: -s * STEP * 0.33, col: P.mid, alpha: 0.7 * k }); g.ring({ x: C.hx, y: C.hy, r: 1.9, w: 1, col: P.deep, alpha: 0.6 * k }); }),
        amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 2], lt, n: 6, seed: C.seed + 3, loop: 1.2, life: [0.7, 1.1], up: [1.4, 3], r: [0.8, 2], radial: false, shape: 'vline', len: 3, size: 1, cols: [P.core, P.hot, P.mid], alpha: 0.8 * k, split: true })),
      ],
      start: () => [chainIn(0, 0.8, 5.5, 2.6), wave(0, 0.3, { r0: 5, r1: 1.9, w0: 1, w1: 2, ease: 'in3', cols: [P.deep, P.mid, P.core], glow: P.mid }), parts(0.3, 0.6, { n: 8, z: 0.3, floor: true, shape: 'shard', speed: [3, 8], up: [4, 10], grav: 34, life: [0.4, 0.6], size: [2, 3], cols: [P.core, P.hot, P.mid], core: P.core })],
      step: () => [wave(0, 0.26, { kind: 'dash', n: 12, frac: 0.3, r0: 0.5, r1: 1.7, w0: 1, cols: [P.core, P.hot] })],
      hit: () => [chainIn(0, 0.5, 3.2, 1.2), parts(0, 0.6, { n: 10, z: 3, shape: 'streak', speed: [3, 9], up: [2, 8], grav: 30, drag: 2, life: [0.2, 0.4], len: 0.045, cols: [P.core, P.hot, P.mid], core: P.core, glow: P.mid })],
      finish: () => [
        dialRing(0, 1.5, 1.7, 16, 1, 0.08), dialRing(0, 1.5, 2.6, 24, -1, 0.14), dialRing(0, 1.5, 3.5, 32, 1, 0.2),
        chainIn(0.12, 1.3, 6, 4.1),
        wave(0.24, 0.26, { r0: 6, r1: 0.8, ease: 'in3', w0: 1, w1: 3, cols: [P.deep, P.mid, P.hot, P.core], glow: P.mid }),
        it(0.5, 1.5, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.18, r: 4.2, n: 7, seed: b.seed, cols: [P.core, P.mid, P.ink], life: 1.5 }), 'ground'),
        wave(0.52, 0.8, { r0: 0.8, r1: 5.6, w0: 3, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid }),
        parts(0.5, 1.2, { n: 16, z: 0.4, floor: true, shape: 'chunk', speed: [2.5, 8], up: [4, 10], grav: 38, rest: 0.25, life: [0.8, 1.2], size: [2, 3.4], cols: ['#1a0e34', '#0e0620', '#080312'], colMode: 'random', core: P.deep, shadow: true }),
        parts(0.5, 0.5, { n: 16, z: 0.3, floor: true, r: [3.6, 4.3], radial: false, shape: 'streak', speed: [0.5, 5], up: [3, 10], grav: 30, drag: 2.2, life: [0.2, 0.45], len: 0.045, cols: [P.core, P.hot, P.mid], core: P.core }),
        it(0.5, 1.2, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 9, seed: b.seed + 5, r0: 0.6, r1: 4.2, life: [0.7, 1.1], size: [2, 4], cols: ['#9a8cb8', '#42305f', '#150a26'], alpha: 0.6 }), 'dust'),
        glint(0.5, 0.3, { col: P.core, glow: P.hot, r: 8 }),
      ],
      dash: () => [streak(0.3, { col: P.hot, w: 1, ticks: 1.5, glow: P.mid })],
    };
  },

  // (q14) Flash: the sky answers every place he was. The finish puts a bolt into him and then, 60 ms apart, into the
  // spots behind him on the way he came, joined along the floor by one burnt line (his route as a circuit). No flat
  // finish frame, no radial floor forks.
  flash: (P) => {
    const BOLT = [P.core, P.hot, P.mid];
    const bolt = (t, d, dx, zTop = 30) => it(t, d, 'front', (g, lt, C, b) => g.bolt({ x0: b.x + dx, y0: b.y, z0: b.z + zTop, x1: b.x, y1: b.y, z1: b.z + 0.2, seed: b.seed + Math.round(dx * 7), regen: 0.04, disp: 0.1, depth: 5, branches: 2, w: lt < 0.06 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.06) / (d - 0.06)) }), 'lightning');
    // where he came from: the way back along his run, pinned to the beat
    const back = (b, C) => b.f ?? (b.f = (() => { const v = C.who?.vel; return v && Math.hypot(v.x, v.y) > 1 ? Math.atan2(v.y, v.x) + Math.PI : (C.who?.bodyFacing ?? C.who?.facing ?? 0) + Math.PI; })());
    const spot = (b, C, i) => { const f = back(b, C), d = 1.6 * i; return { x: b.x + Math.cos(f) * d, y: b.y + Math.sin(f) * d * 0.62 }; };
    const echo = (i) => [
      it(0.06 * i, 0.3, 'front', (g, lt, C, b) => { const p = spot(b, C, i); g.bolt({ x0: p.x + (i % 2 ? 1.4 : -1.2), y0: p.y, z0: 30, x1: p.x, y1: p.y, z1: 0.2, seed: b.seed + 60 + i, regen: 0.04, disp: 0.09, depth: 5, branches: 1, w: lt < 0.07 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.1) / 0.2) }); }, 'lightning'),
      it(0.06 * i, 0.26, 'ground', (g, lt, C, b) => { const p = spot(b, C, i); g.wave({ x: p.x, y: p.y, lt, dur: 0.24, kind: 'jagged', jag: 0.2, regen: 0.05, seed: b.seed + 70 + i, r0: 0.3, r1: 2, w0: 2, w1: 1, cols: BOLT }); }, 'waves'),
    ];
    return {
      stage: { dark: 0.55, pool: 40, rim: 0.85, rimCol: P.hot, floor: 0.36, floorCol: P.mid },
      trail: { col: P.hot, tint: 0.7, life: 0.24, alpha: 0.55, step: 1.8 },
      impactFrames: false,
      fx: [amb((g, lt, C, k) => g.arcs({ x: C.hx, y: C.hy, n: 3, seed: C.seed + 3, r: 1.2, z0: C.hz + 0.3, z1: C.hz + 6, reach: 3, regen: 0.07, cols: BOLT, split: true, alpha: k, chance: 0.6 }), 'lightning')],
      start: () => [bolt(0, 0.2, -2.2), wave(0.02, 0.32, { kind: 'jagged', jag: 0.2, regen: 0.05, r0: 0.4, r1: 3.4, w0: 2, cols: BOLT, glow: P.mid }), parts(0.02, 0.4, { n: 14, z: 0.3, floor: true, shape: 'streak', speed: [8, 20], up: [1, 8], grav: 26, drag: 2.5, life: [0.15, 0.32], len: 0.045, cols: BOLT, core: P.core, glow: P.hot }), glow(0, 0.2, 30, P.hot, 0.6)],
      step: () => [parts(0, 0.3, { n: 7, z: 0.3, floor: true, shape: 'streak', speed: [6, 15], up: [1, 6], grav: 24, drag: 2.5, life: [0.12, 0.26], len: 0.045, cols: BOLT, core: P.core })],
      hit: () => [bolt(0, 0.16, 1.6, 22), wave(0, 0.26, { kind: 'jagged', jag: 0.22, regen: 0.05, r0: 0.3, r1: 2.6, w0: 2, cols: BOLT }), parts(0, 0.36, { n: 12, z: 2.6, shape: 'streak', speed: [8, 20], up: [-2, 8], grav: 22, drag: 2.5, life: [0.14, 0.3], len: 0.045, cols: BOLT, core: P.core, glow: P.hot })],
      finish: () => [
        bolt(0, 0.24, -3, 34), bolt(0.03, 0.22, 2.4, 30),
        ...echo(1), ...echo(2), ...echo(3),
        // the route: one burnt line from him back through every spot, re-lit with the current crawling along it
        it(0.04, 1.0, 'ground', (g, lt, C, b) => { const e = spot(b, C, 3), u = sat(lt / 0.18), k = 1 - sat((lt - 0.4) / 0.6); g.floorLine({ x0: b.x, y0: b.y, x1: b.x + (e.x - b.x) * u, y1: b.y + (e.y - b.y) * u, u: 1, col: lt < 0.2 ? P.core : P.hot, w: lt < 0.2 ? 2 : 1, alpha: k, glow: P.hot }); if (lt < 0.45) g.bolt({ x0: b.x, y0: b.y, z0: 0.08, x1: b.x + (e.x - b.x) * u, y1: b.y + (e.y - b.y) * u, z1: 0.08, seed: b.seed + 80, regen: 0.05, disp: 0.1, depth: 4, branches: 1, w: 1, cols: BOLT, alpha: 1 - sat((lt - 0.25) / 0.2) }); }, 'lightning'),
        wave(0, 0.4, { kind: 'jagged', jag: 0.24, regen: 0.05, r0: 0.5, r1: 4.2, w0: 2, cols: BOLT, glow: P.mid }),
        parts(0, 0.6, { n: 26, z: 0.3, floor: true, shape: 'streak', speed: [3, 12], up: [6, 18], grav: 40, drag: 2, life: [0.18, 0.45], len: 0.04, size: [1, 2], cols: BOLT, core: P.core, glow: P.hot }),
        glow(0, 0.2, 26, P.hot, 0.5),
      ],
      dash: () => [it(0, 0.22, 'front', (g, lt, C, b) => g.bolt({ x0: b.x, y0: b.y, z0: 3, x1: b.x1, y1: b.y1, z1: 3, seed: b.seed, regen: 0.04, disp: 0.07, depth: 5, branches: 2, w: lt < 0.08 ? 2 : 1, cols: BOLT, alpha: 1 - sat((lt - 0.08) / 0.14) }), 'lightning')],
    };
  },

  // (q14) Emperor: HE HAS ALREADY SEEN IT. Thin crimson measure at his feet and a dashed line of where he is going, the
  // predicted footprints, a square lock that closes to a point, and one cut across the floor. No gold column, no beams
  // (columns and gold are King's), no flat-colour finish frame.
  emperor: (P) => {
    const fdir = (b, C) => b.f ?? (b.f = C.who?.bodyFacing ?? C.who?.facing ?? 0);
    // a square that closes down on the spot and turns, then shrinks to a point with a glint
    const lock = (t, d, R0, R1) => it(t, d, 'back', (g, lt, C, b) => {
      const cl = sat(lt / 0.22), r = lerp(R0, R1, 1 - Math.pow(1 - cl, 3)) * (1 - 0.92 * sat((lt - 0.3) / 0.08)), a = 1 - sat((lt - d * 0.7) / (d * 0.3));
      g.ring({ x: b.x, y: b.y, r, w: 1, col: lt > 0.3 ? P.core : P.mid, alpha: a, kind: 'poly', n: 4, rot: TAU / 8 + (1 - cl) * 1.4 });
      if (lt > 0.36 && lt < 0.56) g.glint({ x: b.x, y: b.y, z: 0.1, lt: lt - 0.36, dur: 0.2, r: 5, col: P.core, glow: P.mid });
    }, 'energy');
    // one cut across the floor at the spot, across his line, drawn in a blink; it cools
    const cut = (t, d, L) => it(t, d, 'back', (g, lt, C, b) => {
      const f = fdir(b, C), cx = -Math.sin(f), cy = Math.cos(f) * 0.62, h = L * (1 - Math.pow(1 - sat(lt / 0.06), 3)), a = 1 - sat((lt - d * 0.55) / (d * 0.45));
      g.lineW(b.x - cx * h, b.y - cy * h + 0.06, 0, b.x + cx * h, b.y + cy * h + 0.06, 0, P.ink || '#070103', 3, a);
      g.lineW(b.x - cx * h, b.y - cy * h, 0, b.x + cx * h, b.y + cy * h, 0, lt < 0.12 ? P.core : P.mid, lt < 0.12 ? 2 : 1, a);
    }, 'energy');
    // footprints: n soles stepping along his line from the spot (the prediction), each lit as it lands
    const prints = (t, d, n, back = false) => it(t, d, 'ground', (g, lt, C, b) => {
      const f = fdir(b, C) + (back ? Math.PI : 0), ux = Math.cos(f), uy = Math.sin(f), a = 1 - sat((lt - d * 0.6) / (d * 0.4));
      for (let i = 0; i < n; i++) {
        const age = lt - i * 0.07; if (age < 0) continue;
        const sd = i % 2 ? 0.32 : -0.32, dd = 0.8 + i * 1.0, x = b.x + ux * dd - uy * sd, y = b.y + (uy * dd + ux * sd) * 0.62, L = 0.34;
        g.lineW(x - ux * L, y - uy * L * 0.62, 0, x + ux * L, y + uy * L * 0.62, 0, age < 0.08 ? P.core : P.mid, 3, a);
      }
    }, 'waves');
    return {
      stage: { dark: 0.58, pool: 40, rim: 0.8, rimCol: '#ffffff', floor: 0.2, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.7, life: 0.36, alpha: 0.45 },
      impactFrames: false,
      fx: [
        ground((g, lt, C, k) => { g.ring({ x: C.hx, y: C.hy, r: 1.7, w: 1, col: P.mid, alpha: 0.8 * k }); g.ring({ x: C.hx, y: C.hy, r: 2.2, w: 1, col: P.deep, alpha: 0.7 * k, kind: 'dash', n: 24, frac: 0.5, rot: -lt * 0.3 }); }),
        // where he is going, a moment ahead: a dashed line out along his heading, ticked
        ground((g, lt, C, k) => { const v = C.who?.vel, f = v && Math.hypot(v.x, v.y) > 1 ? Math.atan2(v.y, v.x) : C.who?.bodyFacing ?? C.who?.facing ?? 0; g.floorLine({ x0: C.hx + Math.cos(f) * 1.8, y0: C.hy + Math.sin(f) * 1.1, x1: C.hx + Math.cos(f) * 6.5, y1: C.hy + Math.sin(f) * 4, u: 1, col: P.mid, dash: 0.45, alpha: 0.75 * k }); }),
      ],
      start: () => [wave(0, 0.5, { r0: 0.4, r1: 4.2, w0: 1, w1: 1, ease: 'out', cols: [P.core, P.mid, P.deep] }), lock(0, 0.9, 3.4, 1.4), prints(0.1, 1.1, 4)],
      step: () => [prints(0, 0.6, 1)],
      hit: () => [cut(0, 0.7, 1.4), glint(0, 0.2, { col: P.core, glow: P.mid, r: 5, z: 2.6 }), parts(0, 0.4, { n: 8, z: 2.4, shape: 'taper', speed: [4, 9], up: [-1, 3], grav: 8, drag: 3, life: [0.16, 0.32], size: [1, 2], cols: [P.core, P.mid, P.deep] })],
      finish: () => [
        lock(0, 1.1, 4.2, 1.8),
        cut(0.3, 1.6, 3.2),
        prints(0, 1.6, 4, true),
        wave(0.3, 0.45, { r0: 1.7, r1: 6.5, w0: 1, w1: 1, cols: [P.core, P.mid, P.deep] }),
        it(0.3, 2.4, 'ground', (g, lt, C, b) => { const k = 1 - sat((lt - 1.6) / 0.8), u = sat(lt / 0.1); g.ring({ x: b.x, y: b.y, r: 2.9 * u, w: 1, col: P.deep, alpha: k, kind: 'poly', n: 8, rot: 0 }); g.ring({ x: b.x, y: b.y, r: 1.7, w: 2, col: P.mid, alpha: k }); }, 'ground'),
        parts(0.32, 1.2, { n: 10, z: [0, 1], floor: true, r: [0.3, 2.6], radial: false, shape: 'ember', up: [1, 2.4], turb: 0.06, life: [0.6, 1.1], size: 1, cols: [P.core, P.mid, P.deep] }),
      ],
      // a blink: the predicted line he took, dashed and ticked, with the soles along it
      dash: () => [streak(0.45, { col: P.mid, w: 1, dash: 0.45, ticks: 1.5 }), it(0, 0.5, 'ground', (g, lt, C, b) => { const L = Math.hypot(b.x1 - b.x, b.y1 - b.y) || 1, n = Math.min(6, Math.floor(L / 1.1)), a = 1 - sat((lt - 0.25) / 0.25); for (let i = 1; i <= n; i++) { const k = i / (n + 1), x = lerp(b.x, b.x1, k), y = lerp(b.y, b.y1, k); g.lineW(x - 0.2, y, 0, x + 0.2, y, 0, P.mid, 2, a); } }, 'waves')],
    };
  },

  // (q14) Copycat: glass. The start brings four pane frames sliding in to him from the four sides (his copies coming
  // home); a step leaves a pane rising out of the floor; a hit cracks a sheet of glass at the ball; the finish stacks a
  // pane in front of him that cracks from the chest and bursts toward the camera. No flat finish frame.
  copycat: (P) => {
    const D = SCRIPTS.copycat?.ultDraw, G = D?.GLASS || ['#f4fbff', '#cfe6ff', '#9ec4ee', '#5d7fa8'];
    const sheet = (t, d, burst) => it(t, d, 'front', (g, lt, C, b) => {
      const y = b.y + 0.9, w = 4.2, h = 8.6, a = 1 - sat((lt - burst) / 0.04), u = 1 - Math.pow(1 - sat((lt - 0.03) / 0.07), 3);
      if (a <= 0) return;
      D.pane(g, b.x, y, w, h, 0.9 * a, sat(lt / 0.05), 0.1);
      D.crack(g, b.x + 0.1, y, w, h, 4.2 - 0.12, u, a, b.seed + 31, G[3]); D.crack(g, b.x, y, w, h, 4.2, u, a, b.seed + 31, G[0]);
    }, 'props');
    const burst = (t) => parts(t, 1.0, { n: 26, z: [0.4, 6.5], radial: false, r: [0, 1.4], shape: 'shard', speed: [4, 11], up: [1, 6], grav: 22, drag: 1.4, spin: 7, life: [0.5, 0.95], size: [3, 6], cols: G, core: '#ffffff', tag: 'debris' });
    return {
      impactFrames: false,
      stage: { dark: 0.52, pool: 42, rim: 0.75, rimCol: G[1], floor: 0.3, floorCol: P.mid },
      trail: { col: P.hot, tint: 0.45, life: 0.42, alpha: 0.6, step: 2 },
      fx: [amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.3, 5.5], lt, n: 6, seed: C.seed + 3, loop: 1.1, life: [0.6, 1], up: [0.6, 2], r: [0.7, 2], radial: false, shape: 'shard', size: [1, 2], cols: [G[0], G[1], P.hot], alpha: 0.9 * k, split: true }))],
      start: () => [
        it(0, 0.3, 'split', (g, lt, C, b) => { const u = sat(lt / 0.24), e = u * u, a = 1 - sat((lt - 0.24) / 0.06); for (let i = 0; i < 4; i++) { const ax = (i % 2 ? 1 : -1) * (i < 2 ? 5.5 : 3.2) * (1 - e), ay = (i < 2 ? 0.6 : -2.6) * (1 - e), y = b.y + ay; if ((g.pass === 'back') !== (y < b.y)) continue; D.pane(g, b.x + ax, y, D.PW, D.PH, 0.8 * a, 1, 0.25); } }, 'props'),
        wave(0.24, 0.36, { kind: 'poly', n: 4, rot: 0.785, r0: 0.4, r1: 3.6, w0: 2, cols: [P.core, P.hot, P.mid] }), glint(0.24, 0.26, { col: P.core, glow: P.hot, r: 7 }),
      ],
      step: () => [it(0, 0.3, 'back', (g, lt, C, b) => D.pane(g, b.x, b.y - 0.3, D.PW, D.PH, 0.7 * (1 - sat((lt - 0.12) / 0.18)), 1 - Math.pow(1 - sat(lt / 0.1), 3), 0.25), 'props')],
      hit: () => [sheet(0, 0.3, 0.2), burst(0.2)],
      finish: () => [
        sheet(0, 0.24, 0.17), burst(0.17),
        parts(0.17, 0.7, { n: 22, z: 0.2, shape: 'streak', speed: [4, 13], up: [4, 14], grav: 32, drag: 1.8, life: [0.22, 0.5], len: 0.04, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, glow: P.mid }),
        it(0.17, 0.5, 'ground', (g, lt, C, b) => { const u = 1 - Math.pow(1 - sat(lt / 0.4), 3), a = 1 - sat((lt - 0.25) / 0.25); g.ring({ x: b.x, y: b.y, r: 0.6 + 6 * u, w: 2, col: P.hot, alpha: a, kind: 'poly', n: 4, rot: 0.785 }); g.ring({ x: b.x, y: b.y, r: 0.5 + 4 * u, w: 1, col: G[0], alpha: a, kind: 'poly', n: 4, rot: 0.785 }); }, 'waves'),
        glint(0.17, 0.3, { col: P.core, glow: P.hot, r: 9 }),
      ],
      dash: () => [streak(0.34, { col: G[1], w: 1, dash: 0.9 })],
    };
  },

  // (q14) Giant: WEIGHT, not lightning. The floor gives in steps (dark terraces with lit lips), slabs stand up round the
  // hole and fall back, a low dust wall rolls out, grit hops on every heavy step. No flat-colour finish frame.
  giant: (P) => {
    const SM = ['#c98ab0', '#553a66', '#24142f'], INK = P.ink || '#0a0412', CR = [P.hot, '#4a1636', INK];
    const GRIT = ['#7a5a6e', '#4a3448', '#2a1a2e', '#3a2648'];
    // the floor drops a step: a dark disc with a lit lip that cools (r ft, ring after t0)
    const press = (t, d, r, al = 0.5) => it(t, d, 'ground', (g, lt, C, b) => {
      const u = 1 - Math.pow(1 - sat(lt / 0.1), 3), a = 1 - sat((lt - d * 0.6) / (d * 0.4));
      g.pool({ x: b.x, y: b.y, r: r * u, col: INK, alpha: al * a });
      g.ring({ x: b.x, y: b.y, r: r * u, w: 1, col: lt < 0.25 ? P.hot : P.mag || P.mid, alpha: a * (lt < 0.25 ? 0.9 : 0.5) });
    }, 'ground');
    const hop = (t, d, n, r, up) => parts(t, d, { n, z: 0, floor: true, shape: 'chunk', radial: false, r, up, grav: 34, rest: 0.2, life: [0.4, 0.6], size: [1, 2], cols: GRIT, colMode: 'random', dark: INK, shadow: true, tag: 'debris' });
    return {
      stage: { dark: 0.6, pool: 40, rim: 0.8, rimCol: P.hot, floor: 0.32, floorCol: P.mag || P.mid },
      trail: { col: P.deep, tint: 0.7, life: 0.34, alpha: 0.4, step: 2.6 },
      impactFrames: false,
      // ambient: grit ticking up off the floor round his feet, and a low haze of dust that he drags
      fx: [
        amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: 0, lt, n: 8, seed: C.seed + 3, loop: 0.7, life: [0.3, 0.5], up: [1.2, 2.6], grav: 18, r: [0.6, 2.2], radial: false, shape: 'chunk', size: 1, cols: GRIT, colMode: 'random', dark: INK, alpha: k, split: true }), 'debris'),
        ground((g, lt, C, k) => g.pool({ x: C.hx, y: C.hy, r: 1.6, col: INK, alpha: 0.35 * k }), 'ground'),
      ],
      start: () => [
        press(0, 1.2, 2.6),
        it(0, 1.1, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.16, r: 3.4, n: 7, seed: b.seed, cols: CR, life: 1.1 }), 'ground'),
        it(0, 0.9, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 10, seed: b.seed + 1, r0: 0.5, r1: 3.8, life: [0.6, 0.9], size: [2, 4], cols: SM, alpha: 0.6, rise: 0.2, split: true }), 'dust'),
        hop(0, 0.7, 10, [0.8, 3], [2.4, 4.4]),
      ],
      step: () => [it(0, 0.6, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 4, seed: b.seed, r0: 0.3, r1: 1.8, life: [0.4, 0.6], size: [2, 3], cols: SM, alpha: 0.5 }), 'dust'), hop(0, 0.5, 4, [0.4, 1.4], [1.6, 3])],
      hit: () => [
        press(0, 0.9, 1.8, 0.45),
        it(0, 1.0, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.14, r: 3, n: 6, seed: b.seed, cols: CR, life: 1.0 }), 'ground'),
        hop(0, 0.6, 8, [0.6, 2.4], [2.5, 5]),
        it(0, 0.8, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 6, seed: b.seed + 2, r0: 0.4, r1: 2.6, life: [0.5, 0.8], size: [2, 3], cols: SM, alpha: 0.55, rise: 0.3, split: true }), 'dust'),
      ],
      finish: () => [
        // (his ultimate is a dunk: the dunk system breaks the floor itself - cracks, steps and slabs here, never a second crater)
        press(0, 2.4, 5.6, 0.34), press(0.05, 2.3, 3.8, 0.48), press(0.1, 2.2, 2.3, 0.62),
        it(0, 2.2, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.2, r: 6.5, n: 9, seed: b.seed, cols: CR, life: 2.2 }), 'ground'),
        wave(0, 0.4, { kind: 'jagged', jag: 0.08, r0: 0.6, r1: 6.5, w0: 3, cols: [P.hot, P.mag || P.mid, P.deep] }),
        parts(0.03, 1.8, { n: 12, z: 0.1, floor: true, r: [2.2, 3.4], shape: 'shard', speed: [0.6, 2.2], up: [6, 10], grav: 30, rest: 0.2, life: [1.2, 1.7], size: [3, 5], spin: 3, cols: GRIT, colMode: 'random', core: '#9a7a8e', shadow: true, tag: 'debris' }),
        parts(0, 1.6, { n: 26, z: 0.2, floor: true, r: [0.3, 1.8], shape: 'chunk', speed: [4, 15], up: [6, 20], grav: 46, rest: 0.25, life: [0.9, 1.5], size: [1.4, 3], cols: [P.deep, P.dark, '#3a2648', '#52386a'], colMode: 'random', dark: INK, shadow: true, tag: 'debris' }),
        it(0, 2.0, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 20, seed: b.seed + 5, r0: 1.6, r1: 8, life: [1.1, 1.8], size: [3, 6], cols: SM, alpha: 0.7, rise: 0.5, split: true }), 'dust'),
        it(0.1, 2.2, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 8, seed: b.seed + 6, r0: 0.2, r1: 1.6, life: [1.2, 2], stagger: 0.3, size: [4, 6], cols: SM, alpha: 0.5, rise: 3.5, split: true }), 'dust'),
        hop(0.45, 1.0, 12, [0.5, 4.5], [0.5, 1.5]),
      ],
      // a blink: the line he crossed is dragged into the floor (a dark gash with a cooling lip) and kicks up dust
      dash: () => [streak(0.45, { col: INK, w: 3 }), streak(0.3, { col: P.mag || P.mid, w: 1 }), it(0, 0.7, 'ground', (g, lt, C, b) => g.dust({ x: b.x1, y: b.y1, lt, n: 5, seed: b.seed, r0: 0.3, r1: 1.8, life: [0.4, 0.7], size: [2, 3], cols: SM, alpha: 0.5 }), 'dust')],
    };
  },

  // (q14) Phantom: misdirection, then the vanishing point. The start lays a pale gaze wedge from his nearest man to him;
  // a hit throws a cyan pass-fake streak to his side; the finish rushes a fan of floor lines in from that side to meet
  // at him (a perspective floor with rungs) while the mist rolls off. No rings bursting out, no flat finish frame.
  phantom: (P) => {
    const D = () => SCRIPTS.phantom?.ultDraw;
    const GZ = [P.core, P.hot, P.mid];
    const side = (b, C) => b.side ?? (b.side = (() => { const f = (C.who?.bodyFacing ?? C.who?.facing ?? 0) + Math.PI / 2; return [Math.cos(f), Math.sin(f)]; })());
    const man = (b, C) => b.man !== undefined ? b.man : (b.man = (() => { let best = null, bd = 18; for (const a of ((C.anime || globalThis.anime)?.world?.athletes) || []) { if (!a || a === C.who || !a.pos) continue; const d = Math.hypot(a.pos.x - b.x, a.pos.y - b.y); if (d > 1.5 && d < bd) { bd = d; best = { x: a.pos.x, y: a.pos.y }; } } return best; })());
    return {
      impactFrames: false,
      stage: { dark: 0.5, pool: 40, rim: 0.6, rimCol: P.hot, floor: 0.22, floorCol: P.mid },
      trail: { col: P.hot, tint: 0.75, life: 0.5, alpha: 0.38, step: 1.9 },
      fx: [{ t: 0, pass: 'split', tag: 'mist', fn: (g, lt, C) => { if (C.env > 0.03) g.mist({ x: C.hx, y: C.hy, lt, n: 7, seed: C.seed + 3, r: [0.4, 2.4], z: [0.1, 1.6], w: [7, 15], cols: [P.core, P.hot, P.mid], alpha: 0.5 * C.env, swirl: 0.7, split: true }); } }],
      start: () => [
        it(0, 1.0, 'ground', (g, lt, C, b) => { const M = man(b, C), d = D(); if (!M || !d) return; const a = Math.atan2(b.y - M.y, b.x - M.x), L = Math.hypot(b.x - M.x, b.y - M.y) + 4; d.cone(g, M.x, M.y, a, L, 0.24, sat(lt / 0.15) * (1 - sat((lt - 0.6) / 0.4)), d.GAZE); }, 'ground'),
        it(0, 1, 'split', (g, lt, C, b) => g.mist({ x: b.x, y: b.y, lt, n: 8, seed: b.seed, r: [0.5, 3 + lt * 3], z: [0.1, 1.4], w: [9, 18], cols: [P.core, P.hot, P.mid], alpha: 0.55 * (1 - lt), swirl: 1.2, split: true }), 'mist'),
      ],
      step: () => [parts(0, 0.5, { n: 4, z: [0.5, 4], shape: 'px', r: [0.3, 1], radial: false, up: [1, 3], life: [0.3, 0.5], cols: [P.core, P.hot] })],
      // the fake: a streak out to his side, and the eyes (the wedge) follow it
      hit: () => [
        it(0, 0.4, 'split', (g, lt, C, b) => { const d = D(); if (!d) return; const S = side(b, C), u = 1 - Math.pow(1 - sat(lt / 0.2), 3); d.feint(g, b.x, b.y, b.z + 4, b.x + S[0] * 9, b.y + S[1] * 9, b.z + 3.4, u, sat((lt - 0.1) / 0.24), 1, d.GAZE); }, 'energy'),
        it(0.04, 0.7, 'ground', (g, lt, C, b) => { const M = man(b, C), d = D(); if (!M || !d) return; const S = side(b, C), E = { x: b.x + S[0] * 9, y: b.y + S[1] * 9 }, a = Math.atan2(E.y - M.y, E.x - M.x); d.cone(g, M.x, M.y, a, Math.hypot(E.x - M.x, E.y - M.y) + 1, 0.24, 1 - sat((lt - 0.4) / 0.3), d.GAZE); }, 'ground'),
      ],
      finish: () => [
        it(0, 1.0, 'ground', (g, lt, C, b) => { const d = D(); if (!d) return; const S = side(b, C); d.fan(g, b.x, b.y, Math.atan2(S[1], S[0]), lt, 1 - sat((lt - 0.45) / 0.5), { r: 12, n: 9, spread: 0.13, cols: GZ }); }, 'ground'),
        it(0, 1.5, 'split', (g, lt, C, b) => g.mist({ x: b.x, y: b.y, lt, n: 12, seed: b.seed, r: [0.6, 2.5 + lt * 4], z: [0.1, 2], w: [10, 22], cols: [P.core, P.hot, P.mid], alpha: 0.6 * (1 - lt / 1.5), swirl: 1.6, split: true }), 'mist'),
        parts(0.04, 0.7, { n: 10, z: [1, 5], shape: 'px', speed: [1, 4], up: [0, 3], drag: 2.4, life: [0.4, 0.7], cols: [P.core, P.hot, P.mid] }),
        glint(0, 0.24, { col: P.core, glow: P.hot, r: 6 }),
      ],
      dash: () => [streak(0.5, { col: P.mid, w: 1, dash: 0.7 })],
    };
  },

  // (q14) Ace: blue lightning, a rail and a flame sheet. Steps spray off the shoe; a hit crackles; the finish burns a
  // short lightning rail into the floor along the way he faces (two rails, cross ties), runs speed lines PARALLEL to it,
  // and raises a sheet of blue flame across it; a blink is a rail. No radial burst, no flat finish frame.
  ace: (P) => {
    const BOLT = [P.core, P.hot, P.mid];
    const dirOf = (b, C) => b.dir ?? (b.dir = (() => { const f = C.who?.bodyFacing ?? C.who?.facing ?? 0; return [Math.cos(f), Math.sin(f)]; })());
    const rail = (g, x0, y0, x1, y1, u, k, hot) => {
      const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * 0.45, ny = dx / L * 0.45 * 0.62;
      for (const s of [-1, 1]) g.floorLine({ x0: x0 + nx * s, y0: y0 + ny * s, x1: x1 + nx * s, y1: y1 + ny * s, u, col: hot ? P.core : P.hot, w: hot ? 2 : 1, alpha: k, glow: P.mid });
      const n = Math.max(2, Math.round(L / 0.9));
      for (let i = 0; i <= n; i++) { const f = i / n; if (f > u) break; const x = x0 + dx * f, y = y0 + dy * f; g.lineW(x - nx * 1.4, y - ny * 1.4, 0, x + nx * 1.4, y + ny * 1.4, 0, i % 2 ? P.mid : P.deep, 1, k); }
    };
    const sheet = (t, d, ahead) => it(t, d, 'split', (g, lt, C, b) => {
      const D = dirOf(b, C), k = 1 - sat((lt - d * 0.4) / (d * 0.6)), h = 5 * (1 - Math.pow(1 - sat(lt / 0.14), 3)) * k + 0.3;
      for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.55; g.flames({ x: b.x + D[0] * ahead - D[1] * o, y: b.y + (D[1] * ahead + D[0] * o) * 0.62, r: 0.28, n: 3, h: h * (1 - Math.abs(i - 2) * 0.16), seed: b.seed + 90 + i, lt, cols: [P.core, P.hot, P.mid, P.deep], w: 2, amp: 1.2, speed: 2.4, k: 0.95 * k, split: true }); }
    }, 'aura');
    return {
      impactFrames: false,
      stage: { dark: 0.56, pool: 40, rim: 0.85, rimCol: P.hot, floor: 0.36, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.58, life: 0.3, alpha: 0.55, step: 1.9 },
      fx: [
        amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.2, 3], lt, n: 12, seed: C.seed + 3, loop: 0.5, life: [0.25, 0.45], up: [7, 15], r: [0.4, 1.4], radial: false, shape: 'streak', len: 0.05, cols: [P.core, P.hot, P.mid, P.deep], core: P.core, alpha: k, split: true })),
        amb((g, lt, C, k) => g.arcs({ x: C.hx, y: C.hy, n: 2, seed: C.seed + 5, r: 1.1, z0: C.hz + 0.5, z1: C.hz + 5.5, reach: 2.5, regen: 0.09, cols: BOLT, split: true, alpha: k, chance: 0.45 }), 'lightning'),
      ],
      start: () => [wave(0, 0.34, { kind: 'jagged', jag: 0.26, regen: 0.06, r0: 0.4, r1: 3.6, w0: 2, cols: BOLT, glow: P.mid }), parts(0, 0.5, { n: 18, z: 0.2, floor: true, r: [0.3, 1.4], radial: false, shape: 'streak', up: [12, 26], life: [0.2, 0.4], len: 0.05, cols: BOLT, core: P.core, glow: P.hot })],
      step: () => [parts(0, 0.3, { n: 7, z: [0.1, 0.5], floor: true, shape: 'streak', speed: [6, 14], up: [0, 6], drag: 2.5, life: [0.12, 0.26], len: 0.05, cols: BOLT, core: P.core })],
      hit: () => [wave(0, 0.28, { kind: 'jagged', jag: 0.26, regen: 0.06, r0: 0.3, r1: 2.8, w0: 2, cols: BOLT }), it(0, 0.24, 'split', (g, lt, C, b) => g.arcs({ x: b.x, y: b.y, n: 5, seed: b.seed, r: 1.5, z0: b.z + 0.5, z1: b.z + 6, reach: 4, regen: 0.05, cols: BOLT, split: true, alpha: 1 - lt / 0.24 }), 'lightning')],
      finish: () => [
        it(0, 1.1, 'ground', (g, lt, C, b) => { const D = dirOf(b, C); rail(g, b.x - D[0] * 3, b.y - D[1] * 3 * 0.62, b.x + D[0] * 2.5, b.y + D[1] * 2.5 * 0.62, sat(lt / 0.06), 1 - sat((lt - 0.55) / 0.5), lt < 0.14); }, 'ground'),
        it(0, 0.3, 'front', (g, lt, C, b) => { const D = dirOf(b, C), k = 1 - sat((lt - 0.12) / 0.18); for (let i = 0; i < 9; i++) { const z = b.z + 0.6 + i * 0.75, o = ((i * 37) % 9 - 4) * 0.12, h0 = sat(lt / 0.08) * (0.55 + (i % 3) * 0.15), h1 = sat((lt - 0.04) / 0.2) * 0.5; if (h0 <= h1) continue; const ax = b.x - D[0] * 4, ay = b.y - D[1] * 4 * 0.62, L = 6; g.lineW(ax + D[0] * L * h1, ay + D[1] * L * h1 * 0.62 + o, z, ax + D[0] * L * (h0 + 0.4), ay + D[1] * L * (h0 + 0.4) * 0.62 + o, z, i % 3 ? P.hot : P.core, 1, k); } }, 'energy'),
        sheet(0.02, 0.8, 0.8),
        wave(0, 0.3, { kind: 'jagged', jag: 0.24, regen: 0.05, r0: 0.4, r1: 3.6, w0: 2, cols: BOLT }),
        parts(0, 0.45, { n: 18, z: 0.15, floor: true, shape: 'streak', speed: [8, 20], up: [0, 5], grav: 14, drag: 3.5, life: [0.14, 0.34], len: 0.03, cols: BOLT, core: P.core }),
        glint(0, 0.26, { col: P.core, glow: P.hot, r: 8 }),
      ],
      // a blink: a rail burnt along the line he crossed
      dash: () => [it(0, 0.5, 'ground', (g, lt, C, b) => rail(g, b.x, b.y, b.x1, b.y1, sat(lt / 0.05), 1 - sat((lt - 0.2) / 0.3), lt < 0.1), 'waves')],
    };
  },

  star: (P) => {
    const FIRE = [P.core, P.hot, P.mid, P.deep, P.dark];
    const SM = ['#d8823a', '#5c2a16', '#1e0e08'];
    const flames = (t, d, r, h, n) => it(t, d, 'split', (g, lt, C, b) => g.flames({ x: b.x, y: b.y, z: 0, r, n, h, lt, seed: b.seed, cols: FIRE, w: 3, amp: 2.4, speed: 1.6, k: Math.min(1, lt / 0.08) * (1 - sat((lt - d * 0.45) / (d * 0.55))), split: true }), 'energy');
    return {
      stage: { dark: 0.56, pool: 42, rim: 0.85, rimCol: P.hot, floor: 0.42, floorCol: P.mid },
      trail: { col: P.mid, tint: 0.62, life: 0.3, alpha: 0.5, step: 2 },
      impactFrames: false,
      fx: [amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0, 2], lt, n: 14, seed: C.seed + 3, loop: 0.7, life: [0.5, 0.95], up: [3, 7.5], turb: 0.3, r: [0.3, 1.8], radial: false, shape: 'ember', size: [1, 2], cols: FIRE, glow: P.mid, alpha: k, split: true }))],
      start: () => [flames(0, 0.7, 1.3, 4.5, 9), wave(0, 0.36, { kind: 'jagged', jag: 0.18, regen: 0.07, r0: 0.4, r1: 3.6, w0: 3, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid }), parts(0, 0.6, { n: 16, z: 0.2, floor: true, shape: 'streak', speed: [3, 10], up: [8, 20], grav: 34, drag: 1.8, life: [0.25, 0.5], len: 0.045, cols: FIRE, core: P.core, glow: P.hot })],
      step: () => [parts(0, 0.5, { n: 7, z: [0.2, 2], shape: 'ember', r: [0.2, 1], radial: false, up: [4, 9], turb: 0.3, life: [0.3, 0.5], size: [1, 2], cols: FIRE, glow: P.mid })],
      hit: () => [flames(0, 0.45, 1.1, 3.4, 7), wave(0, 0.3, { kind: 'jagged', jag: 0.18, regen: 0.07, r0: 0.3, r1: 2.8, w0: 2, cols: [P.core, P.hot, P.mid] }), parts(0, 0.45, { n: 14, z: 2.8, shape: 'streak', speed: [7, 18], up: [0, 12], grav: 28, drag: 2, life: [0.18, 0.4], len: 0.045, cols: FIRE, core: P.core, glow: P.hot })],
      finish: () => [
        flames(0, 1.3, 2.2, 6.5, 13), flames(0.04, 0.9, 1.1, 8, 7),
        it(0, 3, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 2.6, col: '#120402', alpha: 0.5 * (1 - sat((lt - 1.8) / 1.2)), dither: true }), 'ground'),
        wave(0, 0.44, { kind: 'jagged', jag: 0.2, regen: 0.07, r0: 0.5, r1: 6.6, w0: 4, cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid }), wave(0.1, 0.5, { kind: 'jagged', jag: 0.26, regen: 0.08, r0: 0.4, r1: 4.4, w0: 2, cols: [P.hot, P.mid, P.deep], sd: 1 }),
        // (q14) the meteor: a burning wedge out of the dark sky behind him down onto the spot, that pulls back up and
        // thins; then a molten groove runs out along the way he was going (the Awakening's climax, played)
        it(0, 0.42, 'back', (g, lt, C, b) => {
          const f = b.f ?? (b.f = C.who?.bodyFacing ?? C.who?.facing ?? 0), tx = b.x - Math.cos(f) * 6, ty = b.y - Math.sin(f) * 1.5, tz = (b.z || 0) + 18;
          const back = sat((lt - 0.1) / 0.3), a = 1 - sat((lt - 0.2) / 0.22), hx = lerp(b.x, tx, back), hy = lerp(b.y, ty, back), hz = lerp((b.z || 0) + 0.5, tz, back);
          g.taper({ x0: hx, y0: hy, z0: hz, x1: tx, y1: ty, z1: tz, w0: 16, w1: 2, cols: [P.deep, P.deep, P.dark], alpha: a * 0.8 });
          g.taper({ x0: hx, y0: hy, z0: hz, x1: tx, y1: ty, z1: tz, w0: 10, w1: 1, cols: [P.hot, P.mid, P.mid, P.deep], alpha: a });
          g.taper({ x0: hx, y0: hy, z0: hz, x1: lerp(hx, tx, 0.5), y1: lerp(hy, ty, 0.5), z1: lerp(hz, tz, 0.5), w0: 5, w1: 1, cols: [P.core, P.core, P.hot], alpha: a });
        }, 'energy'),
        it(0, 2, 'back', (g, lt, C, b) => {
          const f = b.f ?? (b.f = C.who?.bodyFacing ?? C.who?.facing ?? 0), run = 7 * (1 - Math.pow(1 - sat(lt / 0.2), 2)), a = 1 - sat((lt - 1.3) / 0.7), hot = 1 - sat((lt - 0.2) / 0.9);
          const x1 = b.x + Math.cos(f) * run, y1 = b.y + Math.sin(f) * run * 0.9;
          g.lineW(b.x, b.y + 0.12, 0, x1, y1 + 0.12, 0, '#1a0603', 5, a); g.lineW(b.x, b.y, 0, x1, y1, 0, P.deep, 3, a);
          g.lineW(b.x, b.y, 0, lerp(b.x, x1, 0.3 + 0.7 * hot), lerp(b.y, y1, 0.3 + 0.7 * hot), 0, hot > 0.4 ? P.hot : P.mid, 1, a);
        }, 'ground'),
        parts(0, 0.7, { n: 40, z: 1.5, shape: 'streak', speed: [6, 22], up: [3, 22], grav: 34, drag: 1.9, life: [0.22, 0.6], len: 0.045, size: [1, 2], cols: FIRE, core: P.core, glow: P.hot }),
        parts(0.05, 1.6, { n: 26, z: [0, 2], sd: 2, r: [0.3, 3.4], radial: false, shape: 'ember', up: [3, 9], turb: 0.4, life: [0.7, 1.3], stagger: 0.4, size: [1, 2], cols: FIRE, glow: P.mid }),
        parts(0, 1, { n: 7, z: [2, 6], sd: 3, shape: 'star', speed: [3, 9], up: [1, 6], drag: 2, life: [0.5, 0.9], size: [2, 4], cols: [P.core, P.hot], glow: P.hot }),
        it(0.05, 1.5, 'ground', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 10, seed: b.seed + 5, r0: 0.8, r1: 5, life: [0.8, 1.3], size: [2, 4], cols: SM, alpha: 0.55, rise: 2.4 }), 'dust'),
        glow(0, 0.3, 44, P.mid, 0.75, 2),
      ],
      dash: () => [streak(0.34, { col: P.mid, w: 2, glow: P.mid })],
    };
  },

  // (q14) Gold: metal struck, not a burst. Corners where he plants, a ring of diamonds that snaps out level and freezes
  // square to the light (each glinting in turn) then drops, an octagonal plate stamped on the floor, a sheen across him,
  // right-angled runs along the floor; a blink is a right-angled path. No flat finish frame (impactFrames: false).
  gold: (P) => {
    const D = SCRIPTS.gold?.ultDraw;
    const plateIt = (t, d, r) => it(t, d, 'ground', (g, lt, C, b) => { const u = 1 - Math.pow(1 - sat(lt / 0.12), 3), k = 1 - sat((lt - d * 0.6) / (d * 0.4)); D.plate(g, b.x, b.y, 0.5 + r * u, 0.1, lt < 0.05 ? P.hot : P.deep, (lt < 0.05 ? 0.75 : 0.45) * k); D.plate(g, b.x, b.y, (0.5 + r * u) * 0.62, 0.1, P.mid, 0.25 * k); g.ring({ x: b.x, y: b.y, r: 0.5 + r * u, w: lt < 0.1 ? 2 : 1, kind: 'poly', n: 8, rot: 0.1, col: P.hot, alpha: k }); }, 'ground');
    return {
      impactFrames: false,
      stage: { dark: 0.54, pool: 40, rim: 0.85, rimCol: P.hot, floor: 0.34, floorCol: P.mid },
      trail: { col: P.hot, tint: 0.6, life: 0.32, alpha: 0.5 },
      fx: [
        ground((g, lt, C, k) => g.ring({ x: C.hx, y: C.hy, r: 1.8, w: 1, kind: 'poly', n: 8, rot: lt * 0.4, col: P.mid, alpha: 0.85 * k, glow: P.mid })),
        amb((g, lt, C, k) => g.parts({ x: C.hx, y: C.hy, z: [0.3, 6], lt, n: 6, seed: C.seed + 3, loop: 1.3, life: [0.35, 0.6], r: [0.5, 1.8], radial: false, shape: 'diamond', size: [1.5, 2.5], cols: [P.core, P.hot], glow: P.hot, alpha: k, split: true })),
      ],
      start: () => [plateIt(0, 1.0, 2.4), wave(0, 0.36, { kind: 'poly', n: 8, r0: 0.4, r1: 3.6, w0: 2, cols: [P.core, P.hot, P.mid], glow: P.hot }), it(0, 0.32, 'split', (g, lt, C, b) => D.sheen(g, lt, b, 0.28), 'light'), glint(0.04, 0.3, { col: P.core, glow: P.hot, r: 8 })],
      step: () => [it(0, 0.6, 'ground', (g, lt, C, b) => D.corner(g, b.x, b.y, lt, (b.seed & 1) === 1), 'ground'), glint(0, 0.18, { col: P.core, glow: P.hot, r: 3, z: 0.3 })],
      hit: () => [
        it(0, 0.8, 'split', (g, lt, C, b) => D.ring(g, lt, b, 4, 2.2, 3.2, 0.32), 'props'),
        wave(0, 0.3, { kind: 'poly', n: 4, rot: 0.785, r0: 0.3, r1: 2.6, w0: 2, cols: [P.core, P.hot, P.mid] }),
      ],
      finish: () => [
        plateIt(0, 1.8, 4.0),
        wave(0, 0.42, { kind: 'poly', n: 8, r0: 0.5, r1: 5.6, w0: 3, w1: 2, ease: 'out5', cols: [P.core, P.hot, P.mid], glow: P.hot }),
        it(0, 1.3, 'split', (g, lt, C, b) => D.ring(g, lt, b, 8, 3.8, 3.2, 0.62), 'props'),
        it(0.04, 0.32, 'split', (g, lt, C, b) => D.sheen(g, lt, b, 0.28), 'light'),
        ...[0, 1, 2, 3, 4, 5].map((i) => it(0.02 * i, 0.7, 'ground', (g, lt, C, b) => D.run(g, lt, b, i, 40), 'energy')),
        parts(0, 0.9, { n: 16, z: 0.3, floor: true, r: [3.2, 4], shape: 'shard', speed: [3, 8], up: [3, 8], grav: 32, drag: 1.6, life: [0.5, 0.85], size: [3, 5], spin: 4, cols: [P.hot, P.mid, P.deep], core: P.core, tag: 'debris' }),
        glint(0, 0.34, { col: P.core, glow: P.hot, r: 10 }),
      ],
      // a blink: the line he crossed, drawn as two straight runs that meet at a right angle
      dash: () => [it(0, 0.34, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.34); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y, u: sat(lt / 0.06), col: P.hot, w: 1, node: P.core, alpha: a }); g.floorLine({ x0: b.x1, y0: b.y, x1: b.x1, y1: b.y1, u: sat((lt - 0.04) / 0.06), col: P.core, w: 1, alpha: a }); }, 'waves')],
    };
  },

  // (q14) Thief: everything pulled INWARD and taken. Light gathers into him on each beat; the finish is THE TAKING: a
  // dark pool blooms under every opponent near him, edged in crimson, and crimson veins run along the floor from each of
  // them into the point. No flat finish frame.
  thief: (P) => {
    const CRIM = '#ff2a55', CRIM2 = '#a8102e';
    const pull = (t, d, r, n) => it(t, d, 'split', (g, lt, C, b) => g.gather({ x: b.x, y: b.y, z: b.z + 3.2, lt, n, seed: b.seed, dur: [d * 0.6, d], r, z0: [0, 6], swirl: 0.9, pow: 2.4, len: 0.06, cols: [P.deep, P.mid, P.hot, P.core], core: P.core, glow: P.mid, split: true }), 'energy');
    // the opponents near the point when the beat lands (pinned to the beat: their places, not them)
    const near = (b, C) => b.near ?? (b.near = (((C.anime || globalThis.anime)?.world?.athletes) || []).filter((a) => a && a !== C.who && a.pos).map((a) => ({ x: a.pos.x, y: a.pos.y, d: Math.hypot(a.pos.x - b.x, a.pos.y - b.y) })).filter((q) => q.d > 1.5 && q.d < 16).sort((p, q) => p.d - q.d).slice(0, 4));
    const taking = (t, d) => [
      it(t, d, 'ground', (g, lt, C, b) => { const u = 1 - Math.pow(1 - sat(lt / 0.16), 3), k = 1 - sat((lt - d * 0.55) / (d * 0.45)); near(b, C).forEach((q, i) => { g.pool({ x: q.x, y: q.y, r: 0.3 + 1.6 * u, col: '#07030f', alpha: 0.75 * k, dither: true }); g.ring({ x: q.x, y: q.y, r: 0.3 + 1.6 * u, w: 1, col: lt < 0.12 ? CRIM : CRIM2, alpha: k, kind: 'jagged', jag: 0.18, seed: b.seed + 70 + i, regen: 0.08 }); }); }, 'ground'),
      it(t, d, 'ground', (g, lt, C, b) => {
        const u = sat(lt / 0.16), k = 1 - sat((lt - d * 0.5) / (d * 0.5)), N = 9;
        near(b, C).forEach((q, i) => {
          const dx = b.x - q.x, dy = b.y - q.y, L = Math.hypot(dx, dy) || 1, n = Math.floor(u * N);
          let px = q.x, py = q.y;
          for (let j = 1; j <= n; j++) { const f = j / N, w = j < N ? (((Math.sin((b.seed + 75) * 12.9898 + i * 78.233 + j * 37.719) * 43758.5453) % 1 + 1) % 1 - 0.5) * 0.9 : 0, x = q.x + dx * f - dy / L * w, y = q.y + dy * f + dx / L * w * 0.62; g.lineW(px, py, 0, x, y, 0, j % 3 ? CRIM : CRIM2, lt < 0.25 ? 2 : 1, k); px = x; py = y; }
        });
      }, 'energy'),
    ];
    return {
      impactFrames: false,
      stage: { dark: 0.62, pool: 36, rim: 0.85, rimCol: P.hot, floor: 0.2, floorCol: P.mid },
      trail: { col: P.deep, tint: 0.8, life: 0.4, alpha: 0.55, step: 1.9 },
      fx: [
        ground((g, lt, C, k) => g.pool({ x: C.hx, y: C.hy, r: 1.9, col: '#07030f', alpha: 0.5 * k })),
        amb((g, lt, C, k) => g.gather({ x: C.hx, y: C.hy, z: C.hz + 3, lt, n: 9, seed: C.seed + 3, loop: 0.6, dur: [0.35, 0.55], r: [2.2, 4], z0: [0, 5], swirl: 1.1, pow: 2, len: 0.06, cols: [P.deep, P.mid, P.hot], alpha: k, split: true }), 'energy'),
      ],
      start: () => [pull(0, 0.4, [3, 6], 22), wave(0.02, 0.4, { kind: 'jagged', jag: 0.18, regen: 0.08, r0: 5, r1: 0.6, w0: 1, w1: 2, ease: 'in3', cols: [P.deep, P.mid, P.hot] })],
      step: () => [pull(0, 0.26, [1.5, 3], 8)],
      hit: () => [pull(0, 0.3, [2.5, 5], 16), glint(0.2, 0.22, { col: CRIM, glow: P.mid, r: 6 })],
      finish: () => [
        pull(0, 0.24, [3, 7], 30),
        ...taking(0.2, 1.6),
        it(0.2, 1.6, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 0.6 + 2.4 * sat(lt / 0.25), col: '#07030f', alpha: 0.5 * (1 - sat((lt - 0.9) / 0.7)) }), 'waves'),
        wave(0.2, 0.44, { kind: 'jagged', jag: 0.2, regen: 0.06, r0: 0.5, r1: 5, w0: 2, cols: [P.core, P.hot, P.mid, CRIM2], sd: 1 }),
        parts(0.22, 1.0, { n: 14, z: [1, 5], sd: 2, shape: 'shard', speed: [3, 10], up: [2, 9], grav: 22, drag: 1.2, life: [0.6, 0.9], size: [2, 4], cols: [CRIM, CRIM2], core: P.core }),
        glint(0.2, 0.3, { col: CRIM, glow: P.mid, r: 9 }),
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
    // the shared flat-colour finish frame; a kit opts out with impactFrames: false (request 14: a Style-shaped finish)
    // or gives its own frames [{ bg, lines, sil, others }]
    impactFrames: k.impactFrames === false ? null : k.impactFrames || [{ bg: P.ink || '#05030a', lines: P.hot, sil: P.core, others: P.deep || P.mid }, { bg: P.dark || '#0a0612', lines: P.mid, sil: '#ffffff', others: P.deep || P.mid }],
    aura: { ...A, k: null, h: Math.max(8, Math.round((A.h ?? 14) * AURA_H)), base: k.auraBase ?? 0.7 },
    beat: (kind, C) => (k[kind] ? k[kind](C) : null),
    dash: () => (k.dash ? k.dash() : null),
  };
}
export const ULT = {};
for (const id of Object.keys(KITS)) { const sc = build(id); if (sc) ULT[id] = sc; }
export const ultFor = (abilityId) => ULT[String(abilityId || '').split('.')[0]] || null;
// anime-34 (Styles vol IV, docs/anime/styles4-core.md s.14): a Style adds its live ultimate from its own files -
// registerUlt(styleId, kit(P) -> { stage, trail, fx, start, step, hit, finish, dash, tail, linger, max, impactFrames }) - built like
// the twelve above against its live script's palette (registerLiveScript first). Returns an off().
export function registerUlt(id, kit, opts = null) {
  // opts.impactFrames: false (no shared flat-colour finish frame) or the Style's own frames - same as the kit's field
  KITS[id] = opts && 'impactFrames' in opts ? (P) => ({ ...kit(P), impactFrames: opts.impactFrames }) : kit;
  const sc = build(id);
  if (!sc) { delete KITS[id]; throw new Error(`registerUlt: no live script '${id}' (registerLiveScript first)`); }
  ULT[id] = sc;
  const mine = KITS[id];
  return () => { if (KITS[id] === mine) { delete KITS[id]; delete ULT[id]; } };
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
    on('ability:phase', (e) => { if (mine(e)) U.beat('step', null, { phase: e.phase }); }),
    on('ability:commit', (e) => { if (mine(e)) U.beat('hit'); }),
    on('ability:resolve', (e) => { if (mine(e) && e.ok) U.beat('hit', null, { ok: true }); }),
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
