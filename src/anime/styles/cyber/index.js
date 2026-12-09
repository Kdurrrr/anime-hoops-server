// CYBER (request 12 §10; docs/anime/cyber.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load.
//
//   C             cyber.implant       IMPLANTS (40 s, without the ball): a braced scan and one random implant from the
//                                     ones he lacks (left / right arm: quicker shots; left / right leg: faster). The
//                                     first arm brings Projectile, the first leg Dash Through. Every Cyber move adds to
//                                     the PSYCHO meter
//   V (on ball)   cyber.projectile    PROJECTILE (40 s, shared with Dash Through; needs an arm implant): the arm launches
//                                     the REAL ball at the hoop from about half court - a real shot, blockable
//   V (off ball)  cyber.dashThrough   DASH THROUGH (40 s, shared; needs a leg implant): a sprint over half the court
//   B (on ball)   cyber.tryMe         TRY ME (55 s): 4 s of "steal me" - a steal at him is refused, the stealer is
//                                     stunned, he speeds up and his dribbles come back; nobody tries: he must pass or
//                                     shoot (no dribble, no running with it) for a moment
//   B (off ball)  cyber.mine          MINE (55 s): a dash at an enemy holder within 30 ft and a real steal through the
//                                     protection rules (a dribble beats it); a steal speeds him up
//   G             THE BIG LEAGUES     the Awakening (no ball for 2 s): the Psycho meter back to 0, implants kept;
//                                     2.7 s live cinematic
//   C (awakened)  cyber.theMoon       THE MOON (once): 40 s of Psycho with every implant and more speed, then the crash
//                                     (a long stun, every implant gone)
//   B (awakened)  cyber.hyperthought  HYPERTHOUGHT (80 s): opponents frozen 4 s while he moves (no shot, no steal); with
//                                     the ball held on the opposing court: he dashes past them and dunks instead
//   T             cyber.shock         SHOCK (the Zone): the Psycho meter drains 1%/s (Cyber only), +1 dribble, longer
//                                     range, more shot assist
// THE PSYCHO METER: p.anime.cyber = { implants, psycho, state, ... } made on first use (a borrowed kit works: Chrollo),
// cleared on moveset:end of this kit, on source:cleanup / unequip of the athlete and on layer:reset. At 100 the PSYCHO
// burst: every implant lost, a short strong boost, then the crash (5 s stun). A per-play stage ticks it (sim time).
// Every outcome emits 'cyber:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, registerSharedCooldown } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, STEAL_OUT, CAUSE } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { rimOf, faceBody, solveFlight } from '../../play/shoot.js';
import { ORDINARY_FINISH, protectFinish } from '../../play/finish.js';
import { G } from '../../../mathx.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, LIMBS, isArm, PALETTE, TOAST, PSY, IMPLANT, PROJ, DASH, TRY, MINE, AWAKEN, MOON, HYPER, ZONE, STATUS, RNG } from './config.js';
import { playOf, slotBusy, occupy } from './play.js';
import { unit, D2, at, moveDir, seen } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);
registerSharedCooldown({ id: 'cyber.launch', abilities: [IDS.projectile, IDS.dashThrough] });

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const rimDist = (E, p) => { const h = E.attackHoop(p); return h ? D2(p.pos, rimOf(h)) : Infinity; };
// the moves that feed the Psycho meter (the awakened ones do not: the Awakening reset it)
const GAIN = new Set([IDS.implant, IDS.projectile, IDS.dashThrough, IDS.tryMe, IDS.mine]);
const SELF_SOURCES = [STATUS.implant, STATUS.psycho, STATUS.moonCaps, STATUS.tryLock, STATUS.tryBoost, STATUS.mineBoost, STATUS.mineStagger];

// ================================================================ the Cyber record (sim state, per athlete)
// p.anime.cyber = { implants: { armL, armR, legL, legR }, psycho (0..100), state 'normal' | 'psycho' | 'moon',
//   until (the burst's / the Moon's end), warned, lastBall (sim time he last held the ball), lock (Try Me's pass-or-shoot) }
const fresh = () => ({ implants: { armL: false, armR: false, legL: false, legR: false }, psycho: 0, state: 'normal', t0: 0, until: 0, warned: false, lastBall: -Infinity, lock: null });
export function cyberRec(p, L = p?.anime?.layer) {
  const A = p?.anime;
  if (!A) return fresh();
  if (!A.cyber) { A.cyber = fresh(); if (p.ball && L) A.cyber.lastBall = L.now(); }
  // (every call: the record can be made at the equip, before the play layer exists - the stage joins when it does)
  if (L && A.layer === L) watch(L);
  return A.cyber;
}
export const recOf = (p) => p?.anime?.cyber || null;
export const armsOf = (p) => { const I = recOf(p)?.implants; return I ? (I.armL ? 1 : 0) + (I.armR ? 1 : 0) : 0; };
export const legsOf = (p) => { const I = recOf(p)?.implants; return I ? (I.legL ? 1 : 0) + (I.legR ? 1 : 0) : 0; };
export const missing = (p) => { const I = recOf(p)?.implants; return LIMBS.filter((k) => !I?.[k]); };
export const inMoon = (p) => recOf(p)?.state === 'moon';
export const inPsycho = (p) => recOf(p)?.state === 'psycho';
// the meter as shown (a burst and the Moon drain it to 0 over their length)
export function psychoOf(p, now) {
  const R = recOf(p);
  if (!R) return 0;
  if (R.state === 'psycho' || R.state === 'moon') return clamp((PSY.max * (R.until - now)) / Math.max(1e-6, R.until - R.t0), 0, PSY.max);
  return R.psycho;
}
// is CYBER's own Awakening on (not a borrower's own: Chrollo keeps his)?
export const cyberAwake = (p) => !!p?.anime?.awaken?.active && p.anime.awaken.id === IDS.awaken;

