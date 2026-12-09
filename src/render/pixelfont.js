// A 5x7 bitmap font for the call-outs, drawn on the game's own pixel grid (the court is 480x270 pixels
// scaled up; these letters are scaled by the same factor, so a letter pixel is a court pixel - or 2, 3
// of them for the big words). Every glyph is pixel art: a two-tone fill, a 1-pixel dark outline and a
// hard drop shadow, nothing smoothed. Also three icons for the streak badges (flame, snowflake, padlock).
// Opt-in { lower: true } adds a lowercase set (with descenders) and inline emoji sprites (render/emoji.js)
// for trash talk, and pixelBubble() wraps such text in a pixel speech bubble.
import { hasEmoji, emojiCanvas } from './emoji.js';

const G = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  N: ['#...#', '#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
  X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['#####', '...#.', '..#..', '...#.', '....#', '#...#', '.###.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['..##.', '.#...', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '...#.', '.##..'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  "'": ['#', '#', '.', '.', '.', '.', '.'],
  '"': ['#.#', '#.#', '...', '...', '...', '...', '...'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
  ',': ['..', '..', '..', '..', '..', '.#', '#.'],
  ':': ['.', '.', '#', '.', '#', '.', '.'],
  '-': ['...', '...', '...', '###', '...', '...', '...'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
  '%': ['##..#', '##.#.', '...#.', '..#..', '.#...', '.#.##', '#..##'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
};
// chat symbols for { lower: true } text (bleeped swears "f#@k", "$$$", "<3", ";)"); the uppercase call-out
// path never sees them, so its output stays exactly as it was
const SYM = {
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.##.', '#....', '.####'],
  '*': ['.....', '..#..', '#.#.#', '.###.', '#.#.#', '..#..', '.....'],
  $: ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '~': ['.....', '.....', '.#...', '#.#.#', '...#.', '.....', '.....'],
  ';': ['..', '..', '.#', '..', '.#', '.#', '#.'],
  '=': ['....', '....', '####', '....', '####', '....', '....'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '<': ['...', '..#', '.#.', '#..', '.#.', '..#', '...'],
  '>': ['...', '#..', '.#.', '..#', '.#.', '#..', '...'],
  '[': ['##', '#.', '#.', '#.', '#.', '#.', '##'],
  ']': ['##', '.#', '.#', '.#', '.#', '.#', '##'],
  '{': ['..#', '.#.', '.#.', '#..', '.#.', '.#.', '..#'],
  '}': ['#..', '.#.', '.#.', '..#', '.#.', '.#.', '#..'],
  '|': ['#', '#', '#', '#', '#', '#', '#'],
  '\\': ['#....', '#....', '.#...', '..#..', '...#.', '....#', '....#'],
  '^': ['..#..', '.#.#.', '#...#', '.....', '.....', '.....', '.....'],
  '`': ['#.', '.#', '..', '..', '..', '..', '..'],
};
// lowercase (opt-in with { lower: true }): x-height rows 2-6, ascenders from row 0, g j p q y hang two
// rows below the baseline (rows 7-8), so a lowercase line is 9 rows tall instead of 7
const LC = {
  a: ['.....', '.....', '.###.', '....#', '.####', '#...#', '.####'],
  b: ['#....', '#....', '####.', '#...#', '#...#', '#...#', '####.'],
  c: ['.....', '.....', '.###.', '#...#', '#....', '#...#', '.###.'],
  d: ['....#', '....#', '.####', '#...#', '#...#', '#...#', '.####'],
  e: ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  f: ['..##', '.#..', '####', '.#..', '.#..', '.#..', '.#..'],
  g: ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  h: ['#....', '#....', '#.##.', '##..#', '#...#', '#...#', '#...#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  j: ['..#', '...', '..#', '..#', '..#', '..#', '..#', '#.#', '.#.'],
  k: ['#...', '#...', '#..#', '#.#.', '##..', '#.#.', '#..#'],
  l: ['#.', '#.', '#.', '#.', '#.', '#.', '.#'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#.#.#', '#.#.#'],
  n: ['.....', '.....', '#.##.', '##..#', '#...#', '#...#', '#...#'],
  o: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '.###.'],
  p: ['.....', '.....', '####.', '#...#', '#...#', '#...#', '####.', '#....', '#....'],
  q: ['.....', '.....', '.####', '#...#', '#...#', '#...#', '.####', '....#', '....#'],
  r: ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
  s: ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
  t: ['....', '.#..', '####', '.#..', '.#..', '.#..', '..##'],
  u: ['.....', '.....', '#...#', '#...#', '#...#', '#..##', '.##.#'],
  v: ['.....', '.....', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  w: ['.....', '.....', '#...#', '#...#', '#.#.#', '#.#.#', '.#.#.'],
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  y: ['.....', '.....', '#...#', '#...#', '#...#', '#...#', '.####', '....#', '.###.'],
  z: ['.....', '.....', '#####', '...#.', '..#..', '.#...', '#####'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
  ',': ['..', '..', '..', '..', '..', '.#', '.#', '#.'],
  ';': ['..', '..', '.#', '..', '..', '.#', '.#', '#.'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '.....', '#####'],
};
// typographic stand-ins for what phones type
const ALIAS = { '\u2018': "'", '\u2019': "'", '\u201b': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '\u2010': '-', '\u2026': '...', '\u00d7': 'x' };
// icons: their own colours (a flame, a snowflake, a padlock)
const ICON = {
  fire: { rows: ['..#....', '..##...', '.###.#.', '.#####.', '##.####', '##..###', '.#####.'], top: '#ffe066', bot: '#ff5a1f' },
  ice: { rows: ['#..#..#', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '#..#..#'], top: '#ffffff', bot: '#9be7ff' },
  lock: { rows: ['..###..', '.#...#.', '.#...#.', '#######', '###.###', '###.###', '#######'], top: '#f4f6f9', bot: '#9aa8bb' },
};
const OUT = '#1b0f0a', SHADOW = '#00000080';

// the palettes the call-out styles use: [top half, bottom half]
export const PAL = {
  you: ['#fff1a8', '#ffb627'], ai: ['#e6f3ff', '#7fb2ff'],
  splash: ['#c8f6ff', '#2fb8ff'], fire: ['#ffe066', '#ff5a1f'], ice: ['#ffffff', '#9be7ff'], green: ['#b6ffc8', '#22e05a'],
  droop: ['#d6d6d6', '#8a8a8a'], lock: ['#f4f6f9', '#9aa8bb'], stamp: ['#ff8a8a', '#e02f2f'], white: ['#ffffff', '#d9d9d9'],
  conf: [['#ff8fa0', '#ff3d5a'], ['#ffe38a', '#ffb000'], ['#8affd6', '#06c28f'], ['#a8e8ff', '#2fb0e8'], ['#ff9ad6', '#e8178a'], ['#ffc98a', '#ff7a00']],
};

const cache = new Map();
const glyph = (ch) => G[ch] || G[ch.toUpperCase()] || G['?'];

// one string as a pixel image (1 canvas pixel = 1 game pixel): fill rows, outline, shadow
export function pixelText(str, pal = PAL.white, { bold = false, icon = null, lower = false } = {}) {
  if (lower && !icon) return lowerText(str, pal, bold);
  const key = `${str}|${pal}|${bold}|${icon}`;
  let c = cache.get(key);
  if (c) return c;
  const rowsList = icon ? [ICON[icon]] : [...String(str).toUpperCase()].map((ch) => ({ rows: glyph(ch) }));
  const b = bold ? 1 : 0;
  const widths = rowsList.map((g) => g.rows[0].length + b);
  const W = widths.reduce((a, w) => a + w, 0) + Math.max(0, rowsList.length - 1) + 3, Hh = 7 + 3;
  const on = new Uint8Array(W * Hh);
  let x0 = 1;
  rowsList.forEach((g, i) => {
    for (let y = 0; y < 7; y++) for (let x = 0; x < g.rows[y].length; x++) if (g.rows[y][x] === '#') { on[(y + 1) * W + x0 + x] = 1; if (b) on[(y + 1) * W + x0 + x + 1] = 1; }
    x0 += widths[i] + 1;
  });
  c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const x = c.getContext('2d');
  const top = icon ? ICON[icon].top : pal[0], bot = icon ? ICON[icon].bot : pal[1];
  const lit = (i, j) => i >= 0 && j >= 0 && i < W && j < Hh && on[j * W + i];
  // the outline (every pixel next to a lit one), its shadow one down-right, then the two-tone fill
  const edge = [];
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) if (!on[j * W + i]) { for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (lit(i + di, j + dj)) { edge.push([i, j]); dj = di = 2; } }
  x.fillStyle = SHADOW; for (const [i, j] of edge) if (!lit(i + 1, j + 1)) x.fillRect(i + 1, j + 1, 1, 1);
  x.fillStyle = OUT; for (const [i, j] of edge) x.fillRect(i, j, 1, 1);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) if (on[j * W + i]) { x.fillStyle = j <= 3 ? top : bot; x.fillRect(i, j, 1, 1); }
  cache.set(key, c);
  if (cache.size > 600) cache.delete(cache.keys().next().value);
  return c;
}

// a DOM element showing it at `px` screen pixels per game pixel (nearest-neighbour, crisp)
export function pixelEl(str, pal, px, opts = {}) {
  const src = pixelText(str, pal, opts), c = document.createElement('canvas');
  c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
  c.className = 'px';
  c.style.width = `${(src.width * px).toFixed(1)}px`; c.style.height = `${(src.height * px).toFixed(1)}px`;
  return c;
}
// how wide a string comes out, in game pixels (for fitting a long line on the court)
export function pixelWidth(str, bold = false, lower = false) {
  if (lower) return lowerWidth(lowerTokens(str).filter((t) => !t.br), bold ? 1 : 0) + 3;
  const g = [...String(str).toUpperCase()].map(glyph);
  return g.reduce((a, r) => a + r[0].length + (bold ? 1 : 0), 0) + Math.max(0, g.length - 1) + 3;
}

// ---- lowercase text and inline emoji (only with { lower: true }; the uppercase path above is untouched) ----
const LROWS = 9, LSPLIT = 3, EMO = 12, EMO_W = EMO + 2;  // glyph rows, last top-tone row, sprite size, sprite + margins
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
const graphemes = (s) => (segmenter ? Array.from(segmenter.segment(s), (g) => g.segment) : Array.from(s));
const PICTO = /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u;
const lglyph = (ch) => LC[ch] || SYM[ch] || G[ch] || G[ch.toUpperCase()] || G['?'];

// a string as tokens: { rows } a glyph, { emoji } a sprite, { br } a line break
function lowerTokens(str) {
  const out = [];
  for (const g of graphemes(String(str))) {
    if (g === '\n') { out.push({ br: true }); continue; }
    if (hasEmoji(g)) { out.push({ emoji: g, w: EMO_W }); continue; }
    if (ALIAS[g]) { for (const ch of ALIAS[g]) out.push({ rows: lglyph(ch) }); continue; }
    if (PICTO.test(g)) continue;                        // an emoji with no sprite is left out, not shown as '?'
    if (/\s/.test(g)) { out.push({ rows: LC[' '], space: true }); continue; }
    const ch = LC[g] || SYM[g] || G[g] ? g : g.normalize('NFD').replace(/[\u0300-\u036f]/g, '')[0] || '?';   // e-acute -> e
    out.push({ rows: lglyph(ch) });
  }
  for (const t of out) if (t.rows) t.w = t.rows[0].length;
  return out;
}
const tokW = (t, b) => (t.emoji ? t.w : t.w + b);
const lowerWidth = (toks, b) => toks.reduce((a, t) => a + tokW(t, b), 0) + Math.max(0, toks.length - 1);
function stamp(on, W, rows, x0, y0, b) {
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) if (rows[y][x] === '#') { on[(y0 + y) * W + x0 + x] = 1; if (b) on[(y0 + y) * W + x0 + x + 1] = 1; }
}

function lowerText(str, pal, bold) {
  const key = `\u0001${str}|${pal}|${bold}`;
  let c = cache.get(key);
  if (c) return c;
  const toks = lowerTokens(str).filter((t) => !t.br), b = bold ? 1 : 0;
  const emo = toks.some((t) => t.emoji);
  const W = lowerWidth(toks, b) + 3, Hh = emo ? EMO + 3 : LROWS + 3, y0 = emo ? 4 : 1;   // sprites hang to the descender line
  const on = new Uint8Array(W * Hh), sprites = [];
  let x0 = 1;
  for (const t of toks) { if (t.emoji) sprites.push([t.emoji, x0]); else stamp(on, W, t.rows, x0, y0, b); x0 += tokW(t, b) + 1; }
  c = document.createElement('canvas'); c.width = W; c.height = Hh;
  const x = c.getContext('2d');
  const lit = (i, j) => i >= 0 && j >= 0 && i < W && j < Hh && on[j * W + i];
  const edge = [];
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) if (!on[j * W + i]) { for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (lit(i + di, j + dj)) { edge.push([i, j]); dj = di = 2; } }
  x.fillStyle = SHADOW; for (const [i, j] of edge) if (!lit(i + 1, j + 1)) x.fillRect(i + 1, j + 1, 1, 1);
  x.fillStyle = OUT; for (const [i, j] of edge) x.fillRect(i, j, 1, 1);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) if (on[j * W + i]) { x.fillStyle = j - y0 <= LSPLIT ? pal[0] : pal[1]; x.fillRect(i, j, 1, 1); }
  for (const [ch, sx] of sprites) x.drawImage(emojiCanvas(ch), sx, 0);
  cache.set(key, c);
  if (cache.size > 600) cache.delete(cache.keys().next().value);
  return c;
}

// ---- speech bubbles ----
const shade = (hex, t) => {   // a colour pulled toward black by t (0..1), for the bubble's bottom edge
  const n = parseInt(hex.slice(1, 7), 16), f = (v) => Math.round(v * (1 - t)).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
};
const bubbleCache = new Map();

// A speech bubble (1 canvas pixel = 1 game pixel): rounded pixel corners, a 1-pixel `ink` outline, a hard
// shadow, `fill` inside, the text in the lowercase font (emoji as sprites) word-wrapped so the bubble is
// at most `maxW` game pixels wide, and a tail under it pointing down-left ('left'), down-right ('right')
// or none. The canvas carries `tip` = { x, y }, the tail's end pixel (or bottom middle), for anchoring it
// over a speaker's head.
export function pixelBubble(text, { maxW = 110, tail = 'left', ink = OUT, fill = '#fff7e6' } = {}) {
  const key = `${text}|${maxW}|${tail}|${ink}|${fill}`;
  let c = bubbleCache.get(key);
  if (c) return c;
  const PADX = 3, PADT = 2, PADB = 2, GAP = 1, WORD = 3, LINE = LROWS, ELINE = EMO + 2;
  const inner = Math.max(EMO_W, Math.floor(maxW) - 2 - 2 * PADX);
  // words -> lines (greedy); a word wider than a line is cut where it has to be
  const lines = [];
  for (const para of String(text).split('\n')) {
    let cur = null;
    const words = para.split(/[ \t]+/).filter(Boolean);
    if (!words.length) { lines.push({ words: [], w: 0 }); continue; }
    for (const word of words) {
      const toks = lowerTokens(word).filter((t) => !t.br);
      const pieces = [];
      let p = [];
      for (const t of toks) { if (p.length && lowerWidth([...p, t], 0) > inner) { pieces.push(p); p = []; } p.push(t); }
      if (p.length) pieces.push(p);
      for (const piece of pieces) {
        const pw = lowerWidth(piece, 0);
        if (cur && cur.w + WORD + pw <= inner) { cur.words.push(piece); cur.w += WORD + pw; } else { cur = { words: [piece], w: pw }; lines.push(cur); }
      }
    }
  }
  for (const L of lines) {
    const all = L.words.flat();
    L.emo = all.some((t) => t.emoji);
    L.h = L.emo ? ELINE : LINE;
  }
  // the last line keeps its descender rows only if it uses them, so short lines sit centred
  const last = lines[lines.length - 1];
  if (last && !last.emo && !last.words.flat().some((t) => t.rows && t.rows.length > 7)) last.h = 7;
  const textW = Math.max(0, ...lines.map((L) => L.w)), textH = lines.reduce((a, L) => a + L.h, 0) + GAP * Math.max(0, lines.length - 1);
  const W = Math.max(16, textW + 2 * PADX + 2), H = Math.max(11, textH + PADT + PADB + 2);
  const TH = tail === 'left' || tail === 'right' ? 3 : 0, CW = W + 1, CH = H + TH + 1;
  // the shape: 0 empty, 1 inside, 2 outline
  const m = new Uint8Array(CW * CH), set = (i, j, v) => { m[j * CW + i] = v; };
  for (let j = 0; j < H; j++) {
    const inset = j === 0 || j === H - 1 ? 2 : j === 1 || j === H - 2 ? 1 : 0;
    for (let i = inset; i < W - inset; i++) set(i, j, j === 0 || j === H - 1 || i === inset || i === W - 1 - inset ? 2 : 1);
  }
  let tip = { x: W >> 1, y: H - 1 };
  if (TH) {
    const tx = 3, B = H - 1, X = (i) => (tail === 'left' ? i : W - 1 - i);
    for (let i = 1; i <= 3; i++) set(X(tx + i), B, 1);
    set(X(tx), B + 1, 2); set(X(tx + 1), B + 1, 1); set(X(tx + 2), B + 1, 1); set(X(tx + 3), B + 1, 2);
    set(X(tx), B + 2, 2); set(X(tx + 1), B + 2, 1); set(X(tx + 2), B + 2, 2);
    set(X(tx), B + 3, 2); set(X(tx + 1), B + 3, 2);
    tip = { x: X(tx), y: B + 3 };
  }
  c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const x = c.getContext('2d'), low = shade(fill, 0.1);
  x.fillStyle = SHADOW;
  for (let j = 0; j < CH - 1; j++) for (let i = 0; i < CW - 1; i++) if (m[j * CW + i] && !m[(j + 1) * CW + i + 1]) x.fillRect(i + 1, j + 1, 1, 1);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    const v = m[j * CW + i];
    if (!v) continue;
    x.fillStyle = v === 2 ? ink : j >= H - 2 ? low : fill;
    x.fillRect(i, j, 1, 1);
  }
  // the text, centred line by line, in flat ink; sprites keep their own outline and colours
  x.fillStyle = ink;
  let y = 1 + PADT;
  const innerW = W - 2 - 2 * PADX;
  for (const L of lines) {
    let x0 = 1 + PADX + ((innerW - L.w) >> 1);
    const gy = L.emo ? y + 4 : y;
    L.words.forEach((word, wi) => {
      if (wi) x0 += WORD;
      for (const t of word) {
        if (t.emoji) x.drawImage(emojiCanvas(t.emoji), x0, y);
        else for (let r = 0; r < t.rows.length; r++) for (let q = 0; q < t.rows[r].length; q++) if (t.rows[r][q] === '#') x.fillRect(x0 + q, gy + r, 1, 1);
        x0 += t.w + 1;
      }
      x0 -= 1;
    });
    y += L.h + GAP;
  }
  c.tip = tip;
  bubbleCache.set(key, c);
  if (bubbleCache.size > 200) bubbleCache.delete(bubbleCache.keys().next().value);
  return c;
}

// a DOM element showing a bubble at `px` screen pixels per game pixel; data-tip-x/y = the tail's end pixel
export function pixelBubbleEl(text, px, opts = {}) {
  const src = pixelBubble(text, opts), c = document.createElement('canvas');
  c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
  c.className = 'px';
  c.style.width = `${(src.width * px).toFixed(1)}px`; c.style.height = `${(src.height * px).toFixed(1)}px`;
  c.dataset.tipX = src.tip.x; c.dataset.tipY = src.tip.y;
  return c;
}
