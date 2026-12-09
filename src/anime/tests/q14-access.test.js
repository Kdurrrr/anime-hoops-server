// Request 14 s.32 (accessibility and visual comfort): reduced distortion, effects and music volume. Headless:
//   node tools/anime-test.mjs q14-access
//
//   settings     the three new settings exist with neutral defaults (distortion on, both volumes full) and are saved
//   distortion   reduced distortion: no distortion canvases (distortN 0 at every quality), the dunk's optical ripple
//                off (dunkQ().distort), the digital fragment's chromatic split not drawn; the budget tables untouched
//   music        the musical recipes are on the music bus (markMusic / defineSfx { music }), the hits are not
import { Q, setFx, distortN, dunkQ, BUDGETS, QUALITIES } from '../fx/quality.js';
import { digital } from '../fx/prim2d.js';
import { defineSfx, markMusic, isMusic } from '../fx/sfx.js';

const KEYS = ['quality', 'reducedDistort', 'fxVolume', 'musicVolume'];
const keep = () => Object.fromEntries(KEYS.map((k) => [k, Q[k]]));
function ctx() {
  const log = [];
  return { log, globalAlpha: 1, set fillStyle(v) { log.push(v); }, fillRect() { log.push('r'); } };
}

export const tests = {
  settings() {
    const was = keep();
    try {
      const fresh = { reducedDistort: Q.reducedDistort, fxVolume: Q.fxVolume, musicVolume: Q.musicVolume };
      setFx({ fxVolume: 0.3, musicVolume: 0.6 });
      const ok = 'reducedDistort' in Q && 'fxVolume' in Q && 'musicVolume' in Q && Q.fxVolume === 0.3 && Q.musicVolume === 0.6;
      return { ok, fresh };
    } finally { setFx(was); }
  },
  distortion() {
    const was = keep();
    try {
      const on = {}, off = {};
      for (const q of QUALITIES) { setFx({ quality: q, reducedDistort: false }); on[q] = distortN(); setFx({ reducedDistort: true }); off[q] = distortN(); }
      setFx({ quality: 'high', reducedDistort: false }); const dOn = dunkQ().distort;
      setFx({ reducedDistort: true }); const dOff = dunkQ().distort;
      const cols = ['#ffffff', '#ff0044', '#00ccff'];
      setFx({ reducedDistort: false }); const a = ctx(); digital(a, 10, 10, 6, 4, 0.1, 3, cols, 1);
      setFx({ reducedDistort: true }); const b = ctx(); digital(b, 10, 10, 6, 4, 0.1, 3, cols, 1);
      const split = (c) => c.log.includes('#ff0044') && c.log.includes('#00ccff');
      const tables = BUDGETS.high.distort > 0 && BUDGETS.medium.distort > 0;
      const ok = on.high > 0 && Object.values(off).every((n) => n === 0) && dOn === true && dOff === false && split(a) && !split(b) && tables;
      return { ok, on, off, dunk: { on: dOn, off: dOff }, split: { on: split(a), off: split(b) } };
    } finally { setFx(was); }
  },
  music() {
    defineSfx('q14test.pad', () => 0.1, { music: true });
    defineSfx('q14test.hit', () => 0.1);
    markMusic('q14test.marked');
    const ok = isMusic('popstar.groove') && isMusic('popstar.chord') && isMusic('q14test.pad') && isMusic('q14test.marked')
      && !isMusic('q14test.hit') && !isMusic('tatlis.beat') && !isMusic('emperor.heartbeat') && !isMusic('impact');
    return { ok };
  },
};
