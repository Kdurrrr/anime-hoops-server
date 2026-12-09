// Who is talking: a personality (the persona traits + age + basketball IQ, athlete.js d.persona) as a
// blend of voices, and the tone of the moment (the score and the feelings, game/mood.js). Nothing here
// decides anything on the court; it only picks how somebody sounds.
//
// The 13 voices (a person is a mix - a cocky old head, a goofy kid, a fair hooper who still talks):
//   trash     gets at you; cocky up, sour down              hothead  takes it personally, boils over
//   joker     jokes around, laughs at itself                fair     good sport: compliments, daps, "my bad"
//   hype      loud about everything, yours included        stoic    a nod, a look, a word at most
//   oldhead   "back in my day", patient, unimpressed        young    a kid: excited, a bit lost, "bro"
//   goof      not serious at all, messes around             tryhard  dead serious, hard on itself
//   shy       unsure, apologetic                            wildcard all over the place, talks to itself
//   clueless  doesn't really know the game (or the rules)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const FAMILIES = ['trash', 'hothead', 'joker', 'fair', 'hype', 'stoic', 'oldhead', 'young', 'goof', 'tryhard', 'shy', 'wildcard', 'clueless'];
export const NEUTRAL_PERSONA = { ego: 0, temper: 0.35, expressive: 0.35, selfBelief: 0, flair: 0, composure: 0.6, trash: 0.15, humor: 0.3, respect: 0.6, serious: 0.3, chatty: 0.35, hype: 0.35, erratic: 0, spanglish: 0, age: 27, iq: 0.6 };

// the base blend of a personality (sums to 1)
export function voiceBlend(persona = {}) {
  const P = { ...NEUTRAL_PERSONA, ...persona };
  const w = {
    trash: Math.pow(P.trash, 1.2) * (0.6 + 0.5 * Math.max(0, P.ego)) * (1.25 - 0.7 * P.respect) * 2.2,
    hothead: Math.pow(P.temper, 1.6) * (1.1 - 0.7 * P.composure) * 1.6,
    joker: Math.pow(P.humor, 1.4) * 1.5,
    fair: (0.15 + P.respect * (1 - P.trash)) * 0.85,
    hype: Math.pow(P.hype, 1.4) * (0.5 + P.expressive) * 1.3,
    stoic: (1 - P.expressive) * (1 - P.chatty) * (0.4 + P.composure) * 0.9,
    oldhead: ss(40, 55, P.age) * 1.6,
    young: ss(17, 12, P.age) * 1.6,
    goof: Math.max(0, -P.serious) * (0.6 + 0.6 * P.humor) * 1.6,
    tryhard: Math.max(0, P.serious - 0.35) * 1.4,
    shy: Math.max(0, -P.selfBelief) * (1 - P.trash) * 1.3,
    wildcard: Math.pow(P.erratic, 1.2) * 2,
    clueless: ss(0.46, 0.3, P.iq) * 1.4,
  };
  let s = 0; for (const k of FAMILIES) s += (w[k] = Math.max(0, w[k] || 0));
  for (const k of FAMILIES) w[k] /= s || 1;
  return w;
}
export const dominant = (w) => FAMILIES.reduce((a, k) => (w[k] > w[a] ? k : a), FAMILIES[0]);

// the tone right now, from the speaker's side: up (winning / riding high), down (losing / rattled),
// close. `lead` = my score - theirs; `mood` = game/mood.js (or null)
export function toneOf(lead = 0, mood = null, to = 11) {
  const hot = mood ? mood.pride + Math.max(0, mood.confidence) * 0.8 : 0;
  const mad = mood ? mood.frustration + mood.embarrassment * 0.8 : 0;
  const s = lead * 0.35 * (11 / Math.max(5, to)) + (hot - mad) * 1.2;
  return s >= 0.6 ? 'up' : s <= -0.6 ? 'down' : 'close';
}

// the blend for this moment: losing / rattled brings out the hothead and the shy one in people who
// have them; winning brings out the trash talker in the arrogant; the fair stay fair
export function voiceMix(persona, mood = null, tone = 'close', rng = Math.random) {
  const P = { ...NEUTRAL_PERSONA, ...persona }, w = { ...voiceBlend(persona) };
  const mad = mood ? clamp(mood.frustration + mood.embarrassment * 0.7, 0, 1.5) : 0;
  if (tone === 'down' || mad > 0.3) { w.hothead *= 1 + 2.5 * P.temper * (1 - P.composure) + mad; w.shy *= 1 + Math.max(0, -P.selfBelief); w.trash *= 1 + 0.6 * P.trash; }
  if (tone === 'up') { w.trash *= 1 + 1.5 * Math.max(0, P.ego) + P.trash; w.hype *= 1.3; w.fair *= 1 - 0.3 * Math.max(0, P.ego); }
  if (P.erratic > 0.2) w.wildcard *= 1 + rng() * P.erratic;   // (a wildcard is a wildcard)
  let s = 0; for (const k of FAMILIES) s += w[k];
  for (const k of FAMILIES) w[k] /= s || 1;
  return w;
}

// how often this person says anything (utterances per eligible moment, 0..1)
export function talkRate(persona) {
  const P = { ...NEUTRAL_PERSONA, ...persona };
  return clamp(0.08 + 0.75 * P.chatty + 0.25 * P.trash + 0.2 * P.hype + 0.15 * P.erratic - 0.15 * (1 - P.expressive), 0.03, 1);
}
// how big they show it (gestures, emoji even when silent)
export function showRate(persona) {
  const P = { ...NEUTRAL_PERSONA, ...persona };
  return clamp(0.12 + 0.6 * P.expressive + 0.2 * P.hype + 0.15 * Math.max(0, P.ego) + 0.15 * P.erratic, 0.05, 1);
}
