// anim/hd/render.js - the HD cinematic renderer (Agent 12). One full-resolution overlay canvas above the game canvas
// (core.js) draws every running cinematic as smooth vector art while the pixel court keeps playing underneath.
//
// How it plugs in (nothing of the timing, the logic or the camera changes):
//   - every frame, renderFrame(anime, director) (the anim module's post hook, after the pixel passes) draws each
//     running view: the cine.js cinematic and the director's presenting timelines. A view whose name has a registered
//     SCENE (registerScene(name, scene), the Styles' cine.js) is drawn by that scene: the Style's own direction over
//     the same clock. Any other view is drawn by the generic HD renderers of its shots (panel, manga, titleCard...).
//   - the pixel passes ask hdSkip(view, shot) for each drawn shot: true when the HD layer draws it instead. A scene's
//     `keep` lists the pixel shot types it leaves to the pixel renderer (e.g. 'mono', 'draw:air').
//   - nothing plays (or localStorage 'anime.fx' cineHD === false, or no DOM): the overlay is hidden and nothing here
//     runs past the first check. Headless (Node) every function returns at once.
//
// A scene: { keep: ['mono', 'draw:air', ...], draw(R) }   R (rebuilt per view per frame):
//   g W H O s (device px per game px)  A (anime)  name  view  t (s on the view's clock)  dur  u (t / dur)
//   fx { rm, rf, quality, shake }  who (the lead)  cast {role: athlete}  shots  seed
//   toS(p, zFt) -> [x, y] device px of an athlete (camera + punch-in aware)   look(p)   find(type, pred)   all(type)
//   hold (the sim is frozen: a cine.js cinematic or a timeline hold)  backdrop(o)  meta (per-view scratch object)
import { hdSettings, overlay, overlayOf, show, report, clamp, ease, env, rgba, hexOr, mixHex, darker, lighter, makeCanvas, pixelize, FRAME_PAL, pixelStats } from './core.js';
import { cinePlaying } from '../cine.js';
import { punchView } from '../camera.js';
import * as C from './compose.js';
import * as E from './energy.js';
import * as TY from './type.js';
import * as ST from './stage.js';
import { drawBust, drawEyeCU, drawHandBall, drawBody, INK } from './figure.js';
import { seedOf } from '../../fx/prng.js';

const SCENES = new Map();
export function registerScene(name, scene) { SCENES.set(name, { ...scene, keep: new Set(scene.keep || []) }); return () => SCENES.delete(name); }
export const sceneFor = (name) => SCENES.get(name) || null;
export const sceneNames = () => [...SCENES.keys()];

export const DRAWN = new Set(['letterbox', 'dim', 'mono', 'flood', 'black', 'flash', 'panel', 'title', 'subtitle', 'silhouettes', 'speedlines', 'draw', 'vignette', 'impact', 'manga', 'caption', 'titleCard', 'motionlines', 'ballArc']);
export const GENERIC = new Set(['letterbox', 'dim', 'vignette', 'black', 'flash', 'impact', 'panel', 'manga', 'title', 'titleCard', 'caption', 'subtitle', 'speedlines']);

let A = null;
export function bindHD(anime) { A = anime; }
const BROKEN = new WeakSet();
const META = new WeakMap();
const STATS = { frames: 0, ms: 0, max: 0, last: 0, sum: 0, n: 0 };
export const hdStats = () => ({ frames: STATS.frames, last: +STATS.last.toFixed(3), avg: STATS.n ? +(STATS.sum / STATS.n).toFixed(3) : 0, max: +STATS.max.toFixed(3), pixelMs: +(STATS.px || 0).toFixed(3), held: STATS.held || 0, drawn: STATS.dn ? [+(STATS.dsum / STATS.dn).toFixed(2), +(STATS.psum / STATS.dn).toFixed(2), +(STATS.usum / STATS.dn).toFixed(2)] : null, ...pixelStats(), buffer: PB.c ? [PB.c.width, PB.c.height] : null, overlay: overlayOf() ? [overlayOf().W, overlayOf().H] : null, smoothing: overlayOf() ? !!overlayOf().g.imageSmoothingEnabled : null });
// the pixel pass can be switched off for a side-by-side check in the lab (px=0); it is on everywhere else
export const PIXEL = { on: true, cpu: true };
const TWOS = 20;
export function resetPixelBuffer() { PB.c = null; PB.g = null; }
export function redrawNext() { PB.sig = null; }
export function resetStats() { STATS.frames = 0; STATS.max = 0; STATS.sum = 0; STATS.n = 0; STATS.last = 0; STATS.held = 0; STATS.dn = 0; STATS.dsum = 0; STATS.psum = 0; STATS.usum = 0; }

