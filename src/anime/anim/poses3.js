// anim/poses3.js - body poses for the volume III moves (Agent 09, directive 10; docs/anime/anim.md s.13.4).
//
// Same vocabulary as pose.js / poses2.js (definePose; visual by default: the real joints never move). New here:
//   - the DRAWN ball (pose.js `B`): every pose that carries the ball places it in the working hand, so the ball
//     stays attached through a release, a turn in the air, a pass behind the back. The sim's ball is never moved;
//     after the release moment (opts.release, 0..1 of the pose) the pose lets the engine draw the real ball again.
//   - ELEVATION FROM THE SIM: the air poses add no height of their own. The sim lifts the athlete (p.z) and the proxy
//     draws the body at that height over its floor shadow (pose.js q.z = p.z + lift). Only an explicit opts.h (ft)
//     adds an artificial arch (the lab, a timeline the sim does not elevate). Nothing is ever scaled.
//   - variation: opts.amp (0.7..1.3: how big the lean and twist are) and opts.side (-1 / 1, mirrored); vary(p, key)
//     gives a deterministic { side, amp, tempo } per athlete and moment (no Math.random: replays look the same).
//
//   aceFade        Ace's tilted fade: leaning back and sideways, the ball whipped up from the hip, one leg kicked
//   missileThrow   Missile: a lateral shift and a jump to the left, the ball gathered low by the hip, a sidearm whip
//   dunk360One     the Super Dunk 360, one-handed: a full turn in the air, the ball in one hand, slammed at the end
//   dunkOneHigh    a high one-handed hammer (Super Dunk without the turn): cocked far back, thrown down
//   reverseDunk    Gold's I'm Better: gather facing the rim, turn the back to it, both hands slam it over the head
//   underLegDunk   Star Drive's finish: the ball passed under the tucked legs hand to hand, then slammed
//   leapOverDunk   Too Easy: knees tucked high over a defender, leaning over him, the ball cocked back, slammed
//   backboardThrow Meteor Strike / Self-Oop: the ball thrown hard at the glass from overhead (opts.at the board)
//   airCatch       the airborne catch: one hand (or opts.two) up to opts.at (the ball's point, with z)
//   shoulderCharge Rough Play: the lead shoulder lowered into the run, the arm tucked, chin down
//   elbowPass      Gold: the torso sells one way, the ball goes behind the back and the elbow knocks it out
//   behindBackPass a no-look wrap behind the back toward opts.at
//   lungeSnatch    Gold's Golden Eye: a lunge with the arm out at opts.at, the ball snatched to the chest
//   skyCrouch / skyLaunch / skyAir / skyLand   Sky Leap's four beats (the long windup is the weakness: it shows)
//   skyLeap        the four beats in one pose (u: crouch 0-0.35, launch -0.45, air -0.85, land -1)
//   defShuffle     a defender biting on a fake: a slide toward opts.side, the weight caught on the wrong foot
//   flinch         a defender ducking under someone leaping over him: head down, arms up
import { definePose, H, F, B, rel, aimAngle } from './pose.js';
import { clamp, smooth, wrapAng } from './util.js';
import { hashOf } from './dribble3.js';

const sideTo = (p, o, a) => (o?.side === -1 || o?.side === 1 ? o.side : a ? (a.r >= 0 ? 1 : -1) : p.d?.hand === -1 ? -1 : 1);
const amp = (o) => (Number.isFinite(o?.amp) ? clamp(o.amp, 0.4, 1.6) : 1);
const yawTo = (p, ang) => wrapAng(ang - (p.bodyFacing ?? p.facing ?? 0));
// an artificial arch only when asked (opts.h); otherwise the sim's elevation lifts the body
export function airLift(u, o, u0 = 0.08, u1 = 0.95, peak = 0.55) {
  const h = o?.h;
  if (!Number.isFinite(h) || h <= 0 || u <= u0 || u >= u1) return 0;
  const k = u < peak ? (u - u0) / (peak - u0) : (u1 - u) / (u1 - peak);
  return h * (1 - (1 - k) * (1 - k));
}
const held = (u, o, def = 1) => u < (o?.release ?? def);        // the drawn ball is in the hand until the release
const RIM = (p, o) => rel(p, aimAngle(p, o));

