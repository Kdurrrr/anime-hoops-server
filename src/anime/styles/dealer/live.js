// DEALER's Awakening, "POKER", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). No portrait, no likeness: the customised player himself, the real ball, and plain
// pixel cards with volume and a shadow (a coloured back, a white face, a 1 px darker edge under them).
//
// (q14) The idea: THE HOUSE DEALS. The court becomes the table; he deals three cards from his real hand, stretches the
// game between his hands on pink elastic, and snaps the hand shut. Calculated and controlled (never Jackpot's chaos).
// Reference (quality/research/dealer.md, OBSERVED 05:47-05:57): three cards (purple, blue, red) dealt, a green felt
// table, a magenta elastic aura wrapping the arms, a card in the hand.
// The six phases (2.9 s, the Style's hold) - its own beat grid: deals 0.56 / 0.72 / 0.88, the snap 1.52, the flick 1.98
//   ESTABLISHMENT 0 - 0.5    pull out to 0.82 on him and the mark (the defender); the felt fades in under him, the light
//                            still up; he passes the ball to his weak hand (a hand-off: the dealing hand is free)
//   ANTICIPATION  0.5 - 1.0  THE DEAL: three cards leave the real strong hand on three hip-turned flicks and land face
//                            down on the felt between him and the mark (a slap each); each deal clicks the camera in
//   ESCALATION    1.0 - 1.5  THE STRETCH: the hands pull apart, a pink elastic between them; the cards rise one by one
//                            off the felt, flip face up and hang on elastic from his strong hand; the weak foot steps out
//   CLIMAX        1.52       THE SNAP: the elastic snaps, the three cards whip into his hand as a fan, a white card-edge
//                            cut across him, a diamond (card-shaped) pressure ring; the felt table floods out over the court
//   AFTERMATH     1.6 - 2.42 he holds the fan; the frame opens on the mark; ONE card flicked to the mark's feet lands
//                            face up (the house's tell); the title
//   RETURN        2.42 - 2.9 the fan closes into the hand, the ball back to the strong hand, camera and light home
import { sat, lerp, EASE } from '../../live/kit.js';
import { tri, line, disc, pattern } from '../../fx/raster.js';

const P = { core: '#fff4fa', pink: '#f7b6d2', main: '#e0408a', purple: '#6a2c8c', gold: '#e8c25a', ink: '#140a12', felt: '#0f4a2c', feltHi: '#1d6b45', blue: '#3a5ccc', red: '#c8283c', hot: '#ffffff', mid: '#e0408a', deep: '#6a2c8c', dark: '#1a0c18' };
const HOLD = 'hold', DUR = 2.9;
const DEAL = [0.56, 0.72, 0.88], FLY = 0.16;            // a card leaves the hand / its flight
const LIFT = [1.06, 1.16, 1.26], T_SNAP = 1.52, T_FLICK = 1.98, T_HOME = 2.42;
const BACKS = [P.purple, P.blue, P.red];
const J = {}, J2 = {}, S1 = {};
const rk = (x) => Math.round(x);

// ---------------------------------------------------------------- where things are
// the unit floor direction from him to the mark (the nearest opponent), else the side he faced
function toMark(C) {
  const R = C.R;
  if (R.um) return R.um;
  const d = C.subject ? C.subject('defender', S1) : null;
  let ux = C.m || 1, uy = 0.15, L = 1;
  if (d && Math.hypot(d.x - C.x, d.y - C.y) > 1.5) { ux = d.x - C.x; uy = d.y - C.y; L = Math.hypot(ux, uy); }
  else L = Math.hypot(ux, uy);
  R.um = { x: ux / L, y: uy / L, d: d && L > 1.5 ? L : 9, fx: d ? d.x : C.x + ux * 9, fy: d ? d.y : C.y };
  return R.um;
}
// where card i lands on the felt: an arc in front of him, toward the mark
function landAt(C, i) {
  const u = toMark(C), a = Math.atan2(u.y, u.x) + (i - 1) * 0.5, r = 2.3 + (i === 1 ? 0.35 : 0);
  return { x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r * 0.8, a };
}
// where card i hangs in the stretch: a fan in the air on the mark's side of him, at head height, spread across
function hangAt(C, i) {
  const u = toMark(C), nx = -u.y, ny = u.x;
  return { x: C.x + u.x * 2.0 + nx * (i - 1) * 2.0, y: C.y + u.y * 1.6 + ny * (i - 1) * 1.0 + 0.6, z: 5.6 + (i === 1 ? 1.2 : 0) };
}
const hand = (C, o = J) => (C.joint ? C.joint('handS', o) : (o.x = C.hx, o.y = C.hy, o.z = 3.4, o));

