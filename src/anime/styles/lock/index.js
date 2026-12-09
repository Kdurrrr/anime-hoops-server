// LOCK - The Absolute Defender (docs/anime/lock.md). Registers the Style, its abilities and its Zone on import
// (gameplay only: no DOM, runs headless); install(anime) loads the presentation (fx.js: aura, dome, VFX, sound, cine).
//
//   C  INTERCEPT      read the lanes for up to 1 s; the first pass of theirs you can reach, you take (65 s)
//      OUTLET         follow-up for 2.5 s after an interception: a hard outlet pass to a teammate
//   V  HANDS UP       a forcefield dome around you for 3.3 s: their shots and passes bounce off it, their shooters in
//                     the air lose the ball in it, their hands don't reach into it; you move at 0.55 (60 s)
//   G  ONLY DEFENDER  awakening (no ball needed): CLAMPS unlocks, cooldowns reset, a little more defense
//   B  CLAMPS         one use: close on the carrier and strip him - own half: knock it loose and run it down;
//                     attacking half: take it and toss it off the glass to a teammate near the rim (else keep it)
//   T  UNBREAKABLE    zone: immune to the failed-steal ankle break (that category only); your hands block dunks an
//                     unblockable-dunk zone protects (not ability dunks)
//
// With the play layer on (directive 07 §21.4; layer.play, play.js playOf) the same abilities use its shared defensive
// interfaces; with it off nothing below changes:
//   - INTERCEPT, HANDS UP (its raise), CLAMPS and OUTLET take the action slot ('ability:<id>', play.js slotted)
//   - INTERCEPT takes the pass through play.pass.interceptRule as an ABILITY interception: it pierces
//     intercept.ordinary (a Lucky Pass, a pump pass) and is refused by intercept.ability; it never reads such a pass
//   - OUTLET is play.pass.throw
//   - HANDS UP: field.js bounces real ball paths off the dome as before (a shot or pass protected against ability
//     blocks passes through) and hands the ball to the authority as a loose ball; a shooter in the air is blocked by
//     a play.block.addVolume ability volume (respects PROT.BLOCK_ABILITY); its slows carry pp.move.*
//   - CLAMPS strips through the protection rules (play.protect.stealOutcome as an ability steal; dribble frames break
//     Lock's ankles unless UNBREAKABLE) and play.ball.transfer / loose / release; the toss is reserved for the mate
//   - UNBREAKABLE: the immunity is the play layer's (protect.immune: failedStealAnkle only - an ability stun or an
//     ability ankle break still lands); its dunk block is an ability block volume on his jump (play.block.addVolume,
//     kinds dunk) instead of the hand workaround
import { registerStyle, registerAbility, registerZone } from '../../core/index.js';
import C from './config.js';
import { createField, fieldSize, inField } from './field.js';
import { bestPass, laneReason, captured, eligiblePass, pickOutlet, clampsVariant, bankMate, bankTarget, solveBankToss, opposingPasses, interceptPlan, reachTop } from './plans.js';
import { ACT, PROT, STEAL_OUT, CAUSE, EV } from '../../play/contracts.js';
import { playOf, slotted } from './play.js';
import { AI } from './ai.js';
import { getZone } from '../../core/style.js';
import { BALL_R } from '../../../hoop.js';

export const LOCK = 'lock';
export const PAL = { deep: '#5b28d7', electric: '#a44dff', lavender: '#e2caff', ink: '#170c2c', magenta: '#54225f', core: '#f6ecff', rim: '#e070ff', dome: '#c080ff', flame: '#e040fb', shield: '#2a5aff', pink: '#ff60d0', flood: '#9a50ff' };
const I = C.intercept, HU = C.handsUp, K = C.clamps;
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// end the phase the run is in now (a read that found its pass): the run moves on this same substep
function endPhaseNow(ctx) { ctx.next(); }
const SUB = 1 / 120;      // the sim substep (sim.js SUBSTEP): the swept test of an ability's own resolve
const BALL_ACTS = [ACT.DRIBBLE, ACT.SHOOT, ACT.PUMP_FAKE, ACT.LAYUP, ACT.DUNK, ACT.PASS, ACT.CATCH];
// the play layer: a pass in the air protected against ability interceptions can't be read at all
function flightOf(play, b) { const F = play?.ball.flight?.(); return F && F.ball === b ? F : null; }
const shielded = (play, b) => !!flightOf(play, b)?.protect?.has(PROT.INTERCEPT_ABILITY);
function bestPassPlay(lock, E, horizon, play) {
  let best = null;
  for (const b of opposingPasses(lock, E)) {
    if (shielded(play, b)) continue;
    const plan = interceptPlan(lock, b, E, horizon);
    if (plan && (!best || plan.t < best.plan.t)) best = { ball: b, plan };
  }
  return best;
}
// a speed status's twin caps on the play layer's own speeds (parity move.run / move.ballRun); only ppMods reads them
const ppSpeed = (mul) => ({ 'pp.move.run': { mul }, 'pp.move.ballRun': { mul } });

