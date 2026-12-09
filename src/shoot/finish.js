// Finishing at the rim: layups and their variations, as expressions of the one universal shot.
//
// A running layup is a footwork sequence: the ball is gathered, the next foot down is "1" (a long
// gather step, hips lowering), the foot after it is "2" (planted a little ahead: it turns run into
// lift), the athlete takes off from "2" while the other knee drives up with the finishing arm, and
// the ball is carried up and placed off the glass or over the rim. A right-hand finish wants the
// left foot as "2"; when the stride doesn't line up the athlete switches hands, takes off on the
// "wrong" foot, or adds a step - whichever their skills make comfortable.
//
// Arrows during the gather steer the finish ("the ball goes where you point"):
//   side (across the drive)  -> euro step that way
//   back                     -> hop step into a two-foot finish
//   ahead, past the rim      -> reverse on the other side
//   a spin roll (hold + tap) -> 360 in the air
// F in the air also starts a 360 (rotation skill and air time decide whether it comes round).
import { G, fwd, rgt, clamp, lerp, smooth, wrap } from '../mathx.js';
import { RIM_Z } from '../config.js';
import { CAL } from './calibration.js';
import { dunkWindow, plannedTakeoff, PLANNED_READY } from '../dunk/reach.js';

const mixp = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };

// ------------------------------------------------------------ where is this drive taking the athlete?
export function driveRead(ctx, p) {
  const sp = ctx.sp, T = sp > 0.5 ? { x: p.vel.x / sp, y: p.vel.y / sp } : ctx.u;
  const stepT = p.gaitS?.on && p.gaitS.cycleT ? p.gaitS.cycleT / 2 : 0.27;
  const dist = sp * stepT * 1.5 * 0.95 + sp * 0.62 * 0.3;          // two steps + the carry in the air
  const P = { x: p.pos.x + T.x * dist, y: p.pos.y + T.y * dist };
  const h = ctx.hoop, rx = h.x - P.x, ry = h.y - P.y;
  return {
    T, dist, P,
    Dr: Math.hypot(rx, ry),                                        // distance from the rim at the release
    past: -(rx * T.x + ry * T.y),                                  // > 0: the release would be beyond the rim
    lat: (h.x - p.pos.x) * -T.y + (h.y - p.pos.y) * T.x,           // rim to the right (+) / left (-) of the line
    head: ctx.u.x * T.x + ctx.u.y * T.y,                           // 1 = driving straight at it
    baseline: Math.abs(T.x) < 0.55,                                // running along the baseline (court is along x)
  };
}

// which hand finishes: the side the athlete comes in on, unless that's a weak hand they avoid
function finishHand(dr, p) {
  let hand = dr.lat < -0.8 ? 1 : dr.lat > 0.8 ? -1 : p.d.hand, why = '';
  if (hand !== p.d.hand && p.d.shot.weakFinish < 0.42) { hand = p.d.hand; why = ' (avoids the weak hand)'; }
  return { hand, why };
}

