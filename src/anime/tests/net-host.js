// A room in its own realm (worker_threads) for the net tests and tools/mp-det.mjs: the Node shims (as
// tools/anime-test.mjs), dmath installed BEFORE any sim module loads, then net/room.js. One worker = one realm = one
// room's module-wide state (dribble space, colliders, Math), as on the server (MP-PLAN decision 5).
//   new Worker(new URL('./net-host.js', import.meta.url), { workerData: { dmath: true } })
//   post { id, job } -> { id, ok, result | error }
// jobs:
//   { kind: 'author', cfg, ticks, script, controls: [{ tick, slot, kind }], pokes, hashEvery, fault }
//        -> { frames: [Uint8Array], hashes: [[tick, h]], events: [[tick, slot, controller]], holds, stats }
//   { kind: 'replica', cfg, frames, hashEvery, joinAt, perSlice, pokes, presentation }
//        -> { hashes, events, holds, progress, ffMs, applyMs, ticks }
// script: a named scripted human input (below): what two hands on two keyboards would send, tick by tick.
// pokes: [{ tick, slot, what: 'awaken' }] - a test's direct sim nudge, applied identically on every side before that
// tick (fills a meter; never part of a frame)
import { parentPort, workerData } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
globalThis.window = globalThis.window || {};
globalThis.fetch = async (url) => {
  const u = String(url);
  const file = u.startsWith('file:') ? fileURLToPath(u) : join(ROOT, u.replace(/^\/+/, '').split('?')[0]);
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { return { ok: false, status: 404, json: async () => { throw new Error(`404 ${u}`); }, text: async () => '' }; }
  return { ok: true, status: 200, json: async () => JSON.parse(text), text: async () => text };
};
if (workerData?.dmath !== false) (await import('../net/dmath.js')).install();
const ROOM = await import('../net/room.js'), FRAME = await import('../net/frame.js'), INPUT = await import('../net/input.js');
const { loadRoomAssets, createRoom } = ROOM;
const COLLIDE = await import('../../collide.js');
await loadRoomAssets();

// ---------------------------------------------------------------- scripted humans
// bits: held W1 A2 S4 D8 Shift16 Q32; pressed K1 J2 Space4 E8 L16 Up32 Down64 Left128 Right256 C512 V1024 B2048 T4096 G8192
export const SCRIPTS = {
  none: () => null,
  // two seats: one runs a square and taps / holds K, fakes, passes and dribbles; the other drives right, passes, steals
  two: (tick, slot) => {
    if (slot === 0) {
      const ph = Math.floor(tick / 90) % 4, c = tick % 240;
      return { held: [1, 2, 4, 8][ph] | (tick % 300 < 120 ? 16 : 0), pressed: (c === 0 ? 1 : 0) | (c === 60 ? 2 : 0) | (c === 100 ? 8 : 0) | (c === 150 ? 256 : 0) | (c === 180 ? 1 : 0),
        released: c === 30 || c === 182 ? 1 : 0, mouse: tick % 7 === 0 ? { x: 60 + (tick % 50), y: 70 + (tick % 30) } : null, pick: null };
    }
    if (slot === 1 || slot === 3) {
      const c = tick % 200;
      return { held: tick % 400 < 200 ? 8 : 2 | 4, pressed: (c === 50 ? 8 : 0) | (c === 120 ? 1 : 0) | (c === 160 ? 4 : 0), released: c === 121 ? 1 : 0, mouse: null, pick: null };
    }
    return SCRIPTS.two(tick + slot * 37, 0);
  },
  // 'two', and seat 0 presses G (Awakening) now and then: with a poke filling its meter, a super cinematic
  awaken: (tick, slot) => {
    const f = SCRIPTS.two(tick, slot);
    if (f && slot === 0 && tick % 30 === 15) f.pressed |= 8192;
    return f;
  },
  // 'awaken', and seat 0 also taps C every 9 ticks (request 14 s.17: presses inside the hold are answered in the hold
  // ticks - refused early, held in its last moment - the same on every replica; q14-activation3)
  awakenPress: (tick, slot) => {
    const f = SCRIPTS.awaken(tick, slot);
    if (f && slot === 0 && tick % 9 === 4) f.pressed |= 512;
    return f;
  },
  // a long session (tools/mp-hunt.mjs): every seat plays like a person mashing the whole keyboard - moves, shots,
  // fakes, passes, dribbles, C V B, the Zone, the Awakening, the mouse, and the Copycat menu's digits
  hunt: (tick, slot) => {
    const t = tick + slot * 37, ph = Math.floor(t / 90) % 4, c = t % 480;
    return {
      held: [1, 8, 4, 2][ph] | (t % 300 < 120 ? 16 : 0) | (c > 400 && c < 430 ? 32 : 0),
      pressed: (c === 0 ? 1 : 0) | (c === 60 ? 2 : 0) | (c === 100 ? 8 : 0) | (c === 130 ? 4 : 0) | (c === 150 ? 256 : 0) | (c === 165 ? 32 : 0) | (c === 180 ? 1 : 0) | (c === 220 ? 16 : 0)
        | (c === 260 ? 512 : 0) | (c === 300 ? 1024 : 0) | (c === 340 ? 2048 : 0) | (c === 380 ? 4096 : 0) | (t % 45 === 20 ? 8192 : 0) | (c === 440 ? 128 : 0) | (c === 460 ? 64 : 0),
      released: c === 30 || c === 182 ? 1 : 0, mouse: t % 7 === 0 ? { x: 60 + (t % 50), y: 70 + (t % 30) } : null, pick: t % 53 === 11 ? (Math.floor(t / 53) % 10) : null,
    };
  },
};

