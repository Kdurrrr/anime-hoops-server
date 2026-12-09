// On-ball containment: where the defender wants to be, and how it gets there.
//
// The spot: on the line from the ball handler to the rim, a gap in front of them, shaded a little
// toward the side they like to go:   T = H + u * gap + side * shade     (u: handler -> rim)
//   gap: the athlete's own preference (def.gap: technique, pressure style), then read off the
//        situation - tight where a jumper is dangerous, off where it isn't (deep, or a shooter who
//        keeps missing), more room against someone quicker, tight again in the paint
//   spacing modes fall out of the gap: close (< 3.5 ft), moderate, sag (> 6 ft)
// Cutting off the lane: if the handler is moving, the defender looks along their path for the
// earliest point it can reach FIRST - by sliding (facing up) or, if that is too slow, by opening the
// hips and running (paying the hip-turn time). If it can't beat them anywhere, it has been beaten:
// recover (turn and run to a spot between them and the rim) or, once behind, chase.
// Arrival: the speed it asks for is the speed it can still brake from in the distance left
// (v = sqrt(2 * decel * d)), so closeouts come in hard and finish in short, balanced steps.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };

export function containSpot(p, s, hoop, mem, opts = {}) {
  const d = p.d, def = d.def || {};
  const H = opts.at || s.pos;
  const toR = unit(hoop.x - H.x, hoop.y - H.y), D = Math.hypot(hoop.x - H.x, hoop.y - H.y);
  // how dangerous a jumper is from there (no ratings: distance and what they've shown)
  const range = D < 9 ? 1 : D < 23 ? 0.85 : D < 27 ? 0.65 : D < 31 ? 0.3 : 0.08;
  const shown = mem ? clamp(0.5 + (mem.makeRate(D < 9 ? 'in' : D < 22 ? 'mid' : 'out') - 0.4) * 1.5, 0.3, 1.2) : 1;
  const threat = range * shown;
  // more room against someone quicker than me (what I've seen them do, not their ratings)
  // (their fastest smoothed speed seen, against 85% of my own top speed)
  const quick = clamp((opts.oppTop ?? 0) / (0.85 * d.runSpeed * d.sprintMul) - 1, -0.2, 0.4);
  let gap = (def.gap ?? 4.2) * (1.45 - 0.65 * threat) * (1 + 0.6 * quick);
  if (D < 12) gap = Math.min(gap, 2.6 + D * 0.08);            // in the paint: wall up, no room
  gap = clamp(gap, 2.4, 9);
  // Crowding an inactive dribbler (realism-02): someone standing with the ball isn't a drive threat this
  // instant. A defender who reads that (and likes to pressure) closes, over a couple of seconds, to where
  // the ball is within its OWN arm's reach - more for a ball dribbled out away from the body, less for a
  // tight, shielded dribble. The moment they move, the cushion opens back up (and crowding is what gets
  // a defender blown by). Without this the cushion stayed outside arm's reach and the swipe never came.
  const cr = crowdRead(p, s);
  if (cr.k > 0) {
    // (the swipe reaches ~an arm's length from the shoulder in 3D, to a ball below the hip: the feet must
    // be closer than an arm's length - less for an exposed ball, out in front of the handler)
    const reachGap = Math.max(2.0, 0.92 * d.armLen + 0.35 + 0.45 * (1 - cr.exposed));
    if (reachGap < gap) gap += (reachGap - gap) * cr.k;
  }
  const mode = gap < 3.5 ? 'close' : gap > 6 ? 'sag' : 'moderate';
  // shade toward the side they like / the ball side
  const side = { x: -toR.y, y: toR.x };
  const bias = clamp((mem?.driveBias() ?? 0) * 0.8 + (opts.ballLat ?? 0) * 0.25, -0.8, 0.8);
  const shade = 0.7 * bias;
  return { x: H.x + toR.x * gap + side.x * shade, y: H.y + toR.y * gap + side.y * shade, gap, mode, threat, D, toR, crowd: cr };
}

