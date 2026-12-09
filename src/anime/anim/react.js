// anim/react.js - reaction choreography for the athlete on the receiving end (Agent 09).
//
// Every reaction is driven by an explicit call; the GAMEPLAY duration always comes from the caller (core/ owns the
// stun as a status; this file only shows it). Visual reactions are visual poses (pose.js: a render-time proxy, the
// real joints untouched). The only gameplay writes here are the engine's own fall (ankleBreak with gameplay: true)
// and getting a downed athlete up early (getUp with gameplay: true) - both only when the caller says so.
//
//   stumble(p, dur, { dir })            a standing wobble: sway away from the source, arms out for balance, a step
//   ankleBreak(p, { gameplay, dir, dur })  gameplay: the engine's p.fall(dir) for ~dur s total (fall + down + up);
//                                       visual: a stagger - a foot slides out, the hips drop, arms flail, back up
//   stunned(p, dur, { marks })          a dizzy loop: torso circles, head lolls, arms loose and out; body readable
//   flinch(p, { dir, dur })             a quick recoil away from dir, hands to the face
//   resist(p, { dir, dur })             bracing INTO dir as an effect breaks on them (LOCK's Unbreakable): deep wide
//                                       stance, forearms crossed, a shudder that settles
//   getUp(p, { gameplay, dur })         gameplay: a downed athlete starts getting up now; visual: rise from a
//                                       crouch, hands off the knees, a shake-off
//   reactMarks(p)                       what drawMarks shows over this athlete (the dizzy stars), or null
// dir: radians (world), or { x, y } a point (e.g. the attacker): "the direction the push goes" for stumble/
// ankleBreak/flinch, "where the force comes from" for resist.
import { definePose, pose, clearPose, H, F, rel } from './pose.js';
import { clamp, smooth } from './util.js';

const angOf = (p, dir, away) => {
  if (Number.isFinite(dir)) return dir;
  if (dir && (dir.pos || Number.isFinite(dir.x))) { const a = dir.pos || dir; const ang = Math.atan2(a.y - p.pos.y, a.x - p.pos.x); return away ? ang + Math.PI : ang; }
  return (p.bodyFacing ?? p.facing ?? 0) + Math.PI;
};

