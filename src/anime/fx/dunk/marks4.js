// fx/dunk/marks4.js - each Style's own animated impact marks (request 14 s.8, s.19): the shape and the TIMING of its
// pressure waves, its secondary pressure, its residual energy and its air burst. Analytic in the record's age (no
// state), whole pixels, flat alpha in eighths; shapes from fx/prim2d.js. waves.js calls these after the shared layers.
//
//   marksGround(c, rec, ag, age, PPF, k)   ag = seconds since the ground gave way (age - the Style's impact delay),
//                                          age = seconds since the rim contact; k = { flash, detail, motion }
//   marksAir(c, rec, ag, age, PPF, HZ, k)  the same, drawn over the players
// k.detail < 0.5 (low quality) keeps each Style's main shape and drops the minor extras.
import { hash01 } from '../prng.js';
import { disc, line, star4 } from '../raster.js';
import { TAU, GSQ, clamp, lerp, sstep, easeOut, qa } from './draw.js';
import { sring, taper, curvedFrag, seam, waveform, tendril, elastic, bolt2, digital, wisp, tl } from '../prim2d.js';

const H = (s, i) => hash01((s + Math.imul(i + 1, 7919)) | 0);
const win = (t, a, b) => t >= a && t < b;
// an expanding shaped ring: t0 / dur in seconds, r0 / r1 in R, w0 px; o = sring options + a (alpha), cols, w1
function expand(M, t, t0, dur, r0, r1, w0, o = {}) {
  const u = (t - t0) / dur;
  if (u < 0 || u >= 1) return 0;
  const c = M.c, e = o.ease ? o.ease(u) : easeOut(u), cols = o.cols || [M.v.hot, M.v.main, M.v.deep];
  c.globalAlpha = qa((o.a ?? 1) * (1 - sstep(u * 0.95)));
  c.fillStyle = u < 0.22 ? cols[0] : u < 0.6 ? cols[1] : cols[2];
  sring(c, o.x ?? M.X, o.y ?? M.Y, lerp(r0, r1, e) * M.Rp, { ...o, w: Math.max(1, Math.round(lerp(w0, o.w1 ?? 1, u))), seed: M.seed + (o.salt || 0) });
  return 1;
}
// spokes on the floor
function spokes(M, n, r0, r1, w, rot, sq = GSQ) {
  const c = M.c;
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU; tl(c, M.X + Math.cos(a) * r0 * M.Rp, M.Y + Math.sin(a) * r0 * M.Rp * sq, M.X + Math.cos(a) * r1 * M.Rp, M.Y + Math.sin(a) * r1 * M.Rp * sq, w); }
}
// a soft pressure disc on the floor (dark or coloured)
function pdisc(M, t, dur, r1, col, a) {
  const u = t / dur; if (u < 0 || u >= 1) return 0;
  const c = M.c, r = r1 * M.Rp * easeOut(u);
  c.globalAlpha = qa(a * (1 - u)); c.fillStyle = col; disc(c, M.X, M.Y, r, r * GSQ);
  return 1;
}
// the Style's secondary pressure events (cp.sec): a ring each, at its own time
function secRings(M, t, o = {}) {
  let n = 0;
  for (const s of M.v.cp?.sec || []) n += expand(M, t, s.at, 0.3 + 0.1 * s.s, 0.2, 1.4 * s.s, 4 * (s.w || 1), { jag: 0.06, gap: 0.08, ...o });
  return n;
}

