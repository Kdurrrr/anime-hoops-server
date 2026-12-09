// What an AI athlete SEES. This is the only module that reads another athlete, and it reads only what
// is visible on the court: where the body is and how it moves, how the hips / shoulders / head are
// turned, where the hands, feet and ball are, how high they are off the floor, how big they are. Never
// their input, their plan, their dribble or shot brain, or what they are about to do.
//
// Seeing takes time: every observation goes into a 1.2 s ring buffer and the brain reads it LATE, by
// this athlete's perception lag (def.lag: reaction, anticipation, defensive IQ). Anticipation lets it
// project the late picture forward (def.read); the projection is only as good as the read. Judging an
// opponent's motion also carries noise (def.noise), more with distance and when the opponent is out
// of the athlete's line of sight. The human player never goes through this: they see the screen.
import { mulberry32 } from './rng.js';

const KEEP = 1.2;                         // seconds of history
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lerpA = (a, b, t) => a + wrap(b - a) * t;

// a snapshot of everything visible about one athlete
function snapshot(q, t) {
  const J = q.J || {}, c = (j) => (j ? { x: j.x, y: j.y, z: j.z } : null);
  return {
    t, pos: { x: q.pos.x, y: q.pos.y }, vel: { x: q.vel.x, y: q.vel.y }, z: q.z || 0, vz: q.vz || 0, grounded: q.grounded, down: q.down,
    hips: q.bodyFacing ?? q.facing, shoulders: q.torsoAng ?? q.facing, head: q.headAng ?? q.facing,
    hip: c(J.hipC), chest: c(J.chest), headJ: c(J.head), hands: { 1: c(J.hand?.[1]), '-1': c(J.hand?.[-1]) },
    feet: q.feet.map((f) => ({ x: f.x, y: f.y, planted: f.planted })), crouch: q.crouch || 0,
    ball: q.ball ? { x: q.ball.x, y: q.ball.y, z: q.ball.z, vx: q.ball.vx || 0, vy: q.ball.vy || 0, vz: q.ball.vz || 0 } : null,
    H: q.d.H, reach: q.d.dunk?.reach ?? q.d.H * 1.33, armLen: q.d.armLen, shoulderZ: q.d.shoulderZ,
  };
}
function blend(a, b, k) {
  const L = (u, v) => u + (v - u) * k, P = (u, v) => (u && v ? { x: L(u.x, v.x), y: L(u.y, v.y), z: L(u.z ?? 0, v.z ?? 0) } : v || u);
  return {
    ...b, t: L(a.t, b.t), pos: P(a.pos, b.pos), vel: P(a.vel, b.vel), z: L(a.z, b.z), vz: L(a.vz, b.vz),
    hips: lerpA(a.hips, b.hips, k), shoulders: lerpA(a.shoulders, b.shoulders, k), head: lerpA(a.head, b.head, k),
    hip: P(a.hip, b.hip), chest: P(a.chest, b.chest), headJ: P(a.headJ, b.headJ), crouch: L(a.crouch, b.crouch),
    ball: a.ball && b.ball ? { ...P(a.ball, b.ball), vx: L(a.ball.vx, b.ball.vx), vy: L(a.ball.vy, b.ball.vy), vz: L(a.ball.vz, b.ball.vz) } : b.ball,
  };
}

