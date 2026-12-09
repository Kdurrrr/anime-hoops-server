// anim/cine.js - the cinematic timeline player (Agent 09): Awakenings and other cutscenes as a timeline of shots.
//
//   const c = playCine({ name, who, dur, freeze: 0, skippable: true, shots: [ { at, dur, type, ...params } ], onEnd })
//   c.skip() / c.stop() / c.t / c.playing / c.seek(t) / c.paused (dev)        cinePlaying() -> the running one or null
//
// It runs on REAL time (it plays while the sim is frozen), freezes or slows the sim through hooks.freeze (`freeze`:
// the sim speed for the whole cinematic, default 0; `freeze`/`slow` shots override it in their window), and is
// skippable by any ability key (C V B T G), Space or Enter (Escape skips and passes through). Whatever happens -
// the end, a skip, an error, the page losing focus, a new game, another cinematic - it cleans up: the sim speed
// back to 1, letterbox, punch-in and camera focus released, the poses it started eased out, onEnd({ skipped,
// error, why }) called exactly once. Keys pressed during a cinematic never reach the game - but the ability keys'
// presses do (after their skip), so each is answered (request 14 s.17; onKeyCapture).
//
// Shot types (t, u below: seconds and 0..1 into the shot):
//   freeze {k}  slow {k}                 the sim speed inside the window (0 = frozen)
//   letterbox {size: 0.12, ease: 0.18}   black bars in and out
//   dim {alpha: 0.55, col, around, r, ease}   darken; around = an athlete keeps a lit circle of r px
//   mono {manga, crack, ease}            the frame goes monochrome (composite 'saturation'); manga: inked contrast and
//                                        a panel border; crack: glass-crack lines
//   flood {col, mode: 'tint'|'solid', alpha, ease}   the screen takes one colour (tint keeps the picture)
//   black {flicker}                      black frames (flicker n: on/off n times)
//   flash {col}                          a solid impact frame (reduced flash: a 35% veil instead)
//   focus {on, weight, ease, cut, release}    camera focus (camera.js), released at the shot end unless release:false
//   punch {on}                           the integer 2x close-up for the shot
//   impulse {dx, dy}   whip {dir, px}    camera kicks (skipped under reduced motion / shake off)
//   panel {kind, who, rect:[x,y,w,h] (fractions of W,H), slide:'left'|'right'|'up', frame, tint:[a,b], ...}
//                                        a portrait close-up (portrait.js: face | eye | silhouette | hands)
//   subtitle {text, pal, cps: 40}        a line at the bottom, typed on
//   title {text, pal, scale: 3, y: 0.42, slam: true}   a title card word
//   silhouettes {bg, who: 'all'|[athletes], eyes, lines}   everyone as black shapes against a colour, eyes glowing
//   speedlines {col, center: athlete | {x,y} screen fractions, n, inner}
//   pose {who, name, dur, opts}          a pose (pose.js) on real time, eased out at the end of the cinematic
//   react {who, fn: 'stumble'|'flinch'|..., opts}
//   call {fn(c)}                         a callback at the shot's start
//   draw {draw(ctx, W, H, t, u, shot, c), layer: 'world'|'top'|'air'}   a Style's own shot (slot reels,
//                                        constellations, hex walls, lightning). 'air': ctx in CAMERA transform
//                                        and the signature is draw(ctx, cam, t, u, shot, c).
// Layers: 'air' (in the world, camera transform) -> 'world' (screen space over the world: dim, mono, flood,
// silhouettes, speedlines, world draws) -> the punch-in crop -> 'top' (black, flash, panels, titles, top draws) ->
// letterbox -> subtitles. Inside a layer, list order.
// HD (anim/hd, Agent 12): every drawn shot first asks hd/render.js hdSkip(c, shot); when the HD overlay draws it (a
// Style's HD scene or the generic HD shots), the pixel pass leaves it out. cineHD === false: everything as before.
import { pixelText } from '../../render/pixelfont.js';
import { pose } from './pose.js';
import * as react from './react.js';
import { drawPortrait, drawPanelFrame, speedLines } from './portrait.js';
import { focus, release, impulse, whip, punch, punchOff, punchPass } from './camera.js';
import { clamp, lerp, smooth, easeOut, fxSettings, pxLine, mix, hexOr } from './util.js';
import { hdSkip } from './hd/render.js';

