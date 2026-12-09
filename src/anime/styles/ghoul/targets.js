// GHOUL's targets (pure reads of the court and the ball: the abilities' checks and the AI share them; no randomness,
// no side effects). Kept apart from index.js so ai.js can import them without a cycle.
import { RAMPAGE, PRESSURE, GRASP, CENTIPEDE, LEAP } from './config.js';
import { D2, spot, rimOf, opponentInFront } from './court.js';

export function enemyHolder(p, E) { for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q; return null; }
export const rimD = (p, E) => { const h = E.attackHoop(p); if (!h) return Infinity; const c = rimOf(h); return Math.hypot(c.x - p.pos.x, c.y - p.pos.y); };
const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
// on the half he attacks (Tendril Rampage)
export const onAttackHalf = (p, E) => !!spot(p, E)?.front;
// on the half he defends (= the half the other team attacks): the off-ball moves
export const onDefendHalf = (p, E) => { const s = spot(p, E); return !!s && !s.front; };

// TENDRIL RAMPAGE -> { q } | { why }
export function rampageTarget(p, E) {
  if (!onAttackHalf(p, E)) return { why: RAMPAGE.toastSide };
  const f = opponentInFront(p, E, rimAng(p, E), { range: RAMPAGE.range, cone: RAMPAGE.cone });
  return f ? { q: f.q } : { why: RAMPAGE.toastFront };
}
// a close carrier -> { q, d } | { why }
function carrierWithin(p, E, r, why) {
  const q = enemyHolder(p, E);
  if (!q) return { why };
  const d = D2(q.pos, p.pos);
  return d <= r ? { q, d } : { why };
}
export const pressureTarget = (p, E) => carrierWithin(p, E, PRESSURE.range, PRESSURE.toast);
export const graspTarget = (p, E) => carrierWithin(p, E, GRASP.range, GRASP.toast);
export function centipedeTarget(p, E) {
  if (p.ball) return { why: CENTIPEDE.toastBall };
  if (!onDefendHalf(p, E)) return { why: CENTIPEDE.toastSide };
  return carrierWithin(p, E, CENTIPEDE.range, CENTIPEDE.toastClose);
}
// KAGUNE LEAP off the ball: on the half he defends (the toast otherwise)
export const leapOffOk = (p, E) => (onDefendHalf(p, E) ? null : LEAP.toastSide);
