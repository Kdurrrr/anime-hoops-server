// live/lens.js - the cinematic camera. The game renders at its logical size and is shown at a whole multiple; the lens
// magnifies that finished frame with a CSS transform on the game canvas, so a zoom is smooth and fractional, pans are
// sub-pixel, a small roll is possible, the pixels stay crisp (image-rendering: pixelated) and it costs no CPU. Nothing
// in the game reads it: clear() puts the canvas back exactly as it was.
//
//   lens.apply({ z, ox, oy, roll, fx, fy, sx, sy })     z = zoom (1 = none), ox/oy = where the focus sits on screen as a
//       fraction of the viewport from its centre (0, 0 = dead centre; oy 0.1 = a tenth of the screen lower), roll in
//       degrees, fx/fy = the focus in logical canvas pixels, sx/sy = shake in logical pixels
//   lens.clear()
import { clamp } from './kit.js';

export function createLens(anime) {
  const cv = anime.ctx?.canvas;
  const S = { on: false, z: 1, tx: 0, ty: 0, roll: 0, vx: 0, vy: 0 };
  const has = !!(cv && cv.style && typeof innerWidth === 'number');
  function clear() {
    if (!has || !S.on) return;
    cv.style.transform = ''; cv.style.transformOrigin = ''; cv.style.willChange = '';
    S.on = false; S.z = 1; S.tx = 0; S.ty = 0; S.roll = 0;
  }
  function apply(o) {
    if (!has) return;
    let z = Math.max(1, o.z || 1), roll = o.roll || 0;
    const sx = o.sx || 0, sy = o.sy || 0;
    if (z <= 1.0005 && Math.abs(roll) < 0.01 && Math.abs(sx) < 0.01 && Math.abs(sy) < 0.01) { clear(); return; }
    const vw = innerWidth, vh = innerHeight, cw = parseFloat(cv.style.width) || cv.clientWidth || vw, ch = parseFloat(cv.style.height) || cv.clientHeight || vh;
    const s = cw / (cv.width || 1);                                  // CSS px per logical px
    // a rolled frame must still cover the viewport: it has to cover the viewport's own rotated box, which is m times
    // larger about the centre. If the zoom is too small for that, there is less roll.
    let th = (roll * Math.PI) / 180;
    const asp = Math.max(vw / vh, vh / vw);
    let m = Math.cos(Math.abs(th)) + Math.sin(Math.abs(th)) * asp;
    if (m > z) { const lim = Math.max(0, (z - 1) / asp); th = Math.sign(th) * Math.min(Math.abs(th), lim); m = Math.cos(Math.abs(th)) + Math.sin(Math.abs(th)) * asp; }
    const zc = z;
    const Vx = vw * (0.5 + (o.ox || 0)), Vy = vh * (0.5 + (o.oy || 0));
    let tx = Vx - zc * s * (o.fx ?? cv.width / 2) + sx * s * zc, ty = Vy - zc * s * (o.fy ?? cv.height / 2) + sy * s * zc;
    const mx = (vw * (m - 1)) / 2, my = (vh * (m - 1)) / 2;
    tx = clamp(tx, vw + mx - zc * cw, -mx); ty = clamp(ty, vh + my - zc * ch, -my);
    if (vw + mx - zc * cw > -mx) tx = (vw - zc * cw) / 2;            // (cannot cover: centre it)
    if (vh + my - zc * ch > -my) ty = (vh - zc * ch) / 2;
    S.on = true; S.z = zc; S.tx = tx; S.ty = ty; S.roll = (th * 180) / Math.PI; S.vx = Vx; S.vy = Vy;
    cv.style.transformOrigin = '0 0';
    cv.style.willChange = 'transform';
    const rot = Math.abs(th) > 1e-4 ? `translate(${(vw / 2).toFixed(2)}px, ${(vh / 2).toFixed(2)}px) rotate(${S.roll.toFixed(3)}deg) translate(${(-vw / 2).toFixed(2)}px, ${(-vh / 2).toFixed(2)}px) ` : '';
    cv.style.transform = `${rot}translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${zc.toFixed(4)})`;
  }
  return { apply, clear, state: S, get on() { return S.on; } };
}
