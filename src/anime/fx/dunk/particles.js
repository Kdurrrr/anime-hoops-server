// fx/dunk/particles.js - the dunk's pooled particles (directive 09 s.22): large angular fragments with height, gravity,
// bounces and settling; small debris; low expanding dust; Style energy sparks; embers, leaves, anticipation motes and
// streaks, ragdoll stars.
//
// Every particle is an ANALYTIC function of its age and its birth numbers (position = birth + velocity with drag, height
// with up to three bounces), so nothing is integrated: a particle draws the same at any frame rate and on any client,
// and the spawn numbers all come from the event's seed through the toolkit's PRNG. Large fragments are aimed to land
// exactly on the crater's loose fragments (the crater layer takes over as they settle).
// Pooled (fx/pool.js), drawn in batches with whole-pixel fillRects and baked dust sprites; no DOM, no allocation per frame.
import { prng, seedOf } from '../prng.js';
import { Pool } from '../pool.js';
import { mix, lighten, line, star4, disc } from '../raster.js';
import { dOf } from '../dscale.js';
import { TAU, GSQ, clamp, lerp, easeOut, qa, fragShape, puff, puffSizeIdx, puffPx } from './draw.js';
import { SH } from './variants.js';
import { waveform, wisp } from '../prim2d.js';
import { hash01 } from '../prng.js';

// request 14 adds HOVER (lifted, hangs, drops), ORBIT (circles its birth point), DIGI (a blinking split block),
// WAVE (a small waveform), WISP (a rising smoke wisp)
export const K = { FRAG: 0, DEB: 1, DUST: 2, SPARK: 3, MOTE: 4, STREAK: 5, STAR: 6, LEAF: 7, EMBER: 8, HOVER: 9, ORBIT: 10, DIGI: 11, WAVE: 12, WISP: 13 };
const G = 42;                                   // gravity for fragments, ft/s^2 (a short, snappy arc)
const mkP = () => ({ k: 0, sh: 0, x0: 0, y0: 0, z0: 0, vx: 0, vy: 0, vz: 0, drag: 0, g: G, e: 0.35, T: 0, tx: 0, ty: 0, rot0: 0, spin: 0, size: 0.2, size1: 0, life: 1, age: 0, c0: '#fff', c1: '#fff', hi: null, a0: 1, who: null, ox: 0, oy: 0, seed: 0, fork: false, rotEnd: 0, flutter: 0, fz0: 0, fz: 0, pre: false });

