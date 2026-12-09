// ui/net/gfx.js - the drawing kit of the multiplayer screens: whole-pixel panels, the game's pixel font, small
// bitmaps, dithered translucency, hit zones. Everything is fillRect or drawImage of a cached pixel-font canvas at
// whole coordinates: no curves, no gradients, no canvas text. One pixel size for everything.
import { pixelText, pixelWidth } from '../../../render/pixelfont.js';

// the game's palette (play/view/hud.js: INK, PANEL, EDGE; pixkit TXT)
export const C = {
  bg: '#0b0a14', ink: '#0b0a14', panel: '#191630', panel2: '#221e40', edge: '#3a3658', edgeHi: '#6a6598', sel: '#2f2a58',
  gold: '#ffb627', goldHi: '#fff1a8', green: '#3fe07a', red: '#ff5f6b', warn: '#ffb43c', blue: '#5aa9ff', dim: '#8f89b8',
  team: ['#e2483a', '#3a7fe2'],
};
export const TXT = {
  white: ['#ffffff', '#dcdaf0'], dim: ['#c4bfe4', '#a29cc9'], faint: ['#8f89b8', '#7a74a6'], gold: ['#fff1a8', '#ffb627'],
  green: ['#d6ffe0', '#3fe07a'], red: ['#ffc2c2', '#ff5f6b'], warn: ['#ffe9a3', '#ffb43c'], blue: ['#d8ecff', '#5aa9ff'], ink: ['#3a2410', '#1b1208'],
};

