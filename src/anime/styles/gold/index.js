// GOLD - the Streetball Demon (directive 10 §8; docs/anime/gold.md). Gameplay only: registers the Style, its
// abilities, its chain and its Zone on import, headless-safe (no DOM, no canvas). install(anime) loads the
// presentation (fx.js, sfx.js, cine.js) on the page. Reference: the 2026-07-04 rework.
//
//   C              gold.streetDribble  STREET DRIBBLE: two crossovers and a spin (dribble frames); real nearby
//                                      opponents fall on the spin; works with nobody there. Opens the chain:
//   C (follow-up)  gold.elbowPass      ELBOW PASS: a very fast PROTECTED pass to the nearest teammate (no aiming),
//                                      tracked as one transaction (play.link) with its pass id
//   C (follow-up)  gold.forcePass      RETURN PASS: THAT receiver, still holding THAT ball, passes it straight back
//                                      (a forced, reserved return: L.returnPass). The chain's 75 s go on C at its end
//   V (ball)       gold.needlePass     NEEDLE PASS: a narrow, fast PROTECTED pass; one nearby opponent may fall (never
//                                      needed); the receiver runs x1.2 for 5 s (play.mods family 'speed': refreshed)
//   V (no ball)    gold.pressure       PRESSURE: close on the enemy handler; his dribble counters it; a success
//                                      knocks the ball LOOSE (never into Gold's hands) and opens:
//   V (follow-up)  gold.catch          CATCH: a recovery dash to the loose ball through the loose-ball system
//   G              ON A DIFFERENT LEVEL the Awakening (ball required; cine gold.differentLevel) - opens:
//   C (awakened)   gold.chainHandles   CHAIN HANDLES: ~3.5 s of dribble segments chosen from the stick, steal-proof
//                                      (dribble frames); C turns into DRIVE (stick to the basket / sideways / none) or
//                                      FAKE DRIVE (stick away from it) while it runs
//   C (branch)     gold.drive          DRIVE: side-to-side advance, nearby opponents stunned once each; near the rim
//                                      the shared contact dunk (dunk.source 'gold.drive')
//   C (branch)     gold.fakeDrive      FAKE DRIVE: forward feint, snatchback toward the arc, the defender who bit
//                                      falls, the universal jump shot (its own odds: never a guaranteed three)
//   V (awakened)   gold.goldenEye      GOLDEN EYE: snatch a pass an enemy JUST threw within range (one use)
//   B (awakened)   gold.imBetter       I'M BETTER: one use; a defender in front, within range of the basket: through
//                                      the defense, a reverse dunk (2 points), the blast
//   T              gold.vision         GOLD VISION: passes x1.5, dribble execution x1.25, +1 dribble, distance x1.2
//
// Sim and presentation apart: every outcome goes through the ball authority (play.ball / play.pass / play.loose /
// play.link) and the shared finish; every step emits 'gold:*' with exact positions; fx.js / sfx.js / cine.js draw from
// them and never decide anything. No randomness is needed anywhere (input and geometry decide).
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, registerChain } from '../../core/ability.js';
import { ACT, EV, CAUSE, PROT, PROT_KIND, REASON, STEAL_OUT } from '../../play/contracts.js';
import {
  ID, PALETTE, CHAIN, STREET, ELBOW, FORCE, NEEDLE, PRESSURE, CATCH, AWAKEN, HANDLES, DRIVE, FAKE, GOLDEN_EYE, IM_BETTER, VISION,
} from './config.js';
import { playOf, slotBusy, occupy, release, dash, stopDash, ankle } from './play.js';
import { unit, D2, at, rimOf, hoopDist, toHoop, routeOf, opponentsNear, opponentsInFront, mateOk, nearestMate, freeBall, offRoute } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';

const now = (ctx) => ctx.layer.now();
const right = (u) => ({ x: -u.y, y: u.x });
const ang = (u) => Math.atan2(u.y, u.x);
const pt = (o) => (o ? { x: +o.x, y: +o.y, z: +(o.z || 0) } : null);
const shooting = (p, pl) => !!(p.move?.shot || (pl && (pl.actions.is(p, ACT.SHOOT) || pl.actions.is(p, ACT.DUNK) || pl.actions.is(p, ACT.LAYUP))));
const ballsOf = (ctx) => { try { return ctx.engine.gameBalls?.() || ctx.world.balls || []; } catch { return ctx.world.balls || []; } };
const SEQ = new WeakMap();                     // athlete -> his pass counter (the transaction's pass id)
const nextPassId = (p) => { const n = (SEQ.get(p) || 0) + 1; SEQ.set(p, n); return `${p.name || 'gold'}#${n}`; };
const passSpeed = (pl, p, mul, max) => Math.min(max, (pl ? pl.P('pass.speed', p) : 50) * mul);

// ================================================================ the C chain's transaction (directive §8.5)
// One record per Gold: { gold, receiver, passId, L (play.link), state, t0, caughtAt, expires }. The link checks the
// ball's identity token at every step, so an interception, a loose ball, a dead ball, a steal or a pass on to anyone
// else in between voids it; voiding it also ends the chain (its 75 s start then). Exported for tests and the HUD.
export const TX = new WeakMap();
export const txOf = (p) => TX.get(p) || null;
function txEnd(layer, p, T, why) {
  if (TX.get(p) !== T) return;
  T.state = why === 'returned' ? 'done' : 'void';
  TX.delete(p);
  layer.bus.emit('gold:return', { who: p, stage: T.state === 'done' ? 'clear' : 'void', why, passId: T.passId, receiver: T.receiver, at: at(p) });
  if (T.state === 'void' && layer.abilities.chainState(p, CHAIN.id)) layer.abilities.endChain(p, CHAIN.id, 'link ' + why);
}

