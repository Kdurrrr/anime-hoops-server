// The lookbook (dev): every wardrobe item on a posed puppet, and every fit on a few people, drawn with
// the game's own renderer. Browser only.
//   itemSheet({ cols, scale })   every catalog item: front / side (walking) / back
//   fitSheet({ seeds, scale })   every fit x seeds, front and back
//   person(look, facing, walk)   one posed puppet canvas (for anything else)
// Save one: fetch('/__shot?name=wardrobe_items', { method: 'POST', body: canvas.toDataURL('image/png') })
import { Player } from '../rig.js';
import { PPF } from '../config.js';
import { drawPlayers } from '../draw-player.js';
import { pixelText, PAL } from '../render/pixelfont.js';
import { ITEMS, SLOTS } from './catalog.js';
import { FITS } from './fits.js';
import { rollOutfit, applyOutfit, sampleItem } from './dress.js';

const BODY = { heightIn: 70, weightLb: 168, wingspanIn: 72, legRatio: 0.52, shoulderWidthIn: 18, hipWidthIn: 11, handSpanIn: 8.6, dominantHand: 'R', speed: 50, accel: 50, agility: 55, balance: 55, coordination: 50, strength: 45, reactionMs: 240, ballHandle: 20, vertical: 30 };
const BASE = { skin: '#c98d62', hair: '#2b2a4a', hairStyle: 'short', eyes: '#3a2a1a', chibi: 0.8, mannequin: false, blinkOff: 1 };
const CW = 30, CH = 44;

// one posed person on a small canvas (facing: radians; PI/2 = toward the camera)
export function person(look, facing = Math.PI / 2, walk = false, body = BODY) {
  const p = new Player({ x: 50, y: 50, facing, look, stats: body });
  p.time = 1;
  const dir = walk ? { x: Math.cos(facing), y: Math.sin(facing) } : { x: 0, y: 0 };
  for (let k = 0; k < (walk ? 26 : 20); k++) p.update(1 / 60, { dir, speed: walk ? 4 : 0, sprint: false, moves: [] });
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  drawPlayers(c.getContext('2d'), [p], { x: p.pos.x * PPF - CW / 2, y: p.pos.y * PPF - CH + 7 });
  return c;
}

// the plain outfit an item is shown on (a hood needs a hoodie under it; leg gear needs shorts)
function showcase(id) {
  const it = ITEMS[id];
  const wear = {
    top: { id: it.slot === 'head' && it.needsHood ? 'hoodie' : 'tee', c: [it.needsHood ? '#2f5fd0' : '#b4b4be'] },
    bottom: { id: 'meshShorts', c: ['#45475a', '#9a9aa6'] },
    shoes: { id: 'sneakers', c: ['#f5f3ee', '#9a9aa6'] },
  };
  const s = sampleItem(id, [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7));
  if (id === 'hood') s.c = ['#2f5fd0', '#2f5fd0'];
  if (id === 'umbrella') s.v = { ...s.v, open: true };
  wear[it.slot] = { id, c: s.c, v: s.v || {} };
  return applyOutfit({ ...BASE }, { fit: 'lookbook', wear, socks: '#f5f3ee', number: 23 });
}
const scaled = (src, k) => { const c = document.createElement('canvas'); c.width = src.width * k; c.height = src.height * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height); return c; };

export function itemSheet({ cols = 6, scale = 3, ids = Object.keys(ITEMS), bg = '#3a7f74' } = {}) {
  const cellW = CW * 3 + 4, cellH = CH + 10, rows = Math.ceil(ids.length / cols);
  const c = document.createElement('canvas'); c.width = cols * cellW; c.height = rows * cellH;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  ids.forEach((id, i) => {
    const cx = (i % cols) * cellW, cy = Math.floor(i / cols) * cellH, look = showcase(id);
    x.drawImage(person(look, Math.PI / 2 + 0.45), cx, cy);
    x.drawImage(person(look, 0, true), cx + CW, cy);
    x.drawImage(person(look, -Math.PI / 2), cx + CW * 2, cy);
    const t = pixelText(id, PAL.white, { lower: true });
    x.drawImage(t, cx + 2, cy + CH - 1);
  });
  return scale > 1 ? scaled(c, scale) : c;
}

export function fitSheet({ seeds = 4, scale = 3, fits = Object.keys(FITS), ctx = { map: 'beach', hour: 15 }, bg = '#3a7f74' } = {}) {
  const cellW = CW * 2, labelW = 64, cellH = CH + 2;
  const c = document.createElement('canvas'); c.width = labelW + seeds * cellW; c.height = fits.length * cellH;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  fits.forEach((f, r) => {
    const y = r * cellH;
    x.drawImage(pixelText(f, PAL.white, { lower: true }), 2, y + CH / 2 - 5);
    for (let s = 0; s < seeds; s++) {
      const female = s % 2 === 1;
      const base = { ...BASE, hairStyle: female ? ['ponytail', 'long', 'bun', 'afro'][s % 4] : ['short', 'buzz', 'afro', 'spiky'][s % 4], skin: ['#f6d2b5', '#8f5a3a', '#d39a72', '#6a4028'][s % 4], hair: ['#1d1714', '#4a2f22', '#2b2a4a', '#c99a4a'][s % 4] };
      if (f === 'kid') base.chibi = 0.86;
      const o = rollOutfit(f, 1000 + s * 7717 + r * 31, { sex: female ? 'f' : 'm', age: f === 'kid' ? 10 : f === 'oldHead' || f === 'retired' ? 58 : 24, hairStyle: base.hairStyle, skin: base.skin, loud: 0, playing: true }, ctx);
      const look = applyOutfit(base, o);
      const body = f === 'kid' ? { ...BODY, heightIn: 54, weightLb: 80, wingspanIn: 54, shoulderWidthIn: 13, hipWidthIn: 9 } : BODY;
      x.drawImage(person(look, Math.PI / 2, false, body), labelW + s * cellW, y);
      x.drawImage(person(look, -Math.PI / 2, false, body), labelW + s * cellW + CW, y);
    }
  });
  return scale > 1 ? scaled(c, scale) : c;
}

export async function saveSheets() {
  const shot = (name, canvas) => fetch(`/__shot?name=${name}`, { method: 'POST', body: canvas.toDataURL('image/png') });
  await shot('wardrobe_items', itemSheet());
  await shot('wardrobe_fits', fitSheet());
  return ['.shots/wardrobe_items.png', '.shots/wardrobe_fits.png'];
}
export { SLOTS };
