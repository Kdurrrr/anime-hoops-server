// anim/poses2.js - directional body poses for the volume II moves (Agent 09, directive 08 s.4.6-4.7).
//
// Same vocabulary as pose.js (definePose(name, { in, out, dur, at(p, u, t, o, P) })): visual by default (a render
// proxy; the real joints never move), gameplay with opts.gameplay (pose.js wraps locomote; spin and lift are visual
// only and are ignored there). Every pose reads its direction from opts:
//   opts.at   an athlete or a point {x, y[, z]} (a defender, a receiver, the rim)
//   opts.dir  radians (world)
//   opts.side -1 / 1: the working hand (default the dominant hand, or the side the target is on)
// and from these extras where it says so:
//   opts.h    peak height (ft) of the jump arch for the air poses (lift: artificial elevation; the floor shadow stays)
//   opts.turns  whole turns for dunk360 (default 1)
//
//   lowStance     controlled low dribble stance: ball hand low on the outside, off arm forward as a bar
//   postUp        back turned to opts.at (the defender), a wide base, backing down: the rear bumps into him
//   hookRelease   sideways to opts.at (the rim): the far arm sweeps up and over the head, the near arm up to shield
//   scoop         underhand finish: the ball hand from behind the hip to forward-up, one-leg lift
//   flipPass      a wrist flick from the hip toward opts.at
//   lobPass       both hands high, pushing a lob toward opts.at, chest back
//   dunk360       a full turn in the air (opts.turns), ball overhead, slammed toward opts.at (the rim) at the end
//   dunkOneHand   cocked behind the head, one hand hammers forward-down at the end
//   dunkTwoHand   both hands back over the head, slammed down
//   catchHigh     the receiver of an oop: both hands up to the ball (opts.at with z), legs tucked under
//   gatherBall    a power gather: deep crouch, both hands drawing the ball to the chest, hips down
//   pulled        a body yanked toward opts.at: the chest leads, feet dragging behind, arms trailing
//   knockedDown   (victim, visual) thrown back onto the floor away from opts.at, sat, arms out behind
//   ankleBroken   (victim, visual) sat on the floor, one leg slid out toward the dribble, hands behind
//   pinned        (victim, visual) crushed under the rim: deep, arms crossed over the head, a shudder
import { definePose, H, F, rel, aimAngle } from './pose.js';
import { clamp, smooth, wrapAng } from './util.js';

const sideTo = (p, o, a) => (o?.side === -1 || o?.side === 1 ? o.side : a ? (a.r >= 0 ? 1 : -1) : p.d?.hand === -1 ? -1 : 1);
// the jump arch: 0 at u0, h at the peak, 0 at u1 (a parabola on u)
const arch = (u, h, u0 = 0.12, u1 = 0.92, peak = 0.55) => {
  if (u <= u0 || u >= u1) return 0;
  const k = u < peak ? (u - u0) / (peak - u0) : (u1 - u) / (u1 - peak);
  return h * (1 - (1 - k) * (1 - k));
};
// the yaw that turns the body so that it faces world angle `ang`
const yawTo = (p, ang) => wrapAng(ang - (p.bodyFacing ?? p.facing ?? 0));

definePose('lowStance', { in: 0.1, out: 0.14, dur: 0.8, at(p, u, t, o, P) {
  const s = sideTo(p, o), b = Math.abs(Math.sin(t * 9)) * 0.3;
  P.crouch = 0.85; P.lf = 0.3; P.lr = s * 0.05; P.wide = 0.36; P.twist = -s * 0.12; P.nod = 0.15;
  H(P, s, 0.45, s * 0.9, -2.2 + b, 1, 2);                // the ball hand low on the outside, the bounce in it
  H(P, -s, 0.95, -s * 0.25, -0.6, 1, 1);                 // the off arm forward: the bar
} });

definePose('postUp', { in: 0.12, out: 0.16, dur: 2.0, at(p, u, t, o, P) {
  const toD = aimAngle(p, o), s = sideTo(p, o);
  P.spin = yawTo(p, toD + Math.PI);                      // the back to the defender
  const bump = Math.max(0, Math.sin(t * 6.5)) * 0.25;
  P.crouch = 0.78; P.lf = -0.35 - bump; P.lr = 0; P.wide = 0.42; P.nod = 0.2; P.turn = s * 0.6; // head looks over the shoulder
  H(P, -s, -0.55, -s * 0.55, -0.55, 1, 1);               // the bar arm back into him
  H(P, s, 0.75, s * 0.35, -1.45, 1, 2);                  // the ball protected forward
  F(P, -1, -0.15, -0.75, 0.7); F(P, 1, -0.15, 0.75, 0.7);
} });

