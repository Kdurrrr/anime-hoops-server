// CLUTCH's Awakening, "CLUTCH UP", as a live cinematic with the real player, and his live ultimate overlay (Clutch 3).
// Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only
// (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this file,
// so no presentation code is reachable from net/room.js. Nothing in src/anime/live is edited. Presentation only: no
// body, ball or score is touched.
//
// (q14) The idea: THE LAST SECOND. A clock face lies on the floor round him with its 12 pointed at the rim; its hand
// sweeps and slows. Fundamentals first: a jump stop (one hop, both feet down - frost spreads from the two plants) and
// his heart beats on the landing. He rises into his shot; the hand reaches 12 as the ball leaves his fingers - and TIME
// STOPS: the world goes grey, the ball hangs over him, frost flashes, his heart misses a beat. Then time runs BACK
// (the ball returns to his hands, he drops to where he stood, his afterimages trail the rewind), the colour comes
// back on a heartbeat and he stands with it, cold. Circles, ticks and frost; crimson only for the heart.
// No footage of the real cutscene exists (quality/research/clutch.md): the beats are an adaptation of the request.
// The six phases (beat grid: the clock's ticks slow from 0.25 s to 0.33 s apart; heartbeats at 0.84 / 1.5 / 2.62):
//   ESTABLISHMENT 0 - 0.5    wide on him and the rim ('pair:rim', z 0.76); the clock face draws on round his feet
//   ANTICIPATION  0.5 - 1.25 the jump stop: load, hop, two-foot plant (0.84: kick, heartbeat, frost from both feet)
//   ESCALATION    1.25 - 1.92 the gather dip and the rise into the shot; the frost grows, the hand slows toward 12
//   CLIMAX        1.92 - 2.36 the release: the hand hits 12 and the PICTURE FREEZES OVER - frost ferns grow in from the
//                            frame's edges in 0.1 s (a frozen pane, thickest in the corners), the world grey, the ball
//                            hanging lit over him, his heartbeat ring stopped dead round his feet in crimson
//   AFTERMATH     2.36 - 2.85 the rewind (2.36 - 2.56: the ball back to his hands, his body back down), then colour on a
//                            heartbeat (2.62), the frost shatters, the title
//   RETURN        2.85 - 3.2 camera, light and hands home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, hsh, lerp, TAU } from '../../live/kit.js';
import { H } from '../../anim/pose.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFFFF', hot: '#FFF4EE', mid: '#D8283A', warm: '#FF7A2E', deep: '#7A1020', dark: '#2A2426', ink: '#120C0E', bright: '#D8283A',
  ice: '#EAF6FF', frost: '#A8CCE8', cold: '#5E7F9C', steel: '#2C3A48' };
const DUR = AWAKEN.hold;                                    // 3.2 (= the room's hold)
const T_HOP = 0.56, T_LAND = 0.84, T_DIP = 1.4, T_REL = 1.92, T_FREEZE = 1.94, T_RESUME = 2.36, T_DOWN = 2.56, T_BEAT3 = 2.62, T_TITLE = 2.64;
const BEATS = [[T_LAND, 'lub'], [T_LAND + 0.14, 'dub'], [1.5, 'lub'], [1.66, 'dub'], [T_BEAT3, 'lub'], [T_BEAT3 + 0.14, 'dub']];
const TICKS = [0.1, 0.36, 0.62, 1.1, 1.42, 1.76];             // the clock slows (0.26, 0.26, 0.48 (the hop), 0.32, 0.34)
const CR = 2.6;                                               // the clock face's radius (ft)
// the ball: [f, r, z (ft), grip]; at the chest, set point, the release up over him, frozen, rewound into the hands
const BALL = [
  [0, [0.6, 0.2, 3.3, 1]], [0.5, [0.6, 0.2, 3.3, 1]], [0.62, [0.55, 0.2, 3.0, 1], 'io'], [T_LAND, [0.55, 0.2, 3.1, 1], 'snap'],
  [T_DIP, [0.55, 0.2, 2.9, 1], 'io'], [1.75, [0.35, 0.2, 6.9, 1], 'io'], [T_REL, [0.45, 0.2, 7.5, 1], 'io'],
  [2.02, [1.0, 0.15, 9.2, 0], 'out'], [T_RESUME, [1.06, 0.15, 9.3, 0], 'lin'],
  [2.5, [0.45, 0.2, 7.3, 1], 'in'], [T_DOWN + 0.06, [0.55, 0.2, 3.5, 1], 'io'], [DUR, [0.6, 0.2, 3.3, 1], 'io'],
];

