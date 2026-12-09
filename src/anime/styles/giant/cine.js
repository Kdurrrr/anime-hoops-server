// GIANT's Awakening cinematic: NOTHING AGAINST ME (directive 08 s.7.11; anim.md s.11). ~3.8 s (config AWAKEN.cine),
// skippable (anim/cine.js). Heavy and slow where Flash is fast: the pressure gathers under him and the floor cracks
// outward, the camera pushes in on a low gather, one huge stomp - the black beat, a magenta impact frame, a shockwave
// that rolls across the court, the eye - then the title over the silhouettes and back to play with the awakened aura.
// Played from 'awaken:start' for any athlete wearing GIANT. Every drawing is deterministic per time quantum (a hash,
// no Math.random) and whole-pixel. Presentation only.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, AWAKEN } from './config.js';

const hsh = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
const scr = (p) => ({ x: Math.round(p.pos.x * PPF), y: Math.round((p.pos.y - (p.z || 0) * HZ) * PPF) });
function px(ctx, x0, y0, x1, y1, col) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, n = 0;
  ctx.fillStyle = col;
  for (;;) { ctx.fillRect(x0, y0, 1, 1); if ((x0 === x1 && y0 === y1) || ++n > 500) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// a floor crack from (x, y) heading a: kinked segments, a branch now and then (deterministic from seed)
function crack(ctx, x, y, a, steps, len, seed, col, dark) {
  for (let j = 0; j < steps; j++) {
    const L = len * (0.6 + hsh(seed + j * 7) * 0.7), nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L * 0.55;
    if (dark) px(ctx, x, y + 1, nx, ny + 1, dark);
    px(ctx, x, y, nx, ny, col);
    if (hsh(seed + j * 13) < 0.25) { const b = a + (hsh(seed + j) < 0.5 ? -1 : 1) * 0.8, bl = L * 0.5; px(ctx, nx, ny, nx + Math.cos(b) * bl, ny + Math.sin(b) * bl * 0.55, col); }
    x = nx; y = ny; a += (hsh(seed + j * 3) - 0.5) * 0.9;
  }
}

export function buildCine(anime, me) {
  const D = AWAKEN.cine, fx = anime.fx;
  const face = me.bodyFacing ?? me.facing ?? 0;
  // Phase 1 (0 - 1.4): the pressure gathers - a dark disc swelling under him, dust drawn inward, cracks starting
  const gather = (ctx, cam, t) => {
    const c = scr(me), k = Math.min(1, t / 1.4), q = (t * 12) | 0;
    const r = 6 + k * 12;
    ctx.globalAlpha = 0.35 + 0.3 * k; ctx.fillStyle = C.dark;
    for (let yy = -Math.round(r * 0.55); yy <= Math.round(r * 0.55); yy++) { const w = Math.round(r * Math.sqrt(Math.max(0, 1 - (yy / (r * 0.55)) ** 2))); ctx.fillRect(c.x - w, c.y + yy, w * 2 + 1, 1); }
    ctx.globalAlpha = 1;
    const nD = 4 + Math.floor(k * 10);
    for (let i = 0; i < nD; i++) { const s = q * 31 + i * 17, a = hsh(s) * Math.PI * 2, rr = 30 - ((t * 40 + hsh(s + 1) * 30) % 30); ctx.fillStyle = i % 3 ? C.dust : C.light; ctx.fillRect(Math.round(c.x + Math.cos(a) * rr), Math.round(c.y + Math.sin(a) * rr * 0.55), 1, 1); }
    const nC = Math.floor(k * 5);
    for (let i = 0; i < nC; i++) crack(ctx, c.x, c.y, (i / 5) * Math.PI * 2 + 0.3, 2 + Math.floor(k * 2), 4, 77 + i * 11, C.main, C.dark);
  };
  // Phase 3 (from 2.05): the stomp's shockwave rolling out, the cracks racing to the edges
  const shock = (ctx, cam, t) => {
    const c = scr(me), r = 8 + t * 120;
    for (let ring = 0; ring < 3; ring++) {
      const rr = r - ring * 9; if (rr <= 2) continue;
      const n = 32; let x0 = 0, y0 = 0;
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, x = c.x + Math.cos(a) * rr, y = c.y + Math.sin(a) * rr * 0.55; if (i) px(ctx, x0, y0, x, y, ring === 0 ? C.core : ring === 1 ? C.light : C.main); x0 = x; y0 = y; }
    }
    for (let i = 0; i < 9; i++) crack(ctx, c.x, c.y, (i / 9) * Math.PI * 2, 3 + Math.min(5, Math.floor(t * 10)), 6, 211 + i * 19, C.main, C.dark);
  };
  const sfx = (name, o) => ({ type: 'call', at: o.at, fn: () => fx?.sfx(name, null, null, { v: o.v ?? 1, pitch: o.pitch ?? 1, dur: o.dur }) });
  const shots = [
    { type: 'letterbox', at: 0, dur: D, ease: 0.2 },
    { type: 'focus', at: 0, dur: D, on: me, ease: 0.2 },
    { type: 'dim', at: 0, dur: 2.0, around: me, alpha: 0.5, r: 70, ease: 0.4 },
    { type: 'draw', layer: 'air', at: 0, dur: 1.45, draw: gather },
    sfx('giant.swell', { at: 0, v: 1, dur: 1.4 }),
    { type: 'pose', at: 0.1, name: 'gatherPower', dur: 1.3, opts: { dir: face } },
    sfx('giant.step', { at: 0.5, v: 0.8 }), sfx('giant.step', { at: 1.0, v: 0.9, pitch: 0.9 }),
    { type: 'panel', kind: 'eye', at: 1.45, dur: 0.45, tint: [0.4, 1], col: C.main },
    { type: 'subtitle', at: 1.45, dur: 0.55, text: 'Nothing gets past me.', pal: [C.core, C.main], cps: 40 },
    // the stomp: the black beat, the impact frame, the shockwave and the shake
    { type: 'pose', at: 1.95, name: 'elevate', dur: 0.12, opts: { dir: face } },
    { type: 'black', at: 2.0, dur: 0.07 },
    { type: 'flash', at: 2.07, dur: 0.07, col: C.main },
    sfx('giant.slam', { at: 2.07, v: 1, pitch: 0.8 }),
    sfx('giant.crack', { at: 2.1, v: 1 }),
    { type: 'impulse', at: 2.07, dx: 0, dy: 8 },
    { type: 'punch', at: 2.07, dur: 0.3, on: me },
    { type: 'draw', layer: 'air', at: 2.07, dur: 0.85, draw: shock },
    { type: 'pose', at: 2.08, name: 'lowStance', dur: 0.8, opts: { dir: face } },
    { type: 'black', at: 2.95, dur: 0.05 },
    { type: 'silhouettes', at: 3.0, dur: 0.6, bg: C.deep, eyes: C.core },
    { type: 'title', at: 3.02, dur: 0.66, text: 'NOTHING AGAINST ME', pal: [C.core, C.main], scale: 3 },
    sfx('giant.swell', { at: 3.0, v: 0.7, dur: 0.6 }),
  ];
  return { name: 'giant.nothingAgainstMe', who: me, dur: D, freeze: 0, skippable: true, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'giant cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
