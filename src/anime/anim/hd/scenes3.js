// anim/hd/scenes3.js - the volume III Awakenings as pixel-art cutscenes (Agent 09, directive 10 s.6.5, s.7.5, s.8.5,
// s.9.5; docs/anime/anim.md s.13.6). One scene per Awakening; the scene's name is the timeline's name, the Awakening's
// `cine` id and the room's AWAKEN_HOLD key (templates3.js AWAKEN3), so the picture and the room's hold are one span.
//
//   ace.bestOfTheBest     THE BEST OF THE BEST: quiet; a shadow beside him; the dribbles; the frame compresses; blue
//   star.brightestStar    THE BRIGHTEST STAR: the inferno; the sky opens (a dithered veil: the court shows through
//                         every frame, even the impact); the meteor
//   gold.differentLevel   ON A DIFFERENT LEVEL: black and gold geometry (straight lines, squares, diamonds; nothing
//                         Emperor's: no red, no filigree, no kneeling court); the stillness; the strike
//   thief.usurpation      USURPATION: the darkest; fragments in the other Styles' colours pulled inward into him
//
// The art rules: pixel art only (the buffer, then the pixel pass); lines, particles, rings, flashes; the player is his
// own body seen from behind or as a flat silhouette (hero.js `sil`, no eye mode: no face is drawn); an "eye" is a thin
// light streak (glint). Every random is a seeded prng: the same frame draws the same pixels.
import { registerScene } from './render.js';
import { clamp, lerp, ease, keep, veil, darker, lighter, mixHex } from './core.js';
import * as S from './stage.js';
import * as K from './kit.js';
import { heroC as hero, heroPose as hp } from './hero.js';
import { prng } from '../../fx/prng.js';
import { AWAKEN3, PAL3, CARDS3 } from '../templates3.js';

const TAU = Math.PI * 2;
const full = (R) => R.kind === 'cine' || !!R.hold;
const lookOf = (R) => ({ number: 0, ...(R.look() || {}) });
const CAM = { full: { x: 0, y: -50, z: 2.2 }, mid: { x: 0, y: -70, z: 3.0 }, low: { x: 0, y: -40, z: 2.6 } };
const cm = (base, o = {}) => ({ ...base, ...o });
const push = (base, u, k = 0.12) => ({ ...base, z: base.z * (1 + k * ease.outCubic(clamp(u, 0, 1))) });
// the phase starts of an Awakening on this view's clock (the authored lengths scaled to the view's own length)
function cutsOf(R, id) {
  const A = AWAKEN3[id], k = (R.dur || A.hold) / A.hold, out = [];
  let t = 0;
  for (const [, d] of A.phases) { out.push(t); t += d * k; }
  return out;
}
// the title: the def's titleCard text, slammed in the pixel font
function title(R, col, edge, y = 0.8) {
  const s = R.all('titleCard')[0] || R.all('title')[0];
  if (!s || R.t < s.at) return;
  keep(col, edge, '#ffffff');
  S.pixTitle(R.g, R.W, R.H, s.text, { t: R.t - s.at, col, edge, hi: '#ffffff', rm: R.fx.rm, y, dur: s.dur });
}
// the light-streak "eye": a 1-2 px horizontal line that opens and closes with a hard 4-point spark (never an eye)
function streak(g, x, y, len, col, u) {
  const L = Math.round(len * Math.sin(clamp(u, 0, 1) * Math.PI));
  if (L < 1) return;
  keep(col, '#ffffff');
  g.fillStyle = col; g.fillRect(Math.round(x - L), Math.round(y), L * 2, 1);
  g.fillStyle = '#ffffff'; g.fillRect(Math.round(x - L * 0.4), Math.round(y) - 1, Math.round(L * 0.8), 1);
  S.star4(g, x, y, Math.max(2, L * 0.18), '#ffffff', 1);
}
// the court again: the last phase fades the art off (a dithered veil going thinner), the title over it
function giveBack(R, lt, len, col) {
  const a = clamp(1 - lt / Math.max(0.05, len * 0.8), 0, 1);
  veil(R.g, 0, 0, R.W, R.H, col, 0.55 * a);
}
const shakeCam = (R, c, amp) => S.shake(c, R.t, R.fx.shake === false ? 0 : amp, R.fx.rm);
// a pixel ring (an ellipse outline of whole pixels)
function ring(g, cx, cy, r, col, ky = 0.55, w = 1) {
  if (r < 1) return;
  keep(col); g.fillStyle = col;
  const n = Math.max(16, Math.round(r * 3));
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * ky), w, w); }
}

