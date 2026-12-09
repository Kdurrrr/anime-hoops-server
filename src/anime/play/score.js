// Special scoring transactions (Styles vol IV, anime-34; docs/anime/styles4-core.md §3): a score that doesn't come
// from an ordinary made shot - Tatlis's Death Painting, Deadly Distance, a guaranteed cinematic three, Goat's Chef
// turning a miss into points, a basket credited to the other team - goes through ONE authoritative transaction with a
// unique id, and is registered exactly once (the match's own once-per-key rule plus the transaction's state). Points
// never come from an animation finishing: only award() or a bound shot's judgement scores.
//
//   install(play) -> play.score
//     open({ by, team, pts = 2, source, hoop, kind = 'special', onMiss = 'none' | 'award', dur, onEnd(T, why) }) -> T
//         team: 0 | 1 (credit that team; default: by's team), hoop: the basket it counts on (default by's)
//     T: { id, key, source, by, team, pts, kind, t0, state: 'open' | 'scored' | 'cancelled', why, result }
//     T.award({ pts, team }) -> { ok, reason, team, pts }    scores now (through play.match.scored, key = T): once
//     T.bindShot(ball | rec, { pts, team, onMiss })          the shot that ball carries: when the world judges it,
//         made -> it counts T's pts for T's team (rec.matchPts / matchTeam stamped: the match scores it, once), missed ->
//         onMiss 'award' scores T anyway on the next substep, 'none' cancels T ('missed')
//     T.cancel(why)
//     of(id) -> T | null ; list() -> open transactions
//   Events: 'score:open' { who: by, T }, 'score:award' { who: by, T, team, pts, source }, 'score:cancel' { who, T, why }
// Refused (and cancelled, never retried): no match running ('no match'), the ball dead ('dead ball'), an unknown
// team. A transaction left open ends with the match, play.reset, 'source:cleanup' of its scorer, or its dur.
export function install(play) {
  const world = play.world, now = () => play.now();
  const live = [], queue = [];
  let seq = 0;

  function open(o = {}) {
    const by = o.by || null;
    const m = play.match?.current?.();
    const team = o.team === 0 || o.team === 1 ? o.team : m && by ? m.teamOf(by) : -1;
    const T = { id: ++seq, key: null, source: o.source || null, by, team, pts: o.pts ?? 2, kind: o.kind || 'special', hoop: o.hoop || null, onMiss: o.onMiss || 'none',
      t0: now(), until: now() + (o.dur ?? Infinity), state: 'open', why: null, result: null, rec: null, onEnd: o.onEnd || null };
    T.key = T;                                   // (the match's once-only key: this very object)
    T.award = (x = {}) => award(T, x);
    T.cancel = (why = 'cancelled') => close(T, 'cancelled', why);
    T.bindShot = (b, x = {}) => bind(T, b, x);
    live.push(T);
    play.emit('score:open', { who: by, T, team, pts: T.pts, source: T.source });
    return T;
  }
  function award(T, x = {}) {
    if (T.state !== 'open') return { ok: false, reason: T.state === 'scored' ? 'already scored' : 'cancelled' };
    const pts = x.pts ?? T.pts, team = x.team ?? T.team;
    if (!play.match?.current?.()) { close(T, 'cancelled', 'no match'); return { ok: false, reason: 'no match' }; }
    if (team !== 0 && team !== 1) { close(T, 'cancelled', 'no team'); return { ok: false, reason: 'no team' }; }
    const r = play.match.scored({ by: T.by, team, pts, hoop: T.hoop, key: T });
    if (!r?.ok) { close(T, 'cancelled', r?.reason || 'refused'); return r || { ok: false, reason: 'refused' }; }
    T.result = r;
    close(T, 'scored', 'awarded', { team: r.team, pts: r.pts });
    return r;
  }
  function bind(T, b, x = {}) {
    if (T.state !== 'open') return false;
    const rec = b?.shot && typeof b.shot === 'object' ? b.shot : b?.rec || (b && 'by' in b && 'hoop' in b ? b : null);
    if (!rec) return false;
    T.rec = rec;
    if (x.pts != null) T.pts = x.pts;
    if (x.team === 0 || x.team === 1) T.team = x.team;
    if (x.onMiss) T.onMiss = x.onMiss;
    rec.matchPts = T.pts;
    if (T.team === 0 || T.team === 1) rec.matchTeam = T.team;
    rec.scoreTx = T;
    return true;
  }
  function close(T, state, why, extra = {}) {
    if (T.state !== 'open') return false;
    T.state = state; T.why = why;
    const i = live.indexOf(T); if (i >= 0) live.splice(i, 1);
    if (state === 'scored') play.emit('score:award', { who: T.by, T, team: extra.team, pts: extra.pts, source: T.source });
    else play.emit('score:cancel', { who: T.by, T, why, source: T.source });
    try { T.onEnd?.(T, why); } catch (e) { play.report(e, 'score onEnd'); }
    return true;
  }

  // the world's judgements: a bound shot made -> the match scored it (with the stamped value / team): mark T scored;
  // missed -> T's onMiss (awarded on the next substep, outside the ball physics)
  const push0 = world.events.push;
  const pushWrap = function (...es) {
    const r = push0.apply(this, es);
    for (const e of es) {
      if (e?.k !== 'judged' || !live.length) continue;
      const T = e.rec?.scoreTx;
      if (!T || T.state !== 'open' || T.rec !== e.rec) continue;
      if (e.made) { T.pendingMade = true; T.madeT = now(); } else queue.push({ T, made: false });
    }
    return r;
  };
  world.events.push = pushWrap;
  // the match scores a made shot once a frame (after the catches): a bound made shot is closed when its log entry is in
  const offScore = play.bus.on('match:score', (e) => {
    for (const T of [...live]) if (T.rec && T.pendingMade) { T.result = { ok: true, team: e.team, pts: e.pts }; close(T, 'scored', 'shot', { team: e.team, pts: e.pts }); }
  });
  function step() {
    const t = now();
    for (const q of queue.splice(0)) {
      if (q.T.state !== 'open') continue;
      if (q.T.onMiss === 'award') { q.T.rec.matchPts = undefined; award(q.T); }
      else close(q.T, 'cancelled', 'missed');
    }
    // (a made bound shot the match didn't take - a dead ball, a cleared-back rule - ends refused, never retried)
    for (const T of [...live]) if (T.pendingMade && t - T.madeT > 0.25) close(T, 'cancelled', 'refused');
    for (const T of [...live]) if (t >= T.until - 1e-9 && !T.pendingMade) close(T, 'cancelled', 'time');
  }
  const offStep = play.resolve.register('custom', 'score.step', () => (queue.length || live.length ? [{ by: null, d: 0, kind: 'scoreStep', apply: () => { step(); return false; } }] : null));
  const cancelAll = (why) => { queue.length = 0; for (const T of [...live]) close(T, 'cancelled', why); };
  const offs = [
    play.bus.on('source:cleanup', (e) => { for (const T of [...live]) if (T.by === e.who && !T.pendingMade) close(T, 'cancelled', e.why || 'cleanup'); }),
    ...['results', 'stopped'].map((s) => play.bus.on('match:' + s, () => cancelAll('match end'))),
  ];
  return {
    open, of: (id) => live.find((T) => T.id === id) || null, list: () => [...live],
    reset() { cancelAll('reset'); },
    dispose() {
      cancelAll('dispose'); offStep(); offScore(); for (const o of offs) o();
      if (world.events.push === pushWrap) world.events.push = push0;
    },
  };
}
