// anim/pose.js - the pose library (Agent 09). Two ways to pose an athlete, one vocabulary:
//
//   VISUAL   (default)  a render-time proxy: Object.create(p) with its own J/feet/lean/crouch, re-solved through the
//                       rig's own computeBody + arm IK. The athlete's real joints (gameplay) are never touched:
//                       a visual hand never steals, blocks or catches. ENGINE-MAP-VIEW.md 3.A.
//   GAMEPLAY (opts.gameplay)  a temporary per-instance wrapper of p.locomote / p.updateFeet that feeds the rig an
//                       ov with the pose's crouch, lean and hands: the real joints move (raised hands really block,
//                       a reach really reaches). Always restored: at the end, on clearPose, on clearAll (new game),
//                       on error, if the athlete goes down. ENGINE-MAP-VIEW.md 3.B.
//
//   pose(p, name, dur, opts) -> handle { stop(), get done }       dur: seconds at the pose (Infinity = until stopped)
//   clearPose(p, { immediate, gameplay }) / clearAll()
//   definePose(name, def)   def = { in, out, at(p, u, t, o, P) }  (react.js and Style agents add their own)
//
// Pose params P (body frame: f forward, r right, z up; hands relative to their own shoulder in ft x armScale, lean and
// feet in ft x kH; NaN = "not controlled"): see NEUTRAL below. Directional variants follow the athlete's facing by
// construction (everything is body frame); opts.dir (radians, world) or opts.at ({x,y,z} feet) aim the directional
// poses, opts.side (-1 left, 1 right; default the dominant hand) mirrors them.
//
// Clocks: a pose's time runs on SIM seconds by default (it freezes with the game); opts.clock = 'real' for poses
// inside a cinematic (the sim is frozen, the pose still plays). Gameplay poses always run on the substeps' h.
import { ik } from '../../mathx.js';
import { clamp, lerp, smooth } from './util.js';

const fwdX = (a) => Math.cos(a), fwdY = (a) => Math.sin(a);   // (called through Math: net/dmath.js replaces it) fwd(a) = (cos a, sin a); rgt(a) = (-sin a, cos a)

// ---------------------------------------------------------------- the param record
function makeParams() {
  return {
    crouch: NaN, lf: NaN, lr: NaN,                 // crouch 0..1; lean forward/right (ft x kH)
    twist: 0, nod: 0, turn: 0,                     // torso twist (rad), head nod 0..1, head turn (rad)
    drop: 0, lift: 0,                              // hips lowered (ft), whole body raised (ft, visual only)
    spin: 0,                                       // whole-body yaw added to the facing (rad, visual only): 360 dunks,
                                                   // a back turned to a defender (wrap it into -PI..PI: it is blended)
    wide: 0, wideArms: 0, speedMul: 1,             // stance widen (ft), arms-out body room (gameplay), speed cap
    sx: 0, sy: 0,                                  // (live cinematics) the whole body slid on the floor, world feet (visual only)
    jit: 0,                                        // a shudder: lean jitter amplitude (ft)
    hip: 0,                                        // (live cinematics, q14) the hips' own yaw (rad, visual only): the
                                                   // pelvis and knees turn over planted feet; shoulders are `twist`
    hair: { on: 0, x: 0, y: 0, z: 0 },             // (q14) hair / headwear-tail follow-through added to p.hair (world ft)
    hand: [hand(), hand()], foot: [foot(), foot()],// index 0 = left (-1), 1 = right (+1)
    wrist: [0, 0],
    // (vol III, A09) the drawn ball, body frame: f/r in ft x kH, z ft above the athlete's feet; hand -1/1 = the hand
    // that holds it (its IK target follows the ball, the ball sits in that hand by `grip`), 0 = free (a bounce)
    ball: { on: 0, f: 0, r: 0, z: 0, hand: 0, grip: 0, rot: 0, xa: 0, xk: NaN },
    // (q14) ball.rot = seam turn added to the ball's own spin (rad); xa/xk = a hand-off: the ball rides between the two
    // hands, xk 1 = in hand xa (world side), 0 = in the other hand (NaN = off; `hand` is the single-hand grip)
  };
}
function hand() { return { on: 0, f: 0, r: 0, z: 0, pole: 0 }; }     // pole: 0 auto, 1 out, 2 back, 3 down
function foot() { return { on: 0, f: 0, r: 0, z: 0 }; }             // z: the foot lifted (ft, visual only)
function resetParams(P) {
  P.crouch = NaN; P.lf = NaN; P.lr = NaN; P.twist = 0; P.nod = 0; P.turn = 0; P.drop = 0; P.lift = 0; P.spin = 0;
  P.wide = 0; P.wideArms = 0; P.speedMul = 1; P.jit = 0; P.sx = 0; P.sy = 0; P.hip = 0;
  P.hair.on = 0; P.hair.x = 0; P.hair.y = 0; P.hair.z = 0;
  for (let i = 0; i < 2; i++) { const h = P.hand[i]; h.on = 0; h.f = 0; h.r = 0; h.z = 0; h.pole = 0; const f = P.foot[i]; f.on = 0; f.f = 0; f.r = 0; f.z = 0; P.wrist[i] = 0; }
  const b = P.ball; b.on = 0; b.f = 0; b.r = 0; b.z = 0; b.hand = 0; b.grip = 0; b.rot = 0; b.xa = 0; b.xk = NaN;
}
// the drawn ball (vol III): B(P, f, r, z, hand, grip) puts it at a body-frame point (on = 1)
export function B(P, f, r, z, hand = 0, grip = 0) { const b = P.ball; b.on = 1; b.f = f; b.r = r; b.z = z; b.hand = hand; b.grip = grip; }
const si = (s) => (s > 0 ? 1 : 0);
// pose helpers (exported for definePose authors)
export function H(P, s, f, r, z, on = 1, pole = 0) { const h = P.hand[si(s)]; h.on = on; h.f = f; h.r = r; h.z = z; h.pole = pole; }
export function F(P, s, f, r, on = 1, z = 0) { const q = P.foot[si(s)]; q.on = on; q.f = f; q.r = r; q.z = z; }
// a world direction (radians) in the athlete's body frame: { f, r } (cos/sin of the relative angle)
const REL = { f: 0, r: 0 };
export function rel(p, ang) { const a = ang - (p.bodyFacing ?? p.facing ?? 0); REL.f = Math.cos(a); REL.r = Math.sin(a); return REL; }
// the opts' aim as a world angle: opts.dir, else toward opts.at, else facing
export function aimAngle(p, o) {
  if (o && Number.isFinite(o.dir)) return o.dir;
  if (o?.at) { const a = o.at.pos || o.at; return Math.atan2(a.y - p.pos.y, a.x - p.pos.x); }
  return p.bodyFacing ?? p.facing ?? 0;
}
export const sideOf = (p, o) => (o?.side === -1 || o?.side === 1 ? o.side : p.d?.hand === -1 ? -1 : 1);

