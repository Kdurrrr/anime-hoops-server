// SNIPER's Awakening cinematic: TOTAL STAR ALIGNMENT (directive s.7; video research "SNIPER" s.3: the glasses push,
// the stars connecting over him, the green eye, the two subtitle lines, one white-gold frame, the title). The video's
// ~9 s cutscene is kept to config awaken.cineDur (3.9 s) with the same beats, and the anim.md tone for SNIPER: calm and
// precise, long eases, no shake, no slams, one flash. Skippable by any ability key / Space / Enter (anim/cine.js).
// Played from 'awaken:start' for any athlete wearing SNIPER (main.js plays no awakening cinematic itself). Every drawing
// is deterministic per time (no Math.random) and whole-pixel. Presentation only.
import { PPF, HZ } from '../../../config.js';
import { pxLine } from '../../anim/util.js';
import { ring } from '../../../pixel.js';
import { ID, IDS } from './index.js';
import { CFG, PAL as C } from './config.js';

const scr = (p, z = 0) => ({ x: Math.round(p.pos.x * PPF), y: Math.round((p.pos.y - ((p.z || 0) + z) * HZ) * PPF) });
// the constellation over him (px offsets from the feet): seven stars, drawn in order, then closed
const STARS = [[-38, -50], [-20, -66], [2, -58], [22, -72], [40, -50], [18, -34], [-12, -40]];
// a 4-point star of radius r (whole pixels)
function star(ctx, x, y, r, col, core = '#ffffff') {
  ctx.fillStyle = col; ctx.fillRect(x - r, y, r * 2 + 1, 1); ctx.fillRect(x, y - r, 1, r * 2 + 1);
  if (r > 2) { ctx.fillRect(x - 1, y - 1, 3, 3); }
  ctx.fillStyle = core; ctx.fillRect(x, y, 1, 1);
}
// a dotted line: every other pixel group (the line "being drawn" to frac f)
function link(ctx, ax, ay, bx, by, f, col) {
  const x = ax + (bx - ax) * f, y = ay + (by - ay) * f;
  pxLine(ctx, ax, ay, Math.round(x), Math.round(y), col);
}

