// JUDGEMENT (request 12 §18; docs/anime/judgement.md). Gameplay only: registers the Style, its abilities and its Zone
// on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load. Defensive punishment with a gavel, and one social move: a real vote.
// The real customised player animates every move; the gavel is a plain pixel prop on his hand (a play.forms prop).
//
//   C (with ball)  judgement.judgementDribble  JUDGEMENT DRIBBLE: a compact dribble in place; the nearest opponent in
//                                             reach is knocked down; unlocks C Judgement Drive
//   C follow-up    judgement.judgementDrive    JUDGEMENT DRIVE: left, right, a gather, a long launch forward
//   C (no ball)    judgement.judgementSwap     JUDGEMENT SWAP: the highlighted opponent (the holder first) is stunned
//                                             2 s and drops the ball - unless he is dribbling when it lands
//   V (with ball)  judgement.gavelStrike       GAVEL STRIKE: a short sideways teleport and a gavel-struck jump shot
//                                             (own odds, blockable); near the rim the dunk variant (teleport to the
//                                             hoop, the gavel finish, blockable; a make shakes the men round the rim)
//   V (no ball)    judgement.gavelSlam         GAVEL SLAM: a jump and a slam; opponents round the contact ragdoll 2 s
//                                             and drop the ball (steal immunity does not stop it)
//   G              DEADLY SENTENCING           the Awakening (no ball); 2.9 s live cinematic
//   C (awakened)   judgement.thunderCall       THUNDER CALL (once): the charged gavel, he rises, thunder ragdolls every
//                                             opponent for 5 s
//   B (awakened)   judgement.guilty            GUILTY: the enemy holder is put on trial. The jury (everyone else in the
//                                             game; with nobody else, the two parties) votes GUILTY / NOT GUILTY on
//                                             the arrows (play.challenge 'vote'); a tie is a seeded coin flip. GUILTY:
//                                             the ball is Judgement's. NOT GUILTY: the holder keeps it
//   T              judgement.justice           JUSTICE: opponents in range cool down 25% slower (play.time
//                                             'cooldowns', never stacked); a man who ankle-breaks him is struck down
//                                             one time in three (seeded)
// No per-athlete Style record: the kit works borrowed. Every outcome emits 'judgement:*' bus events with exact
// positions; fx / sfx / cine draw from them.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { rimOf, faceBody, airborne } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, JDRIB, JDRIVE, SWAP, STRIKE, SLAM, AWAKEN, THUNDER, GUILTY, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, moveDir, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const stopDash = (D, k = 'dash', why = 'stop') => { const h = D[k]; if (h && !h.done) h.stop?.(why); D[k] = null; };
const NEEDS_PLAY = 'needs the play layer';
const IFRAMES = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.IFRAME, ph], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, ph]]);
const DRIBBLE = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
const rimC = (E, p) => { const h = E.attackHoop(p); return h ? rimOf(h) : null; };
const hoopD = (E, p) => { const r = rimC(E, p); return r ? Math.hypot(r.x - p.pos.x, r.y - p.pos.y) : Infinity; };
const toRim = (E, p) => { const r = rimC(E, p); return r ? unit(r.x - p.pos.x, r.y - p.pos.y) : unit(Math.cos(p.bodyFacing ?? 0), Math.sin(p.bodyFacing ?? 0)); };
const angOf = (v) => Math.atan2(v.y, v.x);
const hopV = (h) => Math.sqrt(2 * G * Math.max(0.1, h));

