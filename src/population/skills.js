// Every rating of a person, individually. A rating = its domain CENTRE (from the pathway's outcome anchor,
// through the shot table: anchors.js) + the person's general feel and the z of that skill family (a
// great shooter can be a bad handler) + per-rating noise + skill focus (made mean-zero so the anchors
// stay the medians) + street / coached style + age + sex + rust + conditioning. Athletic ratings come
// from the pathway's athletic centre and the athletic gift, shaped by age, maturity, build and fitness.
import { SCHEMA } from '../athlete/schema.js';
import { PATHWAYS } from './config/pathways.js';
import { DOMAIN_OF, OWN_DOMAIN, Z_FAMILY, FEEL_SHARE, RATING_NOISE, ATH_NOISE, FOCUS, STYLE_K, AGE, SEX, RUST, CONDITION, REACTION, JUMP } from './config/skills.js';
import { BUILDS, MATURITY } from './config/bodies.js';
import { centresOf } from './anchors.js';
import { clamp } from './rng.js';

const RATINGS = Object.entries(SCHEMA).filter(([, d]) => d.kind === 'rating').map(([id, d]) => ({ id, g: d.group }));
const off = (k, id, g) => (k?.[id] || 0) + (k?.[g] || 0);
// the focus offsets averaged over the focus mix (subtracted, so a level's median stays its anchor)
const FOCUS_MEAN = (() => {
  const o = {}; let W = 0;
  for (const F of Object.values(FOCUS)) W += F.w;
  for (const { id, g } of RATINGS) { let s = 0; for (const F of Object.values(FOCUS)) s += F.w * off(F.k, id, g); o[id] = s / W; }
  return o;
})();

