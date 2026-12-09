// Personality per Style and the difficulty knob (docs/anime/ai.md s.4).
//
// A personality changes CHOICES, never ability (CLAUDE.md law): how sure the AI must be before it presses
// (patience), how much it likes a gamble (risk, tilt = extra risk when behind), how it values pressure (aggression),
// sharing (teamwork) and keeping a one-use move for the right moment (hold). Every value is 0..1.
// A Style's ai.js may export PERSONALITY = { ...any of these } to replace its row here.
//
// The athlete's own attributes move it a little (attribute-driven law): def.gambleK (appetite for a steal) shifts
// risk; reactionTime scales the reaction delay (index.js).

export const PERSONALITY = {
  default: { risk: 0.5, tilt: 0.2, patience: 0.5, aggression: 0.5, teamwork: 0.5, hold: 0.5 },
  // the gambler: gambles more, and more again when behind; quick to press
  jackpot: { risk: 0.78, tilt: 0.45, patience: 0.3, aggression: 0.6, teamwork: 0.45, hold: 0.35 },
  // the marksman: waits for the clean look, shares the ball, saves Full Court for a moment that matters
  sniper: { risk: 0.35, tilt: 0.15, patience: 0.6, aggression: 0.4, teamwork: 0.7, hold: 0.75 },
  // the wall: patient, safe, defence first
  lock: { risk: 0.2, tilt: 0.1, patience: 0.85, aggression: 0.35, teamwork: 0.6, hold: 0.6 },
  // speed: attacks first, thinks later
  flash: { risk: 0.55, tilt: 0.25, patience: 0.25, aggression: 0.85, teamwork: 0.4, hold: 0.4 },
};

// risk weight of an ability category when the hint gives none (how much a miss costs: a failed steal can leave
// you on the floor; a buff costs nothing but the cooldown)
export const CAT_RISK = { steal: 0.65, stun: 0.35, shot: 0.35, move: 0.3, pass: 0.4, recover: 0.3, field: 0.15, buff: 0.1, zone: 0.1, awaken: 0.1, other: 0.3 };

// difficulty: decision cadence (s, seeded uniform), reaction delay to what the opponent visibly started (s, base and
// spread; scaled by the athlete's reactionTime), want noise (relative sigma), aim error (rad), threshold shift,
// how strongly the defence reads are applied (0..1), and how often a visible threat is simply missed
export const DIFFICULTY = {
  easy: { cadence: [0.28, 0.4], react: 0.43, reactSpread: 0.07, noise: 0.25, aim: 0.22, thr: 0.06, defend: 0.5, misread: 0.15 },
  normal: { cadence: [0.2, 0.32], react: 0.32, reactSpread: 0.06, noise: 0.14, aim: 0.12, thr: 0, defend: 0.8, misread: 0.06 },
  hard: { cadence: [0.15, 0.24], react: 0.22, reactSpread: 0.03, noise: 0.07, aim: 0.06, thr: -0.04, defend: 1, misread: 0.02 },
};
export const REACT_MIN = 0.18, REACT_MAX = 0.55;        // (s) whatever the attributes say
export const REACT_BASE_BODY = 0.22;                     // (s) the baseline body's reactionTime (reactionMs 220)

export function difficultyOf(d) {
  if (d && typeof d === 'object') return { ...DIFFICULTY.normal, ...d };
  if (typeof d === 'number') {                            // 0 easy .. 1 hard, interpolated
    const k = Math.max(0, Math.min(1, d)), [a, b, u] = k < 0.5 ? [DIFFICULTY.easy, DIFFICULTY.normal, k / 0.5] : [DIFFICULTY.normal, DIFFICULTY.hard, (k - 0.5) / 0.5];
    const L = (x, y) => x + (y - x) * u;
    return { cadence: [L(a.cadence[0], b.cadence[0]), L(a.cadence[1], b.cadence[1])], react: L(a.react, b.react), reactSpread: L(a.reactSpread, b.reactSpread), noise: L(a.noise, b.noise), aim: L(a.aim, b.aim), thr: L(a.thr, b.thr), defend: L(a.defend, b.defend), misread: L(a.misread, b.misread) };
  }
  return { ...(DIFFICULTY[d] || DIFFICULTY.normal) };
}

// the personality of an athlete wearing a Style: the Style's row (or its ai.js PERSONALITY), nudged by attributes
export function personalityFor(p, styleId, override = null) {
  const P = { ...PERSONALITY.default, ...(PERSONALITY[styleId] || {}), ...(override || {}) };
  const g = p?.d?.def?.gambleK;
  if (typeof g === 'number') P.risk = Math.max(0, Math.min(1, P.risk + (g - 0.45) * 0.5));
  return P;
}
