// GIANT's controlled displacement system (directive 08 s.7.3; docs/anime/giant.md §3). Every way GIANT moves another
// body goes through here, on both layers, with explicit eligibility and duration (config.js DISPLACE.kinds):
//
//   pushback   held in contact and walked back by the post-up (Post-Form): he keeps control (he may jump: the escape),
//              his position follows GIANT's each substep (follow())
//   knockback  a short shove: slides DISPLACE dist over `slide` s, then staggers (no control) - Post Dunk
//   ragdoll    off the feet: a short slide, then down (the play layer's universal knockdown, cause knockback; the
//              Styles layer's engine.knockdown) - Charge, Contact Dunk's aftermath
//   cine       moved by a cinematic (Contact Dunk's pull, Nothing Against Me's drive and pin): no control while it
//              lasts, released by the owner (release()) or by its time
//   ankle, collision   never GIANT's (the dribblers' ankle break; the engine's own contact) - listed, not used
//
// Rules it keeps:
//   - no physics launch: every move is a scripted path of engine.blink calls (it collides with the arena, keeps the
//     feet under the body and carries a held ball), clamped inside the legal court (DISPLACE.margin);
//   - the end spot is free: safeSpot() moves it to the nearest point at least DISPLACE.minSep from every other body;
//   - one displacement per body at a time: a body already held by another run is not eligible ('displaced'), so two
//     competing Contact Dunks can't pull the same defender (the first claim wins: world order, then press order);
//   - immunity is per cause (the play layer's protect.immune, the Styles layer's status immunities);
//   - the ball: a held ball moves with its holder (blink); only a knockdown drops it (the engine's rule);
//   - control comes back by itself: every status here has a duration; the owner's release() ends one early.
import { DISPLACE } from './config.js';
import { CAUSE } from '../../play/contracts.js';
import { playOf } from './play.js';
import { unit } from './court.js';

export const KIND = Object.freeze({ PUSH: 'pushback', KNOCK: 'knockback', RAGDOLL: 'ragdoll', CINE: 'cine', ANKLE: 'ankle', COLLISION: 'collision' });
export const STATUS = Object.freeze({ posted: 'giant.posted', knock: 'giant.knock', slide: 'giant.slide', cine: 'giant.cine' });

// the registry: layer -> Map(body -> { kind, owner, by, source, t0, until, from, to })
const REG = new WeakMap();
function regOf(layer) {
  let m = REG.get(layer);
  if (!m) { m = new Map(); REG.set(layer, m); layer.bus.on('layer:reset', () => m.clear()); }
  return m;
}
export function displaced(layer, q) {
  const m = regOf(layer), r = m.get(q);
  if (!r) return null;
  if (layer.now() >= r.until - 1e-9 || !layer.world.athletes.includes(q)) { m.delete(q); return null; }
  return r;
}
export function list(layer) { const out = []; for (const q of [...regOf(layer).keys()]) { const r = displaced(layer, q); if (r) out.push({ who: q, ...r }); } return out; }
function claim(ctx, q, kind, until, extra = {}) {
  const r = { kind, owner: ctx.run || ctx.data, by: ctx.p, source: ctx.ab?.id || null, t0: ctx.layer.now(), until, from: { x: q.pos.x, y: q.pos.y }, ...extra };
  regOf(ctx.layer).set(q, r);
  ctx.emit('giant:displace', { kind, victim: q, from: r.from, to: extra.to || null, until });
  return r;
}
export function free(layer, q, owner = null) {
  const m = regOf(layer), r = m.get(q);
  if (r && (!owner || r.owner === owner)) { m.delete(q); return true; }
  return false;
}
const owns = (ctx, q) => { const r = displaced(ctx.layer, q); return !!r && r.owner === (ctx.run || ctx.data); };

export function immuneTo(layer, q, cause) {
  const pl = playOf(layer);
  return pl ? !!pl.protect.immune(q, cause) : !!layer.status.immuneTo(q, cause);
}
// may this run displace q this way? null = yes, else the reason
export function eligible(ctx, q, kind, { down = false } = {}) {
  const E = ctx.engine, p = ctx.p, K = DISPLACE.kinds[kind];
  if (!K) return 'not a GIANT displacement';
  if (!q || q === p || !E.inPlay(q)) return 'gone';
  if (E.sameTeam(p, q)) return 'teammate';
  if (q.down && !down) return 'down';
  const r = displaced(ctx.layer, q);
  if (r && r.owner !== (ctx.run || ctx.data)) return 'displaced';
  const pl = playOf(ctx.layer);
  const R = pl?.reserve?.of?.(q);
  if (R && R.by !== p) return 'reserved';
  if (immuneTo(ctx.layer, q, K.cause)) return 'immune';
  return null;
}

