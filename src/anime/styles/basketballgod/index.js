// BASKETBALL GOD (request 11 §21; docs/anime/basketballgod.md). Every move is a play-layer move (the ball, the steals,
// the dunks and the scores are the play layer's); without the play layer each refuses "needs the play layer".
//
//   C  basketballgod.reverseDunk     REVERSE DUNK (ball; inside the arc): four thunderous dribbles at the rim (steal
//                                    i-frames through them), then the reverse dunk - a real dunk: blockable as any
//   V  basketballgod.shammgod        SHAMMGOD (ball; two uses): the ball pushed out to one side, pulled back across
//                                    with the other hand, the cut the other way; the man in front ankle-broken. Its
//                                    dribble frames cover the front and the sides only: a steal from BEHIND goes through
//   G  REAL BASKETBALL               the Awakening (without the ball): the Jeep entrance
//   C  basketballgod.dunkOverHeaven  DUNK OVER HEAVEN (awakened, ball, centre court; once): the flight through the sky
//                                    to the rim - unblockable, the ball held: the dunk scores (one judged dunk)
//   B  basketballgod.gods3           GOD'S 3 (awakened, ball, inside the arc, a man in front; once): he is ankle-broken,
//                                    the Jeep drives in, the ball is banked off its roof into the rim - three points
//                                    through one score transaction
//   T  basketballgod.realBasketball  REAL BASKETBALL: unblockable dunks (counters: Majestic, Unbreakable), longer range, faster
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, ACT, CAUSE, PROT, PROT_KIND } from '../../play/contracts.js';
import { faceBody, rimOf } from '../../play/shoot.js';
import { ID, PALETTE, REVERSE, SHAMMGOD, AWAKEN, HEAVEN, GODS3, ZONE, PLAY, STATUS, FORM } from './config.js';
import { playOf, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, D2, at, rimOfP, rimDist, toRim, opponentInFront, beyondArc, fwdOf } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, perp, leg, stopLeg, clampLeg, stickDir, watchFinish, followShot, scriptedBasket } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
const teamOf = (pl, p) => { const m = pl?.match?.current?.(); const t = m?.teamOf ? m.teamOf(p) : -1; return t === 0 || t === 1 ? t : null; };
const standing = (E, q) => !!q && E.inPlay(q) && !q.down;
// the man in front: along his facing, else along the rim line
function manInFront(p, E, r, cone) {
  const f = fwdOf(p.bodyFacing ?? p.facing ?? 0);
  return (opponentInFront(p, E, f, { range: r, cone }) || opponentInFront(p, E, toRim(p, E), { range: r, cone }))?.q || null;
}
// a gold afterimage where he stands (a cosmetic actor: his own snapshot, fading)
function ghost(ctx, from, dur = 0.3) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: 0.5, tint: PALETTE.main, tintA: 0.55, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}
// centre court: within HEAVEN.r of the spot between the two baskets (a one-basket court: far enough from its rim)
function atCentre(p, E) {
  const a = rimOfP(p, E), dh = E.defendHoop?.(p), d = dh ? rimOf(dh) : null;
  if (!a) return false;
  if (!d || D2(a, d) < 10) return D2(p.pos, a) >= HEAVEN.minD;
  return D2(p.pos, { x: (a.x + d.x) / 2, y: (a.y + d.y) / 2 }) <= HEAVEN.r;
}

