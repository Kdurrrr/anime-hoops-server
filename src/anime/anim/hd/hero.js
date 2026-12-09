// anim/hd/hero.js - the cutscene character (Agent 13, docs/anime/anim.md s.12). Replaces the paper doll of stage.fig
// for the supers' cutscenes: an anime athlete built from the player's look, posed by inverse kinematics, drawn as
// pixel art. Everything is drawn into the game-sized pixel buffer (render.js) and the pixel pass (core.js pixelize)
// snaps every edge to the frame's palette, so the shapes below come out as clean pixel clusters.
//
// Construction (stage units, ~100 tall, feet at y 0, head 15 tall: ~7 heads, anime athlete proportions):
//   pelvis -> spine (lean, bow toward camera) -> neck -> head (roll, yaw, pitch: a pseudo-3D head of stacked
//   ellipse rings, so the jaw, chin and the face features turn correctly front / three-quarter / back);
//   arms by two-bone IK from the shoulder to a hand target (elbows, tapered forearms, drawn hands: fist, open,
//   point, grip, spread, relax), foreshortening (reach: a limb thrust at the camera shortens and swells toward the
//   hand); legs by IK from the hip to the ankle (knees, calves, socks, sneakers with soles); a tank jersey with
//   straps, armholes, trim, folds and the player's number; baggy shorts with a side stripe.
// Shading: cel, 2-3 tones per material (base, shadow, a rim light in the scene's accent colour), hard shadows under
// the chin, under the arms and down one side of the torso; hair as spiky locks with a shadow half and a highlight band.
// Faces act: brow (calm | angry | shock | smug | focus), mouth (line | smirk | shout | grit | grin | open | frown),
// eyes (normal | narrow | wide | closed | glow | slit | star | ring | void | shade). Small heads draw their features
// as hand-placed pixel clusters; big heads draw them as shapes.
//
//   hero(g, look, P, o)      P: a pose (pose(name, extra) / blend(a, b, u)); o: { x, y, s, face (1 | -1), rim, rimA,
//                            sil (one colour: a silhouette), glow (eye glow colour), ink, ball: false, light }
//   heroPose / HPOSES        the named poses (each usable front, '3q', back via P.view)
//   eyeCloseUp(g, look, o)   the extreme close-up of one eye at full detail (iris rings, reflections, a sigil)
//   bigHand(g, look, o)      a hand filling the frame (palm thrust at camera with the ball, a crushing grip)
//   heroBall(g, x, y, r, spin, o)  the ball (cel shaded, seams, a hard specular)
import { clamp, lerp, mixHex, darker, lighter, rgba, hexOr, lum, keep, makeCanvas, FRAME_PAL } from './core.js';
import { TAU, spline, poly, cel, rim, within } from './paint.js';
import { pixelText } from '../../../render/pixelfont.js';

export const INK = '#140b19';
const HS = 0.15;                     // stage units per head unit (the head is 100 head units crown to chin)

// ---------------------------------------------------------------- palette
const PALS = new Map();
export function heroPal(L = {}) {
  const key = `${L.skin}|${L.hair}|${L.hairStyle}|${L.eyes}|${L.jersey}|${L.trim}|${L.shorts}|${L.socks}|${L.shoes}|${L.shoeAccent}|${L.hat}|${L.headband}|${L.number}`;
  let p = PALS.get(key);
  if (p) return p;
  const skin = hexOr(L.skin, '#d39a72'), dk = lum(skin) < 0.42;
  const hair = hexOr(L.hair, '#1d1714'), hl = lum(hair);
  const jersey = hexOr(L.jersey, '#3a5ad8'), trim = hexOr(L.trim, '#ffffff'), shorts = hexOr(L.shorts, darker(jersey, 0.35));
  const socks = hexOr(L.socks, '#f2f0f6'), shoes = hexOr(L.shoes, '#1a1824');
  p = {
    ink: INK, skin, skinS: mixHex(skin, dk ? '#1c0a20' : '#6a2848', dk ? 0.34 : 0.3), skinD: mixHex(skin, '#1a0818', dk ? 0.6 : 0.52), skinL: mixHex(skin, '#fff4e8', dk ? 0.22 : 0.3),
    hair, hairS: mixHex(hair, '#0c0618', hl > 0.5 ? 0.36 : 0.5), hairL: hl < 0.16 ? mixHex(hair, '#8a9ad0', 0.42) : mixHex(hair, '#ffffff', hl > 0.6 ? 0.55 : 0.38),
    brow: hl > 0.55 ? mixHex(hair, '#2a1a20', 0.45) : mixHex(hair, '#000000', 0.25),
    eyes: hexOr(L.eyes, '#3a2a1a'), jersey, jerseyS: mixHex(jersey, '#140a28', 0.36), jerseyD: mixHex(jersey, '#0a0418', 0.6), jerseyL: mixHex(jersey, '#ffffff', 0.28),
    trim, trimS: mixHex(trim, '#3a3050', 0.32), shorts, shortsS: mixHex(shorts, '#0c0618', 0.4), shortsL: mixHex(shorts, '#ffffff', 0.2),
    socks, socksS: mixHex(socks, '#4a4068', 0.3), shoes, shoesS: mixHex(shoes, '#000000', 0.45), shoesL: mixHex(shoes, '#ffffff', 0.3),
    accent: hexOr(L.shoeAccent, jersey), sole: '#efe8dc', soleS: '#a89c94',
    white: '#f6f2f4', whiteS: '#b8b0cc', mouth: '#4a0e1c', tongue: '#d0485a',
    style: L.hairStyle || 'short', hat: hexOr(L.hat, jersey), band: hexOr(L.headband, null), num: L.number ?? '',
  };
  p.all = [p.ink, p.skin, p.skinS, p.skinD, p.skinL, p.hair, p.hairS, p.hairL, p.brow, p.eyes, p.jersey, p.jerseyS, p.jerseyL, p.trim, p.trimS, p.shorts, p.shortsS, p.socks, p.socksS, p.shoes, p.shoesS, p.accent, p.sole, p.soleS, p.white, p.mouth, p.tongue, p.hat];
  if (p.band) p.all.push(p.band);
  PALS.set(key, p);
  if (PALS.size > 64) PALS.delete(PALS.keys().next().value);
  return p;
}

// ---------------------------------------------------------------- the pixel grid helpers
// the current transform (buffer px per stage unit), and a local point in buffer pixels
function mtx(g) { const m = g.getTransform?.(); return m && Number.isFinite(m.a) ? m : null; }
const kOf = (m) => (m ? Math.hypot(m.a, m.b) : 3);
const dev = (m, x, y) => (m ? [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] : [x, y]);
// one solid pixel run in buffer space (call between pxOn / pxOff)
function pxOn(g) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); }
function pxOff(g) { g.restore(); }
const R = Math.round;
function px(g, col, x, y, w = 1, h = 1) { g.fillStyle = col; g.fillRect(R(x), R(y), Math.max(1, R(w)), Math.max(1, R(h))); }

// ---------------------------------------------------------------- outlines
// a shape with an ink contour of about lw buffer px outside it (stroke, then fill)
// With a real transform the contour is the shape dilated by whole buffer pixels (the shape filled in ink at 4 or 8
// one-pixel offsets, one path): a clean pixel outline, and fills cost a software rasteriser far less than a stroke.
const HAS_P2D = typeof Path2D === 'function' && typeof DOMMatrix === 'function';
const OFF1 = [[1, 0], [-1, 0], [0, 1], [0, -1]], OFF2 = [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function inkShape(g, build, fill, S, heavy = 1) {
  if (S.lw > 0) {
    const m = mtx(g), det = m ? m.a * m.d - m.b * m.c : 0;
    if (m && Math.abs(det) > 1e-9) {
      const ia = m.d / det, ib = -m.b / det, ic = -m.c / det, id = m.a / det;
      const r = S.lw * heavy * Math.sqrt(Math.abs(det));
      g.fillStyle = S.ink;
      if (HAS_P2D) {
        const base = new Path2D(); build(base);
        const all = new Path2D();
        for (const [dx, dy] of r > 1.25 ? OFF2 : OFF1) all.addPath(base, { a: 1, b: 0, c: 0, d: 1, e: ia * dx + ic * dy, f: ib * dx + id * dy });
        g.fill(all, 'nonzero');
        if (fill) { g.fillStyle = fill; g.fill(base); }
        return;
      }
      for (const [dx, dy] of r > 1.25 ? OFF2 : OFF1) { const lx = ia * dx + ic * dy, ly = ib * dx + id * dy; g.translate(lx, ly); g.beginPath(); build(g); g.fill(); g.translate(-lx, -ly); }
    } else {
      g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = S.ink;
      g.beginPath(); build(g); g.lineWidth = S.lw * 2 * heavy; g.stroke();
    }
  }
  if (fill) { g.beginPath(); build(g); g.fillStyle = fill; g.fill(); }
}
// a filled tapered line (inner line art): from a to b through control c, width w0 -> w1 (stage units)
function stroke(g, pts, w0, w1, col) {
  const n = pts.length; if (n < 2) return;
  const Lp = [], Rp = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = lerp(w0, w1, i / (n - 1)) / 2;
    Lp.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rp.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  g.beginPath(); poly(g, [...Lp, ...Rp.reverse()]); g.fillStyle = col; g.fill();
}
const qpts = (x0, y0, cx, cy, x1, y1, n = 8) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t; o.push([a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1]); } return o; };

// an outline around a limb polyline: stations [[point, halfWidth], ...] -> closed smooth outline
function limbOutline(st, capA = 0.6, capB = 0.6) {
  const n = st.length, Lp = [], Rp = [];
  for (let i = 0; i < n; i++) {
    const a = st[Math.max(0, i - 1)][0], b = st[Math.min(n - 1, i + 1)][0];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const [p, w, w2] = st[i], wl = w, wr = w2 ?? w;
    Lp.push([p[0] - dy * wl, p[1] + dx * wl]); Rp.push([p[0] + dy * wr, p[1] - dx * wr]);
  }
  // round caps: a point beyond each end
  const e0 = st[0][0], e1 = st[n - 1][0], s0 = st[1][0], s1 = st[n - 2][0];
  const d0 = norm(e0[0] - s0[0], e0[1] - s0[1]), d1 = norm(e1[0] - s1[0], e1[1] - s1[1]);
  const c0 = [e0[0] + d0[0] * st[0][1] * capA, e0[1] + d0[1] * st[0][1] * capA], c1 = [e1[0] + d1[0] * st[n - 1][1] * capB, e1[1] + d1[1] * st[n - 1][1] * capB];
  return [c0, ...Lp, c1, ...Rp.reverse()];
}
const norm = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const lerp2 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
// two-bone IK: root a, target t, lengths l1 l2, bend side (+1 / -1) -> elbow / knee
function ik(a, t, l1, l2, bend) {
  let dx = t[0] - a[0], dy = t[1] - a[1], d = Math.hypot(dx, dy) || 1e-6;
  const maxd = (l1 + l2) * 0.999;
  if (d > maxd) { dx *= maxd / d; dy *= maxd / d; d = maxd; }
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), base = Math.atan2(dy, dx), ang = base + bend * Math.acos(c);
  return [[a[0] + Math.cos(ang) * l1, a[1] + Math.sin(ang) * l1], [a[0] + dx, a[1] + dy]];
}

