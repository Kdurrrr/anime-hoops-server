// anim/hd/figure.js - anime character art for the HD cinematics (Agent 12). Original procedural illustration, built
// from an athlete's look (skin, hair, hairStyle, eyes, jersey, trim, hat): clean variable-weight line art, two/three
// tone cel shading with hard shadow edges, a rim light in the Style colour, shaped hair with shadow and highlight bands
// and strands that move, expressive eyes. Parametric so any athlete and every Style reads right.
//
//   drawBust(g, look, o)     a three-quarter bust (face, hair, neck, shoulders, tank jersey)
//     o: { x, y (face centre, px), k (px per art unit; the head is ~112 units crown to chin), flip (face right),
//          light: 'key' | 'under' | 'shadow' (eyes in shadow) | 'flat', mouth: 'set' | 'grin' | 'shout' | 'smirk',
//          eye: { col, mode: 'normal' | 'glow' | 'bolt' | 'star' | 'flare' | 'void', glint: 'near' | 'far' | 'both' },
//          brow: 'hard' | 'calm' | 'raised', rim (colour), rimA, under (colour of an under-light), t (s), wind (0..1),
//          ink, tilt (rad), seed, sweat }
//   drawEyeCU(g, look, o)    an extreme close-up of one eye: { x, y, w (px eye width), open (0..1 lid), col (iris
//                            override), mode, gaze (-1..1), t, rim, glow (0..1), brow (true), skin (true) }
//   drawHandBall(g, look, o) a hand gripping the ball from above: { x, y, r (ball px), rim, t, spin, k }
//   drawBody(g, o)           a full-body action figure as a solid shape with a rim light: { x, y (feet), h (px tall),
//                            pose, face (1 right / -1 left), fill, rim, rimA, hair (hairStyle), t, lean }
//   lookPal(look)            the derived palette (skin / hair / jersey tones)
import { mixHex, darker, lighter, hexOr, rgba, lum, clamp, lerp } from './core.js';
import { TAU, poly, spline, taper, taperQ, quadPts, inked, within, cel, rim, glow, linGrad, radGrad } from './paint.js';
import { prng, seedOf } from '../../fx/prng.js';

export const INK = '#0b0710';

export function lookPal(L = {}) {
  const skin = hexOr(L.skin, '#d39a72'), hair = hexOr(L.hair, '#1d1714'), jersey = hexOr(L.jersey, '#3a3c46'), trim = hexOr(L.trim, '#ffffff');
  const dark = lum(skin) < 0.42;
  return {
    skin, skinS: mixHex(skin, dark ? '#1a0c1c' : '#7a3c5a', dark ? 0.38 : 0.34), skinSS: mixHex(skin, '#140816', 0.62), skinL: mixHex(skin, '#fff4ea', 0.3),
    blush: mixHex(skin, '#ff4a5a', 0.3),
    hair, hairS: mixHex(hair, '#0a0614', lum(hair) > 0.5 ? 0.42 : 0.55), hairL: mixHex(hair, '#ffffff', lum(hair) > 0.6 ? 0.55 : 0.42), hairD: mixHex(hair, '#000000', 0.7),
    eyes: hexOr(L.eyes, '#3a2a1a'), jersey, jerseyS: mixHex(jersey, '#140a24', 0.42), jerseyL: mixHex(jersey, '#ffffff', 0.25), trim,
    hat: hexOr(L.hat, jersey), style: L.hairStyle || 'short',
  };
}

// ================================================================ the bust
// art space: x right, y down, face centre (between the eyes) at 0,0; 3/4 view, turned to screen left
const FACE = [[-14, 50], [-24, 41], [-33, 24], [-37, 6], [-37, -12], [-33, -32], [-20, -52], [4, -60], [28, -52], [41, -32], [43, -8], [38, 10], [29, 27], [14, 40], [2, 47]];
const NECK = [[-14, 36], [-18, 56], [-22, 74], [28, 74], [25, 54], [26, 24]];
const TORSO = [[-19, 76], [-48, 88], [-84, 100], [-104, 124], [-112, 176], [118, 176], [110, 120], [88, 96], [52, 84], [24, 76]];
const JERSEY = [[-56, 176], [-50, 128], [-44, 100], [-34, 92], [-26, 106], [-12, 118], [6, 116], [18, 102], [28, 86], [44, 88], [56, 120], [68, 176]];
const EAR = [[33, -6], [40, -12], [46, -6], [45, 8], [40, 18], [33, 16]];
const buildPts = (pts) => (g) => spline(g, pts, true, 0.5);

