// SCARY MONSTER (request 12 §16; docs/anime/scarymonster.md). Gameplay only: registers the Style, its abilities and
// its Zone on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js);
// the live cinematic (live.js) is registered here at load.
//
//   C             scarymonster.timeSkipCrossover  TIME SKIP CROSSOVER (15 s, with the ball): he skips a body width
//                                        sideways (the skipped frames: he is simply elsewhere) and the ball changes
//                                        hands; a defender in front within reach is stunned briefly. With a teammate
//                                        on the court it unlocks:
//   C follow-up   scarymonster.revolverPass  REVOLVER PASS (15 s): an energy revolver fires the REAL ball at a teammate
//                                        at very high speed (a protected pass: ordinary hands can't take it); the
//                                        receiver gets a quicker catch-and-shoot for a moment - never a basket
//   V (on ball)   scarymonster.legShot   LEG SHOT (20 s): someone in front of him within 30 ft is slowed for 5 s
//   V (off ball)  scarymonster.bulletPressure  BULLET PRESSURE (25 s): a very long shot at the ball. A stationary enemy
//                                        holder has it knocked loose back toward him; a loose ball within reach is
//                                        pulled to him; a holder mid-dribble (a dribble move, dribble frames, or on the
//                                        run) makes it fail. Either way the ball is a real free ball: anyone in its way
//                                        can take it
//   passive       scarymonster.predatorsReach  PREDATOR'S REACH: descriptive (the kit's identity, the AI's preference) -
//                                        no hidden number, no extra steal (request §16)
//   G             SCARY MONSTERS         the Awakening (WITHOUT the ball: "Must not have ball for this style to
//                                        awaken!"): the dinosaur form on his own body (a scaled green material, a
//                                        tail the fx draws), faster; an enemy holder close to him loses the ball to him
//                                        at the transformation (through the protection rules); 2.9 s live cinematic
//   passive (aw.) scarymonster.tailForm  TAIL FORM: in the form, faster with the ball and quicker dribbles (the tail
//                                        dribbles: fx syncs it to the ball)
//   B (awakened)  scarymonster.theWorld  THE WORLD (once): time stops for 5 s - every opponent frozen (play.time); during
//                                        it B is TIME SKIP and Time Skip has no cooldown (only Time Skip)
//   T             scarymonster.dinosaur  DINOSAUR (the Zone): 10% shorter cooldowns; faster the farther he is from
//                                        the ball (capped); quicker dribbles after picking up a loose ball
// Per-athlete state: p.anime.scarymonster = { world } (made on first read, so a borrowed kit works too).
// Every outcome emits 'scarymonster:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND, STEAL_OUT } from '../../play/contracts.js';
import { GUARD_CATS } from '../../play/guard.js';
import { faceBody } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, TSKIP, REV, LEG, BULLET, AWAKEN, TAIL, WORLD, ZONE, STATUS } from './config.js';
import { playOf, slotBusy, occupy } from './play.js';
import { unit, D2, at, aimOf, moveDir, seen, frontOpp, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const on = (ctx, ev, fn) => { const off = ctx.bus.on(ev, fn); ctx.onEnd(off); return off; };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const HAND_Z = 3.4;

// ---------------------------------------------------------------- per-athlete state (made on first read)
export function scaryRec(p) {
  const A = p?.anime;
  if (!A) return { world: false };
  if (!A.scarymonster) A.scarymonster = { world: false };
  return A.scarymonster;
}
export const inWorld = (p) => !!p?.anime?.scarymonster?.world;
// Time Skip's cooldown: none while HIS World runs (the only exception: request §16 "only the documented movement")
const tskipCd = (p) => (inWorld(p) ? 0 : TSKIP.cooldown);
// the awakened B: THE WORLD, and while it runs, TIME SKIP (scary 6:12: the HUD's B became Time Skip)
const worldB = (p) => (inWorld(p) ? IDS.timeSkipCrossover : IDS.theWorld);
worldB.ids = [IDS.theWorld, IDS.timeSkipCrossover];

// ---------------------------------------------------------------- lookups (ai.js reads them too)
function midX(E) { const hs = E.world?.hoops || []; return hs.length >= 2 ? (hs[0].x + hs[1].x) / 2 : null; }
// is a point on p's attacking half? (only with a match: practice has no halves)
function onAttackHalf(E, p, x) {
  if (!E.match) return false;
  const m = midX(E), h = E.attackHoop(p);
  return m != null && !!h && (x < m) === (h.x < m);
}
// the receiver: the teammate the stick points at (within REV.cone), else the nearest one in range
export function pickMate(p, intent, E) {
  const list = E.teammatesOf(p).filter((q) => q !== p && !q.down && E.inPlay(q)).map((q) => ({ q, d: D2(p.pos, q.pos), v: { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y } }))
    .filter((x) => x.d >= REV.minD && x.d <= REV.maxD);
  if (!list.length) return null;
  const sd = intent?.dir;
  if (sd && Math.hypot(sd.x, sd.y) > 0.3) {
    const cone = list.map((x) => ({ ...x, off: angleBetween(sd, x.v) })).filter((x) => x.off < REV.cone).sort((a, b) => a.off + a.d * 0.004 - (b.off + b.d * 0.004));
    if (cone.length) return cone[0].q;
  }
  return list.sort((a, b) => a.d - b.d)[0].q;
}
// is this holder mid-dribble (an evasive dribble move, dribble frames, or carrying it on the run)?
export function midDribble(L, q) {
  if (!q) return false;
  if (q.move?.dribble) return true;
  const pl = playOf(L), t = pl?.now?.() ?? L.now();
  if ((q.play?.prot || []).some((w) => w.kind === PROT_KIND.DRIBBLE && t >= w.t0 - 1e-12 && t < w.t1 - 1e-12)) return true;
  return Math.hypot(q.vel?.x || 0, q.vel?.y || 0) > BULLET.still;
}
// Bullet Pressure's ball: { ball, q (an enemy holder) | null, d } or { why: the official toast }
export function bulletTarget(L, p) {
  const E = L.engine, q = E.holderOf(p);
  if (q) {
    if (q === p || E.sameTeam(q, p) || !validOpp(L, p, q) || !seen(L, p, q)) return { why: TOAST.tooFar };
    if (onAttackHalf(E, p, q.pos.x)) return { why: TOAST.wrongSide };
    const d = D2(p.pos, q.pos);
    if (d > BULLET.range) return { why: TOAST.tooFar };
    return { ball: q.ball, q, d };
  }
  let b = null, bd = Infinity;
  for (const x of E.gameBalls()) { if (x.heldBy) continue; const d = Math.hypot(x.x - p.pos.x, x.y - p.pos.y); if (d < bd) { bd = d; b = x; } }
  if (!b) return { why: TOAST.tooFar };
  if (onAttackHalf(E, p, b.x)) return { why: TOAST.wrongSide };
  if (bd > BULLET.range) return { why: TOAST.tooFar };
  if ((b.z || 0) > BULLET.zMax) return { why: TOAST.tooUp };
  return { ball: b, q: null, d: bd };
}
// Leg Shot's target: the opponent in front of him (the aim, else his facing) -> { q, d } | null
export const legTarget = (L, p, dir) => frontOpp(L, p, dir, LEG.range, LEG.cone);

// a free ball thrown at his hands: it flies at him and his catch volume takes it (anybody on the way can take it)
function throwBack(ctx, b, q, why) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), L = ctx.layer;
  const f = p.bodyFacing ?? p.facing ?? 0, Hd = { x: p.pos.x + Math.cos(f) * 0.8, y: p.pos.y + Math.sin(f) * 0.8, z: (p.z || 0) + HAND_Z };
  const from = q ? { x: q.pos.x, y: q.pos.y, z: 3.6 } : { x: b.x, y: b.y, z: b.z || 0 };
  const d = Math.hypot(Hd.x - from.x, Hd.y - from.y, Hd.z - from.z), t = clamp(d / BULLET.back, BULLET.backMin, BULLET.backMax);
  const vel = { vx: (Hd.x - from.x) / t, vy: (Hd.y - from.y) / t, vz: (Hd.z - from.z) / t + 0.5 * G * t };
  const r = pl.ball.loose(q || b, { by: p, vel, why });
  if (!r?.ok) return r || { ok: false, reason: 'refused' };
  D.back = { from, t: L.now(), dur: t };
  D.V = pl.aerial.catchVolume(p, { zMin: -0.5, zMax: 9, r: BULLET.catchR, window: t + 0.5, source: why, allowFlight: true,
    onCatch: (e) => { if (!D.caught) { D.caught = true; ctx.emit('scarymonster:bullet', { stage: 'catch', at: at(p), ball: e.at }); } } });
  ctx.onEnd(() => D.V?.off());
  return { ok: true, from, dur: t };
}

