// A person's body: height from age and sex (CDC medians and spreads), shifted by the basketball
// selection of their pathway and by their own size gift; teenagers also by maturity timing (early
// bloomers are taller and stronger now, late bloomers still have growing to do). Then a build, a
// weight from it, wingspan and leg length. Every number is individual - the medians only centre it.
import { HEIGHT, MATURITY, BUILDS, WINGSPAN, LEG_RATIO, LEFTY } from './config/bodies.js';
import { PATHWAYS } from './config/pathways.js';
import { clamp, r2 } from './rng.js';

export function heightNorm(sex, age) {
  const T = HEIGHT[sex === 'f' ? 'female' : 'male'];
  return T[age] || (age >= 20 ? T.adult : T[14]);
}
// kids who come along (5-13): height only, for the companions
export function kidHeight(r, sex, age) {
  const T = HEIGHT.kids[sex === 'f' ? 'female' : 'male'];
  return r2((T[age] || 50) + r.gauss() * HEIGHT.kids.sd);
}

export function bodyOf(r, { sex, age, pathway, gifts, focusHint = null, conditioning = 0.5 }) {
  const P = PATHWAYS[pathway] || {};
  const [med, sd] = heightNorm(sex, age);
  // maturity: only matters while still growing (fades from full at 14 to nothing at 18)
  const maturity = age <= 17 ? r.wpick(MATURITY) : 'ontime';
  const fade = clamp((18 - age) / 4, 0, 1);
  const z = gifts.size + (P.size ?? 0) + HEIGHT.everybody + MATURITY[maturity].h * fade;
  let H = med + sd * z;
  if (age > HEIGHT.shrinkAfter) H -= (age - HEIGHT.shrinkAfter) * 0.06;
  H = clamp(H, 56, 90);
  const growthLeft = age < 18 ? Math.max(0, heightNorm(sex, 20)[0] - med - MATURITY[maturity].h * fade * sd * 0.8) : 0;
  // build: tall people lean big more often; older and less active people heavier; gym bros 18-44
  const zH = (H - med) / sd;
  const w = {};
  for (const [k, B] of Object.entries(BUILDS)) {
    let x = B.w;
    if (B.ages && (age < B.ages[0] || age > B.ages[1])) x = 0;
    if (k === 'heavy') x *= (age > 35 ? 1.7 : 1) * (1.6 - conditioning);
    if (k === 'lean') x *= 0.7 + conditioning * 0.6;
    if (k === 'big') x = focusHint === 'big' ? 6 : zH > 1.6 ? 3 : 0;
    w[k] = x;
  }
  if (focusHint === 'big') { w.lean = 0; w.gymbro *= 0.5; }
  const build = r.wpick(w);
  const bmi = BUILDS[build].bmi + r.gauss() * 1.6 - (age < 15 ? 2.5 : age < 17 ? 1.2 : 0);
  const W = clamp((bmi * H * H) / 703, 90, 360);
  const span = clamp(H * (WINGSPAN.ratio + r.gauss() * WINGSPAN.sd + WINGSPAN.perSizeSD * Math.max(0, P.size ?? 0)), 50, 100);
  const legRatio = clamp(LEG_RATIO.mean + r.gauss() * LEG_RATIO.sd, 0.47, 0.57);
  return {
    heightIn: r2(H), weightLb: Math.round(W), wingspanIn: r2(span), legRatio: r2(legRatio), build, maturity, growthLeftIn: r2(growthLeft),
    heightPct: Math.round(100 * normCdf((H - med) / sd)), hand: r.R() < LEFTY ? 'L' : 'R',
  };
}

export function normCdf(x) {
  // Abramowitz-Stegun
  const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}
