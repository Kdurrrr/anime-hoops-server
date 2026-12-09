// Dribble moves as PARAMETERS over one dribble cycle, not animations:
//   ride   - the hand on the ball after the catch: where it carries it (body frame), which side
//            of the ball it's on, and which footfall it waits for before pushing
//   push   - the bounce point (body frame, at the moment of the bounce), how hard/low/fast,
//            and which hand catches it where
//   feet   - requests to the stride/stepper (plant this foot wide, step that one forward)
//   body   - intent curves over the cycle (lean, crouch, twist, facing, head, hands)
// Timing comes from the ball: a move lasts exactly as long as its ball takes to come back.
// Conventions: s = ball hand side at the decision (+1 right, -1 left); "o" offsets point to the
// OFF hand (-s); ride "w" offsets point outward from the ball hand; f = forward of the hips.
import { clamp, lerp, smooth as sm, fwd, rgt, wrap } from '../mathx.js';
import { TUNE } from './tuning.js';

// Every template reads THIS athlete's execution factors for the move (p.d.moves[name], see
// athlete/capabilities.js):  tempo (time scale, <1 quicker), width (ball-path amplitude),
// sell (body commitment), exit (push-off), precision / recover (applied by the brain / ball).
// For the baseline athlete they're all 1, i.e. the tuning below.
const X = (p, name) => p.d.moves?.[name] || { tempo: 1, width: 1, sell: 1, exit: 1, precision: 1, recover: 1, comfort: 0.85 };
const scaleRide = (r, k) => ({ ...r, min: r.min * k, max: r.max * k, ...(r.pathT != null ? { pathT: r.pathT * k } : {}), ...(r.holdMax != null ? { holdMax: r.holdMax * k } : {}), ...(r.splitMax != null ? { splitMax: r.splitMax * k } : {}) });
const bump = (u, a, b, c) => (u <= a || u >= c ? 0 : u < b ? sm((u - a) / (b - a)) : 1 - sm((u - b) / (c - b)));
const foot = (p, side) => p.feet[side > 0 ? 1 : 0];
// a point in the body frame at time T from now: the hips carried by their velocity AND by the
// acceleration they're under (mid-cut, the body is going somewhere new; so does the bounce)
function bodyAt(p, T, f, o, s, face = p.bodyFacing) {
  const K = p.d.legScale || 1; f *= K; o *= K;            // (offsets are tuned for the reference body)
  const F = fwd(face), Rr = rgt(face), sp0 = Math.hypot(p.vel.x, p.vel.y), cap = sp0 * T + 1.5;
  const ax = clamp(p.acc?.x || 0, -45, 45), ay = clamp(p.acc?.y || 0, -45, 45);
  const dx = clamp(p.vel.x * T + 0.5 * ax * T * T, -cap, cap), dy = clamp(p.vel.y * T + 0.5 * ay * T * T, -cap, cap);
  return { x: p.pos.x + dx + F.x * f + Rr.x * -s * o, y: p.pos.y + dy + F.y * f + Rr.y * -s * o };
}
// A bounce that lands ON THE WAY from the release to the catching hand: a real bounce keeps its
// horizontal speed, so the ball must hit the floor at the point of its line that matches the time it
// spends going down. Then bounded in the body frame: not closer to the knees than fMin/fMax allow,
// and (behind the back) landed out to the off side by at least oMin.
function aimed(q, dr, s, { fMin = -9, fMax = 9, oMin = null, oMax = null } = {}) {
  const k = dr.Td / Math.max(0.05, dr.T), b0 = dr.b0, C = dr.C;
  const lin = { x: b0.x + (C.x - b0.x) * k, y: b0.y + (C.y - b0.y) * k };
  const base = bodyAt(q, dr.Td, 0, 0, s), F = fwd(q.bodyFacing), Rr = rgt(q.bodyFacing);
  let f = (lin.x - base.x) * F.x + (lin.y - base.y) * F.y, o = ((lin.x - base.x) * Rr.x + (lin.y - base.y) * Rr.y) * -s;
  const K = q.d.legScale || 1;                             // limits scale with the body
  f = clamp(f + (dr.fAdj || 0) * K, fMin * K, fMax * K);
  if (oMin != null) o = Math.max(o, oMin * K);
  if (oMax != null) o = Math.min(o, oMax * K);
  return { x: base.x + F.x * f + Rr.x * -s * o, y: base.y + F.y * f + Rr.y * -s * o };
}

