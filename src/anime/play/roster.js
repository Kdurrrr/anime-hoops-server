// Live rosters (A04; directive 09 sections 6-11 and 30; docs/anime/play-roster.md). The sim side of multiplayer seats:
// who controls each athlete, takeover and hand-back at safe ticks, live joins, live 2v2 -> 3v3, positions. Every
// operation is a deterministic function of the sim state and its arguments, applied at a tick boundary (the room calls
// it before the step; a deferred one is applied at the end of a frame, which is the boundary before the next step).
// No DOM, no clock, no Math.random, no RNG draw at all: placement and names are computed, not rolled. A match with no
// roster operation runs exactly as before (the frame hook only reads).
//
// install(play) -> play.roster
//   seats() -> [{ slot, team, index, pos, styleId, controller, kind, pending, athlete, name, session, reservedFor,
//                 human, entering }]
//        slot        a stable id for the match: team * roster.slotStride (8) + index for a team's first 8 seats, then
//                    16, 17, ... for later joins; never reused for another athlete in one match
//        index       the athlete's per-team index (p.playTeam.slot; 0 = the restarter); never reused either
//        kind        the controller asked for: 'human' | 'ai' | 'recovery'
//        controller  what the UI shows: kind, or 'cinematic' while a cinematic / ragdoll / committed action holds the
//                    athlete (read-only, derived every call)
//        pending     null | { kind, since, tick, why } (a deferred change) | { join: true, ... } | { vacate: true, ... }
//   setController(slot, kind, { source, session, ctrl, abilityBuffer, force }) -> { ok, when: 'now' | 'deferred', reason }
//        exactly ONE input authority per athlete at any tick: a human's source (play.input.setHuman) and a movement
//        controller that reads the same source (HumanSeat), or an AI brain (the adapter); never both
//   add(team, { styleId, zone, pos, controller, source, session }) -> seat (+ ok, when) | { ok: false, reason }
//   remove(slot, { vacate }) -> { ok, when, reason }    default: the AI plays the seat; vacate: the athlete leaves
//   resize(size, { styles }) -> { ok, added, removed, reason }        never below the humans seated
//   setPos(slot, pos) / swap(slotA, slotB) -> { ok, reason }
//   useAI({ attach(p, info) -> brain, detach(p), setPos?(p, pos) })   info: { team, slot (per-team index), pos, seat }
//   positions(team) -> [{ pos, state, slot }]   state: 'human' | 'ai' | 'recovery' | 'pending' | 'available' | 'disabled'
//   summary() -> { humans, ai, recovery, vacant, size, capacity, recommend }    (team balance, section 11.2)
//   busy(p) -> reason | null      why a controller change would wait now (the safe-transfer rule)
//   bench(slot | p, { why }) -> { ok, reason, ball }   directive 11 (W2): the seat's body leaves the court - out of the
//        world (no collisions, nobody targets, guards, passes to or spaces off it) and out of its team array, its seat
//        kept (cooldowns and meters too). Everything it was doing ends. A ball in its hands is handed to the nearest
//        team-mate on the court, else to the nearest opponent (a turnover), else dropped loose at its feet: never
//        deleted, never doubled (refused, nothing changed, if none of those can happen). The caller picks the safe
//        tick (net/room.js: a controller change to 'vacant' waits for one, capped)
//   unbench(slot | p, { x, y, face }) -> { ok, reason, at }   back on at entryPoint(team) (or the spot given), with
//        the join grace (no steal for roster.join.grace s)
//   entryPoint(team) -> { x, y, face, score }   the team's sideline in its own half, half-court end first; clear of
//        bodies, the ball and its lines, dunk impacts and shot waves (the join clearances); else the roomiest
//   isHuman(p), seatOf(p), seat(slot), check() -> [problems] (the one-authority invariant), tick, log, stats
// Events on the play bus: EV.MATCH + 'roster' { change: 'join' | 'leave' | 'takeover' | 'release' | 'resize' | 'pos' |
//   'deferred', slot, team, pos, controller, from, why } (the field is 'change', not 'type': the bus sets e.type to the
//   event's own name). log entries keep 'type'.
import { P } from '../parity/index.js';
import { REASON, EV, ACT, PASS_CAT, actFamily } from './contracts.js';
import { teleport } from './match.js';
import { POSITIONS } from '../../team/roster.js';

const KINDS = Object.freeze(['human', 'ai', 'recovery']);
const UNSAFE_PASS = new Set([PASS_CAT.PROTECTED, PASS_CAT.CINEMATIC, PASS_CAT.UNINTERRUPTIBLE]);
const LOG_MAX = 1024;
const EPS = 1e-9;
const hyp = (x, y) => Math.hypot(x, y);          // (called, not captured: net/dmath swaps Math.hypot)

