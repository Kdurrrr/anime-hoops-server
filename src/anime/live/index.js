// live/index.js - LIVE CINEMATICS: an Awakening shown with the real, customised in-game player, in real time.
// No drawn stand-in for the athlete: the camera pushes in on the player's own puppet, the body is keyframed through the
// pose proxy (gameplay joints untouched), the court is lit and darkened around him, and layered pixel effects react to
// what the body does. A cinematic is a SCRIPT (live/scripts/<style>.js): tracks and cue lists that are pure functions
// of the timeline time T, so it can be paused, sought, replayed, joined late and skipped, and it always cleans up.
//
//   const live = installLive(window.anime)          (idempotent; after attachAnim and the fx install)
//   live.play('giant', athlete, { at, kind })        -> the run (also started by the Styles' own awakening cinematics:
//                                                       their old drawn shots are dropped, their timing and holds kept)
//   live.stop()  live.seek(t)  live.pause(on)  live.speed(k)  live.state()  live.layers  live.opt  live.stats
//
// ULTIMATES (live/ult.js) are OVERLAY runs: the move is played, not watched, so nothing is taken over - the stage, the
// aura, the afterimages and the Style's effects are laid around the real player while the sim runs (see playOv below).
//
// Presentation only: nothing here writes game state, and nothing in the game reads it. In a room the timeline follows
// the room's own hold counter (net/hold.js), so every client shows the same moment and a late joiner lands mid-way.
import { definePose, pose as startPose, beginRenderFrame, H, F, B } from '../anim/pose.js';
import { createSilhouettes, SIL_W, SIL_H } from '../fx/afterimage.js';
import { pixelText } from '../../render/pixelfont.js';
import { Q, shakeScale } from '../fx/quality.js';
import { line } from '../fx/raster.js';
import { seedOf } from '../fx/prng.js';
import { createVfx } from './vfx.js';
import { createLens } from './lens.js';
import { TAU, clamp, sat, lerp, qa, ev, wrapPi, EASE, hsh } from './kit.js';
import { SCRIPTS, CINE_STYLE } from './scripts/index.js';
import { installLiveSfx } from './sound.js';
import { defineSfx } from '../fx/sfx.js';
import { installUlt } from './ult.js';

const HZ = 0.42;
const LOGIC = new Set(['commit', 'resolve', 'score', 'ask', 'ball', 'path', 'place', 'hold']);
// What a Style's own cinematic keeps when a live script takes its picture: everything the game needs.
export const liveCineDef = (def) => ({ ...def, live: true, shots: (def.shots || []).filter((s) => s.type === 'freeze' || s.type === 'slow') });
export const liveTimelineDef = (def) => ({ ...def, live: true, events: (def.events || []).filter((e) => LOGIC.has(e.type)) });
const V2 = [0, 0], V3 = [0, 0, 0], V4 = [0, 0, 0, 0];
const vec = (keys, T, out, def) => { const v = ev(keys, T, def); for (let i = 0; i < out.length; i++) out[i] = (typeof v === 'number' ? v : v?.[i]) ?? 0; return out; };

// ---------------------------------------------------------------- the body: one pose that reads the script's tracks
// Authoring frame: S = the strong (shooting) hand's side, W = the weak side; r is OUTWARD on that side. The stage frame
// for slides is the screen: x toward the side the athlete was facing, y toward the camera.
function evalBody(R, P, p) {
  const b = R.sc.body; if (!b) return;
  const T = Math.min(R.bodyT ?? R.T, R.dur), s = R.s, m = R.m;
  if (b.face) P.spin = wrapPi(Math.PI / 2 - m * ev(b.face, T, 0) - (p.bodyFacing ?? p.facing ?? 0));
  if (b.spin) P.spin = wrapPi(P.spin + m * ev(b.spin, T, 0));
  if (b.crouch) P.crouch = ev(b.crouch, T, 0);
  if (b.lf) P.lf = ev(b.lf, T, 0);
  if (b.lr) P.lr = s * ev(b.lr, T, 0);
  if (b.twist) P.twist = s * ev(b.twist, T, 0);
  if (b.turn) P.turn = s * ev(b.turn, T, 0);
  if (b.nod) P.nod = ev(b.nod, T, 0);
  if (b.drop) P.drop = ev(b.drop, T, 0);
  if (b.lift) P.lift = ev(b.lift, T, 0);
  if (b.wide) P.wide = ev(b.wide, T, 0);
  if (b.jit) P.jit = ev(b.jit, T, 0);
  if (b.slide) { const v = vec(b.slide, T, V2); P.sx = m * v[0]; P.sy = v[1]; }
  if (b.hS) { const v = vec(b.hS, T, V3); H(P, s, v[0], s * v[1], v[2], 1, b.pS ? Math.round(ev(b.pS, T, 0)) : 0); }
  if (b.hW) { const v = vec(b.hW, T, V3); H(P, -s, v[0], -s * v[1], v[2], 1, b.pW ? Math.round(ev(b.pW, T, 0)) : 0); }
  if (b.fS) { const v = vec(b.fS, T, V3); F(P, s, v[0], s * v[1], b.fSon ? ev(b.fSon, T, 1) : 1, v[2]); }
  if (b.fW) { const v = vec(b.fW, T, V3); F(P, -s, v[0], -s * v[1], b.fWon ? ev(b.fWon, T, 1) : 1, v[2]); }
  if (b.wS) P.wrist[s > 0 ? 1 : 0] = ev(b.wS, T, 0);
  if (b.wW) P.wrist[s > 0 ? 0 : 1] = ev(b.wW, T, 0);
  if (b.ball && p.ball) { const v = vec(b.ball, T, V4); if (v[3] > 0.001 || b.ballOn) { const hand = b.ballHand ? Math.round(ev(b.ballHand, T, 1)) : 1; B(P, v[0], s * hand * v[1], v[2], hand ? s * hand : 0, sat(v[3])); P.ball.on = b.ballOn ? sat(ev(b.ballOn, T, 1)) : 1; } }
  if (b.fn) b.fn(P, p, T, R, s, m);
}
definePose('live.act', { in: 0.16, out: 0.3, dur: Infinity, at(p, u, t, o, P) { if (o.run) evalBody(o.run, P, p); } });

