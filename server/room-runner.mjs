// The room runner: one room's sim loop, whoever hosts it. On the PC a room is one worker_thread (room-worker.mjs:
// MP-AUDIT 3.3, two sims in one realm diverged at second 71 because of module-wide switches); where there are no
// threads (the Cloudflare Durable Object, ROOMS_INLINE=1) the rooms share the realm (room-inline.mjs) and each takes
// the module-wide state back with room.enter() before it steps or is touched (host.shared). "The worker" below is
// this runner; "the main thread" is the server that owns the sockets. The runner hosts the room object (the real src/anime/net/room.js or server/fake-room.mjs), steps it at
// a fixed rate with drift correction, decides each human seat's frame for every tick, and posts the encoded tick
// frames, hashes, view snapshots and roster changes to the main thread, which owns the sockets.
//
// The sim never sees the wall clock: a tick is always one room.apply(); the clock only decides WHEN ticks run. A
// worker that falls behind runs at most maxCatchupTicks at once and then drops the deficit (counted as 'skipped').
//
// Directive 11 (W1): a game is a *segment* (a lobby, a match): newGame carries the whole room config
// (WORLD-PLAN s.4: { mode, stage, seed, seats, rules, ... }) and a segment number `seg`; inputs stamped with another
// segment are dropped (a frame meant for the last segment's seat must never drive this one's). World roster events
// (seat.add / seat.remove / loadout / bench / unbench) reach the room through rosterOp() below. Messages that arrive
// before the room module has booted wait in a queue.
//
// The lobby roll (I1; docs/anime/net-world.md): a long lobby segment is replaced by a new one WITHOUT moving anybody.
// The main thread posts { t: 'roll', seg, game, humans, maxWait }; the worker keeps stepping the old segment until a
// quiet tick (room.quiet(): nobody holds the ball, no pass in the air, no hold, no world event waiting, everybody at a
// safe point) or maxWait ticks, then reads room.carry() - every seat's spot, facing, Style and Zone, the free ball's
// spot - into game.seats[i].at / game.ball (seat i carries old seat game.seats[i].from) and starts the new segment
// from that config at once (newGame), so no tick runs between the snapshot and the new room. Control and roster
// messages stamped for the rolling segment wait in a queue meanwhile and go to the new room in order.

/**
 * startRoomRunner(host) -> { onMessage(m), stop() }
 * host: { cfg (the workerData of rooms.mjs), post(m, transfer?), loadRoom(cfg) -> the room module (shims and preloads
 *         done), zones(mod) -> [{ id, style, hidden }] | null, heapUsed?() -> bytes, threadId?, shared? (other rooms
 *         live in this realm), exit?(code) }
 * No Node module is imported here: the same file runs in a worker_thread, on the main thread and in workerd.
 */