// where a foot will be T seconds from now (planted stays; a swinging foot keeps travelling to its target)
function footAt(p, side, T) {
  const ft = foot(p, side);
  if (!ft.stepping || ft.tx == null) return { x: ft.x, y: ft.y };
  const left = Math.max(0.02, (1 - (ft.t || 0)) * (ft.dur || 0.15));
  const k = Math.min(1, T / left);
  return { x: ft.x + (ft.tx - ft.x) * k, y: ft.y + (ft.ty - ft.y) * k };
}
// is the lead foot planted out in front of the other one (a stagger you can bounce through)?
export function stagger(p, lead) {
  const a = foot(p, lead), b = foot(p, -lead), F = fwd(p.bodyFacing);
  return a.planted ? (a.x - b.x) * F.x + (a.y - b.y) * F.y : -9;
}

export const TEMPLATES = {
  // ------------------------------------------------------------ standard crossover
  crossover: {
    switches: true,
    gate(c) {
      if (c.space.f < 0.8) return 'no room in front';
      if (c.space.o < 0.8 && c.space.fo < 0.8) return 'no room on the off side';
      return null;
    },
    // (chaining at speed: the low crossover out front, D-Rose style, is the one that strings together)
    fit(c) { return c.sp > c.tier.sprint ? ((c.chain || 0) >= 1 ? 0.97 : 0.55) : c.braking ? 0.7 : 0.85; },
    make(p, c) {
      const I = c.I, s = c.s, low = lerp(0.55, 1.0, I) * (c.compact ? 0.7 : 1), x = X(p, 'crossover'), W = x.width, SL = x.sell;
      return {
        // the hand gets OUTSIDE the ball and takes it out in front of the knees before throwing it across
        ride: scaleRide({ min: 0.03, pathT: 0.06, max: 0.12, foot: p.gaitS?.on ? s : null, contact: 'outside', path: (u) => ({ f: 0.85 * sm(u), w: (0.06 + 0.1 * I * sm(u)) * W, z: -0.25 * sm(u) }) }, x.tempo),
        // the outside foot plants wide as the ball goes across; if the athlete is cutting, the
        // off-side foot takes the long "extended" step that way
        feet: (st) => (st.stage === 'ride' ? { [s]: { w: 0.24 * I } } : c.cutO ? { [-s]: { w: 0.28 * I, f: 0.1 } } : null),
        spec: (pl) => ({
          catchSide: -s, low, timeMul: lerp(0.72, 0.55, I) * (c.compact ? 1.1 : 1) * x.tempo, catchOff: { f: 0.95, w: 0.12 * I * W }, adjust: [0, 0.25, 0.5, 0.8, 1.1, -0.25],
          // low and in front: across the midline ahead of the knees (and of where the hips will be)
          bounce: (q, dr) => aimed(q, dr, s, { fMin: 1.45 }),
        }),
        body(p2, pl, st) {
          const { ru, fu } = st;
          if (st.stage === 'ride') return { lean: { f: 0.08, r: s * 0.32 * I * SL * sm(ru) }, crouch: 0.45 + 0.28 * I, torsoTwist: s * 0.18 * I * SL * sm(ru), facingOffset: s * 0.08 * I * SL };
          return {
            lean: { f: 0.12, r: (s * 0.32 * I * (1 - sm(fu * 3)) - s * 0.5 * I * bump(fu, 0, 0.35, 1)) * SL },
            crouch: (0.5 + 0.3 * I) * (1 - 0.35 * fu), torsoTwist: -s * 0.2 * I * SL * bump(fu, 0, 0.3, 1), facingOffset: -s * 0.14 * I * SL * bump(fu, 0, 0.4, 1),
          };
        },
      };
    },
  },

  // ------------------------------------------------------------ between the legs
  betweenLegs: {
    switches: true,
    gate(c) {
      if (c.sp > 1.2 * c.p.d.runSpeed) return 'too fast to split the legs';
      if (c.src === 'A' && c.sp > 0.473 * c.p.d.runSpeed) return 'still moving too fast (auto)';
      if (c.space.f < 0.5) return 'no room in front';
      if (c.stumble > 0.55) return 'off balance';
      return null;
    },
    // the natural one when the feet are already split the right way (off foot forward: after a
    // pull-back, braking); from a square stance a crossover is quicker
    fit(c) {
      const split = c.p ? stagger(c.p, -c.s) : 0;
      if (split > 0.5) return c.sp < c.tier.run ? 0.97 : 0.5;
      return c.braking && c.sp < c.tier.run ? 0.8 : c.sp < c.tier.jog ? 0.5 : c.sp < c.tier.run ? 0.45 : c.sp < c.tier.sprint ? 0.3 : 0.15;
    },
    make(p, c) {
      const I = c.I, s = c.s, lead = -s, x = X(p, 'betweenLegs'), W = x.width, SL = x.sell;
      return {
        // step the off-side foot forward (the gap), push as it lands: the ball goes through the stance
        // split the stance (off foot forward, ball-side foot back), take the ball down low in FRONT of
        // the back leg, then push it through the gap behind the front leg
        ride: scaleRide({ min: 0.06, pathT: 0.14, max: 0.3, splitMax: 0.18, foot: lead, stagger: lead, contact: 'outside', path: (u) => ({ f: 1.05 * sm(u), w: -0.05 * sm(u) * W, z: -0.7 * sm(u) }) }, x.tempo),
        feet: (st) => (st.stage === 'ride' || st.fu < 0.6 ? { [lead]: { f: 0.9 + 0.1 * I, w: 0.15 }, [s]: { f: -0.8, w: 0.15 } } : null),
        spec: () => ({
          catchSide: -s, low: 1.05, timeMul: (0.84 - 0.1 * I) * x.tempo, catchOff: { f: -0.5, w: 0.1 }, adjust: [0, 0.15, -0.12, 0.3],
          bounce: (q, dr) => {
            const a = footAt(q, lead, dr.Td), b = footAt(q, s, dr.Td), F = fwd(q.bodyFacing), k = dr.fAdj || 0;
            // in the front half of the gap, just behind the front heel (in front of the back knee)
            const Rr = rgt(q.bodyFacing);
            const K = q.d.legScale || 1;
            return { x: (a.x + b.x) / 2 + (F.x * (0.55 + k) + Rr.x * s * 0.08) * K, y: (a.y + b.y) / 2 + (F.y * (0.55 + k) + Rr.y * s * 0.08) * K };
          },
        }),
        body(p2, pl, st) {
          const k = st.stage === 'ride' ? sm(st.ru) : 1 - sm(st.fu);
          return { crouch: 0.42 + 0.12 * I, lean: { f: 0.18 * k, r: s * 0.16 * SL * (st.stage === 'ride' ? 1 : 1 - st.fu) }, torsoTwist: s * 0.12 * k * SL, speedMul: 0.92 };
        },
      };
    },
  },

  // ------------------------------------------------------------ behind the back
  behindBack: {
    switches: true,
    gate(c) {
      if (c.space.b < 0.9) return 'no room behind';
      if (c.space.o < 0.7 && c.space.bo < 0.7) return 'no room on the off side';
      return null;
    },
    fit(c) { return c.sp > c.tier.sprint ? 0.95 : c.sp > c.tier.run ? 0.8 : c.sp > c.tier.jog ? 0.62 : 0.45; },
    make(p, c) {
      const I = c.I, s = c.s, x = X(p, 'behindBack'), W = x.width, SL = x.sell;
      return {
        // the hand slides to the FRONT of the ball and wraps it back along the hip
        // timed on the off foot's plant: that leg is out in front, the ball-side leg is the one behind
        // (and the hand wraps it high behind the hips first, above the heel kick of the trailing leg)
        ride: scaleRide({ min: 0.04, pathT: 0.07, max: 0.14, foot: p.gaitS?.on ? -s : null, contact: 'front', path: (u) => ({ f: -1.0 * sm(u), w: -0.62 * sm(u), z: 0.05 }) }, x.tempo),
        feet: (st) => (st.stage !== 'ride' || st.ru > 0.5 ? { [-s]: { w: -0.08 } } : null),
        spec: (pl) => ({
          catchSide: -s, low: 0.55, timeMul: (0.95 - 0.1 * I) * x.tempo, catchOff: { f: 0.1, w: 0.35 }, adjust: [0, -0.25, -0.5, 0.25],
          // land it to the SIDE (outside the off heel), not straight behind: that's what keeps it off the legs
          bounce: (q, dr) => aimed(q, dr, s, { fMax: -0.75, oMin: (1.12 + 0.1 * I) * Math.max(1, W) }),
        }),
        body(p2, pl, st) {
          const u = st.stage === 'ride' ? st.ru * 0.3 : 0.3 + st.fu * 0.7;
          return { torsoTwist: s * 0.36 * SL * bump(u, 0, 0.25, 0.75), lean: { f: 0.16, r: -s * 0.22 * I * SL * bump(u, 0.3, 0.6, 1) }, crouch: 0.48 + 0.18 * I };
        },
      };
    },
  },

  // ------------------------------------------------------------ hesitation (the pause that sells)
  hesitation: {
    switches: false,
    gate() { return null; },
    fit(c) { return c.sp > c.tier.run ? 0.95 : c.sp > c.tier.jog ? 0.75 : 0.45; },
    make(p, c) {
      const I = c.I, s = c.s, x = X(p, 'hesitation'), SL = x.sell;
      return {
        // pocket dribble: the hand on the side of the ball at the hip, a same-side step, upright
        ride: scaleRide({ min: 0.16 + 0.08 * I, max: 0.4, holdMax: 0.5, foot: p.gaitS?.on ? s : null, contact: 'side', path: (u) => ({ f: 0.08 * sm(u), w: 0.12, z: 0.35 * sm(u) }) }, x.tempo),
        feet: (st) => (st.stage === 'ride' && Math.hypot(p.vel.x, p.vel.y) < 0.73 * p.d.runSpeed ? { [s]: { f: 0.3 } } : null),
        spec: () => ({ catchSide: s, low: -0.4, timeMul: 1.3 * x.tempo, adjust: [0, 0.3, 0.6], bounce: (q, dr) => bodyAt(q, dr.Td, 0.5 + (dr.fAdj || 0), -1.3, s) }),
        body(p2, pl, st) {
          const k = st.stage === 'ride' ? sm(st.ru) : 1 - 0.5 * st.fu;
          // (rise only as much as the speed allows: standing tall at full speed would yank the planted foot)
          const sp = Math.hypot(p2.vel.x, p2.vel.y), R = p2.d.runSpeed, floor = clamp((sp - 0.364 * R) / (0.583 * R), 0, 0.38);
          return { crouch: Math.max(floor, lerp(0.4, 0.4 - 0.34 * Math.min(1.2, SL), k)), lean: { f: -0.26 * k * SL * (1 - floor * 1.8), r: 0 }, speedMul: lerp(1, 0.45, k), handLift: 0.35 * k, dribbleTimeMul: 1.25 };
        },
      };
    },
  },

  // the release out of a hesitation (or a push-out from a standstill): ball pushed out ahead, low,
  // off arm clearing through, long first stride. The speed is the athlete's own acceleration.
  go: {
    switches: false,
    gate(c) { return c.space.f < 1.2 ? 'no room ahead' : null; },
    fit() { return 0.9; },
    make(p, c) {
      const I = c.I, s = c.s, x = X(p, 'go'), E = x.exit;
      return {
        ride: scaleRide({ min: 0.03, max: 0.08, foot: null, contact: 'back', path: (u) => ({ f: 0.25 * sm(u), w: 0, z: -0.1 }) }, x.tempo),
        feet: null,
        spec: () => ({ catchSide: s, low: 0.45, timeMul: 0.78 * x.tempo, adjust: [0, 0.3, 0.6], bounce: (q, dr) => bodyAt(q, dr.Td, (1.4 + 0.5 * I) * Math.sqrt(E) + (dr.fAdj || 0), -1.1, s) }),
        body(p2, pl, st) {
          const k = st.stage === 'ride' ? sm(st.ru) : 1 - sm(st.fu);
          const J = p2.J, tf = fwd(p2.torsoAng), out = { crouch: 0.6, lean: { f: 0.2 + 0.4 * k * I * E, r: 0 } };
          if (J.sh) out.hands = { [-s]: { x: J.sh[-s].x + tf.x * (0.9 + 0.4 * k), y: J.sh[-s].y + tf.y * (0.9 + 0.4 * k), z: J.chest.z - 0.2 } };
          return out;
        },
      };
    },
  },

  // ------------------------------------------------------------ in-and-out (a crossover that isn't)
  inout: {
    switches: false,
    gate(c) { return c.space.bs < 0.6 ? 'no room on the ball side' : null; },
    fit(c) { return c.walk ? 0.9 : 0.8; },
    make(p, c) {
      const I = c.I, s = c.s, x = X(p, 'inout'), W = x.width, SL = x.sell;
      return {
        // same-side hand and foot push the ball horizontally IN (the fake), then carry it back OUT
        ride: scaleRide({ min: 0.12 + 0.04 * I, pathT: 0.12 + 0.04 * I, max: 0.2, foot: null, contactFn: (u) => (u < 0.5 ? 'outside' : 'inside'), path: (u) => ({ f: 0.85 * Math.sin(Math.PI * Math.min(1, u * 1.4)), w: -(0.22 + 0.16 * I) * W * Math.sin(Math.PI * u), z: -0.1 }) }, x.tempo),
        feet: (st) => (st.stage === 'ride' && st.ru < 0.7 ? { [s]: { f: 0.32 * I + 0.1, w: -0.12 } } : null),
        spec: () => ({ catchSide: s, low: 0.5, timeMul: 0.85 * x.tempo, adjust: [0, 0.3, 0.6], bounce: (q, dr) => bodyAt(q, dr.Td, 0.75 + (dr.fAdj || 0), -(1.3 + 0.15 * I) * Math.max(1, W), s) }),
        body(p2, pl, st) {
          const sell = st.stage === 'ride' ? Math.sin(Math.PI * st.ru) : 0, back = st.stage === 'ride' ? 0 : bump(st.fu, 0, 0.3, 1);
          return {
            lean: { f: 0.08, r: (-s * 0.36 * I * sell + s * 0.26 * I * back) * SL },
            torsoTwist: -s * 0.24 * I * sell * SL, facingOffset: -s * 0.22 * I * sell * SL, crouch: 0.5 + 0.2 * I,
          };
        },
      };
    },
  },

  // ------------------------------------------------------------ retreat / pullback
  retreat: {
    switches: false,
    gate(c) { return c.space.b < 1.4 ? 'no room behind' : null; },
    fit() { return 0.9; },
    make(p, c) {
      const I = c.I, s = c.s, h0 = c.heading0 ?? p.bodyFacing, x = X(p, 'retreat');
      return {
        heading0: h0,
        // (while the back arrow is still held the pull lingers a moment: a side arrow rolled in now turns it into a spin)
        ride: scaleRide({ min: 0.04, max: 0.14, holdMax: 0.24, foot: null, contact: 'front', path: (u) => ({ f: -0.3 * sm(u), w: 0.15, z: -0.15 }) }, x.tempo),
        // the ball-side foot drops back into a protective stagger (once slowed down; never mid-sprint)
        feet: () => (Math.hypot(p.vel.x, p.vel.y) < 0.437 * p.d.runSpeed ? { [s]: { f: -0.4 * p.d.legScale } } : null),
        spec: () => ({ catchSide: s, low: 0.6, timeMul: 0.9 * x.tempo, adjust: [0, 0.3, -0.3], bounce: (q, dr) => bodyAt(q, dr.Td, -0.05 + (dr.fAdj || 0), -1.3, s, h0) }),
        body(p2, pl, st) {
          // chest stays toward where we were going (the hips don't turn), low, arm bar out;
          // pressing forward while pulling back just checks the run
          const wantFwd = c.wasdFwd;
          return { faceAt: h0, crouch: 0.62 + 0.15 * I, lean: { f: 0.12, r: 0 }, protect: true, speedMul: wantFwd ? 0.55 : 1 };
        },
      };
    },
  },

  // ------------------------------------------------------------ spin (reverse pivot)
  spin: {
    switches: true,
    gate(c) {
      const room = Math.min(c.space.o, c.space.bo, c.space.b, c.space.bs);
      if (room < 1.2) return 'no room to spin';
      if (c.stumble > 0.45) return 'off balance';
      return null;
    },
    fit() { return 1; },
    make(p, c) {
      const I = c.I, s = c.s, dir = s, pivot = -s, h0 = p.bodyFacing;
      // turn the back toward the ball side first, all the way round until facing the way WASD wants
      // to go (straight on = a full turn); never less than half a turn
      const exitAng = c.Dlen ? Math.atan2(c.D.y, c.D.x) : h0;
      let ang = ((dir * wrap(exitAng - h0)) + Math.PI * 4) % (Math.PI * 2);
      if (ang < Math.PI * 0.9) ang += Math.PI * 2;
      ang = Math.min(ang, Math.PI * 2.25);
      const rate = p.d.groundSpinRate * 0.7 * (0.82 + 0.18 * I) / Math.sqrt(X(p, 'spin').tempo);   // ~0.75s for a full turn at the base rating
      const plan = {
        rotate: true, h0, ang, theta: 0, dir, pivot, rate,
        ride: { min: 0.03, max: 0.14, foot: pivot, needPlanted: true, contact: 'side', path: (u) => ({ f: -0.1 * u, w: 0.05, z: 0.1 * u }) },
        feet: (st) => (st.stage === 'ride' ? { [pivot]: { f: 0.45, w: 0.08 } } : null),
        spec: null,
        body(p2, pl, st) {
          if (st.stage === 'ride') return { crouch: 0.55, lean: { f: 0.15, r: -s * 0.1 }, headAbs: p2.bodyFacing - dir * 0.3 * sm(st.ru) };   // eyes go the other way first
          if (st.stage !== 'rot') return { crouch: 0.55 * (1 - st.fu) + 0.3, lean: { f: 0.25 * (1 - st.fu), r: 0 } };
          const dt = p2.move?.dt || 1 / 120;
          pl.theta = Math.min(pl.ang, pl.theta + pl.rate * dt);
          const u = pl.theta / pl.ang, a = h0 + dir * pl.theta;
          p2.facing = wrap(a);
          const tor = a + dir * 0.4 * Math.sin(Math.PI * Math.min(1, u * 1.3)), tr = rgt(tor), tf = fwd(tor), J = p2.J;
          const pivoting = pl.theta < Math.min(pl.ang, Math.PI * 1.1);
          const ov = {
            facingAbs: a, torsoAbs: tor, headAbs: a + dir * 0.7 * Math.min(1, u * 2.5), crouch: 0.58, speedMul: pivoting ? 0.5 : 0.85,
            // the ball sticks to the body: palmed tight on the hip on the ball side, a little behind
            carry: { x: J.hipC.x + tr.x * s * (p2.d.hipHalf + 0.55) - tf.x * 0.2, y: J.hipC.y + tr.y * s * (p2.d.hipHalf + 0.55) - tf.y * 0.2, z: J.hipC.z + 0.05 },
          };
          if (pivoting) { ov.pivot = pivot; ov.orbit = { side: pivot, w: dir * pl.rate }; }
          if (pl.theta >= pl.ang - 1e-4) {
            // done turning: push it down toward where we're heading, into the hand away from where we came from
            const F = fwd(a), exitLat = c.Dlen ? (c.D.x * -Math.sin(h0) + c.D.y * Math.cos(h0)) * -s : 1;
            const catchSide = exitLat >= -0.2 ? -s : s;
            p2.facing = wrap(a);
            const Rr = rgt(a);
            const release = (cs) => p2.startDown({
              catchSide: cs, low: 0.5, timeMul: 0.85, q: pl.q, catchOff: cs === s ? null : { f: 0.6, w: 0.1 }, adjust: [0, 0.3, 0.6, 0.9],
              bounce: (q, dr) => (cs !== s ? aimed(q, dr, s, { fMin: 1.3 })
                : { x: q.pos.x + q.vel.x * dr.Td + F.x * (1.0 + (dr.fAdj || 0)) + Rr.x * cs * 1.3, y: q.pos.y + q.vel.y * dr.Td + F.y * (1.0 + (dr.fAdj || 0)) + Rr.y * cs * 1.3 }),
            });
            // switch hands coming out of it, unless the legs (still coming round) are in the way
            release(catchSide);
            if (catchSide !== s && p2.dr.risky) release(s);
            pl.stage = 'flight'; pl.tPush = p2.time;
            delete ov.carry;
          }
          return ov;
        },
      };
      return plan;
    },
  },
};

// The transfer family (ball to the other hand): which version fits this moment best.
export function transferOrder(c) {
  return ['crossover', 'behindBack', 'betweenLegs']
    .map((n, i) => ({ n, f: TEMPLATES[n].fit(c) * ((c.p?.d.moves?.[n]?.comfort ?? 0.85) / 0.85) - i * 1e-3 }))
    .sort((a, b) => b.f - a.f).map((x) => x.n);
}
