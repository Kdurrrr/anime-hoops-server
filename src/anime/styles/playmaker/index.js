// PLAYMAKER - deception for the team (request 11 §14; docs/anime/playmaker.md). Gameplay only: registers the Style, its
// abilities and its Zone on import, headless-safe. install(anime) loads the presentation (fx.js, sfx.js, cine.js,
// live.js: the live Awakening cinematic and the ultimate overlay are registered from there, page only).
//
//   C  playmaker.nutmeg    NUTMEG: with the ball and a defender in front: the dribble drops, the ball leaves on a low
//                          bounce under his legs toward a spot behind him, he is stunned briefly, and the Playmaker runs
//                          a curve around him. The ball is EXPOSED, not teleported: only he - or a team-mate who touches
//                          it first (the Nutmeg Pass) - takes it in ordinary play; a special recovery (an ability's
//                          forced take) can still steal it. Never snapped back to him.
//   V  playmaker.alleyOop  ALLEY OOP: with the ball and a team-mate in the 2-point area: the real ball is thrown at the
//                          glass, comes off it on the engine's physics, the team-mate runs under it, rises, catches it in
//                          the air and dunks - an ordinary, blockable dunk. Nothing scores by itself.
//   G  YOU CAN'T STOP ME   the Awakening (no condition) - B Push Off, one use
//   B  playmaker.pushOff   PUSH OFF: a false step forward, the lead foot planted (the opponents near him are stunned),
//                          a backward dribble and the universal back fadeaway (blockable; 2 or 3 by the spot).
//   T  playmaker.lockdown  LOCKDOWN: a shorter ordinary steal cooldown; a small speed boost near an enemy ball handler.
//
// Outcomes through the play layer only (play.ball, play.aerial, play.reserve, play.finish, play.shoot, the engine's
// stun); 'playmaker:*' bus events with exact positions; nothing is rolled. With the play layer off every move refuses
// cleanly ('needs the play layer'): each one is a ball transaction of the play layer.
import { registerStyle, registerZone } from '../../core/style.js';
import { registerAbility } from '../../core/ability.js';
import { ACT, EV } from '../../play/contracts.js';
import { SHOOT_EV, faceBody, rimOf } from '../../play/shoot.js';
import { FINISH_EV } from '../../play/finish.js';
import { G } from '../../../mathx.js';
import { ID, PALETTE, NUTMEG, OOP, AWAKEN, PUSH, LOCKDOWN, PLAY, STATUS } from './config.js';
import { playOf, slotId, slotBusy, occupy, release } from './play.js';
import { unit, D2, at, r2, rimOfP, rimDist, toRim } from './court.js';
import { nutmegTarget, oopMate } from './targets.js';
import { ICONS } from './icons.js';
import { AI } from './ai.js';
import { moveBusy } from '../../core/moves.js';