// can the HD layer draw at all here (a page with a body and the game canvas, and the setting on)?
export function hdActive() {
  if (typeof document === 'undefined' || !document?.body || !A?.ctx?.canvas?.style) return false;
  return hdSettings().on;
}
const nameOf = (v) => v?.def?.name || v?.tl?.name || v?.name || '';
const keyOf = (v) => v?.tl || v;
// the pixel passes: should this shot be left to the HD layer?
export function hdSkip(view, s) {
  if (!s || !DRAWN.has(s.type) || !hdActive()) return false;
  if (BROKEN.has(keyOf(view))) return false;
  const sc = SCENES.get(nameOf(view));
  if (sc) return !(sc.keep.has(s.type) || sc.keep.has(`${s.type}:${s.layer || 'world'}`));
  if (s.hdKeep) return false;
  return GENERIC.has(s.type);
}

// the running views: the cine.js cinematic, the director's presenting timelines
function views(D) {
  const out = [];
  const c = cinePlaying();
  if (c && !c.def?.live) out.push({ v: c, name: c.def?.name || '', t: c.t, dur: c.dur, shots: c.shots, who: c.who, cast: { self: c.who }, hold: true, kind: 'cine' });
  if (D?.list) for (const tl of D.list) {
    if (!tl.present || tl.skipped || tl.ended || tl.def?.live) continue;
    out.push({ v: tl.view, tl, name: tl.name, t: tl.T, dur: tl.dur, shots: tl.pres, who: tl.lead, cast: tl.cast, hold: !!D.holding?.() && D.holding() === tl, kind: 'tl' });
  }
  return out;
}