// ================================================================ C (ball): REVERSE DUNK
const REV_PH = REVERSE.beats.map((d, i) => [`d${i + 1}`, d]);
function reverseBeat(ctx, i) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  stopLeg(ctx);
  if (!p.ball) { D.lost = true; return; }
  const F = toRim(p, E), travel = Math.max(0, rimDist(p, E) - REVERSE.to), n = REVERSE.beats.length - i;
  // the ball changes sides every beat; with no room left the legs swing wider (the four still land)
  const s = i % 2 ? -1 : 1, a = s * REVERSE.lean * (travel > 2 ? 1 : 2.2);
  const dir = rot(F, a), dist = Math.max(0.4, Math.min(REVERSE.step, travel / n));
  ghost(ctx, at(p), 0.22);
  D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, dist), dur: REVERSE.beats[i], face: ang(F) });
  ctx.emit('basketballgod:reverse', { stage: 'dribble', n: i + 1, power: (i + 1) / REVERSE.beats.length, side: s, at: at(p), eid: D.eid });
}
registerAbility({
  id: 'basketballgod.reverseDunk', name: 'REVERSE DUNK', kind: 'base', cooldown: REVERSE.cooldown, icon: ICONS.reverseDunk,
  ai: { cat: 'finish', risk: 0.3, dist: 22 },
  desc: 'Inside the arc: four thunderous dribbles at the rim (no steals through them), then a reverse dunk. It can be blocked.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [...REV_PH, ['launch', REVERSE.rise + REVERSE.hang + 1.8]],
  commitAt: 'd1', resolveAt: { phase: 'd1', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'a drive and a real dunk that work alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (beyondArc(p, ctx.engine)) return REVERSE.arc;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'reverse');
    occupy(ctx, REV_PH, { protect: PLAY.reverse, move: 'scripted' });
    ctx.emit('basketballgod:reverse', { stage: 'start', at: at(p), eid: D.eid });
  },
  resolve(ctx) { reverseBeat(ctx, 0); return { ok: true }; },
  enter: {
    d2: (ctx) => reverseBeat(ctx, 1), d3: (ctx) => reverseBeat(ctx, 2), d4: (ctx) => reverseBeat(ctx, 3),
    launch(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx); release(ctx, 'launch');
      if (!p.ball) { D.launched = false; ctx.emit('basketballgod:reverse', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      watchFinish(ctx, 'reverse');
      // the real dunk (the block rules, the judge, the impact): a powerful leap, the reverse finish
      const f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: REVERSE.rise, hang: REVERSE.hang, args: { force: true } });
      D.launched = !!(f?.ok || f?.buffered);
      ctx.emit('basketballgod:reverse', { stage: 'launch', at: at(p), ok: D.launched, why: f?.reason ?? null, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'launch' && (!D.launched || D.blocked || followShot(ctx, 'reverse'))) ctx.next();
    else if (D.lost && ctx.phase !== 'launch') ctx.next();
  },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ V (ball): SHAMMGOD
registerAbility({
  id: 'basketballgod.shammgod', name: 'SHAMMGOD', kind: 'base', cooldown: SHAMMGOD.cooldown, charges: SHAMMGOD.charges, icon: ICONS.shammgod,
  ai: { cat: 'move', risk: 0.25, dist: SHAMMGOD.ankleR },
  desc: 'The ball pushed out, pulled back across with the other hand, the cut the other way - the man in front falls. Two uses. A steal from behind still gets through.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['push', SHAMMGOD.push[0]], ['pull', SHAMMGOD.pull[0]], ['cut', SHAMMGOD.cut[0]], ['tail', 0.06]],
  commitAt: 'push', resolveAt: { phase: 'push', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a dribble move that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'shammgod');
    D.F = stickDir(ctx) || toRim(p, E);
    D.q = manInFront(p, E, SHAMMGOD.ankleR, SHAMMGOD.cone);
    // the side of the push: away from the man in front's near shoulder (deterministic), else seeded per use
    if (D.q) { const v = unit(D.q.pos.x - p.pos.x, D.q.pos.y - p.pos.y), S = perp(D.F); D.s = (S.x * v.x + S.y * v.y) >= 0 ? -1 : 1; }
    else D.s = ctx.rngFor('basketballgod.shammgod.side').pick([1, -1]);
    const T = SHAMMGOD.push[0] + SHAMMGOD.pull[0] + SHAMMGOD.cut[0];
    occupy(ctx, [['push', SHAMMGOD.push[0]], ['pull', SHAMMGOD.pull[0]], ['cut', SHAMMGOD.cut[0]]], { move: 'scripted' });
    // the dribble frames: a steal into them fails and ankle-breaks the stealer - from the front and the sides only
    D.src = `${ctx.ab.id}#frames@${ctx.layer.now().toFixed(4)}`;
    for (const cat of [PROT.STEAL, PROT.STEAL_ABILITY]) pl.protect.open(p, cat, { dur: T, kind: PROT_KIND.DRIBBLE, source: D.src, act: ctx.ab.id, exposed: SHAMMGOD.exposed });
    ctx.onEnd(() => playOf(ctx.layer)?.protect.closeSource(p, D.src, 'ability end'));
    ctx.emit('basketballgod:shammgod', { stage: 'start', at: at(p), side: D.s, victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    const dir = rot(D.F, D.s * SHAMMGOD.side);
    D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, SHAMMGOD.push[1]), dur: SHAMMGOD.push[0], face: ang(D.F) });
    ctx.emit('basketballgod:shammgod', { stage: 'push', at: at(p), side: D.s, dir, eid: D.eid });
    return { ok: true, result: { side: D.s } };
  },
  enter: {
    pull(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
      stopLeg(ctx);
      const dir = rot(D.F, -D.s * 1.45);
      ghost(ctx, at(p), 0.25);
      D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, SHAMMGOD.pull[1]), dur: SHAMMGOD.pull[0], face: ang(rot(D.F, -D.s * 0.5)) });
      // the defender bit on the push: he falls toward it
      let k = null;
      if (standing(E, q) && D2(q.pos, p.pos) <= SHAMMGOD.ankleR + 1.5) k = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: rot(D.F, D.s * 1.2), source: ctx.ab.id });
      D.ankled = !!k?.ok;
      ctx.emit('basketballgod:shammgod', { stage: 'pull', at: at(p), side: D.s, victim: q, ankle: D.ankled, why: k && !k.ok ? k.reason : null, eid: D.eid });
    },
    cut(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx);
      const dir = rot(D.F, -D.s * 0.6);
      ghost(ctx, at(p), 0.3);
      D.leg = leg(ctx, { dir, dist: clampLeg(ctx, dir, SHAMMGOD.cut[1]), dur: SHAMMGOD.cut[0], face: ang(dir) });
      ctx.emit('basketballgod:shammgod', { stage: 'cut', at: at(p), dir, eid: D.eid });
    },
    tail(ctx) { stopLeg(ctx); release(ctx, 'tail'); ctx.emit('basketballgod:shammgod', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); },
  },
  step(ctx) { if (!ctx.p.ball && ctx.phase !== 'tail') { stopLeg(ctx); ctx.next(); } },
  end(ctx) { stopLeg(ctx); },
});