// ================================================================ C: TIME SKIP CROSSOVER
registerAbility({
  id: IDS.timeSkipCrossover, name: 'TIME SKIP CROSSOVER', kind: 'base', cooldown: tskipCd, icon: ICONS.timeSkipCrossover,
  ai: { cat: 'move', risk: 0.15, dist: TSKIP.range },
  desc: 'With the ball: skip a body width sideways and switch hands in a blink. A defender in front of you is stunned briefly. With a teammate on the court, C becomes Revolver Pass.',
  requires: { airborne: false },         // (the ball: check() - the game's own toast, "Not usable without ball!")
  target: { kind: 'none' },
  phases: [['skip', TSKIP.skip], ['flick', TSKIP.flick], ['recover', TSKIP.recover]],
  commitAt: 'skip', resolveAt: { phase: 'flick', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  followups: { ok: IDS.revolverPass }, followupWindow: REV.window,
  copy: { ok: true, why: 'works alone: a sideways skip, dribble frames and a stun (the follow-up comes with it)', followups: 'own' },
  check(ctx) { if (!ctx.p.ball) return TOAST.noBall; if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data;
    const fwd = aimOf(L, p, ctx.intent);
    D.def = frontOpp(L, p, fwd, TSKIP.range, TSKIP.cone)?.q || null;
    // the side: the stick's side of his facing if it has one, else away from the defender's reaching hand (his right)
    const st = ctx.intent?.dir ? unit(ctx.intent.dir.x, ctx.intent.dir.y) : moveDir(L, p, {});
    const right = { x: -fwd.y, y: fwd.x };
    let s = st.x * right.x + st.y * right.y;
    if (Math.abs(s) < 0.2) s = D.def ? -((D.def.d?.hand ?? 1) >= 0 ? 1 : -1) : (p.d?.hand ?? 1) >= 0 ? -1 : 1;
    D.side = s >= 0 ? 1 : -1;
    D.dir = { x: right.x * D.side, y: right.y * D.side };
    D.from = at(p);
    occupy(ctx, [['skip', TSKIP.skip], ['flick', TSKIP.flick]], { move: 'locked' });
    ctx.emit('scarymonster:tskip', { stage: 'start', at: at(p), dir: D.dir, side: D.side, victim: D.def, world: inWorld(p) });
    void E;
  },
  enter: {
    skip(ctx) {
      const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
      // the skipped frames: he is simply a body width over (a blink, the ball in his hands), facing where he faced
      const face = p.bodyFacing ?? p.facing ?? 0;
      const to = E.clampToBounds(p.pos.x + D.dir.x * TSKIP.shift, p.pos.y + D.dir.y * TSKIP.shift, 1);
      E.blink(p, to.x, to.y, { vel: { x: D.dir.x * 6, y: D.dir.y * 6 }, face, margin: 1 });
      if (pl) {
        // a real dribble: dribble frames over the skip and the flick (a steal into them ankles the stealer)
        pl.protect.open(p, PROT.STEAL, { dur: TSKIP.guard, kind: PROT_KIND.DRIBBLE, source: IDS.timeSkipCrossover });
        pl.protect.open(p, PROT.STEAL_ABILITY, { dur: TSKIP.guard, kind: PROT_KIND.DRIBBLE, source: IDS.timeSkipCrossover });
        ctx.onEnd(() => pl.protect.closeSource?.(p, IDS.timeSkipCrossover));
      }
      ctx.emit('scarymonster:tskip', { stage: 'skip', at: at(p), from: D.from, dir: D.dir, side: D.side });
    },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the ball changes hands (the crossover itself): an evasive dribble across, no charge spent
    const mv = pl ? pl.dribble.evade(p, { dir: D.dir, free: true, src: IDS.timeSkipCrossover, distMul: TSKIP.distMul }) : null;
    const q = D.def;
    let stunned = false;
    if (q && validOpp(L, p, q) && !q.down && D2(p.pos, q.pos) <= TSKIP.range + 3) stunned = !!E.stun(q, TSKIP.stun, { by: p, source: IDS.timeSkipCrossover, id: STATUS.tskipStun, name: 'TIME SKIP' });
    const mates = !!pickMate(p, {}, E);
    ctx.emit('scarymonster:tskip', { stage: 'flick', at: at(p), victim: q, to: q ? at(q) : null, stunned, moved: !!(mv?.ok || mv?.buffered), mates });
    return { ok: true, result: { stunned, victim: q?.name ?? null }, followup: mates ? IDS.revolverPass : false, followupWindow: REV.window };
  },
});

// ================================================================ C follow-up: REVOLVER PASS
registerAbility({
  id: IDS.revolverPass, name: 'REVOLVER PASS', kind: 'followup', cooldown: REV.cooldown, icon: ICONS.revolverPass,
  ai: { cat: 'pass', risk: 0.1, callForPass: false },
  desc: 'After a Time Skip: fire the ball at a teammate with an energy revolver - a very fast pass ordinary hands cannot take. The receiver gets a quicker shot for a moment.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['draw', REV.draw], ['fire', REV.fire]],
  commitAt: 'draw', resolveAt: { phase: 'fire', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'works alone: a protected pass and a short shot buff on the receiver', followups: 'none' },
  check(ctx) { if (!playOf(ctx.layer)) return 'play layer only'; return pickMate(ctx.p, ctx.intent, ctx.engine) ? slotBusy(ctx) : TOAST.noMate; },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.to = pickMate(p, ctx.intent, ctx.engine);
    if (D.to) faceBody(p, Math.atan2(D.to.pos.y - p.pos.y, D.to.pos.x - p.pos.x));
    occupy(ctx, [['draw', REV.draw], ['fire', REV.fire]], { move: 'locked' });
    ctx.emit('scarymonster:revolver', { stage: 'draw', at: at(p), to: D.to ? at(D.to) : null, mate: D.to || null });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.to;
    if (!q || !E.inPlay(q) || !E.sameTeam(q, p) || q.down) { ctx.emit('scarymonster:revolver', { stage: 'miss', at: at(p), why: 'no teammate' }); return { ok: false, reason: 'no teammate' }; }
    const r = pl.pass.throw(p, { to: q, protect: [PROT.INTERCEPT], speed: REV.speed, style: 'revolver' });
    if (!r?.ok) { ctx.emit('scarymonster:revolver', { stage: 'miss', at: at(p), why: r?.reason || 'refused' }); return { ok: false, reason: r?.reason || 'refused' }; }
    // "opening an easy shot": the receiver's catch-and-shoot is quicker for REV.boost s after HIS catch of THIS pass
    const off = L.bus.on(EV.PASS_CATCH, (e) => {
      if (e.from !== p) return;
      off();
      if (e.who !== q) return;
      pl.mods.apply(q, { family: STATUS.revBoost, by: p, source: IDS.revolverPass, caps: { 'shoot.prep': { mul: REV.prep }, 'shoot.release': { mul: REV.release } }, dur: REV.boost, name: 'REVOLVER', show: true });
      L.bus.emit('scarymonster:revolver', { who: p, stage: 'catch', at: at(q), mate: q });
    });
    E.after?.(3, off);
    ctx.emit('scarymonster:revolver', { stage: 'fire', at: at(p), to: at(q), mate: q, speed: REV.speed });
    return { ok: true, result: { to: q.name } };
  },
});

