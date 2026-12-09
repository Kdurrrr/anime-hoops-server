// COPYCAT - the Perfect Imitator (directive 08 s.6; docs/anime/copycat.md). Gameplay only: registers the Style and
// its abilities on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js, sfx.js,
// cine.js, the 100% Copy menu) on the page.
//
//   passive  ALL SEEING        allSeeing(layer, p, { dir }): the Style, copy eligibility and (while BURST is up) the
//                               Shooter / Slasher tag of up to 3 players Copycat can see near his aim. A query: it reveals
//                               nobody hidden and nothing private (no cooldowns, no rolls, no inputs)
//   C  copycat.copy            COPY: the aimed teammate or opponent; one random base move of his Style that the shared
//                               copy metadata allows (core/ability.js copyInfo / canCopy, core/style.js copyPool) becomes
//                               an independent borrowed instance in C (layer.abilities.borrow): its own cooldown, RNG
//                               stream, target and rules, Copycat's Zone. i-frames while it is taken
//   V  copycat.flowstep        FLOWSTEP: a two-step dribble the way you move; the end lag is open to steals; BURST for 3 s
//   V* copycat.burst           BURST (follow-up): at the opponent in front. SLASHER target -> forward through / past him,
//                               SHOOTER target -> sideways; both stun and displace him; a shot may start mid-move
//   G  PERFECT COPY            the Awakening (needs the ball): C = 100% Copy, B = Copy Chain
//   C* copycat.copy100         100% COPY (once per Awakening): a menu of the awakened moves of the Styles on the court
//                               (no pause); the pick is borrowed into C with its own rules. The AI picks with intent.pick
//   B  copycat.copyChain       COPY CHAIN (once per Awakening): ball + an opponent in front; the fixed cinematic
//                               (Jackpot bounce, Ace drive, Clutch jump stop, Star 360 dunk: anim/templates.js
//                               COPY_CHAIN_SEGMENTS on the sim-time director) - one ball, one dunk through the sim
//   no Zone of its own (the reference has none): Copycat uses whatever Zone he has equipped, borrowed moves included.
//
// With the play layer on (directive 07; play.js) the same abilities use the shared interfaces: the action slot with
// i-frames, play.dribble.evade, play.move.dash / blink, play.ankle, play.shoot.begin, play.finish, play.reserve.
// Presentation hooks: 'copycat:*' bus events with exact positions (fx.js draws from them); gameplay never waits on them.
import { registerStyle, getStyle, copyPool } from '../../core/style.js';
import { registerAbility, getAbility, canCopy, setCopyRules } from '../../core/ability.js';
import { ACT, CAUSE } from '../../play/contracts.js';
import { protectFinish, SHOT_PHASES } from '../../play/finish.js';
import { directorFor } from '../../anim/timeline.js';
import { multiDefenderUltimate, COPY_CHAIN_SEGMENTS } from '../../anim/templates.js';
import { ID, PALETTE, ACCENT, TOAST, ALL, COPY, FLOW, BURST, AWAKEN, COPY100, CHAIN, PLAY, FORCE } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, fwdOf, rot, angleBetween, at, aimOf, aimed, frontOpp, frontOppAny, classOf, seen, styleName } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { IDS, poolOf, allSeeing, menu100, pickWhy } from './pools.js';
import { moveBusy } from '../../core/moves.js';

export { IDS, poolOf, allSeeing, menu100 };

const COPY_TAG = 'copycat.copy', COPY100_TAG = 'copycat.copy100';

// the configurable exclusions (Copycat and the limited Styles; single abilities that can't run borrowed)
setCopyRules({ excludeStyles: COPY.excludeStyles, excludeAbilities: COPY.excludeAbilities });

