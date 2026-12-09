// live/vfx.js - the live cinematics' effect kit. Every effect is STATELESS: a pure function of its local time `lt`
// (seconds since it started) and a seed, so a cinematic can be paused, sought, replayed and joined late and always
// shows the same picture. Drawn with whole-pixel fills only (the game's pixel style: no gradients, no blur, no
// anti-aliased paths); glow goes into the page's additive light buffer as flat low-alpha shapes.
//
//   const g = createVfx(anime)      g.begin(ctx, lctx, cam, pass, T, q)   then the calls below (camera transform set)
//   pass 'back' = behind the hero, 'front' = in front; an effect with split: true draws only its half in each pass.
// World units are feet (x, y on the floor, z up); sizes named *px are screen pixels.
import { line, disc, ring as rring, tri, diamond, poly, star4, pattern } from '../fx/raster.js';
import { prng, seedOf } from '../fx/prng.js';
import { dOf } from '../fx/dscale.js';
import { TIERS, tierOf, materialOf, variantFor } from '../fx/dunk/variants.js';
import { makeCrater, drawCrater } from '../fx/dunk/crater.js';
import { PPF as PPF0, HZ as HZ0 } from '../../config.js';
import { TAU, clamp, sat, lerp, qa, ease, hsh, pick, rampAt } from './kit.js';
import * as p2 from '../fx/prim2d.js';

const GSQ = 0.62;                 // floor circles are squashed (the oblique view)

// a thrown thing's height and how far it has really travelled: gravity, up to two bounces, then rest
const FL = [0, 0, 0];
function flight(z0, up, grav, tau, rest) {
  if (!(grav > 0)) { FL[0] = z0 + up * tau; FL[1] = tau; FL[2] = 0; return FL; }
  const t1 = (up + Math.sqrt(Math.max(0, up * up + 2 * grav * z0))) / grav;
  if (tau <= t1) { FL[0] = z0 + up * tau - 0.5 * grav * tau * tau; FL[1] = tau; FL[2] = 0; return FL; }
  if (rest == null) { FL[0] = -1; FL[1] = t1; FL[2] = 9; return FL; }
  const v1 = (grav * t1 - up) * rest, t2 = (2 * v1) / grav, a = tau - t1;
  if (a <= t2) { FL[0] = v1 * a - 0.5 * grav * a * a; FL[1] = t1 + a * 0.5; FL[2] = 1; return FL; }
  const v2 = v1 * rest, t3 = (2 * v2) / grav, b = a - t2;
  if (b <= t3) { FL[0] = v2 * b - 0.5 * grav * b * b; FL[1] = t1 + t2 * 0.5 + b * 0.22; FL[2] = 2; return FL; }
  FL[0] = 0; FL[1] = t1 + t2 * 0.5 + t3 * 0.22; FL[2] = 3; return FL;
}