// ---------------------------------------------------------------- icons (9x9, '.' transparent)
const IP = { a: PAL.core, b: PAL.lavender, c: PAL.electric, d: PAL.deep, e: PAL.ink };
const ICONS = {
  intercept: { px: ['...ccc...', '..c...c..', '.c..a..c.', 'c..aa...c', 'aaaaaa..c', 'c..aa...c', '.c..a..c.', '..c...c..', '...ccc...'], pal: IP },
  handsUp: { px: ['b.......b', 'b..ccc..b', 'b.c.d.c.b', 'bc.ddd.cb', 'bcd.a.dcb', 'cd.aaa.dc', 'c..aaa..c', 'c..a.a..c', 'ddddddddd'], pal: IP },
  clamps: { px: ['..ccccc..', '.c.....c.', '.c.....c.', 'ddddddddd', 'dbbbbbbbd', 'dbbbabbbd', 'dbbbabbbd', 'dbbbbbbbd', 'ddddddddd'], pal: IP },
  outlet: { px: ['...ccc...', '..c...c..', '.c..a..c.', 'c...aa..c', 'c.aaaaaaa', 'c...aa..c', '.c..a..c.', '..c...c..', '...ccc...'], pal: IP },
};

// ---------------------------------------------------------------- C: INTERCEPT
registerAbility(slotted({
  id: 'lock.intercept', name: 'INTERCEPT', kind: 'base', cooldown: I.cooldown, icon: ICONS.intercept,
  whiff: { cooldown: I.whiffCooldown },
  requires: { ball: 'none' },
  // directive 09 §16.2: a defensive window - the read starts before any pass and takes whatever pass crosses it.
  // Refused only when there is nothing to defend (your own team's ball: 'no pass'); a carrier with no teammate in
  // sight ('no lanes', the 1v1) is no longer a refusal - a wall pass or a free-direction pass can still cross the
  // lane, and a read that takes nothing costs the short whiff cooldown (I.whiffCooldown), not the 65 s
  check: (ctx) => { const r = laneReason(ctx.p, ctx.engine); return r === 'no lanes' ? null : r; },
  phases: [['read', I.read], ['snap', I.snap], ['secure', I.secure]],
  commitAt: 'read', resolveAt: { phase: 'snap', at: 0 },
  cancelOn: ['stun'],
  ai: { cat: 'steal', risk: 0.2 },
  step(ctx, h) {
    if (ctx.phase !== 'read') return;
    const D = ctx.data, E = ctx.engine, lock = ctx.p;
    const play = playOf(ctx);
    if (D.ball && (!eligiblePass(lock, D.ball, E) || shielded(play, D.ball))) { D.drive?.stop('lost'); D.drive = null; D.ball = null; D.plan = null; }   // (caught by someone, gone)
    if (!D.ball) {
      const horizon = Math.max(0.1, ctx.phaseDur - ctx.phaseT + I.snap);
      const best = play ? bestPassPlay(lock, E, horizon, play) : bestPass(lock, E, horizon);
      if (best) {
        D.ball = best.ball; D.plan = best.plan; D.from = best.ball.by;
        const r = best.plan.d > I.capture * 0.6 ? E.drive(lock, { to: { x: best.plan.x, y: best.plan.y }, speed: I.lunge }) : null;
        D.drive = r?.ok ? r.handle : null;
        ctx.emit('lock:interceptLane', { ball: best.ball, plan: best.plan, from: D.from });
      }
    }
    if (D.ball && captured(lock, D.ball, h)) { D.captured = true; endPhaseNow(ctx); }
  },
  resolve(ctx) {
    const D = ctx.data, E = ctx.engine, lock = ctx.p;
    D.drive?.stop('snap'); D.drive = null;
    if (!D.captured || !D.ball) return { ok: false, reason: D.ball ? 'missed' : 'no pass' };
    const at = { x: D.ball.x, y: D.ball.y, z: D.ball.z }, vin = { x: D.ball.vx, y: D.ball.vy, z: D.ball.vz };
    const play = playOf(ctx);
    let r;
    if (play) {
      // an ability interception: the hands' cylinder swept against the ball's path this substep. It pierces
      // intercept.ordinary (the enhanced passes ordinary defenders can't take) and is refused by intercept.ability
      const F = flightOf(play, D.ball);
      if (!F) return { ok: false, reason: 'missed' };
      const claim = play.pass.interceptRule(lock, F, { ability: true, vol: { x: lock.pos.x, y: lock.pos.y, r: I.capture, z0: -0.5, z1: reachTop(lock) }, h: SUB });
      if (!claim) return { ok: false, reason: F.protect.has(PROT.INTERCEPT_ABILITY) ? 'protected' : 'missed' };
      const res = claim.apply();
      if (!res || !lock.ball) return { ok: false, reason: res ? 'deflected' : 'missed' };
      r = { ok: true, ball: lock.ball, pierced: F.protect.has(PROT.INTERCEPT) };
    } else r = E.grab(lock, D.ball, { how: 'intercept' });
    if (!r.ok) return { ok: false, reason: r.reason };
    ctx.emit('ball:intercept', { ball: r.ball, by: lock, at, vin, from: D.from || null });
    return { ok: true, result: { from: D.from || null, at, ...(r.pierced ? { pierced: true } : {}) } };
  },
  end(ctx) { ctx.data.drive?.stop('end'); },
  followups: { ok: 'lock.outlet' }, followupWindow: I.outletWindow,
}));