// the implants' caps (one mod family per limb: a stack of two arms is two families)
function implantCaps(k) {
  return isArm(k) ? { 'shoot.prep': { mul: IMPLANT.armPrep }, 'shoot.release': { mul: IMPLANT.armRelease } }
    : { 'move.run': { mul: IMPLANT.legRun }, 'move.ballRun': { mul: IMPLANT.legBallRun } };
}
function setImplant(pl, p, k) {
  cyberRec(p).implants[k] = true;
  pl?.mods?.apply?.(p, { family: `${STATUS.implant}.${k}`, by: p, source: STATUS.implant, caps: implantCaps(k), name: null, show: false });
}
function clearImplants(pl, p) {
  const R = recOf(p);
  if (R) for (const k of LIMBS) R.implants[k] = false;
  pl?.mods?.clearBy?.({ by: p, source: STATUS.implant }, 'implants lost');
}
// the Try Me pass-or-shoot lock ends (passed, shot, lost, or time)
function endLock(L, p, why) {
  const R = recOf(p), pl = playOf(L);
  if (!R?.lock) return;
  const K = R.lock; R.lock = null;
  if (K.R?.state === 'live') K.R.end(why);
  pl?.mods?.remove?.(p, STATUS.tryLock, p);
  L.bus.emit('cyber:try', { who: p, stage: 'unlock', at: at(p), why });
}
// the crash: the stun, every implant gone, the meter at 0 (the Psycho burst's end, the Moon's end)
function crash(L, p, dur, why) {
  const R = recOf(p), pl = playOf(L), E = L.engine;
  if (!R) return;
  R.state = 'normal'; R.psycho = 0; R.warned = false; R.until = 0;
  clearImplants(pl, p);
  pl?.mods?.clearBy?.({ by: p, source: STATUS.psycho }, why);
  pl?.mods?.clearBy?.({ by: p, source: STATUS.moonCaps }, why);
  pl?.forms?.end?.(p, STATUS.moon, why);
  const s = E.inPlay(p) ? E.stun(p, dur, { by: p, source: IDS.implant, id: STATUS.crash, name: 'PSYCHO CRASH' }) : null;
  L.bus.emit('cyber:psycho', { who: p, stage: 'crash', at: at(p), dur, why, stunned: !!s, toast: TOAST.crash });
}
// the Psycho burst at 100: every implant buff lost, a short strong boost, then the crash
function burst(L, p) {
  const R = recOf(p), pl = playOf(L), t = L.now();
  if (!R || R.state !== 'normal') return;
  R.state = 'psycho'; R.t0 = t; R.until = t + PSY.burst; R.warned = false; R.psycho = PSY.max;
  clearImplants(pl, p);
  pl?.mods?.apply?.(p, { family: STATUS.psycho, by: p, source: STATUS.psycho, dur: PSY.burst, name: 'PSYCHO', show: true,
    caps: { 'move.run': { mul: PSY.run }, 'move.ballRun': { mul: PSY.ballRun }, 'shoot.prep': { mul: PSY.prep }, 'shoot.release': { mul: PSY.release }, 'dribble.speedMul': { mul: PSY.dribble } } });
  L.bus.emit('cyber:psycho', { who: p, stage: 'on', at: at(p), dur: PSY.burst, toast: TOAST.psycho });
}
export function addPsycho(L, p, amt) {
  const R = cyberRec(p, L);
  if (R.state !== 'normal') return R.psycho;
  R.psycho = clamp(R.psycho + amt, 0, PSY.max);
  L.bus.emit('cyber:psycho', { who: p, stage: 'gain', at: at(p), value: R.psycho, amt });
  if (R.psycho >= PSY.max - 1e-9) burst(L, p);
  return R.psycho;
}
// everything the record placed on him, and the record itself (moveset end / unequip / cleanup / reset)
function clearCyber(L, p, why) {
  const R = recOf(p);
  if (!R) return;
  endLock(L, p, why);
  const pl = playOf(L);
  for (const s of SELF_SOURCES) pl?.mods?.clearBy?.({ by: p, source: s }, why);
  pl?.forms?.end?.(p, STATUS.moon, why);
  delete p.anime.cyber;
  L.bus.emit('cyber:psycho', { who: p, stage: 'clear', at: at(p), why });
}

