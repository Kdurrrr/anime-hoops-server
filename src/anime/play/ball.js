// The one ball: authority, transfers, loose balls, integrity (A6; docs/anime/GAMEPLAY-PLAN.md part 2.2, 3.1;
// docs/anime/play-ball.md). Directive 07 §7, §19.
//
// One record for the game's ball. Its state (contracts.js BALL) is DERIVED from the world every substep - who holds
// it and what action he runs, whether a pass or a shot is in the air, a recent block mark - so no other module can
// leave it stale. Every change of hands in live play goes through transfer(): the authority installs a catch rule
// that vetoes the engine's own catches of the game ball while the game is live, and loose.js / pass.js collect and
// catch through transfer() instead. Dead-ball phases (a street Match's check-up, AnimeMatch restarts) keep the
// engine's catches; a gain there is recorded as a restart.
//
//   install(play) -> play.ball
//     transfer(from, to, how, opts) -> { ok, reason, ball }   THE way a ball changes hands. from: the holder (an
//                                    athlete) | a FreeBall | null (the game's free ball). how: 'steal' | 'catch' |
//                                    'intercept' | 'recover' | 'rebound' | 'wall' | 'pull' | 'block' | 'restart' |
//                                    'handoff' ... opts: { anyPhase, teammate, force, flight }
//                                    Refused (nothing changes, refusals counted): a pass in flight to anyone but the
//                                    resolved catcher (opts.flight), a live shot before it is collectable, a reserved
//                                    ball, hands full, down, dead ball, a second change of hands in the frame.
//     release(p, how, spec) -> { ok, reason, ball }  the holder lets go: 'shot' (spec.launch = the engine launch L,
//                                    through p.onShoot) | 'pass' (spec: { to, point, vel, speed, protect, pump, track,
//                                    maxT } -> a flight, steered and caught by pass.js) | 'toss' / 'fumble' / 'drop'
//                                    (spec.vel = { vx, vy, vz }).
//     restart(p, { why, match }) -> { ok, reason, ball }   AnimeMatch's restarts: the ball into p's hands in any
//                                    phase (grabbed if free, handed over if held, the one ball put there if none is left)
//     loose(ball, { by, vel, why }) -> { ok, ball }  nobody owns it. ball: a holder, his Ball, a FreeBall or null.
//                                    why 'block' reads BLOCKED and 'deflect' DEFLECTED for parity ball.mark.show s,
//                                    then LOOSE. A live shot is judged a miss. Emits EV.LOOSE.
//     deflect(ball, { by, vel })      = loose(..., why 'deflect')
//     state() -> { state, holder, ball, owner, prevOwner, lastTouch, reserved, ctx, flight, mark }
//     set(state, { by }) -> { ok }    a holder sub-state hint (evasive, shotPrep, pumpFake, finish); the actions
//                                    running already give it, so nobody has to call this
//     incoming(p) -> bool             a pass is flying to p, or a loose ball is about to reach him (input buffers)
//     flight() -> the pass in the air | null      (pass.js; A4/A8 read F.protect, F.pump, F.blockable)
//     reserve(p, s, { source }) / unreserve(key)   only p may collect the free ball for s seconds (an alley-oop
//                                    target). Request 14: keyed - every reserve is an entry { who, until, source =
//                                    p }; the newest live entry is the one that counts (state().reserved);
//                                    unreserve() drops that newest entry, unreserve(athlete | source) only the entries
//                                    of that athlete / source (a self-pass that misses never clears another's). A
//                                    change of hands to the reserved athlete, a forced transfer, a restart or a knock
//                                    by an opponent of the reserved athlete clears them.
//     claimScore(key) -> bool          true the first time for a shot record / ball: a scorer adds points once
//     integrity() -> { ok, problems, counts }; check() (play/index.js runs it every frame, after the catches)
//     log (state transitions), transfers (the last 64), counts
// Registers ACT.CATCH: the short gather after any change of hands (parity ball.catch.gather); presses made in it are
// buffered (matrix catch.*.* = B) and fire as it ends: catch-and-dribble, catch-and-shoot.
import { addCatchRule } from '../core/engine.js';
import { RIM_R, BALL_R } from '../../hoop.js';
import { Ball } from '../../rig.js';
import { RIM_Z } from '../../config.js';
import { BALL, ACT, EV, REASON } from './contracts.js';
import { registerAction } from './actions.js';

