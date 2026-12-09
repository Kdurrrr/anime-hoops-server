// Life situation: why they're at the court, when they can be, who they come with, how likely they are
// to want to play, how in-shape they are. Never ability: given the pathway's constraints (a high
// schooler is a student, a current college player is a college athlete, a pro is in the off-season),
// the situation is rolled from the age band and the setting.
import { SITUATIONS, SITUATION_BY_BAND, SESSIONS_PER_WEEK, CONDITIONING } from './config/lives.js';
import { PATHWAYS } from './config/pathways.js';
import { bandOf } from './config/ages.js';
import { clamp, r2 } from './rng.js';

export function lifeOf(r, { age, pathway, setting, force = null, resident = false }) {
  const P = PATHWAYS[pathway];
  let situation = force;
  if (!situation) {
    if (P.group === 'hs' || age <= 17) situation = 'hsStudent';
    else if (P.group === 'college') situation = 'collegeAthlete';
    else if (P.group === 'pro' && pathway !== 'semiPro') situation = 'proOffseason';
    else {
      const w = { ...(SITUATION_BY_BAND[bandOf(age)] || { working: 1 }) };
      for (const k of Object.keys(w)) { const S = SITUATIONS[k]; if (age < S.ages[0] || age > S.ages[1] || (resident && S.visitor)) w[k] = 0; else w[k] *= setting?.situation?.[k] ?? 1; }
      situation = r.wpick(w) || 'working';
    }
  }
  const S = SITUATIONS[situation];
  const companions = r.wpick(S.companions);
  const sessions = (SESSIONS_PER_WEEK[pathway] ?? 2) * (situation === 'unemployed' ? 1.8 : situation === 'tourist' ? 0.3 : 1) * (0.6 + 0.8 * r.R());
  const condKind = P.group === 'hs' || P.group === 'college' || P.group === 'pro' ? 'athlete' : sessions >= 3 ? 'active' : sessions >= 1.3 ? 'casual' : 'idle';
  const [cm, cs] = CONDITIONING[condKind];
  const conditioning = r2(clamp(cm + cs * r.gauss() - (age > 40 ? (age - 40) * 0.006 : 0), 0.05, 1));
  const kids = companions === 'kids' ? r.int(1, 3) : 0;
  return { situation, label: S.label, schedule: S.schedule, companions, kids, sessions: r2(sessions), play: S.play, stay: S.stay, visitor: !!S.visitor, conditioning };
}