// a human seat's movement controller: the engine polls it first each frame (World.pollInputs), and it reads the
// human's source then, once; play.input reads the same frame through take() (setHuman's source). So the source is
// called exactly once a frame and drives both movement and presses. (The class name holds 'Human': the Styles AI's
// default isHuman test reads it.)
export class HumanSeat {
  constructor(source) { this.source = source; this.raw = null; this.reads = 0; this.info = { role: '-', state: 'human' }; this.humanSeat = true; }
  pull() {
    let r;
    try { r = this.source() || {}; } catch { r = {}; }
    this.reads++;
    // (a frame that never reached play.input - a frozen frame - keeps its key edges for the next one)
    if (this.raw) r = { ...r, pressed: [...(this.raw.pressed || []), ...(r.pressed || [])], released: [...(this.raw.released || []), ...(r.released || [])] };
    this.raw = r;
    return r;
  }
  take() { const r = this.raw || this.pull(); this.raw = null; return r; }
  read() {
    const r = this.pull(), d = r.down;
    const has = (c) => !!d && (typeof d.has === 'function' ? d.has(c) : Array.isArray(d) && d.includes(c));
    let x = 0, y = 0;
    if (r.dir && (r.dir.x || r.dir.y)) { x = r.dir.x; y = r.dir.y; }
    else { if (has('KeyA')) x -= 1; if (has('KeyD')) x += 1; if (has('KeyW')) y -= 1; if (has('KeyS')) y += 1; }
    const l = hyp(x, y);
    const dir = l > 1 ? { x: x / l, y: y / l } : { x, y };
    const sprint = r.sprint != null ? !!r.sprint : has('ShiftLeft') || has('ShiftRight');
    return { dir, sprint, walk: false, faceAt: null, lookAt: null, moves: [], arrows: [], shootHeld: false, pass: 0 };
  }
}