// ---------------------------------------------------------------- the library
const DEFS = new Map();
export function definePose(name, def) { DEFS.set(name, { in: 0.09, out: 0.11, dur: 0.6, ...def }); }
export const poseNames = () => [...DEFS.keys()];
export const hasPose = (name) => DEFS.has(name);

// deep, weight forward, hands low and loaded: the beat before something explodes
definePose('anticipationCrouch', { in: 0.08, out: 0.1, dur: 0.35, at(p, u, t, o, P) {
  P.crouch = 0.95; P.lf = 0.55; P.lr = 0; P.nod = 0.25; P.wide = 0.18; P.jit = 0.02;
  for (const s of [-1, 1]) H(P, s, 0.85, s * 0.45, -1.85, 1, 3);
} });
// LOCK's barrier: arms high and wide, tall, planted
definePose('handsUpWide', { in: 0.12, out: 0.14, dur: 1.5, at(p, u, t, o, P) {
  P.crouch = 0.35; P.lf = -0.08; P.lr = 0; P.wide = 0.3; P.wideArms = 1;
  for (const s of [-1, 1]) H(P, s, 0.2, s * 1.05, 2.25, 1, 1);
} });
// one arm extended toward a point (opts.at) or a direction (opts.dir); the other back for balance
definePose('reachSteal', { in: 0.06, out: 0.12, dur: 0.32, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), s = o?.side === -1 || o?.side === 1 ? o.side : a.r >= 0 ? 1 : -1;
  const kA = p.d?.armScale || 1, reach = 2.45, z = o?.at && Number.isFinite(o.at.z) ? clamp((o.at.z - (p.J?.sh?.[s]?.z ?? 5)) / kA, -2.2, 1.2) : -0.9;
  const lunge = Math.sin(Math.min(1, t / 0.12) * Math.PI / 2);
  P.crouch = 0.65; P.lf = a.f * 0.75 * lunge; P.lr = a.r * 0.75 * lunge; P.twist = s * 0.35 * lunge; P.wide = 0.15;
  const hz = Math.sqrt(Math.max(0, reach * reach - z * z));
  H(P, s, a.f * hz, a.r * hz, z, 1, 2);
  H(P, -s, -0.45, -s * 0.7, -1.0, 1, 2);
} });
// shooting follow-through held (gooseneck), exaggerated
definePose('shootHold', { in: 0.07, out: 0.16, dur: 0.8, at(p, u, t, o, P) {
  const s = sideOf(p, o);
  P.crouch = 0.1; P.lf = -0.12; P.lr = 0; P.nod = 0;
  H(P, s, 0.75, s * 0.12, 2.05, 1, 3); H(P, -s, 0.55, -s * 0.28, 1.55, 1, 3);
  P.wrist[si(s)] = 1; P.wrist[si(-s)] = 0.4;
} });
// SNIPER: still, precise; the set point at the forehead, guide hand on the side, no wasted motion
definePose('calmShot', { in: 0.14, out: 0.14, dur: 1.0, at(p, u, t, o, P) {
  const s = sideOf(p, o);
  P.crouch = 0.22; P.lf = 0.02; P.lr = 0; P.nod = 0.1;
  H(P, s, 0.5, s * 0.12, 0.95, 1, 3); H(P, -s, 0.42, -s * 0.02, 0.8, 1, 1);
} });
// a hand to the face: the glasses push (two fingers at the bridge, a small lift), head dipped
definePose('glassesAdjust', { in: 0.16, out: 0.18, dur: 0.9, at(p, u, t, o, P) {
  const s = sideOf(p, o), push = Math.max(0, Math.sin(clamp((t - 0.25) / 0.35, 0, 1) * Math.PI)) * 0.12;
  P.crouch = 0.08; P.nod = 0.35 - push; P.turn = s * 0.1;
  H(P, s, 0.34, -s * 0.3, 1.6 + push, 1, 3);
  H(P, -s, 0.2, -s * 0.45, -1.7, 0.7, 0);
} });
// JACKPOT: low, loose, ball hand down by the floor, the other out; a bounce in the knees
definePose('lowBounce', { in: 0.1, out: 0.12, dur: 1.0, at(p, u, t, o, P) {
  const s = sideOf(p, o), b = Math.abs(Math.sin(t * 7.5));
  P.crouch = 0.9; P.lf = 0.38; P.lr = s * 0.1; P.wide = 0.32; P.twist = -s * 0.15;
  H(P, s, 0.5, s * 0.85, -2.35 + b * 0.35, 1, 2); H(P, -s, 0.85, -s * 0.35, -0.7, 1, 2);
} });
// FLASH: hard plant on the outside foot, the body thrown into the new direction (opts.dir / opts.at)
definePose('plantCut', { in: 0.04, out: 0.12, dur: 0.22, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), out = a.r >= 0 ? -1 : 1, k = Math.min(1, t / 0.05);
  P.crouch = 0.8; P.lf = a.f * 0.95 * k; P.lr = a.r * 0.95 * k; P.twist = (a.r >= 0 ? 0.4 : -0.4) * k; P.nod = 0.15;
  F(P, out, -a.f * 0.95, -a.r * 0.95 + out * 0.5, 1);                 // the plant: wide, opposite the new direction
  H(P, out, 0.7 * a.f + 0.3, -out * 0.2, -0.6, 1, 2);                  // outside arm drives across
  H(P, -out, -0.5, -out * 0.8, -1.0, 1, 2);
} });
// leaning into a dash (opts.dir): arms swept back, chest over the toes
definePose('lean', { in: 0.06, out: 0.1, dur: 0.3, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o));
  P.crouch = 0.55; P.lf = a.f * 0.85; P.lr = a.r * 0.85; P.nod = 0.2;
  for (const s of [-1, 1]) H(P, s, -0.6 - a.f * 0.3, s * 0.45 - a.r * 0.4, -1.35, 1, 2);
} });
// the awakening stance: fists clenched at the hips, elbows out, head down, a building tremble
definePose('gatherPower', { in: 0.2, out: 0.2, dur: 1.2, at(p, u, t, o, P) {
  P.crouch = 0.45; P.lf = 0.08; P.lr = 0; P.nod = 0.9; P.wide = 0.25; P.jit = 0.015 + Math.min(1, t / 1.2) * 0.04;
  for (const s of [-1, 1]) H(P, s, 0.2, s * 0.8, -1.45, 1, 1);
} });
// a fist to the sky, the other pumped at the chest
definePose('victory', { in: 0.1, out: 0.18, dur: 1.0, at(p, u, t, o, P) {
  const s = sideOf(p, o), pump = Math.max(0, Math.sin(Math.min(1, t / 0.25) * Math.PI)) * 0.25;
  P.crouch = 0.12; P.lf = -0.15; P.lr = 0; P.nod = 0;
  H(P, s, 0.1, s * 0.3, 2.1 + pump, 1, 3); H(P, -s, 0.45, -s * 0.2, -0.75 + pump, 1, 2);
} });
// pointing (opts.at / opts.dir), the other hand on the hip
definePose('point', { in: 0.08, out: 0.14, dur: 0.9, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), s = o?.side === -1 || o?.side === 1 ? o.side : a.r >= 0 ? 1 : -1;
  P.crouch = 0.1; P.lf = a.f * 0.1; P.lr = a.r * 0.1; P.twist = s * 0.3;
  H(P, s, a.f * 2.35, a.r * 2.35, 0.35, 1, 3); H(P, -s, -0.2, -s * 0.65, -1.45, 1, 1);
} });

