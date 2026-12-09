// RUBBERMAN's Awakening, "LIBERATION", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). No portrait, no hat, no emblem, no drawn face: the customised player himself, his
// own arms stretched in his own skin (with a shaded fist and a shadow), white cloud puffs and the floor itself.
// Reference: request 12 s.13 (the game's own cutscene, rub 4:00-4:12, is a close-up: not drawn).
//
// (q14) The idea: THE DRUMS OF LIBERATION. A heartbeat drum - ba-dum - that speeds up, and every beat goes through his
// real body as squash and stretch (down wide, up narrow). The gear-up: the arms shoot out on rubber and snap back,
// the legs pump little hops, then he springs high with both arms stretched straight up, hangs on a silent beat, and
// comes down on the court as if it were a drum skin: the floor ripples in wobbling rings, the light floods warm, the
// camera itself bounces like rubber and he bounces with it, laughing (head back, arms wide). Joy, not power: never a
// dark silhouette, never a crater, colour all the way (no grey).
// The six phases (2.9 s, the Style's hold) - its own beat grid: ba-dum 0.30/0.42, 0.80/0.90, 1.22/1.30, 1.52/1.58,
// the roll 1.68/1.74/1.80, the spring 1.84, the silent hang, THE SKIN 1.98, the rebounds 2.18 / 2.36
//   ESTABLISHMENT 0 - 0.3    pull out to 0.82 on him and the defender, the light up
//   ANTICIPATION  0.3 - 1.0  the heartbeat: two ba-dums; each beat squashes him (crouch + wide) and he stretches back
//                            up (overshoot); the head bobs back with joy; the camera bumps in on each beat and wobbles
//                            back (elastic), the frame tilts left, right
//   ESCALATION    1.0 - 1.84 THE GEAR-UP: on the third beat the strong arm shoots forward on rubber and snaps back
//                            (the arm rings), on the fourth the weak arm shoots back; the roll: three quick pump hops
//   CLIMAX        1.84-1.98  the spring: he flies up, both arms stretched straight up on rubber, a silent hang - and
//                            THE SKIN at 1.98: he lands in the deepest squash, the court ripples as a drum skin
//                            (wobbling rings travelling out), warm light floods the court, the camera slams in and
//                            bounces back like rubber, gold sparks bounce off the floor, clouds roll out
//   AFTERMATH     2.0 - 2.5  two rebounds (each foot down ripples the skin again), head back laughing, arms wide; title
//   RETURN        2.5 - 2.9  the frame opens on the defender and comes home; the body settles
import { sat, lerp, hsh, TAU } from '../../live/kit.js';

const P = { core: '#ffffff', cloud: '#fff8ee', lav: '#c9b8f0', lav2: '#9d8cc8', gold: '#ffb43c', hot: '#ffe2a8', red: '#e8323c', deep: '#8a1420', ink: '#1e1a22', mid: '#c9b8f0', dark: '#1e1a22' };
const HOLD = 'hold', DUR = 2.9;
const BEATS = [0.30, 0.42, 0.80, 0.90, 1.22, 1.30, 1.52, 1.58], ROLL = [1.68, 1.74, 1.80], T_SPRING = 1.84, T_SKIN = 1.98, REB = [2.18, 2.36];
const T_ARMS = BEATS[4], T_ARMW = BEATS[6];
const J = {};
const SKIN = '#c08860';
// a hex colour darkened (k < 1) or lightened toward white (k > 1)
function tone(hex, k) {
  const n = parseInt(String(hex).slice(1), 16); if (!(n >= 0)) return hex;
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (k <= 1) { r *= k; g *= k; b *= k; } else { const u = k - 1; r += (255 - r) * u; g += (255 - g) * u; b += (255 - b) * u; }
  const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}
