// CHROLLO (V2) - the creator of basketball (request 11 §19; docs/anime/chrollo.md). Every move is a play-layer move (the
// ball, the steals, the stuns, the time and the shots are the play layer's); without the play layer each refuses
// "needs the play layer".
//
//   C  chrollo.creatorsDribble  CREATOR'S DRIBBLE (ball; two uses): a burst forward, then the sideways cut; the first
//                               use stuns every eligible opponent near, the second one opponent (and needs one near);
//                               steal i-frames through both legs
//   C  chrollo.creatorsCut      CREATOR'S CUT (no ball): a short burst he steers himself (ordinary steals allowed);
//                               the start is marked and the key becomes CUT BACK for 2 s
//   C  chrollo.cutBack          CUT BACK (the follow-up): a clap and he is back where the Cut started (no i-frames)
//   V  chrollo.creatorCloak     CREATOR CLOAK (ball): he becomes a dark orb, faster with the ball; the keys become
//                               SNATCHBACK (C) and DELAYED FLOATER (V). No steal protection
//   C  chrollo.snatchback       SNATCHBACK: a quick step back - his next dribble is faster and travels farther
//   V  chrollo.delayedFloater   DELAYED FLOATER: out of the orb, a held beat, then the shot (a floater in the paint,
//                               a three from outside the arc); blockable
//   V  chrollo.creatorIntercept CREATOR INTERCEPT (no ball): a pass an enemy just threw, near enough: he lunges and
//                               takes it, then runs off faster
//   G  CREATOR                  the Awakening (without the ball)
//   C  chrollo.timeErasure      TIME ERASURE (awakened, once): everyone else slowed for 5 s, he runs faster, and the
//                               opponents he passes close to are marked; the key becomes TIME SKIP
//   C  chrollo.timeSkip         TIME SKIP: time comes back - he appears in front of each marked opponent, who is stunned
//   V  chrollo.creatorCounter   CREATOR COUNTER (awakened, once, ball): 15 s in which one steal and one block on him are
//                               countered (refused, the stealer thrown)
//   B  chrollo.creatorsSecret   CREATOR'S SECRET (awakened, once; after the other two): pick a Style (Tatlis,
//                               Perfection, Psychic, Cyber, Luka - only the registered ones) and play its kit: its
//                               awakened moves for the rest of the Awakening (now half its length), then its base moves
//   T  chrollo.crimson          CRIMSON: faster with the ball, quicker steals, a jumper that skips its windup with a
//                               short blink back; no pump fake
import { registerStyle, registerZone, getStyle } from '../../core/style.js';
import { registerAbility, getAbility } from '../../core/ability.js';
import { PROT, PROT_KIND, EV } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { faceBody, launch, rimOf, flightTime, SHOOT_EV } from '../../play/shoot.js';
import { P } from '../../parity/index.js';
import { ID, PALETTE, DRIB, CUT, CLOAK, SNATCH, FLOAT, ICPT, AWAKEN, ERASE, SKIP, COUNTER, SECRET, CRIMSON, PLAY, STATUS, RNG } from './config.js';
import { playOf, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, D2, at, r2, rimDist, toRim, fwdOf } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, perp, lookDir, leg, stopLeg, stickDir, clampLeg, throwTo, watchFinish, followShot } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

