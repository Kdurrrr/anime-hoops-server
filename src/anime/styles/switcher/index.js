// SWITCHER - position exchange and teamwork (request 11 §25; docs/anime/switcher.md). The clap swaps two real bodies
// in one transaction (play.space.swap); the Awakening's friend is a cosmetic companion drawn with his own renderer
// (play.actors) - never an extra player, never a ball handler. Every move is a play-layer move; without the play layer
// each refuses "needs the play layer".
//
//   C  switcher.cursedDash    CURSED DASH (ball or not): a long dash, about half the court; each opponent it meets is
//                             rolled ONCE - a 50% trip
//   V  switcher.switch        SWITCH: the teammate you look at and you exchange places at once (the ball stays with
//                             its holder). Not with a man dribbling, not with a protected handler; too far / nobody
//                             looked at: refused with the game's toasts
//   G  MY POOKIE              the Awakening (without the ball): the friend appears
//   C  switcher.brothers      BROTHERS (awakened, ball, once, half court): he runs in with the friend, they exchange
//                             places on the way, he dunks (two points, one score transaction)
//   V  switcher.imagination   IMAGINATION (awakened, ball, once, half court): a parallel run, clap after clap the
//                             places exchange, the last one lands on the arc - three points
//   (no personalized Zone: the ordinary pool)
import { registerStyle } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { PROT, PROT_KIND, ACT } from '../../play/contracts.js';
import { protectFinish } from '../../play/finish.js';
import { GUARD_CATS } from '../../play/guard.js';
import { faceBody, rimOf } from '../../play/shoot.js';
import { ID, PALETTE, CDASH, SWITCH, AWAKEN, FRIEND, BROTHERS, IMAGINE, PLAY, RNG } from './config.js';
import { playOf, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, D2, at, r2, rimDist, toRim, angleBetween, fwdOf } from './court.js';
import { NEEDS_PLAY, notCleared, eidOf, ang, perp, lookDir, leg, stopLeg, stickDir, clampLeg, throwTo, watchFinish, followShot, scoreBound, sayScore, dunkNow, scriptedBasket } from './kit.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

// ---------------------------------------------------------------- helpers
const now = (ctx) => ctx.layer.now();
const aimDir = (ctx) => (Number.isFinite(ctx.intent?.aim) ? fwdOf(ctx.intent.aim) : null) || stickDir(ctx) || lookDir(ctx.p);
const teamOf = (pl, p) => { const m = pl?.match?.current?.(); const t = m?.teamOf ? m.teamOf(p) : -1; return t === 0 || t === 1 ? t : null; };
function ghost(ctx, from, dur = 0.3, tint = PALETTE.main) {
  const p = ctx.p;
  try { playOf(ctx.layer)?.actors?.spawn({ owner: p, source: ctx.ab.id, by: p, at: { x: from.x, y: from.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: 0.45, tint, tintA: 0.65, pose: 'snapshot' } }); } catch { /* (no actors) */ }
}
// the friend: a cosmetic companion at `pos` (his own puppet, tinted violet; no collider, no hands, no catch)
function friend(ctx, pos, dur) {
  const p = ctx.p, E = ctx.engine, T = E.clampToBounds(pos.x, pos.y, 1.2);
  try { return playOf(ctx.layer)?.actors?.spawn({ owner: p, kind: 'cine', source: ctx.ab.id, by: p, at: { x: T.x, y: T.y }, follow: 'none', facing: p.bodyFacing ?? p.facing ?? 0, dur, look: { alpha: FRIEND.alpha, tint: FRIEND.tint, tintA: FRIEND.tintA, pose: 'live' } }) || null; } catch { return null; }
}
// one exchange with the friend: he is where the friend was, the friend where he was (the ball stays in his hands)
function exchange(ctx, Fr, face) {
  const p = ctx.p, E = ctx.engine;
  if (!Fr || Fr.state === 'ended') return false;
  const a = at(p), b = { x: Fr.pos.x, y: Fr.pos.y };
  E.blink(p, b.x, b.y, { stop: true, face });
  try { Fr.move(a.x, a.y, face); } catch { /* */ }
  ctx.emit('switcher:clap', { stage: 'swap', at: at(p), from: a, other: b, eid: ctx.data.eid });
  return true;
}
function rollTrip(ctx) {
  if (ctx.layer.rng.pending(ctx.p, RNG.trip)) { const v = ctx.rngFor(RNG.trip).next(); return v === 'trip' || v === true; }
  return ctx.rngFor(RNG.trip).next() < CDASH.chance;
}
// the teammate he looks at: -> { q } | { why }
export function switchTarget(p, E, pl) {
  const f = lookDir(p);
  let best = null, bd = Infinity, far = false;
  for (const q of E.teammatesOf(p)) {
    if (q === p || !E.inPlay(q) || q.down) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
    if (d < 0.5 || angleBetween(f, { x: dx, y: dy }) > SWITCH.cone) continue;
    if (d > SWITCH.r) { far = true; continue; }
    if (d < bd) { bd = d; best = q; }
  }
  if (!best) return { why: far ? SWITCH.far : SWITCH.look };
  if (best.ball && pl.actions.is(best, ACT.DRIBBLE)) return { why: SWITCH.dribbling };
  if (pl.protect.has(best, PROT.BALL)) return { why: SWITCH.protectedMsg };
  return { q: best };
}

