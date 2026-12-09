// Whoever walks onto the court: a random stranger at a Miami beach court - street ball, not the pros.
// One seeded roll builds a complete athlete profile (every attribute of the provisional schema) and a
// little bio, consistent with itself:
//   level    who shows up: mostly rec players and straight-up park scrubs, some decent players, a few
//            real hoopers, the odd ex-college / overseas guy - and once in a long while a pro
//   age      mostly 16-35, plenty of kids and old heads (who mostly sit in the lower levels)
//   body     height from age (and gender: some women hoop here too), a build (lean / average / heavy /
//            gym bro / big), weight, wingspan, legs
//   ratings  the level, shaped by an age curve (kids: no strength, no bounce; old heads: lost the legs,
//            kept the touch and the IQ), the build, a skill focus, and noise
//   persona  a personality family (fair, regular, hype, joker, trash, stoic, tryhard, hothead, goof,
//            shy, wildcard, clueless) sampled around its centre, tilted by age; Miami locals talk
//            Spanglish, tourists don't
//   name     a Miami mix with a nickname that fits ("Big Tony", "Flaco", "Old Man Ray", "Dre from Overtown")
// Every number here is provisional (the official statistics index will replace the schema); the
// profile goes through athlete.js validate() like any other.
import { SCHEMA } from './schema.js';
import { validate } from './athlete.js';
import { mulberry32 } from '../ai/rng.js';
import { BACKGROUNDS } from './backgrounds.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (v) => Math.round(v * 100) / 100;

// ------------------------------------------------------------------ the ladder
export const LEVELS = {
  scrub: { mean: [25, 38], label: 'park scrub', sd: 9 },
  rec: { mean: [38, 52], label: 'rec player', sd: 8 },
  decent: { mean: [52, 64], label: 'can hoop a little', sd: 7 },
  hooper: { mean: [64, 74], label: 'hooper', sd: 6 },
  college: { mean: [74, 84], label: 'played college', sd: 5 },
  pro: { mean: [85, 95], label: '...wait, is that who I think it is?', sd: 4 },
};
const LADDER = { adult: { scrub: 12, rec: 45, decent: 25, hooper: 12, college: 5, pro: 1 }, kid: { scrub: 25, rec: 55, decent: 17, hooper: 3, college: 0, pro: 0 }, old: { scrub: 15, rec: 45, decent: 28, hooper: 10, college: 2, pro: 0 } };

// ------------------------------------------------------------------ personality families (centres)
// traits: trash humor respect serious chatty hype erratic | ego temper expressive selfBelief | composure (rating offset)
const FAM = {
  fair: { w: 22, t: { trash: 0.05, humor: 0.4, respect: 0.92, serious: 0.4, chatty: 0.4, hype: 0.4, ego: -0.25, temper: 0.2, expressive: 0.45, selfBelief: 0.1 }, comp: 8 },
  regular: { w: 15, t: {}, comp: 0 },
  hype: { w: 12, t: { hype: 0.9, expressive: 0.85, chatty: 0.7, respect: 0.7, humor: 0.5, trash: 0.2 }, comp: -4 },
  joker: { w: 10, t: { humor: 0.9, chatty: 0.7, serious: -0.1, respect: 0.6, trash: 0.3, expressive: 0.6 }, comp: 0 },
  trash: { w: 10, t: { trash: 0.85, ego: 0.7, respect: 0.22, chatty: 0.85, temper: 0.5, expressive: 0.7, selfBelief: 0.6, humor: 0.35 }, comp: -2 },
  stoic: { w: 7, t: { expressive: 0.1, chatty: 0.06, temper: 0.15, trash: 0.05, serious: 0.7, hype: 0.1, humor: 0.15 }, comp: 18 },
  tryhard: { w: 6, t: { serious: 0.92, temper: 0.6, chatty: 0.4, trash: 0.3, respect: 0.5, selfBelief: 0.4, humor: 0.1 }, comp: 2 },
  hothead: { w: 6, t: { temper: 0.92, trash: 0.45, respect: 0.32, expressive: 0.75, ego: 0.3, chatty: 0.55 }, comp: -22 },
  goof: { w: 5, t: { serious: -0.85, humor: 0.8, chatty: 0.6, respect: 0.55, hype: 0.5, expressive: 0.7 }, comp: -5 },
  shy: { w: 3, t: { selfBelief: -0.7, chatty: 0.18, expressive: 0.3, respect: 0.8, trash: 0, humor: 0.25 }, comp: -10 },
  wildcard: { w: 2, t: { erratic: 0.9, temper: 0.6, humor: 0.6, chatty: 0.8, expressive: 0.9, respect: 0.4, trash: 0.4 }, comp: -15 },
  clueless: { w: 2, t: { chatty: 0.5, humor: 0.45, serious: -0.1, respect: 0.6, selfBelief: 0.2 }, comp: -8, iq: -26 },
};

