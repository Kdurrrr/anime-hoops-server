// Rosters, positions, roles and tendencies (nba-01, spec 05 sections 4-5).
//   ability    what a player CAN do: the athlete's attributes -> capabilities (athlete/*), unchanged
//   tendency   what they're INCLINED to do: profile.attrs.tendencies (0..1 each), and for anything a profile
//              doesn't say, read from what they're good at (players tend to do what they do well)
//   role       what they do FOR THE TEAM: read from abilities and size (several at once: a passing big is a
//              screener and a playmaker), re-read whenever the lineup changes (team/tactics.js)
// A team is data: a name, a look, a coach (pace, schemes) and 10+ player profiles with positions. The generic
// teams below are built from the reference athlete (every rating 60 = an average NBA player) with each player's
// own differences; real teams come from researched data (team/real/*.js).
import { mulberry32 } from '../ai/rng.js';

export const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'];
const cl = (x) => Math.max(0, Math.min(1, x));

// how a position usually differs from the average NBA player (a starting point; every player adds their own)
export const ARCH = {
  PG: { heightIn: 75, weightLb: 192, speed: 72, accel: 74, agility: 70, ballHandle: 80, highSpeedHandling: 78, dribbleSpeed: 74, weakHand: 70, offIQ: 70, passAccuracy: 78, passVision: 78, passCreativity: 70, shotThree: 66, pullUp: 70, catchShoot: 64, onBallD: 62, steal: 64, rebound: 42, boxOut: 44, interiorD: 40, block: 34, strength: 45, vertical: 60 },
  SG: { heightIn: 77, weightLb: 205, speed: 68, accel: 68, ballHandle: 66, shotThree: 72, shotMid: 70, catchShoot: 76, pullUp: 66, offIQ: 62, passVision: 58, onBallD: 63, perimeterD: 64, steal: 60, rebound: 46, block: 40, strength: 52 },
  SF: { heightIn: 79, weightLb: 222, speed: 64, accel: 64, ballHandle: 60, shotThree: 62, shotMid: 62, layup: 66, onBallD: 64, perimeterD: 64, rebound: 56, strength: 60, block: 48, vertical: 62 },
  PF: { heightIn: 81, weightLb: 240, speed: 56, accel: 56, agility: 52, strength: 72, shotThree: 50, shotClose: 66, layup: 64, rebound: 70, boxOut: 70, interiorD: 66, postD: 66, block: 58, ballHandle: 48, screenSet: 70, offRebound: 66 },
  C: { heightIn: 84, weightLb: 255, speed: 48, accel: 48, agility: 44, strength: 80, rebound: 78, boxOut: 76, block: 74, interiorD: 76, postD: 74, shotThree: 30, shotMid: 46, shotClose: 62, layup: 64, dunk: 70, ballHandle: 38, highSpeedHandling: 32, screenSet: 76, offRebound: 74, offIQ: 56, perimeterD: 42, onBallD: 48 },
};
// a player built from the archetype, the team's flavour and their own seeded differences
function makePlayer(id, name, pos, num, { tweak = {}, level = 0, rng, flavor = {} } = {}) {
  const A = { ...ARCH[pos] };
  for (const k of Object.keys(A)) if (typeof A[k] === 'number' && !/In$|Lb$/.test(k)) A[k] = Math.round(Math.max(5, Math.min(99, A[k] + level + (rng() - 0.5) * 10 + (flavor[k] || 0))));
  A.heightIn = Math.round(A.heightIn + (rng() - 0.5) * 3); A.weightLb = Math.round(A.weightLb + (rng() - 0.5) * 18);
  Object.assign(A, tweak);
  return { id, name, pos, num, attrs: A };
}

// Two generic NBA-level teams with different identities (for the foundation's tests and spectating): a
// perimeter team that spaces the floor and moves the ball, and a bigger, physical team that pounds the paint.
export function genericTeams(seed = 2016) {
  const rng = mulberry32(seed >>> 0);
  const mk = (tid, names, flavor, coach, look) => ({
    id: tid, name: names.team, look, coach,
    players: [
      makePlayer(`${tid}-1`, names.p[0], 'PG', 1, { rng, flavor }), makePlayer(`${tid}-2`, names.p[1], 'SG', 2, { rng, flavor }), makePlayer(`${tid}-3`, names.p[2], 'SF', 3, { rng, flavor }),
      makePlayer(`${tid}-4`, names.p[3], 'PF', 4, { rng, flavor }), makePlayer(`${tid}-5`, names.p[4], 'C', 5, { rng, flavor }),
      makePlayer(`${tid}-6`, names.p[5], 'PG', 6, { rng, flavor, level: -6 }), makePlayer(`${tid}-7`, names.p[6], 'SG', 7, { rng, flavor, level: -5 }), makePlayer(`${tid}-8`, names.p[7], 'SF', 8, { rng, flavor, level: -6 }),
      makePlayer(`${tid}-9`, names.p[8], 'PF', 9, { rng, flavor, level: -6 }), makePlayer(`${tid}-10`, names.p[9], 'C', 10, { rng, flavor, level: -7 }),
    ],
  });
  return [
    mk('waves', { team: 'Beach Waves', p: ['Ortiz', 'Vance', 'Holt', 'Reyes', 'Okafor', 'Lin', 'Marsh', 'Dube', 'Kerr', 'Ivey'] }, { shotThree: 6, catchShoot: 6, passVision: 5, offIQ: 3, strength: -4 }, { pace: 1.06, threes: 0.7, ballMove: 0.8, patience: 1.05, defense: 'man', help: 0.6, crash: 0.35, pnrD: 'switch' }, { tint: '#2a7fd4', tintK: 0.45 }),
    mk('reef', { team: 'Reef Bulls', p: ['Banks', 'Coles', 'Mason', 'Grant', 'Mbeki', 'Pryor', 'Steele', 'Hale', 'Odom', 'Rhee'] }, { strength: 6, rebound: 6, interiorD: 5, layup: 4, shotThree: -6, heightIn: 0 }, { pace: 0.96, threes: 0.35, ballMove: 0.5, patience: 0.95, defense: 'man', help: 0.55, crash: 0.7, pnrD: 'drop' }, { tint: '#d4552a', tintK: 0.45 }),
  ];
}

