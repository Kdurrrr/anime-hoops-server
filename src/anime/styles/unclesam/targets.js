// UNCLE SAM's targets (pure reads of the court: the abilities' checks and the AI share them; no randomness, no side
// effects). Kept apart from index.js so ai.js can import them without a cycle.
import { EAGLE, STAR, CANNON } from './config.js';
import { D2, spot } from './court.js';

// the opponent with the ball (null if a teammate has it or it is loose)
export function enemyHolder(p, E) { for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q; return null; }

// EAGLE DRIVE: with the ball, in the band round the arc on the half he attacks -> { D } | { why }
export function eagleSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D < EAGLE.minD || s.D > EAGLE.maxD) return { why: EAGLE.toast };
  return { D: s.D };
}
// STAR SHOT: on their half (or out to just past half court), not inside the arc's band -> { D } | { why }
export function starSpot(p, E) {
  const s = spot(p, E);
  if (!s) return { why: STAR.toastSide };
  if (s.D > STAR.maxD) return { why: STAR.toastSide };
  if (s.D < STAR.minD) return { why: STAR.toastClose };
  return { D: s.D };
}
// CANNON PASS: "aims at the nearest teammate" (community) - the nearest standing teammate in the game, any direction
export function nearestMate(p, E) {
  let best = null, bd = Infinity;
  for (const q of E.teammatesOf(p)) {
    if (!E.inPlay(q) || q.down || q.ball) continue;
    const d = D2(q.pos, p.pos);
    if (d > CANNON.range || d < 1) continue;
    if (d < bd - 1e-9 || (Math.abs(d - bd) < 1e-9 && best && q.name < best.name)) { bd = d; best = q; }
  }
  return best ? { q: best, d: bd } : null;
}
// the open teammate the AI would like to hit: the nearest one with no opponent within 6 ft of him
export function openMate(p, E) {
  const m = nearestMate(p, E);
  if (!m) return null;
  for (const o of E.opponentsOf(p)) if (E.inPlay(o) && !o.down && D2(o.pos, m.q.pos) < 6) return { ...m, open: false };
  return { ...m, open: true };
}
