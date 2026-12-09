// Hands against the ball (world stage, every 1/120 s substep, after body contact). Every hand of every
// athlete that isn't holding that ball is swept from where it was to where it is now and tested
// against the ball:
//   - a free ball (a shot, a rebound, a loose ball): a physical deflection (blocks, tips, deflections)
//   - another athlete's dribble in flight: the same impulse, and the handler's fingertip steering
//     budget is cut, so keep / bobble / loss is decided by the existing dribble catch logic
//   - a ball in another athlete's hands: stripped only if the hit beats their grip (protection,
//     strength, hand size, two hands on it, the phase of the move); otherwise a slap that doesn't take it
// A hand can't go THROUGH a body to get there: if the line from the defender's shoulder to its hand
// passes through the holder's torso before reaching the ball, the hand hits the body instead (a
// reach-in, for the foul rules). A slow, passive hand gives with the ball (little bounce); a fast
// swipe hits it. Every touch is published on the world's event bus (the rules, the AI's memory,
// sound and the crowd read it) and remembered on the ball as lastTouch.
import { BALL_R, RIM_R } from '../hoop.js';
import { RIM_Z } from '../config.js';
const R = BALL_R, COOLDOWN = 0.14;
// (a default-off switch for the anime game: fn(hand's owner, ball, holder or null) -> false skips that touch. The street
// game never sets it; tools/anime-check.mjs keeps it that way)
let handFilter = null;
export const setHandFilter = (f) => { handFilter = f || null; };

// what touching a shot in flight was: on its way up - a block; coming down above the rim near the
// basket - goaltending (by the defense) / offensive goaltending (by the shooter); inside the cylinder
// over the rim - basket interference
function shotTouchKind(b, vz, p) {
  const h = b.shot.hoop, dh = h ? Math.hypot(b.x - h.x, b.y - h.y) : 99;
  const own = b.shot.by === p;
  if (h && dh < RIM_R + 0.1 && b.z > RIM_Z - 0.3 && b.z < RIM_Z + 2) return own ? 'offGoaltend' : 'interference';
  if (vz <= 0 && h && b.z > RIM_Z && dh < 7 && !(b.rimHits > 0)) return own ? 'offGoaltend' : 'goaltend';
  return own ? 'tip' : 'block';
}

function torsoBlocks(q, a, b) {
  // does segment a->b pass through q's torso (a vertical ellipse column around the chest)?
  const J = q.J; if (!J?.chest) return false;
  const c = J.chest, ang = q.torsoAng ?? q.facing, ca = Math.cos(ang), sa = Math.sin(ang);
  const ra = 0.42 * q.d.kH, rb = q.d.shoulderHalf * 0.95;
  const z0 = J.hipC.z - 0.2, z1 = J.sh[1].z + 0.15;
  for (let i = 1; i < 10; i++) {
    const t = i / 10, x = a.x + (b.x - a.x) * t - c.x, y = a.y + (b.y - a.y) * t - c.y, z = a.z + (b.z - a.z) * t;
    if (z < z0 || z > z1) continue;
    const u = (x * ca + y * sa) / ra, v = (-x * sa + y * ca) / rb;
    if (u * u + v * v < 1) return true;
  }
  return false;
}
// closest point on segment p0->p1 to point c
function closest(p0, p1, c) {
  const ex = p1.x - p0.x, ey = p1.y - p0.y, ez = p1.z - p0.z, L2 = ex * ex + ey * ey + ez * ez;
  const t = L2 > 1e-9 ? Math.max(0, Math.min(1, ((c.x - p0.x) * ex + (c.y - p0.y) * ey + (c.z - p0.z) * ez) / L2)) : 1;
  return { x: p0.x + ex * t, y: p0.y + ey * t, z: p0.z + ez * t, t };
}

// the holder's arm segments (shoulder-elbow, elbow-hand) as capsules
function armHit(q, P0, H, rh) {
  const J = q.J; if (!J?.elbow?.[1] || !J?.hand?.[1]) return null;
  let best = null;
  for (const s of [-1, 1]) for (const [a, c] of [[J.sh[s], J.elbow[s]], [J.elbow[s], J.hand[s]]]) {
    // closest approach of the swept hand (P0->H) to the arm segment (a->c), sampled
    for (let i = 0; i <= 4; i++) {
      const t = i / 4, X = { x: P0.x + (H.x - P0.x) * t, y: P0.y + (H.y - P0.y) * t, z: P0.z + (H.z - P0.z) * t };
      const k = closest(a, c, X), d = Math.hypot(X.x - k.x, X.y - k.y, X.z - k.z);
      if (d < rh + 0.2 && (!best || d < best.d)) best = { d, side: s, at: k };
    }
  }
  return best;
}

