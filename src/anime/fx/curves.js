// fx/curves.js - non-linear lifetime curves as 65-sample lookup tables (built once at definition, read per frame).
//
//   curve(spec) -> Float32Array      spec: a name below, a number (constant), keyframes [[t, v], ...] or fn(t)
//   at(lut, t)  -> value at t (0..1, clamped)
const N = 64;
export const NAMED = {
  one: () => 1,
  zero: () => 0,
  linear: (t) => t,
  fadeIn: (t) => t,
  fadeOut: (t) => 1 - t,
  fadeOutSoft: (t) => 1 - t * t,                                   // stays bright, drops late
  fadeOutFast: (t) => (1 - t) * (1 - t),                           // drops early
  easeOut: (t) => 1 - (1 - t) * (1 - t),
  easeOutCubic: (t) => 1 - (1 - t) ** 3,
  easeIn: (t) => t * t,
  spikeFade: (t) => (t < 0.08 ? t / 0.08 : (1 - (t - 0.08) / 0.92) ** 1.6),     // a flash: instant peak, long fall
  spike: (t) => (t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85),
  bell: (t) => Math.sin(Math.PI * t),
  pop: (t) => (t < 0.12 ? (1.4 * t) / 0.12 : t < 0.25 ? 1.4 - (0.4 * (t - 0.12)) / 0.13 : 1),
  grow: (t) => Math.sqrt(t),
  smoke: (t) => 0.35 + 0.65 * Math.sqrt(t),                       // starts compact, expands
  hold: (t) => (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3),
  holdIn: (t) => (t < 0.1 ? t / 0.1 : t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25),
  sparkStretch: (t) => (t < 0.18 ? 0.4 + (0.6 * t) / 0.18 : 1 - (0.85 * (t - 0.18)) / 0.82),  // small, stretch, shrink
  rise: (t) => (t < 0.3 ? t / 0.3 : 1),
  flame: (t) => (t < 0.25 ? t / 0.25 : 1 - ((t - 0.25) / 0.75) ** 1.4),          // tongue length over its life
  heavy: (t) => (t < 0.4 ? (t / 0.4) ** 0.5 : 1 - ((t - 0.4) / 0.6) ** 2),        // slow swell, slow release
  flickerOut: (t) => (t < 0.6 ? 1 : ((t * 37) % 1 < 0.5 ? 1 - t : 0.25 * (1 - t))),
};
export function curve(spec) {
  if (spec instanceof Float32Array) return spec;
  let f;
  if (typeof spec === 'function') f = spec;
  else if (typeof spec === 'number') f = () => spec;
  else if (Array.isArray(spec)) f = keyframes(spec);
  else f = NAMED[spec] || NAMED.one;
  const lut = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) lut[i] = f(i / N);
  return lut;
}
export const at = (lut, t) => lut[t <= 0 ? 0 : t >= 1 ? N : (t * N + 0.5) | 0];
function keyframes(k) {
  return (t) => {
    if (t <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const a = k[i - 1], b = k[i]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0] || 1); }
    return k[k.length - 1][1];
  };
}
