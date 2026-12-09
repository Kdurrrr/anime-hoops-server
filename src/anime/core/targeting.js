// Target strategies (spec s.4 "Targeting") and their re-validation at the resolve frame.
//
// An ability's `target` is { kind, range?, cone?, slack?, ... }; acquire() picks one when the ability is activated
// and revalidate() checks it again when the ability resolves (the target may have moved, lost the ball, left the
// court or the game). A failed re-validation makes the ability fail safely: nothing moves, nobody gets a ball.
//
//   kind               picks                                         target object
//   none / self        nothing / the user                            {} / { who: p }
//   nearestOpponent    the closest opponent within range             { who }
//   opponentInFront    the closest opponent within range inside the  { who }
//                      cone (half-angle, radians) around the stick
//                      direction (intent.dir) or the facing
//   ballCarrier        the opposing ball carrier within range        { who }
//   looseBall          the closest loose ball within range           { ball }
//   airBall            the closest ball in the air within range      { ball }   (z > minZ, default 3.5)
//   teammateInCone     the closest teammate inside the cone          { who }
//   nearestTeammate    the closest teammate within range             { who }
//   direction          the stick direction, else the facing          { dir: {x, y} }
//   opposingBasket     the hoop the user attacks                     { hoop, x, y }
//   courtPoint         intent.point or spec.point(p, engine),        { x, y }
//                      clamped inside the court
//   lastAffected       the opponent this athlete last affected       { who }
//                      (stole from, stunned...), if still in range
//
// range is in feet (Infinity when omitted); re-validation allows `slack` extra feet (default 2).
//
// Directive 09 §16.3 (docs/anime/abilities-audit.md): the cone kinds (opponentInFront, teammateInCone) are generous
// and per ability, never one tiny universal radius - pickBody() below:
//   cone    the half-angle around the stick / facing (per ability)
//   touch   ft: a body this close counts whatever the angle (bodies overlapping; default 2.2 = two bodies touching)
//   lead    s of movement prediction: a body that will be in the cone / range that soon counts (default 0.12)
//   angW    prioritisation: the score is distance x (1 + angW x angle / cone) - the one in your line of sight wins over
//           a slightly closer one at the cone's edge (default 1; 0 = plain nearest)
//   alive   skip bodies on the floor (down / fallen): a press is never spent on someone it can't affect (default true)
//   reacquire (ability.js) a stale target is replaced by a fresh acquisition at the resolve / before the commit
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// defaults (adaptation: an original choice for a top-down game; the reference is 3D and aims with the camera)
export const PICK = Object.freeze({ touch: 2.2, lead: 0.12, angW: 1 });
const posOf = (q) => (q.pos ? q.pos : q);