// ================================================================ C: STREET DRIBBLE
// The route: the stick, else the line to his basket. The first crossover goes away from the ball hand, the second
// back, then the spin along the route.
function streetSide(p) { return (p.dr?.hand ?? 1) >= 0 ? -1 : 1; }
function crossStep(ctx, side, n) {
  const p = ctx.p, D = ctx.data, F = D.route, R = right(F), dur = n === 1 ? STREET.cross1 : STREET.cross2;
  const v = { x: R.x * side * STREET.crossSide + F.x * STREET.crossFwd, y: R.y * side * STREET.crossSide + F.y * STREET.crossFwd }, dist = Math.hypot(v.x, v.y);
  stopDash(D.dash, 'next');
  D.dash = dash(ctx, p, { dir: unit(v.x, v.y), dist, speed: dist / dur, dur, face: ang(F) });
  ctx.emit('gold:street', { stage: n === 1 ? 'cross1' : 'cross2', at: at(p), dir: unit(v.x, v.y), side });
}
registerAbility({
  id: 'gold.streetDribble', name: 'STREET DRIBBLE', kind: 'base', cooldown: CHAIN.cooldown, icon: ICONS.street,
  ai: { cat: 'move', risk: 0.15, dist: STREET.ankleRadius },
  desc: 'Two crossovers and a spin. Defenders close by lose their ankles. Opens Elbow Pass, then Return Pass.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['cross1', STREET.cross1], ['cross2', STREET.cross2], ['spin', STREET.spin], ['settle', STREET.settle]],
  commitAt: 'cross1', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: two crossovers and a spin on the borrower; the chain follows only if the borrow allows it', followups: 'own' },
  check(ctx) {
    if (shooting(ctx.p, playOf(ctx.layer))) return 'shooting';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.route = routeOf(p, ctx.engine, ctx.intent?.dir);
    D.side = streetSide(p); D.from = at(p); D.hit = new Set(); D.victims = [];
    occupy(ctx, [['cross1', STREET.cross1], ['cross2', STREET.cross2], ['spin', STREET.spin]], { protect: STREET.protect });
    ctx.emit('gold:street', { stage: 'start', at: D.from, route: D.route });
    ctx.onEnd(() => stopDash(D.dash, 'end'));
  },
  enter: {
    cross1(ctx) { crossStep(ctx, ctx.data.side, 1); },
    cross2(ctx) { crossStep(ctx, -ctx.data.side, 2); },
    spin(ctx) {
      const p = ctx.p, D = ctx.data, F = D.route;
      stopDash(D.dash, 'next');
      D.dash = dash(ctx, p, { dir: F, dist: STREET.spinFwd, speed: STREET.spinFwd / STREET.spin, dur: STREET.spin, face: ang(F) });
      // the decisive beat: every REAL opponent close by falls (once each); nobody there = nothing to break
      for (const { q } of opponentsNear(p, ctx.engine, ctx.status, STREET.ankleRadius)) {
        if (D.hit.has(q)) continue;
        D.hit.add(q);
        const a = ankle(ctx, q, p, { dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y) });
        D.victims.push({ q, ok: a.ok });
        ctx.emit('gold:street', { stage: 'ankle', at: at(q), victim: q, ok: a.ok, reason: a.reason });
      }
      ctx.emit('gold:street', { stage: 'spin', at: at(p), dir: F });
    },
    settle(ctx) { stopDash(ctx.data.dash, 'settle'); release(ctx, 'settle'); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const fell = D.victims.filter((v) => v.ok).map((v) => v.q);
    ctx.emit('gold:street', { stage: 'done', at: at(p), victims: fell });
    return { ok: true, result: { victims: fell.map((q) => q.name) } };
  },
});

// ================================================================ C follow-up: ELBOW PASS
function elbowMate(ctx) {
  const p = ctx.p, E = ctx.engine, named = ctx.intent?.to;
  if (mateOk(p, named, E) && D2(p.pos, named.pos) <= ELBOW.range) return named;
  return nearestMate(p, E, ELBOW.range);
}
registerAbility({
  id: 'gold.elbowPass', name: 'ELBOW PASS', kind: 'followup', cooldown: 0, icon: ICONS.elbow,
  ai: { cat: 'pass', risk: 0.05, dist: ELBOW.range },
  desc: 'Right after Street Dribble: an elbow pass to your nearest teammate. Nothing can block or intercept it.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['turn', ELBOW.turn], ['release', ELBOW.release], ['recover', ELBOW.recover]],
  commitAt: 'turn', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: "a protected pass to the borrower's nearest teammate; the return follows only inside the borrower's own chain", followups: 'own' },
  check(ctx) {
    if (shooting(ctx.p, playOf(ctx.layer))) return 'shooting';
    if (!elbowMate(ctx)) return ELBOW.noMate;          // (refused: nothing spent; ordinary passing untouched)
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.to = elbowMate(ctx);
    occupy(ctx, [['turn', ELBOW.turn], ['release', ELBOW.release]], { protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'turn'], [PROT.STEAL, PROT_KIND.IFRAME, 'release']] });
    ctx.emit('gold:elbow', { stage: 'turn', at: at(p), to: D.to, dir: unit(D.to.pos.x - p.pos.x, D.to.pos.y - p.pos.y) });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer), L0 = ctx.layer;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const q = mateOk(p, D.to, E) ? D.to : elbowMate(ctx);
    if (!q) return { ok: false, reason: ELBOW.noMate };
    const passId = nextPassId(p), speed = passSpeed(pl, p, ELBOW.speedMul, ELBOW.maxSpeed);
    const old = TX.get(p);
    if (old?.L?.state === 'open') old.L.cancel('replaced'); else if (old) TX.delete(p);
    const T = { gold: p, receiver: q, passId, L: null, state: 'open', t0: now(ctx), caughtAt: null, expires: now(ctx) + ELBOW.flightWindow + FORCE.window };
    let r;
    if (pl) {
      T.L = pl.link.open({ kind: 'gold.return', by: p, partner: q, window: ELBOW.flightWindow + FORCE.window + 0.25, data: { passId }, onEnd: (L, why) => txEnd(L0, p, T, why) });
      TX.set(p, T);
      r = pl.pass.throw(p, { to: q, category: ELBOW.category, speed, style: 'elbow', named: true });
      if (!r?.ok) { T.L.cancel('throw refused'); return { ok: false, reason: r?.reason || 'refused' }; }
      T.L.expectCatch(p, q, {
        window: ELBOW.flightWindow,
        onCatch: () => { T.caughtAt = L0.now(); T.expires = T.caughtAt + FORCE.window; L0.bus.emit('gold:elbow', { who: p, stage: 'catch', at: at(q), to: q, passId }); },
      });
    } else {
      r = E.pass(p, q, 'elbow');
      if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
      TX.set(p, T);
      E.after?.(ELBOW.flightWindow + FORCE.window, () => { if (TX.get(p) === T) txEnd(L0, p, T, 'time'); });
    }
    ctx.emit('gold:elbow', { stage: 'release', at: at(p), to: q, ball: r.ball || null, passId, category: ELBOW.category, speed });
    return { ok: true, result: { to: q.name, passId } };
  },
});

// ================================================================ C follow-up: RETURN PASS (id gold.forcePass)
// Tied to THAT pass: the record's receiver must still hold the ball he caught in the link (same token). The return is
// L.returnPass: both athletes and the ball reserved for the flight (kind 'link'), a forced protected pass back to Gold,
// then the reservation ends - a human receiver loses control only for that throw. Invalid at any point -> it ends
// safely (no ball made, none moved twice).
function forceCheck(ctx) {
  const p = ctx.p, pl = playOf(ctx.layer), T = TX.get(p);
  if (!T || T.state !== 'open') return FORCE.noBall;
  const q = T.receiver;
  if (pl ? !T.L || !T.L.holds(q) : !q.ball) return FORCE.noBall;
  if (shooting(q, pl) || ctx.status.noControl(q) || q.down) return FORCE.busy;
  return null;
}
registerAbility({
  id: 'gold.forcePass', name: FORCE.name, kind: 'followup', cooldown: 0, icon: ICONS.force,
  ai: { cat: 'pass', risk: 0.05 },
  desc: 'After your Elbow Pass is caught: your teammate passes it straight back to you.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['call', FORCE.call], ['throw', FORCE.throw], ['wait', FORCE.wait]],
  commitAt: 'call', resolveAt: { phase: 'throw', at: 0 }, freeFrom: 'wait',
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: 'only inside the Elbow Pass transaction of the same athlete (a chain stage, not a move of its own)' },
  check(ctx) { return forceCheck(ctx); },
  start(ctx) {
    const p = ctx.p, T = TX.get(p);
    ctx.data.T = T;
    ctx.emit('gold:return', { stage: 'call', at: at(p), from: T.receiver, fromAt: at(T.receiver), passId: T.passId });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer), T = ctx.data.T, L0 = ctx.layer;
    const why = forceCheck(ctx);
    if (why || TX.get(p) !== T) return { ok: false, reason: why || 'expired' };
    const q = T.receiver, speed = passSpeed(pl, q, FORCE.speedMul, FORCE.maxSpeed);
    let r;
    if (pl) {
      r = T.L.returnPass(q, p, {
        category: FORCE.category, speed, window: FORCE.catchWindow, style: 'return',
        onCatch: (L) => { L0.bus.emit('gold:return', { who: p, stage: 'catch', at: at(p), from: q, passId: T.passId }); L.done('returned'); },
      });
      if (!r.ok) return { ok: false, reason: r.reason || 'refused' };
    } else {
      r = E.pass(q, p, 'return');
      if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
      txEnd(L0, p, T, 'returned');
    }
    ctx.emit('gold:return', { stage: 'throw', at: at(q), to: p, from: q, passId: T.passId, category: FORCE.category, speed });
    return { ok: true, result: { from: q.name, passId: T.passId } };
  },
});

