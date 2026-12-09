// The engine adapter (CONTRACTS s.7): every read or write of the street game's engine an ability makes goes through
// here, so the engine's rules hold and one place knows its APIs. Recipes and pitfalls: docs/anime/ENGINE-MAP-SIM.md.
//
//   teams      teamOf, sameTeam, participants, inPlay, opponentsOf, teammatesOf, phase, isLive
//   court      attackHoop, defendHoop, half(p) 'attack'|'defend', inCourt, bounds, clampToBounds,
//              withFullCourt(match, fn), pushFullCourt(match), popFullCourt(match)
//   ball       holderOf, ballOf, gameBalls, looseBalls, flightBalls
//   possession steal(from, to) (recipe A), knockLoose(carrier, by, vel) (recipe B), grab(p, freeBall),
//              dropBall(p, vel) - never two holders, one change of hands per frame
//   launches   launchExact(p, hoop, opts) (sc.noError + sc.hoops, restored on release / abort / timeout),
//              pass(p, receiver, style)
//   bodies     drive(p, plan), blink(p, x, y), stun(p, dur, opts), knockdown(p, dur, dir, opts), freeze(p, dur)
//   fields     sweep(ball, h, volume), ballsIn(volume)
//   catching   addCatchRule(fn) (composed into the engine's one setCatchRule switch)
//   contact    addHandFilter(fn), addBodyPairFilter(fn) (composed into contact/hands.js setHandFilter and
//              contact/body.js setBodyPairFilter); status flags noStrip (a holder's ball is out of opposing hands' reach)
//              and phase (passes through bodies) use them
//
// Results: possession and launch calls return { ok: true, ... } or { ok: false, reason } and change nothing on a
// refusal. Nothing here draws from p.rng() (knockdown saves and restores the body's seed around p.fall()).
import { Ball } from '../../rig.js';
import { FreeBall } from '../../hoop.js';
import { COURT } from '../../config.js';
import { setCatchRule } from '../../game/catch.js';
import { setHandFilter } from '../../contact/hands.js';
import { setBodyPairFilter } from '../../contact/body.js';
import { roamBounds } from '../arena.js';      // (the current stage's walkable box: the arena's floor on the court)
import { moveBusy, cutMove } from './moves.js';   // (request 14 F-G: which engine moves a dash may cut)

export const LIVE_PHASES = new Set(['live', 'clear', 'loose', 'rebound', 'shot']);
export const FULL_COURT = Object.freeze({ x0: COURT.x, x1: COURT.x + COURT.w, y0: COURT.y, y1: COURT.y + COURT.h });
const MID_X = COURT.x + COURT.w / 2;
const NO = (reason) => ({ ok: false, reason });

// ---------------------------------------------------------------- catch rules (module-wide: the switch is one slot)
const catchRules = [];
function composeCatch() {
  setCatchRule(catchRules.length ? (p, b) => {
    let allow;
    for (const r of catchRules) { const v = r(p, b); if (v === false) return false; if (v === true) allow = true; }
    return allow;
  } : null);
}
// fn(p, ball) -> false (nobody catches it: veto) | true (skip the age / live-shot / pass gates; reach still applies) |
// undefined (default). With `world`, the rule only sees that world's athletes. Returns remove().
export function addCatchRule(fn, world = null) {
  const r = world ? (p, b) => (p.world === world ? fn(p, b) : undefined) : fn;
  catchRules.push(r); composeCatch();
  return () => { const i = catchRules.indexOf(r); if (i >= 0) { catchRules.splice(i, 1); composeCatch(); } };
}

// ---------------------------------------------------------------- contact filters (module-wide: one slot each)
// The engine's two default-off contact switches, shared the same way: any filter returning false vetoes; with none
// left the switch is unset again (the street game never sets them; tools/anime-check.mjs keeps it that way).
const handFilters = [], pairFilters = [];
const composeHand = () => setHandFilter(handFilters.length ? (p, b, holder) => {
  for (const f of handFilters) if (f(p, b, holder) === false) return false;
  return undefined;
} : null);
const composePair = () => setBodyPairFilter(pairFilters.length ? (a, b) => {
  for (const f of pairFilters) if (f(a, b) === false) return false;
  return undefined;
} : null);
// fn(handOwner, ball, holderOrNull) -> false: that hand doesn't touch that ball this substep (no strip, poke, tip or
// block). With `world`, the filter only sees hands of that world's athletes. Returns remove().
export function addHandFilter(fn, world = null) {
  const r = world ? (p, b, q) => (p.world === world ? fn(p, b, q) : undefined) : fn;
  handFilters.push(r); composeHand();
  return () => { const i = handFilters.indexOf(r); if (i >= 0) { handFilters.splice(i, 1); composeHand(); } };
}
// fn(a, b) -> false: that pair of bodies passes through each other this substep. Returns remove().
export function addBodyPairFilter(fn, world = null) {
  const r = world ? (a, b) => (a.world === world ? fn(a, b) : undefined) : fn;
  pairFilters.push(r); composePair();
  return () => { const i = pairFilters.indexOf(r); if (i >= 0) { pairFilters.splice(i, 1); composePair(); } };
}