// ---------------------------------------------------------------- poses
// arms: to = the wrist from the shoulder (x outward-positive), bend (+1 elbow out/down), hand, hr (hand roll, rad),
//   hs (hand scale), reach (0..1: thrust at the camera: the limb shortens, swells toward the hand), back (behind the torso)
// legs: to = the ankle (x outward-positive, absolute stage y), bend (+1 knee out), toe (rad: 0 at the camera, +pi/2 side)
const A = (to, hand = 'relax', o = {}) => ({ to, hand, bend: 1, ...o });
const Lg = (to, o = {}) => ({ to, bend: 1, toe: 0.35, ...o });
export const HPOSES = {
  stand: { hip: [0, -50], arms: { L: A([3, 29]), R: A([3, 29]) }, legs: { L: Lg([6, -3.5]), R: Lg([6, -3.5]) } },
  // the power stance: feet wide, fists low and out, chest open
  power: { hip: [0, -46], lean: 0, arms: { L: A([9, 24], 'fist', { bend: 1 }), R: A([9, 24], 'fist', { bend: 1 }) }, legs: { L: Lg([13, -3.5], { toe: 0.7 }), R: Lg([13, -3.5], { toe: 0.7 }) }, head: { pitch: 0.12 } },
  // the crouch before a dash: low, leaning in, one hand down
  crouch: { hip: [0, -33], lean: 0.32, bow: 0.25, arms: { L: A([-2, 21], 'open', { bend: -1, back: true }), R: A([10, 26], 'fist', { bend: 1 }) }, legs: { L: Lg([11, -3.5], { bend: 1, toe: 0.9 }), R: Lg([4, -3.5], { bend: 1, toe: 1.2 }) }, head: { pitch: -0.15, roll: -0.25 } },
  // the ball palmed and thrust at the camera: a huge foreshortened hand
  thrust: { hip: [0, -48], lean: -0.06, arms: { L: A([4, 24], 'fist'), R: A([-6, 25], 'grip', { reach: 1, hs: 2.4, bend: 1 }) }, legs: { L: Lg([10, -3.5]), R: Lg([8, -3.5]) }, ball: { at: 'R', r: 1.25 } },
  // arms crossed over the chest
  cross: { hip: [0, -50], lean: -0.03, arms: { L: A([-13, 9], 'tuck', { bend: 1 }), R: A([-12, 11], 'tuck', { bend: 1 }) }, legs: { L: Lg([8, -3.5]), R: Lg([7, -3.5]) }, head: { pitch: -0.12 } },
  // pointing at the camera
  point: { hip: [0, -50], lean: 0.04, arms: { L: A([4, 27], 'relax'), R: A([15, 3], 'point', { reach: 0.5, hs: 1.7, bend: 1 }) }, legs: { L: Lg([9, -3.5]), R: Lg([7, -3.5]) } },
  // looking over the shoulder (use from the back): the head turned toward the camera
  over: { hip: [0, -50], lean: -0.04, arms: { L: A([3, 28]), R: A([5, 26], 'fist') }, legs: { L: Lg([7, -3.5]), R: Lg([6, -3.5]) }, head: { yaw: 2.1, roll: 0.06 } },
  // mid-dribble, low
  dribble: { hip: [0, -38], lean: 0.2, bow: 0.15, arms: { L: A([10, 12], 'open', { bend: 1 }), R: A([12, 22], 'open', { bend: 1 }) }, legs: { L: Lg([12, -3.5], { toe: 0.8 }), R: Lg([10, -3.5], { toe: 0.8 }) }, head: { pitch: 0.05 } },
  // the superhero landing: one knee down, a fist on the floor
  land: { hip: [0, -19], lean: 0.72, bow: 0.5, arms: { L: A([4, 40], 'fist', { bend: 1 }), R: A([18, 16], 'open', { bend: 1 }) }, legs: { L: Lg([13, -3.5], { toe: 1.1 }), R: Lg([4, -2], { bend: -1, toe: 1.4, kneel: true }) }, head: { pitch: -0.25 } },
  // arms spread wide, head thrown back
  spread: { hip: [0, -51], lean: 0, arms: { L: A([25, -9], 'spread', { bend: -1 }), R: A([25, -11], 'spread', { bend: -1 }) }, legs: { L: Lg([10, -3.5]), R: Lg([10, -3.5]) }, head: { pitch: -0.45 }, expr: { mouth: 'shout' } },
  // the guard stance (Lock): low, hands wide
  guard: { hip: [0, -40], lean: 0.1, arms: { L: A([22, 12], 'spread', { bend: -1 }), R: A([22, 10], 'spread', { bend: -1 }) }, legs: { L: Lg([13, -3.5], { toe: 0.8 }), R: Lg([13, -3.5], { toe: 0.8 }) } },
  // the stomp (Flash, Giant): one knee high
  stomp: { hip: [0, -47], lean: -0.05, arms: { L: A([13, 13], 'fist', { bend: 1 }), R: A([10, 20], 'fist', { bend: 1 }) }, legs: { L: Lg([9, -24], { bend: -1, toe: 0.6 }), R: Lg([5, -3.5]) } },
  // holding the ball at the hip
  hold: { hip: [0, -50], arms: { L: A([3, 28]), R: A([7, 17], 'grip', { bend: 1 }) }, legs: { L: Lg([7, -3.5]), R: Lg([6, -3.5]) }, ball: { at: 'R', r: 1 } },
  // the loom (Giant, Lock): leaning over the camera, arms hanging, fists
  loom: { hip: [0, -50], lean: 0, bow: 0.35, arms: { L: A([6, 27], 'fist'), R: A([6, 27], 'fist') }, legs: { L: Lg([10, -3.5]), R: Lg([10, -3.5]) }, head: { pitch: 0.28 } },
  // kneeling (the court bowing to the Emperor)
  kneel: { hip: [0, -24], lean: 0.5, bow: 0.5, arms: { L: A([2, 20], 'relax', { bend: -1 }), R: A([6, 18], 'relax') }, legs: { L: Lg([10, -3.5], { toe: 1.2 }), R: Lg([2, -2], { bend: -1, toe: 1.4, kneel: true }) }, head: { pitch: 0.4 } },
  // knocked flat (the Giant's victims)
  fall: { hip: [0, -16], lean: -1.0, arms: { L: A([16, -10], 'open', { bend: -1 }), R: A([12, -16], 'open', { bend: -1 }) }, legs: { L: Lg([24, -6], { toe: 1.3 }), R: Lg([18, -3], { toe: 1.3 }) }, head: { pitch: -0.3 } },
  // the shot: the ball overhead
  shoot: { hip: [0, -51], arms: { L: A([-2, -26], 'open', { bend: -1 }), R: A([-4, -28], 'grip', { bend: -1 }) }, legs: { L: Lg([5, -3.5]), R: Lg([5, -3.5]) }, ball: { at: 'R', r: 1, up: true } },
};
const BASE = { view: 'front', hip: [0, -50], lean: 0, bow: 0, head: {}, expr: {}, arms: HPOSES.stand.arms, legs: HPOSES.stand.legs };
export function heroPose(name, extra = {}) {
  const b = HPOSES[name] || HPOSES.stand;
  const P = { ...BASE, ...b, head: { ...(b.head || {}), ...(extra.head || {}) }, expr: { ...(b.expr || {}), ...(extra.expr || {}) },
    arms: { L: { ...(b.arms || BASE.arms).L, ...(extra.arms?.L || {}) }, R: { ...(b.arms || BASE.arms).R, ...(extra.arms?.R || {}) } },
    legs: { L: { ...(b.legs || BASE.legs).L, ...(extra.legs?.L || {}) }, R: { ...(b.legs || BASE.legs).R, ...(extra.legs?.R || {}) } } };
  for (const k of Object.keys(extra)) if (!['head', 'expr', 'arms', 'legs'].includes(k)) P[k] = extra[k];
  return P;
}
const mixN = (a, b, u) => (typeof a === 'number' && typeof b === 'number' ? lerp(a, b, u) : u < 0.5 ? a : b);
const mixLimb = (a, b, u) => ({ ...(u < 0.5 ? a : b), to: lerp2(a.to, b.to, u), reach: lerp(a.reach || 0, b.reach || 0, u), hs: lerp(a.hs || 1, b.hs || 1, u), toe: lerp(a.toe ?? 0.35, b.toe ?? 0.35, u) });
// the pose between a and b (u 0..1)
export function blend(a, b, u) {
  u = clamp(u, 0, 1);
  const o = { ...(u < 0.5 ? a : b) };
  o.hip = lerp2(a.hip, b.hip, u);
  for (const k of ['lean', 'bow', 'yaw']) o[k] = mixN(a[k] ?? 0, b[k] ?? 0, u);
  o.head = {}; for (const k of ['roll', 'yaw', 'pitch']) o.head[k] = lerp(a.head?.[k] ?? 0, b.head?.[k] ?? 0, u);
  o.arms = { L: mixLimb(a.arms.L, b.arms.L, u), R: mixLimb(a.arms.R, b.arms.R, u) };
  o.legs = { L: mixLimb(a.legs.L, b.legs.L, u), R: mixLimb(a.legs.R, b.legs.R, u) };
  if (a.ball && b.ball) o.ball = { ...(u < 0.5 ? a.ball : b.ball), r: lerp(a.ball.r ?? 1, b.ball.r ?? 1, u) };
  return o;
}
const YAW = { front: 0, '3q': 0.62, side: 1.25, back: Math.PI, back3q: Math.PI - 0.62 };

// ---------------------------------------------------------------- the figure
export function hero(g, look, P, o = {}) {
  const C = heroPal(look), sil = o.sil || null;
  keep(...(sil ? [sil] : C.all)); if (o.rim) keep(o.rim); if (o.glow) keep(o.glow, lighter(o.glow, 0.6));
  const col = (c) => sil || c;
  g.save(); g.translate(o.x ?? 0, o.y ?? 0); g.scale((o.s ?? 1) * (o.face ?? 1), o.s ?? 1);
  const m = mtx(g), k = kOf(m);
  const S = { k, ink: sil ? (o.silInk || sil) : o.ink || INK, lw: (k >= 7 ? 1.5 : 1) / k, il: Math.max(1.05 / k, 0.16), rim: o.rim || null, rimA: o.rimA ?? 1, sil, C, col, face: o.face ?? 1, t: o.t ?? 0 };
  const a = P.yaw ?? YAW[P.view] ?? 0, ca = Math.cos(a), sa = Math.sin(a), back = ca < -0.2;
  const lean = P.lean || 0, bow = P.bow || 0;
  const hip = P.hip || [0, -50];
  const up = [Math.sin(lean), -Math.cos(lean)], rt = [Math.cos(lean), Math.sin(lean)];
  const tl = 32 * (1 - bow * 0.28);
  // torso-local (x, y up = negative) -> stage
  const T = (x, y) => [hip[0] + rt[0] * x - up[0] * y * (tl / 32), hip[1] + rt[1] * x - up[1] * y * (tl / 32)];
  const wfac = Math.sqrt(ca * ca + 0.36 * sa * sa);
  // (L is always the screen-left limb, R the screen-right one, whichever way the body faces)
  const cx = Math.max(0.25, Math.abs(ca)), sz = ca >= 0 ? sa : -sa;
  const neck = T(0, -32), sh = { L: T(-10.6 * cx, -29.6), R: T(10.6 * cx, -29.6) };
  const shZ = { L: 10.6 * sz, R: -10.6 * sz };                       // depth (+ toward the camera)
  const hipJ = { L: T(-5.4 * cx, -1.5), R: T(5.4 * cx, -1.5) };
  // the head: on the neck, rolled with the lean
  const hroll = lean * 0.6 + (P.head?.roll || 0), hyaw = a + (P.head?.yaw || 0), hp = P.head?.pitch || 0;
  const nUp = [Math.sin(lean * 0.6), -Math.cos(lean * 0.6)];
  const headC = [neck[0] + nUp[0] * 10.8, neck[1] + nUp[1] * 10.8];
  // limbs (IK)
  const arm = {}, leg = {};
  for (const sd of ['L', 'R']) {
    const s = sd === 'L' ? -1 : 1, A0 = P.arms?.[sd] || BASE.arms[sd], s0 = sh[sd];
    const reach = A0.reach || 0, lk = 1 - reach * 0.62;
    const tgt = [s0[0] + s * A0.to[0], s0[1] + A0.to[1]];
    const [el, wr] = ik(s0, tgt, 16 * lk, 14.5 * lk, (A0.bend ?? 1) * -s);
    arm[sd] = { s, sh: s0, el, wr, A: A0, grow: 1 + reach * 0.9, z: shZ[sd] + (A0.back ? -20 : 0) + reach * 30 };
    const L0 = P.legs?.[sd] || BASE.legs[sd], h0 = hipJ[sd];
    const ft = [s * L0.to[0], L0.to[1]];
    const [kn, an] = ik(h0, ft, 23, 22, (L0.bend ?? 1) * -s);
    leg[sd] = { s, hip: h0, kn, an, L: L0, z: shZ[sd] * 0.5 };
  }
  // back hair (long styles hang behind the shoulders)
  const H = { C, x: headC[0], y: headC[1], roll: hroll, a: hyaw, p: hp, ex: { ...(P.expr || {}) }, eyeMode: o.eyeMode || P.expr?.eyes, glow: o.glow, S, t: o.t ?? 0 };
  // (a part wholly outside the frame is skipped: a face close-up does not stroke the legs far below the frame)
  const cw = g.canvas?.width, chh = g.canvas?.height;
  const seen = (pts, pad) => {
    if (!m || !(cw > 0) || !(chh > 0)) return true;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of pts) { const q = dev(m, p[0], p[1]); if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    const pp = pad * k;
    return x1 + pp >= 0 && y1 + pp >= 0 && x0 - pp <= cw && y0 - pp <= chh;
  };
  const armSeen = (am) => seen([am.sh, am.el, am.wr], 9 * (am.A.hs || 1) * am.grow + 4);
  head(g, H, 'back');
  // far limbs first
  const order = ['L', 'R'].sort((x, y) => leg[x].z - leg[y].z);
  for (const sd of order) if (seen([leg[sd].hip, leg[sd].kn, leg[sd].an], 12)) drawLeg(g, leg[sd], S, C, col);
  if (seen([leg.L.hip, leg.R.hip, leg.L.kn, leg.R.kn], 12)) drawShorts(g, leg, hip, rt, up, ca, sa, S, C, col);
  const arms = ['L', 'R'].sort((x, y) => arm[x].z - arm[y].z);
  for (const sd of arms) if (arm[sd].z < -6 && armSeen(arm[sd])) drawArm(g, arm[sd], S, C, col, P, o);
  if (seen([T(-13, 3), T(13, 3), T(-13, -33), T(13, -33)], 4)) drawTorso(g, T, ca, sa, wfac, back, S, C, col, neck, sh);
  drawNeck(g, neck, headC, S, C, col, back);
  head(g, H, 'front');
  for (const sd of arms) if (arm[sd].z >= -6 && armSeen(arm[sd])) drawArm(g, arm[sd], S, C, col, P, o);
  // the ball
  let ballAt = null;
  if (P.ball && o.ball !== false) {
    const b = P.ball, r = 4.3 * (b.r ?? 1);
    if (b.at && (arm[b.at].A.reach || 0) > 0.4) {
      // palmed and thrust at the camera: the open hand, fingers up, the ball held in front of the palm
      const am = arm[b.at], hsc = (am.A.hs || 1) * (1 + (am.grow - 1) * 0.3) * 0.75;
      drawHand(g, am, S, C, col, false, [0.12 * am.s, -1], 'spread');
      ballAt = [am.wr[0] + am.s * 0.6 * hsc, am.wr[1] - 3.2 * hsc, 3.9 * hsc];
      heroBall(g, ballAt[0], ballAt[1], ballAt[2], b.spin ?? 0.4, { sil, S, rim: o.rim });
      // the fingertips wrapping round the ball's sides (thumb and little finger in front of it)
      const br = ballAt[2];
      for (const [fx, fy, rr] of [[-0.92, 0.32, 0.2], [0.9, 0.38, 0.18], [0.78, 0.62, 0.16]]) {
        const px = ballAt[0] + fx * br * am.s, py = ballAt[1] + fy * br;
        inkShape(g, (gg) => gg.ellipse(px, py, br * rr * 0.8, br * rr * 1.25, fx * 0.4, 0, Math.PI * 2), col(C.skin), S);
      }
    } else if (b.at) {
      const am = arm[b.at], d = norm(am.wr[0] - am.el[0], am.wr[1] - am.el[1]), hs = (am.A.hs || 1);
      const off = b.up ? [0, -r * 0.9] : [d[0] * (3.4 * hs + r * 0.55), d[1] * (3.4 * hs + r * 0.55)];
      ballAt = [am.wr[0] + off[0], am.wr[1] + off[1], r * (am.A.reach ? am.grow * 0.9 : 1)];
      // a grip: the ball sits in the palm, the fingers drawn over it
      heroBall(g, ballAt[0], ballAt[1], ballAt[2], b.spin ?? 0.4, { sil, S });
      if (am.A.hand === 'grip') drawHand(g, am, S, C, col, true);
    } else { ballAt = [b.x, b.y, r]; heroBall(g, b.x, b.y, r, b.spin ?? 0, { sil, S }); }
  }
  g.restore();
  return { arm, leg, head: headC, ball: ballAt, neck };
}

