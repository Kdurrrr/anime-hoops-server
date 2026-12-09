// Bodies. Height comes from age and sex (CDC stature-for-age medians and spreads, in inches), then the
// basketball selection of the person's pathway (config/pathways.js `size`, in standard deviations:
// D1 players are ~2.4 SD above the median man, an NBA player ~2.9) - but individual variation stays
// large: a 14-year-old can already be 6'2", a 22-year-old D1 guard can be 5'11", a casual player can be
// 6'7" and never have touched a ball. Maturity timing moves teenagers around their age median (an
// early bloomer is taller and stronger at 14 and has less growing left).
export const HEIGHT = {
  // age -> [median, sd] in inches (CDC 50th percentile; sd from the 5th-95th spread)
  male: { 14: [64.2, 3.4], 15: [66.9, 3.2], 16: [68.3, 3.0], 17: [69.0, 2.9], 18: [69.4, 2.9], 19: [69.6, 2.9], adult: [69.7, 2.9] },
  female: { 14: [63.0, 2.6], 15: [63.4, 2.6], 16: [63.7, 2.6], 17: [63.9, 2.6], 18: [64.0, 2.6], 19: [64.1, 2.6], adult: [64.2, 2.6] },
  // companions (5-13), for the kids who come along
  kids: { male: { 5: 43.3, 6: 45.9, 7: 48.1, 8: 50.4, 9: 52.5, 10: 54.5, 11: 56.4, 12: 58.7, 13: 61.4 }, female: { 5: 42.9, 6: 45.4, 7: 47.8, 8: 50.2, 9: 52.4, 10: 54.7, 11: 57.2, 12: 59.6, 13: 61.8 }, sd: 2.3 },
  shrinkAfter: 60,          // older people lose a little height
  everybody: 0.15,          // people who come to play basketball skew a little taller than the street
};
// maturity timing for 14-17s: share, height shift (SD) at 14 fading to 0 by 18, strength/speed shift
export const MATURITY = {
  early: { w: 20, h: 0.8, strength: 7, speed: 3 },
  ontime: { w: 60, h: 0, strength: 0, speed: 0 },
  late: { w: 20, h: -0.8, strength: -6, speed: -2 },
};
// build -> BMI centre, and how it moves athletic ratings (rating points)
export const BUILDS = {
  lean: { w: 28, bmi: 20.5, k: { speed: 3, accel: 2, strength: -6, stamina: 4, vertical: 2 } },
  average: { w: 40, bmi: 23.5, k: {} },
  heavy: { w: 14, bmi: 30, k: { speed: -8, accel: -6, lateral: -6, vertical: -10, stamina: -10, strength: 6, agility: -4 } },
  gymbro: { w: 12, bmi: 27.5, k: { strength: 14, vertical: 2, stamina: -3, ballHandle: -3, agility: -2 }, ages: [18, 44] },
  big: { w: 0, bmi: 28, k: { strength: 9, speed: -6, lateral: -5, agility: -4, accel: -3 } },
};
// wingspan / height: ~1.03 on average, longer for the selected (long arms are part of why they made it)
export const WINGSPAN = { ratio: 1.03, sd: 0.025, perSizeSD: 0.006 };
export const LEG_RATIO = { mean: 0.52, sd: 0.015 };
export const LEFTY = 0.11;