// ---------------------------------------------------------------- runs
// one visual and one gameplay run per athlete; a new pose of the same kind cross-blends from the old one
const VIS = new Map(), GAME = new Map();
let simNowFrame = 0;

function newRun(p, name, dur, o, gameplay) {
  const def = DEFS.get(name);
  if (!def) throw new Error(`anim pose: unknown pose '${name}'`);
  return {
    p, def, name, o: o || {}, gameplay, t: 0, dur: Number.isFinite(dur) || dur === Infinity ? dur : def.dur,
    tin: o?.in ?? def.in, tout: o?.out ?? def.out, clock: gameplay ? 'sim' : o?.clock || 'sim',
    outT: -1, outFrom: 1, w: 0, done: false, prev: null, P: makeParams(), O: makeParams(), err: 0,
    onEnd: o?.onEnd || null,
  };
}
// the weight now (ease in, hold, ease out)
function weight(R) {
  if (R.outT >= 0) return R.outFrom * (1 - smooth(R.tout > 0 ? R.outT / R.tout : 1));
  return R.tin > 0 ? smooth(R.t / R.tin) : 1;
}
function startOut(R) { if (R.outT < 0) { R.outFrom = weight(R); R.outT = 0; } }
function advance(R, dt) {
  if (R.done) return;
  if (R.outT >= 0) { R.outT += dt; if (R.outT >= R.tout) finish(R); }
  else { R.t += dt; if (R.t >= R.dur) startOut(R); }
  R.w = weight(R);
  if (R.prev) { advance(R.prev, dt); if (R.prev.done) R.prev = null; }
}
function finish(R) {
  if (R.done) return;
  R.done = true; R.w = 0;
  if (R.gameplay) unwrap(R);
  const map = R.gameplay ? GAME : VIS;
  if (map.get(R.p) === R) map.delete(R.p);
  if (R.onEnd) { const f = R.onEnd; R.onEnd = null; try { f(R.p); } catch (e) { report(e); } }
}
const report = (e) => { try { (globalThis.__reportError || console.error)(e, 'anim'); } catch { /* (nothing more to do) */ } };

