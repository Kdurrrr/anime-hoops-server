// KIRA (request 12 §15; docs/anime/kira.md). Gameplay only: registers the Style, its abilities and its Zone on import,
// headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load. Conditional curses and punished actions, not a pile of stuns: the
// marked opponent decides whether the curse lands. The real customised player animates every move.
//
//   C (with ball)  kira.writtenFate     WRITTEN FATE: a writing gesture; the opponent in front is marked and knocked
//                                       down; Kira keeps the ball (nothing is forced afterwards)
//   C (no ball)    kira.heartAttack     HEART ATTACK: marks an opponent (the holder first). His third dribble burst,
//                                       his pump fake or his shot (the committed-action feed: refused presses never
//                                       count) and he collapses; the ball goes loose. The mark lapses unused
//   V (with ball)  kira.deathDrive      DEATH DRIVE: a low compression, then a very fast straight dash with the ball,
//                                       kept inside the court
//   V (no ball)    kira.causeOfDeath    CAUSE OF DEATH: an opponent standing still (or holding without dribbling) is
//                                       warned, then struck by a heavy crossing streak; moving out of the spot beats it
//   G              GOD OF THE NEW WORLD the Awakening (no ball needed); 2.9 s live cinematic
//   C (awakened)   kira.newWorld        NEW WORLD (once, 15 s): Kira faster (run, dribble, shot prep); the opponents'
//                                       court goes dark and every 12 ft one covers he trips (immunity, at most 3)
//   B (awakened)   kira.finalJudgment   FINAL JUDGMENT (once, with the ball): the whole enemy team frozen; he runs in
//                                       and dunks, unblockable (the points are the world's)
//   T              kira.manipulator     MANIPULATOR: the team shoots faster, opponents run slower; a pass of his
//                                       caught inside the arc in finishing range becomes an unblockable dunk
// No per-athlete Style record: the curses live in play.feed watches and statuses on the target, so the kit works
// borrowed. Every outcome emits 'kira:*' bus events with exact positions; fx / sfx / cine draw from them.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND, CAUSE as ANKLE_CAUSE } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { rimOf, faceBody } from '../../play/shoot.js';
import { P } from '../../parity/index.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, WRITE, DRIVE, HEART, CAUSE, AWAKEN, WORLD, FINAL, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, moveDir, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';
import { pickFront } from '../../core/targeting.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const NEEDS_PLAY = 'needs the play layer';
const IFRAMES = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.IFRAME, ph], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, ph]]);
const DRIBBLE = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
const rimC = (E, p) => { const h = E.attackHoop(p); return h ? rimOf(h) : null; };
const hoopD = (E, p) => { const r = rimC(E, p); return r ? Math.hypot(r.x - p.pos.x, r.y - p.pos.y) : Infinity; };
const toRim = (E, p) => { const r = rimC(E, p); return r ? unit(r.x - p.pos.x, r.y - p.pos.y) : unit(Math.cos(p.bodyFacing ?? 0), Math.sin(p.bodyFacing ?? 0)); };
const angOf = (v) => Math.atan2(v.y, v.x);
const speedOf = (p) => Math.hypot(p.vel?.x || 0, p.vel?.y || 0);
const faceOf = (q) => unit(Math.cos(q.bodyFacing ?? q.facing ?? 0), Math.sin(q.bodyFacing ?? q.facing ?? 0));

