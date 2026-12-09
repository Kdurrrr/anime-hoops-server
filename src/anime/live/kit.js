// live/kit.js - small shared helpers for the live cinematics: easing, keyframe tracks, colour ramps, hashing.
// Everything here is a pure function (no state): a cinematic is a function of its timeline time.
import { hash01 } from '../fx/prng.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const qa = (a) => (a <= 0 ? 0 : a >= 1 ? 1 : Math.round(a * 8) / 8);          // flat quantized alpha (eighths)

// ---------------------------------------------------------------- easing (t in 0..1)
const outBounce = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75; } if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375; } t -= 2.625 / d; return n * t * t + 0.984375; };
export const EASE = {
  lin: (t) => t,
  in: (t) => t * t, in3: (t) => t * t * t, in5: (t) => t * t * t * t * t,
  out: (t) => 1 - (1 - t) * (1 - t), out3: (t) => 1 - (1 - t) ** 3, out5: (t) => 1 - (1 - t) ** 5,
  io: (t) => t * t * (3 - 2 * t), io3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2),
  io5: (t) => (t < 0.5 ? 16 * t ** 5 : 1 - ((-2 * t + 2) ** 5) / 2),
  back: (t) => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },          // overshoots, settles
  back2: (t) => { const c = 2.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },             // a bigger overshoot
  antic: (t) => { const c = 1.70158; return (c + 1) * t * t * t - c * t * t; },                       // pulls back first
  snap: (t) => 1 - (1 - t) ** 7,                                                                      // almost a cut
  hold: (t) => (t < 1 ? 0 : 1),
  elastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
  bounce: outBounce,
  // (q14) camera moves without overshoot: `crit` arrives like a critically damped spring (quick, then eases in, never
  // past the key); `push` creeps (a slow controlled approach) and accelerates hard into the key (the event)
  crit: (t) => (1 - (1 + 7 * t) * Math.exp(-7 * t)) / (1 - 8 * Math.exp(-7)),
  push: (t) => 0.3 * t + 0.7 * Math.pow(t, 5),
};
export const ease = (name, t) => (EASE[name] || EASE.io)(sat(t));

// ---------------------------------------------------------------- keyframe tracks
// keys: [[t, value, ease?], ...] sorted by t; value a number or an array of numbers; the ease belongs to the key it
// ARRIVES at ('io' by default). Before the first key the first value holds, after the last the last.
const VEC = [];
export function ev(keys, t, def = 0) {
  if (!keys || !keys.length) return def;
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 1;
  while (i < n && keys[i][0] <= t) i++;
  const a = keys[i - 1], b = keys[i], span = b[0] - a[0], k = (EASE[b[2]] || EASE.io)(span > 0 ? (t - a[0]) / span : 1);
  const va = a[1], vb = b[1];
  if (typeof vb === 'number') return va + (vb - va) * k;
  const out = VEC; out.length = vb.length;
  for (let j = 0; j < vb.length; j++) out[j] = typeof vb[j] === 'number' ? (va[j] ?? vb[j]) + (vb[j] - (va[j] ?? vb[j])) * k : (k < 0.5 ? va[j] : vb[j]);
  return out;
}
// the speed of a scalar track (finite difference), for motion-reactive effects
export const evRate = (keys, t, def = 0, h = 1 / 60) => (ev(keys, t, def) - ev(keys, t - h, def)) / h;
// a 0..1..0 window: rises over `a` from t0, holds, falls over `b` before t1
export const win = (t, t0, t1, a = 0.1, b = a) => (t < t0 || t > t1 ? 0 : Math.min(a > 0 ? sat((t - t0) / a) : 1, b > 0 ? sat((t1 - t) / b) : 1));
export const prog = (t, t0, d) => (d > 0 ? sat((t - t0) / d) : t >= t0 ? 1 : 0);

// ---------------------------------------------------------------- hashing and colour picks
export const hsh = (seed, i, j = 0) => hash01((seed + Math.imul(i + 1, 7919) + Math.imul(j + 1, 104729)) | 0);
export const pick = (v, h) => (typeof v === 'number' ? v : v ? v[0] + (v[1] - v[0]) * h : 0);
export const rampAt = (cols, u) => (typeof cols === 'string' ? cols : cols[Math.min(cols.length - 1, Math.max(0, Math.floor(u * cols.length)))]);
