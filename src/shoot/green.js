// The shot meter's green window (meter-01, 2K-style): how far either side of this release's ideal moment a
// jumper you time yourself can be let go and still be a green. Never a constant: it is decided by
// the shooter, the shot and the moment.
//   - the skill for this kind of shot: a 60 shooter's window is about +-24 ms (three frames wide at 60 fps),
//     a 99's about +-46 ms (five or six frames), a 40's about +-15 ms (two)
//   - how much harder THIS release is than the shooter's own open set shot from a comfortable spot - the
//     technique (a fade, a turnaround), moving, turning, off balance, rushed, the weak hand, off a move, tired
//     legs, an arm hit - read from the same release model as the miss (shoot/accuracy.js), so the meter and
//     the miss always agree
//   - the contest, on top and squared: a smothered shot has next to no window
//   - past the shooter's range it closes (and a heave, or a shot that can't reach, has none: controller.js)
// A green is a boost (controller.js): the release error shrinks to `boost` of the shooter's own - it usually goes
// in, and can still miss or be blocked. A release outside the window costs nothing: the shooter's own odds.
import { releaseSigma } from './accuracy.js';
import { CAL } from './calibration.js';
import { shotFatigue } from '../athlete/condition.js';

export const GREEN = {
  lo: 0.006, hi: 0.04, pow: 1.6,     // window half-width (s) = lo + hi * skill^pow (meter-02: a green is a boost, not a make - the window is a touch more forgiving)
  hard: 1.5,                          // / (how much harder this release is) ^ hard
  contest: 1.6,                       // / (1 + contest * coverage score) ^ 2
  rangeOut: 0.32,                     // closes over this much past the comfortable range (fraction of it)
  boost: 0.5,                         // a green's release error, as a share of the shooter's own (1 sigma)
};

const REF = { vAlong: 0, vLat: 0, yawRate: 0, inst: 0, tRel: 1, tPref: 1, rush: 0, weak: false, afterMove: false, reachOver: 0, contest: 0, armHit: 0 };

// st: the release state (controller.js releaseState) - its timing is left out (that's what the window is for)
export function greenWindow(p, plan, st) {
  const sh = p.d.shot, cat = plan.cat || 'mid';
  if (cat === 'layup' || plan.family) return 0;
  const skill = Math.max(0, sh.skill[cat] ?? sh.skill.mid ?? 0.6);
  let w = GREEN.lo + GREEN.hi * Math.pow(skill, GREEN.pow);
  // this release, timing and contest aside, against the shooter's own open set shot from a comfortable spot
  const now = releaseSigma(p, plan, { ...st, tRel: st.tPref, contest: 0 });
  const ref = releaseSigma(p, { cat, tech: 'set' }, { ...REF, D: Math.min(st.D, sh.range * CAL.range.from) });
  let hard = (now.s / ref.s + now.a / ref.a + now.side / ref.side) / 3;
  // (tired: the release model takes it out of both - here it counts)
  const fat = shotFatigue(p, cat, st.D);
  if (fat) hard *= fat.mul;
  w /= Math.pow(Math.max(1, hard), GREEN.hard);
  // the contest (controller.js: CONTEST_K x the coverage score)
  if (st.contest > 0) w /= Math.pow(1 + GREEN.contest * (st.contest / 1.2), 2);
  // past the comfortable range it closes
  const x = st.D / sh.range, from = CAL.range.from + 0.2;
  if (x > from) w *= Math.max(0, 1 - (x - from) / GREEN.rangeOut);
  if (st.armHit) w *= 0.2;
  return Math.max(0, w);
}

// the meter's word for a release dt seconds from the ideal moment (negative: early), given its green window
export function gradeRelease(dt, win) {
  const a = Math.abs(dt), late = dt > 0;
  if (a <= win) return 'excellent';
  if (a <= Math.max(0.05, win * 2.5)) return late ? 'slightlyLate' : 'slightlyEarly';
  return late ? 'veryLate' : 'veryEarly';
}
export const GRADE_TEXT = { excellent: 'EXCELLENT', slightlyEarly: 'SLIGHTLY EARLY', slightlyLate: 'SLIGHTLY LATE', veryEarly: 'VERY EARLY', veryLate: 'VERY LATE' };
