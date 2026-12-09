// SNIPER (Agent 05): precise, elegant, calm and devastating from long range. Gameplay only (it runs headless in Node):
// registerStyle / registerAbility / registerZone on import; install(anime) loads the presentation on the page.
//
//   C  PERFECT ARC     a jump shot with no release error (engine.launchExact) on the highest arc the engine allows, from
//                      anywhere on the opponent's half while facing the hoop; still blockable; each make speeds the next
//                      one up (8% a make, capped at 28%); a miss or a block resets it
//   V  QUICK RELEASE   the same exact shot inside the arc only (2 points), with the engine's own shot plan cut to a
//                      60-150 ms release
//   G  TOTAL STAR ALIGNMENT (Awakening): both shots quicker and on half cooldowns; B opens
//   B  FULL COURT      one use: from your own half (team modes) or the deep band by the half-court line (1v1), a real
//                      ball on a very high arc with the 1v1's other-half-is-out rule lifted while it flies
//   V  STAR RELAY      (team modes, awakened, off the ball beyond the arc, a teammate holding it) the chemical reaction:
//                      call for it, the teammate ropes it, you leap, catch it in the air and STAR SHOT fires at once
//   T  Zones           LIMITLESS (range + aim assist through the accuracy model, not a guarantee) or QUICK DRAW
//                      (about 2x the release speed, a flatter, faster ball, slight aim assist); both selectable
// Every shot is a real ball through the engine: nothing is teleported into the net, nothing is scored at the release.
// With the play layer on (directive 07; play.js) the same abilities go through the shared interfaces instead: the
// action slot, the play launch (no 64 deg cap), declared block windows, play.pass for the relay, pp.* caps for the
// Zones. With it off, nothing below changes.
// Numbers: config.js. Doc: docs/anime/sniper.md.
import { registerAbility, getAbility } from '../../core/ability.js';
import { registerStyle, registerZone } from '../../core/style.js';
import { isThree } from '../../../shoot/context.js';
import { CAL } from '../../../shoot/calibration.js';
import { CFG, PAL } from './config.js';
import { AI, PERSONALITY, COUNTER } from './ai.js';
import { playOf, slotId, startShot, go, abort, shotOf } from './play.js';
import { ACT } from '../../play/contracts.js';
import { P } from '../../parity/index.js';

export const ID = 'sniper';
export const IDS = {
  arc: 'sniper.perfectArc', quick: 'sniper.quickRelease', full: 'sniper.fullCourt', relay: 'sniper.starRelay', star: 'sniper.starShot',
  awaken: 'sniper.awaken', aligned: 'sniper.aligned', mastery: 'sniper.mastery', limitless: 'sniper.limitless', quickDraw: 'sniper.quickDraw',
  forceMastery: 'sniper.mastery',
};

// ---------------------------------------------------------------- small helpers (pure)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (p, h) => Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
export const facingErr = (p, h) => Math.abs(wrap(Math.atan2(h.y - p.pos.y, h.x - p.pos.x) - p.facing));
// the stick (intent.dir) pointing at the hoop within the same tolerance: facing intent
const stickFaces = (intent, p, h) => { const d = intent?.dir; return !!(d && (d.x || d.y)) && Math.abs(wrap(Math.atan2(h.y - p.pos.y, h.x - p.pos.x) - Math.atan2(d.y, d.x))) <= CFG.facingTol; };
export const isAwake = (p) => !!p?.anime?.awaken?.active;
// (the play layer's AnimeMatch, directive 07: full court with walls, never a `half` or a `poss`; it has an `opponent`
// too, so it is a 1v1 only when the court is half and the teams are one each)
const animeMatch = (m) => !!m && !!m.attack && !m.poss && Array.isArray(m.teams) && 'possTeam' in m;
const oneOnOne = (E) => { const m = E.match; if (animeMatch(m)) return !!m.halfCourt && m.teams.every((t) => t.length <= 1); return !!m && 'opponent' in m && !m.team; };   // (the team facade has an `opponent` too)
const teamMode = (E, p) => !oneOnOne(E) && E.teammatesOf(p).length > 0;
// keyboard-driven athlete (main.js marks the keyboard's input with chooseShot): the relay never throws a human's ball
const humanDriven = (world, q) => !!world.frameInputs?.get?.(q)?.chooseShot;

