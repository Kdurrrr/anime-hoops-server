// CHUCK AI hints (request 11 §10). The driver adds reaction time, difficulty and personality and calls layer.activate.
// Pure: no randomness, no side effects. Chuck is an egoist: he hunts his own shot, but a coin-flip move is only worth
// the coin where losing it costs little (his own half for Dribble King? no - a defender ON him, near the arc).
//   view = { p, layer, engine, game, state, opps, mates, holder, ball, hoop, dist, t }
import { HEAT, KING, COOK } from './config.js';
import { genericWantsBall } from '../../ai/generic.js';
import { D2, rimDist, opponentInFront, toRim } from './court.js';
import { getAbility } from '../../core/ability.js';

const oppsOf = (v) => (v.opps || v.engine?.opponentsOf(v.p) || []).filter((q) => (v.engine?.inPlay?.(q) ?? true) && !q.down);
const nearOpp = (v, at = v.p.pos) => { let d = Infinity; for (const q of oppsOf(v)) d = Math.min(d, D2(q.pos, at)); return d; };
const live = (v) => (v.engine?.isLive ? v.engine.isLive() : true) && !v.p.down;
const playOf = (v) => { const pl = v.layer?.play; return pl && !pl.disposed ? pl : null; };
// the Heat Check range this Chuck has now (its per-athlete record; 0 stacks if unknown)
function rangeOf(v) {
  const L = v.layer, ab = getAbility('chuck.heatCheck');
  const st = ab && v.p.anime ? L.abilities.stateOf?.(v.p, ab) : null;
  const n = Math.max(0, Math.min(HEAT.maxStacks, st?.heat | 0));
  return HEAT.range0 + HEAT.step * n;
}

// (the moves that refuse without the play layer)
export const PLAY_ONLY = ['chuck.letMeCook'];

export const AI = {
  'chuck.heatCheck': {
    cat: 'shot', risk: 0.2,
    why: 'with the ball, the hop back still in range: the space it makes is the shot (a defender close makes it better)',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v)) return 0;
      const d = rimDist(p, E);
      if (d + HEAT.backDist > rangeOf(v)) return 0;           // the hop would land out of range (refused anyway)
      if (d < 10) return 0;                                    // in close: a finish beats a step-back
      const near = nearOpp(v);
      // he's hot (a make pushed the range): he keeps shooting from deep - the egoist
      const hot = rangeOf(v) > HEAT.range0 ? 0.1 : 0;
      return Math.min(0.9, (near < 5 ? 0.62 : near < 9 ? 0.5 : 0.35) + hot);
    },
    intent() { return {}; },
  },
  'chuck.dribbleKing': {
    cat: 'move', risk: KING.loseChance,
    why: 'with the ball and a defender squared up in front: the coin flip (win = he goes down; lose = a loose ball) - never with nobody to beat',
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v)) return 0;
      const f = opponentInFront(p, E, toRim(p, E), { range: KING.knockR, cone: KING.knockCone });
      if (!f) return 0;
      // the fumble is cheaper far from his own rim (a turnover deep in their half isn't a layup the other way... much)
      return rimDist(p, E) < 30 ? 0.55 : 0.35;
    },
    intent() { return {}; },
  },
  'chuck.letMeCook': {
    cat: 'finish', risk: COOK.loseChance,
    why: "awakened, on their half with a man in front: cook him (a sure shot or a brick off my own head - I keep the ball either way)",
    want(v) {
      const p = v.p, E = v.engine;
      if (!p.ball || !live(v) || !playOf(v) || E.half?.(p) !== 'attack') return 0;
      const f = opponentInFront(p, E, toRim(p, E), { range: COOK.front, cone: COOK.cone });
      if (!f) return 0;
      // a shot from the arc counts 3 when he wins: start it near there
      const d = rimDist(p, E);
      return d >= 16 && d <= 30 ? 0.85 : 0.6;
    },
    intent() { return {}; },
  },
  $wantsBall: {
    why: 'an egoist: he always wants the ball',
    want(v) {
      const p = v.p, E = v.engine, H = v.holder;
      if (p.ball || !H || !E.sameTeam(H, p) || v.me?.half === 'defend') return 0;
      const base = v.me ? genericWantsBall(v) : 0;
      return Math.min(1, base + 0.2);
    },
    intent: () => ({}),
  },
  awaken: {
    why: 'THE WORST EGOIST has no condition: awaken on the way up the floor with the ball, then Let Me Cook! on their half',
    want(v) { return live(v) && v.p.ball ? 0.65 : 0.15; },
    intent() { return {}; },
  },
};
// no Zone of his own
export const ZONES = {};

// what the driver should fear from a Chuck it can see (the counters):
//   Heat Check     a contest or a block at the release (the shot is the universal jump shot, blockable). Closing out
//                  late still counts: the hop gives ~6 ft, the release comes ~0.85 s after the press
//   Dribble King   don't reach in (steal-proof dribble frames); give ground - half the time the ball comes loose by
//                  itself: be ready to pounce on it
//   Let Me Cook!   nothing once it starts (the defender is held); stay off him on their half when he is awakened
export const COUNTER = {
  threats(q, seen = {}) {
    const out = [];
    const ready = (id) => (seen.cdGuess ? (seen.cdGuess[id] ?? 0) <= 0 : true);
    const running = (id) => (seen.running || []).some((r) => r.id === id);
    if (q.ball) {
      out.push({ kind: 'shot', ready: ready('chuck.heatCheck'), stepBack: HEAT.backDist });
      if (running('chuck.dribbleKing')) out.push({ kind: 'dribble', noSteal: true, live: true, looseSoon: true });
      if (seen.awaken) out.push({ kind: 'cine', inFront: COOK.front });
    }
    return out;
  },
  avoidSteal(q, seen = {}) { return (seen.running || []).some((r) => r.id === 'chuck.dribbleKing' || r.id === 'chuck.letMeCook'); },
};
// CHUCK's temperament (adaptation): reckless confidence
export const PERSONALITY = { risk: 0.9, tilt: 0.25, patience: 0.2, aggression: 0.75, teamwork: 0.15, hold: 0.85 };
