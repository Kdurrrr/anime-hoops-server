// ECLIPSE's Awakening, "THE TRUE POWER OF ECLIPSE", with the real player (live cinematic; registered by index.js
// through registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold), and his live ultimate
// kit (ULT_KIT, registered by fx.js). No samurai portrait, no figure, no sword drawn as an object, no clones here: the
// customised player himself, and the light of the court.
//
// (q14) The idea: THE LIGHT ITSELF IS ECLIPSED. A disc of light lies on the floor round him (the sun); a disc of
// shadow (the moon) rolls in across the court from the defender's side and slides over it. The court goes dark in step
// with what is covered, his lit ground thins to a crescent, and at totality only a ring of light is left on the floor
// round his feet - the corona, beaded with points of light - in a colourless world. Meanwhile he takes a drawing
// stance (weak foot back, knees bent, the weak hand at the hip as a scabbard, the strong hand across to grip) and goes
// perfectly still. THE DRAW: the strong hand sweeps out and up, a thin crescent of light is cut in the air along it,
// and in that instant the moon is knocked off the sun - the first light bursts out of the ring as one blinding bead
// (the diamond ring) and the shadow rolls away across the court. He holds the follow-through, then sheathes.
// The six phases (2.9 s, the Style's hold) - its own beat grid: first contact 0.5, the stance set 1.05, totality
// 1.55 - 1.98 (a long silent hold), the draw 2.0, the sheath click 2.62
//   ESTABLISHMENT 0 - 0.5    wide on him and the defender in daylight; the shadow's edge appears on the far side
//   ANTICIPATION  0.5 - 1.1  the shadow rolls in and starts eating his light; he steps into the stance
//   ESCALATION    1.1 - 1.98 the crescent thins, the world drains, TOTALITY: the ring, the beads, him dark and still
//   CLIMAX        2.0        THE DRAW: the crescent cut, the diamond-ring bead, the light bursts back
//   AFTERMATH     2.05 - 2.6 the shadow rolls away across the court; the follow-through held; the title
//   RETURN        2.6 - 2.9  the sheath (a click), light and camera home
import { sat, ev, qa } from '../../live/kit.js';

const P = { core: '#f4f2ff', pale: '#eeeaf8', silver: '#b9bcd0', glow: '#9c86e8', violet: '#6b3fa8', main: '#3a2f8c', ink: '#0b0816', mid: '#6b3fa8', hot: '#eeeaf8', deep: '#3a2f8c', umbra: '#05040c' };
const DUR = 2.9;
const T_TOUCH = 0.5, T_SET = 1.05, T_TOTAL = 1.55, T_DRAW = 2.0, T_AWAY = 2.55, T_SHEATH = 2.62;
const SUN = 5.2, MOON = 0.9;                       // ft: the lit disc on the floor; the moon's size against it
const GSQ = 0.62;
// the moon's place along the line from the defender through him, in sun radii (negative: still on the defender's side)
const D = [[0, -2.3], [T_TOUCH, -2.0, 'io'], [T_SET, -0.95, 'io'], [T_TOTAL, 0, 'out3'], [1.98, 0.02], [T_DRAW + 0.04, 0.55, 'snap'], [T_AWAY, 2.3, 'in'], [DUR, 2.9, 'out']];
// the dark outside the sun and inside the moon (alpha)
const A_OUT = [[0, 0], [T_TOUCH, 0.14, 'io'], [T_SET, 0.45, 'io'], [T_TOTAL, 0.86, 'io'], [1.98, 0.88], [T_DRAW + 0.04, 0.5, 'snap'], [T_AWAY, 0.12, 'io'], [2.86, 0, 'io']];
const A_IN = [[0, 0.3], [T_TOUCH, 0.55, 'io'], [T_TOTAL, 0.9, 'io'], [1.98, 0.92], [T_DRAW + 0.04, 0.7, 'snap'], [T_AWAY, 0.35, 'io'], [2.86, 0, 'io']];
const BEADS = [0.3, 1.1, 1.6, 2.5, 3.3, 4.1, 5.0, 5.7];
const S1 = {}, J = {};

