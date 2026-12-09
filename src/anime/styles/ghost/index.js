// GHOST - the October 31 2026 rework (request 12 §9; docs/anime/ghost.md). Gameplay only: registers the Style, its
// abilities and its Zone on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js,
// sfx.js, cine.js); the live cinematic (live.js) is registered here at load.
//
//   C (on ball)   ghost.ghostDash     GHOST DASH: the body thins and goes - a fast straight dash along the stick / aim
//                                     with the ball (one cut while it runs), see-through, through bodies, ordinary
//                                     steals fail into it (ability steals still land). No target needed
//   C (off ball)  ghost.fromTheDead   FROM THE DEAD: a circle of the dead opens under the enemy ball holder in range,
//                                     follows him for the call, locks, and rises: still inside it, the ball is knocked
//                                     loose (play.ball.loose 'deflect': nobody's yet). He can run out of it; a protected
//                                     dribble keeps the ball; i-frames refuse it. Never possession, never a stun
//   V             ghost.outOfBody     OUT OF BODY: the spirit (the real athlete, see-through, a little lighter, stealable)
//                                     leaves the body (a cosmetic actor: his own snapshot) where it stands; at the end of
//                                     the time - or the moment he scores - the spirit is back in the body (a blink, the
//                                     ball with him if he has it)
//   G             WAZZZZZUUUUUPPPP!!!!  the Awakening (must NOT have the ball, ~60 s; live cinematic 'ghost.wazzup'):
//   C (awakened)  ghost.phantomTwin   PHANTOM TWIN (once, attacking half): a spectral twin steps out beside him, both
//                                     rise, and the real ball leaves from the twin's hands - a sure, unblockable shot
//                                     (2 or 3 by the spot, the world judges it like any shot)
//   B (awakened)  ghost.incomingCall  INCOMING CALL (once, no ball, anywhere): the enemy holder's phone rings - pass or
//                                     shoot in the ring and the call drops (refunded); answered, he is held (a
//                                     reservation), Ghost is beside him and takes the ball (the ball authority)
//   T             ghost.spooky        SPOOKY: his dunks unblockable by ordinary blocks, no ankle breaks, faster passes
// Every outcome emits 'ghost:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { VIS } from '../../core/visibility.js';
import { ACT, EV, PROT, PROT_KIND, STEAL_OUT } from '../../play/contracts.js';
import { solveFlight, rimOf, airborne, faceBody, SHOOT_EV } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, DASH, DEAD, OOB, AWAKEN, TWIN, CALL, SPOOKY, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, stickOf, moveDir, seen, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const tick = (L) => Math.round(L.now() * 60);
const validOpp = (L, p, q) => !!q && q !== p && q.anime?.layer === L && L.engine.inPlay(q) && !L.engine.sameTeam(p, q);
const busyMove = (p) => moveBusy(p);   // (request 14 F-G: core/moves.js)
const stopDash = (D, why) => { if (D.dash && !D.dash.done) D.dash.stop?.(why); D.dash = null; };

// the enemy holder p can reach with a targeted move (seen, in range), or null
export function enemyHolder(L, p, range = Infinity) {
  const q = L.engine.holderOf(p);
  if (!validOpp(L, p, q) || !seen(L, p, q)) return null;
  return D2(p.pos, q.pos) <= range ? q : null;
}
// what a holder has against a knock / a take right now: 'dribble' (dribble frames) | 'iframe' | null (open)
export function guardOf(L, p, q) {
  const pl = playOf(L);
  if (!pl) return q.move?.dribble ? 'dribble' : null;
  if (pl.protect.has(q, PROT.BALL)) return 'iframe';
  const o = pl.protect.stealOutcome(p, q, { ability: true });
  if (o.window?.kind === PROT_KIND.DRIBBLE || o.out === STEAL_OUT.ANKLE) return 'dribble';
  // (a dribble's frames cover ordinary steals; parity may leave ability steals out of them: a dribble still keeps it)
  if (pl.protect.stealOutcome(p, q, { ability: false }).window?.kind === PROT_KIND.DRIBBLE) return 'dribble';
  return o.out === STEAL_OUT.REFUSED ? 'iframe' : null;
}