// per layer: the bus listeners; per play: the stage that ticks the records (sim time, every substep)
const WATCHED = new WeakSet();
const STAGED = new WeakMap();
function watch(L) {
  if (!L || WATCHED.has(L)) { stageFor(L); return; }
  WATCHED.add(L);
  const bus = L.bus;
  bus.on('ability:commit', (e) => { if (e.who?.anime?.cyber && e.ab && GAIN.has(e.ab.id)) addPsycho(L, e.who, PSY.gain); });
  bus.on('moveset:end', (e) => { if (e.style === ID && e.who && e.who.anime?.style?.id !== ID) clearCyber(L, e.who, 'moveset end'); });
  bus.on('style:unequip', (e) => { if (e.who) clearCyber(L, e.who, 'unequip'); });
  bus.on('source:cleanup', (e) => { if (e.who) clearCyber(L, e.who, e.why || 'cleanup'); });
  bus.on('layer:reset', () => { for (const p of L.world.athletes) clearCyber(L, p, 'reset'); });
  // the ball leaving a Cyber's hands: the Awakening's "no ball for 2 s" clock (and the stage, if the play layer came late)
  const letGo = (q) => { stageFor(L); const R = q?.anime?.cyber; if (R && q.anime.layer === L) R.lastBall = L.now(); };
  bus.on(EV.TRANSFER, (e) => letGo(e.from));
  bus.on(EV.BALL_RELEASE, (e) => letGo(e.who));
  bus.on(EV.LOOSE, () => stageFor(L));
  stageFor(L);
}
function stageFor(L) {
  const pl = playOf(L);
  if (!pl || STAGED.has(pl)) return;
  const world = pl.world;
  const st = (w, h) => {
    if (pl.disposed || L.disposed) { const i = world.stages.indexOf(st); if (i >= 0) world.stages.splice(i, 1); return; }
    const t = L.now();
    for (const p of world.athletes) {
      const R = p.anime?.cyber;
      if (!R || p.anime.layer !== L) continue;
      try {
        if (p.ball) R.lastBall = t;
        if (R.lock && (!p.ball || t >= R.lock.until - 1e-9)) endLock(L, p, p.ball ? 'time' : 'released');
        if (R.state === 'normal' && R.psycho >= PSY.max - 1e-9) burst(L, p);
        else if (R.state === 'psycho' || R.state === 'moon') {
          const warnAt = R.until - (R.state === 'moon' ? MOON.warn : PSY.warn);
          if (!R.warned && t >= warnAt - 1e-9) { R.warned = true; L.bus.emit('cyber:psycho', { who: p, stage: 'warn', at: at(p), state: R.state, left: R.until - t }); }
          if (t >= R.until - 1e-9) crash(L, p, R.state === 'moon' ? MOON.stun : PSY.stun, R.state);
        }
      } catch (e) { L.report?.(e, 'cyber stage'); }
    }
    void h;
  };
  STAGED.set(pl, st);
  world.stages.push(st);
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
function midX(E) { const hs = E.world?.hoops || []; return hs.length >= 2 ? (hs[0].x + hs[1].x) / 2 : null; }
// is a point on p's attacking half? (only with a match: practice has no halves)
function onAttackHalf(E, p, x) {
  if (!E.match) return false;
  const m = midX(E), h = E.attackHoop(p);
  return m != null && !!h && (x < m) === (h.x < m);
}
// Mine's man: the enemy holder within range he can see -> { q, d } | { why: the official toast }
export function mineTarget(L, p) {
  const E = L.engine, q = E.holderOf(p);
  if (!q || !validOpp(L, p, q) || !seen(L, p, q) || q.down) return { why: TOAST.mineClose };
  if (onAttackHalf(E, p, q.pos.x)) return { why: TOAST.wrongSide };
  const d = D2(p.pos, q.pos);
  return d > MINE.range ? { why: TOAST.mineClose } : { q, d };
}
// Hyperthought's variant: 'dunk' when the ball is held on the opposing court near his rim (by him, a teammate, or an
// enemy whose ball he could take), else 'move'
export function hyperVariant(L, p) {
  const E = L.engine, q = E.holderOf(p), h = E.attackHoop(p);
  if (!q || !h || q.down) return { kind: 'move' };
  const c = rimOf(h), d = D2(q.pos, c);
  if (d > HYPER.dunkR || (E.match && !onAttackHalf(E, p, q.pos.x))) return { kind: 'move' };
  return { kind: 'dunk', q, d };
}
export const projRange = (E, p) => rimDist(E, p);

// ================================================================ C: IMPLANTS
registerAbility({
  id: IDS.implant, name: 'IMPLANTS', kind: 'base', cooldown: IMPLANT.cooldown, icon: ICONS.implant,
  ai: { cat: 'buff', risk: 0.25 },
  desc: 'Without the ball: brace for a scan and receive one random cybernetic implant you lack - an arm (quicker shots; the first one brings Projectile) or a leg (faster; the first one brings Dash Through). Every Cyber move fills your Psycho meter.',
  requires: { airborne: false },         // (the ball: check() - the game's own toast, "You must not have the ball!")
  target: { kind: 'none' },
  phases: [['brace', IMPLANT.brace], ['scan', IMPLANT.scan], ['attach', IMPLANT.attach], ['stand', IMPLANT.stand]],
  commitAt: 'brace', resolveAt: { phase: 'attach', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a random implant and the Psycho meter on the athlete\'s own Cyber record', followups: 'none' },
  check(ctx) {
    const p = ctx.p, R = cyberRec(p, ctx.layer);
    if (p.ball) return TOAST.noBall;
    if (R.state !== 'normal') return 'psycho';
    if (busyMove(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, left = missing(p);
    // the implant is rolled once, here, at the commit (from the ones he lacks: no duplicates)
    D.limb = left.length ? ctx.rngFor(RNG.implant).pick(left) : null;
    occupy(ctx, [['brace', IMPLANT.brace], ['scan', IMPLANT.scan], ['attach', IMPLANT.attach]], { move: 'locked' });
    ctx.emit('cyber:implant', { stage: 'brace', at: at(p), limb: D.limb, tick: tick(ctx.layer) });
  },
  enter: { scan(ctx) { ctx.emit('cyber:implant', { stage: 'scan', at: at(ctx.p), limb: ctx.data.limb, dur: IMPLANT.scan }); } },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), k = D.limb;
    if (!k) { ctx.emit('cyber:implant', { stage: 'full', at: at(p), toast: TOAST.allIn }); return { ok: true, result: { limb: null } }; }
    // the scan itself tipped the meter to 100: the burst burns the new implant with the rest
    if (recOf(p)?.state !== 'normal') { ctx.emit('cyber:implant', { stage: 'lost', at: at(p), limb: k }); return { ok: true, result: { limb: null, lost: true } }; }
    const first = isArm(k) ? armsOf(p) === 0 : legsOf(p) === 0;
    setImplant(pl, p, k);
    const toast = first ? TOAST.newAbility + (isArm(k) ? 'Projectile' : 'Dash Through') : isArm(k) ? TOAST.shootUp : TOAST.speedUp;
    ctx.emit('cyber:implant', { stage: 'attach', at: at(p), limb: k, toast, first });
    return { ok: true, result: { limb: k } };
  },
});

// ================================================================ V (on ball): PROJECTILE
function launch(ctx) {
  const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data, h = D.hoop, c = rimOf(h);
  const f = Math.atan2(c.y - p.pos.y, c.x - p.pos.x), R = { x: p.pos.x + Math.cos(f) * 1.2, y: p.pos.y + Math.sin(f) * 1.2, z: (p.z || 0) + PROJ.relZ };
  const T = { x: c.x, y: c.y, z: c.z };
  const Dh = Math.hypot(T.x - R.x, T.y - R.y);
  const tau = Math.max(PROJ.flightMin, Math.sqrt((2 * Math.max(0.5, PROJ.entrySlope * Dh + (T.z - R.z))) / G));
  const v = solveFlight(R, T, tau, h);
  const rec = {
    hoop: h, dir: { x: Math.cos(f), y: Math.sin(f) }, from: { x: p.pos.x, y: p.pos.y }, D: +D2(p.pos, c).toFixed(1), pts: 2, cat: IDS.projectile, tech: 'anime cyber.projectile', anime: IDS.projectile, t: p.time,
    play: { kind: IDS.projectile, tau, flightT: v.t, solveErr: v.err, ability: IDS.projectile, intended: true, why: 'projectile', odds: 1 },
  };
  try { pl.match?.noteRelease?.(p, { rec, x: p.pos.x, y: p.pos.y, hoop: h }); } catch (e) { pl.report?.(e, 'projectile noteRelease'); }
  if (rec.matchPts != null) rec.pts = rec.matchPts;
  rec.three = rec.pts === 3;
  const B = { x: R.x, y: R.y, z: R.z, vx: v.vx, vy: v.vy, vz: v.vz, w: { x: 0, y: 0, z: 0 }, rec };
  const r = pl.ball.release(p, 'shot', { launch: B, hoop: h, scoreRef: rec.pts, protect: [] });
  if (r?.ok) pl.shoot?.track?.(rec);
  return { ...r, rec, from: R, vel: { vx: v.vx, vy: v.vy, vz: v.vz } };
}
registerAbility({
  id: IDS.projectile, name: 'PROJECTILE', kind: 'base', cooldown: PROJ.cooldown, icon: ICONS.projectile,
  ai: { cat: 'shot', risk: 0.2, dist: PROJ.maxD },
  desc: 'With the ball and an arm implant: your arm launches the ball at the hoop from as far as half court - a fast, flat shot. Blockable. Shares its cooldown with Dash Through.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', PROJ.gather], ['charge', PROJ.charge], ['fire', PROJ.fire], ['recoil', PROJ.recoil]],
  commitAt: 'gather', resolveAt: { phase: 'fire', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a real shot from the hand (the arm implant is read from the athlete\'s own record)', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    cyberRec(p, ctx.layer);
    if (!playOf(ctx.layer)) return 'play layer only';
    if (!armsOf(p) && !inMoon(p)) return TOAST.needArm;
    if (busyMove(p)) return 'busy';
    const d = rimDist(E, p);
    if (d > PROJ.maxD || (E.match && E.half(p) !== 'attack' && d > PROJ.maxD - 3)) return TOAST.tooFar;
    if (d < PROJ.minD) return 'too close';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop);
    occupy(ctx, [['gather', PROJ.gather], ['charge', PROJ.charge], ['fire', PROJ.fire]], { move: 'locked' });
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    ctx.emit('cyber:proj', { stage: 'gather', at: at(p), hoop: { x: c.x, y: c.y }, arm: recOf(p)?.implants?.armR ? 1 : recOf(p)?.implants?.armL ? -1 : 1 });
  },
  enter: { charge(ctx) { ctx.emit('cyber:proj', { stage: 'charge', at: at(ctx.p), dur: PROJ.charge }); } },
  resolve(ctx) {
    const p = ctx.p;
    if (!p.ball) { ctx.emit('cyber:proj', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost' }; }
    const r = launch(ctx);
    ctx.emit('cyber:proj', { stage: r.ok ? 'fire' : 'miss', at: at(p), from: r.from, vel: r.vel || null, pts: r.rec?.pts ?? null, why: r.ok ? null : r.reason });
    return r.ok ? { ok: true, result: { pts: r.rec.pts } } : { ok: false, reason: r.reason || 'refused' };
  },
});

// ================================================================ V (off ball): DASH THROUGH
registerAbility({
  id: IDS.dashThrough, name: 'DASH THROUGH', kind: 'base', cooldown: DASH.cooldown, icon: ICONS.dashThrough,
  ai: { cat: 'move', risk: 0.1, dist: DASH.dist },
  desc: 'Without the ball and with a leg implant: a sprinter\'s start and a dash over half the court where you point. Shares its cooldown with Projectile.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['crouch', DASH.crouch], ['dash', DASH.dur], ['settle', DASH.settle]],
  commitAt: 'crouch', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a dash (the leg implant is read from the athlete\'s own record)', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    cyberRec(p, ctx.layer);
    if (!legsOf(p) && !inMoon(p)) return TOAST.needLeg;
    if (busyMove(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.dir = moveDir(L, p, ctx.intent);
    faceBody(p, Math.atan2(D.dir.y, D.dir.x));
    D.from = at(p);
    occupy(ctx, [['crouch', DASH.crouch], ['dash', DASH.dur]], { move: 'locked' });
    ctx.emit('cyber:dash', { stage: 'crouch', at: at(p), dir: D.dir });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    const to = E.clampToBounds(p.pos.x + D.dir.x * DASH.dist, p.pos.y + D.dir.y * DASH.dist, 1.5), dist = D2(p.pos, to);
    let r = null;
    if (dist > 0.5) r = pl ? pl.move.dash(p, { to, dist, dur: DASH.dur, speed: dist / DASH.dur, ball: 'none', face: Math.atan2(D.dir.y, D.dir.x) }) : E.drive(p, { dir: D.dir, dist, speed: dist / DASH.dur, dur: DASH.dur, ball: 'none' });
    D.dash = r?.ok ? r.handle : null;
    ctx.emit('cyber:dash', { stage: 'go', at: at(p), from: D.from, to, dir: D.dir, dur: DASH.dur });
    return { ok: true, result: { dist: +dist.toFixed(1) } };
  },
  enter: { settle(ctx) { stopDash(ctx.data, 'dash', 'settle'); ctx.emit('cyber:dash', { stage: 'settle', at: at(ctx.p), from: ctx.data.from }); } },
  end(ctx) { stopDash(ctx.data, 'dash', 'end'); },
});

// ================================================================ B (on ball): TRY ME
function tryCounter(ctx, q, how) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.countered || D.expired || ctx.phase !== 'window' || !validOpp(L, p, q)) return;
  D.countered = true;
  const s = E.stun(q, TRY.stun, { by: p, source: IDS.tryMe, id: STATUS.tryStun, name: 'TRY ME' });
  pl.mods.apply(p, { family: STATUS.tryBoost, by: p, source: STATUS.tryBoost, caps: { 'move.run': { mul: TRY.run }, 'move.ballRun': { mul: TRY.run } }, dur: TRY.boost, name: 'TRY ME', show: true });
  // the dribbles back (one legitimate event: the window closes with it)
  const c = pl.dribble.charges(p);
  if (c && c.n < c.max) pl.dribble.set(p, c.max);
  ctx.emit('cyber:try', { stage: 'counter', at: at(p), victim: q, to: at(q), how, stunned: !!s });
  ctx.next();
}
registerAbility({
  id: IDS.tryMe, name: 'TRY ME', kind: 'base', cooldown: TRY.cooldown, icon: ICONS.tryMe,
  ai: { cat: 'protect', risk: 0.2 },
  desc: 'With the ball: dare them for 4 seconds. A steal at you fails, the stealer is stunned, you speed up and your dribbles come back. If nobody tries, you must pass or shoot.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['arm', 0.08], ['window', TRY.window], ['expire', 0.05]],
  commitAt: 'arm', resolveAt: { phase: 'window', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  overlap: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a refusal window, a stun and a dribble refill', followups: 'none' },
  check(ctx) { cyberRec(ctx.p, ctx.layer); if (!playOf(ctx.layer)) return 'play layer only'; return null; },
  start(ctx) { ctx.emit('cyber:try', { stage: 'arm', at: at(ctx.p), dur: TRY.window, toast: TOAST.tryMe }); },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    // the steals meet a closed door (i-frames: refused, never an ankle) - and the first one at him is the counter
    pl.protect.open(p, PROT.STEAL, { dur: TRY.window, kind: PROT_KIND.IFRAME, source: IDS.tryMe });
    pl.protect.open(p, PROT.STEAL_ABILITY, { dur: TRY.window, kind: PROT_KIND.IFRAME, source: IDS.tryMe });
    ctx.onEnd(() => pl.protect.closeSource?.(p, IDS.tryMe));
    on(ctx, EV.ACT_START, (e) => { if (e.act === ACT.STEAL && p.ball && validOpp(L, p, e.who) && D2(e.who.pos, p.pos) <= TRY.watch) tryCounter(ctx, e.who, 'steal'); });
    on(ctx, EV.STEAL, (e) => { if (e.target === p && e.who) tryCounter(ctx, e.who, 'steal'); });
    on(ctx, 'ability:commit', (e) => { if (e.ab?.ai?.cat === 'steal' && p.ball && validOpp(L, p, e.who) && D2(e.who.pos, p.pos) <= TRY.watch && L.engine.holderOf(e.who) === p) tryCounter(ctx, e.who, 'ability'); });
    ctx.emit('cyber:try', { stage: 'on', at: at(p), dur: TRY.window });
    return { ok: true };
  },
  enter: {
    // nobody tried: the reference's restriction - pass or shoot (no dribble, no running with it) for a moment
    expire(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), R = cyberRec(p, L);
      if (D.countered || !p.ball) return;
      D.expired = true;
      const res = pl.reserve.take({ by: p, who: [p], ball: false, kind: STATUS.tryLock, allow: [ACT.PASS, ACT.SHOOT, ACT.PUMP_FAKE, ACT.LAYUP, ACT.DUNK, ACT.JUMP], allowAbilities: [], cancelOn: ['stun', 'leave', 'dead', 'score'], dur: TRY.lock });
      pl.mods.apply(p, { family: STATUS.tryLock, by: p, source: STATUS.tryLock, caps: { 'move.ballRun': { mul: TRY.lockRun } }, dur: TRY.lock, name: 'PASS OR SHOOT', show: true });
      R.lock = { until: L.now() + TRY.lock, R: res?.ok ? res.R : null };
      ctx.emit('cyber:try', { stage: 'fail', at: at(p), toast: TOAST.tryFail, dur: TRY.lock });
    },
  },
});

