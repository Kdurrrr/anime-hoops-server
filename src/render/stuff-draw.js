// People's things, in the world: bags, bottles, phones, headphones... (population/stuff.js says what each
// person brings, population/embody.js where it goes down). Pixel sprites painted once per kind and colour
// (the map art rules: a dark outline, light from the upper left, shades from the item's own colour, a
// contact shadow), drawn depth-sorted with everything else, on a bench seat or on the floor.
import { P, PPF } from '../config.js';

const OUT = '#120e16';
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const shade = (c, k) => { const [r, g, b] = hex(c); const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(r)},${f(g)},${f(b)})`; };

// one char per pixel: o outline, b body, B dark body, H light, P pocket, z zipper, c cap, S screen, L logo,
// w white, g grey, k black, r red, m metal
const MAPS = {
  backpack: ['...oooo...', '..o.oo.o..', '.oHHHHHHo.', 'oHbbbbbbBo', 'oHbPPPPbBo', 'obbPzzPbBo', 'obbPPPPbBo', 'obbbbbbbBo', 'oBbbbbbBBo', '.oBBBBBBo.', '..oooooo..'],
  duffel: ['....oooooo....', '..oo......oo..', '.oHHHHHHHHHHo.', 'oHbbbbbbbbbbBo', 'oBbbbbLLbbbbBo', 'oBbbbbbbbbbbBo', '.oBBBBBBBBBBo.', '..oooooooooo..'],
  bottle: ['.cc.', '.oo.', 'oHbo', 'oHbo', 'oHbo', 'oHbo', 'oHbo', 'obbo', '.oo.'],
  jug: ['..cc..', '.oooo.', 'oHbbbo', 'oHbbbbo', 'oHbbbbo', 'oHbbbbo', 'obbbbbo', '.ooooo.'],
  phone: ['ooo', 'oSo', 'oSo', 'oSo', 'ooo'],
  headphones: ['.ooooo.', 'o.....o', 'o.....o', 'bb...bb', 'Bb...bB'],
  towel: ['oooooooo', 'obbHHbbo', 'obbHHbbo', 'oBBBBBBo', 'oooooooo'],
  slides: ['oo..oo.', 'brbobr.', 'bbbobbb', 'obboobb', '.oo..oo'].map((r) => r.replace(/r/g, 'H')),
  speaker: ['.oooooo.', 'okgkgkgo', 'okkgkkgo', 'okgkgkgo', '.oooooo.'],
  cooler: ['..oooooo..', '.oHHHHHHo.', 'owwwwwwwwo', 'obbbbbbbbo', 'obbbbbbbbo', 'oBbbbbbbBo', 'oBBBBBBBBo', 'oooooooooo'],
  tote: ['.o....o.', 'o.o..o.o', 'oooooooo', 'oHbbbbBo', 'oHbbbbBo', 'oHbLLbBo', 'oBbbbbBo', 'oooooooo'],
  camerabag: ['.oooooo.', 'oHHHHHHo', 'obbbbbbo', 'obgggbbo', 'oBbbbbBo', 'oooooooo'],
  tripod: ['.ooo.', '.omo.', '..m..', '..m..', '.m.m.', '.m.m.', 'm...m', 'm...m', 'o...o'],
  cup: ['rrr', 'www', 'www', 'oww', '.o.'].map((r) => r),
  keys: ['mm.', 'mmm', '.m.'],
  board: ['.ooooooooooo.', 'oHbbbbbbbbbBo', '.ok.......ko.'],
};
const sprites = new Map();
function sprite(item) {
  const key = `${item.kind}|${item.color || ''}|${item.small ? 1 : 0}`;
  let c = sprites.get(key); if (c) return c;
  const rows = MAPS[item.kind] || MAPS.backpack, col = item.color || '#3a3a3a';
  const pal = { o: OUT, b: col, B: shade(col, -0.32), H: shade(col, 0.35), P: shade(col, -0.14), L: shade(col, 0.55), z: '#d8d8e0', c: '#3a3a44', S: '#2a3a55', w: '#f2f2f6', g: '#7a7a88', k: '#1b1b22', r: '#e0464f', m: '#b8bcc8' };
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length, s = item.small ? 0.8 : 1;
  c = document.createElement('canvas'); c.width = w; c.height = h + 1;
  const x = c.getContext('2d');
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = pal[ch] || ch; x.fillRect(i, j, 1, 1); }));
  // contact shadow along the bottom
  x.fillStyle = 'rgba(20,14,30,0.35)'; for (let i = 1; i < w - 1; i++) if (rows[h - 1][i] !== '.' || rows[h - 2]?.[i] !== '.') x.fillRect(i, h, 1, 1);
  c.scale = s;
  sprites.set(key, c);
  return c;
}

// where each item sits in a stash, in feet from its anchor (a bench seat runs along `axis`; on the floor
// they're a little heap)
function layout(stash) {
  const n = stash.items.length, ax = stash.axis || { x: 1, y: 0 }, out = [];
  stash.items.forEach((it, i) => {
    const big = i === 0, k = big ? 0 : i % 2 ? 1 : -1, d = big ? 0 : 0.45 + 0.15 * Math.floor((i - 1) / 2);
    const fwdy = stash.floor ? (big ? 0 : 0.25 * ((i % 3) - 1)) : 0.12 * ((i % 2) * 2 - 1);
    out.push({ it, x: stash.x + ax.x * k * d, y: stash.y + ax.y * k * d + fwdy * (stash.axis ? Math.abs(ax.x) : 1), z: stash.z || 0 });
  });
  void n;
  return out;
}

// the drawables for every stash in view: [{ y, draw }] (main.js sorts them in with everything else)
export function stuffDrawables(stashes, view) {
  const out = [];
  for (const st of stashes) {
    if (st.x < view.x0 - 4 || st.x > view.x1 + 4 || st.y < view.y0 - 4 || st.y > view.y1 + 8) continue;
    for (const L of layout(st)) {
      const spr = sprite(L.it), at = P(L.x, L.y, L.z);
      out.push({ y: L.y + 0.02, draw: (ctx) => { const w = spr.width, h = spr.height; ctx.drawImage(spr, Math.round(at.x - w / 2), Math.round(at.y - h + 1)); } });
    }
  }
  return out;
}
export const STUFF_PPF = PPF;
