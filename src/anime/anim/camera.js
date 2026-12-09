// anim/camera.js - camera choreography on top of main.js hooks.camera / hooks.post (Agent 09).
//
// main.js owns the camera: each frame it builds a focus {x, y} (feet), lets hooks.camera move it, then eases the
// view toward it (dt*4, real time) and rounds to whole pixels; there is no zoom (dunk/cine.js). On top of that:
//
//   focus(target, { ease, hold, weight, cut })   lean the focus onto an athlete / point ({x,y} feet) over `ease` s;
//                                     weight 0..1 (1 = centred on it); cut: true snaps the view there this frame
//                                     (a hard cut - hide it behind a black frame or a panel). Returns a handle.
//   release(ease)                     let the focus go back to the game's own over `ease` s
//   widen(a, b, opts)                 focus on the midpoint of two athletes/points (there is no zoom-out past 1x)
//   impulse(dx, dy)                   a kick of the view in screen pixels that main's easing brings back (~0.25 s)
//   whip(dir, px)                     a lateral whip: a big fast kick across the screen (dir radians or -1/1 = left/
//                                     right), for Flash's cuts
//   punch(target, { k: 2, dur })      an integer close-up (k 2 or 3): the post pass crops a W/k x H/k window around
//                                     the target and scales it k x (smoothing off). punchOff() ends it.
//   camState()                        { focusing, punching } for the lab and tests
// Reduced motion (localStorage 'anime.fx'.reducedMotion): no impulses, whips or punch-ins, focus eases slower.
// 'anime.fx'.shake === false: no impulses or whips (focus and punch-ins stay: they are framing, not shake).
import { clamp, lerp, smooth, fxSettings } from './util.js';
import { DEVFX } from '../fx/quality.js';

let A = null;                                     // window.anime (attach)
export function bindCamera(anime) { A = anime; }

const F = { target: null, w: 0, from: 0, to: 0, t: 0, ease: 0.4, cut: false, b: null, hold: Infinity, held: 0 };
const PUNCH = { on: false, target: null, t: 0, dur: Infinity, k: 2 };
let kickX = 0, kickY = 0;

const posOf = (o, out) => {
  if (!o) return null;
  if (o.pos) { out.x = o.pos.x; out.y = o.pos.y - (o.z || 0) * 0.42 * 0.5; return out; }
  if (Number.isFinite(o.x)) { out.x = o.x; out.y = o.y; return out; }
  return null;
};
const PA = { x: 0, y: 0 }, PB = { x: 0, y: 0 };

export function focus(target, { ease = 0.45, weight = 1, cut = false, hold = Infinity } = {}) {
  const fx = fxSettings();
  F.target = target; F.b = null; F.from = F.w; F.to = clamp(weight, 0, 1); F.t = 0; F.ease = fx.reducedMotion ? Math.max(ease, 0.6) : ease;
  F.cut = !!cut && !fx.reducedMotion; F.hold = hold; F.held = 0;
  if (F.cut) { F.w = F.to; F.from = F.to; }
  return { release: (e) => release(e) };
}
export function widen(a, b, opts = {}) { const h = focus(a, opts); F.b = b; return h; }
export function release(ease = 0.4) { F.from = F.w; F.to = 0; F.t = 0; F.ease = ease; F.cut = false; F.hold = Infinity; }
export function impulse(dx, dy) {
  const fx = fxSettings();
  if (fx.reducedMotion || !fx.shake) return;
  kickX += dx; kickY += dy;
}
export function whip(dir = 1, px = 36) {
  const a = dir === 1 || dir === -1 ? (dir > 0 ? 0 : Math.PI) : dir;
  impulse(Math.cos(a) * px, Math.sin(a) * px * 0.6);
}
export function punch(target, { k = 2, dur = Infinity } = {}) {
  if (fxSettings().reducedMotion) return;
  PUNCH.on = true; PUNCH.drawn = false; PUNCH.target = target; PUNCH.t = 0; PUNCH.dur = dur; PUNCH.k = k >= 3 ? 3 : 2;    // (whole numbers only: 2x or 3x)
}
export function punchOff() { PUNCH.on = false; PUNCH.target = null; PUNCH.drawn = false; }
// the crop the last punch-in pass drew (game px): the HD layer maps world points through it (null when none)
export const punchView = () => (PUNCH.on && PUNCH.drawn ? { k: PUNCH.k || 2, x0: PUNCH.x0 || 0, y0: PUNCH.y0 || 0 } : null);
export function cameraReset() { F.target = null; F.b = null; F.w = 0; F.to = 0; F.cut = false; punchOff(); kickX = kickY = 0; }
export const camState = () => ({ focusing: !!F.target && F.w > 0.001, weight: F.w, punching: PUNCH.on, k: PUNCH.on ? PUNCH.k : 1 });

