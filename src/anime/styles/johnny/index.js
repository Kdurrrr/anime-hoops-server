// JOHNNY (request 12 §19; docs/anime/johnny.md). Gameplay only: registers the Style, its abilities and its Zone on
// import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js, cine.js); the live
// cinematic (live.js) is registered here at load.
//
//   C (on ball)   johnny.wormholeDribble   WORMHOLE DRIBBLE (70 s): a low stance, then three short spatial transitions
//                                          forward with the ball; defenders on the path are knocked down; unlocks
//   C follow-up   johnny.wormholePass      WORMHOLE PASS: the ONE real ball goes into an opening and out of another at
//                                          the teammate he looks at - no flight, so nothing can block or intercept it
//   C (off ball)  johnny.undergroundWormhole UNDERGROUND WORMHOLE (70 s): down through an opening; a few seconds of
//                                          faster movement unseen by opponents (still there: hidden is not intangible)
//   C follow-up   johnny.emerge            EMERGE: rise beside a holder close by and try the steal (a protected dribble
//                                          refuses it and breaks HIS ankles: the shared ability-steal rule)
//   V (on ball)   johnny.wormholeShot      WORMHOLE SHOT (60 s): near the three-point line, a quick spiralling shot
//                                          (the universal shot with a faster prep / release: blockable, own odds)
//   V (off ball)  johnny.horseLaunch       HORSE LAUNCH (60 s): flung far forward (the horse is abstracted: golden
//                                          horseshoe arcs and dust, never a drawn creature)
//   G             THE GOLDEN RATIO         the Awakening (WITH the ball); 2.9 s live cinematic
//   C (awakened)  johnny.tuskDribble       TUSK DRIBBLE (once, with the ball): nearly half the court in one dribble
//                 johnny.chimimin          CHIMIMIN! (once, off the ball, near an opponent): a dimensional presence round
//                                          him for a few seconds deflects opposing shots and passes in its reach
//   B (awakened)  johnny.goldenRotation    GOLDEN ROTATION (once, near the three-point line): he rides the arc on the
//                                          abstracted mount and shoots - it goes in (protected, unblockable)
//   T             johnny.goldenSpin        GOLDENSPIN (the Zone): each shot or pass he releases makes the next faster by
//                                          x1.618 (pass speed up, shot prep / release down), capped at 2 stacks (ours:
//                                          no source gives a cap); an extra dribble; faster off-ball running
// No per-athlete record beyond a run's own state (the underground run is found by its Emerge through UNDERS).
// Every outcome emits 'johnny:*' bus events with exact positions; fx / sfx / cine draw from them and decide nothing.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { rimOf, faceBody } from '../../play/shoot.js';
import { P } from '../../parity/index.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, IDS, PALETTE, TOAST, WORM, WPASS, UNDER, SHOT, HORSE, AWAKEN, TUSK, CHIM, GOLD, ZONE, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, aimOf, moveDir, angleBetween } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

registerLiveScript(LIVE, [IDS.cine]);

const SUB = 1 / 120;                     // the sim substep: the swept test of a pass through Chimimin's reach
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

// a cine / ankle window that refuses an ability's knockdown on q: i-frames of a cinematic, the ball or an ability steal
function refusedBy(pl, q) {
  if (!pl) return false;
  const w = pl.protect.has(q, PROT.CINE) || pl.protect.has(q, PROT.BALL) || pl.protect.has(q, PROT.STEAL_ABILITY);
  return !!w && w.kind === PROT_KIND.IFRAME;
}
// a scripted burst (the play layer's dash, else the engine's drive)
function dashLeg(ctx, key, who, { dir, dist, dur, ball = 'carry', face = null }) {
  const pl = playOf(ctx.layer), D = ctx.data;
  stopDash(D, key, 'next');
  let r;
  if (pl) r = pl.move.dash(who, { dir, dist, dur, speed: dist / Math.max(0.05, dur), ball, act: who === ctx.p ? slotId(ctx.ab.id) : undefined, face: face ?? undefined });
  else r = ctx.engine.drive(who, { dir, dist, speed: dist / Math.max(0.05, dur), dur, ball });
  D[key] = r?.ok ? r.handle : null;
  return r;
}
function knock(ctx, q, dir, tier, dur, name) {
  const pl = playOf(ctx.layer);
  if (pl?.ragdoll?.hit) return !!pl.ragdoll.hit(q, { by: ctx.p, tier, dir, dur, seed: tick(ctx.layer) })?.ok;
  return !!ctx.engine.knockdown(q, dur, dir, { by: ctx.p, source: ctx.ab?.id || IDS.zone, name, ankle: false });
}

