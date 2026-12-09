// SYMBIOTE (request 12 §12; docs/anime/symbiote.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load.
//
//   C (on ball)   symbiote.tendrilDribble  TENDRIL DRIBBLE: a tendril latches the opponent in front (he goes down, unless
//                                          i-frames refuse it) and Symbiote dribbles past where he aims (dribble frames)
//   C (off ball)  symbiote.tendrilSnatch   TENDRIL SNATCH: the ball within his reach - in an opponent's hands (an ability
//                                          steal that cuts i-frames; a dribble still ankles him) or a shot in the air - is
//                                          pulled back to him. Too far: refused with the official toast
//   V (on ball)   symbiote.tendrilEvade    TENDRIL EVADE: 4 s; the FIRST steal at him fails and he swings forward; then
//                                          the protection is spent
//   V (off ball)  symbiote.tendrilPull     TENDRIL PULL: Symbiote is pulled to the ball (loose: he takes it; held by an
//                                          opponent: an ability steal on arrival - a dribble ankles him, i-frames refuse)
//   G             WE ARE VENOM             the Awakening (needs EMPTY hands; ~60 s; the suit is a play.forms look on his
//                                          own body; live cinematic 'symbiote.weAreVenom')
//   C (awakened)  on ball symbiote.parasite (stuns the opponent he faces), off ball symbiote.tendrilSwing (swings to
//                                          the enemy holder; the steal is still his own press)
//   B (awakened)  symbiote.rahhh           RAHHHHH (once): from the enemy half, three dribble cuts through everyone and a
//                                          dunk worth 3
//   T             symbiote.darkness        DARKNESS (the Zone): faster with the ball, a longer dunk reach, one more dribble
// Every outcome emits 'symbiote:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, STEAL_OUT } from '../../play/contracts.js';
import { rimOf, faceBody } from '../../play/shoot.js';
import { FINISH_EV, ORDINARY_FINISH, protectFinish } from '../../play/finish.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, DRIB, SNATCH, EVADE, PULL, AWAKEN, PARASITE, SWING, RAHHH, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, seen, frontOpp } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const LOOK = { col: PALETTE.black, col2: PALETTE.violet, w: 0.22 };

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// the ball Symbiote can reach: { ball, holder, kind: 'held' | 'shot' | 'loose' | 'mate', d }
export function ballTarget(L, p, range = Infinity) {
  const E = L.engine, pl = playOf(L);
  const H = E.holderOf(p);
  if (H && H !== p) {
    if (!seen(L, p, H)) return null;
    const d = D2(p.pos, H.pos);
    if (d > range) return null;
    return { ball: H.ball || null, holder: H, kind: E.sameTeam(p, H) ? 'mate' : validOpp(L, p, H) ? 'held' : null, d };
  }
  if (H === p) return null;
  for (const b of E.gameBalls()) {
    if (b.heldBy) continue;
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d > range) continue;
    if (b.shot && !b.shot.judged) { const by = b.shot.by || b.by; return by && validOpp(L, p, by) ? { ball: b, holder: null, kind: 'shot', d } : null; }
    const F = pl?.ball?.flight?.();
    if (F && !F.done && F.ball === b) return F.by && validOpp(L, p, F.by) ? { ball: b, holder: null, kind: 'pass', d } : null;
    return { ball: b, holder: null, kind: 'loose', d };
  }
  return null;
}
export function enemyHolder(L, p, range = Infinity) {
  const q = L.engine.holderOf(p);
  if (!validOpp(L, p, q) || !seen(L, p, q)) return null;
  return D2(p.pos, q.pos) <= range ? q : null;
}
// the opponent he faces (Parasite, Tendril Dribble): nearest in the cone, standing
export function facedOpp(L, p, range, cone, intent) {
  const f = frontOpp(L, p, aimOf(L, p, intent), range, cone);
  return f && validOpp(L, p, f.q) && !f.q.down ? f.q : null;
}
// i-frames on q refuse a tendril's touch (the hit and the stun moves; the steals go through the steal rules)
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
function dashLeg(ctx, key, who, { dir = null, to = null, dist, dur, ball = 'carry', face = null }) {
  const pl = playOf(ctx.layer), D = ctx.data;
  stopDash(D, key, 'next');
  let r;
  if (pl) r = pl.move.dash(who, { dir, to, dist, dur, speed: dist / Math.max(0.05, dur), ball, act: who === ctx.p ? slotId(ctx.ab.id) : undefined, face: face ?? undefined });
  else r = ctx.engine.drive(who, { dir: dir || unit(to.x - who.pos.x, to.y - who.pos.y), dist, speed: dist / Math.max(0.05, dur), dur, ball });
  D[key] = r?.ok ? r.handle : null;
  return r;
}
// a tendril (play.tether, kind 'tendril') from his hand to a body or a ball; visual + its own cleanup
function tendril(ctx, to, { dur, toAt = 'body', maxLen = 60, retract = 120 } = {}) {
  const pl = playOf(ctx.layer);
  if (!pl?.tether?.open || !to) return null;
  return pl.tether.open({ from: ctx.p, fromAt: 'hand', to, toAt, kind: 'tendril', maxLen, extend: 140, retract, dur, by: ctx.p, source: ctx.ab.id, look: LOOK }) || null;
}

