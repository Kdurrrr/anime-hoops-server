// fx/dunk/crater.js - the temporary crater (directive 09 s.20): five layers, procedural from the event's seed, drawn as
// pre-baked layers so a crater costs a handful of drawImage calls per frame however detailed it is.
//
//   makeCrater(imp) -> geometry     pure and deterministic: the same imp.seed / tier / Style / material / D gives the same
//                                   numbers on every client, whatever the quality (detail only changes what is BAKED)
//   craterEnv(age, life, tn, k)     the layers' opacities at an age (all smooth, monotone after the build-in)
//   drawCrater(c, cr, imp, age, o)  draws the layers at `age` seconds (camera transform set by the caller); returns the
//                                   summed opacity "mass" (the test checks it only falls)
//
// The five layers (s.20.1): 1 central depression (three depth shades, shifted toward the lit side), 2 raised jagged
// fracture edges (slabs, lit from the upper left), 3 radial fractures (branches, tapered ends, uneven lengths),
// 4 loose fragments (shadowed, slightly rotated, material colours, Style shapes), 5 residual Style energy in some cracks
// (dimming, intermittent for the strongest dunks).
// All of it is cosmetic: it never collides with anything and it fades back to the clean floor.
import { prng, seedOf, hash01 } from '../prng.js';
import { mix, darken, lighten, line } from '../raster.js';
import { TAU, GSQ, clamp, lerp, sstep, easeOut, qa, fillPoly, fragShape, mkCanvas, ctxOf, tline } from './draw.js';
import { TIERS, SH } from './variants.js';

const LIGHT = { x: -0.62, y: -0.78 };       // the arena's lights: overhead, a touch toward the upper left