// ---------------------------------------------------------------- shared pieces
// i-frames (both layers): ordinary and ability steals refused (noStrip keeps opposing hands off the ball on the old
// path; the play layer's windows come with occupy()), stuns and knock-downs resisted
function iframes(ctx, dur, id) {
  ctx.apply(ctx.p, { id, cat: 'immune', flags: { noStrip: true }, immune: { stun: true, abilityAnkle: true, knockback: true, failedStealAnkle: true }, dur, show: false, endWith: true });
}
// slip through bodies (BURST's slasher), as FLASH's dash does: off when nobody overlaps any more
function phaseOn(ctx) {
  if (ctx.data.phaseOff) return;
  const p = ctx.p, E = ctx.engine;
  ctx.data.phaseOff = E.addBodyPairFilter((a, b) => (a === p || b === p ? (ctx.status.noControl(p) ? undefined : false) : undefined));
  ctx.onEnd(() => { ctx.data.phaseOff?.(); ctx.data.phaseOff = null; });
}
function phaseOffWhenClear(ctx) {
  if (!ctx.data.phaseOff) return;
  const p = ctx.p;
  for (const q of ctx.world.athletes) if (q !== p && D2(q.pos, p.pos) < 1.9) return;
  ctx.data.phaseOff(); ctx.data.phaseOff = null;
}
// one drive segment (each replaces the last); play layer: play.move.dash (walls, the slot's facing, steady footing)
function segment(ctx, dir, speed, dur, { ball = 'carry' } = {}) {
  const pl = playOf(ctx.layer);
  const r = pl ? pl.move.dash(ctx.p, { dir, speed, dur: dur + 0.02, ball, act: slotId(ctx.ab.id) }) : ctx.engine.drive(ctx.p, { dir, speed, dur: dur + 0.02, ball });
  ctx.data.drive = r.ok ? r.handle : null;
  if (!r.ok) ctx.data.driveFail = r.reason;
  return ctx.data.drive;
}
function stopDrive(ctx, why = 'phase') { if (ctx.data.drive && !ctx.data.drive.done) ctx.data.drive.stop(why); ctx.data.drive = null; }
const blinkTo = (ctx, q, x, y) => { const pl = playOf(ctx.layer); return pl ? pl.move.blink(q, { x, y, margin: 1 }) : ctx.engine.blink(q, x, y, { margin: 1 }); };

// ---------------------------------------------------------------- C: COPY
// the target: intent.who (AI, dev, tests) if Copycat can see him, else the player nearest the aim (either team)
function copyTarget(ctx) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine;
  let q = ctx.intent?.who || null;
  if (q) {
    if (q === p) return { why: 'not yourself' };
    if (!E.inPlay(q)) return { why: 'no target' };
    if (!seen(L, p, q)) return { why: 'no target' };
    if (D2(q.pos, p.pos) > COPY.range) return { why: 'too far' };
  } else {
    const list = aimed(L, p, aimOf(L, p, ctx.intent), { range: COPY.range, cone: COPY.cone });
    q = list[0]?.q || null;
    if (!q) return { why: 'no target' };
  }
  const pool = poolOf(L, q, 'base');
  if (!pool.style) return { why: 'no style', q };
  if (!pool.ids.length) return { why: pool.refused.some((r) => r.reason === 'style excluded') ? 'style excluded' : 'nothing to copy', q };
  return { q, pool };
}
const copyTotal = COPY.focus + COPY.scan + COPY.absorb;
registerAbility({
  id: IDS.copy, name: 'COPY', kind: 'base', cooldown: COPY.cooldown, icon: ICONS.copy, copies: true,
  ai: { cat: 'other', risk: 0.1, dist: COPY.range },
  desc: 'Copy a random move of the player you look at (teammate or opponent). The move takes this slot with its own rules.',
  requires: { ball: 'any' },
  target: { kind: 'none' },
  phases: [['focus', COPY.focus], ['scan', COPY.scan], ['absorb', COPY.absorb]],
  commitAt: 'scan', resolveAt: { phase: 'absorb', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',                                   // a target lost before the copy lands costs nothing (adaptation)
  check(ctx) { const t = copyTarget(ctx); return t.why || slotBusy(ctx); },
  cancelIf(ctx) { const q = ctx.data.q; if (!q) return null; if (!ctx.engine.inPlay(q)) return 'gone'; if (!seen(ctx.layer, ctx.p, q)) return 'lost sight'; return null; },
  start(ctx) {
    const t = copyTarget(ctx);
    ctx.data.q = t.q || null;
    if (COPY.iframes) iframes(ctx, copyTotal + 0.02, 'copycat.copy.iframes');
    occupy(ctx, [['focus', COPY.focus], ['scan', COPY.scan], ['absorb', COPY.absorb]], { protect: COPY.iframes ? PLAY.copy.protect : [] });
    ctx.emit('copycat:copy', { stage: 'focus', target: t.q, style: t.pool?.style?.id ?? null, from: at(ctx.p), to: t.q ? at(t.q) : null });
  },
  enter: { scan(ctx) { const q = ctx.data.q; ctx.emit('copycat:copy', { stage: 'scan', target: q, style: q ? ctx.layer.styleOf(q)?.id : null, to: q ? at(q) : null }); } },
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, q = ctx.data.q;
    if (!q || !ctx.engine.inPlay(q)) return { ok: false, reason: 'gone' };
    if (!seen(L, p, q)) return { ok: false, reason: 'lost sight' };
    // the pool as it is NOW (he may have switched Styles): steps 2-5 of directive s.6.4
    const pool = poolOf(L, q, 'base');
    if (!pool.ids.length) return { ok: false, reason: pool.style ? 'nothing to copy' : 'no style' };
    // step 6: one at random, on Copycat's own seeded stream (dev: layer.dev.force(p, FORCE.pick, id))
    const id = ctx.rngFor(FORCE.pick).pick(pool.ids);
    if (!pool.ids.includes(id)) return { ok: false, reason: 'not in the pool' };
    // steps 7-9: an independent instance in this slot (its own cooldown / RNG / target; Copycat's Zone)
    const r = L.abilities.borrow(p, id, {
      slot: ctx.slot, from: q, by: IDS.copy, window: COPY.window, uses: COPY.uses, consumeAt: 'commit',
      keepOnAwaken: COPY.keepOnAwaken, tag: COPY_TAG,
      onEnd: (why) => {
        // step 11: C is Copy again; with cooldownFrom 'use' Copy's cooldown starts only now
        if (COPY.cooldownFrom === 'use' && why !== 'reset') L.abilities.startCooldown(p, IDS.copy, COPY.cooldown);
        L.bus.emit('copycat:copy', { who: p, stage: 'end', ab: getAbility(id), why, origin: pool.style.id });
      },
    });
    if (!r.ok) return { ok: false, reason: r.reason };
    if (COPY.cooldownFrom === 'use') L.abilities.resetCooldown(p, IDS.copy, false);
    ctx.emit('copycat:copy', { stage: 'absorb', target: q, from: at(q), to: at(p), copied: id, name: getAbility(id).name, origin: pool.style.id, accent: ACCENT[pool.style.id] || PALETTE.main });
    return { ok: true, result: { id, from: q.name, origin: pool.style.id, pool: pool.ids.slice() } };
  },
});