function poke(room, pokes, tick) {
  for (const k of pokes || []) {
    if (k.tick !== tick) continue;
    const p = room.seats[k.slot].athlete;
    if (k.what === 'awaken') room.sim.layer.meters.add(p, 'awaken', 1);
  }
}

// job.watch: the Styles layer's events of these types, recorded with the tick, the seat and what they said (the
// same list on the authority and a replica = the same answers)
function watchBus(room, types, out) {
  for (const ty of types || []) room.sim.layer.bus.on(ty, (e) => {
    const k = room.seats.findIndex((s) => s.athlete === e.who);
    out.push([room.tick, ty, k, e.slot ?? null, e.reason ?? null, e.state ?? null, e.ab?.id ?? null, !!room.sim.hold.left]);
  });
}
function noteHold(room, list, tick) {
  const H = room.sim.hold;
  if (H.count > list.length) list.push({ tick, kind: H.kind, name: H.name, total: H.total, start: H.startTick });
}

export function author(job) {
  // (job.warm: an earlier game played and disposed in this same realm first - the server's next game, a page's second room)
  if (job.warm) author({ ...job.warm, kind: 'author', warm: null });
  const now = job.clock || (() => performance.now());
  const room = createRoom({ ...job.cfg, authority: true });
  const script = SCRIPTS[job.script || 'none'], ctl = [...(job.controls || [])];
  const frames = [], hashes = [], events = [], holdList = [], sizeLog = [], track = {}, watched = [];
  watchBus(room, job.watch, watched);
  let prev = room.seats.map((s) => s.controller), ms = 0, bytes = 0, maxBytes = 0, holdTicks = 0, v0 = room.view();
  for (let i = 0; i < job.ticks; i++) {
    const tick = room.tick;
    for (const c of ctl) if (c.tick === tick) { if (c.kind === 'resize') room.resize(c.size); else room.setController(c.slot, c.kind); }
    poke(room, job.pokes, tick);
    const m = new Map();
    for (const s of room.seats) if (s.base === 'human') { const f = script(tick, s.slot); if (f) m.set(s.slot, f); }
    const t0 = now();
    const fr = room.produce(m);
    room.apply(fr);
    ms += now() - t0;
    holdTicks += fr[6] & 1;               // (header byte 6: flags, 1 = a hold tick)
    noteHold(room, holdList, tick);
    frames.push(fr); bytes += fr.length; maxBytes = Math.max(maxBytes, fr.length);
    const cur = room.seats.map((s) => s.controller), v1 = room.view();
    cur.forEach((c, k) => { if (c !== prev[k]) events.push([tick, k, c, { score: v0.score, poss: v0.possTeam, clock: v0.clock }, { score: v1.score, poss: v1.possTeam, clock: v1.clock }]); });
    // (live size: the tick the seat count changed on, the game state on both sides of it; job.track: a seat's path)
    if (v1.athletes.length !== v0.athletes.length) sizeLog.push([tick, v1.athletes.length, { score: v0.score, poss: v0.possTeam, clock: v0.clock, state: v0.state }, { score: v1.score, poss: v1.possTeam, clock: v1.clock, state: v1.state }]);
    for (const k of job.track || []) { const a = v1.athletes[k], T = track[k] ||= { path: 0, x: a?.x, y: a?.y, byBase: {}, ball: {} }; if (a) { const d = Math.hypot(a.x - T.x, a.y - T.y), b = room.seats[k].base; T.path += d; T.byBase[b] = (T.byBase[b] || 0) + d; if (a.ball) T.ball[b] = (T.ball[b] || 0) + 1; T.x = a.x; T.y = a.y; } }
    prev = cur; v0 = v1;
    if ((tick + 1) % (job.hashEvery || 60) === 0) hashes.push([tick, room.hash()]);
    if (job.untilOver && room.over) break;
  }
  const v = room.view();
  const out = {
    frames, hashes, events, holdTicks, holds: room.sim.hold.count, holdList, sizeLog, track, watched, seats: room.seats.map((x) => ({ slot: x.slot, team: x.team, pos: x.pos, styleId: x.styleId, controller: x.controller, name: x.name })), teamSize: room.teamSize, rosterCheck: room.sim.play.roster?.check?.() || [],
    stats: { ticks: room.tick, msPerTick: ms / frames.length, bytesPerTick: bytes / frames.length, maxBytes, leaks: room.leaks, byOp: room.captureStats.byOp, aiErrors: room.aiErrors.length, errors: room.errors.slice(0, 5), score: v.score, state: v.state, over: room.over, viewBytes: JSON.stringify(v).length, possTeam: v.possTeam, clock: v.clock },
  };
  room.dispose();
  return out;
}

