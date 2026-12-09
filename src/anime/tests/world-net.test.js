// The world on the network (directive 11, I1; server/world.mjs, server/room-worker.mjs, net/room.js): the glue's own
// rules, in-process (one realm). The servers' flows (plaza, rooms, phases, rolls, late joins) are tools/mp-world-test.mjs;
// the two-process replays tools/mp-det.mjs --mode lobby --stage <id>.
//   seatReuse          a seat.add while a seat.remove is still queued takes that seat; the lobby never goes past its size
//   rollCarry          a quiet lobby's carry() -> a new segment's config: everybody where he stood, same Style / Zone,
//                      the ball where it lay; authority and replica of the new segment hash the same
//   matchTicks         rules.matchTicks: an organized match ends (results) after that many ticks
//   assistedPickupPass a lobby pass goes to the nearest athlete along the aim, whoever he is (nobody's team-mate), and he
//                      catches it standing still
//   loadoutPolicy      a loadout event carries the policy in force: 'deadBall' lands at the next dead ball even in a
//                      segment that began under 'never'
//   bufferViews        splitWorldEvents never writes into the caller's bytes (a Node Buffer's slice is a view)
//   protocolLobbyRoster a join state whose roster has lobby seats (team null) and a tombstone ('gone') decodes
import { createRoom, splitWorldEvents } from '../net/room.js';
import * as PR from '../net/protocol.js';
import { teleport } from '../play/match.js';
import { P } from '../parity/index.js';
import { K, fr, run, crowd, ready, owned, give } from './world-lobby.test.js';