// ================================================================ V (on ball): LEG SHOT
registerAbility({
  id: IDS.legShot, name: 'LEG SHOT', kind: 'base', cooldown: LEG.cooldown, icon: ICONS.legShot,
  ai: { cat: 'debuff', risk: 0.1, dist: LEG.range },
  desc: 'With the ball: a low shot of energy at the feet of the opponent in front of you (30 ft). They are slowed for 5 seconds.',
  requires: { ball: 'own' },
  target: { kind: 'none' },
  phases: [['aim', LEG.aim], ['fire', LEG.fire], ['recover', 0.15]],
  commitAt: 'aim', resolveAt: { phase: 'fire', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a run-speed debuff through play.mods', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return 'play layer only';
    if (busyMove(ctx.p)) return 'busy';
    if (!legTarget(ctx.layer, ctx.p, aimOf(ctx.layer, ctx.p, ctx.intent))) return TOAST.front;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = legTarget(L, p, aimOf(L, p, ctx.intent))?.q || null;
    if (D.q) faceBody(p, Math.atan2(D.q.pos.y - p.pos.y, D.q.pos.x - p.pos.x));
    occupy(ctx, [['aim', LEG.aim], ['fire', LEG.fire]], { move: 'slow' });
    ctx.emit('scarymonster:leg', { stage: 'aim', at: at(p), victim: D.q, to: D.q ? at(D.q) : null });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (!q || !validOpp(L, p, q) || D2(p.pos, q.pos) > LEG.range + 4) { ctx.emit('scarymonster:leg', { stage: 'miss', at: at(p), why: 'gone' }); return { ok: false, reason: 'target lost' }; }
    pl.mods.apply(q, { family: STATUS.legSlow, by: p, source: IDS.legShot, caps: { 'move.run': { mul: LEG.slow }, 'move.ballRun': { mul: LEG.slow } }, dur: LEG.dur, name: 'LEG SHOT', show: true });
    ctx.emit('scarymonster:leg', { stage: 'hit', at: at(p), victim: q, to: at(q), dur: LEG.dur });
    return { ok: true, result: { victim: q.name } };
  },
});