// a cinematic's i-frames refuse a knockdown (the cine window); steal-type windows only where the move says so
function cineGuard(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
// a knockdown (the play layer's ragdoll, else the engine's)
function fell(L, by, q, { tier = 'medium', dir, dur, source, to }) {
  const pl = playOf(L);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by, tier, dir, dur, to, seed: tick(L) })?.ok;
  return !!L.engine.knockdown(q, dur, dir, { by, source, name: 'JUDGEMENT', ankle: false });
}
// the ball out of q's hands (any phase: a gavel does not wait for a dribble to end)
function drop(L, by, q, dir, speed) {
  if (!q.ball) return false;
  const pl = playOf(L), v = { vx: dir.x * speed, vy: dir.y * speed, vz: 4 };
  if (!pl) return !!L.engine.knockLoose(q, by, v)?.ok;
  return !!pl.ball.loose(q, { by, vel: v, why: 'gavel', anyPhase: true })?.ok;
}
// the gavel on his hand: a plain pixel prop (fx.js draws the kind; the sim only says it is there)
function gavel(ctx, dur) {
  const pl = playOf(ctx.layer);
  if (!pl?.forms) return null;
  const F = pl.forms.set(ctx.p, { id: STATUS.gavel, source: ctx.ab.id, by: ctx.p, dur, props: [{ id: 'gavel', kind: 'judgement.gavel', at: 'handR' }] });
  if (F) ctx.onEnd(() => { try { pl.forms.end(ctx.p, F, 'done'); } catch { /* (already gone) */ } });
  return F;
}
const isDribbling = (L, q) => !!(q.move?.dribble || playOf(L)?.dribble?.burst?.(q));

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// Judgement Dribble's target: the nearest standing opponent within reach (any side: a dribble in place)
export function dribbleTarget(L, p) {
  let best = null;
  for (const q of L.engine.opponentsOf(p)) {
    if (!validOpp(L, p, q) || q.down) continue;
    const d = D2(p.pos, q.pos);
    if (d <= JDRIB.r && (!best || d < best.d)) best = { q, d };
  }
  return best?.q || null;
}
// the highlighted opponent: the enemy holder in range first, else the one the aim points at
export function swapTarget(L, p, intent = {}) {
  const list = L.engine.opponentsOf(p).filter((q) => validOpp(L, p, q) && !q.down && D2(p.pos, q.pos) <= SWAP.range);
  if (!list.length) return null;
  const h = list.find((q) => q.ball);
  if (h) return h;
  const dir = aimOf(L, p, intent);
  return list.map((q) => ({ q, k: angleBetween(dir, { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }) + D2(p.pos, q.pos) * 0.01 })).sort((a, b) => a.k - b.k)[0].q;
}
export const slamTargets = (L, p, c = p.pos) => L.engine.opponentsOf(p).filter((q) => validOpp(L, p, q) && D2(c, q.pos) <= SLAM.r);
// the enemy holder Guilty can charge -> { q } | { why }
export function guiltyTarget(L, p) {
  const pl = playOf(L);
  const q = L.engine.opponentsOf(p).find((o) => o.ball && validOpp(L, p, o));
  if (!q || D2(p.pos, q.pos) > GUILTY.range) return { why: TOAST.noHolder };
  if (pl?.reserve?.of?.(q) || pl?.reserve?.of?.(p)) return { why: 'reserved' };
  if (pl?.challenge?.of?.(p) || pl?.challenge?.of?.(q)) return { why: TOAST.inVote };
  return { q };
}
// the jury: everyone in the game but the two parties; with nobody else, the two parties themselves
export function juryOf(L, p, q) {
  const E = L.engine;
  const others = E.participants().filter((x) => x !== p && x !== q && x.anime?.layer === L && E.inPlay(x));
  return others.length ? others : [p, q];
}

