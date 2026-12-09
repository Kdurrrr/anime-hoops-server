// The fallback hints: for an ability (or a Style) with no ai.js entry, a sensible `{ want, intent, why }` read from the
// ability's own metadata - its target kind and range, what it requires, whether it is a follow-up or a one-use
// awakened move - and the situation in the view (docs/anime/ai.md s.5). The hidden 'test' Style plays on these.
// A Style may annotate an ability with `ai: { cat, risk, dist, field: { r } }` to steer them without writing hints.
//
// Every want is situational: nothing here returns more than a token value just because the ability is ready.
import { ARC } from './view.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hyp = Math.hypot;
const unit = (x, y) => { const l = hyp(x, y) || 1; return { x: x / l, y: y / l }; };
const rot = (d, a) => ({ x: d.x * Math.cos(a) - d.y * Math.sin(a), y: d.x * Math.sin(a) + d.y * Math.cos(a) });
const toward = (p, q) => unit((q.pos || q).x - p.pos.x, (q.pos || q).y - p.pos.y);

// what kind of move an ability is, from its metadata
export function categorize(ab) {
  if (!ab) return 'other';
  if (ab.ai?.cat) return ab.ai.cat;
  const k = ab.target?.kind || 'none';
  if (k === 'ballCarrier') return 'steal';
  if (k === 'nearestOpponent' || k === 'opponentInFront' || k === 'lastAffected') return 'stun';
  if (k === 'opposingBasket') return 'shot';
  if (k === 'direction' || k === 'courtPoint') return 'move';
  if (k === 'teammateInCone' || k === 'nearestTeammate') return 'pass';
  if (k === 'looseBall' || k === 'airBall') return 'recover';
  if (ab.field || ab.ai?.field) return 'field';
  return 'buff';
}
const isOneUse = (ab) => Number.isFinite(ab?.uses) && (ab.kind === 'awakened' || ab.kind === 'ultimate');
const rangeOf = (ab, dflt = 8) => (Number.isFinite(ab?.target?.range) ? ab.target.range : dflt);

// the follow-up window left on this ability's slot (s), Infinity if it isn't a follow-up there
function windowLeft(v, ab) {
  for (const s of ['a1', 'a2', 'a3']) { const S = v.state?.slots?.[s]; if (S?.followup?.id === ab.id) return S.followup.left; }
  return Infinity;
}

// the shot line from p to its hoop crosses a seen field
function shotIntoField(v) {
  if (!v.hoop || !v.fields.length) return false;
  const p = v.p.pos, h = v.hoop, L = hyp(h.x - p.x, h.y - p.y) || 1, ux = (h.x - p.x) / L, uy = (h.y - p.y) / L;
  return v.fields.some((F) => { const a = Math.max(0, Math.min(L, (F.x - p.x) * ux + (F.y - p.y) * uy)); return hyp(p.x + ux * a - F.x, p.y + uy * a - F.y) < F.r; });
}

// the best open lane for a drive or a dash with the ball: the hoop's direction, then wider angles
export function openLane(v, dist = 10) {
  if (!v.hoop) return null;
  for (const a of [0, 0.4, -0.4, 0.8, -0.8]) {
    const d = rot(v.me.toHoop, a);
    if (v.laneOpen(v.p, d, dist, 2.5) && v.dashSafe(d, dist)) return { dir: d, ang: a };
  }
  return null;
}
// where to cut off a ball carrier who is going to the rim: ahead of him on his line to the hoop I protect
function cutoffPoint(v, c) {
  const h = v.defHoop; if (!h) return null;
  const k = 0.35;
  return { x: c.pos.x + (h.x - c.pos.x) * k, y: c.pos.y + (h.y - c.pos.y) * k };
}
// the carrier has beaten p: closer to the hoop p protects, and p isn't in front of him
function beaten(v, c) {
  const h = v.defHoop; if (!h || !c) return false;
  return hyp(c.pos.x - h.x, c.pos.y - h.y) < hyp(v.p.pos.x - h.x, v.p.pos.y - h.y) - 2;
}
// how much the carrier threatens to score (0..1): close to the rim, or going there fast
function scoringThreat(v, c) {
  const h = v.defHoop; if (!c || !h) return 0;
  const d = hyp(c.pos.x - h.x, c.pos.y - h.y), u = unit(h.x - c.pos.x, h.y - c.pos.y), vel = c.vel.x * u.x + c.vel.y * u.y;
  return clamp01((26 - d) / 18) * 0.7 + clamp01(vel / 18) * 0.3;
}

