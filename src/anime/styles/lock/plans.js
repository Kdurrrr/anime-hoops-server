// LOCK's pure helpers (no DOM, no randomness, no side effects): which passes can be intercepted and where, which
// teammate an outlet goes to, which CLAMPS variant applies, and the backboard toss solved against the engine's own
// ball physics. Shared by the abilities (index.js), the AI hints (ai.js) and the dev overlay.
import { BALL_R, PHYS, ballAccel, contactImpulse } from '../../../hoop.js';
import { RIM_Z } from '../../../config.js';
import C from './config.js';

const I = C.intercept, K = C.clamps;
const ACC = { x: 0, y: 0, z: 0 };

// ---------------------------------------------------------------- INTERCEPT
// a pass the other team has in the air (an ability's pass too, unless it says it can't be read: b.noIntercept)
export function eligiblePass(lock, b, E) {
  return !!b && !b.heldBy && b.why === 'pass' && !b.shot && !b.noIntercept && !!b.by && b.by !== lock && !E.sameTeam(b.by, lock) && E.balls.includes(b);
}
export const opposingPasses = (lock, E) => E.gameBalls().filter((b) => eligiblePass(lock, b, E));

// how high the defender's hands get for it: standing reach plus a hop
export const reachTop = (lock) => (lock.z || 0) + (lock.d?.standReach ?? 8.1) + I.hop;

// where (and when) the defender can meet this pass: the ball's path is run forward with the engine's own air physics
// (drag; a bounce off the floor), and the first moment it is within reach - the capture radius plus how far the lunge
// gets by then (after the plant) - and within range, before it reaches its receiver. null: it can't be read.
export function interceptPlan(lock, b, E, horizon = I.horizon) {
  if (!eligiblePass(lock, b, E)) return null;
  const top = reachTop(lock), dt = 1 / 60, rcv = b.passTo && b.passTo.pos ? b.passTo : null;
  let x = b.x, y = b.y, z = b.z, vx = b.vx || 0, vy = b.vy || 0, vz = b.vz || 0;
  for (let t = 0; t <= horizon + 1e-9; t += dt) {
    const d = Math.hypot(x - lock.pos.x, y - lock.pos.y);
    const reach = I.capture + I.lunge * Math.max(0, t - I.plant);
    if (d <= reach && d <= I.range && z <= top && z >= 0) return { t, x, y, z, d };
    if (rcv && t > 0.05 && Math.hypot(x - rcv.pos.x, y - rcv.pos.y) < 1.2) return null;     // (in its receiver's hands by then)
    ballAccel(vx, vy, vz, 0, 0, 0, ACC);
    vx += ACC.x * dt; vy += ACC.y * dt; vz += ACC.z * dt;
    x += vx * dt; y += vy * dt; z += vz * dt;
    if (z < BALL_R) { z = BALL_R; if (vz < -2.5) vz = -vz * 0.6; else vz = 0; vx *= 0.94; vy *= 0.94; }
  }
  return null;
}
// the pass to go for: the one met soonest
export function bestPass(lock, E, horizon = I.horizon) {
  let best = null;
  for (const b of opposingPasses(lock, E)) { const plan = interceptPlan(lock, b, E, horizon); if (plan && (!best || plan.t < best.plan.t)) best = { ball: b, plan }; }
  return best;
}
// is there anything to read? (a pass of theirs in the air, or a holder of theirs with someone to pass to)
export function laneReason(lock, E) {
  if (opposingPasses(lock, E).length) return null;
  const h = E.holderOf(lock);
  if (!h || E.sameTeam(h, lock)) return 'no pass';
  if (!E.teammatesOf(h).some((q) => E.inPlay(q))) return 'no lanes';
  return null;
}
// the ball's path this substep against the defender's catch cylinder: does it come within his hands?
export function captured(lock, b, h) {
  const top = reachTop(lock), dx = (b.vx || 0) * h, dy = (b.vy || 0) * h, dz = (b.vz || 0) * h;
  const ex = b.x - lock.pos.x, ey = b.y - lock.pos.y, A = dx * dx + dy * dy;
  let t = A > 1e-12 ? -(ex * dx + ey * dy) / A : 0;
  t = Math.max(0, Math.min(1, t));
  const d = Math.hypot(ex + dx * t, ey + dy * t), z = b.z + dz * t;
  return d <= I.capture && z <= top && z >= -BALL_R;
}