function foe(C) {
  const R = C.R; if (R.ef) return R.ef;
  const d = C.subject ? C.subject('defender', S1) : null, ok = d && Math.hypot(d.x - C.x, d.y - C.y) > 2;
  const fx = ok ? d.x : C.x + (C.m || 1) * 8, fy = ok ? d.y : C.y + 0.5, L = Math.hypot(C.x - fx, C.y - fy) || 1;
  R.ef = { x: fx, y: fy, ux: (C.x - fx) / L, uy: (C.y - fy) / L };
  return R.ef;
}
const moonAt = (C, T) => { const f = foe(C), d = ev(D, T, 0) * SUN; return { x: C.x + f.ux * d, y: C.y + f.uy * d }; };

// the darkness, row by row over the whole frame: alpha A_OUT outside the sun's disc, A_IN where the moon covers it,
// nothing on the lit part of the sun (a crescent, then a ring). Drawn after the world and before him: it darkens the
// court, the rim and the other players; he stays drawn (his own tint and rim carry him)
function eclipse(g, C, T) {
  const aO = qa(ev(A_OUT, T, 0)), aI = qa(ev(A_IN, T, 0));
  if (aO <= 0 && aI <= 0) return;
  const c = g.c, PPF = g.PPF, cam = g.cam, W = g.W, H = g.H, m = moonAt(C, T);
  const sx = C.x * PPF, sy = C.y * PPF, rx = SUN * PPF, ry = rx * GSQ, mx = m.x * PPF, my = m.y * PPF, mrx = rx * MOON, mry = mrx * GSQ;
  const x0 = Math.floor(cam.x) - 2, x1 = x0 + W + 4, y0 = Math.floor(cam.y) - 2, y1 = y0 + H + 4;
  c.fillStyle = P.umbra;
  if (aO > 0) {
    c.globalAlpha = aO;
    const top = Math.max(y0, Math.ceil(sy - ry)), bot = Math.min(y1, Math.floor(sy + ry));
    if (top > y0) c.fillRect(x0, y0, x1 - x0, top - y0);
    if (bot < y1) c.fillRect(x0, bot, x1 - x0, y1 - bot);
    for (let y = top; y < bot; y++) {
      const dy = (y + 0.5 - sy) / ry, hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - dy * dy))), l = Math.round(sx) - hw, r = Math.round(sx) + hw;
      if (l > x0) c.fillRect(x0, y, l - x0, 1);
      if (r < x1) c.fillRect(r, y, x1 - r, 1);
    }
  }
  if (aI > 0) {
    c.globalAlpha = aI;
    const top = Math.max(y0, Math.ceil(Math.max(sy - ry, my - mry))), bot = Math.min(y1, Math.floor(Math.min(sy + ry, my + mry)));
    for (let y = top; y < bot; y++) {
      const ds = (y + 0.5 - sy) / ry, dm = (y + 0.5 - my) / mry, hs = rx * Math.sqrt(Math.max(0, 1 - ds * ds)), hm = mrx * Math.sqrt(Math.max(0, 1 - dm * dm));
      const l = Math.round(Math.max(sx - hs, mx - hm)), r = Math.round(Math.min(sx + hs, mx + hm));
      if (r > l) c.fillRect(l, y, r - l, 1);
    }
  }
  c.globalAlpha = 1;
}
// totality's ring: the lit rim (the sun's and the moon's edges), the beads that flicker on it, the faint corona
function corona(g, C, T) {
  const m = moonAt(C, T), dist = Math.hypot(m.x - C.x, m.y - C.y) / SUN, k = sat(1 - dist / 0.6) * (T < T_DRAW + 0.04 ? 1 : 1 - sat((T - T_DRAW - 0.04) / 0.15));
  if (k <= 0.03) return;
  g.ring({ x: C.x, y: C.y, r: SUN, w: 1, col: P.core, alpha: k });
  g.ring({ x: m.x, y: m.y, r: SUN * MOON, w: 1, col: P.silver, alpha: k * 0.8 });
  g.ring({ x: C.x, y: C.y, r: SUN * 1.22, w: 1, col: P.glow, alpha: k * 0.35, kind: 'jagged', jag: 0.08, seed: C.seed + 5, regen: 0.18 });
  g.ring({ x: C.x, y: C.y, r: SUN * 1.1, w: 1, col: P.violet, alpha: k * 0.5, kind: 'dash', n: 30, frac: 0.4, rot: T * 0.2 });
  for (let i = 0; i < BEADS.length; i++) {
    const a = BEADS[i] + Math.sin(C.seed + i) * 0.1, fl = 0.5 + 0.5 * Math.sin(T * 23 + i * 2.7);
    if (fl < 0.3) continue;
    const r = SUN * 0.95, x = C.x + Math.cos(a) * r, y = C.y + Math.sin(a) * r * GSQ;
    g.lineW(x, y, 0, x, y, 0, fl > 0.8 ? P.core : P.pale, fl > 0.8 ? 2 : 1, k);
  }
}
// the crescent cut: two arcs round the chest in the upright plane, their centres offset - a thin crescent of light
// along the strong hand's sweep; it grows with the sweep and thins away
function crescentCut(g, C, lt) {
  const ch = C.joint ? C.joint('chest', J) : { x: C.hx, y: C.hy, z: 4 }, m = C.m || 1, grow = 1 - Math.pow(1 - sat(lt / 0.07), 3), a = 1 - sat((lt - 0.2) / 0.3);
  if (a <= 0.03) return;
  const r = 3.4, a0 = m > 0 ? -2.3 : Math.PI + 2.3 - 2.6 * grow, span = 2.6 * grow;
  g.curved({ x: ch.x, y: ch.y, z: ch.z + 0.2, r, a0, span, w: 4, sq: 1, col: P.violet, alpha: a });
  g.curved({ x: ch.x + m * 0.15, y: ch.y, z: ch.z + 0.36, r: r * 0.95, a0, span, w: 3, sq: 1, col: P.pale, alpha: a });
  g.curved({ x: ch.x + m * 0.22, y: ch.y, z: ch.z + 0.42, r: r * 0.92, a0: a0 + span * 0.15, span: span * 0.7, w: 1, sq: 1, col: P.core, alpha: a });
}

