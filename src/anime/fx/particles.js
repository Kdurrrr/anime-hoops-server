// fx/particles.js - data-driven, pooled, world-space particles (feet, height z), drawn as crisp pixel shapes with
// the game's oblique projection (screen = x*PPF, (y - z*HZ)*PPF).
//
//   definePreset(name, spec)                        once, at import (Style modules define their own presets)
//   fx.burst(name, x, y, z, opts) -> count          a one-shot spray
//   fx.emitter(name, attach, rate, opts) -> handle  continuous emission from an athlete / ball / point / fn
//                                                   handle: { rate, stop(), alive }
// Spec (every [lo, hi] is a per-particle random range; curves are names from curves.js, keyframes or fns):
//   shape   'px' 'spark' 'streak' 'ember' 'smoke' 'star4' 'star5' 'shard' 'hex' 'card' 'coin' 'chip' 'die' 'glyph7'
//           'bolt' 'arc' 'dot' 'diamond' 'ring' 'note' 'sigil'
//   count [6,10]  life [0.3,0.6] (s)  size [1,2] (px)  sizeCurve  alpha (curve)  alphaMax 1
//   colors ['#fff', '#22e978', '#087a47'] (a life ramp)  colorMode 'life' | 'random' (one colour each, for confetti)
//   spawn { kind: 'point'|'disc'|'ring'|'box'|'line'|'body', r: 0 (ft), w, h, z: [0, 0] (ft) }
//   dir 'random' | 'radial' (away from the spawn centre) | 'dir' (opts.dir +- spread/2) | 'up'
//   speed [lo, hi] (ft/s, along the floor)  up [lo, hi] (ft/s, vz)  spread (rad)  inherit 0 (x the anchor's velocity)
//   accel [ax, ay, az]  gravity (ft/s^2, pulls z down)  drag (1/s)  turb (ft/s^2)  turbFreq (Hz)
//   rot [lo, hi]  spin [lo, hi] (rad/s)  flip [lo, hi] (rad/s: cards, coins, dice turning over)
//   orbit 0 (rad/s around the anchor; needs follow)  follow false (positions ride with the anchor)
//   blend 'normal' | 'add'   layer 'air' | 'ground' | 'body' (depth-sorted around its anchor athlete)
//   floor 'die' | 'stop' | 'bounce' | 'none'   trail 0 (px of tail along the velocity)   stretch 0.025 (spark/streak s)
//   flicker 0..1 (chance per frame to dim)   core '#fff' (head/centre colour)   outline '#2a1c36' (cards, dice, 7s)
//   back '#...' (card/coin back colour)
// opts (burst/emitter): n, dir, spread, speed (x), up (x), scale (size x), life (x), vx/vy/vz (added velocity),
//   r (spawn radius override), anchor (athlete: 'body' layer + follow), owner (aura budget), rt (real-time clock),
//   layer (override), ramp (rampOf([...]) colours override), z (added height)
import { curve, at } from './curves.js';
import { ramp as mkRamp, lighten, darken, line, disc, ring, tri, star4, starN, poly, diamond, bitmap, BITMAPS, pattern } from './raster.js';
import { Pool } from './pool.js';
import { R, TAU, hash, anchorAt, pt } from './util.js';

const SHAPES = ['px', 'spark', 'streak', 'ember', 'smoke', 'star4', 'star5', 'shard', 'hex', 'card', 'coin', 'chip', 'die', 'glyph7', 'bolt', 'arc', 'dot', 'diamond', 'ring', 'note', 'sigil'];
const S = Object.fromEntries(SHAPES.map((s, i) => [s, i]));
export const PRESETS = new Map();
const rampCache = new Map();
// a colour ramp for opts.ramp (cached: call it at load time or keep the result)
export function rampOf(stops) { const k = String(stops); let r = rampCache.get(k); if (!r) rampCache.set(k, r = mkRamp(stops, 16)); return r; }

