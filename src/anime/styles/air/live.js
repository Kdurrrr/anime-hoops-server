// AIR's Awakening, "THE CHAMPION", with the real player (live/index.js plays it on the athlete himself), and his live
// ultimate overlay (TROPHY; registered by fx.js through registerUlt, the page only). Presentation only.
//
// (q14) The idea: HANG TIME. Not force (that is Silver) and not a landing quake: flight, a body that stays up there.
// One spotlight in a dark arena; a long, smooth gather; a one-foot takeoff into the iconic split-leg leap - the strong
// knee up, the ball carried high and out in the strong hand, the other arm back - and then the climax is STILLNESS:
// at the apex time stops for half a second (the world drains to grey, the dust in the light and his two ribbons freeze
// in place, only the ball turns), the frame pulled WIDE so the height reads. Then the colour comes back with a rush of
// air and he floats down and lands on his toes, feather-light: a breath of dust, no shake, no impact frame. Gold
// streamers fall through the light after the land.
// Reference (docs/research/bbz-styles4-air.md: "floats in the sky for a beat", crimson / white / charcoal / gold;
// request s.9 "elegant red-white movement ribbons, convincing hang time and precise airborne poses").
// The six phases (2.8 s, the hold):
//   ESTABLISHMENT 0 - 0.45   the spotlight drops; wide on 'pair:rim' (z 0.74); the ball at his hip, eyes on the rim
//   ANTICIPATION  0.45 - 0.86 the gather: deep knees, arms swung back, the ball low in both hands; the air is drawn in
//                            along the floor to his feet; the camera goes low and in
//   ESCALATION    0.86 - 1.3 the takeoff (one foot): the split-leg leap, ball high in the strong hand; two red-white
//                            ribbons spiral up after him; the camera tilts up and PULLS OUT as he rises
//   CLIMAX        1.3 - 1.85 THE HANG: time stops at the apex - grey world, frozen motes and ribbons, the ball turning,
//                            a held chord; the widest frame of the cinematic
//   AFTERMATH     1.85 - 2.5 the colour rushes back; a slow float down, legs together; the feather land at 2.32 (a
//                            breath of dust, a thin low ring of air); gold streamers; the title
//   RETURN        2.5 - 2.8  home
import { TAU, sat, lerp, hsh, EASE } from '../../live/kit.js';

const P = { core: '#ffffff', white: '#f8f8ff', hot: '#ff9fb0', mid: '#e32948', deep: '#7a0f24', ink: '#15161d', gold: '#e7c369', gold2: '#fff0b5', bright: '#e32948' };
const DUR = 2.8;
const T_GATHER = 0.45, T_OFF = 0.86, T_APEX = 1.3, T_FREE = 1.85, T_LAND = 2.32, T_TITLE = 2.36;
const HOLD = 'hold';
const REST = [0.2, 0.5, -1.9];

// gold streamers drifting down through the light: short tilted strokes (objects, not figures)
const streamers = (g, lt, C, k) => {
  for (let i = 0; i < 26; i++) {
    const s = (C.seed * 7 + i * 131) % 997 / 997, s2 = (C.seed * 3 + i * 53) % 991 / 991;
    const fall = ((lt * (2.2 + s * 1.6) + s2 * 9) % 9);
    const x = C.x + (s - 0.5) * 14 + Math.sin(lt * 2 + i) * 0.6, y = C.y + (s2 - 0.5) * 6, z = 10 - fall;
    if ((g.pass === 'back') !== (s2 < 0.5)) continue;
    const a = 0.85 * k * sat(z / 1.5), tw = Math.sin(lt * 9 + i * 1.7);
    g.lineW(x, y, z, x + 0.25 * tw, y, z - 0.35, i % 3 === 0 ? P.white : i % 3 === 1 ? P.gold : P.mid, 1, a);
  }
};
// "the clock": time runs, stops at the apex, then runs again (motes and ribbons are drawn at this time)
const clock = (T) => (T < T_APEX ? T : T < T_FREE ? T_APEX + 0.04 * (T - T_APEX) : T - (T_FREE - T_APEX) * 0.96);