export function drawBust(g, look, o = {}) {
  const P = lookPal(look), k = o.k ?? 4, t = o.t ?? 0, ink = o.ink || INK, rimC = o.rim || null, light = o.light || 'key';
  const seed = o.seed ?? seedOf(P.skin, P.hair, P.style, P.eyes);
  const W = Math.max(1.6, 2.4 * (k / 4));                  // line weight in art units -> constant-ish on screen
  g.save();
  g.translate(o.x ?? 0, o.y ?? 0);
  if (o.tilt) g.rotate(o.tilt);
  g.scale(o.flip ? -k : k, k);
  const lw = W / k * 1.0;                                   // (line widths below are in art units)
  const LW = Math.max(0.55, 1.15 * (4 / Math.max(2, k)) * W / 2.4);
  const inkO = { ink, w: LW, off: [LW * 0.35, LW * 0.4] };
  void lw;
  const R = prng(seed);
  const hairSet = hairShapes(P, R, t, o.wind ?? 0.4);

  // ---- back hair (behind everything)
  for (const h of hairSet.back) drawLock(g, h, P, inkO, rimC, o);

  // ---- torso and jersey
  const torso = buildPts(TORSO), jersey = (gg) => poly(gg, JERSEY);
  g.save(); g.translate(0, -12);
  inked(g, torso, P.skin, inkO);
  cel(g, torso, P.skinS, -22, 0);
  within(g, torso, () => { g.beginPath(); poly(g, [[-20, 74], [26, 74], [30, 98], [-4, 112], [-24, 96]]); g.fillStyle = P.skinS; g.fill(); });
  inked(g, jersey, P.jersey, inkO);
  cel(g, jersey, P.jerseyS, -16, 0);
  within(g, jersey, () => { g.fillStyle = rgba(P.jerseyS, 0.85); g.beginPath(); poly(g, [[-56, 176], [-50, 128], [-38, 150], [-30, 176]]); g.fill(); });
  // the trim along the neckline and armholes
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  const neckline = [[-34, 92], [-26, 106], [-12, 118], [6, 116], [18, 102], [28, 86]];
  g.strokeStyle = ink; g.lineWidth = 6.4; g.beginPath(); spline(g, neckline, false); g.stroke();
  g.strokeStyle = P.trim; g.lineWidth = 4; g.beginPath(); spline(g, neckline, false); g.stroke();
  for (const arm of [[[-44, 100], [-50, 128], [-56, 176]], [[44, 88], [56, 120], [68, 176]]]) {
    g.strokeStyle = ink; g.lineWidth = 5.6; g.beginPath(); spline(g, arm, false); g.stroke();
    g.strokeStyle = P.trim; g.lineWidth = 3.4; g.beginPath(); spline(g, arm, false); g.stroke();
  }
  g.restore();
  // collarbones and the trapezius line
  taperQ(g, -30, 96, -40, 92, -56, 96, 1.6, 0.2, rgba(P.skinSS, 0.8));
  taperQ(g, 30, 90, 38, 86, 48, 88, 1.4, 0.2, rgba(P.skinSS, 0.8));
  if (rimC) rim(g, torso, rimC, -3, 2, o.rimA ?? 0.95);
  g.restore();

  // ---- neck (under the jaw: a hard shadow)
  const neck = buildPts(NECK);
  inked(g, neck, P.skin, inkO);
  within(g, neck, () => { g.fillStyle = P.skinS; g.beginPath(); poly(g, [[-30, 20], [40, 20], [40, 46], [10, 58], [-20, 52]]); g.fill(); g.fillStyle = rgba(P.skinSS, 0.6); g.fillRect(14, 20, 30, 80); });
  // the sternocleidomastoid line
  taperQ(g, 14, 50, 6, 64, -4, 82, 1.3, 0.2, rgba(P.skinSS, 0.7));
  if (rimC) rim(g, neck, rimC, -2.4, 0, o.rimA ?? 0.95);

  // ---- ear and the head
  const face = buildPts(FACE);
  inked(g, buildPts(EAR), P.skinS, inkO);
  taperQ(g, 38, -4, 42, 2, 38, 10, 1.4, 0.3, P.skinSS);
  inked(g, face, P.skin, inkO);
  // cel shading: the turned-away side, under the cheekbone, under the hair (key light from the front-left)
  within(g, face, () => {
    if (light !== 'flat') {
      g.fillStyle = P.skinS;
      g.beginPath(); spline(g, [[22, -60], [26, -26], [23, -8], [27, 4], [22, 18], [12, 32], [2, 52], [60, 60], [60, -60]], true, 0.4); g.fill();
      // the cheekbone wedge, the jaw
      g.beginPath(); poly(g, [[-37, 12], [-28, 18], [-22, 34], [-14, 50], [-40, 50]]); g.fillStyle = rgba(P.skinS, 0.55); g.fill();
      // the shadow the fringe casts on the forehead (follows the bang tips)
      g.fillStyle = P.skinS;
      g.beginPath(); poly(g, hairSet.fringeShadow); g.fill();
    }
  });
  if (rimC) rim(g, face, rimC, -2.6, 1.2, o.rimA ?? 1);

  // ---- features
  const eo = o.eye || {};
  const glint = eo.glint || null, shadowEyes = light === 'shadow';
  brows(g, P, o.brow || 'hard', ink, shadowEyes);
  eye(g, P, 11, 1, 23, 17, false, eo, t, ink, shadowEyes && glint !== 'near' && glint !== 'both');
  eye(g, P, -24, 2, 14, 15, true, eo, t, ink, shadowEyes && glint !== 'far' && glint !== 'both');
  nose(g, P, ink);
  mouth(g, P, o.mouth || 'set', ink, t);

  // ---- front hair
  for (const h of hairSet.front) drawLock(g, h, P, inkO, rimC, o);
  if (hairSet.cap) hairSet.cap(g, inkO, rimC, o);

  // ---- lighting passes over the whole head
  if (light === 'under' || o.under) {
    const uc = o.under || rimC || '#ffd23a';
    within(g, (gg) => { face(gg); neck(gg); }, () => {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = linGrad(g, 0, -64, 0, 24, [[0, '#3a2848', 0.9], [0.6, '#8a6a90', 0.6], [1, '#ffffff', 0]]);
      g.fillRect(-60, -80, 130, 200);
      g.globalCompositeOperation = 'screen';
      g.fillStyle = linGrad(g, 0, 50, 0, 0, [[0, uc, 0.42], [1, uc, 0]]);
      g.fillRect(-60, 0, 130, 50);
      g.fillStyle = rgba(uc, 0.42); g.fillRect(-60, 50, 130, 40);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = rgba('#140818', 0.5); g.fillRect(-60, 46, 130, 60);
    });
    // the eyes catch the under-light
  }
  if (shadowEyes) {
    within(g, face, () => {
      g.fillStyle = rgba('#120612', 0.78);
      g.beginPath(); poly(g, [[-60, -80], [80, -80], [80, 12], [34, 14], [24, 9], [12, 15], [0, 10], [-10, 14], [-20, 9], [-30, 13], [-60, 10]]); g.fill();
    });
    // the glinting eye: a hard highlight and a glow
    const ge = glint === 'far' ? [-24, 2] : [11, 1], gc = eo.col || rimC || '#ffffff';
    if (glint) {
      glow(g, ge[0] + 2, ge[1], 26, gc, 0.9);
      g.save(); g.globalCompositeOperation = 'lighter';
      taperQ(g, ge[0] - 10, ge[1] + 1, ge[0] + 2, ge[1] - 3, ge[0] + 14, ge[1] - 1, 0.6, 0.6, rgba(gc, 1), 3.4);
      g.restore();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(ge[0] + 3, ge[1] - 1, 2.6, 2, 0, 0, TAU); g.fill();
    }
  }
  if (o.sweat) { g.fillStyle = rgba('#dff6ff', 0.9); g.beginPath(); g.ellipse(-34, -10, 2, 4, 0.2, 0, TAU); g.fill(); }
  g.restore();
}