// The scenes draw into a PIXEL BUFFER the size of the game canvas (1 buffer px = 1 game px), which is then scaled
// up nearest-neighbour onto the overlay: the cinematics keep the game's pixel look (the user's call, 2026-12-05:
// "you can keep it PIXELATED", animated like the source game's cutscenes). PB.O is the scene's view of the frame.
const PB = { c: null, g: null, O: null };
export function pixelBuffer(O) {
  const gw = O.game.width, gh = O.game.height;
  if (!PB.c || PB.c.width !== gw || PB.c.height !== gh) {
    // (read back every frame by the pixel pass: a CPU-backed canvas)
    PB.c = makeCanvas(gw, gh); PB.g = PB.c?.getContext('2d', { willReadFrequently: PIXEL.cpu }) || null;
  }
  if (!PB.g) return null;
  PB.O = { W: gw, H: gh, s: 1, game: O.game, dpr: O.dpr, cv: PB.c, g: PB.g };
  return PB;
}
export function renderFrame(anime, D) {
  const O0 = overlayOf();
  const vs = A ? views(D) : [];
  if (!vs.length || !hdActive()) { if (O0) show(O0, false); return; }
  const O = overlay(anime || A);
  if (!O) return;
  const pb = pixelBuffer(O);
  if (!pb) return;
  const t0 = performance.now();
  // animated on threes: the art changes at most 20 times a second (limited animation, the anime way, and a third of
  // the raster cost); a frame whose views sit on the same 1/20 s step as the last drawn one keeps the overlay as it is.
  // A shot boundary (a flash, a title, a line, a black) always draws at once, so every cut lands on its frame.
  const sig = vs.map((x) => { const t = x.t || 0; let n = 0; for (const s of x.shots || []) if (s.at <= t) n++; return `${x.name}@${Math.floor(t * TWOS)}#${n}`; }).join('|') + `|${O.W}x${O.H}`;
  if (TWOS && sig === PB.sig && O.shown) { STATS.frames++; STATS.last = performance.now() - t0; STATS.sum += STATS.last; STATS.n++; STATS.held = (STATS.held || 0) + 1; return; }
  PB.sig = sig;
  show(O, true);
  const g = pb.g, PO = pb.O;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, PO.W, PO.H);
  FRAME_PAL.clear();
  const st = hdSettings();
  for (const x of vs) {
    const key = keyOf(x.v);
    if (BROKEN.has(key)) continue;
    const R = makeR(g, PO, x, st);
    g.save();
    try {
      const sc = SCENES.get(x.name);
      if (sc) sc.draw(R); else generic(R);
    } catch (e) {
      report(e, `anim.hd.${x.name}`);
      BROKEN.add(key);                       // (the pixel renderer takes this view back from the next frame)
    } finally { g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; }
  }
  // the pixel pass: alpha on/off, a limited palette, every anti-aliased or gradient pixel snapped (core.js)
  const t1 = performance.now();
  if (PIXEL.on) pixelize(g, PO.W, PO.H);
  const t2 = performance.now();
  upscale(O, pb.c, PO.W, PO.H);
  STATS.px = t2 - t1; STATS.dn = (STATS.dn || 0) + 1; STATS.dsum = (STATS.dsum || 0) + (t1 - t0); STATS.psum = (STATS.psum || 0) + (t2 - t1); STATS.usum = (STATS.usum || 0) + (performance.now() - t2);
  const ms = performance.now() - t0;
  STATS.frames++; STATS.last = ms; STATS.max = Math.max(STATS.max, ms); STATS.sum += ms; STATS.n++;
}

// the buffer onto the overlay: nearest-neighbour, a whole-number scale (overlaySize), no smoothing
export function upscale(O, src, w, h) {
  const og = O.g, k = Math.max(1, Math.round(O.W / Math.max(1, w)));
  og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, O.W, O.H);
  og.imageSmoothingEnabled = false;
  og.drawImage(src, 0, 0, w, h, 0, 0, w * k, h * k);
  return k;
}
export function makeR(g, O, x, st) {
  const v = x.v, key = keyOf(v);
  let meta = META.get(key); if (!meta) { meta = {}; META.set(key, meta); }
  const who = x.who || null, PPF = A?.engine?.PPF || 8;
  const R = {
    g, O, W: O.W, H: O.H, s: O.s, A, name: x.name, view: v, tl: x.tl || null, t: x.t, dur: x.dur, u: clamp(x.t / Math.max(1e-6, x.dur), 0, 1),
    fx: { rm: st.reducedMotion, rf: st.reducedFlash, quality: st.quality, shake: st.shake }, who, cast: x.cast || { self: who }, shots: x.shots || [],
    seed: seedOf(x.name, who?.name || ''), hold: x.hold, meta, kind: x.kind,
    look: (p) => p?.look || who?.look || {},
    toS(p, z = 3.2) {
      if (!p?.pos || !A?.cam) return [O.W / 2, O.H / 2];
      let gx = p.pos.x * PPF - A.cam.x, gy = (p.pos.y - ((p.z || 0) + z) * 0.42) * PPF - A.cam.y;
      const pv = punchView();
      if (pv) { gx = (gx - pv.x0) * pv.k; gy = (gy - pv.y0) * pv.k; }
      return [gx * O.s, gy * O.s];
    },
    find: (type, pred) => (x.shots || []).find((s) => s.type === type && (!pred || pred(s))) || null,
    all: (type) => (x.shots || []).filter((s) => s.type === type),
    backdrop: (o = {}) => C.backdrop(g, O, o),
    role: (r) => x.cast?.[r] || null,
  };
  return R;
}