const skinOf = (who) => who?.look?.skin || SKIN;
const jointOr = (C, nm, out, z) => (C.joint ? C.joint(nm, out) : { x: C.hx, y: C.hy, z: (C.hz || 0) + z });
// his own arm on rubber: from the real hand to a fist at `tip` (ext 0..1 of the way), the band ringing in its own
// skin (darker underside), a shaded fist with a 1 px light edge, its shadow on the floor
function rubberArm(g, who, h, tip, ext, lt, a = 1) {
  if (ext <= 0.02 || a <= 0.02) return;
  const sk = skinOf(who), x = lerp(h.x, tip.x, ext), y = lerp(h.y, tip.y, ext), z = lerp(h.z, tip.z, ext);
  g.elastic({ x0: h.x, y0: h.y, z0: h.z, x1: x, y1: y, z1: z, lt, k: 18, damp: 4, sag: 7, w: 4, cols: [tone(sk, 0.6), sk], alpha: a });
  g.lineW(x, y, 0.02, x, y, 0.02, '#000000', 4, 0.3 * a);
  g.lineW(x, y, z, x, y, z, tone(sk, 0.55), 6, a);
  g.lineW(x, y, z, x, y, z, sk, 4, a);
  g.lineW(x - 0.15, y, z + 0.25, x - 0.15, y, z + 0.25, tone(sk, 1.45), 1, a);
}
// the drum skin: a wobbling ring on the floor - radius R, the wobble amplitude w (ft) on `lobes` lobes, turning
function skinRing(g, x, y, R, w, lobes, ph, col, a, lw = 1) {
  if (a <= 0.02 || R <= 0.05) return;
  const n = Math.max(16, Math.min(48, Math.round(R * 7)));
  let px = 0, py = 0;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * TAU, r = R + w * Math.sin(lobes * t + ph), qx = x + Math.cos(t) * r, qy = y + Math.sin(t) * r * 0.62;
    if (i) g.lineW(px, py, 0.02, qx, qy, 0.02, col, lw, a);
    px = qx; py = qy;
  }
}
// a train of skin ripples from a point: k rings, each travelling out and wobbling less as it goes
function ripples(g, x, y, lt, k, R1, dur, a0, sd) {
  for (let i = 0; i < k; i++) {
    const u = (lt - i * 0.08) / dur; if (u <= 0 || u >= 1) continue;
    const R = 0.4 + R1 * (1 - Math.pow(1 - u, 2)), w = 0.35 * (1 - u) * Math.cos(lt * 22 + i), a = a0 * (1 - u);
    skinRing(g, x, y, R, w, 3 + (i % 2), lt * 3 + hsh(sd, i) * TAU, i % 2 ? P.lav : P.cloud, a, i ? 1 : 2);
  }
}

const crouch = [[0, 0.15], [0.25, 0.2]];
for (const [b, d] of [[0.30, 0.55], [0.42, 0.5], [0.80, 0.6], [0.90, 0.55], [1.22, 0.65], [1.30, 0.6]]) crouch.push([b, d, 'snap'], [b + 0.06, 0.12, 'back']);
crouch.push([1.52, 0.7, 'snap'], [1.55, 0.22, 'back'], [1.58, 0.7, 'snap'], [1.62, 0.25], ...ROLL.flatMap((b, i) => [[b, 0.75 + i * 0.07, 'snap'], [b + 0.03, 0.3 + i * 0.05]]),
  [T_SPRING, 0, 'snap'], [T_SKIN - 0.02, 0.05], [T_SKIN, 1, 'snap'], [2.08, 0.3, 'back'], [REB[0], 0.6, 'snap'], [2.26, 0.2, 'back'], [REB[1], 0.45, 'snap'], [2.44, 0.15, 'back'], [DUR, 0.15, 'io']);
