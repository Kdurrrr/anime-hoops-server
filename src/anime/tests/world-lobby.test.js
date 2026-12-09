// The lobby (directive 11, W2; docs/anime/WORLD-PLAN.md "The lobby game"; net/room.js, play/match.js LobbyMatch):
// humans only, one ball anyone picks up, pickup sides (anyone steals from / passes to anyone), no clock, no score, no
// end; seats come and go (seat.add / seat.remove world events); bodies and the ball held in the stage's roam bounds;
// segments on different stages leave nothing behind; the same config and inputs give the same hash everywhere.
// In-process rooms (one realm, as the page's offline room): tests/net-room.test.js covers the worker realms.
import { loadRoomAssets, createRoom, splitWorldEvents, resolveStage } from '../net/room.js';
import { decodeFrame } from '../net/frame.js';
import { currentColliders } from '../play/court.js';
import { teleport } from '../play/match.js';
import { ACT } from '../play/contracts.js';
import { checkRequires } from '../core/ability.js';
import { STRATEGIES as TARGETS } from '../core/targeting.js';
import { createPlayAI } from '../ai/play/brain.js';
import { P } from '../parity/index.js';
import { COURT_COLLIDERS, ARENA_COLLIDERS } from '../arena.js';

// ---------------------------------------------------------------- helpers (world-roster.test.js uses them too)
// input bits (net/input.js): held W1 A2 S4 D8 Shift16; pressed K1 J2 Space4 E8 L16
export const K = { W: 1, A: 2, S: 4, D: 8, SHIFT: 16, PK: 1, PJ: 2, SPACE: 4, PE: 8, PL: 16 };
export const fr = (held = 0, pressed = 0, released = 0) => ({ held, pressed, released, mouse: null, pick: null });
export const hyp = (x, y) => Math.hypot(x, y);
export const r3 = (v) => (v == null ? v : +(+v).toFixed(3));
export function toward(p, x, y, tol = 0.5) {
  const dx = x - p.pos.x, dy = y - p.pos.y; let b = 0;
  if (dx > tol) b |= K.D; else if (dx < -tol) b |= K.A;
  if (dy > tol) b |= K.S; else if (dy < -tol) b |= K.W;
  return b;
}
// produce + apply n ticks; input(tick, slot, seat) -> frame | null; each(room) -> false stops. room.frames collects.
export function run(room, n, input = null, each = null) {
  for (let i = 0; i < n; i++) {
    const m = new Map();
    if (input) for (const s of room.seats) if (s.base === 'human') { const f = input(room.tick, s.slot, s); if (f) m.set(s.slot, f); }
    const b = room.produce(m); room.apply(b);
    (room.frames ||= []).push(b);
    if (each && each(room) === false) return i + 1;
  }
  return n;
}
export const on = (room, type) => { const list = []; room.sim.layer.bus.on(type, (e) => list.push(e)); return list; };
export const owned = (room) => room.sim.balls.filter((b) => room.sim.match.ownsBall(b));
export const holders = (room) => room.sim.world.athletes.filter((a) => a.ball);
export function give(room, slot) { const p = room.seats[slot].athlete; const r = room.sim.play.ball.restart(p, { why: 'test' }); return r.ok && !!p.ball; }
export const seatsKinds = (b, n) => decodeFrame(splitWorldEvents(b).core, { nSeats: n }).seats.map((s) => s.kind);
export async function ready() { await loadRoomAssets(); }
const lobby = (n, o = {}) => createRoom({ mode: 'lobby', seed: o.seed ?? 7, stage: o.stage, authority: o.authority ?? true, seats: Array.from({ length: n }, (_, k) => ({ member: `m${k}`, loadout: o.loadouts?.[k] })) });
const inRoam = (room, p, m = 0) => room.sim.play.court.inRoam(p.pos.x, p.pos.y, m - 1e-6);
const sameList = (a, b) => a.length === b.length && a.every((c, i) => c === b[i]);
// a scripted crowd: every seat wanders, dribbles, shoots and passes now and then (deterministic in tick and slot)
export const crowd = (tick, slot) => {
  const t = tick + slot * 53, ph = Math.floor(t / 70) % 4;
  return fr([K.D, K.S, K.A, K.W][ph] | (t % 200 < 60 ? K.SHIFT : 0), (t % 90 === 10 ? K.PK : 0) | (t % 130 === 40 ? K.PE : 0) | (t % 75 === 30 ? K.PL : 0) | (t % 160 === 80 ? K.SPACE : 0), t % 90 === 30 ? K.PK : 0);
};