// ---------------------------------------------------------------- geometry
export function makeCrater(imp) {
  const { R, v, mat, tn } = imp, T = TIERS[imp.tier] || TIERS.ordinary;
  const r = prng(seedOf(imp.seed, 'crater'));
  const kind = v.crack;
  const Rd = R * 0.38;                                              // the depression's mean radius, feet
  const cr = { R, Rd, kind, dep: null, slabs: [], cracks: [], frags: [], seam: null, rings: [], life: 0, layers: null, ext: R * 1.22 };
  cr.life = clamp(lerp(T.life[0], T.life[1], r()), 3, 6);
  // 1. depression: an irregular (or regular, by Style) polygon
  const N = kind === 'hex' ? 6 : kind === 'celestial' ? 14 : kind === 'imperial' || kind === 'fracture' ? 8 : 9 + r.int(6);
  const irreg = kind === 'hex' || kind === 'celestial' ? 0.04 : kind === 'imperial' ? 0.07 : kind === 'fracture' ? 0.05 : (0.14 + 0.22 * r()) * Math.min(1.5, v.wobble + 0.3);
  const rot0 = r() * TAU;
  const dx = new Float32Array(N), dy = new Float32Array(N), ang = new Float32Array(N), rad = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = rot0 + ((i + (kind === 'radial' || kind === 'thick' || kind === 'lightning' || kind === 'mirror' || kind === 'cobalt' || kind === 'meteor' || kind === 'devour' ? (r() - 0.5) * 0.5 : 0)) / N) * TAU, rr = Rd * (1 + irreg * (r() * 2 - 1));
    ang[i] = a; rad[i] = rr; dx[i] = Math.cos(a) * rr; dy[i] = Math.sin(a) * rr;
  }
  cr.dep = { n: N, x: dx, y: dy, ang, rad };
  // 2. the raised, broken edge: slabs between neighbouring depression points
  for (let i = 0; i < N; i++) {
    if (r() < 0.22) continue;                                       // a gap in the rim
    const j = (i + 1) % N, o1 = 1.18 + 0.5 * r() * (v.heavy ? 1.3 : 1), o2 = 1.18 + 0.5 * r() * (v.heavy ? 1.3 : 1);
    const am = (ang[i] + (ang[j] < ang[i] ? ang[j] + TAU : ang[j])) / 2, nx = Math.cos(am), ny = Math.sin(am);
    const lit = nx * LIGHT.x + ny * LIGHT.y;                         // +1 faces the light: brighter exposed material
    cr.slabs.push({ x1: dx[i], y1: dy[i], x2: dx[j], y2: dy[j], x3: dx[j] * o2, y3: dy[j] * o2, x4: dx[i] * o1, y4: dy[i] * o1, lit, spike: r() < 0.35 ? 1.25 + r() * 0.5 : 0 });
  }
  // 3. fractures
  const nC = Math.round(lerp(T.cracks[0], T.cracks[1], r()) * (kind === 'thick' ? 0.7 : kind === 'celestial' ? 0.8 : kind === 'lightning' ? 1.1 : kind === 'cobalt' ? 1.15 : 1));
  const mk = (a0, len, k, wob, w0, nb, depth) => {
    const pts = [], c0 = Math.cos(a0), s0 = Math.sin(a0), px = -s0, py = c0;
    let off = 0;
    for (let i = 0; i <= k; i++) {
      const s = i / k, along = Rd * 0.8 + len * s;
      off += (r() * 2 - 1) * (len / k) * wob * 0.9;
      off *= 0.82;
      pts.push(c0 * along + px * off, s0 * along + py * off);
    }
    const cr2 = { pts, w: w0, br: [], en: r() < v.energyP * (depth ? 0.6 : 1) };
    for (let b = 0; b < nb; b++) {
      const at = 1 + r.int(Math.max(1, k - 2)), bx = pts[at * 2], by = pts[at * 2 + 1], sgn = r() < 0.5 ? -1 : 1, ab = a0 + sgn * (0.45 + 0.55 * r()), bl = len * (0.2 + 0.28 * r()) * (1 - at / (k + 1) * 0.5);
      const bk = 2 + r.int(2), bp = [bx, by];
      let boff = 0;
      for (let q = 1; q <= bk; q++) { boff += (r() * 2 - 1) * (bl / bk) * wob * 0.8; bp.push(bx + Math.cos(ab) * (bl * q) / bk - Math.sin(ab) * boff, by + Math.sin(ab) * (bl * q) / bk + Math.cos(ab) * boff); }
      cr2.br.push({ pts: bp, w: Math.max(1, w0 * 0.55) });
    }
    return cr2;
  };
  const thick = v.thick;
  if (kind === 'hex') {
    for (let i = 0; i < 6; i++) cr.cracks.push(mk(rot0 + (i / 6) * TAU + (r() - 0.5) * 0.12, R * (0.7 + 0.35 * r()), 3 + r.int(2), 0.08, 2.2 * thick, 1, 0));
    const nr = 2 + (tn >= 2 ? 1 : 0);
    for (let q = 1; q <= nr; q++) {
      const rr = Rd * (1.5 + q * 0.75);
      for (let i = 0; i < 6; i++) if (r() < 0.78) { const a1 = rot0 + (i / 6) * TAU, a2 = rot0 + ((i + 1) / 6) * TAU; cr.rings.push({ x1: Math.cos(a1) * rr, y1: Math.sin(a1) * rr, x2: Math.cos(a2) * rr, y2: Math.sin(a2) * rr, w: Math.max(1, 2 * thick - q * 0.4), en: r() < v.energyP }); }
    }
  } else if (kind === 'celestial') {
    for (let i = 0; i < 8; i++) { const c2 = mk(rot0 + (i / 8) * TAU, R * (i % 2 ? 0.7 : 1) * (0.85 + 0.2 * r()), 2, 0.03, 1, 0, 0); c2.star = i % 2 === 0; cr.cracks.push(c2); }
    for (let q = 0; q < 2 + (tn >= 2 ? 1 : 0); q++) { const rr = Rd * (1.55 + q * 0.85), a0 = r() * TAU; for (let i = 0; i < 4; i++) { if (r() < 0.3) continue; const s1 = a0 + (i / 4) * TAU + 0.08, s2 = s1 + TAU / 4 - 0.28; cr.rings.push({ arc: true, rr, a1: s1, a2: s2, w: 1, en: r() < v.energyP }); } }
  } else if (kind === 'imperial') {
    for (let i = 0; i < Math.max(8, nC); i++) cr.cracks.push(mk(rot0 + (i / Math.max(8, nC)) * TAU + (r() - 0.5) * 0.1, R * (0.75 + 0.3 * r()), 2 + r.int(2), 0.0, 1.4, 0, 0));
    for (let i = 0; i < nC * 2; i++) { const a = r() * TAU, l1 = R * (0.9 + 0.3 * r()); cr.rings.push({ x1: Math.cos(a) * R * 0.5, y1: Math.sin(a) * R * 0.5, x2: Math.cos(a) * l1, y2: Math.sin(a) * l1, w: 1, en: false }); }
  } else if (kind === 'mirror') {
    const axis = imp.dirA, half = Math.ceil(nC / 2);
    for (let i = 0; i < half; i++) {
      const a = axis + 0.25 + (i / half) * (Math.PI - 0.5), L = R * (0.65 + 0.5 * r()), k = 3 + r.int(3);
      const A = mk(a, L, k, 1, 2, 1 + r.int(2), 0);
      const B = mirrorCrack(A, axis);
      cr.cracks.push(A, B);
    }
    cr.seam = { a: axis, len: R * 1.05 };
  } else if (kind === 'fracture') {
    // GOLD: straight angular fractures with short right-angled branches, broken octagonal rings (no wobble)
    for (let i = 0; i < nC; i++) cr.cracks.push(mk(rot0 + (i / nC) * TAU + (r() - 0.5) * 0.2, R * (0.7 + 0.4 * r()), 2 + r.int(2), 0.04, 1.8 * thick, 1 + r.int(2), 0));
    for (let q = 1; q <= 2 + (tn >= 2 ? 1 : 0); q++) {
      const rr = Rd * (1.4 + q * 0.7), rot = rot0 + q * 0.4;
      for (let i = 0; i < 8; i++) if (r() < 0.7) { const a1 = rot + (i / 8) * TAU, a2 = rot + ((i + 1) / 8) * TAU; cr.rings.push({ x1: Math.cos(a1) * rr, y1: Math.sin(a1) * rr, x2: Math.cos(a2) * rr, y2: Math.sin(a2) * rr, w: Math.max(1, 1.6 * thick - q * 0.3), en: r() < v.energyP }); }
    }
  } else if (kind === 'devour') {
    // THIEF: fractures that curl inward (each point turned about the centre by an angle growing with its distance), torn arcs
    for (let i = 0; i < nC; i++) {
      const a = rot0 + (i / nC) * TAU + (r() - 0.5) * 0.4, L = R * (0.6 + 0.5 * r()), k = 5 + r.int(3), sw = 0.9 + 0.5 * r();
      const c2 = mk(a, L, k, 0.6, 1.8 * thick, 1 + r.int(2), 0);
      const curl = (p) => { for (let j = 0; j < p.length; j += 2) { const rr = Math.hypot(p[j], p[j + 1]), th = Math.atan2(p[j + 1], p[j]) + sw * (rr / R); p[j] = Math.cos(th) * rr; p[j + 1] = Math.sin(th) * rr; } };
      curl(c2.pts); for (const b of c2.br) curl(b.pts);
      cr.cracks.push(c2);
    }
    for (let q = 0; q < 2; q++) { const rr = Rd * (1.6 + q * 0.9), a0 = r() * TAU; for (let i = 0; i < 5; i++) { if (r() < 0.35) continue; const s1 = a0 + (i / 5) * TAU, s2 = s1 + (TAU / 5) * (0.4 + 0.3 * r()); cr.rings.push({ arc: true, rr, a1: s1, a2: s2, w: 1, en: r() < v.energyP }); } }
  } else {
    // radial (neutral, jackpot, thick = giant, lightning = flash, air = phantom, cobalt = ace, meteor = star)
    const elec = kind === 'lightning' || kind === 'cobalt';
    const wob = (elec ? 1.3 : kind === 'air' ? 0.6 : kind === 'thick' ? 0.75 : 1) * Math.max(0.3, v.wobble || 1);
    const w0 = (kind === 'thick' ? 3.6 : kind === 'lightning' ? 1.3 : kind === 'cobalt' ? 2.2 : kind === 'air' ? 1 : 2) * (kind === 'thick' ? 1 : Math.min(1.2, thick));
    for (let i = 0; i < nC; i++) {
      const a = rot0 + (i / nC) * TAU + (r() - 0.5) * (TAU / nC) * 0.8, L = R * (0.62 + 0.55 * r()) * (0.85 + 0.15 * (i % 3));
      const k = elec ? 6 + r.int(4) : kind === 'thick' ? 3 + r.int(2) : 4 + r.int(3);
      cr.cracks.push(mk(a, L, k, wob, w0 * (0.7 + 0.5 * r()), kind === 'thick' ? 1 + r.int(2) : elec ? 2 + r.int(3) : 1 + r.int(3), 0));
    }
    // STAR: a glowing molten ring just outside the depression
    if (kind === 'meteor') { const rr = Rd * 1.25, a0 = r() * TAU; for (let i = 0; i < 6; i++) { if (r() < 0.25) continue; const s1 = a0 + (i / 6) * TAU, s2 = s1 + (TAU / 6) * 0.8; cr.rings.push({ arc: true, rr, a1: s1, a2: s2, w: 1, en: true }); } }
  }
  // 4. loose fragments: the first nLarge are where the flying fragments land (index-linked with the particles)
  const nLarge = Math.round(lerp(T.frag[0], T.frag[1], r()) * v.fragMul);
  imp.nLarge = nLarge;
  const total = nLarge + 6 + tn * 2;
  const sizeFt = (0.14 + 0.1 * tn) * v.fragSize * imp.D / 1.7;
  for (let i = 0; i < total; i++) {
    const a = r() * TAU, rr = Rd * (0.95 + 0.1 * r()) + (R * 0.95 - Rd) * Math.pow(r(), 0.8);
    const styled = r() < v.shapeP, shape = styled ? v.shape : mat.shapes[r.int(mat.shapes.length)];
    cr.frags.push({
      x: Math.cos(a) * rr, y: Math.sin(a) * rr, s: sizeFt * (0.55 + 0.9 * r()), rot: r() * TAU, shape, shade: r.int(mat.frag.length),
      gold: (v.gold || v.corrupt) && r() < 0.3, styled, big: i < nLarge,
    });
  }
  return cr;
}
function mirrorCrack(A, axis) {
  const ca = Math.cos(axis), sa = Math.sin(axis), refl = (x, y) => { const u = x * ca + y * sa, w = -x * sa + y * ca; return [ca * u + sa * w, sa * u - ca * w]; };
  const mp = (pts) => { const o = new Array(pts.length); for (let i = 0; i < pts.length; i += 2) { const q = refl(pts[i], pts[i + 1]); o[i] = q[0]; o[i + 1] = q[1]; } return o; };
  return { pts: mp(A.pts), w: A.w, en: A.en, br: A.br.map((b) => ({ pts: mp(b.pts), w: b.w })) };
}

