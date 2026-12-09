// Deterministic Math for the anime game's sim (directive 09, A03; docs/anime/net-core.md s.2). Node and the browsers
// disagree on the last bits of Math.sin / cos / atan2 / exp / hypot / pow (MP-AUDIT 3.2: a Node server and a Chrome
// client desync in 3 s). This is a pure-JS port of fdlibm (the musl revision) built only from + - * /, Math.sqrt and
// bit access to the float's words - IEEE-754 makes those exact on every engine - so every runtime computes the same
// bits. Accuracy: within ~1 ulp of the true value (tests/net-dmath.test.js measures it against native).
//
//   import { install, uninstall, dmath } from './dmath.js'
//   install()        replace the functions below on globalThis.Math (idempotent); returns uninstall
//   uninstall()      put the native ones back (tests only: production never uninstalls)
//   dmath            the functions themselves, { sin, cos, ... }, usable without installing
//   isInstalled()
//
// Install it BEFORE any sim module is imported (src/anime/net/dmath-install.js is the side-effect entry): a module
// that captured a Math function at load (`const cos = Math.cos`) would keep the native one. tools/mp-det.mjs lint
// checks the sim's import graph for such captures. Exact functions (sqrt abs floor ceil round trunc sign min max
// imul fround clz32) are left alone. Not covered (the sim does not use them): asinh acosh atanh.
// Range: sin / cos / tan reduce arguments up to |x| = 2^20 * pi/2 (1.6e6) exactly (fdlibm's medium path); larger
// arguments are reduced deterministically but with less accuracy (the sim never gets near them).

const F = new Float64Array(1), U = new Uint32Array(F.buffer), I = new Int32Array(F.buffer);
F[0] = 1;
const HI = U[1] === 0x3ff00000 ? 1 : 0, LO = 1 - HI;               // (word order: little-endian everywhere today)
const hiw = (x) => { F[0] = x; return I[HI]; };                    // signed high word
const low = (x) => { F[0] = x; return U[LO]; };
const words = (hi, lo) => { U[HI] = hi >>> 0; U[LO] = lo >>> 0; return F[0]; };
const withLow = (x, lo) => { F[0] = x; U[LO] = lo >>> 0; return F[0]; };
const withHigh = (x, hi) => { F[0] = x; U[HI] = hi >>> 0; return F[0]; };
const sqrt = Math.sqrt;                                             // (exact: IEEE-754 correctly rounded)
const fabs = (x) => (x < 0 ? -x : x === 0 ? 0 : x);

const TWO1023 = words(0x7fe00000, 0), TWOM969 = words(0x03600000, 0), TWO54 = 18014398509481984;
function scalbn(x, n) {
  let y = x;
  if (n > 1023) { y *= TWO1023; n -= 1023; if (n > 1023) { y *= TWO1023; n -= 1023; if (n > 1023) n = 1023; } }
  else if (n < -1022) { y *= TWOM969; n += 969; if (n < -1022) { y *= TWOM969; n += 969; if (n < -1022) n = -1022; } }
  return y * words((0x3ff + n) << 20, 0);
}

// ---------------------------------------------------------------- kernels (k_sin, k_cos, k_tan) on [-pi/4, pi/4]
const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04,
  S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
function kSin(x, y, iy) {
  const z = x * x, w = z * z, r = S2 + z * (S3 + z * S4) + z * w * (S5 + z * S6), v = z * x;
  if (iy === 0) return x + v * (S1 + z * r);
  return x - ((z * (0.5 * y - v * r) - y) - v * S1);
}
const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05,
  C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
function kCos(x, y) {
  const z = x * x, w = z * z, r = z * (C1 + z * (C2 + z * C3)) + w * w * (C4 + z * (C5 + z * C6));
  const hz = 0.5 * z, w1 = 1.0 - hz;
  return w1 + (((1.0 - w1) - hz) + (z * r - x * y));
}
const T = [3.33333333333334091986e-01, 1.33333333333201242699e-01, 5.39682539762260521377e-02, 2.18694882948595424599e-02,
  8.86323982359930005737e-03, 3.59207910759131235356e-03, 1.45620945432529025516e-03, 5.88041240820264096874e-04,
  2.46463134818469906812e-04, 7.81794442939557092300e-05, 7.14072491382608190305e-05, -1.85586374855275456654e-05,
  2.59073051863633712884e-05];
