// anim/present.js - the top-down presentation kit for timelines (Agent 09, directive 08 s.4.7). Page only: these
// passes draw the shots of every running timeline of a director (timeline.js) that is presenting and not skipped.
//
// Layers (as cine.js): 'air' (world, camera transform: motion lines, the ball arc, air draws) -> 'world' (screen,
// over the world: dim, mono, flood, silhouettes, speedlines, vignette, world draws) -> the punch-in crop -> 'top'
// (black, flash, impact, panels, manga, titles, title cards, captions, top draws) -> letterbox -> subtitles.
//
// The kit (params; everything pixel-honest: fillRect on whole pixels, no filters, no smoothing):
//   zoom {on, k: 2|3}               the integer punch-in (camera.js); none under reduced motion
//   elevate {who, h, pose}          artificial height: the body is lifted (pose lift), its floor shadow stays down:
//                                   the gap reads as height from above. h ft at the peak
//   impact {frames: ['invert', 'black', 'white', '#d01818', ...], fd: 0.04}
//                                   impact frames, fd s each: 'invert' (the picture's colours inverted), 'black',
//                                   'white', or a colour. Reduced flash: one 30% veil of the first colour instead
//   vignette {col, alpha, bands: 6, inner: 0.55}   darkened surroundings in dithered bands toward the edges
//   motionlines {who, col, n: 9, len: 6 (ft), dir}  streaks behind a moving athlete (its path velocity or dir)
//   manga {panels: [{kind, who, look, rect, at, ...portrait opts}], bg, ink, gutter}
//                                   a page of procedural portrait panels (portrait.js: face | eye | silhouette |
//                                   hands), each sliding in at its own `at` (s into the shot)
//   caption {text, pal, y: 0.07, k}  screen text in white caps at the top centre ("THEY SHALL FEAR YOU.")
//   titleCard {text, sub, pal, bar, y: 0.42, scale: 3}   the title between two colour bars, a smaller line under it
//   ballArc {from, to, h: 6, z0, z1, col, trail: 6}   a drawn ball on a lob arc (presentation only: the real ball is
//                                   wherever the sim keeps it)
//   (vol III, smear.js) smear {who, col, parts: ['ball','hands','feet'], min: 3, copies: 2}   motion smears of the posed
//                                   body; routeGhost {who, route: [{x,y}] | fn(tl), ok: bool | fn(tl), col, okCol, n}
//                                   the planned route with the body's ghosts; glint {who | at {x,y}, col, len, z}
import { pixelText } from '../../render/pixelfont.js';
import { drawWorldShot, drawTopShot, drawBars, drawSubtitle, drawAirShot, resetCtx, toScreen, shotLocal, shotProg, shotEnv, illustrated } from './cine.js';
import { drawPortrait, drawPanelFrame } from './portrait.js';
import { pointOf, shotOn } from './timeline.js';
import { clamp, easeOut, mix, hexOr, pxLine, dither } from './util.js';
import { hdSkip } from './hd/render.js';
import { smearPass, smearState, routeGhostPass, glintPass } from './smear.js';

let A = null;
export function bindPresent(anime) { A = anime; }

const shown = (D) => (D ? D.list.filter((tl) => tl.present && !tl.skipped && !tl.ended) : []);
const fail = (tl, e) => { try { (globalThis.__reportError || console.error)(e, 'anim.present'); } catch { /* (fine) */ } tl.errors.push(String(e)); tl.skip(); };