// ---------------------------------------------------------------- eyes
function brows(g, P, kind, ink, dark) {
  const col = dark ? P.hairD : mixHex(P.hair, '#000000', 0.35), up = kind === 'raised' ? -4 : 0, hard = kind === 'hard' ? 1 : kind === 'calm' ? 0 : 0.4;
  // near brow: thick at the inner end, angled down toward the nose when hard
  taperQ(g, -2, -14 + hard * 3 + up, 12, -21 - hard * 1 + up, 30, -19 + up, 4.6, 1.2, col, 4.2);
  // far brow, shorter (foreshortened)
  taperQ(g, -16, -13 + hard * 3 + up, -24, -18 + up, -34, -16 + up, 3.8, 1, col, 3.4);
  void ink;
}
// one eye: cx, cy centre, w x h, far: mirrored + narrower
function eye(g, P, cx, cy, w, h, far, eo, t, ink, hidden) {
  const s = far ? -1 : 1, X = (u) => cx + s * u * w, Y = (v) => cy + v * h;
  const shape = (gg) => {
    gg.moveTo(X(-0.5), Y(0.12));
    gg.bezierCurveTo(X(-0.3), Y(-0.38), X(0.1), Y(-0.58), X(0.5), Y(-0.2));
    gg.bezierCurveTo(X(0.46), Y(0.2), X(0.3), Y(0.46), X(0.02), Y(0.48));
    gg.bezierCurveTo(X(-0.22), Y(0.48), X(-0.4), Y(0.34), X(-0.5), Y(0.12));
    gg.closePath();
  };
  const mode = eo.mode || 'normal', icol = eo.col && (mode !== 'normal' || eo.tint) ? mixHex(P.eyes, eo.col, eo.tint ?? 0.85) : P.eyes;
  if (hidden) {
    // inside the shadow: only the lid line reads
    taper(g, quadPts(X(-0.5), Y(0.1), X(0.05), Y(-0.5), X(0.56), Y(-0.16), 8), 0.6, 2.6, 2.2, rgba(ink, 0.9));
    return;
  }
  within(g, shape, () => {
    g.fillStyle = mode === 'void' ? '#0b0710' : '#f6f2f8'; g.fill();
    if (mode !== 'void') {
      // the iris and pupil
      const gz = clamp(eo.gaze ?? 0, -1, 1) * 0.12, ix = X(0.04 + gz * s), iy = Y(0.04), rx = w * 0.27, ry = h * 0.5;
      g.fillStyle = linGrad(g, 0, iy - ry, 0, iy + ry, [[0, darker(icol, 0.7)], [0.45, icol], [1, lighter(icol, 0.45)]]);
      g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, TAU); g.fill();
      g.strokeStyle = darker(icol, 0.6); g.lineWidth = 0.9; g.stroke();
      // radial iris fibres
      g.strokeStyle = rgba(lighter(icol, 0.3), 0.45); g.lineWidth = 0.35;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; g.beginPath(); g.moveTo(ix + Math.cos(a) * rx * 0.45, iy + Math.sin(a) * ry * 0.45); g.lineTo(ix + Math.cos(a) * rx * 0.9, iy + Math.sin(a) * ry * 0.9); g.stroke(); }
      if (mode === 'star') star4(g, ix, iy, rx * 0.75, ry * 0.75, '#0b0710');
      else { g.fillStyle = '#0b0710'; g.beginPath(); g.ellipse(ix, iy + ry * 0.05, rx * 0.42, ry * 0.46, 0, 0, TAU); g.fill(); }
      // the lid's shadow on the eyeball
      g.fillStyle = rgba('#3a2a50', 0.35);
      g.beginPath(); g.moveTo(X(-0.6), Y(-0.6)); g.lineTo(X(0.6), Y(-0.6)); g.lineTo(X(0.6), Y(-0.05)); g.bezierCurveTo(X(0.2), Y(-0.2), X(-0.2), Y(-0.05), X(-0.6), Y(0.2)); g.closePath(); g.fill();
      // highlights: one big, one small
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(ix + s * rx * 0.38, iy - ry * 0.38, rx * 0.32, ry * 0.22, 0.4 * s, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(ix - s * rx * 0.35, iy + ry * 0.42, rx * 0.14, ry * 0.1, 0, 0, TAU); g.fill();
      if (mode === 'glow' || mode === 'flare' || mode === 'bolt' || mode === 'star') { g.globalCompositeOperation = 'lighter'; g.fillStyle = rgba(icol, 0.55); g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; }
    }
  });
  // line art: the upper lid (heavy, tapering in, a flick of lashes at the outer corner), the lower lid (thin)
  taper(g, quadPts(X(-0.52), Y(0.14), X(0.0), Y(-0.62), X(0.58), Y(-0.2), 12), 0.7, far ? 2.6 : 3.4, far ? 2.4 : 3.2, ink);
  taperQ(g, X(0.48), Y(-0.24), X(0.64), Y(-0.3), X(0.74), Y(-0.48), 2.2, 0.2, ink);
  taperQ(g, X(0.44), Y(-0.3), X(0.56), Y(-0.48), X(0.6), Y(-0.66), 1.6, 0.2, ink);
  taperQ(g, X(0.5), Y(-0.05), X(0.42), Y(0.36), X(0.1), Y(0.5), 1.1, 0.2, ink);
  // the crease above the lid
  taperQ(g, X(-0.2), Y(-0.72), X(0.2), Y(-0.86), X(0.52), Y(-0.6), 0.2, 0.9, rgba(ink, 0.55));
  const mode2 = mode, col = eo.col || icol;
  if (mode2 === 'glow' || mode2 === 'flare' || mode2 === 'bolt' || mode2 === 'star') glow(g, X(0.05), Y(0.05), w * 0.9, col, 0.65);
  if (mode2 === 'flare') {
    // the light trail leaving the outer corner
    const L = 70 + Math.sin(t * 9) * 6;
    g.save(); g.globalCompositeOperation = 'lighter';
    taperQ(g, X(0.3), Y(0.0), X(0.3 + (L * 0.5) / w), Y(-0.1), X(0.3 + L / w), Y(0.3), 5, 0.1, rgba(col, 0.85), 6);
    taperQ(g, X(0.3), Y(0.0), X(0.3 + (L * 0.45) / w), Y(-0.1), X(0.3 + (L * 0.9) / w), Y(0.25), 1.8, 0.1, rgba('#ffffff', 0.9), 2.2);
    g.restore();
  }
  if (mode2 === 'bolt') boltAcross(g, X(-0.6), Y(0.1), X(0.7), Y(-0.05), col, t, w * 0.05);
}
function star4(g, x, y, rx, ry, col) {
  g.fillStyle = col; g.beginPath();
  g.moveTo(x, y - ry); g.quadraticCurveTo(x + rx * 0.12, y - ry * 0.12, x + rx, y); g.quadraticCurveTo(x + rx * 0.12, y + ry * 0.12, x, y + ry);
  g.quadraticCurveTo(x - rx * 0.12, y + ry * 0.12, x - rx, y); g.quadraticCurveTo(x - rx * 0.12, y - ry * 0.12, x, y - ry); g.fill();
}
// a small lightning streak (eye bolts)
export function boltAcross(g, x0, y0, x1, y1, col, t, w = 1) {
  const R = prng(((t * 24) | 0) * 7919 + 13), n = 7, pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(x0, x1, u) + (i && i < n ? (R() - 0.5) * Math.abs(x1 - x0) * 0.08 : 0), lerp(y0, y1, u) + (i && i < n ? (R() - 0.5) * Math.abs(x1 - x0) * 0.22 : 0)]); }
  g.save(); g.lineJoin = 'miter'; g.lineCap = 'round';
  g.strokeStyle = rgba(INK, 0.9); g.lineWidth = w * 3.2; g.beginPath(); poly(g, pts, false); g.stroke();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = rgba(col, 0.9); g.lineWidth = w * 2; g.beginPath(); poly(g, pts, false); g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.8; g.beginPath(); poly(g, pts, false); g.stroke();
  g.restore();
}
function nose(g, P, ink) {
  // 3/4 nose: the bridge edge on the near side, a small tip, the shadow wedge under it
  g.fillStyle = P.skinS; g.beginPath(); poly(g, [[-9, 4], [-12, 20], [-6, 23], [-2, 21]]); g.fill();
  taperQ(g, -8, 6, -12, 16, -11, 21, 0.3, 1.4, rgba(ink, 0.8));
  taperQ(g, -11, 22, -7, 24, -3, 22, 1.3, 0.3, rgba(ink, 0.85));
}
function mouth(g, P, kind, ink, t) {
  if (kind === 'shout') {
    const sh = (gg) => spline(gg, [[-22, 30], [-8, 27], [6, 29], [8, 40], [-4, 48], [-18, 44]], true, 0.4);
    inked(g, sh, '#3a0c18', { ink, w: 1.4, off: [0.4, 0.5] });
    within(g, sh, () => {
      g.fillStyle = '#f4f0f4'; g.beginPath(); poly(g, [[-24, 26], [10, 26], [10, 31.5], [-24, 32.5]]); g.fill();
      g.fillStyle = '#c2405a'; g.beginPath(); g.ellipse(-6, 47, 10, 5, 0, 0, TAU); g.fill();
    });
    return;
  }
  if (kind === 'grin' || kind === 'smirk') {
    const sm = kind === 'smirk';
    const sh = (gg) => { gg.moveTo(-22, 30); gg.quadraticCurveTo(-8, sm ? 34 : 39, 8, sm ? 24 : 27); gg.quadraticCurveTo(-6, sm ? 30 : 33, -22, 30); gg.closePath(); };
    if (!sm) {
      inked(g, sh, '#f6f2f4', { ink, w: 1.2, off: [0.3, 0.4] });
      within(g, sh, () => { g.strokeStyle = rgba(ink, 0.55); g.lineWidth = 0.5; for (let i = -16; i <= 4; i += 5) { g.beginPath(); g.moveTo(i, 26); g.lineTo(i + 0.5, 40); g.stroke(); } });
    }
    taperQ(g, -23, 29, -8, sm ? 33 : 37, 9, sm ? 23 : 26, 0.6, 2, ink, 2.2);
    taperQ(g, 9, 26, 11, 24, 12, 21, 1.4, 0.2, ink);                         // the raised corner
    taperQ(g, -16, 41, -8, 43, 0, 40, 0.3, 1.2, rgba(P.skinSS, 0.7));       // under the lower lip
    return;
  }
  // set: a firm line, a little down at the corners, the lower lip's shadow
  taperQ(g, -20, 33, -8, 31, 4, 32, 0.6, 1.8, ink, 2.0);
  taperQ(g, -14, 38, -8, 39.5, -2, 38, 0.3, 1.2, rgba(P.skinSS, 0.8));
  void t;
}