// the outlet's receiver: a teammate in the stick's direction, else the open one nearest the basket, else the nearest
export function pickOutlet(p, E, intent = {}) {
  const mates = E.teammatesOf(p).filter((q) => E.inPlay(q) && !q.down && !q.ball);
  if (!mates.length) return null;
  const d = intent?.dir;
  if (d && (d.x || d.y)) {
    const l = Math.hypot(d.x, d.y), ux = d.x / l, uy = d.y / l;
    let best = null, bd = Infinity;
    for (const q of mates) {
      const qx = q.pos.x - p.pos.x, qy = q.pos.y - p.pos.y, ql = Math.hypot(qx, qy) || 1;
      if (Math.acos(Math.max(-1, Math.min(1, (qx * ux + qy * uy) / ql))) <= I.outletCone && ql < bd) { best = q; bd = ql; }
    }
    if (best) return best;
  }
  const hoop = E.attackHoop(p), opps = E.opponentsOf(p);
  const open = mates.filter((q) => !opps.some((o) => Math.hypot(o.pos.x - q.pos.x, o.pos.y - q.pos.y) < I.outletOpen));
  const list = open.length ? open : mates;
  const key = (q) => (hoop ? Math.hypot(q.pos.x - hoop.x, q.pos.y - hoop.y) : Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y));
  return list.reduce((a, q) => (!a || key(q) < key(a) ? q : a), null);
}

// ---------------------------------------------------------------- CLAMPS
// which variant: in a 1v1 (one half-court basket, the one you defend) always the defensive one; in the full-court
// team modes the half you stand in ('attack' = the half of the basket you attack: you are pressing the ball up)
export function clampsVariant(lock, E) {
  const m = E.match;
  if (m && 'opponent' in m) return 'defend';
  return E.half(lock) === 'attack' ? 'attack' : 'defend';
}
// a teammate who can take the backboard toss: in play, free, in front of the glass you attack, near enough the rim
export function bankMate(lock, E) {
  const hoop = E.attackHoop(lock);
  if (!hoop) return null;
  const mates = E.teammatesOf(lock).filter((q) => E.inPlay(q) && !q.down && !q.ball && (q.pos.x - hoop.boardX) * hoop.dir > 2.5
    && Math.hypot(q.pos.x - hoop.x, q.pos.y - hoop.y) <= K.oopRange);
  return mates.reduce((a, q) => (!a || Math.hypot(q.pos.x - hoop.x, q.pos.y - hoop.y) < Math.hypot(a.pos.x - hoop.x, a.pos.y - hoop.y) ? q : a), null);
}
// where the toss should come down to him: his position led a little, at catch height
export function bankTarget(mate, T = 0) {
  return { x: mate.pos.x + (mate.vel?.x || 0) * (K.lead + T * 0.3), y: mate.pos.y + (mate.vel?.y || 0) * (K.lead + T * 0.3), z: K.catchZ };
}