// the Perfect Arc mastery: makes in a row (stored on the ability's per-athlete counters: a new game or a new Style clears it)
export function masteryOf(layer, p) { const ab = getAbility(IDS.arc); return ab && p?.anime ? layer.abilities.stateOf(p, ab).mastery || 0 : 0; }
export const masterySpeed = (n) => Math.min(CFG.arc.masteryCap, CFG.arc.masteryStep * n);
function setMastery(layer, p, n) {
  const st = layer.abilities.stateOf(p, getAbility(IDS.arc));
  st.mastery = Math.max(0, n | 0);
  const pct = Math.round(masterySpeed(st.mastery) * 100);
  if (st.mastery > 0) layer.status.apply(p, { id: IDS.mastery, source: IDS.arc, by: p, cat: 'buff', name: 'ARC', label: `ARC +${pct}%`, show: true, dur: Infinity, stack: 'replace', data: { n: st.mastery, pct } });
  else layer.status.remove(p, IDS.mastery, 'reset');
  layer.bus.emit('sniper:mastery', { who: p, n: st.mastery, speed: masterySpeed(st.mastery) });
}
// how much quicker this Perfect Arc's motion is (1 = the shooter's own)
export function arcK(layer, p, awake = isAwake(p)) { return (1 - masterySpeed(masteryOf(layer, p))) * (awake ? 1 - CFG.arc.awakeSpeed : 1); }   // (a borrowed arc passes ctx.originAwake: false)

// ---------------------------------------------------------------- the engine's own shot plan, set for a Sniper shot
// (jumpers only: a finish or a dunk keeps the engine's own plan; called once, as the plan appears)
function tuneArc(plan, k, arcDeg = CFG.arc.arcDeg, followT = CFG.arc.followT) {
  if (!plan || plan.family || plan.sniper) return false;
  plan.sniper = 'arc';
  plan.gatherT *= k; plan.loadT *= k; plan.extT = Math.max(0.04, plan.extT * k);
  plan.timingFrac = Math.max(CFG.arc.timingMin, plan.timingFrac * k);
  if (plan.tTake != null && plan.tPref != null) plan.tPref *= k;
  plan.launchDeg = arcDeg; plan.followT = Math.max(plan.followT || 0, followT);
  return true;
}
function tuneQuick(plan, awake) {
  if (!plan || plan.family || plan.sniper) return false;
  plan.sniper = 'quick';
  const Q = CFG.quick, k = awake ? 1 - Q.awakeSpeed : 1;
  if (plan.phase === 'hop') { plan.phase = 'gather'; plan.hop = null; }       // (no step-back: it goes now)
  plan.gatherT = Math.min(plan.gatherT, Q.gatherT * k); plan.loadT = Math.min(plan.loadT, Q.loadT * k);
  plan.timingFrac = Math.min(plan.timingFrac, Q.timingFrac * (awake ? 0.85 : 1)); plan.extT = Math.min(plan.extT, Q.extT * k);
  if (plan.tTake != null && plan.tPref != null) plan.tPref = Math.min(plan.tPref, 0.08 * k);
  return true;
}
function tuneStar(plan) {
  if (!plan || plan.family || plan.sniper) return false;
  plan.sniper = 'star';
  if (plan.tTake != null) plan.tPref = Math.min(plan.tPref ?? 1, CFG.relay.tPref);
  plan.timingFrac = Math.min(plan.timingFrac, 0.5); plan.extT = CFG.relay.extT; plan.gatherT = Math.min(plan.gatherT, 0.03); plan.loadT = Math.min(plan.loadT, 0.06);
  return true;
}
function tuneFull(plan) {
  if (!plan || plan.family || plan.sniper) return false;
  plan.sniper = 'full';
  plan.launchDeg = CFG.full.arcDeg; plan.followT = Math.max(plan.followT || 0, CFG.arc.followT);
  return true;
}
// Quick Draw on the Sniper's ordinary jumpers: earlier in the rise, a shorter push, a flatter (faster) ball
function launchDegDefault(D, form) { const L = CAL.launch; return L.base + Math.max(0, D - L.ref) * L.perFt + (form?.arc || 0) * L.arc; }
function tuneQuickDraw(p, plan) {
  if (!plan || plan.family || plan.sniper || plan.quickDraw) return false;
  const Z = CFG.quickDraw;
  plan.quickDraw = true;
  plan.timingFrac = Math.max(0.35, plan.timingFrac * Z.timingK); plan.extT = Math.max(0.04, plan.extT * Z.extK);
  if (plan.launchDeg == null && plan.hoop) plan.launchDeg = Math.max(CAL.launch.min, launchDegDefault(dist(p, plan.hoop), p.d.form) - Z.flatterDeg);
  return true;
}