const PIO4 = 7.85398163397448278999e-01, PIO4LO = 3.06161699786838301793e-17;
function kTan(x, y, odd) {
  const hx = hiw(x), big = (hx & 0x7fffffff) >= 0x3fe59428, neg = hx < 0;
  if (big) { if (neg) { x = -x; y = -y; } x = (PIO4 - x) + (PIO4LO - y); y = 0.0; }
  const z = x * x, w = z * z;
  let r = T[1] + w * (T[3] + w * (T[5] + w * (T[7] + w * (T[9] + w * T[11]))));
  let v = z * (T[2] + w * (T[4] + w * (T[6] + w * (T[8] + w * (T[10] + w * T[12])))));
  const s = z * x;
  r = y + z * (s * (r + v) + y) + s * T[0];
  const ww = x + r;
  if (big) { const s1 = 1 - 2 * odd; v = s1 - 2.0 * (x + (r - ww * ww / (ww + s1))); return neg ? -v : v; }
  if (!odd) return ww;
  const w0 = withLow(ww, 0); v = r - (w0 - x);
  const a = -1.0 / ww, a0 = withLow(a, 0);
  return a0 + a * (1.0 + a0 * w0 + a0 * v);
}

// ---------------------------------------------------------------- argument reduction (rem_pio2, medium path)
const TOINT = 6755399441055744.0, INVPIO2 = 6.36619772367581382433e-01,
  PIO2_1 = 1.57079632673412561417e+00, PIO2_1T = 6.07710050650619224932e-11,
  PIO2_2 = 6.07710050630396597660e-11, PIO2_2T = 2.02226624879595063154e-21,
  PIO2_3 = 2.02226624871116645580e-21, PIO2_3T = 8.47842766036889956997e-32;
let Y0 = 0, Y1 = 0;
function remPio2(x, ix) {
  if (ix < 0x413921fb) {                                            // |x| < 2^20 * pi/2
    const fn = x * INVPIO2 + TOINT - TOINT, n = fn | 0;
    let r = x - fn * PIO2_1, w = fn * PIO2_1T;
    Y0 = r - w;
    const ex = ix >>> 20;
    let ey = (hiw(Y0) >>> 20) & 0x7ff;
    if (ex - ey > 16) {
      let t = r; w = fn * PIO2_2; r = t - w; w = fn * PIO2_2T - ((t - r) - w); Y0 = r - w;
      ey = (hiw(Y0) >>> 20) & 0x7ff;
      if (ex - ey > 49) { t = r; w = fn * PIO2_3; r = t - w; w = fn * PIO2_3T - ((t - r) - w); Y0 = r - w; }
    }
    Y1 = (r - Y0) - w;
    return n;
  }
  // (huge arguments: reduce by 2pi in three exact-ish steps, then the medium path. Deterministic, less accurate.)
  const P2 = 6.283185307179586, P2L = 2.4492935982947064e-16;
  const k = Math.floor(x / P2), xr = (x - k * P2) - k * P2L;
  return remPio2(xr, hiw(xr) & 0x7fffffff);
}

export function sin(x) {
  x = +x;
  const ix = hiw(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) { if (ix < 0x3e500000) return x; return kSin(x, 0, 0); }
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x, ix);
  switch (n & 3) { case 0: return kSin(Y0, Y1, 1); case 1: return kCos(Y0, Y1); case 2: return -kSin(Y0, Y1, 1); default: return -kCos(Y0, Y1); }
}
export function cos(x) {
  x = +x;
  const ix = hiw(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) { if (ix < 0x3e46a09e) return 1.0; return kCos(x, 0); }
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x, ix);
  switch (n & 3) { case 0: return kCos(Y0, Y1); case 1: return -kSin(Y0, Y1, 1); case 2: return -kCos(Y0, Y1); default: return kSin(Y0, Y1, 1); }
}
export function tan(x) {
  x = +x;
  const ix = hiw(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) { if (ix < 0x3e400000) return x; return kTan(x, 0.0, 0); }
  if (ix >= 0x7ff00000) return NaN;
  const n = remPio2(x, ix);
  return kTan(Y0, Y1, n & 1);
}

// ---------------------------------------------------------------- atan, atan2
const ATANHI = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00];
const ATANLO = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
  9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
  4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
