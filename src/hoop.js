// Fully dynamic hoop: the rim is a spring (bends down and wobbles on dunks), the whole
// stanchion sways, the rim rattles on hard contact, and the net is a verlet cloth the ball
// physically pushes through (swish). FreeBall is real ball physics against rim/board/net/
// ground; shooting will use it later, for now test keys drop balls through it.
import { PPF, HZ, RIM_Z, SUN, FOREST } from './config.js';

// colours: the beach's hoops are new; the forgotten court's are decades old (rust, a faded board, a
// net mostly gone, vines up the pole). Physics is the same either way.
const HC = FOREST
  ? { base: '#6f6b60', baseT: '#8f8b7f', pole: '#4e2e20', poleL: '#8a5236', edge: '#2a2620', board: '#c2bba6', boardL: '#d8d1bd', boardR: '#968f79', sq: '#8a5d4c', netF: '#bdb8a6', netB: '#7d7a6f', rimF: '#a8532c', rimB: '#6e341b', bracket: '#5e321c', glint: '#cf8558', old: true }
  : { base: '#262838', baseT: '#3d4058', pole: '#2d3044', poleL: '#56607e', edge: '#1b1630', board: '#eef3f6', boardL: '#ffffff', boardR: '#b9c6d2', sq: '#ff5a4a', netF: '#f7f7f2', netB: '#aab0c2', rimF: '#ff6a2b', rimB: '#c2461d', bracket: '#b8431c', glint: '#ffb27a', old: false };
const VINE = ['#2d5a26', '#3f7a32', '#5c9a3e', '#76b24e'];
import { line, rect, disc, ellipse } from './pixel.js';
import { windAt } from './wind.js';
import { surfaceAt } from './world.js';
// (anime-01) what a loose ball lands on: the map's ground, unless another game on this engine says otherwise (the anime
// arena is hardwood wall to wall). The street game never sets it.
let ballSurface = surfaceAt;
export const setBallSurface = (f) => { ballSurface = f || surfaceAt; };
import { collideBall } from './collide.js';
import { drawBallSprite } from './draw-player.js';

export const RIM_R = 0.75;
export const BALL_R = 0.39;

// Breakaway rim (PROVISIONAL constants). The ring pivots about a hinge at the board bracket. A
// spring latch holds it stiff until the torque on it passes the release load (~230 lb at the front
// of the ring, like real breakaway rims); then it drops on softer, progressive springs and snaps back
// past level when the load comes off, settling quickly. Loads are real: the ball hitting it, hands
// slamming down on it, an athlete hanging (weight + swing).
export const RIM = {
  hinge: 0.15,            // hinge distance from the board face (ft)
  breakLb: 230,           // release load at the front of the ring (lb)
  latchedDeg: 0.00004,    // tilt per lb-ft while latched (rad)
  releasedDeg: 0.00057,   // extra tilt per lb-ft beyond the release torque (rad): 2x the release load ~ 20 deg
  maxTilt: 0.42,          // fully broken away: the mechanical stop (rad, ~24 deg)
  wLatched: 55, zLatched: 0.35,     // latched: stiff, well damped
  wReleased: 21, zReleased: 0.3,    // released: springy, damped (real return springs + bumpers)
};
const COLS = 12, ROWS = 4, NET_LEN = 1.55;
const P = (x, y, z) => ({ x: x * PPF, y: (y - z * HZ) * PPF });