// ================================================================ B (off ball): MINE
function stagger(ctx, why, extra = {}) {
  const p = ctx.p, pl = playOf(ctx.layer);
  pl.mods.apply(p, { family: STATUS.mineStagger, by: p, source: STATUS.mineStagger, caps: { 'move.run': { mul: 0.45 } }, dur: MINE.stagger, name: null, show: false });
  ctx.emit('cyber:mine', { stage: 'fail', at: at(p), why, ...extra });
  return { ok: false, reason: why };
}
registerAbility({
  id: IDS.mine, name: 'MINE', kind: 'base', cooldown: MINE.cooldown, icon: ICONS.mine,
  ai: { cat: 'steal', risk: 0.25, dist: MINE.range },
  desc: 'Without the ball: a blur of a dash at an enemy holder within 30 ft and a steal. A steal speeds you up; a holder who is dribbling beats it.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['lock', MINE.lock], ['dash', MINE.range / MINE.speed + 0.1], ['strike', 0.1], ['recover', 0.25]],
  commitAt: 'lock', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a dash and a steal through the protection rules', followups: 'none' },
  check(ctx) {
    cyberRec(ctx.p, ctx.layer);
    if (!playOf(ctx.layer)) return 'play layer only';
    if (busyMove(ctx.p)) return 'busy';
    const t = mineTarget(ctx.layer, ctx.p);
    return t.why || slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = mineTarget(L, p).q || null;
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    D.from = at(p);
    occupy(ctx, [['lock', MINE.lock], ['dash', MINE.range / MINE.speed + 0.1]], { move: 'locked' });
    ctx.emit('cyber:mine', { stage: 'lock', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = D.q;
      if (!q) return;
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = Math.max(0, D2(p.pos, q.pos) - MINE.reach * 0.8);
      const to = ctx.engine.clampToBounds(p.pos.x + u.x * d, p.pos.y + u.y * d, 1);
      if (d > 0.3) { const r = pl.move.dash(p, { to, dist: d, speed: MINE.speed, ball: 'none', face: Math.atan2(u.y, u.x) }); D.dash = r?.ok ? r.handle : null; }
      ctx.emit('cyber:mine', { stage: 'dash', at: at(p), from: D.from, to, victim: q });
    },
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p;
    if (ctx.phase !== 'dash') return;
    if (!D.q || D2(p.pos, D.q.pos) <= MINE.reach || (D.dash && D.dash.done) || (!D.dash && ctx.phaseT > 0.05)) ctx.next();
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    stopDash(D, 'dash', 'strike');
    if (!q || !validOpp(L, p, q) || !q.ball) return stagger(ctx, 'gone');
    const hit = { x: q.pos.x, y: q.pos.y, z: 3.4 };
    if (D2(p.pos, q.pos) > MINE.reach + 1.2) return stagger(ctx, 'short', { to: hit, victim: q });
    if (pl.protect.has(q, PROT.BALL)) return stagger(ctx, 'protected', { to: hit, victim: q });
    const o = pl.protect.stealOutcome(p, q, { ability: true });
    if (o.out === STEAL_OUT.ANKLE) {
      // a dribble beats it: the dribbler's counter (the ankle break of the stealer) - the play layer's own rule
      pl.ankle.trigger(p, q, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: { x: p.pos.x - q.pos.x, y: p.pos.y - q.pos.y }, source: IDS.mine });
      ctx.emit('cyber:mine', { stage: 'fail', at: at(p), why: 'dribble', to: hit, victim: q });
      return { ok: false, reason: 'dribble' };
    }
    if (o.out === STEAL_OUT.REFUSED) return stagger(ctx, 'protected', { to: hit, victim: q });
    const r = pl.ball.transfer(q, p, 'steal');
    if (!r?.ok) return stagger(ctx, r?.reason || 'refused', { to: hit, victim: q });
    pl.mods.apply(p, { family: STATUS.mineBoost, by: p, source: STATUS.mineBoost, caps: { 'move.run': { mul: MINE.run }, 'move.ballRun': { mul: MINE.run } }, dur: MINE.boost, name: 'MINE', show: true });
    ctx.emit('cyber:mine', { stage: 'steal', at: at(p), to: hit, victim: q, dur: MINE.boost });
    return { ok: true, result: { victim: q.name } };
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'end'); },
});