const NEEDS_PLAY = 'needs the play layer';
const eidOf = (ctx, move) => `playmaker.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
const ang = (u) => Math.atan2(u.y, u.x);
function leg(ctx, { dir, dist, dur, face = undefined }) {
  const pl = playOf(ctx.layer), p = ctx.p, ball = p.ball ? 'carry' : undefined;
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / Math.max(1e-6, dur), ball, face, act: slotId(ctx.ab.id) }) : null;
  return r?.ok ? r.handle : null;
}
function stopLeg(ctx, why = 'stop') { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
function stickDir(ctx) {
  const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null;
}
// the side of a direction u with more room (1 = left of u, -1 = right) - the run around the defender
function roomySide(E, p, u) {
  const B = E.bounds(), room = (s) => {
    const x = p.pos.x - u.y * s * 6, y = p.pos.y + u.x * s * 6;
    return Math.min(x - B.x0, B.x1 - x, y - B.y0, B.y1 - y);
  };
  return room(1) >= room(-1) ? 1 : -1;
}
// the shot a move released, followed to the world's judgment (the 'make' / 'miss' event for fx)
function followShot(ctx, move) {
  const D = ctx.data, rec = D.rec;
  if (!rec || D.judged || !rec.judged) return false;
  D.judged = true;
  const by = rec.by || ctx.p;
  ctx.emit(`playmaker:${move}`, { stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(by, ctx.engine) : at(by), pts: rec.matchPts ?? rec.pts ?? null, by, eid: D.eid });
  return true;
}
function pollJudge(ctx, move, left = 3.2) {
  const D = ctx.data, E = ctx.engine;
  if (!D.rec || D.judged) return;
  const poll = () => { if (followShot(ctx, move)) return; left -= 0.25; if (left > 0) E.after(0.25, poll); };
  E.after(0.25, poll);
}

// ================================================================ C (ball): NUTMEG
function unreserve(ctx) {
  const D = ctx.data, pl = playOf(ctx.layer);
  if (!D.reserved) return;
  D.reserved = false;
  const r = pl?.ball.state?.().reserved;
  if (r && r.who === ctx.p) pl.ball.unreserve();
}
registerAbility({
  id: 'playmaker.nutmeg', name: 'NUTMEG', kind: 'base', cooldown: NUTMEG.cooldown, icon: ICONS.nutmeg,
  ai: { cat: 'dribble', risk: 0.3, dist: NUTMEG.range },
  desc: 'With the ball and a defender in front: bounce it under his legs, stun him briefly, run around him and catch it. A team-mate may catch it instead.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['low', NUTMEG.low], ['throw', NUTMEG.throw], ['around', NUTMEG.around], ['open', NUTMEG.open]],
  commitAt: 'low', resolveAt: { phase: 'throw', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: 'works alone: a bounce pass under a defender and a run around him', followups: 'none' },
  check(ctx) {
    const p = ctx.p;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!nutmegTarget(p, ctx.engine)) return NUTMEG.noTarget;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'nutmeg');
    D.q = nutmegTarget(p, E).q;
    const u = unit(D.q.pos.x - p.pos.x, D.q.pos.y - p.pos.y);
    // the side he runs around: the stick's side if it leans one way, else the side with more room
    const s = stickDir(ctx), cross = s ? u.x * s.y - u.y * s.x : 0;
    D.side = Math.abs(cross) > 0.25 ? Math.sign(cross) : roomySide(E, p, u);
    D.u = u;
    occupy(ctx, [['low', NUTMEG.low], ['throw', NUTMEG.throw], ['around', NUTMEG.around]], { protect: PLAY.nutmegProtect, move: 'scripted' });
    pl.move.script(p, { vx: p.vel.x * 0.3, vy: p.vel.y * 0.3, face: ang(u) });
    faceBody(p, ang(u));
    ctx.emit('playmaker:nutmeg', { stage: 'low', at: at(p), victim: D.q, side: D.side, eid: D.eid });
  },
  // the release: a low bounce pass under his legs to a spot behind him; the defender is stunned
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.q;
    pl.move.script(p, null);
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (!E.inPlay(q)) return { ok: false, reason: 'gone' };
    const u = unit(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
    const T = E.clampToBounds(q.pos.x + u.x * NUTMEG.behind, q.pos.y + u.y * NUTMEG.behind, 1.5);
    const w = unit(T.x - p.pos.x, T.y - p.pos.y);
    const vel = { vx: w.x * NUTMEG.speed, vy: w.y * NUTMEG.speed, vz: NUTMEG.vz };
    const r = pl.ball.release(p, 'toss', { vel });
    if (!r?.ok) return { ok: false, reason: r?.reason || 'not released' };
    const b = r.ball;
    b.x = p.pos.x + w.x * 0.8; b.y = p.pos.y + w.y * 0.8; b.z = NUTMEG.relZ; b.vx = vel.vx; b.vy = vel.vy; b.vz = vel.vz;
    D.ball = b; D.T = T; D.tRel = ctx.layer.now(); D.past = { x: q.pos.x, y: q.pos.y };
    // his own hands are off it until it is under and past the defender (no instant self-catch at the release)
    D.noCatch = p.noCatch; p.noCatch = 'playmaker.nutmeg'; D.handsOff = true;
    ctx.onEnd(() => { if (p.noCatch === 'playmaker.nutmeg') p.noCatch = D.noCatch ?? false; });
    // exposed, not free: in ordinary play only he collects it (a team-mate's touch is taken in step: the Nutmeg Pass)
    pl.ball.reserve(p, NUTMEG.around + NUTMEG.open);
    D.reserved = true;
    const st = E.stun(q, NUTMEG.stun, { by: p, source: ctx.ab.id, name: 'NUTMEG' });
    ctx.emit('playmaker:nutmeg', { stage: 'throw', at: at(p), to: T, victim: q, through: at(q), stunned: !!st, eid: D.eid });
    return { ok: true, result: { victim: q.name, stunned: !!st } };
  },
  enter: {
    // the run: a curve around the defender's side to the spot the ball is rolling to
    around(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, q = D.q;
      if (!D.ball) return;
      const s = { x: -D.u.y * D.side, y: D.u.x * D.side };
      D.way = E.clampToBounds(q.pos.x + s.x * NUTMEG.side - D.u.x * 0.5, q.pos.y + s.y * NUTMEG.side - D.u.y * 0.5, 1.2);
      D.wi = 0;
      ctx.emit('playmaker:nutmeg', { stage: 'around', at: at(p), side: D.side, way: D.way, eid: D.eid });
    },
    open(ctx) {
      stopLeg(ctx);
      release(ctx, 'open');
      ctx.free();
      if (!ctx.data.done) ctx.emit('playmaker:nutmeg', { stage: 'open', at: at(ctx.p), eid: ctx.data.eid });
    },
  },
  step(ctx, h) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), b = D.ball;
    // (q14-protect4: once the ball is collected the move is over - 'open' is the uncollected ball's 1.4 s, so the run
    // ends here instead of holding on 1.4 s around a ball back in ordinary play)
    if (D.done) { if (ctx.phase === 'open') ctx.next(); return; }
    if (!b) return;
    // somebody has it now (his hands, a team-mate's, a special recovery) or it left the game: the transaction is over
    if (b.heldBy || !E.gameBalls().includes(b)) {
      const who = pl.holder();
      D.done = true; stopLeg(ctx); unreserve(ctx);
      const how = who === p ? 'catch' : who && E.sameTeam(who, p) ? 'pass' : who ? 'recovered' : 'lost';
      ctx.emit('playmaker:nutmeg', { stage: how, at: who ? at(who) : at(p), by: who || null, eid: D.eid });
      if (ctx.phase === 'around' || ctx.phase === 'open') ctx.next();
      return;
    }
    // his hands come back once the ball is past the defender's feet (or it stopped short, or a safety time)
    if (D.handsOff) {
      const along = (b.x - D.past.x) * D.u.x + (b.y - D.past.y) * D.u.y, slow = Math.hypot(b.vx || 0, b.vy || 0) < 3;
      if (along > 0.8 || slow || ctx.layer.now() - D.tRel > NUTMEG.around) { D.handsOff = false; if (p.noCatch === 'playmaker.nutmeg') p.noCatch = D.noCatch ?? false; }
    }
    // the Nutmeg Pass: a team-mate whose hands meet the exposed ball takes it (the reservation keeps it from the
    // ordinary collector, so his catch is taken here); his own hands likewise, once they are back
    for (const q of [p, ...E.teammatesOf(p)]) {
      if (!E.inPlay(q) || q.down || q.ball || (q === p && D.handsOff)) continue;
      if (Math.hypot(b.x - q.pos.x, b.y - q.pos.y) <= NUTMEG.catchR && b.z <= (q.z || 0) + NUTMEG.catchZ) {
        if (pl.ball.transfer(b, q, 'catch', { force: q !== p })?.ok) return;
      }
    }
    if (ctx.phase !== 'around') return;
    // steer the run: first wide of the defender, then at the rolling ball
    const tgt = D.wi === 0 ? D.way : { x: b.x + (b.vx || 0) * 0.08, y: b.y + (b.vy || 0) * 0.08 };
    const dx = tgt.x - p.pos.x, dy = tgt.y - p.pos.y, l = Math.hypot(dx, dy);
    if (D.wi === 0 && l < 1) { D.wi = 1; D.sinceSteer = 1; }
    D.sinceSteer = (D.sinceSteer ?? 1) + h;
    if (l > 0.3 && D.sinceSteer >= 0.05) {
      D.sinceSteer = 0;
      stopLeg(ctx);
      const dist = Math.min(l, NUTMEG.runSpeed * 0.2);
      D.leg = leg(ctx, { dir: unit(dx, dy), dist, dur: Math.max(0.03, dist / NUTMEG.runSpeed), face: Math.atan2(dy, dx) });
    }
  },
  end(ctx) {
    const D = ctx.data;
    stopLeg(ctx);
    playOf(ctx.layer)?.move.script(ctx.p, null);
    unreserve(ctx);
    if (D.ball && !D.done) ctx.emit('playmaker:nutmeg', { stage: 'loose', at: { x: D.ball.x, y: D.ball.y }, eid: D.eid });
    ctx.emit('playmaker:nutmeg', { stage: 'end', at: at(ctx.p), eid: D.eid });
  },
});

// ================================================================ V (ball): ALLEY OOP
function onOopCatch(ctx, e) {
  const D = ctx.data, q = D.mate, pl = playOf(ctx.layer);
  D.caught = true;
  if (D.R && D.R.state === 'live') D.R.end('caught');
  const r = pl.finish.alleyOop(q, { ability: true, kind: 'dunk' });
  D.dunk = !!(r?.ok || r?.buffered);
  ctx.emit('playmaker:alleyOop', { stage: 'catch', at: { x: e.at.x, y: e.at.y, z: r2(e.at.z) }, mate: q, dunk: D.dunk, eid: D.eid });
  if (ctx.phase === 'flight') ctx.next();
}
registerAbility({
  id: 'playmaker.alleyOop', name: 'ALLEY OOP', kind: 'base', cooldown: OOP.cooldown, icon: ICONS.alleyOop,
  ai: { cat: 'pass', risk: 0.25, dist: OOP.range },
  desc: 'With the ball and a team-mate in the 2-point area: throw it off the backboard; he rises, catches it and dunks. The dunk can be blocked.',
  requires: { ball: 'own', airborne: false },
  target: { kind: 'none' },
  phases: [['wind', OOP.wind], ['flight', OOP.window], ['finish', OOP.follow]],
  commitAt: 'wind', resolveAt: { phase: 'flight', at: 0 },
  cancelOn: ['stun', 'dead'],
  interruptible: false,
  copy: { ok: true, why: "works alone: a throw at the glass and the team-mate's own dunk", followups: 'none' },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!E.attackHoop(p)) return 'no hoop';
    if (!oopMate(p, E)) return OOP.noMate;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    D.eid = eidOf(ctx, 'alleyOop');
    D.mate = oopMate(p, E);
    D.hoop = E.attackHoop(p);
    occupy(ctx, [['wind', OOP.wind]], { move: 'scripted' });
    pl.move.script(p, { vx: 0, vy: 0, face: ang(toRim(p, E)) });
    faceBody(p, ang(toRim(p, E)));
    ctx.emit('playmaker:alleyOop', { stage: 'wind', at: at(p), mate: D.mate, eid: D.eid });
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer), q = D.mate, hoop = D.hoop;
    pl.move.script(p, null);
    release(ctx, 'throw');
    if (!p.ball) return { ok: false, reason: 'ball lost' };
    if (!q || !E.inPlay(q) || q.down) return { ok: false, reason: OOP.noMate };
    const t = pl.reserve.take({ by: p, who: [q], ball: true, kind: 'playmaker.alleyOop', dur: OOP.window + 1.5, allow: [ACT.DUNK, ACT.LAYUP, ACT.JUMP], cancelOn: ['stun', 'leave', 'dead', 'score'] });
    if (!t.ok) return { ok: false, reason: t.reason || 'reserved' };
    const R = D.R = t.R;
    const vel = pl.aerial.boardThrow(p, hoop, { aimZ: OOP.aimZ, speed: OOP.speed });
    const b0 = p.ball;
    const pred = pl.aerial.predictBoard({ x: b0.x, y: b0.y, z: b0.z, vx: vel.vx, vy: vel.vy, vz: vel.vz }, hoop, { catchZ: OOP.catchZ });
    const rel = R.release(p, 'toss', { vel });
    if (!rel?.ok) { R.cancel('refused'); return { ok: false, reason: rel?.reason || 'not released' }; }
    D.ball = rel.ball; D.t0 = ctx.layer.now(); D.pred = pred;
    pl.ball.reserve(q, OOP.window);
    // the dunker: runs at the spot under the catch point, rises so his hands meet it on its way down, catches, dunks
    const c = rimOfP(p, E);
    const spot = pred?.at ? E.clampToBounds(pred.at.x, pred.at.y, 1) : { x: c.x - hoop.dir * 3, y: c.y };
    D.spot = spot;
    const reach = q.d?.standReach ?? 8.1;
    D.riseH = Math.max(2, Math.min(5.2, (pred?.at?.z ?? OOP.catchZ) - reach + 1.2));
    D.tApex = Math.sqrt((2 * D.riseH) / G);
    D.riseAt = D.t0 + Math.max(0.1, (pred?.catchT ?? 0.9) - D.tApex);
    R.steer(q, (qq, base) => {
      const dx = spot.x - qq.pos.x, dy = spot.y - qq.pos.y, l = Math.hypot(dx, dy);
      return { ...base, dir: l > 0.6 ? { x: dx / l, y: dy / l } : { x: 0, y: 0 }, sprint: true, moves: [], arrows: [] };
    });
    D.V = pl.aerial.catchVolume(q, { R, zMin: 3, zMax: 11, r: OOP.catchR, until: D.t0 + OOP.window, source: ctx.ab.id, delay: Math.max(0.12, (pred?.hitT ?? 0.3) + 0.02), descending: true, onCatch: (e) => onOopCatch(ctx, e) });
    ctx.onEnd(() => { D.V?.off?.(); if (D.R && D.R.state === 'live') D.R.end('ability end'); });
    // the dunk is an ordinary one (2, blockable): its rim frame and a block are followed for the events
    const offRim = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === q && D.caught && !D.rec) { D.rec = e.rec || null; ctx.emit('playmaker:alleyOop', { stage: 'slam', at: at(q), mate: q, eid: D.eid }); } });
    const offBlk = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === q && D.caught && !D.blocked) { D.blocked = e.who || true; ctx.emit('playmaker:alleyOop', { stage: 'blocked', at: at(q), by: e.who || null, mate: q, eid: D.eid }); } });
    ctx.onEnd(offRim); ctx.onEnd(offBlk);
    ctx.free();
    ctx.emit('playmaker:alleyOop', { stage: 'throw', at: at(p), mate: q, vel, spot, board: pred?.hit || null, catchAt: pred?.at || null, eid: D.eid });
    return { ok: true, result: { mate: q.name } };
  },
  step(ctx) {
    const D = ctx.data, q = D.mate, pl = playOf(ctx.layer), now = ctx.layer.now(), b = D.ball;
    if (!D.R) return;
    if (!D.board && D.pred?.hitT != null && now - D.t0 >= D.pred.hitT - 1e-6) { D.board = true; ctx.emit('playmaker:alleyOop', { stage: 'board', at: D.pred.hit, eid: D.eid }); }
    if (ctx.phase === 'flight' && !D.caught) {
      if (!D.rose && now >= D.riseAt - 1e-9 && q.grounded !== false && !q.down && D.R.state === 'live') {
        D.rose = true;
        D.R.steer(q, null);
        pl.aerial.rise(q, { height: D.riseH, toward: D.spot, speed: 12, source: ctx.ab.id });
        ctx.emit('playmaker:alleyOop', { stage: 'rise', at: at(q), mate: q, eid: D.eid });
      }
      const over = D.R.state !== 'live' || now - D.t0 >= OOP.window - 1e-6;
      if (over && !D.caught) {
        D.missed = D.R.state !== 'live' ? D.R.why || 'ended' : 'time';
        D.V?.off?.();
        if (D.R.state === 'live') D.R.end('missed');
        const r = pl.ball.state?.().reserved;
        if (r && r.who === q) pl.ball.unreserve();
        ctx.emit('playmaker:alleyOop', { stage: 'miss', why: D.missed, at: b ? { x: b.x, y: b.y } : at(q), eid: D.eid });
        ctx.next();
      }
      return;
    }
    if (ctx.phase === 'finish' && D.rec && followShot(ctx, 'alleyOop')) ctx.next();
  },
  end(ctx) {
    const D = ctx.data, pl = playOf(ctx.layer);
    pl?.move.script(ctx.p, null);
    if (D.R && D.R.state === 'live') D.R.end('ability end');
    const r = pl?.ball.state?.().reserved;
    if (r && r.who === D.mate) pl.ball.unreserve();
    pollJudge(ctx, 'alleyOop', OOP.follow);
    ctx.emit('playmaker:alleyOop', { stage: 'end', at: at(ctx.p), caught: !!D.caught, eid: D.eid });
  },
});

// ================================================================ B (awakened, ball): PUSH OFF
registerAbility({
  id: 'playmaker.pushOff', name: 'PUSH OFF', kind: 'awakened', cooldown: 0, uses: PUSH.uses, icon: ICONS.pushOff,
  ai: { cat: 'shot', risk: 0.15, dist: PUSH.range },
  desc: 'Once per Awakening, with the ball: a false step, a backward dribble that stuns everyone near you, and a fadeaway. Blockable.',
  requires: { ball: 'own', awakened: true, airborne: false },
  target: { kind: 'none' },
  phases: [['jab', PUSH.jab], ['plant', PUSH.plant], ['pull', PUSH.pull], ['shot', PUSH.follow]],
  commitAt: 'jab', resolveAt: { phase: 'shot', at: 0 },
  cancelOn: ['stun', 'ballLost', 'dead'],
  interruptible: true,
  whiff: 'refund',
  copy: { ok: false, why: "a once-per-Awakening move tied to Playmaker's Awakening" },
  check(ctx) {
    const p = ctx.p, E = ctx.engine;
    if (!playOf(ctx.layer)) return NEEDS_PLAY;
    if (moveBusy(p)) return 'busy';
    if (!E.attackHoop(p)) return 'no hoop';
    if (rimDist(p, E) + PUSH.pullDist > PUSH.range) return PUSH.tooFar;
    return slotBusy(ctx);
  },
  start(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine;
    D.eid = eidOf(ctx, 'pushOff'); D.F = toRim(p, E);
    occupy(ctx, [['jab', PUSH.jab], ['plant', PUSH.plant], ['pull', PUSH.pull]], { protect: PLAY.pushProtect, move: 'scripted' });
    const off = ctx.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who !== p || D.rec) return; D.rec = e.rec || null; ctx.emit('playmaker:pushOff', { stage: 'release', at: at(p), D: r2(rimDist(p, E)), pts: e.pts ?? null, eid: D.eid }); });
    const offB = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = e.who || true; ctx.emit('playmaker:pushOff', { stage: 'blocked', at: at(p), by: e.who || null, eid: D.eid }); } });
    ctx.onEnd(off); ctx.onEnd(offB);
    D.leg = leg(ctx, { dir: D.F, dist: PUSH.jabDist, dur: PUSH.jab, face: ang(D.F) });
    ctx.emit('playmaker:pushOff', { stage: 'jab', at: at(p), dir: D.F, eid: D.eid });
  },
  enter: {
    // the lead foot planted: the opponents near him are stunned (stun immunity resists it)
    plant(ctx) {
      const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
      stopLeg(ctx);
      p.vel.x = 0; p.vel.y = 0;
      pl.move.script(p, { vx: 0, vy: 0, face: ang(D.F) });
      const hit = [];
      for (const q of E.opponentsOf(p)) {
        if (!E.inPlay(q) || q.down || D2(q.pos, p.pos) > PUSH.stunR) continue;
        if (E.stun(q, PUSH.stun, { by: p, source: ctx.ab.id, name: 'PUSHED OFF' })) hit.push(q);
      }
      D.hit = hit;
      ctx.emit('playmaker:pushOff', { stage: 'plant', at: at(p), victims: hit, r: PUSH.stunR, eid: D.eid });
    },
    pull(ctx) {
      const p = ctx.p, D = ctx.data;
      playOf(ctx.layer).move.script(p, null);
      const back = { x: -D.F.x, y: -D.F.y };
      D.leg = leg(ctx, { dir: back, dist: PUSH.pullDist, dur: PUSH.pull, face: ang(D.F) });
      ctx.emit('playmaker:pushOff', { stage: 'pull', at: at(p), dir: back, eid: D.eid });
    },
  },
  resolve(ctx) {
    const p = ctx.p, D = ctx.data, E = ctx.engine, pl = playOf(ctx.layer);
    stopLeg(ctx);
    if (!p.ball) return { ok: false, reason: D.blocked ? 'blocked' : 'ball lost' };
    release(ctx, 'fade');
    const c = rimOfP(p, E), aim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x), back = { x: -Math.cos(aim), y: -Math.sin(aim) };
    ctx.apply(p, { id: STATUS.pushShot, name: null, cat: 'buff', family: STATUS.pushShot, caps: { 'pp.shoot.aimAssist': { add: PUSH.assist } }, dur: 1.8, show: false });
    const r = pl.shoot.begin(p, { aim, hold: true, dir: back });
    if (!r?.ok && !r?.buffered) { ctx.layer.status.remove(p, STATUS.pushShot, 'no shot'); return { ok: false, reason: r?.reason || 'no shot' }; }
    D.shot = true;
    ctx.emit('playmaker:pushOff', { stage: 'fade', at: at(p), D: r2(rimDist(p, E)), eid: D.eid });
    return { ok: true, result: { stunned: (D.hit || []).length } };
  },
  step(ctx) {
    const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer);
    if (ctx.phase !== 'shot' || !D.shot) return;
    if (D.rec) { ctx.free(); if (followShot(ctx, 'pushOff')) ctx.next(); return; }
    if (ctx.phaseT > 0.1 && !pl.actions.is(p, ACT.SHOOT)) ctx.next();
  },
  end(ctx) {
    const p = ctx.p, D = ctx.data;
    stopLeg(ctx);
    playOf(ctx.layer)?.move.script(p, null);
    pollJudge(ctx, 'pushOff', PUSH.follow);
    ctx.emit('playmaker:pushOff', { stage: 'end', at: at(p), shot: !!D.shot, eid: D.eid });
  },
});

// ================================================================ (T) Zone LOCKDOWN
function enemyHandlerNear(ctx) {
  const p = ctx.p, E = ctx.engine, H = E.holderOf(p);
  return !!(H && H !== p && !E.sameTeam(H, p) && E.inPlay(H) && D2(H.pos, p.pos) <= LOCKDOWN.near);
}
registerZone({
  id: 'playmaker.lockdown', name: 'LOCKDOWN', style: ID, dur: LOCKDOWN.dur,
  blurb: 'Shorter steal cooldown; a little faster near an enemy ball handler.',
  components: [
    { id: 'stealCd', kind: 'general', tag: 'defense', text: 'Shorter ordinary steal cooldown' },
    { id: 'nearSpeed', kind: 'general', tag: 'movement', text: 'A small speed boost near an enemy with the ball' },
  ],
  start(ctx) {
    const p = ctx.p;
    ctx.apply(p, { id: STATUS.lockdown, cat: 'buff', family: STATUS.lockdown, caps: { 'pp.steal.cooldown': { mul: LOCKDOWN.stealCd } }, dur: ctx.left, show: false });
    ctx.emit('playmaker:zone', { stage: 'on', zone: 'playmaker.lockdown', at: at(p) });
  },
  step(ctx) {
    const p = ctx.p, want = enemyHandlerNear(ctx) && !p.ball, has = ctx.status.has(p, STATUS.lockdownSpeed), pl = playOf(ctx.layer);
    if (want && !has) {
      ctx.apply(p, { id: STATUS.lockdownSpeed, cat: 'buff', family: LOCKDOWN.family, caps: pl ? { runSpeed: { mul: LOCKDOWN.speed }, 'pp.move.run': { mul: LOCKDOWN.speed } } : { runSpeed: { mul: LOCKDOWN.speed } }, dur: ctx.left, show: false });
      ctx.emit('playmaker:zone', { stage: 'press', at: at(p), on: true });
    } else if (!want && has) { ctx.status.remove(p, STATUS.lockdownSpeed, 'far'); ctx.emit('playmaker:zone', { stage: 'press', at: at(p), on: false }); }
  },
  end(ctx) {
    const p = ctx.p;
    ctx.layer.status.remove(p, STATUS.lockdown, 'zone end');
    ctx.layer.status.remove(p, STATUS.lockdownSpeed, 'zone end');
    ctx.layer.bus.emit('playmaker:zone', { who: p, stage: 'off', zone: 'playmaker.lockdown', at: at(p) });
  },
});

// ================================================================ the Style
registerStyle({
  id: ID, name: 'PLAYMAKER', title: 'Creative Playmaker', rarity: 'epic',
  desc: 'Point guard, offense and playmaking (Basketball: Zero Playmaker). "A creative playmaker that will surely pull off some outsmarting plays."',
  blurb: 'A nutmeg under the defender, an alley-oop off the glass for a team-mate, and a push-off fadeaway.',
  palette: PALETTE,
  passive: null,
  slots: { a1: 'playmaker.nutmeg', a2: 'playmaker.alleyOop' },
  moves: [['C', 'NUTMEG (ball, defender in front)'], ['V', 'ALLEY OOP (ball, team-mate inside the arc)'], ['G', AWAKEN.name], ['B', 'PUSH OFF (awakened)'], ['T', 'LOCKDOWN']],
  zoneInfo: [{ id: 'playmaker.lockdown', name: 'LOCKDOWN', blurb: 'Shorter steal cooldown; a little faster near an enemy ball handler.' }],
  zones: ['playmaker.lockdown'],
  awakening: {
    id: 'playmaker.awaken', name: AWAKEN.name, requires: AWAKEN.requiresBall ? { ball: 'own' } : null, dur: AWAKEN.dur, endOnSpent: AWAKEN.endOnSpent,
    slots: { a1: 'playmaker.nutmeg', a2: 'playmaker.alleyOop', a3: 'playmaker.pushOff' }, cine: AWAKEN.cine, hold: AWAKEN.hold,
    start(ctx) { ctx.emit('playmaker:awaken', { stage: 'start', at: at(ctx.p) }); },
    end(ctx, why) { ctx.emit('playmaker:awaken', { stage: 'end', at: at(ctx.p), why }); },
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
export { AI, nutmegTarget, oopMate };