registerChain({
  id: CHAIN.id, stages: ['gold.streetDribble', 'gold.elbowPass', 'gold.forcePass'],
  window: [ELBOW.window, ELBOW.flightWindow + FORCE.window], cooldown: CHAIN.cooldown,
  // the return opens only while the Elbow transaction is alive (its catch is checked when Return Pass is pressed)
  gate: { 'gold.forcePass': (p) => { const T = TX.get(p); return T && T.state === 'open' ? null : 'pass lost'; } },
});

// ================================================================ V (ball): NEEDLE PASS
export const NEEDLE_STATUS = 'gold.needle.boost';
function needleMate(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer), named = ctx.intent?.to;
  if (mateOk(p, named, E) && D2(p.pos, named.pos) <= NEEDLE.range) return named;
  const h = pl?.pass.target(p);
  if (mateOk(p, h, E) && D2(p.pos, h.pos) <= NEEDLE.range) return h;
  return nearestMate(p, E, NEEDLE.range);              // (no pixel-perfect aim: the nearest one)
}
// the receiver's boost: the shared 'speed' family through play.mods (one status per (family, Gold): a new Needle
// refreshes the 5 s, never stacks; against another speed buff the strongest counts)
// (a boost never outlives the match: one listener per layer clears every Needle boost at the results / a stop)
const MATCH_CLEAN = new WeakSet();
function cleanAtMatchEnd(layer) {
  if (MATCH_CLEAN.has(layer) || !layer?.bus?.on) return;
  MATCH_CLEAN.add(layer);
  for (const s of ['results', 'stopped']) layer.bus.on(EV.MATCH + s, () => { const pl = playOf(layer); if (pl && !pl.disposed) pl.mods.clearBy({ source: 'gold.needlePass' }, 'match end'); });
}
export function needleBoost(layer, by, q) {
  const pl = playOf(layer);
  cleanAtMatchEnd(layer);
  const s = pl
    ? pl.mods.apply(q, { family: NEEDLE.family, by, source: 'gold.needlePass', caps: { 'move.run': { mul: NEEDLE.boost }, 'move.ballRun': { mul: NEEDLE.boost } }, dur: NEEDLE.boostDur, name: 'NEEDLE', cat: 'buff' })
    : layer.status.apply(q, { id: NEEDLE_STATUS, name: 'NEEDLE', cat: 'buff', family: NEEDLE.family, stack: 'refresh', source: NEEDLE_STATUS, by, caps: { runSpeed: { mul: NEEDLE.boost } }, dur: NEEDLE.boostDur });
  layer.bus.emit('gold:needle', { who: by, stage: 'boost', to: q, at: at(q), dur: NEEDLE.boostDur, mul: NEEDLE.boost });
  return s;
}
registerAbility({
  id: 'gold.needlePass', name: 'NEEDLE PASS', kind: 'base', cooldown: NEEDLE.cooldown, icon: ICONS.needle,
  ai: { cat: 'pass', risk: 0.05, dist: NEEDLE.range },
  desc: 'A needle-thin pass nobody can block or intercept. A defender close by may lose his ankles; your teammate runs faster for 5 s.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['prep', NEEDLE.prep], ['release', NEEDLE.release], ['recover', NEEDLE.recover], ['flight', NEEDLE.flight]],
  commitAt: 'prep', resolveAt: { phase: 'release', at: 0 }, freeFrom: 'flight',
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: "works alone: a protected pass and the receiver's boost on the borrower's team", followups: 'none' },
  check(ctx) {
    if (shooting(ctx.p, playOf(ctx.layer))) return 'shooting';
    if (!needleMate(ctx)) return REASON.NO_HIGHLIGHT;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.to = needleMate(ctx);
    occupy(ctx, [['prep', NEEDLE.prep], ['release', NEEDLE.release]]);
    ctx.emit('gold:needle', { stage: 'prep', at: at(p), to: D.to });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer), L0 = ctx.layer;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const q = mateOk(p, D.to, E) ? D.to : needleMate(ctx);
    if (!q) return { ok: false, reason: REASON.NO_HIGHLIGHT };
    // the conditional defender interaction: the ONE nearest real opponent close by (none: the pass still goes)
    const v = opponentsNear(p, E, ctx.status, NEEDLE.ankleRadius).slice(0, NEEDLE.ankleMax)[0]?.q || null;
    let fell = false;
    if (v) { fell = ankle(ctx, v, p, { dir: unit(v.pos.x - p.pos.x, v.pos.y - p.pos.y) }).ok; ctx.emit('gold:needle', { stage: 'ankle', at: at(v), victim: v, ok: fell }); }
    const speed = passSpeed(pl, p, NEEDLE.speedMul, NEEDLE.maxSpeed);
    let r;
    if (pl) {
      r = pl.pass.throw(p, { to: q, category: NEEDLE.category, speed, style: 'needle', named: true });
      if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
      const off = ctx.bus.on(EV.PASS_CATCH, (e) => { if (e.who === q && e.from === p && !D.caught) { D.caught = true; needleBoost(L0, p, q); } });
      ctx.onEnd(off);
    } else {
      r = E.pass(p, q, 'needle');
      if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    }
    D.q = q;
    ctx.emit('gold:needle', { stage: 'release', at: at(p), to: q, ball: r.ball || null, victim: fell ? v : null, category: NEEDLE.category, speed });
    return { ok: true, result: { to: q.name, ankle: fell ? v.name : null } };
  },
  // the Styles-layer-only path: the boost when the receiver holds it
  step(ctx) { const D = ctx.data; if (!playOf(ctx.layer) && D.q && !D.caught && D.q.ball) { D.caught = true; needleBoost(ctx.layer, ctx.p, D.q); } },
});

