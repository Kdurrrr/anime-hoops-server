// CHUCK's Awakening, "THE WORST EGOIST", as a live cinematic with the real player, and his live ultimate overlay
// (Let Me Cook!). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page
// only (registerLiveScript, live.addScript for its sounds, registerUlt): the sim / the room server never import this
// file, so no presentation code is reachable from net/room.js. Nothing in src/anime/live is edited. Presentation only:
// no body, ball or score is touched.
//
// (q14) The idea: A 50/50 AND THE NERVE TO NOT CARE. Unpredictable streetball confidence, played for the timing.
//   ESTABLISHMENT 0 - 0.5     wide on him and the rim: he points at it (calling his shot)
//   ANTICIPATION  0.5 - 1.75  he flicks a gold coin off his thumb, high (the camera tilts up after it) - and brushes
//                             off his shoulder, not looking. The coin comes down and BONKS off his head. Deadpan: a
//                             hard cut in close, the colour drains, nobody moves (the losing tease). The coin, still
//                             bouncing, drops - and he catches it on the back of his hand without looking.
//   ESCALATION    1.75 - 2.45 the slap over it; he peeks: HEADS (the coin flashes gold). The frame splits down a
//                             jagged seam through him: one half stays cold and grey (the other outcome), the other
//                             half catches fire
//   CLIMAX        2.45        the heat takes the whole frame - the seam sweeps across the cold half, a whip to the
//                             side, he throws his arms out, chin up; flames climb his outline; heat columns
//   AFTERMATH     2.45 - 3.0  a shrug, palms up (of course); the title; he flicks the coin away - it lands and spins
//                             on the boards, wobbling down flat, its shadow under it; embers
//   RETURN        3.0 - 3.4   home
// No silhouette on a flat colour, no radial lines: a coin, a split frame, real fire on the real body.
// The palette is the request's (warm orange, golden yellow, white, dark reddish-brown).
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { sat, lerp, EASE, TAU } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFFDF4', hot: '#FFC83A', mid: '#FF8A1F', deep: '#C2401A', dark: '#5A2410', ink: '#1C0A04', bright: '#FFC83A', gold: '#FFD84A', goldD: '#A8701A', cold: '#6C7A8C' };
const HOLD = 'hold';
const DUR = AWAKEN.hold;                                    // 3.4 (= the room's hold)
const T_POINT = 0.15, T_FLIP = 0.62, T_BRUSH = 0.85, T_BONK = 1.3, T_CATCH = 1.75, T_SLAP = 1.82, T_PEEK = 2.05, T_SEAM = 2.2, T_IGN = 2.45, T_TITLE = 2.55, T_TOSS = 2.78, T_LAND = 2.98, T_BACK = 3.1;
const J0 = {}, J1 = {}, J2 = {};
const jt = (C, name, out, z = 4) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = z), out));
const arc = (a, b, u, h) => a + (b - a) * u + 4 * h * u * (1 - u);

