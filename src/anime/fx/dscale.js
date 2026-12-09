// fx/dscale.js - the D unit (directive 08 s.4.1): effect sizes relative to the character's ground footprint.
//
// D is one athlete's footprint diameter in FEET, read from the athlete's own capabilities (p.d.shoulderHalf: the
// shoulders set the footprint seen from above), so a big body gets a bigger aura and nothing is a pixel literal.
// Sizes in fx2 specs are in D. They turn into feet at spawn (x D of the owner) and into screen pixels at draw time
// through pxPerFt() = PPF x camera zoom, so effects stay proportional when:
//   - the camera zooms (cam.zoom, 1 when absent: the anime camera has no zoom today, anim/camera.js),
//   - the window changes size (main.js keeps ~270 world pixels of height and scales the canvas by whole steps, so a
//     world foot is always PPF canvas pixels),
//   - the court scale changes (PPF is the court scale: everything is feet until the last step),
//   - a character moves between environments (D travels with the athlete),
//   - a cinematic changes the view (pass the cinematic's zoom in cam.zoom).
//
//   dOf(p)            D in feet for an athlete (or a number, or { d }), fallback D0
//   D0                the reference D (an average-shouldered athlete, 18 in shoulders): 1.7 ft
//   ft(p, k)          k D in feet
//   pxPerFt(core)     screen pixels per foot right now
//   dPx(p, core, k)   k D in screen pixels right now
//   SIZES             the directive's reference sizes in D (small contact burst, aura radius, impacts, shockwaves)
export const D0 = 1.7;
const FOOT_PER_SHOULDER = 1.12;            // footprint = shoulder width + a little for the arms/feet seen from above

export function dOf(p) {
  if (typeof p === 'number') return p > 0 ? p : D0;
  if (!p) return D0;
  if (typeof p.dUnit === 'number') return p.dUnit;          // an explicit override (a prop, a cinematic double)
  const sh = p.d && p.d.shoulderHalf;
  if (typeof sh === 'number' && sh > 0) return Math.max(1.2, Math.min(3.2, sh * 2 * FOOT_PER_SHOULDER));
  const H = p.d && p.d.H;
  if (typeof H === 'number' && H > 0) return Math.max(1.2, Math.min(3.2, H * 0.3));
  return D0;
}
export const ft = (p, k) => dOf(p) * k;
export const zoomOf = (cam) => (cam && cam.zoom > 0 ? cam.zoom : 1);
export const pxPerFt = (core) => core.PPF * zoomOf(core.cam);
export const dPx = (p, core, k = 1) => dOf(p) * k * pxPerFt(core);

export const SIZES = {
  contact: [0.15, 0.4],       // small contact burst
  aura: [0.5, 0.9],           // ordinary aura radius
  auraUp: [0.8, 1.4],         // enhanced aura radius
  impact: [1, 2],             // large impact burst
  shock: [3, 6],              // major cinematic shockwave
};
