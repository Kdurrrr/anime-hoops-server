// SKARP's targets (pure reads of the court: the abilities' checks and the AI share them; no randomness, no side
// effects). Kept apart from index.js so ai.js can import them without a cycle.
import { SLAP, RUMBLE, CLAP, PAPAYA } from './config.js';
import { BALL } from '../../play/contracts.js';
import { D2, unit, angDiff, rimOf, spot, THREE_R } from './court.js';

// the opposing ball handler (in play, standing) -> athlete | null
export function handlerOf(p, E) {
  for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q;
  return null;
}
// scoring already committed by p's opponents: their shot is in the air or has gone in (nothing to take, nothing undone)
export function committed(p, E, pl) {
  const st = pl?.ball?.state?.();
  if (!st) return false;
  if (st.state !== BALL.SHOT_FLIGHT && st.state !== BALL.SCORED) return false;
  const by = st.ctx?.by || st.prevOwner || null;
  return !!by && E.opponentsOf(p).includes(by);
}
// LIGHTNING SLAP: off ball; the opposing handler within the lunge -> { q, d } | { why }
export function slapTarget(p, E) {
  if (p.ball) return { why: SLAP.toastBall };
  const q = handlerOf(p, E);
  if (!q) return { why: SLAP.toastFar };
  const d = D2(q.pos, p.pos);
  if (d > SLAP.reach) return { why: SLAP.toastFar };
  return { q, d };
}
// THUNDER CLAP AND FLASH: off ball; the opposing handler anywhere within range; never once their shot is up
export function clapTarget(p, E, pl) {
  if (p.ball) return { why: CLAP.toastBall };
  const q = handlerOf(p, E);
  if (!q) return { why: committed(p, E, pl) ? CLAP.toastCommitted : CLAP.toastNone };
  const d = D2(q.pos, p.pos);
  if (d > CLAP.range) return { why: CLAP.toastFar };
  return { q, d };
}
// RUMBLE AND FLASH: the layup inside layupR, the assisted shot out to maxD -> { kind: 'layup' | 'shot', D } | { why }
export function rumbleKind(p, E) {
  const s = spot(p, E);
  if (!s) return { why: 'no hoop' };
  if (s.D <= RUMBLE.layupR) return { kind: 'layup', D: s.D };
  if (s.D > RUMBLE.maxD) return { why: RUMBLE.toast };
  return { kind: 'shot', D: s.D };
}
// PapayaVision's no-look area: the three-point area (a toe on the line counts) on the half he attacks, out to maxD
export function inPapayaArea(p, E) {
  const s = spot(p, E);
  if (!s || !s.front || s.D > PAPAYA.maxD) return false;
  return s.three || s.D >= THREE_R - PAPAYA.threeIn;
}
// the nearest standing opponent in front of p (toward the rim he attacks) within range and cone -> { q, d } | null
export function defenderAhead(p, E, { range, cone }) {
  const h = E.attackHoop(p);
  if (!h) return null;
  const c = rimOf(h), a = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d > range || d < 0.2) continue;
    if (Math.abs(angDiff(Math.atan2(dy, dx), a)) > cone) continue;
    if (d < bd) { bd = d; best = q; }
  }
  return best ? { q: best, d: bd } : null;
}
// the nearest opponent to a point (the route's cut goes away from him)
export function nearestOpp(p, E, at) {
  let best = null, bd = Infinity;
  for (const q of E.opponentsOf(p)) { if (!E.inPlay(q)) continue; const d = D2(q.pos, at); if (d < bd) { bd = d; best = q; } }
  return best ? { q: best, d: bd } : null;
}
export { unit };
