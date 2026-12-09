// fx/prims.js - fx2 particle primitives (directive 08 s.4.3): 21 kinds on one pooled, budgeted, deterministic store.
// Sizes are in D (dscale.js), times in seconds, positions in feet. Every random number comes from prng.js (the aura's
// own stream, or this store's), never Math.random and never the sim.
//
//   defineV(name, spec)                               once, at import (prefix with the Style id: 'emperor.spark')
//   v2.burst(name, x, y, z, opts) -> spawned count     a one-shot spray
//   v2.emitter(name, attach, rate, opts) -> handle    continuous: { rate, stop(), alive }
//
// Kinds: spark dspark shard smoke mist ribbon arc poly fring shock smear afterimage distort orbit crack debris bolt
//        streak beam gradient flare
// Spec (every [lo, hi] is a per-particle range; curves are curves.js names, keyframes or fns):
//   kind, count [lo, hi] (bursts), rate (emitters, /s), life [lo, hi] s, lifeDist 'uniform'|'short'|'long'|'mid'
//   size [lo, hi] D, sizeCurve, aspect [lo, hi] (shard width / length), alpha (curve), alphaMax
//   colors [...] (a gradient over life; colorBy 'life'|'random'|'speed'), core (head colour), edge (lit edge colour)
//   vary 0..1 (per-particle variation: size, colour, shape jitter; nothing looks identical)
//   spawn { kind: 'point'|'disc'|'ring'|'arc'|'box'|'line', r (D), z [lo, hi] (D), arc (rad, around opts.dir) }
//   dir 'random'|'radial'|'dir'|'back'|'up'|'tangent'|'target', speed [lo, hi] D/s, up [lo, hi] D/s, spread rad,
//   inherit (x the anchor's velocity), accel [ax, ay, az] D/s^2, gravity D/s^2, drag 1/s, turb D/s^2, turbFreq Hz,
//   noise D (positional wobble), noiseFreq Hz, rot [lo, hi], spin [lo, hi] rad/s, alignVel (rot follows velocity)
//   stretch (s: length += speed x stretch, for dspark / streak / smear), blend 'alpha'|'add', space 'world'|'local'
//   layer (layers.js name), floor 'die'|'stop'|'bounce'|'none', w D (line width, at least 1 px), sides, fill, gaps,
//   span, squash (y scale on screen; ground layers default 0.6), len [lo, hi] D, branches, symbol, orbit rad/s,
//   orbitR D, amp D (distort), mirror (distort), screen (gradient: full screen), cine (cinematic: x cineScale),
//   flash (rate-limited, capped by reduced flash), detail 0..1 (skipped below the quality's v2Detail)
//   fx3 (directive 10): attract D/s^2 (pull toward the target tx/ty/tz, else the live anchor, else the spawn point:
//   Thief's consuming particles), consume D (die when that close to the pull point), curl D/s^2 + curlFreq 1/D
//   (divergence-free swirl from 2-D value noise: smoke and embers curl, they don't wobble in a straight sine),
//   glint (shards: a white pixel flashes as the facet turns, metal and glass), essential (never thinned by quality:
//   telegraphs of dangerous abilities, protection, pass lines)
//   request 14: repel D/s^2 (the opposite of attract: pushed away from the same point), and the kinds taper (a tapered
//   spark along its velocity), curve (a curved energy fragment, turning with rot), wisp (an irregular smoke wisp),
//   digi (a digital fragment: dropped lines, chromatic split), wave (a musical waveform squiggle) - fx/prim2d.js
// opts (burst / emitter): n, dir, spread, speed (x), up (x), scale (x), life (x), vx/vy/vz (ft/s added), anchor,
//   owner (budget key, and visibility: an object with .visible === false hides its local-space particles), rt,
//   layer, d (D override in ft), cols (colour override), z (ft added), tx/ty/tz (target: beams, bolts, 'target' dir),
//   r (spawn radius override, D), rng (a prng stream), joint (emitters: anchor joint)
import { curve, at } from './curves.js';
import { ramp as mkRamp, lighten, darken, line, disc, ring, crescent, tri, poly, diamond, star4, pattern } from './raster.js';
import { Pool } from './pool.js';
import { prng, hash01, noise1, noise2 } from './prng.js';
import { dOf, zoomOf } from './dscale.js';
import { LAYER, layerIndex, BALL_SAFE } from './layers.js';
import { cineScale, motionScale, distortN } from './quality.js';
import { anchorAt, pt, TAU } from './util.js';
import * as p2 from './prim2d.js';

export const KINDS = ['spark', 'dspark', 'shard', 'smoke', 'mist', 'ribbon', 'arc', 'poly', 'fring', 'shock', 'smear', 'afterimage', 'distort', 'orbit', 'crack', 'debris', 'bolt', 'streak', 'beam', 'gradient', 'flare', 'taper', 'curve', 'wisp', 'digi', 'wave'];
const K = Object.fromEntries(KINDS.map((k, i) => [k, i]));
// single shapes that carry a telegraph: never thinned by quality (low keeps the essential telegraphs)
const ESSENTIAL = new Set([K.shock, K.fring, K.beam, K.crack, K.gradient, K.flare, K.afterimage, K.distort]);
const LIFE_DIST = { uniform: 0, short: 1, long: 2, mid: 3 };
// draw cost per kind, in units of ~1 us per frame (measured in Chromium, docs/anime/fx.md s.15): the pool budget
// (v2Particles) is a cost budget, so a screen of big shockwaves can't cost what a screen of sparks costs. Rings and
// shocks also scale with their size in D. Essential telegraphs may use 25% headroom over the budget.
export const COST = [1, 2, 1, 3, 4, 7, 3, 2, 10, 10, 3, 0, 30, 1, 6, 2, 4, 3, 12, 15, 5, 2, 3, 4, 3, 2];
export const DEFS = new Map();
const rampCache = new Map();
const rampOf = (cols) => { const k = String(cols); let r = rampCache.get(k); if (!r) rampCache.set(k, r = mkRamp(cols, 16)); return r; };
const rg = (v, d) => (v == null ? d : typeof v === 'number' ? [v, v] : v);
const GROUNDISH = new Set([LAYER.env, LAYER.decal, LAYER.shadow, LAYER.groundAura]);

