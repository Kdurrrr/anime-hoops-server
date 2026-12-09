// Passing, the highlighted target, interception and requests (A6; docs/anime/GAMEPLAY-PLAN.md part 2.2, 3.1;
// docs/anime/play-ball.md). Directive 07 §15, §18, §27 situations 5 and 6; directive 09 §14-§15 (A06: free passing).
//
// Directive 09: possession gives the freedom to throw. A PASS press with the ball, in a state that allows it, always
// releases the ball (parity pass.noTarget 'free'): with a teammate in the aim cone (pass.cone, pass.range; he is
// highlighted, EV.HIGHLIGHT) it is ASSISTED - thrown to where he will be (pass.lead.k, capped pass.lead.max), its
// planned point corrected in flight by at most pass.correct.max ft (pass.correct.rate ft/s), never homing - and with
// nobody it is FREE, along the aim (play.input's mouse / set aim, else the held move direction, else the facing) to
// the mouse point or pass.free.dist ft. Either way the ball flies its planned arc at pass.speed to pass.z and from the
// planned arrival (+ pass.catch.grace) it is the ball's own physics: a loose ball anybody eligible may recover. A
// contact on the way (the backboard, the rim: pass.contact.dv) or a wall (loose.js) makes it loose at once. It is never
// deleted, returned or turned into a restart. pass.assist 0 (or setAssist(p, 0), or a press with { manual: true }) is
// manual passing: no receiver is picked, the ball goes exactly along the aim. A receiver NAMED by the AI (args.to /
// who) that is not valid is refused (REASON.NO_TARGET) - the AI never throws the ball away by accident.
// Ability passes (throw() called by a Style) keep the steering they were built with (pass.track.ability: they follow
// their receiver); the cinematic categories always do.
// A teammate the pass isn't for lets it go by; on a free pass any teammate of the passer catches it in his catch
// volume (pass.catch.r). Defenders intercept only by JUMPING into the lane (pass.intercept): their reach volume (A4's
// block.reachVolume: live only in the jump's active window, so too early or too late misses) swept against the ball's
// path this substep. A defender standing in the lane does nothing (no auto-absorb). A pump pass is a pass pressed
// during a shot before the release (matrix shoot.prep/rise.pass = A).
// Enhanced passes are this same pass with protection categories on the flight: PROT.INTERCEPT stops ordinary
// interceptions, and only PROT.INTERCEPT_ABILITY stops an ability's (LOCK's INTERCEPT pierces the ordinary one).
//
//   install(play) -> play.pass    (registers ACT.PASS and ACT.REQUEST; its resolver goes in the 'intercept' slot)
//     target(p, { aim }) -> athlete | null       the highlighted teammate for p's aim (pass.cone, pass.range, pass.tie)
//     aim(p, { aim }) -> { ang, x, y, src }      the pass direction: an explicit aim, play.input's non-context aim, a
//                                                human's held move direction, else his facing (AI: the context aim)
//     throw(p, { to, pump, protect, speed, free, track, style, any, ordinary, named, aim, manual }) -> { ok, reason,
//                                                ball }   the PASS action's release calls it ({ ordinary: true });
//                                                abilities call it for their passes (Lucky Pass, OUTLET, Star Relay)
//                                                with { protect: [PROT.INTERCEPT] } etc. No `to`: a free pass.
//     setAssist(p, k) / assistOf(p)              manual passing per athlete (0..1; null = parity pass.assist)
//     interceptRule(defender, flight, { ability, vol, h }) -> claim | null    a resolve 'intercept' claim: needs a
//                                                jumping defender (or, with ability, the ability's own volume)
//     steer(h)                                    every substep (ball.js's custom step)
//   directive 08 (docs/anime/styles2-core.md §5):
//     throw(p, { category, reservation, ... })   category: contracts.js PASS_CAT (its PASS_PROTECT set is added to the
//                                                flight's protect; F.category / F.reservation are kept on the flight).
//                                                reservation: a play.reserve R holding the ball - the pass is R's own
//     interceptRule(..., { counter })              a special counter (e.g. 'lock.intercept'): the category table decides
//     counterAllowed(counterId, flight) -> bool / registerCounter(id, { [category]: bool })
//     addTouchPass(p, { target, category, fallback, until, source, onTouch }) -> off()   the touch pass: when p gains
//                                                the ball (a catch, an interception, a recovery) he passes it on at
//                                                once - the same substep - to target(p) (none given: his aim's highlight).
//                                                A lookup that fails (throws, or names someone who can't take it) falls
//                                                back to the aim's highlight; target(p) returning null means "no throw".
//                                                No teammate -> fallback: 'keep' (ordinary possession) | 'nearest' |
//                                                'aim' (a free pass along his aim) | 'direction' (a human: a free pass
//                                                along his aim; an AI: keep). Never lost.
//     touchPasses() / afterTransfer(to, how)       (play/index.js calls afterTransfer after every transfer)
//   directive 11 (I1; docs/anime/WORLD-PLAN.md "The lobby game"): PICKUP passing. In a lobby (the match is a
//   play/match.js LobbyMatch: match.lobby) nobody has a team-mate, so "a team-mate" above reads "anybody else in the
//   game": the highlight / assisted target is the athlete in the aim cone (the same pass.cone, pass.range, pass.tie),
//   the ball is thrown to where he will be, and he catches it in his catch volume like a team-mate would. Everybody
//   else may still intercept it by jumping into the lane (pass.intercept). A free pass (nobody in the cone) is
//   caught by whoever's catch volume it reaches first. pickup() says if the rule is on.
//     request(p) / requested(p) / requests() / clearRequest(p)     the call-for-ball flag (+ EV.PASS_REQUEST)
//     tick()                                      every frame (ball.check): the highlight, request expiry
// The flight (ball.flight()) carries, besides ball.js's fields: mode 'assist' | 'free' | 'home', T (the planned point,
// corrected for 'assist'), T0 (as thrown), rem (s to the planned arrival), assist (0..1), category, reservation.
import { PHYS } from '../../hoop.js';
import { ACT, EV, PROT, REASON, PASS_CAT, PASS_PROTECT, PASS_COUNTERS, angDiff } from './contracts.js';
import { registerAction } from './actions.js';
import { reachVolume } from './loose.js';