// ================================================================ V (no ball): PRESSURE -> CATCH
function enemyHolder(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  const h = pl && !E.multiBall?.() ? pl.holder() : E.holderOf(p);
  return h && h !== p && !E.sameTeam(h, p) && E.inPlay(h) ? h : null;
}
registerAbility({
  id: 'gold.pressure', name: 'PRESSURE', kind: 'base', cooldown: PRESSURE.cooldown, icon: ICONS.pressure,
  ai: { cat: 'steal', risk: 0.3, dist: PRESSURE.reach },
  desc: 'Off the ball: close on the enemy ball handler and knock the ball loose. A good dribble beats it. Then Catch.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['close', PRESSURE.close], ['contact', PRESSURE.contact], ['recover', PRESSURE.recover]],
  commitAt: 'close', resolveAt: { phase: 'contact', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  followups: { ok: 'gold.catch' }, followupWindow: CATCH.window,
  copy: { ok: true, why: 'works alone: a pressure on the enemy handler; Catch follows when the borrow allows it', followups: 'own' },
  check(ctx) {
    if (!enemyHolder(ctx)) return PRESSURE.toast;      // official refusal: nothing spent
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, q = enemyHolder(ctx);
    D.q = q; D.from = at(p);
    const d = D2(p.pos, q.pos), u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), go = Math.max(0, Math.min(PRESSURE.reach, d - PRESSURE.touch * 0.8));
    occupy(ctx, [['close', PRESSURE.close], ['contact', PRESSURE.contact]]);
    if (go > 0.2) D.dash = dash(ctx, p, { dir: u, dist: go, speed: Math.max(PRESSURE.lungeSpeed, go / PRESSURE.close), dur: PRESSURE.close, face: ang(u) });
    ctx.onEnd(() => stopDash(D.dash, 'end'));
    ctx.emit('gold:pressure', { stage: 'close', at: D.from, victim: q, victimAt: at(q), inReach: d <= PRESSURE.reach + PRESSURE.touch });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer), q = D.q;
    stopDash(D.dash, 'contact');
    // a whiff stays a whiff: he passed it on, or Gold never got there
    if (!q || !q.ball || enemyHolder(ctx) !== q) { ctx.emit('gold:pressure', { stage: 'whiff', at: at(p), victim: q, why: 'ball moved' }); return { ok: false, reason: 'ball moved' }; }
    if (D2(p.pos, q.pos) > PRESSURE.touch) { ctx.emit('gold:pressure', { stage: 'whiff', at: at(p), victim: q, why: 'too far' }); return { ok: false, reason: 'missed' }; }
    // his dribble counters it (dribble frames or i-frames): no possession, no Catch, the cooldown runs; Gold stays up
    if (pl) {
      // (his dribble frames guard ordinary steals (PROT.STEAL); ability i-frames guard ability steals: either counters)
      let o = pl.protect.stealOutcome(p, q, { ability: false });
      if (o.out === STEAL_OUT.OPEN) o = pl.protect.stealOutcome(p, q, { ability: true });
      if (o.out !== STEAL_OUT.OPEN) { ctx.emit('gold:pressure', { stage: 'countered', at: at(p), victim: q, how: o.out }); return { ok: false, reason: 'countered' }; }
    }
    const g = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), s = right(g);
    const vel = { vx: (s.x * 0.95 - g.x * 0.3) * PRESSURE.deflect, vy: (s.y * 0.95 - g.y * 0.3) * PRESSURE.deflect, vz: PRESSURE.deflectZ };   // knocked aside, past the handler: loose, not in Gold's hands
    const r = pl ? pl.ball.loose(q, { by: p, vel, why: 'deflect' }) : E.knockLoose(q, p, vel);
    if (!r?.ok) { ctx.emit('gold:pressure', { stage: 'countered', at: at(p), victim: q, how: r?.reason || 'refused' }); return { ok: false, reason: r?.reason || 'refused' }; }
    // (Gold's own hands off it for a moment: the engine's knock-loose pattern; sim time, deterministic)
    if (!p.noCatch) { p.noCatch = 'gold.pressure'; E.after(PRESSURE.noCatch, () => { if (p.noCatch === 'gold.pressure') p.noCatch = false; }); }
    ctx.emit('gold:pressure', { stage: 'loose', at: { x: (p.pos.x + q.pos.x) / 2, y: (p.pos.y + q.pos.y) / 2 }, victim: q, ball: r.ball || null, vel });
    return { ok: true, result: { loose: true, victim: q.name } };
  },
});

function looseBall(ctx) {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  if (E.multiBall?.()) { /* many balls: a free one is free whoever holds the others */ }
  else if (pl) { if (pl.holder() || pl.ball.flight()) return null; }
  else if (E.holderOf()) return null;
  return freeBall(p, E, ballsOf(ctx));
}
registerAbility({
  id: 'gold.catch', name: 'CATCH', kind: 'followup', cooldown: 0, icon: ICONS.catch,
  ai: { cat: 'recover', risk: 0.05, dist: CATCH.range },
  desc: 'After Pressure knocks it loose: a dash that recovers the loose ball if you are close enough.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['dash', CATCH.dash], ['grab', CATCH.grab], ['settle', CATCH.settle]],
  commitAt: 'dash', resolveAt: { phase: 'grab', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: 'a Pressure follow-up only' },
  check(ctx) {
    const f = looseBall(ctx);
    if (!f || f.d > CATCH.range) return CATCH.toast;    // official refusal (nothing spent; the window keeps running)
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, f = looseBall(ctx);
    D.b = f.b;
    const u = unit(f.b.x - p.pos.x, f.b.y - p.pos.y), go = Math.max(0, f.d - 1);
    occupy(ctx, [['dash', CATCH.dash], ['grab', CATCH.grab]]);
    if (go > 0.2) D.dash = dash(ctx, p, { dir: u, dist: go, speed: Math.min(CATCH.speedMax, Math.max(20, go / CATCH.dash)), dur: CATCH.dash, face: ang(u) });
    ctx.onEnd(() => stopDash(D.dash, 'end'));
    ctx.emit('gold:catch', { stage: 'dash', at: at(p), ball: pt(f.b) });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopDash(D.dash, 'grab');
    if (p.ball) { ctx.emit('gold:catch', { stage: 'caught', at: at(p) }); return { ok: true, result: { caught: true } }; }
    if (!pl) { ctx.emit('gold:catch', { stage: 'miss', at: at(p) }); return { ok: false, reason: 'missed' }; }
    // through the loose-ball system: a FREE ball only (someone who recovered it first keeps it)
    const r = pl.loose.pull(p, { maxD: CATCH.grabR, ability: true, fromHolder: false });
    if (!r.ok) { ctx.emit('gold:catch', { stage: 'miss', at: at(p), why: r.reason }); return { ok: false, reason: r.reason || 'missed' }; }
    ctx.emit('gold:catch', { stage: 'caught', at: at(p), ball: pt(p.ball) });
    return { ok: true, result: { caught: true } };
  },
});

