// The knockdown / ragdoll state machine (A08, directive 09 §23.5-23.8; docs/anime/play-dunk-impact.md). What a dunk
// impact (impact.js) does to a body it reaches: a scripted, deterministic displacement plus a timed loss of control,
// with a lifecycle the presentation (anim/ragdoll.js) reads and never writes.
//
//   normal -> hit -> air -> ground -> slide -> settle -> getup -> control restored
//
// One Styles-layer status per victim, RAGDOLL_STATUS ('play.ragdoll'): cat 'stun', cause 'knockback' (so every
// knockback immunity resists it), flags { frozen: true } (no control: the controller gate, the action machine, the
// movement stage and the AI brain already read that), its duration the whole ragdoll. Its step (the Styles stage,
// every substep) moves the body from `from` to `to` through engine.blink (the arena collides, the feet and a held ball
// come along) during hit..slide, then lets go. A cosmetic one (a teammate's stumble) has no flags and no motion.
// It composes instead of fighting:
//   - the Styles layer owns the timer: the status ends by itself after `dur` (the one exit every path falls back on);
//   - an engine knockdown / ankle break (q.down), another status sliding the body (GIANT's displacements), a
//     cinematic status (cat 'cine') or a reservation by someone else taking the body ends the ragdoll at once
//     ('yield' / 'cine' / 'reserved'): the other system owns the body;
//   - hit again mid-ragdoll: the old one ends ('rehit') and the new one starts from where the body is;
//   - restart safety (parity dunk.ragdoll.restart 'end'): every ragdoll ends as the match restarts, tips, preps,
//     rematches or stops - the next possession never goes live with someone still down (at the results, after a
//     buzzer dunk, it plays out and ends by its time);
//   - the athlete leaving the world, play.reset (the layer's reset clears statuses) and dispose end it too.
// Events: RAGDOLL_EV.START { who, by, tier, from, to, dur, dir, seed, cosmetic, impact } and RAGDOLL_EV.END { who,
// why, tier, t0, dur } bracket each one (END exactly once per START).
//
//   install(play) -> play.ragdoll
//     hit(q, { by, tier, dir, to, dur, seed, cosmetic, impact, quiet }) -> { ok, reason, state }
//                                  quiet: don't emit START now (announce(q) does: the impact goes out first)
//     announce(q)                  emit the START held back by a quiet hit
//     state(q) -> ragdollView(q)   end(q, why) -> bool   endAll(why) -> n   active() -> [athletes]
//     log (the last 64 { who, by, tier, t0, dur, endT, why }), counts
// Exported: RAGDOLL_STATUS, RAGDOLL_EV, PHASES, ragdollView(p) (the pure view the pose reads: phase, u, seed...).
import { P } from '../parity/index.js';
import { ACT, CAUSE, EV } from './contracts.js';

export const RAGDOLL_STATUS = 'play.ragdoll';
export const RAGDOLL_EV = Object.freeze({ START: 'play:ragdoll.start', END: 'play:ragdoll.end' });
export const PHASES = Object.freeze(['hit', 'air', 'ground', 'slide', 'settle', 'getup']);
// (not 'results': a buzzer dunk's knockback plays out over the results - nobody plays then - and ends by its time)
const ENDERS = ['restart', 'tip', 'prep', 'rematch', 'stopped'];
const EPS = 1e-9;
const easeOut = (k) => 1 - (1 - k) * (1 - k);

