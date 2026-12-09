// Notable people: special encounters layered on top of the ordinary population. ALL FICTIONAL - no real
// players, teams, schools or creators; handles and channel names are generated. A notable is still a
// whole person with their own pathway and ratings: a content creator can be a monster or a guy who is
// famous for losing on camera; a local legend is an old head with a story; an NBA player is a real
// NBA-level athlete. The `chance` is per person who comes to play (before the setting's notable tilt).
//
//   pathways    which basketball pathways this kind of notable can have (weights)
//   fame        reach added in a domain (config/fame.js scopes)
//   entourage   who comes with them: a camera person, fans (min, max)
//   ages        age range
export const NOTABLES = {
  contentCreator: { label: 'basketball content creator', chance: 0.003, ages: [18, 34], pathways: { compLocal: 3, streetballer: 3, regular: 2, formerCollege: 2, rec: 1, casual: 0.6 }, fame: { social: [3, 6] }, entourage: { camera: 1, fans: [2, 7] }, situation: 'creator' },
  socialEntertainer: { label: 'social media entertainer', chance: 0.002, ages: [16, 32], pathways: { casual: 3, rec: 3, regular: 2, beginner: 1, compLocal: 1 }, fame: { social: [3, 6] }, entourage: { camera: 1, fans: [1, 5] }, situation: 'creator', note: 'famous for the bits, not the buckets' },
  streetballLegend: { label: 'streetball personality', chance: 0.0015, ages: [20, 40], pathways: { streetballer: 6, compLocal: 2 }, fame: { streetball: [3, 5], social: [1, 4] }, entourage: { camera: 0.4, fans: [2, 8] } },
  localLegend: { label: 'local legend', chance: 0.002, ages: [32, 60], pathways: { formerCollege: 4, formerPro: 2, regular: 2, expRec: 1 }, fame: { streetball: [2, 3], hoops: [2, 3] }, entourage: { camera: 0, fans: [0, 3] }, note: 'everybody here knows the story' },
  visitingCollege: { label: 'college player visiting', chance: 0.0015, ages: [18, 23], pathways: { d1: 3, d2: 2, d3: 1, juco: 1 }, fame: { hoops: [2, 4] }, entourage: { camera: 0, fans: [0, 2] }, situation: 'tourist' },
};
// handle pieces for generated (fictional) social names
export const HANDLE_BITS = { pre: ['', '', 'its', 'the', 'real', 'just'], post: ['hoops', 'buckets', 'getsbuckets', 'handles', 'ballin', 'tv', 'hoopz', 'mvp', 'dimes', 'onthecourt', 'runs', 'vlogs'] };
