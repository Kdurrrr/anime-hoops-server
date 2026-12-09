// POPSTAR's targets (pure reads of the court: the abilities' checks and the AI share them; no randomness, no side
// effects). Kept apart from index.js so ai.js can import them without a cycle.
import { FLIP, STRINGS, SLAM, MELO } from './config.js';
import { D2, spot } from './court.js';

// FLIP DUNK: with the ball, in the band round the arc on the half he attacks -> { D } | { why }
export function flipSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D < FLIP.minD || s.D > FLIP.maxD) return { why: FLIP.toast };
  return { D: s.D };
}
// SOUL STRINGS: every standing opponent in the game within STRINGS.r, with the slow each gets (1 at his feet .. 0 at r)
export function stringsTargets(p, E) {
  const out = [];
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q)) continue;
    const d = D2(q.pos, p.pos);
    if (d > STRINGS.r) continue;
    out.push({ q, d, k: 1 - d / STRINGS.r });
  }
  return out.sort((a, b) => a.d - b.d || (a.q.name < b.q.name ? -1 : 1));
}
// GUITAR SLAM: on his own half (behind half court from the rim he attacks), with the ball or close to the free ball
export function slamSpot(p, E, pl = null) {
  const s = spot(p, E);
  if (!s || s.front) return { why: SLAM.toast };
  if (p.ball) return { D: s.D, ball: null };
  const b = (E.looseBalls?.() || []).find((x) => D2(x, p.pos) <= SLAM.near && (x.z ?? 0) < 8) || null;
  if (!b || (pl && pl.reserve?.ballR?.())) return { why: SLAM.toastBall };
  return { D: s.D, ball: b };
}
// MELODICAL's second ankle break: the nearest other standing opponent within MELO.chainR of the first one
export function chainVictim(p, first, E) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (q === first || !E.inPlay(q) || q.down) continue;
    const d = D2(q.pos, first.pos);
    if (d > MELO.chainR) continue;
    if (d < bd - 1e-9 || (Math.abs(d - bd) < 1e-9 && best && q.name < best.name)) { bd = d; best = q; }
  }
  return best;
}