// ---------------------------------------------------------------- hair
// a lock: root [x, y], tip [x, y], width at the root, bend (art units, perpendicular), layer 'back' | 'front'
function lock(root, tip, w, bend = 0, extra = {}) { return { root, tip, w, bend, ...extra }; }
function lockPath(L, t, wind) {
  const [rx, ry] = L.root; let [tx, ty] = L.tip;
  const sway = (L.sway ?? 1) * wind;
  if (sway) { tx += Math.sin(t * 2.6 + L.ph) * 2.4 * sway; ty += Math.cos(t * 2.1 + L.ph) * 1.2 * sway; }
  const dx = tx - rx, dy = ty - ry, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  const mx = (rx + tx) / 2 + nx * L.bend, my = (ry + ty) / 2 + ny * L.bend, hw = L.w / 2;
  return (g) => {
    g.moveTo(rx - nx * hw, ry - ny * hw);
    g.quadraticCurveTo(mx - nx * hw * 0.7, my - ny * hw * 0.7, tx, ty);
    g.quadraticCurveTo(mx + nx * hw * 0.55, my + ny * hw * 0.55, rx + nx * hw, ry + ny * hw);
    g.closePath();
  };
}
function drawLock(g, L, P, inkO, rimC, o) {
  if (L.draw) { L.draw(g, inkO, rimC, o); return; }
  const b = lockPath(L, o.t ?? 0, o.wind ?? 0.4), col = L.col || P.hair;
  inked(g, b, col, inkO);
  // the shadow side, a highlight strand
  cel(g, b, L.shade || P.hairS, L.sx ?? 3, L.sy ?? -2.4);
  if (L.hl !== false) {
    const [rx, ry] = L.root, [tx, ty] = L.tip;
    taperQ(g, lerp(rx, tx, 0.18), lerp(ry, ty, 0.18), lerp(rx, tx, 0.45) + 1.2, lerp(ry, ty, 0.45) - 1, lerp(rx, tx, 0.7), lerp(ry, ty, 0.7), 1.6, 0.1, rgba(P.hairL, 0.85));
  }
  if (rimC && L.rim !== false) rim(g, b, rimC, -3, 1.6, o.rimA ?? 0.9);
}
// the cap: the skull's hair mass
const CAP = [[-38, -18], [-40, -40], [-26, -60], [0, -70], [26, -66], [44, -48], [50, -24], [48, -2], [42, 12], [34, -4], [24, -36], [0, -44], [-24, -38]];
function capLock(P, pts = CAP) {
  const b = buildPts(pts);
  return { draw(g, inkO, rimC, o) {
    inked(g, b, P.hair, inkO);
    cel(g, b, P.hairS, -10, 6);
    // the 'angel ring' shine: a band of short strokes across the crown
    within(g, b, () => {
      g.fillStyle = rgba(P.hairL, 0.9);
      for (let i = 0; i < 7; i++) { const x = -26 + i * 8; taperQ(g, x, -54 + Math.abs(i - 3) * 1.5, x + 3, -50 + Math.abs(i - 3) * 1.5, x + 4, -44 + Math.abs(i - 3) * 1.4, 2.6, 0.2, rgba(P.hairL, 0.85)); }
    });
    if (rimC) rim(g, b, rimC, -4, 2, o.rimA ?? 0.9);
  } };
}
function hairShapes(P, R, t, wind) {
  const st = P.style, back = [], front = [];
  const ph = () => R() * TAU;
  let fringeShadow = [[-40, -40], [40, -40], [40, -14], [20, -10], [6, -16], [-8, -9], [-24, -14], [-40, -10]];
  let cap = null;
  const bangs = (n, len, spread = 1) => {
    // the fringe: ONE silhouette (its top follows the skull, so no root edges show) with a swept, uneven lower edge;
    // clumps are read from the valleys' shadow wedges and the strand lines, not from separate outlined shapes
    const tips = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), x = -38 + u * 80 + (R() - 0.5) * 5;
      const L = len * (0.72 + R() * 0.5) * (1 - Math.abs(u - 0.38) * 0.42);
      tips.push([x - 9 * spread * (0.6 + R() * 0.6), -44 + L]);
    }
    const vals = [];
    for (let i = 0; i < n - 1; i++) { const a = tips[i], b = tips[i + 1]; vals.push([(a[0] + b[0]) / 2 + 3, Math.min(a[1], b[1]) - 10 - R() * 8]); }
    const build = (gg) => {
      gg.moveTo(-42, -22);
      gg.lineTo(-40, -42); gg.quadraticCurveTo(-30, -66, 2, -70); gg.quadraticCurveTo(36, -68, 48, -40); gg.quadraticCurveTo(52, -26, 50, -16);
      // right side down to the last tip, then the tips right to left, each swept left with a curling end
      let prev = [50, -16];
      for (let i = n - 1; i >= 0; i--) {
        const tp = tips[i], v = i > 0 ? vals[i - 1] : [-42, -22];
        gg.quadraticCurveTo(prev[0] - 1, tp[1] - 6, tp[0], tp[1]);
        gg.quadraticCurveTo(tp[0] + (v[0] - tp[0]) * 0.18, v[1] + (tp[1] - v[1]) * 0.55, v[0], v[1]);
        prev = v;
      }
      gg.closePath();
    };
    front.push({ draw(g, inkO, rimC, o) {
      inked(g, build, P.hair, inkO);
      cel(g, build, P.hairS, 4, -3.5);
      within(g, build, () => {
        // the shadow wedges above each valley (clump separation) and the strand lines
        for (const v of vals) {
          g.fillStyle = rgba(P.hairS, 0.95);
          g.beginPath(); g.moveTo(v[0] - 4, v[1] + 2); g.quadraticCurveTo(v[0] + 2, v[1] - 12, v[0] + 10, v[1] - 26); g.quadraticCurveTo(v[0] + 4, v[1] - 8, v[0] + 4, v[1] + 2); g.fill();
          taperQ(g, v[0] + 1, v[1] + 1, v[0] + 4, v[1] - 12, v[0] + 12, v[1] - 30, 0.9, 0.1, rgba(INK, 0.75));
        }
        for (let i = 0; i < n; i++) { const tp = tips[i]; taperQ(g, tp[0] + 3, tp[1] - 3, tp[0] + 9, tp[1] - 16, tp[0] + 16, tp[1] - 30, 0.1, 0.9, rgba(INK, 0.4)); }
        // the angel-ring shine across the crown
        for (let i = 0; i < 8; i++) { const x = -26 + i * 8, yy = -56 + Math.abs(i - 3.5) * 1.6; taperQ(g, x, yy, x + 3, yy + 5, x + 3, yy + 11, 2.6, 0.2, rgba(P.hairL, 0.85)); }
      });
      if (rimC) rim(g, build, rimC, -2.2, 1.4, (o.rimA ?? 0.9) * 0.8);
    } });
    fringeShadow = [[-44, -60], [52, -60], [52, -14], ...tips.slice().reverse().map(([x, y]) => [x + 5, y + 6]), [-44, -18]];
    return tips;
  };
  if (st === 'buzz') {
    cap = (g, inkO, rimC, o) => {
      const b = buildPts([[-36, -28], [-37, -44], [-22, -60], [4, -64], [28, -58], [42, -40], [45, -16], [40, -2], [35, -18], [24, -40], [2, -44], [-22, -40]]);
      g.save(); g.globalAlpha = 0.94; inked(g, b, P.hair, { ...inkO, w: inkO.w * 0.6 }); g.restore();
      cel(g, b, P.hairS, -7, 4);
      within(g, b, () => {
        g.lineCap = 'round';
        for (let i = 0; i < 90; i++) { const x = -34 + R() * 78, y = -62 + R() * 26, a2 = -1.9 + (x / 50) * 0.9; g.strokeStyle = rgba(R() < 0.5 ? P.hairL : P.hairD, 0.35); g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a2) * 3, y + Math.sin(a2) * 3); g.stroke(); }
        g.fillStyle = rgba(P.hairL, 0.5); g.beginPath(); g.ellipse(4, -54, 20, 4, -0.1, 0, TAU); g.fill();
      });
      if (rimC) rim(g, b, rimC, -2, 1.4, o.rimA ?? 0.9);
    };
    fringeShadow = [[-40, -60], [40, -60], [40, -36], [-40, -30]];
    return { back, front, cap, fringeShadow };
  }
  if (st === 'afro') {
    const pts = [];
    for (let i = 0; i < 26; i++) { const a = Math.PI * 0.86 + (i / 26) * Math.PI * 1.32, r = 58 + Math.sin(i * 2.7) * 4 + R() * 4; pts.push([4 + Math.cos(a) * r * 1.05, -30 + Math.sin(a) * r * 0.82]); }
    pts.push([42, 6], [30, -24], [0, -34], [-30, -26], [-42, 4]);
    const b = buildPts(pts);
    back.push({ draw(g, inkO, rimC, o) {
      inked(g, b, P.hair, inkO); cel(g, b, P.hairS, -12, 8);
      within(g, b, () => { g.strokeStyle = rgba(P.hairL, 0.5); g.lineWidth = 1; for (let i = 0; i < 34; i++) { const x = -50 + R() * 104, y = -86 + R() * 70; g.beginPath(); g.arc(x, y, 2 + R() * 2, R() * 3, R() * 3 + 2.4); g.stroke(); } });
      if (rimC) rim(g, b, rimC, -5, 3, o.rimA ?? 0.9);
    } });
    fringeShadow = [[-44, -60], [44, -60], [40, -30], [0, -32], [-40, -24]];
    return { back, front, cap, fringeShadow };
  }
  if (st === 'cap') {
    const hat = P.hat;
    back.push(lock([36, -20], [50, 14], 14, 3, { ph: ph(), sway: 0.3 }), lock([-34, -20], [-40, 6], 10, -2, { ph: ph(), sway: 0.3 }));
    cap = (g, inkO, rimC, o) => {
      const dome = buildPts([[-40, -26], [-34, -54], [-6, -72], [26, -66], [46, -44], [48, -20], [10, -26]]);
      inked(g, dome, hat, inkO); cel(g, dome, darker(hat, 0.38), -10, 4);
      within(g, dome, () => { g.strokeStyle = rgba(INK, 0.35); g.lineWidth = 0.8; g.beginPath(); g.moveTo(4, -70); g.quadraticCurveTo(0, -48, -4, -24); g.stroke(); });
      const brim = (gg) => { gg.moveTo(-46, -24); gg.quadraticCurveTo(-66, -18, -78, -6); gg.quadraticCurveTo(-48, -10, -10, -18); gg.quadraticCurveTo(10, -22, 24, -26); gg.quadraticCurveTo(-10, -32, -46, -24); gg.closePath(); };
      inked(g, brim, darker(hat, 0.2), inkO);
      if (rimC) rim(g, dome, rimC, -4, 2, o.rimA ?? 0.9);
    };
    fringeShadow = [[-50, -60], [50, -60], [50, -16], [-50, -6]];
    return { back, front, cap, fringeShadow };
  }
  // the long styles: locks behind the shoulders
  if (st === 'long') {
    for (let i = 0; i < 5; i++) back.push(lock([-30 + i * 18, -40], [-40 + i * 22 + R() * 6, 96 + R() * 20], 26, (i - 2) * 4, { ph: ph(), sway: 0.9, hl: true }));
  }
  if (st === 'ponytail') back.push(lock([38, -40], [70, 70], 30, -14, { ph: ph(), sway: 1.2 }), lock([42, -36], [80, 50], 18, -6, { ph: ph(), sway: 1.4 }));
  if (st === 'bun') back.push({ draw(g, inkO, rimC, o) {
    const b = (gg) => { gg.ellipse(20, -74, 18, 15, 0.3, 0, TAU); };
    inked(g, b, P.hair, inkO); cel(g, b, P.hairS, -6, 5);
    if (rimC) rim(g, b, rimC, -3, 2, o.rimA ?? 0.9);
  } });
  // back spikes (spiky: long, up and back; short: short tousle)
  if (st === 'spiky' || st === 'short') {
    const n = st === 'spiky' ? 9 : 8, L = st === 'spiky' ? 40 : 20;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = -Math.PI * 0.92 + u * Math.PI * 1.0, rr = 46;
      const root = [Math.cos(a) * rr * 0.6 + 4, -30 + Math.sin(a) * rr * 0.55];
      const len = L * (0.65 + R() * 0.6) * (0.75 + Math.sin(u * Math.PI) * 0.35);
      const ang = -Math.PI * 0.62 + u * 0.95 + (R() - 0.5) * 0.25;   // swept back toward the turned-away side
      back.push(lock(root, [root[0] + Math.cos(ang) * (rr * 0.45 + len), root[1] + Math.sin(ang) * (rr * 0.45 + len) * 0.9], 26 + R() * 10, 7 + R() * 7, { ph: ph(), sway: 0.8 }));
    }
  }
  cap = null;
  front.push(capLock(P));
  // side locks framing the face (long, ponytail, bun) or over the ear
  if (st === 'long' || st === 'bun' || st === 'ponytail') front.push(lock([-34, -30], [-40, 40], 14, -4, { ph: ph(), sway: 0.7, rim: false }), lock([36, -26], [44, 30], 13, 3, { ph: ph(), sway: 0.7 }));
  else front.push(lock([34, -30], [44, 4], 16, 3, { ph: ph(), sway: 0.5 }), lock([-32, -34], [-41, -2], 15, -3, { ph: ph(), sway: 0.5, rim: false }));
  bangs(st === 'spiky' ? 6 : st === 'ponytail' ? 4 : 5, st === 'spiky' ? 36 : st === 'short' ? 26 : 34, st === 'ponytail' ? 1.6 : 1);
  return { back, front, cap, fringeShadow };
}