// ---------------------------------------------------------------- legs, shorts, shoes
function drawLeg(g, L, S, C, col) {
  const { hip, kn, an, s } = L;
  const sh = norm(an[0] - kn[0], an[1] - kn[1]);
  // the thigh (under the shorts) and the calf: one outline; the calf bulge sits behind the shin
  const st = [[hip, 4.6], [lerp2(hip, kn, 0.5), 4.4], [kn, 3.1], [lerp2(kn, an, 0.28), 3.4, 3.0], [lerp2(kn, an, 0.62), 2.6], [an, 2.0]];
  const out = limbOutline(st, 0.3, 0.2);
  const b = (gg) => spline(gg, out, true, 0.45);
  inkShape(g, b, col(C.skin), S);
  if (!S.sil) {
    cel(g, b, C.skinS, -1.5, -0.8);
    // the knee: a short crease under the kneecap
    const kp = add(kn, sh, 1.6), kn2 = [-sh[1], sh[0]];
    stroke(g, [add(kp, kn2, -1.1), add(add(kp, kn2, 0.9), sh, 0.4)], S.il, S.il * 0.5, C.skinS);
    if (S.rim) rim(g, b, S.rim, -0.9, 0, S.rimA);
    // the sock: from the ankle up to mid-calf, with the trim stripes
    const sk = (gg) => { const s0 = lerp2(kn, an, 0.58); spline(gg, limbOutline([[s0, 2.9], [lerp2(s0, an, 0.5), 2.4], [an, 2.15]], 0.1, 0.1), true, 0.3); };
    inkShape(g, sk, C.socks, S, 0.6);
    cel(g, sk, C.socksS, -1.2, 0);
    const s1 = lerp2(kn, an, 0.66), s2 = lerp2(kn, an, 0.7), nrm = [-sh[1], sh[0]];
    stroke(g, [add(s1, nrm, -2.8), add(s1, nrm, 2.8)], 0.55, 0.55, C.jersey);
    stroke(g, [add(s2, nrm, -2.7), add(s2, nrm, 2.7)], 0.45, 0.45, C.jersey);
  }
  shoe(g, an, L.L.toe ?? 0.35, s, S, C, col, L.L.kneel);
}
// a sneaker: blends a front view (toe at the camera) and a side view (toe sideways) by |sin toe|
const SH_SIDE = [[-3.6, 0], [-3.9, -2.4], [-3.2, -5.2], [-1.2, -5.6], [1.2, -4.2], [3.6, -3.2], [6.2, -2.4], [7.6, -1.2], [7.4, 0]];
const SH_FRNT = [[-2.6, 0], [-3.0, -2.4], [-2.6, -5.4], [-1.0, -5.8], [1.0, -5.8], [2.6, -5.4], [3.0, -2.4], [3.1, -1.0], [2.6, 0]];
function shoe(g, an, toe, s, S, C, col, kneel) {
  const sx = clamp(Math.abs(Math.sin(toe)), 0, 1), dir = s * (Math.sin(toe) >= 0 ? 1 : -1);
  const pts = SH_SIDE.map((p, i) => [lerp(SH_FRNT[i][0], p[0], sx) * dir, lerp(SH_FRNT[i][1], p[1], sx)]);
  g.save(); g.translate(an[0], an[1] + 3.6);
  if (kneel) { g.translate(0, -1.2); g.rotate(-dir * 0.9); }
  const up = (gg) => spline(gg, pts, true, 0.3);
  // the sole: a thick band along the bottom
  const sole = (gg) => { const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])); gg.moveTo(x0 - 0.3, -1.7); gg.lineTo(x1 + 0.4, -1.5); gg.quadraticCurveTo(x1 + 0.6, 0.3, x1 - 0.6, 0.4); gg.lineTo(x0 + 0.2, 0.4); gg.quadraticCurveTo(x0 - 0.7, 0.2, x0 - 0.3, -1.7); gg.closePath(); };
  inkShape(g, (gg) => { up(gg); sole(gg); }, null, S);
  g.beginPath(); up(g); g.fillStyle = col(C.shoes); g.fill();
  if (!S.sil) {
    cel(g, up, C.shoesS, -1.2 * dir, -0.6);
    // the swoosh-like accent and the laces / the collar
    within(g, up, () => {
      stroke(g, qpts(-2.5 * dir * sx, -1.8, 1.5 * dir * sx, -3.6, 5.4 * dir * sx + (1 - sx) * 1.8, -2.8, 6), 0.9, 0.4, C.accent);
      if (sx < 0.75) for (let i = 0; i < 3; i++) stroke(g, [[-1.1 + dir * sx * 1.5, -4.6 + i * 0.95], [1.1 + dir * sx * 1.5, -4.6 + i * 0.95]], 0.45, 0.45, C.sole);
      g.fillStyle = C.shoesL; g.fillRect(-3.4 * dir, -5.4, 2.2 * dir, 0.6);
    });
    g.beginPath(); sole(g); g.fillStyle = C.sole; g.fill();
    g.fillStyle = C.soleS; g.fillRect(-4.2, -0.3, 12, 0.8);
  } else { g.beginPath(); sole(g); g.fillStyle = S.sil; g.fill(); }
  g.restore();
}
function drawShorts(g, leg, hip, rt, up, ca, sa, S, C, col) {
  const wx = 8.9 * Math.sqrt(ca * ca + 0.36 * sa * sa);
  const W0 = [hip[0] - rt[0] * wx + up[0] * 2.6, hip[1] - rt[1] * wx + up[1] * 2.6], W1 = [hip[0] + rt[0] * wx + up[0] * 2.6, hip[1] + rt[1] * wx + up[1] * 2.6];
  const parts = {};
  for (const sd of ['L', 'R']) {
    const L = leg[sd], d = norm(L.kn[0] - L.hip[0], L.kn[1] - L.hip[1]), nn = [-d[1], d[0]];
    const o = nn[0] * L.s < 0 ? [-nn[0], -nn[1]] : nn;      // (outward on screen for this leg)
    const hem = lerp2(L.hip, L.kn, 0.86);
    parts[sd] = { outT: add(L.hip, o, 5.2), outB: add(hem, o, 5.6), inB: add(hem, o, -4.6), hem, o, d };
  }
  const crotch = add(lerp2(leg.L.hip, leg.R.hip, 0.5), [up[0], up[1]], -3.2);
  const pl = parts.L, pr = parts.R;
  const outline = [W0, pl.outT, add(pl.outB, pl.d, 0.6), add(pl.inB, pl.d, -0.2), crotch, add(pr.inB, pr.d, -0.2), add(pr.outB, pr.d, 0.6), pr.outT, W1];
  const b = (gg) => poly(gg, outline);
  inkShape(g, b, col(C.shorts), S);
  if (S.sil) return;
  cel(g, b, C.shortsS, -2.2, -1.2);
  within(g, b, () => {
    // the side stripes (trim) down each outer seam, the waistband, folds from the crotch
    for (const p of [pl, pr]) stroke(g, [add(p.outT, p.o, -1.2), add(p.outB, p.o, -1.2)], 1.3, 1.6, C.trim);
    stroke(g, [add(W0, [up[0], up[1]], -1.4), add(W1, [up[0], up[1]], -1.4)], 1.6, 1.6, C.shortsS);
    stroke(g, [add(W0, [up[0], up[1]], -2.6), add(W1, [up[0], up[1]], -2.6)], S.il, S.il, C.ink);
    stroke(g, [crotch, add(lerp2(pl.inB, pl.outB, 0.3), pl.d, -2)], S.il * 1.2, 0.1, C.shortsS);
    stroke(g, [crotch, add(lerp2(pr.inB, pr.outB, 0.3), pr.d, -2)], S.il * 1.2, 0.1, C.shortsS);
    stroke(g, [add(crotch, [up[0], up[1]], 1.2), add(crotch, [up[0], up[1]], -0.8)], S.il, S.il, C.ink);
  });
  if (S.rim) rim(g, b, S.rim, -1, 0, S.rimA);
}

// ---------------------------------------------------------------- torso, jersey, neck
const TR = [[-32.2, 3.3], [-31.4, 7.6], [-29.8, 10.4], [-26, 10.4], [-21, 9.8], [-14, 8.2], [-7, 8.0], [0, 8.7]];
function drawTorso(g, T, ca, sa, wf, back, S, C, col, neck, sh) {
  const R0 = TR.map(([y, w]) => T(w * wf, y)), L0 = TR.map(([y, w]) => T(-w * wf, y));
  const body = (gg) => spline(gg, [...R0, ...L0.reverse()], true, 0.35);
  inkShape(g, body, col(C.skin), S);
  if (!S.sil) {
    cel(g, body, C.skinS, -3.2, -1);
    // the deltoid caps (the arms draw over them) and the pecs' shadow line where the jersey opens
    if (S.rim) rim(g, body, S.rim, -1, 0, S.rimA);
  }
  // the jersey: neckline, straps, armholes, sides, hem (a front surface point: x on the chest, z from the curve)
  const zf = (x, w) => Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) * 5.6 * (back ? -1 : 1);
  const P3 = (x, y, w = 10) => { const z = zf(x, w); return T(x * ca + z * sa, y); };
  const neckY = back ? -31 : -27.4;
  const right = [P3(4.0, -31.6), P3(6.8, -31.4), P3(7.6, -28.6), P3(8.4, -25.8)], left = [P3(-8.4, -25.8), P3(-7.6, -28.6), P3(-6.8, -31.4), P3(-4.0, -31.6)];
  const sg = ca >= 0 ? 1 : -1, ws = wf * sg;                    // (seen from behind the body's right side is screen-left)
  const hemR = T(9.4 * ws, 1.6), hemL = T(-9.4 * ws, 1.6), sideR = T(10.2 * ws, -23.5), sideL = T(-10.2 * ws, -23.5);
  const neckline = back ? [P3(-4, -31.6), P3(0, -31), P3(4, -31.6)] : [P3(-4, -31.6), P3(-2.4, -29.4), P3(0, neckY), P3(2.4, -29.4), P3(4, -31.6)];
  const out = [...neckline, ...right.slice(1), sideR, T(9.6 * ws, -12), hemR, T(4 * ca, 2.4), T(-4 * ca, 2.4), hemL, T(-9.6 * ws, -12), sideL, ...left.slice(0, -1)];
  const jb = (gg) => spline(gg, out, true, 0.2);
  inkShape(g, jb, col(C.jersey), S);
  if (S.sil) return;
  cel(g, jb, C.jerseyS, -3.4, -1.4);
  within(g, jb, () => {
    // trim along the neckline and the armholes
    stroke(g, neckline, 1.3, 1.3, C.trim);
    stroke(g, [right[0], ...right.slice(1), sideR], 1.1, 0.9, C.trim);
    stroke(g, [sideL, ...left.slice(0, -1).reverse()].reverse(), 0.9, 1.1, C.trim);
    // cloth folds: from under each arm toward the waist, and the hem's blousing over the waistband
    stroke(g, qpts(...T(8.2 * ca, -20), ...T(5 * ca, -14), ...T(3.2 * ca, -8)), S.il * 1.4, 0.1, C.jerseyS);
    stroke(g, qpts(...T(-8 * ca, -19), ...T(-6 * ca, -12), ...T(-6.4 * ca, -6)), S.il * 1.2, 0.1, C.jerseyS);
    stroke(g, [T(-7 * ca, -1.5), T(7 * ca, -1.5)], 1.2, 1.2, C.jerseyS);
    // the number: the game's pixel font at a whole-pixel scale, on the chest (big on the back)
    if (C.num !== '' && C.num != null) jerseyNumber(g, String(C.num), T(sa * 4.6 * (back ? -1 : 1), back ? -19 : -18.5), back ? 12 : 7.5, C.trim, ca);
  });
  if (S.rim) rim(g, jb, S.rim, -1.1, 0, S.rimA);
  void neck; void sh;
}
function jerseyNumber(g, s, at, h, col, ca) {
  const m = mtx(g); if (!m) return;
  let img = null;
  try { img = pixelText(s, [col, col], { bold: true }); } catch { return; }
  if (!img?.width) return;
  const k = kOf(m), sc = Math.max(1, Math.round((h * k) / img.height)), [x, y] = dev(m, at[0], at[1]);
  const w = img.width * sc * Math.max(0.4, Math.abs(ca));
  pxOn(g); g.imageSmoothingEnabled = false;
  g.drawImage(img, R(x - w / 2), R(y - (img.height * sc) / 2), R(w), img.height * sc);
  pxOff(g);
}
function drawNeck(g, neck, headC, S, C, col, back) {
  const d = norm(headC[0] - neck[0], headC[1] - neck[1]);
  const top = add(neck, d, 5.6), b = (gg) => spline(gg, limbOutline([[add(neck, d, 1.0), 3.7], [lerp2(neck, top, 0.6), 3.1], [top, 3.1]], 0.2, 0.1), true, 0.4);
  inkShape(g, b, col(C.skin), S);
  if (S.sil) return;
  // the jaw's hard shadow over the top of the neck (front), the whole neck under the hair line (back)
  within(g, b, () => {
    g.fillStyle = C.skinS;
    const n = [-d[1], d[0]];
    g.beginPath(); poly(g, [add(add(top, n, -4), d, 3), add(add(top, n, 4), d, 3), add(add(neck, n, 4), d, back ? 3 : 3.2), add(neck, d, back ? 2.6 : 4.6), add(add(neck, n, -4), d, back ? 3 : 2.4)]); g.fill();
  });
}