// ================================================================ generic HD shots (any view without a scene)
const on = (R, s) => R.t >= s.at && R.t < s.at + s.dur;
const lt = (R, s) => R.t - s.at;
function generic(R) {
  const { g, W, H } = R;
  const list = R.shots.filter((s) => GENERIC.has(s.type) && !s.off && on(R, s) && !s.hdKeep);
  // under: dim / vignette / speedlines; then panels; impact frames; titles; bars and subtitles on top
  for (const s of list) if (s.type === 'dim' || s.type === 'vignette' || s.type === 'speedlines') shot(R, s);
  for (const s of list) if (s.type === 'black' || s.type === 'flash' || s.type === 'panel' || s.type === 'manga' || s.type === 'impact') shot(R, s);
  for (const s of list) if (s.type === 'title' || s.type === 'titleCard') pixTitleShot(R, s); else if (s.type === 'caption') shot(R, s);
  for (const s of list) if (s.type === 'letterbox') C.letterbox(g, W, H, C.barsK(lt(R, s), s.dur, (s.ease ?? 0.2), 0.2), s.size ?? 0.11);
  for (const s of list) if (s.type === 'subtitle') ST.pixSub(g, W, H, s.text, lt(R, s), s.dur, { cps: s.cps ?? 40 });
}
// a title in the pixel display face (the cutscenes' own type), coloured from the shot
export function pixTitleShot(R, s, extra = {}) {
  const c = hexOr(s.col || s.style?.col || s.pal?.[1], '#ffffff');
  ST.pixTitle(R.g, R.W, R.H, s.text, { t: lt(R, s), dur: s.dur, col: lighter(c, 0.35), hi: hexOr(s.pal?.[0], '#ffffff'), edge: darker(c, 0.35), rm: R.fx.rm, y: s.y ?? 0.5, ...extra });
}
// one shot in HD (also usable from a scene: R, shot)
export function shot(R, s, extra = {}) {
  const { g, W, H } = R, l = lt(R, s);
  const st = { ...s, ...extra };
  switch (st.type) {
    case 'dim': { const p = st.around === true ? R.who : (st.around && typeof st.around === 'object' ? st.around : null); const [cx, cy] = p ? R.toS(p) : [W / 2, H / 2]; C.vignette(g, W, H, { col: hexOr(st.col, '#000000'), alpha: (st.alpha ?? 0.55) * 1.2 * env(l, st.dur, st.ease ?? 0.2, 0.2), inner: p ? 0.08 : 0, cx, cy }); break; }
    case 'vignette': C.vignette(g, W, H, { col: hexOr(st.col, '#000000'), alpha: (st.alpha ?? 0.6) * env(l, st.dur, st.ease ?? 0.2, 0.2), inner: st.inner ?? 0.3 }); break;
    case 'speedlines': { const p = st.center?.pos ? st.center : null; const [cx, cy] = p ? R.toS(p) : [(st.center?.x ?? 0.5) * W, (st.center?.y ?? 0.5) * H]; E.speedLines(g, cx, cy, W, H, { col: hexOr(st.col, '#000000'), n: (st.n || 30) * 3, t: R.t, seed: R.seed, inner: Math.min(W, H) * (st.inner ?? 0.25), alpha: 0.85 }); break; }
    case 'black': { const fl = st.flicker | 0; if (!fl || R.fx.rf || Math.floor((l / st.dur) * fl * 2) % 2 === 0) { g.fillStyle = '#000000'; g.fillRect(0, 0, W, H); } break; }
    case 'flash': g.save(); g.globalAlpha = R.fx.rf ? 0.35 : 1; g.fillStyle = hexOr(st.col, '#ffffff'); g.fillRect(0, 0, W, H); g.restore(); break;
    case 'impact': impactShot(R, st, l); break;
    case 'panel': panelShot(R, st, l, st.rect || [0, 0, 1, 1]); break;
    case 'manga': {
      if (st.bg) { g.fillStyle = hexOr(st.bg, '#f2efe6'); g.fillRect(0, 0, W, H); }
      for (const p of st.panels || []) { const t0 = p.at || 0; if (l < t0 || (p.dur != null && l >= t0 + p.dur)) continue; panelShot(R, { ...p, frame: true }, l - t0, p.rect || [0.05, 0.1, 0.4, 0.4]); }
      break;
    }
    case 'title': TY.title(g, W, H, st.text, { t: l, dur: st.dur, y: st.y ?? 0.45, col: st.pal?.[1] || '#ffd23a', hi: st.pal?.[0] || '#ffffff', edge: darker(st.pal?.[1] || '#ffd23a', 0.2), rm: R.fx.rm || st.slam === false, slam: st.slam !== false }); break;
    case 'titleCard': {
      const bar = hexOr(st.bar, '#d01818'), y = st.y ?? 0.42, k = R.fx.rm ? 1 : ease.outExpo(l / 0.18), a = clamp((st.dur - l) / 0.12, 0, 1);
      g.save(); g.globalAlpha = a; g.fillStyle = rgba('#05030a', 0.86);
      g.beginPath(); g.moveTo(0, H * (y - 0.13)); g.lineTo(W * k, H * (y - 0.16)); g.lineTo(W * k, H * (y + 0.1)); g.lineTo(0, H * (y + 0.13)); g.closePath(); g.fill();
      g.fillStyle = bar; g.fillRect(0, H * (y - 0.15), W * k, H * 0.012); g.fillRect(W * (1 - k), H * (y + 0.115), W * k, H * 0.012);
      g.restore();
      TY.title(g, W, H, st.text, { t: l, dur: st.dur, y: y + 0.03, size: H * 0.15, col: lighter(bar, 0.15), hi: '#ffffff', edge: bar, rm: R.fx.rm, sub: st.sub, accent: null });
      break;
    }
    case 'caption': TY.caption(g, W, H, st.text, { t: l, dur: st.dur, y: (st.y ?? 0.07) + 0.03 }); break;
    case 'subtitle': TY.subtitle(g, W, H, st.text, { t: l, dur: st.dur, cps: st.cps }); break;
    default: break;
  }
}
function impactShot(R, s, l) {
  const { g, W, H } = R, frames = s.frames || ['invert'], fd = s.fd ?? 0.04;
  if (R.fx.rf) { const c0 = frames.find((f) => f[0] === '#') || (frames.includes('white') ? '#ffffff' : '#000000'); g.save(); g.globalAlpha = 0.3; g.fillStyle = c0; g.fillRect(0, 0, W, H); g.restore(); return; }
  if (l >= frames.length * fd && s.hold !== true) return;
  const f = frames[Math.min(frames.length - 1, Math.floor(l / fd))];
  const [cx, cy] = R.who ? R.toS(R.who) : [W / 2, H / 2];
  if (f === 'invert') { R.backdrop({ key: null }); g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.restore(); E.speedLines(g, cx, cy, W, H, { col: '#000000', n: 70, t: R.t, seed: 3, inner: Math.min(W, H) * 0.22 }); }
  else if (f === 'black') { E.impactFrame(g, W, H, cx, cy, { bg: '#000000', ink: '#ffffff', t: R.t, n: 18, ring: false }); }
  else { const bg = f === 'white' ? '#ffffff' : hexOr(f, '#ffffff'); E.impactFrame(g, W, H, cx, cy, { bg, ink: INK, t: R.t, subject: (gg) => drawBody(gg, { x: cx, y: cy + H * 0.25, h: H * 0.55, pose: 'dunk', fill: INK, hair: R.look(R.who).hairStyle }) }); }
}
// an HD portrait panel (face | eye | hands | silhouette) in a slanted frame (rect: fractions of W, H)
export function panelShot(R, s, l, rect) {
  const { g, W, H } = R;
  const x = rect[0] * W, y = rect[1] * H, w = rect[2] * W, h = rect[3] * H, full = rect[2] >= 0.99 && rect[3] >= 0.99;
  const sl = full ? [0, 0, 0, 0] : [h * 0.08, w * 0.04, -h * 0.08, -w * 0.04];
  const pts = C.quad(x, y, w, h, sl);
  const [dx, dy] = s.slide && !R.fx.rm ? C.slideIn(l, (s.slideT ?? 0.12) * 1.8, s.slide, W, H) : [0, 0];
  const who = s.who || R.who, look = s.look || who?.look || {};
  let tint = s.tint;
  if (Array.isArray(s.tint)) { const tt = s.tintT ? clamp((l - s.tintT[0]) / Math.max(0.01, s.tintT[1] - s.tintT[0]), 0, 1) : clamp(l / Math.max(0.01, s.dur ?? 0.5), 0, 1); tint = s.tint[0] + (s.tint[1] - s.tint[0]) * tt; }
  const draw = (gg) => portrait(gg, s.kind || 'face', look, x, y, w, h, l, { ...s, tint, seed: R.seed });
  if (full && !s.frame) { g.save(); g.translate(dx, dy); draw(g); g.restore(); return; }
  C.panel(g, pts, draw, { dx, dy, border: Math.max(5, H * 0.007), gutter: Math.max(4, H * 0.006) });
}
// portrait content in a rect: the kinds the pixel portraits had, as HD illustration
export function portrait(g, kind, look, x, y, w, h, t, o = {}) {
  const col = hexOr(o.col, '#ff3048'), bg = hexOr(o.bg, '#140c1c'), lines = typeof o.lines === 'string' ? o.lines : null;
  const cx = x + w / 2, cy = y + h / 2;
  if (kind === 'eye') {
    const tint = clamp(o.tint ?? 0, 0, 1);
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    drawEyeCU(g, look, { x: cx, y: cy, w: Math.min(w * 0.82, h * 2.1), t, col, mode: tint > 0.35 ? (o.bolt ? 'bolt' : o.sparkle ? 'star' : 'glow') : 'normal', glow: tint, rim: tint > 0.5 ? col : null });
    if (tint > 0) { g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = tint * 0.6; g.fillStyle = col; g.fillRect(x, y, w, h); g.restore(); }
    return;
  }
  C.field(g, w + x, h + y, mixHex(bg, '#000000', 0.2), mixHex(bg, '#ffffff', 0.08));
  if (lines) E.speedLines(g, cx, cy, x + w, y + h, { col: lines, n: 80, t, seed: 7, inner: Math.min(w, h) * 0.3, alpha: 0.7 });
  if (kind === 'hands') { drawHandBall(g, look, { x: cx - w * 0.05, y: cy + h * 0.08, r: Math.min(w, h) * 0.36, rim: o.col ? col : null, t }); return; }
  if (kind === 'silhouette') {
    E.speedLines(g, cx, cy, x + w, y + h, { col: mixHex(bg, '#000000', 0.45), n: 70, t, seed: 9, inner: Math.min(w, h) * 0.25 });
    drawBody(g, { x: cx, y: y + h * 1.05, h: h * 1.15, pose: 'loom', fill: INK, rim: hexOr(o.eyes, '#ffffff'), rimA: 0.7, eyes: hexOr(o.eyes, '#ffffff'), hair: look.hairStyle, t });
    return;
  }
  // face
  const k = h / 150;
  drawBust(g, look, { x: cx + w * 0.04, y: y + h * 0.42, k, light: o.shadow >= 0.6 ? 'shadow' : 'key', mouth: o.mouth === 'open' ? 'shout' : o.mouth || 'set', eye: { col: hexOr(o.glint, col), mode: o.glint ? 'glow' : 'normal', glint: o.glint ? 'near' : null }, rim: lines || (o.glint ? hexOr(o.glint, null) : null), t, seed: o.seed });
}

export { C, E, TY, drawBust, drawEyeCU, drawHandBall, drawBody, INK, ease, env, clamp, rgba, mixHex, darker, lighter, hexOr };
