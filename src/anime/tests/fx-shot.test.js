// fx-shot (the made-shot wave's presentation: src/anime/fx/shot), headless: `node tools/anime-test.mjs fx-shot`.
// One record per event id, it ages out, every class x Style draws on a stub canvas with no throw and no
// Math.random (the event's seed decides everything), nothing is drawn at quality 0, and the draw is whole pixels
// only (fillRect: no curves, no gradients).
import { installShotFx, SHOT_FX } from '../fx/shot/index.js';
import { Q, setFx } from '../fx/quality.js';

function mockCtx() {
  const calls = { fillRect: 0, other: 0, frac: 0 };
  const bad = () => { calls.other++; };
  const c = {
    calls, globalAlpha: 1, fillStyle: '#000', globalCompositeOperation: 'source-over', canvas: { width: 480, height: 270 },
    fillRect(x, y, w, h) { calls.fillRect++; if (x !== Math.round(x) || y !== Math.round(y) || w !== Math.round(w) || h !== Math.round(h)) calls.frac++; },
    setTransform() {}, save() {}, restore() {}, getContext() { return c; }, createPattern() { return {}; },
    arc: bad, ellipse: bad, stroke: bad, fill: bad, bezierCurveTo: bad, quadraticCurveTo: bad, lineTo: bad, createLinearGradient: bad, createRadialGradient: bad, fillText: bad,
  };
  return c;
}
const athlete = (name, x, y) => ({ name, pos: { x, y }, vel: { x: 0, y: 0 }, z: 0, J: {} });
function rig() {
  const me = athlete('me', 40, 25);
  const anime = { player: me, cam: { x: 0, y: 0 }, W: 480, H: 270, t: 10, hoops: [{ x: 5, y: 25, dir: 1 }], world: { athletes: [me] } };
  return { anime, me, shot: installShotFx(anime, { noHooks: true, now: () => anime.t }) };
}
function withEnv(fn) {
  const doc = globalThis.document, rnd = Math.random, perf = globalThis.performance;
  let randCalls = 0;
  globalThis.document = { createElement: () => mockCtx() };
  Math.random = () => { randCalls++; return rnd(); };
  try { return fn(() => randCalls); } finally { globalThis.document = doc; Math.random = rnd; globalThis.performance = perf; }
}
const STYLES = ['neutral', 'jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom'];

export const tests = {
  dedupeAndLife() {
    return withEnv(() => {
      const { shot } = rig();
      const ev = shot.test({ cls: 'three', style: 'flash', seed: 5, id: 'a' });
      shot.ingest(ev); shot.ingest({ ...ev });
      const one = shot.recs.length, deduped = shot.stats.deduped;
      for (let i = 0; i < 60 * 3; i++) shot.update(1 / 60, 1 / 60);
      const ok = one === 1 && deduped === 2 && shot.recs.length === 0;
      return { ok, one, deduped, left: shot.recs.length };
    });
  },
  everyClassAndStyleDraws() {
    return withEnv((rand) => {
      const { shot } = rig();
      let n = 0, fills = 0, other = 0, frac = 0, thrown = 0;
      for (const cls of Object.keys(SHOT_FX)) for (const style of STYLES) {
        shot.clear();
        shot.test({ cls, style, seed: 77 + n, id: `t${n++}` });
        const r0 = rand();
        for (let f = 0; f < 70; f++) {
          const c = mockCtx();
          try { shot.update(1 / 60, 1 / 60); shot.drawGround(c); shot.drawAir(c); shot.post(c, 480, 270); } catch (e) { thrown++; }
          fills += c.calls.fillRect; other += c.calls.other; frac += c.calls.frac;
        }
        if (rand() !== r0) thrown += 1000;                  // (a Math.random in the update or the draw)
      }
      const ok = thrown === 0 && other === 0 && frac === 0 && fills > 1000;
      return { ok, cases: n, fills, other, frac, thrown };
    });
  },
  sameSeedSameDraw() {
    return withEnv(() => {
      const count = () => {
        const { shot } = rig();
        shot.test({ cls: 'deep', style: 'lock', seed: 1234, id: 'x' });
        let s = 0;
        for (let f = 0; f < 40; f++) { const c = mockCtx(); shot.update(1 / 60, 1 / 60); shot.drawGround(c); shot.drawAir(c); s = (s * 31 + c.calls.fillRect) >>> 0; }
        return s;
      };
      const a = count(), b = count();
      return { ok: a === b && a > 0, a, b };
    });
  },
  qualityZeroDrawsNothing() {
    return withEnv(() => {
      const was = Q.dunkFx;
      setFx({ dunkFx: 0 });
      try {
        const { shot } = rig();
        shot.test({ cls: 'three', style: 'flash', seed: 5, id: 'q' });
        const c = mockCtx();
        shot.update(1 / 60, 1 / 60); shot.drawGround(c); shot.drawAir(c); shot.post(c, 480, 270);
        return { ok: c.calls.fillRect === 0, fills: c.calls.fillRect };
      } finally { setFx({ dunkFx: was }); }
    });
  },
};