// (kept for old importers: the same names as contracts.js EV.PASS_*)
export const PASS_EV = Object.freeze({ REQUEST: EV.PASS_REQUEST, INTERCEPT: EV.PASS_INTERCEPT, CATCH: EV.PASS_CATCH });

// the press's own aim: args.aim (an angle or a point), else the legacy bridge's pass point (passTo.x, y)
const aimArg = (a) => a.aim ?? (a.x != null && a.y != null ? { x: a.x, y: a.y } : null);

registerAction({
  id: ACT.PASS,
  requires: { ball: 'own', live: false },
  // the receiver is fixed at the press (it can't change after the release); a press during a shot is a pump pass.
  // No receiver: a free pass (its direction is read at the release). A named receiver (the AI's args.to / who, the
  // legacy bridge's passTo.who) must be valid, or the press is refused. In a dead-ball phase only a named receiver
  // (the legacy AI's check-up pass) - the engine catches that one.
  check(c) {
    const pass = c.play.pass;
    if (!pass?.pick) return REASON.NOT_BUILT;
    const named = c.args.to || c.args.who || null;
    if (!c.play.engine.isLive()) { if (!named) return REASON.DEAD; c.args.dead = true; }
    const shooting = c.play.actions.is(c.p, ACT.SHOOT);
    if (shooting) { const pump = c.P('pass.pump'); if (!pump?.allowed) return REASON.BUSY; c.args.pump = true; }
    const to = pass.pick(c.p, c.args);
    if (named && !to) return REASON.NO_TARGET;
    if (!to && !c.args.free && c.P('pass.noTarget') === 'refuse') return REASON.NO_HIGHLIGHT;
    c.args.recv = to;
    return null;
  },
  phases: (c) => (c.args.pump ? [['release', 0], ['recovery', c.P('pass.recovery')]] : [['windup', c.P('pass.windup')], ['release', 0], ['recovery', c.P('pass.recovery')]]),
  commitAt: 'release',
  // the body keeps moving through the whole pass (jog, sideways, backward: directive 09 §14.6)
  move: { windup: 'free', release: 'free', recovery: 'free' },
  enter: {
    release(c) {
      const dead = !!c.args.dead, named = !!(c.args.to || c.args.who);
      const r = c.play.pass.throw(c.p, { to: c.args.recv || null, named, ordinary: true, aim: aimArg(c.args), manual: !!c.args.manual, pump: !!c.args.pump, free: !c.args.recv, any: dead, anyPhase: dead });
      c.data.result = r;
      if (!r.ok) c.emit(EV.ACT_FAIL, { reason: r.reason });
    },
  },
  takes: { pass: true },
  legacy: ['passTo'],
});

