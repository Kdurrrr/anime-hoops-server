// VAMPIRE's Awakening, "IT WAS ME, BALLER!", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate kit
// (ULT_KIT, registered by fx.js). Nobody else is touched or drawn on; never a face, fangs, a cape or a figure.
//
// (q14) The idea: TIME STOPS AND ONLY HE MOVES. A gold clock face draws itself on the floor round him and ticks,
// faster and faster, while he raises one hand like a conductor; on the twelfth tick he throws the hand down and the
// world inverts from his chest outward - and then stands still: grey and gold, the dust hanging in the air, the
// camera frozen at a tilt, no sound but his own heels. He walks through the stopped world toward the defender
// (three real steps), flicks a fan of gold needles that stop dead a foot from his hand, turns his back, walks back to
// where he stood - and time resumes: colour floods back, the clock's hand whirls to catch up, the dust falls, the
// needles strike the floor round the defender's feet. From the outside he never moved.
// The six phases (2.9 s, the Style's hold) - its own beat grid: 12 accelerating ticks (0.08 .. 1.22), the stop 1.24
// (early: the long part is the stopped world), steps 1.34 - 1.82, the flick 1.86, the about-face 1.94, steps back
// 2.06 - 2.42, the resume 2.44
//   ESTABLISHMENT 0 - 0.45    pulled out on him and the defender; tall, chin up, one hand behind his back; tick, tock
//   ANTICIPATION  0.45 - 0.98 the dial draws itself on the floor and its hand runs; his strong hand rises high, palm out,
//                             the weight goes back; a creeping push in
//   ESCALATION    0.98 - 1.22 the ticks run together, a gold ring closes on him from the court's edge, the hand held
//   CLIMAX        1.24        THE STOP: the hand thrown down, the world inverted from his chest outward and back; then
//                             the stopped grade (grey-gold) and a hard cut to a frozen tilted wide frame
//   AFTERMATH     1.3 - 2.44  the stopped world: he walks, flicks the needles (they hang), about-faces, walks back; every
//                             heel leaves a frozen ripple; the title hangs in the air
//   RETURN        2.44 - 2.9  time resumes: colour, the needles strike, the dust falls, camera and body home
import { sat, lerp, TAU } from '../../live/kit.js';

const P = { core: '#f6f2e4', gold: '#e2b23c', hot: '#fff0a0', deep: '#8a6418', burg: '#5e1a2a', ink: '#1c1b1f', pale: '#d8f0d8', green2: '#3d8a5e', mid: '#c9a23a', void: '#0b0a0d' };
const DUR = 2.9;
const TICKS = [0.08, 0.38, 0.62, 0.8, 0.92, 1.0, 1.06, 1.11, 1.15, 1.18, 1.2, 1.22];
const T_DIAL = 0.45, T_RAISE = 0.95, T_STOP = 1.24, T_W0 = 1.34, T_W1 = 1.82, T_FLICK = 1.86, T_TURN = 1.94, T_B0 = 2.06, T_GO = 2.44, T_OUT = 2.62;
const OUT = [2.2, 0.7];                      // where the stopped-time walk takes him (stage ft: x toward the faced side)
const L = 0.5, FR = 0.36;                     // half a stride (ft), the feet's spread
const DIAL_R = 3.1;
const J = {}, S1 = {};

// a walk of n steps from stage spot a to b between t0 and t1, the weak foot first: the moving foot swings from behind
// to in front, lifted at mid-step; the planted one goes back under the body as it advances (it stays on the floor)
function walk(t0, t1, n, a, b) {
  const slide = [], fS = [], fW = [], dt = (t1 - t0) / n;
  for (let i = 0; i < n; i++) {
    const ta = t0 + i * dt, tb = t0 + (i + 1) * dt, u = (i + 1) / n, W = i % 2 === 0;
    slide.push([tb, [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], 'lin']);
    (W ? fW : fS).push([ta, [-L, FR, 0]], [ta + dt * 0.5, [0, FR, 0.42], 'out'], [tb, [L, FR, 0], 'in']);
    (W ? fS : fW).push([ta, [L, FR, 0]], [tb, [-L, FR, 0], 'lin']);
  }
  return { slide, fS, fW };
}
const W1 = walk(T_W0, T_W1, 3, [0, 0], OUT), W2 = walk(T_B0, T_GO - 0.02, 3, OUT, [0, 0]);