const script = {
  id: 'air', name: 'air.champion', dur: DUR, tail: 2.6, pal: P,
  title: { t: T_TITLE, d: 0.6, text: 'THE CHAMPION', scale: 2, y: 0.8, pal: ['#ffffff', P.gold], bar: P.mid },

  // ---------------------------------------------------------------- the body: gather, the split-leg leap, the hang, the float down
  body: {
    face: [[0, 0.2], [T_GATHER, 0.3, 'io'], [T_OFF, 0.25, 'snap'], [T_APEX, 0.2, 'io'], [T_FREE, 0.2], [T_LAND, 0.15, 'io'], [DUR, 0.2]],
    lift: [[0, 0], [T_OFF - 0.02, 0], [T_APEX, 6.4, 'out3'], [T_FREE, 6.7, 'io'], [T_LAND, 0, 'io'], [DUR, 0]],
    crouch: [[0, 0.1], [T_GATHER, 0.15], [0.78, 0.75, 'io'], [T_OFF - 0.02, 0.8], [T_OFF + 0.08, 0.05, 'snap'], [T_FREE, 0.05], [T_LAND - 0.02, 0.05], [T_LAND + 0.1, 0.28, 'out3'], [2.6, 0.1, 'io'], [DUR, 0.1]],
    lf: [[0, 0], [0.78, 0.35, 'io'], [T_OFF + 0.08, -0.1, 'snap'], [T_APEX, -0.2, 'io'], [T_FREE, -0.2], [T_LAND, 0.05, 'io'], [T_LAND + 0.1, 0.15], [DUR, 0, 'io']],
    hip: [[0, 0], [0.78, -0.2, 'io'], [T_OFF + 0.06, 0.18, 'snap'], [T_FREE, 0.2], [T_LAND, 0, 'io']], hipLag: 0.1, hipFollow: 0.7,
    nod: [[0, 0.1], [T_GATHER, -0.25, 'io'], [0.78, 0.35, 'io'], [T_OFF + 0.08, -0.4, 'snap'], [T_FREE, -0.45], [T_LAND, 0.1, 'io'], [T_LAND + 0.1, 0.2], [DUR, 0.05, 'io']],
    wide: [[0, 0.1], [0.78, 0.35, 'io'], [T_OFF + 0.08, 0.05, 'snap'], [T_LAND, 0.25, 'io'], [DUR, 0.1]],
    jit: [[0, 0]],
    // the strong hand carries the ball: at the hip, down low in both hands, then high and OUT (the iconic reach), held
    // still at the apex, brought in on the way down, back to the hip
    hS: [[0, [0.3, 0.55, -1.3]], [T_GATHER, [0.3, 0.55, -1.3]], [0.78, [0.55, 0.15, -1.4], 'io'], [T_OFF + 0.12, [0.55, 0.75, 2.2], 'out3'], [T_APEX, [0.6, 0.8, 2.4], 'io'], [T_FREE, [0.62, 0.8, 2.45]], [T_LAND - 0.1, [0.5, 0.55, 0.0], 'io'], [T_LAND + 0.1, [0.35, 0.55, -1.2], 'out3'], [DUR, [0.3, 0.55, -1.3], 'io']],
    hW: [[0, REST], [T_GATHER, REST], [0.78, [0.55, 0.05, -1.4], 'io'], [T_OFF + 0.12, [-0.3, 0.9, -0.2], 'out3'], [T_APEX, [-0.35, 1.0, 0.1], 'io'], [T_FREE, [-0.35, 1.0, 0.1]], [T_LAND - 0.1, [0.1, 0.8, -0.9], 'io'], [DUR, REST, 'io']],
    pS: [[0, 0]], pW: [[0, 0]],
    ball: [[0, [0.35, 0.55, 2.8, 1]], [T_GATHER, [0.35, 0.55, 2.8, 1]], [0.78, [0.55, 0.1, 2.0, 1]], [T_OFF + 0.12, [0.6, 0.8, 6.9, 1], 'out3'], [T_APEX, [0.65, 0.85, 7.1, 1], 'io'], [T_FREE, [0.66, 0.85, 7.15, 1]], [T_LAND - 0.1, [0.5, 0.55, 4.6, 1], 'io'], [T_LAND + 0.1, [0.38, 0.55, 3.0, 1], 'out3'], [DUR, [0.35, 0.55, 2.8, 1], 'io']],
    ballRot: [[0, 0], [T_APEX, 0.6], [T_FREE, 2.4], [T_LAND, 3.0], [DUR, 3.2]],
    // the legs: planted in the gather, then split - the strong knee driven up and forward, the other leg trailing
    // straight back - held at the apex, brought together on the way down, toes first
    fS: [[0, [0.05, 0.5, 0]], [0.78, [0.1, 0.65, 0]], [T_OFF + 0.12, [0.55, 0.45, 1.9], 'out3'], [T_FREE, [0.55, 0.45, 2.0]], [T_LAND - 0.08, [0.1, 0.45, 0.3], 'io'], [T_LAND, [0.08, 0.5, 0], 'in'], [DUR, [0.05, 0.5, 0], 'io']],
    fW: [[0, [-0.05, 0.5, 0]], [0.78, [-0.1, 0.65, 0]], [T_OFF + 0.12, [-0.7, 0.5, 0.9], 'out3'], [T_FREE, [-0.72, 0.5, 0.95]], [T_LAND - 0.08, [-0.1, 0.45, 0.25], 'io'], [T_LAND + 0.02, [-0.06, 0.5, 0], 'in'], [DUR, [-0.05, 0.5, 0], 'io']],
    fSon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.3, 1], [2.6, 1], [DUR, 0]],
    hair: 1.6,
  },

  // ---------------------------------------------------------------- the camera: wide, low, then up and OUT with him
  lens: {
    follow: 0.6, followZ: 0.3,
    z: [[0, 1], [0.3, 0.74, 'crit'], [T_GATHER, 0.76], [0.8, 1.32, 'push'], [T_OFF, 1.36], [T_APEX, 0.92, 'crit'], [T_FREE, 0.86], [T_LAND, 1.2, 'io'], [2.5, 1.22], [2.75, 1, 'io']],
    target: [[0, 'hero'], [0.3, 'pair:rim', 'crit'], [T_GATHER, 'pair:rim'], [0.8, 'hero', 'crit'], [2.75, 'hero']],
    fz: [[0, 3.0], [0.8, 2.0, 'io'], [T_OFF, 2.2], [T_APEX, 7.2, 'out3'], [T_FREE, 7.4], [T_LAND, 3.0, 'io'], [DUR, 3.0]],
    oy: [[0, 0], [0.8, 0.05, 'io'], [T_APEX, -0.04, 'out3'], [T_FREE, -0.04], [T_LAND, 0.02, 'io'], [2.75, 0, 'io']],
    roll: [[0, 0], [0.8, 0.6, 'io'], [T_APEX, -1.0, 'out3'], [T_FREE, -1.1], [T_LAND, 0.3, 'io'], [2.6, 0, 'out3']],
  },
  // one push off the floor; the land is soft (no shake, no kick)
  kick: [{ t: T_OFF, amp: 2.5, dir: 'up', f: 10 }],

  // ---------------------------------------------------------------- light: a dark arena, one spotlight; grey while time stands still
  stage: {
    col: '#07070b',
    dark: [[0, 0], [0.16, 0.84, 'out3'], [T_OFF, 0.86], [T_APEX, 0.78, 'io'], [T_FREE, 0.78], [T_LAND, 0.82], [2.5, 0.78], [2.76, 0, 'io']],
    pool: [[0, 60], [0.3, 30], [T_OFF, 26, 'io'], [T_APEX, 60, 'io'], [T_FREE, 60], [T_LAND, 40], [2.76, 80]],
    bars: [[0, 0], [0.16, 0.11, 'out5'], [2.5, 0.11], [2.76, 0, 'io']],
    mono: [[0, 0], [T_APEX - 0.06, 0], [T_APEX + 0.06, 0.85, 'io'], [T_FREE - 0.02, 0.85], [T_FREE + 0.06, 0, 'out3'], [DUR, 0]],
    rimCol: P.white, rim: [[0, 0], [0.3, 0.8], [T_OFF, 0.9], [T_APEX, 1], [T_FREE, 1], [2.5, 0.5], [2.76, 0]],
    floorCol: P.mid, floor: [[0, 0], [0.4, 0.3], [T_OFF, 0.6, HOLD], [T_APEX, 0.2], [T_LAND, 0.45, 'io'], [2.5, 0.25], [2.76, 0]],
    floorR: [[0, 2.5], [T_OFF, 3.5, HOLD], [T_APEX, 2.4], [T_LAND, 4.5, 'io'], [2.76, 3]],
    vignCol: '#030305', vign: [[0, 0], [0.2, 0.75], [2.5, 0.75], [2.76, 0]],
  },
  // a thin, fast crimson-white flicker (an athlete's heat, not a fire); it stills at the apex
  aura: {
    k: [[0.2, 0], [0.6, 0.35, 'in'], [T_OFF + 0.06, 0.9, 'snap'], [T_APEX, 0.6], [T_FREE, 0.6], [T_LAND, 0.8], [2.45, 0.6, 'out'], [2.76, 0, 'io']],
    h: 18, amp: 1.6, speed: 1.6, side: 2, w: 1, alpha: 0.75, cols: [P.core, P.white, P.hot, P.mid, P.deep],
  },
  flash: [],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.air.spot', v: 0.9 },
    { t: 0.5, sfx: 'live.air.gather', v: 0.8 },
    { t: T_OFF, sfx: 'live.air.rise', v: 1 },
    { t: T_APEX, sfx: 'live.air.still', v: 0.9 },
    { t: T_FREE, sfx: 'live.air.resume', v: 0.85 },
    { t: T_LAND, sfx: 'live.air.land', v: 0.9 },
    { t: T_OFF + 0.05, ghost: { col: P.mid, tint: 0.8, life: 0.4, alpha: 0.45, add: true }, at: T_OFF - 0.02 },
  ],

  fx: [
    // -- the spotlight: a column of white from above, tightening onto him
    { t: 0.05, d: 2.6, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.25) * (1 - sat((lt - 2.3) / 0.3)), w = lerp(13, 8, EASE.out3(sat(lt / 0.6)));
      // (q14 signal) a wide shaft: five overlapping beams 0.9 ft apart, so the light from above is a column, not a line
      for (let i = -2; i <= 2; i++) g.beam({ x: C.x + i * 0.9, y: C.y - 0.2, z0: 0, z1: 34, w: Math.max(2, w - Math.abs(i) * 2), cols: [P.core, i ? '#d8d8e8' : P.white], alpha: (0.22 - Math.abs(i) * 0.035) * k });
      g.pool({ x: C.x, y: C.y, r: 3.6, col: '#f0f0ff', alpha: 0.32 * k, dither: true });
    } },
    // dust in the light: drawn at the CLOCK's time, so it hangs still while time stops
    { t: 0.1, d: 2.5, pass: 'split', tag: 'props', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, lt: clock(0.1 + lt) - 0.1, n: 34, seed: C.seed + 1, shape: 'px', radial: false, r: [0.2, 2.8], z: [1, 14], up: [-0.6, 0.4], turb: 0.2, life: [1.4, 2.4], loop: 2.0, size: 1, cols: [P.white, '#c8c8d8', P.gold2], alpha: 0.65, split: true }) },
    // -- ANTICIPATION: the air drawn in along the floor to his feet (thin horizontal streaks)
    { t: T_GATHER, d: T_OFF - T_GATHER, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.gather({ x: C.x, y: C.y, z: 0.2, lt, n: 40, seed: C.seed + 2, loop: 0.3, until: 0.3, dur: [0.18, 0.3], r: [3.5, 8.5], z0: [0.05, 0.6], swirl: 0.35, pow: 2.2, len: 0.16, size: 2, cols: [P.white, '#d8d8e8', P.hot], core: P.white, split: true }) },
    // (q14 signal) the air pooling under him in the gather: rings of air drawn in along the floor to his feet (closing
    // in, faster as the knees load), then the column takes over
    { t: T_GATHER - 0.05, d: T_OFF - T_GATHER + 0.08, pass: 'ground', tag: 'waves', fn: (g, lt, C) => {
      const a = sat(lt / 0.12) * (1 - sat((lt - (T_OFF - T_GATHER)) / 0.08));
      for (let i = 0; i < 4; i++) { const u = (lt * 2.6 + i / 4) % 1, r = lerp(6.5, 0.8, EASE.in(u)); g.ring({ x: C.x, y: C.y, r, w: u > 0.6 ? 2 : 1, col: i % 2 ? '#d8d8e8' : P.white, alpha: a * Math.sin(Math.PI * u) * 0.9, kind: 'dash', n: 18, frac: 0.6, rot: u * 1.5 + i }); }
    } },
    // -- (q14 signal) THE COLUMN OF AIR: from the takeoff to the land a funnel of white rings stands under him, from the
    // floor to his feet, rising (drawn at the clock's time: it freezes with him at the apex), with long updraft streaks
    // inside it; narrowing toward his feet, it is what holds him up there
    { t: T_OFF - 0.02, d: T_LAND - T_OFF + 0.25, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = T_OFF - 0.02 + lt, ct = clock(T), top = Math.max(0.6, C.hz), a = sat(lt / 0.08) * (1 - sat((T - T_LAND + 0.1) / 0.3));
      if (a <= 0.02) return;
      const n = 7;
      for (let k = 0; k < n; k++) {
        const u = ((k + ct * 2.2) / n) % 1, z = u * top, r = lerp(3.8, 1.0, Math.sqrt(u)), fade = Math.sin(Math.PI * Math.min(1, u * 1.15));
        g.ring({ x: C.hx, y: C.hy, z, r, w: u < 0.35 ? 2 : 1, col: k % 2 ? '#d8d8e8' : P.white, alpha: a * (0.35 + 0.65 * fade), split: true });
      }
      if (g.pass !== 'front') return;
      for (let i = 0; i < 9; i++) {
        const an = hsh(C.seed, i, 21) * 6.283, rr = 0.6 + hsh(C.seed, i, 22) * 2.2, u = (ct * (1.4 + hsh(C.seed, i, 23)) + hsh(C.seed, i, 24)) % 1, L = 1.5 + top * 0.5;
        const z0 = u * (top + 4) - L * 0.5, x = C.hx + Math.cos(an) * rr, y = C.hy + Math.sin(an) * rr * 0.62;
        if (z0 + L > 0.2) g.lineW(x, y, Math.max(0.1, z0), x, y, Math.min(top + 4, z0 + L), i % 3 ? '#d8d8e8' : P.white, 1, a * 0.85 * Math.sin(Math.PI * u));
      }
    } },
    // -- the takeoff: a puff of air off the floor (a thin low ring, a few streaks going DOWN as he goes up)
    { t: T_OFF, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.4, r1: 3.6, w0: 1, w1: 1, ease: 'out3', cols: [P.white, '#c8c8d8'] }) },
    { t: T_OFF, d: 0.5, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.5, 4], lt, n: 14, seed: C.seed + 3, shape: 'streak', radial: false, r: [0.3, 1.4], speed: [0, 0], up: [-16, -9], drag: 1.5, life: [0.2, 0.4], len: 0.05, size: 1, cols: [P.white, P.hot], split: true }) },
    // -- the ribbons: two red-white ribbons spiralling up from where he left the floor to his body, drawn at the
    // clock's time (they freeze in place at the apex), unwinding away after the land
    { t: T_OFF, d: T_LAND - T_OFF + 0.3, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const T = T_OFF + lt, ct = clock(T), top = Math.max(0.5, C.hz + 4.2), k = 1 - sat((T - T_LAND + 0.05) / 0.3);
      if (k <= 0) return;
      const head = T < T_APEX ? EASE.out3(sat(lt / 0.3)) : 1, tail = T > T_FREE ? 1 - sat((T - T_FREE) / 0.5) * 0.6 : 1;
      g.ribbon({ x: C.hx, y: C.hy, r0: 2.4, r1: 1.0, z0: 0, z1: top, turns: 1.6, a0: ct * 3.4, head, tail, w: 5, cols: [P.white, P.hot, P.mid, P.deep], res: 100, glow: P.mid, split: true, alpha: k });
      g.ribbon({ x: C.hx, y: C.hy, r0: 3.0, r1: 1.2, z0: 0, z1: top - 0.8, turns: 1.3, a0: -ct * 2.8 + 2.4, head, tail, w: 3, cols: [P.mid, P.deep, P.ink], res: 80, alpha: 0.85 * k, split: true });
    } },
    // -- THE HANG: thin lines of air streaming past BELOW him while he is still (the world still moves for the air)
    { t: T_APEX, d: T_FREE - T_APEX, pass: 'back', tag: 'energy', fn: (g, lt, C) => {
      const a = sat(lt / 0.1) * (1 - sat((lt - 0.45) / 0.1));
      for (let i = 0; i < 7; i++) { const z = 0.6 + hsh(C.seed, i, 1) * (C.hz + 2), u = (lt * (1.6 + hsh(C.seed, i, 2)) + hsh(C.seed, i, 3)) % 1, x = C.hx - 4 + 8 * u, L = 0.8 + hsh(C.seed, i, 4) * 1.4; g.lineW(x, C.hy + 0.6, z, x + L, C.hy + 0.6, z, i % 3 ? '#d8d8e8' : P.white, 1, a * 0.7 * Math.sin(Math.PI * u)); }
    } },
    // the ball at the apex: a slow white sheen turning on it (the only thing that moves on him)
    { t: T_APEX, d: T_FREE - T_APEX, pass: 'front', tag: 'light', fn: (g, lt, C) => { const b = C.joint ? C.joint('ball') : null; if (b) g.glow(b.x, b.y, b.z, 10 + 3 * Math.sin(lt * 9), P.white, 0.35 * sat(lt / 0.08) * (1 - sat((lt - 0.48) / 0.07)), 1, 2); } },
    // -- THE FEATHER LAND (2.32): a breath of dust, one thin low ring of air, a soft white light on the floor
    { t: T_LAND, d: 0.5, pass: 'ground', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.46, r0: 0.6, r1: 4.2, w0: 1, w1: 1, ease: 'out3', cols: [P.white, '#d8d8e8', P.hot] }) },
    { t: T_LAND, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 8, seed: C.seed + 5, r0: [0.3, 0.6], r1: [1.6, 2.8], life: [0.5, 0.8], size: [1, 2], cols: ['#c8c8d8', '#8a8a9a', '#3a3a48'], alpha: 0.4, rise: 0.4, split: true }) },
    { t: T_LAND, d: 0.6, pass: 'ground', tag: 'light', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: 1.8, col: '#f0f0ff', alpha: 0.3 * (1 - sat(lt / 0.6)), dither: true }) },
    // -- after: gold streamers falling through the light
    { t: T_LAND - 0.05, d: 0.8, pass: 'split', tag: 'props', fn: (g, lt, C) => streamers(g, lt, C, sat(lt / 0.15) * (1 - sat((lt - 0.5) / 0.3))) },
  ],

  sounds: {
    // the arena goes quiet: the click of a spotlight and a low hum
    'live.air.spot': (s) => { s.noise(0.02, { type: 'bandpass', f0: 2400, q: 3, gain: 0.35, attack: 0.0005 }); s.osc('sine', 62, 70, 0.8, { gain: 0.24, attack: 0.35 }); s.noise(0.8, { type: 'lowpass', f0: 500, gain: 0.05, attack: 0.4 }); return 0.85; },
    // the gather: the air drawn in (a falling breath) and a sneaker squeak as he loads the knees
    'live.air.gather': (s) => { s.sweep(2200, 500, 0.32, { gain: 0.08, q: 1.6, attack: 0.2 }); s.osc('square', 2500, 3200, 0.05, { gain: 0.02, lp: 4200, at: 0.25 }); return 0.36; },
    // the takeoff: a clean upward whoosh and a light push (no fire, no boom)
    'live.air.rise': (s) => { s.sweep(400, 3600, 0.46, { gain: 0.18, q: 2.2, attack: 0.04 }); s.osc('sine', 140, 280, 0.2, { gain: 0.18, attack: 0.004 }); s.noise(0.3, { type: 'highpass', f0: 3800, gain: 0.04, attack: 0.05 }); return 0.5; },
    // time stops: everything falls away to a held, airy chord (pure sines, a fifth and an octave) and one soft chime
    'live.air.still': (s) => { s.noise(0.12, { type: 'lowpass', f0: 3000, f1: 300, gain: 0.06, attack: 0.01 }); for (const f of [880, 1320, 1760]) s.osc('sine', f, f, 0.55, { gain: 0.022, attack: 0.08 }); s.bell(2637, 0.55, { gain: 0.03, index: 0.6, ratio: 2, at: 0.06 }); return 0.6; },
    // time resumes: a rush of air coming back (a reverse swell)
    'live.air.resume': (s) => { s.sweep(300, 2400, 0.2, { gain: 0.14, q: 1.4, attack: 0.15 }); s.noise(0.3, { type: 'highpass', f0: 2500, gain: 0.04, attack: 0.05, at: 0.12 }); return 0.4; },
    // the feather land: a soft toe touch and the crowd opening up behind it
    'live.air.land': (s) => { s.osc('sine', 180, 110, 0.08, { gain: 0.1 }); s.noise(0.04, { type: 'lowpass', f0: 1200, gain: 0.06, attack: 0.002 }); s.noise(1.1, { type: 'bandpass', f0: 900, f1: 1400, q: 0.5, gain: 0.14, attack: 0.15, at: 0.06 }); s.bell(1568, 0.8, { gain: 0.04, index: 1.0, ratio: 2, at: 0.08 }); return 1.2; },
  },
};
export default script;