// a cine / ankle window that refuses an ability's knockdown on q: i-frames of a cinematic, the ball or an ability steal
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
// a knockdown (the play layer's ragdoll, else the engine's)
function fell(L, by, q, { tier = 'medium', dir, dur, source, to }) {
  const pl = playOf(L);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by, tier, dir, dur, to, seed: tick(L) })?.ok;
  return !!L.engine.knockdown(q, dur, dir, { by, source, name: 'KIRA', ankle: false });
}
// the ball out of q's hands (or out of the air: his shot) - a forced turnover
function turnover(L, by, q, dir) {
  const pl = playOf(L), v = { vx: dir.x * HEART.looseSpeed, vy: dir.y * HEART.looseSpeed, vz: 4 };
  if (!pl) return q.ball ? !!L.engine.knockLoose(q, by, v)?.ok : false;
  if (q.ball) return !!pl.ball.loose(q, { by, vel: v, why: 'curse', anyPhase: true })?.ok;
  const b = (L.engine.gameBalls?.() || []).find((x) => !x.heldBy && (x.shot?.by === q || x.by === q || x.lastTouch === q)) || null;
  return b ? !!pl.ball.loose(b, { by, vel: v, why: 'curse' })?.ok : false;
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// Written Fate's target: the nearest standing opponent in front within WRITE.r
// (request 14 F-A: the forgiving front pick - a touch radius, prediction, line-of-sight priority, cones >= 0.8 rad)
export function fateTarget(L, p, dir = aimOf(L, p)) {
  return pickFront(p, L.engine, { dir, range: WRITE.r, cone: WRITE.cone, status: L.status, filter: (q) => validOpp(L, p, q) })?.q || null;
}
// is q under one of p's Heart Attack marks?
export const markedBy = (L, p, q) => !!playOf(L)?.feed?.list(q)?.some((W) => W.by === p && W.source === IDS.heartAttack && W.state === 'live');
const pickAimed = (L, p, list, intent) => {
  const dir = aimOf(L, p, intent);
  return list.map((q) => ({ q, k: angleBetween(dir, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }) + D2(p.pos, q.pos) * 0.01 })).sort((a, b) => a.k - b.k)[0].q;
};
// Heart Attack's target: the enemy holder in range first, else the opponent the aim points at
export function heartTarget(L, p, intent = {}) {
  const list = L.engine.opponentsOf(p).filter((q) => validOpp(L, p, q) && !q.down && D2(p.pos, q.pos) <= HEART.range && !markedBy(L, p, q));
  if (!list.length) return null;
  return list.find((q) => q.ball) || pickAimed(L, p, list, intent);
}
// Cause of Death may take q: standing still, or holding the ball without a dribble burst
export function causeOk(L, q) {
  if (speedOf(q) < CAUSE.still) return true;
  return !!q.ball && !playOf(L)?.dribble?.burst?.(q);
}
export function causeTarget(L, p, intent = {}) {
  const list = L.engine.opponentsOf(p).filter((q) => validOpp(L, p, q) && !q.down && D2(p.pos, q.pos) <= CAUSE.range);
  if (!list.length) return { why: TOAST.noTarget };
  const ok = list.filter((q) => causeOk(L, q));
  if (!ok.length) return { why: TOAST.moving };
  return { q: ok.find((q) => q.ball) || pickAimed(L, p, ok, intent) };
}

