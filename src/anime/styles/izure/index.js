// IZURE - dribbling beyond comparison (request 11 §15; docs/anime/izure.md). Gameplay only: registers the Style, its
// abilities and its Zone on import, headless-safe. install(anime) loads the presentation (fx.js, sfx.js, cine.js,
// live.js).
//
//   C  izure.instinct1/2/3  THE INSTINCT CHAIN (one slot, one shared 15 s cooldown). The slot shows the next step:
//                           I   a near-instant protected burst to the side (i-frames, almost no end lag)
//                           II  four short erratic displacements (seeded turns off the intended direction; i-frames)
//                           III a burst, then a localized visual impairment for the opponents near him (their view
//                               only: desaturated and darkened, no flashing)
//                           Each COMPLETED step sets the Awakening meter (I 22%, II 52%, III full); ordinary plays never
//                           move it (awakening.meter 'own'). After III the slot is back on I. 30 s without the next
//                           step: the chain starts again (a full meter stays until it is used).
//   V  izure.fastStep       FAST STEP (no ball): a lightning dash along the stick; opponents in its path are stunned;
//                           never takes the ball
//   V  izure.lastPush       LAST PUSH (ball): 3 s of automatic evasive dribble - a steal attempt in reach meets a
//                           sidestep and the protected dribble (the stealer's ankles break). At the end, once: a corner
//                           shot (in the corner), a 2-point wraparound finish (inside the arc with a defender near), or
//                           a dash (nobody near, or anywhere else)
//   G  SPEED DEMON          the Awakening: the meter the chain built - C Fakeout, V Last Push / Fast Step, B Try Harder
//   C  izure.fakeout        FAKEOUT (awakened, ball): a scripted route - false lateral, reversal (the near defender
//                           is disoriented: stunned), forward threat, backward correction, separation - then a jump shot
//   B  izure.tryHarder      TRY HARDER (awakened, ball, one use): the cinematic - a first step (an afterimage stays),
//                           three cuts past the beaten defender, a protected release that counts THREE (the score is
//                           awarded even on a miss: the cutscene scores)
//   T  izure.tomoware       TOMOWARE: +1 dribble move charge, faster dribble moves, and while he holds the ball the
//                           ability steals and knocks meet a protected dribble (the ordinary steal still works)
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, registerSharedCooldown } from '../../core/ability.js';
import { ACT, EV, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { ID, PALETTE, CHAIN, I1, I2, I3, FAST, LAST, AWAKEN, FAKE, TRY, TOMOWARE, PLAY, STATUS, RNG } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim, whereOf, nearestOpponent } from './court.js';
import { chainOf, stageOf } from './chain.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';