export function airPass(D, ctx, cam) {
  for (const tl of shown(D)) {
    try {
      for (const s of tl.pres) {
        if (!shotOn(tl, s) || hdSkip(tl.view, s)) continue;
        if (s.type === 'motionlines') motionLines(ctx, tl, s);
        else if (s.type === 'ballArc') ballArc(ctx, tl, s);
        else if (s.type === 'smear') smear(ctx, tl, s);
        else if (s.type === 'routeGhost') routeGhost(ctx, tl, s);
        else if (s.type === 'glint') glint(ctx, tl, s);
        else drawAirShot(ctx, cam, tl.view, s);
        resetCtx(ctx);
      }
    } catch (e) { fail(tl, e); }
  }
}
export function worldPass(D, ctx, W, H) {
  for (const tl of shown(D)) {
    try {
      for (const s of tl.pres) {
        if (!shotOn(tl, s) || hdSkip(tl.view, s)) continue;
        if (s.type === 'vignette') vignette(ctx, W, H, tl, s);
        else drawWorldShot(ctx, W, H, tl.view, s);
        resetCtx(ctx);
      }
    } catch (e) { fail(tl, e); }
  }
}
export function topPass(D, ctx, W, H) {
  for (const tl of shown(D)) {
    try {
      for (const s of tl.pres) {
        if (!shotOn(tl, s) || hdSkip(tl.view, s)) continue;
        switch (s.type) {
          case 'impact': impact(ctx, W, H, tl, s); break;
          case 'manga': if (illustrated()) manga(ctx, W, H, tl, s); break;
          case 'caption': caption(ctx, W, H, tl, s); break;
          case 'titleCard': titleCard(ctx, W, H, tl, s); break;
          default: drawTopShot(ctx, W, H, tl.view, s); break;
        }
        resetCtx(ctx);
      }
      for (const s of tl.pres) if (s.type === 'letterbox' && shotOn(tl, s) && !hdSkip(tl.view, s)) drawBars(ctx, W, H, tl.view, s);
      for (const s of tl.pres) if (s.type === 'subtitle' && shotOn(tl, s) && !hdSkip(tl.view, s)) drawSubtitle(ctx, W, H, tl.view, s);
      resetCtx(ctx);
    } catch (e) { fail(tl, e); }
  }
}