// ---------------------------------------------------------------- helpers
// his own snapshot left behind (a cosmetic actor: crimson, fading)
function ghost(ctx, from, dur = 0.35, tint = PALETTE.main) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: 0.5, tint, tintA: 0.65, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}
const aimDir = (ctx) => (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || lookDir(ctx.p);
// a free spot near `to` (pulled back toward `from` until no body stands on it; inside the lines)
function freeSpot(E, p, from, to, margin = 1.5) {
  const T0 = E.clampToBounds(to.x, to.y, margin), u = unit(T0.x - from.x, T0.y - from.y), L = D2(T0, from);
  for (let back = 0; back <= L + 1e-9; back += 0.6) {
    const T = { x: T0.x - u.x * back, y: T0.y - u.y * back };
    if (!E.participants().some((q) => q !== p && !q.down && D2(q.pos, T) < 1.5)) return T;
  }
  return { x: from.x, y: from.y };
}
// standing opponents within r (nearest first)
function oppsNear(p, E, r) {
  return E.opponentsOf(p).filter((q) => E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= r).sort((a, b) => D2(a.pos, p.pos) - D2(b.pos, p.pos));
}
// a stun through the protection matrix (CONTROL): -> true when it landed
function stun(ctx, q, dur, tag) {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  const g = pl?.guard?.check?.(q, GUARD_CATS.CONTROL, { attacker: p });
  if (g && g.out !== 'open') { ctx.emit('chrollo:stun', { stage: 'refused', at: at(q), victim: q, tag }); return false; }
  const s = E.stun(q, dur, { by: p, source: ctx.ab.id, id: STATUS.stun, name: 'STUNNED' });
  ctx.emit('chrollo:stun', { stage: s ? 'hit' : 'resisted', at: at(q), victim: q, tag, dur });
  return !!s;
}
const rec = (p) => p.anime || {};
const now = (ctx) => ctx.layer.now();

// the per-layer input transform (the gate's forced-input slot): the CUT's burst runs even with the stick let go (his
// look), and CRIMSON takes the pump fake out of his keys. Everything else passes through (null).
const INPUTS = new WeakMap();
function ensureInputs(L) {
  const list = (L.inputOverrides ||= []);
  let f = INPUTS.get(L);
  if (!f) {
    f = (q, base) => {
      const C = q?.anime?.chrolloCut, Z = q?.anime?.chrolloCrimson;
      if ((!C && !Z) || L.engine.driving?.(q)) return null;
      if (!base) { if (!C || L.now() >= C.until) return null; base = { dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false, walk: false, hold: false, protect: false }; }
      let out = null;
      if (C && L.now() < C.until) {
        const d = base.dir, moving = d && Math.hypot(d.x, d.y) > 0.1;
        out = { ...base, sprint: true, walk: false, dir: moving ? d : { ...C.dir } };
        delete out.speed;                     // (an AI's jog cap never slows the burst)
      }
      if (Z && (base.moves || []).some((m) => /fake/i.test(m))) out = { ...(out || base), moves: (out || base).moves.filter((m) => !/fake/i.test(m)) };
      return out;
    };
    INPUTS.set(L, f);
  }
  if (!list.includes(f)) list.push(f);
}

// ================================================================ C (ball): CREATOR'S DRIBBLE (two uses)
registerAbility({
  id: 'chrollo.creatorsDribble', name: "CREATOR'S DRIBBLE", kind: 'base', cooldown: DRIB.cooldown, charges: DRIB.charges, icon: ICONS.creatorsDribble,
  ai: { cat: 'move', risk: 0.1, dist: DRIB.stunR },
  desc: 'With the ball: a burst forward and a sharp cut sideways. The first use stuns the opponents near you, the second the nearest one within reach. Steal i-frames through it. Two uses.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['fwd', DRIB.fwdT], ['side', DRIB.sideT]],
  commitAt: 'fwd', resolveAt: { phase: 'fwd', at: 0 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  copy: { ok: true, why: 'a dribble move that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    // (request 14 s.16 / n89: the second use is a dribble move like the first - it runs with nobody near and its stun
    // finds nobody; the old "Nobody close enough!" refusal was an adaptation)
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, st = ctx.layer.abilities.stateOf(p, ctx.ab);
    D.eid = eidOf(ctx, 'drib');
    D.first = !st || st.charges >= st.chargesMax;
    // forward: the aim / stick, else toward the rim; the cut: the side the stick leans to, else away from the nearest man
    const F = (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || toRim(p, E);
    let S = perp(F);
    const q0 = oppsNear(p, E, DRIB.stunR)[0];
    const st2 = stickDir(ctx);
    if (st2 && (st2.x * S.x + st2.y * S.y) < -0.2) S = { x: -S.x, y: -S.y };
    else if (!st2 && q0 && ((q0.pos.x - p.pos.x) * S.x + (q0.pos.y - p.pos.y) * S.y) > 0) S = { x: -S.x, y: -S.y };
    if (ctx.intent?.side === 'left' || ctx.intent?.side === 'right') { const L = perp(F); S = ctx.intent.side === 'left' ? L : { x: -L.x, y: -L.y }; }
    D.F = F; D.S = S;
    occupy(ctx, [['fwd', DRIB.fwdT], ['side', DRIB.sideT]], { protect: PLAY.drib, move: 'scripted' });
    ctx.emit('chrollo:drib', { stage: 'go', at: at(p), dir: F, side: S, first: D.first, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    ghost(ctx, at(p), 0.3);
    D.leg = leg(ctx, { dir: D.F, dist: clampLeg(ctx, D.F, DRIB.fwd), dur: DRIB.fwdT, face: ang(D.F) });
    // the stun: every eligible opponent near (the first use), the nearest one (the second)
    const near = oppsNear(p, E, D.first ? DRIB.stunR : DRIB.oneR);
    const hit = [];
    for (const q of D.first ? near : near.slice(0, 1)) if (stun(ctx, q, DRIB.stun, D.first ? 'wide' : 'one')) hit.push(q);
    ctx.emit('chrollo:drib', { stage: 'stun', at: at(p), first: D.first, n: hit.length, victims: hit, eid: D.eid });
    if (!hit.length) ctx.whiff('nobody met');           // (the move still ran: the whiff rule, its text on the slot)
    return { ok: true, result: { stunned: hit.length } };
  },
  step(ctx) {
    const D = ctx.data;
    if (!('leg' in D)) return;
    if (ctx.phase === 'fwd' && (!D.leg || D.leg.done)) ctx.next();
    if (ctx.phase === 'side' && D.leg2 !== undefined && (!D.leg2 || D.leg2.done)) ctx.next();
  },
  enter: {
    side(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx);
      ghost(ctx, at(p), 0.35);
      D.leg2 = leg(ctx, { dir: D.S, dist: clampLeg(ctx, D.S, DRIB.side), dur: DRIB.sideT, face: ang(D.F) });
      ctx.emit('chrollo:drib', { stage: 'side', at: at(p), dir: D.S, eid: D.eid });
    },
  },
  end(ctx) { stopLeg(ctx); const h = ctx.data.leg2; if (h && !h.done) h.stop?.('end'); },
});

// ================================================================ C (no ball): CREATOR'S CUT -> CUT BACK
registerAbility({
  id: 'chrollo.creatorsCut', name: "CREATOR'S CUT", kind: 'base', cooldown: CUT.cooldown, icon: ICONS.creatorsCut,
  ai: { cat: 'move', risk: 0.05, dist: 14 },
  desc: 'Without the ball: a short burst you steer yourself - you can still reach for the ball. Your start is marked: press C again within 2 s to Cut Back to it.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['burst', CUT.dur]],
  commitAt: 'burst', resolveAt: { phase: 'burst', at: 0 },
  cancelOn: ['stun', 'dead'],
  followups: { ok: 'chrollo.cutBack' }, followupWindow: CUT.dur + CUT.back,
  copy: { ok: true, why: 'a burst that works alone; the Cut Back is withheld', followups: 'none' },
  check(ctx) { return playOf(ctx.layer) ? null : NEEDS_PLAY; },
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, D = ctx.data;
    D.eid = eidOf(ctx, 'cut');
    const u = aimDir(ctx);
    ensureInputs(L);
    // the burst is his own run, faster (no action slot taken: an ordinary steal press still goes)
    ctx.apply(p, { id: STATUS.cut, name: null, cat: 'buff', family: STATUS.cut, show: false, dur: CUT.dur, caps: { 'pp.move.run': { mul: CUT.run }, 'pp.move.ballRun': { mul: CUT.run } } });
    if (p.anime) p.anime.chrolloCut = { from: at(p), dir: { ...u }, until: now(ctx) + CUT.dur, t0: now(ctx), back: now(ctx) + CUT.dur + CUT.back + 0.05 };
    ctx.emit('chrollo:cut', { stage: 'go', at: at(p), dir: u, eid: D.eid });
    return { ok: true };
  },
});
registerAbility({
  id: 'chrollo.cutBack', name: 'CUT BACK', kind: 'followup', cooldown: 0, icon: ICONS.cutBack,
  ai: { cat: 'move', risk: 0.05, dist: 14 },
  desc: 'A clap - you are back where your Creator\'s Cut started. No i-frames.',
  requires: {},
  target: { kind: 'none' },
  phases: [['clap', CUT.backT], ['appear', 0.1]],
  commitAt: 'clap', resolveAt: { phase: 'appear', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: false, why: "the Creator's Cut's follow-up" },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const C = ctx.p.anime?.chrolloCut;
    return C && now(ctx) <= C.back ? slotBusy(ctx) : 'nothing to cut back to';
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'back');
    D.from = { ...p.anime.chrolloCut.from };
    occupy(ctx, [['clap', CUT.backT]], { move: 'locked' });
    ctx.emit('chrollo:back', { stage: 'clap', at: at(p), to: D.from, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    release(ctx, 'appear');
    const here = at(p), T = freeSpot(E, p, here, D.from);
    ghost(ctx, here, 0.3);
    E.blink(p, T.x, T.y, { stop: true });
    if (p.anime) p.anime.chrolloCut = null;
    ctx.emit('chrollo:back', { stage: 'appear', at: at(p), from: here, eid: D.eid });
    return { ok: true, result: { d: r2(D2(here, p.pos)) } };
  },
});

// ================================================================ V (ball): CREATOR CLOAK -> SNATCHBACK / DELAYED FLOATER
function endCloak(ctx, why) {
  const p = ctx.p, pl = playOf(ctx.layer);
  try { pl?.forms?.end?.(p, STATUS.cloak, why); } catch { /* (no forms) */ }
  ctx.layer.status.remove(p, STATUS.cloak, why);
}
registerAbility({
  id: 'chrollo.creatorCloak', name: 'CREATOR CLOAK', kind: 'base', cooldown: CLOAK.cooldown, icon: ICONS.creatorCloak,
  ai: { cat: 'move', risk: 0.15, dist: 10 },
  desc: 'With the ball: you become a dark orb, faster with the ball (no steal protection). C becomes Snatchback, V Delayed Floater.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['wrap', 0.15]],
  commitAt: 'wrap', resolveAt: { phase: 'wrap', at: 1 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  copy: { ok: true, why: 'a speed form that works alone; the follow-ups are withheld', followups: 'none' },
  check(ctx) { return playOf(ctx.layer) ? null : NEEDS_PLAY; },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'cloak'); ctx.emit('chrollo:cloak', { stage: 'wrap', at: at(ctx.p), eid: ctx.data.eid }); },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer, D = ctx.data;
    // the body stays his: a form over his silhouette (a dark tint, a crimson edge), his ball, his team, his collision
    try { pl.forms.set(p, { id: STATUS.cloak, source: ctx.ab.id, by: p, dur: CLOAK.dur, name: 'CLOAK', look: { tint: PALETTE.ink, tintA: 0.85, outline: PALETTE.main, glow: PALETTE.burgundy }, endOn: ['score', 'possession', 'dead', 'stun'] }); } catch { /* (no forms) */ }
    ctx.apply(p, { id: STATUS.cloak, name: 'CLOAK', cat: 'buff', family: STATUS.cloak, show: false, dur: CLOAK.dur, endOn: ['ballLost', 'shot', 'dead'], caps: { 'pp.move.ballRun': { mul: CLOAK.run } },
      end: (s, q, why) => { try { playOf(L)?.forms?.end?.(q, STATUS.cloak, why); } catch { /* */ } L.bus.emit('chrollo:cloak', { stage: 'off', who: q, at: at(q), why }); } });
    if (!ctx.borrowed) L.abilities.convert(p, { a1: 'chrollo.snatchback', a2: 'chrollo.delayedFloater' }, { window: CLOAK.dur, uses: 1, keepOnAwaken: false, tag: 'chrollo.cloak' });
    ctx.emit('chrollo:cloak', { stage: 'on', at: at(p), dur: CLOAK.dur, eid: D.eid });
    return { ok: true };
  },
});
registerAbility({
  id: 'chrollo.snatchback', name: 'SNATCHBACK', kind: 'followup', cooldown: 0, icon: ICONS.snatchback,
  ai: { cat: 'move', risk: 0.1, dist: 8 },
  desc: 'Out of the Cloak: a quick step back - your next dribble goes faster and farther.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['snap', SNATCH.backT]],
  commitAt: 'snap', resolveAt: { phase: 'snap', at: 0 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  copy: { ok: false, why: "the Creator Cloak's follow-up" },
  check(ctx) { const p = ctx.p; if (!playOf(ctx.layer)) return NEEDS_PLAY; if (moveBusy(p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'snatch'); occupy(ctx, [['snap', SNATCH.backT]], { move: 'scripted' }); },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, L = ctx.layer, pl = playOf(L);
    const F = toRim(p, E), B = { x: -F.x, y: -F.y };
    ghost(ctx, at(p), 0.35, PALETTE.burgundy);
    D.leg = leg(ctx, { dir: B, dist: clampLeg(ctx, B, SNATCH.back), dur: SNATCH.backT, face: ang(F) });
    endCloak(ctx, 'snatchback');
    // the next dribble of his, faster and longer: a one-use buff spent when that dribble ends
    let armed = false;
    const offS = L.bus.on(EV.ACT_START, (e) => { if (e.who === p && e.act === 'dribble') armed = true; });
    const offE = L.bus.on(EV.ACT_END, (e) => { if (e.who === p && e.act === 'dribble' && armed) L.status.remove(p, STATUS.snatch, 'spent'); });
    ctx.apply(p, { id: STATUS.snatch, name: 'NEXT DRIBBLE', cat: 'buff', family: STATUS.snatch, show: true, dur: SNATCH.hold, endOn: ['ballLost', 'shot', 'dead'],
      caps: { 'pp.dribble.speedMul': { mul: SNATCH.speed }, 'pp.dribble.distMul': { mul: SNATCH.dist } },
      end: (s, q, why) => { offS(); offE(); L.bus.emit('chrollo:snatch', { stage: 'off', who: q, at: at(q), why }); } });
    ctx.emit('chrollo:snatch', { stage: 'snap', at: at(p), dir: B, eid: D.eid });
    return { ok: true };
  },
  step(ctx) { const D = ctx.data; if ('leg' in D && (!D.leg || D.leg.done)) ctx.next(); },
  end(ctx) { stopLeg(ctx); },
});

function rollMake(ctx, key, chance) {
  const p = ctx.p;
  if (ctx.layer.rng.pending(p, key)) { const v = ctx.rngFor(key).next(); return v === 'make' || v === true; }
  return ctx.rngFor(key).next() < chance;
}
registerAbility({
  id: 'chrollo.delayedFloater', name: 'DELAYED FLOATER', kind: 'followup', cooldown: 0, icon: ICONS.delayedFloater,
  ai: { cat: 'shot', risk: 0.2, dist: FLOAT.maxD },
  desc: 'Out of the Cloak: a held beat, then the shot - a floater in the paint, a three from outside the arc. Blockable.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['peel', 0.15], ['delay', FLOAT.delay], ['fly', 4.5]],
  commitAt: 'peel', resolveAt: { phase: 'fly', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "the Creator Cloak's follow-up" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > FLOAT.maxD) return FLOAT.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'float');
    faceBody(p, ang(toRim(p, E)));
    endCloak(ctx, 'floater');
    occupy(ctx, [['peel', 0.15], ['delay', FLOAT.delay]], { move: 'locked' });
    // blockable: an ordinary jump reaches the ball in his hands through the beat and on the rise
    const off = pl.block.addSource(() => {
      if ((ctx.phase === 'peel' || ctx.phase === 'delay') && p.ball) return [{ ball: p.ball, by: p, kind: 'shot', held: true }];
      if (D.fb && D.tRel != null && now(ctx) - D.tRel <= D.tau * 0.4 && !D.fb.heldBy && !D.fb.shot?.judged) return [{ ball: D.fb, by: p, kind: 'shot', held: false }];
      return [];
    });
    ctx.onEnd(off);
    watchFinish(ctx, 'float');
    ctx.emit('chrollo:float', { stage: 'peel', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'fly');
    if (!p.ball) { D.done = true; ctx.emit('chrollo:float', { stage: D.blocked ? 'blocked' : 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: 'ball lost' }; }
    const hoop = E.attackHoop(p), c = rimOf(hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
    const R = { x: p.pos.x + u.x * 0.4, y: p.pos.y + u.y * 0.4, z: (p.z || 0) + FLOAT.relZ };
    const plan = pl.shoot.plan(p, { aim: { x: c.x, y: c.y }, hoop, R, speed: 0 });
    const chance = Math.max(0, Math.min(1, FLOAT.base * (1 - (plan?.factors?.contest ?? 0))));
    const make = rollMake(ctx, RNG.float, chance);
    const miss = P('shoot.missOff') * (ctx.rngFor(RNG.float).next() < 0.5 ? 1 : -1);
    const T = make ? { x: c.x, y: c.y, z: c.z } : { x: c.x + u.x * miss, y: c.y + u.y * miss, z: c.z };
    const Dd = Math.hypot(c.x - R.x, c.y - R.y);
    D.floater = Dd <= FLOAT.paint;
    D.tau = flightTime(Dd) * (D.floater ? FLOAT.arc : 1.15);
    const r = launch(pl, p, { R, T, tau: D.tau, hoop, kind: D.floater ? 'floater' : 'delayedShot', info: { ability: ctx.ab.id, chance: +chance.toFixed(3), make, missBy: make ? null : 'contest' } });
    if (!r.ok) { D.done = true; ctx.emit('chrollo:float', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: r.reason || 'refused' }; }
    D.rec = r.rec; D.fb = r.ball || null; D.tRel = now(ctx);
    pl.shoot.track?.(r.rec);
    ctx.emit('chrollo:float', { stage: 'release', at: at(p), ball: D.fb, R, floater: D.floater, tau: r2(D.tau), chance: r2(chance), pts: r.rec.pts ?? null, eid: D.eid });
    return { ok: true, result: { chance: r2(chance), floater: D.floater } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'fly') return;
    if (D.done || D.blocked || followShot(ctx, 'float')) ctx.next();
  },
});

// ================================================================ V (no ball): CREATOR INTERCEPT
function enemyFlight(ctx) {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  const F = pl?.ball.flight?.();
  if (!F || F.done || !F.by || F.by === p || E.sameTeam(F.by, p) || F.kind === 'shot' || F.shot) return null;
  return F;
}
registerAbility({
  id: 'chrollo.creatorIntercept', name: 'CREATOR INTERCEPT', kind: 'base', cooldown: ICPT.cooldown, icon: ICONS.creatorIntercept,
  ai: { cat: 'intercept', risk: 0.1, dist: ICPT.r },
  desc: 'Without the ball: a pass an enemy just threw, close enough - lunge, take it out of the air and run off faster.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['lunge', ICPT.lunge], ['take', 0.1]],
  commitAt: 'lunge', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['stun', 'dead'],
  window: { dur: ICPT.openWindow, reasons: [ICPT.pass] },   // (request 14 F-D: a reactive window - core/ability.js stepWatch)
  copy: { ok: true, why: 'an interception that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    const F = enemyFlight(ctx);
    if (!F || now(ctx) - (F.t0 ?? -Infinity) > ICPT.recency + 1e-9) return ICPT.pass;
    if (Math.hypot(F.ball.x - p.pos.x, F.ball.y - p.pos.y) > ICPT.r) return ICPT.farMsg;
    if (!pl.pass.counterAllowed('chrollo.creatorIntercept', F)) return ICPT.prot;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, F = enemyFlight(ctx), b = F.ball;
    D.eid = eidOf(ctx, 'icpt'); D.F = F;
    const u = unit(b.x - p.pos.x, b.y - p.pos.y), d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    occupy(ctx, [['lunge', ICPT.lunge]], { move: 'scripted' });
    if (d > 0.6) D.leg = leg(ctx, { dir: u, dist: clampLeg(ctx, u, Math.max(0.3, d - 1)), dur: ICPT.lunge, face: ang(u), ball: null });
    ctx.emit('chrollo:icpt', { stage: 'lock', at: at(p), ball: { x: b.x, y: b.y, z: b.z }, from: F.by, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), F = D.F;
    stopLeg(ctx, 'take'); release(ctx, 'take');
    if (!F || F.done || pl.ball.flight() !== F) { ctx.emit('chrollo:icpt', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'missed' }; }
    if (!pl.pass.counterAllowed('chrollo.creatorIntercept', F)) return { ok: false, reason: ICPT.prot };
    const r = pl.ball.transfer(F.ball, p, 'intercept', { flight: F });
    if (!r?.ok) { ctx.emit('chrollo:icpt', { stage: 'miss', at: at(p), why: r?.reason ?? null, eid: D.eid }); return { ok: false, reason: r?.reason || 'missed' }; }
    pl.emit?.(EV.PASS_INTERCEPT, { who: p, from: F.by, to: F.to || null, ability: true, outcome: 'catch', source: ctx.ab.id });
    ctx.apply(p, { id: STATUS.boost, name: null, cat: 'buff', family: STATUS.boost, show: false, dur: ICPT.boostT, caps: { 'pp.move.ballRun': { mul: ICPT.boost }, 'pp.move.run': { mul: ICPT.boost } } });
    ctx.emit('chrollo:icpt', { stage: 'catch', at: at(p), from: F.by, eid: D.eid });
    return { ok: true, result: { from: F.by?.name ?? null } };
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ awakened C: TIME ERASURE -> TIME SKIP
const ERASE_SRC = 'chrollo.timeErasure';
// time comes back: every slowed body, his own run, the marks (kept for a Time Skip in progress: `keepMarks`)
function endErasure(L, p, why, { keepMarks = false } = {}) {
  const pl = playOf(L), E = p.anime?.chrolloErase;
  if (!E) return;
  p.anime.chrolloErase = null;
  try { pl?.time?.clearBy?.({ by: p, source: ERASE_SRC }, why); } catch { /* */ }
  L.status.remove(p, STATUS.erase, why);
  if (!keepMarks) for (const q of E.marks) L.status.remove(q, STATUS.mark, why);
  L.bus.emit('chrollo:erase', { stage: 'end', who: p, at: at(p), why, n: E.marks.length });
}
registerAbility({
  id: 'chrollo.timeErasure', name: 'TIME ERASURE', kind: 'awakened', cooldown: 0, uses: ERASE.uses, icon: ICONS.timeErasure,
  ai: { cat: 'move', risk: 0.05, dist: 20 },
  desc: 'Awakened, once: everyone else slows to a crawl for 5 s while you run faster; the opponents you pass close to are marked. C becomes Time Skip.',
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['snap', 0.2]],
  commitAt: 'snap', resolveAt: { phase: 'snap', at: 1 },
  cancelOn: ['dead'],
  interruptible: false,
  followups: { ok: 'chrollo.timeSkip' }, followupWindow: ERASE.dur,
  copy: { ok: false, why: "an awakened move (Chrollo's Awakening)" },
  check(ctx) { return playOf(ctx.layer) ? null : NEEDS_PLAY; },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'erase'); ctx.emit('chrollo:erase', { stage: 'snap', at: at(ctx.p), eid: ctx.data.eid }); },
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, pl = playOf(L), D = ctx.data, E = ctx.engine;
    const slowed = [];
    for (const q of E.participants()) {
      if (q === p || !E.inPlay(q)) continue;
      const e = pl.time.apply(q, { scale: ERASE.scale, parts: ['move', 'actions', 'abilities'], by: p, source: ERASE_SRC, dur: ERASE.dur, name: 'ERASED', attack: GUARD_CATS.TIME });
      if (e) slowed.push(q);
    }
    const R = p.anime.chrolloErase = { marks: [], until: now(ctx) + ERASE.dur, eid: D.eid };
    // the erasure lives on his status (the run ends at the snap, so the key is free for Time Skip): its step marks the
    // opponents he passes close to (the authoritative list on him), its end brings time back
    ctx.apply(p, { id: STATUS.erase, name: 'TIME ERASURE', cat: 'buff', family: STATUS.erase, show: true, dur: ERASE.dur, caps: { 'pp.move.run': { mul: ERASE.run }, 'pp.move.ballRun': { mul: ERASE.run } },
      step: (st, q) => {
        if (q.anime?.chrolloErase !== R || R.marks.length >= ERASE.maxMarks) return;
        for (const o of oppsNear(q, E, ERASE.markR)) {
          if (R.marks.includes(o) || R.marks.length >= ERASE.maxMarks) continue;
          R.marks.push(o);
          L.status.apply(o, { id: STATUS.mark, name: 'MARKED', source: 'chrollo.timeErasure', by: q, cat: 'debuff', family: STATUS.mark, show: true, dur: ERASE.dur + 1 });
          L.bus.emit('chrollo:erase', { who: q, stage: 'mark', at: at(o), victim: o, n: R.marks.length, eid: R.eid });
        }
      },
      end: (st, q, why) => { if (q.anime?.chrolloErase === R) endErasure(L, q, why === 'expired' || why === 'time' ? 'time' : why); } });
    ctx.emit('chrollo:erase', { stage: 'on', at: at(p), n: slowed.length, dur: ERASE.dur, eid: D.eid });
    return { ok: true, result: { slowed: slowed.length } };
  },
});
registerAbility({
  id: 'chrollo.timeSkip', name: 'TIME SKIP', kind: 'followup', cooldown: 0, icon: ICONS.timeSkip,
  ai: { cat: 'move', risk: 0.05, dist: 30 },
  desc: 'Time comes back: you appear in front of each marked opponent in turn, and each is stunned.',
  requires: {},
  target: { kind: 'none' },
  phases: [['skip', SKIP.hop * ERASE.maxMarks + 0.3]],
  commitAt: 'skip', resolveAt: { phase: 'skip', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  copy: { ok: false, why: "Time Erasure's follow-up" },
  check(ctx) { return playOf(ctx.layer) ? (ctx.p.anime?.chrolloErase ? slotBusy(ctx) : 'time is not erased') : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data, R = p.anime.chrolloErase;
    D.eid = eidOf(ctx, 'skip');
    // in order: nearest first, then each next one nearest to the last
    const left = R.marks.slice(), order = [];
    let from = at(p);
    while (left.length) { left.sort((a, b) => D2(a.pos, from) - D2(b.pos, from)); const q = left.shift(); order.push(q); from = q.pos; }
    D.order = order; D.i = 0; D.t = 0; D.hit = [];
    endErasure(ctx.layer, p, 'skip', { keepMarks: true });
    occupy(ctx, [['skip', SKIP.hop * Math.max(1, order.length) + 0.1]], { protect: PLAY.skip, move: 'locked' });
    ctx.emit('chrollo:skip', { stage: 'go', at: at(p), n: order.length, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, L = ctx.layer;
    D.t -= h;
    if (D.t > 1e-9) return;
    if (D.i >= D.order.length) { ctx.next(); return; }
    const q = D.order[D.i++];
    D.t = SKIP.hop;
    L.status.remove(q, STATUS.mark, 'skipped');
    if (!E.inPlay(q) || q.down) { ctx.emit('chrollo:skip', { stage: 'skip', at: at(q), victim: q, eid: D.eid }); return; }
    // in front of him: the way he faces (his body), a free spot
    const f = fwdOf(q.bodyFacing ?? q.facing ?? 0), here = at(p);
    const T = freeSpot(E, p, q.pos, { x: q.pos.x + f.x * SKIP.front, y: q.pos.y + f.y * SKIP.front }, 1.2);
    ghost(ctx, here, 0.3);
    E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(q.pos.y - T.y, q.pos.x - T.x) });
    const ok = stun(ctx, q, SKIP.stun, 'skip');
    if (ok) D.hit.push(q);
    ctx.emit('chrollo:skip', { stage: 'hop', at: at(p), from: here, victim: q, ok, i: D.i, eid: D.eid });
  },
  end(ctx) {
    const D = ctx.data, L = ctx.layer;
    for (const q of D.order || []) L.status.remove(q, STATUS.mark, 'skip end');
    ctx.emit('chrollo:skip', { stage: 'end', at: at(ctx.p), n: D.hit?.length ?? 0, eid: D.eid });
  },
});

// ================================================================ awakened V: CREATOR COUNTER (ball)
registerAbility({
  id: 'chrollo.creatorCounter', name: 'CREATOR COUNTER', kind: 'awakened', cooldown: 0, uses: COUNTER.uses, icon: ICONS.creatorCounter,
  ai: { cat: 'protect', risk: 0.05, dist: 10 },
  desc: 'Awakened, once, with the ball: for 15 s the first steal and the first block on you are countered.',
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['raise', 0.2]],
  commitAt: 'raise', resolveAt: { phase: 'raise', at: 1 },
  cancelOn: ['dead'],
  copy: { ok: false, why: "an awakened move (Chrollo's Awakening)" },
  check(ctx) { if (!playOf(ctx.layer)) return NEEDS_PLAY; return ctx.p.ball ? null : COUNTER.noBall; },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'counter'); },
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, pl = playOf(L), D = ctx.data, E = ctx.engine;
    const t = now(ctx), sS = `chrollo.counter.steal@${t.toFixed(4)}`, sB = `chrollo.counter.block@${t.toFixed(4)}`;
    for (const c of [PROT.STEAL, PROT.STEAL_ABILITY]) pl.protect.open(p, c, { dur: COUNTER.dur, kind: PROT_KIND.IFRAME, source: sS, act: ctx.ab.id });
    for (const c of [PROT.BLOCK, PROT.BLOCK_ABILITY]) pl.protect.open(p, c, { dur: COUNTER.dur, kind: PROT_KIND.IFRAME, source: sB, act: ctx.ab.id });
    const C = { steals: 0, blocks: 0, shot: null, tried: false };
    const say = (kind, by) => L.bus.emit('chrollo:counter', { stage: kind, who: p, at: at(p), by: by || null, msg: kind === 'steal' ? COUNTER.stealMsg : COUNTER.blockMsg });
    // a steal refused by the counter's window: countered once (the stealer thrown), then the steal window closes
    const offSteal = L.bus.on(EV.STEAL, (e) => {
      if (e.target !== p || e.result !== 'refused' || C.steals >= COUNTER.steals || !pl.protect.list(p).some((w) => w.source === sS)) return;
      C.steals++;
      pl.protect.closeSource(p, sS, 'countered');
      const q = e.who;
      if (q && E.inPlay(q) && !q.down && pl.guard?.check?.(q, GUARD_CATS.DISPLACE, { attacker: p })?.out === 'open') {
        const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
        pl.ragdoll?.hit?.(q, { by: p, tier: 'light', dir: u, to: throwTo(E, q, u, COUNTER.knock), dur: COUNTER.knockDur, seed: q.seed });
      }
      say('steal', q);
    });
    // his shot (any finish of his): the block window covers it; a jump at it is the countered block, and the window
    // closes when that shot is judged
    const offRel = L.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p) C.shot = e.rec || C.shot; });
    ctx.apply(p, { id: STATUS.counter, name: 'COUNTER', cat: 'buff', family: STATUS.counter, show: true, dur: COUNTER.dur, endOn: ['dead'],
      step: (s, q) => {
        if (C.blocks >= COUNTER.blocks) return;
        const live = C.shot && !C.shot.judged;
        const fb = live ? pl.ball.state?.()?.ball : null;
        const spot = q.ball ? q.pos : fb && !fb.heldBy ? fb : null;
        if (spot && !C.tried) for (const o of E.opponentsOf(q)) { const j = pl.block.jumping?.(o); if (j?.window && Math.hypot(o.pos.x - spot.x, o.pos.y - spot.y) < 8) { C.tried = o; break; } }
        if (C.shot && C.shot.judged) {
          if (C.tried) { C.blocks++; pl.protect.closeSource(q, sB, 'countered'); say('block', C.tried); }
          C.shot = null; C.tried = false;
        }
      },
      end: (s, q, why) => { offSteal(); offRel(); pl.protect.closeSource(q, sS, why); pl.protect.closeSource(q, sB, why); L.bus.emit('chrollo:counter', { stage: 'off', who: q, at: at(q), why }); } });
    ctx.emit('chrollo:counter', { stage: 'on', at: at(p), dur: COUNTER.dur, eid: D.eid });
    return { ok: true };
  },
});