// ================================================================ C (on ball): GHOST DASH
function dashLeg(ctx, dir, dur) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  stopDash(D, 'cut');
  const dist = (DASH.dist / DASH.dash) * dur, face = Math.atan2(dir.y, dir.x);
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / dur, ball: 'carry', act: slotId(ctx.ab.id), face })
    : ctx.engine.drive(p, { dir, dist, speed: dist / dur, dur, ball: 'carry' });
  D.dash = r?.ok ? r.handle : null;
  D.dir = dir;
}
registerAbility({
  id: IDS.ghostDash, name: 'GHOST DASH', kind: 'base', cooldown: DASH.cooldown, icon: ICONS.ghostDash,
  ai: { cat: 'move', risk: 0.15, dist: DASH.dist },
  desc: 'With the ball: your body thins and you dash a long way along the stick, through bodies. Ordinary steals fail into it; you can cut it once.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', DASH.gather], ['dash', DASH.dash], ['settle', DASH.settle]],
  commitAt: 'gather', resolveAt: { phase: 'settle', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a carried dash with its own protection window', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.dir = moveDir(L, p, ctx.intent); D.from = at(p); D.cut = false;
    occupy(ctx, [['gather', DASH.gather], ['dash', DASH.dash]], { protect: DASH.protect, move: 'locked' });
    L.visibility?.set?.(p, VIS.TRANSLUCENT, { observers: 'all', alpha: DASH.alpha, dur: DASH.gather + DASH.dash + DASH.settle, revealOn: ['stun'], source: IDS.ghostDash });
    ctx.onEnd(() => L.visibility?.clear?.(p, IDS.ghostDash));
    if (DASH.phase) ctx.apply(p, { id: STATUS.dashPhase, name: null, cat: 'buff', family: STATUS.dashPhase, show: false, flags: { phase: true }, dur: DASH.gather + DASH.dash + 0.05, endWith: true });
    faceBody(p, Math.atan2(D.dir.y, D.dir.x));
    ctx.emit('ghost:dash', { stage: 'gather', at: D.from, dir: D.dir });
  },
  enter: {
    dash(ctx) {
      dashLeg(ctx, ctx.data.dir, DASH.dash);
      ctx.emit('ghost:dash', { stage: 'go', at: at(ctx.p), dir: ctx.data.dir, dur: DASH.dash });
    },
    settle(ctx) { stopDash(ctx.data, 'settle'); release(ctx, 'settle'); },
  },
  // one cut: the human's stick (or the AI's intent, read at the press) far enough off the line, early enough
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase !== 'dash' || D.cut || ctx.phaseT > DASH.dash * DASH.cutWindow) return;
    const s = stickOf(ctx.layer, ctx.p);
    if (!s || angleBetween(s, D.dir) < DASH.cutAngle) return;
    D.cut = true;
    dashLeg(ctx, s, Math.max(0.05, DASH.dash - ctx.phaseT));
    ctx.emit('ghost:dash', { stage: 'cut', at: at(ctx.p), dir: s });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    ctx.emit('ghost:dash', { stage: 'end', at: at(p), from: D.from, cut: D.cut });
    return { ok: true, result: { from: D.from, to: at(p), cut: D.cut } };
  },
  end(ctx) { stopDash(ctx.data, 'ability end'); },
});