// ================================================================ awakened C (ball): DUNK OVER HEAVEN
registerAbility({
  id: 'basketballgod.dunkOverHeaven', name: 'DUNK OVER HEAVEN', kind: 'awakened', cooldown: 0, uses: HEAVEN.uses, icon: ICONS.dunkOverHeaven,
  ai: { cat: 'finish', risk: 0.05, dist: 50 },
  desc: 'Once per Awakening, with the ball at center court: you fly through the sky to the rim and dunk it - nothing blocks it.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['gather', HEAVEN.gather], ['flight', HEAVEN.rise + HEAVEN.hang + 2.2]],
  commitAt: 'gather', resolveAt: { phase: 'flight', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Basketball God's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!atCentre(p, ctx.engine)) return HEAVEN.centre;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'heaven');
    occupy(ctx, [['gather', HEAVEN.gather]], { protect: PLAY.heaven, move: 'locked' });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('basketballgod:heaven', { stage: 'gather', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'flight');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const T = HEAVEN.rise + HEAVEN.hang + 0.5;
    // nothing touches it: no block of any kind, no steal; the ball stays in the hands to the rim
    pl.block.unblockable(p, { by: 'all', dur: T, source: ctx.ab.id });
    protectRun(ctx, [PROT.STEAL, PROT.STEAL_ABILITY, PROT.BALL], { dur: T, kind: PROT_KIND.IFRAME, tag: 'heaven' });
    watchFinish(ctx, 'heaven');
    const f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: HEAVEN.rise, hang: HEAVEN.hang, args: { force: true } });
    D.launched = !!(f?.ok || f?.buffered);
    if (!D.launched) return { ok: false, reason: f?.reason || 'no dunk' };
    ctx.emit('basketballgod:heaven', { stage: 'launch', at: at(p), to: rimOfP(p, ctx.engine), eid: D.eid });
    return { ok: true };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'flight' && (!D.launched || D.blocked || followShot(ctx, 'heaven'))) ctx.next();
  },
});