registerAbility(slotted({
  id: 'lock.outlet', name: 'OUTLET', kind: 'followup', cooldown: 0, icon: ICONS.outlet,
  requires: { ball: 'own' },
  check: (ctx) => (pickOutlet(ctx.p, ctx.engine, ctx.intent) ? null : 'no teammate'),
  phases: [['throw', 0.1]], commitAt: 'throw', resolveAt: { phase: 'throw', at: 1 },
  cancelOn: ['stun', 'ballLost'],
  ai: { cat: 'pass', risk: 0.1 },
  resolve(ctx) {
    const q = pickOutlet(ctx.p, ctx.engine, ctx.intent);
    if (!q) return { ok: false, reason: 'no teammate' };
    const play = playOf(ctx);
    const r = play ? play.pass.throw(ctx.p, { to: q, speed: I.outletSpeed, style: 'outlet' }) : ctx.engine.pass(ctx.p, q, 'hard');
    if (r.ok) ctx.emit('lock:outlet', { to: q });
    return r.ok ? { ok: true, result: { to: q } } : { ok: false, reason: r.reason };
  },
}));

// ---------------------------------------------------------------- V: HANDS UP
registerAbility(slotted({
  id: 'lock.handsUp', name: 'HANDS UP', kind: 'base', cooldown: HU.cooldown, icon: ICONS.handsUp,
  requires: { ball: 'none' },
  phases: [['raise', HU.raise], ['field', HU.dur], ['fade', HU.fade]],
  commitAt: 'raise', resolveAt: { phase: 'field', at: 0 },
  cancelOn: ['stun'],
  ai: { cat: 'field', risk: 0.3 },
  enter: {
    raise(ctx) { const s = fieldSize(ctx.p); ctx.emit('lock:fieldRaise', { R: s.R, Hz: s.Hz, raise: HU.raise, dur: HU.dur }); },
    fade(ctx) { ctx.data.field?.stop('time'); },
  },
  resolve(ctx) {
    const F = createField(ctx);
    ctx.data.field = F;
    ctx.onEnd((why) => F.stop(why === 'done' ? 'time' : why));
    // you, heavily slowed while it stands (removed by the field's stop, exactly when the volume goes); its data is
    // the volume other AIs can see (ai.md: { r, x, y, z1 })
    F.status = ctx.apply(ctx.p, { id: 'lock.handsUp', name: 'HANDS UP', cat: 'field', family: 'lock.handsUp', caps: { runSpeed: { mul: HU.move.runSpeed }, accel: { mul: HU.move.accel }, ...ppSpeed(HU.move.runSpeed) }, dur: HU.dur + 0.1, data: { r: F.R, z1: F.Hz, x: F.x, y: F.y, field: true } });
    ctx.emit('lock:fieldOn', { R: F.R, Hz: F.Hz, dur: HU.dur, field: F });
    return { ok: true, result: { R: F.R, Hz: F.Hz } };
  },
  step(ctx, h) { if (ctx.phase === 'field' && ctx.data.field?.on) ctx.data.field.step(h); },
}, { until: 'field' }));

