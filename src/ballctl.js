// Ball possession as physics. The ball is always a real object with position, velocity,
// gravity and spin. What changes is who/what is acting on it:
//   hand    - one hand on top of it (riding it down, then pushing)
//   flight  - released into the floor: pure ballistics, bounces with the surface's
//             restitution, rises to meet the catching hand (fingertips steer it a little)
//   gather  - both hands on it (pick-up, triple threat, airborne, shot pocket)
//   carry   - palmed in one hand (spin move)
// The push is planned from physics: how hard to throw it down so that after bouncing off
// THIS surface it comes back up to the hand at the height the stance wants, landing where
// the hand will be by then. Change direction mid-flight and the ball keeps its momentum;
// the hand has to reach for it, and if it gets out of reach the ball is lost.
import { G, BALL_R, clamp, approach, fwd, rgt, lerp } from './mathx.js';
import { TUNE } from './dribble/tuning.js';
import { collideBall } from './collide.js';
import { dutyOf } from './gait.js';

export const REST = { court: 0.78, concrete: 0.76, pavers: 0.72, wood: 0.7, rubber: 0.62, grass: 0.45, sand: 0.28, water: 0.1 };
const R = BALL_R;

// Height of the dribbling hand at the catch (absolute z): relaxed when walking, low when protecting.
export function handHeight(p) {
  const d = p.d, input = p.input || {}, sp = Math.hypot(p.vel.x, p.vel.y);
  let h = p.z + (p.baseZ || 0) + d.hipZ * (1 - 0.26 * p.crouch) + 0.05;
  if (!input.protect && (input.walk || sp < 0.83 * d.walkSpeed)) h += d.relaxLift;     // relaxed dribble height (style)
  if (input.protect) h -= d.protectDrop;
  h += (p.ov.handLift || 0) - (p.dr.low || 0) * 0.9 * d.kH;
  // never lower than the hand can actually reach from the shoulder (a low crossover is low, but caught)
  const shz = p.J?.shC?.z, reachZ = shz != null ? shz - (p.d.upperArm + p.d.foreArm) * 0.68 : -9;
  return Math.max((p.baseZ || 0) + d.minDribbleZ, h, reachZ);
}

// Where the dribbling hand meets the ball `lead` seconds from now (torso frame + momentum).
export function handRest(p, side, lead) {
  const tf = fwd(p.torsoAng), tr = rgt(p.torsoAng), sp = Math.hypot(p.vel.x, p.vel.y), J = p.J;
  const d = p.d, kA = d.armScale;
  const push = p.sprinting ? d.sprintPush + sp * 0.02 * kA : sp > 0.437 * d.runSpeed ? 0.3 * kA : 0;   // sprinting pushes the ball out ahead
  const reach = d.shoulderHalf + (p.input?.protect ? d.reachProtect : d.reachSide);
  const base = J.hipC || p.pos;
  // predict where the body will be: current velocity AND current acceleration (braking, cutting,
  // circling), so a hard stop or turn doesn't leave the ball behind
  const ax = clamp(p.acc?.x || 0, -45, 45), ay = clamp(p.acc?.y || 0, -45, 45), cap = sp * lead + 1.5;
  const dx = clamp(p.vel.x * lead + 0.5 * ax * lead * lead, -cap, cap), dy = clamp(p.vel.y * lead + 0.5 * ay * lead * lead, -cap, cap);
  // a move can ask the catching hand to take it a little wider / further back than usual
  const dr = p.dr, co = dr && dr.catchOff && dr.phase === 'flight' && side === dr.catchSide ? dr.catchOff : null;
  const of = co ? (co.f || 0) * kA : 0, ow = co ? (co.w || 0) * kA : 0;
  const out = { x: base.x + tr.x * side * (reach + ow) + tf.x * (d.handFwd + push + of) + dx, y: base.y + tr.y * side * (reach + ow) + tf.y * (d.handFwd + push + of) + dy, z: handHeight(p) };
  // ...but never further from the shoulder than the arm reaches (carried along with the body)
  const sh = J.sh?.[side];
  if (sh) {
    const sx = sh.x + p.vel.x * lead, sy = sh.y + p.vel.y * lead, arm = (p.d.upperArm + p.d.foreArm) * 0.95;
    const dz = out.z - sh.z, hmax = Math.sqrt(Math.max(0.2, arm * arm - dz * dz)), hx = out.x - sx, hy = out.y - sy, hl = Math.hypot(hx, hy);
    if (hl > hmax) { out.x = sx + (hx / hl) * hmax; out.y = sy + (hy / hl) * hmax; }
  }
  return out;
}

export function holdPoint(p, kind) {
  const J = p.J, hs = p.d.hand, k = p.d.armScale, tf = fwd(p.torsoAng), tr = rgt(p.torsoAng);
  const F = { x: tf.x * k, y: tf.y * k }, Rr = { x: tr.x * k, y: tr.y * k };
  if (kind === 'pocket') return { x: J.hipC.x + F.x * 0.55 + Rr.x * hs * 0.45, y: J.hipC.y + F.y * 0.55 + Rr.y * hs * 0.45, z: J.hipC.z + 0.45 * k };   // triple threat
  if (kind === 'hip') return { x: J.hipC.x + Rr.x * hs * 0.75 + F.x * 0.3, y: J.hipC.y + Rr.y * hs * 0.75 + F.y * 0.3, z: J.hipC.z + 0.15 * k };   // one-hand carry
  if (kind === 'overhead') return { x: J.head.x + F.x * 0.3, y: J.head.y + F.y * 0.3, z: J.head.z + 0.65 * k };
  return { x: J.chest.x + F.x * 0.75, y: J.chest.y + F.y * 0.75, z: J.chest.z - 0.25 * k };                                                   // chest
}

