// anim/hd/stage.js - the cutscene stage (Agent 12, docs/anime/anim.md s.12). The source game's super cutscenes are
// in-engine: a camera close on the player (front, back, low, Dutch), the player actually moving (crossovers, a stomp,
// a turn to camera, a grin), props tumbling through (cards, dice, bills, coins), colour floods, star glints. This is
// that, in the game's pixel look: everything is drawn into the game-sized pixel buffer (render.js) in STAGE UNITS
// (a player is ~100 units tall, feet at y = 0) under a moving camera, and scaled up nearest-neighbour.
//
//   withCam(g, W, H, cam, fn, par)   cam = { x, y, z (zoom: 1 = a full body ~100 px), r (roll, rad) }; par = parallax
//   arena(g, W, H, cam, o)           the side-view arena: stands + crowd, LED ribbons, the wooden floor, the painted key
//   fig(g, look, P, o)               the player, posed: P from pose(name) / mix(a, b, u) / dribble(t, ...)
//   card / die / bill / coin / ball / star4 / flame / chain / hex / bolt   props and energy, pixel-sized
//   pixTitle / pixSub                titles (the display face, alpha-thresholded so it stays crisp) and spoken lines
//   cut(R, list)                     the active cut of a shot list [[t0, fn(lt, len, i)], ...]
//   post(R, o)                       a whole-frame grade: mono, tint, invert (one buffer copy)
import { clamp, lerp, ease, rgba, mixHex, darker, lighter, hexOr, lum, makeCanvas, cached } from './core.js';
import { prng } from '../../fx/prng.js';
import { pixelText, PAL } from '../../../render/pixelfont.js';
import { DISPLAY } from './type.js';

const TAU = Math.PI * 2;
export const OUT = '#120a14';

// ---------------------------------------------------------------- the camera
export function withCam(g, W, H, c, fn, par = 1) {
  const z = 1 + ((c.z ?? 1) - 1) * par;
  g.save();
  g.translate(W / 2 + (c.sx || 0), H / 2 + (c.sy || 0));
  if (c.r) g.rotate(c.r * Math.min(1, par + 0.3));
  g.scale(z, z);
  g.translate(-(c.x ?? 0) * par, -(c.y ?? -50) * par - (1 - par) * 40);
  try { fn(g, z); } finally { g.restore(); }
}
// a camera that moves between two framings over a cut (eased), with an optional handheld drift
export function camMove(a, b, u, e = ease.inOutCubic, t = 0, drift = 0) {
  const k = e(u);
  return { x: lerp(a.x ?? 0, b.x ?? 0, k) + Math.sin(t * 1.7) * drift, y: lerp(a.y ?? -50, b.y ?? -50, k) + Math.cos(t * 1.3) * drift * 0.6,
    z: lerp(a.z ?? 1, b.z ?? 1, k), r: lerp(a.r ?? 0, b.r ?? 0, k), sx: 0, sy: 0 };
}
export function shake(c, t, amp, rm) { if (!amp || rm) return c; c.sx = (Math.sin(t * 91) + Math.sin(t * 57) * 0.5) * amp; c.sy = (Math.cos(t * 83) + Math.sin(t * 41) * 0.5) * amp; return c; }

// ---------------------------------------------------------------- the arena (side view)
const CROWD = ['#3a3f5c', '#5a4a6a', '#2c4a6a', '#6a5040', '#4a5a4a', '#7a6a8a', '#3a2a3a', '#8a6a5a'];
// the two arena layers are drawn once into cached images (stage units = image pixels) and placed under the camera
// each frame: two drawImage calls instead of ~1500 shapes
const FAR = { x: -400, y: -230, w: 800, h: 200 }, FLOOR = { x: -900, y: -26, w: 1800, h: 330 };
function farLayer(led, mono) {
  return cached(`stage.far|${led}|${mono}`, FAR.w, FAR.h, (g) => {
    g.translate(-FAR.x, -FAR.y);
    const R = prng(7177);
    for (let row = 0; row < 9; row++) {
      const y = -70 - row * 16;
      for (let i = -44; i < 44; i++) {
        const x = i * 9 + (row % 2) * 4.5 + R() * 3;
        const c = CROWD[(R() * CROWD.length) | 0];
        g.fillStyle = mono ? mixHex(c, '#808080', 0.7) : darker(c, 0.25 + row * 0.04);
        g.fillRect(x, y - 5 - R() * 2, 6, 9); g.fillStyle = mono ? '#9a9a9a' : mixHex(c, '#d8b090', 0.5); g.fillRect(x + 1, y - 10 - R() * 2, 4, 4);
      }
    }
    for (const [y, h] of [[-64, 4], [-150, 3]]) {
      g.fillStyle = mono ? '#cfcfcf' : led; g.fillRect(-400, y, 800, h);
      g.fillStyle = rgba(mono ? '#ffffff' : lighter(led, 0.6), 0.9); g.fillRect(-400, y + 1, 800, 1);
      g.fillStyle = rgba(mono ? '#ffffff' : led, 0.18); g.fillRect(-400, y - 6, 800, h + 12);
    }
  });
}
function floorLayer(wood, paint, keyX) {
  return cached(`stage.floor|${wood}|${paint}|${keyX}`, FLOOR.w, FLOOR.h, (g) => {
    g.translate(-FLOOR.x, -FLOOR.y);
    g.fillStyle = darker(wood, 0.1); g.fillRect(-900, -26, 1800, 600);
    g.fillStyle = wood; g.fillRect(-900, -20, 1800, 600);
    g.fillStyle = rgba('#000000', 0.12);
    for (let i = 0; i < 14; i++) { const y = -20 + Math.pow(i, 1.7) * 2.2; g.fillRect(-900, y, 1800, 1); }
    g.fillStyle = rgba('#000000', 0.08);
    for (let i = -30; i < 30; i++) { g.beginPath(); g.moveTo(i * 6, -20); g.lineTo(i * 60, 300); g.lineTo(i * 60 + 3, 300); g.lineTo(i * 6 + 0.4, -20); g.fill(); }
    g.fillStyle = paint; g.beginPath(); g.ellipse(keyX, 30, 190, 46, 0, 0, TAU); g.fill();
    g.fillStyle = rgba('#ffffff', 0.85); g.fillRect(-900, -8, 1800, 2);
    g.strokeStyle = rgba('#ffffff', 0.85); g.lineWidth = 2; g.beginPath(); g.ellipse(keyX, 30, 190, 46, 0, Math.PI, TAU); g.stroke();
  });
}
// build the arena layers ahead of time (idle time after load), so a cutscene's first frame does not pay for them
export function warmArena(leds = []) {
  for (const l of leds) farLayer(l, false);
  farLayer('#3a8cff', true); floorLayer('#c08850', '#2a4aa8', -60);
}
export function arena(g, W, H, cam, o = {}) {
  const led = o.led || '#3a8cff', mono = !!o.mono, dark = o.dark ?? 0;
  g.fillStyle = mono ? '#1c1c1c' : '#0b1026'; g.fillRect(0, 0, W, H);
  const far = farLayer(led, mono);
  if (far) withCam(g, W, H, cam, () => { g.imageSmoothingEnabled = false; g.drawImage(far, FAR.x, FAR.y); }, 0.3);
  const wood = mono ? '#8a8a8a' : o.floor || '#c08850', paint = mono ? '#4a4a4a' : o.paint || '#2a4aa8';
  const fl = floorLayer(wood, paint, o.keyX ?? -60);
  withCam(g, W, H, cam, () => {
    if (fl) { g.imageSmoothingEnabled = false; g.drawImage(fl, FLOOR.x, FLOOR.y); }
    g.fillStyle = rgba('#ffffff', mono ? 0.05 : 0.1); g.beginPath(); g.ellipse(cam.x ?? 0, 4, 120, 10, 0, 0, TAU); g.fill();
  }, 1);
  if (dark) { g.fillStyle = rgba('#000000', dark); g.fillRect(0, 0, W, H); }
}
// a flat background: the void, a flood, a radial burst of a colour
export function field(g, W, H, col, col2 = null) {
  if (!col2) { g.fillStyle = col; g.fillRect(0, 0, W, H); return; }
  // (A13, pixel only: hard concentric bands from the outer colour to the inner one, no gradient)
  const n = 5, Rr = Math.hypot(W, H) / 2;
  g.fillStyle = col2; g.fillRect(0, 0, W, H);
  for (let i = 1; i < n; i++) { g.fillStyle = mixHex(col2, col, i / (n - 1)); g.beginPath(); g.ellipse(Math.round(W / 2), Math.round(H / 2), Math.round(Rr * (1 - i / n) * 1.2), Math.round(Rr * (1 - i / n) * 0.85), 0, 0, TAU); g.fill(); }
}