// ================================================================ C (ball or not): CURSED DASH
registerAbility({
  id: 'switcher.cursedDash', name: 'CURSED DASH', kind: 'base', cooldown: CDASH.cooldown, icon: ICONS.cursedDash,
  ai: { cat: 'move', risk: 0.1, dist: CDASH.dist },
  desc: 'With or without the ball: a long dash, about half the court. Each opponent it meets may trip (a 50% roll, once each).',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['dash', CDASH.dur + 0.05], ['tail', 0.05]],
  commitAt: 'dash', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'a dash that works alone', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'dash');
    D.u = aimDir(ctx); D.met = new Set(); D.tripped = [];
    occupy(ctx, [['dash', CDASH.dur + 0.05]], { protect: p.ball ? PLAY.dash : [], move: 'scripted' });
    ghost(ctx, at(p), 0.35, PALETTE.crimson);
    D.leg = leg(ctx, { dir: D.u, dist: clampLeg(ctx, D.u, CDASH.dist), dur: CDASH.dur, face: ang(D.u), ball: p.ball ? 'carry' : null });
    ctx.emit('switcher:dash', { stage: 'go', at: at(p), dir: D.u, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (ctx.phase !== 'dash') return;
    // each opponent he meets: one roll, never again this dash
    for (const q of E.opponentsOf(p)) {
      if (D.met.has(q) || !E.inPlay(q) || q.down || D2(q.pos, p.pos) > CDASH.r) continue;
      D.met.add(q);
      const trip = rollTrip(ctx);
      let fell = false;
      if (trip && pl.ragdoll && !(pl.ragdoll.active?.() || []).includes(q)) {
        const g = pl.guard?.check?.(q, GUARD_CATS.DISPLACE, { attacker: p });
        if (!g || g.out === 'open') {
          const u = unit(q.pos.x - p.pos.x + D.u.x * 0.5, q.pos.y - p.pos.y + D.u.y * 0.5);
          fell = !!pl.ragdoll.hit(q, { by: p, tier: 'light', dir: u, to: throwTo(E, q, u, CDASH.knock), dur: CDASH.trip, seed: q.seed })?.ok;
        }
      }
      if (fell) D.tripped.push(q);
      ctx.emit('switcher:dash', { stage: fell ? 'trip' : 'pass', at: at(q), victim: q, rolled: trip, eid: D.eid });
    }
    if (!D.leg || D.leg.done) ctx.next();
  },
  end(ctx) { stopLeg(ctx); ctx.emit('switcher:dash', { stage: 'end', at: at(ctx.p), n: (ctx.data.tripped || []).length, eid: ctx.data.eid }); },
});

