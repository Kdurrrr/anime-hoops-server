// SPIDER (request 12 §11; docs/anime/spider.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load.
//
//   C (on ball)   spider.rollAway   ROLL AWAY (2 charges): a sideways roll with the ball - NO steal protection (the
//                                   game's own toast); inside the arc it rolls at the rim and finishes (a layup close
//                                   in, a spinning dunk farther out: the play layer's real finish, blockable)
//   C (off ball)  spider.shotSense  SHOT SENSE: 3 s of senses - an opposing shot or pass within his reach is caught (a
//                                   capture stance + an ability interception). Not the whole court: he must get close
//   V (on ball)   spider.sayHi      SAY HI: a ragdolled (ankle-broken / knocked-down) enemy close by is webbed up into
//                                   the sky (his time down extended) and Spider is off toward the enemy hoop
//   V (off ball)  spider.teamwork   TEAMWORK: a teammate close by is webbed and thrown at the enemy ball holder (he
//                                   really flies - a dash of HIS body - and swipes through play.steal.resolveAbility: a
//                                   protected dribble ankle-breaks him, i-frames refuse)
//   G             IMMA DO MY OWN THING.  the Awakening (needs the ball, ~60 s; live cinematic 'spider.ownThing')
//   C (awakened)  spider.senses     SENSES (30 s, 120 s cooldown): one state - with the ball an automatic evasive
//                                   dribble answers a steal (one per SENSES.autoGap), without it Shot Sense's catch
//   B (awakened)  spider.catch      CATCH (once): an opposing shot or pass in the air, anywhere - webbed back to him,
//                                   a backflip down court, a self-pass straight up, the leap, the catch, the dunk (3)
//   T             spider.sensesZone SENSES (the Zone): faster, quicker shot, one more dribble
// Every outcome emits 'spider:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { rimOf, faceBody } from '../../play/shoot.js';
import { FINISH_EV, ORDINARY_FINISH, protectFinish } from '../../play/finish.js';
import { RAGDOLL_STATUS } from '../../play/ragdoll.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, ROLL, SENSE, HI, TEAM, AWAKEN, SENSES, CATCH, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, stickOf, seen } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const SUB = 1 / 120;                     // the sim substep (sim.js SUBSTEP): the swept test of a pass catch
const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };

// ---------------------------------------------------------------- lookups (ai.js reads them too)
export function ragdolled(L, q) { return !!q && (!!q.down || (L.status.list?.(q) || []).some((s) => s.id === RAGDOLL_STATUS)); }
// the nearest ragdolled enemy within range that p can see
export function fallenNear(L, p, range = HI.range) {
  let best = null, bd = Infinity;
  for (const q of L.engine.opponentsOf(p)) {
    if (!validOpp(L, p, q) || !ragdolled(L, q) || !seen(L, p, q)) continue;
    const d = D2(p.pos, q.pos);
    if (d <= range && d < bd) { best = q; bd = d; }
  }
  return best;
}
export function enemyHolder(L, p, range = Infinity) {
  const q = L.engine.holderOf(p);
  if (!validOpp(L, p, q) || !seen(L, p, q)) return null;
  return D2(p.pos, q.pos) <= range ? q : null;
}
// the nearest teammate within range who can be thrown (standing, not reserved by someone, not in a move)
export function mateNear(L, p, range = TEAM.mateRange) {
  const E = L.engine, pl = playOf(L);
  let best = null, bd = Infinity;
  for (const m of E.teammatesOf(p)) {
    if (!E.inPlay(m) || m.down || m.ball || busyMove(m) || L.status.hasFlag?.(m, 'stunned') || L.status.hasFlag?.(m, 'frozen')) continue;
    if (pl?.reserve?.of?.(m)) continue;
    const d = D2(p.pos, m.pos);
    if (d <= range && d < bd) { best = m; bd = d; }
  }
  return best;
}
// an opposing ball in the air that Catch can web: a pass in flight, else a shot not yet judged
export function flightTarget(L, p) {
  const E = L.engine, pl = playOf(L);
  const F = pl?.ball?.flight?.();
  if (F && !F.done && F.ball && F.by && validOpp(L, p, F.by)) return { ball: F.ball, kind: 'pass', F, by: F.by };
  for (const b of E.gameBalls()) {
    if (b.heldBy || !b.shot || b.shot.judged) continue;
    const by = b.shot.by || b.by;
    if (by && validOpp(L, p, by)) return { ball: b, kind: 'shot', F: null, by };
  }
  return null;
}
function inTwo(L, p) {
  const pl = playOf(L), E = L.engine, h = E.attackHoop(p);
  if (!pl?.court?.classify || !h) return false;
  return !pl.court.classify(h, p.pos.x, p.pos.y).three;
}
const rimPt = (E, p) => rimOf(E.attackHoop(p));