// ---------------------------------------------------------------- per category
const WANT = {
  // take the ball off the carrier: only in reach, best when the ball is off his hand or on my side
  steal(v, ab) {
    if (v.poss !== 'opp' || v.me.hasBall) return 0;
    const c = v.holder, R = rangeOf(ab, 6), d = v.d(v.p, c);
    if (d > R * 0.92) return 0;
    const close = 1 - clamp01((d - 0.45 * R) / (0.47 * R));
    let ex = 0.35;
    if (c.move?.dribble || c.dr?.phase === 'flight') ex += 0.3;
    if (!c.input?.protect) ex += 0.15;
    if (c.dr?.phase === 'gather') ex += 0.15;
    if (c.ball && hyp(c.ball.x - v.p.pos.x, c.ball.y - v.p.pos.y) < d - 0.3) ex += 0.15;
    if (c.move?.shot) ex -= 0.5;
    if (!c.grounded) ex -= 0.3;
    ex += 0.15 * scoringThreat(v, c);
    return clamp01(close * ex);
  },
  // a stun / knockdown / push on an opponent: stop a scorer on defence, free myself on offence, win a loose ball
  stun(v, ab) {
    const R = rangeOf(ab, 10);
    if (v.poss === 'opp' && v.holder) {
      const d = v.d(v.p, v.holder);
      if (d > R * 0.85) return 0;
      return clamp01(0.4 + 0.35 * scoringThreat(v, v.holder) + (beaten(v, v.holder) ? 0.15 : 0));
    }
    if (v.poss === 'me' && v.defender && v.defender.d < Math.min(R * 0.85, 6)) return clamp01(0.45 + (v.defender.between ? 0.15 : 0) + (v.dist < 25 ? 0.1 : 0));
    if (v.poss === 'loose' && v.ball) {
      const mine = hyp(v.ball.x - v.p.pos.x, v.ball.y - v.p.pos.y);
      const o = v.them.find((x) => x.d < R * 0.85 && hyp(v.ball.x - x.p.pos.x, v.ball.y - x.p.pos.y) < mine);
      return o ? 0.45 : 0;
    }
    return 0;
  },
  // a guaranteed (still blockable) shot: worth most from range and open, little at the rim, never into a field
  shot(v, ab) {
    if (ab.requires?.ball === 'team') {
      if (v.poss !== 'team') return 0;
      return v.dist < 30 && v.openness(v.p) > 6 ? 0.6 : 0;
    }
    if (!v.me.hasBall || v.me.shooting) return 0;
    if (ab.requires?.half !== 'defend' && v.me.half && v.me.half !== 'attack') return 0;
    const d = v.dist;
    let w;
    if (ab.requires?.half === 'defend') w = 0.5;                       // a from-your-own-half shot: the ability's point
    else if (d < 6) w = 0.2;
    else if (d < 30) w = 0.45 + 0.35 * clamp01((d - 8) / 14);
    else if (d < 45) w = 0.5;
    else w = 0.25;
    const def = v.defender;
    if (def && def.d < 4 && def.between) w *= 0.35;                   // it would be blocked
    else if (!def || def.d > 6) w += 0.15;
    if (shotIntoField(v)) w *= 0.15;
    if (v.time.shotClock != null && v.time.shotClock < 4) w += 0.25;
    return clamp01(w);
  },
  // a dash: attack an open lane with the ball, cut off a carrier who beat me, get to a loose ball; never out of bounds
  move(v, ab, slotInfo) {
    if (!v.live) return 0;
    const dist = ab.ai?.dist ?? 10, F = ab.kind === 'followup';
    let w = 0;
    if (v.me.hasBall) {
      const L = openLane(v, dist);
      if (!L) return 0.05;
      w = 0.35 + (v.defender && v.defender.d < 5 ? 0.25 : 0) + (v.dist > 10 && v.dist < 35 ? 0.15 : 0) + (F ? 0.15 : 0);
    } else if (v.poss === 'opp' && v.holder && beaten(v, v.holder)) {
      const c = cutoffPoint(v, v.holder), d = c && toward(v.p, c);
      if (d && v.dashSafe(d, Math.min(dist, hyp(c.x - v.p.pos.x, c.y - v.p.pos.y) + 1))) w = 0.6;
    } else if (v.poss === 'loose' && v.ball && hyp(v.ball.x - v.p.pos.x, v.ball.y - v.p.pos.y) < 14) {
      if (v.dashSafe(toward(v.p, v.ball), dist)) w = 0.55;
    }
    const left = windowLeft(v, ab);
    if (w > 0.2 && left < 1.2) w = Math.max(w, 0.6);                   // a follow-up about to expire: use it or lose it
    return clamp01(w);
  },
  pass(v, ab) {
    if (!v.me.hasBall || !v.us.length) return 0;
    const best = bestReceiver(v);
    if (!best) return 0;
    let w = 0.35 + (v.defender && v.defender.d < 3 ? 0.2 : 0) + (best.toHoop < v.dist - 5 ? 0.15 : 0) + (v.personality?.teamwork ?? 0.5) * 0.15;
    return clamp01(w);
  },
  recover(v, ab) {
    const R = rangeOf(ab, 12);
    if (ab.target?.kind === 'looseBall') {
      if (v.poss !== 'loose' || !v.ball) return 0;
      const mine = hyp(v.ball.x - v.p.pos.x, v.ball.y - v.p.pos.y);
      if (mine > R * 0.95) return 0;
      if (v.us.some((x) => hyp(v.ball.x - x.p.pos.x, v.ball.y - x.p.pos.y) < mine - 1)) return 0.1;
      return v.them.some((x) => hyp(v.ball.x - x.p.pos.x, v.ball.y - x.p.pos.y) < mine + 2) ? 0.75 : 0.5;
    }
    // an airborne ball: theirs (a shot to recover, a pass to pick), never ours
    const b = v.engine.flightBalls().filter((x) => x.z > (ab.target?.minZ ?? 3.5)).sort((a, c) => hyp(a.x - v.p.pos.x, a.y - v.p.pos.y) - hyp(c.x - v.p.pos.x, c.y - v.p.pos.y))[0];
    if (!b || hyp(b.x - v.p.pos.x, b.y - v.p.pos.y) > R * 0.95) return 0;
    const by = b.shot?.by || b.by;
    if (by && v.engine.sameTeam(by, v.p)) return 0;
    return b.shot ? 0.7 : 0.65;
  },
  // a buff or a field on myself: when it matters now, never far from play
  buff(v, ab) {
    if (!v.live) return 0;
    const need = ab.requires?.ball;
    if (need === 'own' || (need == null || need === 'any') && v.me.hasBall) {
      if (!v.me.hasBall || v.me.half === 'defend') return 0;
      return v.defender && v.defender.d < 6 ? 0.5 : 0.3;
    }
    if (v.poss === 'opp' && v.mark?.p === v.holder && v.mark.d < 7) return clamp01(0.45 + 0.2 * scoringThreat(v, v.holder));
    if (v.ball && hyp(v.ball.x - v.p.pos.x, v.ball.y - v.p.pos.y) < 15) return 0.3;
    return 0;
  },
  // a defensive field: only with a credible shot / drive threat close to me
  field(v, ab) {
    if (!v.live || v.poss !== 'opp' || !v.holder) return 0;
    const d = v.d(v.p, v.holder), r = (ab.field || ab.ai?.field)?.r ?? 7;
    if (d > r + 4) return 0;
    return clamp01(0.3 + 0.5 * scoringThreat(v, v.holder) + (v.holder.move?.shot ? 0.2 : 0));
  },
  other() { return 0; },
};