export async function replica(job) {
  if (job.warm) author({ ...job.warm, kind: 'author', warm: null });
  const now = job.clock || (() => performance.now());
  const room = createRoom({ ...job.cfg, authority: false });
  if (job.presentation) {
    // everything a page's presentation does to a sim that is not the room's to obey: hit-stop / cine freezes,
    // paused abilities, a present-mode director
    room.sim.hooks.freeze.push(() => 0);
    room.sim.layer.paused = () => true;
    room.sim.director.present = true;
  }
  const hashes = [], events = [], progress = [], holdList = [], sizeLog = [], watched = [];
  watchBus(room, job.watch, watched);
  let prev = room.seats.map((s) => s.controller), ffMs = 0, applyMs = 0, holdTicks = 0, nSeats = room.seats.length;
  const frames = job.frames.map((f) => (f instanceof Uint8Array ? f : new Uint8Array(f)));
  const joinAt = job.joinAt || 0;
  if (joinAt > 0) {
    const t0 = now();
    await room.fastForward(frames.slice(0, joinAt), { perSlice: job.perSlice || 600, onProgress: (i, n) => progress.push([i, n]) });
    ffMs = now() - t0;
    prev = room.seats.map((s) => s.controller);
  }
  for (let i = joinAt; i < frames.length; i++) {
    const tick = room.tick;
    poke(room, job.pokes, tick);
    const t0 = now();
    room.apply(frames[i]);
    applyMs += now() - t0;
    if (frames[i][6] & 1) holdTicks++;
    noteHold(room, holdList, tick);
    const cur = room.seats.map((s) => s.controller);
    cur.forEach((c, k) => { if (c !== prev[k]) events.push([tick, k, c]); });
    prev = cur;
    if (room.seats.length !== nSeats) { nSeats = room.seats.length; sizeLog.push([tick, nSeats]); }
    if ((tick + 1) % (job.hashEvery || 60) === 0) hashes.push([tick, room.hash()]);
  }
  const out = { hashes, events, watched, progress, ffMs, applyMs: applyMs / Math.max(1, frames.length - joinAt), ticks: room.tick, holdTicks, holds: room.sim.hold.count, holdList, errors: room.errors.slice(0, 5), score: room.view().score, sizeLog, seats: room.seats.map((x) => ({ slot: x.slot, team: x.team, pos: x.pos, styleId: x.styleId, controller: x.controller, name: x.name })), teamSize: room.teamSize };
  room.dispose();
  return out;
}