// ---------------------------------------------------------------- the player
// a pose: angles in radians (limbs hang at 0; + swings forward, toward the facing side). view: front | back | side
const BASE = { lean: 0, crouch: 0, tilt: 0, turn: 0, armL: [0.15, 0.2], armR: [0.15, 0.2], legL: [0.06, 0], legR: [0.06, 0], view: 'front', mouth: 'set', eyes: 'normal' };
export const POSES = {
  idle: {},
  hold: { armR: [0.5, 1.5], armL: [0.3, 0.5] },
  ready: { crouch: 6, lean: 0.12, armR: [0.4, 1.2], armL: [0.6, 1.1], legL: [0.25, -0.35], legR: [0.2, -0.3] },
  dribL: { crouch: 9, lean: 0.18, armL: [0.25, 0.5], armR: [0.7, 1.2], legL: [0.35, -0.5], legR: [0.3, -0.35] },
  dribR: { crouch: 9, lean: 0.18, armR: [0.25, 0.5], armL: [0.7, 1.2], legL: [0.3, -0.35], legR: [0.35, -0.5] },
  stomp: { crouch: 12, lean: 0.25, armL: [-0.6, 0.4], armR: [1.3, 0.6], legL: [0.9, -1.2], legR: [0.4, -0.2] },
  plant: { crouch: 14, lean: 0.3, armL: [-0.9, 0.3], armR: [1.0, 0.4], legL: [0.5, -0.4], legR: [0.5, -0.5] },
  point: { armR: [2.5, 0.1], armL: [0.2, 0.3] },
  armsWide: { armL: [2.05, 0.3], armR: [1.9, 0.2], tilt: -0.08 },
  loom: { lean: -0.06, armL: [0.35, 0.3], armR: [0.35, 0.3], legL: [0.22, 0], legR: [0.22, 0] },
  guard: { crouch: 10, lean: 0.1, armL: [1.7, 0.4], armR: [1.7, 0.4], legL: [0.45, -0.4], legR: [0.45, -0.4] },
  shoot: { armR: [2.9, 0.4], armL: [2.5, 1.0], legL: [0.05, 0], legR: [0.05, 0] },
  smirk: { tilt: 0.08, armR: [0.5, 1.5], armL: [0.1, 0.2], mouth: 'grin' },
  kneel: { crouch: 30, lean: 0.2, armL: [0.3, 0.2], armR: [0.3, 0.2], legL: [1.5, -1.6], legR: [0.1, -1.6], tilt: 0.3 },
  dunk: { armR: [3.0, 0.1], armL: [1.0, 0.6], legL: [0.6, -1.2], legR: [0.2, -0.6] },
  fall: { lean: -0.9, crouch: 14, armL: [-1.8, 0.5], armR: [-1.2, 0.8], legL: [1.2, -0.3], legR: [0.7, -0.6] },
};
export function pose(name, extra) { return { ...BASE, ...(POSES[name] || {}), ...(extra || {}) }; }
const lerpA = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
export function mix(a, b, u) {
  const o = { ...(u < 0.5 ? a : b) };
  for (const k of ['lean', 'crouch', 'tilt', 'turn']) o[k] = lerp(a[k] ?? 0, b[k] ?? 0, u);
  for (const k of ['armL', 'armR', 'legL', 'legR']) o[k] = lerpA(a[k], b[k], u);
  return o;
}
// a pose track: keys [[t, poseObj], ...] -> the pose at t (eased between keys)
export function track(keys, t, e = ease.inOutCubic) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    if (t < t1) return mix(a, b, e((t - t0) / (t1 - t0)));
  }
  return keys[keys.length - 1][1];
}
// a live dribble: the arm pumps, the ball bounces hand -> floor -> hand; cross: alternate hands each bounce
export function dribble(t, { rate = 3.2, cross = false, low = 0 } = {}) {
  const ph = t * rate, n = Math.floor(ph), f = ph - n;
  const right = cross ? n % 2 === 0 : true;
  const P = mix(pose(right ? 'dribR' : 'dribL'), pose(right ? 'dribL' : 'dribR'), cross ? ease.inOutCubic(clamp((f - 0.55) / 0.45, 0, 1)) * 0.6 : 0);
  P.crouch += low;
  const push = Math.sin(f * Math.PI);                       // 0 at the hand, 1 at the floor
  const hx = right ? 21 : -21, nx = cross ? (right ? -21 : 21) : hx;
  P.ball = { x: lerp(hx, nx, f), y: lerp(-40 + P.crouch * 0.6, -6, push), spin: t * 9 };
  const arm = right ? 'armR' : 'armL';
  P[arm] = [0.35 + push * 0.35, 0.4 + (1 - push) * 0.4];
  return P;
}

