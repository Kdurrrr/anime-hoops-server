// The selection engine: given a scenario, a role in it (doer / target), the athlete and the context,
// decide whether they express anything and what - then realise it through the channels the moment
// allows. Pure decisions (no side effects): talk/director.js carries them out.
//
//   1. intents   the scenario's intents for this role, weighted by personality (expr/traits.js
//                propensity), mood, context (window, league rules, score, game point) and repetition -
//                next to a "nothing" option (restraint: nobody is obligated to react)
//   2. realise   for the chosen intent, per channel, the items tagged with it:
//                  words    the scenario's own lines in a voice that fits the intent, else the intent's
//                           lines (expr/verbal.js) in the person's voice
//                  body     a gesture the window allows (tier), not used recently
//                  emote    an emoji for the intent
//                  head     a head-only micro expression (live play)
//                how many channels: how big this person shows things (traits sizeOf / voiceOf)
import { INTENTS, WINDOWS } from './taxonomy.js';
import { PHYSICAL } from './physical.js';
import { EMOTES, HEAD } from './expressive.js';
import { INTENT_LINES } from './verbal.js';
import { SCENARIOS } from './scenarios.js';
import { dimsOf, propensity, sizeOf, voiceOf } from './traits.js';
import { RULES } from './rules.js';

// which intents the scenario lines of each voice mostly carry (so a voice is only picked for a line
// when its lines say what the person means)
export const VOICE_INTENTS = {
  trash: 'brag dominate mock rubIn silence dismiss challenge sarcasm sore retort escalate protest excuse celebrate hypeSelf impatient greet farewell vow',
  hothead: 'frustrated angry protest hypeSelf celebrate retort escalate vow selfBlame impatient lockIn challenge sore dejected',
  joker: 'joke laughOff selfDeprecate tease playful celebrate greet farewell respect retort compliment embarrassed mock sarcasm',
  fair: 'respect compliment apologize ownCall greet farewell encourage acknowledge celebrate lockIn deescalate helpUp gratitude selfBlame',
  hype: 'hypeSelf hypeCrowd celebrate compliment disbelief retort laughOff greet farewell',
  stoic: 'stoic watch acknowledge ignore cool dismiss respect lockIn greet farewell',
  oldhead: 'brag cool tease coachSelf respect excuse tired laughOff greet farewell selfDeprecate',
  young: 'celebrate hypeSelf disbelief protest compliment embarrassed playful retort greet farewell question',
  goof: 'playful joke laughOff dismiss selfDeprecate celebrate greet farewell',
  tryhard: 'lockIn coachSelf selfBlame vow protest ownCall challenge hypeSelf acknowledge',
  shy: 'embarrassed apologize compliment selfDeprecate gratitude acknowledge greet farewell',
  wildcard: 'joke disbelief angry excuse celebrate playful retort coachSelf',
  clueless: 'confused question acknowledge greet farewell',
};
const VOICE_SET = Object.fromEntries(Object.entries(VOICE_INTENTS).map(([k, v]) => [k, new Set(v.split(' '))]));
export const voiceFits = (fam, intent) => !!VOICE_SET[fam]?.has(intent);

// ---------------------------------------------------------------- repetition memory (per athlete)
export class ExprMemory {
  constructor() { this.used = new Map(); }       // key -> last time
  mark(key, t) { if (key) this.used.set(key, t); }
  factor(key, t, shortK = RULES.repeat.shortK) {
    const last = this.used.get(key); if (last == null) return 1;
    const dt = t - last;
    return dt < RULES.repeat.short ? shortK : dt < RULES.repeat.long ? RULES.repeat.longK : 1;
  }
}

const pickW = (list, rng) => {
  let tot = 0; for (const [, w] of list) tot += w;
  if (tot <= 0) return null;
  let x = rng() * tot;
  for (const [v, w] of list) { x -= w; if (x <= 0) return v; }
  return list[list.length - 1][0];
};

// how the context leans on an intent (window, rules, score, game point, the mood right now)
function contextK(intent, ctx, dims) {
  const I = INTENTS[intent]; if (!I) return 0;
  let k = 1;
  const wk = RULES.windowK[ctx.window] || {};
  if (wk[I.group] != null) k *= wk[I.group];
  if (ctx.league && I.group === 'provoke') k *= RULES.league.provoke;
  if (ctx.gamePoint) { if (intent === 'lockIn' || intent === 'ritual') k *= 1.6; if (intent === 'playful' || intent === 'joke') k *= 0.5; }
  const lead = ctx.lead || 0;
  if (lead >= 5 && (intent === 'playful' || intent === 'dismiss' || intent === 'brag')) k *= 1.3;
  if (lead <= -5 && (intent === 'dejected' || intent === 'frustrated' || intent === 'vow')) k *= 1.3;
  if (dims.mad > 0.2 && (I.group === 'frustration')) k *= 1 + dims.mad * (1.2 - dims.control);
  if (dims.proud > 0.2 && (intent === 'brag' || intent === 'celebrate' || intent === 'cool')) k *= 1 + 0.6 * dims.proud;
  if (dims.mad > 0.1 && (intent === 'retort' || intent === 'escalate')) k *= 1 + dims.mad * 2 * (1.1 - dims.control);
  if (ctx.beef > 0.3 && (intent === 'retort' || intent === 'escalate' || intent === 'vow' || intent === 'rubIn')) k *= 1 + ctx.beef * dims.petty * 2;
  return k;
}