// ================================================================ V: SWITCH
registerAbility({
  id: 'switcher.switch', name: 'SWITCH', kind: 'base', cooldown: SWITCH.cooldown, icon: ICONS.switch,
  ai: { cat: 'team', risk: 0.05, dist: SWITCH.r },
  desc: 'The teammate you look at and you exchange places at once - the ball stays with whoever holds it. Not with a teammate who is dribbling or protected.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['clap', 0.08], ['tail', 0.12]],
  commitAt: 'clap', resolveAt: { phase: 'clap', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'a position exchange that works with any teammate', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    const T = switchTarget(p, ctx.engine, pl);
    if (!T.q) return T.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'switch');
    D.q = switchTarget(p, ctx.engine, playOf(ctx.layer)).q || null;
    occupy(ctx, [['clap', 0.08]], { move: 'locked' });
    ctx.emit('switcher:switch', { stage: 'aim', at: at(p), target: D.q, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    release(ctx, 'clap');
    // re-validated at the clap: the teammate may have started dribbling or gone
    const T = switchTarget(p, E, pl);
    if (!T.q || T.q !== D.q) return { ok: false, reason: T.why || SWITCH.look };
    const a = at(p), b = at(T.q);
    const r = pl.space.swap(p, T.q, { by: p, source: ctx.ab.id, ball: 'holder', vel: 'zero', facing: 'keep' });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'refused' };
    // (the clap sounds only now: the swap is committed)
    ctx.emit('switcher:switch', { stage: 'swap', at: at(p), from: a, other: T.q, otherFrom: b, eid: D.eid });
    return { ok: true, result: { with: T.q.name } };
  },
});