const lobby = (n, o = {}) => createRoom({ mode: 'lobby', seed: o.seed ?? 7, stage: o.stage, authority: o.authority ?? true, seats: o.seats || Array.from({ length: n }, (_, k) => ({ member: `m${k}`, loadout: o.loadouts?.[k] })) });
const live = (room) => room.seats.filter((s) => !s.gone);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export const tests = {
  async seatReuse() {
    await ready();
    const room = lobby(3, { seed: 11 });
    run(room, 30, crowd);
    const rm = room.event({ type: 'seat.remove', seat: 1 });
    const add = room.event({ type: 'seat.add', member: 'next' });                 // (seat 1 is on its way out: it is free)
    run(room, 1, crowd);
    const reused = add.seat === 1 && room.seats[1] && !room.seats[1].gone && room.seats[1].member === 'next';
    // fill the lobby to its size; one more is 'full' - and still 'full' while a leaver is only queued
    const max = P('match.lobby.max');
    const adds = [];
    while (live(room).length + adds.length < max) { const r = room.event({ type: 'seat.add', member: `f${adds.length}` }); if (!r.ok) break; adds.push(r); }
    const full = room.event({ type: 'seat.add', member: 'over' });
    room.event({ type: 'seat.remove', seat: 0 });
    const swap = room.event({ type: 'seat.add', member: 'swap' });                // (takes seat 0 once it has gone)
    let peak = 0;
    run(room, 40, crowd, (r) => { peak = Math.max(peak, live(r).length); });
    const out = { rm: rm.ok, add, reused, max, filled: adds.length, full: full.reason, swap, peak, live: live(room).length, members: live(room).map((s) => s.member), errors: room.errors.slice(0, 3) };
    room.dispose();
    return { ok: out.rm && reused && full.ok === false && full.reason === 'full' && swap.ok && swap.seat === 0 && peak <= max && out.live === max && !out.errors.length, ...out };
  },

  async rollCarry() {
    await ready();
    const a = lobby(3, { seed: 23, loadouts: [null, { style: 'gold', zone: 'thief.devour' }, null] });
    let t = 0, quietAt = -1;
    run(a, 240, crowd);
    // (the roll waits for a quiet tick: nobody holds the ball, nothing in flight, nobody mid-move)
    for (; t < 1800; t++) { if (a.quiet()) { quietAt = a.tick; break; } run(a, 1, (tick, slot) => (tick % 4 === 0 ? fr(0, 0, K.PK) : fr())); }
    const c = a.carry();
    const seats = c.seats.map((x, i) => ({ seat: i, member: x.member, loadout: { style: x.style, zone: x.zone }, at: { x: x.x, y: x.y, face: x.face } }));
    const cfg = { mode: 'lobby', seed: 99, stage: 'court', seats, ball: c.ball };
    const b = createRoom({ ...cfg, authority: true }), rep = createRoom({ ...cfg, authority: false });
    const moved = Math.max(...b.seats.map((s, i) => Math.hypot(s.athlete.pos.x - c.seats[i].x, s.athlete.pos.y - c.seats[i].y)));
    const kept = b.seats.every((s, i) => s.styleId === c.seats[i].style && s.member === c.seats[i].member);
    const bl = owned(b)[0], ballMoved = c.ball && bl ? Math.hypot(bl.x - c.ball.x, bl.y - c.ball.y) : null;
    const hb = [], hr = [];
    for (let i = 0; i < 240; i++) {
      const m = new Map(); for (const s of b.seats) if (s.base === 'human') m.set(s.slot, crowd(b.tick, s.slot));
      const f = b.produce(m); b.apply(f); rep.apply(f);
      if (i % 30 === 29) { hb.push(b.hash()); hr.push(rep.hash()); }
    }
    const out = { quietAt, moved, kept, ballMoved, hashes: hb.length, agree: same(hb, hr), styles: b.seats.map((s) => s.styleId), errors: [...a.errors, ...b.errors, ...rep.errors].slice(0, 3) };
    for (const r of [a, b, rep]) r.dispose();
    return { ok: quietAt >= 0 && moved < 1e-9 && kept && (ballMoved == null || ballMoved < 1e-6) && out.agree && !out.errors.length, ...out };
  },

  async matchTicks() {
    await ready();
    const room = createRoom({ mode: '1v1', seed: 5, stage: 'court', seats: [{ team: 0, ctl: 'ai' }, { team: 1, ctl: 'ai' }], rules: { matchTicks: 600 }, authority: true });
    let endAt = -1;
    run(room, 2400, null, (r) => { if (r.over || r.view().state === 'results') { endAt = r.tick; return false; } });
    const out = { endAt, state: room.view().state, clock: room.view().clock, errors: room.errors.slice(0, 3) };
    room.dispose();
    // (600 ticks of clock; the 3 s intro and dead balls stop the clock, so the end comes some time after tick 600)
    return { ok: endAt >= 600 && endAt < 2400 && !out.errors.length, ...out };
  },

  async assistedPickupPass() {
    await ready();
    const room = lobby(3, { seed: 31 }), [s0, s1, s2] = room.seats, a = s0.athlete, b = s1.athlete, c = s2.athlete, play = room.sim.play;
    const caught = [];
    room.sim.layer.bus.on('play:pass.catch', (e) => caught.push(e.who?.name));
    give(room, 0);
    const C = play.court.ballSpot();
    teleport(a, C.x, C.y, 0); teleport(b, C.x + 12, C.y + 1, Math.PI); teleport(c, C.x - 12, C.y, 0);
    run(room, 20, () => fr());
    const pickup = typeof play.pass?.pickup === 'function' ? play.pass.pickup() : null;
    let sent = false, to = null;
    const T = run(room, 240, (t, slot) => {
      if (slot !== 0) return fr();                                    // (b never moves, never jumps: an assisted pass)
      const F = play.ball.flight?.(); if (F && !to) to = F.to?.name || null;
      if (!sent) { sent = true; return fr(K.D, K.PE); }
      return fr();
    }, () => !b.ball);
    const out = { pickup, to, bName: b.name, holder: b.ball ? 'b' : a.ball ? 'a' : c.ball ? 'c' : null, caught, ticks: T, teams: [a.team ?? null, b.team ?? null], errors: room.errors.slice(0, 3) };
    room.dispose();
    return { ok: out.holder === 'b' && to === b.name && caught.includes(b.name) && !out.errors.length, ...out };
  },

  async loadoutPolicy() {
    await ready();
    const cfg = { mode: '1v1', stage: 'court', seed: 3, seats: [{ team: 0, ctl: 'human', member: 'h', loadout: { style: 'ace' } }, { team: 1, ctl: 'ai' }], rules: { loadoutPolicy: 'never' } };
    const room = createRoom({ ...cfg, authority: true });
    run(room, 10, () => fr());
    const never = room.event({ type: 'loadout', seat: 0, style: 'star' });              // (the segment's own policy: next game)
    const now = room.event({ type: 'loadout', seat: 0, style: 'star', zone: 'flash.speedDribble', policy: 'deadBall' });
    let at = -1;
    run(room, 600, () => fr(), (r) => { const f = r.frames.at(-1); if (splitWorldEvents(f).events.some((e) => e.type === 'loadout' && e.style === 'star')) { at = r.tick; return false; } });
    const out = { never, now, at, style: room.seats[0].styleId, state: room.view().state };
    room.dispose();
    return { ok: never.when === 'next game' && now.when === 'dead ball' && at > 0, ...out };
  },

  async bufferViews() {
    await ready();
    const room = lobby(2, { seed: 4 });
    room.event({ type: 'seat.add', member: 'x', loadout: { style: 'gold' } });
    let f = null;
    run(room, 5, crowd, (r) => { const b = r.frames.at(-1); if (b[1] === 2) { f = b; return false; } });
    room.dispose();
    if (!f) return { ok: false, why: 'no world frame' };
    const buf = typeof Buffer !== 'undefined' ? Buffer.from(f) : new Uint8Array(f);
    const before = Array.from(buf);
    const { events } = splitWorldEvents(buf);
    return { ok: same(before, Array.from(buf)) && events.length === 1 && events[0].type === 'seat.add', events: events.length, version: buf[1] };
  },

  async protocolLobbyRoster() {
    // (encoded the way the server does: rooms.mjs send -> encodeJson)
    const data = { room: 'r1', config: { mode: 'lobby' }, startTick: 0, nowTick: 12,
      roster: [{ slot: 0, team: null, controller: 'human' }, { slot: 1, team: null, controller: 'gone' }, { slot: 2, team: 1, controller: 'ai' }] };
    let ok = false, err = null;
    try {
      const bytes = PR.encodeJson(PR.T.JOIN_STATE, data);
      const m = PR.decode(bytes, 'server');
      ok = m.kind === 'joinState' && m.data.roster.length === 3 && m.data.roster[0].team === null;
    } catch (e) { err = String(e.message || e); }
    let bad = null;
    try { PR.decode(PR.encodeJson(PR.T.JOIN_STATE, { ...data, roster: [{ slot: 0, team: 2, controller: 'human' }] }), 'server'); } catch (e) { bad = String(e.message || e); }
    return { ok: ok && !!bad, err, bad };
  },
};
