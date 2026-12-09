// Personality and attributes -> expression. Who someone is decides which intents they reach for, how
// often, how big, and how they answer - never an overall rating, and never ability.
//
// DIMENSIONS are read from the athlete (the persona traits and ratings in athlete/schema.js, age, the
// current mood from game/mood.js). Each is 0..1 (or -1..1 where marked). The table below the dimensions
// (INTENT_TRAITS) says, per intent, which dimensions push it up or down; GATES say who never does it
// (a fair player never mocks; a stoic never hypes the crowd...). All provisional: the official
// statistics index can re-point any dimension at its own attributes without touching the rest.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export const DIMENSIONS = {
  confidence: 'self-belief plus how it is going (persona.selfBelief, mood.confidence)',
  competitiveness: 'how much it matters to them (persona.serious, hustle)',
  aggression: 'going at people (style.aggression, temper)',
  control: 'emotional control (composure rating; the opposite of a short fuse)',
  experience: 'age and level: seen it all (age, average skill)',
  showmanship: 'playing to be seen (style.flair, ego, hype)',
  sociability: 'how much they talk at all (persona.chatty)',
  discipline: 'follows the code, resists impulses (discipline rating)',
  respect: 'sportsmanship (persona.respect)',
  humor: 'jokes, laughs at itself (persona.humor)',
  temper: 'takes things personally (persona.temper)',
  ego: 'arrogance (0 humble .. 0.5 neutral .. 1 arrogant; persona.ego is -1..1)',
  trash: 'trash talk (persona.trash)',
  hype: 'loudness (persona.hype)',
  expressive: 'how big they show it (persona.expressive)',
  petty: 'holds grudges, keeps score of every slight (persona.petty)',
  restless: 'fidgets, never still between plays (persona.restless)',
  erratic: 'wildcard (persona.erratic)',
  unserious: 'not taking it seriously (-persona.serious)',
  youth: 'young (age under 18)',
  oldhead: 'old head (age over 40)',
  heat: 'worked up right now (mood: frustration + embarrassment + excitement)',
  mad: 'frustrated / embarrassed right now (mood)',
  proud: 'pride / confidence right now (mood)',
};
export function dimsOf(p) {
  const P = p?.d?.persona || {}, A = p?.ath?.attrs || {}, M = p?.mood || null;
  const age = P.age ?? 27;
  const skill = A.ballHandle != null ? ((A.ballHandle + (A.shotMid ?? 60) + (A.layup ?? 60) + (A.onBallD ?? 60)) / 4) / 100 : 0.6;
  const mood = M ? { conf: M.confidence || 0, frus: M.frustration || 0, emb: M.embarrassment || 0, pride: M.pride || 0, exc: M.excitement || 0 } : { conf: 0, frus: 0, emb: 0, pride: 0, exc: 0 };
  return {
    confidence: clamp(0.5 + 0.35 * (P.selfBelief ?? 0) + 0.3 * mood.conf),
    competitiveness: clamp(0.5 + 0.45 * (P.serious ?? 0.3)),
    aggression: clamp(0.5 + 0.3 * (A.aggression ?? 0) + 0.3 * ((P.temper ?? 0.35) - 0.35)),
    control: clamp(P.composure ?? 0.6),
    experience: clamp(0.35 * clamp((age - 14) / 30) + 0.65 * skill),
    showmanship: clamp(0.25 + 0.4 * (P.flair ?? 0) + 0.3 * Math.max(0, P.ego ?? 0) + 0.2 * (P.hype ?? 0.35)),
    sociability: clamp(P.chatty ?? 0.35),
    discipline: clamp((A.discipline ?? 60) / 100),
    respect: clamp(P.respect ?? 0.6),
    humor: clamp(P.humor ?? 0.3),
    temper: clamp(P.temper ?? 0.35),
    ego: clamp(0.5 + 0.5 * (P.ego ?? 0)),
    trash: clamp(P.trash ?? 0.15),
    hype: clamp(P.hype ?? 0.35),
    expressive: clamp(P.expressive ?? 0.35),
    petty: clamp(P.petty ?? 0.3),
    restless: clamp(P.restless ?? 0.3),
    erratic: clamp(P.erratic ?? 0),
    unserious: clamp(-(P.serious ?? 0.3)),
    youth: age < 18 ? clamp((18 - age) / 8) : 0,
    oldhead: age > 40 ? clamp((age - 40) / 20) : 0,
    heat: clamp(mood.frus + mood.emb + mood.exc),
    mad: clamp(mood.frus + 0.8 * mood.emb),
    proud: clamp(mood.pride + Math.max(0, mood.conf)),
  };
}
// per intent: dimension -> push (a weight; negative pulls away). The propensity is 1 x the product of
// (1 + push x (dim - 0.5) x 2): a neutral athlete (every dim at 0.5) is exactly the scenario's base.
export const INTENT_TRAITS = {
  celebrate: { expressive: 0.8, showmanship: 0.5, proud: 0.6, control: -0.2 },
  hypeSelf: { hype: 0.7, competitiveness: 0.5, expressive: 0.4 },
  hypeCrowd: { showmanship: 0.9, hype: 0.7, ego: 0.3 },
  gratitude: { respect: 0.4, humor: 0.2, ego: -0.4 },
  cool: { control: 0.6, ego: 0.4, expressive: -0.3, showmanship: 0.3 },
  brag: { ego: 0.9, trash: 0.7, respect: -0.6, proud: 0.5 },
  dominate: { aggression: 0.7, ego: 0.6, trash: 0.4, respect: -0.5 },
  mock: { trash: 0.9, respect: -0.9, humor: 0.3, ego: 0.4 },
  rubIn: { trash: 0.9, ego: 0.7, respect: -0.9, petty: 0.4 },
  silence: { trash: 0.7, ego: 0.5, respect: -0.5 },
  dismiss: { ego: 0.6, trash: 0.5, control: 0.2, respect: -0.4 },
  challenge: { competitiveness: 0.6, aggression: 0.5, confidence: 0.5 },
  sarcasm: { trash: 0.6, humor: 0.5, respect: -0.5 },
  tease: { humor: 0.8, sociability: 0.4, trash: 0.3 },
  respect: { respect: 1, experience: 0.3, ego: -0.5, trash: -0.6 },
  compliment: { respect: 0.9, sociability: 0.4, hype: 0.3, ego: -0.4 },
  apologize: { respect: 0.9, ego: -0.5, control: 0.3 },
  ownCall: { respect: 0.8, discipline: 0.6, competitiveness: 0.2 },
  greet: { sociability: 0.6, respect: 0.4 },
  farewell: { respect: 0.6, sociability: 0.4 },
  helpUp: { respect: 1, experience: 0.3, trash: -0.8 },
  encourage: { respect: 0.8, sociability: 0.4, trash: -0.6 },
  acknowledge: { respect: 0.4, control: 0.3, temper: -0.5, trash: -0.3 },
  negotiate: { sociability: 0.5, competitiveness: 0.4, experience: 0.3 },
  embarrassed: { control: -0.6, expressive: 0.5, confidence: -0.6, mad: 0.5 },
  dejected: { confidence: -0.8, control: -0.4, mad: 0.6 },
  selfBlame: { competitiveness: 0.6, discipline: 0.3, ego: -0.4 },
  vow: { competitiveness: 0.7, confidence: 0.4, petty: 0.4 },
  frustrated: { temper: 0.8, control: -0.7, mad: 0.8 },
  angry: { temper: 1, control: -0.9, mad: 1 },
  protest: { temper: 0.6, competitiveness: 0.4, respect: -0.4, discipline: -0.3 },
  excuse: { ego: 0.6, control: -0.3, respect: -0.2 },
  disbelief: { expressive: 0.7, hype: 0.3 },
  sore: { ego: 0.5, respect: -0.8, temper: 0.4, petty: 0.5 },
  joke: { humor: 1, sociability: 0.5, unserious: 0.4 },
  laughOff: { humor: 0.9, control: 0.4, ego: -0.3 },
  selfDeprecate: { humor: 0.7, ego: -0.7, confidence: -0.2 },
  playful: { unserious: 0.9, humor: 0.6, youth: 0.4 },
  lockIn: { competitiveness: 0.8, discipline: 0.4 },
  ritual: { competitiveness: 0.4, restless: 0.5, experience: 0.3 },
  stoic: { control: 0.8, expressive: -0.9, sociability: -0.6 },
  coachSelf: { competitiveness: 0.7, discipline: 0.4, experience: 0.3 },
  watch: { control: 0.5, competitiveness: 0.4 },
  confused: { experience: -0.7, humor: 0.2 },
  question: { experience: -0.5, sociability: 0.4 },
  tired: { expressive: 0.3 },
  idle: { restless: 0.7, sociability: 0.2 },
  impatient: { temper: 0.5, competitiveness: 0.5, control: -0.3 },
  retort: { trash: 0.8, temper: 0.5, ego: 0.5, control: -0.3 },
  escalate: { temper: 0.8, trash: 0.6, petty: 0.6, control: -0.8 },
  deescalate: { respect: 0.8, control: 0.7, temper: -0.6 },
  ignore: { control: 0.8, sociability: -0.6, expressive: -0.5 },
  mirror: { trash: 0.6, humor: 0.5, petty: 0.5, showmanship: 0.4 },
};
// who never does it (dimension ranges outside which an intent is off the table)
export const GATES = {
  mock: { respect: [0, 0.8] }, rubIn: { respect: [0, 0.75] }, sore: { respect: [0, 0.8] }, silence: { respect: [0, 0.85] },
  escalate: { control: [0, 0.85] }, mirror: { respect: [0, 0.85] }, sarcasm: { respect: [0, 0.85] },
  helpUp: { trash: [0, 0.75] }, encourage: { trash: [0, 0.7] }, hypeCrowd: { expressive: [0.25, 1] },
  angry: { control: [0, 0.85] }, playful: { competitiveness: [0, 0.9] },
};
export function propensity(intent, dims) {
  const g = GATES[intent];
  if (g) for (const [k, [lo, hi]] of Object.entries(g)) if (dims[k] < lo || dims[k] > hi) return 0;
  let w = 1;
  for (const [k, push] of Object.entries(INTENT_TRAITS[intent] || {})) w *= Math.max(0.05, 1 + push * ((dims[k] ?? 0.5) - 0.5) * 2);
  return w;
}
// how big (0..1) and how chatty (0..1) this person is about expressing anything at all
export const sizeOf = (dims) => clamp(0.2 + 0.5 * dims.expressive + 0.2 * dims.showmanship + 0.2 * dims.heat - 0.2 * dims.control * (1 - dims.expressive));
export const voiceOf = (dims) => clamp(0.1 + 0.7 * dims.sociability + 0.2 * dims.trash + 0.15 * dims.hype);