// the room's public surface as the server (A02, server/room-worker.mjs) drives it: produce(Map slot -> bytes) then
// apply(frame) on the authority, room.tick +1 per apply, controllers published at apply, a missing human frame idle
export function contract() {
  const { inputPolicy, STYLE_IDS } = ROOM;
  const A = createRoom({ mode: '2v2', seed: 9, authority: true }), B = createRoom({ mode: '2v2', seed: 9, authority: false });
  const out = {};
  // (anime-34: the registry lists vol IV too; a room deals only the Styles that loaded - the twelve at least)
  out.styleIds = Array.isArray(STYLE_IDS) && STYLE_IDS.length >= 12 && A.seats.every((s) => STYLE_IDS.includes(s.styleId));
  out.seatShape = A.seats.every((s) => ['slot', 'team', 'pos', 'styleId', 'controller'].every((k) => s[k] !== undefined)) && A.seats.map((s) => s.controller).join() === 'ai,ai,ai,ai';
  out.startTick = A.tick === 0 && B.tick === 0;
  // a human seat from the server's control message: the change lands in a frame, and shows only when it is applied
  A.setController(1, 'human');
  const enc = (f) => { const w = new FRAME.Writer(16); INPUT.writeInput(w, f); return w.done(); };
  let f = A.produce(new Map());
  const beforeApply = A.tick === 0 && A.seats[1].controller === 'ai';
  A.apply(f); B.apply(f);
  out.commitAtApply = beforeApply && A.tick === 1 && B.tick === 1 && A.seats[1].controller === 'human' && B.seats[1].controller === 'human';
  const x1 = A.produce(new Map());
  let twice = false; try { A.produce(new Map()); } catch { twice = true; }
  out.produceTwiceRefused = twice;
  A.apply(x1); B.apply(x1);
  // a missing human frame is idle (held 0): the decoded frame's seat 1 input
  const g = A.produce(new Map()); A.apply(g); B.apply(g);
  const d = FRAME.decodeFrame(g, { nSeats: 4 });
  out.missingIsIdle = d.seats[1].kind === 'human' && d.seats[1].input.held === 0 && d.seats[1].input.pressed === 0;
  // bytes in the map: validated and used
  const h = A.produce(new Map([[1, enc({ held: 8 | 16, pressed: 1, released: 0, mouse: null, pick: null })]])); A.apply(h); B.apply(h);
  const e = FRAME.decodeFrame(h, { nSeats: 4 });
  out.bytesInMap = e.seats[1].input.held === 24 && e.seats[1].input.pressed === 1 && inputPolicy.validate(enc({ held: 1, pressed: 0, released: 0 })) === null;
  out.replicaRefusesControl = B.setController(0, 'human').ok === false;
  out.tickPerApply = A.tick === 4 && B.tick === 4;
  for (let i = 0; i < 300; i++) { const x = A.produce(new Map()); A.apply(x); B.apply(x); }
  out.hashAgrees = A.hash() === B.hash();
  const v = A.view();
  out.view = typeof v.state === 'string' && Array.isArray(v.score) && typeof v.clock === 'number' && JSON.stringify(v).length < 8192 && v.over === false && A.over === false;
  out.viewBytes = JSON.stringify(v).length;
  A.dispose(); B.dispose();
  return out;
}

// the arena walls (play/court.js) in the engine's module-wide collision grid: room.enter() and a second room in the
// same realm must leave the stepping room its walls (a page attaching its presentation, a page's next game)
export function wallsJob() {
  const wall = () => !!COLLIDE.resolveCircle(115.27, 62.5, 1.2)?.hit?.wall;
  const A = createRoom({ mode: '3v3', seed: 5, authority: true });
  const step = (r) => { const f = r.produce(new Map()); r.apply(f); };
  const out = { created: wall() };
  step(A); out.stepped = wall();
  A.enter(); out.afterEnter = wall();
  const B = createRoom({ mode: '2v2', seed: 6, authority: true });
  step(B);
  B.dispose(); out.otherDisposed = wall();          // (B's court put the base solids back: false here is expected)
  step(A); out.afterOtherDisposed = wall();
  const C = createRoom({ mode: '2v2', seed: 7, authority: true });
  step(A); out.withOtherAlive = wall(); step(C); out.otherAlive = wall();
  C.dispose(); A.dispose();
  return out;
}

parentPort?.on('message', async ({ id, job }) => {
  try {
    const result = job.kind === 'author' ? author(job) : job.kind === 'contract' ? contract() : job.kind === 'walls' ? wallsJob() : await replica(job);
    parentPort.postMessage({ id, ok: true, result });
  } catch (e) { parentPort.postMessage({ id, ok: false, error: String(e?.stack || e) }); }
});
parentPort?.postMessage({ ready: true });
