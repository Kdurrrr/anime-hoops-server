// BASKETBALL UNC presentation (request 11 §16: warm gold, sepia, muted white, dark brown; the showcase's cane burst is
// a hot white core with orange). Restrained and warm: two warm-white rings and wood-dust at the cane's contacts (a
// narrow floor crack only on the heavy one), short golden chips, quick gold pass streaks with a small ring at the catch,
// wheel dust and thin warm streaks behind the chair, a thin curved streak on the cane block. The props - the cane, the
// wheelchair and the car - are drawn here as clean pixel objects on the real player (play.forms props; fx.v4 drawers
// registered by kind). Presentation only: nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C, FORM } from './config.js';
import { definePose, H, F } from '../../anim/pose.js';
const PAL = C;

const CHEST = 2.6, HAND = 1.9;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('basketballunc.dust', 'dust', { colors: [C.white, C.sepia, C.brown] });
  defineMat('basketballunc.puff', 'dust', { colors: [C.white, C.sepia], size: [0.05, 0.1], alphaMax: 0.3, life: [0.3, 0.5] });
  defineMat('basketballunc.chip', 'spark', { colors: [C.core, C.main, C.hot], speed: [2, 5] });
  defineMat('basketballunc.mote', 'ember', { colors: [C.core, C.main, C.sepia], up: [0.4, 1] });
  defineV('basketballunc.ring', { kind: 'fring', gaps: 5, colors: [C.core, C.white, C.main], core: C.core, life: [0.2, 0.26], size: [0.55, 0.7], sizeCurve: 'easeOutCubic', w: 0.025, spin: [0.2, 0.5], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('basketballunc.ringBig', { kind: 'shock', colors: [C.core, C.hot, C.main], core: C.core, life: [0.24, 0.3], size: [1.1, 1.3], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('basketballunc.crack', { kind: 'crack', colors: [C.brown], dark: C.ink, life: [0.6, 0.8], size: [0.35, 0.5], branches: 2, w: 0.015, alpha: 'hold', layer: 'decal' });
  defineV('basketballunc.flare', { kind: 'flare', colors: [C.core, C.main], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('basketballunc.shard', { kind: 'shard', colors: [C.core, C.main, C.sepia], edge: C.core, life: [0.16, 0.26], size: [0.02, 0.03], aspect: [0.3, 0.5], speed: [2.5, 4.5], up: [0.6, 1.4], spin: [6, 10], drag: 3, gravity: 4, alpha: 'hold', layer: 'air' });
  defineV('basketballunc.streak', { kind: 'smear', colors: [C.core, C.main, C.sepia], life: [0.1, 0.16], size: [0.1, 0.14], len: [0.7, 1.1], stretch: 0.04, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('basketballunc.arc', { kind: 'arc', colors: [C.core, C.white], life: [0.16, 0.22], size: [0.7, 0.9], span: 1.6, w: 0.02, spin: [6, 8], alpha: 'bell', layer: 'air' });
  defineV('basketballunc.ghost', { kind: 'afterimage', colors: [C.main], life: [0.18, 0.24], alphaMax: 0.45 });
  defineV('basketballunc.field', { kind: 'shock', colors: [C.core, C.main, C.sepia], core: C.white, life: [0.4, 0.5], size: [2, 2.3], sizeCurve: 'easeOut', w: 0.03, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'basketballunc.awake' : 'basketballunc', blend: 3, restrain: 1.6, style: 'basketballunc', palette: C, awakened: awake,
    clocks: { fast: 5, med: 1.1, slow: 0.25, slowDepth: 0.12, expand: 0.02 },
    // (q14) flame, but an old man's fire: short, slow, low on the legs, little turbulence, a lot of embers (the
    // cutscene's red-orange), sepia at rest and gold when awake
    family: { type: 'flame', n: [3, awake ? 7 : 5], h: [0.02, 0.45], r: 0.5, len: [0.5, awake ? 1.3 : 0.9], w: [2, 3], rise: 0.55, turb: 0.12, turbFreq: 0.9, lick: 0.2, rate: [0.6, 0.95], bend: 0.6, taper: 0.8, jag: 0.2, dissipate: 0.45, embers: 0.85,
      cols: awake ? [C.core, C.main, C.hot, C.brown] : [C.white, C.sepia, C.brown, C.ink], front: 0.35 },
    states: { idle: 0.3, walk: 0.4, dribble: 0.6, sprint: 0.7 },
    base: {
      outline: { cols: [C.brown, awake ? C.main : C.sepia], thick: [0.2, 0.35], pulse: 1.2, protrude: [1, awake ? 3 : 1], alpha: [0.35, awake ? 0.85 : 0.6], add: false },
      tongues: [{ variant: 'pressure', rate: [0.3, awake ? 1.5 : 0.8], max: [1, 1], len: [0.3, awake ? 0.8 : 0.5], w: [1, 1], life: [0.2, 0.35], cols: awake ? [C.core, C.main, C.sepia] : [C.white, C.sepia, C.brown], rise: 0.5, bend: 0.4, spread: 0.6, curl: 0.1, stretch: 0.3, h: [0.2, 0.9], front: 0.3 }],
      light: { col: C.main, r: [0.6, awake ? 1.5 : 1.0], k: [0.04, awake ? 0.18 : 0.1] },
    },
    comps: [
      { type: 'emit', def: 'basketballunc.mote', rate: [0.2, awake ? 4 : 1.5], at: 'feet', clock: 'med' },
    ],
    trail: { style: 'blade', joint: 'body', cols: [C.core, C.main, C.sepia], core: C.core, edge: C.brown, width: 0.1, life: 0.14, minSpeed: 9, maxSpeed: 20, blend: 'normal', k: [0.1, 0.6] },
    motion: {
      accel: { thr: 26, every: 0.12, acts: [{ v: 'basketballunc.streak', n: 1, dir: 'with' }] },
      tear: { thr: 2.8, minSpeed: 7, every: 0.18, acts: [{ v: 'basketballunc.dust', n: 2, z: 0.1 }] },
    },
    react: { footPlant: [{ v: 'basketballunc.mote', n: 1, z: 0.1 }], hardStop: [{ v: 'basketballunc.dust', n: 2, z: 0.1 }] },
    impacts: {
      // the cane: a small first contact, a forceful second one (the crack only there)
      tap1: [{ v: 'basketballunc.ring', scale: 0.7 }, { v: 'basketballunc.dust', n: 3, z: 0.1 }, { v: 'basketballunc.shard', n: 3, z: 0.2 }],
      tap2: [{ v: 'basketballunc.ring', scale: 1 }, { v: 'basketballunc.ringBig', scale: 0.8 }, { v: 'basketballunc.crack', scale: 0.8 }, { v: 'basketballunc.dust', n: 5, z: 0.1 }, { v: 'basketballunc.shard', n: 6, z: 0.3 }, { shake: 0.5 }],
      hit: [{ v: 'basketballunc.flare', n: 1, z: CHEST }, { v: 'basketballunc.ringBig', scale: 1 }, { v: 'basketballunc.chip', n: 8, z: CHEST }, { v: 'basketballunc.dust', n: 4, z: 0.1 }, { shake: 0.7 }],
      drop: [{ v: 'basketballunc.flare', n: 1, z: HAND }, { v: 'basketballunc.chip', n: 6, z: HAND }],
      held: [{ v: 'basketballunc.dust', n: 2, z: 0.1 }],
      // the relay: a quick gold streak each way, a small ring at each catch
      pass: [{ v: 'basketballunc.streak', n: 1, dir: 'with' }, { v: 'basketballunc.chip', n: 3, z: HAND }],
      catch: [{ v: 'basketballunc.ring', scale: 0.6 }],
      solo: [{ v: 'basketballunc.streak', n: 1, dir: 'with' }, { v: 'basketballunc.dust', n: 3, z: 0.1 }],
      // the chair
      wheelGo: [{ v: 'basketballunc.puff', n: 4, z: 0.1 }, { v: 'basketballunc.streak', n: 1, dir: 'with' }],
      wheelStop: [{ v: 'basketballunc.dust', n: 4, z: 0.1 }, { v: 'basketballunc.ring', scale: 0.5 }],
      // the cane block: a curved streak, a compact contact flash, dust where it comes down
      swing: [{ v: 'basketballunc.arc', n: 1, z: HAND }],
      block: [{ v: 'basketballunc.flare', n: 1 }, { v: 'basketballunc.shard', n: 5 }, { v: 'basketballunc.arc', n: 1 }],
      land: [{ v: 'basketballunc.dust', n: 4, z: 0.05 }],
      // Still Got It in Me
      jab: [{ v: 'basketballunc.ghost', n: 1 }, { v: 'basketballunc.dust', n: 2, z: 0.1 }],
      cross: [{ v: 'basketballunc.ghost', n: 2 }, { v: 'basketballunc.streak', n: 1, dir: 'with' }, { v: 'basketballunc.chip', n: 4, z: HAND }],
      car: [{ v: 'basketballunc.dust', n: 8, z: 0.1 }, { v: 'basketballunc.ringBig', scale: 0.8 }],
      launch: [{ v: 'basketballunc.dust', n: 10, z: 0.2 }, { v: 'basketballunc.ringBig', scale: 1.2 }, { v: 'basketballunc.chip', n: 8, z: 1 }, { shake: 0.6 }],
      three: [{ v: 'basketballunc.field', scale: 0.8 }, { v: 'basketballunc.chip', n: 12, z: 3 }, { shake: 0.8 }],
      make: [{ v: 'basketballunc.chip', n: 8, z: 3 }],
      miss: [{ v: 'basketballunc.dust', n: 2, z: 0.1 }],
      blocked: [{ v: 'basketballunc.dust', n: 3, z: 0.2 }],
      zone: [{ v: 'basketballunc.ring', scale: 0.8 }],
      ankle: [{ v: 'basketballunc.dust', n: 4, z: 0.1 }, { v: 'basketballunc.ring', scale: 0.6 }],
      awaken: [{ v: 'basketballunc.field' }, { v: 'basketballunc.ringBig', scale: 1.4 }, { v: 'basketballunc.chip', n: 10, z: CHEST }, { shake: 0.8 }],
    },
  };
}

// ================================================================ the props (pixel drawers; x, y = the anchor's pixel)
// a filled polygon, scanline by scanline on whole pixels (crisp edges: no anti-aliasing)
function poly(c, P, col) {
  let y0 = Infinity, y1 = -Infinity;
  for (const [, y] of P) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  c.fillStyle = col;
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const yc = y + 0.5, xs = [];
    for (let i = 0; i < P.length; i++) {
      const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length];
      if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.round(xs[k]), b = Math.round(xs[k + 1]); if (b > a) c.fillRect(a, y, b - a, 1); }
  }
}
function pline(c, x0, y0, x1, y1, col) {
  c.fillStyle = col;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, n = 0;
  for (;;) { c.fillRect(x0, y0, 1, 1); if ((x0 === x1 && y0 === y1) || ++n > 300) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// the cane: a straight wooden shaft from the hand to the floor, a crook over the hand toward his front, a dark tip
function drawCane(c, x, y, pr, k) {
  const PPF = k.PPF, HZ = k.HZ, p = k.p, a = p.bodyFacing ?? p.facing ?? 0, s = Math.cos(a) >= 0 ? 1 : -1;
  const len = Math.max(6, Math.round((pr.h ?? 3) * HZ * PPF * 1.25)), X = Math.round(x + s * 1), Y = Math.round(y);
  c.fillStyle = pr.col || C.wood; c.fillRect(X, Y - 1, 1, len + 1);
  c.fillStyle = pr.col2 || C.woodHi; c.fillRect(X - s, Y + 1, 1, Math.max(1, len - 3));
  // the crook: up, over, down a little (toward his front)
  c.fillStyle = pr.col || C.wood; c.fillRect(X, Y - 3, 1, 2); c.fillRect(X + (s > 0 ? 1 : -2), Y - 4, 2, 1); c.fillRect(X + s * 3, Y - 3, 1, 2);
  c.fillStyle = pr.col2 || C.woodHi; c.fillRect(X + (s > 0 ? 1 : -2), Y - 4, 1, 1);
  c.fillStyle = C.tip; c.fillRect(X, Y + len, 1, 1);
}
// the wheelchair: two big wheels at his sides (each a projected disc: rim, hub, turning spokes), a seat and a back
// behind him, small front casters and a footrest - the feet anchor is the floor point under him
function drawChair(c, x, y, pr, k) {
  const PPF = k.PPF, HZ = k.HZ, p = k.p, a = p.bodyFacing ?? p.facing ?? 0, front = pr.part === 'front';
  const F = { x: Math.cos(a), y: Math.sin(a) }, S = { x: -F.y, y: F.x };
  const sp = Math.hypot(p.vel?.x || 0, p.vel?.y || 0), R = 1.0, th0 = -((k.t * sp / R) % (Math.PI * 2));
  const P = (fx, sx, z) => [x + (F.x * fx + S.x * sx) * PPF, y + (F.y * fx + S.y * sx - z * HZ) * PPF];
  // which wheel is nearer the camera (larger screen y): that one is drawn in front of him, the other behind
  const near = S.y >= 0 ? 1 : -1;
  if (!front) {
    poly(c, [P(-0.75, -0.8, 1.6), P(-0.75, 0.8, 1.6), P(-0.8, 0.8, 3.1), P(-0.8, -0.8, 3.1)], pr.col2 || C.seat);
    const t0 = P(-0.8, -0.8, 3.1), t1 = P(-0.8, 0.8, 3.1); pline(c, t0[0], t0[1], t1[0], t1[1], pr.col || C.steel);
    poly(c, [P(-0.75, -0.8, 1.6), P(0.55, -0.8, 1.6), P(0.55, 0.8, 1.6), P(-0.75, 0.8, 1.6)], C.ink);
  }
  const wheel = (sd) => {
    const cz = R, pts = [];
    for (let i = 0; i < 28; i++) { const t = (i / 28) * Math.PI * 2; pts.push(P(Math.cos(t) * R, sd * 1.05, cz + Math.sin(t) * R)); }
    // a 2-pixel tyre (the ring drawn twice, one pixel apart vertically) with a steel hand rim inside it
    for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length]; pline(c, A[0], A[1], B[0], B[1], C.tyre); pline(c, A[0], A[1] + 1, B[0], B[1] + 1, C.tyre); }
    for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2, A = P(Math.cos(t) * R * 0.78, sd * 1.12, cz + Math.sin(t) * R * 0.78); c.fillStyle = C.steelHi; c.fillRect(Math.round(A[0]), Math.round(A[1]), 1, 1); }
    for (let i = 0; i < 4; i++) { const t = th0 + (i / 4) * Math.PI * 2, A = P(0, sd * 1.05, cz), B = P(Math.cos(t) * R * 0.9, sd * 1.05, cz + Math.sin(t) * R * 0.9); pline(c, A[0], A[1], B[0], B[1], pr.col || C.steel); }
    const hb = P(0, sd * 1.05, cz); c.fillStyle = C.steelHi; c.fillRect(Math.round(hb[0]), Math.round(hb[1]), 1, 1);
    const t2 = P(0, sd * 1.12, cz + R * 0.95); c.fillStyle = C.steelHi; c.fillRect(Math.round(t2[0]), Math.round(t2[1]), 1, 1);
    const cs = P(0.95, sd * 0.7, 0.2); c.fillStyle = C.tyre; c.fillRect(Math.round(cs[0]) - 1, Math.round(cs[1]) - 1, 2, 2);
  };
  wheel(front ? near : -near);
  if (front) { const f0 = P(0.95, -0.5, 0.35), f1 = P(0.95, 0.5, 0.35); pline(c, f0[0], f0[1], f1[0], f1[1], pr.col || C.steel); }
}
// seated in the chair (visual: a render proxy pose; the real joints never move): hips down to the seat, knees
// forward, feet on the rest, both hands on the push rims, a stroke in time with the roll
definePose('basketballunc.seated', { in: 0.08, out: 0.15, dur: 3, at(p, u, t, o, P) {
  const push = Math.sin(t * 7) * 0.25;
  P.crouch = 0.6; P.drop = 1.15; P.lf = 0.1; P.lr = 0; P.wide = 0.3; P.nod = 0.05;
  F(P, -1, 0.95, -0.35, 1, 0.3); F(P, 1, 0.95, 0.35, 1, 0.3);
  H(P, -1, 0.05 + push, -1.0, -1.2, 1, 1); H(P, 1, 0.05 + push, 1.0, -1.2, 1, 1);
} });
// the car: an old two-tone sedan under him (he stands on its roof): a body box and a cabin box, projected, with an
// ink outline on the top faces so it reads at game scale - windshield and rear window strips on the roof, side
// windows, the near wheels, chrome bumpers, headlamps at the front (pr.rot = its heading); the anchor is the roof
// under his feet
export function drawCar(c, x, y, pr, k) {
  const C = pr.pal ? { ...PAL, ...pr.pal } : PAL;   // (q14: the live cinematic draws it in grey, then in colour)
  const PPF = k.PPF, HZ = k.HZ, a = pr.rot ?? 0, L = (pr.w ?? 9.5) / 2, W = 2.1, bodyH = 2.3, roofH = pr.h ?? 4.0;
  const F = { x: Math.cos(a), y: Math.sin(a) }, S = { x: -F.y, y: F.x };
  const P = (fx, sx, z) => [x + (F.x * fx + S.x * sx) * PPF, y + (F.y * fx + S.y * sx - (z - roofH) * HZ) * PPF];
  const outline = (pts, col = C.ink) => { for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length]; pline(c, A[0], A[1], B[0], B[1], col); } };
  poly(c, [P(-L - 0.3, -W - 0.3, 0), P(L + 0.3, -W - 0.3, 0), P(L + 0.3, W + 0.3, 0), P(-L - 0.3, W + 0.3, 0)], 'rgba(10,6,4,0.35)');
  for (const fx of [-L * 0.6, L * 0.6]) for (const sd of [-1, 1]) {
    const w = []; for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; w.push(P(fx + Math.cos(t) * 0.9, sd * (W + 0.05), 0.9 + Math.sin(t) * 0.9)); }
    poly(c, w, C.tyre);
    const hb = P(fx, sd * (W + 0.1), 0.9); c.fillStyle = C.chrome; c.fillRect(Math.round(hb[0]), Math.round(hb[1]), 1, 1);
  }
  const box = (x0, x1, w, z0, z1, top, side, end) => {
    const faces = [
      { pts: [P(x0, -w, z0), P(x1, -w, z0), P(x1, -w, z1), P(x0, -w, z1)], col: side, d: P(0, -w, 0)[1] },
      { pts: [P(x0, w, z0), P(x1, w, z0), P(x1, w, z1), P(x0, w, z1)], col: side, d: P(0, w, 0)[1] },
      { pts: [P(x0, -w, z0), P(x0, w, z0), P(x0, w, z1), P(x0, -w, z1)], col: end, d: P(x0, 0, 0)[1] },
      { pts: [P(x1, -w, z0), P(x1, w, z0), P(x1, w, z1), P(x1, -w, z1)], col: end, d: P(x1, 0, 0)[1] },
    ].sort((A, B) => A.d - B.d);
    for (const f of faces) { poly(c, f.pts, f.col); outline(f.pts, C.carDk); }
    const T = [P(x0, -w, z1), P(x1, -w, z1), P(x1, w, z1), P(x0, w, z1)];
    poly(c, T, top); outline(T, C.ink);
  };
  box(-L, L, W, 0.6, bodyH, pr.col2 || C.carHi, pr.col || C.car, C.carDk);
  // the bonnet's centre line and the bumpers, headlamps at the front, tail marks at the back
  const n0 = P(L * 0.35, 0, bodyH), n1 = P(L - 0.2, 0, bodyH); pline(c, n0[0], n0[1], n1[0], n1[1], C.car);
  const b0 = P(L + 0.08, -W, 0.9), b1 = P(L + 0.08, W, 0.9); pline(c, b0[0], b0[1], b1[0], b1[1], C.chrome);
  const r0 = P(-L - 0.08, -W, 0.9), r1 = P(-L - 0.08, W, 0.9); pline(c, r0[0], r0[1], r1[0], r1[1], C.chrome);
  for (const sd of [-1, 1]) { const h = P(L + 0.05, sd * (W - 0.5), 1.6); c.fillStyle = C.lamp; c.fillRect(Math.round(h[0]) - 1, Math.round(h[1]) - 1, 2, 2); const t = P(-L - 0.05, sd * (W - 0.5), 1.6); c.fillStyle = '#B03A2A'; c.fillRect(Math.round(t[0]), Math.round(t[1]), 1, 1); }
  // the cabin: glass sides, a darker roof he stands on, windshield and rear window strips
  const cx0 = -L * 0.45, cx1 = L * 0.25, cw = W * 0.8;
  box(cx0, cx1, cw, bodyH, roofH, pr.col || C.car, C.glass, C.glass);
  const ws = [P(cx1 - 0.55, -cw + 0.2, roofH), P(cx1 - 0.1, -cw + 0.2, roofH), P(cx1 - 0.1, cw - 0.2, roofH), P(cx1 - 0.55, cw - 0.2, roofH)];
  poly(c, ws, '#4A6A78');
  const rw = [P(cx0 + 0.1, -cw + 0.2, roofH), P(cx0 + 0.45, -cw + 0.2, roofH), P(cx0 + 0.45, cw - 0.2, roofH), P(cx0 + 0.1, cw - 0.2, roofH)];
  poly(c, rw, '#4A6A78');
  for (const sd of [-1, 1]) { const s0 = P((cx0 + cx1) / 2, sd * cw, bodyH), s1 = P((cx0 + cx1) / 2, sd * cw, roofH); pline(c, s0[0], s0[1], s1[0], s1[1], C.carDk); }
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const offs = [];
  try { offs.push(fx.v4?.registerProp?.(FORM.cane, drawCane)); offs.push(fx.v4?.registerProp?.(FORM.chair, drawChair)); offs.push(fx.v4?.registerProp?.(FORM.car, drawCar)); } catch { /* (no v4) */ }
  const PROF = profile(false), PROFA = profile(true);
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const atOf = (a, p) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir: a.dir || 0 } : pt(p));
  const anim = anime.anim;
  const pose = (p, name, dur) => { try { anim?.pose?.(p, name, dur); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.white, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.main], rim: C.ink }); };

  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('basketballunc.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'basketballunc fx sync'); } });

  // the chair's dust: little puffs from both wheel tracks while it rolls (presentation clock only)
  let lastDust = 0;
  const pending = [];          // dust where a pulled ball comes down (played on the presentation clock)
  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'basketballunc:cane':
        if (s === 'tap1') { pose(p, e.variant === 'ball' ? 'point' : 'lowStance', 0.3); named(p, 'CANE EFFECT'); play('tap1', pt(p)); sfx('basketballunc.knock', p, { v: 0.7 }); }
        else if (s === 'tap2') { pose(p, e.variant === 'ball' ? 'shoulderCharge' : 'lowStance', 0.3); play('tap2', pt(p)); sfx('basketballunc.slam', p, { v: 0.9 }); }
        else if (s === 'hit') { play('hit', atOf(e.at, e.victim), e.victim); sfx('basketballunc.thud', e.victim, { v: 0.8 }); label(e.victim, 'CANED', [C.white, C.hot]); }
        else if (s === 'drop') { play('drop', pt(e.victim, 0), e.victim); pose(e.victim, 'flinch', 0.4); label(e.victim, 'DROPPED IT', [C.white, C.hot]); }
        else if (s === 'held') play('held', pt(e.victim || p));
        break;
      case 'basketballunc:relay':
        if (s === 'pass') { play('pass', pt(p)); sfx('basketballunc.snap', p, { v: 0.7 }); named(p, 'UNC RELAY'); }
        else if (s === 'catch') { play('catch', pt(e.mate || p), e.mate || p); }
        else if (s === 'return') { play('pass', atOf(e.at, e.mate), e.mate); sfx('basketballunc.snap', e.mate, { v: 0.8 }); }
        else if (s === 'back') { play('catch', pt(p)); label(p, 'GIVE AND GO', [C.white, C.main]); }
        else if (s === 'solo') { play('solo', pt(p)); named(p, 'UNC RELAY'); drib(p, 'burst', { dur: 0.2 }); }
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('basketballunc.swish', p, { v: 0.6 }); }
        else if (s === 'miss') play('miss', pt(p));
        else if (s === 'blocked') play('blocked', pt(p));
        break;
      case 'basketballunc:wheel':
        if (s === 'go') { play('wheelGo', pt(p)); sfx('basketballunc.roll', p, { v: 0.8 }); named(p, 'WHEELCHAIR DASH'); pose(p, 'basketballunc.seated', 2.8); }
        else if (s === 'stop') { play('wheelStop', pt(p)); sfx('basketballunc.squeak', p, { v: 0.6 }); pose(p, 'lowStance', 0.15); }
        break;
      case 'basketballunc:block':
        if (s === 'swing') { play('swing', pt(p)); pose(p, 'reachSteal', 0.2); sfx('basketballunc.swish', p, { v: 0.9 }); named(p, 'UNC BLOCK'); }
        else if (s === 'hit') { play('block', atOf(e.at, p)); sfx('basketballunc.knock', p, { v: 1 }); label(p, 'NOT IN MY HOUSE', [C.white, C.main]); if (e.to) pending.push({ t: (layer.now?.() ?? 0) + 0.5, at: { x: e.to.x, y: e.to.y, z: 0, dir: 0 }, who: p }); }
        break;
      case 'basketballunc:still':
        if (s === 'jab') { play('jab', pt(p)); drib(p, 'hesitation', { dur: 0.18 }); named(p, 'STILL GOT IT IN ME'); sfx('basketballunc.knock', p, { v: 0.5 }); }
        else if (s === 'cross') { play('cross', pt(p)); drib(p, 'crossLR', { dur: 0.2 }); sfx('basketballunc.swish', p, { v: 0.7 }); if (e.victim) { pose(e.victim, 'flinch', 0.6); label(e.victim, 'COOKED', [C.white, C.hot]); } }
        else if (s === 'car') { play('car', pt(p)); sfx('basketballunc.engine', p, { v: 0.9 }); sfx('basketballunc.horn', p, { v: 0.6 }); pose(p, 'lowStance', 0.4); }
        else if (s === 'launch') { play('launch', pt(p)); sfx('basketballunc.thud', p, { v: 0.6 }); }
        else if (s === 'score') { play('three', atOf(e.at, p), p); sfx('basketballunc.three', p, { v: 0.9 }); label(p, 'STILL GOT IT', [C.white, C.main]); }
        break;
      case 'basketballunc:zone':
        if (s === 'on') { play('zone', pt(p)); sfx('basketballunc.on', p, { v: 0.4 }); }
        else if (s === 'ankle') { play('ankle', atOf(e.at, e.victim), e.victim); label(e.victim, 'OLD SCHOOL', [C.white, C.main]); }
        break;
      case 'basketballunc:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  // wheel dust while the chair rolls (both tracks), read from the forms each frame
  anime.hooks.frame.push(() => {
    try {
      const pl = layer.play; if (!pl?.forms || !v3) return;
      const t = layer.now?.() ?? 0;
      for (let i = pending.length - 1; i >= 0; i--) if (t >= pending[i].t) { const x = pending.splice(i, 1)[0]; fx.v2?.play?.(PROF.impacts.land, x.at, x.who); }
      if (t - lastDust < 0.16) return; lastDust = t;
      for (const f of pl.forms.all()) {
        if (f.id !== FORM.chair && f.id !== FORM.car) continue;
        const q = f.who, sp = Math.hypot(q.vel?.x || 0, q.vel?.y || 0); if (sp < 4 || !vis(q)) continue;
        const a = q.bodyFacing ?? q.facing ?? 0, Sx = -Math.sin(a), Sy = Math.cos(a), w = f.id === FORM.car ? 2.8 : 1.05, back = f.id === FORM.car ? -4 : -0.2;
        for (const sd of [-1, 1]) fx.v2?.play?.([{ v: f.id === FORM.car ? 'basketballunc.dust' : 'basketballunc.puff', n: 1, z: 0.05 }], { x: q.pos.x + Math.cos(a) * back + Sx * w * sd, y: q.pos.y + Math.sin(a) * back + Sy * w * sd, z: 0, dir: a + Math.PI }, q);
      }
    } catch (e) { layer.report?.(e, 'basketballunc dust'); }
  });
  return { off: () => { off?.(); for (const o of offs) o?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