// ================================================================ C (on ball): ROLL AWAY
// the roll's way: inside the arc at the rim; else sideways - the side the stick leans to, else away from the nearest
// opponent, else his strong hand
function rollPlan(L, p, intent) {
  const E = L.engine, pl = playOf(L);
  if (ROLL.finish && pl && inTwo(L, p)) {
    const c = rimPt(E, p), u = unit(c.x - p.pos.x, c.y - p.pos.y), d = D2(p.pos, c);
    return { dir: u, dist: Math.max(0, Math.min(ROLL.finishDist, d - 4.5)), finish: true };
  }
  const A = aimOf(L, p, intent), R = { x: -A.y, y: A.x };
  const s0 = stickOf(L, p) || intent?.dir;
  let side = 0;
  if (s0 && (s0.x || s0.y)) { const k = s0.x * R.x + s0.y * R.y; if (Math.abs(k) > 0.2) side = Math.sign(k); }
  if (!side) {
    let best = null, bd = 14;
    for (const q of E.opponentsOf(p)) { if (!E.inPlay(q)) continue; const d = D2(p.pos, q.pos); if (d < bd) { bd = d; best = q; } }
    if (best) side = (best.pos.x - p.pos.x) * R.x + (best.pos.y - p.pos.y) * R.y >= 0 ? -1 : 1;
  }
  if (!side) side = (p.d?.hand ?? 1) >= 0 ? 1 : -1;
  return { dir: { x: R.x * side, y: R.y * side }, dist: ROLL.dist, finish: false, side };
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
registerAbility({
  id: IDS.rollAway, name: 'ROLL AWAY', kind: 'base', cooldown: ROLL.cooldown, charges: ROLL.charges, icon: ICONS.rollAway,
  ai: { cat: 'move', risk: 0.3, dist: ROLL.dist },
  desc: 'With the ball, twice: roll sideways (the ball can still be stolen). Inside the arc you roll at the rim and finish: a layup close in, a spinning dunk farther out.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['tuck', ROLL.tuck], ['roll', ROLL.roll], ['settle', ROLL.settle]],
  commitAt: 'tuck', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a carried roll (and the play layer\'s own finish)', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    Object.assign(D, rollPlan(L, p, ctx.intent));
    D.from = at(p);
    const st = L.abilities.stateOf?.(p, ctx.ab);
    D.left = st ? Math.max(0, st.charges) : null;
    occupy(ctx, [['tuck', ROLL.tuck], ['roll', ROLL.roll]], { protect: ROLL.protect, move: 'locked' });
    if (!D.finish) faceBody(p, p.bodyFacing ?? p.facing ?? 0);
    ctx.emit('spider:roll', { stage: 'tuck', at: D.from, dir: D.dir, finish: D.finish, left: D.left, side: D.side ?? 0 });
  },
  enter: {
    roll(ctx) {
      const D = ctx.data, p = ctx.p;
      const face = D.finish ? Math.atan2(D.dir.y, D.dir.x) : (p.bodyFacing ?? p.facing ?? 0);
      if (D.dist > 0.2) dashLeg(ctx, 'dash', p, { dir: D.dir, dist: D.dist, dur: D.finish ? ROLL.finishRoll : ROLL.roll, face });
      ctx.emit('spider:roll', { stage: 'roll', at: at(p), dir: D.dir, dist: D.dist, dur: ROLL.roll, finish: D.finish });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopDash(D, 'dash', 'settle');
    release(ctx, 'settle');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    let fin = null;
    if (D.finish && pl) {
      const kind = pl.finish.kind(p) === 'layup' ? 'layup' : 'dunk';
      const r = pl.finish.alleyOop(p, { ability: true, kind, rise: kind === 'dunk' ? ROLL.dunkRise : null, hang: ROLL.hang, args: { oop: false, force: true, pose: 'dunk360' } });
      fin = { kind, ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
    }
    ctx.emit('spider:roll', { stage: 'end', at: at(p), from: D.from, finish: fin });
    return { ok: true, result: { to: at(p), finish: fin } };
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'ability end'); },
});

// ================================================================ the senses (Shot Sense, and Senses off the ball)
// a capture stance (shots, dunks, layups of opponents inside SENSE.range: caught) + every substep an ability
// interception of an opposing pass flying through his reach. `live()` says whether the senses work right now.
function openSenses(ctx, { source, until, live, onCatch }) {
  const L = ctx.layer, p = ctx.p, pl = playOf(L);
  if (!pl) return { step() {} };
  const off = pl.block.addStance(p, { range: SENSE.range, kinds: SENSE.kinds, outcome: 'capture', until, source, z1: SENSE.z1,
    filter: (c) => live() && !!c.by && validOpp(L, p, c.by) });
  ctx.onEnd(off);
  on(ctx, EV.BLOCK, (e) => { if (e.who === p && e.source === source && p.ball) onCatch('shot', e.shooter || null); });
  return {
    step() {
      if (!live() || p.ball) return;
      const F = pl.ball.flight?.();
      if (!F || F.done || !F.by || !validOpp(L, p, F.by)) return;
      const claim = pl.pass.interceptRule(p, F, { ability: true, vol: { x: p.pos.x, y: p.pos.y, r: SENSE.passR, z0: -0.5, z1: SENSE.z1 }, h: SUB });
      if (!claim) return;
      const res = claim.apply();
      if (res && p.ball) onCatch('pass', F.by);
    },
  };
}

// ================================================================ C (off ball): SHOT SENSE
registerAbility({
  id: IDS.shotSense, name: 'SHOT SENSE', kind: 'base', cooldown: SENSE.cooldown, icon: ICONS.shotSense,
  ai: { cat: 'field', risk: 0.15, dist: SENSE.range },
  desc: 'Off the ball, 3 seconds: an opposing shot or pass that comes within your reach is yours. You have to be close to the ball.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['ready', SENSE.ready], ['sense', SENSE.dur]],
  commitAt: 'ready', resolveAt: { phase: 'sense', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a capture stance and an ability interception', followups: 'none' },
  check(ctx) { return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p;
    occupy(ctx, [['ready', SENSE.ready], ['sense', SENSE.dur]], { move: SENSE.move });
    ctx.emit('spider:sense', { stage: 'ready', at: at(p), dur: SENSE.dur, range: SENSE.range, toast: TOAST.senseOn });
  },
  enter: {
    sense(ctx) {
      const p = ctx.p, D = ctx.data;
      D.S = openSenses(ctx, { source: IDS.shotSense, until: ctx.layer.now() + SENSE.dur, live: () => !D.caught,
        onCatch: (kind, from) => {
          if (D.caught) return;
          D.caught = { kind, from };
          release(ctx, 'caught');
          ctx.emit('spider:sense', { stage: 'catch', at: at(p), kind, from });
          ctx.next();
        } });
      ctx.emit('spider:sense', { stage: 'on', at: at(p), dur: SENSE.dur, range: SENSE.range });
    },
  },
  step(ctx) { if (ctx.phase === 'sense' && !ctx.data.caught) ctx.data.S?.step(); },
  resolve(ctx) {
    const D = ctx.data;
    return D.caught ? { ok: true, result: { caught: D.caught.kind, from: D.caught.from?.name ?? null } } : { ok: true, result: { caught: false } };
  },
  end(ctx) { ctx.emit('spider:sense', { stage: 'off', at: at(ctx.p), caught: !!ctx.data.caught }); },
});

// ================================================================ V (on ball): SAY HI
registerAbility({
  id: IDS.sayHi, name: 'SAY HI', kind: 'base', cooldown: HI.cooldown, icon: ICONS.sayHi,
  ai: { cat: 'move', risk: 0.1, dist: HI.range },
  desc: 'With the ball: an enemy lying on the floor close by is webbed up into the sky (down for longer) and you are off toward the enemy hoop.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['web', HI.web], ['yank', HI.yank], ['dash', HI.dash]],
  commitAt: 'web', resolveAt: { phase: 'yank', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  acquire: { window: 0.2, reasons: [TOAST.ragdoll] },
  copy: { ok: true, why: 'works alone: a web, a longer knockdown, a carried dash', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; if (!fallenNear(ctx.layer, ctx.p)) return TOAST.ragdoll; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.q = fallenNear(L, p); D.from = at(p);
    occupy(ctx, [['web', HI.web], ['yank', HI.yank], ['dash', HI.dash]], { protect: HI.protect, move: 'locked' });
    faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    D.T = pl?.tether?.open?.({ from: p, fromAt: 'hand', to: D.q, toAt: 'body', kind: 'web', maxLen: HI.range + 6, extend: 110, retract: 90, dur: HI.web + HI.yank + 0.1, by: p, source: IDS.sayHi,
      look: { col: PALETTE.web, col2: PALETTE.white, w: 0.12 } }) || null;
    ctx.emit('spider:sayHi', { stage: 'web', at: at(p), victim: D.q, to: at(D.q) });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, q = D.q, pl = playOf(L);
    if (!validOpp(L, p, q) || !ragdolled(L, q)) { ctx.emit('spider:sayHi', { stage: 'whiff', at: at(p), victim: q }); return { ok: false, reason: 'got up' }; }
    // up he goes: his time on the floor is longer (an engine knockdown refreshed, or the ragdoll hit again, longer)
    let s = null;
    if (q.down || !pl?.ragdoll) s = E.knockdown(q, HI.extend + 1.0, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, { by: p, source: IDS.sayHi, id: STATUS.hiLift, name: 'SAY HI', ankle: false });
    else s = pl.ragdoll.hit(q, { by: p, tier: 'heavy', dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), to: at(q), dur: HI.extend + 1.2 })?.ok || null;
    ctx.emit('spider:sayHi', { stage: 'yank', at: at(p), victim: q, to: at(q), lift: HI.lift, dur: HI.yank + HI.extend, held: !!s });
    return { ok: true, result: { victim: q.name, extended: !!s } };
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, E = ctx.engine, D = ctx.data;
      D.T?.retract?.('dash');
      const c = rimPt(E, p), d = D2(p.pos, c), u = unit(c.x - p.pos.x, c.y - p.pos.y);
      const dist = Math.max(0, Math.min(HI.dashDist, d - HI.rimStop));
      if (dist > 0.5) dashLeg(ctx, 'dash', p, { dir: u, dist, dur: HI.dash, face: Math.atan2(u.y, u.x) });
      ctx.emit('spider:sayHi', { stage: 'dash', at: at(p), dir: u, dist, dur: HI.dash });
    },
  },
  end(ctx) { stopDash(ctx.data, 'dash', 'ability end'); ctx.data.T?.end?.('ability end'); ctx.emit('spider:sayHi', { stage: 'end', at: at(ctx.p) }); },
});

// ================================================================ V (off ball): TEAMWORK
function swipe(ctx) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), m = D.m, q = D.q;
  if (D.swiped) return D.swiped;
  stopDash(D, 'fly', 'swipe');
  if (!q?.ball || !validOpp(L, m, q) || D2(m.pos, q.pos) > TEAM.reach) { D.swiped = { ok: false, reason: q?.ball ? 'short' : 'no ball' }; }
  else if (pl) { const r = pl.steal.resolveAbility(m, q, {}); D.swiped = { ok: !!r.ok, reason: r.reason || null, out: r.out || null }; }
  else { const r = ctx.engine.steal(q, m, { how: 'steal' }); D.swiped = { ok: !!r?.ok, reason: r?.reason || null }; }
  ctx.emit('spider:teamwork', { stage: D.swiped.ok ? 'steal' : D.swiped.reason === 'ankle' ? 'ankle' : 'miss', at: at(p), mate: m, victim: q, to: at(m), why: D.swiped.reason });
  return D.swiped;
}
registerAbility({
  id: IDS.teamwork, name: 'TEAMWORK', kind: 'base', cooldown: TEAM.cooldown, icon: ICONS.teamwork,
  ai: { cat: 'steal', risk: 0.3, dist: TEAM.holderRange },
  desc: 'Off the ball: web a teammate next to you and throw him at the enemy ball holder - he swipes at the ball as he lands. A dribble ankle-breaks him.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['web', TEAM.web], ['swing', TEAM.swing], ['fly', TEAM.fly]],
  commitAt: 'web', resolveAt: { phase: 'fly', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  overlap: true,
  copy: { ok: true, why: 'works alone: a teammate held, thrown and swiping through the play layer', followups: 'none' },
  check(ctx) {
    const L = ctx.layer, p = ctx.p;
    if (!enemyHolder(L, p, TEAM.holderRange)) return TOAST.enemyBall;
    if (!mateNear(L, p)) return TOAST.teammate;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.m = mateNear(L, p); D.q = enemyHolder(L, p, TEAM.holderRange);
    const total = TEAM.web + TEAM.swing + TEAM.fly + 0.2;
    if (pl) {
      const r = pl.reserve.take({ by: p, who: [D.m], ball: false, kind: IDS.teamwork, prio: 2, cancelOn: ['leave', 'dead'], dur: total });
      if (r.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('done'); }); }
      D.T = pl.tether?.open?.({ from: p, fromAt: 'hand', to: D.m, toAt: 'body', kind: 'web', maxLen: TEAM.mateRange + 6, extend: 90, retract: 90, dur: TEAM.web + TEAM.swing + 0.1, by: p, source: IDS.teamwork,
        look: { col: PALETTE.web, col2: PALETTE.white, w: 0.12 } }) || null;
    }
    ctx.emit('spider:teamwork', { stage: 'web', at: at(p), mate: D.m, victim: D.q, to: at(D.m) });
  },
  enter: {
    swing(ctx) {
      const D = ctx.data, p = ctx.p;
      if (D.m) faceBody(D.m, Math.atan2(D.q.pos.y - D.m.pos.y, D.q.pos.x - D.m.pos.x));
      ctx.emit('spider:teamwork', { stage: 'swing', at: at(p), mate: D.m, victim: D.q, to: at(D.m) });
    },
    fly(ctx) {
      const D = ctx.data, p = ctx.p, m = D.m, q = D.q;
      D.T?.retract?.('thrown');
      if (!m || !q) return;
      // at the holder (where he is now): the teammate lands just short of him, facing him
      const u = unit(q.pos.x - m.pos.x, q.pos.y - m.pos.y), d = D2(m.pos, q.pos);
      const dist = Math.max(0, d - 1.6);
      if (dist > 0.3) dashLeg(ctx, 'fly', m, { dir: u, dist, dur: Math.max(0.12, Math.min(TEAM.fly, dist / TEAM.flySpeed)), ball: 'none', face: Math.atan2(u.y, u.x) });
      ctx.emit('spider:teamwork', { stage: 'fly', at: at(p), mate: m, victim: q, from: at(m), to: { x: m.pos.x + u.x * dist, y: m.pos.y + u.y * dist }, dur: TEAM.fly });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'fly' || D.swiped || !D.m || !D.q) return;
    if (D.q.ball && D2(D.m.pos, D.q.pos) <= TEAM.reach - 0.5) { swipe(ctx); ctx.next(); }
  },
  resolve(ctx) {
    const r = swipe(ctx);
    return r.ok ? { ok: true, result: { mate: ctx.data.m?.name, victim: ctx.data.q?.name } } : { ok: false, reason: r.reason || 'missed' };
  },
  end(ctx) { const D = ctx.data; stopDash(D, 'fly', 'ability end'); D.T?.end?.('ability end'); if (D.R?.state === 'live') D.R.end('end'); },
});

