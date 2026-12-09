// Consistency checks for the whole expression framework (run by the tests, T.exprTests, and by
// tools/expr-doc.mjs): every reference between the libraries resolves, every intent a scenario offers can
// actually be expressed, nothing is orphaned. Adding to any library = run this, fix what it names.
import { INTENTS, TIERS } from './taxonomy.js';
import { PHYSICAL } from './physical.js';
import { EMOTES, HEAD, IDLE } from './expressive.js';
import { INTENT_LINES } from './verbal.js';
import { SCENARIOS } from './scenarios.js';
import { INTENT_TRAITS, GATES, DIMENSIONS } from './traits.js';
import { VOICE_INTENTS } from './engine.js';
import { LIB } from '../talk/lines/index.js';
import { GESTURES, MICRO } from '../gesture.js';
import { CALLOUTS } from '../game/callouts.js';

export function validate({ hasEmoji = null } = {}) {
  const P = [];
  const intentOk = (i, where) => { if (!INTENTS[i]) P.push(`${where}: unknown intent "${i}"`); };
  for (const e of Object.values(PHYSICAL)) {
    if (!TIERS[e.tier]) P.push(`physical ${e.id}: bad tier ${e.tier}`);
    for (const i of Object.keys(e.intents)) intentOk(i, `physical ${e.id}`);
    if (e.kind === 'gesture' && !GESTURES[e.id]) P.push(`physical ${e.id}: not a gesture in gesture.js`);
  }
  for (const g of Object.keys(GESTURES)) if (!PHYSICAL[g]) P.push(`gesture.js ${g}: not in the physical library`);
  for (const [ch, e] of Object.entries(EMOTES)) { for (const i of Object.keys(e.intents)) intentOk(i, `emote ${ch}`); if (hasEmoji && !hasEmoji(ch)) P.push(`emote ${ch}: no sprite`); }
  for (const [k, h] of Object.entries(HEAD)) { for (const i of Object.keys(h.intents)) intentOk(i, `head ${k}`); if (!MICRO[k]) P.push(`head ${k}: not in gesture.js MICRO`); }
  for (const [k, x] of Object.entries(IDLE)) { if (x.physical && !PHYSICAL[x.physical]) P.push(`idle ${k}: unknown gesture ${x.physical}`); if (x.head && !HEAD[x.head]) P.push(`idle ${k}: unknown head ${x.head}`); }
  for (const i of Object.keys(INTENT_LINES)) intentOk(i, 'verbal');
  for (const [k, v] of Object.entries(INTENT_TRAITS)) { intentOk(k, 'traits'); for (const d of Object.keys(v)) if (!(d in DIMENSIONS)) P.push(`traits ${k}: unknown dimension ${d}`); }
  for (const [k, v] of Object.entries(GATES)) { intentOk(k, 'gates'); for (const d of Object.keys(v)) if (!(d in DIMENSIONS)) P.push(`gates ${k}: unknown dimension ${d}`); }
  for (const [f, s] of Object.entries(VOICE_INTENTS)) { if (!LIB[f]) P.push(`voice ${f}: no line family`); for (const i of s.split(' ')) intentOk(i, `voice ${f}`); }
  // scenarios: intents exist, keys are real situations, line triggers have lines
  const used = new Set();
  for (const s of Object.values(SCENARIOS)) {
    for (const role of ['doer', 'target']) for (const i of Object.keys(s[role])) { intentOk(i, `scenario ${s.id}`); used.add(i); }
    for (const k of s.keys) if (!CALLOUTS[k]) P.push(`scenario ${s.id}: "${k}" is not a recognised situation (game/callouts.js)`);
    for (const t of [s.talk.doer, s.talk.target]) if (t && !Object.values(LIB).some((f) => f[t])) P.push(`scenario ${s.id}: no voice has lines for "${t}"`);
  }
  // every intent a scenario offers can be said, shown and done
  const gap = { words: [], body: [], emote: [] };
  for (const i of used) {
    if (!INTENT_LINES[i]) gap.words.push(i);
    if (!Object.values(PHYSICAL).some((e) => e.intents[i]) && !Object.values(HEAD).some((h) => h.intents[i])) gap.body.push(i);
    if (!Object.values(EMOTES).some((e) => e.intents[i])) gap.emote.push(i);
  }
  for (const [k, l] of Object.entries(gap)) for (const i of l) P.push(`intent ${i}: nothing in the ${k} library expresses it`);
  // every intent is reachable from some scenario (a warning, not a problem: some exist for responses)
  const orphans = Object.keys(INTENTS).filter((i) => !used.has(i));
  // every line trigger in the voice files is reachable from a scenario or the director
  const direct = new Set(['giveBackHard', 'giveBackRoll', 'giveBackLob', 'tauntedBy', 'respectedBy', 'qAfterMine', 'qAfterTheirMiss', 'qWinning', 'qLosing', 'qNeutral', 'eRespect', 'eNicePlay']);
  const reach = new Set([...direct]); for (const s of Object.values(SCENARIOS)) { if (s.talk.doer) reach.add(s.talk.doer); if (s.talk.target) reach.add(s.talk.target); }
  const unreachable = [...new Set(Object.values(LIB).flatMap((f) => Object.keys(f)))].filter((t) => !reach.has(t));
  for (const t of unreachable) P.push(`line trigger "${t}": no scenario uses it`);
  return { ok: P.length === 0, problems: P, orphanIntents: orphans, stats: stats() };
}

export function stats() {
  const scen = Object.values(SCENARIOS);
  let cells = 0; for (const s of scen) cells += Object.keys(s.doer).length + Object.keys(s.target).length;
  let lines = 0; for (const v of Object.values(INTENT_LINES)) for (const l of Object.values(v)) lines += l.length;
  let scenLines = 0; for (const f of Object.values(LIB)) for (const tones of Object.values(f)) for (const e of Object.values(tones)) scenLines += e.lines.length;
  return {
    intents: Object.keys(INTENTS).length, scenarios: scen.length, liveScenarios: scen.filter((s) => s.detect === 'live').length, plannedScenarios: scen.filter((s) => s.detect === 'planned').length,
    scenarioIntentLinks: cells, gestures: Object.values(PHYSICAL).filter((e) => e.kind === 'gesture').length, playBehaviours: Object.values(PHYSICAL).filter((e) => e.kind === 'play').length,
    plannedPhysical: Object.values(PHYSICAL).filter((e) => e.kind === 'planned').length, emotes: Object.keys(EMOTES).length, headMoves: Object.keys(HEAD).length,
    intentLines: lines, scenarioLines: scenLines, voices: Object.keys(LIB).length,
  };
}