// ================================================================ awakened B: CREATOR'S SECRET
// the choices that exist right now (a Style not registered is shown unavailable, never offered)
export function secretChoices() { return SECRET.choices.map((id) => { const S = getStyle(id); return { id, ok: !!S && !S.hidden }; }); }
function pickChoice(ctx, pool) {
  const want = ctx.intent?.style;
  if (want && pool.includes(want)) return want;
  const s = stickDir(ctx);
  if (s) {
    // the stick picks a page: clockwise from up, one sector per available Style
    const a = (Math.atan2(s.x, -s.y) + Math.PI * 2) % (Math.PI * 2);
    return pool[Math.min(pool.length - 1, Math.floor(a / (Math.PI * 2 / pool.length)))];
  }
  return pool[Math.floor(ctx.rngFor(RNG.secret).next() * pool.length) % pool.length];
}
registerAbility({
  id: 'chrollo.creatorsSecret', name: "CREATOR'S SECRET", kind: 'awakened', cooldown: 0, uses: SECRET.uses, icon: ICONS.creatorsSecret,
  ai: { cat: 'buff', risk: 0.05, dist: 0 },
  desc: "Awakened, once (after Time Erasure and Creator Counter): choose a Style - Tatlis, Perfection, Psychic, Cyber, Luka (the ones in the game) - and play its kit: its awakened moves for the rest of the Awakening (now half its length), then its base moves.",
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['open', 0.5], ['take', 0.3]],
  commitAt: 'open', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  copy: { ok: false, why: "an awakened move (Chrollo's Awakening)" },
  check(ctx) {
    const p = ctx.p, A = ctx.layer.abilities;
    if (ctx.borrowed) return 'not while borrowed';
    if (A.usesLeft(p, 'chrollo.timeErasure') > 0 || A.usesLeft(p, 'chrollo.creatorCounter') > 0) return SECRET.first;
    if (!secretChoices().some((c) => c.ok)) return SECRET.none;
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'secret');
    D.offered = secretChoices();
    const pool = D.offered.filter((c) => c.ok).map((c) => c.id);
    D.pick = pickChoice(ctx, pool);
    ctx.emit('chrollo:secret', { stage: 'open', at: at(p), offered: D.offered, pick: D.pick, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, D = ctx.data, R = p.anime;
    const r = L.moveset.set(p, D.pick, { source: ctx.ab.id, by: p, dur: SECRET.dur, awaken: 'kit', slots: ['a1', 'a2', 'a3'] });
    if (!r.ok) { ctx.emit('chrollo:secret', { stage: 'refused', at: at(p), pick: D.pick, why: r.reason, eid: D.eid }); return { ok: false, reason: r.reason }; }
    // the meter: the Awakening's time left becomes half its length
    if (R?.awaken?.active) R.awaken.left = R.awaken.dur * SECRET.meter;
    ctx.emit('chrollo:secret', { stage: 'take', at: at(p), pick: D.pick, style: getStyle(D.pick)?.name ?? D.pick, palette: getStyle(D.pick)?.palette ?? null, eid: D.eid });
    return { ok: true, result: { style: D.pick } };
  },
});