// the nearest spot to (x, y) inside the legal court at least minSep from every other body (ignore: bodies that don't
// count - the owner of the move, the mover). Deterministic: rings of 16 directions, 0.4 ft apart.
export function safeSpot(layer, q, x, y, { ignore = [], minSep = DISPLACE.minSep, margin = DISPLACE.margin } = {}) {
  const E = layer.engine, others = layer.world.athletes.filter((a) => a !== q && !ignore.includes(a));
  const free = (c) => others.every((a) => Math.hypot(a.pos.x - c.x, a.pos.y - c.y) >= minSep - 1e-6);
  const c0 = E.clampToBounds(x, y, margin);
  if (free(c0)) return c0;
  for (let r = 0.4; r <= 8 + 1e-9; r += 0.4) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, c = E.clampToBounds(c0.x + Math.cos(a) * r, c0.y + Math.sin(a) * r, margin);
      if (free(c)) return c;
    }
  }
  return c0;
}

// a slide along a straight path over `slide` s (eased out), on a status step: blink per substep, then held at the end
function slideStep(margin) {
  return (s, q, h, layer) => {
    const D = s.data;
    if (D.done) return;
    D.t = (D.t || 0) + h;
    const k = Math.min(1, D.t / Math.max(1e-6, D.slide)), e = 1 - (1 - k) * (1 - k);
    const x = D.from.x + (D.to.x - D.from.x) * e, y = D.from.y + (D.to.y - D.from.y) * e;
    const v = k < 1 ? { x: ((D.to.x - D.from.x) / D.slide) * 2 * (1 - k), y: ((D.to.y - D.from.y) / D.slide) * 2 * (1 - k) } : { x: 0, y: 0 };
    layer.engine.blink(q, x, y, { margin, vel: v, face: D.face ?? undefined });
    if (k >= 1) D.done = true;
  };
}
const endFree = (owner) => (s, q, why, layer) => { const r = regOf(layer).get(q); if (r && r.owner === owner && r.status === s.id) regOf(layer).delete(q); };

// ---------------------------------------------------------------- pushback (Post-Form)
// hold q in the post-up: slowed (his own steps barely count), his position set by follow() every substep.
export function pushHold(ctx, q, dur) {
  const K = DISPLACE.kinds.pushback, owner = ctx.run || ctx.data;
  const s = ctx.layer.status.apply(q, {
    id: STATUS.posted, name: 'POSTED', cat: 'debuff', cause: K.cause, dur, source: ctx.ab.id, by: ctx.p, stack: 'replace',
    caps: { runSpeed: { mul: K.slow }, 'pp.move.run': { mul: K.slow }, 'pp.move.ballRun': { mul: K.slow } }, end: endFree(owner),
  });
  if (!s) return null;
  claim(ctx, q, KIND.PUSH, ctx.layer.now() + dur, { status: s.id });
  return s;
}
// put q at (x, y) this substep, moving with `vel`, facing `face` (the push carries him; a wall stops him)
export function follow(ctx, q, x, y, vel = null, face = null) {
  if (!owns(ctx, q)) return null;
  return ctx.engine.blink(q, x, y, { margin: DISPLACE.margin, vel: vel || { x: 0, y: 0 }, face: face ?? undefined });
}

// ---------------------------------------------------------------- knockback (a shove, then a stagger)
export function knockback(ctx, q, dir, { dist = null, slide = null, stagger = null, ignore = [] } = {}) {
  const K = DISPLACE.kinds.knockback, owner = ctx.run || ctx.data, u = unit(dir.x, dir.y);
  const L = dist ?? K.dist, sl = slide ?? K.slide, st = stagger ?? K.stagger;
  const to = safeSpot(ctx.layer, q, q.pos.x + u.x * L, q.pos.y + u.y * L, { ignore });      // (apart from GIANT too)
  const s = ctx.layer.status.apply(q, {
    id: STATUS.knock, name: 'STAGGER', cat: 'stun', cause: K.cause, flags: { stunned: true }, dur: sl + st, source: ctx.ab.id, by: ctx.p, stack: 'replace',
    data: { from: { x: q.pos.x, y: q.pos.y }, to, slide: sl, face: Math.atan2(-u.y, -u.x) }, step: slideStep(DISPLACE.margin), end: endFree(owner),
  });
  if (!s) return null;
  claim(ctx, q, KIND.KNOCK, ctx.layer.now() + sl + st, { to, status: s.id });
  return { status: s, to, dur: sl + st };
}

