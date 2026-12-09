// A dunk, as one connected physical action (runs as the player's current move, family 'dunk'):
//
//   steps / hop / gather2 / load  the approach builds the jump: a long, low penultimate stride, the
//                                 ball swung down and back, a hard plant (one foot keeps the run and
//                                 turns it into lift; two feet re-gather, sink deep and explode)
//   rise                          the arms swing the ball up; the free knee drives (one foot) or the
//                                 legs tuck (two feet); near the top the legs pull up (the "hang")
//   wind                          the technique's own path (dunk/techniques.js): a windmill circle, a
//                                 cock-back, a transfer between the legs, a 360 - in the athlete's own
//                                 frame, only as far as the arms reach, held by a hand that can slip;
//                                 it ends over the near edge of the ring
//   slam                          the hand drives the ball down through the ring; the ball leaves the
//                                 hand just above it with the hand's real speed (scoring stays
//                                 physical); the hands hit the ring with a force from the dunk's power
//   hang                          hold K: a pendulum from the actual grip points (WASD swings)
//   after                         the body follows through, lands with its momentum, recovers
//
// Nothing here moves the body except through the rig: the jump is a real jump, the flight is
// ballistic, the arm can't stretch, the ball is never anywhere the hands aren't.
import { G, fwd, rgt, clamp, lerp, smooth, wrap } from '../mathx.js';
import { RIM_Z } from '../config.js';
import { CAL, curve3 } from '../shoot/calibration.js';
import { dunkWindow, bodyState, bestTakeoff, plannedTakeoff, twoFootPush, PLANNED_READY, RUNUP_MAX } from './reach.js';
import { selectDunk, DUNKS } from './select.js';
import { techCaps, dunkLabel, spinShare } from './techniques.js';
import { trackAt, trackDemand, gripCap, worldToBody } from './tracks.js';
import { Hang } from './hang.js';
import { RIM_R, BALL_R } from '../hoop.js';
import { planFinish } from '../shoot/finish.js';
import { shotContext } from '../shoot/context.js';

const mixp = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };

export function planDunk(sc, ctx, { foot = 'run', key = false, auto = false, why = '' } = {}) {
  const p = sc.p, d = p.d, sp = ctx.sp;
  const T = sp > 0.5 ? { x: p.vel.x / sp, y: p.vel.y / sp } : ctx.u;
  // two feet: a slow approach, standing under the rim, or an athlete who jumps better off two
  const twoFeet = foot === 'two' || (foot === 'run' && (sp < 0.45 * d.runSpeed || d.form.takeoff < -0.65 || (d.form.takeoff < -0.3 && sp < 0.8 * d.runSpeed)));
  return {
    family: 'dunk', tech: null, ctx, hoop: ctx.hoop, hand: ctx.hand, hands: 1,
    foot: foot === 'air' ? 'air' : twoFeet ? 'two' : 'run',
    why: why || (foot === 'air' ? 'in the air at the rim' : twoFeet ? 'two-foot dunk gather' : 'attacking the rim'),
    keyAt: key ? p.time : null, auto, standing: twoFeet && sp < 2.5,      // (standing: straight into the two-foot load)
    travel: Math.atan2(T.y, T.x), recent: ctx.recent && ctx.recentAgo < 1.5 ? ctx.recent : null,
    seen: { '-1': p.stepAt[-1], 1: p.stepAt[1] }, plants: [],
    demand: d.dunk.tech.oneHand.demand, cands: '',
  };
}

// keep a target within what the arm can reach from the shoulder (the overhead lift included)
function reachClamp(sh, tg, d) {
  const arm = (d.upperArm + d.foreArm) * 0.99, armUp = arm + d.shrug;
  const dx = tg.x - sh.x, dy = tg.y - sh.y, dz = tg.z - sh.z;
  const e = Math.hypot(dx / arm, dy / arm, dz / (dz > 0 ? armUp : arm));
  if (e <= 1) return tg;
  return { x: sh.x + dx / e, y: sh.y + dy / e, z: sh.z + dz / e };
}

