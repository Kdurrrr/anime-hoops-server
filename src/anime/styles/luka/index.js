// LUKA (Luka Doncic; request 12 §23; docs/anime/luka.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load. Everything is basketball: footwork, hesitation, pace, angles. The
// real customised player animates every move; the athlete's likeness is never drawn.
//
//   C (with ball)  luka.isolation        ISOLATION (60 s): high dribble, hesitation, crossover, forward threat, sharp
//                                         pullback; the defenders in front go down; unlocks C Stepback + V Magic Drive
//   C follow-up    luka.stepback         STEPBACK: forward threat, plant, two hops back, gather, a blockable assisted
//                                         jump shot released from the final spot
//   V follow-up    luka.magicDrive       MAGIC DRIVE: hesitation, then a burst at the rim on a slight angle; close in it
//                                         finishes (layup / dunk), farther out it unlocks C Floater + V Magic Sneak Pass
//   C follow-up    luka.floater          FLOATER: a soft quick one-handed shot (own odds); ordinary blocks can't touch
//                                         its first instant (hard to block, not unblockable)
//   V follow-up    luka.magicSneakPass   MAGIC SNEAK PASS: a floater gather, then a protected pass to a teammate
//   V              luka.illusion         LUKA ILLUSION (60 s): 5 s of opponents moving at half speed; no dribble or
//                                         shot for him (the ball is NOT protected); at the end the opponents go back to
//                                         where they were when it began (positions only). V meanwhile:
//   V follow-up    luka.magicFullPass    in his back court: an uninterceptable rocket pass that knocks down opponents
//                                         on its path
//   V follow-up    luka.magicBouncePass  in the front court: a protected pass that really meets the floor and bounces
//                                         on to the receiver, knocking down opponents on its path
//   G              THE ONE AND ONLY      the Awakening (WITH the ball); 2.9 s live cinematic
//   C (awakened)   luka.trick            LUKA TRICK (once): left-right footwork; opponents on the path go down; off the
//                                         ball the last step reaches a holder for the shared ability steal. Then C is
//                  luka.angleStepback    ANGLE STEPBACK (once) while he moves: back, then a side step along his run
//                  luka.fakeStepback     FAKE AND STEPBACK (once) while he stands: shot fake, back, a seeded side step
//   B (awakened)   luka.vision           LUKA VISION (once): an enemy holder on his half: the ball taken (the shared
//                                         ability steal), the advance, an alley-oop (a teammate's, else his own); then
//                                         30 s of passes safe from ordinary interceptions
//   T              luka.lukaMagic        LUKA MAGIC: faster dribbles, longer range; each new dribble burst nudges and
//                                         stuns (0.5 s) the opponent in front (once per target per lockout)
// No per-athlete Style record: every move reads its own run (the Illusion's runs are found through ILLUSIONS), so the
// kit works borrowed (Chrollo's Creator's Secret through layer.moveset). Every outcome emits 'luka:*' bus events with
// exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, cooldownKey } from '../../core/ability.js';
import { EV, ACT, PROT, PROT_KIND, PASS_CAT, CAUSE } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { rimOf, faceBody } from '../../play/shoot.js';
import { P } from '../../parity/index.js';
import { PHYS } from '../../../hoop.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, ISO, STEP, DRIVE, FLOAT, SNEAK, ILLUS, FULL, BOUNCE, AWAKEN, TRICK, ANGLE, FAKE, VISION, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, rot, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const NEEDS_PLAY = 'needs the play layer';
const IFRAMES = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.IFRAME, ph], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, ph]]);
const DRIBBLE = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
const BALLSAFE = (phases) => [...IFRAMES(phases), ...phases.map((ph) => [PROT.BALL, PROT_KIND.IFRAME, ph])];
const rimC = (E, p) => { const h = E.attackHoop(p); return h ? rimOf(h) : null; };
const hoopD = (E, p) => { const r = rimC(E, p); return r ? Math.hypot(r.x - p.pos.x, r.y - p.pos.y) : Infinity; };
const toRim = (E, p) => { const r = rimC(E, p); return r ? unit(r.x - p.pos.x, r.y - p.pos.y) : unit(Math.cos(p.bodyFacing ?? 0), Math.sin(p.bodyFacing ?? 0)); };
const angOf = (v) => Math.atan2(v.y, v.x);
const otherSlot = (slot) => (slot === 'a1' ? 'a2' : 'a1');
const speedOf = (p) => Math.hypot(p.vel?.x || 0, p.vel?.y || 0);

