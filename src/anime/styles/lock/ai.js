// LOCK's AI hints (STYLE-BRIEF s.5, directive section 8 "AI" and docs/anime/ai.md s.8). Pure: each want/intent reads
// the view and returns a number / an intent; no randomness, no side effects. Opponents' abilities and statuses are
// read only through the view (view.them / view.seen / view.cdGuess), never q.anime. Positions, bodies and the ball are
// public, so the pass reads (plans.js) use them directly.
// The absolute defender: patient, safe, never wastes the dome far from the play. Intercept only a pass it can meet;
// Hands Up only against a credible shot or drive close to the basket it defends; Clamps on a carrier in reach.
import C from './config.js';
import { bestPass, pickOutlet, laneReason } from './plans.js';
import { fieldSize } from './field.js';

const I = C.intercept, HU = C.handsUp, K = C.clamps;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const hyp = Math.hypot;
const unit = (x, y) => { const l = hyp(x, y) || 1; return { x: x / l, y: y / l }; };
const hasBall = (v) => v.me?.hasBall ?? !!v.p.ball;
const seenOpps = (v) => (v.them?.length ? v.them : (v.opps || []).map((q) => ({ p: q, d: hyp(q.pos.x - v.p.pos.x, q.pos.y - v.p.pos.y) })));
const holderOpp = (v) => seenOpps(v).find((o) => o.hasBall ?? !!o.p.ball) || null;
const shootingSeen = (o) => !!(o?.p?.move?.shot) || !!o?.running?.some((r) => r.ab?.ai?.cat === 'shot' || r.kind === 'shot');
const defHoop = (v) => v.defHoop || v.engine?.defendHoop?.(v.p) || null;

// is LOCK roughly between the holder and the basket it defends? (the dome only matters in the way)
function between(v, q) {
  const h = defHoop(v); if (!h) return true;
  const hx = h.x - q.pos.x, hy = h.y - q.pos.y, lx = v.p.pos.x - q.pos.x, ly = v.p.pos.y - q.pos.y;
  const L = hyp(hx, hy) || 1;
  return (hx * lx + hy * ly) / L > -1 && (hx * lx + hy * ly) / (L * (hyp(lx, ly) || 1)) > 0.35;
}
// a credible threat at the rim: the holder close to LOCK and close enough to the defended basket to score
function rimThreat(v) {
  const o = holderOpp(v); if (!o) return null;
  const h = defHoop(v); const toRim = h ? hyp(o.p.pos.x - h.x, o.p.pos.y - h.y) : 15;
  const R = fieldSize(v.p).R;
  if (o.d > R + 5 || toRim > 26) return null;
  return { o, toRim, shooting: shootingSeen(o), between: between(v, o.p) };
}

export const AI = {
  'lock.intercept': {
    cat: 'steal', risk: 0.2,
    want(v) {
      if (hasBall(v) || !v.engine) return 0;
      const best = bestPass(v.p, v.engine);
      if (!best) return 0;
      return clamp01(0.7 + (1 - best.plan.t / I.horizon) * 0.25);
    },
    intent(v) { const best = v.engine && bestPass(v.p, v.engine); return best ? { point: { x: best.plan.x, y: best.plan.y } } : null; },
    why: 'a pass in the air it can meet: step into the lane and take it',
  },
  'lock.outlet': {
    cat: 'pass', risk: 0.1,
    want(v) { if (!hasBall(v) || !v.engine) return 0; return pickOutlet(v.p, v.engine) ? 0.8 : 0; },
    intent(v) { const q = v.engine && pickOutlet(v.p, v.engine); return q ? { dir: unit(q.pos.x - v.p.pos.x, q.pos.y - v.p.pos.y), who: q } : null; },
    why: 'the steal is in hand: a hard outlet to the open teammate up the floor',
  },
  'lock.handsUp': {
    cat: 'field', risk: 0.3,
    want(v) {
      if (hasBall(v) || v.live === false) return 0;
      const th = rimThreat(v); if (!th) return 0;
      if (th.shooting) return 0.9;                                  // a shot going up next to him: the dome
      if (!th.between) return 0;
      return clamp01(0.35 + clamp01(1 - th.toRim / 26) * 0.4 + clamp01(1 - th.o.d / 8) * 0.2);
    },
    intent() { return {}; },
    why: 'a shot or a drive right in front, near the rim: put the dome up in the way',
  },
  'lock.clamps': {
    cat: 'steal', risk: 0.25,
    want(v) {
      if (hasBall(v)) return 0;
      const o = holderOpp(v); if (!o || o.d > K.range || shootingSeen(o)) return 0;
      return clamp01(0.55 + clamp01(1 - o.d / K.range) * 0.4);
    },
    intent(v) { const o = holderOpp(v); return o ? { who: o.p, dir: unit(o.p.pos.x - v.p.pos.x, o.p.pos.y - v.p.pos.y) } : null; },
    why: 'the carrier is in reach: lock him down and take it (once)',
  },
  awaken: {
    cat: 'buff',
    want(v) { if (v.live === false || hasBall(v)) return 0; const o = holderOpp(v); return o && o.d < 20 ? 0.7 : 0; },
    intent() { return {}; },
    why: 'ONLY DEFENDER needs someone to defend: wake when their ball comes at him',
  },
  zone: {
    cat: 'buff',
    // (QA F3: 0.55 never cleared his own bar, 0.4 + 0.25 x patience 0.85 = 0.61; a handler coming at him is when it matters)
    want(v) { if (v.live === false || hasBall(v)) return 0; const o = holderOpp(v); return !o ? 0 : o.d < 12 ? 0.8 : o.d < 16 ? 0.72 : 0; },
    intent() { return {}; },
    why: 'UNBREAKABLE on defence: no ankle breaks, no ordinary dunk through him',
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'lock.unbreakable': AI.zone };

// what an opposing LOCK visibly threatens, for the other Styles' AI (seen = the perceived descriptor of q)
export const COUNTER = {
  threats(q, seen, ctx = {}) {
    const out = [];
    const st = seen?.statuses || [];
    const field = st.find((s) => s.id === 'lock.handsUp');
    if (field) {
      const d = field.data || {}, S = fieldSize(q);
      out.push({ kind: 'field', x: d.x ?? q.pos.x, y: d.y ?? q.pos.y, r: d.r ?? S.R, z1: d.z1 ?? S.Hz });
    }
    const running = (seen?.running || []).map((r) => r.id || r.ab?.id);
    const awake = !!seen?.awaken || st.some((s) => s.id === 'lock.onlyDefender');
    if (awake) out.push({ kind: 'steal', r: K.range, ready: true, live: running.includes('lock.clamps') });
    else out.push({ kind: 'steal', r: 3, ready: true, live: false });
    return out;
  },
};

// the absolute defender: the most patient, the safest
export const PERSONALITY = { risk: 0.2, tilt: 0.1, patience: 0.85, aggression: 0.35, teamwork: 0.6, hold: 0.6 };

// team modes: LOCK seldom asks for the ball (an outlet is its whole offence)
export function $wantsBall() { return 0.15; }
AI.$wantsBall = $wantsBall;
export { laneReason };
