// LUH - rhythm dashes, a ball that comes back, a car and a bell (request 13 section 20; docs/anime/luh.md; evidence
// docs/research/bbz-styles4-luh.md, PiRnDiC3G_U). Gameplay only: registers the Style, its abilities, its Zone and its
// live Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation.
//
//   C  (on ball)  luh.rhythmDribble    RHYTHM DRIBBLE: on their half, a quick dash with the ball (steered by the stick,
//                                      else at the rim), its dribble protected -> C becomes FADEAWAY for a while
//   C  follow-up  luh.fadeaway         FADEAWAY: close enough to the rim, a hop back and the "auto goal" jumper (a full
//                                      assist on his own odds: it can still be blocked)
//   C  (off ball) luh.soundAttraction  SOUND ATTRACTION: on the half he defends, a FREE ball in range (a shot or a pass in
//                                      the air, a loose ball) is pulled through the air to his hands. Held: "Ability missed."
//   V  (on ball)  luh.back2Me          BACK 2 ME: he throws the ball away (a loose ball anyone may take) -> V becomes the
//                                      recall: the ball streams back to his hands
//   V  follow-up  luh.back2MeRecall    (the tile still reads BACK 2 ME)
//   V  (off ball) luh.tonkaCar         TONKA CAR: a free ball in range: he rides a car to it and takes it
//   G             LUH                  the Awakening (no possession rule seen): live, 3 s
//   C  (awakened) luh.moshPit          MOSH PIT: no ball; a dome round him: an opponent still holding the ball inside it
//                                      after 4 s loses it - pulled to LUH's hands. Pass it or run out: countered
//   V  (awakened) as base
//   B  (awakened) luh.bell             BELL: with the ball, close enough: the bell rings - defenders near him are stunned -
//                                      and he flies in for the slam, worth 3 (play.score)
//   T             luh.flawless         FLAWLESS: his shot is faster; his steals go through pump fakes; his jumps block passes
//                                      protected only from ordinary interceptions; his fakes ankle-break a defender who bites
// Every move but the follow-ups puts the Style's other moves on a 3 s global cooldown (the footage's toast).
// Every outcome is decided here in sim code and emitted as 'luh:*' bus events with exact positions. Determinism: no
// randomness at all; sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, GCD, RHYTHM, FADE, ATTRACT, BACK, TONKA, AWAKEN, MOSH, BELL, FLAWLESS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, SURE, globalCooldown, freeForPull, pullStep, liveShot, handsOff } from './play.js';
import { unit, D2, rimOf, angDiff } from './court.js';
import { enemyHolder, rhythmOk, fadeOk, attractTarget, recallTarget, tonkaTarget, moshOk, moshHolder, bellOk } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const bat = (b) => (b ? { x: b.x, y: b.y, z: b.z } : null);
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `luh.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
const isHuman = (L, p) => { const pl = playOf(L); return pl ? !!pl.input?.isHuman?.(p) : !!p.isPlayer; };
function stickOf(L, p) { const g = L.gate, d = g?.stick ? g.stick(p) : g?.rawInput?.(p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }

registerAttack('luh.soundAttraction', { family: 'steal', against: [PROT.BALL, PROT.CINE, PROT.INTERCEPT_ABILITY] });
registerAttack('luh.moshPit', { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
registerAttack('luh.bell', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
const guardOpen = (pl, q, id, p) => { const g = pl.guard?.check?.(q, id, { attacker: p }); return !g || g.out === 'open'; };

function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// a dash to `to` at `speed` ft/s (or in `dur` s), the ball carried if he has it
function leg(ctx, to, { dur = null, speed = null, face, plant = true } = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine;
  const c = E.clampToBounds(to.x, to.y, 1), d = D2(c, p.pos);
  stopLeg(ctx, 'leg');
  if (d < 0.15) return c;
  const v = speed ?? d / Math.max(0.04, dur);
  const r = pl.move.dash(p, { to: c, speed: v, ball: p.ball ? 'carry' : undefined, face, plant, act: slotId(ctx.ab.id) });
  ctx.data.leg = r?.ok ? r.handle : null;
  return c;
}
const DRIB = (phases) => phases.flatMap((ph) => [[PROT.STEAL, PROT_KIND.DRIBBLE, ph], [PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, ph]]);
const toRim = (p, E) => { const h = E.attackHoop(p); if (!h) return { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) }; const c = rimOf(h); return unit(c.x - p.pos.x, c.y - p.pos.y); };
function aimOf(ctx, dflt) {
  const s = (isHuman(ctx.layer, ctx.p) ? stickOf(ctx.layer, ctx.p) : null) || ctx.intent?.dir;
  return s && (s.x || s.y) ? unit(s.x, s.y) : dflt;
}
function scoreLater(ctx, type, eid, maxT = 6) {
  const p = ctx.p, bus = ctx.bus;
  let done = false;
  const off = bus.on(SHOOT_EV.SCORED, (e) => {
    if (done || (e.who || e.rec?.by) !== p) return;
    done = true; off();
    ctx.layer.bus.emit(type, { who: p, stage: 'score', at: at(p), points: e.rec?.matchPts ?? e.rec?.pts ?? null, eid });
  });
  ctx.engine.after(maxT, () => { if (!done) { done = true; off(); } });
}
// a follow-up that only makes sense while he still has the ball (hasBall) / while it is away (!hasBall)
function whileFollowup(ctx, slot, id, win, hasBall) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine, t1 = L.now() + win;
  const tick = () => {
    if (p.anime?.slots?.[slot]?.followup?.id !== id || L.now() > t1) return;
    if (!!p.ball !== hasBall) { L.abilities.expireFollowups(p, hasBall ? 'ball gone' : 'ball back'); return; }
    E.after(0.1, tick);
  };
  E.after(0.1, tick);
}
// who last had the ball in the air (the shooter / passer) and whether its flight is protected from this pull
function pullProtected(pl, p, b) {
  const st = pl.ball.state?.(), by = st?.lastTouch || st?.owner || null;
  if (by && by !== p && !pl.layer?.engine?.sameTeam?.(by, p) && !guardOpen(pl, by, 'luh.soundAttraction', p)) return 'protected';
  const F = st?.flight && st.flight.ball === b ? st.flight : null;
  for (const S of [F?.protect, st?.ball === b ? st?.ctx?.protect : null]) if (S && (S.has?.(PROT.BALL) || S.has?.(PROT.CINE) || S.has?.(PROT.INTERCEPT_ABILITY))) return 'protected';
  return null;
}
const CAR = 'luh.tonka';
const carForm = (dur) => ({ id: 'luh.tonka', source: 'luh.tonkaCar', dur, name: null, props: [{ id: 'car', kind: CAR, at: 'feet', behind: true, w: 5.2, h: 1.9, col: PALETTE.black, col2: PALETTE.violet }] });

// ================================================================ C (on ball): RHYTHM DRIBBLE
registerAbility({
  id: 'luh.rhythmDribble', name: 'RHYTHM DRIBBLE', kind: 'base', cooldown: RHYTHM.cooldown, icon: ICONS.rhythmDribble,
  ai: { cat: 'move', risk: 0.2, dist: RHYTHM.len },
  desc: 'On their half: a quick dash with the ball on the beat, steered by the stick - then C turns into Fadeaway.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['stance', RHYTHM.wind], ['dash', RHYTHM.dash], ['plant', 0.08]],
  commitAt: 'stance', resolveAt: { phase: 'plant', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a protected dash with the ball; the Fadeaway follows only in Luh\'s kit', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    return rhythmOk(p, ctx.engine) || slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'rhythmDribble');
    D.dir = aimOf(ctx, toRim(p, E)); D.face = Math.atan2(D.dir.y, D.dir.x);
    D.to = E.clampToBounds(p.pos.x + D.dir.x * RHYTHM.len, p.pos.y + D.dir.y * RHYTHM.len, 1);
    occupy(ctx, [['stance', RHYTHM.wind], ['dash', RHYTHM.dash]], { protect: DRIB(['stance', 'dash']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    // the beat markers (sim seconds from now): the stance's ball contact, the dash, the accent
    ctx.emit('luh:rhythmDribble', { stage: 'stance', at: at(p), dir: D.dir, beats: [0, RHYTHM.wind, RHYTHM.wind + RHYTHM.dash * 0.6], eid: D.eid });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data;
      D.to = leg(ctx, D.to, { dur: RHYTHM.dash * 0.92, face: D.face });
      D.t1 = now(ctx);
      ctx.emit('luh:rhythmDribble', { stage: 'dash', at: at(p), to: { ...D.to, z: 0 }, dir: D.dir, dur: RHYTHM.dash, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    // the heavier bass accent, 60% into the dash (a beat marker for the presentation: nothing moves differently)
    if (ctx.phase === 'dash' && !D.acc && D.t1 != null && now(ctx) - D.t1 >= RHYTHM.dash * 0.6) { D.acc = true; ctx.emit('luh:rhythmDribble', { stage: 'accent', at: at(ctx.p), dir: D.dir, eid: D.eid }); }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'plant'); release(ctx, 'done');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const f = ctx.borrowed ? null : 'luh.fadeaway';
    ctx.emit('luh:rhythmDribble', { stage: 'plant', at: at(p), dir: D.dir, fade: !!f, eid: D.eid });
    if (f) whileFollowup(ctx, 'a1', f, RHYTHM.fadeWindow, true);
    return { ok: true, result: {}, followup: f, followupWindow: RHYTHM.fadeWindow };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});
registerAbility({
  id: 'luh.fadeaway', name: 'FADEAWAY', kind: 'followup', cooldown: 0, icon: ICONS.fadeaway,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'After the Rhythm Dribble, close enough to the rim: a hop back into the jumper that drops.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['hop', FADE.back], ['shot', 2.4]],
  commitAt: 'hop', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  followupWindow: RHYTHM.fadeWindow,
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (!ctx.engine.attackHoop(ctx.p)) return 'no hoop';
    return fadeOk(ctx.p, ctx.engine) || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'fadeaway'); D.hoop = E.attackHoop(p);
    const F = toRim(p, E); D.away = { x: -F.x, y: -F.y }; D.face = Math.atan2(F.y, F.x);
    occupy(ctx, [['hop', FADE.back]], { protect: DRIB(['hop']), move: 'scripted' });
    leg(ctx, { x: p.pos.x + D.away.x * FADE.len, y: p.pos.y + D.away.y * FADE.len }, { dur: FADE.back * 0.9, face: D.face });
    ctx.emit('luh:fadeaway', { stage: 'hop', at: at(p), dir: D.away, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'shot'); release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    faceBody(p, D.face);
    scoreLater(ctx, 'luh:fadeaway', D.eid, 4);
    on(ctx, SHOOT_EV.RELEASE, (e) => {
      if (e.who !== p) return;
      ctx.layer.status.remove(p, SURE, 'released');
      ctx.emit('luh:fadeaway', { stage: 'release', at: at(p), hoop: rimOf(D.hoop), eid: D.eid });
    });
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: FADE.assist, dur: 2.2, dir: D.away, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.t1 = now(ctx);
    ctx.emit('luh:fadeaway', { stage: 'shot', at: at(p), eid: D.eid });
    return { ok: true, result: {} };
  },
  step(ctx) { const pl = playOf(ctx.layer); if (ctx.phase === 'shot' && ctx.data.t1 != null && now(ctx) - ctx.data.t1 > 0.1 && !pl?.actions.is(ctx.p, ACT.SHOOT)) ctx.next(); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ the pull (Sound Attraction, the recall, Mosh Pit)
// the 'pull' phase's step: the ball steered to his hands; caught or gone -> the next phase (the resolve says which)
function pullPhase(ctx, { speed, reach, type }) {
  const D = ctx.data, pl = playOf(ctx.layer);
  if (ctx.phase !== 'pull' || !D.b || D.out) return;
  const r = pullStep(pl, ctx.p, D.b, { speed, reach });
  if (r === 'flying') return;
  D.out = r;
  ctx.emit(type, { stage: r === 'caught' ? 'caught' : 'gone', at: at(ctx.p), ball: bat(D.b), by: D.b.heldBy || null, eid: D.eid });
  ctx.next();
}

// ================================================================ C (off ball): SOUND ATTRACTION
registerAbility({
  id: 'luh.soundAttraction', name: 'SOUND ATTRACTION', kind: 'base', cooldown: ATTRACT.cooldown, icon: ICONS.soundAttraction,
  ai: { cat: 'steal', risk: 0.2, dist: ATTRACT.range },
  desc: 'On your own half: a free ball in range - a shot or a pass in the air, a loose ball - is pulled through the air to your hands. A held ball can\'t be taken.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['wind', ATTRACT.wind], ['pull', ATTRACT.maxT], ['catch', 0.02]],
  commitAt: 'wind', resolveAt: { phase: 'catch', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a free ball pulled to the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = attractTarget(p, ctx.engine);
    if (T.why) return T.why;
    return pullProtected(pl, p, T.b) || slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'soundAttraction'); D.b = attractTarget(p, ctx.engine).b || null;
    ctx.emit('luh:soundAttraction', { stage: 'wind', at: at(p), ball: bat(D.b), shot: liveShot(D.b), eid: D.eid });
  },
  enter: {
    pull(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!D.b || D.b.heldBy || !freeForPull(pl, p, D.b, ATTRACT.speed)) { D.out = D.b?.heldBy === p ? 'caught' : 'gone'; ctx.emit('luh:soundAttraction', { stage: 'gone', at: at(p), ball: bat(D.b), eid: D.eid }); ctx.next(); return; }
      ctx.emit('luh:soundAttraction', { stage: 'pull', at: at(p), ball: bat(D.b), speed: ATTRACT.speed, eid: D.eid });
    },
  },
  step(ctx) { pullPhase(ctx, { speed: ATTRACT.speed, reach: ATTRACT.reach, type: 'luh:soundAttraction' }); },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    const ok = !!p.ball;
    ctx.emit('luh:soundAttraction', { stage: ok ? 'catch' : 'whiff', at: at(p), eid: D.eid });
    return ok ? { ok: true, result: {} } : { ok: false, reason: D.out === 'gone' ? 'taken' : 'missed' };
  },
});

// ================================================================ V (on ball): BACK 2 ME (+ the recall)
registerAbility({
  id: 'luh.back2Me', name: 'BACK 2 ME', kind: 'base', cooldown: BACK.cooldown, icon: ICONS.back2Me,
  ai: { cat: 'move', risk: 0.3, dist: BACK.dist },
  desc: 'Throw the ball away - high and forward, a loose ball anyone may take - then press again and it streams back to your hands.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['wind', BACK.wind], ['throw', 0.12]],
  commitAt: 'wind', resolveAt: { phase: 'throw', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a throw away; the recall stays Luh\'s', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'back2Me');
    D.dir = aimOf(ctx, toRim(p, E)); D.face = Math.atan2(D.dir.y, D.dir.x);
    occupy(ctx, [['wind', BACK.wind]], { protect: DRIB(['wind']), move: 'locked' });
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    ctx.emit('luh:back2Me', { stage: 'wind', at: at(p), dir: D.dir, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    release(ctx, 'throw');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // a lob: up BACK.up ft/s, landing about BACK.dist ft ahead (flight time 2 * up / g)
    const tf = (2 * BACK.up) / G, vh = BACK.dist / tf;
    const r = pl.ball.release(p, 'toss', { vel: { vx: D.dir.x * vh, vy: D.dir.y * vh, vz: BACK.up } });
    if (r?.ok) handsOff(ctx.engine, p, BACK.noCatch);
    if (!r?.ok) return { ok: false, reason: r?.reason || 'no throw' };
    ctx.emit('luh:back2Me', { stage: 'throw', at: at(p), ball: bat(r.ball), dir: D.dir, vh: +vh.toFixed(2), eid: D.eid });
    const f = ctx.borrowed ? null : 'luh.back2MeRecall';
    if (f) whileFollowup(ctx, 'a2', f, BACK.window, false);
    return { ok: true, result: {}, followup: f, followupWindow: BACK.window };
  },
});
registerAbility({
  id: 'luh.back2MeRecall', name: 'BACK 2 ME', kind: 'followup', cooldown: 0, icon: ICONS.back2MeRecall,
  ai: { cat: 'move', risk: 0.1 },
  desc: 'The ball you threw comes back - through the air, to your hands. If someone holds it, it stays with him.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['call', 0.08], ['pull', BACK.maxT], ['catch', 0.02]],
  commitAt: 'call', resolveAt: { phase: 'catch', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  followupWindow: BACK.window,
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const T = recallTarget(ctx.p, ctx.engine);
    return T.why || slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'back2MeRecall'); D.b = recallTarget(p, ctx.engine).b || null;
    ctx.emit('luh:back2MeRecall', { stage: 'call', at: at(p), ball: bat(D.b), eid: D.eid });
  },
  enter: {
    pull(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!D.b || D.b.heldBy) { D.out = D.b?.heldBy === p ? 'caught' : 'gone'; ctx.next(); return; }
      if (liveShot(D.b) || pl.ball.flight?.()?.ball === D.b) freeForPull(pl, p, D.b, BACK.speed);
      ctx.emit('luh:back2MeRecall', { stage: 'pull', at: at(p), ball: bat(D.b), speed: BACK.speed, eid: D.eid });
    },
  },
  step(ctx) { pullPhase(ctx, { speed: BACK.speed, reach: BACK.reach, type: 'luh:back2MeRecall' }); },
  resolve(ctx) {
    const p = ctx.p, ok = !!p.ball;
    ctx.emit('luh:back2MeRecall', { stage: ok ? 'catch' : 'whiff', at: at(p), eid: ctx.data.eid });
    return ok ? { ok: true, result: {} } : { ok: false, reason: 'taken' };
  },
});

// ================================================================ V (off ball): TONKA CAR
registerAbility({
  id: 'luh.tonkaCar', name: 'TONKA CAR', kind: 'base', cooldown: TONKA.cooldown, icon: ICONS.tonkaCar,
  ai: { cat: 'move', risk: 0.2, dist: TONKA.range },
  desc: 'A free ball in range: ride the car to it and take it. A held ball can\'t be got back.',
  requires: { ball: 'none', airborne: false },
  target: { kind: 'none' },
  phases: [['mount', 0.12], ['ride', TONKA.maxT], ['take', 0.02]],
  commitAt: 'mount', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a ride to the free ball (the car with it)', followups: 'none' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    const T = tonkaTarget(ctx.p, ctx.engine);
    return T.why || slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'tonkaCar'); D.b = tonkaTarget(p, ctx.engine).b || null;
    occupy(ctx, [['mount', 0.12], ['ride', TONKA.maxT]], { move: 'scripted' });
    pl.forms?.set?.(p, { ...carForm(0.12 + TONKA.maxT + 0.3), by: p });
    const dx = D.b.x - p.pos.x, dy = D.b.y - p.pos.y;
    faceBody(p, Math.atan2(dy, dx));
    ctx.emit('luh:tonkaCar', { stage: 'mount', at: at(p), ball: bat(D.b), eid: D.eid });
    ctx.onEnd(() => playOf(ctx.layer)?.forms?.end?.(p, 'luh.tonka', 'ride end'));
  },
  enter: {
    ride(ctx) {
      const D = ctx.data;
      D.aimT = -1;
      ctx.emit('luh:tonkaCar', { stage: 'ride', at: at(ctx.p), ball: bat(D.b), speed: TONKA.speed, eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, b = D.b;
    if (ctx.phase !== 'ride' || D.out) return;
    if (!b || b.heldBy) { D.out = b?.heldBy === p ? 'caught' : 'gone'; ctx.next(); return; }
    const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y);
    if (d <= TONKA.reach && b.z <= TONKA.maxZ) { D.out = 'there'; ctx.next(); return; }
    // the car re-aims at the ball's floor spot every TONKA.every s (homing: it goes where the ball goes)
    if (now(ctx) - D.aimT >= TONKA.every) {
      D.aimT = now(ctx);
      leg(ctx, { x: b.x, y: b.y }, { speed: TONKA.speed, face: Math.atan2(b.y - p.pos.y, b.x - p.pos.x), plant: false });
    }
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), b = D.b;
    stopLeg(ctx, 'arrive'); release(ctx, 'arrive');
    pl.forms?.end?.(p, 'luh.tonka', 'arrive');
    let ok = !!p.ball;
    if (!ok && b && !b.heldBy && D.out === 'there') ok = !!pl.ball.transfer(b, p, 'recover')?.ok;
    ctx.emit('luh:tonkaCar', { stage: ok ? 'take' : 'whiff', at: at(p), ball: bat(b), eid: D.eid });
    return ok ? { ok: true, result: {} } : { ok: false, reason: D.out === 'gone' ? 'taken' : 'missed' };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened C: MOSH PIT
registerAbility({
  id: 'luh.moshPit', name: 'MOSH PIT', kind: 'awakened', cooldown: MOSH.cooldown, icon: ICONS.moshPit,
  ai: { cat: 'steal', risk: 0.2, dist: MOSH.r },
  desc: 'Without the ball: a dome of pressure round you. An opponent still holding the ball inside it after 4 seconds loses it - it flies to your hands. Pass it or get out.',
  requires: { awakened: true },
  target: { kind: 'none' },
  phases: [['wind', MOSH.wind], ['fuse', MOSH.fuse], ['pull', MOSH.maxT], ['done', 0.02]],
  commitAt: 'wind', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['dead'],
  overlap: true,
  whiff: 'full',
  copy: { ok: false, why: 'an awakened move tied to Luh\'s Awakening' },
  check(ctx) {
    if (!playOf(ctx.layer)) return NEED_PLAY;
    return moshOk(ctx.p);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data;
    D.eid = eidOf(ctx, 'moshPit');
    ctx.emit('luh:moshPit', { stage: 'wind', at: at(p), r: MOSH.r, eid: D.eid });
  },
  enter: {
    fuse(ctx) {
      const p = ctx.p, D = ctx.data;
      D.c = { x: p.pos.x, y: p.pos.y };
      const q = moshHolder(p, ctx.engine, D.c);
      ctx.emit('luh:moshPit', { stage: 'open', at: { ...D.c, z: 0 }, r: MOSH.r, fuse: MOSH.fuse, holder: q, holderAt: q ? at(q) : null, toast: MOSH.toastStart, eid: D.eid });
    },
  },
  step(ctx) {
    const D = ctx.data;
    // each second of the fuse: a beat of the dome (the presentation's countdown; nothing is decided here)
    if (ctx.phase === 'fuse' && D.c) {
      const k = Math.floor((now(ctx) - (D.tf ?? (D.tf = now(ctx)))) + 1e-9);
      if (k > (D.beat ?? 0) && k < MOSH.fuse) { D.beat = k; ctx.emit('luh:moshPit', { stage: 'beat', at: { ...D.c, z: 0 }, n: MOSH.fuse - k, holder: moshHolder(ctx.p, ctx.engine, D.c), eid: D.eid }); }
    }
    pullPhase(ctx, { speed: MOSH.speed, reach: MOSH.reach, type: 'luh:moshPit' });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    const q = D.c ? moshHolder(p, E, D.c) : null;
    if (!q || p.ball) { ctx.emit('luh:moshPit', { stage: 'clear', at: { ...D.c, z: 0 }, r: MOSH.r, eid: D.eid }); return { ok: false, reason: 'countered', end: true }; }
    if (!guardOpen(pl, q, 'luh.moshPit', p) || pl.protect?.has?.(q, PROT.BALL)) { ctx.emit('luh:moshPit', { stage: 'clear', at: { ...D.c, z: 0 }, r: MOSH.r, why: 'protected', eid: D.eid }); return { ok: false, reason: 'protected', end: true }; }
    // the ball torn out of his hands toward LUH (ball.loose), then pulled the rest of the way (the 'pull' phase)
    const h = { x: p.pos.x - q.pos.x, y: p.pos.y - q.pos.y }, l = Math.hypot(h.x, h.y) || 1;
    const r = pl.ball.loose(q, { by: p, why: 'deflect', vel: { vx: (h.x / l) * MOSH.speed * 0.5, vy: (h.y / l) * MOSH.speed * 0.5, vz: 6 } });
    if (!r?.ok) { ctx.emit('luh:moshPit', { stage: 'clear', at: { ...D.c, z: 0 }, r: MOSH.r, why: r?.reason || 'refused', eid: D.eid }); return { ok: false, reason: r?.reason || 'refused', end: true }; }
    D.b = r.ball;
    ctx.emit('luh:moshPit', { stage: 'rip', at: at(p), victim: q, victimAt: at(q), ball: bat(D.b), eid: D.eid });
    return { ok: true, result: { victim: q.name } };
  },
});

// ================================================================ awakened B: BELL
registerAbility({
  id: 'luh.bell', name: 'BELL', kind: 'awakened', cooldown: BELL.cooldown, icon: ICONS.bell,
  ai: { cat: 'score', risk: 0.15, dist: BELL.maxD },
  desc: 'With the ball, close enough to the rim: the bell rings - every defender near you is stunned - and you fly in for the slam. Worth 3.',
  requires: { awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['ring', BELL.ring], ['slam', 2.8]],
  commitAt: 'ring', resolveAt: { phase: 'slam', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: false, why: 'an awakened set piece tied to Luh\'s Awakening' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    return bellOk(p, ctx.engine) || slotBusy(ctx);
  },
  start(ctx) {
    globalCooldown(ctx, GCD.dur);
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'bell'); D.hoop = E.attackHoop(p);
    occupy(ctx, [['ring', BELL.ring]], { protect: DRIB(['ring']), move: 'locked' });
    pl.protect.open(p, PROT.CINE, { dur: BELL.ring, source: ctx.ab.id });
    const c = rimOf(D.hoop);
    p.vel.x = 0; p.vel.y = 0; faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
    ctx.emit('luh:bell', { stage: 'ring', at: at(p), hoop: c, dur: BELL.ring, r: BELL.r, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    release(ctx, 'toll');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    // the toll: every defender inside the ring's reach stunned (guarded), pushed a step away
    const victims = [];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > BELL.r || !guardOpen(pl, q, 'luh.bell', p)) continue;
      if (E.stun(q, BELL.stun, { by: p, source: ctx.ab.id, name: 'BELL' })) {
        victims.push(q);
        const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, l = Math.hypot(dx, dy) || 1;
        q.vel.x += (dx / l) * BELL.push; q.vel.y += (dy / l) * BELL.push;
      }
    }
    ctx.emit('luh:bell', { stage: 'toll', at: at(p), r: BELL.r, victims, victimsAt: victims.map(at), eid: D.eid });
    // the slam: its own scoring transaction (3), bound to the dunk's ball at the rim, registered once
    D.T = pl.score.open({ by: p, pts: BELL.pts, source: ctx.ab.id, kind: 'luh.bell', dur: 6 });
    on(ctx, FINISH_EV.RIM, (e) => {
      if (e.who !== p || D.bound || !e.ok || !e.rec || !D.T) return;
      D.bound = D.T.bindShot(e.rec, { pts: BELL.pts, onMiss: 'none' });
      ctx.emit('luh:bell', { stage: 'rim', at: at(p), hoop: rimOf(D.hoop), eid: D.eid });
    });
    on(ctx, EV.BLOCK, (e) => { if (e.shooter === p) ctx.emit('luh:bell', { stage: 'blocked', at: e.at || at(p), by: e.who, eid: D.eid }); });
    const T = D.T, eid = D.eid;
    const offA = ctx.bus.on('score:award', (e) => { if (e.T === T) { offA(); ctx.layer.bus.emit('luh:bell', { who: p, stage: 'score', at: at(p), points: e.pts, eid }); } });
    const offC = ctx.bus.on('score:cancel', (e) => { if (e.T === T) { offA(); offC(); } });
    ctx.onEnd(() => { if (T.state === 'open' && !D.bound) T.cancel('no slam'); if (T.state !== 'open') { offA(); offC(); } });
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: BELL.rise, hang: BELL.hang, args: { pose: 'dunkOneHigh' } });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.started = true; D.t1 = now(ctx);
    ctx.emit('luh:bell', { stage: 'takeoff', at: at(p), hoop: rimOf(D.hoop), eid: D.eid });
    return { ok: true, result: { stunned: victims.map((q) => q.name) } };
  },
  step(ctx) {
    const pl = playOf(ctx.layer), D = ctx.data;
    if (ctx.phase === 'slam' && D.started && !D.over && now(ctx) - D.t1 > 0.05 && !pl?.actions.is(ctx.p, ACT.DUNK)) { D.over = true; ctx.next(); }
  },
});

// ================================================================ T: Zone FLAWLESS
// Scoping (the card names no target; docs/research/bbz-styles4-luh.md): HIS steals go through an opponent's pump fake,
// HIS jumps block passes protected only from ordinary interceptions, HIS fakes ankle-break a defender who
// bites in front of him, HIS shot is faster. Two resolvers (installed once per play layer) read who wears it now.
export const FLAWLESS_STATUS = 'luh.flawless.body';
const WEARERS = new WeakMap();            // play -> Set of athletes whose FLAWLESS is up (sim state, set at start/end)
const COUNTER = 'luh.flawless';
const COUNTER_TABLE = { ordinary: true, enhanced: true, resistOrdinaryIntercept: true, protected: false, cinematic: false, uninterruptible: false };
const stealRun = (p) => p.play?.runs?.find((r) => r.id === ACT.STEAL && r.phases[r.i]?.[0] === 'active' && !r.data.result) || null;
const faking = (q) => !!q.play?.runs?.find((r) => r.id === ACT.PUMP_FAKE && !r.done && r.phases[r.i]?.[0] === 'fake');
function wearersOf(pl) { let s = WEARERS.get(pl); if (!s) { s = new Set(); WEARERS.set(pl, s); } return s; }
function installFlawless(pl) {
  if (!pl?.resolve?.register || WEARERS.has(pl)) return wearersOf(pl);
  const W = wearersOf(pl), E = pl.engine, A = () => pl.world.athletes;
  pl.pass?.registerCounter?.(COUNTER, COUNTER_TABLE);
  // a steal of his into a pump fake's i-frames: an ability-grade steal that pierces them (before the ordinary steal
  // refuses it: same distance, and 'luh.*' sorts before 'steal.*')
  pl.resolve.register('steal', 'luh.flawless.fake', () => {
    if (!W.size) return null;
    const q = pl.holder?.();
    if (!q || !faking(q)) return null;
    const out = [];
    for (const p of A()) {
      if (!W.has(p) || p.ball || E.sameTeam(p, q)) continue;
      const run = stealRun(p);
      if (!run) continue;
      const g = pl.steal?.hitbox?.(p, q, run.data.ang);
      if (!g?.hit) continue;
      out.push({ by: p, target: q, d: g.d, kind: 'flawlessFake', apply: () => {
        if (run.done || run.data.result || !q.ball || !faking(q)) return false;
        const r = pl.steal.resolveAbility(p, q, { pierce: [PROT_KIND.IFRAME] });
        if (!r?.ok) return false;
        run.data.result = 'steal';
        pl.actions.end(p, 'stole', ACT.STEAL);
        pl.layer.bus.emit('luh:flawless', { who: p, stage: 'fakeSteal', at: at(p), victim: q, victimAt: at(q) });
        return { result: 'steal' };
      } });
    }
    return out.length ? out : null;
  });
  // his jump into the lane blocks a pass protected only from ordinary interceptions (the counter's table; in B:Z a
// pass is intercepted by jumping into it - parity pass.intercept 'jump')
  pl.resolve.register('intercept', 'luh.flawless.pass', (play, h) => {
    if (!W.size || !E.isLive()) return null;
    const F = pl.ball.flight?.();
    if (!F || F.done || !F.protect?.has?.(PROT.INTERCEPT)) return null;
    const out = [];
    for (const p of A()) {
      if (!W.has(p)) continue;
      const c = pl.pass?.interceptRule?.(p, F, { counter: COUNTER, h });
      if (!c) continue;
      const apply = c.apply;
      out.push({ ...c, kind: 'flawlessPass', apply: () => { const r = apply(); if (r) pl.layer.bus.emit('luh:flawless', { who: p, stage: 'passBlock', at: at(p), from: F.by }); return r; } });
    }
    return out.length ? out : null;
  });
  return W;
}
// his fake, while it sells: one defender in front who bites (in the air, or reaching in) falls - once per fake
function fakeAnkle(L, p, s) {
  const pl = playOf(L), E = L.engine;
  if (!pl || !faking(p) || !p.ball) { s.fakeDone = false; return; }
  if (s.fakeDone) return;
  const f = p.facing || 0;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > FLAWLESS.ankleR) continue;
    if (Math.abs(angDiff(Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x), f)) > FLAWLESS.ankleCone) continue;
    const bit = q.grounded === false || (q.z || 0) > 0.3 || !!q.play?.runs?.some((r) => !r.done && (r.id === ACT.STEAL || r.id === ACT.JUMP));
    if (!bit) continue;
    const dir = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    const r = pl.ankle?.trigger?.(q, p, { cause: CAUSE.ABILITY_ANKLE, down: FLAWLESS.ankleDown, dir, source: 'luh.flawless' });
    if (r?.ok) { s.fakeDone = true; L.bus.emit('luh:flawless', { who: p, stage: 'ankle', at: at(p), victim: q, victimAt: at(q), dir }); return; }
  }
}
registerZone({
  id: 'luh.flawless', name: 'FLAWLESS', style: ID, dur: FLAWLESS.dur,
  blurb: 'Pump fakes become stealable, some unblockable passes become blockable, your fakes ankle-break, your shot is quicker.',
  components: [
    { id: 'shot', kind: 'general', tag: 'offense', text: 'Your shooting speed increases' },
    { id: 'fakeSteal', kind: 'general', tag: 'defense', text: 'Your steals go through an opponent\'s pump fake' },
    { id: 'passBlock', kind: 'general', tag: 'defense', text: 'Your jumps block passes protected only from ordinary interceptions' },
    { id: 'fakeAnkle', kind: 'general', tag: 'offense', text: 'Your pump fakes ankle-break a defender who bites' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer;
    ctx.apply(p, { id: FLAWLESS_STATUS, name: 'FLAWLESS', cat: 'buff', family: 'luh.flawless', source: 'luh.flawless', by: p, dur: ctx.left,
      caps: { 'pp.shoot.prep': { mul: FLAWLESS.shotPrep }, 'pp.shoot.release': { mul: FLAWLESS.shotRise } },
      step: (s, q) => fakeAnkle(L, q, s) });
    refreshMods(pl, p);
    if (pl) installFlawless(pl).add(p);
    const offs = [L.bus.on(EV.FAKE, (e) => { if (e.who === p) L.bus.emit('luh:flawless', { who: p, stage: 'fake', at: at(p) }); }),
      L.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p) L.bus.emit('luh:flawless', { who: p, stage: 'release', at: at(p) }); })];
    ctx.data.offs = offs;
    ctx.emit('luh:flawless', { stage: 'on', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    for (const o of ctx.data.offs || []) o();
    ctx.data.offs = null;
    ctx.layer.status.remove(p, FLAWLESS_STATUS, 'zone end');
    if (pl) wearersOf(pl).delete(p);
    refreshMods(pl, p);
    ctx.emit('luh:flawless', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'LUH', title: 'The Money', rarity: 'limited', limited: true,
  desc: 'If you see the money, that\'s ME (Basketball: Zero, LUH). Heavy bass, a ball that always comes back, a car and a bell.',
  blurb: 'Rhythm Dribble into the Fadeaway, Sound Attraction, Back 2 Me, Tonka Car; awakened Mosh Pit and the Bell slam.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'luh.rhythmDribble', offBall: 'luh.soundAttraction' }, a2: { onBall: 'luh.back2Me', offBall: 'luh.tonkaCar' } },
  moves: [['C', 'RHYTHM DRIBBLE (with the ball) -> FADEAWAY'], ['C', 'SOUND ATTRACTION (without)'], ['V', 'BACK 2 ME (with the ball) -> press again: it comes back'],
    ['V', 'TONKA CAR (without)'], ['G', AWAKEN.name], ['C', 'MOSH PIT (awakened, without the ball)'], ['B', 'BELL (awakened, with the ball)'], ['T', 'FLAWLESS']],
  zoneInfo: [{ id: 'luh.flawless', name: 'FLAWLESS', blurb: 'Fakes stealable and ankle-breaking, some passes blockable, a quicker shot.' }],
  zones: ['luh.flawless'],
  awakening: {
    id: 'luh.awaken', name: AWAKEN.name, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'luh.moshPit', a2: { onBall: 'luh.back2Me', offBall: 'luh.tonkaCar' }, a3: 'luh.bell' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('luh:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('luh:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
});
registerLiveScript(LIVE, [AWAKEN.cine]);

export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js')]);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI, CAR };
