// The Style's move helpers (the shape of SILVER's, kept here so the Style folder stands alone): the dash legs, the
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
export function dunkNow(ctx) {
  const p = ctx.p, pl = playOf(ctx.layer);
  let f = pl.finish.alleyOop(p, { ability: true, kind: 'dunk' });
  if (!f?.ok && !f?.buffered) f = pl.finish.begin(p, { kind: 'dunk' });
  return { ok: !!(f?.ok || f?.buffered), why: f?.reason ?? null };
}
// a guaranteed special basket (no shot record: the world never judges it): the free ball flown on a scripted arc and
// dropped through the rim centre at `T` s, the points awarded ONCE through a score transaction - credited to `team`.
// Nobody may touch it in the air (the play ball reserved to `holdBy`, his own hands off it). `via` (God's 3): the ball
// first flies to that point (the Jeep's roof) in `viaT` s, banks off it ('bounce' cue once), then on to the rim.
// -> the flight record
export function scriptedBasket(ctx, { ball, hoop, T, apexZ = 14, pts, team = null, holdBy = ctx.p, by = ctx.p, move, eid, via = null, viaT = 0 }) {
  const pl = playOf(ctx.layer), L = ctx.layer, E = ctx.engine;
  const rim = rimOf(hoop), RZ = RIM_Z;
  const t0 = L.now(), from = { x: ball.x, y: ball.y, z: ball.z || 0 };
  const to = { x: rim.x, y: rim.y, z: RZ + 0.6 };
  const vT = via ? Math.max(0.05, Math.min(T - 0.2, viaT)) : 0;
  const F = { ball, t0, T, from, via, to, state: 'flying', tx: null, holdBy, prevNoCatch: holdBy.noCatch, bounced: false };
  F.tx = pl.score.open({ by, team: team ?? undefined, hoop, pts, source: ctx.ab.id, kind: ctx.ab.id, dur: T + 2 });
  pl.ball.reserve(holdBy, T + 0.4);
  holdBy.noCatch = `${ID}.flight`;
  // a quadratic arc from A to B over its own u in [0, 1] with the apex near h
  const arc = (A, B, h, u) => ({
    x: A.x + (B.x - A.x) * u, y: A.y + (B.y - A.y) * u,
    z: (1 - u) * (1 - u) * A.z + 2 * u * (1 - u) * (2 * h - (A.z + B.z) / 2) + u * u * B.z,
  });
  // where the ball is at flight time t (s)
  const pos = (t) => {
    if (via && t < vT) return arc(from, via, Math.max(from.z, via.z) + 1.2, Math.max(0, t / vT));
    const A = via || from, dur = T - vT, u = Math.min(1, Math.max(0, (t - vT) / dur));
    return arc(A, to, Math.max(apexZ, A.z + 1, to.z + 1), u);
  };
  F.step = () => {
    if (F.state !== 'flying') return F.state;
    const b = F.ball, now = L.now(), t = Math.min(T, now - t0);
    if (b.heldBy || !E.gameBalls().includes(b)) { F.end('lost'); return F.state; }
    const A = pos(t), N = pos(Math.min(T, t + 1 / 120));
    b.x = A.x; b.y = A.y; b.z = A.z;
    b.vx = (N.x - A.x) * 120; b.vy = (N.y - A.y) * 120; b.vz = (N.z - A.z) * 120;
    if (via && !F.bounced && t >= vT - 1e-9) {
      F.bounced = true;
      L.bus.emit(`${ID}:${move}`, { who: by, stage: 'bounce', at: { x: via.x, y: via.y, z: via.z }, eid });
    }
    if (t >= T - 1e-9) {
      // through the net: the centre of the rim, falling
      b.x = to.x; b.y = to.y; b.z = RZ - 0.2; b.vx = 0; b.vy = 0; b.vz = -6;
      const r = F.tx.award();
      F.state = r?.ok ? 'scored' : 'refused'; F.why = r?.reason ?? null;
      release();
      L.bus.emit(`${ID}:${move}`, { who: by, stage: r?.ok ? 'score' : 'through', at: { x: to.x, y: to.y, z: RZ }, pts: r?.ok ? r.pts : null, team: r?.team ?? null, why: F.why, eid });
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
