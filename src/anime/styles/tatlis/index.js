// TATLIS V2 - the undead (request 11 §19; docs/anime/tatlis.md). V2 only. Every move is a play-layer move (the ball,
// the steals, the throws and the scores are the play layer's); without the play layer each refuses "needs the play
// layer".
//
//   C  tatlis.phantomStep    PHANTOM STEP (ball or not; two uses): a ghost-quick arc around the man in front of him,
//                            ending behind him (steal i-frames through the step; afterimages left on the arc)
//   V  tatlis.soulWalk       SOUL WALK (ball): the defender in front is held a moment; he walks on as a shadow (no
//                            i-frames - he can be stolen from), leaving shadow figures where he was
//   V  tatlis.soulCatch      SOUL CATCH (no ball): a lunge at the close carrier, a choke and the steal (every
//                            protection honoured), the victim thrown; each steal fills a third of the Stare Down bar
//   V  tatlis.stareDown      STARE DOWN (the bar full: V until used): the screen goes black and white, one key prompt
//                            (play.challenge QTE). Off the ball: the carrier is stared still and the ball taken. With
//                            the ball: the half-court dunk (only from his own half). A missed prompt: MISS, the bar spent
//   G  KING OF THE UNDEAD    the Awakening (without the ball)
//   C  tatlis.deathPainting  DEATH PAINTING (awakened, no ball; once): he vanishes, appears behind the close carrier
//                            on his own side of the court and forces him to throw it into Tatlis's basket - three
//                            points for Tatlis's team, through one score transaction
//   B  tatlis.scream         SCREAM (awakened, no ball; once): every enemy within 40 ft thrown back, the ball shaken loose
//   B  tatlis.deadlyDistance DEADLY DISTANCE (awakened, ball; once): from up to half court the ball passes through the
//                            dark into the rim - three points, one score transaction
//   T  tatlis.death          DEATH: can't be ankle-broken, faster without the ball, faster steals, a dribble burst
//                            after each steal of his
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { faceBody } from '../../play/shoot.js';
import { ID, PALETTE, PHANTOM, SOULWALK, SOULCATCH, STARE, AWAKEN, PAINT, SCREAM, DEADLY, DEATH, PLAY, STATUS } from './config.js';
import { playOf, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, rimOfP, rimDist, toRim, opponentInFront, fwdOf } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, perp, leg, stopLeg, clampLeg, throwTo, holderNear, watchFinish, followShot, dunkNow, scriptedBasket, stickDir } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy, dashPlan, dashInto } from '../../core/moves.js';

// the way he means to go: the stick (intent / the gate), else his facing
const aimOfCtx = (ctx) => { const d = ctx.intent?.dir; return d && (d.x || d.y) ? unit(d.x, d.y) : stickDir(ctx) || fwdOf(ctx.p.bodyFacing ?? ctx.p.facing ?? 0); };
// the man in front: along his facing, else along the rim line
function manInFront(p, E, r) {
  const f = fwdOf(p.bodyFacing ?? p.facing ?? 0);
  return (opponentInFront(p, E, f, { range: r, cone: PHANTOM.cone }) || opponentInFront(p, E, toRim(p, E), { range: r, cone: PHANTOM.cone }))?.q || null;
}
// a shadow figure where he stands (a cosmetic actor: his own snapshot, near-black with a violet edge, fading)
function shade(ctx, from, dur = 0.5) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: 0.55, tint: PALETTE.ink, tintA: 0.8, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}
const teamOf = (pl, p) => { const m = pl?.match?.current?.(); const t = m?.teamOf ? m.teamOf(p) : -1; return t === 0 || t === 1 ? t : null; };
// his own half (the half of the basket he attacks); a half court has one basket: anywhere inside 47 ft of it
function ownHalf(p, E) {
  const a = rimOfP(p, E), dh = E.defendHoop?.(p), d = dh ? { x: dh.x, y: dh.y } : null;
  const dA = D2(p.pos, a);
  if (!d || D2(a, d) < 10) return dA <= 47;
  return dA <= D2(p.pos, d);
}
// the Stare Down bar (0..need), and V turned into STARE DOWN when it is full (until used)
const stareOf = (p) => p?.anime?.tatlisStare ?? 0;
function addStare(ctx) {
  const p = ctx.p, L = ctx.layer, n = Math.min(SOULCATCH.need, stareOf(p) + 1);
  if (p.anime) p.anime.tatlisStare = n;
  L.bus.emit('tatlis:stare', { who: p, stage: 'bar', n, of: SOULCATCH.need, at: at(p) });
  if (n >= SOULCATCH.need && !ctx.borrowed) L.abilities.override(p, 'a2', 'tatlis.stareDown', { window: Infinity, uses: 1, consumeAt: 'end', keepOnAwaken: true, tag: 'tatlis.stare' });
}

