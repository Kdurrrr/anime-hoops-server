// The world phone's app icons and status-bar glyphs, in the street phone's exact style (src/ui/pixkit.js appIcon): a
// 26x26 rounded tile with a dithered two-tone gradient, a lit top edge, a dark outline and a white glyph built from
// simple shapes with a soft shadow. The street game's own icons are reused where they fit (people, closet, settings,
// controls); the new ones are plain shapes only: a list, a crown, a bolt, rings, two cards, a door.
import { U, canvas, show, dither, mixHex, appIcon } from '../../../ui/pixkit.js';

// (pixkit's rounded-rect test, the same one its tiles use)
function rounded(x, y, w, h, r) {
  const cx = x < r ? r - 0.5 : x >= w - r ? w - r - 0.5 : x, cy = y < r ? r - 0.5 : y >= h - r ? h - r - 0.5 : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= (r - 0.1) ** 2 || (x >= r && x < w - r) || (y >= r && y < h - r);
}
const COLS = {
  rooms: ['#7fd0ff', '#3f7fe0'], host: ['#ffd36b', '#d0761f'], styles: ['#ff9a7a', '#c43f5a'], zones: ['#b18cff', '#6a3fd0'],
  loadout: ['#5fe08a', '#1f9a6a'], room: ['#ffb45c', '#e0581f'], servers: ['#8ff0e6', '#2f9aa8'],
};
const OWN = { room: 'people', character: 'closet', settings: 'settings', keys: 'controls' };

export function worldIcon(kind, k = U) {
  if (OWN[kind]) return appIcon(OWN[kind], k);
  const N = 26, c = canvas(N, N + 1), x = c.getContext('2d'), [top, bot] = COLS[kind] || COLS.rooms;
  const put = (i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1); };
  const inT = (i, j) => i >= 0 && j >= 0 && i < N && j < N && rounded(i, j, N, N, 7);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!inT(i, j)) continue;
    const edge = !inT(i - 1, j) || !inT(i + 1, j) || !inT(i, j - 1) || !inT(i, j + 1);
    if (edge) { put(i, j, '#0b0a14'); continue; }
    let col = dither(i, j, j / N) ? bot : top;
    if (!inT(i, j - 2) || (j < 3 && !inT(i - 1, j - 1))) col = mixHex(top, '#ffffff', 0.45);
    else if (!inT(i, j + 2)) col = mixHex(bot, '#000000', 0.25);
    put(i, j, col);
  }
  for (let i = 2; i < N - 2; i++) if (inT(i, N - 1)) put(i, N, 'rgba(6,5,16,.45)');
  const g = [], dot = (i, j) => g.push([i, j]);
  const rect = (x0, y0, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x0 + i, y0 + j); };
  const line = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let s = 0; s <= n; s++) dot(Math.round(x0 + ((x1 - x0) * s) / n), Math.round(y0 + ((y1 - y0) * s) / n)); };
  const ring = (cx, cy, r, w = 1) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const d = Math.hypot(i, j); if (d <= r + 0.3 && d > r - w + 0.3) dot(cx + i, cy + j); } };
  const cut = [];                                    // (pixels cut back out of the glyph, in the tile's dark tone)
  if (kind === 'rooms') {
    // a list: three rows, a square and a bar each
    for (const y of [6, 12, 18]) { rect(5, y, 3, 3); rect(10, y, 11, 3); }
  } else if (kind === 'host') {
    // a crown: three points, a band
    for (let j = 0; j < 7; j++) { dot(5, 8 + j); dot(13, 6 + j); dot(21, 8 + j); }
    for (let s = 0; s < 4; s++) { dot(6 + s, 13 - s); dot(12 - s, 9 + s); dot(14 + s, 9 + s); dot(20 - s, 13 - s); }
    rect(5, 14, 17, 4); rect(6, 19, 15, 2);
    cut.push([9, 15], [13, 15], [17, 15]);
  } else if (kind === 'styles') {
    // a bolt: thin and jagged
    line(16, 4, 10, 13); line(10, 13, 15, 13); line(15, 13, 9, 22);
    line(17, 4, 11, 13); line(16, 13, 10, 22);
  } else if (kind === 'zones') {
    // rings round a dot
    ring(13, 13, 9); ring(13, 13, 5); rect(12, 12, 3, 3);
  } else if (kind === 'loadout') {
    // two cards, one over the other
    for (let j = 0; j < 14; j++) for (let i = 0; i < 10; i++) if (rounded(i, j, 10, 14, 2) && (i === 0 || j === 0 || i === 9 || j === 13)) dot(5 + i, 5 + j);
    rect(11, 8, 10, 14);
    cut.push([14, 11], [15, 11], [16, 11], [17, 11], [14, 13], [15, 13], [16, 13]);
  } else if (kind === 'servers') {
    // two servers in a rack: lights on the left, a vent on the right, joined to one line below
    rect(5, 5, 16, 6); rect(5, 13, 16, 6); rect(12, 19, 2, 2); rect(7, 21, 12, 1);
    for (const y of [7, 15]) cut.push([7, y], [7, y + 1], [9, y], [9, y + 1], [13, y], [14, y], [15, y], [16, y], [17, y], [18, y], [13, y + 2], [14, y + 2], [15, y + 2], [16, y + 2], [17, y + 2], [18, y + 2]);
  }
  const on = new Set(g.map(([i, j]) => i + ',' + j));
  for (const [i, j] of g) if (inT(i, j + 1) && !on.has(i + ',' + (j + 1))) put(i, j + 1, 'rgba(6,5,16,.35)');
  for (const [i, j] of g) if (inT(i, j)) put(i, j, '#ffffff');
  for (const [i, j] of cut) put(i, j, mixHex(bot, '#000000', 0.1));
  return show(c, k);
}

