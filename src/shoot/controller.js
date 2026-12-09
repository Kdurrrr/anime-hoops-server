// The shot, as a body action. Runs as the player's current move (p.move.shot), so momentum, feet,
// balance and arms keep simulating underneath it; it only adds intent: where the ball goes in the
// hands, how deep the legs load, when the jump happens and what it keeps, how the legs and torso
// ride in the air, when the fingers let go, and how it lands.
//
//   K tap  -> the athlete releases at their own natural moment (form + attributes)
//   K hold -> the ball stays up at the set point (hang); it leaves when K is let go (or before
//             the feet come down)
import { coverage } from '../defense/coverage.js';
import { G, fwd, rgt, clamp, lerp, smooth, wrap } from '../mathx.js';
import { RIM_Z } from '../config.js';
import { shotContext, isThree } from './context.js';
// how much a full contest (coverage 1) multiplies the release error (provisional; calibrated against the
// contest-distance research: roughly -3 to -4% FG per foot of closeness, a hand up mattering most)
const CONTEST_K = 1.2;
import { selectShot } from './select.js';
import { planShot } from './techniques.js';
import { releaseSigma } from './accuracy.js';
import { greenWindow, gradeRelease, GREEN } from './green.js';
import { solveLaunch, solveAt, launchAngle, backspin, gaussFrom, spinFor, flyTo } from './release.js';
import { CAL } from './calibration.js';
import { selectFinish, planFinish, finishBody } from './finish.js';
import { planDunk, dunkBody } from '../dunk/body.js';
import { dunkWindow, bodyState, dunkCeiling, needHeight } from '../dunk/reach.js';

const mixp = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });

export class ShotController {
  constructor(p, hoops) {
    this.p = p; this.hoops = hoops;
    this.pending = null; this.held = false;
    this.seed = 20261126;
    this.noError = false;            // (tests: a perfect release, to prove the physics needs no help)
    this.log = [];
    this.last = null;                // the plan of the latest shot (debug)
    this.info = { tech: '-', why: '', cands: '', phase: '-' };
    this.tally = { m2: 0, a2: 0, m3: 0, a3: 0 };
    this.dunkLog = [];               // recent dunks {tech, made, t} (variety, confidence)
    this.env = null;                 // the world around: { people, crowd } (set by main)
  }

  // Space with the ball: is this a dunk takeoff? (driving at the rim, or standing right under it)
  dunkJump() {
    const p = this.p;
    if (!p.ball || p.down || p.move?.shot || !p.grounded) return false;
    const ctx = shotContext(p, this.hoops);
    const toward = ctx.vA > 0.3 * ctx.run;
    if (!(ctx.D < 17 && toward) && !(ctx.D < 7.5)) return false;
    // a body that plainly can't get a hand up there doesn't try (an athlete knows that about
    // themselves): Space stays an ordinary jump, and K in the air lays it up
    if (dunkCeiling(p, ctx.sp) < needHeight(1) - 0.35) return false;
    this.pending = { t: p.time, dunk: true };
    this.pressT = p.time;
    this.tryBegin();
    return true;
  }

