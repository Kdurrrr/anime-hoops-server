// HONORED ONE's Awakening, "THE STRONGEST OF TODAY", as a live cinematic with the real player, and his live ultimate
// overlay. Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: FORCES, NOT ORBS. He starts beaten - slumped, head down, the defender over him - in a warm dream
// light; he rises off the floor with his arms open and nothing can reach him (dust drifting in STOPS at a ring round
// him and slides along it: the infinity). Blue at one hand PULLS (the air and the floor's dust are dragged into it), Red
// at the other PUSHES (an angular wave and fragments thrown out), the hands bring them together, the world implodes
// for a frame, and Purple goes OUT in a line at the defender, erasing a trench in the floor.
// Reference (quality/research/honoredone.md, OBSERVED 04:18.7-04:38.7): on his back with the opponent over him, the
// amber dream sky, arms spread and calm, a pure blue frame, standing in a white flash, blue in one hand and red in the
// other, pink-purple between them, a purple flash and a magenta-purple ring. Adapted: he is slumped (the rig has no
// lie-down in a cinematic), the dream is a warm wash and rising motes, the cores ride his REAL hands (C.joint).
// The six phases (3.0 s, the Style's hold):
//   ESTABLISHMENT 0 - 0.6   wide on him and the defender (z 0.76); warm amber; he is slumped low, head down
//   ANTICIPATION  0.6 - 1.2 he rises and lifts off the floor, chin up, arms open wide; one blue frame; the infinity
//                           forms (motes stop at the ring and slide round it); the camera tilts up with him
//   ESCALATION    1.2 - 2.0 BLUE at the strong hand (hips turn to it; the air and the floor's dust pulled in), RED at
//                           the weak hand (hips swing; an angular push and thrown fragments), the hands meet in front,
//                           a crackling filament between the two cores, the camera closes on the hands
//   CLIMAX        2.05      the implosion (THE PICTURE ITSELF pulled in toward his hands, the violet void showing round
//                           it), then PURPLE ERASES THE PICTURE: a band cut out of the frame along the line to the
//                           defender and past the edge, void inside, white-hot lips that close; a sphere driven out,
//                           a trench erased in the floor; arms thrust; he lands (no white frame, no flat frames)
//   AFTERMATH     2.15-2.65 the trench smoulders, dust rolls off its edges, the title; the frame holds the defender
//   RETURN        2.65 - 3.0 camera, light and body home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, lerp } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#F7E8FF', hot: '#FFFFFF', mid: '#9B3CFF', deep: '#160A2E', gold: '#5CE6FF', pink: '#E23CFF', pinkLo: '#3A1466', ink: '#08061A', dark: '#120A24', bright: '#E23CFF', amber: '#FFB861', amberLo: '#B86A2E' };
const B = { core: '#E6F7FF', mid: '#3A6BFF', hi: '#5CE6FF', lo: '#1B2E8C' };
const R = { core: '#FFE9E6', mid: '#FF2B3C', lo: '#8C0A20' };
const DUR = AWAKEN.hold;                      // 3.0
const T_RISE = 0.6, T_OPEN = 1.05, T_BLUEF = 1.16, T_BLUE = 1.22, T_RED = 1.55, T_MEET = 1.78, T_IMP = 1.98, T_PURPLE = 2.05, T_AFTER = 2.15, T_HOME = 2.65;
const INF = 2.3;                               // ft: the radius nothing crosses
const J = {}, J2 = {};
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const hand = (C, n, out) => (C.joint ? C.joint(n, out) : { x: C.hx + (n === 'handS' ? 1 : -1) * (C.m || 1) * 1.2, y: C.hy, z: 4.6 });
// where Purple goes: at the nearest opponent (cached at its first use), else straight ahead of where he faces
function aim(C) {
  if (C.R.aim) return C.R.aim;
  let best = null, bd = Infinity;
  for (const a of (C.foes ? C.foes() : [])) { const d = Math.hypot(a.pos.x - C.x, a.pos.y - C.y); if (d < bd) { bd = d; best = a; } }
  const ang = best ? Math.atan2(best.pos.y - C.y, best.pos.x - C.x) : ((C.m || 1) > 0 ? 0 : Math.PI);
  return (C.R.aim = { ang, cx: Math.cos(ang), cy: Math.sin(ang) });
}
// a pixel core: a dark contour, the body, a white heart; r px
function core(g, x, y, z, r, cols, a = 1) {
  if (a <= 0 || r < 0.5) return;
  const c = g.c, px = Math.round(g.X(x)), py = Math.round(g.Y(y, z)), R0 = Math.max(1, Math.round(r));
  c.globalAlpha = a;
  for (let dy = -R0 - 1; dy <= R0 + 1; dy++) for (let dx = -R0 - 1; dx <= R0 + 1; dx++) {
    const d = Math.hypot(dx, dy); if (d > R0 + 0.6) continue;
    c.fillStyle = d > R0 - 0.4 ? cols[2] : d < R0 * 0.45 ? cols[0] : cols[1]; c.fillRect(px + dx, py + dy, 1, 1);
  }
  c.globalAlpha = 1;
}
// THE CLIMAX, part 1 - the implosion: the PICTURE ITSELF pulled toward the point between his hands (a copy of the
// frame drawn shrunk about that point, the void of the deep violet showing at its edges, a thin violet rim round the
// shrunk picture). Drawn before him, so he stays whole. (X, Y) world px; k 0..1 the pull.
let CV = null, CX = null;
function grab(g) {
  const cv = g.c.canvas;
  if (!cv || !cv.width || typeof document === 'undefined') return null;
  if (!CV) { CV = document.createElement('canvas'); CX = CV.getContext('2d'); }
  if (CV.width !== cv.width || CV.height !== cv.height) { CV.width = cv.width; CV.height = cv.height; }
  CX.setTransform(1, 0, 0, 1, 0, 0); CX.globalCompositeOperation = 'copy'; CX.drawImage(cv, 0, 0); CX.globalCompositeOperation = 'source-over';
  return cv;
}
function pinch(g, X, Y, k) {
  if (!(k > 0.01)) return;
  const c = g.c, cam = g.cam || { x: 0, y: 0 };
  try {
    const cv = grab(g); if (!cv) return;
    const sc = g.W ? cv.width / g.W : 1, cx = (X - cam.x) * sc, cy = (Y - cam.y) * sc, s = 1 - 0.72 * k, w = cv.width * s, h = cv.height * s, x0 = cx - cx * s, y0 = cy - cy * s;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = P.ink; c.fillRect(0, 0, cv.width, cv.height);
    // the void: a dithered deep violet thinning toward the frame's edge
    c.fillStyle = P.deep; const st = Math.max(2, Math.round(2 * sc));
    for (let y = 0; y < cv.height; y += st) for (let x = ((y / st) & 1) * st; x < cv.width; x += st * 2) c.fillRect(x, y, Math.ceil(sc), Math.ceil(sc));
    c.drawImage(CV, x0, y0, w, h);
    c.strokeStyle = P.mid; c.lineWidth = Math.max(1, Math.round(sc)); c.strokeRect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
    c.strokeStyle = P.pink; c.globalAlpha = 0.6; c.strokeRect(Math.round(x0) - sc + 0.5, Math.round(y0) - sc + 0.5, Math.round(w) + 2 * sc - 1, Math.round(h) + 2 * sc - 1);
    c.restore();
  } catch { try { c.restore(); } catch { /* */ } }
}
// THE CLIMAX, part 2 - Purple ERASES THE PICTURE: a band cut out of the frame along the line, from his hands to past
// the frame's edge (the sphere's width), nothing inside it but the void - a dithered violet dark with a few torn-off
// pixels of the picture drifting in it - and white-hot, then violet, ragged lips; it closes from the lips inward.
// (X, Y) world px of the start, (dx, dy) the screen direction, L px reached, hw px half-width.
function erase(g, X, Y, dx, dy, L, hw, lt, seed) {
  if (!(hw > 0.5) || !(L > 1)) return;
  const c = g.c, nx = -dy, ny = dx, n = Math.ceil(L / 2), J = (i, s) => (rnd(seed + i * 7 + s + Math.floor(lt * 20) * 13) - 0.5) * 3;
  // the cut-out: drawn as 2 px slices across the band
  for (let i = 0; i <= n; i++) {
    const t = i * 2, x = X + dx * t, y = Y + dy * t, taper = Math.min(1, 0.35 + t / 26), h = hw * taper, h0 = h + J(i, 1), h1 = h + J(i, 2);
    for (let j = -Math.round(h1); j <= Math.round(h0); j++) {
      const px = Math.round(x + nx * j), py = Math.round(y + ny * j), edge = Math.min(h0 - j, j + h1);
      c.fillStyle = edge < 1 ? P.hot : edge < 2.2 ? (lt < 0.2 ? P.core : P.pink) : edge < 3.4 ? P.mid : ((px + py) & 1) && edge > 5 ? P.deep : P.ink;
      c.fillRect(px, py, 2, 2);
    }
  }
  // torn-off pixels of the picture drifting in the void
  for (let i = 0; i < 26; i++) {
    const t = rnd(seed + i * 3) * L, o = (rnd(seed + i * 5) - 0.5) * hw * 1.4, dr = lt * (6 + rnd(seed + i) * 10);
    c.fillStyle = [P.core, P.pinkLo, P.mid, '#c08a5a'][i & 3];
    c.fillRect(Math.round(X + dx * (t + dr) + nx * o), Math.round(Y + dy * (t + dr) + ny * o), 1 + (i % 3 === 0), 1);
  }
  if (g.l) { g.l.globalAlpha = 0.35; g.l.strokeStyle = P.mid; g.l.lineWidth = hw * 2.6; g.l.beginPath(); g.l.moveTo(X, Y); g.l.lineTo(X + dx * L, Y + dy * L); g.l.stroke(); g.l.globalAlpha = 1; }
}
const EASEin = (x) => x * x * x;
// the INFINITY: motes drift in from outside and STOP at the ring, then slide round it (a gap nothing crosses)
function infinity(g, lt, x, y, n, seed, a, r0 = INF) {
  const c = g.c;
  for (let i = 0; i < n; i++) {
    const h = (j) => rnd(seed + i * 17 + j), born = h(1) * 0.8, tau = lt - born; if (tau < 0) continue;
    const r = Math.max(r0, 6 - tau * (3 + h(2) * 3)), slide = r <= r0 ? (tau - (6 - r0) / (3 + h(2) * 3)) * (h(3) < 0.5 ? 1.4 : -1.4) : 0, ang = h(4) * 6.283 + slide;
    const z = 0.5 + h(5) * 4.5, X = Math.round(g.X(x + Math.cos(ang) * r)), Y = Math.round(g.Y(y + Math.sin(ang) * r * 0.62, z));
    c.globalAlpha = a * (r <= r0 ? 1 : 0.55); c.fillStyle = r <= r0 ? B.core : B.hi; c.fillRect(X, Y, 1, 1);
    if (r <= r0 && (i + Math.floor(lt * 12)) % 3 === 0) { c.fillStyle = B.mid; c.fillRect(X + (Math.sin(ang) > 0 ? 1 : -1), Y, 1, 1); }
  }
  c.globalAlpha = 1;
}