export function install(play) {
  const world = play.world, layer = play.layer;
  const now = () => play.now();
  const log = [];
  const stats = { applied: 0, deferred: 0, maxDeferTicks: 0, maxDeferS: 0, forced: 0, joins: 0, joinDeferTicks: 0, vacated: 0 };
  let m = null, seats = new Map(), byAthlete = new Map(), nextIndex = [0, 0], nextExtra = 0, adapter = null, tick = 0;

  const cineHeld = (q) => (q?.anime?.statuses || []).some((s) => s.cat === 'cine' && s.left > 0);
  const emit = (type, seat, extra = {}) => play.emit(EV.MATCH + 'roster', { who: seat?.athlete || null, change: type, slot: seat?.slot ?? null, team: seat?.team ?? null, pos: seat?.pos ?? null, controller: seat?.kind ?? null, ...extra });
  const note = (type, seat, extra = {}) => { log.push({ t: +world.time.toFixed(6), tick, type, slot: seat?.slot ?? null, team: seat?.team ?? null, ...extra }); if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX); };

  // ---------------------------------------------------------------- the seats of the match running now
  function slotFor(team, index) { const S = P('roster.slotStride'); return index < S ? team * S + index : 2 * S + nextExtra++; }
  function sync() {
    const cur = play.match?.current?.() || null;
    if (cur === m) return m;
    m = cur; seats = new Map(); byAthlete = new Map(); nextIndex = [0, 0]; nextExtra = 0;
    if (!m) return null;
    for (const team of [0, 1]) m.teams[team].forEach((p, k) => {
      const index = p.playTeam?.slot ?? k;
      const kind = play.input.isHuman(p) ? 'human' : 'ai';
      const seat = { slot: slotFor(team, index), team, index, pos: p.playTeam?.pos ?? 'F', athlete: p, kind, session: null, reservedFor: null, recoverySince: null, pending: null, enterUntil: -Infinity, hs: null };
      seats.set(seat.slot, seat); byAthlete.set(p, seat);
      nextIndex[team] = Math.max(nextIndex[team], index + 1);
    });
    return m;
  }
  const live = () => [...seats.values()].filter((s) => !s.gone);
  const teamSeats = (team) => live().filter((s) => s.team === team);

  // ---------------------------------------------------------------- the safe-transfer rule
  // why a controller change would wait now (null: safe). Committed: a shot before its release (prep, rise), a layup
  // or dunk (and a dunk's hang), a pass before the ball leaves (windup), a Style ability holding the action slot or
  // still running in the Styles layer, a protected pass of his in the air, a cinematic status, a ragdoll, a
  // reservation. Inherited as they are: the inbound, a pump fake's root, a dribble, a steal, a jump, an ankle break.
  function busy(p) {
    if (!p) return null;
    if (cineHeld(p)) return 'cinematic';
    const rv = play.ragdoll?.state?.(p); if (rv && !rv.cosmetic) return 'ragdoll';
    const R = play.reserve?.of?.(p); if (R && R.state === 'live') return 'reserved';
    if (p.hangState) return 'dunk';
    for (const r of p.play?.runs || []) {
      if (r.done) continue;
      const ph = r.phases[r.i]?.[0];
      if (r.id === ACT.SHOOT && ph !== 'follow') return 'shot';
      if (r.id === ACT.DUNK) return 'dunk';
      if (r.id === ACT.LAYUP && ph !== 'follow') return 'layup';
      if (r.id === ACT.PASS && ph === 'windup') return 'pass';
      if (actFamily(r.id) === 'ability') return 'ability';
    }
    if ((p.anime?.runs || []).some((r) => !r.done && !r.resolved)) return 'ability';
    const F = play.ball?.flight?.();
    if (F && F.by === p && UNSAFE_PASS.has(F.category)) return 'protected pass';
    return null;
  }
  // why a new athlete can't come on now (null: now is fine): a shot at the rim, the inbound, a cinematic anywhere
  function joinBlock() {
    if (!m) return 'no match';
    if (m.shotInAir()) return 'shot';
    if (play.inbound?.current?.()) return 'inbound';
    try { if (layer.paused?.()) return 'cinematic'; } catch { /* (no pause) */ }
    for (const q of world.athletes) if (cineHeld(q)) return 'cinematic';
    return null;
  }

  // ---------------------------------------------------------------- controllers
  function clearInputState(p) {
    const rec = p.play;
    if (rec) {
      for (const a of Object.keys(rec.held || {})) rec.held[a] = null;
      for (const a of Object.keys(rec.holdUntil || {})) rec.holdUntil[a] = null;
      rec.buf = null; rec.chord = null; rec.mouse = null; rec.faceLock = false;
    }
    try { layer.abilities?.clearBuffer?.(p, 'controller'); } catch (e) { play.report(e, 'roster clear buffer'); }
  }
  function brainFor(p, seat) {
    const info = { team: seat.team, slot: seat.index, pos: seat.pos, seat: seat.slot };
    let b = null;
    if (adapter) b = adapter.attach(p, info);
    else if (m?.opts?.brainFor) b = m.opts.brainFor(p, info);
    return b || null;
  }
  function detachAI(p) { try { adapter?.detach?.(p); } catch (e) { play.report(e, 'roster detach'); } }
  // the change itself (at a boundary): the old authority off, the new one on, nothing else of the athlete touched
  function apply(seat, kind, o = {}, why = '') {
    const p = seat.athlete, from = seat.kind;
    if (kind === 'human') {
      const src = o.ctrl ? o.source : null;
      if (from === 'ai' || from === 'recovery') detachAI(p);
      // (the same human on a new source - a quick reconnect - keeps his keys; anyone else starts with none held)
      if (from !== 'human') clearInputState(p);
      const hs = o.ctrl ? null : new HumanSeat(o.source);
      p.ctrl = o.ctrl || hs;
      play.input.setHuman(p, hs ? () => hs.take() : src);
      if (o.abilityBuffer != null) layer.abilities?.setBuffer?.(p, o.abilityBuffer);
      Object.assign(seat, { kind, hs, session: o.session ?? null, reservedFor: null, recoverySince: null });
    } else {
      // (from a human: his source off, a brain on; ai <-> recovery: the same brain plays on, only the flag changes)
      if (from === 'human') {
        play.input.setHuman(p, null);
        clearInputState(p);
        if (p.anime?.abBufLife > 0) layer.abilities?.setBuffer?.(p, 0);
        const b = o.ctrl || brainFor(p, seat);
        if (b && p.ctrl !== b) p.ctrl = b;
      }
      Object.assign(seat, { kind, hs: null, reservedFor: kind === 'recovery' ? (seat.session ?? o.session ?? null) : null, recoverySince: kind === 'recovery' ? world.time : null });
      if (kind !== 'recovery') seat.session = null;
    }
    seat.pending = null;
    stats.applied++;
    const type = kind === 'human' ? 'takeover' : 'release';
    note(type, seat, { controller: kind, from, why });
    emit(type, seat, { from, why });
  }

  // (also takes the room's shape: setController(athlete | slot, { controller, ctrl, source, ... }))
  function setController(slot, kind, o = {}) {
    if (kind && typeof kind === 'object') { o = kind; kind = o.controller ?? o.kind; }
    sync();
    if (slot && typeof slot === 'object') slot = byAthlete.get(slot)?.slot ?? -1;
    const seat = seats.get(slot);
    if (!m || !seat || seat.gone) return { ok: false, when: null, reason: REASON.NO_SEAT };
    if (!KINDS.includes(kind)) return { ok: false, when: null, reason: REASON.BAD_KIND };
    if (kind === 'human' && typeof o.source !== 'function' && !o.ctrl) return { ok: false, when: null, reason: REASON.BAD_KIND };
    if (seat.pending?.join) { seat.pending.kind = kind; seat.pending.o = o; return { ok: true, when: 'deferred', reason: 'joining' }; }
    if (kind === 'human' && !o.force) {
      // one human a seat: not over another human (section 8.1), not over a seat kept for a dropped one, not over a
      // takeover already waiting for someone else (the seat is reserved for him: section 9.1 steps 1-2)
      if (seat.kind === 'human' && (seat.session == null || seat.session !== o.session)) return { ok: false, when: null, reason: REASON.SEAT_TAKEN };
      if (seat.kind === 'recovery' && seat.reservedFor != null && seat.reservedFor !== o.session) return { ok: false, when: null, reason: REASON.RESERVED };
      if (seat.pending?.kind === 'human' && seat.pending.o?.session !== o.session) return { ok: false, when: null, reason: REASON.SEAT_TAKEN };
    }
    if (kind !== 'human' && !adapter && !m.opts?.brainFor && (seat.kind === 'human' || !seat.athlete.ctrl)) return { ok: false, when: null, reason: REASON.NO_AI };
    // ai <-> recovery: the same brain plays on, only the flag changes
    if (kind !== 'human' && seat.kind !== 'human' && !seat.pending) {
      if (kind !== seat.kind) apply(seat, kind, o, 'flag');
      return { ok: true, when: 'now', reason: null };
    }
    // back to what it is now: a waiting change is dropped (a human on the same seat may bring a new source: no
    // authority changes hands, so it is at once)
    if (kind === seat.kind) {
      const had = !!seat.pending; seat.pending = null;
      if (kind === 'human') apply(seat, 'human', o, 'source');
      return { ok: true, when: 'now', reason: had ? 'cancelled' : null };
    }
    const why = busy(seat.athlete);
    if (!why) { apply(seat, kind, o); return { ok: true, when: 'now', reason: null }; }
    seat.pending = { kind, o, since: world.time, tick, why };
    stats.deferred++;
    note('deferred', seat, { controller: kind, from: seat.kind, why });
    emit('deferred', seat, { controller: kind, from: seat.kind, why });
    return { ok: true, when: 'deferred', reason: why };
  }

  // ---------------------------------------------------------------- live join
  // where a new athlete stands: his formation spot for the new size first, then a grid over his own half; the first
  // spot clear of every body (roster.join.clearBody), of the ball and the line of a ball in flight (clearBall) and of
  // a dunk impact still on the court (clearImpact); if none is, the spot with the most room. Pure geometry.
  function place(team, k, size) {
    const C = play.court, own = m.halfCourt ? m.attack[0] : m.attack[1 - team], att = m.attack[team];
    const cands = [];
    const tab = m.halfCourt ? P('match.spawn.half')[team === (m.possTeam ?? 0) ? 'off' : 'def'] : (P('match.spawn.full')[size] || P('match.spawn.full')[5]);
    if (tab[k]) cands.push(tab[k]);
    for (const s of tab) if (s !== tab[k]) cands.push(s);
    for (const d of [0.42, 0.34, 0.26, 0.18, 0.1]) for (const s of [0, -0.25, 0.25, -0.4, 0.4]) cands.push([d, s]);
    const balls = [], lines = [];
    for (const b of world.balls) if (m.ownsBall(b)) balls.push({ x: b.x, y: b.y });
    for (const q of world.athletes) if (q.ball) balls.push({ x: q.pos.x, y: q.pos.y });
    const F = play.ball?.flight?.();
    if (F?.ball && F.T) lines.push([{ x: F.ball.x, y: F.ball.y }, F.T]);
    for (const b of world.balls) if (b.shot && !b.shot.judged && b.shot.hoop) lines.push([{ x: b.x, y: b.y }, b.shot.hoop]);
    const imps = (() => { try { return play.impacts?.recent?.() || []; } catch { return []; } })();
    const cb = P('roster.join.clearBody'), cl = P('roster.join.clearBall'), ci = P('roster.join.clearImpact');
    let best = null;
    for (const [d, s] of cands) {
      const pt = C.place(own, d, s);
      if (!C.inCourt(pt.x, pt.y, -2)) continue;
      let dB = Infinity, dL = Infinity, dI = Infinity;
      for (const q of world.athletes) dB = Math.min(dB, hyp(q.pos.x - pt.x, q.pos.y - pt.y));
      for (const b of balls) dL = Math.min(dL, hyp(b.x - pt.x, b.y - pt.y));
      for (const [a, b] of lines) dL = Math.min(dL, segDist(pt, a, b));
      for (const e of imps) if (e.pos) dI = Math.min(dI, hyp(e.pos.x - pt.x, e.pos.y - pt.y));
      const score = Math.min(dB / cb, dL / cl, dI / ci);
      if (score >= 1) { best = { pt, score }; break; }
      if (!best || score > best.score + EPS) best = { pt, score };
    }
    const pt = best?.pt || C.place(own, 0.3, 0);
    return { x: pt.x, y: pt.y, face: Math.atan2(att.y - pt.y, att.x - pt.x), score: best?.score ?? 0 };
  }
  function segDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    const u = L > EPS ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
    return hyp(a.x + dx * u - p.x, a.y + dy * u - p.y);
  }
  // ---------------------------------------------------------------- the bench (directive 11, W2)
  const seatFor = (target) => (target && typeof target === 'object' ? byAthlete.get(target) : seats.get(target));
  // the ball out of a benched athlete's hands: to the nearest team-mate on the court (an inbound-like hand-off), else
  // the nearest opponent (a turnover), else loose at his feet
  function handBall(seat) {
    const p = seat.athlete;
    if (!p.ball) return null;
    const on = (q) => q !== p && world.athletes.includes(q) && !q.ball && !q.down;
    const nearest = (list) => { let best = null, bd = Infinity; for (const q of list) { if (!on(q)) continue; const d = hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y); if (d < bd - EPS) { bd = d; best = q; } } return best; };
    for (const [list, how] of [[m.teams[seat.team] || [], 'handoff'], [m.teams[1 - seat.team] || [], 'turnover']]) {
      const q = nearest(list);
      if (!q) continue;
      let r = null;
      try { r = play.ball.transfer(p, q, 'handoff', { anyPhase: true, teammate: true, force: true }); } catch (e) { play.report(e, 'roster bench ball'); }
      if (r?.ok && !p.ball && q.ball) return { how, to: q };
    }
    const vel = { vx: 0, vy: 0, vz: 0 };
    try { play.ball.loose(p, { by: p, why: 'drop', vel, anyPhase: true }); } catch (e) { play.report(e, 'roster bench ball'); }
    if (p.ball) { try { play.engine.dropBall(p, vel, 'benched'); } catch (e) { play.report(e, 'roster bench ball'); } }
    return p.ball ? { how: 'kept', to: null } : { how: 'loose', to: null };
  }
  function bench(target, { why = 'bench' } = {}) {
    sync();
    const seat = seatFor(target);
    if (!m || !seat || seat.gone || !seat.athlete || seat.pending?.join) return { ok: false, reason: REASON.NO_SEAT, ball: null };
    if (seat.benched) return { ok: true, reason: null, ball: null, already: true };
    const p = seat.athlete;
    const ball = handBall(seat);
    if (p.ball) return { ok: false, reason: REASON.NO_BALL, ball };
    detachAI(p);
    play.input.setHuman(p, null);
    clearInputState(p);
    try { play.actions.end(p, 'benched'); } catch (e) { play.report(e, 'roster bench actions'); }
    try { play.ragdoll?.end?.(p, 'benched'); } catch (e) { play.report(e, 'roster bench ragdoll'); }
    try { layer.abilities?.endAll?.(p, 'benched'); } catch (e) { play.report(e, 'roster bench abilities'); }
    try { layer.cleanupSource?.(p, 'leave'); } catch (e) { play.report(e, 'roster bench cleanup'); }
    const arr = m.teams[seat.team], i = arr ? arr.indexOf(p) : -1;
    if (i >= 0) arr.splice(i, 1);
    world.remove(p); world.frameInputs?.delete?.(p);
    p.vel.x = 0; p.vel.y = 0; p.benched = true;
    seat.benched = { since: world.time, tick, why };
    seat.enterUntil = -Infinity;
    note('bench', seat, { why, ball: ball?.how ?? null });
    emit('bench', seat, { from: seat.kind, why, ball: ball?.how ?? null });
    return { ok: true, reason: null, ball };
  }
  function unbench(target, o = {}) {
    sync();
    const seat = seatFor(target);
    if (!m || !seat || seat.gone || !seat.athlete) return { ok: false, reason: REASON.NO_SEAT, at: null };
    if (!seat.benched) return { ok: true, reason: null, at: null, already: true };
    const p = seat.athlete, team = seat.team;
    const at = o.x != null && o.y != null ? { x: o.x, y: o.y, face: o.face ?? p.facing, score: null } : entryPoint(team);
    world.add(p, p.ctrl ?? null);
    const arr = m.teams[team], k = p.playTeam?.slot ?? seat.index;
    let j = arr.findIndex((q) => (q.playTeam?.slot ?? 99) > k); if (j < 0) j = arr.length;
    arr.splice(j, 0, p);
    p.benched = false;                                       // (p.down is the body's getter: the bench ended any fall)
    teleport(p, at.x, at.y, at.face);
    seat.benched = null;
    seat.enterUntil = world.time + P('roster.join.grace');
    note('unbench', seat, { x: +at.x.toFixed(3), y: +at.y.toFixed(3), clear: at.score == null ? null : +at.score.toFixed(3) });
    emit('unbench', seat, { from: null, why: o.why ?? null });
    return { ok: true, reason: null, at };
  }
  // how clear a spot is (1 = clear of all of it): bodies, the ball and the lines of a pass or a shot in flight, dunk
  // impacts and shot waves still on the court (the join clearances, roster.join.*)
  function clearance(pt) {
    const balls = [], lines = [];
    for (const b of world.balls) if (m.ownsBall(b)) balls.push({ x: b.x, y: b.y });
    for (const q of world.athletes) if (q.ball) balls.push({ x: q.pos.x, y: q.pos.y });
    const F = play.ball?.flight?.();
    if (F?.ball && F.T) lines.push([{ x: F.ball.x, y: F.ball.y }, F.T]);
    for (const b of world.balls) if (b.shot && !b.shot.judged && b.shot.hoop) lines.push([{ x: b.x, y: b.y }, b.shot.hoop]);
    const zones = [];
    try { for (const e of play.impacts?.recent?.() || []) if (e.pos) zones.push({ x: e.pos.x, y: e.pos.y, r: 0 }); } catch { /* (none) */ }
    try { for (const e of play.shotwaves?.recent?.() || []) for (const z of [e.rim, e.aura]) if (z?.pos) zones.push({ x: z.pos.x, y: z.pos.y, r: z.radius || 0 }); } catch { /* (none) */ }
    const cb = P('roster.join.clearBody'), cl = P('roster.join.clearBall'), ci = P('roster.join.clearImpact');
    let dB = Infinity, dL = Infinity, dI = Infinity;
    for (const q of world.athletes) dB = Math.min(dB, hyp(q.pos.x - pt.x, q.pos.y - pt.y));
    for (const b of balls) dL = Math.min(dL, hyp(b.x - pt.x, b.y - pt.y));
    for (const [a, b] of lines) dL = Math.min(dL, segDist(pt, a, b));
    for (const z of zones) dI = Math.min(dI, hyp(z.x - pt.x, z.y - pt.y) - z.r);
    return Math.min(dB / cb, dL / cl, dI / ci);
  }
  function entryPoint(team) {
    sync();
    const C = play.court, B = C.bounds(), len = B.x1 - B.x0;
    const own = m.halfCourt ? m.attack[0] : m.attack[1 - team], att = m.attack[team];
    const ys = team ? [B.y1 - 1.5, B.y0 + 1.5] : [B.y0 + 1.5, B.y1 - 1.5];
    let best = null;
    for (const d of [0.42, 0.34, 0.26, 0.18, 0.1]) for (const y of ys) {
      const pt = { x: own.x + own.dir * d * len, y };
      const score = clearance(pt);
      if (score >= 1) { best = { pt, score }; break; }
      if (!best || score > best.score + EPS) best = { pt, score };
    }
    if (best && best.score < 1) for (const y of ys) for (const d of [0.38, 0.3, 0.22, 0.14]) {
      const pt = { x: own.x + own.dir * d * len, y };
      const score = clearance(pt);
      if (score > best.score + EPS) best = { pt, score };
    }
    const pt = best.pt;
    return { x: pt.x, y: pt.y, face: Math.atan2(att.y - pt.y, att.x - pt.x), score: best.score };
  }

  function usedPos(team, except = null) { return live().filter((s) => s.team === team && s !== except).map((s) => s.pos); }
  function teamCount(team) { return live().filter((s) => s.team === team && !s.vacate).length; }

  function add(team, o = {}) {
    sync();
    if (!m) return { ok: false, reason: REASON.DEAD };
    if (team !== 0 && team !== 1) return { ok: false, reason: REASON.NO_SEAT };
    if (teamCount(team) >= P('roster.maxTeam')) return { ok: false, reason: REASON.TEAM_FULL };
    const controller = o.controller || 'ai';
    if (!KINDS.includes(controller) || (controller === 'human' && typeof o.source !== 'function')) return { ok: false, reason: REASON.BAD_KIND };
    if (controller !== 'human' && !adapter && !m.opts?.brainFor) return { ok: false, reason: REASON.NO_AI };
    if (o.pos != null && !POSITIONS.includes(o.pos)) return { ok: false, reason: REASON.BAD_POS };
    if (o.pos != null && usedPos(team).includes(o.pos)) return { ok: false, reason: REASON.POS_TAKEN };
    const index = nextIndex[team]++;
    const size = teamCount(team) + 1;
    const pos = o.pos ?? play.teams.posFor(Math.max(size, m.rules.size || 0), usedPos(team));
    const seat = { slot: slotFor(team, index), team, index, pos, athlete: null, kind: controller, session: o.session ?? null, reservedFor: null, recoverySince: null, pending: { join: true, kind: controller, o, since: world.time, tick, why: null, styleId: o.styleId ?? null, zone: o.zone ?? null }, enterUntil: -Infinity, hs: null };
    seats.set(seat.slot, seat);
    const why = joinBlock();
    if (!why) { join(seat); return { ok: true, when: 'now', reason: null, ...view(seat) }; }
    seat.pending.why = why;
    note('deferred', seat, { controller, join: true, why });
    emit('deferred', seat, { join: true, why });
    return { ok: true, when: 'deferred', reason: why, ...view(seat) };
  }
  function join(seat, forced = false) {
    const J = seat.pending, team = seat.team, k = seat.index;
    const size = m.teams[team].length + 1;
    const a = play.teams.spawnOne(m.S, team, { k, pos: seat.pos, number: 2 + team * 10 + k, styleId: J.styleId, zone: J.zone });
    if (!a) { seats.delete(seat.slot); return false; }
    const at = place(team, m.teams[team].length, size);
    teleport(a, at.x, at.y, at.face);
    const r = m.join(a, team, { slot: k, pos: seat.pos, number: 2 + team * 10 + k });
    if (!r.ok) { world.remove(a); seats.delete(seat.slot); return false; }
    seat.athlete = a; byAthlete.set(a, seat);
    seat.kind = null;
    seat.pending = null;
    const kind = J.kind || 'ai';
    if (kind === 'human') apply(seat, 'human', J.o || {}, 'join');
    else { seat.kind = 'ai'; const b = brainFor(a, seat); if (b) a.ctrl = b; if (kind === 'recovery') seat.kind = 'recovery'; }
    seat.enterUntil = world.time + P('roster.join.grace');
    fitRules();
    stats.joins++; stats.joinDeferTicks = Math.max(stats.joinDeferTicks, tick - J.tick);
    note('join', seat, { controller: seat.kind, pos: seat.pos, x: +at.x.toFixed(3), y: +at.y.toFixed(3), clear: +at.score.toFixed(3), waited: tick - J.tick, forced });
    emit('join', seat, { from: null, why: forced ? 'forced' : J.why ? `after ${J.why}` : null });
    return true;
  }
  // the match's rules follow its size (formation, inbound on / off, the mode name: modes.resized)
  function fitRules() {
    const benchedOf = (t) => live().filter((s) => s.team === t && s.benched && !s.gone).length;
    const size = Math.max(m.teams[0].length + benchedOf(0), m.teams[1].length + benchedOf(1));
    if (size === m.rules.size) return;
    Object.assign(m.rules, play.modes.resized(m.rules, size));
    m.mode = m.rules.name;
  }

  // ---------------------------------------------------------------- leaving
  function remove(slot, { vacate = false, session = null } = {}) {
    sync();
    const seat = seats.get(slot);
    if (!m || !seat || seat.gone) return { ok: false, when: null, reason: REASON.NO_SEAT };
    if (seat.pending?.join) { seats.delete(slot); seat.gone = true; note('leave', seat, { why: 'join cancelled' }); emit('leave', seat, { why: 'join cancelled' }); return { ok: true, when: 'now', reason: null }; }
    if (!vacate) return setController(slot, 'ai', { session });
    if (seat.vacate) return { ok: true, when: 'deferred', reason: vacateBlock(seat) };
    if (teamCount(seat.team) <= 1) return { ok: false, when: null, reason: REASON.LAST };
    // the AI plays him until he can go (no ball, nothing committed, not inbounding): a vacant seat leaves no statue
    if (seat.pending?.kind === 'human') seat.pending = null;
    if (seat.kind === 'human') setController(slot, 'ai', { session });
    seat.vacate = { since: world.time, tick };
    if (tryVacate(seat)) return { ok: true, when: 'now', reason: null };
    const why = vacateBlock(seat);
    note('deferred', seat, { vacate: true, why });
    emit('deferred', seat, { vacate: true, why });
    return { ok: true, when: 'deferred', reason: why };
  }
  function vacateBlock(seat) {
    const p = seat.athlete;
    if (seat.kind === 'human' || seat.pending) return 'handing over';
    if (p.ball) return 'ball';
    if (play.inbound?.is?.(p)) return 'inbound';
    return busy(p);
  }
  function tryVacate(seat) {
    if (vacateBlock(seat)) return false;
    const p = seat.athlete;
    detachAI(p);
    play.input.setHuman(p, null);
    clearInputState(p);
    try { play.actions.end(p, 'left'); } catch (e) { play.report(e, 'roster vacate actions'); }
    try { play.ragdoll?.end?.(p, 'left'); } catch (e) { play.report(e, 'roster vacate ragdoll'); }
    m.leave(p);
    if (p.anime && layer.unequip) { try { layer.unequip(p); } catch (e) { play.report(e, 'roster unequip'); } }
    world.remove(p); world.frameInputs.delete(p);
    p.ctrl = null; p.play = null;
    delete p.animeTeam; delete p.playTeam;
    const sp = m.S?.spawned; if (sp) { const i = sp.indexOf(p); if (i >= 0) sp.splice(i, 1); }
    seat.gone = true; seat.pending = null; seat.vacate = null; byAthlete.delete(p);
    seats.delete(seat.slot);
    fitRules();
    stats.vacated++;
    note('leave', seat, { vacate: true });
    emit('leave', seat, { from: seat.kind, why: 'vacated' });
    return true;
  }

  // ---------------------------------------------------------------- size and positions
  function resize(size, { styles = null } = {}) {
    sync();
    if (!m) return { ok: false, added: [], removed: [], reason: REASON.DEAD };
    if (!Number.isInteger(size) || size < 1 || size > P('roster.maxTeam')) return { ok: false, added: [], removed: [], reason: REASON.BAD_POS };
    for (const team of [0, 1]) if (teamSeats(team).filter((s) => s.kind === 'human' || s.kind === 'recovery' || s.pending?.kind === 'human').length > size) return { ok: false, added: [], removed: [], reason: REASON.HUMANS };
    const added = [], removed = [];
    for (const team of [0, 1]) {
      let i = 0;
      while (teamCount(team) < size) {
        const st = styles?.[team ? 'away' : 'home']?.[i++];
        const r = add(team, { controller: 'ai', styleId: typeof st === 'object' && st ? st.style : st || null, zone: typeof st === 'object' && st ? st.zone : null });
        if (!r.ok) return { ok: false, added, removed, reason: r.reason };
        added.push(r);
      }
      // shrink: the AI seats last in, first out (humans and kept seats never go)
      const ai = teamSeats(team).filter((s) => s.kind === 'ai' && !s.vacate && !s.pending).sort((a, b) => b.index - a.index);
      while (teamCount(team) > size && ai.length) { const s = ai.shift(); const r = remove(s.slot, { vacate: true }); if (r.ok) removed.push({ slot: s.slot, when: r.when }); }
    }
    Object.assign(m.rules, play.modes.resized(m.rules, size));
    m.mode = m.rules.name;
    // a half-court 1v1 grown to a size whose row is full court: full court at the next restart (play/match.js applyCourt)
    if (m.rules.court === 'half' && size >= 2 && play.modes.mode(`${size}v${size}`)?.court === 'full' && typeof m.applyCourt === 'function') m.pendingCourt = 'full';
    note('resize', null, { size, added: added.map((s) => s.slot), removed: removed.map((s) => s.slot) });
    play.emit(EV.MATCH + 'roster', { who: null, change: 'resize', slot: null, team: null, pos: null, controller: null, size, added: added.map((s) => s.slot), removed: removed.map((s) => s.slot) });
    return { ok: true, added, removed, reason: null };
  }
  function setPosOf(seat, pos) {
    seat.pos = pos;
    const p = seat.athlete;
    if (p?.playTeam) p.playTeam.pos = pos;
    if (p) { try { if (adapter?.setPos) adapter.setPos(p, pos); else if (p.ctrl?.info && typeof p.ctrl.info === 'object') p.ctrl.info.pos = pos; } catch (e) { play.report(e, 'roster setPos'); } }
  }
  function setPos(slot, pos) {
    sync();
    const seat = seats.get(slot);
    if (!m || !seat || seat.gone) return { ok: false, reason: REASON.NO_SEAT };
    if (!POSITIONS.includes(pos)) return { ok: false, reason: REASON.BAD_POS };
    if (seat.pos === pos) return { ok: true, reason: null };
    if (usedPos(seat.team, seat).includes(pos)) return { ok: false, reason: REASON.POS_TAKEN };
    const from = seat.pos;
    setPosOf(seat, pos);
    note('pos', seat, { pos, from });
    emit('pos', seat, { from, why: 'set' });
    return { ok: true, reason: null };
  }
  function swap(a, b) {
    sync();
    const A = seats.get(a), B = seats.get(b);
    if (!m || !A || !B || A.gone || B.gone) return { ok: false, reason: REASON.NO_SEAT };
    if (A.team !== B.team) return { ok: false, reason: REASON.BAD_POS };
    if (A === B) return { ok: true, reason: null };
    const pa = A.pos, pb = B.pos;
    setPosOf(A, pb); setPosOf(B, pa);
    note('pos', A, { pos: pb, from: pa, swap: B.slot }); note('pos', B, { pos: pa, from: pb, swap: A.slot });
    emit('pos', A, { from: pa, why: 'swap' }); emit('pos', B, { from: pb, why: 'swap' });
    return { ok: true, reason: null };
  }

  // ---------------------------------------------------------------- views
  function view(s) {
    const p = s.athlete, b = p && !s.pending?.join ? busy(p) : null;
    const pend = s.pending ? { kind: s.pending.kind ?? null, since: s.pending.since, tick: s.pending.tick, why: s.pending.join ? s.pending.why : b, join: !!s.pending.join, vacate: !!s.vacate }
      : s.vacate ? { kind: null, since: s.vacate.since, tick: s.vacate.tick, why: vacateBlock(s), join: false, vacate: true } : null;
    return {
      slot: s.slot, team: s.team, index: s.index, pos: s.pos,
      styleId: p ? layer.styleOf?.(p)?.id ?? null : s.pending?.styleId ?? null,
      controller: b ? 'cinematic' : s.kind, kind: s.kind, pending: pend, athlete: p, name: p?.name ?? null,
      session: s.session, reservedFor: s.reservedFor, human: s.kind === 'human',
      entering: !!p && world.time < s.enterUntil - EPS, ball: !!p?.ball, benched: !!s.benched,
    };
  }
  function positions(team) {
    sync();
    const mine = teamSeats(team), cap = m ? Math.max(m.rules.size || 0, mine.length) : 0;
    return POSITIONS.map((pos) => {
      const s = mine.find((x) => x.pos === pos);
      if (s) return { pos, slot: s.slot, state: s.benched ? 'vacant' : s.pending?.kind === 'human' || s.pending?.join ? 'pending' : s.kind };
      return { pos, slot: null, state: mine.length < cap ? 'available' : 'disabled' };
    });
  }
  function summary() {
    sync();
    const c = (team, k) => teamSeats(team).filter((s) => s.kind === k).length;
    const humans = [c(0, 'human'), c(1, 'human')], ai = [c(0, 'ai'), c(1, 'ai')], recovery = [c(0, 'recovery'), c(1, 'recovery')];
    const size = m ? m.rules.size : 0, vacant = [0, 1].map((t) => Math.max(0, size - teamSeats(t).length));
    // the team a joining human should take: fewer humans, then fewer athletes (filling a vacancy keeps it even), then home
    const n0 = teamSeats(0).length, n1 = teamSeats(1).length;
    const recommend = humans[0] !== humans[1] ? (humans[0] < humans[1] ? 0 : 1) : n0 !== n1 ? (n0 < n1 ? 0 : 1) : 0;
    return { humans, ai, recovery, vacant, size, capacity: P('roster.maxTeam'), recommend };
  }
  // the one-authority invariant: every seat's athlete has exactly the controller its kind says
  function check() {
    sync();
    const out = [];
    for (const s of live()) {
      const p = s.athlete; if (!p || s.benched) continue;
      const human = play.input.isHuman(p), brain = !!p.ctrl && !(p.ctrl instanceof HumanSeat) && !s.hs;
      if (s.kind === 'human' && (!human || p.ctrl?.playBrain)) out.push(`${s.slot}: human seat with ${human ? 'a brain' : 'no source'}`);
      if (s.kind !== 'human' && (human || p.ctrl instanceof HumanSeat)) out.push(`${s.slot}: ${s.kind} seat with a human source`);
      if (s.kind !== 'human' && !brain) out.push(`${s.slot}: ${s.kind} seat with no brain`);
      if (!world.athletes.includes(p)) out.push(`${s.slot}: not in the world`);
    }
    return out;
  }

  // ---------------------------------------------------------------- the tick boundary: deferred changes land here
  function frame() {
    tick++;
    if (!sync()) return;
    const t = world.time;
    for (const s of [...seats.values()]) {
      if (s.gone || s.benched) continue;
      const J = s.pending;
      if (!J) {
        if (s.vacate) tryVacate(s);
        else if (s.kind === 'recovery' && s.recoverySince != null && t - s.recoverySince >= P('roster.recovery.grace') - EPS) apply(s, 'ai', {}, 'grace');
        continue;
      }
      if (J.join) {
        const why = joinBlock();
        const forced = !!why && t - J.since >= P('roster.join.deferMax') - EPS;
        if (!why || forced) join(s, forced);
        else J.why = why;
        continue;
      }
      const why = busy(s.athlete), over = t - J.since >= P('roster.deferMax') - EPS;
      if (why && !over) { J.why = why; continue; }
      const waited = tick - J.tick;
      stats.maxDeferTicks = Math.max(stats.maxDeferTicks, waited); stats.maxDeferS = Math.max(stats.maxDeferS, t - J.since);
      if (why) stats.forced++;
      apply(s, J.kind, J.o || {}, why ? `forced after ${J.why}` : `after ${J.why}`);
    }
  }
  const hooks = play.hooks;
  if (hooks?.frame) hooks.frame.push(frame);

  // the safe entry (roster.join.grace): a new athlete can't start a steal for a moment (no unfair steal on arrival)
  const can0 = play.actions.can;
  const can = function (p, id, args = {}, o = {}) {
    if (id === ACT.STEAL && !o.force && byAthlete.size) { const s = byAthlete.get(p); if (s && play.now() < s.enterUntil - EPS) return { ok: false, reason: REASON.JOINING, cell: null }; }
    return can0.call(this, p, id, args, o);
  };
  play.actions.can = can;

  const api = {
    get tick() { return tick; },
    log, stats, HumanSeat,
    seats() { sync(); return live().map(view); },
    seat(slot) { sync(); const s = seats.get(slot); return s && !s.gone ? view(s) : null; },
    seatOf(p) { sync(); const s = byAthlete.get(p); return s && !s.gone ? view(s) : null; },
    slotOf(p) { sync(); return byAthlete.get(p)?.slot ?? null; },
    isHuman(p) { sync(); return byAthlete.get(p)?.kind === 'human'; },
    busy, joinBlock, setController, add, remove, resize, setPos, swap, positions, summary, check, bench, unbench, entryPoint,
    benched(p) { sync(); return !!byAthlete.get(p)?.benched; },
    useAI(a) { adapter = a && typeof a.attach === 'function' ? a : null; return !!adapter; },
    get adapter() { return adapter; },
    frame,
    reset() { for (const s of seats.values()) s.enterUntil = -Infinity; },
    dispose() {
      if (hooks?.frame) { const i = hooks.frame.indexOf(frame); if (i >= 0) hooks.frame.splice(i, 1); }
      if (play.actions.can === can) play.actions.can = can0;
      m = null; seats = new Map(); byAthlete = new Map();
    },
  };
  return api;
}