export function dunkBody(sc, m, dt) {
  const p = sc.p, plan = m.plan, J = p.J, d = p.d, h = plan.hoop;
  plan.pt = (plan.pt || 0) + dt;
  const yr = wrap(p.torsoAng - (plan.prevTorso ?? p.torsoAng)) / Math.max(dt, 1e-4);
  plan.yawRate = (plan.yawRate || 0) + (yr - (plan.yawRate || 0)) * Math.min(1, dt * 20); plan.prevTorso = p.torsoAng;
  const toRim = Math.atan2(h.y - p.pos.y, h.x - p.pos.x), A = fwd(toRim);
  const s = plan.hand, F = fwd(p.torsoAng), Rt = rgt(p.torsoAng), kA = d.armScale;
  const sp = Math.hypot(p.vel.x, p.vel.y), travel = sp > 1 ? Math.atan2(p.vel.y, p.vel.x) : plan.travel;
  const ov = {};
  sc.info.phase = plan.phase; sc.info.tech = plan.tech ? 'dunk: ' + plan.tech : 'dunk'; sc.info.why = plan.why;
  // the ball swung low and back on the ball side (approach), between the knees (two-foot load)
  const low = { x: J.hipC.x + F.x * 0.15 * kA + Rt.x * s * 0.55 * kA, y: J.hipC.y + F.y * 0.15 * kA + Rt.y * s * 0.55 * kA, z: J.hipC.z + 0.2 * kA };
  const knees = { x: J.hipC.x + F.x * 0.55 * kA, y: J.hipC.y + F.y * 0.55 * kA, z: J.hipC.z - 0.35 * kA };
  const overhead = { x: J.head.x + A.x * 0.3 * kA, y: J.head.y + A.y * 0.3 * kA, z: J.head.z + 0.6 * kA };
  const two = { kind: 'two', hand: s, dir: toRim };

  // ---------------- the approach
  if (plan.phase === 'steps') {
    const inDir = p.input?.dir;
    const T = inDir && (inDir.x || inDir.y) ? inDir : fwd(travel);
    const n = plan.plants.length;
    // (the last strides: a long gather step, then the penultimate sinks the hips; quick, purposeful)
    // stride adjustment: time the next plant to land on the takeoff spot (cadence up = shorter step)
    if (plan.adj && p.gaitS) {
      const g = p.gaitS, gone = Math.hypot(p.pos.x - plan.adj.from.x, p.pos.y - plan.adj.from.y);
      const sw = p.feet.find((f) => !f.planted), psi = sw ? (g.phase + (sw.side === 1 ? 0 : 0.5) + 1) % 1 : 0;
      const tWant = Math.max(0.03, (plan.adj.dist - gone) / Math.max(4, sp)), base = g.cycleT * (plan.cadK || 1.12);
      if (sw) plan.cadK = clamp(((1 - psi) * base) / tWant, 0.85, 1.75);
    }
    Object.assign(ov, { shotBall: low, grip: two, dir: T, crouch: n >= 1 ? 0.58 : 0.4, cadenceK: plan.cadK || 1.12 });
    p.footReq = {};
    for (const ft of p.feet) if (!ft.planted) p.footReq[ft.side] = n === 0 ? { f: 0.32, w: 0 } : { f: 0.18, w: -0.06 };
    for (const side of [-1, 1]) if (p.stepAt[side] > plan.seen[side] + 1e-6) {
      plan.seen[side] = p.stepAt[side]; plan.plants.push(side);
      if (plan.foot === 'two') {
        // the jump stop goes in where the two-foot jump will reach best: hop now, or one more stride?
        const k = plan.plants.length, ready = PLANNED_READY * (d.dunk.windUp || 1);
        const now = dunkWindow(p, h, plannedTakeoff(p, h, { feet: 'two', steps: 0 }), 1, { ready }).score;
        const nxt = dunkWindow(p, h, plannedTakeoff(p, h, { feet: 'two', steps: 1 }), 1, { ready }).score;
        plan.cmp = [now, nxt];
        if (k >= 4 || now >= nxt - 0.05) { plan.phase = 'hop'; plan.pt = 0; plan.hopFoot = side; }
        break;
      }
      // which plant becomes the takeoff, and where: the athlete adjusts the last strides (like a long
      // jumper's run-up) so the flight puts the hand over the front of the ring near its top - the
      // final step quickened / shortened to plant on the spot, a quick takeoff off this plant if
      // they're already there, another stride if still far
      const k = plan.plants.length, bt = bestTakeoff(p, h, 1);
      plan.bt = bt; plan.plantD = Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
      let go = k >= 3 || bt.s < 0.3 || (k >= 2 && bt.s < 0.75);
      if (!go) {
        const sp0 = Math.max(4, sp), g = p.gaitS, stepT = g?.cycleT ? g.cycleT / 2 : 0.27;
        // the soonest the other foot can come down (the stride can only be quickened so much): if
        // that's already past the ideal spot, compare taking off right here instead
        const psi = g ? (g.phase + (-side === 1 ? 0 : 0.5) + 1) % 1 : 0.5;
        const sMin = g ? ((1 - psi) * g.cycleT * (plan.cadK || 1.12)) / 1.75 / stepT : 0.5;
        if (sMin > bt.s + 0.12) {
          const ready = PLANNED_READY * (d.dunk.windUp || 1);
          const now = dunkWindow(p, h, plannedTakeoff(p, h, { feet: 'one', steps: 0 }), 1, { ready }).score;
          const nxt = dunkWindow(p, h, plannedTakeoff(p, h, { feet: 'one', steps: sMin }), 1, { ready }).score;
          plan.cmp = [now, nxt, sMin];
          if (now >= nxt - 0.15) go = true;            // (a stride that can't be timed exactly: only for a clear gain)
        }
        plan.adj = !go && bt.s <= 1.35 ? { from: { x: p.pos.x, y: p.pos.y }, dist: bt.s * sp0 * stepT } : null;
      }
      if (go) {
        plan.takeoff = side;
        // one foot: the run becomes lift, most of it keeps carrying toward the rim
        if (p.requestJump(1, { shot: true, foot: side, keep: 0.62, jv: d.shot.jumpOne * jumpVar(sc, d), vzAdd: d.shot.convert * Math.min(sp, 1.1 * d.runSpeed, RUNUP_MAX), loadT: 0.055, dir: travel })) { plan.phase = 'load'; plan.pt = 0; p.onDunk?.(p, 'plant', { feet: 1, speed: sp }); }
        break;
      }
    }
    if (plan.phase === 'steps' && plan.pt > 0.14 && n === 0 && sp < 2.5) { plan.foot = 'two'; plan.phase = 'gather2'; plan.pt = 0; }
    return ov;
  }
  if (plan.phase === 'hop') {
    // a hop into a two-foot plant (jump stop) - the body re-gathers under itself
    Object.assign(ov, { shotBall: low, grip: two, crouch: 0.5, faceAt: toRim });
    if (!plan.hopStarted) { if (p.requestJump(0.26, { shot: true, foot: plan.hopFoot, keep: 0.68, loadT: 0.04, dir: travel })) plan.hopStarted = true; }
    else if (!p.grounded) plan.hopAir = true;
    else if (plan.hopAir) { plan.phase = 'gather2'; plan.pt = 0; p.onDunk?.(p, 'plant', { feet: 2, speed: sp }); }
    ov.air = { tuck: 0.15, reach: 0.85 }; ov.land = { stick: true, demand: plan.demand * 0.5 };
    return ov;
  }
  if (plan.phase === 'gather2') {
    // two feet: sink deep, the ball swings down between the knees, then everything explodes up
    if (!plan.jumpAsked) {
      // (drift in so the top of the jump is just in front of the rim: the hand goes up and over)
      const dR = Math.hypot(h.x - p.pos.x, h.y - p.pos.y), along = 0.4 * (p.vel.x * A.x + p.vel.y * A.y);
      const inK = twoFootPush(dR, d.jumpVel * 1.04, along);
      if (p.requestJump(1.04, { shot: true, keep: 0.4, push: { x: A.x * inK, y: A.y * inK }, loadT: d.loadTime * 1.3, jv: d.jumpVel * jumpVar(sc, d) })) plan.jumpAsked = true;
    }
    const u = clamp(plan.pt / (d.loadTime * 1.3), 0, 1);
    Object.assign(ov, { shotBall: mixp(low, knees, smooth(u)), grip: two, crouch: 0.78, faceAt: toRim, speedMul: 0.3 });
    if (!p.grounded) enterRise(sc, plan, p, 2);
    return ov;
  }
  if (plan.phase === 'load') {
    Object.assign(ov, { shotBall: low, grip: two, crouch: 0.55, pivot: plan.takeoff, dir: fwd(travel) });
    if (!p.grounded) enterRise(sc, plan, p, 1);
    return ov;
  }

  // ---------------- in the air
  const ta = p.time - (plan.tTake ?? p.time);
  const tLeft = (p.vz + Math.sqrt(Math.max(0, p.vz * p.vz + 2 * G * Math.max(0, p.z)))) / G;
  const apexIn = p.vz / G;
  // legs: one foot - the free knee drives up; two feet - tucked; near the top they pull up (the hang)
  const hangLook = clamp(1 - Math.abs(apexIn) / 0.18, 0, 1);
  const free = plan.feet === 1 ? -(plan.takeoff || -s) : -s, take = plan.feet === 1 ? (plan.takeoff || -s) : 0;
  ov.air = plan.feet === 1
    ? { knee: { side: free, amt: 0.85 }, tuck: 0.15 + 0.3 * hangLook, reach: 0.84, dir: travel }
    : { tuck: 0.28 + 0.25 * hangLook, reach: 0.84, dir: travel };
  ov.land = { demand: plan.demand * (1 + 0.6 * (plan.rot || 0) / 360) };
  // facing: square to the rim - unless spinning (the spin turns the body) or going under it (reverse)
  const spinning = !!plan.rot || Math.abs(p.spinLeft) > 0.01;
  const D = DUNKS[plan.tech] || DUNKS.oneHand;
  if (!spinning) ov.faceAt = D.under ? travel : toRim;

  if (plan.phase === 'rise') {
    // the arm swing carries the ball up overhead, both hands (tucked in tight if already spinning)
    const k = smooth(clamp(ta / 0.2, 0, 1));
    const from = plan.riseFrom ? { x: p.pos.x + plan.riseFrom.x, y: p.pos.y + plan.riseFrom.y, z: p.z + plan.riseFrom.z } : low;
    const chest = { x: J.chest.x + F.x * 0.7 * kA, y: J.chest.y + F.y * 0.7 * kA, z: J.chest.z + 0.1 };
    Object.assign(ov, { shotBall: mixp(from, spinning ? chest : overhead, k), grip: { ...two, dir: p.torsoAng }, lean: { f: -0.08, r: 0 } });
    readDunkArrows(sc, plan, p);
    if (plan.keyAt != null && !plan.tech && (ta > 0.1 || plan.arrows.length || plan.rotAsked) && !(arrowPending(plan, p) && ta < 0.3)) decide(sc, m, plan, p);
    // (decided already, still rising: a hold maturing or a second tap changes the request before the wind-up
    // starts - the earlier it's known, the more of the flight the bigger dunk has)
    else if (plan.tech && plan.keyAt != null) { const w = wantFrom(sc, plan, p); if (w && w.key !== plan.wantKey) { replan(sc, m, plan, p); if (m.plan !== plan) return ov; } }
    if (m.plan !== plan) return ov;           // (became a layup)
    if (p.grounded && ta > 0.1) return { done: true };   // never asked to dunk: came down with it
    return ov;
  }

  if (plan.phase === 'wind') {
    // the technique's path: the ball goes where the dunk takes it, in the athlete's own frame
    const u = clamp((p.time - plan.windT0) / Math.max(0.05, plan.slamAt - plan.windT0), 0, 1);
    // a late arrow (or a held / double-tapped one maturing) can still change it early in the wind-up
    readDunkArrows(sc, plan, p);
    if (u < 0.55) {
      const w = wantFrom(sc, plan, p);
      if (w && w.key !== plan.wantKey) { replan(sc, m, plan, p); if (m.plan !== plan || plan.phase !== 'wind') return ov; }
    }
    const tr = trackAt(p, plan, u), who = tr.who, hand = who === 'o' ? -plan.hand : plan.hand;
    const tgt = reachClamp(who === 'b' ? J.shC : J.sh[hand], tr.pos, d);
    const kind = who === 'b' ? 'two' : plan.cuff && (tr.grip === 'palm' || tr.grip === 'sling') ? 'cuff' : tr.grip;
    Object.assign(ov, { shotBall: tgt, shotBallK: 120, shotBallV: 80, grip: { kind, hand, dir: u > 0.85 ? toRim : p.torsoAng } });
    // shoulders lift as the ball goes up over the head; a free arm goes out for balance
    const up = clamp((tgt.z - J.shC.z) / (0.75 * (d.upperArm + d.foreArm)), 0, 1);
    ov.shrug = who === 'b' ? { 1: up, '-1': up } : { [hand]: up };
    if (who !== 'b') ov.hands = { [-hand]: freeArm(J, hand, A, Rt, kA) };
    if (D.legs) Object.assign(ov.air, D.legs(u, { free, take, s: plan.hand }));
    ov.lean = D.lean ? D.lean(u) : { f: 0.15 * u, r: 0 };
    // can the hand hold on through that swing?
    if (plan.fumbleAt != null && u >= plan.fumbleAt) { plan.fumbled = true; release(sc, plan, p, 'slip'); return ov; }
    if (u > 0.08 && p.time > plan.gripGrace && D.swing && gripSlips(plan, p, kind, dt)) { release(sc, plan, p, 'slip'); return ov; }
    else if (p.time <= plan.gripGrace) { plan.bv = null; plan.aEma = null; }
    if (u >= 1 || p.time >= plan.slamAt || tLeft < 0.12) { plan.phase = 'slam'; plan.pt = 0; plan.slamFrom = { x: p.ball.x, y: p.ball.y, z: p.ball.z }; }
    return ov;
  }

  const sh = J.sh[plan.slamHand ?? s];
  if (plan.phase === 'slam') {
    // driven down over the ring; the ball leaves the hand just above the rim plane
    const v = clamp(plan.pt / CAL.dunk.slamDur, 0, 1);
    const R = plan.releasePt, hand = plan.slamHand;
    let tgt = mixp(plan.slamFrom, R, smooth(v));
    tgt = reachClamp(D.hands === 2 ? J.shC : sh, tgt, d);
    Object.assign(ov, { shotBall: tgt, shotBallK: 120, shotBallV: 90, grip: D.hands === 2 ? two : { kind: plan.cuff ? 'cuff' : 'palm', hand, dir: toRim } });
    ov.lean = D.lean ? D.lean(1) : { f: 0.42, r: 0 };
    ov.shrug = D.hands === 2 ? { 1: 1, '-1': 1 } : { [hand]: 1 };
    if (D.hands === 1) ov.hands = { [-hand]: freeArm(J, hand, A, Rt, kA) };
    if (D.legs) Object.assign(ov.air, D.legs(1, { free, take, s: plan.hand }));
    // the ball can't go through the iron: if it meets the ring before it's over the opening, that's it
    const b = p.ball, c = h.rimCenter(), hd = Math.hypot(b.x - c.x, b.y - c.y);
    const ringD = Math.hypot(hd - RIM_R, b.z - h.rimZAt(b.x));
    if (ringD < BALL_R + 0.03 && b.z < c.z + BALL_R * 0.8 && !(hd < RIM_R - BALL_R * 0.6)) { plan.stuffed = true; release(sc, plan, p, 'stuffed'); }
    else if (v >= 1) release(sc, plan, p, 'slam');
    return ov;
  }
  if (plan.phase === 'hang') {
    const st = plan.hang.step(dt, p.input);
    // the iron creaks under a swinging body (louder the harder it pulls)
    if (plan.hang.t - (plan.creakAt ?? -1) > 0.38 && st.tension > 0.8 * plan.hang.lb) { plan.creakAt = plan.hang.t; p.onDunk?.(p, 'creak', { k: st.tension / (1.6 * plan.hang.lb) }); }
    // hands stay on the ring, arms straight, shoulders lifted; the body hangs below and swings
    ov.hands = Object.fromEntries(plan.hangHands.map((side, i) => [side, { ...st.pivot.g[i] }]));
    ov.handK = 70; ov.shrug = { 1: 1, '-1': 1 };
    ov.facingAbs = plan.hangFace; ov.torsoAbs = plan.hangFace; ov.headAbs = plan.hangFace;
    delete ov.faceAt;
    const lx = st.pivot.x - st.com.x, ly = st.pivot.y - st.com.y;
    ov.leanAbs = { x: lx * 0.6, y: ly * 0.6 };
    ov.air = { tuck: plan.hang.t < 0.35 ? 0.55 : 0.25, reach: 0.9, dir: plan.hangFace };
    const t = plan.hang.t, held = sc.held;
    const done = plan.hangMode === 'held' ? !held || t > d.dunk.hangGrip : t > plan.hangAuto;
    if (done) {
      p.hangState = null; plan.phase = 'after'; plan.pt = 0;
      p.onDunk?.(p, 'letgo', { t });
    }
    return ov;
  }
  // ---------------- after: arms come through and down, legs reach for the floor, land, recover
  const fs = plan.slamHand ?? s;
  if (p.grounded && plan.landAt == null) { plan.landAt = p.time; p.onDunk?.(p, 'land', { v: plan.lastVz || 10, power: plan.power || 0 }); }
  if (!p.grounded) plan.lastVz = -p.vz;
  const fu = clamp(plan.pt / 0.35, 0, 1);
  if (!p.grounded && fu < 1) {
    const down = { x: sh.x + A.x * 0.9 * kA, y: sh.y + A.y * 0.9 * kA, z: sh.z + lerp(0.9, -0.2, fu) * kA };
    ov.hands = { [fs]: down, [-fs]: { x: J.sh[-fs].x - Rt.x * fs * 0.8 * kA, y: J.sh[-fs].y - Rt.y * fs * 0.8 * kA, z: J.sh[-fs].z + 0.1 } };
    ov.handK = 24;
  }
  ov.air = { reach: 0.92, tuck: 0.05, dir: travel };
  if (p.grounded) {
    ov.air = null; ov.speedMul = 1; delete ov.faceAt;
    const since = p.time - plan.landAt, moving = (p.input?.dir?.x || p.input?.dir?.y);
    if (since > 0.15 && (since > 0.45 || moving)) return { done: true };
  }
  return ov;
}