const script = {
  id: 'eclipse', name: 'eclipse.truePower', dur: DUR, tail: 1.4, pal: P,
  title: { t: 2.1, d: 0.8, text: 'THE TRUE POWER OF ECLIPSE', scale: 1, y: 0.8, pal: [P.core, P.violet], bar: P.ink },

  // ---------------------------------------------------------------- the body: calm, the drawing stance, stillness, the draw
  body: {
    face: [[0, 0.4], [T_TOUCH, 0.55, 'io'], [T_SET, 1.15, 'io'], [1.98, 1.15], [T_DRAW, 0.95, 'snap'], [T_SHEATH, 0.95], [DUR, 0.3, 'io']],
    crouch: [[0, 0.05], [T_TOUCH, 0.06], [T_SET, 0.36, 'io'], [T_TOTAL, 0.4, 'io'], [1.98, 0.44, 'io'], [T_DRAW, 0.28, 'snap'], [T_SHEATH, 0.3], [DUR, 0.05, 'io']],
    lf: [[0, 0], [T_SET, 0.12, 'io'], [1.98, 0.16], [T_DRAW, 0.36, 'snap'], [2.4, 0.3, 'out3'], [T_SHEATH, 0.22], [DUR, 0, 'io']],
    nod: [[0, 0], [T_SET, 0.08, 'io'], [1.98, 0.1], [T_DRAW, -0.08, 'snap'], [T_SHEATH, 0.04], [T_SHEATH + 0.06, 0.16, 'snap'], [DUR, 0, 'io']],
    hip: [[0, 0], [T_SET, -0.34, 'io'], [1.98, -0.38], [T_DRAW, 0.42, 'snap'], [2.4, 0.32, 'out3'], [T_SHEATH, 0.1, 'io'], [DUR, 0, 'io']],
    hipLag: 0.05, hipFollow: 0.9,
    wide: [[0, 0.15], [T_SET, 0.5, 'io'], [T_DRAW, 0.7, 'snap'], [T_SHEATH, 0.55], [DUR, 0.15, 'io']],
    jit: [[0, 0], [DUR, 0]],
    // the strong hand: across the body to the weak hip (the grip), held; THE DRAW: out and up in one sweep; held in
    // the follow-through; brought back slowly to the hip; the sheath click; home
    hS: [[0, [0.25, 0.45, -1.6]], [T_TOUCH, [0.25, 0.45, -1.6]], [T_SET, [0.4, -0.45, -1.25], 'io'], [1.98, [0.42, -0.48, -1.28]], [T_DRAW, [0.85, 1.0, 1.15], 'snap'], [2.4, [0.8, 1.05, 1.0], 'out3'], [T_SHEATH, [0.35, -0.4, -1.25], 'io'], [DUR, [0.2, 0.45, -1.7], 'io']],
    // the weak hand: at the weak hip, the scabbard, the whole time
    hW: [[0, [0.15, 0.45, -1.6]], [T_TOUCH, [0.15, 0.45, -1.6]], [T_SET, [0.12, 0.28, -1.4], 'io'], [T_SHEATH, [0.12, 0.28, -1.4]], [DUR, [0.15, 0.45, -1.7], 'io']],
    pS: [[0, 0], [T_SET, 1], [T_SHEATH, 1], [DUR, 0]], pW: [[0, 0], [T_SET, 1], [T_SHEATH, 1], [DUR, 0]],
    fS: [[0, [0.05, 0.4, 0]], [T_TOUCH, [0.05, 0.4, 0]], [0.82, [0.35, 0.45, 0], 'io'], [T_DRAW - 0.02, [0.35, 0.45, 0]], [T_DRAW, [0.55, 0.5, 0], 'snap'], [T_SHEATH, [0.5, 0.48, 0]], [DUR, [0.05, 0.4, 0], 'io']],
    fW: [[0, [-0.05, 0.4, 0]], [T_TOUCH, [-0.05, 0.4, 0]], [0.7, [-0.3, 0.45, 0.3], 'out'], [0.86, [-0.6, 0.48, 0], 'in3'], [T_DRAW - 0.02, [-0.6, 0.48, 0]], [T_DRAW, [-0.3, 0.5, 0], 'snap'], [T_SHEATH, [-0.35, 0.48, 0]], [DUR, [-0.05, 0.4, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.68, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.68, 1], [DUR, 0]],
    hair: [[0, 1], [T_TOTAL, 0.2], [1.98, 0.2], [T_DRAW, 1.5], [DUR, 1]],
  },

  // ---------------------------------------------------------------- the camera: wide and still (the shadow does the
  // moving), a slow creep through totality, the draw is a sideways kick and a release back out to the pair
  lens: {
    follow: 0.5,
    z: [[0, 1], [0.36, 0.78, 'crit'], [T_SET, 0.86, 'io'], [T_TOTAL, 1.2, 'io'], [1.98, 1.5, 'push'], [T_DRAW, 1.42, 'snap'], [2.2, 1.0, 'crit'], [T_AWAY, 0.96], [2.86, 1, 'io']],
    target: [[0, 'hero'], [0.36, 'pair:defender', 'crit'], [T_SET, 'pair:defender'], [T_TOTAL, 'hero', 'io'], [T_DRAW + 0.04, 'hero'], [2.22, 'pair:defender', 'crit'], [T_AWAY, 'pair:defender'], [2.84, 'hero', 'io']],
    ox: [[0, 0], [DUR, 0]],
    oy: [[0, 0], [T_TOTAL, 0.03, 'io'], [T_DRAW, 0.01, 'snap'], [2.86, 0, 'io']],
    roll: [[0, 0], [T_TOTAL, 0], [1.98, 0.8, 'io'], [T_DRAW, -1.8, 'snap'], [2.3, 0, 'out3'], [DUR, 0]],
    fz: [[0, 3.2], [T_TOTAL, 3.0, 'io'], [1.98, 3.4, 'io'], [T_DRAW, 3.6], [DUR, 3.2, 'io']],
  },
  kick: [{ t: T_DRAW, amp: 6, dir: 'side', f: 12, damp: 0.5, roll: 0.6 }, { t: T_SHEATH + 0.06, amp: 1.2, dir: 'down', f: 16 }],
  shake: [],

  // ---------------------------------------------------------------- light: the eclipse below does the darkening; the
  // stage drains the colour at totality and lays a dark indigo over him (his rim silver)
  stage: {
    col: '#05040c',
    dark: [[0, 0], [DUR, 0]],
    mono: [[0, 0], [T_SET, 0.35, 'io'], [T_TOTAL, 0.95, 'io'], [1.98, 0.95], [T_DRAW + 0.04, 0.3, 'snap'], [T_AWAY, 0.05, 'io'], [2.86, 0, 'io']],
    heroTint: '#0b0816', heroTintA: [[0, 0], [T_SET, 0.15, 'io'], [T_TOTAL, 0.55, 'io'], [1.98, 0.55], [T_DRAW, 0, 'snap']],
    rimCol: P.silver, rim: [[0, 0], [T_SET, 0.4], [T_TOTAL, 1], [T_DRAW, 1], [2.4, 0.5], [2.86, 0]],
    floor: [[0, 0], [DUR, 0]],
    vignCol: '#05040c', vign: [[0, 0], [T_SET, 0.3], [T_TOTAL, 0.6], [T_DRAW, 0.3, 'snap'], [2.86, 0, 'io']],
  },
  aura: { k: [[0, 0], [DUR, 0]], h: 6, cols: [P.pale, P.glow, P.violet, P.ink] },
  lines: [],
  plant: { only: 'W', sfx: 'live.eclipse.step', v: 0.6 },

  cues: [
    { t: 0.05, sfx: 'live.eclipse.in', v: 0.6 },
    { t: T_TOUCH, sfx: 'live.eclipse.touch', v: 0.6 },
    { t: T_SET, sfx: 'live.eclipse.grip', v: 0.6 },
    { t: T_TOTAL, sfx: 'live.eclipse.total', v: 0.7 },
    { t: T_DRAW - 0.01, sfx: 'live.eclipse.draw', v: 1 },
    { t: T_DRAW + 0.04, sfx: 'live.eclipse.bead', v: 0.8 },
    { t: T_SHEATH + 0.06, sfx: 'live.eclipse.sheath', v: 0.8 },
  ],

  fx: [
    // -- the eclipse: the darkness outside his light, the moon's shadow over it
    { t: 0, d: DUR, pass: 'back', tag: 'light', fn: (g, lt, C) => eclipse(g, C, lt) },
    // -- the sun's lit edge while it is partly covered (a thin pale line round the crescent)
    { t: T_TOUCH, d: T_AWAY - T_TOUCH, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const T = T_TOUCH + lt, k = sat(lt / 0.3) * (1 - sat((T - T_DRAW) / 0.4)); if (k > 0.03) g.ring({ x: C.x, y: C.y, r: SUN, w: 1, col: P.silver, alpha: 0.45 * k, kind: 'dash', n: 64, frac: 0.6 }); } },
    // -- the moon's leading edge rolling across the court: a soft violet line on its rim (it reads as a moving edge)
    { t: 0, d: T_TOTAL, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const m = moonAt(C, lt); g.ring({ x: m.x, y: m.y, r: SUN * MOON, w: 1, col: P.violet, alpha: 0.55 * sat(lt / 0.4), kind: 'dash', n: 48, frac: 0.5 }); } },
    // -- totality: the ring of light, the beads, the corona
    { t: 1.2, d: 1.0, pass: 'back', tag: 'light', fn: (g, lt, C) => corona(g, C, 1.2 + lt) },
    // -- the grip: one cold glint at the weak hip as the hand closes on it
    { t: T_SET - 0.02, d: 0.16, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 2.5 }; g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.16, r: 3, col: P.core }); } },
    // -- CLIMAX: the crescent cut along the draw
    { t: T_DRAW, d: 0.55, pass: 'front', tag: 'energy', fn: (g, lt, C) => crescentCut(g, C, lt) },
    // -- the diamond ring: the first light breaks out of the ring as one blinding bead on the trailing edge
    { t: T_DRAW + 0.03, d: 0.42, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const f = foe(C), x = C.x - f.ux * SUN * 0.97, y = C.y - f.uy * SUN * 0.97 * GSQ, u = sat(lt / 0.42), r = (g.flash < 1 ? 7 : 15) * Math.sin(Math.PI * Math.min(1, u * 2.2)) + 2;
      g.glint({ x, y, z: 0, lt, dur: 0.42, r: Math.round(r), col: P.core, glow: P.pale });
      g.glow(x, y, 0, 26 * (1 - u) + 4, P.pale, 0.7 * (1 - u), GSQ);
      g.lineW(x - f.uy * 1.6 * (1 - u), y + f.ux * 1.0 * (1 - u), 0, x + f.uy * 1.6 * (1 - u), y - f.ux * 1.0 * (1 - u), 0, P.core, 1, 1 - u);
    } },
    // -- the light returning: the moon's trailing edge rolls away across the court, a pale line along it
    { t: T_DRAW + 0.04, d: T_AWAY + 0.3 - T_DRAW, pass: 'back', tag: 'waves', fn: (g, lt, C) => { const m = moonAt(C, T_DRAW + 0.04 + lt); g.ring({ x: m.x, y: m.y, r: SUN * MOON, w: 1, col: P.pale, alpha: 0.7 * (1 - sat(lt / 0.8)), kind: 'dash', n: 48, frac: 0.7 }); } },
    // -- the follow-through: a few pale motes shed off the end of the cut, drifting
    { t: T_DRAW + 0.06, d: 0.7, pass: 'split', tag: 'sparks', fn: (g, lt, C) => { const h = C.joint ? C.joint('handS', J) : { x: C.hx, y: C.hy, z: 5 }; g.parts({ x: h.x, y: h.y, z: h.z, lt, n: 10, seed: C.seed + 7, shape: 'curve', r: [0.2, 1.2], speed: [0.4, 1.4], up: [0.2, 0.8], drag: 2, grav: -0.3, life: [0.4, 0.7], size: [1, 2], cols: [P.core, P.pale, P.glow], split: true }); } },
    // -- the sheath: a thin silver tick at the hip
    { t: T_SHEATH + 0.06, d: 0.14, pass: 'front', tag: 'light', fn: (g, lt, C) => { const h = C.joint ? C.joint('handW', J) : { x: C.hx, y: C.hy, z: 2.4 }; g.glint({ x: h.x, y: h.y, z: h.z, lt, dur: 0.14, r: 4, col: P.silver }); } },
  ],

  // the sounds: air, a held high tone, one steel note (synthesized here, original - never a voice)
  sounds: {
    'live.eclipse.in': (s) => { s.osc('sine', 98, 98, 0.5, { gain: 0.05, attack: 0.12 }); s.noise(0.4, { type: 'lowpass', f0: 380, f1: 160, gain: 0.03, attack: 0.1 }); return 0.52; },
    // first contact: the light thins - a slow falling filtered air, a soft low
    'live.eclipse.touch': (s) => { s.noise(0.8, { type: 'lowpass', f0: 2400, f1: 300, gain: 0.04, attack: 0.3 }); s.osc('sine', 73, 65, 0.8, { gain: 0.05, attack: 0.3 }); return 0.8; },
    // the grip: leather and a faint steel tick
    'live.eclipse.grip': (s) => { s.noise(0.05, { type: 'bandpass', f0: 900, q: 3, gain: 0.05, attack: 0.01 }); s.metal(4200, 0.05, { gain: 0.012, at: 0.04 }); return 0.1; },
    // totality: everything drops away to one thin high tone and its slow beating twin
    'live.eclipse.total': (s) => { s.osc('sine', 1318, 1318, 0.44, { gain: 0.02, attack: 0.15 }); s.osc('sine', 1322, 1322, 0.44, { gain: 0.016, attack: 0.18 }); s.osc('sine', 41, 41, 0.44, { gain: 0.05, attack: 0.1 }); return 0.45; },
    // THE DRAW: a steel ring along a blade (a rising band), the air cut, a low thud of light returning
    'live.eclipse.draw': (s) => {
      s.noise(0.09, { type: 'bandpass', f0: 2200, f1: 7000, q: 6, gain: 0.12, attack: 0.004 });
      s.metal(1850, 0.5, { gain: 0.05, at: 0.02, hp: 2400 });
      s.osc('sine', 3520, 3300, 0.45, { gain: 0.02, at: 0.02 });
      s.osc('sine', 82, 40, 0.5, { gain: 0.22, at: 0.03 });
      return 0.6;
    },
    // the bead: a pure bright bell (the diamond ring)
    'live.eclipse.bead': (s) => { s.bell(2093, 0.9, { gain: 0.05, index: 1.2, ratio: 2.0 }); s.osc('sine', 4186, 4186, 0.4, { gain: 0.008, attack: 0.02 }); return 0.9; },
    'live.eclipse.step': (s) => { s.noise(0.04, { type: 'lowpass', f0: 600, gain: 0.08, attack: 0.002 }); s.osc('sine', 120, 70, 0.06, { gain: 0.06 }); return 0.07; },
    // the sheath: a dry wooden click and a short metal settle
    'live.eclipse.sheath': (s) => { s.noise(0.01, { type: 'bandpass', f0: 1800, q: 3, gain: 0.25, attack: 0.0005 }); s.osc('sine', 600, 420, 0.03, { gain: 0.06 }); s.metal(3000, 0.08, { gain: 0.012, at: 0.012 }); return 0.1; },
  },
};