// ---------------------------------------------------------------- V: FLOWSTEP
// the way he moves: the stick, else his running direction, else where he faces
function moveDir(ctx) {
  const p = ctx.p, d = ctx.intent?.dir;
  if (d && (d.x || d.y)) return unit(d.x, d.y);
  if (Math.hypot(p.vel.x, p.vel.y) > 2) return unit(p.vel.x, p.vel.y);
  return fwdOf(p.bodyFacing ?? p.facing);
}
// a defender who bites: in front within reach, facing the handler (guarding him), not already down
function biters(ctx, dir) {
  const p = ctx.p, E = ctx.engine, out = [];
  for (const q of E.opponentsOf(p)) {
    if (q.down || q.ball || ctx.status.noControl(q)) continue;
    const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }, d = Math.hypot(v.x, v.y);
    if (d > FLOW.ankleR || angleBetween(dir, v) > FLOW.ankleCone) continue;
    if (angleBetween(fwdOf(q.bodyFacing ?? q.facing), { x: -v.x, y: -v.y }) > FLOW.ankleFacing) continue;
    out.push(q);
  }
  return out.slice(0, 2);
}
registerAbility({
  id: IDS.flow, name: 'FLOWSTEP', kind: 'base', cooldown: FLOW.cooldown, icon: ICONS.flowstep,
  ai: { cat: 'move', risk: 0.35, dist: FLOW.dist1 + FLOW.dist2 },
  copy: { ok: true, followups: 'none', why: 'a dribble that works alone (the Copycat Style itself is excluded by the copy rules)' },
  desc: 'A two-step dribble the way you move. Open to steals as it ends. Then BURST for 3 s.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'direction' },
  // (the step phases are ceilings: step() ends each one when its movement is done - FLOW.step1 / step2 on the old path,
  // the end of the universal dribble's burst on the play layer)
  phases: [['gather', FLOW.gather], ['step1', Math.max(FLOW.step1, FLOW.stepMax)], ['step2', Math.max(FLOW.step2, FLOW.stepMax)], ['endLag', FLOW.endLag]],
  commitAt: 'gather', resolveAt: { phase: 'endLag', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    if (FLOW.needFront && !frontOpp(ctx.layer, p, aimOf(ctx.layer, p, ctx.intent), FLOW.frontRange, 1.2)) return TOAST.front;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, dir = moveDir(ctx);
    Object.assign(ctx.data, { dir, from: at(p), d1: rot(dir, FLOW.zig), d2: rot(dir, -FLOW.zig), marks: [] });
    // (play layer: the slot for the gather; the steps are the universal evasive dribble (free) running alongside;
    // the end lag takes the slot again, movement locked and nothing protecting it)
    occupy(ctx, [['gather', FLOW.gather]], { protect: PLAY.flow.protect, move: 'locked' });
    ctx.emit('copycat:flow', { stage: 'gather', dir, at: at(p) });
  },
  enter: {
    step1(ctx) { flowStep(ctx, ctx.data.d1, FLOW.dist1, FLOW.step1, 1); ctx.data.marks = FLOW.ankle ? biters(ctx, ctx.data.dir) : []; },
    step2(ctx) { flowStep(ctx, ctx.data.d2, FLOW.dist2, FLOW.step2, 2); },
    endLag(ctx) {
      const p = ctx.p, pl = playOf(ctx.layer);
      stopDrive(ctx, 'plant');
      if (pl) { if (p.ball) { ctx.data.slot = false; occupy(ctx, [['endLag', FLOW.endLag]], { protect: [], move: 'locked' }); } }
      else { p.vel.x *= 0.25; p.vel.y *= 0.25; }
      ctx.emit('copycat:flow', { stage: 'end', at: at(p), dir: ctx.data.dir, vulnerable: true });
    },
  },
  step(ctx) {
    const ph = ctx.phase;
    if (ph !== 'step1' && ph !== 'step2') return;
    const pl = playOf(ctx.layer);
    if (!pl) { if (ctx.phaseT >= (ph === 'step1' ? FLOW.step1 : FLOW.step2)) ctx.next(); return; }
    // the play layer: the step is over when its dribble burst is (the next press chains in the recovery)
    if (ctx.data.evadeFail) { ctx.next(); return; }
    const run = pl.actions.runs(ctx.p).find((r) => r.id === ACT.DRIBBLE);
    if (ctx.phaseT > 0.05 && (!run || (run.phase !== 'startup' && run.phase !== 'active'))) ctx.next();
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (D.evadeFail) return { ok: false, reason: D.evadeFail };
    const victims = [];
    for (const q of D.marks || []) {
      if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > FLOW.ankleR + 6) continue;
      const dir = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y };
      let s;
      if (pl) { const a = pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir, source: ctx.ab.id }); s = a.ok ? a : null; }
      else s = E.knockdown(q, FLOW.ankleDur, dir, { by: p, source: ctx.ab.id, name: 'ANKLE BREAKER' });
      victims.push({ name: q.name, resisted: !s });
      ctx.emit('copycat:flow', { stage: 'ankle', victim: q, resisted: !s, at: at(q) });
    }
    ctx.emit('copycat:flow', { stage: 'burstReady', at: at(p), window: FLOW.burstWindow });
    return { ok: true, followup: IDS.burst, followupWindow: FLOW.burstWindow, result: { dist: +D2(D.from, p.pos).toFixed(2), victims } };
  },
  end(ctx) { stopDrive(ctx, 'ability end'); },
});
function flowStep(ctx, dir, dist, dur, n) {
  const p = ctx.p, pl = playOf(ctx.layer);
  if (pl) {
    if (n === 1) release(ctx, 'step');
    const r = pl.dribble.evade(p, { dir, free: true, dist });
    if (!r.ok && !r.buffered) ctx.data.evadeFail = r.reason || 'busy';
  } else segment(ctx, dir, dist / dur, dur);
  ctx.emit('copycat:flow', { stage: `step${n}`, dir, at: at(p), dist });
}