// ================================================================ Zone: CRIMSON
registerZone({
  id: 'chrollo.crimson', name: 'CRIMSON', style: ID, dur: CRIMSON.dur,
  blurb: 'Faster with the ball, quicker steals, a jumper that skips its windup - but no pump fake.',
  components: [
    { id: 'ballRun', kind: 'general', tag: 'move', text: 'Faster with the ball' },
    { id: 'steal', kind: 'general', tag: 'steal', text: 'Quicker steals' },
    { id: 'skip', kind: 'general', tag: 'shoot', text: 'Time-skip jumpers: a short windup and a blink back' },
    { id: 'nofake', kind: 'general', tag: 'shoot', text: 'No pump fake' },
  ],
  start(ctx) {
    const p = ctx.p, L = ctx.layer, pl = playOf(L);
    ctx.apply(p, { id: STATUS.zone, name: 'CRIMSON', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.move.ballRun': { mul: CRIMSON.ballRun }, 'pp.steal.cooldown': { mul: CRIMSON.stealCd }, 'pp.shoot.prep': { mul: CRIMSON.prep }, 'pp.shoot.tapMax': { add: -CRIMSON.tapCut } } });
    ensureInputs(L);
    // the teleporting fadeaway: as his jumper starts, he is a short blink back from the rim
    const off = pl ? L.bus.on(EV.ACT_START, (e) => {
      if (e.who !== p || e.act !== 'shoot' || !p.anime?.chrolloCrimson || p.grounded === false) return;
      const E = L.engine, F = toRim(p, E), from = at(p);
      const T = freeSpot(E, p, from, { x: from.x - F.x * CRIMSON.fade, y: from.y - F.y * CRIMSON.fade }, 1.5);
      if (D2(T, from) < 0.5) return;
      E.blink(p, T.x, T.y, { stop: false });
      L.bus.emit('chrollo:fade', { who: p, at: at(p), from });
    }) : null;
    if (p.anime) p.anime.chrolloCrimson = { off };
    L.bus.emit('chrollo:zone', { who: p, stage: 'on', zone: 'chrollo.crimson', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p;
    p.anime?.chrolloCrimson?.off?.();
    if (p.anime) p.anime.chrolloCrimson = null;
    ctx.layer.status.remove(p, STATUS.zone, 'zone end');
    ctx.layer.bus.emit('chrollo:zone', { who: p, stage: 'off', zone: 'chrollo.crimson', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'CHROLLO', title: 'The Creator of Basketball: Zero', rarity: 'limited', limited: true,
  desc: "Creator-level control (Basketball: Zero Chrollo V2): a stunning two-step dribble, a cut you can take back, a dark orb with a delayed floater, interceptions; awakened, time erased and skipped, a counter, and another Style's kit.",
  blurb: "Creator's Dribble, Creator's Cut / Cut Back, Creator Cloak (Snatchback, Delayed Floater), Creator Intercept; awakened (without the ball), Time Erasure / Time Skip, Creator Counter and Creator's Secret.",
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'chrollo.creatorsDribble', offBall: 'chrollo.creatorsCut' }, a2: { onBall: 'chrollo.creatorCloak', offBall: 'chrollo.creatorIntercept' } },
  moves: [['C', "CREATOR'S DRIBBLE (ball, two uses) / CREATOR'S CUT -> CUT BACK (no ball)"], ['V', 'CREATOR CLOAK -> SNATCHBACK / DELAYED FLOATER (ball) / CREATOR INTERCEPT (no ball)'], ['G', AWAKEN.name],
    ['C', 'TIME ERASURE -> TIME SKIP (awakened, once)'], ['V', 'CREATOR COUNTER (awakened, once, ball)'], ['B', "CREATOR'S SECRET (awakened, once, after the other two)"], ['T', 'CRIMSON']],
  zoneInfo: [{ id: 'chrollo.crimson', name: 'CRIMSON', blurb: 'Faster with the ball, quicker steals, time-skip jumpers; no pump fake.' }],
  zones: ['chrollo.crimson'],
  awakening: {
    id: 'chrollo.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur,
    // (its moves are one use each, but Creator's Secret gives a new kit for the rest of it: it runs its time)
    endOnSpent: false,
    slots: { a1: 'chrollo.timeErasure', a2: 'chrollo.creatorCounter', a3: 'chrollo.creatorsSecret' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('chrollo:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) {
      const p = ctx.p;
      if (p.anime?.chrolloErase) endErasure(ctx.layer, p, 'awaken end');
      ctx.emit('chrollo:awaken', { stage: 'end', at: at(p), why });
    },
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
