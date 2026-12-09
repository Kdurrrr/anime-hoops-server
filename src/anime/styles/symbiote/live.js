// SYMBIOTE's Awakening, "WE ARE VENOM", with the real player (live cinematic; registered by index.js through
// registerLiveScript, script id = the Style id, length = the room's hold, AWAKEN.hold). The request's beat sheet (§12):
//   0-0.4 s     the court darkens; he stands in a small black pressure pool
//   0.4-0.9     thin tendrils rise round his feet and start to wrap his legs and body
//   0.9-1.45    the dark climbs to his shoulders; he flinches into it
//   1.45-1.9    thick tendrils spread outward; dark purple light builds; an aggressive low stance
//   1.9-2.2     a black-white impact frame; organic ribbons erupt; a heavy dark pressure wave on the floor
//   2.2-2.9     the tendrils settle back; the suit stays (play.forms look); the camera comes back
// Nothing else is drawn: no monster face, no eyes, no teeth - his own body under a material overlay, and tendrils.
import { sat, lerp } from '../../live/kit.js';

const P = { core: '#f2f2f8', hot: '#a5a0c9', mid: '#4a3e6b', deep: '#29213b', dark: '#121928', ink: '#090a10' };
const HOLD = 'hold';
const T_WRAP = 0.4, T_CLIMB = 0.9, T_OUT = 1.45, T_HIT = 1.9, T_SET = 2.2, DUR = 2.9;

// one tendril: a thick root tapering to a tip, a slow wave along it, a branch or two; len grows with u
function tendril(g, C, { a, len, u, z0 = 0.2, z1 = 0.6, curl = 0.6, ph = 0, n = 9, alpha = 1, w0 = 3, branch = true }) {
  if (u <= 0 || alpha <= 0) return;
  const L = len * u;
  let x = C.x, y = C.y, z = z0;
  for (let i = 1; i <= n; i++) {
    const k = i / n, ang = a + Math.sin(ph + k * 3.2) * curl * k;
    const nx = C.x + Math.cos(ang) * L * k, ny = C.y + Math.sin(ang) * L * k * 0.62, nz = lerp(z0, z1, k);
    const w = Math.max(1, Math.round(w0 * (1 - k * 0.8)));
    g.lineW(x, y, z, nx, ny, nz, i < n * 0.5 ? P.ink : i < n - 1 ? P.deep : P.hot, w, alpha);
    if (i === n - 2 && w0 > 1) g.lineW(x, y, z, nx, ny, nz, P.hot, 1, alpha * 0.5);   // a pale edge near the tip
    if (branch && (i === 4 || i === 6)) { const b = ang + (i === 4 ? 0.9 : -0.8); g.lineW(nx, ny, nz, nx + Math.cos(b) * L * 0.12, ny + Math.sin(b) * L * 0.08, nz + 0.2, P.deep, 1, alpha * 0.9); }
    x = nx; y = ny; z = nz;
  }
}
// tendrils wrapping him: short arcs climbing his body to height h
function wrap(g, C, h, lt, alpha) {
  for (let i = 0; i < 5; i++) {
    const z = (i / 5) * h, r = 0.7 - i * 0.05, a0 = lt * 6 + i * 1.3;
    for (let k = 0; k < 6; k++) { const a = a0 + k * 0.35, b = a + 0.35; g.lineW(C.hx + Math.cos(a) * r, C.hy + Math.sin(a) * r * 0.5, z + k * 0.08, C.hx + Math.cos(b) * r, C.hy + Math.sin(b) * r * 0.5, z + k * 0.08 + 0.08, k % 3 ? P.ink : P.mid, 2, alpha); }
  }
}

