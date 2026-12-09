// BASKETBALL UNC's Awakening, "OLD-SCHOOL BASKETBALL", as a live cinematic with the real player, and his live ultimate
// overlay (Still Got It in Me). Pure data + draw functions, registered by registerLive(anime) from the Style's
// install() - the page only. Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The showcase cutscene (observed mDyCLOokWtM 2:56-3:15, quality/research/basketballunc.md): black and white, a
// vintage car rolls in along the court and stops, he is there with the ball and a cane, colour comes back with a
// yellow-white flash, red-orange fire and gold four-point glints. Here: the world in black and white (a warm film
// wash), the old green sedan rolls in behind him and rocks to a stop; he works a slow, low old-man dribble, the cane
// (a real prop with volume and a shadow, held by his real weak hand) tapping the floor in time with the ball. Then he
// tosses the cane up - spinning - and in the gap hits two quick crossovers; his younger self flashes gold behind each
// one. He catches the cane on its crook and plants it: COLOUR, the car's lamps flash, the floor cracks under the tip, a
// red-orange ring and gold glints, and he leans on the cane, ball on the hip, chin up, a little shimmy. The skill is
// the joke, not the age.
// The six phases (a slow beat - two bounces 0.3 s apart - then a fast one: crossovers 0.15 s apart):
//   ESTABLISHMENT 0 - 0.45   grey; pulled out (z 0.84) so the car rolling in behind him reads; it rocks to a stop
//   ANTICIPATION  0.45 - 0.95 the slow, low dribble; the cane taps with each bounce; the hips swing
//   ESCALATION    0.95 - 1.38 the cane goes up spinning; crossover, crossover (gold afterimages of a younger him)
//   CLIMAX        1.4         he catches it and plants it: THE FILM BURNS THROUGH - the colour comes back as a hole burnt
//                            out of the grey film from the cane's tip, its ragged lip white-hot to charred brown,
//                            embers peeling off; cracks under the tip, the glints, a kick down (no flash, no flat frame)
//   AFTERMATH     1.45 - 2.15 the lean, the shimmy, the lamps, the horn, the title; gold dust settling
//   RETURN        2.15 - 2.6  the car pulls away and fades, the cane is put away, camera and body home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, hsh, lerp, TAU } from '../../live/kit.js';
import { drawCar } from './fx.js';
import { AWAKEN, PALETTE as PC } from './config.js';

const P = { core: '#FFFFFF', hot: '#FFF6DE', mid: '#E8B44A', sepia: '#A07848', white: '#EFE6CF', brown: '#3A2618', ink: '#1A100A', bright: '#E8B44A',
  wood: '#6B4423', woodHi: '#A06A3A', woodDk: '#3E2412', tip: '#1E140C', orange: '#FFB070', red: '#D8482A', deep: '#5A2412', dark: '#2A160C' };
const DUR = AWAKEN.hold;                      // 2.6
const BOUNCE = [0.55, 0.85], CROSS = [1.12, 1.27];
const T_TOSS = 1.0, T_CATCH = 1.38, T_PLANT = 1.4, T_TITLE = 1.62, T_GO = 2.12;
const FLOOR = 0.4;
// the ball: on the hip, two slow low bounces, two quick crossovers while the cane is up, back to the hip at the plant
const BALL = [
  [0, [0.5, 0.55, 2.6, 1]], [0.45, [0.5, 0.6, 2.1, 1], 'io'],
  [BOUNCE[0], [0.6, 0.65, FLOOR, 0], 'in'], [0.72, [0.5, 0.6, 2.0, 1], 'out'],
  [BOUNCE[1], [0.6, 0.65, FLOOR, 0], 'in'], [1.02, [0.5, 0.6, 2.0, 1], 'out'],
  [1.07, [0.55, 0.0, FLOOR, 0], 'in'], [CROSS[0], [0.5, -0.6, 2.0, 1], 'out'],
  [1.2, [0.55, 0.0, FLOOR, 0], 'in'], [CROSS[1], [0.5, 0.6, 2.1, 1], 'out'],
  [T_PLANT, [0.45, 0.6, 2.6, 1], 'snap'], [DUR, [0.5, 0.55, 2.6, 1], 'io'],
];
// the car's grey (the film) and its colour
const GREY = { car: '#6E6E6A', carHi: '#9A9A94', carDk: '#3C3C3A', glass: '#B4B4B0', chrome: '#D4D4D0', lamp: '#E8E8E0', tyre: '#1C1C1C', ink: '#141414' };

