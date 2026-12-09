// BASKETBALL UNC - unorthodox old-school basketball and defensive disruption (request 11 §16; docs/anime/basketballunc.md).
// Every move is a play-layer move (the ball, the passes, the stuns and the scores are the play layer's); without the
// play layer each refuses "needs the play layer". The props (the cane, the wheelchair, the car) are play.forms props on
// the REAL player - drawn by this Style's own pixel drawers (fx.js), cosmetic, ended with the move that placed them.
//
//   C  basketballunc.caneEffect     CANE EFFECT. Off the ball: two cane slams near the opposing handler; at the second
//                                   one he drops the ball on a seeded 50% (still in range, not protected). On the ball: a
//                                   strike that knocks the nearest enemy within reach down; Unc can't shoot just after
//   V  basketballunc.uncRelay       UNC RELAY (ball): a rapid pass to a team-mate who is forced to give it straight back
//                                   (a reserved, protected return); with no team-mate to use, a driving layup instead
//   V  basketballunc.wheelchairDash WHEELCHAIR DASH (no ball): a steerable roll that slows as it goes and stops at the
//                                   ball or its holder
//   G  OLD-SCHOOL BASKETBALL        the Awakening (needs the ball)
//   C  basketballunc.uncBlock       UNC BLOCK (awakened, no ball, one use): near his own hoop, the cane pulls an enemy
//                                   shot down - a loose ball by the basket (anybody's)
//   B  basketballunc.stillGotIt     STILL GOT IT IN ME (awakened, ball, one use): at the arc with a defender in front - a
//                                   crossover past him, an old car carries Unc at the rim, the dunk off its roof: 3
//   T  basketballunc.oldschool      OLDSCHOOL: failed steals on him break the stealer's ankles (2 s), +range, +2
//                                   dribbles, slower with the ball
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE, PASS_CAT, BALL } from '../../play/contracts.js';
import { SHOOT_EV, faceBody, rimOf } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { ID, PALETTE, CANE, RELAY, WHEEL, AWAKEN, STILL, UBLOCK, OLDSCHOOL, PLAY, STATUS, FORM, RNG } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim, opponentInFront, nearestOpponent, wrap, turnToward } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const NEEDS_PLAY = 'needs the play layer';
const eidOf = (ctx, move) => `basketballunc.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const ang = (u) => Math.atan2(u.y, u.x);
const perp = (u) => ({ x: -u.y, y: u.x });
const fwd = (a) => ({ x: Math.cos(a), y: Math.sin(a) });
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
function clampLeg(ctx, dir, dist) {
  const p = ctx.p, E = ctx.engine, T = E.clampToBounds(p.pos.x + dir.x * dist, p.pos.y + dir.y * dist, 1.2);
  return Math.max(0.2, D2(T, p.pos));
}
// a prop on the real player for a while (cosmetic: play.forms; ended with the run that placed it)
function prop(ctx, id, spec, dur) {
  const pl = playOf(ctx.layer);
  const F = pl?.forms?.set(ctx.p, { id, source: ctx.ab.id, by: ctx.p, dur, props: [{ id, ...spec }] });
  if (F) ctx.onEnd(() => playOf(ctx.layer)?.forms?.end(ctx.p, id, 'move end'));
  return F;
}
const caneProp = (ctx, dur) => prop(ctx, FORM.cane, { kind: FORM.cane, at: 'handR', w: CANE.cane.w, h: CANE.cane.h, col: PALETTE.wood, col2: PALETTE.woodHi }, dur);
// the standing opponents of p within r (nearest first)
function oppsWithin(p, E, r) {
  const out = [];
  for (const q of E.opponentsOf(p)) if (E.inPlay(q) && !q.down) { const d = D2(q.pos, p.pos); if (d <= r) out.push({ q, d }); }
  return out.sort((a, b) => a.d - b.d);
}
function watchShot(ctx, move) {
  const p = ctx.p, D = ctx.data;
  const off = ctx.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p && !D.rec) { D.rec = e.rec || null; ctx.emit(`basketballunc:${move}`, { stage: 'release', at: at(p), eid: D.eid }); } });
  const offR = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && !D.rec) D.rec = e.rec || null; });
  const offB = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit(`basketballunc:${move}`, { stage: 'blocked', at: at(p), by: e.who || null, eid: D.eid }); } });
  ctx.onEnd(off); ctx.onEnd(offR); ctx.onEnd(offB);
}
function followShot(ctx, move) {
  const D = ctx.data, rec = D.rec;
  if (!rec || D.judged || !rec.judged) return false;
  D.judged = true;
  ctx.emit(`basketballunc:${move}`, { stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(ctx.p, ctx.engine) : at(ctx.p), pts: rec.matchPts ?? rec.pts ?? null, eid: D.eid });
  return true;
}

// ================================================================ C: CANE EFFECT (ball: the strike; no ball: two slams)
// the handler a slam reaches (an enemy holding the ball within reach)
function caneHandler(p, E) {
  const H = E.holderOf ? E.holderOf() : null;
  const h = H || E.opponentsOf(p).find((q) => q.ball);
  return h && !E.sameTeam(h, p) && E.inPlay(h) && D2(h.pos, p.pos) <= CANE.offR ? h : null;
}
registerAbility({
  id: 'basketballunc.caneEffect', name: 'CANE EFFECT', kind: 'base', cooldown: CANE.cooldown, icon: ICONS.caneEffect,
  ai: { cat: 'steal', risk: 0.2, dist: CANE.offR },
  desc: 'Off the ball: two cane slams near the enemy handler - a 50% chance he drops it. On the ball: knock a nearby enemy down (no shot right after).',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['tap1', CANE.tap1], ['tap2', CANE.tap2], ['tail', CANE.tail]],
  commitAt: 'tap1', resolveAt: { phase: 'tap2', at: 1 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone: a cane strike (a knockdown) or two slams (a seeded drop)', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (p.ball) { if (!oppsWithin(p, E, CANE.onR).length) return CANE.onNear; }   // (observed toast: kept)
    // (request 14 §16: off the ball the slams start with nobody near - an invented refusal; the resolve whiffs)
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'cane'); D.on = !!p.ball;
    D.q = D.on ? oppsWithin(p, E, CANE.onR)[0]?.q : caneHandler(p, E);
    occupy(ctx, [['tap1', CANE.tap1], ['tap2', CANE.tap2]], { move: 'locked', protect: D.on ? PLAY.caneBall : [] });
    caneProp(ctx, CANE.tap1 + CANE.tap2 + CANE.tail + 0.05);
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('basketballunc:cane', { stage: 'tap1', variant: D.on ? 'ball' : 'slam', at: at(p), victim: D.q || null, eid: D.eid });
  },
  enter: {
    tap2(ctx) { ctx.emit('basketballunc:cane', { stage: 'tap2', variant: ctx.data.on ? 'ball' : 'slam', at: at(ctx.p), eid: ctx.data.eid }); },
    tail(ctx) { release(ctx, 'tail'); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (D.on) {
      // the strike: the nearest enemy still within reach goes down; Unc can't shoot for a moment after
      const t = oppsWithin(p, E, CANE.onR)[0];
      // (the documented drawback: no shot, layup or dunk for CANE.noShoot s - the play layer's own action cooldowns)
      ctx.apply(p, { id: STATUS.noShoot, name: null, cat: 'debuff', family: STATUS.noShoot, flags: { noShoot: true }, dur: CANE.noShoot, show: false });
      for (const a of [ACT.SHOOT, ACT.LAYUP, ACT.DUNK]) pl.actions.setCooldown(p, a, Math.max(CANE.noShoot, pl.actions.cooldownLeft(p, a)));
      if (!t) { ctx.emit('basketballunc:cane', { stage: 'whiff', variant: 'ball', at: at(p), eid: D.eid }); return { ok: true, result: { hit: null } }; }
      const u = unit(t.q.pos.x - p.pos.x, t.q.pos.y - p.pos.y);
      const k = E.knockdown(t.q, CANE.down, u, { by: p, source: ctx.ab.id, id: 'basketballunc.caned', name: 'CANED', cause: 'abilityAnkle' });
      ctx.emit('basketballunc:cane', { stage: 'hit', variant: 'ball', at: at(t.q), victim: t.q, ok: !!k, eid: D.eid });
      return { ok: true, result: { hit: t.q.name, down: !!k } };
    }
    // the second slam: the handler (still within reach, still holding it) drops the ball on a seeded 50%
    const q = caneHandler(p, E);
    if (!q) { ctx.emit('basketballunc:cane', { stage: 'whiff', variant: 'slam', at: at(p), eid: D.eid }); return { ok: true, result: { drop: false, why: 'out of reach' } }; }
    if (pl.protect.has(q, PROT.STEAL_ABILITY)) { ctx.emit('basketballunc:cane', { stage: 'held', variant: 'slam', at: at(q), victim: q, why: 'protected', eid: D.eid }); return { ok: true, result: { drop: false, why: 'protected' } }; }
    const roll = ctx.rngFor(RNG.cane).chance(CANE.drop);
    if (!roll) { ctx.emit('basketballunc:cane', { stage: 'held', variant: 'slam', at: at(q), victim: q, why: 'roll', eid: D.eid }); return { ok: true, result: { drop: false, why: 'roll' } }; }
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    const r = pl.ball.loose(q, { by: p, why: 'deflect', vel: { vx: u.x * CANE.popOut, vy: u.y * CANE.popOut, vz: CANE.popUp } });
    ctx.emit('basketballunc:cane', { stage: r?.ok ? 'drop' : 'held', variant: 'slam', at: at(q), victim: q, eid: D.eid });
    return { ok: true, result: { drop: !!r?.ok } };
  },
});

// ================================================================ V (ball): UNC RELAY
// the team-mate the relay goes to: the nearest standing, open one within range (null: the solo layup)
function relayMate(p, E) {
  let best = null, bd = RELAY.range;
  for (const q of E.teammatesOf(p)) {
    if (q === p || !E.inPlay(q) || q.down || q.ball) continue;
    const d = D2(q.pos, p.pos);
    if (d <= bd) { bd = d; best = q; }
  }
  return best;
}
registerAbility({
  id: 'basketballunc.uncRelay', name: 'UNC RELAY', kind: 'base', cooldown: RELAY.cooldown, icon: ICONS.uncRelay,
  ai: { cat: 'pass', risk: 0.15, dist: RELAY.range },
  desc: 'A rapid pass to a team-mate who must give it straight back (the return is protected). With no team-mate: a driving layup.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['throw', 0.06], ['relay', RELAY.maxT], ['end', RELAY.follow]],
  commitAt: 'throw', resolveAt: { phase: 'throw', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone: a pass and its forced return, or the solo layup', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!relayMate(p, E) && rimDist(p, E) > RELAY.soloRange) return RELAY.soloFar;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'relay');
    const q = relayMate(p, E);
    if (!q) return soloStart(ctx);
    D.q = q; D.mode = 'team';
    const r = pl.pass.throw(p, { to: q, category: PASS_CAT.ENHANCED, speed: RELAY.speed, style: 'bullet' });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'no pass' };
    // the forced return: the moment he has it, the team-mate and the ball are reserved and the reservation throws it
    // back (a protected flight); the reservation lets the ball go for Unc's catch
    const offC = ctx.bus.on(EV.PASS_CATCH, (e) => {
      if (e.who === q && !D.caught) { D.caught = true; D.tCatch = ctx.layer.now(); ctx.emit('basketballunc:relay', { stage: 'catch', at: at(q), mate: q, eid: D.eid }); }
      else if (e.who === p && D.returned && !D.back) { D.back = true; ctx.emit('basketballunc:relay', { stage: 'back', at: at(p), eid: D.eid }); }
    });
    const offI = ctx.bus.on(EV.PASS_INTERCEPT, (e) => { if (!D.back && !D.lost) { D.lost = true; ctx.emit('basketballunc:relay', { stage: 'lost', at: e.at || at(p), by: e.who || null, eid: D.eid }); } });
    ctx.onEnd(offC); ctx.onEnd(offI);
    ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('relay end'); });
    ctx.free();
    ctx.emit('basketballunc:relay', { stage: 'pass', at: at(p), mate: q, eid: D.eid });
    return { ok: true, result: { mate: q.name } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (D.mode === 'solo') return soloStep(ctx);
    if (ctx.phase !== 'relay') { if (ctx.phase === 'end' && (D.back || D.lost || D.failed)) ctx.next(); return; }
    const q = D.q;
    if (D.caught && !D.returned && q.ball && ctx.layer.now() - D.tCatch >= RELAY.hold - 1e-9) {
      const t = pl.reserve.take({ by: p, who: [q], ball: true, kind: 'basketballunc.relay', dur: RELAY.maxT, cancelOn: ['leave', 'dead', 'score'] });
      if (!t.ok) { D.failed = true; ctx.emit('basketballunc:relay', { stage: 'kept', at: at(q), why: t.reason || 'reserved', eid: D.eid }); ctx.next(); return; }
      D.R = t.R;
      const r = D.R.throw(q, { to: p, category: PASS_CAT.PROTECTED, speed: RELAY.returnSpeed, style: 'bullet' });
      if (!r?.ok) { D.R.cancel('refused'); D.failed = true; ctx.emit('basketballunc:relay', { stage: 'kept', at: at(q), why: r?.reason || 'refused', eid: D.eid }); ctx.next(); return; }
      D.R.releaseBall();
      D.returned = true;
      ctx.emit('basketballunc:relay', { stage: 'return', at: at(q), to: p, mate: q, eid: D.eid });
    }
    if (D.back || D.lost || (!D.caught && !pl.ball.flight() && !p.ball && !q.ball && ctx.phaseT > 0.4)) {
      if (D.R?.state === 'live') D.R.end(D.back ? 'caught' : 'lost');
      ctx.next();
    }
  },
});
// solo: a drive at the rim and the universal layup (blockable: real movement, real finish)
function soloStart(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  D.mode = 'solo';
  const F = toRim(p, E), d = Math.max(0.5, rimDist(p, E) - RELAY.soloTo);
  occupy(ctx, [['throw', 0.06], ['relay', d / RELAY.soloSpeed + 0.05]], { protect: PLAY.solo.map(([c, k]) => [c, k, 'relay']), move: 'scripted' });
  D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: d / RELAY.soloSpeed, face: ang(F) });
  watchShot(ctx, 'relay');
  ctx.emit('basketballunc:relay', { stage: 'solo', at: at(p), to: rimOfP(p, E), eid: D.eid });
  return { ok: true, result: { solo: true } };
}
function soloStep(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (ctx.phase === 'relay' && (!D.leg || D.leg.done) && !D.fin) {
    D.fin = true; release(ctx, 'finish');
    if (!p.ball) { ctx.next(); return; }
    const k = pl.finish.kind(p), r = pl.finish.begin(p, { kind: k === 'jump' ? 'layup' : k });
    ctx.emit('basketballunc:relay', { stage: 'layup', at: at(p), ok: !!(r?.ok || r?.buffered), kind: k, eid: D.eid });
    ctx.next();
    return;
  }
  if (ctx.phase !== 'end') return;
  // (a layup has no release event: its shot record rides the ball)
  if (!D.rec) { const b = pl.ball.state().ball; if (b?.shot && (b.shot.by === p || !b.shot.by)) D.rec = b.shot; }
  if (followShot(ctx, 'relay') || (!D.rec && !p.ball && ctx.phaseT > 0.6)) ctx.next();
}

// ================================================================ V (no ball): WHEELCHAIR DASH
// what the chair rolls at: a free ball, else whoever holds it
function wheelTarget(p, E, pl) {
  const st = pl.ball.state();
  if (st.holder && st.holder !== p) return { x: st.holder.pos.x, y: st.holder.pos.y, who: st.holder };
  const b = st.ball;
  if (b && !b.heldBy && st.state !== BALL.DEAD) return { x: b.x, y: b.y, who: null };
  return null;
}
registerAbility({
  id: 'basketballunc.wheelchairDash', name: 'WHEELCHAIR DASH', kind: 'base', cooldown: WHEEL.cooldown, icon: ICONS.wheelchairDash,
  ai: { cat: 'move', risk: 0.15, dist: 30 },
  desc: 'Without the ball: a steerable wheelchair roll - a strong push that slows as it goes; it stops at the ball or its holder.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['roll', WHEEL.dur], ['tail', 0.15]],
  commitAt: 'roll', resolveAt: { phase: 'roll', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone: a steered roll', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'wheel');
    const T = wheelTarget(p, E, pl), s = stickDir(ctx);
    D.h = s ? ang(s) : T ? Math.atan2(T.y - p.pos.y, T.x - p.pos.x) : (p.bodyFacing ?? p.facing ?? 0);
    D.t0 = ctx.layer.now(); D.dist = 0;
    occupy(ctx, [['roll', WHEEL.dur]], { move: 'scripted' });
    // the chair: its back, seat and far wheel behind him, the near wheel and the footrest in front (one form)
    const pl2 = playOf(ctx.layer), spec = { kind: FORM.chair, at: 'feet', w: WHEEL.chair.w, h: WHEEL.chair.h, col: PALETTE.steel, col2: PALETTE.seat };
    if (pl2.forms.set(p, { id: FORM.chair, source: ctx.ab.id, by: p, dur: WHEEL.dur + 0.3, props: [{ id: `${FORM.chair}.back`, ...spec, part: 'back', behind: true }, { id: `${FORM.chair}.front`, ...spec, part: 'front' }] })) ctx.onEnd(() => playOf(ctx.layer)?.forms?.end(p, FORM.chair, 'move end'));
    ctx.onEnd(() => playOf(ctx.layer)?.move.script(p, null));
    ctx.emit('basketballunc:wheel', { stage: 'go', at: at(p), dir: D.h, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  step(ctx, h) {
    if (ctx.phase !== 'roll') return;
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const t = ctx.layer.now() - D.t0, v = WHEEL.vMin + (WHEEL.v0 - WHEEL.vMin) * Math.exp(-t / WHEEL.tau);
    const T = wheelTarget(p, E, pl), s = stickDir(ctx);
    // steering: the stick; with no stick held (the AI, or a player letting it roll) it steers at the ball
    const want = s ? ang(s) : T ? Math.atan2(T.y - p.pos.y, T.x - p.pos.x) : D.h;
    D.h = wrap(turnToward(D.h, want, WHEEL.turn * (h || 1 / 120)));
    const u = fwd(D.h);
    pl.move.script(p, { vx: u.x * v, vy: u.y * v, face: D.h });
    D.dist += v * (h || 1 / 120);
    // it stops at the ball (he picks a free one up as anybody would) or at its holder; a wall stops it too
    const B = E.bounds(), m = 1.3, wall = p.pos.x < B.x0 + m || p.pos.x > B.x1 - m || p.pos.y < B.y0 + m || p.pos.y > B.y1 - m;
    const reach = T && D2(T, p.pos) <= WHEEL.stopR;
    if (p.ball || reach || (wall && t > 0.15)) {
      ctx.emit('basketballunc:wheel', { stage: 'stop', at: at(p), why: p.ball ? 'ball' : reach ? (T.who ? 'holder' : 'ball') : 'wall', by: T?.who || null, ft: r2(D.dist), eid: D.eid });
      D.stopped = true;
      ctx.next();
    }
  },
  enter: {
    tail(ctx) {
      const p = ctx.p, D = ctx.data;
      playOf(ctx.layer)?.move.script(p, { vx: 0, vy: 0, face: D.h });
      release(ctx, 'tail');
      if (!D.stopped) ctx.emit('basketballunc:wheel', { stage: 'stop', at: at(p), why: 'time', ft: r2(D.dist), eid: D.eid });
    },
  },
});

// ================================================================ awakened C (no ball): UNC BLOCK
// the enemy shot in the air on his hoop, and whether he is close enough to it
function enemyShot(p, E, pl) {
  const st = pl.ball.state(), b = st.ball;
  if (!b || st.holder) return { why: UBLOCK.notAir };
  if (st.state !== BALL.SHOT_FLIGHT || !b.shot || b.shot.judged) return { why: UBLOCK.notAir };
  const by = b.shot.by || st.prevOwner || st.lastTouch || null;
  if (!by || E.sameTeam(by, p)) return { why: UBLOCK.notEnemy };
  return { b, by, rim: rimOf(E.attackHoop(by)) };
}
// "his hoop": the basket the enemy shot is going at (half court: the one hoop in play)
registerAbility({
  id: 'basketballunc.uncBlock', name: 'UNC BLOCK', kind: 'awakened', cooldown: 0, uses: UBLOCK.uses, icon: ICONS.uncBlock,
  ai: { cat: 'block', risk: 0.05, dist: UBLOCK.hoopR },
  desc: 'Once per Awakening, near your own hoop: the cane pulls an enemy shot out of the air - it drops loose by the basket.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['swing', UBLOCK.swing], ['tail', UBLOCK.tail]],
  commitAt: 'swing', resolveAt: { phase: 'swing', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Unc's Awakening)" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    const s = enemyShot(p, E, pl);
    if (s.why) return s.why;
    if (D2(s.rim, p.pos) > UBLOCK.hoopR) return UBLOCK.far;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'block');
    const s = enemyShot(p, E, pl);
    D.b = s.b; D.by = s.by;
    occupy(ctx, [['swing', UBLOCK.swing]], { move: 'locked' });
    caneProp(ctx, UBLOCK.swing + UBLOCK.tail + 0.05);
    if (s.b) faceBody(p, Math.atan2(s.b.y - p.pos.y, s.b.x - p.pos.x));
    ctx.emit('basketballunc:block', { stage: 'swing', at: at(p), ball: s.b ? { x: s.b.x, y: s.b.y, z: s.b.z } : null, eid: D.eid });
  },
  enter: { tail(ctx) { release(ctx, 'tail'); } },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    const s = enemyShot(p, E, pl);
    if (s.why || s.b !== D.b) { ctx.emit('basketballunc:block', { stage: 'late', at: at(p), eid: D.eid }); return { ok: false, reason: s.why || 'too late' }; }
    if (pl.protect.has(s.by, PROT.BLOCK_ABILITY) || pl.protect.has(s.by, PROT.BALL)) { ctx.emit('basketballunc:block', { stage: 'protected', at: at(p), eid: D.eid }); return { ok: false, reason: 'protected' }; }
    // pulled down: a ball that lands UBLOCK.dropOut ft in front of the rim (toward the shooter's side) in dropT s
    const c = s.rim, u = unit(s.by.pos.x - c.x, s.by.pos.y - c.y), b = s.b;
    const to = { x: c.x + u.x * UBLOCK.dropOut, y: c.y + u.y * UBLOCK.dropOut }, T = UBLOCK.dropT, g = 32;
    const vz = ((0 - (b.z || 0)) + 0.5 * g * T * T) / T;
    const r = pl.ball.deflect(b, { by: p, vel: { vx: (to.x - b.x) / T, vy: (to.y - b.y) / T, vz } });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'no block' };
    ctx.emit('basketballunc:block', { stage: 'hit', at: { x: b.x, y: b.y, z: b.z }, to, shooter: s.by, eid: D.eid });
    return { ok: true, result: { shooter: s.by.name, to } };
  },
});

// ================================================================ awakened B (ball): STILL GOT IT IN ME
function stillCheck(p, E) {
  const d = rimDist(p, E);
  if (d > STILL.maxD) return STILL.far;
  if (d < STILL.minD) return STILL.near;
  if (!opponentInFront(p, E, toRim(p, E), { range: STILL.frontR, cone: STILL.frontCone })) return STILL.front;
  return null;
}
registerAbility({
  id: 'basketballunc.stillGotIt', name: 'STILL GOT IT IN ME', kind: 'awakened', cooldown: 0, uses: STILL.uses, icon: ICONS.stillGotIt,
  ai: { cat: 'finish', risk: 0.05, dist: STILL.frontR },
  desc: 'Once per Awakening, at the arc with a defender in front: the crossover, the old car, the dunk off its roof - three points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['jab', STILL.jab[3]], ['cross', STILL.cross[3]], ['ride', STILL.rideMax], ['dunk', 2.4]],
  commitAt: 'jab', resolveAt: { phase: 'jab', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use cutscene (Unc's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return stillCheck(p, ctx.engine) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'still');
    D.F = toRim(p, E);
    const f = opponentInFront(p, E, D.F, { range: STILL.frontR, cone: STILL.frontCone });
    D.q = f?.q || null;
    const S = perp(D.F);
    D.side = D.q ? -(Math.sign((D.q.pos.x - p.pos.x) * S.x + (D.q.pos.y - p.pos.y) * S.y) || 1) : 1;
    occupy(ctx, [['jab', STILL.jab[3]], ['cross', STILL.cross[3]], ['ride', STILL.rideMax]], { protect: PLAY.still, move: 'scripted' });
    ctx.apply(p, { id: STATUS.still, name: null, cat: 'buff', family: STATUS.still, immune: { stun: true, knockback: true, abilityAnkle: true, failedStealAnkle: true }, dur: STILL.jab[3] + STILL.cross[3] + STILL.rideMax + 1, show: false });
    ctx.onEnd(() => ctx.layer.status.remove(p, STATUS.still, 'end'));
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    // the score transaction first (3 points, bound to the slam's own ball at the rim, registered once)
    D.T = pl.score.open({ by: p, pts: STILL.pts, source: ctx.ab.id, kind: 'basketballunc.stillGotIt', dur: 8 });
    const offR = ctx.bus.on(FINISH_EV.RIM, (e) => {
      if (e.who !== p || D.bound || !e.ok || !e.rec || !D.T || D.T.state !== 'open') return;
      D.bound = true; D.rec = e.rec;
      D.T.bindShot(e.rec, { pts: STILL.pts, onMiss: 'award' });
      e.rec.pts = STILL.pts; e.rec.three = STILL.pts === 3;          // (practice, no match: the rec's own points count)
      ctx.emit('basketballunc:still', { stage: 'rim', at: at(p), eid: D.eid });
    });
    const T = D.T, eid = D.eid, L = ctx.layer;
    const offA = ctx.bus.on('score:award', (e) => { if (e.T === T && !D.said) { D.said = true; offA(); L.bus.emit('basketballunc:still', { who: p, stage: 'score', at: rimOfP(p, ctx.engine), pts: e.pts, eid }); } });
    ctx.onEnd(() => { if (!D.said) offA(); });
    ctx.onEnd(offR);
    ctx.onEnd(() => { if (T.state === 'open' && !D.bound) T.cancel('no dunk'); });
    pl.block.unblockable(p, { by: 'all', dur: STILL.jab[3] + STILL.cross[3] + STILL.rideMax + 1.6, source: ctx.ab.id });
    const J = STILL.jab, F = D.F, S = perp(F), dir = unit(S.x * J[0] * D.side + F.x * J[1], S.y * J[0] * D.side + F.y * J[1]);
    D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, J[2]), dur: J[3], face: ang(F) });
    ctx.emit('basketballunc:still', { stage: 'jab', at: at(p), victim: D.q, dir, eid: D.eid });
    return { ok: true };
  },
  enter: {
    cross(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      stopLeg(ctx);
      const C = STILL.cross, F = toRim(p, E), S = perp(F), dir = unit(S.x * C[0] * D.side + F.x * C[1], S.y * C[0] * D.side + F.y * C[1]);
      D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, C[2]), dur: C[3], face: ang(F) });
      // the defender bites on the crossover: beaten, he holds still while the car comes
      if (D.q && E.inPlay(D.q) && !D.q.down) E.stun(D.q, STILL.beat, { by: p, source: 'basketballunc.stillGotIt', id: 'basketballunc.beaten', name: 'COOKED' });
      ctx.emit('basketballunc:still', { stage: 'cross', at: at(p), victim: D.q, dir, eid: D.eid });
    },
    ride(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx);
      // the car: a cosmetic prop under him (never a collider, never a second body); it carries him at the rim
      const F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - STILL.launchD), T = Math.min(STILL.rideMax - 0.02, d / STILL.carSpeed);
      D.rideT = T;
      pl.forms.set(p, { id: FORM.car, source: 'basketballunc.stillGotIt', by: p, dur: T + 0.25,
        props: [{ id: FORM.car, kind: FORM.car, at: 'feet', behind: true, w: STILL.car.w, h: STILL.car.h, col: PALETTE.car, col2: PALETTE.carHi, rot: ang(F) }] });
      ctx.onEnd(() => playOf(ctx.layer)?.forms.end(p, FORM.car, 'move end'));
      D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: T, face: ang(F) });
      ctx.emit('basketballunc:still', { stage: 'car', at: at(p), dir: F, dur: T, eid: D.eid });
    },
    dunk(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx);
      release(ctx, 'dunk');
      if (!p.ball) { ctx.emit('basketballunc:still', { stage: 'lost', at: at(p), eid: D.eid }); D.T?.cancel?.('ball lost'); return; }
      pl.forms.end(p, FORM.car, 'launch');
      let f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
      if (!f?.ok && !f?.buffered) f = pl.finish.begin(p, { kind: 'dunk' });
      D.launched = !!(f?.ok || f?.buffered);
      ctx.emit('basketballunc:still', { stage: 'launch', at: at(p), ok: D.launched, why: f?.reason ?? null, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'jab' && D.leg?.done) ctx.next();
    else if (ctx.phase === 'cross' && D.leg?.done) ctx.next();
    else if (ctx.phase === 'ride' && (!D.leg || D.leg.done)) ctx.next();
    else if (ctx.phase === 'dunk') {
      // (practice, no match: the made slam's own record says it - the 'score' cue once)
      if (D.rec?.judged && D.rec.scored && !D.said) { D.said = true; ctx.emit('basketballunc:still', { stage: 'score', at: rimOfP(ctx.p, ctx.engine), pts: D.rec.pts ?? STILL.pts, eid: D.eid }); }
      if (!D.launched || (D.T && D.T.state !== 'open') || D.said) ctx.next();
    }
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ Zone: OLDSCHOOL
registerZone({
  id: 'basketballunc.oldschool', name: 'OLDSCHOOL', style: ID, dur: OLDSCHOOL.dur,
  blurb: 'Failed steals on you break the stealer\'s ankles; more range and two more dribbles, but slower with the ball.',
  components: [
    { id: 'ankle', kind: 'general', tag: 'defense', text: `Failed steals on you: the stealer's ankles break (${OLDSCHOOL.ankle} s)` },
    { id: 'range', kind: 'general', tag: 'shoot', text: 'Increased shooting range' },
    { id: 'charges', kind: 'general', tag: 'dribble', text: `+${OLDSCHOOL.charges} dribble move charges` },
    { id: 'slow', kind: 'general', tag: 'move', text: 'Reduced on-ball movement speed' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.apply(p, { id: STATUS.zone, name: 'OLDSCHOOL', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.shoot.range.max': { add: OLDSCHOOL.range }, 'pp.dribble.charges': { add: OLDSCHOOL.charges }, 'pp.move.ballRun': { mul: OLDSCHOOL.ballRun } } });
    if (!pl) return;
    const off = ctx.layer.bus.on(EV.STEAL, (e) => {
      const q = e.who;
      if (!q || q === p || !p.ball || e.result === 'steal' || e.result === 'ankle') return;
      const mine = e.target === p || (e.result === 'whiff' && D2(q.pos, p.pos) <= OLDSCHOOL.whiffR);
      if (!mine || ctx.engine.sameTeam(q, p) || q.down) return;
      const k = playOf(ctx.layer)?.ankle.trigger(q, p, { cause: CAUSE.FAILED_STEAL_ANKLE, dur: OLDSCHOOL.ankle, dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), source: 'basketballunc.oldschool' });
      ctx.layer.bus.emit('basketballunc:zone', { who: p, stage: 'ankle', at: at(q), victim: q, ok: !!k?.ok });
    });
    if (p.anime) p.anime.uncZone = off;
    ctx.layer.bus.emit('basketballunc:zone', { who: p, stage: 'on', zone: 'basketballunc.oldschool', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, STATUS.zone, 'zone end');
    if (p.anime?.uncZone) { p.anime.uncZone(); p.anime.uncZone = null; }
    ctx.layer.bus.emit('basketballunc:zone', { who: p, stage: 'off', zone: 'basketballunc.oldschool', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'BASKETBALL UNC', title: 'Been Running This Court', rarity: 'miracle',
  desc: 'Unorthodox old-school basketball (Basketball: Zero Basketball Unc). "Been running this court longer than you\'ve been dribbling."',
  blurb: 'The cane, the relay, the wheelchair; awakened, the car dunk and the cane block.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'basketballunc.caneEffect', a2: { onBall: 'basketballunc.uncRelay', offBall: 'basketballunc.wheelchairDash' } },
  moves: [['C', 'CANE EFFECT (ball / no ball)'], ['V', 'UNC RELAY (ball) / WHEELCHAIR DASH (no ball)'], ['G', AWAKEN.name], ['C', 'UNC BLOCK (awakened, no ball)'], ['B', 'STILL GOT IT IN ME (awakened)'], ['T', 'OLDSCHOOL']],
  zoneInfo: [{ id: 'basketballunc.oldschool', name: 'OLDSCHOOL', blurb: 'Failed steals break the stealer\'s ankles; +range, +2 dribbles; slower with the ball.' }],
  zones: ['basketballunc.oldschool'],
  awakening: {
    id: 'basketballunc.awaken', name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'basketballunc.caneEffect', offBall: 'basketballunc.uncBlock' }, a2: { onBall: 'basketballunc.uncRelay', offBall: 'basketballunc.wheelchairDash' }, a3: 'basketballunc.stillGotIt' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('basketballunc:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('basketballunc:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