// ================================================================ C (awakened): THE MOON
registerAbility({
  id: IDS.theMoon, name: 'THE MOON', kind: 'ultimate', cooldown: 0, uses: MOON.uses, icon: ICONS.theMoon,
  ai: { cat: 'buff', risk: 0.1 },
  desc: 'Awakened, once: the full transformation - 40 seconds of Psycho with every implant and more speed. Then the crash: a long stun, and every implant is gone.',
  copy: { ok: false, why: "a once-per-Awakening transformation tied to Cyber's Awakening" },
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['brace', MOON.brace], ['build', MOON.build], ['rise', MOON.rise]],
  commitAt: 'brace', resolveAt: { phase: 'rise', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p, R = cyberRec(p, ctx.layer);
    if (!cyberAwake(p)) return TOAST.notAwake;
    if (R.state === 'moon') return 'busy';
    if (busyMove(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    occupy(ctx, [['brace', MOON.brace], ['build', MOON.build]], { move: 'locked' });
    ctx.emit('cyber:moon', { stage: 'brace', at: at(ctx.p), tick: tick(ctx.layer) });
  },
  enter: { build(ctx) { ctx.emit('cyber:moon', { stage: 'build', at: at(ctx.p), dur: MOON.build }); } },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L), R = cyberRec(p, L), t = L.now();
    pl?.mods?.clearBy?.({ by: p, source: STATUS.psycho }, 'the moon');
    R.state = 'moon'; R.t0 = t; R.until = t + MOON.dur; R.warned = false; R.psycho = PSY.max;
    // every implant at once (on top of the ones he has: the record is not changed - the crash takes them all)
    const a2 = IMPLANT.armPrep * IMPLANT.armPrep, r2 = IMPLANT.armRelease * IMPLANT.armRelease, l2 = IMPLANT.legRun * IMPLANT.legRun, b2 = IMPLANT.legBallRun * IMPLANT.legBallRun;
    const own = { a: armsOf(p), l: legsOf(p) };
    const pow = (x, n) => (n >= 2 ? x * x : n === 1 ? x : 1);
    pl?.mods?.apply?.(p, { family: STATUS.moonCaps, by: p, source: STATUS.moonCaps, dur: MOON.dur, name: 'THE MOON', show: true,
      caps: { 'move.run': { mul: (l2 / pow(IMPLANT.legRun, own.l)) * MOON.run }, 'move.ballRun': { mul: (b2 / pow(IMPLANT.legBallRun, own.l)) * MOON.ballRun },
        'shoot.prep': { mul: a2 / pow(IMPLANT.armPrep, own.a) }, 'shoot.release': { mul: r2 / pow(IMPLANT.armRelease, own.a) } } });
    pl?.forms?.set?.(p, { id: STATUS.moon, source: IDS.theMoon, by: p, dur: MOON.dur, name: 'THE MOON', look: MOON.look });
    ctx.emit('cyber:moon', { stage: 'on', at: at(p), dur: MOON.dur });
    return { ok: true, result: { dur: MOON.dur } };
  },
});

