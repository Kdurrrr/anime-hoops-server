// KING - the Basketball King (request 13 section 9; docs/anime/king.md; evidence docs/research/bbz-styles4-king.md).
// Gameplay only: registers the Style, its abilities, its Zone and its live Awakening on import, headless-safe (no DOM,
// no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js) on the page.
//
//   C  (on ball)  king.noLookPass  NO LOOK PASS: he looks away (the false cue) and fires a PROTECTED pass to the
//                                  teammate he means; that teammate, catching it near the three-point line, shoots at
//                                  once - from King's own half with an 80% make (one seeded roll), else his own odds
//   C  (off ball) king.flop        FLOP: a braced stance for a moment; an opponent who runs straight into him falls,
//                                  King falls back with a skid - and if the runner had the ball, it is King's. Nobody
//                                  runs into him: he is stunned for a second
//   V             king.selfAlley   SELF ALLEY: inside the arc, the drive, the toss up at the rim (the REAL ball, his
//                                  alone while it flies: play.aerial.selfPass), the leap, the catch, the dunk. Ordinary
//                                  blocks count only from the SIDE (front and rear refused); ability blocks still can
//   G             THE KING         the Awakening (needs the ball; the live cinematic king.theKing)
//   C  (awakened) king.turnover    TURNOVER (once): the enemy handler on King's side is locked down, the ball pops out
//                                  to King's teammate (or King), King sprints the court, gets it back and dunks
//   B  (awakened) king.kingsBlock  KING'S BLOCK (once): an opponent dunking inside the arc: the chase-down from behind
//                                  (the moment stretched: play.time on the dunker), the swat - the ball is King's, the
//                                  dunker ragdolled, no basket
//   T             king.majestic    MAJESTIC: a wider block reach, much faster passes, and his jump blocks reach dunks
//                                  made unblockable only against ORDINARY blocks (a compatibility category, not a
//                                  blanket: cinematic / ability-proof dunks stay out of reach)
// Every outcome is decided here in sim code (play.ball, play.pass, play.reserve, play.aerial, play.time, the shared
// finish); every one emits 'king:*' bus events with exact positions; fx / sfx / cine / live only draw them.
// Determinism: the one roll (the No Look Pass make) is ctx.rng's (the ability's own seeded stream); sim time only.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PASS_CAT } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, NOLOOK, FLOP, ALLEY, AWAKEN, TURNOVER, KBLOCK, MAJESTIC } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot } from './play.js';
import { unit, D2, spot, rimOf, rimDist } from './court.js';
import { trackRims, rimmedSince, noLookMate, forceSpot, enemyHolder, flopContact, turnoverTarget, blockTarget, alleyApex } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const bat = (b) => ({ x: b.x, y: b.y, z: b.z });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `king.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
const FINISH_ACTS = [ACT.SHOOT, ACT.LAYUP, ACT.DUNK];
const inVol = (v, b) => !!v && !!b && Math.hypot(b.x - v.x, b.y - v.y) <= v.r && b.z >= v.z0 && b.z <= v.z1;
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }

// the attacks this kit makes against other athletes' protections (play.guard)
registerAttack('king.flop', { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
registerAttack('king.turnover', { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
registerAttack('king.kingsBlock', { family: 'block', against: [PROT.BLOCK_ABILITY, PROT.BALL, PROT.CINE, GUARD_CATS.BLOCK_ENHANCED, GUARD_CATS.TIME] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

// one 'score' event per run when its own dunk scores (the shared scoring decided it; this only reports it)
function watchScore(ctx, type) {
  const p = ctx.p, D = ctx.data;
  if (D.offScore) return;
  D.offScore = on(ctx, SHOOT_EV.SCORED, (e) => {
    if ((e.who || e.rec?.by) !== p || D.scored) return;
    D.scored = true;
    ctx.emit(type, { stage: 'score', at: at(p), points: e.rec?.matchPts ?? e.rec?.pts ?? null, eid: D.eid });
  });
}
// the dunk run started from an ability: the phase ends when the shared dunk action is over (made, blocked, lost)
function dunkDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (!pl || !D.started || D.over) return;
  if (now(ctx) - D.t1 > 0.05 && !pl.actions.is(ctx.p, ACT.DUNK)) { D.over = true; ctx.next(); }
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
function dash(ctx, to, { speed, dur, face, plant = false, fullCourt = false, margin = 1 }) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, margin), d = D2(c, p.pos);
  stopLeg(ctx, 'dash');
  if (d < 0.15) return c;
  const sp = speed ?? d / Math.max(0.05, dur);
  const r = pl.move.dash(p, { to: c, speed: sp, ball: 'carry', face, plant, fullCourt, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
// a block this kit resolves itself (Self Alley's side rule, Majestic's reach): the dunker's ball knocked loose away
// from the blocker exactly as the shared block does (parity block.pop), his finish ended, EV.BLOCK announced
export function forceBlock(pl, blocker, dunker, { source, ability = false }) {
  const b = dunker.ball;
  if (!b) return false;
  const pop = pl.P('block.pop');
  let dx = b.x - blocker.pos.x, dy = b.y - blocker.pos.y, l = Math.hypot(dx, dy);
  if (l < 1e-6) { dx = Math.cos(blocker.facing ?? 0); dy = Math.sin(blocker.facing ?? 0); l = 1; }
  const at0 = bat(b), side = pl.block.dunkSide(dunker, blocker);
  const r = pl.ball.loose(dunker, { by: blocker, why: 'block', vel: { vx: (dx / l) * pop.back, vy: (dy / l) * pop.back, vz: pop.up } });
  if (!r?.ok) return false;
  for (const run of [...(dunker.play?.runs || [])]) if (FINISH_ACTS.includes(run.id) && !run.done) pl.actions.end(dunker, 'blocked', run.id);
  pl.emit(EV.BLOCK, { who: blocker, shooter: dunker, kind: 'dunk', side, ability, outcome: 'loose', at: at0, source, held: true });
  return { side, at: at0 };
}

// ================================================================ C (on ball): NO LOOK PASS
registerAbility({
  id: 'king.noLookPass', name: 'NO LOOK PASS', kind: 'base', cooldown: NOLOOK.cooldown, icon: ICONS.noLook,
  ai: { cat: 'pass', risk: 0.1, dist: 60 },
  desc: 'Look one way, pass the other: a protected pass to the teammate you mean. Caught near the three-point line, he shoots at once - from your own half, 8 in 10 go in.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['look', NOLOOK.look], ['release', 0.04], ['recover', NOLOOK.recover]],
  commitAt: 'look', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a protected pass to the borrower\'s teammate (the forced shot included)', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move?.shot) return 'shooting';
    if (!noLookMate(p, ctx.engine, ctx.layer, ctx.intent?.to)) return NOLOOK.toastNone;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'noLookPass'); D.from = at(p);
    D.to = noLookMate(p, E, ctx.layer, ctx.intent?.to);
    D.ownHalf = !spot(p, E)?.front;
    // the false cue: his body and head turn AWAY from the receiver (to the far side), the arm comes across
    const a = Math.atan2(D.to.pos.y - p.pos.y, D.to.pos.x - p.pos.x), side = (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
    D.look = a + side * Math.PI * 0.62;
    faceBody(p, D.look);
    occupy(ctx, [['look', NOLOOK.look], ['release', 0.04]], { move: 'locked' });
    ctx.emit('king:noLookPass', { stage: 'look', at: D.from, to: D.to, toAt: at(D.to), look: D.look, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const to = noLookMate(p, E, ctx.layer, D.to);
    if (!to) return { ok: false, reason: NOLOOK.toastNone };
    // the roll is made now, on the ability's own stream, whether or not the catch qualifies (the stream advances the
    // same on every machine)
    const roll = ctx.rng.next();
    D.make = D.ownHalf && roll < NOLOOK.makeOwnHalf;
    const r = pl.pass.throw(p, { to, category: PASS_CAT.PROTECTED, speed: NOLOOK.speed, style: 'nolook' });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    ctx.emit('king:noLookPass', { stage: 'release', at: at(p), to, toAt: at(to), ball: r.ball ? bat(r.ball) : null, eid: D.eid });
    forcedShot(ctx, to);
    return { ok: true, result: { to: to.name, ownHalf: D.ownHalf, make: D.make } };
  },
});
// the catch near the three-point line: the receiver shoots at once (outlives the run: a long pass lands after it)
function forcedShot(ctx, q) {
  const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), bus = ctx.bus, t0 = now(ctx), eid = D.eid, make = D.make;
  let done = false;
  const off = bus.on(EV.PASS_CATCH, (e) => {
    if (done) return;
    if (now(ctx) - t0 > NOLOOK.forceWindow + 1e-9) { done = true; off(); return; }
    if (e.from !== p) return;
    done = true; off();
    if (e.who !== q || !q.ball) return;
    if (!forceSpot(q, E, { min: NOLOOK.forceMin, max: NOLOOK.forceMax })) { ctx.layer.bus.emit('king:noLookPass', { who: p, stage: 'catch', at: at(q), shooter: q, forced: false, eid }); return; }
    // (a beat after the catch, so the catch action closes first; the shooter is held to that one shot)
    E.after(0.06, () => {
      if (!q.ball || q.down || !pl || pl.disposed) return;
      for (const run of [...(q.play?.runs || [])]) if (!run.done && (run.id === ACT.CATCH || run.id === ACT.DRIBBLE)) pl.actions.end(q, 'forced', run.id);
      const h = E.attackHoop(q);
      const r = assistedShot(ctx, q, { hoop: h, assist: make ? 1 : 0, dur: NOLOOK.sureDur, source: 'king.noLookPass' });
      ctx.layer.bus.emit('king:noLookPass', { who: p, stage: 'force', at: at(q), shooter: q, make, ok: !!(r?.ok || r?.buffered), why: r?.reason || null, eid });
    });
  });
  E.after(NOLOOK.forceWindow + 0.05, () => { if (!done) { done = true; off(); } });
}

// ================================================================ C (off ball): FLOP
registerAbility({
  id: 'king.flop', name: 'FLOP', kind: 'base', cooldown: FLOP.cooldown, icon: ICONS.flop,
  ai: { cat: 'steal', risk: 0.35, dist: 10 },
  desc: 'Off the ball, plant and brace for a moment. If an opponent runs straight into you, you both go down - and if he had the ball, it is yours. Nobody comes: you are stunned for a second.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['set', FLOP.set], ['window', FLOP.window], ['after', 0.6]],
  commitAt: 'set', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the borrower braces and flops', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (!enemyHolder(ctx.p, ctx.engine)) return FLOP.toastNone;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, H = enemyHolder(p, ctx.engine);
    D.eid = eidOf(ctx, 'flop'); D.from = at(p);
    occupy(ctx, [['set', FLOP.set], ['window', FLOP.window]], { move: 'locked' });
    if (H) faceBody(p, Math.atan2(H.pos.y - p.pos.y, H.pos.x - p.pos.x));
    ctx.emit('king:flop', { stage: 'set', at: D.from, holder: H, eid: D.eid });
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'window' || D.hit) return;
    const q = flopContact(ctx.p, ctx.engine);
    if (!q) return;
    D.hit = q;
    flopFall(ctx, q);
    ctx.next();
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    release(ctx, 'over');
    if (D.hit) return { ok: true, result: { victim: D.hit.name, stole: !!D.stole } };
    // nobody ran into him: the flop is for nothing, and it costs him
    ctx.engine.stun(p, FLOP.failStun, { by: p, source: ctx.ab.id, name: 'FLOPPED' });
    ctx.emit('king:flop', { stage: 'fail', at: at(p), eid: D.eid });
    return { ok: false, reason: 'no contact' };
  },
});
function flopFall(ctx, q) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
  const u = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), hadBall = !!q.ball;
  // the ball first (King still on his feet): the runner's ball is his - through the guard (a protected ball stays)
  if (hadBall && guardOpen(pl, q, 'king.flop', p)) { const r = pl.ball.transfer(q, p, 'steal'); D.stole = !!r?.ok; D.why = r?.ok ? null : r?.reason || 'refused'; }
  else if (hadBall) D.why = 'protected';
  // King's exaggerated fall: a skid straight back (the body), the fall itself drawn (a cosmetic ragdoll: no lock)
  dash(ctx, { x: p.pos.x + u.x * FLOP.skid, y: p.pos.y + u.y * FLOP.skid }, { dur: 0.22, face: Math.atan2(-u.y, -u.x), plant: true });
  pl.ragdoll.hit(p, { by: q, tier: 'light', dir: u, cosmetic: true, dur: FLOP.fall });
  // the runner goes down where he ran (a short stumble to the floor; knockback immunity resists it)
  const to = E.clampToBounds(q.pos.x + u.x * 1.2, q.pos.y + u.y * 1.2, 1);
  const rv = pl.ragdoll.hit(q, { by: p, tier: FLOP.victimTier, dir: u, to });
  ctx.emit('king:flop', { stage: 'contact', at: at(p), victim: q, victimAt: at(q), dir: u, stole: !!D.stole, fell: !!rv?.ok, why: D.why || null, eid: D.eid });
}

// ================================================================ V: SELF ALLEY
registerAbility({
  id: 'king.selfAlley', name: 'SELF ALLEY', kind: 'base', cooldown: ALLEY.cooldown, icon: ICONS.selfAlley,
  ai: { cat: 'score', risk: 0.25, dist: ALLEY.maxD },
  desc: 'Inside the arc: drive, throw it up at the rim, go get it and dunk it. Only a block from the side can stop it.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['drive', ALLEY.drive], ['toss', 0.04], ['air', 2.6]],
  commitAt: 'drive', resolveAt: { phase: 'toss', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: the borrower\'s own toss, catch and dunk', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const s = spot(p, E);
    if (!s || !s.front || s.three || s.D > ALLEY.maxD) return ALLEY.toast;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'selfAlley'); D.from = at(p); D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop), d = D2(p.pos, c), F = unit(c.x - p.pos.x, c.y - p.pos.y), ang = Math.atan2(F.y, F.x);
    occupy(ctx, [['drive', ALLEY.drive]], { move: 'locked' });
    faceBody(p, ang);
    // the drive: in to the launch spot (from closer, he tosses where he is)
    if (d > ALLEY.launchD + 0.3) { const L = { x: c.x - F.x * ALLEY.launchD, y: c.y - F.y * ALLEY.launchD }; dash(ctx, L, { speed: Math.min(ALLEY.driveMax, (d - ALLEY.launchD) / ALLEY.drive), face: ang }); }
    ctx.emit('king:selfAlley', { stage: 'drive', at: D.from, hoop: D.hoop, dir: F, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'toss');
    release(ctx, 'toss');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const A = alleyApex(p, D.hoop), b = p.ball, z0 = Math.max(ALLEY.handZ, b.z ?? ALLEY.handZ);
    const vz = Math.sqrt(2 * G * Math.max(1, A.z - z0)), tA = vz / G;
    const vel = { vx: (A.x - b.x) / tA, vy: (A.y - b.y) / tA, vz };
    // (request 14: the toss is EXPOSED - "most blocking abilities can block it at the moment King throws the ball":
    // while it flies to the catch any block may tip it, judged by play.contest; the ball is protected after the catch)
    const sp = pl.aerial.selfPass(p, { vel, kind: 'king.selfAlley', source: ctx.ab.id, expose: true,
      catch: { zMin: ALLEY.catchZMin, zMax: ALLEY.catchZMax, r: ALLEY.catchR, window: ALLEY.window, delay: Math.max(0.1, tA * ALLEY.catchAt), descending: false },
      onCatch: (e) => alleyCatch(ctx, e), onMiss: (why) => { ctx.data.missed = why || 'missed'; } });
    if (!sp?.ok) return { ok: false, reason: sp?.reason || 'no toss' };
    D.t0 = now(ctx); D.apex = A;
    D.leapAt = D.t0 + Math.max(0, tA - Math.sqrt((2 * ALLEY.leap) / G) - 0.02);
    on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && !D.rimmed) { D.rimmed = true; ctx.emit('king:selfAlley', { stage: 'rim', at: at(p), hoop: D.hoop, ok: !!e.ok, eid: D.eid }); } });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit('king:selfAlley', { stage: 'blocked', at: e.at || at(p), by: e.who, side: e.side || null, eid: D.eid }); } });
    watchScore(ctx, 'king:selfAlley');
    ctx.emit('king:selfAlley', { stage: 'toss', at: at(p), apex: A, vel, t: tA, eid: D.eid });
    return { ok: true, result: { apexT: +tA.toFixed(3) } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'air' || !pl) return;
    if (D.started) { sideRule(ctx); dunkDone(ctx); return; }
    if (D.over) return;
    if (!D.rise && now(ctx) >= D.leapAt - 1e-9) {
      const up = Math.sqrt((2 * ALLEY.leap) / G), d = D2(p.pos, D.apex);
      D.rise = pl.aerial.rise(p, { height: ALLEY.leap, hang: ALLEY.hang, toward: { x: D.apex.x, y: D.apex.y }, speed: d / Math.max(0.2, up), source: ctx.ab.id });
      ctx.emit('king:selfAlley', { stage: 'leap', at: at(p), toward: D.apex, eid: D.eid });
    }
    if (D.missed || (D.rise && now(ctx) - D.leapAt > 0.2 && p.grounded !== false && !D.caught)) {
      D.over = true;
      ctx.emit('king:selfAlley', { stage: 'miss', at: at(p), why: D.missed || 'landed', eid: D.eid });
      ctx.next();
    }
  },
  end(ctx) { ctx.data.rise?.stop?.('end'); stopLeg(ctx, 'end'); },
});
function alleyCatch(ctx, e) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (ctx.run?.done || D.caught) return;
  D.caught = true; D.rise?.stop?.('caught');
  // ordinary jump blocks are refused from the catch on (request 14: no longer during the toss) - the side rule below
  // lets the side band through
  pl.block.unblockable(p, { by: 'ordinary', dur: ALLEY.unblockDur + 1, source: 'king.selfAlley' });
  ctx.emit('king:selfAlley', { stage: 'catch', at: e.at ? bat(e.at) : at(p), z: p.z || 0, eid: D.eid });
  const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: 0.22, hang: ALLEY.hang, args: { force: true } });
  if (r?.ok || r?.buffered) { D.started = true; D.t1 = now(ctx); ctx.emit('king:selfAlley', { stage: 'dunk', at: at(p), hoop: D.hoop, eid: D.eid }); }
  else { D.over = true; ctx.emit('king:selfAlley', { stage: 'kept', at: at(p), why: r?.reason || 'no dunk', eid: D.eid }); }
}
// the side rule (community: "blockable only from the side"): an opponent whose jump's reach holds the ball, standing
// in the side band of King's heading (parity block.dunk; the shared dunk's own geometry), blocks it - front and rear
// don't (the ordinary block system is refused for this move; this is the only ordinary block that counts)
function sideRule(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
  if (D.rimmed || D.blocked || !p.ball || !pl.actions.is(p, ACT.DUNK)) return;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const v = pl.block.reachVolume(q);
    if (!v || !inVol(v, p.ball) || pl.block.dunkSide(p, q) !== 'side') continue;
    const r = forceBlock(pl, q, p, { source: 'king.selfAlley.side' });
    if (r) { D.blocked = true; ctx.emit('king:selfAlley', { stage: 'blocked', at: r.at, by: q, side: 'side', eid: D.eid }); return; }
  }
}

// ================================================================ awakened C: TURNOVER (once)
const mateFor = (p, E) => {
  let best = null, bd = Infinity;
  for (const q of E.teammatesOf(p)) { if (!E.inPlay(q) || q.down || q.ball) continue; const d = D2(q.pos, p.pos); if (d < bd) { bd = d; best = q; } }
  return best;
};
registerAbility({
  id: 'king.turnover', name: 'TURNOVER', kind: 'awakened', cooldown: 0, uses: TURNOVER.uses, icon: ICONS.turnover,
  ai: { cat: 'steal', risk: 0.15, dist: TURNOVER.range },
  desc: 'Once per Awakening, on your side of the court: lock the ball handler down, the ball pops out, and you run the floor for the dunk.',
  requires: { ball: 'any', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['lock', TURNOVER.lock], ['strip', TURNOVER.strip], ['run', TURNOVER.runMax + 0.5], ['dunk', 2.6]],
  commitAt: 'lock', resolveAt: { phase: 'strip', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening sequence tied to King\'s Awakening' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = turnoverTarget(ctx.p, ctx.engine);
    if (T.why) return T.why;
    if (!guardOpen(pl, T.q, 'king.turnover', ctx.p)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, q = turnoverTarget(p, E).q;
    D.eid = eidOf(ctx, 'turnover'); D.q = q; D.from = at(p); D.hoop = E.attackHoop(p);
    D.mate = q ? mateFor(p, E) : null;
    const total = TURNOVER.lock + TURNOVER.strip + TURNOVER.runMax + 0.8;
    occupy(ctx, [['lock', TURNOVER.lock]], { move: 'locked' });
    const who = [p, q, D.mate].filter(Boolean);
    const r = q ? pl.reserve.take({ by: p, who, ball: true, kind: 'king.turnover', prio: 3, allow: [ACT.CATCH], cancelOn: ['leave', 'dead'], stunOk: who, dur: total }) : { ok: false, reason: 'no target' };
    if (!r.ok) { D.fail = r.reason || 'reserved'; ctx.emit('king:turnover', { stage: 'refused', at: D.from, why: D.fail, eid: D.eid }); return; }
    D.R = r.R;
    ctx.onEnd(() => { if (D.R?.state === 'live') D.R.cancel('ended'); });
    // locked down: the handler's input held neutral by the reservation (his controller is untouched)
    D.R.steer?.(q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    if (D.mate) D.R.steer?.(D.mate, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    ctx.emit('king:turnover', { stage: 'lock', at: D.from, victim: q, victimAt: at(q), mate: D.mate, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q, E = ctx.engine;
    release(ctx, 'strip');
    if (D.fail) return { ok: false, reason: D.fail };
    if (!D.R || D.R.state !== 'live' || !q?.ball) return { ok: false, reason: 'ball gone' };
    // the fumble: the pass he was making pops loose to King's teammate (or to King himself)
    const dest = D.mate && !D.mate.ball && !D.mate.down ? D.mate : p;
    const r = D.R.transfer(q, dest, 'steal');
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    D.R.steer?.(q, null);
    ctx.emit('king:turnover', { stage: 'strip', at: at(q), victim: q, to: dest, toAt: at(dest), eid: D.eid });
    // the run up the floor
    const c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y), ang = Math.atan2(F.y, F.x);
    const P = { x: c.x - F.x * TURNOVER.stopD, y: c.y - F.y * TURNOVER.stopD };
    dash(ctx, P, { speed: TURNOVER.runSpeed, face: ang, fullCourt: true });
    D.tRun = now(ctx);
    ctx.emit('king:turnover', { stage: 'run', at: at(p), to: P, dir: F, eid: D.eid });
    return { ok: true, result: { victim: q.name, via: dest === p ? 'king' : 'mate' } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (D.fail || !pl) return;
    if (ctx.phase === 'run') {
      const m = D.mate;
      if (m && m.ball && !D.passed && now(ctx) - D.tRun >= TURNOVER.passAt - 1e-9 && D.R?.state === 'live') {
        D.passed = true;
        const r = D.R.throw(m, { to: p, category: PASS_CAT.CINEMATIC, speed: TURNOVER.passSpeed, style: 'turnover' });
        ctx.emit('king:turnover', { stage: 'giveBack', at: at(m), from: m, ok: !!r?.ok, eid: D.eid });
        if (m) D.R.steer?.(m, null);
      }
      const near = rimDist(p, ctx.engine) <= TURNOVER.stopD + 0.8, legDone = !D.leg || D.leg.done;
      if (p.ball && (near || legDone)) { ctx.next(); return; }
      if (ctx.phaseT > TURNOVER.runMax + 0.4) { D.over = true; ctx.emit('king:turnover', { stage: 'kept', at: at(p), why: p.ball ? 'time' : 'no ball', eid: D.eid }); ctx.next(); }
      return;
    }
    if (ctx.phase === 'dunk') dunkDone(ctx);
  },
  enter: {
    dunk(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx, 'dunk');
      if (D.fail || D.over || !p.ball) { D.over = true; ctx.next(); return; }
      if (D.R?.state === 'live') D.R.end('dunk');
      pl.block.unblockable(p, { by: 'ordinary', dur: TURNOVER.unblockDur, source: 'king.turnover' });
      on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('king:turnover', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
      watchScore(ctx, 'king:turnover');
      const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: TURNOVER.dunkRise, hang: TURNOVER.dunkHang, args: { force: true } });
      if (!r?.ok && !r?.buffered) { D.over = true; ctx.emit('king:turnover', { stage: 'kept', at: at(p), why: r?.reason || 'no dunk', eid: D.eid }); ctx.next(); return; }
      D.started = true; D.t1 = now(ctx);
      ctx.emit('king:turnover', { stage: 'dunk', at: at(p), hoop: D.hoop, eid: D.eid });
    },
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened B: KING'S BLOCK (once)
registerAbility({
  id: 'king.kingsBlock', name: "KING'S BLOCK", kind: 'awakened', cooldown: 0, uses: KBLOCK.uses, icon: ICONS.kingsBlock,
  ai: { cat: 'block', risk: 0.2, dist: KBLOCK.range },
  desc: 'Once per Awakening: an opponent dunking inside the arc - chase him down, swat it, take the ball. He goes down; no basket.',
  requires: { ball: 'none', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['close', KBLOCK.close], ['swat', KBLOCK.swat], ['land', KBLOCK.land + 0.6]],
  commitAt: 'close', resolveAt: { phase: 'swat', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening block tied to King\'s Awakening' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const q = blockTarget(ctx.p, ctx.engine, ctx.layer);
    if (!q) return KBLOCK.toast;
    if (!guardOpen(pl, q, 'king.kingsBlock', ctx.p)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = blockTarget(p, ctx.engine, ctx.layer);
    D.eid = eidOf(ctx, 'kingsBlock'); D.q = q; D.from = at(p); D.t0 = now(ctx);
    occupy(ctx, [['close', KBLOCK.close], ['swat', KBLOCK.swat]], { move: 'locked' });
    // the moment stretches for the dunker (guarded: a time-proof dunker just keeps going)
    D.slow = pl.time.apply(q, { scale: KBLOCK.slow, by: p, source: ctx.ab.id, dur: KBLOCK.close + KBLOCK.swat + 0.02, attack: 'king.kingsBlock', name: 'KING' });
    // the chase-down: a burst to just behind him
    const h = q.facing ?? Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x), B = { x: q.pos.x - Math.cos(h) * KBLOCK.behind, y: q.pos.y - Math.sin(h) * KBLOCK.behind };
    const d = D2(p.pos, B), ang = Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x);
    dash(ctx, B, { speed: Math.min(KBLOCK.closeMax, d / KBLOCK.close), face: ang, plant: true });
    ctx.emit('king:kingsBlock', { stage: 'close', at: D.from, victim: q, victimAt: at(q), to: B, slowed: !!D.slow, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = D.q;
    stopLeg(ctx, 'swat');
    const live = q && pl.actions.is(q, ACT.DUNK) && q.ball && !rimmedSince(q, D.t0);
    if (!live) { ctx.emit('king:kingsBlock', { stage: 'whiff', at: at(p), victim: q, eid: D.eid }); return { ok: false, reason: 'too late' }; }
    if (!guardOpen(pl, q, 'king.kingsBlock', p)) { ctx.emit('king:kingsBlock', { stage: 'whiff', at: at(p), victim: q, why: 'protected', eid: D.eid }); return { ok: false, reason: 'protected' }; }
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    D.rise = pl.aerial.rise(p, { height: KBLOCK.rise, hang: 0.08, toward: { x: q.pos.x, y: q.pos.y }, speed: 4, source: ctx.ab.id });
    const ballAt = bat(q.ball), side = pl.block.dunkSide(q, p);
    // the swat: the ball is King's (a capture), his dunk is over (no basket)
    let r = pl.ball.transfer(q, p, 'block', { force: true });
    let outcome = 'capture';
    if (!r?.ok) { const fb = forceBlock(pl, p, q, { source: 'king.kingsBlock', ability: true }); if (!fb) return { ok: false, reason: r?.reason || 'refused' }; outcome = 'loose'; r = { ok: true }; }
    else {
      for (const run of [...(q.play?.runs || [])]) if (FINISH_ACTS.includes(run.id) && !run.done) pl.actions.end(q, 'blocked', run.id);
      pl.emit(EV.BLOCK, { who: p, shooter: q, kind: 'dunk', side, ability: true, outcome, at: ballAt, source: 'king.kingsBlock', held: true });
    }
    D.slow?.end?.('swat');
    // the dunker goes down, pushed away from King
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), to = ctx.engine.clampToBounds(q.pos.x + u.x * KBLOCK.victimPush, q.pos.y + u.y * KBLOCK.victimPush, 1);
    const rv = pl.ragdoll.hit(q, { by: p, tier: KBLOCK.victimTier, dir: u, to });
    ctx.emit('king:kingsBlock', { stage: 'swat', at: at(p), ball: ballAt, victim: q, victimAt: at(q), dir: u, outcome, fell: !!rv?.ok, side, eid: D.eid });
    return { ok: true, result: { victim: q.name, outcome } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase === 'land' && !D.landed && ctx.phaseT > 0.05 && p.grounded !== false) { D.landed = true; ctx.emit('king:kingsBlock', { stage: 'land', at: at(p), ball: !!p.ball, eid: D.eid }); ctx.next(); }
  },
  end(ctx) { const D = ctx.data; D.rise?.stop?.('end'); stopLeg(ctx, 'end'); },
});

// ================================================================ T: Zone MAJESTIC
export const MAJESTIC_STATUS = 'king.majestic.body';
// a dunk his jump may reach under Majestic: protected against ORDINARY blocks, and not against Majestic itself - no
// ability-block window that leaves Majestic out of its counters, no ball / cinematic protection (q14-protect3: the one
// decision, play.contest, asked as Majestic's block; Real Basketball lists Majestic among its counters)
function ordinaryProof(pl, q, by = null) {
  if (!pl.protect.has(q, PROT.BLOCK)) return false;
  if (pl.contest?.preview) return pl.contest.preview('block', { defender: by, target: q, ability: true, counter: 'king.majestic' }).out !== 'refused';
  const has = (c) => pl.protect.has(q, c);
  return !has(PROT.BLOCK_ABILITY) && !has(PROT.BALL) && !has(PROT.CINE);
}
registerZone({
  id: 'king.majestic', name: 'MAJESTIC', style: ID, dur: MAJESTIC.dur,
  blurb: 'A wider block reach, much faster passes, and your jump blocks reach dunks other blockers can\'t.',
  components: [
    { id: 'reach', kind: 'general', tag: 'defense', text: 'Increased block range' },
    { id: 'pass', kind: 'general', tag: 'passing', text: 'Much faster passes' },
    { id: 'unblockable', kind: 'general', tag: 'defense', text: 'Your jump blocks reach dunks made unblockable to ordinary blocks' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.apply(p, { id: MAJESTIC_STATUS, name: 'MAJESTIC', cat: 'buff', family: 'king.majestic', source: 'king.majestic', by: p, dur: ctx.left,
      caps: { 'pp.block.r': { mul: MAJESTIC.blockR }, 'pp.pass.speed': { mul: MAJESTIC.passSpeed } } });
    refreshMods(pl, p);
    ctx.data.jumps = new WeakSet();
    ctx.emit('king:majestic', { stage: 'on', at: at(p) });
  },
  step(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
    if (!pl || p.grounded !== false) return;
    const v = pl.block.reachVolume(p);
    if (!v) return;
    const jump = p.play?.runs?.find((r) => r.id === ACT.JUMP && !r.done);
    if (!jump || ctx.data.jumps.has(jump)) return;
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q) || !q.ball || !pl.actions.is(q, ACT.DUNK) || !ordinaryProof(pl, q, p)) continue;
      const run = q.play?.runs?.find((r) => r.id === ACT.DUNK && !r.done);
      if (run && rimmedSince(q, run.t0)) continue;
      if (!inVol(v, q.ball) || pl.block.dunkSide(q, p) === 'rear') continue;
      const r = forceBlock(pl, p, q, { source: 'king.majestic' });
      if (r) { ctx.data.jumps.add(jump); ctx.emit('king:majestic', { stage: 'block', at: r.at, victim: q }); return; }
    }
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.layer.status.remove(p, MAJESTIC_STATUS, 'zone end');
    refreshMods(pl, p);
    ctx.emit('king:majestic', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'KING', title: 'The Basketball King', rarity: 'limited', limited: true,
  desc: 'Point forward (Basketball: Zero, King). Force and control: passes nobody sees coming, a lob to himself, and the chase-down block.',
  blurb: 'No-look passes that force the shot, a flop that takes the ball, a self alley-oop only the side can stop.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'king.noLookPass', offBall: 'king.flop' }, a2: 'king.selfAlley' },
  moves: [['C', 'NO LOOK PASS (with the ball)'], ['C', 'FLOP (without)'], ['V', 'SELF ALLEY'], ['G', AWAKEN.name],
    ['C', 'TURNOVER (awakened)'], ['B', "KING'S BLOCK (awakened)"], ['T', 'MAJESTIC']],
  zoneInfo: [{ id: 'king.majestic', name: 'MAJESTIC', blurb: 'Wider blocks, faster passes, blocks that reach unblockable dunks.' }],
  zones: ['king.majestic'],
  awakening: {
    id: 'king.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'king.turnover', a2: 'king.selfAlley', a3: 'king.kingsBlock' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('king:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('king:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  onEquip(p, layer) { trackRims(layer); },
  ai: AI,
});
registerLiveScript(LIVE, [AWAKEN.cine]);

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
export { noLookMate, flopContact, turnoverTarget, blockTarget };
void PALETTE;