// the coin: a gold disc with a rim (its thickness) that turns: w = |cos(spin)| of its width. Volume: the dark rim one
// pixel under, the face, a lit edge. A shadow on the boards under it (smaller and fainter the higher it is).
function coin(g, x, y, z, spin, k = 1, flat = 0, R = 0.48) {
  if (k <= 0.02) return;
  g.pool({ x, y, r: 0.32 * (1 - sat(z / 14)) + 0.08, col: '#000000', alpha: 0.35 * k * (1 - 0.6 * sat(z / 14)), dither: true });
  const cw = Math.abs(Math.cos(spin)), rx = Math.max(0.06, R * lerp(cw, 1, flat)), ry = R * lerp(1, 0.62, flat);
  g.pool({ x, y, z: z - 0.12, r: rx, sq: ry / rx, col: P.goldD, alpha: k });
  g.pool({ x, y, z, r: rx, sq: ry / rx, col: cw > 0.5 || flat > 0.5 ? P.gold : P.hot, alpha: k });
  if (rx > 0.15) g.pool({ x: x - rx * 0.25, y, z: z + ry * 0.25, r: rx * 0.35, sq: 1, col: P.core, alpha: 0.8 * k });
}
// where the coin is at time T (the real joints at this frame): null when not shown
function coinAt(C, T, o) {
  if (T < T_FLIP - 0.02 || T > DUR + 1.6) return null;
  const hs = jt(C, 'handS', J0, 3), hw = jt(C, 'handW', J1, 3), hd = jt(C, 'head', J2, 5.6), m = C.m || 1;
  o.flat = 0; o.k = 1;
  if (T < T_FLIP) { o.x = hs.x; o.y = hs.y; o.z = hs.z + 0.2; o.spin = 0; return o; }
  if (T < T_BONK) {           // up off the thumb, high, and down onto his head
    const u = (T - T_FLIP) / (T_BONK - T_FLIP);
    o.x = lerp(hs.x, hd.x, u); o.y = lerp(hs.y, hd.y, u); o.z = arc(hs.z + 0.2, hd.z + 0.75, u, 7.5); o.spin = (T - T_FLIP) * 34; return o;
  }
  if (T < T_CATCH) {          // the bonk: off his head, a little hop to the side, down onto the back of his hand
    const u = (T - T_BONK) / (T_CATCH - T_BONK), bx = hd.x + m * 0.9;
    o.x = u < 0.5 ? lerp(hd.x, bx, u * 2) : lerp(bx, hw.x, (u - 0.5) * 2); o.y = lerp(hd.y, hw.y, u); o.z = arc(hd.z + 0.75, hw.z + 0.2, u, 1.6); o.spin = (T - T_BONK) * 22; return o;
  }
  if (T < T_TOSS) { o.x = hw.x; o.y = hw.y; o.z = hw.z + 0.2; o.spin = 0; o.flat = 1; o.k = T > T_SLAP && T < T_PEEK ? 0 : 1; return o; }
  // the toss: away onto the boards, then it spins on its edge and wobbles down flat
  const lx = C.x + m * 1.8, ly = C.y + 0.7;
  if (T < T_LAND) { const u = (T - T_TOSS) / (T_LAND - T_TOSS); o.x = lerp(hw.x, lx, u); o.y = lerp(hw.y, ly, u); o.z = arc(hw.z + 0.2, 0.34, u, 1.2); o.spin = (T - T_TOSS) * 30; return o; }
  const v = T - T_LAND, settle = sat(v / 1.3);
  o.x = lx; o.y = ly; o.z = 0.34 * (1 - settle) + 0.12; o.spin = v * lerp(26, 4, settle); o.flat = Math.pow(settle, 1.5); o.k = 1 - sat((T - DUR - 1.2) / 0.4); return o;
}
// the split: a jagged vertical seam through him (screen space), the cold half desaturated and cooled, the hot half
// warmed. side: +1 cold on the right. sweep 0..1 moves the seam across the cold half (the heat taking the frame).
function split(g, C, T, k, sweep) {
  // (the pass's canvas is translated: the visible rectangle in the canvas's own units)
  const c = g.c, M = (c.getTransform && c.getTransform()) || { a: 1, d: 1, e: 0, f: 0 }, side = (C.m || 1) > 0 ? 1 : -1;
  const L0 = -M.e / M.a, T0 = -M.f / M.d, W = (c.canvas?.width || 480) / M.a, H = (c.canvas?.height || 270) / M.d, R0 = L0 + W;
  const x0 = Math.round(g.X(C.hx)), sx = Math.round(lerp(x0, side > 0 ? R0 + 8 : L0 - 8, EASE.in3(sweep)));
  const cx0 = side > 0 ? sx : L0, cw = side > 0 ? R0 - sx : sx - L0;
  if (cw > 0) {
    c.globalCompositeOperation = 'saturation'; c.globalAlpha = 0.9 * k; c.fillStyle = '#808080'; c.fillRect(cx0, T0, cw, H);
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.55 * k; c.fillStyle = '#7d8fae'; c.fillRect(cx0, T0, cw, H);
    c.globalCompositeOperation = 'source-over';
  }
  const hx0 = side > 0 ? L0 : sx, hw = side > 0 ? sx - L0 : R0 - sx;
  if (hw > 0) { c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.35 * k; c.fillStyle = P.mid; c.fillRect(hx0, T0, hw, H); c.globalCompositeOperation = 'source-over'; }
  // the seam itself: a jagged burning line, white at the core
  if (sweep < 1) for (let y = Math.floor(T0); y < T0 + H; y += 3) {
    const j = Math.round(Math.sin(y * 0.37 + T * 23) * 2 + Math.sin(y * 0.11 - T * 9) * 2);
    c.globalAlpha = k; c.fillStyle = P.mid; c.fillRect(sx + j - 1, y, 3, 3); c.fillStyle = P.core; c.fillRect(sx + j, y, 1, 3);
  }
  c.globalAlpha = 1;
}