// ================================================================ B (awakened): HYPERTHOUGHT
function hyperDunk(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (D.dunked) return;
  D.dunked = true;
  stopDash(D, 'dash', 'dunk');
  // (q14-protect3: the awakened dash-and-dunk is committed - an opponent the freeze missed can't block or steal it with
  // ordinary defence; ability counters still meet it)
  const r = p.ball ? pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: HYPER.dunkRise, hang: HYPER.hang, args: { oop: false, force: true, pose: 'dunkTwoHand' }, protect: protectFinish(ORDINARY_FINISH) }) : { ok: false, reason: 'no ball' };
  D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
  ctx.emit('cyber:hyper', { stage: D.dunk.ok ? 'dunk' : 'kept', at: at(p), why: D.dunk.reason });
}
registerAbility({
  id: IDS.hyperthought, name: 'HYPERTHOUGHT', kind: 'awakened', cooldown: HYPER.cooldown, icon: ICONS.hyperthought,
  ai: { cat: 'buff', risk: 0.1 },
  desc: 'Awakened: time all but stops - every opponent frozen for 4 seconds while you move (you cannot shoot or steal). With the ball held on the opposing court: you dash past the frozen defenders and dunk.',
  copy: { ok: false, why: "an awakened time freeze tied to Cyber's Awakening" },
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['cast', HYPER.cast], ['think', HYPER.freeze], ['out', 0.2]],
  commitAt: 'cast', resolveAt: { phase: 'think', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  overlap: true,
  whiff: 'refund',
  check(ctx) {
    cyberRec(ctx.p, ctx.layer);
    if (!cyberAwake(ctx.p)) return TOAST.notAwake;
    if (!playOf(ctx.layer)?.time) return 'play layer only';
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.v = hyperVariant(ctx.layer, p);
    // (q14-protect3, n42: the cast is the start of a committed awakened move - before the freeze lands at 'think' an
    // ordinary or ability steal can't take the ball out of it; the windows go with the run)
    const src = `${IDS.hyperthought}#prot`;
    pl.protect.open(p, PROT.STEAL, { dur: HYPER.cast + 0.05, source: src });
    pl.protect.open(p, PROT.STEAL_ABILITY, { dur: HYPER.cast + 0.05, source: src });
    ctx.onEnd(() => pl.protect.closeSource(p, src, 'hyperthought end'));
    ctx.emit('cyber:hyper', { stage: 'cast', at: at(p), kind: D.v.kind });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.frozen = [];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q)) continue;
      const e = pl.time.apply(q, { scale: 0, by: p, source: IDS.hyperthought, dur: HYPER.freeze + 0.05, name: 'HYPERTHOUGHT', attack: GUARD_CATS.TIME });
      D.frozen.push({ who: q, at: at(q), ok: !!e });
    }
    ctx.onEnd(() => pl.time.clearBy({ by: p, source: IDS.hyperthought }, 'hyperthought end'));
    // the dunk variant: re-read now (the ball may have moved during the cast)
    let v = hyperVariant(L, p);
    if (v.kind === 'dunk' && v.q !== p) {
      const q = v.q;
      let r = null;
      if (E.sameTeam(q, p)) r = pl.ball.transfer(q, p, 'catch', { force: true, teammate: true });
      else { const o = pl.protect.stealOutcome(p, q, { ability: true }); if (o.out === STEAL_OUT.OPEN && D2(p.pos, q.pos) <= HYPER.dunkR) r = pl.ball.transfer(q, p, 'steal', { force: true }); }
      if (!r?.ok) v = { kind: 'move' };
      else ctx.emit('cyber:hyper', { stage: 'take', at: at(p), from: q, to: at(q) });
    }
    D.kind = v.kind;
    if (D.kind === 'dunk') {
      const h = E.attackHoop(p), c = rimOf(h), u = unit(p.pos.x - c.x, p.pos.y - c.y), spot = E.clampToBounds(c.x + u.x * HYPER.dunkFrom, c.y + u.y * HYPER.dunkFrom, 2);
      const R = pl.reserve.take({ by: p, who: [p], ball: true, kind: IDS.hyperthought, prio: 3, allow: [ACT.DUNK, ACT.JUMP, ACT.LAYUP], allowAbilities: [IDS.hyperthought], cancelOn: ['leave', 'dead'], dur: HYPER.freeze });
      if (R.ok) { D.R = R.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('end'); }); }
      // (the dash to the dunk spot: the ball can't be stolen off it; the dunk carries its own windows - hyperDunk)
      pl.protect.open(p, PROT.STEAL, { dur: HYPER.freeze, source: `${IDS.hyperthought}#prot` });
      pl.protect.open(p, PROT.STEAL_ABILITY, { dur: HYPER.freeze, source: `${IDS.hyperthought}#prot` });
      const d = D2(p.pos, spot);
      if (d > 0.8) { const m = pl.move.dash(p, { to: spot, dist: d, speed: HYPER.dashSpeed, ball: 'carry', face: Math.atan2(-u.y, -u.x) }); D.dash = m?.ok ? m.handle : null; }
      D.spot = spot;
      ctx.emit('cyber:hyper', { stage: 'on', at: at(p), kind: 'dunk', to: spot, frozen: D.frozen, dur: HYPER.freeze });
    } else {
      // the movement-only state: no shot, no steal (a reservation that allows the rest), full speed
      const R = pl.reserve.take({ by: p, who: [p], ball: false, kind: IDS.hyperthought, allow: [ACT.DRIBBLE, ACT.PASS, ACT.JUMP, ACT.REQUEST], allowAbilities: [], cancelOn: ['leave', 'dead'], dur: HYPER.freeze });
      if (R.ok) { D.R = R.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('end'); }); }
      ctx.emit('cyber:hyper', { stage: 'on', at: at(p), kind: 'move', frozen: D.frozen, dur: HYPER.freeze });
    }
    return { ok: true, result: { kind: D.kind, frozen: D.frozen.filter((f) => f.ok).length } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'think' || D.kind !== 'dunk') return;
    if (!D.dunked) { if (!p.ball) { D.dunked = true; ctx.next(); return; } if (!D.dash || D.dash.done || D2(p.pos, D.spot) < 1) hyperDunk(ctx); return; }
    // the dunk is down (or never went): time comes back
    if (!D.dunk?.ok || (!p.move?.dunk && p.grounded && ctx.phaseT > 0.3)) ctx.next();
  },
  enter: {
    out(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (D.R?.state === 'live') D.R.end('out');
      pl?.time?.clearBy?.({ by: p, source: IDS.hyperthought }, 'restored');
      ctx.emit('cyber:hyper', { stage: 'off', at: at(p), kind: D.kind });
    },
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'end'); },
});