// ---------------------------------------------------------------- arms and hands
function drawArm(g, am, S, C, col, P, o) {
  const { sh, el, wr, s, grow } = am;
  const gw = (u) => lerp(1, grow, u * u);
  const st = [[add(sh, [0, -1.2]), 4.3 * gw(0)], [lerp2(sh, el, 0.3), 3.9 * gw(0.15), 3.6 * gw(0.15)], [lerp2(sh, el, 0.7), 3.3 * gw(0.3)], [el, 2.6 * gw(0.5)], [lerp2(el, wr, 0.28), 3.0 * gw(0.62)], [lerp2(el, wr, 0.75), 2.2 * gw(0.85)], [wr, 1.8 * gw(1)]];
  const out = limbOutline(st, 0.75, 0.2);
  const b = (gg) => spline(gg, out, true, 0.45);
  inkShape(g, b, col(C.skin), S);
  if (!S.sil) {
    cel(g, b, C.skinS, -1.6, -1.1);
    // the deltoid's edge and the elbow crease
    const d1 = norm(el[0] - sh[0], el[1] - sh[1]), n1 = [-d1[1], d1[0]];
    stroke(g, qpts(...add(lerp2(sh, el, 0.35), n1, 2.4 * s), ...add(lerp2(sh, el, 0.28), n1, 0.4 * s), ...add(lerp2(sh, el, 0.38), n1, -2.2 * s)), 0.1, S.il, C.skinS);
    if (S.rim) rim(g, b, S.rim, -0.9, 0.2, S.rimA);
  }
  if ((am.A.hand !== 'grip' && !(P.ball?.at && am.A.reach > 0.4)) || !P.ball || o.ball === false) drawHand(g, am, S, C, col, false);
}
// a hand at the wrist, pointing along the forearm; drawn in hand units (the hand is ~7.5 stage units long)
function drawHand(g, am, S, C, col, over, dir = null, kindO = null) {
  const { el, wr, s, A: a } = am, d = dir || norm(wr[0] - el[0], wr[1] - el[1]);
  const kind = kindO || a.hand || 'relax', hs = (a.hs || 1) * (1 + (am.grow - 1) * 0.3);
  g.save(); g.translate(wr[0], wr[1]); g.rotate(Math.atan2(d[1], d[0]) + (a.hr || 0)); g.scale(hs * 0.75, hs * 0.75 * (d[0] * s >= 0 ? 1 : -1) * -s);
  const sk = col(C.skin), sS = S.sil ? S.sil : C.skinS;
  const lw = S.lw / (hs * 0.75), Sh = { ...S, lw, il: S.il / (hs * 0.75) };
  handShape(g, kind, sk, sS, Sh, over);
  g.restore();
}
// hand units: wrist at 0,0, the hand points +x, the thumb side is -y
function handShape(g, kind, sk, sS, S, over) {
  const fill = (b, heavy = 1) => inkShape(g, b, sk, S, heavy);
  const shade = (b, dx, dy) => { if (!S.sil) cel(g, b, sS, dx, dy); };
  const line = (pts, w = S.il) => { if (!S.sil) stroke(g, pts, w, w * 0.6, S.ink); };
  if (kind === 'fist' || kind === 'tuck') {
    const b = (gg) => spline(gg, [[0, -2.6], [3, -3.3], [7.6, -3.3], [9.4, -2.2], [9.6, 1.6], [8.6, 3.4], [3, 3.4], [0, 2.6]], true, 0.4);
    fill(b); shade(b, -1, -1.2);
    // the knuckle row, the finger joints, the thumb across the front
    for (let i = 0; i < 3; i++) line([[7.6, -1.8 + i * 1.7], [9.2, -1.6 + i * 1.7]]);
    const th = (gg) => spline(gg, [[2.4, -3.2], [6.2, -2.6], [7.8, -1.2], [6.6, -0.2], [3.4, -0.8]], true, 0.4);
    fill(th, 0.7); shade(th, -0.6, -0.6);
    return;
  }
  if (kind === 'point') {
    const b = (gg) => spline(gg, [[0, -2.4], [3.4, -3.0], [6.6, -3.0], [8.2, -2.0], [8.2, 2.2], [7, 3.2], [3, 3.2], [0, 2.4]], true, 0.4);
    fill(b); shade(b, -0.8, -1);
    for (let i = 1; i < 3; i++) line([[6.8, -0.6 + i * 1.5], [8.0, -0.6 + i * 1.5]]);
    // the index finger, straight out
    const f = (gg) => spline(gg, [[6, -3.0], [10.4, -3.1], [13.2, -2.6], [13.6, -1.6], [13, -0.9], [10, -0.9], [6.6, -1.0]], true, 0.35);
    fill(f, 0.8); shade(f, -0.4, -0.6);
    line([[10.2, -2.9], [10.2, -1.1]], S.il * 0.8);
    const th = (gg) => spline(gg, [[2.6, -2.8], [5.4, -4.6], [7.2, -4.2], [6.4, -2.8]], true, 0.4);
    fill(th, 0.7);
    return;
  }
  if (kind === 'spread' || kind === 'open' || kind === 'grip') {
    const cup = kind === 'grip' ? 1 : 0;
    const palm = (gg) => spline(gg, [[0, -2.6], [2.2, -3.4], [5.8, -3.4], [6.6, 0], [5.8, 3.4], [2, 3.4], [0, 2.4]], true, 0.4);
    const sp = kind === 'spread' ? 0.36 : kind === 'grip' ? 0.3 : 0.14;
    const fingers = [[-2.2, 4.4], [-0.8, 5.0], [0.7, 4.8], [2.1, 3.8]];
    const fs = fingers.map(([y, len], i) => {
      const an = (i - 1.5) * sp, bx = 5.6, by = y * (1 + sp * 0.3);
      const tip = [bx + Math.cos(an) * len * (1 - cup * 0.35), by + Math.sin(an) * len + cup * (i - 1.5) * 0.4];
      return (gg) => spline(gg, [[bx - 0.4, by - 0.65], [lerp(bx, tip[0], 0.55), lerp(by, tip[1], 0.55) - 0.7], [tip[0] + 0.4, tip[1]], [lerp(bx, tip[0], 0.55), lerp(by, tip[1], 0.55) + 0.7], [bx - 0.4, by + 0.65]], true, 0.4);
    });
    const th = (gg) => spline(gg, [[1, -2.6], [3.8, -4.8 - sp * 3], [6.2 - cup, -5.8 - sp * 4], [6.6 - cup, -4.8 - sp * 4], [4.4, -2.6]], true, 0.4);
    // outline union: all strokes, then all fills
    if (S.lw > 0) { g.lineJoin = 'round'; g.strokeStyle = S.ink; g.lineWidth = S.lw * 2; for (const b of [palm, th, ...fs]) { g.beginPath(); b(g); g.stroke(); } }
    g.fillStyle = sk; for (const b of [palm, th, ...fs]) { g.beginPath(); b(g); g.fill(); }
    if (!S.sil) {
      shade(palm, -1, -1);
      for (const f of fs) shade(f, -0.4, -0.5);
      // the crease of the palm, the finger separations
      line(qpts(1.6, -1.4, 3.6, 0.2, 2.4, 2.6, 6), S.il * 0.8);
      if (over) for (const f of fs) { g.strokeStyle = S.ink; g.lineWidth = S.il * 0.7; g.beginPath(); f(g); g.stroke(); }
    }
    return;
  }
  // relax: a loosely curled hand seen from the side
  const b = (gg) => spline(gg, [[0, -2.2], [3, -2.8], [6.6, -2.6], [8.6, -1.2], [8.8, 1.2], [7.2, 2.6], [5.4, 3.0], [2.4, 2.6], [0, 2.2]], true, 0.4);
  fill(b); shade(b, -1, -1);
  line([[5.8, -1.2], [8.2, -0.4]]); line([[5.6, 0.6], [8.0, 1.0]]);
  const th = (gg) => spline(gg, [[1.6, -2.4], [4.4, -3.6], [6.0, -3.2], [4.6, -2.2]], true, 0.4);
  fill(th, 0.7);
}
// the ball: a sphere with seams, a cel shadow, a hard specular, an optional rim
export function heroBall(g, x, y, r, spin = 0, o = {}) {
  const S = o.S || { lw: 1 / kOf(mtx(g)), ink: INK };
  keep('#ee7a22', '#b8501a', '#ffc890', INK);
  const b = (gg) => { gg.moveTo(x + r, y); gg.arc(x, y, r, 0, TAU); };
  inkShape(g, b, o.sil || '#ee7a22', S);
  if (o.sil) return;
  within(g, b, () => {
    g.fillStyle = '#b8501a'; g.beginPath(); g.rect(x - r * 2, y - r * 2, r * 4, r * 4); g.arc(x - r * 0.32, y - r * 0.32, r * 1.02, 0, TAU); g.fill('evenodd');
    g.strokeStyle = INK; g.lineWidth = Math.max(S.lw * 1.4, r * 0.09);
    const c = Math.cos(spin) * r * 0.62;
    g.beginPath(); g.moveTo(x - r, y + r * 0.08); g.quadraticCurveTo(x, y - r * 0.12, x + r, y + r * 0.08); g.stroke();
    g.beginPath(); g.ellipse(x + c * 0.25, y, Math.abs(c) + r * 0.08, r * 1.02, 0, 0, TAU); g.stroke();
    g.beginPath(); g.ellipse(x - r * 1.15, y, r * 0.75, r * 0.95, 0, -0.9, 0.9); g.stroke();
    // the hard specular: a curved sliver up-left
    g.fillStyle = '#ffc890'; g.beginPath(); g.ellipse(x - r * 0.42, y - r * 0.5, r * 0.3, r * 0.16, -0.6, 0, TAU); g.fill();
  });
  if (o.rim) rim(g, b, o.rim, -r * 0.14, 0, 1);
}