// ================================================================ C on ball: JUDGEMENT DRIBBLE
registerAbility({
  id: IDS.judgementDribble, name: 'JUDGEMENT DRIBBLE', kind: 'base', cooldown: JDRIB.cooldown, icon: ICONS.judgementDribble,
  ai: { cat: 'move', risk: 0.15, dist: JDRIB.r },
  desc: 'With the ball: a short, compact dribble in place. The nearest opponent within reach is knocked down. Then C: Judgement Drive.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['bounce', JDRIB.bounce], ['strike', JDRIB.strike], ['after', 0.06]],
  commitAt: 'bounce', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  followups: { ok: IDS.judgementDrive }, followupWindow: JDRIB.window,
  copy: { ok: true, why: 'a dribble in place and the shared knockdown (Judgement Drive comes with it)', followups: 'own' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = dribbleTarget(L, p);
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['bounce', JDRIB.bounce], ['strike', JDRIB.strike]], { protect: DRIBBLE(['bounce', 'strike']), move: 'locked' });
    ctx.emit('judgement:dribble', { stage: 'bounce', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  enter: { strike(ctx) { const q = ctx.data.q; ctx.emit('judgement:dribble', { stage: 'strike', at: at(ctx.p), victim: q, to: q ? at(q) : null }); } },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L), ball = !!p.ball;
    release(ctx, 'after');
    // the target is re-read: whoever is in reach when the strike lands (a man who stepped out of reach is safe)
    const q = ctx.data.q && validOpp(L, p, ctx.data.q) && !ctx.data.q.down && D2(p.pos, ctx.data.q.pos) <= JDRIB.r + 1.5 ? ctx.data.q : dribbleTarget(L, p);
    let ok = false;
    if (!q) ctx.emit('judgement:dribble', { stage: 'miss', at: at(p) });
    else if (refusedBy(pl, q)) ctx.emit('judgement:dribble', { stage: 'refused', at: at(p), victim: q, to: at(q) });
    else { ok = fell(L, p, q, { tier: 'light', dir: unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), dur: JDRIB.down, source: IDS.judgementDribble }); ctx.emit('judgement:dribble', { stage: 'hit', at: at(p), victim: q, to: at(q), ok }); }
    return { ok: ball, reason: ball ? null : 'ball lost', result: { hit: ok }, followup: ball ? IDS.judgementDrive : false, followupWindow: JDRIB.window, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C follow-up: JUDGEMENT DRIVE
const DRIVE_PH = [['left', JDRIVE.side], ['right', JDRIVE.side], ['gather', JDRIVE.gather], ['launch', JDRIVE.launch], ['settle', 0.08]];
function leg(ctx, dir, dist, dur) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  stopDash(D, 'dash', 'next');
  const end = ctx.engine.clampToBounds(p.pos.x + dir.x * dist, p.pos.y + dir.y * dist, JDRIVE.edge), d = Math.hypot(end.x - p.pos.x, end.y - p.pos.y);
  if (d <= 0.05) return;
  const u = unit(end.x - p.pos.x, end.y - p.pos.y);
  const r = pl ? pl.move.dash(p, { dir: u, dist: d, dur, speed: d / dur, ball: 'carry', act: slotId(ctx.ab.id), face: D.face })
    : ctx.engine.drive(p, { dir: u, dist: d, speed: d / dur, dur, ball: 'carry' });
  D.dash = r?.ok ? r.handle : null;
}
registerAbility({
  id: IDS.judgementDrive, name: 'JUDGEMENT DRIVE', kind: 'followup', cooldown: 0, icon: ICONS.judgementDrive,
  ai: { cat: 'move', risk: 0.15, dist: JDRIVE.dist },
  desc: 'After Judgement Dribble: a fast left-right dribble, a gather and a long launch forward with the ball.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: DRIVE_PH,
  commitAt: 'left', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'carried legs through the shared movement', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, i = ctx.intent?.dir;
    D.F = i && (i.x || i.y) ? unit(i.x, i.y) : (moveDir(ctx.layer, p, {}) || toRim(ctx.engine, p));
    if (Math.hypot(p.vel.x, p.vel.y) < 2 && !(i && (i.x || i.y))) D.F = toRim(ctx.engine, p);
    D.face = angOf(D.F); D.from = at(p); D.L = { x: -D.F.y, y: D.F.x };
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    occupy(ctx, DRIVE_PH.slice(0, 4), { protect: DRIBBLE(['left', 'right', 'gather', 'launch']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    leg(ctx, D.L, JDRIVE.sideDist, JDRIVE.side);
    ctx.emit('judgement:drive', { stage: 'left', at: at(p), dir: D.L });
  },
  enter: {
    right(ctx) { const D = ctx.data, R = { x: -D.L.x, y: -D.L.y }; leg(ctx, R, JDRIVE.sideDist * 2, JDRIVE.side); ctx.emit('judgement:drive', { stage: 'right', at: at(ctx.p), dir: R }); },
    gather(ctx) { stopDash(ctx.data, 'dash', 'gather'); ctx.p.vel.x = 0; ctx.p.vel.y = 0; ctx.emit('judgement:drive', { stage: 'gather', at: at(ctx.p) }); },
    launch(ctx) { const D = ctx.data; leg(ctx, D.F, JDRIVE.dist, JDRIVE.launch); ctx.emit('judgement:drive', { stage: 'launch', at: at(ctx.p), dir: D.F, dist: JDRIVE.dist }); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopDash(D, 'dash', 'settle');
    release(ctx, 'settle');
    ctx.emit('judgement:drive', { stage: 'end', at: at(p), from: D.from, ball: !!p.ball });
    return { ok: !!p.ball, reason: p.ball ? null : 'ball lost', result: { moved: +D2(D.from, at(p)).toFixed(1) } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C off ball: JUDGEMENT SWAP
registerAbility({
  id: IDS.judgementSwap, name: 'JUDGEMENT SWAP', kind: 'base', cooldown: SWAP.cooldown, icon: ICONS.judgementSwap,
  ai: { cat: 'steal', risk: 0.1, dist: SWAP.range },
  desc: 'Without the ball: the highlighted opponent (the ball carrier first) is stunned for 2 seconds and drops the ball. It fails if he is dribbling when it lands.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['cast', SWAP.cast], ['after', 0.08]],
  commitAt: 'cast', resolveAt: { phase: 'after', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a highlighted target and the shared stun', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return 'Must not have ball!';
    if (!swapTarget(ctx.layer, ctx.p, ctx.intent)) return TOAST.noTarget;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = swapTarget(L, p, ctx.intent);
    occupy(ctx, [['cast', SWAP.cast]], { move: 'slow' });
    ctx.emit('judgement:swap', { stage: 'cast', at: at(p), victim: D.q, to: D.q ? at(D.q) : null, dur: SWAP.cast });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, q = ctx.data.q, pl = playOf(L);
    release(ctx, 'cast');
    if (!q || !validOpp(L, p, q) || D2(p.pos, q.pos) > SWAP.range + 4) { ctx.emit('judgement:swap', { stage: 'miss', at: at(p) }); return { ok: false, reason: 'gone', end: true }; }
    if (isDribbling(L, q)) { ctx.emit('judgement:swap', { stage: 'dribbling', at: at(p), victim: q, to: at(q) }); return { ok: false, reason: 'dribbling', end: true }; }
    if (refusedBy(pl, q)) { ctx.emit('judgement:swap', { stage: 'refused', at: at(p), victim: q, to: at(q) }); return { ok: false, reason: 'refused', end: true }; }
    const lost = drop(L, p, q, unit(Math.cos(q.bodyFacing ?? 0), Math.sin(q.bodyFacing ?? 0)), SWAP.looseSpeed);
    const s = E.stun(q, SWAP.stun, { by: p, source: IDS.judgementSwap, name: 'JUDGEMENT SWAP', id: STATUS.swap });
    ctx.emit('judgement:swap', { stage: 'hit', at: at(p), victim: q, to: at(q), ok: !!s, lost });
    return { ok: true, result: { victim: q.name, lost }, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V on ball: GAVEL STRIKE (shot / dunk variant)
const STRIKE_PH = [['gather', STRIKE.gather], ['blink', STRIKE.blink], ['swing', STRIKE.swing], ['shoot', 0.05], ['finish', 1.6]];
registerAbility({
  id: IDS.gavelStrike, name: 'GAVEL STRIKE', kind: 'base', cooldown: STRIKE.cooldown, icon: ICONS.gavelStrike,
  ai: { cat: 'shot', risk: 0.25 },
  desc: 'With the ball: a short sideways teleport and a gavel-struck jump shot. Blockable, and it can miss. Near the rim: thrown ahead, a teleport to the hoop and a gavel dunk (blockable).',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: STRIKE_PH,
  commitAt: 'gather', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a blink and the universal shot / finish', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    D.dunk = hoopD(E, p) <= STRIKE.dunkR;
    const F = toRim(E, p), R = { x: -F.y, y: F.x };
    // the sideways side: the stick if it points sideways, else away from the nearest opponent
    const s0 = ctx.intent?.dir || moveDir(L, p, {});
    let side = 1;
    const k = s0 ? s0.x * R.x + s0.y * R.y : 0;
    if (Math.abs(k) > 0.3) side = Math.sign(k);
    else { const o = E.opponentsOf(p).filter((q) => validOpp(L, p, q)).sort((a, b) => D2(p.pos, a.pos) - D2(p.pos, b.pos))[0]; if (o && (o.pos.x - p.pos.x) * R.x + (o.pos.y - p.pos.y) * R.y > 0) side = -1; }
    D.side = side; D.F = F; D.R = R; D.from = at(p);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, angOf(F));
    occupy(ctx, STRIKE_PH.slice(0, 3), { protect: IFRAMES(['gather', 'blink']), move: 'locked' });
    gavel(ctx, STRIKE.gather + STRIKE.blink + STRIKE.swing + 1);
    ctx.emit('judgement:strike', { stage: D.dunk ? 'toss' : 'gather', at: at(p), dunk: D.dunk, dir: F });
  },
  enter: {
    blink(ctx) {
      const E = ctx.engine, p = ctx.p, D = ctx.data, from = at(p);
      let to;
      if (D.dunk) { const r = rimC(E, p), u = unit(r.x - p.pos.x, r.y - p.pos.y), d = Math.max(0, hoopD(E, p) - STRIKE.stopShort); to = { x: p.pos.x + u.x * d, y: p.pos.y + u.y * d }; }
      else to = { x: p.pos.x + D.R.x * D.side * STRIKE.side, y: p.pos.y + D.R.y * D.side * STRIKE.side };
      const c = E.clampToBounds(to.x, to.y, 1.5);
      E.blink(p, c.x, c.y, { stop: true, face: angOf(toRim(E, p)) });
      ctx.emit('judgement:strike', { stage: 'blink', at: at(p), from, dunk: D.dunk });
    },
    swing(ctx) { ctx.emit('judgement:strike', { stage: 'swing', at: at(ctx.p), dunk: ctx.data.dunk, dir: toRim(ctx.engine, ctx.p) }); },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), c = rimC(E, p);
    release(ctx, 'shot');
    if (!p.ball || !c) { ctx.emit('judgement:strike', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost', end: true }; }
    faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    if (D.dunk) {
      const kind = pl.finish.kind(p) === 'layup' ? 'layup' : 'dunk';
      const f = pl.finish.alleyOop(p, { ability: true, kind, hang: STRIKE.hang, args: { oop: false, force: true } });
      if (!f?.ok && !f?.buffered) { ctx.emit('judgement:strike', { stage: 'miss', at: at(p), why: f?.reason || 'refused' }); return { ok: false, reason: f?.reason || 'refused', end: true }; }
      // a make: the impact round the rim (a light, controlled knockdown); a block: nothing
      on(ctx, EV.BALL_SCORE, (e) => {
        if (D.scored || (e.who || e.by) !== p) return;
        D.scored = true;
        const hits = [];
        for (const q of E.opponentsOf(p)) {
          if (!validOpp(L, p, q) || q.down || D2(q.pos, c) > STRIKE.knockR || cineGuard(pl, q)) continue;
          const u = unit(q.pos.x - c.x, q.pos.y - c.y), to = E.clampToBounds(q.pos.x + u.x * 4, q.pos.y + u.y * 4, 1);
          if (fell(L, p, q, { tier: 'light', dir: u, dur: STRIKE.knock, to: { x: to.x, y: to.y }, source: IDS.gavelStrike })) hits.push(q);
        }
        ctx.emit('judgement:strike', { stage: 'impact', at: { x: c.x, y: c.y }, hits });
      });
      on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('judgement:strike', { stage: 'blocked', at: e.at || at(p) }); });
      ctx.emit('judgement:strike', { stage: 'dunk', at: at(p), kind, rim: { x: c.x, y: c.y, z: c.z } });
      return { ok: true, result: { kind } };
    }
    const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
    if (!r.ok && !r.buffered) { ctx.emit('judgement:strike', { stage: 'miss', at: at(p), why: r.reason }); return { ok: false, reason: r.reason || 'busy', end: true }; }
    ctx.emit('judgement:strike', { stage: 'release', at: at(p), D: +hoopD(E, p).toFixed(1), rim: { x: c.x, y: c.y, z: c.z } });
    return { ok: true, end: true, result: { D: +hoopD(E, p).toFixed(1) } };
  },
  step(ctx) { if (ctx.phase === 'finish' && (ctx.data.scored || ctx.phaseT > 1.5)) ctx.next(); },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V off ball: GAVEL SLAM
registerAbility({
  id: IDS.gavelSlam, name: 'GAVEL SLAM', kind: 'base', cooldown: SLAM.cooldown, icon: ICONS.gavelSlam,
  ai: { cat: 'steal', risk: 0.15, dist: SLAM.r },
  desc: 'Without the ball: jump and slam the gavel into the floor. Opponents round the impact are ragdolled for 2 seconds and drop the ball. Steal immunity does not stop it.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['raise', SLAM.raise], ['jump', SLAM.jump], ['slam', 0.05], ['after', SLAM.after]],
  commitAt: 'raise', resolveAt: { phase: 'slam', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'a jump and an area ragdoll', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return 'Must not have ball!';
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p;
    p.vel.x *= 0.3; p.vel.y *= 0.3;
    occupy(ctx, [['raise', SLAM.raise], ['jump', SLAM.jump], ['slam', 0.05]], { move: 'locked' });
    gavel(ctx, SLAM.raise + SLAM.jump + SLAM.after + 0.3);
    ctx.emit('judgement:slam', { stage: 'raise', at: at(p), r: SLAM.r });
  },
  enter: { jump(ctx) { airborne(ctx.p, hopV(SLAM.hop)); ctx.emit('judgement:slam', { stage: 'jump', at: at(ctx.p) }); } },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, pl = playOf(L);
    release(ctx, 'slam');
    // the contact: where the gavel meets the floor (a step in front of him)
    const f = p.bodyFacing ?? p.facing ?? 0, c = { x: p.pos.x + Math.cos(f) * 1.2, y: p.pos.y + Math.sin(f) * 1.2 };
    const hits = [];
    for (const q of slamTargets(L, p, c)) {
      if (cineGuard(pl, q)) { ctx.emit('judgement:slam', { stage: 'refused', at: c, victim: q, to: at(q) }); continue; }
      const u = unit(q.pos.x - c.x, q.pos.y - c.y);
      const lost = drop(L, p, q, u, SLAM.looseSpeed);
      const to = E.clampToBounds(q.pos.x + u.x * 3, q.pos.y + u.y * 3, 1);
      const ok = fell(L, p, q, { tier: 'medium', dir: u, dur: SLAM.down, to: { x: to.x, y: to.y }, source: IDS.gavelSlam });
      hits.push(q);
      ctx.emit('judgement:slam', { stage: 'hit', at: c, victim: q, to: at(q), ok, lost });
    }
    ctx.emit('judgement:slam', { stage: 'impact', at: c, r: SLAM.r, n: hits.length });
    return { ok: true, result: { hits: hits.length } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened): THUNDER CALL (once)
registerAbility({
  id: IDS.thunderCall, name: 'THUNDER CALL', kind: 'ultimate', cooldown: 0, uses: THUNDER.uses, icon: ICONS.thunderCall,
  ai: { cat: 'steal', risk: 0 },
  desc: 'Awakened, once: the gavel charges, you rise, and thunder ragdolls every opponent for 5 seconds. A ball carrier drops the ball.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['charge', THUNDER.charge], ['rise', THUNDER.rise], ['pulse', 0.05], ['after', THUNDER.after]],
  commitAt: 'charge', resolveAt: { phase: 'pulse', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  interruptible: false,
  copy: { ok: false, why: 'an awakened, once-only move' },
  check(ctx) {
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p;
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['charge', THUNDER.charge], ['rise', THUNDER.rise], ['pulse', 0.05]], { protect: IFRAMES(['charge', 'rise']), move: 'locked' });
    gavel(ctx, THUNDER.charge + THUNDER.rise + THUNDER.after + 0.4);
    ctx.emit('judgement:thunder', { stage: 'charge', at: at(p), dur: THUNDER.charge });
  },
  enter: { rise(ctx) { airborne(ctx.p, hopV(THUNDER.lift)); ctx.emit('judgement:thunder', { stage: 'rise', at: at(ctx.p) }); } },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, pl = playOf(L);
    release(ctx, 'pulse');
    const hits = [];
    for (const q of E.opponentsOf(p)) {
      if (!validOpp(L, p, q)) continue;
      if (cineGuard(pl, q)) { ctx.emit('judgement:thunder', { stage: 'refused', at: at(p), victim: q, to: at(q) }); continue; }
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      const lost = drop(L, p, q, u, THUNDER.looseSpeed);
      const ok = fell(L, p, q, { tier: 'heavy', dir: u, dur: THUNDER.down, source: IDS.thunderCall });
      hits.push(q);
      ctx.emit('judgement:thunder', { stage: 'hit', at: at(p), victim: q, to: at(q), ok, lost });
    }
    ctx.emit('judgement:thunder', { stage: 'pulse', at: at(p), n: hits.length });
    return { ok: true, result: { hits: hits.length } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ B (awakened): GUILTY (the vote)
// one authoritative transaction: a reservation holds the two parties and the ball; play.challenge 'vote' collects the
// jury's votes (humans on the arrows through their replicated keys, AI jurors by a seeded loyalty policy; a voter who
// leaves is dropped, the vote ends at its deadline); the verdict moves the ball through the reservation, once
function guiltyOff(ctx, why) {
  const D = ctx.data;
  if (D.off) return;
  D.off = true;
  if (D.C && D.C.state === 'open') D.C.cancel(why);
  if (D.R && D.R.state === 'live') D.R.end(why);
  D.dark?.end?.(why);
  if (!D.verdict) ctx.emit('judgement:guilty', { stage: 'cancel', at: at(ctx.p), why });
}
const juror = (L, p, q, C) => (view, x) => {
  // an AI juror: his own team's interest most of the time (seeded per juror); the parties vote their own way
  if (x === p) return 'Up';
  if (x === q) return 'Down';
  const r = L.rng.for(x, IDS.guilty).next(), loyal = r < GUILTY.loyal, mine = L.engine.sameTeam(x, p);
  return (mine === loyal) ? 'Up' : 'Down';
};
registerAbility({
  id: IDS.guilty, name: 'GUILTY', kind: 'awakened', cooldown: GUILTY.cooldown, icon: ICONS.guilty,
  ai: { cat: 'steal', risk: 0.1 },
  desc: 'Awakened, without the ball: put the enemy ball carrier on trial. Everyone else votes on the arrows: Up GUILTY, Down NOT GUILTY (4 s). GUILTY: the ball is yours. NOT GUILTY: he keeps it. A tie is a coin flip.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['call', GUILTY.call], ['vote', GUILTY.vote + 0.5], ['verdict', GUILTY.verdict]],
  commitAt: 'call', resolveAt: { phase: 'vote', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened courtroom transaction (a reservation and a vote)' },
  check(ctx) {
    const pl = playOf(ctx.layer);
    if (!pl?.challenge || !pl?.reserve) return NEEDS_PLAY;
    if (ctx.p.ball) return 'Must not have ball!';
    const t = guiltyTarget(ctx.layer, ctx.p);
    if (!t.q) return t.why;
    if (refusedBy(pl, t.q)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.q = guiltyTarget(L, p).q;
    ctx.onEnd(() => guiltyOff(ctx, 'end'));
    const r = D.q ? pl.reserve.take({ by: p, who: [p, D.q], ball: true, kind: IDS.guilty, dur: GUILTY.call + GUILTY.vote + GUILTY.verdict + 1, cancelOn: ['leave', 'dead', 'score'] }) : null;
    if (!r?.ok) { ctx.emit('judgement:guilty', { stage: 'refused', at: at(p), victim: D.q, why: r?.reason || 'reserved' }); D.fail = r?.reason || 'reserved'; return; }
    D.R = r.R;
    const still = (x, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false, hold: false });
    D.R.steer(D.q, still); D.R.steer(p, still);
    D.dark = { list: [L.visibility?.effect?.({ observers: 'team', by: p, kind: 'dark', amt: GUILTY.dark, dur: GUILTY.call + GUILTY.vote + GUILTY.verdict + 0.6, source: IDS.guilty }),
      L.visibility?.effect?.({ observers: 'opponents', by: p, kind: 'dark', amt: GUILTY.dark, dur: GUILTY.call + GUILTY.vote + GUILTY.verdict + 0.6, source: IDS.guilty })], end(why) { for (const e of this.list) e?.end?.(why); } };
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['call', GUILTY.call], ['vote', GUILTY.vote + 0.5], ['verdict', GUILTY.verdict]], { protect: IFRAMES(['call', 'vote', 'verdict']), move: 'locked' });
    ctx.emit('judgement:guilty', { stage: 'call', at: at(p), victim: D.q, to: at(D.q), dur: GUILTY.call });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (D.fail || !D.R || D.R.state !== 'live' || !q?.ball) { ctx.emit('judgement:guilty', { stage: 'cancel', at: at(p), why: D.fail || 'ball moved' }); D.verdict = 'void'; return { ok: false, reason: D.fail || 'ball moved', end: true }; }
    D.jury = juryOf(L, p, q);
    D.C = pl.challenge.open({
      kind: 'vote', by: p, source: IDS.guilty, who: D.jury, dur: GUILTY.vote,
      vote: { options: { Up: 'guilty', Down: 'not guilty' }, tie: 'none' },
      ai: juror(L, p, q), aiReact: [0.5, 1.6], blockAbilities: true,
      onEnd: (C, res) => { D.res = res; },
    });
    if (!D.C) { ctx.emit('judgement:guilty', { stage: 'cancel', at: at(p), why: 'busy' }); D.verdict = 'void'; return { ok: false, reason: 'busy', end: true }; }
    ctx.emit('judgement:guilty', { stage: 'vote', at: at(p), victim: q, to: at(q), jury: D.jury.slice(), dur: GUILTY.vote, id: D.C.id });
    return { ok: true, result: { jury: D.jury.length } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'vote' && D.C && D.C.state !== 'open') ctx.next();
    if (ctx.phase === 'vote' && D.R && D.R.state !== 'live' && !D.verdict) { D.verdict = 'void'; ctx.emit('judgement:guilty', { stage: 'cancel', at: at(ctx.p), why: D.R.why || 'ended' }); ctx.next(); }
  },
  enter: {
    verdict(ctx) {
      const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, q = D.q;
      if (D.verdict) return;
      if (D.C?.state === 'open') D.C.finish('deadline');
      const res = D.res, counts = res?.vote?.counts || { guilty: 0, 'not guilty': 0 };
      let verdict = res?.vote?.option || null, coin = false;
      if (res?.outcome === 'cancelled' || !D.R || D.R.state !== 'live') verdict = 'void';
      else if (!verdict) { coin = true; verdict = L.rng.for(p, `${IDS.guilty}.tie`).next() < 0.5 ? 'guilty' : 'not guilty'; }
      D.verdict = verdict;
      let took = false;
      if (verdict === 'guilty' && q?.ball && E.inPlay(q) && !p.ball) {
        const t = D.R.transfer(q, p, 'steal', {});
        took = !!t?.ok;
        if (took) E.stun(q, GUILTY.stun, { by: p, source: IDS.guilty, name: 'GUILTY', id: STATUS.guilty });
      }
      ctx.emit('judgement:guilty', { stage: 'verdict', at: at(p), victim: q, to: q ? at(q) : null, verdict, coin, counts, took });
      D.R?.end?.('verdict');
    },
  },
  end(ctx) { release(ctx, 'end'); guiltyOff(ctx, 'end'); },
});

// ================================================================ T: Zone JUSTICE
// opponents in range: their cooldowns tick at ZONE.cdScale (one play.time 'cooldowns' entry each, renewed while in
// range: never stacked, gone when they leave); an ankle-breaker is struck one time in three (seeded)
function justiceStep(L, p, D) {
  const E = L.engine, pl = playOf(L);
  if (!pl?.time) return;
  for (const q of E.participants()) {
    if (q.anime?.layer !== L || E.sameTeam(p, q) || q === p) continue;
    const near = E.inPlay(q) && D2(p.pos, q.pos) <= ZONE.r;
    pl.time.remove(q, { by: p, source: IDS.zone }, 'renew');
    if (near) { pl.time.apply(q, { scale: ZONE.cdScale, parts: ['cooldowns'], by: p, source: IDS.zone, dur: ZONE.refresh * 2, name: 'JUSTICE' }); D.in.add(q); } else D.in.delete(q);
  }
}
registerZone({
  id: IDS.zone, name: 'JUSTICE', style: ID, dur: ZONE.dur,
  blurb: 'Opponents in range cool down 25% slower; an opponent who ankle-breaks you has a 33% chance to be struck down.',
  components: [
    { id: 'cooldown', kind: 'general', tag: 'cooldown', text: 'Opponents in range: 25% longer cooldowns' },
    { id: 'punish', kind: 'general', tag: 'ankle', text: '33% chance to punish an ankle-breaker' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), E = L.engine;
    D.in = new Set(); D.next = 0;
    if (pl) D.off = L.bus.on(EV.ANKLE, (e) => {
      const q = e.by;
      if (e.who !== p || e.state !== 'down' || !validOpp(L, p, q)) return;
      const hit = L.rng.for(p, IDS.zone).next() < ZONE.punish;
      if (!hit) { L.bus.emit('judgement:zone', { who: p, stage: 'spared', at: at(p), victim: q, to: at(q) }); return; }
      if (cineGuard(pl, q)) { L.bus.emit('judgement:zone', { who: p, stage: 'refused', at: at(p), victim: q, to: at(q) }); return; }
      const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      const lost = drop(L, p, q, u, ZONE.looseSpeed);
      const ok = fell(L, p, q, { tier: 'light', dir: u, dur: ZONE.punishDown, source: IDS.zone });
      L.bus.emit('judgement:zone', { who: p, stage: 'punish', at: at(p), victim: q, to: at(q), ok, lost });
    });
    justiceStep(L, p, D);
    D.next = L.now() + ZONE.refresh;
    L.bus.emit('judgement:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left, r: ZONE.r });
    void E;
  },
  step(ctx) { const L = ctx.layer, D = ctx.data; if (L.now() >= D.next - 1e-9) { justiceStep(L, ctx.p, D); D.next = L.now() + ZONE.refresh; } },
  end(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.off?.();
    pl?.time?.clearBy({ by: p, source: IDS.zone }, 'zone end');
    L.bus.emit('judgement:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'JUDGEMENT', title: 'Deadly Sentencing', rarity: 'limited', limited: true,
  desc: 'A formal, intimidating gavel-wielder (Basketball: Zero Judgement). Knock down the man beside you and drive, stun a carrier into dropping it, strike a shot with the gavel or slam the floor; awakened, thunder flattens the whole team, and a courtroom vote decides who gets the ball.',
  blurb: 'Order in the court.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.judgementDribble, offBall: IDS.judgementSwap }, a2: { onBall: IDS.gavelStrike, offBall: IDS.gavelSlam } },
  moves: [['C', 'JUDGEMENT DRIBBLE (ball; then C JUDGEMENT DRIVE) / JUDGEMENT SWAP (no ball)'], ['V', 'GAVEL STRIKE (ball) / GAVEL SLAM (no ball)'], ['G', AWAKEN.name], ['C', 'THUNDER CALL (awakened, once)'], ['B', 'GUILTY (awakened: a vote)'], ['T', 'JUSTICE']],
  zoneInfo: [{ id: IDS.zone, name: 'JUSTICE', blurb: 'Opponents in range: 25% longer cooldowns; 33% chance to punish an ankle-breaker.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.thunderCall, a3: IDS.guilty }, cine: IDS.cine,
    start(ctx) { ctx.emit('judgement:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('judgement:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.06) dot(p.pos.x + Math.cos(a) * JDRIB.r, p.pos.y + Math.sin(a) * JDRIB.r, PALETTE.gold);
      for (let a = 0; a < Math.PI * 2; a += 0.04) dot(p.pos.x + Math.cos(a) * SLAM.r, p.pos.y + Math.sin(a) * SLAM.r, PALETTE.amber);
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