// ---------------------------------------------------------------- the props
const J1 = { x: 0, y: 0, z: 0 };
const handW = (C) => (C.joint ? C.joint('handW', J1) : null) || { x: C.hx - C.m * 0.8, y: C.hy + 0.2, z: 2.6 };
// the cane: a turned wooden shaft (a dark side, a lit side), a crook over the hand, a rubber tip, a shadow on the floor.
// Held: the crook in his real weak hand, the tip planted beside his foot. Up: spinning in the air over the hand.
function cane(g, C, T, a) {
  if (a <= 0.02) return;
  const h = handW(C), up = T > T_TOSS && T < T_CATCH;
  let x0, y0, z0, x1, y1, z1;                                          // (0 = the crook end, 1 = the tip)
  if (up) {
    const u = (T - T_TOSS) / (T_CATCH - T_TOSS), th = 0.35 + u * TAU * 1.5, cz = h.z + 0.4 + 4 * u * (1 - u) * 7, cx = h.x, L = 1.55;
    x0 = cx - Math.sin(th) * L; z0 = cz + Math.cos(th) * L; x1 = cx + Math.sin(th) * L; z1 = cz - Math.cos(th) * L; y0 = y1 = h.y;
  } else {
    const out = Math.sign(h.x - C.hx) || -C.m;
    x0 = h.x; y0 = h.y; z0 = h.z + 0.15; x1 = h.x + out * 0.3; y1 = h.y + 0.12; z1 = 0;
  }
  // the shadow: from under the tip toward the light (a short dark line, longer when the cane is up)
  const sy = Math.max(y0, y1) + 0.05, sl = up ? 0.6 : 0.9;
  g.lineW(Math.min(x0, x1) - 0.05, sy, 0, Math.min(x0, x1) + sl, sy + 0.1, 0, '#000000', 2, 0.35 * a);
  // the shaft: dark side, then the lit side one pixel over
  g.lineW(x0, y0, z0, x1, y1, z1, P.woodDk, 2, a);
  g.lineW(x0, y0, z0, x1, y1, z1 + 0.04, P.woodHi, 1, a);
  // the crook: up out of the hand, over, and down toward his front
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, px = -uz, pz = ux, fr = -C.m;
  const c1x = x0 - ux * 0.22, c1z = z0 - uz * 0.22, c2x = c1x + px * 0.32 * fr, c2z = c1z + pz * 0.32 * fr, c3x = c2x + ux * 0.18, c3z = c2z + uz * 0.18;
  g.lineW(x0, y0, z0, c1x, y0, c1z, P.wood, 2, a); g.lineW(c1x, y0, c1z, c2x, y0, c2z, P.wood, 2, a); g.lineW(c2x, y0, c2z, c3x, y0, c3z, P.wood, 2, a);
  g.lineW(c1x, y0, c1z + 0.05, c2x, y0, c2z + 0.05, P.woodHi, 1, a);
  // the rubber tip
  g.lineW(x1 - ux * 0.12, y1, z1 - uz * 0.12, x1, y1, z1, P.tip, 2, a);
}
// the car, rolled in along the back of the court: grey until the plant, then in colour; it rocks on its springs as it
// stops; it pulls away at the end
function carAt(C, T) {
  const R = C.R; if (!R.uck) R.uck = { y: C.y - 3.4, x1: C.x - C.m * 4.2, dir: C.m };
  const k = R.uck, inU = sat(T / 0.44), stop = 1 - Math.pow(1 - inU, 2), goU = sat((T - T_GO) / 0.3);
  const x = k.x1 - k.dir * (1 - stop) * 15 + k.dir * goU * goU * 2.5;
  const bob = T < 0.44 ? 0 : Math.sin((T - 0.44) * 22) * Math.exp(-(T - 0.44) * 7) * 0.14;
  return { x, y: k.y, bob, rot: k.dir > 0 ? 0 : Math.PI, a: 1 - goU };
}
const KC = { PPF: 8, HZ: 0.42 };