export function bestReceiver(v, minOpen = 5) {
  let best = null, bs = -Infinity;
  for (const m of v.us) {
    if (m.open < minOpen || m.p.down) continue;
    const dir = toward(v.p, m.p);
    if (!v.laneOpen(v.p, dir, Math.max(0, m.d - 1.5), 2)) continue;
    const s = m.open * 0.06 + (v.dist - m.toHoop) * 0.03 - m.d * 0.01;
    if (s > bs) { bs = s; best = m; }
  }
  return best;
}

// the intent that goes with each category
const INTENT = {
  steal: () => ({}),
  stun(v, ab) {
    const q = v.poss === 'opp' && v.holder ? v.holder : v.defender?.p || v.them[0]?.p;
    return q ? { dir: toward(v.p, q) } : {};
  },
  shot: () => ({}),
  move(v, ab) {
    const dist = ab.ai?.dist ?? 10;
    if (v.me.hasBall) { const L = openLane(v, dist); return L ? { dir: L.dir, point: { x: v.p.pos.x + L.dir.x * dist, y: v.p.pos.y + L.dir.y * dist } } : null; }
    if (v.poss === 'opp' && v.holder) { const c = cutoffPoint(v, v.holder); return c ? { dir: toward(v.p, c), point: c } : null; }
    if (v.ball) return { dir: toward(v.p, v.ball), point: { x: v.ball.x, y: v.ball.y } };
    return null;
  },
  pass(v) { const m = bestReceiver(v); return m ? { dir: toward(v.p, m.p), who: m.p } : null; },
  recover: () => ({}),
  buff: () => ({}),
  field: () => ({}),
  other: () => null,
};