// The ball in a hand goes where the hand takes it, but never faster than a hand can move it
// (no snapping, whatever the target does).
function seek(b, t, k, dt, vmax = TUNE.handSpeed) {
  const ox = b.x, oy = b.y, oz = b.z;
  let nx = approach(b.x, t.x, k, dt), ny = approach(b.y, t.y, k, dt), nz = approach(b.z, t.z, k, dt);
  const dx = nx - ox, dy = ny - oy, dz = nz - oz, d = Math.hypot(dx, dy, dz), m = vmax * dt;
  if (d > m) { nx = ox + (dx / d) * m; ny = oy + (dy / d) * m; nz = oz + (dz / d) * m; }
  b.x = nx; b.y = ny; b.z = nz;
  b.vx = (b.x - ox) / Math.max(dt, 1e-4); b.vy = (b.y - oy) / Math.max(dt, 1e-4); b.vz = (b.z - oz) / Math.max(dt, 1e-4);
}

// ---------------------------------------------------------------- the push (plan a dribble)
// `dry`: only work out how clean the planned arc would be (nothing is changed)
export function startDown(p, spec, dry = false) {
  const b = p.ball, dr = p.dr, d = p.d;
  const saved = dry ? { ...dr } : null;
  const catchSide = spec?.catchSide ?? dr.hand;
  // live handling (working the ball, between and around moves): a low, quick pound dribble
  const live = !spec && (p.db?.live || 0) > 0.25 ? p.db.live : 0;
  dr.low = spec?.low ?? d.liveLow * live;
  const ground = p.baseZ || 0;
  const e = REST[p.surfaceAt ? p.surfaceAt(b.x, b.y) : 'court'] ?? 0.76;
  const zc = handHeight(p) - R;                                   // ball centre at the catch
  const rise = Math.max(0.35, zc - ground - R);
  const tempo = (spec?.timeMul ?? 1) * (p.ov.dribbleTimeMul ?? 1);
  const z0 = Math.max(0.02, b.z - ground - R);
  // how long a dribble takes for a given push strength k (down to the floor + back up to the hand)
  const times = (k) => {
    const u0 = Math.sqrt(2 * G * rise) * k;
    let vi = u0 / e;
    const disc = vi * vi - 2 * G * z0;
    let vz0, Td;
    if (disc > 0) { Td = (vi - Math.sqrt(disc)) / G; vz0 = -vi + G * Td; }
    else { Td = Math.sqrt((2 * z0) / G); vz0 = 0; vi = G * Td; }
    Td = Math.max(0.05, Td);
    const up = vi * e, need = 2 * G * rise;
    const Tu = need < up * up ? (up - Math.sqrt(up * up - need)) / G : up / G;
    return { vz0, Td, Tu };
  };
  let k = d.pushPower / Math.sqrt(tempo);
  // on the move the dribble locks to the stride: one bounce per two steps when running/sprinting,
  // one per step at a jog, so ball, hand and feet keep the same rhythm. Live handling: one bounce
  // per step at any speed (at most ~0.34s), and a quick pound when standing
  const g = p.gaitS, stride = g?.on && ['jog', 'run', 'sprint', 'drive'].includes(g.type);
  let want = null;
  if (!spec && live) want = stride ? Math.min((g.cycleT || 0.6) / 2, 0.34) : d.livePeriod;
  else if (!spec && stride) { const cyc = g.cycleT || 0.6; want = g.type === 'sprint' || cyc > 0.68 ? cyc / 2 : cyc; }   // a full sprint: one push per step (ready to react)
  if (want) {
    // (never softer than a push that brings it back up to the hand)
    let lo = 1.03, hi = 3.6;
    for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2, tt = times(m); if (tt.Td + tt.Tu > want) lo = m; else hi = m; }
    k = (lo + hi) / 2;
  }
  const { vz0, Td, Tu } = times(k * (spec?.tempoErr ? 1 / spec.tempoErr : 1));
  dr.Td = Td; dr.Tu = Tu; dr.T = Td + Tu;
  dr.catchOff = null; dr.catchSide = catchSide; dr.phase = 'flight';
  dr.catchOff = spec?.catchOff || null;
  const C = handRest(p, catchSide, dr.T);
  let B;
  dr.risky = false;
  dr.C = C; dr.b0 = { x: b.x, y: b.y };      // (for bounces aimed on the line from release to catch)
  if (spec?.bounce) {
    // a placed bounce: check the whole arc (down to the floor, back up to the catching hand)
    // against where the legs will be, and nudge the bounce point until it clears them
    const adj = spec.adjust || [0];
    let best = -9;
    for (const a of adj) {
      dr.fAdj = a;
      let cand = spec.bounce(p, dr);
      if (spec.err) cand = { x: cand.x + spec.err.x, y: cand.y + spec.err.y };
      const cl = arcClear(p, b, cand, vz0, Td, C, zc, Tu);
      if (cl > best) { best = cl; B = cand; }
      if (cl >= 0) break;
    }
    dr.risky = best < 0; dr.clear = best;
    dr.fAdj = 0;
  } else {
    B = { x: b.x + (C.x - b.x) * (Td / dr.T), y: b.y + (C.y - b.y) * (Td / dr.T) };
    // (realism-04 weak hand: the off hand's dribble wanders sooner - weakCtl is 1 at the default weak hand)
    const over = Math.hypot(p.vel.x, p.vel.y) / (d.dribbleControlSpeed * (catchSide !== d.hand ? d.weakCtl ?? 1 : 1)) - 1;
    if (over > 0 && p.db && !dry) { const sg = over * 0.8 * d.plainPrecision; B.x += p.db.gauss() * sg; B.y += p.db.gauss() * sg; dr.loose = over; } else dr.loose = 0;
  }
  if (dry) { const out = { clear: dr.clear ?? 1, risky: !!dr.risky }; for (const k of Object.keys(dr)) if (!(k in saved)) delete dr[k]; Object.assign(dr, saved); return out; }
  b.vx = (B.x - b.x) / Td; b.vy = (B.y - b.y) / Td; b.vz = vz0;
  b.spinRate = 8 + Math.hypot(b.vx, b.vy) * 1.5;
  // how much the fingertips may redirect it after the bounce: a lot for an ordinary dribble
  // (keeping it with you through cuts), less for a move (that bounce was placed on purpose)
  const steer = spec ? (12 + 10 * d.handle) * (spec.q ?? 1) * (spec.recover ?? 1) * (catchSide !== d.hand ? d.weakSteer ?? 1 : 1) : Infinity;   // (realism-04 weak hand)
  Object.assign(dr, { t: 0, bounced: false, B, missT: 0, bounces: 0, fixedBounce: !!spec?.bounce, zc, steer, legHits: 0, wallHit: 0, pvx: p.vel.x, pvy: p.vel.y, knocked: false });
}

