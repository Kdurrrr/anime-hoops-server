// Picking up a free ball, for every athlete. An athlete reaches for a ball in range (bending for a low
// one) and only takes it when a hand actually gets to it. Nobody can catch a shot still on its way up
// to the rim (it has to come down, or be blocked). When two athletes get a hand to the same ball in
// the same frame, the nearer hand wins it (scrambles and tie-ups are refined in a later stage).
import { Ball } from '../rig.js';
import { BALL_R, RIM_R } from '../hoop.js';
import { RIM_Z } from '../config.js';

// a missed shot that has come off the iron (or well off the glass) and is out of the cylinder: anyone's
// to take, up in the air too (above the ring and inside the cylinder it would be basket interference)
function offIron(b) {
  const h = b.shot.hoop; if (!h) return false;
  const c = h.rimCenter(), hd = Math.hypot(b.x - c.x, b.y - c.y);
  if (!(b.rimHits > 0 || (b.boarded && hd > RIM_R + 1.5))) return false;
  if (b.vz > 3) return false;                                    // still popping up off the rim
  return hd > RIM_R + BALL_R + 0.3 || b.z < RIM_Z - 0.8;      // (clear of the iron: not still rolling on it)
}

// (anime game only, off by default: a rule a ball's catch is asked first - false: nobody, this player can't take
// it; true: this player may take it past the age, live-shot and pass gates (still with his hands); undefined: the
// usual gates. The street game never sets it - tools/anime-check.mjs)
let catchRule = null;
export const setCatchRule = (f) => { catchRule = f || null; };

