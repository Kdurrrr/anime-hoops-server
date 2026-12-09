// FETCH's reading of the ball (pure; no randomness, no side effects): which balls a Dive or a Catch may go for, where
// the ball will be (its path run forward on the engine's own air physics) and whether his hands can meet it there.
// Shared by the abilities (index.js) and the AI hints (ai.js).
import { BALL_R, ballAccel } from '../../../hoop.js';
import { DIVE, CATCH } from './config.js';

// ---------------------------------------------------------------- the balls, their paths, his reach
const ACC = { x: 0, y: 0, z: 0 };
export const reachTop = (p, hop) => (p.z || 0) + (p.d?.standReach ?? 8.1) + hop;
// a loose ball he may dive at: free, not in a pass's flight, not an unjudged shot (E.looseBalls leaves those out)
export function looseBalls(p, E, pl, range = DIVE.seek) {
  const F = pl?.ball?.flight?.();
  return (E.looseBalls?.() || []).filter((b) => !b.heldBy && (!F || F.ball !== b) && !(b.shot && !b.shot.judged) && Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= range);
}
// an opponent's ball in the air: a shot still in its flight, or a pass
export function enemyAir(p, E, pl, range = CATCH.range) {
  const F = pl?.ball?.flight?.(), out = [];
  for (const b of E.gameBalls?.() || []) {
    if (b.heldBy || Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > range) continue;
    const shot = !!(b.shot && !b.shot.judged), pass = F ? F.ball === b : b.why === 'pass' && !b.shot;
    if (!shot && !pass) continue;
    const by = (pass && F ? F.by : null) || b.shot?.by || b.by;
    if (!by || by === p || E.sameTeam(by, p)) continue;
    out.push({ b, kind: shot ? 'shot' : 'pass', by, F: pass ? F || null : null });
  }
  return out;
}
// where (and when) his hands can meet ball b: its path run forward on the engine's air physics (drag; a floor bounce;
// no rim), the first moment it is inside the hands' reach - capture + how far the dive gets by then - and under his
// reach height. null: it can't be met (too high, too far, too late).
export function meetPlan(p, b, { speed, capture, hop, plant, maxDur, horizon, ahead = 0 }) {
  const top = reachTop(p, hop), dt = 1 / 60;
  let x = b.x, y = b.y, z = b.z, vx = b.vx || 0, vy = b.vy || 0, vz = b.vz || 0;
  for (let t = 0; t <= horizon + 1e-9; t += dt) {
    const d = Math.hypot(x - p.pos.x, y - p.pos.y), go = Math.min(maxDur, Math.max(0, t - plant));
    if (t - plant > maxDur + 1e-9) return null;                  // (the dive can't wait in the air for it)
    if (d <= capture + ahead + speed * go && z <= top && z >= -BALL_R) return { t, x, y, z, d };
    ballAccel(vx, vy, vz, 0, 0, 0, ACC);
    vx += ACC.x * dt; vy += ACC.y * dt; vz += ACC.z * dt;
    x += vx * dt; y += vy * dt; z += vz * dt;
    if (z < BALL_R) { z = BALL_R; if (vz < -2.5) vz = -vz * 0.6; else vz = 0; vx *= 0.94; vy *= 0.94; }
  }
  return null;
}