  // (mulberry32: well mixed from the very first draw, even for small seeds)
  rng() { let t = (this.seed = (this.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  gauss() { return gaussFrom(() => this.rng()); }

  // ------------------------------------------------------------ the press
  request() {
    const p = this.p;
    // K during a dunk approach / flight: that's the dunk command
    if (p.move?.shot && p.move.plan.family === 'dunk') { p.move.plan.keyAt ??= p.time; return; }
    if (this.pending?.dunk) { this.pending.key = true; return; }
    if (!p.ball || p.down || p.move?.shot) return;
    // (the WASD held at the press says which shot - controls-01: away a fade, sideways a side-step. Kept
    // now: the gather can come up to a second later, when the ball reaches the hand)
    this.pending = { t: p.time, dir: this.inDir && (this.inDir.x || this.inDir.y) ? { x: this.inDir.x, y: this.inDir.y } : null };
    this.pressT = p.time;           // (arrows pressed from here on belong to this shot, even before the gather)
    this.tryBegin();
  }
  wantsBall() { return !!this.pending; }
  // (controls-03) J after K, before the feet leave the floor: the jumper is called off and becomes a pump fake
  // (rig.js tryMove starts it). Not a dunk or a layup in its steps, and never once the takeoff has happened.
  upFake() {
    const p = this.p;
    if (this.pending && !this.pending.dunk) { this.pending = null; return !!p.ball && !p.move; }
    const pl = p.move?.shot ? p.move.plan : null;
    if (!pl || pl.family || !p.grounded || pl.tTake != null || !(pl.phase === 'gather' || pl.phase === 'load' || pl.phase === 'hop')) return false;
    if (pl.phase === 'hop' && pl.hopStarted) return false;
    p.move = null; p.jumpState = null; this.last = null;
    return true;
  }
  pre(dt, input) {
    const p = this.p;
    this.held = !!input.shootHeld;
    // (only your keys pick the shot: main.js marks the keyboard's input. An AI's movement - or a scripted
    // test's - is just movement, and its shots stay chosen by the situation as before)
    this.inDir = input.chooseShot ? input.dir || null : null;
    this.human = !!input.chooseShot;                 // (and only your jumpers are timed on the shot meter - meter-01)
    if (!this.pending) return;
    if (!p.ball || p.down || p.time - this.pending.t > 1.0) { this.pending = null; return; }
    this.tryBegin();
  }
  // the gather happens at the earliest PHYSICAL contact: in the hand now, or when the hand meets
  // the ball coming up off the floor (brain.wants() sends the hand down early), or at the catch
  // that ends a dribble move (brain.onContact)
  tryBegin() {
    const p = this.p, ph = p.dr.phase;
    if (p.move && !p.move.shot) return false;
    if (ph === 'flight') return false;
    this.begin(ph);
    return true;
  }

  begin(kind) {
    const p = this.p;
    const pend = this.pending || {};
    this.pending = null; p.queued = null;
    // arrows from before the shot are dribble business; arrows since K (or just before it) are the shot's
    const since = Math.min(this.pressT ?? p.time, p.time) - 0.15;
    if (p.db) p.db.gest.buffer = p.db.gest.buffer.filter((e) => !e.used && e.t >= since);
    const ctx = shotContext(p, this.hoops);
    let plan;
    if (pend.dunk) plan = planDunk(this, ctx, { foot: 'run', key: !!pend.key });
    else if (ctx.airborne && ctx.D < 8.5 && dunkWindow(p, ctx.hoop, bodyState(p), 1).ok) plan = planDunk(this, ctx, { foot: 'air', key: true });   // K in the air at the rim: dunk it if the hand gets there
    else {
      // at the rim (driving, close, or in the air near it) it's a finish; otherwise a jump shot
      const fin = selectFinish(ctx, p, this);
      if (fin?.tech === 'dunk') plan = planDunk(this, ctx, { foot: 'run', key: true, auto: true, why: fin.why });
      else plan = fin ? planFinish(fin, ctx, p) : planShot(selectShot(ctx, p, { dir: pend.dir }), ctx, p);
    }
    const phase = plan.family === 'dunk' ? (plan.standing ? 'gather2' : { run: 'steps', two: 'steps', air: 'rise' }[plan.foot]) : plan.family === 'layup' ? { run: 'steps', two: 'gather', air: 'air' }[plan.foot] : ctx.airborne ? 'air' : plan.hop ? 'hop' : 'gather';
    Object.assign(plan, { startKind: kind, t0: p.time, arrowSince: since, pt: 0, phase, airStart: ctx.airborne, prevTorso: p.torsoAng, yawRate: 0 });
    if (plan.airStart && plan.family !== 'dunk') { plan.tTake = p.time; plan.tPref = p.vz > 0 ? Math.max(0.16 * plan.prep, (p.vz / G) * 0.85) : 0.16 * plan.prep; plan.minPrep = 0.26 * plan.prep; }
    if (plan.family === 'dunk' && plan.foot === 'air') { plan.tTake = p.lastTakeoff ? p.time - 0.2 : p.time; plan.feet = 2; plan.riseFrom = { x: p.ball.x - p.pos.x, y: p.ball.y - p.pos.y, z: p.ball.z - p.z }; }
    p.move = { name: 'shot', shot: true, plan, t: 0, dt: 0, dur: Infinity };
    p.onGather?.(p, plan);
    this.last = plan;
    this.info = { tech: plan.tech, why: plan.why, cands: plan.cands, phase: plan.phase };
  }

  abort(why) {
    const pl = this.p.move?.plan;
    if (pl) { pl.aborted = why; this.info.phase = 'aborted: ' + why; }
    this.pending = null;
  }

  // ------------------------------------------------------------ every frame of the shot
  body(m, dt) {
    if (m.plan.family === 'dunk') return dunkBody(this, m, dt);
    if (m.plan.family === 'layup') return finishBody(this, m, dt);
    const p = this.p, plan = m.plan, J = p.J, d = p.d, form = d.form;
    plan.pt += dt;
    const yr = wrap(p.torsoAng - plan.prevTorso) / Math.max(dt, 1e-4);
    plan.yawRate += (yr - plan.yawRate) * Math.min(1, dt * 20); plan.prevTorso = p.torsoAng;
    const h = plan.hoop, toRim = Math.atan2(h.y - p.pos.y, h.x - p.pos.x), U = fwd(toRim);
    const s = plan.hand, F = fwd(p.torsoAng), Rt = rgt(p.torsoAng), kA = d.armScale;
    const ov = { faceAt: toRim, lean: { f: plan.lean * (p.grounded ? 0.3 : 1), r: 0 } };
    this.info.phase = plan.phase;
    // body-frame ball positions (recomputed from the joints every frame: the ball rides with the body)
    const dip = (form.dip + 1) / 2;
    const pocket = { x: J.hipC.x + F.x * 0.55 * kA + Rt.x * s * 0.28 * kA, y: J.hipC.y + F.y * 0.55 * kA + Rt.y * s * 0.28 * kA, z: J.hipC.z + (0.6 - 0.25 * dip) * kA };
    const set = { x: J.head.x + F.x * 0.5 * kA + Rt.x * s * (0.16 + 0.15 * form.elbow) * kA, y: J.head.y + F.y * 0.5 * kA + Rt.y * s * (0.16 + 0.15 * form.elbow) * kA, z: J.head.z + plan.setUp };
    const sh = J.sh[s], arm = (d.upperArm + d.foreArm) * 0.96, ce = Math.cos(plan.relElev), se = Math.sin(plan.relElev);
    const rel = { x: sh.x + U.x * (ce * arm + 0.14), y: sh.y + U.y * (ce * arm + 0.14), z: sh.z + se * arm + 0.1 };
    const elbowPole = { [s]: { x: -U.x * 0.4 + Rt.x * s * (0.25 + form.elbow * 0.6), y: -U.y * 0.4 + Rt.y * s * (0.25 + form.elbow * 0.6), z: -1 } };
    // set feet (when settled): the shooting-side foot a little ahead, toes to the rim (form: stagger)
    const settled = p.grounded && Math.hypot(p.vel.x, p.vel.y) < 2.5 && !plan.pivotSide;
    const stg = (0.1 + 0.16 * (form.stagger + 1) / 2) * d.legScale;
    const feetSet = settled ? (side) => (side === s ? stg : -stg * 0.4) : null;

    if (plan.phase === 'hop') {
      // the hop that makes the space (step-back / side-step): ball secured in the pocket
      Object.assign(ov, { shotBall: pocket, grip: { kind: 'two', hand: s, dir: toRim }, crouch: 0.45, speedMul: 0 });
      if (!plan.hopStarted) { if (p.requestJump(0.26, { shot: true, keep: 0.1, push: plan.hopPush, loadT: 0.06 })) plan.hopStarted = true; }
      else if (!p.grounded) plan.hopAir = true;
      else if (plan.hopAir) { plan.phase = 'load'; plan.pt = 0; plan.jumpAsked = false; }
      ov.air = { tuck: 0.2 };
      ov.land = { stick: true, demand: plan.demand * 0.6 };
      return ov;
    }
    if (plan.phase === 'gather') {
      Object.assign(ov, { shotBall: pocket, grip: { kind: 'two', hand: s, dir: toRim }, speedMul: plan.brake });
      ov.crouch = lerp(0.3, plan.crouchLoad * 0.75, smooth(plan.pt / plan.gatherT));
      if (plan.pivotSide) ov.pivot = plan.pivotSide;
      if (feetSet) ov.footFwd = feetSet;
      const b = p.ball, near = b && Math.hypot(b.x - pocket.x, b.y - pocket.y, b.z - pocket.z) < 0.45;
      const sp = Math.hypot(p.vel.x, p.vel.y);
      const stopped = plan.tech !== 'pullUp' || sp < 0.5 * d.runSpeed || plan.pt > 0.5;
      const squared = !plan.pivotSide || Math.abs(wrap(p.bodyFacing - toRim)) < 0.55 || plan.pt > 0.7;
      if ((plan.pt >= plan.gatherT && near && stopped && squared) || plan.pt > 0.9) { plan.phase = 'load'; plan.pt = 0; plan.jumpAsked = false; }
      return ov;
    }
    if (plan.phase === 'load') {
      if (!plan.jumpAsked) {
        const ps = plan.pushSide || { x: 0, y: 0 };
        const push = plan.pushBack || plan.pushSide ? { x: -U.x * (plan.pushBack || 0) + ps.x, y: -U.y * (plan.pushBack || 0) + ps.y } : null;
        // (a one-leg fade takes off from the foot opposite the kicking leg)
        const foot = plan.landFirst && p.grounded ? plan.landFirst : null;
        if (p.requestJump(plan.power, { shot: true, keep: plan.keep, push, loadT: plan.loadT, foot, dir: toRim })) plan.jumpAsked = true;
      }
      const u = clamp(plan.pt / plan.loadT, 0, 1);
      // two-motion: the ball dips with the legs; one-motion: it is already rising
      const low = { x: pocket.x, y: pocket.y, z: pocket.z - 0.18 * dip * kA };
      const tgt = plan.oneMotion ? mixp(pocket, set, 0.45 * smooth(u)) : mixp(pocket, low, smooth(u));
      Object.assign(ov, { shotBall: tgt, grip: { kind: 'mix', k: plan.oneMotion ? 0.4 * u : 0.15, hand: s, dir: toRim }, crouch: plan.crouchLoad, speedMul: plan.brake });
      if (plan.pivotSide) ov.pivot = plan.pivotSide;
      if (feetSet) ov.footFwd = feetSet;
      if (plan.landFirst) ov.pivot = plan.landFirst;       // one-foot takeoff: that foot stays down and pushes
      if (!p.grounded) { plan.phase = 'air'; plan.pt = 0; plan.tTake = p.time; plan.vz0 = p.vz; plan.tPref = (p.vz / G) * plan.timingFrac; }
      else if (plan.jumpAsked && !p.jumpState) plan.jumpAsked = false;      // (the jump didn't happen: ask again)
      return ov;
    }
    // ---- in the air
    ov.air = { ...plan.air, dir: toRim };
    ov.land = { first: plan.landFirst, demand: plan.demand };
    if (plan.phase === 'air') {
      const ta = p.time - plan.tTake, u = clamp(ta / Math.max(0.05, plan.tPref), 0, 1);
      // two-motion: up to the set point early and pause there; one-motion: one continuous rise
      const k = plan.oneMotion ? smooth(u) : smooth(Math.min(1, u / 0.6));
      const from = plan.airStart ? (plan.from ||= { x: p.ball.x - p.pos.x, y: p.ball.y - p.pos.y, z: p.ball.z - p.z }) : null;
      const start = from ? { x: p.pos.x + from.x, y: p.pos.y + from.y, z: p.z + from.z } : pocket;
      Object.assign(ov, { shotBall: mixp(start, set, k), grip: { kind: 'mix', k: 0.3 + 0.7 * k, hand: s, dir: toRim }, elbowPole });
      const tLeft = (p.vz + Math.sqrt(Math.max(0, p.vz * p.vz + 2 * G * Math.max(0, p.z)))) / G;
      // (the shot meter, meter-01: your jumper with K still down at the takeoff is yours to time - let go
      // before the top and it goes then, early; a tap is the shot's own natural release, as always)
      if (plan.metered == null) plan.metered = !!(this.human && this.held);
      const natural = ta >= plan.tPref;
      const early = plan.metered && !this.held && ta >= 0.05;
      const forced = tLeft < 0.13 + plan.extT;
      if ((natural && !this.held) || early || forced) { plan.phase = 'release'; plan.pt = 0; plan.forced = forced && this.held; }
      if (p.grounded) { plan.phase = 'release'; plan.pt = 0; plan.forced = true; }
      return ov;
    }
    if (plan.phase === 'release') {
      // the shooting arm extends up through the ball; the guide hand comes off
      Object.assign(ov, { shotBall: rel, shotBallK: 70, shotBallV: 60, grip: { kind: 'set', hand: s, dir: toRim }, elbowPole });
      if (plan.pt >= plan.extT) { this.launch(plan); plan.phase = 'follow'; plan.pt = 0; plan.relAt = p.time; }
      return ov;
    }
    // ---- follow-through: arm stays up toward the rim, wrist snapped down, guide hand off to the side
    const fu = clamp(plan.pt / plan.followT, 0, 1), drop = p.grounded ? clamp((p.time - (plan.landAt ?? p.time)) / 0.35, 0, 1) : 0;
    if (p.grounded && plan.landAt == null) plan.landAt = p.time;
    const ext = { x: sh.x + U.x * (ce * arm + 0.08), y: sh.y + U.y * (ce * arm + 0.08), z: sh.z + se * arm };
    const guide = { x: J.sh[-s].x + (U.x * 0.55 - Rt.x * s * 0.45) * kA, y: J.sh[-s].y + (U.y * 0.55 - Rt.y * s * 0.45) * kA, z: J.sh[-s].z + 0.55 * kA };
    if (fu < 1 && drop < 1) {
      ov.hands = { [s]: ext, [-s]: guide };
      ov.handK = 30;
      ov.wrist = { [s]: Math.min(1, plan.pt / 0.07) };
      ov.elbowPole = elbowPole;
    }
    if (p.grounded) {
      ov.air = null;
      ov.speedMul = 1;
      const since = p.time - plan.landAt, moving = (p.input?.dir?.x || p.input?.dir?.y);
      if ((since > 0.18 && (fu >= 1 || moving)) || since > 0.9) return { done: true };
    }
    return ov;
  }

  // ------------------------------------------------------------ the release
  // where a release from R stands: the distance, 2 or 3, the category (set on `pl`), the aim, the arc, the
  // body's state and the contest. launch() uses it for the shot; the shot meter (meter-01) for its live green
  // window, on a copy of the plan
  releaseState(pl, R, tRel) {
    const p = this.p, h = pl.hoop, d = p.d;
    const dx = h.x - R.x, dy = h.y - R.y, D = Math.hypot(dx, dy) || 1e-3, u = { x: dx / D, y: dy / D }, perp = { x: -u.y, y: u.x };
    // where the takeoff was decides 2 or 3 (the last floor contact) - and a foot ON the line is a two
    // (realism-03): every foot's front edge must be behind it
    const from = p.lastTakeoff && !p.grounded ? p.lastTakeoff : { x: p.pos.x, y: p.pos.y };
    const feet = (p.lastTakeoff && !p.grounded ? p.lastTakeoff.feet : p.feet) || [];
    const edge = (f) => { const fx = h.x - f.x, fy = h.y - f.y, fl = Math.hypot(fx, fy) || 1; return { x: f.x + (fx / fl) * 0.22, y: f.y + (fy / fl) * 0.22 }; };
    const three = isThree(from.x, from.y, h) && feet.every((f) => { const q = edge(f); return isThree(q.x, q.y, h); });
    const fin = pl.family === 'layup';
    pl.cat = fin ? 'layup' : D <= CAL.closeMax ? 'close' : three ? (D >= CAL.deepFrom ? 'deep' : 'three') : 'mid';
    const aim = { x: h.x + u.x * (fin ? 0.04 : CAL.aimDepth), y: h.y + u.y * (fin ? 0.04 : CAL.aimDepth), z: RIM_Z };
    const elev = launchAngle(D, R.z, pl, d.form);
    const v = p.vel;
    const st = {
      D, vAlong: v.x * u.x + v.y * u.y, vLat: v.x * perp.x + v.y * perp.y, yawRate: pl.yawRate,
      inst: Math.max(p.bal.wobble, p.bal.stumble * 0.8),
      tRel, tPref: pl.tPref != null ? pl.tPref + pl.extT : tRel,      // (preferred launch = start of the push + the push)
      rush: clamp(1 - (p.time - pl.t0) / Math.max(0.05, pl.minPrep), 0, 1),
      weak: pl.hand !== d.hand,
      afterMove: !!pl.recentMove,
      reachOver: pl.reachOver || 0,
      contest: 0,
      armHit: this.armHit && p.time - this.armHit.t < 0.4 ? this.armHit.v : 0,
    };
    // the defense: how well this shot is contested right now (defense/coverage.js) - the only place the
    // contest enters the shot, and only once
    const cov = this.env?.world ? coverage(p, this.env.world.athletes, { R, aim, elev, hoop: h }) : null;
    if (cov && cov.score > 0.02) st.contest = CONTEST_K * cov.score;
    return { D, u, perp, from, three, fin, aim, elev, st, cov };
  }
  // the shot meter's green window right now (meter-01): what it would be if the ball went from where it is
  greenNow(plan) {
    const b = this.p.ball;
    if (!b || plan.family) return 0;
    const pl = { ...plan }, S = this.releaseState(pl, { x: b.x, y: b.y, z: b.z }, 0);
    return greenWindow(this.p, pl, S.st);
  }

  launch(plan) {
    const p = this.p, b = p.ball;
    if (!b) return;
    const h = plan.hoop, d = p.d;
    const R = { x: b.x, y: b.y, z: b.z };
    const tRel = p.time - (plan.tTake ?? p.time);
    const { D, u, perp, from, three, fin, aim, elev, st, cov } = this.releaseState(plan, R, tRel);
    const dx = h.x - R.x, dy = h.y - R.y;
    // (an underhand finish rolls off the fingertips with extra backspin)
    const spinHz = spinFor(d.shot.touch) * (plan.style === 'under' ? 1.25 : 1);
    // (meter-01: a jumper you time on the shot meter carries no timing error - mistimed, it's just the shooter's own
    // odds; a green is a boost, below)
    const sig = releaseSigma(p, plan, plan.metered && !fin ? { ...st, tRel: st.tPref } : st);
    const g = this.noError ? () => 0 : () => this.gauss();
    // a finish is laid up at a spot near the rim: the placement error moves that spot (same sample)
    const pl = sig.place ? { a: g() * sig.place, l: g() * sig.place } : { a: 0, l: 0 };
    const aimE = { x: aim.x + u.x * pl.a + perp.x * pl.l, y: aim.y + u.y * pl.a + perp.y * pl.l, z: aim.z };
    let ideal = solveLaunch(R, aimE, elev, spinHz, h, !!plan.glass);
    // a bank that can't be found from here becomes a direct finish
    if (plan.glass && (!ideal || ideal.miss > 0.15 || !ideal.board)) { plan.glass = false; ideal = solveLaunch(R, aimE, elev, spinHz, h, false); }
    // The body has a limit (realism-03): no release is faster than this shooter's arms and legs can make it
    // (d.shot.vmax; tired legs take a little off). Past it the shot flattens toward the cheapest arc; past
    // that, a whole-body heave (more speed, far less control); past the heave, the ball falls short -
    // nothing adds force to reach the rim.
    const vmax = (d.shot.vmax || 99) * (1 - 0.06 * (p.cond?.legs || 0)), heaveMax = vmax * 1.22;
    plan.power = { vmax: +vmax.toFixed(1), need: ideal ? +ideal.speed.toFixed(1) : null, mode: 'normal' };
    if (ideal && ideal.speed > vmax && !fin && !this.noError) {
      const flat = solveLaunch(R, aimE, (47 * Math.PI) / 180, spinHz, h, false);
      if (flat && flat.speed <= vmax) { ideal = flat; plan.power.mode = 'flattened'; }
      else { plan.heave = true; plan.power.mode = flat && flat.speed <= heaveMax ? 'heave' : 'short'; if (flat) ideal = flat; }
    }
    // The shot meter (meter-01): a jumper you held through the takeoff and let go yourself is timed against
    // its ideal moment. Inside this release's green window it's GREEN: a boost - the release error shrinks to
    // GREEN.boost of the shooter's own (shoot/green.js), so a green usually goes in but can still miss (and be
    // blocked). Outside it, nothing's lost: the shooter's own odds. The window is the shooter's, the shot's and the
    // moment's; out of range - a heave, a shot that falls short - none.
    let timing = null;
    if (plan.metered && !fin) {
      const dtR = tRel - st.tPref, win = plan.power.mode === 'normal' || plan.power.mode === 'flattened' ? greenWindow(p, plan, st) : 0;
      timing = { dt: dtR, win, green: Math.abs(dtR) <= win, grade: gradeRelease(dtR, win) };
      plan.timing = timing;
    }
    const green = !!timing?.green;
    if (green) { for (const k of ['s', 'a', 'side', 'biasS', 'biasSide']) sig[k] *= GREEN.boost; sig.causes.push(`green x${GREEN.boost}`); plan.followT = Math.max(plan.followT || 0, 1.1); }      // (and the follow-through held)
    const e = { s: g() * sig.s + (this.noError ? 0 : sig.biasS), a: g() * sig.a, side: g() * sig.side + (this.noError ? 0 : sig.biasSide) };
    if (plan.heave) { e.s *= 2.8; e.a *= 2; e.side *= 2.2; }
    // (realism: a jump shooter feels the arc he lets it go on and pushes for the distance - an arc error shows in how the
    // ball comes down, not in how far it goes. Drawn apart, a high arc with a soft push fell a foot or two short: NBA
    // jumpers airballed ~9% of the time, real ones ~1%. Finishes and heaves as before)
    const thE = (ideal ? ideal.elev : elev) + (e.a * Math.PI) / 180, atArc = ideal && !fin && !plan.heave && !this.noError && e.a ? solveAt(R, aimE, thE, spinHz, h, !!plan.glass) : null;
    const sp = Math.min((atArc?.speed > 0 ? atArc.speed : ideal ? ideal.speed : 20) * (1 + e.s), plan.heave ? heaveMax : this.noError ? 99 : vmax * 1.03), th = (ideal ? ideal.elev : elev) + (e.a * Math.PI) / 180, ph = (ideal ? ideal.azim : Math.atan2(dy, dx)) + (e.side * Math.PI) / 180;
    const vel = { x: sp * Math.cos(th) * Math.cos(ph), y: sp * Math.cos(th) * Math.sin(ph), z: sp * Math.sin(th) };
    const w = backspin(ph, spinHz * (1 + (this.noError ? 0 : 0.12 * this.gauss())));
    const rec = {
      tech: plan.tech, why: plan.why, cands: plan.cands, cat: plan.cat, pts: three ? 3 : 2, D: +D.toFixed(1), hand: plan.hand > 0 ? 'R' : 'L',
      stepsT: plan.stepsT != null ? +plan.stepsT.toFixed(2) : null, glass: !!plan.glass, takeoff: plan.takeoff ? (plan.takeoff > 0 ? 'R' : 'L') : plan.twoFoot ? 'both' : '-', wrongFoot: !!plan.wrongFoot, rhythm: plan.rhythm || '',
      from, R, aim, ideal, sig, e, vel, spinHz, hoop: h, dir: u, t: p.time, place: pl, relT: plan.relPt || null,
      coverage: cov ? { cat: cov.cat, score: +cov.score.toFixed(3), hand: +cov.hand.toFixed(2), body: +cov.body.toFixed(2), sight: +cov.sight.toFixed(2), early: +cov.early.toFixed(2), by: cov.byName } : null,
      power: plan.power, three, fromXY: { x: +from.x.toFixed(2), y: +from.y.toFixed(2) },
      relZ: +R.z.toFixed(2), tRel: +tRel.toFixed(3), prepT: +(p.time - plan.t0).toFixed(3), tPref: +(plan.tPref ?? 0).toFixed(3), held: plan.forced ? 'forced' : this.held ? 'held' : 'natural',
      // (the shot meter: let go this many ms from the ideal moment, the green window +- ms, the grade; green)
      metered: !!plan.metered, green, timing: timing ? { ms: Math.round(timing.dt * 1000), win: +(timing.win * 1000).toFixed(1), grade: timing.grade } : null, meterShown: !!plan.metered && this.meterOn !== false,
      idealPath: ideal ? flyTo(R, { x: ideal.speed * Math.cos(ideal.elev) * Math.cos(ideal.azim), y: ideal.speed * Math.cos(ideal.elev) * Math.sin(ideal.azim), z: ideal.speed * Math.sin(ideal.elev) }, backspin(ideal.azim, spinHz), h, RIM_Z - 1.2, true)?.path : null,
    };
    plan.rec = rec;
    this.log.push(rec); if (this.log.length > 400) this.log.shift();
    p.onShoot?.(p, { x: R.x, y: R.y, z: R.z, vx: vel.x, vy: vel.y, vz: vel.z, w, rec });
    p.ball = null;
  }

  // a shot's flight is over (main.js judges it from the ball)
  judged(rec, outcome) {
    rec.outcome = outcome;
    if (rec.dunk) { this.dunkLog.push({ tech: rec.dunk.tech, made: outcome.made, t: this.p.time }); if (this.dunkLog.length > 20) this.dunkLog.shift(); }
    const k = rec.pts === 3 ? 3 : 2;
    this.tally['a' + k]++; if (outcome.made) this.tally['m' + k]++;
  }
}