// ---------------------------------------------------------------- lookups (ai.js reads them too)
// the teammate a Wormhole Pass goes to: the one he looks at (his stick / aim inside the cone), else the nearest
export function wormMate(L, p, intent = {}) {
  const E = L.engine;
  const list = E.teammatesOf(p).filter((q) => q !== p && !q.down && !q.ball && E.inPlay(q)).map((q) => ({ q, d: D2(p.pos, q.pos), v: { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y } }))
    .filter((x) => x.d >= WPASS.minD && x.d <= WPASS.maxD);
  if (!list.length) return null;
  const dir = aimOf(L, p, intent);
  const cone = list.map((x) => ({ ...x, off: angleBetween(dir, x.v) })).filter((x) => x.off < WPASS.cone).sort((a, b) => a.off + a.d * 0.004 - (b.off + b.d * 0.004));
  if (cone.length) return cone[0].q;
  return list.sort((a, b) => a.d - b.d)[0].q;
}
// the enemy holder an Emerge reaches -> { q, d } | null
export function emergeTarget(L, p) {
  const E = L.engine;
  let best = null;
  for (const q of E.opponentsOf(p)) {
    if (!q.ball || !E.inPlay(q) || q.down) continue;
    const d = D2(p.pos, q.pos);
    if (d <= UNDER.emergeR && (!best || d < best.d)) best = { q, d };
  }
  return best;
}
// near the three-point line with the ball? null = yes, else the toast. band = [in, out] ft from the arc
export function lineWhy(E, p, band) {
  if (!p.ball) return TOAST.noBall;
  const d = hoopD(E, p), three = P('shoot.range.three');
  return d - three < band[0] || d - three > band[1] ? TOAST.line : null;
}
export function nearOpp(L, p, r = CHIM.near) {
  const E = L.engine;
  return E.opponentsOf(p).some((q) => E.inPlay(q) && !q.down && D2(p.pos, q.pos) <= r);
}
// the underground runs, per athlete (Emerge ends its own run's 'under' phase)
const UNDERS = new Map();
export const underground = (p) => { const U = UNDERS.get(p); return !!U && U.ctx.phase === 'under' && !U.emerged; };