const script = {
  id: 'chuck', name: AWAKEN.cine, dur: DUR, tail: 2.2, pal: P,
  title: { t: T_TITLE, d: 0.85, text: AWAKEN.name, scale: 2, y: 0.8, pal: ['#ffffff', P.mid], bar: P.deep },

  // ---------------------------------------------------------------- the body: point; flick; brush; bonk; catch; peek; fire; shrug
  body: {
    face: [[0, 0.1], [T_POINT, 0.2, 'io'], [T_BRUSH, -0.1, 'io'], [T_BONK, 0.1], [T_CATCH, 0.2, 'io'], [T_IGN, 0, 'snap'], [DUR, 0.1, 'io']],
    crouch: [[0, 0.05], [T_FLIP - 0.08, 0.15, 'io'], [T_FLIP, 0.05, 'snap'], [T_BONK - 0.01, 0.05], [T_BONK, 0.3, 'snap'], [T_BONK + 0.12, 0.18, 'out3'], [T_CATCH, 0.2], [T_IGN - 0.12, 0.35, 'io'], [T_IGN, 0.5, 'snap'], [T_TOSS, 0.2, 'out3'], [DUR, 0.1, 'io']],
    // cocky lean back while pointing and brushing; the bonk knocks it forward
    lf: [[0, 0], [T_POINT, -0.12, 'io'], [T_BRUSH, -0.18, 'io'], [T_BONK - 0.01, -0.18], [T_BONK, 0.14, 'snap'], [T_CATCH, 0.04, 'io'], [T_IGN, -0.15, 'snap'], [T_TOSS, -0.05], [DUR, 0, 'io']],
    lr: [[0, 0], [T_BRUSH, -0.1, 'io'], [T_BONK, -0.1], [T_BONK + 0.05, 0.06, 'snap'], [T_CATCH, 0, 'io'], [DUR, 0]],
    twist: [[0, 0], [T_POINT, 0.15, 'io'], [T_BRUSH, -0.2, 'io'], [T_BONK, -0.1], [T_CATCH, 0.1, 'io'], [T_IGN, -0.2, 'snap'], [T_TOSS, 0.15, 'io'], [DUR, 0, 'io']],
    // chin up (cocky); looks at his shoulder while brushing (not at the coin); the bonk snaps the head down, and HOLDS
    // (the deadpan); looks down at the hand to peek; chin up at the camera on the fire
    nod: [[0, 0], [T_POINT, -0.3, 'io'], [T_BRUSH, 0.2, 'io'], [T_BONK - 0.01, 0.15], [T_BONK, 0.65, 'snap'], [T_BONK + 0.08, 0.45, 'out3'], [T_CATCH - 0.05, 0.45, HOLD], [T_CATCH, 0.35, 'io'], [T_PEEK, 0.55, 'io'], [T_SEAM + 0.1, 0.0, 'io'], [T_IGN, -0.45, 'snap'], [T_TOSS, -0.15, 'out3'], [DUR, 0, 'io']],
    jit: [[0, 0], [T_BONK - 0.01, 0], [T_BONK, 0.05, HOLD], [T_BONK + 0.08, 0], [T_IGN - 0.01, 0], [T_IGN, 0.04, HOLD], [T_IGN + 0.15, 0.01], [T_TOSS, 0]],
    wide: [[0, 0.1], [T_POINT, 0.25, 'io'], [T_BONK, 0.15], [T_IGN - 0.01, 0.2], [T_IGN, 0.7, 'snap'], [T_TOSS, 0.4, 'out3'], [DUR, 0.15, 'io']],
    // the strong hand: points at the rim; thumbs the coin; brushes the off shoulder twice; slaps over the catch; peeks;
    // a fist out on the fire; palm up in the shrug, flicking the coin away; down
    hS: [[0, [0.2, 0.5, -1.9]], [T_POINT, [1.1, 0.35, 0.95], 'out3'], [T_FLIP - 0.14, [0.6, 0.45, -0.4], 'io'], [T_FLIP, [0.75, 0.4, 0.35], 'snap'],
      [T_BRUSH, [0.45, -0.55, 0.9], 'io'], [T_BRUSH + 0.1, [0.5, -0.75, 0.4], 'snap'], [T_BRUSH + 0.22, [0.45, -0.55, 0.9], 'io'], [T_BRUSH + 0.32, [0.5, -0.75, 0.4], 'snap'],
      [T_BONK, [0.4, 0.5, -1.4], 'io'], [T_CATCH - 0.05, [0.5, 0.5, -1.2]], [T_SLAP, [0.75, 0.32, -0.45], 'snap'], [T_PEEK - 0.05, [0.75, 0.32, -0.45]], [T_PEEK + 0.08, [0.6, 0.55, 0.1], 'out3'],
      [T_IGN - 0.01, [0.55, 0.6, -0.2]], [T_IGN, [0.6, 1.45, -0.3], 'snap'], [T_TOSS - 0.12, [0.7, 1.1, -0.65], 'io'], [T_TOSS, [0.8, 1.0, -0.4], 'snap'], [DUR, [0.2, 0.5, -1.9], 'io']],
    // the off hand: down; out front palm-down for the catch; up with the coin to peek; out on the fire; the shrug
    hW: [[0, [0.2, 0.5, -1.9]], [T_BONK, [0.3, 0.5, -1.7]], [T_CATCH - 0.15, [0.75, 0.35, -0.55], 'out3'], [T_CATCH, [0.75, 0.35, -0.6], 'snap'], [T_PEEK, [0.8, 0.35, -0.35], 'io'],
      [T_IGN - 0.01, [0.7, 0.4, -0.3]], [T_IGN, [0.6, 1.45, -0.3], 'snap'], [T_TOSS - 0.15, [0.7, 1.1, -0.65], 'io'], [DUR, [0.2, 0.5, -1.9], 'io']],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.5, 0]], [T_BONK, [0.05, 0.5, 0]], [T_BONK + 0.05, [0.2, 0.55, 0], 'snap'], [T_IGN, [0.3, 0.85, 0], 'snap'], [DUR, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [T_IGN, [-0.3, 0.85, 0], 'snap'], [DUR, [-0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [3.2, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [3.2, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: wide on him and the rim; up after the coin; the deadpan cut in; the whip
  lens: {
    follow: 0.6, followZ: 0.4,
    z: [[0, 1], [0.3, 0.82, 'crit'], [T_FLIP, 0.9, 'io'], [T_BONK - 0.02, 1.08, 'io'], [T_BONK, 1.95, HOLD], [T_CATCH - 0.01, 1.98], [T_CATCH, 1.5, HOLD], [T_PEEK, 1.62, 'io'], [T_SEAM, 1.7, 'io'], [T_IGN - 0.01, 1.74], [T_IGN, 1.12, 'push'], [T_TOSS, 1.0, 'io'], [T_BACK, 0.98], [DUR - 0.05, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:rim', 'crit'], [T_FLIP, 'pair:rim'], [T_FLIP + 0.3, 'hero', 'io'], [T_TOSS, 'hero'], [T_LAND, 'pair:defender', 'crit'], [T_BACK, 'pair:defender'], [DUR - 0.06, 'hero', 'io']],
    // the tilt up after the coin, back down as it falls
    oy: [[0, 0], [T_FLIP, 0], [T_FLIP + 0.3, -0.2, 'out3'], [T_BONK - 0.05, 0, 'in'], [T_BONK, 0.02, HOLD], [T_CATCH, 0.06, HOLD], [T_IGN, 0, HOLD], [DUR, 0]],
    ox: [[0, 0], [T_BONK, 0, HOLD], [T_IGN - 0.01, 0], [T_IGN, 0.12, 'snap'], [T_IGN + 0.25, 0, 'out3'], [DUR, 0]],
    roll: [[0, 0], [T_FLIP + 0.3, -1.2, 'io'], [T_BONK, 0, HOLD], [T_CATCH, 1.4, HOLD], [T_SEAM, 2.2, 'io'], [T_IGN, -2.5, 'snap'], [T_IGN + 0.35, 0, 'out3'], [DUR, 0]],
    fz: [[0, 3.3], [T_FLIP + 0.3, 6.5, 'out3'], [T_BONK - 0.05, 4.2, 'in'], [T_BONK, 5.4, HOLD], [T_CATCH, 2.6, HOLD], [T_IGN, 3.4, HOLD], [DUR, 3.3, 'io']],
  },
  kick: [{ t: T_BONK, amp: 3, dir: 'down', f: 14 }, { t: T_SLAP, amp: 1.2, dir: 'down', f: 16 }, { t: T_IGN, amp: 10, dir: 'side', f: 8, damp: 0.5, roll: 1.2 }],
  shake: [{ t: T_IGN + 0.02, amp: 1.8, f: 17, d: 8 }],

  // ---------------------------------------------------------------- light: dim; the deadpan drains it; the fire
  stage: {
    col: '#140804',
    dark: [[0, 0], [0.3, 0.45, 'io'], [T_BONK - 0.01, 0.45], [T_BONK, 0.6, HOLD], [T_CATCH, 0.55, HOLD], [T_SEAM, 0.7, 'io'], [T_IGN, 0.4, HOLD], [T_BACK, 0.35], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [0.3, 46, 'io'], [T_BONK, 36, HOLD], [T_SEAM, 26], [T_IGN, 60, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_BONK - 0.01, 0], [T_BONK, 0.75, HOLD], [T_CATCH, 0.35, HOLD], [T_SEAM - 0.01, 0.2], [T_SEAM, 0, HOLD], [DUR, 0]],
    bars: [[0, 0], [0.3, 0.08, 'io'], [DUR - 0.3, 0.08], [DUR - 0.04, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [T_PEEK, 0], [T_SEAM, 0.6], [T_IGN, 1, HOLD], [T_BACK, 0.5], [DUR - 0.04, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_SEAM, 0.2], [T_IGN, 0.75, HOLD], [T_BACK, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_IGN, 6, HOLD], [DUR, 4]],
    heroTint: P.mid, heroTintA: [[0, 0], [T_IGN - 0.01, 0], [T_IGN, 0.35, HOLD], [T_IGN + 0.3, 0, 'out3']],
    vignCol: '#0a0402', vign: [[0, 0], [0.3, 0.6, 'io'], [DUR - 0.3, 0.6], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [T_SEAM, 0.2], [T_IGN - 0.01, 0.3], [T_IGN, 1.25, HOLD], [T_BACK, 0.6], [DUR - 0.05, 0, 'io']],
    h: 18, amp: 1.8, speed: 1.4, side: 3, w: 2, alpha: 0.85, cols: [P.core, P.hot, P.mid, P.deep, P.dark],
  },
  plant: { sfx: 'live.chuck.squeak', v: 0.5 },

  cues: [
    { t: 0.0, sfx: 'live.chuck.hush', v: 0.7 },
    { t: T_POINT, sfx: 'live.chuck.squeak', v: 0.6 },
    { t: T_FLIP, sfx: 'live.chuck.flip', v: 0.9 },
    { t: T_BRUSH + 0.1, sfx: 'live.chuck.brush', v: 0.6 },
    { t: T_BRUSH + 0.32, sfx: 'live.chuck.brush', v: 0.5, pitch: 1.1 },
    { t: T_BONK, sfx: 'live.chuck.bonk', v: 1 },
    { t: T_CATCH, sfx: 'live.chuck.catch', v: 0.8 },
    { t: T_SLAP, sfx: 'live.chuck.slap', v: 0.7 },
    { t: T_PEEK, sfx: 'live.chuck.heads', v: 0.8 },
    { t: T_SEAM, sfx: 'live.chuck.rip', v: 0.8 },
    { t: T_IGN, sfx: 'live.chuck.ignite', v: 1 },
    { t: T_LAND, sfx: 'live.chuck.spin', v: 0.6 },
    { t: T_IGN, ghost: { col: P.hot, tint: 0.7, life: 0.3, alpha: 0.5, add: true }, at: T_IGN - 0.1 },
  ],

  fx: [
    // -- the coin, all the way through (the real hands, the real head); its spin glints when it faces the light
    { t: T_FLIP - 0.02, d: DUR + 1.6 - T_FLIP, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = lt + T_FLIP - 0.02, o = coinAt(C, T, {}); if (!o) return;
      coin(g, o.x, o.y, o.z, o.spin, o.k, o.flat);
      if (T > T_FLIP && T < T_BONK && Math.cos(o.spin) > 0.97) g.glint({ x: o.x, y: o.y, z: o.z, lt: 0.06, dur: 0.12, r: 3, col: P.core, glow: P.hot });
    } },
    // -- the flick: a short gold streak off the thumb
    { t: T_FLIP, d: 0.25, pass: 'front', tag: 'sparks', fn: (g, lt, C) => { const h = jt(C, 'handS', J0, 3); g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 5, seed: C.seed + 1, shape: 'px', speed: [2, 4], up: [3, 6], grav: 10, life: [0.12, 0.22], size: 1, cols: [P.core, P.gold] }); } },
    // -- the brush off the shoulder: a few motes flicked off the off shoulder, each stroke
    ...[T_BRUSH + 0.1, T_BRUSH + 0.32].map((t, i) => ({ t, d: 0.35, pass: 'split', tag: 'dust', fn: (g, lt, C) => { const sh = jt(C, 'shW', J1, 4.6); g.parts({ x: sh.x, y: sh.y, z: sh.z, lt, n: 6, seed: C.seed + 2 + i, shape: 'px', speed: [2, 4], up: [0.5, 2], grav: 6, drag: 1.5, life: [0.2, 0.35], size: 1, cols: ['#e8dccc', '#9c8a76'], split: true }); } })),
    // -- the bonk: a small knock off his head - three tiny white ticks, no stars, no birds
    { t: T_BONK, d: 0.3, pass: 'front', tag: 'sparks', fn: (g, lt, C) => { const hd = jt(C, 'head', J2, 5.6), u = sat(lt / 0.2); for (let i = 0; i < 3; i++) { const a = -0.6 - i * 0.9, r = 0.5 + 0.5 * u; g.lineW(hd.x + Math.cos(a) * r, hd.y, hd.z + 0.8 + Math.sin(-a) * r * 0.7, hd.x + Math.cos(a) * (r + 0.35), hd.y, hd.z + 0.8 + Math.sin(-a) * (r + 0.35) * 0.7, P.core, 1, 1 - u); } } },
    // -- HEADS: the coin catches the light on the peek (a gold flare at the back of his hand)
    { t: T_PEEK + 0.05, d: 0.4, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = jt(C, 'handW', J1, 3); g.glint({ x: h.x, y: h.y, z: h.z + 0.3, lt, dur: 0.35, r: 7, col: P.core, glow: P.gold }); } },
    // -- THE SPLIT: the seam through him, one half cold and grey, the other catching fire; at the ignition the heat
    //    sweeps over the cold half
    { t: T_SEAM, d: T_IGN + 0.2 - T_SEAM, pass: 'front', tag: 'light', fn: (g, lt, C) => {
      const T = lt + T_SEAM, k = sat(lt / 0.05) * (1 - sat((T - T_IGN - 0.12) / 0.08)), sw = sat((T - T_IGN + 0.02) / 0.14);
      split(g, C, T, k, sw);
    } },
    // -- on the hot half before the ignition: little licks of flame up off the floor at his feet on that side
    { t: T_SEAM, d: T_IGN - T_SEAM, pass: 'split', tag: 'aura', fn: (g, lt, C) => g.parts({ x: C.x - (C.m || 1) * 0.6, y: C.y, lt, n: 10, seed: C.seed + 3, shape: 'ember', radial: false, r: [0.1, 0.9], up: [2, 4], turb: 0.3, life: [0.3, 0.5], loop: 0.4, size: [1, 2], cols: [P.core, P.hot, P.mid], split: true }) },
    // -- THE FIRE (T_IGN): flames climb his outline, heat columns round him, embers and a scorched ring
    { t: T_IGN, d: DUR - T_IGN + 0.6, pass: 'split', tag: 'aura', fn: (g, lt, C) => { const k = 1 - sat((lt - 0.6) / 0.6); g.flames({ x: C.hx, y: C.hy, r: 1.0, n: 10, h: 3.2 * (0.6 + 0.4 * k), seed: C.seed + 9, lt, cols: [P.core, P.hot, P.mid, P.deep], w: 2, amp: 1.8, speed: 1.4, k: 0.95 * k, split: true }); } },
    { t: T_IGN, d: 0.9, pass: 'split', tag: 'aura', fn: (g, lt, C) => { const k = 1 - sat((lt - 0.4) / 0.5); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, r = 2.2 + (i % 2) * 0.8; g.flames({ x: C.x + Math.cos(a) * r, y: C.y + Math.sin(a) * r * 0.62, r: 0.3, n: 3, h: 4.5 * EASE.out3(sat(lt / 0.15)) * k + 0.5, seed: C.seed + 20 + i, lt, cols: [P.core, P.hot, P.mid, P.deep], w: 2, amp: 1.2, speed: 1.8, k: 0.85 * k, split: true }); } } },
    { t: T_IGN, d: 1.2, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.5, 4], lt, n: 26, seed: C.seed + 4, shape: 'ember', speed: [2, 7], up: [3, 9], drag: 2, grav: 4, life: [0.6, 1.1], size: [1, 2], cols: [P.core, P.hot, P.mid, P.deep], glow: P.mid, glowK: 0.5, split: true }) },
    { t: T_IGN, d: DUR - T_IGN + 0.8, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const k = 1 - sat((lt - 1.0) / 0.8); g.ring({ x: C.x, y: C.y, r: 2.4, w: 2, col: P.dark, alpha: 0.7 * k }); g.pool({ x: C.x, y: C.y, r: 2.2, col: P.ink, alpha: 0.35 * k, dither: true }); } },
  ],

  // the timbre: streetball - a sneaker squeak, the coin's metal ting and its spin on the boards, a shoulder brush, a
  // hollow knock (the bonk), a skin slap, a flare and crackling fire. No bell-and-sine sting, no sub thump.
  sounds: {
    'live.chuck.hush': (s) => { s.noise(1.0, { type: 'bandpass', f0: 700, q: 0.6, gain: 0.03, attack: 0.3 }); s.osc('triangle', 110, 104, 0.9, { gain: 0.02, attack: 0.3 }); return 1.0; },
    'live.chuck.squeak': (s) => { s.osc('sine', 1900, 2600, 0.07, { gain: 0.04, attack: 0.005 }); s.noise(0.06, { type: 'bandpass', f0: 2400, q: 6, gain: 0.04 }); return 0.08; },
    'live.chuck.flip': (s) => { s.metal(2400, 0.25, { gain: 0.05 }); s.osc('triangle', 3100, 3300, 0.12, { gain: 0.02 }); s.noise(0.01, { type: 'highpass', f0: 5000, gain: 0.08 }); return 0.3; },
    'live.chuck.brush': (s) => { s.noise(0.09, { type: 'bandpass', f0: 3000, f1: 1500, q: 1.5, gain: 0.07, attack: 0.01 }); s.noise(0.04, { type: 'highpass', f0: 6000, gain: 0.02 }); return 0.1; },
    'live.chuck.bonk': (s) => { s.osc('triangle', 520, 380, 0.12, { gain: 0.18, attack: 0.001 }); s.metal(2900, 0.15, { gain: 0.04, at: 0.005 }); s.noise(0.015, { type: 'bandpass', f0: 1400, q: 3, gain: 0.15, attack: 0.0005 }); return 0.2; },
    'live.chuck.catch': (s) => { s.noise(0.02, { type: 'bandpass', f0: 1800, q: 2, gain: 0.12, attack: 0.001 }); s.metal(2200, 0.1, { gain: 0.02 }); return 0.1; },
    'live.chuck.slap': (s) => { s.noise(0.04, { type: 'bandpass', f0: 1200, q: 1.2, gain: 0.2, attack: 0.0008 }); s.noise(0.02, { type: 'highpass', f0: 4000, gain: 0.06 }); return 0.06; },
    'live.chuck.heads': (s) => { s.metal(3200, 0.35, { gain: 0.04 }); s.osc('triangle', 1760, 1760, 0.3, { gain: 0.02, attack: 0.01 }); return 0.35; },
    'live.chuck.rip': (s) => { s.noise(0.25, { type: 'bandpass', f0: 600, f1: 3000, q: 2, gain: 0.08, attack: 0.08 }); s.crackle(0.25, { rate: 40, gain: 0.08, f0: 2400 }); return 0.26; },
    'live.chuck.ignite': (s) => {
      s.noise(0.02, { type: 'highpass', f0: 3500, gain: 0.25, attack: 0.0005 });                           // the flick of a lighter
      s.noise(0.6, { type: 'bandpass', f0: 400, f1: 1600, q: 0.7, gain: 0.16, attack: 0.02 });              // the whoomph rising (not a thump)
      s.crackle(1.0, { rate: 55, gain: 0.16, f0: 2600, at: 0.05 });                                         // fire
      s.osc('sawtooth', 110, 165, 0.5, { gain: 0.03, lp: 700, attack: 0.05 });
      return 1.05;
    },
    'live.chuck.spin': (s) => { for (let i = 0; i < 8; i++) s.metal(2000 + i * 40, 0.06, { gain: 0.03 * (1 - i / 9), at: i * (0.05 + i * 0.012) }); s.noise(0.9, { type: 'bandpass', f0: 2600, q: 4, gain: 0.015, attack: 0.05 }); return 1.0; },
    // (the ult) the sizzle
    'live.chuck.sizzle': (s) => { s.noise(0.5, { type: 'highpass', f0: 4000, gain: 0.05, attack: 0.02 }); s.crackle(0.5, { rate: 70, gain: 0.06, f0: 3600 }); return 0.5; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Let Me Cook!)
// Riding with him: a heat shimmer rising off him. The lock (start): the coin flicked off his thumb, spinning up and
// back to his hand. Every crossover (step): a skid mark burnt into the boards where he planted. The release (hit): a
// sizzle - steam wisps and sparks off the hand. The score (finish, the winning branch only - a brick or the bonk never
// reach it): a heat column off the rim's point, a scorched crescent on the boards, embers, and the coin dropping onto
// the boards HEADS, spinning down flat. No ring + shards + glint, no flat frame.
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
function kit(P2) {
  return {
    stage: { dark: 0.4, pool: 46, rim: 0.6, rimCol: P2.hot, floor: 0.25, floorCol: P2.mid },
    trail: { col: P2.mid, tint: 0.6, life: 0.28, alpha: 0.45 },
    fx: [{ t: 0, pass: 'split', tag: 'aura', fn: (g, lt, C) => { if (C.env > 0.03) g.parts({ x: C.hx, y: C.hy, lt, n: 8, seed: C.seed + 9, shape: 'vline', radial: false, r: [0.3, 1.0], z: [1, 5], up: [1.5, 3], turb: 0.4, life: [0.4, 0.7], loop: 0.6, len: 3, size: 1, cols: [P2.hot, P2.mid, P2.deep], alphaC: [0, 0.7 * C.env, 0.5 * C.env, 0], split: true }); } }],
    start: () => [it(0, 0.75, 'front', (g, lt, C, b) => {
      const h = g.jointAt(C.who, 'hand', 1) || { x: b.x, y: b.y, z: 3 }, u = sat(lt / 0.7);
      coin(g, h.x, h.y, arc(h.z + 0.2, h.z + 0.2, u, 4), lt * 30, 1 - sat((lt - 0.68) / 0.07), u > 0.95 ? 1 : 0);
    }, 'props')],
    step: () => [it(0, 1.2, 'ground', (g, lt, C, b) => {
      const k = 1 - sat((lt - 0.6) / 0.6), a = (b.seed % 7) * 0.9;
      for (let i = 0; i < 2; i++) g.curved({ x: b.x + (i - 0.5) * 0.5, y: b.y, z: 0.02, r: 0.9, a0: a, span: 1.0, w: 2, sq: 0.62, col: i ? P2.dark : P2.ink, alpha: 0.7 * k });
      if (lt < 0.3) g.parts({ x: b.x, y: b.y, z: 0.1, lt, n: 4, seed: b.seed + 1, shape: 'px', r: [0.1, 0.4], speed: [1, 3], up: [1, 2.5], grav: 6, life: [0.15, 0.3], size: 1, cols: [P2.core, P2.hot] });
    }, 'ground')],
    hit: () => [it(0, 0.8, 'split', (g, lt, C, b) => {
      const h = g.jointAt(C.who, 'hand', 1) || { x: b.x, y: b.y, z: b.z + 6 };
      g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 7, seed: b.seed + 2, shape: 'wisp', radial: false, r: [0.1, 0.4], speed: 0, up: [1.5, 3], turb: 0.5, life: [0.4, 0.7], size: [2, 2], cols: ['#f4ece4', '#b8aca0', '#6a6058'], split: true });
      g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 6, seed: b.seed + 3, shape: 'px', speed: [2, 5], up: [1, 3], grav: 8, life: [0.12, 0.25], until: 0.2, size: 1, cols: [P2.core, P2.hot], split: true });
    }, 'sparks')],
    finish: () => [
      it(0, 1.0, 'split', (g, lt, C, b) => { const k = 1 - sat((lt - 0.4) / 0.6); g.flames({ x: b.x, y: b.y, r: 0.6, n: 6, h: 6 * EASE.out3(sat(lt / 0.15)) * k + 0.5, seed: b.seed + 5, lt, cols: [P2.core, P2.hot, P2.mid, P2.deep], w: 2, amp: 1.4, speed: 1.8, k: 0.9 * k, split: true }); }, 'aura'),
      it(0, 2.0, 'ground', (g, lt, C, b) => { const k = 1 - sat((lt - 1.2) / 0.8); g.curved({ x: b.x, y: b.y, z: 0.02, r: 1.6, a0: 0.3, span: 2.6, w: 3, sq: 0.62, col: P2.ink, alpha: 0.6 * k }); g.curved({ x: b.x, y: b.y, z: 0.02, r: 1.6, a0: 0.6, span: 2.0, w: 1, sq: 0.62, col: P2.deep, alpha: 0.8 * k }); }, 'ground'),
      it(0, 1.2, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.5, 4], lt, n: 22, seed: b.seed + 6, shape: 'ember', speed: [2, 8], up: [3, 10], drag: 2, grav: 5, life: [0.6, 1.1], size: [1, 2], cols: [P2.core, P2.hot, P2.mid, P2.deep], glow: P2.mid, glowK: 0.5, split: true }), 'sparks'),
      it(0.15, 1.8, 'front', (g, lt, C, b) => { const u = sat(lt / 0.3), x = b.x + 1.2, y = b.y + 0.5; const z = u < 1 ? arc(5, 0.34, u, 0.5) : 0.12 + 0.22 * (1 - sat((lt - 0.3) / 1.1)), st = sat((lt - 0.3) / 1.1); coin(g, x, y, z, lt * lerp(28, 4, st), 1 - sat((lt - 1.5) / 0.3), Math.pow(st, 1.5)); }, 'props'),
    ],
    // a burst of speed: a burnt skid streak along the path, a few embers off it
    dash: () => [it(0, 0.9, 'ground', (g, lt, C, b) => {
      const L = Math.hypot(b.x1 - b.x, b.y1 - b.y); if (L < 0.3) return;
      const k = 1 - sat((lt - 0.4) / 0.5);
      g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: sat(lt / 0.12), col: P2.ink, w: 2, alpha: 0.6 * k });
      g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: sat(lt / 0.12), col: P2.deep, w: 1, alpha: 0.8 * k, glow: P2.mid });
      if (lt < 0.4) g.parts({ x: b.x1, y: b.y1, z: 0.1, lt, n: 5, seed: b.seed + 7, shape: 'ember', r: [0.1, 0.5], speed: [1, 3], up: [1, 3], grav: 5, life: [0.2, 0.35], size: 1, cols: [P2.core, P2.hot, P2.mid] });
    }, 'ground')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'chuck live sfx'); }
  registerUlt('chuck', kit, { impactFrames: false });
  return script;
}
export default script;