// ================================================================ C (off ball): FROM THE DEAD
registerAbility({
  id: IDS.fromTheDead, name: 'FROM THE DEAD', kind: 'base', cooldown: DEAD.cooldown, icon: ICONS.fromTheDead,
  ai: { cat: 'steal', risk: 0.25, dist: DEAD.range },
  desc: 'Off the ball: the dead rise in a circle under the enemy ball holder. Still inside it when they come up, he loses the ball. Run out of it, or dribble through it.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['call', DEAD.call], ['rise', DEAD.rise], ['grab', DEAD.grab], ['sink', DEAD.sink]],
  commitAt: 'call', resolveAt: { phase: 'grab', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  overlap: true,                      // (he keeps moving: the dead do the work)
  acquire: { window: 0.2, reasons: [TOAST.noHolder] },
  copy: { ok: true, why: 'works alone: a knock through the ball authority', followups: 'none' },
  check(ctx) { return enemyHolder(ctx.layer, ctx.p, DEAD.range) ? null : TOAST.noHolder; },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = enemyHolder(L, p, DEAD.range); D.c = at(D.q);
    ctx.emit('ghost:dead', { stage: 'call', at: at(p), victim: D.q, c: D.c, r: DEAD.ring });
  },
  step(ctx) {
    const D = ctx.data;
    // the circle follows him for the call, then stays where it is
    if (ctx.phase === 'call' && D.q && ctx.layer.engine.inPlay(D.q)) { D.c = at(D.q); }
  },
  enter: {
    rise(ctx) { ctx.emit('ghost:dead', { stage: 'rise', at: at(ctx.p), victim: ctx.data.q, c: ctx.data.c, r: DEAD.ring, dur: DEAD.rise }); },
    sink(ctx) { ctx.emit('ghost:dead', { stage: 'sink', at: at(ctx.p), c: ctx.data.c }); },
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    const whiff = (why) => { ctx.emit('ghost:dead', { stage: 'whiff', at: at(p), c: D.c, victim: q, why }); return { ok: false, reason: why }; };
    if (!validOpp(L, p, q) || !q.ball) return whiff('no ball');
    const d = D2(q.pos, D.c);
    if (d > DEAD.ring) return whiff('escaped');
    const g = guardOf(L, p, q);
    if (g === 'iframe') { ctx.emit('ghost:dead', { stage: 'refused', at: at(p), c: D.c, victim: q }); return { ok: false, reason: 'protected' }; }
    if (g === 'dribble') { ctx.emit('ghost:dead', { stage: 'countered', at: at(p), c: D.c, victim: q }); return { ok: false, reason: 'countered' }; }
    // the pop: out of the circle, away from its centre (straight up and out along his facing if he stands on it)
    const u = d > 0.3 ? unit(q.pos.x - D.c.x, q.pos.y - D.c.y) : unit(Math.cos(q.bodyFacing ?? q.facing ?? 0), Math.sin(q.bodyFacing ?? q.facing ?? 0));
    const vel = { vx: u.x * DEAD.knock, vy: u.y * DEAD.knock, vz: DEAD.knockUp };
    const r = pl ? pl.ball.loose(q, { by: p, vel, why: 'deflect' }) : ctx.engine.knockLoose(q, p, vel);
    if (!r?.ok) { ctx.emit('ghost:dead', { stage: 'refused', at: at(p), c: D.c, victim: q, reason: r?.reason ?? null }); return { ok: false, reason: r?.reason || 'refused' }; }
    ctx.emit('ghost:dead', { stage: 'grab', at: at(p), c: D.c, victim: q, to: at(q), dir: u });
    return { ok: true, result: { victim: q.name, d: +d.toFixed(2) } };
  },
});

