// The UI's pixel kit: "hi-bit" pixel art for everything on top of the game (your phone, the HUD, the
// prompts). The UI has its own pixel grid, finer than the world's (U screen pixels per UI pixel, the world
// is 3-4), and follows the map art rules (.claude/skills/pixel-map-art): light from the upper left, a few
// tones per material, a 1-px darker outline, dithered gradients instead of smooth ones, everything painted
// per pixel once and drawn scaled with nearest-neighbour. Text is the game's own pixel font.
import { pixelText, pixelWidth } from '../render/pixelfont.js';

// CSS pixels per UI pixel: two whole device pixels (three on a 125% display), so every UI pixel is the same
// size on screen and nothing is smeared by a fractional scale
const DPR = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
export const U = Math.max(1, Math.round(2 * DPR)) / DPR;
export const TXT = {
  white: ['#ffffff', '#dcdaf0'], dim: ['#c4bfe4', '#a29cc9'], faint: ['#8f89b8', '#7a74a6'],
  gold: ['#ffe9a3', '#ffb43c'], green: ['#d6ffe0', '#3fe07a'], teal: ['#b8fff0', '#3fd6c0'], red: ['#ffc2c2', '#ff5f6b'], ink: ['#3a2410', '#1b1208'],
};
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
export const dither = (x, y, t) => t * 16 > BAYER[y & 3][x & 3] + 0.5;           // t 0..1: on at this pixel?
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
export const mixHex = (a, b, k) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// a canvas element shown at U (or k) screen pixels per pixel
export function show(c, k = U) { c.style.width = `${c.width * k}px`; c.style.height = `${c.height * k}px`; c.style.imageRendering = 'pixelated'; c.style.display = 'block'; return c; }

// ---------------------------------------------------------------- text
// one line of pixel text (k: CSS pixels per font pixel; lower: the lowercase set). The UI's text is the
// call-outs' font without their heavy outline: just the two-tone glyphs and a soft one-pixel shadow under
// them, so it reads clean on the panels.
const textCache = new Map();
export function txt(s, pal = TXT.white, k = U, { lower = true, bold = false, shadow = 'rgba(6,5,16,.6)' } = {}) {
  const key = `${s}|${pal}|${lower}|${bold}|${shadow}`;
  let src = textCache.get(key);
  if (!src) {
    const raw = pixelText(String(s), pal, { lower, bold }), w = raw.width, h = raw.height;
    const d = raw.getContext('2d').getImageData(0, 0, w, h).data;
    src = canvas(w, h); const x = src.getContext('2d'), o = x.createImageData(w, h), od = o.data, keep = new Uint8Array(w * h);
    for (let i = 0, n = 0; i < d.length; i += 4, n++) {
      const outline = d[i] === 27 && d[i + 1] === 15 && d[i + 2] === 10;
      if (d[i + 3] === 255 && !outline) { keep[n] = 1; od[i] = d[i]; od[i + 1] = d[i + 1]; od[i + 2] = d[i + 2]; od[i + 3] = 255; }
    }
    x.putImageData(o, 0, 0);
    if (shadow) { x.fillStyle = shadow; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w; i++) if (keep[j * w + i] && !keep[(j + 1) * w + i]) x.fillRect(i, j + 1, 1, 1); }
    textCache.set(key, src);
    if (textCache.size > 800) textCache.delete(textCache.keys().next().value);
  }
  const c = canvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0);
  show(c, k); c.className = 'pk-t';
  return c;
}
// wrapped to maxW UI pixels (lines stacked in a div)
export function para(s, pal = TXT.dim, maxW = 120, k = U) {
  const words = String(s).split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (line && pixelWidth(t, false, true) > maxW) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  const d = document.createElement('div'); d.className = 'pk-para';
  for (const l of lines) d.append(txt(l, pal, k));
  return d;
}

