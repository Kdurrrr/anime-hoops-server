// PSYCHIC - telekinesis (request 11 §24; docs/anime/psychic.md). Every move is a play-layer move (the ball, the steals,
// the throws and the scores are the play layer's); without the play layer each refuses "needs the play layer".
//
//   C  psychic.ordinaryShot  ORDINARY SHOT (ball): the ball floats up out of his hand and flies a very high, slow arc;
//                            from as far as just past the centre circle. Ability blocks can't touch it (an ability-block
//                            window from the lift to the judgment); an ordinary jump block still can, while it rises
//   C  psychic.teleport      TELEPORT (no ball): instantly 22 ft the way he looks (the stick, else his facing),
//                            kept inside the lines and off other bodies
//   V  psychic.teleportPass  TELEPORT PASS (ball): the ball is in his teammate's hands at once (one transfer: nothing
//                            in the air to intercept); the mate he aims at, else the nearest free one
//   V  psychic.confusion     CONFUSION (no ball): the opponent he looks at has his movement inverted for 4 s (not the
//                            man with the ball); an input transform through the controller gate, never his settings
//   G  YO, BUDDY!            the Awakening (with the ball): he is moved to center court
//   C  psychic.selfPass      SELF PASS (awakened, ball; two uses): the real ball tossed forward, he teleports under
//                            it and catches it (the ball reserved to him the whole time)
//   C  psychic.blitz         PSYCHIC BLITZ (awakened, no ball): a fast slide that knocks everyone in his path into the
//                            air; catching the carrier takes the ball and flies him to the rim for the dunk
//   B  psychic.truePower     TRUE POWER (awakened, once): the close enemy carrier is pulled to him, the ball taken,
//                            and he flies to the rim - three points, one score transaction
//   T  psychic.ordinary      ORDINARY: cooldowns 15% shorter, one more dribble, faster off the ball
// Self Pass and Blitz share the C key's 80 s the reference's way: the first Self Pass leaves Blitz ready, the second
// one (or a Blitz) starts the other's cooldown.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, getAbility } from '../../core/ability.js';
import { PROT } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { faceBody, launch, rimOf, flightTime } from '../../play/shoot.js';
import { protectFinish } from '../../play/finish.js';
import { P } from '../../parity/index.js';
import { ID, PALETTE, SHOT, TELE, TPASS, CONF, AWAKEN, BLITZ, SELF, TRUE, ORDINARY, PLAY, STATUS, RNG } from './config.js';
import { playOf, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim, angleBetween, fwdOf } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, lookDir, leg, stopLeg, stickDir, clampLeg, throwTo, holderNear, watchFinish, followShot, scoreBound, sayScore, dunkNow } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';
import { pickFront } from '../../core/targeting.js';

