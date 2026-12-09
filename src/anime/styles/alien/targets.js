// ALIEN's targets (pure reads of the sim; no randomness, no side effects): the defender Alien Dribble stuns, the
// defender Dominance pins, the spots of Dominance / Layup / Hot Step / Alley / Poster, the teammate who throws the
// Alley, the Poster's victim, and whether a shooter stands inside The Reach. Shared by index.js (the checks) and ai.js
// (the hints), so the AI asks exactly what the ability will accept.
import { DRIBBLE, DOM, DLAYUP, HOTSTEP, ALLEY, POSTER, REACH } from './config.js';
import { spot, D2, rimOf, opponentInFront, unit } from './court.js';

const live = (E, q) => E.inPlay(q) && !q.down;
// the opponents Alien Dribble stuns: close, in front of his heading
export function dribbleVictims(p, E, ang) {
  const out = [];
  for (const q of E.opponentsOf(p)) {
    if (!live(E, q)) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > DRIBBLE.stunR || d < 0.2) continue;
    let a = Math.atan2(dy, dx) - ang; a = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(a) <= DRIBBLE.stunCone) out.push(q);
  }
  return out;
}
// Dominance: inside the arc, outside the paint's heart -> { D } | { why }
export function domSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D > DOM.maxD) return { why: DOM.toastFar };
  if (s.D < DOM.minD) return { why: DOM.toastClose };
  return { D: s.D };
}
// the defender Dominance pins: the nearest standing opponent between him and the rim
export function domVictim(p, E) {
  const h = E.attackHoop(p); if (!h) return null;
  const c = rimOf(h);
  return opponentInFront(p, E, Math.atan2(c.y - p.pos.y, c.x - p.pos.x), { range: DOM.grabR, cone: DOM.grabCone });
}
export function layupSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D > DLAYUP.maxD) return { why: DLAYUP.toastFar };
  if (s.D < DLAYUP.minD) return { why: DLAYUP.toastClose };
  return { D: s.D };
}
export function hotStepSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D > HOTSTEP.maxD) return { why: HOTSTEP.toastFar };
  return { D: s.D };
}
// Alley: with the ball (solo) or a teammate holding it close by -> { mate: q | null, D } | { why }
export function alleySpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D > ALLEY.maxD || s.D < ALLEY.minD) return { why: ALLEY.toastFar };
  if (p.ball) return { mate: null, D: s.D };
  const H = E.holderOf ? E.holderOf(p) : null;
  if (!H) return { why: ALLEY.toastBall };
  if (!E.sameTeam(H, p)) return { why: ALLEY.toastMate };
  if (D2(H.pos, p.pos) > ALLEY.mateR) return { why: ALLEY.toastNear };
  return { mate: H, D: s.D };
}
// Poster: with the ball, anywhere on the opponent's side -> { D } | { why }
export function posterSpot(p, E) {
  if (!p.ball) return { why: POSTER.toastBall };
  const s = spot(p, E);
  if (!s || !s.front) return { why: POSTER.toastSide };
  return { D: s.D };
}
// the defender he rises over: the standing opponent nearest his line to the rim (in front of him), within reach of
// the rim; none -> null (he dunks over nobody - the move still works in any roster)
export function posterVictim(p, E) {
  const h = E.attackHoop(p); if (!h) return null;
  const c = rimOf(h), F = unit(c.x - p.pos.x, c.y - p.pos.y), L = D2(p.pos, c);
  let best = null, bs = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!live(E, q)) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, along = dx * F.x + dy * F.y, off = Math.abs(dx * F.y - dy * F.x);
    if (D2(q.pos, c) > POSTER.victimR || along < -2 || along > L + 3) continue;
    const sc = off + 0.3 * D2(q.pos, c);
    if (sc < bs) { bs = sc; best = q; }
  }
  return best;
}
// a shooter inside The Reach of p
export const insideReach = (p, q) => D2(p.pos, q.pos) <= REACH.r;
