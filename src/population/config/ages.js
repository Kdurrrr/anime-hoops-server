// Who comes to the court, by age. PLAYERS start at 14 (the user's floor); younger kids only come along
// with a parent or an older sibling (companions: they shoot on the side or watch, never your opponent).
// Weights are the share of people who come to play at a typical public court (the setting presets in
// settings.js tilt them: a high-school-area court has far more 14-17s, a college area more 18-25s).
// Provisional, like every number in src/population/config.
export const MIN_PLAYER_AGE = 14;
export const COMPANION_AGES = { min: 5, max: 13 };

// [min, max] inclusive; `skew` > 1 packs ages toward the band's young end (fewer 70-year-olds than 50s)
export const AGE_BANDS = {
  '14-15': { min: 14, max: 15, w: 9, note: 'freshmen / sophomores, kids who just started, JV, the odd freshman phenom' },
  '16-17': { min: 16, max: 17, w: 12, note: 'JV, varsity, standouts, prospects, rec and street kids' },
  '18-19': { min: 18, max: 19, w: 10, note: 'seniors, just graduated, college freshmen, guys who stopped playing organized' },
  '20-25': { min: 20, max: 25, w: 24, note: 'college athletes, former players, rec, regulars, beginners, the guy who is always here' },
  '26-29': { min: 26, max: 29, w: 14, note: 'former college, streetball, rec leagues, after-work players' },
  '30-39': { min: 30, max: 39, w: 17, note: 'dads after work, weekend players, regulars, former players, the occasional ex-pro' },
  '40-49': { min: 40, max: 49, w: 9, note: 'old heads in the making, dads, rec, former college' },
  '50+': { min: 50, max: 72, w: 5, skew: 2.2, note: 'old heads: lost the legs, kept the touch and the IQ' },
};
export const BAND_KEYS = Object.keys(AGE_BANDS);
export const bandOf = (age) => BAND_KEYS.find((k) => age >= AGE_BANDS[k].min && age <= AGE_BANDS[k].max) || (age < 14 ? null : '50+');

// share of women and girls among people who come to play (configurable; real pickup courts skew male)
export const FEMALE_SHARE = 0.12;