// ================================================================ V (off ball): BULLET PRESSURE
registerAbility({
  id: IDS.bulletPressure, name: 'BULLET PRESSURE', kind: 'base', cooldown: BULLET.cooldown, icon: ICONS.bulletPressure,
  ai: { cat: 'steal', risk: 0.2, dist: BULLET.range },
  desc: 'Off the ball: a very long shot at the ball. A holder standing still has it knocked loose and it flies back to you; a loose ball in reach is pulled to you. It fails against a holder who is dribbling.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['aim', BULLET.aim], ['fire', BULLET.fire], ['pull', BULLET.backMax + 0.3], ['recover', 0.15]],
  commitAt: 'aim', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  acquire: { window: 0.15, reasons: [TOAST.tooUp] },
  copy: { ok: true, why: 'works alone: a knock-loose through the protection rules, a free ball and a catch volume', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return 'play layer only';
    if (busyMove(ctx.p)) return 'busy';
    const t = bulletTarget(ctx.layer, ctx.p);
    return t.why || slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.t = bulletTarget(L, p);
    const tx = D.t.q ? D.t.q.pos : D.t.ball;
    faceBody(p, Math.atan2(tx.y - p.pos.y, tx.x - p.pos.x));
    occupy(ctx, [['aim', BULLET.aim], ['fire', BULLET.fire]], { move: 'locked' });
    ctx.emit('scarymonster:bullet', { stage: 'aim', at: at(p), to: { x: tx.x, y: tx.y }, victim: D.t.q || null, kind: D.t.q ? 'holder' : 'loose' });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), t = D.t || {};
    const fail = (why, extra = {}) => { D.miss = why; ctx.emit('scarymonster:bullet', { stage: 'fail', at: at(p), why, ...extra }); return { ok: false, reason: why }; };
    const q = t.q && t.q.ball ? t.q : null, b = q ? q.ball : t.ball;
    if (!b || (!q && (b.heldBy || !E.gameBalls().includes(b)))) return fail('gone');
    if (q) {
      if (!validOpp(L, p, q)) return fail('gone');
      const hit = { x: q.pos.x, y: q.pos.y, z: 3.6 };
      // mid-dribble: the shot meets the dribble and goes nowhere (no possession for him)
      if (midDribble(L, q)) return fail('dribble', { to: hit, victim: q });
      const o = pl.protect.stealOutcome(p, q, { ability: true });
      if (o.out !== STEAL_OUT.OPEN) return fail(o.out === STEAL_OUT.ANKLE ? 'dribble' : 'protected', { to: hit, victim: q });
      const r = throwBack(ctx, b, q, IDS.bulletPressure);
      if (!r.ok) return fail(r.reason || 'refused', { to: hit, victim: q });
      ctx.emit('scarymonster:bullet', { stage: 'knock', at: at(p), to: hit, victim: q, back: r.dur });
      return { ok: true, result: { kind: 'knock', victim: q.name } };
    }
    if ((b.z || 0) > BULLET.zMax + 1 || D2(p.pos, b) > BULLET.range + 4) return fail('out of reach');
    const hit = { x: b.x, y: b.y, z: b.z || 0 };
    const r = throwBack(ctx, b, null, IDS.bulletPressure);
    if (!r.ok) return fail(r.reason || 'refused', { to: hit });
    ctx.emit('scarymonster:bullet', { stage: 'pull', at: at(p), to: hit, back: r.dur });
    return { ok: true, result: { kind: 'pull' } };
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p;
    if (ctx.phase !== 'pull') return;
    if (D.miss || p.ball || D.caught) { if (p.ball && !D.caught) { D.caught = true; ctx.emit('scarymonster:bullet', { stage: 'catch', at: at(p) }); } ctx.next(); return; }
    if (D.back && ctx.layer.now() > D.back.t + D.back.dur + 0.3) { ctx.emit('scarymonster:bullet', { stage: 'lost', at: at(p) }); ctx.next(); }
  },
  end(ctx) { ctx.data.V?.off?.(); },
});