// ---------------------------------------------------------------- a Sniper shot followed to its end (a hidden status)
// It sets the plan the moment the engine makes it, sees the release, and reads the world's one judgment of the ball.
let watchSeq = 0;
function watchShot(ctx, X, spec) {
  const layer = ctx.layer, p = ctx.p;
  const s = layer.status.apply(p, {
    id: `sniper.watch.${spec.kind}#${++watchSeq}`, source: ctx.ab.id, by: p, cat: 'buff', show: false, dur: CFG.arc.watch,
    data: { X, kind: spec.kind, tuned: false, fb: null, done: false },
    step(st, q, h, L) {
      const d = st.data;
      if (!d.tuned && q.move?.shot && !d.X.released) { d.tuned = true; spec.tune?.(q.move.plan); }
      if (d.X.released && !d.fb) {
        d.fb = d.X.ball || null;
        L.bus.emit('sniper:release', { who: q, kind: d.kind, ball: d.fb, plan: q.sc?.last || null });
      }
      const rec = d.fb?.shot;
      if (rec?.judged) {
        d.done = true; st.left = 0;
        spec.judged?.(q, !!rec.scored, rec, L);
        L.bus.emit('sniper:judged', { who: q, kind: d.kind, made: !!rec.scored, ball: d.fb, rec });
      } else if (d.X.done && !d.X.released) { d.done = true; st.left = 0; spec.lost?.(q, 'aborted', L); }
      else if (d.X.released && !d.fb) { d.done = true; st.left = 0; spec.lost?.(q, 'no ball', L); }
    },
    end(st, q, why, L) { if (!st.data.done) spec.lost?.(q, why, L); },
  });
  // (the engine made the plan already: the ball was in the hand)
  if (s && p.move?.shot && !X.released) { s.data.tuned = true; spec.tune?.(p.move.plan); }
  return s;
}

// ---------------------------------------------------------------- the play layer (play.js): the same ability, the slot
// taken at start (its anticipation is the run's 'aim' phase), the shot fired at resolve, the slot given back if the
// ability ends before it resolves. Nothing here runs with the play layer off.
function playBusy(ctx) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const S = shotOf(pl, ctx.p);
  if (S && !S.released) return 'shooting';
  const c = pl.actions.can(ctx.p, slotId(ctx.ab.id));
  return c.ok ? null : c.reason || 'busy';
}
function playStart(ctx, kind, opts = {}) {
  const pl = playOf(ctx.layer);
  if (!pl) return;
  const r = startShot(ctx, pl, kind, { hoop: ctx.target?.hoop, ...opts });
  if (r.ok) ctx.data.S = r.S; else ctx.data.playWhy = r.reason;
}
// null = the old path; else the resolve's result
function playResolve(ctx, kind, info = {}) {
  if (!playOf(ctx.layer)) return null;
  const S = ctx.data.S;
  if (!S) return { ok: false, reason: ctx.data.playWhy || 'busy' };
  const r = go(S);
  if (!r.ok) return { ok: false, reason: r.reason };
  ctx.emit('sniper:shot', { kind, hoop: ctx.target.hoop, play: true, ...info });
  return { ok: true, result: { play: true, ...info } };
}
function playEnd(ctx, why) { const S = ctx.data.S; if (S && !S.go) abort(S, why); }

// ---------------------------------------------------------------- shared checks
function shotCheck(ctx, { minDist, two = false, facing = true }) {
  const p = ctx.p, h = ctx.target?.hoop;
  if (!h) return 'no basket';
  if (p.sc?.pending || ctx.engine.exactPending(p)) return 'shooting';
  const busy = playBusy(ctx);
  if (busy) return busy;
  if (dist(p, h) < minDist) return 'too close';
  // "while facing the hoop" (wiki): the body, or the stick turning him to it (directive 09 §16.3 aiming tolerance - a
  // shooter running across the arc who points at the rim is squaring up; the shot itself turns him)
  if (facing && facingErr(p, h) > CFG.facingTol && !stickFaces(ctx.intent, p, h)) return 'not facing';
  if (two && isThree(p.pos.x, p.pos.y, h)) return 'two only';
  return null;
}
function fullCheck(ctx) {
  const p = ctx.p, E = ctx.engine, h = ctx.target?.hoop;
  if (!h) return 'no basket';
  if (p.sc?.pending || E.exactPending(p)) return 'shooting';
  const busy = playBusy(ctx);
  if (busy) return busy;
  if (oneOnOne(E)) return dist(p, h) >= CFG.full.min1v1 ? null : 'too close';
  return E.half(p) === 'defend' ? null : 'own half only';
}
// the Star Relay's situation: null when it can be called, else the reason
export function relayContext(layer, p) {
  const E = layer.engine;
  if (!isAwake(p)) return 'not awakened';
  if (!teamMode(E, p)) return 'team modes';
  if (!E.isLive()) return 'dead ball';
  if (p.ball) return 'have ball';
  const h = E.holderOf(p);
  if (!h || h === p || !E.sameTeam(h, p)) return 'no pass';
  if (h.move?.shot || h.sc?.pending) return 'shooting';
  const pl = playOf(layer);
  if (pl && [ACT.SHOOT, ACT.PUMP_FAKE, ACT.LAYUP, ACT.DUNK, ACT.PASS, 'ability'].some((a) => pl.actions.is(h, a))) return 'shooting';
  if (E.half(p) !== 'attack') return 'wrong half';
  const hoop = E.attackHoop(p);
  if (!hoop || !isThree(p.pos.x, p.pos.y, hoop)) return 'beyond the arc';
  if (layer.status.get(p, IDS.aligned)?.data.relayDone) return 'used';
  return null;
}
const forcedMastery = (ctx) => { const v = ctx.rngFor(IDS.forceMastery).next(); return v >= 1 ? Math.floor(v) - 1 : null; };   // (dev: forced n+1 -> mastery n)

