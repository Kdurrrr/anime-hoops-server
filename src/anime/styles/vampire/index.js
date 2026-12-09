// VAMPIRE (request 12 §14; docs/anime/vampire.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load.
//
//   C (on ball)   vampire.timeSkipDribble  TIME SKIP DRIBBLE (60 s): he skips behind the defender in front of him (a
//                                        defender is required), the ball in his hands - the frames in between are
//                                        simply skipped. Unlocks:
//   C follow-up   vampire.goBack         GO BACK (60 s): back to the exact spot the skip started from (same court, same
//                                        match; the ball stays whoever's it is)
//   C (off ball)  vampire.timeSkipDash   TIME SKIP DASH (60 s): a short skip forward; every opponent near where he lands
//                                        who is not in a protected dribble is frozen for a moment (open to steals)
//   V (on ball)   vampire.freeze         FREEZE (60 s): a 2 s poised stance; the first opponent who comes within reach
//                                        is grabbed and frozen; a catch locks his other moves for 6 s
//   G             IT WAS ME, BALLER!     the Awakening (WITHOUT the ball); 2.9 s live cinematic
//   C (aw., off)  vampire.steamRoller    STEAM ROLLER (30 s): a road roller falls on the opponent he faces (the shadow
//                                        locks a moment before the impact: a step out dodges it); a hit stuns him
//   V (awakened)  vampire.timeStop       TIME STOP (50 s): a short dribble, then every opponent stops for 5 s (play.time:
//                                        scoped to them - never the match clock; their passes and shots in the air
//                                        stop too). A dribble of his near a stopped opponent ankle-breaks him when time
//                                        moves again
//   T             vampire.vampiric       VAMPIRIC (the Zone): back up from an ankle break in half the time; every steal
//                                        of his makes him faster (3 stacks, capped); his time moves cool down faster
// Per-athlete state: p.anime.vampire = { anchor } (made on first read, so a borrowed kit works too).
// Every outcome emits 'vampire:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { faceBody } from '../../play/shoot.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, TSD, BACK, DASH, FREEZE, AWAKEN, ROLLER, STOP, ZONE, STATUS } from './config.js';
import { playOf, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, moveDir, seen, frontOpp } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy, dashPlan } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)