// ---------------------------------------------------------------- THE CLIMAX: the film burns through
// The old black-and-white film catches at the cane's tip and BURNS OUT from it: a hole of colour that grows across the
// frame, its edge a ragged burning lip (white-hot, orange, red, a charred brown rim) shedding embers; outside it the
// world is still the grey film (truly desaturated with a 'saturation' fill, warmed a touch). (cx, cy) the burn's centre
// in world pixels, r its radius in px, k 0..1 strength.
const burnR = (seed, a, r, lt) => {                                   // the ragged radius at angle a (smooth lobes + flicker)
  const n = 11, f = ((a / TAU) % 1 + 1) % 1 * n, i = Math.floor(f), u = f - i, s0 = hsh(seed, i % n), s1 = hsh(seed, (i + 1) % n);
  return r * (1 + 0.09 * (lerp(s0, s1, u * u * (3 - 2 * u)) - 0.5) * 2) + 1.5 * (hsh(seed, Math.floor(a * 9), Math.floor(lt * 24)) - 0.5);
};
function burn(g, cx, cy, r, lt, seed, k) {
  if (k <= 0.02) return;
  const c = g.c, cam = g.cam || { x: 0, y: 0 }, W = g.W || 640, H = g.H || 360;
  const x0 = Math.floor(cam.x) - 2, x1 = x0 + W + 4, y0 = Math.floor(cam.y) - 2, y1 = y0 + H + 4;
  // outside the hole: the film (desaturate, then a warm sepia wash)
  const rows = (style, op, a) => {
    c.globalCompositeOperation = op; c.globalAlpha = a; c.fillStyle = style;
    for (let y = y0; y < y1; y++) {
      const dy = y + 0.5 - cy;
      if (Math.abs(dy) >= r * 1.12) { c.fillRect(x0, y, x1 - x0, 1); continue; }
      const h0 = Math.sqrt(Math.max(0, r * r - dy * dy)), ra = burnR(seed, Math.atan2(dy, h0), r, lt), rb = burnR(seed, Math.atan2(dy, -h0), r, lt);
      if (Math.abs(dy) >= Math.max(ra, rb)) { c.fillRect(x0, y, x1 - x0, 1); continue; }
      const l = Math.round(cx - Math.sqrt(Math.max(0, rb * rb - dy * dy))), rr = Math.round(cx + Math.sqrt(Math.max(0, ra * ra - dy * dy)));
      if (l > x0) c.fillRect(x0, y, l - x0, 1);
      if (rr < x1) c.fillRect(rr, y, x1 - rr, 1);
    }
  };
  try { rows('#808080', 'saturation', k); } catch { /* (no blend modes: the wash alone) */ }
  rows('#d8c098', 'source-over', 0.12 * k);
  c.globalCompositeOperation = 'source-over';
  // the burning lip: from the inside out, white-hot, orange, red, then a wider charred rim
  const N = Math.max(48, Math.min(420, Math.round(r * 2.4)));
  const lip = [[-1, P.hot, 1, 1], [0.5, P.orange, 2, 1], [2.5, P.red, 2, 0.95], [5, P.deep, 3, 0.9], [8, P.dark, 2, 0.7]];
  for (const [off, col, w, al] of lip) {
    c.globalAlpha = al * k; c.fillStyle = col;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, rr = burnR(seed, a, r, lt) + off * (1 + 0.6 * hsh(seed, i, 7)), px = Math.round(cx + Math.cos(a) * rr), py = Math.round(cy + Math.sin(a) * rr);
      c.fillRect(px, py, w, w);
    }
  }
  // embers peeling off the lip, drifting out and up
  for (let i = 0; i < 40; i++) {
    const a = hsh(seed, i, 2) * TAU, ph = (lt * (1.6 + hsh(seed, i, 3)) + hsh(seed, i, 4)) % 1, rr = burnR(seed, a, r, lt) + 3 + ph * 14;
    c.globalAlpha = k * (1 - ph); c.fillStyle = ph < 0.3 ? P.hot : ph < 0.6 ? P.orange : P.red;
    c.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr - ph * 6), 1, 1);
  }
  if (g.l) { g.l.globalAlpha = 0.22 * k; g.l.fillStyle = P.orange; for (let i = 0; i < N; i += 2) { const a = (i / N) * TAU, rr = burnR(seed, a, r, lt) + 2; g.l.fillRect(Math.round(cx + Math.cos(a) * rr) - 1, Math.round(cy + Math.sin(a) * rr) - 1, 3, 3); } g.l.globalAlpha = 1; }
  c.globalAlpha = 1;
}
const T_BURN = 0.62;                                     // how long the burn takes to clear the frame
const burnAt = (lt) => 6 + 300 * (1 - Math.pow(1 - sat(lt / T_BURN), 2.2));