// ================================================================ C (on ball): TENDRIL DRIBBLE
registerAbility({
  id: IDS.tendrilDribble, name: 'TENDRIL DRIBBLE', kind: 'base', cooldown: DRIB.cooldown, icon: ICONS.tendrilDribble,
  ai: { cat: 'move', risk: 0.25, dist: DRIB.range },
  desc: 'With the ball: a tendril latches the defender in front of you - he goes down - and you dribble past where you aim. Works without a defender too.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['reach', DRIB.reach], ['latch', DRIB.latch], ['dash', DRIB.dash], ['settle', DRIB.settle]],
  commitAt: 'reach', resolveAt: { phase: 'latch', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a tendril, a ragdoll and a dash through the play layer', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = facedOpp(L, p, DRIB.range, DRIB.cone, ctx.intent);
    D.aim = aimOf(L, p, ctx.intent);
    occupy(ctx, [['reach', DRIB.reach], ['latch', DRIB.latch], ['dash', DRIB.dash]], { protect: DRIB.protect, move: 'locked' });
    if (D.q) { faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x)); D.T = tendril(ctx, D.q, { dur: DRIB.reach + DRIB.latch + 0.05, maxLen: DRIB.range + 4 }); }
    ctx.emit('symbiote:dribble', { stage: 'reach', at: at(p), victim: D.q || null, to: D.q ? at(D.q) : null });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (!q) { ctx.emit('symbiote:dribble', { stage: 'free', at: at(p) }); return { ok: true, result: { latched: null } }; }
    if (!validOpp(L, p, q) || D2(p.pos, q.pos) > DRIB.range + 3) { ctx.emit('symbiote:dribble', { stage: 'slip', at: at(p), victim: q }); D.q = null; return { ok: true, result: { latched: null } }; }
    if (refusedBy(pl, q)) { ctx.emit('symbiote:dribble', { stage: 'refused', at: at(p), victim: q }); D.q = null; return { ok: true, result: { latched: null, refused: true } }; }
    const away = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    let r;
    if (pl?.ragdoll?.hit) r = pl.ragdoll.hit(q, { by: p, tier: 'light', dir: away, dur: DRIB.down, seed: tick(L) });
    else r = ctx.engine.knockdown(q, DRIB.down, away, { by: p, source: IDS.tendrilDribble, name: 'TENDRIL DRIBBLE', ankle: false });
    ctx.emit('symbiote:dribble', { stage: 'latch', at: at(p), victim: q, to: at(q), ok: !!(r?.ok ?? r) });
    return { ok: true, result: { latched: q.name } };
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, L = ctx.layer;
      D.T?.retract?.('dribble');
      // past him on the aimed side: the aim, bent away from a latched defender so the path goes round him
      let u = D.aim;
      if (D.q) { const R = { x: -u.y, y: u.x }, s = (D.q.pos.x - p.pos.x) * R.x + (D.q.pos.y - p.pos.y) * R.y >= 0 ? -1 : 1; u = unit(u.x + R.x * s * 0.45, u.y + R.y * s * 0.45); }
      const to = L.engine.clampToBounds(p.pos.x + u.x * DRIB.dist, p.pos.y + u.y * DRIB.dist, 1);
      const dist = D2(p.pos, to);
      if (dist > 0.3) dashLeg(ctx, 'dash', p, { to, dist, dur: DRIB.dash, face: Math.atan2(u.y, u.x) });
      ctx.emit('symbiote:dribble', { stage: 'dash', at: at(p), dir: u, to, dur: DRIB.dash });
    },
    settle(ctx) { stopDash(ctx.data, 'dash', 'settle'); release(ctx, 'settle'); ctx.emit('symbiote:dribble', { stage: 'end', at: at(ctx.p) }); },
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'ability end'); ctx.data.T?.end?.('ability end'); },
});