// the clock: which tick is the last one passed, and the hand's angle (it snaps one twelfth per tick, stops on 12)
function tickOf(T) { let i = -1; for (let k = 0; k < TICKS.length; k++) if (T >= TICKS[k]) i = k; return i; }
function handAng(T) {
  const i = tickOf(T), snap = i >= 0 ? sat((T - TICKS[i]) / 0.025) : 0, base = -Math.PI / 2;
  let a = base + ((i + snap) / 12) * TAU;
  if (T >= T_GO) a += TAU * 2.2 * (1 - Math.pow(1 - sat((T - T_GO) / 0.3), 3));   // time catching up: it whirls
  return a;
}
// the defender (cached for the run: he is held while the cinematic plays)
function foe(C) {
  const R = C.R; if (R.vf) return R.vf;
  const d = C.subject ? C.subject('defender', S1) : null, ok = d && Math.hypot(d.x - C.x, d.y - C.y) > 2;
  R.vf = ok ? { x: d.x, y: d.y } : { x: C.x + (C.m || 1) * 7, y: C.y + 0.8 };
  return R.vf;
}
// the needles: a fan leaves his hand at the flick (the hand's place from the walk's own constants: pure in T) and
// each stops dead in the air on a ring round the defender, pointing in at him (a cage of stopped needles); on the
// resume they all strike the floor round his feet
const NEEDLES = [0, 1, 2, 3, 4, 5, 6];
function needle(C, i, T) {
  const m = C.m || 1, ox = C.x + m * (OUT[0] + 0.7), oy = C.y + OUT[1] + 0.2, oz = 4.1, f = foe(C), n = NEEDLES.length;
  const ring = Math.atan2(oy - f.y, ox - f.x) + ((i - (n - 1) / 2) / n) * Math.PI * 1.5;
  const hx = f.x + Math.cos(ring) * 2.2, hy = f.y + Math.sin(ring) * 1.5, hz = 2.6 + 1.4 * ((i * 3) % 5) / 4;
  const tx = f.x + Math.cos(ring) * 0.9, ty = f.y + Math.sin(ring) * 0.6;
  const aIn = Math.atan2(ty - hy, tx - hx);
  if (T < T_GO) { const u = 1 - Math.pow(1 - sat((T - T_FLICK - i * 0.012) / 0.09), 3); return { x: lerp(ox, hx, u), y: lerp(oy, hy, u), z: lerp(oz, hz, u), a: u < 0.5 ? Math.atan2(hy - oy, hx - ox) : aIn, stuck: 0, tx, ty }; }
  const u = sat((T - T_GO - i * 0.018) / 0.07);
  return { x: lerp(hx, tx, u), y: lerp(hy, ty, u), z: lerp(hz, 0.25, u), a: aIn, stuck: u >= 1 ? 1 : 0, tx, ty };
}
// a needle with volume: a dark edge under a two-tone blade, a dark grip, and its shadow on the floor
function drawNeedle(g, n, a) {
  const len = 1.5, dx = Math.cos(n.a) * len, dy = Math.sin(n.a) * len * 0.8, dz = n.stuck ? 0.55 : 0;
  const tx = n.x, ty = n.y, tz = n.stuck ? 0.05 : n.z, bx = tx - dx, by = ty - dy, bz = tz + dz;
  g.lineW(bx, by, 0, tx, ty, 0, P.void, 1, a * 0.55);
  g.lineW(bx, by, bz - 0.06, tx, ty, tz - 0.06, P.deep, 2, a);
  g.taper({ x0: bx, y0: by, z0: bz, x1: tx, y1: ty, z1: tz, w0: 3, w1: 1, cols: [P.core, P.hot, P.gold], alpha: a });
  g.lineW(bx - dx * 0.25, by - dy * 0.25, bz + dz * 0.25, bx, by, bz, P.ink, 2, a);
}
// the dust of the court in the light: it drifts down, stops dead at the stop, falls when time resumes
function dust(g, C, T, front) {
  const n = 26, tEff = Math.min(T, T_STOP), fall = T > T_GO ? T - T_GO : 0, a = 1 - sat((T - T_GO - 0.25) / 0.3);
  if (a <= 0.03) return;
  for (let i = 0; i < n; i++) {
    const h1 = ((i * 97) % 53) / 53, h2 = ((i * 61) % 41) / 41, h3 = ((i * 37) % 29) / 29;
    const ang = h1 * TAU, r = 1.6 + 4.6 * h2, x = C.x + Math.cos(ang) * r + Math.sin(tEff * 0.9 + i) * 0.25, y = C.y + Math.sin(ang) * r * 0.7;
    if ((y > C.y + 0.1) !== front) continue;
    const z = Math.max(0, 1 + 5.5 * h3 - tEff * 0.5 - 0.5 * 14 * fall * fall);
    const col = i % 4 === 0 ? P.hot : i % 4 === 1 ? P.core : P.gold, s = i % 5 === 0 ? 2 : 1;
    g.lineW(x, y, z, x, y, z, col, s, a * (T > T_STOP && T < T_GO ? 1 : 0.7));
  }
}

