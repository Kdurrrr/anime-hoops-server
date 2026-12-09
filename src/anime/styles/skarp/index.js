// SKARP - ordinary limits removed (request 13 section 18; docs/anime/skarp.md; evidence
// docs/research/bbz-styles4-skarp.md). A RESTRICTED Style (access.js): registered hidden, taken out of the deal list
// at load, worn only where the server's rules allow it. Gameplay only: registers the Style, its abilities and its Zone
// on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx). NO Awakening: none
// is documented ("There is no awakening") and none is invented.
//
//   C  (off ball) skarp.lightningSlap   LIGHTNING SLAP: the lunge at the opposing handler, the arm through the contact:
//                                       the ball knocked loose (a free ball: exposed, not handed over) and the victim
//                                       thrown into a long ragdoll. Not a foul.
//   C  (on ball)  skarp.thunderSwarm    THUNDER SWARM: a three-leg drive (burst, cut, drive) with the ball attached;
//                                       opens RUMBLE AND FLASH in C for a few seconds
//   C  follow-up  skarp.rumbleAndFlash  RUMBLE AND FLASH: the layup near the rim, else the assisted jump shot from range
//   V  (on ball)  skarp.dash            DASH: an enormous burst along the stick; reaching the rim's range it becomes the
//                                       automatic unblockable layup (scored once, by the ordinary finish)
//   V  (off ball) skarp.thunderClap     THUNDER CLAP AND FLASH: across the court to the opposing handler, a guaranteed
//                                       steal; through Skarp's own interaction capability it calls off the target's
//                                       running move or cinematic (never once scoring has committed) through their
//                                       own cleanup, and every participant gets his controls back
//   T             skarp.papayaVision    PAPAYAVISION (staff only): no-look sure threes from the three-point area; up to
//                                       three automatic ankle breaks of a defender in front of him
// Every outcome is decided here in sim code; every one emits 'skarp:*' bus events with exact positions; fx / sfx only
// draw them. Determinism: no rolls at all (every outcome is geometry and state); sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { faceBody, SHOOT_EV } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, registerGuardRule, GUARD_CATS } from '../../play/guard.js';
import { STYLE_IDS } from '../index.js';
import { ID, PALETTE, SLAP, SWARM, RUMBLE, DASH, CLAP, PAPAYA } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot } from './play.js';
import { unit, D2, rimOf, angDiff } from './court.js';
import { slapTarget, clapTarget, rumbleKind, inPapayaArea, defenderAhead, nearestOpp, committed, handlerOf } from './targets.js';
import { RESTRICTED, pullFromDeal } from './access.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

