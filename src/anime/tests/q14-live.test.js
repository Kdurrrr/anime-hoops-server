// Request 14, the live cinematic engine (docs/anime/live.md "Authoring"):  node tools/anime-test.mjs q14-live
// What it must show:
//   - the lens always gives the canvas back: clear() wipes the transform, a dropped run's mark is seen as stale and
//     wiped, a new lens on a marked canvas starts clean, a region keeps the gameplay framing at z 1;
//   - a script's camera plan: the pull-out overscan and when it ends, and every named frame returns to the hero;
//   - the new eases settle without overshoot; a kick is one impulse, over well inside its window;
//   - foot plants are dated from the tracks and placed where the posed foot stands (pose.js poseFoot);
//   - the hips lead the shoulders; the hand-off and the ball's turn are tracks;
//   - hair follow-through is a pure function of time: the same twice, nothing random, zero when the head is still.
import { ev, EASE } from '../live/kit.js';
import { SCRIPTS } from '../live/scripts/index.js';
import { planOf, plantsOf, _evalBody } from '../live/index.js';
import { createLens } from '../live/lens.js';
import { poseFoot, newParams } from '../anim/pose.js';

const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
const SUBJECTS = /^(hero|spot|rim|ball|defender|foe|foe2|pair:(spot|rim|ball|defender|foe|foe2))$/;
const KDIRS = new Set(['side', 'back', 'down', 'up', 'foe']);

function athlete() {
  return { name: 'ME', pos: { x: 30, y: 25 }, vel: { x: 0, y: 0 }, facing: Math.PI, bodyFacing: Math.PI, z: 0, d: { H: 6.5 },
    feet: [{ side: -1, x: 29.6, y: 25.5, z: 0 }, { side: 1, x: 30.4, y: 24.5, z: 0 }], ball: {}, look: {} };
}
function runOf(sc, p = athlete()) {
  return { sc, id: sc.id, s: 1, m: 1, dur: sc.dur, who: p, x: p.pos.x, y: p.pos.y, bf: p.bodyFacing, T: 0, bodyT: 0, sec: true };
}
function withWindow(fn) {
  const had = 'innerWidth' in globalThis, w0 = globalThis.innerWidth, h0 = globalThis.innerHeight;
  globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
  try { return fn(); } finally { if (had) { globalThis.innerWidth = w0; globalThis.innerHeight = h0; } else { delete globalThis.innerWidth; delete globalThis.innerHeight; } }
}
const canvas = (w = 427, h = 240) => ({ width: w, height: h, style: { width: '1281px' }, dataset: {}, clientWidth: 1281 });

