// The talent ladder: what people would CALL someone. It is derived from a finished person (pathway,
// prospect ranks, how good they actually turned out, how much they play) - display and reputation only,
// never an input to their ratings. Rules are checked in order and the first one that fits wins, so a new
// classification is one more row. `ladder` orders them for reports (a rough "how far up", not a rating).
//
// P (what a rule sees): { path, age, ovr, years, team, role, prospect: { area, state, national, committed,
// offers }, college, peakCollege, former, sessions }
const P_HS = (P) => P.team != null;
export const TIERS = [
  { key: 'nba', label: 'NBA player', group: 'pro', ladder: 28, when: (P) => P.path === 'nba' },
  { key: 'pro', label: 'professional player', group: 'pro', ladder: 27, when: (P) => P.path === 'gLeague' || P.path === 'overseasPro' },
  { key: 'semiPro', label: 'semi-pro player', group: 'pro', ladder: 25, when: (P) => P.path === 'semiPro' },
  { key: 'formerPro', label: 'former pro', group: 'former', ladder: 26, when: (P) => P.path === 'formerPro' },
  { key: 'd1', label: 'Division I athlete', group: 'college', ladder: 24, when: (P) => P.college === 'd1' },
  { key: 'd2', label: 'Division II athlete', group: 'college', ladder: 23, when: (P) => P.college === 'd2' },
  { key: 'd3', label: 'Division III athlete', group: 'college', ladder: 22, when: (P) => P.college === 'd3' },
  { key: 'juco', label: 'junior college athlete', group: 'college', ladder: 22, when: (P) => P.college === 'juco' },
  { key: 'naia', label: 'NAIA athlete', group: 'college', ladder: 22, when: (P) => P.college === 'naia' },
  { key: 'formerCollege', label: 'former college athlete', group: 'former', ladder: 21, when: (P) => P.path === 'formerCollege' },
  { key: 'eliteNational', label: 'elite national prospect', group: 'hs', ladder: 20, when: (P) => P_HS(P) && P.prospect?.national <= 25 },
  { key: 'top200', label: 'top-200 high school player', group: 'hs', ladder: 19, when: (P) => P_HS(P) && P.prospect?.national <= 200 },
  { key: 'topAreaProspect', label: 'the top prospect in the area', group: 'hs', ladder: 18.5, when: (P) => P_HS(P) && P.prospect?.area === 1 },
  { key: 'nationalRanked', label: 'nationally ranked prospect', group: 'hs', ladder: 18, when: (P) => P_HS(P) && P.prospect?.national <= 500 },
  { key: 'collegeRecruit', label: 'college recruit', group: 'hs', ladder: 17, when: (P) => P_HS(P) && (P.prospect?.committed || (P.prospect?.offers || 0) >= 2) },
  { key: 'stateProspect', label: 'state-level prospect', group: 'hs', ladder: 16, when: (P) => P_HS(P) && P.prospect?.state <= 60 },
  { key: 'regionalProspect', label: 'regional prospect', group: 'hs', ladder: 14, when: (P) => P_HS(P) && P.prospect?.state <= 150 },
  { key: 'localProspect', label: 'local high school prospect', group: 'hs', ladder: 13, when: (P) => P_HS(P) && P.prospect?.area <= 30 },
  { key: 'varsityStandout', label: 'varsity standout', group: 'hs', ladder: 12, when: (P) => P.team === 'varsity' && P.role === 'star' },
  { key: 'varsityStarter', label: 'varsity starter', group: 'hs', ladder: 11, when: (P) => P.team === 'varsity' && P.role === 'starter' },
  { key: 'varsity', label: 'varsity player', group: 'hs', ladder: 10, when: (P) => P.team === 'varsity' },
  { key: 'jv', label: 'junior varsity player', group: 'hs', ladder: 9, when: (P) => P.team === 'jv' },
  // everybody without a team: how good they actually are and how much they play decides it
  { key: 'strongStreetballer', label: 'strong streetball player', group: 'street', ladder: 8, when: (P) => P.ovr >= 43 },
  { key: 'competitiveLocal', label: 'competitive local player', group: 'street', ladder: 7, when: (P) => P.ovr >= 36 },
  { key: 'courtRegular', label: 'local court regular', group: 'street', ladder: 6, when: (P) => P.sessions >= 3.5 && P.ovr >= 24 },
  { key: 'experiencedRec', label: 'experienced recreational player', group: 'street', ladder: 5, when: (P) => P.years >= 8 && P.age >= 20 && P.ovr >= 26 },
  { key: 'recreational', label: 'recreational player', group: 'street', ladder: 4, when: (P) => P.ovr >= 22 },
  { key: 'developing', label: 'developing player', group: 'street', ladder: 3, when: (P) => P.age <= 19 && P.sessions >= 3 },
  { key: 'casual', label: 'casual player', group: 'street', ladder: 2, when: (P) => P.ovr >= 14 },
  { key: 'newcomer', label: 'newcomer', group: 'street', ladder: 1, when: (P) => P.years < 1 },
  { key: 'beginner', label: 'complete beginner', group: 'street', ladder: 0, when: () => true },
];
export const TIER_KEYS = TIERS.map((t) => t.key);
