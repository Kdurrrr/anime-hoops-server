// fx/type.js - manga typography with the game's pixel font (render/pixelfont.js): slanted, outlined twice, popped in
// at whole scales, shaken, stamped. Sprites are built ONCE per (text, palette, style) and cached: never feed it a new
// string every frame (a ticking timer: cache its digits).
//
//   fx.title('ALL IN', { pal, k, rim, life, y })          big centred title ('ALL IN', '777', 'I AM SPEED'), pop-in
//   fx.moveName('LUCKY BOUNCE', { pal, rim })             bottom-left move name: slides in, holds, blinks out
//   fx.stamp('CRASH!', x, y, z, { pal, k, rim })          a comic stamp on the court (world-anchored), slams in, shakes
//   fx.label('+1', x, y, z, { pal })                      a small floating label that rises and fades
//   fx.banner('SCORE', { pal, band, k })                  a coloured band slides across with the word on it
// pal = [top, bottom] '#hex' pair (pixelfont PAL works too); rim = the outer outline colour (a second outline around
// the font's own dark one), slant 0.25 px per row (italics), k = whole-number scale.
import { pixelText } from '../../render/pixelfont.js';
import { rect } from './raster.js';
import { hash } from './util.js';

const cache = new Map();
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return c; };
export function textSprite(str, pal = ['#ffffff', '#d9d9d9'], { slant = 0.25, rim = null, bold = true, lower = false } = {}) {
  const key = `${str}|${pal}|${slant}|${rim}|${bold}|${lower}`;
  let cv = cache.get(key);
  if (cv) return cv;
  const src = pixelText(str, pal, { bold, lower }), w = src.width, h = src.height, sl = Math.round((h - 1) * slant);
  const t = canvas(w + sl, h), tx = t.getContext('2d');
  for (let j = 0; j < h; j++) tx.drawImage(src, 0, j, w, 1, Math.round((h - 1 - j) * slant), j, w, 1);
  if (rim) {
    const r = canvas(w + sl, h), rx = r.getContext('2d');
    rx.drawImage(t, 0, 0); rx.globalCompositeOperation = 'source-in'; rx.fillStyle = rim; rx.fillRect(0, 0, r.width, r.height);
    cv = canvas(w + sl + 2, h + 2);
    const cx = cv.getContext('2d');
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) cx.drawImage(r, 1 + dx, 1 + dy);
    cx.drawImage(t, 1, 1);
  } else cv = t;
  if (cache.size > 160) cache.delete(cache.keys().next().value);
  cache.set(key, cv);
  return cv;
}