// ================================================================ the head
// head units: 100 crown to chin, the eye line at y 0, x right, z toward the camera. Rings: [y, half width, half depth, centre z]
const HR = [[-57, 7, 7, -6], [-53, 21, 23, -6], [-44, 31, 33, -6], [-31, 36.5, 39, -5], [-15, 38, 40, -3], [0, 37.5, 38, -1], [10, 36, 33, 1], [19, 32.5, 27, 4], [27, 27.5, 21, 6], [34, 19.5, 15, 9], [39.5, 11.5, 9.5, 12], [43, 4, 4, 14]];
function proj(x, y, z, a, p) {
  const x1 = x * Math.cos(a) + z * Math.sin(a), z1 = -x * Math.sin(a) + z * Math.cos(a);
  return [x1, y * Math.cos(p) + z1 * Math.sin(p), -y * Math.sin(p) + z1 * Math.cos(p)];
}
function ringAt(y) {
  for (let i = 0; i < HR.length - 1; i++) { const a = HR[i], b = HR[i + 1]; if (y <= b[0]) { const u = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [y, lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)]; } }
  return HR[HR.length - 1];
}
// a point on the front of the head at (x, y): its z on the surface, the facing angle
function surf(x, y, out = 0) { const [, wx, wz, cz] = ringAt(y); const u = clamp(x / wx, -1, 1); return [x, y, cz + (wz + out) * Math.sqrt(1 - u * u), Math.asin(u)]; }
function silhouette(a, p, grow = 1, ymax = 99) {
  const Rs = [], Ls = [];
  for (const [y, wx, wz, cz] of HR) {
    if (y > ymax) continue;
    const E = Math.hypot(wx * grow * Math.cos(a), wz * grow * Math.sin(a)), c = cz * Math.sin(a), yy = (y - 6) * grow + 6;
    const py = yy * Math.cos(p) + cz * Math.cos(a) * Math.sin(p);
    Rs.push([c + E, py]); Ls.push([c - E, py]);
  }
  return [...Rs, ...Ls.reverse()];
}
// spikes per style: [around (rad, 0 = front), up (rad from the horizon), length, width]
const SPIKES = {
  spiky: [[0.35, 1.2, 34, 34], [-0.45, 1.15, 32, 34], [1.05, 0.95, 38, 34], [-1.15, 0.9, 34, 34], [1.75, 0.65, 36, 30], [-1.85, 0.6, 34, 30], [2.45, 0.45, 32, 30], [-2.55, 0.4, 30, 30], [3.1, 0.55, 30, 30], [0.0, 1.4, 30, 30], [1.45, 0.2, 24, 26], [-1.45, 0.15, 24, 26]],
  short: [[0.3, 1.25, 14, 30], [-0.5, 1.15, 14, 30], [1.1, 0.95, 15, 28], [-1.2, 0.9, 14, 28], [1.9, 0.65, 13, 26], [-2.0, 0.65, 13, 26], [2.7, 0.45, 12, 26], [-2.7, 0.45, 12, 26], [0, 1.45, 12, 26]],
  long: [], ponytail: [], bun: [], buzz: [], afro: [], cap: [],
};
// the fringe per style: [n bangs, length below the hairline, sweep]
const FRINGE = { spiky: [6, 30, 7], short: [5, 22, 4], long: [5, 32, 5], ponytail: [4, 28, 8], bun: [5, 26, 4], buzz: [0, 0, 0], afro: [0, 0, 0], cap: [4, 16, 2] };
function head(g, H, layer) {
  const { C, S } = H, sil = S.sil, a = H.a, p = H.p, ca = Math.cos(a), back = ca < -0.15;
  g.save(); g.translate(H.x, H.y); g.rotate(H.roll); g.scale(HS, HS);
  const m = mtx(g), k = kOf(m);                               // buffer px per head unit
  const Sh = { ...S, lw: S.lw / HS, il: Math.max(1.05 / k, S.il / HS), k };
  const col = (c) => sil || c, st = C.style;
  const pr = (x, y, z) => proj(x, y, z, a, p);
  if (layer === 'back') {
    hairBack(g, H, Sh, pr, col);
    g.restore(); return;
  }
  // the ears (behind the face fill)
  for (const s of [-1, 1]) {
    const e = pr(s * 36, 6, -4);
    if (e[2] < -30) continue;
    const wv = clamp(Math.abs(Math.sin(a + s * 1.57)) * 1.1 + 0.25, 0.3, 1);
    const eb = (gg) => gg.ellipse(e[0] + s * Math.cos(a) * 3, e[1], 5.5 * wv + 1, 10, 0, 0, TAU);
    inkShape(g, eb, col(C.skinS), Sh);
  }
  const face = silhouette(a, p), fb = (gg) => spline(gg, face, true, 0.5);
  inkShape(g, fb, col(C.skin), Sh);
  if (!sil) {
    within(g, fb, () => {
      // cel: the far / shadow side, the cheek plane, under the jaw
      g.fillStyle = C.skinS;
      g.beginPath(); g.rect(-200, -200, 400, 400);
      g.save(); g.translate(-8, -2); spline(g, face, true, 0.5); g.restore(); g.fill('evenodd');
      if (!back) {
        // the cheekbone wedge on the turned side and the shadow cast by the fringe
        const cb = pr(Math.sign(Math.sin(a) || 1) * 24, 16, 20);
        g.beginPath(); g.ellipse(cb[0] + 6, cb[1] + 6, 12, 7, 0.5, 0, TAU); g.fill();
        const fr = FRINGE[st] || FRINGE.short;
        if (fr[0]) { const yy = -14 + fr[1] * 0.45; g.beginPath(); for (let i = 0; i <= 10; i++) { const x = -40 + i * 8, q = pr(x, yy + (i % 2 ? 6 : 0), 30); g[i ? 'lineTo' : 'moveTo'](q[0], q[1]); } g.lineTo(60, -80); g.lineTo(-60, -80); g.fill(); }
      }
    });
    if (S.rim) rim(g, fb, S.rim, -5, 0, S.rimA);
  }
  if (!back) features(g, H, Sh, pr, k);
  else if (sil && (H.eyeMode === 'slit' || H.eyeMode === 'glow')) { /* (no face from behind) */ }
  hairFront(g, H, Sh, pr, col, back);
  g.restore();
}
// ---------------------------------------------------------------- hair
function spikePts(sp, pr, t, wind, grow = 1) {
  const [ar, el, len, w] = sp;
  const root3 = [Math.sin(ar) * 30 * Math.cos(el) * 1.0, -26 - Math.sin(el) * 24, Math.cos(ar) * 30 * Math.cos(el) - 6];
  const dir = [Math.sin(ar) * Math.cos(el), -Math.sin(el), Math.cos(ar) * Math.cos(el) * 0.8 - 0.35];
  const sw = Math.sin(t * 2.4 + ar * 3) * wind;
  const tip3 = [root3[0] + dir[0] * len * grow + sw * 2, root3[1] + dir[1] * len * grow - Math.abs(sw), root3[2] + dir[2] * len * grow];
  const r = pr(...root3), tp = pr(...tip3);
  const d = norm(tp[0] - r[0], tp[1] - r[1]), n = [-d[1], d[0]];
  return { r, tp, n, d, w, z: (r[2] + tp[2]) / 2 };
}
function drawSpikes(g, list, C, S, col) {
  // the union: every outline, then every fill, then each spike's shadow half and a highlight strand
  const shape = (s) => (gg) => { gg.moveTo(s.r[0] - s.n[0] * s.w / 2, s.r[1] - s.n[1] * s.w / 2); gg.quadraticCurveTo(lerp(s.r[0], s.tp[0], 0.55) - s.n[0] * s.w * 0.18, lerp(s.r[1], s.tp[1], 0.55) - s.n[1] * s.w * 0.18, s.tp[0], s.tp[1]); gg.quadraticCurveTo(lerp(s.r[0], s.tp[0], 0.5) + s.n[0] * s.w * 0.3, lerp(s.r[1], s.tp[1], 0.5) + s.n[1] * s.w * 0.3, s.r[0] + s.n[0] * s.w / 2, s.r[1] + s.n[1] * s.w / 2); gg.closePath(); };
  g.lineJoin = 'round'; g.strokeStyle = S.ink; g.lineWidth = S.lw * 2;
  for (const s of list) { g.beginPath(); shape(s)(g); g.stroke(); }
  g.fillStyle = col(C.hair);
  for (const s of list) { g.beginPath(); shape(s)(g); g.fill(); }
  if (S.sil) return;
  for (const s of list) {
    g.fillStyle = C.hairS; g.beginPath(); g.moveTo(s.r[0], s.r[1]); g.quadraticCurveTo(lerp(s.r[0], s.tp[0], 0.5) + s.n[0] * s.w * 0.3, lerp(s.r[1], s.tp[1], 0.5) + s.n[1] * s.w * 0.3, s.tp[0], s.tp[1]); g.lineTo(s.r[0] + s.n[0] * s.w / 2, s.r[1] + s.n[1] * s.w / 2); g.closePath(); g.fill();
    stroke(g, [lerp2(s.r, s.tp, 0.2).map((v, i) => v - s.n[i] * s.w * 0.15), lerp2(s.r, s.tp, 0.62).map((v, i) => v - s.n[i] * s.w * 0.05)], s.w * 0.12, S.il * 0.6, C.hairL);
  }
}
function hairBack(g, H, S, pr, col) {
  const { C } = H, st = C.style, t = H.t;
  const a = H.a;
  if (st === 'long' || st === 'ponytail') {
    const pts = st === 'long' ? [[-40, -24, -10], [-50, 40, -16], [-52, 140, -26], [-14, 156, -34], [14, 156, -34], [52, 140, -26], [50, 40, -16], [40, -24, -10]]
      : [[-10, -36, -34], [-14, 20, -44], [-8 + Math.sin(t * 3) * 6, 120, -50], [10 + Math.sin(t * 3) * 6, 110, -48], [16, 20, -44], [10, -36, -34]];
    const q = pts.map((v) => pr(...v)), b = (gg) => spline(gg, q, true, 0.4);
    inkShape(g, b, col(C.hair), S);
    if (!S.sil) { cel(g, b, C.hairS, -8, -2); for (let i = -2; i <= 2; i++) { const p0 = pr(i * 12, 30, -30), p1 = pr(i * 14, 130, -30); stroke(g, [p0, p1], S.il * 1.2, 0.1, C.hairS); } }
  }
  if (st === 'afro') {
    const pts = []; for (let i = 0; i < 22; i++) { const an = (i / 22) * TAU, r = 60 + Math.sin(i * 2.7) * 3; pts.push([Math.cos(an) * r * 1.02, -24 + Math.sin(an) * r * 0.9, 0]); }
    const q = pts.map(([x, y]) => [x * (0.85 + 0.15 * Math.abs(Math.cos(a))), y]);
    const b = (gg) => { gg.moveTo(q[0][0], q[0][1]); for (let i = 0; i < q.length; i++) { const p0 = q[i], p1 = q[(i + 1) % q.length], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, ox = mx * 0.08, oy = (my + 24) * 0.08; gg.quadraticCurveTo(mx + ox, my + oy, p1[0], p1[1]); } gg.closePath(); };
    inkShape(g, b, col(C.hair), S);
    if (!S.sil) { cel(g, b, C.hairS, -9, -6); for (let i = 0; i < 9; i++) { const an = -2.6 + i * 0.22; stroke(g, qpts(Math.cos(an) * 48, -24 + Math.sin(an) * 44, Math.cos(an + 0.1) * 52, -24 + Math.sin(an + 0.1) * 50, Math.cos(an + 0.2) * 48, -24 + Math.sin(an + 0.2) * 46, 4), S.il * 1.6, 0.2, C.hairL); } }
  }
  if (st === 'bun') {
    const c = pr(0, -50, -30), b = (gg) => gg.ellipse(c[0], c[1] - 6, 17, 14, 0, 0, TAU);
    inkShape(g, b, col(C.hair), S); if (!S.sil) cel(g, b, C.hairS, -5, -4);
  }
  // back spikes (behind the skull)
  const sp = (SPIKES[st] || []).map((s) => spikePts(s, pr, t, 0.6)).filter((s) => s.z < 0);
  if (sp.length) drawSpikes(g, sp, C, S, col);
}
function hairFront(g, H, S, pr, col, back) {
  const { C } = H, st = C.style, a = H.a, t = H.t;
  if (st === 'cap') { capHat(g, H, S, pr, col, back); return; }
  const grow = st === 'buzz' ? 1.03 : 1.08;
  // the front spikes (in front of the skull's centre)
  const sp = (SPIKES[st] || []).map((s) => spikePts(s, pr, t, 0.6)).filter((s) => s.z >= 0);
  // the cap of hair: the skull above the hairline, then the fringe's tips across the forehead
  const fr = FRINGE[st] || FRINGE.short, n = back ? 0 : fr[0];
  const top = silhouette(a, H.p, grow, back ? 40 : st === 'buzz' ? 4 : -4);
  let cap = top;
  if (!back) {
    const hairY = st === 'buzz' ? -24 : -20;
    const tips = [];
    if (n) {
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), x = lerp(-35, 35, u), len = fr[1] * (0.7 + 0.3 * Math.sin(i * 2.3 + 1)) * (1 - Math.abs(u - 0.4) * 0.35);
        tips.push(pr(...surf(x + fr[2] * (0.6 + u * 0.4), hairY + len, 3).slice(0, 3)));
        if (i < n - 1) { const xv = lerp(-35, 35, u + 0.5 / (n - 1)); tips.push(pr(...surf(xv + fr[2] * 0.3, hairY + len * 0.25, 3).slice(0, 3))); }
      }
    } else {
      // a crew cut: the hairline with the temple corners, the sideburns down the sides
      for (const [x, y] of [[-37, 4], [-35, -8], [-30, -16], [-26, -23], [-14, -26], [0, -25], [14, -26], [26, -23], [30, -16], [35, -8], [37, 4]]) tips.push(pr(...surf(x, y, 2).slice(0, 3)));
    }
    // keep the side points that face the camera; walk the top from right to left, then the tips left to right
    const visTips = tips.filter((q) => q[2] > -12).map((q) => [q[0], q[1]]);
    if (st === 'buzz') { const rS = top.slice(0, top.length / 2), lS = top.slice(top.length / 2); cap = [...rS, ...visTips.reverse(), ...lS]; }
    // (the silhouette runs down the right side, then up the left: right side, the tips right to left, the left side)
    const rSide = top.slice(0, top.length / 2), lSide = top.slice(top.length / 2);
    if (st !== 'buzz') cap = [...rSide, ...visTips.reverse(), ...lSide];
  }
  const capB = (gg) => spline(gg, cap, true, 0.35);
  if (sp.length) drawSpikes(g, sp, C, S, col);
  inkShape(g, capB, col(C.hair), S);
  if (S.sil) return;
  cel(g, capB, C.hairS, -9, -7);
  within(g, capB, () => {
    // the highlight band: a zigzag of short bright strands across the crown
    const yb = -38;
    for (let i = 0; i < 9; i++) {
      const x = -30 + i * 7.5, q0 = pr(...surf(x, yb, 4).slice(0, 3)), q1 = pr(...surf(x + 2, yb + 9 - Math.abs(i - 4), 4).slice(0, 3));
      if (q0[2] < 0) continue;
      stroke(g, [q0, q1], 3.2, 0.4, C.hairL);
    }
    // strand lines from the crown toward the tips
    for (let i = 0; i < 6; i++) { const x = -28 + i * 11, q0 = pr(...surf(x * 0.6, -48, 2).slice(0, 3)), q1 = pr(...surf(x, -16, 4).slice(0, 3)); if (q0[2] > 0) stroke(g, [q0, q1], S.il * 1.3, 0.1, C.hairS); }
    if (C.band && !back) {
      const b0 = []; for (let i = 0; i <= 8; i++) { const q = pr(...surf(lerp(-38, 38, i / 8), -22, 3).slice(0, 3)); if (q[2] > -8) b0.push([q[0], q[1]]); }
      if (b0.length > 1) stroke(g, b0, 7, 7, C.band);
    }
  });
  if (S.rim) rim(g, capB, S.rim, -5, 1, S.rimA);
}
function capHat(g, H, S, pr, col, back) {
  const { C } = H, a = H.a;
  const dome = silhouette(a, H.p, 1.1, -14), db = (gg) => spline(gg, dome, true, 0.4);
  // hair below the cap at the sides
  for (const s of [-1, 1]) { const q = pr(s * 35, -6, 2); if (q[2] > -20) { const b = (gg) => poly(gg, [[q[0] - 4, q[1] - 10], [q[0] + 4, q[1] - 10], [q[0] + s * 2, q[1] + 10]]); inkShape(g, b, col(C.hair), S); } }
  inkShape(g, db, col(C.hat), S);
  if (!S.sil) { cel(g, db, darker(C.hat, 0.36), -8, -5); within(g, db, () => { const q0 = pr(0, -60, 0), q1 = pr(...surf(0, -16, 6).slice(0, 3)); stroke(g, [q0, q1], S.il * 1.2, S.il, C.ink); }); }
  if (back) return;
  // the brim: a half disc in front, projected
  const pts = []; for (let i = 0; i <= 12; i++) { const an = -Math.PI / 2 + (i / 12) * Math.PI, x = Math.sin(an) * 38, z = 30 + Math.cos(an) * 28; pts.push(pr(x, -16 + Math.cos(an) * 2, z)); }
  const bb = (gg) => spline(gg, pts.map((q) => [q[0], q[1]]), true, 0.3);
  inkShape(g, bb, col(darker(C.hat, 0.18)), S);
}
// ---------------------------------------------------------------- the face
// expression presets per mood (scenes pick by name or pass the parts)
export const EXPR = {
  calm: { brow: 'calm', mouth: 'line', eyes: 'normal' }, angry: { brow: 'angry', mouth: 'grit', eyes: 'narrow' }, shock: { brow: 'shock', mouth: 'open', eyes: 'wide' },
  smug: { brow: 'smug', mouth: 'smirk', eyes: 'narrow' }, focus: { brow: 'focus', mouth: 'line', eyes: 'narrow' }, roar: { brow: 'angry', mouth: 'shout', eyes: 'normal' },
  grin: { brow: 'smug', mouth: 'grin', eyes: 'narrow' }, cold: { brow: 'calm', mouth: 'line', eyes: 'narrow' },
};
function features(g, H, S, pr, k) {
  const { C } = H, a = H.a, ex = H.ex.mood ? { ...EXPR[H.ex.mood], ...H.ex } : H.ex;
  const eyeMode = H.eyeMode || ex.eyes || 'normal', brow = ex.brow || 'calm', mouth = ex.mouth || 'line', gc = H.glow || '#ffffff';
  const sil = S.sil;
  const big = k * 18 >= 13;                                    // the eye is at least ~13 buffer px wide: draw shapes
  const m = mtx(g);
  for (const s of [-1, 1]) {
    const [x, y, z, phi] = surf(s * 15.5, 1);
    const q = pr(x, y, z), fw = Math.cos(phi + a);
    if (fw < 0.12 || q[2] < 0) continue;
    const outer = s;                                          // the outer corner's side (screen x sign, before the flip)
    if (sil) { silEye(g, q, fw, outer, eyeMode, gc, m, k, S); continue; }
    if (big) shapeEye(g, q, fw, outer, H, eyeMode, gc, brow, S);
    else pixEye(g, q, fw, outer, H, eyeMode, gc, brow, m, k, S);
  }
  if (sil) { if (mouth === 'grin' && eyeMode === 'slit') silGrin(g, pr, a, gc, m, k); return; }
  // the nose: a shadow wedge on the shadow side and the tip
  const nt = pr(0, 17, 40), nb = pr(0, 4, 36);
  if (big) {
    g.fillStyle = C.skinS; g.beginPath(); poly(g, [[nb[0] + 1, nb[1]], [nt[0] + 4, nt[1] + 1], [nt[0] - 1, nt[1] + 2]]); g.fill();
    stroke(g, [[nt[0] - 3, nt[1] + 2], [nt[0] + 2, nt[1] + 2.4]], S.il * 1.1, S.il * 0.7, C.skinD);
  } else if (m) { const [dx, dy] = dev(m, nt[0] + 2, nt[1] + 1); pxOn(g); px(g, C.skinS, dx, dy - 1, 1, 2); pxOff(g); }
  // the mouth
  const mq = pr(...surf(0, 30, 0).slice(0, 3)), mw = Math.max(0.3, Math.cos(a));
  if (big) shapeMouth(g, mq, mw, mouth, C, S, H.t);
  else if (m) pixMouth(g, mq, mw, mouth, C, m, k);
  if (ex.sweat) { g.fillStyle = '#dff4ff'; const sq = pr(-30, -18, 20); g.beginPath(); g.ellipse(sq[0], sq[1], 2.5, 5, 0.2, 0, TAU); g.fill(); keep('#dff4ff'); }
}
// eye geometry (eye units: width 20, outer corner at +x), opened by the mode
const EYEH = { normal: 1, narrow: 0.55, wide: 1.25, closed: 0.1, glow: 0.85, slit: 0.35, star: 1, ring: 1, void: 0.9, shade: 0.7 };
function shapeEye(g, q, fw, outer, H, mode, gc, brow, S) {
  const { C } = H, hk = EYEH[mode] ?? 1;
  g.save(); g.translate(q[0], q[1]); g.scale(fw * outer, 1);
  // the brow
  const by = -12, bt = brow === 'angry' ? 1 : brow === 'shock' ? -1 : 0;
  const bpts = brow === 'angry' ? qpts(-10, by + 5, 0, by - 1, 12, by - 2) : brow === 'shock' ? qpts(-9, by - 3, 1, by - 9, 12, by - 4) : brow === 'smug' ? qpts(-10, by + (outer > 0 ? -2 : 3), 0, by - 3, 12, by - 1) : brow === 'focus' ? qpts(-10, by + 3, 0, by, 12, by) : qpts(-10, by + 1, 0, by - 3, 12, by);
  stroke(g, bpts, 4.2, 1.6, C.brow); void bt;
  if (mode === 'closed') { stroke(g, qpts(-10, 0, 0, 4, 10, 0), 2.4, 1.6, S.ink); g.restore(); return; }
  const top = -6.5 * hk, bot = 4.6 * Math.min(1.1, hk + 0.2), lidY = brow === 'angry' ? 1.6 : 0;
  const white = (gg) => { gg.moveTo(-10, 1 + lidY); gg.bezierCurveTo(-6, top + lidY, 4, top - 0.5, 10, -1.5 + top * 0.25); gg.bezierCurveTo(8, bot, -2, bot + 0.5, -10, 1 + lidY); gg.closePath(); };
  const shade = mode === 'shade';
  within(g, white, () => {
    g.fillStyle = shade ? C.skinD : mode === 'glow' ? lighter(gc, 0.75) : C.white; g.fillRect(-12, -12, 24, 24);
    if (mode === 'void') { g.fillStyle = INK; g.fillRect(-12, -12, 24, 24); return; }
    const ic = mode === 'glow' || mode === 'star' || mode === 'ring' ? gc : C.eyes, ir = mode === 'wide' ? 3.2 : 4.8, iy = 0.5;
    g.fillStyle = darker(ic, 0.4); g.beginPath(); g.ellipse(0, iy, ir, ir * 1.25, 0, 0, TAU); g.fill();
    g.fillStyle = ic; g.beginPath(); g.ellipse(0, iy + 1.2, ir * 0.9, ir * 1.0, 0, 0, TAU); g.fill();
    g.fillStyle = lighter(ic, 0.45); g.beginPath(); g.ellipse(0, iy + ir * 0.9, ir * 0.7, ir * 0.4, 0, 0, TAU); g.fill();
    if (mode === 'star') { g.fillStyle = '#ffffff'; star(g, 0, iy, ir * 0.8); }
    else if (mode === 'ring') { g.strokeStyle = lighter(ic, 0.7); g.lineWidth = 0.9; g.beginPath(); g.ellipse(0, iy, ir * 0.6, ir * 0.75, 0, 0, TAU); g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(0, iy, 1.2, 1.6, 0, 0, TAU); g.fill(); }
    else { g.fillStyle = INK; g.beginPath(); g.ellipse(0, iy, ir * 0.42, ir * 0.62, 0, 0, TAU); g.fill(); }
    // the lid's shadow across the top of the eye, then the highlights
    g.fillStyle = shade ? INK : C.whiteS; g.beginPath(); g.rect(-12, -14, 24, 9.5 + top * 0.3); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-outer * 1.8 * Math.sign(outer) - 1.6, iy - 2.2, 1.6, 1.3, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(1.8, iy + 2.6, 0.8, 0.7, 0, 0, TAU); g.fill();
  });
  // the upper lash line (heavy, thickest at the outer third, a flick), the lower lid (thin, outer half)
  stroke(g, qpts(-10.5, 1.2 + lidY, -3, top - 1 + lidY * 0.5, 11, -1.8 + top * 0.25, 10), 1.6, 3.4, S.ink);
  stroke(g, [[10.4, -1.6 + top * 0.25], [12.6, -3 + top * 0.2]], 2.2, 0.6, S.ink);
  stroke(g, qpts(9.6, 0, 6, bot + 0.4, -1, bot + 0.8, 6), 1.2, 0.5, mixHex(S.ink, C.skinS, 0.4));
  if (mode === 'glow') trail(g, gc, H.t);
  g.restore();
}
function trail(g, gc, t) {
  stroke(g, qpts(9, -1, 20, -4 + Math.sin(t * 9), 34, 2), 3.6, 0.4, gc);
  stroke(g, qpts(9, -1, 19, -3.6 + Math.sin(t * 9), 30, 1.4), 1.4, 0.2, '#ffffff');
}
function star(g, x, y, r) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.22, y - r * 0.22); g.lineTo(x + r, y); g.lineTo(x + r * 0.22, y + r * 0.22); g.lineTo(x, y + r); g.lineTo(x - r * 0.22, y + r * 0.22); g.lineTo(x - r, y); g.lineTo(x - r * 0.22, y - r * 0.22); g.closePath(); g.fill(); }
// the small eye as a hand-placed pixel cluster (w = eye width in buffer px)
function pixEye(g, q, fw, outer, H, mode, gc, brow, m, k, S) {
  if (!m) return;
  const { C } = H, [cx, cy] = dev(m, q[0], q[1]);
  // which way is the outer corner on screen (the flips and the head's roll are in the matrix)
  const [ox] = dev(m, q[0] + outer * 10, q[1]), so = ox >= cx ? 1 : -1;
  const w = Math.max(2, R(18 * k * fw)), hk = EYEH[mode] ?? 1, h = Math.max(1, R(w * 0.55 * hk));
  const x0 = R(cx - w / 2), y0 = R(cy - h / 2), X = (i) => (so > 0 ? x0 + i : x0 + w - 1 - i);
  pxOn(g);
  // the brow: one or two px rows above, slanted per mood
  const bw = Math.max(2, R(w * 1.05)), gap = Math.max(2, R(w * 0.42));
  for (let i = 0; i < bw; i++) {
    const u = i / Math.max(1, bw - 1);              // 0 inner .. 1 outer
    let dy = 0;
    if (brow === 'angry') dy = R((1 - u) * Math.max(1, w * 0.28));
    else if (brow === 'shock') dy = -R(Math.sin(u * Math.PI) * Math.max(1, w * 0.18)) - 1;
    else if (brow === 'smug') dy = so > 0 ? -R(u * w * 0.15) : R((1 - u) * w * 0.12);
    else if (brow === 'focus') dy = R((1 - u) * Math.max(1, w * 0.15));
    else dy = R(Math.sin(u * Math.PI) * -1 + u * 0.8);
    px(g, C.brow, X(i) - (so > 0 ? 1 : -1) * R(w * 0.05), y0 - gap + dy, 1, w >= 7 && u < 0.6 ? 2 : 1);
  }
  if (mode === 'closed') { for (let i = 0; i < w; i++) px(g, S.ink, X(i), y0 + R(h / 2) + (i > 0 && i < w - 1 ? 1 : 0)); pxOff(g); return; }
  const glow = mode === 'glow' || mode === 'star' || mode === 'ring';
  // the white, the iris, the pupil, the highlight
  px(g, glow ? lighter(gc, 0.7) : mode === 'shade' ? C.skinD : C.white, x0, y0 + 1, w, Math.max(1, h - 1));
  if (mode !== 'void') {
    const iw = Math.max(1, R(w * (mode === 'wide' ? 0.3 : 0.46))), ix = R(cx - iw / 2 + so * (w >= 6 ? 0.5 : 0));
    const ic = glow ? gc : C.eyes;
    px(g, ic, ix, y0 + 1, iw, Math.max(1, h - 1 + (h >= 3 ? 0 : 0)));
    if (h >= 3) px(g, darker(ic, 0.45), ix, y0 + 1, iw, 1);
    if (w >= 8 && h >= 4) px(g, INK, ix + R(iw / 2) - 1 + (iw % 2), y0 + 2, iw >= 4 ? 2 : 1, h - 3);
    if (w >= 4 && h >= 2) px(g, '#ffffff', so > 0 ? ix : ix + iw - 1, y0 + 1);
  } else px(g, INK, x0, y0 + 1, w, Math.max(1, h - 1));
  // the upper lash: a full row, doubled over the outer half, the outer end flicked down
  for (let i = 0; i < w; i++) px(g, S.ink, X(i), y0 + (i === 0 && h >= 3 ? 1 : 0), 1, w >= 7 && i > w * 0.45 ? 2 : 1);
  if (w >= 5) px(g, S.ink, X(w), y0 + 1);
  if (w >= 8) for (let i = R(w * 0.45); i < w - 1; i++) px(g, mixHex(S.ink, C.skinS, 0.5), X(i), y0 + h);
  if (mode === 'glow') for (let i = 1; i <= R(w * 1.4); i++) px(g, i % 3 ? gc : '#ffffff', X(w + i), y0 + R(h / 2) - R(i * 0.18));
  pxOff(g);
}
// the silhouette eye: white slits / glowing bars on a black head
function silEye(g, q, fw, outer, mode, gc, m, k, S) {
  if (!m || (mode !== 'slit' && mode !== 'glow')) return;
  const [cx, cy] = dev(m, q[0], q[1]), [ox] = dev(m, q[0] + outer * 10, q[1]), so = ox >= cx ? 1 : -1;
  const w = Math.max(3, R(20 * k * fw)), c = mode === 'slit' ? '#ffffff' : gc;
  pxOn(g);
  for (let i = 0; i < w; i++) { const u = i / (w - 1); const yy = R(cy - u * Math.max(1, w * 0.22)); px(g, c, so > 0 ? R(cx - w / 2) + i : R(cx + w / 2) - i, yy, 1, Math.max(1, R((1 - Math.abs(u - 0.55)) * Math.max(1.5, w * 0.16)))); }
  if (mode === 'glow') for (let i = 1; i <= R(w * 1.2); i++) px(g, gc, so > 0 ? R(cx + w / 2) + i : R(cx - w / 2) - i, R(cy - w * 0.22 - i * 0.2));
  pxOff(g);
  void S;
}
function silGrin(g, pr, a, gc, m, k) {
  const q = pr(...surf(0, 28, 0).slice(0, 3)), [cx, cy] = dev(m, q[0], q[1]), w = Math.max(4, R(40 * k * Math.max(0.4, Math.cos(a))));
  pxOn(g);
  for (let i = 0; i < w; i++) { const u = i / (w - 1), dy = -R(Math.pow(Math.abs(u - 0.5) * 2, 1.6) * w * 0.22); px(g, '#ffffff', R(cx - w / 2) + i, R(cy) + dy, 1, Math.max(1, R((1 - Math.abs(u - 0.5) * 1.6) * w * 0.14))); }
  pxOff(g);
  void gc;
}
function shapeMouth(g, q, mw, kind, C, S, t) {
  g.save(); g.translate(q[0], q[1]); g.scale(mw, 1);
  if (kind === 'shout' || kind === 'open') {
    const big = kind === 'shout', h = big ? 16 : 7;
    const b = (gg) => spline(gg, [[-11, -2], [0, -4], [11, -2], [7, h * 0.7], [0, h], [-7, h * 0.7]], true, 0.4);
    inkShape(g, b, C.mouth, S, 0.8);
    within(g, b, () => { g.fillStyle = C.white; g.fillRect(-12, -5, 24, big ? 4.2 : 2.4); if (big) { g.fillStyle = C.tongue; g.beginPath(); g.ellipse(0, h, 7, 4.5, 0, 0, TAU); g.fill(); } });
  } else if (kind === 'grit') {
    const b = (gg) => spline(gg, [[-12, -1], [0, -2.4], [12, -1], [11, 3], [0, 4], [-11, 3]], true, 0.3);
    inkShape(g, b, C.white, S, 0.8);
    within(g, b, () => { stroke(g, [[-12, 0.8], [12, 0.8]], S.il, S.il, S.ink); for (let i = -9; i <= 9; i += 4.5) stroke(g, [[i, -3], [i, 4]], S.il * 0.8, S.il * 0.8, C.whiteS); });
  } else if (kind === 'grin') {
    const b = (gg) => { gg.moveTo(-13, -3); gg.quadraticCurveTo(0, 1, 13, -4); gg.quadraticCurveTo(0, 10, -13, -3); gg.closePath(); };
    inkShape(g, b, C.white, S, 0.8);
    within(g, b, () => stroke(g, qpts(-12, -1, 0, 3, 12, -2), S.il, S.il, C.whiteS));
  } else {
    const pts = kind === 'smirk' ? qpts(-10, 1, 0, 2, 11, -3) : kind === 'frown' ? qpts(-10, 2, 0, -1.5, 10, 2) : qpts(-10, 1.2, 0, -0.6, 10, 1.2);
    stroke(g, pts, 1.4, 2.4, mixHex(S.ink, C.skinD, 0.3));
    stroke(g, qpts(-5, 5.5, 0, 6.5, 5, 5.5, 4), 1.2, 0.4, C.skinS);
  }
  g.restore(); void t;
}
function pixMouth(g, q, mw, kind, C, m, k) {
  const [cx, cy] = dev(m, q[0], q[1]), w = Math.max(2, R(20 * k * mw)), x0 = R(cx - w / 2), y0 = R(cy);
  const dark = mixHex(INK, C.skinD, 0.4);
  pxOn(g);
  if (kind === 'shout' || kind === 'open') {
    const h = Math.max(2, R(w * (kind === 'shout' ? 0.8 : 0.45)));
    px(g, C.mouth, x0, y0 - 1, w, h); px(g, C.white, x0 + (w > 3 ? 1 : 0), y0 - 1, Math.max(1, w - (w > 3 ? 2 : 0)), 1);
    if (h >= 3 && kind === 'shout') px(g, C.tongue, x0 + 1, y0 + h - 2, Math.max(1, w - 2), 1);
    if (w >= 4) { px(g, C.skin, x0, y0 + h - 2, 1, 1); px(g, C.skin, x0 + w - 1, y0 + h - 2, 1, 1); }
  } else if (kind === 'grit') {
    px(g, dark, x0 - 1, y0 - 1, w + 2, 1); px(g, C.white, x0, y0, w, Math.max(1, R(w * 0.3))); px(g, dark, x0 - 1, y0 + Math.max(1, R(w * 0.3)), w + 2, 1);
    for (let i = 2; i < w - 1; i += 2) px(g, C.whiteS, x0 + i, y0, 1, Math.max(1, R(w * 0.3)));
  } else if (kind === 'grin') {
    px(g, C.white, x0, y0, w, 1); px(g, dark, x0 - 1, y0 - 1, 1, 1); px(g, dark, x0 + w, y0 - 1, 1, 1); px(g, dark, x0 + 1, y0 + 1, Math.max(1, w - 2), 1);
  } else if (kind === 'smirk') {
    px(g, dark, x0, y0, w - 1, 1); px(g, dark, x0 + w - 1, y0 - 1, 1, 1);
  } else if (kind === 'frown') {
    px(g, dark, x0 + 1, y0, Math.max(1, w - 2), 1); px(g, dark, x0, y0 + 1, 1, 1); px(g, dark, x0 + w - 1, y0 + 1, 1, 1);
  } else { px(g, dark, x0, y0, w, 1); if (w >= 5) px(g, C.skinS, x0 + 1, y0 + 2, w - 2, 1); }
  pxOff(g);
}

