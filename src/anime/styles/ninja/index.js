// NINJA - clones, smoke and energy tails (request 13 section 19; docs/anime/ninja.md; evidence
// docs/research/bbz-styles4-ninja.md, YwR5Rrso9vQ). Gameplay only: registers the Style, its abilities, its Zone and its
// live Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx, cine).
//
//   C  (on ball)  ninja.cloneBlitz     CLONE BLITZ: a forward-sideways burst with the ball in a row of five bodies - four
//                                      play.actors copies of the REAL player (cosmetic: no ball, no collision; "the
//                                      clones do nothing but confuse") - that burst in smoke at the end. Ending near
//                                      the rim gives NINJA STEP
//   C  follow-up  ninja.ninjaStep      NINJA STEP: the blue swirl, a blink back beyond the arc and the jump shot (an
//                                      assist on his own odds; it counts 3 because he stands beyond the arc)
//   C  (off ball) ninja.shadowBlock    SHADOW BLOCK: an opponent's shot in the air on his half, in reach: he vanishes in
//                                      a smoke vortex, appears at the ball and knocks it away (a block; the toasts of
//                                      the footage when it can't)
//   V  (on ball)  ninja.shadowRelay    SHADOW RELAY: a white flash, the ONE ball tossed up-forward under his own
//                                      reservation (play.aerial.selfPass), a copy flashing at the catch point, he dashes
//                                      under it and catches it. Then V for 2.2 s: NINJA FADE, or SHADOW LAUNCH near the rim
//   V  (off ball) ninja.ninjaRun       NINJA RUN: a long fast run (x1.35, 6 s) - nothing else
//   G             NINJA                the Awakening (no ball; a 1.2 s flare - "shortest awaken ever")
//   C  (awakened) ninja.stealCutscene  (off ball) the carrier near Ninja's hoop: the slash, copies round him, the steal
//                 ninja.tailDribble    (on ball) three energy tails, faster run and quicker dribble moves for 10 s
//   B  (awakened) ninja.nineTails      (off ball) the nine-tail form (energy tails on the real player - no creature) for
//                                      10 s; picking up the ball ends it; C becomes TAIL BOMB while it lasts
//   T             ninja.clone          CLONE: faster run and dribbles; a shot or a pump fake brings a copy beside him that
//                                      does the same shot (his own body, cosmetic: there is one ball)
// Every outcome is decided here in sim code and emitted as 'ninja:*' bus events with exact positions; fx / sfx / cine /
// live only draw them. Determinism: rolls on the run's own streams (ctx.rng) only; sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, BLITZ, STEP, SHADOW, RELAY, FADE, LAUNCH, RUN, AWAKEN, CUTSCENE, TAILDRIB, NINE, BOMB, CLONE } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, SURE } from './play.js';
import { unit, D2, rimOf } from './court.js';
import { shadowTarget, cutsceneTarget, nearRim, launchOk } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `ninja.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
const isHuman = (L, p) => { const pl = playOf(L); return pl ? !!pl.input?.isHuman?.(p) : !!p.isPlayer; };
function stickOf(L, p) { const g = L.gate, d = g?.stick ? g.stick(p) : g?.rawInput?.(p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }
const has = (p, id) => (p.anime?.statuses || []).some((s) => s.id === id);

registerAttack('ninja.shadowBlock', { family: 'block', against: [PROT.BLOCK_ABILITY, PROT.BALL, PROT.CINE, GUARD_CATS.BLOCK_ENHANCED, GUARD_CATS.TIME] });
registerAttack('ninja.stealCutscene', { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
registerAttack('ninja.tailBomb', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
function leg(ctx, to, dur, face, { plant = true } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, 1), d = D2(c, p.pos);
  stopLeg(ctx, 'leg');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: d / Math.max(0.04, dur), ball: p.ball ? 'carry' : undefined, face, plant, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
const DRIB = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
function frame(p, E) {
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  const F = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
  return { F, R: { x: -F.y, y: F.x }, hoop: h };
}
function sideOf(ctx, R) {
  const p = ctx.p;
  const s0 = (isHuman(ctx.layer, p) ? stickOf(ctx.layer, p) : null) || ctx.intent?.dir;
  if (s0 && (s0.x || s0.y)) { const s = Math.sign(s0.x * R.x + s0.y * R.y); if (s) return s; }
  const v = p.vel ? p.vel.x * R.x + p.vel.y * R.y : 0;
  if (Math.abs(v) > 1) return Math.sign(v);
  return (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
}
// the direction the move goes: a human's stick, else the AI's intent, else `dflt`
function aimOf(ctx, dflt) {
  const s = (isHuman(ctx.layer, ctx.p) ? stickOf(ctx.layer, ctx.p) : null) || ctx.intent?.dir;
  return s && (s.x || s.y) ? unit(s.x, s.y) : dflt;
}
// a score of this move: the made shot's points, once (the listener outlives the run)
function scoreLater(ctx, type, eid, maxT = 6) {
  const p = ctx.p, bus = ctx.bus;
  let done = false;
  const off = bus.on(SHOOT_EV.SCORED, (e) => {
    if (done || (e.who || e.rec?.by) !== p) return;
    done = true; off();
    ctx.layer.bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.rec?.matchPts ?? e.rec?.pts ?? null, eid });
  });
  ctx.engine.after(maxT, () => { if (!done) { done = true; off(); } });
}
// a follow-up that lives only while he still has the ball (polled on sim time)
function whileHeld(ctx, slot, id, win) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine, t1 = L.now() + win;
  const tick = () => {
    if (p.anime?.slots?.[slot]?.followup?.id !== id || L.now() > t1) return;
    if (!p.ball) { L.abilities.expireFollowups(p, 'ball gone'); return; }
    E.after(0.1, tick);
  };
  E.after(0.1, tick);
}
const shotDone = (ctx, act) => { const pl = playOf(ctx.layer); if (ctx.data.t1 != null && now(ctx) - ctx.data.t1 > 0.1 && !pl?.actions.is(ctx.p, act)) ctx.next(); };

// ================================================================ C (on ball): CLONE BLITZ
export const BLITZ_SRC = 'ninja.cloneBlitz';
registerAbility({
  id: 'ninja.cloneBlitz', name: 'CLONE BLITZ', kind: 'base', cooldown: BLITZ.cooldown, icon: ICONS.cloneBlitz,
  ai: { cat: 'move', risk: 0.2, dist: BLITZ.len },
  desc: 'Burst forward in a row of five - four of them copies of you that vanish in smoke. Near the rim, C becomes Ninja Step.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', BLITZ.gather], ['dash', BLITZ.dash], ['pop', BLITZ.pop]],
  commitAt: 'gather', resolveAt: { phase: 'pop', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: the burst and the cosmetic copies of the borrower; Ninja Step follows only in Ninja\'s own kit', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    if (!pl.actors) return 'no actors';
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    const f = frame(p, E);
    D.eid = eidOf(ctx, 'cloneBlitz'); D.F = f.F; D.R = f.R; D.s = sideOf(ctx, f.R);
    const k = BLITZ.side;
    D.dir = unit(D.F.x * (1 - k) + D.R.x * D.s * k, D.F.y * (1 - k) + D.R.y * D.s * k);
    D.face = Math.atan2(D.dir.y, D.dir.x);
    D.L = { x: -D.dir.y, y: D.dir.x };
    occupy(ctx, [['gather', BLITZ.gather], ['dash', BLITZ.dash]], { protect: DRIB(['gather', 'dash']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    // the row: five places across the burst; the real one at a seeded place, the copies in the other four, each a
    // little behind by its distance from him (no two copies move in step)
    const me = Math.floor(ctx.rng.next() * (BLITZ.clones + 1));
    D.slots = [];
    for (let i = 0; i <= BLITZ.clones; i++) if (i !== me) D.slots.push({ k: (i - me) * BLITZ.gap, lag: 0.35 * Math.abs(i - me) + 0.15 * (i % 2) });
    pl.actors.clearBy({ owner: p, source: BLITZ_SRC }, 'replaced');
    D.actors = D.slots.map((s) => pl.actors.spawn({ owner: p, kind: 'cosmetic', source: BLITZ_SRC, by: p, at: { x: p.pos.x, y: p.pos.y }, dur: BLITZ.gather + BLITZ.dash + BLITZ.pop + 0.1,
      follow: () => { const c = E.clampToBounds(p.pos.x + D.L.x * s.k - D.dir.x * s.lag, p.pos.y + D.L.y * s.k - D.dir.y * s.lag, 1); return { x: c.x, y: c.y, facing: p.facing }; },
      look: { alpha: 0.92, tint: PALETTE.orange, tintA: 0.18, pose: 'live', layer: 'air' }, observers: 'all' })).filter(Boolean);
    ctx.onEnd(() => pl.actors.clearBy({ owner: p, source: BLITZ_SRC }, 'ended'));
    ctx.emit('ninja:cloneBlitz', { stage: 'gather', at: at(p), dir: D.dir, me, clones: D.actors.map((A) => ({ x: A.pos.x, y: A.pos.y, z: 0 })), eid: D.eid });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data;
      D.to = leg(ctx, { x: p.pos.x + D.dir.x * BLITZ.len, y: p.pos.y + D.dir.y * BLITZ.len }, BLITZ.dash * 0.92, D.face);
      ctx.emit('ninja:cloneBlitz', { stage: 'dash', at: at(p), to: D.to, dir: D.dir, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    stopLeg(ctx, 'plant'); release(ctx, 'done');
    const pops = (D.actors || []).filter((A) => A.state === 'live').map((A) => ({ x: A.pos.x, y: A.pos.y, z: 0 }));
    pl.actors.clearBy({ owner: p, source: BLITZ_SRC }, 'popped');
    ctx.emit('ninja:cloneBlitz', { stage: 'pop', at: at(p), pops, eid: D.eid });
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const near = !ctx.borrowed && !!E.attackHoop(p) && nearRim(p, E);
    if (near) whileHeld(ctx, 'a1', 'ninja.ninjaStep', BLITZ.stepWindow);
    return { ok: true, result: { step: near, copies: pops.length }, followup: near ? 'ninja.ninjaStep' : null, followupWindow: BLITZ.stepWindow };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C follow-up: NINJA STEP
registerAbility({
  id: 'ninja.ninjaStep', name: 'NINJA STEP', kind: 'followup', cooldown: 0, icon: ICONS.ninjaStep,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'A blue swirl in your hand - and you are back beyond the arc, rising into the three.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['swirl', STEP.swirl], ['shot', 2.4]],
  commitAt: 'swirl', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  followupWindow: BLITZ.stepWindow,
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; if (!ctx.engine.attackHoop(ctx.p)) return 'no hoop'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'ninjaStep'); D.hoop = ctx.engine.attackHoop(p);
    occupy(ctx, [['swirl', STEP.swirl]], { protect: DRIB(['swirl']), move: 'locked' });
    ctx.emit('ninja:ninjaStep', { stage: 'swirl', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    release(ctx, 'step');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(D.hoop), u = unit(p.pos.x - c.x, p.pos.y - c.y);
    const from = at(p), to = E.clampToBounds(c.x + u.x * STEP.backD, c.y + u.y * STEP.backD, 1.5);
    const face = Math.atan2(c.y - to.y, c.x - to.x);
    pl.move.blink(p, { x: to.x, y: to.y, stop: true, face, anywhere: true });
    faceBody(p, face);
    ctx.emit('ninja:ninjaStep', { stage: 'blink', at: at(p), from, eid: D.eid });
    scoreLater(ctx, 'ninja:ninjaStep', D.eid, 4);
    on(ctx, SHOOT_EV.RELEASE, (e) => { if (e.who === p) ctx.layer.status.remove(p, SURE, 'released'); });
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: STEP.assist, dur: 2.2, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.t1 = now(ctx);
    return { ok: true, result: { D: +D2(c, p.pos).toFixed(2) } };
  },
  step(ctx) { if (ctx.phase === 'shot') shotDone(ctx, ACT.SHOOT); },
});

// ================================================================ C (off ball): SHADOW BLOCK
function blockProtected(pl, p, T) {
  if (!guardOpen(pl, T.by, 'ninja.shadowBlock', p)) return 'protected';
  if (pl.protect?.has?.(T.by, PROT.BLOCK_ABILITY) || pl.protect?.has?.(T.by, PROT.BALL)) return 'protected';
  const st = pl.ball.state?.(), pr = st?.ball === T.b ? st.ctx?.protect : null;
  if (pr && (pr.has?.(PROT.BLOCK_ABILITY) || pr.has?.(PROT.BALL) || pr.has?.(PROT.CINE))) return 'protected';
  return null;
}
registerAbility({
  id: 'ninja.shadowBlock', name: 'SHADOW BLOCK', kind: 'base', cooldown: SHADOW.cooldown, icon: ICONS.shadowBlock,
  ai: { cat: 'block', risk: 0.3, dist: SHADOW.range },
  desc: 'An enemy shot in the air on your half and in reach: vanish in smoke, appear at the ball and knock it away.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['vortex', SHADOW.vortex], ['strike', 0.06], ['recover', SHADOW.recover]],
  commitAt: 'vortex', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: true, why: 'works alone off the ball: a blink and a block', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = shadowTarget(p, ctx.engine);
    if (T.why) return T.why;
    if (blockProtected(pl, p, T)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, T = shadowTarget(p, ctx.engine);
    D.eid = eidOf(ctx, 'shadowBlock'); D.b = T.b; D.by = T.by; D.rec = T.b.shot;
    occupy(ctx, [['vortex', SHADOW.vortex], ['strike', 0.06]], { move: 'locked' });
    ctx.emit('ninja:shadowBlock', { stage: 'vortex', at: at(p), ball: { x: T.b.x, y: T.b.y, z: T.b.z }, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, b = D.b;
    if (!E.gameBalls().includes(b) || b.heldBy || b.shot !== D.rec || b.shot.judged) { ctx.emit('ninja:shadowBlock', { stage: 'whiff', at: at(p), why: 'ball gone', eid: D.eid }); return { ok: false, reason: 'ball gone' }; }
    if (blockProtected(pl, p, { b, by: D.by })) { ctx.emit('ninja:shadowBlock', { stage: 'whiff', at: at(p), why: 'protected', eid: D.eid }); return { ok: false, reason: 'protected' }; }
    // he appears at the ball, on its shooter's side of it, and knocks it away from the rim
    const from = at(p), u = unit(D.by.pos.x - b.x, D.by.pos.y - b.y), c = E.clampToBounds(b.x + u.x * SHADOW.margin, b.y + u.y * SHADOW.margin, 1);
    const h = E.attackHoop(D.by), rc = h ? rimOf(h) : { x: D.by.pos.x, y: D.by.pos.y };
    const k = unit(b.x - rc.x, b.y - rc.y);
    pl.move.blink(p, { x: c.x, y: c.y, stop: true, face: Math.atan2(b.y - c.y, b.x - c.x), anywhere: true });
    const where = { x: b.x, y: b.y, z: b.z }, vel = { vx: k.x * SHADOW.knock, vy: k.y * SHADOW.knock, vz: 3 };
    const r = pl.ball.loose(b, { by: p, why: 'block', vel });
    if (!r?.ok) { ctx.emit('ninja:shadowBlock', { stage: 'whiff', at: at(p), why: 'refused', eid: D.eid }); return { ok: false, reason: 'refused' }; }
    pl.emit(EV.BLOCK, { who: p, shooter: D.by, kind: 'shot', side: null, ability: true, outcome: 'deflect', at: where, source: ctx.ab.id, held: false });
    ctx.emit('ninja:shadowBlock', { stage: 'block', at: at(p), from, ball: where, vel, shooter: D.by, eid: D.eid });
    return { ok: true, result: { shooter: D.by?.name ?? null } };
  },
});

// ================================================================ V (on ball): SHADOW RELAY
export const RELAY_SRC = 'ninja.shadowRelay';
function segDist(q, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((q.x - a.x) * vx + (q.y - a.y) * vy) / l2));
  return Math.hypot(q.x - a.x - vx * t, q.y - a.y - vy * t);
}
registerAbility({
  id: 'ninja.shadowRelay', name: 'SHADOW RELAY', kind: 'base', cooldown: RELAY.cooldown, icon: ICONS.shadowRelay,
  ai: { cat: 'move', risk: 0.3, dist: RELAY.len },
  desc: 'Toss the ball ahead - a shadow copy flashes at it - dash under and catch it. Then V: Ninja Fade, or Shadow Launch near the rim.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['flash', RELAY.flash], ['toss', RELAY.window + 0.4], ['land', 0.1]],
  commitAt: 'flash', resolveAt: { phase: 'land', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: the borrower tosses and catches his own ball; the two follow-ups stay Ninja\'s', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    if (!pl.aerial?.selfPass) return 'no aerial';
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    const f = frame(p, E);
    D.eid = eidOf(ctx, 'shadowRelay');
    D.dir = aimOf(ctx, f.F);
    D.face = Math.atan2(D.dir.y, D.dir.x);
    D.to = E.clampToBounds(p.pos.x + D.dir.x * RELAY.len, p.pos.y + D.dir.y * RELAY.len, 2);
    occupy(ctx, [['flash', RELAY.flash]], { protect: DRIB(['flash']), move: 'locked' });
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    ctx.emit('ninja:shadowRelay', { stage: 'flash', at: at(p), to: { ...D.to, z: 0 }, dir: D.dir, eid: D.eid });
  },
  enter: {
    toss(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, b = p.ball;
      release(ctx, 'toss');
      if (!b) { D.missed = 'ball lost'; return; }
      // the ballistic toss: from the hand, over the apex, down to hand height at the landing point
      const z0 = b.z ?? 3.5, zC = 4, top = Math.max(RELAY.apex, z0 + 1, zC + 1);
      const vz = Math.sqrt(2 * G * (top - z0)), T = vz / G + Math.sqrt(2 * (top - zC) / G);
      const vel = { vx: (D.to.x - b.x) / T, vy: (D.to.y - b.y) / T, vz };
      D.T = T;
      const sp = pl.aerial.selfPass(p, { vel, kind: 'ninja.shadowRelay', source: ctx.ab.id,
        catch: { zMin: 0, zMax: RELAY.catchZ, r: RELAY.catchR, window: RELAY.window, delay: Math.min(0.5, T * 0.5), descending: true },
        onCatch: () => { D.caught = true; }, onMiss: (why) => { D.missed = why || 'missed'; } });
      if (!sp?.ok) { D.missed = sp?.reason || 'no toss'; return; }
      // he dashes under it (no ball in his hands now) and gets there just before it does
      const d = D2(D.to, p.pos);
      const r = pl.move.dash(p, { to: D.to, speed: d / Math.max(0.15, T / RELAY.run), face: D.face, plant: true, act: slotId(ctx.ab.id) });
      D.leg = r?.ok ? r.handle : null;
      // the copy in the air at the catch point (a cine actor of the real player; it never touches the ball)
      pl.actors.spawn({ owner: p, kind: 'cine', source: RELAY_SRC, by: p, at: { x: D.to.x, y: D.to.y }, facing: D.face, dur: T + 0.15,
        look: { alpha: 0.7, tint: PALETTE.blue, tintA: 0.45, pose: 'snapshot', layer: 'air' }, observers: 'all' });
      ctx.onEnd(() => pl.actors.clearBy({ owner: p, source: RELAY_SRC }, 'ended'));
      // the defenders he passes on the way: orange bursts (cosmetic - no stun was seen)
      const passed = E.opponentsOf(p).filter((q) => E.inPlay(q) && segDist(q.pos, p.pos, D.to) <= RELAY.burstR);
      ctx.emit('ninja:shadowRelay', { stage: 'toss', at: at(p), to: { ...D.to, z: zC }, apex: top, t: +T.toFixed(3), vel, passed, passedAt: passed.map(at), eid: D.eid });
    },
  },
  step(ctx) { const D = ctx.data; if (ctx.phase === 'toss' && (D.caught || D.missed)) ctx.next(); },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    stopLeg(ctx, 'land');
    pl.actors.clearBy({ owner: p, source: RELAY_SRC }, 'caught');
    if (!D.caught || !p.ball) { ctx.emit('ninja:shadowRelay', { stage: 'miss', at: at(p), why: D.missed || 'not caught', eid: D.eid }); return { ok: false, reason: D.missed || 'not caught' }; }
    const near = !!E.attackHoop(p) && launchOk(p, E), f = ctx.borrowed ? null : near ? 'ninja.shadowLaunch' : 'ninja.ninjaFade';
    ctx.emit('ninja:shadowRelay', { stage: 'catch', at: at(p), near, eid: D.eid });
    if (f) whileHeld(ctx, 'a2', f, RELAY.followWindow);
    return { ok: true, result: { near, follow: f }, followup: f, followupWindow: RELAY.followWindow };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V follow-ups: NINJA FADE / SHADOW LAUNCH
registerAbility({
  id: 'ninja.ninjaFade', name: 'NINJA FADE', kind: 'followup', cooldown: 0, icon: ICONS.ninjaFade,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'After the relay: a fadeaway jumper, a step back from the rim.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['back', FADE.back], ['shot', 2.4]],
  commitAt: 'back', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  followupWindow: RELAY.followWindow,
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; if (!ctx.engine.attackHoop(ctx.p)) return 'no hoop'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'ninjaFade'); D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop), u = unit(p.pos.x - c.x, p.pos.y - c.y);
    D.face = Math.atan2(-u.y, -u.x); D.away = u;
    occupy(ctx, [['back', FADE.back]], { protect: DRIB(['back']), move: 'scripted' });
    leg(ctx, { x: p.pos.x + u.x * FADE.len, y: p.pos.y + u.y * FADE.len }, FADE.back * 0.9, D.face);
    ctx.emit('ninja:ninjaFade', { stage: 'back', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'shot'); release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    faceBody(p, D.face);
    scoreLater(ctx, 'ninja:ninjaFade', D.eid, 4);
    on(ctx, SHOOT_EV.RELEASE, (e) => { if (e.who === p) ctx.layer.status.remove(p, SURE, 'released'); });
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: FADE.assist, dur: 2.2, dir: D.away, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.t1 = now(ctx);
    ctx.emit('ninja:ninjaFade', { stage: 'shot', at: at(p), eid: D.eid });
    return { ok: true, result: {} };
  },
  step(ctx) { if (ctx.phase === 'shot') shotDone(ctx, ACT.SHOOT); },
  end(ctx) { stopLeg(ctx, 'end'); },
});
registerAbility({
  id: 'ninja.shadowLaunch', name: 'SHADOW LAUNCH', kind: 'followup', cooldown: 0, icon: ICONS.shadowLaunch,
  ai: { cat: 'score', risk: 0.25, dist: LAUNCH.maxD },
  desc: 'After the relay, near the rim: launch up for the dunk.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', 0.08], ['dunk', 2.8]],
  commitAt: 'gather', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  followupWindow: RELAY.followWindow,
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (!launchOk(ctx.p, ctx.engine)) return 'Too far from the hoop!';
    return slotBusy(ctx);
  },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'shadowLaunch'); ctx.emit('ninja:shadowLaunch', { stage: 'gather', at: at(ctx.p), eid: ctx.data.eid }); },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: LAUNCH.rise, hang: LAUNCH.hang, args: { force: true } });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.t1 = now(ctx);
    scoreLater(ctx, 'ninja:shadowLaunch', D.eid, 4);
    ctx.emit('ninja:shadowLaunch', { stage: 'launch', at: at(p), eid: D.eid });
    return { ok: true, result: {} };
  },
  step(ctx) { if (ctx.phase === 'dunk') shotDone(ctx, ACT.DUNK); },
});

// ================================================================ V (off ball): NINJA RUN
export const RUN_STATUS = 'ninja.run';
registerAbility({
  id: 'ninja.ninjaRun', name: 'NINJA RUN', kind: 'base', cooldown: RUN.cooldown, icon: ICONS.ninjaRun,
  ai: { cat: 'move', risk: 0.05 },
  desc: 'Lean in, arms back, and run - faster, for a long time. Nothing more.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['go', 0.05]],
  commitAt: 'go', resolveAt: { phase: 'go', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a speed status on the borrower', followups: 'none' },
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; return has(ctx.p, RUN_STATUS) ? 'already running' : null; },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), bus = ctx.layer.bus;
    const s = ctx.layer.status.apply(p, { id: RUN_STATUS, name: 'NINJA RUN', cat: 'buff', family: RUN_STATUS, show: true, dur: RUN.dur, source: ctx.ab.id, by: p,
      caps: { 'pp.move.run': { mul: RUN.speed } },
      end: (st, q, why) => { refreshMods(pl, q); bus.emit('ninja:ninjaRun', { who: q, stage: 'off', at: at(q), why }); } });
    if (!s) return { ok: false, reason: 'refused' };
    refreshMods(pl, p);
    ctx.emit('ninja:ninjaRun', { stage: 'on', at: at(p), dur: RUN.dur });
    return { ok: true, result: { dur: RUN.dur } };
  },
});

// ================================================================ awakened C (off ball): STEAL CUTSCENE
export const CUT_SRC = 'ninja.stealCutscene';
registerAbility({
  id: 'ninja.stealCutscene', name: 'STEAL CUTSCENE', kind: 'awakened', cooldown: CUTSCENE.cooldown, icon: ICONS.stealCutscene,
  ai: { cat: 'steal', risk: 0.2, dist: CUTSCENE.range },
  desc: 'The carrier close to your hoop: a red slash, your copies swarm him, and the ball is yours.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['slash', CUTSCENE.slash], ['swarm', CUTSCENE.swarm], ['smash', CUTSCENE.smash]],
  commitAt: 'slash', resolveAt: { phase: 'smash', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: false, why: 'an awakened set piece tied to Ninja\'s Awakening' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = cutsceneTarget(p, ctx.engine);
    if (T.why) return T.why;
    if (!guardOpen(pl, T.q, 'ninja.stealCutscene', p)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, q = cutsceneTarget(p, E).q;
    D.eid = eidOf(ctx, 'stealCutscene'); D.q = q;
    D.c = rimOf(E.attackHoop(q));
    const total = CUTSCENE.slash + CUTSCENE.swarm + CUTSCENE.smash;
    occupy(ctx, [['slash', CUTSCENE.slash], ['swarm', CUTSCENE.swarm]], { move: 'locked' });
    // the set piece is his and the carrier's: both held (the carrier stands), the ball reserved, Ninja protected
    const r = pl.reserve.take({ by: p, who: [p, q], ball: true, kind: CUT_SRC, prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [p, q], dur: total + 0.3 });
    if (r?.ok) {
      D.Rv = r.R;
      ctx.onEnd(() => { if (D.Rv?.state === 'live') D.Rv.cancel('ended'); });
      D.Rv.steer?.(q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    }
    pl.protect.open(p, PROT.CINE, { dur: total, source: CUT_SRC });
    // he blinks to the carrier's shoulder: the red slash
    const u = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), to = E.clampToBounds(q.pos.x + (u.x || u.y ? u.x : 1) * 2.2, q.pos.y + u.y * 2.2, 1);
    const from = at(p);
    pl.move.blink(p, { x: to.x, y: to.y, stop: true, face: Math.atan2(q.pos.y - to.y, q.pos.x - to.x), anywhere: true });
    ctx.emit('ninja:stealCutscene', { stage: 'slash', at: at(p), from, victim: q, victimAt: at(q), eid: D.eid });
  },
  enter: {
    swarm(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), n = CUTSCENE.copies, t0 = now(ctx);
      // the copies circle the carrier, each on its own radius and speed (none in step)
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, r = 3.6 + (i % 2) * 1.6, w = 2.2 + i * 0.35;
        pl.actors.spawn({ owner: p, kind: 'cine', source: CUT_SRC, by: p, at: { x: D.q.pos.x, y: D.q.pos.y }, dur: CUTSCENE.swarm + 0.1,
          follow: () => { const a = a0 + (now(ctx) - t0) * w; return { x: D.q.pos.x + Math.cos(a) * r, y: D.q.pos.y + Math.sin(a) * r * 0.8, facing: a + Math.PI / 2 }; },
          look: { alpha: 0.85, tint: PALETTE.orange, tintA: 0.3, pose: 'live', layer: 'air' }, observers: 'all' });
      }
      ctx.onEnd(() => pl.actors.clearBy({ owner: p, source: CUT_SRC }, 'ended'));
      ctx.emit('ninja:stealCutscene', { stage: 'swarm', at: at(p), hoop: { ...D.c }, victim: D.q, n, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = D.q;
    release(ctx, 'smash');
    pl.actors.clearBy({ owner: p, source: CUT_SRC }, 'smash');
    if (!q.ball) { if (D.Rv?.state === 'live') D.Rv.end('lost'); ctx.emit('ninja:stealCutscene', { stage: 'whiff', at: at(p), why: 'no ball', eid: D.eid }); return { ok: false, reason: 'no ball' }; }
    const r = D.Rv?.state === 'live' && D.Rv.transfer ? D.Rv.transfer(q, p, 'steal') : pl.ball.transfer(q, p, 'steal');
    if (D.Rv?.state === 'live') D.Rv.end('smash');
    if (!r?.ok) { ctx.emit('ninja:stealCutscene', { stage: 'whiff', at: at(p), why: r?.reason || 'refused', eid: D.eid }); return { ok: false, reason: r?.reason || 'refused' }; }
    ctx.emit('ninja:stealCutscene', { stage: 'smash', at: at(p), victim: q, victimAt: at(q), eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
});

// ================================================================ awakened C (on ball): TAIL DRIBBLE
export const TAIL_STATUS = 'ninja.tailDribble';
const tailProps = (n, id) => [{ id, kind: 'ninja.tails', at: 'back', n, h: n > 3 ? 3.4 : 2.6, col: PALETTE.orange, col2: PALETTE.gold, px: 3 }];
registerAbility({
  id: 'ninja.tailDribble', name: 'TAIL DRIBBLE', kind: 'awakened', cooldown: TAILDRIB.cooldown, icon: ICONS.tailDribble,
  ai: { cat: 'buff', risk: 0.1 },
  desc: 'Energy tails behind you for 10 seconds: a faster run and quicker dribble moves.',
  requires: { ball: 'own', awakened: true },
  target: { kind: 'none' },
  phases: [['flare', 0.2]],
  commitAt: 'flare', resolveAt: { phase: 'flare', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a speed status and a tail prop on the borrower', followups: 'none' },
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; return has(ctx.p, TAIL_STATUS) ? 'already on' : null; },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'tailDribble'); ctx.emit('ninja:tailDribble', { stage: 'flare', at: at(ctx.p), eid: ctx.data.eid }); },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), bus = ctx.layer.bus;
    const s = ctx.layer.status.apply(p, { id: TAIL_STATUS, name: 'TAIL DRIBBLE', cat: 'buff', family: TAIL_STATUS, show: true, dur: TAILDRIB.dur, source: ctx.ab.id, by: p,
      caps: { 'pp.move.run': { mul: TAILDRIB.speed }, 'pp.move.ballRun': { mul: TAILDRIB.speed }, 'pp.dribble.speedMul': { mul: TAILDRIB.dribble } },
      end: (st, q, why) => { pl.forms?.end?.(q, TAIL_STATUS, why); refreshMods(pl, q); bus.emit('ninja:tailDribble', { who: q, stage: 'off', at: at(q), why }); } });
    if (!s) return { ok: false, reason: 'refused' };
    pl.forms?.set?.(p, { id: TAIL_STATUS, source: ctx.ab.id, by: p, dur: TAILDRIB.dur, name: null, props: tailProps(TAILDRIB.tails, 'tails3') });
    refreshMods(pl, p);
    ctx.emit('ninja:tailDribble', { stage: 'on', at: at(p), dur: TAILDRIB.dur, eid: ctx.data.eid });
    return { ok: true, result: { dur: TAILDRIB.dur } };
  },
});

// ================================================================ awakened B: NINE TAILS (+ C: TAIL BOMB)
export const NINE_STATUS = 'ninja.nineTails';
registerAbility({
  id: 'ninja.nineTails', name: 'NINE TAILS', kind: 'awakened', cooldown: NINE.cooldown, icon: ICONS.nineTails,
  ai: { cat: 'buff', risk: 0.15 },
  desc: 'Off the ball: nine energy tails for 10 seconds - quicker, and C becomes Tail Bomb. Picking up the ball ends it.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['rise', 0.35]],
  commitAt: 'rise', resolveAt: { phase: 'rise', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  copy: { ok: false, why: 'a form tied to Ninja\'s Awakening (its C is Tail Bomb)' },
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; if (ctx.p.ball) return NINE.toastBall; return has(ctx.p, NINE_STATUS) ? 'already on' : null; },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'nineTails'); ctx.emit('ninja:nineTails', { stage: 'rise', at: at(ctx.p), eid: ctx.data.eid }); },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer, bus = L.bus;
    if (p.ball) return { ok: false, reason: NINE.toastBall };
    let why = null;
    const s = L.status.apply(p, { id: NINE_STATUS, name: 'NINE TAILS', cat: 'buff', family: NINE_STATUS, show: true, dur: NINE.dur, source: ctx.ab.id, by: p,
      caps: { 'pp.move.run': { mul: NINE.speed } },
      // "GOES AWAY IF BALL IS PICKED"
      step: (st, q, h, layer) => { if (!why && q.ball) { why = 'ball'; layer.status.remove(q, NINE_STATUS, 'ball'); } },
      end: (st, q, w, layer) => {
        pl.forms?.end?.(q, NINE_STATUS, w);
        if (layer.abilities.overrideOf(q, 'a1')?.tag === NINE_STATUS) layer.abilities.endOverride(q, 'a1', 'form end');
        refreshMods(pl, q);
        bus.emit('ninja:nineTails', { who: q, stage: 'off', at: at(q), why: why || w });
      } });
    if (!s) return { ok: false, reason: 'refused' };
    pl.forms?.set?.(p, { id: NINE_STATUS, source: ctx.ab.id, by: p, dur: NINE.dur, name: null, look: { glow: PALETTE.orange }, props: tailProps(NINE.tails, 'tails9') });
    L.abilities.override(p, 'a1', 'ninja.tailBomb', { window: NINE.dur, uses: 999, consumeAt: 'commit', tag: NINE_STATUS, keepOnAwaken: false });
    refreshMods(pl, p);
    ctx.emit('ninja:nineTails', { stage: 'on', at: at(p), dur: NINE.dur, eid: ctx.data.eid });
    return { ok: true, result: { dur: NINE.dur } };
  },
});
registerAbility({
  id: 'ninja.tailBomb', name: 'TAIL BOMB', kind: 'awakened', cooldown: BOMB.cooldown, icon: ICONS.tailBomb,
  ai: { cat: 'move', risk: 0.2, dist: BOMB.len },
  desc: 'In Nine Tails: gather a sphere of energy and fire it ahead. Anyone close where it bursts is stunned.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['charge', BOMB.charge], ['fly', BOMB.fly], ['burst', 0.05]],
  commitAt: 'charge', resolveAt: { phase: 'burst', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: 'only inside Nine Tails' },
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; return has(ctx.p, NINE_STATUS) ? null : 'only in Nine Tails'; },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E), a0 = p.facing ?? Math.atan2(f.F.y, f.F.x);
    D.eid = eidOf(ctx, 'tailBomb');
    D.dir = aimOf(ctx, { x: Math.cos(a0), y: Math.sin(a0) });
    D.to = E.clampToBounds(p.pos.x + D.dir.x * BOMB.len, p.pos.y + D.dir.y * BOMB.len, 0.5);
    faceBody(p, Math.atan2(D.dir.y, D.dir.x));
    ctx.emit('ninja:tailBomb', { stage: 'charge', at: at(p), dir: D.dir, eid: D.eid });
  },
  enter: { fly(ctx) { const D = ctx.data; ctx.emit('ninja:tailBomb', { stage: 'fly', at: at(ctx.p), to: { ...D.to, z: 3 }, dur: BOMB.fly, eid: D.eid }); } },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const victims = [];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q) || q.down || D2(q.pos, D.to) > BOMB.r || !guardOpen(pl, q, 'ninja.tailBomb', p)) continue;
      if (E.stun(q, BOMB.stun, { by: p, source: ctx.ab.id, name: 'TAIL BOMB' })) victims.push(q);
    }
    ctx.emit('ninja:tailBomb', { stage: 'burst', at: { ...D.to, z: 0 }, victims, victimsAt: victims.map(at), r: BOMB.r, eid: D.eid });
    return { ok: true, result: { stunned: victims.map((q) => q.name) } };
  },
});

// ================================================================ T: Zone CLONE
export const CLONE_STATUS = 'ninja.clone.body', CLONE_SRC = 'ninja.clone';
registerZone({
  id: 'ninja.clone', name: 'CLONE', style: ID, dur: CLONE.dur,
  blurb: 'A copy of you appears and shoots with you when you shoot or pump fake; faster dribbles and a faster run.',
  components: [
    { id: 'copy', kind: 'general', tag: 'shooting', text: 'A copy of you takes the shot with you (shots and pump fakes) - cosmetic: one ball' },
    { id: 'dribble', kind: 'general', tag: 'handling', text: 'Increased dribbling speed' },
    { id: 'speed', kind: 'general', tag: 'athletic', text: 'Increased speed overall' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer, E = ctx.engine;
    let was = false, side = 1;
    ctx.apply(p, { id: CLONE_STATUS, name: 'CLONE', cat: 'buff', family: CLONE_SRC, source: CLONE_SRC, by: p, dur: ctx.left,
      caps: { 'pp.move.run': { mul: CLONE.speed }, 'pp.move.ballRun': { mul: CLONE.speed }, 'pp.dribble.speedMul': { mul: CLONE.dribble } },
      step: (st, q) => {
        if (!pl?.actors) return;
        const now1 = pl.actions.is(q, ACT.SHOOT) || pl.actions.is(q, ACT.PUMP_FAKE);
        if (now1 && !was) {
          side = -side;
          const f = frame(q, E), off = { x: f.R.x * side * CLONE.gap, y: f.R.y * side * CLONE.gap };
          pl.actors.clearBy({ owner: q, source: CLONE_SRC }, 'replaced');
          const A = pl.actors.spawn({ owner: q, kind: 'cosmetic', source: CLONE_SRC, by: q, at: { x: q.pos.x, y: q.pos.y }, dur: CLONE.life,
            follow: () => { const c = E.clampToBounds(q.pos.x + off.x, q.pos.y + off.y, 1); return { x: c.x, y: c.y, facing: q.facing }; },
            look: { alpha: 0.8, tint: PALETTE.orange, tintA: 0.3, pose: 'live', layer: 'air' }, observers: 'all' });
          if (A) L.bus.emit('ninja:clone', { who: q, stage: 'copy', at: { x: A.pos.x, y: A.pos.y, z: 0 }, fake: pl.actions.is(q, ACT.PUMP_FAKE) });
        }
        was = now1;
      } });
    refreshMods(pl, p);
    ctx.emit('ninja:clone', { stage: 'on', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.layer.status.remove(p, CLONE_STATUS, 'zone end');
    pl?.actors?.clearBy({ owner: p, source: CLONE_SRC }, 'zone end');
    refreshMods(pl, p);
    ctx.emit('ninja:clone', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'NINJA', title: 'Shadow Clone', rarity: 'limited', limited: true,
  desc: 'Clone deception (Basketball: Zero, Ninja). Copies of yourself, a shadow block, a relay through the air, energy tails.',
  blurb: 'Clone Blitz and Ninja Step, Shadow Block, Shadow Relay with its fade or launch, Ninja Run; awakened tails, Nine Tails and Tail Bomb.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'ninja.cloneBlitz', offBall: 'ninja.shadowBlock' }, a2: { onBall: 'ninja.shadowRelay', offBall: 'ninja.ninjaRun' } },
  moves: [['C', 'CLONE BLITZ (with the ball) -> NINJA STEP near the rim'], ['C', 'SHADOW BLOCK (without: an enemy shot in reach)'],
    ['V', 'SHADOW RELAY (with the ball) -> NINJA FADE / SHADOW LAUNCH'], ['V', 'NINJA RUN (without)'], ['G', `${AWAKEN.name} (without the ball)`],
    ['C', 'STEAL CUTSCENE (awakened, without) / TAIL DRIBBLE (with)'], ['B', 'NINE TAILS (awakened, without) -> C TAIL BOMB'], ['T', 'CLONE']],
  zoneInfo: [{ id: 'ninja.clone', name: 'CLONE', blurb: 'A copy shoots with you; faster dribbles and run.' }],
  zones: ['ninja.clone'],
  awakening: {
    id: 'ninja.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: { onBall: 'ninja.tailDribble', offBall: 'ninja.stealCutscene' }, a2: { onBall: 'ninja.shadowRelay', offBall: 'ninja.ninjaRun' }, a3: 'ninja.nineTails' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('ninja:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('ninja:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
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