export function installLive(anime) {
  if (!anime) throw new Error('installLive: pass window.anime');
  if (anime.live) return anime.live;
  const HK = anime.hooks, PPF = anime.engine?.PPF || 8;
  const g = createVfx(anime), lens = createLens(anime);
  const sil = createSilhouettes({ drawPlayers: anime.engine.drawPlayers, PPF });
  const silA = sil.mk(), silB = sil.mk(), so = { x: 0, y: 0 };
  const opt = { enabled: true, camera: true, light: true, sound: true, craters: true, titles: true, particles: true, hero: true, quality: null };
  const stats = { ms: 0, parts: 0, calls: 0, frames: 0, maxMs: 0, plays: 0, last: null };
  let R = null, top = null, hudBuf = null, hudK = 0;
  installLiveSfx();
  const SFX_DONE = new Set();
  function addScript(sc) {
    if (!sc?.id) return null;
    SCRIPTS[sc.id] = sc;
    for (const [name, fn] of Object.entries(sc.sounds || {})) { if (SFX_DONE.has(name)) continue; SFX_DONE.add(name); try { defineSfx(name, fn); } catch (e) { (globalThis.__reportError || console.error)(e, 'live sfx'); } }
    return sc;
  }
  for (const sc of Object.values(SCRIPTS)) addScript(sc);

  const q = () => { const k = opt.quality ?? (Q.quality === 'low' ? 0.45 : Q.quality === 'medium' ? 0.7 : 1); return k * clamp(+(Q.particleDensity ?? 1), 0.2, 1.5) * (Q.reducedCine ? 0.6 : 1) * (opt.particles ? 1 : 0.0001); };
  const flashK = () => (Q.reducedFlash ? 0.3 : 1);
  const camK = () => (opt.camera ? clamp(+(Q.cineCam ?? 1), 0, 1) * (Q.reducedMotion ? 0.35 : 1) : 0);

  // ---------------------------------------------------------------- start / stop
  function play(id, who, o = {}) {
    const sc = typeof id === 'string' ? SCRIPTS[id] : id;
    if (!sc || !who?.pos || !opt.enabled) return null;
    stop(true);
    const bf = who.bodyFacing ?? who.facing ?? 0;
    R = {
      sc, id: sc.id, who, T: o.at || 0, dur: sc.dur, end: sc.dur + (sc.tail ?? 4), speed: 1, paused: false, match: anime.match,
      x: who.pos.x, y: who.pos.y, s: who.d?.hand === -1 ? -1 : 1, m: Math.cos(bf) >= -0.05 ? 1 : -1, bf,
      seed: (o.seed ?? seedOf(who.name || 'p', sc.id, Math.round(who.pos.x * 4), Math.round(who.pos.y * 4))) | 0,
      ghosts: [], fired: new Set(), bind: o.bind || null, kind: o.kind || 'free', own: o.own ?? (who === anime.player || o.kind === 'lab'),
      act: null, actOff: false, aborted: false, abT: 0, abAge: 0, held: false, P: sc.pal || {}, hx: who.pos.x, hy: who.pos.y, hz: 0, K: 1, st: {},
    };
    (sc.cues || []).forEach((cu, i) => { if (cu.t < R.T - 0.05) R.fired.add(i); });
    try { R.act = startPose(who, 'live.act', Infinity, { clock: 'real', run: R }); } catch (e) { report(e); }
    try { sc.onStart?.(cx(R)); } catch (e) { report(e); }
    stats.plays++; stats.last = sc.id; stats.maxMs = 0;
    return R;
  }
  function stop(now) {
    const r = R; if (!r) return;
    R = null;
    void now;
    try { r.act?.stop?.(); } catch { /* (fine) */ }
    for (const gh of r.ghosts) freeGhost(gh);
    r.ghosts.length = 0;
    lens.clear(); hudK = 0; hudClass(false);
    if (top) showTop(false);
  }
  function abort() { if (R?.ov) { endOv(0); return; } if (!R || R.aborted) return; R.aborted = true; R.abT = Math.min(R.T, R.dur); R.abAge = 0; R.T = Math.max(R.T, R.dur); }
  const report = (e) => { try { (globalThis.__reportError || console.error)(e, 'live'); } catch { /* (fine) */ } };

  // what a script's draw and cue functions get
  const CX = { g, live: null };
  function cx(r) {
    CX.R = r; CX.T = r.T; CX.x = r.x; CX.y = r.y; CX.hx = r.hx; CX.hy = r.hy; CX.hz = r.hz; CX.who = r.who; CX.s = r.s; CX.m = r.m; CX.P = r.P; CX.seed = r.seed; CX.own = r.own; CX.anime = anime; CX.env = r.env ?? 1; CX.spd = r.spd || 0; CX.pu = r.pu || 0;
    return CX;
  }
  const foes = (r) => anime.world.athletes.filter((a) => a !== r.who && a?.pos);
  CX.foes = () => (R ? foes(R) : []);

  // ---------------------------------------------------------------- OVERLAY runs: an ultimate, lit while it is PLAYED
  // Nothing is taken over (no pose, no lens, no bars, no HUD change): the sim runs, the Style's own move animates the
  // body, the game's camera stays. The run darkens the court around the real player, grows the aura off his real
  // outline, stamps his afterimages where he ran or blinked, and answers each BEAT (start | step | hit | finish) with
  // the script's items at the place it happened. Beats are stamped by the game's own events (ult.js); the clock is
  // real time. The hero is never redrawn: what belongs behind him is drawn into a buffer and his own silhouette is
  // cut out of it, so the world's draw order (the ball, a defender in front of him) is left exactly as it was.
  const GAP = { start: 0, step: 0.12, hit: 0.2, finish: 0.4 }, PULSE = { start: 0.85, step: 0.25, hit: 0.55, finish: 1 };
  let bb = null, bbc = null;
  function playOv(sc, who, o = {}) {
    if (!sc || !who?.pos || !opt.enabled) return null;
    if (R && !R.ov && R.T < R.dur) return null;                        // (an Awakening is on: it keeps the picture)
    stop(true);
    const bf = who.bodyFacing ?? who.facing ?? 0, x = who.pos.x, y = who.pos.y;
    R = {
      ov: true, sc, id: sc.id, who, T: 0, dur: Infinity, end: Infinity, tail: sc.tail ?? 2.4, speed: 1, paused: false, match: anime.match,
      x, y, s: who.d?.hand === -1 ? -1 : 1, m: Math.cos(bf) >= -0.05 ? 1 : -1, bf,
      seed: (o.seed ?? seedOf(who.name || 'p', sc.id, Math.round(x * 4), Math.round(y * 4))) | 0,
      ghosts: [], fired: new Set(), bind: null, kind: o.kind || 'ult', own: who === anime.player, act: null, actOff: true,
      aborted: false, abT: 0, abAge: 0, held: false, P: sc.pal || {}, hx: x, hy: y, hz: Math.max(0, who.z || 0), K: 0, st: {},
      fx: [], beats: 0, lastT: { start: -9, step: -9, hit: -9, finish: -9 }, pulse: -9, pulseK: 0, pu: 0, outT: null,
      gx: x, gy: y, vx: 0, vy: 0, spd: 0, vis: 1, env: 0, auraK: 0, tag: o.tag || null, max: o.max ?? sc.max ?? 10,
    };
    stats.plays++; stats.last = sc.id; stats.maxMs = 0;
    return R;
  }
  function pushItems(r, list, at) {
    if (!list) return;
    for (const it of list) r.fx.push({ ...it, t: r.T + (it.t || 0), x: at.x, y: at.y, z: at.z, x1: at.x1, y1: at.y1, seed: (r.seed + r.beats * 977) | 0, kind: at.kind });
    if (r.fx.length > 56) r.fx.splice(0, r.fx.length - 56);
  }
  function beatOv(kind = 'hit', at = null) {
    const r = R; if (!r?.ov || !(kind in GAP)) return false;
    if (r.left || (r.outT != null && r.T > r.outT + (kind === 'finish' ? 0.45 : 0.1))) return false;   // (it is going out: nothing new)
    if (r.T - r.lastT[kind] < GAP[kind]) return false;
    if (kind !== 'finish' && r.T - r.lastT.finish < 0.25) return false; // (a finish covers the small beats beside it)
    if (kind === 'step' && r.T - r.lastT.start < 0.2) return false;
    r.lastT[kind] = r.T;
    let list = null;
    try { list = r.sc.beat?.(kind, cx(r)); } catch (e) { report(e); }
    pushItems(r, list, { x: at?.x ?? r.hx, y: at?.y ?? r.hy, z: at?.z ?? r.hz, kind });
    r.beats++;
    // the finish: a few frames of the world gone flat, the real bodies as silhouettes (never a blank flash)
    if (kind === 'finish' && r.sc.impactFrames && !Q.reducedMotion) r.imp = [{ t: r.T, d: r.sc.impactDur ?? 0.07, n: 24, frames: r.sc.impactFrames }];
    if (PULSE[kind] >= r.pulseK * Math.exp(-(r.T - r.pulse) * 4.5)) { r.pulse = r.T; r.pulseK = PULSE[kind]; }
    return true;
  }
  // the move is over: the stage stays `linger` seconds more, then fades; what lies on the floor outlives it by `tail`
  // (force: from now, whatever was set - the shot he was waiting on has landed)
  function endOv(linger = 0.5, force = false) {
    const r = R; if (!r?.ov || r.left) return;
    const t = r.T + Math.max(0, linger);
    if (r.outT == null || t < r.outT || force) { r.outT = t; r.dur = t; r.end = t + r.tail; }
  }
  // a shot of his is in the air and the move itself is over: the stage waits for it, half as dark (play goes on)
  function softOv(on = true) { if (R?.ov) R.soft = !!on; }
  function tickOv(r, dt) {
    if (!r.paused) r.T += dt * r.speed;
    const p = r.who, ox = r.hx, oy = r.hy;
    let nx = p.pos.x, ny = p.pos.y, jump = Math.hypot(nx - ox, ny - oy);
    // the move is over and he was put somewhere else (the reset after a basket): the stage stays where it happened
    if (!r.left && r.outT != null && jump > 4.5) { r.left = true; if (r.outT > r.T) { r.outT = r.T; r.dur = r.T; r.end = r.T + r.tail; } }
    if (r.left) { nx = ox; ny = oy; jump = 0; }
    if (dt > 1e-4) { r.vx = (nx - ox) / dt; r.vy = (ny - oy) / dt; r.spd = jump / dt; }
    r.x = r.hx = nx; r.y = r.hy = ny; if (!r.left) r.hz = Math.max(0, p.z || 0);
    r.m = Math.cos(p.bodyFacing ?? p.facing ?? 0) >= -0.05 ? 1 : -1;
    let v = 1;
    try { v = anime.layer?.visibility?.view?.(p) ?? 1; } catch { v = 1; }
    r.vis = v >= 0.5 ? 1 : 0;                                           // an unseen Phantom is never given away
    const live = !r.left && (r.outT == null || r.T < r.outT);
    r.env = EASE.out(sat(r.T / 0.2)) * (live ? 1 : 1 - EASE.io(sat((r.T - r.outT) / 0.5)));
    r.softK = lerp(r.softK ?? 0, r.soft ? 1 : 0, Math.min(1, dt * 4));
    r.K = r.env * r.vis;
    r.pu = r.pulseK * Math.exp(-(r.T - r.pulse) * 4.5);
    r.auraK = r.K * ((r.sc.aura?.base ?? 0.7) + 0.6 * r.pu + Math.min(0.25, r.spd / 90));
    if (live && r.vis && !r.paused) {
      const tr = r.sc.trail;
      if (jump > 4.5 && r.T > 0.05) {                                   // a blink: many feet in one step
        let list = null;
        try { list = r.sc.dash?.(cx(r)); } catch (e) { report(e); }
        pushItems(r, list, { x: ox, y: oy, z: 0, x1: nx, y1: ny, kind: 'dash' });
        if (tr) { try { ghost(r, { ...tr, dx: (ox - nx) / r.m, dy: oy - ny, life: (tr.life ?? 0.3) * 1.5 }, r.T, r.T); } catch (e) { report(e); } }
        r.gx = nx; r.gy = ny;
      } else if (tr && r.spd > (tr.speed ?? 11) && Math.hypot(nx - r.gx, ny - r.gy) > (tr.step ?? 2.2)) {
        r.gx = nx; r.gy = ny;
        try { ghost(r, tr, r.T, r.T); } catch (e) { report(e); }
      }
    }
    for (let i = r.ghosts.length - 1; i >= 0; i--) { const gh = r.ghosts[i]; if (r.T < gh.T0 - 0.001 || r.T > gh.T0 + gh.life) { freeGhost(gh); r.ghosts.splice(i, 1); } }
    for (let i = r.fx.length - 1; i >= 0; i--) { const it = r.fx[i]; if (!(r.T < it.t + (it.d ?? 1))) r.fx.splice(i, 1); }
    if (r.outT == null && r.T > r.max) endOv(0);
    if (r.outT != null && (r.T >= r.end || (r.T > r.outT + 0.6 && !r.fx.length && !r.ghosts.length))) stop();
  }
  function stageOv(r) {
    const S = r.sc.stage || {}, st = r.st, K = r.K * (opt.light ? 1 : 0), pu = r.pu || 0, rc = Q.reducedCine ? 0.6 : 1;
    const sk = r.softK || 0;
    st.dark = Math.min(0.82, ((S.dark ?? 0.5) * (1 - 0.5 * sk) + 0.16 * pu) * K * rc); st.col = S.col || '#06040c';
    st.pool = (S.pool ?? 40) * (1 + 0.12 * pu) * (1 + 0.5 * sk); st.poolSq = S.poolSq ?? 0.72; st.bands = 7; st.bandStep = 0.17;
    st.mono = 0; st.wash = 0; st.washCol = '#000000'; st.bars = 0; st.vign = 0; st.vignCol = '#000000';
    st.rim = (S.rim ?? 0.7) * r.K * (0.65 + 0.35 * Math.min(1, pu * 1.4)); st.rimCol = S.rimCol || r.P.core || '#ffffff'; st.rimW = 1;
    st.heroA = 1; st.heroTint = null; st.heroTintA = 0;
    st.floor = (S.floor ?? 0.3) * K * (1 + 0.8 * pu); st.floorCol = S.floorCol || r.P.mid || '#8a3ff0'; st.floorR = S.floorR ?? 4.5;
    st.on = r.env > 0.01 && r.vis > 0;
    return st;
  }
  function airOv(ctx, cam, r, st) {
    if (!r.vis) return;
    const W = anime.W, Hh = anime.H;
    if (st.on) {
      veil(ctx, cam, r, st);
      if (st.floor > 0.02) { g.begin(ctx, anime.lctx, cam, 'back', r.T, q(), flashK()); g.floorLight(r.hx, r.hy, st.floorR, st.floorCol, st.floor); g.end(); }
    }
    // behind him: into a buffer, his own outline cut out of it
    let b = null;
    if (typeof document !== 'undefined') {
      if (!bb) { bb = document.createElement('canvas'); bbc = bb.getContext('2d'); }
      if (bb.width !== W || bb.height !== Hh) { bb.width = W; bb.height = Hh; }
      b = bbc;
      if (b) { b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, W, Hh); }
    }
    const tc = b || ctx, rig = anime.anim?.rigFor ? anime.anim.rigFor(r.who) : r.who, hasRig = !!rig?.J?.hip && !r.left;
    items(tc, cam, r, 'back');
    drawGhosts(tc, cam, r, false);
    if (st.on && !r.left) drawAura(tc, cam, r);
    if (b) {
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over';
      if (st.on && st.rim > 0.03 && hasRig && opt.hero && sil.render(silA, rig, st.rimCol, so)) {
        const X0 = so.x - cam.x, Y0 = so.y - cam.y;
        b.globalAlpha = qa(st.rim);
        b.drawImage(silA.canvas, X0 - 1, Y0); b.drawImage(silA.canvas, X0 + 1, Y0); b.drawImage(silA.canvas, X0, Y0 - 1); b.drawImage(silA.canvas, X0, Y0 + 1);
        b.globalAlpha = 1;
      }
      if (hasRig && sil.render(silA, rig, '#ffffff', so)) { b.globalCompositeOperation = 'destination-out'; b.globalAlpha = 1; b.drawImage(silA.canvas, so.x - cam.x, so.y - cam.y); b.globalCompositeOperation = 'source-over'; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(bb, 0, 0);
    }
    items(ctx, cam, r, 'front');
    drawGhosts(ctx, cam, r, true);
    if (r.imp && !r.left) impactFrame(ctx, cam, r);
  }

  // ---------------------------------------------------------------- the clock
  function bindTime(b, r) { const t = b.t ?? b.T ?? 0, d = b.dur || r.dur; return d > 0 ? (t * r.dur) / d : t; }
  function tick(dt) {
    autoJoin();
    const r = R; if (!r) { if (lens.on) lens.clear(); return; }
    if (anime.match !== r.match || !anime.world.athletes.includes(r.who)) { stop(true); return; }
    if (r.ov) { tickOv(r, dt); return; }
    const h = anime.room?.sim?.hold, holdOn = !!(h && h.left > 0 && h.kind === 'awaken' && h.who === r.who && r.kind !== 'lab');
    if (r.aborted) { r.abAge += dt; r.T += dt; }
    else if (holdOn) { const Th = ((h.total - h.left) / 60) * (r.dur / Math.max(0.1, h.total / 60)); r.T += dt; if (Math.abs(r.T - Th) > 0.12) r.T = Th; r.held = true; }
    else if (r.bind && !r.bind.ended && !r.held) r.T = bindTime(r.bind, r);
    else {
      if ((r.bind?.ended || r.held) && r.T < r.dur - 0.12 && r.kind !== 'lab') abort();
      if (!r.paused) r.T += dt * r.speed;
    }
    if (r.act?.done && r.T < r.dur && !r.actOff) { try { r.act = startPose(r.who, 'live.act', Infinity, { clock: 'real', run: r }); } catch { /* (fine) */ } }
    if (r.T >= r.dur && !r.actOff) { r.actOff = true; try { r.act?.stop?.(); } catch { /* (fine) */ } }
    if (r.T < r.dur && r.actOff && r.kind === 'lab') { r.actOff = false; try { r.act = startPose(r.who, 'live.act', Infinity, { clock: 'real', run: r }); } catch { /* (fine) */ } }
    r.K = r.aborted ? 1 - EASE.io(sat(r.abAge / 0.28)) : 1;
    // where the hero is now (the slide and the lift), for the camera and the effects that follow him
    const b = r.sc.body || {}, Tb = Math.min(r.T, r.dur), kb = r.T >= r.dur ? 0 : 1;
    if (b.slide) { const v = vec(b.slide, Tb, V2); r.hx = r.x + r.m * v[0] * kb; r.hy = r.y + v[1] * kb; } else { r.hx = r.x; r.hy = r.y; }
    r.hz = (b.lift ? ev(b.lift, Tb, 0) : 0) * kb;
    fireCues(r);
    for (let i = r.ghosts.length - 1; i >= 0; i--) { const gh = r.ghosts[i]; if (r.T < gh.T0 - 0.001 || r.T > gh.T0 + gh.life) { freeGhost(gh); r.ghosts.splice(i, 1); } }
    if (r.T >= r.end) stop();
  }
  // a room's hold nobody announced to this page (a late joiner, a page that missed the start): start mid-way
  function autoJoin() {
    if ((R && !R.ov) || !opt.enabled) return;
    const h = anime.room?.sim?.hold; if (!h || !(h.left > 0) || h.kind !== 'awaken' || !h.who?.pos) return;
    const id = CINE_STYLE[h.name] || String(h.name || '').split('.')[0];
    if (!SCRIPTS[id] || h.total - h.left < 6) return;                 // (the first ticks: the Style's own start is on its way)
    play(id, h.who, { kind: 'awaken', at: (h.total - h.left) / 60 });
    if (R) R.held = true;
  }
  function fireCues(r) {
    const cues = r.sc.cues; if (!cues) return;
    for (let i = 0; i < cues.length; i++) {
      const cu = cues[i];
      if (cu.t > r.T) { if (r.fired.has(i) && cu.t > r.T + 0.02) r.fired.delete(i); continue; }
      if (r.fired.has(i)) continue;
      r.fired.add(i);
      if (cu.ghost && r.T < cu.t + (cu.ghost.life ?? 0.4)) { try { ghost(r, cu.ghost, cu.at ?? cu.t, cu.t); } catch (e) { report(e); } }
      if (r.T - cu.t > 0.3 || r.paused) continue;                      // sought past it: not played late
      try {
        if (cu.sfx && opt.sound) sfx(r, cu.sfx, cu);
        if (cu.fn) cu.fn(cx(r));
      } catch (e) { report(e); }
    }
  }
  function sfx(r, name, o) {
    const f = anime.fx?.sfx; if (!f) return;
    const k = r.own ? 1 : 0.6;
    try { f(name, r.own ? null : r.x, r.own ? null : r.y, { v: (o.v ?? 1) * k, pitch: o.pitch ?? 1, verb: o.verb }); } catch { /* (no audio) */ }
  }

  // ---------------------------------------------------------------- ghosts: the real silhouette, left behind
  const GPOOL = [];
  function freeGhost(gh) { if (gh.x) GPOOL.push(gh.x); gh.x = null; }
  function ghost(r, o, atT, t0) {
    if (r.ghosts.length >= 14) { freeGhost(r.ghosts.shift()); }
    const x = GPOOL.pop() || sil.mk();
    // the pose as it was at `atT` (a flash-step leaves the body where it stood): re-solve the proxy for that moment
    const keep = r.bodyT;
    r.bodyT = atT; beginRenderFrame();
    let ok = false;
    const tint = o.col ? (o.tint ?? 0.62) : 0;
    try {
      ok = sil.render(x, anime.anim?.rigFor ? anime.anim.rigFor(r.who) : r.who, tint >= 0.99 ? o.col : null, so);
      if (ok && tint > 0 && tint < 0.99) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-atop'; x.globalAlpha = tint; x.fillStyle = o.col; x.fillRect(0, 0, SIL_W, SIL_H); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    } catch (e) { report(e); }
    r.bodyT = keep; beginRenderFrame();
    if (!ok) { GPOOL.push(x); return; }
    r.ghosts.push({ x, ox: so.x, oy: so.y, T0: t0 ?? r.T, life: o.life ?? 0.4, a0: o.alpha ?? 0.6, add: !!o.add, dx: (o.dx || 0) * r.m, dy: o.dy || 0, vx: (o.vx || 0) * r.m, vy: o.vy || 0, front: !!o.front, hold: o.hold || 0 });
  }
  function drawGhosts(ctx, cam, r, front) {
    for (const gh of r.ghosts) {
      if (gh.front !== front) continue;
      const age = r.T - gh.T0, u = age <= gh.hold ? 0 : (age - gh.hold) / Math.max(0.01, gh.life - gh.hold), a = qa(gh.a0 * (1 - u) * r.K);
      if (a <= 0) continue;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a; if (gh.add) ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(gh.x.canvas, Math.round(gh.ox - cam.x + (gh.dx + gh.vx * age) * PPF), Math.round(gh.oy - cam.y + (gh.dy + gh.vy * age) * PPF));
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- the stage: darkness, a pool of light, grades
  function stageOf(r) {
    if (r.ov) return stageOv(r);
    const S = r.sc.stage || {}, T = r.aborted ? r.abT : r.T, K = r.K * (opt.light ? 1 : 0), st = r.st;
    st.dark = ev(S.dark, T, 0) * K; st.col = S.col || '#06040c'; st.pool = ev(S.pool, T, 46); st.poolSq = S.poolSq ?? 0.74;
    st.bands = 4; st.bandStep = 0.3; st.mono = ev(S.mono, T, 0) * K; st.wash = S.wash ? ev(S.wash.a, T, 0) * K : 0; st.washCol = S.wash?.col || '#b8dcf8';
    st.bars = ev(S.bars, T, 0) * r.K; st.rim = ev(S.rim, T, 0) * r.K; st.rimCol = S.rimCol || r.P.core || '#ffffff'; st.rimW = S.rimW || 1;
    st.heroA = lerp(1, ev(S.heroA, T, 1), r.K); st.vign = ev(S.vign, T, 0) * K; st.vignCol = S.vignCol || '#000000';
    st.floor = ev(S.floor, T, 0) * K; st.floorCol = S.floorCol || r.P.mid || '#8a3ff0'; st.floorR = ev(S.floorR, T, 4);
    st.heroTint = S.heroTint || null; st.heroTintA = S.heroTint ? ev(S.heroTintA, T, 0) * r.K : 0;
    st.on = r.aborted ? r.K > 0.01 : r.T < r.dur + 0.05;
    return st;
  }
  function chestPx(r, cam, z = 3.2) { V2[0] = r.hx * PPF - cam.x; V2[1] = (r.hy - (z + r.hz) * HZ) * PPF - cam.y; return V2; }
  function veil(ctx, cam, r, st) {
    const W = anime.W, Hh = anime.H;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (st.mono > 0.02) { ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = Math.min(1, st.mono); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, Hh); ctx.globalCompositeOperation = 'source-over'; }
    if (st.dark > 0.02) {
      ctx.fillStyle = st.col;
      const pr = st.pool;
      if (!(pr > 2)) { ctx.globalAlpha = Math.min(1, st.dark); ctx.fillRect(0, 0, W, Hh); }
      else {
        const c = chestPx(r, cam, 2.4), cxp = c[0], cyp = c[1], bands = st.bands || 4, stepK = st.bandStep || 0.3;
        ctx.globalAlpha = 1 - Math.pow(1 - Math.min(0.985, st.dark), 1 / bands);
        for (let k = 0; k < bands; k++) {
          const rx = pr * (1 + (bands - 1 - k) * stepK), ry = rx * st.poolSq;
          const y0 = Math.max(0, Math.round(cyp - ry)), y1 = Math.min(Hh, Math.round(cyp + ry));
          if (y0 > 0) ctx.fillRect(0, 0, W, y0);
          if (y1 < Hh) ctx.fillRect(0, y1, W, Hh - y1);
          for (let y = y0; y < y1; y++) {
            const dy = (y - cyp) / ry, hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - dy * dy))), xl = Math.round(cxp - hw), xr = Math.round(cxp + hw);
            if (xl > 0) ctx.fillRect(0, y, xl, 1);
            if (xr < W) ctx.fillRect(xr, y, W - xr, 1);
          }
        }
      }
    }
    if (st.wash > 0.02) { ctx.globalAlpha = Math.min(1, st.wash); ctx.fillStyle = st.washCol; ctx.fillRect(0, 0, W, Hh); }
    ctx.globalAlpha = 1;
  }
  function drawHero(ctx, cam, r, st) {
    if (!opt.hero) return;
    const rig = anime.anim?.rigFor ? anime.anim.rigFor(r.who) : r.who;
    if (!rig?.J?.hip) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    if (st.rim > 0.03) {
      if (sil.render(silA, rig, st.rimCol, so)) {
        const X0 = so.x - cam.x, Y0 = so.y - cam.y, w = st.rimW;
        ctx.globalAlpha = qa(st.rim);
        for (let dx = -w; dx <= w; dx++) for (let dy = -w; dy <= w; dy++) { if (!dx && !dy) continue; if (Math.abs(dx) + Math.abs(dy) > w + (w > 1 ? 1 : 0)) continue; ctx.drawImage(silA.canvas, X0 + dx, Y0 + dy); }
        ctx.globalAlpha = 1;
      }
    }
    if (st.heroA >= 0.995) { anime.engine.drawPlayers(ctx, [rig], cam); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; }
    else if (st.heroA > 0.02 && sil.render(silB, rig, null, so)) { ctx.globalAlpha = st.heroA; ctx.drawImage(silB.canvas, so.x - cam.x, so.y - cam.y); ctx.globalAlpha = 1; }
    if (st.heroTint && st.heroTintA > 0.02 && sil.render(silA, rig, st.heroTint, so)) { ctx.globalAlpha = qa(st.heroTintA); ctx.drawImage(silA.canvas, so.x - cam.x, so.y - cam.y); ctx.globalAlpha = 1; }
  }

  // ---------------------------------------------------------------- the aura: flame grown off the REAL body's outline
  // Read from the player's own silhouette every frame, so it follows whatever he does: raise an arm and the fire
  // climbs off the arm. Drawn BEHIND him (he stays readable), bright at the body, dark at the tips.
  // sc.aura: { k: track 0..1.4, h: px (the tallest tongue), cols: [base .. tip], amp, speed, w (halo px), side }
  const AX = 20, AY = 40, AW = SIL_W + AX * 2, AH = SIL_H + AY;
  let auraCv = null, auraC = null, readC = null;
  const aTop = new Int16Array(SIL_W), aL = new Int16Array(SIL_H), aR = new Int16Array(SIL_H), aEnv = new Int16Array(AW);
  function drawAura(ctx, cam, r) {
    const A = r.sc.aura; if (!A || g.layers.aura === false) return;
    const T = r.aborted ? r.abT : r.T, k = (r.ov ? r.auraK : ev(A.k, T, 0) * r.K) * (opt.light ? 1 : 0); if (k <= 0.03) return;
    const rig = anime.anim?.rigFor ? anime.anim.rigFor(r.who) : r.who;
    if (!rig?.J?.hip || !sil.render(silA, rig, '#ffffff', so)) return;
    if (!auraCv) {
      auraCv = document.createElement('canvas'); auraCv.width = AW; auraCv.height = AH; auraC = auraCv.getContext('2d');
      const rc = document.createElement('canvas'); rc.width = SIL_W; rc.height = SIL_H; readC = rc.getContext('2d', { willReadFrequently: true });
    }
    readC.globalCompositeOperation = 'copy'; readC.drawImage(silA.canvas, 0, 0);
    const d = readC.getImageData(0, 0, SIL_W, SIL_H).data;
    aTop.fill(-1); aL.fill(-1); aR.fill(-1);
    for (let y = 0; y < SIL_H; y++) for (let x = 0, i = y * SIL_W * 4 + 3; x < SIL_W; x++, i += 4) {
      if (d[i] < 128) continue;
      if (aTop[x] < 0) aTop[x] = y;
      if (aL[y] < 0) aL[y] = x;
      aR[y] = x;
    }
    // the envelope the tongues stand on: the body's top edge, spread a few columns either side
    const spread = A.w ?? 3;
    for (let X = 0; X < AW; X++) {
      let best = 999;
      for (let dx = -spread; dx <= spread; dx++) { const x = X - AX + dx; if (x < 0 || x >= SIL_W || aTop[x] < 0) continue; const v = aTop[x] + Math.abs(dx) * 2; if (v < best) best = v; }
      aEnv[X] = best;
    }
    const c = auraC, cols = A.cols || [r.P.core, r.P.hot || r.P.core, r.P.mid, r.P.deep || r.P.mid], n = cols.length;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, AW, AH);
    const t = T * (A.speed ?? 1), Hm = (A.h ?? 16) * k, amp = A.amp ?? 2.2, sd = r.seed & 255;
    // tongues off the top edge
    for (let X = 0; X < AW; X++) {
      const y0 = aEnv[X]; if (y0 > 900) continue;
      const n1 = 0.5 + 0.5 * Math.sin(X * 0.47 + t * 6.1 + sd), n2 = 0.5 + 0.5 * Math.sin(X * 1.13 - t * 9.7 + sd * 2), n3 = 0.5 + 0.5 * Math.sin(X * 0.21 + t * 3.3);
      const h = Math.round(Hm * (0.3 + 0.7 * n1 * n1) * (0.55 + 0.45 * n2) * (0.7 + 0.3 * n3)); if (h < 1) continue;
      for (let j = -3; j < h; j++) {
        const v = j < 0 ? 0 : j / h, xo = Math.round(Math.sin(j * 0.42 - t * 11 + X * 0.16) * amp * v * v), py = y0 + AY - j, px = X + xo;
        if (v > 0.62 && ((px + py + ((t * 12) | 0)) & 1)) continue;                 // (dithered tips)
        c.fillStyle = cols[Math.min(n - 1, (v * n * 0.999) | 0)]; c.fillRect(px, py, 1, 1);
      }
    }
    // the sides: a short fringe licking outward, row by row
    const side = (A.side ?? 4) * Math.min(1, k);
    for (let y = 0; y < SIL_H; y++) {
      if (aL[y] < 0) continue;
      const f1 = 0.5 + 0.5 * Math.sin(y * 0.6 - t * 10 + sd), f2 = 0.5 + 0.5 * Math.sin(y * 0.31 - t * 6.3 + 1.7 + sd);
      const wl = Math.round(1 + side * f1 * f1), wr = Math.round(1 + side * f2 * f2), lift = 1;
      for (let i = 0; i < wl; i++) { const v = i / Math.max(1, wl); if (v > 0.6 && ((i + y) & 1)) continue; c.fillStyle = cols[Math.min(n - 1, (v * n * 0.999) | 0)]; c.fillRect(aL[y] + AX - 1 - i, y + AY - i * lift, 1, 1); }
      for (let i = 0; i < wr; i++) { const v = i / Math.max(1, wr); if (v > 0.6 && ((i + y) & 1)) continue; c.fillStyle = cols[Math.min(n - 1, (v * n * 0.999) | 0)]; c.fillRect(aR[y] + AX + 1 + i, y + AY - i * lift, 1, 1); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = qa(Math.min(1, k * 1.6) * (A.alpha ?? 1));
    ctx.drawImage(auraCv, so.x - cam.x - AX, so.y - cam.y - AY);
    ctx.globalAlpha = 1;
    // (its light: a low glow on the floor under him and a faint one behind the body)
    const l = anime.lctx;
    if (l && A.glow !== false) { g.begin(ctx, l, cam, 'back', r.T, q(), flashK()); g.glow(r.hx, r.hy, 3.2 + r.hz, 15 + 9 * k, cols[Math.min(n - 1, 2)], 0.09 * Math.min(1.2, k), 1.25, 3); g.end(); }
  }

  // ---------------------------------------------------------------- the effect passes
  function items(ctx, cam, r, pass) {
    if (r.sc.fx?.length) itemList(ctx, cam, r, pass, r.sc.fx);
    if (r.fx?.length) itemList(ctx, cam, r, pass, r.fx);
  }
  function itemList(ctx, cam, r, pass, list) {
    const T = r.T, C = cx(r);
    g.begin(ctx, anime.lctx, cam, pass === 'ground' ? 'back' : pass, T, q(), flashK());
    for (const it of list) {
      const p = it.pass || 'front';
      if (pass === 'ground' ? p !== 'ground' : pass === 'back' ? (p === 'front' || p === 'ground') : (p === 'back' || p === 'ground')) continue;
      if (T < it.t || (it.d != null && T >= it.t + it.d)) continue;
      if (it.tag && g.layers[it.tag] === false) continue;
      if (it.tag === 'crater' && !opt.craters) continue;
      try { it.fn(g, T - it.t, C, it); } catch (e) { report(e); it.t = Infinity; }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    g.end();
  }
  // an impact frame: the world gone to one colour, the real body a flat shape, lines out of him
  function impactFrame(ctx, cam, r) {
    const list = r.imp || r.sc.impact; if (!list) return false;
    for (const im of list) {
      if (r.T < im.t || r.T >= im.t + im.d) continue;
      const W = anime.W, Hh = anime.H, n = im.frames ? Math.min(im.frames.length - 1, Math.floor(((r.T - im.t) / im.d) * im.frames.length)) : 0, fr = im.frames ? im.frames[n] : im;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (Q.reducedFlash) { ctx.globalAlpha = 0.3; ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, Hh); ctx.globalAlpha = 1; return true; }
      ctx.globalAlpha = 1; ctx.fillStyle = fr.bg; ctx.fillRect(0, 0, W, Hh);
      if (anime.lctx) { anime.lctx.setTransform(1, 0, 0, 1, 0, 0); anime.lctx.clearRect(0, 0, W, Hh); }      // (a flat frame: no glow over it)
      const c = chestPx(r, cam, 3), px = c[0], py = c[1];
      if (fr.lines) { ctx.fillStyle = fr.lines; const N = im.n || 26, sd = r.seed + n * 7; for (let i = 0; i < N; i++) { const a = (i / N) * TAU + hsh(sd, i, 1) * 0.2, r0 = 26 + hsh(sd, i, 2) * 30, r1 = 400; line(ctx, px + Math.cos(a) * r0, py + Math.sin(a) * r0, px + Math.cos(a) * r1, py + Math.sin(a) * r1, hsh(sd, i, 3) < 0.35 ? 2 : 1); } }
      const rig = anime.anim?.rigFor ? anime.anim.rigFor(r.who) : r.who;
      if (fr.sil && sil.render(silA, rig, fr.sil, so)) ctx.drawImage(silA.canvas, so.x - cam.x, so.y - cam.y);
      if (fr.others) for (const a of foes(r)) { const rg = anime.anim?.rigFor ? anime.anim.rigFor(a) : a; if (sil.render(silB, rg, fr.others, so)) ctx.drawImage(silB.canvas, so.x - cam.x, so.y - cam.y); }
      return true;
    }
    return false;
  }

  const ground = (ctx, cam) => {
    const r = R; if (!r) return;
    const t0 = performance.now();
    g.counts.parts = 0; g.counts.calls = 0;
    const st = stageOf(r);
    if (r.ov) { try { if (r.vis) items(ctx, cam, r, 'ground'); } catch (e) { report(e); } ctx.setTransform(1, 0, 0, 1, -cam.x, -cam.y); ctx.globalAlpha = 1; r.ms = performance.now() - t0; return; }
    try { items(ctx, cam, r, 'ground'); if (!st.on) items(ctx, cam, r, 'back'); } catch (e) { report(e); }
    ctx.setTransform(1, 0, 0, 1, -cam.x, -cam.y); ctx.globalAlpha = 1;
    r.ms = performance.now() - t0;
  };
  const air = (ctx, cam) => {
    const r = R; if (!r) return;
    const t0 = performance.now();
    try {
      const st = r.st;
      if (r.ov) airOv(ctx, cam, r, st);
      else if (st.on) {
        veil(ctx, cam, r, st);
        if (st.floor > 0.02) { g.begin(ctx, anime.lctx, cam, 'back', r.T, q(), flashK()); g.floorLight(r.hx, r.hy, st.floorR, st.floorCol, st.floor); g.end(); }
        items(ctx, cam, r, 'back');
        drawGhosts(ctx, cam, r, false);
        drawAura(ctx, cam, r);
        drawHero(ctx, cam, r, st);
      }
      if (!r.ov) {
        items(ctx, cam, r, 'front');
        drawGhosts(ctx, cam, r, true);
        impactFrame(ctx, cam, r);
      }
    } catch (e) { report(e); }
    ctx.setTransform(1, 0, 0, 1, -cam.x, -cam.y); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (anime.lctx) { anime.lctx.setTransform(1, 0, 0, 1, -cam.x, -cam.y); anime.lctx.globalAlpha = 1; }
    stats.ms = (r.ms || 0) + performance.now() - t0; stats.maxMs = Math.max(stats.maxMs, stats.ms); stats.parts = g.counts.parts; stats.calls = g.counts.calls; stats.frames++;
  };

  // ---------------------------------------------------------------- the camera (applied to the finished frame)
  const LN = { z: 1, ox: 0, oy: 0, roll: 0, fx: 0, fy: 0, sx: 0, sy: 0 };
  function lensOf(r) {
    const L = r.sc.lens || {}, T = r.aborted ? r.abT : r.T, k = camK() * r.K * (r.own ? 1 : 0.5), cam = anime.cam;
    const z = ev(L.z, T, 1), fz = ev(L.fz, T, 3.3);
    LN.z = 1 + (z - 1) * k; LN.ox = r.m * ev(L.ox, T, 0) * k; LN.oy = ev(L.oy, T, 0) * k; LN.roll = Q.reducedMotion ? 0 : r.m * ev(L.roll, T, 0) * k;
    const fk = L.follow ?? 1;
    LN.fx = (r.x + (r.hx - r.x) * fk) * PPF - cam.x; LN.fy = (r.y + (r.hy - r.y) * fk - (fz + r.hz * (L.followZ ?? 0.6)) * HZ) * PPF - cam.y;
    let sx = 0, sy = 0, sr = 0;
    const sk = shakeScale() * r.K * (r.own ? 1 : 0.5) * (opt.camera ? 1 : 0);
    if (sk > 0 && r.sc.shake) for (const im of r.sc.shake) {
      const tau = r.T - im.t; if (tau < 0 || tau > 2.5) continue;
      const e = im.amp * Math.exp(-im.d * tau), w = Math.sin(TAU * im.f * tau + (im.ph || 0)), ang = im.ang ?? Math.PI / 2;
      sx += e * w * Math.cos(ang) * r.m; sy += e * w * Math.sin(ang) + (im.f2 ? e * 0.35 * Math.sin(TAU * im.f2 * tau) : 0);
      if (im.roll) sr += im.roll * Math.exp(-im.d * tau) * Math.sin(TAU * im.f * 0.5 * tau) * r.m;
    }
    LN.sx = sx * sk; LN.sy = sy * sk; LN.roll += Q.reducedMotion ? 0 : sr * sk;
    return LN;
  }

  // ---------------------------------------------------------------- the top overlay: bars, flashes, lines, the title
  function ensureTop() {
    if (top || typeof document === 'undefined') return top;
    const game = anime.ctx?.canvas; if (!game?.style) return null;
    const cv = document.createElement('canvas');
    cv.id = 'live-top'; cv.setAttribute('aria-hidden', 'true');
    Object.assign(cv.style, { position: 'fixed', left: '0px', top: '0px', pointerEvents: 'none', zIndex: '7', display: 'none', imageRendering: 'pixelated' });
    document.body.appendChild(cv);
    const c = cv.getContext('2d'); if (!c) { cv.remove(); return null; }
    top = { cv, c, shown: false, game };
    return top;
  }
  function showTop(on) { if (!top || top.shown === on) return; top.shown = on; top.cv.style.display = on ? 'block' : 'none'; }
  function fitTop() {
    const gm = top.game;
    if (top.cv.width !== gm.width || top.cv.height !== gm.height) { top.cv.width = gm.width; top.cv.height = gm.height; top.c.imageSmoothingEnabled = false; }
    if (top.cv.style.width !== gm.style.width) top.cv.style.width = gm.style.width;
    if (top.cv.style.height !== gm.style.height) top.cv.style.height = gm.style.height;
  }
  // the hero's place on the (unzoomed) overlay, through the lens
  function heroOnTop(r) {
    const cam = anime.cam, S = lens.state, gm = anime.ctx.canvas, s = (parseFloat(gm.style.width) || gm.width) / gm.width;
    const c = chestPx(r, cam, 3), lx = c[0], ly = c[1];
    if (!S.on) { V2[0] = lx; V2[1] = ly; return V2; }
    V2[0] = (S.tx + S.z * s * lx) / s; V2[1] = (S.ty + S.z * s * ly) / s;
    return V2;
  }
  function drawTop(r) {
    const sc = r.sc, st = r.st, T = r.T;
    let any = st.bars > 0.004 || st.vign > 0.02;
    const act = (it) => T >= it.t && T < it.t + it.d;
    const fl = (sc.flash || []).find(act), stb = (sc.strobe || []).find(act), ln = (sc.lines || []).find(act);
    const ti = opt.titles && sc.title && T >= sc.title.t && T < sc.title.t + sc.title.d ? sc.title : null;
    if (fl || stb || ln || ti) any = true;
    if (!any) { if (top) showTop(false); return; }
    if (!ensureTop()) return;
    fitTop(); showTop(true);
    const c = top.c, W = top.cv.width, Hh = top.cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, W, Hh);
    if (st.vign > 0.02) {
      c.fillStyle = st.vignCol;
      c.globalAlpha = 1 - Math.pow(1 - Math.min(0.95, st.vign), 1 / 4);
      for (let k = 0; k < 4; k++) {
        const rx = W * (0.62 + k * 0.075), ry = Hh * (0.6 + k * 0.085), cy0 = Hh / 2;
        for (let y = 0; y < Hh; y++) { const dy = (y - cy0) / ry, hw = dy * dy >= 1 ? 0 : Math.round(rx * Math.sqrt(1 - dy * dy)), xl = Math.round(W / 2 - hw); if (xl > 0) { c.fillRect(0, y, xl, 1); c.fillRect(W - xl, y, xl, 1); } }
      }
      c.globalAlpha = 1;
    }
    if (ln && !Q.reducedMotion) {
      const p = heroOnTop(r), px = p[0], py = p[1], N = ln.n || 34, qt = Math.floor(T * 24), u = (T - ln.t) / ln.d, a = (ln.a ?? 1) * Math.min(1, u * 6, (1 - u) * 5);
      c.fillStyle = ln.col || '#000000'; c.globalAlpha = qa(a);
      for (let i = 0; i < N; i++) {
        const ang = (i / N) * TAU + hsh(qt, i, 1) * 0.25, r0 = (ln.inner ?? 0.3) * Hh * (0.8 + hsh(qt, i, 2) * 0.5), r1 = W;
        line(c, px + Math.cos(ang) * r0, py + Math.sin(ang) * r0, px + Math.cos(ang) * r1, py + Math.sin(ang) * r1, hsh(qt, i, 3) < 0.3 ? 2 : 1);
      }
      c.globalAlpha = 1;
    }
    if (stb && !Q.reducedFlash) {
      const qt = Math.floor((T - stb.t) * (stb.rate || 30)), sd = r.seed + qt * 13;
      c.fillStyle = stb.cols[qt % stb.cols.length]; c.globalAlpha = stb.a ?? 1; c.fillRect(0, 0, W, Hh);
      const nb = stb.n || 9;
      for (let i = 0; i < nb; i++) { c.fillStyle = stb.cols[(qt + 1 + Math.floor(hsh(sd, i, 1) * stb.cols.length)) % stb.cols.length]; const x = Math.round(hsh(sd, i, 2) * W), w = Math.round(2 + hsh(sd, i, 3) ** 2 * W * 0.14); if (stb.horiz) c.fillRect(0, Math.round(hsh(sd, i, 2) * Hh), W, Math.round(1 + hsh(sd, i, 3) ** 2 * Hh * 0.1)); else c.fillRect(x, 0, w, Hh); }
      c.globalAlpha = 1;
    }
    if (fl) { const u = (T - fl.t) / fl.d; c.globalAlpha = Math.min(flashK(), fl.col === '#000000' ? 1 : 0.88, (fl.a ?? 1) * (fl.fade ? 1 - u : 1)); /* never a blank white screen */ c.fillStyle = fl.col || '#ffffff'; c.fillRect(0, 0, W, Hh); c.globalAlpha = 1; }
    if (st.bars > 0.004) { const bh = Math.round(st.bars * Hh); c.fillStyle = '#000000'; c.fillRect(0, 0, W, bh); c.fillRect(0, Hh - bh, W, bh); }
    if (ti) {
      const lt = T - ti.t, out = ti.d - lt, img = pixelText(ti.text, ti.pal || ['#ffffff', r.P.bright || '#ffd23a'], { bold: true });
      let k = ti.scale ?? 3; k = Math.max(1, Math.min(k, Math.floor((W - 16) / img.width)));
      const e = Q.reducedMotion ? 1 : EASE.back(sat(lt / 0.16)), slide = Math.round((1 - e) * 40) * (ti.from ?? -1);
      const x = Math.round(W * (ti.x ?? 0.5) - (img.width * k) / 2) + slide, y = Math.round(Hh * (ti.y ?? 0.78) - (img.height * k) / 2);
      c.globalAlpha = qa(Math.min(1, lt / 0.08, out / 0.2));
      if (ti.bar) { c.fillStyle = ti.bar; c.fillRect(x - 4, y + img.height * k + 2, Math.round((img.width * k + 8) * sat(lt / 0.25)), 2); }
      c.drawImage(img, x, y, img.width * k, img.height * k);
      if (ti.sub) { const im2 = pixelText(ti.sub, ti.subPal || ['#ffffff', '#c9c4d6']); c.drawImage(im2, Math.round(W * (ti.x ?? 0.5) - im2.width / 2), y + img.height * k + 7); }
      c.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- hooks
  // the HUD steps aside while the camera is in: the world is kept before the HUD draws and put back over it
  let hudOffNow = false;
  function hudClass(on) {
    if (on === hudOffNow) return; hudOffNow = on;
    try { document.body.classList.toggle('live-cine', on); } catch { /* (no page) */ }
  }
  if (typeof document !== 'undefined' && !document.getElementById('live-css')) {
    const st = document.createElement('style'); st.id = 'live-css';
    st.textContent = 'body.live-cine .an:not(.an-pick){display:none}';
    document.head.appendChild(st);
  }
  const screen0 = (ctx, W, Hh) => {
    const r = R; hudK = 0;
    if (!r) { hudClass(false); return; }
    const z = r.sc.lens ? ev(r.sc.lens.z, r.aborted ? r.abT : r.T, 1) : 1;
    hudK = sat(Math.max((z - 1) / 0.12, r.st.bars / 0.03)) * r.K;
    hudClass(hudK > 0.02);
    if (hudK <= 0.02) return;
    if (!hudBuf) { hudBuf = document.createElement('canvas'); }
    if (hudBuf.width !== W || hudBuf.height !== Hh) { hudBuf.width = W; hudBuf.height = Hh; }
    const b = hudBuf.getContext('2d'); b.globalCompositeOperation = 'copy'; b.drawImage(ctx.canvas, 0, 0); b.globalCompositeOperation = 'source-over';
  };
  const post0 = (ctx) => {
    const r = R; if (!r) return;
    if (hudK > 0.02 && hudBuf) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = hudK; ctx.drawImage(hudBuf, 0, 0); ctx.globalAlpha = 1; }
  };
  const postLast = () => {
    const r = R; if (!r) return;
    if (r.ov) { if (lens.on) lens.clear(); if (top) showTop(false); return; }
    try { lens.apply(lensOf(r)); drawTop(r); } catch (e) { report(e); }
  };
  HK.frame.push((dt) => { try { tick(dt); } catch (e) { report(e); } });
  HK.draw.ground.push(ground);
  HK.draw.air.unshift(air);
  HK.draw.screen.unshift(screen0);
  HK.post.unshift(post0);
  HK.post.push(postLast);
  if (typeof addEventListener === 'function') addEventListener('resize', () => { if (!R) lens.clear(); });

  // ---------------------------------------------------------------- the Styles' own awakening cinematics hand over
  // Their definitions keep what the game needs (length, freeze, holds, logic events, skip keys, onEnd); what they DREW
  // (panels, drawn eyes, manga frames, pixel-court shots, their timed sounds) is dropped and the live script plays.
  const A = anime.anim;
  const idOf = (def) => { const id = def && opt.enabled ? CINE_STYLE[def.name] : null; return id && SCRIPTS[id] ? id : null; };
  if (A?.playCine) {
    const playCine0 = A.playCine;
    A.playCine = (def, extra) => {
      const id = idOf(def); if (!id || !def.who) return playCine0(def, extra);
      const c = playCine0(liveCineDef(def), extra);
      play(id, def.who, { bind: c, kind: 'awaken' });
      return c;
    };
  }
  const D = A?.director;
  if (D?.play) {
    const play0 = D.play;
    D.play = (def) => {
      const id = idOf(def), who = def?.cast?.self;
      if (!id || !who) {
        const tl0 = play0(def);                                   // (any other timeline: untouched; the ultimates only watch it)
        try { api.tlStarted?.(tl0, def); } catch (e) { report(e); }
        return tl0;
      }
      const tl = play0(liveTimelineDef(def));
      if (tl && tl.ok !== false) play(id, who, { bind: tl, kind: 'awaken' });
      return tl;
    };
  }

  const api = {
    __live: true, play, stop: () => stop(true), abort,
    seek(t) { if (R) { R.T = Math.max(0, t); R.aborted = false; R.K = 1; } },
    pause(on = true) { if (R) R.paused = !!on; },
    speed(k) { if (R) R.speed = Math.max(0, +k || 0); },
    hudOff: () => hudOffNow, addScript,
    ult: { start: playOv, beat: beatOv, end: endOv, soft: softOv },
    state: () => (R ? { ov: !!R.ov, beats: R.beats || 0, items: R.fx?.length || 0, env: R.env ?? 1, vis: R.vis ?? 1, outT: R.outT ?? null, tag: R.tag || null, id: R.id, T: R.T, dur: R.dur, end: R.end, paused: R.paused, speed: R.speed, own: R.own, kind: R.kind, aborted: R.aborted, ghosts: R.ghosts.length, lens: { ...lens.state }, stage: { ...R.st } } : null),
    owns: (styleId) => !!(opt.enabled && SCRIPTS[styleId]),
    get run() { return R; }, scripts: SCRIPTS, layers: g.layers, opt, stats, g, lens,
  };
  CX.live = api;
  anime.live = api;
  try { api.ultimates = installUlt(anime, api); } catch (e) { report(e); }
  return api;
}