// ---------------------------------------------------------------- geometry
// a ball's path this substep (straight, from where it is along its velocity) against a vertical cylinder
// vol = { x, y, r, z0 = 0, z1 = 30 }. Returns null or { t (0..1 of the substep), x, y, z, inside (already in) }.
export function sweep(ball, h, vol) {
  const z0 = vol.z0 ?? 0, z1 = vol.z1 ?? 30;
  const ax = ball.x - vol.x, ay = ball.y - vol.y, az = ball.z;
  const dx = (ball.vx || 0) * h, dy = (ball.vy || 0) * h, dz = (ball.vz || 0) * h;
  // when (0..1) the 2D path is inside the circle
  let t0 = 0, t1 = 1;
  const A = dx * dx + dy * dy, B = 2 * (ax * dx + ay * dy), C = ax * ax + ay * ay - vol.r * vol.r;
  if (A < 1e-12) { if (C > 0) return null; } else {
    const disc = B * B - 4 * A * C; if (disc < 0) return null;
    const s = Math.sqrt(disc), u0 = (-B - s) / (2 * A), u1 = (-B + s) / (2 * A);
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1);
  }
  // when it is between the floor and the top
  if (Math.abs(dz) < 1e-12) { if (az < z0 || az > z1) return null; } else {
    const v0 = (z0 - az) / dz, v1 = (z1 - az) / dz;
    t0 = Math.max(t0, Math.min(v0, v1)); t1 = Math.min(t1, Math.max(v0, v1));
  }
  if (t0 > t1) return null;
  return { t: t0, x: ball.x + dx * t0, y: ball.y + dy * t0, z: az + dz * t0, inside: t0 === 0 };
}