// ---------------------------------------------------------------- V*: BURST (follow-up of Flowstep)
function burstTarget(ctx) { const p = ctx.p; return frontOpp(ctx.layer, p, aimOf(ctx.layer, p, ctx.intent), BURST.range, BURST.cone); }
registerAbility({
  id: IDS.burst, name: 'BURST', kind: 'followup', cooldown: BURST.cooldown, icon: ICONS.burst,
  ai: { cat: 'move', risk: 0.3, dist: BURST.range },
  desc: 'At the opponent in front: SLASHER -> through him, SHOOTER -> sideways. Stuns and pushes him. Shoot mid-move.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['load', BURST.load], ['dash', BURST.dash], ['carry', BURST.carry]],
  commitAt: 'load', resolveAt: { phase: 'carry', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  // (BURST legitimately needs its opponent - official toast; a press a moment early waits for him: §16.3)
  acquire: { window: BURST.acquireWindow, reasons: [TOAST.front] },
  check(ctx) { const p = ctx.p; if (moveBusy(p)) return 'busy'; if (!burstTarget(ctx)) return TOAST.front; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, E = ctx.engine, q = burstTarget(ctx).q;
    let { cls } = classOf(ctx.layer, q);
    if (ctx.layer.rng.pending(p, FORCE.cls)) cls = ctx.rngFor(FORCE.cls).next();      // dev: force a variant
    const toQ = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    let dir, speed;
    if (cls === 'shooter') {
      // sideways: the stick's side if it has one, else the side with more room (away from the nearest line)
      const R = { x: -toQ.y, y: toQ.x }, sd = ctx.intent?.dir;
      let s = sd && (sd.x || sd.y) ? Math.sign(sd.x * R.x + sd.y * R.y) : 0;
      if (!s) { const B = E.bounds(), room = (k) => { const x = p.pos.x + R.x * k * 8, y = p.pos.y + R.y * k * 8; return Math.min(x - B.x0, B.x1 - x, y - B.y0, B.y1 - y); }; s = room(1) >= room(-1) ? 1 : -1; }
      dir = unit(R.x * s - toQ.x * BURST.shooter.back, R.y * s - toQ.y * BURST.shooter.back);
      speed = BURST.shooter.speed;
    } else { dir = toQ; speed = BURST.slasher.speed; }
    Object.assign(ctx.data, { q, cls, dir, speed, from: at(p), toQ });
    occupy(ctx, [['load', BURST.load], ['dash', BURST.dash]], { protect: PLAY.burst.protect, move: 'locked' });
    ctx.emit('copycat:burst', { stage: 'load', cls, target: q, dir, from: at(p) });
  },
  enter: {
    dash(ctx) {
      const D = ctx.data;
      if (D.cls === 'slasher' && BURST.through) phaseOn(ctx);
      segment(ctx, D.dir, D.speed, BURST.dash);
      ctx.emit('copycat:burst', { stage: 'dash', cls: D.cls, target: D.q, dir: D.dir, from: at(ctx.p) });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'carry') {
      phaseOffWhenClear(ctx);
      // a shot started in the window (the human's key or intent.shoot): from where he really is
      if (!D.shot && (pl ? pl.actions.is(p, ACT.SHOOT) : !!(p.move?.shot || p.sc?.pending))) { D.shot = { at: at(p), t: ctx.t }; ctx.emit('copycat:burst', { stage: 'shot', cls: D.cls, at: at(p) }); }
    }
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, D = ctx.data, q = D.q, pl = playOf(ctx.layer);
    stopDrive(ctx, 'carry');
    release(ctx, 'carry');                           // the shot window: the slot is free, the body keeps its momentum
    let hit = null;
    if (q && E.inPlay(q) && !q.down && D2(q.pos, p.pos) <= BURST.range + 6) {
      const s = E.stun(q, BURST.stun, { by: p, source: ctx.ab.id, name: 'BURST' });
      // displaced: the slasher knocks him out of the lane he went through, the shooter pushes him back off the shooter
      let v;
      if (D.cls === 'slasher') { const R = { x: -D.dir.y, y: D.dir.x }, side = Math.sign((q.pos.x - D.from.x) * R.x + (q.pos.y - D.from.y) * R.y) || 1; v = { x: R.x * side, y: R.y * side }; }
      else v = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      const from = at(q);
      if (s) blinkTo(ctx, q, q.pos.x + v.x * BURST.push, q.pos.y + v.y * BURST.push);
      hit = { name: q.name, stunned: !!s, pushed: +D2(from, q.pos).toFixed(2) };
      ctx.emit('copycat:burst', { stage: 'hit', cls: D.cls, target: q, at: at(q), from, dir: v, resisted: !s });
    }
    // a shot asked for with the press (AI, tests: intent.shoot) starts now, mid-move
    if (ctx.intent?.shoot && p.ball) {
      const h = E.attackHoop(p), c = h?.rimCenter ? h.rimCenter() : h;
      const r = pl ? pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true }) : { ok: E.shoot(p) };
      D.shotAsk = { ok: !!(r.ok || r.buffered), reason: r.reason || null, at: at(p) };
    }
    ctx.emit('copycat:burst', { stage: 'carry', cls: D.cls, at: at(p) });
    return { ok: true, result: { cls: D.cls, victim: hit, dist: +D2(D.from, p.pos).toFixed(2) } };
  },
  end(ctx) { stopDrive(ctx, 'ability end'); },
});