// ================================================================ awakened C: CHAIN HANDLES -> DRIVE / FAKE DRIVE
// Each beat (HANDLES.beat s) reads the stick (the controller's own input, gate.rawInput: a dash's input is the dash's)
// relative to the line to his basket and plays one segment: forward = burst, sideways = a crossover that way, back =
// pullback, nothing = a hesitation / between-the-legs / spin in turn. The ball is palmed through the dashes; ordinary
// steals meet dribble frames for the whole window. While it runs, C holds the branch the stick picks.
const rawDir = (ctx) => { const inp = ctx.layer.gate?.rawInput?.(ctx.p) || ctx.world.frameInputs?.get(ctx.p); const d = inp?.dir; return d && (d.x || d.y) ? unit(d.x, d.y) : null; };
export function branchOf(dir, route) {
  if (!FAKE.enabled || !dir) return 'gold.drive';
  return dir.x * route.x + dir.y * route.y < HANDLES.backCos ? 'gold.fakeDrive' : 'gold.drive';
}
export function segOf(dir, route, n) {
  if (!dir) return { seg: HANDLES.seg.alt[n % HANDLES.seg.alt.length], rel: 'neutral' };
  const c = dir.x * route.x + dir.y * route.y, s = route.x * dir.y - route.y * dir.x;
  if (c > 0.5) return { seg: HANDLES.seg.forward, rel: 'forward' };
  if (c < HANDLES.backCos) return { seg: HANDLES.seg.back, rel: 'back' };
  return s > 0 ? { seg: HANDLES.seg.right, rel: 'right' } : { seg: HANDLES.seg.left, rel: 'left' };
}
function handlesBeat(ctx) {
  const p = ctx.p, D = ctx.data, route = toHoop(p, ctx.engine), dir = rawDir(ctx), S = segOf(dir, route, D.n);
  D.n++;
  stopDash(D.dash, 'beat');
  D.dash = null;
  const T = HANDLES.beat;
  if (S.rel === 'forward') D.dash = dash(ctx, p, { dir, dist: HANDLES.burst, speed: HANDLES.burst / T, dur: T, face: ang(route) });
  else if (S.rel !== 'neutral') D.dash = dash(ctx, p, { dir, dist: HANDLES.step, speed: HANDLES.step / T, dur: T, face: ang(route) });
  D.segs.push(S.seg);
  ctx.emit('gold:handles', { stage: 'beat', at: at(p), seg: S.seg, rel: S.rel, dir: dir || null, n: D.n, dur: T });
}
function setBranch(ctx, id) {
  const p = ctx.p, D = ctx.data, left = Math.max(0, HANDLES.dur - (ctx.phase === 'handles' ? ctx.phaseT : 0)) + HANDLES.branchGrace;
  D.branch = id;
  ctx.layer.abilities.unlockFollowup(p, ctx.slot, ctx.ab, id, left, { keepOnAwaken: false, consumeAt: 'commit' });
  ctx.emit('gold:handles', { stage: 'branch', at: at(p), branch: id });
}
// a branch (or I'm Better) takes over: the running Chain Handles ends now (its cooldown already runs)
function endHandles(ctx, why) {
  for (const r of ctx.layer.abilities.running(ctx.p)) if (r.ab.id === 'gold.chainHandles' && r !== ctx.run) { r.data.branched = why; ctx.layer.abilities.cancelRun(r, 'branch:' + why); }
}
registerAbility({
  id: 'gold.chainHandles', name: 'CHAIN HANDLES', kind: 'awakened', cooldown: HANDLES.cooldown, icon: ICONS.handles,
  ai: { cat: 'move', risk: 0.1 },
  desc: 'A long, steerable dribble combination nobody can steal the ordinary way. C becomes Drive (or Fake Drive, stick away) while it runs.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['start', HANDLES.start], ['handles', HANDLES.dur], ['out', HANDLES.out]],
  commitAt: 'start', resolveAt: { phase: 'handles', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  overlap: true,                       // (its branches start while it runs, and end it)
  interruptible: true,
  whiff: 'full',
  copy: { ok: false, why: "an awakened move (Gold's Awakening only)" },
  check(ctx) {
    if (shooting(ctx.p, playOf(ctx.layer))) return 'shooting';
    if (ctx.layer.abilities.running(ctx.p).some((r) => r.ab.id === 'gold.chainHandles')) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    Object.assign(D, { n: 0, beatT: 0, segs: [], branch: null, branched: null, from: at(p) });
    if (pl) {
      pl.protect.open(p, HANDLES.protectCat, { dur: HANDLES.start + HANDLES.dur, kind: HANDLES.protectKind, source: 'gold.chainHandles' });
      ctx.onEnd(() => pl.protect.closeSource(p, 'gold.chainHandles'));
    }
    ctx.onEnd(() => { stopDash(D.dash, 'end'); ctx.emit('gold:handles', { stage: 'end', at: at(p), segs: D.segs.length, branch: D.branched || null }); });
    ctx.emit('gold:handles', { stage: 'start', at: D.from, dur: HANDLES.dur });
  },
  resolve(ctx) {
    setBranch(ctx, branchOf(rawDir(ctx), toHoop(ctx.p, ctx.engine)));
    return { ok: true, result: { branch: ctx.data.branch } };
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data;
    if (!p.anime?.awaken?.active) { ctx.layer.abilities.cancelRun(ctx.run, 'awaken end'); return; }   // an awakened move: over with the Awakening
    if (ctx.phase !== 'handles') return;
    if (!p.ball || !ctx.engine.isLive()) { ctx.next(); return; }           // passed, shot or lost: the handles are over
    D.beatT -= h;
    if (D.beatT <= 1e-9) { handlesBeat(ctx); D.beatT += HANDLES.beat; }
    const b = branchOf(rawDir(ctx), toHoop(p, ctx.engine));
    if (D.branch && b !== D.branch) setBranch(ctx, b);
  },
});

// ---------------------------------------------------------------- DRIVE (branch)
registerAbility({
  id: 'gold.drive', name: 'DRIVE', kind: 'awakened', cooldown: DRIVE.cooldown, icon: ICONS.drive,
  ai: { cat: 'move', risk: 0.2, dist: DRIVE.stunRadius },
  desc: 'Out of Chain Handles: a side-to-side drive. Defenders close by are stunned; near the rim it ends in a contact dunk.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['go', DRIVE.go], ['drive', DRIVE.dur], ['finish', DRIVE.finish]],
  commitAt: 'go', resolveAt: { phase: 'drive', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: false, why: 'an awakened branch of Chain Handles' },
  check(ctx) { if (shooting(ctx.p, playOf(ctx.layer))) return 'shooting'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    endHandles(ctx, 'drive');
    Object.assign(D, { hit: new Set(), legT: 0, leg: 0, dunk: null, from: at(p) });
    occupy(ctx, [['go', DRIVE.go], ['drive', DRIVE.dur]], { protect: DRIVE.protect });
    ctx.onEnd(() => stopDash(D.dash, 'end'));
    ctx.emit('gold:drive', { stage: 'start', at: D.from, route: toHoop(p, ctx.engine) });
  },
  resolve() { return { ok: true }; },
  step(ctx, h) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'drive' || D.dunk) return;
    // the contact dunk: close enough to the rim that the shared finish calls it a dunk (or a layup) here
    const near = pl ? pl.finish.kind(p) !== 'jump' : hoopDist(p, E) <= 9;
    if (near && p.ball) {
      stopDash(D.dash, 'dunk'); release(ctx, 'dunk');
      let r;
      if (pl) {
        pl.block.unblockable(p, { by: 'all', dur: DRIVE.unblockable, source: 'gold.drive' });
        r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
        if (!r?.ok && !r?.buffered) r = pl.actions.start(p, ACT.DUNK, { oop: true }, { force: true });
      } else r = E.launchExact(p, E.attackHoop(p), { timeout: 1.2 });
      D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
      ctx.emit('gold:drive', { stage: 'dunk', at: at(p), ok: D.dunk.ok, hoop: pt(rimOf(E.attackHoop(p))) });
      ctx.next();
      return;
    }
    // side to side toward the rim: a new leg every DRIVE.zig s, the swing alternating
    D.legT -= h;
    if (D.legT <= 1e-9) {
      const F = toHoop(p, E), R = right(F), s = D.leg % 2 ? -1 : 1, fwd = DRIVE.speed * DRIVE.zig;
      const v = { x: F.x * fwd + R.x * s * DRIVE.side, y: F.y * fwd + R.y * s * DRIVE.side }, dist = Math.hypot(v.x, v.y);
      stopDash(D.dash, 'leg');
      D.dash = dash(ctx, p, { dir: unit(v.x, v.y), dist, speed: dist / DRIVE.zig, dur: DRIVE.zig, face: ang(F) });
      D.leg++; D.legT += DRIVE.zig;
      ctx.emit('gold:drive', { stage: 'leg', at: at(p), side: s, n: D.leg });
    }
    // only the opponents he passes close to, each once (never the whole team)
    for (const { q } of opponentsNear(p, E, ctx.status, DRIVE.stunRadius)) {
      if (D.hit.has(q)) continue;
      D.hit.add(q);
      const st = E.stun(q, DRIVE.stun, { by: p, source: 'gold.drive', name: 'STUN' });
      ctx.emit('gold:drive', { stage: 'stun', at: at(q), victim: q, ok: !!st });
    }
  },
  enter: {
    finish(ctx) {
      const D = ctx.data;
      stopDash(D.dash, 'finish'); release(ctx, 'finish');
      if (!D.dunk) ctx.emit('gold:drive', { stage: 'end', at: at(ctx.p), dunk: false });
    },
  },
});