// ---------------------------------------------------------------- a card (screen pixels, centre cx, cy)
// w x h px, turned by rot, squashed by sq (a card lying on the floor: ~0.62), flip = cos of its turn over (|flip| is the
// width; < 0 shows the face). Volume: a darker edge one pixel under it; then the back (or the face), a 1 px border.
const Q = new Float32Array(8);
function cardPx(c, cx, cy, w, h, rot, sq, flip, back, a = 1) {
  const fw = Math.max(0.5, Math.abs(flip) * w / 2), hh = h / 2, cs = Math.cos(rot), sn = Math.sin(rot);
  const pts = [[-fw, -hh], [fw, -hh], [fw, hh], [-fw, hh]];
  for (let i = 0; i < 4; i++) { const [u, v] = pts[i]; Q[i * 2] = cx + u * cs - v * sn; Q[i * 2 + 1] = cy + (u * sn + v * cs) * sq; }
  const quad = (dx, dy) => { tri(c, Q[0] + dx, Q[1] + dy, Q[2] + dx, Q[3] + dy, Q[4] + dx, Q[5] + dy); tri(c, Q[0] + dx, Q[1] + dy, Q[4] + dx, Q[5] + dy, Q[6] + dx, Q[7] + dy); };
  c.globalAlpha = a;
  c.fillStyle = P.ink; quad(0, 1);                                // the edge (its thickness)
  const face = flip < 0;
  c.fillStyle = face ? '#f4eee6' : back; quad(0, 0);
  // the border: a lighter line on a back, a red corner on a face (no suits, no figures)
  c.fillStyle = face ? '#c9bfb4' : P.pink;
  for (let i = 0; i < 4; i++) line(c, Q[i * 2], Q[i * 2 + 1], Q[((i + 1) % 4) * 2], Q[((i + 1) % 4) * 2 + 1], 1);
  if (face && fw > 1.2) { c.fillStyle = P.red; c.fillRect(rk(Q[0] + (Q[2] - Q[0]) * 0.2), rk(Q[1] + (Q[7] - Q[1]) * 0.18), 1, 2); }
  else if (!face && fw > 1.2) { c.fillStyle = P.core; c.fillRect(rk((Q[0] + Q[4]) / 2), rk((Q[1] + Q[5]) / 2), 1, 1); }
  c.globalAlpha = 1;
}
// a card in the world: lying (sq 0.62) or standing (sq 1), its shadow on the floor under it
function card(g, x, y, z, rot, flip, back, a = 1, lying = false, big = 1) {
  if (a <= 0.02) return;
  const c = g.c, X = g.X(x), Yf = g.Y(y, 0), Y = g.Y(y, z);
  const sh = pattern(P.ink, Math.min(0.75, 0.55 * a * (lying ? 1 : Math.max(0.25, 1 - z / 9))));
  if (sh) { c.fillStyle = sh; disc(c, X + (lying ? 1 : 0), Yf + 1, (lying ? 4 : 3) * big, (lying ? 2 : 1.4) * big); }
  cardPx(c, X, Y, (lying ? 7 : 6) * big, (lying ? 10 : 9) * big, rot, lying ? 0.62 : 1, flip, back, a);
}

// ---------------------------------------------------------------- each card's whole life (a pure function of T)
// returns { x, y, z, rot, flip, lying, a }; i = 0..2; the middle card (1) is the one flicked to the mark
const K = { x: 0, y: 0, z: 0, rot: 0, flip: 1, lying: false, a: 1 };
// (q14 signal) a stack of n poker chips standing on the felt (volume: a dark rim under each chip, its colour, white
// edge spots, a lit top; a dithered shadow under the stack). Plain discs: no marks, no figures.
const CHIP = [P.main, '#f4eee6', P.purple];
function chips(g, x, y, z, n, col, a = 1) {
  if (a <= 0.02) return;
  const c = g.c, X = rk(g.X(x)), Y0 = rk(g.Y(y, 0)), Y = rk(g.Y(y, z)), rx = 5, ry = 2.5;
  const sh = pattern(P.ink, 0.6 * a); if (sh) { c.fillStyle = sh; disc(c, X + 2, Y0 + 1, rx + 2, ry + 1); }
  c.globalAlpha = a;
  for (let k = 0; k < n; k++) {
    const cy = Y - k * 2;
    c.fillStyle = P.ink; disc(c, X, cy + 1, rx, ry);
    c.fillStyle = col; disc(c, X, cy, rx, ry);
    c.fillStyle = col === CHIP[1] ? P.main : '#ffffff'; c.fillRect(X - rx + 1, cy, 1, 1); c.fillRect(X + rx - 2, cy, 1, 1); c.fillRect(X - 1, cy + ry - 1, 2, 1);
  }
  const ty = Y - (n - 1) * 2;
  c.fillStyle = col === CHIP[1] ? '#ffffff' : P.pink; disc(c, X, ty - 1, rx - 2, ry - 1);
  c.globalAlpha = 1;
}
function cardAt(C, i, T) {
  const L = landAt(C, i), h = hand(C, J2), u = toMark(C);
  K.a = 1; K.lying = false;
  if (T < DEAL[i]) { K.a = 0; return K; }
  if (T < DEAL[i] + FLY) {                                        // dealt: from the real hand to the felt, a low arc, spinning
    const k = sat((T - DEAL[i]) / FLY), e = 1 - (1 - k) * (1 - k);
    K.x = lerp(h.x, L.x, e); K.y = lerp(h.y, L.y, e); K.z = lerp(h.z, 0.08, e) + Math.sin(Math.PI * k) * 0.9;
    K.rot = L.a + 1.57 + (1 - k) * 7; K.flip = 1; K.lying = k > 0.7; return K;
  }
  if (T < LIFT[i]) { K.x = L.x; K.y = L.y; K.z = 0.05; K.rot = L.a + 1.57; K.flip = 1; K.lying = true; return K; }
  if (T < T_SNAP - 0.04) {                                        // lifted on the elastic, turned face up, hanging
    const k = sat((T - LIFT[i]) / 0.22), e = EASE.crit ? EASE.crit(k) : k, sw = Math.sin((T - LIFT[i]) * 7 + i) * 0.12;
    const H = hangAt(C, i);
    K.x = lerp(L.x, H.x, e); K.y = lerp(L.y, H.y, e); K.z = lerp(0.05, H.z, e) + sw;
    K.rot = (i - 1) * 0.35 + sw; K.flip = Math.cos(Math.PI * sat((T - LIFT[i] - 0.04) / 0.18)); return K;
  }
  if (T < T_SNAP) {                                               // snapped in to the hand
    const k = sat((T - (T_SNAP - 0.04)) / 0.04), H = hangAt(C, i), sx = H.x, sy = H.y, sz = H.z;
    K.x = lerp(sx, h.x, k * k); K.y = lerp(sy, h.y, k * k); K.z = lerp(sz, h.z + 0.4, k * k); K.rot = (i - 1) * 0.35; K.flip = -1; return K;
  }
  if (i === 1 && T >= T_FLICK) {                                  // the tell: flicked to the mark's feet, lands face up
    const tx = u.fx - u.x * 1.6, ty = u.fy - u.y * 1.6, k = sat((T - T_FLICK) / 0.14);
    K.x = lerp(h.x, tx, k); K.y = lerp(h.y, ty, k); K.z = lerp(h.z + 0.4, 0.06, k) + Math.sin(Math.PI * k) * 0.6;
    K.rot = 1.57 + (1 - k) * 9; K.flip = k > 0.85 ? -1 : Math.cos(k * 9); K.lying = k > 0.8;
    K.a = 1 - sat((T - 2.62) / 0.22); return K;
  }
  // the fan in his hand: three standing cards spread from the hand, settling; tucked away in the return
  const sp = (i - 1) * (0.42 + 0.08 * Math.exp(-(T - T_SNAP) * 9) * Math.cos((T - T_SNAP) * 30));
  const close = sat((T - T_HOME) / 0.22);
  K.x = h.x + Math.sin(sp) * 0.5 * (1 - close); K.y = h.y; K.z = h.z + 0.55 + Math.cos(sp) * 0.35 * (1 - close);
  K.rot = sp * (1 - close); K.flip = -1; K.a = 1 - sat((T - T_HOME - 0.16) / 0.12); return K;
}

