// Shared movement rules for Style abilities (request 14 §16-17; docs/anime/core.md "Activation and targeting").
// Pure helpers plus the two that move a body through the play layer / the engine. No randomness.
//
//   moveBusy(p)                 is p's running ENGINE move (p.move: a shot, a pass, a fake...) in the way of a Style
//                               ability? The one pre-check every Style's check() uses instead of the old blanket
//                               `p.move && !p.move.dribble` (which refused through every harmless animation)
//   cutMove(p)                  end a harmless engine move now (a fake, a jab, a reach's recovery, a pass's follow-
//                               through) so the ability's own movement takes the body; false if it is not harmless
//   dashPlan(p, E, opts)        a directional move with an OPTIONAL interaction: the forgiving front pick (pickFront)
//                               says who the move would act on; with nobody, the plain move's clamped end point
//   meetAhead(p, E, dir, opts)  the opponent the moving body runs into (within `meet` ft, ahead of it) or null
//   dashInto(ctx, opts)         run the plain directional dash (play.move.dash, else engine.drive): it ALWAYS runs;
//                               plan.q (if any) is the Style's to act on, and step() reports one met on the way
//
// The compatibility of a Style ability with each engine move kind (the engine-move column of play/actions.js's matrix;
// the play layer's own actions keep that matrix, through each Style's slotBusy):
//   dribble move (crossover, spin, hesitation...)   ok      the ability takes the ball over (engine.drive aborts it)
//   shot (jumper, layup, dunk; p.move.shot)         busy    the release belongs to the shot
//   pass / toss                                     busy until the ball leaves the hands (m.released), then ok (cut)
//   pumpFake, jab (rocker), swipe (a reach)          ok      harmless: the ability cuts it (as K cuts a fake)
//   anything else                                   busy    (an unknown kind is kept refused: request 14 F-G)
import { pickFront, aimDir } from './targeting.js';
import { MOVES } from '../../moves.js';
import { DEF_MOVES } from '../../defense/moves.js';

export const MOVE_COMPAT = Object.freeze({ shot: 'busy', pass: 'release', toss: 'release', pumpFake: 'cut', jab: 'cut', swipe: 'cut' });

export function moveBusy(p) {
  const m = p?.move;
  if (!m || m.dribble) return false;
  if (m.shot) return true;
  const k = MOVE_COMPAT[m.name] ?? 'busy';
  if (k === 'release') return !m.released;
  return k === 'busy';
}
export function cutMove(p) {
  const m = p?.move;
  if (!m || m.dribble || moveBusy(p)) return false;
  p.move = null;
  if (p.queued) p.queued = null;
  const def = MOVES[m.name] || DEF_MOVES[m.name];
  try { def?.end?.(p, m); } catch { /* (a cosmetic end) */ }
  return true;
}

const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unitOf = (v, p) => {
  if (typeof v === 'number') return { x: Math.cos(v), y: Math.sin(v) };
  if (v && (v.x || v.y)) { const l = Math.hypot(v.x, v.y); return { x: v.x / l, y: v.y / l }; }
  return aimDir(p, null);
};
// opts: { dir, range, cone, touch, lead, angW, minCone, skip, filter, status (the pick); dist (the plain move, ft),
//         margin (court edge, default 1.2) } -> { q, d, dir, to, dist, open }
export function dashPlan(p, E, opts = {}) {
  const u = unitOf(opts.dir, p);
  const hit = opts.range > 0 ? pickFront(p, E, { ...opts, dir: u }) : null;
  const want = Math.max(0.2, opts.dist ?? 8);
  const to = E.clampToBounds ? E.clampToBounds(p.pos.x + u.x * want, p.pos.y + u.y * want, opts.margin ?? 1.2) : { x: p.pos.x + u.x * want, y: p.pos.y + u.y * want };
  return { q: hit?.q || null, d: hit?.d ?? null, dir: u, to, dist: Math.max(0.2, D(to, p.pos)), open: !hit };
}
// the opponent the moving body runs into: within `meet` ft (default 3: two bodies and a step), in the half-plane
// ahead (cone default 1.3 rad), standing and in play; the forgiving pick (touch, prediction) -> q | null
export function meetAhead(p, E, dir, { meet = 3, cone = 1.3, skip = null, filter = null } = {}) {
  return pickFront(p, E, { dir: unitOf(dir, p), range: meet, cone, skip, filter })?.q || null;
}
// run the plain dash of a plan (or { dir, dist }) - it always runs. opts: { dur | speed, ball, face, protect, plant,
// meet, onMeet(q) (called once, the first opponent met on the way, from step()) }. -> { ok, handle, plan, step(), met }
export function dashInto(ctx, plan, opts = {}) {
  const p = ctx.p, E = ctx.engine, L = ctx.layer;
  const pl = L?.play && !L.play.disposed ? L.play : L?.world?.play && !L.world.play.disposed ? L.world.play : null;
  if (p.move && !p.move.dribble) cutMove(p);
  const dist = plan.dist ?? 8, dur = opts.dur ?? (opts.speed ? dist / opts.speed : 0.3);
  const ball = opts.ball !== undefined ? opts.ball : p.ball ? 'carry' : undefined;
  let r = null;
  if (pl?.move?.dash) r = pl.move.dash(p, { dir: plan.dir, dist, dur, speed: dist / Math.max(1e-6, dur), ball, face: opts.face, protect: opts.protect, plant: opts.plant, act: opts.act });
  else if (E.drive) r = E.drive(p, { dir: plan.dir, dist, speed: dist / Math.max(1e-6, dur), ball: ball || 'carry' });
  const out = {
    ok: !!r?.ok, handle: r?.ok ? r.handle : null, plan, met: plan.q || null,
    // call from the ability's step(): the first opponent met along the way (onMeet runs once), or null
    step() {
      if (out.met || !opts.onMeet) return out.met;
      const q = meetAhead(p, E, plan.dir, { meet: opts.meet ?? 3, skip: opts.skip, filter: opts.filter });
      if (q) { out.met = q; try { opts.onMeet(q); } catch (e) { L?.report?.(e, `${ctx.ab?.id} dashInto meet`); } }
      return out.met;
    },
    get done() { return !out.handle || out.handle.done; },
    stop(why = 'stop') { if (out.handle && !out.handle.done) out.handle.stop?.(why); },
  };
  return out;
}
