// fx/aurafam.js - request 14 s.13: the six aura FAMILIES as procedural renderers a profile picks (aura.js draws them
// in Layer C, behind and in front of the body; aura3 profiles pass `family` through their classic base).
//
//   profile.family = { type: 'flame' | 'electric' | 'organic' | 'spatial' | 'geometric' | 'atmospheric', ...params }
//   (or an array of them: a flame over a low mist ...). Any number may be [atLowK, atFullK] (lerped by intensity K).
//
// Every family reads the aura's state (aura.S: activation / idle / walk / sprint / dribble / ability / ultimate /
// awakened / expire, aurastate.js) and its motion springs (aura.bend: roots, tips), so it bends backward while running,
// swings on after a stop and follows through on a turn. Pixel art only: solid palette bands, Bayer dither, 1-px lines,
// no gradients, no drawn faces or creatures. Randomness: the aura's own prng stream and hashes of a tick (no
// Math.random). No allocation per frame: each family's state is typed arrays made at attach.
//
// Shared fields: cols (palette, brightest first), front (0..1: how much is drawn in front of the body, 0 = behind
// only), detail (dropped below the quality's ground detail).
//   flame       n, h [lo, hi] (root heights, fractions of body height), r (root ring, ft), len (ft), w (px), rise,
//               turb (ft), turbFreq (Hz), lick, rate (cycles/s), bend, taper, jag, dissipate (0..1 of the top that
//               breaks off), embers 0..1, add; cols [whiteHot, saturated, outer, darkEdge]
//   electric    n (main bolts), regen [lo, hi] s (a bolt keeps its path this long), segs, jag (ft), branches,
//               branchLen (x chord), r (ft), anchors 'body' | 'limbs' | 'ground' | 'crown', duty (0..1 on-time),
//               crawl (Hz of the small in-place shift), w (px), pressure 0..1, bend; cols [core, mid, glow]
//   organic     n, roots 'back' | 'shoulders' | 'hips' | 'spine' | 'arms' | 'feet', len (ft), thick [root, tip] px,
//               segs, sway, swayFreq, cycle [lo, hi] s, extend, retract (fractions of a cycle), tension, curl, up
//               (rad, initial elevation), tip 'point' | 'hook' | 'bulb' | 'split', lag; cols [highlight, body, edge]
//   spatial     seams, seamLen (ft), curve, life [lo, hi] s, r, h [lo, hi], open (px), refract (px), refractR (ft),
//               layers, sides (0 = ellipse), spin, fill 0..1, compress; cols [seam, edge, fill]
//   geometric   n, sides, size (ft), r (ft), h [lo, hi] (ring heights), rings, spin (rev/s), step (0 = smooth, N =
//               angular snaps per rev), selfSpin, layout 'orbit' | 'halo' | 'crown', converge 0..1, lattice, fill;
//               cols [vertex, edge, fill]
//   atmospheric mist { n, r, spread, col, density, drift, life, h }, smoke { n, rise, col, w, life },
//               light { col, r, k }, ghost { col, every, life, alpha, minSpeed } (the real silhouette, translucent)
import { line, disc, ring as ringPx, tri, pattern } from './raster.js';
import { noise1, hash01, prng } from './prng.js';
import { V, TAU, clamp } from './util.js';
import { motionScale, distortN } from './quality.js';
import { glowDisc } from './glow.js';

export const FAMILY_IDS = ['flame', 'electric', 'organic', 'spatial', 'geometric', 'atmospheric'];
const MAXN = 16;
export const FAMILY_DEFAULTS = Object.freeze({
  flame: { n: [4, 9], h: [0.05, 0.9], r: 0.55, len: [0.9, 2.1], w: [2, 4], rise: 1, turb: 0.3, turbFreq: 1.8, lick: 0.45, rate: [1.1, 1.8], bend: 1, taper: 0.75, jag: 0.35, dissipate: 0.3, embers: 0.5, cols: ['#ffffff', '#ffd84a', '#ff7a1a', '#4a0e06'], front: 0.5, add: false },
  electric: { n: [1, 3], regen: [0.12, 0.26], segs: 7, jag: 0.28, branches: [0, 2], branchLen: 0.35, r: 0.85, anchors: 'body', reach: 1.1, duty: 0.7, crawl: 6, w: [1, 2], pressure: 0.5, bend: 0.5, cols: ['#ffffff', '#7fd8ff', '#2a5cff'], front: 0.6 },
  organic: { n: [2, 4], roots: 'back', len: [1.1, 2.3], thick: [4, 1], segs: 8, sway: 0.45, swayFreq: 0.8, cycle: [1.4, 2.4], extend: 0.35, retract: 0.18, tension: 0.6, curl: 0.9, up: 0.5, tip: 'point', lag: 1, cols: ['#b9a0ff', '#3b1f6b', '#0b0614'], front: 0.4 },
  spatial: { seams: [1, 3], seamLen: [1.6, 2.6], curve: 0.5, life: [0.8, 1.4], r: 1.3, h: [0.25, 0.85], open: 3, refract: 2, refractR: 0.6, layers: [1, 2], sides: 0, spin: 0.12, fill: 0.14, compress: 0.15, cols: ['#e8f0ff', '#140c28', '#6a5cff'], front: 0.6 },
  geometric: { n: [3, 6], sides: 3, size: [0.34, 0.52], r: [1.2, 1.5], h: [0.35, 0.75], rings: 1, spin: 0.22, step: 0, selfSpin: 0.6, layout: 'orbit', converge: 0.35, lattice: false, fill: 0.35, cols: ['#ffffff', '#ffd34e', '#7a5a10'], front: 0.8 },
  atmospheric: {
    mist: { n: [4, 9], r: [0.9, 1.5], spread: 1.2, col: '#6a6f86', density: [0.3, 0.55], drift: 0.5, life: [1.2, 2.2], h: 0.25 },
    smoke: { n: [1, 3], rise: 1.0, col: '#9aa0b8', w: 2, life: [1, 1.6] },
    light: { col: '#8fa2ff', r: [1.2, 1.8], k: [0.06, 0.18] },
    ghost: null, front: 0.5,
  },
});
const merged = new WeakMap();
// a profile's family specs, merged over the defaults (cached per spec object)
export function famSpecs(prof) {
  const f = prof && (prof.family || prof.families);
  if (!f) return null;
  const list = Array.isArray(f) ? f : [f];
  const out = [];
  for (const s of list) {
    if (!s || !FAMILY_DEFAULTS[s.type]) continue;
    let m = merged.get(s);
    if (!m) {
      const D = FAMILY_DEFAULTS[s.type];
      m = { ...D, ...s };
      if (s.type === 'atmospheric') for (const k of ['mist', 'smoke', 'light', 'ghost']) m[k] = s[k] === null ? null : s[k] || D[k] ? { ...(D[k] || {}), ...(s[k] || {}) } : null;
      merged.set(s, m);
    }
    out.push(m);
  }
  return out.length ? out : null;
}

