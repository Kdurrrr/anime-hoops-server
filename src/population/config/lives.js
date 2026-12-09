// Life situations: why someone is at the court, when they can be there, who they come with and how
// likely they are to want to play. Rolled independently of skill (given their pathway's constraints):
// a dad after work can be a former D1 player, an unemployed regular can be terrible or the best player
// in the park, a tourist can be anyone.
//
// schedule windows: { days: 'weekday' | 'weekend' | 'any', from, to (hours, 24h), p (relative pull) };
// `school: true` windows only apply on school days, `summer: true` only in the summer / off-season.
// companions: solo | friends | teammates | kids | partner | crew (weights)
export const SITUATIONS = {
  hsStudent: { label: 'high school student', ages: [14, 18], pathways: ['hs', 'street'], schedule: [{ days: 'weekday', from: 15, to: 20, p: 1, school: true }, { days: 'weekday', from: 10, to: 20, p: 1, summer: true }, { days: 'weekend', from: 9, to: 20, p: 1.2 }], companions: { solo: 3, friends: 5, teammates: 2 }, play: 0.92, stay: [60, 180] },
  collegeStudent: { label: 'college student', ages: [18, 24], schedule: [{ days: 'any', from: 11, to: 22, p: 1 }], companions: { solo: 4, friends: 5 }, play: 0.85, stay: [45, 150] },
  collegeAthlete: { label: 'college athlete home / in the off-season', ages: [18, 23], pathways: ['college'], schedule: [{ days: 'any', from: 9, to: 12, p: 0.6 }, { days: 'any', from: 16, to: 21, p: 1 }], companions: { solo: 4, teammates: 4, friends: 3 }, play: 0.95, stay: [45, 120] },
  working: { label: 'works a day job', ages: [20, 64], schedule: [{ days: 'weekday', from: 17.5, to: 21, p: 1 }, { days: 'weekend', from: 8, to: 19, p: 1.1 }], companions: { solo: 5, friends: 4, partner: 1 }, play: 0.85, stay: [40, 120] },
  shiftWorker: { label: 'works shifts', ages: [19, 60], schedule: [{ days: 'any', from: 9, to: 22, p: 0.8 }], companions: { solo: 6, friends: 3 }, play: 0.85, stay: [30, 90] },
  remote: { label: 'works from home', ages: [24, 50], schedule: [{ days: 'weekday', from: 12, to: 14, p: 0.8 }, { days: 'any', from: 17, to: 21, p: 1 }], companions: { solo: 7, friends: 2 }, play: 0.85, stay: [30, 90] },
  parent: { label: 'parent', ages: [27, 58], schedule: [{ days: 'weekday', from: 17, to: 20, p: 1.2 }, { days: 'weekend', from: 8, to: 12, p: 1.1 }, { days: 'weekend', from: 16, to: 19, p: 0.8 }], companions: { kids: 6, solo: 3, friends: 1 }, play: 0.7, stay: [30, 90] },
  unemployed: { label: 'between jobs / always at the court', ages: [18, 50], schedule: [{ days: 'any', from: 10, to: 22, p: 1.6 }], companions: { solo: 5, friends: 5 }, play: 0.95, stay: [120, 480] },
  retired: { label: 'retired', ages: [55, 75], schedule: [{ days: 'any', from: 7, to: 11, p: 1 }, { days: 'any', from: 16, to: 19, p: 0.6 }], companions: { solo: 5, friends: 4 }, play: 0.6, stay: [40, 120] },
  tourist: { label: 'visiting Miami', ages: [16, 60], schedule: [{ days: 'any', from: 9, to: 19, p: 1 }], companions: { friends: 5, solo: 3, partner: 2, kids: 1 }, play: 0.6, stay: [20, 70], visitor: true },
  creator: { label: 'makes basketball videos', ages: [18, 36], schedule: [{ days: 'any', from: 14, to: 21, p: 1 }], companions: { crew: 8, friends: 2 }, play: 0.95, stay: [40, 100] },
  proOffseason: { label: 'pro, in the off-season', ages: [20, 38], pathways: ['pro'], schedule: [{ days: 'any', from: 8, to: 11, p: 0.8, summer: true }, { days: 'any', from: 17, to: 21, p: 1 }], companions: { solo: 4, friends: 4, crew: 1 }, play: 0.95, stay: [30, 90] },
};
// which situations each age band draws from (weights); pathways can force one (hs -> hsStudent ...)
export const SITUATION_BY_BAND = {
  '14-15': { hsStudent: 1 },
  '16-17': { hsStudent: 1 },
  '18-19': { hsStudent: 3, collegeStudent: 4, working: 3, unemployed: 2, tourist: 1, shiftWorker: 2 },
  '20-25': { collegeStudent: 5, working: 8, shiftWorker: 4, unemployed: 4, remote: 1, tourist: 2, creator: 0.6, parent: 0.6 },
  '26-29': { working: 10, shiftWorker: 3, unemployed: 3, remote: 3, parent: 3, tourist: 2, creator: 0.5 },
  '30-39': { working: 10, shiftWorker: 3, unemployed: 2, remote: 3, parent: 8, tourist: 2, creator: 0.2 },
  '40-49': { working: 10, shiftWorker: 2, unemployed: 1.5, remote: 2, parent: 8, tourist: 2 },
  '50+': { working: 6, retired: 8, parent: 2, unemployed: 1, tourist: 2 },
};
// how often they're at the court at all (sessions per week, for the persistent area's schedules)
export const SESSIONS_PER_WEEK = { beginner: 1, casual: 1.2, developing: 4, rec: 1.6, expRec: 2, regular: 4.5, compLocal: 3, streetballer: 4, jv: 2, varsityRole: 2, varsityStarter: 2.5, varsityStandout: 2.5, formerHS: 1.2, formerCollege: 1.5, formerPro: 1.2 };
// fitness (0..1): how in-shape they are now (active people, athletes in season, and the rest)
export const CONDITIONING = { athlete: [0.75, 0.12], active: [0.6, 0.15], casual: [0.45, 0.18], idle: [0.3, 0.15] };