// ================================================================ V: OUT OF BODY
function oobReturn(ctx, why) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.back) return true;
  // a body in the air or a ball on its way out of the hands waits (the run's 'return' phase holds up to OOB.ret)
  if (why !== 'force' && (!p.grounded || (p.z || 0) > 0.05 || (p.move && (p.move.shot || p.move.dunk)) || (pl && (pl.actions.is(p, ACT.DUNK) || pl.actions.is(p, ACT.LAYUP) || pl.actions.is(p, ACT.SHOOT))))) return false;
  D.back = true;
  const from = at(p), face = D.face;
  if (pl?.move?.blink) pl.move.blink(p, { x: D.anchor.x, y: D.anchor.y, face, stop: true, anywhere: true });
  else ctx.engine.blink(p, D.anchor.x, D.anchor.y, { stop: true, face, anywhere: true });
  D.body?.end?.('return');
  L.visibility?.clear?.(p, IDS.outOfBody);
  pl?.mods?.clearBy?.({ by: p, source: IDS.outOfBody });
  ctx.emit('ghost:body', { stage: 'return', at: at(p), from, why: D.scored ? 'score' : why });
  return true;
}
registerAbility({
  id: IDS.outOfBody, name: 'OUT OF BODY', kind: 'base', cooldown: OOB.cooldown, icon: ICONS.outOfBody,
  ai: { cat: 'move', risk: 0.2 },
  desc: 'Your spirit leaves your body where it stands: move, dribble and score as the spirit (it can be stolen from). When the time runs out - or the moment you score - you are back in your body.',
  requires: { ball: 'any', airborne: false },
  target: { kind: 'none' },
  phases: [['leave', OOB.leave], ['roam', OOB.dur], ['return', OOB.ret]],
  commitAt: 'leave', resolveAt: { phase: 'roam', at: 0 },
  cancelOn: ['dead'],
  overlap: true, interruptible: false,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: an actor, a see-through body and a return blink', followups: 'none' },
  check(ctx) { if (busyMove(ctx.p)) return 'busy'; return null; },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.anchor = at(p); D.face = p.bodyFacing ?? p.facing ?? 0; D.back = false; D.scored = false;
    const life = OOB.leave + OOB.dur + OOB.ret + 0.2;
    // the body: his own snapshot, standing where he left it (a sim record every replica sees; no collider)
    D.body = pl?.actors?.spawn?.({ owner: p, kind: 'cine', source: IDS.outOfBody, by: p, at: D.anchor, follow: 'none', facing: D.face, dur: life,
      look: { alpha: OOB.bodyAlpha, tint: PALETTE.forest, tintA: 0.25, pose: 'snapshot', layer: 'ground' } }) || null;
    L.visibility?.set?.(p, VIS.TRANSLUCENT, { observers: 'all', alpha: OOB.alpha, dur: life, revealOn: [], source: IDS.outOfBody });
    pl?.mods?.apply?.(p, { family: STATUS.oobRun, by: p, source: IDS.outOfBody, caps: { 'move.run': { mul: OOB.run }, 'move.ballRun': { mul: OOB.run } }, dur: life, name: null, show: false });
    // "the moment u score u return to ur body"
    const scored = (e) => { if ((e.who || e.rec?.by) === p && !D.back) D.scored = true; };
    const offs = [ctx.bus.on(SHOOT_EV.SCORED, scored), ctx.bus.on(EV.BALL_SCORE, scored)];
    ctx.onEnd(() => { for (const o of offs) o(); oobReturn(ctx, 'force'); D.body?.end?.('ability end'); L.visibility?.clear?.(p, IDS.outOfBody); pl?.mods?.clearBy?.({ by: p, source: IDS.outOfBody }); });
    ctx.emit('ghost:body', { stage: 'leave', at: D.anchor, face: D.face, dur: OOB.dur });
  },
  resolve(ctx) { return { ok: true, result: { anchor: ctx.data.anchor } }; },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'roam' && D.scored) { ctx.next(); return; }
    if (ctx.phase === 'return' && oobReturn(ctx, D.scored ? 'score' : 'time')) ctx.next();
  },
  enter: { return(ctx) { if (oobReturn(ctx, ctx.data.scored ? 'score' : 'time')) ctx.next(); } },
});