// the free arm out to the side and a little back, for balance
function freeArm(J, hand, A, Rt, kA) {
  const o = -hand;
  return { x: J.sh[o].x + Rt.x * o * 0.85 * kA - A.x * 0.2, y: J.sh[o].y + Rt.y * o * 0.85 * kA - A.y * 0.2, z: J.sh[o].z + 0.35 };
}

// Can the hand hold the ball through this? The pull it takes is the ball's acceleration relative to
// the falling body (smoothed over a few hundredths); one hand holds so much (palm, or more cuffed),
// two hands anything. Held over the limit for a moment: it slips out.
function gripSlips(plan, p, kind, dt) {
  const b = p.ball; if (!b) return false;
  if (plan.bv && dt > 0) {
    const ax = (b.vx - plan.bv.x) / dt, ay = (b.vy - plan.bv.y) / dt, az = (b.vz - plan.bv.z) / dt + G;
    const a = Math.hypot(ax, ay, az) / G;
    plan.aEma = plan.aEma == null ? a : plan.aEma + (a - plan.aEma) * Math.min(1, dt / 0.05);
  }
  plan.bv = { x: b.vx, y: b.vy, z: b.vz };
  if (kind === 'two' || plan.aEma == null) { plan.overT = 0; return false; }
  plan.peakG = Math.max(plan.peakG || 0, plan.aEma);
  const cap = gripCap(p.d, kind, plan.techSkill) * (1 + (plan.gripLuck || 0));
  plan.overT = plan.aEma > cap ? (plan.overT || 0) + dt : 0;
  return plan.overT > 0.06;
}