// ================================================================ C (on ball): WORMHOLE DRIBBLE
const HOP_PH = Array.from({ length: WORM.hops }, (_, i) => `h${i + 1}`);
function hop(ctx, i) {
  const p = ctx.p, D = ctx.data;
  if (!p.ball) return;
  const from = at(p);
  dashLeg(ctx, 'dash', p, { dir: D.F, dist: WORM.hop, dur: WORM.hopT, face: Math.atan2(D.F.y, D.F.x) });
  ctx.emit('johnny:worm', { stage: 'hop', at: from, n: i + 1, dir: D.F, to: { x: from.x + D.F.x * WORM.hop, y: from.y + D.F.y * WORM.hop } });
}
registerAbility({
  id: IDS.wormholeDribble, name: 'WORMHOLE DRIBBLE', kind: 'base', cooldown: WORM.cooldown, icon: ICONS.wormholeDribble,
  ai: { cat: 'move', risk: 0.2, dist: WORM.hop * WORM.hops },
  desc: 'With the ball: a long forward dribble through short wormholes. Defenders on the way go down. Then: Wormhole Pass.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['stance', WORM.stance], ...HOP_PH.map((h) => [h, WORM.hopT]), ['recover', 0.12]],
  commitAt: 'stance', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  followups: { ok: IDS.wormholePass }, followupWindow: WORM.window,
  copy: { ok: true, why: 'works alone: dribble legs through the shared movement and light knockdowns (Wormhole Pass comes with it)', followups: 'own' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.F = moveDir(ctx.layer, p, ctx.intent); D.hit = new Set(); D.from = at(p);
    occupy(ctx, [['stance', WORM.stance], ...HOP_PH.map((h) => [h, WORM.hopT])], { protect: DRIBBLE(HOP_PH), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    p.vel.x = 0; p.vel.y = 0;
    ctx.emit('johnny:worm', { stage: 'stance', at: at(p), dir: D.F });
  },
  enter: {
    ...Object.fromEntries(HOP_PH.map((h, i) => [h, (ctx) => hop(ctx, i)])),
    recover(ctx) { stopDash(ctx.data, 'dash', 'done'); release(ctx, 'recover'); },
  },
  step(ctx) {
    if (ctx.phase === 'stance' || ctx.phase === 'recover') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(L);
    for (const q of E.opponentsOf(p)) {
      if (D.hit.has(q) || !validOpp(L, p, q) || q.down || D2(q.pos, p.pos) > WORM.hitR) continue;
      D.hit.add(q);
      if (refusedBy(pl, q)) { ctx.emit('johnny:worm', { stage: 'refused', at: at(p), victim: q, to: at(q) }); continue; }
      const ok = knock(ctx, q, unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), 'light', WORM.down, 'WORMHOLE DRIBBLE');
      ctx.emit('johnny:worm', { stage: 'hit', at: at(p), victim: q, to: at(q), ok });
    }
  },
  resolve(ctx) {
    const p = ctx.p, mate = p.ball ? wormMate(ctx.layer, p, ctx.intent) : null;
    ctx.emit('johnny:worm', { stage: 'end', at: at(p), from: ctx.data.from, hit: ctx.data.hit.size, pass: !!mate });
    return { ok: !!p.ball, result: { hit: ctx.data.hit.size }, followup: p.ball && mate ? IDS.wormholePass : false, followupWindow: WORM.window };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C follow-up: WORMHOLE PASS
// one authoritative ball: it stays in his protected hands through the enter, then changes hands at the emerge in one
// transfer (play.ball) - no flight exists, so no block or interception can ever meet it
registerAbility({
  id: IDS.wormholePass, name: 'WORMHOLE PASS', kind: 'followup', cooldown: WPASS.cooldown, icon: ICONS.wormholePass,
  ai: { cat: 'pass', risk: 0.05, callForPass: false },
  desc: 'After a Wormhole Dribble: the ball goes into a wormhole and comes out at the teammate you look at. It cannot be blocked or intercepted.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['enter', WPASS.enter], ['emerge', WPASS.emerge]],
  commitAt: 'enter', resolveAt: { phase: 'emerge', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  copy: { ok: true, why: 'works alone: a protected hold and one shared ball transfer', followups: 'none' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    return wormMate(ctx.layer, ctx.p, ctx.intent) ? slotBusy(ctx) : TOAST.noMate;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.to = wormMate(ctx.layer, p, ctx.intent);
    if (D.to) faceBody(p, Math.atan2(D.to.pos.y - p.pos.y, D.to.pos.x - p.pos.x));
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['enter', WPASS.enter], ['emerge', WPASS.emerge]], { protect: IFRAMES(['enter', 'emerge']), move: 'locked' });
    ctx.emit('johnny:pass', { stage: 'enter', at: at(p), to: D.to ? at(D.to) : null, mate: D.to || null });
  },
  enter: { emerge(ctx) { const q = ctx.data.to; if (q) ctx.emit('johnny:pass', { stage: 'open', at: at(ctx.p), to: at(q), mate: q }); } },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.to;
    if (!q || !E.inPlay(q) || !E.sameTeam(q, p) || q.down || q.ball) { ctx.emit('johnny:pass', { stage: 'miss', at: at(p), why: 'no teammate' }); return { ok: false, reason: 'no teammate' }; }
    const r = pl.ball.transfer(p, q, 'catch', { teammate: true });
    if (!r?.ok) { ctx.emit('johnny:pass', { stage: 'miss', at: at(p), why: r?.reason || 'refused' }); return { ok: false, reason: r?.reason || 'refused' }; }
    ctx.emit('johnny:pass', { stage: 'through', at: at(p), to: at(q), mate: q });
    return { ok: true, result: { to: q.name } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (off ball): UNDERGROUND WORMHOLE
registerAbility({
  id: IDS.undergroundWormhole, name: 'UNDERGROUND WORMHOLE', kind: 'base', cooldown: UNDER.cooldown, icon: ICONS.undergroundWormhole,
  ai: { cat: 'steal', risk: 0.25, dist: UNDER.emergeR },
  desc: 'Without the ball: down through a wormhole - a few seconds of faster movement opponents cannot see. Then: Emerge beside a ball holder to steal. A protected dribble breaks your ankles.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['sink', UNDER.sink], ['under', UNDER.dur], ['surface', UNDER.surface]],
  commitAt: 'sink', resolveAt: { phase: 'under', at: 0 },
  cancelOn: ['dead'],
  overlap: true,                         // Emerge (his follow-up) runs while this run is still underground
  whiff: 'full',
  followups: { ok: IDS.emerge }, followupWindow: UNDER.dur,
  copy: { ok: true, why: 'works alone: layer.visibility, a run-speed mod and the shared ability steal (Emerge comes with it)', followups: 'own' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (UNDERS.has(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.ctx = ctx; D.emerged = false;
    UNDERS.set(p, D);
    occupy(ctx, [['sink', UNDER.sink]], { protect: IFRAMES(['sink']), move: 'locked' });
    p.vel.x = 0; p.vel.y = 0;
    ctx.onEnd(() => surface(ctx, 'end'));
    ctx.emit('johnny:under', { stage: 'sink', at: at(p) });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    release(ctx, 'under');
    D.vis = L.visibility?.set?.(p, 'hidden', { observers: 'opponents', dur: UNDER.dur + 0.5, revealOn: ['ball', 'stun'], source: IDS.undergroundWormhole }) || null;
    pl.mods.apply(p, { family: STATUS.under, by: p, source: IDS.undergroundWormhole, caps: { 'move.run': { mul: UNDER.run } }, dur: UNDER.dur + 0.3, name: 'UNDERGROUND', show: false });
    // another of his moves (not Emerge) brings him up
    on(ctx, 'ability:start', (e) => { if (e.who === p && e.ab?.id !== IDS.emerge && e.ab?.id !== IDS.undergroundWormhole && ctx.phase === 'under') { D.why = 'ability'; ctx.next(); } });
    ctx.emit('johnny:under', { stage: 'under', at: at(p), dur: UNDER.dur });
    return { ok: true, followup: IDS.emerge, followupWindow: UNDER.dur };
  },
  step(ctx) {
    if (ctx.phase !== 'under') return;
    const p = ctx.p, D = ctx.data, V = ctx.layer.visibility;
    // the ball (a catch), a stun or the hide ending bring him up
    if (D.emerged || p.ball || p.down || (D.vis && V?.state && !V.state(p))) { D.why = D.why || (D.emerged ? 'emerge' : 'revealed'); ctx.next(); }
  },
  enter: { surface(ctx) { surface(ctx, ctx.data.why || 'time'); } },
  end(ctx) { release(ctx, 'end'); },
});
function surface(ctx, why) {
  const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
  if (D.up) return;
  D.up = true;
  if (UNDERS.get(p) === D) UNDERS.delete(p);
  L.visibility?.clear?.(p, IDS.undergroundWormhole);
  pl?.mods.remove(p, STATUS.under);
  if (!D.emerged) ctx.emit('johnny:under', { stage: 'surface', at: at(p), why });
}

// ================================================================ C follow-up: EMERGE
registerAbility({
  id: IDS.emerge, name: 'EMERGE', kind: 'followup', cooldown: 0, icon: ICONS.emerge,
  ai: { cat: 'steal', risk: 0.3, dist: UNDER.emergeR },
  desc: 'Underground: rise out of a wormhole beside a ball holder and steal. A protected dribble refuses it - and breaks your ankles.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['rise', UNDER.rise], ['strike', UNDER.strike], ['recover', 0.2]],
  commitAt: 'rise', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['dead'],
  copy: { ok: true, why: 'the shared ability steal (play.steal.resolveAbility)', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!underground(ctx.p)) return 'not underground';
    return emergeTarget(ctx.layer, ctx.p) ? slotBusy(ctx) : TOAST.noHolder;
  },
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(L);
    const U = UNDERS.get(p), T = emergeTarget(L, p);
    D.q = T?.q || null;
    if (U) { U.emerged = true; U.why = 'emerge'; U.ctx.next(); }
    L.visibility?.clear?.(p, IDS.undergroundWormhole);
    const from = at(p);
    if (D.q) {
      const u = unit(p.pos.x - D.q.pos.x, p.pos.y - D.q.pos.y), s = E.clampToBounds(D.q.pos.x + u.x * UNDER.out, D.q.pos.y + u.y * UNDER.out, 1);
      const face = Math.atan2(D.q.pos.y - s.y, D.q.pos.x - s.x);
      if (pl.move?.blink) pl.move.blink(p, { x: s.x, y: s.y, face, stop: true, margin: 0.5 }); else E.blink(p, s.x, s.y, { face, stop: true });
    }
    occupy(ctx, [['rise', UNDER.rise], ['strike', UNDER.strike]], { move: 'locked' });
    ctx.emit('johnny:emerge', { stage: 'rise', at: at(p), from, victim: D.q, to: D.q ? at(D.q) : null });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L), q = D.q;
    if (!q || !validOpp(L, p, q) || !q.ball) { ctx.emit('johnny:emerge', { stage: 'miss', at: at(p) }); return { ok: false, reason: 'gone' }; }
    const r = pl.steal.resolveAbility(p, q);
    ctx.emit('johnny:emerge', { stage: r.ok ? 'steal' : r.reason === 'ankle' ? 'ankle' : 'refused', at: at(p), victim: q, to: at(q) });
    return { ok: !!r.ok, reason: r.reason || null, result: { victim: q.name, out: r.out ?? null } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V (on ball): WORMHOLE SHOT
registerAbility({
  id: IDS.wormholeShot, name: 'WORMHOLE SHOT', kind: 'base', cooldown: SHOT.cooldown, icon: ICONS.wormholeShot,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'With the ball near the three-point line: a quick spiralling shot. It can still be blocked.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['gather', SHOT.gather], ['shoot', 0.05]],
  commitAt: 'gather', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'the universal shot with a short status of faster shot caps', followups: 'none' },
  check(ctx) {
    const w = lineWhy(ctx.engine, ctx.p, SHOT.band);
    if (w) return w;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, c = rimC(ctx.engine, p);
    p.vel.x = 0; p.vel.y = 0;
    if (c) faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    occupy(ctx, [['gather', SHOT.gather]], { move: 'locked' });
    ctx.emit('johnny:shot', { stage: 'gather', at: at(p) });
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, pl = playOf(L), h = E.attackHoop(p), c = h.rimCenter ? h.rimCenter() : h;
    release(ctx, 'shot');
    if (!pl) { const ok = !!E.shoot(p); ctx.emit('johnny:shot', { stage: 'release', at: at(p), ok }); return { ok, end: true }; }
    ctx.apply(p, { id: STATUS.shot, name: 'WORMHOLE SHOT', cat: 'buff', family: STATUS.shot, show: false, dur: SHOT.boost, caps: { 'pp.shoot.prep': { mul: SHOT.prep }, 'pp.shoot.release': { mul: SHOT.release } } });
    const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
    if (!r.ok && !r.buffered) { L.status.remove(p, STATUS.shot, 'refused'); ctx.emit('johnny:shot', { stage: 'miss', at: at(p), why: r.reason }); return { ok: false, reason: r.reason || 'busy' }; }
    // the quick caps are for this one shot: gone at its release
    const off = L.bus.on(EV.BALL_RELEASE, (e) => { if (e.who !== p) return; off(); L.status.remove(p, STATUS.shot, 'released'); });
    E.after?.(SHOT.boost + 0.5, off);
    ctx.emit('johnny:shot', { stage: 'release', at: at(p), ok: true });
    return { ok: true, end: true };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ V (off ball): HORSE LAUNCH
registerAbility({
  id: IDS.horseLaunch, name: 'HORSE LAUNCH', kind: 'base', cooldown: HORSE.cooldown, icon: ICONS.horseLaunch,
  ai: { cat: 'move', risk: 0.1, dist: HORSE.dist },
  desc: 'Without the ball: launched far forward in a burst of golden hoofbeats.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['call', HORSE.call], ['ride', HORSE.dur], ['land', HORSE.land]],
  commitAt: 'call', resolveAt: { phase: 'ride', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: one dash through the shared movement', followups: 'none' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.F = moveDir(ctx.layer, p, ctx.intent); D.from = at(p);
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['call', HORSE.call], ['ride', HORSE.dur], ['land', HORSE.land]], { move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('johnny:horse', { stage: 'call', at: at(p), dir: D.F });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    dashLeg(ctx, 'dash', p, { dir: D.F, dist: HORSE.dist, dur: HORSE.dur, ball: 'none', face: Math.atan2(D.F.y, D.F.x) });
    ctx.emit('johnny:horse', { stage: 'ride', at: at(p), dir: D.F, dist: HORSE.dist, dur: HORSE.dur });
    return { ok: true };
  },
  enter: { land(ctx) { stopDash(ctx.data, 'dash', 'land'); ctx.emit('johnny:horse', { stage: 'land', at: at(ctx.p), from: ctx.data.from, dir: ctx.data.F }); } },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened, on ball): TUSK DRIBBLE (once)
registerAbility({
  id: IDS.tuskDribble, name: 'TUSK DRIBBLE', kind: 'ultimate', cooldown: 0, uses: TUSK.uses, icon: ICONS.tuskDribble,
  ai: { cat: 'move', risk: 0.1, dist: TUSK.dist },
  desc: 'Awakened, once, with the ball: one long dribble - nearly half the court.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['wind', TUSK.wind], ['run', TUSK.dur], ['settle', TUSK.settle]],
  commitAt: 'wind', resolveAt: { phase: 'run', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only move (request 12 §27: not automatically copyable)' },
  check(ctx) {
    if (!ctx.p.ball) return TOAST.noBall;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.F = moveDir(ctx.layer, p, ctx.intent); D.from = at(p);
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['wind', TUSK.wind], ['run', TUSK.dur], ['settle', TUSK.settle]], { protect: IFRAMES(['wind', 'run']), move: 'locked' });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('johnny:tusk', { stage: 'wind', at: at(p), dir: D.F });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    dashLeg(ctx, 'dash', p, { dir: D.F, dist: TUSK.dist, dur: TUSK.dur, face: Math.atan2(D.F.y, D.F.x) });
    ctx.emit('johnny:tusk', { stage: 'run', at: at(p), dir: D.F, dist: TUSK.dist, dur: TUSK.dur });
    return { ok: true };
  },
  enter: { settle(ctx) { stopDash(ctx.data, 'dash', 'done'); ctx.emit('johnny:tusk', { stage: 'end', at: at(ctx.p), from: ctx.data.from, dir: ctx.data.F }); } },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ C (awakened, off ball): CHIMIMIN! (once)
// an abstract dimensional presence round him (rotating golden boundary geometry; never a drawn creature): an ability
// block stance that knocks opposing shots loose and an ability interception reach that deflects opposing passes -
// the shared protection rules apply (PROT.BLOCK_ABILITY / PROT.BALL / PROT.INTERCEPT_ABILITY refuse it)
registerAbility({
  id: IDS.chimimin, name: 'CHIMIMIN!', kind: 'ultimate', cooldown: 0, uses: CHIM.uses, icon: ICONS.chimimin,
  ai: { cat: 'block', risk: 0.1, dist: CHIM.near },
  desc: 'Awakened, once, off the ball near an opponent: a dimensional presence round you for a few seconds knocks away opposing shots and passes that come close.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['open', CHIM.open], ['guard', CHIM.dur]],
  commitAt: 'open', resolveAt: { phase: 'guard', at: 0 },
  cancelOn: ['dead'],
  overlap: true,                         // he keeps defending while it stands
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only move (request 12 §27: not automatically copyable)' },
  check(ctx) {
    if (ctx.p.ball) return TOAST.withBall;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (!nearOpp(ctx.layer, ctx.p)) return TOAST.noOpp;
    return slotBusy(ctx);
  },
  start(ctx) {
    occupy(ctx, [['open', CHIM.open]], { move: 'free' });
    ctx.data.n = 0;
    ctx.emit('johnny:chim', { stage: 'open', at: at(ctx.p), r: CHIM.r });
  },
  resolve(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    release(ctx, 'guard');
    const off = pl.block.addStance(p, { range: CHIM.r, kinds: ['shot', 'layup', 'dunk'], outcome: 'loose', until: pl.now() + CHIM.dur, source: IDS.chimimin, z1: CHIM.z1,
      filter: (c) => !!c.by && validOpp(L, p, c.by) });
    ctx.onEnd(off);
    on(ctx, EV.BLOCK, (e) => {
      if (e.who !== p || e.source !== IDS.chimimin) return;
      D.n++;
      ctx.emit('johnny:chim', { stage: 'block', at: e.at || at(p), victim: e.shooter || null, kind: 'shot' });
    });
    ctx.emit('johnny:chim', { stage: 'guard', at: at(p), r: CHIM.r, dur: CHIM.dur });
    return { ok: true };
  },
  step(ctx) {
    if (ctx.phase !== 'guard') return;
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    if (p.ball) return;
    const F = pl.ball.flight?.();
    if (!F || F.done || !F.by || !validOpp(L, p, F.by)) return;
    const claim = pl.pass.interceptRule(p, F, { ability: true, vol: { x: p.pos.x, y: p.pos.y, r: CHIM.passR, z0: -0.5, z1: CHIM.z1 }, h: SUB });
    if (!claim) return;
    // a deflection, not a catch (no automatic recovery): the pass goes loose off the presence
    const b = F.ball, u = unit(b.x - p.pos.x, b.y - p.pos.y);
    const r = pl.ball.loose(b, { by: p, vel: { vx: u.x * 9, vy: u.y * 9, vz: 4 }, why: 'deflect' });
    if (!r?.ok) return;
    D.n++;
    ctx.emit('johnny:chim', { stage: 'block', at: { x: b.x, y: b.y, z: b.z }, victim: F.by, kind: 'pass' });
  },
  end(ctx, why) { release(ctx, 'end'); ctx.emit('johnny:chim', { stage: 'close', at: at(ctx.p), n: ctx.data.n || 0, why }); },
});

// ================================================================ B (awakened): GOLDEN ROTATION (once)
registerAbility({
  id: IDS.goldenRotation, name: 'GOLDEN ROTATION', kind: 'ultimate', cooldown: 0, uses: GOLD.uses, icon: ICONS.goldenRotation,
  ai: { cat: 'shot', risk: 0.05 },
  desc: 'Awakened, once, with the ball near the three-point line: ride the arc in a golden spin and shoot - it goes in.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['call', GOLD.call], ['ride', GOLD.ride], ['gather', GOLD.gather], ['shoot', 0.05]],
  commitAt: 'call', resolveAt: { phase: 'shoot', at: 0 },
  cancelOn: ['dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened, once-only cinematic shot (request 12 §27)' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    const w = lineWhy(ctx.engine, ctx.p, GOLD.band);
    if (w) return w;
    if (busyMove(ctx.p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, r = rimC(E, p);
    const out = unit(p.pos.x - r.x, p.pos.y - r.y), tan = { x: -out.y, y: out.x };
    // along the arc toward the middle of the floor (away from the sideline)
    const sgn = (r.y - p.pos.y) * tan.y >= 0 ? 1 : -1;
    D.T = { x: tan.x * sgn, y: tan.y * sgn }; D.from = at(p); D.rim = { x: r.x, y: r.y, z: r.z };
    p.vel.x = 0; p.vel.y = 0;
    occupy(ctx, [['call', GOLD.call], ['ride', GOLD.ride], ['gather', GOLD.gather]], {
      protect: [...IFRAMES(['call', 'ride', 'gather']), ...['call', 'ride', 'gather'].map((ph) => [PROT.BALL, PROT_KIND.IFRAME, ph])], move: 'locked',
    });
    ctx.onEnd(() => stopDash(D, 'dash', 'end'));
    ctx.emit('johnny:gold', { stage: 'call', at: at(p), dir: D.T, rim: D.rim });
  },
  enter: {
    ride(ctx) {
      const p = ctx.p, D = ctx.data;
      dashLeg(ctx, 'dash', p, { dir: D.T, dist: GOLD.rideDist, dur: GOLD.ride, face: Math.atan2(D.rim.y - p.pos.y, D.rim.x - p.pos.x) });
      ctx.emit('johnny:gold', { stage: 'ride', at: at(p), dir: D.T, dist: GOLD.rideDist, dur: GOLD.ride });
    },
    gather(ctx) {
      const p = ctx.p, D = ctx.data;
      stopDash(D, 'dash', 'gather');
      p.vel.x = 0; p.vel.y = 0;
      faceBody(p, Math.atan2(D.rim.y - p.pos.y, D.rim.x - p.pos.x));
      ctx.emit('johnny:gold', { stage: 'gather', at: at(p), rim: D.rim });
    },
  },
  resolve(ctx) {
    const L = ctx.layer, E = ctx.engine, p = ctx.p, pl = playOf(L);
    if (!p.ball) { ctx.emit('johnny:gold', { stage: 'miss', at: at(p), why: 'ball lost' }); return { ok: false, reason: 'ball lost' }; }
    const h = E.attackHoop(p), c = h.rimCenter ? h.rimCenter() : h;
    release(ctx, 'shot');
    // made certain for this one shot (as Flash's SHOOT!): the range covers the distance, the aim error forgiven
    const Dd = Math.hypot(c.x - p.pos.x, c.y - p.pos.y), three = pl.P('shoot.range.three');
    const mul = Math.min(3, Math.max(1, (Dd + 1) / three));
    ctx.apply(p, { id: STATUS.sure, name: 'GOLDEN ROTATION', cat: 'buff', family: STATUS.sure, show: false, dur: GOLD.sureDur, caps: { 'pp.shoot.range.three': { mul }, 'pp.shoot.range.max': { mul }, 'pp.shoot.aimAssist': { add: GOLD.assist } } });
    pl.block.unblockable(p, { by: 'all', dur: GOLD.guard, source: IDS.goldenRotation });
    const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
    if (!r.ok && !r.buffered) { L.status.remove(p, STATUS.sure, 'refused'); ctx.emit('johnny:gold', { stage: 'miss', at: at(p), why: r.reason }); return { ok: false, reason: r.reason || 'busy' }; }
    // the scoring confirmation (presentation): his ball through the rim within the shot's time
    const off = L.bus.on(EV.BALL_SCORE, (e) => { if (e.who !== p && e.by !== p) return; off(); L.bus.emit('johnny:gold', { who: p, stage: 'score', at: at(p), rim: rimC(E, p) }); });
    E.after?.(GOLD.sureDur + 1.5, off);
    ctx.emit('johnny:gold', { stage: 'shot', at: at(p), rim: rimC(E, p), D: +Dd.toFixed(1) });
    return { ok: true, end: true, result: { D: +Dd.toFixed(1) } };
  },
  end(ctx) { release(ctx, 'end'); },
});

// ================================================================ T: Zone GOLDENSPIN
// one shared stack for shots and passes (unknown whether B:Z keeps two); 0 at the start, +1 per release he makes,
// capped at ZONE.maxStacks (a safe, configurable cap - not canonical); everything ends with the Zone
export function spinCaps(n) {
  const k = Math.pow(ZONE.phi, Math.max(0, Math.min(ZONE.maxStacks, n)));
  return { pass: Math.min(k, ZONE.passMax / P('pass.speed')), shot: Math.max(1 / k, ZONE.shotFloor) };
}
registerZone({
  id: IDS.zone, name: 'GOLDENSPIN', style: ID, dur: ZONE.dur,
  blurb: 'Every shot or pass you make speeds up the next one (x1.618, up to two stacks); an extra dribble; faster off the ball.',
  components: [
    { id: 'spin', kind: 'general', tag: 'shoot', text: 'Each shot or pass: the next is x1.618 faster (2 stacks at most)' },
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'An extra dribble' },
    { id: 'run', kind: 'general', tag: 'move', text: 'Faster off the ball' },
  ],
  start(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.n = 0; D.until = L.now() + ctx.left;
    if (pl) {
      pl.mods.apply(p, { family: STATUS.base, by: p, source: IDS.zone, caps: { 'dribble.charges': { add: ZONE.dribble }, 'move.run': { mul: ZONE.run } }, dur: ctx.left, name: 'GOLDENSPIN', show: false });
      D.off = L.bus.on(EV.BALL_RELEASE, (e) => {
        if (e.who !== p || (e.kind !== 'shot' && e.kind !== 'pass')) return;
        if (D.n >= ZONE.maxStacks) { L.bus.emit('johnny:spin', { who: p, stage: 'cap', at: at(p), n: D.n, kind: e.kind }); return; }
        D.n++;
        const c = spinCaps(D.n), left = Math.max(0.1, D.until - L.now());
        pl.mods.apply(p, { family: STATUS.spin, by: p, source: IDS.zone, caps: { 'pass.speed': { mul: c.pass }, 'shoot.prep': { mul: c.shot }, 'shoot.release': { mul: c.shot } }, dur: left, name: `GOLDENSPIN x${D.n}`, show: true });
        L.bus.emit('johnny:spin', { who: p, stage: 'stack', at: at(p), n: D.n, kind: e.kind, pass: c.pass, shot: c.shot });
      });
    }
    L.bus.emit('johnny:spin', { who: p, stage: 'on', at: at(p), dur: ctx.left });
  },
  end(ctx) {
    const L = ctx.layer, p = ctx.p, D = ctx.data, pl = playOf(L);
    D.off?.();
    pl?.mods.remove(p, STATUS.base); pl?.mods.remove(p, STATUS.spin);
    D.n = 0;
    L.bus.emit('johnny:spin', { who: p, stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'JOHNNY', title: 'The Golden Spin', rarity: 'limited', limited: true,
  desc: 'A wormhole playmaker (Basketball: Zero Johnny). Dribbles through short wormholes, sends the ball through one to a teammate, travels underground to steal, and shoots in a golden spin.',
  blurb: 'Dribble through wormholes, pass through one, steal from underground.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: IDS.wormholeDribble, offBall: IDS.undergroundWormhole }, a2: { onBall: IDS.wormholeShot, offBall: IDS.horseLaunch } },
  moves: [['C', 'WORMHOLE DRIBBLE -> WORMHOLE PASS (with the ball)'], ['C', 'UNDERGROUND WORMHOLE -> EMERGE (off the ball)'], ['V', 'WORMHOLE SHOT (with the ball)'], ['V', 'HORSE LAUNCH (off the ball)'], ['G', AWAKEN.name], ['C', 'TUSK DRIBBLE / CHIMIMIN! (awakened, once each)'], ['B', 'GOLDEN ROTATION (awakened, once)'], ['T', 'GOLDENSPIN']],
  zoneInfo: [{ id: IDS.zone, name: 'GOLDENSPIN', blurb: 'Each shot or pass speeds up the next (x1.618, 2 stacks); an extra dribble; faster off the ball.' }],
  zones: [IDS.zone],
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: false, hold: AWAKEN.hold,
    slots: { a1: { onBall: IDS.tuskDribble, offBall: IDS.chimimin }, a3: IDS.goldenRotation }, cine: IDS.cine,
    check(ctx) { return ctx.p.ball ? null : TOAST.awakenBall; },
    start(ctx) { ctx.emit('johnny:awaken', { stage: 'start', at: at(ctx.p), tick: tick(ctx.layer) }); },
    end(ctx, why) { ctx.emit('johnny:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    // targeting overlays (world pixels): Emerge's reach, CHIMIMIN!'s presence, the Wormhole Shot's three-point band
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      for (let a = 0; a < Math.PI * 2; a += 0.06) dot(p.pos.x + Math.cos(a) * UNDER.emergeR, p.pos.y + Math.sin(a) * UNDER.emergeR, PALETTE.pink);
      for (let a = 0; a < Math.PI * 2; a += 0.06) dot(p.pos.x + Math.cos(a) * CHIM.r, p.pos.y + Math.sin(a) * CHIM.r, PALETTE.gold);
      const r = rimC(layer.engine, p), three = P('shoot.range.three');
      if (r) for (const d of [three + SHOT.band[0], three + SHOT.band[1]]) for (let a = 0; a < Math.PI * 2; a += 0.02) dot(r.x + Math.cos(a) * d, r.y + Math.sin(a) * d, PALETTE.orange);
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