export class Hoop {
  constructor(def) {
    this.x = def.x; this.y = def.y; this.dir = def.dir;
    this.poleX = def.x - def.dir * 8.75;
    this.boardX = def.x - def.dir * 1.25;
    this.rimDz = 0; this.rimV = 0;      // rim bend (ft), spring
    this.sway = 0; this.swayV = 0;      // stanchion wobble along the court (ft)
    this.rattle = 0; this.rattlePh = 0; // high-frequency rim shake
    // breakaway: tilt (rad, front of the ring down), latch, loads this frame, short impact pulses
    this.hingeX = this.boardX + def.dir * RIM.hinge;
    this.tilt = 0; this.tiltV = 0; this.latched = true;
    this.hangLoad = 0; this.pulses = [];
    this.shiver = 0; this.shiverPh = 0;  // backboard vibration
    this.events = [];                    // physical events for sound/fx (release, snap, ...)
    this.peakTilt = 0;
    this.net = [];
    for (let j = 0; j <= ROWS; j++) {
      const row = [];
      for (let i = 0; i < COLS; i++) {
        const a = (i / COLS) * Math.PI * 2 + (j % 2) * (Math.PI / COLS);
        const r = RIM_R * (1 - 0.52 * (j / ROWS));   // bottom narrower than the ball, so it always grabs
        const p = { x: this.x + Math.cos(a) * r, y: this.y + Math.sin(a) * r, z: RIM_Z - (j / ROWS) * NET_LEN, a, pin: j === 0 };
        p.px = p.x; p.py = p.y; p.pz = p.z;
        row.push(p);
      }
      this.net.push(row);
    }
    this.links = [];
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const a = this.net[j][i], b = this.net[j + 1][i], c = this.net[j + 1][(i + COLS - 1 + (j % 2)) % COLS];
        // diamond weave: each knot ties to two knots in the row below
        this.links.push([a, b, dist(a, b)], [a, c, dist(a, c)]);
      }
    }
    for (let j = 1; j <= ROWS; j++) for (let i = 0; i < COLS; i++) {
      const a = this.net[j][i], b = this.net[j][(i + 1) % COLS];
      this.links.push([a, b, dist(a, b) * 1.02]);
    }
  }

  jitter() {
    const a = this.rattle;
    return { x: Math.sin(this.rattlePh) * a * 0.05, y: Math.cos(this.rattlePh * 1.31) * a * 0.04, z: Math.sin(this.rattlePh * 0.87) * a * 0.07 };
  }
  rimCenter() {
    const j = this.jitter();
    return { x: this.x + this.sway + j.x, y: this.y + j.y, z: RIM_Z + this.rimDz + j.z - this.tilt * (this.x - this.hingeX) * this.dir };
  }
  // height of the (tilted) ring at a point on it
  rimZAt(x) {
    const j = this.jitter();
    return RIM_Z + this.rimDz + j.z - this.tilt * Math.max(0, (x - this.sway - this.hingeX) * this.dir);
  }
  // the point on the ring nearest (x, y): where a hand grabs it
  rimPoint(x, y) {
    const c = this.rimCenter(), dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) || 1e-3;
    const px = c.x + (dx / d) * RIM_R, py = c.y + (dy / d) * RIM_R;
    return { x: px, y: py, z: this.rimZAt(px) };
  }
  // lever arm of a load at x (distance in front of the hinge)
  arm(x) { return Math.max(0.3, (x - this.hingeX) * this.dir); }

  // ---- loads and impulses
  // a hanging athlete: weight x (1 + swing) in lb at the grip, applied this frame
  hang(lb, x) { this.hangLoad += lb * this.arm(x); }
  // a short hard push on the ring (hands slamming through, ball driven down): lb for `dur` seconds
  // back to rest: still ring, latched, net hanging in its rest shape (tests start from here)
  reset() {
    Object.assign(this, { rimDz: 0, rimV: 0, sway: 0, swayV: 0, rattle: 0, rattlePh: 0, tilt: 0, tiltV: 0, latched: true, hangLoad: 0, pulses: [], shiver: 0, shiverPh: 0, events: [], peakTilt: 0, load: 0 });
    for (let j = 0; j <= ROWS; j++) for (const q of this.net[j]) {
      const r = RIM_R * (1 - 0.52 * (j / ROWS));
      q.x = q.px = this.x + Math.cos(q.a) * r; q.y = q.py = this.y + Math.sin(q.a) * r; q.z = q.pz = RIM_Z - (j / ROWS) * NET_LEN;
    }
  }
  slamImpact(lb, x, dur = 0.04) {
    this.pulses.push({ tq: lb * this.arm(x), life: dur });
    this.rattle = Math.min(1.5, this.rattle + Math.min(1, lb / 400));
    this.shiver = Math.min(1.5, this.shiver + lb / 500);
    this.swayV += Math.min(2.5, lb / 260) * this.dir;
    this.whip(Math.min(2, lb / 220));
  }
  dunk(s = 1) { this.slamImpact(260 * s, this.x + this.dir * RIM_R); this.rimV -= 4 * s; }
  rimHit(s) { this.rattle = Math.min(1.5, this.rattle + s * 0.9); this.rimV -= s * 1.5; this.swayV += s * 0.25 * this.dir; this.pulses.push({ tq: s * 60, life: 0.02 }); }
  whip(s) {
    for (let j = 1; j <= ROWS; j++) for (const p of this.net[j]) {
      const k = (j / ROWS) * s;
      p.pz += 0.06 * k; p.px -= Math.cos(p.a) * 0.03 * k; p.py -= Math.sin(p.a) * 0.03 * k;
    }
  }

  update(dt, t) {
    this.rimV += (-this.rimDz * 950 - this.rimV * 9) * dt; this.rimDz += this.rimV * dt;
    this.swayV += (-this.sway * 110 - this.swayV * 2.2) * dt; this.sway += this.swayV * dt;
    this.rattle *= Math.exp(-5.5 * dt); this.rattlePh += dt * 70;
    this.shiver *= Math.exp(-9 * dt); this.shiverPh += dt * 95;
    // ---- breakaway rim: the load torque decides latched (stiff) vs released (springy) and where
    // the ring wants to sit; it gets there as a damped spring, overshooting back past level
    let tq = this.hangLoad;
    for (const q of this.pulses) { tq += q.tq; q.life -= dt; }
    this.pulses = this.pulses.filter((q) => q.life > 0);
    const tb = RIM.breakLb * this.arm(this.x + this.dir * RIM_R);
    if (this.latched && tq > tb) { this.latched = false; this.events.push({ k: 'release', s: Math.min(2, tq / tb) }); }
    // (released: the spring holds it down while loaded; with the load gone the return springs pull it to level)
    const eq = this.latched ? tq * RIM.latchedDeg : tq > tb * 0.55 ? Math.min(RIM.maxTilt, tb * RIM.latchedDeg + (tq - tb * 0.55) * RIM.releasedDeg) : 0;
    const wn = this.latched ? RIM.wLatched : RIM.wReleased, zt = this.latched ? RIM.zLatched : RIM.zReleased;
    this.tiltV += ((eq - this.tilt) * wn * wn - 2 * zt * wn * this.tiltV) * dt;
    this.tilt += this.tiltV * dt;
    // the bumper stops it rising far above level; the latch catches it again on the way back
    if (this.tilt < -0.05) { this.tilt = -0.05; this.tiltV = Math.abs(this.tiltV) * 0.3; }
    if (this.tilt > RIM.maxTilt) { this.tilt = RIM.maxTilt; this.tiltV = -Math.abs(this.tiltV) * 0.2; this.rattle = Math.min(1.5, this.rattle + 0.3); }
    if (!this.latched && tq < tb * 0.6 && this.tilt < 0.01 && this.tiltV < 0) { this.latched = true; this.events.push({ k: 'snap', s: Math.min(1.5, -this.tiltV / 6) }); this.rattle = Math.min(1.5, this.rattle + 0.4); }
    this.peakTilt = Math.max(this.peakTilt * Math.exp(-2 * dt), this.tilt);
    this.load = tq; this.hangLoad = 0;

    const c = this.rimCenter();
    const top = this.net[0];
    for (const p of top) { p.x = c.x + Math.cos(p.a) * RIM_R; p.y = c.y + Math.sin(p.a) * RIM_R; p.z = this.rimZAt(p.x); }
    const w = windAt(this.x, this.y, t) * 0.6;
    for (let j = 1; j <= ROWS; j++) for (const p of this.net[j]) {
      const vx = (p.x - p.px) * 0.94, vy = (p.y - p.py) * 0.94, vz = (p.z - p.pz) * 0.94;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.x += vx + w * 0.9 * dt * dt; p.y += vy + w * 0.3 * dt * dt; p.z += vz - 18 * dt * dt;
    }
    for (let it = 0; it < 4; it++) {
      for (const [a, b, L] of this.links) {
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const d = Math.hypot(dx, dy, dz) || 1e-6;
        if (d <= L) continue;                       // strings only pull, they don't push
        const k = (d - L) / d;
        const wa = a.pin ? 0 : b.pin ? 1 : 0.5, wb = b.pin ? 0 : a.pin ? 1 : 0.5;
        a.x += dx * k * wa; a.y += dy * k * wa; a.z += dz * k * wa;
        b.x -= dx * k * wb; b.y -= dy * k * wb; b.z -= dz * k * wb;
      }
    }
  }

  // Ball pushes the net knots out of its way; the net drags and centres the ball (swish).
  netCollide(b, dt) {
    const c = this.rimCenter();
    if (Math.abs(b.x - c.x) > 1.4 || Math.abs(b.y - c.y) > 1.4 || b.z > c.z + 0.6 || b.z < c.z - NET_LEN - 0.8) return 0;
    let hits = 0;
    const R = BALL_R + 0.06;
    for (let j = 1; j <= ROWS; j++) for (const p of this.net[j]) {
      const dx = p.x - b.x, dy = p.y - b.y, dz = p.z - b.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < R && d > 1e-5) {
        const k = (R - d) / d;
        p.x += dx * k; p.y += dy * k; p.z += dz * k;
        p.pz += b.vz * dt * 0.25;                    // drag the knot along with the ball
        hits++;
      }
    }
    if (hits) {
      // the cords drag on the ball; once it's INSIDE the net (below the ring, within it) the cone
      // funnels it down the middle. Nothing pulls on a ball that is still on or above the rim.
      const f = Math.min(0.5, hits * dt * 2.2);
      b.vx *= 1 - f; b.vy *= 1 - f; b.vz *= 1 - f * 0.4;
      if (b.z < c.z - 0.1 && Math.hypot(b.x - c.x, b.y - c.y) < RIM_R) { b.vx += (c.x - b.x) * dt * 6; b.vy += (c.y - b.y) * dt * 6; }
      b.netHits = (b.netHits || 0) + hits;
    }
    return hits;
  }

  // ---- drawing
  drawShadow(sctx) {
    const g = (x, y, z) => ({ x: (x + z * SUN.x) * PPF, y: (y + z * SUN.y) * PPF });
    const base = g(this.poleX, this.y, 0), top = g(this.poleX + this.sway * 0.5, this.y, 12.5);
    const arm = g(this.boardX + this.sway, this.y, 12);
    line(sctx, base.x, base.y, top.x, top.y, '#000', 3);
    line(sctx, top.x, top.y, arm.x, arm.y, '#000', 2);
    const b0 = g(this.boardX + this.sway, this.y - 3, 11.5), b1 = g(this.boardX + this.sway, this.y + 3, 11.5);
    line(sctx, b0.x, b0.y, b1.x, b1.y, '#000', 4);
    const c = this.rimCenter();
    for (let i = 0; i < 16; i++) {
      const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2;
      const p0 = g(c.x + Math.cos(a0) * RIM_R, c.y + Math.sin(a0) * RIM_R, c.z), p1 = g(c.x + Math.cos(a1) * RIM_R, c.y + Math.sin(a1) * RIM_R, c.z);
      line(sctx, p0.x, p0.y, p1.x, p1.y, '#000', 1);
    }
    for (const p of this.net[ROWS]) { const q = g(p.x, p.y, p.z); rect(sctx, q.x, q.y, 1, 1, '#000'); }
  }

  // drawBalls(ctx) is called between the back and front halves so a ball can sit inside the net
  draw(ctx, drawBalls) { for (const q of this.pieces(drawBalls)) q.f(ctx); }

  // The hoop as separately drawable pieces, each with a depth (z + HZ*y, like the puppet's body
  // parts) so an athlete at the rim can be depth-sorted WITH it: a hand over the front of the rim,
  // a head under the glass. Pieces draw in world/camera space. (In this array order they reproduce
  // the plain draw exactly.)
  pieces(drawBalls) {
    const ctxOf = (f) => f, out = [], D = (y, z) => z + HZ * y;
    const sw = this.sway, j = this.jitter();
    const bx = this.boardX + sw * 0.9 + j.x * 0.5 + Math.sin(this.shiverPh) * this.shiver * 0.12;
    const c = this.rimCenter();
    out.push({ d: D(this.y, 6), f: ctxOf((ctx) => {
      // padded base + pole + arm
      const pb = P(this.poleX, this.y, 0);
      rect(ctx, pb.x - 4, pb.y - 3, 9, 7, HC.base); rect(ctx, pb.x - 4, pb.y - 3, 9, 2, HC.baseT);
      const ptop = P(this.poleX + sw * 0.5, this.y, 12.5);
      line(ctx, pb.x, pb.y - 1, ptop.x, ptop.y, HC.pole, 4);
      line(ctx, pb.x - 1, pb.y - 1, ptop.x - 1, ptop.y, HC.poleL, 1);
      const armEnd = P(bx, this.y, 12);
      line(ctx, ptop.x, ptop.y, armEnd.x, armEnd.y, HC.pole, 3);
      line(ctx, ptop.x, ptop.y - 1, armEnd.x, armEnd.y - 1, HC.poleL, 1);
      if (HC.old) {
        // vines climbing the pole and along the arm, moss on the footing, rust streaks
        const n = Math.round(pb.y - ptop.y);
        for (let i = 0; i < n; i++) { const s = i / n, x = pb.x + (ptop.x - pb.x) * s, y = pb.y - 1 - i; if (s < 0.85 || i % 3) rect(ctx, Math.round(x + Math.sin(i * 0.5) * 2.2), y, 1, 1, VINE[(i >> 1) % 4]); if (i % 4 === 0 && s < 0.9) rect(ctx, Math.round(x + Math.sin(i * 0.5) * 2.2 + (i % 8 ? 1 : -2)), y, 2, 1, VINE[2 + (i % 2)]); }
        for (let i = 0; i < 14; i++) rect(ctx, Math.round(ptop.x + (armEnd.x - ptop.x) * (i / 14)), Math.round(ptop.y + (armEnd.y - ptop.y) * (i / 14)) + (i % 3 === 0 ? 1 : 0), 1, 1 + (i % 4 === 1 ? 2 : 0), VINE[i % 4]);
        for (let i = 0; i < 9; i++) rect(ctx, pb.x - 4 + ((i * 7) % 9), pb.y - 3 + (i % 3), 1, 1, VINE[(i % 3) + 1]);
        rect(ctx, pb.x + 1, pb.y - 14, 1, 6, '#7a3a22');
      }
    }) });
    out.push({ d: D(this.y, 11.5), f: (ctx) => {
      // backboard (6ft x 3.5ft, seen nearly edge-on)
      const bt = P(bx, this.y - 3, 13.5 + this.rimDz * 0.3), bb = P(bx, this.y + 3, 9.5 + this.rimDz * 0.3);
      rect(ctx, bt.x - 3, bt.y - 1, 7, bb.y - bt.y + 2, HC.edge);
      rect(ctx, bt.x - 2, bt.y, 5, bb.y - bt.y, HC.board);
      rect(ctx, bt.x - 2, bt.y, 1, bb.y - bt.y, HC.boardL);
      rect(ctx, bt.x + 2, bt.y, 1, bb.y - bt.y, HC.boardR);
      if (HC.old) { for (let i = 0; i < bb.y - bt.y; i += 3) rect(ctx, bt.x - 2 + (i * 7) % 5, bt.y + i, 1, 1 + (i % 2), i % 9 < 4 ? VINE[i % 4] : '#8a7d62'); rect(ctx, bt.x - 2, bt.y, 5, 1, VINE[1]); rect(ctx, bt.x + 1, bt.y + 1, 1, 3, VINE[2]); }
      const sq = P(bx, this.y - 1, 11.4 + this.rimDz * 0.3);
      rect(ctx, sq.x - 1, sq.y, 3, Math.round(2 * PPF), HC.sq);
    } });
    const rimPts = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      { const px = c.x + Math.cos(a) * RIM_R; rimPts.push({ a, p: P(px, c.y + Math.sin(a) * RIM_R, this.rimZAt(px)) }); }
    }
    const strands = (ctx, front) => {
      for (const [a, b] of this.links) {
        const mid = Math.sin((a.a + b.a) / 2);
        if ((mid > 0) !== front) continue;
        if (HC.old && b.z < RIM_Z - 0.45 && Math.round(a.a * 7) % 3 !== 0) continue;     // (the old net: rotted away below the top rows, a few strands left)
        const A = P(a.x, a.y, a.z), B = P(b.x, b.y, b.z);
        line(ctx, A.x, A.y, B.x, B.y, front ? HC.netF : HC.netB, 1);
      }
    };
    const rim = (ctx, front) => {
      for (let i = 0; i < rimPts.length; i++) {
        const r0 = rimPts[i], r1 = rimPts[(i + 1) % rimPts.length];
        if ((Math.sin(r0.a) > 0) !== front) continue;
        line(ctx, r0.p.x, r0.p.y, r1.p.x, r1.p.y, front ? HC.rimF : HC.rimB, 2);
      }
    };
    // bracket from board to rim, the back half of the ring and net (anything inside the ring draws
    // after these), then the front of the net and the ring
    out.push({ d: D(c.y - RIM_R, c.z - 0.6), f: (ctx) => {
      const backZ = this.rimZAt(c.x - this.dir * RIM_R), br = P(bx, c.y, backZ), rb = P(c.x - this.dir * RIM_R, c.y, backZ);
      line(ctx, br.x, br.y, rb.x, rb.y, HC.bracket, 2);
      rim(ctx, false); strands(ctx, false);
    } });
    if (drawBalls) out.push({ d: D(c.y - RIM_R, c.z - 0.6) + 0.001, f: () => drawBalls(this) });
    out.push({ d: D(c.y + RIM_R, c.z - 0.5), f: (ctx) => strands(ctx, true) });
    out.push({ d: D(c.y + RIM_R, c.z), f: (ctx) => {
      rim(ctx, true);
      for (const r of rimPts) if (Math.sin(r.a) > 0.6 && Math.cos(r.a) * -this.dir > 0) rect(ctx, r.p.x, r.p.y - 1, 1, 1, HC.glint);
    } });
    return out;
  }

  // where a free ball should sort among the hoop pieces: inside the ring/net it belongs between
  // the back and the front halves; anywhere else, by its own depth
  ballDepth(b) {
    const c = this.rimCenter(), D = (y, z) => z + HZ * y;
    if (Math.hypot(b.x - c.x, b.y - c.y) < RIM_R + 0.25 && b.z > c.z - 1.7 && b.z < c.z + 0.6) return D(c.y - RIM_R, c.z - 0.6) + 0.002;
    return D(b.y, b.z);
  }
}