// ---------------------------------------------------------------- per frame
export function tickCamera(dt) {
  if (F.target || F.to > 0 || F.w > 0) {
    F.t += dt;
    F.w = F.cut ? F.to : lerp(F.from, F.to, smooth(F.ease > 0 ? F.t / F.ease : 1));
    if (F.to >= F.w && F.hold !== Infinity && (F.held += dt) >= F.hold) release(0.4);
    if (F.to === 0 && F.w <= 0.001) { F.target = null; F.b = null; F.w = 0; }
  }
  if (PUNCH.on && (PUNCH.t += dt) >= PUNCH.dur) punchOff();
}
// hooks.camera(f, dt) -> f
export function cameraHook(f) {
  if (A && (kickX || kickY)) { const cam = A.cam; cam.fx += kickX; cam.fy += kickY; kickX = kickY = 0; }
  if (!F.target || F.w <= 0) return f;
  const p = posOf(F.target, PA); if (!p) return f;
  let tx = p.x, ty = p.y;
  if (F.b) { const q = posOf(F.b, PB); if (q) { tx = (tx + q.x) / 2; ty = (ty + q.y) / 2; } }
  f.x = lerp(f.x, tx, F.w); f.y = lerp(f.y, ty, F.w);
  if (F.cut && A) {
    // a hard cut: put the view exactly where main would ease it (main.js updateCamera's target formula)
    const cam = A.cam, PPF = A.engine?.PPF || 8;
    cam.fx = f.x * PPF - A.W / 2; cam.fy = f.y * PPF - A.H / 2 - 22; F.cut = false;
  }
  return f;
}

// ---------------------------------------------------------------- the punch-in (hooks.post, before the top overlays)
let scratch = null, sctx = null;
export function punchPass(ctx, W, H) {
  if (!PUNCH.on || !A || DEVFX.camera === false) return;              // (DEVFX: the dev panel's camera switch)
  const k = PUNCH.k || 2, w2 = Math.ceil(W / k), h2 = Math.ceil(H / k);
  if (!scratch || scratch.width !== w2 || scratch.height !== h2) {
    scratch = document.createElement('canvas'); scratch.width = w2; scratch.height = h2;
    sctx = scratch.getContext('2d'); sctx.imageSmoothingEnabled = false;
  }
  const cam = A.cam, PPF = A.engine?.PPF || 8, t = PUNCH.target;
  let sx = W / 2, sy = H / 2;
  if (t) {
    if (t.pos) { sx = t.pos.x * PPF - cam.x; sy = (t.pos.y - ((t.z || 0) + (t.d?.H || 6.5) * 0.6) * 0.42) * PPF - cam.y; }
    else if (Number.isFinite(t.x)) { sx = t.x * PPF - cam.x; sy = (t.y - (t.z || 0) * 0.42) * PPF - cam.y; }
  }
  const x0 = clamp(Math.round(sx - w2 / 2), 0, W - w2), y0 = clamp(Math.round(sy - h2 / 2), 0, H - h2);
  PUNCH.x0 = x0; PUNCH.y0 = y0; PUNCH.drawn = true;
  sctx.clearRect(0, 0, w2, h2);
  sctx.drawImage(ctx.canvas, x0, y0, w2, h2, 0, 0, w2, h2);
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scratch, 0, 0, w2, h2, 0, 0, w2 * k, h2 * k);
  ctx.imageSmoothingEnabled = sm;
}
