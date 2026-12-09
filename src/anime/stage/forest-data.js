// The forgotten court's solid world and ground materials as pure data (directive 11, W3), built WITHOUT the ?map= flag:
// src/maps/forest/layout.js builds its colliders through injected helpers (buildForestWorld(H)) and its materials from
// pure functions (rasterizeForest), so they are called here directly. The walking network and the people's spots it
// also builds go to no-op helpers: the anime game has no ambient people. (One of those spots - a 'photo' spot - takes
// its facing from Math.random inside layout.js; it is thrown away here and touches no collider.)
import { buildForestWorld, rasterizeForest, FOREST_SURFACES, FM, rimSdfExact } from '../../maps/forest/layout.js';

export function forestWorldColliders() {
  const C = [];
  let n = 0;
  buildForestWorld({
    box: (x0, y0, x1, y1, h, extra = {}) => C.push({ c: 0, x0, y0, x1, y1, h, ...extra }),
    circ: (x, y, r, h, extra = {}) => C.push({ c: 1, x, y, r, h, ...extra }),
    node: () => n++, link: () => {}, chain: (ids) => ids, spot: () => {}, nearestNode: () => -1, NODES: [],
  });
  return C;
}

// the material grid (1 cell / ft) and its physics names; off the grid = the forest floor (world.js materialAt)
let GRID = null;
const FIRST = FM.FLOOR;
export function forestMaterialAt(x, y) {
  const G = GRID || (GRID = rasterizeForest(1));
  const gx = Math.floor(x), gy = Math.floor(y);
  if (gx < 0 || gy < 0 || gx >= G.W || gy >= G.H) return FM.FLOOR;
  return G.map[gy * G.W + gx];
}
export const forestSurfaceName = (x, y) => FOREST_SURFACES[forestMaterialAt(x, y) - FIRST] || 'grass';
export const forestOverDrop = (x, y) => forestMaterialAt(x, y) === FM.VOID;
export { rimSdfExact, FM as FOREST_M };
