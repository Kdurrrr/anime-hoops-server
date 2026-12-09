// Court paint (lines, keys, sunset centre circle, lettering) + a tiny 3x5 pixel font.
import { PPF, COURT, HOOPS } from './config.js';
import { rect, disc, ellipse, line, rng } from './pixel.js';

export const PAL = {
  apron: '#5a4a8e', apronEdge: '#3f3470', court: '#36b5ad', courtWorn: '#4cc4b8', key: '#ff6f9a', line: '#fff8ec',
  sun1: '#ffc65a', sun2: '#ff9a4d', sun3: '#ff6f9a',
};
const F = (v) => Math.round(v * PPF);

const GLYPHS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '!': '010010010000010', '?': '110001010000010', '-': '000000111000000', '.': '000000000000010',
  ' ': '000000000000000', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
};
export function pixelText(ctx, text, x, y, scale, color) {
  let cx = x;
  for (const ch of String(text).toUpperCase()) {
    const g = GLYPHS[ch] || GLYPHS[' '];
    for (let i = 0; i < 15; i++) if (g[i] === '1') rect(ctx, cx + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale, color);
    cx += 4 * scale;
  }
}
export const textWidth = (t, s) => String(t).length * 4 * s - s;

function arc(ctx, cx, cy, r, a0, a1, c, dash = 0) {
  const steps = Math.ceil(Math.abs(a1 - a0) * r * PPF * 1.6);
  let last = '';
  for (let i = 0; i <= steps; i++) {
    if (dash && Math.floor(i / dash) % 2) continue;
    const a = a0 + (a1 - a0) * (i / steps);
    const x = Math.round((cx + Math.cos(a) * r) * PPF), y = Math.round((cy + Math.sin(a) * r) * PPF);
    const k = x + ',' + y;
    if (k !== last) rect(ctx, x, y, 1, 1, c);
    last = k;
  }
}

export function drawCourt(ctx) {
  const L = PAL.line, { x, y, w, h } = COURT, my = y + h / 2;
  const R = rng(11);
  for (const hoop of HOOPS) {
    ellipse(ctx, F(hoop.x + hoop.dir * 9), F(hoop.y), F(11), F(9), 0, (u, v) => ((u * 7 + v * 13) % 1 > 0.55 ? PAL.courtWorn : null));
  }
  rect(ctx, F(x), F(y), F(w) + 1, 1, L); rect(ctx, F(x), F(y + h), F(w) + 1, 1, L);
  rect(ctx, F(x), F(y), 1, F(h), L); rect(ctx, F(x + w), F(y), 1, F(h) + 1, L);
  const ccx = x + w / 2;
  disc(ctx, F(ccx), F(my), 6 * PPF, PAL.sun3);
  ellipse(ctx, F(ccx), F(my), 4.2 * PPF, 4.2 * PPF, 0, (u, v) => (v < -0.35 ? PAL.sun1 : v < 0.15 ? PAL.sun2 : null));
  for (let i = 0; i < 3; i++) rect(ctx, F(ccx - 4.6), F(my + 0.9 + i * 1.2), F(9.2), 2, PAL.sun3);
  arc(ctx, ccx, my, 6, 0, Math.PI * 2, L);
  arc(ctx, ccx, my, 2, 0, Math.PI * 2, L);
  rect(ctx, F(x + w / 2), F(y), 1, F(h), L);
  for (const hoop of HOOPS) {
    const d = hoop.dir, base = d > 0 ? x : x + w, keyFar = base + d * 19;
    const kx0 = Math.min(base, keyFar), ky0 = my - 8;
    rect(ctx, F(kx0) + (d > 0 ? 1 : 0), F(ky0) + 1, F(19) - 1, F(16) - 1, PAL.key);
    rect(ctx, F(kx0), F(ky0), F(19) + 1, 1, L); rect(ctx, F(kx0), F(ky0 + 16), F(19) + 1, 1, L);
    rect(ctx, F(keyFar), F(ky0), 1, F(16) + 1, L);
    for (const off of [7, 8, 11, 14]) { const hx = F(base + d * off); rect(ctx, hx, F(ky0) - 3, 1, 3, L); rect(ctx, hx, F(ky0 + 16) + 1, 1, 3, L); }
    const outA = d > 0 ? [-Math.PI / 2, Math.PI / 2] : [Math.PI / 2, Math.PI * 1.5];
    const inA = d > 0 ? [Math.PI / 2, Math.PI * 1.5] : [-Math.PI / 2, Math.PI / 2];
    arc(ctx, keyFar, my, 6, outA[0], outA[1], L);
    arc(ctx, keyFar, my, 6, inA[0], inA[1], L, 4);
    const cornerDy = 22, R3 = 23.75, cornerEnd = hoop.x + d * Math.sqrt(R3 * R3 - cornerDy * cornerDy);
    for (const sy3 of [my - cornerDy, my + cornerDy]) { const xa = Math.min(base, cornerEnd), xb = Math.max(base, cornerEnd); rect(ctx, F(xa), F(sy3), F(xb - xa) + 1, 1, L); }
    const am = Math.asin(cornerDy / R3);
    if (d > 0) arc(ctx, hoop.x, my, R3, -am, am, L); else arc(ctx, hoop.x, my, R3, Math.PI - am, Math.PI + am, L);
    if (d > 0) arc(ctx, hoop.x, my, 4, -Math.PI / 2, Math.PI / 2, L); else arc(ctx, hoop.x, my, 4, Math.PI / 2, Math.PI * 1.5, L);
  }
  const t1 = 'SOUTH BEACH', t2 = 'MIAMI';
  pixelText(ctx, t1, F(x + w / 2) - textWidth(t1, 2) / 2, F(y - 2.5) - 5, 2, '#fff1f4');
  pixelText(ctx, t2, F(x + w / 2) - textWidth(t2, 2) / 2, F(y + h + 2.5) - 5, 2, '#ffc65a');
  // hairline cracks + scuffs where sneakers stop
  for (let c = 0; c < 30; c++) {
    let cx = F(x - 4 + R() * (w + 8)), cy = F(y - 4 + R() * (h + 8)), a = R() * Math.PI * 2;
    const n = 6 + Math.floor(R() * 18);
    for (let i = 0; i < n; i++) { a += (R() - 0.5) * 1.2; const nx = cx + Math.cos(a) * 2, ny = cy + Math.sin(a) * 2; line(ctx, cx, cy, nx, ny, 'rgba(25,35,70,0.25)'); cx = nx; cy = ny; }
  }
  for (let s = 0; s < 70; s++) {
    const hx = HOOPS[s % 2].x + HOOPS[s % 2].dir * (3 + R() * 18), hy = my + (R() - 0.5) * 22;
    line(ctx, F(hx), F(hy), F(hx) + 2 + R() * 3, F(hy) + (R() - 0.5) * 2, 'rgba(30,30,40,0.18)');
  }
}
