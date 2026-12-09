// The anime game's stages (directive 11, W3; docs/anime/WORLD-PLAN.md "The stage"): the Court, the Beach, the Forest.
//
//   getStage(id), STAGE_IDS, PLAY_BOX          the descriptors (data.js: pure, Node-safe, built once, frozen)
//   applyStage(stage | id, { play }?)          puts the stage in force in this realm: its colliders (collide.js, through
//                                              arena.js's live ARENA_COLLIDERS and play.court.useStage when the play
//                                              layer has it), the ball's floor (hoop.js setBallSurface -> arena.js
//                                              arenaSurface), the dunk craters' material (arena.js craterSurfaceAt, read
//                                              by fx/dunk) and the roam bounds (arena.js roamBounds: core/engine.js drives,
//                                              rescueBalls). Deterministic: the same stage gives the same state.
//   disposeStage({ play }?)                    back to the court as it always was (what the realm had before any stage)
//   currentStage()                             the stage in force (the court when none was applied)
//   stageStats()                               live counts (applies, renderers, canvases, hooks): nothing left behind
//
// Browser only (the render part is loaded on demand, never in Node):
//   installStage(anime, id, opts?) -> Promise<handle>   the one-line wiring for a page that already has the anime
//       hooks (src/anime/main.js; net-main.js until wave 2 draws stages itself): applies the stage, builds its renderer
//       (render.js createStageRenderer) and draws it through anime.hooks; a second call on the same `anime` replaces
//       the first. handle = { stage, renderer, dispose() }.
//   createStageRenderer(stage, opts) is in './render.js' (await import('./stage/render.js')) for a render loop that
//       draws the layers itself (wave 2: net-main.js).
//
// The one line (main.js, after window.anime and its hooks exist; ?stage=beach|forest|court):
//   import('./stage/index.js').then((m) => m.installStage(window.anime, new URLSearchParams(location.search).get('stage') || 'court'));
// A look without editing any page: anime.html?lab=stage&stage=beach (src/anime/stage/lab.js).
// The sim half lives in ./sim.js (I1: net/room.js imports that file, so the render part below never enters the sim's
// module graph); this file re-exports it whole and adds the page wiring.
import { getStage, applyStage, disposeStage, appliedStage, STATS } from './sim.js';

export * from './sim.js';

// ---------------------------------------------------------------- the page wiring (browser)
const INSTALLED = new WeakMap();
export async function installStage(anime, id = 'court', opts = {}) {
  if (!anime) throw new Error('installStage: no anime object');
  const prev = INSTALLED.get(anime);
  if (prev) prev.dispose?.(true);
  const token = {};
  INSTALLED.set(anime, token);
  const S = applyStage(getStage(id), { play: anime.play || anime.playMatch?.play || null });
  const R = await import('./render.js');
  if (INSTALLED.get(anime) !== token) return null;                 // (another install came in while this one loaded)
  const handle = R.installStageHooks(anime, S, opts);
  // (replacing: the next stage is applied right after; otherwise back to the court as it always was)
  token.dispose = (replacing = false) => {
    handle.dispose();
    if (INSTALLED.get(anime) === token) INSTALLED.delete(anime);
    if (!replacing && appliedStage() === S) disposeStage({ play: anime.play || anime.playMatch?.play || null });
  };
  Object.assign(token, { stage: S, renderer: handle.renderer, handle });
  STATS.installs++;
  return token;
}
export const installedStage = (anime) => INSTALLED.get(anime) || null;

/**
 * (I1, directive 11) Paints a stage's floor ahead of its first visit, at a quiet moment (requestIdleCallback when the
 * page has it, else a timer), so installStage doesn't stall the page mid-game: the forest's floor is ~3.5 s of main
 * thread, which put a networked client 3.5 s behind its room ('too far behind - catching up'). Call it once the page
 * is up and the world entered (a plaza is the Court: nobody's in a forest match yet), or when a room shows the forest.
 * -> Promise<boolean> (true: painted now; false: nothing to paint, already painted, or no DOM)
 */
export function warmStage(id = 'forest', { delayMs = 0 } = {}) {
  if (typeof document === 'undefined') return Promise.resolve(false);
  return new Promise((ok) => {
    const go = () => import('./render.js').then((R) => ok(R.prepaintStage(id))).catch(() => ok(false));
    const idle = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(go, { timeout: 5000 }) : setTimeout(go, 0));
    if (delayMs > 0) setTimeout(idle, delayMs); else idle();
  });
}