// ---------------------------------------------------------------- B (awakened): CLAMPS
registerAbility(slotted({
  id: 'lock.clamps', name: 'CLAMPS', kind: 'awakened', cooldown: 0, uses: K.uses, icon: ICONS.clamps,
  whiff: 'refund',
  requires: { ball: 'none' },
  target: { kind: 'ballCarrier', range: K.range, slack: 3 },
  check: (ctx) => (ctx.target.who.move?.shot || playOf(ctx)?.actions.is(ctx.target.who, ACT.SHOOT) ? 'shooting' : null),
  phases: [['lock', K.lock], ['strike', K.strike], ['recover', K.recover]],
  commitAt: 'strike', resolveAt: { phase: 'strike', at: 0.5 },
  cancelOn: ['stun', 'targetLost'],
  ai: { cat: 'steal', risk: 0.15 },
  enter: {
    lock(ctx) {
      const D = ctx.data, E = ctx.engine, lock = ctx.p, v = ctx.target.who;
      D.variant = clampsVariant(lock, E); D.victim = v;
      const ax = v.pos.x + v.vel.x * K.lock, ay = v.pos.y + v.vel.y * K.lock, dx = ax - lock.pos.x, dy = ay - lock.pos.y, l = Math.hypot(dx, dy);
      if (l > K.stopShort + 0.3) {
        const r = E.drive(lock, { to: { x: ax - (dx / l) * K.stopShort, y: ay - (dy / l) * K.stopShort }, speed: Math.min(K.dash, Math.max(14, (l - K.stopShort) / K.lock)) });
        D.drive = r.ok ? r.handle : null;
      }
      ctx.emit('lock:clampsLock', { target: v, variant: D.variant });
    },
  },
  resolve(ctx) {
    const D = ctx.data, E = ctx.engine, lock = ctx.p, v = ctx.target.who;
    D.drive?.stop('strike'); D.drive = null;
    if (hyp(lock.pos, v.pos) > K.reach) return { ok: false, reason: 'too far' };
    let r;
    const play = playOf(ctx);
    if (play) {
      // the play layer: an ability steal through the protection rules - dribble frames break Lock's ankles (unless
      // UNBREAKABLE: then just refused), i-frames refuse it - and the ball moves only through the authority
      if (play.protect.has(v, PROT.BALL)) return { ok: false, reason: 'protected' };
      const o = play.protect.stealOutcome(lock, v, { ability: true });
      if (o.out === STEAL_OUT.ANKLE) {
        play.ankle.trigger(lock, v, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: { x: lock.pos.x - v.pos.x, y: lock.pos.y - v.pos.y }, source: ctx.ab.id });
        return { ok: false, reason: 'crossed up' };
      }
      if (o.out === STEAL_OUT.REFUSED) return { ok: false, reason: 'protected' };
      if (D.variant === 'defend') {
        const B = E.bounds(), dx = lock.pos.x - v.pos.x, dy = lock.pos.y - v.pos.y, l = Math.hypot(dx, dy) || 1;
        const P = { x: Math.max(B.x0 + 2.5, Math.min(B.x1 - 2.5, lock.pos.x + (dx / l) * 2.5)), y: Math.max(B.y0 + 2.5, Math.min(B.y1 - 2.5, lock.pos.y + (dy / l) * 2.5)) };
        const b0 = v.ball, ux = P.x - b0.x, uy = P.y - b0.y, ul = Math.hypot(ux, uy) || 1;
        r = play.ball.loose(v, { by: lock, why: 'deflect', vel: { vx: (ux / ul) * K.knock, vy: (uy / ul) * K.knock, vz: K.knockUp } });
        if (!r.ok) return { ok: false, reason: r.reason };
        D.ball = r.ball;
      } else {
        r = play.ball.transfer(v, lock, 'steal');
        if (!r.ok) return { ok: false, reason: r.reason };
        D.mate = bankMate(lock, E);
      }
      for (const id of BALL_ACTS) play.actions.end(v, 'stripped', id);
    } else if (D.variant === 'defend') {
      // knocked toward your side of him (kept on the floor), then you run it down
      const B = E.bounds(), dx = lock.pos.x - v.pos.x, dy = lock.pos.y - v.pos.y, l = Math.hypot(dx, dy) || 1;
      const P = { x: Math.max(B.x0 + 2.5, Math.min(B.x1 - 2.5, lock.pos.x + (dx / l) * 2.5)), y: Math.max(B.y0 + 2.5, Math.min(B.y1 - 2.5, lock.pos.y + (dy / l) * 2.5)) };
      const b0 = v.ball, ux = P.x - b0.x, uy = P.y - b0.y, ul = Math.hypot(ux, uy) || 1;
      r = E.knockLoose(v, lock, { vx: (ux / ul) * K.knock, vy: (uy / ul) * K.knock, vz: K.knockUp }, { how: 'clamps' });
      if (!r.ok) return { ok: false, reason: r.reason };
      D.ball = r.ball;
      if (r.ball) ctx.onEnd(E.addCatchRule((q, b) => (b === D.ball && q === lock ? true : undefined)));
    } else {
      r = E.steal(v, lock, { how: 'clamps' });
      if (!r.ok) return { ok: false, reason: r.reason };
      D.mate = bankMate(lock, E);
    }
    E.stun(v, K.stun, { by: lock, source: ctx.ab.id, name: 'CLAMPED', id: 'lock.clamped' });
    ctx.emit('lock:clampsStrike', { target: v, variant: D.variant, ball: r.ball, mate: D.mate || null });
    return { ok: true, result: { variant: D.variant, mate: D.mate || null } };
  },
  step(ctx, h) {
    if (ctx.phase !== 'recover' || !ctx.run.result?.ok) return;
    const D = ctx.data, E = ctx.engine, lock = ctx.p;
    if (D.variant === 'defend') {
      if (D.recovered) return;
      if (lock.ball && D.ball && !E.balls.includes(D.ball)) { D.recovered = true; D.drive?.stop('got it'); ctx.emit('lock:clampsRecover', { ball: lock.ball }); return; }
      if (!D.ball || !E.balls.includes(D.ball) || D.ball.heldBy) { D.drive?.stop('gone'); return; }
      D.aimT = (D.aimT ?? 0) - h;
      if (D.aimT <= 0) {
        D.aimT = 0.1;
        const b = D.ball, to = { x: b.x + b.vx * 0.15, y: b.y + b.vy * 0.15 };
        if (hyp(to, lock.pos) > 0.6) { const r = E.drive(lock, { to, speed: K.chase }); D.drive = r.ok ? r.handle : null; }
      }
      return;
    }
    // attacking half: the toss off the glass (or the lob, or keep it)
    if (D.tossed || !lock.ball || ctx.phaseT < K.tossDelay) return;
    D.tossed = true;
    const mate = D.mate && bankMate(lock, E) === D.mate ? D.mate : bankMate(lock, E);
    if (!mate) { D.kept = true; ctx.emit('lock:clampsToss', { how: 'keep' }); return; }
    const hoop = E.attackHoop(lock), s = { x: lock.ball.x, y: lock.ball.y, z: lock.ball.z };
    const sol = solveBankToss(s, hoop, bankTarget(mate, K.bankT + 0.5));
    const play = playOf(ctx);
    if (sol) {
      const vel = { vx: sol.v.x, vy: sol.v.y, vz: sol.v.z };
      const r = play ? play.ball.release(lock, 'toss', { vel }) : E.dropBall(lock, vel, 'toss');
      if (r.ok && r.ball) {
        const fb = r.ball;
        fb.lastTouch = lock; fb.lockToss = { to: mate, bank: sol.bank, t: ctx.layer.now() };
        // only the mate takes it (outlives the run on purpose: 3 s): the play layer's reservation, or a catch rule
        if (play) play.ball.reserve(mate, 3);
        else { const off = E.addCatchRule((q, b) => (b === fb && q === mate ? true : undefined)); E.after(3, off); }
        ctx.emit('lock:clampsToss', { how: 'bank', ball: fb, to: mate, bank: sol.bank });
        return;
      }
    }
    const p = play ? play.pass.throw(lock, { to: mate, style: 'lob', z: 7 }) : E.pass(lock, mate, 'lob', { z: 7 });
    ctx.emit('lock:clampsToss', { how: p.ok ? 'lob' : 'keep', to: mate });
    if (!p.ok) D.kept = true;
  },
  end(ctx) { ctx.data.drive?.stop('end'); },
}));

