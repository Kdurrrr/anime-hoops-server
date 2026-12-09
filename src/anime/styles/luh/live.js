// LUH's Awakening with the real player (live/index.js plays it on the athlete himself). The footage (PiRnDiC3G_U
// 3:41-4:02, ~20 s in B:Z) shows a dark scene, a car's red tail lights, heavy bass and the letters of his name. Ours,
// 3 s: the court goes dark round him, a low black car waits behind him with its red tail lights on, he bounces the ball low on four beats
// (each a bass ring on the floor), then THE DROP - a hard violet shock, a ring of lime equaliser columns shooting up
// round him, black shards thrown out - and he stands tall in a violet and lime aura. No face, no creature, no lettering
// of a song or an artist (the title card is the Style's name, as every Awakening).
import { sat, lerp, EASE } from '../../live/kit.js';

const P = { core: '#f5f7ff', violet: '#d24cff', purple: '#9d49f5', lime: '#c8ff38', black: '#111115', silver: '#acb0c2', red: '#ff3b3b' };
const B1 = 0.4, B2 = 0.75, B3 = 1.1, B4 = 1.45, T_DROP = 1.8, T_SET = 2.3, T_END = 3.0;
const HOLD = 'hold';
const BEATS = [B1, B2, B3, B4];

export default {
  id: 'luh', name: 'luh.awaken', dur: T_END, tail: 1.6, pal: P,
  title: { t: 2.05, d: 0.8, text: 'LUH', scale: 2, y: 0.8, pal: ['#ffffff', P.violet], bar: P.black },
  body: {
    face: [[0, 0], [T_END, 0]],
    // the bounce: down on each beat, up between (the dribble's rhythm), then a deep load and the snap up on the drop
    crouch: [[0, 0.2], [B1, 0.55, 'out3'], [B1 + 0.17, 0.3, 'io'], [B2, 0.55, 'out3'], [B2 + 0.17, 0.3, 'io'], [B3, 0.6, 'out3'], [B3 + 0.17, 0.35, 'io'], [B4, 0.7, 'out3'], [T_DROP - 0.05, 0.85, 'io'], [T_DROP, 0.1, 'snap'], [T_SET, 0.25, 'out3'], [T_END, 0.25]],
    lf: [[0, 0.1], [B4, 0.4, 'io'], [T_DROP - 0.05, 0.55], [T_DROP, -0.2, 'snap'], [T_SET, 0.05, 'io'], [T_END, 0.05]],
    nod: [[0, 0], [B1, 0.3, 'out3'], [B2, 0.3], [B3, 0.35], [B4, 0.45], [T_DROP, -0.35, 'snap'], [T_SET, 0, 'io'], [T_END, 0]],
    wide: [[0, 0.35], [B4, 0.5], [T_DROP, 0.85, 'snap'], [T_END, 0.55, 'io']],
    jit: [[0, 0], [T_DROP - 0.1, 0.04, HOLD], [T_DROP, 0.02], [T_END, 0]],
    hS: [[0, [0.4, 0.3, -1.6]], [B1, [0.6, 0.35, -2.2], 'out3'], [B2, [0.6, 0.35, -2.2]], [B4, [0.6, 0.4, -2.3]], [T_DROP, [0.1, 1.1, 1.2], 'snap'], [T_SET, [0.2, 0.9, 0.6], 'io'], [T_END, [0.35, 0.5, -1.6], 'io']],
    hW: [[0, [0.25, -0.4, -1.2]], [B4, [0.4, -0.5, -1.6], 'io'], [T_DROP, [0.1, -1.1, 1.2], 'snap'], [T_SET, [0.2, -0.9, 0.6], 'io'], [T_END, [0.25, -0.45, -1.4], 'io']],
    pS: [[0, 1], [T_END, 1]], pW: [[0, 1], [T_END, 1]],
  },
  lens: {
    follow: 0.6, followZ: 0.35,
    z: [[0, 1], [B1, 1.45, 'out3'], [B4, 1.7, 'io'], [T_DROP - 0.05, 1.85], [T_DROP + 0.04, 1.35, 'snap'], [T_SET, 1.5, 'io'], [T_END - 0.05, 1, 'io']],
    ox: [[0, 0], [T_END, 0]], oy: [[0, 0], [B4, 0.06], [T_DROP, 0], [T_END, 0]],
    roll: [[0, 0], [B4, 0.3, 'io'], [T_DROP, 0, 'snap'], [T_DROP + 0.05, -0.7, 'snap'], [T_SET, 0, 'out3']],
    fz: [[0, 2.6], [T_END, 2.6]],
  },
  shake: [{ t: B1, amp: 1, f: 18, d: 14 }, { t: B2, amp: 1, f: 18, d: 14 }, { t: B3, amp: 1.2, f: 18, d: 14 }, { t: B4, amp: 1.5, f: 18, d: 12 }, { t: T_DROP, amp: 6, f: 11, d: 6, f2: 22, roll: 0.6 }],
  stage: {
    col: '#06040a',
    dark: [[0, 0], [0.3, 0.8, 'out3'], [T_DROP, 0.92, HOLD], [T_SET, 0.6, 'out3'], [T_END - 0.2, 0.3], [T_END, 0, 'io']],
    pool: [[0, 60], [0.3, 24], [T_DROP, 18, HOLD], [T_SET, 40], [T_END, 80]],
    bars: [[0, 0], [0.2, 0.12, 'out5'], [T_END - 0.2, 0.12], [T_END, 0, 'io']],
    rimCol: P.violet, rim: [[0, 0], [0.4, 0.7, 'io'], [T_DROP, 1, HOLD], [T_SET, 0.7], [T_END, 0]],
    floorCol: P.purple, floor: [[0, 0], [B1, 0.4], [T_DROP, 1, 'snap'], [T_SET, 0.6], [T_END, 0]],
    floorR: [[0, 1.2], [B4, 2.0, 'io'], [T_DROP, 2.0], [T_DROP + 0.1, 8, 'out3'], [T_END, 6]],
    vignCol: '#05030a', vign: [[0, 0], [0.25, 0.75], [T_END - 0.2, 0.75], [T_END, 0]],
  },
  aura: {
    k: [[0.2, 0], [B4, 0.35, 'in'], [T_DROP, 1.2, 'snap'], [T_SET, 0.9], [T_END, 0, 'out']],
    h: 15, amp: 1.2, speed: 2.6, side: 3, w: 2, alpha: 0.85, cols: [P.core, P.lime, P.violet, P.purple, P.black],
  },
  flash: [{ t: T_DROP, d: 0.05, col: '#f0d8ff', a: 0.55 }],
  impact: [{ t: T_DROP + 0.02, d: 0.12, n: 24, frames: [{ bg: P.purple, sil: P.black, lines: P.lime }, { bg: P.black, sil: P.violet, lines: P.purple }] }],
  lines: [{ t: T_DROP + 0.1, d: 0.35, col: P.violet, n: 26, inner: 0.45, a: 0.55 }],
  cues: [
    { t: 0.0, sfx: 'live.luh.dark', v: 0.9 },
    ...BEATS.map((t, i) => ({ t, sfx: 'live.luh.beat', v: 0.6 + i * 0.1 })),
    { t: T_DROP, sfx: 'live.luh.drop', v: 1 },
    { t: T_SET, sfx: 'live.luh.set', v: 0.8 },
  ],
  fx: [
    { t: 0.1, d: T_END - 0.2, pass: 'ground', tag: 'ground', fn: (g, lt, C) => {
      const k = sat(lt / 0.5) * (1 - sat((lt - 2.4) / 0.4)), r = lerp(0.8, 2.4, EASE.out3(sat(lt / 1.4)));
      g.pool({ x: C.x, y: C.y, r, col: '#2a1640', alpha: 0.5 * k, dither: true });
      g.pool({ x: C.x, y: C.y, r: r * 0.5, col: P.black, alpha: 0.55 * k, dither: true });
    } },
    // the car behind him in the dark: a low black body with a silver roof line, two hard red tail lights and their
    // red pool on the floor (a pixel prop with volume; no lettering)
    { t: 0.1, d: T_DROP + 0.05, pass: 'back', tag: 'light', fn: (g, lt, C) => {
      const k = sat(lt / 0.3) * (1 - sat((lt - (T_DROP - 0.25)) / 0.3)), c = g.c, cy = C.y - 6.5, x0 = Math.round(g.X(C.x - 3.2)), x1 = Math.round(g.X(C.x + 3.2));
      if (k <= 0) return;
      const yb = Math.round(g.Y(cy, 0.35)), yt = Math.round(g.Y(cy, 1.6)), yr = Math.round(g.Y(cy - 1.6, 2.3));
      g.pool({ x: C.x, y: cy + 1.2, r: 3.4, col: P.red, alpha: 0.22 * k, dither: true });
      c.globalAlpha = k; c.fillStyle = '#050507'; c.fillRect(x0, yr, x1 - x0, yb - yr);
      c.fillStyle = P.black; c.fillRect(x0 + 1, yt, x1 - x0 - 2, yb - yt);
      c.fillStyle = P.silver; c.fillRect(x0 + 3, yr, x1 - x0 - 6, 1);
      for (const s of [-1, 1]) {
        const lx = Math.round(g.X(C.x + s * 2.4)) - 3, ly = Math.round(g.Y(cy, 1.05));
        c.fillStyle = P.red; c.fillRect(lx, ly, 7, 3); c.fillStyle = '#ffd0d0'; c.fillRect(lx + 2, ly + 1, 3, 1);
        g.glow(C.x + s * 2.4, cy, 1.05, 9, P.red, 0.45 * k, 0.6, 3);
      }
      c.globalAlpha = 1;
    } },
    // the four beats: a bass ring on the floor each time the ball hits it
    ...BEATS.map((t, i) => ({ t, d: 0.4, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.36, r0: 0.6, r1: 3 + i * 0.8, w0: 3, cols: [P.core, P.violet, P.purple, P.black], split: true, glow: P.violet, glowA: 0.3 }) })),
    // THE DROP: a hard violet shock, a dark dashed ring, lime columns, shards and dust
    { t: T_DROP, d: 0.5, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.42, r0: 0.6, r1: 12, w0: 4, cols: [P.core, P.lime, P.violet, P.purple], split: true, glow: P.violet, glowA: 0.45 }) },
    { t: T_DROP + 0.05, d: 0.55, pass: 'split', tag: 'waves', fn: (g, lt, C) => g.wave({ x: C.x, y: C.y, lt, dur: 0.5, r0: 0.6, r1: 14, w0: 2, cols: [P.black, P.purple], kind: 'dash', n: 20, frac: 0.6, rot: lt * 1.2, split: true }) },
    // the equaliser: a ring of lime bars round him, jumping on their own clocks, outlined in black, after the drop
    { t: T_DROP, d: 1.0, pass: 'split', tag: 'sparks', fn: (g, lt, C) => {
      const c = g.c, k = sat(lt / 0.08) * (1 - sat((lt - 0.6) / 0.4)), N = 14;
      if (k <= 0) return;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, wy = C.y + Math.sin(a) * 4.2 * 0.62;
        if ((g.pass === 'back') !== (Math.sin(a) < 0)) continue;
        const px = Math.round(g.X(C.x + Math.cos(a) * 4.2)), py = Math.round(g.Y(wy, 0));
        const h = Math.round((10 + 26 * Math.abs(Math.sin(lt * 13 + i * 1.9))) * k);
        c.globalAlpha = 1; c.fillStyle = P.black; c.fillRect(px - 3, py - h - 1, 6, h + 1);
        c.fillStyle = P.lime; c.fillRect(px - 2, py - h, 4, h);
        c.fillStyle = P.core; c.fillRect(px - 2, py - h, 4, 1);
        for (let j = 4; j < h; j += 4) { c.fillStyle = P.black; c.fillRect(px - 2, py - j, 4, 1); }
      }
    } },
    { t: T_DROP, d: 0.9, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.column({ x: C.x, y: C.y, lt, n: 22, seed: C.seed + 3, r: 3.2, h: 9, speed: 26, len: 10, k: 1 - sat((lt - 0.5) / 0.4), cols: [P.lime, P.lime, P.violet, P.purple], core: P.core, split: true }) },
    { t: T_DROP, d: 0.6, pass: 'split', tag: 'sparks', fn: (g, lt, C) => g.parts({ x: C.x, y: C.y, z: 1.5, lt, n: 22, seed: C.seed + 6, shape: 'streak', speed: [9, 20], up: [2, 7], grav: 22, drag: 3, ysq: 0.62, life: [0.2, 0.4], len: 0.04, cols: [P.core, P.lime, P.violet, P.black], core: P.core, split: true }) },
    { t: T_DROP, d: 0.9, pass: 'split', tag: 'dust', fn: (g, lt, C) => g.dust({ x: C.x, y: C.y, lt, n: 14, seed: C.seed + 5, r0: [0.6, 1.4], r1: [4, 7], life: [0.6, 0.9], size: [2, 4], cols: ['#2a1640', P.black, '#3a2a50'], alpha: 0.5, rise: 0.6, split: true }) },
    { t: T_DROP, d: 0.45, pass: 'front', tag: 'light', fn: (g, lt, C) => { const k = 1 - sat(lt / 0.45); g.glow(C.x, C.y, 2.4, 50 * (0.5 + 0.5 * k), P.violet, 0.55 * k, 0.8, 4); g.glow(C.x, C.y, 2.4, 14 * k + 3, P.core, k, 0.8); } },
    { t: T_SET, d: 0.6, pass: 'ground', tag: 'ground', fn: (g, lt, C) => { for (let i = 0; i < 4; i++) g.glint({ x: C.x + Math.cos(i * 1.57 + 0.4) * 1.6, y: C.y + Math.sin(i * 1.57 + 0.4) * 0.9, z: 0.1, lt: lt - i * 0.05, dur: 0.3, r: 3, col: P.lime, glow: P.violet }); } },
  ],
  sounds: {
    'live.luh.dark': (s) => { s.osc('sawtooth', 44, 42, 1.6, { gain: 0.05, lp: 240, attack: 0.4 }); s.noise(1.2, { type: 'bandpass', f0: 250, f1: 500, q: 1.2, gain: 0.04, attack: 0.5 }); return 1.6; },
    'live.luh.beat': (s) => { s.osc('sine', 110, 42, 0.25, { gain: 0.6, attack: 0.002 }); s.noise(0.02, { type: 'highpass', f0: 5000, gain: 0.12, at: 0.17 }); return 0.3; },
    'live.luh.drop': (s) => {
      s.noise(0.06, { type: 'highpass', f0: 2200, gain: 0.5, attack: 0.0005 });
      s.osc('sine', 70, 28, 1.1, { gain: 0.9, attack: 0.003 });
      s.osc('sawtooth', 55, 35, 0.9, { gain: 0.08, lp: 300 });
      s.noise(0.8, { type: 'lowpass', f0: 700, f1: 200, gain: 0.22, attack: 0.01 });
      s.sweep(400, 3200, 0.35, { gain: 0.06, q: 5, at: 0.02 });
      return 1.2;
    },
    'live.luh.set': (s) => { s.noise(0.035, { type: 'highpass', f0: 6500, gain: 0.2, attack: 0.0005 }); s.noise(0.035, { type: 'highpass', f0: 6500, gain: 0.2, at: 0.12 }); s.osc('sine', 90, 45, 0.3, { gain: 0.4, at: 0.24 }); return 0.6; },
  },
};
