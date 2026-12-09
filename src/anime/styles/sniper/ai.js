// SNIPER AI hints (Agent 05; STYLE-BRIEF s.5, docs/anime/ai.md). Directive 13: seek open positions and spacing, take
// long-range opportunities, avoid shooting into active defensive fields (a Hands Up), use Quick Release when the
// defender expects an ordinary shot (close, not between us and the rim), call for coordinated passes, and preserve Full
// Court for a moment that matters. Pure: they read the view (opponents only as perceived), no randomness, no effects.
import { CFG } from './config.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ARC_R = 23.75;
const facing = (v) => !!v.hoop && Math.abs(wrap(Math.atan2(v.hoop.y - v.p.pos.y, v.hoop.x - v.p.pos.x) - v.p.facing)) <= CFG.facingTol;
// a seen defensive volume on the line from me to the rim (the ball would fly through it)
function shotIntoField(v) {
  if (!v.hoop || !v.fields?.length) return false;
  const a = v.p.pos, b = v.hoop;
  for (const f of v.fields) {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((f.x - a.x) * dx + (f.y - a.y) * dy) / L2));
    if (Math.hypot(a.x + dx * u - f.x, a.y + dy * u - f.y) < (f.r || 4) + 1) return true;
  }
  return false;
}
const defD = (v) => v.defender?.d ?? 99;
const contested = (v) => defD(v) < 4 && !!v.defender?.between;
const awakeLeft = (v) => v.time?.awakenLeft ?? v.state?.awaken?.left ?? 0;

export const AI = {
  'sniper.perfectArc': {
    cat: 'shot', risk: 0.3,
    want(v) {
      if (!v.me?.hasBall || v.me.shooting || v.me.half !== 'attack' || !facing(v) || v.dist < CFG.arc.minDist) return 0;
      if (shotIntoField(v)) return 0;                                 // a Hands Up on the line: it would be blocked
      let w = v.dist >= ARC_R - 1 ? 0.8 : v.dist >= 15 ? 0.6 : 0.4;    // its value is the long shot
      if (defD(v) > 6) w += 0.2;                                      // open: nobody to block it
      if (contested(v)) w -= 0.45;                                    // a hand in the lane blocks it: wait
      if (v.score?.late && v.score?.behind) w += 0.1;
      return clamp01(w);
    },
    intent: () => ({}),
    why: 'a guaranteed long shot, open and facing the rim (it can still be blocked: not into a hand or a field)',
  },
  'sniper.quickRelease': {
    cat: 'shot', risk: 0.25,
    want(v) {
      if (!v.me?.hasBall || v.me.shooting || v.me.half !== 'attack' || !facing(v) || v.dist < CFG.quick.minDist || v.me.beyondArc || v.dist > ARC_R - 0.5) return 0;
      if (shotIntoField(v)) return 0;
      const d = defD(v);
      // the defender is close enough to contest an ordinary jumper but not set in the lane: beat him to it
      if (d < 7 && !v.defender?.between) return 0.85;
      if (d < 7) return 0.55;
      return 0.35;
    },
    intent: () => ({}),
    why: 'inside the arc with a defender closing out: release before he can contest',
  },
  'sniper.fullCourt': {
    cat: 'shot', risk: 0.2,
    want(v) {
      if (!v.me?.hasBall || v.me.shooting) return 0;
      const oneVone = !!v.game && 'opponent' in v.game && !v.game.team;
      if (oneVone ? v.dist < CFG.full.min1v1 : v.me.half !== 'defend') return 0;
      if (shotIntoField(v) || defD(v) < 3) return 0;
      // preserve it: a moment that matters, or the Awakening running out
      let w = 0.3;
      if (awakeLeft(v) < 8) w += 0.55;
      if (v.score?.late) w += 0.2;
      return clamp01(w);
    },
    intent: () => ({}),
    why: 'one use from deep: kept for a late moment or the end of the Awakening',
  },
  'sniper.starRelay': {
    cat: 'pass', risk: 0.2,
    want(v) {
      if (v.me?.hasBall || v.poss !== 'team' || v.me?.half !== 'attack' || !v.me?.beyondArc) return 0;
      const open = typeof v.openness === 'function' ? v.openness(v.p) : 99;
      return open > 7 ? 0.9 : open > 4.5 ? 0.6 : 0.2;
    },
    intent: () => ({}),
    why: 'open beyond the arc with a teammate on the ball: call for the relay',
  },
  'sniper.starShot': { cat: 'shot', want: () => 0, intent: () => ({}), why: 'fired by the relay itself on the catch' },
  awaken: {
    cat: 'awaken',
    want(v) {
      if (!v.live) return 0;
      if (v.poss === 'me' || v.poss === 'team') return v.me?.half === 'attack' ? 0.85 : 0.6;
      return 0.2;
    },
    intent: () => ({}),
    why: 'awaken on offense: both shots quicker and cheaper, Full Court and the relay open',
  },
  zone: {
    cat: 'zone',
    want(v) {
      if (!v.live) return 0;
      if (v.poss === 'me') return v.me?.beyondArc ? 0.9 : 0.6;
      return v.poss === 'team' ? 0.45 : 0.1;
    },
    intent: () => ({}),
    why: 'zone in with the ball: range and aim (Limitless) or the quick trigger (Quick Draw)',
  },
  // team modes: the Sniper wants the ball open beyond the arc, or with a sure shot ready
  $wantsBall(v) {
    if (v.me?.hasBall || v.poss !== 'team' || v.me?.half === 'defend') return 0;
    const open = typeof v.openness === 'function' ? v.openness(v.p) : 0;
    const ready = v.state?.slots?.a1?.ready;
    if (open > 6 && v.me?.beyondArc && v.dist < 30) return ready ? 0.8 : 0.55;
    return open > 9 && v.dist < 24 ? 0.35 : 0;
  },
};
// (directive 11) the press timing of this Style's Zones, keyed by Zone id: whoever wears one (any Style) is driven by it
// (ai/index.js zoneHint); AI.zone stays this Style's own entry, the same hint
export const ZONES = { 'sniper.limitless': AI.zone, 'sniper.quickDraw': AI.zone };

// what a Sniper visibly threatens (for the opponents' defence): a shooter with extended range while a Zone or a
// ready Perfect Arc is seen - pick him up further out
export const COUNTER = {
  threats(q, seen) {
    const out = [];
    if (seen?.zone || (seen?.statuses || []).some((s) => /limitless|quickDraw/i.test(s.id || ''))) out.push({ kind: 'shooter', range: 38 });
    else out.push({ kind: 'shooter', range: 27 });
    return out;
  },
};

export const PERSONALITY = { risk: 0.35, tilt: 0.15, patience: 0.6, aggression: 0.4, teamwork: 0.7, hold: 0.75 };
