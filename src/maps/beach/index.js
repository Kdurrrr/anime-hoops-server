// The beach (South Beach park, the street game's default map) as one set of hooks, like src/maps/forest/index.js.
// The street game draws the beach itself, layer by layer, in src/main.js (render / frameBody); this module calls the
// same modules the same way, so another page can draw the beach without copying main.js (the anime game's Beach
// stage: src/anime/stage/render.js). src/main.js does not import it - the street game is unchanged.
//
//   init()                              the modules' one-time builds (grass blades, hotel facades, gulls): once a page
//   ground()                            the painted park (ground.js buildGround + the grass patches' rooty ground)
//   update(dt, t, { movers, pushers, crossers, view, frameNo, sky })
//                                       cars, gulls, tall grass, bushes, palm and bush sprites, ambient particles
//   afterGround(ctx, lctx, t, cam, W, H)   the sea (water.js: in the camera transform) and the towels
//   shadows(sctx, view, t)              structures, palms, bushes, the beach's things, cars, gulls, clouds
//   drawables(view, t)                  [{ y, draw(ctx) }] to depth-sort with people (camera transform)
//   overhead(ctx, view, t, under)       palm canopies, the pavilion's roof (see-through when someone is under it), gulls
//   lights(lctx, t)                     lamps, windows, cars, the beach's lights
//
// world.js builds the park only when the page is the beach (?map= unset): on a ?map=forest page there is no park to
// draw (AVAILABLE is false) and the hooks draw nothing.
import { FOREST } from '../../config.js';
import { PALMS, PAVILION } from '../../world.js';
import { buildGround } from '../../ground.js';
import { drawWater } from '../../water.js';
import { updateFoliage, foliageDrawables, drawPalmCanopy, palmShadows, bushShadows, pushBushes } from '../../foliage.js';
import { structureDrawables, structureShadows, structureLights, drawPavilionRoof } from '../../structures.js';
import { initBuildings, buildingDrawables, buildingLights, updateCars, carDrawables, carLights, carShadows } from '../../buildings.js';
import { beachDrawables, drawTowels, beachShadows, beachLights } from '../../beach.js';
import { initGrass, paintGrassGround, updateGrass, grassDrawables } from '../../grass.js';
import { ambientEmit } from '../../particles.js';
import { makeGulls, updateGulls, drawGullShadows, groundGullDrawables, drawFlyingGulls } from '../../gulls.js';
import { cloudShadows } from '../../weather.js';

export const AVAILABLE = !FOREST;
let gulls = null;

export function initBeach() {
  if (gulls || !AVAILABLE) return;
  initGrass(); initBuildings(); gulls = makeGulls();       // (module-wide lists: building them twice would double them)
}

export const beach = {
  init: initBeach,
  ground() {
    initBeach();
    const cv = buildGround();
    if (AVAILABLE) paintGrassGround(cv.getContext('2d'));
    return cv;
  },
  update(dt, t, { movers = [], pushers = [], crossers = [], view, frameNo = 0, sky } = {}) {
    if (!AVAILABLE || !view) return;
    initBeach();
    updateGulls(gulls, dt, t, movers);
    updateGrass(dt, t, pushers, view);
    pushBushes(movers.map((m) => ({ x: m.x, y: m.y, speed: Math.hypot(m.vx || 0, m.vy || 0) })), dt);
    updateCars(dt, crossers);
    if (sky) ambientEmit(dt, t, view, sky, PALMS);
    updateFoliage(t, frameNo, view);
  },
  afterGround(ctx, lctx, t, cam, W, H) { if (!AVAILABLE) return; drawWater(ctx, lctx, t, cam, W, H); drawTowels(ctx); },
  shadows(sctx, view, t) {
    if (!AVAILABLE) return;
    structureShadows(sctx); palmShadows(sctx, t, view); bushShadows(sctx, view); beachShadows(sctx); carShadows(sctx); drawGullShadows(sctx, gulls || []);
    cloudShadows(sctx, t);
  },
  drawables(view, t) {
    if (!AVAILABLE) return [];
    return [
      ...buildingDrawables(view), ...carDrawables(view), ...structureDrawables(view, t), ...beachDrawables(view, t),
      ...foliageDrawables(view, t), ...grassDrawables(view), ...groundGullDrawables(gulls || []),
    ];
  },
  overhead(ctx, view, t, under = false) {
    if (!AVAILABLE) return;
    for (const p of PALMS) if (p.x > view.x0 - 14 && p.x < view.x1 + 14 && p.y > view.y0 - 4 && p.y < view.y1 + 30) drawPalmCanopy(ctx, p);
    if (view.x1 > PAVILION.x0 - 4) drawPavilionRoof(ctx, t, under);
    drawFlyingGulls(ctx, gulls || []);
  },
  // is (x, y) under the pavilion's roof (main.js's test for the player)
  underRoof: (x, y) => x > PAVILION.x0 - 2 && x < PAVILION.x1 + 2 && y > PAVILION.y0 - 2 && y < PAVILION.y1 + 3,
  lights(lctx, t) { if (!AVAILABLE) return; structureLights(lctx, t); buildingLights(lctx, t); carLights(lctx); beachLights(lctx, t); },
  leafSources: PALMS,
};
