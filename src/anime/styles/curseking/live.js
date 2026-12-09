// CURSE KING's Awakening, "THE STRONGEST IN HISTORY", as a live cinematic with the real player, and his live ultimate
// overlay. Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Nothing in src/anime/live is edited. Presentation only: no body, ball or score is touched.
//
// (q14) The idea: THE DOMAIN, THEN THE CUT. One drop falls from his outstretched hand and the court floods black-red
// from where it lands; he settles back, unbothered, and the space round him starts to be CUT - each flick of a hand
// is a thin curved slash; a held breath with the arms crossed; then one cleave rips the frame in an X.
// Reference (quality/research/curseking.md, OBSERVED 04:26-04:42): black, a single water-drop splash, red veins, red
// diagonal slashes, white slash streaks; the domain tints the whole map blood-red/black (05:07-05:27). Adapted: no
// shrine, mouth, horns or bones are drawn (request 11); the real player, the drop, the flood, the crescents.
// The six phases (2.8 s, the Style's hold):
//   ESTABLISHMENT 0 - 0.55   wide on him and the defender (z 0.78), the light still up; he lifts his strong hand out,
//                            palm down; a drop forms under it and falls
//   ANTICIPATION  0.55 - 1.15 the splash (a cold white ring, the one cool colour in the piece) and the flood: the court
//                            turns black-red outward from it; he settles back into a slouched wide stance, chin up; a
//                            low creeping push in
//   ESCALATION    1.15 - 1.85 three flicks of the hands, each a curved slash round him (layered, sharp, gone in 0.25 s),
//                            a step forward (its plant cuts the floor), the camera rolls against each cut
//   CLIMAX        2.0        a still held beat (arms crossed, grey world) and THE CLEAVE: the arms rip apart and the
//                            PICTURE IS CUT - the frame sliced along a giant X through him and its four pieces knocked
//                            apart on the domain's black-red void, then sliding back; scars racing out across the floor
//   AFTERMATH     2.05 - 2.5 the scars burn and fade, ash falls, the title; the frame opens on the defender
//   RETURN        2.5 - 2.8  the flood drains back to the drop's ring; camera, light and body home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, lerp } from '../../live/kit.js';
import { AWAKEN, PALETTE as K } from './config.js';

const P = { core: K.pale, hot: '#FFFFFF', mid: K.main, deep: K.burgundy, gold: K.ember, pink: K.crimson, pinkLo: '#22040A', ink: K.black, dark: '#120406', bright: K.ember, water: '#D8F4FF', waterLo: '#6FA8C8', blood: '#3A0410' };
const DUR = AWAKEN.hold;                      // 2.8
const T_FORM = 0.3, T_SPLASH = 0.55, T_SETTLE = 1.0, T_CUT1 = 1.2, T_CUT2 = 1.42, T_CUT3 = 1.64, T_HOLD = 1.82, T_CLEAVE = 2.0, T_DRAIN = 2.42;
const J = {};
const rnd = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// the drop lands a little in front of him, on his strong side (under the hand)
const dropAt = (C) => C.R.dp || (C.R.dp = { x: C.x + (C.m || 1) * 1.1, y: C.y + 0.5 });
const handAt = (C, name) => (C.joint ? C.joint(name, J) : { x: C.hx + (C.m || 1) * 0.8, y: C.hy, z: 4.4 });

// a CRESCENT CUT in screen pixels: an arc of radius R px round (X, Y), turned `rot`, spanning `span` rad. It is drawn
// from its head: `u` (0..1) of it exists, the tail eats it from behind after `v` (0..1). A pale inner edge over a red
// body, 2 px in the middle and 1 px at the tips.
function crescent(g, X, Y, R, rot, span, sq, u, v, a, cols = [P.core, P.mid, P.pink]) {
  if (a <= 0 || u <= v) return;
  const c = g.c, n = Math.max(8, Math.round(R * span * 0.9));
  c.globalAlpha = a;
  for (let i = Math.floor(v * n); i <= Math.floor(u * n); i++) {
    const k = i / n, th = rot + (k - 0.5) * span, mid = Math.sin(k * Math.PI), co = Math.cos(th), si = Math.sin(th);
    const x = X + co * R, y = Y + si * R * sq, w = mid > 0.55 ? 3 : mid > 0.25 ? 2 : 1;
    // outward from the centre: the pale cutting edge, then the red body thickening to 3 px at the middle
    c.fillStyle = cols[0]; c.fillRect(Math.round(x), Math.round(y), 1, 1);
    for (let j = 1; j < w; j++) { c.fillStyle = j === w - 1 && w > 2 ? cols[2] : cols[1]; c.fillRect(Math.round(x + co * j), Math.round(y + si * j * sq), 1, 1); }
  }
  c.globalAlpha = 1;
}
// one slash over time at a world point: head runs in 0.045 s, the tail follows, gone by `life`
function slashAt(g, lt, x, y, z, Rft, rot, span, life = 0.26, sq = 0.62, cols) {
  if (lt < 0 || lt > life) return;
  const ppf = g.X(x + 1) - g.X(x), u = sat(lt / 0.045), v = sat((lt - 0.06) / (life - 0.06));
  crescent(g, g.X(x), g.Y(y, z), Rft * ppf, rot, span, sq, u, v, 1 - v * 0.6, cols);
  if (lt < 0.07 && g.l) { g.l.globalAlpha = 0.35; g.l.fillStyle = P.mid; g.l.fillRect(Math.round(g.X(x)) - 2, Math.round(g.Y(y, z)) - 2, 5, 5); g.l.globalAlpha = 1; }
}
// a straight cut lying on the floor (a scar): pale core, red edge, burns down to dark
function scar(g, x0, y0, x1, y1, u, a) {
  if (a <= 0) return;
  g.floorLine({ x0, y0, x1, y1, u, col: P.mid, alpha: a, w: 2 });
  g.floorLine({ x0, y0, x1, y1, u, col: a > 0.5 ? P.core : P.gold, alpha: a });
}
// the drop: a 3 px bead, pale with a cold edge
function bead(g, x, y, z, a) {
  const c = g.c, X = Math.round(g.X(x)), Y = Math.round(g.Y(y, z));
  c.globalAlpha = a; c.fillStyle = P.waterLo; c.fillRect(X - 1, Y - 1, 3, 4); c.fillRect(X, Y - 2, 1, 1); c.fillStyle = P.water; c.fillRect(X, Y - 1, 1, 3); c.fillStyle = P.hot; c.fillRect(X, Y - 1, 1, 1); c.globalAlpha = 1;
  g.glow(x, y, z, 7, P.water, 0.45 * a, 1, 2);
}