// ---------------------------------------------------------------- icons (9x9, '.' transparent)
const IP = { g: PAL.emerald, m: PAL.mint, w: PAL.white, f: PAL.forest, y: PAL.gold, o: '#e8792a', r: PAL.red };
const ICONS = {
  arc: { pal: IP, px: ['..mmmmm..', '.m.....m.', 'm.......m', 'w.......w', '.........', '.........', 'g.......o', 'g......oo', 'gg.....oo'] },
  quick: { pal: IP, px: ['....m....', '....m....', '..wwwww..', 'mmw.g.wmm', '..wgggw..', 'mmw.g.wmm', '..wwwww..', '....m....', '....m....'] },
  full: { pal: IP, px: ['....y....', '...yyy...', 'y.......y', '.y..w..y.', '...www...', '.g.yyy.g.', 'g...g...g', 'g.......g', 'ggggggggg'] },
  relay: { pal: IP, px: ['y.......y', '.y.....y.', '..y...y..', '...ymy...', '....w....', '...g.g...', '..g...g..', '.g.....g.', 'g.......g'] },
  star: { pal: IP, px: ['....w....', '....w....', '...www...', 'wwwwywwww', '...www...', '....w....', '....w....', '.........', '.........'] },
};

// ---------------------------------------------------------------- C: PERFECT ARC
registerAbility({
  id: IDS.arc, name: 'PERFECT ARC', kind: 'base', icon: ICONS.arc,
  cooldown: (p) => (isAwake(p) ? CFG.arc.cooldownAwake : CFG.arc.cooldown),
  whiff: 'refund',                                   // (a launch the engine refused cost nothing; a block costs the cooldown)
  requires: { ball: 'own', half: 'attack' },
  target: { kind: 'opposingBasket' },
  check: (ctx) => shotCheck(ctx, { minDist: CFG.arc.minDist }),
  phases: [['aim', CFG.arc.aim], ['shoot', 0.05]],
  commitAt: 'shoot', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  ai: { cat: 'shot', dist: 24 },
  start(ctx) {
    if (!playOf(ctx.layer)) return;
    const p = ctx.p, L = ctx.layer;
    const f = forcedMastery(ctx);
    if (f != null) setMastery(L, p, f);
    const n = masteryOf(L, p), k = arcK(L, p, ctx.originAwake ?? isAwake(p));
    Object.assign(ctx.data, { n, k });
    playStart(ctx, 'arc', {
      k,
      onJudged: (q, made, rec, LL) => setMastery(LL, q, made ? masteryOf(LL, q) + 1 : 0),
      onLost: (q, why, LL) => { if (why === 'blocked' || why === 'deflected' || why === 'lost') setMastery(LL, q, 0); },
    });
  },
  end: playEnd,
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, hoop = ctx.target.hoop;
    const pr = playResolve(ctx, 'arc', { mastery: ctx.data.n, k: ctx.data.k, awake: ctx.originAwake ?? isAwake(p) });
    if (pr) return pr;
    const f = forcedMastery(ctx);
    if (f != null) setMastery(L, p, f);
    const n = masteryOf(L, p), k = arcK(L, p, ctx.originAwake ?? isAwake(p));
    const r = ctx.engine.launchExact(p, hoop, {});
    if (!r.ok) return { ok: false, reason: r.reason };
    Object.assign(ctx.data, { n, k, handle: r.handle });
    watchShot(ctx, r.handle, {
      kind: 'arc', tune: (plan) => tuneArc(plan, k),
      // a make: the next one is quicker (capped); a miss (a block, a tip, the rim): back to the start
      judged: (q, made, rec, LL) => setMastery(LL, q, made ? masteryOf(LL, q) + 1 : 0),
    });
    ctx.emit('sniper:shot', { kind: 'arc', hoop, mastery: n, k, awake: ctx.originAwake ?? isAwake(p) });
    return { ok: true, result: { mastery: n, k } };
  },
});

