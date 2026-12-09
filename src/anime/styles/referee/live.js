// REFEREE's Awakening, "REF DO SOMETHING!", with the real player (live/index.js plays it on the athlete himself).
// (q14) The idea: THE CALL. Not the request-13 push-to-2.0 skeleton and not a rulebook: an official stopping the game.
// He awakens without the ball. Its grammar is the referee's own - HARD CUTS (the camera never glides; every change of
// shot is a cut on a beat, square and level), a whistle that is a real prop on a lanyard at his real mouth and hand,
// and his arms making signals on a strict metronome (0.3 s), each one snapped into place with a crisp white line along
// the arm while a black-and-white striped line paints itself across the floor toward the man he is calling. The
// climax is the call itself: a long whistle blast with the T held over his head, a cut to the wide shot, and the game
// STOPS - the world drained to black and white, referee stripes laid over the floor, his man boxed in a white ticked
// frame like a replay still, the whistle's sound drawn out of his mouth as a waveform. Then he points at him, a second
// tweet puts the colour back, the title, and he jogs it off.
// No ball, no rulebook, no gavel and no pillars (those are the Judge's), no figures, no faces, no audience.
// The six phases (2.9 s = awakening.hold), cut by cut:
//   ESTABLISHMENT 0 - 0.36   wide, square, on him and his man; he stands set, arms at his sides, the whistle hanging
//   ANTICIPATION  0.36 - 0.7 CUT close: the whistle up to his mouth - two short tweets (0.42, 0.56) - and down
//   ESCALATION    0.7 - 1.75 the signals on the metronome, a cut on each: 0.95 the fist up, 1.25 both arms out,
//                            1.55 the point at his man (a stamp) - the striped line paints a third of the way each time
//   CLIMAX        1.75 - 2.3 the long blast with the T over his head (1.82); 1.86 CUT wide and the game STOPS: black and
//                            white, the stripe field, his man boxed and ticked, the waveform off his mouth
//   AFTERMATH     2.3 - 2.6  CUT close: he points at him; a second tweet (2.32) and the colour comes back; the title
//   RETURN        2.6 - 2.9  arms down, a jog step, the camera home
import { sat, hsh } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f4f4f0', black: '#0d0d10', silver: '#aeb4bb', steel: '#5d636b', gold: '#e8c25a', pale: '#fff3c4', cord: '#1a1a1e', bright: '#e8c25a', mid: '#aeb4bb', hot: '#ffffff', deep: '#5d636b', dark: '#050507', ink: '#030304' };
const DUR = 2.9;
const TW1 = 0.42, TW2 = 0.56, SIG = [0.95, 1.25, 1.55], T_T = 1.78, T_BLAST = 1.82, T_STOP = 1.86, T_GO = 2.3, TW3 = 2.32, T_TITLE = 2.36;
const HOLD = 'hold';
// the whistle: at his mouth (1) or hanging on the lanyard (0)
const AT_MOUTH = [[0.34, 0.44], [1.74, 2.28], [2.29, 2.42]];
const mouthK = (T) => { for (const [a, b] of AT_MOUTH) if (T >= a - 0.06 && T <= b + 0.06) return sat(Math.min((T - (a - 0.06)) / 0.06, ((b + 0.06) - T) / 0.06)); return 0; };
const J = {}, J2 = {}, J3 = {};
const jnt = (C, n, o) => (C.joint ? C.joint(n, o) : (o.x = C.hx, o.y = C.hy, o.z = 3.2, o));

