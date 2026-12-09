// The mid-match roster and loadouts (directive 11, W2; docs/anime/WORLD-PLAN.md s.4; net/room.js, play/roster.js):
// the bench ('vacant' controller) takes a body out of play - a ball holder's ball goes through the turnover path (a
// team-mate's hands, else an opponent's, else loose), never deleted, never doubled; the clock and the score don't move;
// unbench comes in at a clear sideline spot. Loadouts: a lobby applies them at the next safe point; a match
// (policy 'deadBall') only at a dead ball and with every ability slot on its full cooldown; 'never' keeps it for the
// next game. A 1v1 grows with resize. The same config and events give the same hash on a replica.
import { createRoom, splitWorldEvents } from '../net/room.js';
import { entryIds } from '../core/ability.js';
import { P } from '../parity/index.js';
import { run, fr, hyp, r3, on, owned, holders, ready, crowd, seatsKinds } from './world-lobby.test.js';

const DEAD = new Set(['prep', 'scoreReset', 'results']);
const gameBalls = (room) => owned(room).length + holders(room).length;
const slotStates = (room, p) => {
  const L = room.sim.layer, rec = p.anime, out = [];
  for (const sl of ['a1', 'a2', 'a3']) for (const id of entryIds(rec?.slotMap?.[sl])) {
    const ab = L.abilityDef(id); if (!ab) continue;
    const st = L.abilities.stateOf(p, ab);
    out.push({ id, cd: r3(st.cd), cdMax: r3(st.cdMax), charges: st.charges });
  }
  return out;
};
// run until an AI of the room holds the ball in live play (cap ticks): his seat, or null
function untilHolder(room, cap = 1500, team = null) {
  let s = null;
  run(room, cap, null, (r) => {
    if (r.sim.match.state !== 'live') return true;
    s = r.seats.find((x) => !x.gone && !x.benched && x.athlete.ball && x.base === 'ai' && (team == null || x.team === team)) || null;
    return !s;
  });
  return s;
}