// ================================================================ the eye close-up (full detail, fills the frame)
// o: { x, y, w (buffer px eye width), open (0..1), mode, col (iris), sigil ('star' | 'ring' | 'bolt' | 'crown' |
//      'mirror' | 'cross' | null), t, brow, glint, wet }
export function eyeCloseUp(g, look, o = {}) {
  const C = heroPal(look), w = o.w ?? 300, sc = w / 100, open = clamp(o.open ?? 1, 0, 1), t = o.t ?? 0;
  const ic = o.col || C.eyes, mode = o.mode || 'normal';
  keep(C.skin, C.skinS, C.skinD, C.brow, INK, C.white, C.whiteS, ic, darker(ic, 0.5), lighter(ic, 0.5), '#ffffff');
  g.save(); g.translate(o.x ?? 0, o.y ?? 0); g.scale(sc, sc);
  const S = { lw: 1.6 / sc, il: 1.2 / sc, ink: INK };
  // skin with hard cel bands: the brow ridge's shadow, the cheek
  if (o.skin !== false) {
    g.fillStyle = C.skin; g.fillRect(-300, -200, 600, 400);
    g.fillStyle = C.skinS; g.beginPath(); poly(g, [[-300, -200], [300, -200], [300, -36], [60, -34], [10, -42], [-40, -38], [-300, -24]]); g.fill();
    g.beginPath(); poly(g, [[-300, 200], [-300, 52], [-40, 46], [40, 54], [300, 40], [300, 200]]); g.fill();
    if (o.brow !== false) { const bp = o.brow === 'angry' ? qpts(-70, -30, 0, -58, 90, -70, 12) : qpts(-70, -46, 0, -70, 90, -60, 12); stroke(g, bp, 22, 8, C.brow); for (let i = 0; i < 10; i++) { const p0 = bp[i + 1]; stroke(g, [[p0[0], p0[1] + 4], [p0[0] + 7, p0[1] - 5]], 1.4, 0.3, C.hairL || C.brow); } }
  }
  const top = -26 * open, bot = 18 * Math.max(0.15, open);
  const wh = (gg) => { gg.moveTo(-50, 6); gg.bezierCurveTo(-30, top - 4, 20, top - 8, 52, -6 + top * 0.2); gg.bezierCurveTo(40, bot, -10, bot + 4, -50, 6); gg.closePath(); };
  within(g, wh, () => {
    g.fillStyle = o.whiteCol || C.white; g.fillRect(-60, -60, 120, 120);
    g.fillStyle = C.whiteS; g.beginPath(); g.moveTo(-60, -60); g.lineTo(60, -60); g.lineTo(60, -2 + top * 0.6); g.quadraticCurveTo(0, top + 14, -60, 8); g.closePath(); g.fill();
    const gz = (o.gaze ?? 0) * 8, ix = gz, iy = 2, r = 22;
    // the iris in rings: dark rim, base, a lighter lower half, fibres, the inner ring
    g.fillStyle = darker(ic, 0.6); g.beginPath(); g.arc(ix, iy, r, 0, TAU); g.fill();
    g.fillStyle = darker(ic, 0.2); g.beginPath(); g.arc(ix, iy, r - 2.5, 0, TAU); g.fill();
    g.fillStyle = ic; g.beginPath(); g.ellipse(ix, iy + 4, r - 4, r - 7, 0, 0, TAU); g.fill();
    g.fillStyle = lighter(ic, 0.42); g.beginPath(); g.ellipse(ix, iy + 11, r - 9, r - 15, 0, 0, TAU); g.fill();
    g.strokeStyle = darker(ic, 0.35); g.lineWidth = 1.1;
    for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU + 0.1; g.beginPath(); g.moveTo(ix + Math.cos(an) * 9, iy + Math.sin(an) * 9); g.lineTo(ix + Math.cos(an) * (r - 4), iy + Math.sin(an) * (r - 4)); g.stroke(); }
    g.strokeStyle = lighter(ic, 0.25); g.lineWidth = 1.4; g.beginPath(); g.arc(ix, iy, 12, 0, TAU); g.stroke();
    // the pupil / the sigil
    const sg = o.sigil;
    g.fillStyle = INK;
    if (sg === 'star') { star(g, ix, iy, 13); g.fillStyle = lighter(ic, 0.7); star(g, ix, iy, 6); }
    else if (sg === 'ring') { g.beginPath(); g.arc(ix, iy, 9, 0, TAU); g.fill(); g.strokeStyle = lighter(ic, 0.6); g.lineWidth = 2; g.beginPath(); g.arc(ix, iy, 15.5, 0, TAU); g.stroke(); for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU + t; g.fillStyle = lighter(ic, 0.6); g.fillRect(ix + Math.cos(an) * 15.5 - 1.2, iy + Math.sin(an) * 15.5 - 1.2, 2.4, 2.4); } }
    else if (sg === 'crown') { g.beginPath(); poly(g, [[ix - 10, iy + 6], [ix - 10, iy - 6], [ix - 5, iy - 1], [ix, iy - 9], [ix + 5, iy - 1], [ix + 10, iy - 6], [ix + 10, iy + 6]]); g.fill(); }
    else if (sg === 'slit') { g.beginPath(); g.ellipse(ix, iy, 2.6, 17, 0, 0, TAU); g.fill(); }
    else if (sg === 'mirror') { g.beginPath(); g.arc(ix, iy, 8, 0, TAU); g.fill(); g.strokeStyle = lighter(ic, 0.7); g.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU; g.beginPath(); g.moveTo(ix, iy); g.lineTo(ix + Math.cos(an) * 20, iy + Math.sin(an) * 20); g.stroke(); } }
    else if (sg === 'cross') { g.fillRect(ix - 2, iy - 14, 4, 28); g.fillRect(ix - 14, iy - 2, 28, 4); g.beginPath(); g.arc(ix, iy, 5, 0, TAU); g.fill(); }
    else { g.beginPath(); g.ellipse(ix, iy, 8.5, 10, 0, 0, TAU); g.fill(); }
    if (sg === 'bolt' || mode === 'bolt') { g.fillStyle = lighter(ic, 0.8); g.beginPath(); poly(g, [[ix - 4, iy - 16], [ix + 4, iy - 3], [ix - 1, iy - 1], [ix + 5, iy + 16], [ix - 5, iy + 1], [ix, iy - 1]]); g.fill(); }
    // the lid's shadow over the top, the reflections (a window, a dot)
    g.fillStyle = rgba(INK, 1); g.globalAlpha = 0.0;
    g.globalAlpha = 1;
    g.fillStyle = darker(ic, 0.55); g.beginPath(); g.moveTo(-60, -60); g.lineTo(60, -60); g.lineTo(60, top + 8); g.quadraticCurveTo(0, top + 6, -60, top + 12); g.closePath(); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(ix - 9, iy - 9, 6.5, 4.6, -0.4, 0, TAU); g.fill();
    g.fillRect(ix + 7, iy + 8, 4, 3);
    if (o.wet) { g.fillStyle = lighter(ic, 0.8); g.fillRect(-40, bot - 6, 50, 2); }
  });
  // line art: the heavy upper lid with lashes, the crease, the lower lid
  stroke(g, qpts(-52, 7, -8, top - 14, 54, -6 + top * 0.2, 14), 4, 7, INK);
  for (let i = 0; i < 4; i++) stroke(g, qpts(30 + i * 6, -8 + top * 0.3 - i * 1.5, 40 + i * 6, -14 + top * 0.25 - i * 2, 46 + i * 7, -22 + top * 0.1 - i * 2, 4), 3, 0.6, INK);
  stroke(g, qpts(-30, top - 10, 8, top - 22, 50, -16 + top * 0.3, 10), 0.6, 2.2, C.skinD);
  stroke(g, qpts(48, -2, 20, bot + 4, -36, bot - 2, 10), 2.6, 1, mixHex(INK, C.skinS, 0.35));
  if (o.glint) { g.fillStyle = '#ffffff'; star(g, -20, -6 + top * 0.5, 12); }
  g.restore();
}

