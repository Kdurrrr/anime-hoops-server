// LAZY WORKER's targets (pure reads of the court: the abilities' checks and the AI share them; no randomness, no side
// effects). Kept apart from index.js so ai.js can import them without a cycle.
import { TRAP, CATCH, NEXT } from './config.js';
import { D2, spot } from './court.js';

const AIR_Z = 1.2;                   // (a ball higher than this off the floor is "in the air"; a rolling ball is not)
const MATCHES = (pl) => !!pl?.ball?.flight;

// the free ball in the air: a pass in flight (with its flight record) or a loose ball off the floor - never a live shot,
// never a held ball -> { kind: 'pass' | 'loose', ball, F, from } | null
export function airBall(p, E, pl) {
  if (!MATCHES(pl)) return null;
  const F = pl.ball.flight();
  if (F && !F.done && F.ball && !F.ball.heldBy) return { kind: 'pass', ball: F.ball, F, from: F.from || F.by || null };
  for (const b of E.looseBalls()) if ((b.z ?? 0) > AIR_Z) return { kind: 'loose', ball: b, F: null, from: null };
  return null;
}
// where the ball will be after t seconds (gravity only; a pass is steered, so this is a close guess for the lunge)
export function ballAfter(b, t) { return { x: b.x + (b.vx || 0) * t, y: b.y + (b.vy || 0) * t, z: Math.max(0, (b.z ?? 0) + (b.vz || 0) * t - 16 * t * t) }; }

// TRAP: off ball; a free ball in the air close to him, not too high; a loose ball near the rim he attacks, or an
// opponent's pass in the band round the arc on their side -> { ok } | { why }
export function trapSpot(p, E, pl) {
  if (p.ball) return { why: TRAP.toastBall };
  const A = airBall(p, E, pl);
  if (!A) return { why: TRAP.toastAir };
  if (A.kind === 'pass' && A.from && !E.opponentsOf(p).includes(A.from)) return { why: TRAP.toastAir };
  const b = A.ball, h = E.attackHoop(p);
  if (!h) return { why: TRAP.toastFar };
  const s = spot(p, E, b);
  if (A.kind === 'loose' && s.D > TRAP.hoopR) return { why: TRAP.toastFar };
  if (A.kind === 'pass' && (!s.front || s.D < TRAP.passMin || s.D > TRAP.passMax)) return { why: TRAP.toastFar };
  if (D2(b, p.pos) > TRAP.reach) return { why: TRAP.toastFar };
  if ((b.z ?? 0) > TRAP.maxZ) return { why: TRAP.toastHigh };
  return { ...A, D: s.D };
}
// CATCH ME: with the ball, at the arc on the half he attacks -> { D } | { why }
export function catchSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D < CATCH.minD || s.D > CATCH.maxD) return { why: CATCH.toast };
  return { D: s.D };
}
// I'LL BE IN THE NEXT GAME: off ball, at the arc on the half he attacks, a free ball in the air within reach
export function nextSpot(p, E, pl) {
  if (p.ball) return { why: NEXT.toastBall };
  const s = spot(p, E);
  if (!s || !s.front || s.D < NEXT.minD || s.D > NEXT.maxD) return { why: NEXT.toastSpot };
  const A = airBall(p, E, pl);
  if (!A || D2(A.ball, p.pos) > NEXT.reach) return { why: NEXT.toastAir };
  return { ...A, D: s.D };
}
