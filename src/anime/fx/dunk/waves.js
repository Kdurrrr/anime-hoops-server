// fx/dunk/waves.js - the shockwaves (directive 09 s.21), the impact ribbons (s.22.5) and each Style's own burst (s.26).
// Everything is an analytic function of (record, age): no per-wave state, so a wave is drawn right at any frame rate and
// on any client. Whole pixels, flat quantized alpha, no gradients.
//
//   drawGround(c, rec, age, PPF, k)   ground pass: the three waves (primary jagged ring, delayed pressure wave, ground
//                                     fracture wave with its dust streaks), a Style's floor marks (hex, rings, the
//                                     Emperor's nested squares), then a request-14 Style's own marks (marks4.js)
//   drawAir(c, rec, age, PPF, HZ, k)  air pass: the white-hot core flash, ribbons, bolts, glyphs, star bursts
//   k = { flash (reduced-flash scale 0..1), detail (0..1), motion (0..1) }
import { hash01 } from '../prng.js';
import { line, disc, star4, mix } from '../raster.js';
import { TAU, GSQ, clamp, lerp, sstep, easeOut, qa, glyphFlip, tline } from './draw.js';
import { marksGround, marksAir } from './marks4.js';

const HEXK = Math.cos(Math.PI / 6);
// radius multiplier of an N-gon at angle a (a regular hexagon: shape 'hex')
const hexR = (a, rot) => { const t = ((((a - rot) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6; return HEXK / Math.cos(t); };

// a closed jagged ring through n points; gaps leave it broken (a fracture, not a hoop)
function ring(c, X0, Y0, rpx, o) {
  const n = o.n, w = o.w, hex = o.hex, rot = o.rot || 0, seed = o.seed | 0;
  let px = 0, py = 0, first = true;
  for (let k = 0; k <= n; k++) {
    const a = rot + (k / n) * TAU, kk = k % n;
    let m = 1 + o.jag * (hash01(seed + kk * 977) * 2 - 1);
    if (hex) m *= hexR(a, rot);
    const bc = Math.cos(a - o.dirA), b = 1 + o.bias * (bc > 0 ? bc * bc : 0);
    const r = rpx * m * b, x = X0 + Math.cos(a) * r, y = Y0 + Math.sin(a) * r * GSQ;
    if (!first && !(o.gap > 0 && hash01(seed + kk * 31 + 7) < o.gap)) tline(c, px, py, x, y, w);
    px = x; py = y; first = false;
  }
}
// a 1 px ellipse outline
function ringAt(c, X, Y, rx, ry) { const n = Math.max(12, Math.round(rx * 1.5)); let px = X + rx, py = Y; for (let i = 1; i <= n; i++) { const a = (i / n) * TAU, x = X + Math.cos(a) * rx, y = Y + Math.sin(a) * ry; line(c, px, py, x, y, 1); px = x; py = y; } }
const col3 = (t, v) => (t < 0.22 ? v.hot : t < 0.6 ? v.main : v.deep);

// ---------------------------------------------------------------- ground
export function drawGround(c, rec, age0, PPF, k) {
  const v = rec.v, cp = v.cp, age = age0 - (cp ? cp.delay || 0 : 0);
  let drawn = 0;
  if (age >= 0) drawn += sharedGround(c, rec, age, PPF, k, !!v.own);
  if (v.k4) drawn += marksGround(c, rec, age, age0, PPF, k);
  c.globalAlpha = 1;
  return drawn;
}
function sharedGround(c, rec, age, PPF, k, own) {
  const v = rec.v, T = rec.T, R = rec.R, sh = v.shock, big = rec.tn;
  const X0 = Math.round(rec.x * PPF), Y0 = Math.round(rec.y * PPF);
  const dur1 = rec.shockDur, d2 = rec.shock2Delay, dur2 = rec.shock2Dur;
  const R1 = R * 1.6 * (rec.tn >= 3 ? 1.1 : 1), RP = rec.bias;
  const base = { dirA: rec.dirA, bias: RP, seed: rec.seed, n: 40, jag: 0.14, gap: 0.1, hex: false, rot: 0, w: 2 };
  let drawn = 0;
  // ---- primary wave: bright core, jagged edge, fast, thins as it grows
  const wave1 = (t0, scale, wMul, gold, cb = null) => {
    const t = (age - t0) / (cb ? dur1 / cb.speed : dur1);
    if (t < 0 || t >= 1) return;
    const e = easeOut(t), r = R1 * scale * e * PPF, a = 1 - sstep(t * 0.95);
    base.w = Math.max(1, Math.round((1 + 4 * (1 - t)) * wMul * (v.heavy ? 1.5 : 1)));
    base.n = sh === 'electric' ? 56 : sh === 'geometric' ? 8 : sh === 'flame' ? 48 : v.heavy ? 28 : 40; base.jag = sh === 'jagged' ? 0.13 : sh === 'electric' ? 0.3 : sh === 'heavy' ? 0.07 : sh === 'imperial' ? 0.03 : sh === 'hex' || sh === 'rings' || sh === 'geometric' ? 0 : sh === 'air' ? 0.05 : sh === 'flame' ? 0.2 : 0.1;
    base.hex = sh === 'hex'; base.rot = sh === 'hex' ? rec.rot + age * 1.2 : sh === 'geometric' ? rec.rot + age * 0.6 : 0; base.gap = sh === 'electric' ? 0.22 : sh === 'air' ? 0.3 : sh === 'geometric' ? 0.2 : sh === 'flame' || sh === 'inward' ? 0.14 : 0.08;
    if (cb) { base.n = 40; base.jag = 0.06; base.gap = 0.18; base.hex = false; base.rot = 0; }
    c.globalAlpha = qa(a * (sh === 'air' ? 0.8 : 1)); c.fillStyle = cb ? (t < 0.3 ? cb.hot : cb.col) : gold ? v.goldCol : col3(t, v);
    ring(c, X0, Y0, r, base);
    if (t < 0.5 && base.w >= 3) { c.globalAlpha = qa(a * 0.8); c.fillStyle = cb ? cb.hot : gold ? v.goldHot : v.hot; base.w = Math.max(1, base.w - 2); ring(c, X0, Y0, r * 0.97, base); }
    drawn++;
  };
  if (!own) wave1(0, 1, 1, false);
  if (sh === 'mirror' || v.gold) wave1(0.08, 0.92, 0.6, !!v.gold && sh !== 'mirror');     // Copycat: the second, mirrored ring (+80 ms); a borrowed dunk: a thin gold ring
  if (sh === 'rings') { wave1(0.045, 0.74, 0.5, false); wave1(0.09, 0.5, 0.4, false); }   // Sniper: precise concentric rings
  if (sh === 'heavy') { wave1(0.06, 1.18, 1.0, false); if (big >= 2) wave1(0.12, 1.4, 0.8, false); }   // Giant: several powerful waves
  if (sh === 'flame') wave1(0.05, 0.84, 0.8, false);                              // STAR: a second flame shockwave behind the first
  if (sh === 'geometric') wave1(0.07, 0.7, 0.6, false);                           // GOLD: an inner broken octagon
  if (v.corrupt) wave1(0.07, 0.9, 0.6, true);                                     // a stolen dunk: a thin dark-violet ring
  if (v.combo) wave1(0, v.combo.scale, 0.9, false, v.combo);                      // Phantom x Star: the partner's own wave, own speed
  // ---- secondary pressure wave: wider, softer, darker inside, delayed
  {
    const t = (age - d2) / dur2;
    if (t >= 0 && t < 1 && !own) {
      const e = easeOut(t), r = R1 * 1.38 * e * PPF, a = (1 - sstep(t)) * 0.5;
      base.n = 44; base.jag = 0.04; base.hex = sh === 'hex'; base.rot = sh === 'hex' ? rec.rot + Math.PI / 6 : 0;
      c.globalAlpha = qa(a * 0.8); c.fillStyle = '#000000'; base.w = Math.max(2, Math.round(3 * (1 - t) + 2)); base.gap = 0.4;
      ring(c, X0, Y0, r * 0.84, base);                                            // darker inner shading
      c.globalAlpha = qa(a); c.fillStyle = v.deep; base.w = Math.max(1, Math.round(3 * (1 - t))); base.gap = 0.25;
      ring(c, X0, Y0, r, base);
      if (big >= 2 || sh === 'rings') { c.globalAlpha = qa(a * 0.7); c.fillStyle = v.main; base.w = 1; base.gap = 0.5; ring(c, X0, Y0, r * 1.05, base); }
      drawn++;
    }
  }
  // ---- ground fracture wave: dust streaks run along the floor, longer along the dunk's direction
  {
    const t = (age - 0.02) / (0.5 * (v.cp ? v.cp.dustLife || 1 : 1));
    if (t >= 0 && t < 1 && k.detail > 0.1) {
      const n = Math.round((10 + 4 * big) * (0.4 + 0.6 * k.detail)), e = easeOut(t), rr = R * (0.45 + 1.5 * e);
      c.fillStyle = rec.mat.dust[0];
      for (let i = 0; i < n; i++) {
        const a = (i + hash01(rec.seed + i * 53)) / n * TAU, bc = Math.cos(a - rec.dirA), bb = 1 + rec.bias * (bc > 0 ? bc * bc : 0) * 0.8;
        const r0 = rr * bb, len = R * 0.22 * (1 - t) * (0.6 + hash01(rec.seed + i * 17)) * bb;
        c.globalAlpha = qa(0.55 * (1 - t));
        line(c, X0 + Math.cos(a) * r0 * PPF, Y0 + Math.sin(a) * r0 * PPF * GSQ, X0 + Math.cos(a) * (r0 - len) * PPF, Y0 + Math.sin(a) * (r0 - len) * PPF * GSQ, 1);
      }
      drawn++;
    }
  }
  // ---- a Style's floor marks
  const sa = rec.age0 + age;
  if (sh === 'imperial' && age < dur1 * 1.4) {                                   // EMPEROR: thin crimson lines radiate outward
    const t = age / (dur1 * 1.4), n = 24;
    c.fillStyle = v.deep; c.globalAlpha = qa(0.9 * (1 - t));
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + hash01(rec.seed + i) * 0.1, r0 = R1 * (0.35 + 0.9 * easeOut(t)) * PPF, r1 = r0 + R * PPF * (0.25 + 0.35 * hash01(rec.seed + i * 5)); line(c, X0 + Math.cos(a) * r0, Y0 + Math.sin(a) * r0 * GSQ, X0 + Math.cos(a) * r1, Y0 + Math.sin(a) * r1 * GSQ, 1); }
    drawn++;
  }
  if (v.star && age < 0.5 && k.detail > 0.3) {                                   // SNIPER: thin constellation spokes
    const t = age / 0.5, n = 12;
    c.fillStyle = v.main; c.globalAlpha = qa(0.8 * (1 - t));
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rec.rot, r1 = R * (0.5 + 1.2 * easeOut(t)) * PPF; line(c, X0 + Math.cos(a) * R * 0.3 * PPF, Y0 + Math.sin(a) * R * 0.3 * PPF * GSQ, X0 + Math.cos(a) * r1, Y0 + Math.sin(a) * r1 * GSQ, 1); star4(c, X0 + Math.cos(a) * r1, Y0 + Math.sin(a) * r1 * GSQ, 2); }
    drawn++;
  }
  if (v.heavy && age < 0.34) {                                                   // GIANT: a pressure disc pushes the floor down
    const t = age / 0.34;
    c.globalAlpha = qa(0.35 * (1 - t)); c.fillStyle = v.dark;
    disc(c, X0, Y0, R * 1.15 * PPF * easeOut(t), R * 1.15 * PPF * GSQ * easeOut(t));
    drawn++;
  }
  if (sh === 'inward' && age < 0.5) {                                            // THIEF: a ring collapses back into the crater
    const t = age / 0.5, r = R1 * 0.95 * (1 - easeOut(t)) * PPF;
    base.n = 36; base.jag = 0.16; base.gap = 0.3; base.hex = false; base.rot = 0; base.w = Math.max(1, Math.round(3 * (1 - t)));
    c.globalAlpha = qa(0.85 * (1 - t * 0.5)); c.fillStyle = t < 0.5 ? v.alt : v.deep; ring(c, X0, Y0, r, base);
    drawn++;
  }
  if (v.fracture && age < 0.7 && k.detail > 0.2) {                               // GOLD: broken geometric rings turn as they grow
    const t = age / 0.7, n = 8;
    c.fillStyle = v.alt;
    for (let q = 0; q < 2; q++) {
      const rr = R * (0.7 + 0.5 * q + 0.5 * easeOut(t)) * PPF, rot = rec.rot + (q ? -1 : 1) * age * 0.9;
      c.globalAlpha = qa(0.85 * (1 - t));
      for (let i = 0; i < n; i++) { if (hash01(rec.seed + q * 97 + i * 13) < 0.3) continue; const a1 = rot + (i / n) * TAU, a2 = a1 + (TAU / n) * 0.7; line(c, X0 + Math.cos(a1) * rr, Y0 + Math.sin(a1) * rr * GSQ, X0 + Math.cos(a2) * rr, Y0 + Math.sin(a2) * rr * GSQ, 1); }
    }
    drawn++;
  }
  if (v.auraBurst && age < 0.3) {                                                // ACE: a dark cobalt pressure disc under the burst
    const t = age / 0.3;
    c.globalAlpha = qa(0.4 * (1 - t)); c.fillStyle = v.dark;
    disc(c, X0, Y0, R * 0.9 * PPF * easeOut(t), R * 0.9 * PPF * GSQ * easeOut(t));
    drawn++;
  }
  if (v.corrupt && age < 0.6) {                                                  // a stolen dunk: dark, torn violet fragments of a ring
    const t = age / 0.6, rr = R * (0.6 + 0.8 * easeOut(t)) * PPF, n = 10;
    c.globalAlpha = qa(0.8 * (1 - t));
    for (let i = 0; i < n; i++) { if (hash01(rec.seed + i * 41 + 5) < 0.4) continue; const a1 = rec.rot + (i / n) * TAU, a2 = a1 + 0.25; c.fillStyle = i & 1 ? v.corruptEdge : v.goldCol; tline(c, X0 + Math.cos(a1) * rr, Y0 + Math.sin(a1) * rr * GSQ, X0 + Math.cos(a2) * rr, Y0 + Math.sin(a2) * rr * GSQ, 2); }
    drawn++;
  }
  if (v.gold && rec.cr.seam && age < 0.5) {                               // a borrowed dunk: a gold mirror line across the crater
    const t = age / 0.5, a = rec.dirA, L = R * 1.1 * PPF * easeOut(t * 1.4);
    c.globalAlpha = qa(0.8 * (1 - t)); c.fillStyle = v.goldCol; line(c, X0 - Math.cos(a) * L, Y0 - Math.sin(a) * L * GSQ, X0 + Math.cos(a) * L, Y0 + Math.sin(a) * L * GSQ, 1);
  }
  c.globalAlpha = 1;
  void sa; void mix; void lerp; void clamp;
  return drawn;
}

// ---------------------------------------------------------------- air
const BOLT = new Float32Array(32);
// the contact flash by its shape (request 14): a slit, a square, a cross, a ring, a small pop or a star; reduced-flash
// players get it at a third
function flash4(c, rec, age, X0, Y0, PPF, k) {
  const v = rec.v, f = v.cp.flash, dur = f === 'small' ? 0.08 : f === 'slit' ? 0.1 : 0.15, t = age / dur;
  if (t < 0 || t >= 1) return 0;
  const R = rec.R * PPF * (f === 'small' ? 0.5 : 1), a = (1 - t) * (k.flash < 1 ? 0.35 : 1) * rec.T.flash, y = Y0 - 6;
  c.globalAlpha = qa(a);
  if (f === 'slit') { const w = R * (1.2 + 1.2 * t), a2 = rec.dirA; c.fillStyle = v.main; tline(c, X0 - Math.cos(a2) * w, y - Math.sin(a2) * w * 0.5, X0 + Math.cos(a2) * w, y + Math.sin(a2) * w * 0.5, 4); c.fillStyle = '#ffffff'; tline(c, X0 - Math.cos(a2) * w * 0.8, y - Math.sin(a2) * w * 0.4, X0 + Math.cos(a2) * w * 0.8, y + Math.sin(a2) * w * 0.4, 2); }
  else if (f === 'square') { const h = Math.round(R * (0.35 + 0.45 * t)); c.fillStyle = v.main; c.fillRect(X0 - h, y - Math.round(h * 0.75), h * 2, Math.round(h * 1.5)); const h2 = Math.round(h * 0.55); c.fillStyle = '#ffffff'; c.fillRect(X0 - h2, y - Math.round(h2 * 0.75), h2 * 2, Math.round(h2 * 1.5)); }
  else if (f === 'cross') { const r = R * (0.6 + 0.9 * t); c.fillStyle = v.main; tline(c, X0 - r, y, X0 + r, y, 3); tline(c, X0, y - r * 0.8, X0, y + r * 0.8, 3); c.fillStyle = '#ffffff'; tline(c, X0 - r * 0.7, y, X0 + r * 0.7, y, 1); tline(c, X0, y - r * 0.6, X0, y + r * 0.6, 1); disc(c, X0, y, R * 0.18, R * 0.14); }
  else if (f === 'ring') { const r = R * (0.3 + 0.8 * t); c.fillStyle = v.main; ringAt(c, X0, y, r, r * 0.75); ringAt(c, X0, y, r + 1, r * 0.75 + 1); c.fillStyle = '#ffffff'; disc(c, X0, y, R * 0.12 * (1 - t), R * 0.1 * (1 - t)); }
  else if (f === 'star') { const r = R * (0.5 + 0.9 * t); c.fillStyle = v.main; disc(c, X0, y, r * 0.35, r * 0.27); c.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { const an = rec.rot + i * Math.PI / 4; tline(c, X0 - Math.cos(an) * r, y - Math.sin(an) * r * 0.75, X0 + Math.cos(an) * r, y + Math.sin(an) * r * 0.75, i & 1 ? 1 : 2); } }
  else { const r = R * (0.45 + 0.7 * t); c.fillStyle = v.main; c.globalAlpha = qa(a * 0.6); disc(c, X0, y, r, r * 0.75); c.fillStyle = v.hot; c.globalAlpha = qa(a); disc(c, X0, y, r * 0.62, r * 0.47); c.fillStyle = '#ffffff'; disc(c, X0, y, r * 0.3, r * 0.22); }
  return 1;
}
export function drawAir(c, rec, age0, PPF, HZ, k) {
  const v = rec.v, cp = v.cp, age = age0 - (cp ? cp.delay || 0 : 0);
  let drawn = 0;
  if (cp && v.own) { drawn += flash4(c, rec, age, Math.round(rec.x * PPF), Math.round(rec.y * PPF), PPF, k); if (age >= 0) drawn += sharedAir(c, rec, age, PPF, HZ, k, true); }
  else if (age >= 0) drawn += sharedAir(c, rec, age, PPF, HZ, k, false);
  if (v.k4) drawn += marksAir(c, rec, age, age0, PPF, HZ, k);
  c.globalAlpha = 1;
  return drawn;
}
function sharedAir(c, rec, age, PPF, HZ, k, own) {
  const v = rec.v, R = rec.R, X0 = Math.round(rec.x * PPF), Y0 = Math.round(rec.y * PPF);
  let drawn = 0;
  // ---- the white-hot core flash (the first ~0.14 s), hot into Style colour
  if (age < 0.16 && !own) {
    const t = age / 0.16, r = R * (0.45 + 0.7 * t) * PPF, a = (1 - t) * (k.flash < 1 ? 0.35 : 1) * rec.T.flash;
    c.fillStyle = v.main; c.globalAlpha = qa(a * 0.6); disc(c, X0, Y0 - 6, r, r * 0.75);
    c.fillStyle = v.hot; c.globalAlpha = qa(a); disc(c, X0, Y0 - 6, r * 0.62, r * 0.62 * 0.75);
    c.fillStyle = '#ffffff'; c.globalAlpha = qa(a); disc(c, X0, Y0 - 6, r * 0.3, r * 0.3 * 0.75);
    drawn++;
  }
  // ---- volume III bursts
  if (v.meteor && age < 0.22) {                                                  // STAR: the white-hot centre holds longer
    const t = age / 0.22, r = R * (0.3 + 0.35 * t) * PPF, a = (1 - t) * (k.flash < 1 ? 0.35 : 1) * rec.T.flash;
    c.fillStyle = '#ffffff'; c.globalAlpha = qa(a); disc(c, X0, Y0 - 4, r, r * 0.7);
    drawn++;
  }
  if (v.coreDark && age > 0.04 && age < 0.45) {                                  // GOLD: a dark centre ringed in gold
    const t = (age - 0.04) / 0.41, r = R * (0.35 + 0.15 * t) * PPF;
    c.globalAlpha = qa(0.85 * (1 - t)); c.fillStyle = v.dark; disc(c, X0, Y0 - 3, r, r * 0.7);
    c.fillStyle = v.alt; ringAt(c, X0, Y0 - 3, r, r * 0.7);
    drawn++;
  }
  if (v.auraBurst && age < 0.4 && k.detail > 0.2) {                             // ACE: a thick dark-blue aura burst (tongues)
    const t = age / 0.4, n = 12 + 2 * rec.tn, frame = Math.floor(age * 24);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + hash01(rec.seed + i * 7) * 0.4, rr = R * (0.35 + 0.6 * easeOut(t)) * PPF, h = (10 + 14 * hash01(rec.seed + i * 3 + frame)) * (1 - t) * (0.6 + 0.4 * rec.tn / 3);
      const x = X0 + Math.cos(a) * rr, y = Y0 + Math.sin(a) * rr * GSQ, lean = (hash01(rec.seed + i + frame * 5) - 0.5) * 6;
      c.globalAlpha = qa(0.9 * (1 - t)); c.fillStyle = v.dark; tline(c, x, y, x + lean, y - h, 3);
      c.fillStyle = v.deep; tline(c, x, y, x + lean * 0.8, y - h * 0.8, 2);
      c.fillStyle = v.main; tline(c, x, y - 1, x + lean * 0.6, y - h * 0.55, 1);
    }
    drawn++;
  }
  if (v.torn && age < 0.6 && k.detail > 0.2) {                                  // THIEF: torn shadow ribbons curl back in, a pale core
    const t = age / 0.6, n = 6 + rec.tn;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + hash01(rec.seed + i * 19) * 0.6, L = R * PPF * (1.3 - 0.9 * easeOut(t)), segs = 6;
      let px = X0 + Math.cos(a0) * L, py = Y0 - 4 + Math.sin(a0) * L * GSQ;
      for (let q = 1; q <= segs; q++) {
        if (hash01(rec.seed + i * 31 + q) < 0.25) continue;                       // torn: gaps along the ribbon
        const s = q / segs, th = a0 + s * 1.4, rr = L * (1 - s * 0.85), x = X0 + Math.cos(th) * rr, y = Y0 - 4 - Math.sin(Math.PI * s) * 6 + Math.sin(th) * rr * GSQ;
        c.globalAlpha = qa(0.85 * (1 - t)); c.fillStyle = q < 3 ? v.dark : q < 5 ? v.deep : v.main; tline(c, px, py, x, y, Math.max(1, Math.round(3 * (1 - s))));
        px = x; py = y;
      }
    }
    if (age < 0.25) { const q = age / 0.25; c.globalAlpha = qa(1 - q); c.fillStyle = v.hot; disc(c, X0, Y0 - 5, 2 + 2 * (1 - q), (2 + 2 * (1 - q)) * 0.7); }
    drawn++;
  }
  if (v.corrupt && age < 0.45) {                                                 // a stolen dunk: violet-black shards drawn inward
    const t = age / 0.45, n = 8;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rec.rot, rr = R * PPF * (1.2 - easeOut(t)), x = X0 + Math.cos(a) * rr, y = Y0 - 6 + Math.sin(a) * rr * GSQ; c.globalAlpha = qa(0.9 * (1 - t * 0.6)); c.fillStyle = i & 1 ? v.corruptDark : v.goldCol; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 2); c.fillStyle = v.goldHot; c.fillRect(Math.round(x), Math.round(y) - 1, 1, 1); }
    drawn++;
  }
  // ---- Style bursts
  if (v.star && age < 0.3) {                                                      // SNIPER: a star-shaped central burst
    const t = age / 0.3, r = R * PPF * 1.1 * easeOut(t), a = 1 - t;
    c.globalAlpha = qa(a); c.fillStyle = v.hot;
    line(c, X0 - r, Y0 - 6, X0 + r, Y0 - 6, 1); line(c, X0, Y0 - 6 - r * 0.9, X0, Y0 - 6 + r * 0.9, 1);
    c.fillStyle = v.main; line(c, X0 - r * 0.7, Y0 - 6 - r * 0.5, X0 + r * 0.7, Y0 - 6 + r * 0.5, 1); line(c, X0 - r * 0.7, Y0 - 6 + r * 0.5, X0 + r * 0.7, Y0 - 6 - r * 0.5, 1);
    if (r > 6) { c.fillStyle = v.hot; line(c, X0 - r * 0.3, Y0 - 6, X0 + r * 0.3, Y0 - 6, 3); line(c, X0, Y0 - 6 - r * 0.35, X0, Y0 - 6 + r * 0.35, 3); }
    drawn++;
  }
  if (v.glyphs && age < 0.85 && k.detail > 0.2) {                                 // JACKPOT: rotating gambling symbols fly out
    const t = age / 0.85, n = 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rec.rot, rr = R * (0.4 + 1.1 * easeOut(t)) * PPF, ht = 6 + Math.sin(Math.PI * t) * 26 * (0.6 + 0.4 * hash01(rec.seed + i));
      c.globalAlpha = qa(1 - sstep((t - 0.55) / 0.45)); c.fillStyle = i & 1 ? v.alt : v.main;
      glyphFlip(c, v.glyphs[i % v.glyphs.length], X0 + Math.cos(a) * rr, Y0 + Math.sin(a) * rr * GSQ - ht, 2, age * 14 + i);
    }
    // a brief card silhouette crossing the burst
    if (age < 0.25) { const q = age / 0.25; c.globalAlpha = qa(0.85 * (1 - q)); c.fillStyle = v.alt; for (let i = 0; i < 3; i++) { const a = rec.rot + i * 2.1, cx = X0 + Math.cos(a) * R * 0.5 * PPF * q, cy = Y0 - 10 + Math.sin(a) * R * 0.4 * PPF * q, hw = Math.max(1, Math.round(3 * Math.abs(Math.cos(age * 30 + i)))); c.fillRect(Math.round(cx) - hw, Math.round(cy) - 5, hw * 2, 10); } }
    drawn++;
  }
  if (v.bolts && age < 0.3) {                                                     // FLASH: bolts branch from the rim area across the floor
    const nb = 4 + Math.ceil(rec.tn / 2), frame = Math.floor(age * 30), life = 0.3;
    c.globalAlpha = qa(1 - age / life);
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * TAU + hash01(rec.seed + i * 11) * 0.8, L = R * PPF * (1.0 + 0.7 * hash01(rec.seed + i * 3)) * easeOut(Math.min(1, age / 0.1));
      const segs = 7, ca = Math.cos(a), sa = Math.sin(a);
      let px = X0, py = Y0 - 2;
      for (let q = 1; q <= segs; q++) {
        const s = q / segs, off = (hash01(rec.seed + i * 131 + q * 17 + frame * 977) - 0.5) * L * 0.2 * (1 - s * 0.4);
        const x = X0 + ca * L * s - sa * off, y = Y0 - 2 + (sa * L * s + ca * off) * GSQ;
        c.fillStyle = v.main; tline(c, px, py, x, y, 2);
        c.fillStyle = v.hot; tline(c, px, py, x, y, 1);
        if (q === 4 && rec.tn >= 1) { const ab = a + (hash01(rec.seed + i + frame) < 0.5 ? 0.7 : -0.7); c.fillStyle = v.main; line(c, x, y, x + Math.cos(ab) * L * 0.3, y + Math.sin(ab) * L * 0.3 * GSQ, 1); }
        px = x; py = y;
      }
    }
    drawn++;
  }
  if (v.mist && age < 0.12) {                                                     // PHANTOM: a bright compressed-air burst (the ring collapses, then bursts)
    const t = age / 0.12, r = R * PPF * (t < 0.4 ? 0.9 - 0.7 * (t / 0.4) : 0.2 + 1.3 * ((t - 0.4) / 0.6));
    c.globalAlpha = qa(0.9 * (1 - t * 0.6)); c.fillStyle = v.hot; line(c, X0 - r, Y0, X0 + r, Y0, 1); line(c, X0, Y0 - r * GSQ, X0, Y0 + r * GSQ, 1);
    drawn++;
  }
  if (v.gold && age < 0.35 && k.detail > 0.3) {                                   // COPYCAT overlay: mirrored gold glints either side of the axis
    const t = age / 0.35, a = rec.dirA, r = R * (0.5 + 0.9 * easeOut(t)) * PPF;
    c.globalAlpha = qa(0.9 * (1 - t)); c.fillStyle = v.goldCol;
    for (const sgn of [-1, 1]) star4(c, X0 + Math.cos(a + sgn * 1.2) * r, Y0 - 4 + Math.sin(a + sgn * 1.2) * r * GSQ, 3);
    drawn++;
  }
  // ---- impact ribbons (s.22.5): broad, tapered, curved, a Style colour gradient along the length
  const nr = rec.ribbons;
  if (nr > 0 && age < 0.7 && k.detail > 0.25) {
    const t = age / 0.7, grow = easeOut(Math.min(1, age / 0.22)), a = Math.pow(1 - t, 1.6);
    for (let i = 0; i < nr; i++) {
      const base = (i / nr) * TAU + hash01(rec.seed + i * 211) * 0.9, curv = (hash01(rec.seed + i * 29) - 0.5) * 2.4 * k.motion, L = R * PPF * (1.1 + 0.9 * hash01(rec.seed + i * 7)) * grow, w0 = 2 + rec.tn;
      let px = X0, py = Y0 - 4;
      const segs = 7;
      for (let q = 1; q <= segs; q++) {
        const s = q / segs, th = base + curv * s * grow, rr = L * s, x = X0 + Math.cos(th) * rr, y = Y0 - 4 - Math.sin(Math.PI * s) * 10 * grow + Math.sin(th) * rr * GSQ;
        c.globalAlpha = qa(a * (1 - s * 0.5)); c.fillStyle = s < 0.3 ? v.hot : s < 0.65 ? v.main : v.deep;
        tline(c, px, py, x, y, Math.max(1, Math.round(w0 * (1 - s))));
        px = x; py = y;
      }
    }
    drawn++;
  }
  c.globalAlpha = 1;
  void lerp; void clamp; void HZ;
  return drawn;
}