// A hand knocks a dribble in flight: the ball takes the impulse, and the handler's fingertips have that much less to
// correct it with. (realism-04) An ordinary dribble keeps unlimited steering for the handler's OWN cuts and stops -
// that's dribbling with the body - but a ball somebody else hit is a new problem: the fingertips get a finite
// budget sized by the handler's skill (and the hand it's coming back to), and the hit cuts into it. Before, an
// ordinary dribble that got poked was always steered back, however hard it was hit.
export function jolt(holder, b, dvx, dvy, dvz) {
  const d = holder.d, dr = holder.dr, dv = Math.hypot(dvx, dvy, dvz);
  b.vx += dvx; b.vy += dvy; b.vz += dvz;
  const own = Number.isFinite(dr.steer) ? dr.steer : (14 + 12 * (d.handle ?? 0.6)) * (d.moves?.crossover?.recover ?? 1) * ((dr.bounced ? dr.hand : dr.catchSide) !== d.hand ? d.weakSteer ?? 1 : 1);
  dr.steer = (own ?? 20) * Math.max(0.1, 1 - dv / 10);
  dr.knocked = true;
}

export function handContact(world, h) {
  if (world.noHands) return;                 // (tests that isolate movement)
  // between possessions (fetching a made ball, checking it up) nobody is playing defense
  // (two games at once: each only in its own live play)
  const multi = (world.matches?.length || 0) > 1;
  const ph = world.match?.phase; if (!multi && (ph === 'dead' || ph === 'check')) return;
  const idle = (p) => { if (!multi) return false; const m = world.matchOf(p); return !!m && (m.phase === 'dead' || m.phase === 'check'); };
  const A = world.athletes, now = world.time;
  // every ball in play: free balls, and balls athletes are holding / dribbling
  const balls = [];
  for (const b of world.balls) if (!b.test && !b.heldBy) balls.push({ b, holder: null });
  const scn = (x) => x?.scene ?? null;            // (hands only meet balls and bodies in their own game)
  for (const q of A) if (q.ball) balls.push({ b: q.ball, holder: q });
  for (const p of A) {
    const J = p.J; if (!J?.hand || p.down || idle(p)) continue;
    const ps = scn(p);
    const prev = p._handPrev || (p._handPrev = {});
    for (const s of [-1, 1]) {
      const H = J.hand[s], P0 = prev[s] || H;
      const hv = { x: (H.x - P0.x) / h, y: (H.y - P0.y) / h, z: (H.z - P0.z) / h };
      // (realism-04) a hand that moved more than ~3 ft against its own body in one 1/120 s substep (400 ft/s) didn't swing,
      // it jumped - an athlete placed somewhere new, a pose replaced outright - and a jump strikes nothing. Before, one such
      // frame struck a held ball at 2000 ft/s and sent it off the map. (A swipe's own start snaps the hand ~1.5 ft in a
      // substep, ~180 ft/s: that is still a swing here - see docs/HANDLING.md backlog.)
      if (Math.hypot(hv.x - p.vel.x, hv.y - p.vel.y, hv.z - (p.vz || 0)) > 400) continue;
      // (nba-02) the hand's speed INTO the ball is the athlete's own: no faster against his body than his swipe can be
      // (def.swipe, ~16-30 ft/s, with some room), whatever the animation does - a swipe's start snaps the hand ~1.5 ft
      // in one substep, and that snap used to hit like a 180 ft/s hand (strips and pokes far too hard)
      { const rx = hv.x - p.vel.x, ry = hv.y - p.vel.y, rz = hv.z - (p.vz || 0), rl = Math.hypot(rx, ry, rz), HM = (p.d.def?.swipe ?? 24) * 1.35;
        if (rl > HM) { const k = HM / rl; hv.x = p.vel.x + rx * k; hv.y = p.vel.y + ry * k; hv.z = (p.vz || 0) + rz * k; } }
      const rh = 0.24 * (p.d.handScale || 1);
      const hs0 = Math.hypot(hv.x, hv.y, hv.z);
      // the ball handler's arms and body: a hand coming in fast that hits the arm (and not the ball
      // first - a hand that played the ball owns what follows) is an arm slap; a hand pressed into the
      // body of the man with the ball is a hand check. Both have physical effects, and the referee
      // classifies them (game/rules1v1.js)
      for (const q of A) {
        // (speed relative to the man with the ball: sliding along with him isn't slapping him)
        const rv = Math.hypot(hv.x - q.vel.x, hv.y - q.vel.y, hv.z - (q.vz || 0));
        if (q === p || !q.ball || rv < 5 || scn(q) !== ps) continue;
        const key = 'arm' + s + ':' + q.seed;
        if ((p._touchT?.[key] ?? -9) > now - 0.25) continue;
        const ah = armHit(q, P0, H, rh);
        if (!ah) continue;
        // who hit whom: the defender's own arm swinging into the shooter's arm is a slap; a hand held
        // still (straight up) that the shooter's arm runs into is the shooter's contact - verticality
        const nx = ah.at.x - H.x, ny = ah.at.y - H.y, nz = ah.at.z - H.z, nl = Math.hypot(nx, ny, nz) || 1;
        const swing = ((hv.x - p.vel.x) * nx + (hv.y - p.vel.y) * ny + (hv.z - (p.vz || 0)) * nz) / nl;
        // (and only a deliberate reach - a swipe, a block attempt in the air - slaps; a stance hand
        // tracing the ball that brushes the arm is incidental)
        const deliberate = p.move?.name === 'swipe' || !p.grounded;
        if (swing < 4 || !deliberate) { (p._touchT ||= {})[key] = now; world.events.push({ k: 'armBrush', by: p, on: q, t: now }); continue; }
        (p._touchT ||= {})[key] = now;
        const cleanFirst = (p._ballTouchT ?? -9) > now - 0.15;
        world.events.push({ k: 'armHit', by: p, on: q, speed: +rv.toFixed(1), clean: cleanFirst, shooting: !!q.move?.shot, airborne: !q.grounded, t: now });
        if (!cleanFirst) {
          // the arm gets knocked: a shooter's release goes off line, a dribbler's touch is jolted
          if (q.move?.shot && q.sc) q.sc.armHit = { v: rv, t: q.time };
          if (q.dr?.phase === 'flight') q.dr.steer = (q.dr.steer ?? 20) * 0.75;
          q.addInstability?.(Math.min(0.25, 0.012 * rv), { x: hv.x, y: hv.y });
        }
      }
      for (const { b, holder } of balls) {
        if (holder === p) continue;
        // (the list was built before anyone's hands moved: a ball stripped from its holder earlier in this substep - by
        // another defender - is no longer his, and stripping it again made a second ball. Team games only: two hands' owners)
        if (holder && holder.ball !== b) continue;
        if (scn(holder || b) !== ps) continue;
        if (handFilter && handFilter(p, b, holder) === false) continue;
        if (!holder && b.by === p && (b.age ?? 1) < 0.35) continue;      // (its own release leaving the hand)
        if (!holder && p.reachFor === b) continue;                      // (catching it: the hands meet it softly - game/catch.js)
        const key = s + ':' + (holder ? holder.seed : 'f');
        if ((p._touchT?.[key] ?? -9) > now - COOLDOWN) continue;
        const c = closest(P0, H, b), dx = b.x - c.x, dy = b.y - c.y, dz = b.z - c.z, d = Math.hypot(dx, dy, dz);
        if (d >= R + rh) continue;
        // through the holder's body? then it's the body that got hit, not the ball
        if (holder && torsoBlocks(holder, J.sh[s], c)) {
          (p._touchT ||= {})[key] = now;
          world.events.push({ k: 'reachIn', by: p, on: holder, hand: s, t: now, speed: Math.hypot(hv.x, hv.y, hv.z) });
          continue;
        }
        const n = d > 1e-4 ? { x: dx / d, y: dy / d, z: dz / d } : { x: 0, y: 0, z: 1 };
        const vrel = (hv.x - b.vx) * n.x + (hv.y - b.vy) * n.y + (hv.z - b.vz) * n.z;     // hand moving into the ball
        (p._touchT ||= {})[key] = now;
        const hs = Math.hypot(hv.x, hv.y, hv.z);
        if (vrel <= 0.5) { world.events.push({ k: 'touch', by: p, b, holder, hand: s, dv: 0, t: now, kind: 'brush' }); continue; }
        // a fast swipe hits it; a still hand gives with it - except a hand up in the air at a shot,
        // which is planted there on purpose (a block is a firm hand)
        const firm = !holder && b.shot && !b.shot.judged && !p.grounded;
        const e = firm ? 0.5 : hs > 8 ? 0.55 : hs > 3 ? 0.35 : 0.15;
        const J0 = (1 + e) * vrel * (hs > 3 || firm ? 1 : 0.5);
        const dvx = n.x * J0, dvy = n.y * J0, dvz = n.z * J0, dv = Math.hypot(dvx, dvy, dvz);
        let kind = 'deflect';
        if (!holder) {
          const vz0 = b.vz;
          b.vx += dvx; b.vy += dvy; b.vz += dvz; b.lastTouch = p; b.touchedAt = now;
          kind = b.shot && !b.shot.judged ? shotTouchKind(b, vz0, p) : 'deflect';
        } else if (holder.dr?.phase === 'flight') {
          jolt(holder, b, dvx, dvy, dvz);
          kind = dv > 9 ? 'poke' : dv > 4 ? 'bobble' : 'tip';
        } else {
          // in the hands: strip only if the hit beats the grip. What strips a held ball is the
          // defender's own hand coming at it (a ball carried into a still hand is body contact - the
          // foul rules' business - not a steal)
          const ph = holder.dr?.phase, twoHands = ph === 'gather' || ph === 'shot' || ph === 'carry';
          // (nba-02: a ball secured in two hands takes a real hit to rip away - 3x a one-hand hold, was 1.7x; most steals
          // are deflected passes and poked dribbles, not two-handed balls torn loose)
          const grip = (6 + 14 * (holder.d.ct?.grip ?? 0.6)) * (twoHands ? 3 : 1) * (holder.input?.protect ? 1.25 : 1) * (holder.grounded ? 1 : 0.85);
          const swing = Math.max(0, hv.x * n.x + hv.y * n.y + hv.z * n.z - (holder.vel.x * n.x + holder.vel.y * n.y) * 0.25);
          const hit = (1 + e) * swing * (0.7 + 0.6 * Math.min(1, (p.d.ct?.mass ?? 1)));
          if (hit > grip) {
            // (stripped out of a shot or a dunk in the air: that's a block)
            kind = holder.move?.shot && !holder.grounded ? 'block' : 'strip';
            holder.onLoseBall?.(holder, { x: b.x, y: b.y, z: b.z, vx: holder.vel.x + dvx * 0.6, vy: holder.vel.y + dvy * 0.6, vz: Math.max(1, dvz * 0.6 + 1) }, 'stripped');
            if (holder.move?.dribble) holder.db?.abort('stripped');
            if (holder.move?.shot) holder.sc?.abort('stripped');
            holder.move = null; holder.ball = null; holder.dr.phase = 'none';
          } else kind = 'slap';
        }
        if (p.move?.name === 'swipe') p.move.touched = true;
        p._ballTouchT = now;
        world.events.push({ k: 'touch', by: p, b, holder, hand: s, dv: +dv.toFixed(2), t: now, kind });
      }
    }
    // a hand on the ball handler's body (hip / back): a hand check - it slows them a touch
    for (const q of A) {
      if (q === p || !q.ball || !q.J?.chest || (p._touchT?.['hc:' + q.seed] ?? -9) > now - 0.4) continue;
      for (const s of [-1, 1]) {
        const Hh = J.hand[s];
        if (torsoBlocks(q, { x: Hh.x, y: Hh.y, z: Hh.z }, { x: Hh.x + 0.01, y: Hh.y + 0.01, z: Hh.z })) {
          (p._touchT ||= {})['hc:' + q.seed] = now;
          const nx = q.pos.x - p.pos.x, ny = q.pos.y - p.pos.y, nl = Math.hypot(nx, ny) || 1;
          q.push?.((nx / nl) * 1.2, (ny / nl) * 1.2, 0.15);
          world.events.push({ k: 'handCheck', by: p, on: q, t: now });
          break;
        }
      }
    }
    for (const s of [-1, 1]) prev[s] = { x: J.hand[s].x, y: J.hand[s].y, z: J.hand[s].z };
  }
}