// no two jumps are quite the same: the plant, the timing of the swing (a few % of takeoff speed,
// less for a practised dunker) - at the margin this decides whether the hand gets over the rim
function jumpVar(sc, d) {
  if (sc.noError) return 1;
  return 1 + sc.gauss() * (0.01 + 0.02 * (1 - d.dunk.skill));
}

function enterRise(sc, plan, p, feet) {
  plan.phase = 'rise'; plan.pt = 0; plan.tTake = p.time; plan.feet = feet; plan.vz0 = p.vz;
  plan.riseFrom = { x: p.ball.x - p.pos.x, y: p.ball.y - p.pos.y, z: p.ball.z - p.z };
  p.onDunk?.(p, 'takeoff', { feet, vz: p.vz, speed: Math.hypot(p.vel.x, p.vel.y) });
}

// ---------------- arrows in the air: shape the dunk
// (relative to where the body is travelling and the hand the ball is in)
//   ahead: two-hand power (held: extended reach)       back: tomahawk (held: cock-back; twice: double clutch)
//   ball side: windmill                                 across: switch hands (twice / a flashy dunker: between the legs)
//   back + ball side: backscratcher                     back + across: behind the back
//   ahead + ball side: side-arm                         ahead + across: Statue of Liberty
//   a rolled arrow (hold one, tap the next): rock the cradle          F: 360 (180 if there's no time) - with any of them
const ARROW_DUNK = { ahead: 'power', back: 'tomahawk', ball: 'windmill', across: 'switchHands', backBall: 'backscratcher', backAcross: 'behindBack', aheadBall: 'sideArm', aheadAcross: 'liberty', roll: 'cradle' };
function arrowClass(e, plan) {
  const T = fwd(plan.travel), R = rgt(plan.travel), a = e.dir;
  const along = a.x * T.x + a.y * T.y, lat = (a.x * R.x + a.y * R.y) * plan.hand;
  if (along > 0.8) return 'ahead';
  if (along < -0.8) return 'back';
  if (Math.abs(along) < 0.35) return lat > 0 ? 'ball' : 'across';
  return (along > 0 ? 'ahead' : 'back') + (lat > 0 ? 'Ball' : 'Across');
}
function readDunkArrows(sc, plan, p) {
  const g = p.db?.gest;
  plan.arrows ??= [];
  if (g) for (const e of g.buffer) {
    if (e.used || e.t < (plan.arrowSince ?? plan.t0 - 0.15)) continue;
    e.used = true;
    plan.arrows.push({ c: e.anchor ? 'roll' : arrowClass(e, plan), t: e.t, e });
  }
  // F in the air spins the body (rig): that's a rotation dunk
  if (Math.abs(p.spinLeft) > 0.1 && !plan.rotAsked && !plan.rot) plan.rotAsked = Math.sign(p.spinLeft);
}
// A held arrow (cock-back, extended reach) or a second tap (double clutch, between the legs) starts
// as the tap version at once and turns into the bigger dunk when it shows - the motion flows on from
// wherever the ball is. Only a just-pressed key waits a moment, for a diagonal's second key.
const HOLD_T = 0.15, DOUBLE_T = 0.32;
function arrowPending(plan, p) {
  const A = plan.arrows || [], last = A[A.length - 1];
  if (!last) return false;
  // (a key still held may be the first half of a roll - hold one, tap the next: the cradle. A hold that matures
  // after this re-plans while still rising: see the rise phase)
  return p.time - last.t < (p.db?.gest?.isHeld(last.e) ? 0.12 : 0.05);
}
// (the realism overhaul's dunks take the gestures nobody used yet - the tap, hold and double-tap of every
// arrow - so everything that worked before still does the same thing:
//   ahead twice: superman          ball side held: extended windmill   ball side twice: reverse windmill
//   across held: switch-hand tomahawk (under the rim: the under-the-rim switch)
//   back + ball side held: side-cocked tomahawk                   back + ball side twice: cuffed tomahawk
//   back + across twice: reverse between the legs                 ahead + ball side held: side windmill
//   ahead + across held: scoop dunk           F for a two-hand dunker: two-hand 360
// the rest - the two-hand windmill, the throwdown, the clutches, the flushes, the long tomahawk, the double
// windmill - come when the athlete picks for themselves (dunk/select.js), out of their own package)
function wantFrom(sc, plan, p) {
  const d = p.d, S = d.dunkStyle, g = p.db?.gest, A = plan.arrows || [], last = A[A.length - 1];
  // (tests: ask for one dunk directly, through the same request path an arrow takes - devtest-dunks.js)
  if (sc.forceDunk?.tech && DUNKS[sc.forceDunk.tech]) { const t = sc.forceDunk.tech, r = sc.forceDunk.rot ?? DUNKS[t].rot ?? 0; return { tech: t, rot: r, key: `${t}/${r}` }; }
  let tech = null;
  if (last) {
    const prev = A[A.length - 2], dbl = prev && prev.c === last.c && last.t - prev.t < 0.32;
    // (a hold that has matured stays a hold after the key comes up - the request doesn't flip back)
    if (g?.isHeld(last.e) && p.time - last.t > HOLD_T) last.held = true;
    const held = !!last.held;
    tech = ARROW_DUNK[last.c];
    if (last.c === 'back') tech = dbl ? 'clutch' : held ? 'cockBack' : (S.hands || 0) > 0.4 ? 'tomahawk2' : 'tomahawk';
    if (last.c === 'ahead') tech = dbl ? 'superman' : held ? 'extend' : 'power';
    if (last.c === 'ball') tech = dbl ? 'reverseMill' : held ? 'bigMill' : 'windmill';
    if (last.c === 'across') tech = held ? (plan.under ? 'underSwitch' : 'switchBack') : dbl || ((S.flash || 0) > 0.3 && d.dunk.tech.betweenLegs.skill > 0.6) ? 'betweenLegs' : 'switchHands';
    if (last.c === 'backBall') tech = dbl ? 'cuffHawk' : held ? 'sideHawk' : 'backscratcher';
    if (last.c === 'backAcross') tech = dbl ? 'legsReverse' : 'behindBack';
    if (last.c === 'aheadBall') tech = held ? 'sideMill' : 'sideArm';
    if (last.c === 'aheadAcross') tech = held ? 'scoopDunk' : 'liberty';
  }
  let rot = plan.rotAsked ? 360 : 0;
  if (plan.under && tech && !DUNKS[tech].under) { tech = DUNKS[tech].hands === 2 ? 'reverse2' : 'reverse'; if (rot) rot = 180; }
  if (!tech && rot) tech = plan.under ? 'reverse' : (S.hands || 0) > 0.4 ? 'd360two' : 'd360';
  if (!tech) return null;
  rot = rot || DUNKS[tech].rot || 0;
  if (plan.under && rot >= 300) rot = 180;
  return { tech, rot, key: `${tech}/${rot}` };
}