export function createType(core) {
  const list = [];
  const add = (e) => { list.push(e); if (list.length > 24) list.shift(); return e; };
  const base = (kind, str, o) => ({ kind, spr: textSprite(str, o.pal || ['#ffffff', '#cfd6ff'], { slant: o.slant ?? 0.25, rim: o.rim ?? null, lower: !!o.lower }), age: -(o.delay || 0), life: o.life ?? 1.2, k: o.k || 0, x: 0, y: 0, z: 0, ref: null, seed: (Math.random() * 1e6) | 0, o });
  function title(str, o = {}) { const e = base('title', str, { rim: '#101313', life: 1.4, ...o }); e.y = o.y ?? 0.36; return add(e); }
  function moveName(str, o = {}) { for (const e of list) if (e.kind === 'move' && e.age < e.life - 0.2) e.age = e.life - 0.2; return add(base('move', str, { rim: '#101313', life: 1.5, k: 2, slant: 0.35, ...o })); }
  function stamp(str, x, y, z = 6, o = {}) { const e = base('stamp', str, { pal: ['#ff8a8a', '#e02f2f'], rim: '#ffffff', life: 0.9, k: 2, ...o }); e.x = x; e.y = y; e.z = z; return add(e); }
  function label(str, x, y, z = 7, o = {}) { const e = base('label', str, { life: 0.9, k: 1, slant: 0, ...o }); e.x = x; e.y = y; e.z = z; e.ref = o.follow || null; return add(e); }
  function banner(str, o = {}) { const e = base('banner', str, { rim: '#101313', life: 1.6, k: 3, slant: 0.3, ...o }); e.band = o.band || '#22e978'; e.y = o.y ?? 0.22; return add(e); }

  function update(dtR) { for (let i = list.length - 1; i >= 0; i--) { list[i].age += dtR; if (list[i].age >= list[i].life) list.splice(i, 1); } }
  function blit(c, e, x, y, k, clipW = 1) {
    const s = e.spr, w = Math.max(1, Math.round(s.width * clipW));
    c.drawImage(s, 0, 0, w, s.height, Math.round(x), Math.round(y), w * k, s.height * k);
  }
  const fadeOut = (e, t0 = 0.2) => { const r = e.life - e.age; return r > t0 ? 1 : Math.max(0.25, Math.round((r / t0) * 4) / 4); };
  function draw(c, W, H) {
    const rm = core.Q.reducedMotion, cam = core.cam, PPF = core.PPF;
    for (const e of list) {
      if (e.age < 0) continue;
      const s = e.spr, t = e.age;
      switch (e.kind) {
        case 'title': {
          const kk = e.k || Math.max(2, Math.min(6, Math.floor((W * 0.6) / s.width)));
          const k = rm ? kk : t < 0.05 ? kk + 2 : t < 0.1 ? kk + 1 : kk;
          const sh = !rm && t < 0.25 ? Math.round((hash(e.seed + ((t * 40) | 0)) - 0.5) * 4) : 0;
          c.globalAlpha = fadeOut(e, 0.3);
          blit(c, e, W / 2 - (s.width * k) / 2 + sh, H * e.y - (s.height * k) / 2, k);
          break;
        }
        case 'move': {
          const k = e.k, w = s.width * k, x0 = 8, slide = Math.min(1, t / 0.14), ex = 1 - (1 - slide) ** 3;
          const x = rm ? x0 : Math.round(-w + (x0 + w) * ex), y = H - 46 - s.height * k;      // (above the ability bar and its meters)
          const r = e.life - t;
          if (r < 0.2 && ((r * 30) | 0) % 2 === 0) break;                     // blink out
          c.globalAlpha = 1;
          // a slanted ink bar under the name
          c.fillStyle = e.o.bar || '#101313'; rect(c, x - 4, y + s.height * k - 3, w * Math.min(1, t / 0.2) + 10, 2);
          blit(c, e, x, y, k, Math.min(1, 0.2 + t / 0.18));
          break;
        }
        case 'stamp': {
          const kk = e.k, k = rm ? kk : t < 0.03 ? kk + 3 : t < 0.06 ? kk + 2 : t < 0.09 ? kk + 1 : kk;
          const sh = !rm && t < 0.22 ? 2 : 0, jx = sh ? Math.round((hash(e.seed + ((t * 50) | 0)) - 0.5) * 2 * sh) : 0, jy = sh ? Math.round((hash(e.seed + 9 + ((t * 50) | 0)) - 0.5) * 2 * sh) : 0;
          const X = e.x * PPF - cam.x, Y = (e.y - e.z * core.HZ) * PPF - cam.y;
          c.globalAlpha = fadeOut(e, 0.25);
          if (t < 0.14 && !rm) {
            // ink bursts around it on the slam
            c.fillStyle = '#101313';
            for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + hash(e.seed + i) * 0.5, r0 = s.width * kk * 0.55, r1 = r0 + 4 + t * 60; rect(c, X + Math.cos(a) * r1, Y + Math.sin(a) * r1 * 0.6, 2, 2); }
          }
          blit(c, e, X - (s.width * k) / 2 + jx, Y - (s.height * k) / 2 + jy, k);
          break;
        }
        case 'label': {
          if (e.ref && e.ref.pos) { e.x = e.ref.pos.x; e.y = e.ref.pos.y; }
          const X = e.x * PPF - cam.x, Y = (e.y - e.z * core.HZ) * PPF - cam.y - (rm ? 0 : Math.round(t * 12));
          c.globalAlpha = fadeOut(e, 0.35);
          blit(c, e, X - s.width / 2, Y - s.height, 1);
          break;
        }
        case 'banner': {
          const k = e.k, bh = s.height * k + 8, y = Math.round(H * e.y), r = e.life - t;
          const inK = Math.min(1, t / 0.12), outK = r < 0.15 ? r / 0.15 : 1;
          const bw = Math.round(W * (rm ? 1 : inK)), bx = r < 0.15 && !rm ? Math.round(W * (1 - outK)) : 0;
          c.globalAlpha = 1;
          c.fillStyle = '#101313'; rect(c, bx, y - 1, bw, bh + 2);
          c.fillStyle = e.band; rect(c, bx, y + 1, bw, bh - 2);
          if (t > 0.08) {
            const tw = s.width * k, slide = Math.min(1, (t - 0.08) / 0.12), tx = rm ? (W - tw) / 2 : W - (W + tw) / 2 * (1 - (1 - slide) ** 3);
            blit(c, e, tx, y + 4, k);
          }
          break;
        }
        default: break;
      }
    }
    c.globalAlpha = 1;
  }
  return { title, moveName, stamp, label, banner, update, draw, get count() { return list.length; }, clear() { list.length = 0; } };
}