// geometry of a posed body (stage units, facing +x for side; front view: +x is the player's left)
function joints(P) {
  const cr = P.crouch || 0, hip = [0, -46 + cr], L = P.lean || 0;
  const sh = [hip[0] + Math.sin(L) * 34, hip[1] - Math.cos(L) * 34];
  const head = [sh[0] + Math.sin(L + (P.tilt || 0)) * 13, sh[1] - Math.cos(L + (P.tilt || 0)) * 13];
  return { hip, sh, head };
}
function limb(g, a, len1, len2, ang1, ang2, w1, w2, col1, col2, ink) {
  const b = [a[0] + Math.sin(ang1) * len1, a[1] + Math.cos(ang1) * len1];
  const c = [b[0] + Math.sin(ang1 + ang2) * len2, b[1] + Math.cos(ang1 + ang2) * len2];
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = ink; g.lineWidth = w1 + 2.4; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  g.lineWidth = w2 + 2.4; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.stroke();
  g.strokeStyle = col1; g.lineWidth = w1; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  g.strokeStyle = col2; g.lineWidth = w2; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.stroke();
  return { b, c };
}
export function palOf(look = {}) {
  const jersey = hexOr(look.jersey, '#3a5ad8'), skin = hexOr(look.skin, '#c98a62');
  return { jersey, jerseyS: mixHex(jersey, '#10081c', 0.4), trim: hexOr(look.trim, '#ffffff'), shorts: hexOr(look.shorts, darker(jersey, 0.35)),
    skin, skinS: mixHex(skin, '#3a1830', 0.35), hair: hexOr(look.hair, '#1a1418'), hairL: mixHex(hexOr(look.hair, '#1a1418'), '#ffffff', 0.35),
    eyes: hexOr(look.eyes, '#3a2a1a'), socks: hexOr(look.socks, '#f2f0f6'), shoes: hexOr(look.shoes, '#1a1824'), accent: hexOr(look.shoeAccent, jersey),
    style: look.hairStyle || 'short', hat: hexOr(look.hat, jersey), num: look.number ?? '' };
}
// fig(g, look, P, o): o = { x, y (feet), s (scale), face (+1 right / -1 left), sil (silhouette colour), rim (colour), rimA,
//   glow (eye glow colour), eyeMode ('normal'|'glow'|'slit'|'void'|'star'), ink, aura }
export function fig(g, look, P, o = {}) {
  const C = palOf(look), ink = o.sil ? o.sil : o.ink || OUT, sil = o.sil || null;
  const col = (c) => (sil ? sil : c);
  const { hip, sh, head } = joints(P);
  const back = P.view === 'back';
  g.save(); g.translate(o.x ?? 0, o.y ?? 0); g.scale((o.s ?? 1) * (o.face ?? 1), o.s ?? 1);
  // limbs: side +1 is the screen-right limb. ang 0 hangs straight down; + swings outward; the second angle bends
  // the lower segment (arms inward toward the body, legs back under the hip)
  const legW = [11, 9], armW = [8, 7];
  const hipL = [hip[0] - 6, hip[1]], hipR = [hip[0] + 6, hip[1]];
  const legDraw = (h, lg, side) => {
    const r = limb(g, h, 23, 23, side * lg[0], side * lg[1], legW[0], legW[1], col(C.skin), col(C.skin), ink);
    g.lineCap = 'butt';
    g.strokeStyle = ink; g.lineWidth = legW[0] + 4.4; g.beginPath(); g.moveTo(h[0], h[1] - 2); g.lineTo(lerp(h[0], r.b[0], 0.62), lerp(h[1], r.b[1], 0.62)); g.stroke();
    g.strokeStyle = col(C.shorts); g.lineWidth = legW[0] + 2; g.beginPath(); g.moveTo(h[0], h[1] - 2); g.lineTo(lerp(h[0], r.b[0], 0.6), lerp(h[1], r.b[1], 0.6)); g.stroke();
    g.strokeStyle = col(C.socks); g.lineWidth = legW[1] - 1; g.beginPath(); g.moveTo(lerp(r.b[0], r.c[0], 0.62), lerp(r.b[1], r.c[1], 0.62)); g.lineTo(r.c[0], r.c[1]); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.ellipse(r.c[0] + side * 2, r.c[1] + 2, 8, 4.4, 0, 0, TAU); g.fill();
    g.fillStyle = col(C.shoes); g.beginPath(); g.ellipse(r.c[0] + side * 2, r.c[1] + 1.4, 6.6, 3.2, 0, 0, TAU); g.fill();
    if (!sil) { g.fillStyle = C.accent; g.fillRect(r.c[0] - 3 + side * 2, r.c[1], 6, 1.4); }
  };
  const armDraw = (s0, ar, side) => {
    const r = limb(g, s0, 16, 15, side * ar[0], -side * ar[1], armW[0], armW[1], col(C.skin), col(C.skin), ink);
    // the jersey's armhole over the shoulder
    g.fillStyle = ink; g.beginPath(); g.arc(r.c[0], r.c[1], 4.6, 0, TAU); g.fill();
    g.fillStyle = col(C.skin); g.beginPath(); g.arc(r.c[0], r.c[1], 3.4, 0, TAU); g.fill();
    if (!sil) { g.fillStyle = C.skinS; g.beginPath(); g.arc(r.c[0] + side * 1.2, r.c[1] + 1, 2, 0, TAU); g.fill(); }
    return r.c;
  };
  legDraw(hipL, P.legL, -1);
  legDraw(hipR, P.legR, 1);
  // torso: the jersey (a tapered block), the trim, the number
  const L = P.lean || 0;
  g.save(); g.translate(hip[0], hip[1]); g.rotate(L);
  const tor = (gg) => { gg.beginPath(); gg.moveTo(-12, 2); gg.lineTo(-15, -26); gg.lineTo(-16, -34); gg.lineTo(16, -34); gg.lineTo(15, -26); gg.lineTo(12, 2); gg.closePath(); };
  g.fillStyle = ink; g.save(); g.scale(1.1, 1.06); tor(g); g.fill(); g.restore();
  g.fillStyle = col(C.jersey); tor(g); g.fill();
  if (!sil) {
    g.fillStyle = C.jerseyS; g.fillRect(6, -33, 9, 35);
    g.fillStyle = C.trim; g.fillRect(-16, -34, 4, 2); g.fillRect(12, -34, 4, 2);
    if (!back) { g.beginPath(); g.moveTo(-6, -34); g.lineTo(0, -27); g.lineTo(6, -34); g.lineTo(4, -34); g.lineTo(0, -29.5); g.lineTo(-4, -34); g.fill(); }
    // the shorts' waistband
    g.fillStyle = C.shorts; g.fillRect(-12.5, -2, 25, 5); g.fillStyle = C.trim; g.fillRect(-12.5, -2, 25, 1);
    if (C.num !== '' && C.num != null) numberOn(g, String(C.num), back ? 0 : 0, back ? -17 : -15, back ? 1.6 : 1, C.trim, ink);
  } else { g.fillStyle = sil; g.fillRect(-12.5, -2, 25, 5); }
  g.restore();
  // the arms (beside the torso), the head, the ball
  const shL = [sh[0] - 14, sh[1] + 3], shR = [sh[0] + 14, sh[1] + 3];
  const hL = armDraw(shL, P.armL, -1), hR = armDraw(shR, P.armR, 1);
  drawHead(g, C, head, P, o, ink, sil, back);
  const hands = { L: hL, R: hR };
  if (P.ball && o.ball !== false) ball(g, P.ball.x, P.ball.y, 6.4, P.ball.spin || 0, sil);
  else if (P.holdBall && o.ball !== false) { const h = P.holdBall === 'L' ? hL : hR; ball(g, h[0] + (P.holdBall === 'L' ? -2 : 2), h[1] - 4, 6.4, 0, sil); }
  g.restore();
  return hands;
}
function numberOn(g, s, x, y, k, col, ink) {
  try {
    const img = pixelText(s, [col, col], { bold: true });
    g.save(); g.imageSmoothingEnabled = false; g.translate(x - (img.width * k) / 2, y - (img.height * k) / 2);
    g.scale(k, k); g.drawImage(img, 0, 0); g.restore();
  } catch { g.fillStyle = col; g.fillRect(x - 3, y - 4, 6, 8); }
  void ink;
}
function drawHead(g, C, h, P, o, ink, sil, back) {
  const col = (c) => (sil ? sil : c);
  g.save(); g.translate(h[0], h[1]); g.rotate((P.lean || 0) + (P.tilt || 0));
  const hw = 11, hh = 13;
  // back hair mass (long styles, afro, bun) behind the head, the neck
  hairBack(g, C, ink, sil, back);
  g.fillStyle = ink; g.fillRect(-4.5, 6, 9, 9); g.fillStyle = col(C.skinS); g.fillRect(-3.4, 6, 6.8, 9);
  // the head block
  const headP = (gg) => { gg.beginPath(); gg.moveTo(-hw, -hh + 4); gg.quadraticCurveTo(-hw, -hh, -hw + 4, -hh); gg.lineTo(hw - 4, -hh); gg.quadraticCurveTo(hw, -hh, hw, -hh + 4); gg.lineTo(hw, 4); gg.quadraticCurveTo(hw - 1, 11, 0, 12); gg.quadraticCurveTo(-hw + 1, 11, -hw, 4); gg.closePath(); };
  g.fillStyle = ink; g.save(); g.scale(1.12, 1.1); headP(g); g.fill(); g.restore();
  g.fillStyle = col(C.skin); headP(g); g.fill();
  if (!sil && !back) { g.fillStyle = C.skinS; g.save(); headP(g); g.clip(); g.fillRect(4, -14, 10, 28); g.restore(); }
  if (!back) face(g, C, P, o, ink, sil);
  hairFront(g, C, ink, sil, back);
  g.restore();
}
const SPIKES = { spiky: [[-12, -8, -18, -20], [-9, -12, -12, -26], [-4, -13, -2, -28], [2, -13, 8, -27], [7, -12, 16, -22], [11, -8, 19, -12]],
  short: [[-12, -9, -14, -16], [-7, -12, -6, -19], [0, -13, 3, -19], [6, -12, 11, -17], [11, -9, 15, -11]] };