registerAction({
  id: ACT.REQUEST,
  requires: { ball: 'none', live: false },
  phases: [['call', 0]],
  cooldown: (c) => c.P('pass.request.cd'),
  commit(c) { c.play.pass.request(c.p); },
});

export function install(play) {
  const world = play.world, E = play.engine;
  const now = () => play.now();
  let lastH = 1 / 120;

  // the velocity that takes ball b to T at `speed` (ft/s along the straight line), gravity made up for
  function velTo(b, T, speed) {
    const dx = T.x - b.x, dy = T.y - b.y, dz = T.z - b.z, D = Math.max(0.25, Math.hypot(dx, dy, dz)), tau = D / Math.max(1, speed);
    return { vx: dx / tau, vy: dy / tau, vz: dz / tau + 0.5 * PHYS.g * tau, tau };
  }
  const chest = (q, F) => ({ x: q.pos.x, y: q.pos.y, z: (q.z || 0) + (F?.z ?? play.P('pass.z')) });
  const inGame = (q) => !!q && world.athletes.includes(q) && (!E.match || E.inPlay(q));
  // (directive 11) pickup: a lobby's athletes are each their own side; for passing, anybody else is a receiver
  const pickup = () => !!E.match?.lobby;
  const isMate = (a, b) => (pickup() ? !!a && !!b && a !== b : E.sameTeam(a, b));
  // (the lobby's many balls: hands already full take no pass)
  const matesOf = (p) => (pickup() ? E.participants().filter((q) => q !== p && !(q.ball && play.multiBall?.())) : E.teammatesOf(p));

  const isHuman = (p) => !!play.input?.isHuman?.(p);
  const assists = new Map();                                   // p -> 0..1 (manual passing: 0); absent = parity
  const assistOf = (p) => { const k = assists.get(p); return Math.max(0, Math.min(1, k ?? play.P('pass.assist', p))); };

  // the pass direction (directive 09 §14.3): an explicit aim (press args), play.input's mouse / set / face-lock aim,
  // else (a human) his held move direction, else his facing. An AI keeps its context aim (it names its receivers).
  function passAim(p, { aim = null } = {}) {
    if (typeof aim === 'number') return { ang: aim, x: null, y: null, src: 'arg' };
    if (aim && aim.x != null) return { ang: Math.atan2(aim.y - p.pos.y, aim.x - p.pos.x), x: aim.x, y: aim.y, src: 'arg' };
    const a = play.input.aim(p);
    if (a && a.src !== 'context') return a;
    if (isHuman(p)) {
      const d = world.frameInputs?.get?.(p)?.dir;
      if (d && Math.hypot(d.x || 0, d.y || 0) > 0.2) return { ang: Math.atan2(d.y, d.x), x: null, y: null, src: 'move' };
      return { ang: p.facing ?? 0, x: null, y: null, src: 'facing' };
    }
    return a || { ang: p.facing ?? 0, x: null, y: null, src: 'facing' };
  }

  // the highlighted teammate: inside the cone around the aim and the range; ties by pass.tie
  function target(p, { aim = null } = {}) {
    if (!p) return null;
    const A = typeof aim === 'number' ? aim : passAim(p, { aim }).ang;
    if (humanTeamPass(p)) return humanTarget(p, A);
    const range = play.P('pass.range', p), cone = play.P('pass.cone', p), tie = play.P('pass.tie');
    let best = null, bk = Infinity, bd = Infinity;
    for (const q of matesOf(p)) {
      if (!inGame(q) || q.down) continue;
      const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
      if (d > range || d < 0.5) continue;
      const a = Math.abs(angDiff(Math.atan2(dy, dx), A));
      if (a > cone + 1e-9) continue;
      const key = tie === 'nearest' ? d : d * Math.sin(a);
      if (key < bk - 1e-6 || (Math.abs(key - bk) <= 1e-6 && d < bd)) { best = q; bk = key; bd = d; }
    }
    return best;
  }
  // (the user's request, 2026-12-07: "pass to the player the person is trying to aim at with movement keys, and NOT
  // to the other team") a human's pass in a team game always goes to a team-mate: the one nearest the direction he
  // holds (his facing with no key), wherever he is on the court; a free pass only when he has no team-mate at all.
  // Thrown at him (it follows him) and ordinary hands can't take it - steal abilities still can. Pickup lobbies keep
  // the cone (everybody is a receiver there).
  const humanTeamPass = (p) => isHuman(p) && !pickup() && !(assists.has(p) && assists.get(p) <= 0);   // (manual passing chosen: his own aim)
  function humanTarget(p, A) {
    let best = null, bk = Infinity;
    for (const q of matesOf(p)) {
      if (!inGame(q) || q.down || q === p) continue;
      const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
      if (d < 0.5) continue;
      const key = Math.abs(angDiff(Math.atan2(dy, dx), A)) + d / 600;     // the angle decides; distance only breaks near-ties
      if (key < bk) { best = q; bk = key; }
    }
    return best;
  }
  // the PASS action's pick: an AI's named receiver (the legacy bridge's passTo.who, a brain's args.to) if he is a
  // teammate in range, else (assisted passing on) the aim's highlight, else null (a free pass)
  function pick(p, args = {}) {
    const who = args.to || args.who || null;
    if (who) {
      if (!inGame(who) || who === p || (!args.dead && !isMate(p, who)) || who.down) return null;
      if (humanTeamPass(p)) return who;
      return Math.hypot(who.pos.x - p.pos.x, who.pos.y - p.pos.y) <= play.P('pass.range', p) ? who : null;
    }
    if (!humanTeamPass(p) && (args.manual || assistOf(p) <= 0)) return null;
    return target(p, { aim: aimArg(args) });
  }

  // where an assisted pass is thrown: the receiver's chest where he will be when the ball gets there (his velocity x
  // the flight time x pass.lead.k, the offset capped at pass.lead.max; three fixed-point steps), seen from ball b.
  // rem given: the flight time left (the in-flight correction)
  function leadPoint(b, q, speed, z, rem = null) {
    const k = play.P('pass.lead') ? play.P('pass.lead.k') : 0, max = play.P('pass.lead.max');
    const base = chest(q, { z });
    if (!(k > 0)) return base;
    const vx = q.vel?.x || 0, vy = q.vel?.y || 0;
    let T = base;
    for (let i = 0; i < (rem == null ? 3 : 1); i++) {
      const tau = rem ?? Math.hypot(T.x - b.x, T.y - b.y, T.z - b.z) / Math.max(1, speed);
      let ox = vx * tau * k, oy = vy * tau * k;
      const L = Math.hypot(ox, oy);
      if (L > max) { ox *= max / L; oy *= max / L; }
      T = { x: base.x + ox, y: base.y + oy, z: base.z };
    }
    return T;
  }
  // a free pass's planned point: along the aim, to the aimed point (clamped to pass.free.min .. pass.range) or
  // pass.free.dist ft out
  function freePoint(p, A, z) {
    const range = play.P('pass.range', p);
    let d = play.P('pass.free.dist', p);
    if (A.x != null) { const m = Math.hypot(A.x - p.pos.x, A.y - p.pos.y); d = Math.max(play.P('pass.free.min'), Math.min(range, m)); }
    return { x: p.pos.x + Math.cos(A.ang) * d, y: p.pos.y + Math.sin(A.ang) * d, z };
  }

  function throwBall(p, opts = {}) {
    if (!p?.ball) return { ok: false, reason: REASON.NO_BALL };
    if (!opts.anyPhase && !E.isLive()) return { ok: false, reason: REASON.DEAD };
    const ordinary = !!opts.ordinary;
    let to = opts.to || null;
    if (to && (!inGame(to) || to === p || (!opts.any && !isMate(p, to)) || (ordinary && to.down))) {
      // the press's highlighted teammate went away during the windup: the ball still goes, along the aim. A named
      // receiver (the AI's) is refused instead - the ball stays.
      if (!ordinary || opts.named || opts.anyPhase) return { ok: false, reason: REASON.NO_TARGET };
      to = null;
    }
    // a human's team pass and every inbound pass: to a team-mate, followed, safe from ordinary hands (see humanTarget)
    const inbounding = !!play.inbound?.is?.(p);
    const sure = ordinary && !pickup() && (humanTeamPass(p) || inbounding);
    if (sure && (!to || !isMate(p, to))) to = target(p, { aim: opts.aim });
    if (sure && inbounding && !to) to = E.teammatesOf(p).filter((q) => inGame(q) && !q.down).sort((a, c) => Math.hypot(a.pos.x - p.pos.x, a.pos.y - p.pos.y) - Math.hypot(c.pos.x - p.pos.x, c.pos.y - p.pos.y))[0] || null;
    const assist = sure ? 1 : ordinary ? (opts.manual ? 0 : assistOf(p)) : 1;
    if (to && ordinary && !opts.named && assist <= 0) to = null;                     // manual passing
    if (!to && !opts.free && !ordinary && play.P('pass.noTarget') === 'refuse') return { ok: false, reason: REASON.NO_HIGHLIGHT };
    const speed = opts.speed ?? play.P('pass.speed', p), z = opts.z ?? play.P('pass.z');
    const cat = PASS_PROTECT[opts.category] ? opts.category : PASS_CAT.ORDINARY;
    const cine = cat === PASS_CAT.CINEMATIC || cat === PASS_CAT.UNINTERRUPTIBLE;
    // 'home': the flight follows its receiver (ability passes as built, the cinematic categories, an explicit track)
    const home = !!to && (cine || (sure && opts.track !== false) || opts.track === true || (opts.track == null && (ordinary ? play.P('pass.track') : play.P('pass.track.ability'))));
    const b = p.ball;
    let T, mode;
    if (to && home) { mode = 'home'; T = chest(to, { z }); }
    else if (to) {
      mode = 'assist';
      T = leadPoint(b, to, speed, z);
      if (assist < 1) {                                       // a weaker assist: part way from the aim line to him
        const A = passAim(p, { aim: opts.aim }), d = Math.hypot(T.x - p.pos.x, T.y - p.pos.y);
        const Fp = { x: p.pos.x + Math.cos(A.ang) * d, y: p.pos.y + Math.sin(A.ang) * d };
        T = { x: Fp.x + (T.x - Fp.x) * assist, y: Fp.y + (T.y - Fp.y) * assist, z: T.z };
      }
    } else { mode = 'free'; T = freePoint(p, passAim(p, { aim: opts.aim }), z); }
    const protect = new Set([...(opts.protect || []), ...PASS_PROTECT[cat]]);
    if (sure && to) protect.add(PROT.INTERCEPT);
    if (play.protect.has(p, PROT.INTERCEPT)) protect.add(PROT.INTERCEPT);
    if (play.protect.has(p, PROT.INTERCEPT_ABILITY)) protect.add(PROT.INTERCEPT_ABILITY);
    const pumpRule = play.P('pass.pump');
    if (opts.pump && pumpRule && !pumpRule.blockable) protect.add(PROT.INTERCEPT);
    const vel = velTo(b, T, speed);
    const maxT = opts.maxT ?? (cat === PASS_CAT.UNINTERRUPTIBLE ? play.P('pass.maxT') * 3 : undefined);
    const r = play.ball.release(p, 'pass', { to, point: T, vel, speed, z, protect: [...protect], pump: !!opts.pump, blockable: !(opts.pump && pumpRule && !pumpRule.blockable), track: mode === 'home', style: opts.style || 'normal', maxT, reservation: opts.reservation || null });
    if (r.ok) {
      const F = play.ball.flight?.();
      if (F && F.ball === r.ball) Object.assign(F, { category: cat, reservation: opts.reservation || null, mode, T: { ...T }, T0: { ...T }, rem: vel.tau, assist, ordinary, vSet: { vx: vel.vx, vy: vel.vy, vz: vel.vz }, steps: 0 });
    }
    return r;
  }
  const catOf = (F) => F?.category || PASS_CAT.ORDINARY;
  const cineFlight = (F) => catOf(F) === PASS_CAT.CINEMATIC || catOf(F) === PASS_CAT.UNINTERRUPTIBLE;

  // ---------------------------------------------------------------- flight
  function endFlight(F, why) {
    play.ball.loose(F.ball, { by: null, why });
  }
  // the velocity that takes ball b to T in exactly `rem` s (its planned arc: gravity made up, drag cancelled)
  function velIn(b, T, rem) {
    return { vx: (T.x - b.x) / rem, vy: (T.y - b.y) / rem, vz: (T.z - b.z) / rem + 0.5 * PHYS.g * rem };
  }
  function steer(h) {
    lastH = h;
    const F = play.ball.flight?.();
    if (!F) return;
    const b = F.ball, t = now() - F.t0;
    if (!world.balls.includes(b) || b.heldBy) return;
    const unint = catOf(F) === PASS_CAT.UNINTERRUPTIBLE;
    if (t > F.maxT + 1e-9) return endFlight(F, 'missed');
    // (a cinematic / uninterruptible pass keeps flying to a stunned receiver)
    if (F.to && (!inGame(F.to) || F.to.down || F.to.ball || (!cineFlight(F) && play.layer?.status?.noControl?.(F.to)))) return endFlight(F, 'noReceiver');
    if (!unint && t > 0.05 && b.z <= 0.5 && b.vz <= 0) return endFlight(F, 'ground');
    if (F.mode === 'home' || (!F.mode && F.to && F.track)) { const v = velTo(b, chest(F.to, F), F.speed); b.vx = v.vx; b.vy = v.vy; b.vz = v.vz; return; }
    if (!F.mode) return;                                       // (a flight thrown some other way: its own physics)
    // after the first substep the ball has moved once since its velocity was set. Anything but gravity changing it
    // (drag is far below pass.contact.dv) is a contact - the backboard, the rim: its own physics from there, loose.
    if (F.steps++ > 0) {
      const hPrev = F.hLast ?? h;
      F.rem -= hPrev;
      const vs = F.vSet, dv = Math.hypot(b.vx - vs.vx, b.vy - vs.vy, b.vz - (vs.vz - PHYS.g * hPrev));
      if (dv > play.P('pass.contact.dv')) return endFlight(F, 'contact');
    }
    if (F.rem <= 1e-9) {
      // where it was thrown: a free pass is a loose ball from here; an assisted one gets pass.catch.grace more
      if (F.mode === 'free' || F.rem < -play.P('pass.catch.grace') - 1e-9) return endFlight(F, F.mode === 'free' ? 'free' : 'missed');
      F.vSet = { vx: b.vx, vy: b.vy, vz: b.vz }; F.hLast = h;
      return;
    }
    if (F.mode === 'assist' && F.to && F.rem > h) {
      // a bounded correction toward where the receiver will be now: never more than pass.correct.max (x the assist)
      // from where it was thrown, moving at most pass.correct.rate ft/s. It does not chase him.
      const want = leadPoint(b, F.to, F.speed, F.T0.z, F.rem), cap = play.P('pass.correct.max') * (F.assist ?? 1);
      let ox = want.x - F.T0.x, oy = want.y - F.T0.y;
      const L = Math.hypot(ox, oy);
      if (L > cap) { ox *= cap / L; oy *= cap / L; }
      const gx = F.T0.x + ox - F.T.x, gy = F.T0.y + oy - F.T.y, gl = Math.hypot(gx, gy), step = play.P('pass.correct.rate') * h;
      if (gl > 1e-9) { const k = Math.min(1, step / gl); F.T = { x: F.T.x + gx * k, y: F.T.y + gy * k, z: F.T.z }; }
    }
    const v = velIn(b, F.T, F.rem);
    b.vx = v.vx; b.vy = v.vy; b.vz = v.vz;
    F.vSet = { vx: b.vx, vy: b.vy, vz: b.vz }; F.hLast = h;
  }

  // ---------------------------------------------------------------- catches and interceptions
  const catchVol = (q) => {
    const v = reachVolume(play, q);
    return { x: q.pos.x, y: q.pos.y, r: play.P('pass.catch.r', q), z0: 0, z1: Math.max((q.z || 0) + play.P('ball.collect.z1', q), v?.z1 ?? 0) };
  };
  const along = (b, h, hit) => hit.t * Math.hypot(b.vx, b.vy, b.vz) * h;
  function canCatch(q, F = null) { return inGame(q) && !q.ball && !q.down && !q.noCatch && ((F && catOf(F) === PASS_CAT.UNINTERRUPTIBLE && F.to === q) || !play.layer?.status?.noControl?.(q)); }
  const counters = { ...PASS_COUNTERS };
  // may special counter `id` take flight F? (its table by category; no table: the ability rule, PROT.INTERCEPT_ABILITY)
  function counterAllowed(id, F) {
    const T = counters[id];
    if (!F) return false;
    if (!T) return !F.protect.has(PROT.INTERCEPT_ABILITY) && !F.protect.has(PROT.BALL) && !F.protect.has(PROT.CINE);
    return !!T[catOf(F)];
  }

  function interceptRule(defender, flight = null, { ability = false, vol = null, h = lastH, counter = null } = {}) {
    const F = flight || play.ball.flight?.();
    if (!F || F.done || !defender || defender === F.by || !canCatch(defender) || E.sameTeam(defender, F.by)) return null;
    if (pickup() && defender === F.to) return null;                // (his own pass: he catches it, flightClaims)
    if (counter) { if (!counterAllowed(counter, F)) return null; }
    else if (F.protect.has(ability ? PROT.INTERCEPT_ABILITY : PROT.INTERCEPT) || F.protect.has(PROT.BALL) || F.protect.has(PROT.CINE)) return null;
    const mech = play.P('pass.intercept');
    const V = vol || (ability || mech === 'jump' ? reachVolume(play, defender) : catchVol(defender));
    if (!V) return null;
    const b = F.ball, hit = E.sweep(b, h, V);
    if (!hit) return null;
    return { by: defender, target: F.to || F.by, d: along(b, h, hit), kind: ability ? 'interceptAbility' : 'intercept', apply: () => intercept(defender, F, ability) };
  }
  function intercept(q, F, ability) {
    if (F.done || !canCatch(q)) return false;
    const outcome = play.P('pass.intercept.outcome');
    let r;
    if (outcome === 'deflect') {
      const b = F.ball;
      r = play.ball.loose(b, { by: q, why: 'deflect', vel: { vx: -b.vx * 0.3, vy: -b.vy * 0.3, vz: 6 } });
    } else r = play.ball.transfer(F.ball, q, 'intercept', { flight: F });
    if (!r.ok) return false;
    play.emit(EV.PASS_INTERCEPT, { who: q, from: F.by, to: F.to, ability: !!ability, outcome });
    return { outcome };
  }
  function flightClaims(pl, h) {
    lastH = h;
    const F = play.ball.flight?.();
    if (!F || !E.isLive()) return null;
    const b = F.ball, out = [];
    const pu = pickup();
    for (const q of world.athletes) {
      if (q === F.by || !canCatch(q, F)) continue;
      // (pickup: the receiver, or anybody on a free pass, catches it in his catch volume; the rest may intercept)
      if (pu ? (F.to ? q === F.to : true) : E.sameTeam(q, F.by)) {
        if (F.to && q !== F.to) continue;                   // a teammate the pass isn't for lets it go by
        const hit = E.sweep(b, h, catchVol(q));
        if (!hit) continue;
        out.push({ by: q, target: F.by, d: along(b, h, hit), kind: 'catch', apply: () => {
          if (F.done || !canCatch(q, F)) return false;
          const r = play.ball.transfer(b, q, 'catch', { flight: F, reservation: F.reservation || null });
          if (!r.ok) return false;
          play.emit(EV.PASS_CATCH, { who: q, from: F.by, flightT: now() - F.t0 });
          return { how: 'catch' };
        } });
      } else {
        const c = interceptRule(q, F, { h });
        if (c) out.push(c);
      }
    }
    return out.length ? out : null;
  }
  const off = play.resolve.register('intercept', 'pass.flight', flightClaims);

  // ---------------------------------------------------------------- request ball, highlight
  function request(p) {
    const rec = play.rec(p), until = now() + play.P('pass.request.dur', p);
    rec.request = { t0: now(), until };
    play.emit(EV.PASS_REQUEST, { who: p, until, state: 'on' });
    return { ok: true };
  }
  const requested = (p) => !!p?.play?.request && now() < p.play.request.until - 1e-9;
  function clearRequest(p, why = 'cleared') {
    if (!p?.play?.request) return;
    p.play.request = null;
    play.emit(EV.PASS_REQUEST, { who: p, state: 'off', why });
  }
  function tick() {
    for (const p of world.athletes) {
      const rec = p.play;
      if (rec?.request && now() >= rec.request.until - 1e-9) clearRequest(p, 'expired');
      const t = p.ball && inGame(p) ? target(p) : null;
      if (!rec && !t) continue;
      const R = play.rec(p);
      if ((R.passTarget ?? null) !== t) { R.passTarget = t; play.emit(EV.HIGHLIGHT, { who: p, target: t }); }
    }
  }

  // ---------------------------------------------------------------- the touch pass (directive 08 §8.4)
  const touches = [];
  function addTouchPass(p, { target: tgt = null, category = PASS_CAT.ENHANCED, fallback = 'keep', until = Infinity, source = null, onTouch = null, speed = null } = {}) {
    const T = { p, tgt, category, fallback, until, source, onTouch, speed, id: Symbol('touch') };
    touches.push(T);
    return () => { const i = touches.indexOf(T); if (i >= 0) touches.splice(i, 1); };
  }
  // after a change of hands to `to` (play/index.js): a touch pass on him fires now. Atomic: the catch and the pass
  // happen in the same substep (the pass is a release, not a second transfer, so the one-change-per-frame rule holds)
  let inTouch = false;
  function afterTransfer(to, how) {
    if (inTouch || !touches.length || !to?.ball) return null;
    const t = now();
    for (let i = touches.length - 1; i >= 0; i--) if (t >= touches[i].until - 1e-9 || !world.athletes.includes(touches[i].p)) touches.splice(i, 1);
    const T = touches.find((x) => x.p === to);
    if (!T) return null;
    touches.splice(touches.indexOf(T), 1);
    inTouch = true;
    try {
      // the lookup: the given target (a function or an athlete); a lookup that fails - it throws, or names someone who
      // can't take the ball - falls back to his aim's highlight (directive 09 §15.6: the ball is never lost to a failed
      // target detector). A target function returning null means "no throw": the fallback decides.
      const valid = (q) => !!q && q !== to && inGame(q) && isMate(to, q) && !q.down;
      let mate = null, failed = false;
      try { mate = typeof T.tgt === 'function' ? T.tgt(to) : T.tgt; } catch (e) { play.report(e, 'touch target'); failed = true; }
      if (mate && !valid(mate)) { mate = null; failed = true; }
      if (!mate && (T.tgt == null || failed)) mate = target(to);       // (his aim's highlight)
      if (!mate && T.fallback === 'nearest') {
        let bd = Infinity;
        for (const q of matesOf(to)) { if (!valid(q)) continue; const d = Math.hypot(q.pos.x - to.pos.x, q.pos.y - to.pos.y); if (d < bd && d <= play.P('pass.range', to)) { bd = d; mate = q; } }
      }
      play.actions.end(to, 'touchPass', ACT.CATCH);
      let r = null, used = null;
      if (mate) r = throwBall(to, { to: mate, category: T.category, style: 'touch', ...(T.speed ? { speed: T.speed } : {}) });
      if (!r?.ok && to.ball) {
        // no teammate (or the throw to him was refused): the declared fallback. 'aim' always redirects along his aim;
        // 'direction' does for a human (his aim is his intent) and keeps it for an AI; 'keep' / 'nearest' keep it.
        const free = T.fallback === 'aim' || (T.fallback === 'direction' && isHuman(to));
        used = free ? T.fallback : 'keep';
        if (free) { const f = throwBall(to, { free: true, category: T.category, style: 'touch', ...(T.speed ? { speed: T.speed } : {}) }); if (f.ok) r = f; else used = 'keep'; }
      }
      const thrown = !!r?.ok, toMate = thrown && !used ? mate : null;
      const info = { who: to, to: toMate, how, ok: thrown, fallback: used ? (used === 'keep' ? (T.fallback === 'nearest' ? 'nearest' : 'keep') : used) : null, declared: T.fallback, kept: !thrown, reason: thrown && !used ? null : r && !r.ok ? r.reason : mate ? null : REASON.NO_HIGHLIGHT, category: T.category, source: T.source, lookupFailed: failed };
      play.emit(EV.TOUCH_PASS, info);
      try { T.onTouch?.(info); } catch (e) { play.report(e, 'touch onTouch'); }
      return info;
    } finally { inTouch = false; }
  }

  return {
    target, pick, aim: passAim, throw: throwBall, interceptRule, steer, tick, request, requested, clearRequest, pickup,
    setAssist(p, k) { if (k == null) assists.delete(p); else assists.set(p, Math.max(0, Math.min(1, +k || 0))); return assistOf(p); },
    assistOf,
    counterAllowed, registerCounter(id, table) { counters[id] = { ...table }; return () => { delete counters[id]; }; },
    addTouchPass, afterTransfer, touchPasses: () => touches.map((T) => ({ who: T.p, until: T.until, source: T.source, category: T.category })),
    requests: () => world.athletes.filter(requested).map((p) => ({ who: p, until: p.play.request.until })),
    highlighted: (p) => p?.play?.passTarget ?? null,
    reset() { touches.length = 0; },
    dispose() { off(); touches.length = 0; assists.clear(); },
  };
}
