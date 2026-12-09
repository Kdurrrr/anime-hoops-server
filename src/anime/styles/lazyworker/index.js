// LAZY WORKER - minimum effort, maximum timing (request 13 section 16; docs/anime/lazyworker.md; evidence
// docs/research/bbz-styles4-lazyworker.md). Gameplay only: registers the Style, its abilities and its live Awakening on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx, cine). NO Zone: none is
// documented and none is invented.
//
//   C  (off ball) lazyworker.trap       TRAP: a free ball in the air close by (a loose ball near the rim he attacks,
//                                       or their pass round the arc on their side): the lunge, both hands close on
//                                       it (an ability interception: a protected pass refuses it), the quick shot
//   V  (on ball)  lazyworker.catchMe    CATCH ME: at the arc - the lazy dribble back, the side dribble (the stick
//                                       picks the side), the 360 jump shot (blockable; worth what the spot is: 3)
//   G             EMPLOYEE OF THE MONTH the Awakening (needs the ball; live lazyworker.employeeOfTheMonth)
//   C  (awakened) lazyworker.cook       COOK (once, off ball): a seeded even coin - BURGER (his next ordinary jump
//                                       shot goes in: blockable, one time only) or FRIES (a run-speed boost)
//   V  (awakened) lazyworker.catchMe    (as above)
//   B  (awakened) lazyworker.nextGame   I'LL BE IN THE NEXT GAME (twice per Awakening, off ball, at the arc): a free
//                                       ball in the air comes to his hand and he tosses it in - 2 points through one
//                                       scoring transaction
// Every outcome is decided here in sim code; every one emits 'lazyworker:*' bus events with exact positions; fx / sfx
// / cine / live only draw them. Determinism: the Cook coin is the layer's seeded stream ('lazyworker.cook'); sim time.
import { registerStyle } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { faceBody, launch, SHOOT_EV } from '../../play/shoot.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, TRAP, CATCH, AWAKEN, COOK, NEXT } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot } from './play.js';
import { unit, D2, rimOf } from './court.js';
import { trapSpot, catchSpot, nextSpot, ballAfter } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const bat = (b) => (b ? { x: b.x, y: b.y, z: b.z ?? 0 } : null);
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `lazyworker.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// one scripted leg (the real body moves there; the rig steps it), the ball carried if he has it
function leg(ctx, to, dur, face, { plant = true, cap = Infinity } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, 1), d = D2(c, p.pos);
  stopLeg(ctx, 'leg');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: Math.min(cap, d / Math.max(0.04, dur)), ball: p.ball ? 'carry' : undefined, face, plant, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
const DRIB = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
function frame(p, E) {
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  const F = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
  return { F, R: { x: -F.y, y: F.x }, hoop: h, c };
}
// one 'score' event of `type` when p's next made shot is scored (the ordinary points)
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
// a special scoring transaction of pts bound to the shot record `rec` (the ball's own flight decides). Listeners outlive
// the run (the ball is still flying when it ends): they close themselves.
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
// the shot phase ends when his jump shot is over
function shotDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (ctx.phase === 'shot' && D.shot && ctx.phaseT > 0.1 && !pl?.actions.is(ctx.p, ACT.SHOOT)) ctx.next();
}

// TRAP's catch: the flying ball within his hands' reach - the pass it was on (an ability interception) or the loose ball
function trapTry(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
  if (D.caught || p.ball || !pl) return false;
  const near = (b) => b && !b.heldBy && Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= TRAP.grabR && (b.z ?? 0) <= TRAP.maxZ + 1;
  let r = null;
  const F = pl.ball.flight();
  if (D.kind === 'pass' && F && F === D.F && !F.done && near(F.ball)) {
    r = pl.ball.transfer(F.ball, p, 'intercept', { flight: F });
    if (r?.ok) pl.emit?.(EV.PASS_INTERCEPT, { who: p, from: F.by, to: F.to || null, ability: true, outcome: 'catch', source: 'lazyworker.trap' });
  } else if (D.kind === 'loose') {
    const b = E.looseBalls().find(near);
    if (b) r = pl.ball.transfer(b, p, 'recover');
  }
  D.caught = !!r?.ok && !!p.ball;
  if (D.caught) ctx.emit('lazyworker:trap', { stage: 'trap', at: at(p), ball: bat(p.ball), eid: D.eid });
  return D.caught;
}

// ================================================================ C (off ball): TRAP
registerAbility({
  id: 'lazyworker.trap', name: 'TRAP', kind: 'base', cooldown: TRAP.cooldown, icon: ICONS.trap,
  ai: { cat: 'intercept', risk: 0.2, dist: TRAP.reach },
  intercept: true,
  desc: 'Without the ball: a ball flying close by (loose near their rim, or their pass round the arc) - the lunge, the trap, the quick shot.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['pounce', TRAP.pounce], ['grab', TRAP.grab], ['shot', 2.4]],
  commitAt: 'pounce', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'dead'],
  window: { dur: TRAP.openWindow, reasons: [TRAP.toastAir] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  whiff: { cooldown: TRAP.whiffCd },
  interruptible: true,
  copy: { ok: true, why: 'works alone: a lunge at a flying ball and a quick shot' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const S = trapSpot(p, ctx.engine, pl);
    if (S.why) return S.why;
    if (S.kind === 'pass' && pl.pass.counterAllowed && !pl.pass.counterAllowed('lazyworker.trap', S.F)) return TRAP.toastAir;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const S = trapSpot(p, E, pl);
    D.eid = eidOf(ctx, 'trap'); D.from = at(p); D.kind = S.kind; D.F = S.F; D.ball = S.ball; D.hoop = E.attackHoop(p);
    const aim = ballAfter(S.ball, TRAP.pounce + TRAP.grab * 0.5);
    D.face = Math.atan2(aim.y - p.pos.y, aim.x - p.pos.x);
    occupy(ctx, [['pounce', TRAP.pounce], ['grab', TRAP.grab]], { move: 'scripted' });
    faceBody(p, D.face);
    D.to = leg(ctx, aim, TRAP.pounce, D.face, { plant: true, cap: TRAP.pounceSpeed });
    ctx.emit('lazyworker:trap', { stage: 'pounce', at: D.from, to: D.to, ball: bat(S.ball), kind: S.kind, eid: D.eid });
  },
  enter: {
    grab(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx, 'grab'); p.vel.x = 0; p.vel.y = 0;
      trapTry(ctx);
      if (!D.caught) ctx.emit('lazyworker:trap', { stage: 'reach', at: at(p), eid: D.eid });
    },
  },
  // the trap closes the moment the ball is in reach: through the end of the lunge and the grab
  step(ctx) {
    const D = ctx.data;
    if ((ctx.phase === 'pounce' && ctx.phaseT > TRAP.pounce * 0.5) || ctx.phase === 'grab') { if (!D.caught) trapTry(ctx); return; }
    shotDone(ctx);
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    release(ctx, 'shot');
    if (!p.ball) { ctx.emit('lazyworker:trap', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'missed' }; }
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: TRAP.assist, dur: 2.2, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: true, result: { shot: false, why: r?.reason ?? null } };
    D.shot = true;
    scoreLater(ctx, 'lazyworker:trap');
    ctx.emit('lazyworker:trap', { stage: 'shot', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { shot: true, kind: D.kind } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (on ball): CATCH ME
registerAbility({
  id: 'lazyworker.catchMe', name: 'CATCH ME', kind: 'base', cooldown: CATCH.cooldown, icon: ICONS.catchMe,
  ai: { cat: 'shot', risk: 0.2, dist: CATCH.maxD },
  desc: 'At the arc: a lazy dribble back, a dribble to the side (the stick picks it), and the 360 jump shot. Blockable.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['antic', CATCH.antic], ['back', CATCH.back], ['side', CATCH.side], ['shot', 2.4]],
  commitAt: 'antic', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: two dribbles and a jump shot' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const S = catchSpot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'catchMe'); D.from = at(p); D.hoop = f.hoop; D.F = f.F;
    // the side: the stick at the press (its component across the rim line), else his strong hand's side
    const st = ctx.args?.dir || ctx.layer.gate?.rawInput?.(p)?.dir || null;
    const across = st ? st.x * f.R.x + st.y * f.R.y : 0;
    D.side = Math.abs(across) > 0.2 ? Math.sign(across) : (p.d?.hand === 'left' ? 1 : -1);
    D.face = Math.atan2(f.F.y, f.F.x);
    occupy(ctx, [['antic', CATCH.antic], ['back', CATCH.back], ['side', CATCH.side]], { protect: DRIB(['antic', 'back', 'side']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    ctx.emit('lazyworker:catchMe', { stage: 'antic', at: D.from, dir: f.F, side: D.side, eid: D.eid });
  },
  enter: {
    back(ctx) {
      const p = ctx.p, D = ctx.data;
      D.to = leg(ctx, { x: p.pos.x - D.F.x * CATCH.backDist, y: p.pos.y - D.F.y * CATCH.backDist }, CATCH.back * 0.95, D.face);
      ctx.emit('lazyworker:catchMe', { stage: 'back', at: at(p), to: D.to, dir: { x: -D.F.x, y: -D.F.y }, eid: D.eid });
    },
    side(ctx) {
      const p = ctx.p, D = ctx.data, R = { x: -D.F.y * D.side, y: D.F.x * D.side };
      D.to = leg(ctx, { x: p.pos.x + R.x * CATCH.sideDist, y: p.pos.y + R.y * CATCH.sideDist }, CATCH.side * 0.95, D.face);
      ctx.emit('lazyworker:catchMe', { stage: 'side', at: at(p), to: D.to, dir: R, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'shot'); release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(D.hoop);
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: CATCH.assist, dur: 2.2, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    scoreLater(ctx, 'lazyworker:catchMe');
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('lazyworker:catchMe', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    ctx.emit('lazyworker:catchMe', { stage: 'spin', at: at(p), hoop: D.hoop, dur: CATCH.spin, side: D.side, eid: D.eid });
    return { ok: true, result: { D: +D2(c, p.pos).toFixed(2) } };
  },
  step: shotDone,
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened C: COOK (once)
export const BURGER = 'lazyworker.burger', FRIES = 'lazyworker.fries';
// the burger's one shot: his next ordinary jump shot's miss chance all forgiven and his range stretched, read at that
// release; it is used up by that release (made or not, blocked or not)
const burgerCaps = () => ({ 'pp.shoot.aimAssist': { add: 1 }, 'pp.shoot.range.three': { mul: COOK.burgerRange }, 'pp.shoot.range.max': { mul: COOK.burgerRange } });
const friesCaps = () => ({ 'pp.move.run': { mul: COOK.friesRun }, 'pp.move.ballRun': { mul: COOK.friesBall } });
registerAbility({
  id: 'lazyworker.cook', name: 'COOK', kind: 'awakened', cooldown: 0, uses: COOK.uses, icon: ICONS.cook,
  ai: { cat: 'buff', risk: 0.05 },
  desc: 'Once per Awakening, without the ball: cook. A burger (your next normal shot goes in - blockable, one time only) or fries (a speed boost).',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['cook', COOK.cook]],
  commitAt: 'cook', resolveAt: { phase: 'cook', at: 1 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening move tied to Lazy Worker\'s Awakening' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (ctx.p.ball) return COOK.toastBall;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'cook');
    occupy(ctx, [['cook', COOK.cook]], { move: 'free' });
    ctx.emit('lazyworker:cook', { stage: 'cook', at: at(p), dur: COOK.cook, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), L = ctx.layer;
    release(ctx, 'done');
    const roll = L.rng.for(p, 'lazyworker.cook').next();
    const burger = roll < COOK.burger;
    if (burger) {
      L.status.apply(p, { id: BURGER, name: 'BURGER', cat: 'buff', family: BURGER, source: 'lazyworker.cook', by: p, dur: COOK.burgerDur, caps: burgerCaps() });
      refreshMods(pl, p);
      // used up by his next jump shot's release (the caps are read at that release); the listener closes itself
      let off = null;
      const done = () => { off?.(); off = null; };
      off = L.bus.on(SHOOT_EV.RELEASE, (e) => {
        if (e.who !== p) return;
        done();
        L.bus.emit('lazyworker:cook', { who: p, stage: 'eat', at: at(p), why: e.why ?? null, eid: D.eid });
        ctx.engine.after(0, () => { L.status.remove(p, BURGER, 'used'); refreshMods(playOf(L), p); });
      });
      ctx.engine.after(COOK.burgerDur + 0.1, done);
    } else {
      L.status.apply(p, { id: FRIES, name: 'FRIES', cat: 'buff', family: FRIES, source: 'lazyworker.cook', by: p, dur: COOK.friesDur, caps: friesCaps() });
      refreshMods(pl, p);
      ctx.engine.after(COOK.friesDur + 0.05, () => refreshMods(playOf(L), p));
    }
    ctx.emit('lazyworker:cook', { stage: burger ? 'burger' : 'fries', at: at(p), roll: +roll.toFixed(4), toast: burger ? COOK.burgerToast : COOK.friesToast, dur: burger ? COOK.burgerDur : COOK.friesDur, eid: D.eid });
    return { ok: true, result: { food: burger ? 'burger' : 'fries' } };
  },
});

// ================================================================ awakened B: I'LL BE IN THE NEXT GAME (twice)
// A free ball in the air (a loose ball off the floor or a pass in flight; he may throw his own away first) comes to his
// hand - one reservation with the ball while it does, so nobody else touches it - and he tosses it in: 2 points
// through one scoring transaction (made by the ball's own flight; a block or a miss scores nothing).
registerAbility({
  id: 'lazyworker.nextGame', name: 'I\'LL BE IN THE NEXT GAME', kind: 'awakened', cooldown: NEXT.cooldown, uses: NEXT.uses, icon: ICONS.nextGame,
  ai: { cat: 'score', risk: 0.1, dist: NEXT.maxD },
  desc: 'Twice per Awakening, without the ball, at the arc: a ball in the air comes to your hand and you toss it in. Worth 2.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['pull', NEXT.pull], ['toss', NEXT.toss], ['after', 0.3]],
  commitAt: 'pull', resolveAt: { phase: 'toss', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'tied to Lazy Worker\'s Awakening' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const S = nextSpot(p, ctx.engine, pl);
    if (S.why) return S.why;
    if (pl.reserve.ballR?.()) return 'ball reserved';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), f = frame(p, E);
    const S = nextSpot(p, E, pl);
    D.eid = eidOf(ctx, 'nextGame'); D.from = at(p); D.hoop = f.hoop; D.kind = S.kind; D.F = S.F; D.ball = S.ball;
    const r = pl.reserve.take({ by: p, who: [p], ball: true, kind: 'lazyworker.nextGame', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [p], dur: NEXT.pull + NEXT.toss + 0.4 });
    if (r?.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('ended'); }); }
    occupy(ctx, [['pull', NEXT.pull], ['toss', NEXT.toss]], { move: 'locked' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, Math.atan2(f.c.y - p.pos.y, f.c.x - p.pos.x));
    ctx.emit('lazyworker:nextGame', { stage: 'call', at: D.from, ball: bat(S.ball), kind: S.kind, dur: NEXT.pull, eid: D.eid });
  },
  enter: {
    toss(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      // the ball arrives in his hand (from the flight it was on, or off the free ball)
      const F = pl.ball.flight();
      const b = F && !F.done && F.ball && !F.ball.heldBy ? F.ball : null;
      const opts = { force: true, anyPhase: true, ...(b ? { flight: F } : {}) };
      const r = D.R ? D.R.transfer(b, p, b ? 'intercept' : 'recover', opts) : pl.ball.transfer(b, p, b ? 'intercept' : 'recover', opts);
      D.has = !!r?.ok && !!p.ball;
      ctx.emit('lazyworker:nextGame', { stage: D.has ? 'catch' : 'lost', at: at(p), from: bat(D.ball), eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'toss');
    if (!p.ball) return { ok: false, reason: 'no ball' };
    const c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y);
    D.R?.releaseBall?.();
    const Rp = { x: p.pos.x + F.x * 0.6, y: p.pos.y + F.y * 0.6, z: (p.z || 0) + 7 };
    const r = launch(pl, p, { R: Rp, T: { x: c.x, y: c.y, z: c.z }, tau: NEXT.tau, hoop: D.hoop, kind: 'lazyworker.nextGame', info: { source: ctx.ab.id } });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    pl.shoot.track?.(r.rec);
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('lazyworker:nextGame', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    scoreBound(ctx, 'lazyworker:nextGame', r.rec, NEXT.pts, 'none');
    ctx.emit('lazyworker:nextGame', { stage: 'toss', at: at(p), R: Rp, hoop: D.hoop, tau: NEXT.tau, eid: D.eid });
    return { ok: true, result: { kind: D.kind } };
  },
  end(ctx) { const D = ctx.data; if (D.R?.state === 'live') D.R.end('ended'); },
});

// ================================================================ the Style (no Zone)
registerStyle({
  id: ID, name: 'LAZY WORKER', title: 'On The Clock', rarity: 'limited', limited: true,
  desc: 'Shooting guard (Basketball: Zero, Lazy Worker). Minimum effort, perfect timing: traps a flying ball, steps back lazily, cooks on the job.',
  blurb: 'Trap, Catch Me, Cook (burger or fries) and I\'ll Be In The Next Game. No Zone.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'lazyworker.trap', a2: 'lazyworker.catchMe' },
  moves: [['C', 'TRAP (without the ball)'], ['V', 'CATCH ME (with the ball, at the arc)'], ['G', AWAKEN.name],
    ['C', 'COOK (awakened, once, without the ball)'], ['V', 'CATCH ME (awakened)'], ['B', 'I\'LL BE IN THE NEXT GAME (awakened, twice)']],
  zoneInfo: [],
  zones: [],
  awakening: {
    id: 'lazyworker.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'lazyworker.cook', a2: 'lazyworker.catchMe', a3: 'lazyworker.nextGame' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('lazyworker:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) {
      // the burger and the fries end with the Awakening
      const p = ctx.p;
      for (const id of [BURGER, FRIES]) ctx.layer.status.remove(p, id, 'awaken end');
      refreshMods(playOf(ctx.layer), p);
      ctx.emit('lazyworker:awaken', { stage: 'end', at: at(p), why });
    },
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
