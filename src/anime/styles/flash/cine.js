// FLASH's Awakening cinematic: I AM SPEED (directive s.9.5; video research Ba4t: accelerating cuts, the eye with a
// streak, the title). ~3.6 s (config AWAKEN.cine), skippable by any ability key / Space / Enter (anim/cine.js).
// The rhythm accelerates the whole way: sparks gather at the feet -> rapid dribble cuts with ghosts thrown in every
// direction and zigzag trails, lightning branching across the floor -> the final crossover, a yellow-white impact frame,
// the ground shockwave, the title -> back to play with the awakened aura on.
// Played from 'awaken:start' for any athlete wearing FLASH (main.js plays no awakening cinematic itself). Every
// drawing here is deterministic per time quantum (a hash, no Math.random) and whole-pixel.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, AWAKEN } from './config.js';

const hsh = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
const scr = (p) => ({ x: Math.round(p.pos.x * PPF), y: Math.round((p.pos.y - (p.z || 0) * HZ) * PPF) });
function px(ctx, x0, y0, x1, y1, col) {            // a whole-pixel line (Bresenham)
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, n = 0;
  ctx.fillStyle = col;
  for (;;) { ctx.fillRect(x0, y0, 1, 1); if ((x0 === x1 && y0 === y1) || ++n > 400) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// a branching pixel bolt from (x, y) heading a, `steps` kinks long (deterministic from seed)
function bolt(ctx, x, y, a, steps, len, seed, col, core) {
  for (let j = 0; j < steps; j++) {
    const L = len * (0.6 + hsh(seed + j * 7) * 0.8), nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L * 0.6;
    px(ctx, x, y, nx, ny, col);
    if (core && j === 0) px(ctx, x, y - 1, nx, ny - 1, core);
    if (hsh(seed + j * 13) < 0.3) { const b = a + (hsh(seed + j) < 0.5 ? -1 : 1) * 0.9, bl = L * 0.6; px(ctx, nx, ny, nx + Math.cos(b) * bl, ny + Math.sin(b) * bl * 0.6, col); }
    x = nx; y = ny; a += (hsh(seed + j * 3) - 0.5) * 1.8;
  }
}
// a ghost: a pixel silhouette of a body (head, torso, legs mid-stride), lit on the side it came from
function ghost(ctx, x, y, col, a, lean) {
  ctx.globalAlpha = a; ctx.fillStyle = col;
  const l = Math.round(lean);
  ctx.fillRect(x - 1 + l, y - 30, 4, 4);                       // head
  ctx.fillRect(x - 2 + l, y - 25, 6, 10);                      // torso
  ctx.fillRect(x - 3 + l, y - 24, 1, 7); ctx.fillRect(x + 4 + l, y - 24, 1, 7);   // arms
  ctx.fillRect(x - 2, y - 15, 2, 9); ctx.fillRect(x + 2, y - 15, 2, 9);           // legs
  ctx.fillRect(x - 3, y - 7, 2, 7); ctx.fillRect(x + 3, y - 7, 2, 7);
  ctx.globalAlpha = 1;
}

export function buildCine(anime, me) {
  const D = AWAKEN.cine, fx = anime.fx;
  const face = me.bodyFacing ?? me.facing ?? 0, L = face + Math.PI / 2, Rr = face - Math.PI / 2;
  // Phase 1 (0 - 0.85): energy gathers at the feet, sparks more and more often
  const gather = (ctx, cam, t) => {
    const c = scr(me), n = 1 + Math.floor(t * t * 14), q = (t * 30) | 0;
    for (let i = 0; i < n; i++) {
      const s = q * 97 + i * 31, a = hsh(s) * Math.PI * 2, r = 6 + hsh(s + 1) * 14;
      const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r * 0.55;
      bolt(ctx, x, y, a + Math.PI, 2, 3 + hsh(s + 2) * 3, s, i % 4 === 0 ? C.cyan : C.main, null);
    }
    ctx.fillStyle = C.core; ctx.fillRect(c.x - 1, c.y - 1, 3, 1);
  };
  // Phase 2 (0.85 - 2.2): ghosts in every direction, zigzag trails, lightning branching across the area
  const frenzy = (ctx, cam, t, u) => {
    const c = scr(me), q = (t * 24) | 0;
    const k = Math.min(1, u * 1.3), nG = 2 + Math.floor(k * 6);
    for (let i = 0; i < nG; i++) {
      const s = q * 53 + i * 19, a = (i / nG) * Math.PI * 2 + hsh(s) * 0.6, r = 10 + hsh(s + 1) * 18 * k;
      const gx = c.x + Math.round(Math.cos(a) * r), gy = c.y + Math.round(Math.sin(a) * r * 0.55);
      ghost(ctx, gx, gy, i % 3 === 0 ? C.cyan : C.main, 0.25 + 0.35 * hsh(s + 2), Math.cos(a) * 2);
    }
    // the ball's zigzag: overlapping trails crossing in front of him
    for (let z = 0; z < 3; z++) {
      let x = c.x - 22, y = c.y - 8 + z * 3;
      const col = z === 1 ? C.core : z === 2 ? C.cyan : C.main;
      for (let j = 0; j < 6; j++) { const nx = x + 8, ny = c.y - 8 + ((j + z + q) % 2 ? 6 : -4); px(ctx, x, y, nx, ny, col); x = nx; y = ny; }
    }
    // lightning across the floor, more of it as it accelerates
    const nB = 2 + Math.floor(k * 8);
    for (let i = 0; i < nB; i++) { const s = q * 41 + i * 23; bolt(ctx, c.x, c.y, hsh(s) * Math.PI * 2, 3 + (k * 3 | 0), 6 + k * 6, s, i % 3 === 0 ? C.cyan : C.main, C.core); }
  };
  // Phase 3 (from 2.2): the ground shockwave, a jagged ring racing outward
  const shock = (ctx, cam, t) => {
    const c = scr(me), r = 6 + t * 150, n = 24;
    for (let ring = 0; ring < 2; ring++) {
      const rr = r - ring * 10; if (rr <= 2) continue;
      let x0 = 0, y0 = 0;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2, j = (i % 2 ? 1 : -1) * 3, x = c.x + Math.cos(a) * (rr + j), y = c.y + Math.sin(a) * (rr + j) * 0.55;
        if (i) px(ctx, x0, y0, x, y, ring ? C.cyan : C.core);
        x0 = x; y0 = y;
      }
    }
  };
  // accelerating cuts: each shorter than the one before (the pose library's plantCut / lean, real time)
  const cuts = [[0.85, 0.24, L, 'lowBounce'], [1.09, 0.2, Rr, 'plantCut'], [1.29, 0.16, L, 'plantCut'], [1.45, 0.13, Rr, 'plantCut'], [1.58, 0.11, L, 'plantCut'], [1.69, 0.09, Rr, 'plantCut'], [1.78, 0.08, L, 'plantCut'], [1.86, 0.07, Rr, 'plantCut'], [1.93, 0.06, L, 'plantCut'], [1.99, 0.06, Rr, 'plantCut']];
  const sfx = (name, o) => ({ type: 'call', at: o.at, fn: () => fx?.sfx(name, null, null, { v: o.v ?? 1, pitch: o.pitch ?? 1 }) });
  const shots = [
    { type: 'letterbox', at: 0, dur: D, ease: 0.12 },
    { type: 'focus', at: 0, dur: D, on: me, ease: 0.3 },
    { type: 'dim', at: 0, dur: 2.2, around: me, alpha: 0.4, r: 60, ease: 0.25 },
    { type: 'draw', layer: 'air', at: 0, dur: 0.95, draw: gather },
    sfx('flash.rise', { at: 0, v: 0.9 }),
    { type: 'speedlines', at: 0.85, dur: 1.35, col: C.main, center: me, n: 18, inner: 0.35 },
    { type: 'draw', layer: 'air', at: 0.85, dur: 1.35, draw: frenzy },
    // the final crossover: a cut to black, the yellow-white impact frame, the shockwave, the eye, the title
    { type: 'pose', at: 2.05, name: 'plantCut', dur: 0.25, opts: { dir: L, in: 0.02, out: 0.08 } },
    { type: 'black', at: 2.12, dur: 0.08, flicker: 2 },
    { type: 'flash', at: 2.2, dur: 0.06, col: '#fff2a0' },
    sfx('flash.awaken', { at: 2.2 }),
    { type: 'impulse', at: 2.2, dx: 6, dy: 0 },
    { type: 'draw', layer: 'air', at: 2.2, dur: 0.6, draw: shock },
    { type: 'panel', kind: 'eye', at: 2.3, dur: 0.5, tint: [0.5, 1], col: C.main, bolt: true },
    { type: 'subtitle', at: 2.3, dur: 0.5, text: 'You already missed it.', pal: ['#fff6c8', C.main], cps: 60 },
    { type: 'black', at: 2.8, dur: 0.06 },
    { type: 'silhouettes', at: 2.86, dur: 0.55, bg: C.main, eyes: '#ffffff' },
    { type: 'title', at: 2.88, dur: 0.6, text: 'I AM SPEED', pal: ['#ffffff', C.cyan], scale: 4 },
    sfx('flash.whip', { at: 2.88, v: 0.9, pitch: 0.8 }),
    { type: 'pose', at: 3.42, name: 'lean', dur: 0.16, opts: { dir: face } },
  ];
  cuts.forEach(([at, dur, dir, name], i) => {
    shots.push({ type: 'pose', at, name, dur, opts: { dir, in: 0.03, out: 0.05 } });
    if (i > 0) shots.push({ type: 'whip', at, dir: i % 2 ? 1 : -1, px: 8 + i * 3 });
    if (i % 2 === 1) shots.push({ type: 'punch', at, dur, on: me });
    shots.push(sfx(i < 3 ? 'flash.step' : 'flash.whip', { at, v: 0.5 + i * 0.05, pitch: 1 + i * 0.05 }));
  });
  return { name: 'flash.iAmSpeed', who: me, dur: D, freeze: 0, skippable: true, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'flash cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