export function atan(x) {
  x = +x;
  const hx = hiw(x), ix = hx & 0x7fffffff, neg = hx < 0;
  let id;
  if (ix >= 0x44100000) {                                           // |x| >= 2^66
    if (x !== x) return x;
    const z = ATANHI[3] + ATANLO[3] * 0;                           // (fdlibm adds 0x1p-120f: no change in double)
    return neg ? -z : z;
  }
  if (ix < 0x3fdc0000) {                                            // |x| < 0.4375
    if (ix < 0x3e400000) return x;                                  // |x| < 2^-27
    id = -1;
  } else {
    x = fabs(x);
    if (ix < 0x3ff30000) {
      if (ix < 0x3fe60000) { id = 0; x = (2.0 * x - 1.0) / (2.0 + x); } else { id = 1; x = (x - 1.0) / (x + 1.0); }
    } else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1.0 + 1.5 * x); } else { id = 3; x = -1.0 / x; }
  }
  const z = x * x, w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  const r = ATANHI[id] - ((x * (s1 + s2) - ATANLO[id]) - x);
  return neg ? -r : r;
}
const PI = 3.1415926535897931160e+00, PI_LO = 1.2246467991473531772e-16, PIO2H = 1.5707963267948965580e+00;
export function atan2(y, x) {
  y = +y; x = +x;
  if (x !== x || y !== y) return NaN;
  const hx = hiw(x), lx = low(x), hy = hiw(y), ly = low(y);
  if (hx === 0x3ff00000 && lx === 0) return atan(y);               // x = 1
  const m = ((hy >>> 31) & 1) | ((hx >>> 30) & 2);
  const ix = hx & 0x7fffffff, iy = hy & 0x7fffffff;
  if ((iy | ly) === 0) { switch (m) { case 0: case 1: return y; case 2: return PI; default: return -PI; } }
  if ((ix | lx) === 0) return m & 1 ? -PIO2H : PIO2H;
  if (ix === 0x7ff00000) {
    if (iy === 0x7ff00000) { switch (m) { case 0: return PI / 4; case 1: return -PI / 4; case 2: return 3 * PI / 4; default: return -3 * PI / 4; } }
    switch (m) { case 0: return 0.0; case 1: return -0.0; case 2: return PI; default: return -PI; }
  }
  if (ix + (64 << 20) < iy || iy === 0x7ff00000) return m & 1 ? -PIO2H : PIO2H;
  let z;
  if ((m & 2) && iy + (64 << 20) < ix) z = 0;
  else z = atan(fabs(y / x));
  switch (m) { case 0: return z; case 1: return -z; case 2: return PI - (z - PI_LO); default: return (z - PI_LO) - PI; }
}

// ---------------------------------------------------------------- asin, acos
const PIO2_HI = 1.57079632679489655800e+00, PIO2_LO = 6.12323399573676603587e-17;
const PS0 = 1.66666666666666657415e-01, PS1 = -3.25565818622400915405e-01, PS2 = 2.01212532134862925881e-01,
  PS3 = -4.00555345006794114027e-02, PS4 = 7.91534994289814532176e-04, PS5 = 3.47933107596021167570e-05,
  QS1 = -2.40339491173441421878e+00, QS2 = 2.02094576023350569471e+00, QS3 = -6.88283971605453293030e-01, QS4 = 7.70381505559019352791e-02;
const RR = (z) => (z * (PS0 + z * (PS1 + z * (PS2 + z * (PS3 + z * (PS4 + z * PS5)))))) / (1.0 + z * (QS1 + z * (QS2 + z * (QS3 + z * QS4))));
export function asin(x) {
  x = +x;
  const hx = hiw(x), ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | low(x)) === 0) return x * PIO2_HI;     // asin(+-1) = +-pi/2
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix < 0x3e500000 && ix >= 0x00100000) return x;
    return x + x * RR(x * x);
  }
  const z = (1 - fabs(x)) * 0.5, s = sqrt(z), r = RR(z);
  let v;
  if (ix >= 0x3fef3333) v = PIO2_HI - (2 * (s + s * r) - PIO2_LO);
  else { const f = withLow(s, 0), c = (z - f * f) / (s + f); v = 0.5 * PIO2_HI - (2 * s * r - (PIO2_LO - 2 * c) - (0.5 * PIO2_HI - 2 * f)); }
  return hx < 0 ? -v : v;
}
export function acos(x) {
  x = +x;
  const hx = hiw(x), ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | low(x)) === 0) return hx < 0 ? 2 * PIO2_HI : 0;
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix <= 0x3c600000) return PIO2_HI;
    return PIO2_HI - (x - (PIO2_LO - x * RR(x * x)));
  }
  if (hx < 0) { const z = (1.0 + x) * 0.5, s = sqrt(z), w = RR(z) * s - PIO2_LO; return 2 * (PIO2_HI - (s + w)); }
  const z = (1.0 - x) * 0.5, s = sqrt(z), df = withLow(s, 0), c = (z - df * df) / (s + df), w = RR(z) * s + c;
  return 2 * (df + w);
}