definePose('aceFade', { in: 0.06, out: 0.2, dur: 0.75, at(p, u, t, o, P) {
  const s = sideTo(p, o), a = RIM(p, o), k = amp(o), up = smooth(clamp((u - 0.15) / 0.4, 0, 1)), rel0 = o?.release ?? 0.6;
  P.lift = airLift(u, o, 0.1, 0.95, 0.5);
  P.crouch = 0.55 * (1 - up); P.lf = (-0.25 - 0.4 * up) * k; P.lr = -s * 0.45 * up * k; P.twist = s * 0.4 * up * k; P.turn = s * 0.3; P.nod = -0.15 * up;
  F(P, -s, 0.9 * up, -s * 0.15, 0.8 * up);                             // the kicked leg
  const rz = 0.6 + 2.6 * up, rf = 0.2 + 0.5 * up * a.f, rr = s * (1.0 - 0.6 * up);
  H(P, s, rf, rr, rz, 1, 3); H(P, -s, 0.5, -s * 0.9, 0.6 * up, 1, 1);
  if (held(u, o, rel0)) B(P, 0.2 + 0.45 * up, s * (0.95 - 0.4 * up), 2.2 + 4.4 * up, s, 1);
  P.wrist[s > 0 ? 1 : 0] = u > rel0 ? 1 : 0;
} });

definePose('missileThrow', { in: 0.05, out: 0.18, dur: 0.6, at(p, u, t, o, P) {
  const s = sideTo(p, o), a = RIM(p, o), k = amp(o);
  const shift = smooth(clamp(u / 0.3, 0, 1)), whip = smooth(clamp((u - 0.42) / 0.16, 0, 1)), rel0 = o?.release ?? 0.55;
  P.lift = airLift(u, o, 0.15, 0.95, 0.5);
  // shifted left (to -s), the ball gathered low by the hip, then the sidearm whip across
  P.crouch = 0.6 - 0.3 * whip; P.lf = 0.1 + 0.35 * whip * a.f; P.lr = -s * 0.65 * shift * k + s * 0.3 * whip; P.twist = -s * 0.55 * (1 - whip) * k + s * 0.5 * whip; P.nod = 0.1;
  F(P, -s, 0.1, -s * 1.0 * shift, 0.7);
  H(P, s, -0.4 + 1.9 * whip * a.f, s * (0.9 - 0.4 * whip) + 1.2 * whip * a.r, -1.0 + 1.6 * whip, 1, 2);
  H(P, -s, 0.4 + 0.3 * whip, -s * 0.8, -0.4 + 0.6 * whip, 1, 1);
  if (held(u, o, rel0)) B(P, -0.35 + 1.4 * whip, s * (0.95 - 0.3 * whip), 1.6 + 2.0 * whip, s, 1);
} });

definePose('dunk360One', { in: 0.06, out: 0.2, dur: 1.0, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o), turns = o?.turns ?? 1;
  P.lift = airLift(u, o, 0.08, 0.95, 0.6);
  P.spin = wrapAng(Math.PI * 2 * turns * smooth(clamp((u - 0.12) / 0.55, 0, 1)) * (s > 0 ? 1 : -1));
  const slam = smooth(clamp((u - 0.72) / 0.12, 0, 1));
  P.crouch = 0.25 + 0.4 * Math.sin(Math.PI * clamp(u, 0, 1)); P.nod = 0.1;
  H(P, s, 0.1 + a.f * 1.2 * slam, s * 0.35 + a.r * 1.2 * slam, 2.3 - 0.8 * slam, 1, 3);
  H(P, -s, 0.3, -s * 1.0, 0.5, 1, 1);
  if (held(u, o, 0.86)) B(P, 0.2 + a.f * 1.1 * slam, s * 0.4 + a.r * 1.1 * slam, 7.3 - 1.0 * slam, s, 1);
} });