// how long the (perceived) handler has been standing on the ball, how exposed that ball is, and how
// far this defender closes because of it (time from the defender's own clock: rate-independent)
export function crowdRead(p, s) {
  const st = p._crowd || (p._crowd = { t: null, idle: 0, k: 0, exposed: 0 });
  const dt = st.t == null ? 0 : clamp(p.time - st.t, 0, 0.25); st.t = p.time;
  const v = s?.vel || { x: 0, y: 0 }, sp = Math.hypot(v.x, v.y);
  st.idle = s?.ball && sp < 1.6 ? st.idle + dt : 0;
  // exposure: how far the ball is out from the body, whether it's on MY side of it (or shielded behind it),
  // and how high it comes up (a low, tight dribble is hard to get to)
  if (s?.ball) {
    const bx = s.ball.x - s.pos.x, by = s.ball.y - s.pos.y, off = Math.hypot(bx, by);
    const mx = p.pos.x - s.pos.x, my = p.pos.y - s.pos.y, md = Math.hypot(mx, my) || 1;
    const side = off > 0.05 ? (bx * mx + by * my) / (off * md) : 0;
    st.exposed = clamp((off - 0.7) / 0.9, 0, 1) * (0.35 + 0.65 * clamp(0.5 + 0.5 * side, 0, 1)) * (0.6 + 0.4 * clamp(((s.ball.z ?? 2) - 1) / 2, 0, 1));
  } else st.exposed = 0;
  const t = clamp((st.idle - 0.5) / 3.5, 0, 1), ramp = t * t * (3 - 2 * t);
  st.k = clamp((p.d.def?.crowd ?? 0.62) * (0.6 + 0.4 * st.exposed) * ramp * 1.6, 0, 1);
  return st;
}

// time for this defender to get to point X: sliding while facing `faceA`, or turning and running
export function timeTo(p, X, faceA) {
  const d = p.d, dx = X.x - p.pos.x, dy = X.y - p.pos.y, dist = Math.hypot(dx, dy);
  if (dist < 0.3) return { t: 0, how: 'there' };
  const rel = Math.cos(Math.atan2(dy, dx) - faceA);
  const slideV = d.runSpeed * (rel > 0.55 ? 1 : rel > -0.4 ? d.slideMul : d.backpedalMul);
  // (starting from the current velocity along that line)
  const v0 = Math.max(0, (p.vel.x * dx + p.vel.y * dy) / dist);
  const go = (V, a, delay) => { const ta = Math.max(0, (V - v0) / a), da = (v0 + V) * 0.5 * ta; return delay + (da >= dist ? (2 * dist) / (v0 + Math.min(V, Math.sqrt(v0 * v0 + 2 * a * dist))) : ta + (dist - da) / V); };
  const tSlide = go(slideV, d.accel, 0);
  const tRun = go(d.runSpeed * d.sprintMul, d.accel, d.def?.hipTurn ?? 0.2);
  return tSlide <= tRun ? { t: tSlide, how: 'slide' } : { t: tRun, how: 'run' };
}

// the earliest point along the handler's path (as the defender predicts it) the defender reaches first
export function laneCutoff(p, pred, s, hoop, faceA, gap = 3) {
  const v = s.vel, sp = Math.hypot(v.x, v.y);
  if (sp < 3.5) return null;
  for (let t = 0.15; t <= 1.5; t += 0.1) {
    // be at the spot in front of where they're going (keeping the containment gap) before they are
    const X = { x: pred.x + v.x * t, y: pred.y + v.y * t };
    const u = unit(hoop.x - X.x, hoop.y - X.y), k = Math.max(1.6, gap * 0.8);
    const T = { x: X.x + u.x * k, y: X.y + u.y * k };
    const me = timeTo(p, T, faceA);
    if (me.t <= t + 0.05) return { ...T, t, how: me.how };
  }
  return null;
}

// movement toward a target with braking that arrives balanced
export function arrive(p, T, { faceAt = null, sprintOk = false, slack = 0.35 } = {}) {
  const d = p.d, dx = T.x - p.pos.x, dy = T.y - p.pos.y, dist = Math.hypot(dx, dy);
  if (dist < slack) return { dir: { x: 0, y: 0 }, faceAt };
  const vBrake = Math.sqrt(2 * d.decel * 0.62 * Math.max(0, dist - slack * 0.5));
  const top = d.runSpeed * (sprintOk ? d.sprintMul : 1);
  const speed = Math.min(top, vBrake, dist < 1.2 ? dist * 4 : Infinity);
  return { dir: { x: dx / dist, y: dy / dist }, speed: Math.max(1.2, speed), sprint: sprintOk && speed > d.runSpeed * 0.95 && faceAt == null, faceAt };
}
