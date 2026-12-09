// FLASH - the Lightning Dribbler (directive s.9; docs/anime/flash.md). Gameplay only: registers the Style, its
// abilities and its Zone on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation
// (fx.js, sfx.js, cine.js) on the page.
//
//   C  flash.dash        a velocity dash any way you point, with or without the ball (engine.drive in segments:
//                        compression, acceleration, burst, deceleration, foot plant); slips through bodies on the burst
//   V  flash.quickstep   contextual: left / right crossover (the dribble engine's own move off an arrow press), back
//                        dribble (retreat), diagonal burst (hesitation then go), near-rim Eurostep into the engine's layup;
//                        eligible defenders in front go down (engine.knockdown) or wobble (engine.stun)
//   C* flash.shoot       SHOOT! (awakened follow-up of a Dash that ends near the 3-point line): a lateral reposition by
//                        whole-body blinks, then a shot with no release error (engine.launchExact, still blockable)
//   B  flash.alreadyWon  I HAVE ALREADY WON (awakened, once per Awakening): a zigzag of blinks behind the carrier, a
//                        delayed strike that knocks the ball loose (engine.knockLoose), a recovery dash to it
//   G  I AM SPEED        the Awakening (30 s; energized movement; unlocks the two above)
//   T  flash.speedDribble SPEED DRIBBLE: dribble moves push off and travel farther, faster with the ball
//
// Presentation hooks: every ability emits 'flash:*' bus events with the exact positions (fx.js draws from them);
// gameplay never waits for or reads them.
// With the play layer on (directive 07; play.js) the same abilities use the shared interfaces: the action slot,
// play.move.dash / blink, play.dribble.evade, play.shoot.begin, play.finish, play.steal.resolveAbility and play.ankle,
// with declared protection windows. With it off, nothing below changes.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ID, PALETTE, PASSIVE, DASH, QUICK, SHOOT, WON, AWAKEN, ZONE, FORCE, PLAY } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { ACT, CAUSE } from '../../play/contracts.js';
import { unit, fwdOf, rgtOf, rot, wrap, angleBetween, threeLineDist, inHalfOf, pressArrow, eligibleDefenders, nearestOpp } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const MOVE_NAMES = ['crossover', 'betweenLegs', 'behindBack', 'inout', 'retreat', 'spin', 'hesitation'];
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));

// ---------------------------------------------------------------- shared pieces
// slip through bodies while it runs (directive: "Phasing past a defender during a dash"), except an opponent holding a
// status of a solid category (a LOCK field holder stands his ground). The rule stays on until no body overlaps ours.
function phaseOn(ctx) {
  if (!DASH.phase || ctx.data.phaseOff) return;
  const p = ctx.p, E = ctx.engine, st = ctx.status;
  const solid = (q) => !E.sameTeam(p, q) && (q.anime?.statuses || []).some((s) => DASH.solidVs.includes(s.cat));
  ctx.data.phaseOff = E.addBodyPairFilter((a, b) => {
    if (a !== p && b !== p) return undefined;
    const q = a === p ? b : a;
    return !q || solid(q) || st.noControl(p) ? undefined : false;
  });
  ctx.onEnd(() => { ctx.data.phaseOff?.(); ctx.data.phaseOff = null; });
}
function phaseOffWhenClear(ctx) {
  if (!ctx.data.phaseOff) return;
  const p = ctx.p;
  for (const q of ctx.world.athletes) if (q !== p && Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) < 1.9) return;
  ctx.data.phaseOff(); ctx.data.phaseOff = null;
}
// one drive segment (each replaces the last; a stop at the legal edge ends the movement for the whole run)
function segment(ctx, dir, speed, dur) {
  if (ctx.data.edge) return null;
  const onEnd = (why) => { if (why === 'edge') ctx.data.edge = true; };
  const pl = playOf(ctx.layer);
  // (play layer: play.move.dash - the same drive, plus the slot's facing and steady footing; the ball palmed)
  const r = pl ? pl.move.dash(ctx.p, { dir, speed, dur: dur + 0.05, ball: 'carry', act: slotId(ctx.ab.id), onEnd }) : ctx.engine.drive(ctx.p, { dir, speed, dur: dur + 0.05, onEnd });
  ctx.data.drive = r.ok ? r.handle : null;
  if (!r.ok) ctx.data.driveFail = r.reason;
  return ctx.data.drive;
}
function stopDrive(ctx, why = 'phase') { if (ctx.data.drive && !ctx.data.drive.done) ctx.data.drive.stop(why); ctx.data.drive = null; }
const at = (p) => ({ x: p.pos.x, y: p.pos.y });