export default {
  id: 'symbiote', name: 'symbiote.weAreVenom', dur: DUR, tail: 2.2, pal: P,
  title: { t: T_SET, d: 0.7, text: 'WE ARE VENOM', scale: 2, y: 0.8, pal: ['#ffffff', P.hot], bar: P.deep },

  // ---------------------------------------------------------------- the body: standing, the flinch, the stance, the roar
  body: {
    face: [[0, 0.2], [T_CLIMB, 0.35, 'io'], [T_OUT, 0.1, 'io'], [T_HIT, 0.3, 'snap'], [DUR, 0.2, 'io']],
    crouch: [[0, 0.05], [T_WRAP, 0.15, 'io'], [T_CLIMB, 0.35, 'io'], [1.2, 0.2, 'io'], [T_OUT, 0.6, 'io'], [T_HIT, 0.8, 'snap'], [T_SET, 0.55, 'io'], [DUR, 0.3, 'io']],
    nod: [[0, 0], [T_CLIMB, -0.35, 'io'], [1.2, 0.3, 'io'], [T_OUT, 0.45, 'io'], [T_HIT, -0.5, 'snap'], [T_SET, 0.2, 'io'], [DUR, 0.1]],
    lr: [[0, 0], [T_CLIMB, 0.18, 'io'], [1.1, -0.2, 'io'], [1.3, 0.15, 'io'], [T_OUT, 0], [DUR, 0]],
    lift: [[0, 0], [DUR, 0]],
    wide: [[0, 0], [T_CLIMB, 0.2, 'io'], [T_OUT, 0.8, 'io'], [T_HIT, 1, 'snap'], [T_SET, 0.6, 'io'], [DUR, 0.3]],
    // hands: at his sides, then up to his chest as it climbs, then thrown out wide and low on the impact
    hS: [[0, [0.1, 0.6, -1.3]], [T_CLIMB, [0.4, 0.35, -0.2], 'io'], [1.3, [0.55, 0.2, 0.3], 'io'], [T_OUT, [0.4, 0.9, -0.6], 'io'], [T_HIT, [0.3, 1.3, -0.9], 'snap'], [T_SET, [0.4, 0.9, -1.0], 'io'], [DUR, [0.2, 0.6, -1.2]]],
    hW: [[0, [0.1, -0.6, -1.3]], [T_CLIMB, [0.4, -0.35, -0.2], 'io'], [1.3, [0.55, -0.2, 0.3], 'io'], [T_OUT, [0.4, -0.9, -0.6], 'io'], [T_HIT, [0.3, -1.3, -0.9], 'snap'], [T_SET, [0.4, -0.9, -1.0], 'io'], [DUR, [0.2, -0.6, -1.2]]],
    pS: [[0, 1]], pW: [[0, 1]],
    fS: [[0, [0.05, 0.45, 0]], [T_OUT, [0.35, 0.8, 0], 'io'], [T_HIT, [0.45, 0.95, 0], 'snap'], [DUR, [0.15, 0.6, 0], 'io']],
    fW: [[0, [-0.05, 0.45, 0]], [T_OUT, [-0.35, 0.8, 0], 'io'], [T_HIT, [-0.45, 0.95, 0], 'snap'], [DUR, [-0.15, 0.6, 0], 'io']],
    fSon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]], fWon: [[0, 0], [0.2, 1], [2.6, 1], [DUR, 0]],
  },

  // ---------------------------------------------------------------- the camera: close and low, a push on the impact
  lens: {
    follow: 0.6,
    z: [[0, 1], [T_WRAP, 1.45, 'io'], [T_CLIMB, 1.6, 'io'], [T_OUT, 1.75, 'io'], [T_HIT - 0.02, 1.85, 'io'], [T_HIT, 2.05, HOLD], [T_SET, 1.6, 'out3'], [DUR - 0.04, 1, 'io']],
    ox: [[0, 0], [T_CLIMB, 0.02, 'io'], [T_OUT, -0.02, 'io'], [T_HIT, 0, HOLD], [DUR - 0.04, 0]],
    oy: [[0, 0], [T_CLIMB, 0.03, 'io'], [T_OUT, 0.05, 'io'], [T_HIT, 0.02, HOLD], [DUR - 0.04, 0]],
    roll: [[0, 0], [T_OUT, -0.6, 'io'], [T_HIT, 0.9, HOLD], [T_SET + 0.2, 0, 'io']],
    fz: [[0, 3.2], [T_CLIMB, 4.2, 'io'], [T_HIT, 3.0, HOLD], [DUR, 3.2]],
  },
  shake: [{ t: T_HIT, amp: 6, f: 16, d: 7, ang: 0.4 }],

  // ---------------------------------------------------------------- light: the court goes dark, purple under him, the impact
  stage: {
    col: '#05050a',
    dark: [[0, 0], [T_WRAP, 0.75, 'io'], [T_OUT, 0.85, 'io'], [T_HIT, 0.6, HOLD], [T_SET, 0.7], [DUR - 0.04, 0, 'io']],
    pool: [[0, 80], [T_WRAP, 22, 'io'], [T_CLIMB, 18], [T_OUT, 26, 'io'], [T_HIT, 50, HOLD], [DUR - 0.04, 90]],
    mono: [[0, 0], [T_WRAP, 0.35, 'io'], [DUR - 0.3, 0.35], [DUR - 0.04, 0, 'io']],
    bars: [[0, 0], [T_WRAP, 0.12, 'io'], [DUR - 0.3, 0.12], [DUR - 0.04, 0, 'io']],
    rimCol: P.hot, rim: [[0, 0], [T_CLIMB, 0.4], [T_OUT, 0.8], [T_HIT, 1, HOLD], [2.5, 0.4], [DUR - 0.04, 0]],
    floorCol: P.mid, floor: [[0, 0], [T_WRAP, 0.35], [T_OUT, 0.6], [T_HIT, 0.8, HOLD], [2.5, 0.3], [DUR, 0]],
    floorR: [[0, 2], [T_WRAP, 3], [T_OUT, 5], [T_HIT, 9, HOLD], [DUR, 4]],
    vignCol: '#020205', vign: [[0, 0], [T_WRAP, 0.8, 'io'], [DUR - 0.3, 0.8], [DUR - 0.04, 0, 'io']],
  },
  aura: {
    k: [[0, 0], [T_WRAP, 0.4], [T_OUT, 0.9], [T_HIT - 0.01, 1], [T_HIT, 1.3, HOLD], [T_SET, 0.9], [DUR - 0.05, 0, 'io']],
    h: 12, amp: 2.6, speed: 0.8, side: 2, w: 1, alpha: 0.85, cols: [P.core, P.hot, P.mid, P.deep, P.ink],
  },
  flash: [{ t: T_HIT, d: 0.06, col: '#f2f2f8', a: 0.85 }],
  impact: [{ t: T_HIT + 0.01, d: 0.12, n: 26, frames: [{ bg: '#ffffff', sil: P.ink }, { bg: P.ink, sil: P.hot, lines: P.mid }] }],
  lines: [],

  cues: [
    { t: 0.0, sfx: 'live.symbiote.drop', v: 0.8 },
    { t: T_WRAP, sfx: 'live.symbiote.crawl', v: 0.7 },
    { t: T_CLIMB, sfx: 'live.symbiote.crawl', v: 0.8, pitch: 0.85 },
    { t: T_OUT, sfx: 'live.symbiote.swell', v: 0.9 },
    { t: T_HIT, sfx: 'live.symbiote.hit', v: 1 },
    { t: T_HIT + 0.03, ghost: { col: P.deep, life: 0.7, alpha: 0.55, hold: 0.15 }, at: T_HIT - 0.15 },
  ],

  // ---------------------------------------------------------------- effects (the pool, the tendrils, the eruption)
  fx: [
    // -- the black pressure pool under him (0-0.4), held to the end
    { t: 0, d: DUR, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.pool({ x: C.x, y: C.y, r: lerp(0.5, 2.6, sat(lt / 0.4)) + (lt > T_OUT ? sat((lt - T_OUT) / 0.4) * 1.5 : 0), col: P.ink, alpha: 0.75 * (1 - sat((lt - 2.5) / 0.4)) }) },
    // -- thin tendrils rise round the feet and wrap the legs (0.4-0.9), climbing to the shoulders (0.9-1.45)
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ t: T_WRAP + i * 0.04, d: T_OUT - T_WRAP, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const a = (i / 6) * Math.PI * 2 + 0.3, u = sat(lt / 0.3), back = sat((lt - 0.55) / 0.3);
      tendril(g, C, { a, len: 2.2, u: u * (1 - back * 0.7), z0: 0.1, z1: 1.2 + back * 2, curl: 1.2, ph: lt * 5 + i, n: 6, w0: 2, alpha: 1, branch: false });
    } })),
    { t: T_WRAP + 0.1, d: T_OUT - T_WRAP + 0.5, pass: 'front', tag: 'energy', fn: (g, lt, C) => wrap(g, C, lerp(0.8, 5.2, sat(lt / (T_OUT - T_WRAP))), lt, 0.9 * (1 - sat((lt - 1.2) / 0.3))) },
    // -- thick tendrils spread out across the floor (1.45-1.9) and lash on the impact
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: T_OUT, d: DUR - T_OUT, pass: 'split', tag: 'energy', fn: (g, lt, C) => {
      const a = (i / 8) * Math.PI * 2 + 0.2 + (i % 2) * 0.15, grow = sat(lt / (T_HIT - T_OUT)), lash = lt > T_HIT - T_OUT ? 1 + 0.35 * Math.sin((lt - (T_HIT - T_OUT)) * 22) * (1 - sat((lt - 0.6) / 0.3)) : 1;
      const settle = sat((lt - (T_SET - T_OUT)) / 0.6);
      tendril(g, C, { a, len: lerp(3, 8 + (i % 3) * 1.5, grow) * lash * (1 - settle * 0.85), u: 1, z0: 0.3, z1: 0.1, curl: 0.7 * (1 - grow * 0.6), ph: lt * 3 + i * 1.7, n: 9, w0: 3, alpha: 1 - settle * 0.6 });
    } })),
    // -- dark purple light building (1.45-1.9)
    { t: T_OUT, d: 0.5, pass: 'back', tag: 'waves', fn: (g, lt, C) => g.ring({ x: C.x, y: C.y, r: lerp(3, 1.5, sat(lt / 0.45)), w: 2, col: P.mid, alpha: 0.6 * sat(lt / 0.2), kind: 'circle' }) },
    // -- the impact: a heavy dark pressure wave, ribbons erupting, fragments
    { t: T_HIT, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.5, r1: 12, w0: 4, w1: 1, ease: 'out3', cols: [P.core, P.hot, P.mid, P.ink], split: true, glow: P.mid, glowA: 0.3 }) },
    { t: T_HIT, d: 0.8, pass: 'split', tag: 'trail', fn: (g, lt, C) => g.ribbon({ x: C.hx, y: C.hy, head: sat(lt / 0.4), tail: 0.5, turns: 1.4, r0: 1.2, r1: 2.4, z0: 0.3, z1: 7, w: 2, cols: [P.ink, P.deep, P.mid, P.hot], alpha: 1 - sat((lt - 0.5) / 0.3), split: true }) },
    { t: T_HIT, d: 0.8, pass: 'split', tag: 'debris', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: [0.2, 2.5], lt, n: 26, seed: C.seed + 4, shape: 'shard', r: [0.3, 1], speed: [3, 10], up: [1, 5], drag: 3, grav: 3, spin: 4, life: [0.3, 0.7], size: [1, 2], cols: [P.ink, P.deep, P.mid, P.hot], core: P.core, glow: P.hot, glowK: 0.4, split: true }) },
    { t: T_HIT, d: 0.9, pass: 'back', tag: 'debris', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 5, r0: 0.5, r1: 5, cols: ['#3a3548', '#1a1824'] }) },
  ],

  // the sounds (synthesized here, original): a low drop, a wet crawl, a swelling growl-like rumble (no voice), the boom
  sounds: {
    'live.symbiote.drop': (s) => { s.osc('sine', 60, 40, 0.5, { gain: 0.12, attack: 0.05 }); s.noise(0.4, { type: 'lowpass', f0: 400, f1: 150, gain: 0.06, attack: 0.1 }); return 0.5; },
    'live.symbiote.crawl': (s) => { s.noise(0.45, { type: 'bandpass', f0: 500, f1: 900, q: 3, gain: 0.08, attack: 0.05 }); s.osc('sawtooth', 70, 90, 0.45, { gain: 0.03, lp: 400 }); return 0.48; },
    'live.symbiote.swell': (s) => { s.osc('sawtooth', 50, 110, 0.45, { gain: 0.06, lp: 600, attack: 0.15 }); s.noise(0.45, { type: 'lowpass', f0: 300, f1: 1200, gain: 0.08, attack: 0.2 }); return 0.48; },
    'live.symbiote.hit': (s) => {
      s.noise(0.02, { type: 'lowpass', f0: 2000, gain: 0.5, attack: 0.0005 });
      s.osc('sine', 90, 28, 0.6, { gain: 0.4 });
      s.noise(0.6, { type: 'lowpass', f0: 700, f1: 120, gain: 0.14, at: 0.02 });
      return 0.7;
    },
  },
};