// (kept for old importers: the same names as contracts.js EV.BALL_*)
export const BALL_EV = Object.freeze({ STATE: EV.BALL_STATE, RELEASE: EV.BALL_RELEASE, SCORE: EV.BALL_SCORE });

// the holder's sub-state from the action he runs
const HELD_BY_ACT = [[ACT.DRIBBLE, BALL.EVASIVE], [ACT.PUMP_FAKE, BALL.PUMP_FAKE], [ACT.SHOOT, BALL.SHOT_PREP], [ACT.LAYUP, BALL.FINISH], [ACT.DUNK, BALL.FINISH]];
const HOLD = new Set([BALL.HELD, BALL.DRIBBLE, BALL.EVASIVE, BALL.SHOT_PREP, BALL.PUMP_FAKE, BALL.FINISH]);
const AIR = new Set([BALL.PASS_FLIGHT, BALL.SHOT_FLIGHT]);
const FREE = new Set([BALL.BLOCKED, BALL.DEFLECTED, BALL.LOOSE, BALL.SCORED]);
// legal transitions while the game is live (part 2.2); anything else is counted in integrity.illegal
export function legalTransition(from, to) {
  if (from === to) return true;
  if (from === BALL.DEAD || to === BALL.DEAD) return true;                     // restarts, stoppages
  if (to === BALL.RECOVERING) return !HOLD.has(from);
  if (from === BALL.RECOVERING) return HOLD.has(to);
  if (HOLD.has(from)) return HOLD.has(to) || AIR.has(to) || to === BALL.BLOCKED || to === BALL.DEFLECTED || to === BALL.LOOSE;
  if (from === BALL.PASS_FLIGHT) return HOLD.has(to) || FREE.has(to);
  if (from === BALL.SHOT_FLIGHT) return HOLD.has(to) || FREE.has(to);
  if (FREE.has(from)) return HOLD.has(to) || FREE.has(to);
  return false;
}
// the dribble refresh key (parity dribble.refresh) for a change of hands
const REFRESH = { catch: 'catch', intercept: 'steal', steal: 'steal', recover: 'recover', rebound: 'recover', collect: 'recover', pull: 'recover', block: 'recover', wall: 'wall', restart: 'restart' };
// changes of hands that start the catch gather
const CATCHY = new Set(['catch', 'intercept', 'recover', 'rebound', 'collect', 'wall', 'pull', 'block', 'handoff']);

registerAction({
  id: ACT.CATCH,
  requires: { ball: 'own', live: false },
  phases: (c) => [['gather', c.P('ball.catch.gather')]],
  move: { gather: 'free' },
});

