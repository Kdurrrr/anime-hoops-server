// The planning hold (directive 10 §6.7, A07; docs/anime/styles3-core.md §8): ACE's 100% Drive. A SIM state - not a
// room hold: the sim keeps stepping, inputs keep replicating, joins and disconnects are handled - in which everyone
// else is held (input neutral, body held, no new actions or abilities), the match clock is stopped, the ball is
// reserved to the activator, and the activator's steering builds a route each substep (bounded length, turn rate,
// clamped to the court, endpoint-in-paint flag). It commits on the steering's release, the full length, a confirm
// (a slot re-press) or the timeout - shorter than the roster's 10 s takeover wait - and the Style then runs the route
// with follow(). Cancelled safely by the activator leaving, a stun, a dead ball, a reset, per the configured policy.
//
//   install(play) -> play.plan
//     begin(p, { source, maxLen, grow, turnRate, timeout, seg, inset, minLen, commitOnRelease, freeze, holdClock,
//                reserveBall, keepReserve, start: { dir }, hoop, policy: { leave, release, takeover },
//                aiSteer(plan, h) -> dir | null, onCommit(plan), onCancel(plan, why) }) -> { ok, reason, plan }
//     confirm(p) -> bool ; cancel(p, why) -> bool ; of(p) -> view | null ; active() -> view | null ; held(q) -> bool
//     follow(p, route, { speed, dur, ball, onStep(f), onArrive(f), onStop(f, why) }) -> { stop(why), state } | null
//     actionGate(p, id, args, o) -> null | 'wait'     (play/index.js wraps actions.can with it)
// Events: 'plan:start', 'plan:step' (every 0.1 s), 'plan:commit', 'plan:cancel', 'plan:follow' (start / arrive / stop).
import { COURT } from '../../config.js';
import { P } from '../parity/index.js';
import { ACT } from './contracts.js';

export const PLAN_MAX_TIMEOUT = 9;      // s: the roster's takeover wait (600 ticks = 10 s) minus a second