// X: { pathway, H (history), age, sex, gifts, body, focus, family (FAMILIES entry), traits, conditioning, zH }
export function ratingsOf(r, X) {
  const P = PATHWAYS[X.pathway], C = centresOf(X.H.target || P.target), sd = P.sd;
  const A = {}, age = X.age;
  const kidK = Math.max(0, AGE.kidFrom - age), oldK = Math.max(0, age - AGE.oldFrom), pastPrime = Math.max(0, age - AGE.primeEnd);
  const teen = Math.max(0, 17 - age);
  const hsLag = P.group === 'hs' ? teen * AGE.hsSkillPerYear : teen * 1.2;
  const z = { zShoot: r.gauss(), zFinish: r.gauss(), zHandle: r.gauss(), zDef: r.gauss(), zReb: r.gauss() };
  const Fk = FOCUS[X.focus]?.k || {}, sexK = X.sex === 'f' ? SEX.female : null;
  const style = X.H.style ?? 0, ys = X.H.former ? X.H.yearsSince || 0 : 0;
  const fade = clamp((18 - age) / 4, 0, 1), M = MATURITY[X.body.maturity] || MATURITY.ontime;
  const Bk = BUILDS[X.body.build]?.k || {}, cond = (X.conditioning - 0.5) * 2;
  const G = X.gifts, zH = X.zH || 0;
  const expIq = age >= AGE.iqFrom ? Math.min(AGE.iqMax, (age - AGE.iqFrom) * AGE.iqPerYear) : -AGE.kidIq * teen;
  const rust = (g) => (RUST[g] ? -Math.min(RUST[g][1], RUST[g][0] * ys) : 0);
  // (minus what this person's focus would add on average: the pathway median stays on its anchor)
  const fexp = (id, g) => { if (!X.focusP) return FOCUS_MEAN[id] || 0; let s = 0; for (const [f, p] of Object.entries(X.focusP)) s += p * off(FOCUS[f].k, id, g); return s; };
  const fo = (id, g) => off(Fk, id, g) - fexp(id, g);
  for (const { id, g } of RATINGS) {
    const dom = OWN_DOMAIN[id] || DOMAIN_OF[g] || 'skill';
    let v;
    if (dom === 'ath') {
      const ag = AGE.athletic[id] || [0, 0, 0];
      const ac = JUMP.ids.includes(id) ? JUMP.k * P.ath[0] + JUMP.b : P.ath[0];
      v = ac + P.ath[1] * 0.8 * G.athletic + ATH_NOISE * r.gauss()
        - ag[0] * kidK - ag[1] * oldK - ag[2] * pastPrime
        - (id === 'strength' ? Math.max(0, age - AGE.strengthOld) * 0.5 : 0) - (id === 'balance' ? Math.max(0, age - AGE.balanceOld) * 0.5 : 0)
        + (Bk[id] || 0) + (id === 'strength' ? M.strength * fade : 0) + (id === 'speed' || id === 'accel' ? M.speed * fade : 0)
        + (CONDITION[id] || 0) * cond + (sexK ? (sexK[id] ?? sexK.athletic ?? 0) : 0) + fo(id, g);
    } else if (dom === 'iq') {
      v = P.iq[0] + P.iq[1] * (0.75 * G.iq + 0.25 * r.gauss()) + expIq + (X.family.iq || 0) + style * (STYLE_K[id] || 0) + fo(id, g) + rust('defense') * 0.3;
    } else if (dom === 'composure') {
      v = (P.iq[0] + C.skill) / 2 + 5 * G.iq + (X.family.comp || 0) + (age >= 40 ? AGE.composureOld : 0) - teen * 2 + 5 * r.gauss();
    } else if (dom === 'motor') {
      v = C.skill + 7 * G.motor + 8 * ((X.traits.serious ?? 0.3) - 0.3) + 4 * r.gauss() + fo(id, g);
    } else {
      let c = dom === 'shoot' ? C.shoot : dom === 'three' ? C.three : dom === 'mid' ? C.mid : dom === 'close' ? C.close : dom === 'finish' ? C.finish : C.skill;
      if (dom === 'dunk') c = C.finish * 0.5 + ((A.vertical ?? 50) + (A.explosiveness ?? 50)) / 4 - 6;
      const zf = z[Z_FAMILY[g]] ?? 0;   // (three / mid / close all hang off the shooting family)
      v = c + sd * (FEEL_SHARE * G.feel + (1 - FEEL_SHARE) * zf) + RATING_NOISE * r.gauss() - hsLag
        + style * (STYLE_K[id] ?? STYLE_K[g] ?? 0) + rust(g) + fo(id, g) + (sexK ? (sexK[id] ?? sexK[g] ?? 0) : 0);
      // size helps on the glass and at the rim (taller for their age = more rebounds and blocks)
      if (id === 'rebound' || id === 'boxOut' || id === 'block' || id === 'interiorD') v += 3 * clamp(zH, -2, 3);
      if (id === 'weakHand' || id === 'finishWeak') v -= 10;
    }
    A[id] = Math.round(clamp(v, 3, 99));
  }
  const athAvg = (A.speed + A.accel + A.explosiveness + A.vertical + A.agility) / 5;
  A.reactionMs = Math.round(clamp(REACTION.base + REACTION.perAth * (athAvg - 50) + REACTION.kid * teen + REACTION.old * Math.max(0, age - 40) + REACTION.sd * r.gauss(), 140, 400));
  return A;
}

// one number for reports, labels, boards and choices (never fed back into play): skills weighted for 1v1
const OVR_W = { shoot: ['shotThree', 'shotMid', 'shotClose', 'pullUp'], finish: ['layup', 'floater', 'aerial'], handle: ['ballHandle', 'protection', 'prof_crossover', 'combo'], def: ['onBallD', 'steal', 'block', 'contest', 'defIQ'], reb: ['rebound', 'boxOut'], ath: ['speed', 'accel', 'explosiveness', 'vertical', 'lateral', 'strength'] };
const OVR_K = { shoot: 0.24, finish: 0.16, handle: 0.16, def: 0.16, reb: 0.06, ath: 0.22 };
export function ovrOf(A) {
  let s = 0;
  for (const [k, ids] of Object.entries(OVR_W)) s += OVR_K[k] * ids.reduce((a, id) => a + (A[id] ?? 60), 0) / ids.length;
  return Math.round(s * 10) / 10;
}
