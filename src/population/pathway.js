// Age, then the basketball pathway, then its history: years playing, how long since they last played
// organized ball (rust), where they played (fictional schools / colleges), and for high schoolers the
// prospect side - local / area / state / national rank, stars, offers, commitment, potential.
import { AGE_BANDS, BAND_KEYS, bandOf } from './config/ages.js';
import { PATHWAYS, FORMER_COLLEGE_LEVELS, FORMER_PRO_LEVELS } from './config/pathways.js';
import { RARITY, SETTINGS, DEFAULT_SETTING, DEFAULT_RARITY } from './config/settings.js';
import { SCHOOLS, COLLEGES, PRO } from './config/names.js';
import { clamp } from './rng.js';

export function settingOf(ctx = {}) { return SETTINGS[ctx.setting] || SETTINGS[DEFAULT_SETTING]; }
export function rarityOf(ctx = {}) { return RARITY[ctx.rarity] || RARITY[DEFAULT_RARITY]; }

export function bandWeights(ctx = {}) {
  const S = settingOf(ctx), o = {};
  for (const k of BAND_KEYS) o[k] = AGE_BANDS[k].w * (S.age?.[k] ?? 1);
  return o;
}
export function rollAge(r, band) {
  const B = AGE_BANDS[band], u = B.skew ? Math.pow(r.R(), B.skew) : r.R();
  return Math.min(B.max, B.min + Math.floor(u * (B.max - B.min + 1)));
}
// the weight of each pathway for someone of this age band, here, at this rarity
export function pathwayWeights(band, ctx = {}) {
  const S = settingOf(ctx), Rr = rarityOf(ctx), bi = BAND_KEYS.indexOf(band), o = {};
  for (const [k, P] of Object.entries(PATHWAYS)) {
    const w = (P.ages[bi] || 0) * (Rr[P.rarity] ?? 1) * (S.group?.[P.group] ?? 1) * (S.path?.[k] ?? 1) * (S.rarityBoost?.[P.rarity] ?? 1);
    if (w > 0 && !(ctx.exclude || []).includes(k)) o[k] = w;
  }
  return o;
}

const GRADE = ['freshman', 'sophomore', 'junior', 'senior'];
const stars = (nat) => (nat == null ? 0 : nat <= 25 ? 5 : nat <= 150 ? 4 : nat <= 500 ? 3 : nat <= 1500 ? 2 : 0);

// the history of a pathway for a person of this age
export function historyOf(r, key, age, gifts) {
  const P = PATHWAYS[key], H = { key, peak: P.peak, current: P.current, target: P.target, style: P.style ?? 0, years: 0, yearsSince: 0, former: !!P.former };
  const [y0, y1] = P.years || [0, 5];
  H.years = Math.max(0, Math.min(age - 5, Math.round(y0 + r.R() * (y1 - y0))));
  if (key === 'beginner') H.years = r.R() < 0.4 ? 0 : 1;
  // high school: school, team, role, grade
  if (P.group === 'hs') {
    const grade = clamp(age - 14, 0, 3);
    H.school = r.pick(SCHOOLS).name; H.team = P.team; H.role = P.role === 'any' ? r.pick(['bench', 'rotation', 'starter']) : P.role;
    H.grade = GRADE[grade]; H.classYear = 4 - grade;          // (years until graduation)
  }
  // a former high school player: when they stopped, what they were
  if (key === 'formerHS') { H.peak = r.R() < 0.62 ? 'varsity' : 'jv'; H.yearsSince = Math.max(0, age - 18); H.school = r.pick(SCHOOLS).name; }
  // college now: level and school (fictional)
  if (P.college) { H.college = P.college; H.school = r.pick(COLLEGES[P.college]); H.grade = ['freshman', 'sophomore', 'junior', 'senior', 'senior'][clamp(age - 18, 0, 4)]; if (P.college === 'd1') H.major = r.R() < 0.3 ? 'high' : r.R() < 0.6 ? 'mid' : 'low'; }
  // former college: which level, how long ago
  if (key === 'formerCollege') { const lv = r.wpick(FORMER_COLLEGE_LEVELS); H.peakCollege = lv; H.target = FORMER_COLLEGE_LEVELS[lv].target; H.school = r.pick(COLLEGES[lv]); H.yearsSince = Math.max(0, age - (21 + r.int(0, 2))); }
  // former pro: which level, how long ago
  if (key === 'formerPro') { const lv = r.wpick(FORMER_PRO_LEVELS); H.peakPro = lv; H.target = FORMER_PRO_LEVELS[lv].target; H.yearsSince = Math.max(0, age - (30 + r.int(0, 5))); if (lv === 'overseas') H.where = r.pick(PRO.overseas); }
  if (key === 'overseasPro') H.where = r.pick(PRO.overseas);
  if (key === 'semiPro') H.where = r.pick(PRO.semipro);
  // rec / street people who once played on a team (most adults at the court did a little)
  if (P.group === 'street' && age >= 19 && r.R() < 0.25) { H.peak = r.R() < 0.5 ? 'jv' : 'ms'; H.yearsSince = Math.max(0, age - 17); }
  // potential: how much better they could get (gifts + youth), for anyone still developing
  if (age <= 22) H.potential = Math.round(clamp(40 + 14 * (gifts.athletic * 0.45 + gifts.feel * 0.35 + gifts.size * 0.2) + (22 - age) * 1.2 + (P.group === 'hs' ? 6 : 0), 5, 99));
  return H;
}

// prospect ranks for high schoolers whose pathway carries them (local / area / state / national)
export function prospectOf(r, key, H) {
  const P = PATHWAYS[key]; if (!P.prospect && P.group !== 'hs') return null;
  const pr = { team: H.team, role: H.role, school: H.school, grade: H.grade };
  const span = (a) => (a ? Math.round(a[0] + Math.pow(r.R(), 1.3) * (a[1] - a[0])) : null);
  if (P.prospect) {
    pr.area = span(P.prospect.area); pr.state = span(P.prospect.state); pr.national = span(P.prospect.national);
    pr.stars = stars(pr.national);
    pr.offers = pr.stars >= 5 ? r.int(18, 32) : pr.stars === 4 ? r.int(8, 24) : pr.stars === 3 ? r.int(3, 12) : pr.state <= 150 ? r.int(1, 6) : r.int(0, 3);
    const committedP = P.prospect.committed ? 1 : H.grade === 'senior' ? 0.6 : H.grade === 'junior' ? 0.2 : 0.04;
    if (pr.offers > 0 && r.R() < committedP) {
      const lv = pr.stars >= 3 ? 'd1' : pr.state <= 120 ? r.pick(['d1', 'd2']) : r.pick(['d2', 'd3', 'juco', 'naia']);
      pr.committed = { level: lv, school: r.pick(COLLEGES[lv]) };
    }
  }
  return pr;
}