// the black-and-white grade every player sees (visibility effects for both teams: the court is his)
function grey(L, p, o) {
  const V = L.visibility;
  if (!V?.effect) return null;
  const a = V.effect({ observers: 'team', by: p, kind: 'desat', ...o }), b = V.effect({ observers: 'opponents', by: p, kind: 'desat', ...o });
  return { end: (why) => { a?.end?.(why); b?.end?.(why); } };
}
// a cine / ankle window that refuses an ability's knockdown on q: i-frames of a cinematic, the ball or an ability steal
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
// a scripted leg (the play layer's dash, else the engine's drive); face: an angle the body keeps (a stepback faces the
// rim while it goes back); plant: stop dead at the end
function dashLeg(ctx, key, who, { dir, dist, dur, ball = 'carry', face = null, plant = false }) {
  const pl = playOf(ctx.layer), D = ctx.data;
  stopDash(D, key, 'next');
  if (dist <= 0.05) return null;
  let r;
  if (pl) r = pl.move.dash(who, { dir, dist, dur, speed: dist / Math.max(0.05, dur), ball, plant, act: who === ctx.p ? slotId(ctx.ab.id) : undefined, face: face ?? undefined });
  else r = ctx.engine.drive(who, { dir, dist, speed: dist / Math.max(0.05, dur), dur, ball });
  D[key] = r?.ok ? r.handle : null;
  return r;
}
const halt = (ctx, key = 'dash') => { stopDash(ctx.data, key, 'plant'); ctx.p.vel.x = 0; ctx.p.vel.y = 0; };
// an ability ankle break (the universal one: immunity, restack, the fallen status)
function ankle(ctx, q, dir, dur) {
  const pl = playOf(ctx.layer);
  if (pl?.ankle?.trigger) return !!pl.ankle.trigger(q, ctx.p, { cause: CAUSE.ABILITY_ANKLE, dir, down: dur, source: ctx.ab?.id || IDS.zone })?.ok;
  return !!ctx.engine.knockdown(q, dur, dir, { by: ctx.p, source: ctx.ab?.id || IDS.zone, name: ctx.ab?.name || 'LUKA', ankle: true });
}
// a pass that runs a man over: a light knockdown
function knock(ctx, q, dir, dur) {
  const pl = playOf(ctx.layer);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by: ctx.p, tier: 'light', dir, dur, seed: tick(ctx.layer) })?.ok;
  return !!ctx.engine.knockdown(q, dur, dir, { by: ctx.p, source: ctx.ab?.id, name: ctx.ab?.name, ankle: false });
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// the defender he is working: the nearest standing opponent in front (inside `cone` of dir) within r
export function defenderOf(L, p, dir, r = ISO.r, cone = ISO.cone) {
  const E = L.engine;
  let best = null;
  for (const q of E.opponentsOf(p)) {
    if (!validOpp(L, p, q) || q.down) continue;
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
    if (d > r || (d > 0.6 && angleBetween(dir, v) > cone)) continue;
    if (!best || d < best.d) best = { q, d };
  }
  return best;
}
// the open side: +1 = his left of `dir`, -1 = his right, away from the nearest defender's lateral offset
function openSide(L, p, dir) {
  const d = defenderOf(L, p, dir, 14, 1.6);
  if (!d) return 1;
  const left = { x: -dir.y, y: dir.x }, off = (d.q.pos.x - p.pos.x) * left.x + (d.q.pos.y - p.pos.y) * left.y;
  return off > 0 ? -1 : 1;
}
// the receiver of a Luka pass: the teammate his stick / aim points at (inside cone), else the one nearest the rim
export function lukaMate(L, p, intent = {}, { cone = SNEAK.cone, range = SNEAK.range } = {}) {
  const E = L.engine, r = rimC(E, p);
  const list = E.teammatesOf(p).filter((q) => q !== p && !q.down && !q.ball && E.inPlay(q)).map((q) => ({ q, d: D2(p.pos, q.pos), v: { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y } }))
    .filter((x) => x.d >= 4 && x.d <= range);
  if (!list.length) return null;
  const dir = aimOf(L, p, intent);
  const inCone = list.map((x) => ({ ...x, off: angleBetween(dir, x.v) })).filter((x) => x.off < cone).sort((a, b) => a.off + a.d * 0.004 - (b.off + b.d * 0.004));
  if (inCone.length) return inCone[0].q;
  const rd = (q) => (r ? Math.hypot(r.x - q.pos.x, r.y - q.pos.y) : 0);
  return list.sort((a, b) => rd(a.q) - rd(b.q) || a.d - b.d)[0].q;
}
// is x on p's DEFENSIVE half? (a match only: practice has no halves - there it is always "his" half)
function midX(E) { const hs = E.world?.hoops || []; return hs.length >= 2 ? (hs[0].x + hs[1].x) / 2 : null; }
export function onOwnHalf(E, p, x) {
  if (!E.match) return true;
  const m = midX(E), h = E.attackHoop(p);
  return m == null || !h ? true : (x < m) !== (h.x < m);
}
// the Illusion's pass: the Full Pass in his back court (practice: farther than the arc + 8 ft), else the Bounce Pass
export function illusionPass(L, p) {
  const E = L.engine;
  if (E.match) return onOwnHalf(E, p, p.pos.x) ? IDS.fullPass : IDS.bouncePass;
  return hoopD(E, p) > P('shoot.range.three') + 8 ? IDS.fullPass : IDS.bouncePass;
}
// the enemy holder Luka Vision may read -> { q } | { why }
export function visionTarget(L, p) {
  const E = L.engine;
  const q = E.opponentsOf(p).find((o) => o.ball && validOpp(L, p, o));
  if (!q) return { why: TOAST.noHolder };
  if (!onOwnHalf(E, p, q.pos.x)) return { why: TOAST.side };
  if (D2(p.pos, q.pos) > VISION.range) return { why: TOAST.enemyFar };
  return { q };
}
// the awakened C: Luka Trick until it is used; then, with the ball, Angle Stepback while he moves and Fake and Stepback
// while he stands (each once); read at every press and HUD frame (UH 7:10-7:25)
const usesLeft = (p, id) => { const st = p?.anime?.abil?.get?.(cooldownKey(id)); return !st || st.uses == null || st.uses > 0; };
export function trickSlot(p) {
  if (!p?.ball || usesLeft(p, IDS.trick)) return IDS.trick;
  const moving = speedOf(p) > ANGLE.moving;
  const a = usesLeft(p, IDS.angleStepback), f = usesLeft(p, IDS.fakeStepback);
  if (moving) return a || !f ? IDS.angleStepback : IDS.fakeStepback;
  return f || !a ? IDS.fakeStepback : IDS.angleStepback;
}
trickSlot.ids = [IDS.trick, IDS.angleStepback, IDS.fakeStepback];

// the Illusions running, per athlete (its pass follow-ups bypass the slot it holds)
const ILLUSIONS = new Map();
export const inIllusion = (p) => { const D = ILLUSIONS.get(p); return !!D && D.ctx.phase === 'slow'; };
const slotFree = (ctx) => (ILLUSIONS.has(ctx.p) ? null : slotBusy(ctx));

