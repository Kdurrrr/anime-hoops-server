// Athlete-vs-athlete body contact (world stage, every 1/120 s substep, after every athlete moved).
//
// Each body is an upright column with an elliptical cross-section that turns with the torso: chest
// depth front to back, shoulder width side to side (so two athletes chest to chest stand closer than
// two side by side). The column runs from the feet to the top of the head at the athlete's REAL height
// in the air, so a jumper can rise above a standing body and a body lying on the floor is low.
//
// Contact is resolved with momentum, not a 50/50 shove:
//   - effective mass = body mass x footing: a set athlete with both feet down and a wide, low base is
//     harder to move (strength, balance, interior technique: ct.brace); a moving one counts its plain
//     mass; an airborne one has nothing to push against (half)
//   - the overlap is corrected only partly per substep (no pops), split by inverse mass
//   - an impulse only while the bodies approach, with almost no bounce and little friction, so they
//     slide off each other instead of sticking or launching
//   - each athlete's locomotion keeps driving into the contact, so in a pushing battle the lower,
//     stronger, braced athlete wins ground: nothing here decides who wins, the bodies do
// Every touching pair is a contact SESSION (kept until 0.15 s without contact): its impulses are
// accumulated and graded (light / moderate / heavy) with hysteresis - the grade only rises within a
// session - and each new grade is published on the world's event bus for the rules, sound and the AI.
const SLOP = 0.02, CORR = 0.45, REST = 0.05, MU = 0.12, GRIND = 3;
export const GRADE = { light: 1, moderate: 2, heavy: 3 };
const gradeOf = (dv) => (dv > 7 ? 'heavy' : dv > 3.2 ? 'moderate' : 'light');

// cross-section half-extents (ft): depth along the torso's facing, width across it
function shape(p) {
  const d = p.d, k = Math.sqrt(d.mass);
  // (elbows held out - a box-out - widen the body by the arms)
  return { a: 0.5 * d.kH * Math.sqrt(k) + 0.05, b: d.shoulderHalf + 0.12 + (p.wideArms || 0), ang: p.torsoAng ?? p.facing };
}
// distance from the centre to the edge of the ellipse along unit direction (nx, ny) (support function)
function reach(s, nx, ny) {
  const c = Math.cos(s.ang), si = Math.sin(s.ang);
  const u = nx * c + ny * si, v = -nx * si + ny * c;
  return Math.sqrt(s.a * s.a * u * u + s.b * s.b * v * v);
}
// the column's vertical extent
function column(p) {
  if (p.down) return { z0: 0, z1: p.bal.state === 'fall' ? p.d.H * 0.6 : 1.1 };
  const z0 = (p.z || 0) + (p.baseZ || 0);
  return { z0, z1: z0 + p.d.H };
}
// effective mass against a shove (mass relative to 205 lb)
export function effMass(p) {
  const mass = p.d.ct?.mass ?? p.d.mass;                     // (body mass held rigid by strength)
  if (p.hangState) return 50;                               // hanging on the rim: the rim holds them
  if (p.down) return mass * 3;                              // a body on the floor is dead weight
  if (!p.grounded) return mass * 0.5;                       // nothing to push against
  const planted = p.feet.filter((f) => f.planted).length;
  const sp = Math.hypot(p.vel.x, p.vel.y);
  const set = planted === 2 ? Math.max(0, 1 - sp / 6) : 0;   // set = both feet down and (nearly) still
  const low = Math.max(0, Math.min(1, (p.crouch || 0) / 0.6));
  return mass * (1 + set * ((p.d.ct?.brace ?? 1) * (1 + 0.35 * low) - 1 + 0.35)) * (planted === 0 ? 0.75 : 1);
}

// Being shoved, a grounded athlete digs in: the feet brake the body against the push harder than an
// ordinary stop (the rig's own braking is ~0.6 of decel without a foot planted out in front) - more
// with a low, wide, two-footed stance and a strong, balanced body (ct.brace). Never more than what
// is needed to stop being moved, and never against where the athlete wants to go.
function brace(p, ux, uy, h) {
  if (!p.grounded || p.down || p.hangState) return;
  const vu = p.vel.x * ux + p.vel.y * uy;
  if (vu <= 0) return;
  const want = Math.max(0, (p.vd?.x || 0) * ux + (p.vd?.y || 0) * uy);
  if (vu <= want) return;
  const low = Math.max(0, Math.min(1, (p.crouch || 0) / 0.6)), planted = p.feet.filter((f) => f.planted).length;
  const k = (p.d.ct?.brace ?? 1) * (0.75 + 0.45 * low) * (planted === 2 ? 1 : planted ? 0.75 : 0.3) * (p.traction ?? 1);
  const dv = Math.min(vu - want, Math.max(0, k - 0.62) * p.d.decel * h);
  p.vel.x -= ux * dv; p.vel.y -= uy * dv;
}