// evaluate a run (and the run it is replacing) into O, starting from the athlete's own state
function evalRun(R, O) {
  if (R.prev && !R.prev.done) evalRun(R.prev, O);
  const P = R.P, p = R.p;
  resetParams(P);
  const u = R.dur === Infinity ? 0 : clamp(R.t / Math.max(1e-6, R.dur), 0, 1);
  try {
    R.def.at(p, u, R.t, R.o, P, R);
    // any pose: opts.lift (ft, or fn(u, t) -> ft) raises the body (artificial elevation; the shadow stays on the
    // floor), opts.spin (rad, or fn(u, t)) turns it (both visual only)
    const ol = R.o.lift, os = R.o.spin;
    if (ol) P.lift += typeof ol === 'function' ? ol(u, R.t) : ol;
    if (os) P.spin += typeof os === 'function' ? os(u, R.t) : os;
  } catch (e) { if (R.err++ === 0) report(e); finish(R); return; }
  const w = R.w;
  if (w <= 0) return;
  if (!Number.isNaN(P.crouch)) O.crouch = lerp(O.crouch, P.crouch, w);
  if (!Number.isNaN(P.lf)) O.lf = lerp(O.lf, P.lf, w);
  if (!Number.isNaN(P.lr)) O.lr = lerp(O.lr, P.lr, w);
  O.twist = lerp(O.twist, P.twist, w); O.nod = lerp(O.nod, P.nod, w); O.turn = lerp(O.turn, P.turn, w);
  O.drop = lerp(O.drop, P.drop, w); O.lift = lerp(O.lift, P.lift, w); O.wide = lerp(O.wide, P.wide, w); O.spin = lerp(O.spin, P.spin, w);
  O.wideArms = lerp(O.wideArms, P.wideArms, w); O.speedMul = lerp(O.speedMul, P.speedMul, w); O.jit = lerp(O.jit, P.jit, w);
  O.sx = lerp(O.sx, P.sx, w); O.sy = lerp(O.sy, P.sy, w); O.hip = lerp(O.hip, P.hip, w);
  if (P.hair.on > 0) { const a = O.hair, b = P.hair; a.x = lerp(a.x, b.x, w); a.y = lerp(a.y, b.y, w); a.z = lerp(a.z, b.z, w); a.on = Math.max(a.on, b.on * w); }
  for (let i = 0; i < 2; i++) {
    const a = O.hand[i], b = P.hand[i];
    if (b.on > 0) {
      if (a.on <= 0) { a.f = b.f; a.r = b.r; a.z = b.z; a.pole = b.pole; a.on = b.on * w; }
      else { a.f = lerp(a.f, b.f, w); a.r = lerp(a.r, b.r, w); a.z = lerp(a.z, b.z, w); a.on = lerp(a.on, b.on, w); if (w > 0.5) a.pole = b.pole; }
    } else a.on = lerp(a.on, 0, w);
    const fa = O.foot[i], fb = P.foot[i];
    if (fb.on > 0) {
      if (fa.on <= 0) { fa.f = fb.f; fa.r = fb.r; fa.z = fb.z; fa.on = fb.on * w; }
      else { fa.f = lerp(fa.f, fb.f, w); fa.r = lerp(fa.r, fb.r, w); fa.z = lerp(fa.z, fb.z, w); fa.on = lerp(fa.on, fb.on, w); }
    } else fa.on = lerp(fa.on, 0, w);
    O.wrist[i] = lerp(O.wrist[i], P.wrist[i], w);
  }
  const ba = O.ball, bb = P.ball;
  if (bb.on > 0) {
    if (ba.on <= 0) { ba.f = bb.f; ba.r = bb.r; ba.z = bb.z; ba.hand = bb.hand; ba.grip = bb.grip; ba.on = bb.on * w; ba.rot = bb.rot * w; ba.xa = bb.xa; ba.xk = bb.xk; }
    else { ba.f = lerp(ba.f, bb.f, w); ba.r = lerp(ba.r, bb.r, w); ba.z = lerp(ba.z, bb.z, w); ba.grip = lerp(ba.grip, bb.grip, w); ba.on = lerp(ba.on, bb.on, w); ba.rot = lerp(ba.rot, bb.rot, w); if (w > 0.5) { ba.hand = bb.hand; ba.xa = bb.xa; ba.xk = bb.xk; } }
  } else ba.on = lerp(ba.on, 0, w);
}
// the base: the athlete as the engine left it
function baseParams(p, O) {
  resetParams(O);
  const kH = p.d?.kH || 1, a = p.bodyFacing ?? p.facing ?? 0, L = p.lean || { x: 0, y: 0 };
  O.crouch = p.crouch || 0;
  O.lf = (L.x * fwdX(a) + L.y * fwdY(a)) / kH;
  O.lr = (L.x * -Math.sin(a) + L.y * Math.cos(a)) / kH;
  O.wrist[0] = p.wrist?.[-1] || 0; O.wrist[1] = p.wrist?.[1] || 0;
}