export function install(play) {
  const world = play.world, layer = play.layer, E = play.engine, now = () => play.now();
  let cur = null, seq = 0;
  const follows = new Map();

  const view = (S) => (S ? { id: S.id, who: S.p, source: S.source, state: S.state, route: S.route.map((q) => ({ x: q.x, y: q.y })), len: S.len, maxLen: S.maxLen,
    end: { x: S.cur.x, y: S.cur.y }, endPaint: S.endPaint, left: Math.max(0, S.left), timeout: S.timeout, heading: S.heading, why: S.why } : null);
  const held = (q) => !!cur && cur.state === 'planning' && cur.freeze && q !== cur.p && cur.held.has(q);
  const holdFn = (q) => held(q) || (!!cur && cur.state === 'planning' && q === cur.p);

  function begin(p, o = {}) {
    if (!p || !world.athletes.includes(p)) return { ok: false, reason: 'not in the game' };
    if (cur) return { ok: false, reason: 'busy' };
    if (o.requireLive !== false && !E.isLive()) return { ok: false, reason: 'dead ball' };
    const hoop = o.hoop || play.attackHoop(p);
    let R = null;
    if (o.reserveBall !== false && p.ball) {
      const t = play.reserve.take({ by: p, ball: true, kind: 'plan', cancelOn: ['stun', 'leave', 'dead', 'score'], allowAbilities: o.source ? [o.source] : [], allow: o.allow || [] });
      if (!t.ok) return { ok: false, reason: t.reason };
      R = t.R;
    }
    const d0 = o.start?.dir || (hoop ? { x: hoop.x - p.pos.x, y: hoop.y - p.pos.y } : { x: Math.cos(p.facing || 0), y: Math.sin(p.facing || 0) });
    const S = {
      id: ++seq, p, source: o.source || null, state: 'planning', R, hoop,
      maxLen: o.maxLen ?? P('plan.maxLen'), grow: o.grow ?? P('plan.grow'), turnRate: o.turnRate ?? P('plan.turnRate'), seg: o.seg ?? P('plan.seg'),
      inset: o.inset ?? P('plan.inset'), minLen: o.minLen ?? P('plan.minLen'), timeout: Math.min(PLAN_MAX_TIMEOUT, Math.max(0.2, o.timeout ?? P('plan.timeout'))),
      commitOnRelease: o.commitOnRelease ?? !!P('plan.commitOnRelease'), freeze: o.freeze !== false, keepReserve: !!o.keepReserve,
      policy: { leave: 'cancel', release: 'continue', takeover: 'continue', ...(o.policy || {}) },
      aiSteer: o.aiSteer || null, onCommit: o.onCommit || null, onCancel: o.onCancel || null,
      heading: Math.atan2(d0.y, d0.x), cur: { x: p.pos.x, y: p.pos.y }, route: [{ x: p.pos.x, y: p.pos.y }], len: 0, endPaint: false,
      left: 0, aiTarget: null, t0: now(), anchor: { x: p.pos.x, y: p.pos.y }, held: new Map(), hadInput: false, lastEmit: -1, why: null, releaseClock: null,
    };
    S.left = S.timeout;
    if (S.freeze) for (const q of world.athletes) if (q !== p && E.inPlay(q)) S.held.set(q, { x: q.pos.x, y: q.pos.y });
    if (o.holdClock !== false) S.releaseClock = play.match?.holdClock?.(S.source || 'plan') || null;
    cur = S;
    for (const q of [p, ...S.held.keys()]) layer.onControl?.(q);
    S.endPaint = inPaint(S, S.cur);
    play.emit('plan:start', { who: p, plan: view(S), source: S.source });
    return { ok: true, reason: null, plan: view(S) };
  }
  function inPaint(S, pt) { try { return !!(S.hoop && play.court.where(S.hoop, pt.x, pt.y).paint); } catch { return false; } }
  function release(S) {
    if (S.releaseClock) { S.releaseClock(); S.releaseClock = null; }
    if (cur === S) cur = null;
    for (const q of [S.p, ...S.held.keys()]) if (world.athletes.includes(q)) layer.onControl?.(q);
  }
  function commit(S, why) {
    if (S.state !== 'planning') return false;
    S.state = 'committed'; S.why = why;
    const last = S.route[S.route.length - 1];
    if (Math.hypot(last.x - S.cur.x, last.y - S.cur.y) > 1e-6) S.route.push({ x: S.cur.x, y: S.cur.y });
    S.endPaint = inPaint(S, S.cur);
    release(S);
    if (S.R && !S.keepReserve && S.R.state === 'live') S.R.end('committed');
    play.emit('plan:commit', { who: S.p, plan: view(S), why, source: S.source });
    try { S.onCommit?.(view(S)); } catch (e) { play.report(e, 'plan onCommit'); }
    return true;
  }
  function cancel(S, why) {
    if (S.state !== 'planning') return false;
    S.state = 'cancelled'; S.why = why;
    release(S);
    if (S.R && S.R.state === 'live') S.R.cancel('plan ' + why);
    play.emit('plan:cancel', { who: S.p, plan: view(S), why, source: S.source });
    try { S.onCancel?.(view(S), why); } catch (e) { play.report(e, 'plan onCancel'); }
    return true;
  }
  // the default AI steering: toward a point in the paint of its basket (picked once, a small seeded sway:
  // deterministic); arriving there commits ('arrived')
  function aiDir(S) {
    const h = S.hoop; if (!h) return null;
    if (!S.aiTarget) { const rng = play.rng(S.p, 'plan'); S.aiTarget = { x: h.x + h.dir * 8, y: h.y + (rng.next() - 0.5) * 6 }; }
    return { x: S.aiTarget.x - S.cur.x, y: S.aiTarget.y - S.cur.y };
  }
  function steerDir(S, h) {
    const p = S.p;
    if (play.input?.isHuman?.(p)) { const inp = layer.gate?.rawInput?.(p) || world.frameInputs?.get(p); const d = inp?.dir; return d && Math.hypot(d.x, d.y) > 0.1 ? d : null; }
    if (S.aiSteer) { try { return S.aiSteer(view(S), h); } catch (e) { play.report(e, 'plan aiSteer'); } }
    return aiDir(S);
  }
  function step(S, h) {
    const p = S.p;
    if (!E.inPlay(p)) return void (S.policy.leave === 'commit' ? commit(S, 'leave') : cancel(S, 'leave'));
    if (p.down || layer.status.noControl(p)) return void cancel(S, 'stunned');
    if (!E.isLive()) return void cancel(S, 'dead ball');
    if (S.R && S.R.state !== 'live') return void cancel(S, 'ball');
    const d = steerDir(S, h);
    if (d) {
      S.hadInput = true;
      const want = Math.atan2(d.y, d.x);
      let da = want - S.heading;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const m = S.turnRate * h;
      S.heading += Math.max(-m, Math.min(m, da));
    }
    const step = Math.min(S.grow * h, S.maxLen - S.len);
    if (step > 1e-9) {
      const x0 = COURT.x + S.inset, x1 = COURT.x + COURT.w - S.inset, y0 = COURT.y + S.inset, y1 = COURT.y + COURT.h - S.inset;
      const nx = Math.max(x0, Math.min(x1, S.cur.x + Math.cos(S.heading) * step)), ny = Math.max(y0, Math.min(y1, S.cur.y + Math.sin(S.heading) * step));
      S.len += Math.hypot(nx - S.cur.x, ny - S.cur.y);
      S.cur = { x: nx, y: ny };
      // (pressed against the boundary: the heading slides along it)
      if (nx === x0 || nx === x1) S.heading = Math.atan2(Math.sin(S.heading) || 1e-6, 0);
      if (ny === y0 || ny === y1) S.heading = Math.atan2(0, Math.cos(S.heading) || 1e-6);
      const last = S.route[S.route.length - 1];
      if (Math.hypot(S.cur.x - last.x, S.cur.y - last.y) >= S.seg - 1e-9) S.route.push({ x: S.cur.x, y: S.cur.y });
    }
    S.endPaint = inPaint(S, S.cur);
    S.left -= h;
    // hold the bodies: the activator at his spot, everyone else where the plan found them
    p.vel.x = 0; p.vel.y = 0; p.pos.x = S.anchor.x; p.pos.y = S.anchor.y;
    for (const [q, at] of S.held) {
      if (!world.athletes.includes(q) || q.down) continue;
      q.vel.x = 0; q.vel.y = 0;
      if (q.grounded !== false) { q.pos.x = at.x; q.pos.y = at.y; }
    }
    if (S.t0 + Math.floor((now() - S.t0) * 10) / 10 > S.lastEmit + 1e-9) { S.lastEmit = S.t0 + Math.floor((now() - S.t0) * 10) / 10; play.emit('plan:step', { who: p, plan: view(S) }); }
    if (S.len >= S.maxLen - 1e-6) return void commit(S, 'length');
    if (S.aiTarget && S.len >= S.minLen && Math.hypot(S.cur.x - S.aiTarget.x, S.cur.y - S.aiTarget.y) < 1.5) return void commit(S, 'arrived');
    if (S.commitOnRelease && S.hadInput && !d && S.len >= S.minLen) return void commit(S, 'release');
    if (S.left <= 1e-9) commit(S, 'timeout');
  }

  // ---------------------------------------------------------------- the route, run (segment by segment with the engine's drive)
  function follow(p, route, o = {}) {
    if (!p || !route || route.length < 2) return null;
    const old = follows.get(p); if (old) stopFollow(old, 'replaced');
    let total = 0;
    for (let i = 1; i < route.length; i++) total += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
    const speed = o.speed ?? (o.dur ? total / Math.max(0.05, o.dur) : P('plan.followSpeed'));
    const F = { p, route: route.map((q) => ({ x: q.x, y: q.y })), i: 1, speed, total, done: 0, handle: null, t0: now(), state: 'running', o, why: null };
    follows.set(p, F);
    play.emit('plan:follow', { who: p, stage: 'start', total, speed, route: F.route });
    nextLeg(F);
    return { state: F, stop: (why = 'stopped') => stopFollow(F, why) };
  }
  function nextLeg(F) {
    const p = F.p;
    while (F.i < F.route.length) {
      const to = F.route[F.i], l = Math.hypot(to.x - p.pos.x, to.y - p.pos.y);
      if (l < 0.05) { F.i++; continue; }
      const r = E.drive(p, { to, speed: F.speed, ball: F.o.ball || 'carry', fullCourt: true });
      if (!r.ok) return stopFollow(F, r.reason || 'refused');
      F.handle = r.handle;
      return true;
    }
    F.state = 'arrived'; follows.delete(F.p);
    play.emit('plan:follow', { who: p, stage: 'arrive', at: { x: p.pos.x, y: p.pos.y } });
    try { F.o.onArrive?.(F); } catch (e) { play.report(e, 'follow onArrive'); }
    return true;
  }
  function stopFollow(F, why) {
    if (F.state !== 'running') return false;
    F.state = 'stopped'; F.why = why; follows.delete(F.p);
    if (F.handle && !F.handle.done) F.handle.stop(why);
    play.emit('plan:follow', { who: F.p, stage: 'stop', why });
    try { F.o.onStop?.(F, why); } catch (e) { play.report(e, 'follow onStop'); }
    return true;
  }
  function stepFollows() {
    for (const F of [...follows.values()]) {
      if (!world.athletes.includes(F.p) || F.p.down) { stopFollow(F, 'gone'); continue; }
      try { F.o.onStep?.(F); } catch (e) { play.report(e, 'follow onStep'); }
      if (F.state === 'running' && F.handle?.done) { F.i++; nextLeg(F); }
    }
  }

  const offStep = play.resolve.register('custom', 'plan.step', (pl, h) => [{ by: null, d: 0, kind: 'planStep', apply: () => {
    if (cur && cur.state === 'planning') step(cur, h);
    if (follows.size) stepFollows();
    return false;
  } }]);
  // abilities: nobody held starts one (the activator only his own source move)
  const offGate = layer.addGate((q) => (held(q) ? 'wait' : null));
  // the controller gate: held bodies (and the activator) get neutral input; the activator's raw steering is still read
  layer.inputHolds ||= [];
  layer.inputHolds.push(holdFn);
  const offs = [
    play.bus.on('source:cleanup', (e) => { if (cur && cur.p === e.who) cancel(cur, e.why || 'cleanup'); const F = follows.get(e.who); if (F) stopFollow(F, e.why || 'cleanup'); }),
    play.bus.on('match:roster', (e) => {
      if (!cur || cur.p !== e.who) return;
      const pol = e.change === 'leave' ? cur.policy.leave : e.change === 'release' ? cur.policy.release : e.change === 'takeover' ? cur.policy.takeover : null;
      if (pol === 'cancel') cancel(cur, e.change);
      else if (pol === 'commit') commit(cur, e.change);
    }),
  ];
  return {
    begin, follow, held,
    confirm(p) { return !!cur && cur.p === p && commit(cur, 'confirm'); },
    cancel(p, why = 'cancelled') { return !!cur && cur.p === p && cancel(cur, why); },
    of: (p) => (cur && cur.p === p ? view(cur) : null),
    active: () => view(cur),
    following: (p) => { const F = follows.get(p); return F ? { i: F.i, n: F.route.length, speed: F.speed, total: F.total } : null; },
    actionGate(p, id, args, o = {}) { return held(p) && !o.force ? 'wait' : cur && cur.state === 'planning' && cur.p === p && !o.force && id !== ACT.CATCH && !String(id).startsWith('ability:') ? 'wait' : null; },
    reset() { if (cur) cancel(cur, 'reset'); for (const F of [...follows.values()]) stopFollow(F, 'reset'); },
    dispose() {
      if (cur) cancel(cur, 'dispose');
      for (const F of [...follows.values()]) stopFollow(F, 'dispose');
      offStep(); offGate(); for (const o of offs) o();
      const i = layer.inputHolds.indexOf(holdFn); if (i >= 0) layer.inputHolds.splice(i, 1);
    },
  };
}