// ================================================================ C (off ball): TENDRIL SNATCH
registerAbility({
  id: IDS.tendrilSnatch, name: 'TENDRIL SNATCH', kind: 'base', cooldown: SNATCH.cooldown, icon: ICONS.tendrilSnatch,
  ai: { cat: 'steal', risk: 0.2, dist: SNATCH.range },
  desc: 'Off the ball: a tendril pulls the ball back to you from an opponent\'s hands or out of the air after a shot. It cuts through i-frames; a dribble still beats it. You have to be very close.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['reach', SNATCH.reach], ['reel', SNATCH.reel]],
  commitAt: 'reach', resolveAt: { phase: 'reel', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: an ability steal / interception through the play layer', followups: 'none' },
  check(ctx) {
    const t = ballTarget(ctx.layer, ctx.p, SNATCH.range);
    if (!t || (t.kind !== 'held' && t.kind !== 'shot' && t.kind !== 'pass')) return TOAST.tooFarBall;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.t = ballTarget(L, p, SNATCH.range);
    occupy(ctx, [['reach', SNATCH.reach], ['reel', SNATCH.reel]], { move: 'slow:0.5' });
    D.T = tendril(ctx, D.t.holder || D.t.ball, { dur: SNATCH.reach + SNATCH.reel, toAt: D.t.holder ? 'ball' : 'body', maxLen: SNATCH.range + 6, retract: 90 });
    ctx.emit('symbiote:snatch', { stage: 'reach', at: at(p), kind: D.t.kind, victim: D.t.holder || null, to: D.t.holder ? at(D.t.holder) : { x: D.t.ball.x, y: D.t.ball.y } });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), t = D.t, E = ctx.engine;
    const out = (stage, why, extra = {}) => { ctx.emit('symbiote:snatch', { stage, at: at(p), why, victim: t.holder || null, ...extra }); return stage === 'take' ? { ok: true, result: { kind: t.kind } } : { ok: false, reason: why }; };
    if (t.holder) {
      const q = t.holder;
      if (!q.ball || !validOpp(L, p, q)) return out('miss', 'no ball');
      if (D2(p.pos, q.pos) > SNATCH.range + 2) return out('miss', 'out of reach');
      if (pl) { const r = pl.steal.resolveAbility(p, q, { pierce: SNATCH.pierce }); return r.ok ? out('take', null) : out(r.reason === 'ankle' ? 'ankle' : 'miss', r.reason || 'refused'); }
      const r = E.steal(q, p, { how: 'steal' }); return r?.ok ? out('take', null) : out('miss', r?.reason || 'refused');
    }
    const b = t.ball;
    if (!b || !E.gameBalls().includes(b) || b.heldBy) return out('miss', 'gone');
    if (b.shot?.judged) return out('miss', 'judged');
    if (Math.hypot(b.x - p.pos.x, b.y - p.pos.y) > SNATCH.range + 3) return out('miss', 'out of reach');
    if (!pl) return out('miss', 'play layer only');
    const F = pl.ball.flight?.();
    const r = F && !F.done && F.ball === b ? pl.ball.transfer(b, p, 'intercept', { flight: F, force: true }) : pl.ball.transfer(b, p, 'intercept', { force: true });
    return r?.ok ? out('take', null, { from: { x: b.x, y: b.y, z: b.z } }) : out('miss', r?.reason || 'refused');
  },
  end(ctx) { ctx.data.T?.end?.('ability end'); },
});

