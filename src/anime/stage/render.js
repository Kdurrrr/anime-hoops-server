// The stages' render part (directive 11, W3): browser only (canvases, the street game's drawing modules). Node never
// loads it: stage/index.js imports it on demand.
//
//   createStageRenderer(stage | id, opts?) -> R       for a render loop that draws the layers itself (wave 2):
//     R.ground                         the stage's painted floor, WORLD-sized at 8 px / ft (the street game's scale)
//     R.background(ctx, view, t)       before the ground, screen transform (the forest's valley below the cliff; the
//                                      forest's ground is see-through over the drop). R.hasBackground says if it draws.
//     R.afterGround(ctx, lctx, view, t)   right after the ground, camera transform (the beach's sea and towels)
//     R.shadows(sctx, view, t)         into the shadow buffer, camera transform (trees, palms, rocks, structures...)
//     R.drawables(view, t)             [{ y, draw(ctx) }] to depth-sort with the players (camera transform)
//     R.overhead(ctx, view, t, see, mask?)   over everyone, camera transform: crowns / palm canopies / the pavilion's
//                                      roof, see-through where they'd hide a `see` point ({ x, y, z } in feet)
//     R.lights(lctx, view, t, cam)     into the additive light buffer, camera transform
//     R.update(dt, t, { athletes, view, frameNo })   wind, grass, cars, gulls, wildlife, ambient particles
//     R.releaseGround()                frees R.ground early (a caller that copied it elsewhere)
//     R.dispose()                      releases its canvas, puts the shadow direction back
//   opts: { hour, sun: false (leave config SUN alone), ground: false (no ground canvas: the court in a page that
//           already paints the arena's floor), cache (keep the painted floor for the next visit: on by default for the
//           forest, whose floor takes ~3.5 s to paint; one canvas per stage at most, dropStageCache() frees them) }
//   view = { x0, y0, x1, y1 } in feet (+ optional cam {x, y} px, W, H; derived from x0/y0/x1/y1 when absent)
//
//   installStageHooks(anime, stage, opts?) -> { renderer, dispose() }   (stage/index.js installStage: the one-line
//     wiring) draws R through a page's existing anime.hooks: the floor is painted into the page's own ground canvas
//     (arena.js buildArenaGround registers it), the valley and the props' shadows go in the draw.ground hook, the
//     props are depth-sorted against the players through draw.ground / draw.under / draw.air, and overhead + lights go
//     in draw.air. Limits of the hook path (wave 2's own loop has none): the page's camera stays clamped to its own
//     box (main.js: the arena +-14 ft), the props' shadows are composited apart from the players' (same 0.35).
//
// Time of day: a fixed pleasant hour per stage (beach 16.0, forest 15.0). The sky is SWAPPED IN only while a stage
// draws or updates and swapped back after: athlete/condition.js reads sky.sunElev / sky.night (the sim must never see a
// client's sky). No weather runs (wind stays 1: the nets are sim; no rain: puddles change traction in the street game).
// The shadow direction (config SUN, drawing only) is set to the stage's sun while the renderer lives.
// Not drawn: the forest's light shafts (rays.js needs the street game's WebGL compositor), ambient people and dogs,
// the street game's day/night tint (the anime pages have no compositor). The hoops keep the beach's new colours in the
// forest (hoop.js picks them by the ?map= flag).
import { PPF, SUN } from '../../config.js';
import { sky, updateSky } from '../../sky.js';
import { ambientEmit } from '../../particles.js';
import { buildArenaGround, paintArenaGround, pageGrounds } from '../arena.js';
import { beach, initBeach } from '../../maps/beach/index.js';
import { forest, buildForestGround } from '../../maps/forest/index.js';
import { getStage, STATS } from './index.js';

export const HOURS = Object.freeze({ beach: 16.0, forest: 15.0 });