// ---- what a player is for, read from the athlete's capabilities (p.d)
export function readRoles(p, pos) {
  const d = p.d, sk = d.shot?.skill || {}, T = d.team || {}, D = d.def || {};
  const H = d.H || 6.5;
  const r = {
    handler: cl(0.5 * (d.handle ?? 0.6) + 0.3 * (T.vision ?? 0.6) + 0.2 * (d.off?.iq ?? 0.6)),
    playmaker: cl(0.55 * (T.vision ?? 0.6) + 0.25 * (T.passAcc ?? 0.6) + 0.2 * (d.off?.iq ?? 0.6)),
    shooter: cl(0.6 * (sk.three ?? 0.6) + 0.4 * (T.catchShoot ?? 0.6)),
    slasher: cl(0.4 * (sk.close ?? 0.6) + 0.3 * Math.min(1, (d.runSpeed ?? 20) / 24) + 0.3 * (d.handle ?? 0.6)),
    big: cl((H - 6.4) / 0.8),
    screener: cl(0.5 * (T.screen ?? 0.6) + 0.5 * cl((H - 6.3) / 0.9)),
    rebounder: cl(0.5 * (d.reb?.read ?? 0.6) + 0.5 * cl((H - 6.2) / 1.0)),
    rimProtector: cl(0.5 * (D.block ?? 0.6) + 0.5 * cl((H - 6.5) / 0.8)),
    stopper: cl(0.6 * (D.contain ?? 0.6) + 0.4 * (D.steal ?? 0.6)),
  };
  const names = [];
  if (r.handler > 0.68) names.push(r.playmaker > 0.7 ? 'floor general' : 'primary ball handler');
  else if (r.handler > 0.6) names.push('secondary ball handler');
  if (r.shooter > 0.68) names.push(r.big > 0.5 ? 'stretch big' : 'spot-up shooter');
  if (r.slasher > 0.66 && r.big < 0.5) names.push('slasher');
  if (r.big > 0.6 && r.screener > 0.6) names.push('pick-and-roll screener');
  if (r.big > 0.6 && r.shooter < 0.5) names.push('rim runner');
  if (r.rimProtector > 0.68) names.push('rim protector');
  if (r.rebounder > 0.68) names.push('rebounder');
  if (r.stopper > 0.66 && r.big < 0.5) names.push('perimeter stopper');
  if (r.playmaker > 0.68 && r.big > 0.6) names.push('passing big');
  return { pos, ...r, names };
}

// ---- tendencies: given in the profile, else read from abilities (0..1)
export function readTendencies(p, roles) {
  const g = p.d.tend || {}, R = roles;
  const def = {
    three: cl(0.15 + 0.9 * (R.shooter - 0.35)), mid: cl(0.25 + 0.5 * ((p.d.shot?.skill?.mid ?? 0.6) - 0.4)), rim: cl(0.3 + 0.6 * R.slasher + 0.3 * R.big),
    drive: cl(0.2 + 0.8 * (R.slasher - 0.3)), iso: cl(0.1 + 0.5 * (R.handler - 0.5)), post: cl(0.05 + 0.6 * (R.big - 0.4)),
    pass: cl(0.35 + 0.6 * (R.playmaker - 0.45)), pnr: cl(R.handler > 0.6 ? 0.3 + 0.6 * (R.handler - 0.6) : 0.2 + 0.6 * R.screener * R.big),
    cut: cl(0.2 + 0.5 * R.slasher - 0.2 * R.big), crash: cl(0.1 + 0.7 * R.rebounder * R.big), transition: cl(0.3 + 0.5 * Math.min(1, (p.d.runSpeed ?? 20) / 24) - 0.3 * R.big),
    // how much of the offense goes through him (a real team gives it from its numbers: team/real.js)
    usage: cl(0.15 + 0.3 * R.handler + 0.25 * R.slasher + 0.2 * R.shooter),
  };
  // (a profile's empty entries - null in docs/player-template.json - keep the default read from his abilities)
  return { ...def, ...Object.fromEntries(Object.entries(g).filter(([, v]) => typeof v === 'number')) };
}