export function defineV(name, s) {
  const cols = s.colors || ['#ffffff'];
  const layer = layerIndex(s.layer || 'air');
  const D = {
    name, kind: K[s.kind] ?? 0, count: rg(s.count, [4, 8]), rate: s.rate ?? 10,
    life: rg(s.life, [0.3, 0.6]), lifeDist: LIFE_DIST[s.lifeDist || 'uniform'] ?? 0,
    size: rg(s.size, [0.04, 0.08]), sizeC: curve(s.sizeCurve || 'one'), aspect: rg(s.aspect, [0.3, 0.5]),
    alphaC: curve(s.alpha || 'fadeOut'), alphaMax: s.alphaMax ?? 1,
    cols, ramp: rampOf(cols), colorBy: s.colorBy || 'life', core: s.core || lighten(cols[0], 0.6), edge: s.edge || lighten(cols[0], 0.35),
    dark: s.dark || darken(cols[cols.length - 1], 0.4), vary: s.vary ?? 0.35,
    spawn: { kind: 'point', r: 0, arc: TAU, len: 0, ...(s.spawn || {}) }, dir: s.dir || 'random',
    speed: rg(s.speed, [0, 0]), up: rg(s.up, [0, 0]), spread: s.spread ?? TAU, inherit: s.inherit || 0,
    ax: s.accel?.[0] || 0, ay: s.accel?.[1] || 0, az: s.accel?.[2] || 0, grav: s.gravity || 0, drag: s.drag || 0,
    turb: s.turb || 0, turbF: s.turbFreq ?? 1.5, noise: s.noise || 0, noiseF: s.noiseFreq ?? 2,
    rot: rg(s.rot, [0, TAU]), spin: rg(s.spin, [0, 0]), alignVel: !!s.alignVel, stretch: s.stretch ?? 0,
    add: s.blend === 'add', local: s.space === 'local', layer, floor: s.floor || (GROUNDISH.has(layer) ? 'none' : 'die'),
    w: s.w ?? 0, sides: s.sides || 3, fill: !!s.fill, gaps: s.gaps || 5, span: s.span ?? 1.6,
    squash: s.squash ?? (GROUNDISH.has(layer) ? 0.6 : 1), len: rg(s.len, [1, 1]), branches: s.branches ?? 3,
    symbol: s.symbol || 'diamond', orbit: s.orbit || 0, orbitR: s.orbitR ?? 0.6, amp: s.amp ?? 0.08, mirror: !!s.mirror,
    screen: !!s.screen, cine: !!s.cine, flash: !!s.flash, detail: s.detail ?? 0,
    attract: s.attract || (s.repel ? -s.repel : 0), consume: s.consume || 0, curl: s.curl || 0, curlF: s.curlFreq ?? 0.8, glint: !!s.glint, essential: !!s.essential,
  };
  D.spawn.z = rg(D.spawn.z, [0, 0]);
  DEFS.set(name, D);
  return D;
}

// a life multiplier drawn from a distribution (u in [0,1)): short = most die early, long = most live long
function lifeK(dist, u, r) {
  if (dist === 1) return u * u;
  if (dist === 2) return 1 - (1 - u) * (1 - u);
  if (dist === 3) return (u + r()) * 0.5;
  return u;
}

const SIDED = ['hand', 'elbow', 'sh'];
// where on an athlete: anchorAt's joints plus 'shoulders' / 'arms' (either side) and 'hands' (either hand)
export function jointAt(p, joint, r, out) {
  if (p && p.J && (joint === 'shoulders' || joint === 'arms' || joint === 'hands')) {
    const J = p.J, side = r() < 0.5 ? -1 : 1;
    const nm = joint === 'hands' ? 'hand' : joint === 'shoulders' ? 'sh' : SIDED[(r() * 3) | 0];
    const j = J[nm] && J[nm][side];
    if (j) { out.x = j.x; out.y = j.y; out.z = j.z || 0; out.vx = p.vel ? p.vel.x : 0; out.vy = p.vel ? p.vel.y : 0; out.vz = p.vz || 0; return true; }
  }
  return anchorAt(p, joint || 'feet', out);
}

const HAS_DOC = () => typeof document !== 'undefined' && typeof document.createElement === 'function';
// translucent fill: a Bayer dither pattern in the page, flat alpha headless (tests)
export function dith(c, col, a) {
  if (a <= 0.03) return false;
  if (HAS_DOC()) { const f = pattern(col, a); if (!f) return false; c.globalAlpha = 1; c.fillStyle = f; return true; }
  c.globalAlpha = a; c.fillStyle = col; return true;
}

