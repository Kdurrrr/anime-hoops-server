// live/scripts/jackpot.js - JACKPOT's Awakening, "All In", with the real player.
// The idea: he puts everything on the table. The court goes dark, a felt ring draws itself under him, and chips, cards and
// dice are pulled in from all around into a pile that rides above his raised hand. A held beat with the pile shaking in
// the air and three reels of light spinning behind him. Then he slams it out: the whole pile is thrown across the floor
// with weight, spin and bounce. It shows the BET, never the outcome: the reels never land, no number, no word, no win.
// Reference (docs/research/cine-vfx-breakdown.md s.9, observed): props as flat opaque sprites (die, card), a beat per
// colour, a falling-props coda that lands in the world. Adapted: the props are real thrown objects with gravity, the felt,
// the pull-in, the pile and the reels are ours (the directive). Emerald and gold; no eyes, no portrait.
// (q14) Chips and dice only (cards are the Dealer's and the Joker's now). The six phases (3.6 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.45   wide on him and the rim ('pair:rim', z 0.8): the felt ring draws itself under him
//   ANTICIPATION  0.45 - 1.2 the scoops: two real steps (each foot planted kicks a few chips up off the felt), the hips
//                            swinging into each scoop; chips and dice pulled in from all round, sparks off his hands
//   ESCALATION    1.2 - 2.0  the pile rides up over his head and shakes; three reels of light spin behind him
//   CLIMAX        2.06       ALL IN: a hop, both feet down, the pile slammed out across the floor - and the felt under
//                            him becomes a ROULETTE WHEEL: emerald, black and one gold pocket spinning hard under the
//                            landing props, a white ball skittering round the rim the other way, ticking. It never
//                            lands: no number, no win. No flat silhouette frame and no radial lines.
//   AFTERMATH     2.4 - 3.2  the title; the wheel slowing, the ball still running; the camera opens on him and his man
//   RETURN        3.2 - 3.6  home
import { TAU, ev, sat, lerp, hsh, pick } from '../kit.js';
import { disc, line, diamond, tri } from '../../fx/raster.js';
import { stagePt } from './util.js';

const P = { core: '#fff6d0', hot: '#ffd84a', gold: '#e8a820', mid: '#1fd37a', deep: '#0b7a4a', dark: '#052a1b', ink: '#010d08', bright: '#ffd84a' };
const T_HOLD = 1.55, T_HIT = 2.06;
const JH = {};
const HOLD = 'hold';
const FACE = [[0, 0.3], [0.45, 0.05, 'io'], [1.6, 0], [T_HIT, 0.14, 'snap'], [2.7, 0, 'out3'], [3.6, 0]];
// the pile's height above the floor: cupped at the chest while he gathers, over his head from the hold on, down after the slam
const PZ = [[0, 4.2], [1.0, 4.6], [T_HOLD, 10.4, 'out3'], [T_HIT, 10.4], [T_HIT + 0.14, 4.2, 'in'], [3.6, 4.2]];
const pile = (C, T) => { const p = stagePt(C.R, 0.4, 0.25, ev(FACE, T, 0), { x: C.hx, y: C.hy }); return { x: p.x, y: p.y, z: ev(PZ, T, 4.2) }; };

// ---------------------------------------------------------------- props: flat, hard-edged casino objects (pixel sprites)
const CHIPS = [
  { face: '#ffd84a', edge: '#9c6a14', mark: '#fff6d0' },
  { face: '#1fd37a', edge: '#0b7a4a', mark: '#e4fff0' },
  { face: '#0d5c3c', edge: '#03261a', mark: '#ffd84a' },
  { face: '#f4eed6', edge: '#8e8660', mark: '#1fd37a' },
];
function chip(c, px, py, sz, ph, p) {
  px = Math.round(px); py = Math.round(py);
  const fl = Math.abs(Math.cos(ph)), ry = Math.max(1, Math.round(sz * 0.62 * fl));
  c.fillStyle = p.edge; disc(c, px, py + 1, sz, ry);
  c.fillStyle = p.face; disc(c, px, py, sz, ry);
  if (fl > 0.5 && sz >= 3) { c.fillStyle = p.mark; c.fillRect(px - sz + 1, py, 1, 1); c.fillRect(px + sz - 1, py, 1, 1); c.fillRect(px, py - ry + 1, 1, 1); }
}
function card(c, px, py, sz, ph) {
  const f = Math.cos(ph), w = Math.max(1, Math.round(Math.abs(f) * sz)), h = Math.round(sz * 1.45);
  const x = Math.round(px) - (w >> 1), y = Math.round(py) - (h >> 1);
  c.fillStyle = f >= 0 ? '#8e8660' : '#ffd84a'; c.fillRect(x, y, w, h);
  if (w >= 3) {
    c.fillStyle = f >= 0 ? '#f6f0dc' : '#0e9a5c'; c.fillRect(x + 1, y + 1, w - 2, h - 2);
    c.fillStyle = f >= 0 ? '#0b7a4a' : '#ffd84a'; c.fillRect(x + (w >> 1), y + (h >> 1), 1, 1);
    if (f >= 0) c.fillRect(x + 1, y + 1, 1, 1);
  }
}
function die(c, px, py, sz, ph) {
  const s = Math.max(4, Math.round(sz)), x = Math.round(px) - (s >> 1), y = Math.round(py) - (s >> 1), k = Math.floor((((ph / TAU) % 1) + 1) % 1 * 3);
  c.fillStyle = '#8e8660'; c.fillRect(x + 1, y + 1, s, s);
  c.fillStyle = '#f6f0dc'; c.fillRect(x, y, s, s);
  c.fillStyle = '#0b4a30'; c.fillRect(x + 1, y + 1, 1, 1);
  if (k >= 1) c.fillRect(x + s - 2, y + s - 2, 1, 1);
  if (k >= 2) c.fillRect(x + s - 2, y + 1, 1, 1);
  if (k === 0) c.fillRect(x + s - 2, y + s - 2, 1, 1);
}
// kind 0 chip, 1 card, 2 die
function prop(c, kind, ci, px, py, sz, ph, a) {
  c.globalAlpha = a;
  if (kind === 0) chip(c, px, py, sz, ph, CHIPS[ci & 3]);
  else if (kind === 1) card(c, px, py, sz + 1, ph);
  else die(c, px, py, sz + 1, ph);
  c.globalAlpha = 1;
}
const kindOf = (h, mix) => (h < mix[0] ? 0 : h < mix[0] + mix[1] ? 1 : 2);

