// A QR code encoder (ISO/IEC 18004), byte mode, versions 1-40, for "Play with someone nearby": the host's offer and the
// guest's answer can be shown as a QR code and read by the other device's camera, no typing at all. No dependency
// (the game has no build step and the offline file inlines everything). The algorithm is the standard one, written
// after Project Nayuki's public-domain-style reference: data codewords, Reed-Solomon ECC over GF(256) (x^8+x^4+x^3+x^2+1),
// block interleaving, the function patterns, the zigzag placement, the eight masks with the penalty rules.
//
//   const q = encodeQR('AH1.xxxx')         -> { size, version, ecl, mask, get(x, y) -> true for a dark module }
//   (the error correction is boosted to the highest level that still fits the smallest version)

const ECL = { L: { i: 0, bits: 1 }, M: { i: 1, bits: 0 }, Q: { i: 2, bits: 3 }, H: { i: 3, bits: 2 } };
const ECC_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const NUM_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

/** Modules for data (and ECC) in a symbol of this version: everything but the function patterns. */
export function rawModules(ver) {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) { const n = Math.floor(ver / 7) + 2; r -= (25 * n - 10) * n - 55; if (ver >= 7) r -= 36; }
  return r;
}
export const dataCodewords = (ver, e) => Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[e.i][ver] * NUM_BLOCKS[e.i][ver];
export const alignPositions = (ver) => {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2, size = ver * 4 + 17;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  const out = [6];
  for (let pos = size - 7; out.length < n; pos -= step) out.splice(1, 0, pos);
  return out;
};

// ---------------------------------------------------------------- GF(256) and Reed-Solomon
export function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z & 0xff;
}
export function rsDivisor(degree) {
  const r = new Array(degree).fill(0); r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    root = gfMul(root, 2);
  }
  return r;
}
export function rsRemainder(data, div) {
  const r = new Array(div.length).fill(0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); for (let i = 0; i < div.length; i++) r[i] ^= gfMul(div[i], f); }
  return r;
}

// ---------------------------------------------------------------- the symbol
export function formatBits(e, mask) {
  const data = (e.bits << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
export function versionBits(ver) {
  let rem = ver;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (ver << 12) | rem;
}

/** The function patterns of a version: -> { size, dark: Uint8Array, fn: Uint8Array } (row-major, y * size + x). */
export function functionPatterns(ver) {
  const size = ver * 4 + 17, dark = new Uint8Array(size * size), fn = new Uint8Array(size * size);
  const set = (x, y, d) => { dark[y * size + x] = d ? 1 : 0; fn[y * size + x] = 1; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
    }
  }
  const al = alignPositions(ver), n = al.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // the format areas (filled per mask later) and the dark module
  for (let i = 0; i <= 8; i++) { if (i !== 6) { set(8, i, false); set(i, 8, false); } }
  for (let i = 0; i < 8; i++) { set(size - 1 - i, 8, false); set(8, size - 1 - i, false); }
  set(8, size - 8, true);
  if (ver >= 7) {
    const b = versionBits(ver);
    for (let i = 0; i < 18; i++) { const bit = (b >>> i) & 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, bit); set(c, a, bit); }
  }
  return { size, dark, fn };
}
function drawFormat(m, size, e, mask) {
  const b = formatBits(e, mask), bit = (i) => (b >>> i) & 1, set = (x, y, v) => { m[y * size + x] = v; };
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
  set(8, size - 8, 1);
}
/** The (x, y) of every data module in placement order (the zigzag, two columns at a time, skipping column 6). */
export function zigzag(size, fn) {
  const out = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
      if (!fn[y * size + x]) out.push([x, y]);
    }
  }
  return out;
}
export const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function penalty(m, size) {
  let p = 0;
  const at = (x, y) => m[y * size + x];
  // N1 runs of five or more, N3 finder-like 1:1:3:1:1 with four light modules on a side
  const lines = (get) => {
    for (let a = 0; a < size; a++) {
      let run = 1, s = '';
      for (let b = 0; b < size; b++) {
        const v = get(a, b); s += v ? '1' : '0';
        if (b > 0) { if (v === get(a, b - 1)) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
      }
      const padded = '0000' + s + '0000';
      for (let i = padded.indexOf('1011101'); i >= 0; i = padded.indexOf('1011101', i + 1)) {
        if (padded.slice(i - 4, i) === '0000' || padded.slice(i + 7, i + 11) === '0000') p += 40;
      }
    }
  };
  lines((a, b) => at(b, a)); lines((a, b) => at(a, b));
  // N2 2x2 blocks
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = at(x, y); if (c === at(x + 1, y) && c === at(x, y + 1) && c === at(x + 1, y + 1)) p += 3; }
  // N4 dark/light balance
  let dark = 0; for (let i = 0; i < m.length; i++) dark += m[i];
  p += (Math.ceil(Math.abs(dark * 20 - m.length * 10) / m.length) - 1) * 10;
  return p;
}

/** text (or bytes) -> the QR symbol. Throws if it does not fit version 40-L (2953 bytes). */
export function encodeQR(input, { minEcl = 'L' } = {}) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const ccBits = (ver) => (ver <= 9 ? 8 : 16), need = (ver) => 4 + ccBits(ver) + bytes.length * 8;
  let ver = 1, e = ECL[minEcl];
  for (; ver <= 40; ver++) if (need(ver) <= dataCodewords(ver, e) * 8) break;
  if (ver > 40) throw new Error('qr: too much data');
  for (const k of ['M', 'Q', 'H']) if (ECL[k].i > e.i && need(ver) <= dataCodewords(ver, ECL[k]) * 8) e = ECL[k];
  // the data codewords
  const cap = dataCodewords(ver, e), bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, ccBits(ver)); for (const b of bytes) put(b, 8);
  put(0, Math.min(4, cap * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
  for (let pad = 0xec; data.length < cap; pad ^= 0xec ^ 0x11) data.push(pad);
  // ECC, blocks, interleave
  const nb = NUM_BLOCKS[e.i][ver], eccLen = ECC_PER_BLOCK[e.i][ver], raw = Math.floor(rawModules(ver) / 8);
  const nShort = nb - (raw % nb), shortLen = Math.floor(raw / nb), div = rsDivisor(eccLen), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - eccLen + (i < nShort ? 0 : 1)); k += dat.length;
    const ecc = rsRemainder(dat, div);
    if (i < nShort) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const words = [];
  for (let i = 0; i < blocks[0].length; i++) for (let j = 0; j < nb; j++) if (i !== shortLen - eccLen || j >= nShort) words.push(blocks[j][i]);
  // place, then the best mask
  const { size, dark, fn } = functionPatterns(ver), order = zigzag(size, fn);
  const base = dark.slice();
  order.forEach(([x, y], i) => { if (i < words.length * 8) base[y * size + x] = (words[i >>> 3] >>> (7 - (i & 7))) & 1; });
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.slice(), f = MASKS[mask];
    for (const [x, y] of order) if (f(x, y)) m[y * size + x] ^= 1;
    drawFormat(m, size, e, mask);
    const p = penalty(m, size);
    if (!best || p < best.p) best = { p, m, mask };
  }
  const M = best.m;
  return { size, version: ver, ecl: Object.keys(ECL).find((k) => ECL[k] === e), mask: best.mask, modules: M, get: (x, y) => x >= 0 && y >= 0 && x < size && y < size && M[y * size + x] === 1 };
}