// ================================================================ a hand filling the frame
// o: { x, y, s (px per hand unit), kind ('spread' | 'grip' | 'claw' | 'fist' | 'point'), rot, ball (r in hand units),
//      squash (0..1 the ball crushed), rim, flip }
export function bigHand(g, look, o = {}) {
  const C = heroPal(look);
  keep(...C.all); if (o.rim) keep(o.rim);
  g.save(); g.translate(o.x ?? 0, o.y ?? 0); g.rotate(o.rot ?? 0); g.scale((o.s ?? 10) * (o.flip ? -1 : 1), o.s ?? 10);
  const k = o.s ?? 10, S = { lw: (k > 20 ? 2 : 1.5) / k, il: 1.2 / k, ink: INK, rim: o.rim, rimA: 1, sil: null, C };
  // the forearm coming in from below / behind
  const fa = (gg) => spline(gg, [[-3.4, 2], [-12, 16], [-18, 40], [-4, 40], [3.4, 2]], true, 0.3);
  inkShape(g, fa, C.skin, S); cel(g, fa, C.skinS, -2, 0); if (o.rim) rim(g, fa, o.rim, 1.2, 0, 1);
  if (o.ball) {
    const sq = o.squash || 0, r = o.ball;
    g.save(); g.translate(0, -r * (o.ballAt ?? 0.4)); g.scale(1 + sq * 0.16, 1 - sq * 0.18); heroBall(g, 0, 0, r, 0.5, { S }); g.restore();
  }
  // the hand over the ball: palm toward the camera, fingers spread around the ball
  g.save(); g.rotate(-Math.PI / 2);
  handShape(g, o.kind || 'spread', C.skin, C.skinS, { ...S, lw: S.lw * 1.2 }, true);
  g.restore();
  g.restore();
}

