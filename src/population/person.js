// makePerson(seed, ctx): one whole person who comes to play, as a pure function of the seed and the
// context. The order is history first, label last:
//   who (sex, age, notable?) -> pathway (config/pathways.js) -> hidden gifts -> history and prospect
//   -> life (why they're here, when, with whom, fitness) -> body -> skill focus -> personality
//   -> ratings (skills.js, centred by the outcome anchors) -> playing style -> reputation -> name
//   -> overall (reports only) -> classification (what people would call them)
// The result carries `profile` ({ id, name, notes, attrs, bio }) ready for Player.setProfile / Match.
//
// ctx: { setting, rarity, femaleShare, constraints: { pathway, age, sex, notable | false, local, situation },
//        id }   (constraints are how the persistent area pins its people down)
import { stream, SALT, clamp, r2 } from './rng.js';
import { FEMALE_SHARE, bandOf, BAND_KEYS, AGE_BANDS, MIN_PLAYER_AGE, COMPANION_AGES } from './config/ages.js';
import { PATHWAYS } from './config/pathways.js';
import { NOTABLES } from './config/notables.js';
import { FOCUS, FOCUS_NONE, CRAFTY_FROM_AGE } from './config/skills.js';
import { settingOf, rarityOf, bandWeights, rollAge, pathwayWeights, historyOf, prospectOf } from './pathway.js';
import { bodyOf, heightNorm, kidHeight } from './body.js';
import { lifeOf } from './life.js';
import { personaOf, styleOf } from './persona.js';
import { ratingsOf, ovrOf } from './skills.js';
import { centresOf } from './anchors.js';
import { fameOf } from './fame.js';
import { identityOf } from './identity.js';
import { classify } from './classify.js';
import { validate } from '../athlete/athlete.js';

export const GEN = 1;          // generator version (the persistent area re-rolls ratings when it changes)

// the chance of each skill focus for this person (old heads often crafty; beginners often none; tall
// people turn into bigs more often, small ones into handlers)
export function focusDist(age, pathway, zGuess) {
  const pc = age >= CRAFTY_FROM_AGE ? 0.5 : 0, pn = (1 - pc) * (FOCUS_NONE[pathway] ?? 0.04), rest = 1 - pc - pn;
  const w = {}; let s = 0;
  for (const [k, F] of Object.entries(FOCUS)) { if (k === 'crafty' || k === 'none') continue; w[k] = F.w * (k === 'big' ? 1 + 1.4 * Math.max(0, zGuess - 0.5) : k === 'handler' ? 1 + 0.8 * Math.max(0, -zGuess) : 1); s += w[k]; }
  const out = { crafty: pc, none: pn };
  for (const k of Object.keys(w)) out[k] = rest * w[k] / s;
  return out;
}

function ageForPathway(r, key, ctx) {
  const P = PATHWAYS[key], bw = bandWeights(ctx), w = {};
  BAND_KEYS.forEach((b, i) => { if (P.ages[i] > 0) w[b] = P.ages[i] * bw[b]; });
  return rollAge(r, r.wpick(Object.keys(w).length ? w : { '20-25': 1 }));
}

