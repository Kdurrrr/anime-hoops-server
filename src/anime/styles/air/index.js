// AIR - the Champion of the Air (request 13 section 8; docs/anime/air.md; evidence docs/research/bbz-styles4-air.md).
// Gameplay only: registers the Style, its abilities, its Zone and its live Awakening on import, headless-safe (no DOM,
// no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js) on the page.
//
//   C  (on ball)  air.fadeaway    FADEAWAY: the fake pass (shoulders and ball to one side), the plant and a step back
//                                 (the one opponent in front stunned as Air turns), then the universal jump shot with
//                                 a BACK fade from out to half court, its miss chances forgiven - still blockable
//   V  (on ball)  air.dribble     AIR DRIBBLE: a side step, the cross back, the plant (the nearest opponent close by
//                                 ankle-broken), a fast dash left or right - dribble frames all the way
//   V  (off ball) air.freeze      AIR FREEZE: only after an opponent's shot has just left his hands: the ball and the
//                                 shooter are frozen (play.time, scoped to them), Air leaps at the REAL ball and drives
//                                 it down along his facing (a block: a loose ball), the shooter stunned. A ball out of
//                                 his reach, or protected, is not blocked and flies on
//   G             THE CHAMPION    the Awakening (needs the ball; the live cinematic air.champion)
//   C  (awakened) air.flyingDunk  FLYING DUNK (once): from the free-throw-line region a long glide to the rim; or,
//                                 without the ball, the putback of a teammate's REAL missed shot caught in the air. A
//                                 special scoring transaction: 3 points, registered once, only if the slam goes in
//   B  (awakened) air.trophy      TROPHY (once): an opposing ball handler on Air's side of the court: the trophy comes
//                                 out (a prop on Air's hand), the handler is held reaching for it, Air takes the ball
//                                 (through the reservation, never forced past a protection)
//   T             air.flight      FLIGHT: backward shots can't be blocked by ordinary jumps, ankle-break immunity, a
//                                 much longer dunk range (parity dunk.maxD)
// Every outcome is decided here in sim code (play.ball, play.reserve, play.time, play.score, the shared shot / finish);
// every one emits 'air:*' bus events with exact positions; fx / sfx / cine / live only draw them. Determinism: nothing
// in the kit is random; sim time only.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, FADE, DRIBBLE, FREEZE, AWAKEN, FLYING, TROPHY, FLIGHT, GCD } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, SURE, globalCooldown } from './play.js';
import { unit, D2, spot, rimOf, rimDist, opponentInFront } from './court.js';
import { trackReleases, freezeTarget, putbackBall, putbackPlan, trophyTarget } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const bat = (b) => ({ x: b.x, y: b.y, z: b.z });
const NEED_PLAY = 'needs the play layer';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `air.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const isHuman = (ctx) => { const pl = playOf(ctx.layer); return pl ? !!pl.input?.isHuman?.(ctx.p) : !!ctx.p.isPlayer; };
function stickOf(ctx) { const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }

// the attacks this kit makes against other athletes' protections (play.guard): a reactive ability block, a take
registerAttack('air.freeze', { family: 'block', against: [PROT.BLOCK_ABILITY, PROT.BALL, PROT.CINE, GUARD_CATS.BLOCK_ENHANCED, GUARD_CATS.TIME] });
registerAttack('air.trophy', { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });

// one 'score' event per run when its own shot / dunk scores (the shared scoring decided it; this only reports it)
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
// a body shift with the ball (the steps, the dash), clamped to the court
function shift(ctx, to, dur, face) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, DRIBBLE.margin), d = D2(c, p.pos);
  stopLeg(ctx, 'shift');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: d / dur, ball: 'carry', face, plant: true, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// the side a human means (the stick's lateral part), else the AI's intent, else where he moves, else his hand
function sideOf(ctx, R) {
  const p = ctx.p;
  const s0 = (isHuman(ctx) ? stickOf(ctx) : null) || ctx.intent?.dir;
  if (s0 && (s0.x || s0.y)) { const s = Math.sign(s0.x * R.x + s0.y * R.y); if (s) return s; }
  const v = p.vel ? p.vel.x * R.x + p.vel.y * R.y : 0;
  if (Math.abs(v) > 1) return Math.sign(v);
  return (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
}

// ================================================================ C (on ball): FADEAWAY
registerAbility({
  id: 'air.fadeaway', name: 'FADEAWAY', kind: 'base', cooldown: FADE.cooldown, icon: ICONS.fadeaway,
  ai: { cat: 'shot', risk: 0.25, dist: FADE.maxD },
  desc: 'With the ball, out to half court: sell the pass, plant, turn - the man on you freezes - and rise into a high fadeaway. It can still be blocked.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['fake', FADE.fake], ['plant', FADE.plant], ['shot', FADE.shotMax]],
  commitAt: 'fake', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a fake, a turn and the borrower\'s own fadeaway jump shot', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const s = spot(p, E);
    if (!s) return 'no hoop';
    if (!s.front || s.D > FADE.maxD) return FADE.toast;
    return slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, E = ctx.engine, h = E.attackHoop(p), c = rimOf(h);
    D.eid = eidOf(ctx, 'fadeaway'); D.hoop = h; D.from = at(p);
    D.F = unit(c.x - p.pos.x, c.y - p.pos.y);
    const R = { x: -D.F.y, y: D.F.x }, s = sideOf(ctx, R);
    // the fake pass goes to the side (and a little forward): the shoulders turn that way, the ball shown there
    D.fakeDir = unit(R.x * s + D.F.x * 0.4, R.y * s + D.F.y * 0.4);
    occupy(ctx, [['fake', FADE.fake], ['plant', FADE.plant]], { move: 'locked' });
    faceBody(p, Math.atan2(D.fakeDir.y, D.fakeDir.x));
    ctx.emit('air:fadeaway', { stage: 'fake', at: D.from, dir: D.fakeDir, len: FADE.fakeLen, eid: D.eid });
  },
  enter: {
    plant(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, rimAng = Math.atan2(D.F.y, D.F.x);
      // the leading foot plants and the torso shifts back: a short gather step away from the rim, square to it
      shift(ctx, { x: p.pos.x - D.F.x * FADE.stepBack, y: p.pos.y - D.F.y * FADE.stepBack }, FADE.plant, rimAng);
      // the turn: the one opponent in front of him (the man guarding him) freezes
      const f = opponentInFront(p, E, rimAng, { range: FADE.stunR, cone: FADE.stunCone });
      let stunned = false;
      if (f) stunned = !!E.stun(f.q, FADE.stun, { by: p, source: ctx.ab.id, name: 'FADED' });
      D.victim = f?.q || null;
      ctx.emit('air:fadeaway', { stage: 'plant', at: at(p), victim: D.victim, victimAt: D.victim ? at(D.victim) : null, stunned, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'release');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    release(ctx, 'shot');
    const back = { x: -D.F.x, y: -D.F.y };
    on(ctx, SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p || D.released) return;
      D.released = true;
      ctx.layer.status.remove(p, SURE, 'released');
      ctx.emit('air:fadeaway', { stage: 'release', at: at(p), ball: e.rec?.ball ? bat(e.rec.ball) : { ...at(p), z: (p.z || 0) + 8 }, pts: e.pts ?? null, D: e.D ?? null, fade: e.fade ?? null, eid: D.eid });
    });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit('air:fadeaway', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); } });
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: FADE.assist, dur: FADE.sureDur, dir: back });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    watchScore(ctx, 'air:fadeaway');
    ctx.emit('air:fadeaway', { stage: 'rise', at: at(p), dir: back, eid: D.eid });
    return { ok: true, result: { D: +rimDist(p, ctx.engine).toFixed(2), victim: D.victim?.name ?? null } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'shot' && D.shot && ctx.phaseT > 0.1 && !pl?.actions.is(p, ACT.SHOOT)) ctx.next();
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (on ball): AIR DRIBBLE
const DRIB_PROT = ['step1', 'step2', 'plant', 'dash'].flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
registerAbility({
  id: 'air.dribble', name: 'AIR DRIBBLE', kind: 'base', cooldown: DRIBBLE.cooldown, icon: ICONS.dribble,
  ai: { cat: 'move', risk: 0.2, dist: DRIBBLE.dashLen },
  desc: 'With the ball: a side step, the cross back, a plant that breaks the ankles of the man next to you, then a burst left or right. It can\'t be stolen on the way.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['step1', DRIBBLE.step], ['step2', DRIBBLE.step], ['plant', DRIBBLE.plant], ['dash', DRIBBLE.dash], ['recover', 0.1]],
  commitAt: 'step1', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: steps, an ankle-break and a dash on the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!ctx.engine.attackHoop(p)) return 'no hoop';
    return slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, c = rimOf(ctx.engine.attackHoop(p));
    D.eid = eidOf(ctx, 'dribble'); D.from = at(p);
    D.F = unit(c.x - p.pos.x, c.y - p.pos.y); D.R = { x: -D.F.y, y: D.F.x }; D.s = sideOf(ctx, D.R);
    D.face = Math.atan2(D.F.y, D.F.x);
    occupy(ctx, [['step1', DRIBBLE.step], ['step2', DRIBBLE.step], ['plant', DRIBBLE.plant], ['dash', DRIBBLE.dash]], { protect: DRIB_PROT, move: 'scripted' });
    // the first step goes AWAY from the final side (the setup), the cross comes back across
    const to = shift(ctx, { x: p.pos.x - D.R.x * D.s * DRIBBLE.stepLen, y: p.pos.y - D.R.y * D.s * DRIBBLE.stepLen }, DRIBBLE.step * 0.8, D.face);
    ctx.emit('air:dribble', { stage: 'step', at: D.from, to, side: -D.s, eid: D.eid });
  },
  enter: {
    step2(ctx) {
      const p = ctx.p, D = ctx.data;
      const to = shift(ctx, { x: p.pos.x + D.R.x * D.s * DRIBBLE.stepLen * 2, y: p.pos.y + D.R.y * D.s * DRIBBLE.stepLen * 2 }, DRIBBLE.step * 0.85, D.face);
      ctx.emit('air:dribble', { stage: 'cross', at: at(p), to, side: D.s, eid: D.eid });
    },
    plant(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx, 'plant'); p.vel.x = 0; p.vel.y = 0;
      // the nearest opponent close by (any side): the ankle-break, once (immunity and protection by the shared rules)
      let q = null, bd = Infinity;
      for (const o of E.opponentsOf(p)) { if (!E.inPlay(o) || o.down) continue; const d = D2(o.pos, p.pos); if (d <= DRIBBLE.stunR && d < bd) { bd = d; q = o; } }
      let ok = false;
      if (q) { const r = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: { x: -D.R.x * D.s, y: -D.R.y * D.s }, source: ctx.ab.id }); ok = !!r?.ok; }
      D.victim = q;
      ctx.emit('air:dribble', { stage: 'plant', at: at(p), victim: q, victimAt: q ? at(q) : null, ankle: ok, eid: D.eid });
    },
    recover(ctx) { stopLeg(ctx, 'recover'); release(ctx, 'recover'); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const k = DRIBBLE.dashFwd, dir = unit(D.R.x * D.s * (1 - k) + D.F.x * k, D.R.y * D.s * (1 - k) + D.F.y * k);
    const to = shift(ctx, { x: p.pos.x + dir.x * DRIBBLE.dashLen, y: p.pos.y + dir.y * DRIBBLE.dashLen }, DRIBBLE.dash, Math.atan2(dir.y, dir.x));
    ctx.emit('air:dribble', { stage: 'dash', at: at(p), to, dir, eid: D.eid });
    return { ok: true, result: { side: D.s, victim: D.victim?.name ?? null, to: { x: +to.x.toFixed(2), y: +to.y.toFixed(2) } } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (off ball): AIR FREEZE
function freezeProtected(pl, p, T) {
  const g = pl.guard?.check?.(T.by, 'air.freeze', { attacker: p });
  if (g && g.out !== 'open') return 'protected';
  if (pl.protect?.has?.(T.by, PROT.BLOCK_ABILITY) || pl.protect?.has?.(T.by, PROT.BALL)) return 'protected';
  const st = pl.ball.state?.();
  const pr = st?.ball === T.b ? st.ctx?.protect : null;
  if (pr && (pr.has?.(PROT.BLOCK_ABILITY) || pr.has?.(PROT.BALL) || pr.has?.(PROT.CINE))) return 'protected';
  return null;
}
registerAbility({
  id: 'air.freeze', name: 'AIR FREEZE', kind: 'base', cooldown: FREEZE.cooldown, icon: ICONS.freeze,
  ai: { cat: 'block', risk: 0.3, dist: FREEZE.range },
  desc: 'Off the ball, right after an opponent shoots: the moment stops - the ball hangs in the air - and you rise and drive it down. Too high or protected, and it passes you by.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['freeze', FREEZE.freeze], ['air', FREEZE.airMax], ['land', FREEZE.land]],
  commitAt: 'freeze', resolveAt: { phase: 'land', at: 0 },
  cancelOn: ['stun', 'dead'],
  window: { dur: FREEZE.openWindow, reasons: [FREEZE.toast] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  interruptible: false,
  whiff: 'full',
  acquire: { window: FREEZE.acquire, reasons: [FREEZE.toast] },
  copy: { ok: true, why: 'works alone off the ball: a scoped freeze, a leap and a block', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    if (p.grounded === false || p.jumpState) return 'in the air';
    const T = freezeTarget(p, ctx.engine, now(ctx));
    if (!T) return FREEZE.toast;
    if (freezeProtected(pl, p, T)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), T = freezeTarget(p, ctx.engine, now(ctx));
    D.eid = eidOf(ctx, 'freeze'); D.from = at(p);
    D.ball = T.b; D.shooter = T.by; D.rec = T.b.shot;
    D.dir = unit(T.b.x - p.pos.x, T.b.y - p.pos.y);
    if (!(D.dir.x || D.dir.y)) D.dir = { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
    faceBody(p, Math.atan2(D.dir.y, D.dir.x));
    occupy(ctx, [['freeze', FREEZE.freeze]], { move: 'locked' });
    // the freeze, scoped: the shot ball pinned where it is, the shooter frozen; nobody else, never the match clock
    D.pin = pl.time.pinBall(T.b, { by: p, source: ctx.ab.id, dur: FREEZE.freeze + FREEZE.airMax });
    D.frozen = pl.time.apply(T.by, { scale: 0, by: p, source: ctx.ab.id, dur: FREEZE.freeze + 0.15, attack: GUARD_CATS.TIME, name: 'FROZEN' });
    ctx.emit('air:freeze', { stage: 'freeze', at: D.from, ball: bat(T.b), shooter: T.by, shooterAt: at(T.by), dur: FREEZE.freeze, eid: D.eid });
  },
  enter: {
    air(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), b = D.ball;
      release(ctx, 'leap');
      if (!ctx.engine.gameBalls().includes(b) || b.heldBy || b.shot !== D.rec) { D.gone = true; ctx.emit('air:freeze', { stage: 'whiff', at: at(p), why: 'ball gone', eid: D.eid }); return; }
      const need = b.z - FREEZE.handReach + 0.3, h = clamp(need, FREEZE.minLeap, FREEZE.maxLeap), tUp = Math.sqrt((2 * h) / G);
      const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y), speed = Math.min(FREEZE.flySpeed, Math.max(0, d - 0.6) / tUp);
      D.rise = pl.aerial.rise(p, { height: h, toward: { x: b.x, y: b.y }, speed, source: ctx.ab.id });
      D.t0 = now(ctx); D.tUp = tUp; D.h = h;
      ctx.emit('air:freeze', { stage: 'rise', at: at(p), ball: bat(b), height: h, tUp, eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase !== 'air') return;
    if (!D.hit && !D.missed && !D.gone) {
      const b = D.ball;
      if (!ctx.engine.gameBalls().includes(b) || b.heldBy || b.shot !== D.rec || b.shot.judged) { D.gone = true; ctx.emit('air:freeze', { stage: 'whiff', at: at(p), why: 'ball gone', eid: D.eid }); }
      else {
        const hz = (p.z || 0) + FREEZE.handReach, d3 = Math.hypot(b.x - p.pos.x, b.y - p.pos.y, b.z - hz);
        if (d3 <= FREEZE.touchR) freezeHit(ctx);
        else if (now(ctx) - D.t0 > D.tUp + 0.1) {
          // past his apex and the ball still out of his hands: a miss - the ball goes on with its own flight
          D.missed = true; D.pin?.end?.('missed'); D.pin = null;
          ctx.emit('air:freeze', { stage: 'whiff', at: at(p), ball: bat(b), why: 'out of reach', eid: D.eid });
        }
      }
    }
    if (p.grounded !== false && now(ctx) - (D.t0 ?? now(ctx)) > 0.12) ctx.next();
  },
  resolve(ctx) {
    const D = ctx.data;
    ctx.emit('air:freeze', { stage: 'land', at: at(ctx.p), hit: !!D.hit, eid: D.eid });
    if (!D.hit) return { ok: false, reason: D.gone ? 'ball gone' : 'missed' };
    return { ok: true, result: { shooter: D.shooter?.name ?? null } };
  },
  end(ctx) { const D = ctx.data; D.pin?.end?.('end'); D.pin = null; D.rise?.stop?.('end'); },
});
function freezeHit(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, b = D.ball;
  D.pin?.end?.('hit'); D.pin = null;
  if (freezeProtected(pl, p, { b, by: D.shooter })) { D.missed = true; ctx.emit('air:freeze', { stage: 'whiff', at: at(p), why: 'protected', eid: D.eid }); return; }
  const where = bat(b), vel = { vx: D.dir.x * FREEZE.slam, vy: D.dir.y * FREEZE.slam, vz: FREEZE.slamDown };
  const r = pl.ball.loose(b, { by: p, why: 'block', vel });
  if (!r?.ok) { D.missed = true; ctx.emit('air:freeze', { stage: 'whiff', at: at(p), why: 'refused', eid: D.eid }); return; }
  D.hit = true;
  const q = D.shooter;
  let stunned = false;
  if (q && E.inPlay(q) && !q.down) stunned = !!E.stun(q, FREEZE.shooterStun, { by: p, source: ctx.ab.id, name: 'BLOCKED' });
  pl.emit(EV.BLOCK, { who: p, shooter: q, kind: 'shot', side: null, ability: true, outcome: 'deflect', at: where, source: ctx.ab.id, held: false });
  ctx.emit('air:freeze', { stage: 'block', at: at(p), ball: where, vel, shooter: q, shooterAt: q ? at(q) : null, stunned, eid: D.eid });
}

// ================================================================ C (awakened): FLYING DUNK
registerAbility({
  id: 'air.flyingDunk', name: 'FLYING DUNK', kind: 'awakened', cooldown: 0, uses: FLYING.uses, icon: ICONS.flyingDunk,
  ai: { cat: 'score', risk: 0.2 },
  desc: 'Once per Awakening: take off from the free-throw line and glide all the way to the rim - or fly in on a teammate\'s miss and slam the putback. Worth 3.',
  requires: { ball: 'any', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['gather', FLYING.gather], ['dunk', 2.8]],
  commitAt: 'gather', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: false, why: 'a once-per-Awakening move tied to Air\'s Awakening' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.ball) {
      if (moveBusy(p)) return 'busy';
      const s = spot(p, E);
      if (!s || !s.front || s.D < FLYING.minD || s.D > FLYING.maxD) return FLYING.toast;
      return slotBusy(ctx);
    }
    const b = putbackBall(p, E);
    if (!b || !putbackPlan(p, b)) return FLYING.toast;
    return slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'flyingDunk'); D.from = at(p); D.hoop = E.attackHoop(p);
    D.variant = p.ball ? 'glide' : 'putback';
    D.b = D.variant === 'putback' ? putbackBall(p, E) : null;
    // (q14-protect3, n29: the power step is the dunk's own gather - the shared dunk protects the ball from steals from
    // its gather on, so this one does too; the finish stays blockable: docs/anime/air.md "a real block stops it")
    occupy(ctx, [['gather', FLYING.gather]], { move: 'locked', protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'gather'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'gather']] });
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    ctx.emit('air:flyingDunk', { stage: 'gather', at: D.from, variant: D.variant, hoop: D.hoop, ball: D.b ? bat(D.b) : null, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'takeoff');
    // the special scoring transaction: 3 points, bound to the slam's own ball at the rim, registered once
    D.T = pl.score.open({ by: p, pts: FLYING.pts, source: ctx.ab.id, kind: 'air.flyingDunk', dur: 6 });
    on(ctx, FINISH_EV.RIM, (e) => {
      if (e.who !== p || D.bound || !e.ok || !e.rec || !D.T) return;
      D.bound = D.T.bindShot(e.rec, { pts: FLYING.pts, onMiss: 'none' });
      ctx.emit('air:flyingDunk', { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid });
    });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('air:flyingDunk', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    // (the transaction outlives the run: its own scoring closes it; 'score:award' reports the 3)
    const T = D.T, eid = D.eid;
    const offA = ctx.bus.on('score:award', (e) => { if (e.T === T) { offA(); ctx.layer.bus.emit('air:flyingDunk', { who: p, stage: 'score', at: at(p), points: e.pts, eid }); } });
    const offC = ctx.bus.on('score:cancel', (e) => { if (e.T === T) { offA(); offC(); } });
    ctx.onEnd(() => { if (T.state === 'open' && !D.bound) { T.cancel('no slam'); } if (T.state !== 'open') { offA(); offC(); } });
    if (D.variant === 'glide') {
      if (!p.ball) return { ok: false, reason: 'ball lost' };
      const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: FLYING.rise, hang: FLYING.hang, args: { pose: 'dunkOneHigh' } });
      if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
      D.started = true; D.t1 = now(ctx);
      ctx.emit('air:flyingDunk', { stage: 'takeoff', at: at(p), hoop: D.hoop, variant: 'glide', rise: FLYING.rise, eid: D.eid });
      return { ok: true, result: { variant: 'glide', d: +rimDist(p, ctx.engine).toFixed(2) } };
    }
    // the putback: the leap at the REAL ball, the hands' catch volume, then the slam
    const b = D.b && ctx.engine.gameBalls().includes(D.b) && !D.b.heldBy ? D.b : null, plan = b ? putbackPlan(p, b) : null;
    if (!plan) return { ok: false, reason: 'ball gone' };
    D.rise = pl.aerial.rise(p, { height: plan.h, toward: plan.to, speed: Math.min(FLYING.airMax, plan.d / Math.max(0.2, plan.t)), source: ctx.ab.id });
    D.V = pl.aerial.catchVolume(p, { zMin: FLYING.catchZMin, zMax: FLYING.catchZMax, r: FLYING.catchR, until: now(ctx) + 1.6, allowFlight: false, source: ctx.ab.id,
      onCatch: (e) => putbackCatch(ctx, e) });
    D.t0 = now(ctx);
    ctx.emit('air:flyingDunk', { stage: 'leap', at: at(p), toward: plan.to, height: plan.h, ball: bat(b), variant: 'putback', eid: D.eid });
    return { ok: true, result: { variant: 'putback' } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    // (the putback has no gather: the rebound is falling - he goes at once)
    if (ctx.phase === 'gather' && D.variant === 'putback') { ctx.next(); return; }
    if (ctx.phase !== 'dunk') return;
    if (D.started) { dunkDone(ctx); return; }
    if (D.variant !== 'putback' || D.caught || D.over) return;
    if (D.rise?.state && D.b && !D.b.heldBy) D.rise.state.toward = { x: D.b.x, y: D.b.y };
    if (now(ctx) - (D.t0 ?? 0) > 0.15 && p.grounded !== false) {
      D.V?.off?.(); D.V = null; D.over = true;
      ctx.emit('air:flyingDunk', { stage: 'miss', at: at(p), eid: D.eid });
      ctx.next();
    }
  },
  end(ctx) { const D = ctx.data; D.V?.off?.(); D.V = null; D.rise?.stop?.('end'); },
});
function putbackCatch(ctx, e) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (ctx.run?.done || D.caught) return;
  D.caught = true; D.V = null; D.rise?.stop?.('caught');
  ctx.emit('air:flyingDunk', { stage: 'catch', at: e.at ? { x: e.at.x, y: e.at.y, z: e.at.z } : at(p), z: p.z || 0, eid: D.eid });
  const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: 0.3, hang: FLYING.hang, args: { force: true, pose: 'dunkOneHigh' } });
  if (r?.ok || r?.buffered) { D.started = true; D.t1 = now(ctx); ctx.emit('air:flyingDunk', { stage: 'takeoff', at: at(p), hoop: D.hoop, variant: 'putback', eid: D.eid }); }
  else { D.over = true; ctx.emit('air:flyingDunk', { stage: 'kept', at: at(p), why: r?.reason || 'no dunk', eid: D.eid }); }
}

// ================================================================ B (awakened): TROPHY
registerAbility({
  id: 'air.trophy', name: 'TROPHY', kind: 'awakened', cooldown: 0, uses: TROPHY.uses, icon: ICONS.trophy,
  ai: { cat: 'steal', risk: 0.15, dist: TROPHY.range },
  desc: 'Once per Awakening, on your side of the court: hold up the trophy - the ball handler can\'t help reaching for it - and take the ball.',
  requires: { ball: 'none', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['show', TROPHY.show], ['reach', TROPHY.reach], ['take', TROPHY.take]],
  commitAt: 'show', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening cinematic take tied to Air\'s Awakening' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = trophyTarget(ctx.p, ctx.engine);
    if (T.why) return T.why;
    const g = pl.guard?.check?.(T.q, 'air.trophy', { attacker: ctx.p });
    if (g && g.out !== 'open') return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = trophyTarget(p, ctx.engine).q;
    D.eid = eidOf(ctx, 'trophy'); D.q = q; D.from = at(p);
    const total = TROPHY.show + TROPHY.reach + TROPHY.take;
    occupy(ctx, [['show', TROPHY.show], ['reach', TROPHY.reach]], { move: 'locked' });
    const r = q ? pl.reserve.take({ by: p, who: [p, q], ball: true, kind: 'air.trophy', prio: 3, allow: [], cancelOn: ['leave', 'dead', 'score'], stunOk: [p, q], dur: total + 0.4 }) : { ok: false, reason: 'no target' };
    if (!r.ok) { D.fail = r.reason || 'reserved'; ctx.emit('air:trophy', { stage: 'refused', at: D.from, why: D.fail, eid: D.eid }); return; }
    D.R = r.R;
    ctx.onEnd(() => { if (D.R?.state === 'live') D.R.cancel('ended'); });
    // the handler stops in front of him (his input held neutral by the reservation; his controller is untouched)
    D.R.steer?.(q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    D.prop = pl.forms.prop(p, { id: 'air.trophyProp', kind: 'air.trophy', at: 'handL', dz: 0.4, w: 0.8, h: 1.3, col: PALETTE.gold, col2: PALETTE.white }, { id: 'air.trophyProp', source: ctx.ab.id, dur: total + 0.25 });
    ctx.onEnd(() => { try { pl.forms.end(p, 'air.trophyProp', 'ended'); } catch { /* (gone) */ } });
    ctx.emit('air:trophy', { stage: 'show', at: D.from, victim: q, victimAt: at(q), eid: D.eid });
  },
  enter: {
    reach(ctx) { const D = ctx.data; if (!D.fail) ctx.emit('air:trophy', { stage: 'reach', at: at(ctx.p), victim: D.q, victimAt: at(D.q), eid: D.eid }); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q;
    release(ctx, 'take');
    if (D.fail) return { ok: false, reason: D.fail };
    if (!D.R || D.R.state !== 'live' || !q?.ball) return { ok: false, reason: 'ball gone' };
    const r = D.R.transfer(q, p, 'steal');
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    D.R.end?.('taken');
    ctx.emit('air:trophy', { stage: 'take', at: at(p), from: q, fromAt: at(q), eid: D.eid });
    return { ok: true, result: { from: q.name } };
  },
});

// ================================================================ T: Zone FLIGHT
export const FLIGHT_STATUS = 'air.flight.body';
registerZone({
  id: 'air.flight', name: 'FLIGHT', style: ID, dur: FLIGHT.dur,
  blurb: 'Shots while moving backward can\'t be blocked by ordinary jumps, no ankle breaks, and dunks from much further out.',
  components: [
    { id: 'fade', kind: 'general', tag: 'shooting', text: 'Backward shots: ordinary blocks can\'t reach them' },
    { id: 'ankle', kind: 'general', tag: 'defense', text: 'Immune to ankle breaks' },
    { id: 'dunk', kind: 'general', tag: 'finishing', text: 'Much longer dunk range' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.apply(p, { id: FLIGHT_STATUS, name: 'FLIGHT', cat: 'buff', family: 'air.flight', source: 'air.flight', by: p, dur: ctx.left,
      caps: { 'pp.dunk.maxD': { mul: FLIGHT.dunkRange } }, immune: { abilityAnkle: true, failedStealAnkle: true } });
    refreshMods(pl, p);
    ctx.data.seen = new WeakSet();
    ctx.emit('air:flight', { stage: 'on', at: at(p) });
  },
  // a shot that moves backward (the shoot module's BACK fade, or the body running away from the rim at the press):
  // ordinary jump blocks are refused for that shot (ability blocks still count)
  step(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl || !p.play?.runs?.length) return;
    const run = p.play.runs.find((r) => r.id === ACT.SHOOT && !r.done);
    if (!run || ctx.data.seen?.has(run)) return;
    let back = run.data?.fade === 'back';
    const h = ctx.engine.attackHoop(p), v0 = run.data?.v0;
    if (!back && h && v0) { const u = unit(h.x - p.pos.x, h.y - p.pos.y); back = v0.x * u.x + v0.y * u.y < -FLIGHT.backSpeed; }
    ctx.data.seen?.add(run);
    if (!back) return;
    pl.block.unblockable(p, { by: 'ordinary', dur: FLIGHT.fadeProt, source: 'air.flight', untilAct: ACT.SHOOT });
    ctx.emit('air:flight', { stage: 'fade', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.layer.status.remove(p, FLIGHT_STATUS, 'zone end');
    refreshMods(pl, p);
    ctx.emit('air:flight', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'AIR', title: 'The Champion', rarity: 'limited', limited: true,
  desc: 'Shooting guard (Basketball: Zero, Air). Grace in the air: fadeaways from half court, footwork that freezes defenders, and blocks that stop time.',
  blurb: 'Sell the pass and fade from half court, break ankles without moving forward, freeze a shot in the air and drive it down.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'air.fadeaway', a2: { onBall: 'air.dribble', offBall: 'air.freeze' } },
  moves: [['C', 'FADEAWAY (with the ball)'], ['V', 'AIR DRIBBLE (with the ball)'], ['V', 'AIR FREEZE (without)'], ['G', AWAKEN.name],
    ['C', 'FLYING DUNK (awakened)'], ['B', 'TROPHY (awakened)'], ['T', 'FLIGHT']],
  zoneInfo: [{ id: 'air.flight', name: 'FLIGHT', blurb: 'Backward shots beat ordinary blocks, no ankle breaks, longer dunks.' }],
  zones: ['air.flight'],
  awakening: {
    id: 'air.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'air.flyingDunk', a2: { onBall: 'air.dribble', offBall: 'air.freeze' }, a3: 'air.trophy' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('air:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('air:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  onEquip(p, layer) { trackReleases(layer); },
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
export { freezeTarget, putbackBall, putbackPlan, trophyTarget };