// ---------------------------------------------------------------- T: zone UNBREAKABLE
// QA F4: what puts a reaching LOCK down in play is no status (so the immunity above never sees it) but the street
// engine's balance: his own reach that came up empty (defense/moves.js swipe end) and then the crossover that turns
// his committed body (contact/commit.js), both p.addInstability, and p.fall() at stumble 1. While the Zone is on, for
// U.missWindow s after his own swipe ended untouched (and while a swipe is out), his stumble is held under
// U.holdStumble: he still wobbles and staggers, he doesn't go down. The crossover's kick lands in the athlete step
// (locomote, before the balance check), so it is caught through the body's own onCommitted hook, which commit.js
// calls right after adding it; the swipe is followed through onSwipe. Anything else that drops him is untouched
// (a shove, a landing, an ability's knockdown: a Quickstep's ANKLES is engine.knockdown, it still drops him).
const U = C.unbreakable;
const zoneOn = (p) => !!(p.anime?.zone?.active && p.anime.zone.id === 'lock.unbreakable');
// the play layer's dunk block for UNBREAKABLE: his own jump's reach volume again, as an ABILITY volume (so a dunk a
// zone protects against ordinary blocks - PROT.BLOCK - still loses the ball to it, while a dunk protected against
// ability blocks keeps it), dunks only, the universal dunk sides (front yes, side sometimes, rear never), one block per
// jump like his ordinary one
function unbreakableVolume(ctx, play) {
  const lock = ctx.p;
  let lastBlockAt = -Infinity;
  const vol = (p) => {
    const j = play.block.jumping(p);
    if (!j || j.airT == null) return null;
    if (lastBlockAt >= play.now() - j.airT - 1e-9) return null;       // (this jump has blocked already)
    return play.block.reachVolume(p);
  };
  const offVol = play.block.addVolume(lock, vol, { until: play.now() + ctx.left + 0.1, source: 'lock.unbreakable', ability: true, sides: true, kinds: ['dunk'] });
  const offEv = ctx.layer.bus.on(EV.BLOCK, (e) => { if (e.who === lock && (e.source === 'lock.unbreakable' || e.source === 'jump')) lastBlockAt = play.now(); });
  return () => { offVol(); offEv(); };
}
function reachWindow(p) {
  const g = p.__lockGuard; if (!g) return false;
  const m = g.swipe;
  if (m) {
    if (p.move === m) return true;                             // a reach is out
    g.swipe = null;
    if (!m.touched) g.missT = p.time;                          // it came up empty
  }
  return g.missT != null && p.time - g.missT <= U.missWindow;
}
function hold(p) {
  if (!zoneOn(p) || p.down || !reachWindow(p)) return;
  // (with a reach still out, room is kept for the kick its empty end adds: 0.12-0.24, defense/moves.js)
  const out = !!p.__lockGuard.swipe && p.move === p.__lockGuard.swipe, cap = out ? U.holdStumble - 0.25 : U.holdStumble;
  if (!(p.bal.stumble > cap)) return;
  p.bal.stumble = cap;
  if (!out) p.__lockGuard.held++;                              // (a save: what would have put him down)
}
function ankleGuard(p) {
  if (p.__lockGuard) return;
  const g = p.__lockGuard = { swipe: null, missT: null, held: 0, told: 0, prevSwipe: p.onSwipe, prevCommitted: p.onCommitted };
  p.onSwipe = (q, m) => { g.prevSwipe?.(q, m); if (zoneOn(q)) g.swipe = m; };
  p.onCommitted = (q, amt) => { g.prevCommitted?.(q, amt); hold(q); };
}