export function makePerson(seed, ctx = {}) {
  seed = seed >>> 0;
  const C = ctx.constraints || {}, S = settingOf(ctx), Rr = rarityOf(ctx);
  const rw = stream(seed, SALT.who);
  // a notable? (a creator, a streetball name, a local legend, a college player in town ...)
  let notableKey = C.notable === false ? null : C.notable || null;
  if (!notableKey && C.notable !== false && !C.pathway) {
    for (const [k, N] of Object.entries(NOTABLES)) if (rw.R() < N.chance * (S.notables ?? 1) * (Rr.rare ?? 1)) { notableKey = k; break; }
  }
  const N = notableKey ? NOTABLES[notableKey] : null;
  const sex = C.sex || (rw.R() < (ctx.femaleShare ?? FEMALE_SHARE) ? 'f' : 'm');
  const rp = stream(seed, SALT.path);
  let age = C.age, pathway = C.pathway;
  if (age == null) age = N ? rw.int(N.ages[0], N.ages[1]) : pathway ? ageForPathway(rw, pathway, ctx) : rollAge(rw, rw.wpick(bandWeights(ctx)));
  age = Math.max(MIN_PLAYER_AGE, age);
  if (!pathway) pathway = N ? rp.wpick(N.pathways) : rp.wpick(pathwayWeights(bandOf(age), ctx)) || 'casual';
  const P = PATHWAYS[pathway];
  // hidden gifts (z-scores): never shown, never labels - they're why two people on the same path differ
  const rg = stream(seed, SALT.gifts);
  const gifts = { athletic: rg.gauss(), feel: rg.gauss(), iq: rg.gauss(), size: rg.gauss(), motor: rg.gauss() };
  const H = historyOf(stream(seed, SALT.prospect), pathway, age, gifts);
  const life = lifeOf(stream(seed, SALT.life), { age, pathway, setting: S, force: C.situation || N?.situation || null, resident: C.local === true });
  const local = C.local ?? (!life.visitor && rw.R() < 0.93);
  // skill focus (tall people turn into bigs more often, small ones into handlers), then the body
  const rf = stream(seed, SALT.style);
  const zGuess = gifts.size + (P.size ?? 0);
  const focusP = focusDist(age, pathway, zGuess), focus = rf.wpick(focusP);
  const body = bodyOf(stream(seed, SALT.body), { sex, age, pathway, gifts, focusHint: focus, conditioning: life.conditioning });
  const [med, hsd] = heightNorm(sex, age), zH = (body.heightIn - med) / hsd;
  const centre = centresOf(H.target || P.target).skill;
  const per = personaOf(stream(seed, SALT.persona), { age, group: P.group === 'hs' && P.prospect ? 'hs-star' : P.group, local, ovr: centre });
  const A = ratingsOf(stream(seed, SALT.skills), { pathway, H, age, sex, gifts, body, focus, focusP, family: per.F, traits: per.traits, conditioning: life.conditioning, zH });
  const ovr = ovrOf(A);
  const style = styleOf(stream(seed, SALT.style + 50), per.traits, A, { age, skill: ovr });
  const prospect = prospectOf(stream(seed, SALT.prospect + 50), pathway, H);
  const fame = fameOf(stream(seed, SALT.fame), { pathway, prospect, notable: N });
  const identity = { ...identityOf(stream(seed, SALT.name), { sex, age, local, heightIn: body.heightIn, build: body.build, focus, pathway, notable: N }), sex, age, local };
  const rn = stream(seed, SALT.notable);
  const notable = N ? { kind: notableKey, label: N.label, handle: identity.handle, entourage: { camera: rn.R() < (N.entourage.camera ?? 0) ? 1 : 0, fans: rn.int(N.entourage.fans[0], N.entourage.fans[1]) } } : null;
  const person = {
    id: ctx.id || `v${seed}`, seed, gen: GEN, setting: ctx.setting || null,
    identity, body, gifts, pathway, history: H, prospect, focus,
    personality: { family: per.family, traits: per.traits, confidence: per.confidence, competitive: per.competitive, sociable: per.sociable },
    life, fame, notable, social: {}, ovr,
  };
  person.class = classify(person);
  // the game profile (every schema attribute; bio keeps the legacy stranger fields for HUD / talk)
  const attrs = { ...A, heightIn: body.heightIn, weightLb: body.weightLb, wingspanIn: body.wingspanIn, legRatio: body.legRatio, dominantHand: body.hand, ...per.traits, age, ...style };
  const legacy = ovr < 16 ? 'scrub' : ovr < 27 ? 'rec' : ovr < 37 ? 'decent' : ovr < 46 ? 'hooper' : ovr < 55 ? 'college' : 'pro';
  person.profile = {
    id: `person-${person.id}`, name: identity.display, notes: `a ${person.class.label} (src/population)`, attrs,
    bio: { seed, first: identity.first, age, female: sex === 'f', local, level: legacy, levelLabel: person.class.label, focus, build: body.build, family: per.family, heightIn: Math.round(body.heightIn), personId: person.id, classKey: person.class.key, pathway },
  };
  person.warnings = validate(person.profile);
  return person;
}

// a kid who comes along with a parent or an older sibling (5-13): never a player, just a companion
export function makeCompanion(seed, { parentLocal = true } = {}) {
  const r = stream(seed, 77);
  const sex = r.R() < 0.3 ? 'f' : 'm', age = r.int(COMPANION_AGES.min, COMPANION_AGES.max);
  return { id: `k${seed}`, seed, companion: true, identity: { first: r.pick(sex === 'f' ? ['Mia', 'Zoe', 'Luna', 'Ava', 'Gabi', 'Nia'] : ['Junior', 'Lil Man', 'Tito', 'Max', 'Leo', 'Jayden', 'Mateo', 'Kenzo']), sex, age, local: parentLocal }, body: { heightIn: kidHeight(r, sex, age) }, shootsAround: r.R() < 0.7 };
}
export { r2, clamp, AGE_BANDS };