// ================================================================ V (on ball): TENDRIL EVADE
function evadeSwing(ctx, from) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
  if (D.used || ctx.run.done) return;
  D.used = true;
  for (const w of D.wins || []) pl?.protect?.close?.(p, w.id, 'spent');
  D.wins = [];
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  const u = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : unit(p.pos.x - from.pos.x, p.pos.y - from.pos.y);
  const to = E.clampToBounds(p.pos.x + u.x * EVADE.swingDist, p.pos.y + u.y * EVADE.swingDist, 1);
  const dist = D2(p.pos, to);
  if (p.ball && dist > 0.3) dashLeg(ctx, 'dash', p, { to, dist, dur: EVADE.swing, face: Math.atan2(u.y, u.x) });
  ctx.emit('symbiote:evade', { stage: 'swing', at: at(p), from: from ? at(from) : null, stealer: from || null, to, dur: EVADE.swing });
  D.endAt = ctx.layer.now() + EVADE.swing + 0.05;
}
registerAbility({
  id: IDS.tendrilEvade, name: 'TENDRIL EVADE', kind: 'base', cooldown: EVADE.cooldown, icon: ICONS.tendrilEvade,
  ai: { cat: 'move', risk: 0.1 },
  desc: 'With the ball, 4 seconds: the first steal at you fails and a tendril swings you forward. One steal only.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['guard', EVADE.dur]],
  commitAt: 'guard', resolveAt: { phase: 'guard', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  overlap: true,
  copy: { ok: true, why: 'works alone: protection windows and a dash through the play layer', followups: 'none' },
  check(ctx) { return null; },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.used = false; D.wins = [];
    if (pl) {
      for (const cat of [PROT.STEAL, PROT.STEAL_ABILITY]) D.wins.push(pl.protect.open(p, cat, { dur: EVADE.dur, kind: PROT_KIND.IFRAME, source: IDS.tendrilEvade }));
      ctx.onEnd(() => { for (const w of D.wins) pl.protect.close(p, w.id, 'end'); });
      // a steal at him that the window refused: the evade (one), then the swing forward
      on(ctx, EV.STEAL, (e) => { if (e.target === p && e.result === 'refused' && validOpp(L, p, e.who)) evadeSwing(ctx, e.who); });
    }
    ctx.apply(p, { id: STATUS.evade, name: 'EVADE', cat: 'buff', family: STATUS.evade, show: true, dur: EVADE.dur, endWith: true });
    ctx.emit('symbiote:evade', { stage: 'on', at: at(p), dur: EVADE.dur, toast: TOAST.evadeOn });
  },
  step(ctx) {
    const D = ctx.data;
    if (D.used && D.endAt != null && ctx.layer.now() >= D.endAt) { stopDash(D, 'dash', 'done'); ctx.next(); return; }
    if (!ctx.p.ball && !D.used) ctx.next();
  },
  resolve() { return { ok: true }; },
  end(ctx) { stopDash(ctx.data, 'dash', 'ability end'); ctx.emit('symbiote:evade', { stage: 'off', at: at(ctx.p), used: !!ctx.data.used }); },
});