// the afterimage a teleport leaves where he was (a cosmetic actor: his own snapshot, magenta, fading)
function ghost(ctx, from, dur = 0.4) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: 0.5, tint: PALETTE.main, tintA: 0.6, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}
const aimDir = (ctx) => (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || lookDir(ctx.p);
// a free spot for a teleport: the target pulled back toward `from` until no body stands on it (inside the lines)
function freeSpot(E, p, from, to, margin = TELE.margin) {
  const T0 = E.clampToBounds(to.x, to.y, margin), u = unit(T0.x - from.x, T0.y - from.y), L = D2(T0, from);
  for (let back = 0; back <= L + 1e-9; back += 0.75) {
    const T = { x: T0.x - u.x * back, y: T0.y - u.y * back };
    if (!E.participants().some((q) => q !== p && !q.down && D2(q.pos, T) < 1.6)) return T;
  }
  return { x: from.x, y: from.y };
}
// center court: between the two rims; a one-basket court: AWAKEN.centreMinD from the rim along the court's long axis
function centreOf(p, E) {
  const a = rimOfP(p, E), dh = E.defendHoop?.(p), d = dh ? rimOf(dh) : null;
  if (!a) return at(p);
  if (d && D2(a, d) >= 10) return E.clampToBounds((a.x + d.x) / 2, (a.y + d.y) / 2, 1.5);
  const h = E.attackHoop(p), dir = h?.dir ?? 1;
  return E.clampToBounds(a.x + dir * AWAKEN.centreMinD, a.y, 1.5);
}
// the free teammate he aims at (the aim cone first), else the nearest one; null = none
function pickMate(p, E, pl, dir) {
  let best = null, bs = Infinity;
  for (const q of E.teammatesOf(p)) {
    if (!E.inPlay(q) || q.down || q.ball || pl?.reserve?.of?.(q) || pl?.time?.frozen?.(q)) continue;
    const d = D2(q.pos, p.pos);
    if (d > TPASS.r) continue;
    const a = angleBetween(dir, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y });
    const s = (a <= TPASS.cone ? 0 : 1000) + d;
    if (s < bs) { bs = s; best = q; }
  }
  return best;
}
// the opponent he looks at (Confusion): the nearest standing one in the cone. -> { q } | { why }
// (request 14 F-A: the forgiving front pick - a touch radius, prediction, cones of at least 0.8 rad; the holder is
// still skipped, and named in the refusal)
function lookedAt(p, E, dir) {
  const r = pickFront(p, E, { dir, range: CONF.r, cone: CONF.cone, filter: (q) => !q.ball });
  if (r) return { q: r.q };
  return { why: pickFront(p, E, { dir, range: CONF.r, cone: CONF.cone }) ? CONF.ball : CONF.none };
}
const confused = (q) => (q?.anime?.statuses || []).some((s) => s.id === STATUS.confused);
// the input transform (one per layer, on the gate's forced-input slot): a confused athlete's stick is inverted -
// forward is back, left is right. Keys, the shot aim and menus are untouched; a dash (an engine drive) keeps its own.
const INVERTERS = new WeakMap();
function ensureInverter(L) {
  const list = (L.inputOverrides ||= []);
  let f = INVERTERS.get(L);
  if (!f) {
    f = (q, base) => {
      if (!base || !confused(q) || L.engine.driving?.(q)) return null;
      const d = base.dir, s = base.stick;
      if (!d && !s) return null;
      return { ...base, dir: d ? { x: -d.x, y: -d.y } : d, ...(s ? { stick: { x: -s.x, y: -s.y } } : {}) };
    };
    INVERTERS.set(L, f);
  }
  if (!list.includes(f)) list.push(f);
}
// the C key's 80 s between Self Pass and Blitz (community trivia "Two In One"): the cooldown of the other one starts
// a beat for the match to see a stolen ball change teams (its clear-back rule reads the next frame's possession)
const DECIDE = 0.05;
function startOther(ctx, id) {
  const L = ctx.layer, ab = getAbility(id), st = ab && L.abilities.stateOf(ctx.p, ab);
  if (!st || ctx.borrowed) return;
  st.cdMax = ab.cooldown; st.charges = 0; st.cd = Math.max(st.cd, st.cdMax);
}