definePose('hookRelease', { in: 0.06, out: 0.18, dur: 0.6, at(p, u, t, o, P) {
  const toR = aimAngle(p, o), s = sideTo(p, o);
  P.spin = yawTo(p, toR - s * Math.PI / 2);              // sideways: the shooting side toward the rim
  const k = smooth(u / 0.7);
  P.crouch = 0.3 * (1 - k); P.lf = 0; P.lr = s * 0.25 * k; P.nod = 0; P.turn = s * 0.9;
  P.lift = arch(u, o?.h ?? 0.9, 0.05, 0.95, 0.5);
  H(P, s, 0.1, s * (1.25 - 0.95 * k), -0.4 + 2.75 * k, 1, 1);   // the sweep: from the side up over the head
  H(P, -s, 0.35, -s * 0.85, 0.9, 1, 1);                         // the shield arm
  P.wrist[s > 0 ? 1 : 0] = k > 0.85 ? 1 : 0;
} });

definePose('scoop', { in: 0.06, out: 0.18, dur: 0.7, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), s = sideTo(p, o), k = smooth(u / 0.75);
  P.crouch = 0.55 * (1 - k); P.lf = a.f * 0.45; P.lr = a.r * 0.45; P.nod = 0.1 - 0.1 * k; P.twist = s * 0.2 * (1 - k);
  P.lift = arch(u, o?.h ?? 1.3, 0.1, 0.95, 0.6);
  H(P, s, -0.35 + 1.7 * k * a.f, s * 0.35 + 1.0 * k * a.r, -2.0 + 3.0 * k, 1, 3);  // underhand: low behind -> forward up
  H(P, -s, 0.5, -s * 0.75, 0.2, 1, 1);
  F(P, -s, 0, -s * 0.3, 0.6 * (1 - k));                 // the takeoff foot
  P.wrist[s > 0 ? 1 : 0] = k;
} });

definePose('flipPass', { in: 0.04, out: 0.16, dur: 0.35, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), s = sideTo(p, o, a), k = smooth(t / 0.14);
  P.crouch = 0.5; P.lf = a.f * 0.3; P.lr = a.r * 0.3; P.twist = s * 0.35 * k; P.turn = (a.r >= 0 ? 1 : -1) * 0.5;
  H(P, s, a.f * (0.3 + 1.3 * k), a.r * (0.3 + 1.3 * k) + s * 0.4 * (1 - k), -1.3 + 0.8 * k, 1, 2);
  H(P, -s, 0.4, -s * 0.7, -1.2, 1, 1);
  P.wrist[s > 0 ? 1 : 0] = k;
} });

definePose('lobPass', { in: 0.08, out: 0.18, dur: 0.6, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), k = smooth(clamp((u - 0.25) / 0.35, 0, 1));
  P.crouch = 0.35 * (1 - k); P.lf = -0.2 + a.f * 0.35 * k; P.lr = a.r * 0.35 * k; P.nod = -0.1;
  for (const s of [-1, 1]) H(P, s, -0.25 + a.f * 0.9 * k, s * 0.28 + a.r * 0.9 * k, 1.9 + 0.5 * k, 1, 3);
  P.wrist[0] = P.wrist[1] = k;
} });

definePose('dunk360', { in: 0.06, out: 0.2, dur: 1.0, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), s = sideTo(p, o), turns = o?.turns ?? 1;
  P.lift = arch(u, o?.h ?? 3.4, 0.08, 0.95, 0.6);
  P.spin = wrapAng(Math.PI * 2 * turns * smooth(clamp((u - 0.15) / 0.55, 0, 1)) * (s > 0 ? 1 : -1));
  const slam = smooth(clamp((u - 0.72) / 0.12, 0, 1));
  P.crouch = 0.25 + 0.35 * Math.sin(Math.PI * clamp(u, 0, 1)); P.nod = 0.1;
  H(P, s, 0.2 + a.f * 1.1 * slam, s * 0.2 + a.r * 1.1 * slam, 2.4 - 0.7 * slam, 1, 3);
  H(P, -s, 0.3, -s * 0.95, 0.6, 1, 1);
} });

definePose('dunkOneHand', { in: 0.06, out: 0.2, dur: 0.85, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), s = sideTo(p, o), slam = smooth(clamp((u - 0.62) / 0.14, 0, 1));
  P.lift = arch(u, o?.h ?? 3.2, 0.08, 0.95, 0.58);
  P.crouch = 0.2 + 0.3 * Math.sin(Math.PI * u); P.lf = a.f * 0.35; P.lr = a.r * 0.35; P.twist = s * 0.4 * (1 - slam);
  H(P, s, -0.6 + (a.f * 1.9) * slam, s * 0.3 + a.r * 1.6 * slam, 2.4 - 0.9 * slam, 1, 3);  // cocked back, hammered down
  H(P, -s, 0.6, -s * 1.0, 0.3, 1, 1);
  P.wrist[s > 0 ? 1 : 0] = slam;
} });