// ================================================================ C (awakened): PHANTOM TWIN
// the twin's spot: beside Ghost, square to his line to the rim (the side the stick leans to, else his strong hand)
function twinSpot(ctx) {
  const p = ctx.p, E = ctx.engine, c = rimOf(E.attackHoop(p)), F = unit(c.x - p.pos.x, c.y - p.pos.y), R = { x: -F.y, y: F.x };
  const s0 = stickOf(ctx.layer, p) || ctx.intent?.dir;
  let s = (p.d?.hand ?? 1) >= 0 ? 1 : -1;
  if (s0 && (s0.x || s0.y)) { const k = s0.x * R.x + s0.y * R.y; if (Math.abs(k) > 0.3) s = Math.sign(k); }
  const pt = E.clampToBounds(p.pos.x + R.x * s * TWIN.side, p.pos.y + R.y * s * TWIN.side, 1.2);
  return { dx: pt.x - p.pos.x, dy: pt.y - p.pos.y, face: Math.atan2(F.y, F.x), side: s };
}
function twinLaunch(ctx) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine, h = E.attackHoop(p), c = rimOf(h), D = ctx.data;
  const R = { x: p.pos.x + D.off.dx, y: p.pos.y + D.off.dy, z: (p.z || 0) + TWIN.relZ };
  const T = { x: c.x, y: c.y, z: c.z };
  const Dh = Math.hypot(T.x - R.x, T.y - R.y);
  const tau = Math.max(TWIN.flightMin, Math.sqrt((2 * Math.max(0.5, TWIN.entrySlope * Dh + (T.z - R.z))) / G));
  const v = solveFlight(R, T, tau, h);
  const u = unit(c.x - R.x, c.y - R.y);
  const rec = {
    hoop: h, dir: { x: u.x || 1, y: u.y }, from: { x: R.x, y: R.y }, D: +Dh.toFixed(1), pts: 2, cat: IDS.phantomTwin, tech: 'anime ghost.phantomTwin', anime: IDS.phantomTwin, t: p.time,
    play: { kind: IDS.phantomTwin, tau, flightT: v.t, solveErr: v.err, ability: IDS.phantomTwin, intended: true, why: 'phantom twin', odds: 1 },
  };
  // the points by where the twin stands (the match stamps 2 or 3 at the spot)
  try { pl.match?.noteRelease?.(p, { rec, x: R.x, y: R.y, hoop: h }); } catch (e) { pl.report?.(e, 'phantom twin noteRelease'); }
  if (rec.matchPts != null) rec.pts = rec.matchPts;
  rec.three = rec.pts === 3;
  const L = { x: R.x, y: R.y, z: R.z, vx: v.vx, vy: v.vy, vz: v.vz, w: { x: 0, y: 0, z: 0 }, rec };
  const protect = TWIN.unblockable === 'all' ? [PROT.BLOCK, PROT.BLOCK_ABILITY] : [PROT.BLOCK];
  const r = pl.ball.release(p, 'shot', { launch: L, hoop: h, scoreRef: rec.pts, protect });
  if (r?.ok) { pl.shoot?.track?.(rec); D.ball = r.ball || null; D.rec = rec; }
  return { ...r, rec };
}
registerAbility({
  id: IDS.phantomTwin, name: 'PHANTOM TWIN', kind: 'awakened', cooldown: 0, uses: TWIN.uses, icon: ICONS.phantomTwin,
  ai: { cat: 'shot', risk: 0.05 },
  desc: 'Awakened, once, on your side of the court: your phantom twin steps out beside you and takes the shot with the real ball. It drops, and nobody can block it.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['split', TWIN.split], ['rise', TWIN.rise], ['release', TWIN.release], ['flight', TWIN.flightMax], ['fade', TWIN.fade]],
  commitAt: 'split', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  whiff: 'full',
  copy: { ok: false, why: "a once-per-Awakening shot tied to Ghost's Awakening" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return 'play layer only';
    if (busyMove(p)) return 'busy';
    if (!E.attackHoop(p) || E.half(p) !== 'attack') return TOAST.ownSide;
    return slotBusy(ctx);
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    const s = twinSpot(ctx);
    D.off = { dx: s.dx, dy: s.dy }; D.side = s.side; D.face = s.face;
    p.vel.x = 0; p.vel.y = 0; faceBody(p, s.face);
    occupy(ctx, [['split', TWIN.split], ['rise', TWIN.rise], ['release', TWIN.release]], {
      protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'split'], [PROT.STEAL, PROT_KIND.IFRAME, 'rise'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'rise'], [PROT.BLOCK, PROT_KIND.IFRAME, 'rise'], [PROT.BLOCK_ABILITY, PROT_KIND.IFRAME, 'rise']],
      move: 'locked',
    });
    D.twin = pl.actors.spawn({ owner: p, kind: 'cine', source: IDS.phantomTwin, by: p, offset: { dx: D.off.dx, dy: D.off.dy }, follow: 'owner', facing: s.face,
      dur: TWIN.split + TWIN.rise + TWIN.release + 1.2, look: { alpha: 0.7, tint: PALETTE.green, tintA: 0.55, pose: 'live', add: true, layer: 'air' } });
    D.offS = ctx.bus.on(EV.BALL_SCORE, (e) => { if (D.rec && e.rec === D.rec) { D.scored = e.pts ?? D.rec.pts; ctx.emit('ghost:twin', { stage: 'score', at: e.ball ? { x: e.ball.x, y: e.ball.y } : rimOf(ctx.engine.attackHoop(p)), pts: D.scored }); } });
    ctx.onEnd(() => { D.offS?.(); D.offS = null; });
    ctx.emit('ghost:twin', { stage: 'split', at: at(p), twin: { x: p.pos.x + D.off.dx, y: p.pos.y + D.off.dy }, face: s.face, side: s.side });
  },
  enter: {
    rise(ctx) {
      const p = ctx.p;
      airborne(p, TWIN.hop);
      ctx.emit('ghost:twin', { stage: 'rise', at: at(p), twin: { x: p.pos.x + ctx.data.off.dx, y: p.pos.y + ctx.data.off.dy } });
    },
    fade(ctx) { ctx.data.twin?.end?.('fade'); ctx.emit('ghost:twin', { stage: 'fade', at: at(ctx.p) }); },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const r = twinLaunch(ctx);
    release(ctx, 'release');
    if (!r?.ok) return { ok: false, reason: r?.reason || 'no release' };
    ctx.emit('ghost:twin', { stage: 'release', at: at(p), from: r.rec.from, ball: D.ball, pts: r.rec.pts, D: r.rec.D });
    return { ok: true, result: { pts: r.rec.pts, D: r.rec.D } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'flight' && D.ball && (D.scored != null || D.ball.shot?.judged || !ctx.engine.gameBalls().includes(D.ball) || D.ball.heldBy)) ctx.next();
  },
  end(ctx) { ctx.data.twin?.end?.('ability end'); },
});