// ---------------------------------------------------------------- exp, expm1
const LN2HI = 6.93147180369123816490e-01, LN2LO = 1.90821492927058770002e-10, INVLN2 = 1.44269504088896338700e+00;
const P1 = 1.66666666666666019037e-01, P2 = -2.77777777770155933842e-03, P3 = 6.61375632143793436117e-05,
  P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08;
export function exp(x) {
  x = +x;
  const h = hiw(x), neg = h < 0, hx = h & 0x7fffffff;
  let hi, lo = 0, k = 0;
  if (hx >= 0x4086232b) {                                           // |x| >= 708.39 or NaN
    if (x !== x) return x;
    if (x > 709.782712893383973096) return Infinity;
    if (x < -708.39641853226410622 && x < -745.13321910194110842) return 0;
  }
  if (hx > 0x3fd62e42) {                                            // |x| > 0.5 ln2
    if (hx >= 0x3ff0a2b2) k = (INVLN2 * x + (neg ? -0.5 : 0.5)) | 0;
    else k = neg ? -1 : 1;
    hi = x - k * LN2HI; lo = k * LN2LO; x = hi - lo;
  } else if (hx > 0x3e300000) { hi = x; }
  else return 1 + x;
  const xx = x * x, c = x - xx * (P1 + xx * (P2 + xx * (P3 + xx * (P4 + xx * P5))));
  const y = 1 + (x * c / (2 - c) - lo + hi);
  return k === 0 ? y : scalbn(y, k);
}
const Q1 = -3.33333333333331316428e-02, Q2 = 1.58730158725481460165e-03, Q3 = -7.93650757867487942473e-05,
  Q4 = 4.00821782732936239552e-06, Q5 = -2.01099218183624371326e-07;
export function expm1(x) {
  x = +x;
  const h = hiw(x), neg = h < 0, hx = h & 0x7fffffff;
  let k, c = 0, hi, lo;
  if (hx >= 0x4043687a) {                                           // |x| >= 56 ln2
    if (x !== x) return x;
    if (neg) return -1;
    if (x > 7.09782712893383973096e+02) return Infinity;
  }
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) {
      if (!neg) { hi = x - LN2HI; lo = LN2LO; k = 1; } else { hi = x + LN2HI; lo = -LN2LO; k = -1; }
    } else {
      k = (INVLN2 * x + (neg ? -0.5 : 0.5)) | 0;
      hi = x - k * LN2HI; lo = k * LN2LO;
    }
    x = hi - lo; c = (hi - x) - lo;
  } else if (hx < 0x3c900000) return x;
  else k = 0;
  const hfx = 0.5 * x, hxs = x * hfx;
  const r1 = 1.0 + hxs * (Q1 + hxs * (Q2 + hxs * (Q3 + hxs * (Q4 + hxs * Q5))));
  const t = 3.0 - r1 * hfx;
  let e = hxs * ((r1 - t) / (6.0 - x * t));
  if (k === 0) return x - (x * e - hxs);
  e = x * (e - c) - c; e -= hxs;
  if (k === -1) return 0.5 * (x - e) - 0.5;
  if (k === 1) { if (x < -0.25) return -2.0 * (e - (x + 0.5)); return 1.0 + 2.0 * (x - e); }
  const twopk = words((0x3ff + k) << 20, 0);
  if (k < 0 || k > 56) {
    let y = x - e + 1.0;
    if (k === 1024) y = y * 2.0 * TWO1023; else y = y * twopk;
    return y - 1.0;
  }
  const u = words((0x3ff - k) << 20, 0);
  if (k < 20) return (x - e + (1 - u)) * twopk;
  return (x - (e + u) + 1) * twopk;
}

// ---------------------------------------------------------------- log, log2, log10, log1p
const LG1 = 6.666666666666735130e-01, LG2 = 3.999999999940941908e-01, LG3 = 2.857142874366239149e-01,
  LG4 = 2.222219843214978396e-01, LG5 = 1.818357216161805012e-01, LG6 = 1.531383769920937332e-01, LG7 = 1.479819860511658591e-01;
