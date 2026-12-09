// LOCK's Awakening cinematic: ONLY DEFENDER (directive s.8; video research: the grey smoke / monochrome ~4 s, then the
// violet flood, flames and lightning, vertical white-violet light bars, the pink lens ring, the title). ~4 s
// (config awaken.cine), skippable (anim/cine.js: C V B T G, Space, Enter).
// Heavy and deliberate: everything eases in slowly. Grey first - the world drains to manga ink while the arms rise wide
// and a pressure field of hex panels and chains closes in around him -> his grey silhouette with violet eyes -> black
// 0.35 s -> one violet frame, the big downward impulse, the nearest opponent leans back against it -> everyone a black
// shape on violet, light bars, the pink lens ring -> ONLY DEFENDER under a punch-in.
// Played from 'awaken:start' for any athlete wearing LOCK (main.js plays no awakening cinematic itself). Every drawing
// is deterministic per time quantum (a hash, no Math.random) and whole-pixel.
import { PPF, HZ } from '../../../config.js';
import C from './config.js';

const P = { deep: '#5b28d7', electric: '#a44dff', lavender: '#e2caff', ink: '#170c2c', core: '#f6ecff', rim: '#e070ff', flood: '#9a50ff', pink: '#ff60d0', grey: '#9a9a9a', dgrey: '#5e5e5e' };
const hsh = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
const scr = (p) => ({ x: Math.round(p.pos.x * PPF), y: Math.round((p.pos.y - (p.z || 0) * HZ) * PPF) });
function line(ctx, x0, y0, x1, y1, col) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, n = 0;
  ctx.fillStyle = col;
  for (;;) { ctx.fillRect(x0, y0, 1, 1); if ((x0 === x1 && y0 === y1) || ++n > 500) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
function hex(ctx, x, y, r, col, sq = 0.55) {
  let px0 = 0, py0 = 0;
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * sq; if (i) line(ctx, px0, py0, px, py, col); px0 = px; py0 = py; }
}