const script = {
  id: 'honoredone', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: 2.16, d: 0.6, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.2], [T_RISE, 0.2], [T_OPEN, 0, 'io'], [T_BLUE, 0.35, 'io'], [T_RED, -0.35, 'io'], [T_MEET, 0, 'io'], [T_PURPLE, 0.15, 'snap'], [2.6, 0.1], [DUR, 0]],
    // slumped and beaten, then up, off the floor, weightless; the landing comes with Purple
    crouch: [[0, 0.85], [T_RISE, 0.88], [0.95, 0.05, 'io'], [T_MEET, 0.12, 'io'], [T_IMP, 0.28, 'io'], [T_PURPLE, 0.05, 'snap'], [2.2, 0.42, 'back'], [2.6, 0.2, 'io'], [DUR, 0.1]],
    drop: [[0, 0.35], [T_RISE, 0.36], [0.9, 0, 'io']],
    lift: [[0, 0], [0.85, 0], [T_OPEN, 0.45, 'out3'], [T_MEET, 0.6, 'io'], [T_IMP, 0.66], [T_PURPLE + 0.06, 0, 'in3'], [DUR, 0]],
    lf: [[0, 0.45], [T_RISE, 0.48], [T_OPEN, -0.16, 'io'], [T_MEET, 0.06, 'io'], [T_IMP, -0.12, 'io'], [T_PURPLE, 0.34, 'snap'], [2.3, 0.1, 'back'], [DUR, 0, 'io']],
    lr: [[0, 0.06], [T_RISE, 0.06], [T_OPEN, 0], [T_BLUE, 0.12, 'io'], [T_RED, -0.14, 'io'], [T_MEET, 0, 'io'], [DUR, 0]],
    hip: [[0, 0], [T_OPEN, 0], [T_BLUE, 0.36, 'io'], [T_RED, -0.36, 'io'], [T_MEET, 0, 'io'], [T_PURPLE, 0.12, 'snap'], [2.4, 0, 'out3']], hipLag: 0.09, hipFollow: 0.7,
    nod: [[0, 1], [T_RISE, 0.95], [0.9, 0.2, 'io'], [T_OPEN, -0.35, 'io'], [T_BLUE, -0.15], [T_MEET, 0.25, 'io'], [T_PURPLE, -0.1, 'snap'], [2.5, 0, 'out3'], [DUR, 0]],
    wide: [[0, 0.15], [T_RISE, 0.15], [T_OPEN, 0.1, 'io'], [T_MEET, 0.12], [T_PURPLE, 0.55, 'snap'], [2.4, 0.4], [DUR, 0, 'io']],
    // limp, then wide open (palms out at the shoulders), the strong hand reaches (Blue), the weak hand shoves (Red),
    // both meet in front of the chest, both thrust at the defender
    hS: [[0, [0.3, 0.3, -2.0]], [T_RISE, [0.3, 0.3, -2.0]], [T_OPEN, [0.05, 2.0, 0.05], 'out3'], [T_BLUE, [0.45, 2.15, 0.25], 'io'], [T_RED, [0.3, 1.9, 0.0], 'io'], [T_MEET, [0.75, 0.2, 0.0], 'io'], [T_IMP, [0.65, 0.1, 0.05]], [T_PURPLE, [1.45, 0.25, 0.1], 'snap'], [2.3, [1.25, 0.35, -0.1]], [2.7, [0.4, 0.6, -1.4], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.3, 0.3, -2.0]], [T_RISE, [0.3, 0.3, -2.0]], [T_OPEN, [0.05, 2.0, 0.05], 'out3'], [T_BLUE, [0.0, 1.85, 0.0], 'io'], [T_RED - 0.06, [-0.1, 1.6, -0.1], 'io'], [T_RED, [0.4, 2.35, 0.2], 'snap'], [T_MEET, [0.75, 0.2, 0.15], 'io'], [T_IMP, [0.65, 0.1, 0.2]], [T_PURPLE, [1.45, 0.25, 0.3], 'snap'], [2.3, [1.25, 0.35, 0.05]], [2.7, [0.4, 0.6, -1.4], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    // the toes hang while he floats; he lands Purple with the strong foot back (a plant)
    fS: [[0, [0.05, 0.5, 0]], [T_PURPLE, [0.05, 0.5, 0]], [2.12, [-0.4, 0.6, 0], 'out3'], [2.7, [-0.3, 0.6, 0]], [DUR, [0.05, 0.5, 0]]],
    fSon: [[0, 0], [T_PURPLE, 0], [2.08, 1, 'snap'], [2.7, 1], [DUR, 0]],
    hair: 1.4,
    ballOn: [[0, 0]],
  },
  lens: {
    follow: 1,
    // wide on the beaten man and the one over him; a slow tilt up as he rises (weightless, a slow roll); in on the
    // forces; a hard push into the hands; the frame runs down the line Purple took and holds the defender
    z: [[0, 1], [0.42, 0.76, 'crit'], [T_RISE, 0.78], [T_OPEN, 1.3, 'crit'], [T_RED, 1.42, 'io'], [1.96, 1.85, 'push'], [T_PURPLE, 1.55, 'snap'], [2.28, 1.3, 'crit'], [2.5, 1.2], [2.95, 1, 'io']],
    target: [[0, 'hero'], [0.42, 'pair:defender', 'crit'], [T_RISE, 'pair:defender'], [T_OPEN, 'hero', 'crit'], [T_AFTER, 'hero'], [2.3, 'pair:defender', 'crit'], [T_HOME, 'pair:defender'], [2.94, 'hero', 'io']],
    oy: [[0, 0], [T_RISE, 0.06], [T_OPEN, -0.04, 'io'], [1.96, 0.02], [T_PURPLE, 0.05, 'snap'], [2.95, 0, 'io']],
    roll: [[0, 0], [T_RISE, 0], [T_OPEN, -1.6, 'io'], [T_RED, 1.4, 'io'], [1.96, -0.6, 'io'], [T_PURPLE, 2.4, 'snap'], [2.5, 0, 'out3']],
    fz: [[0, 2.6], [T_RISE, 2.6], [T_OPEN, 4.3, 'crit'], [1.96, 4.4], [T_PURPLE, 3.3, 'snap'], [2.6, 3.3]],
  },
  shake: [{ t: T_RED, amp: 1.0, f: 16, d: 9 }, { t: T_PURPLE + 0.02, amp: 2.4, f: 12, d: 6, f2: 23 }],
  kick: [{ t: T_RED, amp: 3, dir: 'side', f: 12 }, { t: T_PURPLE, amp: 8, dir: 'foe', f: 8.5, damp: 0.5, roll: -1.2 }, { t: 2.12, amp: 2, dir: 'down', f: 10 }],
  stage: {
    col: '#05040E',
    dark: [[0, 0], [0.42, 0.28, 'out'], [T_RISE, 0.36], [T_OPEN, 0.78, 'io'], [T_BLUEF, 0.82], [T_BLUE, 0.86], [T_IMP, 0.95, 'io'], [T_PURPLE, 0.5, 'hold'], [2.3, 0.8, 'out3'], [T_HOME, 0.7], [2.95, 0, 'io']],
    pool: [[0, 66], [T_RISE, 62], [T_OPEN, 50, 'io'], [T_IMP, 30, 'io'], [T_PURPLE, 60, 'hold'], [T_HOME, 66], [2.95, 80]],
    bars: [[0, 0], [0.3, 0.1, 'out3'], [T_HOME, 0.1], [2.95, 0, 'io']],
    rimCol: B.hi, rim: [[0, 0], [T_RISE, 0], [T_OPEN, 0.6], [T_RED, 0.8], [T_IMP, 1], [T_PURPLE, 1, 'hold'], [2.5, 0.5], [2.95, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_OPEN, 0.2], [T_IMP, 0.3], [T_PURPLE, 0.8, 'hold'], [T_HOME, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_PURPLE, 2.2], [T_PURPLE + 0.01, 6, 'snap'], [DUR, 4]],
    vignCol: '#03020A', vign: [[0, 0], [T_RISE, 0.3], [T_OPEN, 0.7], [T_HOME, 0.7], [2.95, 0]],
    // the dream: warm, then gone cold the instant he opens his arms
    wash: { col: '#FF9A3C', a: [[0, 0], [0.3, 0.26, 'io'], [T_RISE, 0.28], [0.95, 0.08, 'io'], [T_OPEN, 0]] },
    mono: [[0, 0], [1.92, 0, 'io'], [T_IMP, 0.6, 'io'], [T_PURPLE - 0.01, 0.6], [T_PURPLE, 0, 'hold']],
  },
  aura: {
    k: [[0.6, 0], [T_OPEN, 0.35, 'io'], [T_RED, 0.55], [T_IMP, 0.2, 'io'], [T_PURPLE, 1.3, 'hold'], [2.4, 0.8], [2.92, 0, 'io']],
    h: 11, amp: 0.7, speed: 0.6, side: 2, w: 2, alpha: 0.7, cols: [P.core, B.hi, P.pink, P.mid, P.deep],
  },
  // (q14 climax pass: no white frame and no flat impact frames - the picture itself is pulled to a point, then erased
  // along the line: pinch() and erase())
  flash: [{ t: T_BLUEF, d: 0.04, col: B.mid, a: 0.55 }],
  plant: {
    sfx: 'live.honoredone.land', v: 0.8,
    fx: [{ d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C, it) => g.wave({ x: it.x, y: it.y, lt, dur: 0.45, r0: 0.2, r1: 2.4, w0: 1, w1: 1, cols: [P.core, P.mid, P.deep] }) }],
  },
  cues: [
    { t: 0.0, sfx: 'live.honoredone.dream', v: 0.7 },
    { t: T_RISE, sfx: 'live.honoredone.rise', v: 0.8 },
    { t: 0.95, sfx: 'live.honoredone.infinity', v: 0.7 },
    { t: T_BLUE, sfx: 'live.honoredone.blue', v: 0.9 },
    { t: T_RED, sfx: 'live.honoredone.red', v: 0.95 },
    { t: T_MEET, sfx: 'live.honoredone.merge', v: 0.85 },
    { t: T_IMP, sfx: 'live.honoredone.purple', v: 1 },
    { t: T_PURPLE, ghost: { col: P.pink, tint: 0.55, life: 0.35, alpha: 0.5, add: true }, at: T_IMP },
  ],
  fx: [
    // -- ESTABLISHMENT: warm motes rising slowly round him (the dream sky)
    { t: 0, d: 1.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 1, shape: 'px', radial: false, r: [0.5, 6], z: [0, 3], up: [0.6, 1.6], turb: 0.4, life: [0.8, 1.2], loop: 0.9, until: 0.4, cols: [P.hot, P.amber, P.amberLo], alpha: 0.75 * (1 - sat((lt - 0.8) / 0.3)), split: true }) },
    // -- ANTICIPATION: the infinity forms round him (and stays till the end)
    { t: 0.9, d: DUR - 0.9, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const T = lt + 0.9, a = sat(lt / 0.3) * (1 - sat((T - T_HOME) / 0.3)) * (T > T_IMP && T < 2.3 ? 0.25 : 1); infinity(g, lt, C.hx, C.hy, 26, C.seed + 2, a); } },
    { t: 0.95, d: DUR - 0.95, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const T = lt + 0.95, a = 0.6 * sat(lt / 0.25) * (1 - sat((T - T_HOME) / 0.3)); g.ring({ x: C.hx, y: C.hy, r: INF, w: 1, col: B.hi, alpha: a, kind: 'dash', n: 24, frac: 0.7, rot: lt * 0.5 }); } },
    // -- BLUE (1.22): a core in the strong hand; the air spirals into it from far out, the floor's dust is dragged in
    { t: T_BLUE, d: T_IMP - T_BLUE, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const h = hand(C, 'handS', J), r = 1 + 2.4 * sat(lt / 0.3) + Math.sin(lt * 30) * 0.4; core(g, h.x, h.y, h.z, r, [B.core, B.mid, B.lo]); g.glow(h.x, h.y, h.z, 10 + r * 3, B.mid, 0.55, 1, 3); } },
    { t: T_BLUE, d: T_MEET - T_BLUE + 0.1, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const h = hand(C, 'handS', J); g.gather({ x: h.x, y: h.y, z: h.z, lt, n: 26, seed: C.seed + 3, r: [3, 7.5], z0: [0, 8], dur: [0.3, 0.5], loop: 0.5, until: T_MEET - T_BLUE - 0.2, swirl: 2.4, pow: 2.8, len: 0.07, cols: [B.lo, B.mid, B.hi], core: B.core, glow: B.mid, split: true }); } },
    { t: T_BLUE, d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const h = hand(C, 'handS', J); g.gather({ x: h.x, y: h.y, z: h.z, lt, n: 14, seed: C.seed + 4, r: [2, 5], z0: [0, 0.3], dur: [0.4, 0.6], stagger: 0.2, swirl: 0.8, pow: 3.2, len: 0.12, size: 2, cols: ['#2a2a44', '#4a5a8a', B.hi], split: true }); } },
    { t: T_BLUE, d: 0.32, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const h = hand(C, 'handS', J); g.wave({ x: h.x, y: h.y, lt, dur: 0.3, r0: 5, r1: 0.5, ease: 'in3', w0: 1, w1: 2, cols: [B.lo, B.mid, B.hi], kind: 'dash', n: 12, frac: 0.5, rot: -lt * 6 }); } },
    // -- RED (1.55): a core in the weak hand that PUSHES: an angular wave standing out from the hand, fragments thrown
    { t: T_RED, d: T_IMP - T_RED, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const h = hand(C, 'handW', J2), r = (lt < 0.05 ? 3.6 - lt * 30 : 1.4 + 1.6 * sat((lt - 0.05) / 0.2)); core(g, h.x, h.y, h.z, r, [R.core, R.mid, R.lo]); g.glow(h.x, h.y, h.z, 8 + r * 3, R.mid, 0.5, 1, 3); } },
    { t: T_RED + 0.04, d: 0.36, pass: 'front', tag: 'waves', fn: (g, lt, C) => { const h = hand(C, 'handW', J2); for (let k = 0; k < 2; k++) g.wave({ x: h.x, y: h.y, z: h.z, sq: 0.9, lt: lt - k * 0.08, dur: 0.26, r0: 0.3, r1: 3.6 - k, w0: 2, w1: 1, kind: 'poly', n: 7, rot: 0.4 + k, cols: [R.core, R.mid, R.lo] }); } },
    { t: T_RED + 0.04, d: 0.6, pass: 'split', tag: 'debris', fn: (g, lt, C) => { const h = hand(C, 'handW', J2), dir = (C.m || 1) > 0 ? Math.PI : 0; g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 16, seed: C.seed + 5, shape: 'shard', dir, spread: 1.6, speed: [8, 18], up: [-1, 6], grav: 18, drag: 1.6, life: [0.3, 0.55], size: [1, 2], spin: 12, cols: [R.core, R.mid, R.lo], core: R.core, split: true }); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 12, seed: C.seed + 6, shape: 'streak', dir, spread: 1.3, speed: [12, 24], up: [-2, 3], drag: 3, life: [0.12, 0.26], len: 0.05, cols: [R.core, R.mid], split: true }); } },
    { t: T_RED + 0.04, d: 0.7, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 10, seed: C.seed + 7, r0: [0.6, 1.2], r1: [4, 7], life: [0.5, 0.8], size: [2, 3], cols: ['#3a1a24', '#24141c', '#120a10'], alpha: 0.5, rise: 0.4, split: true }) },
    // -- the meeting: a crackling filament between the two cores as the hands come together; the space warps
    { t: T_RED + 0.1, d: T_IMP - T_RED - 0.1, pass: 'front', tag: 'lightning', fn: (g, lt, C) => { const a = hand(C, 'handS', J), b = hand(C, 'handW', J2); g.bolt({ x0: a.x, y0: a.y, z0: a.z, x1: b.x, y1: b.y, z1: b.z, seed: C.seed + 8, regen: 0.04, disp: 0.22, depth: 4, branches: 1, cols: [P.core, P.pink, P.mid], alpha: 0.4 + 0.6 * sat(lt / 0.3) }); } },
    { t: T_MEET, d: T_PURPLE - T_MEET, pass: 'back', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.hx, y: C.hy, lt, n: 8, seed: C.seed + 9, r: [0.8, 2.4 - lt * 4], z: [2.5, 5], w: [10, 18], cols: [P.ink, P.deep, P.pinkLo], alpha: 0.5 * sat(lt / 0.12), swirl: 3, pull: 1 - sat(lt / 0.27) * 0.6 }) },
    // -- the implosion (1.98): one frame of the world pulled to a point between his hands
    { t: T_IMP, d: T_PURPLE - T_IMP + 0.02, pass: 'split', tag: 'waves', fn: (g, lt, C) => { g.wave({ x: C.hx, y: C.hy, lt, dur: T_PURPLE - T_IMP, r0: 9, r1: 0.3, ease: 'in3', w0: 1, w1: 3, cols: [P.mid, P.pink, P.core], split: true }); g.gather({ x: C.hx, y: C.hy, z: 4.3, lt, n: 10, seed: C.seed + 10, r: [4, 9], z0: [0, 8], dur: [0.06, 0.08], pow: 3, len: 0.03, cols: [P.mid, P.pink, P.core], core: P.hot, split: true }); } },
    { t: T_IMP, d: T_PURPLE - T_IMP, pass: 'front', tag: 'light', fn: (g, lt, C) => { const a = hand(C, 'handS', J); core(g, a.x, a.y, a.z, 2 + lt * 25, [P.hot, P.core, P.mid]); } },
    // -- THE CLIMAX: the implosion pulls the picture itself in toward his hands (1.98 - 2.05), then it springs back as
    // Purple goes out and ERASES a band of the picture along the line, the band closing from its lips by 2.5
    { t: T_IMP, d: T_PURPLE - T_IMP + 0.05, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const a = hand(C, 'handS', J), k = lt < T_PURPLE - T_IMP ? Math.pow(lt / (T_PURPLE - T_IMP), 0.7) : 1 - sat((lt - (T_PURPLE - T_IMP)) / 0.05);
      pinch(g, g.X(a.x), g.Y(a.y, a.z), k);
    } },
    { t: T_PURPLE, d: 0.48, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const A = aim(C), a = C.R.pa || (C.R.pa = { ...hand(C, 'handS', J) }), X = g.X(a.x), Y = g.Y(a.y, a.z), sx = A.cx, sy = A.cy * 0.62, n = Math.hypot(sx, sy) || 1;
      const u = sat(lt / 0.12), L = 40 + u * ((g.W || 640) + (g.H || 360)), hw = 15 * (1 - EASEin(sat((lt - 0.2) / 0.28)));
      erase(g, X, Y, sx / n, sy / n, L, hw, lt, (C.seed | 0) + 70);
    } },
    // -- PURPLE (2.05): the sphere goes out down the line at the defender; the floor is erased behind it
    { t: T_PURPLE, d: 0.42, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const A = aim(C), u = sat(lt / 0.3), dist = 1 + 13 * (1 - Math.pow(1 - u, 2)), x = C.hx + A.cx * dist, y = C.hy + A.cy * dist * 0.9, z = 4.1 - u * 1.6, a = 1 - sat((lt - 0.3) / 0.12);
      core(g, x, y, z, 5 + u * 2, [P.hot, P.pink, P.deep], a); g.glow(x, y, z, 26, P.mid, 0.7 * a, 1, 3);
      for (let k = 1; k < 5; k++) { const d2 = Math.max(0, dist - k * 0.9); core(g, C.hx + A.cx * d2, C.hy + A.cy * d2 * 0.9, z + 0.2 * k, 4 - k * 0.7, [P.core, P.mid, P.deep], a * (1 - k * 0.2)); }
    } },
    { t: T_PURPLE, d: 0.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      // the erased trench: a dark band along the line with violet edges that burn, then cool and close
      const A = aim(C), u = sat(lt / 0.3), L = 1 + 13 * (1 - Math.pow(1 - u, 2)), a = 1 - sat((lt - 0.3) / 0.25), nx = -A.cy * 0.55, ny = A.cx * 0.55 * 0.62;
      const x0 = C.x + A.cx * 0.9, y0 = C.y + A.cy * 0.9 * 0.62, x1 = C.x + A.cx * L, y1 = C.y + A.cy * L * 0.62;
      for (let k = -2; k <= 2; k++) g.floorLine({ x0: x0 + nx * k * 0.4, y0: y0 + ny * k * 0.4, x1: x1 + nx * k * 0.4, y1: y1 + ny * k * 0.4, u: 1, col: P.ink, alpha: 0.9 * a, w: 2 });
      g.floorLine({ x0: x0 + nx, y0: y0 + ny, x1: x1 + nx, y1: y1 + ny, u: 1, col: lt < 0.25 ? P.core : P.pink, alpha: a, glow: P.mid });
      g.floorLine({ x0: x0 - nx, y0: y0 - ny, x1: x1 - nx, y1: y1 - ny, u: 1, col: lt < 0.25 ? P.core : P.mid, alpha: a });
    } },
    { t: T_PURPLE + 0.05, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const A = aim(C); for (let k = 0; k < 3; k++) { const d = 3 + k * 3.5; g.dust({ x: C.x + A.cx * d, y: C.y + A.cy * d * 0.62, lt: lt - k * 0.05, n: 5, seed: C.seed + 11 + k, r0: [0.3, 0.6], r1: [1.2, 2.4], life: [0.5, 0.85], size: [2, 3], cols: ['#4a2a6a', '#2a1840', '#120a20'], alpha: 0.55, rise: 0.8, split: true }); } } },
    { t: T_PURPLE, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.48, r0: 0.6, r1: 8, w0: 3, w1: 1, cols: [P.hot, P.pink, P.mid, P.deep], split: true, glow: P.pink, glowA: 0.3 }) },
    { t: T_PURPLE, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const A = aim(C); g.parts({ x: C.hx + A.cx, y: C.hy + A.cy, z: [3, 5], lt, n: 26, seed: C.seed + 12, shape: 'streak', dir: A.ang, spread: 0.9, speed: [10, 26], up: [-2, 5], drag: 2.5, grav: 6, life: [0.18, 0.4], len: 0.05, size: [1, 2], cols: [P.hot, P.core, P.pink, P.mid], core: P.hot, glow: P.mid, split: true }); } },
    // -- AFTERMATH: the infinity again, calm; violet motes settle on the trench's line
    { t: T_AFTER + 0.1, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const A = aim(C), d = 2 + ((C.seed % 7) * 1.4); g.parts({ x: C.x + A.cx * d, y: C.y + A.cy * d * 0.62, lt, n: 12, seed: C.seed + 13, shape: 'px', radial: false, r: [0.3, 4], z: [0.2, 3], up: [0.4, 1.2], turb: 0.2, life: [0.5, 0.8], loop: 0.5, until: 0.35, cols: [P.core, P.pink, P.mid], alpha: 0.8, split: true }); } },
  ],
  sounds: {
    // the dream: a warm open fifth with soft air over it
    'live.honoredone.dream': (s) => { s.osc('sine', 262, 262, 0.9, { gain: 0.02, attack: 0.3 }); s.osc('sine', 392, 392, 0.9, { gain: 0.014, attack: 0.4 }); s.noise(0.9, { type: 'bandpass', f0: 2400, q: 0.8, gain: 0.008, attack: 0.4 }); return 0.9; },
    // the rise: a slow glide up and a long breath in
    'live.honoredone.rise': (s) => { s.osc('sine', 110, 233, 0.5, { gain: 0.05, attack: 0.15 }); s.noise(0.5, { type: 'bandpass', f0: 400, f1: 1800, q: 1.4, gain: 0.03, attack: 0.3 }); return 0.5; },
    // the infinity: a glassy shimmer that never lands
    'live.honoredone.infinity': (s) => { s.bell(2637, 0.7, { gain: 0.016, index: 0.6 }); s.osc('sine', 1760, 1766, 0.7, { gain: 0.012, attack: 0.2 }); return 0.7; },
    // Blue: everything pulled IN - a reverse swell (the noise grows into the core) and a tone falling into it
    'live.honoredone.blue': (s) => { s.noise(0.32, { type: 'bandpass', f0: 3200, f1: 500, q: 2, gain: 0.05, attack: 0.3 }); s.osc('sine', 960, 240, 0.34, { gain: 0.04, attack: 0.25 }); s.osc('sine', 60, 60, 0.4, { gain: 0.05, attack: 0.3 }); return 0.4; },
    // Red: a hard shove OUT - a square knock, a burst that opens, a thump
    'live.honoredone.red': (s) => { s.osc('square', 190, 95, 0.07, { gain: 0.04, lp: 1500 }); s.noise(0.14, { type: 'bandpass', f0: 600, f1: 3000, q: 1.2, gain: 0.08, attack: 0.002 }); s.osc('sine', 130, 48, 0.24, { gain: 0.24 }); return 0.26; },
    // the meeting: two tones beating against each other, gliding into one
    'live.honoredone.merge': (s) => { s.osc('sine', 440, 660, 0.22, { gain: 0.035, attack: 0.05 }); s.osc('sine', 470, 660, 0.22, { gain: 0.035, attack: 0.05 }); s.noise(0.22, { type: 'bandpass', f0: 900, f1: 3800, q: 2, gain: 0.03, attack: 0.15 }); return 0.22; },
    // Purple: a sucked-in breath (the implosion), a sub drop, the release and one long high erasing tone
    'live.honoredone.purple': (s) => { s.noise(0.07, { type: 'lowpass', f0: 600, f1: 2400, gain: 0.12, attack: 0.06 }); s.osc('sine', 84, 22, 0.8, { gain: 0.34, at: 0.07 }); s.osc('sawtooth', 230, 58, 0.45, { gain: 0.03, lp: 900, at: 0.07 }); s.noise(0.3, { type: 'lowpass', f0: 1100, gain: 0.16, attack: 0.002, at: 0.07 }); s.osc('sine', 3520, 3320, 0.9, { gain: 0.012, at: 0.08, attack: 0.02 }); return 1.0; },
    // the landing: soft (he floated down)
    'live.honoredone.land': (s) => { s.osc('sine', 170, 80, 0.08, { gain: 0.08 }); s.noise(0.06, { type: 'lowpass', f0: 800, gain: 0.04, attack: 0.003 }); return 0.09; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (INFINITY DUNK): FORCES
// Honored One's language: the infinity (motes that stop at a ring round him), Blue drawing the air INTO a point, Red
// shoving an angular wave OUT, and Purple: an implosion to a point, a dark hole in the floor with a violet rim, a thin
// standing column (the erasure), then what was pulled in thrown back out.
const HO = {
  pull: (t, d, rr, n, z = 3.4) => ({ t, d, pass: 'split', tag: 'energy', fn: (g, lt, C, b) => g.gather({ x: b.x, y: b.y, z: (b.z || 0) + z, lt, n, seed: b.seed, r: rr, z0: [0, 7], dur: [d * 0.6, d], swirl: 2.2, pow: 2.8, len: 0.07, cols: [B.lo, B.mid, B.hi], core: B.core, glow: B.mid, split: true }) }),
  push: (t, d, r1) => ({ t, d, pass: 'split', tag: 'waves', fn: (g, lt, C, b) => { const z = (b.z || 0) + 3.2; g.wave({ x: b.x, y: b.y, z, sq: 0.9, lt, dur: d, r0: 0.3, r1, w0: 2, w1: 1, kind: 'poly', n: 7, rot: 0.4, cols: [R.core, R.mid, R.lo] }); g.parts({ x: b.x, y: b.y, z, lt, n: 8, seed: b.seed + 1, shape: 'shard', speed: [6, 14], up: [-1, 5], grav: 16, drag: 1.6, life: [0.25, 0.45], size: [1, 2], spin: 10, cols: [R.core, R.mid, R.lo], split: true }); } }),
};
function kit(P2) {
  return {
    stage: { dark: 0.48, pool: 44, rim: 0.7, rimCol: B.hi, floor: 0.24, floorCol: P2.mid },
    trail: { col: B.mid, tint: 0.5, life: 0.22, alpha: 0.45, step: 1.6 },
    fx: [{ t: 0, pass: 'split', tag: 'energy', fn: (g, lt, C) => { if (C.env > 0.03) infinity(g, lt % 2.4, C.hx, C.hy, 12, C.seed + 31, C.env, 1.6); } }],
    start: () => [HO.pull(0, 0.5, [3.5, 7], 22), { t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.38, r0: 5.5, r1: 1.6, ease: 'in3', w0: 1, w1: 1, cols: [B.lo, B.mid, B.hi], kind: 'dash', n: 18, frac: 0.6, rot: -lt * 4 }) }],
    step: () => [HO.pull(0, 0.3, [1.5, 3], 8)],
    hit: () => [HO.push(0, 0.3, 3.2), { t: 0, d: 0.12, pass: 'front', tag: 'light', fn: (g, lt, C, b) => core(g, b.x, (b.y), (b.z || 0) + 3.2, 3 - lt * 12, [R.core, R.mid, R.lo]) }],
    finish: () => [
      // the implosion: a ring and the air pulled to the point in 0.12 s
      { t: 0, d: 0.14, pass: 'split', tag: 'waves', fn: (g, lt, C, b) => { g.wave({ x: b.x, y: b.y, lt, dur: 0.12, r0: 7, r1: 0.3, ease: 'in3', w0: 1, w1: 3, cols: [P2.mid, P2.pink, P2.core], split: true }); } },
      // the hole: a dark disc in the floor with a burning violet rim that opens, then closes
      { t: 0.12, d: 1.8, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const k = sat(lt / 0.18), cl = sat((lt - 1.1) / 0.7), r = (0.4 + 2.4 * (1 - Math.pow(1 - k, 3))) * (1 - cl * 0.8); g.pool({ x: b.x, y: b.y, r, col: P2.ink, alpha: 0.75 * (1 - cl) }); g.ring({ x: b.x, y: b.y, r, w: lt < 0.4 ? 2 : 1, col: lt < 0.3 ? P2.core : P2.pink, alpha: 1 - cl, glow: P2.mid }); } },
      // the erasure: a thin standing column of violet with a white heart, gone in half a second
      { t: 0.12, d: 0.5, pass: 'split', tag: 'light', fn: (g, lt, C, b) => g.beam({ x: b.x, y: b.y, z0: 0, z1: 22, w: lt < 0.12 ? 5 : lt < 0.28 ? 3 : 1, cols: [P2.core, P2.mid], alpha: 1 - sat((lt - 0.2) / 0.3) }) },
      // what was pulled in, thrown back out
      { t: 0.12, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.5, 3], lt, n: 28, seed: b.seed + 2, shape: 'streak', speed: [9, 22], up: [2, 10], grav: 18, drag: 2.2, life: [0.2, 0.5], len: 0.05, cols: [P2.hot, P2.core, P2.pink, P2.mid, B.hi], core: P2.hot, glow: P2.mid, split: true }) },
      { t: 0.12, d: 0.24, pass: 'front', tag: 'light', fn: (g, lt, C, b) => { const k = 1 - sat(lt / 0.24); core(g, b.x, b.y, (b.z || 0) + 1.5, 6 * k + 1, [P2.hot, P2.core, P2.mid], k); g.glow(b.x, b.y, (b.z || 0) + 1.5, 30 * k + 4, P2.mid, 0.8 * k, 0.7); } },
    ],
    // a blink (Lapse): the path drawn INTO the place he arrived - motes along it pulled to the end, a cold dashed line
    dash: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: B.hi, dash: 0.4, alpha: a }); for (let i = 0; i < 8; i++) { const u = sat(rnd(b.seed + i) * 0.7 + lt * 2.4); const c = g.c, X = Math.round(g.X(lerp(b.x, b.x1, u))), Y = Math.round(g.Y(lerp(b.y, b.y1, u), 1 + rnd(b.seed + i * 3) * 3)); c.globalAlpha = a; c.fillStyle = i % 2 ? B.core : B.mid; c.fillRect(X, Y, 1, 1); c.globalAlpha = 1; } } }],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'honoredone live sfx'); }
  registerUlt('honoredone', kit, { impactFrames: false });
  return script;
}
export default script;
