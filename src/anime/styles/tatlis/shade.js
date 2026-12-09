// TATLIS's dark copies of the REAL player (the Awakening's "dead crowd" and the ultimate's ink doubles): his own posed
// sprite drawn by the engine into a small canvas, filled flat with a colour (fx/afterimage.js createSilhouettes - read,
// not edited), with an optional 1 px edge in a second colour. Never a drawn figure: only his own outline. A render
// cache, nothing else: the picture is a pure function of this frame's pose (both passes of a frame reuse one render).
import { createSilhouettes, SIL_W, SIL_FOOT } from '../../fx/afterimage.js';

let S = null, A = null, B = null, M = null, key = null;
const so = { x: 0, y: 0 }, OUT = { c: null, x: 0, y: 0, w: SIL_W, foot: SIL_FOOT };
// -> { c (the canvas: fill, edged), x, y (the box's world-pixel origin), w, foot } | null (no canvas / no rig)
export function shade(C, fill, edge) {
  try {
    const an = C.anime, eng = an?.engine;
    if (!eng?.drawPlayers || typeof document === 'undefined' || !document.createElement) return null;
    const rig = an.anim?.rigFor ? an.anim.rigFor(C.who) : C.who;
    if (!rig?.J?.hip) return null;
    if (!S) { S = createSilhouettes({ drawPlayers: eng.drawPlayers, PPF: eng.PPF }); A = S.mk(); B = S.mk(); M = S.mk(); }
    const k = `${C.T}|${fill}|${edge}`;
    if (key !== k) {
      if (!S.render(A, rig, fill, so)) { key = null; return null; }
      if (edge) {
        S.retint(A, B, edge);
        M.setTransform(1, 0, 0, 1, 0, 0); M.globalAlpha = 1; M.globalCompositeOperation = 'copy'; M.drawImage(B.canvas, -1, 0);
        M.globalCompositeOperation = 'source-over'; M.drawImage(B.canvas, 1, 0); M.drawImage(B.canvas, 0, -1); M.drawImage(B.canvas, 0, 1);
        M.drawImage(A.canvas, 0, 0);
      }
      key = k; OUT.x = so.x; OUT.y = so.y;
    }
    OUT.c = edge ? M.canvas : A.canvas;
    return OUT;
  } catch { return null; }
}
// draw a copy displaced by (dx, dy) world px, mirrored when o.flip, scaled about its feet by (o.sx, o.sy)
export function stamp(c, sh, dx, dy, a, o = {}) {
  if (!sh || !(a > 0.02)) return;
  const fx = sh.x + (sh.w >> 1) + dx, fy = sh.y + sh.foot + dy, sx = (o.sx ?? 1) * (o.flip ? -1 : 1), sy = o.sy ?? 1;
  c.save(); c.imageSmoothingEnabled = false; c.globalAlpha = Math.min(1, a);
  c.translate(Math.round(fx), Math.round(fy)); c.scale(sx, sy);
  c.drawImage(sh.c, -(sh.w >> 1), -sh.foot);
  c.restore(); c.globalAlpha = 1;
}