// ---------------------------------------------------------------- C: Dash
registerAbility({
  id: 'flash.dash', name: 'DASH', kind: 'base', cooldown: DASH.cooldown, icon: ICONS.dash,
  ai: { cat: 'move', risk: 0.2, dist: Math.round(DASH.speed * (DASH.accel * DASH.accelK + DASH.burst + DASH.decel * DASH.decelK)) },
  desc: 'A lightning-fast dash any way you point, with or without the ball. Ends near the 3-point line while awakened: SHOOT!',
  requires: { ball: 'any', airborne: false },
  target: { kind: 'direction' },
  phases: [['prep', DASH.prep], ['accel', DASH.accel], ['burst', DASH.burst], ['decel', DASH.decel], ['plant', DASH.plant]],
  commitAt: 'accel', resolveAt: { phase: 'plant', at: 0 },
  cancelOn: ['stun', 'dead'],
  // directive 09 §16: free-direction movement - no opponent is ever needed (the direction target always exists); the
  // plant is the drive's cosmetic tail (the slot is given back there): the next ability may start at once
  freeFrom: 'plant',
  check(ctx) { const p = ctx.p; if (p.ball && moveBusy(p)) return 'busy'; return slotBusy(ctx); },
  start(ctx) {
    const d = unit(ctx.target.dir.x, ctx.target.dir.y);
    ctx.data.dir = d; ctx.data.from = at(ctx.p); ctx.data.ball = !!ctx.p.ball;
    // (play layer: the slot from the compression to the end of the deceleration; given back at the plant)
    occupy(ctx, [['prep', DASH.prep], ['accel', DASH.accel], ['burst', DASH.burst], ['decel', DASH.decel]], { protect: PLAY.dash.protect });
    ctx.emit('flash:dash', { stage: 'prep', dir: d, from: ctx.data.from, ball: ctx.data.ball });
  },
  enter: {
    accel(ctx) { phaseOn(ctx); segment(ctx, ctx.data.dir, DASH.speed * DASH.accelK, DASH.accel); ctx.emit('flash:dash', { stage: 'go', dir: ctx.data.dir, from: at(ctx.p) }); },
    burst(ctx) { segment(ctx, ctx.data.dir, DASH.speed, DASH.burst); ctx.emit('flash:dash', { stage: 'burst', dir: ctx.data.dir }); },
    decel(ctx) { segment(ctx, ctx.data.dir, DASH.speed * DASH.decelK, DASH.decel); ctx.data.ending = true; },
    plant(ctx) { stopDrive(ctx, 'plant'); release(ctx, 'plant'); ctx.emit('flash:dash', { stage: 'plant', dir: ctx.data.dir, to: at(ctx.p), edge: !!ctx.data.edge }); },
  },
  step(ctx) { if (playOf(ctx.layer)) crashCheck(ctx); if (ctx.data.ending) phaseOffWhenClear(ctx); },
  // the dash is over: SHOOT! opens when it ended near the 3-point line, awakened, with the ball (wiki RG-F)
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, h = E.attackHoop(p);
    const dist = Math.hypot(p.pos.x - ctx.data.from.x, p.pos.y - ctx.data.from.y);
    const near = !!h && threeLineDist(p.pos.x, p.pos.y, h) <= DASH.threeNear;
    const result = { dist, near, edge: !!ctx.data.edge };
    if ((ctx.originAwake ?? p.anime?.awaken.active) && p.ball && near && E.half(p) === 'attack') return { ok: true, result, followup: 'flash.shoot', followupWindow: DASH.shootWindow };
    return { ok: true, result };
  },
  end(ctx) { stopDrive(ctx, 'ability end'); },
});

// (play layer) the crash into LOCK's dome, settled: the field holder is solid (no phasing, DASH.solidVs), and the dash
// stops dead at his body instead of ramming it at 52 ft/s - nobody falls (B:Z shows no contact falls: parity
// contact.soften; the engine's contact at this speed would floor both even braced) and Flash keeps the ball (a carried
// ball is no block candidate). The dome's volume then judges what he does next (a shot, a dunk) like any block.
function crashCheck(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  if (D.crashed || !D.drive || D.drive.done) return;
  const v = p.vel, sp = Math.hypot(v.x, v.y);
  if (sp < 1) return;
  const ux = v.x / sp, uy = v.y / sp, look = PLAY.dash.crashGap + sp * PLAY.dash.crashLead;
  for (const q of ctx.world.athletes) {
    if (q === p || E.sameTeam(p, q) || !(q.anime?.statuses || []).some((st) => DASH.solidVs.includes(st.cat))) continue;
    const dx = q.pos.x - p.pos.x, dy = q.pos.y - p.pos.y, along = dx * ux + dy * uy, lat = Math.abs(dx * uy - dy * ux);
    if (along > 0 && along <= look && lat <= PLAY.dash.crashGap) {
      D.crashed = true; D.edge = true;
      stopDrive(ctx, 'crash');
      p.vel.x = 0; p.vel.y = 0;
      ctx.emit('flash:dash', { stage: 'crash', at: at(p), into: q });
      return;
    }
  }
}

// ---------------------------------------------------------------- V: Quickstep Drive
// the variant, from the stick (WASD) direction against the body's facing, the defender and the rim (spec 9.4)
export function chooseVariant(ctx, { useForce = true } = {}) {
  const p = ctx.p, E = ctx.engine, F = fwdOf(p.bodyFacing), R = rgtOf(p.bodyFacing), h = E.attackHoop(p);
  const d = ctx.intent?.dir, has = !!(d && (d.x || d.y)), S = has ? unit(d.x, d.y) : F;
  // dev: a forced variant (layer.dev.force(p, 'flash.quickstep.variant', 'left'...)); no draw unless one is queued
  if (useForce && ctx.layer.rng.pending(p, FORCE.variant)) return ctx.rngFor(FORCE.variant).next();
  // near the rim, attacking it: the Eurostep into a layup
  if (h) {
    const hd = Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
    if (hd <= QUICK.rimRange && hd >= QUICK.rimMin && angleBetween(S, { x: h.x - p.pos.x, y: h.y - p.pos.y }) <= QUICK.rimCone) return 'euro';
  }
  const ang = Math.atan2(S.x * R.x + S.y * R.y, S.x * F.x + S.y * F.y), a = Math.abs(ang), side = ang >= 0 ? 'right' : 'left';
  if (a >= QUICK.sideMax) return 'back';
  if (a >= QUICK.diagMax) return side;
  if (a >= QUICK.fwdMax) return side === 'right' ? 'burstRight' : 'burstLeft';
  // straight ahead: a defender in front -> cross away from his side; open floor -> burst to the off-hand side
  const n = nearestOpp(p, E);
  if (n && n.d <= QUICK.frontRange && angleBetween(F, { x: n.q.pos.x - p.pos.x, y: n.q.pos.y - p.pos.y }) <= QUICK.frontCone) {
    const lat = (n.q.pos.x - p.pos.x) * R.x + (n.q.pos.y - p.pos.y) * R.y;
    return lat > 0 ? 'left' : 'right';
  }
  const off = -(p.dr?.hand || 1);
  return off > 0 ? 'burstRight' : 'burstLeft';
}
const SIDE_OF = { left: -1, right: 1, burstLeft: -1, burstRight: 1, back: 0, euro: 0 };