// ---------------------------------------------------------------- V: QUICK RELEASE
registerAbility({
  id: IDS.quick, name: 'QUICK RELEASE', kind: 'base', icon: ICONS.quick,
  cooldown: (p) => (isAwake(p) ? CFG.quick.cooldownAwake : CFG.quick.cooldown),
  whiff: 'refund',
  requires: { ball: 'own', half: 'attack' },
  target: { kind: 'opposingBasket' },
  check: (ctx) => shotCheck(ctx, { minDist: CFG.quick.minDist, two: true }),
  phases: [['snap', CFG.quick.snap]],
  commitAt: 'snap', resolveAt: { phase: 'snap', at: 1 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  ai: { cat: 'shot', dist: 14 },
  start(ctx) { playStart(ctx, 'quick', { k: (ctx.originAwake ?? isAwake(ctx.p)) ? 1 - CFG.quick.awakeSpeed : 1 }); },
  end: playEnd,
  resolve(ctx) {
    const p = ctx.p, hoop = ctx.target.hoop, awake = ctx.originAwake ?? isAwake(p);
    if (isThree(p.pos.x, p.pos.y, hoop)) return { ok: false, reason: 'two only' };
    const pr = playResolve(ctx, 'quick', { awake });
    if (pr) return pr;
    const r = ctx.engine.launchExact(p, hoop, {});
    if (!r.ok) return { ok: false, reason: r.reason };
    watchShot(ctx, r.handle, { kind: 'quick', tune: (plan) => tuneQuick(plan, awake) });
    ctx.emit('sniper:shot', { kind: 'quick', hoop, awake });
    return { ok: true };
  },
});

// ---------------------------------------------------------------- B: FULL COURT (awakened, one use)
registerAbility({
  id: IDS.full, name: 'FULL COURT', kind: 'ultimate', icon: ICONS.full, uses: CFG.full.uses, cooldown: 0,
  whiff: 'refund',
  requires: { ball: 'own', awakened: true },
  target: { kind: 'opposingBasket' },
  check: fullCheck,
  phases: [['turn', CFG.full.gather], ['shoot', 0.05]],
  commitAt: 'shoot', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  ai: { cat: 'shot', dist: 50 },
  start(ctx) { playStart(ctx, 'full'); },
  end: playEnd,
  resolve(ctx) {
    const p = ctx.p, hoop = ctx.target.hoop;
    const D = dist(p, hoop);
    const pr = playResolve(ctx, 'full', { D });
    if (pr) return pr;
    // a real ball from deep: the 1v1's other-half-is-out rule is lifted while it flies (launchExact fullCourt)
    const r = ctx.engine.launchExact(p, hoop, { fullCourt: true, timeout: 3 });
    if (!r.ok) return { ok: false, reason: r.reason };
    Object.assign(ctx.data, { handle: r.handle, D });
    watchShot(ctx, r.handle, { kind: 'full', tune: tuneFull });
    ctx.emit('sniper:shot', { kind: 'full', hoop, D });
    return { ok: true, result: { D } };
  },
});

// ---------------------------------------------------------------- the chemical reaction: STAR RELAY -> STAR SHOT
// The call (V while it is surfaced) -> an AI teammate holding the ball ropes it to you (engine.pass; a keyboard-driven
// holder throws it himself with his pass key, and the Styles AI's holders pass on seeing the call: ai.callForPass) ->
// you leap as it comes (the body's own jump) -> caught in the air, STAR SHOT fires at once (its own resolve:
// launchExact). No pass, a pass to someone else, an interception or a grounded catch: nothing happens beyond the
// 2 s cooldown, and the relay can be called again. Once a star shot has flown, it is spent for this Awakening.
registerAbility({
  id: IDS.relay, name: 'STAR RELAY', kind: 'followup', icon: ICONS.relay, cooldown: CFG.relay.cooldown,
  whiff: 'refund', overlap: true,
  requires: { ball: 'team', awakened: true, half: 'attack' },
  target: { kind: 'none' },
  check: (ctx) => relayContext(ctx.layer, ctx.p),
  phases: [['call', CFG.relay.call], ['flight', CFG.relay.flight]],
  commitAt: 'call', resolveAt: { phase: 'call', at: 0.3 },
  cancelOn: ['stun', 'dead'],
  ai: { cat: 'pass', callForPass: true, passStyle: CFG.relay.passStyle },
  start(ctx) { ctx.data.t = 0; },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, d = ctx.data, h = E.holderOf(p);
    d.holder = h;
    if (d.fb) return { ok: true, result: 'thrown' };                    // (already on its way: a quick teammate)
    if (!h || h === p || !E.sameTeam(h, p)) return { ok: false, reason: 'no pass', end: true };
    const pl = playOf(ctx.layer);
    if (pl) {
      // the play layer: a human holder throws it himself (his pass key, aimed at the highlight); an AI holder's PASS
      // press, named receiver (play.pass: windup, the flight, interceptions by jumping defenders)
      if (pl.input.isHuman?.(h) || humanDriven(ctx.world, h)) { d.waitHuman = true; ctx.emit('sniper:relayCall', { holder: h, human: true }); return { ok: true, result: 'called' }; }
      const r = pl.input.press(h, ACT.PASS, { to: p });
      if (!r.ok && !r.buffered) return { ok: false, reason: r.reason || 'no pass', end: true };
      d.forced = true;
      ctx.emit('sniper:relayCall', { holder: h, human: false });
      return { ok: true, result: 'thrown' };
    }
    if (humanDriven(ctx.world, h)) { d.waitHuman = true; ctx.emit('sniper:relayCall', { holder: h, human: true }); return { ok: true, result: 'called' }; }
    const r = E.pass(h, p, CFG.relay.passStyle, { z: CFG.relay.passZ });
    if (!r.ok) return { ok: false, reason: r.reason || 'no pass', end: true };
    d.forced = true;
    ctx.emit('sniper:relayCall', { holder: h, human: false });
    return { ok: true, result: 'thrown' };
  },
  step(ctx, h) { relayStep(ctx, h); },
});
function relayStep(ctx, h) {
  const p = ctx.p, d = ctx.data, E = ctx.engine, L = ctx.layer, R = CFG.relay;
  if (d.over) return;
  const pl = playOf(L);
  if (pl) return relayStepPlay(ctx, h, pl);
  d.t = (d.t || 0) + h;
  if (!p.grounded) { d.wasAir = true; d.tLand = null; } else if (d.wasAir && d.tLand == null) d.tLand = d.t;
  // the catch (the engine's own: catch.js)
  if (p.ball) {
    d.over = true;
    const inAir = !p.grounded || !!p.jumpState || (d.tLand != null && d.t - d.tLand <= R.catchGrace);
    if (d.fb && inAir) {
      L.abilities.unlockFollowup(p, 'a2', ctx.ab, IDS.star, R.shotWindow);
      const r = L.activate(p, 'a2', {});
      d.shot = !!r.ok;
      if (!r.ok) { L.abilities.expireFollowups(p, 'star shot refused'); fail(ctx, r.reason); }
    } else fail(ctx, d.fb ? 'grounded catch' : 'no pass');
    return;
  }
  // the pass: a ball a teammate threw to me
  if (!d.fb) {
    for (const b of L.balls) {
      if (b.heldBy || b.why !== 'pass' || b.passTo !== p || b.by === p || !E.sameTeam(b.by, p) || (b.age ?? 0) > 0.9) continue;
      d.fb = b; d.tPass = d.t; ctx.emit('sniper:relayPass', { ball: b, from: b.by });
      break;
    }
    if (!d.fb && d.t > R.call) { d.over = true; fail(ctx, 'no pass'); }
    return;
  }
  // the leap: timed so the hands meet the ball near the top of the jump
  if (!d.jumped && p.grounded && !p.jumpState) {
    const b = d.fb, vh = Math.hypot(b.vx, b.vy), far = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (vh < 1 || far / vh <= R.jumpLead) { p.tryMove('jump'); d.jumped = true; ctx.emit('sniper:relayLeap', { ball: b }); }
  }
  // the ball went somewhere else: intercepted, deflected, gone
  if (!L.balls.includes(d.fb) || (d.fb.passTo !== p && d.fb.why !== 'pass')) { d.over = true; fail(ctx, 'intercepted'); }
}
// the same chemical reaction through the play layer: the pass is play.pass's flight to me, the leap is the universal
// JUMP (timed to meet the ball near its apex), the catch is play.pass's (a jumping receiver's reach), STAR SHOT fires
// at once (play.js 'star': no takeoff, it is already in the air)
function relayStepPlay(ctx, h, pl) {
  const p = ctx.p, d = ctx.data, E = ctx.engine, L = ctx.layer, R = CFG.relay;
  d.t = (d.t || 0) + h;
  if (!p.grounded) { d.wasAir = true; d.tLand = null; } else if (d.wasAir && d.tLand == null) d.tLand = d.t;
  if (p.ball) {
    d.over = true;
    const inAir = !p.grounded || pl.actions.is(p, ACT.JUMP) || (d.tLand != null && d.t - d.tLand <= R.catchGrace);
    if (d.fb && inAir) {
      L.abilities.unlockFollowup(p, 'a2', ctx.ab, IDS.star, R.shotWindow);
      const r = L.activate(p, 'a2', {});
      d.shot = !!r.ok;
      if (!r.ok) { L.abilities.expireFollowups(p, 'star shot refused'); fail(ctx, r.reason); }
    } else fail(ctx, d.fb ? 'grounded catch' : 'no pass');
    return;
  }
  const F = pl.ball.flight?.();
  if (!d.fb) {
    if (F && F.to === p && F.by !== p && E.sameTeam(F.by, p)) { d.fb = F.ball; d.tPass = d.t; ctx.emit('sniper:relayPass', { ball: F.ball, from: F.by }); }
    else if (d.t > R.call) { d.over = true; fail(ctx, 'no pass'); }
    return;
  }
  // the leap: the universal jump, pressed so the hands meet the ball near the top (its load + half its air time)
  if (!d.jumped && p.grounded) {
    const b = d.fb, vh = Math.hypot(b.vx, b.vy), far = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    const lead = P('jump.load', p) + P('jump.air', p) / 2;
    if (vh < 1 || far / vh <= lead) {
      const r = pl.input.press(p, ACT.JUMP, {});
      d.jumped = true;
      ctx.emit('sniper:relayLeap', { ball: b, ok: !!(r.ok || r.buffered) });
    }
  }
  // the ball went somewhere else: intercepted, deflected, gone
  if (!F || F.ball !== d.fb) { d.over = true; fail(ctx, 'intercepted'); }
}
function fail(ctx, why) { ctx.data.why = why; ctx.emit('sniper:relay', { ok: false, why }); }