// ---------------------------------------------------------------- public: pose / clear
export function pose(p, name, dur, opts = {}) {
  if (!p) return null;
  const gameplay = !!opts.gameplay, map = gameplay ? GAME : VIS;
  const R = newRun(p, name, dur, opts, gameplay);
  const old = map.get(p);
  if (old && !old.done) {
    startOut(old); old.tout = Math.max(0.04, R.tin); R.prev = old; old.prev = null;
    if (gameplay) { R.wrap = old.wrap; old.wrap = null; if (R.wrap) R.wrap.R = R; }
  }
  if (gameplay && !R.wrap) wrap(R);
  map.set(p, R);
  return {
    stop: (immediate) => { if (immediate) finish(R); else startOut(R); },
    get done() { return R.done; }, get w() { return R.w; }, run: R,
  };
}
export function clearPose(p, { immediate = false, gameplay = null } = {}) {
  for (const map of gameplay === true ? [GAME] : gameplay === false ? [VIS] : [VIS, GAME]) {
    const R = map.get(p);
    if (!R) continue;
    if (immediate) { if (R.prev) finish(R.prev); finish(R); } else startOut(R);
  }
}
// every pose off at once, wrappers restored (a new game, a page reset, an error)
export function clearAll() {
  for (const R of [...GAME.values(), ...VIS.values()]) { if (R.prev) finish(R.prev); finish(R); }
  GAME.clear(); VIS.clear();
}
export const posing = (p) => !!(VIS.get(p) || GAME.get(p));
export const currentPose = (p, gameplay = false) => (gameplay ? GAME : VIS).get(p)?.name || null;

// ---------------------------------------------------------------- the frame tick (index.js calls it from hooks.frame)
// visual runs advance on sim or real time; gameplay runs advance inside their wrapper (substeps), here only the
// safety checks run (the athlete left the world, the wrapper was never called again).
export function tickPoses(dt, sdt, athletes) {
  simNowFrame++;
  for (const R of VIS.values()) {
    if (athletes && !athletes.includes(R.p)) { finish(R); continue; }
    advance(R, R.clock === 'real' ? dt : sdt);
  }
  for (const R of GAME.values()) {
    if (athletes && !athletes.includes(R.p)) { finish(R); continue; }
    if (R.p.down && !R.o.keepDown) finish(R);
  }
}

// ---------------------------------------------------------------- GAMEPLAY: the locomote/updateFeet wrapper
function wrap(R) {
  const p = R.p, proto = Object.getPrototypeOf(p);
  const W = { R, ownLoco: Object.prototype.hasOwnProperty.call(p, 'locomote') ? p.locomote : null, ownFeet: Object.prototype.hasOwnProperty.call(p, 'updateFeet') ? p.updateFeet : null, buf: {}, hands: { '-1': { x: 0, y: 0, z: 0 }, 1: { x: 0, y: 0, z: 0 } }, hobj: { '-1': undefined, 1: undefined }, wrist: { '-1': 0, 1: 0 }, lean: { f: 0, r: 0 }, live: true };
  const baseLoco = W.ownLoco || proto.locomote, baseFeet = W.ownFeet || proto.updateFeet;
  W.loco = function (dt, input, ov) {
    const R2 = W.R;
    if (!W.live || !R2 || R2.done || this.down || (this.move && !R2.o.overMoves)) {
      if (R2 && !R2.done && W.live) { if (this.down && !R2.o.keepDown) { finish(R2); } else if (!this.down) advance(R2, dt); }
      return baseLoco.call(this, dt, input, ov);
    }
    let o = ov;
    try { advance(R2, dt); if (!R2.done) o = gameplayOv(R2, ov, W); }
    catch (e) { report(e); finish(R2); o = ov; }
    this.ov = o;
    // (update() smooths wideArms from ov BEFORE locomote: a pose's arms-out room is applied here)
    if (o.wideArms > (this.wideArms || 0)) this.wideArms = o.wideArms;
    return baseLoco.call(this, dt, input, o);
  };
  W.feet = function (dt, ov) { return baseFeet.call(this, dt, W.live ? this.ov : ov); };
  p.locomote = W.loco; p.updateFeet = W.feet;
  R.wrap = W;
}
function unwrap(R) {
  const W = R.wrap; if (!W) return;
  R.wrap = null; W.live = false;
  const p = R.p;
  // restore exactly what was there (if someone wrapped on top of us, our wrapper stays as a pass-through)
  if (p.locomote === W.loco) { if (W.ownLoco) p.locomote = W.ownLoco; else delete p.locomote; }
  if (p.updateFeet === W.feet) { if (W.ownFeet) p.updateFeet = W.ownFeet; else delete p.updateFeet; }
}
// the rig's ov with the pose on top (a reused buffer: the rig's own ov objects are never mutated)
function gameplayOv(R, ov, W) {
  const p = R.p, O = R.O, buf = W.buf, w = R.w;
  baseParams(p, O); O.crouch = ov.crouch ?? p.crouch ?? 0;
  evalRun(R, O);
  for (const k in buf) buf[k] = undefined;
  Object.assign(buf, ov);
  if (!Number.isNaN(R.P.crouch)) buf.crouch = clamp(O.crouch, 0, 1);
  // ov.lean is ADDED to the rig's own lean target (kH units): only the pose's share goes in
  W.lean.f = (ov.lean?.f || 0) + (Number.isNaN(R.P.lf) ? 0 : R.P.lf * w);
  W.lean.r = (ov.lean?.r || 0) + (Number.isNaN(R.P.lr) ? 0 : R.P.lr * w);
  if (O.jit) { W.lean.f += Math.sin(R.t * 53) * O.jit * 4; W.lean.r += Math.sin(R.t * 41 + 1) * O.jit * 4; }
  buf.lean = W.lean;
  if (O.twist) buf.torsoTwist = (ov.torsoTwist || 0) + O.twist;
  if (O.nod > (ov.nod || 0)) buf.nod = O.nod;
  if (O.wide) buf.stanceWide = (ov.stanceWide || 0) + O.wide;
  if (O.wideArms > (ov.wideArms || 0)) buf.wideArms = O.wideArms;
  if (O.speedMul < 1) buf.speedMul = Math.min(ov.speedMul ?? 1, O.speedMul);
  if (R.o.speedMul != null) buf.speedMul = Math.min(buf.speedMul ?? 1, R.o.speedMul * w + (1 - w));
  // hands: world targets from the current shoulders (last substep's), only while the pose holds (on the way out the
  // engine's own targets take them back at its own rate); the ball's hand stays the engine's unless opts.ballHands
  // (moving it off the ball can lose it: ballctl.js)
  const J = p.J;
  if (J?.sh && R.outT < 0) {
    const ta = (p.torsoAng ?? p.facing) + O.twist, tfx = fwdX(ta), tfy = fwdY(ta), kA = p.d?.armScale || 1;
    const ballSide = p.ball && !R.o.ballHands ? ballHandSide(p) : 0, HO = W.hobj;
    let set = false;
    HO[-1] = ov.hands?.[-1]; HO[1] = ov.hands?.[1];
    for (const s of [-1, 1]) {
      const h = O.hand[si(s)];
      if (h.on < 0.02 || s === ballSide) continue;
      const sh = J.sh[s], T = W.hands[s];
      T.x = sh.x + (tfx * h.f - tfy * h.r) * kA; T.y = sh.y + (tfy * h.f + tfx * h.r) * kA; T.z = sh.z + h.z * kA;
      HO[s] = T; set = true;
    }
    if (set) { buf.hands = HO; buf.handK = R.o.handK ?? clamp(3 / Math.max(0.03, R.tin), 10, 40); }
  }
  if (O.wrist[0] || O.wrist[1]) { W.wrist[-1] = O.wrist[0]; W.wrist[1] = O.wrist[1]; buf.wrist = W.wrist; }
  return buf;
}
function ballHandSide(p) {
  const b = p.ball, J = p.J; if (!b || !J?.hand) return 0;
  const d = (s) => { const h = J.hand[s]; return h ? (h.x - b.x) ** 2 + (h.y - b.y) ** 2 + (h.z - b.z) ** 2 : 99; };
  const l = d(-1), r = d(1);
  return Math.min(l, r) > 1.7 ? 0 : l < r ? -1 : 1;
}

