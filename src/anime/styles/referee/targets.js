// REFEREE's targets (pure reads of the court: the abilities' checks and the AI share them; no randomness, no side
// effects). Kept apart from index.js so ai.js can import them without a cycle.
import { BOOK, FOUL, BENCH, LADIES, STEP3 } from './config.js';
import { D2, spot, rimOf, unit } from './court.js';

// the rim line: the angle from p to the rim he attacks
export const rimAng = (p, E) => { const h = E.attackHoop(p); if (!h) return p.facing || 0; const c = rimOf(h); return Math.atan2(c.y - p.pos.y, c.x - p.pos.x); };
// the opponent with the ball (null if a teammate has it or it is loose)
export function enemyHolder(p, E) { for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q; return null; }

// BOOK DUNK: with the ball, in the band round the arc on the half he attacks -> { D } | { why }
export function bookSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D < BOOK.minD || s.D > BOOK.maxD) return { why: BOOK.toast };
  return { D: s.D };
}

// FOUL: is q (an opponent) inside the sphere round p? (the ball holder must be in it: community)
export const insideFoul = (p, q) => !!q && D2(p.pos, q.pos) <= FOUL.r;
// a credible scoring threat for the AI: the enemy handler inside the sphere, on the half p defends, close enough to shoot
export function foulThreat(p, E) {
  const q = enemyHolder(p, E);
  if (!q || q.down || !insideFoul(p, q)) return null;
  const s = spot(q, E);
  if (!s || !s.front || s.D > 30) return null;
  return q;
}

// BENCH: the opponents close round him (any side) - those it stuns
export function benchVictims(p, E) {
  const out = [];
  for (const q of E.opponentsOf(p)) if (E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= BENCH.stunR) out.push(q);
  return out;
}

// YOU LADIES ALRIGHT?: his half, not past the range -> { D } | { why }
export function ladiesSpot(p, E) {
  const s = spot(p, E);
  if (!s) return { why: LADIES.toastFar };
  if (!s.front && s.D > LADIES.maxD) return { why: LADIES.toastFar };
  if (s.D > LADIES.maxD) return { why: LADIES.toastFar };
  if (s.D < LADIES.minD) return { why: STEP3.toastClose };
  return { D: s.D };
}
// the defenders he goes past: the (at most two) nearest standing opponents within range and in front of him (between
// him and the rim, a little to the sides), nearest first along the rim line
export function ladiesDefenders(p, E) {
  const h = E.attackHoop(p); if (!h) return [];
  const c = rimOf(h), F = unit(c.x - p.pos.x, c.y - p.pos.y), Dr = D2(c, p.pos);
  const list = [];
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, a = dx * F.x + dy * F.y, b = Math.abs(dx * -F.y + dy * F.x);
    if (a < -1 || a > Dr + 2 || Math.hypot(dx, dy) > LADIES.range || b > 12) continue;
    list.push({ q, a });
  }
  list.sort((u, v) => u.a - v.a || (u.q.name < v.q.name ? -1 : 1));
  return list.slice(0, 2).map((x) => x.q);
}

// 3-STEP SHOT: on their half, not too close -> { D } | { why }
export function step3Spot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front) return { why: STEP3.toastSide };
  if (s.D < STEP3.minD) return { why: STEP3.toastClose };
  return { D: s.D };
}
