// COPYCAT AI hints (directive 08 s.11 "Copycat AI"). The driver (ai/index.js) adds reaction time, difficulty,
// personality and noise, then calls layer.check / layer.activate with the intent. Everything here is pure.
//   view = { p, layer, engine, state, opps, mates, holder, hoop, dist, poss, me, ... } (ai/view.js)
// A move Copycat has borrowed is judged by ITS origin Style's own hint (ai/index.js hintLookup, source 'origin'): no
// generic copied-ability rule here. These hints decide WHAT to copy, by what the copy would be good for right now.
// (This file imports no index.js: the AI loader may import it first.)
import { getAbility } from '../../core/ability.js';
import { categorize, genericWantsBall } from '../../ai/generic.js';
import { COPY, FLOW, BURST, CHAIN } from './config.js';
import { unit, aimed, frontOpp, classOf, fwdOf } from './court.js';
import { IDS, poolOf, menu100 } from './pools.js';

// how much a move of this category is worth in this situation (0..1): with the ball a drive or a shot, on defence a
// steal or a field, off the ball a move or a pass
const VALUE = {
  ball: { move: 0.85, shot: 0.75, stun: 0.6, pass: 0.45, buff: 0.5, steal: 0.1, field: 0.15, recover: 0.2, other: 0.3 },
  def: { steal: 0.85, field: 0.7, stun: 0.65, recover: 0.5, move: 0.45, buff: 0.4, shot: 0.05, pass: 0.05, other: 0.3 },
  off: { move: 0.55, pass: 0.5, recover: 0.5, buff: 0.45, shot: 0.3, stun: 0.4, steal: 0.3, field: 0.2, other: 0.3 },
};
const sit = (v) => (v.p.ball ? 'ball' : v.holder && !v.engine.sameTeam(v.holder, v.p) ? 'def' : 'off');
// would this ability be usable by p as things stand (its ball requirement)?
function usableNow(ab, v) {
  const b = ab?.requires?.ball || 'any', p = v.p, E = v.engine, h = v.holder;
  if (b === 'own') return !!p.ball;
  if (b === 'none') return !p.ball;
  if (b === 'opp') return !!h && !E.sameTeam(h, p);
  if (b === 'team') return !!h && E.sameTeam(h, p);
  return true;
}
// the expected worth of a uniform pick from a pool (Copy's "random" draw)
function poolWorth(ids, v) {
  if (!ids.length) return 0;
  const T = VALUE[sit(v)];
  let s = 0;
  for (const id of ids) { const ab = getAbility(id); s += (T[categorize(ab)] ?? 0.3) * (usableNow(ab, v) ? 1 : 0.4); }
  return s / ids.length;
}
// the best player to copy from: what Copycat can see (aimed() is visibility-honest), weighed by pool worth and distance
function bestCopyTarget(v) {
  const p = v.p, L = v.layer;
  let best = null;
  for (const { q, d } of aimed(L, p, fwdOf(p.bodyFacing ?? p.facing ?? 0), { range: COPY.range, cone: Math.PI })) {
    const pool = poolOf(L, q, 'base');
    if (!pool.ids.length) continue;
    const w = poolWorth(pool.ids, v) - d * 0.004;
    if (!best || w > best.w) best = { q, w, ids: pool.ids };
  }
  return best;
}