// ---------------------------------------------------------------- C*: 100% COPY (awakened, once per Awakening)
const run100 = (p) => (p?.anime?.runs || []).find((r) => !r.done && r.ab.id === IDS.copy100) || null;
// the menu's API (the page's keys, the AI through intent.pick, tests): choose / close / read
export function choose100(p, id) {
  const run = run100(p);
  if (!run || run.ab.phases[run.phaseIdx][0] !== 'menu') return { ok: false, reason: 'menu closed' };
  const why = pickWhy(p.anime.layer, p, id);
  if (why) { p.anime.layer.bus.emit('copycat:menu', { who: p, stage: 'refused', id, reason: why }); return { ok: false, reason: why }; }
  run.data.pick = id;
  return { ok: true };
}
export function close100(p) { const run = run100(p); if (!run || run.committed) return false; run.data.close = true; return true; }
export const menuOpen = (p) => { const run = run100(p); return !!run && !run.committed; };
// a menu key as the sim applies it (net/room.js: the InputFrame's pick, at one fixed point of the tick): 1-9 the row of
// the menu as it stands now, 0 close. -> { ok, reason }
export function pick100(p, k) {
  if (!menuOpen(p)) return { ok: false, reason: 'menu closed' };
  if (k === 0) return { ok: close100(p), reason: null };
  const e = menu100(p.anime.layer, p)[k - 1];
  return e ? choose100(p, e.id) : { ok: false, reason: 'no such row' };
}

