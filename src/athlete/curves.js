// Response curves: how an attribute (any scale) turns into an effect. Every curve here is
// PROVISIONAL until the official statistics index exists; they're data, not logic, so a different
// shape (diminishing returns, thresholds, tables) is a one-line change per capability.
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const lerp = (a, b, t) => a + (b - a) * t;

// weighted mix of 0..1 values: mix([v, w], [v, w], ...)
export function mix(...pairs) {
  let s = 0, w = 0;
  for (const [v, k] of pairs) { s += v * k; w += k; }
  return w ? s / w : 0;
}

// A capability multiplier that is exactly 1 at the reference level s0 (the baseline athlete) and
// moves toward `lo` at 0 and `hi` at 1. Used so the default athlete keeps today's tuning while
// better / worse athletes deviate in both directions.
export function around(s, lo, hi, s0 = 60 / 99) {
  s = clamp01(s);
  return s <= s0 ? lerp(lo, 1, s0 > 0 ? s / s0 : 1) : lerp(1, hi, (s - s0) / Math.max(1e-6, 1 - s0));
}

// other shapes, for when the index says an attribute behaves non-linearly
export const shapes = {
  linear: (x) => clamp01(x),
  smooth: (x) => { x = clamp01(x); return x * x * (3 - 2 * x); },
  pow: (x, e = 2) => Math.pow(clamp01(x), e),
  diminishing: (x, k = 3) => (1 - Math.exp(-k * clamp01(x))) / (1 - Math.exp(-k)),
  table: (x, pts) => {                       // pts: [[x0, y0], [x1, y1], ...] sorted by x
    x = clamp01(x);
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, ya] = pts[i - 1], [b, yb] = pts[i]; return lerp(ya, yb, (x - a) / Math.max(1e-6, b - a)); }
    return pts[pts.length - 1][1];
  },
};
