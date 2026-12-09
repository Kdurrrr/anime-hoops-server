// CHROLLO's Awakening, "CREATOR", as a live cinematic with the real player, and his live ultimate overlay. Pure data +
// draw functions, registered by registerLive(anime) from the Style's install() - the page only. Nothing in
// src/anime/live is edited. Presentation only: no body, ball or score is touched (he awakens without the ball).
//
// (q14) The idea: COLD THEFT FROM A BOOK. He does not power up - he reads. The world drains to black and white (the
// footage's own B&W close-ups and white vertical scratch lines, i2vr9qz9l7I 04:32-04:35), a book opens in his weak
// hand, he turns three pages, reaches out and pulls a thread from the defender, the stolen page flies along it into the
// book, and he SHUTS it: one horizontal tear through the picture (the magenta-white time smear, 04:40), colour comes
// back violet, the defender is left pinned in a stopped clock under a magenta disc and a thin white beam stands at the
// far rim (04:54.7). No villain, no face, no illustrated character: the real player and a pixel book prop.
//
// Six phases (3.2 s = awakening.hold):
//   ESTABLISHMENT 0 - 0.55   wide on him and the defender ('pair:defender', z 0.8); light still up; one cold toll
//   ANTICIPATION  0.55 - 1.25 the world goes B&W, the scratch rain falls, the book forms and opens at his chest, three
//                            page turns (the strong hand flicks, the head bows to read); a creeping push in
//   ESCALATION    1.25 - 1.98 the theft: the hips turn, the strong arm reaches, crimson threads pull taut to the
//                            defender, pages peel off him and fly into the book; 1.75 the hand closes and yanks back
//   CLIMAX        2.0        the book is clapped shut between both hands, the strong foot steps back and plants: THE
//                            PICTURE TEARS IN TWO along his chest - the world's rows thrown sideways, the drained B&W
//                            page held above the tear, the colour back below it and climbing up out of it, the stolen
//                            pages bursting from the book, a sideways camera kick (no white frame, no flat frames)
//   AFTERMATH     2.05 - 2.8  colour returns violet; pages snow down; the defender pinned in a stopped clock; the frame
//                            opens on the pair; the title
//   RETURN        2.8 - 3.2  the book dissolves, the light, the camera and the hands go home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, lerp, TAU } from '../../live/kit.js';
import { AWAKEN, PALETTE as K } from './config.js';