registerAbility({
  id: IDS.copy100, name: '100% COPY', kind: 'awakened', cooldown: 0, uses: COPY100.uses, icon: ICONS.copy100, copies: true,
  ai: { cat: 'other', risk: 0.1 },
  desc: 'Once per Awakening: pick an awakened move of any Style on the court. It takes this slot with its own rules.',
  requires: { ball: 'any', awakened: true },
  target: { kind: 'none' },
  // (the menu phase is longer than the menu's time: cancelIf closes it at COPY100.menu, before 'take' could commit)
  phases: [['menu', COPY100.menu + 0.5], ['take', COPY100.take]],
  commitAt: 'take', resolveAt: { phase: 'take', at: 1 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  check(ctx) {
    const p = ctx.p, L = ctx.layer;
    if (ctx.intent?.pick) return pickWhy(L, p, ctx.intent.pick);
    return menu100(L, p).some((e) => e.compatible) ? null : 'nothing to copy';
  },
  cancelIf(ctx) {
    const p = ctx.p;
    if (!p.anime?.awaken?.active) return 'awakening ended';
    if (ctx.data.close) return 'closed';
    if (ctx.phase === 'menu' && !ctx.data.pick && ctx.phaseT >= COPY100.menu - 1e-9) return 'menu timed out';
    return null;
  },
  start(ctx) {
    const p = ctx.p, L = ctx.layer;
    ctx.data.pick = ctx.intent?.pick || null;
    ctx.emit('copycat:menu', { stage: ctx.data.pick ? 'direct' : 'open', entries: menu100(L, p), left: COPY100.menu });
  },
  step(ctx) {
    if (ctx.phase !== 'menu') return;
    if (ctx.data.pick) { ctx.next(); return; }
    // the list as it is now (a player left, switched Styles): refreshed four times a second for the menu
    ctx.data.refreshT = (ctx.data.refreshT ?? 0.25) - (1 / 120);
    if (ctx.data.refreshT <= 0) { ctx.data.refreshT = 0.25; ctx.emit('copycat:menu', { stage: 'update', entries: menu100(ctx.layer, ctx.p), left: Math.max(0, COPY100.menu - ctx.phaseT) }); }
  },
  enter: { take(ctx) { ctx.emit('copycat:menu', { stage: 'pick', id: ctx.data.pick }); } },
  resolve(ctx) {
    const p = ctx.p, L = ctx.layer, id = ctx.data.pick;
    const why = pickWhy(L, p, id);
    if (why) return { ok: false, reason: why };
    const e = menu100(L, p).find((x) => x.id === id);
    const r = L.abilities.borrow(p, id, {
      slot: ctx.slot, from: e.from, by: IDS.copy100, window: Math.max(0.5, p.anime.awaken.left), uses: 1, consumeAt: 'commit',
      keepOnAwaken: false, tag: COPY100_TAG,
      onEnd: (w) => L.bus.emit('copycat:menu', { who: p, stage: 'end', id, why: w }),
    });
    if (!r.ok) return { ok: false, reason: r.reason };
    ctx.emit('copycat:copy', { stage: 'absorb', copied: id, name: getAbility(id).name, origin: e.origin, accent: e.accent, awakened: true, to: at(p) });
    return { ok: true, end: true, result: { id, origin: e.origin, from: e.from.name } };
  },
  end(ctx, why) { if (!ctx.run.resolved) ctx.emit('copycat:menu', { stage: 'close', why }); },
});

// ---------------------------------------------------------------- B: COPY CHAIN (awakened, once per Awakening)
// the defenders, in order: the ones in front first (nearest first), then the rest of his team he can see
function chainDefenders(ctx) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine, dir = frontOppAny(L, p, ctx.intent, CHAIN.range, CHAIN.cone)?.dir || aimOf(L, p, ctx.intent);
  const opps = E.opponentsOf(p).filter((q) => L.world.athletes.includes(q) && !q.down && seen(L, p, q));
  const inFront = (q) => { const v = { x: q.pos.x - p.pos.x, y: q.pos.y - p.pos.y }; return Math.hypot(v.x, v.y) <= CHAIN.range && angleBetween(dir, v) <= CHAIN.cone; };
  const a = opps.filter(inFront).sort((x, y) => D2(x.pos, p.pos) - D2(y.pos, p.pos));
  const b = opps.filter((q) => !inFront(q)).sort((x, y) => D2(x.pos, p.pos) - D2(y.pos, p.pos));
  return [...a, ...b];
}
registerAbility({
  id: IDS.chain, name: 'COPY CHAIN', kind: 'awakened', cooldown: 0, uses: CHAIN.uses, icon: ICONS.chain,
  ai: { cat: 'shot', risk: 0.3, dist: CHAIN.range },
  copy: { ok: false, why: 'a fixed cinematic of four imitation segments built for Copycat' },
  desc: 'Once per Awakening, with the ball and an opponent in front: dribble past their team and finish with a 360 dunk.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  // (the run resolves at the dunk's release, while the ball is live - the score that follows makes it dead, and a
  // resolve after that would fail the run and refund the once-per-Awakening use; 'after' waits for the cinematic)
  phases: [['lock', 0.02], ['chain', CHAIN.maxDur], ['after', CHAIN.maxDur]],
  commitAt: 'lock', resolveAt: { phase: 'chain', at: 1 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: false,
  whiff: CHAIN.refundOnCancel ? 'refund' : 'full',
  check(ctx) {
    const p = ctx.p;
    if (moveBusy(p)) return 'busy';
    if (!frontOppAny(ctx.layer, p, ctx.intent, CHAIN.range, CHAIN.cone)) return TOAST.front;
    if (!ctx.engine.attackHoop(p)) return 'no hoop';
    return slotBusy(ctx);
  },
  start(ctx) { ctx.data.defs = chainDefenders(ctx); },
  enter: { lock(ctx) { startChain(ctx); } },
  step(ctx, h) {
    const D = ctx.data;
    if (D.selfStep && D.tl && !D.tl.ended) D.director.step(h, h);
    // the scripted run holds his footing (as play.move's burstSteady does for its scripted bursts): the cuts the
    // timeline draws reverse the body faster than the rig's balance allows, and the engine fumbles at stumble 0.95
    const p = ctx.p;
    if (D.tl && !D.tl.ended && p.bal && p.bal.stumble > CHAIN.steadyMax) p.bal.stumble = CHAIN.steadyMax;
    if (ctx.phase === 'chain' && (D.released || !D.tl || D.tl.ended)) ctx.next();
    else if (ctx.phase === 'after' && (!D.tl || D.tl.ended)) ctx.next();
  },
  resolve(ctx) {
    const D = ctx.data, tl = D.tl;
    if (!tl || D.fail) return { ok: false, reason: D.fail || 'refused' };
    if (!D.released) return { ok: false, reason: tl.why || 'cut short' };
    return { ok: true, result: { segments: tl.def.segments, launched: !!D.made?.launched, why: D.made?.why ?? null, defenders: D.defs.map((q) => q.name) } };
  },
  end(ctx) {
    const D = ctx.data;
    if (D.tl && !D.tl.ended) D.tl.cancel('ability end');
    if (D.R && D.R.state === 'live') D.R.end('done');
  },
});
function startChain(ctx) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine, D = ctx.data, pl = playOf(L), hoop = E.attackHoop(p);
  const hooks = L.hooks?.inputs ? L.hooks : null;
  D.director = directorFor(hooks);
  if (!D.director.world) D.director.configure({ world: L.world, engine: E, getMatch: () => E.match });
  D.selfStep = !hooks;
  // (play layer) everyone in it reserved as one transaction; the ball isn't (the dunk releases it the universal way)
  if (pl?.reserve) {
    const r = pl.reserve.take({ by: p, who: D.defs, ball: false, kind: IDS.chain, prio: 3, allow: [ACT.DUNK, ACT.LAYUP, ACT.SHOOT], allowAbilities: [IDS.chain], cancelOn: ['leave', 'dead'], stunOk: [p, ...D.defs] });
    if (!r.ok) { D.fail = r.reason || 'reserved'; return; }
    D.R = r.R;
  }
  iframes(ctx, CHAIN.maxDur, 'copycat.chain.iframes');
  occupy(ctx, [['lock', 0.02], ['chain', CHAIN.maxDur]], { protect: PLAY.chain.protect, move: 'scripted' });
  const def = multiDefenderUltimate({
    by: p, defenders: D.defs, hoop, segments: COPY_CHAIN_SEGMENTS, finish: { kind: 'dunk360', d: CHAIN.finishD }, pace: CHAIN.pace,
    style: { id: ID, title: 'COPY CHAIN', col: PALETTE.main, dark: PALETTE.dark, eye: PALETTE.white, light: PALETTE.pale },
    sim: {
      // the use was paid at the ability's commit; nothing more here
      commit: () => { ctx.emit('copycat:chain', { stage: 'start', defenders: D.defs.slice(), at: at(p) }); },
      // a defender beaten: stunned until the dunk has gone up (the sim decides; the pose shows it)
      beat: (info, { defender, segment }) => {
        const left = Math.max(0.3, (info.tl.simDur - info.simT) + CHAIN.after);
        const s = E.stun(defender, left, { by: p, source: IDS.chain, name: 'COPY CHAIN' });
        ctx.emit('copycat:chain', { stage: 'beat', segment, victim: defender, at: at(defender), resisted: !s });
        return { stunned: !!s };
      },
      // the release: ONE dunk through the sim (the universal finish, or the engine's exact launch on the old path)
      resolve: () => {
        if (!p.ball) return { made: false, launched: false, why: 'no ball' };
        release(ctx, 'dunk');
        // (request 14: the chain's protection carried into the finish it starts - it closed with the slot before)
        let ok = false, why = null;
        // (q14-protect3, n21: a finish out of dunk range is the shared jump shot - the chain's windows go into it too)
        const rows = PLAY.chain.protect.filter((w) => w[2] === 'chain');
        if (pl) { const k = pl.finish.kind(p); const r = k === 'jump' ? pl.shoot.begin(p, { aim: hoop.rimCenter ? hoop.rimCenter() : hoop, hold: true, protect: protectFinish(rows, { phases: SHOT_PHASES }) }) : pl.finish.begin(p, { kind: k, protect: protectFinish(rows) }); ok = !!(r.ok || r.buffered); why = r.reason || null; }
        else { const r = E.launchExact(p, hoop, { timeout: 1.5 }); ok = !!r.ok; why = r.reason || null; }
        ctx.emit('copycat:chain', { stage: 'dunk', at: at(p), ok });
        D.released = true; D.made = { launched: ok, why };
        return { made: ok ? undefined : false, launched: ok, why };
      },
      // the basket counts itself when the ball goes in (one ball, one score): nothing to register here
      score: () => null,
      cancel: () => { ctx.emit('copycat:chain', { stage: 'cancel' }); },
      restore: () => null,
    },
    onEnd: (e) => { if (D.R && D.R.state === 'live') D.R.end(e.why || 'done'); ctx.emit('copycat:chain', { stage: 'end', why: e.why, cancelled: !!e.cancelled }); },
  });
  if (def.ok === false) { D.fail = def.why; return; }
  const tl = D.director.play(def);
  if (!tl || tl.ok === false) { D.fail = tl?.why || 'refused'; if (D.R && D.R.state === 'live') D.R.end('refused'); return; }
  D.tl = tl;
}