export class Perception {
  constructor(self) {
    this.self = self;
    this.hist = new Map();         // athlete -> [snapshots]
    this.balls = [];               // [{ t, list: [{ x, y, z, vx, vy, vz, shot, ref }] }]
    this.rng = mulberry32(((self.seed || 1) * 7919 + 17) >>> 0);
    this.noiseState = new Map();   // athlete -> slowly wandering misjudgement (ft, ft/s)
  }
  // record what is visible right now (every frame the brain runs)
  observe(world) {
    const t = world.time;
    const sc = this.self.scene ?? null;
    for (const q of world.athletes) {
      if (q === this.self) continue;
      if ((q.scene ?? null) !== sc) { this.hist.delete(q); continue; }     // (not in my game: not watched)
      let h = this.hist.get(q); if (!h) this.hist.set(q, (h = []));
      h.push(snapshot(q, t));
      while (h.length > 2 && t - h[0].t > KEEP) h.shift();
      // the misjudgement wanders slowly (once per observation)
      let n = this.noiseState.get(q); if (!n) this.noiseState.set(q, (n = { x: 0, y: 0, vx: 0, vy: 0 }));
      const g = () => (this.rng() + this.rng() + this.rng() - 1.5) * 1.15;
      n.x += g() * 0.12 - n.x * 0.15; n.y += g() * 0.12 - n.y * 0.15;
      n.vx += g() * 0.5 - n.vx * 0.2; n.vy += g() * 0.5 - n.vy * 0.2;
    }
    this.balls.push({ t, list: world.balls.filter((b) => !b.test && (b.scene ?? null) === sc).map((b) => ({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, wx: b.wx || 0, wy: b.wy || 0, wz: b.wz || 0, rimHits: b.rimHits || 0, boarded: !!b.boarded, shot: !!b.shot, ref: b })) });
    while (this.balls.length > 2 && t - this.balls[0].t > KEEP) this.balls.shift();
    this.now = t;
  }
  // the opponent(s) this athlete is tracking
  others() { return [...this.hist.keys()]; }
  // somebody in my game? (public: everyone can see who's playing whom)
  sameScene(q) { return !!q && (q.scene ?? null) === (this.self.scene ?? null); }
  lag() { return this.self.d.def?.lag ?? 0.2; }
  // how they were `lag` seconds ago (interpolated), with the slowly drifting misjudgement on top
  seen(q, extraLag = 0) {
    const h = this.hist.get(q); if (!h?.length) return null;
    const want = this.now - this.lag() - extraLag;
    let s;
    if (want <= h[0].t) s = h[0];
    else if (want >= h[h.length - 1].t) s = h[h.length - 1];
    else {
      let i = h.length - 1; while (i > 0 && h[i - 1].t > want) i--;
      const a = h[i - 1], b = h[i]; s = blend(a, b, (want - a.t) / Math.max(1e-6, b.t - a.t));
    }
    // misjudging speed and position: a slow random walk scaled by def.noise, distance and attention
    const me = this.self, dist = Math.hypot(s.pos.x - me.pos.x, s.pos.y - me.pos.y);
    const att = this.attention(s);
    const k = (me.d.def?.noise ?? 0.8) * (0.4 + dist / 18) * (1.6 - 0.6 * att);
    const n = this.noiseState.get(q) || { x: 0, y: 0, vx: 0, vy: 0 };
    return { ...s, pos: { x: s.pos.x + n.x * k * 0.25, y: s.pos.y + n.y * k * 0.25 }, vel: { x: s.vel.x + n.vx * k, y: s.vel.y + n.vy * k }, attention: att, lagUsed: this.now - s.t };
  }
  // how squarely the athlete is looking at what they observe (1 = straight at it, 0 = behind them)
  attention(s) {
    const me = this.self, a = Math.atan2(s.pos.y - me.pos.y, s.pos.x - me.pos.x);
    const off = Math.abs(wrap(a - (me.headAng ?? me.facing)));
    return off < 1.2 ? 1 : off > 2.6 ? 0 : 1 - (off - 1.2) / 1.4;
  }
  // where the athlete believes they will be `ahead` seconds from NOW (the late picture, projected by
  // lag + the anticipation horizon; poor readers project less and so stay behind the play)
  predict(q, ahead = 0) {
    const s = this.seen(q); if (!s) return null;
    const horizon = this.lag() * (0.35 + 0.65 * Math.min(1, (this.self.d.def?.read ?? 0.26) / 0.26)) + ahead;
    return { x: s.pos.x + s.vel.x * horizon, y: s.pos.y + s.vel.y * horizon, s };
  }
  // the free balls as seen (late), for loose balls and rebounds
  seenBalls() {
    const want = this.now - this.lag();
    let best = this.balls[0];
    for (const f of this.balls) if (f.t <= want) best = f;
    return best?.list || [];
  }
  // ...and when that picture was taken (the free balls' physics can be run forward from it)
  seenBallFrame() {
    const want = this.now - this.lag();
    let best = this.balls[0];
    for (const f of this.balls) if (f.t <= want) best = f;
    return best ? { t: best.t, age: this.now - best.t, list: best.list } : null;
  }
}