// a thrown thing's height and how far it has really travelled: gravity, up to two bounces, then rest (as vfx.js)
const FL = [0, 0, 0];
function flight(z0, up, grav, tau, rest) {
  const t1 = (up + Math.sqrt(Math.max(0, up * up + 2 * grav * z0))) / grav;
  if (tau <= t1) { FL[0] = z0 + up * tau - 0.5 * grav * tau * tau; FL[1] = tau; FL[2] = 0; return FL; }
  const v1 = (grav * t1 - up) * rest, t2 = (2 * v1) / grav, a = tau - t1;
  if (a <= t2) { FL[0] = v1 * a - 0.5 * grav * a * a; FL[1] = t1 + a * 0.5; FL[2] = 1; return FL; }
  const v2 = v1 * rest, t3 = (2 * v2) / grav, b = a - t2;
  if (b <= t3) { FL[0] = v2 * b - 0.5 * grav * b * b; FL[1] = t1 + t2 * 0.5 + b * 0.22; FL[2] = 2; return FL; }
  FL[0] = 0; FL[1] = t1 + t2 * 0.5 + t3 * 0.22; FL[2] = 3; return FL;
}

// props THROWN out of a point: gravity, spin, up to two bounces, a shadow, then they lie where they land and fade late.
// { x, y, z, lt, n, seed, speed, up, grav, drag, rest, life, spin, mix: [chip, card, die], size, stagger, flutter }
function thrown(g, o) {
  const c = g.c, n = Math.max(4, Math.round(o.n * g.q));
  for (let i = 0; i < n; i++) {
    const h = (j) => hsh(o.seed, i, j), tau = o.lt - h(0) * (o.stagger || 0);
    if (tau < 0) continue;
    const life = pick(o.life, h(1)); if (tau > life) continue;
    const kind = kindOf(h(2), o.mix), a = h(3) * TAU, sp = pick(o.speed, h(4)), up = pick(o.up, h(5)), drag = o.drag ?? 1.3;
    const rest = kind === 1 ? o.rest * 0.5 : o.rest, F = flight(o.z, up, o.grav, tau, rest), th = F[1];
    const d = (sp * (1 - Math.exp(-drag * th))) / drag;
    let wx = o.x + Math.cos(a) * (0.3 + d), wy = o.y + Math.sin(a) * (0.2 + d) * 0.62;
    const z = Math.max(0, F[0]);
    if (o.flutter && z > 0.1) wx += Math.sin(tau * 7 + h(6) * TAU) * o.flutter;
    if ((g.pass === 'back') !== (wy < o.y)) continue;
    const u = tau / life, fade = u > 0.78 ? (1 - u) / 0.22 : 1;
    let ph = h(7) * TAU + (o.spin ?? 12) * (0.6 + h(8)) * th;
    if (F[2] === 3) ph = Math.round(ph / Math.PI) * Math.PI;                 // at rest: lying flat
    const px = g.X(wx), py = g.Y(wy, z), sz = pick(o.size, h(9));
    if (z > 0.15) { c.globalAlpha = 0.4 * fade; c.fillStyle = '#000000'; c.fillRect(Math.round(px) - 1, Math.round(g.Y(wy, 0)) + 1, Math.max(2, Math.round(sz)) + 1, 1); }
    prop(c, kind, (h(10) * 4) | 0, px, py, sz, ph, Math.min(1, fade));
    if (g.l && F[2] < 3 && F[2] > 0 && z < 0.25) { g.l.globalAlpha = 0.28; g.l.fillStyle = P.hot; g.l.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3); g.l.globalAlpha = 1; }
    g.counts.parts++;
  }
  c.globalAlpha = 1;
}

// props PULLED IN along spirals to the pile: each leaves a thin gold tail and arrives with a flick
function pull(g, o, C) {
  const c = g.c, n = Math.max(4, Math.round(o.n * g.q));
  for (let i = 0; i < n; i++) {
    const h = (j) => hsh(o.seed, i, j), born = h(9) * o.loop;
    if (o.lt < born) continue;
    const k = Math.floor((o.lt - born) / o.loop), tau = o.lt - born - k * o.loop;
    if (born + k * o.loop > o.until) continue;
    const sd = o.seed + k * 31, hh = (j) => hsh(sd, i, j), dur = pick(o.dur, hh(1));
    if (tau > dur) continue;
    const a0 = hh(2) * TAU, R = pick(o.r, hh(3)), z0 = pick(o.z0, hh(4)), sw = o.swirl * (hh(5) < 0.5 ? 1 : -1);
    const at = (tt) => {
      const e = Math.pow(tt / dur, 2.1), T1 = g.T - (tau - tt), tg = pile(C, T1), ang = a0 + sw * e, kk = 1 - e, wy = tg.y + Math.sin(ang) * R * kk * 0.62;
      return [g.X(tg.x + Math.cos(ang) * R * kk), g.Y(wy, lerp(z0, tg.z, e)), wy, tg.y];
    };
    const wy = at(tau);
    if ((g.pass === 'back') !== (wy[2] < wy[3])) continue;
    const p0 = at(Math.max(0, tau - 0.07)), u = tau / dur, kind = kindOf(hh(6), o.mix);
    c.globalAlpha = 0.55 * Math.min(1, u * 5); c.fillStyle = u > 0.7 ? P.core : P.gold; line(c, p0[0], p0[1], wy[0], wy[1], 1);
    prop(c, kind, (hh(10) * 4) | 0, wy[0], wy[1], lerp(3, 4.4, u), hh(7) * TAU + tau * 14, Math.min(1, u * 6));
    g.counts.parts++;
  }
  c.globalAlpha = 1;
}