export function install(play) {
  const world = play.world, E = play.engine;
  const now = () => play.now();
  const live = () => { try { return E.isLive(); } catch { return true; } };
  const isAthlete = (x) => !!x && !!x.pos && 'ball' in x;
  const gameFree = () => { try { return E.gameBalls().filter((b) => !b.heldBy); } catch { return []; } };
  const gameFreeAll = () => { try { return E.gameBalls(); } catch { return []; } };
  const holders = () => world.athletes.filter((a) => a.ball && (!E.match || E.inPlay(a)));
  const multi = () => !!play.multiBall?.();              // the lobby's many balls: one record follows the first holder
  const fresh = () => ({ kind: null, by: null, from: null, receiver: null, hoop: null, scoreRef: null, protect: new Set(), t0: now() });

  const G = {
    id: 1, ball: null, state: BALL.DEAD, owner: null, lastTouch: null, prevOwner: null, ctx: fresh(),
    flight: null, mark: null, hint: null, auth: null, wasLive: null, seenBall: false,
  };
  // the keyed ball reserve (request 14 P1-4): entries { who, until, source }; the newest live one counts
  const RES = [];
  const resTop = () => { const t = now(); for (let i = RES.length - 1; i >= 0; i--) if (t >= RES[i].until - 1e-9) RES.splice(i, 1); return RES.length ? RES[RES.length - 1] : null; };
  const resDrop = (f) => { for (let i = RES.length - 1; i >= 0; i--) if (f(RES[i])) RES.splice(i, 1); };
  Object.defineProperty(G, 'reserved', { get: resTop, set: (v) => { if (v == null) RES.length = 0; }, enumerable: true });
  const counts = { twoHolders: 0, extraBalls: 0, noBall: 0, unauthorized: 0, illegal: 0, doubleScore: 0, sharedBall: 0, ownerMismatch: 0, refusals: 0, transfers: 0, restarts: 0, scores: 0 };
  const problems = [], log = [], transfers = [];
  const scoredBalls = new WeakSet(), scoredRecs = new WeakSet(), claimed = new WeakSet();
  // a made ball: EV.BALL_SCORE exactly once per FreeBall, at the moment the engine's ball physics scores it (the
  // world's score callback, wrapped below), so a ball collected in the same frame still reports its score. The
  // per-frame scan and the pre-transfer check are fallbacks; all three dedupe on the ball.
  function noteScore(b, src) {
    if (!b?.scored || scoredBalls.has(b)) return false;
    scoredBalls.add(b);
    if (b.shot) { if (scoredRecs.has(b.shot)) { counts.doubleScore++; problem('doubleScore'); } scoredRecs.add(b.shot); }
    counts.scores++;
    play.emit(EV.BALL_SCORE, { who: b.shot?.by ?? b.by ?? null, ball: b, rec: b.shot || null, pts: b.shot?.pts ?? null, src });
    return true;
  }
  const problem = (kind, detail = {}) => {
    problems.push({ t: now(), kind, ...detail }); if (problems.length > 32) problems.shift();
    play.emit(EV.INTEGRITY, { who: detail.who ?? null, kind, ...detail });
  };

  const cbs = world.ballCallbacks?.(), score0 = cbs?.score;
  const scoreHook = function (b, h) {
    const r = score0?.call(this, b, h);
    if (!play.disposed) { try { if (gameFreeAll().includes(b)) noteScore(b, 'rim'); } catch (e) { play.report(e, 'ball score'); } }
    return r;
  };
  if (cbs && score0) cbs.score = scoreHook;

  // the engine catches nothing of the game ball while the game is live: collection and catches go through transfer()
  // (module-level rule, scoped to this world; not cleared by the Styles engine's reset, removed on dispose)
  let catchOff = addCatchRule((p, b) => {
    if (play.disposed || !live()) return undefined;
    return gameFree().includes(b) ? false : undefined;
  }, world);

  // ---------------------------------------------------------------- the derived state
  function derive(holder, b) {
    if (holder) {
      for (const [act, st] of HELD_BY_ACT) if (play.actions.is(holder, act)) return st;
      if (G.hint && G.hint.who === holder) return G.hint.state;
      return Math.hypot(holder.vel?.x || 0, holder.vel?.y || 0) > 1.5 ? BALL.DRIBBLE : BALL.HELD;
    }
    if (!b) return BALL.DEAD;
    if (!live()) return b.scored ? BALL.SCORED : BALL.DEAD;
    if (G.flight && G.flight.ball === b && !G.flight.done) return BALL.PASS_FLIGHT;
    if (b.shot && !b.shot.judged) return BALL.SHOT_FLIGHT;
    if (b.scored) return BALL.SCORED;
    if (G.mark && G.mark.ball === b && now() - G.mark.t < play.P('ball.mark.show') - 1e-9) {
      if (G.mark.why === 'block') return BALL.BLOCKED;
      if (G.mark.why === 'deflect') return BALL.DEFLECTED;
    }
    return BALL.LOOSE;
  }
  function setState(to, why) {
    const from = G.state;
    if (to === from) return;
    const L = live();
    if (L && G.wasLive !== false && !multi() && !legalTransition(from, to)) { counts.illegal++; problem('illegal', { from, to, why }); }
    G.state = to;
    log.push({ t: now(), from, to, why }); if (log.length > 200) log.shift();
    play.emit(EV.BALL_STATE, { who: G.owner, from, to, why });
  }
  // reconcile the record with the world: who holds it, which object is the ball, the state
  function sync(why = 'sync') {
    const hs = holders(), holder = hs[0] || null;
    if (holder !== G.owner) {
      if (holder) {
        if (G.auth?.to === holder) { /* through transfer() */ }
        else if (!live() || G.wasLive === false || G.wasLive === null) { counts.restarts++; G.ctx = { ...fresh(), kind: 'restart', by: holder }; }
        else if (multi()) { /* (many balls: the record moved on to another hand already on a ball) */ }
        else { counts.unauthorized++; problem('unauthorized', { who: holder, from: G.owner }); G.ctx = { ...fresh(), kind: 'engine', by: holder }; }
        G.prevOwner = G.owner; G.owner = holder; G.lastTouch = holder; G.ball = holder.ball; G.hint = null;
        resDrop((e) => e.who === holder);
      } else {
        // released by the engine (a legacy shot, a strip, a fumble): a release, not a change of hands
        const prev = G.owner, free = gameFree();
        G.prevOwner = prev; G.owner = null; G.lastTouch = prev ?? G.lastTouch; G.hint = null;
        const mine = free.filter((b) => b.by === prev);
        G.ball = mine[mine.length - 1] || free[free.length - 1] || null;
        if (G.ctx.by !== prev || !['shot', 'pass'].includes(G.ctx.kind)) G.ctx = { ...fresh(), kind: G.ball?.why || 'release', by: prev, hoop: G.ball?.shot?.hoop ?? null };
      }
    }
    if (!holder) {
      const free = gameFree();
      if (G.flight && !G.flight.done && free.includes(G.flight.ball)) G.ball = G.flight.ball;
      else if (!G.ball || !free.includes(G.ball)) G.ball = free[free.length - 1] || null;
    } else G.ball = holder.ball;
    if (G.flight && !G.flight.done && ((holder && !multi()) || !gameFree().includes(G.flight.ball))) { G.flight.done = true; G.flight = null; }
    setState(derive(holder, G.ball), why);
  }

  // ---------------------------------------------------------------- transfer: the one function
  function refuse(how, reason, to = null) {
    counts.refusals++;
    G.lastRefusal = { t: now(), how, reason, to };
    return { ok: false, reason };
  }
  function shotCollectable(b) {
    if (!b.shot || b.shot.judged) return true;
    return play.P('ball.collect.shot') === 'offIron' && offIron(b);
  }
  const B = {
    get counts() { return counts; },
    log, transfers,
    transfer(from, to, how = 'collect', opts = {}) {
      sync('pre');
      if (!isAthlete(to) || !world.athletes.includes(to)) return refuse(how, 'no taker');
      if (to.ball) return refuse(how, REASON.HAS_BALL, to);
      if (to.down) return refuse(how, REASON.DOWN, to);
      const anyPhase = !!opts.anyPhase || how === 'restart';
      if (!anyPhase && !live()) return refuse(how, REASON.DEAD, to);
      if (!E.canTransfer()) return refuse(how, 'contested', to);
      let r, src = null;
      if (isAthlete(from)) {
        if (!from.ball) return refuse(how, REASON.NO_BALL, to);
        src = from;
        r = E.steal(from, to, { how, teammate: !!opts.teammate, anyPhase, shooting: true });
      } else {
        const free = gameFree(), fb = from || (G.flight && !G.flight.done ? G.flight.ball : null) || free[free.length - 1] || null;
        if (!fb || fb.heldBy) return refuse(how, REASON.NO_BALL, to);
        // (request 14 P1-3: a stale FreeBall - already caught, cleared, gone - is refused before any state is written)
        if (fb.gone || !gameFreeAll().includes(fb)) return refuse(how, 'ball gone', to);
        if (G.flight && !G.flight.done && G.flight.ball === fb && opts.flight !== G.flight && !opts.force) return refuse(how, 'in flight', to);
        if (!shotCollectable(fb) && how !== 'block' && !opts.force) return refuse(how, 'shot in flight', to);
        if (G.reserved && G.reserved.who !== to && now() < G.reserved.until - 1e-9 && !opts.force) return refuse(how, 'reserved', to);
        src = fb.by || null;
        noteScore(fb, 'collect');
        if (G.state !== BALL.RECOVERING) setState(BALL.RECOVERING, how);
        r = E.grab(to, fb, { how, anyPhase });
      }
      if (!r?.ok) { sync('refused'); return refuse(how, r?.reason || 'refused', to); }
      const teamChange = !!G.owner ? !E.sameTeam(G.owner, to) : !!(src && !E.sameTeam(src, to));
      if (G.flight) { G.flight.done = true; G.flight.result = { how, by: to }; G.flight = null; }
      G.mark = null; G.hint = null;
      if (opts.force) RES.length = 0; else resDrop((e) => e.who === to);
      G.auth = { to };
      G.ctx = { ...fresh(), kind: how, by: to, from: isAthlete(src) ? src : null };
      counts.transfers++;
      transfers.push({ t: now(), from: isAthlete(src) ? src : null, to, how, teamChange }); if (transfers.length > 64) transfers.shift();
      sync(how);
      try { const D = play.dribble; if (D?.refill) { if (REFRESH[how]) D.refill(to, REFRESH[how]); if (teamChange) D.refill(to, 'possession'); } } catch (e) { play.report(e, 'ball refill'); }
      try { play.pass?.clearRequest?.(to); } catch (e) { play.report(e, 'ball request'); }
      if (CATCHY.has(how)) play.actions.start(to, ACT.CATCH, { how }, { quiet: true });
      play.emit(EV.TRANSFER, { who: to, from: isAthlete(src) ? src : null, how, teamChange, ball: G.ball });
      return { ok: true, reason: null, ball: G.ball };
    },

    // a restart (AnimeMatch: tip, after a score, a reset): the ball into p's hands in any phase. A free game ball is
    // grabbed; a held one changes hands; with none left (the match cleared them) the one ball is put in p's hands.
    restart(p, { why = 'restart', match = null } = {}) {
      sync('pre');
      if (!isAthlete(p) || !world.athletes.includes(p)) return refuse('restart', 'no taker');
      if (p.ball) { G.ctx = { ...fresh(), kind: 'restart', by: p }; sync('restart'); return { ok: true, reason: null, ball: p.ball }; }
      const holder = holders()[0] || null, free = gameFree();
      if (holder) return B.transfer(holder, p, 'restart', { anyPhase: true, teammate: true });
      if (free.length) return B.transfer(free[free.length - 1], p, 'restart', { anyPhase: true, force: true });
      const nb = new Ball(p.pos.x, p.pos.y); nb.z = 3.5;
      const scene = match?.scene ?? p.scene ?? null; if (scene) nb.scene = scene;
      p.ball = nb; p.move = null; p.holdT = 0.25; p.reachFor = null;
      if (p.dr) { p.dr.phase = 'gather'; p.dr.t = 0; }
      G.flight = null; G.mark = null; G.hint = null; G.reserved = null; G.auth = { to: p };
      G.ctx = { ...fresh(), kind: 'restart', by: p, why };
      counts.transfers++;
      transfers.push({ t: now(), from: null, to: p, how: 'restart', teamChange: false }); if (transfers.length > 64) transfers.shift();
      sync('restart');
      try { play.dribble?.refill?.(p, 'restart'); } catch (e) { play.report(e, 'ball refill'); }
      play.emit(EV.TRANSFER, { who: p, from: null, how: 'restart', why, teamChange: false, ball: nb });
      return { ok: true, reason: null, ball: nb };
    },

    release(p, how, spec = {}) {
      if (!p?.ball) return { ok: false, reason: REASON.NO_BALL };
      const balls = world.balls, n0 = balls.length;
      if (p.move?.dribble) p.db?.abort?.(how);
      if (how === 'shot') {
        const L = spec.launch;
        if (!L) return { ok: false, reason: 'no launch' };
        p.onShoot(p, L);
      } else if (how === 'pass') {
        if (p.move?.shot) p.sc?.abort?.('pass');
        p.move = null;
        const T = { x: spec.point?.x ?? spec.to?.pos.x ?? p.pos.x, y: spec.point?.y ?? spec.to?.pos.y ?? p.pos.y, z: spec.point?.z ?? spec.z ?? 4.2, who: spec.to || null, style: spec.style || 'normal' };
        p.onPass(p, T);
      } else {
        const r = E.dropBall(p, spec.vel || null, how);
        if (!r.ok) return { ok: false, reason: r.reason };
      }
      const fb = balls.length > n0 ? balls[balls.length - 1] : null;
      if (p.ball || !fb) return { ok: false, reason: 'not released' };
      if (spec.vel && how !== 'toss' && how !== 'fumble' && how !== 'drop') { fb.vx = spec.vel.vx; fb.vy = spec.vel.vy; fb.vz = spec.vel.vz; }
      G.ctx = { ...fresh(), kind: how, by: p, receiver: spec.to || null, hoop: spec.launch?.rec?.hoop ?? spec.hoop ?? null, scoreRef: spec.scoreRef ?? spec.launch?.rec?.pts ?? null, protect: new Set(spec.protect || []) };
      if (how === 'pass') {
        G.flight = {
          ball: fb, by: p, to: spec.to || null, point: spec.point || null, t0: now(), speed: spec.speed ?? play.P('pass.speed', p), z: spec.z ?? play.P('pass.z'),
          track: spec.track ?? play.P('pass.track'), maxT: spec.maxT ?? play.P('pass.maxT'), protect: new Set(spec.protect || []), pump: !!spec.pump,
          blockable: spec.blockable ?? true, done: false, result: null,
        };
      }
      G.mark = null;
      sync(`release:${how}`);
      play.emit(EV.BALL_RELEASE, { who: p, kind: how, ball: fb, to: spec.to || null });
      return { ok: true, reason: null, ball: fb };
    },

    loose(ball = null, { by = null, vel = null, why = 'loose', anyPhase = false } = {}) {
      let fb = null, holder = null;
      if (isAthlete(ball)) holder = ball.ball ? ball : null;
      else if (ball && !world.balls.includes(ball)) holder = world.athletes.find((a) => a.ball === ball) || null;
      if (isAthlete(ball) && !holder) return { ok: false, reason: REASON.NO_BALL };
      if (holder) {
        const r = E.knockLoose(holder, by, vel, { how: why, shooting: true, teammate: by === holder, anyPhase });
        if (!r.ok) return { ok: false, reason: r.reason };
        fb = r.ball;
        if (G.ball && G.ball !== fb) G.ball.gone = true;
      } else {
        const free = gameFree();
        fb = ball && free.includes(ball) ? ball : !ball ? free[free.length - 1] || null : null;
        if (!fb) return { ok: false, reason: REASON.NO_BALL };
        if (vel) { fb.vx = vel.vx ?? fb.vx; fb.vy = vel.vy ?? fb.vy; fb.vz = vel.vz ?? fb.vz; }
        if (fb.shot && !fb.shot.judged) world.judge?.(fb, false);
        if (by) fb.lastTouch = by;
      }
      if (G.flight && G.flight.ball === fb) { G.flight.done = true; G.flight.result = { how: why, by }; G.flight = null; }
      // (request 14: knocked off its reserved path by an opponent of the reserved athlete: the reserve lets go)
      if (by) resDrop((e) => e.who && e.who !== by && !E.sameTeam(e.who, by));
      G.mark = { why, t: now(), ball: fb, by };
      if (by) G.lastTouch = by;
      sync(why);
      play.emit(EV.LOOSE, { who: by, why, ball: fb, at: fb ? { x: fb.x, y: fb.y, z: fb.z } : null, from: holder });
      return { ok: true, reason: null, ball: fb };
    },
    deflect(ball = null, { by = null, vel = null } = {}) { return B.loose(ball, { by, vel, why: 'deflect' }); },
    // a wall contact (loose.js): marks the ball for the 'wall' recovery and judges a shot a miss there
    wallHit(fb, speed) {
      if (!fb) return;
      if (fb.shot && !fb.shot.judged && play.P('ball.wall.judge')) world.judge?.(fb, false);
      const F = G.flight;
      if (F && F.ball === fb) { F.done = true; F.result = { how: 'wall' }; G.flight = null; }
      G.mark = { why: 'wall', t: now(), ball: fb, by: null };
      sync('wall');
      play.emit(EV.LOOSE, { who: null, why: 'wall', ball: fb, speed, at: { x: fb.x, y: fb.y, z: fb.z } });
    },
    markOf(fb) { return G.mark && G.mark.ball === fb ? { ...G.mark } : null; },

    state() {
      return { state: G.state, holder: play.holder(), ball: G.ball, owner: G.owner, prevOwner: G.prevOwner, lastTouch: G.lastTouch, reserved: G.reserved ? { ...G.reserved } : null, ctx: G.ctx, flight: G.flight, mark: G.mark ? { ...G.mark } : null };
    },
    set(state, { by = null } = {}) {
      const holder = play.holder();
      if (!holder || !HOLD.has(state) || (by && by !== holder)) { counts.refusals++; return { ok: false, reason: holder ? 'not a holder state' : REASON.NO_BALL }; }
      if (!legalTransition(G.state, state)) { counts.refusals++; return { ok: false, reason: 'illegal' }; }
      G.hint = state === BALL.HELD ? null : { state, who: holder, t: now() };
      sync('set');
      return { ok: true };
    },
    flight() { return G.flight && !G.flight.done ? G.flight : null; },
    get lastRefusal() { return G.lastRefusal || null; },
    incoming(p) {
      if (!p || p.ball) return false;
      if (G.flight && !G.flight.done && G.flight.to === p) return true;
      if (G.owner || !G.ball || ![BALL.LOOSE, BALL.DEFLECTED, BALL.BLOCKED, BALL.SCORED].includes(G.state)) return false;
      return Math.hypot(G.ball.x - p.pos.x, G.ball.y - p.pos.y) < play.P('ball.collect.r', p) * 2;
    },
    reserve(p, s, { source = null } = {}) { resDrop((e) => e.source === (source ?? p) && e.who === p); RES.push({ who: p, until: now() + s, source: source ?? p }); return true; },
    unreserve(key) {
      if (key === undefined) { const t = resTop(); if (t) RES.splice(RES.indexOf(t), 1); return; }
      resDrop((e) => e.who === key || e.source === key);
    },
    reservations: () => (resTop(), RES.map((e) => ({ ...e }))),
    claimScore(key) {
      if (!key) return false;
      if (claimed.has(key)) { counts.doubleScoreAttempts = (counts.doubleScoreAttempts || 0) + 1; return false; }
      claimed.add(key); return true;
    },
    sync,

    integrity() {
      const bad = ['twoHolders', 'extraBalls', 'noBall', 'unauthorized', 'illegal', 'doubleScore', 'sharedBall', 'ownerMismatch'].filter((k) => counts[k] > 0);
      return { ok: bad.length === 0 && (play.integrity?.twoHolders ?? 0) === 0, problems: problems.map((x) => ({ ...x, who: x.who?.name ?? x.who ?? null, from: x.from?.name ?? x.from ?? null })), counts: { ...counts }, bad };
    },
    // every frame (play/index.js onFrame: after the catches and the match's rules)
    check() {
      sync('frame');
      const L = live(), hs = world.athletes.filter((a) => a.ball), free = gameFree();
      const inGame = hs.filter((a) => !E.match || E.inPlay(a));
      const M = multi();
      if (inGame.length > 1 && !M) { counts.twoHolders++; problem('twoHolders', { holders: inGame.length }); }
      if (new Set(hs.map((a) => a.ball)).size < hs.length) { counts.sharedBall++; problem('sharedBall'); }
      const n = inGame.length + free.length;
      if (n > 0) G.seenBall = true;
      if (L && G.wasLive && n > 1 && !M) { counts.extraBalls++; problem('extraBalls', { n }); }
      if (L && G.wasLive && G.seenBall && n === 0) { counts.noBall++; problem('noBall'); }
      if ((inGame[0] || null) !== G.owner && !M) { counts.ownerMismatch++; problem('ownerMismatch', { who: inGame[0] || null }); }
      for (const b of free) noteScore(b, 'frame');                              // (a fallback: the hook below sees it first)
      G.wasLive = L; G.auth = null;
      try { play.pass?.tick?.(); } catch (e) { play.report(e, 'pass tick'); }
    },
    reset() {
      RES.length = 0;
      Object.assign(G, { ball: null, state: BALL.DEAD, owner: null, lastTouch: null, prevOwner: null, ctx: fresh(), flight: null, mark: null, hint: null, auth: null, wasLive: null, seenBall: false });
      for (const k of Object.keys(counts)) counts[k] = 0;
      problems.length = 0; log.length = 0; transfers.length = 0;
    },
    dispose() { if (catchOff) { catchOff(); catchOff = null; } offStep(); if (cbs && cbs.score === scoreHook) cbs.score = score0; },
  };

  // every substep, last in the play stage (resolve 'custom', after the interceptions and collections): steer the pass,
  // keep the ball inside the walls, reconcile. Before the engine moves the balls, so a wall bounce is in time.
  const offStep = play.resolve.register('custom', 'ball.step', (pl, h) => [{ by: null, d: 0, kind: 'ballStep', apply: () => {
    try { play.pass?.steer?.(h); } catch (e) { play.report(e, 'pass steer'); }
    try { play.loose?.walls?.step?.(h); } catch (e) { play.report(e, 'walls'); }
    sync('substep');
    return false;
  } }]);
  return B;
}

// a missed shot off the iron (or well off the glass), dropping and clear of the cylinder (as game/catch.js offIron)
export function offIron(b) {
  const h = b.shot?.hoop; if (!h) return true;
  const c = h.rimCenter ? h.rimCenter() : { x: h.x, y: h.y, z: RIM_Z }, hd = Math.hypot(b.x - c.x, b.y - c.y);
  if (!(b.rimHits > 0 || (b.boarded && hd > RIM_R + 1.5))) return false;
  if (b.vz > 3) return false;
  return hd > RIM_R + BALL_R + 0.3 || b.z < RIM_Z - 0.8;
}