export function createPrims(core, deps = {}) {
  const B = () => core.Q.budget;
  const pool = new Pool(() => ({ D: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, d: 1, rot: 0, spin: 0, seed: 0, v: 0, ci: 0, owner: null, anchor: null, rt: false, L: 0, tx: 0, ty: 0, tz: 0, hasT: false, cx: 0, cy: 0, cz: 0, ramp: null, buf: new Float32Array(48), nb: 0, sil: -1, w: 0 }), 1400);
  const emitters = new Pool(() => ({ D: null, attach: null, joint: 'feet', rate: 0, acc: 0, alive: false, opts: null, handle: null }), 128);
  const owners = new Map();
  const master = prng(deps.seed ?? 0x5eed);
  const tmp = pt();
  let dropped = 0, rtNow = 0, lastFlash = -1e9, flashes = 0, spawned = 0, load = 0;
  // distorted-silhouette canvases (budget.distort of them, made on first use; the page only)
  const sils = [];
  const silFree = (i) => { if (i >= 0 && sils[i]) sils[i].used = false; };

  const ownerVisible = (o) => !o || o.visible !== false;

  function spawnOne(D, x, y, z, o, r) {
    const Bq = B();
    if (D.detail > Bq.v2Detail) return false;
    if (pool.cap !== Bq.v2Particles) { while (pool.n > Bq.v2Particles) kill(pool.n - 1); pool.cap = Bq.v2Particles; }
    if (pool.n >= Bq.v2Particles) { dropped++; return false; }
    const sizeD = (D.size[0] + D.size[1]) * 0.5 * ((o && o.scale) || 1);
    const w = COST[D.kind] * (D.kind === K.shock || D.kind === K.fring || D.kind === K.gradient ? Math.max(1, sizeD) : 1);
    if (load + w > Bq.v2Particles * (ESSENTIAL.has(D.kind) || D.essential ? 1.25 : 1)) { dropped++; return false; }
    const owner = (o && o.owner) || null;
    if (owner) { const c = owners.get(owner) || 0; if (c >= Bq.v2PerOwner) { dropped++; return false; } }
    if (D.flash) {
      const gap = core.Q.reducedFlash ? 1.0 : 0.34;            // never more than ~3 flashes a second (WCAG 2.3.1)
      if (rtNow - lastFlash < gap) return false;
      lastFlash = rtNow; flashes++;
    }
    const anchor = (o && o.anchor) || null;
    const d = (o && o.d) || dOf(anchor || owner && owner.p || null);
    // afterimages are the classic silhouettes (afterimage.js): delegated, not pooled here
    if (D.kind === K.afterimage) {
      if (deps.afterimage && anchor && anchor.J) deps.afterimage(anchor, (o && o.cols && o.cols[0]) || D.cols[0], { life: r.pick(D.life), alpha: D.alphaMax * 0.6, add: D.add, rt: !!(o && o.rt) });
      return true;
    }
    let silIdx = -1;
    if (D.kind === K.distort) {
      if (!anchor || !deps.renderSil || Bq.distort <= 0 || distortN() <= 0) return false;
      silIdx = grabSil(anchor, (o && o.cols && o.cols[0]) || D.cols[0]);
      if (silIdx < 0) return false;
    }
    const p = pool.get();
    if (!p) { dropped++; silFree(silIdx); return false; }
    if (owner) owners.set(owner, (owners.get(owner) || 0) + 1);
    spawned++; load += w; p.w = w;
    p.D = D; p.owner = owner; p.anchor = anchor; p.rt = !!(o && o.rt); p.sil = silIdx;
    p.L = o && o.layer != null ? layerIndex(o.layer) : D.layer;
    p.ramp = o && o.cols ? rampOf(o.cols) : D.ramp;
    p.v = r(); p.seed = (r() * 0x7fffffff) | 0; p.d = d;
    p.ci = D.colorBy === 'random' ? Math.round(r() * 15) : 0;
    const sp = D.spawn, rad = (o && o.r != null ? o.r : sp.r) * d, odir = (o && o.dir) || 0;
    let ox = 0, oy = 0, ang = sp.kind === 'arc' ? odir + (r() - 0.5) * sp.arc : r() * TAU;
    switch (sp.kind) {
      case 'disc': { const q = Math.sqrt(r()) * rad; ox = Math.cos(ang) * q; oy = Math.sin(ang) * q; break; }
      case 'ring': case 'arc': ox = Math.cos(ang) * rad; oy = Math.sin(ang) * rad; break;
      case 'box': ox = (r() - 0.5) * 2 * rad; oy = (r() - 0.5) * 2 * rad; break;
      case 'line': { const l = r() * (sp.len || 1) * d; ox = Math.cos(odir) * l; oy = Math.sin(odir) * l; break; }
      default: break;
    }
    const oz = r.pick(sp.z) * d + ((o && o.z) || 0);
    const local = D.local && anchor && anchor.pos;
    p.x = (local ? x - anchor.pos.x : x) + ox; p.y = (local ? y - anchor.pos.y : y) + oy; p.z = z + oz;
    // velocity (D/s -> ft/s)
    let a;
    if (D.dir === 'radial') a = (ox || oy) ? Math.atan2(oy, ox) : ang;
    else if (D.dir === 'dir') a = odir + (r() - 0.5) * ((o && o.spread != null) ? o.spread : D.spread);
    else if (D.dir === 'back') a = odir + Math.PI + (r() - 0.5) * ((o && o.spread != null) ? o.spread : D.spread);
    else if (D.dir === 'tangent') a = Math.atan2(oy, ox) + Math.PI / 2 * (r() < 0.5 ? 1 : -1);
    else if (D.dir === 'target' && o && o.tx != null) a = Math.atan2(o.ty - y, o.tx - x) + (r() - 0.5) * (o.spread ?? D.spread);
    else a = r() * TAU;
    const vary = 1 + (p.v - 0.5) * D.vary;
    const spd = D.dir === 'up' ? 0 : r.pick(D.speed) * d * ((o && o.speed) || 1) * vary;
    const inh = D.inherit && anchor && anchor.vel ? D.inherit : 0;
    p.vx = Math.cos(a) * spd + ((o && o.vx) || 0) + (inh ? anchor.vel.x * inh : 0);
    p.vy = Math.sin(a) * spd + ((o && o.vy) || 0) + (inh ? anchor.vel.y * inh : 0);
    p.vz = r.pick(D.up) * d * ((o && o.up) || 1) + ((o && o.vz) || 0);
    const L0 = D.life[0], L1 = D.life[1];
    p.life = Math.max(0.016, (L0 + (L1 - L0) * lifeK(D.lifeDist, r(), r)) * ((o && o.life) || 1));
    p.age = 0;
    p.size = r.pick(D.size) * d * ((o && o.scale) || 1) * (1 + (r() - 0.5) * D.vary);
    p.rot = D.alignVel || D.kind === K.dspark || D.kind === K.streak ? a : r.pick(D.rot);
    p.spin = r.pick(D.spin) * (r() < 0.5 ? -1 : 1) * motionScale();
    p.hasT = !!(o && o.tx != null);
    if (p.hasT) { p.tx = o.tx; p.ty = o.ty; p.tz = o.tz || 0; }
    p.cx = x; p.cy = y; p.cz = z;
    p.nb = 0;
    if (D.kind === K.crack) buildCrack(p, r);
    if (D.kind === K.ribbon) { p.buf[0] = p.x; p.buf[1] = p.y; p.buf[2] = p.z; p.nb = 1; }
    return true;
  }
  // a floor crack: `branches` random walks out of the centre, 3-4 steps each (segments in p.buf as x0,y0,x1,y1 offsets)
  function buildCrack(p, r) {
    const n = Math.min(6, Math.max(1, Math.round(p.D.branches * (0.7 + 0.6 * p.v)))), R = p.size;
    let k = 0;
    for (let b = 0; b < n && k + 4 <= 48; b++) {
      let a = (b / n) * TAU + (r() - 0.5) * 0.9, x = 0, y = 0;
      const steps = 2 + ((r() * 2) | 0);
      for (let s = 0; s < steps && k + 4 <= 48; s++) {
        const l = (R / steps) * (0.6 + r() * 0.8);
        a += (r() - 0.5) * 1.1;
        const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l * 0.85;
        p.buf[k++] = x; p.buf[k++] = y; p.buf[k++] = nx; p.buf[k++] = ny;
        x = nx; y = ny;
      }
    }
    p.nb = k;
  }
  function grabSil(anchor, col) {
    const cap = Math.min(B().distort | 0, distortN() > 0 ? 1e9 : 0);
    for (let i = 0; i < cap; i++) {
      let s = sils[i];
      if (!s) { if (!HAS_DOC()) return -1; s = sils[i] = { x: null, used: false, ox: 0, oy: 0 }; }
      if (s.used) continue;
      if (!s.x) { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 96; s.x = cv.getContext('2d'); if (!s.x) return -1; s.x.imageSmoothingEnabled = false; }
      const out = { x: 0, y: 0 };
      if (!deps.renderSil(s.x, anchor, col, out)) return -1;
      s.used = true; s.ox = out.x; s.oy = out.y;
      return i;
    }
    return -1;
  }

  function scaledCount(D, n) {
    if (ESSENTIAL.has(D.kind) || D.essential) return n;
    let k = n * B().v2Rate * (D.cine ? cineScale() : 1);
    return n > 0 ? Math.max(1, Math.round(k)) : 0;
  }
  function burst(name, x, y, z = 0, o = null) {
    const D = typeof name === 'string' ? DEFS.get(name) : name;
    if (!D) return 0;
    const r = (o && o.rng) || master;
    const n = scaledCount(D, o && o.n != null ? o.n : Math.round(r.pick(D.count)));
    let k = 0;
    for (let i = 0; i < n; i++) if (spawnOne(D, x, y, z, o, r)) k++;
    return k;
  }
  function emitter(name, attach, rate, opts = {}) {
    const D = typeof name === 'string' ? DEFS.get(name) : name;
    const e = emitters.get();
    if (!D || !e) return { rate: 0, stop() {}, alive: false };
    e.D = D; e.attach = attach; e.joint = opts.joint || 'feet'; e.rate = rate ?? D.rate; e.acc = 0; e.alive = true; e.opts = opts;
    if (opts.anchor === undefined && attach && attach.J) opts.anchor = attach;
    const h = e.handle || (e.handle = { e: null, get rate() { return this.e ? this.e.rate : 0; }, set rate(v) { if (this.e) this.e.rate = v; }, stop() { if (this.e) this.e.alive = false; this.e = null; }, get alive() { return !!this.e; } });
    h.e = e;
    return h;
  }
  // emit k particles now from an athlete joint (aura components use this)
  function emitAt(D, p, joint, o, r, n = 1) {
    let k = 0;
    for (let i = 0; i < n; i++) {
      if (!jointAt(p, joint, r, tmp)) return k;
      if (spawnOne(D, tmp.x, tmp.y, tmp.z, o, r)) k++;
    }
    return k;
  }

  function update(dtR, dtS) {
    rtNow += dtR;
    const Bq = B();
    for (let i = emitters.n - 1; i >= 0; i--) {
      const e = emitters.items[i];
      if (!e.alive) { if (e.handle) e.handle.e = null; emitters.kill(i); continue; }
      const dt = e.opts.rt ? dtR : dtS;
      if (e.opts.owner && e.opts.owner.visible === false) continue;
      e.acc += e.rate * Bq.v2Rate * (e.D.cine ? cineScale() : 1) * dt;
      if (e.acc < 1) continue;
      const r = e.opts.rng || master;
      while (e.acc >= 1) {
        e.acc -= 1;
        if (!jointAt(e.attach, e.joint, r, tmp)) { e.alive = false; break; }
        spawnOne(e.D, tmp.x, tmp.y, tmp.z, e.opts, r);
      }
    }
    const ms = motionScale();
    for (let i = pool.n - 1; i >= 0; i--) {
      const p = pool.items[i], D = p.D, dt = p.rt ? dtR : dtS;
      if (dt === 0) continue;
      p.age += dt;
      if (p.age >= p.life || (D.local && p.anchor && !p.anchor.pos)) { kill(i); continue; }
      const dd = p.d;
      let ax = D.ax * dd, ay = D.ay * dd;
      const az = (D.az - D.grav) * dd;
      if (D.turb) {
        const ph = (p.seed & 1023) * 0.01 + p.age * D.turbF * TAU, T = D.turb * dd * ms;
        ax += T * Math.sin(ph + p.y * 0.9); ay += T * Math.cos(ph * 1.13 + p.x * 0.9);
      }
      if (D.curl) {
        // curl noise: v += curl(psi) = (dpsi/dy, -dpsi/dx), psi = 2-D value noise drifting with age (divergence-free)
        const f = D.curlF / dd, e = 0.35, sx = p.x * f, sy = p.y * f, s0 = (p.seed & 255) + p.age * 0.6, C = D.curl * dd * ms / e;
        const dpy = noise2(s0 | 0, sx, sy + e) - noise2(s0 | 0, sx, sy - e), dpx = noise2(s0 | 0, sx + e, sy) - noise2(s0 | 0, sx - e, sy);
        ax += C * dpy * 0.5; ay -= C * dpx * 0.5;
      }
      if (D.attract) {
        // the pull point: a target, else the anchor's live position (local space: the origin), else where it spawned
        let gx = p.cx, gy = p.cy, gz = p.cz;
        if (p.hasT) { gx = p.tx; gy = p.ty; gz = p.tz; } else if (p.anchor && p.anchor.pos) { if (D.local) { gx = 0; gy = 0; } else { gx = p.anchor.pos.x; gy = p.anchor.pos.y; } gz = p.cz; }
        const qx = gx - p.x, qy = gy - p.y, qz = gz - p.z, l = Math.hypot(qx, qy, qz);
        if (D.consume && l < D.consume * dd) { kill(i); continue; }
        if (l > 1e-4) { const A = D.attract * dd / l; ax += qx * A; ay += qy * A; p.vz += qz * A * dt; }
      }
      p.vx += ax * dt; p.vy += ay * dt; p.vz += az * dt;
      if (D.drag) { const k = Math.exp(-D.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (D.alignVel && (p.vx || p.vy)) p.rot = Math.atan2(p.vy, p.vx);
      else p.rot += p.spin * dt;
      if (p.z < 0 && D.floor !== 'none') {
        if (D.floor === 'die') { kill(i); continue; }
        if (D.floor === 'stop') { p.z = 0; p.vz = 0; p.vx *= 0.5; p.vy *= 0.5; p.spin *= 0.5; }
        else { p.z = -p.z * 0.3; p.vz = -p.vz * 0.32; p.vx *= 0.65; p.vy *= 0.65; p.spin *= 0.7; }
      }
      if (D.kind === K.ribbon) {                    // flame ribbon: keep the last 16 positions (newest first)
        const b = p.buf, n = Math.min(16, p.nb + 1);
        for (let j = n - 1; j > 0; j--) { b[j * 3] = b[j * 3 - 3]; b[j * 3 + 1] = b[j * 3 - 2]; b[j * 3 + 2] = b[j * 3 - 1]; }
        b[0] = p.x; b[1] = p.y; b[2] = p.z; p.nb = n;
      }
    }
  }
  function kill(i) {
    const p = pool.items[i];
    if (p.owner) { const c = owners.get(p.owner) || 1; if (c <= 1) owners.delete(p.owner); else owners.set(p.owner, c - 1); }
    silFree(p.sil); p.sil = -1; load -= p.w; p.w = 0;
    p.anchor = null; p.owner = null;
    pool.kill(i);
  }

  // ---------------------------------------------------------------- drawing
  // projection: world feet -> screen pixels, with the camera's zoom (dscale.js); draws in the identity transform
  const PJ = { S: 8, cx: 0, cy: 0, z: 1, W: 480, H: 270 };
  function setupProj() {
    const cam = core.cam || { x: 0, y: 0 };
    PJ.z = zoomOf(cam); PJ.S = core.PPF * PJ.z; PJ.W = deps.getW ? deps.getW() : 480; PJ.H = deps.getH ? deps.getH() : 270;
    PJ.cx = cam.x; PJ.cy = cam.y;
  }
  const PX = (x) => (x * core.PPF - PJ.cx - PJ.W / 2) * PJ.z + PJ.W / 2;
  const PY = (y, z) => ((y - z * core.HZ) * core.PPF - PJ.cy - PJ.H / 2) * PJ.z + PJ.H / 2;
  // the ball keep-out: an even-odd clip with a square hole over every ball
  function clipBalls(c) {
    const balls = deps.getBalls ? deps.getBalls() : null;
    if (!balls || !balls.length) return false;
    c.save(); c.beginPath(); c.rect(-8, -8, PJ.W + 16, PJ.H + 16);
    const h = Math.max(3, Math.round(0.45 * PJ.S)) + 1;
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (!b || typeof b.x !== 'number') continue;
      const X = Math.round(PX(b.x)), Y = Math.round(PY(b.y, b.z || 0));
      c.rect(X - h, Y - h, h * 2 + 1, h * 2 + 1);
    }
    c.clip('evenodd');
    return true;
  }
  // draw one layer. L = layer index; rigs + front for the body layers (lower / bodyAura / fore)
  let drawn = 0;
  function draw(c, L, rigs = null, front = false) {
    if (!pool.n) return 0;
    setupProj();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const clipped = BALL_SAFE.has(L) && (L !== LAYER.bodyAura || front) ? clipBalls(c) : false;
    let n0 = drawn;
    for (let pass = 0; pass < 2; pass++) {
      let any = false;
      for (let i = 0; i < pool.n; i++) {
        const p = pool.items[i], D = p.D;
        if (D.add !== (pass === 1)) continue;
        let PL = p.L;
        const an = p.anchor;
        // body layers need their anchor drawn in this group; anchorless ones fall back to 'air'
        const bodyish = PL === LAYER.lower || PL === LAYER.bodyAura || PL === LAYER.fore;
        if (bodyish && !(an && an.pos)) PL = LAYER.air;
        if (PL !== L) continue;
        if (D.local && !ownerVisible(p.owner)) continue;
        let wx = p.x, wy = p.y;
        if (D.local && an && an.pos) { wx += an.pos.x; wy += an.pos.y; }
        if (PL === LAYER.lower || PL === LAYER.bodyAura || PL === LAYER.fore) {
          if (!rigs || rigs.indexOf(an) < 0) continue;
          if (PL === LAYER.bodyAura && (wy > an.pos.y) !== front) continue;    // behind or in front of the body by depth
        }
        if (!any) { any = true; c.globalCompositeOperation = pass ? 'lighter' : 'source-over'; }
        drawOne(c, p, D, wx, wy);
        drawn++;
      }
      if (any) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    }
    if (clipped) c.restore();
    return drawn - n0;
  }

  function drawOne(c, p, D, wx, wy) {
    const t = p.age / p.life, S = PJ.S;
    let a = at(D.alphaC, t) * D.alphaMax;
    if (D.cine) a *= cineScale() < 1 ? 0.6 : 1;
    if (D.flash && core.Q.reducedFlash) a = Math.min(a, 0.35);
    a = Math.round(a * 8) / 8;
    if (a <= 0) return;
    let nx = 0, ny = 0;
    if (D.noise) { const A = D.noise * p.d * motionScale(); nx = noise1(p.seed, p.age * D.noiseF) * A; ny = noise1(p.seed + 77, p.age * D.noiseF) * A; }
    const X = Math.round(PX(wx + nx)), Y = Math.round(PY(wy + ny, p.z));
    const sp = Math.max(0.5, p.size * at(D.sizeC, t) * S);
    const ci = D.colorBy === 'random' ? p.ci : D.colorBy === 'speed' ? Math.min(15, (Math.hypot(p.vx, p.vy) / (p.d * 6)) * 15) | 0 : (t * 15.99) | 0;
    const col = p.ramp[ci];
    const wpx = Math.max(1, Math.round(D.w * p.d * S));
    c.globalAlpha = a; c.fillStyle = col;
    switch (D.kind) {
      case 0: {                                                                          // spark (point)
        const k = Math.max(1, Math.round(sp)); c.fillRect(X - ((k - 1) >> 1), Y - ((k - 1) >> 1), k, k);
        if (k >= 2) { c.fillStyle = D.core; c.fillRect(X, Y, 1, 1); }
        break;
      }
      case 1: case 17: {                                                                 // dspark, streak
        const svx = p.vx * S, svy = (p.vy - p.vz * core.HZ) * S, l = Math.hypot(svx, svy);
        const ca = l > 0.01 ? svx / l : Math.cos(p.rot), sa = l > 0.01 ? svy / l : Math.sin(p.rot);
        const len = D.kind === 17 ? Math.max(2, r1(p.D.len, p.v) * p.d * S * (1 - t * 0.5)) : Math.max(1, sp + l * D.stretch);
        const tx = X - ca * len, ty = Y - sa * len;
        if (D.kind === 17) { c.fillStyle = p.ramp[Math.min(15, ci + 6)]; line(c, X, Y, tx, ty, 1); c.fillStyle = col; line(c, X, Y, X - ca * len * 0.4, Y - sa * len * 0.4, sp > 2 ? 2 : 1); }
        else line(c, X, Y, tx, ty, sp > 2.5 ? 2 : 1);
        c.fillStyle = D.core; c.fillRect(X, Y, 1, 1);
        break;
      }
      case 2: {                                                                          // shard (angular kite)
        const ca = Math.cos(p.rot), sa = Math.sin(p.rot), L = sp, w = Math.max(0.7, sp * r1(D.aspect, p.v)), q = 0.6 + 0.3 * p.v;
        tri(c, X + ca * L, Y + sa * L, X - sa * w, Y + ca * w, X + sa * w, Y - ca * w);
        tri(c, X - ca * L * q, Y - sa * L * q, X - sa * w, Y + ca * w, X + sa * w, Y - ca * w);
        if (sp >= 3) { c.fillStyle = D.edge; line(c, X + ca * L, Y + sa * L, X - sa * w, Y + ca * w, 1); }
        if (D.glint && Math.cos(p.rot * 2 + p.age * 7) > 0.82) { c.fillStyle = D.core; c.fillRect(Math.round(X + ca * L * 0.5), Math.round(Y + sa * L * 0.5), 1, 1); }   // a facet catches the light
        break;
      }
      case 3: if (dith(c, col, a)) disc(c, X, Y, sp, sp * 0.8); break;                    // smoke
      case 4: {                                                                          // mist: three drifting lobes
        if (!dith(c, col, a * 0.7)) break;
        for (let k = 0; k < 3; k++) {
          const ox = noise1(p.seed + k * 31, p.age * 0.9 + k) * sp * 0.7, oy = noise1(p.seed + k * 57, p.age * 0.8) * sp * 0.35;
          disc(c, X + ox, Y + oy, sp * (0.7 + 0.15 * k), sp * 0.45 * D.squash);
        }
        break;
      }
      case 5: {                                                                          // flame ribbon
        const b = p.buf, n = p.nb;
        if (n < 2) { c.fillRect(X, Y, 1, 1); break; }
        let lx = X, ly = Y;
        for (let j = 1; j < n; j++) {
          const f = j / (n - 1), wav = Math.sin(p.age * 9 + j * 0.9 + p.v * 6) * sp * 0.35 * f * motionScale();
          const qx = Math.round(PX(b[j * 3]) + wav), qy = Math.round(PY(b[j * 3 + 1], b[j * 3 + 2]));
          c.fillStyle = p.ramp[Math.min(15, ci + ((f * 8) | 0))];
          line(c, lx, ly, qx, qy, Math.max(1, Math.round(sp * (1 - f))));
          lx = qx; ly = qy;
        }
        c.fillStyle = D.core; c.fillRect(X, Y, 1, 1);
        break;
      }
      case 6: crescent(c, X, Y, sp, sp * D.squash, wpx, p.rot, p.rot + D.span * (0.75 + 0.5 * p.v)); break;   // energy arc
      case 7: {                                                                          // geometric polygon
        if (D.fill) {
          const n = D.sides;
          let px0 = X + Math.cos(p.rot) * sp, py0 = Y + Math.sin(p.rot) * sp * D.squash;
          for (let k = 1; k <= n; k++) { const an = p.rot + (k / n) * TAU, qx = X + Math.cos(an) * sp, qy = Y + Math.sin(an) * sp * D.squash; tri(c, X, Y, px0, py0, qx, qy); px0 = qx; py0 = qy; }
          if (sp >= 3) { c.fillStyle = D.edge; poly(c, X, Y, sp, sp * D.squash, n, p.rot, 1); }
        } else poly(c, X, Y, sp, sp * D.squash, D.sides, p.rot, wpx);
        break;
      }
      case 8: {                                                                          // fractured ring
        const n = D.gaps;
        for (let k = 0; k < n; k++) {
          const h1 = hash01(p.seed + k * 13), h2 = hash01(p.seed + k * 29);
          const a0 = p.rot + (k / n) * TAU + (h1 - 0.5) * 0.4, span = (TAU / n) * (0.45 + 0.35 * h2);
          const rr = sp * (1 + (h1 - 0.5) * 0.18 + t * 0.15 * h2);
          c.fillStyle = h2 > 0.7 ? D.core : col;
          ring(c, X, Y, rr, rr * D.squash, wpx, a0, a0 + span);
        }
        break;
      }
      case 9: {                                                                          // expanding shockwave
        const w = Math.max(1, Math.round(wpx * (1 - t * 0.7)));
        if (D.fill) { if (dith(c, col, a * 0.35 * (1 - t))) disc(c, X, Y, sp, sp * D.squash); c.globalAlpha = a; c.fillStyle = col; }
        ring(c, X, Y, sp, sp * D.squash, w);
        if (w >= 3) { c.fillStyle = D.core; ring(c, X, Y, sp - 1, (sp - 1) * D.squash, 1); }
        break;
      }
      case 10: {                                                                         // motion smear
        const svx = p.vx * S, svy = (p.vy - p.vz * core.HZ) * S, l = Math.hypot(svx, svy);
        const ca = l > 0.01 ? svx / l : Math.cos(p.rot), sa = l > 0.01 ? svy / l : Math.sin(p.rot);
        const len = r1(D.len, p.v) * p.d * S + l * D.stretch;
        if (dith(c, col, a)) line(c, X, Y, X - ca * len, Y - sa * len, Math.max(1, Math.round(sp)));
        break;
      }
      case 12: {                                                                         // distorted silhouette
        const s = sils[p.sil];
        if (!s || !s.x) break;
        const amp = D.amp * p.d * S * (1 - t) * motionScale(), mir = D.mirror;
        const bx = Math.round(PX(s.ox / core.PPF)), by = Math.round(PY(s.oy / core.PPF, 0));
        c.globalAlpha = a;
        for (let sy = 0; sy < 96; sy += 2) {
          const off = Math.round(Math.sin(sy * 0.35 + p.age * 18 + p.v * 9) * amp);
          if (mir) { c.save(); c.translate(bx + 64 + off + Math.round(D.orbitR * p.d * S), 0); c.scale(-1, 1); c.drawImage(s.x.canvas, 0, sy, 64, 2, 0, by + sy, 64, 2); c.restore(); }
          else c.drawImage(s.x.canvas, 0, sy, 64, 2, bx + off, by + sy, 64, 2);
        }
        break;
      }
      case 13: {                                                                         // orbiting symbol
        const an = p.rot + p.age * D.orbit * motionScale(), R = D.orbitR * p.d;
        const ox = Math.cos(an) * R, oy = Math.sin(an) * R * 0.6;
        const qx = Math.round(PX(wx + ox)) , qy = Math.round(PY(wy + oy, p.z + Math.sin(an * 0.5 + p.v * 6) * 0.2 * p.d));
        symbol(c, D.symbol, qx, qy, Math.max(1, Math.round(sp)), D.core);
        break;
      }
      case 14: {                                                                         // floor crack (grows, then fades)
        const g = Math.min(1, t / 0.12), b = p.buf;
        for (let k = 0; k < p.nb; k += 4) {
          const f = (k / p.nb);
          if (f > g) break;
          const x0 = Math.round(PX(wx + b[k])), y0 = Math.round(PY(wy + b[k + 1], 0)), x1 = Math.round(PX(wx + b[k + 2])), y1 = Math.round(PY(wy + b[k + 3], 0));
          c.fillStyle = D.dark; line(c, x0, y0, x1, y1, wpx);
          c.fillStyle = col; line(c, x0, y0 - 1, x1, y1 - 1, 1);
        }
        break;
      }
      case 15: {                                                                         // debris chunk
        const ca = Math.cos(p.rot), sa = Math.sin(p.rot), w = sp, h = sp * (0.55 + 0.4 * p.v);
        c.fillStyle = D.dark;
        tri(c, X - ca * w + sa * h, Y - sa * w - ca * h, X + ca * w + sa * h, Y + sa * w - ca * h, X + ca * w - sa * h, Y + sa * w + ca * h);
        tri(c, X - ca * w + sa * h, Y - sa * w - ca * h, X + ca * w - sa * h, Y + sa * w + ca * h, X - ca * w - sa * h, Y - sa * w + ca * h);
        c.fillStyle = col; line(c, X - ca * w + sa * h, Y - sa * w - ca * h, X + ca * w + sa * h, Y + sa * w - ca * h, 1);
        break;
      }
      case 16: {                                                                         // lightning branch
        let ex, ey;
        if (p.hasT) { ex = PX(p.tx); ey = PY(p.ty, p.tz); }
        else { const L = r1(D.len, p.v) * p.d * S; ex = X + Math.cos(p.rot) * L; ey = Y + Math.sin(p.rot) * L * 0.8; }
        const tick = (p.age * 30) | 0, segs = 5, dx = ex - X, dy = ey - Y, l = Math.hypot(dx, dy) || 1, jx = -dy / l, jy = dx / l;
        let px0 = X, py0 = Y, mx = X, my = Y;
        for (let k = 1; k <= segs; k++) {
          const f = k / segs, j = k === segs ? 0 : (hash01(p.seed + tick * 7 + k) - 0.5) * l * 0.28;
          const qx = X + dx * f + jx * j, qy = Y + dy * f + jy * j;
          c.fillStyle = col; line(c, px0, py0, qx, qy, wpx);
          if (k === 2) { mx = qx; my = qy; }
          px0 = qx; py0 = qy;
        }
        if (D.branches > 0 && hash01(p.seed + tick) > 0.4) { const ba = Math.atan2(dy, dx) + (hash01(p.seed + tick * 3) - 0.5) * 1.6, bl = l * 0.35; line(c, mx, my, mx + Math.cos(ba) * bl, my + Math.sin(ba) * bl, 1); }
        c.fillStyle = D.core; line(c, X, Y, (X + mx) / 2, (Y + my) / 2, 1);
        break;
      }
      case 18: {                                                                         // energy beam
        if (!p.hasT) break;
        const ex = Math.round(PX(p.tx)), ey = Math.round(PY(p.ty, p.tz)), w = Math.max(1, Math.round(sp));
        if (w > 1 && dith(c, col, a * 0.6)) line(c, X, Y, ex, ey, w + 2);
        c.globalAlpha = a; c.fillStyle = col; line(c, X, Y, ex, ey, Math.max(1, w - 1));
        c.fillStyle = D.core; line(c, X, Y, ex, ey, 1);
        break;
      }
      case 19: {                                                                         // animated gradient
        const n = 5, off = (p.age * 2.5 * motionScale()) % 1;
        if (D.screen) {                                                                  // full screen, vertical bands
          const bh = Math.ceil(PJ.H / n);
          for (let k = 0; k < n; k++) { const f = (k + off) / n; if (dith(c, p.ramp[Math.min(15, (f * 15) | 0)], a * (1 - f) * 0.8)) c.fillRect(0, Math.round(PJ.H - (k + 1) * bh), PJ.W, bh); }
        } else {
          for (let k = 0; k < n; k++) { const f = (k + off) / n; if (dith(c, p.ramp[Math.min(15, (f * 15) | 0)], a * (0.35 + 0.65 * f))) disc(c, X, Y, sp * (1 - f * 0.8), sp * (1 - f * 0.8) * D.squash); }
        }
        break;
      }
      case 20: {                                                                         // lens-like flash
        const R = Math.max(2, Math.round(sp * (core.Q.reducedFlash ? 0.6 : 1)));
        c.fillRect(X - R * 2, Y, R * 4 + 1, 1); c.fillRect(X, Y - R, 1, R * 2 + 1);
        c.fillStyle = D.core; star4(c, X, Y, Math.max(1, R >> 1));
        c.fillStyle = col; ring(c, X, Y, R * 0.7, R * 0.7, 1);
        const cx = PJ.W / 2 - X, cy = PJ.H / 2 - Y;
        c.globalAlpha = a * 0.5;
        for (let k = 1; k <= 3; k++) { const f = k * 0.45; disc(c, X + cx * f, Y + cy * f, Math.max(1, R * (0.25 + 0.1 * k)), Math.max(1, R * (0.25 + 0.1 * k))); }
        break;
      }
      case 21: {                                                                         // tapered spark along its velocity
        const v = Math.hypot(p.vx, p.vy) || 1, len = Math.max(2, sp * 3 + v * (D.stretch || 0) * S);
        p2.taper(c, X, Y, X - (p.vx / v) * len, Y - (p.vy / v) * len * D.squash, Math.max(1, Math.round(sp)), 1, [D.core, col]);
        break;
      }
      case 22: p2.curvedFrag(c, X, Y, Math.max(2, sp * 2), p.rot, D.span || 1.1, wpx, D.squash); break;          // curved fragment
      case 23: p2.wisp(c, X, Y, Math.max(3, Math.round(sp * 3)), Math.max(2, Math.round(sp)), p.age, p.seed | 0, [darken(col, 0.4), col, D.core]); break;
      case 24: p2.digital(c, X, Y, Math.max(2, Math.round(sp * 2)), Math.max(1, Math.round(sp * 0.6)), p.age, p.seed | 0, [col, D.core, darken(col, 0.3)], 1); break;
      case 25: p2.waveform(c, X - sp * 2, Y, Math.max(4, Math.round(sp * 4)), Math.max(1, sp * 0.8), 1.5, p.age * 16 + (p.seed & 63), 0, wpx); break;
      default: c.fillRect(X, Y, 1, 1);
    }
  }
  const r1 = (rng2, v) => rng2[0] + (rng2[1] - rng2[0]) * v;
  function symbol(c, kind, X, Y, s, core2) {
    switch (kind) {
      case 'star': star4(c, X, Y, s); break;
      case 'tri': tri(c, X, Y - s, X - s, Y + s * 0.7, X + s, Y + s * 0.7); break;
      case 'crown': c.fillRect(X - s, Y, s * 2 + 1, 1); c.fillRect(X - s, Y - s, 1, s); c.fillRect(X, Y - s, 1, s); c.fillRect(X + s, Y - s, 1, s); break;
      case 'eye': c.fillRect(X - s, Y, s - 1, 1); c.fillRect(X + 2, Y, s - 1, 1); c.fillStyle = core2; c.fillRect(X, Y, 1, 1); break;     // (kept as a name: an abstract split mark, no eye)
      case 'frame': c.fillRect(X - s, Y - s, s * 2 + 1, 1); c.fillRect(X - s, Y + s, s * 2 + 1, 1); c.fillRect(X - s, Y - s, 1, s * 2 + 1); c.fillRect(X + s, Y - s, 1, s * 2 + 1); break;
      default: diamond(c, X, Y, s, s);
    }
  }

  return {
    burst, emitter, emitAt, update, draw, kill, spawnOne,
    get count() { return pool.n; }, get load() { return load; }, get dropped() { return dropped; }, get spawned() { return spawned; }, get flashes() { return flashes; },
    get drawn() { return drawn; }, ownerCount: (o) => owners.get(o) || 0, pool, emitters, master,
    // the projection and the ball keep-out, shared with pathtrail.js / aura3.js / mist.js
    setupProj, PX, PY, S: () => PJ.S, W: () => PJ.W, H: () => PJ.H, clipBalls, symbol,
    // live state, for determinism checks (positions rounded to 1e-4 ft)
    snapshot() { const out = []; for (let i = 0; i < pool.n; i++) { const p = pool.items[i]; out.push([p.D.name, +p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4), +p.size.toFixed(4), +p.life.toFixed(4)]); } return out; },
    clear(owner) {
      for (let i = pool.n - 1; i >= 0; i--) if (!owner || pool.items[i].owner === owner || pool.items[i].anchor === owner) kill(i);
      for (let i = 0; i < emitters.n; i++) if (!owner || emitters.items[i].attach === owner || emitters.items[i].opts.owner === owner) emitters.items[i].alive = false;
    },
  };
}