// ---------------------------------------------------------------- FAKE DRIVE (branch, the 2025 snatchback)
const THREE_R = 22;          // (ft from the rim: past it the corner / arc distance - the shot's own points decide)
function beyond3(p, E) { const h = E.attackHoop(p); return !!h && D2(p.pos, rimOf(h)) >= THREE_R; }
registerAbility({
  id: 'gold.fakeDrive', name: 'FAKE DRIVE', kind: 'awakened', cooldown: FAKE.cooldown, icon: ICONS.fake,
  ai: { cat: 'shot', risk: 0.25, dist: FAKE.knockR },
  desc: 'Out of Chain Handles (stick away): fake the drive, snatch it back toward the arc - the defender who bit falls - and shoot.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['feint', FAKE.feint], ['snatch', FAKE.snatch], ['shoot', FAKE.shoot]],
  commitAt: 'feint', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: false, why: 'an awakened branch of Chain Handles' },
  check(ctx) { if (shooting(ctx.p, playOf(ctx.layer))) return 'shooting'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, F = toHoop(p, E);
    endHandles(ctx, 'fakeDrive');
    D.route = F; D.from = at(p);
    D.victim = opponentsInFront(p, E, ctx.status, F, { R: FAKE.knockR, cone: 1.1 })[0]?.q || null;
    occupy(ctx, [['feint', FAKE.feint], ['snatch', FAKE.snatch]], { protect: [[PROT.STEAL, PROT_KIND.DRIBBLE, 'feint'], [PROT.STEAL, PROT_KIND.DRIBBLE, 'snatch']] });
    D.dash = dash(ctx, p, { dir: F, dist: FAKE.feintDist, speed: FAKE.feintDist / FAKE.feint, dur: FAKE.feint, face: ang(F) });
    ctx.onEnd(() => stopDash(D.dash, 'end'));
    ctx.emit('gold:fake', { stage: 'feint', at: D.from, dir: F, victim: D.victim });
  },
  enter: {
    snatch(ctx) {
      const p = ctx.p, D = ctx.data, F = D.route, back = { x: -F.x, y: -F.y };
      stopDash(D.dash, 'snatch');
      D.dash = dash(ctx, p, { dir: back, dist: FAKE.backDist, speed: FAKE.backDist / FAKE.snatch, dur: FAKE.snatch, face: ang(F), plant: true });
      const q = D.victim;
      let ok = false;
      if (q && ctx.engine.inPlay(q) && !q.down && D2(q.pos, p.pos) <= FAKE.knockR + 2) ok = ankle(ctx, q, p, { dir: F, cause: CAUSE.ABILITY_ANKLE, dur: FAKE.knockDur }).ok;
      ctx.emit('gold:fake', { stage: 'snatch', at: at(p), dir: back, victim: q, ok });
    },
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer);
    stopDash(D.dash, 'shoot'); release(ctx, 'shoot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(E.attackHoop(p));
    // the universal jump shot from where the snatchback landed (points by the line, its own make chance)
    const r = pl ? pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } }) : { ok: E.shoot(p) };
    const ok = !!(r?.ok || r?.buffered);
    ctx.emit('gold:fake', { stage: 'shot', at: at(p), ok, hoop: pt(c), three: beyond3(p, E) });
    return ok ? { ok: true, result: { shot: true, three: beyond3(p, E) } } : { ok: false, reason: r?.reason || 'no shot' };
  },
});