// ---------------------------------------------------------------- the ultimate overlay (Clone Steal, a3; registered by fx.js)
// Eclipse's language: a disc of light on the floor eaten by a disc of shadow (a crescent, a ring), thin crescent cuts,
// the bead of the diamond ring. The start lays a small eclipse under him; a step cuts a thin floor crescent; a hit cuts
// an upright crescent; the finish is a full floor eclipse at the spot: the shadow slides over the light to a ring, and
// the light breaks out as one bead. Never ring + shards + glint as such, never the shared flat frame.
const smallEclipse = (R, d, lag) => ({ t: 0, d, pass: 'ground', tag: 'light', fn: (g, lt, C, b) => {
  const f = C.who?.bodyFacing ?? C.who?.facing ?? 0, u = sat(lt / (d * 0.45)), off = R * (1 - u) * 1.6 + (lt > d * 0.7 ? R * 1.6 * sat((lt - d * 0.7) / (d * 0.3)) : 0), a = 1 - sat((lt - d * 0.75) / (d * 0.25));
  g.pool({ x: b.x, y: b.y, r: R, col: P.pale, alpha: 0.35 * a });
  g.ring({ x: b.x, y: b.y, r: R, w: 2, col: P.core, alpha: a });
  g.pool({ x: b.x - Math.cos(f + lag) * off, y: b.y - Math.sin(f + lag) * off * GSQ, r: R * MOON, col: P.umbra, alpha: 0.6 * a });
  g.ring({ x: b.x - Math.cos(f + lag) * off, y: b.y - Math.sin(f + lag) * off * GSQ, r: R * MOON, w: 1, col: P.violet, alpha: 0.7 * a });
} });
export function ULT_KIT() {
  return {
    stage: { dark: 0.55, pool: 40, rim: 0.8, rimCol: P.silver, floor: 0.15, floorCol: P.main },
    trail: { col: P.violet, tint: 0.6, life: 0.2, alpha: 0.4, step: 1.5 },
    impactFrames: false,
    // ambient: a thin pale crescent on the floor under him, turning with his facing
    fx: [{ t: 0, pass: 'ground', tag: 'light', fn: (g, lt, C) => { if (C.env < 0.05) return; const f = C.who?.bodyFacing ?? C.who?.facing ?? 0; g.curved({ x: C.hx, y: C.hy, z: 0, r: 1.4, a0: f - 1.2, span: 2.4, w: 2, col: P.pale, alpha: 0.7 * C.env }); g.curved({ x: C.hx + Math.cos(f) * 0.2, y: C.hy + Math.sin(f) * 0.12, z: 0, r: 1.3, a0: f - 1.0, span: 2.0, w: 1, col: P.umbra, alpha: 0.8 * C.env }); } }],
    start: () => [smallEclipse(2.0, 0.9, 0)],
    step: () => [{ t: 0, d: 0.35, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const f = C.who?.bodyFacing ?? C.who?.facing ?? 0, a = 1 - sat(lt / 0.35); g.curved({ x: b.x, y: b.y, z: 0, r: 1.1, a0: f - 1, span: 2 * sat(lt / 0.05), w: 1, col: P.pale, alpha: a }); } }],
    hit: () => [{ t: 0, d: 0.4, pass: 'front', tag: 'energy', fn: (g, lt, C, b) => {
      const grow = sat(lt / 0.06), a = 1 - sat((lt - 0.15) / 0.25);
      g.curved({ x: b.x, y: b.y, z: (b.z || 0) + 4, r: 2.2, a0: -2.4, span: 2.6 * grow, w: 3, sq: 1, col: P.violet, alpha: a });
      g.curved({ x: b.x + 0.15, y: b.y, z: (b.z || 0) + 4.15, r: 2.05, a0: -2.4, span: 2.6 * grow, w: 1, sq: 1, col: P.core, alpha: a });
    } }],
    finish: () => [
      { t: 0, d: 1.5, pass: 'ground', tag: 'light', fn: (g, lt, C, b) => {
        const R = 4, u = 1 - Math.pow(1 - sat(lt / 0.35), 3), off = R * 1.8 * (1 - u) + (lt > 0.8 ? R * 2.2 * sat((lt - 0.8) / 0.5) : 0), a = 1 - sat((lt - 1.1) / 0.4);
        g.pool({ x: b.x, y: b.y, r: R, col: P.pale, alpha: 0.45 * a, dither: true });
        g.ring({ x: b.x, y: b.y, r: R, w: 1, col: P.core, alpha: a });
        g.pool({ x: b.x - off, y: b.y, r: R * MOON, col: P.umbra, alpha: 0.92 * a });
        if (lt > 0.3 && lt < 0.8) for (let i = 0; i < BEADS.length; i++) { const an = BEADS[i], fl = Math.sin(lt * 23 + i * 2.7); if (fl > 0) { const x = b.x + Math.cos(an) * R * 0.95, y = b.y + Math.sin(an) * R * 0.95 * GSQ; g.lineW(x, y, 0, x, y, 0, P.core, fl > 0.7 ? 2 : 1, a); } }
        if (lt > 0.8 && lt < 1.2) { const k = sat((lt - 0.8) / 0.4); g.glint({ x: b.x + R * 0.95, y: b.y, z: 0, lt: lt - 0.8, dur: 0.4, r: g.flash < 1 ? 5 : 10, col: P.core, glow: P.pale }); g.glow(b.x + R * 0.95, b.y, 0, 22 * (1 - k) + 3, P.pale, 0.6 * (1 - k), GSQ); }
      } },
      { t: 0.8, d: 0.5, pass: 'front', tag: 'energy', fn: (g, lt, C, b) => { const grow = sat(lt / 0.07), a = 1 - sat((lt - 0.2) / 0.3); g.curved({ x: b.x, y: b.y, z: 4, r: 3, a0: -2.5, span: 2.8 * grow, w: 3, sq: 1, col: P.violet, alpha: a }); g.curved({ x: b.x + 0.15, y: b.y, z: 4.15, r: 2.85, a0: -2.5, span: 2.8 * grow, w: 1, sq: 1, col: P.core, alpha: a }); } },
    ],
    // a blink: a thin crescent-edged streak along the path
    dash: () => [{ t: 0, d: 0.4, pass: 'ground', tag: 'waves', fn: (g, lt, C, b) => { const a = 1 - sat(lt / 0.4); g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.violet, w: 2, alpha: a }); g.floorLine({ x0: b.x, y0: b.y - 0.1, x1: b.x1, y1: b.y1 - 0.1, u: 1, col: P.pale, w: 1, alpha: a }); } }],
  };
}

export default script;
