// live/scripts/util.js - helpers the scripts share.

// a point on the floor in the hero's stage frame: f feet ahead of where he faces at stage angle `a` (the script's face
// track value), r feet toward his strong hand's side. Returns world feet.
export function stagePt(R, f, r, a = 0, from = null) {
  const th = Math.PI / 2 - R.m * a, fx = Math.cos(th), fy = Math.sin(th), kH = R.who?.d?.kH || 1;
  const x0 = from ? from.x : R.x, y0 = from ? from.y : R.y;
  return { x: x0 + (fx * f + -fy * R.s * r) * kH, y: y0 + (fy * f + fx * R.s * r) * kH };
}
// the nearest few opponents, nearest first
export function nearest(C, n = 3) {
  return C.foes().map((a) => ({ a, d: Math.hypot(a.pos.x - C.x, a.pos.y - C.y) })).sort((p, q) => p.d - q.d).slice(0, n).map((e) => e.a);
}
// screen-stage directions in world feet: `along` = toward the side the hero faced (stage right), `toCam` = toward the camera
export const along = (C, d) => C.x + C.m * d;