// ================================================================ C (awakened): SENSES
registerAbility({
  id: IDS.senses, name: 'SENSES', kind: 'awakened', cooldown: SENSES.cooldown, icon: ICONS.senses,
  ai: { cat: 'field', risk: 0.05 },
  desc: 'Awakened, 30 seconds: with the ball you dribble away from a steal by yourself (not twice in a row); without it, any opposing shot or pass within your reach is yours.',
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['on', SENSES.dur]],
  commitAt: 'on', resolveAt: { phase: 'on', at: 0 },
  cancelOn: ['dead'],
  overlap: true, interruptible: false,
  whiff: 'full',
  copy: { ok: false, why: "a 30 s state of Spider's Awakening" },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = ctx.engine;
    D.nextAuto = -Infinity; D.autos = 0; D.catches = 0;
    D.S = openSenses(ctx, { source: IDS.senses, until: L.now() + SENSES.dur, live: () => !p.ball,
      onCatch: (kind, from) => { D.catches++; ctx.emit('spider:senses', { stage: 'catch', at: at(p), kind, from }); } });
    // with the ball: a steal started at him is answered by an evasive dribble (its frames ankle the stealer)
    if (pl) {
      on(ctx, EV.ACT_START, (e) => {
        if (e.act !== ACT.STEAL || !p.ball || !validOpp(L, p, e.who) || D2(e.who.pos, p.pos) > SENSES.watch) return;
        const t = L.now();
        if (t < D.nextAuto) return;
        D.nextAuto = t + SENSES.autoGap; D.autos++;
        const away = unit(p.pos.x - e.who.pos.x, p.pos.y - e.who.pos.y);
        const w = 0.45;
        pl.protect.open(p, PROT.STEAL, { dur: w, kind: PROT_KIND.DRIBBLE, source: IDS.senses });
        pl.protect.open(p, PROT.STEAL_ABILITY, { dur: w, kind: PROT_KIND.DRIBBLE, source: IDS.senses });
        const r = pl.dribble.evade(p, { dir: { x: away.x, y: away.y }, free: true, src: IDS.senses });
        ctx.emit('spider:senses', { stage: 'auto', at: at(p), from: e.who, dir: away, moved: !!(r?.ok || r?.buffered) });
      });
    }
    void E;
    ctx.emit('spider:senses', { stage: 'on', at: at(p), dur: SENSES.dur, toast: TOAST.sensesOn });
  },
  step(ctx) { ctx.data.S?.step(); },
  resolve() { return { ok: true }; },
  end(ctx) { ctx.emit('spider:senses', { stage: 'off', at: at(ctx.p), autos: ctx.data.autos, catches: ctx.data.catches }); },
});