export function catchBalls(world, onCatch) {
  const claims = [];
  for (const p of world.athletes) {
    p.reachFor = null;
    if (p.ball || p.down || p.noCatch) continue;
    const m = world.matchOf ? world.matchOf(p) : world.match;
    if (m && (!m.isIn || m.isIn(p)) && !m.canCatch(p)) continue;
    let best = null, bd = 3.4;
    // (as high as the hands can get right now: a rebounder up in the air takes it up there)
    const top = (p.z || 0) + (p.d.shoulderZ ?? 4.9) + (p.d.armLen ?? 2.4) + (p.d.shrug ?? 0.35) + BALL_R;
    for (const b of world.balls) {
      const rule = catchRule && !b.heldBy && !b.test && (b.scene ?? null) === (p.scene ?? null) ? catchRule(p, b) : undefined;
      if (rule === false) continue;
      if (rule !== true) {
        if (b.heldBy || (b.age ?? 1) < (b.why === 'pass' && b.passTo === p ? 0.12 : 0.45) || b.test) continue;   // (nba calibration: a pass's own receiver takes it as it arrives - a short one gets there in 0.3-0.45 s, and his defender running alongside took it while it could be caught by no one else: 11% of passes stolen)
        if ((b.scene ?? null) !== (p.scene ?? null)) continue;           // (somebody else's ball: the game's ball isn't theirs, theirs isn't the game's)
        if (b.shot && !b.shot.judged && b.z > 3 && !offIron(b)) continue;   // a live shot up in the air: not yet
        if (b.by === p && (b.age ?? 1) < 0.6 && b.why === 'stripped') continue;
        // (a pass is for its receiver - nba-05: in a team game only his own team leaves it to him; a defender can step in
        // front and take it, an interception. One-on-one and check-ups are unchanged)
        // (an opponent catches it only if it's slow against his hands - a lob, a short soft one, one he runs along with;
        // a pass he steps into the path of is at best deflected: contact/hands.js)
        const theirs = m?.team && b.by?.rec && p.rec && b.by.rec.team !== p.rec.team;
        if (b.why === 'pass' && ((b.passTo && b.passTo !== p && (b.age ?? 1) < 1.6 && !theirs) || (b.by === p && (b.age ?? 1) < 0.9))) continue;
        if (theirs && b.why === 'pass' && (b.age ?? 1) < 1.6 && Math.hypot(b.vx - p.vel.x, b.vy - p.vel.y) > 12 + 6 * (p.d.def?.steal ?? 0.5)) continue;
        // (and only from in front of its receiver: along the ball's path he has to be nearer than the man it's for - a
        // defender at his man's side or behind him, running with him, doesn't get to it first)
        if (theirs && b.why === 'pass' && b.passTo && (b.age ?? 1) < 1.6) {
          const v2 = b.vx * b.vx + b.vy * b.vy || 1, along = (q) => ((q.pos.x - b.x) * b.vx + (q.pos.y - b.y) * b.vy) / v2;
          if (along(p) > along(b.passTo) - 0.04) continue;
        }
      }
      const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
      if (d < bd && b.z < Math.max(7.5, top)) { best = b; bd = d; }
    }
    if (!best) continue;
    p.reachFor = best;
    // picked up once it's at the hands or the chest (or rolling slowly at the feet)
    const J = p.J, hs = [J.hand?.[1], J.hand?.[-1]].filter(Boolean);
    let reach = Infinity;
    for (const h of hs) reach = Math.min(reach, Math.hypot(h.x - best.x, h.y - best.y, h.z - best.z));
    const chest = J.chest ? Math.hypot(J.chest.x - best.x, J.chest.y - best.y, J.chest.z - best.z) : Infinity;
    const touch = reach < BALL_R + 0.6 || chest < 1.3 || (bd < 1.7 && best.z < 4.5 && Math.hypot(best.vx, best.vy) < 14);
    if (touch) claims.push({ p, b: best, d: Math.min(reach, chest, bd) });
  }
  const taken = new Set();
  claims.sort((a, b) => a.d - b.d);
  // two hands on the same ball at the same moment: whoever secures it better takes it - if neither
  // clearly does, it's a tie-up (a held ball: the rules decide who gets it)
  // (fetching a dead ball: first hand takes it - in that game)
  const friendly = (p) => { const m = world.matchOf ? world.matchOf(p) : world.match; return m?.phase === 'dead' || m?.phase === 'check'; };
  for (let i = 0; i + 1 < claims.length; i++) {
    if (friendly(claims[i].p)) continue;
    const a = claims[i], b = claims.find((c, j) => j > i && c.b === a.b && c.p !== a.p);
    if (!b || b.d - a.d > 0.35) continue;
    const sec = (c) => (c.p.d.reb?.secure ?? 0.6) * 0.6 + (c.p.d.ct?.grip ?? 0.6) * 0.4 + (0.35 - Math.min(0.35, c.d)) * 0.8 + (c.p.grounded ? 0.1 : 0);
    const sa = sec(a), sb = sec(b);
    if (Math.abs(sa - sb) < 0.06) {
      taken.add(a.b);
      world.events?.push({ k: 'tieUp', a: a.p, b: b.p, ball: a.b, t: world.time });
      continue;
    }
    if (sb > sa) { claims[i] = b; claims[claims.indexOf(b)] = a; }
  }
  for (const c of claims) {
    if (taken.has(c.b) || c.p.ball) continue;
    taken.add(c.b);
    // a miss taken off the iron in the air: that shot is over (judged a miss before the catch)
    if (c.b.shot && !c.b.shot.judged) world.judge?.(c.b, false);
    const i = world.balls.indexOf(c.b);
    if (i >= 0) world.balls.splice(i, 1);
    const nb = new Ball(c.b.x, c.b.y); Object.assign(nb, { z: c.b.z, vx: c.b.vx, vy: c.b.vy, vz: c.b.vz });
    if (c.b.scene) nb.scene = c.b.scene;
    c.p.ball = nb; c.p.reachFor = null;
    c.p.dr.phase = 'gather'; c.p.dr.t = 0; c.p.holdT = 0.22;
    world.events?.push({ k: 'catch', p: c.p, from: c.b, t: world.time });
    onCatch?.(c.p, c.b);
  }
}
