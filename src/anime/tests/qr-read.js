// An independent reader for clean QR symbols (src/anime/p2p/qr.js's tests: p2p.test.js 'qr'; and the QR the nearby
// screen draws, read off the game canvas by tools/portable/nearby_test.py through tools/portable/qr_read.mjs).
// It shares only the symbol geometry with the encoder (function patterns, placement order, the 8 masks); the format
// words, the block layout, the Reed-Solomon check and the byte segment are read here from the standard's tables.
import { gfMul, functionPatterns, zigzag, MASKS, dataCodewords } from '../p2p/qr.js';

// ------------------------------------------------------------------ an independent QR reader (for clean symbols)
// Reads the format from BOTH copies (must be a valid BCH word and agree), unmasks, reads the codewords in placement
// order, de-interleaves, checks each block's Reed-Solomon syndromes S_i = c(alpha^i), i = 0..ecc-1, are all zero
// (the standard generator's roots), and decodes the byte segment.
const ECC_TABLE = { L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28], Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30], H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30] };
const BLOCKS_TABLE = { L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25], M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49], Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68], H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81] };
export function readQR(get, size) {
  const ver = (size - 17) / 4;
  // BCH(15,5) check: a valid format word XOR 0x5412 is a multiple of the generator 0x537
  const bchOk = (w) => { let r = w ^ 0x5412; for (let i = 14; i >= 10; i--) if ((r >>> i) & 1) r ^= 0x537 << (i - 10); return r === 0; };
  let a = 0, b = 0;
  const A = []; for (let i = 0; i <= 5; i++) A.push([8, i]); A.push([8, 7], [8, 8], [7, 8]); for (let i = 9; i < 15; i++) A.push([14 - i, 8]);
  const B = []; for (let i = 0; i < 8; i++) B.push([size - 1 - i, 8]); for (let i = 8; i < 15; i++) B.push([8, size - 15 + i]);
  A.forEach(([x, y], i) => { if (get(x, y)) a |= 1 << i; }); B.forEach(([x, y], i) => { if (get(x, y)) b |= 1 << i; });
  if (a !== b || !bchOk(a)) throw new Error(`format words ${a} / ${b} bad`);
  const f = (a ^ 0x5412) >>> 10, ecl = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' }[f >>> 3], mask = f & 7;
  if (!get(8, size - 8)) throw new Error('no dark module');
  const { fn } = functionPatterns(ver), order = zigzag(size, fn), bits = order.map(([x, y]) => (get(x, y) ? 1 : 0) ^ (MASKS[mask](x, y) ? 1 : 0));
  const total = Math.floor(bits.length / 8), words = [];
  for (let i = 0; i < total; i++) { let w = 0; for (let j = 0; j < 8; j++) w = (w << 1) | bits[i * 8 + j]; words.push(w); }
  const nb = BLOCKS_TABLE[ecl][ver - 1], eccLen = ECC_TABLE[ecl][ver - 1], nShort = nb - (total % nb), shortLen = Math.floor(total / nb);
  const blocks = Array.from({ length: nb }, () => new Array(shortLen + 1).fill(0));
  let k = 0;
  // (the encoder pads each short block with one dummy byte after its data, never sent: skip that column for them)
  for (let i = 0; i <= shortLen; i++) for (let j = 0; j < nb; j++) { if (i === shortLen - eccLen && j < nShort) continue; blocks[j][i] = words[k++]; }
  const data = [];
  blocks.forEach((bl, j) => {
    const cw = j < nShort ? [...bl.slice(0, shortLen - eccLen), ...bl.slice(shortLen - eccLen + 1)] : bl;
    let alpha = 1;
    for (let i = 0; i < eccLen; i++) { let s = 0; for (const c of cw) s = gfMul(s, alpha) ^ c; if (s) throw new Error(`block ${j} syndrome ${i} = ${s}`); alpha = gfMul(alpha, 2); }
    data.push(...cw.slice(0, cw.length - eccLen));
  });
  const rd = (() => { let p = 0; return (n) => { let v = 0; for (let i = 0; i < n; i++) { v = (v << 1) | ((data[(p >> 3)] >>> (7 - (p & 7))) & 1); p++; } return v; }; })();
  if (rd(4) !== 4) throw new Error('not a byte segment');
  const n = rd(ver <= 9 ? 8 : 16), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = rd(8);
  return { text: new TextDecoder().decode(out), ecl, mask, ver, cap: dataCodewords(ver, { L: { i: 0 }, M: { i: 1 }, Q: { i: 2 }, H: { i: 3 } }[ecl]) };
}