// ================================================================ T: Zone SHOCK
registerZone({
  id: IDS.zone, name: 'SHOCK', style: ID, dur: ZONE.dur,
  blurb: 'The Psycho meter drains 1% a second (Cyber), one more dribble, a longer range and a steadier shot.',
  components: [
    { id: 'psycho', kind: 'style', tag: 'ability', text: 'Drains the Psycho Bar 1% per second', needs: { style: ID } },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'An extra dribble' },
    { id: 'shoot', kind: 'general', tag: 'shoot', text: 'Longer shooting range and stronger shooting assist' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    pl?.mods?.apply?.(p, { family: STATUS.zone, by: p, source: IDS.zone, caps: { 'dribble.charges': { add: ZONE.dribble }, 'shoot.range.max': { mul: ZONE.range }, 'shoot.aimAssist': { add: ZONE.assist } }, dur: ctx.left, name: null, show: false });
    ctx.layer.bus.emit('cyber:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  // the Psycho drain: only an athlete with a Cyber record (a Style without the meter: the hook stays idle)
  step(ctx, h) {
    const R = recOf(ctx.p);
    if (!R || R.state !== 'normal' || R.psycho <= 0) return;
    R.psycho = Math.max(0, R.psycho - ZONE.drain * h);
  },
  end(ctx) {
    const p = ctx.p;
    playOf(ctx.layer)?.mods?.clearBy?.({ by: p, source: IDS.zone });
    ctx.layer.bus.emit('cyber:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Awakening: THE BIG LEAGUES
function awakenStart(ctx) {
  const L = ctx.layer, p = ctx.p, pl = playOf(L), R = cyberRec(p, L);
  // the meter back to 0, the implants kept (a Psycho burst in progress ends without its crash)
  if (R.state === 'psycho') { pl?.mods?.clearBy?.({ by: p, source: STATUS.psycho }, 'awaken'); R.state = 'normal'; R.until = 0; }
  if (R.state === 'normal') R.psycho = 0;
  pl?.forms?.set?.(p, { id: STATUS.awake, source: IDS.awaken, by: p, dur: AWAKEN.dur, name: AWAKEN.name, look: AWAKEN.look });
  ctx.emit('cyber:awaken', { stage: 'start', at: at(p), tick: tick(L), implants: { ...R.implants } });
}
function awakenEnd(ctx, why) {
  const p = ctx.p;
  playOf(ctx.layer)?.forms?.end?.(p, STATUS.awake, why || 'end');
  ctx.emit('cyber:awaken', { stage: 'end', at: at(p), why });
}

// ================================================================ the Style
registerStyle({
  id: ID, name: 'CYBER', title: 'The Edgerunner', rarity: 'limited', limited: true,
  desc: 'A cybernetic scorer and thief (Basketball: Zero Cyber). Implants make his shots quicker and his legs faster; he launches the ball from half court, dashes across it, dares you to steal and steals from range - while his Psycho meter climbs.',
  blurb: 'Implant up, launch from half court, dash, dare them to steal and steal from range - mind the Psycho meter.',
  palette: PALETTE,
  passive: null,
  slots: { a1: IDS.implant, a2: { onBall: IDS.projectile, offBall: IDS.dashThrough }, a3: { onBall: IDS.tryMe, offBall: IDS.mine } },
  moves: [['C', 'IMPLANTS'], ['V', 'PROJECTILE (with the ball)'], ['V', 'DASH THROUGH (off the ball)'], ['B', 'TRY ME (with the ball)'], ['B', 'MINE (off the ball)'], ['G', AWAKEN.name], ['C', 'THE MOON'], ['B', 'HYPERTHOUGHT'], ['T', 'SHOCK']],
  zoneInfo: [{ id: IDS.zone, name: 'SHOCK', blurb: 'Psycho drains 1%/s; +1 dribble; longer range, steadier shot.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: {}, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.theMoon, a3: IDS.hyperthought }, cine: IDS.cine,
    check(ctx) {
      const p = ctx.p, R = cyberRec(p, ctx.layer);
      if (p.ball || ctx.layer.now() - R.lastBall < AWAKEN.noBallFor - 1e-9) return TOAST.awakenBall;
      return null;
    },
    start: awakenStart,
    end: awakenEnd,
  },
  // the record and its watchers from the first tick (the Awakening's "no ball for 2 s" reads it)
  onEquip(p, layer) { cyberRec(p, layer); },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): Mine's reach, Projectile's reach from the rim
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.05) dot(p.pos.x + Math.cos(a) * MINE.range, p.pos.y + Math.sin(a) * MINE.range, PALETTE.cyan);
      const h = layer.engine.attackHoop(p);
      if (h) { const c0 = rimOf(h); for (let a = 0; a < Math.PI * 2; a += 0.02) dot(c0.x + Math.cos(a) * PROJ.maxD, c0.y + Math.sin(a) * PROJ.maxD, PALETTE.yellow); }
    },
  },
});

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