function hairBack(g, C, ink, sil, back) {
  const hc = sil || C.hair, st = C.style;
  g.fillStyle = ink;
  if (st === 'afro') { g.beginPath(); g.arc(0, -8, 19, 0, TAU); g.fill(); g.fillStyle = hc; g.beginPath(); g.arc(0, -8, 17.6, 0, TAU); g.fill(); }
  if (st === 'long' || st === 'ponytail') {
    // side curtains behind the head and shoulders (a ponytail: one tail on the far side)
    const len = st === 'long' ? 26 : 22;
    for (const sx of st === 'long' ? [-1, 1] : [1]) {
      g.fillStyle = ink; g.beginPath(); g.moveTo(sx * 6, -10); g.lineTo(sx * 15.4, -4); g.lineTo(sx * (st === 'long' ? 15.4 : 18), len + 1); g.lineTo(sx * 7, len - 4); g.fill();
      g.fillStyle = hc; g.beginPath(); g.moveTo(sx * 7, -9); g.lineTo(sx * 14.2, -4); g.lineTo(sx * (st === 'long' ? 14.2 : 16.8), len); g.lineTo(sx * 8, len - 5); g.fill();
    }
  }
  if (st === 'bun') { g.fillStyle = ink; g.beginPath(); g.arc(0, -17, 7.4, 0, TAU); g.fill(); g.fillStyle = hc; g.beginPath(); g.arc(0, -17, 6, 0, TAU); g.fill(); }
}
function hairFront(g, C, ink, sil, back) {
  const hc = sil || C.hair, hl = sil || C.hairL, st = C.style;
  const cap = (gg) => { gg.beginPath(); gg.moveTo(-12.4, back ? 8 : -2); gg.quadraticCurveTo(-13, -16, 0, -15.6); gg.quadraticCurveTo(13, -16, 12.4, back ? 8 : -2); gg.lineTo(8, back ? 9 : -6); gg.lineTo(0, back ? 10 : -9); gg.lineTo(-8, back ? 9 : -6); gg.closePath(); };
  if (st === 'cap') {
    g.fillStyle = ink; g.beginPath(); g.ellipse(0, -8, 14, 10, 0, Math.PI, TAU); g.fill(); g.fillRect(back ? -14 : -18, -9, back ? 28 : 34, 4);
    g.fillStyle = sil || C.hat; g.beginPath(); g.ellipse(0, -8, 12.6, 8.8, 0, Math.PI, TAU); g.fill();
    g.fillStyle = sil || darker(C.hat, 0.25); g.fillRect(back ? -13 : -17, -8, back ? 26 : 32, 2.4);
    return;
  }
  if (st === 'afro') { g.fillStyle = hc; g.beginPath(); g.ellipse(0, -10, 15, 8, 0, Math.PI, TAU); g.fill(); return; }
  g.fillStyle = ink; g.save(); g.translate(0, -0.8); g.scale(1.08, 1.1); cap(g); g.fill(); g.restore();
  g.fillStyle = hc; cap(g); g.fill();
  if (st === 'buzz') { g.fillStyle = rgba(hl, 0.35); g.fillRect(-6, -14, 10, 2); return; }
  // spikes / tufts
  for (const [x0, y0, x1, y1] of SPIKES[st === 'spiky' ? 'spiky' : 'short'] || []) {
    g.fillStyle = ink; g.beginPath(); g.moveTo(x0 - 4.4, y0 + 3); g.lineTo(x1, y1 - 1.4); g.lineTo(x0 + 4.4, y0 + 3); g.fill();
    g.fillStyle = hc; g.beginPath(); g.moveTo(x0 - 3.2, y0 + 3); g.lineTo(x1, y1); g.lineTo(x0 + 3.2, y0 + 3); g.fill();
  }
  if (!back) {
    // the fringe: three swept clumps over the forehead
    for (const [x, l] of [[-8, 9], [-1, 11], [6, 8]]) {
      g.fillStyle = ink; g.beginPath(); g.moveTo(x - 4.6, -8); g.lineTo(x - 3, -8 + l + 1); g.lineTo(x + 4.6, -8); g.fill();
      g.fillStyle = hc; g.beginPath(); g.moveTo(x - 3.6, -8.6); g.lineTo(x - 3, -8 + l); g.lineTo(x + 3.6, -8.6); g.fill();
    }
    g.fillStyle = rgba(hl, 0.8); g.fillRect(-6, -13, 8, 1.4);
  } else { g.fillStyle = rgba(hl, 0.5); g.fillRect(-5, -12, 8, 1.4); }
}
function face(g, C, P, o, ink, sil) {
  const mode = o.eyeMode || P.eyes || 'normal', gc = o.glow || null;
  if (sil) {
    // the silhouette grin: white slit eyes and a crescent smile (the gambler beat), or nothing
    if (mode === 'slit' || mode === 'grin') {
      g.fillStyle = o.slitCol || '#ffffff';
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 2, -1); g.lineTo(s * 9, -4); g.lineTo(s * 8, 0); g.closePath(); g.fill(); }
      if (mode === 'grin') { g.beginPath(); g.moveTo(-6, 5); g.quadraticCurveTo(0, 11, 6, 5); g.quadraticCurveTo(0, 8, -6, 5); g.fill(); }
    }
    if (gc && mode === 'glow') for (const s of [-1, 1]) { g.fillStyle = gc; g.fillRect(s * 5 - 2, -2, 4, 3); }
    return;
  }
  // brows, eyes (anime: tall, a highlight), a small nose shadow, the mouth
  g.fillStyle = darker(C.hair, 0.2); g.fillRect(-9, -6, 6, 1.6); g.fillRect(3, -6, 6, 1.6);
  for (const s of [-1, 1]) {
    const ex = s * 5.5;
    if (mode === 'void') { g.fillStyle = OUT; g.fillRect(ex - 2.5, -3.5, 5, 5); continue; }
    g.fillStyle = OUT; g.fillRect(ex - 3, -4, 6, 6);
    g.fillStyle = '#ffffff'; g.fillRect(ex - 2, -3, 4, 4);
    g.fillStyle = gc && mode !== 'normal' ? gc : C.eyes; g.fillRect(ex - 1.4, -3, 3, 4);
    g.fillStyle = mode === 'glow' && gc ? lighter(gc, 0.6) : OUT; g.fillRect(ex - 0.6, -2, 1.4, 2.4);
    g.fillStyle = '#ffffff'; g.fillRect(ex + 0.2, -3, 1, 1);
  }
  g.fillStyle = C.skinS; g.fillRect(-0.6, 0, 2, 3);
  const m = P.mouth || 'set';
  g.fillStyle = OUT;
  if (m === 'grin') { g.beginPath(); g.moveTo(-5, 5); g.quadraticCurveTo(0, 10, 5, 4.4); g.lineTo(4.4, 6); g.quadraticCurveTo(0, 9, -4.4, 6.4); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(-3, 6, 6, 1); }
  else if (m === 'shout') { g.fillRect(-3, 5, 6, 4); g.fillStyle = '#c03050'; g.fillRect(-2, 7, 4, 1.4); }
  else g.fillRect(-3, 6, 6, 1.2);
}

