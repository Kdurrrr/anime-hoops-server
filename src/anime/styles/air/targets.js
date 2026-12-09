// AIR's targets (pure reads of the sim; no randomness, no side effects except the release log): the fresh enemy shot
// for Air Freeze, the teammate's missed ball for the Flying Dunk putback, the handler for Trophy. Shared by index.js
// (the checks) and ai.js (the hints), so the AI asks exactly what the ability will accept.
import { G } from '../../../mathx.js';
import { SHOOT_EV } from '../../play/shoot.js';
import { FREEZE, FLYING, TROPHY } from './config.js';
import { D2, onSideOf } from './court.js';

// the release time of every shot (Air Freeze's "just shot"), per layer, from the moment an AIR is equipped
const RELEASED = new WeakMap();
const TRACKED = new WeakSet();
export function trackReleases(layer) {
  if (!layer?.bus || TRACKED.has(layer)) return;
  TRACKED.add(layer);
  layer.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.rec) RELEASED.set(e.rec, layer.now()); });
}
// the opposing shot that has just left the shooter's hands, inside his range (the free ball itself)
export function freezeTarget(p, E, t) {
  let best = null, bd = Infinity;
  for (const b of E.gameBalls()) {
    if (b.heldBy || !b.shot || b.shot.judged) continue;
    const by = b.shot.by || b.by;
    if (!by || by === p || E.sameTeam(by, p)) continue;
    const t0 = RELEASED.get(b.shot);
    if (t0 != null ? t - t0 > FREEZE.fresh + 1e-9 : !(b.vz > -4)) continue;
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d > FREEZE.range || d >= bd) continue;
    best = { b, by, d }; bd = d;
  }
  return best;
}
// a shot that can no longer go in: judged a miss, or below the rim on its way down and off the cylinder (the world
// judges a miss only at the floor or 9 ft out; a rebound off the iron is a miss as soon as it drops past the rim)
export function missed(b) {
  const rec = b.shot;
  if (!rec) return false;
  if (rec.judged) return !rec.scored;
  const h = rec.hoop, c = h?.rimCenter ? h.rimCenter() : h;
  if (!c) return false;
  return (b.vz ?? 0) < 0 && b.z < (c.z ?? 10) - FLYING.belowRim && Math.hypot(b.x - c.x, b.y - c.y) > FLYING.offRim;
}
// a teammate's missed shot still in the air near Air: the putback's ball (the REAL rebound; never a new ball)
export function putbackBall(p, E) {
  let best = null, bd = Infinity;
  for (const b of E.gameBalls()) {
    if (b.heldBy || !b.shot || b.shot.scored || b.z < FLYING.minBallZ || !missed(b)) continue;
    const by = b.shot.by || b.by;
    if (!by || by === p || !E.sameTeam(by, p)) continue;
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d <= FLYING.putR && d < bd) { bd = d; best = b; }
  }
  return best;
}
// the leap that meets the ball: the earliest moment (ballistic, no drag) his hands can be where it is
export function putbackPlan(p, b) {
  const mid = (FLYING.catchZMin + FLYING.catchZMax) / 2;
  for (let t = 0.2; t <= 1.0 + 1e-9; t += 0.05) {
    const bz = b.z + b.vz * t - 0.5 * G * t * t;
    if (bz < FLYING.catchZMin) break;
    const need = bz - mid, x = b.x + b.vx * t, y = b.y + b.vy * t, d = Math.hypot(x - p.pos.x, y - p.pos.y);
    if (need > FLYING.leap) continue;
    const h = Math.max(1.2, need), up = Math.sqrt((2 * h) / G);
    if (d <= FLYING.airMax * Math.min(t, up) + FLYING.catchR) return { t, h, to: { x, y }, d };
  }
  return null;
}
export function trophyTarget(p, E) {
  const H = E.holderOf(p);
  if (!H || H === p || E.sameTeam(H, p) || !E.inPlay(H) || H.down) return { why: TROPHY.toastNone };
  if (!onSideOf(p, H, E)) return { why: TROPHY.toastSide };
  if (D2(H.pos, p.pos) > TROPHY.range) return { why: TROPHY.toastFar };
  return { q: H };
}
