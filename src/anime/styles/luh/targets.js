// LUH's targets (pure reads of the court and the ball: the abilities' checks and the AI share them; no randomness,
// no side effects). Kept apart from index.js so ai.js can import them without a cycle.
import { RHYTHM, FADE, ATTRACT, BACK, TONKA, MOSH, BELL } from './config.js';
import { D2, spot, rimOf } from './court.js';
import { freeBall } from './play.js';

export function enemyHolder(p, E) { for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q; return null; }
export const rimD = (p, E) => { const h = E.attackHoop(p); if (!h) return Infinity; const c = rimOf(h); return Math.hypot(c.x - p.pos.x, c.y - p.pos.y); };
// on the half he attacks / the half he defends (= the half the other team attacks)
export const onAttackHalf = (p, E) => !!spot(p, E)?.front;
export const onDefendHalf = (p, E) => { const s = spot(p, E); return !!s && !s.front; };
const flat = (b, p) => Math.hypot(b.x - p.pos.x, b.y - p.pos.y);

// RHYTHM DRIBBLE: on the half he attacks
export const rhythmOk = (p, E) => (onAttackHalf(p, E) ? null : RHYTHM.toastSide);
// FADEAWAY: close enough to the rim
export const fadeOk = (p, E) => (rimD(p, E) <= FADE.maxD ? null : FADE.toastFar);
// SOUND ATTRACTION: a free ball (in the air or on the floor) within range, him on the half he defends -> { b } | { why }
export function attractTarget(p, E) {
  if (onAttackHalf(p, E)) return { why: ATTRACT.toastSide };
  const b = freeBall(E);
  if (!b) return { why: ATTRACT.toastHeld };
  if (flat(b, p) > ATTRACT.range) return { why: ATTRACT.toastFar };
  return { b };
}
// BACK 2 ME's recall: the ball still free and within range -> { b } | { why }
export function recallTarget(p, E) {
  const b = freeBall(E);
  if (!b) return { why: BACK.toastHeld };
  if (flat(b, p) > BACK.range) return { why: BACK.toastFar };
  return { b };
}
// TONKA CAR: a free ball within range -> { b } | { why }
export function tonkaTarget(p, E) {
  const b = freeBall(E);
  if (!b) return { why: TONKA.toastHeld };
  if (flat(b, p) > TONKA.range) return { why: TONKA.toastFar };
  return { b };
}
// MOSH PIT: not with the ball
export const moshOk = (p) => (p.ball ? MOSH.toastBall : null);
// the opponent holding the ball inside the dome (centre c, radius r) | null
export function moshHolder(p, E, c, r = MOSH.r) {
  const q = enemyHolder(p, E);
  return q && D2(q.pos, c) <= r ? q : null;
}
// BELL: with the ball, on the half he attacks, close enough to the rim
export function bellOk(p, E) {
  if (!p.ball) return BELL.toastBall;
  if (!onAttackHalf(p, E) || rimD(p, E) > BELL.maxD) return BELL.toastFar;
  return null;
}
