// PSYCHIC's Awakening, "YO, BUDDY!", as a live cinematic with the real player, and his live ultimate overlay (True
// Power). Pure data + draw functions, registered by registerLive(anime) from the Style's install() - the page only.
// Presentation only: no body, ball or score is touched (the sim already moved him to center court; the ball the
// cinematic floats is his held ball, back in his hand at the end).
//
// (q14) The idea: TELEKINESIS WITHOUT EFFORT. Nothing he does is strained: the ball hovers over his fingertip and turns
// by itself, a coffee-jelly cube floats over his open palm. A shout from off screen ("YO, BUDDY!", the request 11 s.24
// timeline: observed mIY5XeE5R3U 4:00-4:20) breaks his concentration - the ball drops and bounces away, the jelly falls
// and splits. He goes still. Then the floor's own chips come loose round him and rise, the dropped ball trembles and
// lifts, he himself leaves the floor, and the two limiter pins over his head lift and shake. They snap - and everything
// that hangs in the air swings into one slow tilted orbit round him (fluid, not a burst: curved attraction), the ball
// rides a long curve round his body into his palm, and the colour comes back to the court. Then the rubble lets go and
// rains down softly. No face, no character, no drawn force-ball: the real player, his real ball, the floor's chips.
// Distinct from Honored One (forces as orbs/pull/push) and Chrollo (frozen time): here the world FLOATS and FLOWS.
//
// Six phases (3.4 s = AWAKEN.hold), a calm grid broken once:
//   ESTABLISHMENT 0 - 0.5    wide on him and the defender ('pair:defender', z 0.84): the ball hovers and spins over his
//                            fingertip, the jelly bobs over his palm; the light still up
//   ANTICIPATION  0.5 - 1.0  a slow push in; the ball spins faster, a thread of light from fingertip to ball
//   (the shout)   1.0        a kick from the side; the ball drops (two bounces away), the jelly falls and splits
//   ESCALATION    1.55 - 2.35 still and grey: the floor chips rise and hang, the ball trembles and lifts, he levitates,
//                            the pins lift and shake; the camera cranes up with him, drifting (a floating frame)
//   CLIMAX        2.35       the pins snap: the hanging rubble swings into a tilted orbit, a soft lens of bent air,
//                            a kick UP, the colour back, the frame opens wide on the pair
//   AFTERMATH     2.35 - 2.95 the orbit circles; the ball rides a curve round him into his hand ("the floating shot")
//   RETURN        2.95 - 3.4 the rubble lets go and rains down, he settles to the floor, the camera home
import { registerLiveScript } from '../../live/scripts/index.js';
import { registerUlt } from '../../live/ult.js';
import { TAU, sat, lerp, EASE, hsh } from '../../live/kit.js';
import { AWAKEN } from './config.js';

const P = { core: '#FFF4FD', hot: '#FFFFFF', mid: '#FF4FD8', deep: '#3A1466', gold: '#9FF4FF', pink: '#FF4FD8', pinkLo: '#6A1E7A', ink: '#140A24', dark: '#221038', bright: '#9A5CFF', violet: '#9A5CFF' };
const JELLY = { body: '#5A3420', hi: '#7E4C2C', cream: '#F3E7CF', rim: '#2E1A10' };
const PIN = { a: '#7FE3FF', b: '#2F8FD8', hi: '#FFFFFF', dk: '#173f6a' };
const CHIP = ['#2a1f30', '#4a3c52', '#6f6078', '#9a8aa4'];       // the floor's own chips (dark to lit)
const HOLD = 'hold';
const DUR = AWAKEN.hold;                      // 3.4
const T_IN = 0.5, T_YO = 1.0, T_DROP = 1.08, T_STILL = 1.55, T_RISE = 1.62, T_PINS = 1.95, T_BREAK = 2.35, T_SET = 2.95;
const FLOOR = 0.4, GSQ = 0.62;

// the ball: hovering over the raised fingertip (grip 0: it is not held), dropped at the shout (two bounces away),
// trembling on the floor, then riding a long curve round his body into his palm (the floating shot)
const BALL = [
  [0, [0.38, 0.85, 7.9, 0]], [T_IN, [0.38, 0.85, 8.05, 0], 'io'], [T_YO, [0.38, 0.85, 8.1, 0]],
  [T_DROP, [0.5, 0.7, 5.2, 0], 'in'], [T_DROP + 0.2, [0.8, 0.9, FLOOR, 0], 'in'], [T_DROP + 0.38, [1.1, 1.1, 1.6, 0], 'out'],
  [T_DROP + 0.55, [1.3, 1.25, FLOOR, 0], 'in'], [T_DROP + 0.7, [1.4, 1.3, 0.9, 0], 'out'], [T_DROP + 0.82, [1.45, 1.32, FLOOR, 0], 'in'],
  [T_PINS, [1.45, 1.32, FLOOR, 0]], [T_BREAK, [1.45, 1.32, 1.3, 0], 'io'],
  [T_BREAK + 0.15, [1.7, 0.4, 2.6, 0], 'io'], [T_BREAK + 0.32, [0.6, -1.5, 3.6, 0], 'io'], [T_BREAK + 0.48, [-0.9, -0.4, 4.3, 0], 'io'],
  [T_BREAK + 0.62, [0.2, 1.3, 4.4, 0], 'io'], [T_BREAK + 0.78, [0.5, 0.55, 4.0, 1], 'io'], [DUR, [0.45, 0.5, 3.3, 1], 'io'],
];
// the athlete's height (feet)
const tall = (C) => { const h = C.who?.d?.heightIn ?? C.who?.d?.height ?? 76; return (Number.isFinite(h) ? h : 76) / 12; };
const J0 = {}, J1 = {};
const jt = (C, name, out, z = 4) => (C.joint ? C.joint(name, out) : ((out.x = C.hx), (out.y = C.hy), (out.z = z), out));