definePose('dunkOneHigh', { in: 0.06, out: 0.2, dur: 0.85, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o), slam = smooth(clamp((u - 0.6) / 0.14, 0, 1));
  P.lift = airLift(u, o, 0.08, 0.95, 0.58);
  P.crouch = 0.2 + 0.4 * Math.sin(Math.PI * u); P.lf = a.f * 0.4; P.lr = a.r * 0.4; P.twist = s * 0.5 * (1 - slam); P.nod = -0.2 + 0.4 * slam;
  H(P, s, -0.9 + a.f * 2.1 * slam, s * 0.3 + a.r * 1.7 * slam, 2.5 - 1.0 * slam, 1, 3);
  H(P, -s, 0.7, -s * 1.0, 0.5, 1, 1);
  if (held(u, o, 0.8)) B(P, -0.8 + a.f * 2.0 * slam, s * 0.35 + a.r * 1.6 * slam, 7.6 - 1.1 * slam, s, 1);
  P.wrist[s > 0 ? 1 : 0] = slam;
} });

definePose('reverseDunk', { in: 0.06, out: 0.22, dur: 0.9, at(p, u, t, o, P) {
  const toR = aimAngle(p, o), turn = smooth(clamp((u - 0.1) / 0.35, 0, 1)), slam = smooth(clamp((u - 0.62) / 0.14, 0, 1));
  P.lift = airLift(u, o, 0.08, 0.95, 0.55);
  P.spin = wrapAng(yawTo(p, toR) + Math.PI * turn * (sideTo(p, o) > 0 ? 1 : -1));   // from facing the rim to the back to it
  P.crouch = 0.3 + 0.3 * Math.sin(Math.PI * u); P.lf = -0.25 * turn; P.nod = -0.35 * turn + 0.2 * slam;
  // both hands over the head, then thrown back over it (behind = toward the rim now)
  for (const s of [-1, 1]) H(P, s, 0.1 - 1.0 * slam, s * 0.3, 2.4 + 0.2 * turn - 0.6 * slam, 1, 3);
  if (held(u, o, 0.8)) B(P, 0.1 - 1.1 * slam, 0, 7.4 + 0.3 * turn - 0.9 * slam, 1, 0.5);
  P.wrist[0] = P.wrist[1] = slam;
} });

definePose('underLegDunk', { in: 0.06, out: 0.2, dur: 1.0, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o), tuck = Math.sin(clamp((u - 0.1) / 0.6, 0, 1) * Math.PI), slam = smooth(clamp((u - 0.72) / 0.12, 0, 1));
  P.lift = airLift(u, o, 0.06, 0.95, 0.55);
  P.crouch = 0.3 + 0.6 * tuck; P.lf = 0.15; P.lr = -s * 0.15 * tuck; P.nod = 0.35 * tuck;
  F(P, s, 0.75 * tuck, s * 0.2, tuck);                                   // the leg lifted the ball goes under
  // the ball: right hand -> down under the leg -> the left hand -> up and slammed
  const k1 = smooth(clamp((u - 0.15) / 0.2, 0, 1)), k2 = smooth(clamp((u - 0.35) / 0.2, 0, 1)), k3 = smooth(clamp((u - 0.55) / 0.17, 0, 1));
  const bf = 0.35 + 0.15 * k1 - 0.1 * k2 + (a.f * 1.0) * slam, br = s * (0.8 - 0.8 * k1 - 0.8 * k2 + 0.3 * k3) + a.r * slam, bz = 2.6 - 1.6 * k1 + 1.0 * k2 + 3.8 * k3 - 0.8 * slam;
  const hand = k2 > 0.5 ? -s : s;
  H(P, s, bf - 0.1, br + s * 0.25, bz - 4.8, 1, 2); H(P, -s, bf - 0.1, br - s * 0.25, bz - 4.8, 1, 2);
  if (held(u, o, 0.86)) B(P, bf, br, bz, hand, k1 > 0.4 && k2 < 0.6 && k2 > 0.4 ? 0.3 : 1);
} });