// ---------------------------------------------------------------- opacities by age
// build-in 0..0.28 s (the crater opens), then everything only falls: the depression and the rim fade 40-97 % of the
// life, cracks 55-100 %, fragments 45-92 %, the energy dims by itself and is gone by 65 %
export function craterEnv(age, life, tn, out) {
  const o = out || {};
  const f = age / life;
  o.grow = 0.35 + 0.65 * easeOut(age / 0.28);
  const on = sstep(age / 0.07);
  o.dep = on * (1 - sstep((f - 0.4) / 0.57));
  o.crack = on * (1 - sstep((f - 0.55) / 0.45));
  o.frag = sstep((age - 0.18) / 0.4) * (1 - sstep((f - 0.45) / 0.47));
  const tau = 0.7 + 0.35 * tn;
  o.glow = Math.exp(-age / tau) * (1 - sstep((f - 0.3) / 0.35));
  o.hot = 1 - sstep(age / 0.2);                                      // the white-hot flash of every crack at the impact
  o.mass = o.dep * 3 + o.crack * 2 + o.frag * 1.5 + o.glow * 1;
  return o;
}

// ---------------------------------------------------------------- baking
const tint = (c, v, k) => mix(c, v.dark, k);
// Baked in four steps, one per call (one per frame while a crater is new) so the bang frame never carries the whole
// cost: 0 depression + rim, 1 fractures, 2 the white-hot and energy copies of the fractures, 3 loose fragments.
// all = true bakes everything now (a late joiner's first draw).
export function bakeCrater(cr, imp, PPF, detail, all = false) {
  let L = cr.layers;
  if (!L || L.detail !== detail) {
    const ext = cr.ext, hw = Math.ceil(ext * PPF) + 3, hh = Math.ceil(ext * PPF * GSQ) + 3, W = hw * 2 + 1, H = hh * 2 + 1;
    const mk = () => { const cv = mkCanvas(W, H), c = ctxOf(cv); return { cv, c }; };
    L = { hw, hh, W, H, detail, step: 0, dep: mk(), crack: mk(), frag: mk(), glow: mk(), hot: mk() };
    cr.layers = L;
    if (!L.dep.c) L.step = 4;
  }
  if (L.step >= 4) return L;
  const { hw, hh } = L;
  const { v, mat } = imp, d = detail;
  const PX = (x) => hw + x * PPF, PY = (y) => hh + y * PPF * GSQ;
  // ---- layer 1 + 2: depression and raised rim
  if (L.step === 0) {
    const c = L.dep.c, dep = cr.dep, n = dep.n, xs = new Float32Array(8 + n), ys = new Float32Array(8 + n);
    // a faint scorch halo
    c.globalAlpha = 0.22; c.fillStyle = tint(mat.depr[1], v, 0.3);
    for (let i = 0; i < n; i++) { xs[i] = PX(dep.x[i] * 1.75); ys[i] = PY(dep.y[i] * 1.75); }
    if (d >= 0.3) fillPoly(c, xs, ys, n);
    c.globalAlpha = 1;
    // rim slabs (exposed material, bright on the lit side)
    if (d >= 0.3) for (const s of cr.slabs) {
      const k = s.lit, col = k > 0.35 ? mat.edge : k > -0.2 ? mix(mat.edge, mat.edgeDark, 0.5) : mat.edgeDark;
      c.fillStyle = tint(col, v, 0.12);
      xs[0] = PX(s.x1); ys[0] = PY(s.y1); xs[1] = PX(s.x2); ys[1] = PY(s.y2); xs[2] = PX(s.x3 * (1 + s.spike * 0.3)); ys[2] = PY(s.y3 * (1 + s.spike * 0.3)); xs[3] = PX(s.x4 * (1 + s.spike * 0.3)); ys[3] = PY(s.y4 * (1 + s.spike * 0.3));
      fillPoly(c, xs, ys, 4);
      if (s.lit > 0.2) { c.fillStyle = lighten(mat.edge, 0.4); line(c, xs[3], ys[3], xs[2], ys[2], 1); }
    }
    // the depression: three nested shades, each shifted toward the shadowed (upper left) wall
    const shades = d >= 0.3 ? 3 : 1;
    for (let q = 0; q < shades; q++) {
      const sc = [1, 0.74, 0.46][q], sh = [0, 0.1, 0.2][q] * cr.Rd;
      c.fillStyle = tint(mat.depr[q], v, 0.3 + 0.1 * q);
      for (let i = 0; i < n; i++) { xs[i] = PX(dep.x[i] * sc + LIGHT.x * sh); ys[i] = PY(dep.y[i] * sc + LIGHT.y * sh); }
      fillPoly(c, xs, ys, n);
    }
    // the lit lower-right inner wall
    if (d >= 0.5) {
      c.fillStyle = tint(mat.edge, v, 0.35);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, am = dep.ang[i]; if (Math.cos(am) * LIGHT.x + Math.sin(am) * LIGHT.y < -0.45) line(c, PX(dep.x[i] * 0.93), PY(dep.y[i] * 0.93), PX(dep.x[j] * 0.93), PY(dep.y[j] * 0.93), 1); }
    }
    L.step = 1; if (!all) return L;
  }
  // ---- layer 3: radial fractures (+ hex / arc / ray extras), and the hot and energy copies of the same lines
  const strokeCrack = (c, cc, wMul, col, branches, tapered) => {
    const p = cc.pts, n = p.length / 2 - 1;
    for (let i = 0; i < n; i++) {
      const s = i / n, w = tapered ? Math.max(1, Math.round(cc.w * wMul * (1 - s * 0.85))) : Math.max(1, Math.round(cc.w * wMul));
      c.fillStyle = col; tline(c, PX(p[i * 2]), PY(p[i * 2 + 1]), PX(p[i * 2 + 2]), PY(p[i * 2 + 3]), w);
    }
    if (branches) for (const b of cc.br) {
      const q = b.pts, m = q.length / 2 - 1;
      for (let i = 0; i < m; i++) { c.fillStyle = col; tline(c, PX(q[i * 2]), PY(q[i * 2 + 1]), PX(q[i * 2 + 2]), PY(q[i * 2 + 3]), Math.max(1, Math.round(b.w * wMul * (1 - (i / m) * 0.7)))); }
    }
  };
  if (L.step === 1) {
    const c = L.crack.c, dark = tint(mat.crack, v, 0.35), lip = tint(mat.edge, v, 0.2);
    if (d >= 0.3) {
      for (const cc of cr.cracks) {
        // exposed lip, then the dark fracture on top
        if (d >= 0.7) { c.globalAlpha = 0.7; c.save?.(); c.translate?.(-1, -1); strokeCrack(c, cc, 1, lip, d >= 0.7, true); c.restore?.(); c.globalAlpha = 1; }
        strokeCrack(c, cc, 1, dark, d >= 0.5, true);
      }
      for (const rg of cr.rings) {
        c.fillStyle = dark;
        if (rg.arc) { const steps = Math.max(8, Math.ceil((rg.a2 - rg.a1) * rg.rr * PPF * 0.8)); let px = 0, py = 0; for (let i = 0; i <= steps; i++) { const a = rg.a1 + ((rg.a2 - rg.a1) * i) / steps, x = PX(Math.cos(a) * rg.rr), y = PY(Math.sin(a) * rg.rr); if (i) line(c, px, py, x, y, 1); px = x; py = y; } }
        else line(c, PX(rg.x1), PY(rg.y1), PX(rg.x2), PY(rg.y2), Math.max(1, Math.round(rg.w)));
      }
      if (cr.seam) { c.fillStyle = tint(imp.v.alt, v, 0.2); c.globalAlpha = 0.55; line(c, PX(-Math.cos(cr.seam.a) * cr.seam.len), PY(-Math.sin(cr.seam.a) * cr.seam.len), PX(Math.cos(cr.seam.a) * cr.seam.len), PY(Math.sin(cr.seam.a) * cr.seam.len), 1); c.globalAlpha = 1; }
    }
    L.step = 2; if (!all) return L;
  }
  if (L.step === 2) {
    // the white-hot copy (the first 0.2 s: every crack lights) and the energy copy (selected cracks, Style colour)
    const H2 = L.hot.c, G = L.glow.c;
    for (const cc of cr.cracks) {
      strokeCrack(H2, cc, 0.7, v.hot, d >= 0.5, true);
      if (cc.en) { strokeCrack(G, cc, 0.55, v.crackGlow || v.main, d >= 0.5, true); const p = cc.pts; for (let i = 2; i < p.length; i += 4) { G.fillStyle = v.hot; G.fillRect(Math.round(PX(p[i])), Math.round(PY(p[i + 1])), 1, 1); } }
    }
    for (const rg of cr.rings) if (rg.en) {
      G.fillStyle = v.crackGlow || v.main;
      if (rg.arc) { const steps = Math.max(8, Math.ceil((rg.a2 - rg.a1) * rg.rr * PPF * 0.8)); let px = 0, py = 0; for (let i = 0; i <= steps; i++) { const a = rg.a1 + ((rg.a2 - rg.a1) * i) / steps, x = PX(Math.cos(a) * rg.rr), y = PY(Math.sin(a) * rg.rr); if (i) line(G, px, py, x, y, 1); px = x; py = y; } }
      else line(G, PX(rg.x1), PY(rg.y1), PX(rg.x2), PY(rg.y2), 1);
    }
    L.step = 3; if (!all) return L;
  }
  // ---- layer 4: loose fragments with shadows
  if (L.step === 3 && d >= 0.5) {
    const c = L.frag.c, n = Math.min(cr.frags.length, d >= 0.9 ? 99 : 10);
    for (let i = 0; i < n; i++) {
      const f = cr.frags[i], s = Math.max(1.5, f.s * PPF), X = PX(f.x), Y = PY(f.y);
      c.globalAlpha = 0.4; c.fillStyle = '#000000'; fragShape(c, f.shape, X + 1, Y + 1.5, s, f.rot, null); c.globalAlpha = 1;
      const base = f.gold ? v.goldCol || v.main : f.styled && f.shape !== SH.PLANK ? (f.shape === SH.CHIP ? ['#d01818', '#22e978', '#7434c8', '#2a2a3a'][f.shade & 3] : v.main) : mat.frag[f.shade];
      c.fillStyle = base; fragShape(c, f.shape, X, Y, s, f.rot, lighten(base, 0.35)); c.fillStyle = base;
    }
  }
  L.step = 4;
  return L;
}