// the coffee-jelly cube: a small pixel prop with volume (a lit cream top, a dark body, a shade side) - over his palm,
// then fallen in two on the floor (with its shadow)
function jelly(g, x, y, z, a, split = 0) {
  if (a <= 0) return;
  const c = g.c, s = Math.max(3, Math.round(g.PPF * 0.42)), px = Math.round(g.X(x)), py = Math.round(g.Y(y, z)), sy = Math.round(g.Y(y, 0));
  c.globalAlpha = a * 0.35; c.fillStyle = '#000000'; c.fillRect(px - s + 1, sy, s * 2 - 2, 1);
  c.globalAlpha = a;
  const half = (dx, w) => {
    c.fillStyle = JELLY.rim; c.fillRect(px + dx - 1, py - s - 1, w + 2, s + 2);
    c.fillStyle = JELLY.body; c.fillRect(px + dx, py - s, w, s);
    c.fillStyle = JELLY.hi; c.fillRect(px + dx, py - s, Math.max(1, Math.round(w * 0.3)), s);
    c.fillStyle = JELLY.cream; c.fillRect(px + dx, py - s, w, Math.max(1, Math.round(s * 0.3)));
  };
  if (split <= 0) half(-Math.floor(s / 2), s);
  else { const gap = Math.round(1 + split * s * 0.5); half(-Math.floor(s / 2) - gap, Math.ceil(s / 2)); half(gap, Math.floor(s / 2)); }
  c.globalAlpha = 1;
}
// the limiter: two small pins over the head (a polished accessory with a lit face, a dark side and a catch-light)
function pins(g, x, y, z, a, lift = 0, shake = 0) {
  if (a <= 0) return;
  const c = g.c, w = Math.max(2, Math.round(g.PPF * 0.22)), h = Math.max(5, Math.round(g.PPF * 0.62));
  c.globalAlpha = a;
  for (const k of [-1, 1]) {
    const px = Math.round(g.X(x + k * (0.42 + lift * 0.5)) + shake * k - (k < 0 ? w : 0)), py = Math.round(g.Y(y, z + lift));
    c.fillStyle = PIN.dk; c.fillRect(px - 1, py - h - 1, w + 2, h + 2);
    c.fillStyle = PIN.b; c.fillRect(px, py - h, w, h);
    c.fillStyle = PIN.a; c.fillRect(px, py - h, Math.max(1, w - 1), h - 1);
    c.fillStyle = PIN.hi; c.fillRect(px, py - h, 1, 1);
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- the rubble: the floor's own chips (pure f(T))
// Each chip: a spot on the floor round him; it comes loose, rises to its own height and bobs; at the break it swings
// into one tilted orbit (all the same way, a slow river of rubble); after T_SET it lets go and falls where it is.
const NCHIP = 24;
const CH = { x: 0, y: 0, z: 0, s: 1, a: 0, k: 0, o: 0 };
function chipAt(C, i, T, out = CH) {
  const sd = 811, h = (j) => hsh(sd, i, j);
  const a0 = h(1) * TAU, r0 = 1.7 + h(2) * 3.2, hang = 0.7 + h(3) * 3.4, st = T_RISE + h(4) * 0.4;
  out.s = 2 + Math.floor(h(5) * 2.6); out.k = Math.floor(h(6) * 3.99); out.o = 0;
  const loose = sat((T - (T_STILL + h(7) * 0.2)) / 0.12);
  const ru = EASE.out3(sat((T - st) / 0.6)), bob = 0.12 * Math.sin(T * 2.6 + i * 1.7) * ru;
  let x = C.x + Math.cos(a0) * r0 * (1 - 0.12 * ru), y = C.y + Math.sin(a0) * r0 * GSQ * (1 - 0.12 * ru), z = hang * ru + bob;
  if (T < T_RISE + 0.02 && T > T_STILL) x += (hsh(sd, i, 20 + Math.floor(T * 40)) - 0.5) * 0.06;   // a tremble before it lifts
  if (T > T_BREAK) {
    const e = EASE.out3(sat((T - T_BREAK - h(8) * 0.08) / 0.45)), th = a0 + (1.5 + 0.25 * h(9)) * (T - T_BREAK) * e + 0.35 * e;
    const R = 3.0 + h(2) * 1.4, ox = C.x + Math.cos(th) * R, oy = C.y + Math.sin(th) * R * 0.48, oz = 2.7 + 1.5 * Math.sin(th + 0.7) + (h(3) - 0.5) * 0.8;
    x = lerp(x, ox, e); y = lerp(y, oy, e); z = lerp(z, oz, e); out.o = e;
    if (T > T_SET) {
      const f = sat((T - T_SET - h(10) * 0.18) / 0.32);
      x += Math.cos(th) * 0.8 * f; y += Math.sin(th) * 0.8 * GSQ * f; z *= 1 - f * f; out.o = e * (1 - f);
    }
  }
  out.x = x; out.y = y; out.z = Math.max(0, z);
  out.a = loose * (1 - sat((T - DUR - 0.6) / 0.6));
  return out;
}
const CP = { x: 0, y: 0, z: 0, s: 1, a: 0, k: 0, o: 0 };
// pass 'back' draws the chips behind him, 'front' those in front, 'ground' their shadows
function rubble(g, C, T, pass) {
  const c = g.c;
  for (let i = 0; i < NCHIP; i++) {
    const q = chipAt(C, i, T, CH); if (q.a <= 0.02) continue;
    if (pass === 'ground') { if (q.z > 0.15) { c.globalAlpha = 0.3 * q.a; c.fillStyle = '#000000'; c.fillRect(Math.round(g.X(q.x)) - 1, Math.round(g.Y(q.y, 0)), q.s + 1, 1); } continue; }
    if ((pass === 'back') !== (q.y < C.y)) continue;
    const px = Math.round(g.X(q.x)), py = Math.round(g.Y(q.y, q.z)), s = q.s;
    if (q.o > 0.05) {                                   // in the orbit: a short curved streak behind it (the flow)
      const p2 = chipAt(C, i, T - 0.12, CP);
      c.globalAlpha = 0.7 * q.o * q.a; c.fillStyle = i % 2 ? P.violet : P.mid;
      const n = 7; for (let k = 1; k <= n; k++) c.fillRect(Math.round(lerp(px, g.X(p2.x), k / n)), Math.round(lerp(py, g.Y(p2.y, p2.z), k / n)), 1, 1);
    }
    c.globalAlpha = q.a; c.fillStyle = CHIP[0]; c.fillRect(px - 1, py - 1, s + 2, s + 1);
    c.fillStyle = CHIP[1 + (q.k % 2)]; c.fillRect(px, py - 1, s, s);
    c.fillStyle = q.o > 0.3 && (i % 3 === 0) ? P.core : CHIP[3]; c.fillRect(px, py - 1, 1, 1);
  }
  c.globalAlpha = 1;
}

const script = {
  id: 'psychic', name: AWAKEN.cine, dur: DUR, tail: 1.6, pal: P,
  title: { t: T_YO, d: 0.6, text: AWAKEN.name, scale: 2, y: 0.22, pal: ['#ffffff', P.mid], bar: P.ink },
  body: {
    face: [[0, 0.15], [T_YO, 0.15], [T_YO + 0.08, -0.35, 'snap'], [T_STILL, -0.05, 'io'], [T_BREAK, 0.1, 'snap'], [DUR, 0.15, 'io']],
    // relaxed; the jolt at the shout; perfectly still; then upright and open at the break
    crouch: [[0, 0.15], [T_YO, 0.15], [T_YO + 0.07, 0.5, 'snap'], [T_STILL, 0.3, 'io'], [T_RISE, 0.22, 'io'], [T_BREAK - 0.05, 0.25], [T_BREAK, 0.02, 'snap'], [T_SET, 0.06], [3.2, 0.2, 'in'], [DUR, 0.12, 'io']],
    lf: [[0, 0], [T_YO + 0.07, 0.3, 'snap'], [T_STILL, 0.08, 'io'], [T_BREAK, -0.12, 'snap'], [T_SET, -0.05], [DUR, 0, 'io']],
    lr: [[0, 0.05], [T_YO + 0.07, -0.14, 'snap'], [T_STILL, 0, 'io'], [DUR, 0]],
    nod: [[0, -0.05], [T_IN, -0.15, 'io'], [T_YO + 0.07, -0.25, 'snap'], [T_STILL, 0.45, 'io'], [T_BREAK - 0.1, 0.5], [T_BREAK, -0.25, 'snap'], [T_SET, -0.1, 'io'], [DUR, 0, 'io']],
    hip: [[0, 0], [T_YO + 0.07, -0.15, 'snap'], [T_STILL, 0, 'io'], [T_BREAK, 0.1, 'snap'], [DUR, 0, 'io']],
    wide: [[0, 0.3], [T_YO + 0.07, 0.45, 'snap'], [T_STILL, 0.25, 'io'], [T_BREAK, 0.4, 'snap'], [DUR, 0.35, 'io']],
    // he leaves the floor: a slow levitation through the stillness, a little more at the break, down softly at the end
    lift: [[0, 0], [T_RISE, 0], [T_BREAK - 0.04, 0.45, 'io'], [T_BREAK + 0.25, 0.75, 'out3'], [T_SET, 0.62, 'io'], [3.22, 0, 'in'], [DUR, 0]],
    // the feet hang while he floats (toes down, one a little lower), planted again on the landing
    fS: [[0, [0.05, 0.5, 0]], [T_RISE, [0.05, 0.5, 0]], [T_BREAK, [0.15, 0.4, 0.18], 'io'], [T_SET, [0.15, 0.4, 0.2]], [3.2, [0.05, 0.5, 0], 'io'], [DUR, [0.05, 0.5, 0]]],
    fW: [[0, [-0.05, 0.5, 0]], [T_RISE, [-0.05, 0.5, 0]], [T_BREAK, [-0.12, 0.45, 0.32], 'io'], [T_SET, [-0.12, 0.45, 0.34]], [3.2, [-0.05, 0.5, 0], 'io'], [DUR, [-0.05, 0.5, 0]]],
    fSon: [[0, 0], [T_RISE - 0.1, 0], [T_RISE + 0.1, 1], [3.25, 1], [DUR, 0]], fWon: [[0, 0], [T_RISE - 0.1, 0], [T_RISE + 0.1, 1], [3.25, 1], [DUR, 0]],
    // the strong hand: the fingertip raised under the hovering ball; the flinch; down; both hands rise palms-up with the
    // rubble; open wide at the break; the strong palm up for the ball as it arrives
    hS: [[0, [0.38, 0.85, 1.55]], [T_IN, [0.38, 0.85, 1.65], 'io'], [T_YO, [0.38, 0.85, 1.65]], [T_YO + 0.08, [0.6, 0.8, 0.2], 'snap'], [T_STILL, [0.3, 0.5, -1.5], 'io'], [T_RISE, [0.3, 0.6, -1.4]], [T_BREAK - 0.05, [0.35, 0.95, -0.4], 'io'], [T_BREAK, [0.2, 1.25, 0.2], 'snap'], [T_BREAK + 0.62, [0.45, 0.9, -0.3], 'io'], [T_BREAK + 0.8, [0.5, 0.55, -0.7], 'io'], [DUR, [0.45, 0.5, -0.8], 'io']],
    hW: [[0, [0.55, 0.35, -0.75]], [T_IN, [0.55, 0.4, -0.7], 'io'], [T_YO, [0.55, 0.4, -0.7]], [T_YO + 0.08, [0.6, 0.9, 0.0], 'snap'], [T_STILL, [0.3, 0.5, -1.5], 'io'], [T_RISE, [0.3, 0.6, -1.4]], [T_BREAK - 0.05, [0.35, 0.95, -0.4], 'io'], [T_BREAK, [0.2, 1.25, 0.2], 'snap'], [T_SET, [0.3, 0.9, -0.6], 'io'], [DUR, [0.4, 0.5, -1.0], 'io']],
    pS: [[0, 3]], pW: [[0, 1]],
    ball: BALL, ballOn: [[0, 1]],
    ballRot: [[0, 0], [T_IN, 3], [T_YO, 12, 'in'], [T_DROP + 0.82, 18, 'out3'], [T_BREAK, 18], [T_BREAK + 0.78, 30, 'out3'], [DUR, 31]],
    // a hover that never quite settles: the ball bobs over the fingertip; on the floor it trembles before it lifts;
    // the whole body sways a little while he floats
    fn: (Pm, p, T) => {
      if (Pm.ball && T < T_YO) Pm.ball.z += 0.07 * Math.sin(T * 9);
      if (Pm.ball && T > T_PINS && T < T_BREAK) Pm.ball.z += 0.04 * Math.sin(T * 70) * sat((T - T_PINS) / 0.2);
      const k = sat((T - T_YO) / 0.04) * (1 - sat((T - T_YO - 0.2) / 0.1)); Pm.lr += Math.sin(T * 60) * 0.015 * k;
      const fl = sat((T - T_RISE) / 0.3) * (1 - sat((T - T_SET - 0.1) / 0.2)); Pm.lr += 0.04 * Math.sin(T * 2.2) * fl; Pm.lf += 0.03 * Math.sin(T * 1.7 + 1) * fl;
    },
  },
  // ---------------------------------------------------------------- the camera: wide, a slow push, the jolt, a floating crane, the opening
  lens: {
    follow: 0.7, followZ: 0.6,
    z: [[0, 1], [0.32, 0.84, 'crit'], [T_IN, 0.86], [T_YO - 0.02, 1.32, 'push'], [T_YO + 0.05, 1.26, 'snap'], [T_STILL, 1.36, 'io'], [T_BREAK - 0.03, 1.72, 'push'], [T_BREAK + 0.3, 1.22, 'crit'], [2.75, 1.02, 'io'], [T_SET + 0.05, 1.0], [DUR - 0.06, 1, 'io']],
    target: [[0, 'hero'], [0.32, 'pair:defender', 'crit'], [T_IN, 'pair:defender'], [T_YO - 0.02, 'hero', 'io'], [T_BREAK + 0.3, 'hero'], [2.75, 'pair:defender', 'crit'], [T_SET + 0.05, 'pair:defender'], [DUR - 0.08, 'hero', 'io']],
    ox: [[0, 0], [T_STILL, 0], [1.9, 0.025, 'io'], [2.2, -0.02, 'io'], [T_BREAK, 0], [DUR, 0]],
    oy: [[0, 0], [T_STILL, -0.02, 'io'], [T_BREAK, 0.02, 'io'], [T_SET, 0, 'io'], [DUR, 0]],
    roll: [[0, 0], [T_YO, 0], [T_YO + 0.05, -1.4, 'snap'], [T_STILL, 0, 'io'], [2.0, 0.7, 'io'], [T_BREAK - 0.05, -0.4, 'io'], [T_BREAK + 0.4, 0.5, 'io'], [T_SET, 0, 'io'], [DUR, 0]],
    fz: [[0, 3.6], [T_IN, 4.2, 'io'], [T_YO, 4.6], [T_YO + 0.05, 3.6, 'snap'], [T_STILL, 3.2, 'io'], [T_BREAK - 0.03, 4.8, 'io'], [T_BREAK + 0.3, 3.6, 'crit'], [DUR, 3.2, 'io']],
  },
  shake: [{ t: T_PINS + 0.15, amp: 0.5, f: 24, d: 3 }],
  kick: [{ t: T_YO, amp: 5, dir: 'side', f: 11, roll: 1.2 }, { t: T_DROP + 0.2, amp: 1, dir: 'down', f: 14 }, { t: T_BREAK, amp: 7, dir: 'up', f: 7, damp: 0.5 }],
  // ---------------------------------------------------------------- light: up and calm; grey and still; the colour back at the break
  stage: {
    col: '#0A0414',
    dark: [[0, 0], [0.3, 0.25, 'io'], [T_YO - 0.05, 0.45, 'io'], [T_STILL, 0.62, 'io'], [T_BREAK - 0.02, 0.86, 'io'], [T_BREAK, 0.5, 'snap'], [T_SET, 0.45], [DUR - 0.05, 0, 'io']],
    pool: [[0, 80], [T_YO, 56, 'io'], [T_STILL, 44, 'io'], [T_BREAK - 0.02, 30, 'io'], [T_BREAK, 70, 'snap'], [DUR - 0.05, 90]],
    bars: [[0, 0], [T_IN, 0.1, 'io'], [3.1, 0.1], [DUR - 0.05, 0, 'io']],
    mono: [[0, 0], [T_STILL - 0.05, 0], [T_STILL + 0.15, 0.7, 'io'], [T_BREAK - 0.02, 0.75], [T_BREAK + 0.2, 0, 'io']],
    wash: { col: '#f2e4ff', a: [[0, 0], [T_BREAK - 0.001, 0], [T_BREAK, 0.3, HOLD], [T_BREAK + 0.06, 0, 'out']] },
    rimCol: P.violet, rim: [[0, 0], [T_STILL, 0.35], [T_BREAK - 0.02, 0.8], [T_BREAK, 1, 'snap'], [T_SET, 0.5], [DUR - 0.05, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_RISE, 0.12], [T_BREAK - 0.05, 0.3], [T_BREAK, 0.6, 'snap'], [T_SET, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_BREAK - 0.05, 2.4, 'io'], [T_BREAK, 4.5, 'snap'], [DUR, 3.5]],
    vignCol: '#06020C', vign: [[0, 0], [T_IN, 0.4], [T_BREAK, 0.6], [3.1, 0.4], [DUR - 0.05, 0]],
  },
  // a thin, slow, curling edge (fluid; never a flare)
  aura: {
    k: [[0, 0], [T_RISE, 0.1, 'io'], [T_BREAK - 0.05, 0.45, 'io'], [T_BREAK, 0.9, 'snap'], [T_SET, 0.55], [DUR - 0.04, 0, 'io']],
    h: 8, amp: 2.2, speed: 0.55, side: 1, w: 1, alpha: 0.7, cols: [P.core, P.mid, P.violet, P.deep],
  },
  plant: { sfx: 'live.psychic.step', v: 0.5 },
  cues: [
    { t: 0.0, sfx: 'live.psychic.hum', v: 0.7 },
    { t: T_YO, sfx: 'live.psychic.yo', v: 0.9 },
    { t: T_DROP + 0.2, sfx: 'live.psychic.bounce', v: 0.6 },
    { t: T_DROP + 0.32, sfx: 'live.psychic.crack', v: 0.7 },
    { t: T_RISE, sfx: 'live.psychic.lift', v: 0.8 },
    { t: T_PINS, sfx: 'live.psychic.strain', v: 0.7 },
    { t: T_BREAK, sfx: 'live.psychic.release', v: 1 },
    { t: T_BREAK + 0.78, sfx: 'live.psychic.catch', v: 0.7 },
    { t: T_SET + 0.18, sfx: 'live.psychic.rain', v: 0.7 },
  ],
  fx: [
    // -- the hover: a thread of light from the fingertip up to the ball (dotted, it never touches), and the ball's own
    //    turning sparks - the ball moves by itself
    { t: 0, d: T_YO, pass: 'front', tag: 'energy', fn: (g, lt, C) => {
      const h = jt(C, 'handS', J0, 6), b = jt(C, 'ball', J1, 7.3), c = g.c, a = sat(lt / 0.2) * (lt > T_YO - 0.05 ? 0 : 1);
      const x0 = g.X(h.x), y0 = g.Y(h.y, h.z), x1 = g.X(b.x), y1 = g.Y(b.y, b.z - 0.45);
      c.globalAlpha = 0.7 * a; c.fillStyle = P.mid;
      for (let k = 1; k < 5; k++) if ((k + Math.floor(lt * 18)) % 2) c.fillRect(Math.round(lerp(x0, x1, k / 5)), Math.round(lerp(y0, y1, k / 5)), 1, 1);
      for (let i = 0; i < 6; i++) {
        const u = lt * (5 + 6 * sat((lt - T_IN) / 0.5)) + i * 0.35, x = b.x + Math.cos(u) * 0.5, zz = b.z + Math.sin(u) * 0.12;
        c.globalAlpha = (0.85 - i * 0.12) * a; c.fillStyle = i < 2 ? P.core : P.mid; c.fillRect(Math.round(g.X(x)), Math.round(g.Y(b.y, zz)), 1, 1);
      }
      c.globalAlpha = 1;
    } },
    // -- the coffee jelly: bobbing over his open weak palm, then dropped and broken in two on the floor
    { t: 0, d: DUR + 1.4, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = lt, side = -(C.m || 1) * 0.72;
      if (T < T_DROP) { jelly(g, C.hx + side, C.hy + 0.25, 3.55 + 0.1 * Math.sin(T * 4.5), sat(T / 0.15)); return; }
      const u = sat((T - T_DROP) / 0.32), z = 3.55 * (1 - u * u);
      jelly(g, C.hx + side + u * 0.2, C.hy + 0.3, Math.max(0.05, z), 1 - sat((T - (DUR + 0.6)) / 0.8), u >= 1 ? 1 : 0);
    } },
    { t: T_DROP + 0.32, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.hx - (C.m || 1) * 0.55, y: C.hy + 0.3, z: [0.05, 0.2], lt, n: 6, seed: C.seed + 1, shape: 'chip', speed: [1, 3], up: [1, 2.5], grav: 14, drag: 1, life: [0.25, 0.4], size: [1, 1], cols: [JELLY.cream, JELLY.body], split: true }) },
    // -- the limiter: two pins over his head (on the real head joint); they lift and shake, then snap
    { t: 0, d: T_BREAK, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const t = jt(C, 'top', J0, tall(C)), lift = EASE.out3(sat((lt - T_PINS) / 0.3)) * 0.7, sh = lt > T_PINS + 0.15 ? Math.sin(lt * 80) * (1 + 2 * sat((lt - T_PINS - 0.15) / 0.25)) : 0;
      pins(g, t.x, t.y, t.z - 0.1, 1, lift, sh);
    } },
    { t: T_PINS, d: T_BREAK - T_PINS, pass: 'split', tag: 'energy', fn: (g, lt, C) => { const t = jt(C, 'top', J0, tall(C)); g.gather({ x: t.x, y: t.y, z: t.z + 0.3, lt, n: 14, seed: C.seed + 2, r: [2.5, 5], z0: [1, 6], dur: [0.3, 0.45], stagger: 0.12, loop: 0.42, until: T_BREAK - T_PINS - 0.18, swirl: 1.8, len: 0.06, cols: [P.violet, P.mid, P.core], core: P.core, split: true }); } },
    // -- the stillness: the floor dust lifts in slow motes round him (floats up, never falls)
    { t: T_STILL + 0.05, d: T_SET - T_STILL + 0.4, pass: 'split', tag: 'mist', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt, n: 18, seed: C.seed + 3, shape: 'dot', radial: false, r: [0.8, 4.2], z: [0, 0.3], up: [0.3, 0.8], grav: -0.15, turb: 0.2, life: [1.0, 1.6], loop: 1.2, until: T_SET - T_STILL - 0.2, size: [1, 2], sizeC: [0.6, 1, 1, 0.6], alphaC: [0, 0.8, 0.8, 0], cols: ['#b8a8c4', '#8a7a96'], split: true }) },
    // -- the rubble: shadows on the floor, chips behind him, chips in front
    { t: T_STILL, d: DUR - T_STILL + 1.2, pass: 'ground', tag: 'debris', fn: (g, lt, C) => rubble(g, C, T_STILL + lt, 'ground') },
    { t: T_STILL, d: DUR - T_STILL + 1.2, pass: 'back', tag: 'debris', fn: (g, lt, C) => rubble(g, C, T_STILL + lt, 'back') },
    { t: T_STILL, d: DUR - T_STILL + 1.2, pass: 'front', tag: 'debris', fn: (g, lt, C) => rubble(g, C, T_STILL + lt, 'front') },
    // -- the orbit's path: a faint dashed tilted ellipse the rubble rides (back half behind him, front half in front)
    ...['back', 'front'].map((ps) => ({ t: T_BREAK + 0.05, d: T_SET - T_BREAK + 0.1, pass: ps, tag: 'energy', fn: (g, lt, C) => {
      const c = g.c, k = sat(lt / 0.25) * (1 - sat((lt - (T_SET - T_BREAK - 0.15)) / 0.2)), n = 64;
      c.fillStyle = P.violet;
      for (let i = 0; i < n; i++) {
        if ((i + Math.floor(lt * 20)) % 3 === 0) continue;
        const th = (i / n) * TAU, y = C.y + Math.sin(th) * 3.7 * 0.48; if ((ps === 'back') !== (y < C.y)) continue;
        c.globalAlpha = 0.45 * k; c.fillRect(Math.round(g.X(C.x + Math.cos(th) * 3.7)), Math.round(g.Y(y, 2.7 + 1.5 * Math.sin(th + 0.7))), 1, 1);
      }
      c.globalAlpha = 1;
    } })),
    // -- THE BREAK: the pins in bright chips off the head; a lens of bent air round his body that breathes and settles
    //    (two thin camera-facing ellipses, wobbling - no expanding blast); a soft floor ripple under him
    { t: T_BREAK, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const t = jt(C, 'top', J0, tall(C)); g.parts({ x: t.x, y: t.y, z: t.z + 0.3, lt, n: 14, seed: C.seed + 4, shape: 'chip', speed: [2, 6], up: [2, 5], grav: 9, drag: 2, life: [0.35, 0.6], size: [1, 2], cols: [PIN.hi, PIN.a, PIN.b], core: PIN.hi, split: true }); } },
    { t: T_BREAK, d: 0.9, pass: 'split', tag: 'waves', fn: (g, lt, C) => {
      const ch = jt(C, 'chest', J0, 3.6), k = 1 - sat((lt - 0.4) / 0.5);
      for (let i = 0; i < 2; i++) {
        const r = (1.7 + i * 0.9) * (1 + 0.12 * Math.sin(lt * 17 - i * 1.4) * Math.exp(-3 * lt)) * (0.8 + 0.2 * EASE.out3(sat(lt / 0.15)));
        g.ring({ x: ch.x, y: ch.y, z: ch.z, r, sq: 0.9, w: 1, col: i ? P.violet : P.core, alpha: (i ? 0.45 : 0.7) * k, kind: 'jagged', jag: 0.05, n: 28, seed: C.seed + 9 + Math.floor(lt * 20), split: true });
      }
    } },
    { t: T_BREAK, d: 0.8, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { for (let i = 0; i < 3; i++) { const u = sat((lt - i * 0.1) / 0.7); if (u <= 0 || u >= 1) continue; g.ring({ x: C.x, y: C.y, r: 1.2 + u * (3 + i), w: 1, col: i ? P.violet : P.mid, alpha: 0.6 * (1 - u), kind: 'circle' }); } } },
    // -- the floating shot: the ball's path round his body, a curved thread behind it while it rides in
    { t: T_BREAK + 0.05, d: 0.75, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const b = jt(C, 'ball', J1, 3), dx = b.x - C.hx, dy = (b.y - C.hy) / 0.5, R = Math.hypot(dx, dy); if (R < 0.4) return;
      const a0 = Math.atan2(dy, dx), dirn = (C.m || 1) > 0 ? -1 : 1, k = 1 - sat((lt - 0.55) / 0.2);
      for (let i = 0; i < 3; i++) g.curved({ x: C.hx, y: C.hy, z: b.z - 0.15 * i, r: R, a0: a0 + dirn * (0.35 + i * 0.3), span: 0.55, w: 2 - (i > 0), sq: 0.5, col: i ? P.violet : P.mid, alpha: (0.8 - i * 0.25) * k });
    } },
    // -- the settle: a soft pink pool and the chips' dust where they land
    { t: T_SET + 0.2, d: 1.0, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 12, seed: C.seed + 6, r0: [2.2, 3.6], r1: [3.2, 4.8], life: [0.5, 0.8], size: [2, 3], cols: ['#b8a8c4', '#6a5a78', '#2a1f30'], alpha: 0.45, rise: 0.1, split: true }) },
    { t: T_BREAK + 0.1, d: DUR - T_BREAK + 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 2.2, col: P.pinkLo, alpha: 0.28 * (1 - sat((lt - 0.8) / 1.2)), dither: true }) },
  ],
  // the timbre: air and glass - a hum, airy swirls, small glassy clicks of rubble, one soft bent pressure at the break
  // (no thump, no bell-sting): fluid, never percussive
  sounds: {
    'live.psychic.hum': (s) => { s.osc('sine', 330, 340, 1.0, { gain: 0.025, attack: 0.3 }); s.osc('sine', 495, 505, 1.0, { gain: 0.015, attack: 0.3 }); return 1.0; },
    'live.psychic.yo': (s) => { s.noise(0.18, { type: 'bandpass', f0: 1200, f1: 700, q: 1.5, gain: 0.1, attack: 0.01 }); s.osc('square', 260, 180, 0.16, { gain: 0.03, lp: 1500 }); return 0.2; },
    'live.psychic.bounce': (s) => { s.osc('sine', 140, 70, 0.1, { gain: 0.2 }); s.osc('sine', 130, 66, 0.08, { gain: 0.12, at: 0.35 }); return 0.5; },
    'live.psychic.crack': (s) => { s.noise(0.08, { type: 'highpass', f0: 1800, gain: 0.08, attack: 0.002 }); s.osc('sine', 600, 300, 0.06, { gain: 0.04 }); return 0.1; },
    'live.psychic.step': (s) => { s.noise(0.02, { type: 'bandpass', f0: 900, q: 2, gain: 0.08, attack: 0.002 }); s.osc('sine', 110, 70, 0.03, { gain: 0.04 }); return 0.04; },
    // the rubble coming loose: tiny glassy clicks scattered over a rising airy swell
    'live.psychic.lift': (s) => {
      s.sweep(300, 1400, 0.8, { gain: 0.05, q: 1.2 });
      for (let i = 0; i < 9; i++) s.osc('triangle', 2400 + (i * 397) % 1300, 2200 + (i * 211) % 900, 0.025, { gain: 0.018, at: 0.05 + i * 0.07 + ((i * 37) % 10) * 0.004 });
      s.osc('sine', 165, 196, 0.8, { gain: 0.03, attack: 0.4 });
      return 0.85;
    },
    // the pins straining: a thin rising whine with a slow wobble
    'live.psychic.strain': (s) => { const v = s.osc('sine', 880, 1320, 0.42, { gain: 0.025, attack: 0.2 }); s.trem(v, 18, 0.5); s.noise(0.42, { type: 'bandpass', f0: 3000, f1: 5200, q: 6, gain: 0.02, attack: 0.3 }); return 0.43; },
    // THE RELEASE: two glassy snaps, then the air bends - a low tone that sags and swells back, a long airy swirl
    'live.psychic.release': (s) => {
      s.noise(0.012, { type: 'highpass', f0: 6000, gain: 0.3, attack: 0.0004 }); s.osc('triangle', 3520, 2900, 0.05, { gain: 0.05 });
      s.osc('triangle', 3136, 2600, 0.05, { gain: 0.04, at: 0.035 });
      s.osc('sine', 98, 49, 0.35, { gain: 0.22, attack: 0.01, at: 0.02 }); s.osc('sine', 49, 73, 0.9, { gain: 0.16, attack: 0.1, at: 0.3 });
      s.noise(1.2, { type: 'bandpass', f0: 500, f1: 2200, q: 1.4, gain: 0.07, attack: 0.25, at: 0.05 });
      s.sweep(2400, 600, 0.9, { gain: 0.04, q: 2.5, at: 0.4 });
      return 1.3;
    },
    // the ball arriving in the palm: a soft pat and an airy settle
    'live.psychic.catch': (s) => { s.noise(0.03, { type: 'bandpass', f0: 700, q: 1.5, gain: 0.12, attack: 0.002 }); s.osc('sine', 220, 180, 0.12, { gain: 0.05 }); s.sweep(1800, 900, 0.3, { gain: 0.03, q: 2 }); return 0.32; },
    // the rubble raining down: a patter of tiny clicks thinning out
    'live.psychic.rain': (s) => { for (let i = 0; i < 14; i++) s.noise(0.012, { type: 'bandpass', f0: 1800 + (i * 431) % 1600, q: 3, gain: 0.05 * (1 - i / 16), attack: 0.0006, at: i * 0.035 + ((i * 53) % 7) * 0.006 }); return 0.6; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (TRUE POWER): the floor rises
// True Power is played, not watched: the carrier is pulled to him, the ball taken, he flies and dunks. Riding with him:
// a few chips of the floor in a slow tilted orbit round his chest. The raise lifts the floor chips under him and they
// hang; the pull draws curved streams of air in toward him; the take wraps the point in a tight orbit; the finish is
// the LETTING GO - a dome of hanging rubble over the rim drops at once and bounces on the boards, with a bent-air
// ellipse that breathes in (not a ring burst, no shards, no glint).
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const orbitChips = (g, C, lt, k, n, R, zc, sd) => {
  const c = g.c;
  for (let i = 0; i < n; i++) {
    const th = hsh(sd, i, 1) * TAU + lt * (1.3 + 0.2 * hsh(sd, i, 2)), r = R * (0.85 + 0.3 * hsh(sd, i, 3));
    const x = C.hx + Math.cos(th) * r, y = C.hy + Math.sin(th) * r * 0.45, z = zc + Math.sin(th + 0.7) * 0.9, s = 1 + (i % 2);
    if ((g.pass === 'back') !== (y < C.hy)) continue;
    const px = Math.round(g.X(x)), py = Math.round(g.Y(y, z));
    c.globalAlpha = k; c.fillStyle = CHIP[0]; c.fillRect(px - 1, py - 1, s + 2, s + 1); c.fillStyle = CHIP[2]; c.fillRect(px, py - 1, s, s); c.fillStyle = P.core; c.fillRect(px, py - 1, 1, 1);
  }
  c.globalAlpha = 1;
};
function kit() {
  return {
    stage: { dark: 0.38, pool: 50, rim: 0.55, rimCol: P.violet, floor: 0.2, floorCol: P.mid },
    trail: { col: P.violet, tint: 0.5, life: 0.2, alpha: 0.45 },
    fx: [{ t: 0, pass: 'split', tag: 'debris', fn: (g, lt, C) => { if (C.env > 0.03) orbitChips(g, C, lt, 0.9 * C.env, 6, 1.9, (C.hz || 0) + 3, 61); } }],
    // the raise: the floor chips under him come loose and rise to hang at different heights (with their shadows)
    start: () => [it(0, 1.6, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: 0, lt, n: 16, seed: b.seed, shape: 'chunk', radial: false, r: [0.8, 3.4], speed: 0, up: [1.6, 3.4], grav: 2.2, drag: 0, life: [1.3, 1.6], size: [2, 3], sizeC: [0.6, 1, 1, 1], alphaC: [0, 1, 1, 0], cols: [CHIP[1], CHIP[2]], core: CHIP[3], dark: CHIP[0], shadow: true, split: true }), 'debris'),
      it(0, 0.8, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 3, shape: 'dot', radial: false, r: [0.5, 3], z: [0, 0.3], up: [0.4, 1.0], grav: -0.2, life: [0.6, 0.8], size: [1, 2], alphaC: [0, 0.8, 0], cols: ['#b8a8c4', '#8a7a96'], split: true }), 'mist')],
    // the pull and the flight: curved streams of bent air drawn in toward him
    step: () => [it(0, 0.5, 'split', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.45)), k = 1 - sat((lt - 0.25) / 0.25); for (let i = 0; i < 3; i++) g.curved({ x: b.x, y: b.y, z: (b.z || 0) + 2.4 + i * 0.5, r: lerp(4.2, 1.2, u) + i * 0.4, a0: hsh(b.seed, i, 1) * TAU + u * 1.6, span: 0.9, w: 2, sq: 0.55, col: i ? P.violet : P.mid, alpha: 0.85 * k, split: true }); }, 'energy')],
    // the take: a tight orbit of chips wraps the point where the ball was taken, and closes on it
    hit: () => [it(0, 0.6, 'split', (g, lt, C, b) => { const u = EASE.out3(sat(lt / 0.5)), c = g.c; for (let i = 0; i < 8; i++) { const th = (i / 8) * TAU + lt * 7, r = lerp(1.4, 0.35, u), x = b.x + Math.cos(th) * r, y = b.y + Math.sin(th) * r * 0.45, z = (b.z || 0) + 3.2 + Math.sin(th) * 0.3; if ((g.pass === 'back') !== (y < b.y)) continue; c.globalAlpha = 1 - sat((lt - 0.4) / 0.2); c.fillStyle = i % 2 ? P.mid : CHIP[3]; c.fillRect(Math.round(g.X(x)), Math.round(g.Y(y, z)), 2, 2); } c.globalAlpha = 1; }, 'debris')],
    finish: () => [
      // the dome of hanging rubble over the place, and its fall: all at once, with bounces and shadows
      it(0, 1.7, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [3, 8], lt, n: 26, seed: b.seed + 11, shape: 'chunk', radial: false, r: [0.3, 3.6], speed: [0.2, 1], up: [-1, 0.5], grav: 24, rest: 0.35, drag: 0.4, life: [1.3, 1.7], size: [2, 4], cols: [CHIP[2], CHIP[1]], core: CHIP[3], dark: CHIP[0], shadow: true, split: true }), 'debris'),
      // the air bends inward: two thin breathing ellipses that close on the place, slowly
      it(0, 0.9, 'split', (g, lt, C, b) => { const k = 1 - sat((lt - 0.45) / 0.45); for (let i = 0; i < 2; i++) g.ring({ x: b.x, y: b.y, z: (b.z || 0) + 3, r: lerp(3.6 + i, 1.4 + i * 0.6, EASE.out3(sat(lt / 0.7))) * (1 + 0.08 * Math.sin(lt * 15 + i)), sq: 0.9, w: 1, col: i ? P.violet : P.core, alpha: 0.7 * k, kind: 'jagged', jag: 0.05, n: 26, seed: b.seed + 20 + Math.floor(lt * 18), split: true }); }, 'waves'),
      it(0.25, 1.0, 'split', (g, lt, C, b) => g.dust({ x: b.x, y: b.y, lt, n: 12, seed: b.seed + 13, r0: [0.5, 1.5], r1: [2.5, 4], life: [0.5, 0.85], size: [2, 3], cols: ['#b8a8c4', '#6a5a78', '#2a1f30'], alpha: 0.5, rise: 0.15, split: true }), 'dust'),
      it(0, 1.2, 'ground', (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 2.6, col: P.pinkLo, alpha: 0.35 * (1 - sat((lt - 0.5) / 0.7)), dither: true }), 'ground'),
    ],
    // a blink: a curved thread of bent air between the two places
    dash: () => [it(0, 0.35, 'split', (g, lt, C, b) => { const mx = (b.x + b.x1) / 2, my = (b.y + b.y1) / 2, R = Math.hypot(b.x1 - b.x, b.y1 - b.y) / 2; if (R < 0.3) return; const a0 = Math.atan2(b.y1 - b.y, b.x1 - b.x); g.curved({ x: mx, y: my, z: 3, r: R, a0: a0 + Math.PI / 2, span: 1.8, w: 2, sq: 0.4, col: P.mid, alpha: 1 - sat(lt / 0.35) }); }, 'energy')],
  };
}

let done = false;
export function registerLive(anime) {
  if (done) return script;
  done = true;
  registerLiveScript(script, [AWAKEN.cine]);
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'psychic live sfx'); }
  registerUlt('psychic', kit, { impactFrames: false });
  return script;
}
export default script;