// THE CLIMAX: the cleave cuts the PICTURE. The frame is sliced along the two lines of the X through his chest and its
// four pieces are knocked apart (each slides outward along its own bisector by `d` px), the gaps between them the
// domain's black-red void, a pale cut edge on every piece. Drawn before him (he stays whole, in front of the cut
// world). (X, Y) the cut's centre in world px; rot the X's half-angle in the picture.
let CV = null, CX = null;
function cutPicture(g, X, Y, rot, d, k) {
  if (!(d > 0.3) || !(k > 0.02)) return;
  const c = g.c, cv = c.canvas, cam = g.cam || { x: 0, y: 0 };
  if (!cv || !cv.width || typeof document === 'undefined') return;
  try {
    if (!CV) { CV = document.createElement('canvas'); CX = CV.getContext('2d'); }
    if (CV.width !== cv.width || CV.height !== cv.height) { CV.width = cv.width; CV.height = cv.height; }
    CX.setTransform(1, 0, 0, 1, 0, 0); CX.globalCompositeOperation = 'copy'; CX.drawImage(cv, 0, 0); CX.globalCompositeOperation = 'source-over';
    const sc = g.W ? cv.width / g.W : 1, cx = (X - cam.x) * sc, cy = (Y - cam.y) * sc, D = d * sc, R = (cv.width + cv.height) * 2;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = k;
    // the void behind the pieces
    c.fillStyle = P.blood; c.fillRect(0, 0, cv.width, cv.height);
    // the two cut lines' directions (screen), and the four wedges between them: right, down, left, up
    const a1 = rot, a2 = Math.PI - rot, dirs = [[-a1, a1], [a1, a2], [a2, Math.PI * 2 - a2], [Math.PI * 2 - a2, Math.PI * 2 - a1]];
    for (const [s0, s1] of dirs) {
      const mid = (s0 + s1) / 2, ox = Math.cos(mid) * D, oy = Math.sin(mid) * D;
      c.save(); c.beginPath(); c.moveTo(cx + ox, cy + oy); c.lineTo(cx + ox + Math.cos(s0) * R, cy + oy + Math.sin(s0) * R); c.lineTo(cx + ox + Math.cos(mid) * R * 1.4, cy + oy + Math.sin(mid) * R * 1.4); c.lineTo(cx + ox + Math.cos(s1) * R, cy + oy + Math.sin(s1) * R); c.closePath(); c.clip();
      c.drawImage(CV, Math.round(ox), Math.round(oy));
      c.restore();
      // the piece's cut edges: a pale hairline with a red lip behind it
      for (const e of [s0, s1]) {
        const ex = Math.cos(e), ey = Math.sin(e), nx = Math.cos(mid) - ex * (Math.cos(mid) * ex + Math.sin(mid) * ey), ny = Math.sin(mid) - ey * (Math.cos(mid) * ex + Math.sin(mid) * ey), nl = Math.hypot(nx, ny) || 1;
        const lx = (nx / nl) * sc, ly = (ny / nl) * sc, n = Math.ceil(R / Math.max(1, sc));
        for (let i = 2; i < n; i += 1) { const px = cx + ox + ex * i * sc, py = cy + oy + ey * i * sc; if (px < -4 || py < -4 || px > cv.width + 4 || py > cv.height + 4) break; c.fillStyle = P.core; c.fillRect(Math.round(px), Math.round(py), Math.ceil(sc), Math.ceil(sc)); c.fillStyle = P.mid; c.fillRect(Math.round(px + lx), Math.round(py + ly), Math.ceil(sc), Math.ceil(sc)); }
      }
    }
    c.restore();
  } catch { try { c.restore(); } catch { /* */ } }
}