// (q14) where a posed foot stands (world ft) for params P on athlete p: the same placement the proxy below gives it
// (the real foot slid, widened, pulled to the pose's plant and turned by the spin), with no proxy and no state, so a
// cinematic can date and place its foot contacts from its tracks. side -1 / 1. Returns out { x, y, z } or null.
export function poseFoot(p, P, side, out = { x: 0, y: 0, z: 0 }) {
  const a = p?.feet?.find((f) => f.side === side) || p?.feet?.[side > 0 ? 1 : 0]; if (!a) return null;
  const kH = p.d?.kH || 1, spin = P.spin || 0, bf = (p.bodyFacing ?? p.facing ?? 0) + spin, fx = fwdX(bf), fy = fwdY(bf), rx = -fy, ry = fx;
  const sx = P.sx || 0, sy = P.sy || 0, PX0 = p.pos.x + sx, PY0 = p.pos.y + sy;
  let x = a.x + sx, y = a.y + sy, z = (a.z || 0) + (P.lift || 0);
  if (spin) { const cs = Math.cos(spin), sn = Math.sin(spin), dx = x - PX0, dy = y - PY0; x = PX0 + dx * cs - dy * sn; y = PY0 + dx * sn + dy * cs; }
  if (P.wide) { x += rx * a.side * P.wide * 0.5; y += ry * a.side * P.wide * 0.5; }
  const ft = P.foot[si(a.side)];
  if (ft.on > 0.001) { x = lerp(x, PX0 + (fx * ft.f + rx * ft.r) * kH, ft.on); y = lerp(y, PY0 + (fy * ft.f + ry * ft.r) * kH, ft.on); if (ft.z) z += ft.z * ft.on; }
  out.x = x; out.y = y; out.z = z; return out;
}
export const newParams = makeParams;