// ---------------------------------------------------------------- free ball physics
// The ball in the air is a real spinning sphere: gravity, a little air drag, a Magnus push from its
// spin, and contacts (floor, rim, board) that exchange energy between its travel and its spin with
// friction. Backspin is what makes a soft shooter's ball die on the rim instead of kicking out.
// Constants are PROVISIONAL (tunable physics, not per-athlete).
export const PHYS = {
  g: 32,
  drag: 0.0055,        // quadratic air drag (1/ft): ~4 ft/s^2 at shot speed
  magnus: 0.0025,      // lift per (rad/s x ft/s)
  rimE: 0.55, rimMu: 0.28,       // rim: normal restitution, friction
  boardE: 0.62, boardMu: 0.3,    // glass
  groundMu: 0.45,
};
const SHELL = 2 / 3;   // moment of inertia of a hollow ball, in units of m r^2

// acceleration of a ball in flight (shared with the release solver so its prediction is exact)
export function ballAccel(vx, vy, vz, wx, wy, wz, out) {
  const s = Math.hypot(vx, vy, vz), kd = PHYS.drag * s, km = PHYS.magnus;
  out.x = -kd * vx + km * (wy * vz - wz * vy);
  out.y = -kd * vy + km * (wz * vx - wx * vz);
  out.z = -PHYS.g - kd * vz + km * (wx * vy - wy * vx);
  return out;
}