export function buildCine(anime, me) {
  const D = CFG.awaken.cineDur, fx = anime.fx;
  const sfx = (name, at, o = {}) => ({ type: 'call', at, fn: () => fx?.sfx?.(name, null, null, { v: o.v ?? 1, pitch: o.pitch ?? 1 }) });
  // 0.3 - 1.65: the stars appear one by one and connect, the reticle rings close in, one glint off the lenses
  const sky = (ctx, cam, t) => {
    const c = scr(me), per = 0.15, n = Math.min(STARS.length, Math.floor(t / per) + 1);
    for (let i = 1; i < n; i++) {
      const [ax, ay] = STARS[i - 1], [bx, by] = STARS[i], f = Math.min(1, (t - i * per) / per + 1);
      link(ctx, c.x + ax, c.y + ay, c.x + bx, c.y + by, f, C.paleGold);
    }
    if (n === STARS.length && t > 1.1) link(ctx, c.x + STARS[6][0], c.y + STARS[6][1], c.x + STARS[0][0], c.y + STARS[0][1], Math.min(1, (t - 1.1) / 0.15), C.gold);
    for (let i = 0; i < n; i++) {
      const [sx, sy] = STARS[i], tw = ((t * 6 + i) | 0) % 3 === 0 ? 2 : 1;
      star(ctx, c.x + sx, c.y + sy, i === n - 1 ? 3 : tw, C.gold);
    }
    // the reticle closing on him: three rings shrinking to rest, cross ticks on the outer one
    const k = Math.min(1, t / 1.2), e = 1 - (1 - k) * (1 - k);
    for (let r = 0; r < 3; r++) ring(ctx, c.x, c.y - 26, Math.round((46 - r * 9) - e * (18 - r * 3)), r === 1 ? C.emerald : C.gold);
    const R = Math.round(46 - e * 18);
    ctx.fillStyle = C.mint;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.fillRect(c.x + dx * (R + 2) - (dy ? 0 : 0), c.y - 26 + dy * (R + 2), dx ? 4 : 1, dy ? 4 : 1);
    // the lens glint as the glasses are pushed up (0.55 - 0.85)
    if (t > 0.25 && t < 0.6) { const h = scr(me, 6.1), g = Math.round(3 - Math.abs(t - 0.42) * 14); if (g > 0) star(ctx, h.x + 2, h.y, g, C.glint); }
  };
  // 0 - 2.1: the gold sigil on the floor under him, spinning slowly (the constellation glyph, drawn by hand)
  const sigil = (ctx, cam, t) => {
    const c = scr(me), a0 = t * 0.6, n = 7, r = 22;
    let px0 = 0, py0 = 0;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 * 3, x = Math.round(c.x + Math.cos(a) * r), y = Math.round(c.y + Math.sin(a) * r * 0.5);
      if (i) pxLine(ctx, px0, py0, x, y, C.forest);
      px0 = x; py0 = y;
    }
    ring(ctx, c.x, c.y, r + 3, C.gold);
  };
  // 2.95 - 3.9: the stars settle into the aura: a ring of seven small stars turning around him
  const settle = (ctx, cam, t) => {
    const c = scr(me), k = Math.min(1, t / 0.5);
    for (let i = 0; i < 7; i++) {
      const a = t * 1.4 + (i / 7) * Math.PI * 2, r = 30 - k * 12;
      star(ctx, Math.round(c.x + Math.cos(a) * r), Math.round(c.y - 20 + Math.sin(a) * r * 0.45), 1, i % 2 ? C.gold : C.mint);
    }
  };
  const shots = [
    { type: 'letterbox', at: 0, dur: D, ease: 0.4 },
    { type: 'focus', at: 0, dur: D, on: me, ease: 0.95 },
    { type: 'dim', at: 0, dur: 2.1, around: me, alpha: 0.5, r: 64, ease: 0.5 },
    sfx('sniper.awaken', 0),
    { type: 'pose', at: 0.1, name: 'glassesAdjust', dur: 1.1 },
    { type: 'draw', layer: 'air', at: 0, dur: 2.1, draw: sigil },
    { type: 'draw', layer: 'air', at: 0.3, dur: 1.35, draw: sky },
    { type: 'punch', at: 0.55, dur: 1.0, on: me },
    sfx('sniper.tick', 0.62, { v: 0.7 }),
    { type: 'subtitle', at: 0.9, dur: 0.7, text: 'Victory is inevitable.', pal: ['#fff6d8', C.gold] },
    { type: 'panel', kind: 'face', at: 1.65, dur: 0.55, bg: C.ink, shadow: 0.55, glint: C.gold, mouth: 'set' },
    { type: 'panel', kind: 'eye', at: 2.2, dur: 0.7, tint: [0, 1], tintT: [0.15, 0.6], col: C.trail, sparkle: true },
    { type: 'subtitle', at: 2.2, dur: 0.7, text: 'WHEN THE STARS ALIGN!', pal: ['#ffffff', C.gold] },
    sfx('sniper.tick', 2.3, { v: 0.8, pitch: 1.5 }),
    { type: 'flash', at: 2.9, dur: 0.05, col: '#fff6d8' },
    sfx('sniper.align', 2.9),
    { type: 'title', at: 2.95, dur: 0.6, text: 'TOTAL STAR ALIGNMENT', pal: ['#ffffff', C.gold], scale: 3, slam: false },
    { type: 'draw', layer: 'air', at: 2.95, dur: D - 2.95, draw: settle },
    { type: 'pose', at: 3.5, name: 'calmShot', dur: 0.4 },
  ];
  return { name: 'sniper.starAlignment', who: me, dur: D, freeze: 0, skippable: true, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    if (e.style?.id !== ID || e.awakening?.id !== IDS.awaken || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'sniper cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