// ---------------------------------------------------------------- the stage's sky, swapped in around its drawing only
function stageSky(hour) {
  const keys = Object.keys(sky), saved = {}, mine = {}, sunWas = { x: SUN.x, y: SUN.y };
  for (const k of keys) saved[k] = sky[k];
  sky.hour = hour; sky.paused = true; updateSky(0);
  for (const k of keys) mine[k] = sky[k];
  const sun = { x: SUN.x, y: SUN.y };
  for (const k of keys) sky[k] = saved[k];
  SUN.x = sunWas.x; SUN.y = sunWas.y;
  let depth = 0;
  const out = {};
  return {
    sun,
    run(fn) {
      if (depth++ === 0) for (const k of keys) { out[k] = sky[k]; sky[k] = mine[k]; }
      try { return fn(); } finally { if (--depth === 0) for (const k of keys) sky[k] = out[k]; }
    },
  };
}

const camOf = (view) => view.cam || { x: Math.round(view.x0 * PPF), y: Math.round(view.y0 * PPF) };
const sizeOf = (view) => ({ W: view.W ?? Math.round((view.x1 - view.x0) * PPF), H: view.H ?? Math.round((view.y1 - view.y0) * PPF) });
const release = (cv) => { if (cv) { cv.width = 0; cv.height = 0; } };
// painted floors kept for the next visit (one per stage id, never more)
const GROUND_CACHE = new Map();
// (I1, directive 11) paints a stage's floor into the cache ahead of its first visit - the forest's takes ~3.5 s of main
// thread (src/maps/forest builds it in one go; it can't be sliced from here). -> true if it painted now
export function prepaintStage(stageOrId) {
  const id = getStage(stageOrId).id;
  if (id !== 'forest' || GROUND_CACHE.has(id)) return false;
  createStageRenderer(id, { sun: false, cache: true }).dispose();     // (the cached floor stays; the rest is freed)
  return true;
}
export const stagePainted = (stageOrId) => GROUND_CACHE.has(getStage(stageOrId).id);
export function dropStageCache() { for (const cv of GROUND_CACHE.values()) { release(cv); STATS.cached--; } GROUND_CACHE.clear(); }

