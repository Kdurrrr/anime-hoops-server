// CYBER's Awakening, "THE BIG LEAGUES", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). Nobody else is touched or drawn on; never a face, a screen of text or a drawn machine:
// the customised player himself, his own sprite split and torn, digital fragments, dark rows, a frame that skips.
//
// (q14) The idea: OVERCLOCK. His body runs on its own frame clock. The world freezes grey (Hyperthought); he moves in
// held frames - stepped, never eased - and the clock speeds up until the frame SKIPS: he is simply three feet further
// on, with nothing in between but torn rows of pixels. Not Genius's grid, hexagon or solved line: no geometry at all,
// only the signal - RGB split, scanline tears, dropped rows, packet loss, a rewind.
// The six phases (2.7 s, the Style's hold) - its own beat grid: boot ticks 0.10 / 0.17 / 0.26 / 0.33, the split 0.52,
// eight held frames 0.80 .. 1.42 (0.13 s apart down to 0.05: the clock rising), the skip 1.48, the rewind 2.26 .. 2.47
//   ESTABLISHMENT 0 - 0.52   pull out to 0.8 on him and the defender; the implants boot one limb at a time (strong
//                            elbow, weak elbow, the knees): each joint twitches on its tick and lights a digital chip
//   ANTICIPATION  0.52 - 0.8 THE SPLIT: the world drops to grey in one frame; his real sprite splits into cyan and
//                            magenta copies either side; the head snaps up to the defender; the camera zooms in five
//                            digital steps (held, not eased); rows of his body start to tear sideways
//   ESCALATION    0.8 - 1.46 THE STUTTER: a crossover combo played in held frames that come faster and faster; each
//                            frame leaves the last one behind (cyan / yellow); packets peel off his hands; the tears
//                            multiply; he drops into a sprinter's set
//   CLIMAX        1.48       THE SKIP: no motion - he is 3.2 ft on, in the finished dash; between the two places only
//                            torn rows of pixels; the camera drops two frames (it stays on the old spot, then jumps);
//                            one horizontal tear crosses the whole court at his chest; the old spot keeps a split ghost
//   AFTERMATH     1.5 - 2.26 he holds the finished pose in a frozen world; pixels drip down out of the old ghost; he
//                            looks back over his shoulder; the court tear heals row by row; the title
//   RETURN        2.26 - 2.7 a REWIND: four held frames carry him back to the spot, the zoom steps back out, colour
//                            returns
import { sat, lerp, hsh, qa } from '../../live/kit.js';

const P = { core: '#e8fcff', cyan: '#27f2ff', cyan2: '#119fb0', yellow: '#edff42', magenta: '#ff39b8', graphite: '#141923', steel: '#3a4a5c', ink: '#05070c', hot: '#e8fcff', mid: '#27f2ff', deep: '#119fb0', dark: '#141923' };
const HOLD = 'hold', H = HOLD, DUR = 2.7;
const BOOT = [0.10, 0.17, 0.26, 0.33], T_SPLIT = 0.52;
const FR = [0.80, 0.93, 1.05, 1.15, 1.24, 1.31, 1.37], T_SET = 1.42, T_SKIP = 1.48, T_LOOK = 1.9, T_HEAL = 1.6;
const REW = [2.26, 2.33, 2.40, 2.47], SKIP = [3.2, 0.3], T_BACK = T_SKIP + 0.05;   // T_SKIP..T_BACK: the dropped frame (black)
const SIG = [P.cyan, P.magenta, P.yellow];
const J = {}, S1 = {};
const pulse = (T) => { for (const f of FR) if (T >= f && T < f + 0.03) return 1; return T >= T_SKIP && T < T_SKIP + 0.05 ? 1 : 0; };
// the frame clock at T: how many held frames have passed (the tears and packets scale with it)
const clock = (T) => { let n = 0; for (const f of FR) if (T >= f) n++; return T >= T_SKIP ? 8 : n; };

// scanline tears across the real body: a dark row cut through him and the torn slice shown beside him (re-rolled at
// 15 Hz, seeded): n rows, the slice displaced up to amp ft
function tears(g, C, T, n, amp, a, sd) {
  const tick = Math.floor(T * 15);
  for (let i = 0; i < n; i++) {
    if (hsh(sd, tick, i) < 0.3) continue;
    const z = 0.5 + 5.4 * hsh(sd + 7, tick, i), sh = (hsh(sd + 13, tick, i) - 0.5) * 2 * amp, w = 0.75 + 0.4 * hsh(sd + 3, tick, i);
    g.lineW(C.hx - w, C.hy + 0.25, z, C.hx + w, C.hy + 0.25, z, P.ink, 1, a);
    g.digital({ x: C.hx + sh, y: C.hy + 0.25, z: z + 0.08, w: 10 + 8 * hsh(sd + 5, tick, i), h: hsh(sd + 9, tick, i) < 0.5 ? 1 : 2, lt: T, seed: sd + tick * 7 + i, cols: [i % 2 ? P.cyan : P.core, P.magenta, P.yellow], split: 1, alpha: a });
  }
}
// the court tear: one horizontal band across the whole frame at height z over the floor line y; it heals from both
// ends in steps (heal 0..1)
function courtTear(g, x, y, z, T, heal, a, sd) {
  const R = 16 * (1 - Math.floor(sat(heal) * 6) / 6); if (R <= 0.2 || a <= 0.02) return;
  g.lineW(x - R, y, z + 0.18, x + R, y, z + 0.18, P.cyan, 1, a);
  g.lineW(x - R, y, z, x + R, y, z, P.ink, 2, a * 0.9);
  g.lineW(x - R, y, z - 0.18, x + R, y, z - 0.18, P.magenta, 1, a * 0.8);
  const tick = Math.floor(T * 20);
  for (let i = 0; i < 7; i++) {
    const u = (hsh(sd, tick, i) - 0.5) * 2 * R;
    g.digital({ x: x + u, y, z: z + (hsh(sd + 1, tick, i) - 0.5) * 0.3, w: 6 + 14 * hsh(sd + 2, tick, i), h: 1, lt: T, seed: sd + i * 5 + tick, cols: SIG, split: 1, alpha: a });
  }
}