const script = {
  id: 'dealer', name: 'dealer.poker', dur: DUR, tail: 1.4, pal: P,
  title: { t: 1.7, d: 0.72, text: 'POKER', scale: 2, y: 0.8, pal: [P.core, P.main], bar: P.ink },

  // ---------------------------------------------------------------- the body
  body: {
    // three-quarter to the table; each deal turns the hips toward the mark, the snap squares him up, the flick
    face: [[0, 0.15], [0.42, 0.45, 'io'], [1.0, 0.5], [1.3, 0.2, 'io'], [1.46, 0.3], [T_SNAP, 0.05, 'snap'], [1.9, 0.4, 'io'], [T_FLICK, 0.6, 'snap'], [2.5, 0.2, 'io'], [DUR, 0.1, 'io']],
    hip: [[0, 0], [0.5, -0.16, 'io'], [DEAL[0], 0.24, 'snap'], [0.66, -0.12, 'io'], [DEAL[1], 0.26, 'snap'], [0.82, -0.12, 'io'], [DEAL[2], 0.3, 'snap'], [1.0, 0, 'out3'], [1.44, -0.36, 'io'], [T_SNAP, 0.32, 'snap'], [1.75, 0, 'out3'], [1.92, -0.12, 'io'], [T_FLICK, 0.24, 'snap'], [2.3, 0, 'io']],
    hipLag: 0.07, hipFollow: 0.8,
    crouch: [[0, 0.05], [0.5, 0.12, 'io'], [0.92, 0.15], [1.44, 0.3, 'io'], [T_SNAP, 0.07, 'snap'], [1.7, 0.17, 'back'], [2.4, 0.08, 'io'], [DUR, 0.04, 'io']],
    lf: [[0, 0], [0.5, 0.06, 'io'], [DEAL[2], 0.14, 'io'], [1.1, 0, 'io'], [1.44, -0.1, 'io'], [T_SNAP, 0.18, 'snap'], [1.75, 0.02, 'out3'], [T_FLICK, 0.12, 'snap'], [2.4, 0, 'io']],
    lr: [[0, 0], [1.0, 0], [1.44, -0.06, 'io'], [T_SNAP, 0.05, 'snap'], [2.0, 0, 'io']],
    nod: [[0, 0], [0.45, 0.14, 'io'], [1.0, 0.2, 'io'], [1.44, 0.04, 'io'], [T_SNAP, -0.12, 'snap'], [1.9, 0.08, 'io'], [T_FLICK, -0.06, 'snap'], [2.6, 0, 'io']],
    wide: [[0, 0.15], [0.5, 0.28, 'io'], [1.44, 0.4, 'io'], [T_SNAP, 0.36, 'snap'], [2.4, 0.3], [DUR, 0.15, 'io']],
    slide: [[0, [0, 0]], [DUR, [0, 0]]],
    lift: [[0, 0], [DUR, 0]],
    // the dealing hand: cocked at the chest, a low snap out toward the table (three times), the stretch out wide, the
    // snap in (the fan at the chest), the flick, rest
    hS: [[0, [0.2, 0.5, -1.7]], [0.4, [0.3, 0.1, -0.5], 'io'],
      [0.52, [0.22, -0.15, -0.3], 'io'], [DEAL[0], [0.95, 0.4, -0.7], 'snap'],
      [0.68, [0.24, -0.1, -0.32], 'io'], [DEAL[1], [0.95, 0.56, -0.75], 'snap'],
      [0.84, [0.26, -0.05, -0.34], 'io'], [DEAL[2], [0.95, 0.72, -0.8], 'snap'],
      [1.0, [0.5, 0.65, -0.4], 'io'], [1.44, [0.3, 1.35, 0.25], 'io'], [T_SNAP, [0.62, 0.15, 0.5], 'snap'], [1.88, [0.55, 0.2, 0.42], 'io'],
      [1.94, [0.3, -0.2, 0.3], 'io'], [T_FLICK, [1.05, 0.5, 0.05], 'snap'], [2.2, [0.6, 0.3, 0.2], 'out3'], [T_HOME + 0.1, [0.4, 0.3, -0.6], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    // the other hand carries the ball low through the deal, is pulled the other way in the stretch, holds the ball
    hW: [[0, [0.2, 0.5, -1.7]], [0.42, [0.35, 0.35, -1.1], 'io'], [1.0, [0.35, 0.35, -1.0]], [1.44, [0.3, 1.3, 0.0], 'io'], [T_SNAP, [0.5, 0.35, -0.6], 'snap'], [2.3, [0.3, 0.4, -1.2], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 0], [1.0, 0], [1.3, 1], [1.7, 0]],
    // the hand-off: the ball to the weak hand before the deal, back to the strong hand in the return
    ballSide: [[0, 1], [0.42, -1, 'io'], [2.3, -1], [2.62, 1, 'io']],
    ballRot: [[0, 0], [DUR, 2.4]],
    hair: 1,
    // the weak foot steps out wide on the stretch and plants on the snap
    fS: [[0, [0.05, 0.45, 0]], [DUR, [0.05, 0.45, 0]]],
    fW: [[0, [-0.05, 0.45, 0]], [1.34, [-0.05, 0.45, 0]], [1.44, [-0.1, 0.66, 0.45], 'out3'], [T_SNAP, [-0.12, 0.86, 0], 'in3'], [2.5, [-0.12, 0.86, 0]], [DUR, [-0.05, 0.45, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide on the table, a click per card, the
  // creep into the stretch, the snap, open on the mark
  lens: {
    follow: 0.5,
    z: [[0, 1], [0.38, 0.82, 'crit'], [0.5, 0.84], [DEAL[0] + 0.02, 0.98, 'snap'], [DEAL[1] + 0.02, 1.1, 'snap'], [DEAL[2] + 0.02, 1.22, 'snap'], [1.02, 1.24], [1.48, 1.62, 'push'], [T_SNAP, 1.92, 'snap'], [1.66, 1.7, 'crit'], [1.92, 1.3, 'io'], [2.2, 1.24], [2.55, 1.08, 'io'], [2.82, 1, 'io']],
    target: [[0, 'hero'], [0.38, 'pair:defender', 'crit'], [0.92, 'pair:defender'], [1.2, 'hero', 'io'], [1.86, 'hero'], [2.08, 'pair:defender', 'crit'], [2.4, 'pair:defender'], [2.78, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [1.0, 0.03], [T_SNAP, 0.06, 'snap'], [2.0, 0.02], [2.7, 0]],
    roll: [[0, 0], [1.0, 0], [1.48, 1.8, 'io'], [T_SNAP, -2.4, 'snap'], [1.82, 0, 'out3'], [DUR, 0]],
    fz: [[0, 3.2], [1.0, 3.3], [1.48, 3.8, 'io'], [T_SNAP, 4.1, 'snap'], [2.2, 3.3, 'io'], [DUR, 3.2]],
  },
  // a crisp high tick (cards, not ground): the snap only
  shake: [{ t: T_SNAP, amp: 0.7, f: 31, d: 16, ang: 0.4 }],
  kick: [...DEAL.map((t) => ({ t: t + FLY, amp: 1.1, dir: 'down', f: 13 })), { t: T_SNAP, amp: 6, dir: 'side', f: 10, damp: 0.5, roll: -1 }, { t: T_FLICK, amp: 2, dir: 'foe', f: 12 }],

  // ---------------------------------------------------------------- light: the table (felt on the floor), a pink rim
  stage: {
    col: '#0b0609',
    dark: [[0, 0], [0.38, 0.22, 'out'], [0.5, 0.3], [DEAL[0], 0.5, 'io'], [1.0, 0.66], [1.48, 0.86, 'io'], [T_SNAP, 0.5, HOLD], [1.62, 0.8, 'out3'], [2.3, 0.68], [2.8, 0, 'io']],
    pool: [[0, 90], [0.5, 70], [1.0, 52], [1.48, 34, 'io'], [T_SNAP, 62, HOLD], [2.3, 60], [2.8, 90]],
    mono: [[0, 0], [DUR, 0]],
    bars: [[0, 0], [0.4, 0.08, 'out3'], [2.4, 0.08], [2.8, 0, 'io']],
    rimCol: P.main, rim: [[0, 0], [DEAL[0], 0.3], [1.48, 0.8], [T_SNAP, 1, HOLD], [2.0, 0.5], [2.8, 0]],
    floorCol: P.main, floor: [[0, 0], [1.0, 0.18], [T_SNAP, 0.62, HOLD], [2.2, 0.22], [DUR, 0]],
    floorR: [[0, 3], [T_SNAP, 7, HOLD], [DUR, 3]],
    vignCol: '#0a0409', vign: [[0, 0], [0.5, 0.45], [1.5, 0.7], [2.4, 0.6], [2.8, 0, 'io']],
  },
  // the live fire: low, slow and wide - a wobble, not a blaze (elastic)
  aura: {
    k: [[0, 0], [0.5, 0.15], [1.0, 0.3], [1.48, 0.6], [T_SNAP, 1.05, HOLD], [1.9, 0.5], [2.8, 0, 'io']],
    h: 5, amp: 1.8, speed: 0.6, side: 1, w: 1, alpha: 0.55, cols: [P.core, P.pink, P.main, P.purple, P.ink],
  },
  flash: [{ t: T_SNAP, d: 0.035, col: '#fff4fa', a: 0.35 }],
  // no impact frame: the climax device is the house - the felt floods the court on the snap (see the felt below)
  lines: [{ t: T_SNAP + 0.04, d: 0.22, col: P.pink, n: 16, inner: 0.55, a: 0.4 }],
  plant: {
    only: 'W', sfx: 'live.dealer.step', v: 0.7,
    fx: [{ d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, it) => g.wave({ x: it.x, y: it.y, lt, dur: 0.36, r0: 0.3, r1: 2.2, w0: 1, w1: 1, kind: 'poly', n: 4, rot: Math.PI / 4, cols: [P.feltHi, P.felt] }) }],
  },

  cues: [
    { t: 0.06, sfx: 'live.dealer.riffle', v: 0.7 },
    ...DEAL.map((t) => ({ t, sfx: 'live.dealer.deal', v: 0.8 })),
    ...DEAL.map((t, i) => ({ t: t + FLY, sfx: 'live.dealer.slap', v: 0.75, pitch: 1 + i * 0.06 })),
    { t: 1.02, sfx: 'live.dealer.stretch', v: 0.8 },
    ...LIFT.map((t, i) => ({ t: t + 0.06, sfx: 'live.dealer.flip', v: 0.6, pitch: 1 + i * 0.12 })),
    { t: T_SNAP, sfx: 'live.dealer.snap', v: 1 },
    // the deception: a false silhouette left where he was in the stretch, a step aside
    { t: T_SNAP, ghost: { col: P.main, tint: 0.7, life: 0.32, alpha: 0.45, hold: 0.04, dx: -0.9 }, at: 1.44 },
    { t: T_FLICK, sfx: 'live.dealer.flick', v: 0.8 },
    { t: T_FLICK + 0.14, sfx: 'live.dealer.slap', v: 0.7, pitch: 0.9 },
    { t: T_HOME, sfx: 'live.dealer.close', v: 0.6 },
  ],

  fx: [
    // -- the felt: a dithered green table under him and toward the mark, a thin gold edge; brightest on the snap
    { t: 0.12, d: 2.55, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = 0.12 + lt, u = toMark(C), a = sat(lt / 0.35) * (1 - sat((T - 2.3) / 0.35)), x = C.x + u.x * 1.2, y = C.y + u.y * 1.0;
      const hot = Math.exp(-Math.max(0, T - T_SNAP) * 8) * (T >= T_SNAP ? 1 : 0);
      // THE HOUSE (the climax device, no impact frame): on the snap the table floods out under the whole frame - the
      // felt and its gold edge rush out to 11 ft in 0.05 s and fold back in 0.3 s (the court becomes his table)
      const fl = T < T_SNAP ? 0 : T < T_SNAP + 0.05 ? sat((T - T_SNAP) / 0.05) : 1 - sat((T - T_SNAP - 0.12) / 0.3), R = 3.7 + 7.5 * fl * fl;
      g.pool({ x, y, r: R, col: P.felt, alpha: (0.62 + 0.3 * fl) * a, dither: fl < 0.5 });
      g.pool({ x, y, r: 2.6 + 4 * fl, col: hot > 0.2 ? P.feltHi : P.felt, alpha: (0.4 + 0.4 * hot) * a, dither: true });
      // (q14 signal) the rail: a padded dark bumper with a lit gold edge (volume), so the table's rim reads in grey
      g.ring({ x, y, r: R + 0.25, w: 4, col: P.ink, alpha: 0.85 * a });
      g.ring({ x, y, r: R, w: 2, col: P.gold, alpha: (0.75 + 0.25 * fl) * a });
      g.ring({ x, y, r: R - 0.3, w: 1, col: P.core, alpha: 0.5 * a, kind: 'dash', n: 28 + Math.round(30 * fl), frac: 0.5, rot: T * 0.2 });
      if (fl > 0.05) g.ring({ x, y, r: R - 0.5, w: 1, col: P.core, alpha: 0.6 * fl * a, kind: 'dash', n: 40, frac: 0.35, rot: -T * 0.4 });
    } },
    // -- the three cards: dealt, lying, lifted on elastic, snapped into the fan, one flicked to the mark
    ...[0, 1, 2].map((i) => ({ t: DEAL[i], d: 2.84 - DEAL[i], pass: 'split', tag: 'props', fn: (g, lt, C) => {
      const T = DEAL[i] + lt, k = cardAt(C, i, T);
      if (k.a <= 0.02) return;
      // the fan and the hanging cards sit in front of him; lying cards and flights toward the table sort by depth
      const front = k.lying ? k.y > C.y : T >= T_SNAP - 0.04 && !(i === 1 && T >= T_FLICK) ? true : k.y > C.y - 0.2;
      if ((g.pass === 'front') !== front) return;
      // (q14 signal) the cards carry the frame: a dealt card is the size of his forearm, a hanging one bigger, the fan
      // in his hand half again a normal card
      card(g, k.x, k.y, k.z, k.rot, k.flip, BACKS[i], k.a, k.lying, k.lying ? 1.7 : T >= T_SNAP - 0.04 ? 1.6 : 2.0);
    } })),
    // -- (q14 signal) the chips: three stacks on the felt at his side of the table, one chip pushed on with every deal,
    // lift and snap (the pot grows); at the snap they jump once and settle; gone with the felt
    ...[0, 1, 2].map((i) => ({ t: 0.3, d: 2.4, pass: 'split', tag: 'props', fn: (g, lt, C) => {
      const T = 0.3 + lt, u = toMark(C), nx = -u.y, ny = u.x, a = sat(lt / 0.2) * (1 - sat((T - 2.4) / 0.25));
      const x = C.x + u.x * 3.2 + nx * (i - 1) * 1.5, y = C.y + u.y * 2.6 + ny * (i - 1) * 1.1 + 0.4;
      if ((g.pass === 'front') !== (y > C.y)) return;
      let n = 2 + i;
      for (const t of DEAL) if (T >= t + FLY) n++;
      for (const t of LIFT) if (T >= t) n++;
      if (T >= T_SNAP) n += 2;
      const hop = T >= T_SNAP ? Math.max(0, Math.sin(Math.min(Math.PI, (T - T_SNAP - i * 0.03) * 14))) * 0.5 : 0;
      chips(g, x, y, hop, n, CHIP[i], a);
    } })),
    // -- a short pink flick line off the hand each deal (the wrist's snap)
    ...DEAL.map((t, i) => ({ t, d: 0.12, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const h = hand(C), L = landAt(C, i), a = 1 - sat(lt / 0.12); g.taper({ x0: h.x, y0: h.y, z0: h.z, x1: lerp(h.x, L.x, 0.45), y1: lerp(h.y, L.y, 0.45), z1: h.z * 0.6, w0: 2, w1: 1, col: P.pink, alpha: a }); } })),
    // -- the stretch (1.0-1.5): pink elastic between the hands, and from the strong hand to each hanging card
    { t: 1.02, d: T_SNAP - 1.02, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const a = hand(C, J), b = C.joint ? C.joint('handW', J2) : null; if (!b) return;
      g.elastic({ x0: b.x, y0: b.y, z0: b.z, x1: a.x, y1: a.y, z1: a.z, lt, k: 30, damp: 3, sag: 7 + 3 * Math.sin(lt * 5), w: 3, cols: [P.purple, P.core], alpha: sat(lt / 0.1) });
    } },
    ...[0, 1, 2].map((i) => ({ t: LIFT[i], d: T_SNAP - 0.04 - LIFT[i], pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const T = LIFT[i] + lt, k = cardAt(C, i, T), h = hand(C, J);
      g.elastic({ x0: h.x, y0: h.y, z0: h.z, x1: k.x, y1: k.y, z1: k.z, lt, k: 34, damp: 4.5, sag: 5, w: 2, cols: [P.purple, P.pink], alpha: 0.9 * sat(lt / 0.06) });
    } })),
    // -- the snap (1.52): the elastic lines whip in (pink tapers from where each card hung into the hand)
    { t: T_SNAP - 0.04, d: 0.16, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const h = hand(C, J), u = toMark(C), a = 1 - sat((lt - 0.05) / 0.11);
      for (let i = 0; i < 3; i++) { const H = hangAt(C, i); g.taper({ x0: h.x, y0: h.y, z0: h.z, x1: lerp(H.x, h.x, sat(lt / 0.06)), y1: lerp(H.y, h.y, sat(lt / 0.06)), z1: lerp(H.z, h.z, sat(lt / 0.06)), w0: 1, w1: 3, cols: [P.core, P.pink], alpha: a }); }
    } },
    // -- the cut: one white card edge sweeping across him at chest height (a long thin slash, tapered both ends)
    { t: T_SNAP, d: 0.3, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const u = toMark(C), nx = -u.y, ny = u.x, k = sat(lt / 0.07), a = 1 - sat((lt - 0.1) / 0.2), z = 3.6;
      const x0 = C.hx - u.x * 3.4 - nx * 1.2, y0 = C.hy - u.y * 3.4 - ny * 0.8, x1 = C.hx + u.x * 3.6 + nx * 1.2, y1 = C.hy + u.y * 3.6 + ny * 0.8;
      g.taper({ x0, y0, z0: z + 1.4, x1: lerp(x0, x1, k), y1: lerp(y0, y1, k), z1: lerp(z + 1.4, z - 1.2, k), w0: 1, w1: 3, cols: [P.hot, P.pink], alpha: a });
      g.taper({ x0: lerp(x0, x1, k), y0: lerp(y0, y1, k), z0: lerp(z + 1.4, z - 1.2, k), x1, y1, z1: z - 1.2, w0: 3, w1: 1, col: P.core, alpha: a * (k >= 1 ? 1 : 0) });
    } },
    // -- the card-shaped pressure: a diamond ring (a card's corner turned to the floor) and a second, slower one
    { t: T_SNAP, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, r0: 0.5, r1: 6.5, w0: 2, w1: 1, ease: 'out3', kind: 'poly', n: 4, rot: 0, cols: [P.core, P.pink, P.main, P.purple], glow: P.main, glowA: 0.2 }) },
    { t: T_SNAP + 0.08, d: 0.6, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.55, r0: 0.4, r1: 4, w0: 1, w1: 1, kind: 'poly', n: 4, rot: 0.25, cols: [P.gold, P.feltHi, P.felt] }) },
    // -- the light on the fan (a small gold glint where the cards meet), and on the flicked card's landing
    { t: T_SNAP, d: 0.22, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = hand(C); g.glint({ x: h.x, y: h.y, z: h.z + 0.6, lt, dur: 0.2, r: 7, col: P.core, glow: P.main }); } },
    { t: T_FLICK + 0.14, d: 0.24, pass: 'front', tag: 'light', fn: (g, lt, C) => { const u = toMark(C); g.glint({ x: u.fx - u.x * 1.6, y: u.fy - u.y * 1.6, z: 0.3, lt, dur: 0.22, r: 4, col: P.gold, glow: P.gold }); } },
    // -- aftermath: one thin elastic thread from his hand to the mark (the bet is on him), fading
    { t: T_FLICK + 0.1, d: 0.5, pass: 'back', tag: 'energy', fn: (g, lt, C) => { const h = hand(C), u = toMark(C); g.elastic({ x0: h.x, y0: h.y, z0: h.z, x1: u.fx, y1: u.fy, z1: 3.6, lt, k: 22, damp: 6, sag: 3, w: 1, cols: [P.purple, P.pink], alpha: 0.7 * (1 - sat(lt / 0.5)) }); } },
  ],

  // the sounds: paper and rubber (synthesized here, original - never a voice)
  sounds: {
    // the riffle: a deck's cards falling through the thumb - a run of tiny paper clicks, rising
    'live.dealer.riffle': (s) => { for (let i = 0; i < 14; i++) s.noise(0.008, { type: 'bandpass', f0: 2600 + i * 120, q: 3, gain: 0.06 + 0.004 * i, attack: 0.0004, at: i * 0.018 }); s.noise(0.03, { type: 'bandpass', f0: 1600, q: 1.5, gain: 0.08, attack: 0.001, at: 0.26 }); return 0.32; },
    // a deal: the card leaves the thumb - a short airy whisk
    'live.dealer.deal': (s) => { s.noise(0.05, { type: 'bandpass', f0: 5200, f1: 2600, q: 2.2, gain: 0.07, attack: 0.002 }); s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.05, attack: 0.0004 }); return 0.06; },
    // a slap: a card landing flat on felt - a dull paper thump
    'live.dealer.slap': (s) => { s.noise(0.022, { type: 'bandpass', f0: 1300, q: 1.2, gain: 0.2, attack: 0.0006 }); s.noise(0.05, { type: 'lowpass', f0: 420, gain: 0.12, attack: 0.001 }); return 0.06; },
    // the stretch: a rubber band drawn out - a rising, slightly wavering tone
    'live.dealer.stretch': (s) => { const v = s.osc('triangle', 150, 420, 0.46, { gain: 0.05, attack: 0.08 }); s.trem?.(v, 11, 0.6); s.osc('sine', 300, 840, 0.46, { gain: 0.015, attack: 0.1 }); return 0.48; },
    // a flip: one card turned over - a tiny flick
    'live.dealer.flip': (s) => { s.noise(0.012, { type: 'highpass', f0: 3600, gain: 0.09, attack: 0.0004 }); s.osc('triangle', 1250, 1000, 0.04, { gain: 0.02 }); return 0.05; },
    // the snap: a band let go - a twang falling fast, three cards clapped together, a soft felt thump under it
    'live.dealer.snap': (s) => {
      s.osc('triangle', 980, 180, 0.09, { gain: 0.12 });
      for (let i = 0; i < 3; i++) s.noise(0.012, { type: 'bandpass', f0: 2400, q: 1.6, gain: 0.22, attack: 0.0004, at: 0.012 * i });
      s.noise(0.09, { type: 'lowpass', f0: 380, gain: 0.18, attack: 0.002, at: 0.01 });
      s.osc('sine', 92, 60, 0.22, { gain: 0.16, at: 0.01 });
      return 0.26;
    },
    // the flick: one card thrown spinning (a whirr) to the mark
    'live.dealer.flick': (s) => { for (let i = 0; i < 6; i++) s.noise(0.01, { type: 'bandpass', f0: 3400, q: 4, gain: 0.07, attack: 0.0004, at: i * 0.022 }); return 0.14; },
    // the close: the fan squared and tucked, a two-note low chime (controlled, not a jackpot)
    'live.dealer.close': (s) => { s.noise(0.02, { type: 'bandpass', f0: 2000, q: 2, gain: 0.08, attack: 0.001 }); s.bell(523, 0.4, { gain: 0.025, index: 1.1, at: 0.03 }); s.bell(392, 0.5, { gain: 0.02, index: 0.9, at: 0.11 }); return 0.6; },
    // a step: a soft shoe on felt
    'live.dealer.step': (s) => { s.noise(0.04, { type: 'lowpass', f0: 700, gain: 0.07, attack: 0.002 }); s.osc('sine', 140, 80, 0.07, { gain: 0.06 }); return 0.08; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Card Flick, a3; registered by fx.js)
