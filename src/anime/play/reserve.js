// Multi-player reservations (directive 08 §10; docs/anime/styles2-core.md §3). A synchronized action - a forced
// teammate shot, a return pass, a cinematic finish, a contact dunk's pull - reserves its participants and (maybe)
// the ball as ONE transaction, so nothing contradictory can start on top of it: no athlete is in two live
// reservations, at most one reservation holds the ball, a reserved athlete can't start unrelated actions, and a
// reserved ball changes hands only through its reservation.
//
//   install(play) -> play.reserve        (play/index.js installs it after the modules; lead-owned A03 file)
//     take(spec) -> { ok, R } | { ok: false, reason, conflict }
//       spec: { by, who: [athletes] (by is always in), ball: false, kind, prio = 0, dur = Infinity,
//               allow: [action ids the participants may still start] (ACT.CATCH always), allowAbilities: [ability ids],
//               cancelOn: ['stun', 'leave', 'dead', 'score', 'ballLost'] (default all), stunOk: [athletes],
//               keepOnBallLost: false (q14-protect3: the ball taken / knocked loose by an opponent of `by` ends a ball
//               reservation even when its cancelOn leaves 'ballLost' out - set this to keep it alive),
//               preempt: false (a strictly higher prio takes a conflicting reservation over: the old one is
//               cancelled 'preempted'), guard: true (the ball moves only through R), onEnd(why, R), data }
//     batch([spec, ...]) -> [result, ...]  several requests in the same substep, granted in a deterministic order:
//                                          prio (high first), then the initiator's world order, then the list order
//     of(p) -> R | null, ballR() -> R | null, list(), integrity() -> { ok, problems, counts }
//     ball: { token() -> { id, tx, owner }, same(token) -> bool, tx }   the ball's stable identity: one game ball
//                                          (id), every change of hands / release / loose bumps tx - a Ball OBJECT is
//                                          new after every catch, so key on this, never on the object
//   R (a reservation): { id, by, who, ball, kind, prio, t0, positions (Map p -> {x,y} at the start), cine (Map
//     p -> {x,y} the cinematic positions set with setPos), state: 'live' | 'ended' | 'cancelled', why, data }
//     R.has(p), R.end(why = 'done'), R.cancel(why), R.allowStun(p), R.setPos(p, x, y)
//     R.transfer(from, to, how, opts) / R.release(p, how, spec) / R.throw(p, opts)   the ball, as R
//     R.releaseBall()                      R stops holding the ball (it stays reserved for its participants)
//     R.restorePositions()                  everyone back where R found them (engine.blink)
//     anime-34 (forced actions; docs/anime/styles4-core.md §10): R.steer(q, input | fn(q, base, R) | null) drives a
//       participant's input through the controller gate (null gives it back); R.act(q, actionId, args) starts a play
//       action for him (forced, through R); R.controllers (Map q -> 'human' | 'ai' | 'none' at the start), R.startTick.
//       A reservation that steers anyone ends at most FORCE.maxDur (10 s) after its start ('time'), and every forced
//       input ends with it (stun, leave, dead ball, score, reset - the usual cancel rules).
// Cancelled at once (R.onEnd(why), EV.RESERVE_END { why }) when: a participant is stunned / down ('stun', unless
// in stunOk), leaves the game ('leave'), the ball goes dead ('dead'), a basket is scored ('score') or the reserved
// ball is lost outside R ('ballLost'); and on play.reset ('reset'). A dur runs out as 'time'.
// Request 14 (§28 "no ball permanently stuck in a reservation"; docs/anime/play-ball.md): a reserved ball that leaves
// R from outside (knocked loose, taken, released by someone else) is let go AT ONCE (R.releaseBall), whatever cancelOn
// says - cancelOn only decides whether the whole reservation ends; and no reservation lives longer than RESERVE.maxAge
// ('cap'), with or without a dur.
import { ACT, EV, REASON } from './contracts.js';

const DEFAULT_CANCEL = ['stun', 'leave', 'dead', 'score', 'ballLost'];
// anime-34: a reservation that drives anyone's input ends at most FORCE.maxDur after it started (spec.maxForce)
export const FORCE = Object.freeze({ maxDur: 10 });
// request 14: the hard cap on any reservation's age (s) - one missed onEnd can never keep a ball reserved for good
export const RESERVE = Object.freeze({ maxAge: 15 });