// ---------------------------------------------------------------- the reaction poses
definePose('r.stumble', { in: 0.05, out: 0.2, dur: 0.7, at(p, u, t, o, P) {
  const a = rel(p, o.ang), k = Math.exp(-t * 3.2), sw = Math.sin(t * 13) * k, back = Math.sin(t * 7 + 0.6) * 0.5 * k;
  P.crouch = 0.5; P.lf = a.f * (0.55 * k + sw * 0.35) - a.r * back * 0.3; P.lr = a.r * (0.55 * k + sw * 0.35) + a.f * back * 0.3;
  P.turn = sw * 0.35; P.nod = 0.2; P.wide = 0.2 + 0.2 * k;
  for (const s of [-1, 1]) H(P, s, 0.2 + s * sw * 0.3, s * 1.45, -0.1 + (s > 0 ? sw : -sw) * 0.6, 1, 1);
  const out = a.r >= 0 ? 1 : -1;                                            // a catch step toward the push
  F(P, out, a.f * 0.8 * k, a.r * 0.8 * k + out * 0.45, k);
} });
definePose('r.ankle', { in: 0.03, out: 0.25, dur: 1.1, at(p, u, t, o, P) {
  const a = rel(p, o.ang), out = a.r >= 0 ? 1 : -1;
  // 0-0.18 s: the foot goes, hips drop, arms fly up; 0.18-0.6: sat low, reaching for the floor; then back up
  const go = smooth(t / 0.18), up = smooth((t - 0.6) / Math.max(0.2, o.dur - 0.6)), k = go * (1 - up);
  P.crouch = 0.5 + 0.5 * k; P.drop = 1.25 * k; P.lf = a.f * 0.9 * k - 0.15; P.lr = a.r * 0.9 * k;
  P.twist = out * 0.5 * k; P.turn = -out * 0.4 * k; P.nod = 0.1 + 0.3 * (1 - go);
  F(P, out, a.f * 1.6 * k, a.r * 1.6 * k + out * 0.4, k);
  F(P, -out, -a.f * 0.3 * k, -out * 0.55, 0.6 * k);
  const fl = Math.sin(t * 16) * (1 - go * 0.6);
  H(P, out, 0.3 + a.f * 0.8, out * 1.3, 1.3 * (1 - up) + fl * 0.3 - 0.8 * up, 1, 1);
  H(P, -out, a.f * 1.1 * k + 0.2, -out * 0.9, -1.6 * k + 0.6 * (1 - k) - fl * 0.2, 1, 3);
} });
definePose('r.stunned', { in: 0.15, out: 0.25, dur: 2, at(p, u, t, o, P) {
  const c = Math.cos(t * 4.2), s2 = Math.sin(t * 4.2), drunk = Math.sin(t * 1.7) * 0.5;
  P.crouch = 0.5 + Math.sin(t * 2.1) * 0.08; P.lf = c * 0.32 + 0.05; P.lr = s2 * 0.32; P.twist = s2 * 0.18;
  P.nod = 0.45 + c * 0.2; P.turn = drunk; P.wide = 0.3;
  for (const s of [-1, 1]) H(P, s, 0.25 + c * 0.15 * s, s * (0.95 + s2 * 0.15 * s), -1.55 + (s > 0 ? c : s2) * 0.12, 1, 1);
} });
definePose('r.flinch', { in: 0.035, out: 0.16, dur: 0.22, at(p, u, t, o, P) {
  const a = rel(p, o.ang), k = Math.exp(-t * 6), side = a.r >= 0 ? 1 : -1;
  P.crouch = 0.45; P.lf = a.f * 0.6 * k; P.lr = a.r * 0.6 * k; P.turn = side * 0.7 * k; P.nod = 0.35; P.twist = side * 0.2 * k;
  for (const s of [-1, 1]) H(P, s, 0.55, -s * 0.05 + side * 0.15, 0.85, 1, 3);
} });
definePose('r.resist', { in: 0.12, out: 0.22, dur: 1.2, at(p, u, t, o, P) {
  const a = rel(p, o.ang), settle = clamp(1 - t / Math.max(0.3, o.dur || 1.2), 0, 1);
  P.crouch = 0.85; P.lf = a.f * 0.55; P.lr = a.r * 0.55; P.wide = 0.45; P.nod = 0.3; P.jit = 0.012 + 0.05 * settle;
  const back = a.r >= 0 ? -1 : 1;
  F(P, back, -a.f * 0.9, -a.r * 0.9 + back * 0.4, 1);                       // the back foot shoved behind
  for (const s of [-1, 1]) H(P, s, 0.75 * a.f + 0.2, -s * 0.12 + a.r * 0.7, 0.05 + (s > 0 ? 0.12 : 0), 1, 3);   // forearms crossed
} });
definePose('r.getup', { in: 0.03, out: 0.2, dur: 0.9, at(p, u, t, o, P) {
  const rise = smooth(t / Math.max(0.2, (o.dur || 0.9) * 0.65)), shake = t > (o.dur || 0.9) * 0.65 ? Math.sin(t * 30) * 0.25 : 0;
  P.crouch = 1 - 0.85 * rise; P.drop = 0.9 * (1 - rise); P.lf = 0.6 * (1 - rise); P.nod = 0.6 * (1 - rise);
  for (const s of [-1, 1]) H(P, s, 0.9 * (1 - rise) + 0.1, s * (0.4 + 0.4 * rise), -2.0 * (1 - rise) - 1.3 * rise + (s > 0 ? shake : -shake), 1, 3);
} });

