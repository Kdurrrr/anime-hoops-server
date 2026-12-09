// PLAYMAKER targets: who a Nutmeg goes under, who an Alley Oop goes to. Pure (shared by the moves and the AI).
import { where as courtWhere } from '../../../team/court.js';
import { NUTMEG, OOP } from './config.js';
import { D2, toRim, opponentInFront } from './court.js';

// the defender a Nutmeg goes under: the nearest standing opponent in front (toward the rim, else the facing)
export function nutmegTarget(p, E) {
  const f = toRim(p, E), a = p.bodyFacing ?? p.facing ?? 0, face = { x: Math.cos(a), y: Math.sin(a) };
  return opponentInFront(p, E, f, { range: NUTMEG.range, cone: NUTMEG.cone }) || opponentInFront(p, E, face, { range: NUTMEG.range, cone: NUTMEG.cone });
}
// a team-mate in the 2-point area of p's attacking end (inside the arc, in front of the basket), nearest the rim first
export function oopMate(p, E) {
  const h = E.attackHoop(p);
  if (!h) return null;
  let best = null, bd = Infinity;
  for (const q of E.teammatesOf(p)) {
    if (q === p || !E.inPlay(q) || q.down || q.ball || q.grounded === false) continue;
    const w = courtWhere(h, q.pos.x, q.pos.y);
    if (w.three || !w.front || w.D > OOP.maxD) continue;
    if (D2(q.pos, p.pos) > OOP.range) continue;
    if (w.D < bd) { bd = w.D; best = q; }
  }
  return best;
}