const wide = [[0, 0.2]];
for (const b of BEATS) wide.push([b, 0.75, 'snap'], [b + (b === 1.52 ? 0.03 : 0.06), 0.22, 'back']);
wide.push([ROLL[2], 0.95, 'snap'], [T_SPRING, 0.05, 'snap'], [T_SKIN - 0.02, 0.1], [T_SKIN, 1.3, 'snap'], [2.1, 0.6, 'back'], [REB[1], 0.7, 'snap'], [2.44, 0.4, 'back'], [DUR, 0.2, 'io']);
wide.sort((a, b) => a[0] - b[0]);

const script = {
  id: 'rubberman', name: 'rubberman.liberation', dur: DUR, tail: 1.6, pal: P,
  title: { t: 2.12, d: 0.7, text: 'LIBERATION', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.lav2 },

  // ---------------------------------------------------------------- the body: every beat is a squash and a stretch
  body: {
    face: [[0, 0.2], [1.18, 0.3], [T_ARMS, 0.6, 'snap'], [1.45, 0.15, 'io'], [T_SPRING, 0.05], [2.5, 0.2, 'io'], [DUR, 0.2]],
    crouch,
    wide,
    lift: [[0, 0], [1.62, 0], ...ROLL.flatMap((b, i) => [[b - 0.03, 0.4 + i * 0.05, 'out'], [b, 0, 'in']]), [T_SPRING, 0.1], [1.9, 4.4, 'out3'], [1.95, 4.6, 'io'], [T_SKIN, 0, 'in3'], [2.08, 1.2, 'out'], [REB[0], 0, 'in'], [2.27, 0.6, 'out'], [REB[1], 0, 'in'], [DUR, 0]],
    nod: [[0, 0.1], [0.30, 0.25, 'snap'], [0.42, -0.2, 'back'], [0.80, 0.2, 'snap'], [0.90, -0.25, 'back'], [1.22, 0.2], [1.30, -0.3, 'back'], [1.52, 0.1], [T_SPRING, -0.45, 'snap'], [T_SKIN, 0.35, 'snap'], [2.1, -0.5, 'back'], [2.5, -0.2], [DUR, 0.05, 'io']],
    lr: [[0, 0], [0.42, 0.2, 'io'], [0.9, -0.2, 'io'], [1.3, 0.25, 'io'], [1.58, -0.25, 'io'], [T_SPRING, 0], [REB[0], 0.2, 'io'], [REB[1], -0.15, 'io'], [DUR, 0, 'io']],
    hip: [[0, 0], [0.42, 0.25, 'io'], [0.9, -0.25, 'io'], [T_ARMS, 0.4, 'snap'], [T_ARMW, -0.4, 'snap'], [T_SPRING, 0], [REB[0], 0.3, 'io'], [REB[1], -0.2, 'io'], [DUR, 0, 'io']], hipLag: 0.09,
    // strong hand: drums on the beats, shoots forward (the rubber takes it from there), straight up for the spring,
    // flung wide on the landing; the weak hand mirrors loose and shoots back on the fourth beat
    hS: [[0, [0.3, 0.6, -1.3]], [0.30, [0.55, 0.4, -0.3], 'snap'], [0.42, [0.3, 0.7, -1.2], 'back'], [0.80, [0.55, 0.4, -0.2], 'snap'], [0.90, [0.3, 0.7, -1.2], 'back'],
      [1.18, [0.2, 0.5, -0.4], 'io'], [T_ARMS, [1.1, 0.3, 0.0], 'snap'], [1.38, [1.0, 0.3, 0.0]], [1.46, [0.3, 0.6, -1.0], 'back'], [1.8, [0.3, 0.7, -0.8]],
      [T_SPRING, [0.1, 0.4, 2.6], 'snap'], [T_SKIN - 0.01, [0.1, 0.4, 2.6]], [T_SKIN + 0.02, [0.2, 1.3, 0.9], 'snap'], [2.4, [0.3, 1.2, 0.6]], [2.7, [0.3, 0.6, -1.3], 'io'], [DUR, [0.3, 0.6, -1.3]]],
    hW: [[0, [0.3, 0.6, -1.2]], [0.42, [0.55, 0.4, -0.3], 'snap'], [0.6, [0.3, 0.7, -1.2], 'back'], [0.90, [0.55, 0.4, -0.2], 'snap'], [1.05, [0.3, 0.7, -1.2], 'back'],
      [1.48, [0.2, 0.5, -0.4], 'io'], [T_ARMW, [-0.8, 0.6, 0.0], 'snap'], [1.64, [-0.7, 0.6, 0.0]], [1.72, [0.3, 0.6, -1.0], 'back'],
      [T_SPRING, [0.1, 0.4, 2.6], 'snap'], [T_SKIN - 0.01, [0.1, 0.4, 2.6]], [T_SKIN + 0.02, [0.2, 1.3, 0.9], 'snap'], [2.4, [0.3, 1.2, 0.6]], [2.7, [0.3, 0.6, -1.2], 'io'], [DUR, [0.3, 0.6, -1.2]]],
    pS: [[0, 0]], pW: [[0, 0]],
    hair: 1.4,
  },

  // ---------------------------------------------------------------- the camera: rubber - it bumps in on every beat and
  // wobbles back (elastic), tilts with the heartbeat, slams in on the skin and bounces back
  lens: {
    follow: 0.5,
    z: [[0, 1], [0.25, 0.82, 'crit'], [0.30, 1.3, 'snap'], [0.42, 1.38, 'snap'], [0.7, 1.3, 'elastic'], [0.80, 1.5, 'snap'], [0.90, 1.56, 'snap'], [1.15, 1.42, 'elastic'],
      [T_ARMS, 1.28, 'snap'], [1.30, 1.34, 'snap'], [1.48, 1.28, 'elastic'], [1.52, 1.33, 'snap'], [1.58, 1.38, 'snap'], [1.82, 1.6, 'push'], [T_SPRING, 1.1, 'snap'], [T_SKIN - 0.01, 1.12],
      [T_SKIN, 1.95, 'snap'], [2.4, 1.3, 'elastic'], [2.6, 1.2], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.25, 'pair:defender', 'crit'], [0.29, 'pair:defender'], [0.30, 'hero', 'snap'], [2.4, 'hero'], [2.58, 'pair:defender', 'crit'], [2.7, 'pair:defender'], [2.86, 'hero', 'crit']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [T_SKIN, 0.05, 'snap'], [2.3, 0, 'elastic'], [DUR, 0]],
    roll: [[0, 0], [0.42, 1.5, 'snap'], [0.7, 0, 'elastic'], [0.90, -1.5, 'snap'], [1.15, 0, 'elastic'], [DUR, 0]],
    fz: [[0, 3.2], [T_SPRING, 3.2], [1.9, 7.5, 'out3'], [T_SKIN - 0.01, 7.5], [T_SKIN, 2.6, 'snap'], [2.4, 3.2, 'elastic'], [DUR, 3.2]],
  },
  shake: [],
  kick: [...BEATS.map((t, i) => ({ t, amp: i % 2 ? 0.8 : 1.4, dir: 'down', f: 8 })), { t: T_SKIN, amp: 6, dir: 'down', f: 7, damp: 0.35 }, ...REB.map((t) => ({ t, amp: 2, dir: 'down', f: 8, damp: 0.4 }))],

  // ---------------------------------------------------------------- light: warm and coloured all the way; it FLOODS on the skin
  stage: {
    col: '#0b0a10',
    dark: [[0, 0], [0.3, 0.45, 'snap'], [1.2, 0.55], [T_SPRING, 0.7, 'snap'], [T_SKIN - 0.01, 0.7], [T_SKIN, 0.2, 'snap'], [2.3, 0.4], [2.86, 0, 'io']],
    pool: [[0, 90], [0.3, 52, 'snap'], [T_SPRING, 36], [T_SKIN - 0.01, 36], [T_SKIN, 90, 'snap'], [2.4, 64], [2.86, 90]],
    wash: { col: '#fff1d6', a: [[0, 0], [T_SKIN - 0.01, 0], [T_SKIN, 0.12, 'snap'], [2.2, 0.03], [2.5, 0]] },
    bars: [[0, 0], [DUR, 0]],
    rimCol: P.lav, rim: [[0, 0], [0.3, 0.5, 'snap'], [T_SPRING, 0.9], [T_SKIN, 1, 'snap'], [2.4, 0.4], [2.86, 0]],
    floorCol: P.gold, floor: [[0, 0], [0.3, 0.15], [T_SPRING, 0.3], [T_SKIN, 0.7, 'snap'], [2.4, 0.2], [DUR, 0]],
    floorR: [[0, 3], [T_SKIN, 9, 'snap'], [DUR, 4]],
    vignCol: '#08060c', vign: [[0, 0], [0.3, 0.35, 'snap'], [T_SKIN, 0.1, 'snap'], [2.6, 0.2], [2.86, 0, 'io']],
  },
  // the live outline: soft, slow and tall (cloud, not fire), pulsing with the beats
  aura: {
    k: [[0, 0], ...BEATS.flatMap((b, i) => [[b, 0.5 + i * 0.05, 'snap'], [b + 0.05, 0.3 + i * 0.04]]), [T_SPRING, 0.9], [T_SKIN, 1.25, 'snap'], [2.4, 0.6], [2.86, 0, 'io']],
    h: 10, amp: 2.4, speed: 1.0, side: 2, w: 1, alpha: 0.7, cols: [P.core, P.cloud, P.lav, P.lav2, P.ink],
  },
  // no flash, no impact frame, no radial lines: the climax is the floor turning into a drum skin
  lines: [],
  plant: {
    only: 'S', sfx: 'live.rubberman.hop', v: 0.55,
    fx: [{ d: 0.6, pass: 'back', tag: 'waves', fn: (g, lt, C, it) => ripples(g, it.x, it.y, lt, 2, 2.4, 0.5, 0.8, C.seed + it.plant.i) }],
  },

  cues: [
    ...BEATS.map((t, i) => ({ t, sfx: i % 2 ? 'live.rubberman.dum' : 'live.rubberman.drum', v: 0.55 + i * 0.05, pitch: 1 + Math.floor(i / 2) * 0.04 })),
    ...ROLL.map((t, i) => ({ t, sfx: 'live.rubberman.dum', v: 0.6, pitch: 1.15 + i * 0.08 })),
    { t: T_ARMS - 0.02, sfx: 'live.rubberman.stretch', v: 0.8 }, { t: T_ARMS + 0.16, sfx: 'live.rubberman.snap', v: 0.7 },
    { t: T_ARMW - 0.02, sfx: 'live.rubberman.stretch', v: 0.7, pitch: 0.9 }, { t: T_ARMW + 0.14, sfx: 'live.rubberman.snap', v: 0.6, pitch: 0.9 },
    { t: T_SPRING, sfx: 'live.rubberman.spring', v: 0.9 },
    { t: T_SKIN, sfx: 'live.rubberman.skin', v: 1 },
    { t: 2.1, sfx: 'live.rubberman.joy', v: 0.6 },
    // the stretch up leaves a soft lavender copy of him where he sprang from
    { t: 1.88, ghost: { col: P.lav, tint: 0.6, life: 0.35, alpha: 0.4 }, at: T_SPRING },
  ],

  fx: [
    // -- every drum beat ripples the floor under him a little (the skin, warming up)
    ...BEATS.map((t, i) => ({ t, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => ripples(g, C.x, C.y, lt, 1, 1.4 + i * 0.15, 0.45, 0.7, C.seed + i) })),
    // -- ESCALATION: the strong arm shoots forward on rubber (out 0.06 s, held ringing, snaps back), then the weak arm back
    { t: T_ARMS, d: 0.26, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const h = jointOr(C, 'handS', J, 4), m = C.m || 1, tip = { x: C.hx + m * 6.5, y: C.hy + 0.3, z: 4.2 };
      const ext = lt < 0.06 ? 1 - Math.pow(1 - lt / 0.06, 3) : lt < 0.15 ? 1 : 1 - sat((lt - 0.15) / 0.08);
      rubberArm(g, C.who, h, tip, ext, Math.max(0, lt - 0.06));
    } },
    { t: T_ARMW, d: 0.24, pass: 'back', tag: 'props', fn: (g, lt, C) => {
      const h = jointOr(C, 'handW', J, 4), m = C.m || 1, tip = { x: C.hx - m * 7, y: C.hy - 0.5, z: 4.0 };
      const ext = lt < 0.06 ? 1 - Math.pow(1 - lt / 0.06, 3) : lt < 0.13 ? 1 : 1 - sat((lt - 0.13) / 0.08);
      rubberArm(g, C.who, h, tip, ext, Math.max(0, lt - 0.06));
    } },
    // -- CLIMAX: both arms stretched straight up on rubber for the spring and the hang, snapping down on the skin
    ...[['handS', 1], ['handW', -1]].map(([nm, sd]) => ({ t: T_SPRING, d: T_SKIN - T_SPRING + 0.1, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const h = jointOr(C, nm, J, 6), T = T_SPRING + lt, tip = { x: h.x + sd * (C.m || 1) * 0.9, y: h.y - 0.2, z: h.z + 17 };
      const ext = lt < 0.06 ? 1 - Math.pow(1 - lt / 0.06, 3) : T < T_SKIN ? 1 : 1 - sat((T - T_SKIN) / 0.07);
      rubberArm(g, C.who, h, tip, ext, Math.max(0, lt - 0.06));
    } })),
    // a cloud ribbon spiralling up him on the spring
    { t: T_SPRING, d: 0.35, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.12), tail: 0.5, turns: 1.4, r0: 1.4, r1: 0.8, z0: 0.3, z1: 8, w: 1, cols: [P.core, P.cloud, P.lav, P.lav2], alpha: 1 - sat((lt - 0.2) / 0.15), split: true }) },
    // THE SKIN: the court ripples out from him in wobbling rings (each smaller wobble as it travels), twice
    { t: T_SKIN, d: 1.1, pass: 'back', tag: 'waves', fn: (g, lt, C) => { ripples(g, C.x, C.y, lt, 4, 9, 0.9, 1, C.seed + 71); ripples(g, C.x, C.y, lt - 0.32, 2, 6, 0.7, 0.7, C.seed + 73); } },
    // the floor itself bulges and sinks under him (a pool of shade pulsing with the skin)
    { t: T_SKIN, d: 0.7, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { const k = Math.exp(-5 * lt) * Math.cos(lt * 24); g.pool({ x: C.x, y: C.y, r: 1.6 + 0.8 * k, col: k > 0 ? '#3a2a4a' : '#fff1d6', alpha: 0.35 * Math.abs(k) }); } },
    // gold sparks thrown up that BOUNCE on the floor
    { t: T_SKIN, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.1, 0.5], lt, n: 16, seed: C.seed + 81, shape: 'dot', r: [0.3, 1.2], speed: [2, 5], up: [5, 10], drag: 0.6, grav: 26, rest: 0.55, life: [0.7, 1.0], size: [1, 2], cols: [P.gold, P.hot, P.core], shadow: true, split: true }) },
    // clouds rolling out over the floor from his feet
    { t: T_SKIN, d: 1.0, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.mist({ x: C.x, y: C.y, lt, n: 9, seed: C.seed + 91, r: [0.6, 3.6], z: [0.1, 1.0], w: [8, 15], cols: [P.core, P.cloud, P.lav], alpha: 0.75 * (1 - sat((lt - 0.5) / 0.5)), swirl: 0.4, split: true }) },
    // -- AFTERMATH: little cloud puffs drifting up off his shoulders while he laughs
    { t: 2.05, d: 0.8, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.parts({ anchor: { who: C.who, joint: 'sh', side: 1 }, lt, n: 6, seed: C.seed + 95, shape: 'dot', r: [0.2, 0.8], speed: [0.2, 0.6], up: [0.6, 1.4], drag: 1.5, grav: -0.4, life: [0.4, 0.7], size: [2, 3], sizeC: [0.6, 1, 1.2, 0.8], cols: [P.core, P.cloud, P.lav], split: true }) },
  ],

  // the sounds (synthesized here, original): a skin drum (ba-dum), rubber creaks and snaps, a boing, a wobbling
  // drum-skin boom, a bright happy arpeggio (never a voice)
  sounds: {
    'live.rubberman.drum': (s) => { s.osc('sine', 120, 55, 0.22, { gain: 0.3 }); s.noise(0.03, { type: 'lowpass', f0: 800, gain: 0.12, attack: 0.001 }); return 0.23; },
    'live.rubberman.dum': (s) => { s.osc('sine', 150, 75, 0.16, { gain: 0.22 }); s.noise(0.02, { type: 'bandpass', f0: 1100, q: 1.4, gain: 0.07 }); return 0.17; },
    // rubber stretching: a low saw creaking up under a tremolo, a rising boing
    'live.rubberman.stretch': (s) => { const h = s.osc('sawtooth', 80, 170, 0.16, { gain: 0.05, lp: 700 }); s.trem(h, 26, 0.7); s.osc('triangle', 180, 620, 0.14, { gain: 0.07, lp: 2400 }); return 0.17; },
    // the snap back: a falling twang and a slap
    'live.rubberman.snap': (s) => { s.osc('triangle', 900, 180, 0.1, { gain: 0.08, lp: 3000 }); s.noise(0.015, { type: 'bandpass', f0: 1800, q: 1.2, gain: 0.14 }); return 0.11; },
    'live.rubberman.spring': (s) => { s.osc('triangle', 140, 900, 0.3, { gain: 0.1, lp: 2600 }); s.osc('sine', 70, 140, 0.3, { gain: 0.08 }); return 0.32; },
    // the skin: a big drum whose pitch wobbles (two close sines beating, a wobble tremolo), a dull slap, a boing tail
    'live.rubberman.skin': (s) => {
      s.noise(0.03, { type: 'lowpass', f0: 1400, gain: 0.35, attack: 0.001 });
      const a = s.osc('sine', 88, 44, 0.9, { gain: 0.36 }); s.trem(a, 9, 0.45);
      s.osc('sine', 92, 47, 0.9, { gain: 0.18 });
      s.osc('triangle', 220, 520, 0.18, { gain: 0.06, lp: 2200, at: 0.05 }); s.osc('triangle', 520, 260, 0.22, { gain: 0.05, lp: 2200, at: 0.23 });
      s.noise(0.5, { type: 'lowpass', f0: 600, f1: 150, gain: 0.08, at: 0.02 });
      return 0.92;
    },
    'live.rubberman.hop': (s) => { s.osc('triangle', 200, 420, 0.07, { gain: 0.06, lp: 2400 }); s.osc('sine', 110, 70, 0.08, { gain: 0.12 }); return 0.09; },
    // joy: a bright major pentatonic run going up
    'live.rubberman.joy': (s) => { s.arp([523, 587, 659, 784, 880, 1047], 0.045, { type: 'triangle', gain: 0.035 }); s.osc('sine', 1047, 1047, 0.3, { gain: 0.015, at: 0.27 }); return 0.58; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Gum Slap / Undetermined Shot, a3;
// registered by fx.js). Rubberman's language: his own arm on rubber, the floor as a drum skin, clouds, bouncing gold.
// The start winds the arm back on rubber; a step ripples the skin at his feet; a hit is the rubber arm shot out to the
// spot and snapped home; the finish is the skin at the spot - wobbling rings travelling out, gold sparks bouncing,
// clouds rolling. Never a ring + shards + glint, never a flat-colour frame. A blink is a rubber band along the path.
export function ULT_KIT() {
  const handOf = (g, C) => g.jointAt(C.who, 'hand', C.s || 1);
  return {
    impactFrames: false,
    stage: { dark: 0.3, pool: 54, rim: 0.6, rimCol: P.lav, floor: 0.25, floorCol: P.gold },
    trail: { col: P.cloud, tint: 0.55, life: 0.22, alpha: 0.35, step: 1.8 },
    // ambient: a small cloud puff rolling at his feet now and then
    fx: [{ t: 0, pass: 'split', tag: 'mist', fn: (g, lt, C) => { if (C.env > 0.05) g.mist({ x: C.hx, y: C.hy, lt, n: 3, seed: C.seed + 5, r: [0.3, 1.2], z: [0, 0.5], w: [5, 9], cols: [P.core, P.cloud, P.lav], alpha: 0.5 * C.env, swirl: 0.3, split: true }); } }],
    start: () => [{ t: 0, d: 0.3, pass: 'back', tag: 'props', fn: (g, lt, C, b) => { const h = handOf(g, C); if (!h) return; const m = C.m || 1, ext = lt < 0.08 ? sat(lt / 0.08) : 1 - sat((lt - 0.16) / 0.1); rubberArm(g, C.who, h, { x: h.x - m * 3, y: h.y - 0.3, z: h.z + 0.4 }, ext, Math.max(0, lt - 0.08)); } }],
    step: () => [{ t: 0, d: 0.45, pass: 'back', tag: 'waves', fn: (g, lt, C, b) => ripples(g, b.x, b.y, lt, 1, 1.6, 0.4, 0.75, C.seed + 7) }],
    hit: () => [{ t: 0, d: 0.3, pass: 'front', tag: 'props', fn: (g, lt, C, b) => { const h = handOf(g, C); if (!h || Math.hypot(h.x - b.x, h.y - b.y) < 1) return; const ext = lt < 0.06 ? 1 - Math.pow(1 - lt / 0.06, 3) : lt < 0.14 ? 1 : 1 - sat((lt - 0.14) / 0.1); rubberArm(g, C.who, h, { x: b.x, y: b.y, z: (b.z || 0) + 3.4 }, ext, Math.max(0, lt - 0.06)); } }],
    finish: () => [
      { t: 0, d: 1.1, pass: 'back', tag: 'waves', fn: (g, lt, C, b) => ripples(g, b.x, b.y, lt, 4, 6, 0.9, 1, C.seed + 11) },
      { t: 0, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.1, 0.5], lt, n: 12, seed: C.seed + 13, shape: 'dot', r: [0.2, 1], speed: [2, 4.5], up: [5, 9], drag: 0.6, grav: 26, rest: 0.55, life: [0.7, 1.0], size: [1, 2], cols: [P.gold, P.hot, P.core], shadow: true, split: true }) },
      { t: 0.04, d: 0.9, pass: 'split', tag: 'mist', fn: (g, lt, C, b) => g.mist({ x: b.x, y: b.y, lt, n: 7, seed: C.seed + 15, r: [0.5, 2.8], z: [0.1, 0.9], w: [7, 13], cols: [P.core, P.cloud, P.lav], alpha: 0.7 * (1 - sat((lt - 0.45) / 0.45)), swirl: 0.4, split: true }) },
    ],
    // a blink: a white rubber band stretched along the path, ringing and fading
    dash: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.elastic({ x0: b.x, y0: b.y, z0: 0.4, x1: b.x1, y1: b.y1, z1: 0.4, lt, k: 18, damp: 5, sag: 8, w: 3, cols: [P.lav2, P.cloud], alpha: 1 - sat((lt - 0.2) / 0.2) }) }],
  };
}

export default script;