// fly a ball from `s` with launch velocity v through the engine's own air and glass physics (no rim: the solve keeps
// the path off it). -> { bank: where/when it hit the glass | null, cross: where/when, after the glass, it came back
// out to the goal's distance from the board | null, rimNear: its closest pass to the ring (ft) }
export function flyToss(s, v, hoop, goal, tMax = 2.4) {
  const b = { x: s.x, y: s.y, z: s.z, vx: v.x, vy: v.y, vz: v.z, wx: 0, wy: 0, wz: 0 }, dt = 1 / 120, r = BALL_R;
  let bank = null, cross = null, rimNear = Infinity;
  const rc = hoop.rimCenter ? hoop.rimCenter() : { x: hoop.x, y: hoop.y, z: RIM_Z };
  for (let t = 0; t < tMax; t += dt) {
    ballAccel(b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, ACC);
    b.vx += ACC.x * dt; b.vy += ACC.y * dt; b.vz += ACC.z * dt;
    const px = b.x, py = b.y, pz = b.z;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (!bank && Math.abs(b.y - hoop.y) < 3 + r && b.z > 9.5 - r && b.z < 13.5 + r) {
      const side = (b.x - hoop.boardX) * hoop.dir;
      if (side < r && side > -0.5) { b.x = hoop.boardX + hoop.dir * r; if (contactImpulse(b, hoop.dir, 0, 0, PHYS.boardE, PHYS.boardMu) > 0) bank = { y: b.y, z: b.z, t: t + dt }; }
    }
    rimNear = Math.min(rimNear, Math.hypot(Math.hypot(b.x - rc.x, b.y - rc.y) - 0.75, b.z - rc.z));
    if (bank && (b.x - goal.x) * hoop.dir >= 0 && (px - goal.x) * hoop.dir < 0) {
      const k = (goal.x - px) / ((b.x - px) || 1e-9);
      cross = { y: py + (b.y - py) * k, z: pz + (b.z - pz) * k, t: t + dt * k };
      break;
    }
    if (b.z < r) break;
  }
  return { bank, cross, rimNear };
}
// solve the launch velocity of a toss off the glass that comes down at `goal`: a lob into the glass (the board returns
// ~0.62 of the speed into it). The speed toward the glass is set from the flight times; the sideways and upward speeds
// are then solved by Newton steps against the real physics (where it comes back out to his distance from the board).
// -> { v, bank: {x, y, z}, miss, t } or null when no clean path exists (the caller lobs instead)
export function solveBankToss(s, hoop, goal) {
  const dir = hoop.dir, e = PHYS.boardE, g = PHYS.g;
  const dIn = (s.x - hoop.boardX) * dir - BALL_R, dOut = (goal.x - hoop.boardX) * dir - BALL_R;
  if (dOut < 1.5 || dIn < 1) return null;
  // (into the glass no slower than its flight time allows: a long toss is a firmer one that comes off it quicker)
  // the first guess aims at the middle of the glass on his side; Newton then moves it to put the ball in his hands
  const vIn = Math.max(dOut / K.bankT / e, dIn / K.bankIn), T1 = dIn / vIn;
  const by = hoop.y + Math.max(-2.2, Math.min(2.2, goal.y - hoop.y));
  let vx = -dir * vIn * 1.08, vy = (by - s.y) / T1, vz = (K.glassZ - s.z + 0.5 * g * T1 * T1) / T1;
  const F = (y, z) => { const f = flyToss(s, { x: vx, y, z }, hoop, goal); return f.cross ? { f, ry: f.cross.y - goal.y, rz: f.cross.z - goal.z } : { f }; };
  let cur = F(vy, vz);
  for (let i = 0; i < 10 && cur.ry != null; i++) {
    if (Math.hypot(cur.ry, cur.rz) < 0.15) break;
    const d = 0.05, a = F(vy + d, vz), c = F(vy, vz + d);
    if (a.ry == null || c.ry == null) break;
    const j11 = (a.ry - cur.ry) / d, j21 = (a.rz - cur.rz) / d, j12 = (c.ry - cur.ry) / d, j22 = (c.rz - cur.rz) / d;
    const det = j11 * j22 - j12 * j21;
    if (Math.abs(det) < 1e-9) break;
    let dy = (-cur.ry * j22 + cur.rz * j12) / det, dz = (-j11 * cur.rz + j21 * cur.ry) / det;
    const l = Math.hypot(dy, dz); if (l > 6) { dy *= 6 / l; dz *= 6 / l; }
    vy += dy; vz += dz;
    cur = F(vy, vz);
  }
  if (cur.ry == null) return null;
  const miss = Math.hypot(cur.ry, cur.rz), B = cur.f.bank;
  if (miss > K.miss || cur.f.rimNear < 0.9 || !B || Math.abs(B.y - hoop.y) > 2.8) return null;
  return { v: { x: vx, y: vy, z: vz }, bank: { x: hoop.boardX + dir * BALL_R, y: B.y, z: B.z }, miss, t: cur.f.cross.t };
}
