// play/view/debug.js - developer overlays for the play layer (A8; GAMEPLAY-PLAN §2.13): steal wedges, block volumes,
// protection windows, ball height, your pass cone, and each athlete's running action and phase. Off by default
// (view.debug.on = true, or the dev panel). Drawn in the camera transform (hooks.draw.air); reads only.
import { ACT } from '../contracts.js';
import { pixelText } from '../../../render/pixelfont.js';
import { ring, line, disc } from '../../fx/raster.js';
import { PP, wx, wy, PPF, runOf, phaseOf, headTop } from './util.js';

export function createDebug(V) {
  const D = { on: false };
  const label = (c, s, X, Y, pal) => { const cv = pixelText(s, pal); c.drawImage(cv, Math.round(X - cv.width / 2), Math.round(Y)); };
  D.draw = (c) => {
    if (!D.on) return;
    const play = V.play, you = V.you();
    for (const p of V.world.athletes) {
      if (!p.pos) continue;
      const X = wx(p.pos.x), Y = wy(p.pos.y);
      // the steal wedge while a steal is live
      const sr = runOf(p, ACT.STEAL);
      if (sr && phaseOf(sr) === 'active') {
        const a = sr.data?.ang ?? p.facing ?? 0, r = (PP('steal.range', p, 4.5) ?? 4.5) * PPF, cone = PP('steal.cone', p, 1.2) ?? 1.2;
        c.fillStyle = '#ff6a6a'; ring(c, X, Y, r, r * 0.6, 1, a - cone, a + cone);
        line(c, X, Y, X + Math.cos(a - cone) * r, Y + Math.sin(a - cone) * r * 0.6, 1); line(c, X, Y, X + Math.cos(a + cone) * r, Y + Math.sin(a + cone) * r * 0.6, 1);
      }
      // the block volume while jumping
      let vol = null; try { vol = play.block?.reachVolume?.(p) || null; } catch { vol = null; }
      if (vol) {
        c.fillStyle = '#ffd34d';
        ring(c, wx(vol.x), wy(vol.y, vol.z0 ?? 0), (vol.r || 1) * PPF, (vol.r || 1) * PPF * 0.6, 1);
        ring(c, wx(vol.x), wy(vol.y, vol.z1 ?? 0), (vol.r || 1) * PPF, (vol.r || 1) * PPF * 0.6, 1);
      }
      // protection windows (every category, as a list over the head)
      const prot = p.play?.prot;
      if (prot?.length) { let k = 0; for (const w of prot) if (w.opened) { label(c, String(w.cat).toUpperCase().slice(0, 14), X, wy(p.pos.y, headTop(p)) - 26 - k * 9, ['#bff6ff', '#5fc8e8']); k++; } }
      // the running action and its phase
      const r0 = p.play?.runs?.[0];
      if (r0) label(c, `${r0.id}:${phaseOf(r0) || ''}`.toUpperCase().slice(0, 18), X, Y + 6, ['#ffffff', '#c8c6e0']);
    }
    // the ball's height: a plumb line from the floor with its z
    const b = play.gameBall?.();
    if (b) {
      const X = wx(b.x), Y0 = wy(b.y, 0), Y1 = wy(b.y, b.z || 0);
      c.fillStyle = '#ffb060'; line(c, X, Y0, X, Y1, 1); disc(c, X, Y0, 2, 1);
      label(c, `${(b.z || 0).toFixed(1)}`, X + 10, Y1 - 4, ['#ffe0b0', '#ffb060']);
    }
    // your pass cone while you hold the ball
    if (you?.ball) {
      const cone = PP('pass.cone', you, 0.44) ?? 0.44, range = (PP('pass.range', you, 40) ?? 40) * PPF, a = you.facing ?? 0;
      const X = wx(you.pos.x), Y = wy(you.pos.y);
      c.fillStyle = '#88ffb0';
      line(c, X, Y, X + Math.cos(a - cone) * range, Y + Math.sin(a - cone) * range, 1);
      line(c, X, Y, X + Math.cos(a + cone) * range, Y + Math.sin(a + cone) * range, 1);
    }
  };
  return D;
}