// ================================================================ B (awakened): THE WORLD
// Time stops for 5 s: every opponent frozen through play.time (the scoped freeze - never the match clock); his team
// moves; during it B is TIME SKIP and Time Skip has no cooldown. Once per Awakening.
registerAbility({
  id: IDS.theWorld, name: 'THE WORLD', kind: 'ultimate', cooldown: 0, uses: WORLD.uses, icon: ICONS.theWorld,
  ai: { cat: 'buff', risk: 0.05 },
  desc: 'Awakened, once: stop time for 5 seconds. Every opponent freezes, and Time Skip has no cooldown while it lasts (B becomes Time Skip).',
  copy: { ok: false, why: "a once-per-Awakening time stop tied to Scary Monster's Awakening" },
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['stop', WORLD.stop], ['world', WORLD.dur], ['restore', WORLD.restore]],
  commitAt: 'stop', resolveAt: { phase: 'world', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  overlap: true,
  whiff: 'refund',
  check(ctx) { if (!playOf(ctx.layer)?.time) return 'play layer only'; return null; },
  start(ctx) { ctx.emit('scarymonster:world', { stage: 'stop', at: at(ctx.p), dur: WORLD.dur, toast: TOAST.world }); },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), R = scaryRec(p);
    D.frozen = [];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q)) continue;
      const e = pl.time.apply(q, { scale: 0, by: p, source: IDS.theWorld, dur: WORLD.dur, name: 'THE WORLD', attack: GUARD_CATS.TIME });
      D.frozen.push({ who: q, at: at(q), ok: !!e });
    }
    R.world = true;
    ctx.onEnd(() => { R.world = false; pl.time.clearBy({ by: p, source: IDS.theWorld }, 'world end'); });
    // C or B, Time Skip is ready now (its cooldown function reads the World)
    L.abilities.resetCooldown(p, IDS.timeSkipCrossover);
    ctx.emit('scarymonster:world', { stage: 'on', at: at(p), dur: WORLD.dur, frozen: D.frozen });
    return { ok: true, result: { frozen: D.frozen.filter((f) => f.ok).length } };
  },
  enter: {
    restore(ctx) {
      const p = ctx.p, pl = playOf(ctx.layer);
      scaryRec(p).world = false;
      pl?.time?.clearBy?.({ by: p, source: IDS.theWorld }, 'restored');
      ctx.emit('scarymonster:world', { stage: 'restore', at: at(p) });
    },
  },
  end(ctx) { const p = ctx.p; if (scaryRec(p).world) { scaryRec(p).world = false; playOf(ctx.layer)?.time?.clearBy?.({ by: p, source: IDS.theWorld }, 'end'); } },
});