// ------------------------------------------------------------ selection (null: not a finishing situation)
export function selectFinish(ctx, p, sc = null) {
  const sh = p.d.shot, R = ctx.run, cands = [];
  if (ctx.airborne) return ctx.D < 9 ? { tech: 'airLayup', why: 'in the air at the rim', cands: 'airLayup' } : null;
  const dr = driveRead(ctx, p);
  // still pushing toward the rim = attacking it; let go of WASD (or pull back) = pull up instead
  const inp = p.input?.dir || { x: 0, y: 0 }, pushing = inp.x * dr.T.x + inp.y * dr.T.y > 0.3;
  const driving = ctx.sp > 0.42 * R && dr.head > 0.15 && pushing;
  if (ctx.sp > 0.42 * R && !pushing && ctx.D > 6) return null;
  if (!driving) return ctx.D < 7.5 ? { tech: 'power', why: 'close and slow: off two feet', cands: 'power', dr } : null;
  if (ctx.D > 21) return null;
  const add = (tech, fit, why) => cands.push({ tech, fit, why, score: fit * (sh.tech[tech]?.comfort ?? 1) });
  const fresh = (n, t = 0.9) => ctx.recent === n && ctx.recentAgo < t;
  if (fresh('spin', 1.5) && ctx.D < 15) add('spinLayup', 1.2, 'out of a spin dribble');     // (a spin is a long move: it began a while ago)
  if (dr.Dr > 7) {
    if (ctx.D > 17) return null;                                   // too far: that's a pull-up
    add('floater', 0.95, `the release would be ${dr.Dr.toFixed(0)} ft out: touch shot`);
  } else if (dr.past > (dr.baseline && Math.abs(dr.lat) > 1.2 && Math.abs(dr.lat) < 3.5 ? -2 : 0.4)) {
    if (dr.baseline || Math.abs(dr.lat) > 1.5) add('reverse', 1.0, 'carrying under the rim: reverse');
    else add('power', 0.95, 'too deep for a running finish: jump stop');
  } else {
    add('layup', 1.0, 'attacking the rim');
    // K alone: a dunk only when it's easy for this athlete AND they're the kind who dunks it
    if (sc) {
      const win = dunkWindow(p, ctx.hoop, plannedTakeoff(p, ctx.hoop, { feet: 'one' }), 1, { ready: PLANNED_READY * (p.d.dunk.windUp || 1) }), tend = p.d.dunkStyle.tendency || 0;
      if (win.margin >= CAL.dunk.autoMargin && tend > -0.3) cands.push({ tech: 'dunk', fit: 0.9 + 0.5 * tend, why: `easy dunk (${win.margin.toFixed(1)} ft to spare) for a dunker`, score: (0.9 + 0.5 * tend) * p.d.dunk.tech.oneHand.comfort });
    }
    if (dr.head > 0.85 && ctx.sp > 0.75 * R) add('fingerRoll', 0.92, 'straight line at speed');
    if (Math.abs(dr.lat) > 2.2) add('scoop', 0.9, 'wide of the rim: scoop it under');
    if (dr.Dr > 5) add('extend', 0.88, 'reaching long for it');
  }
  cands.sort((a, b) => b.score - a.score);
  const w = cands[0];
  return { tech: w.tech, why: w.why, cands: cands.map((c) => `${c.tech} ${c.score.toFixed(2)}`).join(', '), dr };
}

// ------------------------------------------------------------ technique parameters
//            jump power, momentum kept, release (fraction of the way to the top), style
const FIN = {
  layup: { power: 0.95, keep: 0.52, timing: 0.95, style: 'over' },
  fingerRoll: { power: 0.95, keep: 0.68, timing: 0.9, style: 'under' },
  scoop: { power: 0.85, keep: 0.62, timing: 0.85, style: 'under' },
  extend: { power: 0.95, keep: 0.66, timing: 1.0, style: 'over' },
  reverse: { power: 0.9, keep: 0.72, timing: 0.92, style: 'over' },
  euro: { power: 0.9, keep: 0.55, timing: 0.95, style: 'over' },
  hop: { power: 0.88, keep: 0.3, timing: 0.95, style: 'over' },
  spinLayup: { power: 0.9, keep: 0.55, timing: 0.95, style: 'over' },
  r360: { power: 0.95, keep: 0.55, timing: 1.0, style: 'over' },
  floater: { power: 0.7, keep: 0.42, timing: 0.55, style: 'push' },
  power: { power: 0.85, keep: 0.25, timing: 0.95, style: 'over' },
  airLayup: { power: 0, keep: 1, timing: 1.0, style: 'over' },
};