// reduce x > 0 (finite, normal or subnormal) to 1 + f with f in [sqrt(2)/2 - 1, sqrt(2) - 1]: sets RK, RF; null on a
// special value (then RV holds the answer)
let RK = 0, RF = 0, RV = 0;
function reduceLog(x) {
  let hx = hiw(x), k = 0;
  if (hx < 0x00100000 || hx < 0) {
    if (((hx << 1) | low(x)) === 0) { RV = -Infinity; return false; }
    if (hx < 0) { RV = NaN; return false; }
    k -= 54; x *= TWO54; hx = hiw(x);
  } else if (hx >= 0x7ff00000) { RV = x; return false; }
  else if (hx === 0x3ff00000 && low(x) === 0) { RV = 0; return false; }
  hx += 0x3ff00000 - 0x3fe6a09e;
  k += (hx >> 20) - 0x3ff;
  hx = (hx & 0x000fffff) + 0x3fe6a09e;
  x = withHigh(x, hx);
  RK = k; RF = x - 1.0;
  return true;
}
const logR = (s) => { const z = s * s, w = z * z; return z * (LG1 + w * (LG3 + w * (LG5 + w * LG7))) + w * (LG2 + w * (LG4 + w * LG6)); };
export function log(x) {
  x = +x;
  if (x !== x) return NaN;
  if (!reduceLog(x)) return RV;
  const f = RF, hfsq = 0.5 * f * f, s = f / (2.0 + f), R = logR(s), dk = RK;
  return s * (hfsq + R) + dk * LN2LO - hfsq + f + dk * LN2HI;
}
const IVLN2HI = 1.44269504072144627571e+00, IVLN2LO = 1.67517131648865118353e-10;
export function log2(x) {
  x = +x;
  if (x !== x) return NaN;
  if (!reduceLog(x)) return RV;
  const f = RF, hfsq = 0.5 * f * f, s = f / (2.0 + f), R = logR(s);
  const hi = withLow(f - hfsq, 0), lo = f - hi - hfsq + s * (hfsq + R);
  let valHi = hi * IVLN2HI, valLo = (lo + hi) * IVLN2LO + lo * IVLN2HI;
  const y = RK, w = y + valHi;
  valLo += (y - w) + valHi; valHi = w;
  return valLo + valHi;
}
const IVLN10HI = 4.34294481878168880939e-01, IVLN10LO = 2.50829467116452752298e-11,
  LOG10_2HI = 3.01029995663611771306e-01, LOG10_2LO = 3.69423907715893078616e-13;
export function log10(x) {
  x = +x;
  if (x !== x) return NaN;
  if (!reduceLog(x)) return RV;
  const f = RF, hfsq = 0.5 * f * f, s = f / (2.0 + f), R = logR(s);
  const hi = withLow(f - hfsq, 0), lo = f - hi - hfsq + s * (hfsq + R);
  let valHi = hi * IVLN10HI;
  const dk = RK, y = dk * LOG10_2HI;
  let valLo = dk * LOG10_2LO + (lo + hi) * IVLN10LO + lo * IVLN10HI;
  const w = y + valHi;
  valLo += (y - w) + valHi; valHi = w;
  return valLo + valHi;
}
export function log1p(x) {
  x = +x;
  const hx = hiw(x) >>> 0;
  let k = 1, c = 0, f = 0;
  if (hx < 0x3fda827a || hx >= 0x80000000) {                       // 1 + x < sqrt(2)+
    if (hx >= 0xbff00000) { if (x === -1) return -Infinity; return NaN; }
    if (((hx << 1) >>> 0) < (0x3ca00000 << 1) >>> 0) return x;      // |x| < 2^-53
    if (hx <= 0xbfd2bec4) { k = 0; c = 0; f = x; }
  } else if (hx >= 0x7ff00000) return x;
  if (k) {
    const u = 1 + x;
    let hu = hiw(u) >>> 0;
    hu += 0x3ff00000 - 0x3fe6a09e;
    k = (hu >>> 20) - 0x3ff;
    if (k < 54) { c = k >= 2 ? 1 - (u - x) : x - (u - 1); c /= u; } else c = 0;
    hu = (hu & 0x000fffff) + 0x3fe6a09e;
    f = withHigh(u, hu) - 1;
  }
  const hfsq = 0.5 * f * f, s = f / (2.0 + f), R = logR(s), dk = k;
  return s * (hfsq + R) + (dk * LN2LO + c) - hfsq + f + dk * LN2HI;
}

