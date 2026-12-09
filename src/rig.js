// The athlete. One continuous physical simulation instead of animation clips:
//
//   intent (stick, sprint/walk, face-up, moves)
//     -> grip-limited momentum: accelerating, braking (needs a planted foot ahead), cutting
//     -> hips follow the momentum, shoulders lead the hips, head leads the shoulders
//     -> capture point (where the body would come to rest) drives every foot placement:
//        steady strides, braking plants, shuffles, backpedals, recovery steps
//     -> balance: when the capture point escapes the feet, steps quicken, arms float out,
//        and past a limit the body stumbles, falls, lies, and gets back up
//     -> jumps: load, takeoff impulse, airborne legs/arms, landing that absorbs force
//     -> skeleton (rigid torso rotated by lean, legs + arms by 2-bone IK)
//     -> ball (ballctl.js): a real ballistic object the hands push, catch and hold
//
// Moves (moves.js) and pedestrian poses (poses.js) only add intent on top of this.
import { gestureOverlay } from './gesture.js';
import { defensePose } from './defense/offball.js';
import { commitUpdate } from './contact/commit.js';
import { DEF_MOVES } from './defense/moves.js';
import { WORLD, SHORE_Y } from './config.js';
import { BASE_LOOK } from './stats.js';
import { Athlete } from './athlete/athlete.js';
import { conditionStep, conditionContact } from './athlete/condition.js';
import { MOVES } from './moves.js';
import { gaitParams } from './gait.js';
import { G, BALL_R, lerp, clamp, wrap, smooth, approach, fwd, rgt, ik, turnToward, distToSegment } from './mathx.js';
import { ballUpdate, ballHandTargets, startDown as planDribble } from './ballctl.js';
export { BALL_R, fwd, rgt, ik } from './mathx.js';

const TRACTION = { court: 1, concrete: 0.97, pavers: 0.9, wood: 0.85, rubber: 1, grass: 0.78, sand: 0.55, water: 0.42 };
const SURF_SPEED = { court: 1, concrete: 1, pavers: 1, wood: 1, rubber: 1, grass: 0.94, sand: 0.72, water: 0.5 };

export class Ball {
  constructor(x, y) { Object.assign(this, { x, y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0, spinRate: 0 }); }
}

export class Player {
  constructor(opts) {
    this.name = opts.name || 'Base Athlete';
    // who this is: attributes -> derived capabilities (p.d). `stats` is the legacy name for attrs.
    this.ath = new Athlete(opts.profile || { attrs: opts.stats || {} });
    this.d = this.ath.d;
    this.stats = this.ath.attrs;
    this.look = { ...BASE_LOOK, ...(opts.look || {}) };
    this.pos = { x: opts.x, y: opts.y };
    this.vel = { x: 0, y: 0 }; this.prevVel = { x: 0, y: 0 }; this.acc = { x: 0, y: 0 }; this.vd = { x: 0, y: 0 };
    this.z = 0; this.vz = 0; this.grounded = true; this.landKick = 0; this.baseZ = 0;
    this.facing = opts.facing ?? 0;
    this.bodyFacing = this.facing; this.torsoAng = this.facing; this.headAng = this.facing;
    this.sOff = 0;
    this.lean = { x: 0, y: 0 }; this.leanV = { x: 0, y: 0 };
    this.crouch = 0.3; this.brakeAmt = 0;
    const r = rgt(this.facing);
    this.feet = [-1, 1].map((side) => ({ side, x: this.pos.x + r.x * side * 0.5, y: this.pos.y + r.y * side * 0.5, z: 0, yaw: this.facing, planted: true, stepping: false, t: 0, dur: 0, fx: 0, fy: 0, fyaw: 0, tx: 0, ty: 0, tyaw: 0, lift: 0 }));
    this.handPos = { '-1': { x: this.pos.x, y: this.pos.y, z: 3 }, '1': { x: this.pos.x, y: this.pos.y, z: 3 } };
    this.J = {};
    this.move = null; this.queued = null;
    this.db = null;                       // dribble brain (dribble/brain.js), given to ball handlers
    this.footReq = null;                  // footwork requests from a dribble move: {side: {f, w}}
    this.stepAt = { '-1': -9, 1: -9 };    // when each foot last touched down
    this.ball = opts.ball || null;
    this.dr = { hand: this.d.hand, phase: 'hand', t: 0, Td: 0.2, Tu: 0.3, T: 0.5, catchSide: this.d.hand, low: 0, bounced: false };
    this.bal = { stumble: 0, wobble: 0, err: 0, state: 'ok', t: 0, dir: { x: 1, y: 0 }, D: { x: 1, y: 0 }, kind: 'fwd', downT: 0.6, getT: 0.8 };
    this.cp = { x: this.pos.x, y: this.pos.y };
    this.jumpState = null; this.spinLeft = 0;
    this.surface = 'court'; this.traction = 1;
    this.ov = {}; this.input = { dir: { x: 0, y: 0 }, moves: [] };
    this.sprinting = false; this.stride = 0; this.time = 0;
    this.seed = (opts.seed ?? 1) | 0;    // this athlete's own random stream (decisions, noise): repeatable runs
    this.computeBody();
  }