registerAbility({
  id: IDS.star, name: 'STAR SHOT', kind: 'followup', icon: ICONS.star, cooldown: 0, whiff: 'refund',
  requires: { ball: 'own', awakened: false },
  target: { kind: 'opposingBasket' },
  phases: [['fire', 0]],
  cancelOn: ['stun', 'ballLost'],
  ai: { cat: 'shot' },
  start(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return;
    // the catch's gather and the leap give way to the shot (it fires at once on the catch, in the air)
    pl.actions.end(ctx.p, 'starShot', ACT.CATCH);
    pl.actions.end(ctx.p, 'starShot', ACT.JUMP);
    playStart(ctx, 'star');
  },
  end: playEnd,
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, hoop = ctx.target.hoop;
    const pr = playResolve(ctx, 'star');
    if (pr) {
      if (pr.ok) { const al = L.status.get(p, IDS.aligned); if (al) al.data.relayDone = true; ctx.emit('sniper:relay', { ok: true }); }
      return pr;
    }
    const r = ctx.engine.launchExact(p, hoop, {});
    if (!r.ok) return { ok: false, reason: r.reason };
    watchShot(ctx, r.handle, { kind: 'star', tune: tuneStar });
    const al = L.status.get(p, IDS.aligned);
    if (al) al.data.relayDone = true;
    ctx.emit('sniper:shot', { kind: 'star', hoop });
    ctx.emit('sniper:relay', { ok: true });
    return { ok: true };
  },
});