// ---------------------------------------------------------------- shared helpers
const easeOut = (u) => 1 - (1 - u) * (1 - u);
const easeOutBack = (u, s = 1.4) => { const v = u - 1; return 1 + (s + 1) * v * v * v + s * v * v; };
const H_OF = (p) => (p.d && p.d.H) || 6.4;
const PT = { x: 0, y: 0, z: 0 };
// a point on the body's axis at height fraction hf (0 feet .. 1 head top): feet -> hips -> head, following the lean
function bodyAt(p, hf, out) {
  const J = p.J, H = H_OF(p), z0 = Math.max(0, p.z || 0);
  const hip = J && J.hipC, head = J && J.head;
  if (!hip || !head) { out.x = p.pos.x; out.y = p.pos.y; out.z = z0 + hf * H; return out; }
  const zh = hip.z - z0, zt = head.z - z0 + 0.5, z = hf * H;
  if (z <= zh) { const u = zh > 0 ? z / zh : 0; out.x = p.pos.x + (hip.x - p.pos.x) * u; out.y = p.pos.y + (hip.y - p.pos.y) * u; }
  else { const u = Math.min(1.2, (z - zh) / Math.max(0.5, zt - zh)); out.x = hip.x + (head.x - hip.x) * u; out.y = hip.y + (head.y - hip.y) * u; }
  out.z = z0 + z;
  return out;
}
const facing = (p) => p.bodyFacing ?? p.facing ?? 0;
// count by quality: a family keeps its identity at low (min) but loses its extras
const qN = (spec, K, cap, min) => clamp(Math.round(V(spec, K)), min, Math.min(MAXN, cap));

// ---------------------------------------------------------------- create / update
export function createFamily(spec, seed) {
  const r = prng(seed >>> 0);
  const F = { spec, type: spec.type, seed: seed >>> 0, rng: r, t: 0, ghostT: 0, emitGhost: null };
  const A = (n = MAXN) => new Float32Array(n);
  switch (spec.type) {
    case 'flame': F.ang = A(); F.hf = A(); F.ph = A(); F.rate = A(); F.len = A(); F.sd = A(); for (let i = 0; i < MAXN; i++) seedTongue(F, i, true); break;
    case 'electric': {
      const S = Math.min(20, Math.max(3, spec.segs | 0)) + 1;
      F.segs = S - 1; F.a0 = A(); F.a1 = A(); F.h0 = A(); F.h1 = A(); F.age = A(); F.per = A(); F.off = new Float32Array(MAXN * S); F.zoff = new Float32Array(MAXN * S);
      F.br = new Float32Array(MAXN * 3 * 3);       // per bolt, 3 branches: seg index, angle, length (-1 = none)
      for (let i = 0; i < MAXN; i++) { F.age[i] = r() * 0.2; regenBolt(F, i); }
      break;
    }
    case 'organic': F.ang = A(); F.side = A(); F.ph = A(); F.cyc = A(); F.sd = A(); F.lenM = A(); for (let i = 0; i < MAXN; i++) seedTendril(F, i, true); break;
    case 'spatial': F.ang = A(); F.hf = A(); F.tilt = A(); F.age = A(); F.life = A(); F.len = A(); F.sd = A(); for (let i = 0; i < MAXN; i++) seedSeam(F, i, true); break;
    case 'geometric': F.sd = A(); for (let i = 0; i < MAXN; i++) F.sd[i] = r(); break;
    case 'atmospheric': F.mx = A(); F.my = A(); F.mz = A(); F.mvx = A(); F.mvy = A(); F.mage = A(); F.mlife = A(); F.mr = A(); F.mn = 0; F.sx = A(4); F.sy = A(4); F.sz = A(4); F.sage = A(4); F.slife = A(4); F.ssd = A(4); F.sn = 0; F.macc = 0; F.sacc = 0; break;
    default: break;
  }
  return F;
}
function seedTongue(F, i, first) {
  const r = F.rng, s = F.spec;
  F.ang[i] = r() * TAU; F.hf[i] = s.h[0] + r() * (s.h[1] - s.h[0]);
  if (first) F.ph[i] = r();
  F.rate[i] = 0.75 + r() * 0.5; F.len[i] = 0.6 + r() * 0.5; F.sd[i] = (r() * 65536) | 0;
}
function regenBolt(F, i) {
  const r = F.rng, s = F.spec, S = F.segs + 1, o = i * S;
  F.per[i] = (Array.isArray(s.regen) ? s.regen[0] + r() * (s.regen[1] - s.regen[0]) : s.regen) || 0.2;
  F.age[i] = 0;
  F.a0[i] = r() * TAU; F.a1[i] = F.a0[i] + r.sign() * (0.7 + r() * 0.9);
  F.h0[i] = 0.15 + r() * 0.4; F.h1[i] = 0.5 + r() * 0.45;
  // midpoint-style displacement: a coherent shape with a few strong kinks, pinned at both ends
  let prev = 0;
  for (let k = 0; k < S; k++) {
    const u = k / (S - 1), pin = Math.sin(Math.PI * u);
    prev = prev * 0.35 + (r() - 0.5) * 2 * 0.65;
    F.off[o + k] = prev * pin; F.zoff[o + k] = (r() - 0.5) * pin;
  }
  const nb = Array.isArray(s.branches) ? Math.round(s.branches[0] + r() * (s.branches[1] - s.branches[0])) : s.branches | 0;
  for (let b = 0; b < 3; b++) {
    const q = (i * 3 + b) * 3;
    if (b < nb) { F.br[q] = 1 + r.int(Math.max(1, S - 2)); F.br[q + 1] = r.sign() * (0.5 + r() * 0.6); F.br[q + 2] = 0.6 + r() * 0.6; } else F.br[q] = -1;
  }
}
function seedTendril(F, i, first) {
  const r = F.rng, s = F.spec;
  F.side[i] = i % 2 ? 1 : -1; F.ang[i] = (r() - 0.5) * 1.1;
  F.cyc[i] = Array.isArray(s.cycle) ? s.cycle[0] + r() * (s.cycle[1] - s.cycle[0]) : s.cycle;
  if (first) F.ph[i] = r();
  F.sd[i] = (r() * 65536) | 0; F.lenM[i] = 0.75 + r() * 0.45;
}
function seedSeam(F, i, first) {
  const r = F.rng, s = F.spec;
  F.ang[i] = r() * TAU; F.hf[i] = s.h[0] + r() * (s.h[1] - s.h[0]); F.tilt[i] = (r() - 0.5) * 2.2;
  F.life[i] = Array.isArray(s.life) ? s.life[0] + r() * (s.life[1] - s.life[0]) : s.life;
  F.age[i] = first ? r() * F.life[i] : 0; F.len[i] = 0.7 + r() * 0.6; F.sd[i] = (r() * 65536) | 0;
}

