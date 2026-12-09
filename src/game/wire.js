// Per-athlete wiring: what happens when an athlete's ball leaves their hands (a shot, a toss, a
// fumble), and their solid-world collision. Every athlete gets the same wiring, so a second athlete
// shoots, loses and tosses the ball exactly like the first. Each free ball remembers who last had it
// (`by`, `lastTouch`) - possession, rebounds and the rules read that.
import { FreeBall } from '../hoop.js';
import { resolveCircle } from '../collide.js';

export function wireAthlete(world, p, { surfaceAt } = {}) {
  if (surfaceAt) p.surfaceAt = surfaceAt;
  const balls = world.balls;
  const free = (x, y, z, vx, vy, vz, extra = {}) => {
    const fb = new FreeBall(x, y, z, vx, vy, vz);
    Object.assign(fb, { keep: true, age: 0, by: p, lastTouch: p }, extra);
    if (p.scene) fb.scene = p.scene;                 // (a ball let go by somebody outside the game stays theirs)
    balls.push(fb);
    world.events?.push({ k: 'free', b: fb, by: p, why: extra.why || 'released', t: world.time });
    return fb;
  };
  // solid world: slide along walls, and report how hard we hit (brace / stagger / trip)
  p.collide = (q) => {
    const r = resolveCircle(q.pos.x, q.pos.y, q.d.bodyR);
    q.pos.x = r.x; q.pos.y = r.y;
    if (!r.hit) return null;
    const vn = q.vel.x * r.nx + q.vel.y * r.ny;
    if (vn < 0) { q.vel.x -= vn * r.nx; q.vel.y -= vn * r.ny; }
    return { nx: r.nx, ny: r.ny, vn: Math.max(0, -vn), h: r.hit.h };
  };
  // the shot controller releases the ball with a physical launch; from here on it is just a ball
  p.onShoot = (q, L) => {
    L.rec.by = q;
    const fb = free(L.x, L.y, L.z, L.vx, L.vy, L.vz, { shot: L.rec, trail: [{ x: L.x, y: L.y, z: L.z }], why: 'shot' });
    fb.wx = L.w.x; fb.wy = L.w.y; fb.wz = L.w.z;
    q.ball = null;
  };
  p.onLoseBall = (q, b, why) => { free(b.x, b.y, b.z, b.vx, b.vy, b.vz, { dropped: true, why: why || 'lost' }); };
  // a pass: a real arc from the hands to the target's chest (a little faster the farther it goes)
  // how it's thrown is the passer's (talk / self.giveBackStyle): normal; hard (a rope at the chest); roll
  // (along the ground, disrespectful); lob (a high rainbow); bounce (off the floor two-thirds of the way)
  p.onPass = (q, T) => {
    const b = q.ball; if (!b) return;
    const dx = T.x - b.x, dy = T.y - b.y, d = Math.hypot(dx, dy) || 1, style = T.style || 'normal';
    let tau = Math.max(0.28, Math.min(0.9, d / 22)), tz = T.z ?? 4.2, vx, vy, vz;
    if (style === 'hard') { tau = Math.max(0.16, d / 40); tz = (T.z ?? 4.2) + 0.2; }
    else if (style === 'lob') { tau = Math.max(0.8, Math.min(1.4, d / 11)); }
    if (style === 'roll') { const t = Math.max(0.5, d / 13); vx = dx / t; vy = dy / t; vz = -Math.max(1, b.z * 2); }
    // slammed into the floor right in front (it comes back up high: the ball's own bounce)
    else if (style === 'slam') { vx = dx * 2; vy = dy * 2; vz = -34; }
    // batted away, low and hard
    else if (style === 'bat') { const t = Math.max(0.35, d / 30); vx = dx / t; vy = dy / t; vz = 4; }
    else if (style === 'bounce') { const t = (d * 0.62) / 24; vx = (dx * 0.62) / t; vy = (dy * 0.62) / t; vz = -b.z / t + 16.1 * t; }
    else { vx = dx / tau; vy = dy / tau; vz = (tz - b.z) / tau + 16.1 * tau; }
    const fb = free(b.x, b.y, b.z, vx, vy, vz, { why: 'pass', passTo: T.who || null, passStyle: style });
    fb.age = 0.3;                                              // (the receiver can take it right away)
    q.ball = null; q.dr.phase = 'none';
  };
  p.onToss = (q) => {
    const b = q.ball, f = { x: Math.cos(q.facing), y: Math.sin(q.facing) };
    free(b.x, b.y, b.z, f.x * 22 + q.vel.x, f.y * 22 + q.vel.y, 7, { why: 'toss' });
    q.ball = null;
  };
  return p;
}