// ================================================================ V (off ball): TENDRIL PULL
registerAbility({
  id: IDS.tendrilPull, name: 'TENDRIL PULL', kind: 'base', cooldown: PULL.cooldown, icon: ICONS.tendrilPull,
  ai: { cat: 'steal', risk: 0.3, dist: PULL.range },
  desc: 'Off the ball: a tendril pulls YOU to the ball, loose or held. A loose ball is yours; on a holder you swipe as you arrive - a dribble ankles you.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['reach', PULL.reach], ['pull', 0.7], ['grab', 0.08]],
  commitAt: 'reach', resolveAt: { phase: 'grab', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a tether, a dash and the steal / collection rules', followups: 'none' },
  check(ctx) {
    const t = ballTarget(ctx.layer, ctx.p, PULL.range);
    if (!t || !t.kind) return TOAST.tooFarBall;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.t = ballTarget(L, p, PULL.range);
    occupy(ctx, [['reach', PULL.reach], ['pull', 0.7], ['grab', 0.08]], { move: 'locked' });
    D.T = tendril(ctx, D.t.holder || D.t.ball, { dur: PULL.reach + 0.8, toAt: D.t.holder ? 'body' : 'body', maxLen: PULL.range + 8, retract: 200 });
    ctx.emit('symbiote:pull', { stage: 'reach', at: at(p), kind: D.t.kind, victim: D.t.holder || null, to: D.t.holder ? at(D.t.holder) : { x: D.t.ball.x, y: D.t.ball.y } });
  },
  enter: {
    pull(ctx) {
      const p = ctx.p, D = ctx.data, t = D.t;
      const tgt = t.holder ? t.holder.pos : t.ball ? { x: t.ball.x, y: t.ball.y } : null;
      if (!tgt) { ctx.next(); return; }
      const u = unit(tgt.x - p.pos.x, tgt.y - p.pos.y), d = D2(p.pos, tgt);
      const dist = Math.max(0, d - (t.holder ? PULL.stopAt : 0.8));
      const dur = Math.max(PULL.minDur, dist / PULL.speed);
      D.pullEnd = ctx.layer.now() + dur;
      if (dist > 0.3) dashLeg(ctx, 'dash', p, { dir: u, dist, dur, ball: 'none', face: Math.atan2(u.y, u.x) });
      ctx.emit('symbiote:pull', { stage: 'pull', at: at(p), dir: u, dist, dur, kind: t.kind });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'pull' && D.pullEnd != null && ctx.layer.now() >= D.pullEnd) ctx.next();
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = ctx.engine, t = D.t;
    stopDash(D, 'dash', 'arrive');
    D.T?.retract?.('arrive');
    const out = (stage, why) => { ctx.emit('symbiote:pull', { stage, at: at(p), why, kind: t.kind, victim: t.holder || null }); return stage === 'take' || stage === 'arrive' ? { ok: true, result: { stage } } : { ok: false, reason: why }; };
    if (t.kind === 'mate') return out('arrive', null);
    const H = E.holderOf(p);
    if (H && H !== p && validOpp(L, p, H) && D2(p.pos, H.pos) <= PULL.stopAt + 2.5) {
      if (pl) { const r = pl.steal.resolveAbility(p, H, {}); return r.ok ? out('take', null) : out(r.reason === 'ankle' ? 'ankle' : 'miss', r.reason || 'refused'); }
      const r = E.steal(H, p, { how: 'steal' }); return r?.ok ? out('take', null) : out('miss', r?.reason || 'refused');
    }
    if (!H && pl?.loose?.pull) { const r = pl.loose.pull(p, { maxD: 4, ability: true }); if (r?.ok) return out('take', null); }
    return out('miss', H ? 'out of reach' : 'gone');
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'ability end'); ctx.data.T?.end?.('ability end'); },
});