export function aimDir(p, intent) {
  const d = intent?.dir;
  if (d && (d.x || d.y)) { const l = Math.hypot(d.x, d.y); return { x: d.x / l, y: d.y / l }; }
  return { x: Math.cos(p.facing), y: Math.sin(p.facing) };
}
const inCone = (p, q, dir, cone) => {
  if (cone == null || cone >= Math.PI) return true;
  const dx = q.x - p.pos.x, dy = q.y - p.pos.y, l = Math.hypot(dx, dy);
  if (l < 0.5) return true;
  return Math.acos(Math.max(-1, Math.min(1, (dx * dir.x + dy * dir.y) / l))) <= cone;
};
function closest(p, list, range, where = posOf) {
  let best = null, bd = range ?? Infinity;
  for (const q of list) { const d = D(p.pos, where(q)); if (d <= bd) { bd = d; best = q; } }
  return best;
}
// the angle (rad) between dir and the way from p to point a
const angTo = (p, a, dir) => { const dx = a.x - p.pos.x, dy = a.y - p.pos.y, l = Math.hypot(dx, dy); return l < 0.5 ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * dir.x + dy * dir.y) / l))); };
// the best body of `list` for an aimed ability (see the header): -> { q, d, ang, score } | null
//   opts: { dir, range, cone, touch, lead, angW, alive, status (the Styles layer's statuses, for 'fallen'), filter(q) }
export function pickBody(p, list, opts = {}) {
  const dir = opts.dir || aimDir(p, null), range = opts.range ?? Infinity, cone = opts.cone ?? 0.9;
  const touch = opts.touch ?? PICK.touch, lead = opts.lead ?? PICK.lead, angW = opts.angW ?? PICK.angW;
  let best = null;
  for (const q of list) {
    if (!q || q === p) continue;
    if (opts.alive !== false && (q.down || opts.status?.hasFlag?.(q, 'fallen'))) continue;
    if (opts.filter && !opts.filter(q)) continue;
    const now = q.pos, fut = { x: q.pos.x + (q.vel?.x || 0) * lead, y: q.pos.y + (q.vel?.y || 0) * lead };
    const dNow = D(p.pos, now), dFut = D(p.pos, fut), d = Math.min(dNow, dFut);
    if (d > range) continue;
    const ang = Math.min(angTo(p, now, dir), angTo(p, fut, dir));
    if (d > touch && cone < Math.PI && ang > cone) continue;
    const score = d * (1 + angW * (d <= touch ? 0 : ang / Math.max(0.1, Math.min(cone, Math.PI))));
    if (!best || score < best.score - 1e-9) best = { q, d, ang, score };
  }
  return best;
}
// ---------------------------------------------------------------- pickFront (request 14 §16, F-A)
// THE forgiving "the opponent in front of me" every Style uses (the Style folders' court.js opponentInFront / frontOpp
// / defenderInFront are thin wrappers over it). Pure and deterministic (no randomness, list order breaks no ties: the
// score does). -> { q, d (ft, now), ang } | null
//   dir      the aim: an angle (rad) or a vector {x, y}; none = the facing
//   range    ft (default Infinity)
//   cone     the half-angle (rad); raised to minCone (default PICK.minCone 0.8 rad, ~46 deg: request 14 - a strict
//            31-46 deg cone made "I am touching him and it says no"); pass minCone: 0 for an official narrower cone
//   touch / lead / angW   as pickBody (2.2 ft at any angle, 0.12 s of prediction, line-of-sight priority)
//   list     the candidates (default: E.opponentsOf(p)); out of play, down and fallen bodies are skipped
//   skip     a Set of bodies to leave out; reserve { of(q) } bodies held by a team move; filter(q) more
export const FRONT = Object.freeze({ minCone: 0.8 });
const fallenFlag = (q) => { const st = q?.anime?.statuses; if (!st) return false; for (const s of st) if (s.flags?.fallen) return true; return false; };
export function pickFront(p, E, opts = {}) {
  const dv = opts.dir;
  const dir = typeof dv === 'number' ? { x: Math.cos(dv), y: Math.sin(dv) }
    : dv && (dv.x || dv.y) ? (() => { const l = Math.hypot(dv.x, dv.y); return { x: dv.x / l, y: dv.y / l }; })()
    : { x: Math.cos(p.bodyFacing ?? p.facing ?? 0), y: Math.sin(p.bodyFacing ?? p.facing ?? 0) };
  const minCone = opts.minCone ?? FRONT.minCone, cone = Math.max(opts.cone ?? 0.9, minCone);
  const list = opts.list || E.opponentsOf(p), skip = opts.skip, reserve = opts.reserve, f = opts.filter;
  const r = pickBody(p, list, {
    dir, range: opts.range ?? Infinity, cone, touch: opts.touch, lead: opts.lead, angW: opts.angW, alive: false,
    filter: (q) => (!E.inPlay || E.inPlay(q)) && !q.down && !(opts.status ? opts.status.hasFlag?.(q, 'fallen') : fallenFlag(q))
      && !(skip && skip.has(q)) && !(reserve && reserve.of?.(q)) && (!f || f(q)),
  });
  return r ? { q: r.q, d: D(p.pos, r.q.pos), ang: r.ang } : null;
}
const pickOpts = (p, s, i, st) => ({ dir: aimDir(p, i), range: s.range, cone: s.cone, touch: s.touch, lead: s.lead, angW: s.angW, alive: s.alive, status: st });