let A = null;
export function bindCine(anime) { A = anime; }

let C = null;                       // the running cinematic
const SKIP = new Set(['KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG', 'Space', 'Enter', 'NumpadEnter']);

export function playCine(def, extra = {}) {
  if (C) end(C, { skipped: true, why: 'replaced' });
  const c = {
    def, t: 0, playing: true, paused: false, ended: false, k: def.freeze ?? 0, shots: (def.shots || []).map((s) => ({ ...s, started: false, ended: false })),
    poses: [], match: A?.match ?? null, who: def.who || null, dur: def.dur ?? Math.max(0.1, ...(def.shots || []).map((s) => (s.at || 0) + (s.dur ?? 0))),
    fx: fxSettings(), onEnd: extra.onEnd || def.onEnd || null,
    skip: () => end(c, { skipped: true, why: 'skip' }), stop: () => end(c, { skipped: true, why: 'stop' }),
    seek: (t) => { c.t = Math.max(0, t); startShots(c); },
  };
  for (const s of c.shots) { s.at = s.at || 0; s.dur = s.dur ?? (c.dur - s.at); }
  C = c;
  try { def.onStart?.(c); startShots(c); } catch (e) { fail(c, e); }
  return c;
}
export const cinePlaying = () => (C && C.playing ? C : null);
export function stopCine(why = 'stop') { if (C) end(C, { skipped: true, why }); }

function fail(c, e) { try { (globalThis.__reportError || console.error)(e, 'anim.cine'); } catch { /* (fine) */ } end(c, { skipped: true, error: e, why: 'error' }); }
function end(c, info = {}) {
  if (c.ended) return;
  c.ended = true; c.playing = false;
  if (C === c) C = null;
  // cleanup: never leave the freeze, the bars, the crop or the camera on
  try { punchOff(); release(info.skipped ? 0.25 : 0.45); } catch { /* (fine) */ }
  for (const h of c.poses) { try { h?.stop?.(); } catch { /* (fine) */ } }
  c.poses.length = 0;
  const f = c.onEnd; c.onEnd = null;
  if (f) { try { f({ skipped: !!info.skipped, error: info.error || null, why: info.why || 'end', t: c.t }); } catch (e) { try { (globalThis.__reportError || console.error)(e, 'anim.cine.onEnd'); } catch { /* (fine) */ } } }
}

// shots that start at or before t: their one-time actions
function startShots(c) {
  for (const s of c.shots) {
    if (s.started || c.t < s.at) continue;
    s.started = true;
    const who = s.who || c.who;
    switch (s.type) {
      case 'focus': focus(s.on || who, { ease: s.ease ?? 0.45, weight: s.weight ?? 1, cut: !!s.cut }); break;
      case 'punch': if (!c.fx.reducedMotion) punch(s.on || who); break;        // (ended by the shot's window, so it follows pause/seek)
      case 'impulse': impulse(s.dx || 0, s.dy || 0); break;
      case 'whip': whip(s.dir ?? 1, s.px ?? 36); break;
      case 'pose': if (who) c.poses.push(pose(who, s.name, s.dur ?? 1, { clock: 'real', ...(s.opts || {}) })); break;
      case 'react': if (who && react[s.fn]) { const r = s.fn === 'stunned' || s.fn === 'stumble' ? react[s.fn](who, s.dur ?? 1, { clock: 'real', ...(s.opts || {}) }) : react[s.fn](who, { clock: 'real', dur: s.dur, ...(s.opts || {}) }); if (r?.stop) c.poses.push(r); } break;
      case 'call': s.fn?.(c); break;
      default: break;
    }
  }
}