const range = (v, d) => (v == null ? d : typeof v === 'number' ? [v, v] : v);
export function definePreset(name, s) {
  const cols = s.colors || ['#ffffff'];
  const P = {
    name, shape: S[s.shape || 'px'] ?? 0, count: range(s.count, [6, 10]), life: range(s.life, [0.3, 0.6]),
    size: range(s.size, [1, 2]), sizeC: curve(s.sizeCurve || 'one'), alphaC: curve(s.alpha || 'fadeOut'), alphaMax: s.alphaMax ?? 1,
    ramp: rampOf(cols), colorMode: s.colorMode || 'life', nCols: cols.length, cols,
    spawn: { kind: 'point', r: 0, w: 0, h: 0, z: [0, 0], ...(s.spawn || {}) }, dir: s.dir || 'random',
    speed: range(s.speed, [0, 0]), up: range(s.up, [0, 0]), spread: s.spread ?? TAU, inherit: s.inherit || 0,
    ax: s.accel?.[0] || 0, ay: s.accel?.[1] || 0, az: s.accel?.[2] || 0, grav: s.gravity || 0, drag: s.drag || 0,
    turb: s.turb || 0, turbF: s.turbFreq ?? 1.5, rot: range(s.rot, [0, TAU]), spin: range(s.spin, [0, 0]), flip: range(s.flip, [0, 0]),
    orbit: s.orbit || 0, follow: !!s.follow, add: s.blend === 'add', layer: s.layer || 'air', floor: s.floor || 'die',
    trail: s.trail || 0, stretch: s.stretch ?? 0.025, flicker: s.flicker || 0,
    core: s.core || lighten(cols[0], 0.6), outline: s.outline || '#2a1c36', back: s.back || darken(cols[0], 0.45),
  };
  P.spawn.z = range(P.spawn.z, [0, 0]);
  PRESETS.set(name, P);
  return P;
}

const JOINTS = ['hipC', 'chest', 'head', 'shC'], SIDED = ['hand', 'elbow', 'sh', 'knee', 'hip'];
function bodyPoint(a, out) {
  const J = a.J, k = Math.random();
  let j;
  if (k < 0.45) j = J[JOINTS[(Math.random() * JOINTS.length) | 0]];
  else { const s = J[SIDED[(Math.random() * SIDED.length) | 0]]; j = s && s[Math.random() < 0.5 ? -1 : 1]; }
  if (!j) j = J.chest || a.pos;
  out.x = j.x; out.y = j.y; out.z = (j.z || 0) + (j === J.head ? 0.5 : 0);
}