export const STRATEGIES = {
  none: () => ({}),
  self: (p) => ({ who: p }),
  nearestOpponent: (p, s, i, E) => wrapWho(closest(p, E.opponentsOf(p), s.range)),
  opponentInFront: (p, s, i, E, st) => wrapWho(pickBody(p, E.opponentsOf(p), { ...pickOpts(p, s, i, st), cone: s.cone ?? 0.9 })?.q),
  ballCarrier: (p, s, i, E) => { const h = E.holderOf(p); return h && h !== p && !E.sameTeam(h, p) && D(p.pos, h.pos) <= (s.range ?? Infinity) ? { who: h } : null; },
  looseBall: (p, s, i, E) => wrapBall(closest(p, E.looseBalls(), s.range)),
  airBall: (p, s, i, E) => wrapBall(closest(p, E.flightBalls().filter((b) => b.z > (s.minZ ?? 3.5)), s.range)),
  teammateInCone: (p, s, i, E, st) => wrapWho(pickBody(p, E.teammatesOf(p), { ...pickOpts(p, s, i, st), cone: s.cone ?? 0.6, touch: s.touch ?? 0 })?.q),
  nearestTeammate: (p, s, i, E) => wrapWho(closest(p, E.teammatesOf(p), s.range)),
  direction: (p, s, i) => ({ dir: aimDir(p, i) }),
  opposingBasket: (p, s, i, E) => { const h = E.attackHoop(p); return h ? { hoop: h, x: h.x, y: h.y } : null; },
  courtPoint: (p, s, i, E) => {
    const pt = i?.point || s.point?.(p, E) || null;
    if (!pt) return null;
    const c = E.clampToBounds(pt.x, pt.y, s.margin ?? 1, p);
    return { x: c.x, y: c.y };
  },
  lastAffected: (p, s, i, E) => {
    const q = p.anime?.lastAffected;
    return q && E.inPlay(q) && !E.sameTeam(q, p) && D(p.pos, q.pos) <= (s.range ?? Infinity) ? { who: q } : null;
  },
};
const wrapWho = (q) => (q ? { who: q } : null);
const wrapBall = (b) => (b ? { ball: b } : null);

// pick a target (null = none: the activation is rejected with 'no target')
// (status: the Styles layer's statuses, optional - the cone kinds skip fallen bodies with it)
export function acquire(p, spec, intent, engine, status = null) {
  const s = spec || { kind: 'none' }, f = STRATEGIES[s.kind || 'none'];
  if (!f) throw new Error(`unknown target kind '${s.kind}'`);
  const t = f(p, s, intent, engine, status);
  if (!t) return null;
  t.kind = s.kind || 'none';
  return t;
}

// still good at the resolve frame? null = yes, else a short reason
export function revalidate(p, target, spec, engine) {
  if (!target) return null;
  const s = spec || {}, kind = target.kind, slack = s.slack ?? 2, range = (s.range ?? Infinity) + slack;
  if (target.who && kind !== 'self') {
    const q = target.who;
    if (!engine.inPlay(q)) return 'gone';
    const mate = kind === 'teammateInCone' || kind === 'nearestTeammate';
    if (mate ? !engine.sameTeam(q, p) || q === p : engine.sameTeam(q, p)) return 'wrong team';
    if (D(p.pos, q.pos) > range) return 'out of range';
    if (kind === 'ballCarrier' && !q.ball) return 'no ball';
  }
  if (target.ball) {
    const b = target.ball;
    if (b.heldBy || !engine.balls.includes(b)) return 'ball gone';
    if (kind === 'airBall' && b.z <= (s.minZ ?? 3.5) * 0.5) return 'ball down';
    if (D(p.pos, b) > range) return 'out of range';
  }
  if (kind === 'courtPoint' && !engine.inCourt(target.x, target.y, 0.5)) return 'off court';
  return null;
}