export function buildCine(anime, me) {
  const D = C.awaken.cine, fx = anime.fx;
  const others = (anime.layer?.engine?.opponentsOf?.(me) || []).slice().sort((a, b) => Math.hypot(a.pos.x - me.pos.x, a.pos.y - me.pos.y) - Math.hypot(b.pos.x - me.pos.x, b.pos.y - me.pos.y));
  const other = others[0] || null;
  // Phase 1 (0 - 2.1): the pressure field closing in - hex panels on a ring that shrinks, chains drawn taut toward him
  const pressure = (ctx, cam, t, u) => {
    const c = scr(me), q = (t * 12) | 0, k = Math.min(1, u * 1.4);
    const R = 90 - 52 * k;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + t * 0.25, x = c.x + Math.cos(a) * R, y = c.y - 10 + Math.sin(a) * R * 0.55;
      hex(ctx, x, y, 5 + (i % 3), i % 2 ? P.dgrey : P.grey);
      if (i % 2 === 0) {                    // a chain: links from the panel toward him
        const n = 6, dx = (c.x - x) / n, dy = (c.y - 12 - y) / n;
        for (let j = 1; j < n; j++) { ctx.fillStyle = j % 2 ? P.grey : P.dgrey; ctx.fillRect(Math.round(x + dx * j) - 1, Math.round(y + dy * j) - 1, j % 2 ? 3 : 2, 2); }
      }
    }
    // grey smoke at the feet, rising
    for (let i = 0; i < 14; i++) { const s = q * 31 + i * 17, a = hsh(s) * Math.PI * 2, r = 6 + hsh(s + 1) * 26, h = hsh(s + 2) * 18 * k; ctx.fillStyle = hsh(s + 3) < 0.5 ? P.grey : P.dgrey; ctx.fillRect(Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * r * 0.5 - h), 2, 2); }
  };
  // Phase 2 (2.45 - 4.0): violet flames and lightning around him, the lens ring
  const flames = (ctx, cam, t, u) => {
    const c = scr(me), q = (t * 20) | 0;
    for (let i = 0; i < 18; i++) {
      const s = q * 43 + i * 29, a = (i / 18) * Math.PI * 2, r = 12 + hsh(s) * 6, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r * 0.5, h = 8 + hsh(s + 1) * 16;
      line(ctx, x, y, x + (hsh(s + 2) - 0.5) * 6, y - h, i % 3 ? P.electric : P.rim);
      ctx.fillStyle = P.core; ctx.fillRect(Math.round(x), Math.round(y - 1), 1, 1);
    }
    for (let i = 0; i < 3; i++) {             // short branching lightning off the shoulders
      const s = q * 11 + i * 7; let x = c.x + (i - 1) * 6, y = c.y - 24, a = -Math.PI / 2 + (hsh(s) - 0.5) * 2;
      for (let j = 0; j < 4; j++) { const nx = x + Math.cos(a) * 6, ny = y + Math.sin(a) * 6; line(ctx, x, y, nx, ny, j ? P.lavender : P.core); x = nx; y = ny; a += (hsh(s + j) - 0.5) * 1.6; }
    }
  };
  // the pink lens ring and the vertical light bars (screen layer, over the silhouettes)
  const bars = (ctx, W, H, t, u) => {
    for (let i = 0; i < 9; i++) {
      const x = Math.round(((i * 53 + t * 30 * (i % 2 ? 1 : -1)) % W + W) % W), w = 2 + (i % 3) * 2;
      ctx.globalAlpha = (0.35 + (i % 3) * 0.15) * Math.min(1, u * 4); ctx.fillStyle = i % 2 ? P.rim : P.core; ctx.fillRect(x, 0, w, H);
    }
    ctx.globalAlpha = Math.max(0, 0.9 - u);
    const cx = Math.round(W / 2), cy = Math.round(H * 0.45), r = Math.round(18 + u * 60);
    ctx.fillStyle = P.pink;
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * 0.9), 2, 2); }
    ctx.globalAlpha = 1;
  };
  const sfx = (name, at, v = 1) => ({ type: 'call', at, fn: () => fx?.sfx(name, null, null, { v }) });
  const shots = [
    { type: 'letterbox', at: 0, dur: D, ease: 0.5 },
    { type: 'focus', at: 0, dur: D, on: me, ease: 1.1 },
    { type: 'mono', at: 0, dur: 2.1, manga: true, ease: 0.45 },
    { type: 'dim', at: 0, dur: 2.1, around: me, alpha: 0.5, r: 46, ease: 0.5 },
    { type: 'pose', at: 0.2, name: 'handsUpWide', dur: D - 0.2, opts: { in: 0.5, out: 0.3 } },
    { type: 'draw', layer: 'air', at: 0, dur: 2.1, draw: pressure },
    sfx('lock.awakenLow', 0),
    { type: 'impulse', at: 0.75, dy: 3 },
    sfx('lock.clampsLock', 0.75, 0.7),
    { type: 'panel', kind: 'silhouette', at: 1.3, dur: 0.8, bg: P.grey, eyes: P.rim, lines: P.dgrey, slide: 'up', slideT: 0.2 },
    { type: 'black', at: 2.1, dur: 0.35 },
    { type: 'flash', at: 2.45, dur: 0.05, col: P.flood },
    sfx('lock.awakenBoom', 2.45),
    { type: 'impulse', at: 2.5, dy: 8 },
    { type: 'silhouettes', at: 2.5, dur: 0.95, bg: '#3a1a9a', eyes: P.rim },
    { type: 'draw', layer: 'air', at: 2.45, dur: D - 2.45, draw: flames },
    { type: 'draw', layer: 'top', at: 2.5, dur: 0.95, draw: bars },
    { type: 'title', at: 2.65, dur: 0.85, text: 'ONLY DEFENDER', pal: ['#f4e8ff', P.flood], scale: 3 },
    { type: 'punch', at: 2.5, dur: D - 2.5, on: me },
  ];
  if (other) shots.push({ type: 'react', at: 2.5, who: other, fn: 'resist', dur: 1.2, opts: { dir: me } });
  return { name: 'lock.onlyDefender', who: me, dur: D, freeze: 0, skippable: true, shots };
}

export function installCine(anime, onEnd = null) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== 'lock' || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine({ ...buildCine(anime, e.who), onEnd: (r) => onEnd?.(e.who, r) }); } catch (err) { anime.layer.report?.(err, 'lock cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