// ================================================================ B (awakened): INCOMING CALL
const CALL_T = CALL.answer + CALL.appear + CALL.take;
function callSpot(L, p, q) {
  const f = q.bodyFacing ?? q.facing ?? 0, R = { x: -Math.sin(f), y: Math.cos(f) };
  const s = (p.pos.x - q.pos.x) * R.x + (p.pos.y - q.pos.y) * R.y >= 0 ? 1 : -1;
  return L.engine.clampToBounds(q.pos.x + R.x * s * CALL.side, q.pos.y + R.y * s * CALL.side, 1.5);
}
function callPlan(L, p) {
  if (p.ball) return { toast: TOAST.callBall };
  const q = enemyHolder(L, p, CALL.range);
  if (!q || q.move?.shot) return { toast: TOAST.callNoBall };
  return { q };
}
registerAbility({
  id: IDS.incomingCall, name: 'INCOMING CALL', kind: 'ultimate', cooldown: 0, uses: CALL.uses, icon: ICONS.incomingCall,
  ai: { cat: 'finish', risk: 0.05 },
  desc: "Awakened, once, without the ball, from anywhere: the enemy ball holder's phone rings. If he still has the ball when he answers, you are beside him and it is yours.",
  copy: { ok: false, why: "a once-per-Awakening cutscene steal tied to Ghost's Awakening" },
  requires: { ball: 'any', awakened: true },
  target: { kind: 'none' },
  phases: [['ring', CALL.ring], ['answer', CALL.answer], ['appear', CALL.appear], ['take', CALL.take], ['hang', CALL.hang]],
  commitAt: 'ring', resolveAt: { phase: 'take', at: 0 },
  interruptible: false, cancelOn: ['dead'],
  whiff: 'refund',
  check(ctx) { const r = callPlan(ctx.layer, ctx.p); return r.toast || slotBusy(ctx); },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data;
    D.q = callPlan(L, p).q || null; D.tick = tick(L);
    D.id = `${ID}.call:${p.anime?.key ?? p.name}:${ctx.run?.id ?? 0}`;
    occupy(ctx, [['ring', CALL.ring], ['answer', CALL.answer], ['appear', CALL.appear], ['take', CALL.take]], { move: 'locked' });
    ctx.emit('ghost:call', { stage: 'ring', id: D.id, tick: D.tick, victim: D.q, at: at(p), to: D.q ? at(D.q) : null });
  },
  enter: {
    // answered: only if he still has the ball (a pass or a shot in the ring drops the call: the counterplay)
    answer(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
      if (!validOpp(L, p, q) || !q.ball || q.move?.shot) { D.fail = 'dropped'; ctx.emit('ghost:call', { stage: 'dropped', id: D.id, victim: q, at: at(p) }); return; }
      if (guardOf(L, p, q) === 'iframe') { D.fail = 'protected'; ctx.emit('ghost:call', { stage: 'refused', id: D.id, victim: q, at: at(p) }); return; }
      if (pl) {
        const r = pl.reserve.take({ by: p, who: [q], ball: true, kind: IDS.incomingCall, prio: 3, allow: [], allowAbilities: [IDS.incomingCall], cancelOn: ['leave', 'dead', 'score'], stunOk: [q], dur: CALL_T + 0.3 });
        if (r.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('done'); }); } else D.fail = r.reason || 'reserved';
      }
      if (!D.fail) ctx.emit('ghost:call', { stage: 'answer', id: D.id, victim: q, at: at(p), to: at(q) });
    },
    appear(ctx) {
      const L = ctx.layer, p = ctx.p, D = ctx.data, q = D.q, pl = playOf(L);
      if (D.fail || !validOpp(L, p, q)) return;
      const s = callSpot(L, p, q), face = Math.atan2(q.pos.y - s.y, q.pos.x - s.x);
      const from = at(p);
      if (pl?.move?.blink) pl.move.blink(p, { x: s.x, y: s.y, face, stop: true });
      else ctx.engine.blink(p, s.x, s.y, { stop: true, face });
      ctx.emit('ghost:call', { stage: 'appear', id: D.id, victim: q, from, at: at(p), to: at(q) });
    },
    hang(ctx) { release(ctx, 'hang'); ctx.emit('ghost:call', { stage: 'hang', id: ctx.data.id, at: at(ctx.p), ok: !!ctx.run.result?.ok }); },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, q = D.q, pl = playOf(L);
    const fail = (reason) => { ctx.emit('ghost:call', { stage: 'cancel', id: D.id, reason }); return { ok: false, reason }; };
    if (D.fail) return fail(D.fail);
    if (!validOpp(L, p, q) || !q.ball) return fail('ball gone');
    if (p.ball) return fail('have ball');
    let r;
    if (pl) r = D.R?.state === 'live' ? D.R.transfer(q, p, 'steal', { force: true }) : pl.ball.transfer(q, p, 'steal', { force: true });
    else r = E.steal(q, p, { how: 'steal' });
    if (!r?.ok) return fail(r?.reason || 'refused');
    if (D.R?.state === 'live') D.R.end('taken');
    const s = E.stun(q, CALL.victimStun, { by: p, source: ctx.ab.id, id: STATUS.callStun, name: 'ON THE PHONE' });
    ctx.emit('ghost:call', { stage: 'take', id: D.id, victim: q, at: at(p), to: at(q), stunned: !!s });
    return { ok: true, result: { victim: q.name } };
  },
  cancel(ctx, why) { ctx.emit('ghost:call', { stage: 'cancel', id: ctx.data.id, reason: why }); },
});

