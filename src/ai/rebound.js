// Reading a miss: where the ball will come off the iron, and when and how high it can be grabbed.
// It is the game's own ball physics (hoop.js stepBall) run DRY on copies of the ball as this athlete
// saw it (late, from perception) - a ghost hoop that doesn't ring, sway or move the net, so nothing in
// the real world changes. A handful of copies carry the small errors of a read (rim bounces turn tiny
// differences into big ones, so the spread of the samples is the honest uncertainty of a rebound), and
// a rebounder's own read error (reb.read) is a bias on top, held for the whole shot.
//
// Before the ball reaches the rim the read is a guess (the bounce isn't known yet); every time it hits
// the iron or the glass the read is redone from what is seen then, so good readers converge early and
// bad ones chase.
import { stepBall, RIM_R, BALL_R } from '../hoop.js';
import { RIM_Z } from '../config.js';

const H = 1 / 120, HORIZON = 2.4;

function ghostHoop(h) {
  const c = h.rimCenter();
  return { rimCenter: () => c, rimZAt: (x) => h.rimZAt(x), rimHit() {}, netCollide: () => false, y: h.y, x: h.x, boardX: h.boardX, dir: h.dir, swayV: 0 };
}
const NOCB = {};

// seen: a perceived ball ({x,y,z,vx,vy,vz,wx,wy,wz,rimHits,boarded}); hoop: the match hoop
// opts: { grabZ (how high this athlete can take it), n (samples), sv (velocity read noise, ft/s), rng,
//         can(x, y, z, t): can I be there to take it then? (the first such point is the grab) }
// -> { grab: {x, y, z, t} | null (mean of the samples that miss), floor: {x, y, t} | null, makeP, spread, n }
//    (t: seconds after the moment the ball was seen)
export function readMiss(seen, hoop, { grabZ = 10.5, n = 6, sv = 0.2, rng = Math.random, can = null } = {}) {
  const gh = [ghostHoop(hoop)], c = gh[0].rimCenter();
  const g = () => (rng() + rng() + rng() - 1.5) * 1.15;
  const grabs = [], floors = [];
  let made = 0;
  for (let i = 0; i < n; i++) {
    const e = i === 0 ? 0 : sv;                  // (the first copy is the read as seen)
    const b = { x: seen.x, y: seen.y, z: seen.z, vx: seen.vx + g() * e, vy: seen.vy + g() * e, vz: seen.vz + g() * e, wx: seen.wx || 0, wy: seen.wy || 0, wz: seen.wz || 0, spin: 0, rimHits: seen.rimHits || 0, boarded: seen.boarded, keep: true, life: 9, t: 0, scored: false, upThrough: null };
    let grab = null, floor = null, top = b.z, rose = b.vz > 0;
    for (let t = 0; t < HORIZON; t += H) {
      const pz = b.z;
      stepBall(b, H, gh, NOCB);
      if (b.scored) { made++; grab = 'made'; break; }
      top = Math.max(top, b.z);
      const hd = Math.hypot(b.x - c.x, b.y - c.y);
      // it can be taken once it has come off the iron (or the glass, clear of the rim), or - an airball,
      // a ball that never got there - once it is coming down
      const off = b.rimHits > 0 || (b.boarded && hd > RIM_R + 1.5) || (!rose || top - b.z > 1.5) && b.z < RIM_Z - 1.5;
      if (!grab && off && (b.vz < 0 || b.z < RIM_Z - 2) && b.z <= grabZ && (hd > RIM_R + BALL_R + 0.3 || b.z < RIM_Z - 0.8) && (!can || can(b.x, b.y, b.z, t + H))) grab = { x: b.x, y: b.y, z: b.z, t: t + H };
      if (!floor && b.z <= BALL_R + 0.03) { floor = { x: b.x, y: b.y, t: t + H }; if (!grab) grab = { x: b.x, y: b.y, z: BALL_R, t: t + H }; break; }
    }
    if (grab && grab !== 'made') grabs.push(grab);
    if (floor) floors.push(floor);
  }
  const mean = (L, keys) => { if (!L.length) return null; const o = {}; for (const k of keys) o[k] = L.reduce((a, q) => a + q[k], 0) / L.length; return o; };
  const grab = mean(grabs, ['x', 'y', 'z', 't']), floor = mean(floors, ['x', 'y', 't']);
  const spread = grab ? Math.sqrt(grabs.reduce((a, q) => a + (q.x - grab.x) ** 2 + (q.y - grab.y) ** 2, 0) / grabs.length) : 0;
  return { grab, floor, makeP: made / n, spread, n };
}

// How long after leaving the floor the hands are at height h above the standing reach (rising), for a
// takeoff speed v (ft/s); past the top of the jump, the time to the top
export function riseTime(h, v, g = 32) {
  if (h <= 0) return 0;
  const disc = v * v - 2 * g * h;
  return disc > 0 ? (v - Math.sqrt(disc)) / g : v / g;
}