// ================================================================ the eye close-up
export function drawEyeCU(g, look, o = {}) {
  const P = lookPal(look), x = o.x ?? 0, y = o.y ?? 0, w = o.w ?? 600, t = o.t ?? 0, ink = o.ink || INK, open = clamp(o.open ?? 1, 0, 1);
  const col = o.col || P.eyes, mode = o.mode || 'normal', h = w * 0.42;
  const s = w / 100;                       // art units: the eye is 100 wide
  g.save(); g.translate(x, y); g.scale(s, s);
  if (o.skin !== false) {
    // skin around the eye, cel shaded: the brow ridge's shadow, the cheek
    g.fillStyle = P.skin; g.fillRect(-400, -300, 800, 600);
    g.fillStyle = P.skinS;
    g.beginPath(); spline(g, [[-400, -300], [400, -300], [400, -40], [70, -36], [20, -46], [-40, -40], [-80, -26], [-400, -20]], true, 0.4); g.fill();
    g.fillStyle = rgba(P.skinS, 0.6); g.beginPath(); spline(g, [[-400, 300], [-400, 60], [-60, 50], [30, 62], [90, 44], [400, 80], [400, 300]], true, 0.4); g.fill();
    if (o.brow !== false) {
      const bc = mixHex(P.hair, '#000000', 0.3);
      taper(g, quadPts(-70, -40, 0, -78, 80, -66, 14), 16, 4, 14, bc);
      g.strokeStyle = rgba(P.hairL, 0.35); g.lineWidth = 0.7;
      for (let i = 0; i < 14; i++) { const u = i / 13, bx = lerp(-60, 70, u); g.beginPath(); g.moveTo(bx, -48 - Math.sin(u * 3) * 14); g.lineTo(bx + 6, -58 - Math.sin(u * 3) * 14); g.stroke(); }
    }
  }
  // the opening: lids part with `open`
  const top = lerp(8, -44, open), bot = lerp(10, 26, open);
  const shape = (gg) => {
    gg.moveTo(-52, 6);
    gg.bezierCurveTo(-30, top * 0.85, 10, top * 1.12, 52, top * 0.45 - 4);
    gg.bezierCurveTo(50, bot * 0.4, 30, bot * 1.05, 0, bot);
    gg.bezierCurveTo(-26, bot, -42, bot * 0.6, -52, 6);
    gg.closePath();
  };
  const icol = mode === 'normal' ? P.eyes : mixHex(P.eyes, col, 0.9);
  const gz = clamp(o.gaze ?? 0, -1, 1) * 14, ix = 2 + gz, iy = 0, rx = 25, ry = 31;
  if (open > 0.02) {
    within(g, shape, () => {
      g.fillStyle = linGrad(g, 0, -40, 0, 30, [[0, '#c8c0d8'], [0.45, '#f4f0f8'], [1, '#e8e2f0']]); g.fillRect(-60, -60, 120, 100);
      // the iris: a dark top, the colour, a light bottom; fibres; the limbal ring
      g.fillStyle = radGrad(g, ix, iy + 6, 2, ry * 1.05, [[0, lighter(icol, 0.55)], [0.5, icol], [0.85, darker(icol, 0.45)], [1, darker(icol, 0.75)]]);
      g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, TAU); g.fill();
      g.fillStyle = linGrad(g, 0, iy - ry, 0, iy + ry * 0.2, [[0, darker(icol, 0.8), 0.95], [1, darker(icol, 0.8), 0]]); g.fill();
      g.strokeStyle = rgba(lighter(icol, 0.5), 0.5); g.lineWidth = 0.6;
      for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU, r0 = 0.32 + ((i * 7) % 5) * 0.03; g.beginPath(); g.moveTo(ix + Math.cos(a) * rx * r0, iy + Math.sin(a) * ry * r0); g.lineTo(ix + Math.cos(a) * rx * 0.92, iy + Math.sin(a) * ry * 0.92); g.stroke(); }
      g.strokeStyle = darker(icol, 0.7); g.lineWidth = 2; g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, TAU); g.stroke();
      // the pupil (mode shapes)
      const pr = o.pupil ?? 1;
      if (mode === 'star') star4(g, ix, iy, rx * 0.7 * pr, ry * 0.7 * pr, '#05040a');
      else if (mode === 'slit') { g.fillStyle = '#05040a'; g.beginPath(); g.ellipse(ix, iy, rx * 0.16 * pr, ry * 0.8, 0, 0, TAU); g.fill(); }
      else if (mode === 'void') { g.fillStyle = '#05040a'; g.beginPath(); g.ellipse(ix, iy, rx * 0.8, ry * 0.8, 0, 0, TAU); g.fill(); }
      else { g.fillStyle = '#05040a'; g.beginPath(); g.ellipse(ix, iy + 1, rx * 0.4 * pr, ry * 0.42 * pr, 0, 0, TAU); g.fill(); }
      if (o.ring) {                      // a sigil ring in the iris (Emperor's imperial eye, Sniper's reticle)
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(o.ring, 0.9); g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(ix, iy, rx * 0.66, ry * 0.66, 0, 0, TAU); g.stroke();
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.4; g.beginPath(); g.moveTo(ix + Math.cos(a) * rx * 0.66, iy + Math.sin(a) * ry * 0.66); g.lineTo(ix + Math.cos(a) * rx * (i % 3 ? 0.74 : 0.86), iy + Math.sin(a) * ry * (i % 3 ? 0.74 : 0.86)); g.stroke(); }
        g.restore();
      }
      if (mode !== 'normal') { g.globalCompositeOperation = 'lighter'; g.fillStyle = radGrad(g, ix, iy, 0, rx * 1.2, [[0, col, 0.7], [1, col, 0]]); g.fillRect(-60, -60, 120, 100); g.globalCompositeOperation = 'source-over'; }
      // the upper lid's shadow on the eyeball
      g.fillStyle = rgba('#2a1a40', 0.4);
      g.beginPath(); g.moveTo(-60, -60); g.lineTo(60, -60); g.lineTo(60, top * 0.45 + 6); g.bezierCurveTo(10, top * 1.12 + 14, -30, top * 0.85 + 12, -60, 14); g.closePath(); g.fill();
      // catchlights
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(ix + 9, iy - 13, 7.5, 5.5, 0.5, 0, TAU); g.fill();
      g.beginPath(); g.ellipse(ix - 10, iy + 15, 3, 2.2, 0.3, 0, TAU); g.fill();
      g.fillStyle = rgba('#ffffff', 0.5); g.beginPath(); g.ellipse(ix + 16, iy + 6, 2.2, 3.6, 0.2, 0, TAU); g.fill();
    });
  }
  // line art: the heavy upper lid with a lash wing, the lower lid, the crease
  taper(g, quadPts(-56, 8, 0, top * 1.25 - 2, 58, top * 0.45 - 6, 16), 2, 9, 8, ink);
  for (let i = 0; i < 4; i++) { const u = 0.6 + i * 0.1, lx = lerp(-56, 58, u), ly = lerp(top * 0.9, top * 0.45 - 6, (u - 0.5) * 2) - 1; taperQ(g, lx, ly, lx + 8, ly - 6, lx + 14 + i * 3, ly - 14 - i * 2, 3.4, 0.2, ink); }
  taperQ(g, 50, top * 0.45 - 4, 64, top * 0.45 - 4, 74, top * 0.45 - 14, 4.4, 0.2, ink);
  taperQ(g, 46, bot * 0.3, 30, bot * 1.08, -8, bot + 1, 2.6, 0.4, ink);
  for (let i = 0; i < 3; i++) taperQ(g, 30 - i * 12, bot * 1.02 + 1 - i * 0.4, 31 - i * 12, bot * 1.02 + 5, 28 - i * 13, bot * 1.02 + 9, 1.4, 0.2, rgba(ink, 0.8));
  if (open > 0.3) taperQ(g, -40, top * 0.8 - 12, 0, top * 1.3 - 14, 48, top * 0.5 - 16, 0.6, 2.6, rgba(ink, 0.5));
  if (o.rim) { g.save(); g.globalCompositeOperation = 'lighter'; taperQ(g, -56, 10, -20, bot * 1.2, 30, bot + 6, 0.2, 3.5, rgba(o.rim, 0.8), 4); g.restore(); }
  if (mode !== 'normal' && open > 0.05) glow(g, ix, iy, 70, col, 0.55 * (o.glow ?? 1));
  if (mode === 'bolt') boltAcross(g, -70, -6 + Math.sin(t * 30) * 3, 72, 4, col, t, 2.4);
  g.restore();
  return { ix: x + ix * s, iy: y + iy * s, r: ry * s };
}