export function startRoomRunner(host) {
  const cfg = host.cfg;
  const post = (m, transfer) => host.post(m, transfer);

  let mod, room, policy, period, timer = null, statTimer = null, running = false, stopped = false;
  let overSent = false;                                       // room.over was reported for this game
  let t0 = 0, done = 0;                                        // tick k is due at t0 + k * period (wall pacing only)
  const pending = new Map();                                   // slot -> [{ seq, tick, bytes }] (future / not yet used)
  const last = new Map();                                      // slot -> the last frame used for that seat
  const humanSlots = new Set();                                // seats the main thread says a session drives
  let openSlots = cfg.open === 'all' ? 'all' : new Set(cfg.open || []);   // seats whose AI is off: free ones stand and wait for a player
  let prevCtrl = new Map();                                   // slot -> controller as of the last tick
  let prevSlots = '';                                          // the seats' slots as of the last tick ('0,1,3')
  let seg = 0;                                                 // the segment the room is running
  let roll = null;                                             // a lobby roll waiting for its quiet tick: { m, waited, queue }
  const early = [];                                            // messages that came before boot finished
  const RING = 3600;
  const ring = new Float64Array(RING); let ringN = 0;           // tick durations (ms)
  const gaps = new Float64Array(RING); let gapN = 0, lastTickAt = 0;  // wall time between consecutive ticks (ms)
  const counters = { ticks: 0, skipped: 0, missing: 0, merged: 0, late: 0, future: 0, invalid: 0, overflow: 0 };

  async function boot() {
    mod = await host.loadRoom(cfg);                            // (shims, preloads, the module, its assets: the host's part)
    if (typeof mod.createRoom !== 'function') throw new Error(`${cfg.roomModule} exports no createRoom`);
    policy = mod.inputPolicy || {};
    if (typeof mod.loadRoomAssets === 'function') await mod.loadRoomAssets();   // profiles, styles, hints: once per realm
    if (stopped) return;
    newGame(cfg.game, undefined, cfg.humans, cfg.seg || 0);
    period = 1000 / cfg.tickHz;
    post({ t: 'ready', styleIds: Array.isArray(mod.STYLE_IDS) ? [...mod.STYLE_IDS] : null, zones: await host.zones(mod), threadId: host.threadId ?? 0 });
    if (stopped) return;
    running = true; t0 = performance.now(); done = 0;
    for (const m of early.splice(0)) onMessage(m);
    if (stopped) return;
    loop();
    statTimer = setInterval(() => { try { reportStats(); } catch {} }, 1000); statTimer.unref?.();
  }

  /** humans: the seats a session drives from the start (a world segment says so; a legacy game keeps the last ones). */
  function newGame(game, open, humans, segment) {
    if (room) { try { room.dispose(); } catch {} }
    if (open !== undefined) openSlots = open === 'all' ? 'all' : new Set(open);
    if (segment !== undefined) seg = segment;
    if (Array.isArray(humans)) { humanSlots.clear(); for (const x of humans) humanSlots.add(x); }
    // (a game that follows a grown one: the seats are renumbered team by team; the humans' seats follow the map)
    if (game.remap) {
      const moved = [...humanSlots].map((x) => game.remap[x]).filter((x) => Number.isInteger(x));
      humanSlots.clear(); for (const x of moved) humanSlots.add(x);
      game = { ...game }; delete game.remap;
    }
    room = mod.createRoom({ ...game, authority: true });
    pending.clear(); last.clear(); overSent = false;
    for (const slot of humanSlots) if (room.seats.some((s) => s.slot === slot)) room.setController(slot, 'human');
    for (const s of room.seats) if (!humanSlots.has(s.slot) && s.controller !== 'vacant' && (openSlots === 'all' || openSlots.has(s.slot))) room.setController(s.slot, 'vacant');
    prevCtrl = new Map(room.seats.map((s) => [s.slot, s.controller])); prevSlots = slotsKey();
    post({ t: 'game', game, seg, startTick: room.tick >>> 0, seats: seatsOut(), view: safeView() });
  }

  const seatsOut = () => room.seats.map((s) => ({ slot: s.slot, team: s.team, pos: s.pos, styleId: s.styleId, ...(s.zoneId ? { zoneId: s.zoneId } : {}), controller: s.controller, ...(s.benched ? { benched: true } : {}) }));
  const slotsKey = () => room.seats.map((s) => s.slot).join(',');

  /**
   * A world roster event (WORLD-PLAN s.4) to the room: { type: 'seat.add', seat, member, loadout } | { type:
   * 'seat.remove', seat } | { type: 'loadout', seat, style, zone } | { type: 'bench' | 'unbench', seat, ctl? }. The
   * real room (net/room.js) takes them all through room.event(ev); the fake through room.roster(ev). -> { ok, reason? }
   */
  function rosterOp(ev) {
    own();
    if (typeof room.event === 'function') return room.event(ev) || { ok: true };
    if (typeof room.roster === 'function') return room.roster(ev) || { ok: true };
    if (typeof room.rosterEvent === 'function') return room.rosterEvent(ev) || { ok: true };
    const named = { 'seat.add': 'addSeat', 'seat.remove': 'removeSeat', loadout: 'setLoadout', bench: 'bench', unbench: 'unbench' }[ev.type];
    if (named && typeof room[named] === 'function') return room[named](ev) || { ok: true };
    return { ok: false, reason: `this room has no roster events yet (${ev.type})` };
  }
  /** Several rooms in one realm (host.shared): this room's module-wide state is in force before it is touched outside a step. */
  function own() { if (host.shared && room && typeof room.enter === 'function') room.enter(); }
  function safeView() { try { return room.view(); } catch { return null; } }

  function frameFor(slot, T) {
    const q = pending.get(slot);
    let due = null;
    if (q && q.length) {
      let i = 0; while (i < q.length && q[i].tick <= T) i++;
      if (i) { due = q.splice(0, i); }
    }
    if (due) {
      for (const f of due) if (f.tick < T) counters.late++;
      let f;
      if (due.length === 1) f = due[0].bytes;
      else { counters.merged += due.length - 1; f = policy.merge ? policy.merge(due.map((d) => d.bytes)) : due[due.length - 1].bytes; }
      last.set(slot, f);
      return f;
    }
    const l = last.get(slot);
    if (!l) return null;                       // never sent anything: the room decides (an idle frame)
    counters.missing++;
    const r = policy.repeat ? policy.repeat(l) : l;
    last.set(slot, r);
    return r;
  }

  function step() {
    const t = performance.now();
    const T = room.tick >>> 0;
    const human = new Map();
    for (const s of room.seats) {
      if (s.controller !== 'human' || !humanSlots.has(s.slot)) continue;
      const f = frameFor(s.slot, T);
      if (f) human.set(s.slot, policy.decode ? policy.decode(f) : f);
    }
    const frame = room.produce(human);
    room.apply(frame);
    if ((room.tick >>> 0) !== ((T + 1) >>> 0)) throw new Error(`room.tick did not advance (${T} -> ${room.tick})`);
    const msg = { t: 'tick', seg, tick: T, frame: frame.slice() };
    if (room.over && !overSent) { overSent = true; msg.over = true; }
    if (T % cfg.hashEvery === 0) msg.hash = room.hash() >>> 0;
    if (cfg.viewEvery && T % cfg.viewEvery === 0) { const v = safeView(); if (v) msg.view = v; }
    // controller changes (roster events stamped into this tick by the room, or the sim's own 'cinematic')
    // (the seats changed - 2v2 -> 3v3, a lobby seat added or removed: the whole seat list goes to the main thread; a
    // new seat is not a 'change')
    const key = room.seats.length === prevCtrl.size && !room.seats.some((s) => !prevCtrl.has(s.slot)) ? prevSlots : slotsKey();
    if (key !== prevSlots) {
      msg.seats = seatsOut(); prevSlots = key;
      const now = new Map(); for (const s of room.seats) now.set(s.slot, prevCtrl.has(s.slot) ? prevCtrl.get(s.slot) : s.controller);
      prevCtrl = now;
    }
    for (const s of room.seats) if (s.controller !== prevCtrl.get(s.slot)) { (msg.events ||= []).push({ slot: s.slot, controller: s.controller }); prevCtrl.set(s.slot, s.controller); }
    const ms = performance.now() - t;
    ring[ringN++ % RING] = ms;
    if (lastTickAt) gaps[gapN++ % RING] = t - lastTickAt;
    lastTickAt = t;
    counters.ticks++;
    msg.ms = ms;
    post(msg, [msg.frame.buffer]);
    if (roll) tryRoll();
  }

  /** The lobby roll's moment: a quiet tick (or maxWait ticks): the carry goes into the new segment's config, now. */
  function tryRoll() {
    own();
    const R = roll, quiet = typeof room.quiet === 'function' ? room.quiet() : true;
    if (!quiet && ++R.waited < (R.m.maxWait ?? 1200)) return;
    roll = null;
    const game = { ...R.m.game, seats: (R.m.game.seats || []).map((x) => ({ ...x })) };
    const c = typeof room.carry === 'function' ? room.carry() : null;
    if (c) {
      const bySlot = new Map(c.seats.map((x) => [x.slot, x]));
      for (const x of game.seats) {
        const o = bySlot.get(x.from);
        if (o) x.at = { x: o.x, y: o.y, face: o.face, style: o.style || null, abil: o.abil || [], meter: o.meter || null };
        delete x.from;
      }
      if (c.ball) game.ball = c.ball;
    } else for (const x of game.seats) delete x.from;
    game.rolled = { quiet, waited: R.waited };
    newGame(game, [], R.m.humans, R.m.seg);
    for (const q of R.queue) onMessage(q);
  }

  function loop() {
    timer = null;
    if (!running || stopped) return;
    const now = performance.now();
    let due = Math.floor((now - t0) / period) + 1 - done;
    if (due > cfg.maxCatchupTicks) { counters.skipped += due - cfg.maxCatchupTicks; done += due - cfg.maxCatchupTicks; due = cfg.maxCatchupTicks; }
    try {
      for (let i = 0; i < due; i++) { step(); done++; }
    } catch (e) {
      running = false;
      post({ t: 'error', message: String(e && e.message || e), stack: String(e && e.stack || '') });
      return;
    }
    const next = t0 + done * period;
    timer = setTimeout(loop, Math.max(0, next - performance.now()));
  }

  function pct(arr, n, q) {
    const k = Math.min(n, RING); if (!k) return 0;
    const a = Array.from(arr.subarray(0, k)).sort((x, y) => x - y);
    return a[Math.min(k - 1, Math.floor(q * (k - 1)))];
  }
  function reportStats() {
    if (!room) return;
    const k = Math.min(ringN, RING);
    let sum = 0, max = 0; for (let i = 0; i < k; i++) { sum += ring[i]; if (ring[i] > max) max = ring[i]; }
    const v = safeView();
    post({
      t: 'stats',
      tick: room.tick >>> 0,
      tickMs: { mean: k ? sum / k : 0, p50: pct(ring, ringN, 0.5), p99: pct(ring, ringN, 0.99), max, n: k },
      gapMs: { p50: pct(gaps, gapN, 0.5), p99: pct(gaps, gapN, 0.99), max: Math.max(0, ...Array.from(gaps.subarray(0, Math.min(gapN, RING)))) },
      counters: { ...counters },
      heapUsed: host.heapUsed ? host.heapUsed() : 0,
      logFrames: Array.isArray(room.log) ? room.log.length : null,
      summary: v ? { state: v.state, score: v.score, clock: v.clock } : null,
    });
  }

  function onMessage(m) {
    try {
      // (a roll on its way: what the main thread already numbered for the next segment waits for it)
      if (roll && m.seg === roll.m.seg && (m.t === 'control' || m.t === 'roster' || m.t === 'input')) { roll.queue.push(m); return; }
      switch (m.t) {
        case 'input': {
          if (m.seg !== undefined && m.seg !== seg) return;          // (meant for the last segment)
          if (!humanSlots.has(m.slot)) return;
          let q = pending.get(m.slot); if (!q) pending.set(m.slot, (q = []));
          for (const f of m.frames) {
            const bytes = f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes);
            const why = policy.validate ? policy.validate(bytes) : null;
            if (why) { counters.invalid++; post({ t: 'inputReject', slot: m.slot, session: m.session, reason: String(why) }); continue; }
            if (f.tick > (room.tick >>> 0)) counters.future++;
            q.push({ seq: f.seq, tick: f.tick, bytes });
          }
          q.sort((a, b) => a.seq - b.seq);
          while (q.length > cfg.inputQueue) { q.shift(); counters.overflow++; }
          return;
        }
        case 'control': {
          // kind: 'human' (a session took the seat), 'recovery' (it dropped), 'ai' (released / grace over), or any
          // other controller the admin asks for. Frames in flight for the seat are dropped on every change.
          if (m.seg !== undefined && m.seg !== seg) return;
          if (m.kind === 'human') humanSlots.add(m.slot); else humanSlots.delete(m.slot);
          pending.delete(m.slot); last.delete(m.slot);
          // (a lobby has humans only: a seat that dropped just gets no input - an idle body - until it comes back or
          // its seat.remove; nothing to tell the room)
          if (room.lobby || room.mode === 'lobby') return;
          if (!room.seats.some((s) => s.slot === m.slot)) return post({ t: 'controlRefused', slot: m.slot, kind: m.kind, reason: 'no such seat' });
          own();
          const r = room.setController(m.slot, m.kind);
          if (r && r.ok === false) post({ t: 'controlRefused', slot: m.slot, kind: m.kind, reason: String(r.reason) });
          return;
        }
        case 'roster': {
          // a world roster event; seat.add makes the seat a human one (lobby seats are humans only), seat.remove drops it
          if (m.seg !== undefined && m.seg !== seg) return;
          const ev = m.ev;
          if (ev.type === 'seat.add') humanSlots.add(ev.seat);
          if (ev.type === 'seat.remove') { humanSlots.delete(ev.seat); pending.delete(ev.seat); last.delete(ev.seat); }
          const r = rosterOp(ev);
          if (!r || r.ok === false) post({ t: 'rosterRefused', ev, reason: String(r && r.reason) });
          return;
        }
        case 'newGame': roll = null; newGame(m.game, m.open, m.humans, m.seg); return;
        case 'roll': roll = { m, waited: 0, queue: [] }; return;
        case 'resize': {
          own();
          const r = typeof room.resize === 'function' ? room.resize(m.size) : { ok: false, reason: 'this room cannot grow' };
          if (!r.ok) post({ t: 'resizeRefused', size: m.size, reason: String(r.reason) });
          return;
        }
        case 'stop': stop(); return;
        case 'stats': reportStats(); return;
        default: return;
      }
    } catch (e) {
      post({ t: 'error', message: String(e && e.message || e), stack: String(e && e.stack || '') });
    }
  }

  function stop() {
    if (stopped) return;
    stopped = true; running = false;
    if (timer) clearTimeout(timer);
    if (statTimer) clearInterval(statTimer);
    try { room && room.dispose(); } catch {}
    room = null;
    host.exit?.(0);
  }

  boot().catch((e) => post({ t: 'error', message: String(e && e.message || e), stack: String(e && e.stack || ''), boot: true }));
  return { onMessage: (m) => { if (stopped) return; if (!room) { if (m && m.t === 'stop') return stop(); early.push(m); return; } onMessage(m); }, stop };
}