definePose('dunkTwoHand', { in: 0.06, out: 0.2, dur: 0.85, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), slam = smooth(clamp((u - 0.62) / 0.14, 0, 1));
  P.lift = arch(u, o?.h ?? 3.4, 0.08, 0.95, 0.58);
  P.crouch = 0.2 + 0.35 * Math.sin(Math.PI * u); P.lf = a.f * 0.3 - 0.2 * (1 - slam); P.lr = a.r * 0.3; P.nod = -0.1 + 0.3 * slam;
  for (const s of [-1, 1]) H(P, s, -0.5 + a.f * 1.7 * slam, s * 0.3 + a.r * 1.4 * slam, 2.5 - 1.0 * slam, 1, 3);
  P.wrist[0] = P.wrist[1] = slam;
} });

definePose('catchHigh', { in: 0.06, out: 0.15, dur: 0.5, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o));
  P.lift = arch(u, o?.h ?? 3.0, 0.0, 1.0, 0.75);
  P.crouch = 0.45; P.lf = a.f * 0.2 - 0.1; P.lr = a.r * 0.2; P.nod = -0.25;
  for (const s of [-1, 1]) H(P, s, 0.3 + a.f * 0.6, s * 0.3 + a.r * 0.6, 2.55, 1, 3);
} });

definePose('gatherBall', { in: 0.1, out: 0.16, dur: 0.5, at(p, u, t, o, P) {
  const k = smooth(u / 0.5);
  P.crouch = 0.95; P.drop = 0.35 * k; P.lf = 0.25; P.wide = 0.4; P.nod = 0.45; P.jit = 0.02 * k;
  for (const s of [-1, 1]) H(P, s, 0.7 - 0.2 * k, s * (0.55 - 0.25 * k), -1.2 + 0.9 * k, 1, 1);
} });

definePose('pulled', { in: 0.04, out: 0.16, dur: 0.4, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), out = a.r >= 0 ? 1 : -1;
  P.crouch = 0.55; P.lf = a.f * 1.0; P.lr = a.r * 1.0; P.nod = 0.35; P.turn = -out * 0.3; P.wide = 0.1;
  F(P, -1, -a.f * 1.0 + 0.1, -a.r * 1.0 - 0.35, 0.8); F(P, 1, -a.f * 1.1, -a.r * 1.1 + 0.35, 0.8);   // dragging behind
  for (const s of [-1, 1]) H(P, s, -a.f * 0.9 + 0.1, -a.r * 0.9 + s * 0.8, 0.2, 1, 1);            // arms trailing
} });

definePose('knockedDown', { in: 0.05, out: 0.3, dur: 1.2, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), go = smooth(t / 0.16);
  // thrown away from the source: lean along the push (away from opts.at), sat on the floor
  P.crouch = 1; P.drop = 1.85 * go; P.lf = -a.f * 0.9 * go; P.lr = -a.r * 0.9 * go; P.nod = -0.2 * go; P.wide = 0.45 * go;
  F(P, -1, a.f * 1.3 * go, -0.5, go); F(P, 1, a.f * 1.1 * go, 0.55, go);
  for (const s of [-1, 1]) H(P, s, -a.f * 0.8 - 0.4, s * 1.0, -2.3 * go + 0.5 * (1 - go), 1, 2);
} });

definePose('ankleBroken', { in: 0.03, out: 0.3, dur: 1.4, at(p, u, t, o, P) {
  const a = rel(p, aimAngle(p, o)), out = a.r >= 0 ? 1 : -1, go = smooth(t / 0.2);
  P.crouch = 1; P.drop = 1.9 * go; P.lf = -0.5 * go; P.lr = out * 0.2 * go; P.twist = out * 0.35 * go; P.nod = 0.1; P.turn = out * 0.6;
  F(P, out, a.f * 1.7 * go + 0.3, out * 0.9, go);         // the leg that went
  F(P, -out, 0.4 * go, -out * 0.45, 0.8 * go);
  for (const s of [-1, 1]) H(P, s, -0.7, s * 0.75, -2.5 * go + 0.4 * (1 - go), 1, 2);   // hands behind on the floor
} });

definePose('pinned', { in: 0.05, out: 0.3, dur: 1.2, at(p, u, t, o, P) {
  const go = smooth(t / 0.12), sh = Math.sin(t * 47) * 0.04 * (1 - smooth((t - 0.4) / 0.6));
  P.crouch = 1; P.drop = 1.2 * go; P.lf = 0.1 + sh; P.lr = sh; P.nod = 0.85 * go; P.wide = 0.5; P.jit = 0.015;
  for (const s of [-1, 1]) H(P, s, 0.45, -s * 0.25, 1.05, 1, 3);     // forearms crossed over the head
} });

export const POSES2 = ['lowStance', 'postUp', 'hookRelease', 'scoop', 'flipPass', 'lobPass', 'dunk360', 'dunkOneHand', 'dunkTwoHand', 'catchHigh', 'gatherBall', 'pulled', 'knockedDown', 'ankleBroken', 'pinned'];

// elevation alone (artificial height on whatever the body is doing): opts.h peak ft, opts.peak 0..1
definePose('elevate', { in: 0.02, out: 0.1, dur: 0.6, at(p, u, t, o, P) { P.lift = arch(u, o?.h ?? 2.5, 0, 1, o?.peak ?? 0.5); } });
POSES2.push('elevate');
