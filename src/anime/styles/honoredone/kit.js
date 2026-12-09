// HONORED ONE's move helpers (the shape of SILVER's, kept here so the Style folder stands alone): the dash legs, the
// stick, the clear-back rule, the finish watchers and the score transaction bound to a made finish. Sim code: no
// randomness, no wall clock.
import { EV } from '../../play/contracts.js';
import { SHOOT_EV, rimOf } from '../../play/shoot.js';
import { RIM_Z } from '../../../config.js';
import { FINISH_EV } from '../../play/finish.js';
import { ID } from './config.js';
import { playOf, slotId } from './play.js';
import { unit, D2, at, rimOfP, fwdOf } from './court.js';

export const NEEDS_PLAY = 'needs the play layer';
// the match's clear-back rule (half court): a finish before the ball has been past the arc is refused - said before
// the move is spent
export const notCleared = (ctx) => { const r = playOf(ctx.layer)?.match?.canFinish?.(ctx.p); return r && !r.ok ? r.reason : null; };
export const eidOf = (ctx, move) => `${ID}.${move}@${ctx.p.anime?.key ?? ctx.p.name}@${Math.round(ctx.layer.now() * 120)}`;
export const ang = (u) => Math.atan2(u.y, u.x);
export const perp = (u) => ({ x: -u.y, y: u.x });
export const lookDir = (p) => fwdOf(p.bodyFacing ?? p.facing ?? 0);
export function leg(ctx, { dir, dist, dur, face = undefined, ball }) {
  const pl = playOf(ctx.layer), p = ctx.p, b = ball !== undefined ? ball : p.ball ? 'carry' : undefined;
  const r = pl ? pl.move.dash(p, { dir, dist, dur, speed: dist / Math.max(1e-6, dur), ball: b, face, act: slotId(ctx.ab.id) }) : null;
  return r?.ok ? r.handle : null;
}
export function stopLeg(ctx, why = 'stop') { const h = ctx.data.leg; ctx.data.leg = null; if (h && !h.done) h.stop?.(why); }
export function stickDir(ctx) {
  const g = ctx.layer.gate, d = g?.stick ? g.stick(ctx.p) : g?.rawInput?.(ctx.p)?.dir;
  return d && Math.hypot(d.x, d.y) > 0.1 ? unit(d.x, d.y) : null;
}
export function clampLeg(ctx, dir, dist) {
  const p = ctx.p, E = ctx.engine, T = E.clampToBounds(p.pos.x + dir.x * dist, p.pos.y + dir.y * dist, 1.2);
  return Math.max(0.2, D2(T, p.pos));
}
export function throwTo(E, q, u, dist) { return E.clampToBounds(q.pos.x + u.x * dist, q.pos.y + u.y * dist, 1.5); }
// the enemy holder within r of p
export function holderNear(p, E, r) {
  const H = E.holderOf ? E.holderOf() : null;
  const h = H || E.opponentsOf(p).find((q) => q.ball);
  return h && !E.sameTeam(h, p) && E.inPlay(h) && !h.down && D2(h.pos, p.pos) <= r ? h : null;
}
export function watchFinish(ctx, move) {
  const p = ctx.p, D = ctx.data;
  const off = ctx.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p && !D.rec) { D.rec = e.rec || null; ctx.emit(`${ID}:${move}`, { stage: 'release', at: at(p), eid: D.eid }); } });
  const offR = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && !D.rec) D.rec = e.rec || null; });
  const offB = ctx.bus.on(EV.BLOCK, (e) => { if (e.shooter === p && !D.blocked) { D.blocked = true; ctx.emit(`${ID}:${move}`, { stage: 'blocked', at: at(p), by: e.who || null, eid: D.eid }); } });
  ctx.onEnd(off); ctx.onEnd(offR); ctx.onEnd(offB);
}
export function followShot(ctx, move) {
  const D = ctx.data, rec = D.rec;
  if (!rec || D.judged || !rec.judged) return false;
  D.judged = true;
  ctx.emit(`${ID}:${move}`, { stage: rec.scored ? 'make' : 'miss', at: rec.scored ? rimOfP(ctx.p, ctx.engine) : at(ctx.p), pts: rec.matchPts ?? rec.pts ?? null, eid: D.eid });
  return true;
}
// a score transaction worth pts bound to his next made finish / release (practice has no match: the rec's own points)
export function scoreBound(ctx, move, pts, { onMiss = 'award' } = {}) {
  const p = ctx.p, D = ctx.data, pl = playOf(ctx.layer), L = ctx.layer, eid = D.eid;
  const T = D.T = pl.score.open({ by: p, pts, source: ctx.ab.id, kind: ctx.ab.id, dur: 8 });
  const bind = (rec) => {
    if (!rec || D.bound || !T || T.state !== 'open') return;
    D.bound = true; D.rec = rec;
    T.bindShot(rec, { pts, onMiss });
    rec.pts = pts; rec.three = pts === 3;
  };
  const offR = ctx.bus.on(FINISH_EV.RIM, (e) => { if (e.who === p && e.ok !== false) bind(e.rec); });
  const offS = ctx.bus.on(SHOOT_EV.RELEASE, (e) => { if (e.who === p) bind(e.rec); });
  const offA = ctx.bus.on('score:award', (e) => { if (e.T === T && !D.said) { D.said = true; offA(); L.bus.emit(`${ID}:${move}`, { who: p, stage: 'score', at: rimOfP(p, ctx.engine), pts: e.pts, eid }); } });
  ctx.onEnd(offR); ctx.onEnd(offS);
  ctx.onEnd(() => { if (!D.said) offA(); });
  ctx.onEnd(() => { if (T && T.state === 'open' && !D.bound) T.cancel('no finish'); });
  return T;
}
// (practice, no match: the made record says it - the 'score' cue once)
export function sayScore(ctx, move) {
  const D = ctx.data;
  if (D.rec?.judged && D.rec.scored && !D.said) { D.said = true; ctx.emit(`${ID}:${move}`, { stage: 'score', at: rimOfP(ctx.p, ctx.engine), pts: D.rec.pts ?? null, eid: D.eid }); }
}
// the dunk: the Styles' alley-oop hook, else the universal dunk (a real finish: the rim, the block rules, the judge)
// (request 14: o.protect - play/finish.js protectFinish windows the dunk carries through its own phases)
export function dunkNow(ctx, o = {}) {
  const p = ctx.p, pl = playOf(ctx.layer), protect = o.protect || null;
  let f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk', protect });
  if (!f?.ok && !f?.buffered) f = pl.finish.begin(p, { kind: 'dunk', protect });
  return { ok: !!(f?.ok || f?.buffered), why: f?.reason ?? null };
}
// a guaranteed special basket (no shot record: the world never judges it): the free ball flown on a scripted arc and
// dropped through the rim centre at `T` s, the points awarded ONCE through a score transaction - credited to `team`.
// Nobody may touch it in the air (the play ball reserved to `holdBy`, his own hands off it). -> the flight record
export function scriptedBasket(ctx, { ball, hoop, T, apexZ = 14, pts, team = null, holdBy = ctx.p, by = ctx.p, move, eid }) {
  const pl = playOf(ctx.layer), L = ctx.layer, E = ctx.engine;
  const rim = rimOf(hoop), RZ = RIM_Z;
  const t0 = L.now(), from = { x: ball.x, y: ball.y, z: ball.z || 0 };
  const F = { ball, t0, T, from, to: { x: rim.x, y: rim.y, z: RZ + 0.6 }, state: 'flying', tx: null, holdBy, prevNoCatch: holdBy.noCatch };
  F.tx = pl.score.open({ by, team: team ?? undefined, hoop, pts, source: ctx.ab.id, kind: ctx.ab.id, dur: T + 2 });
  pl.ball.reserve(holdBy, T + 0.4);
  holdBy.noCatch = `${ID}.flight`;
  F.step = () => {
    if (F.state !== 'flying') return F.state;
    const b = F.ball, now = L.now(), u = Math.min(1, (now - t0) / T);
    if (b.heldBy || !E.gameBalls().includes(b)) { F.end('lost'); return F.state; }
    // the path: a parabola from `from` to the point over the rim (apex apexZ); the ball is placed on it every step
    const x = from.x + (F.to.x - from.x) * u, y = from.y + (F.to.y - from.y) * u;
    const h = Math.max(apexZ, from.z + 1, F.to.z + 1), z = (1 - u) * (1 - u) * from.z + 2 * u * (1 - u) * (2 * h - (from.z + F.to.z) / 2) + u * u * F.to.z;
    const nu = Math.min(1, u + 1 / 120 / T);
    const nz = (1 - nu) * (1 - nu) * from.z + 2 * nu * (1 - nu) * (2 * h - (from.z + F.to.z) / 2) + nu * nu * F.to.z;
    b.x = x; b.y = y; b.z = z;
    b.vx = (F.to.x - from.x) / T; b.vy = (F.to.y - from.y) / T; b.vz = (nz - z) * 120;
    if (u >= 1 - 1e-9) {
      // through the net: the centre of the rim, falling
      b.x = F.to.x; b.y = F.to.y; b.z = RZ - 0.2; b.vx = 0; b.vy = 0; b.vz = -6;
      const r = F.tx.award();
      F.state = r?.ok ? 'scored' : 'refused'; F.why = r?.reason ?? null;
      release();
      L.bus.emit(`${ID}:${move}`, { who: by, stage: r?.ok ? 'score' : 'through', at: { x: F.to.x, y: F.to.y, z: RZ }, pts: r?.ok ? r.pts : null, team: r?.team ?? null, why: F.why, eid });
    }
    return F.state;
  };
  function release() {
    if (holdBy.noCatch === `${ID}.flight`) holdBy.noCatch = F.prevNoCatch ?? false;
    const R = pl.ball.state().reserved;
    if (R && R.who === holdBy) pl.ball.unreserve();
  }
  F.end = (why = 'ended') => { if (F.state !== 'flying') return; F.state = why; release(); if (F.tx.state === 'open') F.tx.cancel(why); };
  ctx.onEnd(() => F.end('ability end'));
  return F;
}