  // mulberry32: well mixed from the first draw. reseed() gives the athlete and its brains fresh,
  // repeatable streams (the dribble brain and the shot controller derive theirs from it).
  rng() { let t = (this.seed = (this.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  reseed(s) {
    this.seed = s | 0;
    if (this.db) this.db.seed = ((s * 2654435761) ^ 0x9e3779b9) >>> 0 || 12345;
    if (this.sc) this.sc.seed = ((s * 40503) ^ 0x85ebca6b) >>> 0 || 20261126;
  }

  // change who this athlete is (the body re-solves next frame; d keeps its identity)
  setStats(stats) { for (const [k, v] of Object.entries(stats)) this.ath.profile.attrs[k] = v; this.ath.recompute(); this.stats = this.ath.attrs; this.dr.hand = this.d.hand; }
  setProfile(profile) { this.ath.load(profile); this.stats = this.ath.attrs; this.dr.hand = this.d.hand; this.dr.catchSide = this.d.hand; }
  get down() { return this.bal.state !== 'ok'; }
  // push the ball into the floor now (dribble moves pass a spec: bounce point, catching hand, height, tempo)
  startDown(spec = null) { if (this.ball) planDribble(this, spec); }

  // ------------------------------------------------------------ intent
  // Discrete actions (jump, air spin, shot, toss). Dribble moves are NOT started here: they come
  // from the dribble brain at the moment a hand gets the ball (see dribble/brain.js).
  tryMove(name) {
    // a shot (shoot/controller.js) owns the jump once it has started
    if (name === 'shot') { this.sc?.request(); return; }
    // Space with the ball, attacking the rim (or standing under it): a dunk takeoff, not a plain hop
    if (name === 'jump') { if (this.move?.shot) return; if (this.ball && this.sc?.dunkJump()) return; this.requestJump(this.ball ? 1 : Math.max(0.35, Math.min(1, this.input?.jumpPower ?? 1))); return; }
    // F: a spin in the air; on the floor with the ball, a pump fake (moves.js)
    if (name === 'spin') { if (!this.grounded) this.airSpin(); else if (this.ball && !this.move && !this.jumpState) this.beginMove('pumpFake'); return; }
    // J: the fake (controls-02). While dribbling the dribble brain turns it into a hesitation, a shoulder fake,
    // a step-back dribble or a rocker at the next hand contact (dribble/brain.js fake()).
    if (name === 'fake') {
      if (!this.ball || this.down || !this.grounded || this.jumpState) return;
      // (controls-03) K, then J before leaving the floor: an up-fake - the shot turns into a pump fake
      if (this.move?.shot || this.sc?.wantsBall()) { if (this.sc?.upFake()) { this.beginMove('pumpFake'); this.lastFake = { name: 'upFake', t: this.time, side: 0 }; } return; }
      // (controls-03) holding the ball: a jab step; J again early in it rocks back into a shot look (a rocker step)
      if (this.input?.hold || this.pickedUp || this.dr.phase === 'gather' || (this.move && !this.move.dribble)) {
        const m = this.move;
        if (m?.name === 'jab' && !m.rock && m.t < 0.22) { m.rock = true; m.dur *= 1.7; this.lastFake = { name: 'rockerStep', t: this.time, side: this.lastFake?.side ?? 0 }; return; }
        if (!m && this.dr.phase !== 'flight') this.beginMove('jab');
        return;
      }
      this.db?.fake(this.input);
      return;
    }
    // defensive moves (defense/moves.js): no ball, feet on the floor, nothing else going on
    if (DEF_MOVES[name]) { if (!this.ball && this.grounded && !this.move && !this.jumpState) this.beginMove(name); return; }
    if (!MOVES[name] || !this.ball) return;
    // mid-dribble-move (or mid-flight): wait for the ball to come back to the hand
    if (this.move || (this.dr.phase === 'flight' && this.db)) { this.queued = name; return; }
    if (!this.grounded || this.jumpState) return;
    this.beginMove(name);
  }

  beginMove(name) {
    const def = MOVES[name] || DEF_MOVES[name];
    // (ball moves go at the handler's tempo; a swipe at the athlete's own hand speed)
    const dur = def.dur === Infinity ? Infinity : def.def ? def.dur * (24.5 / (this.d.def?.swipe || 24.5)) : def.dur / this.d.moveSpeed;
    this.move = { name, t: 0, dt: 0, dur };
    def.start?.(this, this.move);
    if (def.def) this.world?.events?.push({ k: 'defMove', by: this, name, t: this.world.time });     // (defense/dstats.js: an attempt)
  }

  // opts (shots): keep - fraction of horizontal momentum carried into the air (1 = all of it),
  // push {x,y} - velocity added by the takeoff (a fade pushes back), loadT - dip time,
  // shot - the shot controls the takeoff (no extra lean push). A landing can load straight
  // into the next jump (a hop step into a jumper).
  requestJump(power = 1, opts = {}) {
    if (!this.grounded || this.down || (this.jumpState && this.jumpState.phase !== 'land')) return false;
    this.jumpState = { phase: 'load', t: 0, power, loadT: opts.loadT ?? this.d.loadTime * (0.75 + 0.35 * power), opts };
    // one-foot takeoff: the free leg's knee comes up through the load, the takeoff foot pushes last
    if (opts.foot) {
      if (this.gaitS) this.gaitS.on = false;          // (the stride cycle hands the legs over to the takeoff)
      const free = this.feet[opts.foot > 0 ? 0 : 1], f = fwd(opts.dir ?? this.bodyFacing), d = this.d;
      this.startStep(free, { x: this.pos.x + f.x * 0.55 * d.legScale - rgt(this.bodyFacing).x * opts.foot * 0.3 * d.hipScale, y: this.pos.y + f.y * 0.55 * d.legScale - rgt(this.bodyFacing).y * opts.foot * 0.3 * d.hipScale }, this.jumpState.loadT + 0.12);
      free.lift = 0.75 * d.legScale;
    }
    return true;
  }

  // each press asks for another full turn; what you can't finish before touching down lands with you
  airSpin() {
    if (this.grounded) return;
    const dir = this.spinLeft ? Math.sign(this.spinLeft) : this.input.dir.x * -Math.sin(this.facing) + this.input.dir.y * Math.cos(this.facing) < 0 ? -1 : 1;
    this.spinLeft += dir * Math.PI * 2;
  }

  // ------------------------------------------------------------ main update
  update(dt, input) {
    // (controls-03) the ball picked up (a pump fake out of the dribble) stays held, as if N, until it leaves the
    // hands; jab and go lets the hold go once - until the key itself is let go
    if (!this.ball) this.pickedUp = false;
    if (!input.hold) this.releaseHold = false;
    if (this.pickedUp && !input.hold) input = { ...input, hold: true };
    else if (this.releaseHold && input.hold) input = { ...input, hold: false };
    this.time += dt; this.input = input;
    if (this.surfaceAt) this.surface = this.surfaceAt(this.pos.x, this.pos.y);
    this.traction = (TRACTION[this.surface] ?? 1) * (1 - (this.wet || 0) * 0.2);
    this.db?.pre(dt, input);
    this.sc?.pre(dt, input);
    this.passTarget = input.passTo || null;              // (where a pass goes, if the controller asked for one)
    // a defensive move (a swipe) ends the moment this athlete has the ball: no reach finishing with it in hand
    if (this.ball && this.move && DEF_MOVES[this.move.name]) { const dm = this.move; this.move = null; dm.touched = true; DEF_MOVES[dm.name].end?.(this, dm); }
    if (!this.down) for (const name of input.moves || []) this.tryMove(name);

    if (!this.move?.dribble && !this.down) this.footReq = null;   // (a dribble move / recovery step re-asks each frame)
    let ov = {};
    if (this.down) ov = this.fallPose();
    else if (this.move) {
      const m = this.move; m.t += dt; m.dt = dt;
      if (m.dribble) ov = this.db.body(m, dt) || {};
      else if (m.shot) { ov = this.sc.body(m, dt) || {}; if (ov.done) { this.move = null; ov = {}; } }
      else {
        const def = MOVES[m.name] || DEF_MOVES[m.name];
        const u = m.dur === Infinity ? 0 : m.t / m.dur;
        ov = def.update(this, Math.min(1, u), m) || {};
        if (ov.done || u >= 1) { this.move = null; ov = {}; this.ov = ov; def.end?.(this, m); }
      }
    } else if (this.poseFn) ov = this.poseFn(this, dt) || {};
    else if (input.def && !this.ball) ov = defensePose(this, input.def, dt) || {};      // defending: stance and arms (defense/offball.js)
    else if (this.db) ov = this.db.idle() || {};
    // (controls-03) jab and go: the pivot foot stays down until the first dribble is out of the hand - whatever the
    // dribble does with the body meanwhile (lifting it first is a travel: handle/footwork.js)
    if (this.goT != null && this.time - this.goT < 0.4 && this.ball && this.dr.phase !== 'flight' && this.fw?.pivot != null && !this.down) ov = { ...ov, pivot: this.fw.pivot, speedMul: Math.min(ov.speedMul ?? 1, 0.5) };
    // body language on top (arms and head only; dropped the moment anything real happens: gesture.js)
    if (this.gesture || this.micro || this.posture || this.mood?.embarrassment > 0.3) ov = gestureOverlay(this, ov, input, dt);
    this.ov = ov;
    // arms held out wide (a box-out): they take up room - the body contact counts them (contact/body.js)
    this.wideArms = (this.wideArms || 0) + ((ov.wideArms || 0) - (this.wideArms || 0)) * Math.min(1, dt * 10);

    if (this.hangState) this.hanging(dt, ov);       // on the rim: the hang pendulum placed the body
    else {
      this.locomote(dt, input, ov);
      this.airborne(dt, input);
      this.balanceUpdate(dt, input);
    }
    this.updateFeet(dt, ov);
    this.secondary(dt);
    this.computeBody();
    if (this.ball) ballUpdate(this, dt, input);
    this.solveArms(dt, input);
    // what all that cost the body, and what it can give next (athlete/condition.js: the one stamina model)
    conditionStep(this, dt, input);
  }

  // ------------------------------------------------------------ momentum, grip, facing, lean, crouch
  locomote(dt, input, ov) {
    const d = this.d, v = this.vel, down = this.down;
    // (a committed finish steers its own line: a layup keeps attacking, a euro step cuts sideways)
    let dir = down || ov.sit ? { x: 0, y: 0 } : ov.dir || input.dir;
    // a stray dribble: the body bends its path toward the ball to keep it (ballctl.js sets dr.chase)
    const ch = this.ball && this.dr?.phase === 'flight' && this.dr.chase && this.time - this.dr.chase.t < 0.06 ? this.dr.chase : null;
    if (ch && !down && !ov.sit && this.grounded) {
      const cx = ch.x - this.pos.x, cy = ch.y - this.pos.y, cl = Math.hypot(cx, cy) || 1, k = d.ballChase ?? 0.55;
      const wl = Math.hypot(dir.x, dir.y), bx = dir.x * (1 - k) + (cx / cl) * k * Math.max(1, wl), by = dir.y * (1 - k) + (cy / cl) * k * Math.max(1, wl);
      const bl = Math.hypot(bx, by); if (bl > 1e-3) dir = { x: bx / bl, y: by / bl };
    }
    const hasDir = dir.x !== 0 || dir.y !== 0;
    const lockAng = down ? null : ov.faceAt ?? input.faceAt ?? null;
    this.sprinting = !!(input.sprint && hasDir && !input.walk);
    let top = input.speed ?? (input.walk ? d.walkSpeed : d.runSpeed * (this.sprinting ? d.sprintMul : 1));
    if (hasDir && lockAng != null) {
      const rel = Math.cos(Math.atan2(dir.y, dir.x) - lockAng);
      const k = rel > 0.55 ? 1 : rel > -0.4 ? d.slideMul : d.backpedalMul;   // defensive slide / backpedal are slower (lateral quickness)
      // (an explicit speed - an AI or a test asking for one - is capped by the same physical limit)
      top = input.speed == null ? top * k : Math.min(top, d.runSpeed * k);
      if (rel <= 0.55) this.sprinting = false;
    }
    top *= (SURF_SPEED[this.surface] ?? 1) * Math.min(1, ov.speedMul ?? 1) * (1 - Math.min(0.55, this.bal.stumble * 0.45));
    // (realism-04 ballSprint: how much of the sprint survives dribbling is this athlete's own - high-speed handling, the hand it's in)
    if (this.ball && this.sprinting) top *= (d.ballSprintK ?? 0.95) * (this.dr.hand !== d.hand ? d.weakSprintK ?? 1 : 1);
    // what the body can actually give right now (a tired body asked to sprint still tries: it just
    // doesn't get there - the condition charges the trying)
    const cv = this.cond?.perf.vAvail;
    if (cv != null && cv < Infinity) top = Math.min(top, cv * (SURF_SPEED[this.surface] ?? 1));
    this.vd.x = dir.x * top; this.vd.y = dir.y * top;

    // grip: you can only push against the ground with a planted foot
    const planted = this.feet.reduce((n, f) => n + (f.planted ? 1 : 0), 0);
    const grip = this.traction * (!this.grounded ? 0.1 : planted ? 1 : 0.7);
    const sp = Math.hypot(v.x, v.y), hx = sp > 0.3 ? v.x / sp : 0, hy = sp > 0.3 ? v.y / sp : 0;
    const dvx = this.vd.x - v.x, dvy = this.vd.y - v.y;
    const along = dvx * hx + dvy * hy;
    let px = dvx - hx * along, py = dvy - hy * along;
    // hard braking needs a foot planted out in front of the body
    const brakeFoot = this.feet.some((f) => f.planted && (f.x - this.pos.x) * hx + (f.y - this.pos.y) * hy > 0.25 * d.legScale);
    let aAcc = d.accel * grip;
    const aBrake = d.decel * grip * (brakeFoot ? 1 : 0.62), aTurn = d.accel * d.cut * grip * 1.2 / (1 + sp * 0.03);
    // a committed defender taking it back the other way (contact/commit.js): an instability kick
    if (input.def && !this.ball) commitUpdate(this, dir, dt);
    // a defender turning to run (drop step / crossover step): until the hips have opened toward the
    // run, the legs can't drive into it - the slower the hip turn (def.hipTurn), the bigger the cost
    if (input.def && lockAng == null && hasDir && this.grounded) {
      const off = Math.abs(wrap(Math.atan2(dir.y, dir.x) - this.bodyFacing));
      if (off > 1.0) aAcc *= 1 - clamp((off - 1.0) / 1.6, 0, 1) * clamp((d.def?.hipTurn ?? 0.2) / 0.2, 0.6, 1.5) * 0.5;
    }
    // wanting to stop/reverse: the swinging foot hurries down to plant and start braking
    if (along < -6 && this.grounded) for (const f of this.feet) if (f.stepping && f.t > 0.3) f.t = Math.min(1, f.t + dt / f.dur);
    const la = along < 0 ? Math.max(along, -aBrake * dt) : Math.min(along, aAcc * dt);
    const pl = Math.hypot(px, py);
    // push-off: a foot planted on the OUTSIDE of the turn lets you push sideways harder (that's what
    // a good plant on a crossover buys you). Never more top speed; only how sharply you redirect.
    let kPlant = 1;
    if (this.grounded && sp > 4 && pl > 1e-3 && (this.move?.dribble || this.move?.shot)) {
      const ux = px / pl, uy = py / pl;
      let out = -9;
      for (const f of this.feet) if (f.planted) out = Math.max(out, -((f.x - this.pos.x) * ux + (f.y - this.pos.y) * uy));
      const o0 = 0.35 * d.hipScale, exit = this.move?.plan?.exit ?? 1;
      kPlant = out > o0 ? 1 + 0.18 * exit * Math.min(1, (out - o0) / (0.5 * d.hipScale)) * (0.6 + 0.4 * this.crouch) : 1;
    }
    const pm = aTurn * kPlant * dt;
    if (pl > pm) { px *= pm / pl; py *= pm / pl; }
    if (!down) { v.x += hx * la + px; v.y += hy * la + py; }
    // pivoting on a planted foot (spin move): the hips swing around it instead of travelling on
    if (ov.orbit && this.grounded && !down) {
      const pf = this.feet[ov.orbit.side > 0 ? 1 : 0];
      const rx = this.pos.x - pf.x, ry = this.pos.y - pf.y, r = Math.hypot(rx, ry) || 1e-3;
      const R0 = clamp(r, 0.45 * d.legScale, 0.85 * d.legScale), corr = (R0 - r) * 8;
      const ox = (-ry / r) * ov.orbit.w * R0 + (rx / r) * corr, oy = (rx / r) * ov.orbit.w * R0 + (ry / r) * corr;
      v.x = approach(v.x, ox, 16, dt); v.y = approach(v.y, oy, 16, dt);
    }
    this.brakeAmt = approach(this.brakeAmt, along < -2 && sp > 4 ? Math.min(1, -along / 14) : 0, 10, dt);
    // asking for more than the surface can give at speed: feet can slip
    if (this.grounded && sp > 9 && hasDir) {
      const rev = -(dir.x * hx + dir.y * hy);
      if (rev > 0.3) this.bal.stumble += dt * rev * (Math.max(0, 0.97 - this.traction) * 7 + Math.max(0, sp - 1.165 * d.runSpeed) * 0.05) / d.stability;
    }
    if (down) { const fr = Math.min(1, dt * 5 * this.traction); v.x -= v.x * fr; v.y -= v.y * fr; }
    if (ov.sit) { v.x = 0; v.y = 0; this.pos.x = approach(this.pos.x, ov.sit.x, 8, dt); this.pos.y = approach(this.pos.y, ov.sit.y, 8, dt); }

    this.pos.x += v.x * dt; this.pos.y += v.y * dt;
    if (!this.unclamped) { this.pos.x = clamp(this.pos.x, 1.5, WORLD.w - 1.5); this.pos.y = clamp(this.pos.y, 23.2, SHORE_Y + 3); }
    if (this.collide && !ov.sit) { const hit = this.collide(this); if (hit && hit.vn > 0) this.impact(hit); }
    const g = this.groundAt ? this.groundAt(this.pos.x, this.pos.y) : 0;
    this.baseZ = approach(this.baseZ, ov.sit ? 0 : g, 14, dt);

    // ---- hips follow momentum; shoulders lead; head leads the shoulders
    const spN = Math.hypot(v.x, v.y);
    let hipWant = this.facing;
    if (ov.sit) hipWant = ov.sit.a;
    else if (ov.facingAbs != null && !this.move) hipWant = ov.facingAbs;
    else if (lockAng != null) {
      const off = wrap(Math.atan2(v.y, v.x) - lockAng);
      // running sideways opens the hips toward the run; backpedalling keeps them square
      hipWant = lockAng + (spN > 2 && Math.abs(off) < 2.2 ? clamp(off, -1, 1) * 0.7 * Math.min(1, spN / 8) : 0);
    } else if (hasDir) hipWant = spN > 2.5 ? Math.atan2(v.y, v.x) : Math.atan2(dir.y, dir.x);
    const rate = down ? 0 : d.turnRate * (this.grounded ? 1 : 0.1) / (1 + spN * 0.045);
    if (!(this.move && ov.facingAbs != null)) this.facing = turnToward(this.facing, hipWant, rate * dt);
    this.sOff = approach(this.sOff, ov.facingOffset ?? 0, 16, dt);
    this.bodyFacing = this.move && ov.facingAbs != null ? ov.facingAbs : this.facing + this.sOff;
    const look = ov.headAbs ?? (input.lookAt ? Math.atan2(input.lookAt.y - this.pos.y, input.lookAt.x - this.pos.x) : null);
    let torsoWant = hipWant + this.sOff + (ov.torsoTwist ?? 0);
    if (lockAng != null) torsoWant = lockAng + (ov.torsoTwist ?? 0);
    if (this.ball && !this.move && this.dr.phase !== 'gather') torsoWant -= this.dr.hand * (input.protect ? 0.6 : 0.12);   // turn the ball side away
    if (look != null && lockAng == null && !this.move) torsoWant += clamp(wrap(look - torsoWant), -0.7, 0.7) * 0.45;
    if (ov.torsoAbs != null) this.torsoAng = ov.torsoAbs;
    else if (!down) this.torsoAng = turnToward(this.bodyFacing, turnToward(this.torsoAng, torsoWant, 15 * dt), d.twist);
    const headWant = look ?? torsoWant;
    if (ov.headAbs != null) this.headAng = ov.headAbs;
    else this.headAng = turnToward(this.torsoAng, turnToward(this.headAng, headWant, 14 * dt), 1.15);

    // ---- lean into acceleration (forward when driving, back when braking, into turns)
    const ax = (v.x - this.prevVel.x) / Math.max(dt, 1e-4), ay = (v.y - this.prevVel.y) / Math.max(dt, 1e-4);
    this.prevVel.x = v.x; this.prevVel.y = v.y;
    this.acc.x = approach(this.acc.x, clamp(ax, -80, 80), 12, dt); this.acc.y = approach(this.acc.y, clamp(ay, -80, 80), 12, dt);
    let lx = clamp(this.acc.x * 0.013, -0.55, 0.55) + v.x * 0.012, ly = clamp(this.acc.y * 0.013, -0.55, 0.55) + v.y * 0.012;
    if (ov.lean) { const f = fwd(this.bodyFacing), r = rgt(this.bodyFacing), k = d.kH; lx += (f.x * ov.lean.f + r.x * ov.lean.r) * k; ly += (f.y * ov.lean.f + r.y * ov.lean.r) * k; }
    // movement-type posture: drive phase leans hard into the run, backpedal keeps the chest over the toes
    const gt = this.gaitS?.on ? this.gaitS.type : null;
    if (gt === 'drive' || gt === 'backpedal') { const f = fwd(this.bodyFacing), k = gt === 'drive' ? 0.32 : 0.18; lx += f.x * k; ly += f.y * k; }
    // tired: bent forward from the hips (more at a stand and a walk than in a run); straining to go
    // faster than the body can: the head and chest go out ahead (athlete/condition.js look)
    const cl = this.cond?.look;
    if (cl && this.grounded && !this.move && !down && (cl.lean > 0.01 || cl.strain > 0.02)) {
      const f = fwd(this.bodyFacing), k = (cl.lean * (1 - 0.5 * clamp(spN / 14, 0, 1)) + 0.28 * cl.strain) * d.kH;
      lx += f.x * k; ly += f.y * k;
    }
    const w = this.bal.wobble;
    lx += this.bal.dir.x * w * 0.75; ly += this.bal.dir.y * w * 0.75;
    if (ov.leanAbs) { lx = ov.leanAbs.x; ly = ov.leanAbs.y; }
    const K = ov.leanAbs ? 60 : 150, C = ov.leanAbs ? 14 : 18;
    this.leanV.x += ((lx - this.lean.x) * K - this.leanV.x * C) * dt;
    this.leanV.y += ((ly - this.lean.y) * K - this.leanV.y * C) * dt;
    this.lean.x += this.leanV.x * dt; this.lean.y += this.leanV.y * dt;
    // (lying down on purpose - stretched out on a bench, ov.lie - lets the torso go flat, like being down)
    const maxL = (down || ov.lie ? 2.6 : 0.9 + this.bal.wobble * 0.4) * d.kH, ll = Math.hypot(this.lean.x, this.lean.y);
    if (ll > maxL) { this.lean.x *= maxL / ll; this.lean.y *= maxL / ll; }

    // ---- knees: an athletic stance with the ball, softer walking, deeper when braking/landing/unsteady
    this.landKick = Math.max(0, this.landKick - dt * 2.2);
    let base = (this.ball ? 0.3 : input.speed != null ? 0.06 : 0.14) + Math.min(spN, 16) * 0.007 + this.brakeAmt * 0.38 + w * 0.3 + (input.protect && this.ball ? 0.3 : 0) + (input.walk ? -0.1 : 0);
    // working the ball (live handling): hips down into a low, athletic stance
    if (this.ball && this.db) base += this.db.live * 0.2 * (1 - Math.min(1, spN / 16));
    // bending down to scoop a loose ball: knees and hips go as low as the ball is
    const rf = !this.ball && this.reachFor;
    if (rf) {
      const near = clamp(1.6 - Math.hypot(rf.x - this.pos.x, rf.y - this.pos.y) / 2.2, 0, 1), low = clamp(1 - rf.z / 3.2, 0, 1);
      base += near * low * 0.75;
      this.lean.x += ((rf.x - this.pos.x) * 0.35 * near * low - this.lean.x * 0.2) * dt * 6; this.lean.y += ((rf.y - this.pos.y) * 0.35 * near * low - this.lean.y * 0.2) * dt * 6;
    }
    const gtype = this.gaitS?.on ? this.gaitS.type : null;
    base += { slide: 0.32, chop: 0.22, drive: 0.12, backpedal: 0.12, sprint: -0.06 }[gtype] || 0;
    if (this.jumpState?.phase === 'load') base = 0.5 + 0.3 * this.jumpState.power;
    if (!this.grounded) base = this.vz > 0 ? 0.05 : 0.15;
    this.crouch = approach(this.crouch, clamp((ov.crouch ?? base) + this.landKick, 0, 1), this.jumpState?.phase === 'load' ? 22 : 13, dt);
  }

  // Hanging from the rim: position and velocity come from the pendulum (dunk/hang.js); here only the
  // orientation and posture follow (no ground, no gravity integration while the hands hold on).
  hanging(dt, ov) {
    this.grounded = false; this.jumpState = null;
    const a = ov.facingAbs ?? this.facing;
    this.facing = a; this.bodyFacing = a; this.torsoAng = ov.torsoAbs ?? a; this.headAng = ov.headAbs ?? a;
    if (ov.leanAbs) { this.lean.x += (ov.leanAbs.x - this.lean.x) * Math.min(1, dt * 14); this.lean.y += (ov.leanAbs.y - this.lean.y) * Math.min(1, dt * 14); }
    this.leanV.x = 0; this.leanV.y = 0;
    this.crouch += (0.1 - this.crouch) * Math.min(1, dt * 10);
  }

  // ------------------------------------------------------------ vertical: load, takeoff, air, landing
  airborne(dt, input) {
    const j = this.jumpState;
    if (j) {
      j.t += dt;
      if (j.phase === 'load' && j.t >= j.loadT) this.takeoff(input);
      else if (j.phase === 'land' && j.t > 0.3) this.jumpState = null;
    }
    if (this.grounded) return;
    this.vz -= G * dt; this.z += this.vz * dt;
    if (this.spinLeft) {
      // rotating in the air: angular speed limited by the athlete; whatever is left lands with you
      const tLeft = (this.vz + Math.sqrt(Math.max(0, this.vz * this.vz + 2 * G * Math.max(0, this.z)))) / G;
      // (a 360 finish whips round as fast as the athlete can, to get the ball back to the rim)
      const rate = this.spinFast ? this.d.spinRate : Math.min(this.d.spinRate, Math.abs(this.spinLeft) / Math.max(0.1, tLeft));
      const step = Math.sign(this.spinLeft) * Math.min(Math.abs(this.spinLeft), rate * dt);
      this.facing = wrap(this.facing + step); this.torsoAng = wrap(this.torsoAng + step * 1.08); this.headAng = wrap(this.headAng + step * 1.12);
      for (const f of this.feet) f.yaw = wrap(f.yaw + step);
      this.spinLeft -= step;
      if (Math.abs(this.spinLeft) < 1e-3) this.spinLeft = 0;
    }
    if (this.z <= 0 && this.vz < 0) this.land();
  }

  takeoff(input) {
    const j = this.jumpState, d = this.d;
    const quality = Math.min(1, this.crouch / 0.55);
    const o = j.opts || {};
    this.vz = (o.jv ?? d.jumpVel) * j.power * (0.8 + 0.2 * quality) * (this.surface === 'sand' ? 0.82 : 1) * (1 - this.bal.wobble * 0.3) + (o.vzAdd || 0);
    if (o.keep != null) { this.vel.x *= o.keep; this.vel.y *= o.keep; }
    if (o.push) { this.vel.x += o.push.x * this.traction; this.vel.y += o.push.y * this.traction; }
    if (!o.shot) { this.vel.x += input.dir.x * 1.5; this.vel.y += input.dir.y * 1.5; }     // a little extra push the way you lean
    j.from = { x: this.pos.x, y: this.pos.y, feet: this.feet.map((f) => ({ side: f.side, x: f.x, y: f.y })) };
    this.lastTakeoff = j.from;
    this.grounded = false; this.z = 0.01; j.phase = 'air'; j.t = 0;
    this.world?.events?.push({ k: 'takeoff', by: this, vz: this.vz, t: this.world.time });             // (defense/dstats.js: block attempts)
    for (const f of this.feet) { f.planted = false; f.stepping = false; }
    this.onTakeoff?.(this);
  }

  land() {
    const d = this.d, impact = -this.vz, v = this.vel, sp = Math.hypot(v.x, v.y);
    this.z = 0; this.vz = 0; this.grounded = true;
    this.jumpState = { phase: 'land', t: 0 };
    const f = fwd(this.facing), r = rgt(this.facing);
    const fwdV = v.x * f.x + v.y * f.y, latV = v.x * r.x + v.y * r.y;
    this.landKick = clamp((impact / 26) * (1.25 - 0.5 * d.landing), 0.12, 0.85);
    // awkward landings: big drop, sliding sideways, going backwards, still spinning
    let bad = Math.max(0, impact - 21) * 0.035 + Math.max(0, Math.abs(latV) - 6) * 0.055 + Math.max(0, -fwdV - 4.5) * 0.07 + Math.max(0, sp - 15) * 0.02 + Math.abs(this.spinLeft) * 0.4;
    bad *= (1.35 - 0.7 * d.landing) / d.stability * (this.surface === 'sand' ? 0.7 : 1) * (1 + (this.wet || 0) * 0.4);
    this.spinLeft = 0; this.spinFast = false;
    // (a shot's landing: how well this athlete handles what that shot demanded)
    bad *= this.ov?.land?.demand ?? 1;
    this.addInstability(bad, sp > 1 ? v : f);
    // the foot nearer the ground point touches first, the other reaches for where the body is going
    const gz = this.groundAt ? this.groundAt(this.pos.x, this.pos.y) : 0;
    const first = this.ov?.land?.first;
    for (const ft of this.feet) { if (first && ft.side !== first) continue; ft.planted = true; ft.stepping = false; ft.z = gz; }
    if (first) {
      // one-foot landing (a fade off one leg): the other leg comes down to catch the momentum
      const other = this.feet[first > 0 ? 0 : 1];
      this.startStep(other, this.footTarget(other.side, 0.16, this.ov), 0.16);
    } else if (sp > 3 && !this.ov?.land?.stick) {     // (a hop that sticks the landing on two feet: no step)
      const w0 = Math.sqrt(G / (d.hipZ + 0.5 * d.kH)), cx = this.pos.x + v.x / w0, cy = this.pos.y + v.y / w0;
      const far = this.feet.reduce((a, b) => (Math.hypot(b.x - cx, b.y - cy) > Math.hypot(a.x - cx, a.y - cy) ? b : a));
      this.startStep(far, this.footTarget(far.side, 0.18, this.ov), 0.18);
    }
    this.onLand?.(this, impact);
  }

  // ------------------------------------------------------------ balance
  balanceUpdate(dt, input) {
    const b = this.bal, d = this.d;
    if (b.state !== 'ok') { this.fallStep(dt, input); return; }
    // capture point: where the body would have to step to come to rest
    const w0 = Math.sqrt(G / (d.hipZ + 0.5 * d.kH));
    this.cp.x = this.pos.x + this.vel.x / w0; this.cp.y = this.pos.y + this.vel.y / w0;
    let err = 0;
    if (this.grounded) {
      const pf = this.feet.filter((f) => f.planted);
      if (pf.length === 2) err = distToSegment(this.cp.x, this.cp.y, pf[0].x, pf[0].y, pf[1].x, pf[1].y);
      else if (pf.length === 1) err = Math.hypot(this.cp.x - pf[0].x, this.cp.y - pf[0].y);
      err = Math.max(0, err - 0.35 * (d.footLen / 0.975));
      // (running is a controlled fall: the capture point is ALWAYS ahead of the feet, so it drives
      // foot placement but is not itself a reason to lose balance. Instability only comes from
      // things that actually upset an athlete: impacts, shoves, slips, bad landings, over-rotation.)
    }
    b.err = err;
    b.stumble = Math.max(0, b.stumble - dt * d.recover * (this.grounded ? 1 : 0.3));
    b.wobble = approach(b.wobble, clamp((b.stumble - 0.12) * 1.6, 0, 1), 9, dt);
    if (b.stumble >= 1 && this.grounded) this.fall(b.dir);
  }

  addInstability(amount, dir) {
    if (!(amount > 0)) return;
    this.bal.stumble += amount;
    if (dir) { const l = Math.hypot(dir.x, dir.y); if (l > 1e-3) this.bal.dir = { x: dir.x / l, y: dir.y / l }; }
  }

  // A shove from outside (bumping into someone): velocity kick scaled by mass/strength + instability.
  push(vx, vy, stagger = 0.35) {
    const m = this.d.stability;
    conditionContact(this, Math.hypot(vx, vy) / m, vx / m, vy / m);
    this.vel.x += vx / m; this.vel.y += vy / m;
    this.leanV.x += (vx * 1.2) / m; this.leanV.y += (vy * 1.2) / m;
    this.landKick = Math.max(this.landKick, stagger * 0.6);
    this.addInstability((Math.hypot(vx, vy) * stagger * 0.14) / m, { x: vx, y: vy });
  }

  // Body contact with another athlete (contact/body.js has already exchanged the momentum, so no
  // velocity here): the body answers the jolt it took - the trunk rocks, a big one staggers and puts
  // the hands up - scaled by how solidly this athlete absorbs contact.
  contactHit(dvx, dvy, from = null) {
    const dv = Math.hypot(dvx, dvy);
    if (dv < 0.05) return;
    conditionContact(this, dv, dvx, dvy);
    const brace = this.d.ct?.brace ?? this.d.stability;
    this.leanV.x += dvx * 0.9 / brace; this.leanV.y += dvy * 0.9 / brace;
    if (dv > 2.5) this.landKick = Math.max(this.landKick, Math.min(0.45, (dv - 2.5) * 0.07));
    this.addInstability((Math.max(0, dv - 2.2) * 0.075 * (this.grounded ? 1 : 1.3)) / brace, { x: dvx, y: dvy });
    if (dv > 5.5) this.brace = { t: 0.3, nx: dvx / dv, ny: dvy / dv };
    if (dv > 3.5) this.onImpact?.(this, dv * 1.5, false, from);
  }

  // Ran into something solid. Shin-high things (benches, planter walls) can trip you over them.
  impact(hit) {
    const { nx, ny, vn, h } = hit;
    if (vn < 5) return;
    this.vel.x += nx * vn * 0.3; this.vel.y += ny * vn * 0.3;
    this.brace = { t: 0.4, nx, ny };
    const trip = h != null && h <= this.d.hipZ * 0.83 && vn > 9;
    this.addInstability(((vn - 5) * (trip ? 0.13 : 0.08)) / this.d.stability, trip ? { x: -nx, y: -ny } : { x: nx, y: ny });
    this.onImpact?.(this, vn, trip);
  }

  fall(dir) {
    const b = this.bal, l = Math.hypot(dir.x, dir.y) || 1, D = { x: dir.x / l, y: dir.y / l };
    const f = fwd(this.facing), r = rgt(this.facing), df = D.x * f.x + D.y * f.y, ds = D.x * r.x + D.y * r.y;
    b.kind = df > 0.45 ? 'fwd' : df < -0.45 ? 'back' : ds > 0 ? 'right' : 'left';
    b.state = 'fall'; b.t = 0; b.D = D; b.downT = 0.55 + this.rng() * 0.6;
    if (this.move?.dribble) this.db?.abort('fell');
    if (this.move?.shot) this.sc?.abort('fell');
    this.hangState = null;
    this.move = null; this.queued = null; this.jumpState = null; this.spinLeft = 0; this.footReq = null;
    for (const ft of this.feet) { ft.stepping = false; ft.planted = true; }
    this.onFall?.(this, b.kind);
  }

  fallStep(dt, input) {
    const b = this.bal; b.t += dt;
    const moving = input.dir.x !== 0 || input.dir.y !== 0;
    if (b.state === 'fall' && b.t > 0.42) { b.state = 'down'; b.t = 0; this.onHitGround?.(this); }
    else if (b.state === 'down' && (b.t > b.downT || (moving && b.t > 0.35))) { b.state = 'getup'; b.t = 0; b.getT = (0.8 / (0.7 + this.d.coordination * 0.6)) * this.d.getupK; }
    else if (b.state === 'getup' && b.t > b.getT) { b.state = 'ok'; b.stumble = 0.2; b.wobble = 0.35; this.landKick = 0.35; }
  }

  // Body targets on the way down, on the ground, and getting back up.
  fallPose() {
    const b = this.bal, D = b.D, Pp = { x: -D.y, y: D.x }, p = this.pos, d = this.d;
    const u = b.state === 'fall' ? smooth(b.t / 0.42) : b.state === 'down' ? 1 : 1 - smooth(b.t / b.getT);
    const kH = d.kH, at = (k, m, z) => ({ x: p.x + (D.x * k + Pp.x * m) * kH, y: p.y + (D.y * k + Pp.y * m) * kH, z: z * kH });
    const mix = (a, b2, k) => ({ x: lerp(a.x, b2.x, k), y: lerp(a.y, b2.y, k), z: lerp(a.z ?? 0, b2.z ?? 0, k) });
    const r = rgt(this.facing);
    let pose;
    if (b.kind === 'fwd') pose = { hipZ: 1.35, lean: 2.1, hands: [at(2.2, -0.75, 0.2), at(2.2, 0.75, 0.2)], feet: [at(-1.5, -0.55, 0), at(-1.5, 0.55, 0)], knee: { x: D.x, y: D.y, z: -1.2 } };
    else if (b.kind === 'back') pose = { hipZ: 0.5, lean: 0.85, hands: [at(1.0, -0.8, 0.15), at(1.0, 0.8, 0.15)], feet: [at(-1.9, -0.5, 0), at(-1.9, 0.5, 0)], knee: { x: -D.x, y: -D.y, z: 0.8 } };
    else pose = { hipZ: 0.6, lean: 1.5, hands: [at(1.5, -0.5, 0.15), at(0.5, 0.9, 0.9)], feet: [at(-1.2, -0.7, 0), at(-1.0, 0.6, 0)], knee: { x: -D.x, y: -D.y, z: 0.6 } };
    const stand = d.hipZ * 0.8;
    const bounce = b.state === 'down' && b.t < 0.15 ? Math.sin((b.t / 0.15) * Math.PI) * 0.12 : 0;
    const ov = { down: { z: lerp(stand, pose.hipZ * kH, u) + bounce }, leanAbs: { x: D.x * pose.lean * kH * u, y: D.y * pose.lean * kH * u }, crouch: 0.85 * u, speedMul: 0 };
    // everything blends continuously between a standing stance and the ground pose, so going
    // down and getting up never drags a foot or snaps a limb
    const standFoot = (s) => ({ x: p.x + r.x * s * 0.5 * d.hipScale, y: p.y + r.y * s * 0.5 * d.hipScale, z: 0 });
    const outHand = (s) => { const o = at(0.9, s * 1.0, 0); o.z = d.shoulderZ * 0.75; return o; };
    ov.feet = { '-1': mix(standFoot(-1), pose.feet[0], u), 1: mix(standFoot(1), pose.feet[1], u) };
    ov.hands = { '-1': mix(outHand(-1), pose.hands[0], u), 1: mix(outHand(1), pose.hands[1], u) };
    if (u > 0.4) ov.kneeHint = pose.knee;
    return ov;
  }

  // ------------------------------------------------------------ feet
  footTarget(side, dur, ov) {
    const f = fwd(this.bodyFacing), r = rgt(this.bodyFacing), v = this.vel, d = this.d;
    const sp = Math.hypot(v.x, v.y), want = Math.hypot(this.vd.x, this.vd.y);
    const w0 = Math.sqrt(G / (d.hipZ + 0.5 * d.kH));
    // braking: put the foot near the capture point so it can stop the body; otherwise under the moving body
    const braking = want < sp - 3;
    const lead = dur * 0.85 + (sp > 1 && !braking ? 0.05 : 0);
    // braking plant: a comfortable stride (~2ft) ahead of where the hips will be, not a lunge
    const ahead = braking && sp > 2 ? (Math.min(2.1, 0.5 + sp * 0.09) * d.legScale) / sp : 0;
    void w0;
    const q = this.footReq?.[side];
    const stance = (0.36 + this.crouch * 0.2) * d.hipScale * d.stanceK + (ov.stanceWide || 0) + this.bal.wobble * 0.3 + this.brakeAmt * 0.1 + (q?.w || 0) * d.legScale + (this.ball && this.db ? this.db.live * 0.14 * d.hipScale : 0);
    // athletic stagger when still: the ball-side foot drops back (whichever hand that is)
    const ff = q ? (q.f || 0) * d.legScale : ov.footFwd ? ov.footFwd(side) : side * d.hand * (this.ball ? -0.12 : 0.05) * d.legScale * (sp < 1 ? 1 : 0);
    return { x: this.pos.x + v.x * (lead + ahead) + r.x * side * stance + f.x * ff, y: this.pos.y + v.y * (lead + ahead) + r.y * side * stance + f.y * ff };
  }

  startStep(ft, target, dur) {
    const d = this.d, sp = Math.hypot(this.vel.x, this.vel.y);
    // can't step further than the leg reaches from where the hips will be
    const hx = this.pos.x + this.vel.x * dur, hy = this.pos.y + this.vel.y * dur;
    const maxR = (d.thigh + d.shin) * 0.8, dx = target.x - hx, dy = target.y - hy, dl = Math.hypot(dx, dy);
    if (dl > maxR) { target = { x: hx + (dx / dl) * maxR, y: hy + (dy / dl) * maxR }; if (this.bal.wobble > 0.2) this.addInstability(0.05, this.vel); }
    Object.assign(ft, {
      planted: false, stepping: true, t: 0, dur, fx: ft.x, fy: ft.y, fz: ft.z, fyaw: ft.yaw, tx: target.x, ty: target.y,
      tyaw: this.bodyFacing + ft.side * (sp > 3 ? 0.08 : 0.18), lift: (0.12 + sp * 0.018) * d.legScale + this.bal.wobble * 0.12 + (this.surface === 'sand' ? 0.05 : 0),
    });
  }

  updateFeet(dt, ov) {
    const d = this.d, sp = Math.hypot(this.vel.x, this.vel.y);
    if (ov.feet) {
      // feet placed by a pose (sitting, pedalling, a fall): glide to targets
      for (const ft of this.feet) {
        const tg = ov.feet[ft.side];
        if (!tg) continue;
        ft.stepping = false; ft.planted = true;
        ft.x = approach(ft.x, tg.x, 12, dt); ft.y = approach(ft.y, tg.y, 12, dt);
        ft.z = approach(ft.z, tg.z ?? (this.groundAt ? this.groundAt(ft.x, ft.y) : 0), 12, dt);
        ft.yaw = turnToward(ft.yaw, this.bodyFacing, 6 * dt);
      }
      this.stride += sp * dt;
      return;
    }
    if (!this.grounded) {
      // airborne legs stay UNDER the hips: knees drive up on the way up, then the legs lengthen
      // toward the floor on the way down with the leading foot reaching a little forward
      const f = fwd(this.facing), r = rgt(this.facing), vf = this.vel.x * f.x + this.vel.y * f.y;
      const leg = d.thigh + d.shin, hipW = this.z + (this.baseZ || 0) + d.hipZ;
      const rising = this.vz > 0;
      const tl = (this.vz + Math.sqrt(Math.max(0, this.vz * this.vz + 2 * G * Math.max(0, this.z)))) / G;
      // (a jump shot keeps the legs long under the body: ov.air.reach; a plain jump tucks them)
      const reachDown = ov.air?.reach != null ? Math.max(ov.air.reach, rising ? 0 : lerp(0.92, 0.62, clamp(tl / 0.3, 0, 1)))
        : rising ? 0.55 : lerp(0.92, 0.62, clamp(tl / 0.35, 0, 1));
      const sp2 = Math.hypot(this.vel.x, this.vel.y), vh = sp2 > 0.5 ? { x: this.vel.x / sp2, y: this.vel.y / sp2 } : f;
      // a shot can shape the legs in the air: a knee driving up (layup), one leg kicked out toward
      // the rim (fade), both knees tucked forward (a hanging jumper)
      const air = ov.air, af = air?.dir != null ? fwd(air.dir) : f;
      for (const ft of this.feet) {
        const lead = ft.side === this.d.hand ? 1 : -1;
        const fwdOff = rising ? -0.15 * lead : clamp(vf * 0.03, -0.35, 0.5) * (lead > 0 ? 1 : 0.2);
        let tx = this.pos.x + r.x * ft.side * 0.42 * d.hipScale + vh.x * fwdOff, ty = this.pos.y + r.y * ft.side * 0.42 * d.hipScale + vh.y * fwdOff;
        let reach = reachDown * (lead > 0 ? 1 : 0.94);
        if (air) {
          const kick = air.kick?.side === ft.side ? air.kick.amt : 0, knee = air.knee?.side === ft.side ? air.knee.amt : 0, tuck = air.tuck || 0;
          // (a dunk: a leg trailing back behind the hips - side 0 = both - and the knees spread apart)
          const back = air.back && (air.back.side === ft.side || air.back.side === 0) && !knee ? air.back.amt : 0, wide = air.wide || 0;
          const fo = (kick * 0.85 - tuck * 0.35 + knee * 0.25 - back * 0.6) * leg;
          tx += af.x * fo + r.x * ft.side * wide * 0.35 * leg; ty += af.y * fo + r.y * ft.side * wide * 0.35 * leg;
          reach *= 1 - kick * 0.32 - tuck * 0.3 - knee * 0.45 - back * 0.28;
        }
        ft.x = approach(ft.x, tx, 16, dt); ft.y = approach(ft.y, ty, 16, dt);
        ft.z = Math.max(this.baseZ || 0, hipW - leg * reach);
        ft.yaw = turnToward(ft.yaw, this.facing + ft.side * 0.1, 8 * dt);
        ft.planted = false; ft.stepping = false;
      }
      this.gaitS && (this.gaitS.on = false);
      return;
    }
    this.stride += sp * dt;
    // moving with intent: the stride cycle drives the feet (reactive stepping handles the rest)
    const want = Math.hypot(this.vd.x, this.vd.y);
    const wk = d.walkSpeed / 4.806;   // (thresholds relative to this athlete's walking pace)
    if ((sp > 2.2 * wk || (want > 2.5 * wk && sp > 0.8 * wk)) && !ov.footFwd && !ov.pivot && !this.down) { this.gait(dt, ov, sp); return; }
    if (this.gaitS?.on) {
      // leaving the gait: feet in the air finish as quick settling steps
      this.gaitS.on = false;
      for (const ft of this.feet) if (!ft.planted) this.startStep(ft, this.footTarget(ft.side, 0.14, ov), 0.14);
    }
    for (const ft of this.feet) {
      const gz = this.groundAt ? this.groundAt(ft.x, ft.y) : 0;
      if (ft.stepping) {
        ft.t += dt / ft.dur;
        // early in the swing the foot can still adjust to where it's needed (reacting to the stick)
        if (ft.t < 0.5) { const nt = this.footTarget(ft.side, ft.dur * (1 - ft.t), this.ov); ft.tx = approach(ft.tx, nt.x, 4, dt); ft.ty = approach(ft.ty, nt.y, 4, dt); }
        const k = smooth(Math.min(1, ft.t));
        ft.x = lerp(ft.fx, ft.tx, k); ft.y = lerp(ft.fy, ft.ty, k);
        // (a foot that starts the step in the air, e.g. after a one-foot landing, comes down from there)
        ft.z = lerp(Math.max(gz, ft.fz ?? gz), gz, k) + Math.sin(Math.PI * Math.min(1, ft.t)) * ft.lift;
        ft.yaw = ft.fyaw + wrap(ft.tyaw - ft.fyaw) * k;
        if (ft.t >= 1) { ft.stepping = false; ft.planted = true; ft.z = gz; this.lastStepT = this.time; this.stepAt[ft.side] = this.time; this.onStep?.(ft, sp, 'step'); }
      } else {
        ft.z = gz;
        // the pivot foot turns with the hips on the ball of the foot
        if (ov.pivot === ft.side) { ft.yaw = turnToward(ft.yaw, this.bodyFacing + ft.side * 0.1, 18 * dt); continue; }
        // a planted foot only pivots (on the ball of the foot) when the hips twist too far over it
        const off = wrap(this.bodyFacing + ft.side * 0.12 - ft.yaw);
        if (Math.abs(off) > 0.55) ft.yaw = wrap(ft.yaw + Math.sign(off) * Math.min(Math.abs(off) - 0.55, 7 * dt));
      }
    }
    // choose the next step: the foot furthest from where it's needed, trailing foot first
    const urgency = this.bal.wobble;
    // (a dribble move that asks for footwork gets quick, small adjustment steps: a split step)
    const dur = clamp(0.36 - sp * 0.011, 0.15, 0.36) / d.cadence / (1 + urgency * 0.8) / (this.footReq ? 1.8 : this.move ? 1.15 : 1);
    const thresh = (0.17 + sp * 0.042) * d.legScale * (1 - urgency * 0.5);
    const hx = sp > 0.5 ? this.vel.x / sp : 0, hy = sp > 0.5 ? this.vel.y / sp : 0;
    let best = null, bestScore = 0, bestT = null;
    for (const ft of this.feet) {
      if (ft.stepping || ov.pivot === ft.side) continue;
      const other = this.feet[ft.side > 0 ? 0 : 1];
      // (a dribble move can split the stance with both feet at once, like a split step)
      if (other.stepping && !(sp > 0.62 * d.runSpeed && other.t > 0.45) && !(this.footReq && other.t > 0.25)) continue;
      const tg = this.footTarget(ft.side, dur, this.ov);
      const err = Math.hypot(tg.x - ft.x, tg.y - ft.y);
      const behind = -((ft.x - this.pos.x) * hx + (ft.y - this.pos.y) * hy);
      const score = err + Math.max(0, behind) * 0.25;
      if (err > thresh && score > bestScore) { best = ft; bestScore = score; bestT = tg; }
    }
    if (best) this.startStep(best, bestT, dur);
  }

  // ------------------------------------------------------------ the stride cycle
  // Both feet share one phase; each foot spends `duty` of the cycle planted (stance) and the rest
  // in the air (swing). Cadence, duty, knee lift, where the foot strikes relative to the hips and
  // how wide the feet track all depend on the KIND of movement, chosen from momentum + intent:
  //   walk / jog / run / sprint, an acceleration "drive", braking chop steps, defensive slide
  //   (wide, never crossing), backpedal. Swing feet always aim for where the hips WILL be at
  //   touchdown, so planted feet never slide and never trail out of reach.
  movementType(sp) {
    const v = this.vel, f = fwd(this.bodyFacing), hx = v.x / (sp || 1), hy = v.y / (sp || 1);
    const rel = hx * f.x + hy * f.y, want = Math.hypot(this.vd.x, this.vd.y);
    const accAlong = this.acc.x * hx + this.acc.y * hy;
    const t = this.d.tier, R = this.d.runSpeed;
    if (want < sp - 3 && sp > 0.473 * R) return 'chop';
    if (Math.abs(rel) < 0.55) return 'slide';
    if (rel <= -0.55) return 'backpedal';
    if (accAlong > 7 && sp > 3 && sp < 1.02 * R) return 'drive';
    return sp < t.jog ? 'walk' : sp < t.run ? 'jog' : sp < t.sprint ? 'run' : 'sprint';
  }

  gait(dt, ov, sp) {
    const d = this.d, g = this.gaitS || (this.gaitS = { phase: 0, on: false, type: 'walk' });
    const type = this.movementType(sp);
    g.type = type;
    const P = gaitParams(type, sp, d);
    const cad = P[0] * d.cadence * (ov.cadenceK || 1), duty = P[1], lift = P[2] * (this.surface === 'sand' ? 1.2 : 1) * (this.cond?.look.liftK ?? 1), strike = P[3];
    const width = P[4] + (ov.stanceWide || 0) * 0.6 + this.bal.wobble * 0.2;   // (P[4] already body-scaled)
    const cycleT = 2 / cad;
    const v = this.vel, hx = v.x / (sp || 1), hy = v.y / (sp || 1);
    const r = rgt(this.bodyFacing);
    const off = (s) => (s === 1 ? 0 : 0.5);
    if (!g.on) {
      // start the cycle with the foot that is furthest behind lifting first
      g.on = true;
      const back = this.feet.reduce((a, b) => (((b.x - this.pos.x) * hx + (b.y - this.pos.y) * hy) < ((a.x - this.pos.x) * hx + (a.y - this.pos.y) * hy) ? b : a));
      g.phase = duty - off(back.side) + 0.001;
    }
    // a planted foot nearing full stretch quickens the whole cycle so it lifts in time
    // (athletes chop their steps instead of overreaching)
    let stretch = 0;
    for (const ft of this.feet) if (ft.planted) stretch = Math.max(stretch, Math.hypot(ft.x - this.pos.x, ft.y - this.pos.y) / ((d.thigh + d.shin) * 0.64));
    const quicken = stretch > 0.85 ? 1 + (stretch - 0.85) * 6 : 1;
    g.phase = (g.phase + (dt / cycleT) * quicken) % 1; g.cycleT = cycleT;
    // braking chop steps plant out in front of the hips
    const brakeAhead = type === 'chop' ? Math.min(1.6, 0.4 + sp * 0.07) * d.legScale : 0;
    // the stance sweeps evenly under the hips: the foot lands about half a stance-length ahead so
    // it leaves about the same distance behind (never trailing past what the leg can reach)
    const strikeEff = Math.max(strike, 0.5 * sp * duty * cycleT - 0.22 * d.legScale);
    const ahead = Math.min((d.thigh + d.shin) * 0.6, strikeEff + brakeAhead);   // never lunge past what the leg can take
    for (const ft of this.feet) {
      const s = ft.side, gz = this.groundAt ? this.groundAt(ft.x, ft.y) : 0;
      const psi = (g.phase + off(s) + 1) % 1;
      if (psi < duty) {
        if (!ft.planted) { ft.planted = true; ft.stepping = false; ft.z = gz; ft.yaw = ft.tyaw ?? ft.yaw; this.lastStepT = this.time; this.stepAt[ft.side] = this.time; this.onStep?.(ft, sp, type); }
        ft.z = gz;
        const offY = wrap(this.bodyFacing + s * 0.1 - ft.yaw);
        if (Math.abs(offY) > 0.5) ft.yaw = wrap(ft.yaw + Math.sign(offY) * Math.min(Math.abs(offY) - 0.5, 8 * dt));
        continue;
      }
      // swing
      // liftoff: remember where the foot is RELATIVE TO THE BODY; the swing is planned in the body's frame
      if (ft.planted) { ft.planted = false; ft.stepping = true; ft.fx = ft.x; ft.fy = ft.y; ft.fyaw = ft.yaw; ft.rx0 = ft.x - this.pos.x; ft.ry0 = ft.y - this.pos.y; }
      const u = (psi - duty) / (1 - duty);
      const tLeft = (1 - u) * (1 - duty) * cycleT;
      // a dribble move can ask for this foot to land wider / further forward or back
      const q = this.footReq?.[s], fb = q ? fwd(this.bodyFacing) : null;
      const qw = (q?.w || 0) * d.legScale, qf = (q?.f || 0) * d.legScale;
      const tx = this.pos.x + v.x * tLeft + hx * ahead + r.x * s * (width + qw) + (q ? fb.x * qf : 0);
      const ty = this.pos.y + v.y * tLeft + hy * ahead + r.y * s * (width + qw) + (q ? fb.y * qf : 0);
      ft.tx = tx; ft.ty = ty;
      const k = smooth(u);
      // heel recovery: early in the swing the foot comes up behind (heel toward the glutes) before
      // the knee drives it forward; bigger at sprint speed
      // body-relative swing: from where it left (behind) to where it must land (ahead of the hips at
      // touchdown), so the foot always travels forward under the body. The heel rises early (recovery
      // toward the glutes), then the knee drives the foot through.
      const r1x = tx - (this.pos.x + v.x * tLeft), r1y = ty - (this.pos.y + v.y * tLeft);
      const rx0 = ft.rx0 ?? (ft.fx - this.pos.x), ry0 = ft.ry0 ?? (ft.fy - this.pos.y);
      ft.x = this.pos.x + lerp(rx0, r1x, k); ft.y = this.pos.y + lerp(ry0, r1y, k);
      ft.z = gz + Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.85) * lift;
      const yawT = type === 'slide' || type === 'backpedal' ? this.bodyFacing + s * 0.1 : Math.atan2(hy, hx) + s * 0.06;
      ft.tyaw = yawT;
      ft.yaw = ft.fyaw + wrap(yawT - ft.fyaw) * k;
      ft.t = u; ft.dur = (1 - duty) * cycleT;
    }
  }

  // hair/ribbon lag for styled characters (pedestrians)
  secondary(dt) {
    const hh = this.hair || (this.hair = { x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0 });
    hh.vx += ((-this.vel.x * 0.03 - this.leanV.x * 0.08 - hh.x) * 90 - hh.vx * 9) * dt;
    hh.vy += ((-this.vel.y * 0.03 - this.leanV.y * 0.08 - hh.y) * 90 - hh.vy * 9) * dt;
    hh.vz += ((-this.vz * 0.02 - hh.z) * 90 - hh.vz * 9) * dt;
    hh.x += hh.vx * dt; hh.y += hh.vy * dt; hh.z += hh.vz * dt;
  }

  // ------------------------------------------------------------ skeleton
  computeBody() {
    const d = this.d, J = this.J, ov = this.ov || {};
    const ck = 1 - 0.26 * clamp(this.crouch, 0, 1);
    const f = fwd(this.bodyFacing), r = rgt(this.bodyFacing), tr = rgt(this.torsoAng);
    let bob = 0;
    for (const ft of this.feet) if (ft.stepping) bob = Math.max(bob, Math.sin(Math.PI * Math.min(1, ft.t)) * (0.04 + Math.hypot(this.vel.x, this.vel.y) * 0.004) * d.legScale);
    // breathing: the condition's rate and depth (recent exertion), the shoulders rising with each breath
    const cl = this.cond?.look, breathe = cl ? Math.sin(this.time * 2.4 + cl.phase) * cl.breathAmp : Math.sin(this.time * 2.4) * 0.03;
    const tiredIdle = cl && this.grounded && !this.move && !ov.nod ? 1 : 0;
    const seat = ov.sit || ov.ride, base = this.z + (this.baseZ || 0);
    const sitBack = this.crouch * 0.24;
    const hipZ = seat ? seat.z + 0.35 : ov.down ? ov.down.z : base + d.hipZ * ck + bob;
    const P = this.pos, L = this.lean;
    J.hipC = { x: P.x - f.x * sitBack + L.x * 0.12, y: P.y - f.y * sitBack + L.y * 0.12, z: hipZ };
    J.hip = {};
    for (const s of [-1, 1]) J.hip[s] = { x: J.hipC.x + r.x * s * d.hipHalf, y: J.hipC.y + r.y * s * d.hipHalf, z: hipZ };
    // rigid torso from hips to shoulders, tilted by the lean (its length never stretches)
    const Lt = d.shoulderZ - d.hipZ, tf = fwd(this.torsoAng);
    let lx = L.x + tf.x * sitBack * 0.9, ly = L.y + tf.y * sitBack * 0.9;
    const ll = Math.hypot(lx, ly);
    if (ll > Lt * 0.97) { lx *= (Lt * 0.97) / ll; ly *= (Lt * 0.97) / ll; }
    const vz = Math.sqrt(Math.max(0.01, Lt * Lt - lx * lx - ly * ly));
    const ax = (k) => ({ x: J.hipC.x + (lx / Lt) * Lt * k, y: J.hipC.y + (ly / Lt) * Lt * k, z: hipZ + vz * k });
    J.chest = ax((d.chestZ - d.hipZ) / Lt); J.chest.z += breathe;
    J.shC = ax(1);
    J.sh = {};
    // (reaching overhead lifts that shoulder blade: ov.shrug[side] 0..1)
    const shBreath = cl ? breathe * 0.5 * cl.shoulders - cl.drop * tiredIdle : 0;
    for (const s of [-1, 1]) J.sh[s] = { x: J.shC.x + tr.x * s * d.shoulderHalf, y: J.shC.y + tr.y * s * d.shoulderHalf, z: J.shC.z + (ov.shrug?.[s] || 0) * d.shrug + shBreath };
    const hf = fwd(this.headAng), nod = ov.nod || (cl ? cl.nod * tiredIdle : 0);
    J.neck = ax(1.06);
    const hd = ax((d.headZ - d.hipZ) / Lt);
    J.head = { x: hd.x + hf.x * (0.05 + nod * 0.25), y: hd.y + hf.y * (0.05 + nod * 0.25), z: hd.z - nod * 0.2 };
    J.knee = {}; J.ankle = {};
    for (const ft of this.feet) {
      const s = ft.side, fy = fwd(ft.yaw);
      const ankle = { x: ft.x - fy.x * 0.12 * d.kH, y: ft.y - fy.y * 0.12 * d.kH, z: ft.z + d.ankleZ };
      // knees track over the toes
      // knees point the way the hips face (a touch outward), never splayed sideways
      void fy;
      const hint = ov.kneeHint || { x: f.x + r.x * s * 0.1, y: f.y + r.y * s * 0.1, z: seat ? 0.8 : 0.05 };
      const sol = ik(J.hip[s], ankle, d.thigh, d.shin, hint);
      J.knee[s] = sol.mid; J.ankle[s] = sol.end;
      // never draw a foot detached from its leg: if the leg can't reach, the foot comes with it
      const ex = sol.end.x - ankle.x, ey = sol.end.y - ankle.y;
      if (ex * ex + ey * ey > 0.0025) { ft.x += ex; ft.y += ey; }
    }
  }

  // ------------------------------------------------------------ arms
  solveArms(dt, input) {
    const d = this.d, J = this.J, ov = this.ov;
    const f = fwd(this.bodyFacing), tf = fwd(this.torsoAng), tr = rgt(this.torsoAng);
    const sp = Math.hypot(this.vel.x, this.vel.y);
    const targets = {};
    // 1) arms counter-swing with the LEGS: each hand mirrors the opposite foot (so they always agree)
    const cla = this.cond?.look, run = clamp((sp - 6) / 8, 0, 1), amp = clamp(sp / 7, 0.2, 1.25) * (cla ? cla.armK + 0.35 * cla.strain : 1);
    for (const s of [-1, 1]) {
      const opp = this.feet[s > 0 ? 0 : 1];
      const legF = (opp.x - J.hipC.x) * f.x + (opp.y - J.hipC.y) * f.y;
      // hand travels from beside the hip (back) up toward the chest (front), elbow bent, drifting
      // toward the midline on the forward swing, like a real arm drive
      // walking: nearly straight arms hang to mid-thigh and swing; running: elbows bend ~90deg
      const sw = clamp(legF * 0.5 * amp, -0.42, 0.7), fw = Math.max(0, sw);
      const hang = J.sh[s].z - (d.upperArm + d.foreArm) * 0.9;
      // running: upper arm hangs, forearm forward (an L), hand rises on the forward swing
      const fwdOff = lerp(0.05, 0.2 + run * 0.5, run) + sw;
      const zRun = J.sh[s].z - d.upperArm * 0.95 + fw * 0.55 - Math.max(0, -sw) * 0.2;
      targets[s] = {
        x: J.sh[s].x + tf.x * fwdOff + tr.x * s * (0.12 - fw * 0.3 * run),
        y: J.sh[s].y + tf.y * fwdOff + tr.y * s * (0.12 - fw * 0.3 * run),
        z: lerp(hang + fw * 0.35, zRun, run),
      };
    }
    // defensive slide: active hands, arms out wide and low (no crossing feet, no arm pump)
    const kA = d.armScale;
    if (this.gaitS?.on && this.gaitS.type === 'slide') for (const s of [-1, 1]) targets[s] = { x: J.sh[s].x + (tr.x * s * 1.3 + tf.x * 0.5) * kA, y: J.sh[s].y + (tr.y * s * 1.3 + tf.y * 0.5) * kA, z: J.hipC.z + 0.55 * kA };
    // 2) jumping: arms load back, drive up, then spread for the landing
    const j = this.jumpState;
    if (j?.phase === 'load') for (const s of [-1, 1]) targets[s] = { x: J.hipC.x + (-tf.x * 0.85 + tr.x * s * 0.45) * kA, y: J.hipC.y + (-tf.y * 0.85 + tr.y * s * 0.45) * kA, z: J.hipC.z + 0.15 };
    else if (!this.grounded) for (const s of [-1, 1]) targets[s] = this.vz > 4 ? { x: J.sh[s].x + tf.x * 0.5 * kA, y: J.sh[s].y + tf.y * 0.5 * kA, z: J.sh[s].z + 1.5 * kA } : { x: J.sh[s].x + (tr.x * s * 1.1 + tf.x * 0.5) * kA, y: J.sh[s].y + (tr.y * s * 1.1 + tf.y * 0.5) * kA, z: J.sh[s].z - 0.1 };
    // 3) unsteady: arms float out for balance
    const w = this.bal.wobble;
    if (w > 0.05) for (const s of [-1, 1]) {
      const o = { x: J.sh[s].x + (tr.x * s * 1.6 + tf.x * 0.3) * kA, y: J.sh[s].y + (tr.y * s * 1.6 + tf.y * 0.3) * kA, z: J.sh[s].z + 0.25 };
      const k = Math.min(1, w * 1.4), t = targets[s];
      targets[s] = { x: lerp(t.x, o.x, k), y: lerp(t.y, o.y, k), z: lerp(t.z, o.z, k) };
    }
    // 4) about to hit something: hands up to brace
    if (this.brace) {
      this.brace.t -= dt;
      for (const s of [-1, 1]) targets[s] = { x: J.chest.x + (-this.brace.nx * 1.4 + tr.x * s * 0.4) * kA, y: J.chest.y + (-this.brace.ny * 1.4 + tr.y * s * 0.4) * kA, z: J.chest.z + 0.1 };
      if (this.brace.t <= 0) this.brace = null;
    }
    // 5) reaching for a loose ball / catching one that's coming
    if (!this.ball && this.reachFor && !this.down) {
      const rb = this.reachFor, s = (rb.x - J.hipC.x) * tr.x + (rb.y - J.hipC.y) * tr.y >= 0 ? 1 : -1;
      targets[s] = { x: rb.x, y: rb.y, z: rb.z + 0.2 };
      if (rb.z > 1.5) targets[-s] = { x: rb.x - tr.x * s * 0.5, y: rb.y - tr.y * s * 0.5, z: rb.z };
    }
    // 6) the ball, 7) explicit pose/move targets
    if (this.ball && !this.down) Object.assign(targets, ballHandTargets(this, targets, input));
    if (ov.hands) for (const s of [-1, 1]) if (ov.hands[s]) targets[s] = ov.hands[s];
    J.elbow = {}; J.hand = {};
    const contact = this.ball && (this.dr.phase === 'hand' || this.dr.phase === 'carry' || this.dr.phase === 'gather' || this.dr.phase === 'shot');
    this.wrist = ov.wrist || null;      // wrist flex (follow-through "gooseneck"), drawn by the puppet
    for (const s of [-1, 1]) {
      const h = this.handPos[s], t = targets[s];
      const k = contact ? 55 : this.down ? 16 : ov.hands ? (ov.handK ?? 18) : 28;
      h.x = approach(h.x, t.x, k, dt); h.y = approach(h.y, t.y, k, dt); h.z = approach(h.z, t.z, k, dt);
      // pole: hand below the shoulder -> elbow points back (slightly out); hand overhead -> elbow points down
      const above = h.z > J.sh[s].z - 0.2;
      const pole = ov.elbowPole?.[s] || (above ? { x: -tf.x * 0.3, y: -tf.y * 0.3, z: -1 } : { x: tr.x * s * 0.3 - tf.x * 0.7, y: tr.y * s * 0.3 - tf.y * 0.7, z: -0.6 });
      const sol = ik(J.sh[s], h, d.upperArm, d.foreArm, pole);
      J.elbow[s] = sol.mid; J.hand[s] = sol.end;
    }
  }
}