registerAbility({
  id: 'flash.quickstep', name: 'QUICKSTEP DRIVE', kind: 'base', cooldown: QUICK.cooldown, icon: ICONS.quickstep,
  ai: { cat: 'move', risk: 0.3, dist: 9 },
  desc: 'A crossover, back dribble or burst that drops the defender who bites; near the rim, a Eurostep layup.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'direction' },
  phases: [['plant', QUICK.plant], ['cross', QUICK.cross], ['burst', QUICK.burst], ['decel', QUICK.decel], ['recover', QUICK.recover]],
  commitAt: 'plant', resolveAt: { phase: 'burst', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: { cooldown: 8 },
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    // (play layer: the slot must be free; there is no picked-up rule - the evasive dribble has its own charges, and
    // the Quickstep's is free)
    if (playOf(ctx.layer)) return slotBusy(ctx);
    // (a forced variant is only taken in start(): check() must not use it up)
    const forced = ctx.layer.rng.pending(p, FORCE.variant) > 0;
    if (!forced && p.pickedUp && chooseVariant(ctx, { useForce: false }) !== 'euro') return 'dribble used';
    return null;
  },
  start(ctx) {
    const p = ctx.p, v = chooseVariant(ctx), F = fwdOf(p.bodyFacing), R = rgtOf(p.bodyFacing), s = SIDE_OF[v] ?? 0;
    const side = { x: R.x * s, y: R.y * s };
    let dir = F;
    if (v === 'left' || v === 'right') dir = unit(F.x * Math.cos(QUICK.crossAngle) + side.x * Math.sin(QUICK.crossAngle), F.y * Math.cos(QUICK.crossAngle) + side.y * Math.sin(QUICK.crossAngle));
    else if (v === 'burstLeft' || v === 'burstRight') dir = unit(F.x * Math.cos(QUICK.burstAngle) + side.x * Math.sin(QUICK.burstAngle), F.y * Math.cos(QUICK.burstAngle) + side.y * Math.sin(QUICK.burstAngle));
    else if (v === 'back') {
      // straight away, bent away from the nearest defender's side
      const n = nearestOpp(p, ctx.engine), lat = n ? (n.q.pos.x - p.pos.x) * R.x + (n.q.pos.y - p.pos.y) * R.y : 0;
      dir = rot({ x: -F.x, y: -F.y }, lat > 0 ? QUICK.backAngle : -QUICK.backAngle);
    }
    Object.assign(ctx.data, { variant: v, side, sideSign: s, dir, F, from: at(p), hand0: p.dr?.hand ?? 1, move: null, entry: null, victims: [] });
    // the plant foot: the one away from where you go (plant left to go right)
    ctx.data.foot = s > 0 ? -1 : s < 0 ? 1 : (p.dr?.hand ?? 1);
    // (play layer: the slot for the plant only; the move itself is the universal evasive dribble, which runs alongside)
    occupy(ctx, [['plant', QUICK.plant]], { protect: PLAY.quick.protect, move: 'locked' });
  },
  enter: {
    plant(ctx) {
      const p = ctx.p, D = ctx.data, v = D.variant;
      if (playOf(ctx.layer)) {
        if (v === 'back') D.marks = eligibleDefenders(p, ctx.engine, ctx.status, { R: QUICK.ankleR, cone: QUICK.ankleCone, facing: QUICK.ankleFacing, read: Infinity, max: QUICK.maxVictims }).map((x) => x.q);
        ctx.emit('flash:qs', { stage: 'plant', variant: v, side: D.side, dir: D.dir, foot: D.foot, at: at(p) });
        return;
      }
      // the dribble engine's own move, off the arrow a player would press ("the ball goes where you point"):
      // a cross toward the new side (crossover / between the legs / behind the back toward the off hand, an
      // in-and-out toward the ball hand), straight back for the back dribble, ahead for the burst's hesitation
      if (v === 'left' || v === 'right') D.entry = pressArrow(ctx.engine, p, unit(D.F.x * 0.34 + D.side.x * 0.94, D.F.y * 0.34 + D.side.y * 0.94));
      else if (v === 'back') D.entry = pressArrow(ctx.engine, p, { x: -D.F.x, y: -D.F.y });
      else if (v === 'burstLeft' || v === 'burstRight') D.entry = pressArrow(ctx.engine, p, D.F);
      // the back dribble's mark is whoever was pressing him when he threatened forward (the retreat opens the gap
      // before the burst, so he is judged here)
      if (v === 'back') D.marks = eligibleDefenders(p, ctx.engine, ctx.status, { R: QUICK.ankleR, cone: QUICK.ankleCone, facing: QUICK.ankleFacing, read: Infinity, max: QUICK.maxVictims }).map((x) => x.q);
      ctx.emit('flash:qs', { stage: 'plant', variant: v, side: D.side, dir: D.dir, foot: D.foot, at: at(p) });
    },
    cross(ctx) {
      const p = ctx.p, D = ctx.data;
      if (playOf(ctx.layer)) return qsCrossPlay(ctx);
      if (D.variant === 'euro') {
        // the attack step toward the rim, then the gather (the engine's own finish takes it from there)
        const h = ctx.engine.attackHoop(p), toH = unit(h.x - p.pos.x, h.y - p.pos.y), hd = Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
        // (still moving when the shot is asked for at the burst: the gather is a running one, so the engine's finish
        // can read the Eurostep arrow - a standing gather is a power layup)
        // the speed that leaves him, when the shot is asked for, as far out as a running gather needs (the engine's
        // driveRead projects ~QUICK.gatherLead s of travel to the release; closer than that it is a jump stop)
        const T = QUICK.cross + 0.02, v = (hd - QUICK.gatherPad) / (T + 0.05 + QUICK.gatherLead);
        segment(ctx, toH, Math.max(QUICK.attackMin, Math.min(QUICK.attackSpeed, v)), T);
        D.dir = toH;
      }
      ctx.emit('flash:qs', { stage: 'cross', variant: D.variant, side: D.side, dir: D.dir, at: at(p), hand: p.dr?.hand ?? 1 });
    },
    burst(ctx) {
      const D = ctx.data, v = D.variant;
      if (v === 'euro') return;                            // (the attack step runs out by itself, into the gather)
      if (playOf(ctx.layer)) { ctx.emit('flash:qs', { stage: 'burst', variant: v, side: D.side, dir: D.dir, at: at(ctx.p) }); return; }
      phaseOn(ctx);
      segment(ctx, D.dir, v === 'back' ? QUICK.backSpeed : QUICK.speed, QUICK.burst);
      ctx.emit('flash:qs', { stage: 'burst', variant: v, side: D.side, dir: D.dir, at: at(ctx.p) });
    },
    decel(ctx) {
      const D = ctx.data;
      // (play layer: the move is the universal evasive dribble, already resolved at the burst; decel and recover only
      // watch it - the next ability may start: directive 09 §16.6. A Eurostep stays held until its finish is pressed)
      if (playOf(ctx.layer) && D.variant !== 'euro') ctx.free();
      if (D.variant === 'euro' || playOf(ctx.layer)) return;
      segment(ctx, D.dir, (D.variant === 'back' ? QUICK.backSpeed : QUICK.speed) * QUICK.decelK, QUICK.decel);
      D.ending = true;
    },
    recover(ctx) { if (ctx.data.variant !== 'euro') stopDrive(ctx, 'plant'); ctx.emit('flash:qs', { stage: 'recover', variant: ctx.data.variant, at: at(ctx.p) }); },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data;
    if (playOf(ctx.layer)) { qsStepPlay(ctx); return; }
    // which move the dribble engine made of the press (for the record, the doc and the tests)
    if (D.entry && !D.move && ctx.t <= QUICK.dribbleWait && p.move?.dribble && p.move.plan?.entry === D.entry) { D.move = p.move.name; ctx.emit('flash:qs', { stage: 'move', move: D.move, variant: D.variant, at: at(p) }); }
    if (D.ending) phaseOffWhenClear(ctx);
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, v = D.variant;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const pl = playOf(ctx.layer);
    if (pl && D.evadeFail) return { ok: false, reason: D.evadeFail };
    if (pl && v === 'euro') return { ok: true, result: { variant: v, play: true, dist: D.evadeDist } };
    if (v === 'euro') {
      const h = E.attackHoop(p), hd = h ? Math.hypot(h.x - p.pos.x, h.y - p.pos.y) : Infinity;
      if (hd > QUICK.rimRange + 3) return { ok: false, reason: 'too far' };
      // the engine's own shot (release error, blocks, the finish selection) and a side arrow during the gather: the
      // engine's Eurostep (shoot/finish.js readArrow), away from the nearest defender (or toward the stick)
      if (!E.shoot(p)) return { ok: false, reason: 'no shot' };
      const T = Math.hypot(p.vel.x, p.vel.y) > 1 ? unit(p.vel.x, p.vel.y) : D.dir, Rt = { x: -T.y, y: T.x };
      const d = ctx.intent?.dir, n = nearestOpp(p, E);
      let s = d && (d.x || d.y) ? Math.sign(d.x * Rt.x + d.y * Rt.y) : 0;
      if (!s) s = n ? -Math.sign((n.q.pos.x - p.pos.x) * Rt.x + (n.q.pos.y - p.pos.y) * Rt.y) || 1 : 1;
      pressArrow(E, p, { x: Rt.x * s, y: Rt.y * s });
      D.euroSide = s;
      ctx.emit('flash:qs', { stage: 'euro', variant: v, side: { x: Rt.x * s, y: Rt.y * s }, dir: T, at: at(p) });
      return { ok: true, result: { variant: v, euroSide: s, move: D.move } };
    }
    // the defender reaction: only who was guarding, in front, close, and fooled (spec 9.4)
    const opts = { R: QUICK.ankleR, cone: QUICK.ankleCone, facing: QUICK.ankleFacing, read: QUICK.ankleRead, max: QUICK.maxVictims, side: D.sideSign ? D.side : null };
    const victims = [];
    const list = v === 'back' || pl
      ? (D.marks || []).filter((q) => E.inPlay(q) && !q.down && !q.ball && !ctx.status.noControl(q) && Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) <= QUICK.ankleR + 6).map((q) => ({ q, d: Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) }))
      : eligibleDefenders(p, E, ctx.status, opts);
    for (const { q, d } of list) {
      let kind = 'ankle';
      if (v === 'back') kind = 'off';
      else if (v === 'burstLeft' || v === 'burstRight') {
        // a straight blow-by drops only a defender already leaning the wrong way; anyone else wobbles
        const wrong = -(q.vel.x * D.side.x + q.vel.y * D.side.y);
        kind = wrong >= QUICK.leanV ? 'ankle' : 'off';
      }
      let s = null;
      if (kind === 'ankle') {
        const dur = lerp(QUICK.ankleMax[0], QUICK.ankleMax[1], d / QUICK.ankleR);
        // he bit on the old line: he goes down that way
        const fall = D.sideSign ? { x: -D.side.x + D.F.x * 0.3, y: -D.side.y + D.F.y * 0.3 } : { x: D.F.x, y: D.F.y };
        // (play layer: the universal ankle break, cause abilityAnkle - immunity and re-stacking by its rules)
        if (pl) { const a = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir: fall, source: ctx.ab.id }); s = a.ok ? a : null; }
        else s = E.knockdown(q, dur, fall, { by: p, source: ctx.ab.id, name: 'ANKLES' });
        victims.push({ who: q, kind, dur, resisted: !s });
      } else {
        const dur = v === 'back' ? QUICK.offBalance : QUICK.offBalance * 0.8;
        s = E.stun(q, dur, { by: p, source: ctx.ab.id, name: 'OFF BALANCE' });
        victims.push({ who: q, kind, dur, resisted: !s });
      }
      if (!s) ctx.emit('flash:resist', { victim: q, kind });
    }
    D.victims = victims;
    return { ok: true, result: { variant: v, move: D.move, victims: victims.map((x) => ({ name: x.who.name, kind: x.kind, dur: x.dur, resisted: x.resisted })) } };
  },
  end(ctx) { stopDrive(ctx, 'ability end'); if (playOf(ctx.layer) && ctx.data.variant === 'euro' && !ctx.data.finPressed) euroFinish(ctx); },
});
// the Quickstep through the play layer: the universal evasive dribble (free: the ability pays no charge) in the
// variant's direction and distance; the Eurostep's dribble ends at the rim and the universal finish follows
function qsCrossPlay(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), v = D.variant;
  release(ctx, 'cross');
  let dir = D.dir, dist = PLAY.quick.dist[v] ?? 9;
  if (v === 'euro') {
    const h = ctx.engine.attackHoop(p), hd = Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
    dir = unit(h.x - p.pos.x, h.y - p.pos.y);
    dist = Math.max(0, Math.min(PLAY.quick.euroMax, hd - PLAY.quick.euroTo));
    D.dir = dir;
  } else {
    phaseOn(ctx);
    // who bit: judged as the move starts (by the resolve the burst has already carried him past)
    if (v !== 'back') D.marks = eligibleDefenders(p, ctx.engine, ctx.status, { R: QUICK.ankleR, cone: QUICK.ankleCone, facing: QUICK.ankleFacing, read: QUICK.ankleRead, max: QUICK.maxVictims, side: D.sideSign ? D.side : null }).map((x) => x.q);
  }
  const r = pl.dribble.evade(p, { dir, free: true, dist });
  D.evade = r; D.evadeDist = dist;
  if (!r.ok && !r.buffered) D.evadeFail = r.reason || 'busy';
  ctx.emit('flash:qs', { stage: 'cross', variant: v, side: D.side, dir, at: at(p), hand: p.dr?.hand ?? 1, play: true });
}
function qsStepPlay(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (D.variant === 'euro') {
    const B = pl.dribble.burst(p);
    if (D.evade?.ok && !D.finPressed && (!B || B.planted)) euroFinish(ctx);
  } else if (ctx.phase === 'decel' || ctx.phase === 'recover') phaseOffWhenClear(ctx);
}
// the Eurostep's finish: Space with the ball where the dribble left him (layup inside layup.maxD, dunk to dunk.maxD)
function euroFinish(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  D.finPressed = true;
  if (!p.ball || !pl) return;
  const k = pl.finish.kind(p);
  if (k !== 'layup' && k !== 'dunk') { D.finish = { ok: false, reason: 'too far' }; return; }
  D.finish = pl.input.press(p, k === 'dunk' ? ACT.DUNK : ACT.LAYUP, {});
  ctx.emit('flash:qs', { stage: 'euro', variant: 'euro', dir: D.dir, at: at(p), finish: k, ok: !!(D.finish.ok || D.finish.buffered) });
}