// ================================================================ C (ball): ORDINARY SHOT
function rollMake(ctx, chance) {
  const p = ctx.p;
  if (ctx.layer.rng.pending(p, RNG.shot)) { const v = ctx.rngFor(RNG.shot).next(); return v === 'make' || v === true; }
  return ctx.rngFor(RNG.shot).next() < chance;
}
registerAbility({
  id: 'psychic.ordinaryShot', name: 'ORDINARY SHOT', kind: 'base', cooldown: SHOT.cooldown, icon: ICONS.ordinaryShot,
  ai: { cat: 'shot', risk: 0.1, dist: SHOT.maxD },
  desc: 'With the ball: it floats up out of your hand and flies a very high, slow arc - from as far as just past the centre circle. Ability blocks can\'t touch it; a well-timed jump still can.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['lift', SHOT.lift], ['fly', 4.5]],
  commitAt: 'lift', resolveAt: { phase: 'fly', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'a shot that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > SHOT.maxD) return SHOT.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'shot');
    faceBody(p, ang(toRim(p, E)));
    occupy(ctx, [['lift', SHOT.lift]], { protect: PLAY.lift, move: 'locked' });
    // the counter categories: ability blocks refused from the lift to the judgment; the ordinary jump block is not
    protectRun(ctx, SHOT.protect, { dur: SHOT.lift + 4.5, tag: 'shot' });
    // an ordinary jump block reaches the ball while it is still in his hand and on the first part of its rise
    const off = pl.block.addSource(() => {
      if (ctx.phase === 'lift' && p.ball) return [{ ball: p.ball, by: p, kind: 'shot', held: true }];
      if (D.fb && D.tRel != null && ctx.layer.now() - D.tRel <= D.tau * SHOT.blockFlight && !D.fb.heldBy && !D.fb.shot?.judged) return [{ ball: D.fb, by: p, kind: 'shot', held: false }];
      return [];
    });
    ctx.onEnd(off);
    watchFinish(ctx, 'shot');
    ctx.emit('psychic:shot', { stage: 'lift', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'fly');
    if (!p.ball) { D.done = true; ctx.emit('psychic:shot', { stage: D.blocked ? 'blocked' : 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: 'ball lost' }; }
    const hoop = E.attackHoop(p), c = rimOf(hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
    const R = { x: p.pos.x + u.x * 0.4, y: p.pos.y + u.y * 0.4, z: (p.z || 0) + SHOT.relZ };
    const plan = pl.shoot.plan(p, { aim: { x: c.x, y: c.y }, hoop, R, speed: 0 });
    const contest = 1 - (plan?.factors?.contest ?? 0);   // factors.contest is the penalty share (0 = open)
    const chance = Math.max(0, Math.min(1, SHOT.base * contest));
    const make = rollMake(ctx, chance);
    const off = P('shoot.missOff') * (ctx.rngFor(RNG.shot).next() < 0.5 ? 1 : -1);
    const T = make ? { x: c.x, y: c.y, z: c.z } : { x: c.x + u.x * off, y: c.y + u.y * off, z: c.z };
    const Dd = Math.hypot(c.x - R.x, c.y - R.y);
    D.tau = Math.max(SHOT.arcMin, flightTime(Dd) * SHOT.arc);
    const r = launch(pl, p, { R, T, tau: D.tau, hoop, kind: 'ordinaryShot', info: { ability: ctx.ab.id, chance: +chance.toFixed(3), make, missBy: make ? null : 'contest' } });
    if (!r.ok) { D.done = true; ctx.emit('psychic:shot', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: r.reason || 'refused' }; }
    // the flight itself carries the ability-block protection (block.js reads the ball's ctx too)
    try { pl.ball.state().ctx?.protect?.add?.(PROT.BLOCK_ABILITY); } catch { /* (no ctx) */ }
    D.rec = r.rec; D.fb = r.ball || null; D.tRel = ctx.layer.now();
    pl.shoot.track?.(r.rec);
    ctx.emit('psychic:shot', { stage: 'release', at: at(p), ball: D.fb, R, tau: r2(D.tau), D: r2(Dd), chance: r2(chance), pts: r.rec.pts ?? null, eid: D.eid });
    return { ok: true, result: { chance: r2(chance) } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'fly') return;
    if (D.done || D.blocked || followShot(ctx, 'shot')) ctx.next();
  },
});

// ================================================================ C (no ball): TELEPORT
registerAbility({
  id: 'psychic.teleport', name: 'TELEPORT', kind: 'base', cooldown: TELE.cooldown, icon: ICONS.teleport,
  ai: { cat: 'move', risk: 0.05, dist: TELE.dist },
  desc: 'Without the ball: you are instantly 22 ft away, the way you look (or steer).',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['compress', TELE.compress], ['appear', TELE.appear]],
  commitAt: 'compress', resolveAt: { phase: 'appear', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a blink that works alone', followups: 'none' },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'tele');
    D.u = aimDir(ctx);
    occupy(ctx, [['compress', TELE.compress]], { move: 'locked' });
    ctx.emit('psychic:tele', { stage: 'compress', at: at(p), dir: D.u, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    release(ctx, 'appear');
    const from = at(p), T = freeSpot(E, p, from, { x: from.x + D.u.x * TELE.dist, y: from.y + D.u.y * TELE.dist });
    ghost(ctx, from, 0.3);
    E.blink(p, T.x, T.y, { stop: true, face: ang(D.u), margin: TELE.margin });
    ctx.emit('psychic:tele', { stage: 'appear', at: at(p), from, dir: D.u, d: r2(D2(from, p.pos)), eid: D.eid });
    return { ok: true, result: { d: r2(D2(from, p.pos)) } };
  },
});

// ================================================================ V (ball): TELEPORT PASS
registerAbility({
  id: 'psychic.teleportPass', name: 'TELEPORT PASS', kind: 'base', cooldown: TPASS.cooldown, icon: ICONS.teleportPass,
  ai: { cat: 'pass', risk: 0.05, dist: TPASS.r },
  desc: "With the ball: it is in your teammate's hands at once - the one you aim at, else the nearest. Nothing to intercept.",
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', TPASS.gather], ['tail', 0.12]],
  commitAt: 'gather', resolveAt: { phase: 'tail', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'a pass that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!pickMate(p, ctx.engine, pl, aimDir(ctx))) return TPASS.none;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'pass');
    D.q = pickMate(p, ctx.engine, playOf(ctx.layer), aimDir(ctx));
    occupy(ctx, [['gather', TPASS.gather]], { move: 'locked' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('psychic:pass', { stage: 'gather', at: at(p), mate: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'send');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    let q = D.q;
    if (!q || !E.inPlay(q) || q.down || q.ball || pl.reserve?.of?.(q)) q = pickMate(p, E, pl, aimDir(ctx));
    if (!q) { ctx.emit('psychic:pass', { stage: 'none', at: at(p), eid: D.eid }); return { ok: false, reason: TPASS.none }; }
    const from = { x: p.ball.x, y: p.ball.y, z: p.ball.z };
    // one change of hands: the ball is never in the air (nothing can intercept it)
    const r = pl.ball.transfer(p, q, 'handoff', { teammate: true });
    if (!r.ok) { ctx.emit('psychic:pass', { stage: 'refused', at: at(p), mate: q, why: r.reason ?? null, eid: D.eid }); return { ok: false, reason: r.reason || 'refused' }; }
    ctx.emit('psychic:pass', { stage: 'arrive', at: at(q), from, mate: q, eid: D.eid });
    return { ok: true, result: { to: q.name } };
  },
});

// ================================================================ V (no ball): CONFUSION
registerAbility({
  id: 'psychic.confusion', name: 'CONFUSION', kind: 'base', cooldown: CONF.cooldown, icon: ICONS.confusion,
  ai: { cat: 'control', risk: 0.05, dist: CONF.r },
  desc: 'Without the ball: the opponent you look at has his movement inverted for 4 seconds (not the man with the ball).',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['cast', CONF.cast], ['tail', 0.1]],
  commitAt: 'cast', resolveAt: { phase: 'tail', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a debuff that works alone', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const L = lookedAt(ctx.p, ctx.engine, lookDir(ctx.p));
    return L.q ? slotBusy(ctx) : L.why;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'conf');
    D.q = lookedAt(p, ctx.engine, lookDir(p)).q;
    occupy(ctx, [['cast', CONF.cast]], { move: 'locked' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('psychic:conf', { stage: 'cast', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    release(ctx, 'cast');
    if (!q || !E.inPlay(q) || q.down) { ctx.emit('psychic:conf', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'gone' }; }
    if (q.ball) { ctx.emit('psychic:conf', { stage: 'refused', at: at(q), victim: q, why: 'ball', eid: D.eid }); return { ok: false, reason: CONF.ball }; }
    const g = pl.guard?.check?.(q, GUARD_CATS.CONTROL, { attacker: p });
    if (g && g.out !== 'open') { ctx.emit('psychic:conf', { stage: 'refused', at: at(q), victim: q, why: 'protected', eid: D.eid }); return { ok: false, reason: 'protected' }; }
    ensureInverter(ctx.layer);
    const s = ctx.apply(q, { id: STATUS.confused, name: 'CONFUSED', cat: 'debuff', family: STATUS.confused, dur: CONF.dur, show: true, stack: 'replace' });
    if (!s) { ctx.emit('psychic:conf', { stage: 'refused', at: at(q), victim: q, why: 'immune', eid: D.eid }); return { ok: false, reason: 'immune' }; }
    // the gate re-reads his input at once (the rest of this frame obeys)
    try { ctx.layer.gate?.one?.(q); } catch { /* (no gate) */ }
    ctx.emit('psychic:conf', { stage: 'hit', at: at(q), victim: q, dur: CONF.dur, eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
});

// ================================================================ awakened C (no ball): PSYCHIC BLITZ
// (the steal taken: the flight to the rim, or the ball kept when the match wants it cleared first)
function blitzFly(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  if (!p.ball) { ctx.emit('psychic:blitz', { stage: 'lost', at: at(p), eid: D.eid }); return; }
  // the clear-back rule (half court) keeps the ball in his hands - no flight
  const why = notCleared(ctx);
  if (why) { ctx.emit('psychic:blitz', { stage: 'kept', at: at(p), why, eid: D.eid }); return; }
  occupy(ctx, [['fly', BLITZ.flyMax]], { protect: PLAY.blitzFly, move: 'scripted' });
  const F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - BLITZ.to);
  D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(BLITZ.flyMax - 0.05, Math.max(0.1, d / BLITZ.flySpeed)), face: ang(F) });
  D.flying = !!D.leg;
  watchFinish(ctx, 'blitz');
  ctx.emit('psychic:blitz', { stage: 'fly', at: at(p), dir: F, eid: D.eid });
}

registerAbility({
  id: 'psychic.blitz', name: 'PSYCHIC BLITZ', kind: 'awakened', cooldown: BLITZ.cooldown, icon: ICONS.blitz,
  ai: { cat: 'steal', risk: 0.15, dist: BLITZ.dist },
  desc: 'Awakened, without the ball: a fast slide that knocks everyone in your path into the air. Catch the carrier and you take the ball and fly to the rim for the dunk.',
  requires: { ball: 'none', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['slide', BLITZ.dur], ['fly', BLITZ.flyMax], ['finish', 2.4]],
  commitAt: 'slide', resolveAt: { phase: 'slide', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "an awakened move (Psychic's Awakening)" },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'blitz');
    D.u = aimDir(ctx);
    D.hit = new Set();
    occupy(ctx, [['slide', BLITZ.dur]], { move: 'scripted' });
    ctx.emit('psychic:blitz', { stage: 'go', at: at(p), dir: D.u, eid: D.eid });
  },
  resolve(ctx) {
    const D = ctx.data;
    startOther(ctx, 'psychic.selfPass');
    D.leg = leg(ctx, { dir: D.u, dist: clampLeg(ctx, D.u, BLITZ.dist), dur: BLITZ.dur, face: ang(D.u), ball: null });
    return { ok: true };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (ctx.phase === 'slide') {
      for (const q of E.opponentsOf(p)) {
        if (D.hit.has(q) || !E.inPlay(q) || q.down || D2(q.pos, p.pos) > BLITZ.hitR) continue;
        D.hit.add(q);
        const u = unit(q.pos.x - p.pos.x + D.u.x * 0.5, q.pos.y - p.pos.y + D.u.y * 0.5);
        if (q.ball && !p.ball && !D.got) {
          const r = pl.steal.resolveAbility(p, q);
          if (!r.ok) { ctx.emit('psychic:blitz', { stage: 'refused', at: at(q), victim: q, why: r.reason ?? null, eid: D.eid }); continue; }
          D.got = q;
          ctx.emit('psychic:blitz', { stage: 'grab', at: at(q), victim: q, eid: D.eid });
        }
        const g = pl.guard?.check?.(q, GUARD_CATS.DISPLACE, { attacker: p });
        if (g && g.out !== 'open') { ctx.emit('psychic:blitz', { stage: 'refused', at: at(q), victim: q, why: 'protected', eid: D.eid }); continue; }
        const h = pl.ragdoll?.hit?.(q, { by: p, tier: 'heavy', dir: u, to: throwTo(E, q, u, BLITZ.knock), dur: BLITZ.knockDur, seed: q.seed });
        ctx.emit('psychic:blitz', { stage: 'knock', at: at(q), victim: q, dir: u, ok: !!h?.ok, eid: D.eid });
      }
      if (D.got && p.ball) { stopLeg(ctx, 'grab'); ctx.next(); return; }
      if (!('leg' in D)) return;            // (the step runs before the resolve on the first tick: the slide starts there)
      if (!D.leg || D.leg.done) ctx.next();
      return;
    }
    if (ctx.phase === 'fly' && D.wait != null) { if (ctx.layer.now() < D.wait - 1e-9) return; D.wait = null; blitzFly(ctx); }
    if (ctx.phase === 'fly' && (!D.flying || !D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'finish' && (!D.launched || followShot(ctx, 'blitz') || D.blocked)) ctx.next();
  },
  enter: {
    fly(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      stopLeg(ctx); release(ctx, 'fly');
      if (!D.got || !p.ball) { ctx.emit('psychic:blitz', { stage: 'end', at: at(p), n: D.hit.size, eid: D.eid }); return; }
      // the dunk branch waits a beat for the match to see the new possession (its clear-back rule)
      D.wait = ctx.layer.now() + DECIDE;
    },
    finish(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx); release(ctx, 'finish');
      if (!D.flying) return;
      if (!p.ball) { ctx.emit('psychic:blitz', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      // (request 14: the flight's protection carried into the dunk itself)
      const r = dunkNow(ctx, { protect: protectFinish(PLAY.blitzFly.filter((w) => w[2] === 'fly')) });
      D.launched = r.ok;
      ctx.emit('psychic:blitz', { stage: 'launch', at: at(p), ok: r.ok, why: r.why, eid: D.eid });
    },
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ awakened C (ball): SELF PASS
registerAbility({
  id: 'psychic.selfPass', name: 'SELF PASS', kind: 'awakened', cooldown: SELF.cooldown, charges: SELF.charges, icon: ICONS.selfPass,
  ai: { cat: 'move', risk: 0.1, dist: SELF.dist },
  desc: 'Awakened, with the ball: toss it forward and teleport under it to catch your own pass. Two uses.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['toss', SELF.teleT], ['catch', SELF.window], ['tail', 0.1]],
  commitAt: 'toss', resolveAt: { phase: 'toss', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  copy: { ok: false, why: "an awakened move (Psychic's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'self');
    D.u = aimDir(ctx);
    occupy(ctx, [['toss', SELF.teleT]], { move: 'locked' });
    faceBody(p, ang(D.u));
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), L = ctx.layer;
    const st = L.abilities.stateOf(p, ctx.ab);
    if (st && st.charges <= 0) startOther(ctx, 'psychic.blitz');     // the second use starts Blitz's cooldown too
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the toss: up SELF.apex, down to SELF.catchZ, SELF.dist ahead - shortened to stay inside the lines
    const z0 = p.ball.z ?? 4, G = 32.174, vz = Math.sqrt(2 * G * SELF.apex);
    const tc = (vz + Math.sqrt(Math.max(0, vz * vz + 2 * G * (z0 - SELF.catchZ)))) / G;
    const dist = clampLeg(ctx, D.u, SELF.dist), v = dist / tc;
    const S = pl.aerial.selfPass(p, { vel: { vx: D.u.x * v, vy: D.u.y * v, vz }, kind: ctx.ab.id, source: ctx.ab.id, window: SELF.window,
      catch: { zMin: 1.5, zMax: 8.5, r: 3.2, window: SELF.window, delay: SELF.teleT, descending: true },
      allowAbilities: [ctx.ab.id],
      onCatch: (e) => {
        if (ctx.run.done) return;
        D.caught = true;
        ctx.emit('psychic:self', { stage: 'catch', at: { x: e.at.x, y: e.at.y, z: r2(e.at.z) }, eid: D.eid });
        if (ctx.phase === 'catch') ctx.next();
      },
      onMiss: (why) => { D.missed = why; ctx.emit('psychic:self', { stage: 'miss', why, at: at(p), eid: D.eid }); },
    });
    if (!S?.ok) { D.missed = S?.reason || 'no toss'; return { ok: false, reason: D.missed }; }
    D.ball = S.ball;
    ctx.emit('psychic:self', { stage: 'toss', at: at(p), dir: D.u, dist: r2(dist), eid: D.eid });
    return { ok: true };
  },
  enter: {
    // the teleport: under the ball where it comes down to chest height (the engine's own flight, predicted)
    catch(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      release(ctx, 'catch');
      const b = D.ball;
      if (D.missed || !b || b.heldBy || D.caught) return;
      const f = pl.aerial.predictFall({ x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz }, { catchZ: SELF.catchZ });
      const spot = f?.at || { x: b.x, y: b.y };
      const from = at(p), T = E.clampToBounds(spot.x - D.u.x * 0.5, spot.y - D.u.y * 0.5, 1.2);
      ghost(ctx, from, 0.35);
      E.blink(p, T.x, T.y, { stop: true, face: ang(D.u) });
      ctx.emit('psychic:self', { stage: 'tele', at: at(p), from, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'catch' && (D.caught || D.missed)) ctx.next();
  },
});

// ================================================================ awakened B: TRUE POWER
// (the ball taken: the flight to the rim, or the ball kept when the match wants it cleared first)
function trueFly(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  if (!p.ball) { ctx.emit('psychic:true', { stage: 'lost', at: at(p), eid: D.eid }); return; }
  const why = notCleared(ctx);
  if (why) { ctx.emit('psychic:true', { stage: 'kept', at: at(p), why, eid: D.eid }); return; }
  occupy(ctx, [['fly', TRUE.flyMax]], { protect: PLAY.trueFly, move: 'scripted' });
  const F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - TRUE.to);
  D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(TRUE.flyMax - 0.05, Math.max(0.12, d / TRUE.flySpeed)), face: ang(F) });
  D.flying = !!D.leg;
  scoreBound(ctx, 'true', TRUE.pts);
  watchFinish(ctx, 'true');
  ctx.emit('psychic:true', { stage: 'fly', at: at(p), dir: F, eid: D.eid });
}

registerAbility({
  id: 'psychic.truePower', name: 'TRUE POWER', kind: 'awakened', cooldown: 0, uses: TRUE.uses, icon: ICONS.truePower,
  ai: { cat: 'steal', risk: 0.05, dist: TRUE.r },
  desc: 'Once per Awakening, on your attacking half: the enemy carrier close to you is pulled in, the ball taken, and you fly to the rim - three points.',
  requires: { ball: 'none', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['raise', TRUE.raise], ['pull', TRUE.pullMax], ['fly', TRUE.flyMax], ['slam', 2.6]],
  commitAt: 'raise', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Psychic's Awakening)" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    const q = holderNear(p, E, TRUE.r);
    if (!q) return TRUE.close;
    if (rimDist(p, E) > TRUE.sideD) return TRUE.side;
    if (pl.protect.has(q, PROT.BALL)) return 'Ball is on iframes!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'true');
    D.q = holderNear(p, E, TRUE.r);
    occupy(ctx, [['raise', TRUE.raise], ['pull', TRUE.pullMax]], { move: 'locked' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('psychic:true', { stage: 'raise', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    if (!q || !q.ball || !E.inPlay(q) || q.down) { ctx.emit('psychic:true', { stage: 'gone', at: at(p), eid: D.eid }); return { ok: false, reason: 'got away' }; }
    const g = pl.guard?.check?.(q, GUARD_CATS.DISPLACE, { attacker: p });
    if ((g && g.out !== 'open') || pl.protect.has(q, PROT.BALL)) { ctx.emit('psychic:true', { stage: 'refused', at: at(q), victim: q, eid: D.eid }); return { ok: false, reason: 'protected' }; }
    // the carrier and the ball reserved as one; he is pulled (an engine drive) to just in front of Psychic
    const t = pl.reserve.take({ by: p, who: [q], ball: true, kind: ctx.ab.id, dur: TRUE.pullMax + 0.5 });
    if (!t.ok) { ctx.emit('psychic:true', { stage: 'refused', at: at(q), victim: q, why: t.reason, eid: D.eid }); return { ok: false, reason: t.reason || 'reserved' }; }
    D.R = t.R;
    ctx.onEnd(() => { if (D.R && D.R.state === 'live') D.R.end('ability end'); });
    const u = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), d = Math.max(0, D2(p.pos, q.pos) - TRUE.stopAt);
    const to = { x: q.pos.x + u.x * d, y: q.pos.y + u.y * d };
    D.pull = d > 0.2 ? E.drive(q, { to, speed: TRUE.pullSpeed, dist: d, fullCourt: true })?.handle || null : null;
    ctx.emit('psychic:true', { stage: 'pull', at: at(q), victim: q, from: at(p), eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase === 'pull') {
      const q = D.q;
      if (!D.R || D.R.state !== 'live') { D.broken = true; ctx.next(); return; }
      if (!D.pull || D.pull.done || D2(q.pos, p.pos) <= TRUE.stopAt + 0.3) ctx.next();
      return;
    }
    if (ctx.phase === 'fly' && D.wait != null) { if (ctx.layer.now() < D.wait - 1e-9) return; D.wait = null; trueFly(ctx); }
    if (ctx.phase === 'fly' && (!D.flying || !D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'slam') {
      sayScore(ctx, 'true');
      if (!D.launched || D.said || (D.T && D.T.state !== 'open') || followShot(ctx, 'true') || D.blocked) ctx.next();
    }
  },
  enter: {
    fly(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, q = D.q, pl = playOf(ctx.layer);
      release(ctx, 'fly');
      if (D.pull && !D.pull.done) D.pull.stop?.('taken');
      if (D.broken || !D.R || D.R.state !== 'live' || !q?.ball) { ctx.emit('psychic:true', { stage: 'broken', at: at(p), eid: D.eid }); D.R?.state === 'live' && D.R.end('broken'); return; }
      // the ball taken through the reservation (his hands, Psychic's will), then the reservation ends
      const r = D.R.transfer(q, p, 'steal', { force: true });
      D.R.end('taken');
      if (!r?.ok || !p.ball) { ctx.emit('psychic:true', { stage: 'broken', at: at(p), why: r?.reason, eid: D.eid }); return; }
      if (E.inPlay(q) && !q.down) E.freeze(q, 0.8, { by: p, source: ctx.ab.id, id: STATUS.pulled, name: 'PULLED' });
      ctx.emit('psychic:true', { stage: 'take', at: at(p), victim: q, eid: D.eid });
      // the flight waits a beat for the match to see the new possession (its clear-back rule)
      D.wait = ctx.layer.now() + DECIDE;
    },
    slam(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx); release(ctx, 'slam');
      if (!D.flying) return;
      if (!p.ball) { ctx.emit('psychic:true', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      // (request 14: the flight's protection carried into the dunk itself)
      const r = dunkNow(ctx, { protect: protectFinish(PLAY.trueFly.filter((w) => w[2] === 'fly')) });
      D.launched = r.ok;
      ctx.emit('psychic:true', { stage: 'launch', at: at(p), ok: r.ok, why: r.why, eid: D.eid });
      // the victim thrown at the slam (heavy; the dunk's own impact may throw him first: one throw only)
      const q = D.q, E = ctx.engine, pl = playOf(ctx.layer);
      if (r.ok && q && E.inPlay(q) && !q.down && !(pl.ragdoll?.active?.() || []).includes(q)) {
        const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
        pl.ragdoll?.hit?.(q, { by: p, tier: 'heavy', dir: u, to: throwTo(E, q, u, TRUE.knock), dur: TRUE.knockDur, seed: q.seed });
      }
    },
  },
  end(ctx) { stopLeg(ctx); const D = ctx.data; if (D.pull && !D.pull.done) D.pull.stop?.('end'); },
});

// ================================================================ Zone: ORDINARY
registerZone({
  id: 'psychic.ordinary', name: 'ORDINARY', style: ID, dur: ORDINARY.dur,
  blurb: 'Abilities have 15% less cooldown, an extra dribble and faster run speed off the ball.',
  components: [
    { id: 'cooldown', kind: 'general', tag: 'ability', text: '15% shorter ability cooldowns (one-use moves stay one use)' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'One more dribble' },
    { id: 'speed', kind: 'general', tag: 'move', text: 'Faster off the ball' },
  ],
  start(ctx) {
    const p = ctx.p, L = ctx.layer;
    ctx.apply(p, { id: STATUS.zone, name: 'ORDINARY', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.dribble.charges': { add: ORDINARY.dribbles }, 'pp.move.run': { mul: ORDINARY.run } } });
    // the cooldown cut, at each commit of his: a cooldown that just started is 15% shorter (a charge already cooling
    // keeps its timer); an ability with no cooldown (a one-use move) is untouched
    const off = L.bus.on('ability:commit', (e) => {
      if (e.who !== p || !p.anime?.psychicOrdinary) return;
      const st = L.abilities.stateOf(p, e.ab);
      if (!st || !(st.cdMax > 0)) return;
      const was = st.cdMax, cut = was * ORDINARY.cdMul;
      if (Math.abs(st.cd - was) < 1e-6) st.cd = cut;
      st.cdMax = cut;
    });
    if (p.anime) p.anime.psychicOrdinary = { off };
    L.bus.emit('psychic:zone', { who: p, stage: 'on', zone: 'psychic.ordinary', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p;
    p.anime?.psychicOrdinary?.off?.();
    if (p.anime) p.anime.psychicOrdinary = null;
    ctx.layer.status.remove(p, STATUS.zone, 'zone end');
    ctx.layer.bus.emit('psychic:zone', { who: p, stage: 'off', zone: 'psychic.ordinary', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'PSYCHIC', title: 'An Ordinary Life', rarity: 'limited', limited: true,
  desc: 'Telekinesis (Basketball: Zero Psychic): an effortless deep shot, teleports, a pass that skips the air, inverted controls.',
  blurb: 'Ordinary Shot from the centre circle, Teleport off the ball, the Teleport Pass, Confusion; awakened (with the ball, to center court), Self Pass, Psychic Blitz and True Power.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'psychic.ordinaryShot', offBall: 'psychic.teleport' }, a2: { onBall: 'psychic.teleportPass', offBall: 'psychic.confusion' } },
  moves: [['C', 'ORDINARY SHOT (ball) / TELEPORT (no ball)'], ['V', 'TELEPORT PASS (ball) / CONFUSION (no ball)'], ['G', AWAKEN.name], ['C', 'SELF PASS (ball, two uses) / PSYCHIC BLITZ (no ball) (awakened)'], ['B', 'TRUE POWER (awakened, once)'], ['T', 'ORDINARY']],
  zoneInfo: [{ id: 'psychic.ordinary', name: 'ORDINARY', blurb: '15% shorter cooldowns, an extra dribble, faster off the ball.' }],
  zones: ['psychic.ordinary'],
  awakening: {
    id: 'psychic.awaken', name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'psychic.selfPass', offBall: 'psychic.blitz' }, a2: { onBall: 'psychic.teleportPass', offBall: 'psychic.confusion' }, a3: 'psychic.truePower' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) {
      // the limiter breaks and he is at center court (community "Teleports the player to center court") - with the
      // ball, before the cinematic: the cinematic plays there, on him
      const p = ctx.p, E = ctx.engine, from = at(p), C = centreOf(p, E);
      if (playOf(ctx.layer) && E.inPlay?.(p) !== false) {
        const T = freeSpot(E, p, from, C);
        E.blink(p, T.x, T.y, { stop: true, face: ang(toRim(p, E)) });
      }
      ctx.emit('psychic:awaken', { stage: 'start', at: at(p), from });
    },
    end(ctx, why) { ctx.emit('psychic:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
});

export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }, { registerLive }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js'), import('./live.js')]);
  registerLive(anime);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
