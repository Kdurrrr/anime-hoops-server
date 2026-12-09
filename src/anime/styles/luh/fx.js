// LUH presentation (request 13 s.20 "Visual identity"; docs/anime/luh.md): electric violet, hot violet, lime, deep black,
// white, metallic silver; gold for the bell, teal for the Zone. Sound made visible: a waveform ribbon behind the dash,
// bass pressure rings (a thick translucent body, a bright lead edge, a dark outer contour), lime equaliser bars, a
// violet stream carrying the ball back, a black car with silver trim, red tail lights and a violet underglow, the Mosh
// Pit dome at its real radius, and the bell as sound: gold spectrum columns round him and a ringing waveform circle. No faces, no eyes, no creatures,
// no lettering of a song or an artist. Every move is drawn from the 'luh:*' events; nothing here is read by the sim.
import { ID, PALETTE as C, MOSH, BELL } from './config.js';
import { CAR } from './index.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H } from '../../anim/pose.js';
import { PPF, HZ } from '../../../config.js';
import LIVE from './live.js';
import { registerLuhUlt } from './ult.js';

const HAND = 1.9, HEAD = 3.4, CHEST = 2.6, TAU = Math.PI * 2;
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('luh.mote', { kind: 'spark', colors: [C.violet, C.lime, C.white], core: '#ffffff', life: [0.2, 0.36], size: [0.02, 0.035], speed: [0.2, 0.5], up: [0.6, 1.6], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('luh.shard', { kind: 'poly', sides: 3, colors: [C.black, C.purple, C.violet], life: [0.25, 0.45], size: [0.05, 0.1], speed: [2, 6], up: [0.5, 2.5], gravity: 12, spin: [6, 12], w: 0.015, alpha: 'fadeOut', layer: 'air' });
  defineV('luh.flash', { kind: 'flare', colors: ['#ffffff', C.violet], core: '#ffffff', life: [0.07, 0.11], size: [0.26, 0.38], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('luh.spark', { kind: 'spark', colors: [C.lime, C.white, C.violet], core: '#ffffff', life: [0.18, 0.32], size: [0.02, 0.04], speed: [3, 8], up: [1, 4], alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('luh.kick', { kind: 'shock', colors: ['#ffffff', C.violet, C.purple], core: '#ffffff', life: [0.16, 0.22], size: [0.5, 0.7], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('luh.ring', { kind: 'fring', gaps: 6, colors: ['#ffffff', C.lime, C.violet, C.purple], core: '#ffffff', life: [0.3, 0.4], size: [1.0, 1.3], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('luh.stun', { kind: 'fring', gaps: 4, colors: ['#ffffff', C.gold, C.violet], core: '#ffffff', life: [0.36, 0.46], size: [0.4, 0.5], w: 0.02, spin: [3, 5], alpha: 'fadeOut', layer: 'air' });
  defineV('luh.zring', { kind: 'fring', gaps: 5, colors: ['#ffffff', C.teal, '#1a8f86'], core: '#ffffff', life: [0.3, 0.4], size: [0.8, 1.0], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('luh.dust', { kind: 'smoke', colors: ['#2a1640', C.black, '#3a2a50'], life: [0.3, 0.5], size: [0.2, 0.4], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('luh.ghost', { kind: 'afterimage', colors: [C.purple], life: [0.18, 0.28], alphaMax: 0.4 });
}

// the throw (Back 2 Me): the arm sweeps up and forward
definePose('luh.throw', { in: 0.04, out: 0.2, dur: 0.35, at(p, u, t, o, P) {
  P.crouch = 0.3; P.lf = -0.1; P.nod = -0.2;
  H(P, 1, 1.0, 0.1, 1.4, 1, 1);
  H(P, -1, 0.2, -0.5, -0.6, 1, 2);
} });
// the call (the recall, Sound Attraction): both hands out, palms toward the ball
definePose('luh.call', { in: 0.05, out: 0.2, dur: 0.6, at(p, u, t, o, P) {
  P.crouch = 0.25; P.wide = 0.4;
  H(P, 1, 1.1, 0.35, 0.4, 1, 1);
  H(P, -1, 1.1, -0.35, 0.4, 1, 1);
} });

// ---------------------------------------------------------------- pixel helpers (crisp: integer rects only)
function pxLine(c, x0, y0, x1, y1, w) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), r = Math.max(1, Math.round(w));
  for (let i = 0; i <= n; i++) { const k = i / n; c.fillRect(Math.round(x0 + (x1 - x0) * k - r / 2), Math.round(y0 + (y1 - y0) * k - r / 2), r, r); }
}
// a filled convex/concave polygon by scanlines (pixel rows)
function fillPoly(c, pts) {
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    const xs = [], yc = y + 0.5;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) { const xa = Math.round(xs[i]), xb = Math.round(xs[i + 1]); if (xb > xa) c.fillRect(xa, y, xb - xa, 1); }
  }
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dith = (x, y, a) => BAYER[(y & 3) * 4 + (x & 3)] < a;
// a floor circle of radius r ft (true geometry: the floor is not squashed in this view), w px, the near or far half
function floorRing(c, x, y, r, w, half = 0, z = 0) {
  const n = Math.max(24, Math.ceil(TAU * r * PPF * 1.1));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, s = Math.sin(a);
    if ((half > 0 && s < 0) || (half < 0 && s >= 0)) continue;
    c.fillRect(Math.round((x + Math.cos(a) * r) * PPF - w / 2), Math.round((y + s * r - z * HZ) * PPF - w / 2), w, w);
  }
}
// a bass pressure ring: a thick translucent body, a bright narrow leading edge, a dark outer contour
function pressureRing(c, x, y, r, k, cols, half = 0) {
  if (r <= 0.2 || k <= 0) return;
  c.globalAlpha = 0.28 * k; c.fillStyle = cols[1]; floorRing(c, x, y, r - 0.35, 3, half);
  c.globalAlpha = 0.9 * k; c.fillStyle = cols[0]; floorRing(c, x, y, r, 1, half);
  c.globalAlpha = 0.6 * k; c.fillStyle = cols[2] || C.black; floorRing(c, x, y, r + 0.18, 1, half);
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- the car (the 'luh.tonka' prop kind)
// A low black car under his feet, oriented by his facing: shadow, violet underglow, wheels, side walls (dark), roof
// panel with silver trim, white headlights at the front, red tail lights at the back. Drawn behind him (the under pass).
export function drawCar(c, X, Y, pr, { p, t }) {
  const f = p.facing || 0, fx = Math.cos(f), fy = Math.sin(f), L = (pr.w ?? 5.2) / 2, W = 1.25, x0 = X / PPF, y0 = Y / PPF;
  const corner = (a, b, z) => { const wx = x0 + fx * a - fy * b, wy = y0 + fy * a + fx * b; return [wx * PPF, (wy - z * HZ) * PPF, wy]; };
  const quad = (z) => [corner(L, -W, z), corner(L, W, z), corner(-L, W, z), corner(-L, -W, z)];
  // the shadow (offset down-right) and the underglow (pulsing on a 2 Hz beat)
  c.globalAlpha = 0.35; c.fillStyle = '#000000'; fillPoly(c, quad(0).map((q) => [q[0] + 2, q[1] + 2]));
  const beat = 0.5 + 0.5 * Math.cos(t * TAU * 2);
  c.globalAlpha = 0.25 + 0.2 * beat; c.fillStyle = C.violet; fillPoly(c, [corner(L + 0.5, -W - 0.5, 0), corner(L + 0.5, W + 0.5, 0), corner(-L - 0.5, W + 0.5, 0), corner(-L - 0.5, -W - 0.5, 0)].map((q) => [q[0], q[1]]));
  c.globalAlpha = 1;
  // wheels at the four corners
  c.fillStyle = '#050507';
  for (const [a, b] of [[L * 0.65, -W], [L * 0.65, W], [-L * 0.65, W], [-L * 0.65, -W]]) { const q = corner(a, b, 0.25); c.fillRect(Math.round(q[0]) - 2, Math.round(q[1]) - 2, 4, 4); c.fillStyle = C.silver; c.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 1, 1, 1); c.fillStyle = '#050507'; }
  // side walls: each of the four sides from z 0.3 to 1.0, the ones facing the camera (screen-down) drawn last
  const lo = quad(0.3), hi = quad(1.0), sides = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; sides.push({ pts: [lo[i], lo[j], hi[j], hi[i]], near: (lo[i][2] + lo[j][2]) / 2 }); }
  sides.sort((a, b) => a.near - b.near);
  for (const s of sides) { c.fillStyle = s.near > y0 ? '#1d1d26' : C.black; fillPoly(c, s.pts.map((q) => [q[0], q[1]])); }
  // the roof panel (the deck he stands on) and its silver trim
  c.fillStyle = '#26262f'; fillPoly(c, hi.map((q) => [q[0], q[1]]));
  c.fillStyle = C.silver;
  for (let i = 0; i < 4; i++) { const a = hi[i], b = hi[(i + 1) % 4]; pxLine(c, a[0], a[1], b[0], b[1], 1); }
  // the cabin, ahead of where he stands: dark glass all round, a silver roof edge (he rides the rear deck)
  const cab = (a, b, z) => corner(a, b, z), cl = [cab(L * 0.85, -W * 0.8, 1.0), cab(L * 0.85, W * 0.8, 1.0), cab(L * 0.05, W * 0.8, 1.0), cab(L * 0.05, -W * 0.8, 1.0)];
  const ch = [cab(L * 0.7, -W * 0.7, 1.7), cab(L * 0.7, W * 0.7, 1.7), cab(L * 0.15, W * 0.7, 1.7), cab(L * 0.15, -W * 0.7, 1.7)];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; c.fillStyle = (cl[i][2] + cl[j][2]) / 2 > y0 ? '#3a3058' : '#2a2440'; fillPoly(c, [cl[i], cl[j], ch[j], ch[i]].map((q) => [q[0], q[1]])); }
  c.fillStyle = '#1d1d26'; fillPoly(c, ch.map((q) => [q[0], q[1]]));
  c.fillStyle = C.silver; for (let i = 0; i < 4; i++) { const a = ch[i], b = ch[(i + 1) % 4]; pxLine(c, a[0], a[1], b[0], b[1], 1); }
  c.fillStyle = C.white; const s0 = corner(L * 0.65, -W * 0.55, 1.55), s1 = corner(L * 0.4, -W * 0.15, 1.55); pxLine(c, s0[0], s0[1], s1[0], s1[1], 1);
  // the lights: two white at the front, two red at the back (on the wall's top edge)
  for (const b of [-W * 0.7, W * 0.7]) {
    const h = corner(L, b, 0.7), r = corner(-L, b, 0.7);
    c.fillStyle = '#ffffff'; c.fillRect(Math.round(h[0]) - 1, Math.round(h[1]) - 1, 2, 2);
    c.fillStyle = '#ff3b3b'; c.fillRect(Math.round(r[0]) - 1, Math.round(r[1]) - 1, 3, 2);
    c.globalAlpha = 0.35; c.fillRect(Math.round(r[0]) - 3, Math.round(r[1]) - 2, 7, 4); c.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- the bell's toll (drawn in the air pass)
// (review r3) No bell object floating over his head any more (it read as a code-drawn icon): the BELL is shown in his
// own language, sound made visible. While it rings, a full ring of gold spectrum columns stands on the floor round him
// (the bell's partials: a few tall, most short, shimmering fast), each column outlined black with its shadow on the
// floor; on the toll they jump to full height and a gold waveform circle runs out along the floor - a ring whose edge
// vibrates with a decaying amplitude (the KRANK and its hum). Pure function of the clock and the stored times.
const PARTIAL = [1, 0.32, 0.5, 0.24, 0.78, 0.28, 0.42, 0.2];                 // the column heights round the ring
function drawToll(c, B, t, k) {
  const age = t - B.t0, toll = B.toll != null ? t - B.toll : -1, N = 24, R = 2.3;
  const rise = Math.min(1, age / 0.25), kick = toll >= 0 ? Math.max(0, 1 - toll / 0.45) : 0;
  // the columns: the far half first (behind him), then the near half
  for (const far of [true, false]) for (let j = 0; j < N; j++) {
    const a = (j / N) * TAU + 0.13, sn = Math.sin(a); if ((sn < 0) !== far) continue;
    const x = B.x + Math.cos(a) * R, y = B.y + sn * R * 0.62, X = Math.round(x * PPF), Y = Math.round(y * PPF);
    const base = PARTIAL[j % PARTIAL.length], shim = 0.75 + 0.25 * Math.sin(t * 31 + j * 2.3);
    const h = Math.max(1, Math.round((1.2 + 6.5 * base * shim * (0.55 + 0.45 * kick)) * rise * k * PPF * 0.35));
    c.globalAlpha = 0.3 * k; c.fillStyle = '#000000'; c.fillRect(X - 1, Y, 3, 1);                       // its shadow
    c.globalAlpha = k; c.fillStyle = C.black; c.fillRect(X - 1, Y - h - 1, 3, h + 1);                   // outline
    c.fillStyle = base > 0.7 ? '#f2c44e' : C.gold; c.fillRect(X, Y - h, 1, h);                          // the column
    c.fillStyle = '#fff0b0'; c.fillRect(X, Y - h, 1, 1);                                                  // its lit top
  }
  // the toll: a gold waveform circle running out along the floor, its edge ringing and dying away
  if (toll >= 0 && toll < 0.7) {
    const u = toll / 0.7, Rw = 1.2 + 9.5 * (1 - Math.pow(1 - u, 2)), amp = 0.55 * Math.exp(-toll * 6), M = Math.max(64, Math.round(Rw * PPF * 2));
    let qx = null, qy = null;
    c.globalAlpha = (1 - u) * k; c.fillStyle = u < 0.2 ? '#fff0b0' : C.gold;
    for (let i = 0; i <= M; i++) {
      const a = (i / M) * TAU, r = Rw + amp * Math.sin(a * 14 + toll * 60), X = Math.round((B.x + Math.cos(a) * r) * PPF), Y = Math.round((B.y + Math.sin(a) * r * 0.62) * PPF);
      if (qx != null) pxLine(c, qx, qy, X, Y, 1);
      qx = X; qy = Y;
    }
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- the Mosh Pit dome (its real radius)
// A dome R ft across, height R*0.45: a hard floor rim (white inner edge, violet band, black contour), a sparse dithered
// shell, latitude rings and meridians that brighten toward the top; the far half in the ground pass, the near half in
// the air pass (the players inside stay readable); a pressure ring runs inward on each beat of the 4 s countdown.
function drawDome(c, d, now, pass) {
  const age = now - d.t0, R = d.r, Hd = R * 0.45, grow = Math.min(1, age / 0.35), fade = d.end ? Math.max(0, 1 - (now - d.end) / 0.4) : 1;
  if (fade <= 0) return false;
  const k = grow * fade, half = pass === 'ground' ? -1 : 1, Rg = R * grow;
  const beat = d.beatT != null ? Math.max(0, 1 - (now - d.beatT) / 0.5) : 0;
  const P = (th, ph) => { const rr = Rg * Math.cos(ph), zz = Hd * grow * Math.sin(ph); return [Math.round((d.x + Math.cos(th) * rr) * PPF), Math.round((d.y + Math.sin(th) * rr - zz * HZ) * PPF), Math.sin(th)]; };
  const vis = (s) => (half > 0 ? s >= 0 : s < 0);
  // the shell: a sparse dither of purple over the dome's surface
  const NT = Math.max(48, Math.round(Rg * PPF * 1.2)), NP = 10;
  for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) {
    const th = (i / NT) * TAU, ph = ((j + 0.5) / NP) * (Math.PI / 2), [X, Y, s] = P(th, ph);
    if (!vis(s) || !dith(X, Y, (0.18 + 0.12 * beat) * k)) continue;
    c.globalAlpha = 0.55 * k; c.fillStyle = j > 6 ? C.violet : C.purple; c.fillRect(X, Y, 2, 2);
  }
  // latitude rings and meridians
  for (let i = 1; i <= 4; i++) {
    const ph = (i / 5) * (Math.PI / 2), n = Math.max(24, Math.ceil(TAU * Rg * PPF * Math.cos(ph) * 1.1));
    c.globalAlpha = (0.35 + 0.12 * i + 0.3 * beat) * k; c.fillStyle = i >= 3 ? C.violet : C.purple;
    for (let j = 0; j < n; j++) { const [X, Y, s] = P((j / n) * TAU, ph); if (vis(s)) c.fillRect(X, Y, 1, 1); }
  }
  for (let m = 0; m < 12; m++) {
    const th = (m / 12) * TAU + age * 0.15;
    if (!vis(Math.sin(th))) continue;
    c.globalAlpha = (0.4 + 0.3 * beat) * k; c.fillStyle = C.violet;
    const nm = Math.ceil(Rg * PPF * 1.2);
    for (let j = 0; j <= nm; j++) { const [X, Y] = P(th, (j / nm) * (Math.PI / 2)); c.fillRect(X, Y, 1, 1); }
  }
  // the floor rim
  c.globalAlpha = 0.85 * k; c.fillStyle = C.black; floorRing(c, d.x, d.y, Rg + 0.35, 2, half);
  c.globalAlpha = (0.75 + 0.25 * beat) * k; c.fillStyle = C.violet; floorRing(c, d.x, d.y, Rg, 3, half);
  c.globalAlpha = 0.9 * k; c.fillStyle = C.white; floorRing(c, d.x, d.y, Rg - 0.3, 1, half);
  if (pass === 'air') {
    // the silhouette's top edge (the outline of the dome seen from the camera)
    const B = Math.sqrt(R * R + (HZ * Hd) * (HZ * Hd)) * grow, n = Math.round(B * PPF * 2.2);
    c.globalAlpha = (0.7 + 0.3 * beat) * k; c.fillStyle = C.violet;
    for (let j = 0; j <= n; j++) { const t = Math.PI + (j / n) * Math.PI; c.fillRect(Math.round((d.x + Math.cos(t) * Rg) * PPF), Math.round((d.y + Math.sin(t) * B) * PPF), 2, 2); }
    c.globalAlpha = 0.6 * k; c.fillStyle = C.white;
    for (let j = 0; j <= n; j += 3) { const t = Math.PI + (j / n) * Math.PI; c.fillRect(Math.round((d.x + Math.cos(t) * Rg) * PPF), Math.round((d.y + Math.sin(t) * B) * PPF) + 2, 1, 1); }
    // the beat: a pressure ring running inward on the floor (the countdown)
    if (beat > 0) pressureRing(c, d.x, d.y, R * (0.25 + 0.75 * beat), beat, [C.white, C.violet, C.black]);
    // lime sparks crawling on the rim (deterministic by time quantum)
    const q = Math.floor(now * 16);
    c.fillStyle = C.lime;
    for (let i = 0; i < 10; i++) {
      const h = ((q * 7 + i * 131) * 2654435761) >>> 0, t = ((h % 1000) / 1000) * TAU;
      c.globalAlpha = 0.9 * k; c.fillRect(Math.round((d.x + Math.cos(t) * Rg) * PPF), Math.round((d.y + Math.sin(t) * Rg) * PPF) - ((h >> 10) % 4), 1, 3);
    }
  }
  c.globalAlpha = 1;
  return true;
}

function auraProfile(kind) {
  const awake = kind === 'awake', zone = kind === 'zone';
  const cols = zone ? [C.white, C.teal, '#1a8f86'] : [C.lime, C.violet, C.purple];
  const P = {
    id: `luh.${kind}`, blend: 3, restrain: 1.6, style: 'luh', palette: C, awakened: awake,
    clocks: { fast: 8, med: 2.0, slow: 0.12, slowDepth: 0.14, expand: 0.05 },
    base: {
      outline: { cols: [C.black, zone ? C.teal : C.purple], thick: [0.2, awake ? 0.7 : 0.45], pulse: 2.0, protrude: [1, awake ? 4 : 2], alpha: [0.5, 1], add: false },
      tongues: [],                               // (q14: the families below carry his aura)
      light: { col: zone ? C.teal : C.violet, r: [1, 1.6], k: [0.04, awake ? 0.18 : 0.1] },
    },
    // (q14 aura, fx.md s.18) GEOMETRIC on the beat + a dark ATMOSPHERE: small metallic squares (silver corners, lime or
    // teal edges, a black fill) in two low rings round his legs that do not turn smoothly - they SNAP a quarter turn
    // on a ~140 bpm clock (step 4, one revolution a bar); a low black-violet haze hugging the floor that trails him.
    // Idle: a few squares and thin haze; awake: two full rings and a thicker floor of haze.
    family: [
      { type: 'geometric', n: awake ? [6, 10] : [3, 6], sides: 4, size: awake ? [0.34, 0.5] : [0.28, 0.4], r: [1.05, 1.35], h: [0.06, awake ? 0.45 : 0.25], rings: awake ? 2 : 1, spin: 0.58, step: 4, selfSpin: 0, layout: 'orbit', converge: 0.3, lattice: awake, fill: 0.6, cols: [C.silver, zone ? C.teal : C.lime, C.black], front: 0.5 },
      { type: 'atmospheric', front: 0.15, mist: { n: awake ? [3, 7] : [1, 3], r: [0.8, 1.3], spread: 1.0, col: zone ? '#0d3a37' : '#2a1640', density: awake ? [0.3, 0.55] : [0.15, 0.3], drift: 0.5, life: [1.0, 1.8], h: 0.12 }, smoke: null, light: null, ghost: null },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.75, ability: 0.35, awakened: 0.15 },
    comps: [{ type: 'emit', def: 'luh.mote', rate: [0.5, awake ? 5 : 2], at: 'body', clock: 'med' }],
    trail: { style: 'blade', joint: 'feet', cols: ['#ffffff', zone ? C.teal : C.violet, C.purple], core: '#ffffff', width: 0.14, life: 0.2, minSpeed: 6, maxSpeed: 15, k: [0.3, 1] },
    motion: { tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'luh.ghost', n: 1 }] } },
    react: { takeoff: [{ v: 'luh.kick', scale: 0.7 }], land: [{ v: 'luh.kick', scale: 0.8 }, { v: 'luh.dust', n: 2 }] },
    impacts: {},
  };
  return P;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  registerLuhUlt(anime, LIVE);
  const offProp = fx.v4?.registerProp?.(CAR, drawCar);
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v?.y ?? 0, v?.x ?? 0);
  const sfx = (name, p, o = {}) => { try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const say = (p, text, pal = ['#ffffff', C.violet]) => { try { fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); } catch { /* */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const now = () => layer.now?.() ?? 0;

  const recs = new Map();
  const PROF = { base: auraProfile('base'), awake: auraProfile('awake'), zone: auraProfile('zone') };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active, zone = !!(st?.zone?.active && st.zoneId === 'luh.flawless');
      const kind = awake ? 'awake' : zone ? 'zone' : 'base';
      if (!r) { r = { au: null, kind: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.kind !== kind) { r.au?.detach?.(); r.au = v3.aura(p, PROF[kind], 'hint'); r.kind = kind; }
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('luh.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'luh fx sync'); } });

  // ---------------------------------------------------------------- live drawings (sim-time clocks)
  const ribbons = new Map();   // p -> { pts: [[x, y, t]], t0, end, beats: [t] }   the waveform behind the dash
  const pulls = new Map();     // p -> { b, t0, col }                                 a ball streaming to his hands
  const domes = new Map();     // eid -> { x, y, r, t0, beatT, end }                  Mosh Pit
  const bells = new Map();     // p -> { x, y, t0, dur, toll, hoop }                  the Bell
  const eqs = [];              // { x, y, dir, t0, dur }                              the equaliser bars
  const rings = [];            // { x, y, t0, dur, r0, r1, cols }                     bass pressure rings
  const ring = (a, r1, dur = 0.45, cols = [C.white, C.violet, C.black], r0 = 0.5) => { if (a) rings.push({ x: a.x, y: a.y, t0: now(), dur, r0, r1, cols }); };
  const ghosts = new Map();
  const ghostOn = (p, dur, col = C.purple) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every: 0.05, life: 0.24, alpha: 0.4, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  const pullOn = (p, b, col = C.violet) => { if (p && b) pulls.set(p, { b, t0: now(), col }); };
  const pullOff = (p) => pulls.delete(p);

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'luh:rhythmDribble':
        if (S === 'stance') { ribbons.set(p, { pts: [], t0: now(), end: null, beats: (e.beats || []).map((b) => now() + b) }); cx.play([{ v: 'luh.kick', scale: 0.5 }], A); sfx('luh.kick', p, { v: 0.7 }); }
        else if (S === 'dash') { ghostOn(p, 0.45); v3.speedLines(pt(p.pos, 1.0), { dir: ang(e.dir), n: 6, col: C.violet, core: '#ffffff' }); cx.play([{ v: 'luh.shard', n: 5, z: 1 }], A); sfx('luh.dash', p, { v: 0.9 }); }
        else if (S === 'accent') { ring(A, 3.2, 0.35); cx.play([{ v: 'luh.shard', n: 4, z: 1 }], A); sfx('luh.hat', p, { v: 0.8 }); }
        else if (S === 'plant') { ghostOff(p); const r = ribbons.get(p); if (r) r.end = now(); ring(A, 4.5, 0.45); cx.play([{ v: 'luh.kick', scale: 0.8 }, { v: 'luh.dust', n: 2 }], A); sfx('luh.kick', p, { v: 0.8 }); if (e.fade && p.isPlayer) say(p, 'FADEAWAY', ['#ffffff', C.lime]); }
        break;
      case 'luh:fadeaway':
        if (S === 'hop') { ghostOn(p, 0.25); cx.play([{ v: 'luh.kick', scale: 0.6 }, { v: 'luh.dust', n: 2 }], A); sfx('luh.kick', p, { v: 0.6 }); }
        else if (S === 'release') { ghostOff(p); cx.play([{ v: 'luh.spark', n: 6, z: 7 }], A); sfx('luh.eq', p, { v: 0.6 }); }
        else if (S === 'score') { ring(A, 6, 0.6, [C.white, C.lime, C.purple]); cx.play([{ v: 'luh.ring' }, { v: 'luh.shard', n: 6, z: 1 }], A); sfx('luh.score', p, { v: 0.9 }); }
        break;
      case 'luh:soundAttraction':
      case 'luh:back2MeRecall':
        if (S === 'wind' || S === 'call') { pose(p, 'luh.call', 0.7); ring(A, 5, 0.4, [C.white, C.violet, C.black], 0.4); if (e.ball) { ring(e.ball, 3, 0.35, [C.lime, C.violet, C.black]); } sfx('luh.bass', p, { v: 0.6 }); }
        else if (S === 'pull') { const b = layer.engine?.gameBalls?.().find((x) => !x.heldBy) || null; pullOn(p, b, e.type === 'luh:back2MeRecall' ? C.purple : C.violet); sfx('luh.pull', p, { v: 0.9 }); }
        else if (S === 'caught' || S === 'catch') { pullOff(p); cx.play([{ v: 'luh.flash', n: 1, z: HAND }, { v: 'luh.spark', n: 6, z: HAND }], A); ring(A, 3.5, 0.3); if (S === 'caught') sfx('luh.catch', p, { v: 1 }); }
        else if (S === 'gone' || S === 'whiff') { pullOff(p); sfx('luh.whiff', p, { v: 0.4 }); }
        break;
      case 'luh:back2Me':
        if (S === 'wind') { pose(p, 'luh.throw', 0.35); sfx('luh.kick', p, { v: 0.6 }); }
        else if (S === 'throw') { eqs.push({ x: A.x, y: A.y, dir: ang(e.dir), t0: now(), dur: 0.7 }); ring(A, 4, 0.4, [C.white, C.violet, C.black]); cx.play([{ v: 'luh.flash', n: 1, z: HAND + 1 }, { v: 'luh.spark', n: 8, z: HAND + 1 }], A); sfx('luh.eq', p, { v: 1 }); sfx('luh.bass', p, { v: 0.7 }); }
        break;
      case 'luh:tonkaCar':
        if (S === 'mount') { cx.play([{ v: 'luh.kick', scale: 0.7 }, { v: 'luh.dust', n: 3 }], A); sfx('luh.engine', p, { v: 0.9 }); }
        else if (S === 'ride') { ghostOn(p, 0.8, C.black); v3.speedLines(pt(p.pos, 0.6), { dir: ang({ x: (e.ball?.x ?? A.x) - A.x, y: (e.ball?.y ?? A.y) - A.y }), n: 6, col: C.violet, core: '#ffffff' }); }
        else if (S === 'take' || S === 'whiff') { ghostOff(p); cx.play([{ v: 'luh.dust', n: 4 }, ...(S === 'take' ? [{ v: 'luh.flash', n: 1, z: HAND }] : [])], A); sfx('luh.brake', p, { v: 0.8 }); if (S === 'take') sfx('luh.catch', p, { v: 0.8 }); }
        break;
      case 'luh:moshPit':
        if (S === 'wind') { for (let i = 0; i < 3; i++) rings.push({ x: A.x, y: A.y, t0: now() + i * 0.09, dur: 0.4, r0: 0.5, r1: MOSH.r * (0.5 + i * 0.25), cols: [C.white, C.violet, C.black] }); sfx('luh.bass', p, { v: 0.9 }); }
        else if (S === 'open') { domes.set(e.eid, { x: A.x, y: A.y, r: e.r || MOSH.r, t0: now(), beatT: now(), end: null }); sfx('luh.dome', p, { v: 1 }); if (p.isPlayer || e.holder?.isPlayer) { try { fx.label?.('MOSH PIT', A.x, A.y, 9, { pal: ['#ffffff', C.violet] }); } catch { /* */ } } }
        else if (S === 'beat') { const d = domes.get(e.eid); if (d) d.beatT = now(); sfx('luh.tick', p, { v: 0.8 }); if (e.holder) { try { fx.label?.(String(e.n), e.holder.pos.x, e.holder.pos.y, 7.5, { pal: ['#ffffff', C.violet], follow: e.holder }); } catch { /* */ } } }
        else if (S === 'rip') { const d = domes.get(e.eid); if (d) { d.beatT = now(); d.end = now() + 0.2; } if (e.victimAt) cx.play([{ v: 'luh.flash', n: 1, z: HAND }, { v: 'luh.shard', n: 8, z: HAND }], pt(e.victimAt)); sfx('luh.rip', p, { v: 1 }); }
        else if (S === 'clear') { const d = domes.get(e.eid); if (d) d.end = now(); sfx('luh.whiff', p, { v: 0.5 }); }
        else if (S === 'pull') pullOn(p, layer.engine?.gameBalls?.().find((x) => !x.heldBy) || null);
        else if (S === 'caught' || S === 'gone') { pullOff(p); if (S === 'caught') { cx.play([{ v: 'luh.flash', n: 1, z: HAND }, { v: 'luh.spark', n: 8, z: HAND }], A); sfx('luh.catch', p, { v: 1 }); } }
        break;
      case 'luh:bell':
        if (S === 'ring') { bells.set(p, { x: A.x, y: A.y, t0: now(), dur: e.dur || BELL.ring, toll: null }); sfx('luh.bell', p, { v: 1 }); }
        else if (S === 'toll') {
          const B = bells.get(p); if (B) B.toll = now();
          rings.push({ x: A.x, y: A.y, t0: now(), dur: 0.5, r0: 0.6, r1: e.r || BELL.r, cols: [C.white, C.violet, C.black] });
          rings.push({ x: A.x, y: A.y, t0: now() + 0.12, dur: 0.55, r0: 0.6, r1: (e.r || BELL.r) * 1.3, cols: [C.lime, C.violet, C.black] });
          for (const q of e.victimsAt || []) cx.play([{ v: 'luh.stun', n: 1, z: HEAD + 0.4 }, { v: 'luh.dust', n: 2 }], pt(q));
          sfx('luh.bass', p, { v: 1 });
        }
        else if (S === 'takeoff') { ghostOn(p, 0.5); v3.speedLines(pt(p.pos, 2), { dir: ang({ x: (e.hoop?.x ?? A.x) - A.x, y: (e.hoop?.y ?? A.y) - A.y }), n: 7, col: C.gold, core: '#ffffff' }); }
        else if (S === 'rim') { ghostOff(p); ring(e.hoop ? { x: e.hoop.x, y: e.hoop.y } : A, 7, 0.55, [C.white, C.gold, C.black]); sfx('luh.slam', p, { v: 1 }); }
        else if (S === 'score') { say(p, '+3', ['#ffffff', C.gold]); sfx('luh.score', p, { v: 1 }); }
        break;
      case 'luh:flawless':
        if (S === 'on') { cx.play([{ v: 'luh.zring', scale: 0.8 }], A); sfx('luh.zone', p, { v: 0.8 }); }
        else if (S === 'fake') { cx.play([{ v: 'luh.zring', scale: 0.5 }], A); }
        else if (S === 'ankle' && e.victimAt) { cx.play([{ v: 'luh.zring', scale: 0.7 }, { v: 'luh.dust', n: 3 }], pt(e.victimAt)); sfx('luh.kick', p, { v: 0.9 }); }
        else if (S === 'fakeSteal' || S === 'passBlock') { cx.play([{ v: 'luh.flash', n: 1, z: HAND }, { v: 'luh.zring', scale: 0.6 }], A); sfx('luh.catch', p, { v: 0.8 }); }
        break;
      case 'luh:awaken':
        if (S === 'end') { for (const [k, d] of domes) if (!d.end) d.end = now(); }
        break;
      default: break;
    }
  });

  // ---------------------------------------------------------------- ground pass: far halves, rings, EQ shadows
  const hookGround = (c) => {
    try {
      const t = now();
      for (let i = rings.length - 1; i >= 0; i--) {
        const R = rings[i], u = (t - R.t0) / R.dur;
        if (u > 1) { rings.splice(i, 1); continue; }
        if (u < 0) continue;
        const e = 1 - Math.pow(1 - u, 3);
        pressureRing(c, R.x, R.y, R.r0 + (R.r1 - R.r0) * e, 1 - u * u, R.cols);
      }
      for (const [k, d] of domes) if (!drawDome(c, d, t, 'ground')) domes.delete(k);
    } catch (e) { layer.report?.(e, 'luh fx ground'); }
  };
  // ---------------------------------------------------------------- air pass: the ribbon, the stream, the bars, the bell
  const hookAir = (c) => {
    try {
      const t = now();
      // the waveform ribbon behind the dash: his path, two strands offset by a sine across it, wider on each beat
      for (const [p, r] of ribbons) {
        if (!anime.world.athletes.includes(p) || (r.end != null && t - r.end > 0.45)) { ribbons.delete(p); continue; }
        if (r.end == null) { const last = r.pts[r.pts.length - 1]; if (!last || Math.hypot(last[0] - p.pos.x, last[1] - p.pos.y) > 0.25) r.pts.push([p.pos.x, p.pos.y, t]); if (r.pts.length > 64) r.pts.shift(); }
        const fadeAll = r.end != null ? 1 - (t - r.end) / 0.45 : 1;
        let beat = 0; for (const b of r.beats) if (t >= b) beat = Math.max(beat, 1 - (t - b) / 0.2);
        for (let s = 0; s < 2; s++) {
          let px = null, py = null;
          for (let i = 0; i < r.pts.length; i++) {
            const P = r.pts[i], Q = r.pts[Math.min(r.pts.length - 1, i + 1)], O = r.pts[Math.max(0, i - 1)];
            const dx = Q[0] - O[0], dy = Q[1] - O[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
            const age = t - P[2], a = Math.max(0, 1 - age / 0.5) * fadeAll;
            const amp = (0.55 + 0.5 * beat) * (s ? -1 : 1) * Math.sin(i * 0.9 - t * 18);
            const x = (P[0] + nx * amp) * PPF, y = (P[1] + ny * amp - 1.2 * HZ) * PPF;
            if (px != null && a > 0.05) {
              c.globalAlpha = a * 0.8; c.fillStyle = C.black; pxLine(c, px, py + 1, x, y + 1, 2);
              c.globalAlpha = a; c.fillStyle = s ? C.lime : C.violet; pxLine(c, px, py, x, y, 1 + (beat > 0.5 ? 1 : 0));
            }
            px = x; py = y;
          }
        }
        c.globalAlpha = 1;
      }
      // the stream: the ball carried to his hands on a violet wave (two strands and running dots)
      for (const [p, s] of pulls) {
        const b = s.b;
        if (!b || b.heldBy || !anime.world.athletes.includes(p) || t - s.t0 > 2.5) { pulls.delete(p); continue; }
        const x0 = b.x * PPF, y0 = (b.y - (b.z || 0) * HZ) * PPF, x1 = p.pos.x * PPF, y1 = (p.pos.y - ((p.z || 0) + CHEST) * HZ) * PPF;
        const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, N = Math.max(8, Math.round(L / 2));
        for (let k = 0; k < 2; k++) {
          let qx = x0, qy = y0;
          for (let i = 1; i <= N; i++) {
            const u = i / N, w = Math.sin(u * Math.PI) * 4 * Math.sin(u * 10 - t * 20 + k * Math.PI);
            const x = x0 + dx * u + nx * w, y = y0 + dy * u + ny * w;
            c.globalAlpha = 0.85; c.fillStyle = k ? C.lime : s.col; pxLine(c, qx, qy, x, y, 1);
            qx = x; qy = y;
          }
        }
        c.fillStyle = C.white;
        for (let i = 0; i < 4; i++) { const u = ((t * 2.5 + i / 4) % 1); c.fillRect(Math.round(x0 + dx * u), Math.round(y0 + dy * u), 2, 2); }
        c.globalAlpha = 1;
      }
      // the equaliser bars: a fan of lime columns in front of the throw, bouncing on their own clocks, black outline
      for (let i = eqs.length - 1; i >= 0; i--) {
        const Q = eqs[i], u = (t - Q.t0) / Q.dur;
        if (u > 1) { eqs.splice(i, 1); continue; }
        const k = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
        for (let j = 0; j < 9; j++) {
          const a = Q.dir + (j - 4) * 0.22, rr = 2.6, x = Q.x + Math.cos(a) * rr, y = Q.y + Math.sin(a) * rr;
          const h = Math.max(1, Math.round((3 + 6 * Math.abs(Math.sin(t * 14 + j * 1.7))) * k * PPF * 0.35));
          const X = Math.round(x * PPF), Y = Math.round(y * PPF);
          c.globalAlpha = 0.3 * k; c.fillStyle = '#000000'; c.fillRect(X - 1, Y, 4, 2);
          c.globalAlpha = k; c.fillStyle = C.black; c.fillRect(X - 1, Y - h - 1, 4, h + 1);
          c.fillStyle = C.lime; c.fillRect(X, Y - h, 2, h);
          c.fillStyle = C.white; c.fillRect(X, Y - h, 2, 1);
        }
        c.globalAlpha = 1;
      }
      for (const [k, d] of domes) drawDome(c, d, t, 'air');
      // the bell's toll: gold spectrum columns round him while it rings, the waveform circle on the toll; gone after
      for (const [p, B] of bells) {
        const age = t - B.t0, life = B.dur + 0.7;
        if (age > life || !anime.world.athletes.includes(p)) { bells.delete(p); continue; }
        const k = age > B.dur + 0.25 ? Math.max(0, 1 - (age - B.dur - 0.25) / 0.45) : 1;
        drawToll(c, B, t, k);
      }
    } catch (e) { layer.report?.(e, 'luh fx air'); }
  };
  anime.hooks.draw.ground.push(hookGround);
  anime.hooks.draw.air.push(hookAir);

  const bus = layer.bus;
  const offs = [bus.on('ability:fail', (e) => { try { if (e.ab?.id?.startsWith('luh.') && e.who?.isPlayer) sfx('luh.whiff', e.who, { v: 0.35 }); } catch { /* */ } })];
  sync();
  return {
    recs, domes, bells, pulls,
    off: () => {
      offCues(); offProp?.(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p);
      const rm = (arr, fn) => { const i = arr.indexOf(fn); if (i >= 0) arr.splice(i, 1); };
      rm(anime.hooks.draw.ground, hookGround); rm(anime.hooks.draw.air, hookAir);
      ribbons.clear(); pulls.clear(); domes.clear(); bells.clear(); eqs.length = 0; rings.length = 0;
    },
  };
}
export { HEAD, HAND };