// ---------------------------------------------------------------- C*: SHOOT! (awakened follow-up of Dash)
registerAbility({
  id: 'flash.shoot', name: 'SHOOT!', kind: 'followup', cooldown: SHOOT.cooldown, icon: ICONS.shoot,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'After a Dash near the 3-point line (awakened): a flash to the right and a shot with no release error. Blockable.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'opposingBasket' },
  phases: [['spark', SHOOT.spark], ['zip', SHOOT.zip], ['set', SHOOT.set], ['shot', 0.05]],
  commitAt: 'spark', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p, E = ctx.engine, h = ctx.target.hoop;
    if (moveBusy(p)) return 'busy';
    if (E.half(p) !== 'attack') return 'wrong half';
    if (Math.hypot(h.x - p.pos.x, h.y - p.pos.y) > SHOOT.range) return 'too far';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, E = ctx.engine, h = ctx.target.hoop;
    const face = Math.atan2(h.y - p.pos.y, h.x - p.pos.x), R = rgtOf(face);
    let side = SHOOT.side;
    if (ctx.layer.rng.pending(p, FORCE.side)) side = ctx.rngFor(FORCE.side).next();
    let s = side === 'left' ? -1 : 1;
    if (side === 'open') { const n = nearestOpp(p, E); s = n ? -Math.sign((n.q.pos.x - p.pos.x) * R.x + (n.q.pos.y - p.pos.y) * R.y) || 1 : 1; }
    const dest = (k) => E.clampToBounds(p.pos.x + R.x * k * SHOOT.dist, p.pos.y + R.y * k * SHOOT.dist, 1.2);
    let D = dest(s), flipped = false;
    // the sideline leaves no room that way: the other way (an adaptation, documented)
    if (Math.hypot(D.x - p.pos.x, D.y - p.pos.y) < SHOOT.minDist) { s = -s; D = dest(s); flipped = true; }
    Object.assign(ctx.data, { from: at(p), dest: D, s, flipped, face, hops: 0, path: [at(p)] });
    // (play layer: the slot for the reposition; given back as the shot starts - the universal shot takes it)
    occupy(ctx, [['spark', SHOOT.spark], ['zip', SHOOT.zip], ['set', SHOOT.set]], { protect: PLAY.shoot.protect, move: 'locked' });
  },
  enter: {
    spark(ctx) { ctx.emit('flash:shoot', { stage: 'spark', from: ctx.data.from, dest: ctx.data.dest, side: ctx.data.s }); },
    set(ctx) {
      const p = ctx.p, h = ctx.target.hoop, pl = playOf(ctx.layer);
      const face = Math.atan2(h.y - ctx.data.dest.y, h.x - ctx.data.dest.x);
      if (pl) pl.move.blink(p, { x: ctx.data.dest.x, y: ctx.data.dest.y, margin: 1.2, stop: true, face });
      else ctx.engine.blink(p, ctx.data.dest.x, ctx.data.dest.y, { margin: 1.2, stop: true, face });
      ctx.emit('flash:shoot', { stage: 'arrive', from: ctx.data.from, to: at(p), path: ctx.data.path.concat([at(p)]) });
    },
  },
  // the lateral streak: whole-body blinks (collision at every step, the ball carried along), never a pop
  step(ctx) {
    if (ctx.phase !== 'zip') return;
    const D = ctx.data, n = SHOOT.zipSteps, want = Math.min(n - 1, Math.floor((ctx.phaseT / SHOOT.zip) * n + 1e-6));
    while (D.hops < want) {
      D.hops++;
      const k = D.hops / n, x = D.from.x + (D.dest.x - D.from.x) * k, y = D.from.y + (D.dest.y - D.from.y) * k;
      const pl = playOf(ctx.layer);
      if (pl) pl.move.blink(ctx.p, { x, y, margin: 1.2, face: D.face, vel: { x: 0, y: 0 } });
      else ctx.engine.blink(ctx.p, x, y, { margin: 1.2, face: D.face, vel: { x: 0, y: 0 } });
      D.path.push(at(ctx.p));
      ctx.emit('flash:shoot', { stage: 'hop', at: at(ctx.p), k });
    }
  },
  resolve(ctx) {
    const pl = playOf(ctx.layer);
    if (pl) return shootPlay(ctx, pl);
    const p = ctx.p, r = ctx.engine.launchExact(p, ctx.target.hoop, { timeout: SHOOT.timeout });
    if (!r.ok) return { ok: false, reason: r.reason };
    ctx.emit('flash:shoot', { stage: 'shot', at: at(p) });
    return { ok: true, end: true, result: { from: ctx.data.from, to: at(p), side: ctx.data.s, flipped: ctx.data.flipped } };
  },
});