// One contact (normal n points from the surface into the ball): bounce with restitution e and
// trade sliding at the contact point for spin (and back) with friction mu. Returns the normal
// impulse per unit mass (0 if the ball was already leaving).
export function contactImpulse(b, nx, ny, nz, e, mu) {
  const r = BALL_R, wx = b.wx || 0, wy = b.wy || 0, wz = b.wz || 0;
  const rx = -nx * r, ry = -ny * r, rz = -nz * r;                 // centre -> contact point
  // velocity of the contact point
  const ux = b.vx + (wy * rz - wz * ry), uy = b.vy + (wz * rx - wx * rz), uz = b.vz + (wx * ry - wy * rx);
  const un = ux * nx + uy * ny + uz * nz;
  if (un >= 0) return 0;
  const Jn = -(1 + e) * un;
  b.vx += Jn * nx; b.vy += Jn * ny; b.vz += Jn * nz;
  const tx = ux - un * nx, ty = uy - un * ny, tz = uz - un * nz, ut = Math.hypot(tx, ty, tz);
  if (ut > 1e-5) {
    // sliding stops (rolling) or friction runs out, whichever comes first
    const Jt = Math.min(mu * Jn, ut / (1 + 1 / SHELL)), jx = (-tx / ut) * Jt, jy = (-ty / ut) * Jt, jz = (-tz / ut) * Jt;
    b.vx += jx; b.vy += jy; b.vz += jz;
    const k = 1 / (SHELL * r * r);
    b.wx = wx + (ry * jz - rz * jy) * k; b.wy = wy + (rz * jx - rx * jz) * k; b.wz = wz + (rx * jy - ry * jx) * k;
  }
  return Jn;
}