export function createStageRenderer(stageOrId, opts = {}) {
  const stage = getStage(stageOrId), id = stage.id;
  const owned = [];
  const own = (cv) => { owned.push(cv); STATS.canvases++; return cv; };
  const env = id === 'court' ? null : stageSky(opts.hour ?? HOURS[id]);
  const scope = env ? (fn) => env.run(fn) : (fn) => fn();
  const sunWas = { x: SUN.x, y: SUN.y };
  if (env && opts.sun !== false) { SUN.x = env.sun.x; SUN.y = env.sun.y; }
  let ground = null;
  const paint = () => (id === 'beach' ? scope(() => beach.ground()) : id === 'forest' ? scope(() => buildForestGround()) : buildArenaGround({ page: false }));
  if (id === 'beach') initBeach(); else if (id === 'forest') forest.init();
  if (opts.ground !== false) {
    if (opts.cache ?? id === 'forest') {
      ground = GROUND_CACHE.get(id) || null;
      if (!ground) { ground = paint(); GROUND_CACHE.set(id, ground); STATS.cached = (STATS.cached || 0) + 1; }
    } else ground = own(paint());
  }
  STATS.renderers++;
  let disposed = false;
  const wrap = (it) => ({ ...it, y: it.y, draw: (c) => scope(() => it.draw(c)) });
  // (the forest's ambient spawner reads a view: kept off the beach's sea line, which particles.js takes from the page's flag)
  const clipView = (v) => (id === 'forest' ? { ...v, y1: Math.min(v.y1, 160) } : v);

  const R = {
    id, stage, ground, hasBackground: id === 'forest',
    background(ctx, view, t) {
      if (disposed || id !== 'forest') return;
      const cam = camOf(view), { W, H } = sizeOf(view);
      scope(() => forest.background(ctx, cam, W, H, t, { wet: 0 }));
    },
    afterGround(ctx, lctx, view, t) {
      if (disposed || id !== 'beach') return;
      const cam = camOf(view), { W, H } = sizeOf(view);
      scope(() => beach.afterGround(ctx, lctx, t, cam, W, H));
    },
    shadows(sctx, view, t) {
      if (disposed) return;
      if (id === 'beach') scope(() => beach.shadows(sctx, view, t));
      else if (id === 'forest') scope(() => forest.shadows(sctx, view, t));
    },
    drawables(view, t) {
      if (disposed || id === 'court') return [];
      const list = scope(() => (id === 'beach' ? beach.drawables(view, t) : forest.drawables(view, t)));
      return list.map(wrap);
    },
    overhead(ctx, view, t, see = [], mask = null) {
      if (disposed) return;
      if (id === 'beach') scope(() => beach.overhead(ctx, view, t, see.some((p) => beach.underRoof(p.x, p.y))));
      else if (id === 'forest') scope(() => forest.overhead(ctx, view, t, see, mask));
    },
    lights(lctx, view, t, cam) {
      if (disposed) return;
      if (id === 'beach') scope(() => beach.lights(lctx, t));
      else if (id === 'forest') scope(() => forest.lights(lctx, view, t, cam || camOf(view)));
    },
    update(dt, t, { athletes = [], view = null, frameNo = 0 } = {}) {
      if (disposed || id === 'court' || !view) return;
      const movers = athletes.map((a) => ({ x: a.pos.x, y: a.pos.y, vx: a.vel?.x || 0, vy: a.vel?.y || 0 }));
      if (id === 'beach') {
        const pushers = athletes.flatMap((a) => [{ x: a.pos.x, y: a.pos.y, r: 1.6 }, ...(a.feet || []).map((f) => ({ x: f.x, y: f.y, r: 1.1 }))]);
        scope(() => beach.update(dt, t, { movers, pushers, crossers: athletes.map((a) => a.pos), view, frameNo, sky }));
      } else {
        scope(() => { forest.update(dt, t, movers, view); ambientEmit(dt, t, clipView(view), sky, forest.leafSources); });
      }
    },
    stats: () => ({ id, canvases: owned.filter((c) => c.width).length, disposed }),
    releaseGround() { const i = owned.indexOf(R.ground); if (i >= 0) { owned.splice(i, 1); STATS.canvases--; release(R.ground); } R.ground = null; },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const cv of owned) { if (cv.width) STATS.canvases--; release(cv); }
      owned.length = 0;
      if (env && opts.sun !== false) { SUN.x = sunWas.x; SUN.y = sunWas.y; }
      STATS.renderers--;
    },
  };
  return R;
}