// ------------------------------------------------------------------ names
const MALE = ['Tony', 'Dre', 'Ray', 'Marcus', 'Jay', 'Kevin', 'Luis', 'Carlos', 'Javier', 'Alex', 'Danny', 'Mike', 'Chris', 'Andre', 'Jordan', 'Tyrell', 'Malik', 'Isaiah', 'Eddie', 'Manny', 'Rafa', 'Pedro', 'Ernesto', 'Reinier', 'Adrian', 'Kenny', 'Darnell', 'Jean', 'Wesley', 'Ricardo', 'Pierre', 'Stanley', 'Brian', 'Kyle', 'Tyler', 'Diego', 'Mateo', 'Santi', 'Nico', 'Gabe', 'Omar', 'Hector', 'Felix', 'Jimmy', 'Lazaro', 'Yoel', 'Osvaldo', 'Roberto', 'Frankie', 'Vinny', 'Lou', 'Dwayne', 'Terrence', 'Quan', 'Trey', 'Rashad', 'Emmanuel', 'Fritz', 'Junior', 'Yandel', 'Rolando', 'Alexei', 'Dmitri', 'Chad', 'Brett', 'Moises', 'Ivan', 'Rey', 'Cesar', 'Julio', 'Tavo', 'Kendrick', 'Shawn', 'Cedric', 'Benny', 'Mario', 'Ozzie', 'Willy', 'Sammy'];
const FEMALE = ['Maria', 'Daniela', 'Keisha', 'Ashley', 'Gabi', 'Yami', 'Jasmine', 'Tasha', 'Nicole', 'Isa', 'Camila', 'Brianna', 'Lina', 'Dayana', 'Monique', 'Vero', 'Kiara', 'Natalia'];
const HOODS = ['Hialeah', 'Little Havana', 'Overtown', 'Liberty City', 'Little Haiti', 'Kendall', 'Doral', 'Westchester', 'Wynwood', 'the Gables', 'Allapattah', 'North Miami', 'Opa-locka', 'Brickell', 'Homestead', 'Miami Gardens', 'Sweetwater', 'Carol City', 'Coconut Grove', 'Miami Beach'];
const FROM_AWAY = ['Ohio', 'New Jersey', 'Toronto', 'Chicago', 'Minnesota', 'Brazil', 'Germany', 'the UK', 'Michigan', 'New York'];
const SOLO = { shooter: ['Cash', 'Splash', 'Buckets', 'Wet'], slasher: ['Blur', 'Zoom', 'Turbo'], big: ['Tank', 'Tower', 'Big Body'], handler: ['Handles', 'Yo-Yo', 'Smooth'], defender: ['Glue', 'Lockdown'], raw: ['Bounce', 'Hops', 'Rocket'], crafty: ['Professor', 'Old School'], none: ['Bricks', 'Rookie'] };
const MIAMI_NICK = ['Flaco', 'Chino', 'Papo', 'Junior', 'Gordo', 'Gato', 'Pelota', 'Mosquito', 'Tremendo', 'Yeyo', 'Pipo', 'Chuchi', 'Cuqui', 'Tito', 'Nene'];

