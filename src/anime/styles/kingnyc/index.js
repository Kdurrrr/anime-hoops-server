// KING OF NYC - Jalen Brunson's footwork (request 13 section 12; docs/anime/kingnyc.md; evidence
// docs/research/bbz-styles4-kingnyc.md). Gameplay only: registers the Style, its abilities, its Zone and its live
// Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx, cine).
//
//   C  (on ball)  kingnyc.redline       REDLINE: near the arc - a setup crossover, the cross back, the plant (those
//                                       in front of him and beside him stunned briefly), a lateral dash the way the
//                                       stick says, and his shot (a small share of the miss chance forgiven)
//   V  (on ball)  kingnyc.counterStep   COUNTER STEP: the defender in front: the hips turn, he wraps around one side
//                                       (dribble frames), that defender alone is stunned, a short speed boost
//   V  (off ball) kingnyc.clash         CLASH: a burst at the enemy handler and a one-key movement QTE (play.challenge:
//                                       one of W A S D, seeded). Hit it with him in reach: the ball is his and he goes.
//                                       Miss it (or the handler got away, or his dribble frames held): he trips - the
//                                       shared ankle-break
//   G             KING OF NEW YORK      the Awakening (needs the ball; the live cinematic kingnyc.kingOfNewYork)
//   C  (awakened, on ball)  kingnyc.libertyDrive   LIBERTY DRIVE (once): a long dash forward near the arc; then C is
//                                       kingnyc.libertyFloater for 3 s: the big floater, anywhere on the attacking half,
//                                       steerable in the air, that knocks down the defenders next to him
//   C  (awakened, off ball) kingnyc.libertyCrown   LIBERTY CROWN (once): 30 s of run and dribble speed, a crown prop on
//                                       his head (play.forms), a warning each second of the last five
//   B  (awakened) kingnyc.clutch        CLUTCH (once): the standoff - hesitation, three pressure dribbles, the sharp
//                                       cross (the defender's moment stretched: play.time), his ankles broken, the step
//                                       back behind the arc and a sure three
//   T             kingnyc.liberty       LIBERTY: faster dribbling and layups; inside the arc an ordinary shot becomes a
//                                       FREE-MOVING FLOATER (the hop, any direction in the air, a high soft arc) and he
//                                       runs faster there
// Every King of NYC move puts his other moves on a 3 s GLOBAL COOLDOWN (play.js globalCooldown).
// Every outcome is decided here in sim code; every one emits 'kingnyc:*' bus events with exact positions; fx / sfx /
// cine / live only draw them. Determinism: rolls on the run's own streams (ctx.rng / ctx.rngFor) or the zone's; sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, GCD, REDLINE, COUNTER, CLASH, AWAKEN, DRIVE, FLOATER, CROWN, CLUTCH, LIBERTY } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, globalCooldown, SURE } from './play.js';
import { unit, D2, spot, rimOf, angDiff, THREE_R } from './court.js';
import { rimAng, redlineSpot, counterTarget, clashTarget, driveSpot, oppHalf, clutchTarget } from './targets.js';
import { startFloater, shotInPrep } from './floater.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy, dashPlan, dashInto } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `kingnyc.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
const isHuman = (L, p) => { const pl = playOf(L); return pl ? !!pl.input?.isHuman?.(p) : !!p.isPlayer; };
function stickOf(L, p) { const g = L.gate, d = g?.stick ? g.stick(p) : g?.rawInput?.(p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }
const gcd = (ctx) => globalCooldown(ctx, GCD.dur);

// the attacks this kit makes against other athletes' protections (play.guard)
registerAttack('kingnyc.redline', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('kingnyc.counterStep', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('kingnyc.clash', { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
registerAttack('kingnyc.floater', { family: 'knock', against: [GUARD_CATS.KNOCK, GUARD_CATS.DISPLACE, PROT.CINE] });
registerAttack('kingnyc.clutch', { family: 'stun', against: [GUARD_CATS.CONTROL, GUARD_CATS.TIME, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// one scripted leg with the ball carried (the real body moves there; the rig steps it)
function leg(ctx, to, dur, face, { plant = true, speed = null } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, 1), d = D2(c, p.pos);
  stopLeg(ctx, 'leg');
  if (d < 0.15) return c;
  const r = pl.move.dash(p, { to: c, speed: speed ?? d / Math.max(0.04, dur), ball: 'carry', face, plant, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
// the side (+1 / -1 along R) the stick asks for; an AI's intent; else his momentum; else his ball hand
function sideOf(ctx, R) {
  const p = ctx.p;
  const s0 = (isHuman(ctx.layer, p) ? stickOf(ctx.layer, p) : null) || ctx.intent?.dir;
  if (s0 && (s0.x || s0.y)) { const s = Math.sign(s0.x * R.x + s0.y * R.y); if (s) return s; }
  const v = p.vel ? p.vel.x * R.x + p.vel.y * R.y : 0;
  if (Math.abs(v) > 1) return Math.sign(v);
  return (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
}
const hand = (p, s) => { if (p.dr) p.dr.hand = s >= 0 ? 1 : -1; };
const DRIB = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
// one 'score' event when p's next made shot lands (outlives the run: the ball is still in the air when it ends)
function scoreLater(ctx, type, match = null) {
  const p = ctx.p, bus = ctx.layer.bus, eid = ctx.data.eid;
  let done = false;
  const off = bus.on(SHOOT_EV.SCORED, (e) => {
    if (done || (e.who || e.rec?.by) !== p || (match && !match(e))) return;
    done = true; off();
    bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.rec?.matchPts ?? e.rec?.pts ?? null, eid });
  });
  ctx.engine.after(6, () => { if (!done) { done = true; off(); } });
}
// the run's shot phase ends when the shared shot is over
function shotDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (D.shot && ctx.phaseT > 0.1 && !pl?.actions.is(ctx.p, ACT.SHOOT)) ctx.next();
}

// ================================================================ C (on ball): REDLINE
registerAbility({
  id: 'kingnyc.redline', name: 'REDLINE', kind: 'base', cooldown: REDLINE.cooldown, icon: ICONS.redline,
  ai: { cat: 'shot', risk: 0.25, dist: REDLINE.maxD },
  desc: 'Near the arc: a flurry of crossovers, the plant (whoever is in front of you is stunned for a moment), a dash left or right - your stick - and the shot.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['x1', REDLINE.cross], ['x2', REDLINE.cross], ['plant', REDLINE.plant], ['dash', REDLINE.dash], ['shot', 2.4]],
  commitAt: 'x1', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: crossovers, a dash and the borrower\'s own shot', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!redlineSpot(p, ctx.engine)) return REDLINE.toast;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, c = rimOf(ctx.engine.attackHoop(p));
    D.eid = eidOf(ctx, 'redline'); D.from = at(p); D.hoop = ctx.engine.attackHoop(p);
    D.F = unit(c.x - p.pos.x, c.y - p.pos.y); D.R = { x: -D.F.y, y: D.F.x }; D.s = sideOf(ctx, D.R);
    D.face = Math.atan2(D.F.y, D.F.x);
    occupy(ctx, [['x1', REDLINE.cross], ['x2', REDLINE.cross], ['plant', REDLINE.plant], ['dash', REDLINE.dash]], { protect: DRIB(['x1', 'x2', 'plant', 'dash']), move: 'scripted' });
    // the setup crossover goes AWAY from the final side (the shoulders sell it), the ball to that hand
    hand(p, -D.s);
    const to = leg(ctx, { x: p.pos.x - D.R.x * D.s * REDLINE.setLen, y: p.pos.y - D.R.y * D.s * REDLINE.setLen }, REDLINE.cross * 0.85, D.face);
    gcd(ctx);
    ctx.emit('kingnyc:redline', { stage: 'cross', n: 1, at: D.from, to, side: -D.s, dir: D.R, eid: D.eid });
  },
  enter: {
    x2(ctx) {
      const p = ctx.p, D = ctx.data;
      hand(p, D.s);
      const to = leg(ctx, { x: p.pos.x + D.R.x * D.s * REDLINE.crossLen, y: p.pos.y + D.R.y * D.s * REDLINE.crossLen }, REDLINE.cross * 0.85, D.face);
      ctx.emit('kingnyc:redline', { stage: 'cross', n: 2, at: at(p), to, side: D.s, dir: D.R, eid: D.eid });
    },
    plant(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx, 'plant'); p.vel.x = 0; p.vel.y = 0;
      // those in front of him and beside him (not behind) are stunned for a moment
      const victims = [];
      for (const q of E.opponentsOf(p)) {
        if (!E.inPlay(q) || q.down) continue;
        const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, d = Math.hypot(dx, dy);
        if (d > REDLINE.stunR || Math.abs(angDiff(Math.atan2(dy, dx), D.face)) > REDLINE.stunCone) continue;
        if (!guardOpen(pl, q, 'kingnyc.redline', p)) continue;
        E.stun(q, REDLINE.stun, { by: p, source: ctx.ab.id, name: 'REDLINE' });
        victims.push(q);
      }
      D.victims = victims;
      ctx.emit('kingnyc:redline', { stage: 'plant', at: at(p), victims, victimsAt: victims.map(at), side: D.s, eid: D.eid });
    },
    dash(ctx) {
      const p = ctx.p, D = ctx.data, k = REDLINE.back;
      const dir = unit(D.R.x * D.s * (1 - k) - D.F.x * k, D.R.y * D.s * (1 - k) - D.F.y * k);
      const to = leg(ctx, { x: p.pos.x + dir.x * REDLINE.dashLen, y: p.pos.y + dir.y * REDLINE.dashLen }, REDLINE.dash * 0.9, D.face);
      ctx.emit('kingnyc:redline', { stage: 'dash', at: at(p), to, dir, side: D.s, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'shot');
    release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: REDLINE.assist, dur: REDLINE.sureDur, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    on(ctx, SHOOT_EV.RELEASE, (e) => { if (e.who === p && !D.rel) { D.rel = true; ctx.layer.status.remove(p, SURE, 'released'); ctx.emit('kingnyc:redline', { stage: 'release', at: at(p), eid: D.eid }); } });
    scoreLater(ctx, 'kingnyc:redline');
    ctx.emit('kingnyc:redline', { stage: 'shot', at: at(p), eid: D.eid });
    return { ok: true, result: { side: D.s, stunned: (D.victims || []).map((q) => q.name) } };
  },
  step(ctx) { if (ctx.phase === 'shot') shotDone(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V (on ball): COUNTER STEP
registerAbility({
  id: 'kingnyc.counterStep', name: 'COUNTER STEP', kind: 'base', cooldown: COUNTER.cooldown, icon: ICONS.counterStep,
  ai: { cat: 'move', risk: 0.2, dist: COUNTER.range },
  desc: 'The defender in front of you: turn the hips, wrap around his side, and he alone is stunned. A short burst of speed after.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['turn', COUNTER.turn], ['wrap', COUNTER.wrap], ['out', COUNTER.out], ['recover', 0.08]],
  commitAt: 'turn', resolveAt: { phase: 'out', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: the wrap around the borrower\'s defender', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    // (request 14 §16 F-C: a directional move - nobody in front is no refusal; the step goes into the open)
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, q = counterTarget(p, ctx.engine);
    D.eid = eidOf(ctx, 'counterStep'); D.from = at(p); D.q = q;
    if (!q) {
      // the open step: along the stick (else the rim line), the first defender met on the way is the one stunned
      const s0 = ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? ctx.intent.dir : rimAng(p, ctx.engine);
      D.plan = dashPlan(p, ctx.engine, { dir: s0, dist: COUNTER.open });
      D.F = D.plan.dir;
      occupy(ctx, [['turn', COUNTER.turn], ['wrap', COUNTER.wrap], ['out', COUNTER.out]], { protect: DRIB(['turn', 'wrap']), move: 'scripted' });
      faceBody(p, Math.atan2(D.F.y, D.F.x));
      gcd(ctx);
      ctx.emit('kingnyc:counterStep', { stage: 'turn', at: D.from, victim: null, victimAt: null, side: 0, dir: D.F, eid: D.eid, open: true });
      return;
    }
    D.F = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y); D.R = { x: -D.F.y, y: D.F.x };
    D.s = sideOf(ctx, D.R);
    occupy(ctx, [['turn', COUNTER.turn], ['wrap', COUNTER.wrap], ['out', COUNTER.out]], { protect: DRIB(['turn', 'wrap']), move: 'scripted' });
    // the hips turn toward the wrap side, the lead foot plants, the ball goes to the hand away from him
    hand(p, -D.s);
    faceBody(p, Math.atan2(D.F.y, D.F.x) + D.s * 0.6);
    p.vel.x = 0; p.vel.y = 0;
    gcd(ctx);
    ctx.emit('kingnyc:counterStep', { stage: 'turn', at: D.from, victim: q, victimAt: at(q), side: D.s, dir: D.F, eid: D.eid });
  },
  enter: {
    wrap(ctx) {
      const p = ctx.p, D = ctx.data, q = D.q;
      if (D.plan) {
        const E = ctx.engine, pl = playOf(ctx.layer);
        D.dash = dashInto(ctx, D.plan, { dur: COUNTER.wrap + COUNTER.out * 0.9, face: Math.atan2(D.F.y, D.F.x), act: slotId(ctx.ab.id), onMeet: (m) => {
          D.q = m;
          if (E.inPlay(m) && !m.down && guardOpen(pl, m, 'kingnyc.counterStep', p)) { E.stun(m, COUNTER.stun, { by: p, source: ctx.ab.id, name: 'COUNTER STEP' }); D.stunned = true; }
        } });
        ctx.data.leg = D.dash.handle;
        ctx.emit('kingnyc:counterStep', { stage: 'wrap', at: at(p), to: D.plan.to, around: null, side: 0, eid: D.eid, open: true });
        return;
      }
      const W = { x: q.pos.x + D.R.x * D.s * COUNTER.wrapR, y: q.pos.y + D.R.y * D.s * COUNTER.wrapR };
      D.W = leg(ctx, W, COUNTER.wrap * 0.9, Math.atan2(D.F.y, D.F.x));
      ctx.emit('kingnyc:counterStep', { stage: 'wrap', at: at(p), to: D.W, around: at(q), side: D.s, eid: D.eid });
    },
  },
  step(ctx) { ctx.data.dash?.step(); },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q, pl = playOf(ctx.layer), E = ctx.engine;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (D.plan) {
      // (the open step: the speed burst only after a defender was met; the whiff rule otherwise - checked at the end)
      if (D.q) {
        ctx.layer.status.apply(p, { id: 'kingnyc.counterStep.speed', name: 'COUNTER STEP', cat: 'buff', family: 'kingnyc.speed', show: false, dur: COUNTER.speedDur, source: ctx.ab.id, by: p,
          caps: { 'pp.move.run': { mul: COUNTER.speed }, 'pp.move.ballRun': { mul: COUNTER.speed } } });
        refreshMods(pl, p);
      }
      ctx.emit('kingnyc:counterStep', { stage: 'out', at: at(p), to: D.plan.to, victim: D.q, victimAt: D.q ? at(D.q) : null, stunned: !!D.stunned, dir: D.F, eid: D.eid, open: true });
      return { ok: true, result: { victim: D.q?.name ?? null, stunned: !!D.stunned, open: true } };
    }
    // past him: that defender alone is stunned
    let stunned = false;
    if (q && E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= COUNTER.wrapR + 3 && guardOpen(pl, q, 'kingnyc.counterStep', p)) { E.stun(q, COUNTER.stun, { by: p, source: ctx.ab.id, name: 'COUNTER STEP' }); stunned = true; }
    const O = { x: q.pos.x + D.F.x * COUNTER.outLen + D.R.x * D.s * 1.2, y: q.pos.y + D.F.y * COUNTER.outLen + D.R.y * D.s * 1.2 };
    const to = leg(ctx, O, COUNTER.out * 0.9, Math.atan2(D.F.y, D.F.x));
    ctx.layer.status.apply(p, { id: 'kingnyc.counterStep.speed', name: 'COUNTER STEP', cat: 'buff', family: 'kingnyc.speed', show: false, dur: COUNTER.speedDur, source: ctx.ab.id, by: p,
      caps: { 'pp.move.run': { mul: COUNTER.speed }, 'pp.move.ballRun': { mul: COUNTER.speed } } });
    refreshMods(pl, p);
    ctx.emit('kingnyc:counterStep', { stage: 'out', at: at(p), to, victim: q, victimAt: at(q), stunned, dir: D.F, eid: D.eid });
    return { ok: true, result: { victim: q?.name ?? null, stunned } };
  },
  end(ctx, why) {
    // (an open step that ran its course and met nobody: the whiff rule - Counter Step's is 'refund')
    if (ctx.data.plan && !ctx.data.q && why === 'done') ctx.whiff('nobody met');
    stopLeg(ctx, 'end');
  },
});

// ================================================================ V (off ball): CLASH (the movement QTE)
registerAbility({
  id: 'kingnyc.clash', name: 'CLASH', kind: 'base', cooldown: CLASH.cooldown, icon: ICONS.clash,
  ai: { cat: 'steal', risk: 0.4, dist: CLASH.range },
  desc: 'Burst at the ball handler and hit the key that flashes (W, A, S or D) as you arrive: the ball is yours and you go. Miss it and you trip over yourself.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['clash', CLASH.clash], ['take', CLASH.take], ['after', CLASH.dashDur + 0.1]],
  commitAt: 'clash', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  interruptible: false,
  copy: { ok: true, why: 'works alone: the burst, the borrower\'s own QTE and the steal', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const T = clashTarget(ctx.p, ctx.engine);
    if (T.why) return T.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = clashTarget(p, ctx.engine).q;
    D.eid = eidOf(ctx, 'clash'); D.from = at(p); D.q = q; D.qte = null;
    occupy(ctx, [['clash', CLASH.clash], ['take', CLASH.take]], { move: 'scripted' });
    // the key: one of the four, drawn on the run's own seeded stream
    const key = CLASH.keys[Math.min(CLASH.keys.length - 1, Math.floor(ctx.rng.next() * CLASH.keys.length))];
    D.key = key;
    const C = pl.challenge.open({ kind: 'qte', by: p, source: ctx.ab.id, who: [p], strict: true,
      beats: [{ at: CLASH.beat, key, early: CLASH.early, late: CLASH.late, perfect: CLASH.perfect }],
      ai: 'skill', aiHit: CLASH.aiHit,
      onEnd: (C0, res) => { if (D.qte == null) D.qte = res?.outcome === 'success' ? 'success' : 'fail'; ctx.layer.bus.emit('kingnyc:clash', { who: p, stage: 'qte', at: at(p), outcome: D.qte, key, eid: D.eid }); } });
    if (!C) D.qte = 'fail';
    else ctx.onEnd(() => { if (C.state === 'open') C.cancel('ended'); });
    D.C = C;
    approach(ctx);
    gcd(ctx);
    ctx.emit('kingnyc:clash', { stage: 'dash', at: D.from, victim: q, victimAt: at(q), key, beat: CLASH.beat, eid: D.eid });
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p;
    if (ctx.phase !== 'clash') return;
    // the burst follows the handler (he may move: getting away is the counterplay)
    if (!D.legT || now(ctx) - D.legT > 0.08) approach(ctx);
    if (D.qte != null && (D.qte === 'fail' || D2(D.q.pos, p.pos) <= CLASH.reach)) ctx.next();
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q, pl = playOf(ctx.layer), E = ctx.engine;
    stopLeg(ctx, 'take');
    if (D.C?.state === 'open') D.C.finish('take');
    const ok = D.qte === 'success', close = !!q && D2(q.pos, p.pos) <= CLASH.reach + 0.6, has = !!q?.ball;
    const why = !ok ? 'missed the key' : !has ? 'ball gone' : !close ? 'got away' : !guardOpen(pl, q, 'kingnyc.clash', p) ? 'protected' : null;
    if (!why) {
      const r = pl.ball.transfer(q, p, 'steal');
      if (r?.ok) {
        release(ctx, 'stolen');
        // the strong directional recovery: away up the floor with it
        const h = E.attackHoop(p), c = h ? rimOf(h) : q.pos, F = unit(c.x - p.pos.x, c.y - p.pos.y);
        const to = leg(ctx, { x: p.pos.x + F.x * CLASH.dashFwd, y: p.pos.y + F.y * CLASH.dashFwd }, CLASH.dashDur, Math.atan2(F.y, F.x));
        ctx.emit('kingnyc:clash', { stage: 'steal', at: at(p), victim: q, victimAt: at(q), to, dir: F, eid: D.eid });
        return { ok: true, result: { victim: q.name } };
      }
    }
    // the fail: he trips over his own feet - the shared ankle-break (the handler keeps it)
    release(ctx, 'fail');
    const u = q ? unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
    const a = pl.ankle.trigger(p, q || p, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: u, source: ctx.ab.id });
    ctx.emit('kingnyc:clash', { stage: 'fail', at: at(p), victim: q, why: why || 'refused', ankle: !!a?.ok, dir: u, eid: D.eid });
    return { ok: false, reason: why || 'refused' };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});
function approach(ctx) {
  const p = ctx.p, D = ctx.data, q = D.q;
  if (!q) return;
  D.legT = now(ctx);
  const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), d = D2(q.pos, p.pos), stop = CLASH.reach * 0.7;
  if (d <= stop + 0.1) { stopLeg(ctx, 'there'); p.vel.x = 0; p.vel.y = 0; faceBody(p, Math.atan2(u.y, u.x)); return; }
  leg(ctx, { x: q.pos.x - u.x * stop, y: q.pos.y - u.y * stop }, 0, Math.atan2(u.y, u.x), { plant: false, speed: CLASH.speed });
}

// ================================================================ awakened C (on ball): LIBERTY DRIVE
registerAbility({
  id: 'kingnyc.libertyDrive', name: 'LIBERTY DRIVE', kind: 'awakened', cooldown: 0, uses: DRIVE.uses, icon: ICONS.drive,
  ai: { cat: 'move', risk: 0.15, dist: DRIVE.maxD },
  desc: 'Once per Awakening, near the arc: a long dash forward - then C again for the Liberty Floater.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['drive', DRIVE.dur], ['recover', 0.06]],
  commitAt: 'drive', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening chain tied to King of NYC\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!driveSpot(p, ctx.engine)) return DRIVE.toast;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, c = rimOf(ctx.engine.attackHoop(p));
    D.eid = eidOf(ctx, 'libertyDrive'); D.from = at(p);
    const F = unit(c.x - p.pos.x, c.y - p.pos.y), d = D2(c, p.pos), len = Math.max(0, Math.min(DRIVE.len, d - 5));
    occupy(ctx, [['drive', DRIVE.dur]], { protect: DRIB(['drive']), move: 'scripted' });
    const to = leg(ctx, { x: p.pos.x + F.x * len, y: p.pos.y + F.y * len }, DRIVE.dur * 0.9, Math.atan2(F.y, F.x));
    gcd(ctx);
    ctx.emit('kingnyc:libertyDrive', { stage: 'drive', at: D.from, to, dir: F, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'done'); release(ctx, 'done');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    ctx.emit('kingnyc:libertyDrive', { stage: 'set', at: at(p), window: DRIVE.window, eid: D.eid });
    return { ok: true, result: { at: { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2) } }, followup: 'kingnyc.libertyFloater', followupWindow: DRIVE.window };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C follow-up: LIBERTY FLOATER
registerAbility({
  id: 'kingnyc.libertyFloater', name: 'LIBERTY FLOATER', kind: 'followup', cooldown: 0, icon: ICONS.floater,
  ai: { cat: 'shot', risk: 0.15, dist: 40 },
  desc: 'After the drive, anywhere on their half: the big floater. Drift in the air with the stick; the men next to you go down.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  followupWindow: DRIVE.window,
  phases: [['float', FLOATER.gather + FLOATER.air + 0.5]],
  commitAt: 'float', resolveAt: { phase: 'float', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'only after Liberty Drive' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!oppHalf(p, ctx.engine)) return FLOATER.toastSide;
    return slotBusy(ctx);
  },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'libertyFloater'); },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, L = ctx.layer;
    const emit = (stage, x) => ctx.layer.bus.emit('kingnyc:libertyFloater', { who: p, stage, eid: D.eid, big: true, ...x });
    D.F = startFloater(pl, E, p, {
      id: ctx.ab.id, source: ctx.ab.id, kind: 'libertyFloater', hop: FLOATER.hop, hang: FLOATER.hang, drift: FLOATER.drift, arc: FLOATER.arc,
      assist: FLOATER.assist, gather: FLOATER.gather, air: FLOATER.air, rng: ctx.rngFor('kingnyc.floater'),
      stick: () => (isHuman(L, p) ? stickOf(L, p) : null), emit,
      knock: (pp) => knockAround(pl, E, pp),
    });
    if (D.F.done) return { ok: false, reason: D.F.why || 'refused' };
    scoreLater(ctx, 'kingnyc:libertyFloater', (e) => !D.F?.rec || e.rec === D.F.rec);
    return { ok: true, result: { hop: FLOATER.hop } };
  },
  step(ctx) {
    const F = ctx.data.F;
    if (!F || F.done) { if (ctx.phaseT > 0.05) ctx.next(); return; }
    F.step();
  },
  end(ctx) { ctx.data.F?.stop?.('end'); },
});
// the defenders next to the floater go down (a short fall, pushed away from him; the guard decides)
function knockAround(pl, E, p) {
  const out = [];
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down) continue;
    const d = D2(q.pos, p.pos);
    if (d > FLOATER.knockR || !guardOpen(pl, q, 'kingnyc.floater', p)) continue;
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), to = E.clampToBounds(q.pos.x + u.x * FLOATER.knockPush, q.pos.y + u.y * FLOATER.knockPush, 1);
    const r = pl.ragdoll.hit(q, { by: p, tier: FLOATER.knockTier, dir: u, to });
    if (r?.ok) out.push(q);
  }
  return out;
}

// ================================================================ awakened C (off ball): LIBERTY CROWN
export const CROWN_STATUS = 'kingnyc.crown';
registerAbility({
  id: 'kingnyc.libertyCrown', name: 'LIBERTY CROWN', kind: 'awakened', cooldown: 0, uses: CROWN.uses, icon: ICONS.crown,
  ai: { cat: 'buff', risk: 0.05 },
  desc: 'Once per Awakening, off the ball: the crown goes on - 30 seconds of more speed and faster dribbles. Five seconds of warning before it ends.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['crown', 0.25]],
  commitAt: 'crown', resolveAt: { phase: 'crown', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  overlap: true,
  copy: { ok: true, why: 'works alone: a timed speed buff and the crown prop on the borrower', followups: 'none' },
  check(ctx) { return playOf(ctx.layer) ? null : NEED_PLAY; },
  start(ctx) { ctx.data.eid = eidOf(ctx, 'libertyCrown'); gcd(ctx); },
  resolve(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    const r = crownOn(ctx.layer, pl, p, ctx.data.eid);
    return r ? { ok: true, result: { dur: CROWN.dur } } : { ok: false, reason: 'refused' };
  },
});
// the crown outlives the run (a 30 s status, the prop, the warnings); its source's cleanup takes it all away
function crownOn(L, pl, p, eid) {
  const E = L.engine, bus = L.bus, t0 = L.now();
  L.status.apply(p, { id: CROWN_STATUS, name: 'LIBERTY CROWN', cat: 'buff', family: CROWN_STATUS, dur: CROWN.dur, source: 'kingnyc.libertyCrown', by: p,
    caps: { 'pp.move.run': { mul: CROWN.run }, 'pp.move.ballRun': { mul: CROWN.ballRun }, 'pp.dribble.speedMul': { mul: CROWN.dribble } } });
  refreshMods(pl, p);
  const F = pl.forms.set(p, { id: CROWN_STATUS, source: 'kingnyc.libertyCrown', by: p, dur: CROWN.dur, name: 'LIBERTY CROWN',
    props: [{ id: 'kingnyc.crown', kind: 'kingnyc.crown', at: 'head', w: 1.2, h: 0.8, dz: 0.15, col: PALETTE.sky, col2: PALETTE.gold }] });
  bus.emit('kingnyc:libertyCrown', { who: p, stage: 'on', at: at(p), dur: CROWN.dur, toast: CROWN.toastOn, eid });
  let live = true;
  const alive = () => live && (p.anime?.statuses || []).some((s) => s.id === CROWN_STATUS);
  for (let k = CROWN.warn; k >= 1; k--) {
    E.after(CROWN.dur - k, () => { if (alive()) bus.emit('kingnyc:libertyCrown', { who: p, stage: 'warn', at: at(p), left: k, toast: `${k} SECONDS LEFT.`, eid }); });
  }
  E.after(CROWN.dur, () => { if (!live) return; live = false; offClean(); pl.forms.end?.(p, CROWN_STATUS, 'time'); L.status.remove(p, CROWN_STATUS, 'time'); refreshMods(pl, p); bus.emit('kingnyc:libertyCrown', { who: p, stage: 'off', at: at(p), toast: CROWN.toastOff, eid, t: L.now() - t0 }); });
  const offClean = bus.on('source:cleanup', (e) => { if (e.who !== p || !live) return; live = false; offClean(); pl.forms.end?.(p, CROWN_STATUS, 'cleanup'); L.status.remove(p, CROWN_STATUS, 'cleanup'); refreshMods(pl, p); bus.emit('kingnyc:libertyCrown', { who: p, stage: 'off', at: at(p), why: 'cleanup', eid }); });
  void F;
  return true;
}

// ================================================================ awakened B: CLUTCH (the standoff)
registerAbility({
  id: 'kingnyc.clutch', name: 'CLUTCH', kind: 'awakened', cooldown: 0, uses: CLUTCH.uses, icon: ICONS.clutch,
  ai: { cat: 'shot', risk: 0.1, dist: CLUTCH.maxD },
  desc: 'Once per Awakening, at the arc with a defender in front: the standoff. Hesitate, three dribbles, the cross - his ankles go - the step back, and the three.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['hesi', CLUTCH.hesi], ['bounce', CLUTCH.bounce * CLUTCH.bounces], ['cross', CLUTCH.cross], ['step', CLUTCH.step], ['shot', 2.4]],
  commitAt: 'hesi', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening standoff tied to King of NYC\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const T = clutchTarget(p, ctx.engine);
    if (T.why) return T.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, q = clutchTarget(p, E).q;
    D.eid = eidOf(ctx, 'clutch'); D.from = at(p); D.q = q; D.hoop = E.attackHoop(p);
    const c = rimOf(D.hoop);
    D.F = unit(c.x - p.pos.x, c.y - p.pos.y); D.R = { x: -D.F.y, y: D.F.x }; D.face = Math.atan2(D.F.y, D.F.x);
    D.s = sideOf(ctx, D.R);
    const total = CLUTCH.hesi + CLUTCH.bounce * CLUTCH.bounces + CLUTCH.cross + CLUTCH.step + 0.1;
    occupy(ctx, [['hesi', CLUTCH.hesi], ['bounce', CLUTCH.bounce * CLUTCH.bounces], ['cross', CLUTCH.cross], ['step', CLUTCH.step]], { move: 'scripted' });
    // the standoff is theirs alone: the ball and the defender reserved, a cinematic protection on him
    const r = pl.reserve.take({ by: p, who: [p, q], ball: true, kind: 'kingnyc.clutch', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [p, q], dur: total + 0.3 });
    if (r?.ok) {
      D.R2 = r.R;
      ctx.onEnd(() => { if (D.R2?.state === 'live') D.R2.cancel('ended'); });
      D.R2.steer?.(q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    }
    pl.protect.open(p, PROT.CINE, { dur: total, source: 'kingnyc.clutch' });
    faceBody(p, D.face); p.vel.x = 0; p.vel.y = 0;
    hand(p, D.s);
    gcd(ctx);
    ctx.emit('kingnyc:clutch', { stage: 'hesi', at: D.from, victim: q, victimAt: at(q), reserved: !!D.R2, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (ctx.phase === 'bounce') {
      // three pressure dribbles, hand to hand, a half step each way
      const n = Math.min(CLUTCH.bounces - 1, Math.floor(ctx.phaseT / CLUTCH.bounce + 1e-6));
      if (n !== D.n) {
        D.n = n;
        const s = (n % 2 ? -1 : 1) * D.s;
        hand(p, s);
        leg(ctx, { x: p.pos.x + D.R.x * s * CLUTCH.bounceLen, y: p.pos.y + D.R.y * s * CLUTCH.bounceLen }, CLUTCH.bounce * 0.7, D.face);
        ctx.emit('kingnyc:clutch', { stage: 'bounce', n: n + 1, at: at(p), side: s, eid: D.eid });
      }
    } else if (ctx.phase === 'shot') shotDone(ctx);
  },
  enter: {
    bounce(ctx) {
      const D = ctx.data, pl = playOf(ctx.layer), q = D.q;
      // the defender's moment stretches from here through the cross (guarded: a time-proof defender keeps his)
      D.slow = q ? pl.time.apply(q, { scale: CLUTCH.slow, by: ctx.p, source: ctx.ab.id, dur: CLUTCH.bounce * CLUTCH.bounces + CLUTCH.cross + 0.05, attack: 'kingnyc.clutch', name: 'CLUTCH' }) : null;
    },
    cross(ctx) {
      const p = ctx.p, D = ctx.data;
      hand(p, -D.s);
      const to = leg(ctx, { x: p.pos.x - D.R.x * D.s * CLUTCH.crossLen, y: p.pos.y - D.R.y * D.s * CLUTCH.crossLen }, CLUTCH.cross * 0.85, D.face);
      ctx.emit('kingnyc:clutch', { stage: 'cross', at: at(p), to, side: -D.s, eid: D.eid });
    },
    step(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = D.q;
      D.slow?.end?.('cross');
      // the ankles go (the shared ankle-break: immunity and protection by the shared rules)
      let ankle = false;
      if (q && !q.down) { D.R2?.steer?.(q, null); const a = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: { x: D.R.x * D.s, y: D.R.y * D.s }, source: ctx.ab.id }); ankle = !!a?.ok; }
      // the step back: always to behind the arc
      const c = rimOf(D.hoop), d = D2(c, p.pos), len = Math.max(CLUTCH.stepLen, THREE_R + CLUTCH.stepOut - d);
      const B = unit(p.pos.x - c.x, p.pos.y - c.y);
      const to = leg(ctx, { x: p.pos.x + B.x * len, y: p.pos.y + B.y * len }, CLUTCH.step * 0.9, D.face);
      ctx.emit('kingnyc:clutch', { stage: 'ankle', at: at(p), victim: q, victimAt: q ? at(q) : null, ankle, to, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'shot'); release(ctx, 'shot');
    if (D.R2?.state === 'live') D.R2.end('shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const c = rimOf(D.hoop), back = unit(p.pos.x - c.x, p.pos.y - c.y);
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: 1, dur: 2, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.shot = true;
    on(ctx, SHOOT_EV.RELEASE, (e) => { if (e.who === p && !D.rel) { D.rel = true; ctx.layer.status.remove(p, SURE, 'released'); ctx.emit('kingnyc:clutch', { stage: 'release', at: at(p), eid: D.eid }); } });
    scoreLater(ctx, 'kingnyc:clutch');
    ctx.emit('kingnyc:clutch', { stage: 'shot', at: at(p), dir: back, D: +D2(c, p.pos).toFixed(2), eid: D.eid });
    return { ok: true, result: { D: +D2(c, p.pos).toFixed(2) } };
  },
  end(ctx) { stopLeg(ctx, 'end'); ctx.data.slow?.end?.('end'); },
});

// ================================================================ T: Zone LIBERTY
export const LIBERTY_STATUS = 'kingnyc.liberty.body';
const LIBERTY_INSIDE = 'kingnyc.liberty.inside';
registerZone({
  id: 'kingnyc.liberty', name: 'LIBERTY', style: ID, dur: LIBERTY.dur,
  blurb: 'Faster dribbles and layups; inside the arc your jump shot becomes a free-moving floater, and you run faster there.',
  components: [
    { id: 'dribble', kind: 'general', tag: 'handling', text: 'Faster dribbling' },
    { id: 'layup', kind: 'general', tag: 'finishing', text: 'Quicker layups' },
    { id: 'floater', kind: 'general', tag: 'shooting', text: 'Inside the arc, ordinary shots become free-moving floaters' },
    { id: 'speed', kind: 'general', tag: 'movement', text: 'More speed inside the arc' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    ctx.apply(p, { id: LIBERTY_STATUS, name: 'LIBERTY', cat: 'buff', family: 'kingnyc.liberty', source: 'kingnyc.liberty', by: p, dur: ctx.left,
      caps: { 'pp.dribble.speedMul': { mul: LIBERTY.dribble }, 'pp.layup.gather': { mul: LIBERTY.layup }, 'pp.layup.rise': { mul: LIBERTY.layup } } });
    refreshMods(pl, p);
    D.inside = false; D.pending = false; D.F = null;
    D.off = pl ? ctx.layer.bus.on(SHOOT_EV.DECIDE, (e) => { if (e.who === p && e.as === 'shot' && !D.F) D.pending = true; }) : null;
    ctx.emit('kingnyc:liberty', { stage: 'on', at: at(p) });
  },
  step(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine, D = ctx.data;
    if (!pl) return;
    const s = spot(p, E), inside = !!s && s.front && !s.three;
    // the speed inside the two-point area
    if (inside !== D.inside) {
      D.inside = inside;
      if (inside) ctx.apply(p, { id: LIBERTY_INSIDE, name: null, cat: 'buff', family: LIBERTY_INSIDE, show: false, source: 'kingnyc.liberty', by: p, dur: ctx.left, caps: { 'pp.move.run': { mul: LIBERTY.inside }, 'pp.move.ballRun': { mul: LIBERTY.inside } } });
      else ctx.layer.status.remove(p, LIBERTY_INSIDE, 'outside');
      refreshMods(pl, p);
    }
    if (D.F) { D.F.step(); if (D.F.done) D.F = null; return; }
    if (!D.pending) return;
    D.pending = false;
    // the ordinary shot inside the arc becomes the floater: the jump shot is ended before its release, the floater
    // takes the slot (gather, hop, drift, its own arc)
    const run = shotInPrep(pl, p);
    if (!run || !inside || !p.ball) return;
    pl.actions.end(p, 'liberty', ACT.SHOOT);
    if (!p.ball) return;
    const L = ctx.layer;
    const emit = (stage, x) => ctx.emit('kingnyc:liberty', { stage: `float.${stage}`, ...x });
    D.F = startFloater(pl, E, p, { id: 'kingnyc.liberty', source: 'kingnyc.liberty', kind: 'libertyZone', hop: LIBERTY.hop, hang: LIBERTY.hang, drift: LIBERTY.drift, arc: LIBERTY.arc,
      assist: LIBERTY.assist, gather: LIBERTY.gather, air: LIBERTY.air, rng: ctx.rng, stick: () => (isHuman(L, p) ? stickOf(L, p) : null), emit, knock: null });
    if (D.F.done) D.F = null;
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    D.off?.(); D.off = null;
    D.F?.stop?.('zone end'); D.F = null;
    ctx.layer.status.remove(p, LIBERTY_STATUS, 'zone end');
    ctx.layer.status.remove(p, LIBERTY_INSIDE, 'zone end');
    refreshMods(pl, p);
    ctx.emit('kingnyc:liberty', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'KING OF NYC', title: 'The King of New York', rarity: 'limited', limited: true,
  desc: 'Playmaker (Basketball: Zero, King Of NYC). Footwork: crossovers that stun, a wrap around his man, a steal you have to earn, and the floater.',
  blurb: 'Redline crossovers, the Counter Step wrap, the Clash QTE steal, Liberty floaters and the Clutch standoff.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'kingnyc.redline', a2: { onBall: 'kingnyc.counterStep', offBall: 'kingnyc.clash' } },
  moves: [['C', 'REDLINE (with the ball, near the arc)'], ['V', 'COUNTER STEP (with the ball)'], ['V', 'CLASH (without: a QTE)'], ['G', AWAKEN.name],
    ['C', 'LIBERTY DRIVE, then LIBERTY FLOATER (awakened, with the ball)'], ['C', 'LIBERTY CROWN (awakened, without)'], ['B', 'CLUTCH (awakened)'], ['T', 'LIBERTY']],
  zoneInfo: [{ id: 'kingnyc.liberty', name: 'LIBERTY', blurb: 'Faster dribbles and layups; floaters inside the arc.' }],
  zones: ['kingnyc.liberty'],
  awakening: {
    id: 'kingnyc.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: { onBall: 'kingnyc.libertyDrive', offBall: 'kingnyc.libertyCrown' }, a2: { onBall: 'kingnyc.counterStep', offBall: 'kingnyc.clash' }, a3: 'kingnyc.clutch' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('kingnyc:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('kingnyc:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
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
void EV; void rimAng;