// ---------------------------------------------------------------- the Awakening's own status: the Star Relay on V
// While awakened, the relay is surfaced on V (a follow-up over Quick Release) whenever it could be called, and put away
// when it can't; ends with the Awakening (its source is the Awakening).
function alignedStep(s, p, h, L) {
  if (L.abilities.running(p).some((r) => r.ab.id === IDS.relay || r.ab.id === IDS.star)) return;     // (a call under way)
  const ok = relayContext(L, p) === null, S = p.anime.slots.a2, f = S.followup;
  if (ok && !f) L.abilities.unlockFollowup(p, 'a2', getAbility(IDS.quick), IDS.relay, Math.max(1, p.anime.awaken.left));
  else if (!ok && f?.id === IDS.relay) L.abilities.expireFollowups(p, 'relay off');
}

// ---------------------------------------------------------------- the Zones
registerZone({
  id: IDS.limitless, name: 'LIMITLESS', style: ID, dur: CFG.limitless.dur,
  blurb: 'Range and aim assist: deep shots from the center circle',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'range', kind: 'general', tag: 'shooting', text: 'Deep range: shots from the center circle' },
    { id: 'aim', kind: 'general', tag: 'shooting', text: 'Aim assist on your shots' },
  ],
  // (play layer: also the universal shot's range / aim keys, pp.* caps on parity shoot.*)
  start(ctx) { ctx.apply(ctx.p, { id: 'sniper.limitless.on', name: 'LIMITLESS', cat: 'buff', family: 'sniper.zone', caps: playOf(ctx.layer) ? { ...CFG.limitless.caps, ...CFG.limitless.pp } : CFG.limitless.caps, dur: CFG.limitless.dur + 1, show: false }); },
});
registerZone({
  id: IDS.quickDraw, name: 'QUICK DRAW', style: ID, dur: CFG.quickDraw.dur,
  blurb: 'About twice the release speed, a faster ball, slight aim assist',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'release', kind: 'general', tag: 'shooting', text: 'About twice the release speed on ordinary jumpers' },
    { id: 'ball', kind: 'general', tag: 'shooting', text: 'A faster, flatter ball and slight aim assist' },
  ],
  // (play layer: also the universal shot's prep / release keys, pp.* caps on parity shoot.*)
  start(ctx) { ctx.apply(ctx.p, { id: 'sniper.quickDraw.on', name: 'QUICK DRAW', cat: 'buff', family: 'sniper.zone', caps: playOf(ctx.layer) ? { ...CFG.quickDraw.caps, ...CFG.quickDraw.pp } : CFG.quickDraw.caps, dur: CFG.quickDraw.dur + 1, show: false }); },
  step(ctx) { const p = ctx.p; if (p.move?.shot) tuneQuickDraw(p, p.move.plan); },
});

