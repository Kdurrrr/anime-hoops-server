// fx/layers.js - the 12 render layers of directive 08 s.4.2, mapped onto the anime page's draw hooks.
//
//  #  layer        hook (main.js render)         drawn by
//  1  env          draw.ground, first            fx2: environmental ground effects (mist pools, dust beds, gradients)
//  2  decal        draw.ground                   fx2: floor cracks, scorch, ground marks
//  3  shadow       (engine) + draw.ground        the engine's shadows come first (before draw.ground); fx2's 'shadow'
//                                                layer adds energy shadows (Giant's pressure shadow) right after decals
//  4  groundAura   draw.ground, last             classic aura Layer A, then fx2 ground auras (arcs, frames, rings)
//  5  lower        draw.under (per depth group)  fx2: always behind the body (back mist, lower smears)
//  6  body         (engine) drawPlayers          the athletes
//  7  ball         (engine)                      the held ball is drawn with its holder; free balls are depth-sorted
//  8  bodyAura     draw.under / draw.over        body-attached aura: each particle is behind or in front of its anchor
//                                                by depth (y), so energy wraps the body instead of covering it
//  9  fore         draw.over                     foreground energy, always in front of its group
// 10  air          draw.air                      airborne particles, beams, streaks, shockwaves in the air
// 11  screen       draw.screen                   screen-space overlays (mist field, flares, gradients), real time
// 12  ui           (hud, after fx)               gameplay UI: fx2 never draws here
//
// The ball stays visible: the bodyAura (front), fore, air and screen passes are clipped around every ball (a square
// hole a little larger than the ball), so no effect is ever drawn over it.
//
// Known gap (an ask of the lead, docs/anime/fx.md s.15): layers 1-2 are drawn after the engine's shadows, because
// main.js has no hook between the floor and the shadows. A draw.env hook before the shadows would put them in order.
export const LAYERS = ['env', 'decal', 'shadow', 'groundAura', 'lower', 'body', 'ball', 'bodyAura', 'fore', 'air', 'screen', 'ui'];
export const LAYER = Object.fromEntries(LAYERS.map((l, i) => [l, i]));
// which fx hook draws each layer
export const HOOK_OF = {
  env: 'ground', decal: 'ground', shadow: 'ground', groundAura: 'ground',
  lower: 'under', bodyAura: 'under+over', fore: 'over', air: 'air', screen: 'screen',
  body: 'engine', ball: 'engine', ui: 'hud',
};
// fx2 layers that are clipped around the ball
export const BALL_SAFE = new Set([LAYER.bodyAura, LAYER.fore, LAYER.air, LAYER.screen]);
// short names a spec may use
export const LAYER_ALIAS = { ground: 'groundAura', body: 'bodyAura', front: 'fore', back: 'lower', floor: 'decal' };
export const layerIndex = (name) => {
  if (typeof name === 'number') return name;
  const n = LAYER_ALIAS[name] || name;
  return n in LAYER ? LAYER[n] : LAYER.air;
};