// a: the classic aura (p, K, S, bend). dt in the aura's clock
export function updateFamily(F, a, dt, core) {
  if (dt <= 0) return;
  F.t += dt;
  const s = F.spec, p = a.p, K = a.K, r = F.rng;
  switch (F.type) {
    case 'flame': {
      // tongues cycle; on each wrap a tongue takes a new root, biased to the trailing side while moving
      const ms = 0.6 + 0.4 * motionScale(), sp = Math.min(1, a.bend.mag), rr = V(s.rate, K);
      for (let i = 0; i < MAXN; i++) {
        F.ph[i] += dt * F.rate[i] * rr * ms * (1 + 0.6 * sp);
        if (F.ph[i] >= 1) {
          F.ph[i] -= Math.floor(F.ph[i]); seedTongue(F, i, false);
          if (sp > 0.25 && r() < 0.65) F.ang[i] = Math.atan2(a.bend.y, a.bend.x) + (r() - 0.5) * 2.2;
        }
      }
      break;
    }
    case 'electric':
      for (let i = 0; i < MAXN; i++) { F.age[i] += dt; if (F.age[i] >= F.per[i]) regenBolt(F, i); }
      break;
    case 'organic':
      for (let i = 0; i < MAXN; i++) { F.ph[i] += dt / Math.max(0.3, F.cyc[i]) * (0.5 + 0.5 * motionScale()); if (F.ph[i] >= 1) { F.ph[i] -= 1; seedTendril(F, i, false); } }
      break;
    case 'spatial':
      for (let i = 0; i < MAXN; i++) { F.age[i] += dt * (0.5 + 0.5 * motionScale()); if (F.age[i] >= F.life[i]) seedSeam(F, i, false); }
      break;
    case 'atmospheric': {
      if (!p.pos) break;
      const M = s.mist;
      if (M) {
        const want = qN(M.n, K, core.Q.budget.tongues, 2) * (K > 0.03 ? 1 : 0);
        F.macc += dt * want / ((M.life[0] + M.life[1]) * 0.5 || 1.5);
        while (F.macc >= 1) {
          F.macc -= 1;
          if (F.mn >= Math.min(MAXN, want + 2)) break;
          const i = F.mn++, an = r() * TAU, rad = Math.sqrt(r()) * M.spread;
          F.mx[i] = p.pos.x + Math.cos(an) * rad * 0.6; F.my[i] = p.pos.y + Math.sin(an) * rad * 0.35; F.mz[i] = r() * (M.h || 0.25);
          F.mvx[i] = Math.cos(an) * M.drift * (0.4 + r() * 0.6) + a.bend.x * 2.4; F.mvy[i] = Math.sin(an) * M.drift * 0.5 * (0.4 + r() * 0.6) + a.bend.y * 2.4;
          F.mage[i] = 0; F.mlife[i] = M.life[0] + r() * (M.life[1] - M.life[0]); F.mr[i] = V(M.r, K) * (0.7 + r() * 0.5);
        }
        for (let i = F.mn - 1; i >= 0; i--) {
          F.mage[i] += dt;
          if (F.mage[i] >= F.mlife[i]) { const j = --F.mn; F.mx[i] = F.mx[j]; F.my[i] = F.my[j]; F.mz[i] = F.mz[j]; F.mvx[i] = F.mvx[j]; F.mvy[i] = F.mvy[j]; F.mage[i] = F.mage[j]; F.mlife[i] = F.mlife[j]; F.mr[i] = F.mr[j]; continue; }
          const dmp = Math.exp(-1.2 * dt);
          F.mx[i] += F.mvx[i] * dt; F.my[i] += F.mvy[i] * dt; F.mvx[i] *= dmp; F.mvy[i] *= dmp;
        }
      }
      const Sm = s.smoke;
      if (Sm) {
        const want = qN(Sm.n, K, 4, 0) * (K > 0.1 ? 1 : 0);
        F.sacc += dt * want / ((Sm.life[0] + Sm.life[1]) * 0.5 || 1.3);
        while (F.sacc >= 1) {
          F.sacc -= 1;
          if (F.sn >= 4 || !want) break;
          const i = F.sn++;
          bodyAt(p, 0.45 + r() * 0.4, PT);
          F.sx[i] = PT.x + (r() - 0.5) * 0.8; F.sy[i] = PT.y + (r() - 0.5) * 0.3; F.sz[i] = PT.z; F.sage[i] = 0; F.slife[i] = Sm.life[0] + r() * (Sm.life[1] - Sm.life[0]); F.ssd[i] = (r() * 65536) | 0;
        }
        for (let i = F.sn - 1; i >= 0; i--) {
          F.sage[i] += dt;
          if (F.sage[i] >= F.slife[i]) { const j = --F.sn; F.sx[i] = F.sx[j]; F.sy[i] = F.sy[j]; F.sz[i] = F.sz[j]; F.sage[i] = F.sage[j]; F.slife[i] = F.slife[j]; F.ssd[i] = F.ssd[j]; continue; }
          F.sz[i] += Sm.rise * dt; F.sx[i] += a.bend.x * 1.5 * dt; F.sy[i] += a.bend.y * 1.5 * dt;
        }
      }
      const G = s.ghost;
      if (G && F.emitGhost) {
        F.ghostT -= dt;
        const sp = a.S ? a.S.sp : 0;
        if (F.ghostT <= 0 && K > 0.2 && sp >= (G.minSpeed ?? 3)) { F.ghostT = G.every ?? 0.6; F.emitGhost(G.col || '#c9d4ff', { life: G.life ?? 0.6, alpha: (G.alpha ?? 0.25) * K, add: false }); }
      }
      break;
    }
    default: break;
  }
}