// ------------------------------------------------------------------ conditioning (athlete/condition.js)
// From its own random stream, so everything rolled above stays exactly what it always was (people met
// before are the same people). An athletic background from who they are - most park players are casual
// or untrained, a few are pickup regulars, some play another sport (a soccer player, a runner, a lifter) -
// then each conditioning rating on its own around it: engines differ, and they differ from skill.
const COND_IDS = ['cardio', 'sprintEndurance', 'repeatSprint', 'muscularEndurance', 'repeatJump', 'efficiency', 'sportFitness', 'recovery', 'longRecovery', 'conditioning', 'fatigueTolerance', 'energyIQ', 'bodyAwareness', 'pacing', 'mentalToughness', 'competitiveness', 'experience'];
function rollConditioning(A, seed, { level, age, build, family }) {
  const cr = mulberry32(((seed ^ 0x5bd1e995) * 2654435761) >>> 0 || 7), R = () => cr();
  const gauss = () => { let u = 0; while (u === 0) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R()); };
  let bg = { pro: 'nba', college: 'college', hooper: 'hooper', decent: 'hooper', rec: 'casual', scrub: 'untrained' }[level] || 'casual';
  if (age >= 16 && age < 40) { const x = R(); if (x < 0.06) bg = 'soccer'; else if (x < 0.085) bg = 'distance'; else if (x < 0.1) bg = 'sprinter'; }
  if (build === 'gymbro' && R() < 0.5) bg = 'strength';
  const B = BACKGROUNDS[bg]?.attrs || {}, oldK = Math.max(0, age - 35), kidK = Math.max(0, 15 - age);
  A.background = bg;
  for (const id of COND_IDS) {
    const centre = B[id] ?? A.stamina, mind = id === 'energyIQ' || id === 'pacing' || id === 'bodyAwareness' || id === 'experience';
    // engines fade with age and weight; experience and pacing come with it
    const ageK = mind ? Math.min(12, oldK * 0.6) - kidK * 3 : -oldK * 0.6 - kidK * 1.5;
    const buildK = build === 'heavy' && (id === 'cardio' || id === 'sprintEndurance' || id === 'repeatSprint') ? -8 : build === 'lean' && id === 'cardio' ? 4 : 0;
    A[id] = Math.round(clamp(centre + ageK + buildK + gauss() * 7, 5, 99));
  }
  // effort personality: what they choose to spend
  A.motor = r2(clamp(0.5 + (family === 'tryhard' ? 0.25 : 0) + gauss() * 0.15, 0, 1));
  A.reckless = r2(clamp(0.15 + (age < 22 ? 0.12 : 0) - (age > 40 ? 0.08 : 0) + Math.abs(gauss()) * 0.12, 0, 1));
  A.motivation = r2(clamp(0.2 + gauss() * 0.3, -1, 1));
}