// the pile: what has arrived, riding a small tilted ring above his raised hand
const SPIN = [[0.5, 0], [1.4, 6, 'lin'], [T_HIT, 8.6, 'out3']];
function orbit(g, C, T) {
  const c = g.c, n = Math.round(24 * sat((T - 0.62) / 0.9) * g.q) + (T > 0.7 ? 2 : 0), pl = pile(C, T), ph = ev(SPIN, T, 0), trem = T > T_HOLD && T < T_HIT ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + ph + (i % 3) * 0.6, r = 0.7 + (i % 5) * 0.26, wz = pl.z + Math.sin(a * 1.3 + i) * 0.4 + (i % 4) * 0.2 + trem * Math.sin(T * 47 + i * 3) * 0.05;
    const wx = pl.x + Math.cos(a) * r, wy = pl.y + Math.sin(a) * r * 0.45 + 0.05;
    if ((g.pass === 'back') !== (wy < pl.y)) continue;
    prop(c, i % 4 === 3 ? 2 : 0, i, g.X(wx), g.Y(wy, wz), 3 + (i % 3 === 0 ? 1 : 0), i * 1.7 + ph * 1.6, 1);
  }
  if (g.l && n > 2) g.glow(pl.x, pl.y, pl.z, 5 + n * 0.5, P.hot, 0.1 + 0.1 * sat((T - 1.2) / 0.5), 0.8, 2);
}

// a column of light made of stacked windows that keep scrolling: it flickers and spins and never lands on anything
function reel(g, o) {
  const c = g.c, px = Math.round(g.X(o.x)), base = Math.round(g.Y(o.y, 0)), FT = g.HZ * g.PPF, H = Math.round(o.h * FT), W = o.w, a = o.alpha;
  if (a <= 0.02) return;
  const slot = Math.floor(o.lt * 12), step = 9, span = H + step;
  c.globalAlpha = a * 0.42; c.fillStyle = P.gold; c.fillRect(px - 3, base - H, 1, H); c.fillRect(px + 3, base - H, 1, H);
  for (let k = 0; k < span / step + 1; k++) {
    const pos = (k * step + o.lt * o.speed) % span, v = pos / H;
    if (v > 1) continue;
    if (hsh(o.seed, k, 70 + slot) < 0.14) continue;
    const fade = v < 0.1 ? v / 0.1 : v > 0.62 ? (1 - v) / 0.38 : 1, h = hsh(o.seed, k, slot);
    c.globalAlpha = Math.min(1, a * fade);
    c.fillStyle = h < 0.16 ? '#ffffff' : h < 0.6 ? P.hot : h < 0.85 ? P.mid : P.deep;
    c.fillRect(px - (W >> 1), base - Math.round(pos) - 6, W, 6);
    if (h < 0.16) { c.fillStyle = P.core; c.fillRect(px, base - Math.round(pos) - 6, 1, 6); }
  }
  c.globalAlpha = 1;
  if (g.l) { g.l.globalAlpha = 0.1 * a; g.l.fillStyle = P.hot; g.l.fillRect(px - W - 2, base - H, W * 2 + 5, H); g.l.globalAlpha = 1; }
}