// ---------------------------------------------------------------- per-athlete state (made on first read)
export function vampRec(p) {
  const A = p?.anime;
  if (!A) return { anchor: null };
  if (!A.vampire) A.vampire = { anchor: null };
  return A.vampire;
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// is q in a protected dribble now (an evasive dribble move, or dribble frames)? Time Skip Dash spares him
export function protectedDribble(L, q) {
  if (!q) return false;
  if (q.move?.dribble) return true;
  const pl = playOf(L), t = pl?.now?.() ?? L.now();
  return (q.play?.prot || []).some((w) => w.kind === PROT_KIND.DRIBBLE && t >= w.t0 - 1e-12 && t < w.t1 - 1e-12);
}
// p dribbling right now (Time Stop's deferred ankle breaks): a dribble move or his own dribble frames
const dribbling = (L, p) => !!p.ball && protectedDribble(L, p);
// the defender Time Skip Dribble skips behind / Steam Roller falls on: the opponent in front
export const skipTarget = (L, p, dir) => frontOpp(L, p, dir, TSD.range, TSD.cone);
export const rollerTarget = (L, p, dir) => frontOpp(L, p, dir, ROLLER.range, ROLLER.cone);
// where the skip lands: behind q on the line from p through q, inside the court
export function skipSpot(E, p, q) {
  const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
  return { ...E.clampToBounds(q.pos.x + u.x * TSD.behind, q.pos.y + u.y * TSD.behind, 1), u };
}
// can he go back to his anchor? -> null | the toast
export function backWhy(L, p) {
  const a = vampRec(p).anchor, pl = playOf(L);
  if (!a) return TOAST.gone;
  if (pl?.space?.epoch && a.epoch != null && a.epoch !== pl.space.epoch()) return TOAST.gone;   // another match / a reset
  if (D2(p.pos, a) > BACK.maxD) return TOAST.gone;
  return null;
}
// the opponents a freeze of his would hold (in the game, seen, standing)
function freezeOk(L, p, q) { return validOpp(L, p, q) && !q.down && seen(L, p, q); }
// freeze q through the scoped time system (or the engine's own freeze without the play layer) -> bool
function freezeOne(L, p, q, dur, source, name, parts) {
  const pl = playOf(L);
  if (pl?.time) return !!pl.time.apply(q, { scale: 0, by: p, source, dur, name, attack: GUARD_CATS.TIME, ...(parts ? { parts } : {}) });
  return !!L.engine.freeze?.(q, dur);
}

// ================================================================ C (on ball): TIME SKIP DRIBBLE
registerAbility({
  id: IDS.timeSkipDribble, name: 'TIME SKIP DRIBBLE', kind: 'base', cooldown: TSD.cooldown, icon: ICONS.timeSkipDribble,
  ai: { cat: 'move', risk: 0.15, dist: TSD.range },
  desc: 'With the ball: skip behind the defender in front of you - the frames in between never happen (nobody there: the skip still goes, along your aim). C becomes Go Back for a few seconds.',
  requires: { airborne: false },         // (the ball: check() - "Not usable without ball!")
  target: { kind: 'none' },
  phases: [['compress', TSD.compress], ['skip', TSD.skip], ['recover', TSD.recover]],
  commitAt: 'compress', resolveAt: { phase: 'skip', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  followups: { ok: IDS.goBack }, followupWindow: TSD.window,
  copy: { ok: true, why: 'works alone: a blink behind the defender with dribble frames; Go Back reads the athlete\'s own anchor', followups: 'own' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    // (request 14 §16 F-C: a directional move - nobody in front is no refusal: the skip goes along the aim)
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, aim = aimOf(L, p, ctx.intent);
    D.q = skipTarget(L, p, aim)?.q || null;
    if (!D.q) D.plan = dashPlan(p, ctx.engine, { dir: aim, dist: TSD.open, margin: 1 });
    D.from = at(p);
    occupy(ctx, [['compress', TSD.compress], ['skip', TSD.skip]], { move: 'locked' });
    ctx.emit('vampire:skip', { stage: 'compress', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // (the open skip: along the aim; a defender standing on that line is skipped past all the same)
    let s, past = null;
    if (D.plan) {
      const u = D.plan.dir, L2 = D2(D.plan.to, p.pos);
      for (const o of E.opponentsOf(p)) {
        if (!validOpp(L, p, o) || o.down) continue;
        const along = (o.pos.x - p.pos.x) * u.x + (o.pos.y - p.pos.y) * u.y, off = Math.abs((o.pos.x - p.pos.x) * u.y - (o.pos.y - p.pos.y) * u.x);
        if (along > 0 && along < L2 && off <= TSD.lane && (!past || along < past.along)) past = { q: o, along };
      }
      s = { x: D.plan.to.x, y: D.plan.to.y, u };
    } else {
      if (!q || !validOpp(L, p, q) || D2(p.pos, q.pos) > TSD.range + 3) { ctx.emit('vampire:skip', { stage: 'miss', at: at(p), why: 'gone' }); return { ok: false, reason: 'target lost' }; }
      s = skipSpot(E, p, q);
    }
    const face = Math.atan2(s.u.y, s.u.x);
    // the anchor Go Back returns to: the exact origin, stamped with the match epoch (a reset / another match refuses)
    vampRec(p).anchor = { x: D.from.x, y: D.from.y, epoch: pl?.space?.epoch?.() ?? null, t: L.now() };
    if (pl?.move?.blink) pl.move.blink(p, { x: s.x, y: s.y, face, vel: { x: s.u.x * 4, y: s.u.y * 4 }, margin: 1 });
    else E.blink(p, s.x, s.y, { face, vel: { x: s.u.x * 4, y: s.u.y * 4 }, margin: 1 });
    if (pl) {
      // a real dribble: dribble frames over the skip (a steal into them ankles the stealer)
      pl.protect.open(p, PROT.STEAL, { dur: TSD.guard, kind: PROT_KIND.DRIBBLE, source: IDS.timeSkipDribble });
      pl.protect.open(p, PROT.STEAL_ABILITY, { dur: TSD.guard, kind: PROT_KIND.DRIBBLE, source: IDS.timeSkipDribble });
    }
    const by = q || past?.q || null;
    ctx.emit('vampire:skip', { stage: 'skip', at: at(p), from: D.from, victim: by, past: by ? at(by) : null, dir: s.u, open: !!D.plan });
    if (!by) ctx.whiff('nobody met');          // (the skip happened; nobody skipped past: the whiff rule)
    return { ok: true, result: { past: by?.name ?? null, open: !!D.plan }, followup: IDS.goBack, followupWindow: TSD.window };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C follow-up: GO BACK
registerAbility({
  id: IDS.goBack, name: 'GO BACK', kind: 'followup', cooldown: BACK.cooldown, icon: ICONS.goBack,
  ai: { cat: 'move', risk: 0.05 },
  desc: 'After a Time Skip Dribble: return to the exact spot the skip started from.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['fold', BACK.fold], ['recover', BACK.recover]],
  commitAt: 'fold', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'dead'],
  copy: { ok: true, why: 'works alone: a blink to the athlete\'s own stored anchor', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return backWhy(ctx.layer, ctx.p) || slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, a = vampRec(p).anchor;
    occupy(ctx, [['fold', BACK.fold]], { move: 'locked' });
    ctx.emit('vampire:back', { stage: 'fold', at: at(p), to: a ? { x: a.x, y: a.y } : null });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, pl = playOf(L), why = backWhy(L, p), a = vampRec(p).anchor;
    if (why) { ctx.emit('vampire:back', { stage: 'miss', at: at(p), why }); return { ok: false, reason: why }; }
    const from = at(p), face = p.bodyFacing ?? p.facing ?? 0;
    if (pl?.move?.blink) pl.move.blink(p, { x: a.x, y: a.y, face, stop: true, margin: 1 });
    else E.blink(p, a.x, a.y, { face, stop: true, margin: 1 });
    vampRec(p).anchor = null;
    ctx.emit('vampire:back', { stage: 'back', at: at(p), from });
    return { ok: true, result: { from } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (off ball): TIME SKIP DASH
registerAbility({
  id: IDS.timeSkipDash, name: 'TIME SKIP DASH', kind: 'base', cooldown: DASH.cooldown, icon: ICONS.timeSkipDash,
  ai: { cat: 'steal', risk: 0.2, dist: DASH.dist + DASH.radius },
  desc: 'Off the ball: skip a short way forward. Every opponent near where you land who is not in a protected dribble is frozen for a moment - open to a steal.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['charge', DASH.charge], ['skip', DASH.skip], ['recover', DASH.recover]],
  commitAt: 'charge', resolveAt: { phase: 'skip', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a blink and scoped freezes through play.time', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.dir = moveDir(L, p, ctx.intent);
    D.from = at(p);
    occupy(ctx, [['charge', DASH.charge], ['skip', DASH.skip]], { move: 'locked' });
    ctx.emit('vampire:dash', { stage: 'charge', at: at(p), dir: D.dir });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), u = D.dir;
    const to = E.clampToBounds(p.pos.x + u.x * DASH.dist, p.pos.y + u.y * DASH.dist, 1), face = Math.atan2(u.y, u.x);
    if (pl?.move?.blink) pl.move.blink(p, { x: to.x, y: to.y, face, vel: { x: u.x * 3, y: u.y * 3 }, margin: 1 });
    else E.blink(p, to.x, to.y, { face, vel: { x: u.x * 3, y: u.y * 3 }, margin: 1 });
    // the freeze, evaluated at the landing: opponents in range, standing, not in a protected dribble
    const hit = [], spared = [];
    for (const q of E.opponentsOf(p)) {
      if (!freezeOk(L, p, q) || D2(q.pos, p.pos) > DASH.radius) continue;
      if (protectedDribble(L, q)) { spared.push(q); continue; }
      if (freezeOne(L, p, q, DASH.freeze, IDS.timeSkipDash, 'TIME SKIP')) hit.push(q); else spared.push(q);
    }
    ctx.emit('vampire:dash', { stage: 'skip', at: at(p), from: D.from, dir: u, frozen: hit, spared, dur: DASH.freeze });
    return { ok: true, result: { frozen: hit.map((q) => q.name) } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V (on ball): FREEZE
// A 2 s stance: the first opponent who comes within reach is grabbed and frozen. A catch locks his other base moves
// for FREEZE.gcd s (the documented "global cooldown"). No catch: the cooldown is spent all the same.
registerAbility({
  id: IDS.freeze, name: 'FREEZE', kind: 'base', cooldown: FREEZE.cooldown, icon: ICONS.freeze,
  ai: { cat: 'counter', risk: 0.15, dist: FREEZE.reach },
  desc: 'With the ball: a poised stance for 2 seconds. The first opponent who comes within reach is grabbed and frozen. A catch locks your other moves for 6 seconds.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['stance', FREEZE.window], ['grab', FREEZE.grab], ['release', FREEZE.release]],
  commitAt: 'stance', resolveAt: { phase: 'grab', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a proximity catch and a scoped freeze through play.time', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p;
    occupy(ctx, [['stance', FREEZE.window], ['grab', FREEZE.grab]], { move: 'slow' });
    ctx.emit('vampire:freeze', { stage: 'stance', at: at(p), dur: FREEZE.window, r: FREEZE.reach });
  },
  step(ctx) {
    if (ctx.phase !== 'stance' || ctx.data.q) return;
    const L = ctx.layer, E = ctx.engine, p = ctx.p;
    let best = null, bd = FREEZE.reach;
    for (const q of E.opponentsOf(p)) {
      if (!freezeOk(L, p, q)) continue;
      const d = D2(q.pos, p.pos);
      if (d <= bd) { bd = d; best = q; }
    }
    if (best) { ctx.data.q = best; faceBody(p, Math.atan2(best.pos.y - p.pos.y, best.pos.x - p.pos.x)); ctx.emit('vampire:freeze', { stage: 'reach', at: at(p), victim: best, to: at(best) }); ctx.next(); }
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, q = ctx.data.q;
    if (!q) { ctx.emit('vampire:freeze', { stage: 'whiff', at: at(p) }); return { ok: false, reason: 'nobody came' }; }
    if (!freezeOk(L, p, q) || D2(p.pos, q.pos) > FREEZE.reach + 2) { ctx.emit('vampire:freeze', { stage: 'miss', at: at(p), victim: q }); return { ok: false, reason: 'target lost' }; }
    const ok = freezeOne(L, p, q, FREEZE.dur, IDS.freeze, 'FREEZE');
    // the global cooldown: his other base moves wait FREEZE.gcd s (a longer cooldown already running is kept)
    if (ok) for (const id of [IDS.timeSkipDribble, IDS.timeSkipDash]) L.abilities.startCooldown(p, id, FREEZE.gcd);
    ctx.emit('vampire:freeze', { stage: ok ? 'catch' : 'refused', at: at(p), victim: q, to: at(q), dur: FREEZE.dur });
    return ok ? { ok: true, result: { victim: q.name } } : { ok: false, reason: 'protected' };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened, off ball): STEAM ROLLER
registerAbility({
  id: IDS.steamRoller, name: 'STEAM ROLLER', kind: 'awakened', cooldown: ROLLER.cooldown, icon: ICONS.steamRoller,
  ai: { cat: 'stun', risk: 0.15, dist: ROLLER.range },
  desc: 'Awakened, off the ball: a road roller falls on the opponent you face. Its shadow locks a moment before it lands - step out of it to dodge. A hit stuns him (a holder is open to a steal).',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['summon', ROLLER.fall - ROLLER.lock], ['lock', ROLLER.lock], ['impact', ROLLER.settle], ['lift', ROLLER.lift]],
  commitAt: 'summon', resolveAt: { phase: 'impact', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: false, why: "an awakened move tied to Vampire's Awakening" },
  check(ctx) { return rollerTarget(ctx.layer, ctx.p, aimOf(ctx.layer, ctx.p, ctx.intent)) ? slotBusy(ctx) : TOAST.front; },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = rollerTarget(L, p, aimOf(L, p, ctx.intent))?.q || null;
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    occupy(ctx, [['summon', ROLLER.fall - ROLLER.lock]], { move: 'slow' });
    ctx.emit('vampire:roller', { stage: 'summon', at: at(p), victim: D.q, to: D.q ? at(D.q) : null, fall: ROLLER.fall, lock: ROLLER.lock });
  },
  enter: {
    lock(ctx) {
      const D = ctx.data, q = D.q;
      D.spot = q ? at(q) : null;
      ctx.emit('vampire:roller', { stage: 'lock', at: at(ctx.p), spot: D.spot, victim: q });
    },
    lift(ctx) { ctx.emit('vampire:roller', { stage: 'lift', at: at(ctx.p), spot: ctx.data.spot }); },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, q = D.q, s = D.spot, pl = playOf(L);
    if (!s) { ctx.emit('vampire:roller', { stage: 'impact', at: at(p), spot: null, hit: null }); return { ok: false, reason: 'no target' }; }
    let hit = null, why = null;
    if (!q || !validOpp(L, p, q) || q.down) why = 'gone';
    else if (D2(q.pos, s) > ROLLER.hitR) why = 'dodged';
    else if (pl && (pl.protect.has(q, PROT.CINE)?.kind === PROT_KIND.IFRAME)) why = 'protected';
    else if (E.stun(q, ROLLER.stun, { by: p, source: IDS.steamRoller, id: STATUS.roller, name: 'STEAM ROLLER' })) hit = q;
    else why = 'immune';
    ctx.emit('vampire:roller', { stage: 'impact', at: at(p), spot: s, hit, victim: q, why, holder: !!hit?.ball });
    return hit ? { ok: true, result: { victim: hit.name } } : { ok: false, reason: why };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V (awakened): TIME STOP
// A short dribble, then every opponent stops for STOP.dur s through play.time (scoped to them: never the match clock,
// the room or the network; their cooldowns stop with them; their own passes and shots in the air are pinned and fly on
// afterwards). His team moves. A dribble of his within STOP.ankleR of a stopped opponent is remembered: that opponent's
// ankles break when time moves again (the deferred reaction). Status priority with other time effects: play.time keeps
// the LOWEST scale per part (a freeze wins over a slow, nobody is frozen past the longest entry).
registerAbility({
  id: IDS.timeStop, name: 'TIME STOP', kind: 'awakened', cooldown: STOP.cooldown, icon: ICONS.timeStop,
  ai: { cat: 'buff', risk: 0.05 },
  desc: 'Awakened: a short dribble, then time stops for every opponent for 5 seconds. Dribble near a stopped opponent and his ankles break when time moves again.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['dribble', STOP.dribble], ['stop', STOP.dur], ['restore', STOP.restore]],
  commitAt: 'dribble', resolveAt: { phase: 'stop', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  overlap: true,
  whiff: 'full',
  copy: { ok: false, why: "an awakened time stop tied to Vampire's Awakening" },
  check(ctx) { if (!playOf(ctx.layer)?.time) return 'play layer only'; if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    // (q14-protect3, n48: the windup dribble of a committed awakened time stop - an unfrozen defender's steal can't
    // take the ball out of it before time stops; i-frames, the steal just fails)
    occupy(ctx, [['dribble', STOP.dribble]], { move: 'slow', protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'dribble'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'dribble']] });
    ctx.emit('vampire:stop', { stage: 'windup', at: at(ctx.p), ball: !!ctx.p.ball, dur: STOP.dur, toast: TOAST.stop });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    release(ctx, 'stop');
    D.frozen = []; D.marked = []; D.pins = [];
    const parts = ['move', 'actions', 'abilities', 'cooldowns'];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q)) continue;
      const ok = freezeOne(L, p, q, STOP.dur, IDS.timeStop, 'TIME STOP', parts);
      D.frozen.push({ who: q, at: at(q), ok });
    }
    // their balls in the air stop with them (a shot / a pass of an opponent): pinned, released at the restore
    const F = pl.ball.flight?.();
    for (const b of E.gameBalls()) {
      if (b.heldBy) continue;
      const by = (b.shot && !b.shot.judged ? b.shot.by || b.by : null) || (F && !F.done && F.ball === b ? F.by : null);
      if (by && validOpp(L, p, by)) { const h = pl.time.pinBall(b, { by: p, source: IDS.timeStop, dur: STOP.dur }); if (h) D.pins.push(h); }
    }
    ctx.onEnd(() => { for (const h of D.pins) h.end?.('end'); pl.time.clearBy({ by: p, source: IDS.timeStop }, 'end'); });
    ctx.emit('vampire:stop', { stage: 'on', at: at(p), dur: STOP.dur, frozen: D.frozen, pinned: D.pins.length });
    return { ok: true, result: { frozen: D.frozen.filter((f) => f.ok).length } };
  },
  step(ctx) {
    if (ctx.phase !== 'stop') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    if (!dribbling(L, p)) return;
    for (const f of D.frozen) {
      const q = f.who;
      if (!f.ok || D.marked.includes(q) || D2(q.pos, p.pos) > STOP.ankleR) continue;
      D.marked.push(q);
      ctx.emit('vampire:stop', { stage: 'mark', at: at(p), victim: q, to: at(q) });
    }
  },
  enter: {
    restore(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
      for (const h of D.pins || []) h.end?.('restored');
      pl?.time?.clearBy?.({ by: p, source: IDS.timeStop }, 'restored');
      // the deferred reactions: every opponent he dribbled at while stopped falls now
      const broke = [];
      for (const q of D.marked || []) {
        if (!validOpp(L, p, q)) continue;
        const r = pl?.ankle?.trigger?.(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, source: IDS.timeStop });
        if (r?.ok) broke.push(q);
      }
      ctx.emit('vampire:stop', { stage: 'restore', at: at(p), ankles: broke });
    },
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ T: Zone VAMPIRIC
// Back up from an ankle break in ZONE.ankleMul of the time; each steal of his: +ZONE.stealStep run speed (capped at
// ZONE.stacks, gone with the Zone); his own time moves (the Vampire kit) cool down ZONE.cdMul faster.
const TIME_IDS = new Set([IDS.timeSkipDribble, IDS.goBack, IDS.timeSkipDash, IDS.freeze, IDS.timeStop]);
registerZone({
  id: IDS.zone, name: 'VAMPIRIC', style: ID, dur: ZONE.dur,
  blurb: 'Back up from ankle breaks twice as fast, faster with every steal (capped), shorter cooldowns on time moves.',
  components: [
    { id: 'ankle', kind: 'general', tag: 'defense', text: 'Faster recovery from ankle breaks' },
    { id: 'steal', kind: 'general', tag: 'move', text: 'Walk speed stacks from successful steals (3 stacks)' },
    { id: 'cooldown', kind: 'general', tag: 'ability', text: 'Shorter cooldowns on the time abilities' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.stacks = 0; D.cut = null;
    D.offCd = L.bus.on('ability:commit', (e) => {
      if (e.who !== p || !e.ab || !TIME_IDS.has(e.ab.id)) return;
      const st = L.abilities.stateOf(p, e.ab);
      if (st && st.cd > 0) { st.cd *= ZONE.cdMul; st.cdMax *= ZONE.cdMul; }
    });
    // an ankle break of his: he is up at ZONE.ankleMul of its time (the step cleanses the knockdown then)
    D.offAnkle = L.bus.on(EV.ANKLE, (e) => {
      if (e.who !== p || e.state !== 'down' || !(e.dur > 0)) return;
      D.cut = L.now() + e.dur * ZONE.ankleMul;
    });
    D.offSteal = L.bus.on(EV.TRANSFER, (e) => {
      if (e.who !== p || e.how !== 'steal' || !pl || D.stacks >= ZONE.stacks) return;
      D.stacks++;
      pl.mods.apply(p, { family: STATUS.zoneRun, by: p, source: IDS.zone, caps: { 'move.run': { mul: 1 + ZONE.stealStep * D.stacks } }, dur: ctx.left, name: null, show: false });
      L.bus.emit('vampire:zone', { who: p, stage: 'steal', at: at(p), stacks: D.stacks });
    });
    L.bus.emit('vampire:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (D.cut == null || L.now() < D.cut) return;
    D.cut = null;
    if (pl?.ankle?.isDown?.(p)) { L.status.remove(p, 'play.ankle', 'vampiric'); L.bus.emit('vampire:zone', { who: p, stage: 'recover', at: at(p) }); }
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    D.offCd?.(); D.offAnkle?.(); D.offSteal?.();
    pl?.mods?.clearBy?.({ by: p, source: IDS.zone });
    ctx.layer.bus.emit('vampire:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'VAMPIRE', title: 'The Lord of Stopped Time', rarity: 'limited', limited: true,
  desc: 'A theatrical time-stopper (Basketball: Zero Vampire). Skips behind defenders and back again, freezes whoever comes close, and in the Awakening stops time for the whole other team.',
  blurb: 'Skip behind the defender and back; freeze whoever comes close; stop time for the other team.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.timeSkipDribble, offBall: IDS.timeSkipDash }, a2: IDS.freeze },
  moves: [['C', 'TIME SKIP DRIBBLE (with the ball)'], ['C', 'GO BACK (follow-up)'], ['C', 'TIME SKIP DASH (off the ball)'], ['V', 'FREEZE'], ['G', AWAKEN.name], ['C', 'STEAM ROLLER (awakened, off the ball)'], ['V', 'TIME STOP (awakened)'], ['T', 'VAMPIRIC']],
  zoneInfo: [{ id: IDS.zone, name: 'VAMPIRIC', blurb: 'Faster ankle recovery; faster with every steal; shorter time cooldowns.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: {}, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: { onBall: IDS.timeSkipDribble, offBall: IDS.steamRoller }, a2: IDS.timeStop }, cine: IDS.cine,
    check(ctx) { return ctx.p.ball ? TOAST.awakenBall : null; },
    start(ctx) { ctx.emit('vampire:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('vampire:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): Freeze's reach, Time Skip's range
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.08) dot(p.pos.x + Math.cos(a) * FREEZE.reach, p.pos.y + Math.sin(a) * FREEZE.reach, PALETTE.pale);
      for (let a = 0; a < Math.PI * 2; a += 0.04) dot(p.pos.x + Math.cos(a) * TSD.range, p.pos.y + Math.sin(a) * TSD.range, PALETTE.gold);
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