export function createDunkParticles(cap = 600) {
  const pool = new Pool(mkP, cap);
  let dropped = 0, spawned = 0;
  const get = () => { const p = pool.get(); if (!p) { dropped++; return null; } spawned++; p.who = null; p.fz = 0; p.fork = false; p.hi = null; p.a0 = 1; p.e = 0.35; p.g = G; p.drag = 0; p.vz = 0; p.z0 = 0; p.flutter = 0; p.spin = 0; p.size1 = 0; p.age = 0; return p; };

  // vertical position with up to three bounces (g, restitution e)
  function zAt(p, t) {
    if (p.g === 0) return p.z0 + p.vz * t;
    const disc2 = p.vz * p.vz + 2 * p.g * p.z0;
    const tl = (p.vz + Math.sqrt(Math.max(0, disc2))) / p.g;
    if (t < tl) return p.z0 + p.vz * t - 0.5 * p.g * t * t;
    t -= tl;
    let v = Math.sqrt(Math.max(0, disc2)) * p.e;
    for (let i = 0; i < 3; i++) {
      const d = (2 * v) / p.g;
      if (t < d) return v * t - 0.5 * p.g * t * t;
      t -= d; v *= p.e;
    }
    return 0;
  }
  const PX = { x: 0, y: 0, z: 0 };
  function posOf(p, t, anchorAt) {
    if (p.k === K.FRAG) {
      const s = Math.min(t, p.T) / p.T;
      PX.x = p.x0 + (p.tx - p.x0) * s; PX.y = p.y0 + (p.ty - p.y0) * s; PX.z = zAt(p, t);
    } else if (p.k === K.HOVER) {
      const f = p.drag > 0 ? (1 - Math.exp(-p.drag * t)) / p.drag : t, u = t / p.life;
      PX.x = p.x0 + p.vx * f; PX.y = p.y0 + p.vy * f; PX.z = p.z0 + p.vz * easeOut(t / 0.35) * (u > 0.72 ? Math.max(0, 1 - ((u - 0.72) / 0.28) ** 2) : 1) + Math.sin(t * 4 + p.seed) * 0.12;
    } else if (p.k === K.ORBIT) {
      const an = p.rot0 + p.spin * t, rr = p.ox * (0.35 + 0.65 * easeOut(t / p.life * 1.6));
      PX.x = p.x0 + Math.cos(an) * rr; PX.y = p.y0 + Math.sin(an) * rr * 0.6; PX.z = p.z0 + p.vz * t;
    } else if (p.k === K.MOTE || p.k === K.STAR) {
      const a = anchorAt && p.who ? anchorAt(p.who) : null;
      if (!a) { PX.x = p.x0; PX.y = p.y0; PX.z = p.z0; return PX; }
      if (p.k === K.MOTE) { const e = easeOut(t / p.life), u = 1 - e; PX.x = a.x + p.ox * u; PX.y = a.y + p.oy * u; PX.z = a.z * (1 - u) + p.z0 * u; }
      else { const an = p.rot0 + t * 9, r = 0.95 + 0.1 * Math.sin(t * 5 + p.seed); PX.x = a.x + Math.cos(an) * r; PX.y = a.y + Math.sin(an) * r * 0.6; PX.z = a.head + 0.7 + Math.sin(an) * 0.2; }
    } else {
      const f = p.drag > 0 ? (1 - Math.exp(-p.drag * t)) / p.drag : t;
      PX.x = p.x0 + p.vx * f; PX.y = p.y0 + p.vy * f; PX.z = zAt(p, t);
      if (p.flutter) { PX.x += Math.sin(t * 7 + p.seed) * p.flutter; PX.y += Math.cos(t * 5 + p.seed) * p.flutter * 0.5; }
    }
    return PX;
  }

  function update(dt) {
    for (let i = pool.n - 1; i >= 0; i--) { const p = pool.items[i]; p.age += dt; if (p.age >= p.life) pool.kill(i); }
  }

  // ---------------------------------------------------------------- draw
  // layer: 0 = everything but ground streaks, 1 = ground streaks (drawn in the ground pass)
  function draw(c, PPF, HZ, layer, o) {
    const n = pool.n;
    if (!n) return 0;
    const anchorAt = o.anchorAt, rm = o.motion;
    let drawn = 0;
    for (let i = 0; i < n; i++) {
      const p = pool.items[i];
      if ((p.k === K.STREAK) !== (layer === 1)) continue;
      let t = p.age;
      if (t < 0) continue;                                              // (not born yet: an impact delay or a stagger)
      if (p.fz > 0) t = t < p.fz0 ? t : t < p.fz0 + p.fz ? p.fz0 : t - p.fz;      // time held: it hangs where it is
      const u = t / (p.life - p.fz);
      posOf(p, t, anchorAt);
      const X = Math.round(PX.x * PPF), Y = Math.round((PX.y - PX.z * HZ) * PPF), gy = Math.round(PX.y * PPF);
      switch (p.k) {
        case K.FRAG: {
          const s = Math.max(1.6, p.size * PPF * (0.9 + 0.1 * (1 - u)));
          const rot = p.rotEnd + p.spin * (Math.min(t, p.T * 1.3) - p.T * 1.3) * rm;
          const a = qa(1 - clamp((t - p.T * 1.15) / (p.life - p.T * 1.15), 0, 1));
          if (a <= 0) break;
          if (PX.z > 0.08) { c.globalAlpha = qa(0.35 * Math.min(1, 1 / (1 + PX.z * 0.12))); c.fillStyle = '#000000'; disc(c, X, gy + 1, s * 0.7, s * 0.7 * GSQ); }
          c.globalAlpha = a; c.fillStyle = p.c0; fragShape(c, p.sh, X, Y, s, rot, p.hi); c.fillStyle = p.c0;
          drawn++; break;
        }
        case K.DEB: {
          const s = p.size * PPF * (1 - 0.7 * u), a = qa(1 - clamp((u - 0.55) / 0.45, 0, 1));
          if (a <= 0) break;
          c.globalAlpha = a; c.fillStyle = p.c0;
          if (s < 2) c.fillRect(X, Y, s < 1.2 ? 1 : 2, s < 1.2 ? 1 : 2); else fragShape(c, p.sh, X, Y, s, p.rot0 + p.spin * t * rm, p.hi);
          drawn++; break;
        }
        case K.DUST: {
          const r = (p.size + (p.size1 - p.size) * easeOut(u)) * PPF, a = qa(p.a0 * (1 - u) * (1 - u * 0.3));
          if (a <= 0) break;
          const idx = puffSizeIdx(r), sp = puff(p.c0, idx, (p.seed + ((t * 5) | 0)) & 3);
          if (!sp) break;
          const w = puffPx(idx);
          c.globalAlpha = a; c.drawImage(sp, X - (w >> 1), Y - (w >> 1));
          drawn++; break;
        }
        case K.SPARK: {
          const sp = Math.exp(-p.drag * t), vx = p.vx * sp, vy = p.vy * sp, spd = Math.hypot(vx, vy + 0.0001), len = clamp(spd * 0.045, 1, 5) * PPF * 0.6 * (1 - u * 0.6);
          const a = qa(u < 0.1 ? 1 : 1 - (u - 0.1) / 0.9);
          if (a <= 0) break;
          const dx = (vx / spd) * len, dy = (vy / spd) * len * 0.7;
          c.globalAlpha = a; c.fillStyle = p.c0; line(c, X, Y, X - dx, Y - dy, 1);
          c.fillStyle = p.c1; c.fillRect(X, Y, 1, 1); c.fillRect(X - 1, Y, 1, 1);
          if (p.fork && u > 0.35) { c.fillStyle = p.c0; line(c, X - dx * 0.4, Y - dy * 0.4, X - dx * 0.4 + dy * 0.8, Y - dy * 0.4 - dx * 0.8, 1); }
          drawn++; break;
        }
        case K.EMBER: {
          const a = qa(Math.sin(Math.PI * Math.min(1, u * 1.1)) * (0.7 + 0.3 * ((i + (t * 30 | 0)) & 1)));
          if (a <= 0) break;
          const h = Math.max(1, Math.round(p.size * PPF * (1 - u * 0.5)));
          c.globalAlpha = a; c.fillStyle = p.c0; c.fillRect(X, Y - h, 2, h + 1); c.fillStyle = p.c1; c.fillRect(X, Y - h + 1, 1, Math.max(1, h - 1));
          drawn++; break;
        }
        case K.LEAF: {
          const a = qa(1 - clamp((u - 0.6) / 0.4, 0, 1));
          if (a <= 0) break;
          c.globalAlpha = a; c.fillStyle = p.c0; fragShape(c, SH.LEAF, X, Y, Math.max(1.6, p.size * PPF), p.rot0 + p.spin * t * rm, null);
          drawn++; break;
        }
        case K.MOTE: {
          const a = qa(Math.sin(Math.PI * Math.min(1, u * 1.05)));
          c.globalAlpha = a; c.fillStyle = p.c0; c.fillRect(X, Y, 1, 1); c.fillStyle = p.c1; c.fillRect(X + 1, Y, 1, 1);
          drawn++; break;
        }
        case K.STAR: {
          c.globalAlpha = qa(Math.min(1, (p.life - t) * 4)); c.fillStyle = p.c0; star4(c, X, Y, 2); c.fillStyle = p.c1; c.fillRect(X, Y, 1, 1);
          drawn++; break;
        }
        case K.HOVER: {
          const a = qa(1 - clamp((u - 0.85) / 0.15, 0, 1)), s = Math.max(1, Math.round(p.size * PPF));
          if (a <= 0) break;
          if (PX.z > 0.1) { c.globalAlpha = qa(0.3 * a); c.fillStyle = '#000000'; c.fillRect(X - (s >> 1), gy, s + 1, 1); }
          c.globalAlpha = a; c.fillStyle = p.c0; c.fillRect(X - (s >> 1), Y - (s >> 1), s, s); c.fillStyle = p.c1; c.fillRect(X - (s >> 1), Y - (s >> 1), s, 1);
          drawn++; break;
        }
        case K.ORBIT: {
          const a = qa(Math.sin(Math.PI * Math.min(1, u * 1.05)));
          if (a <= 0) break;
          c.globalAlpha = a; c.fillStyle = p.c0; c.fillRect(X, Y, 2, 2); c.fillStyle = p.c1; c.fillRect(X, Y, 1, 1);
          drawn++; break;
        }
        case K.DIGI: {
          const fr = (t * 20) | 0;
          if (hash01(p.seed * 97 + fr) < 0.22 * (1 + u)) break;              // blinks out, more often as it dies
          const s = Math.max(2, Math.round(p.size * PPF * (1 - 0.5 * u))), a = qa(1 - clamp((u - 0.6) / 0.4, 0, 1));
          c.globalAlpha = a; c.fillStyle = p.c1; c.fillRect(X - 1, Y, s, s); c.fillStyle = p.hi || p.c1; c.fillRect(X + 1, Y, s, s);
          c.fillStyle = p.c0; c.fillRect(X, Y, s, s);
          drawn++; break;
        }
        case K.WAVE: {
          const a = qa(Math.sin(Math.PI * Math.min(1, u * 1.1)));
          if (a <= 0) break;
          c.globalAlpha = a; c.fillStyle = p.c0; waveform(c, X - 4, Y, 9, 1 + 2 * (1 - u), 1.5, t * 18 + p.seed, 0, 1);
          drawn++; break;
        }
        case K.WISP: {
          const a = qa(p.a0 * Math.sin(Math.PI * Math.min(1, u * 1.05)));
          if (a <= 0) break;
          c.globalAlpha = a; wisp(c, X, Y, Math.round(p.size * PPF * (0.6 + 0.8 * u)), Math.max(2, Math.round(p.size * PPF * 0.3)), t, p.seed | 0, [p.c1, p.c0, p.hi || p.c0]);
          drawn++; break;
        }
        case K.STREAK: {
          const a = qa(0.8 * (1 - u)), L = p.size * PPF;
          c.globalAlpha = a; c.fillStyle = p.c0; line(c, X, gy, X - p.vx * L, gy - p.vy * L * GSQ, 1);
          drawn++; break;
        }
        default: break;
      }
    }
    c.globalAlpha = 1;
    return drawn;
  }

  // ---------------------------------------------------------------- spawners
  // spawnImpact: every number from the event's seed; the loops run to the FULL count and only the first n spawn, so a
  // low-quality client's particles are the first of the full client's (same positions, same speeds).
  function spawnImpact(rec, q) {
    const { v, mat, T, cr, tn } = rec;
    const r = prng(seedOf(rec.seed, 'particles')), cx = rec.x, cy = rec.y, D = rec.D, dA = rec.dirA, Rd = cr.Rd;
    const dustCols = v.dust || mat.dust, fragN = cr.frags.filter((f) => f.big).length, n0 = pool.n;
    const cp = v.cp, dV = cp ? cp.debV || 1 : 1, dU = cp ? cp.debUp || 1 : 1, dL = cp ? cp.dustLife || 1 : 1;
    const dir = (spread) => (r() < 0.5 ? r() * TAU : dA + (r() - 0.5) * spread);
    // --- large fragments: land on the crater's loose fragments
    const nF = Math.round(fragN * q.debris);
    for (let i = 0; i < fragN; i++) {
      const f = cr.frags[i], Tl = (0.45 + 0.35 * r() + 0.05 * tn) / Math.sqrt(dV), spin = (3 + 6 * r()) * (r() < 0.5 ? -1 : 1), a0 = r() * TAU, rr = Rd * 0.5 * r(), sx = cx + Math.cos(a0) * rr, sy = cy + Math.sin(a0) * rr;
      if (i >= nF) continue;
      const p = get(); if (!p) break;
      const base = f.gold ? v.goldCol || v.main : f.styled && f.shape !== SH.PLANK ? (f.shape === SH.CHIP ? ['#d01818', '#22e978', '#7434c8', '#2a2a3a'][f.shade & 3] : v.main) : mat.frag[f.shade];
      p.k = K.FRAG; p.sh = f.shape; p.x0 = sx; p.y0 = sy; p.z0 = 0; p.tx = cx + f.x; p.ty = cy + f.y; p.T = Tl; p.vz = (G * Tl) / 2; p.g = G; p.e = 0.34; p.size = f.s;
      p.spin = spin; p.rotEnd = f.rot; p.life = Tl * 1.4 + 0.45; p.c0 = base; p.hi = lighten(base, 0.35);
    }
    // --- small debris: high speed, wide directional variation, short life, shrinking
    const nDebFull = Math.round(lerp(T.deb[0], T.deb[1], r())), nD = Math.round(nDebFull * q.debris * (tn >= 3 ? 1 : Math.min(1, 0.5 + q.part)));
    for (let i = 0; i < nDebFull; i++) {
      const a = dir(2.2), sp = 6 + 16 * r() * (1 + 0.15 * tn), vz = 4 + 9 * r(), life = 0.35 + 0.55 * r(), size = (0.05 + 0.06 * r()) * D / 1.7 * (v.heavy ? 1.5 : 1), spin = (r() - 0.5) * 20, shp = r(), ci = r.int(mat.deb.length), st = r() < v.shapeP * 0.5, gl = (v.gold || v.corrupt) && r() < 0.25;
      if (i >= nD) continue;
      const p = get(); if (!p) break;
      p.k = K.DEB; p.sh = shp < 0.7 ? SH.SHARD : SH.PLANK; p.x0 = cx + Math.cos(a) * Rd * 0.3; p.y0 = cy + Math.sin(a) * Rd * 0.3; p.z0 = 0.2; p.vx = Math.cos(a) * sp * dV; p.vy = Math.sin(a) * sp * dV; p.vz = vz * dU; p.drag = 0.9; p.g = 50; p.e = 0.3; p.size = size; p.life = life;
      p.c0 = gl ? v.goldCol : st ? v.main : mat.deb[ci]; p.hi = lighten(p.c0, 0.3); p.rot0 = r() * TAU; p.spin = spin;
    }
    // --- dust: a low, wide, drag-heavy cloud, colour from the floor; kept thin so the court stays readable
    const nDustFull = Math.round(lerp(T.dust[0], T.dust[1], r()) * v.dustMul * mat.dustMul), nDu = Math.round(nDustFull * q.part);
    for (let i = 0; i < nDustFull; i++) {
      const a = r() * TAU, sp = 2.5 + 6 * r(), rr = Rd * (0.3 + 0.7 * r()), life = 0.4 + 0.8 * r() * (v.heavy ? 1 : 0.9), s0 = (0.22 + 0.3 * r()) * D * (v.heavy ? 1.35 : 1), grow = 2.2 + 1.2 * r(), a0 = 0.2 + 0.18 * r() * (v.heavy ? 1.4 : 1), ci = r.int(dustCols.length), sd = r.int(8), dz = 0.5 * r();
      if (i >= nDu) continue;
      const p = get(); if (!p) break;
      p.k = K.DUST; p.x0 = cx + Math.cos(a) * rr; p.y0 = cy + Math.sin(a) * rr; p.z0 = dz; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = 0.5 + r() * 0.5; p.g = 0; p.drag = 3.4; p.size = s0; p.size1 = s0 * grow; p.life = Math.min(1.2, life) * dL; p.a0 = a0; p.c0 = dustCols[ci]; p.seed = sd;
    }
    // --- Style energy sparks: bright, fast, elongated, 80-300 ms, some fork
    const nSpFull = Math.round(lerp(T.spark[0], T.spark[1], r()) * v.sparkMul), nSp = Math.round(nSpFull * q.part);
    for (let i = 0; i < nSpFull; i++) {
      const a = dir(2.8), sp = 14 + 16 * r(), life = 0.08 + 0.22 * r(), vz = 1 + 7 * r(), kk = r(), fk = r() < 0.25, gold = (v.gold || v.corrupt) && r() < 0.3;
      if (i >= nSp) continue;
      const p = get(); if (!p) break;
      p.k = K.SPARK; p.x0 = cx; p.y0 = cy; p.z0 = 0.4; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.g = 20; p.drag = 4; p.life = life; p.c0 = gold ? v.goldCol : kk < 0.5 ? v.main : kk < 0.8 ? v.alt : v.hot; p.c1 = v.hot; p.fork = fk;
    }
    // --- embers along the energy cracks: Jackpot's emerald flames, Phantom's cyan, Flash's crawling sparks
    if ((v.flames || v.mist || v.bolts) && cr.cracks.length) {
      const nEFull = (v.flames ? 18 : v.mist ? 10 : 12) + 3 * tn, nE = Math.round(nEFull * q.part);
      const en = cr.cracks.filter((c2) => c2.en);
      const list = en.length ? en : cr.cracks;
      for (let i = 0; i < nEFull; i++) {
        const cc = list[r.int(list.length)], pi = r.int(cc.pts.length / 2), life = 0.45 + 0.5 * r(), vz = (v.mist ? 0.6 : 1.8) + 2 * r(), delay = 0.04 + 0.35 * r();
        if (i >= nE) continue;
        const p = get(); if (!p) break;
        p.k = K.EMBER; p.x0 = cx + cc.pts[pi * 2]; p.y0 = cy + cc.pts[pi * 2 + 1]; p.z0 = 0; p.vx = 0; p.vy = 0; p.vz = vz; p.g = 0; p.drag = 0; p.size = 0.25 + 0.2 * r(); p.life = life; p.age = -delay; p.c0 = v.flames ? v.main : v.main; p.c1 = v.hot;
      }
    }
    // --- Phantom's mist: broad pale puffs that spread and thin
    if (v.mist) {
      const nMFull = 8 + 3 * tn, nM = Math.round(nMFull * q.part);
      for (let i = 0; i < nMFull; i++) {
        const a = r() * TAU, sp = 3 + 5 * r(), s0 = (0.4 + 0.4 * r()) * D, sd = r.int(8);
        if (i >= nM) continue;
        const p = get(); if (!p) break;
        p.k = K.DUST; p.x0 = cx + Math.cos(a) * Rd * 0.4; p.y0 = cy + Math.sin(a) * Rd * 0.4; p.z0 = 0.4; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = 0.4; p.g = 0; p.drag = 2.6; p.size = s0; p.size1 = s0 * 3; p.life = 1.2; p.a0 = 0.3; p.c0 = '#e6faff'; p.seed = sd;
      }
    }
    // --- leaves and grass scatter away from the shockwave (stone / forest floors only; an environmental reaction)
    if (mat.litter && q.env) {
      const nLFull = T.litter, nL = Math.round(nLFull * q.part);
      for (let i = 0; i < nLFull; i++) {
        const a = r() * TAU, sp = 4 + 6 * r(), life = 1.1 + 0.9 * r(), vz = 5 + 5 * r(), ci = r.int(mat.litter.length), rr = R2(rec) * r(), spin = (r() - 0.5) * 12;
        if (i >= nL) continue;
        const p = get(); if (!p) break;
        p.k = K.LEAF; p.x0 = cx + Math.cos(a) * rr * 0.6; p.y0 = cy + Math.sin(a) * rr * 0.6; p.z0 = 0.2; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.g = 12; p.drag = 1.3; p.e = 0.15; p.size = 0.16 * D / 1.7 + 0.05; p.life = life; p.c0 = mat.litter[ci]; p.rot0 = r() * TAU; p.spin = spin; p.flutter = 0.25; p.seed = i * 3.1;
      }
    }
    spawnStyle3(rec, q);
    if (cp) {
      const n1 = pool.n;
      spawnStyle4(rec, q);
      // the Style's timing: nothing flies before the ground gives way (cp.delay), and held time hangs the debris
      const d0 = cp.delay || 0, fz = cp.freeze;
      for (let i = n0; i < pool.n; i++) {
        const p = pool.items[i];
        if (p.pre) { p.pre = false; continue; }                       // (a Style's pre-impact particles: already timed)
        if (d0 > 0) p.age -= d0;
        if (fz && i < n1 && p.k !== K.DUST) { p.fz0 = fz[0]; p.fz = fz[1] - fz[0]; p.life += p.fz; }
      }
    }
  }
  // request 14: each Style's own particles, from its own stream ('particles4'); the counts scale with quality (low
  // keeps a third), full-count loops so a low client's particles are the first of a full client's
  function spawnStyle4(rec, q) {
    const { v, tn, mat } = rec, feats = v.p4;
    if (!feats || !feats.length) return;
    const r = prng(seedOf(rec.seed, 'particles4')), cx = rec.x, cy = rec.y, D = rec.D, R = rec.R, Rd = rec.cr.Rd, dA = rec.dirA;
    const run = (full, pre, set) => { const n = Math.round(full * q.part); for (let i = 0; i < full; i++) { const a = pre(i); if (i >= n) continue; const p = get(); if (!p) break; p.fz = 0; p.pre = false; p.drag = 0; p.flutter = 0; p.hi = null; p.a0 = 1; p.seed = i * 7.3; set(p, a, i); } };
    const pol = (p, a, rr) => { p.x0 = cx + Math.cos(a) * rr; p.y0 = cy + Math.sin(a) * rr; };
    const deb = (p, sh, c0, a, sp, vz, life, size) => { p.k = K.DEB; p.sh = sh; pol(p, a, Rd * 0.3); p.z0 = 0.3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.g = 40; p.drag = 0.8; p.e = 0.3; p.life = life; p.size = size; p.c0 = c0; p.hi = lighten(c0, 0.35); p.rot0 = 0; p.spin = 0; };
    const dust = (p, c0, a, rr, sp, s0, grow, life, a0) => { p.k = K.DUST; pol(p, a, rr); p.z0 = 0.3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = 0.4; p.g = 0; p.drag = 2.6; p.size = s0; p.size1 = s0 * grow; p.life = life; p.a0 = a0; p.c0 = c0; };
    for (const f of feats) switch (f) {
      case 'bounce': run(5 + tn, () => [dA + (r() - 0.5) * 1.6, 6 + 6 * r(), 7 + 5 * r(), r() * TAU], (p, [a, sp, vz, ro]) => { deb(p, SH.SHARD, mat.frag[0], a, sp, vz, 1.4, 0.22 * D / 1.7); p.e = 0.62; p.drag = 0.4; p.rot0 = ro; p.spin = 6; }); break;
      case 'stream': run(14 + 4 * tn, () => [dA + (r() - 0.5) * 0.5, 22 + 18 * r(), 0.12 + 0.18 * r(), r()], (p, [a, sp, life, k]) => { p.k = K.SPARK; pol(p, a, 0); p.z0 = 0.3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = 0.5; p.g = 4; p.drag = 3; p.life = life; p.c0 = k < 0.5 ? v.main : v.alt; p.c1 = v.hot; p.fork = false; }); break;
      case 'scatter': run(10 + 3 * tn, () => [r() * TAU, 10 + 10 * r(), 1 + 2 * r(), r.int(mat.deb.length)], (p, [a, sp, vz, ci]) => deb(p, SH.CHIP, mat.deb[ci], a, sp, vz, 0.6, 0.08 * D / 1.7)); break;
      case 'slowdust': run(8 + 3 * tn, () => [r() * TAU, R * (0.5 + 0.8 * r()), 1 + 2 * r(), (0.45 + 0.4 * r()) * D, r.int(mat.dust.length)], (p, [a, rr, sp, s0, ci]) => dust(p, mat.dust[ci], a, rr, sp, s0, 2.6, 2.2, 0.26)); break;
      case 'chunks': run(4 + tn, () => [r() * TAU, 3 + 4 * r(), 9 + 4 * r(), r() * TAU, r.int(mat.frag.length)], (p, [a, sp, vz, ro, ci]) => { deb(p, SH.SHARD, mat.frag[ci], a, sp, vz, 1.6, 0.36 * D / 1.7); p.g = 60; p.e = 0.18; p.drag = 0.3; p.rot0 = ro; p.spin = 3; }); break;
      case 'wisps': run(6 + 2 * tn, () => [r() * TAU, Rd * (0.4 + 0.9 * r()), 0.9 + 0.6 * r(), r() * 0.25], (p, [a, rr, life, dl]) => { p.k = K.WISP; pol(p, a, rr); p.z0 = 0.2; p.vx = 0; p.vy = 0; p.vz = 1.4; p.g = 0; p.size = 0.9 * D / 1.7; p.life = life; p.age = -dl; p.a0 = 0.85; p.c0 = v.deep; p.c1 = v.dark; p.hi = v.main; }); break;
      case 'pillar': run(16 + 5 * tn, () => [r() * TAU, Rd * 0.25 * r(), 18 + 14 * r(), r.int(mat.frag.length), r() * 0.12, r()], (p, [a, rr, vz, ci, dl, k]) => { deb(p, SH.SHARD, k < 0.4 ? v.main : mat.frag[ci], a, 0.6, vz, 1.6, 0.13 * D / 1.7); pol(p, a, rr); p.g = 26; p.age = -dl; p.spin = 8; }); break;
      case 'pull': { const d0 = v.cp.delay || 0.12; run(16 + 4 * tn, () => [r() * TAU, R * (1.2 + 0.6 * r()), r()], (p, [a, rr, k]) => { p.k = K.SPARK; pol(p, a, rr); p.z0 = 0.5; p.vx = -Math.cos(a) * rr / d0 * 0.9; p.vy = -Math.sin(a) * rr / d0 * 0.9; p.vz = 0; p.g = 0; p.drag = 0.6; p.life = d0 * 0.95; p.c0 = k < 0.5 ? v.main : v.deep; p.c1 = v.hot; p.fork = false; p.pre = true; p.age = 0; }); break; }
      case 'float': run(10 + 3 * tn, () => [r() * TAU, 1 + 2 * r(), 1.2 + 1.6 * r(), r.int(mat.frag.length), 1.1 + 0.5 * r(), 0.4 + 0.6 * r()], (p, [a, sp, h, ci, life, k]) => { p.k = K.HOVER; pol(p, a, Rd * k); p.z0 = 0.1; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = h; p.drag = 2; p.g = 0; p.life = life; p.size = 0.14 * D / 1.7; p.c0 = mat.frag[ci]; p.c1 = v.main; }); break;
      case 'digital': run(12 + 4 * tn, () => [r() * TAU, 5 + 9 * r(), 3 + 5 * r(), 0.4 + 0.4 * r(), r(), (r() * 1e4) | 0], (p, [a, sp, vz, life, k, sd]) => { p.k = K.DIGI; pol(p, a, Rd * 0.4); p.z0 = 0.3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.g = 18; p.drag = 2; p.e = 0.2; p.life = life; p.size = (0.08 + 0.08 * k) * D / 1.7; p.c0 = k < 0.6 ? v.main : v.hot; p.c1 = v.alt; p.hi = v.deep; p.seed = sd; }); break;
      case 'goo': run(8 + 3 * tn, () => [r() * TAU, 5 + 7 * r(), 4 + 4 * r()], (p, [a, sp, vz]) => { deb(p, SH.CHIP, v.dark, a, sp, vz, 0.9, 0.14 * D / 1.7); p.hi = v.main; p.e = 0.05; p.g = 55; }); break;
      case 'puffs': run(8 + 3 * tn, () => [r() * TAU, 3 + 5 * r(), (0.3 + 0.3 * r()) * D, r()], (p, [a, sp, s0, k]) => dust(p, k < 0.5 ? v.alt : v.hot, a, Rd * 0.5, sp, s0, 2.2, 0.55, 0.45)); break;
      case 'knives': run(8 + 2 * tn, () => [r() * TAU, 18 + 8 * r(), 1 + r()], (p, [a, sp, vz]) => { deb(p, SH.KNIFE, v.main, a, sp, vz, 0.9, 0.3 * D / 1.7); p.hi = v.hot; p.drag = 1.6; p.rot0 = a; p.g = 8; }); break;
      case 'blast': run(10 + 3 * tn, () => [r() * TAU, 3 + 6 * r(), (0.35 + 0.35 * r()) * D, r()], (p, [a, sp, s0, k]) => dust(p, k < 0.5 ? '#2a1418' : '#4a2a2a', a, Rd * 0.4, sp, s0, 2.6, 1.1, 0.4)); break;
      case 'orbit': run(10 + 3 * tn, () => [r() * TAU, R * (0.6 + 0.6 * r()), 4 + 3 * r(), 0.8 + 0.5 * r()], (p, [a, rr, sp, life]) => { p.k = K.ORBIT; p.x0 = cx; p.y0 = cy; p.z0 = 0.5; p.ox = rr; p.rot0 = a; p.spin = sp; p.vz = 0.8; p.life = life; p.c0 = v.main; p.c1 = v.hot; }); break;
      case 'cards': run(6 + 2 * tn, () => [r() * TAU, 6 + 6 * r(), 6 + 4 * r(), r() * TAU, r()], (p, [a, sp, vz, ro, k]) => { deb(p, SH.CARD, k < 0.5 ? v.main : v.alt, a, sp, vz, 1.2, 0.22 * D / 1.7); p.g = 14; p.drag = 2; p.flutter = 0.4; p.rot0 = ro; p.spin = 5; }); break;
      case 'feathers': run(8 + 3 * tn, () => [r() * TAU, 4 + 5 * r(), 5 + 4 * r(), (r() - 0.5) * 8, r()], (p, [a, sp, vz, spin, k]) => { p.k = K.LEAF; pol(p, a, Rd * 0.4); p.z0 = 0.4; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.g = 6; p.drag = 2.2; p.e = 0.1; p.size = 0.14 * D / 1.7; p.life = 1.3; p.c0 = k < 0.6 ? v.hot : v.main; p.rot0 = a; p.spin = spin; p.flutter = 0.35; }); break;
      case 'motes': run(10 + 3 * tn, () => [r() * TAU, Rd * (0.6 + 1.2 * r()), 2 + 2 * r(), 1.2 + 0.6 * r()], (p, [a, rr, h, life]) => { p.k = K.HOVER; pol(p, a, rr); p.z0 = 0.1; p.vx = 0; p.vy = 0; p.vz = h; p.drag = 0; p.g = 0; p.life = life; p.size = 0.06 * D / 1.7; p.c0 = v.main; p.c1 = v.hot; }); break;
      case 'skid': run(8 + 2 * tn, () => [dA + Math.PI + (r() - 0.5) * 0.8, 2 + 4 * r(), (0.25 + 0.2 * r()) * D, r.int(mat.dust.length)], (p, [a, sp, s0, ci]) => dust(p, mat.dust[ci], a, Rd * 0.8, sp, s0, 2.4, 0.8, 0.3)); break;
      case 'smoke': run(8 + 3 * tn, () => [r() * TAU, 2 + 4 * r(), (0.35 + 0.3 * r()) * D, r()], (p, [a, sp, s0, k]) => dust(p, k < 0.5 ? v.deep : v.alt, a, Rd * 0.5, sp, s0, 2.4, 1.0, 0.35)); break;
      case 'stars': run(6 + 2 * tn, () => [r() * TAU, 7 + 6 * r(), 6 + 4 * r(), r() * TAU, r()], (p, [a, sp, vz, ro, k]) => { deb(p, SH.STAR, k < 0.5 ? '#ffffff' : v.main, a, sp, vz, 0.9, 0.2 * D / 1.7); p.rot0 = ro; p.spin = 6; }); break;
      case 'notes': { const beats = [0, ...v.cp.sec.map((e) => e.at)]; run(4 * beats.length + 2 * tn, (i) => [r() * TAU, 1.5 + 2 * r(), 2 + 1.5 * r(), beats[i % beats.length], r()], (p, [a, sp, vz, at, k]) => { p.k = K.WAVE; pol(p, a, Rd * 1.0); p.z0 = 0.5; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.g = 0; p.drag = 1; p.life = 0.7; p.age = -at; p.c0 = k < 0.5 ? v.main : v.alt; }); break; }
      case 'crawl': { const cr = rec.cr; if (!cr.cracks.length) break; run(14 + 4 * tn, () => [r.int(cr.cracks.length), r(), 0.3 + 0.4 * r(), r() * 0.4], (p, [ci, s2, life, dl]) => { const cc = cr.cracks[ci], pi = Math.min(cc.pts.length / 2 - 1, Math.floor(s2 * cc.pts.length / 2)); p.k = K.EMBER; p.x0 = cx + cc.pts[pi * 2]; p.y0 = cy + cc.pts[pi * 2 + 1]; p.z0 = 0; p.vx = 0; p.vy = 0; p.vz = 0.8; p.g = 0; p.size = 0.2; p.life = life; p.age = -dl; p.c0 = '#ffffff'; p.c1 = v.main; }); break; }
      case 'poof': run(8 + 3 * tn, () => [r() * TAU, 6 + 5 * r(), (0.3 + 0.25 * r()) * D, r()], (p, [a, sp, s0, k]) => dust(p, k < 0.6 ? '#f4f4f4' : v.alt, a, Rd * 0.3, sp, s0, 2.4, 0.5, 0.5)); break;
      case 'thump': { const beats = [0, ...v.cp.sec.map((e) => e.at)]; run(8 * beats.length, (i) => [((i % 8) / 8) * TAU + r() * 0.3, beats[(i / 8) | 0]], (p, [a, at]) => { dust(p, mat.dust[0], a, Rd * 0.9, 9, 0.3 * D, 2, 0.45, 0.35); p.age = -at; }); break; }
      default: break;
    }
  }
  const R2 = (rec) => rec.R;

  // volume III (directive 10) and the stolen overlay: their own stream ('particles3'), so the particles above stay the
  // same for every Style; full-count loops, only the first n spawn (as above)
  function spawnStyle3(rec, q) {
    const { v, tn } = rec;
    if (!(v.auraBurst || v.meteor || v.fracture || v.torn || v.corrupt)) return;
    const r = prng(seedOf(rec.seed, 'particles3')), cx = rec.x, cy = rec.y, D = rec.D, R = rec.R, Rd = rec.cr.Rd;
    const run = (full, fn) => { const n = Math.round(full * q.part); for (let i = 0; i < full; i++) { const a = fn.pre(i); if (i >= n) continue; const p = get(); if (!p) break; fn.set(p, a, i); } };
    if (v.auraBurst) {                       // ACE: blue flame motes rising around the burst ring
      run(10 + 4 * tn, { pre: () => [r() * TAU, Rd * (0.6 + 0.8 * r()), 0.35 + 0.35 * r(), 2.5 + 3 * r(), r() * 0.15], set: (p, [a, rr, life, vz, dl]) => { p.k = K.EMBER; p.x0 = cx + Math.cos(a) * rr; p.y0 = cy + Math.sin(a) * rr; p.z0 = 0; p.vx = p.vy = 0; p.vz = vz; p.g = 0; p.size = 0.3 * D / 1.7; p.life = life; p.age = -dl; p.c0 = v.deep; p.c1 = v.alt; } });
    }
    if (v.meteor) {                          // STAR: fiery debris (orange, red, gold) and embers that rise wide
      const cols = [v.main, v.deep, v.alt];
      run(12 + 4 * tn, { pre: () => [r() * TAU, 8 + 14 * r(), 5 + 8 * r(), 0.5 + 0.5 * r(), r.int(3), (r() - 0.5) * 16], set: (p, [a, sp, vz, life, ci, spin]) => { p.k = K.DEB; p.sh = SH.SHARD; p.x0 = cx; p.y0 = cy; p.z0 = 0.3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.drag = 0.8; p.g = 40; p.e = 0.25; p.size = 0.09 * D / 1.7; p.life = life; p.c0 = cols[ci]; p.hi = v.hot; p.rot0 = a; p.spin = spin; } });
      run(14 + 4 * tn, { pre: () => [r() * TAU, R * (0.2 + 0.9 * r()), 0.6 + 0.6 * r(), 1.5 + 3 * r(), r() * 0.3], set: (p, [a, rr, life, vz, dl]) => { p.k = K.EMBER; p.x0 = cx + Math.cos(a) * rr; p.y0 = cy + Math.sin(a) * rr; p.z0 = 0; p.vx = p.vy = 0; p.vz = vz; p.g = 0; p.size = 0.22 + 0.15 * (vz / 4.5); p.life = life; p.age = -dl; p.c0 = v.main; p.c1 = v.alt; } });
    }
    if (v.fracture) {                        // GOLD: angular gold and black shards that spin out flat
      const cols = [v.main, v.dark, v.alt, v.dark];
      run(10 + 4 * tn, { pre: () => [r() * TAU, 9 + 12 * r(), 2 + 4 * r(), 0.45 + 0.4 * r(), r.int(4), (r() < 0.5 ? -1 : 1) * (8 + 8 * r())], set: (p, [a, sp, vz, life, ci, spin]) => { p.k = K.DEB; p.sh = SH.SHARD; p.x0 = cx; p.y0 = cy; p.z0 = 0.3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = vz; p.drag = 1.4; p.g = 46; p.e = 0.2; p.size = 0.12 * D / 1.7; p.life = life; p.c0 = cols[ci]; p.hi = v.hot; p.rot0 = a; p.spin = spin; } });
    }
    if (v.torn || v.corrupt) {               // THIEF / stolen: motes pulled INTO the crater from a wide ring
      const c0 = v.corrupt ? v.goldCol : v.main, c1 = v.corrupt ? v.goldHot : v.hot;
      run((v.torn ? 14 : 8) + 3 * tn, { pre: () => [r() * TAU, R * (1.0 + 0.5 * r()), 6 + 6 * r(), 0.25 + 0.2 * r(), r() * 0.2], set: (p, [a, rr, sp, life, dl]) => { p.k = K.SPARK; p.x0 = cx + Math.cos(a) * rr; p.y0 = cy + Math.sin(a) * rr; p.z0 = 0.6; p.vx = -Math.cos(a) * sp; p.vy = -Math.sin(a) * sp; p.vz = 0.5; p.g = 2; p.drag = 1.2; p.life = life + dl; p.c0 = c0; p.c1 = c1; } });
    }
    if (v.torn) {                            // THIEF: low dark smoke from the crater
      const cols = v.dust || ['#241a2c'];
      run(5 + 2 * tn, { pre: () => [r() * TAU, 2 + 3 * r(), (0.3 + 0.3 * r()) * D, r.int(cols.length), r.int(8)], set: (p, [a, sp, s0, ci, sd]) => { p.k = K.DUST; p.x0 = cx + Math.cos(a) * Rd * 0.4; p.y0 = cy + Math.sin(a) * Rd * 0.4; p.z0 = 0.3; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = 0.3; p.g = 0; p.drag = 3; p.size = s0; p.size1 = s0 * 2.2; p.life = 0.9; p.a0 = 0.3; p.c0 = cols[ci]; p.seed = sd; } });
    }
  }

  // anticipation: energy motes drawn toward a dunker (legs and ball); the anchor is read each frame
  function spawnMotes(who, v, n, D, r) {
    for (let i = 0; i < n; i++) {
      const p = get(); if (!p) break;
      const a = r() * TAU, rr = (0.9 + 0.8 * r()) * D;
      p.k = K.MOTE; p.who = who; p.ox = Math.cos(a) * rr; p.oy = Math.sin(a) * rr * 0.7; p.z0 = 0.3 + 3 * r(); p.life = 0.3 + 0.2 * r(); p.c0 = i & 1 ? v.hot : v.main; p.c1 = v.alt;
    }
  }
  function spawnStreak(x, y, vx, vy, v, len, r) {
    const p = get(); if (!p) return;
    p.k = K.STREAK; p.x0 = x; p.y0 = y; p.vx = vx; p.vy = vy; p.size = len * (0.6 + 0.8 * r()); p.life = 0.2; p.c0 = v.main; p.z0 = 0;
  }
  function spawnPuff(x, y, mat, D, n, r, o = {}) {
    const cols = o.cols || mat.dust;
    for (let i = 0; i < n; i++) {
      const p = get(); if (!p) break;
      const a = o.dir != null ? o.dir + (r() - 0.5) * (o.spread || 1.2) : r() * TAU, sp = (o.speed || 3) * (0.5 + r());
      p.k = K.DUST; p.x0 = x; p.y0 = y; p.z0 = 0.2; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = 0.5; p.g = 0; p.drag = 3.2; p.size = (o.size || 0.25) * D * (0.7 + 0.6 * r()); p.size1 = p.size * 2.4; p.life = o.life || 0.6; p.a0 = o.a0 || 0.3; p.c0 = cols[r.int ? r.int(cols.length) : 0]; p.seed = (r() * 8) | 0;
    }
  }
  function spawnStar(who, v, i, life) {
    const p = get(); if (!p) return;
    p.k = K.STAR; p.who = who; p.rot0 = (i / 3) * TAU; p.seed = i * 1.7; p.life = life; p.c0 = i & 1 ? v.alt : v.hot; p.c1 = '#ffffff';
  }
  function spawnSpark(x, y, z, a, sp, v, life) {
    const p = get(); if (!p) return;
    p.k = K.SPARK; p.x0 = x; p.y0 = y; p.z0 = z; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.vz = 2; p.g = 20; p.drag = 4; p.life = life; p.c0 = v.main; p.c1 = v.hot;
  }
  void mix; void dOf;
  return {
    pool, update, draw, spawnImpact, spawnMotes, spawnStreak, spawnPuff, spawnStar, spawnSpark,
    setCap(c) { pool.setCap(c); }, clear() { pool.clear(); },
    get count() { return pool.n; }, get dropped() { return dropped; }, get spawned() { return spawned; }, zAt, posOf,
  };
}