// ================================================================ awakened B (ball): GOD'S 3
// the Jeep's spot: part of the way to the rim and off to the side (the open side of the man in front), broadside on
function jeepSpot(p, E, q) {
  const c = rimOfP(p, E), F = toRim(p, E), S = perp(F), d = D2(p.pos, c);
  const side = q ? (((q.pos.x - p.pos.x) * S.x + (q.pos.y - p.pos.y) * S.y) >= 0 ? -1 : 1) : 1;
  const a = Math.min(11, d * GODS3.ahead);
  const M = E.clampToBounds(p.pos.x + F.x * a + S.x * side * GODS3.aside, p.pos.y + F.y * a + S.y * side * GODS3.aside, 2);
  return { M, rot: ang(F) + Math.PI / 2 * side, side };
}
registerAbility({
  id: 'basketballgod.gods3', name: "GOD'S 3", kind: 'awakened', cooldown: 0, uses: GODS3.uses, icon: ICONS.gods3,
  ai: { cat: 'finish', risk: 0.05, dist: GODS3.r },
  desc: "Once per Awakening, with the ball inside the arc and a man in front of you: his ankles go, the Jeep drives in and the ball banks off its roof into the rim - three points.",
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['drib', GODS3.drib], ['jeep', GODS3.jeep], ['throw', GODS3.throwAt], ['flight', GODS3.T + 0.6]],
  commitAt: 'drib', resolveAt: { phase: 'jeep', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Basketball God's Awakening)" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (beyondArc(p, E)) return GODS3.arc;
    if (!manInFront(p, E, GODS3.r, GODS3.cone)) return GODS3.front;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'gods3');
    D.q = manInFront(p, E, GODS3.r, GODS3.cone);
    occupy(ctx, [['drib', GODS3.drib], ['jeep', GODS3.jeep], ['throw', GODS3.throwAt]], { protect: PLAY.gods3, move: 'locked' });
    faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('basketballgod:gods3', { stage: 'drib', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the break: he falls the way the dribble sent him
    let k = null;
    if (standing(E, q)) { const S = perp(toRim(p, E)); k = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dur: GODS3.ankle, dir: S, source: ctx.ab.id }); }
    // the Jeep: a prop of his (never a body, a collider or a ball), there until the ball is through
    const J = jeepSpot(p, E, q), life = GODS3.jeep + GODS3.throwAt + GODS3.T + 0.6;
    D.via = { x: J.M.x, y: J.M.y, z: GODS3.roof + 0.4 };
    const dx = J.M.x - p.pos.x, dy = J.M.y - p.pos.y;
    D.jeep = pl.forms?.set(p, { id: FORM.jeep, source: ctx.ab.id, by: p, dur: life,
      props: [{ id: 'jeep', kind: FORM.jeep, at: 'feet', dx, dy, behind: dy < 0, w: GODS3.len, h: GODS3.roof, rot: J.rot, dur: life, arrive: GODS3.jeep, col: PALETTE.jeep, col2: PALETTE.main }] });
    ctx.emit('basketballgod:gods3', { stage: 'jeep', at: { x: J.M.x, y: J.M.y }, rot: J.rot, victim: q, ankle: !!k?.ok, eid: D.eid });
    return { ok: true, result: { victim: q?.name ?? null, ankle: !!k?.ok } };
  },
  enter: {
    throw(ctx) {
      const p = ctx.p, D = ctx.data;
      if (D.via) faceBody(p, Math.atan2(D.via.y - p.pos.y, D.via.x - p.pos.x));
      ctx.emit('basketballgod:gods3', { stage: 'windup', at: at(p), eid: D.eid });
    },
    flight(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      release(ctx, 'flight');
      if (!p.ball || !D.via) { D.done = true; ctx.emit('basketballgod:gods3', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      const u = unit(D.via.x - p.pos.x, D.via.y - p.pos.y);
      const r = pl.ball.release(p, 'toss', { vel: { vx: u.x * 10, vy: u.y * 10, vz: 6 } });
      if (!r?.ok || !r.ball) { D.done = true; ctx.emit('basketballgod:gods3', { stage: 'lost', at: at(p), why: r?.reason, eid: D.eid }); return; }
      D.F = scriptedBasket(ctx, { ball: r.ball, hoop: E.attackHoop(p), T: GODS3.T, apexZ: GODS3.apex, pts: GODS3.pts, team: teamOf(pl, p), holdBy: p, by: p, move: 'gods3', eid: D.eid, via: D.via, viaT: GODS3.via });
      ctx.emit('basketballgod:gods3', { stage: 'release', at: at(p), to: D.via, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'flight') return;
    if (D.done || !D.F) { ctx.next(); return; }
    if (D.F.step() !== 'flying') ctx.next();
  },
  // the Jeep leaves with the ball through; a broken move takes it away at once
  end(ctx) { const D = ctx.data; if (D.jeep && D.F?.state !== 'scored') playOf(ctx.layer)?.forms?.end(ctx.p, FORM.jeep, 'move end'); },
});

// ================================================================ Zone: REAL BASKETBALL
registerZone({
  id: 'basketballgod.realBasketball', name: 'REAL BASKETBALL', style: ID, dur: ZONE.dur,
  blurb: 'Unblockable dunks, longer shooting range and faster speed.',
  components: [
    { id: 'dunk', kind: 'general', tag: 'finish', text: 'Unblockable dunks (only Majestic and Unbreakable reach them)' },
    { id: 'range', kind: 'general', tag: 'shoot', text: 'Longer shooting range' },
    { id: 'speed', kind: 'general', tag: 'move', text: 'Faster' },
  ],
  start(ctx) {
    const p = ctx.p, L = ctx.layer;
    ctx.apply(p, { id: STATUS.zone, name: 'REAL BASKETBALL', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.shoot.range.max': { add: ZONE.range }, 'pp.move.run': { mul: ZONE.speed }, 'pp.move.ballRun': { mul: ZONE.speed } } });
    // every dunk of his while it lasts: a window against every block from its start to its end, with the documented
    // special counters (Majestic, Lock's Unbreakable) listed - they, and only they, still meet it (q14-protect3)
    let n = 0;
    const offS = L.bus.on(EV.ACT_START, (e) => {
      if (e.who !== p || e.act !== ACT.DUNK || !p.anime?.godReal) return;
      const pl = playOf(L); if (!pl) return;
      const src = `basketballgod.realBasketball#${++n}`;
      pl.block.unblockable(p, { by: ZONE.dunkBy, dur: ZONE.dunkDur, source: src, counters: ZONE.counters, untilAct: ACT.DUNK });
      p.anime.godReal.src = src;
      L.bus.emit('basketballgod:zone', { who: p, stage: 'dunk', at: at(p), zone: 'basketballgod.realBasketball' });
    });
    const offE = L.bus.on(EV.ACT_END, (e) => {
      const S = p.anime?.godReal;
      if (e.who !== p || e.act !== ACT.DUNK || !S?.src) return;
      playOf(L)?.protect.closeSource(p, S.src, 'dunk end'); S.src = null;
    });
    if (p.anime) p.anime.godReal = { off: () => { offS(); offE(); }, src: null };
    L.bus.emit('basketballgod:zone', { who: p, stage: 'on', zone: 'basketballgod.realBasketball', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, S = p.anime?.godReal;
    S?.off?.();
    if (S?.src) playOf(ctx.layer)?.protect.closeSource(p, S.src, 'zone end');
    if (p.anime) p.anime.godReal = null;
    ctx.layer.status.remove(p, STATUS.zone, 'zone end');
    ctx.layer.bus.emit('basketballgod:zone', { who: p, stage: 'off', zone: 'basketballgod.realBasketball', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'BASKETBALL GOD', title: 'Real Basketball', rarity: 'limited', limited: true,
  desc: 'The god of the game (Basketball: Zero Basketball God): four thunderous dribbles into a reverse dunk, the Shammgod, and when awakened the Jeep.',
  blurb: 'Reverse Dunk inside the arc, the Shammgod twice; awakened, Dunk Over Heaven from center court and God\'s 3 off the Jeep.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'basketballgod.reverseDunk', a2: 'basketballgod.shammgod' },
  moves: [['C', 'REVERSE DUNK (inside the arc)'], ['V', 'SHAMMGOD (two uses)'], ['G', AWAKEN.name], ['C', 'DUNK OVER HEAVEN (awakened, center court)'], ['B', "GOD'S 3 (awakened, inside the arc)"], ['T', 'REAL BASKETBALL']],
  zoneInfo: [{ id: 'basketballgod.realBasketball', name: 'REAL BASKETBALL', blurb: 'Unblockable dunks, longer shooting range and faster speed.' }],
  zones: ['basketballgod.realBasketball'],
  awakening: {
    id: 'basketballgod.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: 'basketballgod.dunkOverHeaven', a2: 'basketballgod.shammgod', a3: 'basketballgod.gods3' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('basketballgod:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('basketballgod:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