// 1. which intent (or none)
export function chooseIntent(scenarioId, role, p, ctx, rng, mem, { force = false, only = null } = {}) {
  const S = SCENARIOS[scenarioId]; if (!S) return null;
  const base = only || S[role] || {};
  const dims = ctx.dims || dimsOf(p);
  const cands = [];
  for (const [intent, w] of Object.entries(base)) {
    if (!INTENTS[intent]) continue;
    const v = w * propensity(intent, dims) * contextK(intent, ctx, dims) * (mem ? mem.factor('i:' + intent, ctx.t, RULES.repeat.intentShortK) : 1);
    if (v > 0) cands.push([intent, v]);
  }
  if (!cands.length) return null;
  if (!force) {
    // nothing at all: restraint, more for the quiet and for small moments
    const tot = cands.reduce((a, [, w]) => a + w, 0);
    const none = RULES.restraint * tot * (1.15 - sizeOf(dims)) * (1.2 - Math.min(1, S.rel + (ctx.boost || 0)));
    cands.push([null, Math.max(0, none)]);
  }
  return pickW(cands, rng);
}

// 2. realise an intent through the channels the window allows. `entry`: the scenario lines of the voice
// that was picked (talk/lines), if any - its emojis and gestures are the most specific choices
export function realize(intent, p, ctx, rng, mem, { entry = null, wantWords = true, sizeK = 1 } = {}) {
  const dims = ctx.dims || dimsOf(p);
  const W = WINDOWS[ctx.window] || WINDOWS.dead;
  const t = ctx.t;
  const big = Math.min(1, sizeOf(dims) * sizeK);
  // (words during live play are proposed anyway: the director holds them for the dead ball, never shows them live)
  const out = { intent, gesture: null, emoji: null, head: null, words: wantWords && (W.words || ctx.window === 'live') };
  // the body: a gesture the window allows (the voice's own for this moment first, then the intent's)
  // (with the ball: only the moves made with it - a spin on the finger; on the move: nothing done standing still)
  const maxTier = Math.min(W.maxTier, ctx.ballInHands ? 3 : 5, ctx.moving ? 3 : 5);
  const fits = (e) => e && e.kind === 'gesture' && e.tier <= maxTier && !!e.ball === !!ctx.ballInHands && !(e.still && ctx.moving) && !(e.pair && !ctx.partnerClose);
  if (maxTier >= 2 && rng() < 0.35 + 0.6 * big) {
    const list = [];
    for (const g of entry?.gest || []) { const e = PHYSICAL[g]; if (fits(e) && (e.intents[intent] || !INTENTS[intent]?.aim)) list.push([g, 1.5 * mem.factor('g:' + g, t)]); }
    for (const e of Object.values(PHYSICAL)) if (fits(e) && e.intents[intent]) list.push([e.id, e.intents[intent] * mem.factor('g:' + e.id, t)]);
    out.gesture = pickW(list, rng);
  }
  // live play: the head only
  if (W.maxTier <= 1 || ctx.ballInHands) {
    const hl = Object.entries(HEAD).filter(([, h]) => h.intents[intent]).map(([k, h]) => [k, h.intents[intent] * mem.factor('h:' + k, t)]);
    if (hl.length && rng() < 0.3 + 0.6 * big) out.head = pickW(hl, rng);
  }
  // the emote: the voice's own, if it says the same thing, else the intent's
  if (rng() < 0.45 + 0.5 * big) {
    const list = [];
    for (const ch of entry?.emoji || []) { const e = EMOTES[ch]; if (!e || e.intents[intent] || !INTENTS[intent]?.aim) list.push([ch, 1.3 * mem.factor('e:' + ch, t)]); }
    for (const [ch, e] of Object.entries(EMOTES)) if (e.intents[intent]) list.push([ch, e.intents[intent] * mem.factor('e:' + ch, t)]);
    out.emoji = pickW(list, rng);
  }
  // words: only if this person talks (and the window allows; live words wait - talk/director.js)
  out.words = out.words && rng() < 0.25 + 0.85 * voiceOf(dims);
  return out;
}

// the intent's own lines for a voice (or the general ones)
export function intentLine(intent, fam, rng, mem, t) {
  const pool = INTENT_LINES[intent]; if (!pool) return null;
  const list = (pool[fam] && rng() < 0.75 ? pool[fam] : pool.any) || pool.any || [];
  const w = list.map((l) => [l, mem ? mem.factor('l:' + l, t) : 1]);
  return pickW(w, rng);
}
