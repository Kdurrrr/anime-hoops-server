// How consistent THIS release is: the size (1 sigma) of the athlete's error on each release axis,
// built from capabilities (p.d.shot) and what the body is physically doing at the release. Every
// contribution is named, so the debug overlay can say WHY a shot was hard. This is the only place
// accuracy is decided, and it is applied once (release.js); the ball's flight does the rest.
import { CAL, curve3 } from './calibration.js';
import { shotFatigue } from '../athlete/condition.js';

export function releaseSigma(p, plan, st) {
  const sh = p.d.shot, cat = plan.cat, B = CAL.base[cat] || CAL.base.mid;
  const skill = sh.skill[cat] ?? sh.skill.mid;
  let s = curve3(B.s, skill), a = curve3(B.a, skill), side = curve3(B.side, skill);
  // finishes also have a PLACEMENT error: how precisely the hand puts the ball where it wants it
  // (at the rim an angle error barely matters; where the ball is laid up does)
  let place = B.place ? curve3(B.place, skill) : 0;
  let biasS = 0, biasSide = 0;
  const causes = [`${cat} skill ${(skill * 99).toFixed(0)}`];
  const all = (name, k) => { if (!(Math.abs(k - 1) > 0.02)) return; s *= k; a *= k; side *= k; place *= k; causes.push(`${name} x${k.toFixed(2)}`); };

  // the technique itself (a fade, a turnaround, a reverse... each has its own proficiency), on top of
  // how hard that technique is for anybody
  const T = sh.tech[plan.tech] || sh.tech.set;
  all(plan.tech, T.sig * (CAL.techBase[plan.tech] ?? 1));
  if (plan.wrongFoot) all('wrong foot', sh.wrongFoot * CAL.wrongFoot);
  if (st.reachOver > 0.05) all('stretched out', 1 + CAL.reach * st.reachOver);
  // distance against the athlete's comfortable range: harder to control, and it tends to come up short
  const x = st.D / sh.range;
  if (x > CAL.range.from) {
    const o = x - CAL.range.from, k = 1 + CAL.range.k * o * o;
    s *= k; biasS -= CAL.range.short * o * o * 4;
    causes.push(`range ${(x * 100).toFixed(0)}% x${k.toFixed(2)}`);
  }
  // the body is moving: the shooter has to take that out of the push (compensation skill)
  const unc = 1 - sh.comp * 0.85;
  if (Math.abs(st.vAlong) > 0.5) {
    s += CAL.motion.along * Math.abs(st.vAlong) * unc;
    biasS += CAL.motion.alongBias * st.vAlong * unc;
    causes.push(`${st.vAlong < 0 ? 'fading' : 'drifting in'} ${Math.abs(st.vAlong).toFixed(1)} ft/s`);
  }
  if (Math.abs(st.vLat) > 0.5) {
    side += CAL.motion.lat * Math.abs(st.vLat) * unc;
    biasSide += CAL.motion.latBias * st.vLat * unc;
    causes.push(`drifting sideways ${Math.abs(st.vLat).toFixed(1)} ft/s`);
  }
  // still turning the shoulders when it leaves the hand
  if (Math.abs(st.yawRate) > 0.4) {
    const k = Math.abs(st.yawRate) * (1 - sh.balance * 0.5);
    side += CAL.turn * k; place *= 1 + 0.07 * k;
    causes.push(`turning ${Math.abs(st.yawRate).toFixed(1)} rad/s`);
  }
  // off balance
  if (st.inst > 0.05) all('off balance', 1 + CAL.balance * st.inst * (1 - sh.balance * 0.6));
  // released away from the moment this athlete likes (rushed up, or hanging into the descent)
  const dtp = Math.abs(st.tRel - st.tPref);
  if (dtp > 0.03) { a += CAL.timing.a * dtp; s += CAL.timing.s * dtp; causes.push(`timing ${st.tRel > st.tPref ? 'late' : 'early'} ${(dtp * 1000).toFixed(0)}ms`); }
  // didn't get the full gather
  if (st.rush > 0.05) all('rushed', 1 + CAL.rush * st.rush);
  if (st.weak) all('weak hand', 1 + CAL.weak * (1 - (cat === 'layup' ? sh.weakFinish : p.d.weakHand)));
  if (st.afterMove) all('off the dribble move', sh.combo);
  if (plan.airStart) all('unplanned jump', CAL.air);
  // tired (athlete/condition.js): lower-body force first (and from deep), then rhythm and arms; scaled by
  // the shooter's consistency and fatigue tolerance (open shots stay makeable)
  const fat = shotFatigue(p, cat, st.D);
  if (fat) { all(fat.cause, fat.mul); biasS += fat.biasS; }
  // defensive contest: hook for the future defense phase (no defender, no penalty)
  if (st.contest) all('contest', 1 + st.contest);
  // a hand that hit the shooting arm (not the ball) on the way up: the release is knocked off line
  if (st.armHit) all('arm hit', 1 + Math.min(1.4, 0.07 * st.armHit));
  return { s, a, side, place, biasS, biasSide, causes };
}