export function planFinish(sel, ctx, p) {
  const d = p.d, sh = d.shot, T = sh.tech[sel.tech] || sh.tech.layup;
  const dr = sel.dr || driveRead(ctx, p);
  const fh = finishHand(dr, p);
  const F = FIN[sel.tech] || FIN.layup;
  const plan = {
    family: 'layup', tech: sel.tech, why: sel.why + fh.why, cands: sel.cands, ctx, dr,
    hoop: ctx.hoop, hand: fh.hand, prep: sh.prep * T.prep,
    foot: sel.tech === 'power' ? 'two' : sel.tech === 'airLayup' ? 'air' : 'run',
    power: F.power, keep: F.keep, timingFrac: F.timing, style: F.style,
    knee: 0.75, demand: T.demand, travel: Math.atan2(dr.T.y, dr.T.x),
    recentMove: ctx.recent && ctx.recentAgo < 0.9 ? ctx.recent : null,
    seen: { '-1': p.stepAt[-1], 1: p.stepAt[1] }, plants: [], extra: 0,
    gatherT: clamp(0.12 * sh.prep * T.prep, 0.06, 0.3), extT: 0.07,
    loadT: sel.tech === 'power' ? d.loadTime * 0.9 : 0.05,
    minPrep: 0.3,
  };
  return plan;
}

// glass or straight in, decided from where the ball actually is at the release (and the form's taste)
function glassAt(plan, R, d) {
  const h = plan.hoop;
  if (!['layup', 'power', 'extend', 'euro', 'hop', 'spinLayup', 'airLayup', 'reverse'].includes(plan.tech)) return false;
  const vx = (R.x - h.x) * h.dir, vy = Math.abs(R.y - h.y), D = Math.hypot(vx, vy);
  // (released below the rim - a shorter athlete - the glass is the way in even from close: coming up
  // under the ring the ball would clip it; at or above the rim the old rule holds)
  const low = typeof R.z === 'number' && R.z < RIM_Z - 0.1;
  if (D < (low ? 1.0 : 1.4) || vx < -0.2) return false;
  const a = (Math.atan2(vy, Math.max(0.01, vx)) * 180) / Math.PI, wide = d.form.bank > 0.5 ? 10 : 0;
  return d.form.bank > -0.5 && a > 20 - wide && a < 70 + wide;
}

// ------------------------------------------------------------ the arrows during the gather
function readArrow(sc, plan, p) {
  const g = p.db?.gest;
  if (!g) return;
  const fresh = (x) => !x.used && x.t >= (plan.arrowSince ?? plan.t0 - 0.15);
  // a spin roll (back held + across, or back-across quickly): rotate through the finish
  if (g.buffer.some((x) => fresh(x) && (x.anchor || x.prev))) {
    for (const x of g.buffer) if (fresh(x)) x.used = true;
    plan.spin360 = true; plan.why = 'spin roll: 360 in the air'; return;
  }
  const e = g.peek();
  if (!e || !fresh(e)) return;
  const T = fwd(plan.travel), Rt = rgt(plan.travel), a = e.dir;
  const along = a.x * T.x + a.y * T.y, side = a.x * Rt.x + a.y * Rt.y;
  if (along < -0.5 && g.isHeld(e) && p.time - e.t < 0.22) return;     // (a held back arrow may still become a roll)
  e.used = true;
  if (along < -0.5) { plan.tech = 'hop'; plan.hop = true; plan.why = 'back arrow: hop step'; Object.assign(plan, { power: FIN.hop.power, keep: FIN.hop.keep }); return; }
  if (Math.abs(side) >= 0.5) {
    // pointing past the rim from a baseline drive = reverse; otherwise a euro step that way
    const h = plan.hoop, rimSide = Math.sign((h.x - p.pos.x) * Rt.x + (h.y - p.pos.y) * Rt.y);
    if (plan.dr.baseline && along > 0.2 && Math.sign(side) === rimSide) { plan.tech = 'reverse'; plan.why = 'arrow across the rim: reverse'; return; }
    plan.tech = 'euro'; plan.euroSide = Math.sign(side); plan.why = `side arrow: euro step ${side > 0 ? 'right' : 'left'}`;
    Object.assign(plan, { power: FIN.euro.power, keep: FIN.euro.keep });
    return;
  }
  if (along > 0.5) {
    const h = plan.hoop, past = (p.pos.x - h.x) * -T.x + (p.pos.y - h.y) * -T.y;
    if (plan.dr.baseline || past < 3) { plan.tech = 'reverse'; plan.why = 'arrow across the rim: reverse'; }
  }
}