export { INK as HERO_INK };

// ---------------------------------------------------------------- the sprite cache (the cost of a key frame)
// A figure is a few hundred anti-aliased path ops: 5-25 ms on a software canvas. Drawn as a held key frame it is
// rasterised once into a sprite (in buffer pixels, the current scale and rotation baked in) and then placed at a
// whole-pixel offset: a camera drift or shake costs a drawImage. The figure re-renders when its pose, look, scale,
// rotation or (at 8 per second, "on threes") its own time-driven details change, and when it moves past the margin
// of the region it was rendered for. In Node (no transform, no canvas) it is the plain draw.
const SPR = new Map(), SPR_MAX = 28, SPR_STATS = { hit: 0, miss: 0 };
export const spriteStats = () => ({ ...SPR_STATS, n: SPR.size });
export function clearSprites() { SPR.clear(); }
const q = (v, k) => Math.round(v * k) / k, ZS = Math.log(1.03);
// draw fn() (local coordinates, the current transform) through the cache. box = the local bounds [x0, y0, x1, y1]
function sprite(g, key, box, fn) {
  const m0 = mtx(g), cw = g.canvas?.width, ch = g.canvas?.height;
  if (!m0 || !(cw > 0) || typeof g.drawImage !== 'function') return fn(g);
  // the scale snaps to 3% steps and the roll to 0.02 rad: a push-in or a slow roll becomes stepped key frames
  const k0 = Math.hypot(m0.a, m0.b) || 1, th = Math.atan2(m0.b, m0.a);
  const f = Math.exp(Math.round(Math.log(k0) / ZS) * ZS) / k0, dth = Math.round(th / 0.02) * 0.02 - th;
  const cr = Math.cos(dth) * f, sr = Math.sin(dth) * f;
  const m = { a: cr * m0.a - sr * m0.b, b: sr * m0.a + cr * m0.b, c: cr * m0.c - sr * m0.d, d: sr * m0.c + cr * m0.d, e: m0.e, f: m0.f };
  // the local box in device space, relative to the local origin's device position
  const ox = m.e, oy = m.f;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]]) {
    const dx = m.a * x + m.c * y, dy = m.b * x + m.d * y;
    if (dx < x0) x0 = dx; if (dx > x1) x1 = dx; if (dy < y0) y0 = dy; if (dy > y1) y1 = dy;
  }
  // only the part near the frame (a close-up's body far below the frame is never rendered): a sprite is reused while
  // its region still covers what the frame shows (a shake or a drift stays inside its margin)
  const vx0 = Math.max(x0, -ox), vy0 = Math.max(y0, -oy), vx1 = Math.min(x1, cw - ox), vy1 = Math.min(y1, ch - oy);
  if (vx1 <= vx0 || vy1 <= vy0) return null;
  const k = `${key}|${q(m.a, 400)},${q(m.b, 400)},${q(m.c, 400)},${q(m.d, 400)}`;
  let e = SPR.get(k);
  if (e && vx0 >= e.sx && vy0 >= e.sy && vx1 <= e.sx + e.w && vy1 <= e.sy + e.h) { SPR.delete(k); SPR.set(k, e); SPR_STATS.hit++; } else {
    const M = 40;
    const sx = Math.floor(Math.max(x0, vx0 - M)), sy = Math.floor(Math.max(y0, vy0 - M));
    const w = Math.ceil(Math.min(x1, vx1 + M)) - sx, h = Math.ceil(Math.min(y1, vy1 + M)) - sy;
    if (w * h > 1.2e6 || w < 1 || h < 1) return fn(g);
    const c = makeCanvas(w, h), cg = c?.getContext('2d', { willReadFrequently: true });
    if (!cg) return fn(g);
    cg.setTransform(m.a, m.b, m.c, m.d, -sx, -sy);
    const before = FRAME_PAL.size;
    const ret = fn(cg);
    e = { c, ret, sx, sy, w, h, pal: [...FRAME_PAL].slice(Math.max(0, before - 400)) };
    SPR.delete(k); SPR.set(k, e); SPR_STATS.miss++;
    while (SPR.size > SPR_MAX) SPR.delete(SPR.keys().next().value);
  }
  if (e.pal.length) keep(...e.pal);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(e.c, Math.round(ox) + e.sx, Math.round(oy) + e.sy); g.restore();
  return e.ret;
}
const lookKey = (L) => { const C = heroPal(L); return C.all.join(',') + (L?.hairStyle || '') + (L?.number ?? ''); };
// hero() through the sprite cache. A free ball (dribbled, not held) is drawn after the sprite, so the bounce does
// not re-render the figure.
export function heroC(g, look, P, o = {}) {
  if (!mtx(g)) return hero(g, look, P, o);
  const free = P.ball && !P.ball.at && o.ball !== false;
  const P2 = free || o.ball === false ? { ...P, ball: null } : { ...P };
  if (P2.yaw != null) P2.yaw = Math.round(P2.yaw / (Math.PI / 20)) * (Math.PI / 20);   // a turn steps through 40 views
  const s = o.s ?? 1, f = o.face ?? 1, rate = o.eyeMode === 'glow' || P.expr?.eyes === 'glow' ? 8 : 0;
  const oo = { ...o, x: 0, y: 0, t: rate ? Math.floor((o.t ?? 0) * rate) / rate : 0 };
  const key = `H|${lookKey(look)}|${JSON.stringify(P2)}|${JSON.stringify(oo)}`;
  g.save(); g.translate(o.x ?? 0, o.y ?? 0);
  const ret = sprite(g, key, [-75 * s, -140 * s, 75 * s, 16 * s], (cg) => hero(cg, look, P2, oo));
  if (free) {
    const b = P.ball;
    g.scale(s * f, s);
    heroBall(g, b.x, b.y, 4.3 * (b.r ?? 1), b.spin ?? 0, { sil: o.sil || null });
  }
  g.restore();
  return ret;
}
// eyeCloseUp / bigHand through the cache (they animate on threes: the lid, the glint, the squash)
export function eyeCloseUpC(g, look, o = {}) {
  if (!mtx(g)) return eyeCloseUp(g, look, o);
  const w = o.w ?? 300, oo = { ...o, x: 0, y: 0, t: Math.floor((o.t ?? 0) * 8) / 8, open: o.open == null ? o.open : q(o.open, 16), gaze: o.gaze == null ? o.gaze : q(o.gaze, 10) };
  g.save(); g.translate(Math.round(o.x ?? 0), Math.round(o.y ?? 0));
  const r = sprite(g, `E|${lookKey(look)}|${JSON.stringify(oo)}`, [-w * 3, -w * 2, w * 3, w * 2], (cg) => eyeCloseUp(cg, look, oo));
  g.restore();
  return r;
}
export function bigHandC(g, look, o = {}) {
  if (!mtx(g)) return bigHand(g, look, o);
  const s = o.s ?? 10, oo = { ...o, x: 0, y: 0, squash: q(o.squash || 0, 12) };
  g.save(); g.translate(Math.round(o.x ?? 0), Math.round(o.y ?? 0));
  const r = sprite(g, `B|${lookKey(look)}|${JSON.stringify(oo)}`, [-30 * s, -30 * s, 30 * s, 45 * s], (cg) => bigHand(cg, look, oo));
  g.restore();
  return r;
}
