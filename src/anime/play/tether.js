// Tethers: webs, tendrils, rubber limbs, elastic energy (Styles vol IV, anime-34; docs/anime/styles4-core.md §7).
// The SIM part: two endpoints (an athlete's joint, a ball, a point), a tip that shoots out at `extend` ft/s, attaches
// when it reaches its target, may pull the target (an athlete: the engine's drive; a FREE ball: its velocity - it is
// never handed to anyone, the catch rules decide), breaks past `breakAt`, and retracts at `retract` ft/s before it
// ends. fx/v4.js draws it from these numbers with a material ('web' thin pale taut, 'tendril' thick dark irregular,
// 'rubber' the athlete's own skin tone, 'elastic' translucent pink-magenta) - slack while loose, straight and bright
// when taut, oscillating while it retracts. Decorative tails (Ninja) are form props (play/forms.js kind 'tails'),
// simulated only by the presentation.
//
//   install(play) -> play.tether
//     open({ from, fromAt = 'hand', to, toAt = 'body', kind = 'web', maxLen = 30, extend = 90 (0 = at once),
//            retract = 70, breakAt = maxLen * 1.5, dur, source, by, pull: { speed, stopAt = 2, who: 'to' } | null,
//            look: { col, col2, w (ft) }, onAttach(T), onBreak(T), onEnd(T, why) }) -> T | null
//         from / to: an athlete, a ball (an object with x, y, z) or a point { x, y, z }
//     T: { id, kind, from, to, state: 'extending' | 'attached' | 'retracting' | 'ended', len, tip: { x, y, z },
//          taut (0..1), t0, source, by }    T.retract(why) ; T.end(why) ; T.attach() (force attach now)
//     of(p) -> [T] (p is either end) ; list() ; clearBy({ by, source }, why)
//     anchor(x, at, out) -> out { x, y, z }   the SIM anchor of a joint (pure: J joints, the ball, the feet)
//   Events: 'tether:open', 'tether:attach', 'tether:break', 'tether:retract', 'tether:end' { who: by, T, why }
// Bounded: TETHER.max live, TETHER.maxDur each. Cleanup: dur, an athlete end leaving, 'source:cleanup' of by,
// play.reset, the match ending. A pull never reserves or moves the ball's owner.
export const TETHER = Object.freeze({ max: 16, maxDur: 12, kinds: Object.freeze(['web', 'tendril', 'rubber', 'elastic']) });

const isAth = (x) => !!(x && x.pos && x.vel);
export function anchor(x, at, out = { x: 0, y: 0, z: 0 }) {
  if (!x) return null;
  if (isAth(x)) {
    const J = x.J, hand = x.d?.hand || 1;
    const j = !J ? null : at === 'hand' ? J.hand?.[hand] : at === 'handL' ? J.hand?.[-1] : at === 'handR' ? J.hand?.[1] : at === 'head' ? J.head : at === 'chest' ? J.chest
      : at === 'body' ? J.hipC : at === 'ball' ? x.ball || J.hand?.[hand] : at === 'back' ? J.shC : null;
    if (j) { out.x = j.x; out.y = j.y; out.z = j.z || 0; }
    else { out.x = x.pos.x; out.y = x.pos.y; out.z = at === 'feet' ? 0 : (x.z || 0) + 3; }
    return out;
  }
  if (typeof x.x === 'number') { out.x = x.x; out.y = x.y; out.z = x.z || 0; return out; }
  return null;
}