export function createVfx(anime) {
  const PPF = anime.engine?.PPF || PPF0, HZ = HZ0;
  const g = { c: null, l: null, cam: null, pass: 'front', T: 0, q: 1, flash: 1, PPF, HZ, GSQ, W: 0, H: 0, counts: { parts: 0, calls: 0 }, layers: {} };
  const craters = new Map();
  let c = null, l = null;
  const X = (x) => x * PPF, Y = (y, z) => (y - z * HZ) * PPF;
  const off = (o) => o.tag && g.layers[o.tag] === false;                   // a layer the preview tool switched off

  g.begin = (ctx, lctx, cam, pass, T, q, flash) => {
    c = g.c = ctx; l = g.l = lctx; g.cam = cam; g.pass = pass; g.T = T; g.q = q; g.flash = flash ?? 1; g.W = anime.W; g.H = anime.H;
    c.setTransform(1, 0, 0, 1, -cam.x, -cam.y); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (l) { l.setTransform(1, 0, 0, 1, -cam.x, -cam.y); l.globalAlpha = 1; l.globalCompositeOperation = 'source-over'; }
  };
  g.end = () => { if (c) { c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } if (l) l.globalAlpha = 1; };
  g.X = X; g.Y = Y;

  // ---------------------------------------------------------------- light (the additive buffer): stepped, never smooth
  g.glow = (x, y, z, rpx, col, a = 0.5, sq = 1, steps = 3) => {
    if (!l || a <= 0.01 || rpx < 1) return;
    l.fillStyle = col;
    for (let i = 0; i < steps; i++) { const k = 1 - i / (steps + 0.6); l.globalAlpha = Math.min(1, (a / steps) * (1 + i * 0.35)); disc(l, X(x), Y(y, z), rpx * k, rpx * sq * k); }
    l.globalAlpha = 1;
  };
  // light lying on the floor (an ellipse), e.g. a Style's colour under the hero
  g.floorLight = (x, y, rft, col, a = 0.4) => g.glow(x, y, 0, rft * PPF, col, a * 0.3, GSQ, 3);

  // ---------------------------------------------------------------- request 14: shared primitives (fx/prim2d.js shapes)
  // All stateless, positions in feet (x, y floor, z up), sizes in px, `lt` the effect's local time; alpha in eighths.
  //   g.jointAt(who, name, side = 1)   a body joint's world position { x, y, z } (head, chest, hipC, hand, sh, knee,
  //                                    elbow, foot ...; sided joints take side -1 / 1); falls back to the body's position
  //   g.taper({ x0, y0, z0, x1, y1, z1, w0, w1, col | cols, alpha })                tapered spark / blade
  //   g.curved({ x, y, z, r (ft), a0, span, w, sq, col, alpha })                    a curved energy fragment (an arc)
  //   g.wisp({ x, y, z, h, w (px), lt, seed, cols: [dark, mid, light], alpha })    an irregular smoke wisp
  //   g.digital({ x, y, z, w, h (px), lt, seed, cols: [main, splitA, splitB], split, alpha })   a digital fragment
  //   g.seam({ x0, y0, x1, y1, z, open (0..1), w (px), cols: [lip, wall, void, glint, shadow], lt, seed })
  //                                    a dimensional seam with apparent depth (a void, an inner wall, lit lips)
  //   g.waveform({ x, y, z, len (px), amp (px), cyc, ph, ang, w, col, alpha })      a musical waveform squiggle
  //   g.tendril({ x, y, z (root), tx, ty, tz (tip), w0, w1, bend, tension, extend, lt, amp, freq, segs, seed,
  //              cols: [outline, body, light], rootR, barbs })   an organic appendage: taper, curve, tension and
  //              retraction (extend 0..1), a root and a tip; returns the tip's screen point
  //   g.elastic({ x0, y0, z0, x1, y1, z1, lt, k, damp, sag, rest, w, cols: [edge, body] })   an elastic ribbon that
  //              snaps taut and rings (damped spring in lt)
  // g.parts also takes (request 14): sizeC / alphaC (number arrays: size x and alpha x over the life, evenly spaced
  // keys), attract { x, y, z, k } (pulled toward a point: blend 1 - e^-k t), repel { x, y, k, r } (pushed away
  // inside r ft), anchor { who, joint, side } (the emitter rides a body joint), and the shapes taper / curve / wisp /
  // digi / wave.
  const SZ = (o) => qa(o.alpha ?? 1);
  g.jointAt = (who, name = 'chest', side = 1) => {
    const J = who && who.J, j = J && J[name], q = j && (j.x != null ? j : j[side] || j[-side]);
    if (q && q.x != null) return { x: q.x, y: q.y, z: q.z || 0 };
    const p = who && who.pos;
    if (!p) return null;
    const zz = { head: 5.6, chest: 4.2, sh: 4.6, hipC: 3, hand: 3.4, elbow: 3.8, knee: 1.6, foot: 0, feet: 0 }[name] ?? 3;
    return { x: p.x, y: p.y, z: (who.z || 0) + zz };
  };
  g.taper = (o) => { const a = SZ(o); if (a <= 0 || off(o)) return; c.globalAlpha = a; c.fillStyle = o.col || '#ffffff'; p2.taper(c, X(o.x0), Y(o.y0, o.z0 || 0), X(o.x1), Y(o.y1, o.z1 || 0), o.w0 ?? 2, o.w1 ?? 1, o.cols || null); c.globalAlpha = 1; };
  g.curved = (o) => { const a = SZ(o); if (a <= 0 || off(o)) return; c.globalAlpha = a; c.fillStyle = o.col || '#ffffff'; p2.curvedFrag(c, X(o.x), Y(o.y, o.z || 0), o.r * PPF, o.a0 || 0, o.span ?? 1, o.w ?? 2, o.sq ?? GSQ); c.globalAlpha = 1; };
  g.wisp = (o) => { const a = SZ(o); if (a <= 0 || off(o)) return; c.globalAlpha = a; p2.wisp(c, X(o.x), Y(o.y, o.z || 0), o.h ?? 16, o.w ?? 4, o.lt ?? 0, o.seed | 0, o.cols || ['#202028', '#505060', '#9090a0']); c.globalAlpha = 1; };
  g.digital = (o) => { const a = SZ(o); if (a <= 0 || off(o)) return; c.globalAlpha = a; p2.digital(c, X(o.x), Y(o.y, o.z || 0), o.w ?? 12, o.h ?? 3, o.lt ?? 0, o.seed | 0, o.cols || ['#60f0ff', '#ff3070', '#30ff90'], o.split ?? 1); c.globalAlpha = 1; };
  g.seam = (o) => { if (off(o)) return; c.globalAlpha = SZ(o); p2.seam(c, X(o.x0), Y(o.y0, o.z || 0), X(o.x1), Y(o.y1, o.z || 0), o.open ?? 1, o.w ?? 6, o.cols || ['#ffffff', '#6040a0', '#05030c', '#c0a0ff', '#101018'], o.lt ?? 0, o.seed | 0); c.globalAlpha = 1; };
  g.waveform = (o) => { const a = SZ(o); if (a <= 0 || off(o)) return; c.globalAlpha = a; c.fillStyle = o.col || '#ffffff'; p2.waveform(c, X(o.x), Y(o.y, o.z || 0), o.len ?? 12, o.amp ?? 3, o.cyc ?? 1.5, o.ph ?? 0, o.ang ?? 0, o.w ?? 1); c.globalAlpha = 1; };
  g.tendril = (o) => { if (off(o)) return null; c.globalAlpha = SZ(o); const tip = p2.tendril(c, X(o.x), Y(o.y, o.z || 0), X(o.tx), Y(o.ty, o.tz || 0), { ...o, t: o.lt ?? 0 }); c.globalAlpha = 1; return tip; };
  g.elastic = (o) => { if (off(o)) return; c.globalAlpha = SZ(o); p2.elastic(c, X(o.x0), Y(o.y0, o.z0 || 0), X(o.x1), Y(o.y1, o.z1 || 0), { ...o, t: o.lt ?? 0 }); c.globalAlpha = 1; };
  const curveAt = (k, u) => { if (!k || !k.length) return 1; if (k.length === 1) return k[0]; const f = sat(u) * (k.length - 1), i = Math.min(k.length - 2, Math.floor(f)); return k[i] + (k[i + 1] - k[i]) * (f - i); };

  // ---------------------------------------------------------------- particles
  // o: { x, y, z (number | [lo, hi]), n, seed, lt, life, speed (ft/s along the floor), up (ft/s), grav, drag, dir,
  //      spread (rad; TAU = every way), r (spawn radius ft | [lo, hi]), stagger (s: births spread over this long),
  //      loop (s: every particle is reborn each `loop` seconds: an emitter; until = the last birth), shape, cols (a
  //      life ramp), size (px), len (s of travel drawn as a tail), core (a hot head colour), glow (light colour),
  //      shadow, rest (bounce), turb (ft), spin, alpha, fade (default true), colMode 'random', split, tag }
  // shapes: streak px ember shard chunk chip card die star diamond dot vline hex taper curve wisp digi wave
  const P0 = [0, 0, 0];
  g.parts = (o) => {
    if (off(o)) return 0;
    const lt0 = o.lt; if (!(lt0 >= 0)) return 0;
    const n = Math.max(1, Math.round((o.n || 12) * (o.fixed ? 1 : g.q))), seed = o.seed | 0, shape = o.shape || 'streak';
    const grav = o.grav ?? 0, drag = o.drag ?? 0, spread = o.spread ?? TAU, dir = o.dir ?? 0, ysq = o.ysq ?? 1, cols = o.cols || '#ffffff';
    const loop = o.loop || 0, until = o.until ?? Infinity;
    const AN = o.anchor ? g.jointAt(o.anchor.who, o.anchor.joint, o.anchor.side) : null, bx = AN ? AN.x : o.x, by = AN ? AN.y : o.y, bz = AN ? AN.z : 0;
    const att = o.attract, rep = o.repel;
    let drawn = 0;
    g.counts.calls++;
    for (let i = 0; i < n; i++) {
      let gen = 0, tau = lt0 - hsh(seed, i, 0) * (o.stagger || 0);
      if (loop > 0) { const born = hsh(seed, i, 9) * loop; if (lt0 < born) continue; gen = Math.floor((lt0 - born) / loop); tau = lt0 - born - gen * loop; if (born + gen * loop > until) continue; }
      if (tau < 0) continue;
      const sd = seed + gen * 31, h = (j) => hsh(sd, i, j);
      const life = pick(o.life ?? 0.5, h(1)); if (tau > life) continue;
      const u = tau / life, ang = dir + (h(2) - 0.5) * spread, sp = pick(o.speed ?? 0, h(3)), up = pick(o.up ?? 0, h(4));
      const sr = pick(o.r ?? 0, h(5)), sa = o.radial === false ? h(6) * TAU : ang, z0 = pick(o.z ?? 0, h(7)) + bz;
      const x0 = bx + Math.cos(sa) * sr, y0 = by + Math.sin(sa) * sr * (o.rsq ?? GSQ);
      const ca = Math.cos(ang), sn = Math.sin(ang) * ysq, tb = o.turb || 0, tph = h(8) * TAU;
      const at = (tt, out) => {
        const F = flight(z0, up, grav, tt, o.rest), th = F[1];
        const d = drag > 0 ? (sp * (1 - Math.exp(-drag * th))) / drag : sp * th;
        out[0] = x0 + ca * d + (tb ? Math.sin(tt * 5.1 + tph) * tb : 0); out[1] = y0 + sn * d + (tb ? Math.cos(tt * 4.3 + tph) * tb * 0.5 : 0); out[2] = F[0];
        if (att) { const f = 1 - Math.exp(-(att.k ?? 3) * tt); out[0] += (att.x - out[0]) * f; out[1] += (att.y - out[1]) * f; if (att.z != null) out[2] += (att.z - out[2]) * f; }
        if (rep) { const dx = out[0] - rep.x, dy = out[1] - rep.y, dd = Math.hypot(dx, dy) || 1e-3, push = (rep.k ?? 2) * (1 - Math.exp(-3 * tt)) * Math.max(0, 1 - dd / (rep.r ?? 4)); out[0] += (dx / dd) * push; out[1] += (dy / dd) * push; }
        return F[2];
      };
      const st = at(tau, P0);
      if (st === 9) continue;                                      // hit the floor with no bounce: gone
      const wx = P0[0], wy = P0[1], wz = Math.max(0, P0[2]);
      if (o.split && ((g.pass === 'back') !== (wy < by))) continue;
      const px = X(wx), py = Y(wy, wz), fade = o.fade === false ? 1 : u > 0.7 ? (1 - u) / 0.3 : 1;
      const a = qa((o.alpha ?? 1) * fade * (o.alphaC ? curveAt(o.alphaC, u) : 1)); if (a <= 0) continue;
      const col = o.colMode === 'random' ? rampAt(cols, h(10)) : rampAt(cols, u);
      const size = pick(o.size ?? 1, h(11)) * (o.sizeC ? curveAt(o.sizeC, u) : 1);
      drawn++;
      if (o.shadow && wz > 0.12) { c.globalAlpha = 0.3; c.fillStyle = '#000000'; c.fillRect(Math.round(px) - 1, Math.round(Y(wy, 0)), Math.max(2, Math.round(size)), 1); }
      c.globalAlpha = a; c.fillStyle = col;
      switch (shape) {
        case 'streak': {
          at(Math.max(0, tau - (o.len ?? 0.04)), P0);
          line(c, X(P0[0]), Y(P0[1], Math.max(0, P0[2])), px, py, Math.max(1, Math.round(size * (1 - u * 0.6))));
          if (o.core && u < 0.55) { c.fillStyle = o.core; c.fillRect(Math.round(px), Math.round(py), 1, 1); }
          break;
        }
        case 'vline': { const len = Math.max(1, Math.round((o.len ?? 4) * (1 - u * 0.5))); c.fillRect(Math.round(px), Math.round(py) - len, Math.max(1, Math.round(size)), len); if (o.core) { c.fillStyle = o.core; c.fillRect(Math.round(px), Math.round(py) - 1, 1, 1); } break; }
        case 'ember': { if (hsh(seed, i, 20 + Math.floor(g.T * 24)) < 0.22) break; const s = u < 0.35 && size > 1 ? 2 : 1; c.fillRect(Math.round(px), Math.round(py), s, s); break; }
        case 'shard': {
          const rot = h(12) * TAU + (o.spin ?? 6) * (h(13) - 0.5) * 2 * (st >= 3 ? 0 : tau), s = size;
          tri(c, px + Math.cos(rot) * s, py + Math.sin(rot) * s, px + Math.cos(rot + 2.3) * s * 0.55, py + Math.sin(rot + 2.3) * s * 0.55, px + Math.cos(rot + 4.2) * s * 0.75, py + Math.sin(rot + 4.2) * s * 0.75);
          if (o.core) { c.fillStyle = o.core; c.fillRect(Math.round(px + Math.cos(rot) * s * 0.5), Math.round(py + Math.sin(rot) * s * 0.5), 1, 1); }
          break;
        }
        case 'chunk': {
          const w = Math.max(2, Math.round(size)), hh = Math.max(1, Math.round(size * (0.6 + 0.4 * h(12)))), x1 = Math.round(px) - (w >> 1), y1 = Math.round(py) - hh;
          c.fillRect(x1, y1, w, hh);
          if (o.dark) { c.fillStyle = o.dark; c.fillRect(x1, y1 + hh - 1, w, 1); }
          if (o.core && w > 2) { c.fillStyle = o.core; c.fillRect(x1, y1, 1, 1); }
          break;
        }
        case 'chip': { const fl = Math.abs(Math.cos(tau * (o.spin ?? 9) + h(12) * TAU)); disc(c, px, py, Math.max(0.5, size * fl), size); if (o.core && fl > 0.5) { c.fillStyle = o.core; c.fillRect(Math.round(px), Math.round(py), 1, 1); } break; }
        case 'card': { const f = Math.cos(tau * (o.spin ?? 8) + h(12) * TAU), w = Math.max(1, Math.round(Math.abs(f) * size)), hh = Math.round(size * 1.4); if (f < 0 && o.back) c.fillStyle = o.back; c.fillRect(Math.round(px) - (w >> 1), Math.round(py) - (hh >> 1), w, hh); if (f >= 0.4 && o.core) { c.fillStyle = o.core; c.fillRect(Math.round(px), Math.round(py), 1, 1); } break; }
        case 'die': { const s = Math.max(3, Math.round(size)); c.fillRect(Math.round(px) - 1, Math.round(py) - 1, s, s); c.fillStyle = o.dark || '#101010'; c.fillRect(Math.round(px) + ((Math.floor(tau * 9 + i) & 1) ? 0 : 1), Math.round(py), 1, 1); break; }
        case 'star': star4(c, px, py, Math.max(1, size * (1 - u * 0.5))); break;
        case 'diamond': diamond(c, px, py, Math.max(1, size * (1 - u * 0.4)), Math.max(1, size * 1.6 * (1 - u * 0.4))); break;
        case 'dot': disc(c, px, py, Math.max(0.5, size * (1 - u * 0.5))); break;
        case 'hex': poly(c, px, py, size, size, 6, h(12) + tau * (o.spin ?? 1), 1); break;
        case 'taper': { at(Math.max(0, tau - (o.len ?? 0.05)), P0); p2.taper(c, px, py, X(P0[0]), Y(P0[1], Math.max(0, P0[2])), Math.max(1, Math.round(size)), 1, o.core ? [o.core, col] : null); break; }
        case 'curve': p2.curvedFrag(c, px, py, Math.max(2, size * 2), h(12) * TAU + tau * (o.spin ?? 4), 1.1, Math.max(1, Math.round(size * 0.5)), 0.7); break;
        case 'wisp': p2.wisp(c, px, py, Math.max(3, Math.round(size * 3)), Math.max(2, Math.round(size)), tau, (sd + i * 13) | 0, o.wcols || [o.dark || '#202028', col, o.core || col]); break;
        case 'digi': p2.digital(c, px, py, Math.max(2, Math.round(size * 2)), Math.max(1, Math.round(size * 0.6)), tau, (sd + i * 17) | 0, [col, o.core || '#ff3070', o.dark || '#30ff90'], 1); break;
        case 'wave': p2.waveform(c, px - size * 2, py, Math.max(4, Math.round(size * 4)), Math.max(1, size * 0.8), 1.5, tau * 16 + h(12) * TAU, 0, 1); break;
        default: { const s = Math.max(1, Math.round(size * (1 - u * (o.shrink ?? 0.5)))); c.fillRect(Math.round(px) - (s >> 1), Math.round(py) - (s >> 1), s, s); }
      }
      if (o.glow && l) { l.globalAlpha = 0.3 * fade * (o.glowK ?? 1); l.fillStyle = o.glow; l.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3); }
    }
    c.globalAlpha = 1; if (l) l.globalAlpha = 1;
    g.counts.parts += drawn;
    return drawn;
  };

  // energy pulled INWARD to a point: tapered streaks that accelerate as they arrive (o.swirl turns them on the way)
  g.gather = (o) => {
    if (off(o)) return;
    const n = Math.max(1, Math.round((o.n || 16) * g.q)), seed = o.seed | 0, lt0 = o.lt, cols = o.cols || '#ffffff', loop = o.loop || 0;
    if (!(lt0 >= 0)) return;
    for (let i = 0; i < n; i++) {
      const h = (j) => hsh(seed, i, j);
      let tau = lt0 - h(0) * (o.stagger || 0);
      if (loop > 0) { const born = h(9) * loop; if (lt0 < born) continue; const k = Math.floor((lt0 - born) / loop); tau = lt0 - born - k * loop; if (born + k * loop > (o.until ?? Infinity)) continue; }
      const dur = pick(o.dur ?? 0.4, h(1)); if (tau < 0 || tau > dur) continue;
      const a0 = h(2) * TAU, R = pick(o.r ?? [3, 5], h(3)), z0 = pick(o.z0 ?? [0, 4], h(4)), sw = (o.swirl || 0) * (h(5) < 0.5 || !o.bothWays ? 1 : -1);
      const P = (tt, out) => { const e = (tt / dur) ** (o.pow ?? 2.2), k = 1 - e, a = a0 + sw * e; out[0] = o.x + Math.cos(a) * R * k; out[1] = o.y + Math.sin(a) * R * k * (o.rsq ?? GSQ); out[2] = lerp(z0, o.z ?? 3, e); };
      P(tau, P0);
      if (o.split && ((g.pass === 'back') !== (P0[1] < o.y))) continue;
      const x1 = X(P0[0]), y1 = Y(P0[1], P0[2]), u = tau / dur;
      P(Math.max(0, tau - (o.len ?? 0.05)), P0);
      c.globalAlpha = qa((o.alpha ?? 1) * Math.min(1, u * 4)); c.fillStyle = rampAt(cols, u);
      line(c, X(P0[0]), Y(P0[1], P0[2]), x1, y1, pick(o.size ?? 1, h(6)) > 1.5 && u > 0.5 ? 2 : 1);
      if (o.core && u > 0.6) { c.fillStyle = o.core; c.fillRect(Math.round(x1), Math.round(y1), 1, 1); }
      if (o.glow && l) { l.globalAlpha = 0.25; l.fillStyle = o.glow; l.fillRect(Math.round(x1) - 1, Math.round(y1) - 1, 3, 3); }
      g.counts.parts++;
    }
    c.globalAlpha = 1; if (l) l.globalAlpha = 1;
  };

  // ---------------------------------------------------------------- rings and shockwaves
  // one ring now: { x, y, z, r (ft), sq (1 = facing the camera, default the floor's squash), w (px), col, kind:
  //   'circle' | 'jagged' | 'dash' | 'poly', jag (0..1), n, rot, seed, split, alpha, glow }
  g.ring = (o) => {
    if (off(o)) return;
    const rpx = o.r * PPF; if (rpx < 0.5) return;
    const sq = o.sq ?? GSQ, cx = X(o.x), cy = Y(o.y, o.z || 0), w = Math.max(1, Math.round(o.w ?? 1)), kind = o.kind || 'circle';
    const a = qa(o.alpha ?? 1); if (a <= 0) return;
    let a0 = 0, a1 = TAU;
    if (o.split) { if (g.pass === 'back') { a0 = Math.PI; a1 = TAU; } else { a0 = 0; a1 = Math.PI; } }
    c.globalAlpha = a; c.fillStyle = o.col || '#ffffff';
    if (kind === 'circle') rring(c, cx, cy, rpx, rpx * sq, w, a0, a1);
    else if (kind === 'poly') { if (!o.split || g.pass === 'front') poly(c, cx, cy, rpx, rpx * sq, o.n || 6, o.rot || 0, w); }
    else if (kind === 'dash') {
      const n = o.n || 8, frac = o.frac ?? 0.5, rot = o.rot || 0;
      for (let i = 0; i < n; i++) {
        const b0 = rot + (i / n) * TAU, b1 = b0 + (TAU / n) * frac, m = (((b0 + b1) / 2) % TAU + TAU) % TAU;
        if (o.split && ((m > Math.PI) !== (g.pass === 'back'))) continue;
        rring(c, cx, cy, rpx, rpx * sq, w, b0, b1);
      }
    } else {
      const N = Math.max(10, Math.round(rpx * 0.9)), jag = o.jag ?? 0.12, seed = (o.seed | 0) + (o.regen ? Math.floor(g.T / o.regen) : 0);
      let lx = 0, ly = 0;
      for (let i = 0; i <= N; i++) {
        const ang = a0 + ((a1 - a0) * i) / N, kk = o.split ? i + (g.pass === 'back' ? N : 0) : i % N, rr = rpx * (1 + jag * (hsh(seed, kk, 3) - 0.5) * 2);
        const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr * sq;
        if (i > 0) line(c, lx, ly, x, y, w);
        lx = x; ly = y;
      }
    }
    if (o.glow && l) { l.globalAlpha = (o.glowA ?? 0.3) * a; l.fillStyle = o.glow; rring(l, cx, cy, rpx, rpx * sq, w + 2, a0, a1); l.globalAlpha = 1; }
    c.globalAlpha = 1;
  };
  // a ring over time: { lt, dur, r0, r1, w0 (px), ease, cols (a life ramp), ...ring opts }. r0 > r1 = a compression
  g.wave = (o) => {
    const u = o.dur > 0 ? o.lt / o.dur : 1; if (!(u >= 0) || u > 1) return;
    const e = ease(o.ease || 'out3', u);
    g.ring({ ...o, r: lerp(o.r0 ?? 0.2, o.r1 ?? 4, e), w: Math.max(1, Math.round(lerp(o.w0 ?? 3, o.w1 ?? 1, u))), col: rampAt(o.cols || '#ffffff', u), alpha: (o.alpha ?? 1) * (u > 0.75 ? (1 - u) / 0.25 : 1) });
  };
  // cracks racing outward along the floor: { x, y, lt, dur, r (ft), n, seed, cols: [hot, col, dark], life }
  g.fracture = (o) => {
    if (off(o) || !(o.lt >= 0)) return;
    const u = sat(o.lt / (o.dur || 0.2));
    const n = o.n || 9, seed = o.seed | 0, R = o.r * PPF, life = o.life ?? 1.2, fadeK = o.lt > life ? 0 : o.lt > life * 0.6 ? (life - o.lt) / (life * 0.4) : 1;
    if (fadeK <= 0) return;
    const cx = X(o.x), cy = Y(o.y, 0), cols = o.cols || ['#ffffff', '#c77dff', '#16072e'], hot = o.lt < (o.dur || 0.2) + (o.hot ?? 0.12);
    for (let i = 0; i < n; i++) {
      let a = (i / n) * TAU + (hsh(seed, i, 1) - 0.5) * 0.5, x = cx, y = cy;
      const len = R * (0.55 + 0.45 * hsh(seed, i, 2)) * ease('out3', u), segs = 5;
      if (o.split && ((Math.sin(a) < 0) !== (g.pass === 'back'))) continue;
      for (let s = 0; s < segs; s++) {
        const L = len / segs, nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L * GSQ;
        c.globalAlpha = qa(fadeK); c.fillStyle = cols[2]; line(c, x, y + 1, nx, ny + 1, s < 2 ? 2 : 1);
        c.fillStyle = hot ? cols[0] : cols[1]; c.globalAlpha = qa(fadeK * (hot ? 1 : 0.8) * (1 - s / (segs + 1))); line(c, x, y, nx, ny, 1);
        if (l && (hot || o.glow)) { l.globalAlpha = 0.25 * fadeK; l.fillStyle = cols[1]; line(l, x, y, nx, ny, 3); }
        if (s === 2 && hsh(seed, i, 7) < 0.6) { const b = a + (hsh(seed, i, 8) < 0.5 ? 0.7 : -0.7), bl = L * 1.4; c.fillStyle = cols[2]; c.globalAlpha = qa(fadeK); line(c, nx, ny, nx + Math.cos(b) * bl, ny + Math.sin(b) * bl * GSQ, 1); }
        x = nx; y = ny; a += (hsh(seed, i, 10 + s) - 0.5) * 0.7;
      }
    }
    c.globalAlpha = 1; if (l) l.globalAlpha = 1;
  };

  // ---------------------------------------------------------------- dust and mist
  // low rolling dust: { x, y, lt, n, seed, r0, r1 (ft: where the puffs ride), life, size (px), cols: [light, dark], rise }
  g.dust = (o) => {
    if (off(o) || !(o.lt >= 0)) return;
    const n = Math.max(1, Math.round((o.n || 10) * g.q)), seed = o.seed | 0, cols = o.cols || ['#d8cfc0', '#9a9184'];
    for (let i = 0; i < n; i++) {
      const life = pick(o.life ?? [0.6, 1.1], hsh(seed, i, 1)), tau = o.lt - hsh(seed, i, 0) * (o.stagger || 0);
      if (tau < 0 || tau > life) continue;
      const u = tau / life, a = (o.dir ?? 0) + (hsh(seed, i, 2) - 0.5) * (o.spread ?? TAU), e = ease('out3', u);
      const R = lerp(pick(o.r0 ?? 0.3, hsh(seed, i, 3)), pick(o.r1 ?? 3, hsh(seed, i, 4)), e);
      const wx = o.x + Math.cos(a) * R, wy = o.y + Math.sin(a) * R * GSQ, wz = (o.rise ?? 1.2) * u * (0.5 + hsh(seed, i, 5));
      if (o.split && ((g.pass === 'back') !== (wy < o.y))) continue;
      // a cel puff: a solid lobed blob with a lit top and a shaded belly, that shrinks away (no dither haze)
      const s = pick(o.size ?? [2, 4], hsh(seed, i, 6)) * (0.55 + 0.9 * e) * (u > 0.55 ? 1 - ((u - 0.55) / 0.45) ** 1.5 : 1); if (s < 0.6) continue;
      const px = X(wx), py = Y(wy, wz), lob = hsh(seed, i, 7) * TAU, lx = Math.cos(lob) * s * 0.7, ly = Math.sin(lob) * s * 0.3;
      c.globalAlpha = qa((o.alpha ?? 0.7) * 1.25 * (u < 0.08 ? u / 0.08 : u > 0.35 ? 1 - 0.8 * ((u - 0.35) / 0.65) : 1));          // it thins as it rolls out (smoke, not rock)
      const l2 = lob + 2.3 + hsh(seed, i, 8), mx = Math.cos(l2) * s * 0.8, my = Math.sin(l2) * s * 0.35 - s * 0.25;
      c.fillStyle = cols[2] || cols[1]; disc(c, px + 1, py + 1, s * 0.8, s * 0.6); disc(c, px + lx + 1, py + ly + 1, s * 0.6, s * 0.48); disc(c, px + mx + 1, py + my + 1, s * 0.5, s * 0.4);
      c.fillStyle = cols[1]; disc(c, px, py, s * 0.8, s * 0.6); disc(c, px + lx, py + ly, s * 0.6, s * 0.48); disc(c, px + mx, py + my, s * 0.5, s * 0.4); disc(c, px - lx * 0.8, py - ly - s * 0.25, s * 0.42, s * 0.34);
      if (s >= 2) { c.fillStyle = cols[0]; disc(c, px + mx - 1, py + my - 1, s * 0.3, s * 0.2); disc(c, px - s * 0.3, py - s * 0.32, s * 0.4, s * 0.24); }
      c.globalAlpha = 1;
    }
  };
  // drifting bands of mist: { x, y, lt, n, seed, r (ft spread), z: [lo, hi], w: [lo, hi] px, cols, alpha, drift (ft/s),
  //   swirl (rad/s: the bands circle the point instead of drifting), pull (0..1 radius scale), span (ft) }
  g.mist = (o) => {
    if (off(o)) return;
    const n = Math.max(1, Math.round((o.n || 8) * Math.max(0.6, g.q))), seed = o.seed | 0, cols = o.cols || ['#9ef0ff', '#3fc4e0'];
    const span = o.span ?? 9;
    for (let i = 0; i < n; i++) {
      const ph = hsh(seed, i, 0), sp = (o.drift ?? 0.6) * (0.5 + hsh(seed, i, 1)) * (hsh(seed, i, 2) < 0.5 ? -1 : 1);
      const R = pick(o.r ?? [1, 5], hsh(seed, i, 3));
      let wx, wy;
      if (o.swirl) { const a = ph * TAU + o.lt * o.swirl * (0.6 + hsh(seed, i, 4)); wx = o.x + Math.cos(a) * R * (o.pull ?? 1); wy = o.y + Math.sin(a) * R * GSQ * (o.pull ?? 1); }
      else { let d = ((ph * 2 - 1) * span + o.lt * sp) % (span * 2); if (d > span) d -= span * 2; if (d < -span) d += span * 2; wx = o.x + d; wy = o.y + (hsh(seed, i, 5) - 0.5) * 2 * R * GSQ; }
      if (o.split && ((g.pass === 'back') !== (wy < o.y))) continue;
      const wz = pick(o.z ?? [0.1, 1.2], hsh(seed, i, 6)), ww = pick(o.w ?? [8, 18], hsh(seed, i, 7)), hh = Math.max(1, Math.round(ww * (o.thick ?? 0.16)));
      const breathe = 0.6 + 0.4 * Math.sin(o.lt * 1.3 + ph * 9), al = clamp((o.alpha ?? 0.5) * breathe, 0, 1);
      if (al <= 0.04) continue;
      const px = X(wx), py = Y(wy, wz), sg = hsh(seed, i, 8) < 0.5 ? -1 : 1;
      c.fillStyle = cols[1 + (i % Math.max(1, cols.length - 1))] || cols[0];
      c.globalAlpha = qa(al * 0.42); disc(c, px, py, ww, hh);
      c.globalAlpha = qa(al * 0.36); disc(c, px + sg * ww * 0.22, py - 1, ww * 0.62, Math.max(1, hh - 1));
      c.fillStyle = cols[0]; c.globalAlpha = qa(al * 0.34); disc(c, px - sg * ww * 0.18, py - Math.max(1, hh - 1), ww * 0.36, Math.max(1, hh * 0.5));
      c.globalAlpha = 1;
    }
  };

  // ---------------------------------------------------------------- lightning
  // { x0, y0, z0, x1, y1, z1 (feet) | px: [X0, Y0, X1, Y1] (world pixels), seed, regen (s), disp (0..1 of the length),
  //   cols: [core, colour, glow], w, branches, alpha, depth }
  const BX = new Float32Array(66), BY = new Float32Array(66);
  function boltPath(x0, y0, x1, y1, seed, disp, depth) {
    const n = 1 << depth;
    BX[0] = x0; BY[0] = y0; BX[n] = x1; BY[n] = y1;
    let step = n, amp = Math.hypot(x1 - x0, y1 - y0) * disp;
    while (step > 1) {
      const half = step >> 1;
      for (let i = half; i < n; i += step) {
        const nx = -(BY[i + half] - BY[i - half]), ny = BX[i + half] - BX[i - half], nl = Math.hypot(nx, ny) || 1, k = (hsh(seed, i, step) - 0.5) * 2 * amp;
        BX[i] = (BX[i - half] + BX[i + half]) / 2 + (nx / nl) * k; BY[i] = (BY[i - half] + BY[i + half]) / 2 + (ny / nl) * k;
      }
      step = half; amp *= 0.55;
    }
    return n;
  }
  g.bolt = (o) => {
    if (off(o)) return;
    const seed = (o.seed | 0) + Math.floor(g.T / (o.regen ?? 0.05)) * 131;
    let x0, y0, x1, y1;
    if (o.px) { x0 = o.px[0]; y0 = o.px[1]; x1 = o.px[2]; y1 = o.px[3]; } else { x0 = X(o.x0); y0 = Y(o.y0, o.z0 || 0); x1 = X(o.x1); y1 = Y(o.y1, o.z1 || 0); }
    const cols = o.cols || ['#ffffff', '#ffe14a', '#ffb81f'], a = qa(o.alpha ?? 1); if (a <= 0) return;
    const depth = o.depth ?? 4, n = boltPath(x0, y0, x1, y1, seed, o.disp ?? 0.16, depth), w = o.w ?? 1;
    const xs = Array.from(BX.subarray(0, n + 1)), ys = Array.from(BY.subarray(0, n + 1));
    if (l) { l.globalAlpha = 0.35 * a; l.fillStyle = cols[2] || cols[1]; for (let i = 0; i < n; i++) line(l, xs[i], ys[i], xs[i + 1], ys[i + 1], w + 2); l.globalAlpha = 1; }
    c.globalAlpha = a; c.fillStyle = cols[1];
    for (let i = 0; i < n; i++) line(c, xs[i], ys[i], xs[i + 1], ys[i + 1], w + (i < n * 0.7 ? 1 : 0));
    c.fillStyle = cols[0];
    for (let i = 0; i < n; i++) line(c, xs[i], ys[i], xs[i + 1], ys[i + 1], Math.max(1, w - 1));
    const nb = o.branches ?? 2;
    for (let b = 0; b < nb; b++) {
      const i = 2 + Math.floor(hsh(seed, b, 40) * (n - 4)), ang = Math.atan2(ys[i + 1] - ys[i], xs[i + 1] - xs[i]) + (hsh(seed, b, 41) < 0.5 ? 0.6 : -0.6) * (0.6 + hsh(seed, b, 42));
      const L = Math.hypot(x1 - x0, y1 - y0) * (0.18 + 0.22 * hsh(seed, b, 43)), m = boltPath(xs[i], ys[i], xs[i] + Math.cos(ang) * L, ys[i] + Math.sin(ang) * L, seed + b * 17 + 5, 0.2, 3);
      c.fillStyle = cols[1];
      for (let k = 0; k < m; k++) line(c, BX[k], BY[k], BX[k + 1], BY[k + 1], 1);
    }
    c.globalAlpha = 1;
    g.counts.calls++;
  };
  // crackle over a body: short arcs between points of a box around (x, y): { x, y, z0, z1, r, n, seed, regen, cols }
  g.arcs = (o) => {
    if (off(o)) return;
    const n = o.n || 3, s0 = (o.seed | 0) + Math.floor(g.T / (o.regen ?? 0.07)) * 977;
    for (let i = 0; i < n; i++) {
      if (hsh(s0, i, 0) > (o.chance ?? 0.8)) continue;
      const a = hsh(s0, i, 1) * TAU, r = (o.r ?? 1.1) * (0.5 + hsh(s0, i, 2) * 0.6), z = lerp(o.z0 ?? 0.3, o.z1 ?? 6, hsh(s0, i, 3));
      const b = a + (hsh(s0, i, 4) - 0.5) * 2.2, r2 = (o.r ?? 1.1) * (0.4 + hsh(s0, i, 5) * 0.8), z2 = clamp(z + (hsh(s0, i, 6) - 0.5) * (o.reach ?? 3), 0, 9);
      const ya = o.y + Math.sin(a) * r * 0.4;
      if (o.split && ((g.pass === 'back') !== (ya < o.y))) continue;
      g.bolt({ x0: o.x + Math.cos(a) * r, y0: ya, z0: z, x1: o.x + Math.cos(b) * r2, y1: o.y + Math.sin(b) * r2 * 0.4, z1: z2, seed: s0 + i * 13, regen: 9, disp: 0.3, depth: 3, branches: 0, cols: o.cols, w: 1, alpha: o.alpha });
    }
  };

  // ---------------------------------------------------------------- flame, columns, ribbons, beams
  // a wild aura: tongues of flame standing around a body. { x, y, r (ft), n, h (ft), seed, cols (base -> tip), w (px),
  //   amp (px sway), speed, k (0..1 size), z (ft base height), lean (px per px of height) }
  g.flames = (o) => {
    if (off(o)) return;
    const n = o.n || 9, seed = o.seed | 0, k = o.k ?? 1, cols = o.cols || ['#ffffff', '#c77dff', '#8a3ff0', '#4a1a9a']; if (k <= 0.01) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + hsh(seed, i, 0) * 0.5, back = Math.sin(a) < 0;
      if (o.split && (back !== (g.pass === 'back'))) continue;
      const sp = (o.speed ?? 1) * (0.7 + hsh(seed, i, 1) * 0.6), ph = hsh(seed, i, 2) * TAU, t = o.lt * sp;
      const pulse = 0.55 + 0.45 * Math.sin(t * 5.3 + ph) * Math.sin(t * 3.1 + ph * 2) + 0.2 * Math.sin(t * 11 + ph);
      const H = Math.max(2, Math.round((o.h ?? 4) * PPF * HZ * k * (0.5 + hsh(seed, i, 3) * 0.6) * (0.6 + 0.5 * pulse)));
      const bx = X(o.x + Math.cos(a) * (o.r ?? 0.9)), by = Y(o.y + Math.sin(a) * (o.r ?? 0.9) * 0.45, o.z ?? 0);
      const w0 = Math.max(1, Math.round((o.w ?? 3) * (0.6 + hsh(seed, i, 4) * 0.7) * (back ? 0.8 : 1))), amp = o.amp ?? 2.2;
      c.globalAlpha = qa((o.alpha ?? 1) * (back ? 0.75 : 1));
      for (let j = 0; j < H; j++) {
        const v = j / H, w = Math.max(1, Math.round(w0 * (1 - v) ** 0.7)), xo = Math.sin(j * 0.33 - t * 9 + ph) * amp * v + (o.lean ?? 0) * j;
        c.fillStyle = rampAt(cols, v ** 0.8);
        c.fillRect(Math.round(bx + xo) - (w >> 1), Math.round(by) - j, w, 1);
      }
      if (l && o.glow !== false && !back) { l.globalAlpha = 0.05 * Math.min(1, k); l.fillStyle = cols[Math.min(cols.length - 1, 2)]; l.fillRect(Math.round(bx) - w0, Math.round(by) - H, w0 * 2 + 1, H); }
    }
    c.globalAlpha = 1; if (l) l.globalAlpha = 1;
  };
  // an eruption: streaks rushing up inside a column. { x, y, r, h (ft), n, seed, lt, speed (ft/s), cols, len (px), k }
  g.column = (o) => {
    if (off(o)) return;
    const n = Math.max(1, Math.round((o.n || 24) * g.q)), seed = o.seed | 0, h = o.h ?? 12, k = o.k ?? 1; if (k <= 0.01 || !(o.lt >= 0)) return;
    for (let i = 0; i < n; i++) {
      const a = hsh(seed, i, 0) * TAU, rr = (o.r ?? 1.2) * Math.sqrt(hsh(seed, i, 1));
      const wy = o.y + Math.sin(a) * rr * 0.5;
      if (o.split && ((g.pass === 'back') !== (wy < o.y))) continue;
      const sp = (o.speed ?? 22) * (0.6 + hsh(seed, i, 2) * 0.8), ph = (hsh(seed, i, 3) + (o.lt * sp) / h) % 1, z = ph * h;
      const len = Math.max(2, Math.round((o.len ?? 9) * (0.5 + hsh(seed, i, 4)) * k)), px = Math.round(X(o.x + Math.cos(a) * rr)), py = Math.round(Y(wy, z));
      c.globalAlpha = qa(k * (1 - ph) * (o.alpha ?? 1)); c.fillStyle = rampAt(o.cols || '#ffffff', ph);
      c.fillRect(px, py - len, hsh(seed, i, 5) < 0.3 ? 2 : 1, len);
      if (o.core && ph < 0.4) { c.fillStyle = o.core; c.fillRect(px, py - 2, 1, 2); }
      g.counts.parts++;
    }
    c.globalAlpha = 1;
  };
  // a ribbon winding up around a body: { x, y, r0, r1, z0, z1, turns, a0, head (0..1), tail (0..1), w (px), cols }
  g.ribbon = (o) => {
    if (off(o)) return;
    const head = sat(o.head ?? 1), start = Math.max(0, head - (o.tail ?? 0.4)), N = Math.max(8, Math.round((head - start) * (o.res ?? 90)));
    if (head <= start) return;
    for (let i = 0; i <= N; i++) {
      const s = lerp(start, head, i / N), a = (o.a0 || 0) + (o.turns ?? 1.5) * TAU * s, R = lerp(o.r0 ?? 1.2, o.r1 ?? 0.6, s), z = lerp(o.z0 ?? 0, o.z1 ?? 7, s);
      if (o.split && ((g.pass === 'back') !== (Math.sin(a) < 0))) continue;
      const tp = Math.sin(Math.PI * (i / N) ** 0.6), w = Math.max(1, Math.round((o.w ?? 3) * tp));
      c.globalAlpha = qa((o.alpha ?? 1) * (Math.sin(a) < 0 ? 0.7 : 1)); c.fillStyle = rampAt(o.cols || '#ffffff', 1 - i / N);
      const px = Math.round(X(o.x + Math.cos(a) * R)), py = Math.round(Y(o.y + Math.sin(a) * R * 0.45, z));
      c.fillRect(px - (w >> 1), py - (w >> 1), w, w);
      if (o.glow && l && (i & 1)) { l.globalAlpha = 0.2; l.fillStyle = o.glow; l.fillRect(px - w, py - w, w * 2 + 1, w * 2 + 1); }
    }
    c.globalAlpha = 1; if (l) l.globalAlpha = 1;
  };
  // a standing beam of light: { x, y, z0, z1, w (px), cols: [core, col], alpha }
  g.beam = (o) => {
    if (off(o)) return;
    const px = Math.round(X(o.x)), y0 = Math.round(Y(o.y, o.z1 ?? 12)), y1 = Math.round(Y(o.y, o.z0 ?? 0)), w = Math.max(1, Math.round(o.w ?? 3)), cols = o.cols || ['#ffffff', '#e0263a'];
    const a = qa(o.alpha ?? 1); if (a <= 0 || y1 <= y0) return;
    c.globalAlpha = a; c.fillStyle = cols[1]; c.fillRect(px - (w >> 1), y0, w, y1 - y0);
    if (w >= 3) { c.fillStyle = cols[0]; c.fillRect(px - ((w - 2) >> 1), y0 + 1, Math.max(1, w - 2), y1 - y0 - 1); }
    if (l) { l.globalAlpha = 0.22 * a; l.fillStyle = cols[1]; l.fillRect(px - w - 1, y0, w * 2 + 3, y1 - y0); l.globalAlpha = 1; }
    c.globalAlpha = 1;
  };
  // a thin line on the floor that draws itself: { x0, y0, x1, y1, u (0..1 drawn), col, w, ticks (every ft), node, dash }
  g.floorLine = (o) => {
    if (off(o)) return;
    const u = sat(o.u ?? 1); if (u <= 0) return;
    const x1 = lerp(o.x0, o.x1, u), y1 = lerp(o.y0, o.y1, u), a = qa(o.alpha ?? 1); if (a <= 0) return;
    c.globalAlpha = a; c.fillStyle = o.col || '#e0263a';
    if (o.dash) { const L = Math.hypot(x1 - o.x0, y1 - o.y0), n = Math.max(1, Math.floor(L / o.dash)); for (let i = 0; i < n; i += 2) line(c, X(lerp(o.x0, x1, i / n)), Y(lerp(o.y0, y1, i / n), 0), X(lerp(o.x0, x1, (i + 1) / n)), Y(lerp(o.y0, y1, (i + 1) / n), 0), o.w ?? 1); }
    else line(c, X(o.x0), Y(o.y0, 0), X(x1), Y(y1, 0), o.w ?? 1);
    if (o.ticks) { const L = Math.hypot(o.x1 - o.x0, o.y1 - o.y0) || 1, dx = (o.x1 - o.x0) / L, dy = (o.y1 - o.y0) / L; for (let d = o.ticks; d < L * u; d += o.ticks) { const tx = X(o.x0 + dx * d), ty = Y(o.y0 + dy * d, 0); line(c, tx - dy * 2, ty + dx * 2 * GSQ, tx + dy * 2, ty - dx * 2 * GSQ, 1); } }
    if (o.node && u > 0.02) { c.fillStyle = o.node; diamond(c, X(x1), Y(y1, 0), 2, 1); }
    if (o.glow && l) { l.globalAlpha = 0.25 * a; l.fillStyle = o.glow; line(l, X(o.x0), Y(o.y0, 0), X(x1), Y(y1, 0), 3); l.globalAlpha = 1; }
    c.globalAlpha = 1;
  };
  // a small glint: a cross that opens and closes. { x, y, z, lt, dur, r (px), col }
  g.glint = (o) => {
    const u = o.lt / (o.dur || 0.25); if (!(u >= 0) || u > 1) return;
    const r = Math.max(1, Math.round((o.r ?? 5) * Math.sin(Math.PI * u))), px = Math.round(X(o.x)), py = Math.round(Y(o.y, o.z || 0));
    c.globalAlpha = 1; c.fillStyle = o.col || '#ffffff';
    c.fillRect(px - r, py, r * 2 + 1, 1); c.fillRect(px, py - r, 1, r * 2 + 1);
    if (r > 2) c.fillRect(px - 1, py - 1, 3, 3);
    if (l) { l.globalAlpha = 0.5; l.fillStyle = o.glow || o.col || '#ffffff'; disc(l, px, py, r, r); l.globalAlpha = 1; }
  };
  // a filled floor shape (a scorch, a shadow, a pool): { x, y, r (ft), col, alpha, dither }
  g.pool = (o) => {
    const a = clamp(o.alpha ?? 0.5, 0, 1); if (a <= 0.01) return;
    if (o.dither) { const p = pattern(o.col || '#000000', a); if (!p) return; c.fillStyle = p; c.globalAlpha = 1; }
    else { c.fillStyle = o.col || '#000000'; c.globalAlpha = qa(a); }
    disc(c, X(o.x), Y(o.y, o.z || 0), o.r * PPF, o.r * PPF * (o.sq ?? GSQ));
    c.globalAlpha = 1;
  };
  g.poly = (o) => { const a = qa(o.alpha ?? 1); if (a <= 0 || off(o)) return; c.globalAlpha = a; c.fillStyle = o.col || '#ffffff'; poly(c, X(o.x), Y(o.y, o.z || 0), o.r * PPF, o.r * PPF * (o.sq ?? 1), o.n || 6, o.rot || 0, o.w || 1); c.globalAlpha = 1; };
  g.star = (o) => { const a = qa(o.alpha ?? 1); if (a <= 0) return; c.globalAlpha = a; c.fillStyle = o.col || '#ffffff'; star4(c, X(o.x), Y(o.y, o.z || 0), o.r ?? 3); c.globalAlpha = 1; };
  g.lineW = (x0, y0, z0, x1, y1, z1, col, w = 1, a = 1) => { a = qa(a); if (a <= 0) return; c.globalAlpha = a; c.fillStyle = col; line(c, X(x0), Y(y0, z0), X(x1), Y(y1, z1), w); c.globalAlpha = 1; };

  // ---------------------------------------------------------------- the crater (the dunk system's five baked layers)
  // { x, y, seed, tier: 'ordinary' | 'power' | 'super' | 'ultimate', style, who, age (s), surface, scale }
  const surf = (x, y) => { try { return anime.surfaceAt ? anime.surfaceAt(x, y) : (g.surfaceAt ? g.surfaceAt(x, y) : 'court'); } catch { return 'court'; } };
  function craterOf(o) {
    const key = `${o.seed}:${o.tier}:${o.style}:${Math.round(o.x * 8)}:${Math.round(o.y * 8)}`;
    let e = craters.get(key);
    if (e) return e;
    const tier = tierOf(o.tier), T = TIERS[tier], v = variantFor(o.style || 'neutral'), r = prng(seedOf(o.seed, 'size'));
    const mat = materialOf(o.surface || surf(o.x, o.y)), D = dOf(o.who), Rd = clamp(lerp(T.r[0], T.r[1], 0.6 + 0.4 * r()) * (v.rMul || 1) * (o.scale ?? 1), 1, 7);
    const imp = { id: key, seed: (o.seed >>> 0) || 1, x: o.x, y: o.y, dx: 0, dy: 1, dirA: Math.PI / 2, tier, tn: T.n, T, v, mat, D, R: Rd * D, Rd, who: o.who, kind: 'stomp', bias: 0.1, rot: r() * TAU, intensity: 1, nLarge: 0, shockDur: 0.25, shock2Delay: 0.08, shock2Dur: 0.4, ribbons: 0 };
    e = { imp, cr: makeCrater(imp) };
    craters.set(key, e);
    if (craters.size > 6) { const k = craters.keys().next().value; craters.get(k).cr.layers = null; craters.delete(k); }
    return e;
  }
  g.crater = (o) => {
    if (off(o) || !(o.age >= 0)) return 0;
    const e = craterOf(o);
    if (o.age >= e.cr.life) return 0;
    return drawCrater(c, e.cr, e.imp, o.age, { PPF, detail: g.q < 0.6 ? 0.5 : 1, bakeAll: true, flick: 0.5 + 0.5 * Math.sin(g.T * 17), reducedFlash: g.flash < 1 });
  };
  g.craterInfo = (o) => { const e = craterOf(o); return { life: e.cr.life, R: e.imp.R, mat: e.imp.mat }; };
  g.materialAt = (x, y) => materialOf(surf(x, y));
  g.clear = () => { for (const e of craters.values()) e.cr.layers = null; craters.clear(); };
  try { import('../arena.js').then((m) => { g.surfaceAt = m.craterSurfaceAt; }).catch(() => {}); } catch { /* (no arena: wood) */ }
  return g;
}
