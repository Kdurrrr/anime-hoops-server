// The Node side of a room: how a room's module is loaded here (shims, preloads, the module file), what its realm
// registered, how much heap it uses - and the two ways the server gets a room: a worker_thread each (the default,
// room-worker.mjs) or all of them in the server's own realm (ROOMS_INLINE=1, room-inline.mjs). The loop itself is
// room-runner.mjs either way.

import { Worker } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';
import v8 from 'node:v8';
import { inlineSpawner } from './room-inline.mjs';

const url = (p) => pathToFileURL(p).href;

/** window + fetch for the repository's own files, the preloads (math install ...), then the room module. */
export async function loadRoom(cfg) {
  (await import('./sim-shims.mjs')).install();
  for (const p of cfg.preload) {
    const m = await import(url(p));
    if (typeof m.install === 'function') m.install();
    else if (m.default && typeof m.default.install === 'function') m.default.install();
  }
  return import(url(cfg.roomModule));
}

/** The Zones the room's realm registered (core/style.js), for the server's loadout check: [{ id, style, hidden }] | null. */
export async function zones(mod) {
  try {
    if (Array.isArray(mod.ZONE_IDS)) return [...mod.ZONE_IDS.map((id) => ({ id, style: id.split('.')[0], hidden: false })), ...(mod.HIDDEN_ZONE_IDS || []).map((id) => ({ id, style: id.split('.')[0], hidden: true }))];
    const st = await import(new URL('../src/anime/core/style.js', import.meta.url).href);
    const z = typeof st.listZones === 'function' ? st.listZones(null, { hidden: true }) : [];
    return z.length ? z.map((x) => ({ id: x.id, style: x.style, hidden: !!x.hidden })) : null;
  } catch { return null; }
}

export const heapUsed = () => v8.getHeapStatistics().used_heap_size;

/** One worker_thread per room. */
export const spawnThread = (workerData) => new Worker(new URL('./room-worker.mjs', import.meta.url), { workerData, resourceLimits: { maxOldGenerationSizeMb: 512 } });

/** Every room in this realm (one room module instance for all of them). */
export const spawnInline = () => inlineSpawner({ loadRoom, zones, heapUsed });
