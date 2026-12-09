// UNCLE SAM's top hat (q14): one drawing for the live Awakening, the ult overlay and the in-game prop on the real head.
// A prop with volume, not an icon: a cylinder crown of vertical red and white stripes lit from the top-left (the left
// column bright, the right columns in shade), an oval top, a blue band with one white star, a brim drawn as a flat oval
// (a lit upper edge, a dark underside), an ink outline, and a soft stepped shadow on the floor under it. Pixel art:
// integer rects only. Pure.
export const HAT = {
  ink: '#0a0c18', red: '#d8283a', redLt: '#f25a68', redDk: '#8e1324', white: '#f6f6f2', whiteLt: '#ffffff', whiteDk: '#a9aebb',
  blue: '#2a4fd0', blueLt: '#5a7cf0', navy: '#142a6e', navyDk: '#0a1640', star: '#ffffff', shadow: '#000000',
};
// a five-pointed pixel star (5 x 5; k = 2 draws it 10 x 10) centred on (x, y)
const STAR5 = ['..#..', '#####', '.###.', '.#.#.', '#...#'];
export function star5(c, x, y, k = 1) {
  const x0 = Math.round(x - 2.5 * k), y0 = Math.round(y - 2.5 * k);
  for (let r = 0; r < 5; r++) for (let q = 0; q < 5; q++) if (STAR5[r][q] === '#') c.fillRect(x0 + q * k, y0 + r * k, k, k);
}

// (bx, by): the middle of the brim in canvas pixels (the hat sits on it); s: integer scale (1 = the game's size);
// a: alpha; floorY: canvas y of the floor under it (null: no shadow); lift: 0..1 an extra lit edge (a raised hat
// catching the light); part: 'all' | 'shadow' (only the floor shadow: drawn in a ground pass, under the bodies) |
// 'hat' (no shadow)
export function drawHat(c, bx, by, { s = 1, a = 1, floorY = null, lift = 0, part = 'all', cols = HAT } = {}) {
  if (a <= 0.02) return;
  s = Math.max(1, Math.round(s));
  const X = Math.round(bx), Y = Math.round(by);
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(X + x * s, Y + y * s, w * s, h * s); };
  c.save();
  // the shadow on the floor: wider and fainter the higher the hat is
  if (floorY != null && part !== 'hat') {
    const up = Math.max(0, floorY - Y), k = Math.max(0.2, 1 - up / 90), w = (7 + up / 14) * s, h = Math.max(1, Math.round(w * 0.3));
    c.globalAlpha = Math.round(a * 0.4 * k * 8) / 8; c.fillStyle = cols.shadow;
    for (let r = -h; r <= h; r++) { const hw = Math.round(w * Math.sqrt(Math.max(0, 1 - (r * r) / (h * h + 0.01)))); c.fillRect(X - hw, Math.round(floorY) + r, hw * 2, 1); }
  }
  if (part === 'shadow') { c.restore(); return; }
  c.globalAlpha = Math.round(a * 8) / 8;
  // the ink outline: brim oval and crown block, one pixel out
  R(-7, -1, 15, 3, cols.ink); R(-6, -2, 13, 1, cols.ink); R(-6, 2, 13, 1, cols.ink);
  R(-4, -12, 9, 11, cols.ink);
  // the brim: dark underside, the body, a lit top edge on the left
  R(-6, 0, 13, 2, cols.navyDk); R(-6, -1, 13, 1, cols.navy); R(-5, -1, 5, 1, cols.blue); R(-5, -1, 2, 1, cols.blueLt);
  // the crown: seven vertical stripes, shaded by column (light from the top-left)
  const STR = [cols.red, cols.white, cols.red, cols.white, cols.red, cols.white, cols.red];
  for (let i = 0; i < 7; i++) {
    const red = i % 2 === 0, shade = i === 0 ? 'lt' : i >= 5 ? 'dk' : '';
    const col = shade === 'lt' ? (red ? cols.redLt : cols.whiteLt) : shade === 'dk' ? (red ? cols.redDk : cols.whiteDk) : STR[i];
    R(-3 + i, -10, 1, 7, col);
  }
  // the oval top of the crown (lit), the band (blue, darker on the right) and its star
  R(-3, -11, 7, 1, cols.whiteDk); R(-2, -11, 4, 1, cols.white); R(-2, -11, 2, 1, cols.whiteLt);
  R(-3, -3, 7, 2, cols.blue); R(2, -3, 2, 2, cols.navy); R(-3, -3, 1, 2, cols.blueLt);
  R(0, -3, 1, 2, cols.star); R(-1, -2, 3, 1, cols.star);
  // a raised hat catches the light along its left side
  if (lift > 0.05) { c.globalAlpha = Math.round(a * lift * 8) / 8; R(-4, -11, 1, 10, cols.whiteLt); R(-7, -1, 1, 2, cols.whiteLt); }
  c.restore();
}