// ---------------------------------------------------------------- untrusted text
// The pixel font draws A-Z 0-9 and . , : ! ? ' " - + & / ( ) % and space. Anything else (emoji, control characters,
// combining marks, other scripts) is dropped, the rest is upper-cased, swears are bleeped, the length is clamped.
const ALLOWED = /[A-Z0-9 .,:!?'"\-+&/()%]/;
const BLEEP = ['FUCK', 'SHIT', 'BITCH', 'CUNT', 'NIGGER', 'NIGGA', 'FAGGOT', 'ASSHOLE', 'PUSSY', 'WHORE', 'SLUT', 'RAPE', 'DICK', 'COCK', 'TWAT', 'RETARD'];
export function bleep(s) {
  let out = s;
  for (const w of BLEEP) out = out.split(w).join('-'.repeat(w.length));
  return out;
}
export function clean(s, max = 14, fallback = '') {
  s = typeof s === 'string' ? s : s == null ? '' : String(s);
  if (s.length > 256) s = s.slice(0, 256);
  try { s = s.normalize('NFKD'); } catch { /* keep */ }
  s = s.toUpperCase();
  let out = '';
  for (const ch of s) if (ALLOWED.test(ch)) out += ch;
  out = bleep(out.replace(/\s+/g, ' ').trim());
  if (out.length > max) out = out.slice(0, max).trim();
  return out || fallback;
}

// ---------------------------------------------------------------- text
// the visible width of a string (the font adds a 1-pixel outline each side, which these helpers leave out)
export const tw = (s) => Math.max(0, pixelWidth(String(s)) - 3);
// draws with the glyph box's top-left (or right edge / centre) at (x, y); returns the width
export function text(ctx, s, x, y, pal = TXT.white, align = 'left') {
  s = String(s); if (!s) return 0;
  const c = pixelText(s, pal), w = tw(s);
  const X = align === 'center' ? x - Math.floor(w / 2) : align === 'right' ? x - w : x;
  ctx.drawImage(c, Math.round(X) - 1, Math.round(y) - 1);
  return w;
}
// shorten to a pixel width with a trailing '.'
export function fit(s, maxPx) {
  s = String(s);
  if (tw(s) <= maxPx) return s;
  while (s.length > 1 && tw(s + '.') > maxPx) s = s.slice(0, -1);
  return s.trimEnd() + '.';
}

// ---------------------------------------------------------------- shapes
export function rect(ctx, col, x, y, w, h) {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
// a flat panel with a 1-pixel border
export function frame(ctx, x, y, w, h, fill = C.panel, edge = C.edge) {
  if (w < 2 || h < 2) return;
  rect(ctx, edge, x, y, w, h);
  if (fill) rect(ctx, fill, x + 1, y + 1, w - 2, h - 2);
}
// translucency: a Bayer-dithered fill of col at density t (0..1)
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];     // (fx/raster.js's matrix)
let pats = new Map(), patCtx = null;
export function resetPatterns() { pats = new Map(); patCtx = null; }
function pattern(col, t) {
  const level = t <= 0 ? 0 : t >= 1 ? 16 : Math.round(t * 16);
  if (level === 0) return null;
  if (level === 16) return col;
  const key = col + level; let p = pats.get(key); if (p) return p;
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4;
  const c = cv.getContext('2d'); c.fillStyle = col;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (BAYER[(y << 2) | x] < level) c.fillRect(x, y, 1, 1);
  if (!patCtx) patCtx = document.createElement('canvas').getContext('2d');
  p = patCtx.createPattern(cv, 'repeat'); pats.set(key, p); return p;
}
export function dither(ctx, col, t, x, y, w, h) {
  const p = pattern(col, t); if (!p) return;
  ctx.fillStyle = p; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
// tiny bitmaps: '#' pixels in one colour
export function bitmap(ctx, rows, x, y, col) {
  ctx.fillStyle = col; x = Math.round(x); y = Math.round(y);
  for (let j = 0; j < rows.length; j++) { const r = rows[j]; let i = 0; while (i < r.length) { if (r[i] !== '#') { i++; continue; } let k = i; while (k < r.length && r[k] === '#') k++; ctx.fillRect(x + i, y + j, k - i, 1); i = k; } }
}
export const GLYPH = {
  left: ['..#', '.##', '###', '.##', '..#'], right: ['#..', '##.', '###', '##.', '#..'],
  up: ['..#..', '.###.', '#####'], down: ['#####', '.###.', '..#..'],
  tick: ['....#', '...##', '#.##.', '.##..', '..#..'], cross: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  warn: ['..#..', '..#..', '.#.#.', '.#.#.', '#####', '#####'],
};
// signal bars: n lit of 4, 3 pixels wide, 1 apart, 2/4/6/8 tall; returns the width
export function bars(ctx, x, y, n, litCol, offCol = C.edge) {
  for (let i = 0; i < 4; i++) rect(ctx, i < n ? litCol : offCol, x + i * 4, y + 8 - (i + 1) * 2, 3, (i + 1) * 2);
  return 15;
}
// a progress bar: k 0..1
export function meter(ctx, x, y, w, h, k, col, back = C.ink) {
  rect(ctx, C.edge, x, y, w, h); rect(ctx, back, x + 1, y + 1, w - 2, h - 2);
  rect(ctx, col, x + 1, y + 1, Math.round((w - 2) * Math.max(0, Math.min(1, k))), h - 2);
}
// a button: label in a bordered box; returns the width. `on` = highlighted, `dis` = unavailable
export function button(ctx, x, y, label, { on = false, dis = false, h = 13 } = {}) {
  const w = tw(label) + 10;
  frame(ctx, x, y, w, h, on ? C.sel : C.panel2, on ? C.gold : C.edge);
  text(ctx, label, x + 5, y + Math.floor((h - 7) / 2), dis ? TXT.faint : on ? TXT.gold : TXT.white);
  return w;
}

// ---------------------------------------------------------------- hit zones (the mouse)
export class Zones {
  constructor() { this.list = []; }
  clear() { this.list.length = 0; }
  add(x, y, w, h, id, data) { this.list.push({ x, y, w, h, id, data }); }
  at(px, py) { for (let i = this.list.length - 1; i >= 0; i--) { const z = this.list[i]; if (px >= z.x && py >= z.y && px < z.x + z.w && py < z.y + z.h) return z; } return null; }
}

// ---------------------------------------------------------------- words
export const POS = ['PG', 'SG', 'SF', 'PF', 'C'];
export const POS_LONG = { PG: 'POINT GUARD', SG: 'SHOOTING GUARD', SF: 'SMALL FORWARD', PF: 'POWER FORWARD', C: 'CENTER' };
export function posCode(p) {
  if (typeof p === 'number' && p >= 0 && p < POS.length) return POS[p | 0];
  return clean(p, 3, '--');
}
// a refused request in plain words (protocol.js REASON)
const PLAIN = {
  'room-full': 'THAT ROOM IS FULL', 'server-full': 'THE SERVER IS FULL', 'build-mismatch': 'THE GAME WAS UPDATED - RELOAD THE PAGE',
  'protocol-version': 'THE GAME WAS UPDATED - RELOAD THE PAGE', 'already-seated': 'YOU ALREADY HAVE A SEAT', 'seat-taken': 'SOMEONE ELSE HAS THAT SEAT',
  'ai-control-off': 'TAKE A SEAT TO CHANGE THE AI',
  'no-free-seat': 'NO FREE SEAT RIGHT NOW', 'bad-seat': 'THAT SEAT DOES NOT EXIST', 'not-your-seat': 'THAT IS NOT YOUR SEAT', 'not-seated': 'YOU DO NOT HAVE A SEAT',
  'team-choice-off': 'THIS SERVER PICKS YOUR TEAM', 'no-such-room': 'THAT ROOM IS GONE', 'room-closed': 'THAT ROOM JUST CLOSED', 'room-limit': 'TOO MANY ROOMS ON THIS SERVER',
  'rate-limit': 'SLOW DOWN A LITTLE', auth: 'THE SERVER REFUSED YOU', 'resume-expired': 'YOUR SEAT WAS GIVEN UP', 'not-in-room': 'JOIN A ROOM FIRST',
  'bad-style': 'THAT STYLE IS NOT AVAILABLE', spectator: 'SPECTATORS CANNOT DO THAT', 'admin-disabled': 'ADMIN TOOLS ARE OFF', 'not-admin': 'ADMIN ONLY',
  already: 'ALREADY DONE', 'room-error': 'THE ROOM HIT A PROBLEM', malformed: 'THE SERVER DID NOT UNDERSTAND THAT', 'tick-window': 'TOO FAR BEHIND - CATCHING UP', 'bad-frame': 'THAT INPUT WAS REFUSED',
  'hello-first': 'CONNECTING - TRY AGAIN',
};
export function plainReject(r) {
  const reason = typeof r === 'string' ? r : r?.reason;
  if (!reason) return 'SOMETHING WENT WRONG';
  return PLAIN[reason] || clean(String(reason).replace(/[-_]/g, ' '), 32, 'SOMETHING WENT WRONG');
}
export const NEEDS_RELOAD = new Set(['build-mismatch', 'protocol-version']);