// ---------------------------------------------------------------- ground marks
const G = {
  // STAR: a scorched streak behind the crater (the meteor's path) with embers that keep glowing in it
  star(M, t) {
    const { c, v } = M, L = M.Rp * 1.6, a = M.rec.dirA + Math.PI, w = M.Rp * 0.3, k = 1 - sstep((t - 0.6) / 1.4);
    if (k <= 0 || t < 0) return 0;
    c.globalAlpha = qa(0.375 * k); c.fillStyle = '#1a0a08';
    for (let i = 0; i < 6; i++) { const s0 = i / 6, s1 = (i + 1) / 6, ww = w * (1 - s0 * 0.75); tl(c, M.X + Math.cos(a) * L * s0, M.Y + Math.sin(a) * L * s0 * GSQ, M.X + Math.cos(a) * L * s1, M.Y + Math.sin(a) * L * s1 * GSQ, Math.max(1, Math.round(ww))); }
    if (M.k.detail > 0.3) for (let i = 0; i < 12; i++) {
      const s = H(M.seed, i), o = (H(M.seed, i + 40) - 0.5) * w * (1 - s), x = M.X + Math.cos(a) * L * s - Math.sin(a) * o, y = M.Y + (Math.sin(a) * L * s + Math.cos(a) * o) * GSQ;
      if (H(M.seed + ((t * 10) | 0), i) < 0.3) continue;
      c.globalAlpha = qa(k); c.fillStyle = i & 1 ? v.alt : v.main; c.fillRect(Math.round(x), Math.round(y), 1 + (i % 3 === 0 ? 1 : 0), 1);
    }
    return 1;
  },
  // GIANT: a very wide, shallow, slow compression of the whole floor
  giant(M, t) {
    if (t < 0 || t > 0.9) return 0;
    const { c, v } = M, u = t / 0.9, r = M.Rp * 2.3 * easeOut(u);
    c.globalAlpha = qa(0.28 * (1 - u)); c.fillStyle = v.dark; disc(c, M.X, M.Y, r, r * GSQ * 0.85);
    c.globalAlpha = qa(0.6 * (1 - u)); c.fillStyle = v.deep; sring(c, M.X, M.Y, r, { w: 2, jag: 0.03, sq: GSQ * 0.85 });
    return 1;
  },
  // EMPEROR: a calculated mark: three nested squares close on the point, four ticks fix it (no eye)
  emperor(M, t) {
    if (t < 0 || t > 0.5) return 0;
    const { c, v } = M, u = t / 0.5;
    c.fillStyle = v.alt;
    for (let q = 0; q < 3; q++) { const r = M.Rp * (1.3 - q * 0.32) * (1 - 0.75 * easeOut(clamp(u * 1.4 - q * 0.12, 0, 1))); c.globalAlpha = qa(0.9 * (1 - sstep((u - 0.6) / 0.4))); sring(c, M.X, M.Y, r, { sides: 4, rot: Math.PI / 4 + q * 0.12 * (1 - u), w: 1 }); }
    c.fillStyle = v.deep; c.globalAlpha = qa(1 - u); spokes(M, 4, 0.12, 0.38, 1, 0);
    return 1;
  },
  air(M, t) {
    let n = expand(M, t, 0, 0.22, 0.15, 1.75, 3, { cols: [M.v.hot, M.v.hot, M.v.main] });
    n += expand(M, t, 0.05, 0.24, 0.1, 1.3, 1, { cols: [M.v.main, M.v.main, M.v.deep], a: 0.8 });
    if (M.k.detail > 0.4 && win(t, 0, 0.3)) { const { c, v } = M, u = t / 0.3; c.globalAlpha = qa(0.85 * (1 - u)); c.fillStyle = v.hot; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + M.rot, r = M.Rp * (0.9 + 1.1 * easeOut(u)); curvedFrag(c, M.X, M.Y, r, a, 0.28, 2, GSQ); } }
    return n;
  },
  silver(M, t) {
    let n = pdisc(M, t, 0.32, 1.25, M.v.dark, 0.5);
    n += expand(M, t, 0, 0.42, 0.2, 1.45, 7, { w1: 2, jag: 0.05, cols: [M.v.hot, M.v.main, M.v.deep] });
    const s = M.v.cp.sec[0];
    n += pdisc(M, t - s.at, 0.3, 1.6, M.v.dark, 0.55);
    n += expand(M, t, s.at, 0.38, 0.4, 1.95, 8, { w1: 2, jag: 0.08, gap: 0.05, cols: ['#ffffff', M.v.main, M.v.deep] });
    if (win(t, s.at, s.at + 0.2)) { const { c, v } = M, u = (t - s.at) / 0.2; c.globalAlpha = qa(1 - u); c.fillStyle = v.alt; sring(c, M.X, M.Y, M.Rp * (0.5 + 0.4 * u), { w: 1, sides: 8, rot: M.rot }); }
    return n;
  },
  basketballgod(M, t) {
    let n = pdisc(M, t, 0.4, 1.4, M.v.dark, 0.35);
    n += expand(M, t, 0, 0.3, 0.2, 1.4, 5);
    n += expand(M, t, 0.1, 0.34, 0.3, 1.85, 4, { sides: 8, rot: M.rot, star: 0.86, salt: 3 });
    n += expand(M, t, 0.22, 0.42, 0.4, 2.35, 6, { jag: 0.1, gap: 0.06, salt: 7, cols: ['#ffffff', M.v.alt, M.v.deep] });
    if (M.k.detail > 0.4 && win(t, 0, 0.5)) { const { c, v } = M, u = t / 0.5; c.globalAlpha = qa(0.7 * (1 - u)); c.fillStyle = v.alt; spokes(M, 16, 0.5 + 0.8 * u, 0.9 + 1.4 * u, 1, M.rot); }
    return n;
  },
  honoredone(M, t, age) {
    const { c, v } = M, d = M.v.cp.delay;
    let n = 0;
    // the pull: a ring and streaks drawn INTO the point before the ground gives way
    if (age < d + 0.02) { const u = clamp(age / d, 0, 1); c.globalAlpha = qa(0.9); c.fillStyle = v.main; sring(c, M.X, M.Y, M.Rp * (1.6 - 1.45 * u * u), { w: 2 }); if (M.k.detail > 0.3) { c.fillStyle = v.hot; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + u * 2.2, r1 = M.Rp * (1.7 - 1.5 * u), r0 = r1 * 0.6; tl(c, M.X + Math.cos(a) * r1, M.Y + Math.sin(a) * r1 * GSQ, M.X + Math.cos(a + 0.4) * r0, M.Y + Math.sin(a + 0.4) * r0 * GSQ, 1); } } n++; }
    // then the push: a hard outward ring (purple core, red edge) and a distortion seam through the point
    n += expand(M, t, 0, 0.26, 0.1, 1.9, 5, { cols: [v.hot, v.deep, v.alt] });
    n += expand(M, t, 0.04, 0.3, 0.1, 1.5, 2, { cols: [v.main, v.main, v.deep], a: 0.8 });
    if (t >= -0.06 && t < 0.6) { const u = clamp((t + 0.06) / 0.6, 0, 1), sa = M.rec.dirA + Math.PI / 2, L = M.Rp * 1.6, open = Math.sin(Math.PI * u); c.globalAlpha = 1; seam(c, M.X - Math.cos(sa) * L, M.Y - Math.sin(sa) * L * GSQ, M.X + Math.cos(sa) * L, M.Y + Math.sin(sa) * L * GSQ, open, Math.max(3, M.Rp * 0.22), [v.hot, v.deep, '#05030c', v.main, v.dark], t, M.seed); n++; }
    return n;
  },
  curseking(M, t, age) {
    const { c, v } = M;
    let n = pdisc(M, t, 0.45, 1.2, v.dark, 0.45);
    // straight cut-lines across the point, one after another (40 ms apart), drawn in fast, white core then crimson
    const nc = 4 + M.rec.tn;
    for (let i = 0; i < nc; i++) {
      const t0 = i * 0.04, u = (age - t0) / 0.6; if (u < 0 || u >= 1) continue;
      const th = M.rot + (i / nc) * Math.PI + (H(M.seed, i) - 0.5) * 0.3, L = M.Rp * (1.5 + 0.5 * H(M.seed, i + 9)), dr = clamp((age - t0) / 0.05, 0, 1), off = (H(M.seed, i + 20) - 0.5) * M.Rp * 0.5;
      const ox = -Math.sin(th) * off, oy = Math.cos(th) * off * GSQ, ca = Math.cos(th), sa = Math.sin(th) * GSQ;
      const x0 = M.X + ox - ca * L, y0 = M.Y + oy - sa * L, x1 = x0 + ca * 2 * L * dr, y1 = y0 + sa * 2 * L * dr;
      c.globalAlpha = qa(1 - sstep(u)); c.fillStyle = v.deep; tl(c, x0, y0 + 1, x1, y1 + 1, 3);
      c.fillStyle = u < 0.15 ? '#ffffff' : v.main; tl(c, x0, y0, x1, y1, u < 0.3 ? 2 : 1);
      n++;
    }
    return n;
  },
  ninja(M, t) {
    if (t < 0 || t > 0.55) return 0;
    const { c, v } = M, u = t / 0.55;
    c.globalAlpha = qa(0.9 * (1 - sstep(u)));
    for (let i = 0; i < 6; i++) { const a0 = M.rot + (i / 6) * TAU + t * 9, r = M.Rp * (0.3 + 1.3 * easeOut(u)); c.fillStyle = i & 1 ? v.alt : v.main; curvedFrag(c, M.X, M.Y, r, a0, 1.3, 3, GSQ); c.fillStyle = v.hot; curvedFrag(c, M.X, M.Y, r * 0.8, a0 + 0.3, 0.8, 1, GSQ); }
    return 1;
  },
  popstar(M, t) {
    const { v } = M, beats = [0, ...v.cp.sec.map((s) => s.at)];
    let n = 0;
    beats.forEach((b, i) => { n += expand(M, t, b, 0.36, 0.2, 1.5 + 0.25 * i, 2, { wave: [0.1, 10, t * 18 + i], cols: [v.hot, i & 1 ? v.alt : v.main, v.deep], salt: i }); });
    return n;
  },
  luh(M, t) {
    const { c, v } = M, beats = [0, ...v.cp.sec.map((s) => s.at)];
    let n = 0, env = 0;
    beats.forEach((b, i) => { n += expand(M, t, b, 0.4, 0.25, 1.6 - 0.1 * i, 7 - i, { w1: 2, cols: [v.alt, v.main, v.deep], salt: i }); n += pdisc(M, t - b, 0.25, 1.1, v.dark, 0.4); const e = t - b; if (e >= 0 && e < 0.3) env = Math.max(env, 1 - e / 0.3); });
    // equaliser bars around the rim, height on the beat
    if (t >= 0 && t < 0.9 && M.k.detail > 0.3) { c.globalAlpha = qa(0.9 * (1 - t / 0.9)); for (let i = 0; i < 20; i++) { const a = M.rot + (i / 20) * TAU, h = (0.15 + 0.5 * env * (0.5 + 0.5 * H(M.seed + ((t * 12) | 0), i))) * M.Rp, r0 = M.Rp * 1.15; c.fillStyle = i & 1 ? v.main : v.alt; tl(c, M.X + Math.cos(a) * r0, M.Y + Math.sin(a) * r0 * GSQ, M.X + Math.cos(a) * (r0 + h), M.Y + Math.sin(a) * (r0 + h) * GSQ, 3); } n++; }
    return n;
  },
  cyber(M, t) {
    const { c, v } = M;
    let n = 0;
    for (let q = 0; q < 2; q++) {
      const t0 = q * 0.08, u = (t - t0) / 0.4; if (u < 0 || u >= 1) continue;
      const r = M.Rp * (0.3 + 1.6 * (Math.floor(easeOut(u) * 8) / 8)), a = qa(1 - u);         // the radius snaps in steps
      c.globalAlpha = qa(a * 0.75); c.fillStyle = v.main; sring(c, M.X - 2, M.Y, r, { sides: 4, rot: Math.PI / 4, w: 1, gap: 0.12, seed: M.seed + q });
      c.fillStyle = v.alt; sring(c, M.X + 2, M.Y, r, { sides: 4, rot: Math.PI / 4, w: 1, gap: 0.12, seed: M.seed + q });
      c.globalAlpha = a; c.fillStyle = v.hot; sring(c, M.X, M.Y, r, { sides: 4, rot: Math.PI / 4, w: 2, gap: 0.12, seed: M.seed + q });
      n++;
    }
    // electrical arcs between grid nodes
    if (win(t, 0, 0.45) && M.k.detail > 0.3) { const fr = (t * 30) | 0; c.globalAlpha = qa(1 - t / 0.45); for (let i = 0; i < 4; i++) { if (H(M.seed + fr, i) < 0.35) continue; const a1 = H(M.seed, i) * TAU, a2 = a1 + 0.6 + H(M.seed, i + 5), r1 = M.Rp * (0.6 + 0.8 * H(M.seed, i + 3)), r2 = M.Rp * (0.6 + 0.8 * H(M.seed, i + 7)); bolt2(c, M.X + Math.cos(a1) * r1, M.Y + Math.sin(a1) * r1 * GSQ, M.X + Math.cos(a2) * r2, M.Y + Math.sin(a2) * r2 * GSQ, M.seed + fr * 7 + i, 0.25, 1, [v.hot, v.main]); } n++; }
    return n;
  },
  spider(M, t) {
    if (t < 0 || t > 0.8) return 0;
    const { c, v } = M, u = t / 0.8, shoot = clamp(t / 0.1, 0, 1), n = 7;
    c.globalAlpha = qa(1 - sstep((u - 0.5) / 0.5));
    c.fillStyle = v.alt;
    const pts = [];
    for (let i = 0; i < n; i++) { const a = M.rot + (i / n) * TAU + (H(M.seed, i) - 0.5) * 0.4, r = M.Rp * (1.6 + 0.5 * H(M.seed, i + 3)) * shoot; const x = M.X + Math.cos(a) * r, y = M.Y + Math.sin(a) * r * GSQ; pts.push([x, y]); tl(c, M.X, M.Y, x, y, 1); }
    if (shoot >= 1) { c.fillStyle = v.main; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; for (const k of [0.45, 0.75]) { const ax = lerp(M.X, p[0], k), ay = lerp(M.Y, p[1], k), bx = lerp(M.X, q[0], k), by = lerp(M.Y, q[1], k), mx = lerp(M.X, (ax + bx) / 2, 0.92), my = lerp(M.Y, (ay + by) / 2, 0.92); tl(c, ax, ay, mx, my, 1); tl(c, mx, my, bx, by, 1); } } }
    return 1;
  },
  chrollo(M, t) {
    const { c, v } = M, fz = v.cp.freeze;
    let n = pdisc(M, t, 0.15, 1.0, v.dark, 0.5);
    // a ring that stops dead while time is held, leaving frozen echoes behind it, then goes on
    const te = t < fz[0] ? t : t < fz[1] ? fz[0] : t - (fz[1] - fz[0]);
    if (t >= 0 && te < 0.4) { const u = te / 0.4, r = M.Rp * (0.2 + 1.7 * easeOut(u)); c.globalAlpha = qa(1 - sstep(u)); c.fillStyle = t >= fz[0] && t < fz[1] ? v.hot : v.main; sring(c, M.X, M.Y, r, { w: 3, jag: 0.04, seed: M.seed }); n++; }
    if (t >= fz[0] && t < fz[1] + 0.3 && M.k.detail > 0.3) { const k = t < fz[1] ? 1 : 1 - (t - fz[1]) / 0.3; c.fillStyle = v.alt; for (const e of [0.35, 0.6, 0.85]) { c.globalAlpha = qa(0.7 * k * e); sring(c, M.X, M.Y, M.Rp * (0.2 + 1.7 * easeOut((fz[0] / 0.4) * e)), { w: 1, dash: 3 }); } n++; }
    return n;
  },
  vampire(M, t) {
    const { c, v } = M, fz = v.cp.freeze;
    let n = 0;
    if (t >= 0 && t < fz[0]) { const u = t / fz[0], r = M.Rp * 1.0 * easeOut(u); c.globalAlpha = 1; c.fillStyle = v.hot; sring(c, M.X, M.Y, r, { w: 3 }); n++; }
    else if (t >= fz[0] && t < fz[1]) { c.globalAlpha = 1; c.fillStyle = ((t * 20) | 0) & 1 ? v.main : v.hot; sring(c, M.X, M.Y, M.Rp, { w: 2, dash: 2 }); n++; }       // time stopped: the ring hangs
    else if (t >= fz[1] && t < fz[1] + 0.3) { const u = (t - fz[1]) / 0.3; c.globalAlpha = qa(1 - u); c.fillStyle = v.main; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r0 = M.Rp * (1 + 0.9 * easeOut(u)); tl(c, M.X + Math.cos(a) * r0, M.Y + Math.sin(a) * r0 * GSQ, M.X + Math.cos(a + 0.18) * r0, M.Y + Math.sin(a + 0.18) * r0 * GSQ, 2); } n++; }
    n += pdisc(M, t, 0.5, 1.1, v.deep, 0.3);
    return n;
  },
  kira(M, t, age) {
    const { c, v } = M, d = v.cp.delay;
    let n = 0;
    // the mark: a small diamond that blinks faster and faster, then the blast
    if (age < d) { const bl = Math.sin((age * age) * 160) > 0; c.globalAlpha = 1; c.fillStyle = bl ? v.main : v.hot; sring(c, M.X, M.Y, M.Rp * 0.28, { sides: 4, w: 1 }); if (bl) { c.fillStyle = v.alt; sring(c, M.X, M.Y, M.Rp * (0.4 + 0.5 * (age / d)), { w: 1, dash: 2 }); } n++; }
    n += pdisc(M, t, 0.35, 1.3, '#140406', 0.55);
    n += expand(M, t, 0, 0.3, 0.2, 1.75, 6, { jag: 0.12, cols: ['#ffffff', v.main, v.deep] });
    return n;
  },
  scarymonster(M, t, age) {
    const { c, v } = M, cr = M.rec.cr;
    let n = 0;
    // three stomps along the run-in, back to front, before the main hit
    (cr.pits || []).forEach((p, i) => { const t0 = (2 - i) * 0.05, u = (age - t0) / 0.25; if (u < 0 || u >= 1) return; const X = Math.round(M.rec.x * M.P + p.x * M.P), Y = Math.round(M.rec.y * M.P + p.y * M.P * GSQ); c.globalAlpha = qa(1 - u); c.fillStyle = v.main; sring(c, X, Y, p.r * M.P * (1 + 1.2 * easeOut(u)), { w: 2, jag: 0.1, seed: M.seed + i }); n++; });
    n += expand(M, t, 0, 0.34, 0.2, 1.7, 5, { bias: [M.rec.dirA, 0.5], jag: 0.1 });
    // the tail swipe: a bright arc sweeping round one side
    if (win(t, 0, 0.25)) { const u = t / 0.25, side = H(M.seed, 3) < 0.5 ? 1 : -1, a0 = M.rec.dirA + side * 0.4 - side * 1.1 + side * 2.2 * easeOut(u); c.globalAlpha = qa(1 - u * 0.6); c.fillStyle = v.main; curvedFrag(c, M.X, M.Y, M.Rp * 1.05, a0 - side * 1.1, side * 1.1, 4, GSQ); n++; }
    return n;
  },
  valentine(M, t) {
    const { c, v } = M;
    let n = expand(M, t, 0, 0.3, 0.2, 1.6, 3);
    // the duplicate: the same ring from a second point, a beat late (the other dimension)
    const ox = Math.cos(M.rot) * M.Rp * 0.7, oy = Math.sin(M.rot) * M.Rp * 0.7 * GSQ;
    n += expand(M, t, 0.06, 0.3, 0.2, 1.6, 3, { x: M.X + ox, y: M.Y + oy, a: 0.6, cols: [v.hot, v.alt, v.deep] });
    if (t >= 0 && t < 0.9 && M.k.detail > 0.3) { const u = t / 0.9, open = Math.sin(Math.PI * Math.min(1, u * 1.4)); for (let i = 0; i < 3; i++) { const a = M.rot + i * 2.1, r = M.Rp * 1.5, L = M.Rp * 0.5, x = M.X + Math.cos(a) * r, y = M.Y + Math.sin(a) * r * GSQ, ta = a + Math.PI / 2; seam(c, x - Math.cos(ta) * L, y - Math.sin(ta) * L * GSQ, x + Math.cos(ta) * L, y + Math.sin(ta) * L * GSQ, open, Math.max(3, M.Rp * 0.18), [v.hot, v.main, v.dark, v.alt, v.deep], t, M.seed + i); } n++; }
    return n;
  },
  judgement(M, t) {
    const { c, v } = M, rot = M.rec.dirA + Math.PI / 4;
    let n = pdisc(M, t, 0.4, 1.3, v.dark, 0.4);
    n += expand(M, t, 0, 0.34, 0.25, 1.6, 6, { sides: 4, rot, cols: ['#ffffff', v.main, v.deep] });
    n += secRings(M, t, { sides: 4, rot });
    if (t >= 0 && t < 0.7 && M.k.detail > 0.3) { const u = t / 0.7; c.globalAlpha = qa(0.8 * (1 - sstep(u))); c.fillStyle = v.alt; for (const k of [1.9, 2.4]) sring(c, M.X, M.Y, M.Rp * k * 0.55 * clamp(t / 0.12, 0, 1) + M.Rp * k * 0.45, { sides: 4, rot, w: 1, dash: 2 }); n++; }
    return n;
  },
  johnny(M, t) {
    if (t < 0 || t > 0.9) return 0;
    const { c, v } = M, u = t / 0.9, b = 0.3063, spin = t * 5;
    c.globalAlpha = qa(1 - sstep(u)); c.fillStyle = v.main;
    let px = M.X, py = M.Y;
    for (let i = 1; i <= 40; i++) { const th = (i / 40) * TAU * 1.8, r = M.Rp * 0.12 * Math.exp(b * th) * (0.6 + 0.4 * easeOut(u * 2)); const x = M.X + Math.cos(th + spin) * r, y = M.Y + Math.sin(th + spin) * r * GSQ; tl(c, px, py, x, y, i > 30 ? 2 : 1); px = x; py = y; }
    c.fillStyle = v.alt; sring(c, M.X, M.Y, M.Rp * 1.45, { w: 1, dash: 3, rot: -spin * 0.6, arc: [-spin * 0.6, -spin * 0.6 + TAU] });
    return 1;
  },
  dealer(M, t) {
    if (t < 0 || t > 0.5) return 0;
    const { c, v } = M, u = t / 0.5, open = easeOut(clamp(t / 0.15, 0, 1)), n = 7;
    c.globalAlpha = qa(1 - sstep(u));
    for (let i = 0; i < n; i++) { const a = M.rec.dirA + (i / (n - 1) - 0.5) * 1.7 * open, r = M.Rp * 1.7; c.fillStyle = i & 1 ? v.main : v.hot; tl(c, M.X, M.Y, M.X + Math.cos(a) * r, M.Y + Math.sin(a) * r * GSQ, 1); }
    return 1 + expand(M, t, 0, 0.3, 0.2, 1.3, 2, { sides: 4, rot: M.rec.dirA, cols: [v.hot, v.main, v.deep] });
  },
  eclipse(M, t) {
    if (t < 0 || t > 0.45) return 0;
    const { c, v } = M, u = t / 0.45;
    c.globalAlpha = qa(1 - sstep(u));
    for (const sg of [1, -1]) { const a0 = M.rec.dirA + Math.PI + sg * (0.3 + 2.4 * easeOut(u)); c.fillStyle = sg > 0 ? v.main : v.alt; curvedFrag(c, M.X, M.Y, M.Rp * (1.1 + 0.4 * u), a0 - sg * 1.2, sg * 1.2, 5, GSQ); c.fillStyle = v.hot; curvedFrag(c, M.X, M.Y, M.Rp * (1.0 + 0.4 * u), a0 - sg * 0.9, sg * 0.9, 1, GSQ); }
    return 1;
  },
  genius(M, t) {
    const { c, v } = M;
    let n = 0;
    for (const t0 of [0, ...v.cp.sec.map((s) => s.at)]) n += expand(M, t, t0, 0.32, 0.2, 1.8, 1, { dash: 1, cols: [v.hot, v.main, v.alt] });
    // projected paths: dotted parabolas to where the debris will land, a cross on each landing point
    if (t >= 0 && t < 0.8 && M.k.detail > 0.3) {
      const u = t / 0.8, draw = clamp(t / 0.2, 0, 1);
      c.globalAlpha = qa(0.9 * (1 - sstep((u - 0.5) / 0.5))); c.fillStyle = v.main;
      for (let i = 0; i < 4; i++) { const a = M.rot + (i / 4) * TAU + 0.4, L = M.Rp * (1.3 + 0.5 * H(M.seed, i)); for (let s = 0; s <= draw; s += 0.08) { const x = M.X + Math.cos(a) * L * s, y = M.Y + Math.sin(a) * L * s * GSQ - Math.sin(Math.PI * s) * M.Rp * 0.5; c.fillRect(Math.round(x), Math.round(y), 1, 1); } if (draw >= 1) { const x = M.X + Math.cos(a) * L, y = M.Y + Math.sin(a) * L * GSQ; c.fillStyle = v.alt; tl(c, x - 2, y - 2, x + 2, y + 2, 1); tl(c, x - 2, y + 2, x + 2, y - 2, 1); c.fillStyle = v.main; } }
      n++;
    }
    return n;
  },
  luka(M, t) {
    const mat = M.rec.mat;
    return expand(M, t, 0, 0.36, 0.2, 1.5, 2, { cols: [mat.dust[0], mat.dust[0], mat.dust[1]], a: 0.55, jag: 0.12, gap: 0.2 });
  },
  king(M, t) {
    let n = pdisc(M, t, 0.35, 1.2, M.v.dark, 0.35);
    const a = M.rec.dirA;
    n += expand(M, t, 0, 0.36, 0.2, 1.8, 6, { arc: [a - 1.6, a + 1.6], bias: [a, 0.4], cols: ['#ffffff', M.v.main, M.v.deep] });
    n += secRings(M, t, { arc: [a - 1.2, a + 1.2] });
    return n;
  },
  goat(M, t) {
    const { v } = M, a = M.rec.dirA;
    let n = expand(M, t, 0, 0.26, 0.2, 1.6, 3, { arc: [a - 1.3, a + 1.3], cols: [v.hot, v.main, v.main] });
    n += expand(M, t, 0.03, 0.26, 0.2, 1.4, 3, { arc: [a + Math.PI - 1.3, a + Math.PI + 1.3], cols: [v.hot, v.deep, v.deep], salt: 2 });
    return n;
  },
  alien(M, t) {
    const { c, v } = M;
    if (t < 0 || t > 0.9) return 0;
    const u = t / 0.9, k = 1 - sstep((u - 0.6) / 0.4);
    // the crop circle draws itself: arcs sweep round, the dots light one after another
    c.globalAlpha = qa(k); c.fillStyle = v.main;
    for (const [rr, t0] of [[1.0, 0], [0.7, 0.08]]) { const s = clamp((t - t0) / 0.25, 0, 1); if (s > 0) sring(c, M.X, M.Y, M.Rp * rr, { w: 1, arc: [M.rot, M.rot + TAU * s] }); }
    if (M.k.detail > 0.3) { const n = 10; for (let i = 0; i < n; i++) { if (t < 0.1 + i * 0.03) continue; const a = M.rot + (i / n) * TAU; c.fillStyle = v.alt; disc(c, M.X + Math.cos(a) * M.Rp * 0.64, M.Y + Math.sin(a) * M.Rp * 0.64 * GSQ, 1.5, 1.2); } }
    return 1;
  },
  kingnyc(M, t) {
    const { v } = M, a = M.rec.dirA + Math.PI / 2;
    let n = expand(M, t, 0, 0.32, 0.2, 1.8, 4, { arc: [a - 1.0, a + 1.0], cols: [v.hot, v.main, v.deep] });
    n += expand(M, t, 0.04, 0.32, 0.2, 1.8, 4, { arc: [a + Math.PI - 1.0, a + Math.PI + 1.0], cols: [v.hot, v.alt, v.dark], salt: 4 });
    return n;
  },
  joker(M, t, age) {
    const { c, v } = M;
    let n = 0;
    // a fake-out pop first (a tiny zigzag ring), then the real thing: a turning star
    if (age < 0.12) { const u = age / 0.12; c.globalAlpha = qa(1 - u); c.fillStyle = v.alt; sring(c, M.X, M.Y, M.Rp * (0.2 + 0.4 * u), { w: 1, jag: 0.35, seed: M.seed }); n++; }
    n += expand(M, t, 0, 0.36, 0.2, 1.7, 4, { sides: 5, star: 0.5, rot: M.rot + t * 4 });
    n += expand(M, t, 0.05, 0.3, 0.2, 1.3, 1, { jag: 0.3, cols: [v.alt, v.alt, v.main], salt: 5 });
    return n;
  },
  referee(M, t) {
    const { c, v } = M;
    // two short sharp rings (the two blasts of a whistle) and a line drawn straight across
    let n = expand(M, t, 0, 0.16, 0.2, 1.2, 2, { cols: ['#ffffff', v.main, v.dark] });
    n += secRings(M, t, { cols: ['#ffffff', v.dark, v.dark], dash: 2 });
    if (t >= 0 && t < 1.0) { const u = clamp(t / 0.12, 0, 1), a = M.rec.dirA + Math.PI / 2, L = M.Rp * 1.8; c.globalAlpha = qa(1 - sstep((t - 0.6) / 0.4)); c.fillStyle = v.main; tl(c, M.X - Math.cos(a) * L, M.Y - Math.sin(a) * L * GSQ, M.X - Math.cos(a) * L + Math.cos(a) * 2 * L * u, M.Y - Math.sin(a) * L * GSQ + Math.sin(a) * 2 * L * GSQ * u, 2); n++; }
    return n;
  },
  unclesam(M, t) {
    const { v } = M;
    let n = expand(M, t, 0, 0.34, 0.2, 1.7, 4, { sides: 5, star: 0.45, rot: M.rec.dirA - Math.PI / 2, cols: ['#ffffff', v.main, v.main] });
    n += expand(M, t, 0.07, 0.34, 0.2, 1.45, 3, { sides: 5, star: 0.45, rot: M.rec.dirA - Math.PI / 2 + Math.PI / 5, cols: ['#ffffff', v.deep, v.deep], salt: 2 });
    n += expand(M, t, 0.12, 0.3, 0.2, 1.95, 1, { dash: 2, cols: [v.alt, v.alt, v.alt], salt: 4 });
    return n;
  },
  lazyworker(M, t) {
    return expand(M, t, 0, 0.8, 0.2, 1.1, 1, { a: 0.55, ease: (u) => u * (2 - u) });
  },
  skarp(M, t) {
    const { c, v } = M;
    // an instant ring (already out at 30 ms), then white-hot arcs crawling between the fracture tips
    let n = expand(M, t, 0, 0.12, 1.2, 1.7, 2, { cols: ['#ffffff', '#ffffff', v.main], ease: (u) => u });
    if (t >= 0 && t < 0.7 && M.k.detail > 0.2) {
      const cr = M.rec.cr, fr = (t * 30) | 0, k = 1 - t / 0.7;
      c.globalAlpha = qa(k);
      for (let i = 0; i < cr.cracks.length; i++) { if (H(M.seed + fr, i) < 0.55) continue; const p = cr.cracks[i].pts, q = cr.cracks[(i + 1) % cr.cracks.length].pts, a = p.length - 2, b = q.length - 2; bolt2(c, M.X + p[a] * M.P, M.Y + p[a + 1] * M.P * GSQ, M.X + q[b] * M.P, M.Y + q[b + 1] * M.P * GSQ, M.seed + fr * 13 + i, 0.3, 1, ['#ffffff', v.main]); }
      n++;
    }
    return n;
  },
  chuck(M, t) {
    const { v } = M, a = M.rec.dirA;
    let n = expand(M, t, 0, 0.28, 0.2, 1.5, 4, { jag: 0.08 });
    // it bounces: two smaller rings further along the dunk
    v.cp.sec.forEach((s, i) => { const d = M.Rp * (0.9 + i * 0.7); n += expand(M, t, s.at, 0.22, 0.15, 1.5 * s.s, 3 * s.w, { x: M.X + Math.cos(a) * d, y: M.Y + Math.sin(a) * d * GSQ, salt: i }); });
    return n;
  },
  clutch(M, t) {
    const { c, v } = M;
    let n = expand(M, t, 0, 0.15, 0.2, 1.4, 2, { cols: ['#ffffff', v.main, v.deep] });
    if (win(t, 0, 0.3)) { const u = t / 0.3; c.globalAlpha = qa(1 - u); c.fillStyle = v.hot; spokes(M, 4, 0.2 + 0.6 * u, 0.6 + 1.0 * easeOut(u), 1, M.rec.dirA); n++; }
    return n;
  },
  quick(M, t) {
    const { c, v } = M, a = M.rec.dirA;
    let n = expand(M, t, 0, 0.26, 0.2, 1.4, 3, { bias: [a, 1.6], cols: [v.hot, v.main, v.deep] });
    if (win(t, 0, 0.35) && M.k.detail > 0.3) { const u = t / 0.35; c.globalAlpha = qa(1 - u); for (let i = 0; i < 9; i++) { const o = (H(M.seed, i) - 0.5) * M.Rp * 1.6, s = -1 + 3 * easeOut(u) + H(M.seed, i + 9) * 0.4, L = M.Rp * 0.8; const x0 = M.X + Math.cos(a) * M.Rp * s - Math.sin(a) * o, y0 = M.Y + (Math.sin(a) * M.Rp * s + Math.cos(a) * o) * GSQ; c.fillStyle = i & 1 ? v.alt : v.main; taper(c, x0, y0, x0 - Math.cos(a) * L, y0 - Math.sin(a) * L * GSQ, 2, 1); } n++; }
    return n;
  },
  fetch(M, t) {
    const { v } = M, side = H(M.seed, 2) < 0.5 ? 1 : -1, a = M.rec.dirA + side * Math.PI / 2;
    let n = expand(M, t, 0, 0.3, 0.2, 1.6, 4, { arc: [a - 1.4, a + 1.4], jag: 0.1 });
    n += expand(M, t, 0.05, 0.3, 0.1, 1.0, 1, { a: 0.7, jag: 0.2, cols: [v.alt, v.main, v.deep], salt: 3 });
    return n;
  },
  playmaker(M, t) {
    const { c, v } = M, cr = M.rec.cr;
    let n = expand(M, t, 0, 0.28, 0.2, 1.3, 2);
    // passes: a dashed line runs out to each route's end, a small ring where it is caught
    (cr.pits || []).forEach((p, i) => {
      const t0 = i * 0.03, s = clamp((t - t0) / 0.18, 0, 1); if (t < t0 || t > 0.9) return;
      const X = M.X + p.x * M.P, Y = M.Y + p.y * M.P * GSQ, k = 1 - sstep((t - 0.5) / 0.4);
      c.globalAlpha = qa(k); c.fillStyle = v.main;
      for (let q = 0; q < 10; q += 2) { const a0 = q / 10, a1 = Math.min(s, (q + 1) / 10); if (a0 > s) break; tl(c, lerp(M.X, X, a0), lerp(M.Y, Y, a0), lerp(M.X, X, a1), lerp(M.Y, Y, a1), 1); }
      if (s >= 1) { const u = clamp((t - t0 - 0.18) / 0.25, 0, 1); c.globalAlpha = qa(k * (1 - u)); c.fillStyle = v.alt; sring(c, X, Y, 2 + 5 * u, { w: 1 }); }
      n++;
    });
    return n;
  },
  izure(M, t) {
    const { v } = M;
    let n = 0;
    for (let i = 0; i < 3; i++) { const j = (H(M.seed, i) - 0.5) * 6, jy = (H(M.seed, i + 3) - 0.5) * 4; n += expand(M, t, i * 0.05, 0.2, 0.25 + 0.15 * i, 1.4 + 0.2 * i, 2, { x: M.X + j, y: M.Y + jy, dash: 2, cols: [v.hot, i & 1 ? v.alt : v.main, v.deep], salt: i }); }
    return n;
  },
  basketballunc(M, t, age) {
    const { c, v } = M;
    let n = 0;
    if (age < 0.2) { const u = age / 0.2; c.globalAlpha = qa(1 - u); c.fillStyle = v.hot; sring(c, M.X, M.Y, 2 + 6 * u, { w: 1 }); n++; }          // the cane taps first
    if (t >= 0 && t < 0.65) { const u = t / 0.65; c.globalAlpha = qa(0.85 * (1 - sstep(u))); c.fillStyle = u < 0.3 ? v.hot : v.main; sring(c, M.X, M.Y, M.Rp * (0.3 + 1.3 * easeOut(u)), { w: 3, wave: [0.06, 5, t * 9], seed: M.seed }); n++; }
    return n;
  },
  perfection(M, t) {
    if (t < 0 || t > 0.45) return 0;
    const { c, v } = M, u = t / 0.45, r = M.Rp * (0.4 + 1.2 * easeOut(u));
    c.globalAlpha = qa(1 - sstep(u));
    c.fillStyle = v.main; sring(c, M.X, M.Y, r, { sides: 3, rot: M.rot + u * 0.5, w: 1 }); sring(c, M.X, M.Y, r, { sides: 3, rot: M.rot + Math.PI + u * 0.5, w: 1 });
    c.fillStyle = v.alt; sring(c, M.X, M.Y, r * 1.08, { w: 1 });
    return 1;
  },
  tatlis(M, t) {
    return pdisc(M, t, 0.7, 1.35, M.v.dark, 0.55) + expand(M, t, 0, 0.55, 0.3, 1.7, 3, { gap: 0.45, jag: 0.15, cols: [M.v.main, M.v.deep, M.v.dark] });
  },
  psychic(M, t) {
    let n = 0;
    for (let i = 0; i < 3; i++) n += expand(M, t, i * 0.15, 0.55, 0.2, 1.3 + 0.2 * i, 1, { cols: [M.v.hot, M.v.main, M.v.deep], a: 0.85, salt: i });
    return n;
  },
  switcher(M, t) {
    const { v } = M, a = M.rec.dirA + Math.PI / 2, d = M.Rp * 0.55;
    let n = 0;
    for (const sg of [-1, 1]) n += expand(M, t, 0, 0.3, 0.15, 1.3, 3, { x: M.X + Math.cos(a) * d * sg, y: M.Y + Math.sin(a) * d * sg * GSQ, cols: [v.hot, sg > 0 ? v.main : v.alt, v.deep], salt: sg + 2 });
    // the swap: at the clap the two rings come back from the opposite sides
    const s = v.cp.sec[0];
    for (const sg of [-1, 1]) n += expand(M, t, s.at, 0.25, 0.1, 0.9, 2, { x: M.X - Math.cos(a) * d * sg, y: M.Y - Math.sin(a) * d * sg * GSQ, cols: [v.hot, sg > 0 ? v.main : v.alt, v.deep], salt: sg + 5 });
    return n;
  },
  ghost(M, t) {
    const { v } = M;
    // a phase ring: shows, drops out, comes back further out (it is not quite there)
    let n = expand(M, t, 0, 0.1, 0.2, 0.8, 2, { cols: [v.hot, v.main, v.main], a: 0.8 });
    n += expand(M, t, 0.2, 0.4, 0.9, 1.8, 2, { cols: [v.alt, v.main, v.deep], a: 0.7, gap: 0.2 });
    return n;
  },
  rubberman(M, t) {
    if (t < 0 || t > 0.8) return 0;
    const { c, v } = M, u = t / 0.8, r = M.Rp * (1.2 + 0.35 * Math.exp(-t * 5) * Math.sin(t * 24));      // the ring overshoots and rings like rubber
    c.globalAlpha = qa(1 - sstep(u)); c.fillStyle = u < 0.2 ? v.hot : v.main;
    sring(c, M.X, M.Y, r * easeOut(Math.min(1, t / 0.12)), { w: 3, wave: [0.05 * Math.exp(-t * 4), 7, t * 20] });
    return 1;
  },
  symbiote(M, t) {
    return pdisc(M, t, 0.8, 1.2, M.v.dark, 0.5) + expand(M, t, 0, 0.5, 0.3, 1.4, 4, { wave: [0.08, 6, t * 6], jag: 0.1, cols: [M.v.main, M.v.deep, M.v.dark] });
  },
  ghoul(M, t) {
    return pdisc(M, t, 0.5, 1.25, M.v.dark, 0.5) + expand(M, t, 0, 0.32, 0.25, 1.6, 4, { jag: 0.2, gap: 0.12, cols: [M.v.hot, M.v.main, M.v.dark] });
  },
};