registerZone({
  id: 'lock.unbreakable', name: 'UNBREAKABLE', style: LOCK, dur: C.unbreakable.dur, outcomes: null,
  blurb: 'A failed steal never breaks your ankles, and your hands still block dunks a zone makes unblockable.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'ankle', kind: 'general', tag: 'defense', text: 'A failed steal never breaks your ankles' },
    { id: 'dunkBlock', kind: 'general', tag: 'blocking', text: 'Your hands still block dunks a Zone makes unblockable' },
  ],
  start(ctx) {
    ctx.apply(ctx.p, { id: 'lock.unbreakable', name: 'UNBREAKABLE', cat: 'immune', immune: { ...C.unbreakable.immune }, dur: ctx.left + 0.1, show: true });
    ankleGuard(ctx.p);
    const play = playOf(ctx);
    if (play) ctx.data.dunkVol = unbreakableVolume(ctx, play);
  },
  end(ctx) { ctx.data.dunkVol?.(); ctx.data.dunkVol = null; },
  // the dunk part (wiki RG-UNB): a dunker whose zone keeps hands off his ball (noStrip from a ZONE, not an ability)
  // still loses it to your hand. The engine's noStrip filter vetoes every opposing hand, so the touch is judged here:
  // your hand at his ball while he is in the air on a shot.
  step(ctx) {
    if (playOf(ctx)) return;          // (the play layer: hands never touch the ball; the dunk block is a block volume)
    const E = ctx.engine, lock = ctx.p, S = ctx.status, J = lock.J;
    // the failed reach (see ankleGuard): held here too (the swipe's own end kick), and told once per save
    const g = lock.__lockGuard;
    if (g) {
      hold(lock);
      if (g.held > g.told) {
        g.told = g.held;
        if (g.toldT == null || lock.time - g.toldT > 0.6) { g.toldT = lock.time; ctx.emit('lock:unbreakableHold', { by: E.holderOf(lock) }); }
      }
    }
    if (!J?.hand || lock.down || S.noControl(lock)) return;
    for (const q of E.opponentsOf(lock)) {
      const b = q.ball;
      if (!b || !q.move?.shot || q.grounded) continue;
      const zoned = (q.anime?.statuses || []).some((s) => s.flags?.noStrip && s.source && getZone(s.source));
      const ability = (q.anime?.statuses || []).some((s) => s.flags?.noStrip && s.source && !getZone(s.source));
      if (!zoned || ability) continue;
      const near = [J.hand[1], J.hand[-1]].some((hd) => hd && Math.hypot(hd.x - b.x, hd.y - b.y, hd.z - b.z) < BALL_R + C.unbreakable.dunkReach);
      if (!near) continue;
      const at = { x: b.x, y: b.y, z: b.z }, ux = b.x - lock.pos.x, uy = b.y - lock.pos.y, l = Math.hypot(ux, uy) || 1;
      const r = E.knockLoose(q, lock, { vx: (ux / l) * 8, vy: (uy / l) * 8, vz: 1.5 }, { shooting: true, how: 'block' });
      if (r.ok && r.ball) {
        r.ball.lastTouch = lock;
        ctx.world.events.push({ k: 'touch', by: lock, b: r.ball, holder: q, hand: 1, dv: 8, t: ctx.layer.now(), kind: 'block', zone: 'lock.unbreakable' });
        ctx.emit('lock:unbreakableBlock', { victim: q, at });
      }
    }
  },
});

