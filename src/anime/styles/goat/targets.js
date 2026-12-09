// GOAT's targets (pure reads of the sim; no randomness, no side effects): the defender in front of the Goat Dribble,
// the spots of Sky Lob Layup, Sleep Shot, Full Court Green and Moon Shot, and a protected-target test for Goat Charge.
// Shared by index.js (the checks) and ai.js (the hints), so the AI asks exactly what the ability will accept.
import { PROT } from '../../play/contracts.js';
import { DRIBBLE, SKY, SLEEP, GREEN, MOON } from './config.js';
import { spot, angDiff } from './court.js';
import { playOf } from './play.js';

// the nearest standing opponent ahead of p along `ang` (the Goat Dribble's long burst)
export function defenderAhead(p, E, ang, { range = DRIBBLE.ahead, cone = DRIBBLE.cone } = {}) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.3 || d >= bd) continue;
    if (Math.abs(angDiff(Math.atan2(dy, dx), ang)) > cone) continue;
    best = q; bd = d;
  }
  return best ? { q: best, d: bd } : null;
}
// Sky Lob Layup: in the paint (or close) of the basket p attacks -> null | the toast
export function skySpot(p, E) {
  const s = spot(p, E);
  return s && s.front && (s.paint || s.D <= SKY.maxD) ? null : SKY.toast;
}
// Sleep Shot: outside the paint, in the attacking half -> { variant: 'quick' | 'long', D } | { why }
export function sleepSpot(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D > SLEEP.maxD) return { why: SLEEP.toastHalf };
  if (s.paint) return { why: SLEEP.toastPaint };
  return { variant: s.D <= SLEEP.quickMaxD ? 'quick' : 'long', D: s.D };
}
// Full Court Green: from his own half (observed: "Wrong side of court!" in the attacking half; scored from deep in his
// own half)
export function greenSpot(p, E) {
  const s = spot(p, E);
  if (!s) return { why: 'no hoop' };
  if (s.front) return { why: GREEN.toastSide };
  return { D: s.D };
}
// Moon Shot: a three, out to half court
export function moonSpot(p, E) {
  if (!p.ball) return { why: MOON.toastBall };
  const s = spot(p, E);
  if (!s || !s.front || s.D > MOON.maxD) return { why: MOON.toastFar };
  if (s.D < MOON.minD || !s.three) return { why: MOON.toastClose };
  return { D: s.D };
}
// a target Goat Charge can't knock down (the AI leaves it alone): knockback immunity, a protected ball, a cinematic
export function chargeProof(q, layer) {
  const pl = playOf(layer);
  if (!pl) return true;
  if (pl.protect?.immune?.(q, 'knockback')) return true;
  const g = pl.guard?.check?.(q, 'goat.charge', {});
  if (g && g.out !== 'open') return true;
  return !!(pl.protect?.has?.(q, PROT.CINE));
}