const P = {
  core: '#FFE6EA', hot: '#FFFFFF', mid: K.main, deep: K.burgundy, gold: K.red, ink: K.ink, dark: '#1A0810', bright: K.red, violet: K.violet,
  mag: '#FF3CA0', lilac: '#B98AE8', page: '#EFE6D4', pageS: '#C2B59E', text: '#8C8070', cover: '#4A0D1C', coverS: '#2A0610', rain: '#F2F0EC',
};
const DUR = AWAKEN.hold;                      // 3.2
const T_BOOK = 0.62, T_TURN = [0.86, 1.02, 1.18], T_REACH = 1.32, T_TAKE = 1.75, T_CLOSE = 2.0, T_TITLE = 2.18;
const HOLD = 'hold';
const REST = [0.2, 0.5, -1.9];
const J = {}, J2 = {}, F = {};
const h01 = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------------------------------------------------------------- shared drawing (the Awakening and the ultimate)
// a pixel rectangle centred on (X, Y) in world pixels
const rect = (c, X, Y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(X - w / 2), Math.round(Y - h / 2), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
// a 1 px line in world pixels
function px(c, x0, y0, x1, y1, col) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  c.fillStyle = col;
  for (let i = 0; i <= n; i++) { const k = i / n; c.fillRect(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), 1, 1); }
}
// THE BOOK: a held prop with volume - a burgundy cover, a page block with a lit top edge and a shaded bottom row, a dark
// spine, three rows of pixel text, a page in mid-turn. open 0 = shut (the cover, the page edges on two sides), 1 = open
// flat; turn (0..1, -1 = none) a page flipping right to left. (X, Y) world pixels of its centre.
export function drawBook(c, X, Y, open, turn = -1, a = 1) {
  if (a <= 0.02) return;
  c.globalAlpha = Math.min(1, a);
  const o = sat(open);
  if (o < 0.08) {
    rect(c, X + 1, Y + 1, 9, 10, P.ink);                                      // its shadow on the hand
    rect(c, X, Y, 9, 10, P.cover); rect(c, X - 4, Y, 1, 10, P.coverS);       // the cover, the spine
    rect(c, X + 4.5, Y + 0.5, 1, 9, P.page); rect(c, X + 0.5, Y + 5, 8, 1, P.pageS);   // the page edges
    rect(c, X - 3, Y - 4, 6, 1, '#6a1a2c');                                   // the lit top of the cover
    rect(c, X + 1, Y, 2, 2, P.mid);                                           // a crimson clasp
  } else {
    const hw = Math.round(lerp(4.5, 8, o)), lift = Math.round(2 * (1 - o));
    rect(c, X + 1, Y + 2, hw * 2 + 2, 8, P.ink);                              // shadow
    rect(c, X, Y + 0.5, hw * 2 + 2, 8, P.cover);                              // the cover under the block
    for (const sd of [-1, 1]) {
      const cx = X + sd * (hw / 2 + 0.5);
      rect(c, cx, Y - lift * 0.5, hw, 7, P.page);
      rect(c, cx, Y + 3 - lift * 0.5, hw, 1, P.pageS);                        // the shaded bottom row
      rect(c, cx, Y - 3 - lift * 0.5, hw, 1, '#fbf6ec');                      // the lit top row
      if (o > 0.6) for (let r = 0; r < 3; r++) rect(c, cx + (r === 2 ? -1 : 0), Y - 1.5 + r * 1.6, hw - 3 - (r === 2 ? 2 : 0), 1, P.text);
    }
    rect(c, X, Y, 1, 8, P.coverS);                                            // the spine
    if (turn >= 0 && turn <= 1 && o > 0.6) {
      const w = Math.round(Math.cos(turn * Math.PI) * hw), up = Math.round(Math.sin(turn * Math.PI) * 3);
      if (Math.abs(w) >= 1) { const x0 = w > 0 ? X + 1 : X + w; rect(c, x0 + Math.abs(w) / 2, Y - up - 0.5, Math.abs(w), 7, turn < 0.5 ? '#fffaf0' : P.pageS); }
    }
  }
  c.globalAlpha = 1;
}
// a loose page in flight: born at (x, y, z) at age 0 with a kick, flutters (its width beats) and falls slowly, lies on
// the floor and fades. Pure: everything from (seed, age).
function page(g, x, y, z, age, seed, o = {}) {
  if (age < 0) return;
  const life = o.life ?? 1.6, a = (o.alpha ?? 1) * (1 - sat((age - life + 0.35) / 0.35));
  if (a <= 0.02) return;
  const ang = h01(seed) * TAU, sp = lerp(o.sp0 ?? 1.5, o.sp1 ?? 5, h01(seed + 1)), k = 3.2, d = (1 - Math.exp(-k * age)) / k;
  const vz = lerp(o.up0 ?? 2, o.up1 ?? 6, h01(seed + 2)), fall = o.fall ?? 2.4;
  const pz = Math.max(0, z + vz * d - fall * age), wob = Math.sin(age * (7 + 5 * h01(seed + 3)) + h01(seed + 4) * 6);
  const pxx = x + Math.cos(ang) * sp * d + wob * 0.35 * Math.min(1, age * 3), pyy = y + Math.sin(ang) * sp * d * 0.7;
  const c = g.c, w = pz > 0.05 ? Math.max(1, Math.round(Math.abs(wob) * 3) + 1) : 4;
  c.globalAlpha = Math.min(1, a);
  rect(c, g.X(pxx), g.Y(pyy, pz), w, pz > 0.05 ? 3 : 2, wob > 0 ? (o.col || P.page) : (o.back || P.pageS));
  c.globalAlpha = 1;
}
// the scratch rain: thin white vertical streaks falling through the picture (pure in lt)
function rain(g, cx, cy, lt, seed, n, a, front) {
  const c = g.c;
  for (let i = 0; i < n; i++) {
    if ((h01(seed + i * 13) < 0.45) !== front) continue;
    const x = cx + (h01(seed + i) - 0.5) * 46, y = cy + (h01(seed + i * 3) - 0.5) * 26 + (front ? 2 : -2);
    const per = 0.42 + h01(seed + i * 5) * 0.34, u = (lt / per + h01(seed + i * 7)) % 1, z = 15 - u * 17, L = 1.6 + h01(seed + i * 9) * 2.4;
    if (z + L < 0) continue;
    c.globalAlpha = a * (0.45 + 0.4 * h01(seed + i * 11));
    const X = Math.round(g.X(x)), y0 = Math.round(g.Y(y, z + L)), y1 = Math.round(g.Y(y, Math.max(0, z)));
    c.fillStyle = P.rain; c.fillRect(X, y0, 1, Math.max(1, y1 - y0));
  }
  c.globalAlpha = 1;
}
// a horizontal tear through the picture: rows of the canvas shifted sideways (a real glitch of what is on screen), a
// magenta and a white hairline across. (cy = world pixel row of its centre)
function tear(g, cy, lt, seed, k) {
  const c = g.c, cam = g.cam || { x: 0, y: 0 }, W = g.W || 640, cv = c.canvas;
  if (!(k > 0.02)) return;
  const sc = cv && cv.width && g.W ? cv.width / g.W : 1, Y0 = (cy - cam.y) * sc, fr = Math.floor(lt * 30);
  try {
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (cv && cv.width) for (let i = 0; i < 11; i++) {
      const hh = Math.round((2 + Math.floor(h01(seed + i * 5 + fr) * 5)) * sc), y = Math.round(Y0 + (i - 5) * 5 * sc + (h01(seed + i + fr * 3) - 0.5) * 6 * sc);
      const dx = Math.round((h01(seed + i * 7 + fr * 11) - 0.5) * 60 * k * sc);
      if (dx) c.drawImage(cv, 0, y, cv.width, hh, dx, y, cv.width, hh);
    }
    c.setTransform(1, 0, 0, 1, -cam.x, -cam.y);
  } catch { try { c.setTransform(1, 0, 0, 1, -cam.x, -cam.y); } catch { /* */ } }
  c.globalAlpha = Math.min(1, k); c.fillStyle = P.mag; c.fillRect(Math.round(cam.x), Math.round(cy), W, 1);
  c.globalAlpha = Math.min(1, k * 0.9); c.fillStyle = P.hot; c.fillRect(Math.round(cam.x), Math.round(cy) - 2, W, 1);
  c.globalAlpha = 1;
}
// THE CLIMAX's split: above the tear the picture is still the drained page he read (truly desaturated with a
// 'saturation' fill, a little paper-white), below it the colour is back; the boundary climbs away from the tear as the
// colour floods up. (cy = world pixel row of the tear, up = px the colour has climbed above it)
function split(g, cy, up, k) {
  if (!(k > 0.02)) return;
  const c = g.c, cam = g.cam || { x: 0, y: 0 }, W = g.W || 640, x0 = Math.floor(cam.x) - 2, y0 = Math.floor(cam.y) - 2, y1 = Math.round(cy - up);
  if (y1 <= y0) return;
  try { c.globalCompositeOperation = 'saturation'; c.globalAlpha = k; c.fillStyle = '#808080'; c.fillRect(x0, y0, W + 4, y1 - y0); } catch { /* (no blend modes) */ }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 0.1 * k; c.fillStyle = P.page; c.fillRect(x0, y0, W + 4, y1 - y0);
  // the ragged lower edge of the drained part: a torn paper edge, lit
  c.globalAlpha = k; c.fillStyle = P.page;
  for (let x = x0; x < x0 + W + 4; x += 2) { const d = Math.floor(h01(x * 0.37 + 5) * 3); c.fillRect(x, y1 - d, 2, 1 + d); }
  c.globalAlpha = 1;
}
// the nearest opponent's chest (or a point ahead of him)
function foeAt(C, out) {
  const fs = C.foes ? C.foes() : [];
  let best = null, bd = Infinity;
  for (const a of fs) { const d = Math.hypot(a.pos.x - C.x, a.pos.y - C.y); if (d < bd && d > 1) { bd = d; best = a; } }
  if (best) { out.x = best.pos.x; out.y = best.pos.y; out.z = 3.0; out.ok = bd < 40; } else { out.x = C.x + 7 * (C.m || 1); out.y = C.y + 1; out.z = 3; out.ok = false; }
  return out;
}
// a joint of the posed body this frame (C.joint), else a point near the chest (an older runner / the unit tests)
function hand(C, name, out, f = 0.4, r = 0.4, z = 2.6) {
  if (C.joint) return C.joint(name, out);
  out.x = C.hx + (C.m || 1) * r; out.y = C.hy + f; out.z = z; out.px = out.x * 8; out.py = (out.y - z * 0.42) * 8;
  return out;
}
// how open the book is at T (0 shut .. 1 open) and how much it is there at all
const bookOpen = (T) => (T < T_BOOK ? 0 : T < T_BOOK + 0.14 ? (T - T_BOOK) / 0.14 : T < T_CLOSE - 0.07 ? 1 : T < T_CLOSE ? (T_CLOSE - T) / 0.07 : 0);
const bookA = (T) => sat((T - 0.42) / 0.14) * (1 - sat((T - 2.78) / 0.22));
const turnAt = (T) => { for (const t of T_TURN) if (T >= t && T < t + 0.13) return (T - t) / 0.13; return -1; };