// ---------------------------------------------------------------- the whistle (a prop with volume, on a lanyard)
function whistle(g, C, T, a) {
  const c = g.c, k = mouthK(T), nk = jnt(C, 'neck', J), hd = jnt(C, 'head', J2), ch = jnt(C, 'chest', J3), m = C.m;
  // hanging: just under the neck on the chest; up: at the mouth (in front of the head, a little low)
  const hx = ch.x + m * 0.18, hy = ch.y + 0.15, hz = ch.z + 0.15, mx = hd.x + m * 0.32, my = hd.y + 0.12, mz = hd.z - 0.28;
  const x = hx + (mx - hx) * k, y = hy + (my - hy) * k, z = hz + (mz - hz) * k;
  g.lineW(nk.x - m * 0.12, nk.y, nk.z + 0.1, x, y, z, P.cord, 1, a);
  g.lineW(nk.x + m * 0.12, nk.y, nk.z + 0.1, x, y, z, P.cord, 1, a * 0.8);
  const px = Math.round(g.X(x)), py = Math.round(g.Y(y, z)), d = m > 0 ? 1 : -1;
  c.globalAlpha = Math.round(a * 8) / 8;
  // small: a 3 x 2 px barrel in a dark outline, lit on top, shaded under, a 1 px mouthpiece toward his front
  c.fillStyle = '#2a2d33'; c.fillRect(px - 2, py - 1, 5, 4);                 // the outline (dark steel, not black)
  c.fillStyle = P.steel; c.fillRect(px - 1, py, 3, 2);                        // the barrel (shade)
  c.fillStyle = P.silver; c.fillRect(px - 1, py, 3, 1);                       // the barrel (lit)
  c.fillStyle = P.core; c.fillRect(px - 1 + (d > 0 ? 0 : 2), py, 1, 1);       // the highlight
  c.fillStyle = P.steel; c.fillRect(px + d * 3, py, 1, 1);                    // the mouthpiece
  c.globalAlpha = 1;
}

// the striped line: black and white blocks along the floor from his feet toward his man (u = how much is painted)
function stripeLine(g, C, u, a) {
  if (u <= 0 || a <= 0.02) return;
  const c = g.c, n = Math.floor(18 * u), m = C.m, y0 = C.y + 0.5;
  c.globalAlpha = Math.round(a * 8) / 8;
  for (let i = 0; i < n; i++) {
    const xa = C.x + m * (0.8 + i * 0.5), xb = xa + m * 0.5, X0 = Math.round(g.X(Math.min(xa, xb))), X1 = Math.round(g.X(Math.max(xa, xb)));
    const Y0 = Math.round(g.Y(y0 - 0.25, 0)), Y1 = Math.round(g.Y(y0 + 0.25, 0));
    c.fillStyle = i % 2 ? P.white : P.black; c.fillRect(X0, Y0, X1 - X0, Math.max(1, Y1 - Y0));
  }
  c.globalAlpha = 1;
}

// the arm signal snapped in: a crisp white line that runs on past the hand, along the arm (shoulder -> hand)
function armLine(g, C, side, lt, d) {
  const s = jnt(C, 'sh' + side, J), h = jnt(C, 'hand' + side, J2), u = sat(lt / d), a = 1 - u;
  if (a <= 0.02) return;
  const ex = h.x + (h.x - s.x) * 0.9, ey = h.y + (h.y - s.y) * 0.9, ez = h.z + (h.z - s.z) * 0.9;
  g.taper({ x0: h.x, y0: h.y, z0: h.z, x1: ex, y1: ey, z1: ez, w0: 3, w1: 1, cols: [P.core, P.white], alpha: a });
}

