// NINJA's targets (pure reads of the court and the ball: the abilities' checks and the AI share them; no randomness,
// no side effects). Kept apart from index.js so ai.js can import them without a cycle.
import { SHADOW, CUTSCENE, RELAY, BLITZ } from './config.js';
import { D2, spot, rimOf } from './court.js';
import { where as courtWhere } from '../../../team/court.js';

export function enemyHolder(p, E) { for (const q of E.opponentsOf(p)) if (q.ball && E.inPlay(q)) return q; return null; }
export const rimD = (p, E) => { const h = E.attackHoop(p); if (!h) return Infinity; const c = rimOf(h); return Math.hypot(c.x - p.pos.x, c.y - p.pos.y); };
// Ninja Step / Shadow Launch: near the rim he attacks
export const nearRim = (p, E, d = BLITZ.stepD) => rimD(p, E) <= d;
export const launchOk = (p, E) => rimD(p, E) <= RELAY.fadeD;

// SHADOW BLOCK: an opponent's shot in the air on the half Ninja defends, within reach -> { b, by, d } | { why }
// (the toasts in the footage's order: no free ball / wrong side / too far / too high)
export function shadowTarget(p, E) {
  let best = null, why = SHADOW.toastHeld;
  for (const b of E.gameBalls()) {
    if (b.heldBy || !b.shot || b.shot.judged) continue;
    const by = b.shot.by || b.by;
    if (!by || by === p || E.sameTeam(by, p)) continue;
    const h = E.attackHoop(by);
    if (!h || !courtWhere(h, b.x, b.y).front) { why = SHADOW.toastSide; continue; }
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d > SHADOW.range) { why = SHADOW.toastFar; continue; }
    if ((b.z || 0) > SHADOW.maxZ) { why = SHADOW.toastHigh; continue; }
    if (!best || d < best.d) best = { b, by, d };
  }
  return best || { why };
}

// STEAL CUTSCENE: the enemy carrier close to the hoop Ninja defends -> { q } | { why }
export function cutsceneTarget(p, E) {
  const q = enemyHolder(p, E);
  if (!q) return { why: CUTSCENE.toast };
  const h = E.attackHoop(q);
  if (!h) return { why: CUTSCENE.toast };
  const c = rimOf(h);
  if (Math.hypot(q.pos.x - c.x, q.pos.y - c.y) > CUTSCENE.hoopD) return { why: CUTSCENE.toast };
  if (D2(q.pos, p.pos) > CUTSCENE.range) return { why: CUTSCENE.toast };
  return { q };
}
export const onFront = (p, E) => !!spot(p, E)?.front;
