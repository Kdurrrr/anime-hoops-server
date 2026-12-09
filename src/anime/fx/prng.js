// fx/prng.js - the presentation RNG (directive 08 s.4.3): seeded, deterministic, and separate from every sim stream.
// fx2 (prims, pathtrail, aura3, mist) draws ALL of its randomness from here, never Math.random and never the sim's RNG,
// so the same calls with the same seed give the same pictures, and nothing visual can shift a sim stream.
//
//   const r = prng(seed)       r() -> [0, 1)   r.range(lo, hi)   r.pick([lo, hi] | n)   r.sign()   r.int(n)   r.seed
//   seedOf(...parts)           a stable 32-bit seed from strings and numbers (an athlete's name + a profile id)
//   noise1(seed, t)            smooth value noise in [-1, 1] (cosine-interpolated lattice), for aura clocks
export function prng(seed = 1) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const r = () => {                                     // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.pick = (v) => (typeof v === 'number' ? v : v ? v[0] + r() * (v[1] - v[0]) : 0);
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.int = (n) => (r() * n) | 0;
  Object.defineProperty(r, 'seed', { get: () => s, set: (v) => { s = v >>> 0; } });
  return r;
}

export function seedOf(...parts) {
  let h = 0x811c9dc5 >>> 0;
  for (const p of parts) {
    const str = String(p ?? '');
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    h ^= 0xff; h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// an integer hash -> [0, 1)
export function hash01(n) {
  n |= 0; n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15;
  return (n >>> 0) / 4294967296;
}
// smooth 1-D value noise in [-1, 1]: lattice values from the hash, cosine-blended (cheap, no tables)
export function noise1(seed, t) {
  const i = Math.floor(t), f = t - i, u = (1 - Math.cos(f * Math.PI)) * 0.5;
  const a = hash01(seed + i * 374761393), b = hash01(seed + (i + 1) * 374761393);
  return (a + (b - a) * u) * 2 - 1;
}
// 2-D value noise in [-1, 1] (mist fields)
export function noise2(seed, x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (X, Y) => hash01(seed ^ Math.imul(X, 374761393) ^ Math.imul(Y, 668265263));
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1;
}
