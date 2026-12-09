// ACE - the Unpredictable Prodigy (directive 10 §6; docs/anime/ace.md). Gameplay only: registers the Style, its
// abilities and its Zones on import, headless-safe (no DOM, no canvas). install(anime) loads the presentation (fx.js,
// sfx.js, cine.js) on the page.
//
//   C  (on ball)  ace.drive      ATHLETIC DRIVE: a long steerable drive (loose stance, first step, the drive, the plant).
//                                Steal attempts into it hit DRIBBLE frames (the stealer is ankle-broken, Ace keeps the
//                                ball); the first opponent met in front is knocked down ONCE; near the rim (a real
//                                finishing spot) it turns into the shared dunk; otherwise it ends dribbling, ball kept.
//                                Works with nobody around (a movement move).
//   C  (off ball) ace.instinct   INSTINCT DASH: a fast pursuit of the ball (loose, in the air, predicted) or its carrier,
//                                re-aimed every 0.1 s under a turn-rate limit; i-frames; ends on reaching it. It never
//                                takes the action slot, so a real jump (a block) can start mid-dash. One cooldown with
//                                Athletic Drive (registerSharedCooldown).
//   V             ace.fade       ATHLETIC FADE: two crossovers, a dash to the side, the universal jump shot with a share
//                                of its miss chance forgiven (only released near / past the arc). Steal-proof through the
//                                crosses and the dash; knocks one opponent in front down.
//   G             THE BEST OF THE BEST  the Awakening (possession) - C 100% Drive, V Too Easy, B Missile, one use each
//   C  (awakened) ace.hundred    100% DRIVE: own side only ("Wrong side of court!"); A07's planning hold (the match
//                                held, the clock stopped, the ball reserved) while the stick steers a bounded route; it
//                                commits on a C re-press, the full length or the timeout; Ace runs it (~2.7 s full),
//                                knocking down the defenders on it once each; ending in the paint = the shared dunk (2).
//   V  (awakened) ace.tooEasy    TOO EASY: ball + inside the paint + an opponent close: one reserved, authoritative
//                                sequence - seven distinct escalating crossovers with the defender held, a leap over
//                                him (real elevation) and the shared dunk. No ankle-break rewards.
//   B  (awakened) ace.missile    MISSILE: a hop to the left and a very fast throw-shot, 2 or 3 by the spot; refused
//                                "Too far away from hoop!"; ordinary blocks can't touch it, ability blocks can.
//   T             ace.streetDribbler STREET DRIBBLER: +1 ordinary dribble charge, faster with the ball
//   (T)           ace.formless   FORMLESS (Limited): registered hidden, off the pool unless FORMLESS.enabled
//
// Everything outcome-bearing goes through the play layer: the ball authority (play.ball), the action slot with
// protection windows, play.reserve, play.plan, play.ankle, play.finish (the shared dunk / DunkImpact, Ace's style id on
// the dunk source). Every ability emits 'ace:*' bus events with exact positions; fx / sfx / cine draw from them and
// decide nothing. Seeded streams only. With the play layer off (the old Styles path), Drive, Instinct, Fade and Missile
// use the engine recipes; 100% Drive and Too Easy refuse cleanly ('needs the play layer').
import { registerStyle, registerZone, setZoneEnabled } from '../../core/style.js';
import { registerAbility, registerSharedCooldown } from '../../core/ability.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE } from '../../play/contracts.js';
import { solveFlight, rimOf, airborne, faceBody } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, DRIVE, INSTINCT, FADE, AWAKEN, HUNDRED, TOO_EASY, MISSILE, STREET, FORMLESS, PLAY, FORCE, RNG, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release, protectRun } from './play.js';
import { unit, fwdOf, D2, wrap, turnToward, aimOf, rimOfP, rimDist, whereOf, inPaint, inFront, opponentInFront, routeLen, ownSide } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';