// ---------------------------------------------------------------- the ultimate overlay (TROPHY): the champion's moment
// A spotlight follows him; thin white air streams off him as he moves; the start drops the light on him and winds a
// red-white ribbon up round him; a step leaves a breath of air; the take (hit) is a PRESS MOMENT - camera flashes pop
// round him (white four-point bursts at different spots and times, like photographers at a trophy lift); the finish is
// the ceremony: more flashes, gold streamers falling, the ribbon spiralling up. No ring, no shards.
const flashes = (t, d, n, R, zMax) => ({ t, d, pass: 'front', tag: 'light', fn: (g, lt, C, b) => {
  for (let i = 0; i < n; i++) {
    const t0 = hsh(b.seed, i, 1) * (d - 0.15), u = (lt - t0) / 0.12; if (u < 0 || u > 1) continue;
    const an = hsh(b.seed, i, 2) * TAU, rr = R * (0.4 + 0.6 * hsh(b.seed, i, 3)), x = b.x + Math.cos(an) * rr, y = b.y + Math.sin(an) * rr * 0.62 + 1.2, z = 1 + hsh(b.seed, i, 4) * zMax, k = 1 - u;
    g.glow(x, y, z, 6 + 10 * k, P.white, 0.6 * k, 1, 2); g.star({ x, y, z, r: Math.max(1, Math.round(4 * k)), col: P.white, alpha: k });
  }
} });
function kit() {
  return {
    stage: { dark: 0.55, pool: 40, rim: 0.85, rimCol: P.white, floor: 0.25, floorCol: P.mid },
    trail: { col: P.mid, tint: 0.6, life: 0.24, alpha: 0.45, step: 1.8 },
    fx: [
      // the spotlight riding on him
      { t: 0, pass: 'back', tag: 'light', fn: (g, lt, C) => { if (C.env > 0.05) g.beam({ x: C.hx, y: C.hy - 0.2, z0: 0, z1: 30, w: 5, cols: [P.core, P.white], alpha: 0.12 * C.env }); } },
      // air streaming off him
      { t: 0, pass: 'split', tag: 'energy', fn: (g, lt, C) => { if (C.env > 0.05) g.parts({ x: C.hx, y: C.hy, z: [1, 5], lt, n: 6, seed: C.seed + 4, loop: 0.5, life: [0.3, 0.5], radial: false, r: [0.4, 1.2], speed: [0, 0], up: [-1, 1], shape: 'streak', len: 0.06, size: 1, cols: [P.white, '#d8d8e8'], alpha: 0.7 * C.env, split: true }); } },
    ],
    start: () => [
      { t: 0, d: 1.0, pass: 'split', tag: 'energy', fn: (g, lt, C, b) => g.ribbon({ x: C.hx, y: C.hy, r0: 1.8, r1: 0.7, z0: 0, z1: 7, turns: 1.6, a0: lt * 5, head: EASE.out3(sat(lt / 0.4)), tail: 0.6, w: 3, cols: [P.white, P.hot, P.mid, P.deep], glow: P.mid, split: true, alpha: 1 - sat((lt - 0.6) / 0.4) }) },
      { t: 0, d: 0.5, pass: 'ground', tag: 'light', fn: (g, lt, C, b) => g.pool({ x: b.x, y: b.y, r: 2.4, col: '#f0f0ff', alpha: 0.3 * (1 - sat(lt / 0.5)), dither: true }) },
    ],
    step: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.wave({ x: b.x, y: b.y, lt, dur: 0.36, r0: 0.3, r1: 1.8, w0: 1, w1: 1, cols: [P.white, '#c8c8d8'] }) }],
    hit: () => [flashes(0, 0.7, 7, 4, 5)],
    finish: () => [
      flashes(0, 1.2, 12, 6, 7),
      { t: 0, d: 1.4, pass: 'split', tag: 'props', fn: (g, lt, C, b) => streamers(g, lt, { x: b.x, y: b.y, seed: b.seed }, sat(lt / 0.15) * (1 - sat((lt - 1.0) / 0.4))) },
      { t: 0, d: 1.0, pass: 'split', tag: 'energy', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, r0: 2.2, r1: 0.6, z0: 0, z1: 9, turns: 2, a0: -lt * 4, head: EASE.out3(sat(lt / 0.5)), tail: 0.7, w: 3, cols: [P.gold2, P.gold, P.mid, P.deep], glow: P.gold, split: true, alpha: 1 - sat((lt - 0.6) / 0.4) }) },
    ],
    dash: () => [{ t: 0, d: 0.3, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.white, w: 1, glow: P.mid, alpha: 1 - sat(lt / 0.3) }) }],
  };
}
export const ULT_KIT = kit;