// K: can this be a dunk from here? which one? when does the hand get there?
function decide(sc, m, plan, p) {
  const h = plan.hoop, d = p.d;
  // will the flight carry under / past the rim? (reverse territory)
  const st = bodyState(p), sp = Math.hypot(st.vx, st.vy);
  if (sp > 2) {
    const ux = h.x - p.pos.x, uy = h.y - p.pos.y, along = (ux * st.vx + uy * st.vy) / sp, lat = Math.abs(ux * st.vy - uy * st.vx) / sp;
    plan.under = along > 0 && along < sp * 0.55 && lat < 2.4 && Math.abs(st.vx) < sp * 0.75;
  }
  const want = wantFrom(sc, plan, p);
  plan.wantKey = want?.key || null;
  for (let tries = 0; tries < 4; tries++) {
    const sel = selectDunk(sc, plan, h, want);
    const goingFor = sel?.why?.startsWith('going for it');
    if (!sel || !(sel.spare > -0.25) || (!sel.when && !goingFor)) {
      if (plan.rotAsked) p.spinFast = false;
      return toLayup(sc, m, plan, p, sel ? `too low for a dunk (${sel.spare.toFixed(2)} ft)` : 'no dunk reachable');
    }
    setup(sc, plan, p, sel);
    // a swinging dunk they chose themselves: if the planned swing pulls harder than they can hold
    // (even cuffed), they don't throw it - the next best dunk instead (an asked-for one goes ahead)
    const D = DUNKS[sel.tech];
    if (!D.swing || sel.why === 'asked for it' || plan.demandG * PLAN_FELT <= gripCap(d, 'cuff', plan.techSkill)) return;
    (plan.exclude ||= new Set()).add(sel.tech);
  }
}
// (the planned path's peak pull, sampled coarsely, runs about twice what the hand actually feels)
const PLAN_FELT = 0.55;
// a changed request mid wind-up: re-plan from where the ball is now (if it comes out the same dunk -
// no air for the bigger one - carry on undisturbed)
function replan(sc, m, plan, p) {
  const want = wantFrom(sc, plan, p);
  plan.wantKey = want?.key || null;
  const sel = selectDunk(sc, plan, plan.hoop, want);
  // (only the dunk that was asked for: if the bigger one doesn't fit any more, the current one goes on - and
  // the record says what was asked for too late)
  if (!sel?.when || sel.why !== 'asked for it' || (sel.tech === plan.tech && sel.rot === plan.rot)) {
    if (want && (want.tech !== plan.tech || (want.rot || 0) !== (plan.rot || 0)) && !plan.lateAsk) { plan.lateAsk = true; plan.why += ` (asked for a ${dunkLabel(want.tech, want.rot)} too late: no air left for it)`; }
    return;
  }
  const was = plan.label;
  setup(sc, plan, p, sel);
  plan.replanned = `${was} -> ${plan.label}`;
}

