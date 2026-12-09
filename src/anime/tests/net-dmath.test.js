// net/dmath.js (directive 09, A03): the deterministic Math every replica runs. Its results are a fixed function of
// the input bits (only + - * /, sqrt and float word access), so every engine computes the same doubles; this checks
// it is also accurate (a few ulp of the platform's own Math) and that its battery hash is pinned (a change to the
// algorithm changes every replay: it must be deliberate). The module is imported, never installed, here.
import { dmath, DMATH_NAMES, install, uninstall, isInstalled, native } from '../net/dmath.js';

const f64 = new Float64Array(1), b64 = new BigInt64Array(f64.buffer);
const ord = (x) => { f64[0] = x; const v = b64[0]; return v < 0n ? -(v & 0x7fffffffffffffffn) : v; };
const ulp = (a, c) => { if (Object.is(a, c) || (a !== a && c !== c)) return 0; if (a !== a || c !== c) return Infinity; const d = ord(a) - ord(c); return Number(d < 0n ? -d : d); };
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }; };

// input generators (the ranges the sim uses, plus wide ones)
function gens(rnd) {
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  return {
    sin: () => [R(-1e4, 1e4)], cos: () => [R(-1e4, 1e4)], tan: () => [R(-100, 100)], asin: () => [R(-1, 1)], acos: () => [R(-1, 1)],
    atan: () => [R(-50, 50) * (rnd() < 0.3 ? 1e3 : 1)], atan2: () => [R(-100, 100), R(-100, 100)], exp: () => [R(-700, 700)], expm1: () => [R(-40, 40) * (rnd() < 0.5 ? 0.01 : 1)],
    log: () => [Math.exp(R(-700, 700))], log2: () => [Math.exp(R(-700, 700))], log10: () => [Math.exp(R(-700, 700))], log1p: () => [R(-0.99, 50) * (rnd() < 0.5 ? 0.01 : 1)],
    sinh: () => [R(-30, 30)], cosh: () => [R(-30, 30)], tanh: () => [R(-25, 25)], cbrt: () => [R(-1e6, 1e6)],
    hypot: () => (rnd() < 0.5 ? [R(-1e3, 1e3), R(-1e3, 1e3)] : [R(-1e3, 1e3), R(-1e3, 1e3), R(-1e3, 1e3)]), pow: () => (rnd() < 0.5 ? [R(0, 100), R(-30, 30)] : [R(-10, 10), Math.round(R(-20, 20))]),
  };
}
// (measured in Node 24 / V8 when dmath was written; tools/mp-det.mjs --browser computes it in Chrome / Edge too)
export const BATTERY_PIN = 1410897446;
const SPECIAL = [0, -0, 1, -1, Infinity, -Infinity, NaN, 0.5, -0.5, 2, 1e-310, -1e-310, Math.PI, -Math.PI, 710, -746, 3, -3];
// the battery whose hash is pinned (and which tools/mp-det.mjs --browser compares across engines)
export function battery() {
  const rnd = rng(20261205), G = gens(rnd);
  let h = 0x811c9dc5 >>> 0;
  const u8 = new Uint8Array(f64.buffer);
  const eat = (v) => { f64[0] = v; for (let i = 0; i < 8; i++) { h ^= u8[i]; h = Math.imul(h, 0x01000193) >>> 0; } };
  for (const [k, g] of Object.entries(G)) for (let i = 0; i < 2000; i++) eat(dmath[k](...g()));
  for (const k of Object.keys(G)) for (const a of SPECIAL) eat(k === 'atan2' || k === 'pow' || k === 'hypot' ? dmath[k](a, 0.75) : dmath[k](a));
  return h >>> 0;
}

export const tests = {
  // every function within 2 ulp of the platform's Math over 20 000 inputs each (most are within 1; many exact)
  accuracy: () => {
    const N = native(), G = gens(rng(12345)), out = {};
    let ok = true;
    for (const [k, g] of Object.entries(G)) {
      let mx = 0, sum = 0;
      for (let i = 0; i < 20000; i++) { const a = g(); const e = ulp(dmath[k](...a), N[k](...a)); mx = Math.max(mx, e); sum += e; }
      out[k] = mx;
      if (mx > 2) ok = false;
    }
    return { ok, maxUlp: out };
  },
  // special values: the same as the platform's (within 2 ulp; NaN as NaN, signed zeros and infinities exactly), except
  // a trig of a huge argument (|x| >= 2^20 * pi/2 takes a shorter reduction: never reached by the sim, documented)
  specials: () => {
    const N = native(), bad = [];
    const one = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'exp', 'expm1', 'log', 'log2', 'log10', 'log1p', 'sinh', 'cosh', 'tanh', 'cbrt'];
    for (const k of one) for (const a of SPECIAL) if (ulp(dmath[k](a), N[k](a)) > 2) bad.push(`${k}(${a})`);
    for (const k of ['atan2', 'hypot', 'pow']) for (const a of SPECIAL) for (const c of SPECIAL) if (ulp(dmath[k](a, c), N[k](a, c)) > 2) bad.push(`${k}(${a}, ${c})`);
    const huge = ['sin', 'cos', 'tan'].map((k) => ulp(dmath[k](1e308), N[k](1e308)));
    return { ok: bad.length === 0, bad: bad.slice(0, 10), hugeArgUlp: huge };
  },
  // install / uninstall are exact and idempotent (the server's worker calls install() before the room module loads)
  install: () => {
    const M = { ...Object.fromEntries(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'expm1', 'log', 'log2', 'log10', 'log1p', 'sinh', 'cosh', 'tanh', 'cbrt', 'hypot', 'pow'].map((k) => [k, Math[k]])) };
    const before = { ...M };
    install(M); install(M);
    const swapped = DMATH_NAMES.every((k) => M[k] === dmath[k]) && isInstalled(M);
    uninstall(M);
    const back = DMATH_NAMES.every((k) => M[k] === before[k]) && !isInstalled(M);
    return { ok: swapped && back && !isInstalled(), swapped, back, globalUntouched: !isInstalled() };
  },
  // the battery hash: pinned. A different value means dmath's results changed - every log and every cross-engine
  // comparison with it (update BATTERY_PIN with the reason)
  battery: () => {
    const h = battery();
    return { ok: h === BATTERY_PIN, hash: h, pinned: BATTERY_PIN };
  },
};
