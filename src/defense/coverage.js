// Shot coverage: how well a shot is contested, measured at the moment of release from what the
// defenders' bodies are actually doing. One number feeds the shot's existing `contest` error cause
// (shoot/accuracy.js), exactly once; blocks are NOT part of it (a hand that gets to the ball is a
// physical touch - contact/hands.js).
//
//   hand term   - how close a defender's hand can get to the ball's early flight (the first few feet,
//                 the only part anyone can reach): from where the hand is now, within its arm's reach
//                 of the shoulder, plus how far the body can move and rise in the time the ball takes
//                 to get there
//   body term   - a defender squarely in front, on the shooter-rim line, close
//   sight term  - a hand or head across the shooter's line of sight to the rim
//   early       - a hand that was ALREADY up when the shooting motion began counts in full; one that
//                 comes up late counts less (the research: the hand up before the shot matters most)
// The score is categorised (open, light, contested, heavy, smothered) and scaled by how much this
// shooter is bothered by a contest (sh.contestK: contested shooting + composure).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const G = 32.17;

export const CATS = [[0.06, 'open'], [0.15, 'light'], [0.4, 'contested'], [0.7, 'heavy'], [Infinity, 'smothered']];
export const catOf = (s) => CATS.find(([t]) => s < t)[1];

// the first part of the flight: from the release point toward the aim at the launch angle
function earlyPath(R, aim, elev) {
  const dx = aim.x - R.x, dy = aim.y - R.y, D = Math.hypot(dx, dy) || 1e-3, ux = dx / D, uy = dy / D;
  const dz = aim.z - R.z, c = Math.cos(elev), t = Math.tan(elev);
  const v2 = (G * D * D) / Math.max(0.5, 2 * c * c * (D * t - dz));
  const vh = Math.sqrt(v2) * c, vz = Math.sqrt(v2) * Math.sin(elev);
  const pts = [];
  for (let i = 1; i <= 8; i++) {
    const s = Math.min(D, i * 0.6), tt = s / vh;
    pts.push({ x: R.x + ux * s, y: R.y + uy * s, z: R.z + vz * tt - 0.5 * G * tt * tt, t: tt });
  }
  return pts;
}

export function coverage(shooter, athletes, { R, aim, elev, hoop }) {
  const path = earlyPath(R, aim, elev);
  const toR = { x: hoop.x - shooter.pos.x, y: hoop.y - shooter.pos.y }, Dr = Math.hypot(toR.x, toR.y) || 1;
  const u = { x: toR.x / Dr, y: toR.y / Dr };
  const eye = { x: shooter.pos.x, y: shooter.pos.y, z: (shooter.z || 0) + shooter.d.headZ };
  let best = { score: 0, by: null, hand: 0, body: 0, sight: 0, early: 0, dist: Infinity };
  for (const q of athletes) {
    if (q === shooter || !q.J?.hand || q.down) continue;
    const J = q.J, d = q.d;
    const rel = { x: q.pos.x - shooter.pos.x, y: q.pos.y - shooter.pos.y }, dist = Math.hypot(rel.x, rel.y);
    if (dist > 14) continue;
    const ahead = rel.x * u.x + rel.y * u.y, lat = Math.abs(rel.x * -u.y + rel.y * u.x);
    // hand: nearest the reachable envelope gets to the early path
    let hand = 0;
    for (const s of [-1, 1]) {
      const S = J.sh[s], H = J.hand[s];
      for (const P of path) {
        // what the body can still do before the ball gets there: move along, rise if already rising
        const mx = q.vel.x * P.t, my = q.vel.y * P.t, mz = q.grounded ? 0 : (q.vz || 0) * P.t - 0.5 * G * P.t * P.t;
        const Sx = S.x + mx, Sy = S.y + my, Sz = S.z + mz;
        const toB = Math.hypot(P.x - Sx, P.y - Sy, P.z - Sz);
        const gap = Math.max(0, toB - d.armLen * 1.02);                    // beyond the arm's reach
        // (and the hand has to get there: from where it is now, at arm speed)
        const travel = Math.hypot(P.x - (H.x + mx), P.y - (H.y + my), P.z - (H.z + mz));
        const late = Math.max(0, travel / 22 - P.t) * 6;
        hand = Math.max(hand, clamp(1 - (gap + late) / 3.5, 0, 1));   // (a hand within a few feet of the ball still bothers it)
      }
    }
    // body: squarely in front, close
    const body = ahead > 0 ? clamp(1 - dist / 6.5, 0, 1) * clamp(1 - lat / 2.5, 0, 1) : 0;
    // sight: a raised hand / head across the line from the shooter's eyes toward the rim
    let sight = 0;
    for (const P of [J.hand[1], J.hand[-1], J.head]) {
      const dx = P.x - eye.x, dy = P.y - eye.y, along = dx * u.x + dy * u.y;
      if (along <= 0.3) continue;
      const off = Math.abs(dx * -u.y + dy * u.x), up = P.z - eye.z;
      sight = Math.max(sight, clamp(1 - off / 1.4, 0, 1) * clamp(0.5 + up / 1.5, 0, 1) * clamp(1 - along / 10, 0, 1));
    }
    // was a hand already up?
    const early = clamp((Math.max(J.hand[1].z, J.hand[-1].z) - J.sh[1].z) / (d.armLen * 0.7), 0, 1);
    const score = (0.55 * hand + 0.3 * body + 0.15 * sight) * (0.65 + 0.35 * early);
    if (score > best.score) best = { score, by: q, hand, body, sight, early, dist };
  }
  const k = shooter.d.shot?.contestK ?? 1;
  return { ...best, raw: best.score, score: best.score * k, cat: catOf(best.score), byName: best.by?.isPlayer ? 'you' : best.by ? 'ai' : null };
}

// what the SHOOTER sees as the gather starts (for choosing the shot, never for its error): a defender
// close and in front means a fade, a step-back or a side-step looks better
export function perceivedContest(shooter, athletes, hoop) {
  let c = 0;
  for (const q of athletes) {
    if (q === shooter) continue;
    const dx = q.pos.x - shooter.pos.x, dy = q.pos.y - shooter.pos.y, d = Math.hypot(dx, dy);
    const ux = hoop.x - shooter.pos.x, uy = hoop.y - shooter.pos.y, ul = Math.hypot(ux, uy) || 1;
    const ahead = (dx * ux + dy * uy) / ul;
    if (ahead > 0) c = Math.max(c, clamp(1 - d / 7, 0, 1));
  }
  return c;
}