// ---------------------------------------------------------------- where things are (once per run, from the real places)
const SP = { x: 0, y: 0, z: 0 };
function plan(C) {
  const R = C.R; if (R.ckk) return R.ckk;
  const rim = C.subject ? C.subject('rim', SP) : null;
  const a12 = rim && Math.hypot(rim.x - C.x, rim.y - C.y) > 2 ? Math.atan2(rim.y - C.y, rim.x - C.x) : (C.m > 0 ? 0 : Math.PI);
  // the two feet at the landing (the runner's plant if it has one, else either side of him)
  const pl = (foot, dx) => { const e = C.plantAt ? C.plantAt(T_LAND + 0.02, foot) : null; return e ? { x: e.x, y: e.y } : { x: C.x + C.m * 0.5 + dx, y: C.y + 0.15 }; };
  return (R.ckk = { a12, feet: [pl('S', 0.45), pl('W', -0.45)] });
}
// the clock hand's angle from 12: one and a quarter turns that slow to a stop at 12 on the release, a twitch back in
// the rewind
function handAng(T) {
  if (T < T_REL) { const u = sat((T - 0.3) / (T_REL - 0.3)); return -TAU * 1.25 * Math.pow(1 - u, 2.2); }
  if (T < T_RESUME) return 0;
  if (T < T_DOWN) return -0.5 * Math.sin(Math.PI * sat((T - T_RESUME) / (T_DOWN - T_RESUME)));
  return 0;
}
// a frost crystal: a main branch with two side branches each side, grown to `g0` (0..1), seeded
function frost(g, x, y, ang, L, g0, seed, a) {
  if (g0 <= 0.01 || a <= 0.02) return;
  const l = L * g0, ex = x + Math.cos(ang) * l, ey = y + Math.sin(ang) * l * 0.9;
  g.lineW(x, y, 0, ex, ey, 0, P.frost, 2, a * 0.5);
  g.lineW(x, y, 0, ex, ey, 0, P.ice, 1, a);
  for (let k = 0; k < 2; k++) {
    const at = (0.35 + k * 0.3) * l, bx = x + Math.cos(ang) * at, by = y + Math.sin(ang) * at * 0.9, bl = L * 0.32 * sat(g0 * 1.6 - 0.3 - k * 0.3);
    if (bl <= 0.02) continue;
    for (const sd of [-1, 1]) { const ba = ang + sd * (0.75 + hsh(seed, k, sd > 0 ? 1 : 2) * 0.25); g.lineW(bx, by, 0, bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl * 0.9, 0, P.ice, 1, a * 0.8); }
  }
}
// a 1 px line in canvas pixels (the frame's frost is drawn in screen space)
function pxLine(c, x0, y0, x1, y1) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
}
// one frost fern in pixels: a stem from (x, y) along `ang`, side fronds alternating, a bright tip (grown to g0)
function fern(c, x, y, ang, L, g0, seed) {
  const l = L * g0; if (l < 2) return;
  const ex = x + Math.cos(ang) * l, ey = y + Math.sin(ang) * l;
  c.fillStyle = P.frost; pxLine(c, x, y, ex, ey);
  const nb = Math.floor(l / 5);
  for (let k = 1; k <= nb; k++) {
    const at = k * 5, bx = x + Math.cos(ang) * at, by = y + Math.sin(ang) * at, sd = (k + (seed & 1)) % 2 ? 1 : -1;
    const bl = (l - at) * (0.35 + 0.25 * hsh(seed, k, 3)), ba = ang + sd * (0.9 + 0.3 * hsh(seed, k, 4));
    c.fillStyle = k % 2 ? P.ice : P.frost; pxLine(c, bx, by, bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
  }
  c.fillStyle = P.core; c.fillRect(Math.round(ex), Math.round(ey), 1, 1);
}
// THE CLIMAX: the last second freezes the picture itself. Frost grows in over the frame from its edges (a frozen pane;
// longest in the corners), around the grey stopped world with the clock face and the ball hanging over him.
// `grow` 0..1, `a` alpha. The frame is the visible part of the canvas at the freeze's zoom (Z), centred on his focus.
// (the ult passes Z 1 and the canvas centre: the game's own camera)
const FZ = 1.78;
function frostFrame(g, C, grow, a, Z = FZ, at = null) {
  if (grow <= 0.01 || a <= 0.02) return;
  const c = g.c, V = C.anime && C.anime.view, W0 = V && V.k > 1 ? V.W0 : g.W || 480, H0 = V && V.k > 1 ? V.H0 : g.H || 270;
  const cx = at ? at[0] : g.X(C.hx), cy = at ? at[1] : g.Y(C.hy, 5.3), hw = W0 / (2 * Z) + 6, hh = H0 / (2 * Z) + 6;
  const x0 = cx - hw, x1 = cx + hw, y0 = cy - hh, y1 = cy + hh, S = C.seed + 77;
  c.globalAlpha = a;
  // the rime band: a thin bright margin of ice right at the edge, then the ferns reaching in
  const edges = [[x0, y0, x1, y0, Math.PI / 2], [x0, y1, x1, y1, -Math.PI / 2], [x0, y0, x0, y1, 0], [x1, y0, x1, y1, Math.PI]];
  edges.forEach(([ax, ay, bx, by, inA], e) => {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(4, Math.floor(L / 9));
    c.fillStyle = P.ice; c.globalAlpha = a * 0.55;
    const band = Math.round(3 * grow);
    if (band > 0) { if (e < 2) c.fillRect(Math.round(ax), Math.round(e ? ay - band : ay), Math.round(L), band); else c.fillRect(Math.round(e === 2 ? ax : ax - band), Math.round(ay), band, Math.round(L)); }
    c.globalAlpha = a;
    for (let i = 0; i <= n; i++) {
      const u = i / n, px = ax + (bx - ax) * u, py = ay + (by - ay) * u, corner = Math.pow(Math.abs(u - 0.5) * 2, 3);
      const len = (12 + 18 * hsh(S, e, i) + 40 * corner) * (e < 2 ? 1 : 1.15), ang = inA + (hsh(S, e, i + 50) - 0.5) * 0.9 + (u - 0.5) * (e === 0 || e === 3 ? 0.6 : -0.6) * corner;
      fern(c, px, py, ang, len, Math.min(1, grow * (1.2 - 0.4 * hsh(S, i, e + 9))), S + e * 97 + i);
    }
  });
  if (g.l) { g.l.globalAlpha = 0.16 * a * grow; g.l.fillStyle = P.ice; g.l.fillRect(Math.round(x0), Math.round(y0), Math.round(x1 - x0), 6); g.l.fillRect(Math.round(x0), Math.round(y1) - 6, Math.round(x1 - x0), 6); g.l.globalAlpha = 1; }
  c.globalAlpha = 1;
}

const script = {
  id: 'clutch', name: AWAKEN.cine, dur: DUR, tail: 2.0, pal: P,
  title: { t: T_TITLE, d: 0.7, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.steel },

  // ---------------------------------------------------------------- the body: hop, two-foot stop, rise, frozen, rewound
  body: {
    face: [[0, 0.55], [0.5, 0.7, 'io'], [T_LAND, 0.9, 'snap'], [T_RESUME, 0.9], [T_DOWN, 0.75, 'io'], [DUR, 0.6, 'io']],
    // the hop forward and the rewind back to where he stood (the slide is back at 0 at the landing of the rewind)
    slide: [[0, [0, 0]], [T_HOP, [0, 0]], [T_LAND, [0.55, 0], 'io'], [T_RESUME, [0.55, 0]], [T_DOWN, [0, 0], 'io'], [DUR, [0, 0]]],
    lift: [[0, 0], [T_HOP, 0], [0.7, 0.5, 'out'], [T_LAND, 0, 'in'], [1.56, 0], [T_REL, 1.25, 'out3'], [T_FREEZE, 1.3], [T_RESUME, 1.3], [T_DOWN, 0, 'in'], [DUR, 0]],
    crouch: [[0, 0.35], [0.5, 0.45, 'io'], [0.62, 0.66, 'io'], [0.7, 0.2, 'snap'], [T_LAND, 0.86, 'snap'], [1.12, 0.58, 'out3'], [T_DIP, 0.86, 'io'], [1.6, 0.12, 'snap'], [T_FREEZE, 0.04], [T_RESUME, 0.04], [T_DOWN, 0.62, 'io'], [2.8, 0.38, 'out3'], [DUR, 0.35]],
    lf: [[0, 0.1], [0.62, 0.32, 'io'], [0.7, 0.08], [T_LAND, 0.36, 'snap'], [1.12, 0.14], [T_DIP, 0.22], [1.6, 0.02], [T_RESUME, 0.02], [T_DOWN, 0.18, 'io'], [DUR, 0.1, 'io']],
    wide: [[0, 0.3], [0.62, 0.34], [T_LAND, 0.5, 'snap'], [1.6, 0.36], [T_DOWN, 0.46], [DUR, 0.3, 'io']],
    nod: [[0, 0.1], [0.5, -0.04, 'io'], [T_LAND, 0.26, 'snap'], [1.2, 0.02, 'io'], [1.6, -0.26, 'io'], [T_FREEZE, -0.32], [T_RESUME, -0.32], [T_DOWN, 0.12, 'io'], [2.85, 0.16], [DUR, 0.1]],
    // the guide hand: on the ball, up to the side of it at the set point, held there through the freeze
    hW: [[0, [0.55, 0.3, -0.3]], [T_DIP, [0.55, 0.3, -0.42]], [1.75, [0.42, 0.18, 2.0], 'io'], [T_REL, [0.48, 0.14, 2.3]], [T_RESUME, [0.48, 0.14, 2.3]], [T_DOWN, [0.55, 0.3, -0.3], 'io'], [DUR, [0.55, 0.3, -0.35]]],
    pW: [[0, 1]],
    // the jump stop lands on BOTH feet, a little apart (the plants are dated from the lift by the runner)
    fS: [[0, [0.05, 0.5, 0]], [0.62, [0.05, 0.5, 0]], [T_LAND, [0.2, 0.62, 0], 'snap'], [T_RESUME, [0.2, 0.62, 0]], [T_DOWN, [0.05, 0.5, 0], 'io'], [DUR, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [0.62, [-0.05, 0.5, 0]], [T_LAND, [-0.1, 0.6, 0], 'snap'], [T_RESUME, [-0.1, 0.6, 0]], [T_DOWN, [-0.05, 0.5, 0], 'io'], [DUR, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [0.3, 1], [2.9, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.9, 1], [DUR, 0]],
    ball: BALL, ballOn: [[0, 1]],
    ballRot: [[0, 0], [T_REL, 0], [2.02, 3.2, 'out'], [T_RESUME, 3.3], [2.5, 0, 'io'], [DUR, 0]],
    hair: [[0, 1], [T_FREEZE, 1], [T_FREEZE + 0.02, 0, 'hold'], [T_RESUME, 0], [T_RESUME + 0.02, 1, 'hold'], [DUR, 1]],
    // the shooting hand: up with the ball, then the held follow-through (the wrist snapped down) while time is stopped
    fn: (Pm, p, T, R, s) => {
      if (T < T_REL || T > 2.5) return;
      const k = T < T_RESUME ? sat((T - T_REL) / 0.06) : 1 - sat((T - T_RESUME) / 0.14);
      if (k > 0) H(Pm, s, lerp(0.45, 0.78, k), s * 0.18, lerp(2.4, 2.75, k), 1, 0);
    },
  },

  // ---------------------------------------------------------------- the camera: wide on the rim, a slow push, frozen dead
  lens: {
    z: [[0, 1], [0.4, 0.76, 'crit'], [0.52, 0.78], [T_LAND, 1.2, 'push'], [T_DIP, 1.35, 'io'], [T_REL, 1.72, 'io'], [T_FREEZE, 1.78, 'snap'], [T_RESUME, 1.8, 'lin'], [T_DOWN, 1.4, 'io'], [2.85, 1.25, 'crit'], [DUR - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.4, 'pair:rim', 'crit'], [0.52, 'pair:rim'], [0.95, 'hero', 'io'], [T_DOWN, 'hero'], [2.8, 'pair:rim', 'crit'], [2.95, 'pair:rim'], [DUR - 0.08, 'hero', 'io']],
    roll: [[0, 0], [T_REL, 0], [T_FREEZE, -1.6, 'snap'], [T_RESUME, -1.6], [T_DOWN, 0.8, 'io'], [2.9, 0, 'out3']],
    fz: [[0, 3.0], [T_LAND, 2.8], [1.6, 3.4, 'io'], [T_REL, 5.2, 'io'], [T_RESUME, 5.3], [T_DOWN, 3.2, 'io'], [DUR, 3.0]],
  },
  shake: [{ t: T_BEAT3, amp: 0.9, f: 7, d: 8 }],
  kick: [{ t: T_LAND, amp: 3, dir: 'down', f: 10 }, { t: 1.5, amp: 0.9, dir: 'down', f: 6 }, { t: T_FREEZE, amp: 2.2, dir: 'up', f: 14, damp: 0.7 }, { t: T_DOWN, amp: 2.2, dir: 'down', f: 10 }],

  // ---------------------------------------------------------------- light: cold, then grey (time stopped), then warm again
  stage: {
    col: '#06080c',
    dark: [[0, 0], [0.4, 0.4, 'out'], [0.52, 0.45], [T_LAND, 0.72, 'io'], [T_REL, 0.82], [T_FREEZE, 0.5, 'hold'], [T_RESUME, 0.55], [T_DOWN, 0.78, 'io'], [2.85, 0.6], [DUR - 0.06, 0, 'io']],
    pool: [[0, 70], [0.52, 84], [T_LAND, 44, 'io'], [T_REL, 34], [T_FREEZE, 70, 'hold'], [T_RESUME, 70], [T_DOWN, 40, 'io'], [T_BEAT3, 58, 'snap'], [DUR - 0.06, 80]],
    mono: [[0, 0], [0.5, 0], [T_LAND, 0.35, 'io'], [T_REL, 0.55], [T_FREEZE, 1, 'snap'], [T_BEAT3 - 0.01, 1], [T_BEAT3 + 0.08, 0, 'out']],
    wash: { col: '#cfe2f4', a: [[0, 0], [T_REL, 0], [T_FREEZE, 0.14, 'snap'], [T_RESUME, 0.1], [T_DOWN, 0, 'io']] },
    bars: [[0, 0], [0.3, 0.1, 'out3'], [2.85, 0.1], [DUR - 0.06, 0, 'io']],
    rimCol: P.ice, rim: [[0, 0], [0.5, 0.3], [T_LAND, 0.55], [T_REL, 0.8], [T_FREEZE, 1, 'snap'], [T_RESUME, 1], [T_BEAT3, 0.6, 'io'], [DUR - 0.06, 0]],
    // the floor light beats crimson with his heart
    floorCol: P.mid, floor: [[0, 0], [T_LAND - 0.01, 0.1], [T_LAND, 0.55, 'snap'], [1.1, 0.15], [1.49, 0.12], [1.5, 0.5, 'snap'], [1.8, 0.12], [T_FREEZE, 0, 'snap'], [T_BEAT3 - 0.01, 0], [T_BEAT3, 0.6, 'snap'], [2.95, 0.15], [DUR, 0]],
    floorR: [[0, 3], [T_LAND, 4, 'snap'], [T_BEAT3, 5, 'snap'], [DUR, 3]],
    vignCol: '#04060a', vign: [[0, 0], [0.5, 0.5], [T_FREEZE, 0.8, 'snap'], [T_RESUME, 0.8], [2.85, 0.5], [DUR - 0.06, 0]],
  },
  aura: {
    k: [[0, 0], [T_LAND, 0.15, 'io'], [T_REL, 0.4, 'io'], [T_FREEZE, 0, 'snap'], [T_RESUME, 0], [T_BEAT3, 0.6, 'snap'], [2.95, 0.3], [DUR - 0.04, 0, 'io']],
    h: 7, amp: 0.3, speed: 0.5, side: 1, w: 1, alpha: 0.55, cols: [P.ice, P.frost, P.cold, P.steel],
  },
  // (no flat frame: the climax is the frame freezing over - frostFrame - round the stopped world)

  // every foot contact: a crisp dust puff (fundamentals); frost comes off the jump stop's two plants
  plant: { sfx: 'live.clutch.plant', v: 0.75,
    fx: [{ d: 0.6, pass: 'split', tag: 'dust', fn: (g, lt, C, it) => g.dust({ x: it.x, y: it.y, lt, n: 5, seed: C.seed + 30 + it.plant.i, r0: [0.1, 0.3], r1: [0.8, 1.4], life: [0.3, 0.55], size: [1, 2], cols: ['#cfd6dc', '#6a7680'], alpha: 0.45, rise: 0.25, split: true }) }] },
  cues: [
    { t: 0.0, sfx: 'live.clutch.room', v: 0.8 },
    ...TICKS.map((t, i) => ({ t, sfx: 'live.clutch.tick', v: 0.55 + i * 0.05, pitch: 1 - i * 0.03 })),
    { t: T_HOP, sfx: 'live.clutch.hop', v: 0.7 },
    ...BEATS.map(([t, k]) => ({ t, sfx: `live.clutch.${k}`, v: k === 'lub' ? 0.95 : 0.7 })),
    { t: 1.6, sfx: 'live.clutch.rise', v: 0.7 },
    { t: T_FREEZE, sfx: 'live.clutch.freeze', v: 1 },
    { t: T_RESUME, sfx: 'live.clutch.rewind', v: 0.85 },
    { t: 2.4, ghost: { col: P.frost, tint: 0.7, life: 0.3, alpha: 0.4, hold: 0.04 }, at: 2.38 },
    { t: 2.46, ghost: { col: P.frost, tint: 0.7, life: 0.3, alpha: 0.35, hold: 0.04 }, at: 2.44 },
    { t: 2.52, ghost: { col: P.frost, tint: 0.7, life: 0.3, alpha: 0.3, hold: 0.04 }, at: 2.5 },
    { t: T_TITLE, sfx: 'live.clutch.title', v: 0.85 },
  ],

  // ---------------------------------------------------------------- effects: the clock, the frost, the heart
  fx: [
    // -- the clock face: twelve ticks (12 toward the rim, longer and crimson), drawn on in turn, gone after the rewind
    { t: 0.12, d: DUR - 0.12 + 0.4, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = plan(C), T = lt + 0.12, out = 1 - sat((T - 2.7) / 0.45), frz = T >= T_FREEZE && T < T_RESUME;
      for (let i = 0; i < 12; i++) {
        const a = k.a12 + (i / 12) * TAU, on = sat((T - 0.12 - i * 0.025) / 0.12) * out; if (on <= 0) continue;
        const r0 = i === 0 ? CR - 0.95 : i % 3 ? CR - 0.38 : CR - 0.62, cs = Math.cos(a), sn = Math.sin(a);
        g.lineW(C.x + cs * r0, C.y + sn * r0, 0, C.x + cs * CR, C.y + sn * CR, 0, i === 0 ? P.mid : frz ? P.ice : P.frost, i % 3 ? 1 : 2, on * (frz ? 1 : 0.8));
      }
      // the rim of the face: a thin dashed circle
      g.ring({ x: C.x, y: C.y, r: CR + 0.2, w: 1, col: frz ? P.ice : P.frost, alpha: 0.55 * sat((T - 0.3) / 0.3) * out, kind: 'dash', n: 36, frac: 0.45, rot: k.a12 });
      // the hand (from his feet) and its short counterweight
      const ha = k.a12 + handAng(T), hk = sat((T - 0.3) / 0.15) * out;
      g.floorLine({ x0: C.x, y0: C.y, x1: C.x + Math.cos(ha) * (CR - 0.2), y1: C.y + Math.sin(ha) * (CR - 0.2), u: 1, col: P.core, w: 1, glow: P.ice, alpha: hk });
      g.lineW(C.x, C.y, 0, C.x - Math.cos(ha) * 0.5, C.y - Math.sin(ha) * 0.5, 0, P.cold, 1, hk);
    } },
    // the tick the hand just passed lights for a beat (the sweep reads even in a still frame)
    { t: 0.3, d: T_REL - 0.3, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = plan(C), T = lt + 0.3, h = handAng(T), i = ((Math.ceil((-h / TAU) * 12) % 12) + 12) % 12, a = k.a12 + (i / 12) * TAU;
      g.lineW(C.x + Math.cos(a) * (CR - 0.7), C.y + Math.sin(a) * (CR - 0.7), 0, C.x + Math.cos(a) * (CR + 0.05), C.y + Math.sin(a) * (CR + 0.05), 0, P.core, 2, 0.9);
    } },
    // -- the heartbeats: a thin crimson ring out of his feet for each lub, a fainter one for each dub
    ...BEATS.map(([t, kd], i) => ({ t, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.hx, y: C.hy, lt, dur: 0.42, r0: 0.5, r1: kd === 'lub' ? 3.2 : 2.2, w0: kd === 'lub' ? 2 : 1, w1: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep], seed: C.seed + i }) })),
    // -- the frost: crystals growing out of both plants of the jump stop, brightest as time stops, shattered on the beat
    { t: T_LAND, d: T_BEAT3 - T_LAND + 0.3, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const k = plan(C), T = lt + T_LAND, grow = Math.pow(sat((T - T_LAND) / 1.05), 0.6), frz = T >= T_FREEZE && T < T_RESUME;
      const a = (frz ? 1 : 0.75) * (1 - sat((T - T_BEAT3) / 0.12));
      k.feet.forEach((f, j) => { for (let i = 0; i < 5; i++) frost(g, f.x, f.y, (i / 5) * TAU + hsh(C.seed, i, j) * 0.9, 1.3 + hsh(C.seed, i, j + 4) * 1.1, grow * (frz ? 1.15 : 1), C.seed + i * 7 + j, a); });
    } },
    // the frost answers the freeze: a white-cold flash on the floor, a jagged ring snapped round him
    { t: T_FREEZE, d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.22, r0: 0.4, r1: CR + 0.6, w0: 2, w1: 1, ease: 'out5', kind: 'jagged', jag: 0.25, seed: C.seed + 8, cols: [P.core, P.ice, P.frost], alpha: 1 - sat((lt - 0.3) / 0.3) }) },
    // the shatter: ice chips thrown up off the floor on the heartbeat that brings the colour back
    { t: T_BEAT3, d: 0.9, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 9, shape: 'shard', r: [0.4, 2.2], z: 0.1, radial: true, speed: [1.5, 4], up: [3, 7], grav: 22, rest: 0.25, life: [0.5, 0.85], size: [1, 2], spin: 8, cols: [P.core, P.ice, P.frost, P.cold], core: P.core, shadow: true, split: true }) },
    // -- THE CLIMAX: the picture freezes over from its edges as the hand hits 12 (0.09 s), holds while time is stopped,
    // draws back to the edges as time runs back, and is gone on the heartbeat that brings the colour back
    { t: T_FREEZE - 0.01, d: T_BEAT3 - T_FREEZE + 0.12, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const T = lt + T_FREEZE - 0.01, grow = T < T_RESUME ? Math.pow(sat((T - T_FREEZE + 0.01) / 0.1), 0.5) * (1 + 0.06 * sat((T - T_FREEZE - 0.1) / 0.3)) : 1.06 - 0.6 * sat((T - T_RESUME) / (T_DOWN - T_RESUME));
      frostFrame(g, C, Math.min(1, grow), 1 - sat((T - T_BEAT3) / 0.06));
    } },
    // the heart that missed its beat: a crimson ring stopped dead halfway out of his feet, rimed with ice
    { t: T_FREEZE, d: T_RESUME - T_FREEZE + 0.12, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      const a = 1 - sat((lt - (T_RESUME - T_FREEZE)) / 0.12);
      g.ring({ x: C.x, y: C.y, r: 1.75, w: 2, col: P.mid, alpha: 0.9 * a });
      g.ring({ x: C.x, y: C.y, r: 1.75, w: 1, col: P.ice, alpha: 0.8 * a, kind: 'dash', n: 16, frac: 0.3, rot: 0.2 });
    } },
    // -- the ball frozen in the air: a cold halo of four points round it (it is the only thing lit) and fine rime
    { t: T_FREEZE, d: T_RESUME - T_FREEZE, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const b = C.joint ? C.joint('ball', SP) : { x: C.hx + C.m, y: C.hy, z: 9.3 };
      g.glow(b.x, b.y, b.z, 9, P.ice, 0.5, 1, 2);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; g.lineW(b.x + Math.cos(a) * 0.55, b.y, b.z + Math.sin(a) * 0.55, b.x + Math.cos(a) * 0.85, b.y, b.z + Math.sin(a) * 0.85, P.ice, 1, 0.9); }
    } },
    { t: T_FREEZE, d: T_RESUME - T_FREEZE, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx, y: C.hy, z: [0.5, 8], lt: 0.4, n: 18, seed: C.seed + 11, shape: 'px', r: [0.4, 2.6], radial: false, up: [0.2, 0.6], life: [1, 1.4], size: 1, cols: [P.core, P.ice, P.frost], split: true, fade: false }) },
    // -- the release: a white glint at the real shooting hand, a thin line up from it (the shot's first inch)
    { t: T_REL, d: 0.2, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', SP) : { x: C.hx, y: C.hy, z: 7.5 }; g.glint({ x: h.x, y: h.y, z: h.z + 0.3, lt, dur: 0.2, r: 4, col: P.core, glow: P.ice }); } },
    // -- the rewind: cold streaks running backwards down the ball's path
    { t: T_RESUME, d: T_DOWN - T_RESUME + 0.1, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const a = 1 - sat((lt - 0.15) / 0.12);
      for (let i = 0; i < 3; i++) { const u0 = sat(lt / 0.2 - i * 0.15), z0 = lerp(9.3, 4, u0); g.lineW(C.hx + C.m * (0.9 - i * 0.12), C.hy, z0 + 1.2, C.hx + C.m * (0.85 - i * 0.12), C.hy, z0, i ? P.frost : P.ice, 1, a); }
    } },
    // (the tail: the clock's 12 left on the floor, crimson, fading)
    { t: T_BEAT3, d: DUR - T_BEAT3 + 1.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const k = plan(C), a = 0.7 * (1 - sat((lt - 0.8) / 1.2)); g.lineW(C.x + Math.cos(k.a12) * (CR - 0.55), C.y + Math.sin(k.a12) * (CR - 0.55), 0, C.x + Math.cos(k.a12) * CR, C.y + Math.sin(k.a12) * CR, 0, P.mid, 2, a); } },
  ],

  // ---------------------------------------------------------------- sound: a clock, a heart, ice (and silence when time stops)
  sounds: {
    'live.clutch.room': (s) => { s.noise(1.6, { type: 'bandpass', f0: 2600, q: 0.5, gain: 0.014, attack: 0.5 }); s.osc('sine', 55, 55, 1.6, { gain: 0.02, attack: 0.6 }); return 1.6; },
    'live.clutch.tick': (s) => { s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.12, attack: 0.0003 }); s.osc('square', 3150, 3150, 0.012, { gain: 0.02, lp: 6500 }); s.osc('sine', 1600, 1600, 0.03, { gain: 0.015, at: 0.002 }); return 0.04; },
    'live.clutch.hop': (s) => { s.sweep(600, 1300, 0.12, { gain: 0.05, q: 1.4 }); s.osc('square', 2200, 2450, 0.04, { gain: 0.022, lp: 5000, at: 0.24 }); return 0.3; },
    'live.clutch.plant': (s) => { s.osc('square', 2100, 2350, 0.04, { gain: 0.022, lp: 5000 }); s.osc('sine', 100, 52, 0.09, { gain: 0.24 }); s.noise(0.03, { type: 'lowpass', f0: 1200, gain: 0.12, attack: 0.0004 }); return 0.12; },
    'live.clutch.lub': (s) => { s.osc('sine', 64, 38, 0.16, { gain: 0.42 }); s.noise(0.06, { type: 'lowpass', f0: 170, gain: 0.2, attack: 0.002 }); return 0.18; },
    'live.clutch.dub': (s) => { s.osc('sine', 82, 50, 0.11, { gain: 0.3 }); s.noise(0.04, { type: 'lowpass', f0: 220, gain: 0.14, attack: 0.002 }); return 0.13; },
    'live.clutch.rise': (s) => { s.sweep(500, 2400, 0.3, { gain: 0.05, q: 1.2 }); s.osc('triangle', 330, 660, 0.3, { gain: 0.02, attack: 0.2 }); return 0.32; },
    // time stops: a cold bell cluster (inharmonic), a thin crackle of frost, a sub drop, then nothing
    'live.clutch.freeze': (s) => { s.bell(2637, 1.0, { gain: 0.05, index: 3, ratio: 1.41 }); s.bell(3951, 0.8, { gain: 0.03, index: 2.4, ratio: 1.41, at: 0.01 }); s.crackle(0.35, { rate: 40, f0: 6500, gain: 0.05 }); s.osc('sine', 90, 30, 0.3, { gain: 0.3 }); return 1.0; },
    // time runs back: a reversed swell (it grows into its end) and a pitch falling under it
    'live.clutch.rewind': (s) => { s.noise(0.22, { type: 'bandpass', f0: 600, f1: 4200, q: 1.1, gain: 0.08, attack: 0.2 }); s.osc('sawtooth', 820, 240, 0.22, { gain: 0.02, lp: 1800, attack: 0.15 }); return 0.24; },
    'live.clutch.title': (s) => { s.osc('sine', 82, 41, 0.5, { gain: 0.26 }); s.osc('triangle', 659, 659, 0.35, { gain: 0.03, at: 0.02 }); s.osc('triangle', 988, 988, 0.3, { gain: 0.02, at: 0.04 }); s.noise(0.008, { type: 'highpass', f0: 4200, gain: 0.1, at: 0.3, attack: 0.0003 }); return 0.55; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Clutch 3): the clock and the cold