function setup(sc, plan, p, sel) {
  const h = plan.hoop, d = p.d, D = DUNKS[sel.tech], T = techCaps(d, sel.tech, sel.rot), S = d.dunkStyle;
  plan.tech = sel.tech; plan.rot = sel.rot; plan.hands = D.hands; plan.win = sel.win; plan.sel = sel;
  plan.spinShare = spinShare(d, sel.tech, sel.rot);
  plan.label = dunkLabel(sel.tech, sel.rot);
  plan.why = `${plan.label}: ${sel.why}`; plan.cands = sel.cands;
  // the ball hand: the side they come in on, unless that's a weak hand they avoid (a transfer dunk
  // finishes with the other hand, so that one has to be up to it too)
  const lat = (h.x - p.pos.x) * -Math.sin(plan.travel) + (h.y - p.pos.y) * Math.cos(plan.travel);
  let hand = lat < -0.6 ? 1 : lat > 0.6 ? -1 : d.hand;
  if (D.swap) hand = -hand;                          // (it ends up in the hand on the rim side)
  if (hand !== d.hand && d.shot.weakFinish < 0.5 && !D.swap) hand = d.hand;
  plan.hand = hand; plan.slamHand = D.swap ? -hand : hand;
  // when: the moment the selection found, the wind-up running up to it
  const now = p.time;
  plan.windT0 = now;
  plan.slamAt = now + Math.max(0.08, sel.when.t - CAL.dunk.slamDur * 0.5);
  // (no time for the whole path - a late call: straight up and in)
  plan.direct = plan.slamAt - now < 0.55 * D.time * d.dunk.windUp;
  plan.start = worldToBody(p, hand, p.ball);
  plan.windDur = plan.slamAt - now;
  // a ball still down low (a standing dunk decided early) first has to come up to where the move
  // starts: give that lift its own time at a real hand speed instead of whipping it there
  plan.lead = 0; plan.keyFrom = 0;
  // (an arm circle joins the circle where the ball already is: a windmill from a low ball starts at
  // the bottom of the circle instead of first lifting it to the top)
  if (D.circle && D.keys.length > 3 && !plan.direct) {
    const st0 = plan.start, kd = (k) => Math.hypot(k[1] - st0.f, k[2] - st0.r, k[3] - st0.u);
    for (let i = 1; i < 3; i++) if (kd(D.keys[i]) < kd(D.keys[plan.keyFrom]) - 0.25) plan.keyFrom = i;
  }
  if (D.keys.length && !plan.direct) {
    const k0 = D.keys[plan.keyFrom], a = (d.upperArm + d.foreArm) * 0.99;
    const dist = Math.hypot(k0[1] - plan.start.f, k0[2] - plan.start.r, k0[3] - plan.start.u) * a;
    const t1 = dist / (24 / (d.dunk.windUp || 1));
    plan.lead = clamp(t1 / Math.max(0.05, plan.windDur) - k0[0] * 0.6, 0, 0.45);
  }
  const bv = p.ball, cap = 25;     // (the ball's own motion relative to the body, capped: a sane start)
  const sv = { x: bv.vx - p.vel.x, y: bv.vy - p.vel.y, z: bv.vz - p.vz }, svl = Math.hypot(sv.x, sv.y, sv.z);
  plan.startVel = svl > cap ? { x: (sv.x * cap) / svl, y: (sv.y * cap) / svl, z: (sv.z * cap) / svl } : sv;
  plan.gripGrace = now + 0.06;
  // where it goes down: over the near half of the ring, + this athlete's placement error
  const A = { x: (h.x - p.pos.x), y: (h.y - p.pos.y) }, al = Math.hypot(A.x, A.y) || 1; A.x /= al; A.y /= al;
  const C = CAL.dunk;
  plan.slamPt = { x: h.x - A.x * 0.12, y: h.y - A.y * 0.12, z: RIM_Z + C.ballOver };
  plan.pre = { x: plan.slamPt.x - A.x * D.pre.back, y: plan.slamPt.y - A.y * D.pre.back, z: plan.slamPt.z + D.pre.up };
  // rotation: F's spin is already under way (finish it to the planned amount); a chosen one starts now
  if (sel.rot) {
    const sign = plan.rotAsked || -hand, done = plan.rotAsked ? Math.max(0, 2 * Math.PI - Math.abs(p.spinLeft)) : 0;
    p.spinLeft = sign * Math.max(0, (sel.rot * Math.PI) / 180 - done); p.spinFast = true;
  } else if (plan.rotAsked) {
    // a spin can't be called off in the air (angular momentum): it coasts on, slowed as the body
    // opens up, and whatever's left lands with them
    p.spinFast = false;
  }
  // the grip: palmed, or cuffed when the swing pulls harder than the palm holds
  const dem = trackDemand(p, plan, plan.slamAt - now);
  plan.techSkill = T.skill;
  plan.demandG = dem.one; plan.cuff = !!D.swing && dem.one > gripCap(d, 'palm', T.skill) * 0.9;
  plan.gripLuck = sc.noError ? 0 : sc.gauss() * 0.1 * (1.4 - d.dunk.skill);
  plan.bv = null; plan.aEma = null; plan.overT = 0; plan.peakG = 0;
  // a hand-to-hand transfer (switch, behind the back, between the legs) can be fumbled: likelier the
  // less practised they are at it, the harder the dunk, and the more it's rushed
  plan.fumbleAt = null;
  const ti = D.keys.findIndex((k, i) => k[5] === 'b' && D.keys.slice(i + 1).some((q) => q[5] === 'o'));
  if (D.swap && ti >= 0 && !sc.noError) {
    const pf = (0.06 + 0.6 * Math.pow(1 - T.skill, 1.3)) * (D.diff - 0.5) + 0.6 * sel.rush;
    if (sc.rng() < pf) plan.fumbleAt = D.keys[ti][0] + 0.05;
    plan.fumbleP = +pf.toFixed(2);
  }
  // placement: skill with this dunk, how hard it is, a thin margin, rushing it, spinning, turning
  const thin = Math.max(0, 0.3 - sel.spare);
  const sig = curve3(C.place, d.dunk.skill) * T.sig * (C.techBase[sel.tech] ?? D.diff) * (1 + C.thin * thin) * (1 + 2.5 * sel.rush)
    * (1 + 0.25 * (sel.rot || 0) / 360) * (1 + Math.min(1, Math.abs(plan.yawRate || 0) * 0.1));
  const g = () => (sc.noError ? 0 : sc.gauss());
  const ea = g() * sig, el = g() * sig;
  plan.place = { a: ea, l: el, sig };
  plan.releasePt = { x: h.x - A.x * 0.05 + A.x * ea - A.y * el, y: h.y - A.y * 0.05 + A.y * ea + A.x * el, z: RIM_Z + 0.06 };
  plan.power = clamp((0.35 + 0.65 * ((D.power + 1) / 2) + 0.15 * (S.power || 0)) * (1 - 0.4 * sel.rush), 0, 1.2);
  plan.demand = T.demand * (1 + 0.3 * (D.diff - 1));
  plan.phase = 'wind'; plan.pt = 0;
}