// "1" just came down. Line the takeoff foot ("2") up with the finishing hand.
function resolveRhythm(plan, s1, p) {
  const sh = p.d.shot, take = -s1;
  if (plan.euroSide) {
    if (take !== plan.euroSide) { plan.extra = 1; return 'euro: one more step to get on the right foot'; }
    // finish with the hand that's comfortable (a euro is its own footwork: no wrong-foot cost)
    const natural = -take, ok = natural === p.d.hand || sh.weakFinish >= 0.55;
    plan.hand = ok ? natural : p.d.hand;
    return ok ? 'euro on rhythm' : 'euro on rhythm, finished with the strong hand';
  }
  if (take === -plan.hand) return 'on rhythm';
  const other = -plan.hand, otherOk = other === p.d.hand ? 1 : sh.weakFinish, wrongOk = 1 / sh.wrongFoot;
  // room for one more stride? (from where "1" actually came down: one more step + the carry in the air
  // must still leave the release in front of the rim)
  const sp = Math.hypot(p.vel.x, p.vel.y), T = sp > 1 ? { x: p.vel.x / sp, y: p.vel.y / sp } : fwd(plan.travel);
  const h = plan.hoop, along = (h.x - p.pos.x) * T.x + (h.y - p.pos.y) * T.y;
  const stepT = p.gaitS?.cycleT ? p.gaitS.cycleT / 2 : 0.27;
  const room = along - sp * (stepT * 2 + plan.keep * 0.3) > 2;
  if (otherOk >= 0.55 && otherOk >= wrongOk * 0.6) { plan.hand = other; return `switched to the ${other > 0 ? 'right' : 'left'} hand to stay on rhythm`; }
  if (wrongOk >= 1.1 || !room) { plan.wrongFoot = true; return 'wrong-foot finish'; }
  plan.extra = 1; return 'extra step to get on the right foot';
}