export const tests = {
  lensRestores() {
    return withWindow(() => {
      const bad = [], cv = canvas(), A = { ctx: { canvas: cv } }, L = createLens(A);
      L.apply({ z: 1.6, fx: 200, fy: 120, roll: 2, sx: 1 });
      if (!cv.style.transform || cv.dataset.liveLens !== '1') bad.push({ what: 'apply sets a transform and the mark', t: cv.style.transform });
      L.clear();
      if (cv.style.transform !== '' || cv.dataset.liveLens) bad.push({ what: 'clear wipes it', t: cv.style.transform });
      L.apply({ z: 1, fx: 200, fy: 120 });
      if (cv.style.transform) bad.push({ what: 'z 1, no shake = no transform', t: cv.style.transform });
      // a dropped run: the mark stays on the canvas with no lens holding it
      cv.style.transform = 'scale(2)'; cv.dataset.liveLens = '1';
      if (!L.stale()) bad.push({ what: 'a mark nobody holds is stale' });
      L.clear(); if (cv.style.transform !== '') bad.push({ what: 'clear wipes a stale mark' });
      cv.style.transform = 'scale(2)'; cv.dataset.liveLens = '1';
      createLens(A); if (cv.style.transform !== '' || cv.dataset.liveLens) bad.push({ what: 'a new lens starts clean' });
      // overscan: the canvas is 1.5x, the region is the gameplay view; z 1 of the region = exactly the old framing
      const big = canvas(641, 360); big.style.width = '1282px';
      const L2 = createLens({ ctx: { canvas: big } });
      L2.apply({ z: 1.5, fx: 320, fy: 180, region: [107, 60, 534, 300] });
      const m = /scale\(([\d.]+)\)/.exec(big.style.transform);
      if (!m || !near(+m[1], 1.5, 0.01)) bad.push({ what: 'a region holds the gameplay zoom', t: big.style.transform });
      L2.apply({ z: 0.2, fx: 320, fy: 180, region: [107, 60, 534, 300] });
      const m2 = /scale\(([\d.]+)\)/.exec(big.style.transform);
      if (!m2 || +m2[1] < 1.49) bad.push({ what: 'never less zoom than the region needs', t: big.style.transform });
      L2.clear(); if (big.style.transform !== '') bad.push({ what: 'clear (overscan)' });
      return { ok: !bad.length, bad };
    });
  },

  plans() {
    const bad = [], out = {};
    for (const sc of Object.values(SCRIPTS)) {
      const pl = planOf(sc), L = sc.lens || {};
      if (!(pl.over >= 1 && pl.over <= 2) || (pl.over * 4) % 1) bad.push({ id: sc.id, what: 'over in quarter steps 1..2', over: pl.over });
      if (pl.wideEnd < 0 || pl.wideEnd > sc.dur) bad.push({ id: sc.id, what: 'wideEnd inside the script', wideEnd: pl.wideEnd });
      if (ev(L.z, sc.dur, 1) !== 1 && !near(ev(L.z, sc.dur, 1), 1, 0.006)) bad.push({ id: sc.id, what: 'z ends at 1' });
      if (L.target) {
        for (const k of L.target) if (!SUBJECTS.test(k[1]) || (k[2] && !EASE[k[2]])) bad.push({ id: sc.id, what: 'target key', k });
        if (L.target[L.target.length - 1][1] !== 'hero') bad.push({ id: sc.id, what: 'the frame returns to the hero' });
        if (L.target[L.target.length - 1][0] > sc.dur - 0.02) bad.push({ id: sc.id, what: 'back on the hero before the end' });
      }
      for (const kc of sc.kick || []) {
        if (!(kc.t >= 0 && kc.t + 0.3 <= sc.dur + 0.3) || !(kc.amp > 0) || !(typeof kc.dir === 'number' || KDIRS.has(kc.dir))) bad.push({ id: sc.id, what: 'kick', kc });
      }
      if (pl.over > 1 || L.target) out[sc.id] = { over: pl.over, wideEnd: +pl.wideEnd.toFixed(2), zMin: +pl.zMin.toFixed(2) };
    }
    const g = planOf(SCRIPTS.giant);
    if (!(g.zMin < 0.8 && g.over === 1.5 && g.pin)) bad.push({ id: 'giant', what: 'the worked example pulls out', g });
    return { ok: !bad.length, bad, out };
  },

  eases() {
    const bad = [];
    for (const k of ['crit', 'push']) {
      const f = EASE[k]; if (!f) { bad.push({ k, what: 'missing' }); continue; }
      if (!near(f(0), 0, 1e-9) || !near(f(1), 1, 1e-9)) bad.push({ k, what: 'ends', a: f(0), b: f(1) });
      let prev = 0;
      for (let i = 1; i <= 200; i++) { const v = f(i / 200); if (v < prev - 1e-12 || v > 1 + 1e-9) { bad.push({ k, what: 'overshoot or back-step', t: i / 200, v }); break; } prev = v; }
    }
    // a kick (the lens's normalised damped sine): peak = amp, then under a tenth by 0.3 s
    const zt = 0.55, w = 2 * Math.PI * 9, wd = w * Math.sqrt(1 - zt * zt), tp = Math.atan2(Math.sqrt(1 - zt * zt), zt) / wd;
    const e = (tau) => (Math.exp(-zt * w * tau) * Math.sin(wd * tau)) / (Math.exp(-zt * w * tp) * Math.sin(wd * tp));
    if (!near(e(tp), 1, 1e-9)) bad.push({ what: 'kick peak', v: e(tp) });
    let tail = 0; for (let t = 0.3; t < 0.6; t += 0.005) tail = Math.max(tail, Math.abs(e(t)));
    if (tail > 0.1) bad.push({ what: 'kick settles', tail });
    return { ok: !bad.length, bad, kickPeakS: +tp.toFixed(3), tail: +tail.toFixed(4) };
  },

  plants() {
    const bad = [], R = runOf(SCRIPTS.giant), pl = plantsOf(R);
    const w = pl.find((e) => e.foot === 'W' && near(e.t, 0.86, 0.04)), s = pl.find((e) => e.foot === 'S' && near(e.t, 2.07, 0.05));
    if (!w) bad.push({ what: 'the weak foot sets down at ~0.86', pl });
    if (!s) bad.push({ what: 'the stomp lands at ~2.07', pl });
    // the same place the posed foot stands (the time is kept to the ms)
    for (const e of pl) {
      R.bodyT = e.t; const P = newParams(); _evalBody(R, P, R.who, true);
      const q = poseFoot(R.who, P, e.side);
      if (!q || !near(q.x, e.x, 0.01) || !near(q.y, e.y, 0.01) || q.z > 0.04) bad.push({ what: 'placed at the posed foot, on the floor', e, q });
    }
    if (JSON.stringify(plantsOf(runOf(SCRIPTS.giant))) !== JSON.stringify(pl)) bad.push({ what: 'the same twice' });
    // poseFoot with no pose = the real foot
    const p = athlete(), q0 = poseFoot(p, newParams(), 1);
    if (!near(q0.x, 30.4, 1e-9) || !near(q0.y, 24.5, 1e-9)) bad.push({ what: 'no pose = the real foot', q0 });
    return { ok: !bad.length, bad, plants: pl.map((e) => `${e.foot}@${e.t}`) };
  },

  bodyChannels() {
    const bad = [];
    const sc = { id: 't', dur: 1, body: { hip: [[0, 0], [0.5, 0.4, 'io'], [1, 0]], hipLag: 0.1, ball: [[0, [0.6, 0.4, 3, 1]], [1, [0.6, 0.4, 3, 1]]], ballSide: [[0, 1], [1, -1]], ballRot: [[0, 0], [1, 6]], hair: 0 } };
    const R = runOf(sc); R.bodyT = 0.5; const P = newParams(); _evalBody(R, P, R.who);
    if (!near(P.hip, 0.4, 1e-6)) bad.push({ what: 'hip', v: P.hip });
    if (!(P.twist > 0 && P.twist < 0.4)) bad.push({ what: 'the shoulders follow, later', v: P.twist });
    if (!(P.ball.xa === 1 && near(P.ball.xk, 0.5, 1e-6))) bad.push({ what: 'hand-off halfway', xa: P.ball.xa, xk: P.ball.xk });
    if (!near(P.ball.rot, 3, 1e-6)) bad.push({ what: 'ball turn', v: P.ball.rot });
    if (P.hair.on) bad.push({ what: 'hair: 0 = off' });
    return { ok: !bad.length, bad };
  },

  hairPure() {
    const bad = [], rnd = Math.random;
    let calls = 0; Math.random = () => { calls++; return rnd(); };
    try {
      const at = (t) => { const R = runOf(SCRIPTS.giant); R.bodyT = t; const P = newParams(); _evalBody(R, P, R.who); return [P.hair.on, P.hair.x, P.hair.y, P.hair.z]; };
      let moved = 0;
      for (let t = 0; t <= SCRIPTS.giant.dur; t += 0.05) {
        const a = at(t), b = at(t);
        if (a.join() !== b.join()) { bad.push({ what: 'the same twice', t }); break; }
        if (Math.hypot(a[1], a[2], a[3]) > 0.651) bad.push({ what: 'capped at 0.65 ft', t, a });
        moved = Math.max(moved, Math.hypot(a[1], a[2], a[3]));
      }
      if (!(moved > 0.05)) bad.push({ what: 'the stomp moves the hair', moved });
      const still = { id: 's', dur: 1, body: { crouch: [[0, 0.2], [1, 0.2]] } }, R = runOf(still); R.bodyT = 0.6; const P = newParams(); _evalBody(R, P, R.who);
      if (Math.hypot(P.hair.x, P.hair.y, P.hair.z) > 1e-9) bad.push({ what: 'a still head, still hair', h: P.hair });
      if (calls) bad.push({ what: 'Math.random', calls });
      return { ok: !bad.length, bad, maxFt: +moved.toFixed(3) };
    } finally { Math.random = rnd; }
  },
};