const script = {
  id: 'curseking', name: AWAKEN.cine, dur: DUR, tail: 1.6, pal: P,
  title: { t: 2.08, d: 0.58, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.15], [0.3, 0.35, 'io'], [T_SETTLE, 0.1, 'io'], [T_CUT1, 0.35, 'snap'], [T_CUT2, -0.2, 'snap'], [T_CUT3, 0.3, 'snap'], [T_HOLD, 0.05, 'io'], [T_CLEAVE, 0, 'snap'], [2.5, 0.2, 'io'], [DUR, 0]],
    // up and reaching, then the unbothered slouch (sat back on the hips, chin up), the flicks, the crossed guard, the rip
    crouch: [[0, 0.1], [0.45, 0.06], [T_SETTLE, 0.32, 'io'], [T_CUT1, 0.24, 'snap'], [T_CUT2, 0.3, 'snap'], [T_CUT3, 0.22, 'snap'], [T_HOLD, 0.5, 'io'], [1.98, 0.52], [T_CLEAVE, 0.16, 'snap'], [2.3, 0.3, 'back'], [DUR, 0.1, 'io']],
    lf: [[0, 0], [0.45, 0.16, 'io'], [T_SETTLE, -0.2, 'io'], [T_CUT1, 0.12, 'snap'], [T_CUT2, 0.06, 'snap'], [T_CUT3, 0.16, 'snap'], [T_HOLD, 0.28, 'io'], [T_CLEAVE, -0.3, 'snap'], [2.4, -0.08, 'back'], [DUR, 0, 'io']],
    lr: [[0, 0], [0.45, 0.1, 'io'], [T_SETTLE, -0.08, 'io'], [T_CUT1, 0.14, 'snap'], [T_CUT2, -0.14, 'snap'], [T_CUT3, 0.1, 'snap'], [T_HOLD, 0, 'io'], [DUR, 0]],
    hip: [[0, 0], [T_SETTLE, -0.22, 'io'], [T_CUT1, 0.34, 'snap'], [T_CUT2, -0.3, 'snap'], [T_CUT3, 0.36, 'snap'], [T_HOLD, 0, 'io'], [T_CLEAVE, 0, 'hold'], [2.4, 0]], hipLag: 0.06, hipFollow: 0.75,
    twist: [[0, 0], [T_SETTLE, -0.1, 'io'], [T_CUT1, 0.2, 'snap'], [T_CUT2, -0.18, 'snap'], [T_CUT3, 0.2, 'snap'], [T_HOLD, 0, 'io'], [DUR, 0]],
    nod: [[0, 0], [0.3, 0.45, 'io'], [T_SPLASH, 0.6], [T_SETTLE, -0.3, 'io'], [T_CUT3, -0.2], [T_HOLD, 0.35, 'io'], [T_CLEAVE, -0.15, 'snap'], [2.4, 0, 'out3'], [DUR, 0]],
    wide: [[0, 0], [0.45, 0.1], [T_SETTLE, 0.55, 'io'], [T_CUT2, 0.5], [T_HOLD, 0.6, 'io'], [T_CLEAVE, 0.75, 'snap'], [2.4, 0.5], [DUR, 0, 'io']],
    // the hands: the strong hand out, palm down (the drop), then hanging loose; three flicks (S across, W up, S down);
    // crossed in front of the chest; ripped apart
    hS: [[0, [0.2, 0.5, -1.9]], [0.42, [1.05, 0.3, -0.1], 'io'], [T_SPLASH, [1.05, 0.3, -0.15]], [T_SETTLE, [0.0, 0.85, -1.75], 'io'], [T_CUT1 - 0.08, [-0.2, 1.3, -0.5], 'io'], [T_CUT1, [1.0, -0.35, -0.1], 'snap'], [1.32, [0.5, 0.6, -1.2], 'out3'], [T_CUT3 - 0.08, [0.3, 1.1, 1.0], 'io'], [T_CUT3, [0.95, 0.2, -1.2], 'snap'], [T_HOLD - 0.06, [0.55, -0.55, 0.05], 'io'], [1.98, [0.5, -0.6, 0.1]], [T_CLEAVE, [0.55, 1.85, 0.35], 'snap'], [2.3, [0.45, 1.6, -0.3], 'out3'], [2.55, [0.3, 0.8, -1.5], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    hW: [[0, [0.2, 0.5, -1.9]], [0.42, [0.15, 0.6, -1.7], 'io'], [T_SETTLE, [0.0, 0.85, -1.75], 'io'], [T_CUT2 - 0.08, [0.4, -0.3, -1.4], 'io'], [T_CUT2, [0.9, 1.0, 0.9], 'snap'], [1.55, [0.3, 0.9, -1.4], 'out3'], [T_HOLD - 0.06, [0.6, -0.55, 0.3], 'io'], [1.98, [0.55, -0.6, 0.35]], [T_CLEAVE, [0.55, 1.85, 0.5], 'snap'], [2.3, [0.45, 1.6, -0.2], 'out3'], [2.55, [0.3, 0.8, -1.5], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    // one deliberate step forward with the strong foot in the escalation (its plant cuts the floor)
    fS: [[0, [0.05, 0.5, 0]], [1.24, [0.05, 0.6, 0]], [1.33, [0.45, 0.62, 0.55], 'out3'], [1.44, [0.7, 0.65, 0], 'in3'], [2.5, [0.6, 0.65, 0]], [DUR, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [T_SETTLE, [-0.2, 0.85, 0], 'io'], [2.5, [-0.2, 0.85, 0]], [DUR, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.55, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.55, 1], [DUR, 0]],
    hair: 1,
    ballOn: [[0, 1]],
  },
  lens: {
    follow: 0.8,
    // wide on the pair while the drop falls; a low creeping push as the court floods; each cut rolls the frame against
    // it; the held beat pushes in tight; the cleave punches; the aftermath opens on the defender
    z: [[0, 1], [0.4, 0.78, 'crit'], [T_SPLASH, 0.8], [1.12, 1.45, 'push'], [T_CUT1, 1.52, 'snap'], [T_CUT2, 1.58, 'snap'], [T_CUT3, 1.64, 'snap'], [1.97, 1.92, 'push'], [T_CLEAVE, 1.6, 'snap'], [2.2, 1.5, 'crit'], [2.42, 1.2, 'io'], [2.76, 1, 'io']],
    target: [[0, 'hero'], [0.4, 'pair:defender', 'crit'], [T_SPLASH, 'pair:defender'], [1.0, 'hero', 'io'], [2.15, 'hero'], [2.4, 'pair:defender', 'crit'], [2.55, 'pair:defender'], [2.74, 'hero', 'io']],
    oy: [[0, 0], [T_SPLASH, 0.04], [1.12, 0.1, 'io'], [T_HOLD, 0.12], [T_CLEAVE, 0.06, 'snap'], [2.76, 0, 'io']],
    roll: [[0, 0], [T_SPLASH, 0], [1.12, -1.2, 'io'], [T_CUT1, 2.4, 'snap'], [T_CUT2, -2.6, 'snap'], [T_CUT3, 2.8, 'snap'], [T_HOLD, 0.4, 'io'], [T_CLEAVE, -3.2, 'snap'], [2.4, 0, 'out3']],
    fz: [[0, 3.3], [1.1, 2.7, 'io'], [T_HOLD, 3.6, 'io'], [T_CLEAVE, 3.0, 'snap'], [2.6, 3.3]],
  },
  shake: [{ t: T_SPLASH, amp: 0.7, f: 7, d: 3, ang: 1.57 }, { t: T_CLEAVE + 0.04, amp: 2.4, f: 31, d: 13 }],
  kick: [{ t: T_CUT1, amp: 2.6, dir: 0, f: 13 }, { t: T_CUT2, amp: 2.6, dir: Math.PI, f: 13 }, { t: T_CUT3, amp: 3, dir: 0.6, f: 13 }, { t: T_CLEAVE, amp: 8, dir: 'foe', f: 10, damp: 0.5, roll: 1.8 }],
  stage: {
    // the darkness itself is the domain's black-red
    col: '#120105',
    dark: [[0, 0], [0.4, 0.3, 'out'], [T_SPLASH, 0.5], [0.95, 0.9, 'out3'], [T_CUT1, 0.88], [T_HOLD, 0.95, 'io'], [1.99, 0.96], [T_CLEAVE, 0.6, 'hold'], [2.2, 0.86, 'out3'], [T_DRAIN, 0.75], [2.76, 0, 'io']],
    pool: [[0, 70], [T_SPLASH, 62], [1.1, 40, 'io'], [T_HOLD, 30, 'io'], [T_CLEAVE, 56, 'hold'], [2.5, 60], [2.76, 80]],
    bars: [[0, 0], [0.3, 0.1, 'out3'], [T_HOLD, 0.14, 'io'], [T_CLEAVE, 0.1, 'snap'], [2.5, 0.1], [2.76, 0, 'io']],
    rimCol: K.main, rim: [[0, 0], [T_SPLASH, 0.2], [1.1, 0.7], [T_HOLD, 1], [T_CLEAVE, 1, 'hold'], [2.5, 0.5], [2.76, 0]],
    floorCol: P.blood, floor: [[0, 0], [T_SPLASH, 0.1], [1.1, 0.5], [T_CLEAVE, 0.9, 'hold'], [2.5, 0.3], [DUR, 0]],
    floorR: [[0, 1], [T_SPLASH, 1.5], [1.1, 5, 'out3'], [T_CLEAVE, 7, 'hold'], [DUR, 4]],
    vignCol: '#050001', vign: [[0, 0], [T_SPLASH, 0.4], [1.1, 0.8], [2.5, 0.8], [2.76, 0]],
    mono: [[0, 0], [T_HOLD, 0, 'io'], [1.9, 0.7, 'io'], [1.99, 0.7], [T_CLEAVE, 0, 'hold']],
    wash: { col: '#4a0010', a: [[0, 0], [T_SPLASH, 0], [1.1, 0.22, 'out3'], [T_CLEAVE, 0.3], [T_DRAIN, 0.2], [2.76, 0, 'io']] },
  },
  aura: {
    k: [[0.5, 0], [1.1, 0.25, 'io'], [T_CUT1, 0.6, 'hold'], [1.35, 0.35], [T_CUT2, 0.65, 'hold'], [1.55, 0.4], [T_CUT3, 0.7, 'hold'], [T_HOLD, 0.25, 'io'], [T_CLEAVE, 1.25, 'hold'], [2.4, 0.7], [2.74, 0, 'io']],
    h: 9, amp: 0.4, speed: 2.2, side: 1, w: 1, alpha: 0.8, cols: [P.core, P.mid, P.pink, P.ink],
  },
  // (no flash, no flat frames, no radial lines: the climax is the picture itself cut along the X - cutPicture())
  plant: {
    sfx: 'live.curseking.step', v: 0.8,
    fx: [
      { d: 1.2, pass: 'ground', tag: 'ground', fn: (g, lt, C, it) => { const a = 0.85 * (1 - sat((lt - 0.4) / 0.8)), u = sat(lt / 0.05); scar(g, it.x - 0.9, it.y - 0.25, it.x + 0.9, it.y + 0.25, u, a); scar(g, it.x - 0.7, it.y + 0.3, it.x + 0.7, it.y - 0.3, u, a * 0.8); } },
      { d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 80 + it.plant.i, r0: [0.2, 0.4], r1: [1, 2], life: [0.35, 0.6], size: [2, 3], cols: ['#4a0a14', '#2a0408', '#120204'], alpha: 0.5, rise: 0.25, split: true }) },
    ],
  },
  cues: [
    { t: 0.0, sfx: 'live.curseking.hush', v: 0.7 },
    { t: T_SPLASH, sfx: 'live.curseking.drip', v: 0.9 },
    { t: 0.62, sfx: 'live.curseking.flood', v: 0.8 },
    { t: T_CUT1, sfx: 'live.curseking.cut', v: 0.85 },
    { t: T_CUT2, sfx: 'live.curseking.cut', v: 0.9, pitch: 1.18 },
    { t: T_CUT3, sfx: 'live.curseking.cut', v: 0.95, pitch: 0.86 },
    { t: T_HOLD, sfx: 'live.curseking.breath', v: 0.7 },
    { t: T_CLEAVE, sfx: 'live.curseking.cleave', v: 1 },
    { t: T_CLEAVE - 0.01, ghost: { col: K.main, tint: 0.6, life: 0.4, alpha: 0.6, hold: 0.06 }, at: 1.96 },
  ],
  fx: [
    // -- ESTABLISHMENT: the drop forms under his fingers, hangs, falls
    { t: T_FORM, d: T_SPLASH - T_FORM, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const h = C.R.dh || (lt > 0.12 ? (C.R.dh = { ...handAt(C, 'handS') }) : null), hh = h || handAt(C, 'handS'), d = dropAt(C);
      const fall = sat((lt - 0.12) / (T_SPLASH - T_FORM - 0.12)), z0 = Math.max(0.6, hh.z - 0.35);
      const x = lerp(hh.x, d.x, fall), y = lerp(hh.y, d.y, fall), z = z0 * (1 - fall * fall);
      bead(g, x, y, z, sat(lt / 0.1));
      if (fall > 0.05) g.lineW(x, y, z + 0.4, x, y, z + 0.1, P.waterLo, 1, 0.5);
    } },
    // -- the splash: a cold white ring, a second, a crown of droplets
    { t: T_SPLASH, d: 0.9, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const d = dropAt(C); g.wave({ x: d.x, y: d.y, lt, dur: 0.85, r0: 0.15, r1: 5, w0: 1, w1: 1, ease: 'out3', cols: [P.hot, P.water, P.waterLo] }); g.wave({ x: d.x, y: d.y, lt: lt - 0.14, dur: 0.75, r0: 0.15, r1: 3.2, w0: 1, w1: 1, ease: 'out3', cols: [P.water, P.waterLo] }); } },
    { t: T_SPLASH, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const d = dropAt(C); g.parts({ x: d.x, y: d.y, z: 0.05, lt, n: 9, seed: C.seed + 1, shape: 'px', speed: [1.5, 3], up: [3.5, 6], grav: 26, life: [0.3, 0.45], cols: [P.hot, P.water, P.waterLo], split: true }); } },
    { t: T_SPLASH, d: 0.25, pass: 'front', tag: 'light', fn: (g, lt, C) => { const d = dropAt(C), k = 1 - sat(lt / 0.25); g.glow(d.x, d.y, 0.2, 18 * k + 3, P.water, 0.6 * k, 0.6); } },
    // -- ANTICIPATION: the flood: a black-red sheet spreading from the drop, its jagged red front running outward
    { t: T_SPLASH + 0.04, d: DUR - T_SPLASH + 0.2, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const d = dropAt(C), T = lt + T_SPLASH + 0.04, grow = sat(lt / 0.55), drain = sat((T - T_DRAIN) / 0.26), r = 0.3 + 10 * (1 - Math.pow(1 - grow, 3)) * (1 - drain);
      if (r < 0.2) return;
      g.pool({ x: d.x, y: d.y, r, col: P.blood, alpha: 0.55, dither: true });
      g.ring({ x: d.x, y: d.y, r, w: 1, col: grow < 1 ? P.mid : P.pink, alpha: grow < 1 ? 0.9 : 0.5 * (1 - drain), kind: 'jagged', jag: 0.1, seed: C.seed + 2, regen: 0.09 });
    } },
    { t: 0.62, d: 0.55, pass: 'ground', tag: 'mist', fn: (g, lt, C) => { const d = dropAt(C); g.mist({ x: d.x, y: d.y, lt, n: 6, seed: C.seed + 3, r: [0.8, 3 + lt * 6], z: [0.1, 0.8], w: [10, 22], cols: [P.ink, P.blood, P.deep], alpha: 0.4 * (1 - sat((lt - 0.3) / 0.25)), swirl: 0.4 }); } },
    // -- ESCALATION: the three flicks, each a big crescent round him from the hand that threw it, layered with a second
    ...[[T_CUT1, 'handS', -0.3, 1], [T_CUT2, 'handW', 2.4, -1], [T_CUT3, 'handS', 1.0, 1]].map(([t, hand, rot, sd], i) => ({ t, d: 0.36, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const h = C.R['h' + i] || (C.R['h' + i] = { ...handAt(C, hand) }), m = C.m || 1, r0 = m > 0 ? rot : Math.PI - rot;
      slashAt(g, lt, C.hx, C.hy, h.z - 0.4, 4.4 + i * 0.5, r0, 2.4, 0.32, 0.5 + 0.12 * sd);
      slashAt(g, lt - 0.035, C.hx + m * 0.3 * sd, C.hy, h.z + 0.6, 3.2 + i * 0.4, r0 + 0.35 * sd, 1.9, 0.28, 0.45);
    } })),
    ...[T_CUT1, T_CUT2, T_CUT3].map((t, i) => ({ t, d: 0.4, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [2.5, 4.5], lt, n: 10, seed: C.seed + 10 + i, shape: 'streak', dir: (i % 2 ? Math.PI : 0) + 0.3, spread: 1.1, speed: [8, 18], up: [-3, 4], grav: 10, drag: 3, life: [0.12, 0.28], len: 0.04, cols: [P.hot, P.core, P.gold, P.mid], core: P.hot, split: true }) })),
    // between the flicks the domain cuts on its own: thin crescents at scattered points, faster and faster
    { t: T_CUT1 + 0.05, d: T_HOLD - T_CUT1 - 0.05, pass: 'back', tag: 'sparks', fn: (g, lt, C) => {
      for (let i = 0; i < 14; i++) {
        const t0 = 0.6 * (1 - Math.pow(1 - i / 14, 1.6)), age = lt - t0; if (age < 0 || age > 0.2) continue;
        const a = rnd(C.seed + i * 13) * Math.PI * 2, r = 2.6 + rnd(C.seed + i * 29) * 4.5;
        slashAt(g, age, C.x + Math.cos(a) * r, C.y + Math.sin(a) * r * 0.55, 0.6 + rnd(C.seed + i * 3) * 3.5, 1.3 + rnd(C.seed + i) * 1.2, rnd(C.seed + i * 7) * 6.28, 2.0, 0.2, 0.55);
      }
    } },
    // -- the held beat: the air goes still; a single pale point at his crossed wrists
    { t: T_HOLD, d: T_CLEAVE - T_HOLD, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = handAt(C, 'handS'), k = sat(lt / 0.15); g.glint({ x: h.x, y: h.y, z: h.z, lt: 0.06, dur: 0.12, r: 1 + 3 * k, col: P.core, glow: P.mid }); } },
    { t: T_HOLD, d: T_CLEAVE - T_HOLD, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.hx, y: C.hy, z: 4, lt, n: 16, seed: C.seed + 4, r: [3.5, 6], z0: [0, 7], dur: [0.12, 0.18], swirl: 0, pow: 3, len: 0.08, cols: [P.deep, P.mid, P.core], core: P.hot, split: true }) },
    // -- THE CLEAVE (2.0): THE CLIMAX - the picture cut into four along the X and knocked apart (0.05 s), held open on
    // the black-red void, sliding back together as the scars burn
    { t: T_CLEAVE, d: 0.62, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const d = 9 * Math.pow(sat(lt / 0.05), 0.5) * (1 - 0.3 * sat((lt - 0.06) / 0.25)) * (1 - sat((lt - 0.4) / 0.2));
      cutPicture(g, g.X(C.hx), g.Y(C.hy, 3.8), 0.43, d, 1);
    } },
    // a giant X through him, scars racing across the floor, a low red ring
    { t: T_CLEAVE + 0.05, d: 0.55, pass: 'front', tag: 'sparks', fn: (g, lt, C) => {
      const ppf = g.X(C.hx + 1) - g.X(C.hx), X = g.X(C.hx), Y = g.Y(C.hy, 3.8), u = sat(lt / 0.05), v = sat((lt - 0.12) / 0.4), a = 1 - v * 0.7;
      for (const [rot, sd] of [[0.62, 1], [-0.62, -1]]) {
        const c = g.c, L = 12 * ppf, ca = Math.cos(rot), sa = Math.sin(rot), n = Math.round(L * 2);
        c.globalAlpha = a;
        for (let i = Math.floor(v * n); i <= Math.floor(u * n); i++) {
          const s = i / n - 0.5, bow = (1 - 4 * s * s) * 0.09 * L * sd, x = X + ca * s * 2 * L - sa * bow, y = Y + sa * s * 2 * L * 0.7 + ca * bow * 0.7, w = 1 - 4 * s * s;
          c.fillStyle = P.mid; c.fillRect(Math.round(x), Math.round(y) + 1, 1, w > 0.3 ? 2 : 1);
          c.fillStyle = w > 0.15 ? P.hot : P.core; c.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
        c.globalAlpha = 1;
      }
    } },
    { t: T_CLEAVE + 0.05, d: 0.7, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const u = sat(lt / 0.16), a = 0.95 * (1 - sat((lt - 0.25) / 0.4));
      for (let i = 0; i < 9; i++) { const ang = (i / 9) * Math.PI * 2 + rnd(C.seed + i) * 0.5, L = 5 + rnd(C.seed + i * 5) * 5, r0 = 0.9; scar(g, C.x + Math.cos(ang) * r0, C.y + Math.sin(ang) * r0 * 0.62, C.x + Math.cos(ang) * L, C.y + Math.sin(ang) * L * 0.62, u, a); }
    } },
    { t: T_CLEAVE + 0.05, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.48, r0: 0.5, r1: 11, w0: 2, w1: 1, cols: [P.core, P.mid, P.pink, P.ink], kind: 'jagged', jag: 0.06, seed: C.seed + 5, split: true, glow: P.mid, glowA: 0.35 }) },
    { t: T_CLEAVE + 0.05, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [2, 5], lt, n: 30, seed: C.seed + 6, shape: 'streak', speed: [10, 26], up: [-2, 8], grav: 16, drag: 2.6, life: [0.18, 0.45], len: 0.05, size: [1, 2], cols: [P.hot, P.core, P.gold, P.mid], core: P.hot, glow: P.mid, split: true }) },
    { t: T_CLEAVE + 0.05, d: 0.32, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.32); g.glow(C.hx, C.hy, 3.8, 44 * k + 6, P.mid, 0.85 * k, 0.7); } },
    // -- AFTERMATH: ash falls through the dark; the domain still cuts, slower, further out
    { t: 2.15, d: 1.2, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 16, seed: C.seed + 7, shape: 'chip', radial: false, r: [0.5, 5], z: [5, 8], up: [-1.4, -0.6], grav: 0, turb: 0.3, life: [0.8, 1.2], stagger: 0.4, size: [1, 1.5], spin: 6, cols: [P.ink, P.deep, P.pinkLo], colMode: 'random', alpha: 0.8, split: true }) },
    { t: 2.2, d: 0.4, pass: 'back', tag: 'sparks', fn: (g, lt, C) => { for (let i = 0; i < 4; i++) { const a = rnd(C.seed + 50 + i) * 6.28, r = 5 + rnd(C.seed + 60 + i) * 3; slashAt(g, lt - i * 0.08, C.x + Math.cos(a) * r, C.y + Math.sin(a) * r * 0.55, 1.5, 1.2, a + 1.2, 1.8, 0.2, 0.55); } } },
    // -- RETURN: the flood drains back into the drop's ring
    { t: T_DRAIN, d: 0.35, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { const d = dropAt(C); g.wave({ x: d.x, y: d.y, lt, dur: 0.33, r0: 4, r1: 0.2, ease: 'in3', w0: 1, w1: 1, cols: [P.pink, P.water] }); } },
  ],
  sounds: {
    // the quiet before: a sub held under a faint high air
    'live.curseking.hush': (s) => { s.osc('sine', 46, 44, 0.6, { gain: 0.05, attack: 0.2 }); s.noise(0.6, { type: 'highpass', f0: 6000, gain: 0.008, attack: 0.3 }); return 0.6; },
    // the drop: a clean high plink, its echo, and the low swell of the domain opening under it
    'live.curseking.drip': (s) => { s.osc('sine', 2600, 1700, 0.07, { gain: 0.07 }); s.bell(3136, 0.6, { gain: 0.02, index: 0.9 }); s.osc('sine', 2600, 1700, 0.07, { gain: 0.025, at: 0.16 }); s.osc('sine', 38, 52, 0.7, { gain: 0.12, attack: 0.25 }); return 0.75; },
    // the flood: dark grinding air sweeping outward
    'live.curseking.flood': (s) => { s.noise(0.55, { type: 'bandpass', f0: 160, f1: 420, q: 2.2, gain: 0.06, attack: 0.15 }); s.osc('sawtooth', 55, 49, 0.55, { gain: 0.018, lp: 380, attack: 0.2 }); return 0.56; },
    // one cut: a bright shing (a falling saw through a high pass) and a thin air tear - no thump
    'live.curseking.cut': (s) => { s.osc('sawtooth', 5200, 1500, 0.07, { gain: 0.03, hp: 1200 }); s.noise(0.06, { type: 'highpass', f0: 5600, gain: 0.08, attack: 0.001 }); s.noise(0.12, { type: 'bandpass', f0: 3600, f1: 1400, q: 4, gain: 0.03, attack: 0.004 }); return 0.13; },
    // the step: a dry tap and the floor splitting under it
    'live.curseking.step': (s) => { s.osc('sine', 210, 95, 0.06, { gain: 0.1 }); s.noise(0.08, { type: 'highpass', f0: 3800, gain: 0.04, attack: 0.002 }); return 0.09; },
    // the breath held: a rising thin tone pulled tight, then silence
    'live.curseking.breath': (s) => { s.osc('sine', 880, 1320, 0.18, { gain: 0.018, attack: 0.12 }); s.noise(0.18, { type: 'bandpass', f0: 1200, f1: 4200, q: 3, gain: 0.025, attack: 0.15 }); return 0.18; },
    // the cleave: two shings CROSSING, a sub crack and a long inharmonic metal ring
    'live.curseking.cleave': (s) => { s.osc('sawtooth', 6000, 900, 0.12, { gain: 0.04, hp: 900 }); s.osc('sawtooth', 900, 4800, 0.12, { gain: 0.03, hp: 900 }); s.noise(0.08, { type: 'highpass', f0: 4800, gain: 0.1, attack: 0.001 }); s.osc('sine', 62, 22, 0.75, { gain: 0.36 }); s.bell(2489, 1.1, { gain: 0.03, index: 4.2 }); return 1.1; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (MALEVOLENT DUNK): CUTS
// Curse King's language: a black-red domain under him, crescent slashes that exist for a quarter of a second, scars
// left in the floor. The finish is a fan of cleaves sweeping across the rim's landing, the scars racing out and a
// sheet of black-red under it - no ring burst, no glow ball.
const CK = {
  cut: (t, R, rot, z, life = 0.26) => ({ t, d: life + 0.06, pass: 'front', tag: 'sparks', fn: (g, lt, C, b) => slashAt(g, lt, b.x, b.y, (b.z || 0) + z, R, (C.m || 1) > 0 ? rot : Math.PI - rot, 2.2, life, 0.55) }),
  scars: (t, n, L, life) => ({ t, d: life, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const u = sat(lt / 0.14), a = 0.9 * (1 - sat((lt - life * 0.4) / (life * 0.6))); for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2 + rnd(b.seed + i) * 0.6, l = L * (0.6 + rnd(b.seed + i * 3) * 0.4); scar(g, b.x + Math.cos(an) * 0.7, b.y + Math.sin(an) * 0.45, b.x + Math.cos(an) * l, b.y + Math.sin(an) * l * 0.62, u, a); } } }),
  sheet: (t, r, life) => ({ t, d: life, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => { const k = sat(lt / 0.2), a = 0.5 * (1 - sat((lt - life * 0.5) / (life * 0.5))); g.pool({ x: b.x, y: b.y, r: r * (1 - Math.pow(1 - k, 3)), col: P.blood, alpha: a, dither: true }); } }),
};
function kit(P2) {
  return {
    stage: { dark: 0.55, pool: 40, rim: 0.8, rimCol: K.main, floor: 0.3, floorCol: P.blood },
    trail: { col: K.crimson, tint: 0.75, life: 0.2, alpha: 0.5, step: 1.8 },
    fx: [{ t: 0, pass: 'back', tag: 'sparks', fn: (g, lt, C) => { if (C.env < 0.03) return; const k = Math.floor(lt / 0.45), age = lt - k * 0.45, a = rnd(C.seed + k * 17) * 6.28; slashAt(g, age, C.hx + Math.cos(a) * 2.4, C.hy + Math.sin(a) * 1.3, 1 + rnd(C.seed + k) * 3, 1, a + 1.3, 1.8, 0.2, 0.55); } }],
    start: () => [
      CK.sheet(0, 5, 1.4),
      { t: 0, d: 0.7, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.65, r0: 0.15, r1: 5, w0: 1, w1: 1, cols: [P2.hot, P.water, P.waterLo] }) },
      CK.cut(0.08, 2.6, -0.4, 3.2),
    ],
    step: () => [CK.cut(0, 2.2, 0.3, 3)],
    hit: () => [CK.cut(0, 2.8, 0.7, 3.4), CK.cut(0.03, 2.8, -0.7 + Math.PI, 3.4), CK.scars(0, 3, 2.4, 0.8)],
    finish: () => [
      CK.sheet(0, 7, 2.2),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => CK.cut(i * 0.035, 3 + i * 0.55, -1.2 + i * 0.4, 1.2 + (i % 3) * 1.6, 0.3)),
      CK.scars(0.02, 8, 7, 2),
      { t: 0, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0.3, lt, n: 26, seed: b.seed + 3, shape: 'streak', speed: [8, 22], up: [1, 7], grav: 18, drag: 2.4, ysq: 0.6, life: [0.16, 0.38], len: 0.05, cols: [P2.hot, P2.core, P.gold, P2.mid], core: P2.hot, split: true }) },
      { t: 0.25, d: 1.3, pass: 'split', tag: 'debris', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 4, shape: 'chip', radial: false, r: [0.4, 3.5], z: [4, 7], up: [-1.4, -0.6], turb: 0.3, life: [0.8, 1.2], size: [1, 1.5], spin: 6, cols: [P2.ink, P2.deep, P2.pinkLo], colMode: 'random', split: true }) },
    ],
    // a blink behind the man: a thin red TEAR between the two places (a jagged seam with a pale core)
    dash: () => [{ t: 0, d: 0.36, pass: 'front', tag: 'lightning', fn: (g, lt, C, b) => g.bolt({ x0: b.x, y0: b.y, z0: 3, x1: b.x1, y1: b.y1, z1: 3, seed: b.seed, regen: 1, disp: 0.05, depth: 5, branches: 0, w: lt < 0.06 ? 2 : 1, cols: [P2.core, P2.mid, P2.ink], alpha: 1 - sat((lt - 0.08) / 0.28) }) }, CK.scars(0, 2, 1.6, 0.6)],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'curseking live sfx'); }
  registerUlt('curseking', kit, { impactFrames: false });
  return script;
}
export default script;