// ---------------------------------------------------------------- the Style
// dev overlay (world pixels, camera transform): the field volume (or its size, ready), the intercept range and the
// planned catch point, the clamps reach while awakened
function devDraw(ctx, p, layer, PPF = 8) {
  const st = layer.state(p);
  if (!st || st.style.id !== LOCK) return;
  const HZ = 0.42, X = (x) => Math.round(x * PPF), Y = (y, z = 0) => Math.round((y - z * HZ) * PPF);
  const ring = (cx, cy, r, col, dash = 1, z = 0, ry = r) => {
    ctx.fillStyle = col;
    const n = Math.max(24, Math.round(r * PPF * 1.2));
    for (let i = 0; i < n; i += dash) { const a = (i / n) * Math.PI * 2; ctx.fillRect(X(cx + Math.cos(a) * r), Y(cy + Math.sin(a) * ry, z), 1, 1); }
  };
  const run = p.anime.runs.find((r) => !r.done && r.ab.id === 'lock.handsUp');
  const F = run?.data.field;
  if (F?.on) {
    ring(F.x, F.y, F.R, PAL.rim);
    ctx.fillStyle = PAL.rim;
    const n = 48;
    for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n) * Math.PI, bt = Math.hypot(F.R, F.Hz * HZ); ctx.fillRect(X(F.x + Math.cos(a) * F.R), Math.round(F.y * PPF + Math.sin(a) * bt * PPF), 1, 1); }
  } else if (st.slots.a2?.ready) { const s = fieldSize(p); ring(p.pos.x, p.pos.y, s.R, PAL.deep, 3); }
  if (st.slots.a1?.ready) ring(p.pos.x, p.pos.y, I.range, PAL.lavender, 4);
  const ir = p.anime.runs.find((r) => !r.done && r.ab.id === 'lock.intercept');
  if (ir?.data.plan) { const q = ir.data.plan; ctx.fillStyle = PAL.core; ctx.fillRect(X(q.x) - 1, Y(q.y, q.z) - 1, 3, 3); }
  if (st.awaken?.active) ring(p.pos.x, p.pos.y, K.range, PAL.pink, 3);
}

