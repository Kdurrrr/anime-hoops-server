// KING OF NYC's targets (pure reads of the court: the abilities' checks and the AI share them; no randomness, no side
// effects). Kept apart from index.js so ai.js can import them without a cycle.
import { REDLINE, COUNTER, CLASH, DRIVE, CLUTCH } from './config.js';
import { D2, spot, opponentInFront, rimOf } from './court.js';

// the rim line: the angle from p to the rim he attacks
export const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
// p stands in the band [min, max] ft from the rim on the side he attacks (no corner rule: the arc's distance)
export function atArc(p, E, min, max) { const s = spot(p, E); return !!s && s.front && s.D >= min && s.D <= max; }
// the opponent with the ball (null if a teammate has it or it is loose)
export function enemyHolder(p, E) { for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q; return null; }

// Redline: near the arc with the ball
export const redlineSpot = (p, E) => atArc(p, E, REDLINE.minD, REDLINE.maxD);
// Counter Step: the opponent in front (toward the rim), within reach
export function counterTarget(p, E) { const r = opponentInFront(p, E, rimAng(p, E), { range: COUNTER.range, cone: COUNTER.cone }); return r ? r.q : null; }
// Clash: the enemy handler within the dash -> { q } | { why }
export function clashTarget(p, E) {
  const q = enemyHolder(p, E);
  if (!q) return { why: CLASH.toastNone };
  if (q.down) return { why: CLASH.toastNone };
  if (D2(q.pos, p.pos) > CLASH.range) return { why: CLASH.toastFar };
  return { q };
}
// Liberty Drive: near the arc with the ball
export const driveSpot = (p, E) => atArc(p, E, DRIVE.minD, DRIVE.maxD);
// Liberty Floater (and Liberty's converted shot): on the half he attacks
export function oppHalf(p, E) { const s = spot(p, E); return !!s && s.front; }
// Clutch: at the arc, the ball, a defender in front -> { q } | { why }
export function clutchTarget(p, E) {
  if (!atArc(p, E, CLUTCH.minD, CLUTCH.maxD)) return { why: CLUTCH.toastSpot };
  const r = opponentInFront(p, E, rimAng(p, E), { range: CLUTCH.range, cone: CLUTCH.cone });
  return r ? { q: r.q } : { why: CLUTCH.toastNone };
}