// SHOOT! through the play layer: the universal shot (hold, aimed at the rim; blockable in its rise like any shot), made
// certain for this one shot by a short status of pp caps on the universal keys (range.three covers the distance, the
// whole aim error forgiven): no release error, no deep-range roll
export const SURE_STATUS = 'flash.shoot.sure';
function shootPlay(ctx, pl) {
  const p = ctx.p, h = ctx.target.hoop, c = h.rimCenter ? h.rimCenter() : h;
  release(ctx, 'shot');
  const D = Math.hypot(c.x - p.pos.x, c.y - p.pos.y), three = pl.P('shoot.range.three');
  const mul = Math.min(3, Math.max(1, (D + 1) / three));
  ctx.apply(p, { id: SURE_STATUS, name: 'SHOOT!', cat: 'buff', family: SURE_STATUS, show: false, dur: PLAY.shoot.sureDur, caps: { 'pp.shoot.range.three': { mul }, 'pp.shoot.range.max': { mul }, 'pp.shoot.aimAssist': { add: PLAY.shoot.sureAssist } } });
  const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
  if (!r.ok && !r.buffered) { ctx.layer.status.remove(p, SURE_STATUS, 'refused'); return { ok: false, reason: r.reason || 'busy' }; }
  ctx.emit('flash:shoot', { stage: 'shot', at: at(p), play: true });
  return { ok: true, end: true, result: { from: ctx.data.from, to: at(p), side: ctx.data.s, flipped: ctx.data.flipped, D: +D.toFixed(1) } };
}

