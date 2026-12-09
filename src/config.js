// Shared world/render constants. World units are FEET; screen units are low-res PIXELS.
import { MAP_ID } from './maps/map.js';
export { MAP_ID };
export const FOREST = MAP_ID === 'forest';         // the forgotten court (src/maps/forest): no beach, no ocean
export const PPF = 8;               // pixels per foot
export const HZ = 0.42;             // oblique camera: each foot of height shifts the image up HZ feet

// The park sits between Ocean Drive (north/top) and the beach (south/bottom).
export const WORLD = { w: 220, h: 184 };
export const COURT = { x: 66, y: 66, w: 94, h: 50 };
export const SHORE_Y = FOREST ? 181 : 164;  // where sand meets ocean (feet); the forest has none (it's the walkable edge)

export const RIM_Z = 10;
export const HOOPS = [
  { x: COURT.x + 5.25, y: COURT.y + COURT.h / 2, dir: 1 },
  { x: COURT.x + COURT.w - 5.25, y: COURT.y + COURT.h / 2, dir: -1 },
];

// Shadow offset per foot of height. Mutated every frame by sky.js as the sun/moon moves.
export const SUN = { x: 0.55, y: 0.35 };

// The online build's game server (the Cloudflare Worker), as ONE endpoint. Empty (the default) means "the origin this
// page was served from" - the normal deploy, where the Worker serves the page and the game connects back to it, exactly
// as before, and the portable/offline build, which has no server at all. The hosted-online build target (build.mjs,
// D-31) injects the Worker's base URL into `globalThis.ANIME_SERVER` with a tiny inline script that runs before the
// bundle, so a client hosted on a plain static host still reaches that one Worker; the client fetches <SERVER>/__build
// and connects to the ws URL that returns. A single endpoint on purpose: no alternates and no auto-hopping between them.
// If the server can't be reached the build falls back to offline (net-main.js, D-30). The un-bundled source page and
// the Worker-served production page set no global, so SERVER is '' there, unchanged.
export const SERVER = (typeof globalThis !== 'undefined' && globalThis.ANIME_SERVER) || '';

export const sx = (x) => x * PPF;
export const sy = (y, z = 0) => (y - z * HZ) * PPF;
export const P = (x, y, z = 0) => ({ x: x * PPF, y: (y - z * HZ) * PPF });
