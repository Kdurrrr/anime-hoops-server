// world/stage-view.js - the page's side of the stages (directive 11, wave 2; WORLD-PLAN "The stage"): which stage is
// drawn, its renderer (stage/render.js createStageRenderer: the page's own loop draws the layers), the switch, and the
// short fade with the map's name. The room replica applies the stage to the realm itself (net/room.js enter():
// colliders, the ball's floor, the craters, the roam bounds); this only draws it.
//
//   const sv = createStageView({ create, getStage })   create(stage) -> renderer (render.js createStageRenderer)
//   sv.want(id)          the stage the room is on; a different one switches now: the old renderer is disposed first
//   sv.renderer / sv.stage / sv.id
//   sv.fade(dt) -> null | { alpha, name }   the overlay (alpha 1 -> 0 in FADE_S, the name readable over it)
//   sv.camBounds()       the stage's camera box in feet
//   sv.dispose()
export const FADE_S = 0.5;

export function createStageView({ create, getStage } = {}) {
  let renderer = null, stage = null, fadeT = 0, switches = 0;
  const sv = {
    get renderer() { return renderer; },
    get stage() { return stage; },
    get id() { return stage?.id || null; },
    get switches() { return switches; },
    want(id) {
      if (!id || id === stage?.id) return false;
      const next = getStage(id);
      if (renderer) { try { renderer.dispose(); } catch { /* (gone) */ } }
      renderer = null;
      const first = !stage;
      stage = next;
      try { renderer = create(next); } catch (e) { renderer = null; (globalThis.window?.__reportError || console.error)(e, `stage ${id}`); }
      fadeT = first ? 0 : FADE_S;
      switches++;
      return true;
    },
    fade(dt) {
      if (fadeT <= 0) return null;
      fadeT = Math.max(0, fadeT - Math.min(dt, 0.1));
      return { alpha: fadeT / FADE_S, name: stage?.name || stage?.id || '' };
    },
    camBounds() { return stage?.camBounds || null; },
    dispose() { if (renderer) { try { renderer.dispose(); } catch { /* (gone) */ } } renderer = null; stage = null; },
  };
  return sv;
}