// ---------------------------------------------------------------- the status bar
// signal: 0..4 bars lit (0 = offline: the bars dim with a small x)
export function signalIcon(bars) {
  const c = canvas(13, 7), x = c.getContext('2d');
  for (let b = 0; b < 4; b++) { const h = (2 + b * 1.6) | 0; x.fillStyle = b < bars ? '#ffffff' : '#5a5680'; x.fillRect(b * 3, 7 - h, 2, h); }
  if (bars <= 0) { x.fillStyle = '#ff5f6b'; for (let i = 0; i < 3; i++) { x.fillRect(10 + i, i, 1, 1); x.fillRect(12 - i, i, 1, 1); } }
  return show(c);
}
// a host crown, 7x5, for badges in lists
export function crownGlyph(col = '#ffd36b') {
  const rows = ['#..#..#', '##.#.##', '#######', '#######', '.#####.'], c = canvas(7, 5), x = c.getContext('2d');
  x.fillStyle = col; rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') x.fillRect(i, j, 1, 1); }));
  return show(c);
}
// a tiny dot (green: here / connected, gold: pending, grey: away)
export function dotGlyph(col) { const c = canvas(3, 3), x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 3, 3); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(0, 0, 1, 1); return show(c); }
export function homeBarCanvas() {
  const w = 46, c = canvas(w, 3), x = c.getContext('2d');
  for (let i = 0; i < w; i++) { x.fillStyle = i === 0 || i === w - 1 ? '#8f89b8' : '#ecebf7'; x.fillRect(i, 0, 1, 1); x.fillStyle = i === 0 || i === w - 1 ? '#5a5680' : '#bdb8d8'; x.fillRect(i, 1, 1, 1); x.fillStyle = 'rgba(6,5,16,.5)'; x.fillRect(i, 2, 1, 1); }
  return c;
}
// the Court map's picture (no screenshot of the anime arena exists): hardwood planks, dithered, with the lines
export function courtPicture(w = 136, h = 76) {
  const c = canvas(w, h), x = c.getContext('2d');
  const WOOD = ['#c98a4b', '#b97a3e', '#d6995a', '#a86c34'];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const plank = Math.floor(j / 4), seam = j % 4 === 3, k = (plank * 7 + Math.floor((i + plank * 13) / 23)) % 4;
    x.fillStyle = seam ? '#8f5a2a' : dither(i, j, 0.2) ? WOOD[(k + 1) % 4] : WOOD[k];
    x.fillRect(i, j, 1, 1);
  }
  x.fillStyle = '#f4efe6';
  const L = (x0, y0, ww, hh) => x.fillRect(x0, y0, ww, hh);
  L(6, 6, w - 12, 1); L(6, h - 7, w - 12, 1); L(6, 6, 1, h - 12); L(w - 7, 6, 1, h - 12); L(w >> 1, 6, 1, h - 12);
  for (let a = 0; a < 64; a++) { const t = (a / 64) * Math.PI * 2; x.fillRect(Math.round((w >> 1) + Math.cos(t) * 9), Math.round((h >> 1) + Math.sin(t) * 9), 1, 1); }
  for (const side of [0, 1]) {
    const bx = side ? w - 7 : 6, dir = side ? -1 : 1;
    x.fillStyle = 'rgba(160,40,40,.55)'; x.fillRect(side ? bx - 22 : bx + 1, (h >> 1) - 8, 22, 17);
    x.fillStyle = '#f4efe6';
    for (let a = -40; a <= 40; a++) { const t = (a / 40) * (Math.PI / 2); x.fillRect(Math.round(bx + dir * Math.cos(t) * 32), Math.round((h >> 1) + Math.sin(t) * 28), 1, 1); }
  }
  // the dark edge round the picture: padded boards
  x.fillStyle = 'rgba(10,8,24,.35)'; x.fillRect(0, 0, w, 3); x.fillRect(0, h - 3, w, 3);
  return c;
}