// ---------------------------------------------------------------- props (stage or screen units; s = size)
export function ball(g, x, y, r, spin = 0, sil = null) {
  g.fillStyle = OUT; g.beginPath(); g.arc(x, y, r + 1.2, 0, TAU); g.fill();
  g.fillStyle = sil || '#ee7a22'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (sil) return;
  g.fillStyle = '#c85a14'; g.beginPath(); g.arc(x + r * 0.25, y + r * 0.25, r * 0.78, 0, TAU); g.fill();
  g.fillStyle = '#ee7a22'; g.beginPath(); g.arc(x - r * 0.12, y - r * 0.12, r * 0.74, 0, TAU); g.fill();
  g.strokeStyle = OUT; g.lineWidth = Math.max(0.8, r * 0.14);
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  const c = Math.cos(spin) * r * 0.6;
  g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
  g.beginPath(); g.ellipse(x + c * 0.2, y, Math.abs(c) + 0.5, r, 0, 0, TAU); g.stroke();
  g.restore();
  g.fillStyle = 'rgba(255,240,210,0.8)'; g.fillRect(x - r * 0.55, y - r * 0.6, r * 0.35, r * 0.25);
}
export function card(g, x, y, s, rot, flip = 1, kind = 'A') {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(Math.max(0.06, Math.abs(flip)), 1);
  const w = s, h = s * 1.4;
  g.fillStyle = OUT; g.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
  const back = flip < 0;
  g.fillStyle = back ? '#7a2ad0' : '#f8f4ec'; g.fillRect(-w / 2, -h / 2, w, h);
  if (back) { g.fillStyle = '#b070ff'; g.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4); g.fillStyle = '#7a2ad0'; g.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6); }
  else if (kind === 'joker') {
    // a jester: a two-point hat (violet, green), a white face, a grin
    g.fillStyle = '#7a2ad0'; g.beginPath(); g.moveTo(-w * 0.32, -h * 0.02); g.lineTo(-w * 0.36, -h * 0.34); g.lineTo(0, -h * 0.12); g.closePath(); g.fill();
    g.fillStyle = '#20c070'; g.beginPath(); g.moveTo(w * 0.32, -h * 0.02); g.lineTo(w * 0.36, -h * 0.34); g.lineTo(0, -h * 0.12); g.closePath(); g.fill();
    g.fillStyle = '#ffd040'; g.fillRect(-w * 0.4, -h * 0.37, w * 0.1, w * 0.1); g.fillRect(w * 0.31, -h * 0.37, w * 0.1, w * 0.1);
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, h * 0.06, w * 0.24, h * 0.17, 0, 0, TAU); g.fill(); g.strokeStyle = OUT; g.lineWidth = Math.max(0.6, w * 0.03); g.stroke();
    g.fillStyle = OUT; g.fillRect(-w * 0.12, 0, w * 0.07, h * 0.04); g.fillRect(w * 0.05, 0, w * 0.07, h * 0.04);
    g.fillStyle = '#d01818'; g.beginPath(); g.moveTo(-w * 0.13, h * 0.1); g.quadraticCurveTo(0, h * 0.2, w * 0.13, h * 0.1); g.quadraticCurveTo(0, h * 0.14, -w * 0.13, h * 0.1); g.fill();
    g.fillStyle = '#7a2ad0'; g.font = `900 ${Math.max(4, Math.round(w * 0.16))}px sans-serif`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('J', -w / 2 + 2, -h / 2 + 1);
  }
  else { g.fillStyle = kind === 'B' ? OUT : '#d01818'; g.beginPath(); g.moveTo(0, -s * 0.28); g.lineTo(s * 0.22, 0); g.lineTo(0, s * 0.28); g.lineTo(-s * 0.22, 0); g.fill(); g.fillRect(-w / 2 + 1.5, -h / 2 + 1.5, 2, 3); }
  g.restore();
}
export function die(g, x, y, s, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = OUT; g.fillRect(-s / 2 - 1, -s / 2 - 1, s + 2, s + 2);
  g.fillStyle = '#f4f0f6'; g.fillRect(-s / 2, -s / 2, s, s);
  g.fillStyle = '#c8c0d8'; g.fillRect(-s / 2, s / 4, s, s / 4);
  g.fillStyle = OUT; const p = s * 0.16;
  for (const [a, b] of [[-1, -1], [1, 1], [0, 0], [1, -1], [-1, 1]]) g.fillRect(a * s * 0.26 - p / 2, b * s * 0.22 - p / 2 - s * 0.05, p, p);
  g.restore();
}
export function bill(g, x, y, s, rot, flip = 1) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, Math.max(0.08, Math.abs(flip)));
  const w = s * 2, h = s;
  g.fillStyle = '#4a4030'; g.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
  g.fillStyle = '#d8c690'; g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = '#b8a06a'; g.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4); g.fillStyle = '#e8dcae'; g.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
  g.fillStyle = '#8a7448'; g.beginPath(); g.arc(-w * 0.18, 0, h * 0.26, 0, TAU); g.fill(); g.fillRect(w * 0.12, -h * 0.12, w * 0.22, h * 0.24);
  g.restore();
}
export function coin(g, x, y, r, flip = 1) {
  const k = Math.max(0.08, Math.abs(flip));
  g.fillStyle = '#5a3a08'; g.beginPath(); g.ellipse(x, y, r * k + 1, r + 1, 0, 0, TAU); g.fill();
  g.fillStyle = '#b8860b'; g.beginPath(); g.ellipse(x, y, r * k, r, 0, 0, TAU); g.fill();
  g.fillStyle = '#f2c230'; g.beginPath(); g.ellipse(x - r * k * 0.08, y - r * 0.06, r * k * 0.82, r * 0.82, 0, 0, TAU); g.fill();
  if (k > 0.4) star4(g, x, y, r * 0.55, '#fff2a0', 1, k);
}
export function star4(g, x, y, r, col = '#ffffff', a = 1, kx = 1) {
  g.save(); g.globalAlpha *= a; g.fillStyle = col;
  g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.18 * kx, y - r * 0.18); g.lineTo(x + r * kx, y); g.lineTo(x + r * 0.18 * kx, y + r * 0.18);
  g.lineTo(x, y + r); g.lineTo(x - r * 0.18 * kx, y + r * 0.18); g.lineTo(x - r * kx, y); g.lineTo(x - r * 0.18 * kx, y - r * 0.18); g.closePath(); g.fill();
  g.restore();
}
// a burst of 4-point glints that pop and shrink (seeded)
export function glints(g, W, H, t, seed, { n = 10, col = '#fff4c0', size = 10, x0 = 0, y0 = 0, w = W, h = H, rate = 1.6 } = {}) {
  const R = prng(seed);
  for (let i = 0; i < n; i++) {
    const x = x0 + R() * w, y = y0 + R() * h, ph = R(), life = ((t * rate + ph) % 1);
    const k = Math.sin(life * Math.PI);
    if (k > 0.05) star4(g, x, y, size * (0.4 + R() * 0.8) * k, col, Math.min(1, k * 1.6));
  }
}
// flame tongues rising from a base line (screen or stage units), flickering per frame
export function flame(g, x, y, w, h, t, col, core = '#ffffff', seed = 3, n = 9) {
  const R = prng(seed);
  const tongues = [];
  for (let i = 0; i < n; i++) tongues.push({ u: i / Math.max(1, n - 1) - 0.5 + (R() - 0.5) * 0.08, ph: R() * TAU, sp: 7 + R() * 7, hk: 0.55 + R() * 0.45, lean: (R() - 0.5) * 0.5 });
  for (let pass = 0; pass < 3; pass++) {
    g.fillStyle = pass === 0 ? darker(col, 0.3) : pass === 1 ? col : core;
    const k = pass === 0 ? 1 : pass === 1 ? 0.72 : 0.38;
    for (const f of tongues) {
      const fx = x + f.u * w * (pass === 0 ? 1 : 0.82);
      const hh = h * k * f.hk * (0.72 + 0.28 * Math.sin(t * f.sp + f.ph));
      const bw = (w / n) * (pass === 2 ? 0.42 : 0.62);
      const sway = Math.sin(t * 6 + f.ph) * bw * 0.9 + f.lean * hh * 0.3;
      g.beginPath(); g.moveTo(fx - bw, y);
      // a bulb that narrows into a curling tip (a flame, not a spike)
      g.bezierCurveTo(fx - bw * 1.7, y - hh * 0.28, fx - bw * 0.5 + sway * 0.5, y - hh * 0.72, fx + sway, y - hh);
      g.bezierCurveTo(fx + bw * 0.15 + sway * 0.7, y - hh * 0.6, fx + bw * 1.7, y - hh * 0.32, fx + bw, y);
      g.closePath(); g.fill();
    }
    // the base glow
    if (pass === 0) { g.fillRect(x - w * 0.52, y - h * 0.08, w * 1.04, h * 0.08 + 2); }
  }
  // licks: small detached flames that rise and shrink
  for (let i = 0; i < n; i++) {
    const f = tongues[i], life = (t * 1.6 + f.ph) % 1, lx = x + f.u * w + Math.sin(t * 5 + i) * 4, ly = y - h * (0.55 + life * 0.6), r = (w / n) * 0.35 * (1 - life);
    if (r < 0.6) continue;
    g.fillStyle = life < 0.5 ? col : darker(col, 0.2);
    g.beginPath(); g.moveTo(lx - r, ly); g.quadraticCurveTo(lx, ly - r * 3.2, lx + r, ly); g.quadraticCurveTo(lx, ly + r * 1.2, lx - r, ly); g.fill();
  }
}
// a jagged pixel bolt with a white core (re-rolled every 1/20 s)
export function bolt(g, x0, y0, x1, y1, t, col, { w = 2, seed = 1, jag = 0.22, branch = 2 } = {}) {
  const R = prng(seed * 977 + Math.floor(t * 20));
  const n = 8, pts = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  for (let i = 1; i < n; i++) { const u = i / n, o = (R() - 0.5) * 2 * jag * L * 0.3; pts.push([x0 + dx * u + nx * o, y0 + dy * u + ny * o]); }
  pts.push([x1, y1]);
  const stroke = (c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'miter'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
  stroke(rgba(col, 0.35), w * 3.5); stroke(col, w * 1.6); stroke('#ffffff', Math.max(0.8, w * 0.6));
  for (let b = 0; b < branch; b++) {
    const p = pts[1 + ((R() * (n - 2)) | 0)], a = Math.atan2(dy, dx) + (R() - 0.5) * 2.2, l = L * (0.12 + R() * 0.2);
    g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.cos(a) * l * 0.5 + (R() - 0.5) * 6, p[1] + Math.sin(a) * l * 0.5); g.lineTo(p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l); g.stroke();
  }
}
// a chain of links along a line (Lock)
export function chain(g, x0, y0, x1, y1, col, s = 6, phase = 0) {
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.floor(L / (s * 1.3))), a = Math.atan2(y1 - y0, x1 - x0);
  g.save(); g.translate(x0, y0); g.rotate(a);
  for (let i = 0; i < n; i++) {
    const x = i * s * 1.3 + (phase % (s * 1.3)), vert = i % 2 === 0;
    g.strokeStyle = OUT; g.lineWidth = 3.4; g.beginPath(); g.ellipse(x, 0, s * 0.75, vert ? s * 0.45 : s * 0.16, 0, 0, TAU); g.stroke();
    g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, 0, s * 0.75, vert ? s * 0.45 : s * 0.16, 0, 0, TAU); g.stroke();
  }
  g.restore();
}
export function hex(g, x, y, r, col, a = 1, fill = 0.25) {
  g.save(); g.globalAlpha *= a; g.beginPath();
  for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(an) * r, y + Math.sin(an) * r); }
  g.closePath(); g.fillStyle = rgba(col, fill); g.fill(); g.strokeStyle = col; g.lineWidth = 1.6; g.stroke();
  g.restore();
}
// radial speed lines toward a focus (screen space), re-rolled at 24 fps
export function speed(g, W, H, cx, cy, t, col = '#ffffff', { n = 40, inner = 0.35, w = 3, seed = 5, a = 0.9 } = {}) {
  const R = prng(seed * 31 + Math.floor(t * 24)), Rr = Math.hypot(W, H);
  g.fillStyle = rgba(col, a);
  for (let i = 0; i < n; i++) {
    const an = R() * TAU, r0 = Rr * (inner + R() * 0.2), ww = w * (0.4 + R());
    const c = Math.cos(an), s = Math.sin(an);
    g.beginPath(); g.moveTo(cx + c * r0, cy + s * r0); g.lineTo(cx + c * Rr - s * ww, cy + s * Rr + c * ww); g.lineTo(cx + c * Rr + s * ww, cy + s * Rr - c * ww); g.fill();
  }
}
// the ink impact frame: a flat colour, black spikes toward a point, the subject as a silhouette (fn draws it)
export function impact(g, W, H, cx, cy, t, bg, ink = OUT, seed = 9) {
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  speed(g, W, H, cx, cy, t, ink, { n: 26, inner: 0.18, w: 7, seed, a: 1 });
}

