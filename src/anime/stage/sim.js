// The stages' sim half (directive 11, W3's stage/index.js split by I1 for the determinism lint): everything a room needs
// and nothing that draws. net/room.js imports THIS file (never stage/index.js: its installStage loads render.js, the
// street game's maps, audio.js - browser-only code that must stay out of the sim's module graph, tools/mp-det.mjs
// --lint). stage/index.js re-exports all of it for the pages.
//
//   getStage(id), STAGE_IDS, PLAY_BOX ...      the descriptors (data.js: pure, Node-safe, built once, frozen)
//   applyStage(stage | id, { play }?)          puts the stage in force in this realm: its colliders (collide.js, through
//                                              arena.js's live ARENA_COLLIDERS and play.court.useStage when the play
//                                              layer has it), the ball's floor (hoop.js setBallSurface -> arena.js
//                                              arenaSurface), the dunk craters' material (arena.js craterSurfaceAt, read
//                                              by fx/dunk) and the roam bounds (arena.js roamBounds: core/engine.js drives,
//                                              rescueBalls). Deterministic: the same stage gives the same state.
//   disposeStage({ play }?)                    back to the court as it always was (what the realm had before any stage)
//   currentStage()                             the stage in force (the court when none was applied)
//   stageStats()                               live counts (applies, renderers, canvases, hooks): nothing left behind
import { setColliders } from '../../collide.js';
import { setBallSurface } from '../../hoop.js';
import { setArenaWorld, ARENA_COLLIDERS, arenaSurface } from '../arena.js';
import * as courtMod from '../play/court.js';
import { getStage, STAGE_IDS, STAGE_NAMES, PLAY_BOX, MID, isStageId, collidersHash, clearance, overlaps, inBox } from './data.js';

export { getStage, STAGE_IDS, STAGE_NAMES, PLAY_BOX, MID, isStageId, collidersHash, clearance, overlaps, inBox };

// (shared with render.js through index.js: what is alive right now)
export const STATS = { applied: 0, disposed: 0, renderers: 0, canvases: 0, cached: 0, hooks: 0, installs: 0 };
let current = null;

const put = (list) => (typeof courtMod.putColliders === 'function' ? courtMod.putColliders(list) : setColliders(list));
function inForce(play) {
  const C = play?.court;
  if (C && typeof C.colliders === 'function') return C.colliders();       // (the play layer's own: base + walls if up)
  return C?.wallsOn && typeof C.wallColliders === 'function' ? C.wallColliders() : ARENA_COLLIDERS;
}

export function applyStage(stage, ctx = {}) {
  const S = getStage(stage);
  setArenaWorld(S);
  ctx.play?.court?.useStage?.(S);
  put(inForce(ctx.play));
  setBallSurface(arenaSurface);
  current = S; STATS.applied++;
  return S;
}
export function disposeStage(ctx = {}) {
  setArenaWorld(null);
  ctx.play?.court?.useStage?.(null);
  put(inForce(ctx.play));
  setBallSurface(arenaSurface);
  if (current) STATS.disposed++;
  current = null;
}
export const currentStage = () => current || getStage('court');
export const appliedStage = () => current;              // (null when none was applied)
export function stageStats() { return { stage: currentStage().id, ...STATS }; }
