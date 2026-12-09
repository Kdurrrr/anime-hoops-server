// MEASURED shot table: open make % when every shooting and finishing rating is r (all other ratings at
// the 60 baseline), from the real shot physics (T.shotCurve -> T.shotBattery: 120 seeded shots per
// cell, layup / close8 / set15 / set3). Measured 2026-11-27. Noisy by nature (+-4%); the anchors module
// smooths it into a monotone curve before inverting it. Re-measure with T.shotCurve() after any change
// to src/shoot/calibration.js and paste the result here.
export const SHOT_TABLE = {
  0: { layup: 59.2, close: 17.5, mid: 10, three: 7.5 },
  5: { layup: 61.7, close: 15.8, mid: 10, three: 5.8 },
  10: { layup: 68.3, close: 21.7, mid: 13.3, three: 6.7 },
  15: { layup: 74.2, close: 20.8, mid: 15, three: 9.2 },
  20: { layup: 79.2, close: 25, mid: 20, three: 8.3 },
  25: { layup: 86.7, close: 32.5, mid: 25.8, three: 11.7 },
  30: { layup: 87.5, close: 40, mid: 27.5, three: 15 },
  35: { layup: 89.2, close: 36.7, mid: 29.2, three: 16.7 },
  40: { layup: 91.7, close: 40.8, mid: 31.7, three: 18.3 },
  45: { layup: 92.5, close: 45, mid: 35, three: 24.2 },
  50: { layup: 95, close: 46.7, mid: 42.5, three: 27.5 },
  55: { layup: 97.5, close: 53.3, mid: 44.2, three: 30 },
  60: { layup: 92.5, close: 68.3, mid: 50.8, three: 35.8 },
  65: { layup: 94.2, close: 72.5, mid: 59.2, three: 40.8 },
  70: { layup: 96.7, close: 74.2, mid: 65, three: 48.3 },
  75: { layup: 98.3, close: 80.8, mid: 70.8, three: 59.2 },
  80: { layup: 99.2, close: 87.5, mid: 78.3, three: 70 },
  85: { layup: 99.2, close: 90.8, mid: 84.2, three: 78.3 },
  90: { layup: 100, close: 95.8, mid: 89.2, three: 83.3 },
  95: { layup: 100, close: 97.5, mid: 96.7, three: 90 },
  99: { layup: 100, close: 99.2, mid: 98.3, three: 90.8 },
};
