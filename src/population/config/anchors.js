// OUTCOME ANCHORS: what the MEDIAN person of each level makes, open and set, on this court (NBA
// three-point line for everyone). The rating scale was calibrated in the shooting overhaul so that 60
// (the gray baseline) shoots like an average NBA player: layup ~93%, 15 ft ~48%, open three ~38%. So
// "60 = an average NBA player" is the scale for every skill, and each level's centre is found by
// running these targets backwards through the measured shot table (config/shot-table.js, made by
// T.shotCurve from the real shot physics) - never typed in as ratings, so the two can't drift apart.
//
// Real-world reference points (in-game percentages, adjusted to open looks at the NBA line): NBA ~36-38%
// from three, D1 ~34% (shorter line), high school ~30% (much shorter line), rec players far lower;
// free throws NBA ~78%, D1 ~70%, high school ~62%. Percentages are open, stationary, uncontested.
//   open3  set three at the top / wings        set15  15 ft set shot
//   close8 8 ft touch shot                      layup  open layup
export const ANCHORS = {
  beginner: { open3: 6, set15: 11, close8: 22, layup: 58, note: 'can barely get it to the rim from deep (6% is the floor of the shot physics: open threes by sheer luck)' },
  casual: { open3: 8, set15: 19, close8: 32, layup: 70 },
  developing: { open3: 11, set15: 23, close8: 36, layup: 77, note: 'a kid who plays every day' },
  rec: { open3: 13, set15: 26, close8: 39, layup: 80 },
  expRec: { open3: 17, set15: 30, close8: 43, layup: 83 },
  regular: { open3: 18, set15: 31, close8: 44, layup: 84 },
  compLocal: { open3: 22, set15: 35, close8: 48, layup: 87 },
  streetballer: { open3: 25, set15: 37, close8: 51, layup: 88 },
  jv: { open3: 11, set15: 24, close8: 37, layup: 76 },
  varsityRole: { open3: 15, set15: 28, close8: 41, layup: 81 },
  varsityStarter: { open3: 20, set15: 33, close8: 46, layup: 86 },
  varsityStandout: { open3: 24, set15: 37, close8: 50, layup: 88 },
  localProspect: { open3: 26, set15: 39, close8: 52, layup: 89 },
  regionalProspect: { open3: 28, set15: 40, close8: 54, layup: 90 },
  collegeRecruit: { open3: 27, set15: 40, close8: 53, layup: 90 },
  topAreaProspect: { open3: 30, set15: 42, close8: 56, layup: 91 },
  stateProspect: { open3: 31, set15: 43, close8: 57, layup: 91 },
  national200: { open3: 33, set15: 44, close8: 59, layup: 92 },
  eliteNational: { open3: 36, set15: 47, close8: 62, layup: 93 },
  juco: { open3: 26, set15: 39, close8: 52, layup: 89 },
  naia: { open3: 26, set15: 39, close8: 52, layup: 89 },
  d3: { open3: 26, set15: 39, close8: 52, layup: 89 },
  d2: { open3: 27, set15: 40, close8: 53, layup: 90 },
  d1: { open3: 31, set15: 43, close8: 57, layup: 92 },
  formerHS: { open3: 15, set15: 28, close8: 41, layup: 81 },
  formerCollege: { open3: 25, set15: 38, close8: 51, layup: 89, note: 'before rust; the level they played sets the real centre' },
  formerPro: { open3: 33, set15: 45, close8: 59, layup: 93, note: 'before rust' },
  semiPro: { open3: 28, set15: 40, close8: 54, layup: 90 },
  overseasPro: { open3: 33, set15: 44, close8: 59, layup: 92 },
  gLeague: { open3: 35, set15: 46, close8: 61, layup: 93 },
  nba: { open3: 38, set15: 48, close8: 65, layup: 93, note: 'the calibration anchor: the gray all-60 baseline' },
  you: { open3: 21, set15: 34, close8: 47, layup: 86, note: 'your default player: a solid local hooper (varsity starter / competitive local)' },
};