// ================================================================ C (awakened, on ball): PARASITE
registerAbility({
  id: IDS.parasite, name: 'PARASITE', kind: 'awakened', cooldown: PARASITE.cooldown, icon: ICONS.parasite,
  ai: { cat: 'move', risk: 0.15, dist: PARASITE.range },
  desc: 'Awakened, with the ball: a tendril stuns the opponent you are facing.',
  requires: { ball: 'own', awakened: true },
  target: { kind: 'none' },
  phases: [['reach', PARASITE.reach], ['hold', 0.2]],
  commitAt: 'reach', resolveAt: { phase: 'hold', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  acquire: { window: 0.2, reasons: [TOAST.enemyFront] },
  copy: { ok: true, why: 'works alone: a stun through the engine', followups: 'none' },
  check(ctx) { if (!facedOpp(ctx.layer, ctx.p, PARASITE.range, PARASITE.cone, ctx.intent)) return TOAST.enemyFront; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = facedOpp(L, p, PARASITE.range, PARASITE.cone, ctx.intent);
    occupy(ctx, [['reach', PARASITE.reach]], { move: 'slow:0.5' });
    faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    D.T = tendril(ctx, D.q, { dur: PARASITE.reach + 0.25, maxLen: PARASITE.range + 5 });
    ctx.emit('symbiote:parasite', { stage: 'reach', at: at(p), victim: D.q, to: at(D.q) });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, q = D.q, pl = playOf(L);
    if (!validOpp(L, p, q) || D2(p.pos, q.pos) > PARASITE.range + 3) { ctx.emit('symbiote:parasite', { stage: 'whiff', at: at(p), victim: q }); return { ok: false, reason: 'slipped' }; }
    if (refusedBy(pl, q)) { ctx.emit('symbiote:parasite', { stage: 'refused', at: at(p), victim: q }); return { ok: false, reason: 'protected' }; }
    const s = ctx.engine.stun(q, PARASITE.stun, { by: p, source: IDS.parasite, name: 'PARASITE' });
    ctx.emit('symbiote:parasite', { stage: 'stun', at: at(p), victim: q, to: at(q), dur: PARASITE.stun, ok: !!s });
    return { ok: true, result: { victim: q.name } };
  },
  end(ctx) { ctx.data.T?.end?.('ability end'); },
});

// ================================================================ C (awakened, off ball): TENDRIL SWING
registerAbility({
  id: IDS.tendrilSwing, name: 'TENDRIL SWING', kind: 'awakened', cooldown: SWING.cooldown, icon: ICONS.tendrilSwing,
  ai: { cat: 'move', risk: 0.2, dist: SWING.range },
  desc: 'Awakened, off the ball: a tendril swings you to the enemy ball holder. The steal is still yours to press.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['reach', SWING.reach], ['swing', 0.6]],
  commitAt: 'reach', resolveAt: { phase: 'swing', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  acquire: { window: 0.2, reasons: [TOAST.enemyClose] },
  copy: { ok: true, why: 'works alone: a tether and a dash', followups: 'none' },
  check(ctx) { if (!enemyHolder(ctx.layer, ctx.p, SWING.range)) return TOAST.enemyClose; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = enemyHolder(L, p, SWING.range);
    occupy(ctx, [['reach', SWING.reach], ['swing', 0.6]], { move: 'locked' });
    D.T = tendril(ctx, D.q, { dur: SWING.reach + 0.7, maxLen: SWING.range + 8, retract: 200 });
    ctx.emit('symbiote:swing', { stage: 'reach', at: at(p), victim: D.q, to: at(D.q) });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, q = D.q;
    if (!validOpp(L, p, q)) { ctx.emit('symbiote:swing', { stage: 'whiff', at: at(p) }); return { ok: false, reason: 'gone' }; }
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = D2(p.pos, q.pos);
    const dist = Math.max(0, d - SWING.stopAt), dur = Math.max(SWING.minDur, dist / SWING.speed);
    if (dist > 0.3) dashLeg(ctx, 'dash', p, { dir: u, dist, dur, ball: 'none', face: Math.atan2(u.y, u.x) });
    D.swingEnd = L.now() + dur;
    ctx.emit('symbiote:swing', { stage: 'swing', at: at(p), victim: q, dir: u, dist, dur });
    return { ok: true, result: { victim: q.name } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'swing' && D.swingEnd != null && ctx.layer.now() >= D.swingEnd + 0.02) { stopDash(D, 'dash', 'arrive'); D.T?.retract?.('arrive'); release(ctx, 'arrive'); ctx.emit('symbiote:swing', { stage: 'arrive', at: at(ctx.p), victim: D.q }); ctx.next(); }
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'ability end'); ctx.data.T?.end?.('ability end'); },
});

// ================================================================ B (awakened): RAHHHHH
function rahhhLeg(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  const c = rimOf(D.hoop), toRim = D2(p.pos, c), u = unit(c.x - p.pos.x, c.y - p.pos.y), R = { x: -u.y, y: u.x };
  const left = RAHHH.legs - D.leg, fwd = Math.max(0, (toRim - RAHHH.stopAt) / Math.max(1, left));
  const side = left > 1 ? (D.leg % 2 ? -1 : 1) * RAHHH.side : 0;
  // the last leg lands at the take-off spot; the others cut to a side
  const goal = left > 1 ? { x: p.pos.x + u.x * fwd + R.x * side, y: p.pos.y + u.y * fwd + R.y * side } : { x: c.x - u.x * RAHHH.stopAt, y: c.y - u.y * RAHHH.stopAt };
  const to = E.clampToBounds(goal.x, goal.y, 1), dist = D2(p.pos, to), v = unit(to.x - p.pos.x, to.y - p.pos.y);
  if (dist > 0.3) dashLeg(ctx, 'dash', p, { to, dist, dur: RAHHH.leg, face: Math.atan2(v.y, v.x) });
  // the defenders he goes through this leg (presentation: they react; nothing is done to them)
  const near = E.opponentsOf(p).filter((q) => E.inPlay(q) && D2(q.pos, { x: (p.pos.x + to.x) / 2, y: (p.pos.y + to.y) / 2 }) < dist / 2 + 3);
  ctx.emit('symbiote:rahhh', { stage: 'cut', at: at(p), to, n: D.leg, dir: v, dur: RAHHH.leg, past: near });
  D.leg++;
  D.legEnd = ctx.layer.now() + RAHHH.leg;
}
registerAbility({
  id: IDS.rahhh, name: 'RAHHHHH', kind: 'ultimate', cooldown: 0, uses: RAHHH.uses, icon: ICONS.rahhh,
  ai: { cat: 'finish', risk: 0.05 },
  desc: 'Awakened, once, with the ball on the enemy half: three dribble cuts through everyone and a dunk worth 3.',
  copy: { ok: false, why: "a once-per-Awakening cinematic finish tied to Symbiote's Awakening" },
  requires: { ball: 'own', awakened: true },
  target: { kind: 'none' },
  phases: [['roar', 0.25], ['run', RAHHH.legs * RAHHH.leg + 0.1], ['slam', 1.4]],
  commitAt: 'roar', resolveAt: { phase: 'roar', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  whiff: 'refund',
  check(ctx) {
    const L = ctx.layer, p = ctx.p, E = ctx.engine;
    if (!playOf(L)) return 'play layer only';
    const h = E.attackHoop(p);
    // the game's own text for a press on the wrong half (sym 5:36: the toast, with the caption "only works from enemy
    // side of the field")
    if (E.half?.(p) === 'defend' || !h || D2(p.pos, rimOf(h)) > RAHHH.maxD) return TOAST.tooFarHoop;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.hoop = ctx.engine.attackHoop(p); D.leg = 0; D.id = `${ID}.rahhh:${p.anime?.key ?? p.name}:${ctx.run?.id ?? 0}`;
    occupy(ctx, [['roar', 0.25], ['run', RAHHH.legs * RAHHH.leg + 0.1]], {
      protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'roar'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'roar'], [PROT.STEAL, PROT_KIND.IFRAME, 'run'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'run']], move: 'locked' });
    const R = pl.reserve.take({ by: p, who: [p], ball: true, kind: IDS.rahhh, prio: 3, allow: [ACT.DUNK, ACT.LAYUP, ACT.JUMP], allowAbilities: [IDS.rahhh], cancelOn: ['leave', 'dead'], dur: 0.25 + RAHHH.legs * RAHHH.leg + 0.3 });
    if (R.ok) { D.R = R.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('end'); }); }
    ctx.emit('symbiote:rahhh', { stage: 'roar', id: D.id, tick: tick(L), at: at(p), hoop: rimOf(D.hoop) });
  },
  resolve() { return { ok: true }; },
  enter: {
    run(ctx) {
      // through bodies for the run (the phase flag): nobody stands in the way of the cuts
      ctx.apply(ctx.p, { id: STATUS.phase, name: null, cat: 'buff', family: STATUS.phase, show: false, flags: { phase: true }, dur: RAHHH.legs * RAHHH.leg + 0.1, endWith: true });
      rahhhLeg(ctx);
    },
    slam(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopDash(D, 'dash', 'gather');
      if (D.R?.state === 'live') D.R.end('slam');
      D.R = null;
      release(ctx, 'slam');
      if (!p.ball) { ctx.emit('symbiote:rahhh', { stage: 'lost', at: at(p) }); ctx.next(); return; }
      const c = rimOf(D.hoop);
      faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
      on(ctx, FINISH_EV.RIM, (e) => {
        if (e.who !== p || !e.ok || !e.rec || D.bound) return;
        D.bound = true;
        const T = pl.score?.open?.({ by: p, pts: RAHHH.pts, source: IDS.rahhh, kind: 'dunk', hoop: D.hoop });
        if (T && T.state === 'open') T.bindShot(e.rec, { pts: RAHHH.pts, onMiss: 'none' });
        e.rec.pts = RAHHH.pts; e.rec.three = RAHHH.pts === 3;     // the event's points agree with the transaction's
        ctx.emit('symbiote:rahhh', { stage: 'slam', at: at(p), pts: RAHHH.pts, hoop: c });
      });
      // (q14-protect3: the defenders only flinch through RAHHHHH - research: "passed through, nothing is done to them
      // but a flinch" - so the run's steal frames go on into the slam, and ordinary blocks are refused with them)
      const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: RAHHH.dunkRise, hang: RAHHH.hang, args: { oop: false, force: true, pose: 'dunkTwoHand' }, protect: protectFinish([...ORDINARY_FINISH, [PROT.STEAL_ABILITY, PROT_KIND.IFRAME]]) });
      D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
      ctx.emit('symbiote:rahhh', { stage: D.dunk.ok ? 'rise' : 'kept', at: at(p), why: D.dunk.reason });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'run' && D.legEnd != null && ctx.layer.now() >= D.legEnd) {
      if (D.leg < RAHHH.legs && ctx.p.ball) rahhhLeg(ctx); else ctx.next();
      return;
    }
    if (ctx.phase === 'slam' && (!D.dunk?.ok || (D.bound && !ctx.p.move?.dunk && ctx.p.grounded))) ctx.next();
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'end'); },
});