// ================================================================ C on ball: WRITTEN FATE
registerAbility({
  id: IDS.writtenFate, name: 'WRITTEN FATE', kind: 'base', cooldown: WRITE.cooldown, icon: ICONS.writtenFate,
  ai: { cat: 'move', risk: 0.15, dist: WRITE.r },
  desc: 'With the ball: a short writing gesture; the opponent in front of you is marked and knocked down. You keep the ball.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['write', WRITE.write], ['mark', WRITE.mark], ['after', 0.1]],
  commitAt: 'write', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a target in front and the shared knockdown' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    if (!fateTarget(ctx.layer, ctx.p, aimOf(ctx.layer, ctx.p, ctx.intent))) return TOAST.noTarget;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = fateTarget(L, p, aimOf(L, p, ctx.intent));
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['write', WRITE.write], ['mark', WRITE.mark]], { protect: IFRAMES(['write', 'mark']), move: 'locked' });
    ctx.emit('kira:fate', { stage: 'write', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  enter: { mark(ctx) { const q = ctx.data.q; ctx.emit('kira:fate', { stage: 'mark', at: at(ctx.p), victim: q, to: q ? at(q) : null }); } },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, q = ctx.data.q, pl = playOf(L);
    release(ctx, 'after');
    if (!q || !validOpp(L, p, q) || q.down || D2(p.pos, q.pos) > WRITE.r + 3) { ctx.emit('kira:fate', { stage: 'miss', at: at(p) }); return { ok: false, reason: 'gone', end: true }; }
    if (refusedBy(pl, q)) { ctx.emit('kira:fate', { stage: 'refused', at: at(p), victim: q, to: at(q) }); return { ok: false, reason: 'refused', end: true }; }
    const ok = fell(L, p, q, { dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), dur: WRITE.down, source: IDS.writtenFate });
    ctx.emit('kira:fate', { stage: 'hit', at: at(p), victim: q, to: at(q), ok });
    return { ok: true, result: { victim: q.name }, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C off ball: HEART ATTACK
// the curse lives in a play.feed watch on the target (not in this run, which ends at the cast): his committed
// dribble bursts, pump fakes and shots count; the first goal reached resolves it once
function curse(L, p, q, W, kind) {
  const E = L.engine, pl = playOf(L);
  W.end('cursed');
  L.status.remove(q, STATUS.marked, 'cursed');
  if (!E.inPlay(q)) return;
  if (refusedBy(pl, q)) { L.bus.emit('kira:heart', { who: p, stage: 'refused', at: at(p), victim: q, to: at(q), kind }); return; }
  const dir = faceOf(q);
  const lost = turnover(L, p, q, dir);
  const ok = q.down ? true : fell(L, p, q, { tier: 'light', dir: { x: -dir.x, y: -dir.y }, dur: HEART.down, source: IDS.heartAttack });
  L.bus.emit('kira:heart', { who: p, stage: 'curse', at: at(p), victim: q, to: at(q), kind, ok, lost });
}
registerAbility({
  id: IDS.heartAttack, name: 'HEART ATTACK', kind: 'base', cooldown: HEART.cooldown, icon: ICONS.heartAttack,
  ai: { cat: 'steal', risk: 0.05, dist: HEART.range },
  desc: 'Without the ball: mark an opponent (the ball carrier first). If he dribbles three times, pump fakes or shoots before it fades (15 s), he collapses and loses the ball.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['cast', HEART.cast], ['after', 0.05]],
  commitAt: 'cast', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a feed watch and the shared knockdown; the curse outlives the cast' },
  check(ctx) {
    if (!playOf(ctx.layer)?.feed) return NEEDS_PLAY;
    if (!heartTarget(ctx.layer, ctx.p, ctx.intent)) return TOAST.noHolder;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = heartTarget(L, p, ctx.intent);
    occupy(ctx, [['cast', HEART.cast]], { move: 'slow' });
    ctx.emit('kira:heart', { stage: 'write', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, q = ctx.data.q, pl = playOf(L);
    release(ctx, 'cast');
    if (!q || !validOpp(L, p, q)) { ctx.emit('kira:heart', { stage: 'miss', at: at(p) }); return { ok: false, reason: 'gone', end: true }; }
    const W = pl.feed.watch(q, {
      by: p, source: IDS.heartAttack, kinds: ['dribble', 'pumpFake', 'shot'], dur: HEART.dur,
      until: { dribble: HEART.dribbles, pumpFake: HEART.pumpFakes, shot: HEART.shots },
      onEvent: (w, e) => { if (w.state === 'live') L.bus.emit('kira:heart', { who: p, stage: 'count', at: at(p), victim: q, to: at(q), kind: e.kind, n: e.n, need: w.until_n?.[e.kind] ?? null }); },
      onReach: (w, kind) => curse(L, p, q, w, kind),
    });
    // the mark the HUD shows on him (it goes when the curse resolves or the watch ends)
    ctx.apply(q, { id: STATUS.marked, name: 'HEART ATTACK', cat: 'debuff', family: STATUS.marked, show: true, dur: HEART.dur, caps: {} });
    const offEnd = L.bus.on('feed:end', (e) => {
      if (e.W !== W) return;
      offEnd();
      L.status.remove(q, STATUS.marked, 'ended');
      if (e.why !== 'cursed') L.bus.emit('kira:heart', { who: p, stage: 'fade', at: at(p), victim: q, why: e.why });
    });
    ctx.emit('kira:heart', { stage: 'mark', at: at(p), victim: q, to: at(q), dur: HEART.dur });
    return { ok: true, result: { victim: q.name }, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V on ball: DEATH DRIVE
registerAbility({
  id: IDS.deathDrive, name: 'DEATH DRIVE', kind: 'base', cooldown: DRIVE.cooldown, icon: ICONS.deathDrive,
  ai: { cat: 'move', risk: 0.2, dist: DRIVE.dist },
  desc: 'With the ball: a low compression, then a very fast straight-line dash (about 26 ft) where you aim. It stops at the edge of the court.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['crouch', DRIVE.crouch], ['dash', DRIVE.dur], ['settle', DRIVE.settle]],
  commitAt: 'crouch', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'a carried dash through the shared movement' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    const i = ctx.intent?.dir;
    const dir = i && (i.x || i.y) ? unit(i.x, i.y) : (moveDir(L, p, {}) || toRim(E, p));
    // the endpoint stays inside the court (request: no out-of-bounds glitch)
    const end = E.clampToBounds(p.pos.x + dir.x * DRIVE.dist, p.pos.y + dir.y * DRIVE.dist, DRIVE.edge);
    D.dir = dir; D.dist = Math.max(0, Math.hypot(end.x - p.pos.x, end.y - p.pos.y)); D.from = at(p); D.to = { x: end.x, y: end.y };
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, angOf(dir));
    occupy(ctx, [['crouch', DRIVE.crouch], ['dash', DRIVE.dur]], { protect: DRIBBLE(['crouch', 'dash']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('kira:drive', { stage: 'crouch', at: at(p), dir, to: D.to, dist: D.dist });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (D.dist > 0.05) {
        const r = pl ? pl.move.dash(p, { dir: D.dir, dist: D.dist, dur: DRIVE.dur, speed: D.dist / DRIVE.dur, ball: 'carry', act: slotId(ctx.ab.id), face: angOf(D.dir) })
          : ctx.engine.drive(p, { dir: D.dir, dist: D.dist, speed: D.dist / DRIVE.dur, dur: DRIVE.dur, ball: 'carry' });
        D.dash = r?.ok ? r.handle : null;
      }
      ctx.emit('kira:drive', { stage: 'dash', at: at(p), dir: D.dir, to: D.to, dist: D.dist, dur: DRIVE.dur });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopDash(D, 'dash', 'settle');
    release(ctx, 'settle');
    ctx.emit('kira:drive', { stage: 'end', at: at(p), from: D.from, dir: D.dir, ball: !!p.ball });
    return { ok: !!p.ball, reason: p.ball ? null : 'ball lost', result: { moved: +D2(D.from, at(p)).toFixed(1) } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V off ball: CAUSE OF DEATH
registerAbility({
  id: IDS.causeOfDeath, name: 'CAUSE OF DEATH', kind: 'base', cooldown: CAUSE.cooldown, icon: ICONS.causeOfDeath,
  ai: { cat: 'steal', risk: 0.1, dist: CAUSE.range },
  desc: 'Without the ball: an opponent standing still (or holding the ball without dribbling) is warned, then struck by a heavy streak and flattened; the ball goes loose. Moving off the spot in time beats it.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['call', 0.16], ['warn', CAUSE.warn], ['strike', CAUSE.strike], ['after', 0.2]],
  commitAt: 'call', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a still target and the shared heavy knockdown' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const t = causeTarget(ctx.layer, ctx.p, ctx.intent);
    if (!t.q) return t.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = causeTarget(L, p, ctx.intent).q;
    occupy(ctx, [['call', 0.16]], { move: 'slow' });
    ctx.emit('kira:cause', { stage: 'call', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  enter: {
    warn(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q;
      release(ctx, 'warn');
      if (!q) return;
      D.spot = at(q);
      // the streak comes in from Kira's side of him, across the spot
      D.dir = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      ctx.emit('kira:cause', { stage: 'warn', at: at(p), victim: q, to: D.spot, dir: D.dir, dur: CAUSE.warn });
    },
    strike(ctx) { const D = ctx.data; ctx.emit('kira:cause', { stage: 'strike', at: at(ctx.p), to: D.spot, dir: D.dir, dur: CAUSE.strike }); },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, q = D.q, pl = playOf(L);
    if (!q || !D.spot || !validOpp(L, p, q)) { ctx.emit('kira:cause', { stage: 'miss', at: at(p), to: D.spot || null }); return { ok: false, reason: 'gone', end: true }; }
    if (D2(q.pos, D.spot) > CAUSE.dodge || (q.z || 0) > 3) { ctx.emit('kira:cause', { stage: 'dodged', at: at(p), victim: q, to: D.spot, dir: D.dir }); return { ok: false, reason: 'dodged', end: true }; }
    if (refusedBy(pl, q)) { ctx.emit('kira:cause', { stage: 'refused', at: at(p), victim: q, to: at(q) }); return { ok: false, reason: 'refused', end: true }; }
    const lost = q.ball ? turnover(L, p, q, D.dir) : false;
    const to = E.clampToBounds(q.pos.x + D.dir.x * CAUSE.push, q.pos.y + D.dir.y * CAUSE.push, 1);
    const ok = fell(L, p, q, { tier: 'heavy', dir: D.dir, to: { x: to.x, y: to.y }, dur: CAUSE.down, source: IDS.causeOfDeath });
    ctx.emit('kira:cause', { stage: 'hit', at: at(p), victim: q, to: D.spot, dir: D.dir, ok, lost });
    return { ok: true, result: { victim: q.name, lost }, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened): NEW WORLD (once, 15 s)
// Kira's boost is a mods family; the opponents' dark court is a visibility effect for them; their trips come from
// play.feed 'move' watches (ground actually covered), with an immunity after each and a cap per opponent
function worldOff(ctx, why) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.off || !D.on) return;
  D.off = true;
  pl?.mods.remove(p, STATUS.world);
  for (const T of D.T?.values() || []) T.W?.end?.(why);
  D.dark?.end?.(why);
  L.bus.emit('kira:world', { who: p, stage: 'end', at: at(p), why, trips: D.trips || 0 });
}
registerAbility({
  id: IDS.newWorld, name: 'NEW WORLD', kind: 'ultimate', cooldown: 0, uses: WORLD.uses, icon: ICONS.newWorld,
  ai: { cat: 'move', risk: 0.05 },
  desc: 'Awakened, once: 15 seconds. You run, dribble and shoot faster; the opponents\' court goes dark, and an opponent who keeps moving trips (every 12 ft, at most three times).',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['call', 0.3], ['world', WORLD.dur]],
  commitAt: 'call', resolveAt: { phase: 'world', at: 0 },
  cancelOn: ['dead'],
  overlap: true,                       // he keeps playing (and using V) through the 15 s
  copy: { ok: false, why: 'an awakened state (request 12 §27: not automatically copyable)' },
  check(ctx) {
    if (!playOf(ctx.layer)?.feed) return NEEDS_PLAY;
    if (busyMove(ctx.p)) return 'busy';
    return null;
  },
  start(ctx) {
    ctx.onEnd(() => worldOff(ctx, 'end'));
    ctx.emit('kira:world', { stage: 'call', at: at(ctx.p) });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.on = true;
    pl.mods.apply(p, { family: STATUS.world, by: p, source: IDS.newWorld, name: 'NEW WORLD', show: true, dur: WORLD.dur + 0.1,
      caps: { 'move.run': { mul: WORLD.run }, 'move.ballRun': { mul: WORLD.run }, 'dribble.speedMul': { mul: WORLD.dribble }, 'dribble.charges': { add: WORLD.charges }, 'shoot.prep': { mul: WORLD.prep } } });
    D.dark = L.visibility?.effect?.({ observers: 'opponents', by: p, kind: 'dark', amt: WORLD.dark, dur: WORLD.dur, source: IDS.newWorld }) || null;
    D.T = new Map(); D.trips = 0;
    for (const q of E.opponentsOf(p)) {
      if (!validOpp(L, p, q)) continue;
      const T = { base: 0, immune: -Infinity, n: 0, W: null };
      T.W = pl.feed.watch(q, {
        by: p, source: IDS.newWorld, kinds: ['move'], dur: WORLD.dur,
        onEvent: (W) => {
          const now = L.now();
          if (now < T.immune || q.down || T.n >= WORLD.maxTrips) { T.base = W.counts.move; return; }
          if (W.counts.move - T.base < WORLD.step) return;
          T.base = W.counts.move; T.immune = now + WORLD.immune;
          if (refusedBy(pl, q)) { L.bus.emit('kira:world', { who: p, stage: 'refused', at: at(p), victim: q }); return; }
          const v = speedOf(q) > 0.5 ? unit(q.vel.x, q.vel.y) : faceOf(q);
          const ok = pl.ankle?.trigger ? !!pl.ankle.trigger(q, p, { cause: ANKLE_CAUSE.ABILITY_ANKLE, dir: v, down: WORLD.trip, source: IDS.newWorld })?.ok
            : fell(L, p, q, { tier: 'light', dir: v, dur: WORLD.trip, source: IDS.newWorld });
          if (ok) { T.n++; D.trips++; }
          L.bus.emit('kira:world', { who: p, stage: 'trip', at: at(p), victim: q, to: at(q), ok, n: T.n });
        },
      });
      D.T.set(q, T);
    }
    ctx.emit('kira:world', { stage: 'on', at: at(p), dur: WORLD.dur, n: D.T.size });
    return { ok: true };
  },
  end(ctx) { worldOff(ctx, 'end'); },
});

// ================================================================ B (awakened): FINAL JUDGMENT (once)
// the whole enemy team frozen (play.time, scale 0), Kira's own run to the rim and an unblockable finish; the score is
// the world's
function judgmentOff(ctx, why) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.off) return;
  D.off = true;
  stopDash(D, 'dash', why);
  pl?.time.clearBy({ by: p, source: IDS.finalJudgment });
  L.bus.emit('kira:final', { who: p, stage: 'end', at: at(p), why, scored: !!D.scored });
}
registerAbility({
  id: IDS.finalJudgment, name: 'FINAL JUDGMENT', kind: 'ultimate', cooldown: 0, uses: FINAL.uses, icon: ICONS.finalJudgment,
  ai: { cat: 'shot', risk: 0 },
  desc: 'Awakened, once, with the ball: the whole enemy team is frozen while you run in and dunk. Nothing can block it.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['write', FINAL.write], ['run', FINAL.runMax], ['finish', 2]],
  commitAt: 'write', resolveAt: { phase: 'run', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only cinematic' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!ctx.p.ball) return TOAST.needBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.frozen = [];
    for (const q of E.opponentsOf(p)) {
      if (!validOpp(L, p, q)) continue;
      const e = pl.time.apply(q, { scale: 0, by: p, source: IDS.finalJudgment, dur: FINAL.freeze, name: 'FINAL JUDGMENT', attack: GUARD_CATS.TIME });
      if (e) D.frozen.push(q); else ctx.emit('kira:final', { stage: 'refused', at: at(p), victim: q });
    }
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['write', FINAL.write], ['run', FINAL.runMax]], { protect: IFRAMES(['write', 'run']), move: 'locked' });
    ctx.onEnd(() => judgmentOff(ctx, 'end'));
    ctx.emit('kira:final', { stage: 'write', at: at(p), frozen: D.frozen.slice(), dur: FINAL.freeze });
  },
  resolve(ctx) {
    const E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), r = rimC(E, p);
    if (!p.ball || !r) { ctx.emit('kira:final', { stage: 'miss', at: at(p) }); return { ok: false, reason: 'ball lost', end: true }; }
    const d = Math.hypot(r.x - p.pos.x, r.y - p.pos.y), u = unit(r.x - p.pos.x, r.y - p.pos.y), dist = Math.max(0, d - FINAL.stopShort);
    D.runT = Math.max(0.15, Math.min(FINAL.runMax, dist / FINAL.runSpeed));
    if (dist > 0.05) { const m = pl.move.dash(p, { dir: u, dist, dur: D.runT, speed: dist / D.runT, ball: 'carry', act: slotId(ctx.ab.id), face: angOf(u), fullCourt: true }); D.dash = m?.ok ? m.handle : null; }
    ctx.emit('kira:final', { stage: 'run', at: at(p), dir: u, dist });
    return { ok: true };
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p, pl = playOf(ctx.layer);
    if (ctx.phase !== 'run' || D.fin || ctx.phaseT < (D.runT ?? 0) - 1e-9) return;
    D.fin = true;
    stopDash(D, 'dash', 'rim');
    release(ctx, 'finish');
    if (!p.ball) { ctx.emit('kira:final', { stage: 'miss', at: at(p) }); ctx.next(); return; }
    pl.block.unblockable(p, { by: 'all', dur: FINAL.guard, source: IDS.finalJudgment });
    const kind = pl.finish.kind(p) === 'layup' ? 'layup' : 'dunk';
    const f = pl.finish.alleyOop(p, { ability: true, kind, hang: FINAL.hang, args: { oop: false, force: true } });
    on(ctx, EV.BALL_SCORE, (e) => { if (D.scored) return; if ((e.who || e.by) === p) { D.scored = true; ctx.emit('kira:final', { stage: 'score', at: at(p) }); } });
    ctx.emit('kira:final', { stage: 'finish', at: at(p), kind, ok: !!(f?.ok || f?.buffered) });
    ctx.next();
  },
  end(ctx) { release(ctx, 'end'); judgmentOff(ctx, 'end'); },
});

// ================================================================ T: Zone MANIPULATOR
// the team's shots faster, the opponents slower (mods per athlete, given to newcomers), and a pass of his caught
// inside the arc within finishing range becomes the play layer's own unblockable dunk (never forced on a receiver who
// cannot finish there)
function zoneMods(L, p, D) {
  const E = L.engine, pl = playOf(L);
  if (!pl) return;
  for (const q of E.participants()) {
    if (q.anime?.layer !== L || !E.inPlay(q) || D.has.has(q)) continue;
    const mate = E.sameTeam(p, q);
    D.has.add(q);
    pl.mods.apply(q, { family: mate ? STATUS.team : STATUS.slow, by: p, source: IDS.zone, dur: D.left, name: 'MANIPULATOR', show: false,
      caps: mate ? { 'shoot.prep': { mul: ZONE.prep }, 'shoot.release': { mul: ZONE.release } } : { 'move.run': { mul: ZONE.slow }, 'move.ballRun': { mul: ZONE.slow } } });
  }
}
registerZone({
  id: IDS.zone, name: 'MANIPULATOR', style: ID, dur: ZONE.dur,
  blurb: 'Your whole team shoots faster, opponents are slowed, and your pass caught inside the arc in finishing range becomes an unblockable dunk.',
  components: [
    { id: 'shoot', kind: 'general', tag: 'shoot', text: 'Your team shoots faster' },
    { id: 'slow', kind: 'general', tag: 'move', text: 'Opponents are slowed' },
    { id: 'dunk', kind: 'general', tag: 'pass', text: 'Your pass into the 2-point area: an unblockable dunk' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = L.engine;
    D.has = new Set(); D.left = ctx.left; D.lock = new Map(); D.n = 0;
    zoneMods(L, p, D);
    if (pl) D.off = L.bus.on(EV.PASS_CATCH, (e) => {
      const q = e.who;
      if (e.from !== p || !q || q === p || !E.sameTeam(p, q) || !E.inPlay(q) || q.down || !q.ball) return;
      if ((D.lock.get(q) ?? -Infinity) > L.now()) return;
      if (hoopD(E, q) >= P('shoot.range.three', q)) return;
      const kind = pl.finish.kind(q);
      if (kind !== 'dunk' && kind !== 'layup') return;      // out of finishing range: nothing is forced
      D.lock.set(q, L.now() + ZONE.lock);
      pl.block.unblockable(q, { by: 'all', dur: ZONE.guard, source: IDS.zone });
      pl.actions.end(q, 'manipulator', 'catch');
      let f = pl.finish.alleyOop(q, { ability: true, kind: 'dunk', hang: 0.25, args: { oop: false, force: true } });
      if (!f?.ok && !f?.buffered) f = pl.finish.alleyOop(q, { ability: true, kind: 'layup', args: { oop: false, force: true } });
      L.bus.emit('kira:zone', { who: p, stage: 'dunk', at: at(p), mate: q, to: at(q), ok: !!(f?.ok || f?.buffered) });
    });
    L.bus.emit('kira:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  step(ctx) { const D = ctx.data; D.left = ctx.left; D.n++; if (D.n % 30 === 0) zoneMods(ctx.layer, ctx.p, D); },
  end(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.off?.();
    for (const q of D.has || []) { pl?.mods.remove(q, STATUS.team, p); pl?.mods.remove(q, STATUS.slow, p); }
    L.bus.emit('kira:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'KIRA', title: 'God of the New World', rarity: 'limited', limited: true,
  desc: 'A calculating curse-writer (Basketball: Zero Kira). Mark a man and let his own dribbles, fakes and shots finish him; knock down the man in front, drive in a straight line, flatten a standing opponent; awakened, a dark court where running trips them, and one frozen, free bucket.',
  blurb: 'Mark them. Their own moves do the rest.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.writtenFate, offBall: IDS.heartAttack }, a2: { onBall: IDS.deathDrive, offBall: IDS.causeOfDeath } },
  moves: [['C', 'WRITTEN FATE (ball) / HEART ATTACK (no ball)'], ['V', 'DEATH DRIVE (ball) / CAUSE OF DEATH (no ball)'], ['G', AWAKEN.name], ['C', 'NEW WORLD (awakened, once, 15 s)'], ['B', 'FINAL JUDGMENT (awakened, once)'], ['T', 'MANIPULATOR']],
  zoneInfo: [{ id: IDS.zone, name: 'MANIPULATOR', blurb: 'Team shoots faster; opponents slowed; your pass into the paint area becomes an unblockable dunk.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.newWorld, a3: IDS.finalJudgment }, cine: IDS.cine,
    start(ctx) { ctx.emit('kira:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('kira:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.06) dot(p.pos.x + Math.cos(a) * WRITE.r, p.pos.y + Math.sin(a) * WRITE.r, PALETTE.red);
      for (let a = 0; a < Math.PI * 2; a += 0.02) dot(p.pos.x + Math.cos(a) * HEART.range, p.pos.y + Math.sin(a) * HEART.range, PALETTE.violet);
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