// ---------------------------------------------------------------- ragdoll (knocked off the feet)
export function ragdoll(ctx, q, dir, { dur = null, dist = null, slide = null, ignore = [], cause = null, name = 'FLATTENED' } = {}) {
  const K = DISPLACE.kinds.ragdoll, owner = ctx.run || ctx.data, u = unit(dir.x, dir.y), pl = playOf(ctx.layer);
  const T = dur ?? K.dur, L = dist ?? K.dist, sl = slide ?? K.slide, c = cause || K.cause;
  const to = safeSpot(ctx.layer, q, q.pos.x + u.x * L, q.pos.y + u.y * L, { ignore });      // (apart from GIANT too)
  let ok;
  if (pl) ok = pl.ankle.trigger(q, ctx.p, { cause: c === 'cine' ? CAUSE.CINE : CAUSE.KNOCKBACK, dur: T, dir: u, source: ctx.ab.id }).ok;
  else ok = !!ctx.engine.knockdown(q, T, u, { by: ctx.p, source: ctx.ab.id, cause: c, ankle: false, name });
  if (!ok) return null;
  // the slide on top of the fall (no control flags of its own: the knockdown holds the body)
  ctx.layer.status.apply(q, { id: STATUS.slide, cat: 'debuff', dur: sl + 0.02, source: ctx.ab.id, by: ctx.p, stack: 'replace', show: false, data: { from: { x: q.pos.x, y: q.pos.y }, to, slide: sl }, step: slideStep(DISPLACE.margin) });
  claim(ctx, q, KIND.RAGDOLL, ctx.layer.now() + T, { to });
  void owner;
  return { to, dur: T };
}

// ---------------------------------------------------------------- cine (a cinematic reposition, then held)
// q slides to `to` (made safe) over `slide` s and is held there (no control) until release() or `hold` s more
export function cineMove(ctx, q, to, { slide = null, hold = 3, ignore = [], face = null } = {}) {
  const K = DISPLACE.kinds.cine, owner = ctx.run || ctx.data, sl = slide ?? K.slide;
  const T = safeSpot(ctx.layer, q, to.x, to.y, { ignore: [ctx.p, ...ignore] });
  const s = ctx.layer.status.apply(q, {
    id: STATUS.cine, name: null, cat: 'cine', cause: K.cause, flags: { frozen: true }, dur: sl + hold, source: ctx.ab.id, by: ctx.p, stack: 'replace', show: false,
    data: { from: { x: q.pos.x, y: q.pos.y }, to: T, slide: sl, face }, step: slideStep(DISPLACE.margin), end: endFree(owner),
  });
  if (!s) return null;
  claim(ctx, q, KIND.CINE, ctx.layer.now() + sl + hold, { to: T, status: s.id });
  return { status: s, to: T };
}
// move a held (cine) body on: a new slide from where he is
export function cineRetarget(ctx, q, to, { slide = 0.1, face = null, ignore = [] } = {}) {
  const s = ctx.layer.status.get(q, STATUS.cine);
  if (!s || !owns(ctx, q)) return null;
  const T = safeSpot(ctx.layer, q, to.x, to.y, { ignore: [ctx.p, ...ignore] });
  Object.assign(s.data, { from: { x: q.pos.x, y: q.pos.y }, to: T, slide, t: 0, done: false, face });
  return T;
}

// end what this run holds on q now (control back): the post-up hold, the cinematic hold
export function release(ctx, q, why = 'released') {
  if (!q) return false;
  const was = owns(ctx, q);
  for (const id of [STATUS.posted, STATUS.cine]) { const s = ctx.layer.status.get(q, id); if (s && s.source === ctx.ab.id && s.by === ctx.p) ctx.layer.status.remove(q, id, why); }
  free(ctx.layer, q, ctx.run || ctx.data);
  return was;
}
// hand a body over from another run of the same athlete (a Post-Form finish takes the post's victim): that run's holds
// on him end now and the registry forgets him, so the new run may displace him
export function handOver(layer, q, by, source, owner, why = 'handover') {
  if (!q) return false;
  for (const id of [STATUS.posted, STATUS.cine]) { const s = layer.status.get(q, id); if (s && s.source === source && s.by === by) layer.status.remove(q, id, why); }
  return free(layer, q, owner);
}