registerStyle({
  id: LOCK, name: 'LOCK', title: 'The Absolute Defender', rarity: 'legendary',
  desc: 'Defensive anchor: intercepts lanes, raises a forcefield nothing plays through, and clamps the ball loose when awakened.',
  blurb: 'Lanes close, the dome goes up, and nothing gets through.',
  palette: { main: PAL.electric, awaken: PAL.flood, zone: PAL.deep, deep: PAL.deep, light: PAL.lavender, ink: PAL.ink, magenta: PAL.magenta, core: PAL.core, field: PAL.rim },
  passive: { caps: Object.fromEntries(Object.entries(C.passive).map(([k, v]) => [k, { add: v }])) },
  slots: { a1: 'lock.intercept', a2: 'lock.handsUp' },
  awakening: {
    id: 'lock.onlyDefender', name: 'ONLY DEFENDER', requires: null, dur: C.awaken.dur, slots: { a3: 'lock.clamps' }, cine: 'lock.onlyDefender',
    start(ctx) {
      ctx.apply(ctx.p, { id: 'lock.onlyDefender', name: 'ONLY DEFENDER', cat: 'buff', family: 'lock.awake', caps: Object.fromEntries(Object.entries(C.awaken.caps).map(([k, v]) => [k, { add: v }])), dur: ctx.left + 0.1 });
    },
  },
  zones: ['lock.unbreakable'],
  moves: [['C', 'INTERCEPT'], ['V', 'HANDS UP'], ['B', 'CLAMPS'], ['T', 'UNBREAKABLE'], ['G', 'ONLY DEFENDER']],
  ai: AI,
  dev: { forces: [], draw: devDraw },
});

export { fieldSize, inField };

// the presentation (aura, the dome, VFX, sound, the awakening cinematic): page only, loaded on demand
export function install(anime) {
  if (!anime || anime.__lockInstalled) return;
  anime.__lockInstalled = true;
  import('./fx.js').then((m) => m.installLock(anime)).catch((e) => { (globalThis.window?.__reportError || console.error)(e, 'style lock install'); });
}