// ------------------------------------------------------------ every frame of a finish
export function finishBody(sc, m, dt) {
  const p = sc.p, plan = m.plan, J = p.J, d = p.d, h = plan.hoop;
  plan.pt += dt;
  const yr = wrap(p.torsoAng - plan.prevTorso) / Math.max(dt, 1e-4);
  plan.yawRate += (yr - plan.yawRate) * Math.min(1, dt * 20); plan.prevTorso = p.torsoAng;
  const toRim = Math.atan2(h.y - p.pos.y, h.x - p.pos.x), U = fwd(toRim);
  const s = plan.hand, F = fwd(p.torsoAng), Rt = rgt(p.torsoAng), kA = d.armScale, R = 0.39;
  const sp = Math.hypot(p.vel.x, p.vel.y);
  const travel = sp > 1 ? Math.atan2(p.vel.y, p.vel.x) : plan.travel;
  sc.info.phase = plan.phase; sc.info.tech = plan.tech; sc.info.why = plan.why;
  // the ball rides in a cradle on the finishing side (two hands), low for an underhand finish
  const low = plan.style === 'under' ? 0.45 : 0.75;
  const cradle = { x: J.hipC.x + F.x * 0.35 * kA + Rt.x * s * 0.48 * kA, y: J.hipC.y + F.y * 0.35 * kA + Rt.y * s * 0.48 * kA, z: J.hipC.z + low * kA };
  const ov = { torsoTwist: clamp(wrap(toRim - p.bodyFacing), -0.7, 0.7) * (p.grounded ? 0.4 : 0.8) };
  const guard = { x: J.chest.x + F.x * 0.85 * kA - Rt.x * s * 0.35 * kA, y: J.chest.y + F.y * 0.85 * kA - Rt.y * s * 0.35 * kA, z: J.chest.z + 0.1 };

  // ---- the gather steps (running finishes)
  if (plan.phase === 'steps') {
    if (plan.pt < 0.6) readArrow(sc, plan, p);
    // steering: WASD still steers; with it let go the athlete keeps attacking; a euro cuts sideways after "1"
    const inDir = p.input?.dir;
    let T = inDir && (inDir.x || inDir.y) ? inDir : fwd(travel);
    if (plan.euroSide && plan.plants.length >= 1 + plan.extra) { const r = rgt(plan.travel); T = unit(fwd(plan.travel).x + r.x * plan.euroSide * 1.25, fwd(plan.travel).y + r.y * plan.euroSide * 1.25); plan.exit = d.shot.euroPush / 6; }
    const n = plan.plants.length;
    // (the gather steps are quick, purposeful steps: the stride turns over a little faster)
    Object.assign(ov, { shotBall: cradle, grip: { kind: 'two', hand: s, dir: toRim }, dir: T, crouch: n >= 1 ? 0.45 : 0.32, cadenceK: 1.18 });
    // footwork requests: "1" a long gather step; "2" planted ahead (wide, for a euro)
    p.footReq = {};
    for (const ft of p.feet) if (!ft.planted) p.footReq[ft.side] = n === 0 ? { f: 0.22, w: 0 } : plan.euroSide ? { f: 0.05, w: 1.0 } : { f: 0.12, w: -0.1 };
    // count the plants
    for (const side of [-1, 1]) if (p.stepAt[side] > plan.seen[side] + 1e-6) {
      plan.seen[side] = p.stepAt[side];
      plan.plants.push(side);
      // a hop step goes off whichever foot comes down next
      if (plan.hop) { plan.phase = 'lhop'; plan.pt = 0; plan.hopFoot = side; plan.rhythm = 'hop off the ' + (side > 0 ? 'right' : 'left'); break; }
      // (a floater goes up off whichever foot is next: it's a touch shot, not a layup rhythm)
      if (plan.plants.length === 1) plan.rhythm = plan.tech === 'floater' ? 'off either foot' : resolveRhythm(plan, side, p);
      else if (plan.plants.length >= 2 + plan.extra) {
        // takeoff from this foot: the free knee drives, run speed becomes lift
        plan.takeoff = side;
        if (!plan.wrongFoot && side !== -plan.hand && !plan.euroSide && plan.tech !== 'floater') plan.wrongFoot = true;
        // (out of a euro the lateral cut is finished: the takeoff goes up and in toward the rim)
        const push = plan.euroSide ? { x: U.x * 3, y: U.y * 3 } : null;
        if (p.requestJump(plan.power, { shot: true, foot: side, keep: plan.euroSide ? 0.4 : plan.keep, push, jv: d.shot.jumpOne, vzAdd: d.shot.convert * Math.min(sp, 1.1 * d.runSpeed), loadT: plan.loadT, dir: travel })) { plan.phase = 'load'; plan.pt = 0; plan.stepsT = p.time - plan.t0; }
        break;
      }
    }
    // standing too still for steps: go up off two feet instead
    if (plan.phase === 'steps' && plan.pt > 0.45 && n === 0 && sp < 3) { plan.foot = 'two'; plan.tech = plan.tech === 'layup' ? 'power' : plan.tech; plan.phase = 'gather'; plan.pt = 0; }
    return ov;
  }
  // ---- a hop step: off one foot, land on two (stick), then up off both
  if (plan.phase === 'lhop') {
    Object.assign(ov, { shotBall: cradle, grip: { kind: 'two', hand: s, dir: toRim }, crouch: 0.45, faceAt: toRim });
    if (!plan.hopStarted) { if (p.requestJump(0.3, { shot: true, foot: plan.hopFoot, keep: 0.7, loadT: 0.04, dir: travel })) plan.hopStarted = true; }
    else if (!p.grounded) plan.hopAir = true;
    else if (plan.hopAir) { plan.phase = 'load'; plan.pt = 0; plan.twoFoot = true; plan.jumpAsked = false; }
    ov.air = { tuck: 0.15, reach: 0.82 };
    ov.land = { stick: true, demand: plan.demand * 0.5 };
    return ov;
  }
  // ---- a two-foot finish: gather to a stop
  if (plan.phase === 'gather') {
    Object.assign(ov, { shotBall: cradle, grip: { kind: 'two', hand: s, dir: toRim }, speedMul: 0, faceAt: toRim, crouch: lerp(0.3, 0.5, smooth(plan.pt / plan.gatherT)) });
    const b = p.ball, near = b && Math.hypot(b.x - cradle.x, b.y - cradle.y, b.z - cradle.z) < 0.5;
    if ((plan.pt >= plan.gatherT && near && sp < 0.45 * d.runSpeed) || plan.pt > 0.7) { plan.phase = 'load'; plan.pt = 0; plan.twoFoot = true; plan.jumpAsked = false; }
    return ov;
  }
  if (plan.phase === 'load') {
    if (plan.twoFoot && !plan.jumpAsked) {
      // a power finish jumps up AND in toward the rim
      const dR = Math.hypot(h.x - p.pos.x, h.y - p.pos.y), inK = clamp((dR - 2.2) * 2, 0, 4.5);
      if (p.requestJump(plan.power, { shot: true, keep: plan.keep, loadT: Math.max(0.08, d.loadTime * 0.8), push: { x: U.x * inK, y: U.y * inK } })) plan.jumpAsked = true;
    }
    Object.assign(ov, { shotBall: cradle, grip: { kind: 'two', hand: s, dir: toRim }, crouch: plan.twoFoot ? 0.55 : 0.45 });
    if (plan.twoFoot) ov.faceAt = toRim; else { ov.pivot = plan.takeoff; ov.dir = fwd(travel); }
    if (!p.grounded) {
      plan.phase = 'air'; plan.pt = 0; plan.tTake = p.time; plan.tPref = (p.vz / G) * plan.timingFrac;
      plan.carryFrom = { x: p.ball.x - p.pos.x, y: p.ball.y - p.pos.y, z: p.ball.z - p.z };
      if (plan.spin360) { p.airSpin(); p.spinFast = true; plan.tech = 'r360'; }
    }
    return ov;
  }

  // ---- in the air: carry the ball up with the finishing arm, release near the top
  const sh = J.sh[s], reach = (d.upperArm + d.foreArm) * 0.97;
  const side = Math.sign(p.pos.y - h.y) || 1;
  const glassSpot = { x: h.boardX + h.dir * 0.45, y: h.y + side * 0.75, z: RIM_Z + 1.4 };
  const front = { x: h.x - U.x * 0.35, y: h.y - U.y * 0.35, z: RIM_Z + 0.9 };       // (reach up and over the front of the rim)
  const tgt = plan.glassGuess ? glassSpot : front;
  let dx = tgt.x - sh.x, dy = tgt.y - sh.y, dz = tgt.z - sh.z, dist = Math.hypot(dx, dy, dz) || 1;
  // the finishing arm goes UP toward it (an outstretched reach only when deliberately reaching long)
  {
    const hd = Math.hypot(dx, dy) || 1e-3, minEl = (plan.tech === 'extend' ? 35 : 50) * Math.PI / 180;
    if (Math.atan2(dz, hd) < minEl) { const L = dist; dx = (dx / hd) * Math.cos(minEl) * L; dy = (dy / hd) * Math.cos(minEl) * L; dz = Math.sin(minEl) * L; }
  }
  const ext = Math.min(1, (reach + 0.25) / dist);
  let rel = { x: sh.x + dx * ext, y: sh.y + dy * ext, z: sh.z + dz * ext };
  if (plan.style === 'push') rel = { x: J.head.x + U.x * 0.7 * kA, y: J.head.y + U.y * 0.7 * kA, z: J.head.z + 0.75 * kA };     // floater: pushed off above the forehead
  // never from underneath the ring: a ball can only go in from above, so the hand lays it up from
  // just outside the rim's edge (or from above the rim)
  {
    // (a release well below the rim - a shorter athlete - goes up from further out: rising from right
    // under the ring the ball would clip it on the way up)
    const ox = rel.x - h.x, oy = rel.y - h.y, od = Math.hypot(ox, oy), minR = 0.75 + R + 0.18 + 0.6 * Math.max(0, RIM_Z - 0.2 - rel.z);
    if (od < minR && rel.z < RIM_Z + R + 0.25) {
      const ux = od > 0.05 ? ox / od : -U.x, uy = od > 0.05 ? oy / od : -U.y;
      rel = { x: h.x + ux * minR, y: h.y + uy * minR, z: Math.max(rel.z, Math.min(RIM_Z + 0.35, sh.z + reach)) };
    }
  }
  // stretched out: the ball has to leave the hand far from the rim (an extended finish)
  plan.reachOver = plan.style === 'push' ? 0 : Math.max(0, Math.hypot(rel.x - h.x, rel.y - h.y) - 3.2) / 2;
  if (plan.glassGuess == null) plan.glassGuess = glassAt(plan, p.pos, d);
  ov.air = { knee: plan.twoFoot ? null : { side: -(plan.takeoff ?? -s), amt: plan.knee }, tuck: plan.twoFoot ? 0.12 : 0, reach: 0.82, dir: travel };
  ov.land = { demand: plan.demand };
  if (plan.phase === 'air') {
    // a spin in the air (F) turns this into a 360: wait for the rotation to come round
    if (p.spinLeft && plan.tech !== 'r360') { plan.tech = 'r360'; plan.why = 'spun in the air: 360'; }
    if (plan.tech === 'r360') p.spinFast = true;
    const ta = p.time - plan.tTake, u = clamp(ta / Math.max(0.05, plan.tPref), 0, 1);
    const carry0 = plan.carryFrom ? { x: p.pos.x + plan.carryFrom.x, y: p.pos.y + plan.carryFrom.y, z: p.z + plan.carryFrom.z } : cradle;
    // over: the ball climbs up the finishing side with the knee; under: it swings out in front and up
    const mid = plan.style === 'under' ? { x: J.hipC.x + F.x * 0.95 * kA + Rt.x * s * 0.3, y: J.hipC.y + F.y * 0.95 * kA + Rt.y * s * 0.3, z: J.chest.z }
      : { x: sh.x + F.x * 0.25 * kA, y: sh.y + F.y * 0.25 * kA, z: sh.z + 0.55 * kA };
    const k = smooth(u);
    const tgtBall = k < 0.5 ? mixp(carry0, mid, k * 2) : mixp(mid, rel, (k - 0.5) * 2);
    Object.assign(ov, { shotBall: tgtBall, grip: { kind: k < 0.35 ? 'two' : plan.style === 'under' ? 'under' : 'one', hand: s, dir: toRim } });
    if (k >= 0.35) ov.hands = { [-s]: guard };          // the off arm comes off the ball and shields it
    const tLeft = (p.vz + Math.sqrt(Math.max(0, p.vz * p.vz + 2 * G * Math.max(0, p.z)))) / G;
    const spinning = Math.abs(p.spinLeft) > 0.5;
    // carried right up to the rim: let it go as soon as the ball is up there; still too low and about
    // to pass underneath: adjust in the air into a reverse on the other side (aerial skill)
    const dRim = Math.hypot(p.pos.x - h.x, p.pos.y - h.y), vIn = p.vel.x * U.x + p.vel.y * U.y;
    const under = plan.tech !== 'reverse' && dRim < 1.5 && vIn > 1;
    const up = p.ball.z > RIM_Z - 0.05;
    // passing BESIDE the rim (not straight at it) still low: adjust in the air into a reverse
    const beside = Math.abs((h.x - p.pos.x) * -Math.sin(travel) + (h.y - p.pos.y) * Math.cos(travel)) > 0.8;
    if (under && !up && beside && plan.tech !== 'floater') { plan.tech = 'reverse'; plan.why += ' -> reversed under the rim'; }
    // arriving at the rim: let it go now (the hand pushes it up and in from there)
    const arriving = plan.tech !== 'reverse' && vIn > 2 && (dRim - 1.9) / vIn < 0.03 && ta > 0.25 * plan.tPref;
    const there = (Math.hypot(p.ball.x - rel.x, p.ball.y - rel.y, p.ball.z - rel.z) < 0.45 && ta > 0.6 * plan.tPref) || arriving;
    const natural = (ta >= plan.tPref || there) && !spinning;
    const forced = tLeft < 0.12 + plan.extT;
    if ((natural && !sc.held) || forced || (under && up)) { plan.phase = 'release'; plan.pt = 0; plan.forced = forced && (sc.held || spinning); }
    if (p.grounded) { plan.phase = 'release'; plan.pt = 0; plan.forced = true; }
    return ov;
  }
  if (plan.phase === 'release') {
    Object.assign(ov, { shotBall: rel, shotBallK: 60, shotBallV: 45, grip: { kind: plan.style === 'under' ? 'under' : 'one', hand: s, dir: toRim }, hands: { [-s]: guard } });
    if (plan.pt >= plan.extT) {
      plan.relPt = rel;
      plan.glass = glassAt(plan, p.ball, d);
      const L = CAL.layupLaunch;
      plan.launchDeg = plan.style === 'push' ? L.floater : plan.tech === 'fingerRoll' ? L.fingerRoll : plan.tech === 'scoop' ? L.scoop : plan.glass ? L.glass : plan.tech === 'reverse' ? L.reverse : L.direct;
      // (released below the rim right under it, the ball has to clear the front of the ring: a shorter
      // athlete puts more arc on it - the launch steepens just enough to get over the near edge; a release
      // up at or above the rim, like the 6'6" reference, is untouched)
      if (!plan.glass && plan.style !== 'push' && p.ball) {
        const hh = plan.hoop, Dh = Math.hypot(p.ball.x - hh.x, p.ball.y - hh.y), need = RIM_Z + 0.62 - p.ball.z;
        if (need > 0 && Dh > 0.3) plan.launchDeg = Math.min(80, Math.max(plan.launchDeg, (Math.atan2(need, Math.max(0.25, Dh - 0.75)) * 180) / Math.PI + 5));
      }
      sc.launch(plan); plan.phase = 'follow'; plan.pt = 0; plan.relAt = p.time;
    }
    return ov;
  }
  // ---- follow-through, then run it out
  if (p.grounded && plan.landAt == null) plan.landAt = p.time;
  if (plan.pt < 0.3 && !p.grounded) {
    ov.hands = { [s]: { x: sh.x + dx * Math.min(1, reach / dist), y: sh.y + dy * Math.min(1, reach / dist), z: sh.z + dz * Math.min(1, reach / dist) } };
    ov.wrist = { [s]: plan.style === 'under' ? 0.15 : Math.min(0.6, plan.pt / 0.08) };
  } else delete ov.hands;
  if (p.grounded) {
    ov.air = null; ov.speedMul = 1;
    if (p.time - plan.landAt > 0.12) return { done: true };
  }
  return ov;
}
