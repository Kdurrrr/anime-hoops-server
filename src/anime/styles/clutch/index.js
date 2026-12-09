// CLUTCH - solid fundamentals executed sharp (request 11 §11; docs/anime/clutch.md). Gameplay only: registers the
// Style, its abilities and its Zone on import, headless-safe. install(anime) loads the presentation (fx.js, sfx.js,
// cine.js, live.js: the live Awakening cinematic and the ultimate overlay are registered from there, page only).
//
//   C  clutch.jumpStop   JUMP STOP: with the ball, the dribble is picked up, a real forward hop toward the rim, a
//                        two-foot stop that kills the momentum, then the universal jump shot (blockable; 2 or 3 by the
//                        spot it rises from). Refused "Too far away from hoop!" past the range where it would go up.
//   V  clutch.pressure   PRESSURE DEFENSE: without the ball, a low defensive slide at the nearest loose ball or enemy
//                        ball handler (else along the stick: it can whiff). At a handler in reach, the ball is knocked
//                        away (loose, nobody's); if his dribble protects it, the slide is beaten: Clutch's ankles break
//                        (the universal failed-steal ankle break) and the handler keeps it.
//   G  CLUTCH UP         the Awakening (needs the ball) - B Clutch 3, one use
//   B  clutch.clutch3    CLUTCH 3: with the ball, a forward threat, the plant, and the universal back fadeaway - a
//                        special scoring transaction (play.score) counts it 3 if it goes in, wherever inside the range
//                        it went up ("from the 2-point line, a fadeaway that lands as a 3"). Blockable; a miss is a miss.
//   T  clutch.hustle     HUSTLE: slightly faster running while the ball is loose (nobody holds it), never otherwise.
//
// Outcomes through the play layer only (play.ball, the action slot, play.protect, play.ankle, play.shoot, play.score);
// 'clutch:*' bus events with exact positions; seeded streams only (none needed: nothing is rolled). With the play layer
// off, Jump Stop and Pressure Defense use the engine recipes and Clutch 3 refuses ('needs the play layer').
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV, CAUSE, PROT, STEAL_OUT } from '../../play/contracts.js';
import { SHOOT_EV, airborne, faceBody } from '../../play/shoot.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, JUMP, PRESSURE, AWAKEN, THREE, HUSTLE, PLAY, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim } from './court.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const NEEDS_PLAY = 'needs the play layer';
const eidOf = (ctx, move) => `clutch.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const ang = (u) => Math.atan2(u.y, u.x);
// a dash leg (the play layer's dash, else the engine's drive); carry the ball when he has it
function leg(ctx, { dir, dist, dur, face = undefined }) {
  const pl = playOf(ctx.layer), p = ctx.p, ball = p.ball ? 'carry' : undefined;
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / Math.max(1e-6, dur), ball, face, act: slotId(ctx.ab.id) }) : ctx.engine.drive(p, { dir, dist, speed: dist / dur, ball });
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why) { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
// the shot a move released, followed to the world's judgment (the 'make' / 'miss' event for fx), by the freed run
function followShot(ctx, move) {
  const D = ctx.data, rec = D.rec;
  if (!rec || D.judged || !rec.judged) return false;
  D.judged = true;
  ctx.emit(`clutch:${move}`, { stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(ctx.p, ctx.engine) : at(ctx.p), pts: rec.matchPts ?? rec.pts ?? null, eid: D.eid });
  return true;
}
// the run ended with the ball still in the air: a short poll reads the judgment (the 'make' / 'miss' for fx)
function pollJudge(ctx, move, left = 3.2) {
  const D = ctx.data, E = ctx.engine;
  if (!D.rec || D.judged) return;
  const poll = () => { if (followShot(ctx, move)) return; left -= 0.25; if (left > 0) E.after(0.25, poll); };
  E.after(0.25, poll);
}
function watchRelease(ctx, move, onRec = null) {
  const p = ctx.p, D = ctx.data;
  const off = ctx.bus.on(SHOOT_EV.RELEASE, (e) => {
    if (e.who !== p || D.rec) return;
    D.rec = e.rec || null;
    onRec?.(D.rec, e);
    ctx.emit(`clutch:${move}`, { stage: 'release', at: at(p), D: r2(rimDist(p, ctx.engine)), pts: e.pts ?? null, eid: D.eid });
  });
  ctx.onEnd(off);
  const offB = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = e.who || true; ctx.emit(`clutch:${move}`, { stage: 'blocked', at: at(p), by: e.who || null, eid: D.eid }); } });
  ctx.onEnd(offB);
}

// ================================================================ C: JUMP STOP
registerAbility({
  id: 'clutch.jumpStop', name: 'JUMP STOP', kind: 'base', cooldown: JUMP.cooldown, icon: ICONS.jumpStop,
  ai: { cat: 'shot', risk: 0.2, dist: JUMP.range },
  desc: 'With the ball: hop toward the hoop, stop on two feet and rise into the shot. Can be a three. Blockable.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['gather', JUMP.gather], ['hop', JUMP.hop], ['stop', JUMP.stop], ['shot', JUMP.follow]],
  commitAt: 'gather', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a hop and the borrower\'s own jump shot', followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (moveBusy(p)) return 'busy';
    if (!E.attackHoop(p)) return 'no hoop';
    if (Math.max(0, rimDist(p, E) - JUMP.dist) > JUMP.range) return JUMP.tooFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'jumpStop'); D.F = toRim(p, E); D.from = at(p);
    if (pl) {
      occupy(ctx, [['gather', JUMP.gather], ['hop', JUMP.hop], ['stop', JUMP.stop]], { protect: PLAY.jumpProtect, move: 'scripted' });
      watchRelease(ctx, 'jumpStop');
      pl.ball.set?.('shotPrep', { by: p });               // (the dribble is picked up: the ball is in the hands now)
      pl.move.script(p, { vx: p.vel.x * 0.3, vy: p.vel.y * 0.3, face: ang(D.F) });
    }
    faceBody(p, ang(D.F));
    ctx.emit('clutch:jumpStop', { stage: 'gather', at: D.from, eid: D.eid });
  },
  enter: {
    // the forward hop: toward the rim, never past the edge of the paint's front (it stops short of the rim)
    hop(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      D.F = toRim(p, E);
      const d = rimDist(p, E), go = Math.max(0, Math.min(JUMP.dist, d - 4));
      const to = E.clampToBounds(p.pos.x + D.F.x * go, p.pos.y + D.F.y * go, JUMP.margin);
      const dist = D2(to, p.pos);
      pl?.move.script(p, null);
      if (dist > 0.3) D.leg = leg(ctx, { dir: D.F, dist, dur: JUMP.hop - JUMP.stick, face: ang(D.F) });
      airborne(p, (G * (JUMP.hop + 0.02)) / 2);
      ctx.emit('clutch:jumpStop', { stage: 'hop', at: at(p), to, eid: D.eid });
    },
    // the two-foot stop: the momentum compresses, the body squares to the rim
    stop(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx, 'stop');
      p.vel.x = 0; p.vel.y = 0;
      D.F = toRim(p, ctx.engine);
      pl?.move.script(p, { vx: 0, vy: 0, face: ang(D.F) });
      faceBody(p, ang(D.F));
      ctx.emit('clutch:jumpStop', { stage: 'stop', at: at(p), F: D.F, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' };
    release(ctx, 'release');
    pl?.move.script(p, null);
    const c = rimOfP(p, E), aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    ctx.apply(p, { id: STATUS.jumpShot, name: null, cat: 'buff', family: STATUS.jumpShot, caps: { 'pp.shoot.aimAssist': { add: JUMP.assist } }, dur: 1.6, show: false });
    const r = pl ? pl.shoot.begin(p, { aim, hold: true, dir: { x: 0, y: 0 } }) : { ok: E.shoot(p) };
    if (!r?.ok && !r?.buffered) { ctx.layer.status.remove(p, STATUS.jumpShot, 'no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('clutch:jumpStop', { stage: 'rise', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
    return { ok: true, result: { D: r2(rimDist(p, E)) } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase === 'hop' && !D.stuck && ctx.phaseT >= JUMP.hop - JUMP.stick - 1e-9) { D.stuck = true; stopLeg(ctx, 'stick'); p.vel.x = 0; p.vel.y = 0; pl?.move.script(p, { vx: 0, vy: 0, face: ang(D.F) }); }
    if (ctx.phase !== 'shot' || !D.shot) return;
    if (D.rec) { ctx.free(); if (followShot(ctx, 'jumpStop')) ctx.next(); return; }
    if (ctx.phaseT > 0.1 && !(pl ? pl.actions.is(p, ACT.SHOOT) : !!p.move?.shot)) ctx.next();
  },
  end(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'end');
    playOf(ctx.layer)?.move.script(p, null);
    pollJudge(ctx, 'jumpStop', JUMP.follow);
    ctx.emit('clutch:jumpStop', { stage: 'end', at: at(p), shot: !!D.shot, blocked: !!D.blocked, eid: D.eid });
  },
});

// ================================================================ V (no ball): PRESSURE DEFENSE
// what the slide goes at: the nearest loose game ball or enemy ball handler within reach of a slide (else null)
function pressureTarget(ctx) {
  const p = ctx.p, E = ctx.engine, pl = playOf(ctx.layer);
  let best = null, bd = PRESSURE.seek;
  const H = E.holderOf(p);
  if (H && H !== p && !E.sameTeam(H, p) && E.inPlay(H)) { const d = D2(H.pos, p.pos); if (d <= bd) { bd = d; best = { q: H, pos: H.pos, kind: 'handler' }; } }
  if (!H) for (const b of E.looseBalls?.() || []) { if (b.heldBy || (b.z || 0) > 6) continue; const d = Math.hypot(b.x - p.pos.x, b.y - p.pos.y); if (d < bd) { bd = d; best = { b, pos: { x: b.x, y: b.y }, kind: 'loose' }; } }
  return best;
}
function stickDir(ctx) {
  const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : { x: Math.cos(ctx.p.facing || 0), y: Math.sin(ctx.p.facing || 0) };
}
registerAbility({
  id: 'clutch.pressure', name: 'PRESSURE DEFENSE', kind: 'base', cooldown: PRESSURE.cooldown, icon: ICONS.pressure,
  ai: { cat: 'steal', risk: 0.35, dist: PRESSURE.reach },
  desc: 'Without the ball: slide at the loose ball or the ball handler and knock it away. A good dribble beats it - and your ankles.',
  requires: { ball: 'none' },
  target: { kind: 'none' },
  phases: [['stance', PRESSURE.stance], ['slide', PRESSURE.slide], ['contact', PRESSURE.contact], ['recover', PRESSURE.recover]],
  commitAt: 'stance', resolveAt: { phase: 'contact', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: true,
  whiff: 'full',
  copy: { ok: true, why: 'works alone: a slide and a knock-away', followups: 'none' },
  check(ctx) { return slotBusy(ctx); },
  start(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'pressure');
    D.T = pressureTarget(ctx);
    if (pl) occupy(ctx, [['stance', PRESSURE.stance], ['slide', PRESSURE.slide], ['contact', PRESSURE.contact]], { move: 'scripted' });
    pl?.move.script(p, { vx: 0, vy: 0, face: D.T ? Math.atan2(D.T.pos.y - p.pos.y, D.T.pos.x - p.pos.x) : p.facing });
    p.vel.x = 0; p.vel.y = 0;
    ctx.emit('clutch:pressure', { stage: 'stance', at: at(p), victim: D.T?.q || null, kind: D.T?.kind || 'none', eid: D.eid });
  },
  enter: {
    slide(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      const T = D.T = pressureTarget(ctx) || null;                       // (re-read: it may have moved in the stance)
      let dir, dist;
      if (T) {
        // lead the handler a little (where he will be at the sweep); stop at the ball (a loose ball) or at his hip
        const lead = T.q ? { x: T.q.pos.x + (T.q.vel?.x || 0) * PRESSURE.slide * 0.5, y: T.q.pos.y + (T.q.vel?.y || 0) * PRESSURE.slide * 0.5 } : T.pos;
        dir = unit(lead.x - p.pos.x, lead.y - p.pos.y);
        dist = Math.max(0, Math.min(PRESSURE.reach, D2(lead, p.pos) - (T.q ? PRESSURE.touch * 0.6 : 0.4)));
      } else { dir = stickDir(ctx); dist = PRESSURE.whiffDist; }
      pl?.move.script(p, null);
      if (dist > 0.3) D.leg = leg(ctx, { dir, dist, dur: PRESSURE.slide, face: ang(dir) });
      D.dir = dir;
      ctx.emit('clutch:pressure', { stage: 'slide', at: at(p), dir, dist: r2(dist), victim: T?.q || null, kind: T?.kind || 'none', eid: D.eid });
    },
    recover(ctx) {
      const p = ctx.p;
      stopLeg(ctx, 'recover');
      playOf(ctx.layer)?.move.script(p, null);
      p.vel.x *= 0.3; p.vel.y *= 0.3;
      release(ctx, 'recover');
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), T = D.T;
    stopLeg(ctx, 'contact');
    if (!T) { ctx.emit('clutch:pressure', { stage: 'whiff', at: at(p), why: 'nothing there', eid: D.eid }); return { ok: false, reason: 'whiff' }; }
    if (T.kind === 'loose') {
      // a slide to the loose ball: he arrives on it (the ordinary pickup decides who has it)
      ctx.emit('clutch:pressure', { stage: 'arrive', at: at(p), ball: T.b ? { x: T.b.x, y: T.b.y } : null, eid: D.eid });
      return { ok: true, result: { loose: true } };
    }
    const q = T.q;
    const H = E.holderOf(p);
    if (H !== q || !q.ball) { ctx.emit('clutch:pressure', { stage: 'whiff', at: at(p), victim: q, why: 'ball moved', eid: D.eid }); return { ok: false, reason: 'ball moved' }; }
    if (D2(p.pos, q.pos) > PRESSURE.touch) { ctx.emit('clutch:pressure', { stage: 'whiff', at: at(p), victim: q, why: 'too far', eid: D.eid }); return { ok: false, reason: 'missed' }; }
    // his protected dribble beats it: Clutch's ankles break (the universal failed-steal ankle), the handler keeps it
    if (pl) {
      if (pl.protect.has(q, PROT.BALL)) { ctx.emit('clutch:pressure', { stage: 'countered', at: at(p), victim: q, how: 'protected', eid: D.eid }); return { ok: false, reason: 'protected' }; }
      const o = pl.protect.stealOutcome(p, q, { ability: true });
      if (o.out === STEAL_OUT.ANKLE) {
        release(ctx, 'countered');
        const a = pl.ankle.trigger(p, q, { cause: CAUSE.FAILED_STEAL_ANKLE, dir: { x: p.pos.x - q.pos.x, y: p.pos.y - q.pos.y }, source: ctx.ab.id });
        ctx.emit('clutch:pressure', { stage: 'countered', at: at(p), victim: q, how: 'ankle', ankle: !!a?.ok, eid: D.eid });
        return { ok: false, reason: 'crossed up', end: true };
      }
      if (o.out === STEAL_OUT.REFUSED) { ctx.emit('clutch:pressure', { stage: 'countered', at: at(p), victim: q, how: 'protected', eid: D.eid }); return { ok: false, reason: 'protected' }; }
    }
    // knocked away: aside and past the handler, a loose ball (nobody's yet)
    const g = unit(p.pos.x - q.pos.x, p.pos.y - q.pos.y), s = { x: -g.y, y: g.x }, sd = (D.dir && (D.dir.x * s.x + D.dir.y * s.y) < 0) ? -1 : 1;
    const vel = { vx: (s.x * sd * 0.9 - g.x * 0.35) * PRESSURE.deflect, vy: (s.y * sd * 0.9 - g.y * 0.35) * PRESSURE.deflect, vz: PRESSURE.deflectZ };
    const r = pl ? pl.ball.loose(q, { by: p, vel, why: 'deflect' }) : E.knockLoose(q, p, vel);
    if (!r?.ok) { ctx.emit('clutch:pressure', { stage: 'countered', at: at(p), victim: q, how: r?.reason || 'refused', eid: D.eid }); return { ok: false, reason: r?.reason || 'refused' }; }
    if (!p.noCatch) { p.noCatch = 'clutch.pressure'; E.after(PRESSURE.noCatch, () => { if (p.noCatch === 'clutch.pressure') p.noCatch = false; }); }
    ctx.emit('clutch:pressure', { stage: 'knock', at: { x: (p.pos.x + q.pos.x) / 2, y: (p.pos.y + q.pos.y) / 2 }, victim: q, vel, eid: D.eid });
    return { ok: true, result: { knocked: true, victim: q.name } };
  },
  end(ctx) {
    const p = ctx.p;
    stopLeg(ctx, 'end');
    playOf(ctx.layer)?.move.script(p, null);
    ctx.emit('clutch:pressure', { stage: 'end', at: at(p), eid: ctx.data.eid });
  },
});

// ================================================================ B (awakened): CLUTCH 3
registerAbility({
  id: 'clutch.clutch3', name: 'CLUTCH 3', kind: 'awakened', cooldown: 0, uses: THREE.uses, icon: ICONS.clutch3,
  ai: { cat: 'shot', risk: 0.15, dist: THREE.range },
  desc: 'Once per Awakening, with the ball: a jab, then a fadeaway that counts three wherever you take it from. Blockable.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['jab', THREE.jab], ['plant', THREE.plant], ['shot', THREE.follow]],
  commitAt: 'jab', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'refund',
  copy: { ok: false, why: "a once-per-Awakening shot tied to Clutch's Awakening" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!E.attackHoop(p)) return 'no hoop';
    const d = rimDist(p, E);
    if (d < THREE.minD) return THREE.tooClose;
    if (d + THREE.fadeBack > THREE.range) return THREE.tooFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'clutch3'); D.F = toRim(p, E);
    occupy(ctx, [['jab', THREE.jab], ['plant', THREE.plant]], { protect: PLAY.threeProtect, move: 'scripted' });
    // the transaction: it counts THREE.pts if the shot this move releases goes in (bound at the release)
    watchRelease(ctx, 'clutch3', (rec) => {
      const T = pl.score?.open?.({ by: p, pts: THREE.pts, source: ctx.ab.id, kind: 'clutch3' });
      if (T && T.state === 'open' && rec) { T.bindShot(rec, { onMiss: 'none' }); D.T = T; }
      // the shot's own value is three too (what the practice court and the call-outs read; the match reads matchPts)
      if (rec) { rec.pts = THREE.pts; rec.three = true; }
    });
    // the forward threat: a sharp jab at the rim
    D.leg = leg(ctx, { dir: D.F, dist: THREE.jabDist, dur: THREE.jab, face: ang(D.F) });
    ctx.emit('clutch:clutch3', { stage: 'jab', at: at(p), eid: D.eid });
  },
  enter: {
    plant(ctx) {
      const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
      stopLeg(ctx, 'plant');
      p.vel.x = 0; p.vel.y = 0;
      D.F = toRim(p, ctx.engine);
      pl.move.script(p, { vx: 0, vy: 0, face: ang(D.F) });
      faceBody(p, ang(D.F));
      ctx.emit('clutch:clutch3', { stage: 'plant', at: at(p), eid: D.eid });
    },
  },
  // the fadeaway: the universal back fade (its own jump and drift), with the signature's assist
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    if (!p.ball) return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' };
    release(ctx, 'release');
    pl.move.script(p, null);
    const c = rimOfP(p, E), aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x), back = { x: -Math.cos(aim), y: -Math.sin(aim) };
    ctx.apply(p, { id: STATUS.threeShot, name: null, cat: 'buff', family: STATUS.threeShot, caps: { 'pp.shoot.aimAssist': { add: THREE.assist } }, dur: 1.8, show: false });
    const r = pl.shoot.begin(p, { aim, hold: true, dir: back });
    if (!r?.ok && !r?.buffered) { ctx.layer.status.remove(p, STATUS.threeShot, 'no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('clutch:clutch3', { stage: 'fade', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
    return { ok: true, result: { D: r2(rimDist(p, E)) } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'shot' || !D.shot) return;
    if (D.rec) { ctx.free(); if (followShot(ctx, 'clutch3')) ctx.next(); return; }
    if (ctx.phaseT > 0.1 && !pl.actions.is(p, ACT.SHOOT)) ctx.next();
  },
  end(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx, 'end');
    playOf(ctx.layer)?.move.script(p, null);
    // a transaction left open by a shot never released: cancelled (the bound one closes itself on the judgment)
    if (D.T && D.T.state === 'open' && !D.rec) D.T.cancel('no shot');
    pollJudge(ctx, 'clutch3', THREE.follow);
    ctx.emit('clutch:clutch3', { stage: 'end', at: at(p), shot: !!D.shot, eid: D.eid });
  },
});

// ================================================================ (T) Zone HUSTLE
// (the ball is loose: nobody holds a game ball and none is a pass in the air)
function ballLoose(ctx) {
  const pl = playOf(ctx.layer), E = ctx.engine;
  if (pl) { const s = pl.ball.state(); return !s.holder && !s.flight && (E.looseBalls?.() || []).length > 0; }
  return !E.holderOf() && (E.looseBalls?.() || []).length > 0;
}
registerZone({
  id: 'clutch.hustle', name: 'HUSTLE', style: ID, dur: HUSTLE.dur,
  blurb: 'Slightly faster while the ball is loose.',
  components: [{ id: 'looseSpeed', kind: 'general', tag: 'movement', text: 'Slightly faster while the ball is loose' }],
  start(ctx) { ctx.emit('clutch:zone', { stage: 'on', zone: 'clutch.hustle', at: at(ctx.p) }); },
  step(ctx) {
    const p = ctx.p, want = ballLoose(ctx) && !p.ball, has = ctx.status.has(p, STATUS.hustle), pl = playOf(ctx.layer);
    if (want && !has) {
      ctx.apply(p, { id: STATUS.hustle, cat: 'buff', family: HUSTLE.family, caps: pl ? { runSpeed: { mul: HUSTLE.speed }, 'pp.move.run': { mul: HUSTLE.speed } } : { runSpeed: { mul: HUSTLE.speed } }, dur: ctx.left, show: false });
      ctx.emit('clutch:zone', { stage: 'hustle', at: at(p), on: true });
    } else if (!want && has) { ctx.status.remove(p, STATUS.hustle, 'ball held'); ctx.emit('clutch:zone', { stage: 'hustle', at: at(p), on: false }); }
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, STATUS.hustle, 'zone end');
    ctx.layer.bus.emit('clutch:zone', { who: p, stage: 'off', zone: 'clutch.hustle', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'CLUTCH', title: 'Clutch Shooter', rarity: 'rare',
  desc: 'Power forward, an all-rounder (Basketball: Zero Clutch). "A reliable all-rounder with a clutch shooter\'s mentality, and decent defense."',
  blurb: 'A jump-stop jumper, a defensive slide that knocks it loose, and the fadeaway that counts three.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'clutch.jumpStop', a2: 'clutch.pressure' },
  moves: [['C', 'JUMP STOP'], ['V', 'PRESSURE DEFENSE'], ['G', AWAKEN.name], ['B', 'CLUTCH 3 (awakened)'], ['T', 'HUSTLE']],
  zoneInfo: [{ id: 'clutch.hustle', name: 'HUSTLE', blurb: 'Slightly faster while the ball is loose.' }],
  zones: ['clutch.hustle'],
  awakening: {
    id: 'clutch.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: 'clutch.jumpStop', a2: 'clutch.pressure', a3: 'clutch.clutch3' }, cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('clutch:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('clutch:awaken', { stage: 'end', at: at(ctx.p), why }); },
  },
  ai: AI,
});

export async function install(anime) {
  const [{ installFx }, { installSfx }, { installCine }, { registerLive }] = await Promise.all([import('./fx.js'), import('./sfx.js'), import('./cine.js'), import('./live.js')]);
  registerLive(anime);
  installSfx(anime);
  installCine(anime);
  return installFx(anime);
}
export { AI };