// ================================================================ T: Zone SPOOKY
registerZone({
  id: IDS.spooky, name: 'SPOOKY', style: ID, dur: SPOOKY.dur,
  blurb: 'Your dunks are unblockable (ordinary blocks), you cannot be ankle broken, and your passes fly faster.',
  components: [
    { id: 'dunk', kind: 'general', tag: 'dunk', text: 'Your dunks are unblockable by ordinary blocks (ability blocks still count)' },
    { id: 'ankle', kind: 'general', tag: 'defense', text: 'You cannot be ankle broken' },
    { id: 'pass', kind: 'general', tag: 'pass', text: 'Faster passes' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, pl = playOf(L), D = ctx.data;
    if (SPOOKY.ankleImmune) ctx.apply(p, { id: STATUS.spookyImmune, name: 'SPOOKY', cat: 'buff', family: STATUS.spookyImmune, dur: ctx.left, show: false, immune: { abilityAnkle: true, failedStealAnkle: true }, source: IDS.spooky });
    if (pl) {
      pl.mods.apply(p, { family: SPOOKY.family, by: p, source: IDS.spooky, caps: { 'pass.speed': { mul: SPOOKY.passMul } }, dur: ctx.left, name: null, show: false });
      D.off = L.bus.on(EV.ACT_START, (e) => {
        if (e.who !== p || e.act !== ACT.DUNK) return;
        pl.block.unblockable(p, { by: 'ordinary', dur: SPOOKY.dunkGuard, source: IDS.spooky, untilAct: ACT.DUNK });   // (q14-protect3: the dunk's own run)
        L.bus.emit('ghost:spooky', { who: p, stage: 'dunk', at: at(p) });
      });
    }
    L.bus.emit('ghost:spooky', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.data.off?.();
    pl?.mods?.clearBy?.({ by: p, source: IDS.spooky });
    ctx.status.remove(p, STATUS.spookyImmune, 'zone end');
    ctx.layer.bus.emit('ghost:spooky', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'GHOST', title: 'The Phantom Caller', rarity: 'limited', limited: true,
  desc: 'A Halloween stalker (Basketball: Zero Ghost, the Oct 31 2026 rework). Dashes as a ghost, calls the dead up under the ball, leaves its body behind.',
  blurb: 'Dash through the floor as a ghost, knock the ball loose with the dead, play as your spirit and snap back to your body.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.ghostDash, offBall: IDS.fromTheDead }, a2: IDS.outOfBody },
  moves: [['C', 'GHOST DASH (with the ball)'], ['C', 'FROM THE DEAD (off the ball)'], ['V', 'OUT OF BODY'], ['G', AWAKEN.name], ['C', 'PHANTOM TWIN'], ['B', 'INCOMING CALL'], ['T', 'SPOOKY']],
  zoneInfo: [{ id: IDS.spooky, name: 'SPOOKY', blurb: 'Unblockable dunks, no ankle breaks, faster passes.' }],
  zones: [IDS.spooky],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: IDS.phantomTwin, a3: IDS.incomingCall }, cine: IDS.cine,
    start(ctx) { ctx.emit('ghost:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('ghost:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): From the Dead's range and the dash's length
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.04) dot(p.pos.x + Math.cos(a) * DEAD.range, p.pos.y + Math.sin(a) * DEAD.range, PALETTE.deep);
      const d = aimOf(layer, p, {});
      for (let r = 0; r <= DASH.dist; r += 1) dot(p.pos.x + d.x * r, p.pos.y + d.y * r, PALETTE.green);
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
