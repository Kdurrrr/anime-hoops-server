// Setting presets: the same physical court, different kinds of places. Each preset tilts WHO shows up
// (age bands, pathway groups, single pathways, life situations, notables), how popular the court is
// (arrivals and spectators) and the house rules. Future courts / scenes plug in a preset of their own.
//
// The rarity dial scales whole rarity classes (pathways.js `rarity`) on top of everything:
//   realistic  close to real life: you will practically never see a top-200 recruit or a pro
//   lively     (default) rare people stay rare, but you can run into them
//   jackpot    for testing and for fun: the rare ones show up a lot
export const RARITY = {
  realistic: { common: 1, uncommon: 0.8, rare: 0.35, veryRare: 0.1, legendary: 0.02 },
  lively: { common: 1, uncommon: 1, rare: 1, veryRare: 1, legendary: 1 },
  jackpot: { common: 1, uncommon: 1.5, rare: 4, veryRare: 12, legendary: 40 },
};
export const DEFAULT_RARITY = 'lively';

export const SETTINGS = {
  beach: {
    label: 'South Beach court', popularity: 0.65,
    note: 'tourists, locals, regulars and whoever walks by: a little of everything',
    age: {}, group: {}, path: {},
    situation: { tourist: 4, creator: 1.5 },
    notables: 1, crowd: 1, rules: { winnersStay: true, makeItTakeIt: true },
  },
  neighborhood: {
    label: 'neighborhood park', popularity: 0.45,
    note: 'locals: kids, dads, regulars, old heads; few tourists, fewer stars',
    age: { '14-15': 1.5, '16-17': 1.3, '30-39': 1.2, '40-49': 1.4, '50+': 1.5 },
    group: { pro: 0.4, college: 0.6 }, path: { regular: 1.4, expRec: 1.3 },
    situation: { parent: 2.5, unemployed: 1.6, retired: 1.6, tourist: 0.08, creator: 0.5 },
    notables: 0.6, crowd: 0.7, kids: 2, rules: { winnersStay: true, makeItTakeIt: true },
  },
  college: {
    label: 'college-area court', popularity: 0.6,
    note: 'students, college players, former college players',
    age: { '14-15': 0.4, '16-17': 0.6, '18-19': 2.2, '20-25': 2.2, '40-49': 0.6, '50+': 0.4 },
    group: { college: 4, former: 1.2 }, path: { formerCollege: 1.5 },
    situation: { collegeStudent: 3, collegeAthlete: 3, parent: 0.4, retired: 0.3 },
    notables: 1, crowd: 0.9, rules: { winnersStay: true, makeItTakeIt: false },
  },
  highschool: {
    label: 'high-school-area court', popularity: 0.55,
    note: 'after school it fills with JV and varsity kids; the area prospects come through',
    age: { '14-15': 2.5, '16-17': 2.5, '18-19': 1.5, '30-39': 0.7, '40-49': 0.6, '50+': 0.5 },
    group: { hs: 2.5, pro: 0.5 }, path: {},
    situation: { hsStudent: 3, parent: 0.8 },
    notables: 0.8, crowd: 1, rules: { winnersStay: true, makeItTakeIt: true },
  },
  famous: {
    label: 'the famous run', popularity: 1,
    note: 'a court people travel to: hoopers, streetball names, college guys, the occasional pro, and a crowd',
    age: { '14-15': 0.5, '50+': 0.5 },
    group: { pro: 2, college: 2 }, path: { beginner: 0.25, casual: 0.4, developing: 0.6, compLocal: 2, streetballer: 3, formerPro: 2 },
    rarityBoost: { rare: 1.5, veryRare: 2.5, legendary: 4 },
    situation: { creator: 3, tourist: 1.5 },
    notables: 4, crowd: 2.2, rules: { winnersStay: true, makeItTakeIt: true, gate: 'reputation' },
  },
  forest: {
    label: 'the forgotten court', popularity: 0.07,
    note: 'an old stone court on a ridge trail: hikers pass, nobody comes for a run; now and then someone who knows it comes up to work alone',
    age: { '14-15': 0.35, '16-17': 0.5, '18-19': 0.8, '20-25': 1.1, '26-29': 1.2, '30-39': 1.2, '40-49': 1.25, '50+': 1.4 },
    group: { hs: 0.5, college: 0.65, pro: 0.6 }, path: { beginner: 1.3, casual: 1.4, regular: 0.6, streetballer: 0.6 },
    situation: { tourist: 2.5, remote: 1.5, retired: 1.5, hsStudent: 0.4, unemployed: 0.6, parent: 0.8, creator: 0.6 },
    notables: 0.4, crowd: 0.1, rules: { winnersStay: true, makeItTakeIt: true },
  },
};
export const SETTING_KEYS = Object.keys(SETTINGS);
export const DEFAULT_SETTING = 'beach';
