// UNCLE SAM - exaggerated red-white-blue basketball spectacle (request 13 section 15; docs/anime/unclesam.md; evidence
// docs/research/bbz-styles4-unclesam.md). Gameplay only: registers the Style, its abilities, its Zone and its live
// Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx, cine).
// No weapons and no combat anywhere: the launcher is a fictional basketball prop, the basketball is the only thing that
// ever flies, nobody is hurt, nothing is destroyed. Every effect is a basketball action through the play layer.
//
//   C  (on ball)  unclesam.declaration  DECLARATION: a short dribble while the document comes out and goes up; then
//                                       for a moment the pair (one use, using one ends the other):
//   C  (pair)     unclesam.eagleDrive   EAGLE DRIVE: near the arc - wings of red-white-blue light open behind him and
//                                       carry him low toward the rim, then the shared dunk (blockable; 2)
//   V  (pair)     unclesam.starShot     STAR SHOT: their half, from the arc out to half court - the launcher appears,
//                                       the ball goes in, he braces (the held ball can be blocked), the ball is
//                                       launched on a high arc (worth 3 through a scoring transaction; a block stops it)
//   V             unclesam.cannonPass   CANNON PASS: the launcher, the ball loaded, a look back - a pass to the nearest
//                                       teammate that ordinary interceptions can't touch (ability interceptions can)
//   G             I WANT YOU FOR BASKETBALL: ZERO   the Awakening (with or without the ball; live unclesam.iWantYou)
//   B  (awakened) unclesam.freedom      FREEDOM! (once, no ball needed): a full-court cinematic - everyone held, the
//                                       ball brought to him, lifted into the sky and dropped through the far rim inside
//                                       a column of light: 3 points, registered once through play.score
//   T             unclesam.president    PRESIDENT: the whole team shoots faster; each teammate gets 20% Zone meter once
// Every outcome is decided here in sim code; every one emits 'unclesam:*' bus events with exact positions; fx / sfx /
// cine / live only draw them. Determinism: no randomness at all in this kit; sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, PASS_CAT } from '../../play/contracts.js';
import { faceBody, launch } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, DECL, EAGLE, STAR, CANNON, AWAKEN, FREEDOM, PRES } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, rimOf } from './court.js';
import { eagleSpot, starSpot, nearestMate } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `unclesam.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }

// the attacks this kit makes against other athletes' protections (play.guard)
registerAttack('unclesam.freedom', { family: 'control', against: [GUARD_CATS.CONTROL, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// one scripted leg with the ball carried (the real body moves there; the rig steps it)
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
// the rim line at p: F toward the rim he attacks, R to its left
function frame(p, E) {
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  const F = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
  return { F, R: { x: -F.y, y: F.x }, hoop: h, c };
}
// the run's dunk phase ends when the shared dunk is over
function dunkDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (!pl || !D.started || D.over) return;
  if (now(ctx) - D.t1 > 0.05 && !pl.actions.is(ctx.p, ACT.DUNK)) { D.over = true; ctx.next(); }
}
// one 'score' event of `type` when p's next made shot / finish is scored (the ordinary points)
function scoreLater(ctx, type) {
  const p = ctx.p, bus = ctx.layer.bus, eid = ctx.data.eid;
  let done = false;
  const off = bus.on(EV.MATCH + 'score', (e) => {
    if (done || e.who !== p) return;
    done = true; off();
    bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.pts ?? null, eid });
  });
  ctx.engine.after(6, () => { if (!done) { done = true; off(); } });
}
// a special scoring transaction of pts bound to the shot record `rec` (the ball's own flight decides: made -> pts for
// his team, once; missed / blocked -> onMiss). One `${type}` stage 'score' when it is awarded. The listeners outlive the
// run (the ball is still flying when it ends): they close themselves.
function scoreBound(ctx, type, rec, pts, onMiss) {
  const p = ctx.p, pl = playOf(ctx.layer), bus = ctx.layer.bus, eid = ctx.data.eid;
  const T = ctx.data.T = pl.score.open({ by: p, pts, source: ctx.ab.id, kind: ctx.ab.id, dur: 9 });
  T.bindShot(rec, { pts, onMiss });
  let offA = null, offC = null;
  const offAll = () => { offA?.(); offC?.(); offA = offC = null; };
  offA = bus.on('score:award', (e) => { if (e.T === T) { offAll(); bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.pts, eid }); } });
  offC = bus.on('score:cancel', (e) => { if (e.T === T) { offAll(); bus.emit(type, { who: p, stage: 'noScore', at: at(p), why: e.why ?? null, eid }); } });
  ctx.engine.after(9, offAll);
  return T;
}

// ================================================================ C (on ball): DECLARATION
registerAbility({
  id: 'unclesam.declaration', name: 'DECLARATION', kind: 'base', cooldown: DECL.cooldown, icon: ICONS.declaration,
  ai: { cat: 'score', risk: 0.2 },
  desc: 'Dribble while the Declaration comes out - then, for a moment: C Eagle Drive (near the arc) or V Star Shot (their half).',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['drib', DECL.drib], ['read', DECL.read]],
  commitAt: 'drib', resolveAt: { phase: 'read', at: 1 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: the dribble and the document; Eagle Drive / Star Shot are Uncle Sam\'s own', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'declaration'); D.from = at(p); D.F = f.F; D.face = Math.atan2(f.F.y, f.F.x);
    occupy(ctx, [['drib', DECL.drib], ['read', DECL.read]], { protect: DRIB(['drib', 'read']), move: 'scripted' });
    faceBody(p, D.face);
    D.to = leg(ctx, { x: p.pos.x + f.F.x * DECL.step, y: p.pos.y + f.F.y * DECL.step }, DECL.drib * 0.9, D.face);
    ctx.emit('unclesam:declaration', { stage: 'drib', at: D.from, to: D.to, dir: f.F, eid: D.eid });
  },
  enter: {
    read(ctx) {
      const p = ctx.p;
      stopLeg(ctx, 'read'); p.vel.x = 0; p.vel.y = 0;
      ctx.emit('unclesam:declaration', { stage: 'document', at: at(p), dur: DECL.read, eid: ctx.data.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p;
    release(ctx, 'done');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the choice (the reference's wheel): C Eagle Drive / V Star Shot for DECL.window s; using one ends the other
    if (!ctx.borrowed) ctx.layer.abilities.convert(p, { a1: 'unclesam.eagleDrive', a2: 'unclesam.starShot' }, { window: DECL.window, uses: 1, tag: 'unclesam.declaration' });
    ctx.emit('unclesam:declaration', { stage: 'pair', at: at(p), window: DECL.window, eid: ctx.data.eid });
    return { ok: true };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C (pair): EAGLE DRIVE
registerAbility({
  id: 'unclesam.eagleDrive', name: 'EAGLE DRIVE', kind: 'followup', cooldown: 0, icon: ICONS.eagleDrive,
  ai: { cat: 'score', risk: 0.25, dist: EAGLE.maxD },
  desc: 'Near the arc: wings of red, white and blue light carry you low to the rim - and the dunk. Blockable.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', EAGLE.gather], ['glide', EAGLE.glide], ['dunk', 2.6]],
  commitAt: 'gather', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    const S = eagleSpot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'eagleDrive'); D.from = at(p); D.hoop = f.hoop; D.F = f.F; D.face = Math.atan2(f.F.y, f.F.x);
    occupy(ctx, [['gather', EAGLE.gather], ['glide', EAGLE.glide]], { protect: DRIB(['gather', 'glide']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    ctx.emit('unclesam:eagleDrive', { stage: 'gather', at: D.from, dir: f.F, dur: EAGLE.gather, eid: D.eid });
  },
  enter: {
    glide(ctx) {
      const p = ctx.p, D = ctx.data, c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y), len = Math.max(0, D2(c, p.pos) - EAGLE.runTo);
      D.face = Math.atan2(F.y, F.x); faceBody(p, D.face);
      // carried: one long low leg toward the rim (the ball stays in his hands; the wings are light, not a body)
      D.to = leg(ctx, { x: p.pos.x + F.x * len, y: p.pos.y + F.y * len }, EAGLE.glide * 0.95, D.face, { plant: false });
      ctx.emit('unclesam:eagleDrive', { stage: 'glide', at: at(p), to: D.to, dir: F, dur: EAGLE.glide, lift: EAGLE.lift, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'takeoff'); release(ctx, 'takeoff');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('unclesam:eagleDrive', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: EAGLE.rise, hang: EAGLE.hang, args: { pose: 'dunkOneHigh' } });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.started = true; D.t1 = now(ctx);
    on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && e.ok) ctx.emit('unclesam:eagleDrive', { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid }); });
    scoreLater(ctx, 'unclesam:eagleDrive');
    ctx.emit('unclesam:eagleDrive', { stage: 'takeoff', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { d: +D2(rimOf(D.hoop), p.pos).toFixed(2) } };
  },
  step(ctx) { if (ctx.phase === 'dunk') dunkDone(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (pair): STAR SHOT
// The launcher appears in front of him, the real ball goes into it and he braces: while he braces the held ball is a
// blockable shot (play.block.addSource). Then the ball leaves the launcher's mouth on a high arc through the rim (the
// play layer's own launch: the world judges it). 3 points through the scoring transaction when it goes in; blocked or
// missed, nothing.
registerAbility({
  id: 'unclesam.starShot', name: 'STAR SHOT', kind: 'followup', cooldown: 0, icon: ICONS.starShot,
  ai: { cat: 'shot', risk: 0.2, dist: STAR.maxD },
  desc: 'On their half, from the arc out to half court: the launcher, the brace - and the ball on a high arc. Worth 3. Blockable while you brace.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['brace', STAR.brace], ['fire', STAR.recoil]],
  commitAt: 'brace', resolveAt: { phase: 'fire', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    const S = starSpot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), f = frame(p, E);
    D.eid = eidOf(ctx, 'starShot'); D.from = at(p); D.hoop = f.hoop; D.F = f.F; D.face = Math.atan2(f.F.y, f.F.x);
    occupy(ctx, [['brace', STAR.brace], ['fire', STAR.recoil]], { move: 'locked' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    void pl;
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit('unclesam:starShot', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); } });
    ctx.emit('unclesam:starShot', { stage: 'brace', at: D.from, dir: f.F, hoop: D.hoop, dur: STAR.brace, muzzle: STAR.muzzle, muzzleZ: STAR.muzzleZ, eid: D.eid });
  },
  // the braced, loaded ball sits in the launcher at his shoulder (STAR.loadF in front, STAR.loadZ up): an opponent's
  // ordinary jump whose hands reach that point knocks it loose - the block (no roll: geometry and timing only)
  step(ctx) {
    if (ctx.phase !== 'brace') return;
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (!p.ball || D.blocked || !pl.block.reachVolume) return;
    if (pl.protect.has?.(p, PROT.BLOCK) || pl.protect.has?.(p, PROT.BALL)) return;
    const L0 = { x: p.pos.x + D.F.x * STAR.loadF, y: p.pos.y + D.F.y * STAR.loadF, z: STAR.loadZ };
    const qs = E.opponentsOf(p).filter((q) => E.inPlay(q) && !q.down).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const q of qs) {
      const v = pl.block.reachVolume(q);
      if (!v || Math.hypot(v.x - L0.x, v.y - L0.y) > v.r + STAR.loadR || L0.z < v.z0 || L0.z > v.z1) continue;
      const dx = L0.x - q.pos.x, dy = L0.y - q.pos.y, l = Math.hypot(dx, dy) || 1;
      const r = pl.ball.loose(p, { by: q, why: 'block', vel: { vx: (dx / l) * 6, vy: (dy / l) * 6, vz: 3 } });
      if (!r?.ok) continue;
      pl.emit(EV.BLOCK, { who: q, shooter: p, kind: 'shot', side: null, ability: false, outcome: 'loose', at: L0, source: 'unclesam.starShot', held: true });
      return;
    }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' };
    const c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y);
    const Rp = { x: p.pos.x + F.x * STAR.muzzle * 0.5, y: p.pos.y + F.y * STAR.muzzle * 0.5, z: STAR.muzzleZ };
    const dist = Math.hypot(c.x - Rp.x, c.y - Rp.y), tau = Math.max(1.05, (0.55 + dist / 42) * STAR.arc);
    const r = launch(pl, p, { R: Rp, T: { x: c.x, y: c.y, z: c.z }, tau, hoop: D.hoop, kind: 'unclesam.starShot', info: { source: ctx.ab.id, cannon: true } });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    pl.shoot.track?.(r.rec);
    scoreBound(ctx, 'unclesam:starShot', r.rec, STAR.pts, 'none');
    ctx.emit('unclesam:starShot', { stage: 'release', at: at(p), R: Rp, dir: F, hoop: D.hoop, tau: +tau.toFixed(3), eid: D.eid });
    return { ok: true, result: { D: +dist.toFixed(2) } };
  },
});

// ================================================================ V: CANNON PASS
registerAbility({
  id: 'unclesam.cannonPass', name: 'CANNON PASS', kind: 'base', cooldown: CANNON.cooldown, icon: ICONS.cannonPass,
  ai: { cat: 'pass', risk: 0.1 },
  desc: 'The launcher loads the ball and fires it to your nearest teammate. Ordinary interceptions can\'t touch it; ability interceptions can.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['load', CANNON.load], ['look', CANNON.look], ['fire', CANNON.recover]],
  commitAt: 'load', resolveAt: { phase: 'fire', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: a protected pass to the borrower\'s nearest teammate', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    if (!nearestMate(p, ctx.engine)) return CANNON.toast;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, m = nearestMate(p, ctx.engine);
    D.eid = eidOf(ctx, 'cannonPass'); D.from = at(p); D.mate = m.q;
    occupy(ctx, [['load', CANNON.load], ['look', CANNON.look], ['fire', CANNON.recover]], { move: 'locked' });
    p.vel.x = 0; p.vel.y = 0;
    const a = Math.atan2(m.q.pos.y - p.pos.y, m.q.pos.x - p.pos.x);
    faceBody(p, a);
    ctx.emit('unclesam:cannonPass', { stage: 'load', at: D.from, mate: m.q, mateAt: at(m.q), ang: a, eid: D.eid });
  },
  enter: { look(ctx) { ctx.emit('unclesam:cannonPass', { stage: 'look', at: at(ctx.p), eid: ctx.data.eid }); } },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the receiver: the one aimed at, if he is still there and free; else whoever is nearest now
    let q = D.mate;
    if (!q || !E.inPlay(q) || q.down) q = nearestMate(p, E)?.q || null;
    if (!q) return { ok: false, reason: CANNON.toast };
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    const r = pl.pass.throw(p, { to: q, named: true, category: PASS_CAT.RESIST, track: true, style: 'cannon' });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'no pass' };
    let done = false;
    const off = ctx.layer.bus.on(EV.PASS_CATCH, (e) => { if (!done && e.who === q) { done = true; off(); ctx.layer.bus.emit('unclesam:cannonPass', { who: p, stage: 'catch', at: at(q), mate: q, eid: D.eid }); } });
    const offI = ctx.layer.bus.on(EV.PASS_INTERCEPT, (e) => { if (!done && e.who !== q) { done = true; off(); offI(); ctx.layer.bus.emit('unclesam:cannonPass', { who: p, stage: 'intercepted', at: e.at || (e.who ? at(e.who) : at(p)), by: e.who || null, eid: D.eid }); } });
    ctx.engine.after(3, () => { off(); offI(); });
    ctx.emit('unclesam:cannonPass', { stage: 'fire', at: at(p), mate: q, mateAt: at(q), ball: r.ball ? { x: r.ball.x, y: r.ball.y, z: r.ball.z } : null, eid: D.eid });
    return { ok: true, result: { to: q.name } };
  },
});

// ================================================================ awakened B: FREEDOM!
// One use, with or without the ball. A cinematic of the whole court: every player in the game is held where he stands
// (one reservation with the ball: nothing else can touch it), the ball is brought to him (from whoever had it, or off
// the floor), he holds it up, and at the strike it leaves his hands for the sky and falls straight down through the
// far rim inside a column of light - a real ball, launched by the play layer and judged by the world. 3 points through
// ONE scoring transaction (onMiss 'award': the spectacle is the score - the reference's "scoring a 3"). The match then
// restarts as after any basket. Nobody is hurt; the props leave; the court returns to normal.
registerAbility({
  id: 'unclesam.freedom', name: 'FREEDOM!', kind: 'awakened', cooldown: 0, uses: FREEDOM.uses, icon: ICONS.freedom,
  ai: { cat: 'score', risk: 0.05 },
  desc: 'Once per Awakening, with or without the ball: a full-court declaration - the ball falls from the sky through their rim in a column of light. Worth 3.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['declare', FREEDOM.declare], ['arrive', FREEDOM.arrive], ['build', FREEDOM.build], ['strike', FREEDOM.strike + FREEDOM.fallT], ['settle', FREEDOM.settle]],
  commitAt: 'declare', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening cinematic tied to Uncle Sam\'s Awakening' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    if (pl.reserve.ballR?.()) return 'ball reserved';
    if (!ctx.engine.attackHoop(ctx.p)) return 'no hoop';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    D.eid = eidOf(ctx, 'freedom'); D.from = at(p); D.hoop = E.attackHoop(p);
    const total = FREEDOM.declare + FREEDOM.arrive + FREEDOM.build + FREEDOM.strike + FREEDOM.fallT + FREEDOM.settle;
    // everyone in the game held (those a protection shields stay free), the ball with them
    D.held = E.participants().filter((q) => q !== p && E.inPlay(q) && !pl.reserve.of(q) && guardOpen(pl, q, 'unclesam.freedom', p));
    const r = pl.reserve.take({ by: p, who: D.held, ball: true, kind: 'unclesam.freedom', prio: 4, allow: [], cancelOn: ['leave', 'dead'], stunOk: [p, ...D.held], dur: total + 0.2 });
    if (r?.ok) {
      D.R = r.R;
      ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('ended'); });
      for (const q of D.held) D.R.steer?.(q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    } else D.held = [];
    occupy(ctx, [['declare', FREEDOM.declare], ['arrive', FREEDOM.arrive], ['build', FREEDOM.build], ['strike', FREEDOM.strike]], { move: 'locked' });
    pl.protect.open(p, PROT.CINE, { dur: total, source: 'unclesam.freedom' });
    p.vel.x = 0; p.vel.y = 0;
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    ctx.emit('unclesam:freedom', { stage: 'declare', at: D.from, hoop: D.hoop, rim: c, held: D.held, reserved: !!D.R, toast: FREEDOM.line, eid: D.eid });
  },
  enter: {
    arrive(ctx) { const D = ctx.data; ctx.emit('unclesam:freedom', { stage: 'arrive', at: at(ctx.p), rim: rimOf(D.hoop), dur: FREEDOM.arrive, eid: D.eid }); },
    build(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      // the ball comes to him through the reservation: from whoever holds it, or the free ball
      if (!p.ball) {
        const h = pl.holder?.() || null;
        const tr = (from) => (D.R ? D.R.transfer(from, p, 'cine', { force: true, anyPhase: true }) : pl.ball.transfer(from, p, 'cine', { force: true, anyPhase: true }));
        const r = tr(h && h !== p ? h : null);
        D.took = r?.ok ? (h && h !== p ? h : 'free') : null;
      }
      ctx.emit('unclesam:freedom', { stage: 'build', at: at(p), rim: rimOf(D.hoop), from: D.took && D.took !== 'free' ? D.took : null, has: !!p.ball, toast: FREEDOM.line2, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'no ball' };
    const c = rimOf(D.hoop);
    // the strike: the ball leaves his hands for the sky and falls straight down the column through the ring
    D.R?.releaseBall?.();
    const Rp = { x: c.x, y: c.y, z: c.z + FREEDOM.liftZ };
    const vz0 = -(FREEDOM.liftZ / FREEDOM.fallT - 16 * FREEDOM.fallT);
    const r = launch(pl, p, { R: Rp, T: { x: c.x, y: c.y, z: c.z }, tau: FREEDOM.fallT, hoop: D.hoop, kind: 'unclesam.freedom', vel: { vx: 0, vy: 0, vz: vz0 }, info: { source: ctx.ab.id, cine: true } });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    pl.shoot.track?.(r.rec);
    pl.block.unblockable(p, { by: 'all', dur: FREEDOM.fallT + 0.6, source: 'unclesam.freedom' });
    scoreBound(ctx, 'unclesam:freedom', r.rec, FREEDOM.pts, 'award');
    ctx.emit('unclesam:freedom', { stage: 'strike', at: at(p), rim: c, top: Rp, fall: FREEDOM.fallT, eid: D.eid });
    return { ok: true, result: { held: D.held.length } };
  },
  end(ctx) {
    const D = ctx.data;
    ctx.emit('unclesam:freedom', { stage: 'recover', at: at(ctx.p), rim: D.hoop ? rimOf(D.hoop) : null, eid: D.eid });
  },
});

// ================================================================ T: Zone PRESIDENT
export const PRES_STATUS = 'unclesam.president';
const presCaps = () => ({ 'pp.shoot.prep': { mul: PRES.prep }, 'pp.shoot.release': { mul: PRES.release } });
registerZone({
  id: 'unclesam.president', name: 'PRESIDENT', style: ID, dur: PRES.dur,
  blurb: 'The whole team shoots faster; every teammate gets 20% Zone meter, once, when you turn it on.',
  components: [
    { id: 'speed', kind: 'general', tag: 'shooting', text: 'Your whole team shoots faster' },
    { id: 'meter', kind: 'general', tag: 'team', text: 'Each teammate gets 20% Zone meter at activation (once)' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer, E = ctx.engine, D = ctx.data;
    const team = [p, ...E.teammatesOf(p).filter((q) => E.inPlay(q))];
    D.team = team;
    const grants = [];
    for (const q of team) {
      L.status.apply(q, { id: PRES_STATUS, name: q === p ? 'PRESIDENT' : 'PRESIDENT (TEAM)', cat: 'buff', family: PRES_STATUS, source: 'unclesam.president', by: p, dur: ctx.left, caps: presCaps() });
      refreshMods(pl, q);
      // the meter grant: once per activation, teammates only (a teammate whose own Zone is on gets nothing: meters
      // don't fill while active). A grant never activates anything, so two Presidents can't chain each other.
      if (q !== p) grants.push({ who: q, amt: +L.meters.add(q, 'zone', PRES.meter).toFixed(4) });
    }
    ctx.emit('unclesam:president', { stage: 'on', at: at(p), team: team.filter((q) => q !== p), grants, eid: `unclesam.president@${p.anime?.key ?? p.name}@${Math.round(L.now() * 120)}` });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    for (const q of D.team || []) { ctx.layer.status.remove(q, PRES_STATUS, 'zone end'); refreshMods(pl, q); }
    ctx.emit('unclesam:president', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'UNCLE SAM', title: 'We Need You In The Game', rarity: 'limited', limited: true,
  desc: 'Point guard, offensive scoring (Basketball: Zero, Uncle Sam). A declaration that opens a light-winged drive or a launcher shot, a protected launcher pass, and a full-court spectacle.',
  blurb: 'Declaration (Eagle Drive / Star Shot), Cannon Pass, Freedom! and the President Zone.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'unclesam.declaration', a2: 'unclesam.cannonPass' },
  moves: [['C', 'DECLARATION (with the ball)'], ['C', 'EAGLE DRIVE (after it, near the arc)'], ['V', 'STAR SHOT (after it, their half)'], ['V', 'CANNON PASS (to the nearest teammate)'],
    ['G', AWAKEN.name], ['B', 'FREEDOM! (awakened, once)'], ['T', 'PRESIDENT']],
  zoneInfo: [{ id: 'unclesam.president', name: 'PRESIDENT', blurb: 'The team shoots faster; teammates get 20% Zone meter.' }],
  zones: ['unclesam.president'],
  awakening: {
    id: 'unclesam.awaken', name: AWAKEN.name, requires: AWAKEN.requiresNoBall ? { ball: 'none' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'unclesam.declaration', a2: 'unclesam.cannonPass', a3: 'unclesam.freedom' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('unclesam:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('unclesam:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