// (q14 signal) the held-frame tick: the signal re-rolls on the frame clock (slow in the boot, every frame in the
// stutter, slower again in the frozen aftermath) - stepped, never smooth
const tickAt = (T) => (T < FR[0] ? Math.floor(T * 8) : T < T_SKIP ? 100 + clock(T) * 3 + Math.floor(T * 14) % 3 : 200 + Math.floor(T * 10));
// (q14 signal) THE SIGNAL across the whole frame, behind him: dropped rows (black bands 1 - 3 px, the full width) and
// torn scan rows (a bright cyan row with a white core and its magenta copy a pixel under, a part of the width), around
// his height and out across the court; n of them, re-rolled on the frame tick (in grey: black on the lit floor, white
// on the dark)
function signalRows(g, C, T, n, a, sd) {
  if (a <= 0.02) return;
  const c = g.c, tick = tickAt(T), x0 = g.cam.x - g.W, W = g.W * 3, rk = Math.round;
  for (let i = 0; i < n; i++) {
    if (hsh(sd, tick, i) < 0.2) continue;
    const z = -3 + 13 * hsh(sd + 1, tick, i), y = rk(g.Y(C.hy + 0.2, z)), h = 1 + Math.floor(hsh(sd + 2, tick, i) * 3);
    if (i % 3 === 0) { c.globalAlpha = qa(0.85 * a); c.fillStyle = P.ink; c.fillRect(x0, y, W, h); continue; }
    const cx = g.X(C.hx) + (hsh(sd + 3, tick, i) - 0.5) * g.W * 1.2, L = rk(30 + 160 * hsh(sd + 4, tick, i)), x = rk(cx - L / 2), off = rk((hsh(sd + 5, tick, i) - 0.5) * 10);
    c.globalAlpha = qa(0.9 * a); c.fillStyle = P.magenta; c.fillRect(x + off, y + 1, L, 1);
    c.fillStyle = i % 3 === 1 ? P.cyan : P.yellow; c.fillRect(x, y, L, h > 1 ? 2 : 1);
    c.fillStyle = P.core; c.fillRect(x + rk(L * 0.3), y, rk(L * 0.35), 1);
  }
  c.globalAlpha = 1;
}
// (q14 signal) MACROBLOCKS: the picture breaking into compression blocks round his real body - squares on a 4 px grid
// (4, 8 or 12 px) at his edges (beside him, never over him): some dropped (black, a lit top edge), some displaced copies (solid cyan / magenta /
// yellow with a dark edge under them); n of them, re-rolled on the frame tick
function blocks(g, x, y, T, n, spread, a, sd) {
  if (a <= 0.02) return;
  const c = g.c, tick = tickAt(T), q = (v) => Math.round(v / 4) * 4;
  for (let i = 0; i < n; i++) {
    if (hsh(sd, tick, i) < 0.15) continue;
    const s = 4 * (1 + Math.floor(hsh(sd + 1, tick, i) * 3)), z = 0.3 + 6.2 * hsh(sd + 2, tick, i), dx = (i % 2 ? 1 : -1) * (0.75 + hsh(sd + 3, tick, i) * spread);
    const bx = q(g.X(x + dx)), by = q(g.Y(y + 0.3, z)), k = hsh(sd + 4, tick, i);
    c.globalAlpha = qa(a);
    if (k < 0.4) { c.fillStyle = P.ink; c.fillRect(bx, by, s, s); c.fillStyle = P.cyan; c.fillRect(bx, by, s, 1); }
    else { c.fillStyle = P.ink; c.fillRect(bx + 1, by + 1, s, s); c.fillStyle = SIG[i % 3]; c.fillRect(bx, by, s, s); if (s > 4) { c.fillStyle = P.core; c.fillRect(bx + 1, by + 1, s - 2, 1); } }
  }
  c.globalAlpha = 1;
}