// ---------------------------------------------------------------- sinh, cosh, tanh
const KLN2 = 1416.0996898839683;                                   // 0x1.62066151add8bp+10 (musl __expo2)
const expo2 = (x, sign) => { const scale = words((0x3ff + 1021) << 20, 0); return exp(x - KLN2) * (sign * scale) * scale; };
export function sinh(x) {
  x = +x;
  let h = 0.5; if (hiw(x) < 0) h = -h;
  const ax = fabs(x), w = hiw(ax);
  if (w < 0x40862e42) {
    const t = expm1(ax);
    if (w < 0x3ff00000) { if (w < 0x3ff00000 - (26 << 20)) return x; return h * (2 * t - t * t / (t + 1)); }
    return h * (t + t / (t + 1));
  }
  if (x !== x) return x;
  return expo2(ax, 2 * h);
}
export function cosh(x) {
  x = +x;
  const ax = fabs(x), w = hiw(ax);
  if (w < 0x3fe62e42) {
    if (w < 0x3ff00000 - (26 << 20)) return 1;
    const t = expm1(ax);
    return 1 + t * t / (2 * (1 + t));
  }
  if (w < 0x40862e42) { const t = exp(ax); return 0.5 * (t + 1 / t); }
  if (x !== x) return x;
  return expo2(ax, 1.0);
}
export function tanh(x) {
  x = +x;
  const neg = hiw(x) < 0, ax = fabs(x), w = hiw(ax);
  let t;
  if (x !== x) return x;
  if (w > 0x3fe193ea) {
    if (w > 0x40340000) t = 1;
    else { t = expm1(2 * ax); t = 1 - 2 / (t + 2); }
  } else if (w > 0x3fd058ae) { t = expm1(2 * ax); t = t / (t + 2); }
  else if (w >= 0x00100000) { t = expm1(-2 * ax); t = -t / (t + 2); }
  else t = ax;
  return neg ? -t : t;
}

// ---------------------------------------------------------------- cbrt
const B1 = 715094163, B2 = 696219795, CP0 = 1.87595182427177009643, CP1 = -1.88497979543377169875,
  CP2 = 1.621429720105354466140, CP3 = -0.758397934778766047437, CP4 = 0.145996192886612446982;
export function cbrt(x) {
  x = +x;
  const h = hiw(x), sign = h & 0x80000000;
  let hx = h & 0x7fffffff;
  if (hx >= 0x7ff00000) return x + x;
  if (hx < 0x00100000) {
    const u = x * TWO54;
    hx = hiw(u) & 0x7fffffff;
    if (hx === 0) return x;
    hx = ((hx / 3) | 0) + B2;
  } else hx = ((hx / 3) | 0) + B1;
  let t = words((sign | hx) >>> 0, 0);
  let r = (t * t) * (t / x);
  t = t * ((CP0 + r * (CP1 + r * CP2)) + ((r * r) * r) * (CP3 + r * CP4));
  // round t away from zero to 23 bits
  F[0] = t;
  let lo = U[LO] + 0x80000000, hi = U[HI];
  if (lo >= 0x100000000) { lo -= 0x100000000; hi = (hi + 1) >>> 0; }
  U[LO] = (lo & 0xc0000000) >>> 0; U[HI] = hi;
  t = F[0];
  const s = t * t; r = x / s;
  const w = t + t; r = (r - t) / (w + r);
  return t + t * r;
}

// ---------------------------------------------------------------- hypot
const SPLIT = 134217729;                                            // 2^27 + 1
const TWO511 = words((0x3ff + 511) << 20, 0), TWOM450 = words((0x3ff - 450) << 20, 0), TWO64 = 18446744073709551616;
const TWO700 = words((0x3ff + 700) << 20, 0), TWOM700 = words((0x3ff - 700) << 20, 0);
function hypot2(x, y) {
  x = fabs(+x); y = fabs(+y);
  if (x === Infinity || y === Infinity) return Infinity;
  if (x !== x || y !== y) return NaN;
  if (x < y) { const t = x; x = y; y = t; }
  if (y === 0) return x;
  if (x > y * TWO64) return x + y;
  let z = 1;
  if (x >= TWO511) { z = TWO700; x *= TWOM700; y *= TWOM700; } else if (y < TWOM450) { z = TWOM700; x *= TWO700; y *= TWO700; }
  // exact squares as hi + lo (Dekker): sqrt of the correctly summed argument
  let c = x * SPLIT; const xh = x - c + c, xl = x - xh, hx = x * x, lx = xh * xh - hx + 2 * xh * xl + xl * xl;
  c = y * SPLIT; const yh = y - c + c, yl = y - yh, hy = y * y, ly = yh * yh - hy + 2 * yh * yl + yl * yl;
  return z * sqrt(ly + lx + hy + hx);
}
export function hypot(a, b) {
  const n = arguments.length;
  if (n === 2) return hypot2(a, b);
  if (n === 0) return 0;
  if (n === 1) return fabs(+a);
  // any count: V8's scaled, compensated sum (deterministic: + - * / sqrt only)
  let max = 0, nan = false;
  const v = new Array(n);
  for (let i = 0; i < n; i++) { const x = fabs(+arguments[i]); v[i] = x; if (x === Infinity) return Infinity; if (x !== x) nan = true; else if (x > max) max = x; }
  if (nan) return NaN;
  if (max === 0) return 0;
  let sum = 0, comp = 0;
  for (let i = 0; i < n; i++) { const r = v[i] / max, s = r * r - comp, p = sum + s; comp = (p - sum) - s; sum = p; }
  return sqrt(sum) * max;
}