// ================================================================ T: Zone DARKNESS
registerZone({
  id: IDS.zone, name: 'DARKNESS', style: ID, dur: ZONE.dur,
  blurb: 'Faster with the ball, a longer dunk reach and one more dribble.',
  components: [
    { id: 'speed', kind: 'general', tag: 'move', text: 'Faster with the ball' },
    { id: 'dunk', kind: 'general', tag: 'dunk', text: 'Longer dunk reach' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'One more dribble' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    pl?.mods?.apply?.(p, { family: ZONE.family, by: p, source: IDS.zone, caps: { 'move.ballRun': { mul: ZONE.ballRun }, 'dunk.maxD': { mul: ZONE.dunkReach }, 'dribble.charges': { add: ZONE.dribbles } }, dur: ctx.left, name: null, show: false });
    L.bus.emit('symbiote:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    pl?.mods?.clearBy?.({ by: p, source: IDS.zone });
    ctx.layer.bus.emit('symbiote:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'SYMBIOTE', title: 'The Living Suit', rarity: 'limited', limited: true,
  desc: 'A defensive playmaker with long-reaching tendrils (Basketball: Zero Symbiote, the Spider vs Symbiote event). Latches defenders, snatches the ball, pulls himself to it.',
  blurb: 'Tendrils: latch and dribble past, snatch the ball, evade a steal, pull yourself to the ball.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.tendrilDribble, offBall: IDS.tendrilSnatch }, a2: { onBall: IDS.tendrilEvade, offBall: IDS.tendrilPull } },
  moves: [['C', 'TENDRIL DRIBBLE (with the ball)'], ['C', 'TENDRIL SNATCH (off the ball)'], ['V', 'TENDRIL EVADE (with the ball)'], ['V', 'TENDRIL PULL (off the ball)'], ['G', AWAKEN.name], ['C', 'PARASITE / TENDRIL SWING'], ['B', 'RAHHHHH'], ['T', 'DARKNESS']],
  zoneInfo: [{ id: IDS.zone, name: 'DARKNESS', blurb: 'Faster with the ball, longer dunk reach, one more dribble.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: { onBall: IDS.parasite, offBall: IDS.tendrilSwing }, a3: IDS.rahhh }, cine: IDS.cine,
    start(ctx) {
      const p = ctx.p, pl = playOf(ctx.layer);
      pl?.forms?.set?.(p, { id: `${ID}.suit`, source: IDS.awaken, by: p, dur: AWAKEN.dur, look: AWAKEN.look });
      ctx.emit('symbiote:awaken', { stage: 'start', at: at(p), tick: tick(ctx.layer) });
    },
    end(ctx, why) {
      const p = ctx.p, pl = playOf(ctx.layer);
      pl?.forms?.end?.(p, `${ID}.suit`, why || 'end');
      ctx.emit('symbiote:awaken', { stage: 'end', at: at(p), why });
    },
  },
  ai: AI,
  dev: {
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.08) dot(p.pos.x + Math.cos(a) * SNATCH.range, p.pos.y + Math.sin(a) * SNATCH.range, PALETTE.violet);
      for (let a = 0; a < Math.PI * 2; a += 0.03) dot(p.pos.x + Math.cos(a) * PULL.range, p.pos.y + Math.sin(a) * PULL.range, PALETTE.mid);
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
void STEAL_OUT;
