// The situation a shot is born into, read once when the athlete commits to it. Everything the
// selection and the technique need: where the rim is, how the body is moving relative to it, what
// the ball and the feet are doing, what move just happened. (Defense will add to `contest`.)
import { perceivedContest } from '../defense/coverage.js';
import { wrap } from '../mathx.js';
import { CAL } from './calibration.js';

export function nearestHoop(p, hoops) {
  let best = null, bd = Infinity;
  for (const h of hoops) { const d = Math.hypot(h.x - p.pos.x, h.y - p.pos.y); if (d < bd) { bd = d; best = h; } }
  return best;
}

// behind the arc (or in the corners) from a floor position, as drawn by court.js
export function isThree(x, y, h) {
  const dx = x - h.x, dy = y - h.y;
  return Math.hypot(dx, dy) >= CAL.three.r || Math.abs(dy) >= CAL.three.cornerY;
}

export function shotContext(p, hoops) {
  const h = nearestHoop(p, hoops);
  const dx = h.x - p.pos.x, dy = h.y - p.pos.y, D = Math.hypot(dx, dy) || 1e-3;
  const u = { x: dx / D, y: dy / D }, perp = { x: -u.y, y: u.x };
  const v = p.vel, sp = Math.hypot(v.x, v.y);
  const vA = v.x * u.x + v.y * u.y, vL = v.x * perp.x + v.y * perp.y;
  const toRim = Math.atan2(dy, dx);
  const hist = p.db?.hist || [], last = hist[hist.length - 1];
  const recent = last && p.time - last.t < 1.6 ? last : null;
  return {
    p, hoop: h, D, u, perp, vA, vL, sp, toRim,
    faceOff: wrap(p.bodyFacing - toRim),          // 0 = squared up, +-PI = back to the basket
    airborne: !p.grounded, z: p.z, vz: p.vz,
    hand: p.dr.hand, ballPhase: p.dr.phase,
    recent: recent?.name || null, recentAgo: recent ? p.time - recent.t : 9, recentSrc: recent?.src,
    three: isThree(p.pos.x, p.pos.y, h),
    stumble: p.bal.stumble, wobble: p.bal.wobble,
    run: p.d.runSpeed, tier: p.d.tier,
    // what the shooter sees: a defender close and in front (chooses the shot, never its error)
    contest: p.sc?.env?.world ? perceivedContest(p, p.sc.env.world.athletes, h) : 0,
  };
}