// ---------------------------------------------------------------- the Style
registerStyle({
  id: ID, name: 'COPYCAT', title: 'The Perfect Imitator', rarity: 'mythic', burstClass: 'slasher',
  desc: 'Adaptable small forward who borrows the moves of everyone on the court (Basketball: Zero Copycat; Ryota Kise).',
  blurb: 'See every Style, copy any move, burst past whoever is in front.',
  palette: PALETTE,
  passive: null,                                    // All Seeing is information, not a stat (allSeeing)
  slots: { a1: IDS.copy, a2: IDS.flow },
  moves: [['C', 'COPY'], ['V', 'FLOWSTEP -> BURST'], ['G', 'PERFECT COPY'], ['C', '100% COPY'], ['B', 'COPY CHAIN'], ['-', 'ALL SEEING (passive)']],
  zoneInfo: [],
  zones: [],                                        // no Zone of its own (directive s.6.11): he wears any equipped Zone
  awakening: {
    id: IDS.awaken, name: AWAKEN.name, requires: null, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: IDS.copy100, a3: IDS.chain }, cine: IDS.awaken,
    check(ctx) { return ctx.p.ball ? null : TOAST.awakenBall; },
    end(ctx) { close100(ctx.p); },
  },
  ai: AI,
  dev: {
    forces: [
      { label: 'BURST: slasher', key: FORCE.cls, value: 'slasher' },
      { label: 'BURST: shooter', key: FORCE.cls, value: 'shooter' },
      ...['jackpot.luckyBounce', 'jackpot.jackpotSteal', 'sniper.perfectArc', 'sniper.quickRelease', 'lock.intercept', 'lock.handsUp', 'flash.dash', 'flash.quickstep'].map((id) => ({ label: `COPY: ${id}`, key: FORCE.pick, value: id })),
    ],
    // overlays (world pixels): the Copy cone, BURST's reach, Copy Chain's "in front", and each seen player's pool
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const d = aimOf(layer, p, {}), a0 = Math.atan2(d.y, d.x);
      for (const a of [a0 - COPY.cone, a0 + COPY.cone]) for (let r = 1; r <= 20; r += 0.7) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PALETTE.main);
      for (let i = 0; i < 40; i++) { const a = a0 - BURST.cone + (i / 39) * 2 * BURST.cone; dot(p.pos.x + Math.cos(a) * BURST.range, p.pos.y + Math.sin(a) * BURST.range, PALETTE.orange); }
      if (p.anime?.awaken?.active) for (let i = 0; i < 40; i++) { const a = a0 - CHAIN.cone + (i / 39) * 2 * CHAIN.cone; dot(p.pos.x + Math.cos(a) * CHAIN.range, p.pos.y + Math.sin(a) * CHAIN.range, PALETTE.white); }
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
export { AI, classOf, getStyle };