export class FreeBall {
  constructor(x, y, z, vx = 0, vy = 0, vz = 0) {
    Object.assign(this, { x, y, z, vx, vy, vz, wx: 0, wy: 0, wz: 0, spin: 0, life: 9, scored: false, rimHits: 0, t: 0, log: [], upThrough: null, dipped: false });
  }
}

const SURFS = { court: [0.76, 0.9], concrete: [0.72, 1], pavers: [0.66, 1.2], wood: [0.62, 1.2], rubber: [0.55, 1.5], grass: [0.42, 2.2], sand: [0.22, 4] };
const acc = { x: 0, y: 0, z: 0 };

export function stepBall(b, dt, hoops, cb) {
  const r = BALL_R;
  const pz = b.z;
  b.t = (b.t || 0) + dt;
  ballAccel(b.vx, b.vy, b.vz, b.wx || 0, b.wy || 0, b.wz || 0, acc);
  b.vx += acc.x * dt; b.vy += acc.y * dt; b.vz += acc.z * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  // (seams turn with the real spin in the air, with the roll on the floor)
  b.spin += (Math.hypot(b.wx || 0, b.wy || 0, b.wz || 0) * 0.5 + Math.hypot(b.vx, b.vy) * (b.z <= r + 0.02 ? 2 : 0.3)) * dt;
  b.squash = Math.max(0, (b.squash || 0) - dt * 7);
  if (!b.keep) b.life -= dt;
  const surf = ballSurface(b.x, b.y);
  const SURF = SURFS[surf] || [0.7, 1];
  if (surf === 'water') {
    // it floats: bobs on the surface and the waves push it back toward the beach
    if (b.z < 0.5) { b.vz += (0.3 + Math.sin(performance.now() / 400 + b.x) * 0.1 - b.z) * 60 * dt; b.vz *= 1 - 4 * dt; b.vx *= 1 - 1.5 * dt; b.vy -= 2.2 * dt; b.vy *= 1 - 1.2 * dt; }
    if (pz > 0.6 && b.z <= 0.6) { cb.ground?.(b, Math.abs(b.vz), 'water'); b.log?.push({ k: 'ground', t: b.t, x: b.x, y: b.y, z: 0 }); }
  } else if (b.z < r) {
    b.z = r;
    if (b.vz < -2.5) { cb.ground?.(b, -b.vz, surf); b.squash = Math.min(1, -b.vz / 14); b.log?.push({ k: 'ground', t: b.t, x: b.x, y: b.y, z: 0, vn: -b.vz }); }
    if (Math.abs(b.vz) < 2.5 * (1.2 - SURF[0])) b.vz = 0;
    else contactImpulse(b, 0, 0, 1, SURF[0], PHYS.groundMu);
    b.vx *= 0.94; b.vy *= 0.94;
  }
  if (b.z <= r + 0.01 && surf !== 'water') {
    b.vx *= 1 - SURF[1] * dt; b.vy *= 1 - SURF[1] * dt;
    // rolling: the spin settles to match the roll
    const k = Math.min(1, dt * 12);
    b.wx = (b.wx || 0) + (-b.vy / r - (b.wx || 0)) * k; b.wy = (b.wy || 0) + (b.vx / r - (b.wy || 0)) * k; b.wz = (b.wz || 0) * (1 - k);
  }
  const wall = collideBall(b, r, 0.5);
  if (wall > 2.5) cb.wall?.(b, wall);

  for (const h of hoops) {
    const c = h.rimCenter();
    const dx = b.x - c.x, dy = b.y - c.y, hd = Math.hypot(dx, dy) || 1e-4;
    // rim is a torus: find nearest point on the ring
    const qx = c.x + (dx / hd) * RIM_R, qy = c.y + (dy / hd) * RIM_R, qz = h.rimZAt(qx);    // (the ring as it actually sits: tilted when broken away)
    const nx = b.x - qx, ny = b.y - qy, nz = b.z - qz, nd = Math.hypot(nx, ny, nz);
    const minD = r + 0.035;
    if (nd < minD && nd > 1e-5) {
      const ux = nx / nd, uy = ny / nd, uz = nz / nd;
      b.x += ux * (minD - nd); b.y += uy * (minD - nd); b.z += uz * (minD - nd);
      const Jn = contactImpulse(b, ux, uy, uz, PHYS.rimE, PHYS.rimMu);
      if (Jn > 0) {
        const vn = Jn / (1 + PHYS.rimE);
        b.rimHits++;
        b.log?.push({ k: 'rim', t: b.t, x: qx, y: qy, z: qz, vn, h });
        h.rimHit(Math.min(1, vn / 10));
        cb.rim?.(b, vn, h);
      }
    }
    // backboard (front face of the glass; nothing gets through it from either side)
    if (Math.abs(b.y - h.y) < 3 + r && b.z > 9.5 - r && b.z < 13.5 + r) {
      const side = (b.x - h.boardX) * h.dir;
      if (side < r && side > -0.5) {
        b.x = h.boardX + h.dir * r;
        const Jn = contactImpulse(b, h.dir, 0, 0, PHYS.boardE, PHYS.boardMu);
        if (Jn > 0) {
          const vn = Jn / (1 + PHYS.boardE);
          b.log?.push({ k: 'board', t: b.t, x: b.x - h.dir * r, y: b.y, z: b.z, vn, h });
          cb.board?.(b, h, vn); h.swayV += Math.min(0.3, 0.02 * vn) * h.dir;
        }
      }
    }
    // A basket only counts coming DOWN through the ring from above. Going up through it (a ball
    // tossed from underneath) poisons that hoop until the ball has clearly left the cylinder.
    // (Measured against the ring as it moves: a ring jolted up past a ball, or bent down under it,
    // is a crossing too - the ball's height relative to the ring is what counts.)
    const rel = b.z - c.z, prel = b.relZ?.get(h) ?? pz - c.z;
    (b.relZ || (b.relZ = new Map())).set(h, rel);
    // (the ball itself has to be going up: a ring rattling past a ball sitting in it isn't that)
    if (prel < 0 && rel >= 0 && b.vz > 0.5 && hd < RIM_R + 0.1) b.upThrough = h;
    if (b.upThrough === h && (hd > RIM_R + 1.2 || b.z < c.z - 3)) b.upThrough = null;
    if (hd < RIM_R - 0.15 && Math.abs(b.z - c.z) < 0.35) b.dipped = true;
    if (!b.scored && prel > 0 && rel <= 0 && b.vz < 1 && hd < RIM_R - 0.05 && b.upThrough !== h) { b.scored = true; b.scoredAt = b.t; b.log?.push({ k: 'score', t: b.t, x: b.x, y: b.y, z: c.z, h }); cb.score?.(b, h); }
    if (h.netCollide(b, dt) && !b.swished && b.z < c.z - 0.3) { b.swished = true; cb.net?.(b, h); }
  }
}