// ================================================================ awakened C: BROTHERS
registerAbility({
  id: 'switcher.brothers', name: 'BROTHERS', kind: 'awakened', cooldown: 0, uses: BROTHERS.uses, icon: ICONS.brothers,
  ai: { cat: 'finish', risk: 0.05, dist: BROTHERS.half },
  desc: 'Awakened, once, with the ball on the half court: you run in with your friend, exchange places on the way and dunk.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['run', BROTHERS.run], ['swap', BROTHERS.swaps * BROTHERS.swapT + 0.02], ['drive', BROTHERS.maxT], ['slam', 2.6]],
  commitAt: 'run', resolveAt: { phase: 'run', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Switcher's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > BROTHERS.half) return BROTHERS.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'bros');
    const F = D.F = toRim(p, E), side = perp(F);
    D.k = 0; D.tNext = 0;
    D.fr = friend(ctx, { x: p.pos.x + side.x * FRIEND.side, y: p.pos.y + side.y * FRIEND.side }, BROTHERS.run + BROTHERS.swaps * BROTHERS.swapT + BROTHERS.maxT + 0.6);
    occupy(ctx, [['run', BROTHERS.run], ['swap', BROTHERS.swaps * BROTHERS.swapT + 0.02], ['drive', BROTHERS.maxT]], { protect: PLAY.combo, move: 'scripted' });
    D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, Math.min(BROTHERS.runD, Math.max(0, rimDist(p, E) - BROTHERS.to - 4))), dur: BROTHERS.run - 0.02, face: ang(F) });
    scoreBound(ctx, 'bros', BROTHERS.pts);
    watchFinish(ctx, 'bros');
    ctx.emit('switcher:bros', { stage: 'run', at: at(p), friend: D.fr ? { x: D.fr.pos.x, y: D.fr.pos.y } : null, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    // the friend runs alongside (his own route, parallel)
    if (D.fr && D.fr.state !== 'ended' && ctx.phase === 'run') { const s = perp(D.F); try { D.fr.move(p.pos.x + s.x * FRIEND.side, p.pos.y + s.y * FRIEND.side, ang(D.F)); } catch { /* */ } }
    if (ctx.phase === 'run' && (!D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'swap') {
      if (now(ctx) < D.tNext) return;
      if (D.k >= BROTHERS.swaps) { ctx.next(); return; }
      D.k++; D.tNext = now(ctx) + BROTHERS.swapT;
      exchange(ctx, D.fr, ang(D.F));
      return;
    }
    if (ctx.phase === 'drive' && (!D.leg || D.leg.done)) { ctx.next(); return; }
    if (ctx.phase === 'slam') {
      sayScore(ctx, 'bros');
      if (!D.launched || D.said || (D.T && D.T.state !== 'open') || followShot(ctx, 'bros') || D.blocked) ctx.next();
    }
  },
  enter: {
    drive(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      stopLeg(ctx);
      if (!p.ball) return;
      const F = D.F = toRim(p, E), d = Math.max(0.3, rimDist(p, E) - BROTHERS.to);
      D.leg = leg(ctx, { dir: F, dist: clampLeg(ctx, F, d), dur: Math.min(BROTHERS.maxT - 0.05, Math.max(0.12, d / BROTHERS.speed)), face: ang(F) });
      ctx.emit('switcher:bros', { stage: 'drive', at: at(p), dir: F, eid: D.eid });
    },
    slam(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx); release(ctx, 'slam');
      if (!p.ball) { ctx.emit('switcher:bros', { stage: 'lost', at: at(p), eid: D.eid }); return; }
      // (q14-protect3: the combo's steal frames go on INTO the dunk - they closed with the slot just before it; the
      // dunk itself stays the ordinary dunk resolution, blockable: docs/anime/switcher.md)
      const r = dunkNow(ctx, { protect: protectFinish(PLAY.combo.filter((w) => w[2] === 'drive')) });
      D.launched = r.ok;
      ctx.emit('switcher:bros', { stage: 'launch', at: at(p), ok: r.ok, why: r.why, eid: D.eid });
      if (r.ok) for (const q of E.opponentsOf(p)) {
        if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > BROTHERS.r || (pl.ragdoll?.active?.() || []).includes(q)) continue;
        const g = pl.guard?.check?.(q, GUARD_CATS.DISPLACE, { attacker: p });
        if (g && g.out !== 'open') continue;
        const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
        pl.ragdoll?.hit?.(q, { by: p, tier: 'light', dir: u, to: throwTo(E, q, u, BROTHERS.knock), dur: BROTHERS.knockDur, seed: q.seed });
      }
    },
  },
  end(ctx) { stopLeg(ctx); try { ctx.data.fr?.end?.('done'); } catch { /* */ } ctx.emit('switcher:bros', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); },
});