export default {
  id: 'referee', name: 'referee.refDoSomething', dur: DUR, tail: 2.4, pal: P,
  title: { t: T_TITLE, d: 0.5, text: 'REF DO SOMETHING!', scale: 2, y: 0.8, pal: ['#ffffff', P.silver], bar: P.black },

  // ---------------------------------------------------------------- the body: set, the whistle, the signals, the T
  body: {
    face: [[0, 0]],
    crouch: [[0, 0.12], [0.36, 0.08], ...SIG.flatMap((t) => [[t - 0.03, 0.2, 'io'], [t, 0.06, 'snap'], [t + 0.15, 0.1, 'io']]), [T_T, 0, 'snap'], [T_GO, 0, HOLD], [T_GO + 0.04, 0.18, 'snap'], [2.6, 0.12, 'io'], [2.74, 0.22, 'io'], [DUR, 0.12, 'io']],
    lf: [[0, 0.05], [SIG[2], 0.3, 'snap'], [SIG[2] + 0.2, 0.22], [T_T, -0.05, 'snap'], [T_GO, -0.05, HOLD], [T_GO + 0.04, 0.3, 'snap'], [2.6, 0.2], [DUR, 0, 'io']],
    nod: [[0, 0], [TW1 - 0.04, -0.18, 'snap'], [0.66, -0.15], [0.72, 0, 'io'], [SIG[0], -0.1, 'snap'], [SIG[2], 0.1, 'snap'], [T_T, -0.25, 'snap'], [T_GO, -0.25, HOLD], [T_GO + 0.04, 0.05, 'snap'], [DUR, 0, 'io']],
    twist: [[0, 0], [SIG[1], 0, 'snap'], [SIG[2], 0.3, 'snap'], [T_T, 0, 'snap'], [T_GO, 0, HOLD], [T_GO + 0.04, 0.35, 'snap'], [2.6, 0.2], [DUR, 0, 'io']],
    wide: [[0, 0.4], [0.7, 0.55, 'io'], [T_T, 0.5], [DUR, 0.4, 'io']],
    // the strong hand: at the side; up to the mouth (the whistle) for the tweets; the fist straight up; out wide; the
    // point; across the top of the T; the point again; down
    hS: [[0, [0.1, 0.45, -1.9]], [0.36, [0.1, 0.45, -1.9]], [0.42 - 0.06, [0.45, -0.1, 0.75], 'snap'], [0.66, [0.45, -0.1, 0.75]], [0.74, [0.1, 0.45, -1.85], 'io'],
      [SIG[0], [0.05, 0.3, 2.1], 'snap'], [SIG[1] - 0.04, [0.05, 0.3, 2.1]], [SIG[1], [0, 1.75, 0.1], 'snap'], [SIG[2] - 0.04, [0, 1.75, 0.1]], [SIG[2], [1.75, 0.25, 0.3], 'snap'],
      [T_T - 0.04, [1.75, 0.25, 0.3]], [T_T, [0.3, -0.55, 1.75], 'snap'], [T_GO, [0.3, -0.55, 1.75], HOLD], [T_GO + 0.04, [1.8, 0.2, 0.35], 'snap'], [2.58, [1.8, 0.2, 0.35]], [2.76, [0.1, 0.45, -1.9], 'io'], [DUR, [0.1, 0.45, -1.9]]],
    hW: [[0, [0.1, 0.45, -1.9]], [SIG[1] - 0.04, [0.1, 0.45, -1.9]], [SIG[1], [0, 1.75, 0.1], 'snap'], [SIG[2] - 0.04, [0, 1.75, 0.1]], [SIG[2], [-0.1, 0.6, -1.5], 'snap'],
      [T_T - 0.04, [-0.1, 0.6, -1.5]], [T_T, [0.3, -0.2, 1.1], 'snap'], [T_GO, [0.3, -0.2, 1.1], HOLD], [T_GO + 0.04, [-0.1, 0.6, -1.5], 'snap'], [2.7, [0.1, 0.45, -1.9], 'io'], [DUR, [0.1, 0.45, -1.9]]],
    pS: [[0, 0]], pW: [[0, 0]],
    // the feet: set, a step out into the stance, a stamp with the point, a stamp into the T, a jog step at the end
    fS: [[0, [0.05, 0.5, 0]], [0.68, [0.05, 0.5, 0]], [0.74, [0.08, 0.75, 0.2], 'out'], [0.8, [0.1, 0.8, 0], 'snap'], [SIG[2] - 0.07, [0.2, 0.8, 0.25], 'out'], [SIG[2], [0.35, 0.8, 0], 'snap'],
      [T_T - 0.06, [0.2, 0.75, 0.2], 'out'], [T_T, [0.1, 0.7, 0], 'snap'], [2.64, [0.1, 0.7, 0]], [2.72, [0.1, 0.55, 0.25], 'out'], [2.8, [0.05, 0.5, 0], 'in'], [DUR, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.7, [-0.05, 0.5, 0]], [0.77, [-0.08, 0.75, 0.2], 'out'], [0.83, [-0.1, 0.8, 0], 'snap'], [2.7, [-0.1, 0.8, 0]], [2.78, [-0.05, 0.55, 0.25], 'out'], [2.86, [-0.05, 0.5, 0], 'in'], [DUR, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.86, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.86, 1], [DUR, 0]],
    // the stop: nothing on him moves (not even the hair)
    hair: [[0, 1], [T_STOP - 0.01, 1], [T_STOP, 0, HOLD], [T_GO, 0], [T_GO + 0.01, 1.4, HOLD], [DUR, 1]],
  },

  // ---------------------------------------------------------------- the camera: cuts only, square and level
  lens: {
    follow: 0.6,
    z: [[0, 1], [0.1, 0.8, 'crit'], [0.36, 0.8], [0.36, 1.85, HOLD], [0.7, 1.85], [0.7, 1.3, HOLD], [SIG[0], 1.3], [SIG[0], 1.55, HOLD], [SIG[1], 1.55], [SIG[1], 1.2, HOLD], [SIG[2], 1.2], [SIG[2], 1.65, HOLD],
      [T_STOP, 1.65], [T_STOP, 0.82, HOLD], [T_GO, 0.82], [T_GO, 1.5, HOLD], [2.6, 1.5], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.1, 'pair:defender', 'crit'], [0.36, 'pair:defender'], [0.36, 'hero', HOLD], [T_STOP, 'hero'], [T_STOP, 'pair:defender', HOLD], [T_GO, 'pair:defender'], [T_GO, 'hero', HOLD]],
    ox: [[0, 0], [SIG[0], 0, HOLD], [SIG[0], 0.05, HOLD], [SIG[1], 0.05], [SIG[1], -0.06, HOLD], [SIG[2], -0.06], [SIG[2], 0.08, HOLD], [T_STOP, 0.08], [T_STOP, 0, HOLD], [T_GO, 0], [T_GO, -0.06, HOLD], [2.6, -0.06], [2.86, 0, 'io']],
    fz: [[0, 3.2], [0.36, 4.6, HOLD], [0.7, 3.6, HOLD], [SIG[0], 4.6, HOLD], [SIG[1], 3.8, HOLD], [SIG[2], 3.6, HOLD], [T_STOP, 3.0, HOLD], [T_GO, 3.6, HOLD], [DUR, 3.2, 'io']],
  },
  kick: [...SIG.map((t) => ({ t, amp: 1.6, dir: 'down', f: 14, damp: 0.85 })), { t: T_T, amp: 2.2, dir: 'down', f: 14, damp: 0.85 }],

  // ---------------------------------------------------------------- light: a gym, a spot on the official, the stop in B&W
  stage: {
    col: '#060608',
    dark: [[0, 0], [0.36, 0.4, HOLD], [0.7, 0.55, HOLD], [T_STOP, 0.25, HOLD], [T_GO, 0.6, HOLD], [2.62, 0.3, 'io'], [2.86, 0, 'io']],
    pool: [[0, 80], [0.36, 34, HOLD], [0.7, 40, HOLD], [T_STOP, 90, HOLD], [T_GO, 38, HOLD], [2.86, 80, 'io']],
    mono: [[0, 0], [T_STOP - 0.01, 0], [T_STOP, 1, HOLD], [TW3, 1], [TW3 + 0.01, 0, HOLD]],
    rimCol: '#ffffff', rim: [[0, 0], [0.36, 0.8, HOLD], [T_STOP, 1, HOLD], [T_GO, 0.8], [2.86, 0, 'io']],
    floorCol: '#ffffff', floor: [[0, 0], [0.7, 0.35, HOLD], [T_STOP, 0.2, HOLD], [T_GO, 0.35, HOLD], [2.86, 0, 'io']],
    floorR: [[0, 3]],
    vignCol: '#000000', vign: [[0, 0], [0.36, 0.5, HOLD], [T_STOP, 0.7, HOLD], [T_GO, 0.5, HOLD], [2.86, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [0.7, 0.2], [T_T, 0.5, 'snap'], [T_STOP, 0, HOLD], [T_GO, 0.6, HOLD], [2.86, 0, 'io']],
    h: 8, amp: 0.8, speed: 1.6, side: 2, w: 1, alpha: 0.6, cols: [P.core, P.white, P.silver, P.steel, P.black],
  },

  // a plant: a little chalk-white dust off the sole
  plant: { sfx: 'live.referee.step', v: 0.6, fx: [{ d: 0.35, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 4, seed: C.seed + 30 + it.plant.i, r0: [0.1, 0.3], r1: [0.6, 1.1], life: [0.25, 0.4], size: [1, 2], cols: ['#d8d8d4', '#8a8a88'], alpha: 0.45, rise: 0.2, split: true }) }] },
  cues: [
    { t: 0.0, sfx: 'live.referee.gym', v: 0.8 },
    { t: 0.36, sfx: 'live.referee.cut', v: 0.6 },
    { t: TW1, sfx: 'live.referee.tweet', v: 0.9 },
    { t: TW2, sfx: 'live.referee.tweet', v: 1 },
    ...SIG.map((t) => ({ t, sfx: 'live.referee.snap', v: 1 })),
    ...SIG.map((t) => ({ t, sfx: 'live.referee.cut', v: 0.5 })),
    { t: T_BLAST, sfx: 'live.referee.blast', v: 1 },
    { t: T_STOP, sfx: 'live.referee.stop', v: 1 },
    { t: TW3, sfx: 'live.referee.tweet', v: 0.9 },
    { t: T_GO, sfx: 'live.referee.cut', v: 0.6 },
    { t: T_TITLE, sfx: 'live.referee.horn', v: 0.8 },
  ],

  fx: [
    // -- the whistle on its lanyard, the whole time (front of him)
    { t: 0, d: DUR, pass: 'front', tag: 'props', fn: (g, lt, C) => whistle(g, C, lt, sat(lt / 0.15) * (1 - sat((lt - 2.8) / 0.1))) },
    // -- the two tweets: a short waveform out of his mouth each
    ...[TW1, TW2, TW3].map((t) => ({ t, d: 0.2, pass: 'front', tag: 'waves', fn: (g, lt, C) => {
      const h = jnt(C, 'head', J), u = sat(lt / 0.2);
      g.waveform({ x: h.x + C.m * (0.6 + u * 1.6), y: h.y + 0.12, z: h.z - 0.25, len: 8 + 10 * u, amp: 2, cyc: 3, ph: lt * 40, ang: C.m > 0 ? 0 : Math.PI, w: 1, col: P.core, alpha: 1 - u });
    } })),
    // -- the signals snapped in: the white line along the arm (both arms for the arms-out)
    ...SIG.map((t, i) => ({ t, d: 0.24, pass: 'front', tag: 'energy', fn: (g, lt, C) => { armLine(g, C, 'S', lt, 0.24); if (i === 1) armLine(g, C, 'W', lt, 0.24); } })),
    { t: T_T, d: 0.3, pass: 'front', tag: 'energy', fn: (g, lt, C) => { armLine(g, C, 'S', lt, 0.3); armLine(g, C, 'W', lt, 0.3); } },
    { t: T_GO + 0.04, d: 0.26, pass: 'front', tag: 'energy', fn: (g, lt, C) => armLine(g, C, 'S', lt, 0.26) },
    // -- the striped line painting across the floor toward his man, a third on each signal
    { t: SIG[0], d: T_GO + 0.3 - SIG[0], pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const T = SIG[0] + lt; let u = 0; for (let i = 0; i < 3; i++) u += sat((T - SIG[i]) / 0.12) / 3;
      stripeLine(g, C, u, 0.9 * (1 - sat((T - T_GO) / 0.3)));
    } },
    // -- THE STOP: referee stripes over the floor (vertical bands, black and white), held
    { t: T_STOP, d: T_GO - T_STOP + 0.02, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const c = g.c, D = C.subject ? C.subject('defender', J3) : null, cx = D ? (C.x + D.x) / 2 : C.x, cy = D ? (C.y + D.y) / 2 : C.y, W = 14, H = 6;
      const Y0 = Math.round(g.Y(cy - H, 0)), Y1 = Math.round(g.Y(cy + H, 0)), wipe = sat(lt / 0.05);
      c.globalAlpha = 0.5;
      for (let i = 0; i < 28 * wipe; i++) { const x0 = cx - W + i, X0 = Math.round(g.X(x0)), X1 = Math.round(g.X(x0 + 1)); c.fillStyle = i % 2 ? '#f0f0ec' : '#101012'; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
      c.globalAlpha = 1;
    } },
    // his man boxed: a white ticked frame round his body (a replay still), corners first, then the sides
    { t: T_STOP + 0.04, d: T_GO - T_STOP - 0.02, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const D = C.subject ? C.subject('defender', J3) : null; if (!D) return;
      const c = g.c, x0 = Math.round(g.X(D.x - 1.4)), x1 = Math.round(g.X(D.x + 1.4)), y0 = Math.round(g.Y(D.y, 7.2)), y1 = Math.round(g.Y(D.y + 0.6, 0)), u = sat(lt / 0.12), L = 6;
      c.globalAlpha = 1; c.fillStyle = P.core;
      for (const [x, dx] of [[x0, 1], [x1, -1]]) for (const [y, dy] of [[y0, 1], [y1, -1]]) { c.fillRect(Math.min(x, x + dx * L), y, L, 1); c.fillRect(x, Math.min(y, y + dy * L), 1, L); }
      if (u > 0.5) {
        c.globalAlpha = 0.6;
        c.fillRect(x0 + L, y0, Math.max(0, x1 - x0 - 2 * L) * u, 1); c.fillRect(x0 + L, y1, Math.max(0, x1 - x0 - 2 * L) * u, 1);
        for (let y = y0 + 4; y < y1 - 2; y += 4) { c.fillRect(x0, y, 2, 1); c.fillRect(x1 - 1, y, 2, 1); }   // the ticks
        c.globalAlpha = 1;
      }
      c.globalAlpha = 1;
    } },
    // the long blast drawn out of his mouth: waveforms travelling out, one after another
    { t: T_BLAST, d: T_GO - T_BLAST, pass: 'front', tag: 'waves', fn: (g, lt, C) => {
      const h = jnt(C, 'head', J);
      for (let i = 0; i < 4; i++) { const u = ((lt * 2.2 + i / 4) % 1); g.waveform({ x: h.x + C.m * (0.7 + u * 4.5), y: h.y + 0.12, z: h.z - 0.25 + 0.3 * hsh(C.seed, i, 1), len: 10 + 6 * u, amp: 3 - u, cyc: 4, ph: i, ang: C.m > 0 ? 0 : Math.PI, w: 1, col: P.core, alpha: 0.9 * (1 - u) }); }
    } },
  ],

  sounds: {
    // a gym: the hum of the lights, a far squeak
    'live.referee.gym': (s) => { s.osc('sine', 120, 120, 1.6, { gain: 0.02, attack: 0.3 }); s.osc('sine', 60, 60, 1.6, { gain: 0.03, attack: 0.3 }); s.osc('sine', 2300, 2600, 0.05, { gain: 0.012, at: 0.9 }); return 1.6; },
    // a pea whistle, short: two close tones beating, a fast flutter (the pea), breath
    'live.referee.tweet': (s) => { const a = s.osc('sine', 2820, 2840, 0.15, { gain: 0.07, attack: 0.006 }); s.osc('sine', 2890, 2905, 0.15, { gain: 0.05, attack: 0.006 }); s.trem(a, 34, 0.7); s.noise(0.15, { type: 'bandpass', f0: 2900, q: 3, gain: 0.03, attack: 0.006 }); return 0.17; },
    // the long blast: the same, held, a little rise into it
    'live.referee.blast': (s) => { const a = s.osc('sine', 2700, 2860, 0.62, { gain: 0.08, attack: 0.01, glide: 0.08 }); s.osc('sine', 2770, 2930, 0.62, { gain: 0.055, attack: 0.01, glide: 0.08 }); s.trem(a, 36, 0.75); const n = s.noise(0.62, { type: 'bandpass', f0: 2900, q: 3, gain: 0.03, attack: 0.01 }); s.trem(n, 36, 0.5); return 0.64; },
    // a signal snapped into place: the sleeve's whip and a dry tick
    'live.referee.snap': (s) => { s.noise(0.04, { type: 'bandpass', f0: 1500, f1: 900, q: 1.4, gain: 0.12, attack: 0.002 }); s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.12, at: 0.035, attack: 0.0004 }); return 0.06; },
    // a hard cut: a camera shutter
    'live.referee.cut': (s) => { s.noise(0.006, { type: 'highpass', f0: 5000, gain: 0.08, attack: 0.0003 }); s.noise(0.01, { type: 'bandpass', f0: 2400, q: 2, gain: 0.05, at: 0.03 }); return 0.05; },
    // THE STOP: the gym cut dead (a low thud, then a tone of the lights, nothing else)
    'live.referee.stop': (s) => { s.osc('sine', 90, 50, 0.2, { gain: 0.3 }); s.osc('sine', 120, 120, 0.42, { gain: 0.02, at: 0.05 }); return 0.46; },
    // a sole on the hardwood
    'live.referee.step': (s) => { s.noise(0.02, { type: 'bandpass', f0: 900, q: 1.2, gain: 0.08 }); s.osc('sine', 2500, 2900, 0.03, { gain: 0.01 }); return 0.04; },
    // the title: the scorer's table horn, short
    'live.referee.horn': (s) => { s.osc('square', 220, 220, 0.35, { gain: 0.03, lp: 1400, attack: 0.01 }); s.osc('square', 277, 277, 0.35, { gain: 0.025, lp: 1400, attack: 0.01 }); return 0.37; },
  },
};

export { whistle, stripeLine, P as LIVE_PAL };