// ---------------------------------------------------------------- the kit
const PPF = () => A?.engine?.PPF || 8;
function impact(ctx, W, H, tl, s) {
  const frames = s.frames || ['invert'], fd = s.fd ?? 0.04, lt = shotLocal(tl.view, s);
  if (tl.fx.reducedFlash) {
    const c0 = frames.find((f) => f[0] === '#') || (frames.includes('white') ? '#ffffff' : '#000000');
    ctx.globalAlpha = 0.3; ctx.fillStyle = c0; ctx.fillRect(0, 0, W, H); return;
  }
  const f = frames[Math.min(frames.length - 1, Math.floor(lt / fd))];
  if (lt >= frames.length * fd && s.hold !== true) return;
  if (f === 'invert') { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); }
  else { ctx.fillStyle = f === 'black' ? '#000000' : f === 'white' ? '#ffffff' : hexOr(f, '#ffffff'); ctx.fillRect(0, 0, W, H); }
}
function vignette(ctx, W, H, tl, s) {
  const e = shotEnv(tl.view, s, s.ease ?? 0.2), a = (s.alpha ?? 0.6) * e;
  if (a <= 0.01) return;
  const n = s.bands ?? 6, inner = s.inner ?? 0.55, col = hexOr(s.col, '#000000');
  ctx.fillStyle = col;
  // bands from the inner rectangle to the edge, each a little darker (whole-pixel frames)
  for (let i = 0; i < n; i++) {
    const k0 = inner + (1 - inner) * (i / n), k1 = inner + (1 - inner) * ((i + 1) / n);
    const x0 = Math.round((W * (1 - k0)) / 2), y0 = Math.round((H * (1 - k0)) / 2), x1 = Math.round((W * (1 - k1)) / 2), y1 = Math.round((H * (1 - k1)) / 2);
    ctx.globalAlpha = a * ((i + 1) / n);
    ctx.fillRect(x1, y1, W - 2 * x1, y0 - y1); ctx.fillRect(x1, H - y0, W - 2 * x1, y0 - y1);
    ctx.fillRect(x1, y0, x0 - x1, H - 2 * y0); ctx.fillRect(W - x0, y0, x0 - x1, H - 2 * y0);
  }
}
// streaks behind an athlete, in world pixels (camera transform)
function motionLines(ctx, tl, s) {
  const k = PPF(), col = hexOr(s.col, '#ffffff'), n = tl.fx.quality === 'low' ? Math.ceil((s.n ?? 9) / 2) : s.n ?? 9;
  for (const p of Array.isArray(s.who) ? s.who : [s.who || tl.lead]) {
    if (!p?.pos) continue;
    const v = tl.vel.get(p), sp = v ? Math.hypot(v.x, v.y) : 0;
    let a = Number.isFinite(s.dir) ? s.dir : sp > 0.5 ? Math.atan2(v.y, v.x) : null;
    if (a == null) continue;
    const bx = -Math.cos(a), by = -Math.sin(a), rx = -by, ry = bx, len = (s.len ?? 6) * clamp(sp / 25, 0.5, 1.4);
    const zc = ((p.d?.H || 6.5) * 0.5) * 0.42;
    for (let i = 0; i < n; i++) {
      const h = ((i * 73 + Math.floor(tl.T * 30) * 17) % 97) / 97, off = (i - (n - 1) / 2) * 0.55 + (h - 0.5) * 0.3;
      const L = len * (0.4 + 0.6 * ((i * 37) % 11) / 10), z = zc + ((i * 29) % 7 - 3) * 0.35;
      const x0 = (p.pos.x + rx * off + bx * 1.2) * k, y0 = (p.pos.y + ry * off + by * 1.2 - z) * k;
      pxLine(ctx, x0, y0, x0 + bx * L * k, y0 + by * L * k, i % 3 ? col : mix(col, '#000000', 0.35));
    }
  }
}
// vol III (smear.js): the posed body's smears, the planned route's ghosts, a light glint
function smear(ctx, tl, s) {
  if (tl.fx.quality === 'low') return;
  if (!s.__st) s.__st = new Map();
  for (const p of Array.isArray(s.who) ? s.who : [s.who || tl.lead]) {
    if (!p?.pos) continue;
    let st = s.__st.get(p); if (!st) { st = smearState(); s.__st.set(p, st); }
    smearPass(ctx, p, st, { col: s.col, parts: s.parts, min: s.min, copies: tl.fx.quality === 'medium' ? 1 : s.copies, PPF: PPF() });
  }
}
function routeGhost(ctx, tl, s) {
  const p = s.who || tl.lead, pts = typeof s.route === 'function' ? s.route(tl) : s.route, ok = typeof s.ok === 'function' ? s.ok(tl) : s.ok;
  const fx = A?.fx, ghost = fx?.afterimage && (tl.T - (s.__g ?? -1) >= 0.12) ? (q, dx, dy, col) => fx.afterimage(q, col, { dx, dy, life: 0.14, alpha: 0.4 }) : null;
  if (ghost) s.__g = tl.T;
  routeGhostPass(ctx, p, pts, { col: s.col, okCol: s.okCol, ok, n: tl.fx.quality === 'low' ? 2 : s.n ?? 4, t: tl.T, PPF: PPF(), ghost });
}
function glint(ctx, tl, s) {
  const k = PPF(), p = s.who?.pos ? s.who : null, q = p ? p.pos : s.at;
  if (!q) return;
  const z = s.z ?? ((p?.d?.H || 6.5) * 0.9 + (p?.z || 0));
  glintPass(ctx, q.x * k + (s.dx || 0), (q.y - z * 0.42) * k, shotProg(tl.view, s), { col: s.col, len: s.len });
}
function ballArc(ctx, tl, s) {
  const a = pointOf(s.from, tl), b = pointOf(s.to, tl);
  if (!a || !b) return;
  const u = shotProg(tl.view, s), k = PPF(), z0 = s.z0 ?? 6.5, z1 = s.z1 ?? 10, h = s.h ?? 6, col = hexOr(s.col, '#9ff3ff');
  const at = (t) => { const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = z0 + (z1 - z0) * t + 4 * h * t * (1 - t); return { x: x * k, y: (y - z * 0.42) * k }; };
  const tr = tl.fx.quality === 'low' ? 3 : s.trail ?? 6;
  for (let i = tr; i >= 1; i--) { const q = at(Math.max(0, u - i * 0.025)); ctx.globalAlpha = 0.25 + 0.5 * (1 - i / tr); ctx.fillStyle = col; ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 3); }
  ctx.globalAlpha = 1;
  const q = at(u), x = Math.round(q.x), y = Math.round(q.y);
  ctx.fillStyle = '#1a0d06'; ctx.fillRect(x - 3, y - 2, 7, 5); ctx.fillRect(x - 2, y - 3, 5, 7);
  ctx.fillStyle = '#e07a2a'; ctx.fillRect(x - 2, y - 2, 5, 5); ctx.fillRect(x - 3, y - 1, 7, 3);
  ctx.fillStyle = '#f2a256'; ctx.fillRect(x - 1, y - 2, 2, 1);
  ctx.fillStyle = '#5a2a0e'; ctx.fillRect(x, y - 2, 1, 5);
}
function manga(ctx, W, H, tl, s) {
  const lt = shotLocal(tl.view, s);
  if (s.bg) { ctx.fillStyle = hexOr(s.bg, '#f2efe6'); ctx.fillRect(0, 0, W, H); }
  for (const p of s.panels || []) {
    const t0 = p.at || 0;
    if (lt < t0 || (p.dur != null && lt >= t0 + p.dur)) continue;
    const r = p.rect || [0.05, 0.1, 0.4, 0.4], pt = lt - t0;
    let x = Math.round(r[0] * W), y = Math.round(r[1] * H);
    const w = Math.round(r[2] * W), h = Math.round(r[3] * H);
    if (p.slide && !tl.fx.reducedMotion) {
      const k = 1 - easeOut(pt / (p.slideT ?? 0.12));
      if (p.slide === 'left') x -= Math.round(k * (x + w)); else if (p.slide === 'right') x += Math.round(k * (W - x)); else if (p.slide === 'up') y -= Math.round(k * (y + h)); else if (p.slide === 'down') y += Math.round(k * (H - y));
    }
    const who = p.who || tl.lead, look = p.look || who?.look || {};
    const o = { ...p };
    if (Array.isArray(p.tint)) o.tint = p.tint[0] + (p.tint[1] - p.tint[0]) * clamp(pt / Math.max(0.01, p.tintT ?? 0.4), 0, 1);
    drawPortrait(ctx, p.kind || 'face', look, x, y, w, h, pt, o);
    drawPanelFrame(ctx, x, y, w, h, { ink: s.ink || '#000000', gutter: s.gutter || '#f2efe6', g: s.g ?? 2 });
  }
}
function caption(ctx, W, H, tl, s) {
  const lt = shotLocal(tl.view, s), pal = s.pal || ['#ffffff', '#c9c4d6'];
  const img = pixelText(String(s.text || ''), pal, { bold: s.bold !== false });
  const k = Math.max(1, Math.min(s.k ?? (H >= 230 ? 2 : 1), Math.floor((W - 8) / img.width)));
  const x = Math.round(W / 2 - (img.width * k) / 2), y = Math.round((s.y ?? 0.07) * H);
  const out = Math.max(0, s.dur - lt), inn = tl.fx.reducedMotion ? 1 : clamp(lt / 0.08, 0, 1);
  ctx.globalAlpha = Math.min(inn, out < 0.15 ? out / 0.15 : 1);
  ctx.drawImage(img, x, y, img.width * k, img.height * k);
}
function titleCard(ctx, W, H, tl, s) {
  const lt = shotLocal(tl.view, s), pal = s.pal || ['#ffffff', '#ffd23a'], bar = hexOr(s.bar, '#d01818');
  const img = pixelText(String(s.text || ''), pal, { bold: true });
  const k = Math.max(1, Math.min(s.scale ?? 3, Math.floor((W - 16) / img.width)));
  const cy = Math.round((s.y ?? 0.42) * H), th = img.height * k, bh = Math.max(2, Math.round(k * 1.5));
  const grow = tl.fx.reducedMotion ? 1 : easeOut(lt / 0.12), bw = Math.round(W * grow);
  const out = Math.max(0, s.dur - lt);
  if (out < 0.12) ctx.globalAlpha = clamp(out / 0.12, 0, 1);
  ctx.fillStyle = '#000000'; ctx.fillRect(0, cy - th / 2 - bh * 3, W, th + bh * 6);
  ctx.fillStyle = bar;
  ctx.fillRect(s.from === 'right' ? W - bw : 0, cy - th / 2 - bh * 2, bw, bh);
  ctx.fillRect(s.from === 'right' ? 0 : W - bw, cy + th / 2 + bh, bw, bh);
  // the letters, dithered in over the first frames (no slam under reduced motion)
  const show = tl.fx.reducedMotion ? 1 : clamp(lt / 0.06, 0, 1);
  if (show >= 1) ctx.drawImage(img, Math.round(W / 2 - (img.width * k) / 2), Math.round(cy - th / 2), img.width * k, th);
  else if (dither(1, 1, show)) ctx.drawImage(img, Math.round(W / 2 - (img.width * k) / 2), Math.round(cy - th / 2), img.width * k, th);
  if (s.sub) {
    const sub = pixelText(String(s.sub), s.subPal || ['#ffffff', '#c9c4d6'], { lower: true });
    const k2 = H >= 230 ? 2 : 1;
    ctx.drawImage(sub, Math.round(W / 2 - (sub.width * k2) / 2), Math.round(cy + th / 2 + bh * 3 + 3), sub.width * k2, sub.height * k2);
  }
}
export { toScreen };