// ================================================================ T: Zone DINOSAUR
// 10% off every cooldown he starts (any Style: the Zone goes with any of them); faster the farther he is from the
// ball (capped at ZONE.d1); quicker dribbles for a while after he picks up a loose ball
const LOOSE_HOW = new Set(['recover', 'collect', 'rebound']);   // a free ball picked up (play/ball.js transfer hows)
const zoneRun = (d) => 1 + (ZONE.runMax - 1) * clamp((d - ZONE.d0) / (ZONE.d1 - ZONE.d0), 0, 1);
export function ballDist(E, p) {
  const q = E.holderOf(p);
  if (q) return q === p ? 0 : D2(p.pos, q.pos);
  let best = Infinity;
  for (const b of E.gameBalls()) { const d = b.heldBy ? D2(p.pos, b.heldBy.pos) : D2(p.pos, b); if (d < best) best = d; }
  return best;
}
registerZone({
  id: IDS.zone, name: 'DINOSAUR', style: ID, dur: ZONE.dur,
  blurb: '10% shorter cooldowns, faster the farther you are from the ball, quicker dribbles after a loose-ball pickup.',
  components: [
    { id: 'cooldown', kind: 'general', tag: 'ability', text: '10% less cooldown on abilities' },
    { id: 'speed', kind: 'general', tag: 'move', text: 'The farther away the ball is, the faster you move' },
    { id: 'pickup', kind: 'general', tag: 'dribble', text: 'Faster dribbling after picking up a loose ball' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.mul = 1;
    // every cooldown he starts runs 10% shorter (read right after the commit set it)
    D.offCd = L.bus.on('ability:commit', (e) => {
      if (e.who !== p || !e.ab) return;
      const st = L.abilities.stateOf(p, e.ab);
      if (st && st.cd > 0) { st.cd *= ZONE.cdMul; st.cdMax *= ZONE.cdMul; }
    });
    // a loose ball picked up (a free ball, not a restart): quicker dribbles for a while
    D.offPick = L.bus.on(EV.TRANSFER, (e) => {
      if (e.who !== p || !LOOSE_HOW.has(e.how) || !pl) return;
      pl.mods.apply(p, { family: STATUS.zonePick, by: p, source: IDS.zone, caps: { 'dribble.speedMul': { mul: ZONE.dribble } }, dur: Math.min(ZONE.pickup, ctx.left), name: 'DINOSAUR', show: false });
      L.bus.emit('scarymonster:zone', { who: p, stage: 'pickup', at: at(p), dur: ZONE.pickup });
    });
    L.bus.emit('scarymonster:zone', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  step(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (!pl) return;
    const m = zoneRun(ballDist(L.engine, p)), q = Math.round(m / ZONE.step) * ZONE.step;
    if (Math.abs(q - D.mul) < 1e-6) return;
    D.mul = q;
    if (q <= 1 + 1e-6) pl.mods.remove(p, STATUS.zoneRun, p);
    else pl.mods.apply(p, { family: STATUS.zoneRun, by: p, source: IDS.zone, caps: { 'move.run': { mul: q } }, dur: ctx.left, name: null, show: false });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    D.offCd?.(); D.offPick?.();
    pl?.mods?.clearBy?.({ by: p, source: IDS.zone });
    ctx.layer.bus.emit('scarymonster:zone', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Awakening: SCARY MONSTERS (the dinosaur form)
function awakenStart(ctx) {
  const L = ctx.layer, E = ctx.engine || L.engine, p = ctx.p, pl = playOf(L);
  scaryRec(p);
  pl?.forms?.set?.(p, { id: STATUS.form, source: IDS.awaken, by: p, dur: AWAKEN.dur, name: 'SCARY MONSTERS', look: AWAKEN.look });
  // the form is faster; TAIL FORM: with the ball, faster still and quicker dribbles (the tail dribbles)
  pl?.mods?.apply?.(p, { family: STATUS.tail, by: p, source: IDS.awaken, caps: { 'move.run': { mul: AWAKEN.run }, 'move.ballRun': { mul: TAIL.ballRun }, 'dribble.speedMul': { mul: TAIL.dribble } }, dur: AWAKEN.dur, name: 'TAIL FORM', show: false });
  // the automatic steal at the transformation: the nearest enemy holder within reach, through the protection rules
  let stole = null, why = null;
  const q = E.holderOf(p);
  if (pl && validOpp(L, p, q) && seen(L, p, q) && D2(p.pos, q.pos) <= AWAKEN.stealR && !p.ball) {
    const o = pl.protect.stealOutcome(p, q, { ability: true });
    if (o.out === STEAL_OUT.OPEN) { const r = pl.ball.transfer(q, p, 'steal', { force: true }); if (r?.ok) stole = q; else why = r?.reason || 'refused'; }
    else why = o.out;
  }
  ctx.emit('scarymonster:awaken', { stage: 'start', at: at(p), tick: tick(L), stole, from: stole ? at(stole) : null, why });
}
function awakenEnd(ctx, why) {
  const p = ctx.p, pl = playOf(ctx.layer);
  pl?.forms?.end?.(p, STATUS.form, why || 'end');
  pl?.mods?.remove?.(p, STATUS.tail, p);
  ctx.emit('scarymonster:awaken', { stage: 'end', at: at(p), why });
}

// ================================================================ the Style
registerStyle({
  id: ID, name: 'SCARY MONSTER', title: 'The Cold-Blooded Predator', rarity: 'limited', limited: true,
  desc: 'A predatory ball hawk (Basketball: Zero Scary Monster). Skips past defenders and fires the ball to a teammate, slows whoever stands in front of him, shoots the ball off a holder standing still from long range.',
  blurb: 'Skip past and fire the ball to a teammate; slow the man in front; shoot the ball loose from a holder standing still.',
  palette: PALETTE,
  passive: null,                          // PREDATOR'S REACH is descriptive (config REACH): no hidden number
  passiveInfo: { id: IDS.predatorsReach, name: "PREDATOR'S REACH", blurb: 'Stationary holders and loose balls are his prey.' },
  slots: { a1: IDS.timeSkipCrossover, a2: { onBall: IDS.legShot, offBall: IDS.bulletPressure } },
  moves: [['C', 'TIME SKIP CROSSOVER'], ['C', 'REVOLVER PASS (follow-up)'], ['V', 'LEG SHOT (with the ball)'], ['V', 'BULLET PRESSURE (off the ball)'], ['G', AWAKEN.name], ['-', 'TAIL FORM (awakened passive)'], ['B', 'THE WORLD'], ['T', 'DINOSAUR']],
  zoneInfo: [{ id: IDS.zone, name: 'DINOSAUR', blurb: '10% shorter cooldowns; faster far from the ball; quicker dribbles after a pickup.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: {}, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a3: worldB }, cine: IDS.cine, passive: IDS.tailForm,
    check(ctx) { return ctx.p.ball ? TOAST.awakenBall : null; },
    start: awakenStart,
    end: awakenEnd,
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): Leg Shot's reach, Bullet Pressure's reach
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.05) dot(p.pos.x + Math.cos(a) * LEG.range, p.pos.y + Math.sin(a) * LEG.range, PALETTE.lime);
      for (let a = 0; a < Math.PI * 2; a += 0.02) dot(p.pos.x + Math.cos(a) * BULLET.range, p.pos.y + Math.sin(a) * BULLET.range, PALETTE.gold);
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