// ---------------------------------------------------------------- B: I HAVE ALREADY WON (awakened, once per Awakening)
// `uses: 1` (wiki RG-F), paid at the commit; the awakening has `endOnSpent: false` so I AM SPEED goes on after the steal
// (spec 9.7 "Recovery"); each Awakening gives the use back.
function wonCheck(ctx) {
  const p = ctx.p, E = ctx.engine, q = ctx.target?.who;
  if (!q) return 'no carrier';
  if (!q.grounded) return 'in air';                       // wiki (GS): "can't steal ball mid-air anymore"
  if (q.move?.shot) return 'shooting';
  const pl = playOf(ctx.layer);
  if (pl && [ACT.SHOOT, ACT.LAYUP, ACT.DUNK].some((a) => pl.actions.is(q, a))) return 'shooting';
  const hq = E.attackHoop(q);                             // the hoop Flash defends = the one the carrier attacks
  if (!hq || !inHalfOf(q.pos.x, hq)) return 'not your half';   // wiki (RG-F, GS): own half only
  if (!inHalfOf(p.pos.x, hq)) return 'not your half';
  return null;
}
registerAbility({
  id: 'flash.alreadyWon', name: 'I HAVE ALREADY WON', kind: 'awakened', cooldown: 0, uses: WON.uses, icon: ICONS.won,
  ai: { cat: 'steal', risk: 0.4, dist: WON.range },
  desc: 'Once per Awakening: appear behind the ball carrier in your half and knock the ball loose. A quick pass beats it.',
  requires: { ball: 'opp', awakened: true },
  target: { kind: 'ballCarrier', range: WON.range, slack: 4 },
  phases: [['still', WON.still], ['zip', WON.zip], ['reveal', WON.reveal], ['strike', WON.strike], ['recover', WON.recover]],
  commitAt: 'zip', resolveAt: { phase: 'strike', at: 0 },
  cancelOn: ['stun', 'targetLost', 'dead'],
  check(ctx) { return wonCheck(ctx) || slotBusy(ctx); },
  cancelIf(ctx) { return wonCheck(ctx); },
  start(ctx) {
    // (play layer: the slot from the stillness to the strike; nothing protects Flash - the tell is the stillness)
    occupy(ctx, [['still', WON.still], ['zip', WON.zip], ['reveal', WON.reveal], ['strike', WON.strike]], { protect: PLAY.won.protect, move: 'locked' });
    ctx.emit('flash:won', { stage: 'still', victim: ctx.target.who, from: at(ctx.p) });
  },
  enter: {
    zip(ctx) {
      const p = ctx.p, E = ctx.engine, q = ctx.target.who, D = ctx.data;
      // where to appear: behind his back, else beside him - the first spot inside the legal court (the 1v1's strict
      // half as it is before the push below)
      const Bd = E.bounds(), F = fwdOf(q.facing), R = rgtOf(q.facing), B = WON.behind;
      const ok = (x, y) => x > Bd.x0 + 1 && x < Bd.x1 - 1 && y > Bd.y0 + 1 && y < Bd.y1 - 1;
      const cand = [[-F.x, -F.y], [-F.x * 0.7 + R.x * 0.7, -F.y * 0.7 + R.y * 0.7], [-F.x * 0.7 - R.x * 0.7, -F.y * 0.7 - R.y * 0.7], [R.x, R.y], [-R.x, -R.y]];
      let dest = null;
      for (const [cx, cy] of cand) { const x = q.pos.x + cx * B, y = q.pos.y + cy * B; if (ok(x, y)) { dest = { x, y }; break; } }
      if (!dest) dest = E.clampToBounds(q.pos.x - F.x * B, q.pos.y - F.y * B, 1);
      D.fc = E.pushFullCourt();                           // the zigzag may swing over the 1v1 half line
      const S = at(p), dx = dest.x - S.x, dy = dest.y - S.y, L = Math.hypot(dx, dy) || 1, perp = { x: -dy / L, y: dx / L }, n = WON.zipSteps;
      const pts = [];
      for (let i = 1; i < n; i++) { const k = i / n, w = (i & 1 ? 1 : -1) * WON.zigWidth * Math.min(1, L / 8); pts.push({ x: S.x + dx * k + perp.x * w, y: S.y + dy * k + perp.y * w }); }
      pts.push(dest);
      Object.assign(D, { from: S, dest, pts, hops: 0, path: [S] });
      ctx.emit('flash:won', { stage: 'zip', victim: q, from: S, dest, pts });
    },
    reveal(ctx) {
      const p = ctx.p, q = ctx.target.who, D = ctx.data;
      while (D.hops < D.pts.length) hop(ctx);
      p.facing = p.bodyFacing = Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x);
      ctx.emit('flash:won', { stage: 'reveal', victim: q, at: at(p), path: D.path });
    },
    recover(ctx) {
      const D = ctx.data;
      release(ctx, 'recover');
      if (D.fc) { ctx.engine.popFullCourt(); D.fc = false; }
      if (D.ball) ctx.emit('flash:won', { stage: 'recover', from: at(ctx.p), to: { x: D.ball.x, y: D.ball.y } });
    },
  },
  step(ctx) {
    const D = ctx.data, p = ctx.p, E = ctx.engine;
    if (ctx.phase === 'zip') { const want = Math.min(D.pts.length, Math.floor((ctx.phaseT / WON.zip) * D.pts.length + 1e-6)); while (D.hops < want) hop(ctx); }
    if (ctx.phase !== 'recover' || playOf(ctx.layer)) return;     // (play layer: the steal put the ball in his hands)
    // the recovery: chase the ball (re-aimed as it rolls) until anybody has it
    const b = D.ball;
    if (p.ball || (!E.multiBall?.() && E.holderOf()) || !b || b.heldBy || !E.balls.includes(b)) { if (D.drive && !D.drive.done) stopDrive(ctx, 'recovered'); return; }
    D.aimT = (D.aimT ?? 0) - 1 / 120;
    if (D.aimT > 0 && D.drive && !D.drive.done) return;
    D.aimT = 0.06;
    const to = { x: b.x + (b.vx || 0) * 0.15, y: b.y + (b.vy || 0) * 0.15 }, d = Math.hypot(to.x - p.pos.x, to.y - p.pos.y);
    if (d < 0.8) return;
    const r = E.drive(p, { to, dist: Math.max(0.3, d - 0.6), speed: WON.recoverSpeed, fullCourt: true });
    D.drive = r.ok ? r.handle : null;
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, q = ctx.target.who, D = ctx.data;
    if (!q.grounded) return { ok: false, reason: 'in air' };
    // back to the real rules before the ball comes out (a loose ball and its catch are judged as usual)
    if (D.fc) { E.popFullCourt(); D.fc = false; }
    const pl = playOf(ctx.layer);
    if (pl) return wonPlay(ctx, pl, q);
    const away = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y);
    const aim = E.clampToBounds(q.pos.x + away.x * WON.knockTo, q.pos.y + away.y * WON.knockTo, 3);
    const u = unit(aim.x - q.pos.x, aim.y - q.pos.y);
    const r = E.knockLoose(q, p, { vx: u.x * WON.knockSpeed, vy: u.y * WON.knockSpeed, vz: WON.knockUp }, { how: 'alreadyWon', noCatch: WON.noCatch });
    if (!r.ok) return { ok: false, reason: r.reason };
    D.ball = r.ball;
    // the ball was knocked to him: his hands may take it before the loose-ball age gate (still only with his hands);
    // nobody else gets that exemption
    if (r.ball) { const off = E.addCatchRule((pp, b) => (pp === p && b === r.ball ? true : undefined)); ctx.onEnd(off); }
    E.stun(q, WON.victimStun, { by: p, source: ctx.ab.id, name: 'ALREADY WON' });
    ctx.emit('flash:won', { stage: 'strike', victim: q, at: { x: q.ball?.x ?? r.ball?.x ?? q.pos.x, y: r.ball?.y ?? q.pos.y, z: r.ball?.z ?? 4 }, dir: u });
    return { ok: true, result: { victim: q.name } };
  },
  end(ctx) {
    stopDrive(ctx, 'ability end');
    if (ctx.data.fc) { ctx.engine.popFullCourt(); ctx.data.fc = false; }
  },
});
// the strike through the play layer: an ability steal by the universal rules (play.steal.resolveAbility: PROT.BALL and
// i-frames refuse it, dribble frames ankle-break Flash, else the ball goes to him by play.ball.transfer 'steal')
function wonPlay(ctx, pl, q) {
  const p = ctx.p, D = ctx.data;
  const r = pl.steal.resolveAbility(p, q, {});
  D.steal = { ok: !!r.ok, reason: r.reason, out: r.out };
  if (!r.ok) {
    ctx.emit('flash:won', { stage: 'fail', victim: q, at: at(p), reason: r.reason, out: r.out });
    return { ok: false, reason: r.reason || 'refused' };
  }
  ctx.engine.stun(q, WON.victimStun, { by: p, source: ctx.ab.id, name: 'ALREADY WON' });
  ctx.emit('flash:won', { stage: 'strike', victim: q, at: { x: p.pos.x, y: p.pos.y, z: p.ball?.z ?? 4 }, dir: unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), play: true });
  return { ok: true, result: { victim: q.name, play: true } };
}
function hop(ctx) {
  const D = ctx.data, pt = D.pts[D.hops++], q = ctx.target.who, pl = playOf(ctx.layer);
  const face = Math.atan2(q.pos.y - pt.y, q.pos.x - pt.x);
  if (pl) pl.move.blink(ctx.p, { x: pt.x, y: pt.y, margin: 0.8, vel: { x: 0, y: 0 }, face });
  else ctx.engine.blink(ctx.p, pt.x, pt.y, { margin: 0.8, vel: { x: 0, y: 0 }, face });
  D.path.push(at(ctx.p));
  ctx.emit('flash:won', { stage: 'hop', at: at(ctx.p), i: D.hops });
}