export const tests = {
  // 1, 2 and 5 humans: everyone a human seat at his own lobby spot inside the roam, nobody inside anybody, one free
  // game ball, no AI anywhere (no Styles AI, no play AI, no 'ai' seat in any frame), always live, no clock, no score
  async lobbyCrowds() {
    await ready();
    const rows = [];
    for (const n of [1, 2, 5]) {
      const room = lobby(n, { seed: 10 + n });
      const m = room.sim.match, ps = room.seats.map((s) => s.athlete);
      let minD = Infinity;
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) minD = Math.min(minD, hyp(ps[i].pos.x - ps[j].pos.x, ps[i].pos.y - ps[j].pos.y));
      const ball0 = owned(room).length, free0 = owned(room).every((b) => !b.heldBy);
      let aiKinds = 0, twoHolders = 0, states = new Set();
      run(room, 600, crowd, (r) => { if (seatsKinds(r.frames[r.frames.length - 1], r.seats.length).some((k) => k === 'ai')) aiKinds++; if (holders(r).length > 1) twoHolders++; states.add(r.sim.match.state); });
      const v = room.view();
      rows.push({ n, seats: room.seats.length, humans: room.seats.every((s) => s.controller === 'human' || s.controller === 'cinematic'), ai: room.ai, lobby: m.lobby, states: [...states], clock: v.clock, score: v.score, over: room.over,
        minD: r3(minD), inRoam: ps.every((p) => inRoam(room, p)), ball0, free0, balls: owned(room).length + holders(room).length - holders(room).filter((h) => !owned(room).length).length, aiKinds, twoHolders, errors: room.errors.length, integrity: room.sim.play.integrity.twoHolders, shared: room.sim.play.ball.counts.sharedBall, all: owned(room).length + holders(room).length });
      room.dispose();
    }
    const ok = rows.every((r) => r.seats === r.n && r.humans && !r.ai.styles && !r.ai.play && r.ai.attaches === 0 && r.lobby && r.states.length === 1 && r.states[0] === 'live' && r.clock === null && r.score[0] === 0 && r.score[1] === 0 && !r.over
      && r.minD >= P('match.lobby.spawn.clearBody') - 1e-6 && r.inRoam && r.ball0 === 1 && r.free0 && r.aiKinds === 0 && r.integrity === 0 && r.errors === 0
      // (many balls: the crowd's E presses get balls from the machine; never one ball in two hands, never past the cap)
      && r.shared === 0 && r.all >= 1 && r.all <= P('match.lobby.balls.max'));
    return { ok, rows };
  },

  // the basketball of it, two strangers: walk to the ball and pick it up, dribble, pass it to the other (nobody's
  // team-mate: a free pass along the aim, which anyone catches by jumping into it - pass.intercept 'jump', outcome
  // 'catch'), steal it back from him, shoot and score: a basket is an event, the score stays 0-0, the ball stays live
  // (no reset, no restart at the spot)
  async pickupPassStealScore() {
    await ready();
    const room = lobby(2, { seed: 21 }), [s0, s1] = room.seats, a = s0.athlete, b = s1.athlete, play = room.sim.play, m = room.sim.match;
    const scores = on(room, 'match:lobbyScore'), restarts = on(room, 'match:lobbyBall'), caught = [];
    for (const t of ['play:pass.catch', 'play:pass.intercept']) room.sim.layer.bus.on(t, (e) => caught.push({ t, who: e.who?.name }));
    const idle = () => fr();
    // 1. pick up: a walks to the ball (b well away)
    teleport(b, m.attack[1].x - 20, m.attack[1].y + 15, 0);
    const pickT = run(room, 900, (t, slot) => { if (slot !== 0) return idle(); const bl = owned(room)[0]; return bl && !bl.heldBy ? fr(toward(a, bl.x, bl.y)) : idle(); }, () => !a.ball);
    const picked = !!a.ball;
    // 2. dribble (L)
    const ballStates = new Set();
    run(room, 90, (t, slot) => (slot === 0 && t % 90 === 0 ? fr(0, K.PL) : idle()), () => { ballStates.add(play.ball.state()?.state); });
    run(room, 30, idle);
    const dribbled = !!a.ball && [...ballStates].some((s) => s && s !== 'hold' && s !== 'none');
    // 3. pass: a holds the direction to b (12 ft away, nobody's team-mate) and presses E; b jumps into it
    if (!a.ball) give(room, 0);
    const C = play.court.ballSpot();
    teleport(a, C.x - 6, C.y, 0); teleport(b, C.x + 6, C.y, Math.PI);
    run(room, 20, idle);
    let sent = false, jumped = false;
    const passT = run(room, 200, (t, slot) => {
      const F = play.ball.flight?.();
      if (slot === 0) { if (!sent) { sent = true; return fr(K.D, K.PE); } return !F && a.ball ? fr(K.D) : idle(); }
      if (F && F.by === a && !jumped) { jumped = true; return fr(0, K.SPACE); }
      return idle();
    }, () => !b.ball);
    const passed = !!b.ball && caught.some((c) => c.who === b.name);
    // 4. steal it back: a walks up to him and presses K every 12 ticks (up to 12 s)
    run(room, 60, idle);
    if (!b.ball) give(room, 1);
    let tries = 0;
    const stealT = run(room, 720, (t, slot) => {
      if (slot !== 0) return idle();
      const d = hyp(b.pos.x - a.pos.x, b.pos.y - a.pos.y);
      if (d > 2.6) return fr(toward(a, b.pos.x, b.pos.y, 0.3));
      if (t % 12 === 0) { tries++; return fr(0, K.PK); }
      return fr(0, 0, t % 12 === 3 ? K.PK : 0);
    }, () => !a.ball);
    const stole = !!a.ball;
    // 5. shoot and score: 5 ft out in front of a rim, facing it; K down, let go 20 ticks later
    const made0 = scores.length, restart0 = restarts.length;
    let shots = 0, afterMake = null;
    for (let k = 0; k < 16 && scores.length === made0; k++) {
      if (!a.ball) give(room, 0);
      const h = m.attack[k % 2], x = h.x + h.dir * 5, y = h.y;
      teleport(a, x, y, Math.atan2(h.y - y, h.x - x));
      teleport(b, h.x + h.dir * 30, h.y + 18, 0);
      const t0 = room.tick; shots++;
      run(room, 180, (t, slot) => (slot !== 0 ? idle() : t === t0 ? fr(0, K.PK) : t === t0 + 20 ? fr(0, 0, K.PK) : idle()));
    }
    if (scores.length > made0) {
      run(room, 120, idle);
      afterMake = { score: [...m.score], state: m.state, restarts: restarts.length - restart0, balls: owned(room).length, live: play.engine.isLive(), baskets: m.baskets, pts: scores[made0].pts, who: scores[made0].who?.name };
    }
    const out = { picked, pickT, dribbled, ballStates: [...ballStates], passed, passT, caught, stole, stealT, tries, shots, made: scores.length - made0, afterMake, errors: room.errors.length, twoHolders: play.integrity.twoHolders };
    room.dispose();
    const ok = picked && dribbled && passed && stole && out.made >= 1 && !!afterMake && afterMake.score[0] === 0 && afterMake.score[1] === 0 && afterMake.state === 'live'
      && afterMake.restarts === 0 && afterMake.balls === 1 && afterMake.live && afterMake.who === a.name && out.errors === 0 && out.twoHolders === 0;
    return { ok, ...out };
  },

  // the ball comes back to the stage's ball spot when it leaves the roam (match.lobby.ball.out s), rests out of reach
  // (above match.lobby.ball.reachZ ft, still, for match.lobby.ball.rest s) or is gone; never while someone holds it
  // the user's request (2026-12-07): a ball machine in every lobby throws the settled ball to each player in turn,
  // and they catch it
  async machineThrows() {
    await ready();
    const room = lobby(2, { seed: 33 }), m = room.sim.match, S = room.sim.play.court.ballSpot();
    const ev = on(room, 'match:machine'), A = room.seats[0].athlete, B = room.seats[1].athlete;
    const got = [];
    teleport(A, S.x - 20, S.y - 8, 0); teleport(B, S.x + 20, S.y - 8, Math.PI);
    for (let i = 0; i < 4; i++) {
      const k = ev.length;
      let n = 0;
      while (ev.length === k && n < 600) { run(room, 1, () => fr()); n++; }
      run(room, 150, () => fr());                                  // the flight, the catch
      got.push({ to: ev.at(-1)?.who?.name ?? null, holder: A.ball ? 'A' : B.ball ? 'B' : null, wait: n });
      for (const q of [A, B]) if (q.ball) m.dropAtFeet(q);         // he lets it go: the machine takes it again
      for (const b of owned(room)) Object.assign(b, { x: S.x, y: S.y, z: 0.5, vx: 0, vy: 0, vz: 0 });   // (rolled away)
      teleport(A, S.x - 20, S.y - 8, 0); teleport(B, S.x + 20, S.y - 8, Math.PI);
    }
    const spot = m.machine ? { x: m.machine.x, y: m.machine.y, inRoam: room.sim.play.court.inRoam(m.machine.x, m.machine.y, 0) } : null;
    const caught = got.filter((g) => g.holder && ((g.holder === 'A') === (g.to === A.name))).length;
    const ok = got.length === 4 && got.every((g) => g.to) && new Set(got.map((g) => g.to)).size === 2 && caught >= 3 && !!spot?.inRoam;
    return { ok, got, caught, spot };
  },
  // the user's request (2026-12-07): a player with no ball presses E (call for it) and the machine fires it to him
  // first, even while someone else stands on it; the machine is solid
  async machineOnRequest() {
    await ready();
    const room = lobby(2, { seed: 35 }), m = room.sim.match, play = room.sim.play, S = play.court.ballSpot();
    const ev = on(room, 'match:machine'), A = room.seats[0].athlete, B = room.seats[1].athlete;
    teleport(A, S.x - 20, S.y - 8, 0); teleport(B, S.x, S.y, 0);
    run(room, 60, () => fr());
    const bHad = !!B.ball;
    if (B.ball) m.dropAtFeet(B);
    const k = ev.length;
    play.input.press(A, ACT.REQUEST, {});
    let n = 0;
    while (ev.length === k && n < 300) { run(room, 1, () => fr()); n++; }
    const to = ev.at(-1)?.who?.name ?? null;
    const trace = [];
    for (let i = 0; i < 120; i++) { run(room, 1, () => fr()); if (i % 10 === 0) { const b = owned(room)[0]; trace.push(b ? [+b.x.toFixed(1), +b.y.toFixed(1), +b.z.toFixed(1)] : (A.ball ? 'A' : B.ball ? 'B' : '?')); } }
    const got = !!A.ball;
    // solid: stand A on the machine's centre; a frame later he is outside it
    const M = m.machine;
    teleport(A, M.x, M.y + 0.2, 0); run(room, 2, () => fr());
    const d = Math.hypot(A.pos.x - M.x, A.pos.y - M.y);
    const ok = bHad && to === A.name && n < 60 && got && d >= P('match.lobby.machine.solid') - 0.05;
    return { ok, bHad, to, waitFrames: n, got, trace, holder: B.ball ? 'B' : A.ball ? 'A' : null, ball: owned(room).map((b) => [+b.x.toFixed(1), +b.y.toFixed(1), +b.z.toFixed(1)]), A: [A.pos.x, A.pos.y], B: [B.pos.x, B.pos.y], M: [M.x, M.y], outside: +d.toFixed(2) };
  },
  // many balls (the user's request 2026-12-07: "any player can have as many balls"): B holds the ball, A and C press E
  // and each gets a NEW ball from the machine - three holders at once, no ball in two hands; then a ball left lying with
  // nobody near rolls back to the machine after match.lobby.balls.idle s, and the last one never does
  async machineManyBalls() {
    await ready();
    const room = lobby(3, { seed: 36 }), m = room.sim.match, play = room.sim.play, S = play.court.ballSpot();
    const [A, B, C] = room.seats.map((x) => x.athlete);
    teleport(A, S.x - 20, S.y - 8, 0); teleport(B, S.x, S.y, 0); teleport(C, S.x + 20, S.y - 8, 0);
    run(room, 60, () => fr());
    const bHad = !!B.ball || give(room, 1);
    play.input.press(A, ACT.REQUEST, {}); play.input.press(C, ACT.REQUEST, {});
    let n = 0;
    while (!(A.ball && C.ball) && n < 400) { run(room, 1, () => fr()); n++; }
    const three = [A, B, C].every((q) => !!q.ball), distinct = new Set([A.ball, B.ball, C.ball]).size === 3;
    const integ = play.ball.integrity();
    // tidy: A drops his far from everyone; with the others' balls still about it is gone after balls.idle s
    teleport(A, S.x - 30, S.y + 10, 0); run(room, 2, () => fr());
    m.dropAtFeet(A); const dropped = owned(room).find((b) => !b.heldBy);
    teleport(A, S.x + 30, S.y - 10, 0);
    const secs = P('match.lobby.balls.idle');
    run(room, Math.ceil(secs * 60) + 30, () => fr());
    const gone = !!dropped && !room.sim.world.balls.includes(dropped);
    const ok = bHad && three && distinct && n < 200 && integ.counts.sharedBall === 0 && room.errors.length === 0 && gone && m.machine.throws >= 2;
    return { ok, bHad, three, distinct, frames: n, throws: m.machine.throws, shared: integ.counts.sharedBall, bad: integ.bad, gone, errors: room.errors.length };
  },
  // abilities with many balls (the user's report 2026-12-07: "the abilities are having issues with the ball"): B, the
  // first athlete, holds a ball and so does C. C's own-ball abilities still see HIS ball (the 'team' rule), A's steal
  // rules find the holder nearest him, and the engine's holderOf(p) is p himself when he holds one
  async machineAbilities() {
    await ready();
    const room = lobby(3, { seed: 37 }), m = room.sim.match, play = room.sim.play, L = play.layer, E = L.engine, S = play.court.ballSpot();
    const [B, A, C] = room.seats.map((x) => x.athlete);
    teleport(B, S.x - 25, S.y, 0); teleport(A, S.x + 10, S.y, 0); teleport(C, S.x + 16, S.y, 0);
    run(room, 30, () => fr());
    const gb = !!B.ball || give(room, 0);
    for (const b of [...room.sim.world.balls]) if (m.ownsBall(b) && !b.heldBy) room.sim.world.balls.splice(room.sim.world.balls.indexOf(b), 1);
    m.machine = m.machine || m.machineWatch(0) || m.machine;
    const fb = m.machineBall(); Object.assign(fb, { x: C.pos.x, y: C.pos.y, z: 3 });
    play.ball.transfer(fb, C, 'restart', { anyPhase: true, force: true }); const gc = !!fb;
    run(room, 2, () => fr());
    const first = E.holderOf();
    const rows = {
      first: first?.name ?? null, both: !!B.ball && !!C.ball && B.ball !== C.ball,
      cTeam: checkRequires({ ball: 'team' }, C, L), cOwn: E.holderOf(C) === C,
      aOpp: checkRequires({ ball: 'opp' }, A, L), aNearest: E.holderOf(A)?.name ?? null,
      aCarrier: TARGETS.ballCarrier(A, { range: 30 }, null, E)?.who?.name ?? null,
    };
    const ok = gb && gc && rows.both && rows.first === B.name && rows.cTeam === null && rows.cOwn && rows.aOpp === null && rows.aNearest === C.name && rows.aCarrier === C.name && room.errors.length === 0;
    return { ok, gb, gc, ...rows, A: A.name, B: B.name, C: C.name };
  },
  // Star's Meteor Strike and Self-Oop with many balls (the user, 2026-12-07: "star always misses"): the thrown ball was
  // only guarded while someone held it, so Star picked his own self-pass straight back up off the floor and leapt at
  // nothing. The reservation now guards the ball it let go too.
  async starBoardMovesManyBalls() {
    await ready();
    const one = (slot, d, s) => {
      const room = lobby(3, { seed: 37, loadouts: [{ style: 'star' }] }), m = room.sim.match, play = room.sim.play, L = play.layer, E = L.engine;
      const [p, A, C] = room.seats.map((x) => x.athlete), h = E.attackHoop(p), x = h.x + h.dir * d, y = h.y + s;
      teleport(p, x, y, Math.atan2(h.y - y, h.x - x)); teleport(A, h.x + h.dir * 30, h.y + 20, 0); teleport(C, h.x + h.dir * 35, h.y - 20, 0);
      run(room, 20);
      m.machine = m.machine || m.machineWatch(0) || m.machine;
      for (const q of [p, A, C]) if (!q.ball) { const fb = m.machineBall(); Object.assign(fb, { x: q.pos.x, y: q.pos.y, z: 3 }); play.ball.transfer(fb, q, 'restart', { anyPhase: true, force: true }); }
      run(room, 5);
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken');
      run(room, 240);
      if (!p.ball) { const fb = m.machineBall(); Object.assign(fb, { x: p.pos.x, y: p.pos.y, z: 3 }); play.ball.transfer(fb, p, 'restart', { anyPhase: true, force: true }); }
      teleport(p, x, y, Math.atan2(h.y - y, h.x - x)); run(room, 3);
      const type = slot === 'a1' ? 'star:meteor' : 'star:selfOop', ev = on(room, type);
      const balls = [p, A, C].filter((q) => q.ball).length, r = L.activate(p, slot);
      run(room, 300);
      return { at: `${slot} ${d},${s}`, aw: aw.ok, balls, r: r.ok || r.reason, stages: ev.map((e) => e.stage).join('>'), errors: room.errors.length };
    };
    const rows = [one('a1', 12, 10), one('a1', 10, -14), one('a3', 25, 0), one('a3', 24, 14)];
    return { ok: rows.every((x) => x.aw && x.balls === 3 && x.r === true && /board.*catch>dunk>score/.test(x.stages) && !x.errors), rows };
  },
  async ballRestart() {
    await ready();
    const room = lobby(1, { seed: 31 }), m = room.sim.match, play = room.sim.play, R = play.court.roam(), S = play.court.ballSpot();
    const ev = on(room, 'match:lobbyBall'), a = room.seats[0].athlete;
    m.machineOff = true;                                          // (the reset rules alone; the ball machine: machineThrows)
    teleport(a, S.x - 30, S.y, 0);
    run(room, 30, () => fr());
    const rows = {};
    // out: off the roam (a unit check on keepBall: on the court the boards put a ball back in by themselves) - and in
    // the sim, a ball put out there is back inside the roam (rescued or restarted) within a second
    let b = owned(room)[0];
    const k00 = ev.length; let n = 0;
    while (ev.length === k00 && n < 600) { Object.assign(b, { x: R.x1 + 4, y: S.y, z: 0.5, vx: 0, vy: 0, vz: 0 }); m.keepBall(1 / 60); n++; }
    b = owned(room)[0];
    rows.out = { steps: n, secs: r3(n / 60), why: ev.at(-1)?.why, back: !!b && hyp(b.x - S.x, b.y - S.y) < 1, one: owned(room).length };
    run(room, 60, () => fr());
    b = owned(room)[0];
    Object.assign(b, { x: R.x1 + 4, y: S.y, z: 0.5, vx: 0, vy: 0, vz: 0 });
    run(room, 60, () => fr());
    b = owned(room)[0];
    rows.outSim = { inRoam: !!b && play.court.inRoam(b.x, b.y, -0.5), one: owned(room).length };
    // rest: on top of something out of reach (a unit check on keepBall: nothing in the arena holds a ball up there)
    run(room, 90, () => fr());
    b = owned(room)[0];
    const k0 = ev.length; let steps = 0;
    while (ev.length === k0 && steps < 600) { Object.assign(b, { z: P('match.lobby.ball.reachZ') + 3, vx: 0, vy: 0, vz: 0 }); m.keepBall(1 / 60); steps++; }
    rows.rest = { steps, why: ev.at(-1)?.why, secs: r3(steps / 60) };
    // lost: no game ball and nobody holding one
    room.sim.world.balls.length = 0;
    run(room, 2, () => fr());
    rows.lost = { why: ev.at(-1)?.why, one: owned(room).length };
    // held: never restarted, even outside the roam (the body is held inside it anyway)
    give(room, 0);
    const k1 = ev.length;
    run(room, 300, () => fr());
    rows.held = { restarts: ev.length - k1, still: !!a.ball };
    const restarts = m.ballRestarts;
    room.dispose();
    const ok = rows.out.why === 'out' && rows.out.back && rows.out.one === 1 && Math.abs(rows.out.secs - P('match.lobby.ball.out')) <= 2 / 60 && rows.outSim.inRoam && rows.outSim.one === 1
      && rows.rest.why === 'rest' && Math.abs(rows.rest.secs - P('match.lobby.ball.rest')) <= 2 / 60 && rows.lost.why === 'lost' && rows.lost.one === 1
      && rows.held.restarts === 0 && rows.held.still && restarts >= 3;
    return { ok, rows, restarts };
  },

  // seat.add: a free lobby spot, clear of bodies and the ball; seat.remove of the ball holder: the ball drops loose
  // at his feet (one ball, nobody holding it), his body is gone, the seat a tombstone the next seat.add reuses; 12 at
  // most
  async seatAddRemoveHolder() {
    await ready();
    const room = lobby(2, { seed: 41 }), m = room.sim.match, world = room.sim.world;
    const r1 = room.event({ type: 'seat.add', member: 'c', loadout: { style: 'flash', zone: 'flash.speedDribble' } });
    run(room, 1, crowd);
    const sizeAfterOne = room.seats.length;
    run(room, 1, crowd);
    const c = room.seats[2]?.athlete;
    const others = room.seats.filter((s) => s.slot !== 2).map((s) => s.athlete);
    const added = { r1, sizeAfterOne, frameSeats: decodeFrame(splitWorldEvents(room.frames[0]).core, { nSeats: 2 }).seats.length, seats: room.seats.length, member: room.seats[2]?.member, style: room.seats[2]?.styleId, zone: room.seats[2]?.zoneId, inWorld: world.athletes.includes(c), inRoam: !!c && inRoam(room, c),
      clear: !!c && others.every((p) => hyp(p.pos.x - c.pos.x, p.pos.y - c.pos.y) >= P('match.lobby.spawn.clearBody') - 1.5) };
    // the holder leaves
    run(room, 30, () => fr());
    give(room, 1);
    const h = room.seats[1].athlete, feet = { x: h.pos.x, y: h.pos.y };
    const r2 = room.removeSeat(1);
    let n = run(room, 600, () => fr(), (r) => !r.seats[1].gone);
    const b = owned(room)[0];
    const removed = { r2, ticks: n, gone: room.seats[1].gone, controller: room.seats[1].controller, inWorld: world.athletes.includes(h), members: m.members.includes(h), balls: owned(room).length, holders: holders(room).length,
      d: b ? r3(hyp(b.x - feet.x, b.y - feet.y)) : null, kinds: seatsKinds(room.frames.at(-1), room.seats.length) };
    run(room, 60, () => fr());
    const loose = { balls: owned(room).length, holders: holders(room).length };
    // the tombstone is reused; then fill to 12
    const r3_ = room.addSeat({ member: 'd' });
    run(room, 2, () => fr());
    const reused = { r3: r3_, slot: r3_.seat, member: room.seats[1].member, gone: room.seats[1].gone };
    const adds = [];
    for (let k = 0; k < 12; k++) adds.push(room.addSeat({ member: `x${k}` }).ok);
    run(room, 2, () => fr());
    const live = room.seats.filter((s) => !s.gone).length, full = room.addSeat({ member: 'late' });
    const bodies = room.seats.filter((s) => !s.gone).map((s) => s.athlete);
    let minD = Infinity;
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) minD = Math.min(minD, hyp(bodies[i].pos.x - bodies[j].pos.x, bodies[i].pos.y - bodies[j].pos.y));
    run(room, 300, crowd);
    const end = { live, full, adds: adds.filter(Boolean).length, minD: r3(minD), inRoam: bodies.every((p) => inRoam(room, p)), twoHolders: room.sim.play.integrity.twoHolders, errors: room.errors.length, ai: room.ai };
    room.dispose();
    const ok = added.r1.ok && added.sizeAfterOne === 3 && added.frameSeats === 2 && added.seats === 3 && added.member === 'c' && added.style === 'flash' && added.zone === 'flash.speedDribble' && added.inWorld && added.inRoam && added.clear
      && removed.r2.ok && removed.gone && removed.controller === 'gone' && !removed.inWorld && !removed.members && removed.balls === 1 && removed.holders === 0 && removed.d != null && removed.d <= 2.5 && removed.kinds[1] === 'none'
      && loose.balls + loose.holders >= 1 && reused.r3.ok && reused.slot === 1 && reused.member === 'd' && !reused.gone
      && end.live === 12 && end.adds === 9 && !end.full.ok && end.full.reason === 'full' && end.minD >= 1.5 && end.inRoam && end.twoHolders === 0 && end.errors === 0 && !end.ai.styles && !end.ai.play;
    return { ok, added, removed, loose, reused, end };
  },

  // never any AI in a lobby: no Styles AI, no play AI, no controller but a human, and the play AI refuses to attach
  async noAI() {
    await ready();
    const room = lobby(3, { seed: 51 });
    const ctl = room.setController(0, 'ai'), bench = room.bench(1), resize = room.resize(2);
    let threw = null;
    const ai = createPlayAI(room.sim.play, { seed: 3 });
    try { ai.attach(room.seats[0].athlete); } catch (e) { threw = e.message; }
    let brain = null;
    try { ai.brainFor?.(room.seats[1].athlete); } catch (e) { brain = e.message; }
    const refused = ai.stats.lobbyRefused ?? null, attaches = ai.stats.attaches;
    ai.dispose?.();
    run(room, 120, crowd);
    const kinds = new Set(room.frames.flatMap((b) => seatsKinds(b, room.seats.length)));
    const out = { roomAI: room.ai, ctl, bench, resize, threw, brain, refused, attaches, kinds: [...kinds], controllers: room.seats.map((s) => s.controller) };
    room.dispose();
    const ok = !out.roomAI.styles && !out.roomAI.play && out.roomAI.attaches === 0 && !ctl.ok && !bench.ok && !resize.ok && /no AI in a lobby/.test(threw || '') && /no AI in a lobby/.test(brain || '')
      && attaches === 0 && !kinds.has('ai') && out.controllers.every((c) => c === 'human');
    return { ok, ...out };
  },

  // bodies stay inside the stage's roam bounds whatever moves them: a teleport out, a huge outward velocity, a
  // knockdown toward the edge (court and beach)
  async roamBounds() {
    await ready();
    const rows = [];
    for (const stage of ['court', 'beach']) {
      const room = lobby(2, { seed: 61, stage }), play = room.sim.play, E = play.engine, R = play.court.roam(), [a, b] = room.seats.map((s) => s.athlete);
      const mg = P('match.lobby.roam.margin');
      teleport(a, R.x1 + 15, (R.y0 + R.y1) / 2, 0);
      run(room, 1, () => fr());
      const tele = inRoam(room, a, mg);
      teleport(a, R.x0 + 3, (R.y0 + R.y1) / 2, Math.PI);
      a.vel.x = -120;
      run(room, 30, () => fr(K.A | K.SHIFT));
      const vel = inRoam(room, a, mg);
      teleport(b, (R.x0 + R.x1) / 2, R.y1 - 2, 0);
      const kd = !!E.knockdown(b, 1.2, { x: 0, y: 1 }, { cause: 'test', ankle: false });
      b.vel.y = 80;
      let worst = 0;
      run(room, 120, () => fr(), () => { worst = Math.max(worst, b.pos.y - (R.y1 - mg)); });
      rows.push({ stage, roam: R, tele, vel, kd, knock: inRoam(room, b, mg), worst: r3(worst), clamps: room.sim.match.clamps, errors: room.errors.length });
      room.dispose();
    }
    const ok = rows.every((r) => r.tele && r.vel && r.knock && r.worst <= 1e-6 && r.clamps > 0 && r.errors === 0) && rows[0].roam.x1 !== rows[1].roam.x1;
    return { ok, rows };
  },

  // segments: a court 2v2, then a beach lobby, a forest lobby, then the same court 2v2 again - every stage's colliders
  // in force while its room lives, the court's back after each dispose, the stage id in the hash, and the 2v2 hash
  // the same before and after the beach and the forest (nothing left behind)
  async segmentsClean() {
    await ready();
    const STAGE = await import('../stage/index.js');
    const same = (list) => list.length === COURT_COLLIDERS.length && list.every((c, i) => c === COURT_COLLIDERS[i]);
    const match = () => {
      const r = createRoom({ mode: '2v2', seed: 71, stage: 'court', authority: true });
      run(r, 360);
      const h = r.hash(); r.dispose(); return h;
    };
    const h0 = match();
    const rows = [];
    for (const stage of ['beach', 'forest', 'court']) {
      const st = resolveStage(stage);
      const room = lobby(3, { seed: 72, stage });
      const inForce = room.sim.play.court.colliders(), cur = currentColliders();
      const live = { stage: room.stageId, inForce: inForce.length, isStage: st.colliders.every((c) => cur.includes(c)), arena: ARENA_COLLIDERS.length, view: room.view().stage };
      run(room, 300, crowd);
      const hash = room.hash();
      room.dispose();
      rows.push({ ...live, hash, after: { court: same(currentColliders()) && same(ARENA_COLLIDERS), stage: STAGE.currentStage().id } });
    }
    // the same lobby on another stage hashes differently (the stage id is in the hash)
    const hs = rows.map((r) => r.hash);
    const h1 = match();
    let bad = null;
    try { createRoom({ mode: 'lobby', seed: 1, stage: 'moon', authority: true, seats: [{ member: 'a' }] }).dispose(); } catch (e) { bad = e.message; }
    const ok = h0 === h1 && new Set(hs).size === hs.length && rows.every((r) => r.stage === r.view && r.isStage && r.after.court && r.after.stage === 'court')
      && same(currentColliders()) && !!bad;
    return { ok, h0, h1, rows, bad, stats: STAGE.stageStats() };
  },

  // a lobby roll keeps each seat's cooldowns, charges, uses and meters (it used to reset them: a free cooldown reset
  // every LOBBY_MAX_TICKS); a replica built from the roll's config is the same; a changed Style starts fresh
  async rollKeepsCooldowns() {
    await ready();
    const A = lobby(2, { seed: 41, loadouts: [{ style: 'ace' }, { style: 'giant' }] });
    run(A, 30, crowd);
    const p0 = A.seats[0].athlete, L = A.sim.layer;
    const ab = L.abilityDef('ace.drive'), st = L.abilities.stateOf(p0, ab);
    st.cd = 37.5; p0.anime.meter.zone = 0.42; p0.anime.meter.awaken = 0.17;
    const c = A.carry();
    const seats = c.seats.map((x) => ({ member: x.member, loadout: { style: x.style }, at: { x: x.x, y: x.y, face: x.face, style: x.style, abil: x.abil, meter: x.meter } }));
    // seat 1 changed Style meanwhile: his old states don't follow him
    seats[1].loadout = { style: 'flash' };
    const cfg = { mode: 'lobby', seed: 42, seats };
    const B = createRoom({ ...cfg, authority: true }), R = createRoom({ ...cfg, authority: false });
    const q0 = B.seats[0].athlete, q1 = B.seats[1].athlete, LB = B.sim.layer;
    const out = { cd: r3(LB.abilities.stateOf(q0, LB.abilityDef('ace.drive')).cd), zone: q0.anime.meter.zone, awaken: q0.anime.meter.awaken,
      moved: r3(hyp(q0.pos.x - p0.pos.x, q0.pos.y - p0.pos.y)), s1Style: LB.styleOf(q1)?.id, s1Cds: [...q1.anime.abil.values()].filter((x) => x.cd > 0).length };
    run(B, 60, crowd); for (const f of B.frames) R.apply(f);
    out.same = B.hash() === R.hash(); out.errors = A.errors.length + B.errors.length + R.errors.length;
    for (const r of [A, B, R]) r.dispose();
    const ok = out.cd === 37.5 && out.zone === 0.42 && out.awaken === 0.17 && out.moved < 0.01 && out.s1Style === 'flash' && out.s1Cds === 0 && out.same && out.errors === 0;
    return { ok, ...out };
  },
  // WORLD-QA.md bug 2: someone joins and leaves before his seat comes in, while someone else's add is queued behind
  // his - and the server hands the freed number to the next joiner. Slot numbers stay contiguous (add, then remove,
  // then the reuse), and a replica built from the empty config follows every frame with no error and no resync
  async joinLeaveBeforeArrival() {
    await ready();
    const room = createRoom({ mode: 'lobby', seed: 31, authority: true, seats: [] });
    const rep = createRoom({ mode: 'lobby', seed: 31, authority: false, seats: [] });
    const a = room.event({ type: 'seat.add', seat: 0, member: 'A' }), b = room.event({ type: 'seat.add', seat: 1, member: 'B' });
    const ra = room.event({ type: 'seat.remove', seat: 0 });
    const c = room.event({ type: 'seat.add', seat: 0, member: 'C' });
    let repErr = null;
    for (let t = 0; t < 240; t++) { run(room, 1, crowd); try { rep.apply(room.frames.at(-1)); } catch (e) { repErr = String(e.message || e); break; } }
    const view = (r) => r.seats.map((s) => (s.gone ? 'x' : s.member));
    const out = { a: a?.ok, b: b?.ok, ra: ra?.ok, c: c?.ok, seats: view(room), repSeats: view(rep), repErr, same: room.hash() === rep.hash(), errors: room.errors.length + rep.errors.length };
    room.dispose(); rep.dispose();
    const ok = out.a && out.b && out.ra && out.c && !repErr && sameList(out.seats, ['C', 'B']) && sameList(out.repSeats, out.seats) && out.same && out.errors === 0;
    return { ok, ...out };
  },
  // determinism: two authorities with the same config, inputs and world events (seat.add, a loadout, the holder's
  // seat.remove, a re-add) hash the same every 30 ticks; a replica applying the frames does too; another seed differs
  async lobbyDeterminism() {
    await ready();
    const script = (room, t) => {
      if (t === 40) room.event({ type: 'seat.add', member: 'late', loadout: { style: 'giant' } });
      if (t === 90) room.event({ type: 'loadout', seat: 0, loadout: { style: 'phantom', zone: 'phantom.dime' } });
      if (t === 150) { const h = room.seats.find((s) => !s.gone && s.athlete.ball); room.event({ type: 'seat.remove', seat: h ? h.slot : 1 }); }
      if (t === 260) room.event({ type: 'seat.add', member: 'again' });
    };
    const go = (seed) => {
      const room = lobby(3, { seed }), hs = [];
      for (let t = 0; t < 480; t++) { script(room, t); run(room, 1, crowd); if (t % 30 === 29) hs.push(room.hash()); }
      return { room, hs };
    };
    const A = go(81), B = go(81), C = go(82);
    const rep = lobby(3, { seed: 81, authority: false }), rh = [];
    A.room.frames.forEach((f, i) => { rep.apply(f); if (i % 30 === 29) rh.push(rep.hash()); });
    const out = { n: A.hs.length, AB: sameList(A.hs, B.hs), AR: sameList(A.hs, rh), AC: A.hs.at(-1) !== C.hs.at(-1), seats: A.room.seats.map((s) => (s.gone ? 'x' : s.member)), repSeats: rep.seats.map((s) => (s.gone ? 'x' : s.member)),
      worldBlocks: A.room.frames.filter((f) => splitWorldEvents(f).events?.length).length, errors: A.room.errors.length + rep.errors.length };
    for (const r of [A.room, B.room, C.room, rep]) r.dispose();
    const ok = out.AB && out.AR && out.AC && sameList(out.seats, out.repSeats) && out.worldBlocks >= 4 && out.errors === 0;
    return { ok, ...out };
  },
};
