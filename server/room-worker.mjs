// One room = one worker_thread (MP-AUDIT 3.3: two sims in one realm diverge at second 71 because of module-wide
// switches, so on the PC every room has a realm of its own). This file is only the thread's wrapper: the room's loop
// is server/room-runner.mjs (the same code runs without threads: room-inline.mjs), how the room module is loaded in
// Node is server/room-node.mjs.

import { parentPort, workerData, threadId } from 'node:worker_threads';
import { startRoomRunner } from './room-runner.mjs';
import { loadRoom, zones, heapUsed } from './room-node.mjs';

const runner = startRoomRunner({
  cfg: workerData, threadId,
  post: (m, transfer) => parentPort.postMessage(m, transfer),
  loadRoom, zones, heapUsed,
  exit: (code) => process.exit(code || 0),
});
parentPort.on('message', (m) => runner.onMessage(m));