// ------------------------------------------------------------------ the roll
export function makeStranger(seed = Date.now() % 1e9) {
  const rng = mulberry32((seed * 2654435761) >>> 0 || 1);
  const R = () => rng();
  const gauss = () => { let u = 0, v = 0; while (u === 0) u = R(); v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const pick = (a) => a[Math.floor(R() * a.length)];
  const wpick = (o) => { const e = Object.entries(o); let s = 0; for (const [, w] of e) s += (w.w ?? w); let x = R() * s; for (const [k, w] of e) { x -= (w.w ?? w); if (x <= 0) return k; } return e[0][0]; };

  // who: age, gender, local or not
  const ageBand = wpick({ kid: 14, teen: 18, young: 34, prime: 20, mid: 6, old: 8 });
  const age = Math.round(ageBand === 'kid' ? 9 + R() * 6 : ageBand === 'teen' ? 15 + R() * 4 : ageBand === 'young' ? 19 + R() * 9 : ageBand === 'prime' ? 28 + R() * 10 : ageBand === 'mid' ? 38 + R() * 8 : 46 + R() * 26);
  const female = R() < 0.12;
  const local = R() < 0.88;
  const level = wpick(age < 16 ? LADDER.kid : age >= 45 ? LADDER.old : LADDER.adult);
  const L = LEVELS[level];
  const base = L.mean[0] + R() * (L.mean[1] - L.mean[0]);
  const family = wpick(FAM);
  const F = FAM[family];
  const focus = level === 'scrub' && R() < 0.6 ? 'none' : age >= 45 && R() < 0.55 ? 'crafty' : wpick({ shooter: 18, slasher: 15, big: 12, handler: 14, defender: 10, allround: 12, raw: 9, none: 6 });

  // body
  let H;
  if (age < 18) H = [0, 0, 0, 0, 0, 0, 0, 0, 0, 52, 54.5, 57, 59.5, 62.5, 65.5, 67.5, 69, 69.8][age] + (female ? -2 : 0);
  else H = female ? 65.5 : 70;
  H += gauss() * (age < 18 ? 2.2 : 2.8) + (level === 'hooper' ? 1.5 : level === 'college' ? 3.5 : level === 'pro' ? 5 : 0) + (focus === 'big' ? 4 : focus === 'handler' ? -1.5 : 0) - (age > 60 ? 1 : 0);
  H = clamp(H, 54, 88);
  const build = focus === 'big' ? wpick({ big: 6, heavy: 2, average: 2 }) : wpick({ lean: 28, average: 40, heavy: 14 + (age > 35 ? 10 : 0), gymbro: age >= 18 && age < 45 ? 12 : 0 });
  const bmi = { lean: 20.5, average: 23.5, heavy: 30, gymbro: 27.5, big: 28 }[build] + gauss() * 1.6 - (age < 15 ? 3 : 0);
  const W = clamp((bmi * H * H) / 703, 90, 360);
  const span = clamp(H * (1.03 + gauss() * 0.025 + (focus === 'big' || focus === 'defender' ? 0.02 : 0)), 50, 100);

  // ratings: the level, then age, build, focus, family, noise
  const A = {};
  const sd = focus === 'none' ? 11 : L.sd;
  const kidK = Math.max(0, 16 - age), oldK = Math.max(0, age - 38), pastPrime = Math.max(0, age - 29);
  const athleticAge = { speed: -kidK * 2.2 - oldK * 0.65 - pastPrime * 0.2, accel: -kidK * 2 - oldK * 0.65 - pastPrime * 0.2, decel: -kidK * 1.5 - oldK * 0.6, lateral: -kidK * 1.8 - oldK * 0.65 - pastPrime * 0.2,
    agility: -kidK * 1.5 - oldK * 0.8, footSpeed: -kidK * 1.2 - oldK * 0.8, explosiveness: -kidK * 2.5 - oldK * 0.8 - pastPrime * 0.25, strength: -kidK * 4.5 - (age < 18 ? 3 : 0) - Math.max(0, age - 50) * 0.5,
    vertical: -kidK * 3 - oldK * 0.8 - pastPrime * 0.25, balance: -kidK * 1.2 - Math.max(0, age - 55) * 0.5, bodyControl: -kidK * 1.2, coordination: -kidK * 1.8, rotation: -kidK * 1.2 - oldK * 0.5, landing: -kidK * 0.8 - oldK * 0.8, stamina: -oldK * 0.7 - Math.max(0, age - 55) * 0.6 };
  const buildK = { lean: { speed: 3, accel: 2, strength: -6, stamina: 4, vertical: 2 }, average: {}, heavy: { speed: -8, accel: -6, lateral: -6, vertical: -10, stamina: -10, strength: 6, agility: -4 }, gymbro: { strength: 14, vertical: 2, stamina: -3, ballHandle: -3, agility: -2 }, big: { strength: 9, speed: -6, lateral: -5, agility: -4, accel: -3 } }[build];
  const FOCUS = {
    shooter: { shooting: 12, shotThree: 4, shotDeep: 2, handling: 3, finishing: -3, defense: -3 },
    slasher: { finishing: 12, speed: 6, accel: 7, explosiveness: 7, handling: 6, shooting: -6, dunking: 6 },
    big: { strength: 4, block: 12, interiorD: 12, rebounding: 14, finishing: 3, shotClose: 6, shotThree: -12, shotDeep: -14, handling: -10, moves: -8, onBallD: -4 },
    handler: { handling: 14, moves: 12, combo: 6, shooting: 3, finishing: 3, strength: -4 },
    defender: { defense: 14, lateral: 7, hustle: 6, anticipation: 6, shooting: -4 },
    allround: { handling: 4, moves: 4, shooting: 4, finishing: 4, defense: 4, rebounding: 4 },
    raw: { speed: 6, accel: 6, explosiveness: 10, vertical: 12, strength: 4, handling: -8, moves: -8, shooting: -8, finishing: -3, dunking: 10 },
    crafty: { shooting: 8, shotTouch: 10, fadeaway: 8, turnaround: 8, floater: 10, fingerRoll: 8, anticipation: 10, defIQ: 10, discipline: 8, moves: 2, prof_fake: 12 },
    none: { handling: -6, moves: -8, shooting: -5, finishing: -5, defense: -6 },
  }[focus];
  const cog = (age >= 28 ? Math.min(14, (age - 26) * 0.5) : 0) - kidK * 2.5 + (F.iq || 0);
  for (const [id, def] of Object.entries(SCHEMA)) {
    if (def.kind !== 'rating' || id === 'offIQ' || def.group === 'conditioning' || def.group === 'team') continue;      // (offIQ came later: strangers keep the reference 60; conditioning: below; team play: derived)
    const g = def.group;
    let v = base + gauss() * sd;
    if (g === 'athletic') v += athleticAge[id] || 0;
    if (g === 'dunking') v -= 8 + kidK * 2;
    if (g === 'moves' || g === 'handling') v += (focus === 'none' ? -4 : 0);
    if (id === 'anticipation' || id === 'defIQ' || id === 'discipline') v += cog;
    if (id === 'composure') v += (F.comp || 0) + (age >= 40 ? 8 : 0) - kidK * 2;
    if (id === 'hustle') v += 8 * ((F.t.serious ?? 0.3) - 0.3) + (family === 'hype' ? 6 : 0);
    if (id === 'weakHand' || id === 'finishWeak') v -= 8;
    v += (buildK[id] || 0) + (FOCUS[id] || 0) + (FOCUS[g] || 0);
    A[id] = Math.round(clamp(v, 5, 99));
  }
  A.stamina = Math.round(clamp(A.stamina + (family === 'tryhard' ? 6 : 0), 5, 99));
  rollConditioning(A, seed, { level, age, build, family, female });
  A.reactionMs = Math.round(clamp(232 - (base - 50) * 1.4 + kidK * 6 + Math.max(0, age - 40) * 1.6 + gauss() * 14, 140, 400));
  Object.assign(A, { heightIn: r2(H), weightLb: Math.round(W), wingspanIn: r2(span), legRatio: r2(clamp(0.52 + gauss() * 0.015, 0.47, 0.57)), dominantHand: R() < 0.11 ? 'L' : 'R' });

  // personality around the family centre, tilted by age
  const P = { trash: 0.15, humor: 0.3, respect: 0.6, serious: 0.3, chatty: 0.35, hype: 0.35, erratic: 0, ego: 0, temper: 0.35, expressive: 0.35, selfBelief: 0, petty: 0.3, restless: 0.3, ...F.t };
  // (grudges follow temper and pride; fidgeting follows energy and age)
  P.petty = 0.15 + 0.35 * (P.temper ?? 0.35) + 0.25 * Math.max(0, P.ego ?? 0) - 0.15 * (P.respect ?? 0.6) + (family === 'trash' ? 0.15 : 0);
  P.restless = 0.25 + 0.3 * (P.hype ?? 0.35) + (age < 18 ? 0.25 : age >= 45 ? -0.1 : 0) + 0.2 * (P.erratic ?? 0);
  const n = (k, s = 0.12) => { P[k] += gauss() * s; };
  for (const k of Object.keys(P)) n(k, family === 'regular' ? 0.16 : 0.11);
  if (age >= 45) { P.serious += 0.15; P.hype -= 0.15; P.ego -= 0.1; P.chatty += 0.1; }
  if (age < 16) { P.expressive += 0.2; P.hype += 0.2; P.serious -= 0.2; P.selfBelief += gauss() * 0.3; }
  if (level === 'pro' || level === 'college') { P.selfBelief += 0.3; P.serious += 0.1; }
  if (level === 'scrub') P.selfBelief -= 0.1;
  const C01 = (v) => r2(clamp(v, 0, 1)), C11 = (v) => r2(clamp(v, -1, 1));
  Object.assign(A, {
    petty: C01(P.petty), restless: C01(P.restless),
    trash: C01(P.trash), humor: C01(P.humor), respect: C01(P.respect), serious: C11(P.serious), chatty: C01(P.chatty), hype: C01(P.hype), erratic: C01(P.erratic),
    ego: C11(P.ego), temper: C01(P.temper), expressive: C01(P.expressive), selfBelief: C11(P.selfBelief),
    spanglish: r2(local ? clamp(0.25 + R() * 0.7 - (family === 'stoic' ? 0.2 : 0), 0, 1) : 0), age,
  });
  // how they like to play follows who they are
  Object.assign(A, {
    flair: C01(0.15 + 0.4 * Math.max(0, P.ego) + 0.35 * Math.max(0, -P.serious) + 0.25 * P.hype + gauss() * 0.1),
    risk: C11(0.2 * P.ego + 0.4 * P.erratic + 0.4 * Math.max(0, -P.serious) - 0.2 * (P.serious) + gauss() * 0.15),
    aggression: C11(0.3 * P.temper + 0.2 * P.ego + 0.2 * (P.serious) - 0.2 + gauss() * 0.2),
    tempo: C11(gauss() * 0.35 + (age >= 45 ? -0.35 : 0) + (age < 16 ? 0.2 : 0)),
    dribbleHeight: C11((level === 'scrub' || level === 'rec' ? 0.35 : -0.1) + gauss() * 0.25),
    dunkTendency: C11(0.3 * Math.max(0, P.ego) + 0.3 * (A.vertical - 55) / 30 + gauss() * 0.2),
    dunkFlash: C11(0.5 * P.hype + 0.4 * Math.max(0, -P.serious) + 0.3 * Math.max(0, P.ego) - 0.4 + gauss() * 0.2),
    dirty: C11(-0.35 + 0.5 * (1 - P.respect) + 0.25 * P.temper + gauss() * 0.12),
    physicality: C11(0.4 * P.temper + 0.3 * (A.strength - 55) / 30 - 0.1 + gauss() * 0.15),
    gamble: C11(0.5 * P.erratic + 0.4 * Math.max(0, -P.serious) + 0.5 * (55 - A.discipline) / 40 + gauss() * 0.15),
    defPressure: C11(0.4 * P.serious + 0.3 * P.temper - 0.2 + gauss() * 0.2),
    blockStyle: C11(0.4 * Math.max(0, P.ego) + 0.3 * P.temper - 0.1 + gauss() * 0.2),
  });

  // the name
  let first = female ? pick(FEMALE) : pick(MALE);
  let name;
  const roll = R();
  const nickBy = () => {
    if (age >= 50) return `Old Man ${first}`;
    if (age < 15) return R() < 0.5 ? `Lil ${first}` : `Young ${first}`;
    if (H >= 77 || build === 'big') return `Big ${first}`;
    if (build === 'heavy' && local && R() < 0.5) return R() < 0.5 ? 'Gordo' : `Big ${first}`;
    if (build === 'lean' && local && R() < 0.4) return 'Flaco';
    if (focus !== 'allround' && SOLO[focus] && R() < 0.5) return pick(SOLO[focus]);
    return local ? pick(MIAMI_NICK) : `${first}`;
  };
  if (roll < 0.42) name = nickBy();
  else if (roll < 0.7) name = `${first} from ${local ? pick(HOODS) : pick(FROM_AWAY)}`;
  else name = first;
  if (level === 'pro') name = R() < 0.5 ? `"${first}"` : `${first} (hoodie up)`;

  const prof = { id: `stranger-${seed}`, name, notes: 'a random stranger (src/athlete/stranger.js)', attrs: A,
    bio: { seed, first, age, female, local, level, levelLabel: L.label, focus, build, family, heightIn: Math.round(H) } };
  prof.warnings = validate(prof);
  return prof;
}

// the one-line intro: "47, old head, rec player, good sport, talks a lot"
export function strangerVibe(prof) {
  const b = prof.bio, A = prof.attrs, bits = [];
  bits.push(`${b.age}`);
  if (b.age >= 45) bits.push('old head'); else if (b.age < 15) bits.push('kid'); else if (b.age < 18) bits.push('high schooler');
  bits.push(b.levelLabel);
  const fam = { fair: 'good sport', regular: '', hype: 'loud', joker: 'jokester', trash: 'trash talker', stoic: 'quiet', tryhard: 'tryhard', hothead: 'short fuse', goof: 'not serious', shy: 'nervous', wildcard: 'wildcard', clueless: 'clueless' }[b.family];
  if (fam) bits.push(fam);
  if (A.chatty > 0.75 && b.family !== 'trash') bits.push('talks a lot');
  if (!b.local) bits.push('not from here');
  return bits.join(', ');
}