// ================================================================ awakened V: GOLDEN EYE (STYLES3-PLAN decision)
// "Ball must have been just passed by enemy player!" / "Ball is too far away!" (official). The flight an enemy released
// within GOLDEN_EYE.recency s, its ball within range: a glint, a lunge, and the snatch through the ball authority
// ('intercept' with the flight) - an ability interception (no table: PROT.INTERCEPT_ABILITY decides), so protected and
// cinematic passes can't be read. One use per Awakening (the reference's ~120 s lock). Play layer only: the engine
// path keeps no flight records, so there it refuses with the first toast.
function enemyFlight(ctx) {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  const F = pl?.ball.flight();
  if (!F || F.done || !F.by || F.by === p || E.sameTeam(F.by, p)) return null;
  return F;
}
function goldenEyeCheck(ctx) {
  const p = ctx.p, pl = playOf(ctx.layer), F = enemyFlight(ctx);
  if (!F || now(ctx) - F.t0 > GOLDEN_EYE.recency + 1e-9) return GOLDEN_EYE.toastPass;
  const b = F.ball;
  if (Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > GOLDEN_EYE.range) return GOLDEN_EYE.toastFar;
  if (!pl.pass.counterAllowed('gold.goldenEye', F)) return GOLDEN_EYE.toastProtected;
  return null;
}
registerAbility({
  id: 'gold.goldenEye', name: 'GOLDEN EYE', kind: 'awakened', cooldown: 0, uses: GOLDEN_EYE.uses, icon: ICONS.goldenEye,
  ai: { cat: 'intercept', risk: 0.1, dist: GOLDEN_EYE.range },
  desc: 'Awakened, once: read a pass an enemy just threw and snatch it out of the air.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  // (the read is instant: the glint locks, Gold steps at the ball through it, and the snatch lands while the pass flies)
  phases: [['glint', GOLDEN_EYE.glint], ['snatch', GOLDEN_EYE.snatch], ['settle', GOLDEN_EYE.settle]],
  commitAt: 'glint', resolveAt: { phase: 'snatch', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: "an awakened move (Gold's Awakening only)" },
  check(ctx) { return goldenEyeCheck(ctx) || slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data, F = enemyFlight(ctx), b = F.ball;
    D.F = F; D.id = `gold.goldenEye#${ctx.run.id}`;
    D.u = unit(b.x - p.pos.x, b.y - p.pos.y); D.go = Math.hypot(b.x - p.pos.x, b.y - p.pos.y) * GOLDEN_EYE.lungeFrac;
    occupy(ctx, [['glint', GOLDEN_EYE.glint], ['snatch', GOLDEN_EYE.snatch]]);
    ctx.onEnd(() => stopDash(D.dash, 'end'));
    ctx.emit('gold:goldenEye', { stage: 'lock', at: at(p), ball: pt(b), from: F.by, to: F.to || null, id: D.id, t0: now(ctx) });
    if (D.go > 0.3) D.dash = dash(ctx, p, { dir: D.u, dist: D.go, speed: Math.min(GOLDEN_EYE.lungeMax, D.go / GOLDEN_EYE.lunge), dur: GOLDEN_EYE.lunge, face: ang(D.u) });
    ctx.emit('gold:goldenEye', { stage: 'lunge', at: at(p), dir: D.u, id: D.id });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), F = D.F;
    stopDash(D.dash, 'snatch');
    if (!pl || !F || F.done || pl.ball.flight() !== F) { ctx.emit('gold:goldenEye', { stage: 'miss', at: at(p), id: D.id }); return { ok: false, reason: 'missed' }; }
    if (!pl.pass.counterAllowed('gold.goldenEye', F)) return { ok: false, reason: GOLDEN_EYE.toastProtected };
    const b = pt(F.ball);
    const r = pl.ball.transfer(F.ball, p, 'intercept', { flight: F });
    if (!r?.ok) { ctx.emit('gold:goldenEye', { stage: 'miss', at: at(p), id: D.id, why: r?.reason ?? null }); return { ok: false, reason: r?.reason || 'missed' }; }
    pl.emit?.(EV.PASS_INTERCEPT, { who: p, from: F.by, to: F.to || null, ability: true, outcome: 'catch', source: 'gold.goldenEye' });
    ctx.emit('gold:goldenEye', { stage: 'catch', at: at(p), ball: b, from: F.by, id: D.id });
    return { ok: true, result: { from: F.by?.name ?? null } };
  },
});

// ================================================================ awakened B: I'M BETTER (one use)
// "Someone must be infront of you!" / "Too far away from hoop!" (official). With the ball, a defender in front, within
// range of the basket (from the 3-point line): through the defense (the defenders near the route fall on the beats),
// the gather, a reverse dunk through the shared finish (2 points), the blast. Steal-proof and unblockable through it.
const IMB_PHASES = [['challenge', IM_BETTER.challenge], ['deception', IM_BETTER.deception], ['control', IM_BETTER.control], ['gather', IM_BETTER.gather], ['reverse', IM_BETTER.reverse], ['destruction', IM_BETTER.destruction]];
const IMB_PROTECT = ['challenge', 'deception', 'control', 'gather'].flatMap((ph) => [[PROT.STEAL, PROT_KIND.IFRAME, ph], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, ph], [PROT.RECOVER_ABILITY, PROT_KIND.IFRAME, ph]]);
function imBetterFront(ctx) {
  const p = ctx.p, E = ctx.engine;
  return opponentsInFront(p, E, ctx.status, toHoop(p, E), { R: IM_BETTER.frontRange, cone: IM_BETTER.frontCone });
}
function dunkSpot(p, E) {
  const c = rimOf(E.attackHoop(p)), u = unit(p.pos.x - c.x, p.pos.y - c.y);
  return { x: c.x + u.x * IM_BETTER.dunkSpot, y: c.y + u.y * IM_BETTER.dunkSpot };
}
registerAbility({
  id: 'gold.imBetter', name: "I'M BETTER", kind: 'awakened', cooldown: 0, uses: IM_BETTER.uses, icon: ICONS.imBetter,
  ai: { cat: 'finish', risk: 0.05, dist: IM_BETTER.maxHoopDist },
  desc: 'Awakened, once: with a defender in front and the basket in range, dribble through the defense and finish with a reverse dunk.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: IMB_PHASES,
  commitAt: 'challenge', resolveAt: { phase: 'reverse', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,                 // (an ultimate: its windows hold; a dead ball still ends it)
  whiff: 'full',
  acquire: { window: IM_BETTER.acquireWindow, reasons: [IM_BETTER.toastFront] },
  copy: { ok: false, why: "an awakened ultimate (Gold's Awakening only)" },
  check(ctx) {
    const p = ctx.p;
    if (shooting(p, playOf(ctx.layer))) return 'shooting';
    if (!imBetterFront(ctx).length) return IM_BETTER.toastFront;
    if (hoopDist(p, ctx.engine) > IM_BETTER.maxHoopDist) return IM_BETTER.toastFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data;
    endHandles(ctx, 'imBetter');
    const front = imBetterFront(ctx).map((o) => o.q);
    Object.assign(D, { id: `gold.imBetter#${ctx.run.id}`, front, hit: new Set(), beats: 0, beatT: 0, dunk: null, from: at(p), hoop: pt(rimOf(E.attackHoop(p))), blast: [] });
    occupy(ctx, IMB_PHASES.slice(0, 4), { protect: IMB_PROTECT, move: 'scripted' });
    ctx.onEnd(() => stopDash(D.dash, 'end'));
    ctx.emit('gold:imBetter', { stage: 'challenge', at: D.from, defenders: front, hoop: D.hoop, id: D.id, t0: now(ctx) });
  },
  enter: {
    deception(ctx) {
      const p = ctx.p, D = ctx.data, F = toHoop(p, ctx.engine), q = D.front[0];
      // away from the first defender's side: the false silhouette stays where the threat pointed
      const s = q ? (F.x * (q.pos.y - p.pos.y) - F.y * (q.pos.x - p.pos.x) > 0 ? -1 : 1) : 1, R = right(F);
      const v = { x: R.x * s * IM_BETTER.deceptionSide + F.x, y: R.y * s * IM_BETTER.deceptionSide + F.y }, d = Math.hypot(v.x, v.y);
      stopDash(D.dash, 'deception');
      D.dash = dash(ctx, p, { dir: unit(v.x, v.y), dist: d, speed: d / IM_BETTER.deception, dur: IM_BETTER.deception, face: ang(F) });
      ctx.emit('gold:imBetter', { stage: 'deception', at: at(p), side: s, id: D.id });
    },
    control(ctx) {
      const p = ctx.p, D = ctx.data, spot = dunkSpot(p, ctx.engine), d = D2(p.pos, spot), T = IM_BETTER.control + IM_BETTER.gather;
      D.route = { a: at(p), b: spot };
      stopDash(D.dash, 'control');
      if (d > 0.3) D.dash = dash(ctx, p, { to: spot, dist: d, speed: Math.max(IM_BETTER.speed, d / T), dur: T, face: Math.atan2(spot.y - p.pos.y, spot.x - p.pos.x) });
      ctx.emit('gold:imBetter', { stage: 'control', at: at(p), to: spot, id: D.id });
    },
    gather(ctx) { const D = ctx.data; ctx.emit('gold:imBetter', { stage: 'gather', at: at(ctx.p), hoop: D.hoop, id: D.id }); },
    destruction(ctx) {
      const p = ctx.p, E = ctx.engine, D = ctx.data, c = D.hoop;
      // the blast: the players close to the rim are blown outward - only if the finish happened
      if (D.dunk?.ok) {
        for (const { q } of opponentsNear(p, E, ctx.status, IM_BETTER.blastR)) {
          const a = ankle(ctx, q, p, { dir: unit(q.pos.x - c.x, q.pos.y - c.y), cause: CAUSE.KNOCKBACK, dur: IM_BETTER.blastDur, name: 'BLOWN AWAY' });
          D.blast.push({ q, ok: a.ok });
        }
      }
      ctx.emit('gold:imBetter', { stage: 'destruction', at: pt(c), victims: D.blast.filter((b) => b.ok).map((b) => b.q), dunk: !!D.dunk?.ok, id: D.id });
    },
  },
  // the beats: through control and gather, every ~0.3 s the defenders close to Gold or his route fall (each once)
  step(ctx, h) {
    const p = ctx.p, E = ctx.engine, D = ctx.data;
    if (ctx.phase !== 'control' && ctx.phase !== 'gather') return;
    D.beatT -= h;
    if (D.beatT > 1e-9) return;
    D.beatT += 0.3; D.beats++;
    for (const { q } of opponentsNear(p, E, ctx.status, IM_BETTER.beatR + 6)) {
      if (D.hit.has(q)) continue;
      if (D2(q.pos, p.pos) > IM_BETTER.beatR && (!D.route || offRoute(D.route.a, D.route.b, q.pos) > 2.5)) continue;
      D.hit.add(q);
      const a = ankle(ctx, q, p, { dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y) });
      ctx.emit('gold:imBetter', { stage: 'beat', at: at(q), victim: q, beat: D.beats, ok: a.ok, id: D.id });
    }
  },
  // the reverse dunk through the shared finish (impact, crater and points by the shared rules: 2)
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer);
    stopDash(D.dash, 'reverse'); release(ctx, 'reverse');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    let r;
    if (pl) {
      pl.block.unblockable(p, { by: 'all', dur: IM_BETTER.unblockable, source: 'gold.imBetter', untilAct: ACT.DUNK });   // (q14-protect3: to the dunk's end)
      r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
      if (!r?.ok && !r?.buffered) r = pl.actions.start(p, ACT.DUNK, { oop: true }, { force: true });
    } else r = E.launchExact(p, E.attackHoop(p), { timeout: 1.2 });
    D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
    ctx.emit('gold:imBetter', { stage: 'reverse', at: at(p), hoop: D.hoop, ok: D.dunk.ok, id: D.id });
    return D.dunk.ok ? { ok: true, result: { dunk: true, beats: [...D.hit].map((q) => q.name) } } : { ok: false, reason: D.dunk.reason || 'no finish' };
  },
});