const script = {
  id: 'cyber', name: 'cyber.bigLeagues', dur: DUR, tail: 1.6, pal: P,
  title: { t: 1.64, d: 0.75, text: 'THE BIG LEAGUES', scale: 2, y: 0.8, pal: ['#ffffff', P.cyan], bar: P.graphite },

  // ---------------------------------------------------------------- the body: held frames only (every key a HOLD)
  body: {
    face: [[0, 0.1], [T_SPLIT, 0.55, H], [FR[0], 0.5, H], [FR[1], 0.3, H], [FR[2], 0.6, H], [FR[3], 0.4, H], [FR[4], 0.55, H], [FR[5], 0.45, H], [FR[6], 0.5, H], [T_SET, 0.5, H], [T_SKIP, 0.45, H], [T_LOOK, 0.25, H], [2.1, 0.42, H], [REW[1], 0.3, H], [REW[3], 0.15, H], [DUR, 0.1, 'io']],
    turn: [[0, 0], [T_LOOK, -0.7, H], [2.1, 0, H], [DUR, 0]],
    crouch: [[0, 0.05], [BOOT[2], 0.14, H], [BOOT[2] + 0.03, 0.07, H], [BOOT[3], 0.15, H], [BOOT[3] + 0.03, 0.08, H], [T_SPLIT, 0.3, H], [0.66, 0.34, H],
      [FR[0], 0.45, H], [FR[1], 0.5, H], [FR[2], 0.2, H], [FR[3], 0.55, H], [FR[4], 0.6, H], [FR[5], 0.65, H], [FR[6], 0.7, H], [T_SET, 0.78, H], [T_SKIP, 0.42, H],
      [1.7, 0.46, H], [1.84, 0.42, H], [2.0, 0.44, H], [REW[0], 0.36, H], [REW[1], 0.3, H], [REW[2], 0.22, H], [REW[3], 0.12, H], [DUR, 0.05, 'io']],
    lr: [[0, 0], [FR[0], 0.45, H], [FR[1], -0.45, H], [FR[2], 0.1, H], [FR[3], 0.35, H], [FR[4], -0.35, H], [FR[5], 0.25, H], [FR[6], -0.15, H], [T_SET, 0, H], [T_SKIP, -0.1, H], [REW[3], 0, H], [DUR, 0]],
    lf: [[0, 0], [T_SPLIT, 0.1, H], [FR[2], 0.25, H], [FR[3], 0.1, H], [FR[5], 0.3, H], [FR[6], 0.4, H], [T_SET, 0.55, H], [T_SKIP, 0.35, H], [REW[1], 0.2, H], [REW[3], 0.05, H], [DUR, 0, 'io']],
    hip: [[0, 0], [FR[0], 0.3, H], [FR[1], -0.3, H], [FR[2], 0.15, H], [FR[3], 0.4, H], [FR[4], -0.3, H], [FR[5], 0.2, H], [FR[6], -0.1, H], [T_SET, 0, H], [T_SKIP, 0.35, H], [REW[2], 0.1, H], [REW[3], 0, H], [DUR, 0]], hipLag: 0.04, hipFollow: 1,
    nod: [[0, 0.25], [T_SPLIT, -0.08, H], [FR[2], 0.05, H], [T_SET, 0.2, H], [T_SKIP, 0, H], [T_LOOK, -0.05, H], [REW[3], 0.1, H], [DUR, 0.05, 'io']],
    wide: [[0, 0.1], [T_SPLIT, 0.25, H], [FR[0], 0.5, H], [FR[2], 0.3, H], [FR[3], 0.55, H], [FR[5], 0.6, H], [T_SET, 0.65, H], [T_SKIP, 0.7, H], [REW[1], 0.5, H], [REW[3], 0.25, H], [DUR, 0.1, 'io']],
    slide: [[0, [0, 0]], [T_SKIP, SKIP, H], [REW[0], [2.4, 0.22], H], [REW[1], [1.6, 0.15], H], [REW[2], [0.8, 0.07], H], [REW[3], [0, 0], H], [DUR, [0, 0]]],
    // the hands: the boot twitches (one elbow, then the other), a guard, the combo, the set (strong arm back), the
    // finished dash (strong arm through), the rewind
    hS: [[0, [0.1, 0.6, -1.6]], [BOOT[0], [0.3, 0.85, -1.25], H], [BOOT[0] + 0.04, [0.15, 0.65, -1.5], H], [T_SPLIT, [0.55, 0.45, -0.5], H], [0.66, [0.6, 0.4, -0.4], H],
      [FR[0], [0.7, 0.2, -1.0], H], [FR[1], [0.2, 0.9, -0.8], H], [FR[2], [0.85, 0.4, -0.2], H], [FR[3], [0.6, 0.1, -1.1], H], [FR[4], [0.2, 0.85, -0.9], H], [FR[5], [0.75, 0.3, -0.9], H], [FR[6], [0.3, 0.8, -1.0], H],
      [T_SET, [-0.45, 0.5, -1.2], H], [T_SKIP, [0.95, 0.3, -0.35], H], [1.84, [0.9, 0.32, -0.45], H],
      [REW[1], [0.6, 0.5, -0.8], H], [REW[2], [0.35, 0.6, -1.2], H], [REW[3], [0.15, 0.62, -1.5], H], [DUR, [0.1, 0.6, -1.6], 'io']],
    hW: [[0, [0.1, 0.6, -1.6]], [BOOT[1], [0.3, 0.85, -1.25], H], [BOOT[1] + 0.04, [0.15, 0.65, -1.5], H], [T_SPLIT, [0.45, 0.5, -0.6], H],
      [FR[0], [0.2, 0.9, -0.8], H], [FR[1], [0.7, 0.2, -1.0], H], [FR[2], [0.4, 0.6, -0.9], H], [FR[3], [0.2, 0.85, -0.9], H], [FR[4], [0.6, 0.1, -1.1], H], [FR[5], [0.3, 0.8, -1.0], H], [FR[6], [0.75, 0.3, -0.9], H],
      [T_SET, [0.9, 0.3, -0.6], H], [T_SKIP, [-0.5, 0.6, -1.1], H], [REW[1], [-0.2, 0.6, -1.3], H], [REW[2], [0, 0.62, -1.5], H], [REW[3], [0.1, 0.6, -1.6], H], [DUR, [0.1, 0.6, -1.6]]],
    pS: [[0, 0]], pW: [[0, 0]],
    fS: [[0, [0.05, 0.45, 0]], [T_SPLIT, [0.15, 0.55, 0], H], [FR[0], [0.3, 0.7, 0], H], [FR[1], [-0.1, 0.5, 0], H], [FR[2], [0.2, 0.6, 0], H], [FR[3], [0.35, 0.75, 0], H], [FR[4], [-0.15, 0.55, 0], H], [FR[5], [0.3, 0.7, 0], H], [FR[6], [0.1, 0.6, 0], H],
      [T_SET, [-0.5, 0.55, 0], H], [T_SKIP, [0.75, 0.5, 0], H], [REW[2], [0.3, 0.5, 0], H], [REW[3], [0.05, 0.45, 0], H], [DUR, [0.05, 0.45, 0]]],
    fW: [[0, [-0.05, 0.45, 0]], [T_SPLIT, [-0.1, 0.55, 0], H], [FR[0], [-0.1, 0.5, 0], H], [FR[1], [0.3, 0.7, 0], H], [FR[2], [-0.2, 0.55, 0], H], [FR[3], [-0.15, 0.55, 0], H], [FR[4], [0.35, 0.75, 0], H], [FR[5], [-0.1, 0.55, 0], H], [FR[6], [0.3, 0.65, 0], H],
      [T_SET, [0.45, 0.5, 0], H], [T_SKIP, [-0.6, 0.55, 0], H], [REW[2], [-0.3, 0.5, 0], H], [REW[3], [-0.05, 0.45, 0], H], [DUR, [-0.05, 0.45, 0]]],
    fSon: [[0, 0], [0.2, 1], [2.5, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.5, 1], [DUR, 0]],
    hair: 0.4,
  },
  plants: [{ t: T_SKIP, foot: 'S' }, { t: T_SKIP + 0.02, foot: 'W' }, { t: REW[3], foot: 'S' }],

  // ---------------------------------------------------------------- the camera: a digital zoom (held steps), never a roll;
  // on the skip it drops two frames (it stays on the old spot, then jumps to him)
  lens: {
    follow: 0.4,
    z: [[0, 1], [0.42, 0.8, 'crit'], [0.5, 0.8], [T_SPLIT, 0.96, H], [0.58, 1.1, H], [0.64, 1.24, H], [0.7, 1.38, H], [0.76, 1.5, H], [T_SET, 1.66, 'push'],
      [T_SKIP, 1.3, H], [T_BACK + 0.06, 1.42, H], [1.66, 1.56, 'crit'], [1.72, 1.56], [2.0, 1.12, 'crit'], [2.22, 1.12], [REW[0], 1.2, H], [REW[1], 1.12, H], [REW[2], 1.06, H], [REW[3], 1.0, H], [DUR, 1]],
    target: [[0, 'hero'], [0.42, 'pair:defender', 'crit'], [0.5, 'pair:defender'], [T_SPLIT, 'hero', H], [T_SKIP - 0.01, 'hero'], [T_SKIP, 'spot', H], [T_BACK + 0.06, 'hero', H], [1.72, 'hero'], [2.0, 'pair:defender', 'crit'], [2.22, 'pair:defender'], [2.42, 'hero', 'crit'], [2.64, 'hero']],
    ox: [[0, 0], [0.86, 0.012, H], [0.9, 0, H], [1.1, -0.01, H], [1.13, 0, H], [T_BACK, 0.03, H], [T_BACK + 0.03, -0.02, H], [T_BACK + 0.06, 0, H], [DUR, 0]],
    oy: [[0, 0], [DUR, 0]],
    roll: [[0, 0], [DUR, 0]],
    fz: [[0, 3.2], [T_SPLIT, 3.4, H], [T_SET, 2.6, 'io'], [T_SKIP, 3.0, H], [DUR, 3.2]],
  },
  // no rumble: one hard sideways impulse on the skip, small ones on two frames and on the rewind
  shake: [],
  kick: [{ t: FR[2], amp: 0.8, dir: 'side', f: 18 }, { t: FR[5], amp: 0.8, dir: 'side', f: 18 }, { t: T_BACK, amp: 5, dir: 'side', f: 16, damp: 0.6 }, ...REW.slice(1).map((t) => ({ t, amp: 0.6, dir: 'side', f: 20 }))],

  // ---------------------------------------------------------------- light: the world frozen grey in one frame, a cold wash
  stage: {
    col: '#02050b',
    dark: [[0, 0], [0.42, 0.3, 'out'], [0.5, 0.3], [T_SPLIT, 0.8, H], [T_SKIP - 0.01, 0.84], [T_SKIP, 1, H], [T_BACK, 0.9, H], [1.62, 0.84], [2.2, 0.72], [2.66, 0, 'io']],
    pool: [[0, 90], [T_SPLIT, 40, H], [T_SET, 30], [T_SKIP, 0, H], [T_BACK, 52, H], [2.2, 56], [2.66, 90]],
    // the dropped frame: he is not drawn for three frames
    heroA: [[0, 1], [T_SKIP, 0, H], [T_BACK, 1, H], [DUR, 1]],
    mono: [[0, 0], [0.42, 0.2], [T_SPLIT, 1, H], [2.2, 0.9], [2.66, 0, 'io']],
    wash: { col: '#06222e', a: [[0, 0], [T_SPLIT, 0.18, H], [2.2, 0.15], [2.66, 0, 'io']] },
    bars: [[0, 0], [T_SPLIT, 0.04, H], [0.64, 0.08, H], [0.76, 0.11, H], [REW[2], 0.11], [REW[2], 0.05, H], [REW[3] + 0.1, 0, H], [DUR, 0]],
    rimCol: P.cyan, rim: [[0, 0], [BOOT[0], 0.3, H], [T_SPLIT, 0.7, H], [T_SET, 0.8], [T_SKIP, 0, H], [T_BACK, 1, H], [2.2, 0.5], [2.66, 0]],
    floorCol: P.cyan2, floor: [[0, 0], [T_SPLIT, 0.15, H], [T_SKIP, 0.4, H], [2.2, 0.15], [DUR, 0]],
    floorR: [[0, 3], [T_SKIP, 6, H], [DUR, 3]],
    vignCol: '#000307', vign: [[0, 0], [T_SPLIT, 0.55, H], [2.4, 0.55], [2.66, 0, 'io']],
  },
  // the live outline: low, fast and stepped (a signal, not a flame)
  aura: {
    k: [[0, 0], [T_SPLIT, 0.3, H], [FR[0], 0.45, H], [FR[2], 0.6, H], [FR[4], 0.75, H], [T_SKIP, 0, H], [T_BACK, 1.1, H], [1.8, 0.6], [2.66, 0, 'io']],
    h: 4, amp: 0.25, speed: 7, side: 1, w: 1, alpha: 0.55, cols: [P.core, P.cyan, P.cyan2, P.steel, P.ink],
  },
  // no flash, no impact frame, no radial lines: the climax is a frame that is missing
  lines: [],
  plant: {
    sfx: 'live.cyber.step', v: 0.5,
    fx: [{ d: 0.32, pass: 'ground', tag: 'sparks', fn: (g, lt, C, it) => { const a = 1 - Math.floor(sat(lt / 0.32) * 4) / 4; for (let k = 0; k < 2; k++) g.digital({ x: it.x + (k ? 0.5 : -0.4), y: it.y + 0.1, z: 0.04, w: k ? 6 : 9, h: 1, lt, seed: C.seed + it.plant.i * 7 + k, cols: SIG, split: 1, alpha: a }); } }],
  },

  cues: [
    { t: 0.02, sfx: 'live.cyber.boot', v: 0.6 },
    ...BOOT.map((t, i) => ({ t, sfx: 'live.cyber.implant', v: 0.6, pitch: 1 + i * 0.09 })),
    // THE SPLIT: his own sprite, cyan one side, magenta the other (and again, swapped, a frame later)
    { t: T_SPLIT, sfx: 'live.cyber.split', v: 0.85 },
    { t: T_SPLIT, ghost: { col: P.cyan, tint: 0.85, life: 0.16, alpha: 0.6, hold: 0.06, dx: -0.35 }, at: T_SPLIT },
    { t: T_SPLIT, ghost: { col: P.magenta, tint: 0.85, life: 0.16, alpha: 0.55, hold: 0.06, dx: 0.35 }, at: T_SPLIT },
    { t: 0.64, ghost: { col: P.magenta, tint: 0.85, life: 0.1, alpha: 0.45, dx: -0.22 }, at: 0.64 },
    { t: 0.64, ghost: { col: P.cyan, tint: 0.85, life: 0.1, alpha: 0.45, dx: 0.22 }, at: 0.64 },
    { t: FR[0] - 0.04, sfx: 'live.cyber.overclock', v: 0.7 },
    // THE STUTTER: each held frame leaves the one before it behind
    ...FR.map((t, i) => ({ t: t + 0.004, ghost: { col: i % 2 ? P.yellow : P.cyan, tint: 0.72, life: 0.3, alpha: 0.45, hold: 0.04 }, at: t - 0.004 })),
    ...FR.map((t, i) => ({ t, sfx: 'live.cyber.frame', v: 0.5 + i * 0.04, pitch: 1 + i * 0.07 })),
    { t: T_SET, sfx: 'live.cyber.frame', v: 0.8, pitch: 1.6 },
    // THE SKIP: the old spot keeps a split copy; three faint in-between frames that never happened
    { t: T_BACK - 0.13, sfx: 'live.cyber.skip', v: 1 },
    { t: T_BACK, ghost: { col: P.cyan, tint: 0.9, life: 0.75, alpha: 0.6, hold: 0.32, dx: -0.42 }, at: T_SKIP - 0.01 },
    { t: T_BACK, ghost: { col: P.magenta, tint: 0.9, life: 0.75, alpha: 0.55, hold: 0.32, dx: 0.42 }, at: T_SKIP - 0.01 },
    { t: 2.0, sfx: 'live.cyber.heal', v: 0.5 },
    // THE REWIND: four held frames back, each leaving a faint copy
    { t: REW[0] - 0.02, sfx: 'live.cyber.rewind', v: 0.7 },
    ...REW.map((t, i) => ({ t: t + 0.004, ghost: { col: i % 2 ? P.magenta : P.cyan, tint: 0.8, life: 0.18, alpha: 0.35 }, at: t - 0.004 })),
  ],

  fx: [
    // -- (q14 signal) the signal carries the frame: the rows across the whole court, from the boot (a few) through the
    // stutter (more on every held frame) to the frozen aftermath (a few), gone in the rewind
    { t: BOOT[0], d: REW[1] - BOOT[0], pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const T = BOOT[0] + lt, n = T < T_SPLIT ? 3 : T < T_SKIP ? 6 + 2 * clock(T) : T < T_BACK + 0.12 ? 26 : 8;
      signalRows(g, C, T, n, T > REW[0] ? 1 - sat((T - REW[0]) / 0.07) : 1, C.seed + 501);
    } },
    // the macroblocks at his edges: from the split, growing with the frame clock; on the skip, a cloud of them between
    // the two places; a few hang on the old spot through the aftermath
    { t: T_SPLIT, d: REW[1] - T_SPLIT, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const T = T_SPLIT + lt;
      if (T < T_SKIP) blocks(g, C.hx, C.hy, T, 4 + 2 * clock(T), 1.7, 1, C.seed + 511);
      else if (T < T_BACK + 0.2) blocks(g, (C.x + C.hx) / 2, (C.y + C.hy) / 2, T, 26, 1.2 + Math.abs(C.hx - C.x) * 0.6, 1, C.seed + 513);
      else blocks(g, C.x, C.y, T, 6, 1.3, T > REW[0] ? 0.6 : 0.85, C.seed + 517);
    } },
    // -- ESTABLISHMENT: the implants boot at the real joints (strong elbow, weak elbow, the knees): a chip that blinks
    // on with its tick and stays lit, flaring on every held frame
    ...['elbowS', 'elbowW', 'kneeS', 'kneeW'].map((nm, i) => ({ t: BOOT[i], d: REW[3] - BOOT[i], pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const j = C.joint ? C.joint(nm, J) : { x: C.hx, y: C.hy, z: i < 2 ? 3.8 : 1.6 }, T = BOOT[i] + lt, on = lt < 0.12 ? (Math.floor(lt / 0.03) % 2 ? 0.4 : 1) : 0.55 + 0.45 * pulse(T);
      const a = on * (T > REW[0] ? 1 - Math.floor(sat((T - REW[0]) / 0.21) * 3) / 3 : 1);
      g.digital({ x: j.x, y: j.y + 0.1, z: j.z, w: 5, h: 3, lt: T, seed: C.seed + i * 11, cols: [lt < 0.06 ? P.core : P.cyan, P.magenta, P.yellow], split: 1, alpha: a });
      if (lt < 0.12) { const L = 1.1 * (1 - lt / 0.12); g.lineW(j.x - 0.3 - L, j.y + 0.1, j.z, j.x - 0.3, j.y + 0.1, j.z, P.cyan, 1, 1); g.lineW(j.x + 0.3, j.y + 0.1, j.z, j.x + 0.3 + L, j.y + 0.1, j.z, P.magenta, 1, 1); }
    } })),
    // -- ANTICIPATION / ESCALATION: scanline tears through the real body, more of them as the clock rises
    { t: T_SPLIT, d: T_SKIP - T_SPLIT, pass: 'front', tag: 'energy', fn: (g, lt, C) => { const T = T_SPLIT + lt, n = 1 + clock(T); tears(g, C, T, n, 0.35 + 0.08 * clock(T), 0.85, C.seed + 101); } },
    // packet loss: digital fragments peeling backward off the real hands during the stutter
    { t: FR[0], d: T_SKIP - FR[0] + 0.3, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      if (lt > T_SKIP - FR[0]) return;
      for (const nm of ['handS', 'handW']) g.parts({ anchor: { who: C.who, joint: 'hand', side: nm === 'handS' ? C.s : -C.s }, lt, n: 7, seed: C.seed + (nm === 'handS' ? 31 : 37), loop: 0.36, shape: 'digi', r: [0, 0.2], speed: [0.6, 1.8], up: [-0.2, 0.3], drag: 1, grav: 0, life: [0.22, 0.36], size: [1.5, 2.5], alphaC: [1, 1, 0.5, 0], cols: [P.cyan, P.core, P.yellow], core: P.magenta, dark: P.yellow, split: true });
    } },
    // -- CLIMAX: the rows between the two places (each row of his body dragged across the gap, dropping out in steps)
    { t: T_BACK, d: 0.26, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const dx = C.hx - C.x, dy = C.hy - C.y, L = Math.hypot(dx, dy); if (L < 0.5) return;
      for (let k = 0; k < 8; k++) {
        if (hsh(C.seed + 41, k) < sat(lt / 0.24)) continue;
        const z = 0.5 + k * 0.72, u = 0.5 + (hsh(C.seed + 43, k, Math.floor(lt * 30)) - 0.5) * 0.3;
        g.digital({ x: C.x + dx * u, y: C.y + dy * u + 0.2, z, w: L * 8 * (0.6 + 0.4 * hsh(C.seed + 45, k)), h: k % 3 ? 2 : 3, lt, seed: C.seed + k * 3, cols: [SIG[k % 3], P.magenta, P.cyan], split: 1, alpha: 1 });
      }
    } },
    // the dropped frame itself: black, and only signal - four full-width tear bands re-rolled every frame
    { t: T_SKIP, d: T_BACK - T_SKIP, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const T = T_SKIP + lt, tick = Math.floor(T * 60);
      for (let i = 0; i < 5; i++) courtTear(g, (C.x + C.hx) / 2 + (hsh(C.seed + 91, tick, i) - 0.5) * 3, C.y + (i - 2) * 3.2 + (hsh(C.seed + 93, tick, i) - 0.5) * 1.2, i === 2 ? 3.3 : 1.5, T, 0, 1, C.seed + 95 + i * 13 + tick);
    } },
    // one tear across the whole court at his chest height; it heals from the ends in steps
    { t: T_SKIP, d: 0.75, pass: 'front', tag: 'light', fn: (g, lt, C) => courtTear(g, C.x + (C.hx - C.x) * 0.5, C.y + 0.4, 3.3, T_SKIP + lt, (lt - (T_HEAL - T_SKIP)) / 0.5, lt < 0.04 ? 1 : 0.85, C.seed + 77) },
    // the body itself tears hard for the first frames at the new place
    { t: T_BACK, d: 0.16, pass: 'front', tag: 'energy', fn: (g, lt, C) => tears(g, C, T_BACK + lt, 6, 0.9, 0.9, C.seed + 131) },
    // -- AFTERMATH: pixels drip down out of the old split copy (columns that fall in held steps and pool on the floor)
    { t: T_BACK + 0.04, d: 0.75, pass: 'back', tag: 'sparks', fn: (g, lt, C) => {
      const q = Math.floor(lt * 20) / 20;
      for (let i = 0; i < 13; i++) {
        const t0 = hsh(C.seed + 61, i) * 0.3; if (q < t0) continue;
        const x = C.x + (i - 6) * 0.15, z0 = 1.2 + 4.4 * hsh(C.seed + 63, i), len = 1 + 1.5 * hsh(C.seed + 65, i), z = z0 - (q - t0) * (5 + 4 * hsh(C.seed + 67, i));
        const a = 0.9 * (1 - sat((lt - 0.5) / 0.25));
        if (z > 0) g.lineW(x, C.y + 0.15, z, x, C.y + 0.15, Math.min(z0, z + len), SIG[i % 3], 1, a);
        else g.lineW(x - 0.12, C.y + 0.15, 0.02, x + 0.12, C.y + 0.15, 0.02, SIG[i % 3], 1, a);
      }
    } },
    // the finished pose breathes in held frames: two small tears a second on him while the world stays frozen
    { t: T_SKIP + 0.16, d: REW[0] - T_SKIP - 0.16, pass: 'front', tag: 'energy', fn: (g, lt, C) => tears(g, C, T_SKIP + lt, 2, 0.3, 0.6, C.seed + 151) },
    // -- RETURN: the rewind - each held step back shows a short row smear toward the spot
    ...REW.slice(0, 3).map((t, i) => ({ t, d: 0.07, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      for (let k = 0; k < 3; k++) g.digital({ x: C.hx - (C.m || 1) * 0.4, y: C.hy + 0.2, z: 1 + k * 1.8, w: 10, h: 1, lt, seed: C.seed + i * 9 + k, cols: [k === 1 ? P.magenta : P.cyan, P.magenta, P.yellow], split: 1, alpha: 0.7 * (1 - lt / 0.07) });
    } })),
  ],

  // the sounds (synthesized here, original): square chirps, a frame-clock tick that speeds up, a buffer stutter, a
  // tape stop - bit-crushed and digital, never a pure tone (Genius) and never a voice
  sounds: {
    // boot: a low square hum stepping up in three steps, a data chirp on top
    'live.cyber.boot': (s) => { for (let i = 0; i < 3; i++) s.osc('square', 55 * (1 + i * 0.5), 55 * (1 + i * 0.5), 0.12, { gain: 0.03, lp: 600, at: i * 0.12 }); s.arp([2637, 1760, 3136, 2093], 0.018, { type: 'square', gain: 0.012 }); return 0.38; },
    // an implant: two square tones a fourth apart, clipped short (a modem chirp), a tiny noise tick
    'live.cyber.implant': (s) => { s.osc('square', 1318, 1318, 0.018, { gain: 0.03, lp: 5000 }); s.osc('square', 1760, 1760, 0.018, { gain: 0.03, lp: 5000, at: 0.02 }); s.noise(0.008, { type: 'highpass', f0: 6000, gain: 0.08 }); return 0.05; },
    // the split: a detuned saw stab, highpassed, and a burst of hiss (the signal tearing)
    'live.cyber.split': (s) => { s.osc('sawtooth', 220, 216, 0.16, { gain: 0.05, hp: 400, lp: 4000 }); s.osc('sawtooth', 222, 226, 0.16, { gain: 0.05, hp: 400, lp: 4000 }); s.noise(0.06, { type: 'highpass', f0: 3000, gain: 0.12 }); s.osc('sine', 60, 60, 0.12, { gain: 0.1 }); return 0.2; },
    // the overclock: a square climbing in steps under the frames
    'live.cyber.overclock': (s) => { for (let i = 0; i < 8; i++) s.osc('square', 110 * Math.pow(1.22, i), 110 * Math.pow(1.22, i), 0.06, { gain: 0.018, lp: 1600, at: i * 0.075 }); s.crackle(0.6, { rate: 40, gain: 0.05, f0: 5000 }); return 0.62; },
    // a held frame: a dry band-passed click with a sub tick
    'live.cyber.frame': (s) => { s.noise(0.012, { type: 'bandpass', f0: 2400, q: 3, gain: 0.25 }); s.osc('square', 90, 90, 0.02, { gain: 0.05, lp: 400 }); return 0.03; },
    // the skip: a buffer stutter (one blip repeated faster), a tape stop, a short sub - nothing rings
    'live.cyber.skip': (s) => {
      for (let i = 0; i < 6; i++) s.osc('square', 880, 880, 0.012, { gain: 0.05, lp: 3200, at: i * 0.022 });
      s.noise(0.012, { type: 'highpass', f0: 4000, gain: 0.3, at: 0.13 });
      s.osc('sawtooth', 420, 36, 0.3, { gain: 0.07, lp: 1400, at: 0.13 });
      s.osc('sine', 72, 30, 0.32, { gain: 0.32, at: 0.13 });
      return 0.48;
    },
    // the heal: a descending square arpeggio, row by row
    'live.cyber.heal': (s) => { s.arp([1568, 1319, 1047, 880, 659, 523], 0.04, { type: 'square', gain: 0.016 }); s.noise(0.24, { type: 'highpass', f0: 6000, f1: 2000, gain: 0.03 }); return 0.28; },
    // the rewind: a reversed whoosh and four stepped ticks rising
    'live.cyber.rewind': (s) => { s.sweep(500, 3800, 0.22, { gain: 0.05, q: 4 }); for (let i = 0; i < 4; i++) s.osc('square', 660 + i * 220, 660 + i * 220, 0.015, { gain: 0.03, lp: 4000, at: 0.04 + i * 0.07 }); return 0.32; },
    // a foot down: a soft digital knock
    'live.cyber.step': (s) => { s.osc('square', 140, 70, 0.04, { gain: 0.05, lp: 700 }); s.noise(0.01, { type: 'highpass', f0: 5000, gain: 0.06 }); return 0.05; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Hyperthought / Try Me / Mine, a3;
// registered by fx.js). Cyber's language: the signal - torn rows, chips, RGB split copies, frames that skip. Never a ring,
// shards and a glint. The start tears the rows round him; a step drops a chip at his feet; a hit tears the court across
// the spot; the finish is SIGNAL LOST: a stack of torn rows where the body-height column stood at the spot, collapsing
// downward row by row into the floor, a court tear through it, pixels dripping out; a blink leaves the rows he crossed.
export function ULT_KIT() {
  const stack = (g, x, y, z0, T, rows, a, sd) => { const tick = Math.floor(T * 20); for (let k = 0; k < rows; k++) { const sh = (hsh(sd, tick, k) - 0.5) * 1.2; g.digital({ x: x + sh, y, z: z0 + k * 0.7, w: 8 + 14 * hsh(sd + 3, k, tick), h: k % 2 ? 1 : 2, lt: T, seed: sd + k * 7 + tick, cols: [SIG[k % 3], P.magenta, P.cyan], split: 1, alpha: a }); } };
  return {
    impactFrames: false,
    stage: { dark: 0.45, pool: 44, rim: 0.7, rimCol: P.cyan, floor: 0.12, floorCol: P.cyan2 },
    trail: { col: P.cyan, tint: 0.8, life: 0.12, alpha: 0.4, step: 1.8 },
    // ambient: a chip blinking at each real hand (the implants)
    fx: [{ t: 0, pass: 'front', tag: 'energy', fn: (g, lt, C) => { if (C.env < 0.05) return; for (const sd of [1, -1]) { const h = g.jointAt(C.who, 'hand', sd * (C.s || 1)); if (h) g.digital({ x: h.x, y: h.y, z: h.z, w: 3, h: 2, lt, seed: C.seed + (sd > 0 ? 3 : 5), cols: SIG, split: 1, alpha: C.env * (Math.floor(lt * 6) % 3 ? 0.9 : 0.35) }); } } }],
    start: () => [
      { t: 0, d: 0.32, pass: 'front', tag: 'energy', fn: (g, lt, C) => tears(g, C, lt, 5, 0.6, 0.9 * (1 - Math.floor(sat(lt / 0.32) * 4) / 4), C.seed + 7) },
      { t: 0, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C, b) => courtTear(g, b.x, b.y + 0.4, 3.3, lt, (lt - 0.12) / 0.28, 0.85, C.seed + 9) },
    ],
    step: () => [{ t: 0, d: 0.25, pass: 'ground', tag: 'sparks', fn: (g, lt, C, b) => g.digital({ x: b.x, y: b.y + 0.1, z: 0.04, w: 8, h: 1, lt, seed: C.seed + 13, cols: SIG, split: 1, alpha: 1 - Math.floor(sat(lt / 0.25) * 4) / 4 }) }],
    hit: () => [{ t: 0, d: 0.3, pass: 'front', tag: 'light', fn: (g, lt, C, b) => { const R = 3.2 * (1 - Math.floor(sat(lt / 0.3) * 4) / 4); const z = (b.z || 0) + 3.2; g.lineW(b.x - R, b.y + 0.3, z, b.x + R, b.y + 0.3, z, P.ink, 2, 0.9); g.lineW(b.x - R, b.y + 0.3, z + 0.2, b.x + R, b.y + 0.3, z + 0.2, P.cyan, 1, 0.9); g.digital({ x: b.x + (hsh(C.seed, Math.floor(lt * 20)) - 0.5) * R, y: b.y + 0.3, z, w: 12, h: 2, lt, seed: C.seed + 17, cols: SIG, split: 1, alpha: 0.9 }); } }],
    finish: () => [
      // SIGNAL LOST: the column of torn rows at the spot, collapsing into the floor in held steps
      { t: 0, d: 0.9, pass: 'split', tag: 'energy', fn: (g, lt, C, b) => { const rows = 9 - Math.floor(sat((lt - 0.12) / 0.6) * 9); if (rows > 0) stack(g, b.x, b.y + 0.2, (b.z || 0) + 0.3, lt, rows, 0.95, C.seed + 21); } },
      { t: 0, d: 0.7, pass: 'front', tag: 'light', fn: (g, lt, C, b) => courtTear(g, b.x, b.y + 0.4, 2.2, lt, (lt - 0.2) / 0.5, lt < 0.05 ? 1 : 0.85, C.seed + 23) },
      // what is left: pixels on the floor round the spot, flickering out
      { t: 0.2, d: 0.9, pass: 'ground', tag: 'sparks', fn: (g, lt, C, b) => { for (let i = 0; i < 8; i++) { if (hsh(C.seed + 25, i) < sat(lt / 0.9)) continue; const a0 = hsh(C.seed + 27, i) * Math.PI * 2, r = 0.6 + 1.6 * hsh(C.seed + 29, i); g.digital({ x: b.x + Math.cos(a0) * r, y: b.y + Math.sin(a0) * r * 0.7, z: 0.03, w: 4 + 6 * hsh(C.seed + 31, i), h: 1, lt, seed: C.seed + i, cols: SIG, split: 1, alpha: 0.9 }); } } },
    ],
    // a blink: the rows he crossed, dragged along the path
    dash: () => [{ t: 0, d: 0.24, pass: 'back', tag: 'energy', fn: (g, lt, C, b) => { const L = Math.hypot(b.x1 - b.x, b.y1 - b.y); for (let k = 0; k < 5; k++) { if (hsh(C.seed + 33, k) < sat(lt / 0.22)) continue; g.digital({ x: lerp(b.x, b.x1, 0.5), y: lerp(b.y, b.y1, 0.5) + 0.2, z: 0.6 + k * 1.1, w: L * 8 * 0.8, h: 1, lt, seed: C.seed + k, cols: [SIG[k % 3], P.magenta, P.cyan], split: 1, alpha: 0.85 }); } } }],
  };
}

export default script;