// the phase table of a ragdoll of `tier` lasting `dur`: [[name, t0, t1], ...] and where the motion ends
export function phaseTable(tier, dur) {
  const F = P('dunk.ragdoll.phases')[tier] || P('dunk.ragdoll.phases').light;
  const sum = PHASES.reduce((s, k) => s + (F[k] || 0), 0) || 1;
  let t = 0;
  const list = PHASES.map((k) => { const a = t; t += (dur * (F[k] || 0)) / sum; return [k, a, t]; });
  list[list.length - 1][2] = dur;
  const at = (k) => list.find((x) => x[0] === k);
  return { list, airEnd: at('air')[2], moveEnd: at('slide')[2], air: at('air')[2] - at('air')[1] };
}
// how far along the path (0..1) at time t, and its rate (1/s)
function pathAt(D, t) {
  const M = Math.max(EPS, D.moveEnd), A = D.airEnd, share = D.air > EPS ? P('dunk.ragdoll.airShare') : 0;
  if (t >= M) return { f: 1, df: 0 };
  if (share > 0 && t <= A) return { f: (share * t) / Math.max(EPS, A), df: share / Math.max(EPS, A) };
  const t0 = share > 0 ? A : 0, k = Math.min(1, Math.max(0, (t - t0) / Math.max(EPS, M - t0)));
  return { f: share + (1 - share) * easeOut(k), df: ((1 - share) * 2 * (1 - k)) / Math.max(EPS, M - t0) };
}

// another status is sliding this body right now (GIANT's displacements: a scripted path with data.to, not done yet)
export const movedBy = (q) => (q?.anime?.statuses || []).some((s) => s.id !== RAGDOLL_STATUS && s.left > 0 && s.step && s.data?.to && !s.data.done);

// the pure view of p's ragdoll (sim state): null when there is none. What anim/ragdoll.js reads - and only this.
export function ragdollView(p) {
  const s = p?.anime?.statuses?.find((x) => x.id === RAGDOLL_STATUS);
  if (!s || s.left <= 0) return null;
  const D = s.data, t = Math.min(D.t, D.dur);
  const ph = D.phases.list.find((x) => t < x[2] - EPS) || D.phases.list[D.phases.list.length - 1];
  const u = ph[2] - ph[1] > EPS ? Math.min(1, Math.max(0, (t - ph[1]) / (ph[2] - ph[1]))) : 1;
  return { id: D.rid, who: p, by: D.by, tier: D.tier, phase: ph[0], u, t, dur: D.dur, left: s.left, seed: D.seed, dir: D.dir, from: D.from, to: D.to, dist: D.dist, cosmetic: D.cosmetic, phases: D.phases.list, impact: D.impact };
}