// A clock face of ticks at his feet; every beat ticks; the release frosts over; the make is the buzzer: the hand sweeps
// the whole face in a blink, twelve ice spikes stand up round it and burst, the screen frosts over at its edges for
// a moment, frost crystals run across the floor and a heartbeat ring goes out (no flat finish frame: impactFrames off).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const clock = (t, d, o) => it(t, d, 'ground', (g, lt, C, b) => {
  const on = sat(lt / 0.15), out = 1 - sat((lt - d + 0.25) / 0.25), r = o.r;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU - Math.PI / 2, r0 = i === 0 ? r - 0.45 : i % 3 ? r - 0.15 : r - 0.28; g.lineW(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0, 0, b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, 0, i === 0 ? P.mid : P.ice, i % 3 ? 1 : 2, on * out * sat(on * 12 - i)); }
  if (o.sweep) { const ha = -Math.PI / 2 + TAU * sat(lt / o.sweep); g.lineW(b.x, b.y, 0, b.x + Math.cos(ha) * (r - 0.2), b.y + Math.sin(ha) * (r - 0.2), 0, P.core, 1, out); }
}, 'waves');
const heart = (t, dur, r1, w0) => it(t, dur, 'ground', (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur, r0: 0.4, r1, w0, w1: 1, ease: 'out3', cols: [P.hot, P.mid, P.deep] }), 'waves');
const rime = (t, d, n, L) => it(t, d, 'ground', (g, lt, C, b) => { const gr = Math.pow(sat(lt / 0.35), 0.6), a = 1 - sat((lt - d * 0.6) / (d * 0.4)); for (let i = 0; i < n; i++) frost(g, b.x, b.y, (i / n) * TAU + hsh(b.seed, i) * 0.6, L * (0.7 + 0.5 * hsh(b.seed, i, 1)), gr, b.seed + i, a); }, 'ground');
const ice = (t, d, o) => it(t, d, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, split: true, shape: 'shard', ...o, seed: b.seed + (o.sd || 0), z: Array.isArray(o.z) ? [o.z[0] + b.z, o.z[1] + b.z] : (o.z ?? 0) + b.z }), 'debris');
// the buzzer's ice: a spike of ice standing up at each of the clock's twelve ticks (the 12 crimson-cored), grown in
// turn round the face as the hand sweeps, then burst into shards
const spikes = (t, d, r) => it(t, d, 'split', (g, lt, C, b) => {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU - Math.PI / 2, x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r;
    if (g.pass === 'back' ? Math.sin(a) > 0 : Math.sin(a) <= 0) continue;
    const u = sat((lt - i * 0.022) / 0.08), out = 1 - sat((lt - 0.42) / 0.08), h = (i === 0 ? 3.4 : i % 3 ? 1.6 : 2.4) * (0.8 + 0.4 * hsh(b.seed, i)) * u;
    if (h * out <= 0.05) continue;
    g.taper({ x0: x, y0: y, z0: 0, x1: x + Math.cos(a) * 0.15, y1: y, z1: h, w0: i % 3 ? 3 : 4, w1: 1, col: P.ice, cols: [P.cold, P.ice, P.core], alpha: out });
    g.lineW(x, y, 0, x, y, h * 0.7, i === 0 ? P.mid : P.core, 1, out);
    g.pool({ x: x + 0.3, y: y + 0.1, r: 0.25, col: '#000000', alpha: 0.3 * out * u });
  }
}, 'debris');
const glint = (t, dur, o) => it(t, dur, 'front', (g, lt, C, b) => g.glint({ x: b.x, y: b.y, z: b.z + (o.z ?? 3.6), lt, dur, r: o.r ?? 5, col: o.col, glow: o.glow }), 'light');
function kit(P2) {
  return {
    stage: { dark: 0.38, pool: 46, rim: 0.6, rimCol: P2.ice, floor: 0.16, floorCol: P2.mid },
    trail: { col: P2.frost, tint: 0.65, life: 0.3, alpha: 0.35 },
    fx: [],
    start: () => [clock(0, 1.4, { r: 1.9 }), heart(0, 0.4, 2.4, 2), glint(0.02, 0.18, { col: P2.core, glow: P2.ice, r: 4 })],
    step: () => [it(0, 0.12, 'ground', (g, lt, C, b) => g.lineW(b.x, b.y - 1.6, 0, b.x, b.y - 1.9, 0, P2.ice, 2, 1 - lt / 0.12), 'waves')],
    hit: () => [rime(0, 0.9, 5, 1.4), heart(0.02, 0.36, 2.0, 1), ice(0, 0.6, { n: 8, z: [3, 5], speed: [1, 3], up: [1, 3], grav: 10, life: [0.3, 0.5], size: [1, 2], cols: [P2.core, P2.ice, P2.frost], core: P2.core })],
    finish: () => [
      clock(0, 1.1, { r: 2.6, sweep: 0.3 }),
      spikes(0, 0.6, 2.6),
      it(0.02, 0.62, 'front', (g, lt, C) => frostFrame(g, C, Math.pow(sat(lt / 0.1), 0.5), 1 - sat((lt - 0.4) / 0.2), 1, [g.cam.x + g.W / 2, g.cam.y + g.H / 2]), 'light'),
      ice(0.48, 0.9, { n: 14, z: [0.5, 2.5], speed: [1.5, 4], up: [2, 5], grav: 20, rest: 0.25, life: [0.4, 0.8], size: [1, 2], spin: 8, cols: [P2.core, P2.ice, P2.frost], core: P2.core, shadow: true, sd: 3, r: [2.3, 2.8] }),
      rime(0.04, 1.6, 9, 2.6),
      heart(0.3, 0.5, 4.6, 2), heart(0.44, 0.45, 3.2, 1),
      ice(0.3, 1.0, { n: 18, z: [0.1, 1.5], speed: [2, 6], up: [3, 7], grav: 20, rest: 0.25, life: [0.5, 0.9], size: [1, 2], spin: 8, cols: [P2.core, P2.ice, P2.frost, P2.cold], core: P2.core, shadow: true }),
      glint(0.3, 0.26, { col: P2.core, glow: P2.ice, r: 7 }),
    ],
    dash: () => [it(0, 0.5, 'ground', (g, lt, C, b) => { const a = 1 - sat(lt / 0.5); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P2.ice, w: 1, alpha: a, glow: P2.frost }); frost(g, b.x1, b.y1, Math.atan2(b.y1 - b.y, b.x1 - b.x), 1, sat(lt / 0.2), b.seed, a); }, 'waves')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'clutch live sfx'); }
  // (no shared flat finish frame: the make is the buzzer - the clock's spikes and the frosted screen)
  registerUlt('clutch', kit, { impactFrames: false });
  return script;
}
export default script;