const script = {
  id: 'vampire', name: 'vampire.itWasMe', dur: DUR, tail: 1.5, pal: P,
  title: { t: 1.44, d: 0.9, text: 'IT WAS ME, BALLER!', scale: 2, y: 0.82, pal: ['#ffffff', P.gold], bar: P.burg },

  // ---------------------------------------------------------------- the body: the conductor's hand, the stop, the walk
  body: {
    face: [[0, 0.45], [0.42, 0.5], [T_RAISE, 0.95, 'io'], [T_STOP, 0.75, 'snap'], [T_W0, 1.28, 'io'], [T_TURN, 1.28], [T_B0, -1.86, 'io'], [T_GO, -1.86], [T_OUT, -0.7, 'io'], [DUR, 0.1, 'io']],
    crouch: [[0, 0.04], [T_RAISE, 0.02, 'io'], [T_STOP, 0.22, 'snap'], [T_W0, 0.06, 'out3'], [T_GO, 0.06], [T_GO + 0.04, 0.18, 'snap'], [2.7, 0.05, 'out3'], [DUR, 0.02, 'io']],
    lf: [[0, 0], [T_RAISE, -0.14, 'io'], [T_STOP, 0.16, 'snap'], [T_W0, 0.03, 'out3'], [1.82, 0.03], [T_FLICK, 0.12, 'snap'], [1.98, 0.02, 'io'], [DUR, 0, 'io']],
    nod: [[0, -0.15], [0.42, -0.24, 'io'], [T_RAISE, -0.38, 'io'], [1.2, -0.4], [T_STOP, 0.12, 'snap'], [T_W0 + 0.04, -0.22, 'out3'], [T_GO, -0.22], [T_GO + 0.04, -0.34, 'snap'], [DUR, 0, 'io']],
    hip: [[0, 0.1], [T_RAISE, -0.24, 'io'], [T_STOP, 0.32, 'snap'], [1.42, 0, 'out3'], [1.82, 0], [T_FLICK, 0.28, 'snap'], [2.0, 0, 'io'], [DUR, 0]],
    hipLag: 0.07, hipFollow: 0.8,
    wide: [[0, 0.15], [T_STOP - 0.02, 0.15], [T_STOP, 0.42, 'snap'], [T_W0, 0.2, 'io'], [DUR, 0.15]],
    jit: [[0, 0], [DUR, 0]],
    slide: [[0, [0, 0]], [T_W0, [0, 0]], ...W1.slide, [T_B0, OUT], ...W2.slide, [DUR, [0, 0]]],
    // the strong hand at his lapel; raised high and open (the conductor), thrown down and out (the stop); back at the
    // lapel for the walk; the flick at the defender; an open palm at the resume ("it was me"); home
    hS: [[0, [0.3, -0.15, -0.55]], [0.42, [0.3, -0.15, -0.55]], [T_RAISE, [0.75, 0.55, 1.5], 'back'], [1.2, [0.72, 0.6, 1.62]], [T_STOP, [0.55, 1.25, -0.3], 'snap'], [T_W0, [0.55, 1.15, -0.45], 'out3'],
      [1.5, [0.3, -0.12, -0.6], 'io'], [1.82, [0.3, -0.12, -0.6]], [T_FLICK, [1.25, 0.15, 0.25], 'snap'], [2.0, [0.35, -0.1, -0.55], 'io'], [T_GO, [0.35, -0.1, -0.55]],
      [T_GO + 0.05, [0.45, 0.55, 0.35], 'snap'], [2.7, [0.3, 0.5, -0.9], 'io'], [DUR, [0.2, 0.4, -1.7], 'io']],
    // the weak hand behind his back the whole time (the aristocrat)
    hW: [[0, [-0.35, -0.1, -1.05]], [T_OUT, [-0.35, -0.1, -1.05]], [DUR, [0.1, 0.4, -1.7], 'io']],
    pS: [[0, 0]], pW: [[0, 2], [T_OUT, 2], [DUR, 0]],
    fS: [[0, [0.05, FR, 0]], [T_STOP - 0.02, [0.05, FR, 0]], [T_STOP, [0.2, 0.5, 0], 'snap'], ...W1.fS, [T_TURN, [0, FR, 0], 'io'], ...W2.fS, [2.6, [0.05, FR, 0], 'io'], [DUR, [0.05, FR, 0]]],
    fW: [[0, [-0.05, FR, 0]], [T_STOP - 0.02, [-0.05, FR, 0]], [T_STOP, [-0.25, 0.5, 0], 'snap'], ...W1.fW, [T_TURN, [0, FR, 0], 'io'], ...W2.fW, [2.6, [-0.05, FR, 0], 'io'], [DUR, [-0.05, FR, 0]]],
    fSon: [[0, 0], [0.2, 1], [2.66, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.66, 1], [DUR, 0]],
    hair: [[0, 1], [T_STOP, 1], [T_STOP + 0.02, 0], [T_GO, 0], [T_GO + 0.02, 1.4], [DUR, 1]],
  },

  // ---------------------------------------------------------------- the camera: wide, a creeping push to the raised
  // hand, then a hard cut to a frozen tilted wide frame that does not follow him; it lets go on the resume
  lens: {
    follow: 0.18,
    z: [[0, 1], [0.36, 0.8, 'crit'], [T_DIAL, 0.82], [T_RAISE, 1.36, 'push'], [1.22, 1.62, 'push'], [T_STOP, 1.14, 'hold'], [T_GO, 1.24, 'lin'], [T_GO + 0.04, 1.34, 'snap'], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.36, 'pair:defender', 'crit'], [0.6, 'pair:defender'], [T_RAISE, 'hero', 'io'], [T_STOP, 'pair:defender', 'hold'], [T_GO, 'pair:defender'], [2.84, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [T_RAISE, 0.05, 'io'], [T_STOP, 0.02, 'hold'], [T_GO, 0.02], [2.86, 0, 'io']],
    roll: [[0, 0], [T_RAISE, 0], [1.22, -1.4, 'io'], [T_STOP, 3.6, 'hold'], [T_GO, 3.6], [T_GO + 0.05, 0, 'snap'], [DUR, 0]],
    fz: [[0, 3.2], [T_RAISE, 4.0, 'io'], [T_STOP, 3.0, 'hold'], [T_GO, 3.0], [DUR, 3.2, 'io']],
  },
  kick: [{ t: T_STOP, amp: 5, dir: 'down', f: 10, damp: 0.5 }, { t: T_FLICK, amp: 1.4, dir: 'foe', f: 14 }, { t: T_GO, amp: 6, dir: 'foe', f: 9, damp: 0.55, roll: 0.6 }],
  shake: [{ t: T_GO + 0.02, amp: 1.5, f: 11, d: 6, ang: 0.3 }],

  // ---------------------------------------------------------------- light: a spot on him; then the stopped grade
  // (the whole world grey and gold, never dark); colour back on the resume
  stage: {
    col: '#0b0a0d',
    dark: [[0, 0], [0.36, 0.25, 'out'], [T_RAISE, 0.6, 'io'], [1.22, 0.72], [T_STOP, 0.3, 'hold'], [T_GO, 0.3], [T_GO + 0.04, 0.15, 'snap'], [2.86, 0, 'io']],
    pool: [[0, 90], [T_RAISE, 42, 'io'], [1.22, 30], [T_STOP, 130, 'hold'], [DUR, 130]],
    mono: [[0, 0], [T_RAISE, 0.3, 'io'], [1.22, 0.45], [T_STOP + 0.12, 0.5], [T_STOP + 0.2, 1, 'snap'], [T_GO, 1], [T_GO + 0.08, 0, 'out3']],
    wash: { col: '#b08a30', a: [[0, 0], [T_STOP + 0.12, 0], [T_STOP + 0.26, 0.16, 'out3'], [T_GO, 0.16], [T_GO + 0.05, 0, 'snap']] },
    rimCol: P.gold, rim: [[0, 0], [T_RAISE, 0.5], [1.22, 0.9], [T_STOP, 1, 'hold'], [T_GO, 0.8], [2.8, 0, 'io']],
    floorCol: P.deep, floor: [[0, 0], [T_RAISE, 0.35], [1.22, 0.6], [T_STOP, 0.15, 'hold'], [DUR, 0]],
    floorR: [[0, 4], [DUR, 4]],
    vignCol: '#060507', vign: [[0, 0], [0.42, 0.45], [1.22, 0.7], [T_STOP, 0.55, 'hold'], [T_GO, 0.6], [2.86, 0, 'io']],
  },
  // a thin gold flame that grows with the raised hand and STOPS with time (gone in the stopped world); a burst on the resume
  aura: {
    k: [[0, 0], [T_DIAL, 0.15], [1.22, 0.7], [T_STOP, 0, 'snap'], [T_GO, 0], [T_GO + 0.04, 0.9, 'snap'], [2.85, 0, 'io']],
    h: 10, amp: 0.35, speed: 0.8, side: 1, w: 1, alpha: 0.65, cols: [P.hot, P.gold, P.deep, P.burg, P.ink],
  },
  flash: [{ t: T_GO, d: 0.03, col: P.hot, a: 0.18 }],
  lines: [],
  // every heel in the stopped world leaves a ripple that does not spread (time is stopped): it waits for the resume
  plant: {
    sfx: 'live.vampire.heel', v: 0.75,
    fx: [{ d: 1.4, pass: 'back', tag: 'waves', fn: (g, lt, C, it) => {
      const T = g.T; if (it.plant.t < T_STOP || it.plant.t > T_GO) return;
      const r = 0.15 + 0.4 * sat(lt / 0.06) + (T > T_GO ? 2 * sat((T - T_GO) / 0.25) : 0), a = T > T_GO ? 1 - sat((T - T_GO) / 0.25) : 1;
      g.ring({ x: it.x, y: it.y, r, w: 1, col: P.hot, alpha: 0.9 * a }); g.ring({ x: it.x, y: it.y, r: r * 0.55, w: 1, col: P.gold, alpha: 0.6 * a });
    } }],
  },

  cues: [
    ...TICKS.map((t, i) => ({ t, sfx: i < 11 ? 'live.vampire.tick' : 'live.vampire.tick12', v: 0.5 + 0.04 * i, pitch: i % 2 ? 0.86 : 1 })),
    { t: 0.04, sfx: 'live.vampire.in', v: 0.6 },
    { t: T_DIAL, sfx: 'live.vampire.dial', v: 0.5 },
    { t: 0.98, sfx: 'live.vampire.rise', v: 0.7 },
    { t: T_STOP, sfx: 'live.vampire.stop', v: 1 },
    { t: T_STOP + 0.3, sfx: 'live.vampire.still', v: 0.6 },
    { t: T_FLICK, sfx: 'live.vampire.flick', v: 0.8 },
    { t: T_GO, sfx: 'live.vampire.resume', v: 1 },
    { t: T_GO + 0.07, sfx: 'live.vampire.strike', v: 0.85 },
  ],

  fx: [
    // -- the clock face on the floor: a ring that draws itself, twelve ticks, a hand that snaps tick by tick and stops
    //    dead on 12; lit ticks behind the hand; on the resume the hand whirls and the face fades
    { t: T_DIAL, d: DUR + 0.3 - T_DIAL, pass: 'back', tag: 'ground', fn: (g, lt, C) => {
      const T = T_DIAL + lt, u = sat(lt / 0.3), a = (T < T_GO ? 1 : 1 - sat((T - T_GO - 0.15) / 0.35)) * 0.95, x = C.x, y = C.y;
      if (a <= 0.03) return;
      g.ring({ x, y, r: DIAL_R + 0.06, w: 1, col: P.ink, alpha: a * 0.7, kind: 'dash', n: 48, frac: u });
      g.ring({ x, y, r: DIAL_R, w: 1, col: P.gold, alpha: a, kind: 'dash', n: 48, frac: u });
      g.ring({ x, y, r: DIAL_R * 0.84, w: 1, col: P.deep, alpha: a * 0.6, kind: 'dash', n: 60, frac: 0.5 * u });
      const last = tickOf(T);
      for (let k = 0; k < 12; k++) {
        if (k / 12 > u + 0.02) continue;
        const ang = -Math.PI / 2 + ((k + 1) / 12) * TAU, lit = k <= last, big = k % 3 === 2, r0 = DIAL_R * (big ? 0.74 : 0.82);
        g.floorLine({ x0: x + Math.cos(ang) * r0, y0: y + Math.sin(ang) * r0, x1: x + Math.cos(ang) * DIAL_R * 0.97, y1: y + Math.sin(ang) * DIAL_R * 0.97, u: 1, col: lit ? P.hot : P.deep, w: big ? 2 : 1, alpha: a });
      }
      const ha = handAng(T), hl = DIAL_R * 0.92;
      g.floorLine({ x0: x - Math.cos(ha) * 0.5, y0: y - Math.sin(ha) * 0.5, x1: x + Math.cos(ha) * hl, y1: y + Math.sin(ha) * hl, u: 1, col: P.ink, w: 3, alpha: a * 0.8 });
      g.floorLine({ x0: x - Math.cos(ha) * 0.5, y0: y - Math.sin(ha) * 0.5, x1: x + Math.cos(ha) * hl, y1: y + Math.sin(ha) * hl, u: 1, col: T > T_STOP && T < T_GO ? P.core : P.hot, w: 1, alpha: a, node: P.core });
    } },
    // -- ESCALATION: a gold ring closes on him from the court's edge, faster and faster (the time being gathered)
    { t: 0.98, d: T_STOP - 0.98, pass: 'back', tag: 'waves', fn: (g, lt, C) => {
      for (let k = 0; k < 2; k++) { const u = sat((lt - k * 0.08) / (T_STOP - 0.98 - k * 0.08)); if (u <= 0 || u >= 1) continue; const r = lerp(10, 0.9, Math.pow(u, 2.2)); g.ring({ x: C.hx, y: C.hy, r, w: 1, col: k ? P.gold : P.hot, alpha: 0.4 + 0.6 * u, kind: 'dash', n: 36, frac: 0.7 }); }
    } },
    // -- the raised palm: a held gold point at the hand
    { t: 0.8, d: T_STOP - 0.8, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 5 }; g.glow(h.x, h.y, h.z, 6 + 10 * sat(lt / 0.42), P.gold, 0.5); if (lt > 0.18) g.lineW(h.x, h.y, h.z, h.x, h.y, h.z, P.core, 2, 1); } },
    // -- CLIMAX: THE STOP. The world inverts from his chest outward (an expanding sphere, a gold edge), holds, and the
    //    inversion shrinks back into him; he alone is never inverted (drawn after the world)
    { t: T_STOP, d: 0.3, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const grow = 1 - Math.pow(1 - sat(lt / 0.1), 3), back = sat((lt - 0.17) / 0.12), r = 34 * grow * (1 - back * back);
      if (r < 0.2) return;
      const z = 3 + (C.hz || 0), c = g.c;
      c.globalCompositeOperation = 'difference';
      g.pool({ x: C.hx, y: C.hy, z, r, sq: 1, col: g.flash < 1 ? '#7a7a7a' : '#ffffff', alpha: 1 });
      c.globalCompositeOperation = 'source-over';
      g.ring({ x: C.hx, y: C.hy, z, r, sq: 1, w: 2, col: P.hot, alpha: 1 });
      g.ring({ x: C.hx, y: C.hy, z, r: r + 0.25, sq: 1, w: 1, col: P.gold, alpha: 0.8 });
    } },
    // -- the dust in the light: drifting, frozen, falling
    { t: 0, d: DUR, pass: 'back', tag: 'sparks', fn: (g, lt, C) => dust(g, C, lt, false) },
    { t: 0, d: DUR, pass: 'front', tag: 'sparks', fn: (g, lt, C) => dust(g, C, lt, true) },
    // -- the needles: thrown, hanging dead still, then striking the floor round the defender's feet; they stay a moment
    { t: T_FLICK, d: DUR + 0.6 - T_FLICK, pass: 'front', tag: 'props', fn: (g, lt, C) => {
      const T = T_FLICK + lt, a = 1 - sat((T - DUR - 0.2) / 0.4);
      for (let i = 0; i < NEEDLES.length; i++) { const n = needle(C, i, T); drawNeedle(g, n, a); if (T < T_GO && lt < 0.08) g.glint({ x: n.x, y: n.y, z: n.z, lt, dur: 0.08, r: 3, col: P.core }); }
    } },
    // -- the strike: a tiny crack star and a gold spark under each needle as it lands
    ...NEEDLES.map((_, i) => ({ t: T_GO + 0.07 + i * 0.018, d: 0.9, pass: 'ground', tag: 'crater', fn: (g, lt, C) => {
      const n = needle(C, i, DUR); g.fracture({ x: n.tx, y: n.ty, lt, dur: 0.06, r: 0.7, n: 4, seed: C.seed + 20 + i, cols: [P.hot, P.gold, P.void], life: 0.9 });
      if (lt < 0.12) g.glint({ x: n.tx, y: n.ty, z: 0.2, lt, dur: 0.12, r: 4, col: P.core, glow: P.gold });
    } })),
    // -- the resume: a gold ring snaps out from him across the stopped world as the colour floods back
    { t: T_GO, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.4, r0: 0.8, r1: 14, w0: 2, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.gold, P.deep] }) },
    // -- in the stopped world the floor under him keeps a faint gold disc (the only light that has a source)
    { t: T_STOP, d: T_GO - T_STOP, pass: 'ground', tag: 'ground', fn: (g, lt, C) => g.pool({ x: C.hx, y: C.hy, r: 1.1, col: P.deep, alpha: 0.35 }) },
  ],

  // the sounds: a clock, a gated chord, heels on stone, a whirl (synthesized here, original - never a voice)
  sounds: {
    'live.vampire.in': (s) => { s.osc('sine', 98, 92, 0.6, { gain: 0.07, attack: 0.2 }); s.noise(0.5, { type: 'lowpass', f0: 400, gain: 0.03, attack: 0.2 }); return 0.62; },
    // a dry escapement tick: a click and a short wooden body
    'live.vampire.tick': (s) => { s.noise(0.006, { type: 'highpass', f0: 4200, gain: 0.22, attack: 0.0004 }); s.osc('square', 2400, 2300, 0.016, { gain: 0.035, lp: 4200 }); s.osc('sine', 820, 700, 0.03, { gain: 0.05 }); return 0.04; },
    'live.vampire.tick12': (s) => { s.noise(0.008, { type: 'highpass', f0: 3800, gain: 0.3, attack: 0.0004 }); s.osc('square', 1800, 1750, 0.02, { gain: 0.05, lp: 3600 }); s.bell(988, 0.3, { gain: 0.05, index: 1.4, ratio: 2.76 }); return 0.3; },
    // the dial drawing itself: a fine metallic shimmer
    'live.vampire.dial': (s) => { s.metal(3200, 0.25, { gain: 0.02 }); s.osc('sine', 1568, 1568, 0.3, { gain: 0.012, attack: 0.08 }); return 0.3; },
    // the held hand: a rising pressure, a reversed swell into the stop
    'live.vampire.rise': (s) => { s.noise(0.26, { type: 'bandpass', f0: 600, f1: 3200, q: 2, gain: 0.06, attack: 0.24 }); s.osc('sawtooth', 110, 165, 0.26, { gain: 0.03, lp: 900, attack: 0.2 }); return 0.27; },
    // THE STOP: a bright chord cut dead, a click of the gate, the floor of the sound drops away to a sub thud
    'live.vampire.stop': (s) => {
      s.osc('sine', 392, 392, 0.07, { gain: 0.08, attack: 0.002 }); s.osc('sine', 494, 494, 0.07, { gain: 0.06, attack: 0.002 }); s.osc('sine', 587, 587, 0.07, { gain: 0.05, attack: 0.002 });
      s.noise(0.01, { type: 'highpass', f0: 3000, gain: 0.3, at: 0.07, attack: 0.0004 });
      s.osc('sine', 90, 30, 0.7, { gain: 0.34, at: 0.07 });
      s.noise(0.4, { type: 'lowpass', f0: 500, f1: 80, gain: 0.08, at: 0.08 });
      return 0.8;
    },
    // the stopped world: one low held hum, nothing else
    'live.vampire.still': (s) => { s.osc('sine', 55, 55, 1.05, { gain: 0.06, attack: 0.15 }); s.osc('sine', 82.4, 82.4, 1.05, { gain: 0.02, attack: 0.3 }); return 1.05; },
    // a heel on stone in an empty room: a hard click, a short knock, a faint repeat
    'live.vampire.heel': (s) => { s.noise(0.008, { type: 'highpass', f0: 2600, gain: 0.2, attack: 0.0004 }); s.osc('sine', 340, 220, 0.05, { gain: 0.08 }); s.noise(0.006, { type: 'highpass', f0: 2600, gain: 0.05, attack: 0.0004, at: 0.09 }); return 0.12; },
    // the flick: a thin steel whisk and five tiny stops
    'live.vampire.flick': (s) => { s.noise(0.05, { type: 'bandpass', f0: 5200, q: 5, gain: 0.08, attack: 0.002 }); for (let i = 0; i < 7; i++) s.metal(2800 + i * 170, 0.05, { gain: 0.016, at: 0.06 + i * 0.012 }); return 0.17; },
    // the resume: the hum yanked upward, a rush of air, the room comes back
    'live.vampire.resume': (s) => { s.sweep(220, 3400, 0.3, { gain: 0.07, q: 2, attack: 0.02 }); s.osc('sine', 55, 160, 0.18, { gain: 0.16 }); s.noise(0.5, { type: 'lowpass', f0: 2200, f1: 400, gain: 0.07, at: 0.05 }); return 0.55; },
    // the needles strike the floor: seven quick dull knocks
    'live.vampire.strike': (s) => { for (let i = 0; i < 7; i++) { s.noise(0.012, { type: 'bandpass', f0: 1500, q: 2, gain: 0.12, attack: 0.0006, at: i * 0.018 }); s.osc('sine', 260, 150, 0.05, { gain: 0.05, at: i * 0.018 }); } return 0.16; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (registered by fx.js)
// Vampire's language: a clock face on the floor, its ticks and its hand; gold needles that stop in the air; the
// inversion. The start draws a dial under him; a step lights one tick; a hit throws a fan of needles that hang; the
// finish is the stop itself: a ring of needles strikes the floor round the spot, a dial whose hand whirls, the world
// inverted inside a sphere for a blink. Never ring + shards + glint, never the shared flat frame.
const dialAt = (g, x, y, r, a, hand) => {
  g.ring({ x, y, r, w: 1, col: P.gold, alpha: a, kind: 'dash', n: 40, frac: 0.8 });
  for (let k = 0; k < 12; k++) { const an = (k / 12) * TAU; g.floorLine({ x0: x + Math.cos(an) * r * 0.82, y0: y + Math.sin(an) * r * 0.82, x1: x + Math.cos(an) * r, y1: y + Math.sin(an) * r, u: 1, col: k % 3 ? P.deep : P.hot, w: k % 3 ? 1 : 2, alpha: a }); }
  g.floorLine({ x0: x, y0: y, x1: x + Math.cos(hand) * r * 0.9, y1: y + Math.sin(hand) * r * 0.9, u: 1, col: P.core, w: 1, alpha: a, node: P.hot });
};
const spike = (x, y, ang, tx, ty, lt, flyAt) => { const u = sat((lt - flyAt) / 0.07); return { x: lerp(x, tx, u), y: lerp(y, ty, u), z: lerp(3.6, 0.25, u), a: ang, stuck: u >= 1 ? 1 : 0 }; };
export function ULT_KIT() {
  return {
    stage: { dark: 0.5, pool: 44, rim: 0.8, rimCol: P.gold, floor: 0.2, floorCol: P.deep },
    trail: { col: P.gold, tint: 0.6, life: 0.2, alpha: 0.4, step: 1.6 },
    impactFrames: false,
    // ambient: a small clock under his feet, its hand ticking once a second
    fx: [{ t: 0, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { if (C.env < 0.05) return; dialAt(g, C.hx, C.hy, 1.5, 0.7 * C.env, -Math.PI / 2 + (Math.floor(lt) / 12) * TAU); } }],
    start: () => [
      { t: 0, d: 0.7, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => dialAt(g, b.x, b.y, 2.8, 1 - sat((lt - 0.4) / 0.3), -Math.PI / 2 + TAU * (1 - Math.pow(1 - sat(lt / 0.4), 3))) },
      { t: 0, d: 0.26, pass: 'back', tag: 'light', fn: (g, lt, C, b) => { const r = 9 * Math.sin(Math.PI * sat(lt / 0.26)); if (r < 0.2) return; g.c.globalCompositeOperation = 'difference'; g.pool({ x: b.x, y: b.y, z: 3, r, sq: 1, col: g.flash < 1 ? '#6a6a6a' : '#ffffff', alpha: 1 }); g.c.globalCompositeOperation = 'source-over'; g.ring({ x: b.x, y: b.y, z: 3, r, sq: 1, w: 1, col: P.hot }); } },
    ],
    step: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.ring({ x: b.x, y: b.y, r: 0.5, w: 1, col: P.hot, alpha: a }); g.floorLine({ x0: b.x, y0: b.y - 0.5, x1: b.x, y1: b.y - 1.1, u: 1, col: P.gold, w: 2, alpha: a }); } }],
    hit: () => [{ t: 0, d: 0.6, pass: 'front', tag: 'props', fn: (g, lt, C, b) => {
      const a = 1 - sat((lt - 0.4) / 0.2);
      const f = C.who?.bodyFacing ?? C.who?.facing ?? 0;
      for (let i = 0; i < 3; i++) { const an = f - 0.3 + i * 0.3, u = 1 - Math.pow(1 - sat(lt / 0.06), 3); drawNeedle(g, { x: b.x + Math.cos(an) * (0.4 + 0.7 * u), y: b.y + Math.sin(an) * 0.5 * u, z: 3.6 + i * 0.2, a: an, stuck: 0 }, a); }
    } }],
    finish: () => [
      { t: 0, d: 1.4, pass: 'ground', tag: 'ground', fn: (g, lt, C, b) => dialAt(g, b.x, b.y, 3.6, 1 - sat((lt - 0.9) / 0.5), -Math.PI / 2 + TAU * 2 * (1 - Math.pow(1 - sat((lt - 0.3) / 0.5), 3))) },
      { t: 0, d: 0.3, pass: 'back', tag: 'light', fn: (g, lt, C, b) => { const r = 16 * Math.sin(Math.PI * sat(lt / 0.3)); if (r < 0.2) return; g.c.globalCompositeOperation = 'difference'; g.pool({ x: b.x, y: b.y, z: 3, r, sq: 1, col: g.flash < 1 ? '#6a6a6a' : '#ffffff', alpha: 1 }); g.c.globalCompositeOperation = 'source-over'; g.ring({ x: b.x, y: b.y, z: 3, r, sq: 1, w: 2, col: P.hot }); } },
      { t: 0.05, d: 1.5, pass: 'front', tag: 'props', fn: (g, lt, C, b) => {
        const a = 1 - sat((lt - 1.1) / 0.4);
        for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU + 0.2, rr = 2.4, x0 = b.x + Math.cos(an) * (rr + 1.4), y0 = b.y + Math.sin(an) * (rr + 1.4) * 0.7, tx = b.x + Math.cos(an) * rr, ty = b.y + Math.sin(an) * rr * 0.7; drawNeedle(g, spike(x0, y0, Math.atan2(ty - y0, tx - x0), tx, ty, lt, 0.22 + i * 0.03), a); }
      } },
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: 0.3 + i * 0.03, d: 0.8, pass: 'ground', tag: 'crater', fn: (g, lt, C, b) => { const an = (i / 8) * TAU + 0.2; g.fracture({ x: b.x + Math.cos(an) * 2.4, y: b.y + Math.sin(an) * 2.4 * 0.7, lt, dur: 0.06, r: 0.8, n: 4, seed: (b.seed | 0) + i, cols: [P.hot, P.gold, P.void], life: 0.8 }); } })),
    ],
    // a time skip: the path ticked like a ruler of seconds
    dash: () => [{ t: 0, d: 0.45, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.gold, w: 1, ticks: 0.8, alpha: 1 - sat(lt / 0.45), glow: P.gold }) }],
  };
}

export default script;