const script = {
  id: 'chrollo', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.62, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.lilac], bar: P.violet },

  // ---------------------------------------------------------------- the body: still, precise, nothing wasted
  body: {
    // he turns to the defender (the side he was facing) for the theft, back to the camera for the shut
    face: [[0, 0], [1.18, 0], [T_REACH, 0.95, 'io'], [T_TAKE, 0.7, 'snap'], [T_CLOSE, 0.12, 'snap'], [2.5, 0, 'io']],
    crouch: [[0, 0.05], [T_BOOK, 0.1, 'io'], [T_REACH, 0.18, 'io'], [T_TAKE, 0.12, 'snap'], [T_CLOSE - 0.03, 0.1], [T_CLOSE, 0.32, 'snap'], [2.45, 0.12, 'back'], [DUR, 0.05, 'io']],
    lf: [[0, 0], [T_BOOK, 0.12, 'io'], [1.2, 0.18], [T_REACH, 0.32, 'io'], [T_TAKE, -0.12, 'snap'], [T_CLOSE - 0.03, -0.06], [T_CLOSE, 0.22, 'snap'], [2.5, 0, 'out3'], [DUR, 0]],
    lr: [[0, 0], [1.2, 0], [T_REACH, 0.18, 'io'], [T_TAKE, 0.04, 'snap'], [2.2, 0, 'io']],
    // the hips turn him into the reach; the shoulders follow 0.07 s later, the head later still
    hip: [[0, 0], [1.18, 0], [T_REACH, 0.42, 'io'], [T_TAKE, -0.12, 'snap'], [T_CLOSE, 0.06, 'snap'], [2.5, 0, 'out3']], hipFollow: 0.8,
    turn: [[0, 0], [1.18, 0], [T_REACH, 0.25, 'io'], [T_TAKE, 0.05, 'snap'], [2.4, 0, 'io']],
    // the head: lowered to read, lifted at the target, bowed over the shut book, then the chin up - cold
    nod: [[0, 0.05], [0.4, 0.1], [T_BOOK + 0.1, 0.55, 'io'], [T_TURN[2] + 0.1, 0.6], [T_REACH, -0.15, 'io'], [T_TAKE, 0.1, 'snap'], [T_CLOSE, 0.6, 'snap'], [2.4, 0.3, 'out3'], [2.75, -0.18, 'io'], [DUR, 0, 'io']],
    wide: [[0, 0.2], [T_REACH, 0.32, 'io'], [T_CLOSE, 0.42, 'snap'], [2.8, 0.36], [DUR, 0.2, 'io']],
    jit: [[0, 0], [T_REACH, 0], [T_REACH + 0.25, 0.015], [T_TAKE, 0, HOLD], [DUR, 0]],
    // the weak hand: up to the chest palm-flat (the book lies on it), steady through the theft, shut against the strong
    // hand, then down at his side holding it closed
    hW: [[0, REST], [0.42, [0.3, 0.4, -1.4], 'io'], [T_BOOK, [0.58, 0.12, -0.78], 'io'], [T_REACH, [0.6, 0.18, -0.74]], [T_TAKE, [0.58, 0.1, -0.76]], [T_CLOSE - 0.06, [0.62, 0.08, -0.7]], [T_CLOSE, [0.62, 0.04, -0.66], 'snap'], [2.3, [0.5, 0.25, -0.95], 'out3'], [2.7, [0.12, 0.62, -1.62], 'io'], [3.0, [0.15, 0.55, -1.8]], [DUR, REST, 'io']],
    // the strong hand: over the book, three flicks (a page each), the reach (arm out at shoulder height toward the
    // defender's side), the closing fist yanked back, the clap shut, then rest
    hS: [[0, REST], [0.45, [0.3, 0.35, -1.3], 'io'], [T_BOOK + 0.08, [0.62, -0.08, -0.55], 'io'],
      [T_TURN[0], [0.64, 0.34, -0.48], 'snap'], [T_TURN[0] + 0.1, [0.62, -0.06, -0.55], 'io'],
      [T_TURN[1], [0.64, 0.34, -0.48], 'snap'], [T_TURN[1] + 0.1, [0.62, -0.06, -0.55], 'io'],
      [T_TURN[2], [0.64, 0.34, -0.48], 'snap'], [T_TURN[2] + 0.06, [0.6, 0.1, -0.5], 'io'],
      [T_REACH, [1.35, 0.55, 0.15], 'out3'], [T_TAKE - 0.04, [1.42, 0.6, 0.2]], [T_TAKE, [0.5, 0.4, -0.4], 'snap'],
      [T_CLOSE - 0.06, [0.7, 0.55, -0.45], 'io'], [T_CLOSE, [0.64, 0.02, -0.6], 'snap'], [2.3, [0.52, 0.1, -0.85], 'out3'], [2.7, [0.2, 0.5, -1.8], 'io'], [DUR, REST]],
    pS: [[0, 1]], pW: [[0, 1]],
    // the strong foot steps back half a step and comes down as the book shuts (a foot plant: the runner dates it)
    fS: [[0, [0.05, 0.5, 0]], [1.86, [0.05, 0.5, 0]], [1.94, [-0.15, 0.55, 0.35], 'out3'], [T_CLOSE, [-0.32, 0.6, 0], 'in3'], [2.9, [-0.3, 0.6, 0]], [DUR, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [DUR, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.92, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.92, 1], [DUR, 0]],
    ballOn: [[0, 0]],
  },

  // ---------------------------------------------------------------- the camera: slow, deliberate, one sideways kick
  lens: {
    follow: 0.75,
    z: [[0, 1], [0.38, 0.8, 'crit'], [0.55, 0.82], [1.12, 1.62, 'push'], [1.22, 1.66], [T_REACH + 0.06, 1.2, 'crit'], [T_TAKE - 0.04, 1.26], [T_TAKE, 1.7, 'snap'], [T_CLOSE - 0.02, 1.74], [T_CLOSE, 2.0, 'snap'], [2.2, 1.6, 'crit'], [2.42, 0.95, 'crit'], [2.78, 0.98], [3.14, 1, 'io']],
    target: [[0, 'hero'], [0.38, 'pair:defender', 'crit'], [0.55, 'pair:defender'], [0.95, 'hero', 'io'], [1.22, 'hero'], [T_REACH + 0.06, 'pair:defender', 'crit'], [T_TAKE - 0.04, 'pair:defender'], [T_TAKE, 'hero', 'snap'], [2.2, 'hero'], [2.42, 'pair:defender', 'crit'], [2.78, 'pair:defender'], [3.12, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [T_BOOK, 0.04, 'io'], [1.2, 0.05], [T_REACH, 0], [T_CLOSE, 0.04, 'snap'], [2.5, 0, 'io']],
    roll: [[0, 0], [T_CLOSE - 0.02, 0], [T_CLOSE, -1.1, 'snap'], [2.45, 0, 'out3']],
    fz: [[0, 3.3], [T_BOOK, 3.0, 'io'], [1.2, 3.0], [T_REACH, 3.6, 'io'], [T_CLOSE, 3.1, 'snap'], [2.6, 3.3, 'io']],
  },
  shake: [{ t: T_CLOSE, amp: 0.9, f: 16, d: 11 }],
  kick: [{ t: T_TAKE, amp: 2.6, dir: 'foe', f: 10 }, { t: T_CLOSE, amp: 7, dir: 'side', f: 11, damp: 0.5, roll: 0.6 }],

  // ---------------------------------------------------------------- light: the world drained to black and white
  stage: {
    col: '#07040a',
    dark: [[0, 0], [0.5, 0.3, 'out'], [1.0, 0.66, 'io'], [1.6, 0.78], [T_CLOSE - 0.02, 0.86], [T_CLOSE, 0.42, HOLD], [2.3, 0.7, 'out3'], [2.8, 0.58], [3.14, 0, 'io']],
    mono: [[0, 0], [0.55, 0.1], [1.0, 0.95, 'io'], [T_CLOSE - 0.02, 0.95], [T_CLOSE + 0.02, 0, 'snap']],
    pool: [[0, 70], [0.55, 60], [1.0, 36, 'io'], [1.6, 30], [T_CLOSE - 0.02, 24], [T_CLOSE, 56, HOLD], [2.8, 64], [3.14, 80]],
    rimCol: P.rain, rim: [[0, 0], [0.7, 0], [1.0, 0.75], [T_CLOSE, 1], [2.3, 0.45], [3.1, 0]],
    floorCol: P.mag, floor: [[0, 0], [T_CLOSE - 0.01, 0], [T_CLOSE, 0.8, 'snap'], [2.6, 0.25], [3.1, 0]],
    floorR: [[0, 2], [T_CLOSE, 2.4], [T_CLOSE + 0.12, 6, 'out3'], [DUR, 4.5]],
    vignCol: '#1a0726', vign: [[0, 0], [0.6, 0.35], [1.2, 0.55], [2.9, 0.6], [3.14, 0]],
  },
  // a cold, almost absent aura: a thin violet lick, never a blaze; up only for the moment after the book shuts
  aura: {
    k: [[0, 0], [0.7, 0.12, 'io'], [T_CLOSE - 0.02, 0.22], [T_CLOSE, 0.95, 'snap'], [2.5, 0.4, 'out3'], [3.1, 0, 'io']],
    h: 8, amp: 0.6, speed: 0.45, side: 1, w: 1, alpha: 0.7, cols: [P.core, P.lilac, P.violet, P.deep, P.ink],
  },
  // (no white flash, no flat frames, no radial lines: the climax is the picture torn in two along the shut - tear()
  // and split())

  plant: { only: 'S', sfx: 'live.chrollo.step', v: 0.7 },
  cues: [
    { t: 0.0, sfx: 'live.chrollo.toll', v: 0.8 },
    { t: 0.55, sfx: 'live.chrollo.clock', v: 0.7 },
    { t: T_BOOK, sfx: 'live.chrollo.open', v: 0.8 },
    ...T_TURN.map((t, i) => ({ t, sfx: 'live.chrollo.page', v: 0.7, pitch: 1 + i * 0.06 })),
    { t: T_REACH, sfx: 'live.chrollo.thread', v: 0.8 },
    { t: T_TAKE, sfx: 'live.chrollo.take', v: 0.9 },
    { t: T_CLOSE, sfx: 'live.chrollo.shut', v: 1 },
    { t: 2.2, sfx: 'live.chrollo.after', v: 0.7 },
  ],

  fx: [
    // -- the book forms out of violet dust in his weak hand, then is drawn on it (open, turned, shut, held, gone)
    { t: 0.3, d: 0.36, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const h = hand(C, 'handW', J); g.gather({ x: h.x, y: h.y, z: h.z, lt, n: 16, seed: C.seed + 1, until: 0.24, dur: [0.14, 0.24], r: [1.5, 3], z0: [-1, 1.5], swirl: 0.9, cols: [P.violet, P.lilac, P.core], core: P.core, split: true, y0: h.y }); } },
    { t: 0.42, d: 2.6, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = 0.42 + lt, h = hand(C, 'handW', J), s = hand(C, 'handS', J2);
      // shut between the hands at the clap, else lying on the weak hand
      const k = sat((T - (T_CLOSE - 0.08)) / 0.08) * (1 - sat((T - 2.25) / 0.15));
      const X = lerp(h.px, (h.px + s.px) / 2, k), Y = lerp(h.py, (h.py + s.py) / 2, k) - 2;
      drawBook(g.c, X, Y, bookOpen(T), turnAt(T), bookA(T));
    } },
    { t: 0.42, d: 2.6, pass: 'ground', tag: 'props', fn: (g, lt, C) => { const T = 0.42 + lt, h = hand(C, 'handW', J); g.pool({ x: h.x, y: h.y, r: 0.45, col: P.ink, alpha: 0.4 * bookA(T) }); } },
    // -- the scratch rain: thin white streaks falling through the drained world
    { t: 0.6, d: 1.42, pass: 'back', tag: 'mist', fn: (g, lt, C) => rain(g, C.x, C.y, lt, C.seed + 30, 46, sat(lt / 0.3) * (1 - sat((lt - 1.3) / 0.1)), false) },
    { t: 0.6, d: 1.42, pass: 'front', tag: 'mist', fn: (g, lt, C) => rain(g, C.x, C.y, lt, C.seed + 30, 46, 0.8 * sat(lt / 0.3) * (1 - sat((lt - 1.3) / 0.1)), true) },
    // -- each page turn throws a loose page up off the book
    ...T_TURN.map((t, i) => ({ t: t + 0.08, d: 1.4, pass: 'front', tag: 'props', fn: (g, lt, C) => { const h = hand(C, 'handW', J); for (let j = 0; j < 2; j++) page(g, h.x, h.y, h.z + 0.2, lt - j * 0.05, C.seed + 100 + i * 7 + j, { sp0: 0.5, sp1: 2, up0: 3, up1: 5, fall: 2.6, life: 1.3 }); } })),
    // -- the theft: crimson threads pulled taut from the defender to the reaching hand, pages peeled off him along them
    { t: T_REACH - 0.04, d: T_CLOSE - T_REACH + 0.04, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const c = g.c, f = foeAt(C, F), h = hand(C, 'handS', J), T = T_REACH - 0.04 + lt;
      const X0 = h.px, Y0 = h.py, X1 = g.X(f.x), Y1 = g.Y(f.y, f.z), shoot = sat(lt / 0.12), taut = sat((lt - 0.12) / 0.3);
      const snapK = T < T_TAKE ? 0 : sat((T - T_TAKE) / 0.14);
      for (let k = 0; k < 3; k++) {
        const n = 40, sag = (1 - taut) * (10 + k * 4), off = (k - 1) * 2;
        const u0 = snapK, u1 = shoot * (1 - snapK * 0.3);
        c.fillStyle = k === 1 ? P.core : P.mid;
        for (let i = Math.floor(u0 * n); i <= n * u1; i++) {
          const u = i / n, x = X0 + (X1 - X0) * u, y = Y0 + (Y1 - Y0) * u + Math.sin(u * Math.PI) * sag + off * (1 - u);
          c.globalAlpha = (k === 1 ? 0.95 : 0.7) * (1 - snapK); c.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
      }
      c.globalAlpha = 1;
      // pages torn from him, flying in along the threads (they stop when the hand closes)
      if (T < T_TAKE + 0.05) for (let j = 0; j < 5; j++) {
        const u = sat((lt - 0.2 - j * 0.06) / 0.2); if (u <= 0 || u >= 1) continue;
        const x = lerp(X1, X0, u), y = lerp(Y1, Y0, u) + Math.sin(u * Math.PI) * -6, w = Math.round(Math.abs(Math.sin(lt * 30 + j)) * 3) + 1;
        rect(c, x, y, w, 3, j % 2 ? P.page : P.rain);
      }
    } },
    // the defender is marked when the threads land: a thin crimson ring round his chest
    { t: T_REACH + 0.08, d: T_CLOSE - T_REACH - 0.08, pass: 'split', tag: 'waves', fn: (g, lt, C) => { const f = foeAt(C, F); g.ring({ x: f.x, y: f.y, z: 2.6, r: 1.1 - 0.3 * sat(lt / 0.3), sq: 0.5, w: 1, col: P.mid, alpha: 0.85, kind: 'dash', n: 8, frac: 0.6, rot: lt * 2, split: true }); } },
    // the take: the threads snap back into the fist
    { t: T_TAKE, d: 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = hand(C, 'handS', J); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 10, seed: C.seed + 8, shape: 'streak', speed: [4, 10], up: [-2, 3], grav: 4, drag: 4, life: [0.12, 0.24], len: 0.03, cols: [P.core, P.mid, P.deep], core: P.core, split: true }); } },
    // -- THE SHUT (2.0): a horizontal tear through the picture, a seam drawn across the floor both ways, pages thrown
    // THE CLIMAX: the shut tears the picture in two along his chest - rows of the world thrown sideways, a magenta and a
    // white hairline - with the drained page held above the tear and the colour back below it; the colour climbs up
    // out of the tear and takes the rest (he stays whole and in colour: both drawn before him)
    { t: T_CLOSE, d: 0.34, pass: 'back', tag: 'light', fn: (g, lt, C) => { const h = hand(C, 'chest', J, 0.4, 0, 2.8); split(g, h.py - 3, Math.pow(sat((lt - 0.14) / 0.2), 1.6) * 260, 1); } },
    { t: T_CLOSE, d: 0.3, pass: 'back', tag: 'light', fn: (g, lt, C) => { const h = hand(C, 'chest', J, 0.4, 0, 2.8); tear(g, h.py, lt, C.seed + 40, 1 - sat((lt - 0.2) / 0.1)); } },
    { t: T_CLOSE, d: 0.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const u = sat(lt / 0.12), a = 1 - sat((lt - 0.3) / 0.5);
      for (const sd of [-1, 1]) g.floorLine({ x0: C.x, y0: C.y + 0.2, x1: C.x + sd * 16, y1: C.y + 0.2, u, col: lt < 0.1 ? P.hot : P.mag, w: lt < 0.1 ? 2 : 1, alpha: a, glow: P.mag });
    } },
    { t: T_CLOSE, d: 0.34, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = hand(C, 'chest', J); for (const [dir, sd] of [[0, 1], [Math.PI, 2]]) g.parts({ x: h.x, y: h.y, z: h.z - 0.3, lt, n: 12, seed: C.seed + 9 + sd, shape: 'streak', dir, spread: 0.12, speed: [14, 30], up: [-0.5, 0.5], drag: 3, life: [0.12, 0.26], len: 0.04, cols: [P.hot, P.mag, P.mid], core: P.hot, split: true }); } },
    { t: T_CLOSE, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.4, r1: 5, w0: 1, w1: 1, cols: [P.hot, P.mag, P.violet], kind: 'dash', n: 12, frac: 0.25, rot: 0.2, split: true }) },
    // the stolen pages burst out of the shut book and snow down for the rest of it
    { t: T_CLOSE + 0.02, d: 1.6, pass: 'front', tag: 'props', fn: (g, lt, C) => { const h = hand(C, 'chest', J); for (let j = 0; j < 14; j++) page(g, h.x, h.y, h.z - 0.4, lt - (j % 4) * 0.03, C.seed + 200 + j, { sp0: 2, sp1: 7, up0: 2, up1: 7, fall: 1.9, life: 1.55, col: j % 3 ? P.page : P.lilac }); } },
    // -- AFTERMATH: the defender pinned in a stopped clock on a magenta disc; a thin white beam at the far rim
    { t: T_CLOSE + 0.04, d: 1.1, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const f = foeAt(C, F), a = sat(lt / 0.08) * (1 - sat((lt - 0.8) / 0.3));
      g.pool({ x: f.x, y: f.y, r: 1.5, col: P.mag, alpha: 0.32 * a, dither: true });
      const rot = Math.min(lt, 0.22) * 9;                              // the hands of the clock run, then stop dead
      g.ring({ x: f.x, y: f.y, r: 1.9, w: 1, col: P.lilac, alpha: 0.9 * a, kind: 'dash', n: 12, frac: 0.22, rot });
      g.ring({ x: f.x, y: f.y, r: 1.3, w: 1, col: P.mag, alpha: 0.7 * a, kind: 'poly', n: 12, rot: -rot * 0.5 });
      if (C.subject) { const r = C.subject('rim', J2); if (r && Math.hypot(r.x - C.x, r.y - C.y) > 2) g.beam({ x: r.x, y: r.y, z0: 0, z1: 22, w: lt < 0.08 ? 2 : 1, cols: [P.hot, P.lilac], alpha: 0.85 * a }); }
    } },
    { t: T_CLOSE + 0.04, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const f = foeAt(C, F); g.parts({ x: f.x, y: f.y, lt, n: 10, seed: C.seed + 12, shape: 'px', radial: false, r: [0.3, 1.4], z: [0.3, 4], up: [0, 0.2], life: [0.6, 1], size: 1, cols: [P.hot, P.mag, P.lilac], split: true }); } },
    // -- RETURN: the book comes apart into violet dust as he lowers it
    { t: 2.74, d: 0.4, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const h = hand(C, 'handW', J); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 12, seed: C.seed + 14, shape: 'px', speed: [0.3, 1], up: [0.6, 1.6], drag: 1.5, life: [0.25, 0.4], size: 1, cols: [P.lilac, P.violet, P.deep], split: true }); } },
  ],

  // ---------------------------------------------------------------- sound: paper, a clock and a cold bell (no saws)
  sounds: {
    'live.chrollo.toll': (s) => { s.bell(196, 2.0, { gain: 0.07, index: 1.1, ratio: 2.76 }); s.osc('sine', 49, 47, 2.0, { gain: 0.08, attack: 0.3 }); return 2.0; },
    'live.chrollo.clock': (s) => {
      // ticks that slow down (time thickening) under the reading
      let at = 0;
      for (let i = 0; i < 8; i++) { s.noise(0.012, { type: 'highpass', f0: 4200, gain: i % 2 ? 0.05 : 0.08, attack: 0.0006, at }); s.osc('sine', i % 2 ? 2400 : 1800, 0, 0.02, { gain: 0.015, at }); at += 0.16 + i * 0.012; }
      return at + 0.05;
    },
    'live.chrollo.open': (s) => { s.noise(0.06, { type: 'lowpass', f0: 500, gain: 0.12, attack: 0.002 }); s.noise(0.3, { type: 'bandpass', f0: 2600, f1: 1500, q: 0.9, gain: 0.05, attack: 0.04, at: 0.03 }); return 0.35; },
    'live.chrollo.page': (s) => { s.noise(0.1, { type: 'bandpass', f0: 3600, f1: 1700, q: 1.1, gain: 0.07, attack: 0.008 }); s.noise(0.02, { type: 'highpass', f0: 5000, gain: 0.03, at: 0.08 }); return 0.12; },
    'live.chrollo.thread': (s) => { s.osc('triangle', 660, 990, 0.4, { gain: 0.03, attack: 0.05 }); s.bell(1760, 0.5, { gain: 0.02, index: 0.8, ratio: 2, at: 0.1 }); return 0.5; },
    'live.chrollo.take': (s) => { s.noise(0.025, { type: 'highpass', f0: 3200, gain: 0.14, attack: 0.0006 }); s.osc('sine', 1760, 330, 0.09, { gain: 0.06 }); return 0.1; },
    'live.chrollo.shut': (s) => {
      s.noise(0.05, { type: 'bandpass', f0: 1300, q: 0.9, gain: 0.3, attack: 0.0006 });          // the covers meeting
      s.osc('sine', 120, 42, 0.45, { gain: 0.42, attack: 0.002 });                                 // the weight of it
      s.noise(0.25, { type: 'bandpass', f0: 6000, f1: 700, q: 2.2, gain: 0.06, attack: 0.002 });   // the tear
      s.bell(988, 0.9, { gain: 0.035, index: 2.4, ratio: 1.41, at: 0.02 });
      return 0.9;
    },
    'live.chrollo.after': (s) => { s.osc('sine', 220, 330, 0.8, { gain: 0.04, attack: 0.5 }); s.bell(1318, 0.6, { gain: 0.02, index: 1, ratio: 2, at: 0.4 }); return 0.9; },
    'live.chrollo.step': (s) => { s.noise(0.03, { type: 'lowpass', f0: 700, gain: 0.12, attack: 0.001 }); s.osc('sine', 95, 60, 0.04, { gain: 0.05 }); return 0.05; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay: pages, a clock, one tear
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const pages = (t, d, n, o) => it(t, d, 'front', (g, lt, C, b) => { for (let j = 0; j < n; j++) page(g, b.x, b.y, b.z + (o.z ?? 2.4), lt - (j % 3) * 0.03, b.seed + (o.sd || 0) + j * 3, o); }, 'props');
const seam = (t, d, L, o = {}) => it(t, d, 'ground', (g, lt, C, b) => { const u = sat(lt / 0.1), a = 1 - sat((lt - d * 0.45) / (d * 0.55)); for (const sd of [-1, 1]) g.floorLine({ x0: b.x, y0: b.y, x1: b.x + sd * L, y1: b.y, u, col: lt < 0.08 ? P.hot : (o.col || P.mag), w: lt < 0.08 ? 2 : 1, alpha: a, glow: P.mag }); }, 'waves');
// a horizontal tear standing in the air at chest height: short broken segments jumping a pixel or two (a glitch)
const airTear = (t, d, L) => it(t, d, 'front', (g, lt, C, b) => {
  const c = g.c, a = 1 - sat((lt - d * 0.4) / (d * 0.6)), fr = Math.floor(lt * 24), Y = g.Y(b.y, b.z + 3.0);
  for (let i = 0; i < 14; i++) {
    const x0 = g.X(b.x - L + (i / 14) * 2 * L), w = (2 * L * 8) / 14, dy = Math.round((h01(b.seed + i * 3 + fr) - 0.5) * 4 * a);
    c.globalAlpha = a; c.fillStyle = i % 3 ? P.mag : P.hot; c.fillRect(Math.round(x0), Math.round(Y + dy), Math.round(w), 1);
  }
  c.globalAlpha = 1;
}, 'light');
const clock = (t, d, r, o = {}) => it(t, d, 'ground', (g, lt, C, b) => { const a = (o.a ?? 0.8) * (1 - sat((lt - d * 0.6) / (d * 0.4))), rot = Math.min(lt, o.run ?? 0.2) * 9; g.ring({ x: b.x, y: b.y, r, w: 1, col: P.lilac, alpha: a, kind: 'dash', n: 12, frac: 0.22, rot }); }, 'waves');
const rainAt = (t, d, n) => it(t, d, 'split', (g, lt, C, b) => { const c = g.c, a = 1 - sat((lt - d * 0.5) / (d * 0.5)); for (let i = 0; i < n; i++) { const x = b.x + (h01(b.seed + i) - 0.5) * 9, y = b.y + (h01(b.seed + i * 3) - 0.5) * 5, z = 12 - sat(lt / (0.25 + h01(b.seed + i * 5) * 0.2)) * 12; if ((y > b.y) !== (g.pass === 'front')) continue; c.globalAlpha = a * 0.8; c.fillStyle = P.rain; const X = Math.round(g.X(x)), y0 = Math.round(g.Y(y, z + 2.2)), y1 = Math.round(g.Y(y, z)); c.fillRect(X, y0, 1, Math.max(1, y1 - y0)); } c.globalAlpha = 1; }, 'mist');
function kit(P2) {
  return {
    stage: { dark: 0.42, pool: 46, rim: 0.65, rimCol: P.rain, floor: 0.16, floorCol: P.violet },
    trail: { col: P.lilac, tint: 0.7, life: 0.22, alpha: 0.4 },
    // what rides with him: a slow stopped-clock ring at his feet and a page now and then drifting off him
    fx: [
      { t: 0, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { if (C.env > 0.03) g.ring({ x: C.hx, y: C.hy, r: 1.5, w: 1, col: P.lilac, alpha: 0.6 * C.env, kind: 'dash', n: 12, frac: 0.22, rot: Math.floor(lt * 2) * (TAU / 12) }); } },
      { t: 0, pass: 'front', tag: 'props', fn: (g, lt, C) => { if (C.env > 0.03) for (let j = 0; j < 2; j++) { const per = 1.1, k = Math.floor(lt / per + j * 0.5), age = (lt / per + j * 0.5 - k) * per; page(g, C.hx, C.hy, 3.2, age, C.seed + 300 + k * 7 + j, { sp0: 0.6, sp1: 1.6, up0: 1, up1: 2, fall: 2.2, life: 1.05, alpha: C.env }); } } },
    ],
    start: () => [pages(0, 1.3, 6, { sp0: 1, sp1: 4, up0: 3, up1: 6, life: 1.2 }), rainAt(0, 0.5, 8), clock(0, 0.8, 2.2)],
    step: () => [pages(0, 1.0, 2, { sp0: 0.5, sp1: 2, up0: 2, up1: 4, life: 0.9, sd: 9 })],
    hit: () => [seam(0, 0.5, 3.2), pages(0, 1.1, 3, { sp0: 1, sp1: 3, up0: 3, up1: 5, life: 1, sd: 5 })],
    // the finish: the picture torn sideways - a seam across the floor, a broken line in the air, the clock stopped,
    // scratch rain and a snow of loose pages (no ring burst, no shards, no glint)
    finish: () => [
      seam(0, 1.1, 10), airTear(0, 0.36, 6.5), clock(0.02, 1.4, 2.6, { a: 0.95, run: 0.18 }), clock(0.06, 1.2, 1.7, { a: 0.6, run: 0.12 }),
      rainAt(0, 0.7, 14), pages(0.02, 1.8, 16, { sp0: 2, sp1: 7, up0: 3, up1: 8, fall: 1.8, life: 1.7, col: P.page, sd: 1 }),
      it(0, 1.4, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 1.8, col: P.mag, alpha: 0.28 * (1 - sat((lt - 0.7) / 0.7)), dither: true }), 'waves'),
    ],
    dash: () => [it(0, 0.32, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.lilac, w: 1, ticks: 1, alpha: 1 - sat(lt / 0.32), glow: P.violet }), 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'chrollo live sfx'); }
  registerUlt('chrollo', kit, { impactFrames: false });
  return script;
}
export default script;
