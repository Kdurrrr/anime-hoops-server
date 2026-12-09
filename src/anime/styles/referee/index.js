// REFEREE - rule-themed basketball (request 13 section 14; docs/anime/referee.md; evidence
// docs/research/bbz-styles4-referee.md). Gameplay only: registers the Style, its abilities, its Zone and its live
// Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx, sfx, cine).
// A playable Style: nothing here gives anyone authority over the match (no calls, no clock, no score edits) - every
// effect is a basketball action through the play layer.
//
//   C  (on ball)  referee.bookDunk     BOOK DUNK: from round the arc - a quick dribble forward, a rulebook prop set
//                                      down, the foot plants on it and he launches into the shared dunk
//   C  (off ball) referee.foul         FOUL: a real defensive SPHERE round him for 2.5 s (play.block stance + a pass
//                                      check): the first shot, layup, dunk or pass of an opponent standing inside it
//                                      is stopped - the ball drops loose. Drawn exactly the size it covers
//   V             referee.bench        BENCH: a bench appears, he drops onto it and springs off in a fast low dribble;
//                                      the opponents close round him are stunned
//   G             REF DO SOMETHING!    the Awakening (WITHOUT the ball; the live cinematic referee.refDoSomething)
//   C  (awakened, on ball) referee.youLadiesAlright   YOU LADIES ALRIGHT? (once): from up to half court - past the
//                                      first defender, a cut, past the second (each staggers), the gather and the dunk,
//                                      worth 3. Fewer defenders on the floor: he goes past whoever is there
//   B  (awakened) referee.threeStepShot  3-STEP SHOT (once): their half, not too close - forward, lateral, gather, the
//                                      shot, worth 3
//   T             referee.technical    TECHNICAL: an opponent in range who tries a move - one roll, 1 in 3: that move
//                                      is called off (the run cancelled before it commits, nothing spent) and disabled
//                                      for 5 s; faster near the enemy handler on defence; his own cooldowns 10% shorter
// Every outcome is decided here in sim code; every one emits 'referee:*' bus events with exact positions; fx / sfx /
// cine / live only draw them. Determinism: rolls on seeded streams (layer.rng); sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, BOOK, FOUL, BENCH, AWAKEN, LADIES, STEP3, TECH } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, SURE } from './play.js';
import { unit, D2, rimOf } from './court.js';
import { enemyHolder, bookSpot, insideFoul, benchVictims, ladiesSpot, ladiesDefenders, step3Spot } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `referee.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
const isHuman = (L, p) => { const pl = playOf(L); return pl ? !!pl.input?.isHuman?.(p) : !!p.isPlayer; };
function stickOf(L, p) { const g = L.gate, d = g?.stick ? g.stick(p) : g?.rawInput?.(p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }
const bat = (b) => ({ x: b.x, y: b.y, z: b.z || 0 });

// the attacks this kit makes against other athletes' protections (play.guard)
registerAttack('referee.bench', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('referee.youLadiesAlright', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('referee.technical', { family: 'suppress', against: [GUARD_CATS.SUPPRESS, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// one scripted leg with the ball carried (the real body moves there; the rig steps it)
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
// the rim line at p: F toward the rim he attacks, R to its left
function frame(p, E) {
  const h = E.attackHoop(p), c = h ? rimOf(h) : null;
  const F = c ? unit(c.x - p.pos.x, c.y - p.pos.y) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
  return { F, R: { x: -F.y, y: F.x }, hoop: h, c };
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
// the run's dunk phase ends when the shared dunk is over
function dunkDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (!pl || !D.started || D.over) return;
  if (now(ctx) - D.t1 > 0.05 && !pl.actions.is(ctx.p, ACT.DUNK)) { D.over = true; ctx.next(); }
}
// the run's shot phase ends when the shared shot is over
function shotDone(ctx) {
  const pl = playOf(ctx.layer), D = ctx.data;
  if (D.shot && ctx.phaseT > 0.1 && !pl?.actions.is(ctx.p, ACT.SHOOT)) ctx.next();
}
// a special scoring transaction of pts for p's next finish (FINISH_EV.RIM, a dunk) or release (SHOOT_EV.RELEASE, a
// shot), reported once as `${type}` stage 'score'. The transaction and its listeners outlive the run (the ball is still
// on its way when the run ends): they close themselves.
function scoreOpen(ctx, type, pts, kind) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), bus = ctx.layer.bus, eid = D.eid;
  const T = D.T = pl.score.open({ by: p, pts, source: ctx.ab.id, kind, dur: 9 });
  let offR = null, offA = null, offC = null;
  const offAll = () => { offR?.(); offA?.(); offC?.(); offR = offA = offC = null; };
  const bind = (rec) => { if (!D.bound && rec && T.state === 'open') { D.bound = T.bindShot(rec, { pts, onMiss: 'none' }); } };
  offR = kind === 'dunk'
    ? bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && e.ok && e.rec) { bind(e.rec); ctx.layer.bus.emit(type, { who: p, stage: 'rim', at: at(p), eid }); } })
    : bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p && !D.rel) { D.rel = true; ctx.layer.status.remove(p, SURE, 'released'); bind(e.rec); bus.emit(type, { who: p, stage: 'release', at: at(p), eid }); } });
  offA = bus.on('score:award', (e) => { if (e.T === T) { offAll(); bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.pts, eid }); } });
  offC = bus.on('score:cancel', (e) => { if (e.T === T) offAll(); });
  ctx.engine.after(9, offAll);
  ctx.onEnd(() => { if (T.state === 'open' && !D.bound) { T.cancel('no finish'); offAll(); } });
  return T;
}
// one 'score' event when p's next made shot lands (the ordinary points)
function scoreLater(ctx, type) {
  const p = ctx.p, bus = ctx.layer.bus, eid = ctx.data.eid;
  let done = false;
  const off = bus.on(SHOOT_EV.SCORED, (e) => {
    if (done || (e.who || e.rec?.by) !== p) return;
    done = true; off();
    bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.rec?.matchPts ?? e.rec?.pts ?? null, eid });
  });
  ctx.engine.after(6, () => { if (!done) { done = true; off(); } });
}

// ================================================================ C (on ball): BOOK DUNK
registerAbility({
  id: 'referee.bookDunk', name: 'BOOK DUNK', kind: 'base', cooldown: BOOK.cooldown, icon: ICONS.bookDunk,
  ai: { cat: 'score', risk: 0.25, dist: BOOK.maxD },
  desc: 'From round the three-point line: a quick dribble in, a rulebook on the floor, one foot on it - and the dunk.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['drib', BOOK.drib], ['plant', BOOK.plant], ['dunk', 2.8]],
  commitAt: 'drib', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  interruptible: true,
  copy: { ok: true, why: 'works alone: the dribble, the book and the borrower\'s own dunk', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    const S = bookSpot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'bookDunk'); D.from = at(p); D.hoop = f.hoop; D.F = f.F; D.face = Math.atan2(f.F.y, f.F.x);
    occupy(ctx, [['drib', BOOK.drib], ['plant', BOOK.plant]], { protect: DRIB(['drib', 'plant']), move: 'scripted' });
    // the quick dribble forward to the takeoff spot (never past it: from closer he only steps)
    const d = D2(f.c, p.pos), len = Math.max(0, d - BOOK.runTo);
    faceBody(p, D.face);
    D.to = leg(ctx, { x: p.pos.x + f.F.x * len, y: p.pos.y + f.F.y * len }, BOOK.drib * 0.95, D.face);
    ctx.emit('referee:bookDunk', { stage: 'drib', at: D.from, to: D.to, dir: f.F, eid: D.eid });
  },
  enter: {
    plant(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx, 'plant'); p.vel.x = 0; p.vel.y = 0;
      // the book: set on the floor just ahead of his lead foot (a prop: presentation reads its spot and angle)
      D.book = { x: p.pos.x + D.F.x * 0.9, y: p.pos.y + D.F.y * 0.9, ang: D.face };
      ctx.emit('referee:bookDunk', { stage: 'book', at: at(p), book: D.book, life: BOOK.bookLife, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'takeoff');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('referee:bookDunk', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: BOOK.rise, hang: BOOK.hang, args: { pose: 'dunkOneHigh' } });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.started = true; D.t1 = now(ctx);
    on(ctx, FINISH_EV.RIM, (e) => { if (e.who === p && e.ok) ctx.emit('referee:bookDunk', { stage: 'rim', at: at(p), hoop: D.hoop, eid: D.eid }); });
    scoreLater(ctx, 'referee:bookDunk');
    ctx.emit('referee:bookDunk', { stage: 'takeoff', at: at(p), book: D.book, hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { d: +D2(rimOf(D.hoop), p.pos).toFixed(2) } };
  },
  step(ctx) { if (ctx.phase === 'dunk') dunkDone(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C (off ball): FOUL (the defensive sphere)
// A true defensive volume: an ability block stance of FOUL.r round him (play.block.addStance) that answers only an
// opponent SHOOTING FROM INSIDE it with the ball inside it, plus a pass check on the same sphere. The first shot or
// pass it stops ends it (the ball drops loose: no possession awarded). Protected shots / passes (PROT.BLOCK_ABILITY,
// PROT.BALL, a cinematic) go through, by the shared rules.
registerAbility({
  id: 'referee.foul', name: 'FOUL', kind: 'base', cooldown: FOUL.cooldown, icon: ICONS.foul,
  ai: { cat: 'defense', risk: 0.1, dist: FOUL.r },
  desc: 'Off the ball: a white sphere round you for 2.5 s. The first shot or pass by an opponent inside it is stopped - the ball drops loose.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['field', FOUL.dur]],
  overlap: true,                 // a field round him: he plays on (moves, defends) while it stands
  commitAt: 'field', resolveAt: { phase: 'field', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: the sphere on the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.ball) return 'have ball';
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    D.eid = eidOf(ctx, 'foul'); D.t1 = now(ctx) + FOUL.dur; D.stops = 0;
    const inBall = (b) => !!b && Math.hypot(b.x - p.pos.x, b.y - p.pos.y, b.z || 0) <= FOUL.r;
    const off = pl.block.addStance(p, { range: FOUL.r, kinds: FOUL.kinds, outcome: 'loose', until: D.t1, source: 'referee.foul', z1: FOUL.r,
      // (the cylinder the stance checks, cut to the sphere that is drawn: the shooter and the ball inside it)
      filter: (c) => !!c.by && !E.sameTeam(c.by, p) && insideFoul(p, c.by) && (!c.ball || inBall(c.ball)) && !(FOUL.once && D.stops) });
    ctx.onEnd(off);
    on(ctx, EV.BLOCK, (e) => {
      if (e.who !== p || e.source !== 'referee.foul') return;
      D.stops++;
      ctx.emit('referee:foul', { stage: 'stop', at: e.at || at(p), what: e.kind || 'shot', shooter: e.shooter || null, shooterAt: e.shooter ? at(e.shooter) : null, eid: D.eid });
      D.spent = true;
    });
    ctx.emit('referee:foul', { stage: 'on', at: at(p), r: FOUL.r, dur: FOUL.dur, toast: FOUL.toastOn, eid: D.eid });
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (!pl) return;
    if (D.spent) { ctx.next(); return; }
    if (!FOUL.pass || p.down) return;
    // a pass thrown by an opponent standing inside the sphere, still inside it: stopped (it drops at the passer)
    const F = pl.ball.flight();
    if (!F || !F.ball || !F.by || E.sameTeam(F.by, p) || D.passSeen === F) return;
    const b = F.ball;
    if (!insideFoul(p, F.by) || Math.hypot(b.x - p.pos.x, b.y - p.pos.y, b.z || 0) > FOUL.r) return;
    D.passSeen = F;
    if (F.protect?.has?.(PROT.INTERCEPT_ABILITY) || F.protect?.has?.(PROT.BALL) || F.protect?.has?.(PROT.CINE)) return;
    const u = unit(b.x - F.by.pos.x, b.y - F.by.pos.y);
    const r = pl.ball.deflect(b, { by: p, vel: { vx: -u.x * FOUL.passKnock, vy: -u.y * FOUL.passKnock, vz: 2 } });
    if (!r?.ok) return;
    D.stops++;
    ctx.emit('referee:foul', { stage: 'stop', at: bat(b), what: 'pass', shooter: F.by, shooterAt: at(F.by), eid: D.eid });
    D.spent = true;
  },
  resolve() { return { ok: true }; },
  end(ctx) { ctx.emit('referee:foul', { stage: 'off', at: at(ctx.p), stops: ctx.data.stops, toast: FOUL.toastOff, eid: ctx.data.eid }); },
});

// ================================================================ V: BENCH
registerAbility({
  id: 'referee.bench', name: 'BENCH', kind: 'base', cooldown: BENCH.cooldown, icon: ICONS.bench,
  ai: { cat: 'move', risk: 0.2, dist: BENCH.stunR },
  desc: 'A bench appears - drop onto it and spring off in a fast low dribble. Everyone close round you is stunned for a moment.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['sit', BENCH.sit], ['dash', BENCH.dash], ['recover', BENCH.recover]],
  commitAt: 'sit', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: the bench dribble and the stun round the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'bench'); D.from = at(p); D.F = f.F; D.R = f.R; D.s = sideOf(ctx, f.R);
    D.face = Math.atan2(D.F.y, D.F.x);
    occupy(ctx, [['sit', BENCH.sit], ['dash', BENCH.dash]], { protect: DRIB(['sit', 'dash']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0;
    hand(p, -D.s);
    faceBody(p, D.face);
    // the bench: set down under him along the rim line, reaching behind him (a prop: presentation reads its spot and
    // angle; along the line it shows its length and its seat in the court's oblique view)
    D.bench = { x: p.pos.x - D.F.x * 1.1, y: p.pos.y - D.F.y * 1.1 + 0.3, ang: D.face };
    ctx.emit('referee:bench', { stage: 'sit', at: D.from, bench: D.bench, life: BENCH.benchLife, side: D.s, eid: D.eid });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data;
      // off the bench: a fast low dribble forward and to the side
      const dir = unit(D.F.x * 0.55 + D.R.x * D.s * 0.83, D.F.y * 0.55 + D.R.y * D.s * 0.83);
      hand(p, D.s);
      D.to = leg(ctx, { x: p.pos.x + dir.x * BENCH.len, y: p.pos.y + dir.y * BENCH.len }, BENCH.dash * 0.9, D.face);
      ctx.emit('referee:bench', { stage: 'dash', at: at(p), to: D.to, dir, side: D.s, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    stopLeg(ctx, 'plant');
    release(ctx, 'done');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const victims = [];
    for (const q of benchVictims(p, E)) {
      if (!guardOpen(pl, q, 'referee.bench', p)) continue;
      E.stun(q, BENCH.stun, { by: p, source: ctx.ab.id, name: 'BENCH' });
      victims.push(q);
    }
    ctx.emit('referee:bench', { stage: 'stun', at: at(p), victims, victimsAt: victims.map(at), eid: ctx.data.eid });
    return { ok: true, result: { stunned: victims.map((q) => q.name) } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened C (on ball): YOU LADIES ALRIGHT?
registerAbility({
  id: 'referee.youLadiesAlright', name: 'YOU LADIES ALRIGHT?', kind: 'awakened', cooldown: 0, uses: LADIES.uses, icon: ICONS.youLadiesAlright,
  ai: { cat: 'score', risk: 0.1, dist: LADIES.maxD },
  desc: 'Once per Awakening, from up to half court: past the first defender, cut, past the second - and the dunk. Worth 3.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['look', LADIES.look], ['pass1', LADIES.pass1], ['cut', LADIES.cut], ['pass2', LADIES.pass2], ['gather', LADIES.gather], ['dunk', 2.8]],
  commitAt: 'look', resolveAt: { phase: 'dunk', at: 0 },
  cancelOn: ['dead'],
  whiff: 'refund',
  interruptible: false,
  copy: { ok: false, why: 'a once-per-Awakening sequence tied to Referee\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    const S = ladiesSpot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'youLadiesAlright'); D.from = at(p); D.hoop = f.hoop; D.F = f.F; D.R = f.R; D.face = Math.atan2(f.F.y, f.F.x);
    D.s = sideOf(ctx, f.R);
    // the defenders he goes past (two at most; one or none in a small game: he goes past whoever is there)
    D.qs = ladiesDefenders(p, E).filter((q) => guardOpen(pl, q, 'referee.youLadiesAlright', p));
    const pre = LADIES.look + LADIES.pass1 + LADIES.cut + LADIES.pass2 + LADIES.gather;
    occupy(ctx, [['look', LADIES.look], ['pass1', LADIES.pass1], ['cut', LADIES.cut], ['pass2', LADIES.pass2], ['gather', LADIES.gather]], { protect: DRIB(['look', 'pass1', 'cut', 'pass2', 'gather']), move: 'scripted' });
    // the sequence is his and theirs: the ball and the defenders reserved (they stand and are beaten), a cinematic
    // protection on him through the gather
    const r = pl.reserve.take({ by: p, who: [p, ...D.qs], ball: true, kind: 'referee.youLadiesAlright', prio: 3, allow: [], cancelOn: ['leave', 'dead'], stunOk: [p, ...D.qs], dur: pre + 0.3 });
    if (r?.ok) {
      D.Rv = r.R;
      ctx.onEnd(() => { if (D.Rv?.state === 'live') D.Rv.cancel('ended'); });
      for (const q of D.qs) D.Rv.steer?.(q, (qq, base) => ({ ...base, dir: { x: 0, y: 0 }, moves: [], sprint: false, arrows: null }));
    } else D.qs = [];
    pl.protect.open(p, PROT.CINE, { dur: pre, source: 'referee.youLadiesAlright' });
    p.vel.x = 0; p.vel.y = 0;
    // he turns his head back: "You Ladies Alright?"
    faceBody(p, D.face + Math.PI * 0.75 * D.s);
    ctx.emit('referee:youLadiesAlright', { stage: 'look', at: D.from, victims: D.qs, victimsAt: D.qs.map(at), toast: LADIES.line, eid: D.eid });
  },
  enter: {
    pass1(ctx) {
      const p = ctx.p, D = ctx.data, q = D.qs[0];
      faceBody(p, D.face); hand(p, D.s);
      // past the first defender on side s (or half the way to the rim when nobody stands there)
      const c = rimOf(D.hoop), d = D2(c, p.pos);
      const W = q ? { x: q.pos.x + D.F.x * 1.5 + D.R.x * D.s * LADIES.side, y: q.pos.y + D.F.y * 1.5 + D.R.y * D.s * LADIES.side }
        : { x: p.pos.x + D.F.x * d * 0.45 + D.R.x * D.s * 2, y: p.pos.y + D.F.y * d * 0.45 + D.R.y * D.s * 2 };
      D.W1 = leg(ctx, W, LADIES.pass1 * 0.92, D.face);
      ctx.emit('referee:youLadiesAlright', { stage: 'pass', n: 1, at: at(p), to: D.W1, victim: q || null, side: D.s, toast: LADIES.line2, eid: D.eid });
    },
    cut(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, q = D.qs[0];
      // the first defender reacts as he goes by (a stagger; guarded at the start)
      if (q && !q.down) { D.Rv?.steer?.(q, null); E.stun(q, LADIES.stun, { by: p, source: ctx.ab.id, name: 'YOU LADIES ALRIGHT?' }); }
      // the fast direction change: a short sharp step the other way
      hand(p, -D.s);
      const to = leg(ctx, { x: p.pos.x + D.F.x * 1.2 - D.R.x * D.s * 2.2, y: p.pos.y + D.F.y * 1.2 - D.R.y * D.s * 2.2 }, LADIES.cut * 0.9, D.face);
      ctx.emit('referee:youLadiesAlright', { stage: 'cut', at: at(p), to, victim: q || null, victimAt: q ? at(q) : null, side: -D.s, eid: D.eid });
      void pl;
    },
    pass2(ctx) {
      const p = ctx.p, D = ctx.data, q = D.qs[1];
      const c = rimOf(D.hoop), d = D2(c, p.pos);
      const W = q ? { x: q.pos.x + D.F.x * 1.5 - D.R.x * D.s * LADIES.side, y: q.pos.y + D.F.y * 1.5 - D.R.y * D.s * LADIES.side }
        : { x: p.pos.x + D.F.x * Math.max(0, d - 9) - D.R.x * D.s * 1, y: p.pos.y + D.F.y * Math.max(0, d - 9) - D.R.y * D.s * 1 };
      D.W2 = leg(ctx, W, LADIES.pass2 * 0.92, D.face);
      ctx.emit('referee:youLadiesAlright', { stage: 'pass', n: 2, at: at(p), to: D.W2, victim: q || null, side: -D.s, eid: D.eid });
    },
    gather(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, q = D.qs[1];
      if (q && !q.down) { D.Rv?.steer?.(q, null); E.stun(q, LADIES.stun, { by: p, source: ctx.ab.id, name: 'YOU LADIES ALRIGHT?' }); }
      // the gather: the last stride at the rim (never closer than 6 ft: the dunk's rise does the rest)
      const c = rimOf(D.hoop), d = D2(c, p.pos), F = unit(c.x - p.pos.x, c.y - p.pos.y), len = Math.max(0, Math.min(4, d - 6));
      D.face = Math.atan2(F.y, F.x); faceBody(p, D.face);
      const to = leg(ctx, { x: p.pos.x + F.x * len, y: p.pos.y + F.y * len }, LADIES.gather * 0.9, D.face);
      ctx.emit('referee:youLadiesAlright', { stage: 'gather', at: at(p), to, victim: q || null, victimAt: q ? at(q) : null, toast: LADIES.line3, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    stopLeg(ctx, 'dunk'); release(ctx, 'dunk');
    if (D.Rv?.state === 'live') D.Rv.end('dunk');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('referee:youLadiesAlright', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    scoreOpen(ctx, 'referee:youLadiesAlright', LADIES.pts, 'dunk');
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: LADIES.rise, hang: LADIES.hang, args: { force: true, pose: 'dunkOneHigh' } });
    if (!r?.ok && !r?.buffered) { D.T?.cancel?.('no dunk'); return { ok: false, reason: r?.reason || 'no dunk' }; }
    D.started = true; D.t1 = now(ctx);
    ctx.emit('referee:youLadiesAlright', { stage: 'takeoff', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { beaten: D.qs.map((q) => q.name) } };
  },
  step(ctx) { if (ctx.phase === 'dunk') dunkDone(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened B: 3-STEP SHOT
registerAbility({
  id: 'referee.threeStepShot', name: '3-STEP SHOT', kind: 'awakened', cooldown: 0, uses: STEP3.uses, icon: ICONS.threeStepShot,
  ai: { cat: 'shot', risk: 0.1 },
  desc: 'Once per Awakening, on their half (not too close): three quick dribbles - forward, across, gather - and the shot. Worth 3.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['d1', STEP3.step], ['d2', STEP3.step], ['d3', STEP3.step], ['shot', 2.4]],
  commitAt: 'd1', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening move tied to Referee\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    const S = step3Spot(p, ctx.engine);
    if (S.why) return S.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, f = frame(p, E);
    D.eid = eidOf(ctx, 'threeStepShot'); D.from = at(p); D.hoop = f.hoop; D.F = f.F; D.R = f.R; D.face = Math.atan2(f.F.y, f.F.x);
    D.s = sideOf(ctx, f.R);
    occupy(ctx, [['d1', STEP3.step], ['d2', STEP3.step], ['d3', STEP3.step]], { protect: DRIB(['d1', 'd2', 'd3']), move: 'scripted' });
    faceBody(p, D.face); hand(p, D.s);
    // dribble one: the forward threat
    const to = leg(ctx, { x: p.pos.x + D.F.x * STEP3.fwd, y: p.pos.y + D.F.y * STEP3.fwd }, STEP3.step * 0.85, D.face);
    ctx.emit('referee:threeStepShot', { stage: 'step', n: 1, at: D.from, to, eid: D.eid });
  },
  enter: {
    d2(ctx) {
      const p = ctx.p, D = ctx.data;
      hand(p, -D.s);
      const to = leg(ctx, { x: p.pos.x + D.R.x * D.s * STEP3.lat, y: p.pos.y + D.R.y * D.s * STEP3.lat }, STEP3.step * 0.85, D.face);
      ctx.emit('referee:threeStepShot', { stage: 'step', n: 2, at: at(p), to, eid: D.eid });
    },
    d3(ctx) {
      const p = ctx.p, D = ctx.data;
      hand(p, D.s);
      const to = leg(ctx, { x: p.pos.x - D.F.x * STEP3.back, y: p.pos.y - D.F.y * STEP3.back }, STEP3.step * 0.85, D.face);
      ctx.emit('referee:threeStepShot', { stage: 'step', n: 3, at: at(p), to, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'shot'); release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the shot: its own scoring transaction (3, whatever the distance), bound to the released ball, once
    scoreOpen(ctx, 'referee:threeStepShot', STEP3.pts, 'shot');
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: 1, dur: 2.2, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) { D.T?.cancel?.('no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('referee:threeStepShot', { stage: 'shot', at: at(p), hoop: D.hoop, eid: D.eid });
    return { ok: true, result: { D: +D2(rimOf(D.hoop), p.pos).toFixed(2) } };
  },
  step(ctx) { if (ctx.phase === 'shot') shotDone(ctx); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ T: Zone TECHNICAL
export const TECH_STATUS = 'referee.technical';
const TECH_DEF = 'referee.technical.defence';
const TECH_SKIP = new Set(['requires.ball', 'cooldown', 'busy', 'uses', 'state', 'slot', 'gate', 'meter']);
registerZone({
  id: 'referee.technical', name: 'TECHNICAL', style: ID, dur: TECH.dur,
  blurb: 'An opponent near you who tries a move: a 1 in 3 call - that move is called off and disabled for 5 s. Faster on defence near their handler; your cooldowns 10% shorter.',
  components: [
    { id: 'call', kind: 'general', tag: 'defense', text: 'Opponents in range: 1 in 3 of the moves they try is called off and disabled for 5 s' },
    { id: 'defence', kind: 'general', tag: 'movement', text: 'Faster near the enemy ball handler' },
    { id: 'cooldowns', kind: 'general', tag: 'abilities', text: '10% shorter cooldowns' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer, D = ctx.data, E = ctx.engine;
    ctx.apply(p, { id: TECH_STATUS, name: 'TECHNICAL', cat: 'buff', family: 'referee.technical', source: 'referee.technical', by: p, dur: ctx.left });
    D.def = false;
    // the call: an eligible opponent in range starts one of his moves - ONE roll on that opponent's own stream
    const eligible = (q) => !!q && q !== p && E.inPlay(p) && !p.down && !E.sameTeam(q, p) && E.inPlay(q) && D2(q.pos, p.pos) <= TECH.r && (!pl || guardOpen(pl, q, 'referee.technical', p));
    const roll = (q) => L.rng.for(q, 'referee.technical').next() < TECH.chance;
    const call = (q, ab, run) => {
      L.abilities.suppress(q, ab.id, { by: p, source: 'referee.technical', dur: TECH.disable });
      if (run && !run.done) L.abilities.cancelRun(run, 'technical');
      L.bus.emit('referee:technical', { who: p, stage: 'call', at: at(q), victim: q, ab: ab.id, abName: ab.name, toast: TECH.toast(ab.name), dur: TECH.disable });
    };
    D.offS = L.bus.on('ability:start', (e) => {
      const q = e.who, ab = e.ab;
      if (!ab || e.borrowed || !eligible(q) || ab.kind === 'followup') return;
      if (roll(q)) call(q, ab, e.run);
    });
    // (B:Z: it also applies to a press whose conditions are not met yet - not the on / off ball rule)
    D.offF = L.bus.on('ability:fail', (e) => {
      const q = e.who, ab = e.ab;
      if (!ab || !e.rejected || e.repeat || TECH_SKIP.has(e.cond) || String(e.cond || '').startsWith('requires.ball') || !eligible(q)) return;
      if (!['check', 'target'].includes(e.cond)) return;
      if (roll(q)) call(q, ab, null);
    });
    // his own cooldowns 10% shorter: each move's cooldown as it is set at the commit
    D.offC = L.bus.on('ability:commit', (e) => {
      if (e.who !== p || !e.ab || e.borrowed) return;
      const st = L.abilities.stateOf(p, e.ab);
      if (!(st.cd > 0) || Math.abs(st.cd - st.cdMax) > 1e-6) return;
      st.cdMax *= TECH.cdMul; st.cd = st.cdMax;
    });
    ctx.emit('referee:technical', { stage: 'on', at: at(p), r: TECH.r });
  },
  step(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine, D = ctx.data;
    // faster on defence: without the ball, within defR of the enemy handler
    const H = enemyHolder(p, E), def = !p.ball && !!H && D2(H.pos, p.pos) <= TECH.defR;
    if (def === D.def) return;
    D.def = def;
    if (def) ctx.apply(p, { id: TECH_DEF, name: null, cat: 'buff', family: TECH_DEF, show: false, source: 'referee.technical', by: p, dur: ctx.left, caps: { 'pp.move.run': { mul: TECH.defSpeed } } });
    else ctx.layer.status.remove(p, TECH_DEF, 'away');
    refreshMods(pl, p);
    ctx.emit('referee:technical', { stage: def ? 'guard' : 'unguard', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    D.offS?.(); D.offF?.(); D.offC?.(); D.offS = D.offF = D.offC = null;
    ctx.layer.status.remove(p, TECH_STATUS, 'zone end');
    ctx.layer.status.remove(p, TECH_DEF, 'zone end');
    refreshMods(pl, p);
    ctx.emit('referee:technical', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'REFEREE', title: 'I Control It', rarity: 'limited', limited: true,
  desc: 'Point scorer, good on defence (Basketball: Zero, Referee). A dunk off a rulebook, a sphere that stops a shot, a bench dribble, and a Zone that calls a technical.',
  blurb: 'Book Dunk, the Foul sphere, the Bench stun, You Ladies Alright? and the 3-Step Shot.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'referee.bookDunk', offBall: 'referee.foul' }, a2: 'referee.bench' },
  moves: [['C', 'BOOK DUNK (with the ball, near the arc)'], ['C', 'FOUL (without: the sphere)'], ['V', 'BENCH (with the ball)'], ['G', AWAKEN.name + ' (without the ball)'],
    ['C', 'YOU LADIES ALRIGHT? (awakened, with the ball)'], ['B', '3-STEP SHOT (awakened, their half)'], ['T', 'TECHNICAL']],
  zoneInfo: [{ id: 'referee.technical', name: 'TECHNICAL', blurb: 'A 1 in 3 call on the moves opponents try near you; faster on defence; shorter cooldowns.' }],
  zones: ['referee.technical'],
  awakening: {
    id: 'referee.awaken', name: AWAKEN.name, requires: AWAKEN.requiresNoBall ? { ball: 'none' } : null, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: { onBall: 'referee.youLadiesAlright', offBall: 'referee.foul' }, a2: 'referee.bench', a3: 'referee.threeStepShot' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('referee:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('referee:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