// one shot from where he stands now: a short status of caps (gone at the release), the universal shot (own odds)
function takeShot(ctx, { status, name, caps, dur, ev, extra = {} }) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, pl = playOf(L), c = rimC(E, p);
  release(ctx, 'shot');
  if (!p.ball) { ctx.emit(ev, { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost' }; }
  if (!pl) { const ok = !!E.shoot(p); ctx.emit(ev, { stage: 'release', at: at(p), ok, ...extra }); return { ok, end: true }; }
  if (c) faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
  if (caps) ctx.apply(p, { id: status, name, cat: 'buff', family: status, show: false, dur, caps });
  const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
  if (!r.ok && !r.buffered) { if (caps) L.status.remove(p, status, 'refused'); ctx.emit(ev, { stage: 'miss', at: at(p), why: r.reason }); return { ok: false, reason: r.reason || 'busy' }; }
  if (caps) { const off = L.bus.on(EV.BALL_RELEASE, (e) => { if (e.who !== p) return; off(); L.status.remove(p, status, 'released'); }); E.after?.(dur + 0.5, off); }
  ctx.emit(ev, { stage: 'release', at: at(p), D: +hoopD(E, p).toFixed(1), rim: c ? { x: c.x, y: c.y, z: c.z } : null, ...extra });
  return { ok: true, end: true, result: { D: +hoopD(E, p).toFixed(1) } };
}

// ================================================================ C: ISOLATION
const ISO_PH = [['read', ISO.read], ['hesi', ISO.hesi], ['cross', ISO.cross], ['threat', ISO.threat], ['pull', ISO.pull], ['react', ISO.react]];
registerAbility({
  id: IDS.isolation, name: 'ISOLATION', kind: 'base', cooldown: ISO.cooldown, icon: ICONS.isolation,
  ai: { cat: 'move', risk: 0.2, dist: ISO.r },
  desc: 'With the ball: a hesitation, a crossover, a forward threat and a sharp pullback. The defenders in front go down. Then: C Stepback, V Magic Drive.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: ISO_PH,
  commitAt: 'read', resolveAt: { phase: 'react', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  followups: { ok: IDS.stepback }, followupWindow: ISO.window,
  copy: { ok: true, why: 'works alone: dribble legs through the shared movement and ankle breaks (Stepback / Magic Drive come with it)', followups: 'own' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    if (inIllusion(ctx.p)) return TOAST.illusion;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    const df = defenderOf(L, p, toRim(ctx.engine, p), 20, 1.2);
    D.F = df ? unit(df.q.pos.x - p.pos.x, df.q.pos.y - p.pos.y) : toRim(ctx.engine, p);
    D.side = openSide(L, p, D.F); D.from = at(p); D.face = angOf(D.F);
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    occupy(ctx, ISO_PH.slice(0, 5), { protect: DRIBBLE(['hesi', 'cross', 'threat', 'pull']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    const total = ISO_PH.reduce((s, x) => s + x[1], 0);
    D.grey = grey(L, p, { amt: ISO.grey, dur: total + 0.25, source: IDS.isolation });
    ctx.emit('luka:iso', { stage: 'read', at: at(p), dir: D.F, side: D.side, defender: df?.q || null });
  },
  enter: {
    hesi(ctx) { ctx.emit('luka:iso', { stage: 'hesi', at: at(ctx.p), dir: ctx.data.F }); },
    cross(ctx) {
      const D = ctx.data, l = { x: -D.F.y * D.side, y: D.F.x * D.side };
      dashLeg(ctx, 'dash', ctx.p, { dir: l, dist: ISO.crossSide, dur: ISO.cross, face: D.face });
      ctx.emit('luka:iso', { stage: 'cross', at: at(ctx.p), dir: l, side: D.side });
    },
    threat(ctx) {
      const D = ctx.data;
      dashLeg(ctx, 'dash', ctx.p, { dir: D.F, dist: ISO.threatDist, dur: ISO.threat, face: D.face, plant: true });
      ctx.emit('luka:iso', { stage: 'threat', at: at(ctx.p), dir: D.F });
    },
    pull(ctx) {
      const D = ctx.data, b = { x: -D.F.x, y: -D.F.y };
      dashLeg(ctx, 'dash', ctx.p, { dir: b, dist: ISO.pullDist, dur: ISO.pull, face: D.face, plant: true });
      ctx.emit('luka:iso', { stage: 'pull', at: at(ctx.p), dir: b });
    },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    halt(ctx);
    release(ctx, 'react');
    const hit = [];
    for (const q of E.opponentsOf(p)) {
      if (!validOpp(L, p, q) || q.down) continue;
      const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
      if (d > ISO.r || (d > 0.6 && angleBetween(D.F, v) > ISO.cone)) continue;
      if (refusedBy(pl, q)) { ctx.emit('luka:iso', { stage: 'refused', at: at(p), victim: q, to: at(q) }); continue; }
      const ok = ankle(ctx, q, unit(v.x, v.y), ISO.down);
      hit.push(q);
      ctx.emit('luka:iso', { stage: 'hit', at: at(p), victim: q, to: at(q), ok });
    }
    const ball = !!p.ball;
    if (ball) L.abilities.unlockFollowup?.(p, otherSlot(ctx.slot), ctx.ab, IDS.magicDrive, ISO.window);
    ctx.emit('luka:iso', { stage: 'end', at: at(p), from: D.from, hit: hit.length, follow: ball });
    return { ok: ball, reason: ball ? null : 'ball lost', result: { hit: hit.length }, followup: ball ? IDS.stepback : false, followupWindow: ISO.window, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C follow-up: STEPBACK
const STEP_PH = [['jab', STEP.jab], ['plant', STEP.plant], ['hop1', STEP.hop1], ['land', STEP.land], ['hop2', STEP.hop2], ['gather', STEP.gather], ['shoot', 0.05]];
registerAbility({
  id: IDS.stepback, name: 'STEPBACK', kind: 'followup', cooldown: 0, icon: ICONS.stepback,
  ai: { cat: 'shot', risk: 0.25 },
  desc: 'After Isolation: a jab, two hops back and the jump shot from the final spot, with more aim assist. It can be blocked.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: STEP_PH,
  commitAt: 'jab', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'scripted legs and the universal shot', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.F = toRim(ctx.engine, p); D.face = angOf(D.F); D.from = at(p);
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, STEP_PH.slice(0, 6), { protect: DRIBBLE(['jab', 'plant', 'hop1', 'land', 'hop2']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    dashLeg(ctx, 'dash', p, { dir: D.F, dist: STEP.jabDist, dur: STEP.jab, face: D.face, plant: true });
    ctx.emit('luka:step', { stage: 'jab', at: at(p), dir: D.F });
  },
  enter: {
    plant(ctx) { halt(ctx); ctx.emit('luka:step', { stage: 'plant', at: at(ctx.p), dir: ctx.data.F }); },
    hop1(ctx) { const D = ctx.data; dashLeg(ctx, 'dash', ctx.p, { dir: { x: -D.F.x, y: -D.F.y }, dist: STEP.hop1Dist, dur: STEP.hop1, face: D.face, plant: true }); ctx.emit('luka:step', { stage: 'hop', n: 1, at: at(ctx.p), dir: D.F }); },
    land(ctx) { halt(ctx); ctx.emit('luka:step', { stage: 'land', n: 1, at: at(ctx.p) }); },
    hop2(ctx) { const D = ctx.data; dashLeg(ctx, 'dash', ctx.p, { dir: { x: -D.F.x, y: -D.F.y }, dist: STEP.hop2Dist, dur: STEP.hop2, face: D.face, plant: true }); ctx.emit('luka:step', { stage: 'hop', n: 2, at: at(ctx.p), dir: D.F }); },
    gather(ctx) { halt(ctx); ctx.emit('luka:step', { stage: 'gather', at: at(ctx.p), from: ctx.data.from }); },
  },
  resolve(ctx) {
    return takeShot(ctx, { status: STATUS.step, name: 'STEPBACK', caps: { 'pp.shoot.aimAssist': { add: STEP.assist } }, dur: STEP.assistDur, ev: 'luka:step', extra: { from: ctx.data.from } });
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V follow-up: MAGIC DRIVE
registerAbility({
  id: IDS.magicDrive, name: 'MAGIC DRIVE', kind: 'followup', cooldown: 0, icon: ICONS.magicDrive,
  ai: { cat: 'move', risk: 0.2, dist: DRIVE.dist },
  desc: 'After Isolation: a hesitation, then a burst at the rim. Close in you finish; farther out: C Floater, V Magic Sneak Pass.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['hesi', DRIVE.hesi], ['burst', DRIVE.burst], ['settle', DRIVE.settle]],
  commitAt: 'hesi', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'a carried burst and the play layer\'s own finish', followups: 'own' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    const F = toRim(E, p), side = openSide(L, p, F);
    D.dir = rot(F, DRIVE.angle * side); D.side = side; D.from = at(p);
    D.dist = Math.max(0, Math.min(DRIVE.dist, hoopD(E, p) - DRIVE.stopShort));
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['hesi', DRIVE.hesi], ['burst', DRIVE.burst]], { protect: DRIBBLE(['hesi', 'burst']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('luka:drive', { stage: 'hesi', at: at(p), dir: D.dir, side });
  },
  enter: {
    burst(ctx) {
      const D = ctx.data, p = ctx.p;
      dashLeg(ctx, 'dash', p, { dir: D.dir, dist: D.dist, dur: DRIVE.burst, face: angOf(D.dir) });
      ctx.emit('luka:drive', { stage: 'burst', at: at(p), dir: D.dir, dist: D.dist, dur: DRIVE.burst });
    },
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    stopDash(D, 'dash', 'settle');
    release(ctx, 'settle');
    if (!p.ball) { ctx.emit('luka:drive', { stage: 'end', at: at(p), from: D.from, lost: true }); return { ok: false, reason: 'ball lost' }; }
    const kind = pl ? pl.finish.kind(p) : 'jump';
    if (kind === 'layup' || kind === 'dunk') {
      const r = pl.finish.alleyOop(p, { ability: true, kind, hang: DRIVE.hang, args: kind === 'dunk' ? { oop: false, force: true, pose: 'dunkOneHigh' } : { oop: false, force: true } });
      const fin = { kind, ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
      ctx.emit('luka:drive', { stage: 'finish', at: at(p), from: D.from, finish: fin });
      return { ok: true, result: { finish: fin } };
    }
    L.abilities.unlockFollowup?.(p, otherSlot(ctx.slot), ctx.ab, IDS.floater, DRIVE.window);
    ctx.emit('luka:drive', { stage: 'end', at: at(p), from: D.from, follow: true });
    return { ok: true, followup: IDS.sneakPass, followupWindow: DRIVE.window };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C follow-up: FLOATER
registerAbility({
  id: IDS.floater, name: 'FLOATER', kind: 'followup', cooldown: 0, icon: ICONS.floater,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'After Magic Drive, inside the three-point line: a soft quick floater. Hard to block, not unblockable.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['gather', FLOAT.gather], ['shoot', 0.05]],
  commitAt: 'gather', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'the universal shot with a short status of faster caps', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (hoopD(ctx.engine, ctx.p) > FLOAT.maxD) return TOAST.far;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.F = toRim(ctx.engine, p);
    occupy(ctx, [['gather', FLOAT.gather]], { move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    dashLeg(ctx, 'dash', p, { dir: D.F, dist: FLOAT.carry, dur: FLOAT.gather, face: angOf(D.F), plant: true });
    ctx.emit('luka:float', { stage: 'gather', at: at(p), dir: D.F });
  },
  resolve(ctx) {
    const pl = playOf(ctx.layer), p = ctx.p;
    halt(ctx);
    if (pl && p.ball) pl.block.unblockable(p, { by: 'ordinary', dur: FLOAT.guard, source: IDS.floater });
    return takeShot(ctx, { status: STATUS.float, name: 'FLOATER', caps: { 'pp.shoot.prep': { mul: FLOAT.prep }, 'pp.shoot.aimAssist': { add: FLOAT.assist } }, dur: FLOAT.dur, ev: 'luka:float' });
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V follow-up: MAGIC SNEAK PASS
registerAbility({
  id: IDS.sneakPass, name: 'MAGIC SNEAK PASS', kind: 'followup', cooldown: 0, icon: ICONS.sneakPass,
  ai: { cat: 'pass', risk: 0.05, callForPass: false },
  desc: 'After Magic Drive: fake the floater, then a protected pass to a teammate anywhere on the floor. It cannot be blocked or intercepted.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['fake', SNEAK.fake], ['turn', SNEAK.turn], ['pass', 0.05]],
  commitAt: 'fake', resolveAt: { phase: 'pass', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'a protected ability pass', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    return lukaMate(ctx.layer, ctx.p, ctx.intent) ? slotBusy(ctx) : TOAST.noMate;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.to = lukaMate(ctx.layer, p, ctx.intent);
    faceBody(p, angOf(toRim(ctx.engine, p)));
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['fake', SNEAK.fake], ['turn', SNEAK.turn]], { move: 'locked' });
    ctx.emit('luka:sneak', { stage: 'fake', at: at(p), mate: D.to });
  },
  enter: { turn(ctx) { const q = ctx.data.to; if (q) faceBody(ctx.p, Math.atan2(q.pos.y - ctx.p.pos.y, q.pos.x - ctx.p.pos.x)); ctx.emit('luka:sneak', { stage: 'turn', at: at(ctx.p), mate: q }); } },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    release(ctx, 'pass');
    let q = D.to;
    if (!q || !E.inPlay(q) || q.down || q.ball) q = lukaMate(L, p, ctx.intent);
    if (!q || !p.ball) { ctx.emit('luka:sneak', { stage: 'miss', at: at(p), why: 'no teammate' }); return { ok: false, reason: 'no teammate' }; }
    const d = D2(p.pos, q.pos);
    const r = pl.pass.throw(p, { to: q, category: PASS_CAT.PROTECTED, speed: SNEAK.speed, track: true, style: 'sneak', maxT: d / SNEAK.speed + 1.2 });
    if (!r?.ok) { ctx.emit('luka:sneak', { stage: 'miss', at: at(p), why: r?.reason || 'refused' }); return { ok: false, reason: r?.reason || 'refused' }; }
    ctx.emit('luka:sneak', { stage: 'pass', at: at(p), mate: q, to: at(q), ball: r.ball || null });
    return { ok: true, end: true, result: { to: q.name } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V: LUKA ILLUSION
const ILL_PH = [['cast', ILLUS.cast], ['slow', ILLUS.dur], ['restore', ILLUS.restore]];
registerAbility({
  id: IDS.illusion, name: 'LUKA ILLUSION', kind: 'base', cooldown: ILLUS.cooldown, icon: ICONS.illusion,
  ai: { cat: 'move', risk: 0.3 },
  desc: 'Five seconds where opponents move at half speed. You cannot dribble or shoot (the ball is not protected). Then they go back to where they were. Meanwhile V: Magic Full Pass (back court) / Magic Bounce Pass (front court).',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: ILL_PH,
  commitAt: 'cast', resolveAt: { phase: 'slow', at: 0 },
  cancelOn: ['dead'],
  overlap: true,                         // its pass follow-ups run while it holds the slot
  whiff: 'full',
  followupWindow: ILLUS.window,
  copy: { ok: true, why: 'works alone: play.time, play.space.rewind and its own passes (they come with it)', followups: 'own' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (ILLUSIONS.has(ctx.p)) return 'busy';
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.ctx = ctx; D.hit = []; D.passed = false;
    ILLUSIONS.set(p, D);
    occupy(ctx, ILL_PH, { move: 'free' });
    ctx.onEnd(() => illusionOff(ctx, 'end'));
    ctx.emit('luka:illusion', { stage: 'cast', at: at(p) });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.t0 = L.now();
    for (const q of E.opponentsOf(p)) {
      if (!validOpp(L, p, q)) continue;
      const e = pl.time.apply(q, { scale: ILLUS.scale, by: p, source: IDS.illusion, dur: ILLUS.dur + 0.05, name: 'LUKA ILLUSION', attack: GUARD_CATS.TIME });
      if (!e) { ctx.emit('luka:illusion', { stage: 'refused', at: at(p), victim: q, to: at(q) }); continue; }
      D.hit.push({ q, from: at(q) });
    }
    // no dribble for him (the shot and the ordinary pass are held off by the slot it occupies)
    pl.mods.apply(p, { family: STATUS.illus, by: p, source: IDS.illusion, caps: { 'dribble.charges': { add: -3 } }, dur: ILLUS.dur + 0.3, name: 'LUKA ILLUSION', show: false });
    D.grey = grey(L, p, { amt: 0.75, dur: ILLUS.dur + ILLUS.restore, source: IDS.illusion });
    on(ctx, 'ability:start', (e) => { if (e.who === p && (e.ab?.id === IDS.fullPass || e.ab?.id === IDS.bouncePass)) D.passed = true; });
    D.pass = illusionPass(L, p);
    ctx.emit('luka:illusion', { stage: 'slow', at: at(p), dur: ILLUS.dur, n: D.hit.length, marks: D.hit.map((h) => ({ who: h.q, at: h.from })) });
    return { ok: true, followup: p.ball ? D.pass : false, followupWindow: ILLUS.dur };
  },
  step(ctx) {
    if (ctx.phase !== 'slow') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    // the pass follow-up follows where he stands (back court: Full, front court: Bounce) until he has thrown one
    if (D.passed || !p.ball) return;
    const want = illusionPass(L, p), cur = L.abilities.current(p, ctx.slot);
    if (cur !== want && (cur === IDS.fullPass || cur === IDS.bouncePass || cur === IDS.illusion)) {
      L.abilities.unlockFollowup?.(p, ctx.slot, ctx.ab, want, Math.max(0.05, ILLUS.dur - ctx.phaseT));
      D.pass = want;
    }
  },
  enter: { restore(ctx) { restore(ctx); } },
  end(ctx) { release(ctx, 'end'); },
});
// the return: each opponent it slowed goes back to where he stood when it began (play.space.rewind: the position only)
function restore(ctx) {
  const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.restored) return;
  D.restored = true;
  pl.time.clearBy({ by: p, source: IDS.illusion });
  const ago = L.now() - (D.t0 ?? L.now()), moves = [];
  for (const h of D.hit) {
    const q = h.q;
    if (!E.inPlay(q)) continue;
    const from = at(q), r = pl.space.rewind(q, ago, { by: p, source: IDS.illusion, vel: 'zero', maxAgo: ILLUS.dur + 1 });
    moves.push({ who: q, from, to: r.ok ? at(q) : from, ok: !!r.ok, why: r.reason || null });
  }
  ctx.emit('luka:illusion', { stage: 'restore', at: at(p), moves });
}
function illusionOff(ctx, why) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (ILLUSIONS.get(p) === D) ILLUSIONS.delete(p);
  if (D.off) return;
  D.off = true;
  pl?.time.clearBy({ by: p, source: IDS.illusion });
  pl?.mods.remove(p, STATUS.illus);
  D.grey?.end?.(why);
  ctx.emit('luka:illusion', { stage: 'end', at: at(p), why });
}

// ================================================================ V (in Illusion): MAGIC FULL PASS / MAGIC BOUNCE PASS
// the ONE ball, a protected ability pass to the teammate; opponents near its path go down (each once). The bounce pass
// flies its own physics down to the floor at BOUNCE.at of the way (a real floor contact), then homes on the receiver.
function passDef(id, name, C, bounce) {
  registerAbility({
    id, name, kind: 'followup', cooldown: 0, icon: bounce ? ICONS.bouncePass : ICONS.fullPass,
    ai: { cat: 'pass', risk: 0.05, callForPass: false },
    desc: bounce ? 'In Luka Illusion, in the front court: a bounce pass to a teammate anywhere. It cannot be intercepted and knocks down opponents on its way.'
      : 'In Luka Illusion, in the back court: a rocket pass to a teammate anywhere. It cannot be intercepted and knocks down opponents on its way.',
    requires: { airborne: false },
    target: { kind: 'none' },
    phases: [['windup', C.windup], ['fly', C.fly]],
    commitAt: 'windup', resolveAt: { phase: 'fly', at: 0 },
    cancelOn: ['dead'],
    copy: { ok: false, why: 'comes only from Luka Illusion' },
    check(ctx) {
      if (!ctx.p.ball) return TOAST.noBall;
      if (!playOf(ctx.layer)) return NEEDS_PLAY;
      if (!lukaMate(ctx.layer, ctx.p, ctx.intent, { range: 200 })) return TOAST.noMate;
      return slotFree(ctx);
    },
    start(ctx) {
      const p = ctx.p, D = ctx.data;
      D.to = lukaMate(ctx.layer, p, ctx.intent, { range: 200 }); D.hit = new Set();
      if (D.to) faceBody(p, Math.atan2(D.to.pos.y - p.pos.y, D.to.pos.x - p.pos.x));
      ctx.emit('luka:pass', { stage: 'windup', kind: bounce ? 'bounce' : 'full', at: at(p), mate: D.to });
    },
    resolve(ctx) {
      const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
      let q = D.to;
      if (!q || !E.inPlay(q) || q.down || q.ball) q = lukaMate(L, p, ctx.intent, { range: 200 });
      if (!q || !p.ball) { ctx.emit('luka:pass', { stage: 'miss', kind: bounce ? 'bounce' : 'full', at: at(p), why: 'no teammate' }); return { ok: false, reason: 'no teammate', end: true }; }
      D.to = q;
      const d = D2(p.pos, q.pos);
      const r = pl.pass.throw(p, { to: q, category: bounce ? PASS_CAT.UNINTERRUPTIBLE : PASS_CAT.PROTECTED, speed: C.speed, track: true, style: bounce ? 'bounce' : 'rocket', maxT: Math.min(C.fly, d / C.speed + 1.4) });
      if (!r?.ok) { ctx.emit('luka:pass', { stage: 'miss', kind: bounce ? 'bounce' : 'full', at: at(p), why: r?.reason || 'refused' }); return { ok: false, reason: r?.reason || 'refused', end: true }; }
      D.ball = r.ball || pl.ball.flight?.()?.ball || null;
      if (bounce) {
        const F = pl.ball.flight?.(), b = D.ball;
        if (F && b && F.ball === b) {
          // leg one on the ball's own physics: down to the floor point BOUNCE.at of the way to him
          F.mode = null; F.track = false;
          const Q = { x: b.x + (q.pos.x - b.x) * BOUNCE.at, y: b.y + (q.pos.y - b.y) * BOUNCE.at }, dh = Math.hypot(Q.x - b.x, Q.y - b.y), t1 = Math.max(0.12, dh / (C.speed * 0.9));
          b.vx = (Q.x - b.x) / t1; b.vy = (Q.y - b.y) / t1; b.vz = (BOUNCE.floorZ * 0.5 - b.z) / t1 + 0.5 * PHYS.g * t1;
          D.Q = Q;
        }
      }
      ctx.emit('luka:pass', { stage: 'throw', kind: bounce ? 'bounce' : 'full', at: at(p), mate: q, to: at(q), bounceAt: D.Q || null });
      return { ok: true, result: { to: q.name } };
    },
    step(ctx) {
      if (ctx.phase !== 'fly' || !ctx.data.ball) return;
      const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), b = D.ball;
      const F = pl?.ball.flight?.();
      if (!F || F.ball !== b || b.heldBy) { if (!D.done) { D.done = true; ctx.emit('luka:pass', { stage: 'done', kind: bounce ? 'bounce' : 'full', at: at(p), caught: !!D.to?.ball, mate: D.to }); } ctx.next(); return; }
      if (bounce && !D.bounced && b.z <= BOUNCE.floorZ && b.vz <= 0) {
        // the floor contact: from here it homes on the receiver's chest (the rising trail)
        D.bounced = true; F.mode = 'home'; F.track = true;
        ctx.emit('luka:pass', { stage: 'bounce', kind: 'bounce', at: { x: b.x, y: b.y, z: 0 }, mate: D.to });
      }
      for (const q of E.opponentsOf(p)) {
        if (D.hit.has(q) || !validOpp(L, p, q) || q.down || b.z > 7.5) continue;
        if (Math.hypot(q.pos.x - b.x, q.pos.y - b.y) > C.hitR) continue;
        D.hit.add(q);
        if (refusedBy(pl, q)) { ctx.emit('luka:pass', { stage: 'refused', kind: bounce ? 'bounce' : 'full', at: { x: b.x, y: b.y, z: b.z }, victim: q }); continue; }
        const ok = knock(ctx, q, unit(b.vx || 1, b.vy || 0), C.down);
        ctx.emit('luka:pass', { stage: 'hit', kind: bounce ? 'bounce' : 'full', at: { x: b.x, y: b.y, z: b.z }, victim: q, ok });
      }
    },
  });
}
passDef(IDS.fullPass, 'MAGIC FULL PASS', FULL, false);
passDef(IDS.bouncePass, 'MAGIC BOUNCE PASS', BOUNCE, true);

// ================================================================ C (awakened): LUKA TRICK (once)
const TRICK_PH = [['left', TRICK.left], ['right', TRICK.right], ['final', TRICK.final], ['recover', TRICK.recover]];
registerAbility({
  id: IDS.trick, name: 'LUKA TRICK', kind: 'ultimate', cooldown: 0, uses: TRICK.uses, icon: ICONS.trick,
  ai: { cat: 'move', risk: 0.1, dist: TRICK.stealR },
  desc: 'Awakened, once: rapid left-right footwork. Opponents on the way go down; off the ball the last step reaches the holder for a steal. Then C: Angle Stepback (moving) / Fake and Stepback (standing).',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: TRICK_PH,
  commitAt: 'left', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only move (request 12 §27: not automatically copyable)' },
  check(ctx) {
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    D.ball = !!p.ball; D.hit = new Set(); D.from = at(p);
    if (!D.ball) {
      const t = E.opponentsOf(p).filter((q) => q.ball && validOpp(L, p, q) && D2(p.pos, q.pos) <= TRICK.stealR).sort((a, b) => D2(p.pos, a.pos) - D2(p.pos, b.pos))[0] || null;
      D.q = t;
    }
    D.F = D.q ? unit(D.q.pos.x - p.pos.x, D.q.pos.y - p.pos.y) : toRim(E, p);
    D.face = angOf(D.F);
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, TRICK_PH.slice(0, 3), { protect: D.ball ? DRIBBLE(['left', 'right', 'final']) : [], move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    const l = { x: -D.F.y, y: D.F.x }, dir = unit(l.x * 0.85 + D.F.x * 0.35, l.y * 0.85 + D.F.y * 0.35);
    dashLeg(ctx, 'dash', p, { dir, dist: TRICK.leftDist, dur: TRICK.left, face: D.face, plant: true, ball: D.ball ? 'carry' : 'none' });
    ctx.emit('luka:trick', { stage: 'left', at: at(p), dir, ball: D.ball, victim: D.q || null });
  },
  enter: {
    right(ctx) {
      const D = ctx.data, l = { x: -D.F.y, y: D.F.x }, dir = unit(-l.x * 0.9 + D.F.x * 0.3, -l.y * 0.9 + D.F.y * 0.3);
      dashLeg(ctx, 'dash', ctx.p, { dir, dist: TRICK.rightDist, dur: TRICK.right, face: D.face, plant: true, ball: D.ball ? 'carry' : 'none' });
      ctx.emit('luka:trick', { stage: 'right', at: at(ctx.p), dir });
    },
    final(ctx) {
      const D = ctx.data, p = ctx.p;
      let dir = D.F, dist = TRICK.finalDist;
      if (D.q?.pos) { const v = { x: D.q.pos.x - p.pos.x, y: D.q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y); dir = unit(v.x, v.y); dist = Math.max(0, Math.min(d - 1.4, TRICK.stealR)); }
      dashLeg(ctx, 'dash', p, { dir, dist, dur: TRICK.final, face: angOf(dir), plant: true, ball: D.ball ? 'carry' : 'none' });
      ctx.emit('luka:trick', { stage: 'final', at: at(p), dir });
    },
  },
  step(ctx) {
    if (ctx.phase === 'recover') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(L);
    for (const q of E.opponentsOf(p)) {
      if (q === D.q || D.hit.has(q) || !validOpp(L, p, q) || q.down || D2(q.pos, p.pos) > TRICK.hitR) continue;
      D.hit.add(q);
      if (refusedBy(pl, q)) { ctx.emit('luka:trick', { stage: 'refused', at: at(p), victim: q, to: at(q) }); continue; }
      const ok = ankle(ctx, q, unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), TRICK.down);
      ctx.emit('luka:trick', { stage: 'hit', at: at(p), victim: q, to: at(q), ok });
    }
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    halt(ctx);
    release(ctx, 'recover');
    let steal = null;
    if (!D.ball && D.q && pl) {
      const q = D.q;
      if (validOpp(L, p, q) && q.ball && D2(p.pos, q.pos) <= 4.5) {
        const r = pl.steal.resolveAbility(p, q);
        steal = r.ok ? 'steal' : r.reason === 'ankle' ? 'ankle' : 'refused';
      } else steal = 'gone';
      ctx.emit('luka:trick', { stage: steal, at: at(p), victim: q, to: at(q) });
    }
    ctx.emit('luka:trick', { stage: 'end', at: at(p), from: D.from, hit: D.hit.size, steal });
    return { ok: true, result: { hit: D.hit.size, steal } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened variants): ANGLE STEPBACK / FAKE AND STEPBACK (once each)
// back from the rim, then a lateral step: along his movement (Angle) or to a seeded side (Fake); the shot from there
function stepVariant(id, name, C, fake) {
  const PH = fake ? [['fake', C.fake], ['cancel', C.cancel], ['back', C.back], ['side', C.side], ['gather', C.gather], ['shoot', 0.05]]
    : [['decel', C.decel], ['plant', C.plant], ['back', C.back], ['side', C.side], ['gather', C.gather], ['shoot', 0.05]];
  registerAbility({
    id, name, kind: 'ultimate', cooldown: 0, uses: C.uses, icon: fake ? ICONS.fakeStepback : ICONS.angleStepback,
    ai: { cat: 'shot', risk: 0.2 },
    desc: fake ? 'Awakened, once, standing with the ball: a shot fake, a step back and a side step, then the shot. It can be blocked.'
      : 'Awakened, once, moving with the ball: decelerate, step back, then a side step the way you move, and shoot. It can be blocked.',
    requires: { airborne: false },
    target: { kind: 'none' },
    phases: PH,
    commitAt: PH[0][0], resolveAt: { phase: 'shoot', at: 0 },
    cancelOn: ['stun', 'ballLost', 'dead'],
    whiff: 'full',
    copy: { ok: false, why: 'an awakened, once-only move (request 12 §27)' },
    check(ctx) {
      if (!ctx.p.ball) return TOAST.noBall;
      if (busyMove(ctx.p)) return 'busy';
      return slotBusy(ctx);
    },
    start(ctx) {
      const p = ctx.p, D = ctx.data;
      D.F = toRim(ctx.engine, p); D.face = angOf(D.F); D.from = at(p);
      const l = { x: -D.F.y, y: D.F.x };
      if (fake) D.s = ctx.rngFor(id + '.side').pick([-1, 1]);
      else {
        // the side his movement points (the stick, else his velocity)
        const d = ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? ctx.intent.dir : p.vel;
        const lat = (d.x || 0) * l.x + (d.y || 0) * l.y;
        D.s = lat >= 0 ? 1 : -1;
      }
      D.side = { x: l.x * D.s, y: l.y * D.s };
      occupy(ctx, PH.slice(0, -1), { protect: DRIBBLE(fake ? ['back', 'side'] : ['plant', 'back', 'side']), move: 'locked' });
      ctx.onEnd(() => stopDash(D, 'dash', 'end'));
      if (fake) { halt(ctx); faceBody(p, D.face); } else { const v = speedOf(p); dashLeg(ctx, 'dash', p, { dir: unit(p.vel.x || D.F.x, p.vel.y || D.F.y), dist: Math.min(1.4, v * C.decel * 0.5), dur: C.decel, face: D.face, plant: true }); }
      ctx.emit(fake ? 'luka:fake' : 'luka:angle', { stage: PH[0][0], at: at(p), dir: D.F, side: D.s });
    },
    enter: {
      ...(fake ? { cancel(ctx) { ctx.emit('luka:fake', { stage: 'cancel', at: at(ctx.p) }); } } : { plant(ctx) { halt(ctx); ctx.emit('luka:angle', { stage: 'plant', at: at(ctx.p) }); } }),
      back(ctx) { const D = ctx.data; dashLeg(ctx, 'dash', ctx.p, { dir: { x: -D.F.x, y: -D.F.y }, dist: C.backDist, dur: C.back, face: D.face, plant: true }); ctx.emit(fake ? 'luka:fake' : 'luka:angle', { stage: 'back', at: at(ctx.p), dir: D.F }); },
      side(ctx) { const D = ctx.data; dashLeg(ctx, 'dash', ctx.p, { dir: D.side, dist: C.sideDist, dur: C.side, face: D.face, plant: true }); ctx.emit(fake ? 'luka:fake' : 'luka:angle', { stage: 'side', at: at(ctx.p), dir: D.side, side: D.s }); },
      gather(ctx) { halt(ctx); ctx.emit(fake ? 'luka:fake' : 'luka:angle', { stage: 'gather', at: at(ctx.p), from: ctx.data.from }); },
    },
    resolve(ctx) {
      return takeShot(ctx, { status: fake ? STATUS.fake : STATUS.angle, name, caps: { 'pp.shoot.aimAssist': { add: C.assist } }, dur: 1.6, ev: fake ? 'luka:fake' : 'luka:angle', extra: { from: ctx.data.from, side: ctx.data.s } });
    },
    end(ctx) { release(ctx, 'end'); },
  });
}
stepVariant(IDS.angleStepback, 'ANGLE STEPBACK', ANGLE, false);
stepVariant(IDS.fakeStepback, 'FAKE AND STEPBACK', FAKE, true);

// ================================================================ B (awakened): LUKA VISION (once)
const VIS_PH = [['read', VISION.read], ['take', VISION.take], ['run', VISION.runMax], ['lob', VISION.lob], ['finish', 2.2]];
registerAbility({
  id: IDS.vision, name: 'LUKA VISION', kind: 'ultimate', cooldown: 0, uses: VISION.uses, icon: ICONS.vision,
  ai: { cat: 'steal', risk: 0.1, dist: VISION.range },
  desc: 'Awakened, once, with an enemy holder on your half: read it, take the ball, go the other way for an alley-oop. Then 30 s of passes ordinary hands cannot intercept.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: VIS_PH,
  commitAt: 'read', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only cinematic (request 12 §27)' },
  check(ctx) {
    if (ctx.p.ball) return 'Not usable with ball!';
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const t = visionTarget(ctx.layer, ctx.p);
    if (!t.q) return t.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = visionTarget(L, p).q; D.from = at(p);
    occupy(ctx, VIS_PH.slice(0, 4), { protect: BALLSAFE(['read', 'take', 'run', 'lob']), move: 'locked' });
    ctx.onEnd(() => { stopDash(D, 'dash', 'end'); stopDash(D, 'mateRun', 'end'); if (D.R?.state === 'live') D.R.end('done'); });
    D.grey = grey(L, p, { amt: 0.9, dur: VISION.read + VISION.take + VISION.runMax + 0.4, source: IDS.vision });
    ctx.emit('luka:vision', { stage: 'read', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (!q || !validOpp(L, p, q) || !q.ball) { ctx.emit('luka:vision', { stage: 'miss', at: at(p), why: 'gone' }); return { ok: false, reason: 'gone', end: true }; }
    // he is where the read said the ball would be: beside the holder, then the shared ability steal
    const u = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), s = E.clampToBounds(q.pos.x + u.x * 1.6, q.pos.y + u.y * 1.6, 1);
    pl.move.blink(p, { x: s.x, y: s.y, face: Math.atan2(q.pos.y - s.y, q.pos.x - s.x), stop: true, margin: 0.5 });
    const r = pl.steal.resolveAbility(p, q);
    if (!r.ok) { ctx.emit('luka:vision', { stage: r.reason === 'ankle' ? 'ankle' : 'refused', at: at(p), victim: q }); return { ok: false, reason: r.reason || 'refused', end: true }; }
    D.took = true;
    ctx.emit('luka:vision', { stage: 'take', at: at(p), victim: q });
    return { ok: true, result: { victim: q.name } };
  },
  enter: {
    run(ctx) {
      const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), r = rimC(E, p);
      if (!p.ball || !r) return;
      D.mate = lukaMate(L, p, { dir: toRim(E, p) }, { cone: 1.2, range: 200 });
      const stop = D.mate ? VISION.lobAt : VISION.dunkAt, d = Math.hypot(r.x - p.pos.x, r.y - p.pos.y), u = unit(r.x - p.pos.x, r.y - p.pos.y);
      const dist = Math.max(0, d - stop);
      dashLeg(ctx, 'dash', p, { dir: u, dist, dur: Math.max(0.2, Math.min(VISION.runMax, dist / VISION.runSpeed)), face: angOf(u) });
      if (D.mate) {
        const R = pl.reserve.take({ by: p, who: [D.mate], ball: true, kind: IDS.vision, prio: 2, allow: [ACT.CATCH, ACT.DUNK, ACT.LAYUP], cancelOn: ['leave', 'dead'], dur: VISION.runMax + VISION.lob + 2.6 });
        if (R?.ok) D.R = R.R;
        // the receiver's spot: 3 ft into the court from the rim (toward the floor is -h.dir), on his side of it
        const h = E.attackHoop(p), inX = h ? -(h.dir || 1) : 0;
        D.land = E.clampToBounds(r.x + inX * 3, r.y + (D.mate.pos.y > r.y ? 2.5 : -2.5), 1);
        const m = pl.move.dash(D.mate, { to: D.land, speed: VISION.mateRun, face: Math.atan2(r.y - D.land.y, r.x - D.land.x) });
        D.mateRun = m?.ok ? m.handle : null;
      }
      ctx.emit('luka:vision', { stage: 'run', at: at(p), dir: u, dist, mate: D.mate || null, land: D.land || null });
    },
    lob(ctx) {
      const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
      stopDash(D, 'dash', 'lob');
      release(ctx, 'lob');
      if (!p.ball) return;
      const q = D.mate;
      if (q && E.inPlay(q) && !q.down && !q.ball) {
        // the lob: a cinematic pass (no interception; survives a stunned receiver); he finishes on the catch
        const r = D.R ? D.R.throw(p, { to: q, category: PASS_CAT.CINEMATIC, speed: VISION.lobSpeed, style: 'oop' }) : pl.pass.throw(p, { to: q, category: PASS_CAT.CINEMATIC, speed: VISION.lobSpeed, style: 'oop' });
        if (r?.ok) {
          on(ctx, EV.PASS_CATCH, (e) => {
            if (e.who !== q || D.caught) return;
            D.caught = true;
            D.R?.releaseBall?.();
            pl.block.unblockable(q, { by: 'ordinary', dur: 1.2, source: IDS.vision });
            pl.actions.end(q, 'oop', 'catch');
            let f = pl.finish.alleyOop(q, { ability: true, kind: 'dunk', hang: VISION.hang });
            if (!f?.ok && !f?.buffered) f = pl.finish.alleyOop(q, { ability: true, kind: 'layup' });
            ctx.emit('luka:vision', { stage: 'catch', at: at(q), mate: q, ok: !!(f?.ok || f?.buffered) });
          });
          ctx.emit('luka:vision', { stage: 'lob', at: at(p), mate: q, to: at(q) });
          return;
        }
      }
      // no teammate: his own finish from the takeoff spot
      const kind = pl.finish.kind(p) === 'layup' ? 'layup' : 'dunk';
      const f = pl.finish.alleyOop(p, { ability: true, kind, hang: VISION.hang, args: { oop: false, force: true } });
      ctx.emit('luka:vision', { stage: 'self', at: at(p), kind, ok: !!(f?.ok || f?.buffered) });
    },
    finish(ctx) { stopDash(ctx.data, 'mateRun', 'finish'); visionAfter(ctx); },
  },
  step(ctx) {
    if (ctx.phase !== 'finish') return;
    // the score is the world's (the finish's own judge); the cinematic ends when it is judged or the ball is loose
    const D = ctx.data;
    if (!D.watch) { D.watch = true; on(ctx, EV.BALL_SCORE, (e) => { if (D.scored) return; const by = e.who || e.by; if (by === ctx.p || by === D.mate) { D.scored = true; ctx.emit('luka:vision', { stage: 'score', at: at(ctx.p), by }); } }); }
  },
  end(ctx) { release(ctx, 'end'); visionAfter(ctx); },
});
// the aftermath: 30 s in which his passes resist ordinary interception (an ability interception still takes them) and
// fly a little faster - never "every pass succeeds"
function visionAfter(ctx) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.after || !pl || !D.took) return;
  D.after = true;
  pl.protect.open(p, PROT.INTERCEPT, { dur: VISION.passDur, kind: PROT_KIND.IFRAME, source: STATUS.vision });
  pl.mods.apply(p, { family: STATUS.vision, by: p, source: IDS.vision, caps: { 'pass.assist': { add: VISION.passAssist }, 'pass.speed': { mul: 1.15 } }, dur: VISION.passDur, name: 'LUKA VISION', show: true });
  L.bus.emit('luka:vision', { who: p, stage: 'passes', at: at(p), dur: VISION.passDur });
}

// ================================================================ T: Zone LUKA MAGIC
registerZone({
  id: IDS.zone, name: 'LUKA MAGIC', style: ID, dur: ZONE.dur,
  blurb: 'Your dribbles push the opponent in front of you and stun him for half a second; faster dribbling; longer shooting range.',
  components: [
    { id: 'push', kind: 'general', tag: 'dribble', text: 'Dribbles push and stun (0.5 s) the opponent in front' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'Faster dribbling' },
    { id: 'range', kind: 'general', tag: 'shoot', text: 'Longer shooting range' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.lock = new Map(); D.seen = pl?.dribble?.burst?.(p)?.t0 ?? -Infinity; D.n = 0;
    if (pl) pl.mods.apply(p, { family: STATUS.zone, by: p, source: IDS.zone, caps: { 'dribble.speedMul': { mul: ZONE.dribble }, 'shoot.range.three': { mul: ZONE.range }, 'shoot.range.max': { mul: ZONE.range } }, dur: ctx.left, name: 'LUKA MAGIC', show: false });
    L.bus.emit('luka:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = L.engine;
    if (!pl || !p.ball || !E.isLive?.()) return;
    const B = pl.dribble.burst?.(p);
    if (!B || B.t0 <= D.seen) return;
    D.seen = B.t0;
    // "in front of you": the aim the dribble keeps (a sideways burst still faces it), else the body
    const f = pl.input?.aim?.(p)?.ang ?? B.aim ?? p.facing ?? p.bodyFacing ?? 0, F = { x: Math.cos(f), y: Math.sin(f) }, now = L.now();
    for (const q of E.opponentsOf(p)) {
      if (!validOpp(L, p, q) || q.down) continue;
      const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
      if (d > ZONE.r || (d > 0.5 && angleBetween(F, v) > ZONE.cone)) continue;
      if ((D.lock.get(q) ?? -Infinity) > now) continue;
      D.lock.set(q, now + ZONE.lock);
      if (refusedBy(pl, q)) { L.bus.emit('luka:zone', { who: p, stage: 'refused', at: at(p), victim: q }); continue; }
      const u = unit(v.x, v.y);
      const r = pl.move.dash(q, { dir: u, dist: ZONE.push, dur: ZONE.pushT, ball: q.ball ? 'carry' : 'none', face: Math.atan2(-u.y, -u.x), plant: true, fullCourt: true });
      // the stun lands with the push (a stun at once would stop the shove: it takes the body)
      const stun = () => (E.inPlay(q) ? E.stun(q, ZONE.stun, { by: p, source: IDS.zone, id: STATUS.zstun, name: 'LUKA MAGIC' }) : null);
      const s = r?.ok && E.after ? (E.after(ZONE.pushT, stun), true) : stun();
      D.n++;
      L.bus.emit('luka:zone', { who: p, stage: 'push', at: at(p), victim: q, to: at(q), dir: u, stun: !!s, push: !!r?.ok });
    }
  },
  end(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    pl?.mods.remove(p, STATUS.zone);
    L.bus.emit('luka:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'LUKA DONCIC', title: 'The One and Only', rarity: 'exclusive', limited: true,
  desc: 'A composed basketball genius (Basketball: Zero Luka Doncic). Isolation into stepbacks, drives, floaters and sneak passes; an Illusion that slows the floor and puts it back; a vision that reads the steal into an alley-oop.',
  blurb: 'Isolate, step back, float it, or slow the floor and pass.',
  palette: PALETTE,
  passive: null,
  slots: { a1: IDS.isolation, a2: IDS.illusion },
  moves: [['C', 'ISOLATION -> C STEPBACK / V MAGIC DRIVE'], ['V', 'MAGIC DRIVE -> C FLOATER / V MAGIC SNEAK PASS'], ['V', 'LUKA ILLUSION -> V MAGIC FULL PASS / MAGIC BOUNCE PASS'], ['G', AWAKEN.name], ['C', 'LUKA TRICK, then ANGLE STEPBACK / FAKE AND STEPBACK (awakened, once each)'], ['B', 'LUKA VISION (awakened, once)'], ['T', 'LUKA MAGIC']],
  zoneInfo: [{ id: IDS.zone, name: 'LUKA MAGIC', blurb: 'Dribbles push and stun the opponent in front (0.5 s); faster dribbling; longer range.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: trickSlot, a3: IDS.vision }, cine: IDS.cine,
    check(ctx) { return ctx.p.ball ? null : TOAST.awakenBall; },
    start(ctx) { ctx.emit('luka:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('luka:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): Isolation's reach, the floater's limit, the Vision range
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.06) dot(p.pos.x + Math.cos(a) * ISO.r, p.pos.y + Math.sin(a) * ISO.r, PALETTE.gold);
      const r = rimC(layer.engine, p);
      if (r) for (let a = 0; a < Math.PI * 2; a += 0.02) dot(r.x + Math.cos(a) * FLOAT.maxD, r.y + Math.sin(a) * FLOAT.maxD, PALETTE.blue);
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