const script = {
  id: 'basketballunc', name: AWAKEN.cine, dur: DUR, tail: 1.8, pal: P,
  title: { t: T_TITLE, d: 0.7, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.brown },
  body: {
    face: [[0, 0.5], [0.45, 0.45], [T_TOSS, 0.4], [1.07, 0.1, 'snap'], [1.2, 0.62, 'snap'], [T_PLANT, 0.3, 'snap'], [DUR, 0.4, 'io']],
    // an old head's stance: low, hunched over the ball, leaning on the cane; then proud for the lean after the plant
    crouch: [[0, 0.3], [0.45, 0.5, 'io'], [BOUNCE[0], 0.62, 'io'], [0.72, 0.5], [BOUNCE[1], 0.64, 'io'], [T_TOSS, 0.55], [1.07, 0.82, 'snap'], [1.27, 0.76], [T_PLANT, 0.42, 'snap'], [1.62, 0.3, 'out3'], [DUR, 0.3, 'io']],
    lf: [[0, 0.25], [0.95, 0.3], [1.07, 0.45, 'snap'], [1.3, 0.35], [T_PLANT, 0.04, 'snap'], [DUR, 0.1, 'io']],
    lr: [[0, -0.12], [0.95, -0.15], [1.07, 0.05, 'snap'], [T_CATCH, 0], [T_PLANT + 0.02, -0.22, 'snap'], [2.15, -0.2], [DUR, 0, 'io']],
    // the swagger is in the hips (the shoulders follow late); the crossovers snap them; the shimmy after the plant
    hip: [[0, 0], [0.45, 0], [BOUNCE[0], 0.18, 'io'], [0.72, -0.12, 'io'], [BOUNCE[1], 0.18, 'io'], [T_TOSS, 0, 'io'], [CROSS[0], -0.32, 'snap'], [CROSS[1], 0.3, 'snap'], [T_PLANT, 0, 'out3'], [2.15, 0]], hipLag: 0.1, hipFollow: 0.7,
    nod: [[0, 0.15], [0.95, 0.28], [1.2, 0.1], [T_PLANT, -0.16, 'snap'], [2.15, -0.12], [DUR, 0.1, 'io']],
    wide: [[0, 0.35], [1.07, 0.55, 'snap'], [T_PLANT, 0.42], [DUR, 0.35]],
    // the weak hand holds the cane (taps with the bounces), tosses it up, takes the crossover, reaches, catches, plants
    hW: [[0, [0.3, 0.75, -1.1]], [BOUNCE[0], [0.35, 0.8, -1.3], 'io'], [0.72, [0.3, 0.75, -1.05], 'io'], [BOUNCE[1], [0.35, 0.8, -1.3], 'io'], [0.96, [0.3, 0.7, -0.6], 'io'],
      [1.02, [0.32, 0.6, 0.7], 'snap'], [CROSS[0], [0.5, 0.55, -1.1], 'io'], [1.2, [0.5, 0.55, -1.2]], [1.32, [0.38, 0.62, 0.5], 'io'], [T_CATCH, [0.35, 0.68, 0.65]], [T_PLANT + 0.03, [0.42, 0.85, -1.35], 'snap'], [2.2, [0.4, 0.85, -1.25]], [DUR, [0.2, 0.5, -1.9], 'io']],
    pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    ballSide: [[0, 1], [1.07, 1], [CROSS[0], -1, 'snap'], [1.2, -1], [CROSS[1], 1, 'snap'], [DUR, 1]],
    // the shimmy: a quick shoulder roll after the plant (it dies out)
    fn: (Pm, p, T) => { const k = sat((T - 1.55) / 0.08) * (1 - sat((T - 2.05) / 0.12)); Pm.twist += Math.sin((T - 1.55) * 22) * 0.12 * k; },
  },
  lens: {
    // pulled out for the car, a slow push through the dribble, up with the cane, a hard punch on the plant
    z: [[0, 1], [0.3, 0.84, 'crit'], [0.45, 0.86], [0.95, 1.25, 'push'], [T_CATCH, 1.6, 'io'], [T_PLANT, 1.78, 'snap'], [1.72, 1.45, 'crit'], [T_GO, 1.35], [DUR - 0.05, 1, 'io']],
    target: [[0, 'hero'], [T_GO, 'hero'], [2.3, 'spot', 'io'], [DUR - 0.08, 'hero', 'io']],
    roll: [[0, 0], [1.39, 0], [T_PLANT, -1.4, 'snap'], [1.9, 0, 'out3']],
    fz: [[0, 3.0], [T_TOSS, 3.4], [1.2, 4.8, 'io'], [T_CATCH, 4.2], [T_PLANT, 3.0, 'snap'], [DUR, 3.0]],
  },
  shake: [{ t: T_PLANT, amp: 1.4, f: 9, d: 6 }],
  kick: [{ t: 0.42, amp: 1.4, dir: 'side', f: 8 }, { t: BOUNCE[0], amp: 0.7, dir: 'down', f: 9 }, { t: BOUNCE[1], amp: 0.7, dir: 'down', f: 9 }, { t: T_PLANT, amp: 5, dir: 'down', f: 8, damp: 0.5 }],
  stage: {
    col: '#140c06',
    // the film: the world in black and white with a warm wash until the plant brings the colour back
    mono: [[0, 0], [0.12, 1, 'out'], [1.39, 1], [T_PLANT, 0, 'snap']],
    wash: { col: '#d8c098', a: [[0, 0], [0.12, 0.1, 'out'], [1.39, 0.1], [T_PLANT, 0, 'hold']] },
    dark: [[0, 0], [0.3, 0.35, 'out'], [0.95, 0.58, 'io'], [T_CATCH, 0.68], [T_PLANT, 0.4, 'hold'], [1.72, 0.6, 'io'], [T_GO, 0.5], [DUR - 0.05, 0, 'io']],
    pool: [[0, 80], [0.45, 80], [0.95, 50, 'io'], [T_CATCH, 40], [T_PLANT, 70, 'hold'], [T_GO, 60], [DUR - 0.05, 80]],
    bars: [[0, 0], [0.2, 0.1, 'out3'], [2.2, 0.1], [DUR - 0.05, 0, 'io']],
    rimCol: P.mid, rim: [[0, 0], [0.45, 0.25], [T_CATCH, 0.4], [T_PLANT, 1, 'snap'], [2.1, 0.55], [DUR - 0.05, 0]],
    floorCol: P.orange, floor: [[0, 0], [T_PLANT - 0.01, 0], [T_PLANT, 0.7, 'snap'], [1.9, 0.3], [DUR, 0]],
    floorR: [[0, 2.5], [T_PLANT, 5, 'snap'], [DUR, 3.5]],
    vignCol: '#100a04', vign: [[0, 0], [0.2, 0.7], [1.39, 0.7], [T_PLANT, 0.4, 'snap'], [2.2, 0.45], [DUR - 0.05, 0]],
  },
  aura: {
    k: [[0, 0], [1.39, 0], [T_PLANT, 0.9, 'snap'], [2.1, 0.5], [DUR - 0.04, 0, 'io']],
    h: 10, amp: 0.8, speed: 0.6, side: 2, w: 1, alpha: 0.7, cols: [P.core, P.hot, P.mid, P.red, P.deep],
  },
  // (no white flash, no flat frame: the climax is the film burning through from the cane's tip - burn())
  cues: [
    { t: 0.0, sfx: 'live.basketballunc.film', v: 0.8 },
    { t: 0.0, sfx: 'live.basketballunc.engine', v: 0.8 },
    { t: 0.36, sfx: 'live.basketballunc.brake', v: 0.6 },
    ...BOUNCE.map((t) => ({ t, sfx: 'live.basketballunc.bounce', v: 0.65 })),
    ...BOUNCE.map((t) => ({ t: t + 0.015, sfx: 'live.basketballunc.knock', v: 0.7 })),
    { t: T_TOSS, sfx: 'live.basketballunc.toss', v: 0.7 },
    ...CROSS.map((t, i) => ({ t: t - 0.05, sfx: 'live.basketballunc.cross', v: 0.75, pitch: 1 + i * 0.12 })),
    ...CROSS.map((t) => ({ t, ghost: { col: P.mid, tint: 0.7, life: 0.36, alpha: 0.6, hold: 0.06, add: true }, at: t - 0.04 })),
    { t: T_PLANT, sfx: 'live.basketballunc.plant', v: 1 },
    { t: 1.55, sfx: 'live.basketballunc.horn', v: 0.6 },
    { t: T_TITLE, sfx: 'live.basketballunc.title', v: 0.85 },
  ],
  fx: [
    // -- the car (behind him): rolls in, rocks to a stop, grey until the plant, lamps flash, pulls away
    { t: 0, d: DUR + 0.2, pass: 'back', tag: 'props', fn: (g, lt, C) => {
      const k = carAt(C, lt); if (k.a <= 0.02) return;
      KC.PPF = g.PPF; KC.HZ = g.HZ;
      const col = lt >= T_PLANT;
      g.c.globalAlpha = k.a;
      drawCar(g.c, Math.round(g.X(k.x)), Math.round(g.Y(k.y, 4.0 + k.bob)), { rot: k.rot, w: 9.5, h: 4.0, pal: col ? null : GREY }, KC);
      g.c.globalAlpha = 1;
      // the lamps flash twice when the colour comes back
      const lamp = col ? Math.max(1 - sat((lt - T_PLANT) / 0.12), sat((lt - 1.55) / 0.04) * (1 - sat((lt - 1.66) / 0.1))) : 0;
      if (lamp > 0.02) for (const sd of [-1, 1]) g.glow(k.x + (k.rot ? -1 : 1) * 4.8, k.y + sd * 1.6, 1.6, 10, PC.lamp, 0.8 * lamp * k.a, 1, 2);
    } },
    // -- THE CLIMAX: the film burns out from the cane's tip (after the car: the car gets its colour as the burn passes)
    { t: T_PLANT, d: T_BURN + 0.05, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const R = C.R; if (!R.ubn) { const h = handW(C); R.ubn = { x: h.x + (Math.sign(h.x - C.hx) || -C.m) * 0.3, y: h.y + 0.12 }; }
      burn(g, g.X(R.ubn.x), g.Y(R.ubn.y, 0), burnAt(lt), lt, C.seed + 31, 1 - sat((lt - T_BURN + 0.08) / 0.1));
    } },
    // the car's dust as it stops (under the rear wheels) and as it pulls away
    { t: 0.32, d: 1.0, pass: 'back', tag: 'dust', fn: (g, lt, C) => { const k = carAt(C, 0.44); g.dust({ x: k.x - (k.rot ? -1 : 1) * 3, y: k.y + 1.2, lt, n: 7, seed: C.seed + 3, r0: [0.2, 0.6], r1: [1.2, 2.4], life: [0.5, 0.9], size: [2, 3], cols: ['#d0c8bc', '#9a948c'], alpha: 0.3, rise: 0.4 }); } },
    { t: T_GO, d: 1.0, pass: 'back', tag: 'dust', fn: (g, lt, C) => { const k = carAt(C, T_GO); g.dust({ x: k.x - (k.rot ? -1 : 1) * 3.5, y: k.y + 1.2, lt, n: 8, seed: C.seed + 4, r0: [0.2, 0.6], r1: [1.4, 2.6], life: [0.5, 0.9], size: [2, 3], cols: ['#e8d8b8', '#b09878'], alpha: 0.3, rise: 0.5 }); } },
    // -- the cane: held, tossed, caught, planted; put away at the end
    { t: 0, d: DUR, pass: 'front', tag: 'props', fn: (g, lt, C) => cane(g, C, lt, sat(lt / 0.12) * (1 - sat((lt - 2.38) / 0.18))) },
    // each tap of the cane: a small ring and a puff where its tip meets the floor (in time with the ball)
    ...BOUNCE.map((t) => ({ t, d: 0.5, pass: 'back', tag: 'dust', fn: (g, lt, C) => {
      const h = handW(C), x = h.x + (Math.sign(h.x - C.hx) || -C.m) * 0.3, y = h.y + 0.12;
      g.wave({ x, y, lt, dur: 0.24, r0: 0.1, r1: 0.7, w0: 1, w1: 1, ease: 'out3', cols: [P.white, P.sepia] });
      g.dust({ x, y, lt, n: 4, seed: C.seed + 10 + t * 10, r0: [0.05, 0.15], r1: [0.4, 0.8], life: [0.3, 0.5], size: [1, 2], cols: ['#cfc4b0', '#7a7064'], alpha: 0.4, rise: 0.2 });
    } })),
    // -- the plant (1.4): cracks out of the cane's tip, a red-orange ring, a hotter echo, gold four-point glints round
    // him, sparks off the tip
    { t: T_PLANT, d: 1.6, pass: 'back', tag: 'ground', fn: (g, lt, C) => { const h = handW(C), x = h.x + (Math.sign(h.x - C.hx) || -C.m) * 0.3; g.fracture({ x, y: h.y + 0.12, lt, dur: 0.12, r: 2.4, n: 6, seed: C.seed + 5, cols: [P.hot, P.orange, P.ink], life: 1.5, hot: 0.18, glow: true }); } },
    { t: T_PLANT + 0.06, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, r0: 0.3, r1: 3.2, w0: 1, w1: 1, ease: 'out3', cols: [P.mid, P.sepia], split: true }) },
    { t: T_PLANT, d: 0.9, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      for (let i = 0; i < 6; i++) {
        const t0 = i * 0.07, u = (lt - t0) / 0.32; if (u < 0 || u > 1) continue;
        const a = hsh(C.seed, i) * TAU, r = 1.4 + hsh(C.seed, i, 1) * 1.8, z = 1 + hsh(C.seed, i, 2) * 4.5;
        g.glint({ x: C.hx + Math.cos(a) * r, y: C.hy + Math.sin(a) * r * 0.4, z, lt: lt - t0, dur: 0.32, r: 3 + (i % 3) * 2, col: P.hot, glow: P.mid });
      }
    } },
    { t: T_PLANT, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = handW(C), x = h.x + (Math.sign(h.x - C.hx) || -C.m) * 0.3; g.parts({ x, y: h.y + 0.12, z: 0.1, lt, n: 14, seed: C.seed + 6, shape: 'streak', speed: [3, 8], up: [2, 7], grav: 18, drag: 2, life: [0.2, 0.45], len: 0.04, cols: [P.core, P.hot, P.orange], core: P.core, glow: P.orange, split: true }); } },
    // -- the aftermath: gold dust drifting down through the light (a sunbeam in an old gym)
    { t: 1.5, d: DUR - 1.5 + 0.8, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, lt, n: 16, seed: C.seed + 7, shape: 'dot', radial: false, r: [0.3, 2.6], z: [3, 6.5], up: [-0.9, -0.4], turb: 0.12, life: [0.9, 1.5], loop: 1.1, until: DUR - 1.5 - 0.2, size: 1, cols: [P.hot, P.mid, P.sepia], split: true }) },
    // (the tail: a dashed gold ring on the floor where he stood, turning slowly)
    { t: T_PLANT, d: DUR - T_PLANT + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: 1.1, w: 1, col: P.mid, alpha: 0.5 * (1 - sat((lt - 1.2) / 1.4)), kind: 'dash', n: 8, frac: 0.5, rot: lt * 0.5 }) },
  ],
  // ---------------------------------------------------------------- sound: a record, an old engine, wood, an organ, a horn
  sounds: {
    'live.basketballunc.film': (s) => { s.crackle(1.4, { rate: 16, f0: 2400, gain: 0.05 }); s.noise(1.4, { type: 'bandpass', f0: 3500, q: 0.6, gain: 0.012, attack: 0.1 }); s.osc('sine', 60, 60, 1.4, { gain: 0.012, attack: 0.2 }); return 1.4; },
    'live.basketballunc.engine': (s) => { const a = s.osc('sawtooth', 48, 40, 0.5, { gain: 0.05, lp: 320, attack: 0.08 }); s.trem(a, 11, 0.7); s.noise(0.5, { type: 'lowpass', f0: 380, gain: 0.04, attack: 0.1 }); return 0.5; },
    'live.basketballunc.brake': (s) => { s.osc('square', 1700, 1450, 0.12, { gain: 0.012, lp: 2600 }); s.noise(0.14, { type: 'bandpass', f0: 1200, q: 2, gain: 0.03, attack: 0.02 }); s.osc('sine', 70, 50, 0.1, { gain: 0.1, at: 0.08 }); return 0.2; },
    'live.basketballunc.bounce': (s) => { s.osc('sine', 120, 70, 0.11, { gain: 0.18 }); s.noise(0.03, { type: 'lowpass', f0: 700, gain: 0.08, attack: 0.001 }); return 0.12; },
    'live.basketballunc.knock': (s) => { s.osc('triangle', 520, 300, 0.05, { gain: 0.1 }); s.noise(0.025, { type: 'bandpass', f0: 1600, q: 3, gain: 0.12, attack: 0.0005 }); return 0.07; },
    'live.basketballunc.toss': (s) => { s.sweep(500, 1700, 0.25, { gain: 0.05, q: 1.3 }); s.osc('triangle', 330, 494, 0.2, { gain: 0.02, attack: 0.05 }); return 0.27; },
    'live.basketballunc.cross': (s) => { s.osc('sine', 170, 90, 0.06, { gain: 0.2 }); s.osc('square', 2300, 2600, 0.035, { gain: 0.02, lp: 5000, at: 0.04 }); return 0.09; },
    // the plant: a wooden crack, a low thump, an organ chord swelling in (the colour coming back), a record's lift
    'live.basketballunc.plant': (s) => {
      s.metal(880, 0.08, { gain: 0.06, hp: 1600 }); s.osc('sine', 82, 40, 0.4, { gain: 0.3 }); s.noise(0.05, { type: 'lowpass', f0: 1600, gain: 0.18, attack: 0.0005 });
      for (const f of [196, 247, 294, 392]) { const a = s.osc('sine', f, f, 0.7, { gain: 0.03, attack: 0.04, at: 0.02 }); s.trem(a, 6, 0.4); }
      return 0.75;
    },
    'live.basketballunc.horn': (s) => { s.osc('square', 330, 330, 0.22, { gain: 0.03, lp: 1300 }); s.osc('square', 415, 415, 0.22, { gain: 0.025, lp: 1300 }); s.osc('square', 311, 311, 0.14, { gain: 0.02, lp: 1300, at: 0.26 }); return 0.42; },
    'live.basketballunc.title': (s) => { s.osc('triangle', 392, 392, 0.4, { gain: 0.035 }); s.osc('triangle', 494, 494, 0.4, { gain: 0.03 }); s.osc('sine', 98, 49, 0.45, { gain: 0.18 }); s.crackle(0.3, { rate: 20, f0: 2600, gain: 0.04 }); return 0.5; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Still Got It in Me): an old photo
// Gold four-point glints, the cane's taps cracking the floor, a sepia snapshot frame that snaps round him on the finish
// (camera-facing, square), red-orange fire low on the floor, and the film burning through from him (burn); no ring
// burst, no flat finish frame.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const glints = (t, d, n, R, sd) => it(t, d, 'front', (g, lt, C, b) => {
  for (let i = 0; i < n; i++) {
    const t0 = i * (d / (n + 2)), u = (lt - t0) / 0.3; if (u < 0 || u > 1) continue;
    const a = hsh(b.seed + sd, i) * TAU, r = R * (0.5 + 0.5 * hsh(b.seed + sd, i, 1)), z = b.z + 1 + hsh(b.seed + sd, i, 2) * 4.5;
    g.glint({ x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r * 0.4, z, lt: lt - t0, dur: 0.3, r: 3 + (i % 3) * 2, col: P.hot, glow: P.mid });
  }
}, 'light');
const cracks = (t, d, r, n) => it(t, d, 'ground', (g, lt, C, b) => g.fracture({ x: b.x, y: b.y, lt, dur: 0.12, r, n, seed: b.seed + 5, cols: [P.hot, P.orange, P.ink], life: d - 0.1, hot: 0.15, glow: true }), 'ground');
// the snapshot: a square frame facing the camera at his chest, snapping out, holding, its corners lit, then gone
const snapshot = (t, d, s0, s1) => it(t, d, 'front', (g, lt, C, b) => {
  const u = sat(lt / 0.1), e = 1 - Math.pow(1 - u, 4), s = lerp(s0, s1, e), a = 1 - sat((lt - d * 0.55) / (d * 0.45)), z = b.z + 3.4;
  const x0 = b.x - s, x1 = b.x + s, z0 = z - s * 1.2, z1 = z + s * 1.2;
  for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) { g.lineW(ax, b.y, az, bx, b.y, bz, P.sepia, 3, a * 0.6); g.lineW(ax, b.y, az, bx, b.y, bz, P.white, 1, a); }
  for (const [cx, cz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) g.star({ x: cx, y: b.y, z: cz, r: 2, col: P.hot, alpha: a });
}, 'light');
const fire = (t, d, r1) => it(t, d, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: d, r0: 0.4, r1, w0: 3, w1: 1, ease: 'out3', kind: 'jagged', jag: 0.3, seed: b.seed + 2, cols: [P.hot, P.orange, P.red, P.deep] }), 'waves');
const chips = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'sparks');
function kit(P2) {
  return {
    stage: { dark: 0.36, pool: 50, rim: 0.5, rimCol: P2.mid, floor: 0.22, floorCol: P2.orange },
    trail: { col: P2.mid, tint: 0.65, life: 0.24, alpha: 0.5 },
    fx: [],
    start: () => [snapshot(0, 0.5, 0.5, 1.6), glints(0.04, 0.6, 3, 2, 1)],
    step: () => [cracks(0, 0.7, 0.9, 3), chips(0, 0.35, { n: 4, z: [0.05, 0.3], shape: 'dot', speed: [0.5, 1.5], up: [0.5, 1.5], drag: 3, life: [0.3, 0.5], size: [1, 1], cols: [P2.white, P2.sepia] })],
    hit: () => [glints(0, 0.5, 3, 1.6, 2), fire(0, 0.36, 2.4)],
    finish: () => [
      // the make burns the film: the world drops to grey for a beat and the colour burns back out from him
      it(0, 0.56, 'front', (g, lt, C, b) => burn(g, g.X(b.x), g.Y(b.y, b.z + 2), 18 + 300 * (1 - Math.pow(1 - sat(lt / 0.5), 2.2)), lt, b.seed + 31, 1 - sat((lt - 0.44) / 0.1)), 'light'),
      snapshot(0, 0.9, 0.8, 2.4),
      fire(0.02, 0.5, 5), cracks(0, 1.4, 2.6, 6),
      glints(0.05, 0.9, 7, 3, 3),
      chips(0.04, 1.6, { n: 16, shape: 'dot', radial: false, r: [0.3, 2.6], z: [3, 6.5], up: [-0.9, -0.3], turb: 0.12, life: [1, 1.5], size: 1, cols: [P2.hot, P2.mid, P2.sepia] }),
    ],
    dash: () => [it(0, 0.45, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P2.mid, w: 1, dash: 0.5, alpha: 1 - sat(lt / 0.45), glow: P2.orange }), 'waves'), glints(0, 0.3, 2, 1, 4)],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'basketballunc live sfx'); }
  // (no shared flat finish frame: the make burns through the film instead)
  registerUlt('basketballunc', kit, { impactFrames: false });
  return script;
}
export default script;
