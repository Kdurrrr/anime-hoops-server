// The persistent area: the Miami neighbourhood around the court, generated once from a seed and saved in
// the browser, so the same people come back - the regulars, the high school kids and their schools,
// the #1 prospect in the area. Visitors, tourists and notables are still generated fresh (not stored).
export const AREA = {
  version: 1,
  storageKey: 'bball.area.v1',
  schools: 8,                                   // fictional high schools around the court
  varsity: { size: [12, 15], mix: { varsityStarter: 5, varsityRole: 8, varsityStandout: 1.5 } },
  jv: { size: [10, 14] },
  // the area's prospect board, from the top (assigned to schools, then ranked by how good they really are)
  board: [
    { pathway: 'topAreaProspect', n: 1 },
    { pathway: 'stateProspect', n: 1 },
    { pathway: 'collegeRecruit', n: 3 },
    { pathway: 'regionalProspect', n: 3 },
    { pathway: 'localProspect', n: 18 },
  ],
  // once in a while the area has a true national name (Miami produces them)
  national: { chance: 0.35, pathway: 'national200', eliteChance: 0.15 },
  // court regulars: people who live around here and come back (pathway -> how many)
  regulars: { regular: 14, compLocal: 8, streetballer: 4, rec: 14, expRec: 8, casual: 10, formerHS: 10, formerCollege: 5, formerPro: 1, beginner: 4, developing: 6 },
  // friend groups among the regulars, families (a parent with kids who come along)
  friendGroups: 8, families: 6,
  // how often the next person is somebody from the area (vs a visitor), by setting
  localShare: { beach: 0.4, neighborhood: 0.65, college: 0.35, highschool: 0.55, famous: 0.3, forest: 0.15 },
  // prospects only come from the area's board (a visitor is never 'the #1 prospect in the area')
  visitorExclude: ['localProspect', 'topAreaProspect', 'regionalProspect', 'stateProspect', 'collegeRecruit'],
};