definePose('leapOverDunk', { in: 0.05, out: 0.22, dur: 0.9, at(p, u, t, o, P) {
  const a = RIM(p, o), tuck = Math.sin(clamp((u - 0.05) / 0.7, 0, 1) * Math.PI), slam = smooth(clamp((u - 0.66) / 0.14, 0, 1));
  P.lift = airLift(u, o, 0.05, 0.95, 0.45);
  P.crouch = 0.25 + 0.7 * tuck; P.lf = (0.35 + 0.45 * tuck) * a.f; P.lr = 0.35 * a.r; P.nod = 0.15 - 0.3 * tuck + 0.3 * slam; P.wide = 0.25 * tuck;
  for (const s of [-1, 1]) H(P, s, -0.7 + a.f * 2.0 * slam, s * 0.3 + a.r * 1.4 * slam, 2.4 - 1.0 * slam, 1, 3);
  if (held(u, o, 0.82)) B(P, -0.75 + a.f * 2.0 * slam, a.r * 1.3 * slam, 7.4 - 1.1 * slam, 1, 0.6);
  P.wrist[0] = P.wrist[1] = slam;
} });

definePose('backboardThrow', { in: 0.05, out: 0.2, dur: 0.55, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o), load = smooth(clamp(u / 0.35, 0, 1)), go = smooth(clamp((u - 0.35) / 0.15, 0, 1)), rel0 = o?.release ?? 0.45;
  P.crouch = 0.55 * load * (1 - go); P.lf = -0.3 * load + 0.6 * go * a.f; P.lr = 0.4 * go * a.r; P.twist = s * 0.4 * load * (1 - go); P.nod = -0.3 * load;
  H(P, s, -0.6 * (1 - go) + 1.6 * go * a.f, s * 0.3 + 1.1 * go * a.r, 1.9 + 0.7 * go, 1, 3);
  H(P, -s, 0.5, -s * 0.7, 1.2 * load, 1, 1);
  if (held(u, o, rel0)) B(P, -0.5 * (1 - go) + 1.5 * go * a.f, s * 0.35 + 1.0 * go * a.r, 6.6 + 0.8 * go, s, 1);
  P.wrist[s > 0 ? 1 : 0] = go;
} });

definePose('airCatch', { in: 0.05, out: 0.16, dur: 0.45, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o, a), reach = smooth(clamp(u / 0.4, 0, 1)), at = o?.at;
  P.lift = airLift(u, o, 0, 1, 0.7);
  P.crouch = 0.45; P.lf = a.f * 0.25; P.lr = a.r * 0.25; P.nod = -0.35;
  const z = at && Number.isFinite(at.z) ? clamp(at.z - (p.z || 0) - 5.0, 0.6, 3.0) : 2.6;
  H(P, s, 0.3 + a.f * 0.7 * reach, s * 0.2 + a.r * 0.7 * reach, z * reach + 0.6 * (1 - reach), 1, 3);
  if (o?.two) H(P, -s, 0.3 + a.f * 0.6 * reach, -s * 0.2 + a.r * 0.6 * reach, z * reach, 1, 3);
  else H(P, -s, 0.2, -s * 0.9, 0.3, 1, 1);
  if (u > (o?.catchAt ?? 0.4)) B(P, 0.3 + a.f * 0.8, s * 0.3 + a.r * 0.8, 5.0 + z + 0.2, s, 1);
} });

definePose('shoulderCharge', { in: 0.05, out: 0.16, dur: 0.5, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o), k = amp(o), dip = smooth(clamp(u / 0.2, 0, 1));
  P.crouch = 0.65; P.lf = (0.6 + 0.35 * dip) * a.f * k; P.lr = (0.6 + 0.35 * dip) * a.r * k; P.twist = s * 0.65 * dip * k; P.nod = 0.4; P.turn = -s * 0.2; P.jit = 0.012;
  H(P, s, 0.35, s * 0.05, -0.7, 1, 1);                                   // the lead arm tucked in at the shoulder
  H(P, -s, -0.7, -s * 0.6, -1.0, 1, 2);
  F(P, s, 0.7, s * 0.3, 0.6);
} });