// ---------------------------------------------------------------- type
// the display face rendered at buffer scale with its alpha thresholded: crisp pixel letters, an ink outline
const TCACHE = new Map();
function titleImg(text, px, col, hi, edge) {
  const key = `${text}|${px}|${col}|${hi}|${edge}`;
  let c = TCACHE.get(key);
  if (c) return c;
  const m = makeCanvas(8, 8);
  if (!m) return null;
  let g = m.getContext('2d', { willReadFrequently: true });
  const font = `italic 900 ${px}px ${DISPLAY}`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width + px * 0.6), h = Math.ceil(px * 1.5);
  c = makeCanvas(w, h); g = c.getContext('2d', { willReadFrequently: true });
  g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center';
  // (hard bands, not a gradient: the top third light, the middle the colour, the bottom shade)
  const gr = g.createLinearGradient(0, h * 0.2, 0, h * 0.8); gr.addColorStop(0, hi); gr.addColorStop(0.3, hi); gr.addColorStop(0.3, col); gr.addColorStop(0.68, col); gr.addColorStop(0.68, darker(col, 0.25)); gr.addColorStop(1, darker(col, 0.25));
  g.lineJoin = 'round';
  g.strokeStyle = edge; g.lineWidth = Math.max(3, px * 0.3); g.strokeText(text, w / 2, h / 2);
  g.strokeStyle = OUT; g.lineWidth = Math.max(2, px * 0.16); g.strokeText(text, w / 2, h / 2);
  g.fillStyle = gr; g.fillText(text, w / 2, h / 2);
  try {
    const d = g.getImageData(0, 0, w, h), a = d.data;
    for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0;
    g.putImageData(d, 0, 0);
  } catch { /* (a stub canvas) */ }
  TCACHE.set(key, c);
  if (TCACHE.size > 80) TCACHE.delete(TCACHE.keys().next().value);
  return c;
}
// pixTitle(g, W, H, text, o): o = { t (s since the slam), size (px in the buffer), col, hi, edge, x, y (0..1), rm, shear, dur }
export function pixTitle(g, W, H, text, o = {}) {
  const t = o.t ?? 1;
  if (t < 0 || !text) return;
  const px = Math.round(o.size ?? Math.min(48, (W * 0.9) / Math.max(4, String(text).length) * 1.5));
  const img = titleImg(String(text), px, o.col || '#ffffff', o.hi || '#ffffff', o.edge || '#000000');
  if (!img) return;
  let k = 1, a = 1;
  if (!o.rm) { const u = clamp(t / 0.14, 0, 1); k = 1 + 1.6 * (1 - ease.outBack(u, 2.4)); a = clamp(u * 3, 0, 1); }
  else a = clamp(t / 0.12, 0, 1);
  if (o.dur != null) a *= clamp((o.dur - t) / 0.12, 0, 1);
  const maxW = W * 0.94, fit = Math.min(1, maxW / img.width);
  const jx = !o.rm && t > 0.14 && t < 0.28 ? Math.round(Math.sin(t * 190) * 2) : 0;
  g.save(); g.globalAlpha *= a; g.imageSmoothingEnabled = false;
  g.translate(Math.round((o.x ?? 0.5) * W) + jx, Math.round((o.y ?? 0.5) * H));
  g.transform(1, 0, o.shear ?? -0.12, 1, 0, 0);
  g.scale(k * fit, k * fit);
  g.drawImage(img, -img.width / 2, -img.height / 2);
  g.restore();
}
// a spoken line typed on at the bottom, the game's pixel font (lower case), white with an ink outline, 2x
// a GPU-backed source drawn into the CPU pixel buffer is read back on every draw: the pixel font's cached canvases
// are copied once into CPU canvases (keyed by the source canvas)
const CPU = new WeakMap();
export function cpuCopy(img) {
  if (!img || typeof img !== 'object') return img;
  let c = CPU.get(img);
  if (!c) { c = makeCanvas(img.width, img.height); const cg = c?.getContext('2d', { willReadFrequently: true }); if (!cg) return img; cg.drawImage(img, 0, 0); CPU.set(img, c); }
  return c;
}
export function pixSub(g, W, H, text, t, dur = 99, { cps = 40, y = 0.86, k = 2 } = {}) {
  if (t < 0 || !text) return;
  const s = String(text), n = Math.min(s.length, Math.floor(t * cps) + 1);
  try {
    const full = pixelText(s, PAL.white, { lower: true }), img = cpuCopy(pixelText(s.slice(0, n), PAL.white, { lower: true }));
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha *= clamp((dur - t) / 0.15, 0, 1);
    g.drawImage(img, Math.round(W / 2 - (full.width * k) / 2), Math.round(H * y - (img.height * k) / 2), img.width * k, img.height * k);
    g.restore();
  } catch { /* (no DOM: no text) */ }
}
export function pixCaption(g, W, H, text, t, dur = 99, { y = 0.1, k = 2, pal = PAL.white } = {}) {
  if (t < 0 || !text) return;
  try {
    const img = cpuCopy(pixelText(String(text).toUpperCase(), pal, { bold: true }));
    g.save(); g.imageSmoothingEnabled = false; g.globalAlpha *= clamp(t / 0.1, 0, 1) * clamp((dur - t) / 0.15, 0, 1);
    g.drawImage(img, Math.round(W / 2 - (img.width * k) / 2), Math.round(H * y - (img.height * k) / 2), img.width * k, img.height * k);
    g.restore();
  } catch { /* (no DOM) */ }
}

