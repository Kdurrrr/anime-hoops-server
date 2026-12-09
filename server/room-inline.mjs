// Rooms without threads: the object a RoomHost holds in place of a worker_threads Worker when every room runs in the
// server's own realm (the Cloudflare Durable Object, deploy/cloudflare/game.js; the PC with ROOMS_INLINE=1, which is
// how the tests prove it). It has the part of the Worker interface rooms.mjs uses: on('message' | 'error' | 'exit'),
// postMessage(m), terminate() -> Promise.
//
// Messages are copied (structuredClone) and delivered later, in order, both ways, exactly as between threads: the
// server never runs inside a room's step and neither side keeps an object the other one changes.
//
// The rooms share the engine's module-wide state (colliders, floor, dribble space): the runner is told so
// (host.shared) and each room takes that state back before it steps or is touched (room.enter(), net/room.js).
// No Node module is imported here.

import { startRoomRunner } from './room-runner.mjs';

/**
 * inlineSpawner({ loadRoom(cfg) -> module, zones(mod), heapUsed?() }) -> spawn(workerData) -> the worker-like object.
 * loadRoom runs once per room; it must hand every room the same module (one module instance per realm).
 */
export function inlineSpawner({ loadRoom, zones, heapUsed }) {
  let seq = 0;
  return function spawn(workerData) {
    const on = { message: [], error: [], exit: [] };
    const emit = (ev, a) => { for (const fn of [...on[ev]]) fn(a); };
    const inbox = [], outbox = [];
    let dead = false, exited = false, draining = false, runner = null;
    const drain = () => {
      draining = false;
      // (to the room first: what the server posted before this turn is older than what the room says now)
      while (inbox.length && !dead) { const m = inbox.shift(); try { runner.onMessage(m); } catch (e) { emit('error', e); } }
      while (outbox.length && !exited) { const m = outbox.shift(); try { emit('message', m); } catch (e) { console.error('[mp] room message handler threw', e); } }
      if (inbox.length && !dead) wake();
    };
    const wake = () => { if (!draining) { draining = true; queueMicrotask(drain); } };
    const cfg = structuredClone(workerData);
    const worker = {
      threadId: 0, inline: ++seq,
      on(ev, fn) { on[ev]?.push(fn); return worker; },
      postMessage(m) { if (dead) return; inbox.push(structuredClone(m)); wake(); },
      terminate() { if (!dead) { dead = true; try { runner.stop(); } catch {} } return Promise.resolve(0); },
    };
    runner = startRoomRunner({
      cfg, shared: true, threadId: 0,
      post: (m) => { if (exited) return; outbox.push(structuredClone(m)); wake(); },
      loadRoom, zones, heapUsed,
      exit: (code) => { dead = true; queueMicrotask(() => { if (!exited) { exited = true; emit('exit', code || 0); } }); },
    });
    return worker;
  };
}