export const tests = {
  // 2v2, all AI: the ball holder goes to the bench mid-play - his ball goes to a team-mate (or the turnover path), one
  // ball the whole time, nobody holding two, the score and the clock untouched by it; the body out of the world, the
  // seat 'vacant' in view; then back in (the AI) at the sideline, clear of everyone
  async benchHolder() {
    await ready();
    const room = createRoom({ mode: '2v2', seed: 9, authority: true }), m = room.sim.match, world = room.sim.world;
    const changes = on(room, 'match:roster');
    const s = untilHolder(room);
    if (!s) { room.dispose(); return { ok: false, why: 'no AI holder' }; }
    const p = s.athlete, mate = room.seats.find((x) => x.team === s.team && x !== s).athlete;
    const before = { score: [...m.score], clock: r3(m.clock), state: m.state, tick: room.tick };
    const r = room.bench(s.slot);
    let balls = new Set(), two = 0, scoreAt = null, clockAt = null, n = 0;
    n = run(room, 700, null, (x) => { balls.add(gameBalls(x)); if (holders(x).filter((h) => h === p).length) two += 0; if (s.benched && !scoreAt) { scoreAt = [...m.score]; clockAt = r3(m.clock); } return !s.benched; });
    const benched = { r, ticks: n, benched: s.benched, inWorld: world.athletes.includes(p), hasBall: !!p.ball, mateBall: !!mate.ball, scoreAt, clockAt, balls: [...balls],
      view: room.view().athletes[s.slot], change: changes.find((c) => c.change === 'bench')?.why ?? null };
    // a while on the bench: still one ball, never him
    let seen = 0;
    run(room, 300, null, (x) => { balls.add(gameBalls(x)); if (x.sim.world.athletes.includes(p)) seen++; if (holders(x).length > 1) two++; });
    const benchWhile = { seen, clock: r3(m.clock), balls: [...balls] };
    // back in
    const u = room.unbench(s.slot, 'ai');
    n = run(room, 700, null, () => s.benched);
    const others = world.athletes.filter((a) => a !== p);
    const back = { u, ticks: n, benched: s.benched, inWorld: world.athletes.includes(p), x: r3(p.pos.x), y: r3(p.pos.y), minD: r3(Math.min(...others.map((a) => hyp(a.pos.x - p.pos.x, a.pos.y - p.pos.y)))),
      inTeam: m.teams[s.team].includes(p), controller: s.controller };
    run(room, 600, null, (x) => { if (holders(x).length > 1) two++; balls.add(gameBalls(x)); });
    const out = { slot: s.slot, before, benched, benchWhile, back, two, balls: [...balls], twoHolders: room.sim.play.integrity.twoHolders, errors: room.errors.length };
    room.dispose();
    const ok = r.ok && benched.benched && !benched.inWorld && !benched.hasBall && benched.scoreAt?.[0] === before.score[0] && benched.scoreAt?.[1] === before.score[1]
      && benched.clockAt <= before.clock && benched.view?.benched && benchWhile.seen === 0 && benchWhile.clock < benched.clockAt
      && u.ok && !back.benched && back.inWorld && back.inTeam && back.minD >= 3 && out.two === 0 && out.twoHolders === 0 && out.balls.every((k) => k === 1) && out.errors === 0;
    return { ok, ...out };
  },

  // the WORLD-PLAN seats config: 2v2 with a vacant seat - benched from the start (out of the world, the match plays
  // 2 on 1); a human takes the seat over mid-game: unbenched at the sideline, his seat's frames are human ones (moved: informational - an inbounder
  // holding the ball at a restart stands until he passes, as before directive 11)
  async vacantSeatConfig() {
    await ready();
    const room = createRoom({ mode: '2v2', seed: 12, stage: 'court', authority: true, rules: { jerseys: true, aiReplace: true, loadoutPolicy: 'deadBall' },
      seats: [{ team: 0, ctl: 'ai', loadout: { style: 'flash' } }, { team: 0, ctl: 'ai' }, { team: 1, ctl: 'ai' }, { team: 1, ctl: 'vacant', member: 'm9' }] });
    const s = room.seats[3], world = room.sim.world, m = room.sim.match;
    const start = { benched: s.benched, inWorld: world.athletes.includes(s.athlete), controller: s.controller, style0: room.seats[0].styleId, positions: room.view().athletes.map((a) => a.controller) };
    run(room, 600);
    const mid = { state: m.state, inWorld: world.athletes.includes(s.athlete), errors: room.errors.length };
    const r = room.setController(3, 'human');
    const n = run(room, 700, () => fr(), () => s.benched || s.base !== 'human');
    const p = s.athlete;
    run(room, 900, () => fr(), () => m.state !== 'live');
    const x0 = p.pos.x;
    run(room, 30, (t, slot) => (slot === 3 ? fr(8) : fr()));
    const kind = seatsKinds(room.frames.at(-1), 4)[3];
    const out = { start, mid, r, ticks: n, benched: s.benched, base: s.base, inWorld: world.athletes.includes(p), moved: r3(p.pos.x - x0), kind, inTeam: m.teams[1].includes(p), errors: room.errors.length, twoHolders: room.sim.play.integrity.twoHolders };
    room.dispose();
    const ok = start.benched && !start.inWorld && start.style0 === 'flash' && mid.errors === 0 && !mid.inWorld && r.ok && !out.benched && out.base === 'human' && out.inWorld && out.inTeam && out.kind === 'human' && out.errors === 0 && out.twoHolders === 0;
    return { ok, ...out };
  },

  // the bench in a replica: the same frames give the same hash (the bench / unbench ride the controller events)
  async benchDeterminism() {
    await ready();
    const cfg = { mode: '2v2', seed: 15, stage: 'court' };
    const A = createRoom({ ...cfg, authority: true }), B = createRoom({ ...cfg, authority: false });
    const ha = [], hb = [];
    for (let t = 0; t < 1500; t++) {
      if (t === 300) A.bench(1);
      if (t === 700) A.bench(2);
      if (t === 900) A.unbench(1, 'ai');
      if (t === 1200) A.unbench(2, 'ai');
      const f = A.produce(new Map()); A.apply(f); B.apply(f);
      if (t % 50 === 49) { ha.push(A.hash()); hb.push(B.hash()); }
    }
    const out = { n: ha.length, same: ha.every((h, i) => h === hb[i]), benched: A.seats.map((s) => !!s.benched), errors: A.errors.length + B.errors.length, sawBench: A.view().athletes.length };
    A.dispose(); B.dispose();
    return { ok: out.same && out.errors === 0, ...out };
  },

  // a lobby loadout: applied at the next safe point (not stuck behind a dead ball - there is none), the Style and Zone
  // changed, its abilities fresh (no forced cooldowns in a lobby)
  async loadoutLobby() {
    await ready();
    const room = createRoom({ mode: 'lobby', seed: 17, authority: true, seats: [{ member: 'a', loadout: { style: 'flash' } }, { member: 'b' }] });
    const ev = on(room, 'match:loadout'), s = room.seats[0];
    run(room, 30, crowd);
    const r = room.event({ type: 'loadout', seat: 0, loadout: { style: 'giant', zone: 'giant.posterizer' } });
    const n = run(room, 600, crowd, () => !ev.length);
    const st = slotStates(room, s.athlete);
    const out = { r, ticks: n, style: s.styleId, zone: s.zoneId, ev: ev.map((e) => ({ style: e.style, zone: e.zone, lobby: e.lobby })), slots: st, errors: room.errors.length };
    // a bad Style is refused at once
    out.bad = room.setLoadout(1, { style: 'nobody' });
    room.dispose();
    const ok = r.ok && r.when === 'safe point' && out.style === 'giant' && out.zone === 'giant.posterizer' && out.ev.length === 1 && out.ev[0].lobby && st.length > 0 && st.every((x) => x.cd === 0) && !out.bad.ok && out.errors === 0;
    return { ok, ...out };
  },

  // a match loadout ('deadBall'): queued while the ball is live, applied at the next dead ball (a basket's
  // scoreReset) with every ability slot on its full cooldown and no charge; 'never' keeps it for the next game
  async loadoutDeadBall() {
    await ready();
    const room = createRoom({ mode: '2v2', seed: 19, authority: true, styles: { home: ['flash', 'giant'], away: ['emperor', 'lock'] } }), m = room.sim.match, s = room.seats[0];
    const ev = on(room, 'match:loadout');
    run(room, 1200, null, (r) => r.sim.match.state !== 'live');
    run(room, 30);
    const live0 = m.state;
    const r = room.setLoadout(0, { style: 'phantom', zone: 'phantom.dime' });
    // a while of live play: nothing yet (unless the ball happened to die: then it must be dead now)
    let appliedState = null;
    room.sim.layer.bus.on('match:loadout', () => { appliedState = m.state; });
    run(room, 60, null, () => !ev.length);
    const early = ev.length ? { state: appliedState } : null;
    // force the dead ball: a basket for the other team
    if (!ev.length) { const by = room.seats[2].athlete; m.scored({ by, pts: 2 }); }
    const n = run(room, 900, null, () => !ev.length);
    const st = ev.length ? slotStates(room, s.athlete) : [];
    const out = { live0, r, early, ticks: n, appliedState, style: s.styleId, zone: s.zoneId, slots: st, pending: room.pendingWorld, errors: room.errors.length };
    room.dispose();
    // 'never': kept for the next game (rematchConfig carries it); nothing changes now
    const R2 = createRoom({ mode: '1v1', seed: 23, authority: true, rules: { loadoutPolicy: 'never' } });
    run(R2, 30);
    const style2 = R2.seats[0].styleId, r2 = R2.setLoadout(0, { style: 'sniper' });
    run(R2, 600);
    const never = { r2, style: R2.seats[0].styleId, was: style2, next: R2.rematchConfig().styles.home[0], pending: R2.pendingWorld.length };
    R2.dispose();
    const ok = live0 === 'live' && r.ok && r.when === 'dead ball' && DEAD.has(appliedState) && out.style === 'phantom' && out.zone === 'phantom.dime' && st.length > 0
      && st.every((x) => x.cdMax === 0 || (x.cd >= x.cdMax - 2 / 60 && x.charges === 0)) && st.some((x) => x.cdMax > 0) && out.errors === 0
      && never.r2.ok && never.r2.when === 'next game' && never.style === never.was && never.next?.style === 'sniper' && never.pending === 0;
    return { ok, ...out, never };
  },

  // format growth from 1v1: resize(2) adds a seat per team mid-game (the AI), the game goes on; at the next restart
  // after a score it goes full court (both baskets, no clear-back, the 2v2 name) - it used to stay half court until
  // the next game; the next game (rematchConfig) is a real 2v2; a replica given the same frames hashes the same
  async growFrom1v1() {
    await ready();
    const room = createRoom({ mode: '1v1', seed: 25, authority: true }), m = room.sim.match;
    const rep = createRoom({ mode: '1v1', seed: 25, authority: false });
    run(room, 400);
    const court0 = m.rules?.court ?? null;
    const r = room.resize(2);
    const n = run(room, 900, null, () => room.teamSize < 2);
    const courtBefore = m.rules?.court ?? null;
    const n2 = run(room, 6000, null, () => m.rules.court !== 'full');
    run(room, 600);
    let repErr = null; try { for (const f of room.frames) rep.apply(f); } catch (e) { repErr = String(e.message || e); }
    const H = room.sim.play.court.hoops();
    const out = { r, ticks: n, teamSize: room.teamSize, seats: room.seats.length, inWorld: room.seats.filter((s) => room.sim.world.athletes.includes(s.athlete)).length, court0, courtBefore, court: m.rules?.court ?? null,
      fullAfter: n2, bothBaskets: m.attack[0] !== m.attack[1] && m.attack.includes(H[0]) && m.attack.includes(H[1]), clearBack: m.rules.clearBack, mode: m.mode,
      state: m.state, score: [...m.score], next: room.rematchConfig().mode, same: !repErr && room.hash() === rep.hash(), repErr, errors: room.errors.length, twoHolders: room.sim.play.integrity.twoHolders };
    room.dispose(); rep.dispose();
    const ok = r.ok && out.teamSize === 2 && out.seats === 4 && out.inWorld === 4 && out.court0 === 'half' && out.courtBefore === 'half' && out.court === 'full' && out.bothBaskets && out.clearBack === false
      && out.mode === '2v2' && out.next === '2v2' && out.same && out.errors === 0 && out.twoHolders === 0;
    return { ok, ...out };
  },
};