// ================================================================ T: Zone GOLD VISION
export const VISION_STATUS = 'gold.vision.hands';
export const VISION_CAPS = Object.freeze({
  'pass.speed': { mul: VISION.passSpeed }, 'dribble.speedMul': { mul: VISION.dribbleSpeed },
  'dribble.charges': { add: VISION.extraDribble }, 'dribble.distMul': { mul: VISION.dribbleDist },
});
registerZone({
  id: 'gold.vision', name: 'GOLD VISION', style: ID, dur: VISION.dur,
  blurb: 'Passes 50 % faster, dribbles 25 % faster and farther, one more dribble.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'pass', kind: 'general', tag: 'passing', text: 'Passes 50 % faster' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'Dribbles 25 % faster and farther, one more dribble' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (pl) pl.mods.apply(p, { family: VISION.family, by: p, source: 'gold.vision', caps: { ...VISION_CAPS }, dur: ctx.left, name: 'GOLD VISION', show: false });
    else ctx.apply(p, { id: VISION_STATUS, name: 'GOLD VISION', cat: 'buff', family: VISION.family, caps: { handSpeed: { mul: VISION.dribbleSpeed } }, dur: ctx.left, show: false });
    ctx.emit('gold:vision', { stage: 'on', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (pl) pl.mods.remove(p, VISION.family, p);
    ctx.layer.status.remove(p, VISION_STATUS, 'zone end');
    ctx.emit('gold:vision', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'GOLD', title: 'The Streetball Demon', rarity: 'miracle',
  desc: 'Point guard (Basketball: Zero Gold, the 2026-07-04 rework; Nash Gold Jr.). Controls the rhythm of every possession.',
  blurb: 'Street handles, passes nobody can read, forced returns, pressure that strips the ball - then a different level.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'gold.streetDribble', a2: { onBall: 'gold.needlePass', offBall: 'gold.pressure' } },
  moves: [['C', 'STREET DRIBBLE > ELBOW PASS > RETURN PASS'], ['V', 'NEEDLE PASS (ball) / PRESSURE > CATCH'], ['G', AWAKEN.name],
    ['C', 'CHAIN HANDLES > DRIVE / FAKE DRIVE (awakened)'], ['V', 'GOLDEN EYE (awakened)'], ['B', "I'M BETTER (awakened)"], ['T', 'GOLD VISION']],
  zoneInfo: [{ id: 'gold.vision', name: 'GOLD VISION', blurb: 'Passes 50 % faster, dribbles 25 % faster and farther, one more dribble.' }],
  zones: ['gold.vision'],
  awakening: {
    id: 'gold.awaken', name: AWAKEN.name, requires: null, dur: AWAKEN.dur, endOnSpent: false,
    slots: { a1: 'gold.chainHandles', a2: 'gold.goldenEye', a3: 'gold.imBetter' }, cine: AWAKEN.cine,
    check(ctx) { return AWAKEN.requiresBall && !ctx.p.ball ? AWAKEN.toast : null; },
    start(ctx) { ctx.emit('gold:awaken', { stage: 'start', at: at(ctx.p), cine: AWAKEN.cine }); },
    end(ctx, why) { ctx.emit('gold:awaken', { stage: 'end', at: at(ctx.p), why: why ?? null }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): the Street Dribble / Needle ankle radius, the Pressure reach, the Catch range,
    // the I'm Better front cone
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const ring = (r, col, n = 48) => { for (let i = 0; i < n; i += 2) { const a = (i / n) * Math.PI * 2; dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, col); } };
      ring(STREET.ankleRadius, PALETTE.main);
      if (!p.ball) { ring(PRESSURE.reach, PALETTE.amber, 36); ring(CATCH.range, PALETTE.bronze, 72); }
      const F = toHoop(p, layer.engine), f = Math.atan2(F.y, F.x);
      for (const a of [f - IM_BETTER.frontCone, f + IM_BETTER.frontCone]) for (let r = 1; r <= IM_BETTER.frontRange; r += 0.5) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PALETTE.yellow);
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