definePose('elbowPass', { in: 0.04, out: 0.18, dur: 0.45, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o, a), sell = Math.sin(clamp(u / 0.35, 0, 1) * Math.PI), hit = smooth(clamp((u - 0.4) / 0.12, 0, 1)), rel0 = o?.release ?? 0.5;
  P.crouch = 0.55; P.lf = 0.2; P.lr = -s * 0.35 * sell; P.twist = -s * 0.5 * sell + s * 0.45 * hit; P.turn = -s * 0.6 * sell; P.nod = 0.1;
  // the ball goes round the back to the passing side, the elbow kicks out and knocks it on
  const k = smooth(clamp(u / 0.4, 0, 1));
  H(P, -s, 0.3 - 0.8 * k, -s * (0.7 - 0.6 * k), -1.0, 1, 2);
  H(P, s, -0.1, s * (0.5 + 0.6 * hit), -0.4 + 0.5 * hit, 1, 1);        // the elbow leads out (pole: out)
  if (held(u, o, rel0)) B(P, 0.3 - 0.9 * k, s * (-0.7 + 1.3 * k), 2.3, k < 0.6 ? -s : 0, k < 0.6 ? 1 : 0);
} });

definePose('behindBackPass', { in: 0.04, out: 0.18, dur: 0.4, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o, a), k = smooth(clamp(u / 0.5, 0, 1)), rel0 = o?.release ?? 0.5;
  P.crouch = 0.5; P.lf = 0.15; P.lr = 0; P.twist = -s * 0.25 * k; P.turn = 0; P.nod = 0.05;        // eyes stay front: no look
  H(P, -s, 0.2 - 1.0 * k, -s * (0.8 - 0.9 * k), -1.1, 1, 2);
  H(P, s, 0.5, s * 0.8, -0.8, 1, 1);
  if (held(u, o, rel0)) B(P, 0.3 - 1.0 * k, -s * (0.8 - 1.4 * k), 2.3, -s, 1);
} });

definePose('lungeSnatch', { in: 0.03, out: 0.16, dur: 0.4, at(p, u, t, o, P) {
  const a = RIM(p, o), s = sideTo(p, o, a), go = smooth(clamp(u / 0.35, 0, 1)), back = smooth(clamp((u - 0.45) / 0.3, 0, 1));
  P.crouch = 0.7; P.lf = a.f * 0.9 * go * (1 - 0.6 * back); P.lr = a.r * 0.9 * go * (1 - 0.6 * back); P.twist = s * 0.4 * go; P.nod = 0.2;
  const ex = 2.3 * go * (1 - back);
  H(P, s, a.f * ex + 0.4 * back, a.r * ex + s * 0.2, -0.7 + 0.5 * go - 0.6 * back, 1, 2);
  H(P, -s, -0.4, -s * 0.7, -1.0, 1, 2);
  F(P, s, a.f * 1.2 * go, a.r * 1.2 * go + s * 0.3, 0.8 * go);
  if (u > 0.45) B(P, 0.5 + a.f * 0.6 * (1 - back), s * 0.25, 3.2 - 0.4 * back, s, 1);
} });

// ---- Sky Leap: crouch (the long windup) -> launch -> air -> land
const skyCrouch = (P, k, t) => { P.crouch = 0.95 * k + 0.2; P.drop = 0.45 * k; P.lf = 0.25 * k; P.nod = 0.4 * k; P.wide = 0.4 * k; P.jit = 0.02 * k + 0.01 * Math.abs(Math.sin(t * 13)); for (const s of [-1, 1]) H(P, s, -0.8 * k, s * 0.6, -1.4, 1, 2); };
const skyLaunch = (P, k) => { P.crouch = 0.1; P.lf = -0.1; P.nod = -0.4 * k; for (const s of [-1, 1]) H(P, s, 0.3, s * 0.35, 2.4 * k, 1, 3); };
const skyAir = (P, k, o) => { const a = o?.reach ?? 1; P.crouch = 0.55 * k; P.nod = -0.45; for (const s of [-1, 1]) H(P, s, 0.35, s * 0.4, 2.6 * a, 1, 3); };
const skyLand = (P, k) => { P.crouch = 0.9 * (1 - 0.5 * k); P.drop = 0.25 * (1 - k); P.lf = 0.3; P.nod = 0.3; P.wide = 0.45; for (const s of [-1, 1]) H(P, s, 0.6, s * 1.0, -0.8, 1, 1); };
definePose('skyCrouch', { in: 0.12, out: 0.06, dur: 0.6, at(p, u, t, o, P) { skyCrouch(P, smooth(u / 0.6), t); } });
definePose('skyLaunch', { in: 0.03, out: 0.08, dur: 0.15, at(p, u, t, o, P) { skyLaunch(P, smooth(u)); P.lift = airLift(u, o, 0, 1.01, 1); } });
definePose('skyAir', { in: 0.06, out: 0.1, dur: 0.8, at(p, u, t, o, P) { skyAir(P, 1, o); P.lift = airLift(u, o, 0, 1, 0.45); } });
definePose('skyLand', { in: 0.03, out: 0.2, dur: 0.35, at(p, u, t, o, P) { skyLand(P, smooth(u)); } });
definePose('skyLeap', { in: 0.1, out: 0.2, dur: 2.0, at(p, u, t, o, P) {
  if (u < 0.35) skyCrouch(P, smooth(u / 0.35), t);
  else if (u < 0.45) skyLaunch(P, smooth((u - 0.35) / 0.1));
  else if (u < 0.85) skyAir(P, 1, o);
  else skyLand(P, smooth((u - 0.85) / 0.15));
  P.lift = airLift(u, o, 0.35, 0.86, 0.6);
} });