// ---------------------------------------------------------------- T: Zone SPEED DRIBBLE
const zoneCaps = () => {
  const c = { sprintPush: { mul: ZONE.push }, moveControlSpeed: { mul: ZONE.control }, dribbleControlSpeed: { mul: ZONE.control } };
  for (const m of MOVE_NAMES) { c[`mv.${m}.exit`] = { mul: ZONE.exit }; c[`mv.${m}.width`] = { mul: ZONE.width }; }
  return c;
};
export const ZONE_STATUS = 'flash.speedDribble.hands', ZONE_BALL = 'flash.speedDribble.ball';
registerZone({
  id: 'flash.speedDribble', name: 'SPEED DRIBBLE', style: ID, dur: ZONE.dur,
  blurb: 'Dribbles travel much farther; faster while dribbling.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'distance', kind: 'general', tag: 'dribble', text: 'Dribbles travel much farther' },
    { id: 'ballSpeed', kind: 'general', tag: 'movement', text: 'Faster while you have the ball' },
  ],
  start(ctx) {
    // (play layer: also the universal dribble's distances, pp.* caps on parity dribble.dist.*)
    const pp = playOf(ctx.layer) ? PLAY.zonePP : null;
    ctx.apply(ctx.p, { id: ZONE_STATUS, name: 'SPEED DRIBBLE', cat: 'buff', family: 'flash.speedDribble', caps: pp ? { ...zoneCaps(), ...pp } : zoneCaps(), dur: ctx.left });
    ctx.data.ball = false;
  },
  // on-ball speed only while the ball is in your hands (spec 9.8: "should not necessarily increase ordinary off-ball
  // sprinting")
  step(ctx) {
    const p = ctx.p, has = ctx.status.has(p, ZONE_BALL);
    if (p.ball && !has) ctx.apply(p, { id: ZONE_BALL, cat: 'buff', family: 'speed',   /* (directive 08: one 'speed' family, so it never stacks with PHANTOM's Dime) */ caps: playOf(ctx.layer) ? { runSpeed: { mul: ZONE.run }, ...PLAY.zoneBallPP } : { runSpeed: { mul: ZONE.run } }, dur: ctx.left, show: false });
    else if (!p.ball && has) ctx.status.remove(p, ZONE_BALL, 'no ball');
  },
});