// ================================================================ C (both): PHANTOM STEP
registerAbility({
  id: 'tatlis.phantomStep', name: 'PHANTOM STEP', kind: 'base', cooldown: PHANTOM.cooldown, charges: PHANTOM.charges, icon: ICONS.phantomStep,
  ai: { cat: 'move', risk: 0.15, dist: PHANTOM.r },
  desc: 'With or without the ball: a ghost-quick arc around the man in front of you, ending behind him (nobody there: the ghost step goes along your aim). Two uses.',
  requires: { ball: 'any', airborne: false },
  target: { kind: 'none' },
  phases: [['step', PHANTOM.dur], ['tail', 0.08]],
  commitAt: 'step', resolveAt: { phase: 'step', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'a step that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    // (request 14 §16 F-C: a directional move - nobody in front is no refusal; the ghost step goes into the open)
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, q = manInFront(p, E, PHANTOM.r);
    D.eid = eidOf(ctx, 'phantom');
    D.q = q;
    if (!q) {
      D.plan = dashPlan(p, E, { dir: aimOfCtx(ctx), dist: PHANTOM.open });
      occupy(ctx, [['step', PHANTOM.dur]], { protect: PLAY.phantom, move: 'scripted' });
      ctx.emit('tatlis:phantom', { stage: 'go', at: at(p), victim: null, eid: D.eid, open: true });
      return;
    }
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), S = perp(u), F = toRim(p, E);
    // the side: the one toward the rim line's open side (deterministic); the arc bends out there and closes behind him
    const s = Math.sign(S.x * F.x + S.y * F.y) || 1;
    D.mid = E.clampToBounds(q.pos.x + S.x * s * PHANTOM.side, q.pos.y + S.y * s * PHANTOM.side, 1.2);
    D.end = E.clampToBounds(q.pos.x + u.x * PHANTOM.behind + S.x * s * 0.8, q.pos.y + u.y * PHANTOM.behind + S.y * s * 0.8, 1.2);
    occupy(ctx, [['step', PHANTOM.dur]], { protect: PLAY.phantom, move: 'scripted' });
    ctx.emit('tatlis:phantom', { stage: 'go', at: at(p), victim: q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    shade(ctx, at(p));
    if (D.plan) {
      // (the open ghost step: straight along the aim; a man met on the way is the one stepped past)
      D.dash = dashInto(ctx, D.plan, { dur: PHANTOM.dur, face: ang(D.plan.dir), onMeet: (m) => { D.q = m; } });
      D.leg = D.dash.handle;
      return { ok: true, result: { victim: null, open: true } };
    }
    const u = unit(D.mid.x - p.pos.x, D.mid.y - p.pos.y);
    D.leg = leg(ctx, { dir: u, dist: Math.max(0.3, D2(D.mid, p.pos)), dur: PHANTOM.dur / 2, face: ang(u) });
    D.legN = 1;
    return { ok: true, result: { victim: D.q?.name } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (D.plan) {
      if (ctx.phase !== 'step' || !D.dash) return;
      D.dash.step();
      if (D.dash.done) { shade(ctx, at(p)); ctx.next(); }
      return;
    }
    if (ctx.phase !== 'step' || !D.leg?.done) return;
    if (D.legN === 1) {
      D.legN = 2;
      shade(ctx, at(p));
      const u = unit(D.end.x - p.pos.x, D.end.y - p.pos.y);
      D.leg = leg(ctx, { dir: u, dist: Math.max(0.3, D2(D.end, p.pos)), dur: PHANTOM.dur / 2, face: ang(toRim(p, ctx.engine)) });
      if (!D.leg) ctx.next();
      return;
    }
    ctx.next();
  },
  enter: { tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.emit('tatlis:phantom', { stage: 'end', at: at(ctx.p), victim: ctx.data.q, eid: ctx.data.eid }); } },
  end(ctx, why) {
    // (an open ghost step that stepped past nobody: the whiff rule)
    if (ctx.data.plan && !ctx.data.q && why === 'done') ctx.whiff('nobody met');
    stopLeg(ctx);
  },
});

// ================================================================ V (ball): SOUL WALK
registerAbility({
  id: 'tatlis.soulWalk', name: 'SOUL WALK', kind: 'base', cooldown: SOULWALK.cooldown, icon: ICONS.soulWalk,
  ai: { cat: 'move', risk: 0.25, dist: SOULWALK.r },
  desc: 'With the ball: the defender in front of you is held a moment and you walk on as a shadow (nobody in front: you walk on all the same). No i-frames: you can still be stolen from.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['cast', 0.12], ['walk', SOULWALK.dur]],
  commitAt: 'cast', resolveAt: { phase: 'walk', at: 0 },
  freeFrom: 'walk',
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'works alone', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    // (request 14 §16 F-C: the walk is the move; the hold applies only to a defender in front - none is no refusal)
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'walk');
    D.q = manInFront(p, ctx.engine, SOULWALK.r);
    occupy(ctx, [['cast', 0.12]], { move: 'locked' });
    ctx.emit('tatlis:walk', { stage: 'cast', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    // (the cast is over: the defender in front now - the one picked at the press, else one who stepped in)
    const q = D.q && E.inPlay(D.q) && !D.q.down ? D.q : manInFront(p, E, SOULWALK.r);
    D.q = q;
    release(ctx, 'walk');
    if (q && E.inPlay(q) && !q.down) E.freeze(q, SOULWALK.hold, { by: p, source: ctx.ab.id, id: STATUS.held, name: 'SOUL WALK' });
    ctx.apply(p, { id: STATUS.walk, name: null, cat: 'buff', family: STATUS.walk, show: false, dur: SOULWALK.dur, caps: { 'pp.move.ballRun': { mul: SOULWALK.speed }, 'pp.move.run': { mul: SOULWALK.speed } } });
    ctx.onEnd(() => ctx.layer.status.remove(p, STATUS.walk, 'end'));
    if (pl.forms?.set(p, { id: STATUS.walk, source: ctx.ab.id, by: p, dur: SOULWALK.dur, look: { tint: PALETTE.ink, tintA: 0.6, outline: PALETTE.main } })) ctx.onEnd(() => playOf(ctx.layer)?.forms?.end(p, STATUS.walk, 'move end'));
    D.next = ctx.layer.now();
    ctx.emit('tatlis:walk', { stage: 'walk', at: at(p), victim: q, eid: D.eid });
    if (!q) ctx.whiff('nobody met');           // (the walk goes on; nobody held: the whiff rule)
    return { ok: true, result: { held: q?.name ?? null } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, t = ctx.layer.now();
    if (ctx.phase !== 'walk') return;
    if (!p.ball && ctx.phaseT > 0.3) { ctx.next(); return; }
    if (t >= D.next - 1e-9) { D.next = t + SOULWALK.every; shade(ctx, at(p), 0.7); }
  },
  end(ctx) { ctx.emit('tatlis:walk', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); },
});

// ================================================================ V (no ball): SOUL CATCH
registerAbility({
  id: 'tatlis.soulCatch', name: 'SOUL CATCH', kind: 'base', cooldown: SOULCATCH.cooldown, icon: ICONS.soulCatch,
  ai: { cat: 'steal', risk: 0.2, dist: SOULCATCH.r },
  desc: 'Off the ball: a lunge at the close carrier, a choke, the steal - and he is thrown. Each steal fills a third of the Stare Down bar.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['lunge', SOULCATCH.dash], ['choke', SOULCATCH.choke], ['tail', 0.15]],
  commitAt: 'lunge', resolveAt: { phase: 'choke', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a steal that works alone (the bar stays the owner\'s)', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!holderNear(ctx.p, ctx.engine, SOULCATCH.r)) return SOULCATCH.close;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, q = holderNear(p, E, SOULCATCH.r);
    D.eid = eidOf(ctx, 'catch');
    D.q = q;
    occupy(ctx, [['lunge', SOULCATCH.dash]], { move: 'scripted' });
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = Math.max(0.2, D2(q.pos, p.pos) - 1.3);
    D.leg = leg(ctx, { dir: u, dist: clampLeg(ctx, u, d), dur: SOULCATCH.dash, face: ang(u) });
    ctx.emit('tatlis:catch', { stage: 'lunge', at: at(p), victim: q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    stopLeg(ctx); release(ctx, 'choke');
    if (!q || !q.ball || !E.inPlay(q) || q.down) { ctx.emit('tatlis:catch', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'got away' }; }
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    const r = pl.steal.resolveAbility(p, q);
    if (!r.ok) { ctx.emit('tatlis:catch', { stage: 'refused', at: at(q), victim: q, why: r.reason ?? null, eid: D.eid }); return { ok: false, reason: r.reason || 'protected' }; }
    ctx.emit('tatlis:catch', { stage: 'steal', at: at(q), victim: q, eid: D.eid });
    D.stole = true;
    addStare(ctx);
    return { ok: true, result: { victim: q.name } };
  },
  enter: {
    tail(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
      if (!D.stole || !q || !E.inPlay(q) || q.down) return;
      // the throw: the choked victim flung away from him
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      const h = pl.ragdoll?.hit?.(q, { by: p, tier: 'heavy', dir: u, to: throwTo(E, q, u, SOULCATCH.throw), dur: SOULCATCH.throwDur, seed: q.seed });
      ctx.emit('tatlis:catch', { stage: 'throw', at: at(q), victim: q, dir: u, ok: !!h?.ok, eid: D.eid });
    },
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ V (the bar full): STARE DOWN (the QTE)
registerAbility({
  id: 'tatlis.stareDown', name: 'STARE DOWN', kind: 'base', cooldown: 0, icon: ICONS.stareDown,
  ai: { cat: 'steal', risk: 0.2, dist: STARE.r },
  desc: 'When the bar is full: the screen goes black and white and one key prompt shows. Off the ball the carrier is stared still and robbed; with it, the half-court dunk. Miss it: the bar is spent.',
  requires: { ball: 'any', airborne: false },
  target: { kind: 'none' },
  phases: [['qte', STARE.beatAt + STARE.late + 0.5], ['drive', 1.0], ['finish', 2.4]],
  commitAt: 'qte', resolveAt: { phase: 'qte', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "fed by Soul Catch's bar" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (stareOf(p) < SOULCATCH.need) return 'bar not full';
    if (p.ball) {
      if (moveBusy(p)) return 'busy';
      if (!ownHalf(p, E)) return STARE.half;
      return notCleared(ctx) || slotBusy(ctx);
    }
    if (!holderNear(p, E, STARE.r)) return STARE.close;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'stare');
    D.mode = p.ball ? 'dunk' : 'steal';
    D.q = D.mode === 'steal' ? holderNear(p, E, STARE.r) : null;
    // the bar is spent the moment the stare begins (hit or miss)
    if (p.anime) p.anime.tatlisStare = 0;
    ctx.layer.bus.emit('tatlis:stare', { who: p, stage: 'bar', n: 0, of: SOULCATCH.need, at: at(p) });
    occupy(ctx, [['qte', STARE.beatAt + STARE.late + 0.5]], { protect: D.mode === 'dunk' ? PLAY.stare.map(([c, k]) => [c, k, 'qte']) : [], move: 'locked' });
    // the prompt: one WASD key, seeded per use; the screen goes black and white for him (and the one he stares at)
    const k = ctx.rngFor('tatlis.stare.key').pick(STARE.keys);
    D.key = k;
    const obs = D.q ? [p, D.q] : [p];
    D.vis = ctx.layer.visibility?.effect?.({ observers: obs, by: p, kind: 'desat', dur: STARE.beatAt + STARE.late + 0.3, source: ctx.ab.id });
    ctx.onEnd(() => D.vis?.end?.('ability end'));
    D.C = pl.challenge.open({ kind: 'qte', by: p, source: ctx.ab.id, who: [p], beats: [{ at: STARE.beatAt, key: k, early: STARE.early, late: STARE.late }], ai: STARE.ai, aiHit: STARE.aiHit,
      onEnd: (C, res) => { D.qte = res?.outcome || 'fail'; } });
    if (!D.C) D.qte = 'fail';
    ctx.onEnd(() => { if (D.C && D.C.state === 'open') D.C.cancel('ability end'); });
    ctx.emit('tatlis:stare', { stage: 'prompt', at: at(p), key: k, mode: D.mode, victim: D.q, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'qte') {
      if (!D.qte) return;
      const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
      release(ctx, 'qte');
      D.vis?.end?.('qte');
      if (D.qte !== 'success') { D.failed = true; ctx.emit('tatlis:stare', { stage: 'miss', at: at(p), eid: D.eid }); ctx.next(); return; }
      ctx.emit('tatlis:stare', { stage: 'hit', at: at(p), mode: D.mode, eid: D.eid });
      if (D.mode === 'steal') {
        const q = D.q;
        if (!q || !q.ball || !E.inPlay(q) || q.down) { D.failed = true; ctx.emit('tatlis:stare', { stage: 'gone', at: at(p), eid: D.eid }); ctx.next(); return; }
        // stared still: he can't move; Tatlis is in front of him and takes it (the fake's i-frames don't save him;
        // dribble frames and PROT.BALL still do)
        const c = rimOfP(q, E), u = unit(c.x - q.pos.x, c.y - q.pos.y), T = E.clampToBounds(q.pos.x + u.x * 1.6, q.pos.y + u.y * 1.6, 1.2);
        shade(ctx, at(p));
        E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(q.pos.y - T.y, q.pos.x - T.x) });
        E.freeze(q, STARE.freeze, { by: p, source: ctx.ab.id, id: STATUS.stare, name: 'STARED DOWN' });
        const r = pl.steal.resolveAbility(p, q, { pierce: [PROT_KIND.IFRAME] });
        ctx.emit('tatlis:stare', { stage: r.ok ? 'steal' : 'refused', at: at(q), victim: q, why: r.reason ?? null, eid: D.eid });
        D.failed = true;           // (no drive, no finish)
        ctx.next();
        return;
      }
      ctx.next();
      return;
    }
    if (ctx.phase === 'drive' && (D.failed || !D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'finish' && (D.failed || !D.launched || followShot(ctx, 'stare') || D.blocked)) ctx.next();
  },
  enter: {
    drive(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      if (D.failed) return;
      // the half-court dunk: the flight in (steal i-frames through it), then the real dunk
      occupy(ctx, [['drive', 1.0]], { protect: PLAY.stare, move: 'scripted' });
      shade(ctx, at(p));
      const F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - STARE.to);
      D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(0.95, Math.max(0.08, d / STARE.dunkSpeed)), face: ang(F) });
      watchFinish(ctx, 'stare');
      ctx.emit('tatlis:stare', { stage: 'drive', at: at(p), dir: F, eid: D.eid });
    },
    finish(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx); release(ctx, 'finish');
      if (D.failed) return;
      if (!p.ball) { D.launched = false; ctx.emit('tatlis:stare', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      const r = dunkNow(ctx);
      D.launched = r.ok;
      ctx.emit('tatlis:stare', { stage: 'launch', at: at(p), ok: r.ok, why: r.why, eid: D.eid });
    },
  },
  end(ctx) { stopLeg(ctx); ctx.data.vis?.end?.('end'); },
});

// ================================================================ awakened C (no ball): DEATH PAINTING
registerAbility({
  id: 'tatlis.deathPainting', name: 'DEATH PAINTING', kind: 'awakened', cooldown: 0, uses: PAINT.uses, icon: ICONS.deathPainting,
  ai: { cat: 'steal', risk: 0.05, dist: PAINT.r },
  desc: "Once per Awakening, on your side of the court: you vanish, appear behind the close carrier and make him throw it into your basket - three points for your team.",
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['vanish', PAINT.vanish], ['grip', PAINT.grip], ['flight', 2.6]],
  commitAt: 'vanish', resolveAt: { phase: 'grip', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Tatlis's Awakening)" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    const q = holderNear(p, E, PAINT.r);
    if (!q) return PAINT.close;
    if (pl.protect.has(q, PROT.BALL)) return PAINT.iframes;
    if (!defSide(p, E)) return PAINT.side;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'paint');
    D.q = holderNear(p, E, PAINT.r);
    occupy(ctx, [['vanish', PAINT.vanish], ['grip', PAINT.grip]], { move: 'locked' });
    const pl = playOf(ctx.layer);
    if (pl.forms?.set(p, { id: 'tatlis.vanish', source: ctx.ab.id, by: p, dur: PAINT.vanish, look: { alpha: 0.15, tint: PALETTE.ink, tintA: 0.8 } })) ctx.onEnd(() => playOf(ctx.layer)?.forms?.end(p, 'tatlis.vanish', 'end'));
    ctx.emit('tatlis:paint', { stage: 'vanish', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    if (!q || !q.ball || !E.inPlay(q) || q.down) { ctx.emit('tatlis:paint', { stage: 'gone', at: at(p), eid: D.eid }); return { ok: false, reason: 'got away' }; }
    if (pl.protect.has(q, PROT.BALL)) { ctx.emit('tatlis:paint', { stage: 'refused', at: at(q), why: 'iframes', eid: D.eid }); return { ok: false, reason: PAINT.iframes }; }
    // behind him: on the side away from the basket he is made to shoot at
    const hoop = E.attackHoop(p), c = rimOfP(p, E), u = unit(c.x - q.pos.x, c.y - q.pos.y);
    const B = E.clampToBounds(q.pos.x - u.x * PAINT.behind, q.pos.y - u.y * PAINT.behind, 1.2);
    shade(ctx, at(p));
    E.blink(p, B.x, B.y, { stop: true, face: ang(u) });
    // the forced action: the carrier and the ball reserved as one; he is turned to Tatlis's basket and held
    const t = pl.reserve.take({ by: p, who: [q], ball: true, kind: ctx.ab.id, dur: PAINT.grip + 3 });
    if (!t.ok) { ctx.emit('tatlis:paint', { stage: 'refused', at: at(q), why: t.reason, eid: D.eid }); return { ok: false, reason: t.reason || 'reserved' }; }
    D.R = t.R; D.hoop = hoop;
    t.R.steer(q, () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false }));
    faceBody(q, ang(u));
    ctx.onEnd(() => { if (D.R && D.R.state === 'live') D.R.end('ability end'); });
    ctx.emit('tatlis:paint', { stage: 'grip', at: at(q), victim: q, eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
  enter: {
    flight(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, q = D.q, pl = playOf(ctx.layer);
      release(ctx, 'flight');
      if (!D.R || D.R.state !== 'live' || !q?.ball) { D.done = true; ctx.emit('tatlis:paint', { stage: 'broken', at: at(p), eid: D.eid }); return; }
      // the throw (his hands, Tatlis's will): the ball leaves him toward Tatlis's basket, then flies its scripted arc
      const c = rimOfP(p, E), u = unit(c.x - q.pos.x, c.y - q.pos.y);
      const r = D.R.release(q, 'toss', { vel: { vx: u.x * 8, vy: u.y * 8, vz: 10 } });
      D.R.end('thrown');
      if (!r?.ok || !r.ball) { D.done = true; ctx.emit('tatlis:paint', { stage: 'broken', at: at(p), why: r?.reason, eid: D.eid }); return; }
      const dist = D2(q.pos, c), T = Math.max(0.9, Math.min(2.2, dist / PAINT.arcK + 0.6));
      D.F = scriptedBasket(ctx, { ball: r.ball, hoop: D.hoop, T, apexZ: PAINT.apex, pts: PAINT.pts, team: teamOf(pl, p), holdBy: p, by: p, move: 'paint', eid: D.eid });
      if (E.inPlay(q) && !q.down) E.freeze(q, PAINT.after, { by: p, source: ctx.ab.id, id: STATUS.held, name: 'PAINTED' });
      ctx.emit('tatlis:paint', { stage: 'throw', at: at(q), victim: q, T, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'flight') return;
    if (D.done || !D.F) { ctx.next(); return; }
    const s = D.F.step();
    if (s !== 'flying') ctx.next();
  },
});
// on his own side of the court: the half of the basket he defends (a half court: anywhere)
function defSide(p, E) {
  const a = rimOfP(p, E), dh = E.defendHoop?.(p);
  if (!dh || D2(a, dh) < 10) return true;
  return D2(p.pos, dh) <= D2(p.pos, a);
}

// ================================================================ awakened B (no ball): SCREAM
registerAbility({
  id: 'tatlis.scream', name: 'SCREAM', kind: 'awakened', cooldown: 0, uses: SCREAM.uses, icon: ICONS.scream,
  ai: { cat: 'control', risk: 0.05, dist: SCREAM.r },
  desc: 'Once per Awakening, off the ball: a scream that throws back every enemy within 40 ft and shakes the ball loose.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['wind', SCREAM.wind], ['scream', 0.4]],
  commitAt: 'wind', resolveAt: { phase: 'scream', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: false, why: "an awakened one-use move (Tatlis's Awakening)" },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const E = ctx.engine, p = ctx.p;
    if (!E.opponentsOf(p).some((q) => E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= SCREAM.r)) return 'Nobody in range!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'scream');
    occupy(ctx, [['wind', SCREAM.wind], ['scream', 0.4]], { move: 'locked' });
    ctx.emit('tatlis:scream', { stage: 'wind', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const hit = [];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > SCREAM.r) continue;
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      // the ball shaken loose (a protected ball - PROT.BALL - stays)
      if (q.ball && !pl.protect.has(q, PROT.BALL)) pl.ball.loose(q, { by: p, why: 'scream', vel: { vx: u.x * 4, vy: u.y * 4, vz: 6 } });
      const h = pl.ragdoll?.hit?.(q, { by: p, tier: 'heavy', dir: u, to: throwTo(E, q, u, SCREAM.push), dur: SCREAM.dur, seed: q.seed });
      hit.push({ q, ok: !!h?.ok });
    }
    ctx.emit('tatlis:scream', { stage: 'scream', at: at(p), victims: hit.map((h) => h.q), eid: D.eid });
    return { ok: true, result: { n: hit.length } };
  },
});

// ================================================================ awakened B (ball): DEADLY DISTANCE
registerAbility({
  id: 'tatlis.deadlyDistance', name: 'DEADLY DISTANCE', kind: 'awakened', cooldown: 0, uses: DEADLY.uses, icon: ICONS.deadlyDistance,
  ai: { cat: 'finish', risk: 0.05, dist: DEADLY.maxD },
  desc: 'Once per Awakening, with the ball and up to half court away: the ball passes through the dark into the rim - three points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['gather', DEADLY.gather], ['flight', DEADLY.T + 1.5]],
  commitAt: 'gather', resolveAt: { phase: 'flight', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Tatlis's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > DEADLY.maxD) return DEADLY.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'deadly');
    occupy(ctx, [['gather', DEADLY.gather]], { protect: PLAY.deadly, move: 'locked' });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('tatlis:deadly', { stage: 'gather', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'flight');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const F = toRim(p, E);
    const r = pl.ball.release(p, 'toss', { vel: { vx: F.x * 6, vy: F.y * 6, vz: 8 } });
    if (!r?.ok || !r.ball) return { ok: false, reason: r?.reason || 'no release' };
    D.F = scriptedBasket(ctx, { ball: r.ball, hoop: E.attackHoop(p), T: DEADLY.T, apexZ: DEADLY.apex, pts: DEADLY.pts, team: teamOf(pl, p), holdBy: p, by: p, move: 'deadly', eid: D.eid });
    ctx.emit('tatlis:deadly', { stage: 'release', at: at(p), eid: D.eid });
    return { ok: true };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'flight' || !D.F) return;
    if (D.F.step() !== 'flying') ctx.next();
  },
});

// ================================================================ Zone: DEATH
registerZone({
  id: 'tatlis.death', name: 'DEATH', style: ID, dur: DEATH.dur,
  blurb: "Faster dribbling after your steals, faster steals, faster without the ball, and you can't get ankle-broken.",
  components: [
    { id: 'ankle', kind: 'general', tag: 'defense', text: "Can't be ankle-broken" },
    { id: 'speed', kind: 'general', tag: 'move', text: 'Faster without the ball' },
    { id: 'steal', kind: 'general', tag: 'defense', text: 'Faster steals; a dribble burst after each steal' },
  ],
  start(ctx) {
    const p = ctx.p, L = ctx.layer;
    ctx.apply(p, { id: STATUS.zone, name: 'DEATH', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left, immune: { abilityAnkle: true, failedStealAnkle: true },
      caps: { 'pp.move.run': { mul: DEATH.run }, 'pp.steal.cooldown': { mul: DEATH.stealCd } } });
    const off = L.bus.on(EV.STEAL, (e) => {
      if (e.who !== p || e.result !== 'steal' || !p.anime?.tatlisDeath) return;
      L.status.apply(p, { id: STATUS.dribble, by: p, name: null, cat: 'buff', family: STATUS.dribble, show: false, dur: DEATH.dribbleDur, source: 'tatlis.death', caps: { 'pp.dribble.speedMul': { mul: DEATH.dribble } } });
      L.bus.emit('tatlis:zone', { who: p, stage: 'steal', at: at(p), zone: 'tatlis.death' });
    });
    if (p.anime) p.anime.tatlisDeath = { off };
    L.bus.emit('tatlis:zone', { who: p, stage: 'on', zone: 'tatlis.death', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p;
    p.anime?.tatlisDeath?.off?.();
    if (p.anime) p.anime.tatlisDeath = null;
    ctx.layer.status.remove(p, STATUS.zone, 'zone end');
    ctx.layer.bus.emit('tatlis:zone', { who: p, stage: 'off', zone: 'tatlis.death', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'TATLIS', title: 'King of the Undead', rarity: 'limited', limited: true, version: 'V2',
  desc: 'The undead (Basketball: Zero Tatlis V2): phantom steps, a shadow walk, soul catches that feed the Stare Down.',
  blurb: 'Phantom Step around a man; Soul Walk with the ball, Soul Catch without it - three catches fill the Stare Down; awakened, the Death Painting.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'tatlis.phantomStep', a2: { onBall: 'tatlis.soulWalk', offBall: 'tatlis.soulCatch' } },
  moves: [['C', 'PHANTOM STEP (two uses)'], ['V', 'SOUL WALK (ball) / SOUL CATCH (no ball)'], ['V', 'STARE DOWN (when the bar is full: a QTE)'], ['G', AWAKEN.name], ['C', 'DEATH PAINTING (awakened, no ball)'], ['B', 'DEADLY DISTANCE (ball) / SCREAM (no ball) (awakened)'], ['T', 'DEATH']],
  zoneInfo: [{ id: 'tatlis.death', name: 'DEATH', blurb: "Can't be ankle-broken, faster steals and speed, a dribble burst after a steal." }],
  zones: ['tatlis.death'],
  awakening: {
    id: 'tatlis.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'tatlis.phantomStep', offBall: 'tatlis.deathPainting' }, a2: { onBall: 'tatlis.soulWalk', offBall: 'tatlis.soulCatch' }, a3: { onBall: 'tatlis.deadlyDistance', offBall: 'tatlis.scream' } },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('tatlis:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('tatlis:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