// ---------------------------------------------------------------- 9-slice panels
// A rounded pixel panel as a CSS border-image: outline, a lit top-left edge, a shaded bottom-right one, a
// flat fill. r: corner radius in UI pixels. Returns the CSS for a class.
function rounded(x, y, w, h, r) {
  const cx = x < r ? r - 0.5 : x >= w - r ? w - r - 0.5 : x, cy = y < r ? r - 0.5 : y >= h - r ? h - r - 0.5 : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= (r - 0.1) ** 2 || (x >= r && x < w - r) || (y >= r && y < h - r);
}
export function slice9({ r = 3, out = '#0b0a14', fill = '#2a2742', hi = '#3f3b62', lo = '#1b1930', hi2 = null, shadow = null }) {
  const s = r + 2, N = s * 2 + 2, c = canvas(N, N + (shadow ? 1 : 0)), x = c.getContext('2d');
  const inside = (i, j) => i >= 0 && j >= 0 && i < N && j < N && rounded(i, j, N, N, r);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!inside(i, j)) continue;
    const edge = !inside(i - 1, j) || !inside(i + 1, j) || !inside(i, j - 1) || !inside(i, j + 1);
    let col = fill;
    if (edge) col = out;
    else if (!inside(i - 1, j - 1) || !inside(i, j - 2) || !inside(i - 2, j)) col = (!inside(i, j - 2) || !inside(i - 2, j)) && hi2 ? hi2 : hi;
    else if (!inside(i + 1, j + 1) || !inside(i, j + 2) || !inside(i + 2, j)) col = lo;
    x.fillStyle = col; x.fillRect(i, j, 1, 1);
  }
  if (shadow) { x.fillStyle = shadow; for (let i = 1; i < N - 1; i++) if (inside(i, N - 1)) x.fillRect(i, N, 1, 1); }
  return { url: c.toDataURL(), s, h: N + (shadow ? 1 : 0) };
}
export const panelCss = (sel, spec, pad = 0) => {
  const p = slice9(spec), b = p.s * U;
  return `${sel}{border-style:solid;border-width:${b}px;border-image:url(${p.url}) ${p.s} fill / ${b}px stretch;image-rendering:pixelated;padding:${pad}px}`;
};

// ---------------------------------------------------------------- icons (string maps, one char per pixel)
const ICON_PAL = { k: '#0b0a14', o: '#ff9a3d', O: '#ffcf6a', d: '#b65a1c', w: '#ffffff', W: '#dcdaf0', g: '#8f89b8', y: '#ffd36b', Y: '#ffb43c', b: '#7fc4ff', B: '#3f8fe0', p: '#ff8fb1', c: '#cfd8f0', C: '#9aa6c8', r: '#ff5f6b', G: '#5fe08a', s: '#4a4766' };
const ICONS = {
  ball: ['..kkkk..', '.kOOdOk.', 'kOOOdOOk', 'kddddddk', 'koOOdOok', 'kooodook', '.kooook.', '..kkkk..'],
  pin: ['..kkkk..', '.kWwwWk.', 'kWwkkwWk', 'kWwkkwWk', '.kWwwWk.', '..kWWk..', '...kk...', '........'],
  sky: ['k.y.....', '.kyy.k..', 'kyYYy...', '.kyYkkk.', '..kkcccK', '.kccCCck', 'kcccccck', '.kkkkkk.'].map((r) => r.replace('K', 'k')),
  sliders: ['........', 'kkkkkk..', '.....kkk', 'kkkkkkkk', '.kkk....', 'kkkkkkkk', '......kk', '........'],
  keys: ['........', 'kkkkkkkk', 'kwkwkwkk', 'kkkkkkkk', 'kwkwwwkk', 'kkkkkkkk', '........', '........'],
  sun: ['...y....', '.y.y.y..', '..yYy...', 'yyYYYyy.', '..yYy...', '.y.y.y..', '...y....', '........'],
  moon: ['..kWWk..', '.kWWk...', 'kWWk....', 'kWWk....', 'kWWWk..k', '.kWWWWWk', '..kkkkk.', '........'],
  cloud: ['........', '...kkk..', '..kwwwk.', '.kkwwwwk', 'kwwwwWWk', 'kWWWWWWk', '.kkkkkk.', '........'],
  wind: ['........', 'kkkkk...', '.....k..', 'kkkkkkk.', '.......k', 'kkkk..k.', '........', '........'],
  rain: ['...kkk..', '..kcccck', '.kccCCck', 'kkkkkkkk', '.b..b..b', 'b..b..b.', '.b..b...', '........'],
  // the phone's tab bar (line icons, one colour)
  tGame: ['...####...', '.##.#..##.', '.#..#...#.', '#...#....#', '##########', '#...#....#', '.#..#...#.', '.##.#..##.', '...####...'],
  tPin: ['...####...', '..#....#..', '.#..##..#.', '.#..##..#.', '.#......#.', '..#....#..', '...#..#...', '....##....', '..........'],
  tSun: ['....#.....', '.#..#..#..', '..#####...', '..#...#...', '###...###.', '..#...#...', '..#####...', '.#..#..#..', '....#.....'],
  tSliders: ['..........', '##########', '......##..', '......##..', '##########', '..##......', '..##......', '##########', '..........'],
  tKeys: ['..........', '##########', '#........#', '#.#.#.#.##', '#........#', '#.######.#', '#........#', '##########', '..........'],
};
export function icon(name, k = U, tint = null) {
  const rows = ICONS[name]; if (!rows) return document.createElement('span');
  const c = canvas(rows[0].length, rows.length), x = c.getContext('2d');
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = tint && ch !== 'k' ? tint : ICON_PAL[ch] || ch; x.fillRect(i, j, 1, 1); }));
  return show(c, k);
}
// the tab bar's line icons: the same maps, drawn in one colour (outline pixels only)
export function lineIcon(name, col, k = U) {
  const rows = ICONS[name], c = canvas(rows[0].length, rows.length), x = c.getContext('2d');
  x.fillStyle = col; rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') x.fillRect(i, j, 1, 1); }));
  return show(c, k);
}

