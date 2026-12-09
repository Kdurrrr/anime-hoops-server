// GHOUL - kagune steals, dashes and a full-court shot (request 13 section 21; docs/anime/ghoul.md; evidence
// docs/research/bbz-styles4-ghoul.md, Xfp8qbrhZDo). Gameplay only: registers the Style, its abilities, its Zone and
// its live Awakening on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation.
//
//   C  (on ball)  ghoul.tendrilRampage   TENDRIL RAMPAGE: on their half, a defender in front: the kagune lash, a dash
//                                        past him with the ball, he is stunned. Near the hoop C becomes TENDRIL FADE
//   C  follow-up  ghoul.tendrilFade      TENDRIL FADE: a step back and the fade (an assist on his own odds)
//   C  (off ball) ghoul.hungeredPressure HUNGERED PRESSURE: a carrier within 12 ft: the kagune take it, then a dash on
//   V             ghoul.kaguneLeap       KAGUNE LEAP: a long dash. Off the ball (on the half he defends) it ends in a
//                                        steal of a carrier within reach -> V becomes KAGUNE DRIVE
//   V  follow-up  ghoul.kaguneDrive      KAGUNE DRIVE: another dash forward with the ball; those close at its end stunned
//   G             GHOUL                  the Awakening (no ball): four segmented kagune emerge (live, 3 s; not kept after)
//   C  (awakened) ghoul.predatorsGrasp   PREDATOR'S GRASP: a carrier within 14 ft: the kagune grab the ball back to him
//   B  (awakened) ghoul.centipedeFastbreak CENTIPEDE FASTBREAK: no ball, on his defending half, a carrier close: the kagune
//                                        take the ball, he turns and launches it at the far rim - worth 3 (play.score)
//   T             ghoul.hunger           HUNGER: faster; each block or steal of his has a 15% roll to move 15% of his
//                                        running cooldowns onto the victim; a kagune at his back (cosmetic)
// Every outcome is decided here in sim code and emitted as 'ghoul:*' bus events with exact positions. Determinism:
// rolls on the runs' / the Zone's own streams only; sim time.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility, getAbility, entryIds } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND } from '../../play/contracts.js';
import { SHOOT_EV, faceBody } from '../../play/shoot.js';
import { registerAttack, GUARD_CATS } from '../../play/guard.js';
import { registerLiveScript } from '../../live/scripts/index.js';
import { ID, PALETTE, RAMPAGE, TFADE, PRESSURE, LEAP, DRIVE, AWAKEN, GRASP, CENTIPEDE, HUNGER } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, assistedShot, SURE } from './play.js';
import { unit, D2, rimOf } from './court.js';
import { enemyHolder, rimD, rampageTarget, pressureTarget, graspTarget, centipedeTarget, leapOffOk } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import LIVE from './live.js';
import { moveBusy } from '../../core/moves.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y, z: p.z || 0 });
const NEED_PLAY = 'needs the play layer';
const now = (ctx) => ctx.layer.now();
const eidOf = (ctx, move) => `ghoul.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const refreshMods = (pl, p) => { try { pl?.mods?.refresh?.(p); } catch { /* (no mods) */ } };
const isHuman = (L, p) => { const pl = playOf(L); return pl ? !!pl.input?.isHuman?.(p) : !!p.isPlayer; };
function stickOf(L, p) { const g = L.gate, d = g?.stick ? g.stick(p) : g?.rawInput?.(p)?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null; }
function on(ctx, type, fn) { const off = ctx.bus.on(type, fn); ctx.onEnd(off); return off; }

registerAttack('ghoul.tendrilRampage', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
registerAttack('ghoul.kaguneDrive', { family: 'stun', against: [GUARD_CATS.CONTROL, PROT.CINE] });
for (const id of ['ghoul.hungeredPressure', 'ghoul.kaguneLeap', 'ghoul.predatorsGrasp', 'ghoul.centipedeFastbreak']) registerAttack(id, { family: 'steal', against: [PROT.STEAL_ABILITY, PROT.BALL, PROT.CINE] });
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
function whileHeld(ctx, slot, id, win) {
  const p = ctx.p, L = ctx.layer, E = ctx.engine, t1 = L.now() + win;
  const tick = () => {
    if (p.anime?.slots?.[slot]?.followup?.id !== id || L.now() > t1) return;
    if (!p.ball) { L.abilities.expireFollowups(p, 'ball gone'); return; }
    E.after(0.1, tick);
  };
  E.after(0.1, tick);
}
// a steal by the kagune: guarded, through the ball's authority -> bool
function kaguneSteal(ctx, q, how = 'steal') {
  const pl = playOf(ctx.layer), p = ctx.p;
  if (!q?.ball || !guardOpen(pl, q, ctx.ab.id, p)) return false;
  return !!pl.ball.transfer(q, p, how)?.ok;
}
const KAGUNE = 'ghoul.kagune';
const kaguneProps = (n, id) => [{ id, kind: KAGUNE, at: 'back', n, h: n > 1 ? 3.6 : 3.0, col: PALETTE.crimson, col2: PALETTE.red, px: 3 }];

// ================================================================ C (on ball): TENDRIL RAMPAGE
registerAbility({
  id: 'ghoul.tendrilRampage', name: 'TENDRIL RAMPAGE', kind: 'base', cooldown: RAMPAGE.cooldown, icon: ICONS.tendrilRampage,
  ai: { cat: 'move', risk: 0.25, dist: RAMPAGE.range },
  desc: 'On their half with a defender in front: the kagune lash out and you tear past him - he is left standing. Near the hoop, C becomes Tendril Fade.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['lash', RAMPAGE.lash], ['dash', RAMPAGE.dash], ['recover', 0.08]],
  commitAt: 'lash', resolveAt: { phase: 'recover', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a dash past a defender and a stun; Tendril Fade follows only in Ghoul\'s kit', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (moveBusy(p)) return 'busy';
    const T = rampageTarget(p, ctx.engine);
    if (T.why) return T.why;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, q = rampageTarget(p, E).q;
    D.eid = eidOf(ctx, 'tendrilRampage'); D.q = q;
    const F = toRim(p, E), R = { x: -F.y, y: F.x };
    const s = Math.sign((p.pos.x - q.pos.x) * R.x + (p.pos.y - q.pos.y) * R.y) || ((p.dr?.hand ?? 1) >= 0 ? 1 : -1);
    D.to = E.clampToBounds(q.pos.x + F.x * RAMPAGE.past + R.x * s * RAMPAGE.side, q.pos.y + F.y * RAMPAGE.past + R.y * s * RAMPAGE.side, 1);
    D.face = Math.atan2(F.y, F.x);
    occupy(ctx, [['lash', RAMPAGE.lash], ['dash', RAMPAGE.dash]], { protect: DRIB(['lash', 'dash']), move: 'scripted' });
    p.vel.x = 0; p.vel.y = 0; faceBody(p, D.face);
    ctx.emit('ghoul:tendrilRampage', { stage: 'lash', at: at(p), victim: q, victimAt: at(q), eid: D.eid });
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data;
      D.to = leg(ctx, D.to, RAMPAGE.dash * 0.9, D.face);
      ctx.emit('ghoul:tendrilRampage', { stage: 'dash', at: at(p), to: { ...D.to, z: 0 }, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    stopLeg(ctx, 'plant'); release(ctx, 'done');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    let stunned = false;
    if (q && E.inPlay(q) && !q.down && guardOpen(pl, q, ctx.ab.id, p)) stunned = !!E.stun(q, RAMPAGE.stun, { by: p, source: ctx.ab.id, name: 'TENDRIL RAMPAGE' });
    const near = !ctx.borrowed && rimD(p, E) <= RAMPAGE.fadeD;
    ctx.emit('ghoul:tendrilRampage', { stage: 'past', at: at(p), victim: q, victimAt: q ? at(q) : null, stunned, fade: near, eid: D.eid });
    if (near) whileHeld(ctx, 'a1', 'ghoul.tendrilFade', RAMPAGE.fadeWindow);
    return { ok: true, result: { stunned, fade: near }, followup: near ? 'ghoul.tendrilFade' : null, followupWindow: RAMPAGE.fadeWindow };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});
registerAbility({
  id: 'ghoul.tendrilFade', name: 'TENDRIL FADE', kind: 'followup', cooldown: 0, icon: ICONS.tendrilFade,
  ai: { cat: 'shot', risk: 0.2 },
  desc: 'After the rampage, near the hoop: the kagune brace you and you fade away into the jumper.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['back', TFADE.back], ['shot', 2.4]],
  commitAt: 'back', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  followupWindow: RAMPAGE.fadeWindow,
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; if (!ctx.engine.attackHoop(ctx.p)) return 'no hoop'; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'tendrilFade'); D.hoop = E.attackHoop(p);
    const F = toRim(p, E); D.away = { x: -F.x, y: -F.y }; D.face = Math.atan2(F.y, F.x);
    occupy(ctx, [['back', TFADE.back]], { protect: DRIB(['back']), move: 'scripted' });
    leg(ctx, { x: p.pos.x + D.away.x * TFADE.len, y: p.pos.y + D.away.y * TFADE.len }, TFADE.back * 0.9, D.face);
    ctx.emit('ghoul:tendrilFade', { stage: 'back', at: at(p), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'shot'); release(ctx, 'shot');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    faceBody(p, D.face);
    scoreLater(ctx, 'ghoul:tendrilFade', D.eid, 4);
    on(ctx, SHOOT_EV.RELEASE, (e) => { if (e.who === p) ctx.layer.status.remove(p, SURE, 'released'); });
    const r = assistedShot(ctx, p, { hoop: D.hoop, assist: TFADE.assist, dur: 2.2, dir: D.away, source: ctx.ab.id });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no shot' };
    D.t1 = now(ctx);
    ctx.emit('ghoul:tendrilFade', { stage: 'shot', at: at(p), eid: D.eid });
    return { ok: true, result: {} };
  },
  step(ctx) { const pl = playOf(ctx.layer); if (ctx.phase === 'shot' && ctx.data.t1 != null && now(ctx) - ctx.data.t1 > 0.1 && !pl?.actions.is(ctx.p, ACT.SHOOT)) ctx.next(); },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ C (off ball): HUNGERED PRESSURE
registerAbility({
  id: 'ghoul.hungeredPressure', name: 'HUNGERED PRESSURE', kind: 'base', cooldown: PRESSURE.cooldown, icon: ICONS.hungeredPressure,
  ai: { cat: 'steal', risk: 0.3, dist: PRESSURE.range },
  desc: 'A carrier within medium range: the kagune burst at him and take the ball - then you tear off on a dash.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['lunge', PRESSURE.lunge], ['take', 0.04], ['dash', PRESSURE.dash]],
  commitAt: 'lunge', resolveAt: { phase: 'take', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a ranged steal and a dash on the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = pressureTarget(p, ctx.engine);
    if (T.why) return T.why;
    if (!guardOpen(pl, T.q, 'ghoul.hungeredPressure', p)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, q = pressureTarget(p, ctx.engine).q;
    D.eid = eidOf(ctx, 'hungeredPressure'); D.q = q;
    occupy(ctx, [['lunge', PRESSURE.lunge], ['take', 0.04], ['dash', PRESSURE.dash]], { move: 'scripted' });
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    ctx.emit('ghoul:hungeredPressure', { stage: 'lunge', at: at(p), victim: q, victimAt: at(q), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q;
    const ok = kaguneSteal(ctx, q);
    ctx.emit('ghoul:hungeredPressure', { stage: ok ? 'steal' : 'whiff', at: at(p), victim: q, victimAt: at(q), eid: D.eid });
    if (!ok) { release(ctx, 'whiff'); return { ok: false, reason: q?.ball ? 'protected' : 'no ball' }; }
    D.stole = true;
    return { ok: true, result: { victim: q.name } };
  },
  enter: {
    dash(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine;
      if (!D.stole || !p.ball) return;
      const F = aimOf(ctx, toRim(p, E)), face = Math.atan2(F.y, F.x);
      const to = leg(ctx, { x: p.pos.x + F.x * PRESSURE.len, y: p.pos.y + F.y * PRESSURE.len }, PRESSURE.dash * 0.9, face);
      ctx.emit('ghoul:hungeredPressure', { stage: 'dash', at: at(p), to: { ...to, z: 0 }, dir: F, eid: D.eid });
    },
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ V: KAGUNE LEAP (+ KAGUNE DRIVE)
registerAbility({
  id: 'ghoul.kaguneLeap', name: 'KAGUNE LEAP', kind: 'base', cooldown: LEAP.cooldown, icon: ICONS.kaguneLeap,
  ai: { cat: 'move', risk: 0.25, dist: LEAP.len },
  desc: 'A long kagune-driven dash. Off the ball, on your own half, it ends by ripping the ball from a carrier in reach - and V becomes Kagune Drive.',
  requires: { airborne: false },
  target: { kind: 'none' },
  phases: [['wind', LEAP.wind], ['leap', LEAP.dash], ['land', 0.08]],
  commitAt: 'wind', resolveAt: { phase: 'land', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'refund',
  copy: { ok: true, why: 'works alone: a long dash, and off the ball a steal at its end; Kagune Drive stays Ghoul\'s', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEED_PLAY;
    if (p.ball && moveBusy(p)) return 'busy';
    if (!p.ball) { const w = leapOffOk(p, ctx.engine); if (w) return w; }
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'kaguneLeap'); D.withBall = !!p.ball;
    // off the ball it hunts the carrier (when he is within the leap's reach); else the stick / intent / the rim line
    const H = !p.ball ? enemyHolder(p, E) : null;
    const hunt = H && D2(H.pos, p.pos) <= LEAP.len + LEAP.reach ? H : null;
    const dflt = hunt ? unit(hunt.pos.x - p.pos.x, hunt.pos.y - p.pos.y) : p.ball ? toRim(p, E) : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) };
    D.dir = hunt ? dflt : aimOf(ctx, dflt);
    const len = hunt ? Math.max(0, D2(hunt.pos, p.pos) - 2) : LEAP.len;
    D.to = E.clampToBounds(p.pos.x + D.dir.x * len, p.pos.y + D.dir.y * len, 1);
    D.face = Math.atan2(D.dir.y, D.dir.x);
    occupy(ctx, [['wind', LEAP.wind], ['leap', LEAP.dash]], { protect: p.ball ? DRIB(['wind', 'leap']) : [], move: 'scripted' });
    faceBody(p, D.face);
    ctx.emit('ghoul:kaguneLeap', { stage: 'wind', at: at(p), dir: D.dir, ball: D.withBall, eid: D.eid });
  },
  enter: {
    leap(ctx) {
      const p = ctx.p, D = ctx.data;
      D.to = leg(ctx, D.to, LEAP.dash * 0.92, D.face);
      ctx.emit('ghoul:kaguneLeap', { stage: 'leap', at: at(p), to: { ...D.to, z: 0 }, dir: D.dir, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    stopLeg(ctx, 'land'); release(ctx, 'land');
    if (D.withBall) {
      ctx.emit('ghoul:kaguneLeap', { stage: 'land', at: at(p), eid: D.eid });
      return p.ball ? { ok: true, result: { steal: false } } : { ok: false, reason: 'ball lost' };
    }
    const q = enemyHolder(p, E);
    const ok = !!q && D2(q.pos, p.pos) <= LEAP.reach && kaguneSteal(ctx, q);
    ctx.emit('ghoul:kaguneLeap', { stage: ok ? 'steal' : 'land', at: at(p), victim: ok ? q : null, victimAt: ok ? at(q) : null, eid: D.eid });
    if (!ok) return { ok: true, result: { steal: false } };
    const f = ctx.borrowed ? null : 'ghoul.kaguneDrive';
    if (f) whileHeld(ctx, 'a2', f, LEAP.driveWindow);
    return { ok: true, result: { steal: true, victim: q.name }, followup: f, followupWindow: LEAP.driveWindow };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});
registerAbility({
  id: 'ghoul.kaguneDrive', name: 'KAGUNE DRIVE', kind: 'followup', cooldown: 0, icon: ICONS.kaguneDrive,
  ai: { cat: 'move', risk: 0.2, dist: DRIVE.len },
  desc: 'After a Kagune Leap steal: another dash forward with the ball - anyone close where you stop is stunned.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['drive', DRIVE.dash], ['stun', 0.08]],
  commitAt: 'drive', resolveAt: { phase: 'stun', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  whiff: 'refund',
  followupWindow: LEAP.driveWindow,
  check(ctx) { if (!playOf(ctx.layer)) return NEED_PLAY; return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'kaguneDrive');
    D.dir = aimOf(ctx, toRim(p, E)); D.face = Math.atan2(D.dir.y, D.dir.x);
    occupy(ctx, [['drive', DRIVE.dash]], { protect: DRIB(['drive']), move: 'scripted' });
    D.to = leg(ctx, { x: p.pos.x + D.dir.x * DRIVE.len, y: p.pos.y + D.dir.y * DRIVE.len }, DRIVE.dash * 0.9, D.face);
    ctx.emit('ghoul:kaguneDrive', { stage: 'drive', at: at(p), to: { ...D.to, z: 0 }, dir: D.dir, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    stopLeg(ctx, 'stop'); release(ctx, 'stop');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    const victims = [];
    for (const q of E.opponentsOf(p)) {
      if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > DRIVE.stunR || !guardOpen(pl, q, 'ghoul.kaguneDrive', p)) continue;
      if (E.stun(q, DRIVE.stun, { by: p, source: ctx.ab.id, name: 'KAGUNE DRIVE' })) victims.push(q);
    }
    ctx.emit('ghoul:kaguneDrive', { stage: 'stun', at: at(p), victims, victimsAt: victims.map(at), eid: ctx.data.eid });
    return { ok: true, result: { stunned: victims.map((q) => q.name) } };
  },
  end(ctx) { stopLeg(ctx, 'end'); },
});

// ================================================================ awakened C: PREDATOR'S GRASP
registerAbility({
  id: 'ghoul.predatorsGrasp', name: 'PREDATOR\'S GRASP', kind: 'awakened', cooldown: GRASP.cooldown, icon: ICONS.predatorsGrasp,
  ai: { cat: 'steal', risk: 0.2, dist: GRASP.range },
  desc: 'The carrier close: the kagune shoot out, seize the ball and drag it back to your hands.',
  requires: { ball: 'none', awakened: true },
  target: { kind: 'none' },
  phases: [['reach', GRASP.reach], ['pull', GRASP.pull]],
  commitAt: 'reach', resolveAt: { phase: 'pull', at: 0 },
  cancelOn: ['stun', 'dead'],
  whiff: 'full',
  copy: { ok: false, why: 'an awakened move tied to Ghoul\'s Awakening' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = graspTarget(p, ctx.engine);
    if (T.why) return T.why;
    if (!guardOpen(pl, T.q, 'ghoul.predatorsGrasp', p)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, q = graspTarget(p, ctx.engine).q;
    D.eid = eidOf(ctx, 'predatorsGrasp'); D.q = q;
    occupy(ctx, [['reach', GRASP.reach]], { move: 'locked' });
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    ctx.emit('ghoul:predatorsGrasp', { stage: 'reach', at: at(p), victim: q, victimAt: at(q), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q;
    release(ctx, 'pull');
    const from = q ? at(q) : null, ok = kaguneSteal(ctx, q, 'pull');
    ctx.emit('ghoul:predatorsGrasp', { stage: ok ? 'pull' : 'whiff', at: at(p), from, victim: q, eid: D.eid });
    return ok ? { ok: true, result: { victim: q.name } } : { ok: false, reason: q?.ball ? 'protected' : 'no ball' };
  },
});

// ================================================================ awakened B: CENTIPEDE FASTBREAK
registerAbility({
  id: 'ghoul.centipedeFastbreak', name: 'CENTIPEDE FASTBREAK', kind: 'awakened', cooldown: CENTIPEDE.cooldown, icon: ICONS.centipedeFastbreak,
  ai: { cat: 'shot', risk: 0.1, dist: CENTIPEDE.range },
  desc: 'Without the ball, on your own half, a carrier close: the kagune rip the ball away, you turn and launch it at the far rim. Worth 3.',
  requires: { ball: 'none', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['grab', CENTIPEDE.grab], ['turn', CENTIPEDE.turn], ['shot', 3.2]],
  commitAt: 'grab', resolveAt: { phase: 'turn', at: 0 },
  cancelOn: ['dead'],
  interruptible: false,
  whiff: 'refund',
  copy: { ok: false, why: 'an awakened set piece tied to Ghoul\'s Awakening' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEED_PLAY;
    const T = centipedeTarget(p, ctx.engine);
    if (T.why) return T.why;
    if (!guardOpen(pl, T.q, 'ghoul.centipedeFastbreak', p)) return 'protected';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), q = centipedeTarget(p, ctx.engine).q;
    D.eid = eidOf(ctx, 'centipedeFastbreak'); D.q = q;
    occupy(ctx, [['grab', CENTIPEDE.grab], ['turn', CENTIPEDE.turn]], { move: 'locked' });
    pl.protect.open(p, PROT.CINE, { dur: CENTIPEDE.grab + CENTIPEDE.turn, source: ctx.ab.id });
    faceBody(p, Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x));
    ctx.emit('ghoul:centipedeFastbreak', { stage: 'grab', at: at(p), victim: q, victimAt: at(q), eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, q = D.q;
    const from = q ? at(q) : null, ok = kaguneSteal(ctx, q, 'steal');
    ctx.emit('ghoul:centipedeFastbreak', { stage: ok ? 'take' : 'whiff', at: at(p), from, victim: q, eid: D.eid });
    if (!ok) return { ok: false, reason: q?.ball ? 'protected' : 'no ball' };
    D.hoop = ctx.engine.attackHoop(p);
    if (D.hoop) { const c = rimOf(D.hoop); faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x)); }
    return { ok: true, result: { victim: q.name } };
  },
  enter: {
    shot(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      release(ctx, 'shot');
      if (!p.ball || !D.hoop) return;
      // the long shot: its own scoring transaction (3, whatever the distance), bound to the released ball, once
      const T = pl.score.open({ by: p, pts: CENTIPEDE.pts, source: ctx.ab.id, kind: 'ghoul.centipede', dur: 9 }), eid = D.eid;
      D.T = T;
      // (q14-protect3, n30: the kagune launch is no jump shot an ordinary hand can meet - the grab and turn were
      // cinematic (PROT.CINE), and the launch refuses ordinary blocks and steals for the shot's run, then ordinary tips
      // for the ball's flight until its transaction closes; ability counters still meet it, and it can still miss)
      const psrc = `${ctx.ab.id}#prot`;
      pl.block.unblockable(p, { by: 'ordinary', dur: 2.6, source: psrc, untilAct: ACT.SHOOT });
      pl.protect.open(p, PROT.STEAL, { dur: 2.6, source: psrc, untilAct: ACT.SHOOT });
      on(ctx, SHOOT_EV.RELEASE, (e) => {
        if (e.who !== p || D.released) return;
        D.released = true;
        pl.protect.open(p, PROT.BLOCK, { dur: 3, source: `${psrc}.flight` });
        ctx.layer.status.remove(p, SURE, 'released');
        if (e.rec) T.bindShot(e.rec, { pts: CENTIPEDE.pts, onMiss: 'none' });
        ctx.emit('ghoul:centipedeFastbreak', { stage: 'release', at: at(p), hoop: rimOf(D.hoop), eid });
      });
      let offA = null, offC = null;
      const offAll = () => { offA?.(); offC?.(); pl.protect.closeSource(p, `${psrc}.flight`, 'judged'); };
      offA = ctx.bus.on('score:award', (e) => { if (e.T === T) { offAll(); ctx.layer.bus.emit('ghoul:centipedeFastbreak', { who: p, stage: 'score', at: at(p), points: e.pts, eid }); } });
      offC = ctx.bus.on('score:cancel', (e) => { if (e.T === T) offAll(); });
      ctx.engine.after(10, offAll);
      const r = assistedShot(ctx, p, { hoop: D.hoop, assist: CENTIPEDE.assist, dur: 2.6, source: ctx.ab.id, maxMul: CENTIPEDE.maxMul });
      if (!r?.ok && !r?.buffered) { T.cancel('no shot'); D.noShot = true; return; }
      D.t1 = now(ctx);
      ctx.onEnd(() => { if (T.state === 'open' && !D.released) T.cancel('no release'); });
      ctx.emit('ghoul:centipedeFastbreak', { stage: 'launch', at: at(p), D: +D2(rimOf(D.hoop), p.pos).toFixed(1), eid });
    },
  },
  step(ctx) {
    const pl = playOf(ctx.layer), D = ctx.data;
    if (ctx.phase === 'shot' && (D.noShot || !ctx.p.ball && !D.t1 || (D.t1 != null && now(ctx) - D.t1 > 0.1 && !pl?.actions.is(ctx.p, ACT.SHOOT)))) ctx.next();
  },
});