const at = (p) => ({ x: p.pos.x, y: p.pos.y });
const r2 = (v) => Math.round(v * 100) / 100;
const NEEDS_PLAY = 'needs the play layer';
// the move's event id (cine keys, late joiners): ace.<move>@<athlete key>@<tick at 120 Hz>
const eidOf = (ctx, move) => `ace.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const immuneMap = (list) => Object.fromEntries(list.map((c) => [c, true]));
const isHuman = (ctx) => { const pl = playOf(ctx.layer); return pl ? !!pl.input?.isHuman?.(ctx.p) : !!ctx.p.isPlayer; };
// the human's raw stick (the gate keeps it while a dash drives the body), null when neutral
function stickOf(ctx) {
  const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null;
}

// body phasing past one athlete while a run asks for it (a knocked-down defender, Too Easy's leap)
function phaseVs(ctx, q) {
  ctx.data.phased ||= new Set();
  if (ctx.data.phased.has(q)) return;
  ctx.data.phased.add(q);
  const p = ctx.p;
  const off = ctx.engine.addBodyPairFilter((a, b) => ((a === p && b === q) || (a === q && b === p) ? false : undefined));
  ctx.onEnd(off);
}
// one knockdown of q by Ace (the universal ankle-break fall; 'resist' when q is immune). -> bool
function knockDown(ctx, q, dir) {
  const pl = playOf(ctx.layer), p = ctx.p;
  const r = pl ? pl.ankle.trigger(q, p, { cause: CAUSE.ABILITY_ANKLE, dir, source: ctx.ab.id })
    : { ok: !!ctx.engine.knockdown(q, 1.4, dir, { by: p, source: ctx.ab.id, cause: CAUSE.ABILITY_ANKLE }) };
  phaseVs(ctx, q);
  return !!r?.ok;
}
// the forward knockdown rule shared by Drive and Fade: the first opponent met in the cone, tried once per opponent,
// at most `max` landed per run (never every frame)
function forwardKnock(ctx, dir, { range, cone, max }, evType) {
  const D = ctx.data;
  D.tried ||= new Set(); D.knocked ||= 0;
  if (D.knocked >= max) return null;
  const f = opponentInFront(ctx.p, ctx.engine, dir, { range, cone, skip: D.tried });
  if (!f) return null;
  D.tried.add(f.q);
  const ok = knockDown(ctx, f.q, dir);
  if (ok) D.knocked++;
  ctx.emit(evType, { stage: 'knock', at: at(ctx.p), victim: f.q, victimAt: at(f.q), ok, eid: D.eid });
  return f.q;
}
// a dash leg: the play layer's dash (carry, the speed it asks), else the engine's drive
function leg(ctx, { dir, speed, dur, ball = 'carry', face = null }) {
  const pl = playOf(ctx.layer), p = ctx.p;
  const r = pl ? pl.move.dash(p, { dir, speed, dur, ball, face: face ?? undefined, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, { dir, speed, dur, ball });
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }

// ================================================================ C (on ball): ATHLETIC DRIVE
// the heading the drive wants now: a human's stick (directional influence), else the AI's chosen direction, else the rim
function driveWant(ctx) {
  const p = ctx.p, D = ctx.data;
  if (isHuman(ctx)) { const s = stickOf(ctx); return s ? Math.atan2(s.y, s.x) : D.heading; }
  if (D.aim) return Math.atan2(D.aim.y, D.aim.x);
  const c = rimOfP(p, ctx.engine);
  return c ? Math.atan2(c.y - p.pos.y, c.x - p.pos.x) : D.heading;
}
// near the rim, in front of it, on the attacking half: the shared dunk (a real finishing spot, never from anywhere)
function autoDunkSpot(ctx) {
  const p = ctx.p, E = ctx.engine, d = rimDist(p, E);
  return d <= DRIVE.autoDunkRange && d >= DRIVE.autoDunkMin && inFront(p, E) && E.half(p) === 'attack';
}
function driveAutoDunk(ctx) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
  if (!p.ball || D.dunk || D.noDunk || !autoDunkSpot(ctx)) return false;
  if (!pl) {
    // (the Styles-layer-only path: the engine's own finish from here - its dunk / layup by distance)
    stopLeg(ctx, 'dunk');
    D.dunk = { ok: ctx.engine.shoot(p) };
  } else {
    stopLeg(ctx, 'dunk');
    release(ctx, 'dunk');
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
    if (!r?.ok && !r?.buffered) { D.noDunk = r?.reason || 'refused'; return false; }
    D.dunk = { ok: true };
  }
  ctx.emit('ace:drive', { stage: 'dunk', at: at(p), rim: rimOfP(p, ctx.engine), eid: D.eid });
  ctx.next();
  return true;
}
// a human's drive, free steering (the user's request): the stick is the heading, at once; no stick = he stands (the
// drive's protection keeps running); the court edge stops him there (the move goes on)
const freeDrive = (ctx) => DRIVE.freeSteer && isHuman(ctx);
function freeSteer(ctx, first) {
  const p = ctx.p, D = ctx.data, s = stickOf(ctx), left = ctx.phaseDur - ctx.phaseT;
  D.sinceSteer = 0;
  if (!s || left < 0.03) { if (D.leg) stopLeg(ctx, 'stand'); p.vel.x = 0; p.vel.y = 0; return; }
  const want = Math.atan2(s.y, s.x);
  if (!first && D.leg && !D.leg.done && Math.abs(wrap(want - D.heading)) < 0.02) return;     // same way: keep the leg
  D.heading = want;
  if (!driveLeg(ctx, DRIVE.speed, left)) { D.edge = false; stopLeg(ctx, 'edge'); p.vel.x = 0; p.vel.y = 0; }
}
function driveLeg(ctx, speed, dur) {
  const p = ctx.p, D = ctx.data, E = ctx.engine, dir = fwdOf(D.heading);
  const ahead = E.clampToBounds(p.pos.x + dir.x * speed * dur, p.pos.y + dir.y * speed * dur, DRIVE.margin);
  if (D2(ahead, p.pos) < 0.25) { D.edge = true; return false; }
  stopLeg(ctx, 'steer');
  D.leg = leg(ctx, { dir, speed, dur: dur + 0.04 });
  D.legSpeed = speed; D.sinceSteer = 0;
  return !!D.leg;
}
registerAbility({
  id: 'ace.drive', name: 'ATHLETIC DRIVE', kind: 'base', cooldown: DRIVE.cooldown, icon: ICONS.drive,
  ai: { cat: 'move', risk: 0.25, dist: DRIVE.speed * DRIVE.drive },
  desc: 'With the ball: a long, wild drive you steer. Steal attempts break the stealer\'s ankles, the first man in front goes down, and near the rim it ends in a dunk.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['loose', DRIVE.loose], ['step', DRIVE.step], ['drive', DRIVE.drive], ['recover', DRIVE.recover]],
  commitAt: 'loose', resolveAt: { phase: 'step', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  copy: { ok: true, why: 'works alone: a steered drive with dribble frames on the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (p.move && !p.move.dribble) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'drive'); D.from = at(p);
    const a = aimOf(p, ctx.intent, pl);
    D.aim = ctx.intent?.dir && (ctx.intent.dir.x || ctx.intent.dir.y) ? unit(ctx.intent.dir.x, ctx.intent.dir.y) : null;
    D.heading = isHuman(ctx) ? Math.atan2((stickOf(ctx) || a).y, (stickOf(ctx) || a).x) : D.aim ? Math.atan2(D.aim.y, D.aim.x) : driveWant(ctx);
    if (pl) {
      occupy(ctx, [['loose', DRIVE.loose], ['step', DRIVE.step], ['drive', DRIVE.drive]], { protect: PLAY.driveProtect, move: { loose: 'slow:0.4', step: 'free', drive: 'free' } });
      // the stealer's ankles: protect.js turns a steal into DRIBBLE frames into an ankle break (EV.STEAL 'ankle')
      const off = ctx.bus.on(EV.STEAL, (e) => { if (e.target === p && e.result === 'ankle') ctx.emit('ace:drive', { stage: 'ankle', at: at(p), victim: e.who, victimAt: e.who ? at(e.who) : null, eid: D.eid }); });
      ctx.onEnd(off);
    }
    // the "I-frames" against another Style's ability ankle break (never a stun, a knockback or a cinematic)
    ctx.apply(p, { id: STATUS.driveImmune, cat: 'buff', family: STATUS.driveImmune, immune: immuneMap(DRIVE.immune), flags: pl ? null : { noStrip: true }, dur: DRIVE.loose + DRIVE.step + DRIVE.drive, show: false, endWith: true });
    ctx.emit('ace:drive', { stage: 'loose', at: D.from, heading: D.heading, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    D.heading = driveWant(ctx);
    if (!driveLeg(ctx, DRIVE.stepSpeed, DRIVE.step)) { D.edge = true; }
    ctx.emit('ace:drive', { stage: 'step', at: at(p), heading: D.heading, eid: D.eid });
    return { ok: true, result: { heading: r2(D.heading) } };
  },
  enter: {
    drive(ctx) {
      const D = ctx.data;
      if (freeDrive(ctx)) { D.edge = false; if (!ctx.p.ball) { ctx.next(); return; } freeSteer(ctx, true); ctx.emit('ace:drive', { stage: 'drive', at: at(ctx.p), heading: D.heading, eid: D.eid }); return; }
      if (D.edge || !ctx.p.ball) { ctx.next(); return; }
      D.heading = turnToward(D.heading, driveWant(ctx), DRIVE.turnRate * DRIVE.seg);
      driveLeg(ctx, DRIVE.speed, DRIVE.drive);
      ctx.emit('ace:drive', { stage: 'drive', at: at(ctx.p), heading: D.heading, eid: D.eid });
    },
    recover(ctx) {
      const p = ctx.p, D = ctx.data;
      stopLeg(ctx, 'recover');
      if (!D.dunk) { p.vel.x *= 0.35; p.vel.y *= 0.35; }
      release(ctx, 'recover');
      ctx.emit('ace:drive', { stage: 'end', at: at(p), dunk: !!D.dunk, knocked: D.knocked || 0, kept: !!p.ball, eid: D.eid });
    },
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, ph = ctx.phase;
    if (ph !== 'step' && ph !== 'drive') return;
    if (!p.ball) { if (!D.dunk) { D.lost = true; ctx.next(); } return; }
    if (driveAutoDunk(ctx)) return;
    forwardKnock(ctx, fwdOf(D.heading), { range: DRIVE.knockR, cone: DRIVE.knockCone, max: DRIVE.knockMax }, 'ace:drive');
    if (ph !== 'drive') return;
    D.sinceSteer = (D.sinceSteer || 0) + h;
    if (freeDrive(ctx)) { if (D.sinceSteer + 1e-9 >= DRIVE.freeSeg || (D.leg && D.leg.done)) freeSteer(ctx, false); return; }
    const legDone = !D.leg || D.leg.done;
    if (D.sinceSteer + 1e-9 < DRIVE.seg && !legDone) return;
    const want = driveWant(ctx), nh = turnToward(D.heading, want, DRIVE.turnRate * Math.max(DRIVE.seg, D.sinceSteer));
    const left = ctx.phaseDur - ctx.phaseT;
    if (left < 0.03) return;
    if (Math.abs(wrap(nh - D.heading)) > 0.015 || legDone) {
      D.heading = nh;
      if (!driveLeg(ctx, DRIVE.speed, left)) ctx.next();          // at the legal edge: the drive plants there
    } else D.sinceSteer = 0;
  },
  end(ctx) { stopLeg(ctx, 'ability end'); },
});

// ================================================================ C (off ball): INSTINCT DASH
// what the dash chases now: a loose ball, a ball in the air (where it will be), the opposing carrier (where he is
// going), else nothing (a free dash along the aim: it completes as a whiff)
export function instinctTarget(p, E, lead = INSTINCT.lead) {
  const H = E.holderOf(p);
  if (H === p) return { kind: 'mine', pos: at(p), ref: null };
  let best = null, bd = Infinity;
  for (const b of E.flightBalls()) {
    const P = { x: b.x + (b.vx || 0) * lead, y: b.y + (b.vy || 0) * lead }, d = D2(p.pos, P);
    if (d < bd) { bd = d; best = { kind: b.shot && !b.shot.judged ? 'shot' : 'air', pos: P, ref: b }; }
  }
  for (const b of E.looseBalls()) {
    if (E.flightBalls().includes(b)) continue;
    const P = { x: b.x + (b.vx || 0) * lead, y: b.y + (b.vy || 0) * lead }, d = D2(p.pos, P);
    if (d < bd) { bd = d; best = { kind: 'loose', pos: P, ref: b }; }
  }
  if (best) return best;
  if (H && !E.sameTeam(H, p) && E.inPlay(H)) return { kind: 'carrier', pos: { x: H.pos.x + H.vel.x * lead, y: H.pos.y + H.vel.y * lead }, ref: H };
  return null;
}
function instinctReached(ctx) {
  const p = ctx.p, D = ctx.data, E = ctx.engine;
  if (p.ball) return 'ball';
  const T = D.target;
  if (!T) return null;
  if (T.kind === 'carrier') { const H = T.ref; if (!H?.ball) return 'gone'; return D2(p.pos, H.pos) <= INSTINCT.reachCarrier ? 'carrier' : null; }
  const b = T.ref;
  if (!b || b.heldBy || !E.gameBalls().includes(b)) return 'gone';
  return Math.hypot(b.x - p.pos.x, b.y - p.pos.y) <= INSTINCT.reachBall ? 'ball' : null;
}
function instinctEnd(ctx, why) {
  const D = ctx.data;
  if (D.endWhy) return;
  D.endWhy = why;
  stopLeg(ctx, why);
  const p = ctx.p;
  const stage = why === 'ball' || why === 'carrier' ? 'reach' : why === 'jump' ? 'jump' : why === 'dribbled' ? 'dribbled' : 'whiff';
  ctx.emit('ace:instinct', { stage, at: at(p), why, target: D.target?.kind ?? null, got: !!p.ball, eid: D.eid });
  ctx.next();
}
registerAbility({
  id: 'ace.instinct', name: 'INSTINCT DASH', kind: 'base', cooldown: INSTINCT.cooldown, icon: ICONS.instinct,
  ai: { cat: 'defense', risk: 0.15, dist: INSTINCT.speed * INSTINCT.maxDur },
  desc: 'Without the ball: your instinct finds it. Dash after the loose ball, the shot in the air or the man who has it - you can jump to block mid-dash.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['prep', INSTINCT.prep], ['dash', INSTINCT.maxDur], ['end', 0.05]],
  commitAt: 'prep', resolveAt: { phase: 'dash', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: true,
  copy: { ok: true, why: 'works alone: a pursuit dash of the borrower', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (p.move && !p.move.dribble) return 'busy';
    if (!p.grounded) return 'in air';
    return null;
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'instinct');
    D.target = instinctTarget(p, E);
    const a = aimOf(p, ctx.intent, pl);
    D.heading = D.target ? Math.atan2(D.target.pos.y - p.pos.y, D.target.pos.x - p.pos.x) : Math.atan2(a.y, a.x);
    const dur = INSTINCT.prep + INSTINCT.maxDur + 0.05;
    ctx.apply(p, { id: STATUS.instinctImmune, cat: 'buff', family: STATUS.instinctImmune, immune: immuneMap(INSTINCT.immune), dur, show: false, endWith: true });
    // the protection windows of the run (not the action slot's: a jump must stay legal mid-dash)
    if (pl) protectRun(ctx, PLAY.instinctProtect, { dur, kind: PROT_KIND.IFRAME, tag: 'iframes' });
    if (pl && INSTINCT.dribbleable) {
      // the carrier's evasive dribble while Ace closes in: his instinct loses the track ("Dribbleable", community)
      const off = ctx.bus.on(EV.DRIBBLE, (e) => {
        if (ctx.phase !== 'dash' || D.endWhy || e.phase !== 'burst' || !e.who || e.who !== D.target?.ref) return;
        if (D2(p.pos, e.who.pos) <= INSTINCT.dribbleR) instinctEnd(ctx, 'dribbled');
      });
      ctx.onEnd(off);
    }
    ctx.emit('ace:instinct', { stage: 'prep', at: at(p), target: D.target?.kind ?? null, toward: D.target ? { ...D.target.pos } : null, heading: D.heading, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data;
    D.t0 = ctx.layer.now();
    D.leg = leg(ctx, { dir: fwdOf(D.heading), speed: INSTINCT.speed, dur: INSTINCT.maxDur + 0.04, ball: 'carry' });
    D.sinceSteer = 0;
    ctx.emit('ace:instinct', { stage: 'dash', at: at(p), heading: D.heading, target: D.target?.kind ?? null, eid: D.eid });
    return { ok: true, result: { target: D.target?.kind ?? 'none' } };
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (ctx.phase !== 'dash' || D.endWhy) return;
    // the compatibility rule: a real jump started mid-dash (ACT.JUMP: its own block window); the run lets the body go
    if ((pl && pl.actions.is?.(p, ACT.JUMP)) || (!p.grounded && (p.z || 0) > 0.2)) { instinctEnd(ctx, 'jump'); return; }
    const got = instinctReached(ctx);
    if (got === 'ball' || got === 'carrier') { instinctEnd(ctx, got); return; }
    if (got === 'gone') { const T2 = instinctTarget(p, E); if (T2 && T2.kind !== 'mine') D.target = T2; else D.target = null; }
    D.sinceSteer += h;
    if (D.leg && D.leg.done && ctx.phaseT > 0.05) { instinctEnd(ctx, D.target ? 'edge' : 'time'); return; }
    if (D.sinceSteer + 1e-9 < INSTINCT.seg) return;
    // re-aim at the target's predicted spot, within the turn limit (the momentum stays recognizable)
    if (D.target) {
      const T = D.target.kind === 'carrier' ? instinctTarget(p, E) : D.target.ref ? { ...D.target, pos: { x: D.target.ref.x + (D.target.ref.vx || 0) * INSTINCT.lead, y: D.target.ref.y + (D.target.ref.vy || 0) * INSTINCT.lead } } : D.target;
      if (T && T.kind !== 'mine') D.target = T;
      const want = Math.atan2(D.target.pos.y - p.pos.y, D.target.pos.x - p.pos.x), nh = turnToward(D.heading, want, INSTINCT.turnRate * D.sinceSteer);
      if (Math.abs(wrap(nh - D.heading)) > 0.02) {
        const big = Math.abs(wrap(nh - D.heading)) > 0.25;
        D.heading = nh;
        const left = INSTINCT.maxDur - ctx.phaseT;
        if (left > 0.04) { stopLeg(ctx, 'steer'); D.leg = leg(ctx, { dir: fwdOf(nh), speed: INSTINCT.speed, dur: left + 0.04, ball: 'carry' }); }
        if (big) ctx.emit('ace:instinct', { stage: 'turn', at: at(p), heading: nh, eid: D.eid });
      }
    }
    D.sinceSteer = 0;
  },
  enter: {
    end(ctx) { if (!ctx.data.endWhy) instinctEnd(ctx, ctx.data.target ? 'time' : 'free'); },
  },
  end(ctx) { stopLeg(ctx, 'ability end'); },
});
registerSharedCooldown({ id: 'ace.c', abilities: ['ace.drive', 'ace.instinct'] });

// ================================================================ V: ATHLETIC FADE
function fadeSide(ctx, F) {
  const p = ctx.p, R = { x: -F.y, y: F.x };
  if (ctx.layer.rng.pending(p, FORCE.fadeSide)) { const v = ctx.rngFor(FORCE.fadeSide).next(); return v === 'left' ? -1 : 1; }
  const s0 = (isHuman(ctx) ? stickOf(ctx) : null) || ctx.intent?.dir;
  if (s0 && (s0.x || s0.y)) { const s = Math.sign(s0.x * R.x + s0.y * R.y); if (s) return s; }
  return (p.dr?.hand ?? 1) >= 0 ? 1 : -1;
}
// a lateral body shift (the crosses, the dash), clamped to the legal court
function shift(ctx, vec, dur) {
  const p = ctx.p, E = ctx.engine, to = E.clampToBounds(p.pos.x + vec.x, p.pos.y + vec.y, FADE.margin), d = D2(to, p.pos);
  stopLeg(ctx, 'shift');
  if (d < 0.2) return null;
  const pl = playOf(ctx.layer), c = rimOfP(p, E), face = c ? Math.atan2(c.y - p.pos.y, c.x - p.pos.x) : undefined;
  const r = pl ? pl.move.dash(p, { to, speed: d / dur, ball: 'carry', face, plant: true, act: slotId(ctx.ab.id) }) : E.drive(p, { to, speed: d / dur, ball: 'carry' });
  ctx.data.leg = r?.ok ? r.handle : null;
  return to;
}
registerAbility({
  id: 'ace.fade', name: 'ATHLETIC FADE', kind: 'base', cooldown: FADE.cooldown, icon: ICONS.fade,
  ai: { cat: 'shot', risk: 0.2, dist: FADE.range },
  desc: 'With the ball near or past the arc: two crossovers, a dash to the side and a wild release with the auto-aim helping. It cannot be stolen on the way.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['cross1', FADE.cross], ['cross2', FADE.cross], ['dash', FADE.dash], ['set', FADE.set], ['shot', 2.4]],
  commitAt: 'cross1', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: two crosses, a dash and the borrower\'s own jump shot', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (p.move && !p.move.dribble) return 'busy';
    const h = E.attackHoop(p);
    if (!h) return 'no hoop';
    if (rimDist(p, E) > FADE.range) return 'Too far away from hoop!';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, c = rimOfP(p, E);
    D.eid = eidOf(ctx, 'fade');
    D.F = unit(c.x - p.pos.x, c.y - p.pos.y);
    D.s = fadeSide(ctx, D.F);
    D.R = { x: -D.F.y * D.s, y: D.F.x * D.s };
    occupy(ctx, [['cross1', FADE.cross], ['cross2', FADE.cross], ['dash', FADE.dash], ['set', FADE.set]], { protect: PLAY.fadeProtect, move: 'scripted' });
    if (!playOf(ctx.layer)) ctx.apply(p, { id: STATUS.driveImmune, cat: 'buff', flags: { noStrip: true }, dur: FADE.cross * 2 + FADE.dash + FADE.set, show: false, endWith: true });
    const to = shift(ctx, { x: D.R.x * FADE.crossDist, y: D.R.y * FADE.crossDist }, FADE.cross * 0.7);
    ctx.emit('ace:fade', { stage: 'cross1', at: at(p), to, side: D.s, eid: D.eid });
  },
  enter: {
    cross2(ctx) {
      const D = ctx.data;
      const to = shift(ctx, { x: -D.R.x * FADE.crossDist * 2, y: -D.R.y * FADE.crossDist * 2 }, FADE.cross * 0.7);
      ctx.emit('ace:fade', { stage: 'cross2', at: at(ctx.p), to, side: -D.s, eid: D.eid });
    },
    dash(ctx) {
      const D = ctx.data, k = FADE.dashBack, s = Math.sqrt(1 - k * k);
      const v = { x: (D.R.x * s - D.F.x * k) * FADE.dashDist, y: (D.R.y * s - D.F.y * k) * FADE.dashDist };
      const to = shift(ctx, v, FADE.dash);
      ctx.emit('ace:fade', { stage: 'dash', at: at(ctx.p), to, eid: D.eid });
    },
    set(ctx) { const p = ctx.p; stopLeg(ctx, 'set'); p.vel.x = 0; p.vel.y = 0; const c = rimOfP(p, ctx.engine); if (c) faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x)); },
  },
  // the release: the slot back, then the universal jump shot (its odds, contest, range; a block can still meet it)
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    release(ctx, 'release');
    const d = rimDist(p, E), c = rimOfP(p, E), aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    D.assisted = d >= FADE.assistFrom;
    if (D.assisted) ctx.apply(p, { id: STATUS.fadeAssist, name: null, cat: 'buff', family: STATUS.fadeAssist, caps: { 'pp.shoot.aimAssist': { add: FADE.assist } }, dur: FADE.assistDur, show: false });
    let r;
    if (pl) r = pl.shoot.begin(p, { aim, hold: true, dir: { x: 0, y: 0 } });
    else r = { ok: E.shoot(p) };
    if (!r?.ok && !r?.buffered) { ctx.layer.status.remove(p, STATUS.fadeAssist, 'no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('ace:fade', { stage: 'release', at: at(p), D: r2(d), assisted: D.assisted, eid: D.eid });
    return { ok: true, result: { D: r2(d), assisted: D.assisted, knocked: D.knocked || 0 } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'cross1' || ctx.phase === 'cross2' || ctx.phase === 'dash') forwardKnock(ctx, D.F, { range: FADE.knockR, cone: FADE.knockCone, max: FADE.knockMax }, 'ace:fade');
    if (ctx.phase === 'shot' && D.shot && ctx.phaseT > 0.1) {
      const shooting = pl ? pl.actions.is?.(p, ACT.SHOOT) : !!p.move?.shot;
      if (!shooting) ctx.next();
    }
  },
  end(ctx) { stopLeg(ctx, 'ability end'); },
});

// ================================================================ C (awakened): 100% DRIVE
// The plan: the AI steers toward the paint, bending away from the defenders on the way (the same limits as a human:
// A07's plan applies length, turn rate, the court and the timeout to any steering). A dir in the intent overrides it
// (tests, the AI's own choice).
function hundredAiSteer(ctx) {
  const p = ctx.p, E = ctx.engine, h = E.attackHoop(p), D = ctx.data;
  return (view) => {
    const fixed = D.steer;
    if (fixed) return fixed;
    if (!h) return null;
    const c = rimOf(h), goal = { x: c.x + h.dir * 7, y: c.y }, cur = view.end;
    let gx = goal.x - cur.x, gy = goal.y - cur.y;
    const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;
    // bend around the opponents near the route's head (seen where the plan froze them)
    for (const q of E.opponentsOf(p)) {
      const dx = cur.x - q.pos.x, dy = cur.y - q.pos.y, d = Math.hypot(dx, dy);
      if (d > 7 || d < 0.1) continue;
      const k = (7 - d) / 7 * 0.8;
      gx += (dx / d) * k; gy += (dy / d) * k;
    }
    return { x: gx, y: gy };
  };
}
function hundredClamp(ctx, route) {
  const E = ctx.engine, out = [];
  for (const q of route) { const c = E.clampToBounds(q.x, q.y, 1); if (!out.length || D2(out[out.length - 1], c) > 0.05) out.push(c); }
  return out;
}
registerAbility({
  id: 'ace.hundred', name: '100% DRIVE', kind: 'awakened', cooldown: 0, uses: HUNDRED.uses, icon: ICONS.hundred,
  ai: { cat: 'move', risk: 0.05 },
  desc: 'Once per Awakening, from your own side with the ball: the game holds while you steer your route; then you run it through anyone in the way. Ending in the paint is a dunk.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  // plan (free until the route commits) -> run (the use is paid here) -> finish (the dunk lands, or nothing)
  phases: [['plan', HUNDRED.timeout + 0.6], ['run', 4.5], ['finish', HUNDRED.finish]],
  commitAt: 'run', resolveAt: { phase: 'finish', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  cancelIf(ctx) {
    const D = ctx.data;
    if (D.cancelled) return `plan ${D.cancelled}`;
    if (D.invalid) return D.invalid;
    if (ctx.phase === 'plan' && !D.route && ctx.phaseT >= ctx.phaseDur - 0.02) { playOf(ctx.layer)?.plan.cancel(ctx.p, 'timeout'); return 'plan timeout'; }
    return null;
  },
  interruptible: true,
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening move that holds the whole match for its planning (directive 10 §6.7)' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
    if (!pl?.plan) return NEEDS_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    if (!ownSide(p, E, HUNDRED.halfcourtDepth)) return HUNDRED.wrongSide;
    if (pl.plan.active()) return 'busy';
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'hundred');
    D.steer = ctx.intent?.steer && (ctx.intent.steer.x || ctx.intent.steer.y) ? unit(ctx.intent.steer.x, ctx.intent.steer.y) : null;
    const r = pl.plan.begin(p, {
      source: ctx.ab.id, timeout: HUNDRED.timeout, maxLen: HUNDRED.maxLen, grow: HUNDRED.grow, turnRate: HUNDRED.turnRate,
      inset: HUNDRED.inset, minLen: HUNDRED.minLen, commitOnRelease: false, policy: HUNDRED.policy,
      aiSteer: hundredAiSteer(ctx),
      onCommit: (view) => {
        const route = hundredClamp(ctx, view.route), len = routeLen(route);
        if (route.length < 2 || len < HUNDRED.minLen) { D.invalid = 'route too short'; ctx.emit('ace:hundred', { stage: 'invalid', at: at(p), len: r2(len), eid: D.eid }); return; }
        D.route = route; D.len = len; D.endPaint = inPaint(p, ctx.engine, route[route.length - 1]);
        ctx.emit('ace:hundred', { stage: 'commit', at: at(p), route, len: r2(len), eligible: D.endPaint, why: view.why, eid: D.eid });
        ctx.next();
      },
      onCancel: (view, why) => { if (!D.route) { D.cancelled = why || 'cancelled'; ctx.emit('ace:hundred', { stage: 'cancel', at: at(p), why, eid: D.eid }); } },
    });
    if (!r.ok) { D.cancelled = r.reason || 'refused'; return; }
    D.planning = true;
    ctx.onEnd(() => { const pl2 = playOf(ctx.layer); if (pl2?.plan.of(p)) pl2.plan.cancel(p, 'ability end'); D.follow?.stop?.('ability end'); });
    // a C re-press while planning confirms the route (the slot is busy with this run: 'ability:fail' on it)
    const off = ctx.bus.on('ability:fail', (e) => { if (e.who === p && e.slot === ctx.slot && ctx.phase === 'plan' && pl.plan.of(p)) pl.plan.confirm(p); });
    ctx.onEnd(off);
    // a controller change asked for the activator while he plans (a disconnect, a takeover, a hand-back) is applied by
    // the roster only at a safe tick - never while he holds the reserved ball - so the plan would run its timeout first:
    // cancel it at once instead (HUNDRED.policy), the ball back to ordinary play
    const offR = ctx.bus.on('match:roster', (e) => {
      if (e.who !== p || ctx.phase !== 'plan' || !pl.plan.of(p)) return;
      const k = e.change === 'deferred' ? (e.vacate ? 'leave' : e.join ? null : 'takeover') : e.change;
      if ((k === 'leave' && HUNDRED.policy.leave === 'cancel') || ((k === 'takeover' || k === 'release') && HUNDRED.policy[k] === 'cancel')) pl.plan.cancel(p, k);
    });
    ctx.onEnd(offR);
    ctx.emit('ace:hundred', { stage: 'plan', at: at(p), prompt: HUNDRED.prompt, timeout: Math.min(HUNDRED.timeout, 9), maxLen: HUNDRED.maxLen, eid: D.eid });
  },
  enter: {
    run(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (!D.route) return;
      const speed = Math.max(HUNDRED.minSpeed, Math.min(HUNDRED.maxSpeed, D.len / HUNDRED.exec));
      D.runDur = D.len / speed;
      occupy(ctx, [['run', D.runDur + 0.3]], { protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'run'], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, 'run']], move: 'scripted' });
      ctx.apply(p, { id: STATUS.driveImmune, cat: 'buff', family: STATUS.driveImmune, immune: immuneMap(DRIVE.immune), dur: D.runDur + 0.5, show: false, endWith: true });
      D.follow = pl.plan.follow(p, D.route, {
        speed, ball: 'carry',
        onArrive: () => { D.arrived = true; if (ctx.phase === 'run') ctx.next(); },
        onStop: (F, why) => { D.stopped = why; if (ctx.phase === 'run') ctx.next(); },
      });
      if (!D.follow) { D.stopped = 'refused'; ctx.next(); return; }
      ctx.emit('ace:hundred', { stage: 'run', at: at(p), route: D.route, eligible: D.endPaint, runDur: r2(D.runDur), speed: r2(speed), eid: D.eid });
    },
    finish(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      if (D.follow?.state?.state === 'running') D.follow.stop('finish');
      release(ctx, 'finish');
      D.paint = !!D.arrived && inPaint(p, ctx.engine);
      if (D.paint && p.ball && pl) {
        pl.block.unblockable(p, { by: 'all', dur: 1.6, source: ctx.ab.id });
        const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
        D.dunk = !!(r?.ok || r?.buffered);
        if (!D.dunk) D.dunkWhy = r?.reason || 'refused';
      }
      ctx.emit('ace:hundred', { stage: D.dunk ? 'dunk' : 'stop', at: at(p), arrived: !!D.arrived, paint: D.paint, why: D.stopped || D.dunkWhy || null, eid: D.eid });
    },
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    if (ctx.phase === 'run' && D.follow) {
      // the defenders on the route are knocked down once each (never every frame), and the route runs through them
      D.tried ||= new Set();
      for (const q of E.opponentsOf(p)) {
        if (D.tried.has(q) || !E.inPlay(q) || q.down || D2(q.pos, p.pos) > HUNDRED.knockR) continue;
        D.tried.add(q);
        const v = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y), ok = knockDown(ctx, q, v);
        ctx.emit('ace:hundred', { stage: 'knock', at: at(p), victim: q, victimAt: at(q), ok, eid: D.eid });
      }
      if (!p.ball) { D.stopped = 'ball lost'; D.follow.stop('ball lost'); }
    }
    if (ctx.phase === 'finish' && !D.dunk && ctx.phaseT > 0.05) ctx.next();
  },
  resolve(ctx) {
    const D = ctx.data;
    if (D.dunk) return { ok: true, result: { dunk: true, len: r2(D.len), arrived: true } };
    // no paint, no points: the move completes, possession kept, nothing awarded (directive §6.7)
    return { ok: true, result: { dunk: false, points: 0, len: r2(D.len || 0), arrived: !!D.arrived, why: D.stopped || D.dunkWhy || (D.paint ? null : 'not in the paint') } };
  },
  end(ctx) { ctx.data.follow?.stop?.('ability end'); },
});

// ================================================================ V (awakened): TOO EASY
function tooEasyDefender(p, ctx) {
  const E = ctx.engine, pl = playOf(ctx.layer);
  let best = null, bd = TOO_EASY.close;
  for (const q of E.opponentsOf(p)) {
    if (!E.inPlay(q) || q.down || pl?.reserve?.of?.(q)) continue;
    const d = D2(p.pos, q.pos);
    if (d <= bd) { bd = d; best = q; }
  }
  return best;
}
const TE_PHASES = [['lock', TOO_EASY.lock], ...TOO_EASY.beats.map((b, i) => [`x${i + 1}`, b]), ['takeoff', TOO_EASY.takeoff], ['leap', TOO_EASY.rise + TOO_EASY.hang + TOO_EASY.after]];
function tooEasyBeat(ctx, i) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, q = D.def;
  const F = q ? unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y) : D.F, R = { x: -F.y, y: F.x };
  const [f, s] = TOO_EASY.moves[i], dur = TOO_EASY.beats[i];
  const v = { x: (F.x * f + R.x * s) / dur, y: (F.y * f + R.y * s) / dur };
  // keep him off the defender's body (the shifts are small; a forward feint stops short of contact)
  const next = { x: p.pos.x + v.x * dur, y: p.pos.y + v.y * dur };
  if (q && D2(next, q.pos) < 2.2) { v.x -= F.x * (2.2 - D2(next, q.pos)) / dur; v.y -= F.y * (2.2 - D2(next, q.pos)) / dur; }
  const c = E.clampToBounds(p.pos.x + v.x * dur, p.pos.y + v.y * dur, 1);
  const vx = (c.x - p.pos.x) / dur, vy = (c.y - p.pos.y) / dur;
  pl?.move.script(p, { vx, vy, face: q ? Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x) : null });
  p.vel.x = vx; p.vel.y = vy;
  ctx.emit('ace:tooEasy', { stage: 'cross', beat: i, level: r2((i + 1) / 7), at: at(p), to: c, def: q, eid: D.eid });
}
registerAbility({
  id: 'ace.tooEasy', name: 'TOO EASY', kind: 'awakened', cooldown: 0, uses: TOO_EASY.uses, icon: ICONS.tooEasy,
  ai: { cat: 'finish', risk: 0.05 },
  desc: 'Once per Awakening, with the ball in the paint and a defender on you: seven crossovers he can only watch, then you leap over him and dunk.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: TE_PHASES,
  commitAt: 'lock', resolveAt: { phase: 'takeoff', at: 1 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'refund',
  copy: { ok: false, why: 'a once-per-Awakening cinematic sequence tied to Ace\'s Awakening' },
  check(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    if (!pl) return NEEDS_PLAY;
    if (p.move && !p.move.dribble) return 'busy';
    if (!inPaint(p, ctx.engine)) return TOO_EASY.needPaint;
    if (!tooEasyDefender(p, ctx)) return TOO_EASY.needClose;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine, h = E.attackHoop(p);
    D.eid = eidOf(ctx, 'tooEasy');
    D.def = tooEasyDefender(p, ctx);
    D.F = D.def ? unit(D.def.pos.x - p.pos.x, D.def.pos.y - p.pos.y) : { x: 1, y: 0 };
    // one transaction: Ace, the defender and the ball (nothing else starts on them until the takeoff)
    const r = pl.reserve.take({ by: p, who: D.def ? [D.def] : [], ball: true, kind: 'ace.tooEasy', prio: 2, allow: [ACT.DUNK], stunOk: D.def ? [D.def] : [], cancelOn: ['leave', 'dead', 'score'], dur: TOO_EASY.lockDur + 0.5 });
    if (r.ok) { D.R = r.R; ctx.onEnd(() => { if (D.R?.state === 'live') D.R.end('done'); }); } else D.fail = r.reason || 'reserved';
    // the defender watches it: a cinematic hold, released at the takeoff (or whenever the run ends)
    if (D.def && !D.fail) {
      D.lock = ctx.apply(D.def, { id: STATUS.tooEasyLock, name: null, cat: 'cine', cause: CAUSE.CINE, flags: { frozen: true }, dur: TOO_EASY.lockDur + 0.1, show: false, endWith: true });
      phaseVs(ctx, D.def);
    }
    occupy(ctx, TE_PHASES.slice(0, -1), { protect: [...TE_PHASES.slice(0, -1).flatMap(([n]) => [[PROT.STEAL, PROT_KIND.IFRAME, n], [PROT.STEAL_ABILITY, PROT_KIND.IFRAME, n]])], move: 'scripted' });
    pl.move.script(p, { vx: 0, vy: 0, face: D.def ? Math.atan2(D.F.y, D.F.x) : null });
    p.vel.x = 0; p.vel.y = 0;
    ctx.emit('ace:tooEasy', { stage: 'lock', at: at(p), def: D.def, defAt: D.def ? at(D.def) : null, hoop: h ? { x: h.x, y: h.y, dir: h.dir } : null, fail: D.fail || null, eid: D.eid });
  },
  enter: {
    x1: (ctx) => tooEasyBeat(ctx, 0), x2: (ctx) => tooEasyBeat(ctx, 1), x3: (ctx) => tooEasyBeat(ctx, 2), x4: (ctx) => tooEasyBeat(ctx, 3),
    x5: (ctx) => tooEasyBeat(ctx, 4), x6: (ctx) => tooEasyBeat(ctx, 5), x7: (ctx) => tooEasyBeat(ctx, 6),
    takeoff(ctx) {
      const p = ctx.p, pl = playOf(ctx.layer);
      pl.move.script(p, { vx: 0, vy: 0, face: null }); p.vel.x = 0; p.vel.y = 0;
      ctx.emit('ace:tooEasy', { stage: 'takeoff', at: at(p), def: ctx.data.def, eid: ctx.data.eid });
    },
  },
  // the leap: the defender released cleanly, the reservation ended, then the shared dunk with a long rise over him
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (D.fail) return { ok: false, reason: D.fail };
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (D.def) ctx.layer.status.remove(D.def, STATUS.tooEasyLock, 'released');
    if (D.R?.state === 'live') D.R.end('leap');
    release(ctx, 'leap');
    pl.move.script(p, null);
    pl.block.unblockable(p, { by: 'all', dur: TOO_EASY.rise + TOO_EASY.hang + 0.3, source: ctx.ab.id });
    const r = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', rise: TOO_EASY.rise, hang: TOO_EASY.hang });
    if (!r?.ok && !r?.buffered) return { ok: false, reason: r?.reason || 'no dunk' };
    D.dunk = true;
    ctx.emit('ace:tooEasy', { stage: 'leap', at: at(p), def: D.def, defAt: D.def ? at(D.def) : null, eid: D.eid });
    return { ok: true, result: { def: D.def?.name ?? null, crosses: 7 } };
  },
  end(ctx) {
    const D = ctx.data, pl = playOf(ctx.layer);
    if (D.def) ctx.layer.status.remove(D.def, STATUS.tooEasyLock, 'ability end');
    pl?.move.script(ctx.p, null);
    ctx.emit('ace:tooEasy', { stage: 'end', at: at(ctx.p), dunk: !!D.dunk, eid: D.eid });
  },
});

// ================================================================ B (awakened): MISSILE
function missileSide(ctx, F) {
  const p = ctx.p, L = { x: F.y, y: -F.x };            // the left of the line to the rim
  if (ctx.layer.rng.pending(p, FORCE.missileSide)) { const v = ctx.rngFor(FORCE.missileSide).next(); return v === 'right' ? -1 : 1; }
  const s0 = (isHuman(ctx) ? stickOf(ctx) : null) || ctx.intent?.dir;
  if (s0 && (s0.x || s0.y)) { const s = s0.x * L.x + s0.y * L.y; if (Math.abs(s) > 0.3) return Math.sign(s); }
  return 1;                                               // "a quick jump forwards to the left" (wiki)
}
// the throw: an engine launch (a rec the world judges and AnimeMatch scores), 2 or 3 stamped by the match at the spot,
// the flight protected from ORDINARY blocks only (ability volumes still meet it: the block source below)
function missileLaunch(ctx) {
  const p = ctx.p, pl = playOf(ctx.layer), E = ctx.engine, h = E.attackHoop(p), c = rimOf(h), D = ctx.data;
  const f = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
  const R = { x: p.pos.x + Math.cos(f) * 0.6, y: p.pos.y + Math.sin(f) * 0.6, z: (p.z || 0) + MISSILE.relZ };
  let T = { x: c.x, y: c.y, z: c.z }, made = true;
  if (!MISSILE.sure) {
    const odds = pl.shoot?.plan?.(p, { aim: f })?.odds ?? 0.5;
    made = pl.rng(p, RNG.missile).next() < odds;
    if (!made) { const s = pl.rng(p, RNG.missile).next() < 0.5 ? -1 : 1; T = { x: c.x - Math.cos(f) * MISSILE.missBy * 0.5, y: c.y + s * MISSILE.missBy, z: c.z }; }
  }
  const Dh = Math.hypot(T.x - R.x, T.y - R.y);
  const tau = Math.max(MISSILE.flightMin, Math.sqrt((2 * Math.max(0.5, MISSILE.entrySlope * Dh + (T.z - R.z))) / G));
  const v = solveFlight(R, T, tau, h);
  const Dd = Math.hypot(c.x - R.x, c.y - R.y), u = unit(c.x - R.x, c.y - R.y);
  const rec = {
    hoop: h, dir: { x: u.x || 1, y: u.y }, from: { x: R.x, y: R.y }, D: +Dd.toFixed(1), pts: 2, cat: 'ace.missile', tech: 'anime ace.missile', anime: 'ace.missile', t: p.time,
    play: { kind: 'ace.missile', tau, flightT: v.t, solveErr: v.err, ability: 'ace.missile', intended: made, why: 'missile', odds: MISSILE.sure ? 1 : null },
  };
  try { pl.match?.noteRelease?.(p, { rec, x: p.pos.x, y: p.pos.y, hoop: h }); } catch (e) { pl.report?.(e, 'missile noteRelease'); }
  if (rec.matchPts != null) rec.pts = rec.matchPts;
  rec.three = rec.pts === 3;
  const L = { x: R.x, y: R.y, z: R.z, vx: v.vx, vy: v.vy, vz: v.vz, w: { x: 0, y: 0, z: 0 }, rec };
  const r = pl.ball.release(p, 'shot', { launch: L, hoop: h, scoreRef: rec.pts, protect: [PROT.BLOCK] });
  if (r?.ok) { pl.shoot?.track?.(rec); D.ball = r.ball || null; D.rec = rec; D.tRel = ctx.layer.now(); }
  return { ...r, rec };
}
registerAbility({
  id: 'ace.missile', name: 'MISSILE', kind: 'awakened', cooldown: 0, uses: MISSILE.uses, icon: ICONS.missile,
  ai: { cat: 'shot', risk: 0.05, dist: MISSILE.range },
  desc: 'Once per Awakening, with the ball within range: a hop to the left and a throw-shot faster than anyone can jump at. Two or three by where you stand; only special blocks can stop it.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['hop', MISSILE.hop], ['windup', MISSILE.windup], ['release', 0.04], ['flight', MISSILE.flightMax + 0.3], ['recover', MISSILE.recover]],
  commitAt: 'hop', resolveAt: { phase: 'release', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: false, why: 'a once-per-Awakening ultimate tied to Ace\'s Awakening' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (p.move && !p.move.dribble) return 'busy';
    if (!E.attackHoop(p) || rimDist(p, E) > MISSILE.range || E.half(p) !== 'attack') return MISSILE.tooFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), c = rimOfP(p, E);
    D.eid = eidOf(ctx, 'missile');
    const F = unit(c.x - p.pos.x, c.y - p.pos.y), s = missileSide(ctx, F), L = { x: F.y * s, y: -F.x * s }, k = MISSILE.hopSide;
    D.side = s;
    const dir = unit(F.x * (1 - k) + L.x * k, F.y * (1 - k) + L.y * k);
    const face = Math.atan2(F.y, F.x);
    if (pl) {
      occupy(ctx, [['hop', MISSILE.hop], ['windup', MISSILE.windup], ['release', 0.04]], {
        protect: [[PROT.STEAL, PROT_KIND.IFRAME, 'hop'], [PROT.STEAL, PROT_KIND.IFRAME, 'windup'], [PROT.BLOCK, PROT_KIND.IFRAME, 'hop'], [PROT.BLOCK, PROT_KIND.IFRAME, 'windup'], [PROT.BLOCK, PROT_KIND.IFRAME, 'release']],
        move: 'scripted',
      });
      // what ability block volumes may meet: the held ball in the hop and the windup, the rising part of the flight
      const off = pl.block.addSource(() => {
        if (ctx.phase === 'hop' || ctx.phase === 'windup') return p.ball ? [{ ball: p.ball, by: p, kind: 'shot', held: true }] : [];
        if (D.ball && D.tRel != null && ctx.layer.now() - D.tRel <= (D.rec?.play?.tau ?? MISSILE.flightMin) * MISSILE.blockableFlight && !D.ball.heldBy) return [{ ball: D.ball, by: p, kind: 'shot', held: false }];
        return [];
      });
      ctx.onEnd(off);
      D.leg = pl.move.dash(p, { dir, dist: MISSILE.hopDist, dur: MISSILE.hop, ball: 'carry', face, act: slotId(ctx.ab.id) })?.handle || null;
      const offB = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && (ctx.phase === 'hop' || ctx.phase === 'windup' || ctx.phase === 'flight' || ctx.phase === 'release')) { D.blocked = e.who; ctx.emit('ace:missile', { stage: 'blocked', at: at(p), by: e.who, ability: !!e.ability, eid: D.eid }); } });
      ctx.onEnd(offB);
      const offS = ctx.bus.on(EV.BALL_SCORE, (e) => { if (D.rec && e.rec === D.rec) { D.scored = e.pts ?? D.rec.pts; ctx.emit('ace:missile', { stage: 'score', at: e.ball ? { x: e.ball.x, y: e.ball.y } : rimOfP(p, E), pts: D.scored, eid: D.eid }); } });
      ctx.onEnd(offS);
    } else D.leg = E.drive(p, { dir, dist: MISSILE.hopDist, speed: MISSILE.hopDist / MISSILE.hop, ball: 'carry' })?.handle || null;
    airborne(p, MISSILE.hopUp);
    ctx.emit('ace:missile', { stage: 'hop', at: at(p), dir, side: s, rim: c, eid: D.eid });
  },
  enter: {
    windup(ctx) {
      const p = ctx.p, c = rimOfP(p, ctx.engine);
      stopLeg(ctx, 'windup');
      if (c) faceBody(p, Math.atan2(c.y - p.pos.y, c.x - p.pos.x));
      ctx.emit('ace:missile', { stage: 'windup', at: at(p), toward: c, eid: ctx.data.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), E = ctx.engine;
    if (!p.ball) return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' };
    if (!pl) {
      // (the Styles-layer-only path: the engine's exact launch from here; its points by the spot)
      const r = E.launchExact(p, E.attackHoop(p), { timeout: 1.0 });
      ctx.emit('ace:missile', { stage: 'release', at: at(p), eid: D.eid });
      return r?.ok ? { ok: true, result: { engine: true } } : { ok: false, reason: r?.reason || 'no shot' };
    }
    const r = missileLaunch(ctx);
    release(ctx, 'release');
    if (!r?.ok) return { ok: false, reason: r?.reason || 'no release' };
    ctx.emit('ace:missile', { stage: 'release', at: at(p), ball: D.ball, pts: r.rec.pts, D: r.rec.D, eid: D.eid });
    return { ok: true, result: { pts: r.rec.pts, D: r.rec.D } };
  },
  step(ctx) {
    const D = ctx.data;
    if (ctx.phase === 'flight' && D.ball && (D.scored != null || D.ball.shot?.judged || !ctx.engine.gameBalls().includes(D.ball) || D.ball.heldBy)) ctx.next();
  },
  end(ctx) { stopLeg(ctx, 'ability end'); ctx.emit('ace:missile', { stage: 'end', at: at(ctx.p), scored: ctx.data.scored ?? null, eid: ctx.data.eid }); },
});

// ================================================================ T: Zone STREET DRIBBLER
// "An extra dribble" (in-game text quoted on the wiki) through the ordinary charge system (pp.dribble.charges: the
// play layer trims the count back to the normal maximum when it ends - never negative), and "faster with the ball"
// (family 'speed': no stacking with another speed buff), on only while Ace holds the ball.
registerZone({
  id: 'ace.streetDribbler', name: 'STREET DRIBBLER', style: ID, dur: STREET.dur,
  blurb: 'One more dribble, and you move faster with the ball.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'dribble', kind: 'general', tag: 'dribble', text: 'One more dribble' },
    { id: 'ballSpeed', kind: 'general', tag: 'movement', text: 'Faster while you have the ball' },
  ],
  start(ctx) {
    const p = ctx.p, pl = playOf(ctx.layer);
    ctx.apply(p, { id: STATUS.streetHands, name: null, cat: 'buff', family: STATUS.streetHands, caps: pl ? { ...PLAY.streetCharges } : { handSpeed: { mul: 1.08 } }, dur: ctx.left, show: false });
    ctx.emit('ace:zone', { stage: 'on', zone: 'ace.streetDribbler', at: at(p) });
  },
  step(ctx) {
    const p = ctx.p, has = ctx.status.has(p, STATUS.streetSpeed), pl = playOf(ctx.layer);
    if (p.ball && !has) ctx.apply(p, { id: STATUS.streetSpeed, cat: 'buff', family: STREET.family, caps: pl ? { runSpeed: { mul: STREET.ballSpeed }, ...PLAY.streetPP } : { runSpeed: { mul: STREET.ballSpeed } }, dur: ctx.left, show: false });
    else if (!p.ball && has) ctx.status.remove(p, STATUS.streetSpeed, 'no ball');
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, STATUS.streetSpeed, 'zone end');
    ctx.layer.status.remove(p, STATUS.streetHands, 'zone end');
    ctx.layer.bus.emit('ace:zone', { who: p, stage: 'off', zone: 'ace.streetDribbler', at: at(p) });
  },
});

// ================================================================ (T) Zone FORMLESS (Limited, hidden)
// The newer version (community, wiki 2026-10-11): full no-look aim assist inside the 2-point area, ordinary shot speed.
// FORMLESS.version 'legacy' is the old one instead (a near-instant wind-up, the assist everywhere) - never both.
registerZone({
  id: 'ace.formless', name: 'FORMLESS', style: ID, dur: FORMLESS.dur, hidden: true, limited: true,
  blurb: 'Limited: shots inside the arc go where you mean them, no look needed.',
  // directive 11 (docs/anime/zones.md): what this Zone does, general (any Style) or Style-specific
  components: [
    { id: 'aim', kind: 'general', tag: 'shooting', text: 'Shots inside the arc go where you mean them, no look needed' },
  ],
  start(ctx) { ctx.emit('ace:zone', { stage: 'on', zone: 'ace.formless', version: FORMLESS.version, at: at(ctx.p) }); },
  step(ctx) {
    const p = ctx.p, E = ctx.engine, legacy = FORMLESS.version === 'legacy';
    const w = whereOf(p, E), inside = !!w && !w.three && E.half(p) === 'attack';
    const want = legacy || inside, has = ctx.status.has(p, STATUS.formless);
    if (want && !has) {
      const caps = { 'pp.shoot.aimAssist': { add: FORMLESS.assist } };
      if (legacy) Object.assign(caps, { 'pp.shoot.prep': { mul: FORMLESS.legacyPrep }, 'pp.shoot.release': { mul: FORMLESS.legacyPrep } });
      ctx.apply(p, { id: STATUS.formless, cat: 'buff', family: STATUS.formless, caps, dur: ctx.left, show: false });
    } else if (!want && has) ctx.status.remove(p, STATUS.formless, 'outside the arc');
  },
  end(ctx) { ctx.layer.status.remove(ctx.p, STATUS.formless, 'zone end'); ctx.layer.bus.emit('ace:zone', { who: ctx.p, stage: 'off', zone: 'ace.formless', at: at(ctx.p) }); },
});
if (FORMLESS.enabled) setZoneEnabled('ace.formless', true);

// ================================================================ the Style
registerStyle({
  id: ID, name: 'ACE', title: 'The Unpredictable Prodigy', rarity: 'mythic',
  desc: 'Shooting guard and streetball creator (Basketball: Zero Ace; Daiki Aomine). Nobody can read what comes next.',
  blurb: 'Drive wild, chase the ball by instinct, cross and fade into shots nobody can time.',
  palette: PALETTE,
  passive: null,
  // C reads "Athletic Drive" with the ball and "Instinct Dash" without (one cooldown: registerSharedCooldown 'ace.c')
  slots: { a1: { onBall: 'ace.drive', offBall: 'ace.instinct' }, a2: 'ace.fade' },
  moves: [['C', 'ATHLETIC DRIVE (with the ball)'], ['C', 'INSTINCT DASH (without the ball)'], ['V', 'ATHLETIC FADE'], ['G', AWAKEN.name], ['C', '100% DRIVE (awakened)'], ['V', 'TOO EASY (awakened)'], ['B', 'MISSILE (awakened)'], ['T', 'STREET DRIBBLER']],
  zoneInfo: [{ id: 'ace.streetDribbler', name: 'STREET DRIBBLER', blurb: 'One more dribble, and you move faster with the ball.' },
    ...(FORMLESS.enabled ? [{ id: 'ace.formless', name: 'FORMLESS', blurb: 'Limited: no-look shots inside the arc.' }] : [])],
  zones: FORMLESS.enabled ? ['ace.streetDribbler', 'ace.formless'] : ['ace.streetDribbler'],
  awakening: {
    id: 'ace.awaken', name: AWAKEN.name, requires: { ball: 'own' }, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    // C keeps its context: 100% Drive with the ball, Instinct Dash without
    slots: { a1: { onBall: 'ace.hundred', offBall: 'ace.instinct' }, a2: 'ace.tooEasy', a3: 'ace.missile' }, cine: AWAKEN.cine,
    start(ctx) { ctx.emit('ace:awaken', { stage: 'start', at: at(ctx.p), line: AWAKEN.line }); },
    end(ctx, why) { ctx.emit('ace:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
  dev: {
    forces: [
      { label: 'Fade: left', key: FORCE.fadeSide, value: 'left' },
      { label: 'Fade: right', key: FORCE.fadeSide, value: 'right' },
      { label: 'Missile: left', key: FORCE.missileSide, value: 'left' },
      { label: 'Missile: right', key: FORCE.missileSide, value: 'right' },
    ],
    // targeting overlays (world pixels): the Drive's knock cone, the auto-dunk ring, own side / paint marks
    draw(c, p, layer, PPF) {
      const dot = (x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x * PPF), Math.round(y * PPF), 1, 1); };
      const f = p.bodyFacing ?? p.facing ?? 0, E = layer.engine;
      for (const a of [f - DRIVE.knockCone, f + DRIVE.knockCone]) for (let r = 0.5; r <= DRIVE.knockR; r += 0.5) dot(p.pos.x + Math.cos(a) * r, p.pos.y + Math.sin(a) * r, PALETTE.main);
      const rc = rimOfP(p, E);
      if (rc) for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; dot(rc.x + Math.cos(a) * DRIVE.autoDunkRange, rc.y + Math.sin(a) * DRIVE.autoDunkRange, PALETTE.cobalt); }
      dot(p.pos.x, p.pos.y - 3, inPaint(p, E) ? PALETTE.core : ownSide(p, E, HUNDRED.halfcourtDepth) ? PALETTE.cyan : PALETTE.indigo);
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