// ================================================================ B (awakened): CATCH
function catchDunk(ctx, e) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (ctx.run.done || D.caught) return;
  D.caught = true;
  D.rise?.stop?.('caught');
  ctx.emit('spider:catch', { stage: 'catch', at: at(p), z: p.z || 0, ball: e?.at || null });
  // (q14-protect3, request 14 §15: the self-pass toss stays exposed - a miss leaves the ball loose - but from the catch
  // the once-per-Awakening slam is committed: ordinary blocks and steals refused; ability counters still meet it)
  const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: CATCH.dunkRise, hang: CATCH.hang, args: { force: true, pose: 'dunkTwoHand' }, protect: protectFinish(ORDINARY_FINISH) });
  D.dunk = { ok: !!(r?.ok || r?.buffered), reason: r?.reason ?? null };
  ctx.emit('spider:catch', { stage: D.dunk.ok ? 'dunk' : 'kept', at: at(p), hoop: D.hoop, why: D.dunk.reason });
  if (ctx.phase === 'oop') ctx.next();
}
function catchFlip(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  const c = rimOf(D.hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
  const to = E.clampToBounds(c.x - u.x * CATCH.spotD, c.y - u.y * CATCH.spotD, 1);
  const dist = D2(p.pos, to);
  ctx.apply(p, { id: `${IDS.catch}.phase`, name: null, cat: 'buff', family: `${IDS.catch}.phase`, show: false, flags: { phase: true }, dur: CATCH.flip + 0.05, endWith: true });
  if (dist > 0.5) dashLeg(ctx, 'dash', p, { to, dist, dur: CATCH.flip, face: Math.atan2(u.y, u.x) });
  ctx.emit('spider:catch', { stage: 'flip', at: at(p), to, dur: CATCH.flip });
}
function catchMiss(ctx, why) {
  const D = ctx.data;
  if (D.caught || D.missed || ctx.run.done) return;
  D.missed = why || 'missed';
  D.rise?.stop?.('missed');
  ctx.emit('spider:catch', { stage: 'miss', at: at(ctx.p), why: D.missed });
  if (ctx.phase === 'oop') ctx.next();
}
registerAbility({
  id: IDS.catch, name: 'CATCH', kind: 'ultimate', cooldown: 0, uses: CATCH.uses, icon: ICONS.catch,
  ai: { cat: 'finish', risk: 0.05 },
  desc: 'Awakened, once, from anywhere: an opposing shot or pass in the air is webbed back to you; you flip down court, throw it up for yourself and slam it home for 3.',
  copy: { ok: false, why: "a once-per-Awakening cinematic finish tied to Spider's Awakening" },
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['web', CATCH.web], ['flip', CATCH.flip], ['toss', 0.08], ['oop', CATCH.catchWin], ['slam', 1.2]],
  commitAt: 'web', resolveAt: { phase: 'flip', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  whiff: 'refund',
  check(ctx) { if (!playOf(ctx.layer)) return 'play layer only'; return flightTarget(ctx.layer, ctx.p) ? slotBusy(ctx) : TOAST.noFlight; },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.t = flightTarget(L, p); D.hoop = ctx.engine.attackHoop(p); D.id = `${ID}.catch:${p.anime?.key ?? p.name}:${ctx.run?.id ?? 0}`;
    occupy(ctx, [['web', CATCH.web], ['flip', CATCH.flip], ['toss', 0.08]], {
      protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'flip'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'flip'], [PROT.STEAL, PROT_KIND.IFRAME, 'toss']], move: 'locked' });
    const b = D.t.ball;
    D.T = pl.tether.open({ from: p, fromAt: 'hand', to: b, kind: 'web', maxLen: 120, extend: 0, retract: 160, dur: CATCH.web + 0.05, by: p, source: IDS.catch,
      look: { col: PALETTE.web, col2: PALETTE.white, w: 0.14 } });   // no pull: a pulled shot is judged a miss by the world
    ctx.emit('spider:catch', { stage: 'web', id: D.id, tick: tick(L), at: at(p), ball: { x: b.x, y: b.y, z: b.z }, kind: D.t.kind, from: D.t.by });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), b = D.t?.ball;
    D.T?.end?.('caught');
    const lost = (why) => { ctx.emit('spider:catch', { stage: 'lost', at: at(p), why }); return { ok: false, reason: why }; };
    if (!b || !ctx.engine.gameBalls().includes(b)) return lost('ball gone');
    if (b.heldBy && b.heldBy !== p) return lost('caught by someone');
    if (b.shot?.judged && !b.heldBy) return lost('judged');
    let r = { ok: !!p.ball };
    if (!p.ball) r = D.t.F && !D.t.F.done ? pl.ball.transfer(b, p, 'intercept', { flight: D.t.F, force: true }) : pl.ball.transfer(b, p, 'intercept', { force: true });
    if (!r?.ok) { ctx.emit('spider:catch', { stage: 'lost', at: at(p), why: r?.reason || null }); return { ok: false, reason: r?.reason || 'refused' }; }
    const R = pl.reserve.take({ by: p, who: [p], ball: true, kind: IDS.catch, prio: 3, allow: [ACT.DUNK, ACT.LAYUP, ACT.JUMP], allowAbilities: [IDS.catch], cancelOn: ['leave', 'dead'], dur: CATCH.flip + 0.3 });
    if (R.ok) { D.R = R.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('end'); }); }
    ctx.emit('spider:catch', { stage: 'take', at: at(p), from: D.t.by, kind: D.t.kind });
    D.took = true;
    catchFlip(ctx);
    return { ok: true, result: { from: D.t.by?.name ?? null, kind: D.t.kind } };
  },
  enter: {
    toss(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopDash(D, 'dash', 'toss');
      if (D.R?.state === 'live') D.R.end('toss');
      D.R = null;
      if (!p.ball || !D.took) { catchMiss(ctx, 'no ball'); return; }
      const c = rimOf(D.hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
      faceBody(p, Math.atan2(u.y, u.x));
      const S = pl.aerial.selfPass(p, { vel: { vx: u.x * CATCH.tossFwd, vy: u.y * CATCH.tossFwd, vz: CATCH.tossVz }, catch: { zMin: 3, zMax: 9.5, r: 3, window: CATCH.catchWin, delay: 0.15, descending: true },
        kind: IDS.catch, source: IDS.catch, allow: [ACT.DUNK, ACT.LAYUP, ACT.JUMP], allowAbilities: [IDS.catch],
        onCatch: (e) => catchDunk(ctx, e), onMiss: (why) => catchMiss(ctx, why) });
      if (!S?.ok) { catchMiss(ctx, S?.reason || 'no toss'); return; }
      D.ball = S.ball || null;
      D.rise = pl.aerial.rise(p, { height: CATCH.rise, hang: 0.15, toward: { x: p.pos.x + u.x * 1.2, y: p.pos.y + u.y * 1.2 }, speed: 4, source: IDS.catch });
      ctx.emit('spider:catch', { stage: 'toss', at: at(p), ball: D.ball ? { x: D.ball.x, y: D.ball.y, z: D.ball.z } : null });
      // the dunk is worth CATCH.pts: a score transaction bound to the slam's shot (practice, no match: the rec's points)
      on(ctx, FINISH_EV.RIM, (e) => {
        if (e.who !== p || !e.ok || !e.rec || D.bound) return;
        D.bound = true;
        const T = pl.score?.open?.({ by: p, pts: CATCH.pts, source: IDS.catch, kind: 'dunk', hoop: D.hoop });
        if (T && T.state === 'open') T.bindShot(e.rec, { pts: CATCH.pts, onMiss: 'none' });
        e.rec.pts = CATCH.pts; e.rec.three = CATCH.pts === 3;     // the event's points agree with the transaction's
        ctx.emit('spider:catch', { stage: 'slam', at: at(p), pts: CATCH.pts });
      });
    },
  },
  step(ctx) {
    const D = ctx.data;
    // a shot about to reach its rim: the web takes it now (the reel is cut short) - a judged shot can't be taken back
    if (ctx.phase === 'web' && D.t?.kind === 'shot') {
      const b = D.t.ball, hr = b?.shot?.hoop ? rimOf(b.shot.hoop) : null;
      if (b && !b.heldBy && hr && Math.hypot(b.x - hr.x, b.y - hr.y) < CATCH.rimCut) { ctx.next(); return; }
    }
    if (ctx.phase === 'slam' && (D.missed || !D.dunk?.ok || (D.bound && !ctx.p.move?.dunk && ctx.p.grounded))) ctx.next();
  },
  end(ctx) { const D = ctx.data; stopDash(D, 'dash', 'end'); D.rise?.stop?.('end'); D.T?.end?.('end'); },
});

