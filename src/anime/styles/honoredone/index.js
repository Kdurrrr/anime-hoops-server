// HONORED ONE - spatial forces (request 11 §22; docs/anime/honoredone.md). Blue pulls, Red pushes, Purple is the two
// combined. Every move is a play-layer move (the ball, the stuns, the throws and the scores are the play layer's);
// without the play layer each refuses "needs the play layer".
//
//   C  honoredone.lapseDribble     LAPSE DRIBBLE (ball): a calm dribble past; the opponents near are stunned. The key
//                                  becomes LAPSE SHOT for 3 s (one 70 s cooldown for the pair)
//   C  honoredone.lapseShot        LAPSE SHOT (the follow-up): a short hop and a CURVED shot - the ball leaves the way he
//                                  faces, bends out and comes back onto the rim line; from half court, not too close.
//                                  A jump block must meet it where he faces (the straight line to the rim misses it)
//   C  honoredone.lapsePull        LAPSE PULL (no ball): the opponent he looks at (far away too) is drawn in by Blue and
//                                  briefly stunned - with or without the ball (nothing is stolen)
//   V  honoredone.reversalDribble  REVERSAL DRIBBLE (ball): three fast crossovers with red afterimages, then a short
//                                  dash; the opponents close are pushed back and staggered
//   V  honoredone.hollowDash       HOLLOW DASH (no ball): Blue and Red meet, Purple launches him almost half court
//   G  THE STRONGEST OF TODAY      the Awakening (without the ball)
//   C  honoredone.maximumDribble   MAXIMUM DRIBBLE (awakened, ball, once): a Blue core pulls the opponents near in, then
//                                  throws them away, and he dribbles a long way forward
//   V  honoredone.hollowShot       HOLLOW SHOT (awakened, ball, once - a second one if fired again at once): he floats,
//                                  Blue and Red merge, the ball flies as Hollow Purple. Ordinary blocks can't touch it;
//                                  ability blocks (Emperor's Reach, Gum Block) still can
//   B  honoredone.infinityDunk     INFINITY DUNK (awakened, once, an opponent near): the domain - the defender stands
//                                  staggered, he walks calmly past and dunks; three points, one score transaction
//   T  honoredone.infinityVision   INFINITY VISION: ordinary steals can't touch him, faster dribbles and shots
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { PROT, PROT_KIND, EV } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { faceBody, launch, rimOf, flightTime, airborne } from '../../play/shoot.js';
import { protectFinish } from '../../play/finish.js';
import { P } from '../../parity/index.js';
import { ID, PALETTE, LAPSE, LSHOT, PULL, REV, HDASH, AWAKEN, MAXD, HSHOT, IDUNK, INFINITY, PLAY, STATUS, RNG } from './config.js';
import { playOf, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, D2, at, r2, rimDist, toRim, angleBetween, fwdOf } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, perp, lookDir, leg, stopLeg, stickDir, clampLeg, throwTo, watchFinish, followShot, scoreBound, sayScore, dunkNow } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';
import { pickFront } from '../../core/targeting.js';