// ================================================================ ACE: THE BEST OF THE BEST
// quiet (a navy room, his back, a single cold streak) -> shadow (an indigo double beside him, one beat late) ->
// dribbles (three crossovers left-right, blue afterimages) -> compress (the frame closes in, lines rush to him) ->
// burst (the impact frame, blue rings blowing out) -> return
{
  const P = PAL3.ace, id = 'ace';
  registerScene(AWAKEN3.ace.cine, { keep: [], draw(R) {
    const { g, W, H, t } = R, L = lookOf(R), c = cutsOf(R, id);
    keep(P.cobalt, P.blue, P.cyan, P.navy, P.indigo, P.core);
    if (!full(R)) { title(R, P.cyan, P.cobalt); return; }
    S.cut(t, [
      [c[0], (lt, len) => {
        g.fillStyle = P.navy; g.fillRect(0, 0, W, H);
        veil(g, 0, H * 0.62, W, H * 0.38, P.indigo, 0.5);
        K.F(R, push(CAM.mid, lt / len, 0.1), L, hp('stand', { view: 'back' }), { sil: darker(P.navy, 0.4), rim: P.blue });
        streak(g, W * 0.5, H * 0.3, 40, P.core, lt / len);
      }],
      [c[1], (lt, len) => {
        g.fillStyle = P.navy; g.fillRect(0, 0, W, H);
        K.speedDir(g, W, H, 0, t, darker(P.indigo, 0.2), { n: 14, w: 1, len: 0.3 });
        const lag = clamp(lt / len, 0, 1);
        K.F(R, CAM.mid, L, hp('guard', { view: 'back3q' }), { sil: P.indigo, x: -34 * lag, y: 0, rim: P.cobalt });
        K.F(R, CAM.mid, L, hp('guard', { view: 'back3q' }), { sil: darker(P.navy, 0.5), rim: P.cyan, x: 0 });
      }],
      [c[2], (lt, len) => {
        g.fillStyle = P.navy; g.fillRect(0, 0, W, H);
        K.speedDir(g, W, H, 0, t, P.indigo, { n: 22, w: 2, len: 0.45 });
        const beat = Math.floor((lt / len) * 3), u = ((lt / len) * 3) % 1, side = beat % 2 ? 1 : -1;
        const x = lerp(-side * 22, side * 22, ease.inOutCubic(u));
        for (const k of [0.66, 0.33]) K.F(R, CAM.mid, L, hp('dribble', { view: 'back3q' }), { sil: mixHex(P.cobalt, P.navy, k), x: lerp(-side * 22, side * 22, ease.inOutCubic(Math.max(0, u - k * 0.35))) });
        K.F(R, CAM.mid, L, hp('dribble', { view: 'back3q' }), { sil: darker(P.navy, 0.5), rim: P.blue, x });
        S.withCam(g, W, H, CAM.mid, () => S.ball(g, lerp(side * 14, -side * 14, u) + x * 0.6, -14 + Math.abs(Math.sin(u * Math.PI)) * 12, 4.2, t * 9));
        if (u < 0.15) veil(g, 0, 0, W, H, P.cyan, 0.25);
      }],
      [c[3], (lt, len) => {
        const u = clamp(lt / len, 0, 1);
        g.fillStyle = darker(P.navy, 0.35 + 0.4 * u); g.fillRect(0, 0, W, H);
        K.speedRad(g, W, H, W / 2, H * 0.45, t, P.cobalt, { n: 30 + Math.round(30 * u), inner: 0.32 - 0.18 * u, w: 2, seed: 3 });
        K.F(R, shakeCam(R, cm(CAM.low, { z: 2.6 + 1.2 * ease.inCubic(u) }), 1.5 * u), L, hp('crouch', { view: 'back' }), { sil: '#000000', rim: P.cyan });
        streak(g, W * 0.5, H * 0.24, 70, P.core, 0.5);
        const band = Math.round(H * 0.38 * u);           // the frame closing: black bars squeeze in
        g.fillStyle = '#000000'; g.fillRect(0, 0, W, band * 0.5); g.fillRect(0, H - band * 0.5, W, band * 0.5);
      }],
      [c[4], (lt, len) => {
        if (lt < 0.13) { K.impact(R, lt, (col) => K.F(R, CAM.mid, L, hp('power', { view: 'back' }), { sil: col }), { col: P.cobalt }); return; }
        const u = clamp((lt - 0.13) / (len - 0.13), 0, 1);
        g.fillStyle = P.cobalt; g.fillRect(0, 0, W, H);
        K.speedRad(g, W, H, W / 2, H * 0.5, t, P.cyan, { n: 50, inner: 0.1, w: 3, seed: 8 });
        for (let i = 0; i < 4; i++) ring(g, W / 2, H * 0.55, (u * 1.4 + i * 0.22) * W * 0.45, i % 2 ? P.core : P.cyan, 0.5, 2);
        K.F(R, shakeCam(R, cm(CAM.mid, { y: -66 }), 2 * (1 - u)), L, hp('spread', { view: 'back' }), { sil: P.navy, rim: P.core });
        title(R, P.cyan, P.navy);
      }],
      [c[5], (lt, len) => { giveBack(R, lt, len, P.cobalt); title(R, P.cyan, P.navy); }],
    ], R.dur);
  } });
}