export function createEngine({ world, balls, getMatch, layer }) {
  const bus = layer.bus;
  let frameNo = 0, lockFrame = -1;
  const drives = new Map(), exacts = new Map(), passes = new Map(), timers = [], fullCourt = new Map();
  const status = () => layer.status;

  const E = {
    world, balls, FULL_COURT,
    get match() { return (getMatch ? getMatch() : null) ?? world.match ?? null; },
    now: () => world.time,

    // ------------------------------------------------------------ teams
    // TeamGame records (p.rec.team), an explicit p.animeTeam, the 1v1 match's two sides, else everyone on their own
    teamOf(p) {
      if (!p) return null;
      if (p.rec?.team != null) return `t${p.rec.team}`;
      if (p.animeTeam != null) return `a${p.animeTeam}`;
      const m = E.match;
      if (m && 'opponent' in m) { if (p === m.human) return 'home'; if (p === m.opponent) return 'away'; }
      return p;
    },
    sameTeam(a, b) { return !!a && !!b && (a === b || E.teamOf(a) === E.teamOf(b)); },
    participants() { const m = E.match; return m?.players ? m.players : world.athletes; },
    inPlay(p) { return !!p && world.athletes.includes(p) && E.participants().includes(p); },
    opponentsOf(p) { return E.participants().filter((q) => q !== p && !E.sameTeam(p, q)); },
    teammatesOf(p) { return E.participants().filter((q) => q !== p && E.sameTeam(p, q)); },
    phase() { const m = E.match; return m ? m.phase : 'live'; },
    isLive() { return LIVE_PHASES.has(E.phase()); },

    // ------------------------------------------------------------ court
    attackHoop(p) {
      const m = E.match;
      if (m?.hoopOf) return m.hoopOf(p);
      if (m?.hoop) return m.hoop;
      return world.hoops.reduce((a, h) => (!a || Math.hypot(h.x - p.pos.x, h.y - p.pos.y) < Math.hypot(a.x - p.pos.x, a.y - p.pos.y) ? h : a), null);
    },
    defendHoop(p) { const a = E.attackHoop(p); return world.hoops.find((h) => h !== a) || a; },
    half(p) { const h = E.attackHoop(p); if (!h) return null; return (p.pos.x < MID_X) === (h.x < MID_X) ? 'attack' : 'defend'; },
    inCourt(x, y, m = 0) { return x > COURT.x - m && x < COURT.x + COURT.w + m && y > COURT.y - m && y < COURT.y + COURT.h + m; },
    // where a body may legally be: the 1v1 match's half (strict out of bounds), the lobby's whole walkable stage (free
    // roam, directive 11), else the whole court
    bounds() { const m = E.match; if (m?.lobby) return roamBounds(); return m && 'opponent' in m && m.half ? m.half : FULL_COURT; },
    clampToBounds(x, y, margin = 1) {
      const B = E.bounds();
      return { x: Math.max(B.x0 + margin, Math.min(B.x1 - margin, x)), y: Math.max(B.y0 + margin, Math.min(B.y1 - margin, y)) };
    },
    // the 1v1 rules treat the other half as out of bounds: lift that for as long as an ability needs the whole floor
    // (counted: nested pushes need as many pops). TeamGame is full court already (no-op).
    pushFullCourt(m = E.match) {
      if (!m || !('opponent' in m)) return false;
      if (m.attack && !m.poss) return false;   // the play layer's AnimeMatch (directive 07): full court, walls, no half
      const n = fullCourt.get(m) || 0;
      if (!n) Object.defineProperty(m, 'half', { get: () => FULL_COURT, configurable: true });
      fullCourt.set(m, n + 1);
      return true;
    },
    popFullCourt(m = E.match) {
      const n = fullCourt.get(m) || 0;
      if (!n) return false;
      if (n === 1) { fullCourt.delete(m); delete m.half; } else fullCourt.set(m, n - 1);
      return true;
    },
    withFullCourt(m, fn) { const on = E.pushFullCourt(m); try { return fn(); } finally { if (on) E.popFullCourt(m); } },

    // ------------------------------------------------------------ ball
    // the ball's holder. In a lobby with many balls (match.multiBall), give p - whose ability or AI is asking - and it is
    // p himself if he holds one, else the holder nearest him (a match has one holder: p changes nothing there)
    holderOf(p = null) {
      if (p && E.multiBall()) {
        if (p.ball) return p;
        let best = null, bd = Infinity;
        for (const q of E.participants()) if (q.ball && q !== p) { const d = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y); if (d < bd) { bd = d; best = q; } }
        return best;
      }
      for (const q of E.participants()) if (q.ball) return q;
      return null;
    },
    multiBall() { return !!E.match?.multiBall; },
    ballOf(p) { return p?.ball || null; },
    gameBalls() { const m = E.match; return balls.filter((b) => !b.test && (!m?.ownsBall || m.ownsBall(b))); },
    looseBalls() { return E.gameBalls().filter((b) => !b.heldBy && !(b.shot && !b.shot.judged)); },
    flightBalls() { return E.gameBalls().filter((b) => !b.heldBy && ((b.shot && !b.shot.judged) || b.z > 3.5)); },

    // ------------------------------------------------------------ possession
    canTransfer() { return lockFrame !== frameNo; },
    // recipe A: the ball goes straight from `from`'s hands to `to`'s (a free + catch pair for the rules and stats)
    steal(from, to, opts = {}) {
      const why = handsCheck(from, to, opts);
      if (why) return NO(why);
      const b = from.ball;
      abortBall(from, 'stripped');
      from.move = null; from.ball = null; from.dr.phase = 'none';
      b.gone = true;                       // (request 14: a consumed ball object - a stale reference can't act)
      const fb = Object.assign(new FreeBall(b.x, b.y, b.z, 0, 0, 0), { keep: true, age: 0, by: from, lastTouch: to, why: 'stripped' });
      if (b.scene) fb.scene = b.scene;
      lockFrame = frameNo;
      world.events.push({ k: 'free', b: fb, by: from, why: 'stripped', t: world.time });
      const nb = new Ball(b.x, b.y); nb.z = b.z; if (b.scene) nb.scene = b.scene;
      to.ball = nb; to.dr.phase = 'gather'; to.dr.t = 0; to.holdT = 0.22; to.reachFor = null;
      world.events.push({ k: 'catch', p: to, from: fb, t: world.time });
      affected(to, from);
      bus.emit('possession', { who: to, ball: nb, from, to, how: opts.how || 'steal' });
      return { ok: true, ball: nb };
    },
    // recipe B: knocked out of `carrier`'s hands - a real loose ball anyone can chase. vel = { vx, vy, vz } (default:
    // away from `by`, 9 ft/s, popping up). The carrier can't re-catch it for 0.6 s.
    knockLoose(carrier, by, vel = null, opts = {}) {
      if (!carrier?.ball) return NO('no ball');
      if (by && !opts.teammate && E.sameTeam(carrier, by) && by !== carrier) return NO('teammate');
      if (!E.inPlay(carrier)) return NO('gone');
      if (!E.isLive() && !opts.anyPhase) return NO('dead ball');
      if (carrier.move?.shot && !opts.shooting) return NO('shooting');
      if (!E.canTransfer()) return NO('contested');
      const b = carrier.ball;
      let v = vel;
      if (!v) {
        const dx = carrier.pos.x - (by ? by.pos.x : carrier.pos.x - Math.cos(carrier.facing)), dy = carrier.pos.y - (by ? by.pos.y : carrier.pos.y - Math.sin(carrier.facing)), l = Math.hypot(dx, dy) || 1;
        v = { vx: (dx / l) * 9, vy: (dy / l) * 9, vz: 4 };
      }
      abortBall(carrier, 'stripped');
      const n0 = balls.length;
      carrier.onLoseBall(carrier, { x: b.x, y: b.y, z: b.z, vx: v.vx, vy: v.vy, vz: Math.max(1, v.vz ?? 1) }, 'stripped');
      carrier.move = null; carrier.ball = null; carrier.dr.phase = 'none';
      const fb = balls.length > n0 ? balls[balls.length - 1] : null;
      if (fb && by) fb.lastTouch = by;
      lockFrame = frameNo;
      const prev = carrier.noCatch;
      carrier.noCatch = true;
      E.after(opts.noCatch ?? 0.6, () => { if (carrier.noCatch === true) carrier.noCatch = prev; });
      if (by) affected(by, carrier);
      bus.emit('possession', { who: by || carrier, ball: fb, from: carrier, to: null, how: opts.how || 'knock' });
      return { ok: true, ball: fb };
    },
    // pull a free ball straight into p's hands (a loose ball, a rebound, an intercepted pass): what catchBalls does
    grab(p, fb, opts = {}) {
      if (!p || p.ball) return NO('hands full');
      if (p.down) return NO('down');
      if (!fb || fb.heldBy || !balls.includes(fb)) return NO('ball gone');
      if (!E.inPlay(p)) return NO('gone');
      if (!E.isLive() && !opts.anyPhase) return NO('dead ball');
      if (!E.canTransfer()) return NO('contested');
      if (fb.shot && !fb.shot.judged) world.judge?.(fb, false);
      balls.splice(balls.indexOf(fb), 1);
      fb.gone = true;                      // (request 14: consumed - a stale FreeBall reference is refused by ball.transfer)
      const nb = new Ball(fb.x, fb.y); Object.assign(nb, { z: fb.z, vx: fb.vx, vy: fb.vy, vz: fb.vz });
      if (fb.scene) nb.scene = fb.scene;
      p.ball = nb; p.reachFor = null; p.dr.phase = 'gather'; p.dr.t = 0; p.holdT = 0.22;
      lockFrame = frameNo;
      world.events.push({ k: 'catch', p, from: fb, t: world.time });
      const from = fb.by && fb.by !== p ? fb.by : null;
      if (from && !E.sameTeam(from, p)) affected(p, from);
      bus.emit('possession', { who: p, ball: nb, from, to: p, how: opts.how || 'grab' });
      return { ok: true, ball: nb };
    },
    // the ball just falls out of p's hands (deterministic: no p.rng). Not a change of hands, so no lock.
    dropBall(p, vel = null, why = 'stumble') {
      if (!p?.ball) return NO('no ball');
      const b = p.ball, v = vel || { vx: p.vel.x * 0.5, vy: p.vel.y * 0.5, vz: 3 };
      abortBall(p, why);
      const n0 = balls.length;
      p.onLoseBall(p, { x: b.x, y: b.y, z: b.z, vx: v.vx, vy: v.vy, vz: v.vz ?? 3 }, why);
      p.move = null; p.ball = null; p.dr.phase = 'none';
      return { ok: true, ball: balls.length > n0 ? balls[balls.length - 1] : null };
    },

    // ------------------------------------------------------------ launches
    // a shot that can't miss on its own (no release error, aimed at `hoop` whatever is nearest) - but hands still
    // block it (contact/hands.js doesn't read noError). Restored on release, abort, refusal and timeout.
    // opts: { timeout = 3 s to start, fullCourt (lift strict OOB until the shot is judged), onRelease(fb), onEnd(why) }
    launchExact(p, hoop = null, opts = {}) {
      if (!p?.ball) return NO('no ball');
      if (!p.sc) return NO('no shot');
      if (p.down) return NO('down');
      if (p.move?.shot) return NO('shooting');
      if (exacts.has(p)) return NO('busy');
      const sc = p.sc, X = { p, hoop: hoop || E.attackHoop(p), t: 0, started: false, released: false, done: false, ball: null, opts, saved: { noError: sc.noError, hoops: sc.hoops, onShoot: p.onShoot }, m: null };
      sc.noError = true; sc.hoops = [X.hoop];
      const wrap = function (q, L) {
        if (X.done || X.released) return X.saved.onShoot.call(this, q, L);
        const n0 = balls.length;
        const r = X.saved.onShoot.call(this, q, L);
        X.ball = balls.length > n0 ? balls[balls.length - 1] : null;
        X.released = true;
        restoreShot(X);
        bus.emit('ball:release', { who: q, ball: X.ball, kind: 'shot', exact: true });
        try { opts.onRelease?.(X.ball); } catch (e) { layer.report(e, 'launchExact onRelease'); }
        if (!opts.fullCourt) finishExact(X, 'release');
        return r;
      };
      X.wrap = wrap; p.onShoot = wrap;
      if (opts.fullCourt && E.pushFullCourt()) X.m = E.match;
      exacts.set(p, X);
      p.tryMove('shot');
      if (!p.move?.shot && !sc.pending) { finishExact(X, 'refused'); return NO('cannot shoot'); }
      if (p.move?.shot) X.started = true;
      layer.onControl?.(p);
      return { ok: true, handle: X };
    },
    // the dribble's own gestures and the shot, for moves built from the engine's moves (FLASH's Quickstep):
    // press an arrow (code 'ArrowLeft'...) on p's dribble gesture -> the gesture entry, or null
    dribbleArrow(p, code) { if (!p?.ball || !p.db?.gest?.press) return null; p.db.gest.press(code, p.time); return p.db.gest.last ?? null; },
    // start p's own shot (the shot key's move) -> true if a shot started
    shoot(p) { if (!p?.ball || p.move?.shot) return false; p.tryMove('shot'); return !!(p.move?.shot || p.sc?.pending); },
    exactPending(p) { const X = exacts.get(p); return !!X && !X.released; },
    // a pass the engine's own way ({moves:['pass'], passTo}): released ~0.14 s later on a real arc
    pass(p, receiver, style = 'normal', opts = {}) {
      if (!p?.ball) return NO('no ball');
      if (!receiver || receiver === p) return NO('no receiver');
      if (!E.inPlay(receiver)) return NO('gone');
      if (p.move?.shot) return NO('shooting');
      if (passes.has(p)) return NO('busy');
      const T = { x: receiver.pos.x + (receiver.vel.x || 0) * 0.25, y: receiver.pos.y + (receiver.vel.y || 0) * 0.25, z: opts.z ?? 4.2, who: receiver, style };
      passes.set(p, { T, t: 0 });
      p.passTarget = T;
      const inp = world.frameInputs.get(p);
      world.frameInputs.set(p, { ...(inp || { dir: { x: 0, y: 0 }, arrows: [] }), moves: [], passTo: T });
      p.tryMove('pass');
      return { ok: true, to: T };
    },

    // ------------------------------------------------------------ bodies
    // a velocity-driven dash: plan = { dir: {x,y} | to: {x,y}, speed (ft/s), dur (s) or dist (ft), ball: 'carry' |
    // 'dribble' (with the ball; default carry: palmed at the hip, no dribble to lose, no carry call), fullCourt,
    // onEnd(why) }. Collisions stay physical (walls, bodies). Stops at the edge of the legal area ('bounds').
    drive(p, plan = {}) {
      if (p.down) return NO('down');
      if (p.move?.shot) return NO('shooting');
      let ux, uy;
      if (plan.to) { const dx = plan.to.x - p.pos.x, dy = plan.to.y - p.pos.y, l = Math.hypot(dx, dy); if (l < 0.05) return NO('there'); ux = dx / l; uy = dy / l; plan = { ...plan, dist: plan.dist ?? l }; }
      else { const d = plan.dir || { x: Math.cos(p.facing), y: Math.sin(p.facing) }, l = Math.hypot(d.x, d.y) || 1; ux = d.x / l; uy = d.y / l; }
      const speed = plan.speed ?? 30, T = plan.dur ?? (plan.dist != null ? plan.dist / speed : 0.3);
      const carry = !!p.ball && (plan.ball ?? 'carry') === 'carry';
      // (request 14 F-G: only a move that truly owns the body refuses - a shot, a pass not yet released; a fake, a jab,
      // a reach's recovery or a pass's follow-through is cut)
      if (carry && moveBusy(p)) return NO('busy');
      if (p.move && !p.move.dribble) cutMove(p);
      E.stopDrive(p, 'replaced');
      const D = { p, ux, uy, speed, T, t: 0, carry, plan, m: null, prevPose: undefined, pose: null };
      if (plan.fullCourt && E.pushFullCourt()) D.m = E.match;
      if (carry) {
        if (p.move?.dribble) p.db?.abort('ability');
        D.prevPose = p.poseFn;
        D.pose = (q) => { const f = q.facing, side = q.dr.hand === -1 ? -1 : 1; return { carry: { x: q.pos.x + Math.cos(f) * 0.55 - Math.sin(f) * 0.8 * side, y: q.pos.y + Math.sin(f) * 0.55 + Math.cos(f) * 0.8 * side, z: q.z + (q.d.hipZ ?? 3) + 0.35 } }; };
        p.poseFn = D.pose;
        p.dr.t = 0;
      }
      drives.set(p, D);
      status().apply(p, { id: 'engine.drive', cat: 'buff', dur: T + 0.5, flags: { scripted: true }, show: false, source: 'engine' });
      E.setDriveVel(D);
      return { ok: true, handle: { stop: (why = 'stopped') => E.stopDrive(p, why), get done() { return !drives.has(p) || drives.get(p) !== D; } } };
    },
    driving(p) { return drives.has(p); },
    driveInput(p) { const D = drives.get(p); return D ? { dir: { x: D.ux, y: D.uy }, sprint: true, walk: false, moves: [], arrows: [], hold: false, protect: false } : null; },
    setDriveVel(D) { const p = D.p; p.vel.x = D.ux * D.speed; p.vel.y = D.uy * D.speed; p.facing = p.bodyFacing = Math.atan2(D.uy, D.ux); },
    stopDrive(p, why = 'stopped') {
      const D = drives.get(p); if (!D) return false;
      drives.delete(p);
      if (D.carry && p.poseFn === D.pose) p.poseFn = D.prevPose;
      // (leave the run-out to the body: brake to the athlete's own top speed)
      const top = (p.d.runSpeed || 20) * (p.d.sprintMul || 1.3), v = Math.hypot(p.vel.x, p.vel.y);
      if (v > top) { p.vel.x *= top / v; p.vel.y *= top / v; }
      if (D.m) E.popFullCourt(D.m);
      status().remove(p, 'engine.drive', why);
      try { D.plan.onEnd?.(why); } catch (e) { layer.report(e, 'drive onEnd'); }
      return true;
    },
    // a position-driven move: collides with the arena, keeps the feet under the body, carries a held ball along
    blink(p, x, y, opts = {}) {
      const c = opts.anywhere ? { x, y } : E.clampToBounds(x, y, opts.margin ?? 1);
      const x0 = p.pos.x, y0 = p.pos.y;
      p.pos.x = c.x; p.pos.y = c.y;
      p.collide?.(p);
      const dx = p.pos.x - x0, dy = p.pos.y - y0;
      for (const f of p.feet || []) { f.x += dx; f.y += dy; }
      if (p.ball) { p.ball.x += dx; p.ball.y += dy; }
      if (p.J) for (const j of Object.values(p.J)) shiftJoint(j, dx, dy);
      if (p._handPrev) for (const k of Object.keys(p._handPrev)) shiftJoint(p._handPrev[k], dx, dy);
      if (opts.vel) { p.vel.x = opts.vel.x; p.vel.y = opts.vel.y; } else if (opts.stop) { p.vel.x = 0; p.vel.y = 0; }
      if (opts.face != null) p.facing = p.bodyFacing = opts.face;
      return { ok: true, x: p.pos.x, y: p.pos.y };
    },
    // a standing stun: no control, wobbling on the feet (stumble held at 0.5: under the fall, the lost-dribble and the
    // no-moves thresholds) for `dur` sim seconds. opts: { by, source, cause = 'stun', name }. null if resisted.
    stun(p, dur, opts = {}) {
      const s = status().apply(p, {
        id: opts.id || 'stun', name: opts.name ?? 'STUN', cat: 'stun', cause: opts.cause || 'stun', dur, stack: 'refresh',
        flags: { stunned: true }, source: opts.source || null, by: opts.by || null,
        step: (st, q) => { if (!q.down) q.bal.stumble = Math.max(q.bal.stumble, 0.5); },
      });
      if (s) { abortBall(p, 'stunned'); if (opts.by) affected(opts.by, p); }
      return s;
    },
    // knocked down (an ankle break): p.fall(dir), then down until `dur` sim seconds after the hit, and up. No control
    // the whole time; a ball in the hands falls out. opts: { by, source, cause = 'abilityAnkle', ankle: true (emit the
    // 'ankle' event), name }. null if resisted.
    knockdown(p, dur, dir = null, opts = {}) {
      const s = status().apply(p, { id: opts.id || 'knockdown', name: opts.name ?? 'DOWN', cat: 'ankle', cause: opts.cause || 'abilityAnkle', dur, stack: 'refresh', flags: { fallen: true }, source: opts.source || null, by: opts.by || null });
      if (!s) return null;
      if (p.ball) E.dropBall(p, null, 'stumble');
      if (!p.down) {
        const d = dir || (opts.by ? { x: p.pos.x - opts.by.pos.x, y: p.pos.y - opts.by.pos.y } : { x: -Math.cos(p.facing), y: -Math.sin(p.facing) });
        const seed = p.seed;
        p.fall(Math.hypot(d.x, d.y) > 1e-6 ? d : { x: 1, y: 0 });
        p.seed = seed;                                         // (p.fall draws downT from the body's rng: put it back)
      }
      const getT = (0.8 / (0.7 + (p.d.coordination ?? 0.5) * 0.6)) * (p.d.getupK ?? 1);
      p.bal.downT = Math.max(0.05, dur - 0.42 - getT);
      if (p.bal.state === 'down') p.bal.t = 0;
      if (opts.by) affected(opts.by, p);
      if (opts.ankle !== false) bus.emit('ankle', { who: p, victim: p, by: opts.by || null, cat: 'ankle', dur });
      return s;
    },
    // no control for `dur` (an ability holding someone in place without a stagger)
    freeze(p, dur, opts = {}) {
      return status().apply(p, { id: opts.id || 'freeze', name: opts.name ?? null, cat: opts.cat || 'stun', cause: opts.cause || 'stun', dur, flags: { frozen: true }, source: opts.source || null, by: opts.by || null });
    },

    // ------------------------------------------------------------ fields
    sweep,
    ballsIn(vol) {
      const out = [];
      const inV = (x, y, z) => Math.hypot(x - vol.x, y - vol.y) <= vol.r && z >= (vol.z0 ?? 0) && z <= (vol.z1 ?? 30);
      for (const b of E.gameBalls()) if (inV(b.x, b.y, b.z)) out.push({ ball: b, holder: null });
      for (const q of E.participants()) if (q.ball && inV(q.ball.x, q.ball.y, q.ball.z)) out.push({ ball: q.ball, holder: q });
      return out;
    },
    // filters an ability adds live until it removes them (the returned off()) or the game resets
    addCatchRule(fn) { return own(addCatchRule(guard(fn, 'catch rule'), world)); },
    addHandFilter(fn) { return own(addHandFilter(guard(fn, 'hand filter'), world)); },
    addBodyPairFilter(fn) { return own(addBodyPairFilter(guard(fn, 'body filter'), world)); },
    // the status-flag shortcuts: installed while any athlete has the flag, gone when none has (status.js calls this)
    syncFlags() {
      const st = layer.status;
      let strip = false, phase = false;
      for (const p of world.athletes) {
        if (!p.anime?.statuses?.length) continue;
        strip ||= st.hasFlag(p, 'noStrip'); phase ||= st.hasFlag(p, 'phase');
      }
      if (strip && !flagOff.hand) flagOff.hand = addHandFilter(guard((hand, b, holder) => (holder && holder !== hand && !E.sameTeam(hand, holder) && st.hasFlag(holder, 'noStrip') ? false : undefined), 'noStrip'), world);
      if (!strip && flagOff.hand) { flagOff.hand(); flagOff.hand = null; }
      if (phase && !flagOff.pair) flagOff.pair = addBodyPairFilter(guard((a, b) => (st.hasFlag(a, 'phase') || st.hasFlag(b, 'phase') ? false : undefined), 'phase'), world);
      if (!phase && flagOff.pair) { flagOff.pair(); flagOff.pair = null; }
    },

    // ------------------------------------------------------------ time
    after(dt, fn) { timers.push({ left: dt, fn }); },
    step(h) {
      for (let i = timers.length - 1; i >= 0; i--) { const T = timers[i]; T.left -= h; if (T.left <= 1e-9) { timers.splice(i, 1); try { T.fn(); } catch (e) { layer.report(e, 'engine timer'); } } }
      for (const D of [...drives.values()]) stepDrive(D, h);
      for (const X of [...exacts.values()]) stepExact(X, h);
      for (const [p, P] of [...passes]) { P.t += h; if (!p.ball || P.t > 0.7) passes.delete(p); }
    },
    frame() { frameNo++; },
    passInput(p) { return passes.get(p)?.T || null; },
    reset() {
      for (const p of [...drives.keys()]) E.stopDrive(p, 'reset');
      for (const X of [...exacts.values()]) { if (!X.released) restoreShot(X); finishExact(X, 'reset'); }
      passes.clear();
      for (const T of timers.splice(0)) { try { T.fn(); } catch (e) { layer.report(e, 'engine timer'); } }
      for (const [m, n] of [...fullCourt]) { for (let i = 0; i < n; i++) E.popFullCourt(m); }
      for (const off of ownRules.splice(0)) off();
      E.syncFlags();
      lockFrame = -1;
    },
    dispose() { E.reset(); for (const k of ['hand', 'pair']) if (flagOff[k]) { flagOff[k](); flagOff[k] = null; } },
  };
  const ownRules = [], flagOff = { hand: null, pair: null };
  // an added rule: removed by its off() (once) or by reset / dispose
  function own(off0) {
    let done = false;
    const off = () => { if (done) return; done = true; off0(); const i = ownRules.indexOf(off); if (i >= 0) ownRules.splice(i, 1); };
    ownRules.push(off);
    return off;
  }
  // a filter that throws is reported (its first throw; later ones are only counted in g.fails) and counts as no opinion:
  // it never breaks the substep it runs in
  function guard(fn, where) {
    const g = (...a) => { try { return fn(...a); } catch (e) { if (!g.fails++) layer.report(e, where); return undefined; } };
    g.fails = 0;
    return g;
  }

  function handsCheck(from, to, opts) {
    if (!from?.ball) return 'no ball';
    if (!to || to === from) return 'no taker';
    if (to.ball) return 'hands full';
    if (to.down) return 'down';
    if (!opts.teammate && E.sameTeam(from, to)) return 'teammate';
    if (!E.inPlay(from) || !E.inPlay(to)) return 'gone';
    if (!E.isLive() && !opts.anyPhase) return 'dead ball';
    if (from.move?.shot && !opts.shooting) return 'shooting';
    if (!E.canTransfer()) return 'contested';
    return null;
  }
  function abortBall(p, why) {
    if (p.move?.dribble) p.db?.abort(why);
    if (p.move?.shot) p.sc?.abort(why);
  }
  function affected(by, victim) { if (by?.anime && victim && by !== victim) by.anime.lastAffected = victim; }

  function stepDrive(D, h) {
    const p = D.p;
    if (p.down || layer.status.noControl(p)) { E.stopDrive(p, 'interrupted'); return; }
    if (D.carry && !p.ball) { D.carry = false; if (p.poseFn === D.pose) p.poseFn = D.prevPose; }
    const B = E.bounds(), RB = roamBounds(), nx = p.pos.x + D.ux * D.speed * h, ny = p.pos.y + D.uy * D.speed * h, mg = 0.8;
    if (nx < B.x0 + mg || nx > B.x1 - mg || ny < B.y0 + mg || ny > B.y1 - mg || nx < RB.x0 || nx > RB.x1 || ny < RB.y0 || ny > RB.y1) {
      p.vel.x = 0; p.vel.y = 0; E.stopDrive(p, 'edge'); return;
    }
    E.setDriveVel(D);
    if (D.carry) p.dr.t = Math.min(p.dr.t, 0.5);          // (a scripted carry: never the footwork's carry call)
    D.t += h;
    if (D.t >= D.T - 1e-9) E.stopDrive(p, 'done');
  }
  function restoreShot(X) {
    const p = X.p, sc = p.sc;
    sc.noError = X.saved.noError; sc.hoops = X.saved.hoops;
    if (p.onShoot === X.wrap) p.onShoot = X.saved.onShoot;
    X.restored = true;
    layer.onControl?.(p);
  }
  function finishExact(X, why) {
    if (X.done) return;
    if (!X.restored) restoreShot(X);
    X.done = true;
    if (exacts.get(X.p) === X) exacts.delete(X.p);
    if (X.m) { E.popFullCourt(X.m); X.m = null; }
    try { X.opts.onEnd?.(why); } catch (e) { layer.report(e, 'launchExact onEnd'); }
  }
  function stepExact(X, h) {
    const p = X.p;
    X.t += h;
    if (X.released) {
      // (full court: kept until the shot is over)
      const b = X.ball;
      if (!b || !balls.includes(b) || b.shot?.judged || X.t > 10) finishExact(X, 'release');
      return;
    }
    if (p.move?.shot) X.started = true;
    else if (X.started) { finishExact(X, 'abort'); return; }
    else if (!p.sc.pending) { finishExact(X, 'refused'); return; }
    if (X.t > (X.opts.timeout ?? 3)) { if (p.move?.shot) p.sc.abort('timeout'); finishExact(X, 'timeout'); }
  }
  return E;
}

function shiftJoint(j, dx, dy) {
  if (!j || typeof j !== 'object') return;
  if (typeof j.x === 'number' && typeof j.y === 'number') { j.x += dx; j.y += dy; return; }
  for (const v of Object.values(j)) if (v && typeof v === 'object' && typeof v.x === 'number' && typeof v.y === 'number') { v.x += dx; v.y += dy; }
}
