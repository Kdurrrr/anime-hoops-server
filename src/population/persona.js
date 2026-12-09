// Personality and playing style: who someone is as a person, and how they like to play. Both change what
// they TRY, never how well it works. Sampled independently of skill (a trash talker can be terrible, a
// shy kid can be a five-star), tilted by age, plus a little by the stage they've reached (pros and
// prospects carry themselves with more self-belief).
import { FAMILIES, TRAIT_DEFAULTS } from './config/personality.js';
import { clamp, r2 } from './rng.js';

export function personaOf(r, { age, group, local, ovr = 30 }) {
  const family = r.wpick(FAMILIES), F = FAMILIES[family];
  const P = { ...TRAIT_DEFAULTS, ...F.t };
  P.petty = 0.15 + 0.35 * P.temper + 0.25 * Math.max(0, P.ego) - 0.15 * P.respect + (family === 'trash' ? 0.15 : 0);
  P.restless = 0.25 + 0.3 * P.hype + (age < 18 ? 0.25 : age >= 45 ? -0.1 : 0) + 0.2 * P.erratic;
  for (const k of Object.keys(P)) P[k] += r.gauss() * (family === 'regular' ? 0.16 : 0.11);
  if (age >= 45) { P.serious += 0.15; P.hype -= 0.15; P.ego -= 0.1; P.chatty += 0.1; }
  if (age < 16) { P.expressive += 0.2; P.hype += 0.2; P.serious -= 0.2; P.selfBelief += r.gauss() * 0.3; }
  if (group === 'pro' || group === 'college' || group === 'hs-star') { P.selfBelief += 0.3; P.serious += 0.1; }
  const C01 = (v) => r2(clamp(v, 0, 1)), C11 = (v) => r2(clamp(v, -1, 1));
  const traits = {
    petty: C01(P.petty), restless: C01(P.restless), trash: C01(P.trash), humor: C01(P.humor), respect: C01(P.respect), serious: C11(P.serious), chatty: C01(P.chatty),
    hype: C01(P.hype), erratic: C01(P.erratic), ego: C11(P.ego), temper: C01(P.temper), expressive: C01(P.expressive), selfBelief: C11(P.selfBelief),
    spanglish: r2(local ? clamp(0.25 + r.R() * 0.7 - (family === 'stoic' ? 0.2 : 0), 0, 1) : 0),
  };
  // confidence (how they approach strangers and challenges) and competitiveness: personality + how good
  // they think they are (which follows how good they are, loosely)
  const confidence = r2(clamp(0.35 + 0.3 * traits.selfBelief + 0.2 * Math.max(0, traits.ego) + 0.009 * (ovr - 30) + r.gauss() * 0.12, 0, 1));
  const competitive = r2(clamp(0.4 + 0.35 * traits.serious + 0.15 * traits.temper + r.gauss() * 0.12, 0, 1));
  const sociable = r2(clamp(0.3 + 0.5 * traits.chatty + 0.2 * traits.humor + r.gauss() * 0.1, 0, 1));
  return { family, F, traits, confidence, competitive, sociable };
}

// how they like to play follows who they are (style attributes of the schema)
export function styleOf(r, traits, A, { age, skill }) {
  const P = traits, C01 = (v) => r2(clamp(v, 0, 1)), C11 = (v) => r2(clamp(v, -1, 1));
  return {
    flair: C01(0.15 + 0.4 * Math.max(0, P.ego) + 0.35 * Math.max(0, -P.serious) + 0.25 * P.hype + r.gauss() * 0.1),
    risk: C11(0.2 * P.ego + 0.4 * P.erratic + 0.4 * Math.max(0, -P.serious) - 0.2 * P.serious + r.gauss() * 0.15),
    aggression: C11(0.3 * P.temper + 0.2 * P.ego + 0.2 * P.serious - 0.2 + r.gauss() * 0.2),
    tempo: C11(r.gauss() * 0.35 + (age >= 45 ? -0.35 : 0) + (age < 16 ? 0.2 : 0)),
    dribbleHeight: C11((skill < 30 ? 0.4 : skill < 40 ? 0.15 : -0.15) + r.gauss() * 0.25),
    dunkTendency: C11(0.3 * Math.max(0, P.ego) + 0.3 * (A.vertical - 55) / 30 + r.gauss() * 0.2),
    dunkFlash: C11(0.5 * P.hype + 0.4 * Math.max(0, -P.serious) + 0.3 * Math.max(0, P.ego) - 0.4 + r.gauss() * 0.2),
    dirty: C11(-0.35 + 0.5 * (1 - P.respect) + 0.25 * P.temper + r.gauss() * 0.12),
    physicality: C11(0.4 * P.temper + 0.3 * (A.strength - 55) / 30 - 0.1 + r.gauss() * 0.15),
    gamble: C11(0.5 * P.erratic + 0.4 * Math.max(0, -P.serious) + 0.5 * (55 - A.discipline) / 40 + r.gauss() * 0.15),
    defPressure: C11(0.4 * P.serious + 0.3 * P.temper - 0.2 + r.gauss() * 0.2),
    blockStyle: C11(0.4 * Math.max(0, P.ego) + 0.3 * P.temper - 0.1 + r.gauss() * 0.2),
  };
}
