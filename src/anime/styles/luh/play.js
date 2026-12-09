// LUH through the play layer (docs/anime/luh.md). The slot helpers every Style folder keeps for itself (the same as
// GHOUL's / STAR's bridge, so the folder stands alone), the assisted universal shot, the Style's global cooldown and the
// ball PULL that Sound Attraction, Back 2 Me's recall and Mosh Pit share: the real free ball is steered through the air
// to his hands at a fixed speed (it visibly travels; anybody whose hands it crosses may still take it, the ordinary
// collection rules decide), and only when it reaches his hands does it change hands (ball.transfer 'pull').
import { ABILITY_PREFIX } from '../../play/contracts.js';
import { ppMods } from '../../parity/index.js';
import { getAbility } from '../../core/ability.js';
import { anchor } from '../../play/tether.js';

export const playOf = (L) => { const pl = L?.play || L?.world?.play || null; return pl && !pl.disposed ? pl : null; };
export const slotId = (abId) => ABILITY_PREFIX + abId;
const declare = (list) => (list || []).map(([cat, kind, phase]) => ({ cat, kind, phase }));

// can this ability take the action slot now? null = yes, else the reason (nothing is spent)
export function slotBusy(ctx) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const c = pl.actions.can(ctx.p, slotId(ctx.ab.id));
  return c.ok ? null : c.reason || 'busy';
}
// take the slot for these phases with these protection windows; given back by release() or when the ability ends
export function occupy(ctx, phases, { protect = [], move = 'free' } = {}) {
  const pl = playOf(ctx.layer);
  if (!pl) return null;
  const r = pl.actions.occupy(ctx.p, ctx.ab.id, { phases, protect: declare(protect), move });
  if (r.ok) { ctx.data.slot = true; ctx.onEnd(() => release(ctx, 'ability end')); } else ctx.data.slotWhy = r.reason || 'busy';
  return r;
}
export function release(ctx, why = 'done') {
  if (!ctx.data.slot) return;
  ctx.data.slot = false;
  playOf(ctx.layer)?.actions.release(ctx.p, ctx.ab.id, why);
}
// p's universal jump shot at the rim with a share of every miss chance forgiven for this one shot (a short status of
// pp caps; the range stretched to his spot so a deep release is not a range miss). dir: the stick at the press (a
// direction away from the rim = the shoot module's BACK fade). -> the shoot.begin result
export const SURE = 'luh.sure';
export function assistedShot(ctx, p, { hoop, assist = 1, dur = 1.6, dir = null, source, maxMul = 3 }) {
  const pl = playOf(ctx.layer);
  const c = hoop.rimCenter ? hoop.rimCenter() : hoop;
  const D = Math.hypot(c.x - p.pos.x, c.y - p.pos.y), three = pl.P('shoot.range.three'), mul = Math.min(maxMul, Math.max(1, (D + 2) / three));
  ctx.layer.status.apply(p, { id: SURE, name: null, cat: 'buff', family: SURE, show: false, dur, source: source || ctx.ab.id, by: ctx.p,
    caps: { 'pp.shoot.range.three': { mul }, 'pp.shoot.range.max': { mul }, 'pp.shoot.aimAssist': { add: assist } } });
  pl.rec(p).mods = ppMods(p);                        // (now: the shot reads them at its release)
  const r = pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true, dir: dir || { x: 0, y: 0 } });
  if (!r.ok && !r.buffered) ctx.layer.status.remove(p, SURE, 'refused');
  return r;
}

// the Style's GLOBAL COOLDOWN (copied from kingnyc/play.js; B:Z: "Ability on global cooldown! Ready in N seconds"):
// after one of p's moves, every OTHER move of p's own Style (base and awakened slots, both sides of a contextual slot;
// follow-ups excepted) waits s seconds. A ready move goes on an ordinary s-second cooldown (the HUD's number and
// drain); a move already cooling for less than s is held to s; a longer cooldown is untouched.
export function globalCooldown(ctx, s) {
  const L = ctx.layer, p = ctx.p, S = L.styleOf?.(p);
  if (!S || !(s > 0)) return 0;
  const ids = new Set();
  const add = (e) => { if (!e) return; if (typeof e === 'string') ids.add(e); else if (typeof e === 'object') for (const v of Object.values(e)) add(v); };
  for (const e of Object.values(S.slots || {})) add(e);
  for (const e of Object.values(S.awakening?.slots || {})) add(e);
  if (!ids.has(ctx.ab.id)) return 0;               // a borrowed move (Copycat) leaves the borrower's own moves alone
  ids.delete(ctx.ab.id);
  let n = 0;
  for (const id of ids) {
    const ab = getAbility(id);
    if (!ab || ab.kind === 'followup') continue;
    if (Number.isFinite(ab.uses) && L.abilities.usesLeft(p, id) <= 0) continue;
    const st = L.abilities.stateOf(p, ab);
    if (st.charges >= st.chargesMax) { L.abilities.startCooldown(p, id, s); n++; }
    else if (st.cd < s) { st.cd = s; n++; }
  }
  return n;
}

// ---------------------------------------------------------------- the ball pull
// the game's one free ball (nobody holds it) | null
export function freeBall(E) { for (const b of E.gameBalls()) if (!b.heldBy) return b; return null; }
export const liveShot = (b) => !!(b && b.shot && !b.shot.judged);
const HAND = { x: 0, y: 0, z: 0 };
// his hands, in the sim (the rig's joints; a body without joints yet: chest height over his spot)
export function handsOf(p) {
  const a = anchor(p, 'hand', HAND);
  if (!a || !Number.isFinite(a.x)) { HAND.x = p.pos.x; HAND.y = p.pos.y; HAND.z = (p.z || 0) + 3.2; }
  return HAND;
}
// take the free ball b out of whatever it was doing (a live shot judged a miss, a pass flight ended) so it can be
// steered: ball.loose with a velocity already pointing at him. -> bool
export function freeForPull(pl, p, b, speed) {
  if (!b || b.heldBy) return false;
  const h = handsOf(p), dx = h.x - b.x, dy = h.y - b.y, dz = h.z - b.z, d = Math.hypot(dx, dy, dz) || 1;
  const r = pl.ball.loose(b, { by: p, why: 'deflect', vel: { vx: (dx / d) * speed, vy: (dy / d) * speed, vz: (dz / d) * speed } });
  return !!r?.ok;
}
// his own hands kept off the ball for s seconds (the engine's knockLoose does the same to a stripped carrier): a ball
// he lets go of is not caught again by him at once
export function handsOff(E, p, s) {
  const prev = p.noCatch;
  p.noCatch = true;
  E.after(s, () => { if (p.noCatch === true) p.noCatch = prev; });
}
// one substep of the pull: the ball's velocity set straight at his hands (sim numbers only). -> 'caught' | 'gone' |
// 'flying'. Within `reach` of his hands it changes hands (ball.transfer 'pull'); someone else holding it = 'gone'.
export function pullStep(pl, p, b, { speed, reach, how = 'pull' }) {
  if (!b) return 'gone';
  if (b.heldBy) return b.heldBy === p ? 'caught' : 'gone';
  if (p.ball) return 'caught';
  const h = handsOf(p), dx = h.x - b.x, dy = h.y - b.y, dz = h.z - b.z, d = Math.hypot(dx, dy, dz);
  if (d <= reach) {
    const r = pl.ball.transfer(b, p, how);
    if (r?.ok) return 'caught';
  }
  const k = speed / (d || 1);
  b.vx = dx * k; b.vy = dy * k; b.vz = dz * k;
  return 'flying';
}