export function drawFreeBall(ctx, b) {
  freeBallGroundMark(ctx, b);
  drawBallSprite(ctx, b, P(b.x, b.y, b.z));
}
// The ball's height, read off the ground: right below it a contact shadow that shrinks as it rises -
// and once it's well up, a faint ring that stays readable (the higher, the wider and fainter), so a
// ball rolling, bouncing at the waist or flying high above the court never look alike. A ball up in
// the air and coming down somewhere else (a long rebound, a blocked shot, a loose ball - not a shot on
// its way to the rim) also marks where it will land: four small ticks that firm up as it drops.
export function freeBallGroundMark(ctx, b) {
  const R = BALL_R * PPF, h = Math.max(0, b.z - BALL_R), k = Math.min(1, h / 12), g = P(b.x, b.y, 0);
  ctx.globalAlpha = 0.5 * (1 - k * 0.75);
  ellipse(ctx, g.x, g.y + 1, R * (1.15 - k * 0.45), R * (0.6 - k * 0.25), 0, '#1a1424');
  if (h > 2.5) {
    const rr = R * (1.2 + Math.min(1.4, h / 8));
    ctx.globalAlpha = 0.32 * Math.min(1, (h - 2.5) / 2) * (1 - 0.4 * k);
    ellipse(ctx, g.x, g.y + 1, rr, rr * 0.5, 0, (u, v) => (u * u + v * v > 0.7 ? '#1a1424' : null));
  }
  // where it comes down
  const goingIn = b.shot && !b.shot.judged && !b.rimHits && !b.lastTouch;
  if (!goingIn && h > 3.5 && !b.test) {
    const vz = b.vz, tl = (vz + Math.sqrt(vz * vz + 2 * 32.17 * h)) / 32.17;
    const lx = b.x + b.vx * tl, ly = b.y + b.vy * tl;
    if (tl > 0.25 && Math.hypot(lx - b.x, ly - b.y) > 1.5) {
      const L = P(lx, ly, 0), a = Math.min(0.55, 0.15 + 0.4 * (1 - Math.min(1, tl / 1.2)));
      ctx.globalAlpha = a;
      const s = Math.round(2 + Math.min(2, tl * 2));
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) rect(ctx, Math.round(L.x + dx * (s + 1)), Math.round(L.y + dy * (s * 0.6 + 1)), dx ? 2 : 1, dy ? 1 : 1, '#fff2dc');
    }
  }
  ctx.globalAlpha = 1;
}
export const ballScreen = (b) => P(b.x, b.y, b.z);

export function drawFreeBallShadow(sctx, b) {
  disc(sctx, (b.x + b.z * SUN.x) * PPF, (b.y + b.z * SUN.y) * PPF, BALL_R * PPF * 0.9, '#000');
}
