// EMPEROR through the play layer (directive 07 s.21-22, directive 08 s.10; docs/anime/emperor.md s.8). With the play
// layer off (no layer.play) every helper below takes the old path through the engine adapter, so index.js calls them
// the same way on both layers.
//
// Each ability takes the play action slot ('ability:<id>', play.actions.occupy) for the part of its run that owns the
// body and gives it back when the body is free; every change of hands goes through play.ball.transfer / release /
// loose (or a play.reserve reservation's R); every multi-player action reserves its participants first.
import { ABILITY_PREFIX, ACT, CAUSE, PROT } from '../../play/contracts.js';
import { ppMods } from '../../parity/index.js';

export const playOf = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };
export const slotId = (abId) => ABILITY_PREFIX + abId;

// can this ability take the slot now? null = yes, else the reason
export function slotBusy(ctx) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const c = pl.actions.can(ctx.p, slotId(ctx.ab.id));
  return c.ok ? null : c.reason || 'busy';
}
// take the slot for these phases (s); given back by release() or when the ability ends
export function occupy(ctx, phases, { protect = [], move = 'free' } = {}) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const r = pl.actions.occupy(ctx.p, ctx.ab.id, { phases, protect: protect.map(([cat, kind, phase]) => ({ cat, kind, phase })), move });
  if (r.ok) { ctx.data.slot = true; ctx.onEnd(() => release(ctx, 'ability end')); } else ctx.data.slotWhy = r.reason || 'busy';
  return r;
}
export function release(ctx, why = 'done') {
  if (!ctx.data.slot) return;
  ctx.data.slot = false;
  playOf(ctx.layer)?.actions.release(ctx.p, ctx.ab.id, why);
}

// a velocity drive with the ball palmed (play.move.dash on the play layer, engine.drive otherwise) -> handle | null
export function drive(ctx, p, { dir = null, to = null, speed, dur = null, dist = null, protect = [], fullCourt = false, onEnd = null }) {
  const pl = playOf(ctx.layer);
  const r = pl
    ? pl.move.dash(p, { dir, to, speed, dur, dist, ball: 'carry', act: p === ctx.p ? slotId(ctx.ab.id) : 'dash', protect, fullCourt, onEnd })
    : ctx.engine.drive(p, { dir, to, speed, dur, dist, ball: 'carry', fullCourt, onEnd });
  return r?.ok ? r.handle : null;
}
export function blink(ctx, p, x, y, opts = {}) {
  const pl = playOf(ctx.layer);
  return pl ? pl.move.blink(p, { x, y, ...opts }) : ctx.engine.blink(p, x, y, opts);
}
// an ankle break on q by p: the universal one on the play layer (cause, immunity and re-stacking by its rules), the
// engine knockdown otherwise. -> { ok, resisted }
export function ankle(ctx, q, p, { dir, cause = CAUSE.ABILITY_ANKLE, dur, name = 'ANKLES' } = {}) {
  const pl = playOf(ctx.layer);
  if (pl) { const a = pl.ankle.trigger(q, p, { cause, dir, source: ctx.ab.id }); return { ok: !!a.ok, resisted: !a.ok, reason: a.reason }; }
  const s = ctx.engine.knockdown(q, dur, dir, { by: p, source: ctx.ab.id, name, cause });
  return { ok: !!s, resisted: !s };
}
// p's universal shot made certain for this one shot (a short status of pp caps: no aim error, no deep-range roll), or
// made to miss (`flop`: every make chance x0 - the shot's own roll then misses, physics-honest), then shot at the rim
export const SURE = 'emperor.sure', FLOP = 'emperor.flop';
// (pp mul caps are clamped to [0.25, 3] (parity PP_CAPS): a miss is made with an add that takes every make chance
// below 0 - the shot's odds are then 0 and its own roll misses)
export const FLOP_CAPS = Object.freeze({ 'pp.shoot.make.close': { add: -5 }, 'pp.shoot.make.three': { add: -5 }, 'pp.shoot.make.deep': { add: -5 } });
export function universalShot(ctx, p, { hoop, sure = true, flop = false, dur = 1.6, source }) {
  const pl = playOf(ctx.layer);
  const c = hoop.rimCenter ? hoop.rimCenter() : hoop;
  if (flop) ctx.layer.status.apply(p, { id: FLOP, name: null, cat: 'debuff', family: FLOP, show: false, dur, source: source || ctx.ab.id, by: ctx.p,
    caps: FLOP_CAPS });
  else if (sure) {
    const D = Math.hypot(c.x - p.pos.x, c.y - p.pos.y), three = pl.P('shoot.range.three'), mul = Math.min(3, Math.max(1, (D + 1) / three));
    ctx.layer.status.apply(p, { id: SURE, name: null, cat: 'buff', family: SURE, show: false, dur, source: source || ctx.ab.id, by: ctx.p,
      caps: { 'pp.shoot.range.three': { mul }, 'pp.shoot.range.max': { mul }, 'pp.shoot.aimAssist': { add: 1 } } });
  }
  pl.rec(p).mods = ppMods(p);                        // (now, not at the frame's end: the shot reads them at its release)
  const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
  if (!r.ok && !r.buffered) { ctx.layer.status.remove(p, SURE, 'refused'); ctx.layer.status.remove(p, FLOP, 'refused'); }
  return r;
}

// the adapter A09's timeline director takes (anim/timeline.js: reserve({ by, who, ball, kind, prio }) -> R with
// release(why) | { ok: false, why }) onto A03's play.reserve. Stuns are part of the cinematic (the beaten defenders go
// down), so they don't cancel it; a score, a dead ball or someone leaving does.
export function directorReserve(pl, { prio = 3, allowAbilities = [] } = {}) {
  return (req) => {
    const r = pl.reserve.take({ by: req.by, who: req.who, ball: !!req.ball, kind: req.kind, prio, allow: [], allowAbilities, cancelOn: ['leave', 'dead'], stunOk: req.who });
    if (!r.ok) return { ok: false, why: r.reason };
    return { ok: true, R: r.R, release: (why) => { if (r.R.state === 'live') r.R.end(why || 'done'); } };
  };
}

// does a block / capture event concern this shooter's ball now? (play: EV.BLOCK's shooter; old path: 'ball:block')
export const blockedShooter = (e, q, ball = null) => !!e && (e.shooter === q || (ball && e.ball === ball));
export { ACT, PROT };