// ---------------------------------------------------------------- the Style
registerStyle({
  id: ID, name: 'SNIPER', title: 'The Star Reader', rarity: CFG.rarity,
  desc: 'A shooting guard who never misses an open look: guaranteed shots on the highest arc, and a full-court Awakening.',
  blurb: 'Calm, precise, devastating from range. Every make speeds up the next.',
  palette: { main: PAL.emerald, awaken: PAL.gold, zone: PAL.mint, deep: PAL.forest, white: PAL.white, sky: PAL.teal },
  passive: { caps: CFG.passive },
  slots: { a1: IDS.arc, a2: IDS.quick },
  moves: [['C', 'PERFECT ARC'], ['V', 'QUICK RELEASE'], ['B', 'FULL COURT (AWAKENED)'], ['V', 'STAR RELAY (AWAKENED, TEAM)']],
  awakening: {
    id: IDS.awaken, name: 'TOTAL STAR ALIGNMENT', requires: null, dur: CFG.awaken.dur, cine: 'sniper.starAlignment',
    slots: { a1: IDS.arc, a2: IDS.quick, a3: IDS.full },
    start(ctx) {
      ctx.apply(ctx.p, { id: IDS.aligned, name: 'ALIGNED', cat: 'buff', show: false, dur: CFG.awaken.dur + 1, data: { relayDone: false }, step: alignedStep });
    },
  },
  zones: [IDS.limitless, IDS.quickDraw],
  ai: { AI, PERSONALITY, COUNTER },
  dev: {
    forces: [
      { label: 'Arc mastery 0', key: IDS.forceMastery, value: 1 },
      { label: 'Arc mastery 1 (+8%)', key: IDS.forceMastery, value: 2 },
      { label: 'Arc mastery 3 (+24%)', key: IDS.forceMastery, value: 4 },
      { label: 'Arc mastery cap (+28%)', key: IDS.forceMastery, value: 10 },
    ],
    // the targeting areas, world pixels (camera transform): the facing cone, Perfect Arc's floor (8 ft ring),
    // Quick Release's 2-point area (the arc), and where Full Court opens (own half / the 1v1's deep band)
    draw(c, p, layer, PPF) {
      const E = layer.engine, h = E.attackHoop(p);
      if (!h) return;
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const ring = (r, col, step = 2) => { const n = Math.max(24, Math.round(r * 8)); for (let i = 0; i < n; i += step) { const a = (i / n) * Math.PI * 2; dot(h.x + Math.cos(a) * r, h.y + Math.sin(a) * r, col); } };
      ring(CFG.arc.minDist, PAL.emerald);
      ring(CAL.three.r, PAL.mint, 1);
      if (oneOnOne(E)) ring(CFG.full.min1v1, PAL.gold);
      const a0 = Math.atan2(h.y - p.pos.y, h.x - p.pos.x);
      for (const a of [p.facing - CFG.facingTol, p.facing + CFG.facingTol]) for (let r = 1; r < 6; r += 0.5) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PAL.paleGold);
      for (let r = 1; r < dist(p, h); r += 1) dot(p.pos.x + Math.cos(a0) * r, p.pos.y + Math.sin(a0) * r, facingErr(p, h) <= CFG.facingTol ? PAL.emerald : PAL.red);
    },
  },
});

// ---------------------------------------------------------------- the presentation (page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  const cine = installCine(anime);
  installFx(anime, { cine });
}