export function install(play) {
  const world = play.world, E = play.engine;
  const now = () => play.now();
  const live = [];                     // live reservations, in grant order
  let seq = 0, reqSeq = 0;
  const counts = { granted: 0, refused: 0, cancelled: 0, ended: 0, preempted: 0, doubleBooked: 0, ballTwice: 0 };
  const problems = [];
  // the ball's stable identity / transaction counter
  const BALL = { id: 1, tx: 0, owner: null };
  const bump = () => { BALL.tx++; BALL.owner = play.holder(); };
  const offs = [play.bus.on(EV.TRANSFER, bump), play.bus.on(EV.BALL_RELEASE, bump), play.bus.on(EV.LOOSE, bump)];
  let inR = null;                      // the reservation moving the ball right now (its own transfer / release)

  const idx = (p) => world.athletes.indexOf(p);
  const of = (p) => live.find((R) => R.who.includes(p)) || null;
  const ballR = () => live.find((R) => R.ball) || null;

  function conflictOf(spec, who) {
    for (const R of live) {
      if (spec.ball && R.ball && !play.multiBall?.()) return R;          // (the lobby's many balls: one each)
      if (who.some((p) => R.who.includes(p))) return R;
    }
    return null;
  }
  function take(spec = {}) {
    const by = spec.by;
    if (!by || !world.athletes.includes(by)) return refuse(spec, 'no initiator');
    const who = [by, ...(spec.who || []).filter((q) => q && q !== by)];
    for (const q of who) if (!world.athletes.includes(q)) return refuse(spec, 'not in the game');
    const prio = spec.prio ?? 0;
    let c = conflictOf(spec, who);
    while (c) {
      if (spec.preempt && prio > c.prio) { cancel(c, 'preempted'); counts.preempted++; c = conflictOf(spec, who); continue; }
      return refuse(spec, c.ball && spec.ball ? 'ball reserved' : REASON.RESERVED, c);
    }
    const R = {
      id: ++seq, by, who, ball: !!spec.ball, kind: spec.kind || 'action', prio, t0: now(), t1: now() + (spec.dur ?? Infinity),
      allow: new Set([ACT.CATCH, ...(spec.allow || [])]), allowAbilities: new Set(spec.allowAbilities || []),
      cancelOn: new Set(spec.cancelOn || DEFAULT_CANCEL), stunOk: new Set(spec.stunOk || []), guard: spec.guard !== false, keepOnBallLost: !!spec.keepOnBallLost,
      positions: new Map(who.map((q) => [q, { x: q.pos.x, y: q.pos.y }])), cine: new Map(), state: 'live', why: null, data: spec.data || {},
      onEnd: spec.onEnd || null, ballTx: { ...BALL }, holder: play.multiBall?.() ? (by.ball ? by : null) : play.holder(),
      // anime-34: who controlled each participant at the start (restored by itself: the controller is never swapped),
      // the start tick, the forced inputs (R.steer)
      controllers: new Map(who.map((q) => [q, play.input?.isHuman?.(q) ? 'human' : q.ctrl ? 'ai' : 'none'])), startTick: Math.round(now() * 120), steering: new Map(), capped: false,
    };
    R.has = (p) => R.who.includes(p);
    R.end = (why = 'done') => finish(R, why, 'ended');
    R.cancel = (why = 'cancelled') => cancel(R, why);
    R.allowStun = (p) => { R.stunOk.add(p); };
    R.setPos = (p, x, y) => { R.cine.set(p, { x, y }); };
    R.releaseBall = () => { R.ball = false; };
    R.restorePositions = () => { for (const [q, o] of R.positions) if (world.athletes.includes(q) && !q.down) E.blink(q, o.x, o.y); };
    // anime-34 forced actions (docs/anime/styles4-core.md §10): drive a participant's input, start an action for him
    R.steer = (q, inp) => {
      if (R.state !== 'live' || !R.who.includes(q)) return false;
      if (inp == null) R.steering.delete(q); else R.steering.set(q, inp);
      if (inp != null && !R.capped) { R.capped = true; R.t1 = Math.min(R.t1, R.t0 + (spec.maxForce ?? FORCE.maxDur)); }
      play.layer?.onControl?.(q);
      return true;
    };
    R.act = (q, id, args = {}) => (R.state === 'live' && R.who.includes(q) ? play.actions.start(q, id, { ...args, reservation: R }, { force: true }) : { ok: false, reason: 'not reserved' });
    R.transfer = (from, to, how, opts = {}) => asR(R, () => play.ball.transfer(from, to, how, { ...opts, reservation: R }));
    // (the ball it lets go stays its own while it flies: with many balls that is how the gate knows which one it is)
    R.release = (p, how, spec2 = {}) => asR(R, () => { const r = play.ball.release(p, how, { ...spec2, reservation: R }); if (r?.ok && r.ball) R.freeBall = r.ball; return r; });
    R.throw = (p, opts = {}) => asR(R, () => play.pass.throw(p, { ...opts, reservation: R }));
    live.push(R);
    counts.granted++;
    play.emit(EV.RESERVE_START, { who: by, R, kind: R.kind, participants: who, ball: R.ball });
    return { ok: true, reason: null, R };
  }
  function refuse(spec, reason, conflict = null) {
    counts.refused++;
    play.emit(EV.RESERVE_REFUSED, { who: spec.by || null, kind: spec.kind || 'action', reason, conflict });
    return { ok: false, reason, conflict };
  }
  function asR(R, fn) {
    if (R.state !== 'live') return { ok: false, reason: 'reservation over' };
    const was = inR; inR = R;
    try { return fn(); } finally { inR = was; }
  }
  function finish(R, why, state) {
    if (R.state !== 'live') return false;
    const i = live.indexOf(R); if (i >= 0) live.splice(i, 1);
    R.state = state; R.why = why;
    // (forced inputs end with it: the participants' own controllers answer again from this substep)
    if (R.steering?.size) { const qs = [...R.steering.keys()]; R.steering.clear(); for (const q of qs) if (world.athletes.includes(q)) play.layer?.onControl?.(q); }
    if (state === 'cancelled') counts.cancelled++; else counts.ended++;
    try { R.onEnd?.(why, R); } catch (e) { play.report(e, `reservation ${R.kind} onEnd`); }
    play.emit(EV.RESERVE_END, { who: R.by, R, kind: R.kind, why, cancelled: state === 'cancelled' });
    return true;
  }
  const cancel = (R, why) => finish(R, why, 'cancelled');

  // several requests in one substep: a deterministic grant order, whatever order the code asked in
  function batch(specs = []) {
    const order = specs.map((s, k) => ({ s, k, seq: ++reqSeq }));
    order.sort((a, b) => (b.s.prio ?? 0) - (a.s.prio ?? 0) || idx(a.s.by) - idx(b.s.by) || a.k - b.k);
    const out = new Array(specs.length);
    for (const o of order) out[o.k] = take(o.s);
    return out;
  }

  // ---------------------------------------------------------------- the gates (installed by play/index.js)
  // may p start action id? null = yes, else REASON.RESERVED (forced starts are not the player's choice: they pass)
  function actionGate(p, id, args = {}, { force = false } = {}) {
    if (force || !live.length) return null;
    const R = of(p);
    if (!R) return null;
    if (args?.reservation === R || R.allow.has(id)) return null;
    return REASON.RESERVED;
  }
  function abilityGate(p, slot) {
    if (!live.length) return null;
    const R = of(p);
    if (!R) return null;
    const id = slot === 'zone' || slot === 'awaken' ? slot : play.layer?.abilities?.current?.(p, slot);
    return R.allowAbilities.has(id) || R.allowAbilities.has(slot) ? null : REASON.RESERVED;
  }
  // a change of hands of a reserved ball: only through its reservation
  function ballGate(from, to, how, opts = {}) {
    if (play.multiBall?.()) {                              // many balls: a reservation guards its own holder's ball
      // (and the ball it let go - a self-pass in the air - so its own thrower can't just pick it back up off the floor)
      for (const R of live) if (R.ball && R.guard && (R.who.includes(from) || (R.freeBall && from === R.freeBall)) && opts.reservation !== R && inR !== R) return REASON.RESERVED;
      return null;
    }
    const R = ballR();
    if (!R || !R.guard) return null;
    if (opts.reservation === R || inR === R) return null;
    return REASON.RESERVED;
  }
  function releaseGate(p, how, spec = {}) {
    if (play.multiBall?.()) {
      for (const R of live) if (R.ball && R.guard && p?.ball && R.who.includes(p) && spec.reservation !== R && inR !== R) return REASON.RESERVED;
      return null;
    }
    const R = ballR();
    if (!R || !R.guard || !p?.ball) return null;
    if (spec.reservation === R || inR === R) return null;
    return REASON.RESERVED;
  }

  // ---------------------------------------------------------------- every substep: the cancel rules
  const offScore = play.bus.on(EV.BALL_SCORE, () => { for (const R of [...live]) if (R.cancelOn.has('score')) finish(R, 'score', 'ended'); });
  // (q14-protect3, audit-possession n57: the ball LOST - taken by, or knocked loose by, an opponent of R's initiator -
  // ends R whatever its cancelOn lists, unless the spec says keepOnBallLost: a reservation never outlives its ball and
  // keeps gating its members' actions; a teammate's catch only lets the ball go, as before)
  const lostToOpp = (R, ty, e) => ty !== EV.BALL_RELEASE && !!e?.who && !R.who.includes(e.who) && !E.sameTeam(e.who, R.by);
  const endsOnLoss = (R, ty, e) => R.cancelOn.has('ballLost') || (!R.keepOnBallLost && lostToOpp(R, ty, e));
  const offLost = [EV.TRANSFER, EV.LOOSE, EV.BALL_RELEASE].map((ty) => play.bus.on(ty, (e) => {
    if (play.multiBall?.()) {                              // many balls: only its own holder losing his
      for (const R of [...live]) if (R.ball && inR !== R && endsOnLoss(R, ty, e) && R.holder && !R.holder.ball) cancel(R, 'ballLost');
      return;
    }
    const R = ballR();
    if (!R || inR === R) return;
    // (the ball left R from outside: R stops guarding it now, so the loose ball is anybody's)
    if (!endsOnLoss(R, ty, e)) {
      if (ty !== EV.BALL_RELEASE && e?.who && !R.who.includes(e.who)) { R.releaseBall(); play.emit('reserve:ballOut', { who: R.by, R, kind: R.kind, by: e.who, how: e.how || e.why || null }); }
      return;
    }
    cancel(R, 'ballLost');
  }));
  function step() {
    if (!live.length) return;
    const t = now(), isLive = (() => { try { return E.isLive(); } catch { return true; } })();
    for (const R of [...live]) {
      if (t >= R.t1 - 1e-9) { finish(R, 'time', 'ended'); continue; }
      if (t - R.t0 >= RESERVE.maxAge - 1e-9) { finish(R, 'cap', 'ended'); continue; }
      if (R.cancelOn.has('dead') && !isLive) { cancel(R, 'dead'); continue; }
      if (R.cancelOn.has('leave') && R.who.some((q) => !world.athletes.includes(q) || (E.match && !E.inPlay(q)))) { cancel(R, 'leave'); continue; }
      if (R.cancelOn.has('stun') && R.who.some((q) => !R.stunOk.has(q) && (q.down || play.layer?.status?.noControl?.(q)))) { cancel(R, 'stun'); continue; }
    }
    // integrity: nobody in two, the ball in at most one
    const seen = new Set();
    let balls = 0;
    for (const R of live) {
      if (R.ball) balls++;
      for (const q of R.who) { if (seen.has(q)) { counts.doubleBooked++; problem('doubleBooked', { who: q }); } seen.add(q); }
    }
    if (balls > 1) { counts.ballTwice++; problem('ballTwice', { n: balls }); }
  }
  function problem(kind, d = {}) { problems.push({ t: now(), kind, ...d }); if (problems.length > 32) problems.shift(); play.emit(EV.INTEGRITY, { who: d.who ?? null, kind: 'reservation.' + kind, ...d }); }
  const offStep = play.resolve.register('custom', 'reserve.step', () => [{ by: null, d: 0, kind: 'reserveStep', apply: () => { step(); return false; } }]);
  // the forced inputs (R.steer): an input object, or fn(q, base, R) -> input | null (null = his own this frame)
  const steerFn = (q, base) => {
    if (!live.length) return null;
    const R = of(q); const inp = R?.steering?.get(q);
    if (inp == null) return null;
    const v = typeof inp === 'function' ? inp(q, base, R) : inp;
    return v ? { dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false, walk: false, hold: false, protect: false, ...v } : null;
  };
  if (play.layer) { play.layer.inputOverrides ||= []; play.layer.inputOverrides.push(steerFn); }

  return {
    take, batch, of, ballR, list: () => [...live],
    actionGate, abilityGate, ballGate, releaseGate, step,
    ball: { token: () => ({ id: BALL.id, tx: BALL.tx, owner: play.holder() }), same: (tok) => !!tok && tok.id === BALL.id && (tok.tx === BALL.tx || (play.multiBall?.() && !!tok.owner?.ball)), get tx() { return BALL.tx; } },
    get inside() { return inR; },
    integrity() { return { ok: counts.doubleBooked === 0 && counts.ballTwice === 0, problems: problems.map((x) => ({ ...x, who: x.who?.name ?? x.who ?? null })), counts: { ...counts } }; },
    reset() { for (const R of [...live]) cancel(R, 'reset'); BALL.tx = 0; BALL.owner = null; },
    dispose() {
      for (const R of [...live]) cancel(R, 'dispose'); offStep(); offScore(); for (const o of offLost) o(); for (const o of offs) o();
      const L = play.layer?.inputOverrides, k = L ? L.indexOf(steerFn) : -1; if (k >= 0) L.splice(k, 1);
    },
  };
}