// (request s.18 "Access policy": never dealt, never listed; the room's rules decide - access.js)
pullFromDeal(STYLE_IDS);

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const ang = (v) => Math.atan2(v.y, v.x);
const eidOf = (ctx, move) => `skarp.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }
const isHuman = (ctx) => { const pl = playOf(ctx.layer); return pl ? !!pl.input?.isHuman?.(ctx.p) : !!ctx.p.isPlayer; };
function stickOf(ctx) { const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
// where a move goes: a human's stick, else the AI's intent, else `dflt`
function aimDir(ctx, dflt) {
  const s = (isHuman(ctx) ? stickOf(ctx) : null) || (ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? unit(ctx.intent.dir.x, ctx.intent.dir.y) : null);
  return s || dflt;
}
const guardOf = (pl, q, id, p) => pl.guard?.check?.(q, id, { attacker: p }) || { out: 'open' };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// one scripted leg: the real body moves there (continuous travel, the rig steps it), the ball carried if he has it
// the ball palmed through a leg: at his speed (up to ~90 ft/s) the engine's carry (the hands at hand speed) would leave
// the ball feet behind him - Skarp's ball rides with him, on the carry point, every substep of a leg (sim-side, exact)
function palm(ctx) {
  const p = ctx.p, b = p.ball, L = ctx.data.leg;
  if (!b || !L || L.done) return;
  const c = p.poseFn?.(p)?.carry;
  if (!c) return;
  b.x = c.x; b.y = c.y; b.vx = p.vel.x; b.vy = p.vel.y;
}
function leg(ctx, to, dur, face, { plant = true, margin = 1, fullCourt = false } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, margin), d = D2(c, p.pos);
  stopLeg(ctx, 'leg');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: d / Math.max(0.03, dur), ball: p.ball ? 'carry' : undefined, face, plant, fullCourt, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
const DRIB = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
function toRim(p, E) { const h = E.attackHoop(p), c = h ? rimOf(h) : null; return { h, c, F: c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) } }; }
// one 'score' event of `type` when p's next made basket is scored (the ordinary points: the finish's own)
function scoreLater(ctx, type, eid, maxT = 6) {
  const p = ctx.p, bus = ctx.layer.bus;
  let done = false;
  const off = bus.on(EV.MATCH + 'score', (e) => {
    if (done || e.who !== p) return;
    done = true; off();
    bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.pts ?? null, eid });
  });
  ctx.engine.after(maxT, () => { if (!done) { done = true; off(); } });
}
// the jump shot / layup phase ends when his action is over
function finishDone(ctx, act) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (D.fin && now(ctx) - D.fin > 0.05 && !pl?.actions.is(ctx.p, act)) ctx.next();
}
// the layup off his own ball: finish.js's ability layup (the ordinary judge scores it, once)
function layup(ctx, rise, type) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit(type, { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); } });
  on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && !D.rimmed) { D.rimmed = true; ctx.emit(type, { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid }); } });
  const r = pl.finish.alleyOop(p, { ability: true, kind: 'layup', rise, args: { force: true } });
  if (r?.ok || r?.buffered) { D.fin = now(ctx); D.act = ACT.LAYUP; scoreLater(ctx, type, D.eid, 3); }
  return r;
}

// ---------------------------------------------------------------- Skarp's interaction capability (request s.18)
// The protection matrix (play/guard.js): Lightning Slap is a knock that the ordinary protections stop (a protected
// dribble, a ball shield, a cinematic); Thunder Clap and Flash is Skarp's OWN attack, the only one that goes through
// them - no ordinary ability gets this.
registerAttack('skarp.lightningSlap', { family: 'knock', against: [GUARD_CATS.KNOCK, PROT.BALL, PROT.STEAL_ABILITY, GUARD_CATS.EVADE, GUARD_CATS.DRIBBLE, PROT.CINE] });
const CLAP_PIERCES = [PROT.STEAL_ABILITY, PROT.STEAL, PROT.BALL, PROT.CINE, GUARD_CATS.EVADE, GUARD_CATS.DRIBBLE, GUARD_CATS.SCORE_CINE, PROT_KIND.DRIBBLE, PROT_KIND.IFRAME];
registerAttack('skarp.thunderClap', { family: 'steal', against: CLAP_PIERCES, tier: CLAP.prio });
for (const c of CLAP_PIERCES) registerGuardRule('skarp.thunderClap', c, 'pass');
registerAttack('skarp.papayaVision', { family: 'ankle', against: [GUARD_CATS.EVADE, PROT.CINE] });

// What the target is in the middle of, and calling it off through its own cleanup. -> { ok, reason, done: [...] }
// Never once scoring has committed (his shot is up, or a transaction of his already scored); never another Skarp's
// interruption (the same priority: the first one stands). Everything else he runs ends through its own path:
//   his ability runs   layer.abilities.cancelRun (each run's onEnd cleanups: slots, legs, props, listeners)
//   his reservation    R.cancel (participants' forced input given back, the ball reservation released)
//   his transactions   open, unscored play.score transactions he opened: cancelled (nothing was registered)
//   what he placed     cinematic statuses (cat 'cine') he put on anyone, his time freezes, his actors and tethers
export function interruptPlan(L, pl, q) {
  const runs = (q.anime?.runs || []).filter((r) => !r.done);
  if (runs.some((r) => r.ab?.id === 'skarp.thunderClap')) return { ok: false, reason: 'outranked' };
  const scoredT = (pl.score?.list?.() || []).some((T) => T.by === q && T.state === 'scored');
  const flying = (pl.score?.list?.() || []).some((T) => T.by === q && T.state === 'open' && T.rec);
  if (scoredT || flying) return { ok: false, reason: 'scoring committed' };
  const R = pl.reserve?.of?.(q) || null;
  const Ts = (pl.score?.list?.() || []).filter((T) => T.by === q && T.state === 'open' && !T.rec);
  return { ok: true, runs, R: R && R.state === 'live' ? R : null, Ts };
}
export function interrupt(L, pl, q, plan, why = 'skarp.thunderClap') {
  const done = [];
  for (const run of plan.runs) if (L.abilities.cancelRun(run, why)) done.push(`run:${run.ab.id}`);
  if (plan.R && plan.R.state === 'live') { plan.R.cancel(why); done.push(`reserve:${plan.R.kind}`); }
  for (const T of plan.Ts) if (T.state === 'open') { T.cancel(why); done.push(`score:${T.source}`); }
  for (const r of L.recs()) {
    const n = L.status.clear(r.p, (s) => s.by === q && s.cat === 'cine', why) || 0;
    if (n) done.push(`cine:${r.p.name}`);
  }
  try { if (pl.time?.clearBy?.({ by: q }, why)) done.push('time'); } catch { /* (no time module) */ }
  try { if (pl.actors?.clearBy?.({ by: q }, why)) done.push('actors'); } catch { /* */ }
  try { if (pl.tether?.clearBy?.({ by: q }, why)) done.push('tethers'); } catch { /* */ }
  return done;
}

// ================================================================ C (off ball): LIGHTNING SLAP
registerAbility({
  id: 'skarp.lightningSlap', name: 'LIGHTNING SLAP', kind: 'base', cooldown: SLAP.cooldown, icon: ICONS.slap,
  ai: { cat: 'steal', risk: 0.2, dist: SLAP.reach },
  desc: 'Without the ball: lunge at the ball handler and swing through. The ball is knocked loose and he lies there a long time. Not a foul.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['antic', SLAP.antic], ['approach', SLAP.approach], ['swing', SLAP.swing], ['follow', SLAP.follow]],
  commitAt: 'antic', resolveAt: { phase: 'follow', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: { cooldown: SLAP.whiffCd },
  interruptible: true,
  copy: { ok: false, why: 'a staff-only Style\'s move' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const S = slapTarget(ctx.p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, S = slapTarget(p, E);
    D.eid = eidOf(ctx, 'lightningSlap'); D.q = S.q; D.from = at(p);
    D.face = Math.atan2(S.q.pos.y - p.pos.y, S.q.pos.x - p.pos.x);
    // the swing's side: his strong hand comes across (right hand: the ball goes off to his left of the line)
    D.side = p.d?.hand === 'left' ? 1 : -1;
    occupy(ctx, [['antic', SLAP.antic], ['approach', SLAP.approach], ['swing', SLAP.swing]], { move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    ctx.emit('skarp:lightningSlap', { stage: 'antic', at: D.from, victim: S.q, dir: unit(S.q.pos.x - p.pos.x, S.q.pos.y - p.pos.y), side: D.side, eid: D.eid });
  },
  enter: {
    approach(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q, u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = D2(q.pos, p.pos);
      D.face = ang(u); faceBody(p, D.face);
      D.to = leg(ctx, { x: p.pos.x + u.x * Math.max(0, d - SLAP.contact), y: p.pos.y + u.y * Math.max(0, d - SLAP.contact) }, SLAP.approach * 0.95, D.face);
      ctx.emit('skarp:lightningSlap', { stage: 'approach', at: at(p), to: D.to, dir: u, eid: D.eid });
    },
    swing(ctx) { stopLeg(ctx, 'swing'); const p = ctx.p; p.vel.x = 0; p.vel.y = 0; ctx.emit('skarp:lightningSlap', { stage: 'swing', at: at(p), dir: unit(Math.cos(ctx.data.face), Math.sin(ctx.data.face)), side: ctx.data.side, eid: ctx.data.eid }); },
  },
  // the contact, at the end of the swing: the ball off, the victim thrown along the swing (guard decides)
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q, pl = playOf(ctx.layer), E = ctx.engine;
    release(ctx, 'follow');
    const hit = { at: at(p), victim: q, eid: D.eid };
    if (!q.ball || !E.inPlay(q) || D2(q.pos, p.pos) > SLAP.contact + 1.4) { ctx.emit('skarp:lightningSlap', { stage: 'whiff', ...hit, why: q.ball ? 'out of reach' : 'no ball' }); return { ok: false, reason: 'missed' }; }
    const g = guardOf(pl, q, 'skarp.lightningSlap', p);
    if (g.out !== 'open') { ctx.emit('skarp:lightningSlap', { stage: 'refused', ...hit, why: g.window?.cat ?? g.rule ?? 'protected' }); return { ok: false, reason: 'protected' }; }
    const F = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), S = { x: -F.y * D.side, y: F.x * D.side };
    // the swing's line: across him and on (the ball goes off the line the arm travels)
    const sw = unit(S.x * 0.8 + F.x * 0.6, S.y * 0.8 + F.y * 0.6);
    const lr = pl.ball.loose(q, { by: p, why: 'deflect', vel: { vx: sw.x * SLAP.ballSpeed, vy: sw.y * SLAP.ballSpeed, vz: SLAP.ballUp } });
    const to = E.clampToBounds(q.pos.x + sw.x * SLAP.throwDist, q.pos.y + sw.y * SLAP.throwDist, 1.5);
    const rv = pl.ragdoll.hit(q, { by: p, tier: SLAP.ragTier, dir: sw, to, dur: SLAP.ragDur });
    ctx.emit('skarp:lightningSlap', { stage: 'contact', ...hit, victimAt: at(q), dir: sw, loose: !!lr?.ok, down: !!rv?.ok, dur: SLAP.ragDur });
    return { ok: true, result: { loose: !!lr?.ok, down: !!rv?.ok } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C (on ball): THUNDER SWARM
registerAbility({
  id: 'skarp.thunderSwarm', name: 'THUNDER SWARM', kind: 'base', cooldown: SWARM.cooldown, icon: ICONS.swarm,
  ai: { cat: 'move', risk: 0.15, dist: SWARM.burstLen + SWARM.cutLen + SWARM.driveLen },
  desc: 'With the ball: a high-speed drive - burst, cut, drive - past the defense. RUMBLE AND FLASH opens in C.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['crouch', SWARM.crouch], ['burst', SWARM.burst], ['cut', SWARM.cut], ['drive', SWARM.drive], ['settle', SWARM.settle]],
  commitAt: 'crouch', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  interruptible: true,
  copy: { ok: false, why: 'a staff-only Style\'s move' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!ctx.engine.attackHoop(p)) return 'no hoop';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, R0 = toRim(p, E);
    D.eid = eidOf(ctx, 'thunderSwarm'); D.from = at(p); D.hoop = R0.h;
    D.F = aimDir(ctx, R0.F);
    occupy(ctx, [['crouch', SWARM.crouch], ['burst', SWARM.burst], ['cut', SWARM.cut], ['drive', SWARM.drive]], { protect: DRIB(['crouch', 'burst', 'cut', 'drive']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, ang(D.F));
    D.route = [at(p)];
    ctx.emit('skarp:thunderSwarm', { stage: 'crouch', at: D.from, dir: D.F, dur: SWARM.crouch, eid: D.eid });
  },
  enter: {
    burst(ctx) {
      const p = ctx.p, D = ctx.data;
      D.to = leg(ctx, { x: p.pos.x + D.F.x * SWARM.burstLen, y: p.pos.y + D.F.y * SWARM.burstLen }, SWARM.burst * 0.95, ang(D.F), { margin: SWARM.margin });
      D.route.push({ ...D.to, z: 0 });
      ctx.emit('skarp:thunderSwarm', { stage: 'burst', n: 1, at: at(p), to: D.to, dir: D.F, eid: D.eid });
    },
    cut(ctx) {
      // the change of direction: off the drive line, away from the nearest defender
      const p = ctx.p, D = ctx.data, E = ctx.engine, R = { x: -D.F.y, y: D.F.x };
      const n = nearestOpp(p, E, p.pos);
      const s = n ? -(Math.sign((n.q.pos.x - p.pos.x) * R.x + (n.q.pos.y - p.pos.y) * R.y) || 1) : ((p.dr?.hand ?? 1) >= 0 ? 1 : -1);
      const a = ang(D.F) + s * SWARM.cutAng, u = { x: Math.cos(a), y: Math.sin(a) };
      D.side = s;
      D.to = leg(ctx, { x: p.pos.x + u.x * SWARM.cutLen, y: p.pos.y + u.y * SWARM.cutLen }, SWARM.cut * 0.95, a, { margin: SWARM.margin });
      D.route.push({ ...D.to, z: 0 });
      if (p.dr) p.dr.hand = s >= 0 ? -1 : 1;
      ctx.emit('skarp:thunderSwarm', { stage: 'cut', at: at(p), to: D.to, dir: u, side: s, eid: D.eid });
    },
    drive(ctx) {
      // the last leg: straight at the rim again (or on along the stick if there is no rim to drive at)
      const p = ctx.p, D = ctx.data, E = ctx.engine, R0 = toRim(p, E);
      const u = R0.c ? R0.F : D.F, d = R0.c ? Math.min(SWARM.driveLen, Math.max(0, D2(R0.c, p.pos) - 4)) : SWARM.driveLen;
      D.to = leg(ctx, { x: p.pos.x + u.x * d, y: p.pos.y + u.y * d }, SWARM.drive * 0.95, ang(u), { margin: SWARM.margin });
      D.route.push({ ...D.to, z: 0 });
      ctx.emit('skarp:thunderSwarm', { stage: 'burst', n: 2, at: at(p), to: D.to, dir: u, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'settle'); release(ctx, 'settle');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    ctx.emit('skarp:thunderSwarm', { stage: 'end', at: at(p), route: D.route, eid: D.eid });
    whileHeld(ctx, 'skarp.rumbleAndFlash', SWARM.window);
    return { ok: true, result: { route: D.route.length }, followup: 'skarp.rumbleAndFlash', followupWindow: SWARM.window };
  },
  step(ctx) { palm(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});
// a follow-up open only while he still has THIS ball (a pass, a shot or a steal takes it out of C)
function whileHeld(ctx, id, win) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine, t1 = L.now() + win;
  const tick = () => {
    if (p.anime?.slots?.a1?.followup?.id !== id || L.now() > t1) return;
    if (!p.ball) { L.abilities.expireFollowups(p, 'ball gone'); return; }
    E.after(0.1, tick);
  };
  E.after(0.1, tick);
}

// ================================================================ C follow-up: RUMBLE AND FLASH
registerAbility({
  id: 'skarp.rumbleAndFlash', name: 'RUMBLE AND FLASH', kind: 'followup', cooldown: RUMBLE.cooldown, icon: ICONS.rumble,
  ai: { cat: 'score', risk: 0.1, dist: RUMBLE.maxD },
  desc: 'After Thunder Swarm: near the rim a layup, from range a near-perfect jump shot. Both can be blocked.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', RUMBLE.gather], ['finish', 2.4]],
  commitAt: 'gather', resolveAt: { phase: 'finish', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'refund',
  followupWindow: SWARM.window,
  copy: { ok: false, why: 'Thunder Swarm\'s finish' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const K = rumbleKind(ctx.p, ctx.engine);
    if (K.why) return K.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, R0 = toRim(p, E), K = rumbleKind(p, E);
    D.eid = eidOf(ctx, 'rumbleAndFlash'); D.hoop = R0.h; D.kind = K.kind;
    occupy(ctx, [['gather', RUMBLE.gather]], { move: 'locked' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, ang(R0.F));
    ctx.emit('skarp:rumbleAndFlash', { stage: 'gather', at: at(p), kind: K.kind, D: +K.D.toFixed(2), dur: RUMBLE.gather, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    release(ctx, 'finish');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    if (D.kind === 'layup') {
      const r = layup(ctx, RUMBLE.rise, 'skarp:rumbleAndFlash');
      if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no layup' };
      ctx.emit('skarp:rumbleAndFlash', { stage: 'layup', at: at(p), hoop: D.hoop, eid: D.eid });
      return { ok: true, result: { kind: 'layup' } };
    }
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: RUMBLE.assist, dur: 2.2, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.fin = now(ctx); D.act = ACT.SHOOT;
    scoreLater(ctx, 'skarp:rumbleAndFlash', D.eid);
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('skarp:rumbleAndFlash', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    ctx.emit('skarp:rumbleAndFlash', { stage: 'shot', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { kind: 'shot' } };
  },
  step(ctx) { if (ctx.phase === 'finish') finishDone(ctx, ctx.data.act); },
});

// ================================================================ V (on ball): DASH
registerAbility({
  id: 'skarp.dash', name: 'DASH', kind: 'base', cooldown: DASH.cooldown, icon: ICONS.dash,
  ai: { cat: 'move', risk: 0.1, dist: DASH.dist },
  desc: 'With the ball: an enormous burst along the stick. Reach the rim and it becomes an automatic layup nobody can block.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['antic', DASH.antic], ['dash', DASH.dur], ['finish', 2.4]],
  commitAt: 'antic', resolveAt: { phase: 'finish', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  interruptible: true,
  copy: { ok: false, why: 'a staff-only Style\'s move' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, R0 = toRim(p, E);
    D.eid = eidOf(ctx, 'dash'); D.from = at(p); D.hoop = R0.h;
    // movement first: the stick's direction (no opponent needed); the AI's intent; else at the rim
    D.F = aimDir(ctx, R0.F);
    occupy(ctx, [['antic', DASH.antic], ['dash', DASH.dur]], { protect: DRIB(['antic', 'dash']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, ang(D.F));
    ctx.emit('skarp:dash', { stage: 'antic', at: D.from, dir: D.F, eid: D.eid });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data;
      if (nearRim(ctx)) { ctx.next(); return; }
      D.to = leg(ctx, { x: p.pos.x + D.F.x * DASH.dist, y: p.pos.y + D.F.y * DASH.dist }, DASH.dur * 0.95, ang(D.F), { margin: DASH.margin });
      ctx.emit('skarp:dash', { stage: 'dash', at: at(p), to: D.to, dir: D.F, dur: DASH.dur, eid: D.eid });
    },
  },
  // reaching the rim's range mid-dash ends the dash there: the finish starts at once
  step(ctx) {
    const D = ctx.data;
    palm(ctx);
    if (ctx.phase === 'dash' && !D.near && nearRim(ctx)) { D.near = true; stopLeg(ctx, 'rim'); ctx.next(); return; }
    if (ctx.phase === 'finish') { if (D.act) finishDone(ctx, D.act); else ctx.next(); }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'finish'); release(ctx, 'finish');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (!nearRim(ctx)) {
      ctx.emit('skarp:dash', { stage: 'end', at: at(p), from: D.from, eid: D.eid });
      return { ok: true, result: { layup: false } };
    }
    // the automatic layup: nobody's block (ordinary or ability) for its length; the ordinary finish scores it, once
    pl.block.unblockable(p, { by: 'all', dur: DASH.unblockT, source: 'skarp.dash' });
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    const r = layup(ctx, DASH.rise, 'skarp:dash');
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no layup' };
    ctx.emit('skarp:dash', { stage: 'layup', at: at(p), from: D.from, hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { layup: true } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});
function nearRim(ctx) {
  const p = ctx.p, h = ctx.data.hoop;
  if (!h) return false;
  const c = rimOf(h);
  return Math.hypot(c.x - p.pos.x, c.y - p.pos.y) <= DASH.layupR;
}

// ================================================================ V (off ball): THUNDER CLAP AND FLASH
registerAbility({
  id: 'skarp.thunderClap', name: 'THUNDER CLAP AND FLASH', kind: 'base', cooldown: CLAP.cooldown, icon: ICONS.clap,
  ai: { cat: 'steal', risk: 0.1, dist: CLAP.range },
  desc: 'Without the ball: across the court to the ball handler in an instant and take it - through his move or his cinematic, never after his shot is up.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['gather', CLAP.gather], ['flash', CLAP.flash], ['travel', CLAP.travel], ['arrive', CLAP.arrive], ['recover', CLAP.recover]],
  commitAt: 'gather', resolveAt: { phase: 'arrive', at: 0 },
  cancelOn: ['dead'],
  whiff: { cooldown: CLAP.whiffCd },
  interruptible: false,
  copy: { ok: false, why: 'Skarp\'s own interaction capability' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const S = clapTarget(ctx.p, ctx.engine, pl);
    if (S.why) return S.why;
    const plan = interruptPlan(ctx.layer, pl, S.q);
    if (!plan.ok) return plan.reason === 'scoring committed' ? CLAP.toastCommitted : plan.reason;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), S = clapTarget(p, ctx.engine, pl);
    D.eid = eidOf(ctx, 'thunderClap'); D.q = S.q; D.from = at(p);
    occupy(ctx, [['gather', CLAP.gather], ['flash', CLAP.flash], ['travel', CLAP.travel], ['arrive', CLAP.arrive]], { move: 'scripted', protect: [[PROT.CINE, PROT_KIND.IFRAME, 'travel']] });
    p.vel.x = 0; p.vel.y = 0;
    D.face = Math.atan2(S.q.pos.y - p.pos.y, S.q.pos.x - p.pos.x); faceBody(p, D.face);
    ctx.emit('skarp:thunderClap', { stage: 'gather', at: D.from, victim: S.q, victimAt: at(S.q), dur: CLAP.gather, eid: D.eid });
  },
  enter: {
    flash(ctx) {
      // the origin flash and the start of the travel: at the target's spot NOW, stopping an arm's reach short
      const p = ctx.p, D = ctx.data, q = D.q, u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = D2(q.pos, p.pos);
      D.face = ang(u); faceBody(p, D.face);
      D.to = leg(ctx, { x: p.pos.x + u.x * Math.max(0, d - CLAP.stopShort), y: p.pos.y + u.y * Math.max(0, d - CLAP.stopShort) }, CLAP.flash + CLAP.travel * 0.9, D.face, { fullCourt: true, margin: 1 });
      ctx.emit('skarp:thunderClap', { stage: 'flash', at: D.from, to: D.to, dir: u, eid: D.eid });
    },
    travel(ctx) { ctx.emit('skarp:thunderClap', { stage: 'path', at: ctx.data.from, to: ctx.data.to, eid: ctx.data.eid }); },
  },
  // the possession interaction at the arrival: whoever of theirs holds the ball within reach (the handler may have
  // moved), his running transaction called off through its own cleanup, the ball into Skarp's hands
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, L = ctx.layer, pl = playOf(L), E = ctx.engine;
    stopLeg(ctx, 'arrive');
    p.vel.x = 0; p.vel.y = 0;
    const base = { at: at(p), from: D.from, eid: D.eid };
    if (committed(p, E, pl)) { release(ctx, 'arrive'); ctx.emit('skarp:thunderClap', { stage: 'whiff', ...base, why: 'scoring committed' }); return { ok: false, reason: 'scoring committed' }; }
    const q = handlerOf(p, E);
    if (!q || D2(q.pos, p.pos) > CLAP.arriveR) { release(ctx, 'arrive'); ctx.emit('skarp:thunderClap', { stage: 'whiff', ...base, why: q ? 'out of reach' : 'no ball' }); return { ok: false, reason: 'missed' }; }
    const plan = interruptPlan(L, pl, q);
    if (!plan.ok) { release(ctx, 'arrive'); ctx.emit('skarp:thunderClap', { stage: 'whiff', ...base, why: plan.reason }); return { ok: false, reason: plan.reason }; }
    const g = guardOf(pl, q, 'skarp.thunderClap', p);
    if (g.out !== 'open') { release(ctx, 'arrive'); ctx.emit('skarp:thunderClap', { stage: 'whiff', ...base, why: 'protected' }); return { ok: false, reason: 'protected' }; }
    const done = interrupt(L, pl, q, plan);
    if (done.length) ctx.emit('skarp:thunderClap', { stage: 'interrupt', ...base, victim: q, done });
    // our own slot is given back first, so the take is a plain change of hands
    release(ctx, 'arrive');
    // (request 14: the developer-authorised attack, named so play.contest lets it through what it pierces)
    const r = q.ball ? pl.ball.transfer(q, p, 'steal', { force: true, anyPhase: true, attack: 'skarp.thunderClap' }) : null;
    const got = !!r?.ok && !!p.ball;
    if (got) {
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      pl.ragdoll.hit(q, { by: p, tier: CLAP.staggerTier, dir: Math.hypot(u.x, u.y) > 0 ? u : { x: 1, y: 0 } });
      faceBody(p, ang(u));
      steady(p);
      // taken, not fetched: the ball is in his hands now (a dribble's bounce would leave it feet away, rolling to him)
      const b = p.ball, f = ang(u);
      if (b) { b.x = p.pos.x + Math.cos(f) * 0.7; b.y = p.pos.y + Math.sin(f) * 0.7; b.z = (p.z || 0) + 3.4; b.vx = b.vy = b.vz = 0; }
    }
    ctx.emit('skarp:thunderClap', { stage: got ? 'take' : 'whiff', ...base, victim: q, victimAt: at(q), done, why: got ? null : (r?.reason ?? 'no ball') });
    return got ? { ok: true, result: { victim: q.name, interrupted: done } } : { ok: false, reason: r?.reason || 'no ball' };
  },
  // (the arrival from full speed is his own, controlled: the stop never shakes the ball he just took loose)
  step(ctx) { if (ctx.phase === 'recover' || ctx.phase === 'arrive') steady(ctx.p); },
  end(ctx) { stopLeg(ctx, 'end'); },
});
function steady(p) { if (p.bal && p.bal.stumble > CLAP.steady) p.bal.stumble = CLAP.steady; }

// ================================================================ T: Zone PAPAYAVISION (staff only)
export const NOLOOK = 'skarp.papaya.noLook';
const noLookCaps = () => ({ 'pp.shoot.aimAssist': { add: PAPAYA.assist }, 'pp.shoot.range.three': { mul: PAPAYA.rangeMul }, 'pp.shoot.range.max': { mul: PAPAYA.rangeMul } });
registerZone({
  id: 'skarp.papayaVision', name: 'PAPAYAVISION', style: ID, dur: PAPAYA.dur, hidden: true,
  blurb: 'Staff only. No-look sure shots from the three-point area; up to three automatic ankle breaks.',
  components: [
    { id: 'noLook', kind: 'general', tag: 'shooting', text: 'From the three-point area: no-look jump shots that go in (blockable)' },
    { id: 'ankles', kind: 'general', tag: 'control', text: 'A defender in front of you is ankle-broken automatically (three times per Zone)' },
  ],
  start(ctx) {
    const p = ctx.p, D = ctx.data, L = ctx.layer;
    D.uses = 0; D.last = -Infinity; D.shots = 0;
    D.off = L.bus.on(SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p || !L.status.has(p, NOLOOK)) return;
      D.shots++;
      L.bus.emit('skarp:papaya', { who: p, stage: 'noLook', at: at(p), n: D.shots });
    });
    ctx.emit('skarp:papaya', { stage: 'on', at: at(p), toast: PAPAYA.toast, uses: PAPAYA.uses });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, L = ctx.layer, pl = playOf(L), E = ctx.engine;
    if (!pl) return;
    // the no-look status: on while he has the ball in the three-point area (read at the release), off elsewhere
    const want = !!p.ball && inPapayaArea(p, E), has = L.status.has(p, NOLOOK);
    if (want && !has) { L.status.apply(p, { id: NOLOOK, name: 'NO LOOK', cat: 'buff', family: NOLOOK, source: 'skarp.papayaVision', by: p, dur: PAPAYA.dur, caps: noLookCaps() }); refreshMods(pl, p); }
    else if (!want && has && !pl.actions.is(p, ACT.SHOOT)) { L.status.remove(p, NOLOOK, 'area'); refreshMods(pl, p); }
    // the automatic ankle breaks: a defender in front, while he has the ball; the counter is the Zone's, never reset
    if (!p.ball || D.uses >= PAPAYA.uses || L.now() - D.last < PAPAYA.ankleGap) return;
    const f = defenderAhead(p, E, { range: PAPAYA.ankleR, cone: PAPAYA.ankleCone });
    if (!f || pl.ankle.isDown?.(f.q)) return;
    if (guardOf(pl, f.q, 'skarp.papayaVision', p).out !== 'open') return;
    const u = unit(f.q.pos.x - p.pos.x, f.q.pos.y - p.pos.y);
    const r = pl.ankle.trigger(f.q, p, { cause: CAUSE.ABILITY_ANKLE, dir: Math.hypot(u.x, u.y) > 0 ? u : { x: 1, y: 0 }, source: 'skarp.papayaVision' });
    D.last = L.now();
    if (r?.ok) { D.uses++; L.bus.emit('skarp:papaya', { who: p, stage: 'ankle', at: at(p), victim: f.q, victimAt: at(f.q), n: D.uses, left: PAPAYA.uses - D.uses }); }
  },
  end(ctx, why) {
    const p = ctx.p, D = ctx.data, L = ctx.layer;
    D.off?.(); D.off = null;
    if (L.status.has(p, NOLOOK)) { L.status.remove(p, NOLOOK, 'zone end'); refreshMods(playOf(L), p); }
    ctx.emit('skarp:papaya', { stage: 'off', at: at(p), uses: D.uses, why: why ?? null });
  },
});

// ================================================================ the Style (restricted; no Awakening)
registerStyle({
  id: ID, name: 'SKARP', title: 'Limits Removed', rarity: 'exclusive', limited: true,
  hidden: true, restricted: true,
  desc: 'All-rounder (Basketball: Zero, Skarp: a developer / staff Style). Overwhelming force in an instant: slaps, drives, dashes and steals from across the court.',
  blurb: 'Lightning Slap, Thunder Swarm (Rumble and Flash), Dash, Thunder Clap and Flash, and PapayaVision. No Awakening.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'skarp.thunderSwarm', offBall: 'skarp.lightningSlap' }, a2: { onBall: 'skarp.dash', offBall: 'skarp.thunderClap' } },
  moves: [['C', 'LIGHTNING SLAP (without the ball)'], ['C', 'THUNDER SWARM (with the ball) -> RUMBLE AND FLASH'], ['V', 'DASH (with the ball)'],
    ['V', 'THUNDER CLAP AND FLASH (without)'], ['T', 'PAPAYAVISION']],
  zoneInfo: [{ id: 'skarp.papayaVision', name: 'PAPAYAVISION', blurb: 'No-look threes; three automatic ankle breaks.' }],
  zones: ['skarp.papayaVision'],
  awakening: null,
  access: RESTRICTED,
  // PapayaVision is hidden (staff only): it goes with Skarp, never in a menu - equip falls back to no Zone otherwise
  onEquip(p, layer) { if (!p.anime?.zoneId) layer.setZone?.(p, 'skarp.papayaVision', { allowHidden: true }); },
  ai: AI,
});

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }] = await Promise.all([import('./fx.js'), import('./sfx.js')]);
  installSfx(anime);
  return installFx(anime);
}
export { AI, angDiff };