// ---------------------------------------------------------------- the hook path (a page's existing anime.hooks)
export function installStageHooks(anime, stageOrId, opts = {}) {
  const stage = getStage(stageOrId), H = anime.hooks;
  if (!H) throw new Error('installStageHooks: the anime object has no hooks');
  // (the court: the page's own floor is the arena's already - no canvas of the stage's at all)
  const R = createStageRenderer(stage, { ...opts, ground: stage.id !== 'court' });
  const added = [], scratch = [];
  const add = (list, f) => { list.push(f); added.push([list, f]); STATS.hooks++; };
  const mk = () => { const cv = document.createElement('canvas'); scratch.push(cv); STATS.canvases++; return cv; };
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;

  // the floor: painted into the page's own ground canvases (the court's floor comes back on dispose)
  const paintPage = (src) => {
    for (const cv of pageGrounds()) {
      if (!src) { paintArenaGround(cv); continue; }
      const g = cv.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0);
    }
  };
  // (copied into the page's canvas, the stage's own copy goes: the valley's mask reads the page's from now on)
  const floor = pageGrounds()[0] || null;
  if (stage.id !== 'court') { paintPage(R.ground); if (floor) R.releaseGround(); }
  const mask = () => floor || R.ground;

  if (stage.id === 'court') {
    let gone = false;
    return { renderer: R, stage, stats: () => ({ hooks: 0, scratch: 0, ...R.stats() }), dispose() { if (!gone) { gone = true; R.dispose(); } } };
  }
  const shCv = mk(), sh = shCv.getContext('2d'), bgCv = R.hasBackground ? mk() : null, bg = bgCv?.getContext('2d');
  const fit = (cv, W, H) => { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; cv.getContext('2d').imageSmoothingEnabled = false; } };
  const viewOf = () => { const c = anime.cam || { x: 0, y: 0 }, W = anime.W || 480, H = anime.H || 270; return { x0: c.x / PPF, y0: c.y / PPF, x1: (c.x + W) / PPF, y1: (c.y + H) / PPF, cam: c, W, H }; };
  const athletes = () => anime.world?.athletes || [];
  let items = [], k = 0, frameNo = 0;
  const toCam = (c, cam) => c.setTransform(1, 0, 0, 1, -cam.x, -cam.y);
  const drawUpTo = (c, cam, y) => { while (k < items.length && items[k].y < y) { toCam(c, cam); items[k++].draw(c); } };

  {
    add(H.frame, (dt) => { frameNo++; R.update(dt, now(), { athletes: athletes(), view: viewOf(), frameNo }); });
    add(H.draw.ground, (c, cam, view0) => {
      const t = now(), view = { ...(view0 || viewOf()), cam, W: anime.W, H: anime.H };
      if (bgCv) {
        // the valley, only where the floor is see-through (the page painted its fill there)
        fit(bgCv, anime.W, anime.H);
        bg.setTransform(1, 0, 0, 1, 0, 0); bg.globalCompositeOperation = 'source-over'; bg.clearRect(0, 0, bgCv.width, bgCv.height);
        R.background(bg, view, t);
        bg.globalCompositeOperation = 'destination-out'; bg.drawImage(mask(), -cam.x, -cam.y); bg.globalCompositeOperation = 'source-over';
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgCv, 0, 0); c.restore();
      }
      toCam(c, cam); R.afterGround(c, anime.lctx || c, view, t);
      fit(shCv, anime.W, anime.H);
      sh.setTransform(1, 0, 0, 1, 0, 0); sh.clearRect(0, 0, shCv.width, shCv.height); toCam(sh, cam);
      R.shadows(sh, view, t);
      sh.setTransform(1, 0, 0, 1, 0, 0);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.35; c.drawImage(shCv, 0, 0); c.restore();
      // the props, depth-sorted: those behind every player now, the rest between the players' groups and after them
      items = R.drawables(view, t).sort((a, b) => a.y - b.y); k = 0;
      const ys = athletes().map((a) => a.pos.y);
      drawUpTo(c, cam, ys.length ? Math.min(...ys) : Infinity);
      toCam(c, cam);
    });
    add(H.draw.under, (c, rigs, cam) => {
      if (!rigs?.length || !cam) return;
      drawUpTo(c, cam, Math.max(...rigs.map((r) => r.pos?.y ?? -Infinity)));
      c.setTransform(1, 0, 0, 1, 0, 0);
    });
    add(H.draw.air, (c, cam, view0) => {
      const t = now(), view = { ...(view0 || viewOf()), cam, W: anime.W, H: anime.H };
      drawUpTo(c, cam, Infinity); items = []; k = 0;
      toCam(c, cam);
      const see = [...athletes().map((a) => ({ x: a.pos.x, y: a.pos.y, z: 3.5 })), ...(anime.balls || []).filter((b) => !b.heldBy).map((b) => ({ x: b.x, y: b.y, z: b.z }))];
      R.overhead(c, view, t, see, null);
      const L = anime.lctx;
      if (L) { L.save(); toCam(L, cam); R.lights(L, view, t, cam); L.restore(); }
      toCam(c, cam);
    });
  }

  let gone = false;
  return {
    renderer: R, stage,
    stats: () => ({ hooks: added.length, scratch: scratch.filter((c) => c.width).length, ...R.stats() }),
    dispose() {
      if (gone) return;
      gone = true;
      for (const [list, f] of added) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); STATS.hooks--; }
      added.length = 0;
      paintPage(null);
      for (const cv of scratch) { STATS.canvases--; release(cv); }
      scratch.length = 0;
      R.dispose();
    },
  };
}