// Dealer's language: real cards with a shadow, a green felt oval, pink elastic. The start fans three cards at his hand;
// a step deals one to the floor; a hit throws one along his line; the finish (the steal) is the table: a felt oval
// flashes under the spot, an elastic snaps from the spot back to him, and five cards drop face up round the spot in a
// ring, each landing with a shadow. Never ring + shards + glint.
const ULT_CARD = (i, n, r0, r1, t0, life) => ({ t: t0 + i * 0.04, d: life, pass: 'split', tag: 'props', fn: (g, lt, C, b) => {
  const a0 = (i / n) * Math.PI * 2 + 0.4, k = sat(lt / 0.24), e = 1 - (1 - k) * (1 - k), r = lerp(r0, r1, e);
  const x = b.x + Math.cos(a0) * r, y = b.y + Math.sin(a0) * r * 0.8, z = (b.z || 0) + 3 * (1 - e) + Math.sin(Math.PI * k) * 1.6;
  const lying = k >= 1, front = y > b.y; if ((g.pass === 'front') !== front) return;
  card(g, x, y, Math.max(0.05, z), a0 + (1 - e) * 8, lying ? -1 : Math.cos(lt * 22), BACKS[i % 3], 1 - sat((lt - life + 0.25) / 0.25), lying);
} });
export function ULT_KIT(P2) {
  const pk = P2.pink || P.pink, mn = P2.main || P.main;
  return {
    stage: { dark: 0.4, pool: 46, rim: 0.65, rimCol: mn, floor: 0.2, floorCol: P.felt },
    trail: { col: mn, tint: 0.6, life: 0.2, alpha: 0.4, step: 1.6 },
    // ambient: one card turning slowly at his strong hand (the hand he plays from)
    fx: [{ t: 0, pass: 'front', tag: 'props', fn: (g, lt, C) => { if (C.env < 0.05) return; const h = g.jointAt(C.who, 'hand', C.s || 1); if (h) card(g, h.x, h.y, h.z + 0.6, Math.sin(lt * 2) * 0.3, Math.cos(lt * 3.1), P.purple, C.env); } }],
    start: () => [
      ...[0, 1, 2].map((i) => ({ t: 0.02 * i, d: 0.45, pass: 'front', tag: 'props', fn: (g, lt, C, b) => { const h = g.jointAt(C.who, 'hand', C.s || 1) || { x: b.x, y: b.y, z: 3.4 }, sp = (i - 1) * 0.45 * sat(lt / 0.12); card(g, h.x + Math.sin(sp) * 0.5, h.y, h.z + 0.55 + Math.cos(sp) * 0.35, sp, -1, BACKS[i], 1 - sat((lt - 0.3) / 0.15)); } })),
      { t: 0, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.28, r0: 0.4, r1: 2.4, w0: 1, w1: 1, kind: 'poly', n: 4, rot: Math.PI / 4, cols: [pk, mn, P.purple] }) },
    ],
    step: () => [ULT_CARD(0, 1, 0.4, 1.2, 0, 0.7)],
    hit: () => [
      { t: 0, d: 0.3, pass: 'front', tag: 'sparks', fn: (g, lt, C, b) => { const d = C.who?.bodyFacing ?? C.who?.facing ?? 0, k =sat(lt / 0.18), x = b.x + Math.cos(d) * 7 * k, y = b.y + Math.sin(d) * 7 * k * 0.8; card(g, x, y, (b.z || 0) + 3.4, lt * 24, Math.cos(lt * 30), P.red, 1 - sat((lt - 0.2) / 0.1)); g.taper({ x0: b.x, y0: b.y, z0: (b.z || 0) + 3.4, x1: x, y1: y, z1: (b.z || 0) + 3.4, w0: 1, w1: 2, col: pk, alpha: 0.7 * (1 - k) }); } },
    ],
    finish: () => [
      // the table: a felt oval flashes under the spot with its gold edge
      { t: 0, d: 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const a = sat(lt / 0.06) * (1 - sat((lt - 0.7) / 0.5)); g.pool({ x: b.x, y: b.y, r: 3.4, col: P.felt, alpha: 0.7 * a, dither: true }); g.ring({ x: b.x, y: b.y, r: 3.4, w: 1, col: P.gold, alpha: 0.7 * a, kind: 'dash', n: 26, frac: 0.7, rot: lt * 0.6 }); } },
      // the elastic snaps from the spot back to him
      { t: 0, d: 0.5, pass: 'front', tag: 'energy', fn: (g, lt, C, b) => { const h = g.jointAt(C.who, 'hand', C.s || 1); if (h && Math.hypot(h.x - b.x, h.y - b.y) > 0.8) g.elastic({ x0: h.x, y0: h.y, z0: h.z, x1: b.x, y1: b.y, z1: (b.z || 0) + 3.2, lt, k: 30, damp: 6, sag: 6, w: 2, cols: [P.purple, pk], alpha: 1 - sat((lt - 0.25) / 0.25) }); } },
      // five cards fall face up round the spot, each with its shadow
      ...[0, 1, 2, 3, 4].map((i) => ULT_CARD(i, 5, 0.3, 2.6, 0.04, 1.5)),
      { t: 0, d: 0.12, pass: 'front', tag: 'light', fn: (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: (b.z || 0) + 3.4, lt, dur: 0.12, r: 6, col: P.core, glow: mn }) },
    ],
    // a blink: a line of three cards dealt flat along the path he crossed
    dash: () => [0, 1, 2].map((i) => ({ t: i * 0.04, d: 0.6, pass: 'ground', tag: 'props', fn: (g, lt, C, b) => { const u = (i + 1) / 4, x = lerp(b.x, b.x1, u), y = lerp(b.y, b.y1, u); card(g, x, y, 0.05, Math.atan2(b.y1 - b.y, b.x1 - b.x) + 1.57, 1, BACKS[i], 1 - sat((lt - 0.4) / 0.2), true); } })),
  };
}

export default script;