export function install(play) {
  const world = play.world, E = play.engine, now = () => play.now();
  const live = [];
  let seq = 0;
  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
  const d3 = (a, b) => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z));

  function open(o = {}) {
    if (!o.from || !o.to) return null;
    while (live.length >= TETHER.max) end(live[0], 'crowded');
    const T = { id: ++seq, kind: o.kind || 'web', from: o.from, to: o.to, fromAt: o.fromAt || 'hand', toAt: o.toAt || 'body', maxLen: o.maxLen ?? 30,
      extend: o.extend ?? 90, retractSpeed: o.retract ?? 70, breakAt: o.breakAt ?? (o.maxLen ?? 30) * 1.5, pull: o.pull || null, look: o.look || null,
      source: o.source || null, by: o.by || (isAth(o.from) ? o.from : null), t0: now(), until: now() + Math.min(o.dur ?? TETHER.maxDur, TETHER.maxDur),
      state: 'extending', len: 0, tip: { x: 0, y: 0, z: 0 }, taut: 0, why: null, drive: null, cb: { attach: o.onAttach || null, brk: o.onBreak || null, end: o.onEnd || null } };
    anchor(T.from, T.fromAt, A); T.tip = { ...A };
    if (T.extend <= 0) attach(T);
    T.retract = (why = 'retract') => retract(T, why);
    T.end = (why = 'ended') => end(T, why);
    T.attach = () => attach(T);
    live.push(T);
    play.emit('tether:open', { who: T.by, T, kind: T.kind, source: T.source });
    return T;
  }
  function attach(T) {
    if (T.state !== 'extending') return false;
    T.state = 'attached';
    anchor(T.to, T.toAt, B); T.tip = { ...B };
    play.emit('tether:attach', { who: T.by, T, source: T.source });
    try { T.cb.attach?.(T); } catch (e) { play.report(e, 'tether onAttach'); }
    if (T.pull && isAth(T.pull.who === 'from' ? T.from : T.to)) startPull(T);
    return true;
  }
  function startPull(T) {
    const mover = T.pull.who === 'from' ? T.from : T.to, other = mover === T.to ? T.from : T.to;
    anchor(other, 'feet', A);
    const dx = A.x - mover.pos.x, dy = A.y - mover.pos.y, l = Math.hypot(dx, dy), stop = T.pull.stopAt ?? 2;
    if (l <= stop) return;
    const r = E.drive(mover, { to: { x: mover.pos.x + (dx * (l - stop)) / l, y: mover.pos.y + (dy * (l - stop)) / l }, speed: T.pull.speed ?? 40, fullCourt: true });
    if (r?.ok) T.drive = r.handle;
  }
  function retract(T, why) {
    if (T.state === 'ended' || T.state === 'retracting') return false;
    T.state = 'retracting'; T.why = why;
    if (T.drive && !T.drive.done) T.drive.stop?.(why);
    play.emit('tether:retract', { who: T.by, T, why, source: T.source });
    return true;
  }
  function end(T, why) {
    if (!T || T.state === 'ended') return false;
    if (T.drive && !T.drive.done) T.drive.stop?.(why);
    T.state = 'ended'; T.why = T.why || why;
    const i = live.indexOf(T); if (i >= 0) live.splice(i, 1);
    play.emit('tether:end', { who: T.by, T, why, source: T.source });
    try { T.cb.end?.(T, why); } catch (e) { play.report(e, 'tether onEnd'); }
    return true;
  }
  const gone = (x) => isAth(x) && !world.athletes.includes(x);

  function step(h) {
    const t = now();
    for (const T of [...live]) {
      if (gone(T.from)) { end(T, 'left'); continue; }
      if (gone(T.to) && T.state !== 'retracting') retract(T, 'left');
      if (t >= T.until - 1e-9 && T.state !== 'retracting') retract(T, 'time');
      anchor(T.from, T.fromAt, A);
      if (T.state === 'extending') {
        anchor(T.to, T.toAt, B);
        const toTgt = d3(T.tip, B), stepL = T.extend * h;
        if (toTgt <= stepL + 0.5) attach(T);
        else {
          T.tip.x += ((B.x - T.tip.x) / toTgt) * stepL; T.tip.y += ((B.y - T.tip.y) / toTgt) * stepL; T.tip.z += ((B.z - T.tip.z) / toTgt) * stepL;
          if (d3(T.tip, A) >= T.maxLen) retract(T, 'missed');
        }
      } else if (T.state === 'attached') {
        anchor(T.to, T.toAt, B); T.tip = { ...B };
        const L = d3(A, B);
        if (L > T.breakAt) { play.emit('tether:break', { who: T.by, T, len: L, source: T.source }); try { T.cb.brk?.(T); } catch (e) { play.report(e, 'tether onBreak'); } retract(T, 'break'); }
        // a free ball on the line is reeled in (its velocity only: whoever it reaches catches it by the usual rules)
        else if (T.pull && !isAth(T.to) && T.to.heldBy == null && 'vx' in T.to) {
          const sp = T.pull.speed ?? 40, l = Math.max(1e-6, L);
          if (l > (T.pull.stopAt ?? 2)) { T.to.vx = ((A.x - B.x) / l) * sp; T.to.vy = ((A.y - B.y) / l) * sp; T.to.vz = ((A.z - B.z) / l) * sp + 0.5; }
          else retract(T, 'arrived');
        } else if (T.drive?.done && T.pull) retract(T, 'arrived');
      }
      if (T.state === 'retracting') {
        const l = d3(T.tip, A), stepL = T.retractSpeed * h;
        if (l <= stepL + 0.25) { end(T, T.why || 'retracted'); continue; }
        T.tip.x += ((A.x - T.tip.x) / l) * stepL; T.tip.y += ((A.y - T.tip.y) / l) * stepL; T.tip.z += ((A.z - T.tip.z) / l) * stepL;
      }
      T.len = d3(T.tip, A);
      T.taut = T.state === 'attached' ? Math.min(1, T.len / Math.max(1, T.maxLen)) : 0;
    }
  }
  const offStep = play.resolve.register('custom', 'tether.step', (pl, h) => (live.length ? [{ by: null, d: 0, kind: 'tetherStep', apply: () => { step(h); return false; } }] : null));
  const match = (T, f) => (!f.by || T.by === f.by) && (!f.source || T.source === f.source);
  function clearBy(f = {}, why = 'cleared') { let n = 0; for (const T of [...live]) if (match(T, f) && end(T, why)) n++; return n; }
  const offs = [
    play.bus.on('source:cleanup', (e) => { if (e.who) clearBy({ by: e.who }, e.why || 'cleanup'); }),
    ...['results', 'stopped'].map((s) => play.bus.on('match:' + s, () => clearBy({}, 'match end'))),
  ];
  return {
    open, clearBy, anchor,
    of: (p) => live.filter((T) => T.from === p || T.to === p),
    list: () => [...live],
    reset() { clearBy({}, 'reset'); },
    dispose() { clearBy({}, 'dispose'); offStep(); for (const o of offs) o(); },
  };
}