export function createParticles(core) {
  const pool = new Pool(() => ({ P: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1, rot: 0, spin: 0, flip: 0, flipV: 0, seed: 0, ramp: null, ci: 0, rt: false, owner: null, anchor: null, layer: 0 }), 1500);
  const emitters = new Pool(() => ({ P: null, attach: null, joint: null, rate: 0, acc: 0, alive: false, opts: null, handle: null }), 96);
  const owners = new Map();                      // owner -> live count (aura budgets)
  const tmp = pt();
  const LAYER = { air: 0, ground: 1, body: 2 };
  let dropped = 0;

  function spawnOne(P, x, y, z, o) {
    const B = core.Q.budget;
    if (pool.n >= B.particles) { dropped++; return false; }
    if (o && o.owner) { const c = owners.get(o.owner) || 0; if (c >= B.auraParticles) return false; owners.set(o.owner, c + 1); }
    const p = pool.get();
    if (!p) return false;
    p.P = P; p.owner = (o && o.owner) || null; p.rt = !!(o && o.rt);
    p.anchor = (o && o.anchor) || null;
    p.layer = LAYER[(o && o.layer) || P.layer] ?? 0;
    p.ramp = (o && o.ramp) || P.ramp; p.ci = (Math.random() * (P.colorMode === 'random' ? P.nCols : 1)) | 0;
    if (P.colorMode === 'random') p.ci = Math.round((p.ci / Math.max(1, P.nCols - 1)) * 15);
    // spawn position
    const sp = P.spawn, r = (o && o.r != null ? o.r : sp.r);
    let ox = 0, oy = 0, oz = R(sp.z) + ((o && o.z) || 0), ang = Math.random() * TAU;
    switch (sp.kind) {
      case 'disc': { const d = Math.sqrt(Math.random()) * r; ox = Math.cos(ang) * d; oy = Math.sin(ang) * d; break; }
      case 'ring': ox = Math.cos(ang) * r; oy = Math.sin(ang) * r; break;
      case 'box': ox = (Math.random() - 0.5) * (sp.w || r * 2); oy = (Math.random() - 0.5) * (sp.h || r * 2); break;
      case 'line': { const d = (o && o.dir) || 0, l = Math.random() * (sp.len || r); ox = Math.cos(d) * l; oy = Math.sin(d) * l; break; }
      case 'body': if (p.anchor && p.anchor.J) { bodyPoint(p.anchor, tmp); ox = tmp.x - x; oy = tmp.y - y; oz += tmp.z - z; } break;
      default: break;
    }
    const followed = P.follow && p.anchor && p.anchor.pos;
    p.x = followed ? x - p.anchor.pos.x + ox : x + ox; p.y = followed ? y - p.anchor.pos.y + oy : y + oy; p.z = z + oz;
    // velocity
    let a;
    if (P.dir === 'radial') a = (ox || oy) ? Math.atan2(oy, ox) : ang;
    else if (P.dir === 'dir') a = ((o && o.dir) || 0) + (Math.random() - 0.5) * ((o && o.spread != null) ? o.spread : P.spread);
    else a = Math.random() * TAU;
    const spd = P.dir === 'up' ? 0 : R(P.speed) * ((o && o.speed) || 1);
    p.vx = Math.cos(a) * spd + ((o && o.vx) || 0);
    p.vy = Math.sin(a) * spd + ((o && o.vy) || 0);
    p.vz = R(P.up) * ((o && o.up) || 1) + ((o && o.vz) || 0);
    p.age = 0; p.life = Math.max(0.016, R(P.life) * ((o && o.life) || 1));
    p.size = R(P.size) * ((o && o.scale) || 1);
    p.rot = P.shape === S.spark || P.shape === S.streak ? a : R(P.rot); p.spin = R(P.spin) * (Math.random() < 0.5 ? -1 : 1);
    p.flip = Math.random() * TAU; p.flipV = R(P.flip) * (Math.random() < 0.5 ? -1 : 1);
    p.seed = (Math.random() * 1e6) | 0;
    return true;
  }

  function burst(name, x, y, z = 0, o = null) {
    const P = typeof name === 'string' ? PRESETS.get(name) : name;
    if (!P) { console.warn(`fx: no particle preset '${name}'`); return 0; }
    const n = o && o.n != null ? o.n : Math.round(R(P.count));
    let k = 0;
    for (let i = 0; i < n; i++) if (spawnOne(P, x, y, z, o)) k++;
    return k;
  }

  // emitters: rate per second (sim time unless opts.rt); attach is an anchor (util.anchorAt), opts.joint picks a joint
  function emitter(name, attach, rate, opts = {}) {
    const P = typeof name === 'string' ? PRESETS.get(name) : name;
    const e = emitters.get();
    if (!P || !e) return { rate: 0, stop() {}, alive: false };
    e.P = P; e.attach = attach; e.joint = opts.joint || 'feet'; e.rate = rate; e.acc = 0; e.alive = true; e.opts = opts;
    if (opts.anchor === undefined && attach && attach.J) opts.anchor = attach;
    const h = e.handle || (e.handle = { e: null, get rate() { return this.e ? this.e.rate : 0; }, set rate(v) { if (this.e) this.e.rate = v; }, stop() { if (this.e) this.e.alive = false; this.e = null; }, get alive() { return !!this.e; } });
    h.e = e;
    return h;
  }

  function update(dtR, dtS) {
    // emitters
    for (let i = emitters.n - 1; i >= 0; i--) {
      const e = emitters.items[i];
      if (!e.alive) { if (e.handle) e.handle.e = null; emitters.kill(i); continue; }
      const d = e.opts.rt ? dtR : dtS;
      e.acc += e.rate * d;
      if (e.acc < 1) continue;
      if (!anchorAt(e.attach, e.joint, tmp)) { e.alive = false; continue; }
      while (e.acc >= 1) {
        e.acc -= 1;
        const o = e.opts;
        if (e.P.inherit) { o.vx = tmp.vx * e.P.inherit; o.vy = tmp.vy * e.P.inherit; }
        spawnOne(e.P, tmp.x, tmp.y, tmp.z, o);
      }
    }
    // particles
    for (let i = pool.n - 1; i >= 0; i--) {
      const p = pool.items[i], P = p.P, d = p.rt ? dtR : dtS;
      if (d === 0) continue;
      p.age += d;
      if (p.age >= p.life || (p.anchor && P.follow && !p.anchor.pos)) { kill(i); continue; }
      let ax = P.ax, ay = P.ay;
      const az = P.az - P.grav;
      if (P.turb) { const ph = p.seed * 0.001 + p.age * P.turbF * TAU; ax += P.turb * Math.sin(ph + p.y * 0.9); ay += P.turb * Math.cos(ph * 1.13 + p.x * 0.9); }
      p.vx += ax * d; p.vy += ay * d; p.vz += az * d;
      if (P.drag) { const k = Math.exp(-P.drag * d); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d;
      if (P.orbit) { const w = P.orbit * d * (p.spin < 0 ? -1 : 1), c = Math.cos(w), s = Math.sin(w), x = p.x; p.x = x * c - p.y * s; p.y = x * s + p.y * c; }
      if (p.z < 0) {
        if (P.floor === 'die') { kill(i); continue; }
        if (P.floor === 'stop') { p.z = 0; p.vz = 0; p.vx *= 0.6; p.vy *= 0.6; p.spin *= 0.5; p.flipV *= 0.5; }
        else if (P.floor === 'bounce') { p.z = -p.z * 0.3; p.vz = -p.vz * 0.35; p.vx *= 0.7; p.vy *= 0.7; }
      }
      p.rot += p.spin * d; p.flip += p.flipV * d;
    }
  }
  function kill(i) {
    const p = pool.items[i];
    if (p.owner) { const c = owners.get(p.owner) || 1; if (c <= 1) owners.delete(p.owner); else owners.set(p.owner, c - 1); }
    p.anchor = null; p.owner = null;
    pool.kill(i);
  }

  // ---------------------------------------------------------------- drawing (ctx in camera transform)
  const PPF = core.PPF, HZ = core.HZ;
  let lastA = -1, lastF = null;
  const setA = (c, a) => { if (a !== lastA) { c.globalAlpha = a; lastA = a; } };
  const setF = (c, f) => { if (f !== lastF) { c.fillStyle = f; lastF = f; } };
  // layer: 'air' | 'ground' | 'body'; for 'body', rigs (athletes in the group) and front (true = in front of them)
  function draw(c, layer, rigs = null, front = false) {
    const L = LAYER[layer];
    for (let pass = 0; pass < 2; pass++) {
      let any = false;
      lastA = -1; lastF = null;
      for (let i = 0; i < pool.n; i++) {
        const p = pool.items[i], P = p.P;
        if (p.layer !== L || P.add !== (pass === 1)) continue;
        let wx = p.x, wy = p.y;
        if (P.follow && p.anchor && p.anchor.pos) { wx += p.anchor.pos.x; wy += p.anchor.pos.y; }
        if (L === 2) {
          const an = p.anchor;
          if (!an || !rigs || rigs.indexOf(an) < 0) continue;
          if ((wy > an.pos.y) !== front) continue;
        }
        if (!any) { any = true; c.globalCompositeOperation = pass ? 'lighter' : 'source-over'; }
        drawOne(c, p, P, wx, wy);
      }
      if (any) { c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    }
  }
  // body-layer particles of athletes that are not drawn this frame (not posed) still need a home: drawn in 'air'
  function drawOne(c, p, P, wx, wy) {
    const t = p.age / p.life;
    let a = at(P.alphaC, t) * P.alphaMax;
    if (P.flicker && Math.random() < P.flicker) a *= 0.35;
    a = Math.round(a * 8) / 8;
    if (a <= 0) return;
    const X = Math.round(wx * PPF), Y = Math.round((wy - p.z * HZ) * PPF);
    const s = p.size * at(P.sizeC, t);
    const col = P.colorMode === 'random' ? p.ramp[p.ci] : p.ramp[(t * 15.99) | 0];
    setA(c, a); setF(c, col);
    if (P.trail) {
      const svx = p.vx * PPF, svy = (p.vy - p.vz * HZ) * PPF, l = Math.hypot(svx, svy);
      if (l > 1) { setF(c, p.ramp[Math.min(15, ((t * 15.99) | 0) + 4)]); line(c, X, Y, X - (svx / l) * P.trail * (0.5 + s * 0.3), Y - (svy / l) * P.trail * (0.5 + s * 0.3)); setF(c, col); }
    }
    switch (P.shape) {
      case 0: { const k = Math.max(1, Math.round(s)); c.fillRect(X - ((k - 1) >> 1), Y - ((k - 1) >> 1), k, k); break; }       // px
      case 1: case 2: {                                                                                                          // spark, streak
        const svx = p.vx * PPF, svy = (p.vy - p.vz * HZ) * PPF, l = Math.hypot(svx, svy) || 1;
        const len = Math.min(P.shape === 2 ? 26 : 12, Math.max(1, l * P.stretch * (s || 1)));
        const tx = X - (svx / l) * len, ty = Y - (svy / l) * len;
        if (P.shape === 2) { setF(c, p.ramp[Math.min(15, ((t * 15.99) | 0) + 5)]); line(c, X, Y, tx, ty, 1); setF(c, col); line(c, X, Y, (X + tx) / 2, (Y + ty) / 2, s > 1.6 ? 2 : 1); }
        else line(c, X, Y, tx, ty, 1);
        setF(c, P.core); c.fillRect(X, Y, 1, 1);
        break;
      }
      case 3: { c.fillRect(X, Y, 1, 1); if (s > 1.4) { c.fillRect(X - 1, Y, 3, 1); c.fillRect(X, Y - 1, 1, 3); setF(c, P.core); c.fillRect(X, Y, 1, 1); } break; }  // ember
      case 4: { const f = pattern(col, a); if (f) { c.globalAlpha = 1; lastA = 1; setF(c, f); disc(c, X, Y, s, s * 0.8); } break; }    // smoke (dithered)
      case 5: star4(c, X, Y, s); if (s >= 2) { setF(c, P.core); c.fillRect(X, Y, 1, 1); } break;
      case 6: starN(c, X, Y, s, 5, p.rot); setF(c, P.core); c.fillRect(X, Y, 1, 1); break;
      case 7: {                                                                                                                  // shard
        const ca = Math.cos(p.rot), sa = Math.sin(p.rot), L = s * 2.2, w = Math.max(0.8, s * 0.6);
        tri(c, X + ca * L, Y + sa * L * 0.8, X - sa * w, Y + ca * w * 0.8, X + sa * w, Y - ca * w * 0.8);
        break;
      }
      case 8: poly(c, X, Y, s, s * 0.85, 6, p.rot, 1); break;                                                                   // hex
      case 9: drawCard(c, p, P, X, Y, s, col); break;
      case 10: {                                                                                                                 // coin
        const cf = Math.cos(p.flip), rx = Math.max(0.5, s * Math.abs(cf));
        setF(c, cf > 0 ? col : P.back); disc(c, X, Y, rx, s);
        if (rx > 1.5) { setF(c, P.back); ring(c, X, Y, rx, s, 1); setF(c, P.core); c.fillRect(X - Math.round(rx * 0.4), Y - Math.round(s * 0.4), 1, 1); }
        break;
      }
      case 11: {                                                                                                                 // chip
        disc(c, X, Y, s, s * 0.85);
        if (s >= 2.5) { setF(c, '#ffffff'); for (let k = 0; k < 4; k++) { const an = p.rot + k * 1.5708; c.fillRect(Math.round(X + Math.cos(an) * s * 0.8), Math.round(Y + Math.sin(an) * s * 0.7), 1, 1); } setF(c, P.back); c.fillRect(X, Y, 1, 1); }
        break;
      }
      case 12: drawDie(c, p, P, X, Y, s); break;
      case 13: {                                                                                                                 // glyph '7'
        const k = Math.max(1, Math.round(s / 2.5)), bx = X - Math.round(1.5 * k), by = Y - Math.round(2.5 * k);
        setF(c, P.outline); bitmap(c, BITMAPS.seven, bx - 1, by, k); bitmap(c, BITMAPS.seven, bx + 1, by, k); bitmap(c, BITMAPS.seven, bx, by - 1, k); bitmap(c, BITMAPS.seven, bx, by + 1, k);
        setF(c, col); bitmap(c, BITMAPS.seven, bx, by, k);
        break;
      }
      case 14: {                                                                                                                 // bolt fragment (re-jitters every 25 ms)
        const L = s * 2.5, ca = Math.cos(p.rot), sa = Math.sin(p.rot), tick = (p.age * 40) | 0;
        let px0 = X, py0 = Y;
        for (let k = 1; k <= 3; k++) {
          const j = (hash(p.seed + tick * 7 + k) - 0.5) * s * 1.4, f = (L * k) / 3;
          const nx = X + ca * f - sa * j, ny = Y + sa * f + ca * j;
          line(c, px0, py0, nx, ny, 1); px0 = nx; py0 = ny;
        }
        setF(c, P.core); c.fillRect(X, Y, 1, 1);
        break;
      }
      case 15: ring(c, X, Y, s, s * 0.7, 1, p.rot, p.rot + 1.2); break;                                                         // arc fragment
      case 16: c.fillRect(X, Y, 1, 1); if (s >= 2) { setF(c, P.core); c.fillRect(X, Y, 1, 1); c.fillRect(X - 1, Y, 1, 1); c.fillRect(X + 1, Y, 1, 1); } break;  // dot
      case 17: diamond(c, X, Y, s * 0.7, s); break;
      case 18: ring(c, X, Y, s, s * 0.6, 1); break;
      case 19: { const k = Math.max(1, Math.round(s / 2.5)); bitmap(c, BITMAPS.note, X - k, Y - 2 * k, k); break; }             // note
      case 20: { const r = Math.max(1, Math.round(s)); c.fillRect(X - r, Y, r * 2 + 1, 1); c.fillRect(X, Y - r, 1, r * 2 + 1); c.fillRect(X - 1, Y - 1, 3, 3); setF(c, P.core); c.fillRect(X, Y, 1, 1); break; }  // sigil dot
      default: c.fillRect(X, Y, 1, 1);
    }
  }
  // a playing card: a rotated rectangle that turns over (width = |cos flip|), gold outline, light face or dark back
  const cx4 = new Float32Array(4), cy4 = new Float32Array(4);
  function quad(c, X, Y, hw, hh, rot) {
    const ca = Math.cos(rot), sa = Math.sin(rot);
    cx4[0] = X - ca * hw + sa * hh; cy4[0] = Y - sa * hw - ca * hh;
    cx4[1] = X + ca * hw + sa * hh; cy4[1] = Y + sa * hw - ca * hh;
    cx4[2] = X + ca * hw - sa * hh; cy4[2] = Y + sa * hw + ca * hh;
    cx4[3] = X - ca * hw - sa * hh; cy4[3] = Y - sa * hw + ca * hh;
  }
  function quadFill(c) { tri(c, cx4[0], cy4[0], cx4[1], cy4[1], cx4[2], cy4[2]); tri(c, cx4[0], cy4[0], cx4[2], cy4[2], cx4[3], cy4[3]); }
  function quadLine(c) { for (let k = 0; k < 4; k++) line(c, cx4[k], cy4[k], cx4[(k + 1) & 3], cy4[(k + 1) & 3], 1); }
  function drawCard(c, p, P, X, Y, s, col) {
    const cf = Math.cos(p.flip), hw = Math.max(0.5, s * 0.7 * Math.abs(cf)), hh = s;
    if (s < 2.2) { c.fillRect(X - Math.round(hw), Y - Math.round(hh), Math.max(1, Math.round(hw * 2)), Math.round(hh * 2)); return; }
    quad(c, X, Y, hw, hh, p.rot);
    c.fillStyle = cf > 0 ? P.core : P.back; quadFill(c);
    c.fillStyle = col; quadLine(c);
    if (cf > 0.35 && s >= 3) { c.fillStyle = P.outline; diamond(c, X, Y, 1, 1); }
    lastF = null;
  }
  // a die: a tumbling square (squashed while it turns), face pips from its turn count
  const PIPS = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
  function drawDie(c, p, P, X, Y, s) {
    const cf = Math.cos(p.flip), hw = Math.max(0.6, s * Math.max(0.35, Math.abs(cf))), hh = s;
    quad(c, X, Y, hw, hh, p.rot);
    c.fillStyle = P.outline; for (let k = 0; k < 4; k++) line(c, cx4[k], cy4[k], cx4[(k + 1) & 3], cy4[(k + 1) & 3], 2);
    c.fillStyle = P.core; quadFill(c);
    if (s >= 2.5 && Math.abs(cf) > 0.5) {
      const face = PIPS[(((Math.floor(p.flip / Math.PI) % 6) + 6) % 6)], ca = Math.cos(p.rot), sa = Math.sin(p.rot), k = s * 0.5;
      c.fillStyle = P.outline;
      for (const [u, v] of face) c.fillRect(Math.round(X + ca * u * k * (hw / hh) - sa * v * k), Math.round(Y + sa * u * k * (hw / hh) + ca * v * k), 1, 1);
    }
    lastF = null;
  }

  return {
    burst, emitter, update, draw, kill,
    get count() { return pool.n; }, get dropped() { return dropped; },
    ownerCount: (o) => owners.get(o) || 0,
    clear(owner) { for (let i = pool.n - 1; i >= 0; i--) if (!owner || pool.items[i].owner === owner || pool.items[i].anchor === owner) kill(i); for (let i = 0; i < emitters.n; i++) if (!owner || emitters.items[i].attach === owner) emitters.items[i].alive = false; },
    // body-layer particles whose anchor was not drawn this frame (off screen, not posed): forget them quietly
    pool,
  };
}