definePose('defShuffle', { in: 0.04, out: 0.16, dur: 0.35, at(p, u, t, o, P) {
  const s = o?.side === -1 ? -1 : 1, k = amp(o), go = Math.sin(clamp(u / 0.9, 0, 1) * Math.PI * 0.5);
  P.crouch = 0.75; P.lr = s * 0.7 * go * k; P.lf = -0.1; P.twist = s * 0.2 * go; P.wide = 0.35; P.nod = 0.1;
  F(P, s, 0.1, s * 1.0 * go, 0.8); F(P, -s, -0.1, -s * 0.2, 0.6);
  H(P, s, 0.6, s * 1.1, 0.1, 1, 1); H(P, -s, 0.6, -s * 0.7, -0.4, 1, 1);
} });
definePose('flinch', { in: 0.04, out: 0.2, dur: 0.6, at(p, u, t, o, P) {
  const go = smooth(t / 0.12);
  P.crouch = 0.85 * go; P.drop = 0.3 * go; P.lf = -0.35 * go; P.nod = 0.7 * go; P.turn = 0.3;
  for (const s of [-1, 1]) H(P, s, 0.3, s * 0.3, 0.9 * go, 1, 3);
} });

export const POSES3 = Object.freeze(['aceFade', 'missileThrow', 'dunk360One', 'dunkOneHigh', 'reverseDunk', 'underLegDunk', 'leapOverDunk',
  'backboardThrow', 'airCatch', 'shoulderCharge', 'elbowPass', 'behindBackPass', 'lungeSnatch',
  'skyCrouch', 'skyLaunch', 'skyAir', 'skyLand', 'skyLeap', 'defShuffle', 'flinch']);
export const AIR_POSES3 = Object.freeze(['aceFade', 'missileThrow', 'dunk360One', 'dunkOneHigh', 'reverseDunk', 'underLegDunk', 'leapOverDunk', 'airCatch', 'skyLaunch', 'skyAir', 'skyLeap']);

// ---------------------------------------------------------------- pose variation (deterministic)
// vary(p, key) -> { side, amp, tempo, lean }: the same athlete and key (an ability id + a sim event id) always vary
// the same way, so two replays (and two clients) draw the same thing; two different moments look a little different.
export function vary(p, key = 0, o = {}) {
  const h = hashOf(p?.name, key, o.salt);
  const u = (n) => ((h >>> (n * 5)) % 1000) / 1000;
  return { side: o.side ?? (u(0) < 0.5 ? -1 : 1), amp: 0.85 + 0.3 * u(1), tempo: 0.92 + 0.16 * u(2), lean: (u(3) - 0.5) * 0.2 };
}
// a pose's opts with a variation applied (side, amp; tempo stretches the duration: returns { opts, dur })
export function varied(p, key, dur, opts = {}) {
  const v = vary(p, key, opts);
  return { dur: dur / v.tempo, opts: { side: v.side, amp: v.amp, ...opts } };
}