// (a default-off switch for the anime game: fn(a, b) -> false lets that pair pass through each other this substep. The
// street game never sets it; tools/anime-check.mjs keeps it that way)
let pairFilter = null;
export const setBodyPairFilter = (f) => { pairFilter = f || null; };
export function bodyContact(world, h) {
  const A = world.athletes;
  const S = (world.contacts ||= new Map());
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const a = A[i], b = A[j];
    if (!a.J?.hip || !b.J?.hip) continue;
    if (pairFilter && pairFilter(a, b) === false) continue;
    const ca = column(a), cb = column(b);
    const vov = Math.min(ca.z1, cb.z1) - Math.max(ca.z0, cb.z0);
    const key = a.seed + ':' + b.seed;
    let dx = b.pos.x - a.pos.x, dy = b.pos.y - a.pos.y, d = Math.hypot(dx, dy);
    if (d < 1e-4) { dx = Math.cos(a.facing); dy = Math.sin(a.facing); d = 1e-4; }
    const nx = dx / d, ny = dy / d;
    const R = reach(shape(a), nx, ny) + reach(shape(b), nx, ny);
    const sess = S.get(key);
    if (d >= R || vov < 0.25) {
      if (sess && world.time - sess.last > 0.15) { S.delete(key); world.events.push({ k: 'contactEnd', a, b, sess }); }
      continue;
    }
    const ma = effMass(a), mb = effMass(b), ia = 1 / ma, ib = 1 / mb, iw = ia + ib;
    // 1) partial positional correction, by inverse mass
    const pen = R - d, corr = Math.max(0, pen - SLOP) * CORR;
    a.pos.x -= nx * corr * (ia / iw); a.pos.y -= ny * corr * (ia / iw);
    b.pos.x += nx * corr * (ib / iw); b.pos.y += ny * corr * (ib / iw);
    // 2) impulse while approaching (normal), a little friction along the contact
    const rvx = b.vel.x - a.vel.x, rvy = b.vel.y - a.vel.y, vn = rvx * nx + rvy * ny;
    let jn = 0, dva = 0, dvb = 0;
    if (vn < 0) {
      jn = (-(1 + REST) * vn) / iw;
      const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
      const jt = Math.max(-MU * jn, Math.min(MU * jn, -vt / iw));
      const Jx = nx * jn + tx * jt, Jy = ny * jn + ty * jt;
      a.vel.x -= Jx * ia; a.vel.y -= Jy * ia; b.vel.x += Jx * ib; b.vel.y += Jy * ib;
      dva = Math.hypot(Jx, Jy) * ia; dvb = Math.hypot(Jx, Jy) * ib;
      // the bodies feel it (lean, stagger, brace) in proportion to the jolt each one took
      a.contactHit?.(-Jx * ia, -Jy * ia, b);
      b.contactHit?.(Jx * ib, Jy * ib, a);
    }
    brace(a, -nx, -ny, h); brace(b, nx, ny, h);
    // a sustained push grinds: feet scramble, bodies lean into each other, so a pushing battle moves
    // at a crawl (the stronger side still gains ground) instead of at walking speed
    if (sess && world.time - sess.t0 > 0.1) {
      const k = Math.min(1, GRIND * h);
      for (const p of [a, b]) { const v = p.vel.x * nx + p.vel.y * ny; p.vel.x -= nx * v * k; p.vel.y -= ny * v * k; }
    }
    // 3) the session: who drove into whom, how hard, graded with hysteresis
    const aIn = a.vel.x * nx + a.vel.y * ny, bIn = -(b.vel.x * nx + b.vel.y * ny);
    let s = sess;
    if (!s) {
      s = { a, b, t0: world.time, last: world.time, peak: 0, sum: 0, grade: null, n: { x: nx, y: ny }, initiator: null, airborne: !a.grounded || !b.grounded };
      S.set(key, s);
    }
    s.last = world.time; s.n = { x: nx, y: ny }; s.sum += jn; s.pen = pen;
    const dv = Math.max(dva, dvb);
    if (jn > 0 && (!s.initiator || dv > s.peak)) s.initiator = aIn - bIn > 0.5 ? a : bIn - aIn > 0.5 ? b : s.initiator;
    s.peak = Math.max(s.peak, dv);
    s.airborne ||= !a.grounded || !b.grounded;
    const g = gradeOf(s.peak);
    if (!s.grade || GRADE[g] > GRADE[s.grade]) {
      s.grade = g;
      world.events.push({ k: 'contact', a, b, grade: g, dv: s.peak, n: s.n, initiator: s.initiator, at: { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 }, airborne: s.airborne, sess: s });
    }
  }
  for (const [k, s] of S) if (world.time - s.last > 0.15) { S.delete(k); world.events.push({ k: 'contactEnd', a: s.a, b: s.b, sess: s }); }
}