// ---------------------------------------------------------------- VISUAL: the render-time proxy
// rigFor(p) -> the athlete itself, or a proxy wearing the visual pose (rebuilt once per rendered frame)
const PX = new WeakMap();
let frameStamp = 0;
export function beginRenderFrame() { frameStamp++; }
export function rigFor(p) {
  const R = VIS.get(p);
  if (!R || R.done || R.w <= 0 && !(R.prev && R.prev.w > 0)) return p;
  if (p.down || p.hangState || p.ov?.sit || p.ov?.ride || !p.J?.sh || !p.J.hand || !p.feet) return p;
  let X = PX.get(p);
  if (!X) { X = makeProxy(p); PX.set(p, X); }
  if (X.stamp === frameStamp) return X.q;
  X.stamp = frameStamp;
  try { solveProxy(p, R, X); } catch (e) { if (R.err++ === 0) report(e); finish(R); return p; }
  return X.q;
}
export function rigsFor(list, out) {
  out = out || [];
  out.length = 0;
  for (let i = 0; i < list.length; i++) out.push(rigFor(list[i]));
  return out;
}
function makeProxy(p) {
  const q = Object.create(p);
  const X = { q, stamp: -1, J: {}, feet: [], lean: { x: 0, y: 0 }, pos: { x: 0, y: 0 }, ov: { nod: 0, down: null, shrug: null }, down: { z: 0 }, elbow: {}, hand: {}, ball: null, ballOf: null, wrist: { '-1': 0, 1: 0 }, O: makeParams() };
  q.J = X.J; q.lean = X.lean; q.ov = X.ov; q.feet = X.feet; q.__animProxy = true; q.__animReal = p;
  return X;
}
function solveProxy(p, R, X) {
  const q = X.q, d = p.d, O = X.O, kH = d.kH || 1, kA = d.armScale || 1;
  baseParams(p, O);
  evalRun(R, O);
  // body: facing, lean, crouch, nod, hips
  const spin = O.spin || 0, bf = (p.bodyFacing ?? p.facing) + spin, fx = fwdX(bf), fy = fwdY(bf), rx = -fy, ry = fx;
  // (q14) the hips' own yaw turns the pelvis and the knees over the feet; the feet, the stance and the arms keep bf
  const hip = O.hip || 0;
  if (spin || hip) { q.bodyFacing = bf + hip; if (spin) q.facing = (p.facing ?? 0) + spin; else if (Object.prototype.hasOwnProperty.call(q, 'facing')) delete q.facing; }
  else { if (Object.prototype.hasOwnProperty.call(q, 'bodyFacing')) delete q.bodyFacing; if (Object.prototype.hasOwnProperty.call(q, 'facing')) delete q.facing; }
  // (q14) hair follow-through: the engine's own lag spring plus the pose's (read by the puppet's hair and headwear tails)
  if (O.hair.on > 0.001) { const h0 = p.hair, H2 = X.hair || (X.hair = { x: 0, y: 0, z: 0 }); H2.x = (h0?.x || 0) + O.hair.x; H2.y = (h0?.y || 0) + O.hair.y; H2.z = (h0?.z || 0) + O.hair.z; q.hair = H2; }
  else if (Object.prototype.hasOwnProperty.call(q, 'hair')) delete q.hair;
  // (live cinematics) the body slid on the floor: the proxy stands on its own point (the athlete never moves)
  const sx = O.sx || 0, sy = O.sy || 0, slid = sx !== 0 || sy !== 0, PX0 = p.pos.x + sx, PY0 = p.pos.y + sy;
  if (slid) { X.pos.x = PX0; X.pos.y = PY0; q.pos = X.pos; } else if (Object.prototype.hasOwnProperty.call(q, 'pos')) delete q.pos;
  const t = R.t + (R.outT > 0 ? R.outT : 0);
  let lf = O.lf, lr = O.lr;
  if (O.jit) { lf += Math.sin(t * 53) * O.jit; lr += Math.sin(t * 41 + 1) * O.jit; }
  X.lean.x = (fx * lf + rx * lr) * kH; X.lean.y = (fy * lf + ry * lr) * kH;
  q.crouch = clamp(O.crouch, 0, 1);
  const bf0 = p.bodyFacing ?? p.facing;
  q.torsoAng = (p.torsoAng ?? bf0) + spin + O.twist; q.headAng = (p.headAng ?? bf0) + spin + O.turn;
  q.z = (p.z || 0) + O.lift;
  X.ov.nod = Math.max(p.ov?.nod || 0, O.nod);
  X.ov.shrug = p.ov?.shrug || null;
  if (O.drop > 0.001) { X.down.z = (p.z || 0) + (p.baseZ || 0) + d.hipZ * (1 - 0.26 * q.crouch) - O.drop; X.ov.down = X.down; } else X.ov.down = null;
  if (O.drop > 0.3) { KNEE.x = fx; KNEE.y = fy; KNEE.z = 0.7; X.ov.kneeHint = KNEE; } else X.ov.kneeHint = undefined;
  // feet: copies of the real ones, moved toward the pose's plants
  const F2 = X.feet;
  for (let i = 0; i < p.feet.length; i++) {
    const a = p.feet[i];
    let b = F2[i]; if (!b) { b = F2[i] = {}; }
    b.side = a.side; b.x = a.x + sx; b.y = a.y + sy; b.z = (a.z || 0) + O.lift; b.yaw = a.yaw; b.planted = a.planted; b.stepping = a.stepping; b.t = a.t;
    if (spin) { const cs = Math.cos(spin), sn = Math.sin(spin), dx = b.x - PX0, dy = b.y - PY0; b.x = PX0 + dx * cs - dy * sn; b.y = PY0 + dx * sn + dy * cs; b.yaw = (b.yaw ?? 0) + spin; }
    const ft = O.foot[si(a.side)];
    if (O.wide) { b.x += rx * a.side * O.wide * 0.5; b.y += ry * a.side * O.wide * 0.5; }
    if (ft.on > 0.001) {
      const tx = PX0 + (fx * ft.f + rx * ft.r) * kH, ty = PY0 + (fy * ft.f + ry * ft.r) * kH;
      b.x = lerp(b.x, tx, ft.on); b.y = lerp(b.y, ty, ft.on); b.stepping = ft.on > 0.5 ? false : b.stepping;
      if (ft.z) b.z += ft.z * ft.on;
    }
  }
  F2.length = p.feet.length;
  // the rig's own body solve on the proxy (it writes q.J, reads q.feet / q.lean / q.crouch / q.ov)
  Object.getPrototypeOf(p).computeBody.call(q);
  // arms: the real hand carried along with its shoulder, then pulled to the pose's target, IK from the new shoulder
  const J = X.J, rJ = p.J, ta = q.torsoAng, tfx = fwdX(ta), tfy = fwdY(ta);
  J.elbow = X.elbow; J.hand = X.hand;
  // (vol III) the drawn ball's world point, when the pose places it
  const OB = O.ball, ballOn = p.ball && OB.on > 0.001;
  if (ballOn) { BW.x = PX0 + (fx * OB.f + rx * OB.r) * kH; BW.y = PY0 + (fy * OB.f + ry * OB.r) * kH; BW.z = (q.z || 0) + OB.z * kH; }
  for (const s of [-1, 1]) {
    const h = O.hand[si(s)], sh = J.sh[s], rs = rJ.sh[s], rh = rJ.hand[s];
    let x = rh.x + (sh.x - rs.x), y = rh.y + (sh.y - rs.y), z = rh.z + (sh.z - rs.z);
    if (h.on > 0.001) {
      const px = sh.x + (tfx * h.f - tfy * h.r) * kA, py = sh.y + (tfy * h.f + tfx * h.r) * kA, pz = sh.z + h.z * kA;
      x = lerp(x, px, h.on); y = lerp(y, py, h.on); z = lerp(z, pz, h.on);
    }
    if (ballOn && OB.hand === s && OB.grip > 0.001) { const k = OB.on * OB.grip; x = lerp(x, BW.x, k); y = lerp(y, BW.y, k); z = lerp(z, BW.z + BALL_UP, k); }
    const above = z > sh.z - 0.2, pole = POLE;
    if (h.on > 0.5 && h.pole === 1) { pole.x = -tfy * s * 1; pole.y = tfx * s * 1; pole.z = -0.5; }
    else if (h.on > 0.5 && h.pole === 2) { pole.x = -tfx * 0.8 - tfy * s * 0.3; pole.y = -tfy * 0.8 + tfx * s * 0.3; pole.z = -0.4; }
    else if (h.on > 0.5 && h.pole === 3) { pole.x = -tfy * s * 0.35 - tfx * 0.2; pole.y = tfx * s * 0.35 - tfy * 0.2; pole.z = -1; }
    else if (above) { pole.x = -tfx * 0.3; pole.y = -tfy * 0.3; pole.z = -1; }
    else { pole.x = -tfy * s * 0.3 - tfx * 0.7; pole.y = tfx * s * 0.3 - tfy * 0.7; pole.z = -0.6; }
    TGT.x = x; TGT.y = y; TGT.z = z;
    const sol = ik(sh, TGT, d.upperArm, d.foreArm, pole);
    X.elbow[s] = sol.mid; X.hand[s] = sol.end;
  }
  X.wrist['-1'] = O.wrist[0]; X.wrist[1] = O.wrist[1];
  q.wrist = O.wrist[0] || O.wrist[1] ? X.wrist : p.wrist;
  // the held ball goes with the hand that holds it (vol III: or where the pose puts it, in the gripping hand)
  if (X.ball && Object.prototype.hasOwnProperty.call(X.ball, 'spin')) delete X.ball.spin;   // (q14: a turn is per frame)
  if (ballOn) {
    const b = p.ball;
    if (X.ballOf !== b) { X.ball = Object.create(b); X.ballOf = b; }
    let x = BW.x, y = BW.y, z = BW.z;
    if (OB.hand && OB.grip > 0.001) { const nh = X.hand[OB.hand], k = OB.grip; x = lerp(x, nh.x, k); y = lerp(y, nh.y, k); z = lerp(z, nh.z - BALL_UP, k); }
    else if (OB.xa && OB.grip > 0.001 && OB.xk === OB.xk) {         // (q14) a hand-off: between the two palms
      const ha = X.hand[OB.xa], hb = X.hand[-OB.xa], u = clamp(OB.xk, 0, 1), k = OB.grip;
      x = lerp(x, lerp(hb.x, ha.x, u), k); y = lerp(y, lerp(hb.y, ha.y, u), k); z = lerp(z, lerp(hb.z, ha.z, u) - BALL_UP, k);
    }
    // (blended with the engine's own ball by `on`: a pose easing in or out slides the ball, it never jumps)
    const s0 = ballHandSide(p), fx0 = s0 ? b.x + X.hand[s0].x - rJ.hand[s0].x : b.x, fy0 = s0 ? b.y + X.hand[s0].y - rJ.hand[s0].y : b.y, fz0 = s0 ? b.z + X.hand[s0].z - rJ.hand[s0].z : b.z;
    X.ball.x = lerp(fx0, x, OB.on); X.ball.y = lerp(fy0, y, OB.on); X.ball.z = Math.max(0.4, lerp(fz0, z, OB.on));
    if (OB.rot) X.ball.spin = (b.spin || 0) + OB.rot;
    q.ball = X.ball;
  } else if (p.ball) {
    const b = p.ball, s = ballHandSide(p);
    if (s) {
      if (X.ballOf !== b) { X.ball = Object.create(b); X.ballOf = b; }
      const nh = X.hand[s], oh = rJ.hand[s];
      X.ball.x = b.x + nh.x - oh.x; X.ball.y = b.y + nh.y - oh.y; X.ball.z = b.z + nh.z - oh.z;
      q.ball = X.ball;
    } else if (slid) {
      if (X.ballOf !== b) { X.ball = Object.create(b); X.ballOf = b; }
      X.ball.x = b.x + sx; X.ball.y = b.y + sy; X.ball.z = b.z; q.ball = X.ball;
    } else q.ball = b;
  } else q.ball = null;
}
const POLE = { x: 0, y: 0, z: 0 }, TGT = { x: 0, y: 0, z: 0 }, KNEE = { x: 0, y: 0, z: 0 }, BW = { x: 0, y: 0, z: 0 };
const BALL_UP = 0.42;                 // ft: the palm sits this far above the ball's centre (a dribble, a carry)

// (tests and the lab) the live runs
export const _runs = { VIS, GAME };
