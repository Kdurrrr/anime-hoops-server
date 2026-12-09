// A person's basketball PATHWAY: how far organized basketball took them and where they are now. This is
// the first thing rolled for anyone who comes to play; everything else (gifts, body, skills, the label
// people would give them) follows from it with WIDE overlap - the pathway sets a centre, never a
// ceiling or a floor. Hidden gems (no organized ball, lots of talent) and washed former players come
// out of the spreads and the rust, not out of special cases.
//
// Rates come from research (docs/POPULATION.md): ~540k boys play high school basketball; ~3.6% of them
// play NCAA (D1 1.0%, D2 1.0%, D3 1.5%); ~1.1% of NCAA players are drafted; five-stars are the top
// ~25 of a class, national lists rank ~100-150. At a public court almost everyone is casual, rec, a
// regular or a former high school player; the rest is rarer and rarer. The weights below are the
// LIVELY default (rare people boosted well above real life but still rare); settings.js has the
// rarity dial (realistic / lively / jackpot) and the per-setting tilts.
//
// Fields:
//   group    street | hs | college | former | pro           (settings.js tilts by group)
//   rarity   common | uncommon | rare | veryRare | legendary (the rarity dial scales by class)
//   ages     weight per age band, in AGE_BANDS order: 14-15 16-17 18-19 20-25 26-29 30-39 40-49 50+
//   target   the outcome anchor row (config/anchors.js) that sets the skill centre on the rating scale
//   sd       spread of skill around that centre (individuals differ a lot inside every pathway)
//   ath      athletic centre and spread (rating scale; 60 = the gray baseline)
//   iq       basketball IQ centre and spread
//   size     height selection, in standard deviations above the age/sex median
//   style    -1 coached / organized ... +1 pure street (handles and flair up, defense and discipline down)
//   years    years playing [min, max]
//   peak     highest organized level; current: what they're doing now
//   fame     hoops / streetball reach (config/fame.js scopes)
export const PATHWAYS = {
  // ---------------------------------------------------------------- never organized (or barely)
  beginner: { label: 'beginner', group: 'street', rarity: 'common', ages: [10, 6, 5, 5, 4, 4, 3, 3], target: 'beginner', sd: 8, ath: [32, 12], iq: [14, 8], size: 0, style: 0, years: [0, 1], peak: 'none', current: 'none' },
  casual: { label: 'casual player', group: 'street', rarity: 'common', ages: [20, 16, 16, 16, 17, 18, 22, 24], target: 'casual', sd: 10, ath: [34, 11], iq: [22, 8], size: 0.1, style: 0.2, years: [1, 8], peak: 'none', current: 'casual' },
  developing: { label: 'developing player', group: 'street', rarity: 'common', ages: [14, 9, 4, 0, 0, 0, 0, 0], target: 'developing', sd: 11, ath: [37, 11], iq: [25, 8], size: 0.2, style: 0.3, years: [1, 5], peak: 'none', current: 'grinding' },
  rec: { label: 'rec player', group: 'street', rarity: 'common', ages: [6, 8, 12, 14, 16, 18, 22, 22], target: 'rec', sd: 10, ath: [35, 10], iq: [30, 8], size: 0.2, style: 0, years: [2, 15], peak: 'rec', current: 'rec' },
  expRec: { label: 'experienced rec player', group: 'street', rarity: 'common', ages: [0, 0, 2, 6, 8, 10, 12, 14], target: 'expRec', sd: 10, ath: [35, 10], iq: [37, 8], size: 0.2, style: -0.1, years: [8, 30], peak: 'rec', current: 'rec' },
  regular: { label: 'court regular', group: 'street', rarity: 'common', ages: [3, 5, 7, 10, 11, 12, 14, 16], target: 'regular', sd: 11, ath: [38, 11], iq: [38, 8], size: 0.3, style: 0.6, years: [4, 35], peak: 'none', current: 'street' },
  compLocal: { label: 'competitive local player', group: 'street', rarity: 'uncommon', ages: [1, 3, 5, 7, 8, 6, 4, 2], target: 'compLocal', sd: 8, ath: [43, 10], iq: [42, 7], size: 0.5, style: 0.4, years: [6, 30], peak: 'varsity', current: 'street', fame: { streetball: 1 } },
  streetballer: { label: 'streetball player', group: 'street', rarity: 'uncommon', ages: [0.5, 1.5, 2, 3, 3.5, 2.5, 1, 0.3], target: 'streetballer', sd: 9, ath: [47, 10], iq: [44, 8], size: 0.4, style: 1, years: [6, 30], peak: 'none', current: 'street', fame: { streetball: 2 } },
  // ---------------------------------------------------------------- high school, playing now
  jv: { label: 'JV player', group: 'hs', rarity: 'common', ages: [20, 10, 0.5, 0, 0, 0, 0, 0], target: 'jv', sd: 9, ath: [36, 10], iq: [27, 8], size: 0.4, style: -0.5, years: [2, 6], peak: 'jv', current: 'hs', team: 'jv', role: 'any' },
  varsityRole: { label: 'varsity player', group: 'hs', rarity: 'common', ages: [6, 13, 4, 0, 0, 0, 0, 0], target: 'varsityRole', sd: 8, ath: [41, 9], iq: [34, 7], size: 0.7, style: -0.6, years: [3, 8], peak: 'varsity', current: 'hs', team: 'varsity', role: 'rotation' },
  varsityStarter: { label: 'varsity starter', group: 'hs', rarity: 'uncommon', ages: [2, 8, 3, 0, 0, 0, 0, 0], target: 'varsityStarter', sd: 8, ath: [45, 9], iq: [38, 7], size: 0.9, style: -0.6, years: [4, 10], peak: 'varsity', current: 'hs', team: 'varsity', role: 'starter' },
  varsityStandout: { label: 'varsity standout', group: 'hs', rarity: 'rare', ages: [0.6, 3, 1.2, 0, 0, 0, 0, 0], target: 'varsityStandout', sd: 8, ath: [49, 8], iq: [42, 7], size: 1.1, style: -0.5, years: [5, 11], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 2 } },
  localProspect: { label: 'local prospect', group: 'hs', rarity: 'rare', ages: [0.5, 1.3, 0.5, 0, 0, 0, 0, 0], target: 'localProspect', sd: 8, ath: [53, 8], iq: [44, 7], size: 1.3, style: -0.5, years: [5, 11], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 2 }, prospect: { area: [4, 30], state: [80, 400], national: [900, 4000] } },
  topAreaProspect: { label: 'top prospect in the area', group: 'hs', rarity: 'veryRare', ages: [0.3, 0.6, 0.3, 0, 0, 0, 0, 0], target: 'topAreaProspect', sd: 6, ath: [58, 7], iq: [47, 6], size: 1.6, style: -0.5, years: [6, 12], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 3 }, prospect: { area: [1, 3], state: [10, 80], national: [150, 900] } },
  regionalProspect: { label: 'regional prospect', group: 'hs', rarity: 'rare', ages: [0.15, 0.45, 0.15, 0, 0, 0, 0, 0], target: 'regionalProspect', sd: 7, ath: [56, 8], iq: [46, 7], size: 1.5, style: -0.5, years: [5, 12], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 3 }, prospect: { area: [2, 12], state: [40, 150], national: [500, 2000] } },
  stateProspect: { label: 'state-level prospect', group: 'hs', rarity: 'veryRare', ages: [0.08, 0.22, 0.08, 0, 0, 0, 0, 0], target: 'stateProspect', sd: 6, ath: [59, 7], iq: [48, 6], size: 1.7, style: -0.5, years: [6, 12], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 4 }, prospect: { area: [1, 5], state: [1, 40], national: [201, 600] } },
  collegeRecruit: { label: 'college recruit', group: 'hs', rarity: 'rare', ages: [0, 0.4, 0.45, 0, 0, 0, 0, 0], target: 'collegeRecruit', sd: 7, ath: [55, 8], iq: [46, 7], size: 1.5, style: -0.6, years: [6, 12], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 3 }, prospect: { area: [2, 15], state: [30, 250], national: [300, 1500], committed: true } },
  national200: { label: 'top-200 national prospect', group: 'hs', rarity: 'legendary', ages: [0.1, 0.25, 0.1, 0, 0, 0, 0, 0], target: 'national200', sd: 6, ath: [63, 7], iq: [50, 6], size: 2.0, style: -0.5, years: [7, 13], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 5 }, prospect: { area: [1, 2], state: [1, 15], national: [26, 200] } },
  eliteNational: { label: 'elite national prospect', group: 'hs', rarity: 'legendary', ages: [0.02, 0.05, 0.02, 0, 0, 0, 0, 0], target: 'eliteNational', sd: 6, ath: [68, 6], iq: [53, 6], size: 2.3, style: -0.5, years: [8, 13], peak: 'varsity', current: 'hs', team: 'varsity', role: 'star', fame: { hoops: 6 }, prospect: { area: [1, 1], state: [1, 3], national: [1, 25] } },
  // ---------------------------------------------------------------- college, playing now
  juco: { label: 'junior college player', group: 'college', rarity: 'uncommon', ages: [0, 0, 2, 1.5, 0, 0, 0, 0], target: 'juco', sd: 8, ath: [50, 8], iq: [43, 6], size: 1.6, style: -0.4, years: [7, 14], peak: 'juco', current: 'college', college: 'juco', fame: { hoops: 2 } },
  naia: { label: 'NAIA player', group: 'college', rarity: 'uncommon', ages: [0, 0, 0.8, 0.8, 0, 0, 0, 0], target: 'naia', sd: 8, ath: [49, 8], iq: [44, 6], size: 1.6, style: -0.6, years: [7, 14], peak: 'naia', current: 'college', college: 'naia', fame: { hoops: 2 } },
  d3: { label: 'Division III player', group: 'college', rarity: 'uncommon', ages: [0, 0, 1.5, 1.6, 0, 0, 0, 0], target: 'd3', sd: 9, ath: [46, 8], iq: [46, 6], size: 1.5, style: -0.8, years: [7, 14], peak: 'd3', current: 'college', college: 'd3', fame: { hoops: 2 } },
  d2: { label: 'Division II player', group: 'college', rarity: 'rare', ages: [0, 0, 1, 1.1, 0, 0, 0, 0], target: 'd2', sd: 9, ath: [52, 8], iq: [48, 6], size: 1.9, style: -0.7, years: [8, 15], peak: 'd2', current: 'college', college: 'd2', fame: { hoops: 3 } },
  d1: { label: 'Division I player', group: 'college', rarity: 'rare', ages: [0, 0, 0.6, 1.2, 0, 0, 0, 0], target: 'd1', sd: 9, ath: [59, 7], iq: [51, 6], size: 2.4, style: -0.7, years: [9, 16], peak: 'd1', current: 'college', college: 'd1', fame: { hoops: 3 } },
  // ---------------------------------------------------------------- former players (rust grows with the years)
  formerHS: { label: 'former high school player', group: 'former', rarity: 'common', ages: [0, 0, 18, 14, 14, 14, 14, 12], target: 'formerHS', sd: 10, ath: [39, 10], iq: [37, 8], size: 0.6, style: -0.2, years: [4, 30], peak: 'varsity', current: 'rec', former: true },
  formerCollege: { label: 'former college player', group: 'former', rarity: 'uncommon', ages: [0, 0, 0, 2.5, 5, 6, 6, 5], target: 'formerCollege', sd: 8, ath: [45, 9], iq: [50, 7], size: 1.8, style: -0.6, years: [8, 40], peak: 'college', current: 'rec', former: true, fame: { hoops: 1 } },
  formerPro: { label: 'former pro', group: 'former', rarity: 'rare', ages: [0, 0, 0, 0, 0.05, 0.6, 0.7, 0.5], target: 'formerPro', sd: 7, ath: [46, 9], iq: [57, 6], size: 2.2, style: -0.5, years: [15, 45], peak: 'pro', current: 'retired', former: true, fame: { hoops: 3 } },
  // ---------------------------------------------------------------- pros (off-season, visiting, or between contracts)
  semiPro: { label: 'semi-pro player', group: 'pro', rarity: 'uncommon', ages: [0, 0, 0, 0.6, 0.9, 0.5, 0, 0], target: 'semiPro', sd: 8, ath: [52, 8], iq: [50, 6], size: 1.8, style: -0.2, years: [10, 20], peak: 'semipro', current: 'pro', fame: { hoops: 2 } },
  overseasPro: { label: 'overseas pro', group: 'pro', rarity: 'rare', ages: [0, 0, 0, 0.25, 0.4, 0.2, 0, 0], target: 'overseasPro', sd: 7, ath: [57, 7], iq: [55, 6], size: 2.4, style: -0.5, years: [12, 22], peak: 'overseas', current: 'pro', fame: { hoops: 3 } },
  gLeague: { label: 'G League player', group: 'pro', rarity: 'veryRare', ages: [0, 0, 0, 0.05, 0.04, 0, 0, 0], target: 'gLeague', sd: 7, ath: [63, 6], iq: [56, 6], size: 2.7, style: -0.5, years: [12, 20], peak: 'gleague', current: 'pro', fame: { hoops: 4 } },
  nba: { label: 'NBA player', group: 'pro', rarity: 'legendary', ages: [0, 0, 0, 0.1, 0.1, 0.04, 0, 0], target: 'nba', sd: 8, ath: [68, 7], iq: [60, 6], size: 2.9, style: -0.4, years: [12, 22], peak: 'nba', current: 'pro', fame: { hoops: 7 } },
};
export const PATHWAY_KEYS = Object.keys(PATHWAYS);

// a former college player's level (who they played for decides the centre before the rust)
export const FORMER_COLLEGE_LEVELS = { juco: { w: 26, target: 'juco' }, naia: { w: 12, target: 'naia' }, d3: { w: 28, target: 'd3' }, d2: { w: 18, target: 'd2' }, d1: { w: 16, target: 'd1' } };
// a former pro's level
export const FORMER_PRO_LEVELS = { semipro: { w: 45, target: 'semiPro' }, overseas: { w: 45, target: 'overseasPro' }, nba: { w: 10, target: 'nba' } };
