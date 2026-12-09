// Gameplay randomness for the Styles layer (CONTRACTS s.1): one mulberry32 stream per athlete and purpose, seeded
// from the game seed. A random outcome is rolled ONCE at the gameplay event that earns it, stored, and read from
// there. Never p.rng() (the body's own stream) or a brain's rng; presentation may use Math.random.
//
//   const bank = createRngBank(seed)           one per Styles layer (layer.rng)
//   bank.for(p, 'jackpot.steal')                -> stream { next, range, int, chance, pick, weighted, draws }
//   bank.force(p, 'jackpot.steal', value)       dev only (DEV.on): the next roll of that stream returns `value`,
//                                               and still draws exactly what it would have (no distribution shift)
//   bank.reset(seed)                            a new game: every stream restarts from the new seed
//
// Module helpers rngFor(p, key) / force(p, key, value) find the athlete's layer (p.anime.layer).
import { mulberry32 } from '../../ai/rng.js';
import { DEV } from '../balance.js';

// FNV-1a over a string, mixed with a number: a stable 32-bit seed for a name
export function hash32(str, mix = 0) {
  let h = (0x811c9dc5 ^ (mix >>> 0)) >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0; h ^= h >>> 15;
  return h >>> 0 || 1;
}

// a stream: the raw draws plus the shapes abilities use. `forced` is a queue of values the next rolls return (dev).
export function stream(name, seed, forced = null, onForce = null) {
  const r = mulberry32(hash32(name, seed));
  const S = {
    name, draws: 0,
    raw() { S.draws++; return r(); },
    // each shape draws the same number of raw values whether or not it is forced
    next() { const v = S.raw(); return take(v); },
    range(a, b) { const v = a + (b - a) * S.raw(); return take(v); },
    int(n) { const v = Math.floor(S.raw() * n); return take(Math.min(n - 1, v)); },
    chance(p) { const v = S.raw() < p; return take(v); },
    pick(arr) { const v = arr[Math.min(arr.length - 1, Math.floor(S.raw() * arr.length))]; return take(v); },
    // { key: weight } -> key (keys in insertion order; weights >= 0)
    weighted(w) {
      const ks = Object.keys(w), tot = ks.reduce((s, k) => s + Math.max(0, w[k]), 0);
      let x = S.raw() * tot, v = ks[ks.length - 1];
      for (const k of ks) { x -= Math.max(0, w[k]); if (x < 0) { v = k; break; } }
      return take(v);
    },
  };
  function take(v) {
    if (forced && forced.length) { const f = forced.shift(); onForce?.(name, v, f); return f; }
    return v;
  }
  return S;
}

export function createRngBank(seed = 1) {
  let gameSeed = seed >>> 0;
  const streams = new Map(), queues = new Map();
  const id = (p) => p?.anime?.key ?? p?.name ?? 'world';
  const bank = {
    get seed() { return gameSeed; },
    for(p, key) {
      const k = `${id(p)}|${key}`;
      let s = streams.get(k);
      if (!s) {
        let q = queues.get(k); if (!q) queues.set(k, (q = []));
        s = stream(k, gameSeed, q, (name, drawn, value) => { DEV.log.push({ key: name, drawn, value }); if (DEV.log.length > 200) DEV.log.shift(); });
        streams.set(k, s);
      }
      return s;
    },
    // dev: queue a forced outcome for the next roll of (p, key). Refused unless DEV.on.
    force(p, key, value) {
      if (!DEV.on) return false;
      const k = `${id(p)}|${key}`;
      let q = queues.get(k); if (!q) queues.set(k, (q = []));
      q.push(value);
      return true;
    },
    pending(p, key) { return queues.get(`${id(p)}|${key}`)?.length || 0; },
    reset(seed2 = gameSeed) { gameSeed = seed2 >>> 0; streams.clear(); queues.clear(); },
  };
  return bank;
}

// helpers that find the athlete's layer
export const rngFor = (p, key) => p.anime.layer.rng.for(p, key);
export const force = (p, key, value) => !!p?.anime?.layer?.rng.force(p, key, value);