// ---------------------------------------------------------------- pow (fdlibm e_pow.c)
const BP = [1.0, 1.5], DP_H = [0.0, 5.84962487220764160156e-01], DP_L = [0.0, 1.35003920212974897128e-08];
const TWO53 = 9007199254740992.0, HUGE = 1.0e300, TINY = 1.0e-300;
const L1 = 5.99999999999994648725e-01, L2 = 4.28571428578550184252e-01, L3 = 3.33333329818377432918e-01,
  L4 = 2.72728123808534006489e-01, L5 = 2.30660745775561754067e-01, L6 = 2.06975017800338417784e-01;
const PLG2 = 6.93147180559945286227e-01, PLG2_H = 6.93147182464599609375e-01, PLG2_L = -1.90465429995776804525e-09,
  OVT = 8.0085662595372944372e-17, CP = 9.61796693925975554329e-01, CP_H = 9.61796700954437255859e-01,
  CP_L = -7.02846165095275826516e-09, IVLN2 = 1.44269504088896338700e+00, IVLN2_H = 1.44269502162933349609e+00,
  IVLN2_L = 1.92596299112661746887e-08;
export function pow(x, y) {
  x = +x; y = +y;
  // (the JS spec's differences from C: y NaN -> NaN, 1 ** NaN -> NaN, (+-1) ** +-Infinity -> NaN)
  if (y !== y) return NaN;
  if (y === 0) return 1;
  if (x !== x) return NaN;
  if ((x === 1 || x === -1) && (y === Infinity || y === -Infinity)) return NaN;
  const hx = hiw(x), lx = low(x), hy = hiw(y), ly = low(y);
  let ix = hx & 0x7fffffff;
  const iy = hy & 0x7fffffff;
  if (hx === 0x3ff00000 && lx === 0) return 1.0;
  // y an odd / even integer, when x < 0
  let yisint = 0;
  if (hx < 0) {
    if (iy >= 0x43400000) yisint = 2;
    else if (iy >= 0x3ff00000) {
      const k = (iy >> 20) - 0x3ff;
      if (k > 20) { const j = ly >>> (52 - k); if (((j << (52 - k)) >>> 0) === ly) yisint = 2 - (j & 1); }
      else if (ly === 0) { const j = iy >> (20 - k); if ((j << (20 - k)) === iy) yisint = 2 - (j & 1); }
    }
  }
  if (ly === 0) {
    if (iy === 0x7ff00000) {
      if (ix >= 0x3ff00000) return hy >= 0 ? y : 0.0;
      return hy >= 0 ? 0.0 : -y;
    }
    if (iy === 0x3ff00000) return hy >= 0 ? x : 1 / x;
    if (hy === 0x40000000) return x * x;
    if (hy === 0x3fe00000 && hx >= 0) return sqrt(x);
  }
  let ax = fabs(x);
  if (lx === 0 && (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000)) {
    let z = ax;
    if (hy < 0) z = 1.0 / z;
    if (hx < 0) {
      if (((ix - 0x3ff00000) | yisint) === 0) z = NaN;
      else if (yisint === 1) z = -z;
    }
    return z;
  }
  let s = 1.0;
  if (hx < 0) {
    if (yisint === 0) return NaN;
    if (yisint === 1) s = -1.0;
  }
  let t1, t2;
  if (iy > 0x41e00000) {                                            // |y| > 2^31
    if (iy > 0x43f00000) {
      if (ix <= 0x3fefffff) return hy < 0 ? HUGE * HUGE : TINY * TINY;
      if (ix >= 0x3ff00000) return hy > 0 ? HUGE * HUGE : TINY * TINY;
    }
    if (ix < 0x3fefffff) return hy < 0 ? s * HUGE * HUGE : s * TINY * TINY;
    if (ix > 0x3ff00000) return hy > 0 ? s * HUGE * HUGE : s * TINY * TINY;
    const t = ax - 1.0, w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
    const u = IVLN2_H * t, v = t * IVLN2_L - w * IVLN2;
    t1 = withLow(u + v, 0); t2 = v - (t1 - u);
  } else {
    let n = 0;
    if (ix < 0x00100000) { ax *= TWO53; n -= 53; ix = hiw(ax); }
    n += (ix >> 20) - 0x3ff;
    const j = ix & 0x000fffff;
    ix = j | 0x3ff00000;
    let k;
    if (j <= 0x3988e) k = 0;
    else if (j < 0xbb67a) k = 1;
    else { k = 0; n += 1; ix -= 0x00100000; }
    ax = withHigh(ax, ix);
    let u = ax - BP[k], v = 1.0 / (ax + BP[k]);
    const ss = u * v, sh = withLow(ss, 0);
    let th = words(((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18), 0);
    let tl = ax - (th - BP[k]);
    const sl = v * ((u - sh * th) - sh * tl);
    let s2 = ss * ss;
    let r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
    r += sl * (sh + ss);
    s2 = sh * sh;
    th = withLow(3.0 + s2 + r, 0);
    tl = r - ((th - 3.0) - s2);
    u = sh * th; v = sl * th + tl * ss;
    const ph = withLow(u + v, 0), pl = v - (ph - u);
    const zh = CP_H * ph, zl = CP_L * ph + pl * CP + DP_L[k];
    const t = n;
    t1 = withLow(((zh + zl) + DP_H[k]) + t, 0);
    t2 = zl - (((t1 - t) - DP_H[k]) - zh);
  }
  // (y1 + y2) * (t1 + t2)
  const y1 = withLow(y, 0);
  let pl = (y - y1) * t1 + y * t2, ph = y1 * t1, z = pl + ph;
  let j = hiw(z);
  const i = low(z);
  if (j >= 0x40900000) {                                            // z >= 1024
    if (j !== 0x40900000 || i !== 0) return s * HUGE * HUGE;
    if (pl + OVT > z - ph) return s * HUGE * HUGE;
  } else if ((j & 0x7fffffff) >= 0x4090cc00) {                     // z <= -1075
    if ((j >>> 0) !== 0xc090cc00 || i !== 0) return s * TINY * TINY;
    if (pl <= z - ph) return s * TINY * TINY;
  }
  // 2 ** (ph + pl)
  const ii = j & 0x7fffffff;
  let k = (ii >> 20) - 0x3ff, n = 0;
  if (ii > 0x3fe00000) {
    n = (j + (0x00100000 >> (k + 1))) | 0;
    k = ((n & 0x7fffffff) >> 20) - 0x3ff;
    const t = words(n & ~(0x000fffff >> k), 0);
    n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
    if (j < 0) n = -n;
    ph -= t;
  }
  const t = withLow(pl + ph, 0);
  const u = t * PLG2_H, v = (pl - (t - ph)) * PLG2 + t * PLG2_L;
  z = u + v;
  const w = v - (z - u), tt = z * z;
  const tz = z - tt * (P1 + tt * (P2 + tt * (P3 + tt * (P4 + tt * P5))));
  const r = (z * tz) / (tz - 2.0) - (w + z * w);
  z = 1.0 - (r - z);
  j = (hiw(z) + (n << 20)) | 0;
  if ((j >> 20) <= 0) z = scalbn(z, n);
  else z = withHigh(z, j);
  return s * z;
}

// ---------------------------------------------------------------- installing
export const dmath = Object.freeze({ sin, cos, tan, asin, acos, atan, atan2, exp, expm1, log, log1p, log2, log10, sinh, cosh, tanh, cbrt, hypot, pow });
export const DMATH_NAMES = Object.freeze(Object.keys(dmath));
const MARK = Symbol.for('anime.dmath.native');

export function isInstalled(M = globalThis.Math) { return !!M[MARK] && DMATH_NAMES.every((k) => M[k] === dmath[k]); }
export function install(M = globalThis.Math) {
  if (!M[MARK]) Object.defineProperty(M, MARK, { value: Object.fromEntries(DMATH_NAMES.map((k) => [k, M[k]])), configurable: true });
  for (const k of DMATH_NAMES) M[k] = dmath[k];
  return () => uninstall(M);
}
export function uninstall(M = globalThis.Math) {
  const nat = M[MARK];
  if (!nat) return false;
  for (const k of DMATH_NAMES) M[k] = nat[k];
  delete M[MARK];
  return true;
}
// the native functions (when installed), e.g. for accuracy tests
export function native(M = globalThis.Math) { return M[MARK] || Object.fromEntries(DMATH_NAMES.map((k) => [k, M[k]])); }