// ---------------------------------------------------------------- the controller's buttons (pad-02)
// PlayStation glyphs in the UI's pixel art: the four face buttons on dark round caps (cross blue, circle red,
// square pink, triangle green), the shoulders and sticks as little labelled pills, the d-pad with its arm lit,
// Options and the touchpad. Painted per pixel once, cached, drawn at U like everything else.
const padCache = new Map();
const PAD_SYM = { cross: '#8fb8ff', circle: '#ff7a7a', square: '#ff9ad6', triangle: '#6fe39a' };
export function padGlyph(name, k = U) {
  let src = padCache.get(name);
  if (!src) {
    // (caps a step lighter than the panels they sit on, so they read as buttons)
    const disc = (c, x, C, R, lit) => { for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) { const d = Math.hypot(i + 0.5 - C, j + 0.5 - C); if (d > R) continue; x.fillStyle = d > R - 1 ? '#0b0a14' : lit && i + j < C * 2 - 2 && d > R - 2 ? '#5a5488' : '#36305e'; x.fillRect(i, j, 1, 1); } };
    const pill = (w, h, label) => {
      const c = canvas(w, h), x = c.getContext('2d');
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (!rounded(i, j, w, h, 3)) continue; const edge = !rounded(i - 1, j, w, h, 3) || !rounded(i + 1, j, w, h, 3) || j === 0 || j === h - 1; x.fillStyle = edge ? '#0b0a14' : j === 1 ? '#5a5488' : '#36305e'; x.fillRect(i, j, 1, 1); }
      if (label) { const t = txt(label, TXT.white, 1, { lower: false, shadow: null }); x.drawImage(t, Math.round((w - t.width) / 2), Math.round((h - t.height) / 2)); }
      return c;
    };
    if (PAD_SYM[name]) {
      const c = canvas(13, 13), x = c.getContext('2d'), col = PAD_SYM[name];
      disc(c, x, 6.5, 6.4, true); x.fillStyle = col;
      const P = (i, j) => x.fillRect(i, j, 1, 1);
      if (name === 'cross') for (let i = 0; i < 7; i++) { P(3 + i, 3 + i); P(9 - i, 3 + i); }
      else if (name === 'square') for (let i = 0; i < 5; i++) { P(4 + i, 4); P(4 + i, 8); P(4, 4 + i); P(8, 4 + i); }
      else if (name === 'circle') for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) { const d = Math.hypot(i + 0.5 - 6.5, j + 0.5 - 6.5); if (d > 2.2 && d < 3.5) P(i, j); }
      else { P(6, 3); P(5, 4); P(7, 4); P(5, 5); P(7, 5); P(4, 6); P(8, 6); P(4, 7); P(8, 7); for (let i = 3; i <= 9; i++) P(i, 8); }
      src = c;
    } else if (name === 'up' || name === 'down' || name === 'left' || name === 'right') {
      const c = canvas(11, 11), x = c.getContext('2d');
      const arm = (i, j) => (i >= 3 && i <= 7) || (j >= 3 && j <= 7);
      for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) {
        if (!arm(i, j)) continue;
        const edge = !arm(i - 1, j) || !arm(i + 1, j) || !arm(i, j - 1) || !arm(i, j + 1) || i === 0 || j === 0 || i === 10 || j === 10;
        const lit = (name === 'up' && j < 4) || (name === 'down' && j > 6) || (name === 'left' && i < 4) || (name === 'right' && i > 6);
        x.fillStyle = edge ? '#0b0a14' : lit ? '#ffffff' : '#2a2647'; x.fillRect(i, j, 1, 1);
      }
      src = c;
    } else if (name === 'options') {
      const c = pill(13, 9), x = c.getContext('2d'); x.fillStyle = '#ecebf7';
      for (const j of [2, 4, 6]) x.fillRect(4, j, 5, 1);
      src = c;
    } else if (name === 'create') {
      // (the Create button: a small pill with three short slanted strokes)
      const c = pill(13, 9), x = c.getContext('2d'); x.fillStyle = '#ecebf7';
      for (const i of [4, 6, 8]) { x.fillRect(i + 1, 2, 1, 2); x.fillRect(i, 4, 1, 2); }
      src = c;
    } else if (name === 'touch') {
      const c = pill(15, 9), x = c.getContext('2d'); x.fillStyle = '#4b4578'; x.fillRect(3, 2, 9, 5); x.fillStyle = '#6a6399'; x.fillRect(3, 2, 9, 1);
      src = c;
    } else if (name === 'ls' || name === 'rs') {
      // (a stick: a lighter round cap with its letter)
      const c = canvas(11, 11), x = c.getContext('2d');
      for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) { const d = Math.hypot(i + 0.5 - 5.5, j + 0.5 - 5.5); if (d > 5.4) continue; x.fillStyle = d > 4.4 ? '#0b0a14' : d > 3.4 ? '#4b4578' : '#2a2647'; x.fillRect(i, j, 1, 1); }
      const t = txt(name === 'ls' ? 'L' : 'R', TXT.white, 1, { lower: false, shadow: null }); x.drawImage(t, Math.round((11 - t.width) / 2), Math.round((11 - t.height) / 2));
      src = c;
    } else src = pill(15, 9, name.toUpperCase());
    padCache.set(name, src);
  }
  const c = canvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0);
  show(c, k); c.className = 'pk-pad';
  return c;
}
// which button a keyboard key is on the controller (control/gamepad.js PAD_KEYS, the other way round)
export const PAD_FOR = { Enter: 'triangle', R: 'left', Q: 'up', E: 'down', C: 'right', K: 'square', Space: 'cross', F: 'circle', J: 'L2', B: 'L1', N: 'R1', Shift: 'R2', Esc: 'options', X: 'touch', V: 'R3', Tab: 'create' };

