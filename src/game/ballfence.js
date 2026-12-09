// The run-off round a game: past the lines the ball is out (rules1v1.js calls it, as before) and it rolls
// on a little way - then it stops against the fence round the court, a few steps off the lines, the way the
// chain-link round a park court catches it. Without it a ball that got away rolled off across the park and
// the game stood still while somebody went looking for it.
// The box is the game's half (game/match.js half) grown by RUN feet on the outside lines and MID feet past
// the half-court line (a short way into the other half, where another game may be on). It only stops a ball
// that was inside and goes out through it below the top of the fence; one already outside it (thrown from
// out there, a shoot-around's) is left alone. The tests that isolate one mechanic (window.__testFreeze) run
// without it unless they ask for it (window.__fenceOn).
export const RUN = 10, MID = 4, TOP = 12;

export function fenceBox(m) {
  const H = m.half, midAtX1 = m.hoop.dir > 0;          // (the hoop's end is the outside; the far end is half court)
  return { x0: H.x0 - (midAtX1 ? RUN : MID), x1: H.x1 + (midAtX1 ? MID : RUN), y0: H.y0 - RUN, y1: H.y1 + RUN };
}

export function fenceBalls(balls, m) {
  if (!m || (window.__testFreeze && !window.__fenceOn)) return 0;
  const F = fenceBox(m);
  let n = 0;
  for (const b of balls) {
    if (b.heldBy || b.test || !m.ownsBall(b)) continue;
    const inX = b.x > F.x0 && b.x < F.x1, inY = b.y > F.y0 && b.y < F.y1;
    if (inX && inY) { b.fenceIn = true; continue; }
    if (!b.fenceIn || b.z > TOP) { b.fenceIn = false; continue; }
    // (it hits the fence: dead stop on that side - the mesh gives - a little sideways roll left, and it drops)
    if (!inX) { b.x = Math.max(F.x0 + 0.05, Math.min(F.x1 - 0.05, b.x)); b.vx = -b.vx * 0.12; b.vy *= 0.45; }
    if (!inY) { b.y = Math.max(F.y0 + 0.05, Math.min(F.y1 - 0.05, b.y)); b.vy = -b.vy * 0.12; b.vx *= 0.45; }
    b.vz = Math.min(b.vz, 0); b.spin = (b.spin || 0) * 0.3;
    b.fenceHit = (b.fenceHit || 0) + 1; n++;
  }
  return n;
}