// ---------------------------------------------------------------- drawing (ctx in the camera transform, world px)
const XS = new Float32Array(24), YS = new Float32Array(24), WS = new Float32Array(24);
function proj(core, x, y, z, i) { XS[i] = x * core.PPF; YS[i] = (y - z * core.HZ) * core.PPF; }
// a polyline 0..n through XS/YS with per-point widths WS * wk + dw, from index i0 to i1
function strokePts(c, i0, i1, wk, dw) {
  for (let k = i0 + 1; k <= i1; k++) line(c, XS[k - 1], YS[k - 1], XS[k], YS[k], Math.max(1, Math.round(WS[k - 1] * wk + dw)));
}
const fillDith = (c, col, a) => { const f = pattern(col, a); if (!f) return false; c.fillStyle = f; return true; };

export function drawFamily(F, c, a, core, front) {
  const s = F.spec;
  if (a.K < 0.03 || (s.detail && s.detail > core.Q.budget.ground)) return;
  const fk = front ? (s.front ?? 0.5) : 1;
  if (fk <= 0) return;
  c.globalAlpha = 1;
  switch (F.type) {
    case 'flame': drawFlame(F, c, a, core, front, fk); break;
    case 'electric': if (s.anchors !== 'ground') drawElectric(F, c, a, core, front, fk); break;
    case 'organic': drawOrganic(F, c, a, core, front, fk); break;
    case 'spatial': drawSpatial(F, c, a, core, front, fk); break;
    case 'geometric': drawGeometric(F, c, a, core, front, fk); break;
    case 'atmospheric': drawAtmos(F, c, a, core, front, fk); break;
    default: break;
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
// ground parts: low mist behind the feet, floor light, ground-anchored bolts
export function drawFamilyGround(F, c, l, a, core) {
  const s = F.spec;
  if (a.K < 0.03) return;
  if (F.type === 'atmospheric') {
    if (s.light && l && core.Q.budget.glow) { const PPF = core.PPF, r = V(s.light.r, a.K) * PPF; glowDisc(l, Math.round(a.p.pos.x * PPF), Math.round(a.p.pos.y * PPF), r, r * 0.6, s.light.col, V(s.light.k, a.K)); }
    drawMist(F, c, a, core, false);
  } else if (F.type === 'electric' && s.anchors === 'ground') drawElectric(F, c, a, core, false, 1);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}

// ---- flame: irregular tongues, white-hot inner, saturated middle, dark edge, turbulence, bend, dissipation
function drawFlame(F, c, a, core, front, fk) {
  const s = F.spec, p = a.p, K = a.K, B = a.bend, ms = motionScale(), cols = s.cols;
  const n = qN(s.n, K, core.Q.budget.tongues, 3), N = 7, L0 = V(s.len, K), w0 = V(s.w, K), rr = s.r, exp = a.S ? a.S.expire : 0;
  const tick = (F.t * 12) | 0, bendG = (s.bend ?? 1), twoPass = core.Q.budget.trailLayers >= 2;
  for (let i = 0; i < n; i++) {
    const ang = F.ang[i];
    if ((Math.sin(ang) > 0) !== front) continue;
    const life = F.ph[i], grow = life < 0.22 ? easeOut(life / 0.22) : 1, sd = F.sd[i];
    const L = F.len[i] * L0 * grow * (0.55 + 0.45 * K) * fk * (1 - 0.6 * exp);
    if (L < 0.08) continue;
    bodyAt(p, F.hf[i], PT);
    const rx = PT.x + Math.cos(ang) * rr, ry = PT.y + Math.sin(ang) * rr * 0.6, rz = PT.z;
    const lean = Math.min(1, B.mag), oc = Math.cos(ang) * 0.25, os = Math.sin(ang) * 0.15;
    for (let k = 0; k <= N; k++) {
      const u = k / N;
      const lat = s.turb * noise1(sd, F.t * s.turbFreq * ms - u * 1.7) * u * L;
      const flick = s.lick * noise1(sd + 9, F.t * s.turbFreq * 2.3 * ms) * u * u * L * 0.5;
      const bx = (B.x * (1 - u) + B.tx * u) * bendG * L * u * 1.1, by = (B.y * (1 - u) + B.ty * u) * bendG * L * u * 1.1;
      const x = rx + bx + (oc * L * u) + lat + flick, y = ry + by + os * L * u, z = rz + s.rise * L * u * (1 - 0.45 * lean);
      proj(core, x, y, z, k);
      const jag = (hash01(sd + k * 31 + tick * 97) - 0.5) * 2 * s.jag;
      WS[k] = Math.max(0, w0 * Math.pow(1 - u, s.taper) * (front ? 0.75 : 1) * (1 + jag * 0.5));
    }
    // dissipation: late in its life the top of the tongue lets go and drifts up as a dithered wisp
    const late = life > 0.62 ? (life - 0.62) / 0.38 : 0, cut = Math.max(2, Math.round(N * (1 - Math.max(late * s.dissipate, exp))));
    c.globalCompositeOperation = 'source-over';
    if (cols[3] && fillDith(c, cols[3], front ? 0.4 : 0.6)) strokePts(c, 0, cut, 1, 2);
    c.fillStyle = cols[2]; strokePts(c, 0, cut, 1, 1);
    if (s.add) c.globalCompositeOperation = 'lighter';
    c.fillStyle = cols[1]; strokePts(c, 0, Math.min(cut, N - 1), 1, 0);
    if (twoPass || !front) { c.fillStyle = cols[0]; strokePts(c, 0, Math.min(cut, Math.ceil(N * 0.5)), 0.5, -0.5); }
    c.globalCompositeOperation = 'source-over';
    if (cut < N && fillDith(c, cols[2], (1 - late) * 0.75)) {
      const up = late * L * 0.5 * core.PPF * core.HZ;
      for (let k = cut + 1; k <= N; k++) line(c, XS[k - 1], YS[k - 1] - up, XS[k], YS[k] - up, Math.max(1, Math.round(WS[k - 1] * 0.8)));
    }
    if (s.embers > 0 && late > 0 && hash01(sd + 3) < s.embers) {
      const ex = XS[N] + (hash01(sd + tick) - 0.5) * 3, ey = YS[N] - late * L * core.PPF * 0.9;
      c.fillStyle = cols[1]; c.fillRect(Math.round(ex), Math.round(ey), 1, 1);
    }
  }
}

// ---- electric: coherent main bolts that keep their shape until they regenerate, short branches, a bright core line
function drawElectric(F, c, a, core, front, fk) {
  const s = F.spec, p = a.p, K = a.K, cols = s.cols, PPF = core.PPF, S = F.segs + 1;
  const n = qN(s.n, K, Math.max(1, core.Q.budget.bolts >> 4), 1), w = Math.round(V(s.w, K)), ms = motionScale();
  const noFlash = !!core.Q.reducedFlash, B = a.bend, bg = s.bend ?? 0.5;
  for (let i = 0; i < n; i++) {
    const per = F.per[i], age = F.age[i];
    if (age > per * s.duty) continue;                                   // the gap: a bolt is not on all the time
    const mid = (F.a0[i] + F.a1[i]) * 0.5;
    if (s.anchors !== 'ground' && (Math.sin(mid) > 0) !== front) continue;
    // anchors (world), then the chord in screen space
    let x0, y0, z0, x1, y1, z1;
    if (s.anchors === 'ground') {
      const an = F.a0[i], R0 = 0.35, R1 = s.reach * (0.7 + 0.3 * K);
      x0 = p.pos.x + Math.cos(an) * R0; y0 = p.pos.y + Math.sin(an) * R0 * 0.6; z0 = 0; x1 = p.pos.x + Math.cos(F.a1[i]) * R1 + B.x * 0.8; y1 = p.pos.y + Math.sin(F.a1[i]) * R1 * 0.6 + B.y * 0.8; z1 = 0;
    } else if (s.anchors === 'limbs' && p.J && p.J.hand && p.J.sh) {
      const sd = i % 2 ? 1 : -1, h = p.J.hand[sd], sh = p.J.sh[sd];
      if (!h || !sh) continue;
      x0 = h.x; y0 = h.y; z0 = h.z; x1 = sh.x + Math.cos(F.a1[i]) * 0.3; y1 = sh.y; z1 = sh.z + 0.3;
    } else {
      const r = s.anchors === 'crown' ? s.r * 0.5 : s.r, hA = s.anchors === 'crown' ? 0.85 : F.h0[i], hB = s.anchors === 'crown' ? 1.05 : F.h1[i];
      bodyAt(p, hA, PT); x0 = PT.x + Math.cos(F.a0[i]) * r; y0 = PT.y + Math.sin(F.a0[i]) * r * 0.6; z0 = PT.z;
      bodyAt(p, hB, PT); x1 = PT.x + Math.cos(F.a1[i]) * r + B.tx * bg; y1 = PT.y + Math.sin(F.a1[i]) * r * 0.6 + B.ty * bg; z1 = PT.z;
    }
    const X0 = x0 * PPF, Y0 = (y0 - z0 * core.HZ) * PPF, X1 = x1 * PPF, Y1 = (y1 - z1 * core.HZ) * PPF;
    const dx = X1 - X0, dy = Y1 - Y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const crawl = ((F.t * s.crawl * ms) | 0), jagPx = s.jag * PPF * (0.6 + 0.4 * K), bulge = s.anchors === 'ground' ? 0 : 0.18 * len;
    const o = i * S;
    for (let k = 0; k < S; k++) {
      const u = k / (S - 1), pin = Math.sin(Math.PI * u), cr = (hash01(F.seed + i * 131 + k * 17 + crawl * 7) - 0.5) * 0.25 * pin;
      const off = (F.off[o + k] + cr) * jagPx, bo = pin * bulge * (Math.cos(mid) >= 0 ? 1 : -1);
      XS[k] = X0 + dx * u + nx * (off + bo); YS[k] = Y0 + dy * u + ny * (off + bo) + F.zoff[o + k] * jagPx * 0.4;
      WS[k] = 1;
    }
    const fresh = !noFlash && age < 0.045;
    c.globalCompositeOperation = 'source-over';
    if (s.pressure > 0 && core.Q.budget.trailLayers >= 2 && fillDith(c, cols[2], s.pressure * (0.4 + 0.4 * K) * (front ? 0.6 : 1))) strokePts(c, 0, S - 1, 0, w + 2);
    c.fillStyle = cols[1]; strokePts(c, 0, S - 1, 0, w + (fresh ? 1 : 0));
    // branches: short, thin, off the main path
    for (let b = 0; b < 3; b++) {
      const q = (i * 3 + b) * 3, k = F.br[q];
      if (k < 0 || k >= S - 1) continue;
      const ki = k | 0, sx = XS[ki], sy = YS[ki], dir = Math.atan2(YS[ki + 1] - sy, XS[ki + 1] - sx) + F.br[q + 1], bl = len * s.branchLen * F.br[q + 2] * (0.6 + 0.4 * K);
      const mx = sx + Math.cos(dir) * bl * 0.5 + (hash01(F.seed + q + crawl) - 0.5) * 2, my = sy + Math.sin(dir) * bl * 0.5;
      c.fillStyle = cols[1]; line(c, sx, sy, mx, my, 1); line(c, mx, my, mx + Math.cos(dir + 0.4) * bl * 0.5, my + Math.sin(dir + 0.4) * bl * 0.5, 1);
    }
    c.fillStyle = fresh ? '#ffffff' : cols[0]; strokePts(c, 0, S - 1, 0, 0);
    // localized pressure at the ends: a small dithered knot
    if (s.pressure > 0 && fillDith(c, cols[2], s.pressure * 0.6)) { disc(c, XS[0], YS[0], 2, 1.5); disc(c, XS[S - 1], YS[S - 1], 2, 1.5); }
  }
}

// ---- organic: tendrils with roots and tips, thickness that changes along them, extension, tension, snap retraction
function drawOrganic(F, c, a, core, front, fk) {
  const s = F.spec, p = a.p, K = a.K, J = p.J, cols = s.cols, PPF = core.PPF, ms = motionScale(), B = a.bend;
  if (!J) return;
  const n = qN(s.n, K, core.Q.budget.tongues, 2), N = Math.min(14, Math.max(4, s.segs | 0)), face = facing(p), exp = a.S ? a.S.expire : 0;
  for (let i = 0; i < n; i++) {
    const side = F.side[i];
    // the root and the outward heading
    let rx, ry, rz, head;
    switch (s.roots) {
      case 'shoulders': { const j = J.sh && J.sh[side]; if (!j) continue; rx = j.x; ry = j.y; rz = j.z; head = face + side * 1.9 + F.ang[i]; break; }
      case 'hips': { const j = J.hip && J.hip[side]; if (!j) continue; rx = j.x; ry = j.y; rz = j.z; head = face + side * 2.0 + F.ang[i]; break; }
      case 'arms': { const j = J.elbow && J.elbow[side]; if (!j) continue; rx = j.x; ry = j.y; rz = j.z; head = face + side * 1.4 + F.ang[i]; break; }
      case 'feet': { rx = p.pos.x + Math.cos(face + Math.PI + F.ang[i] * 2) * 0.3; ry = p.pos.y + Math.sin(face + Math.PI + F.ang[i] * 2) * 0.2; rz = 0; head = face + Math.PI + F.ang[i] * 2.4; break; }
      case 'spine': bodyAt(p, 0.45 + (i % 3) * 0.15, PT); rx = PT.x - Math.cos(face) * 0.3; ry = PT.y - Math.sin(face) * 0.2; rz = PT.z; head = face + Math.PI + F.ang[i] + side * 0.6; break;
      default: bodyAt(p, 0.62 + ((i * 0.13) % 0.25), PT); rx = PT.x - Math.cos(face) * 0.3; ry = PT.y - Math.sin(face) * 0.2; rz = PT.z; head = face + Math.PI + side * (0.5 + Math.abs(F.ang[i])); break;
    }
    if ((Math.sin(head) > 0) !== front) continue;
    // extension: reach out (overshoot = tension), hold with a tremble, snap back
    const u = F.ph[i], ex = s.extend, rt = s.retract;
    let e = u < ex ? easeOutBack(u / ex, 0.8 + s.tension) : u < 1 - rt ? 1 + Math.sin(F.t * 40 * ms + F.sd[i]) * 0.025 * s.tension : 1 - 0.85 * Math.pow((u - (1 - rt)) / rt, 2);
    e = clamp(e * (1 - exp), 0, 1.25);
    const L = V(s.len, K) * F.lenM[i] * fk * e, seg = L / N;
    if (L < 0.12) continue;
    let x = rx, y = ry, z = rz, th = s.up * (1 - 0.4 * e);
    const ch = Math.cos(head), sh = Math.sin(head), sd = F.sd[i], t0 = V(s.thick, 0), t1 = Array.isArray(s.thick) ? s.thick[1] : 1;
    proj(core, x, y, z, 0); WS[0] = t0;
    // in front of the body a tendril only shows once it is clear of the silhouette (never painted across the player)
    let k0 = front ? -1 : 0;
    for (let k = 1; k <= N; k++) {
      const v = k / N;
      th += (s.curl / N) * (Math.sin(k * 0.7 + F.t * s.swayFreq * TAU * ms + sd) * s.sway * 2 + (1 - e) * 1.2) - 0.08 * v;
      const lag = Math.pow(v, 1.3) * s.lag, bx = (B.x * (1 - v) + B.tx * v) * lag, by = (B.y * (1 - v) + B.ty * v) * lag;
      const sw = Math.sin(F.t * s.swayFreq * TAU * 0.7 * ms + sd * 0.1 + v * 2.2) * s.sway * 0.12;
      x += seg * (ch * Math.cos(th) - sh * sw) + bx * seg * 1.6; y += seg * (sh * Math.cos(th) + ch * sw) * 0.6 + by * seg * 1.6; z = Math.max(0, z + seg * Math.sin(th));
      proj(core, x, y, z, k);
      if (k0 < 0 && Math.hypot(x - p.pos.x, (y - p.pos.y) * 1.6) > 0.7) k0 = k - 1;
      // thickness: root to tip, a slow swelling wave travelling outward
      WS[k] = Math.max(1, (t0 + (t1 - t0) * v) * (0.75 + 0.25 * e) + 0.8 * Math.sin(v * Math.PI * 2 - F.t * 3 * ms + sd) * (1 - v));
    }
    let end = N;
    if (s.tip === 'hook') {                                   // two short segments curling back
      const dx = XS[N] - XS[N - 1], dy = YS[N] - YS[N - 1], an = Math.atan2(dy, dx) + 1.3 * Math.sign(Math.cos(head) || 1), l = Math.hypot(dx, dy);
      XS[N + 1] = XS[N] + Math.cos(an) * l; YS[N + 1] = YS[N] + Math.sin(an) * l; WS[N + 1] = 1;
      XS[N + 2] = XS[N + 1] + Math.cos(an + 0.9) * l * 0.7; YS[N + 2] = YS[N + 1] + Math.sin(an + 0.9) * l * 0.7; WS[N + 2] = 1; end = N + 2;
    }
    if (k0 < 0 || k0 >= end - 1) continue;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = cols[2]; strokePts(c, k0, end, 1, 2);
    if (!k0) { c.fillStyle = cols[2]; disc(c, XS[0], YS[0], t0 * 0.5 + 1.5, t0 * 0.4 + 1); }   // the root, anchored
    c.fillStyle = cols[1]; strokePts(c, k0, end, 1, 0);
    c.fillStyle = cols[0];
    for (let k = k0 + 1; k <= Math.round(N * 0.75); k++) line(c, XS[k - 1], YS[k - 1] - 1, XS[k], YS[k] - 1, 1);   // the lit upper edge
    if (s.tip === 'bulb') { c.fillStyle = cols[2]; disc(c, XS[N], YS[N], t1 + 1.5, t1 + 1.5); c.fillStyle = cols[1]; disc(c, XS[N], YS[N], t1 + 0.5, t1 + 0.5); }
    else if (s.tip === 'split') {
      const an = Math.atan2(YS[N] - YS[N - 1], XS[N] - XS[N - 1]), l = 3 + K * 2;
      c.fillStyle = cols[1]; line(c, XS[N], YS[N], XS[N] + Math.cos(an - 0.5) * l, YS[N] + Math.sin(an - 0.5) * l, 1); line(c, XS[N], YS[N], XS[N] + Math.cos(an + 0.5) * l, YS[N] + Math.sin(an + 0.5) * l, 1);
    } else { c.fillStyle = cols[0]; c.fillRect(Math.round(XS[end]), Math.round(YS[end]), 1, 1); }
  }
}

// ---- spatial: curved seams that open and close, local refraction, layered translucent geometry, compression
function drawSpatial(F, c, a, core, front, fk) {
  const s = F.spec, p = a.p, K = a.K, cols = s.cols, PPF = core.PPF, ms = motionScale(), S = a.S;
  const moment = S ? clamp(S.add / 0.4, 0, 1) : 0, squeeze = 1 - s.compress * moment;
  // layered translucent geometry: thin ellipses (or polygons) at a few heights, counter-rotating; back half / front half
  const nl = qN(s.layers, K, 3, 1);
  for (let l = 0; l < nl; l++) {
    bodyAt(p, 0.2 + l * 0.33, PT);
    const R = s.r * (1 + 0.12 * l) * squeeze * PPF * (0.85 + 0.15 * K), X = PT.x * PPF, Y = (PT.y - PT.z * core.HZ) * PPF;
    const rot = F.t * s.spin * TAU * ms * (l % 2 ? -1 : 1) + l * 1.3;
    const a0 = front ? 0 : Math.PI, a1 = a0 + Math.PI;
    if (!front && s.fill > 0 && fillDith(c, cols[2], s.fill * K)) disc(c, X, Y, R, R * 0.32);
    c.fillStyle = cols[2]; c.globalAlpha = front ? 0.5 : 0.8;
    if (s.sides >= 3) {
      for (let k = 0; k < s.sides; k++) {
        const t0 = rot + (k / s.sides) * TAU, t1 = rot + ((k + 1) / s.sides) * TAU, mid = (t0 + t1) / 2;
        if ((Math.sin(mid) > 0) !== front) continue;
        line(c, X + Math.cos(t0) * R, Y + Math.sin(t0) * R * 0.32, X + Math.cos(t1) * R, Y + Math.sin(t1) * R * 0.32, 1);
      }
    } else {
      // an incomplete ellipse: two arcs of it, turning
      for (let g = 0; g < 2; g++) { const b0 = rot + g * Math.PI, b1 = b0 + 1.9; ringPx(c, X, Y, R, R * 0.32, 1, Math.max(a0, Math.min(a1, b0)), Math.max(a0, Math.min(a1, b1))); }
    }
    c.globalAlpha = 1;
  }
  // seams
  const ns = qN(s.seams, K, 4, 1), canRefract = core.Q.budget.distort > 0 && distortN() > 0 && s.refract > 0 && c.canvas && typeof c.drawImage === 'function';
  for (let i = 0; i < ns; i++) {
    const ang = F.ang[i];
    if ((Math.sin(ang) > 0) !== front) continue;
    const u = F.age[i] / F.life[i], o = (u < 0.25 ? easeOut(u / 0.25) : u > 0.75 ? 1 - easeOut((u - 0.75) / 0.25) : 1) * fk;
    if (o < 0.05) continue;
    bodyAt(p, F.hf[i], PT);
    const R = s.r * 0.95, cx = (PT.x + Math.cos(ang) * R) * PPF, cy = (PT.y + Math.sin(ang) * R * 0.6 - PT.z * core.HZ) * PPF;
    const len = V(s.seamLen, K) * F.len[i] * PPF * (0.5 + 0.5 * o), tl = F.tilt[i] + a.bend.x * 0.4, ux = Math.cos(tl), uy = Math.sin(tl);
    const nx = -uy, ny = ux, bow = s.curve * len * 0.35, gap = s.open * o * (0.6 + 0.4 * K);
    // local refraction first (under the seam's lines): shifted 2-px strips of what is behind
    if (canRefract && o > 0.4) {
      try {
        const T = c.getTransform ? c.getTransform() : null, ex = T ? T.e : 0, ey = T ? T.f : 0, rw = Math.round(s.refractR * PPF * 2), rh = Math.round(len * 0.7);
        const sx0 = Math.round(cx - rw / 2), sy0 = Math.round(cy - rh / 2), amp = s.refract * o * ms;
        for (let j = 0; j < rh; j += 2) {
          const dxp = Math.round(amp * Math.sin(j * 0.55 + F.t * 5 * ms + F.sd[i]) * Math.sin(Math.PI * j / rh));
          if (dxp) c.drawImage(c.canvas, sx0 + ex, sy0 + j + ey, rw, 2, sx0 + dxp, sy0 + j, rw, 2);
        }
      } catch { /* (a tainted / headless canvas: no refraction) */ }
    }
    // the lens: two bowed curves, the gap between them dithered, a bright seam and its dark edge
    const M = 8;
    for (let k = 0; k <= M; k++) {
      const v = k / M - 0.5, b = (1 - 4 * v * v), off = bow * b;
      XS[k] = cx + ux * v * len + nx * off; YS[k] = cy + uy * v * len + ny * off; WS[k] = gap * b;
    }
    if (fillDith(c, cols[2], 0.55 * o)) for (let k = 1; k < M; k++) if (WS[k] >= 1) line(c, XS[k] - nx * WS[k] * 0.5, YS[k] - ny * WS[k] * 0.5, XS[k] + nx * WS[k] * 0.5, YS[k] + ny * WS[k] * 0.5, 1);
    c.fillStyle = cols[1];
    for (let k = 1; k <= M; k++) line(c, XS[k - 1] + nx * (WS[k - 1] * 0.5 + 1), YS[k - 1] + ny * (WS[k - 1] * 0.5 + 1), XS[k] + nx * (WS[k] * 0.5 + 1), YS[k] + ny * (WS[k] * 0.5 + 1), 1);
    c.fillStyle = cols[0];
    for (let k = 1; k <= M; k++) line(c, XS[k - 1] - nx * WS[k - 1] * 0.5, YS[k - 1] - ny * WS[k - 1] * 0.5, XS[k] - nx * WS[k] * 0.5, YS[k] - ny * WS[k] * 0.5, 1);
  }
}

// ---- geometric: structured angular shapes on rings, stepped rotation, converging on the strong moments
function drawGeometric(F, c, a, core, front, fk) {
  const s = F.spec, p = a.p, K = a.K, cols = s.cols, PPF = core.PPF, ms = motionScale(), S = a.S;
  const n = qN(s.n, K, core.Q.budget.tongues, 3), moment = S ? clamp(S.add / 0.4, 0, 1) : 0, exp = S ? S.expire : 0;
  const rings = s.layout === 'halo' || s.layout === 'crown' ? 1 : Math.max(1, s.rings | 0);
  for (let j = 0; j < rings; j++) {
    const hf = s.layout === 'crown' ? 1.02 : s.layout === 'halo' ? 1.0 : rings > 1 ? s.h[0] + (s.h[1] - s.h[0]) * (j / (rings - 1)) : (s.h[0] + s.h[1]) / 2;
    bodyAt(p, hf, PT);
    const cx = PT.x - (s.layout === 'halo' ? Math.cos(facing(p)) * 0.25 : 0), cy = PT.y - (s.layout === 'halo' ? Math.sin(facing(p)) * 0.15 : 0), cz = PT.z;
    // stepped rotation: an eased snap between N stops per revolution (angular, purposeful), or smooth
    const q = F.t * s.spin * ms * (j % 2 ? -1 : 1);
    let rot;
    if (s.step > 0) { const qq = q * s.step, f = qq - Math.floor(qq), snap = f < 0.7 ? 0 : easeOut((f - 0.7) / 0.3); rot = ((Math.floor(qq) + snap) / s.step) * TAU; } else rot = q * TAU;
    const R = V(s.r, K) * (s.layout === 'crown' ? 0.35 : s.layout === 'halo' ? 0.95 : 1) * (1 - s.converge * moment) * (1 + 0.6 * exp) * fk;
    const sq = s.layout === 'halo' ? 0.9 : 0.32;
    let pxp = 0, pyp = 0, havePrev = false;
    for (let k = 0; k < n; k++) {
      const an = rot + (k / n) * TAU + j * 0.5, front2 = Math.sin(an) > 0;
      if (s.layout !== 'halo' && front2 !== front) { havePrev = false; continue; }
      if (s.layout === 'halo' && front) continue;
      const X = (cx + Math.cos(an) * R) * PPF, Y = (cy + Math.sin(an) * R * sq - cz * core.HZ) * PPF - (s.layout === 'halo' ? Math.sin(an) * R * PPF * 0.6 : 0);
      const sz = V(s.size, K) * PPF * (0.85 + 0.15 * Math.sin(an)) * (s.layout === 'crown' ? 0.8 : 1) * (1 - 0.6 * exp), sr = (F.sd[k] - 0.5) * TAU + F.t * s.selfSpin * ms * (k % 2 ? -1 : 1);
      if (sz < 1) continue;
      const sides = Math.max(3, s.sides | 0);
      if (s.lattice && havePrev && fillDith(c, cols[2], 0.6)) line(c, pxp, pyp, X, Y, 1);
      // fill (dithered), edges (1 px, precise), vertices (the brightest pixels)
      for (let v = 0; v < sides; v++) { const t0 = sr + (v / sides) * TAU; XS[v] = X + Math.cos(t0) * sz; YS[v] = Y + Math.sin(t0) * sz * (s.layout === 'halo' ? 1 : 0.8); }
      if (s.fill > 0 && fillDith(c, cols[2], s.fill * (0.5 + 0.5 * K))) for (let v = 1; v < sides - 1; v++) tri(c, XS[0], YS[0], XS[v], YS[v], XS[v + 1], YS[v + 1]);
      c.fillStyle = cols[1];
      for (let v = 0; v < sides; v++) line(c, XS[v], YS[v], XS[(v + 1) % sides], YS[(v + 1) % sides], 1);
      c.fillStyle = cols[0];
      for (let v = 0; v < sides; v++) c.fillRect(Math.round(XS[v]), Math.round(YS[v]), 1, 1);
      pxp = X; pyp = Y; havePrev = true;
    }
  }
}

// ---- atmospheric: low mist that trails the motion, rising smoke, soft local light, the translucent silhouette (ghost)
function drawMist(F, c, a, core, front) {
  const s = F.spec, M = s.mist;
  if (!M) return;
  const PPF = core.PPF, K = a.K, py = a.p.pos.y;
  for (let i = 0; i < F.mn; i++) {
    const inFront = F.my[i] > py + 0.05;
    if (inFront !== front) continue;
    const u = F.mage[i] / F.mlife[i], bell = Math.sin(Math.PI * Math.min(1, u)), r = F.mr[i] * (1 + 0.35 * u) * PPF;
    const dn = V(M.density, K) * bell * (front ? 0.6 : 1);
    // a puff: a sparse wide skirt and a denser core (a soft edge out of two dither levels)
    const X = F.mx[i] * PPF, Y = (F.my[i] - F.mz[i] * core.HZ) * PPF;
    if (fillDith(c, M.col, dn * 0.45)) disc(c, X, Y, r, r * 0.42);
    if (fillDith(c, M.col, dn)) disc(c, X, Y, r * 0.55, r * 0.25);
  }
}
function drawAtmos(F, c, a, core, front, fk) {
  const s = F.spec, Sm = s.smoke;
  if (front) drawMist(F, c, a, core, true);
  if (!Sm || front) return;
  const PPF = core.PPF, ms = motionScale();
  for (let i = 0; i < F.sn; i++) {
    const u = F.sage[i] / F.slife[i];
    if (!fillDith(c, Sm.col, (1 - u) * 0.55 * a.K)) continue;
    let px = 0, py = 0;
    for (let k = 0; k <= 4; k++) {
      const v = k / 4, x = F.sx[i] + Math.sin(F.ssd[i] + F.t * 2 * ms + v * 3) * 0.25 * (u + v * 0.5), z = F.sz[i] + v * 0.6;
      const X = x * PPF, Y = (F.sy[i] - z * core.HZ) * PPF;
      if (k) line(c, px, py, X, Y, Math.max(1, Math.round((Sm.w || 2) * (1 - v * 0.6))));
      px = X; py = Y;
    }
  }
}