// ================================================================ STAR: THE BRIGHTEST STAR
// quiet (a maroon veil over the court, his back) -> inferno (flames rise along the bottom) -> celestial (the cosmos
// over the court: a dithered veil at most 85%, stars, a red-gold horizon) -> prepare (he crouches, the flames pull in)
// -> impact (the meteor: a hot streak from the sky to him, a white veil, rings) -> return
{
  const P = PAL3.star, id = 'star', MAXV = 0.85;
  const cosmos = (R, a) => {
    const { g, W, H, t } = R;
    veil(g, 0, 0, W, H, P.space, Math.min(MAXV, a));
    veil(g, 0, H * 0.7, W, H * 0.3, P.maroon, Math.min(MAXV, a * 0.8));
    S.glints(g, W, H * 0.7, t, 41, { n: 26, col: P.core, size: 5, rate: 0.8 });
    S.glints(g, W, H * 0.6, t, 43, { n: 8, col: P.gold, size: 9, rate: 0.5 });
  };
  registerScene(AWAKEN3.star.cine, { keep: [], draw(R) {
    const { g, W, H, t } = R, L = lookOf(R), c = cutsOf(R, id);
    keep(P.red, P.orange, P.gold, P.core, P.maroon, P.space);
    if (!full(R)) { title(R, P.gold, P.maroon); return; }
    S.cut(t, [
      [c[0], (lt, len) => {
        veil(g, 0, 0, W, H, P.maroon, 0.45 + 0.2 * (lt / len));
        K.F(R, push(CAM.mid, lt / len, 0.08), L, hp('stand', { view: 'back' }), { rim: P.orange });
        streak(g, W * 0.5, H * 0.3, 34, P.gold, lt / len);
      }],
      [c[1], (lt, len) => {
        const u = clamp(lt / len, 0, 1);
        veil(g, 0, 0, W, H, P.maroon, 0.65);
        S.flame(g, W * 0.5, H + 4, W * 1.1, H * (0.25 + 0.45 * ease.outCubic(u)), t, P.red, P.gold, 7, 14);
        K.F(R, CAM.mid, L, hp('power', { view: 'back3q' }), { sil: darker(P.maroon, 0.5), rim: P.orange });
      }],
      [c[2], (lt, len) => {
        const u = clamp(lt / len, 0, 1);
        cosmos(R, 0.5 + 0.35 * u);
        S.flame(g, W * 0.5, H + 4, W * 1.1, H * 0.3, t, P.red, P.gold, 7, 14);
        K.F(R, cm(CAM.full, { y: -56 }), L, hp('spread', { view: 'back' }), { sil: darker(P.space, 0.3), rim: P.gold });
        S.star4(g, W * 0.5, H * 0.16, 10 + 6 * Math.sin(t * 6), P.core, 1);
      }],
      [c[3], (lt, len) => {
        const u = clamp(lt / len, 0, 1);
        cosmos(R, MAXV);
        K.speedRad(g, W, H, W / 2, H * 0.55, t, P.orange, { n: 24 + Math.round(24 * u), inner: 0.36 - 0.2 * u, w: 2, seed: 5 });
        K.F(R, shakeCam(R, CAM.low, u), L, hp('crouch', { view: 'back' }), { sil: '#000000', rim: P.red });
        streak(g, W * 0.5, H * 0.22, 60, P.core, 0.5);
      }],
      [c[4], (lt, len) => {
        const u = clamp(lt / len, 0, 1), fall = ease.inCubic(clamp(lt / 0.16, 0, 1));
        cosmos(R, MAXV * (1 - u * 0.5));
        // the meteor: a thick hot streak from the top corner down to him; a white veil (never opaque) when it lands
        const x0 = W * 0.95, y0 = -10, x1 = W * 0.5, y1 = H * 0.55, x = lerp(x0, x1, fall), y = lerp(y0, y1, fall);
        g.lineCap = 'butt';
        for (const [w, col] of [[14, P.red], [9, P.orange], [4, P.gold], [2, P.core]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(lerp(x0, x, 0.2) + 30, y0 - 20); g.lineTo(x, y); g.stroke(); }
        if (fall >= 1) {
          veil(g, 0, 0, W, H, '#ffffff', R.fx.rf ? 0.3 : MAXV * clamp(1 - (lt - 0.16) / 0.12, 0, 1));
          for (let i = 0; i < 3; i++) ring(g, x1, y1, ((lt - 0.16) * 3 + i * 0.25) * W * 0.4, i ? P.orange : P.core, 0.45, 2);
          K.F(R, shakeCam(R, CAM.mid, 2 * (1 - u)), L, hp('power', { view: 'back' }), { sil: P.maroon, rim: P.gold });
        }
        title(R, P.gold, P.maroon);
      }],
      [c[5], (lt, len) => { giveBack(R, lt, len, P.space); title(R, P.gold, P.maroon); }],
    ], R.dur);
  } });
}

// ================================================================ GOLD: ON A DIFFERENT LEVEL
// dark (black, his back, a gold rim) -> lines (straight gold rules draw across the frame) -> dribbles (gold ribbons
// trail the ball: crossover, between the legs, spin) -> still (everything stops: one streak, nested diamonds) ->
// impact (black-gold impact frame, square rings) -> return. Black and gold only: no red, no filigree.
{
  const P = PAL3.gold, id = 'gold';
  const rules = (g, W, H, u, col) => {
    const R = prng(71);
    g.fillStyle = col;
    for (let i = 0; i < 9; i++) {
      const horiz = i % 2 === 0, at = R(), from = R() < 0.5, len = clamp(u * 1.6 - i * 0.08, 0, 1);
      if (horiz) { const y = Math.round(H * (0.1 + at * 0.8)), w = Math.round(W * len); g.fillRect(from ? 0 : W - w, y, w, 1); }
      else { const x = Math.round(W * (0.1 + at * 0.8)), h = Math.round(H * len); g.fillRect(x, from ? 0 : H - h, 1, h); }
    }
  };
  const diamond = (g, cx, cy, r, col) => { keep(col); g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath(); g.stroke(); };
  registerScene(AWAKEN3.gold.cine, { keep: [], draw(R) {
    const { g, W, H, t } = R, L = lookOf(R), c = cutsOf(R, id);
    keep(P.gold, P.yellow, P.cream, P.bronze, P.black, P.amber);
    if (!full(R)) { title(R, P.yellow, P.black); return; }
    S.cut(t, [
      [c[0], (lt, len) => {
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        K.F(R, push(CAM.mid, lt / len, 0.06), L, hp('stand', { view: 'back' }), { sil: '#000000', rim: P.gold });
      }],
      [c[1], (lt, len) => {
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        rules(g, W, H, lt / len, P.bronze); rules(g, W, H, (lt / len) * 0.8, P.gold);
        K.F(R, CAM.mid, L, hp('cross', { view: 'back' }), { sil: '#000000', rim: P.yellow });
      }],
      [c[2], (lt, len) => {
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        rules(g, W, H, 1, P.bronze);
        const u = clamp(lt / len, 0, 1), beat = Math.min(2, Math.floor(u * 3)), v = (u * 3) % 1;
        // the ribbon: the ball's last positions as a gold band (a stepped polyline, three widths)
        const bx = (s) => (beat === 2 ? Math.cos(s * TAU) * 22 : lerp(-20, 20, beat ? 1 - s : s)), by = (s) => -16 + Math.abs(Math.sin(s * Math.PI)) * 12 + (beat === 1 ? 6 : 0);
        S.withCam(g, W, H, CAM.mid, () => {
          for (const [w, col] of [[5, P.bronze], [3, P.gold], [1, P.cream]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let k = 0; k <= 10; k++) { const s = clamp(v - 0.5 + k * 0.05, 0, 1); k ? g.lineTo(bx(s), by(s)) : g.moveTo(bx(s), by(s)); } g.stroke(); }
        });
        K.F(R, CAM.mid, L, hp(beat === 2 ? 'guard' : 'dribble', { view: 'back3q', yaw: beat === 2 ? Math.PI - 0.62 + v * TAU * 0.25 : undefined }), { sil: '#000000', rim: P.gold });
        S.withCam(g, W, H, CAM.mid, () => S.ball(g, bx(v), by(v), 4.2, t * 9));
      }],
      [c[3], (lt, len) => {
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        const u = clamp(lt / len, 0, 1);
        for (let i = 0; i < 5; i++) diamond(g, W / 2, H * 0.42, 18 + i * 22 + u * 6, i % 2 ? P.bronze : P.gold);
        K.F(R, CAM.mid, L, hp('stand', { view: 'back' }), { sil: '#000000', rim: P.cream });
        streak(g, W * 0.5, H * 0.29, 64, P.yellow, 0.5);
      }],
      [c[4], (lt, len) => {
        if (lt < 0.13) { K.impact(R, lt, (col) => K.F(R, CAM.mid, L, hp('point', { view: 'back3q' }), { sil: col }), { col: P.gold }); return; }
        const u = clamp((lt - 0.13) / (len - 0.13), 0, 1);
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        K.speedRad(g, W, H, W / 2, H * 0.45, t, P.bronze, { n: 40, inner: 0.15, w: 2, seed: 12 });
        g.lineWidth = 2;
        for (let i = 0; i < 4; i++) { const r = (u * 1.3 + i * 0.25) * W * 0.4; g.strokeStyle = i % 2 ? P.amber : P.yellow; g.strokeRect(Math.round(W / 2 - r), Math.round(H * 0.45 - r * 0.55), Math.round(r * 2), Math.round(r * 1.1)); }
        K.F(R, shakeCam(R, CAM.mid, 2 * (1 - u)), L, hp('cross', { view: 'back' }), { sil: '#000000', rim: P.yellow });
        title(R, P.yellow, P.black);
      }],
      [c[5], (lt, len) => { giveBack(R, lt, len, P.black); title(R, P.yellow, P.black); }],
    ], R.dur);
  } });
}

// ================================================================ THIEF: USURPATION
// hush (black; one pale streak) -> symbols (fragments in the OTHER Styles' colours drift at the edges) -> fracture
// (pale cracks across the frame; the fragments start to fall inward) -> collapse (they are pulled into him and turn
// violet) -> impact (the darkest impact frame: violet and burgundy) -> return
{
  const P = PAL3.thief, id = 'thief';
  // the other Styles' colours (vol I-III): what he takes
  const OTHERS = ['#22e978', '#f2c24a', '#9a50ff', '#54d8f1', '#ff2a6a', '#dc153a', '#ffd34e', '#2bd4c4', PAL3.ace.blue, PAL3.star.red, PAL3.gold.gold];
  const frags = (R, pull, n = 46) => {
    const { g, W, H, t } = R, Rn = prng(97), cx = W / 2, cy = H * 0.46;
    for (let i = 0; i < n; i++) {
      const a = Rn() * TAU + t * (0.15 + Rn() * 0.2) * (i % 2 ? 1 : -1), r0 = Math.hypot(W, H) * (0.32 + Rn() * 0.25), s = 3 + Rn() * 6;
      const k = clamp(pull * (0.8 + Rn() * 0.5), 0, 1), r = r0 * (1 - ease.inCubic(k)), col = k > 0.85 ? P.violet : OTHERS[i % OTHERS.length];
      if (r < 6) continue;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.7, rot = a + t * 3;
      keep(col); g.fillStyle = col;
      g.beginPath(); g.moveTo(x + Math.cos(rot) * s, y + Math.sin(rot) * s); g.lineTo(x + Math.cos(rot + 2.4) * s * 0.7, y + Math.sin(rot + 2.4) * s * 0.7); g.lineTo(x + Math.cos(rot + 4.1) * s * 0.5, y + Math.sin(rot + 4.1) * s * 0.5); g.closePath(); g.fill();
      if (k > 0.3) { g.fillStyle = darker(col, 0.5); g.fillRect(Math.round(x + (cx - x) * 0.08), Math.round(y + (cy - y) * 0.08), 1, 1); }
    }
  };
  const cracks = (g, W, H, u, col) => {
    const R = prng(13);
    keep(col); g.strokeStyle = col; g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      let x = W / 2 + (R() - 0.5) * 40, y = H * 0.46 + (R() - 0.5) * 30; const a = R() * TAU, steps = Math.round(8 * u);
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < steps; s++) { x += Math.cos(a + (R() - 0.5) * 1.2) * 22; y += Math.sin(a + (R() - 0.5) * 1.2) * 14; g.lineTo(x, y); }
      g.stroke();
    }
  };
  registerScene(AWAKEN3.thief.cine, { keep: [], draw(R) {
    const { g, W, H, t } = R, L = lookOf(R), c = cutsOf(R, id);
    keep(P.black, P.burgundy, P.crimson, P.violet, P.pale);
    if (!full(R)) { title(R, P.pale, P.violet); return; }
    S.cut(t, [
      [c[0], (lt, len) => {
        g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
        streak(g, W * 0.5, H * 0.3, 26, P.pale, lt / len);
      }],
      [c[1], (lt, len) => {
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        frags(R, 0.05 * (lt / len));
        K.F(R, push(CAM.mid, lt / len, 0.05), L, hp('stand', { view: 'back' }), { sil: '#000000', rim: P.burgundy });
      }],
      [c[2], (lt, len) => {
        const u = clamp(lt / len, 0, 1);
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        cracks(g, W, H, u, P.pale);
        frags(R, 0.1 + 0.35 * u);
        K.F(R, CAM.mid, L, hp('loom', { view: 'back' }), { sil: '#000000', rim: P.crimson });
      }],
      [c[3], (lt, len) => {
        const u = clamp(lt / len, 0, 1);
        g.fillStyle = '#000000'; g.fillRect(0, 0, W, H);
        K.speedRad(g, W, H, W / 2, H * 0.46, t, P.burgundy, { n: 36, inner: 0.3 - 0.2 * u, w: 2, seed: 21 });
        frags(R, 0.45 + 0.55 * u);
        K.F(R, shakeCam(R, CAM.mid, u), L, hp('power', { view: 'back' }), { sil: '#000000', rim: P.violet });
        streak(g, W * 0.5, H * 0.29, 48, P.pale, 0.5);
      }],
      [c[4], (lt, len) => {
        if (lt < 0.13) { K.impact(R, lt, (col) => K.F(R, CAM.mid, L, hp('spread', { view: 'back' }), { sil: col }), { col: P.violet }); return; }
        const u = clamp((lt - 0.13) / (len - 0.13), 0, 1);
        g.fillStyle = P.black; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 4; i++) ring(g, W / 2, H * 0.5, (u * 1.4 + i * 0.22) * W * 0.42, i % 2 ? P.crimson : P.violet, 0.5, 2);
        K.F(R, shakeCam(R, CAM.mid, 2 * (1 - u)), L, hp('spread', { view: 'back' }), { sil: '#000000', rim: P.violet });
        title(R, P.pale, P.violet);
      }],
      [c[5], (lt, len) => { giveBack(R, lt, len, P.black); title(R, P.pale, P.violet); }],
    ], R.dur);
  } });
}

export const SCENE_NAMES3 = Object.freeze(Object.values(AWAKEN3).map((a) => a.cine));
export { CARDS3 };