export function install(play) {
  const world = play.world, layer = play.layer, E = play.engine;
  const now = () => play.now();
  const log = [];
  const counts = { started: 0, ended: 0, rehit: 0, yielded: 0, restart: 0, refused: 0 };
  let seq = 0;
  const statusOf = (q) => layer.status.get(q, RAGDOLL_STATUS);
  const cineHeld = (q) => (q?.anime?.statuses || []).some((s) => s.cat === 'cine' && s.left > 0);

  function step(s, q, h) {
    const D = s.data;
    D.t += h;
    if (D.cosmetic || D.moved) return;
    const { f, df } = pathAt(D, D.t);
    const dx = D.to.x - D.from.x, dy = D.to.y - D.from.y;
    E.blink(q, D.from.x + dx * f, D.from.y + dy * f, { margin: P('dunk.knock.margin') * 0.5, vel: { x: dx * df, y: dy * df } });
    if (f >= 1) D.moved = true;
  }
  function onEnd(s, q, why) {
    const D = s.data;
    if (D.ended) return;
    D.ended = true;
    counts.ended++;
    if (!D.cosmetic && !D.moved && why !== 'replaced') { q.vel.x = 0; q.vel.y = 0; }
    const L = log.find((x) => x.rid === D.rid); if (L) { L.endT = now(); L.why = why; }
    // (a START held back and never announced still gets its END: listeners see a pair or nothing)
    if (D.announced) play.emit(RAGDOLL_EV.END, { who: q, why, tier: D.tier, t0: D.t0, dur: D.dur, rid: D.rid });
  }

  function hit(q, { by = null, tier = 'light', dir = null, to = null, dur = null, seed = 0, cosmetic = false, impact = null, quiet = false } = {}) {
    if (!q || !world.athletes.includes(q)) { counts.refused++; return { ok: false, reason: 'gone' }; }
    const K = P('dunk.knock')[tier];
    if (!K) { counts.refused++; return { ok: false, reason: 'tier' }; }
    const T = Math.max(0.05, dur ?? K.dur[0]);
    const old = statusOf(q);
    if (old) { counts.rehit++; layer.status.remove(q, RAGDOLL_STATUS, 'rehit'); }
    if (!cosmetic && E.driving?.(q)) E.stopDrive(q, 'knockback');
    const from = { x: q.pos.x, y: q.pos.y }, dest = cosmetic || !to ? { ...from } : { x: to.x, y: to.y };
    const D = {
      rid: ++seq, by, tier, dur: T, t: 0, t0: now(), from, to: dest, dist: Math.hypot(dest.x - from.x, dest.y - from.y), dir: dir ? { x: dir.x, y: dir.y } : { x: 0, y: 0 },
      seed: seed >>> 0, cosmetic: !!cosmetic, impact, moved: false, ended: false, announced: false, phases: null,
    };
    Object.assign(D, (() => { const t = phaseTable(tier, T); return { phases: t, airEnd: t.airEnd, moveEnd: t.moveEnd, air: t.air }; })());
    const s = layer.status.apply(q, {
      id: RAGDOLL_STATUS, name: null, cat: cosmetic ? 'debuff' : 'stun', cause: CAUSE.KNOCKBACK, flags: cosmetic ? null : { frozen: true },
      dur: T, source: 'play.dunk', by, stack: 'replace', show: false, data: D, step, end: onEnd,
    });
    if (!s) { counts.refused++; return { ok: false, reason: 'immune' }; }
    counts.started++;
    log.push({ rid: D.rid, who: q, by, tier, t0: D.t0, dur: T, endT: null, why: null, cosmetic: D.cosmetic }); if (log.length > 64) log.shift();
    if (!quiet) announce(q);
    return { ok: true, reason: null, state: ragdollView(q) };
  }
  function announce(q) {
    const s = statusOf(q); if (!s || s.data.announced) return false;
    const D = s.data; D.announced = true;
    play.emit(RAGDOLL_EV.START, { who: q, by: D.by, tier: D.tier, from: { ...D.from }, to: { ...D.to }, dur: D.dur, dir: { ...D.dir }, seed: D.seed, cosmetic: D.cosmetic, impact: D.impact, rid: D.rid });
    return true;
  }
  function end(q, why = 'ended') { return statusOf(q) ? layer.status.remove(q, RAGDOLL_STATUS, why) : false; }
  function endAll(why = 'ended') { let n = 0; for (const q of world.athletes) if (end(q, why)) n++; return n; }
  const active = () => world.athletes.filter((q) => !!statusOf(q));

  // the watchdog: another system takes the body (an engine fall, a cinematic, someone else's reservation)
  const stage = (w) => {
    if (w !== world || play.disposed) return;
    for (const q of world.athletes) {
      const s = statusOf(q); if (!s || s.data.cosmetic) continue;
      let why = null;
      if (q.down || play.actions.is(q, ACT.ANKLE) || movedBy(q)) why = 'yield';
      else if (cineHeld(q)) why = 'cine';
      else { const R = play.reserve?.of?.(q); if (R && R.by !== s.data.by && R.t0 > s.data.t0 - EPS) why = 'reserved'; }
      if (why) { counts.yielded++; end(q, why); }
    }
  };
  world.stages.push(stage);
  // restart safety (directive 09 §23.8): nobody is still down when the next possession goes live
  const offs = ENDERS.map((st) => play.bus.on(EV.MATCH + st, () => {
    if (play.disposed || P('dunk.ragdoll.restart') !== 'end') return;
    const n = endAll(st === 'restart' || st === 'tip' ? 'restart' : st);
    counts.restart += n;
  }));

  return {
    hit, announce, end, endAll, active,
    state: (q) => ragdollView(q),
    log, counts,
    reset() { log.length = 0; for (const k of Object.keys(counts)) counts[k] = 0; },
    dispose() {
      endAll('dispose');
      for (const o of offs) o();
      const i = world.stages.indexOf(stage); if (i >= 0) world.stages.splice(i, 1);
    },
  };
}
