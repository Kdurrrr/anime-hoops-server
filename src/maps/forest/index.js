// The forgotten court's hooks into the game loop (main.js calls these only when ?map=forest):
//   background  the valley below the cliff (before the ground; the ground is see-through over the drop)
//   drawables   trunks, rocks, logs, the wall, bench, railing, signs, undergrowth (depth-sorted with people)
//   shadows     tree crowns (dappled, moving with the leaves), trunks, rocks, the wall
//   overhead    the crowns themselves, over everything (see-through where they'd hide you or the ball)
//   lights      the moon on the water below
//   rays        volumetric sun / moon shafts through the canopy (the compositor's ray pass, rays.js)
//   leafSources where leaves let go in the gusts (particles.js 'leaf')
import { HZ, PPF } from '../../config.js';
import { treeDrawables, drawCrowns, treeShadows, forestTrees } from './trees.js';
import { propDrawables, propShadows, updateUndergrowth } from './props.js';
import { drawVista, vistaLights, initVista } from './vista.js';
import { updateRays } from './rays.js';

export { buildForestGround } from './ground.js';

export const forest = {
  init() { initVista(); },
  update(dt, t, movers, view) { updateUndergrowth(dt, movers, view); },
  background(ctx, cam, W, H, t, env) { drawVista(ctx, cam, W, H, t, env); },
  drawables(view, t) { return [...treeDrawables(view, t), ...propDrawables(view, t)]; },
  shadows(sctx, view, t) { treeShadows(sctx, view, t); propShadows(sctx, view); },
  // see: things that must stay visible under the crowns, in feet ({ x, y, z })
  // (mask: the shadow canvas - the crowns are cut out of it, being up in the light; same camera transform)
  overhead(ctx, view, t, see, mask) {
    if (mask) mask.setTransform(ctx.getTransform());
    drawCrowns(ctx, view, t, see.map((p) => ({ x: p.x * PPF, y: (p.y - (p.z || 0) * HZ) * PPF })), mask);
    if (mask) mask.setTransform(1, 0, 0, 1, 0, 0);
  },
  lights(lctx, view, t, cam) { vistaLights(lctx, cam, t); },
  // volumetric shafts through the canopy (the compositor's ray pass; rays.js)
  rays(comp, cam, W, H, view, t, cover) { updateRays(comp, cam, W, H, view, t, cover); },
  // broadleaf crowns shed leaves in the gusts (palm-shaped records for particles.ambientEmit)
  leafSources: forestTrees.filter((T) => T.clumps.length && T.type !== 'pine' && T.type !== 'spruce').map((T) => ({ x: T.x, y: T.y, h: T.h + 2 })),
};