const NEEDS_PLAY = 'needs the play layer';
const INSTINCTS = ['izure.instinct1', 'izure.instinct2', 'izure.instinct3'];
const eidOf = (ctx, move) => `izure.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const ang = (u) => Math.atan2(u.y, u.x);
const rot = (u, a) => ({ x: u.x * Math.cos(a) - u.y * Math.sin(a), y: u.x * Math.sin(a) + u.y * Math.cos(a) });
const perp = (u) => ({ x: -u.y, y: u.x });
function leg(ctx, { dir, dist, dur, face = undefined }) {
  const pl = playOf(ctx.layer), p = ctx.p, ball = p.ball ? 'carry' : undefined;
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / Math.max(1e-6, dur), ball, face, act: slotId(ctx.ab.id) }) : null;
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why = 'stop') { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
function stickDir(ctx) {
  const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null;
}
// a leg that stays on the court: shortened to the bounds
function clampLeg(ctx, dir, dist) {
  const p = ctx.p, E = ctx.engine, T = E.clampToBounds(p.pos.x + dir.x * dist, p.pos.y + dir.y * dist, 1.2);
  return Math.max(0.2, D2(T, p.pos));
}
function followShot(ctx, move) {
  const D = ctx.data, rec = D.rec;
  if (!rec || D.judged || !rec.judged) return false;
  D.judged = true;
  const by = rec.by || ctx.p;
  ctx.emit(`izure:${move}`, { stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(by, ctx.engine) : at(by), pts: rec.matchPts ?? rec.pts ?? null, eid: D.eid });
  return true;
}
function pollJudge(ctx, move, left = 3) {
  const D = ctx.data, E = ctx.engine;
  if (!D.rec || D.judged) return;
  const poll = () => { if (followShot(ctx, move)) return; left -= 0.25; if (left > 0) E.after(0.25, poll); };
  E.after(0.25, poll);
}
function watchRelease(ctx, move, then = null) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  const off = ctx.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who !== p || D.rec) return; D.rec = e.rec || null; then?.(D.rec); ctx.emit(`izure:${move}`, { stage: 'release', at: at(p), D: r2(rimDist(p, E)), pts: e.pts ?? null, eid: D.eid }); });
  const offB = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = e.who || true; ctx.emit(`izure:${move}`, { stage: 'blocked', at: at(p), by: e.who || null, eid: D.eid }); } });
  ctx.onEnd(off); ctx.onEnd(offB);
}

// ================================================================ the Instinct chain (state)
// p.anime.izure = { stage (0 = I next), level (the meter the last step left), last (sim time), n }. Read purely (the
// HUD reads the slot every frame): an expired chain or a meter below the level (drained, reset, spent on the
// Awakening) reads as stage 0; only a completed Instinct writes it.
function advance(ctx, k) {
  const p = ctx.p, L = ctx.layer, c = chainOf(p), rec = p.anime;
  if (!c) return;
  const cur = rec.meter.awaken, target = Math.max(k === 0 && stageOf(p, L) === 0 && cur < 1 ? 0 : cur, CHAIN.level[k]);
  if (!rec.awaken.active && target !== cur) L.meters.add(p, 'awaken', target - cur);
  c.stage = (k + 1) % 3; c.level = rec.meter.awaken; c.last = L.now(); c.n++;
  const t = c.last, n = c.n;
  // the chain expires: a meter short of full goes back to nothing (a full one waits for the Awakening)
  if (c.level < 1) ctx.engine.after(CHAIN.expire, () => {
    if (p.anime !== rec || rec.izure !== c || c.n !== n || c.last !== t || rec.awaken.active || c.level >= 1) return;
    if (rec.meter.awaken > 0 && rec.meter.awaken <= c.level + 1e-9) L.meters.drain(p, 'awaken', rec.meter.awaken, { by: p, source: 'izure.chain' });
    c.stage = 0; c.level = 0;
    ctx.layer.bus.emit('izure:chain', { who: p, stage: 'expire', at: at(p) });
  });
  ctx.emit('izure:chain', { stage: 'step', step: k + 1, next: c.stage + 1, meter: r2(rec.meter.awaken), at: at(p) });
}
registerSharedCooldown({ id: 'izure.instinct', abilities: INSTINCTS });

// the burst direction: the stick, else to the side away from the nearest defender, leaning at the rim
function burstDir(ctx) {
  const p = ctx.p, E = ctx.engine, s = stickDir(ctx);
  if (s) return s;
  const F = toRim(p, E), S = perp(F), n = nearestOpponent(p, E, 14);
  const side = n ? -(Math.sign((n.q.pos.x - p.pos.x) * S.x + (n.q.pos.y - p.pos.y) * S.y) || 1) : 1;
  return unit(S.x * side * 0.85 + F.x * 0.5, S.y * side * 0.85 + F.y * 0.5);
}
function instinctCheck(ctx, k) {
  const p = ctx.p;
  if (!playOf(ctx.layer)) return NEEDS_PLAY;
  if (!p.ball) return CHAIN.noBall;
  if (p.move && !p.move.dribble) return 'busy';
  if (stageOf(p, ctx.layer) !== k) return 'not this step';
  return slotBusy(ctx);
}

registerAbility({
  id: 'izure.instinct1', name: 'INSTINCT I', kind: 'base', cooldown: CHAIN.cooldown, icon: ICONS.instinct1,
  ai: { cat: 'dribble', risk: 0.1, dist: 10 },
  desc: 'A near-instant protected burst. Starts the Instinct chain (the Awakening meter).',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['cut', I1.cut], ['tail', I1.tail]],
  commitAt: 'cut', resolveAt: { phase: 'cut', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "a step of Izure's own Instinct chain (its meter is Izure's Awakening)" },
  check(ctx) { return instinctCheck(ctx, 0); },
  start(ctx) {
    const D = ctx.data;
    D.eid = eidOf(ctx, 'instinct1'); D.dir = burstDir(ctx);
    occupy(ctx, [['cut', I1.cut]], { protect: PLAY.i1, move: 'scripted' });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!p.ball) return { ok: false, reason: CHAIN.noBall };
    const from = at(p);
    D.leg = leg(ctx, { dir: D.dir, dist: clampLeg(ctx, D.dir, I1.dist), dur: I1.cut });
    advance(ctx, 0);
    ctx.emit('izure:instinct1', { stage: 'cut', at: from, dir: D.dir, eid: D.eid });
    return { ok: true };
  },
  enter: { tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.free(); ctx.emit('izure:instinct1', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); } },
  end(ctx) { stopLeg(ctx); },
});

registerAbility({
  id: 'izure.instinct2', name: 'INSTINCT II', kind: 'base', cooldown: CHAIN.cooldown, icon: ICONS.instinct2,
  ai: { cat: 'dribble', risk: 0.15, dist: 12 },
  desc: 'Four short erratic displacements with the ball (the turns are unpredictable). The chain\'s second step.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['blur', I2.segs * I2.seg], ['tail', I2.tail]],
  commitAt: 'blur', resolveAt: { phase: 'blur', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "a step of Izure's own Instinct chain" },
  check(ctx) { return instinctCheck(ctx, 1); },
  start(ctx) {
    const D = ctx.data, p = ctx.p, E = ctx.engine;
    D.eid = eidOf(ctx, 'instinct2');
    const base = stickDir(ctx) || toRim(p, E), R = ctx.rngFor(RNG.i2);
    let sgn = R.chance(0.5) ? 1 : -1;
    D.segs = [];
    for (let i = 0; i < I2.segs; i++) { D.segs.push(rot(base, sgn * R.range(I2.turn[0], I2.turn[1]))); sgn = -sgn; }
    D.si = -1;
    occupy(ctx, [['blur', I2.segs * I2.seg]], { protect: PLAY.i2, move: 'scripted' });
  },
  resolve(ctx) {
    if (!ctx.p.ball) return { ok: false, reason: CHAIN.noBall };
    advance(ctx, 1);
    return { ok: true };
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p;
    if (ctx.phase !== 'blur') return;
    const i = Math.min(I2.segs - 1, Math.floor(ctx.phaseT / I2.seg + 1e-6));
    if (i !== D.si) {
      D.si = i; stopLeg(ctx);
      const dir = D.segs[i], from = at(p);
      D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, I2.segDist), dur: I2.seg * 0.9 });
      ctx.emit('izure:instinct2', { stage: 'seg', n: i, at: from, dir, eid: D.eid });
    }
  },
  enter: { tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.free(); ctx.emit('izure:instinct2', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); } },
  end(ctx) { stopLeg(ctx); },
});

registerAbility({
  id: 'izure.instinct3', name: 'INSTINCT III', kind: 'base', cooldown: CHAIN.cooldown, icon: ICONS.instinct3,
  ai: { cat: 'dribble', risk: 0.1, dist: I3.blindR },
  desc: 'A burst that briefly blinds the opponents near you. The chain\'s last step: it fills the Awakening meter.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['burst', I3.burst], ['tail', I3.tail]],
  commitAt: 'burst', resolveAt: { phase: 'burst', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "a step of Izure's own Instinct chain" },
  check(ctx) { return instinctCheck(ctx, 2); },
  start(ctx) {
    const D = ctx.data;
    D.eid = eidOf(ctx, 'instinct3'); D.dir = stickDir(ctx) || toRim(ctx.p, ctx.engine);
    occupy(ctx, [['burst', I3.burst]], { protect: PLAY.i3, move: 'scripted' });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, L = ctx.layer;
    if (!p.ball) return { ok: false, reason: CHAIN.noBall };
    const from = at(p);
    D.leg = leg(ctx, { dir: D.dir, dist: clampLeg(ctx, D.dir, I3.dist), dur: I3.burst });
    // the blind: the opponents near him lose their view for a moment (their own screen only)
    const victims = E.opponentsOf(p).filter((q) => E.inPlay(q) && D2(q.pos, p.pos) <= I3.blindR);
    if (victims.length && L.visibility?.effect) {
      L.visibility.effect({ kind: 'desat', amt: I3.blindAmt, dur: I3.blind, observers: victims, by: p, source: ctx.ab.id });
      L.visibility.effect({ kind: 'vignette', amt: I3.blindAmt * 0.8, dur: I3.blind, observers: victims, by: p, source: ctx.ab.id, col: PALETTE.ink });
    }
    advance(ctx, 2);
    ctx.emit('izure:instinct3', { stage: 'burst', at: from, dir: D.dir, victims, r: I3.blindR, eid: D.eid });
    return { ok: true, result: { blinded: victims.length } };
  },
  enter: { tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.free(); ctx.emit('izure:instinct3', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); } },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ V (no ball): FAST STEP
registerAbility({
  id: 'izure.fastStep', name: 'FAST STEP', kind: 'base', cooldown: FAST.cooldown, icon: ICONS.fastStep,
  ai: { cat: 'move', risk: 0.2, dist: FAST.dist },
  desc: 'Without the ball: a lightning dash along your stick. Opponents in the path are stunned; it never takes the ball.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['dash', FAST.dur], ['tail', FAST.tail]],
  commitAt: 'dash', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone: a dash with a swept stun', followups: 'none' },
  check(ctx) { if (!playOf(ctx.layer)) return NEEDS_PLAY; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'fastStep');
    const H = E.holderOf(p);
    D.dir = stickDir(ctx) || (H && !E.sameTeam(H, p) ? unit(H.pos.x - p.pos.x, H.pos.y - p.pos.y) : unit(Math.cos(p.facing || 0), Math.sin(p.facing || 0)));
    D.hit = new Set();
    // his hands are off the ball for the dash (a stunned handler's dribble can fall loose: it is never his by this move)
    D.noCatch = p.noCatch; p.noCatch = 'izure.fastStep';
    ctx.onEnd(() => ctx.engine.after(FAST.hands, () => { if (p.noCatch === 'izure.fastStep') p.noCatch = D.noCatch ?? false; }));
    occupy(ctx, [['dash', FAST.dur]], { move: 'scripted' });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    D.from = at(p);
    D.leg = leg(ctx, { dir: D.dir, dist: clampLeg(ctx, D.dir, FAST.dist), dur: FAST.dur, face: ang(D.dir) });
    ctx.emit('izure:fastStep', { stage: 'dash', at: D.from, dir: D.dir, eid: D.eid });
    return { ok: true };
  },
  // the swept body: an opponent it passes through is stunned (once); the ball is never taken
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase !== 'dash') return;
    for (const q of E.opponentsOf(p)) {
      if (D.hit.has(q) || !E.inPlay(q) || q.down || D2(q.pos, p.pos) > FAST.hitR) continue;
      D.hit.add(q);
      const st = E.stun(q, FAST.stun, { by: p, source: ctx.ab.id, name: 'FAST STEP' });
      ctx.emit('izure:fastStep', { stage: 'hit', at: at(q), victim: q, stunned: !!st, eid: D.eid });
    }
  },
  enter: { tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.free(); ctx.emit('izure:fastStep', { stage: 'end', at: at(ctx.p), from: ctx.data.from, eid: ctx.data.eid }); } },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ V (ball): LAST PUSH
function evade(ctx, q, how) {
  const p = ctx.p, D = ctx.data, now = ctx.layer.now();
  if (!p.ball || !q || ctx.engine.sameTeam(q, p) || D2(q.pos, p.pos) > LAST.reach) return;
  if (D.lastEvade != null && now - D.lastEvade < LAST.every - 1e-9) return;
  D.lastEvade = now; D.evades = (D.evades || 0) + 1;
  const away = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), side = perp(away), s = D.evades % 2 ? 1 : -1;
  const dir = unit(away.x * 0.5 + side.x * s, away.y * 0.5 + side.y * s);
  stopLeg(ctx);
  D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, LAST.evade), dur: LAST.evadeDur });
  // the auto dribble beat him: the stealer's ankles break (the game's "ANKLE BREAKER"; ankle immunity resists it)
  const pl = playOf(ctx.layer), k = pl?.ankle?.trigger?.(q, p, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: { x: -dir.x, y: -dir.y }, source: ctx.ab.id });
  ctx.emit('izure:lastPush', { stage: 'evade', at: at(p), victim: q, how, dir, n: D.evades, ankle: !!k?.ok, eid: D.eid });
}
function lastEnding(p, E) {
  const n = nearestOpponent(p, E, LAST.near);
  if (!n) return 'dash';
  const w = whereOf(p, E), c = rimOfP(p, E);
  if (w?.three && c && Math.abs(p.pos.y - c.y) >= LAST.cornerSide) return 'corner';
  if (w && !w.three && w.D <= LAST.wrapMaxD) return 'wrap';
  return 'dash';
}
registerAbility({
  id: 'izure.lastPush', name: 'LAST PUSH', kind: 'base', cooldown: LAST.cooldown, icon: ICONS.lastPush,
  ai: { cat: 'dribble', risk: 0.1, dist: LAST.near },
  desc: 'With the ball: 3 seconds of automatic evasive dribble (steal attempts break the stealer\'s ankles), then a corner shot, a wraparound finish or a dash.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['auto', LAST.dur], ['end', LAST.follow]],
  commitAt: 'auto', resolveAt: { phase: 'auto', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone: a timed evasive dribble and its own ending', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    return slotBusy(ctx);
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'lastPush');
    ctx.apply(p, { id: STATUS.last, name: 'LAST PUSH', cat: 'buff', family: 'speed', caps: { runSpeed: { mul: LAST.speed }, 'pp.move.ballRun': { mul: LAST.speed } }, dur: LAST.dur, show: true });
    D.src = protectRun(ctx, PLAY.last, { dur: LAST.dur, kind: PROT_KIND.DRIBBLE, tag: 'auto' });
    const offA = ctx.bus.on(EV.ACT_START, (e) => { if (ctx.phase === 'auto' && e.act === ACT.STEAL && e.who) evade(ctx, e.who, 'steal'); });
    const offB = ctx.bus.on('ability:start', (e) => { if (ctx.phase === 'auto' && e.who && e.ab?.ai?.cat === 'steal') evade(ctx, e.who, 'ability'); });
    ctx.onEnd(offA); ctx.onEnd(offB);
    watchRelease(ctx, 'lastPush');
    ctx.free();
    void pl;
    ctx.emit('izure:lastPush', { stage: 'on', at: at(p), eid: D.eid });
    return { ok: true };
  },
  enter: {
    // the ending, decided once from where he is now
    end(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx);
      ctx.layer.status.remove(p, STATUS.last, 'ending');
      if (D.src) pl.protect.closeSource(p, D.src, 'ending');
      if (!p.ball) { D.ending = 'none'; ctx.emit('izure:lastPush', { stage: 'lost', at: at(p), eid: D.eid }); ctx.next(); return; }
      const k = D.ending = lastEnding(p, E), c = rimOfP(p, E), F = toRim(p, E);
      if (k === 'corner') {
        // a step of lateral separation, then the universal jump shot (a three from the corner)
        const n = nearestOpponent(p, E, LAST.near), away = n ? unit(p.pos.x - n.q.pos.x, p.pos.y - n.q.pos.y) : { x: -F.x, y: -F.y };
        const aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
        const r = pl.shoot.begin(p, { aim, hold: true, dir: away });
        D.shot = !!(r?.ok || r?.buffered);
      } else if (k === 'wrap') {
        const n = nearestOpponent(p, E, LAST.near), S = perp(F), side = n ? -(Math.sign((n.q.pos.x - p.pos.x) * S.x + (n.q.pos.y - p.pos.y) * S.y) || 1) : 1;
        D.wrap = [unit(S.x * side + F.x * 0.6, S.y * side + F.y * 0.6), F];
        D.wi = 0;
        D.leg = leg(ctx, { dir: D.wrap[0], dist: clampLeg(ctx, D.wrap[0], LAST.wrapDist), dur: LAST.wrapDur, face: ang(F) });
      } else {
        // the dash: along the stick, else at the rim - bent past a body standing in the lane (he goes by, not through)
        let dir = stickDir(ctx) || F;
        const n = nearestOpponent(p, E, LAST.near);
        if (n) {
          const vx = n.q.pos.x - p.pos.x, vy = n.q.pos.y - p.pos.y, along = vx * dir.x + vy * dir.y, lat = vx * -dir.y + vy * dir.x;
          if (along > 0 && Math.abs(lat) < LAST.lane) {
            const s = lat > 0 ? -1 : 1, c = Math.cos(LAST.bend * s), sn = Math.sin(LAST.bend * s);
            dir = { x: dir.x * c - dir.y * sn, y: dir.x * sn + dir.y * c };
          }
        }
        D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, LAST.dashDist), dur: LAST.dashDur, face: ang(dir) });
      }
      ctx.emit('izure:lastPush', { stage: k, at: at(p), eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (ctx.phase !== 'end') return;
    if (D.ending === 'wrap' && D.wi < 2 && (!D.leg || D.leg.done)) {
      if (!p.ball) { D.wi = 2; return; }
      if (D.wi === 0) {
        D.wi = 1;
        const F = toRim(p, E), d = Math.max(0.5, Math.min(LAST.wrapDist, rimDist(p, E) - 3));
        D.leg = leg(ctx, { dir: F, dist: d, dur: LAST.wrapDur, face: ang(F) });
      } else {
        D.wi = 2;
        const r = pl.finish.begin(p, { kind: pl.finish.kind(p) === 'jump' ? 'layup' : pl.finish.kind(p) });
        D.shot = !!(r?.ok || r?.buffered);
        if (!D.offRim) D.offRim = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && !D.rec) D.rec = e.rec || null; });
        ctx.onEnd(() => D.offRim?.());
        ctx.emit('izure:lastPush', { stage: 'finish', at: at(p), eid: D.eid });
      }
      return;
    }
    if (D.ending === 'dash' && (!D.leg || D.leg.done)) { ctx.next(); return; }
    if (D.rec && followShot(ctx, 'lastPush')) ctx.next();
  },
  end(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx);
    ctx.layer.status.remove(p, STATUS.last, 'end');
    pollJudge(ctx, 'lastPush', LAST.follow);
    ctx.emit('izure:lastPush', { stage: 'off', at: at(p), ending: D.ending || null, eid: D.eid });
  },
});

// ================================================================ awakened C: FAKEOUT
const FAKE_T = FAKE.legs.reduce((s, l) => s + l[3], 0);
registerAbility({
  id: 'izure.fakeout', name: 'FAKEOUT', kind: 'awakened', cooldown: FAKE.cooldown, icon: ICONS.fakeout,
  ai: { cat: 'shot', risk: 0.2, dist: FAKE.range },
  desc: 'Awakened, with the ball: a false step, a reversal that leaves the defender stunned, a forward threat, a step back, and an open jump shot.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['route', FAKE_T], ['shot', FAKE.follow]],
  commitAt: 'route', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'refund',
  copy: { ok: false, why: "an awakened move of Izure's Speed Demon" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!p.ball) return FAKE.noBall;
    if (p.move && !p.move.dribble) return 'busy';
    if (rimDist(p, E) > FAKE.range) return FAKE.tooFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'fakeout');
    D.F = toRim(p, E); D.S = perp(D.F); D.li = -1;
    const n = nearestOpponent(p, E, FAKE.stunR); D.q = n?.q || null;
    // the false lateral goes TOWARD the defender's side (the bait), the reversal away from it
    D.side = D.q ? (Math.sign((D.q.pos.x - p.pos.x) * D.S.x + (D.q.pos.y - p.pos.y) * D.S.y) || 1) : 1;
    occupy(ctx, [['route', FAKE_T]], { protect: PLAY.fake, move: 'scripted' });
    watchRelease(ctx, 'fakeout');
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (ctx.phase === 'route') {
      let t = 0, i = 0;
      for (; i < FAKE.legs.length - 1 && ctx.phaseT >= t + FAKE.legs[i][3] - 1e-9; i++) t += FAKE.legs[i][3];
      if (i !== D.li) {
        D.li = i; stopLeg(ctx);
        const [s, f, dist, dur] = FAKE.legs[i], dir = unit(D.S.x * s * D.side + D.F.x * f, D.S.y * s * D.side + D.F.y * f);
        D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, dist), dur, face: ang(D.F) });
        // the reversal: the defender bit on the false step - disoriented
        if (i === 1 && D.q && E.inPlay(D.q) && !D.q.down && D2(D.q.pos, p.pos) <= FAKE.stunR) {
          const st = E.stun(D.q, FAKE.stun, { by: p, source: ctx.ab.id, name: 'FAKED OUT' });
          ctx.emit('izure:fakeout', { stage: 'bite', at: at(D.q), victim: D.q, stunned: !!st, eid: D.eid });
        }
        ctx.emit('izure:fakeout', { stage: 'leg', n: i, at: at(p), dir, eid: D.eid });
      }
      return;
    }
    if (ctx.phase === 'shot' && D.shot) {
      if (D.rec) { ctx.free(); if (followShot(ctx, 'fakeout')) ctx.next(); return; }
      if (ctx.phaseT > 0.1 && !pl.actions.is(p, ACT.SHOOT)) ctx.next();
    }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    stopLeg(ctx);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    release(ctx, 'shot');
    const c = rimOfP(p, E), aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    faceBody(p, aim);
    ctx.apply(p, { id: STATUS.fakeShot, name: null, cat: 'buff', family: STATUS.fakeShot, caps: { 'pp.shoot.aimAssist': { add: FAKE.assist } }, dur: 1.8, show: false });
    const r = pl.shoot.begin(p, { aim, hold: true });
    if (!r?.ok && !r?.buffered) { ctx.layer.status.remove(p, STATUS.fakeShot, 'no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('izure:fakeout', { stage: 'shot', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
    return { ok: true };
  },
  end(ctx) {
    stopLeg(ctx);
    pollJudge(ctx, 'fakeout', FAKE.follow);
    ctx.emit('izure:fakeout', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid });
  },
});

// ================================================================ awakened B: TRY HARDER
const CUTS_T = TRY.cuts.reduce((s, l) => s + l[3], 0);
registerAbility({
  id: 'izure.tryHarder', name: 'TRY HARDER', kind: 'awakened', cooldown: 0, uses: TRY.uses, icon: ICONS.tryHarder,
  ai: { cat: 'shot', risk: 0.05, dist: TRY.range },
  desc: 'Once per Awakening, with the ball: the cinematic - past the defender in a blur and a release that counts three.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['step', TRY.step], ['cuts', CUTS_T], ['set', TRY.set], ['shot', TRY.follow]],
  commitAt: 'step', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  copy: { ok: false, why: "a once-per-Awakening cinematic of Izure's Speed Demon" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!p.ball) return TRY.noBall;
    if (p.move && !p.move.dribble) return 'busy';
    if (!E.attackHoop(p)) return 'no hoop';
    if (rimDist(p, E) > TRY.range) return TRY.tooFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'tryHarder');
    D.F = toRim(p, E); D.S = perp(D.F); D.ci = -1;
    const n = nearestOpponent(p, E, TRY.defR); D.q = n?.q || null;
    occupy(ctx, [['step', TRY.step], ['cuts', CUTS_T], ['set', TRY.set]], { protect: PLAY.try, move: 'scripted' });
    // the beaten defender holds still through the cinematic
    if (D.q) E.stun(D.q, TRY.stun, { by: p, source: ctx.ab.id, name: 'TOO SLOW' });
    // the transaction: the release counts three, awarded even on a miss (the cutscene scores)
    watchRelease(ctx, 'tryHarder', (rec) => {
      const T = pl.score?.open?.({ by: p, pts: TRY.pts, source: ctx.ab.id, kind: 'tryHarder', onMiss: 'award' });
      if (T && T.state === 'open' && rec) { T.bindShot(rec, { onMiss: 'award' }); D.T = T; }
      if (rec) { rec.pts = TRY.pts; rec.three = true; }
    });
    const from = at(p);
    D.leg = leg(ctx, { dir: D.F, dist: clampLeg(ctx, D.F, TRY.stepDist), dur: TRY.step, face: ang(D.F) });
    ctx.emit('izure:tryHarder', { stage: 'step', at: from, victim: D.q, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase === 'cuts') {
      let t = 0, i = 0;
      for (; i < TRY.cuts.length - 1 && ctx.phaseT >= t + TRY.cuts[i][3] - 1e-9; i++) t += TRY.cuts[i][3];
      if (i !== D.ci) {
        D.ci = i; stopLeg(ctx);
        const [s, f, dist, dur] = TRY.cuts[i], dir = unit(D.S.x * s + D.F.x * f, D.S.y * s + D.F.y * f);
        const from = at(p);
        D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, dist), dur, face: ang(D.F) });
        ctx.emit('izure:tryHarder', { stage: 'cut', n: i, at: from, dir, eid: D.eid });
      }
      return;
    }
    if (ctx.phase === 'shot' && D.rec && D.T && D.T.state !== 'open' && !D.judgedT) {
      D.judgedT = true; ctx.free();
      ctx.emit('izure:tryHarder', { stage: 'three', at: rimOfP(p, E), eid: D.eid });
      ctx.next();
    }
  },
  enter: {
    set(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      stopLeg(ctx);
      D.F = toRim(p, E);
      playOf(ctx.layer).move.script(p, { vx: 0, vy: 0, face: ang(D.F) });
      faceBody(p, ang(D.F));
      ctx.emit('izure:tryHarder', { stage: 'set', at: at(p), eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    pl.move.script(p, null);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    release(ctx, 'shot');
    // the release stays protected from blocks (the cinematic), only for its own short window
    protectRun(ctx, PLAY.try.filter((w) => w[2] === 'set').map((w) => w[0]), { dur: 1.2, kind: PROT_KIND.IFRAME, tag: 'release' });
    const c = rimOfP(p, E), aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    ctx.apply(p, { id: STATUS.fakeShot, name: null, cat: 'buff', family: STATUS.fakeShot, caps: { 'pp.shoot.aimAssist': { add: 0.5 } }, dur: 1.8, show: false });
    const r = pl.shoot.begin(p, { aim, hold: true });
    if (!r?.ok && !r?.buffered) { ctx.layer.status.remove(p, STATUS.fakeShot, 'no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('izure:tryHarder', { stage: 'release', at: at(p), eid: D.eid });
    return { ok: true };
  },
  end(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx);
    playOf(ctx.layer)?.move.script(p, null);
    if (D.T && D.T.state === 'open' && !D.rec) D.T.cancel('no shot');
    ctx.emit('izure:tryHarder', { stage: 'end', at: at(p), eid: D.eid });
  },
});

// ================================================================ (T) Zone TOMOWARE
registerZone({
  id: 'izure.tomoware', name: 'TOMOWARE', style: ID, dur: TOMOWARE.dur,
  blurb: 'Stronger, faster dribbling; ability steals and knocks meet a protected dribble while you hold the ball.',
  components: [
    { id: 'charges', kind: 'general', tag: 'dribble', text: '+1 dribble move charge' },
    { id: 'speed', kind: 'general', tag: 'dribble', text: 'Faster dribble moves' },
    { id: 'guard', kind: 'general', tag: 'defense', text: 'Ability steals and knocks meet a protected dribble while you hold the ball (not the ordinary steal)' },
  ],
  start(ctx) {
    const p = ctx.p;
    ctx.apply(p, { id: STATUS.tomoware, cat: 'buff', family: STATUS.tomoware, caps: { 'pp.dribble.charges': { add: TOMOWARE.charges }, 'pp.dribble.speedMul': { mul: TOMOWARE.speedMul } }, dur: ctx.left, show: false });
    ctx.emit('izure:zone', { stage: 'on', zone: 'izure.tomoware', at: at(p) });
  },
  step(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl || !p.ball) return;
    const now = ctx.layer.now(), Z = (p.anime.izureZone ||= { until: -1, n: 0 });
    if (now < Z.until - TOMOWARE.window / 2) return;
    Z.n++; Z.until = now + TOMOWARE.window;
    for (const cat of PLAY.tomoware) pl.protect.open(p, cat, { dur: TOMOWARE.window, kind: PROT_KIND.DRIBBLE, source: 'izure.tomoware', act: 'izure.tomoware' });
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, STATUS.tomoware, 'zone end');
    playOf(ctx.layer)?.protect.closeSource(p, 'izure.tomoware', 'zone end');
    if (p.anime) p.anime.izureZone = null;
    ctx.layer.bus.emit('izure:zone', { who: p, stage: 'off', zone: 'izure.tomoware', at: at(p) });
  },
});

// ================================================================ the Style
const instinctSlot = (p, layer) => INSTINCTS[stageOf(p, layer)];
registerStyle({
  id: ID, name: 'IZURE', title: 'The Speed Demon', rarity: 'mythic',
  desc: 'Extreme dribbling speed (Basketball: Zero Izure). "A speedster with dribbling beyond comparison, leaving nothing but afterimages behind."',
  blurb: 'The Instinct chain I-II-III builds the Awakening; Fast Step, Last Push, Fakeout and Try Harder.',
  palette: PALETTE,
  passive: null,
  slots: { a1: instinctSlot, a2: { onBall: 'izure.lastPush', offBall: 'izure.fastStep' } },
  moves: [['C', 'INSTINCT I > II > III (ball; builds the Awakening)'], ['V', 'LAST PUSH (ball) / FAST STEP (no ball)'], ['G', AWAKEN.name], ['C', 'FAKEOUT (awakened)'], ['B', 'TRY HARDER (awakened)'], ['T', 'TOMOWARE']],
  zoneInfo: [{ id: 'izure.tomoware', name: 'TOMOWARE', blurb: 'Stronger, faster dribbling; ability steals and knocks meet a protected dribble.' }],
  zones: ['izure.tomoware'],
  awakening: {
    id: 'izure.awaken', name: AWAKEN.name, requires: null, meter: 'own', dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: 'izure.fakeout', a2: { onBall: 'izure.lastPush', offBall: 'izure.fastStep' }, a3: 'izure.tryHarder' }, cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { const c = chainOf(ctx.p); if (c) { c.stage = 0; c.level = 0; } ctx.emit('izure:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('izure:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
export { AI, stageOf };