// ================================================================ the hand on the ball
export function drawHandBall(g, look, o = {}) {
  const P = lookPal(look), x = o.x ?? 0, y = o.y ?? 0, r = o.r ?? 200, t = o.t ?? 0, ink = o.ink || INK, s = r / 50;
  const BALL = '#e0782a', BALLS = '#9a3f14', BALLL = '#ffb070';
  g.save(); g.translate(x, y); g.scale(s, s);
  const ball = (gg) => gg.arc(0, 0, 50, 0, TAU);
  inked(g, ball, BALL, { ink, w: 2.4, off: [0.9, 1] });
  within(g, ball, () => {
    g.fillStyle = radGrad(g, -16, -18, 4, 64, [[0, BALLL], [0.45, BALL], [1, BALLS]]); g.fillRect(-60, -60, 120, 120);
    // pebble grain: fine dots
    g.fillStyle = rgba('#5a2408', 0.28);
    const R = prng(77);
    for (let i = 0; i < 260; i++) { const a = R() * TAU, rr = Math.sqrt(R()) * 50; g.beginPath(); g.arc(Math.cos(a) * rr, Math.sin(a) * rr, 0.55, 0, TAU); g.fill(); }
    // the seams, turning with spin
    const sp = (o.spin ?? 0.4) + t * 0.6;
    g.strokeStyle = '#2a0e04'; g.lineWidth = 1.8;
    g.beginPath(); g.ellipse(Math.sin(sp) * 10, 0, 14 + Math.abs(Math.cos(sp)) * 30, 52, 0, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(-52, Math.sin(sp) * 6); g.quadraticCurveTo(0, 8 + Math.sin(sp) * 6, 52, Math.sin(sp) * 6); g.stroke();
    g.beginPath(); g.ellipse(-52 + Math.cos(sp) * 6, 0, 22, 52, 0, -0.9, 0.9); g.stroke();
    g.beginPath(); g.ellipse(52 + Math.cos(sp) * 6, 0, 22, 52, 0, Math.PI - 0.9, Math.PI + 0.9); g.stroke();
    // the cel shadow crescent
    g.fillStyle = rgba(BALLS, 0.7); g.beginPath(); g.rect(-60, -60, 120, 120); g.arc(-10, -12, 52, 0, TAU, true); g.fill('evenodd');
  });
  if (o.rim) rim(g, ball, o.rim, 7, 7, 0.95);
  // the hand, palm on top of the ball, fingers spread down its face, the thumb wrapped left
  const handFill = P.skin;
  const fingers = [
    [[6, -40], [14, -22], [16, -4]], [[14, -38], [26, -24], [32, -10]], [[20, -32], [34, -20], [42, -6]], [[24, -24], [38, -12], [44, 2]],
  ];
  const thumb = [[-6, -40], [-22, -34], [-30, -18]];
  // forearm from the top right, the wristband
  const arm = (gg) => { poly(gg, [[18, -52], [44, -100], [110, -100], [70, -36]]); };
  inked(g, arm, handFill, { ink, w: 2, off: [0.6, 0.8] });
  cel(g, arm, P.skinS, -10, 6);
  const band = (gg) => poly(gg, [[26, -64], [40, -90], [76, -78], [62, -50]]);
  inked(g, band, P.jersey, { ink, w: 1.8, off: [0.5, 0.6] });
  within(g, band, () => { g.fillStyle = rgba(P.trim, 0.9); g.fillRect(-100, -86, 300, 4); });
  // palm
  const palm = (gg) => spline(gg, [[-10, -44], [8, -52], [34, -50], [50, -30], [40, -14], [18, -16], [-2, -26]], true, 0.5);
  inked(g, palm, handFill, { ink, w: 2, off: [0.6, 0.8] });
  cel(g, palm, P.skinS, -6, 5);
  for (const f of [...fingers].reverse()) {
    const pts = quadPts(f[0][0], f[0][1], f[1][0], f[1][1], f[2][0], f[2][1], 10);
    const b = (gg) => { taper(gg, pts, 11, 8.6, 10.6); };
    g.save(); g.lineJoin = 'round';
    g.beginPath(); taper(g, pts, 13.6, 11, 13.2); g.fillStyle = ink; g.fill();
    g.beginPath(); b(g); g.fillStyle = handFill; g.fill();
    cel(g, b, P.skinS, -3, 2);
    // knuckle creases and the nail
    const m = pts[5], e = pts[10];
    taperQ(g, m[0] - 3, m[1], m[0], m[1] + 1, m[0] + 3, m[1], 0.4, 0.4, rgba(ink, 0.6), 1.1);
    g.fillStyle = rgba(P.skinL, 0.8); g.beginPath(); g.ellipse(e[0] - 1, e[1] - 2, 2.4, 3, 0.4, 0, TAU); g.fill();
    g.restore();
  }
  const tp = quadPts(thumb[0][0], thumb[0][1], thumb[1][0], thumb[1][1], thumb[2][0], thumb[2][1], 10);
  g.beginPath(); taper(g, tp, 15, 11, 14); g.fillStyle = ink; g.fill();
  g.beginPath(); taper(g, tp, 12.4, 8.8, 11.6); g.fillStyle = handFill; g.fill();
  if (o.rim) { rim(g, palm, o.rim, 4, 4, 0.9); rim(g, arm, o.rim, 5, 5, 0.9); }
  g.restore();
}

// ================================================================ the full-body action figure
// a 2D skeleton (art units: the body is 100 tall from feet at 0 to the crown at -100), poses as joint angles
const POSES = {
  //            torso lean, head, [shoulder, elbow] L/R (rad from down, + = forward), [hip, knee] L/R, crouch
  stand:     { lean: 0.02, head: 0, aL: [0.2, 0.1], aR: [-0.15, 0.1], lL: [0.12, 0], lR: [-0.1, 0], crouch: 0 },
  loom:      { lean: -0.06, head: 0.1, aL: [0.7, 0.4], aR: [-0.7, -0.4], lL: [0.32, -0.1], lR: [-0.3, 0.1], crouch: 0.02 },
  guard:     { lean: 0.18, head: -0.1, aL: [1.9, 0.5], aR: [-1.9, -0.5], lL: [0.5, -0.4], lR: [-0.45, 0.4], crouch: 0.14 },
  crouch:    { lean: 0.42, head: -0.25, aL: [0.6, 0.9], aR: [-0.2, 1.2], lL: [0.9, -1.4], lR: [-0.6, -0.9], crouch: 0.22 },
  dribble:   { lean: 0.3, head: -0.1, aL: [0.4, 0.8], aR: [-0.5, 0.2], lL: [0.7, -0.9], lR: [-0.5, -0.4], crouch: 0.14 },
  sprint:    { lean: 0.55, head: -0.3, aL: [1.3, 1.4], aR: [-1.1, 1.2], lL: [1.2, -1.6], lR: [-0.7, -0.3], crouch: 0.08 },
  dunk:      { lean: -0.1, head: 0.2, aL: [3.0, 0.1], aR: [2.4, 0.4], lL: [0.6, -1.5], lR: [-0.2, -1.0], crouch: -0.06 },
  shoot:     { lean: -0.04, head: 0.15, aL: [2.8, 0.6], aR: [2.5, 1.6], lL: [0.1, 0], lR: [-0.08, 0], crouch: 0 },
  kneel:     { lean: 0.5, head: -0.6, aL: [0.4, 0.4], aR: [-0.1, 0.3], lL: [1.5, -1.6], lR: [-0.1, -2.6], crouch: 0.42 },
  point:     { lean: 0.0, head: 0.05, aL: [1.55, 0.05], aR: [-0.2, 0.3], lL: [0.18, 0], lR: [-0.14, 0], crouch: 0 },
  stomp:     { lean: 0.2, head: -0.2, aL: [0.9, 0.9], aR: [-0.9, -0.9], lL: [1.4, -1.9], lR: [-0.4, -0.2], crouch: 0.1 },
  arms_wide: { lean: 0.0, head: 0.1, aL: [2.2, 0.2], aR: [-2.2, -0.2], lL: [0.35, 0], lR: [-0.35, 0], crouch: 0.04 },
  fall:      { lean: -0.9, head: 0.5, aL: [2.4, 0.4], aR: [-1.6, 0.6], lL: [0.8, -0.6], lR: [0.2, -0.2], crouch: 0.1 },
};
export const BODY_POSES = Object.keys(POSES);
export function drawBody(g, o = {}) {
  const P = POSES[o.pose] || POSES.stand, h = o.h ?? 300, s = h / 100, f = o.face ?? 1, fill = o.fill || INK;
  g.save(); g.translate(o.x ?? 0, o.y ?? 0); g.scale(s * f, s);
  if (o.lean) g.rotate(o.lean);
  const cr = P.crouch * 100, hipY = -48 + cr, lean = P.lean;
  const sh = [Math.sin(lean) * 30, hipY - Math.cos(lean) * 30], hip = [0, hipY];
  const head = [sh[0] + Math.sin(lean + P.head) * 13, sh[1] - Math.cos(lean + P.head) * 13];
  const limb = (base, [a1, a2], l1, l2) => { const k = [base[0] + Math.sin(a1) * l1, base[1] + Math.cos(a1) * l1]; const e = [k[0] + Math.sin(a1 + a2) * l2, k[1] + Math.cos(a1 + a2) * l2]; return [base, k, e]; };
  const shL = [sh[0] + 7, sh[1] + 2], shR = [sh[0] - 7, sh[1] + 2];
  const aL = limb(shL, P.aL, 15, 15), aR = limb(shR, P.aR, 15, 15), lL = limb([hip[0] + 4, hip[1]], P.lL, 24, 24), lR = limb([hip[0] - 4, hip[1]], P.lR, 24, 24);
  const parts = (gg, grow = 0) => {
    const cap = (pts, w0, w1) => { gg.beginPath(); taper(gg, quadPts(pts[0][0], pts[0][1], pts[1][0], pts[1][1], pts[2][0], pts[2][1], 6), w0 + grow, w1 + grow, (w0 + w1) / 2 + 1 + grow); gg.fill(); };
    cap(lR, 11, 6.5); cap(aR, 7.5, 5.5);
    // torso (a tapered wedge from the shoulders to the hips)
    gg.beginPath(); taper(gg, [[sh[0], sh[1] - 2], [(sh[0] + hip[0]) / 2, (sh[1] + hip[1]) / 2], [hip[0], hip[1] + 2]], 25 + grow, 17 + grow, 22 + grow); gg.fill();
    gg.beginPath(); gg.arc(head[0], head[1], 8.6 + grow, 0, TAU); gg.fill();
    gg.beginPath(); taper(gg, [[sh[0], sh[1]], [head[0], head[1] + 4]], 7 + grow, 6 + grow); gg.fill();
    cap(lL, 11, 6.5); cap(aL, 7.5, 5.5);
    // feet and hands
    for (const L of [lL, lR]) { gg.beginPath(); gg.ellipse(L[2][0] + 3.5, L[2][1] - 1.5, 6 + grow, 3 + grow, 0, 0, TAU); gg.fill(); }
    for (const A of [aL, aR]) { gg.beginPath(); gg.arc(A[2][0], A[2][1], 3.6 + grow, 0, TAU); gg.fill(); }
    // hair silhouette
    const hs = o.hair || 'short';
    if (hs === 'spiky') for (let i = 0; i < 6; i++) { const a = -2.6 + i * 0.55; gg.beginPath(); poly(gg, [[head[0] + Math.cos(a - 0.3) * 7, head[1] + Math.sin(a - 0.3) * 7], [head[0] + Math.cos(a) * (17 + grow), head[1] + Math.sin(a) * (17 + grow) - 2], [head[0] + Math.cos(a + 0.3) * 7, head[1] + Math.sin(a + 0.3) * 7]]); gg.fill(); }
    else if (hs === 'afro') { gg.beginPath(); gg.arc(head[0], head[1] - 3, 13 + grow, 0, TAU); gg.fill(); }
    else if (hs === 'long' || hs === 'ponytail') { gg.beginPath(); taper(gg, [[head[0] - 3, head[1]], [head[0] - 8, head[1] + 12], [head[0] - 10, head[1] + 22]], 12 + grow, 4 + grow); gg.fill(); }
    else if (hs === 'bun') { gg.beginPath(); gg.arc(head[0] - 4, head[1] - 9, 5.5 + grow, 0, TAU); gg.fill(); }
  };
  if (o.rim) {
    // rim light: the figure in the rim colour, shifted toward the light, then the solid figure over it
    g.save(); g.translate(-(o.rimDx ?? 1.6), -(o.rimDy ?? 0.8)); g.fillStyle = rgba(o.rim, o.rimA ?? 1); parts(g, 0.4); g.restore();
  }
  g.fillStyle = fill; parts(g);
  if (o.eyes) {
    const ex = head[0] + 3.4, ey = head[1] - 0.5;
    g.save(); g.globalCompositeOperation = 'lighter';
    taperQ(g, ex - 3.2, ey, ex, ey - 0.8, ex + 3.6, ey - 1.6, 1.4, 0.4, rgba(o.eyes, 1), 1.2);
    g.restore();
    glow(g, ex, ey, 9, o.eyes, 0.8);
  }
  g.restore();
  return { head: [(o.x ?? 0) + head[0] * s * f, (o.y ?? 0) + head[1] * s] };
}