// ---------------------------------------------------------------- cuts, bars, post
// cut(R, list, t): list = [[t0, fn], ...] (ascending; the last cut runs to the end): calls fn(lt, len, i) of the active cut
export function cut(t, list, end = 99) {
  for (let i = list.length - 1; i >= 0; i--) if (t >= list[i][0]) { const len = (list[i + 1]?.[0] ?? end) - list[i][0]; list[i][1](t - list[i][0], len, i); return i; }
  return -1;
}
export function bars(g, W, H, k = 1, size = 0.1) {
  const h = Math.round(H * size * k);
  if (h <= 0) return;
  g.fillStyle = '#000000'; g.fillRect(0, 0, W, h); g.fillRect(0, H - h, W, h);
}
let PC = null;
// a whole-frame grade of what is drawn so far: mono (0..1), tint (colour, alpha), invert
export function post(g, W, H, o = {}) {
  if (o.mono && !o.invert) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'saturation'; g.fillStyle = rgba('#808080', clamp(o.mono, 0, 1)); g.fillRect(0, 0, W, H);
    if (o.contrast > 1) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = rgba('#000000', clamp((o.contrast - 1) * 0.6, 0, 0.5)); g.fillRect(0, 0, W, H); }
    if (o.tint) { g.globalCompositeOperation = o.tintMode || 'multiply'; g.fillStyle = rgba(o.tint, o.tintA ?? 1); g.fillRect(0, 0, W, H); }
    g.restore();
    return;
  }
  if (!o.mono && !o.invert && !o.contrast) { if (o.tint) { g.save(); g.globalCompositeOperation = o.tintMode || 'source-atop'; g.fillStyle = rgba(o.tint, o.tintA ?? 0.3); g.fillRect(0, 0, W, H); g.restore(); } return; }
  if (!PC || PC.width !== W || PC.height !== H) PC = makeCanvas(W, H);
  if (!PC) return;
  const p = PC.getContext('2d', { willReadFrequently: true });
  p.globalCompositeOperation = 'copy'; p.drawImage(g.canvas, 0, 0); p.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.filter = [o.mono ? `grayscale(${o.mono})` : '', o.contrast ? `contrast(${o.contrast})` : '', o.invert ? 'invert(1)' : ''].filter(Boolean).join(' ') || 'none';
  g.globalCompositeOperation = 'copy'; g.drawImage(PC, 0, 0); g.filter = 'none'; g.globalCompositeOperation = 'source-over';
  if (o.tint) { g.globalCompositeOperation = o.tintMode || 'multiply'; g.fillStyle = rgba(o.tint, o.tintA ?? 1); g.fillRect(0, 0, W, H); }
  g.restore();
}
// a flat flash frame (white or a colour), or a veil when reduced flash is on
export function flashFrame(g, W, H, col, a, rf) { g.fillStyle = rgba(col, rf ? Math.min(0.35, a) : a); g.fillRect(0, 0, W, H); }
export { lum, cached };