// ================================================================ T: Zone HUNGER
export const HUNGER_STATUS = 'ghoul.hunger.body';
registerZone({
  id: 'ghoul.hunger', name: 'HUNGER', style: ID, dur: HUNGER.dur,
  blurb: 'Faster; each block or steal has a 15% chance to take 15% off your cooldowns and add it onto the victim\'s.',
  components: [
    { id: 'speed', kind: 'general', tag: 'athletic', text: 'Increased speed overall' },
    { id: 'feed', kind: 'general', tag: 'defense', text: 'A block or steal: 15% chance - 15% of your running cooldowns move onto the victim' },
    { id: 'kagune', kind: 'general', tag: 'visual', text: 'A kagune at your back (its blocking is unknown: not built)' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), L = ctx.layer, D = ctx.data, rng = ctx.rng;
    ctx.apply(p, { id: HUNGER_STATUS, name: 'HUNGER', cat: 'buff', family: 'ghoul.hunger', source: 'ghoul.hunger', by: p, dur: ctx.left,
      caps: { 'pp.move.run': { mul: HUNGER.speed }, 'pp.move.ballRun': { mul: HUNGER.speed } } });
    pl?.forms?.set?.(p, { id: 'ghoul.hunger', source: 'ghoul.hunger', by: p, dur: ctx.left, name: null, props: kaguneProps(1, 'hunger') });
    refreshMods(pl, p);
    const feed = (q, how) => {
      if (!q || q === p || L.engine.sameTeam(q, p) || !p.anime) return;
      const roll = rng.next();
      if (roll >= HUNGER.chance) { L.bus.emit('ghoul:hunger', { who: p, stage: 'roll', at: at(p), how, hit: false }); return; }
      // every move of his on a running cooldown (whatever the slot shows now: the steal just put the ball in his hands)
      const moved = {}, rec = p.anime, A = rec.awaken?.active ? rec.style?.awakening : null;
      for (const s of ['a1', 'a2', 'a3']) {
        const ids = [...new Set([...entryIds(rec.style?.slots?.[s]), ...entryIds(A?.slots?.[s])])];
        for (const id of ids) {
          const ab = getAbility(id);
          if (!ab) continue;
          const st = L.abilities.stateOf(p, ab);
          if (!(st.cd > 0)) continue;
          const take = st.cd * HUNGER.share;
          st.cd -= take;
          // onto the victim's move in the same slot (what it holds for him now)
          const qid = q.anime ? L.abilities.base(q, s) : null, qab = qid ? getAbility(qid) : null;
          if (qab) { const qs = L.abilities.stateOf(q, qab); qs.cd = Math.max(0, qs.cd) + take; qs.cdMax = Math.max(qs.cdMax || 0, qs.cd); }
          moved[id] = +take.toFixed(2);
        }
      }
      L.bus.emit('ghoul:hunger', { who: p, stage: 'feed', at: at(p), victim: q, victimAt: at(q), how, moved });
    };
    D.offs = [
      L.bus.on(EV.BLOCK, (e) => { if (e.who === p) feed(e.shooter, 'block'); }),
      L.bus.on(EV.TRANSFER, (e) => { if (e.who === p && e.how === 'steal' && e.from) feed(e.from, 'steal'); }),
    ];
    ctx.emit('ghoul:hunger', { stage: 'on', at: at(p) });
  },
  end(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer), D = ctx.data;
    for (const o of D.offs || []) o();
    D.offs = null;
    ctx.layer.status.remove(p, HUNGER_STATUS, 'zone end');
    pl?.forms?.end?.(p, 'ghoul.hunger', 'zone end');
    refreshMods(pl, p);
    ctx.emit('ghoul:hunger', { stage: 'off', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'GHOUL', title: 'The Hunger', rarity: 'limited', limited: true,
  desc: 'The hunger never fades and the kagune is always ready (Basketball: Zero, Ghoul). Get too close with the ball and it becomes the next meal.',
  blurb: 'Tendril Rampage and its fade, Hungered Pressure, Kagune Leap and Drive; awakened Predator\'s Grasp and the full-court Centipede Fastbreak.',
  palette: PALETTE,
  passive: null,
  slots: { a1: { onBall: 'ghoul.tendrilRampage', offBall: 'ghoul.hungeredPressure' }, a2: 'ghoul.kaguneLeap' },
  moves: [['C', 'TENDRIL RAMPAGE (with the ball) -> TENDRIL FADE near the hoop'], ['C', 'HUNGERED PRESSURE (without)'], ['V', 'KAGUNE LEAP -> KAGUNE DRIVE after a steal'],
    ['G', `${AWAKEN.name} (without the ball)`], ['C', 'PREDATOR\'S GRASP (awakened)'], ['B', 'CENTIPEDE FASTBREAK (awakened, without)'], ['T', 'HUNGER']],
  zoneInfo: [{ id: 'ghoul.hunger', name: 'HUNGER', blurb: 'Faster; blocks and steals may feed your cooldowns to the victim.' }],
  zones: ['ghoul.hunger'],
  awakening: {
    id: 'ghoul.awaken', name: AWAKEN.name, requires: { ball: 'none' }, dur: AWAKEN.dur, hold: AWAKEN.hold,
    slots: { a1: 'ghoul.predatorsGrasp', a2: 'ghoul.kaguneLeap', a3: 'ghoul.centipedeFastbreak' }, cine: AWAKEN.cine,
    start(ctx) {
      // the four kagune emerge for the length of the emergence only ("where's my tails": none are kept after)
      playOf(ctx.layer)?.forms?.set?.(ctx.p, { id: 'ghoul.emerge', source: 'ghoul.awaken', by: ctx.p, dur: AWAKEN.hold + 0.4, name: null, props: kaguneProps(AWAKEN.kagune, 'emerge') });
      ctx.emit('ghoul:awaken', { stage: 'start', at: at(ctx.p) });
    },
    end(ctx, why) { playOf(ctx.layer)?.forms?.end?.(ctx.p, 'ghoul.emerge', why); ctx.emit('ghoul:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
export { AI, KAGUNE };
