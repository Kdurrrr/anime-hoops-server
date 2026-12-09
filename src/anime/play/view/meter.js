// play/view/meter.js - the green shot meter over your own player (the user's request 2026-12-06): the street game's
// 2K26-style horn (render/player-fx.js meterCanvas) beside you while a held shot rises. It fills at a steady speed from
// the K press to the automatic release at the top; the green block sits just under the top. Let go of K inside it:
// EXCELLENT, the horn glows green and the shot's miss chance is halved (play/shoot.js, shoot.greenMeter.*). Early /
// late / held through: the grade in gold or red, and your own odds. A tap is a pump fake: no meter.
// Presentation only: it reads play.rec(p).shotMeter (sim state, decided from the replicated K timing) and never writes.
//
//   const mv = createMeterView(play, anime)    mv.draw(ctx)   (the air layer, camera transform on)
import { meterCanvas } from '../../../render/player-fx.js';
import { pixelText } from '../../../render/pixelfont.js';

const SHOW = 0.85;                                   // s the result stays up after the release (sim time)
const STATE = { excellent: 'green', slightlyEarly: 'slight', slightlyLate: 'slight', veryEarly: 'very', veryLate: 'very' };
const PAL = { green: ['#c8ffd8', '#3fe07a'], slight: ['#fff0c0', '#ffc94a'], very: ['#ffd0d4', '#ff5f6b'] };

export function createMeterView(play, anime) {
  let key = '', cv = null, tKey = '', tCv = null;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  function draw(ctx) {
    const p = anime.player, M = p?.play?.shotMeter;
    if (!M || !anime.engine?.ballScreen) return;
    const now = play.now(), R = M.res;
    if (R && now - R.t > SHOW) return;
    const fill = R ? 1 : clamp01((now - M.t0) / M.T);
    const lo = (M.center - M.win - M.t0) / M.T, hi = (M.center + M.win - M.t0) / M.T, target = (M.center - M.t0) / M.T;
    const band = M.win > 0 ? [clamp01(lo), clamp01(hi)] : null;
    const state = R ? STATE[R.grade] || 'very' : 'live';
    const glow = R?.green ? Math.max(0, 1 - (now - R.t) / 0.7) * (0.75 + 0.25 * Math.cos((now - R.t) * 22)) : 0;
    const q = (v) => (v == null ? '-' : Math.round(v * 96));
    const k = `${q(fill)}|${band ? q(band[0]) + ',' + q(band[1]) : '-'}|${state}|${R ? q(R.rel) : '-'}|${Math.round(glow * 8)}|${q(target)}`;
    if (k !== key) { key = k; cv = meterCanvas(fill, band, state, R ? R.rel : null, glow, target); }
    // beside you, its foot at your knees (to the right, clear of the arms), as on the street
    const at = anime.engine.ballScreen({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 1.0 });
    const x = Math.round(at.x + 14), y = Math.round(at.y - cv.height);
    ctx.drawImage(cv, x, y);
    if (R) {
      const tk = `${R.text}|${state}`;
      if (tk !== tKey) { tKey = tk; tCv = pixelText(R.text, PAL[state] || PAL.very); }
      ctx.drawImage(tCv, Math.round(x + cv.width / 2 - tCv.width / 2), y - tCv.height - 1);
    }
  }
  return { draw };
}
