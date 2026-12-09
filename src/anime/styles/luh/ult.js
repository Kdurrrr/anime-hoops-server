// LUH's live ultimate overlay (q14): the BELL (his a3). Page-only (loaded by fx.js; the sim never imports it).
// His language is the bass made visible, never a ring: while the move is on, a floor waveform under his feet pumps on a
// steady groove clock and a short analyser line stands behind him; the start is two red tail lights and a square bass
// pulse; each step a square kick; the release an oscilloscope trace; the slam (the finish) the drop - a trace across
// the frame ringing out, a wide square pressure pulse, the analyser slammed up, a silver jagged ring, lime sparks.
import { registerUlt } from '../../live/ult.js';
import { sat } from '../../live/kit.js';
import { LP as P, spectrum, scope, thump } from './bass.js';

const BEAT = 0.43;                                   // the groove clock (s per kick, ~140 bpm)
const it = (t, d, pass, fn, tag) => ({ t, d, pass, fn, tag });
const kickEnv = (lt) => { const f = (lt % BEAT) / BEAT; return Math.max(0, 1 - f * 3); };
function kit() {
  return {
    stage: { dark: 0.5, pool: 46, rim: 0.6, rimCol: P.lime, floor: 0.25, floorCol: P.purple },
    trail: { col: P.purple, tint: 0.6, life: 0.22, alpha: 0.4, step: 2 },
    fx: [
      { t: 0, pass: 'ground', tag: 'waves', fn: (g, lt, C) => { if (C.env <= 0.03) return; const e = kickEnv(lt); g.waveform({ x: C.hx, y: C.hy + 0.3, len: 46, amp: 1 + 4 * e, cyc: 3, ph: lt * 10, ang: 0, w: 1, col: P.lime, alpha: C.env * (0.4 + 0.6 * e) }); } },
      { t: 0, pass: 'back', tag: 'sparks', fn: (g, lt, C) => { if (C.env <= 0.03) return; spectrum(g, { x0: C.hx - 3.2, x1: C.hx + 3.2, y: C.hy - 1.4, n: 9, lt, k: 0.4 * C.env, beat: kickEnv(lt), seed: C.seed }); } },
    ],
    start: () => [
      it(0, 0.5, 'ground', (g, lt, C, b) => thump(g, { x: b.x, y: b.y, lt, dur: 0.45, r0: 0.5, r1: 4, w: 5, col: P.purple }), 'waves'),
      it(0, 0.7, 'back', (g, lt, C, b) => { const k = 1 - sat((lt - 0.4) / 0.3); for (const s of [-1, 1]) { g.glow(b.x + s * 1.6, b.y - 2.4, 1.1, 10, P.red, 0.6 * k, 0.6, 3); g.glint({ x: b.x + s * 1.6, y: b.y - 2.4, z: 1.1, lt, dur: 0.3, r: 4, col: '#ffd0d0', glow: P.red }); } }, 'light'),
    ],
    step: () => [it(0, 0.4, 'ground', (g, lt, C, b) => thump(g, { x: b.x, y: b.y, lt, dur: 0.36, r0: 0.4, r1: 2.2, w: 3, col: P.purple, alpha: 0.8 }), 'waves')],
    hit: () => [it(0, 0.45, 'front', (g, lt, C, b) => scope(g, { x: b.x, y: b.y, z: (b.z || 0) + 3.4, half: 7, amp: 2 + 9 * Math.exp(-lt * 7), cyc: 6, ph: lt * 40, alpha: 1 - sat((lt - 0.3) / 0.15) }), 'waves')],
    finish: () => [
      it(0, 0.8, 'front', (g, lt, C, b) => scope(g, { x: b.x, y: b.y, z: 3.2, half: 18, amp: 3 + 22 * Math.exp(-lt * 5.5), cyc: 7 + lt * 10, ph: lt * 48, alpha: 1 - sat((lt - 0.55) / 0.25) }), 'waves'),
      it(0, 0.7, 'ground', (g, lt, C, b) => { thump(g, { x: b.x, y: b.y, lt, dur: 0.55, r0: 0.6, r1: 9, w: 7, col: P.purple }); thump(g, { x: b.x, y: b.y, lt: lt - 0.07, dur: 0.45, r0: 0.4, r1: 5.5, w: 3, col: P.lime, edge: P.core }); }, 'waves'),
      it(0, 0.9, 'back', (g, lt, C, b) => spectrum(g, { x0: b.x - 7, x1: b.x + 7, y: b.y - 2.2, n: 20, lt, k: 1 - sat((lt - 0.5) / 0.4), beat: Math.exp(-lt * 3), seed: b.seed }), 'sparks'),
      it(0, 0.3, 'front', (g, lt, C, b) => { const u = sat(lt / 0.28); g.ring({ x: b.x, y: b.y, z: (b.z || 0) + 3, sq: 1, r: 0.6 + u * 2.8, w: u < 0.3 ? 2 : 1, col: u < 0.4 ? P.core : P.silver, alpha: 1 - u, kind: 'jagged', jag: 0.35, n: 14, seed: b.seed }); }, 'waves'),
      it(0, 0.7, 'split', (g, lt, C, b) => g.parts({ x: b.x, y: b.y, z: [0.5, 3], lt, n: 20, seed: b.seed + 6, shape: 'px', speed: [5, 12], up: [2, 7], grav: 18, drag: 2, life: [0.3, 0.6], size: [1, 2], cols: [P.core, P.lime, P.lime, P.violet], split: true }), 'sparks'),
    ],
    dash: () => [it(0, 0.4, 'ground', (g, lt, C, b) => g.floorLine({ x0: b.x, y0: b.y, x1: b.x1, y1: b.y1, u: 1, col: P.lime, w: 1, dash: 0.3, alpha: 1 - sat(lt / 0.4) }), 'waves')],
  };
}
let done = false;
export function registerLuhUlt(anime, script) {
  if (done) return;
  done = true;
  try { anime?.live?.addScript?.(script); } catch (e) { anime?.layer?.report?.(e, 'luh live sfx'); }
  registerUlt('luh', kit, { impactFrames: false });
}
