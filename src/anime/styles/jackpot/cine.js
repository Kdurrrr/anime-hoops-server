// JACKPOT's Awakening cinematic: ALL IN (directive s.6.6; anim.md s.7 "extravagant, a slow build then a burst; poses
// held a beat, symbols orbit and tumble"). ~3.6 s (the video's 8-12 s, cut to keep play moving), skippable by any
// ability key / Space / Enter (anim/cine.js). Played from 'awaken:start' for ANY athlete wearing JACKPOT (main.js plays
// no awakening cinematic itself).
// Beats: the lights dim and he gathers (cards rise and orbit him, chips stack at his feet) 1.05 s -> the hands panel
// (the deck fanned) 0.5 -> the face with the grin 0.5 -> black 0.25 -> the eye floods emerald 0.65 ("Everything on the
// table.") -> one gold frame -> the grin silhouette + ALL IN 0.45 -> chips shoved forward, back to play on a punch-in.
// Every drawing is whole-pixel and deterministic per time quantum (a hash, no Math.random).
import { PPF, HZ } from '../../../config.js';
import { PAL } from './config.js';
import { drawSymbol } from './slot.js';

const hsh = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
const scr = (p) => ({ x: Math.round(p.pos.x * PPF), y: Math.round((p.pos.y - (p.z || 0) * HZ) * PPF) });
export const DUR = 3.6;

// a playing card seen edge-on as it turns (w from |cos flip|), gold rim, face or purple back
function card(ctx, x, y, flip, i) {
  const f = Math.abs(Math.cos(flip)), w = Math.max(1, Math.round(5 * f));
  ctx.fillStyle = PAL.ink; ctx.fillRect(x - ((w + 2) >> 1), y - 4, w + 2, 9);
  ctx.fillStyle = f > 0.3 ? PAL.gold : PAL.gold2; ctx.fillRect(x - ((w + 2) >> 1) + 1, y - 3, w, 7);
  ctx.fillStyle = Math.cos(flip) > 0 ? '#fff6e8' : PAL.purple; ctx.fillRect(x - (w >> 1), y - 2, Math.max(1, w - 1), 5);
  if (f > 0.5 && Math.cos(flip) > 0) { ctx.fillStyle = i % 2 ? PAL.red : PAL.ink; ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y - 1, 1, 1); }
}
// a chip seen from above: a squashed disc with an edge stripe
function chip(ctx, x, y, col) {
  ctx.fillStyle = PAL.ink; ctx.fillRect(x - 3, y - 1, 7, 4);
  ctx.fillStyle = col; ctx.fillRect(x - 2, y - 1, 5, 3);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x - 2, y + 1, 1, 1); ctx.fillRect(x + 2, y + 1, 1, 1);
}
const CHIPS = [PAL.red, PAL.green, PAL.purple, '#2a2a3a'];

