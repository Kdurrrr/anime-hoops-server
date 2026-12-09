// How much room the athlete has around them, for choosing (and refusing) dribble moves.
// Walls, benches, fences, the edge of the world and people all count.
import { resolveCircle } from '../collide.js';
import { WORLD, SHORE_Y } from '../config.js';

let people = [], athletes = [];
export function setSpacePeople(list) { people = list; }
// the other athletes on the court (an opponent takes up room like anyone else)
export function setSpaceAthletes(list) { athletes = list; }
// how much an opponent is right on top of p (0 = nobody within reach .. 1 = in their jersey), same scene only
export function pressureOn(p, reach = 4.5) {
  let best = 99;
  for (const a of athletes) { if (a === p || a.world !== p.world || (a.scene ?? null) !== (p.scene ?? null)) continue; const d = Math.hypot(a.pos.x - p.pos.x, a.pos.y - p.pos.y); if (d < best) best = d; }
  return Math.max(0, Math.min(1, (reach - best) / 3));
}

// free distance (ft) from the athlete along a world angle, up to `max`
export function clearance(p, ang, max = 2.5, r = 0.4) {
  const ux = Math.cos(ang), uy = Math.sin(ang);
  for (let d = 0.6; d <= max + 1e-6; d += 0.35) {
    const x = p.pos.x + ux * d, y = p.pos.y + uy * d;
    if (x < 1.2 || x > WORLD.w - 1.2 || y < 23 || y > SHORE_Y + 3.2) return d - 0.35;
    if (resolveCircle(x, y, r).hit) return d - 0.35;
    for (const n of people) {
      const q = n.rig?.pos || n.pos;
      if (!q || n.rig === p) continue;
      if (Math.hypot(q.x - x, q.y - y) < 0.9 + r) return d - 0.35;
    }
    for (const a of athletes) if (a !== p && Math.hypot(a.pos.x - x, a.pos.y - y) < 0.9 + r) return d - 0.35;
  }
  return max;
}

// 8 probes in the body frame: f, fo, o, bo, b, bb, ball-side, fb  (o = off-hand side)
export function probe(p, face, s) {
  const o = -s;   // off-hand side as a "right" sign
  const at = (fwdK, sideK) => face + Math.atan2(sideK * o, fwdK);
  return {
    f: clearance(p, at(1, 0)),
    fo: clearance(p, at(1, 1)),
    o: clearance(p, at(0, 1)),
    bo: clearance(p, at(-1, 1)),
    b: clearance(p, at(-1, 0)),
    bb: clearance(p, at(-1, -1)),
    bs: clearance(p, at(0, -1)),
    fb: clearance(p, at(1, -1)),
  };
}