// ---------------------------------------------------------------- a switch (off / on)
const swCache = {};
export function switchCanvas(on) {
  if (swCache[on]) return swCache[on].cloneNode ? cloneC(swCache[on]) : swCache[on];
  const w = 18, h = 10, c = canvas(w, h), x = c.getContext('2d');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!rounded(i, j, w, h, 5)) continue;
    const edge = !rounded(i - 1, j, w, h, 5) || !rounded(i + 1, j, w, h, 5) || j === 0 || j === h - 1 || !rounded(i, j - 1, w, h, 5) || !rounded(i, j + 1, w, h, 5);
    x.fillStyle = edge ? '#0b0a14' : on ? (j < 4 ? '#ffcf6a' : '#ff9a3d') : (j < 4 ? '#4a4766' : '#36334f'); x.fillRect(i, j, 1, 1);
  }
  // the knob: a lit disc
  const kx = on ? w - 6 : 5, ky = 5;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const d = Math.hypot(i + 0.5 - kx, j + 0.5 - ky);
    if (d > 3.6) continue;
    x.fillStyle = d > 2.8 ? '#0b0a14' : i + j < kx + ky - 2 ? '#ffffff' : i + j > kx + ky + 1 ? '#bdb8d8' : '#ecebf7'; x.fillRect(i, j, 1, 1);
  }
  swCache[on] = c;
  return cloneC(c);
}
function cloneC(c) { const d = canvas(c.width, c.height); d.getContext('2d').drawImage(c, 0, 0); return show(d); }