export function buildCine(anime, me) {
  const fx = anime.fx, face = me.bodyFacing ?? me.facing ?? 0;
  // 0.15-1.05: cards rise from the floor and orbit him faster and wider; chips stack up at his feet
  const gather = (ctx, cam, t) => {
    const c = scr(me), n = 7, R0 = 8 + Math.min(1, t / 0.7) * 18;
    for (let i = 0; i < n; i++) {
      const a = t * (2 + t * 1.6) + (i / n) * Math.PI * 2, rise = Math.min(1, t * 2.2 - i * 0.08);
      if (rise <= 0) continue;
      card(ctx, Math.round(c.x + Math.cos(a) * R0), Math.round(c.y - 4 - rise * 22 + Math.sin(a) * R0 * 0.45), t * 7 + i, i);
    }
    const stacks = Math.min(4, Math.floor(t * 5));
    for (let s = 0; s < stacks; s++) {
      const sx = c.x + (s - 1.5) * 9, h = 1 + Math.min(5, Math.floor((t - s * 0.2) * 9));
      for (let j = 0; j < h; j++) chip(ctx, Math.round(sx), c.y + 6 - j * 2, CHIPS[(s + j) % 4]);
    }
    // two dice tumbling past
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.9 + i * 0.5) % 1, x = Math.round(c.x - 30 + i * 52 + Math.sin(u * 6) * 6), y = Math.round(c.y - 50 + u * 46 - Math.sin(u * Math.PI) * 18);
      drawSymbol(ctx, 'die', x, y, 1);
    }
  };
  // 3.05-3.6: the shove - chips slide out in front of him in a fan, gold sevens pop up over his head
  const shove = (ctx, cam, t) => {
    const c = scr(me), k = Math.min(1, t / 0.25);
    for (let i = 0; i < 12; i++) {
      const a = face + (i / 11 - 0.5) * 1.6, r = 6 + k * (14 + hsh(i * 13) * 14);
      chip(ctx, Math.round(c.x + Math.cos(a) * r), Math.round(c.y + 4 + Math.sin(a) * r * 0.5), CHIPS[i % 4]);
    }
    for (let i = 0; i < 3; i++) drawSymbol(ctx, 'seven', c.x - 14 + i * 10, Math.round(c.y - 60 - k * 6 + (i === 1 ? -3 : 0)), 1);
  };
  const sfx = (name, at, v = 1, pitch = 1) => ({ type: 'call', at, fn: () => fx?.sfx?.(name, null, null, { v, pitch }) });
  const shots = [
    { type: 'letterbox', at: 0, dur: DUR, size: 0.12, ease: 0.3 },
    { type: 'focus', at: 0, dur: DUR, on: me, ease: 0.7 },
    { type: 'dim', at: 0, dur: 1.05, around: me, alpha: 0.65, r: 52, ease: 0.3 },
    { type: 'pose', at: 0, name: 'gatherPower', dur: 1.0 },
    { type: 'draw', layer: 'air', at: 0.15, dur: 0.9, draw: gather },
    sfx('jackpot.rattle', 0.15, 0.8), sfx('jackpot.card', 0.35, 0.6), sfx('jackpot.card', 0.55, 0.6, 1.1), sfx('jackpot.chips', 0.75, 0.7),
    { type: 'panel', kind: 'hands', at: 1.05, dur: 0.5, bg: '#123a26', lines: PAL.gold2, col: PAL.teal, slide: 'right' },
    sfx('jackpot.card', 1.05, 0.9, 0.9),
    { type: 'panel', kind: 'face', at: 1.55, dur: 0.5, bg: PAL.deep, lines: '#0a4a2c', shadow: 1, glint: PAL.gold, mouth: 'grin' },
    { type: 'black', at: 2.05, dur: 0.25 },
    { type: 'panel', kind: 'eye', at: 2.3, dur: 0.65, tint: [0, 1], tintT: [0.12, 0.45], col: PAL.green, sparkle: true },
    { type: 'subtitle', at: 2.3, dur: 0.65, text: 'Everything on the table.', pal: ['#fff6c8', PAL.gold] },
    sfx('jackpot.tick', 2.3, 0.5), sfx('jackpot.tick', 2.45, 0.5), sfx('jackpot.tick', 2.62, 0.5), sfx('jackpot.stop', 2.85, 0.8),
    { type: 'flash', at: 2.95, dur: 0.05, col: '#ffe9a0' },
    { type: 'impulse', at: 3.0, dy: 6 },
    { type: 'panel', kind: 'silhouette', at: 3.0, dur: 0.45, bg: PAL.green, grin: true },
    { type: 'title', at: 3.05, dur: 0.4, text: 'ALL IN', pal: ['#fff6c8', PAL.gold], scale: 4, y: 0.8 },
    sfx('jackpot.allIn', 2.95, 1),
    { type: 'draw', layer: 'air', at: 3.05, dur: 0.55, draw: shove },
    { type: 'punch', at: 3.45, dur: 0.15, on: me },
    { type: 'pose', at: 3.45, name: 'lowBounce', dur: 0.15 },
  ];
  return { name: 'jackpot.allIn', who: me, dur: DUR, freeze: 0, skippable: true, minSkip: 0.2, shots };
}

export function installCine(anime) {
  const bus = anime.layer?.bus;
  if (!bus) return null;
  const off = bus.on('awaken:start', (e) => {
    const id = e.style?.id ?? anime.layer.styleOf?.(e.who)?.id;
    if (id !== 'jackpot' || !e.who || !anime.anim?.playCine) return;
    try { anime.anim.playCine(buildCine(anime, e.who)); } catch (err) { anime.layer.report?.(err, 'jackpot cine'); }
  });
  return { off, build: (p) => buildCine(anime, p) };
}
export const install = installCine;