// ---------------------------------------------------------------- drawing
const ENV = {};
// camera transform set by the caller; (cx, cy) feet. o: { PPF, detail, flick (0..1 energy flicker), cut (0..1 forced fade) }
export function drawCrater(c, cr, imp, age, o) {
  const PPF = o.PPF;
  craterEnv(age, cr.life, imp.tn, ENV);
  const cut = o.cut == null ? 1 : o.cut;
  if (cut <= 0) return 0;
  const det = o.detail ?? 1;
  if (!cr.layers || cr.layers.detail !== det || cr.layers.step < 4) bakeCrater(cr, imp, PPF, det, !!o.bakeAll);
  const L = cr.layers, X = Math.round(imp.x * PPF), Y = Math.round(imp.y * PPF);
  const grow = ENV.grow, dw = Math.round(L.W * grow), dh = Math.round(L.H * grow), ox = X - (dw >> 1), oy = Y - (dh >> 1);
  const layer = (cv, a) => {
    a = qa(a * cut);
    if (a <= 0 || !cv) return;
    c.globalAlpha = a;
    if (grow >= 0.999) c.drawImage(cv, X - L.hw, Y - L.hh); else c.drawImage(cv, ox, oy, dw, dh);
  };
  const on = L.dep.c !== null;
  if (on) {
    layer(L.dep.cv, ENV.dep);
    layer(L.crack.cv, ENV.crack);
    layer(L.frag.cv, ENV.frag);
    // energy: a steady dim plus an intermittent pulse on the strongest dunks; the white-hot flash first
    const flick = o.flick == null ? 1 : o.flick;
    layer(L.glow.cv, ENV.glow * (imp.tn >= 2 ? 0.6 + 0.4 * flick : 1));
    if (ENV.hot > 0.02) { c.globalCompositeOperation = 'lighter'; layer(L.hot.cv, ENV.hot * (o.reducedFlash ? 0.35 : 1)); c.globalCompositeOperation = 'source-over'; }
  }
  c.globalAlpha = 1;
  return ENV.mass * cut;
}
export function disposeCrater(cr) { cr.layers = null; }
void hash01; void darken;