// ---------------------------------------------------------------- per frame (hooks.frame, real dt)
export function tickCine(dt) {
  const c = C; if (!c || !c.playing) return;
  try {
    if (A && A.match !== c.match) { end(c, { skipped: true, why: 'new game' }); return; }
    if (!c.paused) c.t += dt;
    startShots(c);
    // shot ends: focus release
    let k = c.def.freeze ?? 0;
    for (const s of c.shots) {
      const on = c.t >= s.at && c.t < s.at + s.dur;
      if ((s.type === 'freeze' || s.type === 'slow') && on) k = s.k ?? (s.type === 'freeze' ? 0 : 0.25);
      if (!s.ended && s.started && c.t >= s.at + s.dur) {
        s.ended = true;
        if (s.type === 'focus' && s.release !== false) release(s.releaseEase ?? 0.35);
        if (s.type === 'punch') punchOff();
      }
    }
    c.k = k;
    if (c.t >= c.dur) end(c, { skipped: false, why: 'end' });
    else if (c.t > c.dur + 2) end(c, { skipped: true, why: 'overrun' });
  } catch (e) { fail(c, e); }
}
export const freezeHook = () => (C && C.playing ? C.k : 1);

// keys: skip, and swallow everything while a cinematic plays (installed once, in the capture phase) - except the
// ability keys' presses (request 14 s.17, every press answers): they still skip it, and then go on to the game, which
// answers each one (core/layer.js pausedPress: in the cinematic's last moment a buffered press that fires when it ends,
// earlier a refusal on the slot; after a skip the pause is over and the press is an ordinary one; a room holds on and
// answers it from its own hold ticks: net/room.js)
export const PASS_KEYS = new Set(['KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG']);
export function onKeyCapture(e) {
  const c = C; if (!c || !c.playing) return;
  if (e.code === 'Escape') { end(c, { skipped: true, why: 'escape' }); return; }
  if (e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (SKIP.has(e.code) && c.def.skippable !== false && c.t >= (c.def.minSkip ?? 0.2)) end(c, { skipped: true, why: 'key' });
  if (PASS_KEYS.has(e.code)) return;
  e.preventDefault(); e.stopImmediatePropagation();
}
export function onBlur() { if (C) end(C, { skipped: true, why: 'blur' }); }

// ---------------------------------------------------------------- drawing
const active = (c, s) => c.t >= s.at && c.t < s.at + s.dur;
const local = (c, s) => c.t - s.at, prog = (c, s) => (s.dur > 0 ? clamp((c.t - s.at) / s.dur, 0, 1) : 1);
// an in/out envelope: ease in over e, out over e at the end
const env = (c, s, e) => { if (!(e > 0)) return 1; const lt = local(c, s); return Math.min(smooth(lt / e), smooth((s.dur - lt) / e)); };
function report(c, e) { fail(c, e); }

// 'air': in the world, camera transform (hooks.draw.air)
export function airPass(ctx, cam) {
  const c = C; if (!c || !c.playing) return;
  try {
    for (const s of c.shots) if (s.type === 'draw' && s.layer === 'air' && active(c, s) && !hdSkip(c, s)) { s.draw(ctx, cam, local(c, s), prog(c, s), s, c); resetCtx(ctx); }
  } catch (e) { report(c, e); }
}
// 'world': screen space over the world (hooks.draw.screen)
export function worldPass(ctx, W, H) {
  const c = C; if (!c || !c.playing) return;
  try {
    for (const s of c.shots) { if (active(c, s) && !hdSkip(c, s)) { drawWorldShot(ctx, W, H, c, s); resetCtx(ctx); } }
  } catch (e) { report(c, e); }
}
// one 'world'-layer shot of a cinematic-like view c = { t, fx, who } (also used by timeline.js); false if not a world type
export function drawWorldShot(ctx, W, H, c, s) {
  switch (s.type) {
    case 'dim': dim(ctx, W, H, c, s); return true;
    case 'mono': mono(ctx, W, H, c, s); return true;
    case 'flood': flood(ctx, W, H, c, s); return true;
    case 'silhouettes': silhouettes(ctx, W, H, c, s); return true;
    case 'speedlines': { const p = s.center; const cx = p?.pos ? toScreen(p).x : (p?.x ?? 0.5) * W, cy = p?.pos ? toScreen(p).y : (p?.y ?? 0.5) * H; speedLines(ctx, 0, 0, W, H, cx, cy, s.col || '#000000', c.t, s.n || 30, s.inner ?? 0.25); return true; }
    case 'draw': if ((s.layer || 'world') === 'world') s.draw(ctx, W, H, local(c, s), prog(c, s), s, c); return true;
    default: return false;
  }
}
// Drawn portraits, eyes and manga pages are RETIRED: a cinematic shows the real player (src/anime/live, docs/anime/live.md).
// Their shots are skipped, so a cinematic that had one plays on the court instead; only the comparison switch
// (localStorage 'anime.fx'.cineHD === true) brings them back.
let ILLUS = null;
export function illustrated() {
  if (ILLUS === null) { ILLUS = false; try { const s = JSON.parse(globalThis.localStorage?.getItem?.('anime.fx') || 'null'); ILLUS = !!(s && s.cineHD === true); } catch { /* (no storage) */ } }
  return ILLUS;
}
export function setIllustrated(on) { ILLUS = on == null ? null : !!on; }
// one 'top'-layer shot (black, flash, panel, title, top draws); letterbox and subtitles: drawBars / drawSubtitle
export function drawTopShot(ctx, W, H, c, s) {
  switch (s.type) {
    case 'black': { const fl = s.flicker | 0; if (!fl || c.fx.reducedFlash || Math.floor(prog(c, s) * fl * 2) % 2 === 0) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, H); } return true; }
    case 'flash': ctx.fillStyle = hexOr(s.col, '#ffffff'); ctx.globalAlpha = c.fx.reducedFlash ? 0.35 : 1; ctx.fillRect(0, 0, W, H); return true;
    case 'panel': if (illustrated()) panel(ctx, W, H, c, s); return true;
    case 'title': title(ctx, W, H, c, s); return true;
    case 'draw': if (s.layer === 'top') s.draw(ctx, W, H, local(c, s), prog(c, s), s, c); return true;
    default: return false;
  }
}
export function drawBars(ctx, W, H, c, s) { const e = env(c, s, s.ease ?? 0.18), bh = Math.round((s.size ?? 0.12) * H * e); ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
export function drawSubtitle(ctx, W, H, c, s) { subtitle(ctx, W, H, c, s); }
export function drawAirShot(ctx, cam, c, s) { if (s.type === 'draw' && s.layer === 'air') { s.draw(ctx, cam, local(c, s), prog(c, s), s, c); return true; } return false; }
export { toScreen, resetCtx, active as shotActive, local as shotLocal, prog as shotProg, env as shotEnv };
// 'top' after the punch-in, then letterbox, then subtitles (hooks.post)
export function topPass(ctx, W, H) {
  punchPass(ctx, W, H);
  const c = C; if (!c || !c.playing) return;
  try {
    for (const s of c.shots) { if (active(c, s) && !hdSkip(c, s)) { drawTopShot(ctx, W, H, c, s); resetCtx(ctx); } }
    for (const s of c.shots) if (s.type === 'letterbox' && active(c, s) && !hdSkip(c, s)) drawBars(ctx, W, H, c, s);
    for (const s of c.shots) if (s.type === 'subtitle' && active(c, s) && !hdSkip(c, s)) subtitle(ctx, W, H, c, s);
    resetCtx(ctx);
  } catch (e) { report(c, e); }
}
function resetCtx(ctx) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
function toScreen(p) {
  const cam = A.cam, PPF = A.engine?.PPF || 8;
  return { x: p.pos.x * PPF - cam.x, y: (p.pos.y - ((p.z || 0) + (p.d?.H || 6.5) * 0.6) * 0.42) * PPF - cam.y };
}

function dim(ctx, W, H, c, s) {
  const a = (s.alpha ?? 0.55) * env(c, s, s.ease ?? 0.2);
  if (a <= 0.01) return;
  ctx.globalAlpha = a; ctx.fillStyle = hexOr(s.col, '#000000');
  const who = s.around === true ? c.who : s.around;
  if (!who?.pos) { ctx.fillRect(0, 0, W, H); return; }
  // a lit circle around the athlete (row spans, whole pixels)
  const p = toScreen(who), r = s.r ?? 46, ry = r * 0.8;
  const y0 = Math.round(p.y - ry), y1 = Math.round(p.y + ry);
  ctx.fillRect(0, 0, W, Math.max(0, y0)); ctx.fillRect(0, y1, W, H - y1);
  for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
    const dy = (y - p.y) / ry, hw = Math.round(r * Math.sqrt(Math.max(0, 1 - dy * dy)));
    const xl = Math.round(p.x - hw), xr = Math.round(p.x + hw);
    if (xl > 0) ctx.fillRect(0, y, xl, 1);
    if (xr < W) ctx.fillRect(xr, y, W - xr, 1);
  }
}
function mono(ctx, W, H, c, s) {
  const e = env(c, s, s.ease ?? 0);
  ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = e; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
  if (s.manga) {
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = e;
    ctx.drawImage(ctx.canvas, 0, 0); ctx.drawImage(ctx.canvas, 0, 0);
    resetCtx(ctx);
    drawPanelFrame(ctx, 4, 4, W - 8, H - 8, { ink: '#000000', gutter: '#f2efe6', g: 3 });
  }
  if (s.crack) {
    resetCtx(ctx);
    const cx = Math.round(W * (s.cx ?? 0.62)), cy = Math.round(H * (s.cy ?? 0.4));
    for (let i = 0; i < 7; i++) {
      let x = cx, y = cy, a = i * 0.9 + 0.3;
      for (let j = 0; j < 5; j++) {
        const L = 14 + ((i * 7 + j * 13) % 17), nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L;
        pxLine(ctx, x + 1, y + 1, nx + 1, ny + 1, '#000000'); pxLine(ctx, x, y, nx, ny, '#ffffff');
        x = nx; y = ny; a += ((i + j) % 2 ? 0.45 : -0.4);
      }
    }
  }
}
function flood(ctx, W, H, c, s) {
  const e = env(c, s, s.ease ?? 0) * (s.alpha ?? 1);
  ctx.globalAlpha = e; ctx.fillStyle = hexOr(s.col, '#d01818');
  if ((s.mode || 'tint') === 'tint') { ctx.globalCompositeOperation = 'color'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = e * 0.35; ctx.fillRect(0, 0, W, H); }
  else ctx.fillRect(0, 0, W, H);
}
// everyone as black shapes against a colour, eyes glowing
let sil = null, silx = null;
function silhouettes(ctx, W, H, c, s) {
  if (!A?.engine?.drawPlayers) return;
  const bg = hexOr(s.bg, '#d01818');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  if (s.lines !== false) { const p = c.who?.pos ? toScreen(c.who) : { x: W / 2, y: H / 2 }; speedLines(ctx, 0, 0, W, H, p.x, p.y, mix(bg, '#000000', 0.4), c.t, 36, 0.18); }
  if (!sil || sil.width !== W || sil.height !== H) { sil = document.createElement('canvas'); sil.width = W; sil.height = H; silx = sil.getContext('2d'); silx.imageSmoothingEnabled = false; }
  silx.setTransform(1, 0, 0, 1, 0, 0); silx.globalCompositeOperation = 'source-over'; silx.clearRect(0, 0, W, H);
  const list = (s.who === 'all' || !s.who ? A.world.athletes : s.who).filter((a) => a?.J?.head && a.J.knee).map((a) => A.anim?.rigFor ? A.anim.rigFor(a) : a);
  list.sort((a, b) => a.pos.y - b.pos.y);
  A.engine.drawPlayers(silx, list, A.cam);
  silx.globalCompositeOperation = 'source-in'; silx.fillStyle = '#06040a'; silx.fillRect(0, 0, W, H); silx.globalCompositeOperation = 'source-over';
  ctx.drawImage(sil, 0, 0);
  // eyes: two hot pixels each, toward the facing
  const eye = hexOr(s.eyes, '#ffffff'), glow = mix(eye, bg, 0.5), PPF = A.engine.PPF || 8, cam = A.cam;
  for (const r of list) {
    const hd = r.J.head, hx = hd.x * PPF - cam.x, hy = (hd.y - (hd.z + 0.5) * 0.42) * PPF - cam.y, a = r.headAng ?? r.facing ?? 0;
    const fx = Math.cos(a), fy = Math.sin(a);
    if (fy < -0.2) continue;                         // facing away: no eyes
    for (const sd of [-1, 1]) {
      const ex = Math.round(hx + fx * 2.6 + -fy * sd * 2.2), ey = Math.round(hy + fy * 1.4 + 1);
      ctx.fillStyle = glow; ctx.fillRect(ex - 1, ey - 1, 4, 3);
      ctx.fillStyle = eye; ctx.fillRect(ex, ey, 2, 1);
    }
  }
}
function panel(ctx, W, H, c, s) {
  const r = s.rect || [0, 0, 1, 1], lt = local(c, s);
  let x = Math.round(r[0] * W), y = Math.round(r[1] * H), w = Math.round(r[2] * W), h = Math.round(r[3] * H);
  if (s.slide && !c.fx.reducedMotion) {
    const k = 1 - easeOut(lt / (s.slideT ?? 0.12));
    if (s.slide === 'left') x -= Math.round(k * (x + w)); else if (s.slide === 'right') x += Math.round(k * (W - x)); else if (s.slide === 'up') y -= Math.round(k * (y + h));
  }
  const who = s.who || c.who, look = s.look || who?.look || {};
  const o = { ...s };
  if (Array.isArray(s.tint)) o.tint = lerp(s.tint[0], s.tint[1], smooth(s.tintT ? clamp((lt - s.tintT[0]) / Math.max(0.01, s.tintT[1] - s.tintT[0]), 0, 1) : prog(c, s)));
  drawPortrait(ctx, s.kind || 'face', look, x, y, w, h, lt, o);
  if (s.frame) drawPanelFrame(ctx, x, y, w, h, { ink: s.ink || '#000000', gutter: s.gutter || '#f2efe6' });
}
function title(ctx, W, H, c, s) {
  const lt = local(c, s), pal = s.pal || ['#ffffff', '#ffd23a'];
  const img = pixelText(s.text || '', pal, { bold: s.bold !== false });
  let k = s.scale ?? 3;
  if (s.slam !== false && !c.fx.reducedMotion) k += lt < 0.05 ? 2 : lt < 0.1 ? 1 : 0;
  k = Math.max(1, Math.min(k, Math.floor((W - 8) / img.width)));
  let x = Math.round(W / 2 - (img.width * k) / 2), y = Math.round((s.y ?? 0.42) * H - (img.height * k) / 2);
  if (s.shake !== false && !c.fx.reducedMotion && lt < 0.18) { x += ((c.t * 97) | 0) % 3 - 1; y += ((c.t * 71) | 0) % 3 - 1; }
  const out = Math.max(0, s.dur - lt);
  if (out < 0.1) ctx.globalAlpha = clamp(out / 0.1, 0, 1);
  ctx.drawImage(img, x, y, img.width * k, img.height * k);
}
function subtitle(ctx, W, H, c, s) {
  const lt = local(c, s), text = String(s.text || ''), n = Math.min(text.length, Math.floor(lt * (s.cps ?? 40)) + 1);
  const pal = s.pal || ['#ffffff', '#c9c4d6'], k = H >= 230 ? 2 : 1;
  const img = pixelText(text.slice(0, n), pal, { lower: true }), full = pixelText(text, pal, { lower: true });
  const x = Math.round(W / 2 - (full.width * k) / 2), y = Math.round((s.y ?? 0.93) * H - (img.height * k) / 2);
  const out = Math.max(0, s.dur - lt);
  if (out < 0.12) ctx.globalAlpha = clamp(out / 0.12, 0, 1);
  ctx.drawImage(img, x, y, img.width * k, img.height * k);
  ctx.globalAlpha = 1;
}