// ================================================================ awakened V: IMAGINATION
registerAbility({
  id: 'switcher.imagination', name: 'IMAGINATION', kind: 'awakened', cooldown: 0, uses: IMAGINE.uses, icon: ICONS.imagination,
  ai: { cat: 'shot', risk: 0.05, dist: IMAGINE.half },
  desc: 'Awakened, once, with the ball on the half court: you and your friend run in side by side, clap after clap your places exchange, and the last one lands on the arc - three points.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['run', IMAGINE.swaps * (IMAGINE.run + 0.02) + 0.1], ['shoot', IMAGINE.T + 0.4]],
  commitAt: 'run', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: "an awakened one-use move (Switcher's Awakening)" },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (rimDist(p, ctx.engine) > IMAGINE.half) return IMAGINE.far;
    return notCleared(ctx) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'imag');
    const F = D.F = toRim(p, E), side = perp(F);
    D.k = 0;
    D.fr = friend(ctx, { x: p.pos.x + side.x * FRIEND.side, y: p.pos.y + side.y * FRIEND.side }, IMAGINE.swaps * (IMAGINE.run + 0.02) + IMAGINE.T + 0.8);
    occupy(ctx, [['run', IMAGINE.swaps * (IMAGINE.run + 0.02) + 0.1]], { protect: PLAY.combo, move: 'scripted' });
    ctx.emit('switcher:imag', { stage: 'run', at: at(p), friend: D.fr ? { x: D.fr.pos.x, y: D.fr.pos.y } : null, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase !== 'run') { if (ctx.phase === 'shoot' && D.F2 && D.F2.step() !== 'flying') ctx.next(); return; }
    if (D.leg && !D.leg.done) {
      // the friend keeps his parallel line, the same distance off his side
      if (D.fr && D.fr.state !== 'ended') { const s = perp(D.F); const sign = D.k % 2 ? -1 : 1; try { D.fr.move(p.pos.x + s.x * FRIEND.side * sign, p.pos.y + s.y * FRIEND.side * sign, ang(D.F)); } catch { /* */ } }
      return;
    }
    // a leg ended: the clap - they exchange places - then the next leg (none after the last clap)
    if (D.leg) { exchange(ctx, D.fr, ang(D.F)); D.leg = null; }
    if (D.k >= IMAGINE.swaps) { ctx.next(); return; }
    D.k++;
    const F = toRim(p, E), d = rimDist(p, E), go = Math.max(0, Math.min(IMAGINE.runD, d - IMAGINE.spotD));
    D.F = F;
    D.leg = go > 0.3 ? leg(ctx, { dir: F, dist: clampLeg(ctx, F, go), dur: IMAGINE.run, face: ang(F) }) : null;
    if (!D.leg) D.leg = { done: true };
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    stopLeg(ctx); release(ctx, 'shoot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the last landing spot: on the arc (beyond it), on the line from the rim to him
    const c = rimOf(E.attackHoop(p)), u = unit(p.pos.x - c.x, p.pos.y - c.y), d = rimDist(p, E);
    if (d < IMAGINE.spotD) { const T = E.clampToBounds(c.x + u.x * IMAGINE.spotD, c.y + u.y * IMAGINE.spotD, 1.2); const from = at(p); E.blink(p, T.x, T.y, { stop: true, face: Math.atan2(c.y - T.y, c.x - T.x) }); ctx.emit('switcher:clap', { stage: 'swap', at: at(p), from, other: from, eid: D.eid }); }
    faceBody(p, ang(toRim(p, E)));
    const F = toRim(p, E);
    const r = pl.ball.release(p, 'toss', { vel: { vx: F.x * 6, vy: F.y * 6, vz: 8 } });
    if (!r?.ok || !r.ball) return { ok: false, reason: r?.reason || 'no release' };
    D.F2 = scriptedBasket(ctx, { ball: r.ball, hoop: E.attackHoop(p), T: IMAGINE.T, apexZ: IMAGINE.apex, pts: IMAGINE.pts, team: teamOf(pl, p), holdBy: p, by: p, move: 'imag', eid: D.eid });
    ctx.emit('switcher:imag', { stage: 'release', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
    return { ok: true };
  },
  end(ctx) { stopLeg(ctx); try { ctx.data.fr?.end?.('done'); } catch { /* */ } ctx.emit('switcher:imag', { stage: 'end', at: at(ctx.p), eid: ctx.data.eid }); },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'SWITCHER', title: 'My Pookie', rarity: 'limited', limited: true,
  desc: 'Position exchange (Basketball: Zero Switcher): the clap swaps places; a team-first Style.',
  blurb: 'Cursed Dash and Switch; awakened (without the ball) Brothers and Imagination with the friend.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'switcher.cursedDash', a2: 'switcher.switch' },
  moves: [['C', 'CURSED DASH'], ['V', 'SWITCH'], ['G', AWAKEN.name], ['C', 'BROTHERS (awakened, ball, once)'], ['V', 'IMAGINATION (awakened, ball, once)']],
  zones: [],
  awakening: {
    id: 'switcher.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: { onBall: 'switcher.brothers', offBall: 'switcher.cursedDash' }, a2: { onBall: 'switcher.imagination', offBall: 'switcher.switch' } },
    cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('switcher:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('switcher:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