export const AI = {
  [IDS.copy]: {
    cat: 'other', risk: 0.1,
    why: 'copy from whoever has the most useful moves for this moment (a drive with the ball, a steal on defence)',
    want(v) {
      if (!v.p.grounded) return 0;
      const b = bestCopyTarget(v);
      if (!b) return 0;
      return Math.max(0, Math.min(0.75, 0.15 + b.w * 0.6));
    },
    intent(v) {
      const b = bestCopyTarget(v), p = v.p;
      return b ? { who: b.q, dir: unit(b.q.pos.x - p.pos.x, b.q.pos.y - p.pos.y) } : {};
    },
    reason(v) { const b = bestCopyTarget(v); return b ? `copy ${b.q.name} (${v.layer.styleOf(b.q)?.id}): his moves are worth ${b.w.toFixed(2)} ${sit(v) === 'ball' ? 'with the ball' : sit(v) === 'def' ? 'on defence' : 'off the ball'}` : ''; },
  },
  [IDS.flow]: {
    cat: 'move', risk: 0.35,
    why: 'with the ball and a defender close in front: the two steps, then BURST at him',
    want(v) {
      const p = v.p;
      if (!p.ball || !p.grounded || !v.hoop) return 0;
      const toH = unit(v.hoop.x - p.pos.x, v.hoop.y - p.pos.y);
      const f = frontOpp(v.layer, p, toH, FLOW.ankleR + 4, 1.1);
      if (!f) return 0;
      const end = { x: p.pos.x + toH.x * (FLOW.dist1 + FLOW.dist2), y: p.pos.y + toH.y * (FLOW.dist1 + FLOW.dist2) };
      if (typeof v.dashSafe === 'function' && v.dashSafe(toH, FLOW.dist1 + FLOW.dist2) === false) return 0;
      return v.engine.inCourt?.(end.x, end.y, 2) === false ? 0 : 0.55;
    },
    intent(v) { const p = v.p; return v.hoop ? { dir: unit(v.hoop.x - p.pos.x, v.hoop.y - p.pos.y) } : {}; },
  },
  [IDS.burst]: {
    cat: 'move', risk: 0.3,
    why: 'the BURST window is short: at the defender in front; a shooter target gives a sideways step into a shot',
    want(v) {
      const p = v.p;
      if (!p.ball) return 0;
      const dir = v.hoop ? unit(v.hoop.x - p.pos.x, v.hoop.y - p.pos.y) : fwdOf(p.facing);
      return frontOpp(v.layer, p, dir, BURST.range, BURST.cone) ? 0.85 : 0;
    },
    intent(v) {
      const p = v.p, dir = v.hoop ? unit(v.hoop.x - p.pos.x, v.hoop.y - p.pos.y) : fwdOf(p.facing);
      const f = frontOpp(v.layer, p, dir, BURST.range, BURST.cone);
      const cls = f ? classOf(v.layer, f.q).cls : 'slasher';
      // the sideways step opens a jumper inside ~26 ft; a slasher burst goes on to the rim (no shot asked)
      return { dir, shoot: cls === 'shooter' && (v.dist ?? 99) <= 26 };
    },
  },
  [IDS.copy100]: {
    cat: 'other', risk: 0.1,
    why: 'pick the awakened move on the court that fits right now (a ball move with the ball, a steal on defence)',
    want(v) { return pick100(v) ? 0.7 : 0; },
    intent(v) { const e = pick100(v); return e ? { pick: e.id } : {}; },
    reason(v) { const e = pick100(v); return e ? `100% Copy: ${e.id} (${e.origin}) fits now (${e.w.toFixed(2)})` : ''; },
  },
  [IDS.chain]: {
    cat: 'shot', risk: 0.3,
    why: 'ball, the attacking half and someone in front: the once-per-Awakening finish',
    want(v) {
      const p = v.p;
      if (!p.ball || !v.hoop || (v.dist ?? 99) > 40) return 0;
      const dir = unit(v.hoop.x - p.pos.x, v.hoop.y - p.pos.y);
      return frontOpp(v.layer, p, dir, CHAIN.range, CHAIN.cone) ? 0.8 : 0;
    },
    intent(v) { const p = v.p; return v.hoop ? { dir: unit(v.hoop.x - p.pos.x, v.hoop.y - p.pos.y) } : {}; },
  },
  // the ball to Copycat: the generic rule (a borrowed shot in his slot counts as his own ready shot), and a little more
  // when BURST is open or Perfect Copy is ready (both need the ball)
  $wantsBall: {
    why: 'how much this athlete wants the ball from a teammate (ai/pass.js)',
    want(v) {
      const g = v.me ? genericWantsBall(v) : 0;
      if (!g && v.poss === 'team' && !v.p.ball && (v.state?.awaken?.ready || v.layer?.abilities?.current?.(v.p, 'a2') === IDS.burst) && typeof v.openness === 'function' && v.openness(v.p) > 8) return 0.45;
      return g;
    },
    intent: () => ({}),
  },

  // Perfect Copy needs the ball: awaken with it, ideally facing the defence (Copy Chain is then one press away)
  awaken: { cat: 'awaken', want(v) { return v.p.ball ? 0.7 : 0; } },
};
// the 100% Copy pick: compatible entries, each judged as the move it IS (directive 08 s.11: no one generic rule): its
// category's worth in this situation, whether it can be used now, and - when the view can read it - its ORIGIN Style's
// own hint for it on this view (a copied defensive move is judged like that Style's defender would judge it)
export function pick100(v) {
  const T = VALUE[sit(v)];
  let best = null;
  for (const e of menu100(v.layer, v.p)) {
    if (!e.compatible) continue;
    const ab = getAbility(e.id);
    let w = (T[categorize(ab)] ?? 0.3) * (usableNow(ab, v) ? 1 : 0.35);
    const h = typeof v.hint === 'function' ? v.hint(e.origin, e.id) : null;
    if (h) { let o = 0; try { o = Math.max(0, Math.min(1, +h.want(v) || 0)); } catch { o = 0; } w = w * 0.6 + o * 0.4 * (usableNow(ab, v) ? 1 : 0.35); }
    if (!best || w > best.w) best = { ...e, w };
  }
  return best;
}