// ---------------------------------------------------------------- helpers
// his own snapshot left behind (a cosmetic actor, tinted, fading)
function ghost(ctx, from, dur = 0.35, tint = PALETTE.main) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: 0.5, tint, tintA: 0.65, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}
const aimDir = (ctx) => (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || lookDir(ctx.p);
const now = (ctx) => ctx.layer.now();
// standing opponents within r (nearest first)
function oppsNear(p, E, r) {
  return E.opponentsOf(p).filter((q) => E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= r).sort((a, b) => D2(a.pos, p.pos) - D2(b.pos, p.pos));
}
// a stun through the protection matrix (CONTROL): -> true when it landed
function stun(ctx, q, dur, tag) {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  const g = pl?.guard?.check?.(q, GUARD_CATS.CONTROL, { attacker: p });
  if (g && g.out !== 'open') { ctx.emit('honoredone:stun', { stage: 'refused', at: at(q), victim: q, tag }); return false; }
  const s = E.stun(q, dur, { by: p, source: ctx.ab.id, id: STATUS.stun, name: 'STUNNED' });
  ctx.emit('honoredone:stun', { stage: s ? 'hit' : 'resisted', at: at(q), victim: q, tag, dur });
  return !!s;
}
// a displacement through the protection matrix (DISPLACE): q driven to `to` (an engine drive, inside the lines)
function displace(ctx, q, to, speed) {
  const pl = playOf(ctx.layer), E = ctx.engine, p = ctx.p;
  const g = pl?.guard?.check?.(q, GUARD_CATS.DISPLACE, { attacker: p });
  if (g && g.out !== 'open') return { ok: false, why: 'protected' };
  const T = E.clampToBounds(to.x, to.y, 1.2), d = D2(T, q.pos);
  if (d < 0.2) return { ok: true, handle: null };
  const r = E.drive(q, { to: T, speed, dist: d, fullCourt: true });
  return r?.ok ? { ok: true, handle: r.handle } : { ok: false, why: r?.reason || 'busy' };
}
// the opponent he looks at within r and the cone (nearest first): -> q | null
// (request 14 F-A: the forgiving front pick - a touch radius, prediction, cones of at least 0.8 rad)
function lookedAt(p, E, dir, r, cone) {
  return pickFront(p, E, { dir, range: r, cone })?.q || null;
}
function rollMake(ctx, key, chance) {
  const p = ctx.p;
  if (ctx.layer.rng.pending(p, key)) { const v = ctx.rngFor(key).next(); return v === 'make' || v === true; }
  return ctx.rngFor(key).next() < chance;
}

// ================================================================ C (ball): LAPSE DRIBBLE
registerAbility({
  id: 'honoredone.lapseDribble', name: 'LAPSE DRIBBLE', kind: 'base', cooldown: LAPSE.cooldown, icon: ICONS.lapseDribble,
  ai: { cat: 'move', risk: 0.1, dist: LAPSE.stunR },
  desc: 'With the ball: a calm dribble past - the opponents near you are stunned. C becomes Lapse Shot for 3 s.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['past', LAPSE.dur]],
  commitAt: 'past', resolveAt: { phase: 'past', at: 0 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  followups: { ok: 'honoredone.lapseShot' }, followupWindow: LAPSE.window,
  copy: { ok: true, why: 'a dribble move that works alone; the Lapse Shot is withheld', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'lapse');
    D.u = (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || toRim(p, E);
    occupy(ctx, [['past', LAPSE.dur]], { protect: PLAY.lapse, move: 'scripted' });
    ctx.emit('honoredone:lapse', { stage: 'go', at: at(p), dir: D.u, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    const hit = [];
    for (const q of oppsNear(p, E, LAPSE.stunR)) if (stun(ctx, q, LAPSE.stun, 'lapse')) hit.push(q);
    D.leg = leg(ctx, { dir: D.u, dist: clampLeg(ctx, D.u, LAPSE.dist), dur: LAPSE.dur, face: ang(D.u) });
    ctx.emit('honoredone:lapse', { stage: 'stun', at: at(p), n: hit.length, victims: hit, eid: D.eid });
    return { ok: true, result: { stunned: hit.length } };
  },
  step(ctx) { const D = ctx.data; if ('leg' in D && (!D.leg || D.leg.done)) ctx.next(); },
  end(ctx) { stopLeg(ctx); ctx.emit('honoredone:lapse', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); },
});

// ================================================================ C (follow-up): LAPSE SHOT - the curved shot
// The ball's path on the floor plane: the straight ballistic line R -> rim plus a sideways bulge
//   s(w) = A * 6.75 * w * (1 - w)^2   (w = t / tau; widest, A, at a third of the flight; 0 with no sideways speed at the rim)
// placed on the real free ball every step while it flies (its height is the engine's own ballistic arc). The world
// still judges it at the rim; a block can still meet it (the jump volumes sweep the ball where it really is).
const bulge = (w) => 6.75 * w * (1 - w) * (1 - w);
const bulgeD = (w) => 6.75 * (1 - w) * (1 - 3 * w);
function curveSide(ctx, F) {
  const p = ctx.p, n = perp(F);
  if (ctx.intent?.side === 'left') return n;
  if (ctx.intent?.side === 'right') return { x: -n.x, y: -n.y };
  const s = stickDir(ctx);
  if (s && Math.abs(s.x * n.x + s.y * n.y) > 0.3) return (s.x * n.x + s.y * n.y) > 0 ? n : { x: -n.x, y: -n.y };
  // away from the nearest opponent on his side of the line
  const q = oppsNear(p, ctx.engine, 20)[0];
  if (q && ((q.pos.x - p.pos.x) * n.x + (q.pos.y - p.pos.y) * n.y) > 0) return { x: -n.x, y: -n.y };
  return n;
}
registerAbility({
  id: 'honoredone.lapseShot', name: 'LAPSE SHOT', kind: 'followup', cooldown: 0, icon: ICONS.lapseShot,
  ai: { cat: 'shot', risk: 0.15, dist: LSHOT.maxD },
  desc: "A short hop and a curved shot: the ball leaves the way you face, bends out and comes back to the rim. From half court, not too close. A block has to meet it where you face.",
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['jump', LSHOT.jump], ['fly', 4.5]],
  commitAt: 'jump', resolveAt: { phase: 'fly', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: false, why: "Lapse Dribble's follow-up" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    const d = rimDist(p, E);
    if (d > LSHOT.maxD) return LSHOT.far;
    if (d < LSHOT.minD) return LSHOT.near;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'lshot');
    const c = rimOf(E.attackHoop(p)), F = unit(c.x - p.pos.x, c.y - p.pos.y), Dd = Math.hypot(c.x - p.pos.x, c.y - p.pos.y);
    D.n = curveSide(ctx, F);
    D.A = LSHOT.bend * Dd;
    // he faces the curve's start (its tangent): that is where a block has to come from
    const t = { x: F.x * Dd + D.n.x * D.A * bulgeD(0), y: F.y * Dd + D.n.y * D.A * bulgeD(0) };
    D.face = Math.atan2(t.y, t.x);
    faceBody(p, D.face);
    occupy(ctx, [['jump', LSHOT.jump]], { move: 'scripted' });
    // the hop drifts along that facing: the ball in his hands goes where he faces
    D.leg = leg(ctx, { dir: fwdOf(D.face), dist: clampLeg(ctx, fwdOf(D.face), LSHOT.drift), dur: LSHOT.jump, face: D.face });
    // the held ball through the hop is blockable (an ordinary jump that meets it)
    // and so is the first part of its flight - which leaves along his facing (the curve's start), not the rim line
    const off = pl.block.addSource(() => {
      if (ctx.phase === 'jump' && p.ball) return [{ ball: p.ball, by: p, kind: 'shot', held: true }];
      const b = D.fb;
      if (b && D.path && !b.heldBy && !b.shot?.judged && now(ctx) - D.tRel <= D.path.tau * LSHOT.blockFlight) return [{ ball: b, by: p, kind: 'shot', held: false }];
      return [];
    });
    ctx.onEnd(off);
    airborne(p, LSHOT.hop);
    watchFinish(ctx, 'lshot');
    ctx.emit('honoredone:lshot', { stage: 'hop', at: at(p), face: r2(D.face), side: D.n, D: r2(Dd), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'fly');
    if (!p.ball) { D.done = true; if (!D.blocked) ctx.emit('honoredone:lshot', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' }; }
    stopLeg(ctx, 'release');
    faceBody(p, D.face);
    const hoop = E.attackHoop(p), c = rimOf(hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
    const R = { x: p.pos.x + u.x * 0.4, y: p.pos.y + u.y * 0.4, z: (p.z || 0) + LSHOT.relZ };
    // the bulge is measured from the release line (the drift moved him off the line he started on): same side
    const nn = { x: -u.y, y: u.x };
    D.n = nn.x * D.n.x + nn.y * D.n.y >= 0 ? nn : { x: -nn.x, y: -nn.y };
    const plan = pl.shoot.plan(p, { aim: { x: c.x, y: c.y }, hoop, R, speed: 0 });
    const chance = Math.max(0, Math.min(1, LSHOT.base * (1 - (plan?.factors?.contest ?? 0))));
    const make = rollMake(ctx, RNG.lapse, chance);
    const off = P('shoot.missOff') * (ctx.rngFor(RNG.lapse).next() < 0.5 ? 1 : -1);
    const T = make ? { x: c.x, y: c.y, z: c.z } : { x: c.x + u.x * off, y: c.y + u.y * off, z: c.z };
    const Dd = Math.hypot(c.x - R.x, c.y - R.y);
    const tau = flightTime(Dd) * LSHOT.arc;
    const r = launch(pl, p, { R, T, tau, hoop, kind: 'lapseShot', info: { ability: ctx.ab.id, chance: +chance.toFixed(3), make, missBy: make ? null : 'contest', curve: r2(D.A) } });
    if (!r.ok) { D.done = true; ctx.emit('honoredone:lshot', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: r.reason || 'refused' }; }
    D.rec = r.rec; D.fb = r.ball || null; D.tRel = now(ctx);
    D.path = { x: R.x, y: R.y, vx: r.launch.vx, vy: r.launch.vy, tau: r.rec.play?.flightT || tau };
    pl.shoot.track?.(r.rec);
    ctx.emit('honoredone:lshot', { stage: 'release', at: at(p), ball: D.fb, R, side: D.n, A: r2(D.A), tau: r2(D.path.tau), chance: r2(chance), pts: r.rec.pts ?? null, eid: D.eid });
    return { ok: true, result: { chance: r2(chance) } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'fly') return;
    const b = D.fb, Pt = D.path;
    if (b && Pt && !D.straight) {
      const t = now(ctx) - D.tRel, w = t / Pt.tau;
      // the curve ends where the ball's own path takes over: caught, blocked, judged, or the flight's end
      if (b.heldBy || b.shot?.judged || w >= 1 || !ctx.engine.gameBalls().includes(b) || (playOf(ctx.layer)?.ball.markOf?.(b))) D.straight = true;
      else {
        // the world flies the ball (drag, gravity); only its sideways offset from the release-to-rim line is ours
        const s = D.A * bulge(w), ds = (D.A * bulgeD(w)) / Pt.tau;
        const cur = (b.x - Pt.x) * D.n.x + (b.y - Pt.y) * D.n.y, vl = b.vx * D.n.x + b.vy * D.n.y;
        b.x += D.n.x * (s - cur); b.y += D.n.y * (s - cur);
        b.vx += D.n.x * (ds - vl); b.vy += D.n.y * (ds - vl);
      }
    }
    if (D.done || D.blocked || followShot(ctx, 'lshot')) ctx.next();
  },
});

// ================================================================ C (no ball): LAPSE PULL
registerAbility({
  id: 'honoredone.lapsePull', name: 'LAPSE PULL', kind: 'base', cooldown: PULL.cooldown, icon: ICONS.lapsePull,
  ai: { cat: 'control', risk: 0.05, dist: PULL.r },
  desc: 'Without the ball: the opponent you look at - far away too - is drawn to you by Blue and briefly stunned. Ball or not; nothing is stolen.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['cast', PULL.cast], ['pull', 1.2]],
  commitAt: 'cast', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a pull that works alone', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    return lookedAt(ctx.p, ctx.engine, aimDir(ctx), PULL.r, PULL.cone) ? slotBusy(ctx) : PULL.none;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'pull');
    D.q = lookedAt(p, ctx.engine, aimDir(ctx), PULL.r, PULL.cone);
    occupy(ctx, [['cast', PULL.cast], ['pull', 1.2]], { move: 'locked' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('honoredone:pull', { stage: 'cast', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, q = D.q;
    if (!q || !E.inPlay(q) || q.down) { ctx.emit('honoredone:pull', { stage: 'miss', at: at(p), eid: D.eid }); return { ok: false, reason: 'gone' }; }
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    const to = { x: p.pos.x + u.x * PULL.stopAt, y: p.pos.y + u.y * PULL.stopAt };
    const r = displace(ctx, q, to, PULL.speed);
    if (!r.ok) { ctx.emit('honoredone:pull', { stage: 'refused', at: at(q), victim: q, why: r.why, eid: D.eid }); return { ok: false, reason: r.why }; }
    D.pull = r.handle; D.from = at(q);
    ctx.emit('honoredone:pull', { stage: 'pull', at: at(q), victim: q, from: at(p), d: r2(D2(q.pos, p.pos)), eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p, q = D.q;
    if (ctx.phase !== 'pull' || !('from' in D)) return;
    if (!D.pull || D.pull.done || !q || D2(q.pos, p.pos) <= PULL.stopAt + 0.4) ctx.next();
  },
  end(ctx) {
    const D = ctx.data, q = D.q;
    if (D.pull && !D.pull.done) D.pull.stop?.('arrived');
    if ('from' in D && q && ctx.engine.inPlay(q) && !q.down) {
      const ok = stun(ctx, q, PULL.stun, 'pull');
      ctx.emit('honoredone:pull', { stage: 'arrive', at: at(q), victim: q, ok, eid: D.eid });
    }
  },
});

// ================================================================ V (ball): REVERSAL DRIBBLE
registerAbility({
  id: 'honoredone.reversalDribble', name: 'REVERSAL DRIBBLE', kind: 'base', cooldown: REV.cooldown, icon: ICONS.reversalDribble,
  ai: { cat: 'move', risk: 0.1, dist: REV.pushR },
  desc: 'With the ball: three fast crossovers leaving red afterimages, then a short dash - the opponents close are pushed back and staggered.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['step', REV.steps * REV.stepT + 0.05], ['dash', REV.dashT + 0.05]],
  commitAt: 'step', resolveAt: { phase: 'step', at: 0 },
  cancelOn: ['stun', 'dead', 'ballLost'],
  copy: { ok: true, why: 'a dribble move that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'rev');
    D.F = (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || toRim(p, E);
    D.k = 0;
    occupy(ctx, [['step', REV.steps * REV.stepT + 0.05], ['dash', REV.dashT + 0.05]], { protect: PLAY.rev, move: 'scripted' });
    ctx.emit('honoredone:rev', { stage: 'go', at: at(p), dir: D.F, eid: D.eid });
  },
  resolve(ctx) { return { ok: true }; },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase === 'step') {
      if (D.leg && !D.leg.done) return;
      if (D.k >= REV.steps) { ctx.next(); return; }
      // a crossover: forward and to one side, then the other
      const s = D.k % 2 === 0 ? 1 : -1, a = ang(D.F) + s * REV.zig, u = fwdOf(a);
      ghost(ctx, at(p), 0.3, PALETTE.red);
      D.leg = leg(ctx, { dir: u, dist: clampLeg(ctx, u, REV.stepD), dur: REV.stepT, face: ang(D.F) });
      D.k++;
      ctx.emit('honoredone:rev', { stage: 'step', at: at(p), dir: u, k: D.k, eid: D.eid });
      if (!D.leg) ctx.next();
      return;
    }
    if (ctx.phase === 'dash' && D.dashLeg !== undefined && (!D.dashLeg || D.dashLeg.done)) ctx.next();
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      stopLeg(ctx);
      // Red: the opponents close are pushed back (away from him) and staggered
      const hit = [];
      for (const q of oppsNear(p, E, REV.pushR)) {
        const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
        const r = displace(ctx, q, { x: q.pos.x + u.x * REV.push, y: q.pos.y + u.y * REV.push }, REV.pushSpeed);
        if (!r.ok) { ctx.emit('honoredone:rev', { stage: 'refused', at: at(q), victim: q, eid: D.eid }); continue; }
        hit.push(q);
        ctx.emit('honoredone:rev', { stage: 'push', at: at(q), victim: q, dir: u, eid: D.eid });
      }
      D.pushed = hit;
      ghost(ctx, at(p), 0.35, PALETTE.red);
      D.dashLeg = leg(ctx, { dir: D.F, dist: clampLeg(ctx, D.F, REV.dash), dur: REV.dashT, face: ang(D.F) });
      ctx.emit('honoredone:rev', { stage: 'dash', at: at(p), dir: D.F, n: hit.length, eid: D.eid });
    },
  },
  end(ctx) {
    const D = ctx.data;
    stopLeg(ctx);
    if (D.dashLeg && !D.dashLeg.done) D.dashLeg.stop?.('end');
    for (const q of D.pushed || []) if (ctx.engine.inPlay(q) && !q.down) stun(ctx, q, REV.stun, 'rev');
  },
});

// ================================================================ V (no ball): HOLLOW DASH
registerAbility({
  id: 'honoredone.hollowDash', name: 'HOLLOW DASH', kind: 'base', cooldown: HDASH.cooldown, icon: ICONS.hollowDash,
  ai: { cat: 'move', risk: 0.05, dist: HDASH.dist },
  desc: 'Without the ball: Blue and Red meet, and Purple launches you almost half the court the way you look.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['charge', HDASH.charge], ['dash', HDASH.dur + 0.05]],
  commitAt: 'charge', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a movement that works alone', followups: 'none' },
  check(ctx) { return playOf(ctx.layer) ? slotBusy(ctx) : NEEDS_PLAY; },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'hdash');
    D.u = aimDir(ctx);
    occupy(ctx, [['charge', HDASH.charge]], { move: 'locked' });
    faceBody(p, ang(D.u));
    ctx.emit('honoredone:hdash', { stage: 'charge', at: at(p), dir: D.u, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    release(ctx, 'dash');
    D.from = at(p);
    ghost(ctx, D.from, 0.45, PALETTE.violet);
    D.leg = leg(ctx, { dir: D.u, dist: clampLeg(ctx, D.u, HDASH.dist), dur: HDASH.dur, face: ang(D.u), ball: null });
    ctx.emit('honoredone:hdash', { stage: 'go', at: at(p), dir: D.u, eid: D.eid });
    return { ok: true };
  },
  step(ctx) { const D = ctx.data; if (ctx.phase === 'dash' && 'leg' in D && (!D.leg || D.leg.done)) ctx.next(); },
  end(ctx) {
    const D = ctx.data;
    stopLeg(ctx);
    if (D.from) ctx.emit('honoredone:hdash', { stage: 'land', at: at(ctx.p), from: D.from, d: r2(D2(D.from, ctx.p.pos)), eid: D.eid });
  },
});

// ================================================================ awakened C (ball): MAXIMUM DRIBBLE
registerAbility({
  id: 'honoredone.maximumDribble', name: 'MAXIMUM DRIBBLE', kind: 'awakened', cooldown: 0, uses: MAXD.uses, icon: ICONS.maximumDribble,
  ai: { cat: 'move', risk: 0.05, dist: MAXD.r },
  desc: 'Awakened, once, with the ball: a Blue core pulls the opponents near you in, throws them away, and you dribble a long way forward.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['gather', MAXD.gather], ['burst', MAXD.burst], ['run', MAXD.runT + 0.05]],
  commitAt: 'gather', resolveAt: { phase: 'gather', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  copy: { ok: false, why: "an awakened move (Honored One's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'maxd');
    D.F = (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || toRim(p, E);
    occupy(ctx, [['gather', MAXD.gather], ['burst', MAXD.burst], ['run', MAXD.runT + 0.05]], { protect: PLAY.maxRun, move: 'scripted' });
    // the held ball is safe while the core forms (the whole move is his)
    protectRun(ctx, [PROT.STEAL, PROT.STEAL_ABILITY], { dur: MAXD.gather + MAXD.burst + MAXD.runT + 0.1, kind: PROT_KIND.IFRAME, tag: 'maxd' });
    ctx.emit('honoredone:maxd', { stage: 'gather', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    // attraction first: everyone eligible near is drawn to the core
    D.pulled = []; D.drives = [];
    for (const q of oppsNear(p, E, MAXD.r)) {
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      const r = displace(ctx, q, { x: p.pos.x + u.x * MAXD.pullTo, y: p.pos.y + u.y * MAXD.pullTo }, MAXD.pullSpeed);
      if (!r.ok) { ctx.emit('honoredone:maxd', { stage: 'refused', at: at(q), victim: q, eid: D.eid }); continue; }
      D.pulled.push(q); if (r.handle) D.drives.push(r.handle);
      ctx.emit('honoredone:maxd', { stage: 'pull', at: at(q), victim: q, from: at(p), eid: D.eid });
    }
    return { ok: true, result: { pulled: D.pulled.length } };
  },
  enter: {
    // repulsion second: one outward burst throws them away
    burst(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      for (const h of D.drives || []) if (!h.done) h.stop?.('burst');
      for (const q of D.pulled || []) {
        if (!E.inPlay(q) || q.down) continue;
        const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
        const h = pl.ragdoll?.hit?.(q, { by: p, tier: 'heavy', dir: u, to: throwTo(E, q, u, MAXD.throw), dur: MAXD.throwDur, seed: q.seed });
        ctx.emit('honoredone:maxd', { stage: 'throw', at: at(q), victim: q, dir: u, ok: !!h?.ok, eid: D.eid });
      }
      ctx.emit('honoredone:maxd', { stage: 'burst', at: at(p), n: (D.pulled || []).length, eid: D.eid });
    },
    run(ctx) {
      const p = ctx.p, D = ctx.data;
      if (!p.ball) return;
      D.leg = leg(ctx, { dir: D.F, dist: clampLeg(ctx, D.F, MAXD.run), dur: MAXD.runT, face: ang(D.F) });
      ctx.emit('honoredone:maxd', { stage: 'run', at: at(p), dir: D.F, eid: D.eid });
    },
  },
  step(ctx) { const D = ctx.data; if (ctx.phase === 'run' && (!D.leg || D.leg.done)) ctx.next(); },
  end(ctx) { stopLeg(ctx); for (const h of ctx.data.drives || []) if (!h.done) h.stop?.('end'); },
});

// ================================================================ awakened V (ball): HOLLOW SHOT
// "Two times if used immediately": the second use is offered for HSHOT.again s after the first release; after that it is
// gone (the status's end spends it)
function hollowState(ctx) { return ctx.layer.abilities.stateOf(ctx.p, ctx.ab); }
registerAbility({
  id: 'honoredone.hollowShot', name: 'HOLLOW SHOT', kind: 'awakened', cooldown: 0, uses: HSHOT.uses, icon: ICONS.hollowShot,
  ai: { cat: 'shot', risk: 0.05, dist: HSHOT.maxD },
  desc: 'Awakened, with the ball: you float, Blue and Red merge, and the ball flies as Hollow Purple. Ordinary blocks cannot touch it; ability blocks can. Fire it again at once for a second one.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['charge', HSHOT.charge - 0.42], ['float', 0.42], ['fly', 3.5]],
  commitAt: 'charge', resolveAt: { phase: 'fly', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  copy: { ok: false, why: "an awakened move (Honored One's Awakening)" },
  check(ctx) {
    const p = ctx.p, st = hollowState(ctx);
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (st && st.uses < st.usesMax && !(p.anime?.statuses || []).some((s) => s.id === STATUS.again)) return 'used';
    if (rimDist(p, ctx.engine) > HSHOT.maxD) return LSHOT.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'hshot');
    D.second = (p.anime?.statuses || []).some((s) => s.id === STATUS.again);
    ctx.layer.status.remove(p, STATUS.again, 'second');
    faceBody(p, ang(toRim(p, E)));
    occupy(ctx, [['charge', HSHOT.charge - 0.42], ['float', 0.42]], { move: 'locked' });
    // ordinary jump blocks refused from the charge to the judgment (on him, then on the ball); ability volumes not
    protectRun(ctx, HSHOT.protect, { dur: HSHOT.charge + 3.5, tag: 'hshot' });
    // the ball is a block candidate from the charge to the judgment (only an ability volume may take it)
    const pl = playOf(ctx.layer);
    const off = pl.block.addSource(() => {
      if (ctx.phase !== 'fly' && p.ball) return [{ ball: p.ball, by: p, kind: 'shot', held: true }];
      const b = D.fb;
      if (b && !b.heldBy && !b.shot?.judged && ctx.engine.gameBalls().includes(b)) return [{ ball: b, by: p, kind: 'shot', held: false }];
      return [];
    });
    ctx.onEnd(off);
    watchFinish(ctx, 'hshot');
    ctx.emit('honoredone:hshot', { stage: 'charge', at: at(p), second: D.second, D: r2(rimDist(p, E)), eid: D.eid });
  },
  enter: {
    float(ctx) { const p = ctx.p; airborne(p, Math.sqrt(2 * 32.174 * HSHOT.rise)); ctx.emit('honoredone:hshot', { stage: 'merge', at: at(p), eid: ctx.data.eid }); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), L = ctx.layer;
    release(ctx, 'fly');
    if (!p.ball) { D.done = true; if (!D.blocked) ctx.emit('honoredone:hshot', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' }; }
    const hoop = E.attackHoop(p), c = rimOf(hoop), u = unit(c.x - p.pos.x, c.y - p.pos.y);
    const R = { x: p.pos.x + u.x * 0.5, y: p.pos.y + u.y * 0.5, z: (p.z || 0) + HSHOT.relZ };
    const Dd = Math.hypot(c.x - R.x, c.y - R.y);
    const tau = Math.max(HSHOT.arcMin, flightTime(Dd) * HSHOT.arc);
    // Hollow Purple goes in: the only way to stop it is a block that may touch it (an ability volume)
    const r = launch(pl, p, { R, T: { x: c.x, y: c.y, z: c.z }, tau, hoop, kind: 'hollowShot', info: { ability: ctx.ab.id, chance: 1, make: true } });
    if (!r.ok) { D.done = true; ctx.emit('honoredone:hshot', { stage: 'lost', at: at(p), eid: D.eid }); return { ok: false, reason: r.reason || 'refused' }; }
    try { pl.ball.state().ctx?.protect?.add?.(PROT.BLOCK); } catch { /* (no ctx) */ }
    D.rec = r.rec; D.fb = r.ball || null;
    pl.shoot.track?.(r.rec);
    // the second use: offered for HSHOT.again s after the first release, then spent
    const st = hollowState(ctx);
    if (!D.second && st && st.uses > 0 && !ctx.borrowed) {
      ctx.apply(p, { id: STATUS.again, name: 'HOLLOW SHOT AGAIN', cat: 'buff', family: STATUS.again, show: true, dur: HSHOT.again,
        end: (s, q, why) => { if (why !== 'second') { const S = L.abilities.stateOf(q, ctx.ab); if (S) S.uses = 0; } } });
    }
    ctx.emit('honoredone:hshot', { stage: 'release', at: at(p), ball: D.fb, R, tau: r2(tau), D: r2(Dd), second: D.second, pts: r.rec.pts ?? null, eid: D.eid });
    return { ok: true };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'fly') return;
    if (D.done || D.blocked || followShot(ctx, 'hshot')) ctx.next();
  },
  // a first Hollow Shot that never left his hands spends the pair (no second one is offered)
  end(ctx) { const D = ctx.data, st = hollowState(ctx); if (!D.second && !D.rec && st && !ctx.borrowed) st.uses = 0; },
});

// ================================================================ awakened B: INFINITY DUNK
function freezeOff(ctx) {
  const D = ctx.data, pl = playOf(ctx.layer);
  if (D.frozen && D.q) { try { pl?.time?.remove?.(D.q, { by: ctx.p, source: ctx.ab.id }); } catch { /* */ } }
  D.frozen = false;
}
function domainOff(ctx, why) { const D = ctx.data; for (const en of D.dark || []) { try { en.end(why); } catch { /* */ } } D.dark = null; }
registerAbility({
  id: 'honoredone.infinityDunk', name: 'INFINITY DUNK', kind: 'awakened', cooldown: 0, uses: IDUNK.uses, icon: ICONS.infinityDunk,
  ai: { cat: 'finish', risk: 0.05, dist: IDUNK.r },
  desc: 'Awakened, once, with the ball and an opponent near: the domain opens - he stands staggered while you walk calmly past and dunk on him. Three points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['domain', IDUNK.domain], ['walk', IDUNK.walkMax], ['slam', 2.6]],
  commitAt: 'domain', resolveAt: { phase: 'domain', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Honored One's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!oppsNear(p, ctx.engine, IDUNK.r).length) return IDUNK.near;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'idunk');
    D.q = oppsNear(p, E, IDUNK.r)[0];
    occupy(ctx, [['domain', IDUNK.domain]], { move: 'locked' });
    protectRun(ctx, [PROT.STEAL, PROT.STEAL_ABILITY], { dur: IDUNK.domain + 0.1, kind: PROT_KIND.IFRAME, tag: 'domain' });
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    ctx.emit('honoredone:idunk', { stage: 'domain', at: at(p), victim: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    // the domain: every observer's view darkens (presentation through the sim's visibility record), the defender
    // stands staggered - his own time stopped (a TIME attack: a protection window refuses it, and he can play on)
    D.dark = [];
    for (const who of ['opponents', 'team']) {
      try { const en = ctx.layer.visibility?.effect?.({ observers: who, by: p, kind: 'dark', amt: IDUNK.dark, dur: IDUNK.domain + IDUNK.walkMax + 1, source: ctx.ab.id }); if (en) D.dark.push(en); } catch { /* (no visibility) */ }
    }
    if (q && E.inPlay(q) && !q.down) {
      const e = pl.time?.apply?.(q, { scale: 0, by: p, source: ctx.ab.id, dur: IDUNK.freeze, name: 'STAGGERED', attack: GUARD_CATS.TIME });
      D.frozen = !!e;
      ctx.emit('honoredone:idunk', { stage: e ? 'stagger' : 'resisted', at: at(q), victim: q, eid: D.eid });
    }
    return { ok: true, result: { victim: q?.name ?? null } };
  },
  enter: {
    walk(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      release(ctx, 'walk');
      if (!p.ball) { ctx.emit('honoredone:idunk', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      occupy(ctx, [['walk', IDUNK.walkMax]], { protect: PLAY.idunk, move: 'scripted' });
      const F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - IDUNK.to);
      D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(IDUNK.walkMax - 0.05, Math.max(0.15, d / IDUNK.walkSpeed)), face: ang(F) });
      D.walking = !!D.leg;
      scoreBound(ctx, 'idunk', IDUNK.pts);
      watchFinish(ctx, 'idunk');
      ctx.emit('honoredone:idunk', { stage: 'walk', at: at(p), dir: F, eid: D.eid });
    },
    slam(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
      stopLeg(ctx); release(ctx, 'slam');
      freezeOff(ctx);
      if (!D.walking) return;
      if (!p.ball) { ctx.emit('honoredone:idunk', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      // (request 14: the walk's protection carried into the dunk itself - its rise and rim frame)
      const r = dunkNow(ctx, { protect: protectFinish(PLAY.idunk.filter((w) => w[2] === 'walk')) });
      D.launched = r.ok;
      ctx.emit('honoredone:idunk', { stage: 'launch', at: at(p), ok: r.ok, why: r.why, eid: D.eid });
      if (r.ok && q && E.inPlay(q) && !q.down && !(pl.ragdoll?.active?.() || []).includes(q) && D2(q.pos, p.pos) < 14) {
        const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
        pl.ragdoll?.hit?.(q, { by: p, tier: 'heavy', dir: u, to: throwTo(E, q, u, IDUNK.knock), dur: IDUNK.knockDur, seed: q.seed });
      }
    },
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'walk' && (!D.walking || !D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'slam') {
      sayScore(ctx, 'idunk');
      if (!D.launched || D.said || (D.T && D.T.state !== 'open') || followShot(ctx, 'idunk') || D.blocked) ctx.next();
    }
  },
  end(ctx, why) {
    stopLeg(ctx); freezeOff(ctx); domainOff(ctx, why || 'end');
    ctx.emit('honoredone:idunk', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid });
  },
});

// ================================================================ Zone: INFINITY VISION
registerZone({
  id: 'honoredone.infinityVision', name: 'INFINITY VISION', style: ID, dur: INFINITY.dur,
  blurb: 'Untouchable: ordinary steals cannot reach you. Faster dribbling and faster shooting.',
  components: [
    { id: 'untouchable', kind: 'general', tag: 'defense', text: 'Ordinary steals cannot touch you (ability steals and blocks still can)' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'Faster dribbling' },
    { id: 'shoot', kind: 'general', tag: 'shoot', text: 'Faster shooting' },
  ],
  start(ctx) {
    const p = ctx.p, L = ctx.layer, pl = playOf(L);
    ctx.apply(p, { id: STATUS.zone, name: 'INFINITY', cat: 'buff', family: STATUS.zone, show: false, dur: ctx.left,
      caps: { 'pp.dribble.speedMul': { mul: INFINITY.dribble }, 'pp.shoot.prep': { mul: INFINITY.shoot }, 'pp.shoot.release': { mul: INFINITY.shoot } } });
    const source = `${STATUS.zone}@${L.now().toFixed(4)}`;
    if (pl) pl.protect.open(p, PROT.STEAL, { dur: ctx.left, kind: PROT_KIND.IFRAME, source, act: 'honoredone.infinityVision' });
    // the boundary shows where a contact was stopped (presentation reads the event)
    const off = L.bus.on(EV.STEAL, (e) => { if (e.target === p && e.result === 'refused' && !e.ability) L.bus.emit('honoredone:zone', { who: p, stage: 'ripple', at: at(p), by: e.who || null }); });
    if (p.anime) p.anime.honoredInfinity = { off, source };
    L.bus.emit('honoredone:zone', { who: p, stage: 'on', zone: 'honoredone.infinityVision', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, L = ctx.layer, Z = p.anime?.honoredInfinity;
    Z?.off?.();
    if (Z) playOf(L)?.protect.closeSource(p, Z.source, 'zone end');
    if (p.anime) p.anime.honoredInfinity = null;
    L.status.remove(p, STATUS.zone, 'zone end');
    L.bus.emit('honoredone:zone', { who: p, stage: 'off', zone: 'honoredone.infinityVision', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'HONORED ONE', title: 'The Strongest of Today', rarity: 'limited', limited: true,
  desc: 'Spatial forces (Basketball: Zero Honored One): Blue pulls, Red pushes, Purple launches - a curved shot and Hollow Purple.',
  blurb: 'Lapse Dribble into the curved Lapse Shot, Lapse Pull, Reversal Dribble, Hollow Dash; awakened (without the ball) Maximum Dribble, Hollow Shot and the Infinity Dunk.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'honoredone.lapseDribble', offBall: 'honoredone.lapsePull' }, a2: { onBall: 'honoredone.reversalDribble', offBall: 'honoredone.hollowDash' } },
  moves: [['C', 'LAPSE DRIBBLE -> LAPSE SHOT (ball) / LAPSE PULL (no ball)'], ['V', 'REVERSAL DRIBBLE (ball) / HOLLOW DASH (no ball)'], ['G', AWAKEN.name], ['C', 'MAXIMUM DRIBBLE (awakened, ball, once)'], ['V', 'HOLLOW SHOT (awakened, ball, once - twice at once)'], ['B', 'INFINITY DUNK (awakened, once)'], ['T', 'INFINITY VISION']],
  zoneInfo: [{ id: 'honoredone.infinityVision', name: 'INFINITY VISION', blurb: 'Ordinary steals cannot touch you; faster dribbles and shots.' }],
  zones: ['honoredone.infinityVision'],
  awakening: {
    id: 'honoredone.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'honoredone.maximumDribble', offBall: 'honoredone.lapsePull' }, a2: { onBall: 'honoredone.hollowShot', offBall: 'honoredone.hollowDash' }, a3: 'honoredone.infinityDunk' },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('honoredone:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('honoredone:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
