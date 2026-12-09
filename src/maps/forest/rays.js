// Volumetric light through the canopy. Each frame this paints a small screen-sized mask for the
// compositor (lighting.js): red where the ground lies under a canopy (each clump's footprint where the
// sun projects it, a little enlarged so the sheets of light past the crowns' edges count too), green
// where the crowns themselves are. The shader marches every pixel down the light's path through that
// mask and the live shadow buffer: wherever the path lands on a fleck of sunlit ground under the leaves,
// that air is in a beam. So the shafts come from the real gaps, sway when the leaves do, vanish under a
// passing cloud, stretch long and gold at sunset, and go faint and blue under the moon.
import { PPF, HZ, SUN } from '../../config.js';
import { sky } from '../../sky.js';
import { forestTrees, footprintSprites } from './trees.js';

let cv = null, crownCv = null;
export const rayState = { last: null };      // (dev: the last frame's ray settings)
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export function updateRays(comp, cam, W, H, view, t, cover = 0) {
  if (!comp) return;
  // how strong: the sun (or the moon) through the weather; more visible when the sun is low
  const lum = sky.direct[0] * 0.3 + sky.direct[1] * 0.59 + sky.direct[2] * 0.11;
  const moon = sky.night > 0.6;
  let str = Math.min(1, lum / 0.5) * (1 - cover * 0.9) * (moon ? 1.6 : 1 + sky.golden * 0.9) * 0.62;
  if (str < 0.02) { comp.rays = null; return; }
  if (!cv || cv.width !== W || cv.height !== H) { cv = mk(W, H); crownCv = mk(W, H); }
  const g = cv.getContext('2d'), gc = crownCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  gc.setTransform(1, 0, 0, 1, 0, 0); gc.globalCompositeOperation = 'source-over'; gc.clearRect(0, 0, W, H);
  g.setTransform(1, 0, 0, 1, -cam.x, -cam.y); gc.setTransform(1, 0, 0, 1, -cam.x, -cam.y);
  // footprints (red) and crowns (green; they win where they overlap a footprint)
  footprintSprites(g, view, t, 1.18);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ff0000'; g.fillRect(0, 0, W, H);
  for (const T of forestTrees) if (T.cache && T.ox !== undefined && T.ox - cam.x < W && T.ox + T.cache.width - cam.x > 0 && T.oy - cam.y < H && T.oy + T.cache.height - cam.y > 0) gc.drawImage(T.cache, T.ox, T.oy);
  gc.setTransform(1, 0, 0, 1, 0, 0); gc.globalCompositeOperation = 'source-in'; gc.fillStyle = '#00ff00'; gc.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over'; g.drawImage(crownCv, 0, 0);
  // the light's path on screen: per foot of height it drops it moves SUN sideways and HZ up the screen
  // (so on screen it travels by (SUN.x, SUN.y + HZ) per foot); a beam spans about a canopy's height
  const dx = SUN.x, dy = SUN.y + HZ, L = Math.hypot(dx, dy) || 1;
  const span = Math.min(260, 16 * L * PPF), step = span / 36;
  const ux = (dx / L) * step, uy = (dy / L) * step;
  // colour: the sun's own (warmer when low), or the moon's
  const c = sky.direct, m = Math.max(c[0], c[1], c[2]) || 1;
  const col = moon ? [0.55, 0.68, 1.0] : [c[0] / m, (c[1] / m) * (0.96 - sky.golden * 0.08), (c[2] / m) * (0.85 - sky.golden * 0.25)];
  comp.rays = { cv, dir: [ux / W, -uy / H], perp: [-dy / L, dx / L], cam: [cam.x, cam.y], str, col };
  rayState.last = comp.rays;
}