// ---------------------------------------------------------------- THE WHEEL: the felt becomes a roulette wheel at the slam
// 18 pockets (emerald and black, one gold) between an inner and an outer radius, spinning down from a hard start; gold
// frets between them, a gold rim, a dark bowl, a small hub with four spokes. Flat triangles and 1-px lines only.
const NPK = 18, WCOL = [P.deep, '#06120c'], SQW = 0.62;
const wheelRot = (lt) => 9.5 * (1 - Math.exp(-lt * 1.1)) / 1.1;              // radians, slowing
function wheel(g, x, y, R, lt, a) {
  const q = Math.round(a * 8) / 8;
  if (q <= 0) return;
  const c = g.c, cx = g.X(x), cy = g.Y(y, 0), PPF = g.PPF, rot = wheelRot(lt), r0 = R * 0.62, r1 = R * 0.92;
  const pt = (r, ang) => [cx + Math.cos(ang) * r * PPF, cy + Math.sin(ang) * r * PPF * SQW];
  g.pool({ x, y, r: R, col: '#020a06', alpha: 0.85 * q, dither: false });
  c.globalAlpha = q;
  for (let i = 0; i < NPK; i++) {
    const a0 = rot + (i / NPK) * TAU, a1 = rot + ((i + 1) / NPK) * TAU, A = pt(r0, a0), B = pt(r1, a0), Cc = pt(r1, a1), D = pt(r0, a1);
    c.fillStyle = i === 0 ? P.gold : WCOL[i & 1];
    tri(c, A[0], A[1], B[0], B[1], Cc[0], Cc[1]); tri(c, A[0], A[1], Cc[0], Cc[1], D[0], D[1]);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < NPK; i += 1) { const ang = rot + (i / NPK) * TAU; g.lineW(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0 * SQW, 0, x + Math.cos(ang) * r1, y + Math.sin(ang) * r1 * SQW, 0, P.gold, 1, q * 0.8); }
  g.ring({ x, y, r: r1, w: 1, col: P.hot, alpha: q, sq: SQW });
  g.ring({ x, y, r: R, w: 2, col: P.gold, alpha: q, sq: SQW });
  g.ring({ x, y, r: r0, w: 1, col: P.gold, alpha: q * 0.8, sq: SQW });
  for (let k = 0; k < 4; k++) { const ang = -rot * 0.6 + k * TAU / 4; g.lineW(x, y, 0.1, x + Math.cos(ang) * r0 * 0.7, y + Math.sin(ang) * r0 * 0.7 * SQW, 0.1, P.hot, 1, q); }
  g.ring({ x, y, r: 0.5, w: 1, col: P.core, alpha: q, kind: 'poly', n: 8, rot: -rot * 0.6, sq: SQW });
}
// the ball: white, a shadow, running round just inside the rim the other way, hopping on the frets; it never settles
function rBall(g, x, y, R, lt, a) {
  if (a <= 0.02) return;
  const c = g.c, ang = -wheelRot(lt) * 1.4 + 0.7, rr = R * (0.97 - 0.05 * Math.abs(Math.sin(lt * 23))), z = 0.35 * Math.abs(Math.sin(lt * 17));
  const wx = x + Math.cos(ang) * rr, wy = y + Math.sin(ang) * rr * SQW, px = Math.round(g.X(wx)), py = Math.round(g.Y(wy, z)), sy = Math.round(g.Y(wy, 0));
  c.globalAlpha = Math.round(a * 0.6 * 8) / 8; c.fillStyle = '#000000'; c.fillRect(px - 1, sy + 1, 3, 1);
  c.globalAlpha = Math.round(a * 8) / 8; c.fillStyle = '#d8e8e0'; c.fillRect(px - 1, py - 1, 3, 3); c.fillStyle = '#ffffff'; c.fillRect(px - 1, py - 1, 2, 2);
  c.globalAlpha = 1;
  if (g.l) { g.l.globalAlpha = 0.3 * a; g.l.fillStyle = '#ffffff'; g.l.fillRect(px - 2, py - 2, 5, 5); g.l.globalAlpha = 1; }
}
// the ultimate's drawings (live/ult.js KITS.jackpot reads them through SCRIPTS.jackpot.ultDraw)
const ULT = { wheel, ball: rBall, thrown, prop };

const REELS = [[-6.6, 62, 1], [0.2, 96, 2], [6.6, 78, 3]];
const reelA = (lt) => sat(lt / 0.45) * (1 - sat((lt - 1.55) / 0.35));        // up before the hold, flickering to the end, gone