const cache = new WeakMap();
// the fallback hint for one ability
export function genericHint(ab) {
  let H = cache.get(ab);
  if (H) return H;
  const cat = categorize(ab), want = WANT[cat] || WANT.other, intent = INTENT[cat] || INTENT.other;
  H = {
    generic: true, cat, risk: ab.ai?.risk,
    want(v) {
      let w = want(v, ab);
      if (w > 0 && isOneUse(ab)) {
        // a one-use awakened move: keep it for a moment that matters, but never let the Awakening run out on it
        const hold = v.personality?.hold ?? 0.5, left = v.time.awakenLeft;
        w = w * (1 - 0.35 * hold) + (left > 0 && left < 6 ? 0.3 : 0) + 0.15 * (v.score?.late ?? 0);
      }
      return clamp01(w);
    },
    intent: (v) => intent(v, ab),
    why: `fallback (${cat}): ${WHY[cat] || 'situational'}`,
  };
  cache.set(ab, H);
  return H;
}
const WHY = {
  steal: 'carrier in reach and the ball exposed',
  stun: 'stop the scorer / free myself / win the loose ball',
  shot: 'an open look where a sure shot is worth the cooldown',
  move: 'open lane with the ball, cut off a carrier who beat me, or reach the loose ball',
  pass: 'an open teammate in a better spot',
  recover: "a loose or airborne ball that isn't ours",
  buff: 'it matters right now (on the ball)',
  field: 'a credible shot or drive threat close to me',
};

// the Awakening and the Zone when the Style's ai.js gives no hint
export const GENERIC_AWAKEN = {
  generic: true, cat: 'awaken',
  want(v) {
    if (!v.live) return 0;
    let w = 0.42;
    if (v.score) w += (v.score.behind ? 0.1 + 0.15 * (v.personality?.tilt ?? 0.2) : 0) + 0.15 * v.score.late;
    if (v.me.hasBall && v.me.half !== 'defend') w += 0.15;
    if (v.them.some((o) => o.awaken)) w += 0.12;
    w += Math.min(0.2, (v.time.readyFor.awaken ?? 0) / 40);
    return clamp01(w);
  },
  intent: () => ({}),
  why: 'fallback: awaken on the ball, when behind or late, to answer theirs, or before the meter sits idle',
};
export const GENERIC_ZONE = {
  generic: true, cat: 'zone',
  want(v) {
    if (!v.live) return 0;
    let w = 0.3;
    if (v.me.hasBall || (v.poss === 'opp' && v.mark?.p === v.holder && v.mark.d < 8)) w += 0.25;
    if (v.score) w += (v.score.behind ? 0.1 : 0) + 0.15 * v.score.late;
    w += Math.min(0.25, (v.time.readyFor.zone ?? 0) / 30);
    return clamp01(w);
  },
  intent: () => ({}),
  why: 'fallback: zone in when involved in the play, behind or late, or before the meter sits idle',
};

// how much a teammate wants the ball now (0..1), when his Style's ai.js gives no $wantsBall: a ready sure-shot and
// an open look, or simply wide open and closer to the rim
export function genericWantsBall(v) {
  if (v.me.hasBall || v.poss !== 'team' || v.me.half === 'defend') return 0;
  const open = v.openness(v.p);
  for (const s of ['a1', 'a2', 'a3']) {
    const S = v.state?.slots?.[s];
    const ab = S && v.layer.abilityDef(S.followup?.id || S.id);
    if (S?.ready && !S.active && categorize(ab) === 'shot' && ab.requires?.ball !== 'team' && open > 6 && v.dist < 28) return 0.65;
  }
  const h = v.holder, hd = h && v.hoop ? hyp(h.pos.x - v.hoop.x, h.pos.y - v.hoop.y) : 0;
  return open > 10 && v.dist < hd - 6 && v.dist < ARC + 2 ? 0.4 : 0;
}
