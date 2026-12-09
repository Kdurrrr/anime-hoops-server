// Athletic backgrounds: where a body's conditioning comes from. A background is a STARTING profile for the
// physical and conditioning attributes (never basketball skill): a profile names one with
// `background: 'soccer'` and every attribute it sets itself still wins, so a background is a foundation,
// not a cage (a soccer player who also lifts, a sprinter with a big engine). 60 = an average NBA player
// on every scale, so the NBA background is the schema defaults plus experience.
//
// The shapes follow what is known in broad strokes (reference points, not measurements of anyone):
//   - team-sport players (soccer, basketball) combine a good aerobic base with repeated-sprint ability;
//     soccer players typically run more and further, basketball players jump, cut and collide more
//   - distance runners: the best sustainable pace and economy, a small sprint reserve, little power
//   - sprinters: top speed and acceleration, a big immediate store, poor sustained capacity
//   - strength athletes: force and power, ordinary engines, heavier bodies to carry
//   - untrained people: everything low, with wide individual variation (generated people add their own)
// Every number is provisional (the official statistics index will replace them).

export const BACKGROUNDS = {
  nba: { label: 'NBA player', attrs: { experience: 70, energyIQ: 64, sportFitness: 66 } },
  college: { label: 'Division I college athlete', attrs: { cardio: 60, sprintEndurance: 62, repeatSprint: 60, sportFitness: 58, experience: 42, energyIQ: 46, pacing: 48, efficiency: 56, recovery: 64 } },
  soccer: { label: 'soccer player', attrs: {
    cardio: 86, sprintEndurance: 74, repeatSprint: 86, muscularEndurance: 74, repeatJump: 46, efficiency: 74, sportFitness: 26, recovery: 80, longRecovery: 72, conditioning: 84,
    energyIQ: 70, pacing: 66, experience: 22, speed: 68, accel: 68, agility: 66, vertical: 44, strength: 46, explosiveness: 58, weightLb: 172 } },
  distance: { label: 'distance runner', attrs: {
    cardio: 97, sprintEndurance: 46, repeatSprint: 58, muscularEndurance: 82, repeatJump: 36, efficiency: 88, sportFitness: 22, recovery: 74, longRecovery: 86, conditioning: 90,
    energyIQ: 76, pacing: 82, experience: 12, speed: 42, accel: 36, explosiveness: 28, vertical: 30, strength: 28, lateral: 40, weightLb: 150 } },
  sprinter: { label: 'sprinter', attrs: {
    cardio: 44, sprintEndurance: 66, repeatSprint: 48, muscularEndurance: 50, repeatJump: 62, efficiency: 62, sportFitness: 28, recovery: 50, longRecovery: 52, conditioning: 50,
    energyIQ: 52, pacing: 50, experience: 15, speed: 94, accel: 94, explosiveness: 92, vertical: 72, strength: 64, weightLb: 182 } },
  strength: { label: 'weightlifter / strength athlete', attrs: {
    cardio: 30, sprintEndurance: 46, repeatSprint: 30, muscularEndurance: 52, repeatJump: 40, efficiency: 40, sportFitness: 24, recovery: 42, longRecovery: 55, conditioning: 34,
    energyIQ: 48, pacing: 52, experience: 12, strength: 95, explosiveness: 72, speed: 44, accel: 52, vertical: 52, agility: 40, weightLb: 250 } },
  hooper: { label: 'pickup regular (plays most days)', attrs: {
    cardio: 50, sprintEndurance: 50, repeatSprint: 50, muscularEndurance: 48, repeatJump: 48, efficiency: 50, sportFitness: 56, recovery: 50, longRecovery: 48, conditioning: 50,
    energyIQ: 52, pacing: 50, experience: 50 } },
  casual: { label: 'casual player (now and then)', attrs: {
    cardio: 36, sprintEndurance: 40, repeatSprint: 36, muscularEndurance: 38, repeatJump: 38, efficiency: 40, sportFitness: 32, recovery: 40, longRecovery: 40, conditioning: 36,
    energyIQ: 38, pacing: 42, experience: 28 } },
  untrained: { label: 'untrained', attrs: {
    cardio: 20, sprintEndurance: 28, repeatSprint: 22, muscularEndurance: 26, repeatJump: 26, efficiency: 28, sportFitness: 14, recovery: 28, longRecovery: 30, conditioning: 20,
    energyIQ: 28, pacing: 34, experience: 6, fatigueTolerance: 34, speed: 38, accel: 38, vertical: 34, explosiveness: 36 } },
};

// the profile's own attributes over its background's (unknown backgrounds change nothing)
export function withBackground(raw = {}) {
  const bg = raw.background && BACKGROUNDS[raw.background];
  return bg ? { ...bg.attrs, ...raw } : raw;
}