// ---------------------------------------------------------------- a bar (legs, the battery)
export function bar(v, w = 30, cols = ['#ffcf6a', '#ff7a3d'], low = ['#ff9a9a', '#ff4d6d']) {
  const c = canvas(w + 2, 4), x = c.getContext('2d');
  x.fillStyle = '#0b0a14'; x.fillRect(0, 0, w + 2, 4);
  x.fillStyle = '#2a2742'; x.fillRect(1, 1, w, 2);
  const n = Math.round(Math.max(0, Math.min(1, v)) * w), C = v < 0.4 ? low : cols;
  x.fillStyle = C[0]; x.fillRect(1, 1, n, 1); x.fillStyle = C[1]; x.fillRect(1, 2, n, 1);
  return c;
}

// ---------------------------------------------------------------- app icons
// A rounded tile (dithered two-tone gradient, a lit top edge, a dark outline) with a white glyph drawn from
// simple shapes, 26x26 UI pixels. kind: maps | court | chat | weather | clock | people | settings | controls
export const APPS = {
  maps: ['#5fe08a', '#1f9a6a'], court: ['#ffb45c', '#e0581f'], chat: ['#7fd0ff', '#3f7fe0'], weather: ['#8fd8ff', '#3f8fe0'],
  clock: ['#4a4766', '#1d1a33'], people: ['#ff8fb1', '#c4457a'], settings: ['#9aa0b8', '#4f5470'], controls: ['#b18cff', '#6a3fd0'],
};
export function appIcon(kind, k = U) {
  const N = 26, c = canvas(N, N + 1), x = c.getContext('2d'), [top, bot] = APPS[kind] || APPS.settings;
  const put = (i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1); };
  const inT = (i, j) => i >= 0 && j >= 0 && i < N && j < N && rounded(i, j, N, N, 7);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!inT(i, j)) continue;
    const edge = !inT(i - 1, j) || !inT(i + 1, j) || !inT(i, j - 1) || !inT(i, j + 1);
    if (edge) { put(i, j, '#0b0a14'); continue; }
    const t = j / N;
    let col = dither(i, j, t) ? bot : top;
    if (!inT(i, j - 2) || (j < 3 && !inT(i - 1, j - 1))) col = mixHex(top, '#ffffff', 0.45);
    else if (!inT(i, j + 2)) col = mixHex(bot, '#000000', 0.25);
    put(i, j, col);
  }
  for (let i = 2; i < N - 2; i++) if (inT(i, N - 1)) put(i, N, 'rgba(6,5,16,.45)');
  // the glyph: white with a shadow under it
  const W = '#ffffff', S = 'rgba(6,5,16,.35)', g = [];
  const dot = (i, j) => g.push([i, j]);
  const disc = (cx, cy, r, hole = 0) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const d = Math.hypot(i, j); if (d <= r + 0.3 && d >= hole) dot(Math.round(cx + i), Math.round(cy + j)); } };
  const rect = (x0, y0, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x0 + i, y0 + j); };
  const line = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let s = 0; s <= n; s++) dot(Math.round(x0 + ((x1 - x0) * s) / n), Math.round(y0 + ((y1 - y0) * s) / n)); };
  const C = 13;
  if (kind === 'maps') { disc(C, 10, 5, 2.2); for (let j = 0; j < 6; j++) for (let i = -4 + j; i <= 4 - j; i++) dot(C + i, 14 + j); rect(C - 7, 21, 15, 1); }
  else if (kind === 'court') { disc(C, C, 7, 6); line(C - 7, C, C + 7, C); line(C, C - 7, C, C + 7); for (let a = -5; a <= 5; a++) { dot(C - 4 + Math.round(Math.abs(a) * 0.35), C + a); dot(C + 4 - Math.round(Math.abs(a) * 0.35), C + a); } }
  else if (kind === 'chat') { for (let j = 0; j < 10; j++) for (let i = 0; i < 16; i++) if (rounded(i, j, 16, 10, 3)) dot(5 + i, 6 + j); for (let j = 0; j < 4; j++) for (let i = 0; i <= 3 - j; i++) dot(8 + i, 16 + j); }
  else if (kind === 'weather') { disc(10, 10, 4); for (const [a, b] of [[10, 3], [10, 17], [3, 10], [17, 10], [5, 5], [15, 5], [5, 15]]) dot(a, b); for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) if (rounded(i, j, 13, 6, 3)) dot(9 + i, 14 + j); disc(16, 14, 3); }
  else if (kind === 'clock') { disc(C, C, 8, 7); line(C, C, C, C - 5); line(C, C, C + 4, C + 2); for (const [a, b] of [[0, -6], [6, 0], [0, 6], [-6, 0]]) dot(C + a, C + b); }
  else if (kind === 'people') { disc(9, 9, 3); disc(17, 9, 3); for (let j = 0; j < 5; j++) for (let i = -5 + Math.min(j, 1); i <= 5 - Math.min(j, 1); i++) { dot(9 + i, 15 + j); dot(17 + i, 15 + j); } }
  else if (kind === 'settings') { disc(C, C, 5, 2.5); for (let a = 0; a < 8; a++) { const ang = (a / 8) * Math.PI * 2; for (let r = 5; r <= 8; r++) { dot(Math.round(C + Math.cos(ang) * r), Math.round(C + Math.sin(ang) * r)); dot(Math.round(C + Math.cos(ang + 0.12) * r), Math.round(C + Math.sin(ang + 0.12) * r)); } } }
  else if (kind === 'controls') { for (let j = 0; j < 10; j++) for (let i = 0; i < 20; i++) if (rounded(i, j, 20, 10, 4)) dot(3 + i, 8 + j); }
  const on = new Set(g.map(([i, j]) => i + ',' + j));
  for (const [i, j] of g) if (inT(i, j + 1) && !on.has(i + ',' + (j + 1))) put(i, j + 1, S);
  for (const [i, j] of g) if (inT(i, j)) put(i, j, W);
  // (the gamepad's d-pad and buttons, cut out of the white)
  if (kind === 'controls') { const D = mixHex(bot, '#000000', 0.1); for (const [a, b] of [[7, 13], [8, 12], [8, 13], [8, 14], [9, 13]]) put(a, b, D); put(17, 12, '#ff5f6b'); put(19, 14, '#5fe08a'); put(15, 14, '#ffd36b'); }
  if (kind === 'chat') for (const a of [9, 13, 17]) put(a, 11, bot);
  return show(c, k);
}