export default {
  id: 'jackpot', name: 'jackpot.allIn', dur: 3.6, tail: 2.8, pal: P, ultDraw: ULT,
  title: { t: 2.45, d: 0.95, text: 'ALL IN', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.mid },

  // ---------------------------------------------------------------- the body: scoop, scoop, up over the head, hold, slam
  body: {
    face: FACE,
    crouch: [[0, 0.1], [0.25, 0.4, 'io'], [0.6, 0.28], [0.95, 0.5, 'io'], [1.35, 0.18, 'out3'], [T_HOLD, 0.04, 'io'], [1.96, 0.05], [T_HIT, 0.74, 'snap'], [2.5, 0.52], [2.95, 0.14, 'back'], [3.6, 0.1]],
    lf: [[0, 0], [0.3, 0.22, 'io'], [0.95, 0.3], [1.4, -0.15, 'out3'], [1.96, -0.22, 'io'], [T_HIT, 0.55, 'snap'], [2.6, 0.2], [3.0, -0.05, 'back'], [3.6, 0]],
    nod: [[0, 0.3], [0.4, 0.55], [0.95, 0.7], [1.4, -0.1, 'out3'], [1.96, -0.3, 'io'], [T_HIT, 0.8, 'snap'], [2.6, 0.3], [3.6, 0.1]],
    twist: [[0, 0], [0.95, 0.14, 'io'], [1.96, -0.26, 'io'], [T_HIT, 0.3, 'snap'], [2.7, 0, 'out3']],
    lr: [[0, 0], [1.96, 0.08, 'io'], [T_HIT, -0.12, 'snap'], [2.7, 0, 'out3']],
    wide: [[0, 0], [0.4, 0.3], [1.4, 0.2], [T_HIT, 0.48, 'snap'], [3.2, 0.3], [3.6, 0]],
    jit: [[0, 0], [T_HOLD, 0], [T_HOLD + 0.01, 0.03, HOLD], [2.0, 0.03], [2.01, 0, HOLD], [3.6, 0]],
    // a small hop on the last beat of the hold: the toss of someone who has decided
    lift: [[0, 0], [1.86, 0], [1.99, 0.42, 'out'], [T_HIT, 0, 'in3'], [3.6, 0]],
    hS: [[0, [0.2, 0.5, -1.9]], [0.25, [0.25, 1.55, -1.3], 'out3'], [0.6, [0.95, 0.35, -0.75], 'io'], [0.86, [0.2, 1.6, -0.9], 'io'], [1.2, [0.85, 0.45, -0.25], 'io'], [T_HOLD, [0.5, 0.2, 2.35], 'out3'], [1.97, [0.52, 0.22, 2.5]], [T_HIT, [1.05, 0.35, -1.45], 'snap'], [2.5, [0.8, 0.8, -1.6], 'out3'], [3.1, [0.4, 0.7, -1.8], 'io'], [3.6, [0.2, 0.5, -1.9]]],
    hW: [[0, [0.2, 0.5, -1.9]], [0.28, [0.2, 1.5, -1.25], 'out3'], [0.63, [0.9, 0.3, -0.8], 'io'], [0.9, [0.15, 1.55, -0.95], 'io'], [1.22, [0.8, 0.4, -0.3], 'io'], [T_HOLD + 0.04, [0.4, 0.25, 2.2], 'out3'], [1.97, [0.42, 0.28, 2.3]], [T_HIT, [0.6, 1.5, -0.7], 'snap'], [2.5, [0.5, 1.3, -1.4], 'out3'], [3.1, [0.35, 0.8, -1.7], 'io'], [3.6, [0.2, 0.5, -1.9]]],
    // the hips swing into each scoop (left, right, left, right), settle under the pile, and drive the slam
    hip: [[0, 0], [0.25, 0.3, 'io'], [0.6, -0.32, 'io'], [0.86, 0.32, 'io'], [1.2, -0.3, 'io'], [T_HOLD, 0, 'io'], [1.96, -0.18, 'io'], [T_HIT, 0.36, 'snap'], [2.7, 0, 'out3']], hipFollow: 0.7,
    pS: [[0, 1]], pW: [[0, 1]],
    // a step into each side's scoop: the weak foot (down at 0.6), the strong foot (down at 0.92); the hop lands both
    fS: [[0, [0.05, 0.5, 0]], [0.3, [0.12, 0.82, 0], 'io'], [0.8, [0.12, 0.82, 0]], [0.86, [0.22, 0.86, 0.26], 'out'], [0.92, [0.14, 0.9, 0], 'in'], [3.3, [0.14, 0.9, 0], 'io'], [3.6, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.3, [-0.1, 0.82, 0], 'io'], [0.48, [-0.1, 0.82, 0]], [0.54, [-0.2, 0.86, 0.26], 'out'], [0.6, [-0.14, 0.9, 0], 'in'], [3.3, [-0.14, 0.9, 0], 'io'], [3.6, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.25, 1], [3.3, 1], [3.6, 0]], fWon: [[0, 0], [0.25, 1], [3.3, 1], [3.6, 0]],
  },

  // ---------------------------------------------------------------- the camera: a playful dolly with a little roll
  lens: {
    z: [[0, 1], [0.22, 0.8, 'crit'], [0.45, 0.82], [0.8, 1.42, 'push'], [1.0, 1.5, 'io'], [T_HOLD, 1.7, 'io'], [1.97, 1.78], [T_HIT, 1.4, 'snap'], [2.6, 1.3, 'out3'], [2.85, 1.12, 'crit'], [3.2, 1.1], [3.54, 1, 'io']],
    target: [[0, 'hero'], [0.22, 'pair:rim', 'crit'], [0.45, 'pair:rim'], [0.8, 'hero', 'io'], [2.6, 'hero'], [2.85, 'pair:defender', 'crit'], [3.2, 'pair:defender'], [3.5, 'hero', 'io']],
    ox: [[0, 0], [0.45, 0], [0.95, 0.05, 'io'], [T_HOLD, -0.03, 'io'], [T_HIT, 0.07, 'snap'], [3.0, 0.02, 'io'], [3.54, 0]],
    oy: [[0, 0], [0.45, 0], [T_HOLD, 0.09, 'io'], [T_HIT, 0.12, 'snap'], [3.0, 0.05], [3.54, 0]],
    roll: [[0, 0], [0.45, 0], [0.7, 1.7, 'io'], [0.95, -1.9, 'io'], [1.4, 1.1, 'io'], [1.97, 0.2, 'io'], [T_HIT, -2.6, 'snap'], [2.4, 1.5, 'back'], [3.0, -0.5, 'io'], [3.54, 0]],
    fz: [[0, 3.3], [T_HOLD, 4.5, 'io'], [T_HIT, 3.0, 'snap'], [3.0, 3.3], [3.6, 3.3]],
  },
  shake: [
    { t: 0.3, amp: 0.8, f: 12, d: 8 }, { t: 0.62, amp: 0.9, f: 12, d: 8 }, { t: 0.9, amp: 1.0, f: 12, d: 8 },
    { t: T_HIT, amp: 4.2, f: 14, d: 6, ang: 1.2, f2: 22, roll: 0.9 },       // small and bouncy
    { t: 2.36, amp: 1.2, f: 11, d: 7 }, { t: 2.58, amp: 0.7, f: 11, d: 7 },  // the pile coming down
  ],

  // ---------------------------------------------------------------- light: dark, emerald on the floor, gold on the props
  stage: {
    col: '#02100a',
    dark: [[0, 0], [0.22, 0.42, 'out'], [0.45, 0.48], [0.8, 0.84, 'io'], [T_HOLD, 0.9], [1.97, 0.93], [T_HIT, 0.62, HOLD], [2.5, 0.78, 'out3'], [3.0, 0.68], [3.54, 0, 'io']],
    pool: [[0, 60], [0.3, 34], [T_HOLD, 24, 'io'], [1.97, 22], [T_HIT, 50, HOLD], [3.0, 40], [3.54, 80]],
    bars: [[0, 0], [0.25, 0.1, 'out3'], [3.2, 0.1], [3.54, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [0.5, 0.5], [T_HOLD, 0.9], [T_HIT, 1, HOLD], [3.0, 0.5], [3.54, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.5, 0.2], [T_HOLD, 0.34], [T_HIT, 0.85, HOLD], [3.0, 0.3], [3.54, 0]],
    floorR: [[0, 3], [T_HIT - 0.02, 4.5], [T_HIT, 8, HOLD], [3.5, 5]],
    vignCol: P.ink, vign: [[0, 0], [0.22, 0.4], [0.8, 0.8, 'io'], [3.2, 0.8], [3.54, 0]],
  },
  aura: {
    k: [[0.5, 0], [T_HOLD, 0.5, 'io'], [1.97, 0.7], [T_HIT, 1.25, HOLD], [2.6, 0.9, 'out'], [3.0, 0.5], [3.5, 0, 'io']],
    h: 14, amp: 1.8, speed: 1.35, side: 3, w: 2, cols: [P.core, P.hot, '#8af3b4', P.mid, P.deep, P.dark, P.ink],
  },
  // (no flat silhouette frame and no radial lines: the climax is the wheel)
  flash: [{ t: T_HIT, d: 0.03, col: '#fff6d0', a: 0.35 }],
  lines: [],
  kick: [{ t: T_HIT, amp: 5, dir: 'down', f: 12, damp: 0.7, roll: 0.9 }],
  // each foot down on the felt kicks a few chips up off it, with a clack
  plant: {
    sfx: 'live.jackpot.clack', v: 0.55,
    fx: [{ d: 0.7, pass: 'split', tag: 'props', fn: (g, lt, C, it) => thrown(g, { x: it.x, y: it.y, z: 0.05, lt, n: 5, seed: C.seed + 60 + it.plant.i, speed: [0.6, 2.4], up: [3, 6], grav: 30, drag: 1.4, rest: 0.35, life: [0.55, 0.7], spin: 14, mix: [0.85, 0, 0.15], size: [2.6, 3.4], stagger: 0.02 }) }],
  },

  cues: [
    { t: 0.06, sfx: 'live.jackpot.riffle', v: 0.8 },
    { t: 0.46, sfx: 'live.jackpot.chips', v: 0.5, pitch: 0.95 }, { t: 0.8, sfx: 'live.jackpot.chips', v: 0.6, pitch: 1.05 }, { t: 1.14, sfx: 'live.jackpot.chips', v: 0.7, pitch: 1.18 },
    { t: 1.5, sfx: 'live.jackpot.reel', v: 0.8 },
    { t: T_HIT - 0.04, ghost: { col: P.hot, life: 0.3, alpha: 0.55, add: true }, at: 1.99 },
    { t: T_HIT, sfx: 'live.jackpot.slam', v: 1 },
    { t: T_HIT + 0.04, sfx: 'live.jackpot.wheel', v: 0.8 },
    { t: 2.3, sfx: 'live.jackpot.scatter', v: 0.7 },
    { t: 2.5, sfx: 'live.jackpot.reel', v: 0.35, pitch: 0.8 },
    { t: 2.85, sfx: 'live.jackpot.after', v: 0.7 },
  ],

  // ---------------------------------------------------------------- effects
  fx: [
    // -- the table (0.25 -): a felt ring draws itself under him, edged in gold; everything lands on it
    { t: 0.25, d: T_HIT - 0.15, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const r = 4.7 * (1 - Math.pow(1 - sat(lt / 0.4), 3)), a = sat(lt / 0.3) * (1 - sat((lt - (T_HIT - 0.25)) / 0.06)), kick = lt > T_HIT - 0.25 && lt < T_HIT - 0.25 + 0.2 ? 1 : 0;
      g.pool({ x: C.x, y: C.y, r, col: P.deep, alpha: 0.42 * a, dither: true });
      g.ring({ x: C.x, y: C.y, r, w: 1, col: kick ? P.core : P.gold, alpha: a, kind: 'dash', n: 28, frac: 0.55, rot: lt * 0.2 });
      g.ring({ x: C.x, y: C.y, r: r * 0.86, w: 1, col: P.mid, alpha: a * 0.7 });
    } },
    // three pulses inward: the table taking the bet
    ...[0.5, 0.86, 1.2].map((t, i) => ({ t, d: 0.34, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.3, r0: 7 - i * 0.7, r1: 1.4, ease: 'in3', w0: 1, w1: 2, cols: [P.deep, P.gold, P.hot], kind: 'dash', n: 14, frac: 0.5, rot: i }) })),

    // -- accumulation (0.3 - 1.7): chips, cards and dice come in from all round and the pile builds over his hand
    { t: 0.3, d: 1.5, pass: 'split', tag: 'props', fn: (g, lt, C) => pull(g, { lt, n: 30, seed: C.seed + 1, loop: 0.55, until: 0.7, dur: [0.34, 0.6], r: [4, 9], z0: [0, 4.5], swirl: 1.4, mix: [0.72, 0, 0.28] }, C) },
    { t: 0.95, d: 0.8, pass: 'split', tag: 'props', fn: (g, lt, C) => pull(g, { lt, n: 26, seed: C.seed + 2, loop: 0.34, until: 0.4, dur: [0.18, 0.3], r: [5, 9.5], z0: [0, 6], swirl: 0.8, mix: [0.7, 0, 0.3] }, C) },
    { t: 0.3, d: T_HIT - 0.3, pass: 'split', tag: 'props', fn: (g, lt, C) => orbit(g, C, 0.3 + lt) },
    // (gold coin sparks lift off the felt as it fills)
    { t: 0.45, d: 1.1, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = C.joint ? C.joint(Math.floor(lt / 0.3) % 2 ? 'handW' : 'handS', JH) : { x: C.hx, y: C.hy, z: 3 }; g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 3, seed: C.seed + 50 + Math.floor(lt / 0.08), shape: 'diamond', radial: false, r: 0.1, up: [0.6, 1.8], life: [0.2, 0.35], size: 1, cols: [P.core, P.hot, P.gold], split: true }); } },
    { t: 0.4, d: 1.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 20, seed: C.seed + 3, shape: 'diamond', radial: false, r: [0.6, 4.4], z: 0, up: [1.5, 4.5], turb: 0.12, life: [0.5, 0.95], loop: 0.9, until: 1.2, size: [1, 2], cols: [P.core, P.hot, P.gold], glow: P.hot, glowK: 0.5, split: true }) },
    { t: 0.5, d: 1.4, pass: 'back', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 4, shape: 'vline', radial: false, r: [1, 5], z: 0, up: [3, 6], life: [0.3, 0.6], loop: 0.5, until: 1.0, len: 3, size: 1, cols: [P.core, P.mid, P.deep] }) },

    // -- the reels (1.4 - 3.3): three thin columns of light, windows scrolling. They never settle.
    ...REELS.map(([dx, spd, id]) => ({ t: 1.4, d: 1.9, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const flare = lt > T_HIT - 1.4 && lt < T_HIT - 1.4 + 0.14 ? 2 : 0;
      reel(g, { x: C.x + C.m * dx, y: C.y - 1.6, lt, h: 30, w: 3 + flare, speed: spd * (lt > T_HIT - 1.4 ? 1.35 : 1), seed: C.seed + 30 + id, alpha: reelA(lt) });
    } })),

    // -- the hold (1.55 - 2.0): nothing moves but the pile shaking in the air; one glint on it
    { t: 1.72, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C) => { const p = pile(C, 1.8); g.glint({ x: p.x, y: p.y, z: p.z + 0.4, lt, dur: 0.3, r: 6, col: P.core, glow: P.hot }); } },

    // -- THE SLAM (2.06): the whole pile goes out across the floor
    { t: T_HIT, d: 3.0, pass: 'split', tag: 'props', fn: (g, lt, C) => { const p = pile(C, T_HIT - 0.01); thrown(g, { x: p.x, y: p.y, z: p.z - 0.4, lt, n: 46, seed: C.seed + 10, speed: [3, 15], up: [-2, 5], grav: 38, drag: 1.3, rest: 0.42, life: [2.2, 2.8], spin: 13, mix: [0.72, 0, 0.28], size: [3, 4.6], stagger: 0.07 }); } },
    { t: T_HIT + 0.06, d: 3.0, pass: 'split', tag: 'props', fn: (g, lt, C) => { const p = pile(C, T_HIT - 0.01); thrown(g, { x: p.x, y: p.y, z: p.z, lt, n: 14, seed: C.seed + 11, speed: [1, 6], up: [10, 16], grav: 16, drag: 1.6, rest: 0.2, life: [1.9, 2.5], spin: 8, mix: [0.8, 0, 0.2], size: [3.4, 4.6], stagger: 0.1, flutter: 0.3 }); } },
    { t: T_HIT, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = pile(C, T_HIT - 0.01); g.parts({ x: p.x, y: p.y, z: p.z - 0.5, lt, n: 44, seed: C.seed + 12, shape: 'streak', speed: [5, 19], up: [2, 12], grav: 30, drag: 2, ysq: 0.6, life: [0.2, 0.5], len: 0.04, size: [1, 2], cols: [P.core, P.hot, P.gold, P.mid], core: P.core, glow: P.hot, split: true }); } },
    { t: T_HIT + 0.02, d: 1.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const p = pile(C, T_HIT - 0.01); g.parts({ x: p.x, y: p.y, z: p.z - 0.5, lt, n: 30, seed: C.seed + 13, shape: 'diamond', speed: [1, 7], up: [1, 7], grav: 12, drag: 1.2, ysq: 0.6, life: [0.8, 1.4], size: [1, 2], cols: [P.core, P.hot, P.gold], glow: P.hot, glowK: 0.6, split: true }); } },
    // THE WHEEL: out from under his feet in 0.1 s, spinning hard, slowing; the ball runs round the rim; it never lands
    { t: T_HIT - 0.01, d: 3.55 - T_HIT, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const u = 1 - Math.pow(1 - sat(lt / 0.1), 3), a = 1 - sat((lt - 1.05) / 0.4); wheel(g, C.x, C.y, 0.8 + 4.0 * u, lt, a); } },
    { t: T_HIT + 0.05, d: 3.5 - T_HIT, pass: 'back', tag: 'props', fn: (g, lt, C) => rBall(g, C.x, C.y, 4.8, lt + 0.05, 1 - sat((lt - 1.0) / 0.35)) },
    { t: T_HIT, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 9, w0: 2, w1: 1, cols: [P.core, P.hot, P.gold, P.deep], split: true, glow: P.hot, glowA: 0.3 }) },
    { t: T_HIT + 0.04, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.5, r1: 6.5, w0: 2, cols: [P.hot, P.mid, P.deep], split: true, glow: P.mid, glowA: 0.3 }) },
    { t: T_HIT + 0.09, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.44, r0: 0.4, r1: 5.5, w0: 1, cols: [P.core, P.mid], kind: 'poly', n: 6, rot: lt * 1.5, sq: 0.62, split: true }) },
    { t: T_HIT, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const p = pile(C, T_HIT - 0.01), k = 1 - sat(lt / 0.4); g.glow(p.x, p.y, p.z - 0.6, 36 * (0.5 + 0.5 * k), P.hot, 0.4 * k, 0.85, 3); g.glow(C.x, C.y, 0.3, 50 * (0.4 + 0.6 * sat(lt / 0.06)), P.mid, 0.3 * k, 0.6, 3); } },
    { t: T_HIT + 0.04, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 10, seed: C.seed + 14, r0: [0.8, 1.6], r1: [4, 8], life: [0.5, 1.0], size: [2, 4], cols: ['#cdeedd', '#4f8a6c', '#1c3a2c'], alpha: 0.5, rise: 0.9, split: true }) },

    // -- aftermath (2.3 -): the reels are still spinning; a few lights lift off the floor where the props lie
    { t: 2.3, d: 1.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 15, shape: 'vline', radial: false, r: [1, 8], z: 0, up: [0.6, 1.8], life: [0.7, 1.2], loop: 1.0, until: 0.8, len: 3, size: 1, cols: [P.core, P.hot, P.gold], glow: P.hot, glowK: 0.4, split: true }) },
  ],
  sounds: {
    // anticipation: a card riffle over a low pull of air
    'live.jackpot.riffle': (s) => {
      for (let i = 0; i < 20; i++) s.noise(0.012, { type: 'highpass', f0: 3400 + i * 150, gain: 0.1 + i * 0.004, attack: 0.0008, at: 0.62 * Math.pow(i / 20, 0.8) });
      s.osc('sine', 55, 84, 1.2, { gain: 0.18, attack: 0.8 });
      s.sweep(300, 2400, 1.2, { gain: 0.05, q: 2, attack: 0.9 });
      return 1.3;
    },
    // accumulation: chips clacking onto a stack
    'live.jackpot.chips': (s) => {
      s.metal(2300, 0.1, { gain: 0.05 }); s.metal(3100, 0.08, { gain: 0.04, at: 0.05 }); s.metal(2700, 0.07, { gain: 0.035, at: 0.11 });
      s.noise(0.02, { type: 'lowpass', f0: 1100, gain: 0.12, attack: 0.001 });
      s.osc('sine', 260, 180, 0.07, { gain: 0.1 });
      return 0.25;
    },
    // the held beat: reel ticks that speed up and never resolve into a chord or a chime
    'live.jackpot.reel': (s) => {
      for (let i = 0; i < 26; i++) {
        const t = 0.62 * (1 - Math.pow(1 - i / 26, 1.8));
        s.osc('square', 1700 + (i % 3) * 260, 1400, 0.018, { gain: 0.035, lp: 4200, at: t });
        s.noise(0.008, { type: 'highpass', f0: 6000, gain: 0.05, attack: 0.0006, at: t });
      }
      s.osc('sine', 49, 47, 0.7, { gain: 0.16, attack: 0.3 });
      return 0.75;
    },
    // climax: the slap on the table, the crack of the pile, the rattle
    'live.jackpot.slam': (s) => {
      s.noise(0.03, { type: 'highpass', f0: 3600, gain: 0.55, attack: 0.0008 });
      s.osc('sine', 115, 38, 0.6, { gain: 0.8, attack: 0.003 });
      s.osc('triangle', 200, 72, 0.22, { gain: 0.38, attack: 0.002 });
      s.noise(0.45, { type: 'lowpass', f0: 1000, f1: 200, gain: 0.26, attack: 0.004 });
      s.crackle(0.5, { rate: 70, gain: 0.16, f0: 3200, at: 0.02 });
      s.metal(2600, 0.35, { gain: 0.05, at: 0.01 });
      return 0.9;
    },
    // the pile landing: bounces that get closer together
    'live.jackpot.scatter': (s) => {
      for (let k = 0; k < 11; k++) {
        const t = 0.62 * (1 - Math.pow(0.8, k)), gn = 0.06 * Math.pow(0.88, k);
        s.metal(1700 + ((k * 613) % 1900), 0.05, { gain: gn, at: t });
        s.osc('sine', 420, 260, 0.04, { gain: 0.07 * Math.pow(0.88, k), at: t });
      }
      s.noise(0.5, { type: 'lowpass', f0: 700, f1: 200, gain: 0.07, attack: 0.05 });
      return 0.8;
    },
    // a foot on the felt: chips clacking up
    'live.jackpot.clack': (s) => {
      s.metal(2800, 0.05, { gain: 0.05 }); s.metal(3400, 0.04, { gain: 0.035, at: 0.03 });
      s.osc('sine', 170, 90, 0.06, { gain: 0.18 });
      return 0.1;
    },
    // the wheel: a ball rattling round the rim, the ticks spreading out as it slows; it never drops into a pocket
    'live.jackpot.wheel': (s) => {
      let t = 0;
      for (let i = 0; i < 30 && t < 1.3; i++) { s.noise(0.006, { type: 'highpass', f0: 5200, gain: 0.07, attack: 0.0004, at: t }); s.osc('triangle', 2100 + (i % 4) * 140, 1800, 0.012, { gain: 0.03, at: t }); t += 0.022 + i * 0.0025; }
      s.noise(1.3, { type: 'bandpass', f0: 900, f1: 500, gain: 0.04, attack: 0.05 });
      return 1.35;
    },
    // aftermath: a low room tone that thins out; nothing is announced
    'live.jackpot.after': (s) => {
      s.osc('sine', 55, 48, 0.9, { gain: 0.22, attack: 0.05 });
      s.noise(0.8, { type: 'lowpass', f0: 420, f1: 140, gain: 0.05, attack: 0.1 });
      return 1.0;
    },
  },
};
void line; void diamond;