// ---------------------------------------------------------------- the Style
registerStyle({
  id: ID, name: 'FLASH', title: 'The Lightning Dribbler', rarity: 'legendary',
  desc: 'Explosive ball handler and fast-break specialist (Basketball: Zero Flash; Kotaro Hayama).',
  blurb: 'Dash anywhere, cross defenders onto the floor, steal it before they blink.',
  palette: PALETTE,
  passive: { caps: { accel: { mul: PASSIVE.accel }, cut: { mul: PASSIVE.cut } } },
  slots: { a1: 'flash.dash', a2: 'flash.quickstep' },
  moves: [['C', 'DASH'], ['V', 'QUICKSTEP DRIVE'], ['G', 'I AM SPEED'], ['C', 'SHOOT! (after a Dash at the arc)'], ['B', 'I HAVE ALREADY WON'], ['T', 'SPEED DRIBBLE']],
  zoneInfo: [{ id: 'flash.speedDribble', name: 'SPEED DRIBBLE', blurb: 'Dribbles travel much farther; faster while dribbling.' }],
  awakening: {
    id: 'flash.awaken', name: 'I AM SPEED', requires: null, dur: AWAKEN.dur, endOnSpent: false,
    slots: { a3: 'flash.alreadyWon' }, cine: 'flash.iAmSpeed',
    start(ctx) {
      ctx.data.won = false;
      const caps = {}; for (const [k, v] of Object.entries(AWAKEN.caps)) caps[k] = { mul: v };
      if (playOf(ctx.layer)) Object.assign(caps, PLAY.awakenPP);       // (play layer: the universal movement keys too)
      ctx.apply(ctx.p, { id: 'flash.awakened', name: 'I AM SPEED', cat: 'buff', family: 'flash.awakened', caps, dur: ctx.left, show: false });
    },
  },
  zones: ['flash.speedDribble'],
  ai: AI,
  dev: {
    forces: [
      { label: 'QS: left cross', key: FORCE.variant, value: 'left' },
      { label: 'QS: right cross', key: FORCE.variant, value: 'right' },
      { label: 'QS: back dribble', key: FORCE.variant, value: 'back' },
      { label: 'QS: burst left', key: FORCE.variant, value: 'burstLeft' },
      { label: 'QS: burst right', key: FORCE.variant, value: 'burstRight' },
      { label: 'QS: eurostep', key: FORCE.variant, value: 'euro' },
      { label: 'SHOOT!: right', key: FORCE.side, value: 'right' },
      { label: 'SHOOT!: left', key: FORCE.side, value: 'left' },
      { label: 'SHOOT!: open side', key: FORCE.side, value: 'open' },
    ],
    // targeting overlays, world pixels (camera transform): the Quickstep's ankle cone, the Eurostep range, the band
    // near the 3-point line where a Dash opens SHOOT!, I HAVE ALREADY WON's reach
    draw(c, p, layer, PPF) {
      const E = layer.engine, h = E.attackHoop(p);
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const f = p.bodyFacing;
      for (const a of [f - QUICK.ankleCone, f + QUICK.ankleCone]) for (let r = 1; r <= QUICK.ankleR; r += 0.5) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PALETTE.main);
      for (let i = 0; i < 40; i++) { const a = f - QUICK.ankleCone + (i / 39) * 2 * QUICK.ankleCone; dot(p.pos.x + Math.cos(a) * QUICK.ankleR, p.pos.y + Math.sin(a) * QUICK.ankleR, PALETTE.main); }
      if (h) {
        for (let i = 0; i < 64; i++) { if (i & 1) continue; const a = (i / 64) * Math.PI * 2; dot(h.x + Math.cos(a) * QUICK.rimRange, h.y + Math.sin(a) * QUICK.rimRange, PALETTE.violet); }
        for (let i = 0; i < 160; i++) {
          const a = (i / 160) * Math.PI * 2;
          for (const rr of [23.75 - DASH.threeNear, 23.75 + DASH.threeNear]) { const x = h.x + Math.cos(a) * rr, y = h.y + Math.sin(a) * rr; if (E.inCourt(x, y) && Math.abs(threeLineDist(x, y, h) - DASH.threeNear) < 0.6) dot(x, y, PALETTE.cyan); }
        }
      }
      if (p.anime?.awaken.active) for (let i = 0; i < 48; i++) { if (i % 3) continue; const a = (i / 48) * Math.PI * 2; dot(p.pos.x + Math.cos(a) * WON.range, p.pos.y + Math.sin(a) * WON.range, PALETTE.amber); }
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