// The app's own background: the screen area filled (pixel-rounded corners, exactly the phone's), the rest
// transparent - laid over the wallpaper while an app is open
export function screenFill(W, H, scr, inScreen, { col = '#15122a', head = 30, headCol = '#1d1936' } = {}) {
  const c = canvas(W, H), x = c.getContext('2d');
  for (let j = 0; j < scr.h; j++) for (let i = 0; i < scr.w; i++) {
    const gx = scr.x + i, gy = scr.y + j; if (!inScreen(gx, gy)) continue;
    x.fillStyle = j < head ? headCol : j === head ? '#0b0a14' : j === head + 1 ? '#2a2645' : (i * 7 + j * 3) % 23 === 0 ? '#181530' : col;
    x.fillRect(gx, gy, 1, 1);
  }
  return c;
}

// ---------------------------------------------------------------- the phone
// The body: a dark metal frame lit from the upper left (dithered bands), the black bezel, side buttons, the
// screen's wallpaper (a Miami dusk, dithered, with a pixel sun and palms) - the settings app draws over it.
// Sizes in UI pixels; returns { canvas, screen: { x, y, w, h } }.
export function phoneBody(W = 164, H = 336, opts = {}) {
  const c = canvas(W, H), x = c.getContext('2d'), R = 26, B = 5, S = 8, SR = 19;
  const put = (i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1); };
  const inBody = (i, j) => rounded(i, j, W, H, R);
  const inBezel = (i, j) => i >= B && j >= B && rounded(i - B, j - B, W - 2 * B, H - 2 * B, R - B);
  const scr = { x: S, y: S, w: W - 2 * S, h: H - 2 * S };
  const inScreen = (i, j) => i >= scr.x && j >= scr.y && rounded(i - scr.x, j - scr.y, scr.w, scr.h, SR);
  // the frame: metal, lit from the upper left
  const METAL = ['#7a7f99', '#5b5f75', '#44475a', '#33354a', '#25273a', '#1b1d2a'];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!inBody(i, j)) continue;
    const edge = !inBody(i - 1, j) || !inBody(i + 1, j) || !inBody(i, j - 1) || !inBody(i, j + 1);
    if (edge) { put(i, j, '#06050a'); continue; }
    if (inBezel(i, j)) continue;
    const t = (i / W) * 0.55 + (j / H) * 0.45, k = t * (METAL.length - 1), lo = Math.floor(k);
    let col = METAL[Math.min(METAL.length - 1, lo + (dither(i, j, k - lo) ? 1 : 0))];
    // a polished rim right inside the outline, brighter up and to the left
    const rim = !inBody(i - 2, j) || !inBody(i, j - 2); if (rim && i + j < W) col = '#9da2bf';
    put(i, j, col);
  }
  // side buttons (volume on the left, power on the right)
  for (const [bx, y0, y1] of [[0, 62, 76], [0, 86, 110], [W - 1, 80, 112]]) for (let j = y0; j < y1; j++) put(bx, j, j === y0 || j === y1 - 1 ? '#06050a' : bx ? '#3a3d52' : '#7a7f99');
  // the bezel
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (inBezel(i, j) && !inScreen(i, j)) put(i, j, (i + j) % 7 === 0 ? '#0d0c14' : '#08070d');
  // the wallpaper: Miami at dusk - deep night up top (the clock and the apps read on it), the sky glowing
  // down to the horizon, the sun going into the sea with its reflection, palms against the glow
  const SKY = ['#120d2e', '#1a1440', '#241a58', '#33206e', '#4a2a86', '#6b3596', '#93409c', '#c24f98', '#e8688c', '#ff8a7a', '#ffaa66', '#ffc45c'];
  const SEA = ['#3a2a6e', '#2c2160', '#221a50', '#1a1442', '#140f34'];
  const wy = Math.round(scr.h * 0.72), sx = Math.round(scr.w * 0.6);
  for (let j = 0; j < scr.h; j++) for (let i = 0; i < scr.w; i++) {
    const gx = scr.x + i, gy = scr.y + j; if (!inScreen(gx, gy)) continue;
    if (j < wy) {
      const t = Math.pow(j / wy, 1.35), k = t * (SKY.length - 1), lo = Math.floor(k);
      put(gx, gy, SKY[Math.min(SKY.length - 1, lo + (dither(i, j, k - lo) ? 1 : 0))]);
    } else {
      const t = Math.min(0.999, (j - wy) / (scr.h - wy)), k = t * (SEA.length - 1), lo = Math.floor(k);
      let col = SEA[Math.min(SEA.length - 1, lo + (dither(i, j, k - lo) ? 1 : 0))];
      // the sun's road on the water: broken bright dashes under it, wider and sparser further down
      const d = Math.abs(i - sx), wide = 6 + (j - wy) * 0.45, row = (j - wy) % 3;
      if (row === 0 && d < wide && ((i * 7 + j * 3) % 5) < 3 - d / wide * 2) col = d < wide * 0.4 ? '#ffd36b' : '#ff9a5e';
      put(gx, gy, col);
    }
  }
  // a few stars in the dark part
  for (const [a, b, br] of [[14, 30, 1], [40, 22, 0], [118, 34, 1], [96, 18, 0], [70, 40, 0], [128, 58, 0], [22, 62, 0]]) { put(scr.x + a, scr.y + b, br ? '#ffffff' : '#bdb8d8'); if (br) { put(scr.x + a - 1, scr.y + b, '#6b6496'); put(scr.x + a + 1, scr.y + b, '#6b6496'); } }
  // the sun, half under the horizon: banded (the old sunset look), a little glow round it
  const sy = scr.y + wy, sX = scr.x + sx;
  for (let j = -15; j <= 0; j++) for (let i = -15; i <= 15; i++) {
    const d = Math.hypot(i, j); if (d > 14.5) continue;
    if (d > 11.5) { if (dither(i + 40, j + 40, 0.5)) put(sX + i, sy + j, '#ffb45c'); continue; }
    if (j > -9 && (-j) % 3 === 0) continue;                          // the gaps in the bands
    put(sX + i, sy + j, d < 6 ? '#fff4c2' : d < 9 ? '#ffe08a' : '#ffc45c');
  }
  // palms: trunks with a lean, fronds that droop, all one silhouette
  const P = '#0e0822';
  const palm = (bx, by, h, lean) => {
    let tx = bx, ty = by;
    for (let k = 0; k < h; k++) { tx = bx + Math.round(lean * (k / h) ** 1.6 * h * 0.35); ty = by - k; put(tx, ty, P); put(tx + 1, ty, P); }
    for (const [dx, dy, len] of [[-1, -0.2, 11], [-1, 0.25, 10], [1, -0.2, 11], [1, 0.3, 10], [-0.5, -0.9, 8], [0.5, -0.9, 8], [-0.9, 0.7, 8], [0.9, 0.75, 8]]) {
      for (let s2 = 0; s2 <= len; s2++) { const fx = tx + Math.round(dx * s2), fy = ty + Math.round(dy * s2 + (s2 * s2) / 16); put(fx, fy, P); if (s2 < len - 3) put(fx, fy + 1, P); }
    }
    put(tx - 1, ty + 1, '#2a1a40'); put(tx + 2, ty + 1, '#2a1a40');          // coconuts
  };
  palm(scr.x + 18, scr.y + wy + 22, 52, 0.5); palm(scr.x + scr.w - 22, scr.y + wy + 26, 40, -0.6); palm(scr.x + 36, scr.y + wy + 30, 30, 0.9);
  // the beach in front: a dark strip
  for (let j = wy + 26; j < scr.h; j++) for (let i = 0; i < scr.w; i++) { const gx = scr.x + i, gy = scr.y + j; if (inScreen(gx, gy) && j > wy + 24 + Math.sin(i * 0.08) * 2) put(gx, gy, (i + j) % 11 === 0 ? '#1d1430' : '#160f28'); }
  // a glare stripe across the glass
  for (let j = 0; j < scr.h; j++) for (let i = 0; i < scr.w; i++) { const gx = scr.x + i, gy = scr.y + j, d = i + j * 0.6 - scr.w * 0.25; if (inScreen(gx, gy) && d > 0 && d < 6 && j < scr.h * 0.5 && dither(i, j, 0.05)) put(gx, gy, 'rgba(255,255,255,.35)'); }
  // the settings app's sheet (from opts.sheet down to the tab bar) and the tab bar + home bar at the bottom
  if (opts.sheet != null) {
    const sy0 = opts.sheet, ty0 = scr.h - opts.tabs, sw = scr.w - 6;
    for (let j = sy0; j < ty0 - 2; j++) for (let i = 3; i < scr.w - 3; i++) {
      const gx = scr.x + i, gy = scr.y + j, li = i - 3, lj = j - sy0;
      if (!rounded(li, lj, sw, ty0 - 2 - sy0 + 12, 7)) continue;
      const top = lj === 0 || !rounded(li, lj - 1, sw, ty0 - 2 - sy0 + 12, 7), side = !rounded(li - 1, lj, sw, ty0 - 2 - sy0 + 12, 7) || !rounded(li + 1, lj, sw, ty0 - 2 - sy0 + 12, 7);
      put(gx, gy, top || side ? '#0b0a14' : lj === 1 || (lj < 3 && !rounded(li, lj - 2, sw, ty0 - 2 - sy0 + 12, 7)) ? '#3a355e' : (li + lj) % 9 === 0 ? '#1b1832' : '#18152c');
    }
    for (let j = ty0 - 2; j < scr.h; j++) for (let i = 0; i < scr.w; i++) {
      const gx = scr.x + i, gy = scr.y + j; if (!inScreen(gx, gy)) continue;
      put(gx, gy, j === ty0 - 2 ? '#0b0a14' : j === ty0 - 1 ? '#2a2645' : '#100e1e');
    }
    const hw = 46, hx = scr.x + Math.round((scr.w - hw) / 2), hy = scr.y + scr.h - 6;
    for (let i = 0; i < hw; i++) { put(hx + i, hy, i === 0 || i === hw - 1 ? '#8f89b8' : '#ecebf7'); put(hx + i, hy + 1, i === 0 || i === hw - 1 ? '#5a5680' : '#bdb8d8'); }
  }
  // the island: a black pill with a lens
  const iw = 40, ih = 10, ix = scr.x + Math.round((scr.w - iw) / 2), iy = scr.y + 5;
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) if (rounded(i, j, iw, ih, 5)) put(ix + i, iy + j, '#030306');
  put(ix + iw - 9, iy + 4, '#1d2a55'); put(ix + iw - 8, iy + 4, '#2b3f7a'); put(ix + iw - 9, iy + 3, '#3b5bb0');
  return { canvas: c, screen: scr, inScreen };
}