// ---------------------------------------------------------------- the calls
const MARKS = new Map();       // athlete -> { kind, until (pose handle), t0 }
export function stumble(p, dur = 0.7, o = {}) {
  return pose(p, 'r.stumble', dur, { clock: o.clock, ang: angOf(p, o.dir, o.dirIsSource), in: o.in, out: o.out });
}
export function ankleBreak(p, o = {}) {
  const ang = angOf(p, o.dir, o.dirIsSource), dur = o.dur ?? (o.gameplay ? 2.0 : 1.1);
  if (o.gameplay) {
    // the engine's fall: fall 0.42 s -> down -> get-up (ENGINE-MAP-SIM.md s.2a). Its down time is set so the whole
    // thing lasts about dur s (the caller should hold the input still meanwhile: a moving stick ends 'down' early).
    // NB: p.fall draws from p.rng (pitfall 17) - deterministic for a seed, but it shifts that athlete's later draws.
    if (p.down) return null;
    clearPose(p, { immediate: true });
    p.fall({ x: Math.cos(ang), y: Math.sin(ang) });
    const getT = (0.8 / (0.7 + (p.d.coordination ?? 0.5) * 0.6)) * (p.d.getupK ?? 1);
    p.bal.downT = Math.max(0.05, dur - 0.42 - getT);
    return { gameplay: true, dur };
  }
  return pose(p, 'r.ankle', dur, { clock: o.clock, ang, dur });
}
export function stunned(p, dur = 2, o = {}) {
  const h = pose(p, 'r.stunned', dur, { clock: o.clock });
  if (o.marks !== false) MARKS.set(p, { kind: 'dizzy', h, t: 0 });
  return h;
}
export function flinch(p, o = {}) {
  return pose(p, 'r.flinch', o.dur ?? 0.22, { clock: o.clock, ang: angOf(p, o.dir, o.dirIsSource) });
}
export function resist(p, o = {}) {
  // dir = where the force comes from: the body leans INTO it
  const from = Number.isFinite(o.dir) ? o.dir : o.dir ? angOf(p, o.dir, false) : (p.bodyFacing ?? p.facing ?? 0);
  return pose(p, 'r.resist', o.dur ?? 1.2, { clock: o.clock, ang: from, dur: o.dur ?? 1.2 });
}
export function getUp(p, o = {}) {
  if (o.gameplay) {
    const b = p.bal;
    if (b && b.state === 'down') { b.downT = Math.min(b.downT, b.t); return { gameplay: true }; }
    return null;
  }
  return pose(p, 'r.getup', o.dur ?? 0.9, { clock: o.clock, dur: o.dur ?? 0.9 });
}
export function stopReaction(p, immediate = false) { clearPose(p, { immediate, gameplay: false }); MARKS.delete(p); }

// ---------------------------------------------------------------- marks over the head (presentation only)
// three pixel stars circling the head while stunned. drawMarks(ctx, rigs, cam) runs in draw.over (screen transform).
export function tickMarks(dt) {
  for (const [p, m] of MARKS) { m.t += dt; if (m.h?.done) MARKS.delete(p); }
}
export function drawMarks(ctx, rigs, cam, PPF, HZ) {
  if (!MARKS.size) return;
  for (let i = 0; i < rigs.length; i++) {
    const r = rigs[i], p = r.__animReal || r, m = MARKS.get(p);
    if (!m || !r.J?.head) continue;
    const hx = r.J.head.x * PPF - cam.x, hy = (r.J.head.y - (r.J.head.z + 0.5) * HZ) * PPF - cam.y - 12;
    const fade = m.h ? clamp(m.h.w * 1.4, 0, 1) : 1;
    if (fade < 0.15) continue;
    for (let k = 0; k < 3; k++) {
      const a = m.t * 5 + k * 2.094, x = Math.round(hx + Math.cos(a) * 8), y = Math.round(hy + Math.sin(a) * 3);
      const front = Math.sin(a) > 0, col = k === 0 ? '#fff27a' : k === 1 ? '#ffffff' : '#ffd23a';
      ctx.fillStyle = '#2a1c36';
      if (front) { ctx.fillRect(x - 3, y - 1, 7, 3); ctx.fillRect(x - 1, y - 3, 3, 7); ctx.fillStyle = col; ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5); }
      else { ctx.fillRect(x - 1, y - 1, 3, 3); ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
    }
  }
}
export const reactMarks = (p) => MARKS.get(p) || null;
export function clearMarks() { MARKS.clear(); }
