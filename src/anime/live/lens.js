// live/lens.js - the cinematic camera. The game renders at its logical size and is shown at a whole multiple; the lens
// magnifies that finished frame with a CSS transform on the game canvas, so a zoom is smooth and fractional, pans are
// sub-pixel, a small roll is possible, the pixels stay crisp (image-rendering: pixelated) and it costs no CPU. Nothing
// in the game reads it: clear() puts the canvas back exactly as it was.
//
//   lens.apply({ z, ox, oy, roll, fx, fy, sx, sy, region })   z = zoom of the canvas's own CSS box (1 = none), ox/oy =
//       where the focus sits on screen as a fraction of the viewport from its centre (0, 0 = dead centre; oy 0.1 = a
//       tenth of the screen lower), roll in degrees, fx/fy = the focus in logical canvas pixels, sx/sy = shake in
//       logical pixels. region (q14) = [x0, y0, x1, y1] in logical canvas pixels: the part of the canvas the screen may
//       show (default all of it). The frame always covers the viewport with it: a smaller region is a tighter clamp
//       (the overscanned canvas of a pull-out keeps the gameplay framing until the script asks for more).
//   lens.clear()       the canvas as the page left it (also when another lens or a lost run left a transform on it)
//   lens.stale()       true when the canvas carries a lens transform this lens is not holding (a run that was dropped)
import { clamp } from './kit.js';

const MARK = 'liveLens';                                             // (the canvas's dataset flag: a lens transform is on)

export function createLens(anime) {
  const cv = anime.ctx?.canvas;
  const S = { on: false, z: 1, tx: 0, ty: 0, roll: 0, vx: 0, vy: 0 };
  const has = !!(cv && cv.style && typeof innerWidth === 'number');
  const marked = () => !!(has && cv.dataset && cv.dataset[MARK]);
  function wipe() {
    cv.style.transform = ''; cv.style.transformOrigin = ''; cv.style.willChange = '';
    if (cv.dataset) delete cv.dataset[MARK];
  }
  function clear() {
    if (!has) return;
    if (!S.on && !marked()) return;
    wipe();
    S.on = false; S.z = 1; S.tx = 0; S.ty = 0; S.roll = 0;
  }
  // (a new lens on a canvas a dropped run left zoomed - a room left mid-cinematic: start clean)
  if (marked()) wipe();
  function apply(o) {
    if (!has) return;
    const W = cv.width || 1, H = cv.height || 1, rg = o.region;
    const rx0 = rg ? clamp(rg[0], 0, W) : 0, ry0 = rg ? clamp(rg[1], 0, H) : 0, rx1 = rg ? clamp(rg[2], rx0 + 1, W) : W, ry1 = rg ? clamp(rg[3], ry0 + 1, H) : H;
    const full = !rg || (rx0 <= 0 && ry0 <= 0 && rx1 >= W && ry1 >= H);
    let z = Math.max(1, o.z || 1), roll = o.roll || 0;
    const sx = o.sx || 0, sy = o.sy || 0;
    if (full && z <= 1.0005 && Math.abs(roll) < 0.01 && Math.abs(sx) < 0.01 && Math.abs(sy) < 0.01) { clear(); return; }
    const vw = innerWidth, vh = innerHeight, cw = parseFloat(cv.style.width) || cv.clientWidth || vw;
    const s = cw / W;                                                // CSS px per logical px
    // a region must cover the viewport: never less zoom than that
    z = Math.max(z, vw / (s * (rx1 - rx0)), vh / (s * (ry1 - ry0)));
    // a rolled frame must still cover the viewport: it has to cover the viewport's own rotated box, which is m times
    // larger about the centre. If the zoom is too small for that, there is less roll.
    let th = (roll * Math.PI) / 180;
    const asp = Math.max(vw / vh, vh / vw);
    const zr = Math.min(z * s * (rx1 - rx0) / vw, z * s * (ry1 - ry0) / vh);   // (how much the region over-covers)
    let m = Math.cos(Math.abs(th)) + Math.sin(Math.abs(th)) * asp;
    if (m > zr) { const lim = Math.max(0, (zr - 1) / asp); th = Math.sign(th) * Math.min(Math.abs(th), lim); m = Math.cos(Math.abs(th)) + Math.sin(Math.abs(th)) * asp; }
    const zc = z, k = zc * s;
    const Vx = vw * (0.5 + (o.ox || 0)), Vy = vh * (0.5 + (o.oy || 0));
    let tx = Vx - k * (o.fx ?? W / 2) + sx * k, ty = Vy - k * (o.fy ?? H / 2) + sy * k;
    const mx = (vw * (m - 1)) / 2, my = (vh * (m - 1)) / 2;
    const lox = vw + mx - k * rx1, hix = -mx - k * rx0, loy = vh + my - k * ry1, hiy = -my - k * ry0;
    tx = lox <= hix ? clamp(tx, lox, hix) : (vw - k * (rx0 + rx1)) / 2;          // (cannot cover: centre it)
    ty = loy <= hiy ? clamp(ty, loy, hiy) : (vh - k * (ry0 + ry1)) / 2;
    S.on = true; S.z = zc; S.tx = tx; S.ty = ty; S.roll = (th * 180) / Math.PI; S.vx = Vx; S.vy = Vy;
    cv.style.transformOrigin = '0 0';
    cv.style.willChange = 'transform';
    if (cv.dataset) cv.dataset[MARK] = '1';
    const rot = Math.abs(th) > 1e-4 ? `translate(${(vw / 2).toFixed(2)}px, ${(vh / 2).toFixed(2)}px) rotate(${S.roll.toFixed(3)}deg) translate(${(-vw / 2).toFixed(2)}px, ${(-vh / 2).toFixed(2)}px) ` : '';
    cv.style.transform = `${rot}translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${zc.toFixed(4)})`;
  }
  return { apply, clear, state: S, get on() { return S.on; }, stale: () => !S.on && marked() };
}