function toLayup(sc, m, plan, p, why) {
  const ctx = shotContext(p, sc.hoops);
  const lp = planFinish({ tech: 'airLayup', why: why + ': lays it up instead', cands: 'airLayup' }, ctx, p);
  // (release near the top - but before the drift carries them in under the rim)
  const hd = Math.hypot(plan.hoop.x - p.pos.x, plan.hoop.y - p.pos.y), vin = Math.max(0.1, (p.vel.x * (plan.hoop.x - p.pos.x) + p.vel.y * (plan.hoop.y - p.pos.y)) / Math.max(0.1, hd));
  const tArrive = Math.max(0.1, (hd - 2.6) / vin);
  Object.assign(lp, { t0: plan.t0, pt: 0, phase: 'air', airStart: true, prevTorso: p.torsoAng, yawRate: 0, tTake: p.time, tPref: Math.max(0.1, Math.min(p.vz > 0 ? (p.vz / G) * 0.85 : 0.12, tArrive)), minPrep: 0.12, arrowSince: plan.arrowSince });
  m.plan = lp; sc.last = lp;
  sc.info = { tech: 'airLayup', why: lp.why, cands: lp.cands, phase: 'air' };
}

// the ball leaves the hand(s): a free ball with the slam's real velocity; the hands hit the ring.
// (slip: it got away mid-swing and flies off the way the hand was taking it)
function release(sc, plan, p, how) {
  const h = plan.hoop, d = p.d, b = p.ball, D = DUNKS[plan.tech] || DUNKS.oneHand;
  if (!b) return;
  const A = unit(h.x - p.pos.x, h.y - p.pos.y);
  let vx, vy, vz;
  if (how === 'slip') { vx = b.vx; vy = b.vy; vz = b.vz; }
  else {
    const down = d.dunk.slam * (D.slamK ?? (D.hands === 2 ? 0.9 : 0.85)) * (1 - 0.3 * (plan.sel?.rush || 0));
    // horizontal: the body's carry, and the hand pushing it toward the release point
    vx = p.vel.x * 0.35 + (plan.releasePt.x - b.x) * 6; vy = p.vel.y * 0.35 + (plan.releasePt.y - b.y) * 6;
    vz = how === 'stuffed' ? Math.min(b.vz, -4) : -down;
  }
  const tag = how === 'stuffed' ? ' (stuffed)' : how === 'slip' ? (plan.fumbled ? ' (fumbled)' : ' (slipped)') : '';
  const rec = {
    tech: 'dunk: ' + (plan.label || plan.tech) + tag, why: plan.why, cands: plan.cands, cat: 'dunk', pts: 2,
    D: +Math.hypot(h.x - b.x, h.y - b.y).toFixed(1), hand: D.hands === 2 ? 'both' : plan.slamHand > 0 ? 'R' : 'L',
    from: p.lastTakeoff || { x: p.pos.x, y: p.pos.y }, R: { x: b.x, y: b.y, z: b.z }, aim: plan.releasePt, ideal: null,
    sig: { s: 0, a: 0, side: 0, place: plan.place.sig, causes: [`dunk skill ${(d.dunk.skill * 99).toFixed(0)}`, `margin ${plan.sel?.spare?.toFixed(2)} ft`, plan.sel?.rush > 0.02 ? `rushed ${(plan.sel.rush * 100).toFixed(0)}%` : 'full wind-up'] },
    e: { s: 0, a: 0, side: 0 }, place: { a: plan.place.a, l: plan.place.l }, vel: { x: vx, y: vy, z: vz }, hoop: h, dir: A, t: p.time,
    relZ: +b.z.toFixed(2), tRel: +(p.time - plan.tTake).toFixed(3), tPref: 0, held: how, prepT: +(p.time - plan.t0).toFixed(3),
    dunk: {
      tech: plan.tech, rot: plan.rot || 0, spin: plan.rot || 0, label: plan.label, power: plan.power, margin: plan.sel?.spare,
      height: +(p.z).toFixed(2), head: +(p.z + d.H).toFixed(2), contest: plan.sel?.sit?.contest || 0, speed: +Math.hypot(p.vel.x, p.vel.y).toFixed(1),
      stuffed: how === 'stuffed', slipped: how === 'slip', cuff: !!plan.cuff, rush: +(plan.sel?.rush || 0).toFixed(2),
      peakG: +(plan.peakG || 0).toFixed(1), demandG: +(plan.demandG || 0).toFixed(1), replanned: plan.replanned || null,
    },
  };
  plan.rec = rec;
  sc.log.push(rec); if (sc.log.length > 400) sc.log.shift();
  p.onShoot?.(p, { x: b.x, y: b.y, z: b.z, vx, vy, vz, w: { x: -A.y * 6, y: A.x * 6, z: 0 }, rec });
  p.ball = null;
  if (how === 'slip') { p.onDunk?.(p, 'slip', { tech: plan.tech, g: plan.peakG }); plan.phase = 'after'; plan.pt = 0; return; }
  // the hands hit the ring (soft drop-in .. violent power slam)
  const I = CAL.dunk.impactLb, lb = lerp(I[0], I[1], clamp((plan.power - 0.2) / 1, 0, 1)) * (D.hands === 2 ? 1.15 : 1) * Math.sqrt(d.mass);
  const handPt = h.rimPoint(b.x, b.y);
  if (how !== 'stuffed') h.slamImpact(lb, handPt.x, 0.035 + 0.02 * plan.power);
  p.onDunk?.(p, how === 'stuffed' ? 'stuffed' : 'slam', { lb, power: plan.power, tech: plan.tech, rot: plan.rot, height: p.z, speed: Math.hypot(p.vel.x, p.vel.y), hoop: h });
  // grab the rim? hold K to hang; a big dunk (or a hanger) may grab it briefly on its own
  const S = d.dunkStyle, held = sc.held;
  const autoGrab = how !== 'stuffed' && ((S.rimHang || 0) > 0.25 || (plan.power > 0.9 && sc.rng() < 0.4 + 0.4 * (S.rimHang || 0)));
  const reachable = Math.hypot(handPt.x - p.J.chest.x, handPt.y - p.J.chest.y) < 3.2;
  if ((held || autoGrab) && how !== 'stuffed' && reachable) {
    const u = unit(p.vel.x || A.x, p.vel.y || A.y);
    const lat = { x: -A.y, y: A.x };
    const grips = D.hands === 2
      ? [h.rimPoint(handPt.x + lat.x * 0.45, handPt.y + lat.y * 0.45), h.rimPoint(handPt.x - lat.x * 0.45, handPt.y - lat.y * 0.45)]
      : [handPt];
    plan.hangHands = D.hands === 2 ? [1, -1] : [plan.slamHand];
    if (D.hands === 2 && (grips[0].x - grips[1].x) * lat.x + (grips[0].y - grips[1].y) * lat.y < 0) plan.hangHands = [-1, 1];
    p.spinLeft = 0;
    plan.hang = new Hang(p, h, grips, u);
    p.hangState = plan.hang;
    plan.hangMode = held ? 'held' : 'auto';
    plan.hangAuto = 0.12 + 0.4 * Math.max(0, (S.rimHang || 0) + 0.5) * (0.5 + 0.5 * sc.rng());
    plan.hangFace = Math.atan2(A.y, A.x);
    plan.phase = 'hang'; plan.pt = 0; rec.dunk.hang = true;
    p.onDunk?.(p, 'grab', { hands: grips.length });
  } else { plan.phase = 'after'; plan.pt = 0; }
}