// How far a planned dribble arc stays from the athlete's own legs (negative = it would clip one).
// Legs are carried along with the body.
export function arcClear(p, b, B, vz0, Td, C, zc, Tu) {
  const J = p.J;
  if (!J.knee) return 1;
  const sp = Math.hypot(p.vel.x, p.vel.y), rr = R + p.d.legR + 0.08 + Math.min(0.12, sp * 0.008);
  let worst = 9;
  // where each leg will be t seconds from now: the hip rides with the body, a PLANTED foot stays put,
  // a swinging foot travels to where it's landing; the knee keeps its bend over the hip-ankle line
  const legsAt = (t) => {
    const out = [];
    for (const s of [-1, 1]) {
      const ft = p.feet[s > 0 ? 1 : 0], hp = J.hip[s], kn = J.knee[s], an = J.ankle[s];
      let ax = an.x, ay = an.y;
      if (ft.stepping && ft.tx != null) { const left = Math.max(0.02, (1 - (ft.t || 0)) * (ft.dur || 0.15)), k = Math.min(1, t / left); ax += (ft.tx - ft.x) * k; ay += (ft.ty - ft.y) * k; }
      else if (!ft.planted) { ax += p.vel.x * t; ay += p.vel.y * t; }
      const hx = hp.x + p.vel.x * t, hy = hp.y + p.vel.y * t;
      const kx = (hx + ax) / 2 + (kn.x - (hp.x + an.x) / 2), ky = (hy + ay) / 2 + (kn.y - (hp.y + an.y) / 2);
      out.push([{ x: hx, y: hy, z: hp.z }, { x: kx, y: ky, z: kn.z }], [{ x: kx, y: ky, z: kn.z }, { x: ax, y: ay, z: an.z }]);
    }
    return out;
  };
  const hit = (x, y, z, t) => {
    for (const [a, c] of legsAt(t)) {
      const ex = c.x - a.x, ey = c.y - a.y, ez = c.z - a.z, L2 = ex * ex + ey * ey + ez * ez;
      const u = L2 > 1e-6 ? clamp(((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / L2, 0, 1) : 0;
      worst = Math.min(worst, Math.hypot(x - a.x - ex * u, y - a.y - ey * u, z - a.z - ez * u) - rr);
    }
  };
  const g = p.baseZ || 0;
  for (let i = 1; i <= 6; i++) {
    const u = i / 6, t = Td * u;
    hit(b.x + (B.x - b.x) * u, b.y + (B.y - b.y) * u, Math.max(g + R, b.z + vz0 * t - 0.5 * G * t * t), t);
  }
  const vu = (zc - g - R + 0.5 * G * Tu * Tu) / Math.max(0.05, Tu);
  for (let i = 1; i <= 5; i++) {
    const u = i / 6, t = Tu * u;
    hit(B.x + (C.x - B.x) * u, B.y + (C.y - B.y) * u, g + R + vu * t - 0.5 * G * t * t, Td + t);
  }
  return worst;
}

// ---------------------------------------------------------------- per-frame
export function ballUpdate(p, dt, input) {
  const b = p.ball, dr = p.dr, ov = p.ov;
  dr.t += dt;
  b.squash = Math.max(0, (b.squash || 0) - dt * 7);
  // knocked loose: falling over, or staggering hard with the ball out of the hands
  if (p.down || (p.bal.stumble > 0.95 && dr.phase === 'flight')) { loseBall(p, 'stumble'); return; }
  // in the shooting motion: the ball goes where the shot's hands take it (never faster than hands move)
  if (ov.shotBall) { dr.phase = 'shot'; seek(b, ov.shotBall, ov.shotBallK ?? 40, dt, ov.shotBallV ?? p.d.handSpeed * 1.5); b.spin += dt * 1.5; return; }
  if (ov.gather) { dr.phase = 'gather'; seek(b, ov.gather, p.grounded ? 24 : 34, dt); return; }
  // just picked it up: bring it into the body before doing anything else with it
  if (p.holdT > 0) { p.holdT -= dt; dr.phase = 'gather'; seek(b, holdPoint(p, 'chest'), 16, dt); return; }
  // spinning it on a finger between plays (gesture.js ballSpin): on the fingertip, turning
  if (ov.spinBall) { dr.phase = 'gather'; seek(b, ov.spinBall, 20, dt); b.spin += dt * 30; return; }
  // held against the hip in one hand (on the phone with the other: gesture.js texting)
  if (ov.palmBall) { dr.phase = 'gather'; seek(b, ov.palmBall, 20, dt); return; }
  if (ov.carry) { dr.phase = 'carry'; seek(b, { x: ov.carry.x, y: ov.carry.y, z: ov.carry.z - R }, 30, dt); b.spin += dt * 4; return; }
  // in the air (or loading a jump) without a shot: secure it with both hands
  if (!p.grounded || p.jumpState?.phase === 'load') { dr.phase = 'gather'; seek(b, holdPoint(p, 'chest'), 26, dt); return; }
  // holding it (triple threat), or ground you can't dribble on (sand, grass): carry it
  const soft = (REST[p.surface] ?? 0.75) < 0.5;
  if ((input.hold || soft || p.ov.holdBall) && dr.phase !== 'flight') { dr.phase = 'gather'; dr.hold = input.hold ? 'pocket' : 'hip'; seek(b, holdPoint(p, dr.hold), 18, dt); return; }
  if (dr.phase === 'gather' || dr.phase === 'carry' || dr.phase === 'none') {
    const from = dr.phase;
    dr.phase = 'hand'; dr.t = 0;
    // the hand has the ball again (picked up, came out of a hold, a spin that got cut short): decide
    if (from !== 'carry' || !p.move?.dribble) p.db?.onContact(from === 'carry' ? 'regrip' : 'pickup');
    if (p.move && !p.move.dribble) return;
  }

  if (dr.phase === 'hand') {
    const plan = p.move?.dribble ? p.move.plan : null;
    // the hand rides the ball down a little, then pushes it into the floor. A move's ride carries
    // it somewhere first (outside for a cross, in-and-back for an in-and-out, up to the hip pocket
    // for a hesitation, back along the hip for a behind-the-back).
    const c = handRest(p, dr.hand, 0);
    let tx = c.x, ty = c.y, tz = c.z - R - dr.t * 1.6;
    if (plan && plan.stage === 'ride' && plan.ride) {
      const ru = clamp(dr.t / (plan.ride.pathT ?? plan.rideExpect), 0, 1), o = plan.ride.path ? plan.ride.path(ru) : null;
      if (o) {
        const tf = fwd(p.torsoAng), tr = rgt(p.torsoAng), s = dr.hand, kA = p.d.armScale;   // (ride paths in arm units)
        tx += (tf.x * (o.f || 0) + tr.x * s * (o.w || 0)) * kA; ty += (tf.y * (o.f || 0) + tr.y * s * (o.w || 0)) * kA;
        tz = c.z - R + (o.z || 0) * kA - dr.t * 0.6;
      }
    }
    const liveNow = (p.db?.live || 0) > 0.25;
    seek(b, { x: tx, y: ty, z: tz }, 40, dt, liveNow ? p.d.handSpeedLive : p.d.handSpeed);
    if (plan && plan.stage === 'ride') {
      const rr = rideReady(p, plan, dr);
      if (rr === 'convert') { p.db.convert(plan, 'crossover'); return; }
      if (rr) {
        if (plan.rotate) { plan.stage = 'rot'; plan.tRot = p.time; return; }
        pushPlan(p, plan);
      }
      return;
    }
    // push as a foot lands (keeps the bounce on the beat of the stride), or after a short beat anyway;
    // live handling doesn't wait for the beat (the pound dribble runs one bounce per step on its own)
    const onBeat = liveNow || !p.gaitS?.on || (p.time - (p.lastStepT ?? -9)) < 0.05 || dr.t > 0.14;
    if (dr.t > (liveNow ? 0.035 : 0.05) && onBeat) startDown(p, null);
    return;
  }

  // ---- flight: ballistic motion. A handler keeps the dribble with the body through cuts and
  // stops: before the bounce the push angle, after it the fingertips, steer the ball toward
  // where the hand will actually be when it gets there (better handlers steer harder).
  {
    const R0 = R + (p.groundAt ? p.groundAt(b.x, b.y) : 0);
    let tRem;
    if (!dr.bounced) {
      const tg = (b.vz + Math.sqrt(Math.max(0, b.vz * b.vz + 2 * G * Math.max(0, b.z - R0)))) / G;
      tRem = tg + dr.Tu;
    } else {
      const need = 2 * G * Math.max(0, (dr.zc ?? b.z) - b.z);
      tRem = b.vz > 0 && b.vz * b.vz > need ? (b.vz - Math.sqrt(b.vz * b.vz - need)) / G : 0.08;
    }
    tRem = Math.max(0.08, tRem);
    // whatever the athlete's OWN body does after the push (cutting, braking) the hand compensates
    // for; that's not magnetism, it's dribbling with your body
    // (realism-04: a dribble a defender's hand knocked - contact/hands.js jolt - has only the finite budget the hit left
    // the fingertips, and running after a ball that's beyond arm's reach doesn't refill it: the chase can't drag a ball
    // back that the hand can't get to. An untouched dribble is exactly as before.)
    let reachK = 1;
    if (dr.knocked) { const sh = p.J.sh?.[dr.bounced ? dr.hand : dr.catchSide] || p.pos, arm = p.d.upperArm + p.d.foreArm + (dr.chase ? p.d.scoopReach * 0.8 : 0); reachK = clamp((arm * 1.2 - Math.hypot(b.x - sh.x, b.y - sh.y)) / (arm * 0.45), 0, 1); }
    if (Number.isFinite(dr.steer)) { dr.steer += Math.hypot(p.vel.x - dr.pvx, p.vel.y - dr.pvy) * 1.15 * reachK; dr.pvx = p.vel.x; dr.pvy = p.vel.y; }
    if (!(dr.fixedBounce && !dr.bounced) && !(dr.bounced && dr.t < p.d.steerOnset)) {
      const C = handRest(p, dr.bounced ? dr.hand : dr.catchSide, tRem);
      const weak = (dr.bounced ? dr.hand : dr.catchSide) !== p.d.hand ? 1 / p.d.weakK : 1;
      const k = Math.min(1, dt * (dr.bounced ? 9 + 11 * p.d.handle : 3 + 4 * p.d.handle) * weak);
      let ax = ((C.x - b.x) / tRem - b.vx) * k, ay = ((C.y - b.y) / tRem - b.vy) * k;
      // fingertips can only do so much per bounce (no magnet hands)
      if (dr.bounced && dr.steer != null) {
        const m = Math.hypot(ax, ay);
        if (m > dr.steer) { ax *= dr.steer / m; ay *= dr.steer / m; }
        dr.steer = Math.max(0, dr.steer - Math.hypot(ax, ay));
      }
      b.vx += ax; b.vy += ay;
    }
  }
  b.vz -= G * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  b.spin += dt * (b.spinRate || 10);
  // the ball is solid: it can clip your own shins (a between-the-legs through a closed stance, a
  // behind-the-back into the heel) and it bounces off benches, poles and walls
  if (p.move?.dribble && p.move.plan.stage === 'flight' && (dr.t > 0.03 || dr.bounced)) legContact(p, b, dr);
  if (collideBall(b, R, 0.5) > 2) dr.wallHit = (dr.wallHit || 0) + 1;
  const ground = p.groundAt ? p.groundAt(b.x, b.y) : 0;
  const e = REST[p.surfaceAt ? p.surfaceAt(b.x, b.y) : 'court'] ?? 0.76;
  if (b.z <= ground + R && b.vz < 0) {
    b.z = ground + R; b.vz = -b.vz * e; dr.bounces++; b.squash = 1;
    if (!dr.bounced) {
      dr.bounced = true; dr.hand = dr.catchSide; dr.t = 0;
      // the spin a handler puts on it lets the bounce come back toward where the hand will be
      const C = handRest(p, dr.catchSide, dr.Tu);
      const k = 0.55 + p.d.handle * 0.4;
      let ax = (((C.x - b.x) / Math.max(0.08, dr.Tu)) - b.vx) * k, ay = (((C.y - b.y) / Math.max(0.08, dr.Tu)) - b.vy) * k;
      // ...but a bounce can only be bent so far (and it comes out of the fingertips' budget)
      const lim = Number.isFinite(dr.steer) ? Math.min(dr.steer, 24) : 30, m = Math.hypot(ax, ay);
      if (m > lim) { ax *= lim / m; ay *= lim / m; }
      if (Number.isFinite(dr.steer)) dr.steer = Math.max(0, dr.steer - Math.min(m, lim) * 0.5);
      b.vx += ax; b.vy += ay;
    } else { b.vx *= 0.85; b.vy *= 0.85; }
    p.onBounce?.(p);
  }
  if (!dr.bounced) return;
  const C = handRest(p, dr.catchSide, Math.max(0, dr.Tu - dr.t));
  // contact: the ball meets the hand (on the rise, or reachable near the top of its bounce)
  const sh = p.J.sh?.[dr.catchSide] || p.pos;
  const armReach = p.d.upperArm + p.d.foreArm;
  const toSh = Math.hypot(b.x - sh.x, b.y - sh.y, b.z - (sh.z ?? 4));
  const hz = handHeight(p) - R;
  // (with a move waiting, the hand goes down to meet it early on the rise: quicker response)
  const early = p.db?.wants() && b.vz > 0 && b.z > hz - p.d.intercept;
  // gathering it into a shot: two hands go and get it (a bit more reach, taken lower if need be)
  const gathering = !!p.sc?.wantsBall();
  // (going after a stray one, the athlete leans and stretches: a bit more reach)
  const stretch = dr.chase ? p.d.scoopReach * 0.8 : 0;
  if (toSh < armReach + p.d.catchPad + stretch + (gathering ? 0.6 : 0) && (b.z >= hz - 0.1 || early || (b.vz < 1.5 && b.z > hz - 1.3) || (gathering && b.z > 1.2))) {
    dr.chase = null;
    // how clean was that? (graded from what physically happened, for moves)
    if (p.move?.dribble && p.move.plan.stage === 'flight') p.db?.grade(gradeCatch(p, p.move.plan, b, toSh / armReach));
    dr.phase = 'hand'; dr.t = 0; b.vx = 0; b.vy = 0; b.vz = 0;
    p.db?.onContact('catch');
    return;
  }
  // Out of the hand's normal reach: a competent handler doesn't let it go. The body goes after it - a
  // lean and a recovery step toward where it's heading (rig.js reads dr.chase; how strongly is the
  // athlete's ballChase) - and the hand stretches a little further (above). It's only lost when it is
  // really getting away: far from the body AND still separating, for longer than this athlete's
  // patience (a hard deflection, a bounce off a wall, a ball kicked away - not a turn or a sloppy push).
  const horiz = Math.hypot(b.x - C.x, b.y - C.y);
  const bodyD = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
  // (only a ball that won't come back to the hand on its own: where it'll be when the catch is due,
  // against where the hand will be - a transfer on its way across is not a stray ball)
  const tc = Math.max(0.05, (dr.Tu || 0.3) - dr.t), Cc = handRest(p, dr.catchSide, tc);
  const stray = Math.hypot(b.x + b.vx * tc - Cc.x, b.y + b.vy * tc - Cc.y) > armReach * 0.75 && horiz > armReach * 0.6;
  if (stray) dr.chase = { x: b.x + b.vx * 0.18, y: b.y + b.vy * 0.18, t: p.time, d: bodyD };
  else dr.chase = null;
  const separating = ((b.x - p.pos.x) * (b.vx - p.vel.x) + (b.y - p.pos.y) * (b.vy - p.vel.y)) / Math.max(0.3, bodyD) > -1.5;
  if (bodyD > armReach + 2.6 && separating) dr.missT += dt; else dr.missT = Math.max(0, dr.missT - dt * 1.5);
  if (dr.missT > p.d.lossPatience * (gathering ? 1.6 : 1.3)) { dr.chase = null; loseBall(p, 'reach'); return; }
  // a bounce that died low but is still at your feet: scoop it back up instead of losing it
  if (dr.bounces > 1 && b.vz < 0 && b.z < hz - 1.0) {
    if (Math.hypot(b.x - p.pos.x, b.y - p.pos.y) < armReach + p.d.scoopReach) { dr.phase = 'gather'; p.holdT = p.d.scoopHold; p.db?.grade({ g: 7, why: 'bad bounce, scooped it back' }); }
    else if (dr.bounces > 3) loseBall(p, 'reach');
  }
}

// ---------------------------------------------------------------- moves: when the ride ends, the push
const footOf = (p, side) => p.feet[side > 0 ? 1 : 0];
function rideReady(p, plan, dr) {
  const r = plan.ride, t = dr.t;
  // a sustained hesitation: keep the ball in the pocket while the arrow is held
  const max = r.holdMax && p.db?.held(plan) ? r.holdMax : r.max;
  if (t < Math.max(r.min, (r.pathT ?? 0) * 0.9)) return false;
  if (t >= max) return true;
  if (r.holdMax && p.db?.held(plan) && t < r.holdMax) return false;
  if (r.stagger != null) {
    // between the legs: the lead foot has to be planted out in front first
    const lead = footOf(p, r.stagger), other = footOf(p, -r.stagger), F = fwd(p.bodyFacing);
    const st = (lead.x - other.x) * F.x + (lead.y - other.y) * F.y;
    // moving: the gait has the feet apart anyway, go as the front foot lands; standing: wait for a real split stance
    const ok = p.gaitS?.on ? lead.planted && st > 0.5 && (p.stepAt?.[r.stagger] ?? -9) > plan.t0 - 0.05 : lead.planted && other.planted && st > 1.3;
    if (ok) return true;
    return t >= (r.splitMax ?? max) ? 'convert' : false;    // the split never came: just cross it
  }
  // (a pivot has to be on the floor before you can turn on it)
  if (r.needPlanted && !footOf(p, r.foot).planted) return false;
  // a preferred plant foot: worth a moment's wait only if it's about to land
  if (r.foot != null) {
    const ft = footOf(p, r.foot), ts = p.stepAt?.[r.foot] ?? -9;
    if (ts > plan.t0 - 0.02 && p.time - ts < 0.12) return true;     // it just planted
    const land = footLandsIn(p, ft);
    return !(land != null && land < TUNE.footWait);
  }
  return true;
}

// how long until a swinging foot touches down (null: it's planted already)
function footLandsIn(p, ft) {
  if (ft.planted) return null;
  const g = p.gaitS;
  if (g?.on) {
    const duty = dutyOf(g.type, Math.hypot(p.vel.x, p.vel.y), p.d);
    const psi = (g.phase + (ft.side === 1 ? 0 : 0.5) + 1) % 1;
    return psi >= duty ? (1 - psi) * (g.cycleT || 0.6) : null;
  }
  return ft.stepping ? (1 - (ft.t || 0)) * (ft.dur || 0.15) : null;
}

function pushPlan(p, plan) {
  const spec = plan.spec ? plan.spec(plan) : null;
  if (spec) { spec.err = plan.err; spec.tempoErr = plan.tempoErr; spec.q = plan.q; spec.recover = plan.recover; }
  // a leg swinging through where the ball would go: hold it a beat and go through the next gap in
  // the stride (what a handler's timing does), never longer than ~0.1s past the ride
  if (spec?.bounce && p.dr.t < (plan.ride?.max ?? 0.1) + 0.1 && startDown(p, spec, true).clear < 0) return false;
  startDown(p, spec);
  // an automatic move only happens if it can happen cleanly: with a leg in the way, keep it simple
  if (plan.src === 'A' && p.dr.risky && (p.dr.clear ?? -1) < TUNE.graze) { p.db?.abort('no clean path: plain dribble'); startDown(p, null); return; }
  plan.stage = 'flight'; plan.tPush = p.time;
  return true;
}

// ball vs the athlete's own legs (thigh and shin capsules)
function legContact(p, b, dr) {
  const J = p.J;
  if (!J.knee) return;
  const rr = R + p.d.legR;
  for (const s of [-1, 1]) {
    for (const [a, c] of [[J.hip[s], J.knee[s]], [J.knee[s], J.ankle[s]]]) {
      const ex = c.x - a.x, ey = c.y - a.y, ez = c.z - a.z, L2 = ex * ex + ey * ey + ez * ez;
      const u = L2 > 1e-6 ? clamp(((b.x - a.x) * ex + (b.y - a.y) * ey + (b.z - a.z) * ez) / L2, 0, 1) : 0;
      const qx = a.x + ex * u, qy = a.y + ey * u, qz = a.z + ez * u;
      const dx = b.x - qx, dy = b.y - qy, dz = b.z - qz, d = Math.hypot(dx, dy, dz);
      if (d >= rr || d < 1e-5) continue;
      const nx = dx / d, ny = dy / d, nz = dz / d;
      b.x = qx + nx * rr; b.y = qy + ny * rr; b.z = Math.max(b.z, qz + nz * rr);
      // relative to the body carrying the leg
      const vn = (b.vx - p.vel.x) * nx + (b.vy - p.vel.y) * ny + b.vz * nz;
      if (vn < 0) {
        const k = 1 + TUNE.legE, vz0 = b.vz;
        b.vx -= k * vn * nx; b.vy -= k * vn * ny; b.vz -= k * vn * nz;
        // a dribble clipping a shin or knee is a glancing, soft contact - it redirects and deadens the
        // ball, it doesn't punt it: never away from the body faster than a few ft/s, never popped up
        const rx = b.vx - p.vel.x, ry = b.vy - p.vel.y, rl = Math.hypot(rx, ry), cap = 5;
        if (rl > cap) { b.vx = p.vel.x + (rx / rl) * cap; b.vy = p.vel.y + (ry / rl) * cap; }
        b.vz = Math.min(b.vz, Math.max(vz0, 3));
        b.spinRate = (b.spinRate || 10) + 6;
        dr.legHits = (dr.legHits || 0) + 1; dr.steer = (dr.steer || 0) * 0.75;
        p.onBallLeg?.(p, -vn);
      }
    }
  }
}

// How cleanly a move's ball came back to the hand, judged from the physics (1 best .. 6; 7 scoop, 8 loss).
function gradeCatch(p, plan, b, reachUse) {
  const dr = p.dr, kA = p.d.armScale, C = handRest(p, dr.catchSide, 0);
  const gap = Math.hypot(b.x - C.x, b.y - C.y) / kA, timing = (p.time - (plan.tPush ?? p.time)) / Math.max(0.1, dr.T || 0.3);
  const why = [];
  // (calibrated so a competent athlete's ordinary move lands at 2; provisional thresholds)
  let g = 2;
  if (gap > 0.6) { g = 3; why.push(`off line ${gap.toFixed(2)}ft`); }
  if (gap > 0.9) g = 4;
  if (gap > 1.2) g = 5;
  if (timing > 1.35) { g = Math.max(g, 3); why.push('late'); }
  if (dr.legHits) { g = Math.max(g, 5); why.push('clipped a leg'); }
  // (catches happen as the ball enters arm's reach, so reach alone isn't a flaw; reaching AND off line is)
  if (reachUse > 1.11 && gap > 0.6) { g = Math.max(g, 4); why.push('stretched for it'); }
  if (dr.bounces > 1) { g = Math.max(g, 6); why.push('extra bounce'); }
  if (g === 2 && gap < 0.3 && timing < 1.08 && (plan.q ?? 0) > 0.9) g = 1;
  return { g, why: why.join(', ') || (g === 1 ? 'clean and sharp' : 'clean'), move: plan.name };
}

function lossWhy(p, why) {
  const d = p.d, sp = Math.hypot(p.vel.x, p.vel.y), out = [why];
  if (sp > d.dribbleControlSpeed) out.push(`faster than control (${sp.toFixed(1)} > ${d.dribbleControlSpeed.toFixed(1)} ft/s)`);
  if (p.dr.legHits) out.push('ball hit own leg');
  if (p.dr.catchSide !== d.hand) out.push('weak hand');
  if (p.bal.stumble > 0.5) out.push('off balance');
  if (p.db && p.db.comboLoad?.() > 2) out.push('combo too fast');
  return out.join(', ');
}

export function loseBall(p, why) {
  const b = p.ball;
  if (!b) return;
  p.db?.grade({ g: 8, why: lossWhy(p, why) });
  if (p.move?.dribble) { p.db?.abort('lost ball'); }
  p.ball = null;
  p.dr.phase = 'none';
  p.onLoseBall?.(p, { x: b.x, y: b.y, z: b.z, vx: b.vx + (p.rng() - 0.5) * 3, vy: b.vy + (p.rng() - 0.5) * 3, vz: Math.max(b.vz, why === 'stumble' ? 3 : b.vz) }, why);
}

// Shooting grips. g = { hand: shooting side, dir: angle to the target, kind, k: 0..1 blend }
//   two   - both palms on the sides of the ball (the gather / pocket)
//   set   - shooting hand under and behind the ball (wrist cocked), guide hand on the outside
//   one   - one hand only (overhand layup / push), the other arm free
//   under - palm up beneath the ball (finger roll, scoop)
function shotGrip(p, b, g) {
  const s = g.hand, D = fwd(g.dir), Rt = rgt(g.dir), out = {};
  const two = { s: { x: b.x + Rt.x * s * (R + 0.06) - D.x * 0.08, y: b.y + Rt.y * s * (R + 0.06) - D.y * 0.08, z: b.z - 0.04 },
    o: { x: b.x - Rt.x * s * (R + 0.06) - D.x * 0.08, y: b.y - Rt.y * s * (R + 0.06) - D.y * 0.08, z: b.z - 0.04 } };
  const set = { s: { x: b.x - D.x * R * 0.55 + Rt.x * s * 0.05, y: b.y - D.y * R * 0.55 + Rt.y * s * 0.05, z: b.z - R * 0.75 },
    o: { x: b.x - Rt.x * s * (R + 0.05) - D.x * 0.02, y: b.y - Rt.y * s * (R + 0.05) - D.y * 0.02, z: b.z + 0.02 } };
  // under: palm up beneath the ball (finger roll, scoop), the other hand free
  if (g.kind === 'under') { out[s] = { x: b.x - D.x * 0.06, y: b.y - D.y * 0.06, z: b.z - (R + 0.05) }; return out; }
  // palm: one hand on top of / behind the ball (a one-hand dunk: palmed, driven down)
  if (g.kind === 'palm') { out[s] = { x: b.x - D.x * R * 0.55, y: b.y - D.y * R * 0.55, z: b.z + R * 0.7 }; return out; }
  // sling: one hand, the ball out at the end of a swinging arm (a windmill) - the palm on the shoulder
  // side of it, fingers wrapped round; cuff: the wrist curled round it, pinning it to the forearm
  if (g.kind === 'sling' || g.kind === 'cuff') {
    const sh = p.J.sh[s], dx = sh.x - b.x, dy = sh.y - b.y, dz = sh.z - b.z, l = Math.hypot(dx, dy, dz) || 1, k = g.kind === 'cuff' ? 0.65 : 0.85;
    out[s] = { x: b.x + (dx / l) * R * k, y: b.y + (dy / l) * R * k, z: b.z + (dz / l) * R * k + (g.kind === 'cuff' ? R * 0.35 : 0) };
    return out;
  }
  const k = g.kind === 'two' ? 0 : g.kind === 'set' ? 1 : (g.k ?? 1);
  const mixp = (a, c) => ({ x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, z: a.z + (c.z - a.z) * k });
  out[s] = mixp(two.s, set.s);
  if (g.kind !== 'one') out[-s] = mixp(two.o, set.o);
  return out;
}

// Hands follow the ball they're working with.
export function ballHandTargets(p, base, input) {
  const b = p.ball, dr = p.dr, J = p.J, out = {};
  const tf = fwd(p.torsoAng), tr = rgt(p.torsoAng);
  const off = -dr.hand;
  const guard = (s) => (input.protect || p.ov.protect
    ?{ x: J.sh[s].x + tf.x * 1.25 + tr.x * s * 0.35, y: J.sh[s].y + tf.y * 1.25 + tr.y * s * 0.35, z: J.chest.z - 0.1 }    // arm bar out front
    : { x: base[s].x + tf.x * 0.3 - tr.x * s * 0.05, y: base[s].y + tf.y * 0.3 - tr.y * s * 0.05, z: Math.min(base[s].z + 0.1, J.chest.z - 0.5) });   // off arm relaxed in front of the hip
  if (dr.phase === 'shot' && p.ov.grip) return shotGrip(p, b, p.ov.grip);
  if (dr.phase === 'gather') {
    if (dr.hold === 'hip' && p.grounded && !p.ov.gather) { out[p.d.hand] = { x: b.x + tr.x * p.d.hand * 0.15, y: b.y + tr.y * p.d.hand * 0.15, z: b.z + R * 0.6 }; return out; }
    for (const s of [-1, 1]) out[s] = { x: b.x + tr.x * s * (R + 0.08) - tf.x * 0.1, y: b.y + tr.y * s * (R + 0.08) - tf.y * 0.1, z: b.z + 0.05 };
    return out;
  }
  if (dr.phase === 'carry' || dr.phase === 'hand') {
    // which side of the ball the palm is on reads as the wrist: outside before a cross, the front
    // before a behind-the-back, under the side for a hesitation pocket / a spin palm
    const s = dr.hand, c = dr.phase === 'carry' ? 'side' : p.db ? p.db.contact() : 'top', k = R * 0.62;
    const o = c === 'outside' ? { x: tr.x * s * k, y: tr.y * s * k, z: R * 0.7 } : c === 'inside' ? { x: -tr.x * s * k, y: -tr.y * s * k, z: R * 0.7 }
      : c === 'front' ? { x: tf.x * k, y: tf.y * k, z: R * 0.7 } : c === 'back' ? { x: -tf.x * k, y: -tf.y * k, z: R * 0.7 }
        : c === 'side' ? { x: tr.x * s * R * 0.8, y: tr.y * s * R * 0.8, z: R * 0.15 } : { x: 0, y: 0, z: R };
    out[dr.hand] = { x: b.x + o.x, y: b.y + o.y, z: b.z + o.z }; out[off] = guard(off); return out;
  }
  // flight: the pushing hand follows through, then both the active hand and its partner set up
  const catcher = dr.bounced ? dr.hand : dr.catchSide, other = -catcher;
  const rest = handRest(p, catcher, dr.bounced ? Math.max(0, dr.Tu - dr.t) : dr.Td - dr.t + dr.Tu);
  if (!dr.bounced && dr.t < 0.07) out[dr.hand] = { x: b.x, y: b.y, z: b.z + R };
  else if (dr.bounced && Math.hypot(b.x - rest.x, b.y - rest.y) < 2.2) out[catcher] = { x: b.x, y: b.y, z: Math.max(b.z + R, rest.z) };
  else out[catcher] = { x: rest.x, y: rest.y, z: rest.z + 0.15 };
  if (!out[other]) out[other] = guard(other);
  return out;
}