// ---------------------------------------------------------------- air marks (over the players)
const A = {
  star(M, t) {
    if (t < 0 || t > 0.8 || M.k.detail < 0.2) return 0;
    const { c, v } = M, u = t / 0.8, a = M.rec.dirA + Math.PI, L = M.Rp * 2.1, fr = (t * 24) | 0;
    // flame tongues standing along the scorched streak
    for (let i = 0; i < 7; i++) {
      const s = 0.1 + (i / 7) * 0.9, x = M.X + Math.cos(a) * L * s, y = M.Y + Math.sin(a) * L * s * GSQ, h = (14 + 12 * H(M.seed + fr, i)) * (1 - s * 0.6) * (1 - u), lean = (H(M.seed + fr * 3, i) - 0.5) * 5;
      if (h < 2) continue;
      c.globalAlpha = qa(0.95 * (1 - u)); c.fillStyle = v.deep; taper(c, x, y, x + lean, y - h, 4, 1);
      c.fillStyle = v.main; taper(c, x, y - 1, x + lean * 0.8, y - h * 0.75, 2, 1); c.fillStyle = v.alt; tl(c, x, y - 1, x + lean * 0.4, y - h * 0.35, 1);
    }
    return 1;
  },
  air(M, t) {
    if (t < 0 || t > 0.55 || M.k.detail < 0.2) return 0;
    const { c, v } = M, u = t / 0.55;
    // two clean sweeping ribbons (red and white) rise round the impact and dissolve
    c.globalAlpha = qa(1 - sstep(u));
    for (const [sg, col] of [[1, v.main], [-1, v.hot]]) { const a0 = M.rot + (sg > 0 ? 0 : Math.PI) + sg * u * 2.4, r = M.Rp * (0.8 + 0.5 * u); c.fillStyle = col; curvedFrag(c, M.X, M.Y - 6 - 20 * easeOut(u), r, a0, sg * 1.9, 3, 0.45); }
    return 1;
  },
  silver(M, t) {
    const { c, v } = M;
    // overwhelming downward force: speed lines falling into the point, then a dark wedge at the slam
    if (t < -0.05 || t > 0.5) return 0;
    if (t < 0.12) { const u = clamp((t + 0.05) / 0.17, 0, 1); c.globalAlpha = qa(1 - u); c.fillStyle = v.hot; for (let i = 0; i < 10; i++) { const x = M.X + (H(M.seed, i) - 0.5) * M.Rp * 2.2, y0 = M.Y - 70 + 60 * u, L = 18 + 20 * H(M.seed, i + 4); taper(c, x, y0 + L, x, y0, 2, 1); } }
    const s = v.cp.sec[0], q = (t - s.at) / 0.2;
    if (q >= 0 && q < 1) { c.globalAlpha = qa(1 - q); c.fillStyle = v.alt; for (let i = 0; i < 6; i++) { const x = M.X + (i - 2.5) * M.Rp * 0.35, h = M.Rp * (0.7 - Math.abs(i - 2.5) * 0.15); taper(c, x, M.Y - h * 1.6, x, M.Y - 2, 1, 2); } }
    return 1;
  },
  basketballgod(M, t) {
    if (t < 0 || t > 0.7) return 0;
    const { c, v } = M, u = t / 0.7, H2 = 90 * easeOut(Math.min(1, u * 2.5)), w = Math.max(2, Math.round(M.Rp * 0.5 * (1 - u)));
    // a pillar of light (the debris pillar rides it)
    c.globalAlpha = qa(0.75 * (1 - u)); c.fillStyle = v.main; c.fillRect(Math.round(M.X - w / 2), Math.round(M.Y - H2), w, Math.round(H2));
    c.globalAlpha = qa(1 - u); c.fillStyle = v.hot; c.fillRect(Math.round(M.X - w / 6), Math.round(M.Y - H2), Math.max(1, Math.round(w / 3)), Math.round(H2));
    return 1;
  },
  curseking(M, t, age) {
    if (age > 0.3 || M.k.detail < 0.2) return 0;
    const { c, v } = M, u = age / 0.3;
    c.globalAlpha = qa(1 - u);
    for (let i = 0; i < 3; i++) { const a0 = M.rot + i * 2.1, r = M.Rp * (0.9 + 0.3 * i); c.fillStyle = i === 1 ? v.hot : v.main; curvedFrag(c, M.X, M.Y - 14 - i * 5, r, a0, 1.4, 3, 0.5); }
    return 1;
  },
  ninja(M, t, age) {
    if (age > 0.3) return 0;
    const { c, v } = M, u = age / 0.3;
    c.globalAlpha = qa(1 - u);
    for (let i = 0; i < 4; i++) { const r = 4 + 10 * u + i * 3; c.fillStyle = i & 1 ? v.main : v.alt; curvedFrag(c, M.X, M.Y - 10, r, age * 30 + i * 1.6, 2.2, 2, 0.8); }
    return 1;
  },
  popstar(M, t) {
    if (M.k.detail < 0.2) return 0;
    const { c, v } = M, beats = [0, ...v.cp.sec.map((s) => s.at)];
    let n = 0;
    beats.forEach((b, i) => { const u = (t - b) / 0.45; if (u < 0 || u >= 1) return; c.globalAlpha = qa(1 - u); for (let q = 0; q < 4; q++) { const a = M.rot + q * 1.57 + i * 0.6, r = M.Rp * (0.5 + 0.9 * u), x = M.X + Math.cos(a) * r, y = M.Y - 8 - 18 * u + Math.sin(a) * r * 0.4; c.fillStyle = q & 1 ? v.main : v.alt; waveform(c, x, y, 10, 2 + 2 * (1 - u), 1.5, t * 20 + q, 0, 1); } n++; });
    return n;
  },
  cyber(M, t, age) {
    if (age > 0.18) return 0;
    const { c, v } = M, u = age / 0.18;
    for (let i = 0; i < 5; i++) { const y = M.Y - 4 - i * 7, w = M.Rp * (1.5 - i * 0.2) * (0.6 + 0.6 * H(M.seed + ((age * 30) | 0), i)); c.globalAlpha = qa(0.85 * (1 - u)); digital(c, M.X + (H(M.seed, i) - 0.5) * 10, y, w, 2, age, M.seed + i, [v.hot, v.main, v.alt], 2); }
    return 1;
  },
  ghoul(M, t) {
    if (t < 0 || t > 0.75) return 0;
    const { c, v } = M, n = 7;
    // organic spikes erupt from the floor round the crater, curve, and draw back in
    for (let i = 0; i < n; i++) {
      const t0 = H(M.seed, i) * 0.06, u = (t - t0) / 0.45; if (u < 0 || u >= 1) continue;
      const rise = u < 0.12 ? easeOut(u / 0.12) : u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1, a = M.rot + (i / n) * TAU, r = M.Rp * (0.95 + 0.3 * H(M.seed, i + 3));
      const bx = M.X + Math.cos(a) * r, by = M.Y + Math.sin(a) * r * GSQ, h = M.Rp * (0.6 + 0.4 * H(M.seed, i + 5)) * rise, lean = Math.cos(a) * h * 0.45;
      c.globalAlpha = 1;
      tendril(c, bx, by, bx + lean, by - h, { w0: 4, w1: 1, bend: 0.2 * (i & 1 ? 1 : -1), tension: 1, extend: 1, t, amp: 0.6, segs: 7, seed: M.seed + i, cols: [v.dark, v.deep, v.main], rootR: 2 });
    }
    return 1;
  },
  symbiote(M, t) {
    if (t < 0 || t > 1.0) return 0;
    const { c, v } = M, n = 5;
    // living tendrils reach out of the crater edge, go taut, then pull back in
    for (let i = 0; i < n; i++) {
      const a = M.rot + (i / n) * TAU + 0.3, r = M.Rp * 0.9, bx = M.X + Math.cos(a) * r, by = M.Y + Math.sin(a) * r * GSQ;
      const ext = t < 0.22 ? easeOut(t / 0.22) : t > 0.62 ? Math.max(0, 1 - (t - 0.62) / 0.38) : 1, ten = t < 0.22 ? 0.2 : t < 0.5 ? 0.85 : 0.4;
      const tx = bx + Math.cos(a) * M.Rp * 1.1, ty = by + Math.sin(a) * M.Rp * 0.5 - M.Rp * (0.6 + 0.4 * H(M.seed, i));
      c.globalAlpha = 1;
      tendril(c, bx, by, tx, ty, { w0: 5, w1: 1, bend: 0.4 * (i & 1 ? 1 : -1), tension: ten, extend: ext, t, amp: 3, segs: 12, seed: M.seed + i, cols: [v.dark, v.deep, v.main], rootR: 3, barbs: false });
    }
    return 1;
  },
  tatlis(M, t) {
    if (t < 0 || t > 1.2 || M.k.detail < 0.2) return 0;
    const { c, v } = M, u = t / 1.2, fr = (t * 12) | 0;
    // shadow tongues stand up round the rim, sway slowly and sink
    for (let i = 0; i < 8; i++) {
      const a = M.rot + (i / 8) * TAU, r = M.Rp * 1.0, x = M.X + Math.cos(a) * r, y = M.Y + Math.sin(a) * r * GSQ, h = (16 + 14 * H(M.seed + fr, i)) * Math.sin(Math.PI * Math.min(1, u * 1.3)), lean = Math.sin(t * 3 + i) * 4;
      if (h < 2) continue;
      c.globalAlpha = qa(0.9); c.fillStyle = v.dark; taper(c, x, y, x + lean, y - h, 5, 1); c.fillStyle = v.deep; taper(c, x, y - 1, x + lean * 0.8, y - h * 0.7, 2, 1);
    }
    return 1;
  },
  judgement(M, t, age) {
    if (age > 0.16) return 0;
    const { c, v } = M, u = age / 0.16, fr = (age * 40) | 0;
    // the verdict: one bolt straight down onto the point
    c.globalAlpha = qa(1 - u); bolt2(c, M.X + (H(M.seed, 1) - 0.5) * 10, M.Y - 110, M.X, M.Y, M.seed + fr, 0.12, 2, ['#ffffff', v.main]);
    return 1;
  },
  alien(M, t, age) {
    if (age > 0.45) return 0;
    const { c, v } = M, u = age / 0.45, w = Math.max(2, Math.round(M.Rp * 0.7 * (1 - u * 0.5)));
    c.globalAlpha = qa(0.5 * (1 - u)); c.fillStyle = v.main; c.fillRect(Math.round(M.X - w / 2), Math.round(M.Y - 120), w, 120);
    c.globalAlpha = qa(0.9 * (1 - u)); c.fillStyle = v.alt; c.fillRect(Math.round(M.X - 1), Math.round(M.Y - 120), 2, 120);
    return 1;
  },
  dealer(M, t) {
    if (t < 0 || t > 0.7 || M.k.detail < 0.2) return 0;
    const { c, v } = M, a = M.rec.dirA + Math.PI / 2, L = M.Rp * 1.3, k = 1 - sstep((t - 0.4) / 0.3);
    // two pink elastic ribbons snap taut across the impact and ring
    c.globalAlpha = qa(k);
    for (const sg of [-1, 1]) { const ox = Math.cos(M.rec.dirA) * sg * M.Rp * 0.4, oy = Math.sin(M.rec.dirA) * sg * M.Rp * 0.4 * GSQ - 10; elastic(c, M.X + ox - Math.cos(a) * L, M.Y + oy - Math.sin(a) * L * GSQ, M.X + ox + Math.cos(a) * L, M.Y + oy + Math.sin(a) * L * GSQ, { t, k: 30, damp: 6, sag: 9, w: 3, rest: L * 1.6, cols: [v.deep, v.main] }); }
    return 1;
  },
  eclipse(M, t, age) {
    if (age > 0.25) return 0;
    const { c, v } = M, u = age / 0.25;
    c.globalAlpha = qa(1 - u); c.fillStyle = v.hot; curvedFrag(c, M.X, M.Y - 12, M.Rp * (1 + 0.3 * u), M.rec.dirA + Math.PI - 1.3 + u * 0.6, 2.6, 4, 0.45);
    return 1;
  },
  kira(M, t) {
    if (t < 0 || t > 0.3) return 0;
    const { c, v } = M, u = t / 0.3;
    // the detonation: a hot core and short blunt flame tongues
    c.globalAlpha = qa(1 - u); c.fillStyle = '#ffffff'; disc(c, M.X, M.Y - 6, M.Rp * 0.45 * (1 - u * 0.5), M.Rp * 0.35 * (1 - u * 0.5));
    c.fillStyle = v.main;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + M.rot, r = M.Rp * (0.3 + 0.9 * easeOut(u)); taper(c, M.X + Math.cos(a) * r * 0.4, M.Y - 6 + Math.sin(a) * r * 0.3, M.X + Math.cos(a) * r, M.Y - 6 + Math.sin(a) * r * 0.5 - 4, 4, 1); }
    return 1;
  },
  izure(M, t, age) {
    if (age > 0.22 || M.k.detail < 0.2) return 0;
    const { c, v } = M, fr = (age * 40) | 0;
    c.globalAlpha = qa(1 - age / 0.22);
    for (let i = 0; i < 6; i++) { if (H(M.seed + fr, i) < 0.4) continue; const x = M.X + (H(M.seed + fr, i + 7) - 0.5) * M.Rp * 2.4, y = M.Y - 4 - H(M.seed + fr, i + 3) * 26; c.fillStyle = i & 1 ? v.main : v.alt; c.fillRect(Math.round(x), Math.round(y), 6 + ((H(M.seed, i) * 8) | 0), 1); }
    return 1;
  },
  quick(M, t, age) {
    if (age > 0.3 || M.k.detail < 0.2) return 0;
    const { c, v } = M, a = M.rec.dirA, u = age / 0.3;
    c.globalAlpha = qa(1 - u);
    for (let i = 0; i < 5; i++) { const y = M.Y - 6 - i * 5, x = M.X + Math.cos(a) * M.Rp * (u * 2 - 0.5); c.fillStyle = i & 1 ? v.alt : v.hot; taper(c, x, y, x - Math.cos(a) * M.Rp * 1.6, y - Math.sin(a) * M.Rp * 0.6, 2, 1); }
    return 1;
  },
  goat(M, t, age) {
    if (age > 0.2) return 0;
    const { c, v } = M, u = age / 0.2;
    c.globalAlpha = qa(1 - u); c.fillStyle = v.main; curvedFrag(c, M.X, M.Y - 12, M.Rp * 0.8, M.rec.dirA - 2 + u, 2, 3, 0.5); c.fillStyle = v.deep; curvedFrag(c, M.X, M.Y - 12, M.Rp * 0.65, M.rec.dirA + 1.1 + u, 2, 2, 0.5);
    return 1;
  },
  psychic(M, t) {
    if (t < 0 || t > 0.9 || M.k.detail < 0.2) return 0;
    const { c, v } = M, u = t / 0.9;
    // a slow distortion ring hangs over the crater while the debris floats
    c.globalAlpha = qa(0.7 * Math.sin(Math.PI * u)); c.fillStyle = v.main; sring(c, M.X, M.Y - 16, M.Rp * 1.1, { w: 1, wave: [0.06, 5, t * 6], sq: 0.35 });
    c.fillStyle = v.alt; sring(c, M.X, M.Y - 22, M.Rp * 0.8, { w: 1, wave: [0.08, 4, -t * 7], sq: 0.35 });
    return 1;
  },
  switcher(M, t, age) {
    const s = M.v.cp.sec[0], u = (t - s.at) / 0.12;
    if (u < 0 || u >= 1) return 0;
    const { c, v } = M, a = M.rec.dirA + Math.PI / 2, d = M.Rp * 0.55;
    c.globalAlpha = qa(1 - u);
    for (const sg of [-1, 1]) { c.fillStyle = sg > 0 ? v.main : v.alt; star4(c, M.X + Math.cos(a) * d * sg, M.Y - 8 + Math.sin(a) * d * sg * GSQ, 5 * (1 - u) + 1); }
    void age;
    return 1;
  },
};

// shared light-weight frame state, one object reused
const M = { c: null, v: null, rec: null, X: 0, Y: 0, P: 1, Rp: 1, rot: 0, seed: 0, k: null };
function bind(c, rec, PPF, k) {
  M.c = c; M.v = rec.v; M.rec = rec; M.P = PPF; M.X = Math.round(rec.x * PPF); M.Y = Math.round(rec.y * PPF); M.Rp = rec.R * PPF; M.rot = rec.rot; M.seed = rec.seed | 0; M.k = k;
  return M;
}
export function marksGround(c, rec, ag, age, PPF, k) {
  const f = G[rec.v.k4];
  if (!f) return 0;
  const n = f(bind(c, rec, PPF, k), ag, age) || 0;
  c.globalAlpha = 1;
  return n;
}
export function marksAir(c, rec, ag, age, PPF, HZ, k) {
  const f = A[rec.v.k4];
  if (!f) return 0;
  const n = f(bind(c, rec, PPF, k), ag, age) || 0;
  c.globalAlpha = 1;
  void HZ;
  return n;
}
export const HAS_GROUND = Object.keys(G), HAS_AIR = Object.keys(A);
void line; void wisp;
