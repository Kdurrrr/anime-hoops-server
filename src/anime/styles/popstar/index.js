// POPSTAR - the performance on the court (request 13 section 17; docs/anime/popstar.md; evidence
// docs/research/bbz-styles4-popstar.md). Gameplay only: registers the Style, its abilities, its Zone and its live
// Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx, cine). All
// music is original synthesis on one tempo (beat.js).
//
//   C  (on ball)  popstar.flipDunk      FLIP DUNK: from the arc - the bounding approach, the flipping dunk (blockable;
//                                       2); each made one: +3% dribbling speed, up to +15% (the match)
//   V  (on ball)  popstar.musicFling    MUSIC FLING: 3 s of protected auto-dribble - a steal at it breaks the stealer's
//                                       ankles, and the broken one is flung along the way Popstar faces
//   V  (off ball) popstar.soulStrings   SOUL STRINGS: the guitar - every opponent loses 10% Zone meter; those close
//                                       are slowed, the closer the more, for a few seconds
//   G             LONG-AWAITED PERFORMANCE   the Awakening (without the ball; live popstar.longAwaitedPerformance)
//   C  (awakened) popstar.guitarSlam    GUITAR SLAM (once): from his own half, with the ball (or right by it) - the
//                                       leap of light down the court and the dunk (2)
//   B  (awakened) popstar.beam          BEAM (once): every other player falls, ankles broken, for a few seconds; he
//                                       runs faster for 20 s
//   T             popstar.melodical     MELODICAL: his dunks cannot be blocked by ordinary jumps (a jumper at it is
//                                       knocked down); an ankle he breaks takes down ONE more nearby opponent (that
//                                       second break never chains on)
// Every outcome is decided here in sim code; every one emits 'popstar:*' bus events with exact positions; fx / sfx /
// cine / live only draw them. Determinism: no randomness in this kit; sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { faceBody } from '../../play/shoot.js';
import { FINISH_EV, ORDINARY_FINISH, protectFinish } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, FLIP, FLING, STRINGS, AWAKEN, SLAM, BEAM, MELO } from './config.js';
import { playOf, slotBusy, occupy, release, slotId } from './play.js';
import { unit, D2, rimOf } from './court.js';
import { flipSpot, stringsTargets, slamSpot, chainVictim } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `popstar.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }

registerAttack('popstar.beam', { family: 'control', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('popstar.melodical', { family: 'control', against: [GUARD_CATS.CONTROL, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
function leg(ctx, to, dur, face, { plant = true } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, 1), d = D2(c, p.pos);
  stopLeg(ctx, 'leg');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: d / Math.max(0.04, dur), ball: p.ball ? 'carry' : undefined, face, plant, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
const DRIB = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
function frame(p, E) {
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  const F = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
  return { F, R: { x: -F.y, y: F.x }, hoop: h, c };
}
function dunkDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (!pl || !D.started || D.over) return;
  if (now(ctx) - D.t1 > 0.05 && !pl.actions.is(ctx.p, ACT.DUNK)) { D.over = true; ctx.next(); }
}
// one 'score' event of `type` when p's next made shot / finish is scored (the ordinary points); then(e) after it
function scoreLater(ctx, type, then = null) {
  const p = ctx.p, bus = ctx.layer.bus, eid = ctx.data.eid;
  let done = false;
  const off = bus.on(EV.MATCH + 'score', (e) => {
    if (done || e.who !== p) return;
    done = true; off();
    bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.pts ?? null, eid });
    then?.(e);
  });
  ctx.engine.after(6, () => { if (!done) { done = true; off(); } });
}

// ---------------------------------------------------------------- the groove: +3% dribbling speed per made Flip Dunk
export const GROOVE = 'popstar.groove';
const grooveN = (p) => (p.anime?.statuses || []).find((s) => s.id === GROOVE)?.n ?? 0;
const hooked = new WeakSet();
// once per layer: the groove lasts the match (its results take it from everyone); what a Popstar left on others (the
// strings' slow) goes when his Style does
function hookLayer(layer) {
  if (hooked.has(layer)) return;
  hooked.add(layer);
  layer.bus.on(EV.MATCH + 'results', () => { for (const r of layer.recs()) { if (layer.status.remove(r.p, GROOVE, 'match end')) refreshMods(playOf(layer), r.p); } });
  layer.bus.on('style:unequip', (e) => {
    const p = e.who; if (e.style?.id !== ID || !p) return;
    for (const r of layer.recs()) if (layer.status.clear(r.p, (s) => s.by === p && String(s.source || '').startsWith('popstar.'), 'unequip')) refreshMods(playOf(layer), r.p);
  });
}
function addGroove(layer, p) {
  const n = Math.min(Math.round(FLIP.grooveMax / FLIP.groove), grooveN(p) + 1), mul = 1 + FLIP.groove * n;
  layer.status.remove(p, GROOVE, 'stack');
  const s = layer.status.apply(p, { id: GROOVE, name: `GROOVE +${Math.round(FLIP.groove * n * 100)}%`, cat: 'buff', family: GROOVE, source: 'popstar.flipDunk', by: p, dur: Infinity,
    caps: { 'pp.move.ballRun': { mul }, 'pp.dribble.speedMul': { mul } } });
  if (s) s.n = n;
  refreshMods(playOf(layer), p);
  hookLayer(layer);
  return n;
}

// ================================================================ C (on ball): FLIP DUNK
registerAbility({
  id: 'popstar.flipDunk', name: 'FLIP DUNK', kind: 'base', cooldown: FLIP.cooldown, icon: ICONS.flipDunk,
  ai: { cat: 'score', risk: 0.25, dist: FLIP.maxD },
  desc: 'From the arc: a bounding approach and a flipping dunk. Blockable. Each one made: +3% dribbling speed (up to +15%).',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', FLIP.gather], ['run', FLIP.run], ['dunk', 2.6]],
  commitAt: 'gather', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: an approach and a dunk (the groove is the copier\'s for that match)' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const S = flipSpot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'flipDunk'); D.from = at(p); D.hoop = f.hoop; D.F = f.F; D.face = Math.atan2(f.F.y, f.F.x);
    occupy(ctx, [['gather', FLIP.gather], ['run', FLIP.run]], { protect: DRIB(['gather', 'run']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, D.face);
    ctx.emit('popstar:flipDunk', { stage: 'gather', at: D.from, dir: f.F, dur: FLIP.gather, eid: D.eid });
  },
  enter: {
    run(ctx) {
      const p = ctx.p, D = ctx.data, c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y), len = Math.max(0, D2(c, p.pos) - FLIP.runTo);
      D.face = Math.atan2(F.y, F.x); faceBody(p, D.face);
      D.to = leg(ctx, { x: p.pos.x + F.x * len, y: p.pos.y + F.y * len }, FLIP.run * 0.95, D.face);
      ctx.emit('popstar:flipDunk', { stage: 'run', at: at(p), to: D.to, dir: F, dur: FLIP.run, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'takeoff'); release(ctx, 'takeoff');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('popstar:flipDunk', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: FLIP.rise, hang: FLIP.hang, args: { pose: 'dunkTwoHigh' } });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.started = true; D.t1 = now(ctx);
    on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && e.ok) ctx.emit('popstar:flipDunk', { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid }); });
    const layer = ctx.layer;
    scoreLater(ctx, 'popstar:flipDunk', () => {
      const n = addGroove(layer, p);
      layer.bus.emit('popstar:flipDunk', { who: p, stage: 'groove', at: at(p), n, mul: +(1 + FLIP.groove * n).toFixed(3), toast: FLIP.grooveToast, eid: D.eid });
    });
    ctx.emit('popstar:flipDunk', { stage: 'flip', at: at(p), hoop: D.hoop, dur: FLIP.flip, eid: D.eid });
    return { ok: true, result: { d: +D2(rimOf(D.hoop), p.pos).toFixed(2) } };
  },
  step(ctx) { if (ctx.phase === 'dunk') dunkDone(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (on ball): MUSIC FLING
// 3 s of auto-dribble under a dribble protection (play.protect, PROT_KIND.DRIBBLE): a steal at it fails and the stealer's
// ankles break (steal.js). Every ankle Popstar breaks in the window flings the broken one FLING.slide ft along the way
// Popstar faces, over FLING.slideT s (a slide of the real body, clamped to the court). He keeps control of his feet.
registerAbility({
  id: 'popstar.musicFling', name: 'MUSIC FLING', kind: 'base', cooldown: FLING.cooldown, icon: ICONS.musicFling,
  ai: { cat: 'move', risk: 0.2 },
  desc: 'With the ball: 3 s of auto-dribble to the beat. Anyone whose ankles break on it is flung the way you face.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['dribble', FLING.dur]],
  commitAt: 'dribble', resolveAt: { phase: 'dribble', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: true,
  overlap: true,
  copy: { ok: true, why: 'works alone: a protected dribble' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'musicFling'); D.flung = [];
    pl.protect.open(p, PROT.STEAL, { dur: FLING.dur, kind: PROT_KIND.DRIBBLE, source: 'popstar.musicFling' });
    pl.protect.open(p, PROT.STEAL_ABILITY, { dur: FLING.dur, kind: PROT_KIND.DRIBBLE, source: 'popstar.musicFling' });
    ctx.onEnd(() => { try { playOf(ctx.layer)?.protect.closeSource(p, 'popstar.musicFling'); } catch { /* (gone) */ } });
    on(ctx, EV.ANKLE, (e) => {
      if (e.by !== p || e.state !== 'down' || !e.who || D.flung.some((f) => f.q === e.who)) return;
      const f = p.facing ?? 0, dir = { x: Math.cos(f), y: Math.sin(f) };
      D.flung.push({ q: e.who, dir, left: FLING.slideT });
      ctx.emit('popstar:musicFling', { stage: 'fling', at: at(e.who), victim: e.who, dir, dist: FLING.slide, eid: D.eid });
    });
    ctx.emit('popstar:musicFling', { stage: 'on', at: at(p), dur: FLING.dur, toast: FLING.toast, eid: D.eid });
  },
  resolve() { return { ok: true }; },
  step(ctx, h) {
    const D = ctx.data, E = ctx.engine;
    for (const f of D.flung) {
      if (f.left <= 0 || !E.inPlay(f.q)) continue;
      const dt = Math.min(h, f.left), v = FLING.slide / FLING.slideT;
      f.left -= dt;
      E.blink(f.q, f.q.pos.x + f.dir.x * v * dt, f.q.pos.y + f.dir.y * v * dt, {});
    }
  },
  end(ctx) {
    const D = ctx.data, E = ctx.engine;
    for (const f of D.flung) if (f.left > 0 && E.inPlay(f.q)) { E.blink(f.q, f.q.pos.x + f.dir.x * (FLING.slide / FLING.slideT) * f.left, f.q.pos.y + f.dir.y * (FLING.slide / FLING.slideT) * f.left, {}); f.left = 0; }
    ctx.emit('popstar:musicFling', { stage: 'off', at: at(ctx.p), flung: D.flung.length, eid: D.eid });
  },
});

// ================================================================ V (off ball): SOUL STRINGS
export const SLOW = 'popstar.strings.slow';
registerAbility({
  id: 'popstar.soulStrings', name: 'SOUL STRINGS', kind: 'base', cooldown: STRINGS.cooldown, icon: ICONS.soulStrings,
  ai: { cat: 'debuff', risk: 0.1, dist: STRINGS.r },
  desc: 'Without the ball: the guitar. Every opponent loses 10% Zone meter; those near you are slowed (the closer, the slower).',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['strum', STRINGS.strum]],
  commitAt: 'strum', resolveAt: { phase: 'strum', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: a meter drain and a slow' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'soulStrings');
    occupy(ctx, [['strum', STRINGS.strum]], { move: 'free' });
    ctx.emit('popstar:soulStrings', { stage: 'strum', at: at(p), dur: STRINGS.strum, r: STRINGS.r, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, L = ctx.layer, pl = playOf(L), E = ctx.engine;
    release(ctx, 'done');
    const drained = L.meters.drainOpponents(p, 'zone', STRINGS.drain, { by: p, source: 'popstar.soulStrings' });
    const slowed = [];
    for (const { q, d, k } of stringsTargets(p, E)) {
      const mul = +(1 - STRINGS.slow * k).toFixed(4);
      const s = L.status.apply(q, { id: SLOW, name: 'SLOWED', cat: 'debuff', family: SLOW, source: 'popstar.soulStrings', by: p, dur: STRINGS.dur, stack: 'refresh',
        caps: { 'pp.move.run': { mul }, 'pp.move.ballRun': { mul } } });
      if (s) { refreshMods(pl, q); slowed.push({ who: q, d: +d.toFixed(2), mul }); }
    }
    for (const s of slowed) E.after(STRINGS.dur + 0.02, () => refreshMods(playOf(L), s.who));
    ctx.emit('popstar:soulStrings', { stage: 'play', at: at(p), r: STRINGS.r, slowed, drained: drained.list.map((x) => ({ who: x.who, amt: +x.amt.toFixed(4) })), dur: STRINGS.dur, eid: D.eid });
    return { ok: true, result: { slowed: slowed.length, drained: +drained.total.toFixed(4) } };
  },
});

// ================================================================ awakened C: GUITAR SLAM (once)
registerAbility({
  id: 'popstar.guitarSlam', name: 'GUITAR SLAM', kind: 'awakened', cooldown: 0, uses: SLAM.uses, icon: ICONS.guitarSlam,
  ai: { cat: 'score', risk: 0.2 },
  desc: 'Once per Awakening, from your own half, with the ball (or right by it): the leap of light down the court and the dunk.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['strum', SLAM.strum], ['leap', SLAM.leap], ['dunk', 2.6]],
  commitAt: 'strum', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening move tied to Popstar\'s Awakening' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const S = slamSpot(p, ctx.engine, pl);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), f = frame(p, E);
    const S = slamSpot(p, E, pl);
    D.eid = eidOf(ctx, 'guitarSlam'); D.from = at(p); D.hoop = f.hoop;
    if (!p.ball && S.ball) { const r = pl.ball.transfer(S.ball, p, 'recover'); D.picked = !!r?.ok; }
    occupy(ctx, [['strum', SLAM.strum], ['leap', SLAM.leap]], { protect: DRIB(['strum', 'leap']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    faceBody(p, Math.atan2(f.F.y, f.F.x));
    ctx.emit('popstar:guitarSlam', { stage: 'strum', at: D.from, hoop: D.hoop, picked: !!D.picked, eid: D.eid });
  },
  enter: {
    leap(ctx) {
      const p = ctx.p, D = ctx.data, c = rimOf(D.hoop), F = unit(c.x - p.pos.x, c.y - p.pos.y), len = Math.max(0, D2(c, p.pos) - SLAM.landFrom);
      D.face = Math.atan2(F.y, F.x); faceBody(p, D.face);
      D.target = ctx.engine.clampToBounds(p.pos.x + F.x * len, p.pos.y + F.y * len, 1);
      D.to = leg(ctx, D.target, SLAM.leap * 0.9, D.face, { plant: false });
      ctx.emit('popstar:guitarSlam', { stage: 'leap', at: at(p), to: D.target, dir: F, dur: SLAM.leap, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    stopLeg(ctx, 'land'); release(ctx, 'land');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // (the leap always ends at its spot: a dash the court cut short is finished by a short blink)
    if (D.target && D2(D.target, p.pos) > 1.5) E.blink(p, D.target.x, D.target.y, { stop: true, face: D.face });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('popstar:guitarSlam', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    // (q14-protect3, request 14 §15: the once-per-Awakening leap of light commits at the landing - its dunk refuses
    // ordinary blocks and steals; ability blocks, the special counters, still meet it)
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: SLAM.rise, hang: SLAM.hang, args: { pose: 'dunkTwoHigh' }, protect: protectFinish(ORDINARY_FINISH) });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.started = true; D.t1 = now(ctx);
    on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && e.ok) ctx.emit('popstar:guitarSlam', { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid }); });
    scoreLater(ctx, 'popstar:guitarSlam');
    ctx.emit('popstar:guitarSlam', { stage: 'takeoff', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { from: +D2(rimOf(D.hoop), D.from).toFixed(2) } };
  },
  step(ctx) { if (ctx.phase === 'dunk') dunkDone(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened B: BEAM (once)
export const BEAM_SPEED = 'popstar.beam.speed';
registerAbility({
  id: 'popstar.beam', name: 'BEAM', kind: 'awakened', cooldown: 0, uses: BEAM.uses, icon: ICONS.beam,
  ai: { cat: 'control', risk: 0.05 },
  desc: 'Once per Awakening: the beam. Every other player falls, ankles broken, for a few seconds; you run faster for 20 s.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['charge', BEAM.charge], ['beam', BEAM.beam]],
  commitAt: 'charge', resolveAt: { phase: 'beam', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening move tied to Popstar\'s Awakening' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'beam');
    occupy(ctx, [['charge', BEAM.charge], ['beam', BEAM.beam]], { move: 'locked' });
    p.vel.x = 0; p.vel.y = 0;
    ctx.emit('popstar:beam', { stage: 'charge', at: at(p), dur: BEAM.charge, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, L = ctx.layer, pl = playOf(L), E = ctx.engine;
    // every other player in the game ("everyone fall and ankle broken"); a protection that shields one keeps him up
    const hit = [], kept = [];
    const all = E.participants().filter((q) => q !== p && E.inPlay(q)).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const q of all) {
      if (!guardOpen(pl, q, 'popstar.beam', p)) { kept.push(q); continue; }
      const dir = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      const r = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dur: BEAM.down, dir: Math.hypot(dir.x, dir.y) > 0 ? dir : { x: 1, y: 0 }, source: 'popstar.beam' });
      (r?.ok ? hit : kept).push(q);
    }
    L.status.apply(p, { id: BEAM_SPEED, name: 'ENCORE', cat: 'buff', family: BEAM_SPEED, source: 'popstar.beam', by: p, dur: BEAM.speedDur, caps: { 'pp.move.run': { mul: BEAM.speed }, 'pp.move.ballRun': { mul: BEAM.speed } } });
    refreshMods(pl, p);
    E.after(BEAM.speedDur + 0.02, () => refreshMods(playOf(L), p));
    ctx.emit('popstar:beam', { stage: 'beam', at: at(p), hit, kept, dur: BEAM.down, speed: BEAM.speedDur, eid: D.eid });
    return { ok: true, result: { hit: hit.length } };
  },
});

// ================================================================ T: Zone MELODICAL
registerZone({
  id: 'popstar.melodical', name: 'MELODICAL', style: ID, dur: MELO.dur,
  blurb: 'Your dunks can\'t be blocked by ordinary jumps (a jumper is knocked down); an ankle you break takes one more opponent with it.',
  components: [
    { id: 'dunks', kind: 'general', tag: 'finishing', text: 'Unblockable dunks (ordinary blocks); a blocker is knocked down' },
    { id: 'chain', kind: 'general', tag: 'control', text: 'Breaking an ankle also breaks one nearby opponent\'s (no further chain)' },
  ],
  start(ctx) {
    const p = ctx.p, D = ctx.data, L = ctx.layer, E = ctx.engine;
    D.rag = new Set(); D.chains = 0;
    const offA = L.bus.on(EV.ACT_START, (e) => {
      const pl = playOf(L);
      if (e.who !== p || e.act !== ACT.DUNK || !pl) return;
      pl.block.unblockable(p, { by: 'ordinary', dur: MELO.unblockT, source: 'popstar.melodical', untilAct: ACT.DUNK });   // (q14-protect3: the dunk's own run)
      D.dunkT = L.now(); D.rag.clear();
      L.bus.emit('popstar:melodical', { who: p, stage: 'dunk', at: at(p) });
    });
    // an ankle he breaks (any cause but this Zone's own) takes ONE more opponent down; that one never chains on
    const offB = L.bus.on(EV.ANKLE, (e) => {
      const pl = playOf(L);
      if (!pl || e.by !== p || e.state !== 'down' || !e.who || e.source === 'popstar.melodical') return;
      const q = chainVictim(p, e.who, E);
      if (!q || !guardOpen(pl, q, 'popstar.melodical', p)) return;
      const dir = unit(q.pos.x - e.who.pos.x, q.pos.y - e.who.pos.y);
      const r = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: Math.hypot(dir.x, dir.y) > 0 ? dir : { x: 1, y: 0 }, source: 'popstar.melodical' });
      if (r?.ok) { D.chains++; L.bus.emit('popstar:melodical', { who: p, stage: 'chain', at: at(q), first: e.who, victim: q, toast: MELO.toast }); }
    });
    D.offs = [offA, offB];
    ctx.emit('popstar:melodical', { stage: 'on', at: at(p) });
  },
  // through a dunk of his: an opponent's ordinary jump at it, close by, is knocked down instead of blocking it
  step(ctx) {
    const p = ctx.p, D = ctx.data, L = ctx.layer, pl = playOf(L), E = ctx.engine;
    if (!pl || D.dunkT == null || L.now() - D.dunkT > MELO.unblockT || !pl.actions.is(p, ACT.DUNK)) return;
    for (const q of E.opponentsOf(p)) {
      if (D.rag.has(q) || !E.inPlay(q) || q.down || !pl.block.jumping?.(q) || D2(q.pos, p.pos) > MELO.ragR) continue;
      if (!guardOpen(pl, q, 'popstar.melodical', p)) continue;
      D.rag.add(q);
      const s = E.knockdown(q, MELO.ragDown, unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), { by: p, source: 'popstar.melodical', cause: 'knockback' });
      if (s) L.bus.emit('popstar:melodical', { who: p, stage: 'ragdoll', at: at(q), victim: q });
    }
  },
  end(ctx) {
    for (const o of ctx.data.offs || []) o();
    ctx.emit('popstar:melodical', { stage: 'off', at: at(ctx.p), chains: ctx.data.chains });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'POPSTAR', title: 'Long-Awaited Performance', rarity: 'limited', limited: true,
  desc: 'Small forward (Basketball: Zero, Popstar). Music, rhythm and stage light: a flipping dunk, a dribble that flings, a guitar that drains and slows.',
  blurb: 'Flip Dunk, Music Fling, Soul Strings, Guitar Slam, Beam and the Melodical Zone.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'popstar.flipDunk', a2: { onBall: 'popstar.musicFling', offBall: 'popstar.soulStrings' } },
  moves: [['C', 'FLIP DUNK (with the ball, from the arc)'], ['V', 'MUSIC FLING (with the ball)'], ['V', 'SOUL STRINGS (without)'], ['G', AWAKEN.name],
    ['C', 'GUITAR SLAM (awakened, once, from your half)'], ['B', 'BEAM (awakened, once)'], ['T', 'MELODICAL']],
  zoneInfo: [{ id: 'popstar.melodical', name: 'MELODICAL', blurb: 'Unblockable dunks; an ankle break takes one more down.' }],
  zones: ['popstar.melodical'],
  awakening: {
    id: 'popstar.awaken', name: AWAKEN.name, requires: AWAKEN.requiresNoBall ? { ball: 'none' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'popstar.guitarSlam', a2: { onBall: 'popstar.musicFling', offBall: 'popstar.soulStrings' }, a3: 'popstar.beam' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('popstar:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('popstar:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  onEquip(p, layer) { hookLayer(layer); },
  ai: AI,
});
registerLiveScript(LIVE, [AWAKEN.cine]);

// ---------------------------------------------------------------- presentation (the page only)
export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