// ================================================================ T: Zone SENSES
registerZone({
  id: IDS.zone, name: 'SENSES', style: ID, dur: ZONE.dur,
  blurb: 'Faster all round, a quicker shot and one more dribble.',
  components: [
    { id: 'speed', kind: 'general', tag: 'move', text: 'Faster movement' },
    { id: 'shot', kind: 'general', tag: 'shot', text: 'Quicker shot' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'One more dribble' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L);
    pl?.mods?.apply?.(p, { family: ZONE.family, by: p, source: IDS.zone, caps: { 'move.run': { mul: ZONE.run }, 'move.ballRun': { mul: ZONE.run }, 'shoot.prep': { mul: ZONE.shoot }, 'shoot.release': { mul: ZONE.shoot }, 'dribble.charges': { add: ZONE.dribbles } }, dur: ctx.left, name: null, show: false });
    L.bus.emit('spider:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    pl?.mods?.clearBy?.({ by: p, source: IDS.zone });
    ctx.layer.bus.emit('spider:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'SPIDER', title: 'The Web Slinger', rarity: 'limited', limited: true,
  desc: 'An acrobatic playmaker (Basketball: Zero Spider, the Spider vs Symbiote event). Rolls with the ball, reads shots and passes, throws teammates at the ball.',
  blurb: 'Roll away with the ball, sense shots and passes, web up a fallen defender, throw a teammate at the ball.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.rollAway, offBall: IDS.shotSense }, a2: { onBall: IDS.sayHi, offBall: IDS.teamwork } },
  moves: [['C', 'ROLL AWAY (with the ball)'], ['C', 'SHOT SENSE (off the ball)'], ['V', 'SAY HI (with the ball)'], ['V', 'TEAMWORK (off the ball)'], ['G', AWAKEN.name], ['C', 'SENSES'], ['B', 'CATCH'], ['T', 'SENSES']],
  zoneInfo: [{ id: IDS.zone, name: 'SENSES', blurb: 'Faster, a quicker shot, one more dribble.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.senses, a3: IDS.catch }, cine: IDS.cine,
    start(ctx) { ctx.emit('spider:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('spider:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): the senses' reach and the Say Hi / Teamwork ranges
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.08) dot(p.pos.x + Math.cos(a) * SENSE.range, p.pos.y + Math.sin(a) * SENSE.range, PALETTE.cyan);
      for (let a = 0; a < Math.PI * 2; a += 0.05) dot(p.pos.x + Math.cos(a) * HI.range, p.pos.y + Math.sin(a) * HI.range, PALETTE.red);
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
