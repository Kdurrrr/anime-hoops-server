// The committed-action feed (Styles vol IV, anime-34; docs/anime/styles4-core.md §8): one place that turns the sim's
// COMMITTED gameplay events into counts per athlete, for effects that trigger after an opponent does something
// (Kira's curses). Only what actually happened counts - a dribble that burst, a ball that left the hand as a shot or a
// pass, a pump fake that sold, a steal that went out, an ability past its commit, ground actually covered - never a
// key press the sim refused. Each event is counted once (a per-event sequence: a replayed or duplicated network
// frame can't count twice, because the room replays inputs, not events).
//
//   install(play) -> play.feed
//     watch(target, { kinds, by, source, dur, onEvent(W, e), until: { kind: n } | null, onReach(W, kind, n) }) -> W
//         kinds: ['dribble', 'pumpFake', 'shot', 'pass', 'steal', 'ability', 'move'] (default all but 'move')
//         'move' counts feet covered (W.counts.move, ft) at FEED.moveStep resolution
//         'ability' counts committed abilities; e.ability = the def id, e.borrowed / e.origin as the history marks them
//     W: { id, target, by, source, counts: { kind: n }, t0, until, state }   W.end(why) ; W.reset()
//     list(target?) ; clearBy({ by, source }, why) ; total(target, kind) -> n (all-time, since the epoch)
//   Events: 'feed:event' { who: target, kind, n, W } (per watch), 'feed:reach' { who, kind, n, W }
// Cleanup: dur, the target or by leaving, 'source:cleanup' of by, play.reset, the match ending.
import { EV } from './contracts.js';

export const FEED = Object.freeze({ kinds: Object.freeze(['dribble', 'pumpFake', 'shot', 'pass', 'steal', 'ability', 'move']), moveStep: 0.25, maxDur: 120 });

export function install(play) {
  const world = play.world, now = () => play.now();
  const watches = [], totals = new Map();
  const lastPos = new Map();
  let seq = 0, evSeq = 0;

  function watch(target, o = {}) {
    if (!target || !world.athletes.includes(target)) return null;
    const W = { id: ++seq, target, by: o.by || null, source: o.source || null, kinds: new Set(o.kinds || FEED.kinds.filter((k) => k !== 'move')),
      counts: {}, t0: now(), until: now() + Math.min(o.dur ?? FEED.maxDur, FEED.maxDur), state: 'live', until_n: o.until || null, reached: new Set(), seen: new Set(),
      onEvent: o.onEvent || null, onReach: o.onReach || null };
    for (const k of W.kinds) W.counts[k] = 0;
    W.end = (why = 'ended') => end(W, why);
    W.reset = () => { for (const k of W.kinds) W.counts[k] = 0; W.reached.clear(); };
    watches.push(W);
    if (W.kinds.has('move')) lastPos.set(target, { x: target.pos.x, y: target.pos.y });
    play.emit('feed:watch', { who: target, W, by: W.by, source: W.source });
    return W;
  }
  function end(W, why) {
    if (W.state !== 'live') return false;
    W.state = 'ended';
    const i = watches.indexOf(W); if (i >= 0) watches.splice(i, 1);
    play.emit('feed:end', { who: W.target, W, why });
    return true;
  }
  function count(who, kind, info = {}, amt = 1) {
    if (!who) return;
    const key = who.anime?.key ?? who.name;
    const T = totals.get(key) || {}; T[kind] = (T[kind] || 0) + amt; totals.set(key, T);
    if (!watches.length) return;
    const id = ++evSeq;
    for (const W of [...watches]) {
      if (W.target !== who || !W.kinds.has(kind) || W.seen.has(id)) continue;
      W.seen.add(id); if (W.seen.size > 64) W.seen.delete(W.seen.values().next().value);
      W.counts[kind] += amt;
      const e = { who, kind, n: W.counts[kind], ...info };
      play.emit('feed:event', { ...e, W });
      try { W.onEvent?.(W, e); } catch (err) { play.report(err, 'feed onEvent'); }
      const goal = W.until_n?.[kind];
      if (goal != null && !W.reached.has(kind) && W.counts[kind] >= goal - 1e-9) {
        W.reached.add(kind);
        play.emit('feed:reach', { who, kind, n: W.counts[kind], W });
        try { W.onReach?.(W, kind, W.counts[kind]); } catch (err) { play.report(err, 'feed onReach'); }
      }
    }
  }
  const offs = [
    play.bus.on(EV.DRIBBLE, (e) => { if (e.phase === 'burst') count(e.who, 'dribble', { dir: e.dir, rel: e.rel }); }),
    play.bus.on(EV.FAKE, (e) => count(e.who, 'pumpFake')),
    play.bus.on(EV.BALL_RELEASE, (e) => { if (e.kind === 'shot') count(e.who, 'shot'); else if (e.kind === 'pass') count(e.who, 'pass', { to: e.to || null }); }),
    play.bus.on(EV.STEAL, (e) => count(e.who, 'steal', { result: e.result, target: e.target || null })),
    play.bus.on('ability:commit', (e) => { if (e.ab?.kind !== 'test') count(e.who, 'ability', { ability: e.ab?.id ?? null, borrowed: !!e.borrowed, origin: e.origin ?? e.ab?.style ?? null }); }),
    play.bus.on('source:cleanup', (e) => { for (const W of [...watches]) if (W.by === e.who) end(W, e.why || 'cleanup'); }),
    ...['results', 'stopped'].map((s) => play.bus.on('match:' + s, () => { for (const W of [...watches]) end(W, 'match end'); })),
  ];
  function step() {
    const t = now();
    for (const W of [...watches]) {
      if (!world.athletes.includes(W.target) || (W.by && !world.athletes.includes(W.by))) { end(W, 'left'); continue; }
      if (t >= W.until - 1e-9) end(W, 'time');
    }
    for (const [p, at] of [...lastPos]) {
      if (!watches.some((W) => W.target === p && W.kinds.has('move'))) { lastPos.delete(p); continue; }
      const d = Math.hypot(p.pos.x - at.x, p.pos.y - at.y);
      if (d >= FEED.moveStep) { at.x = p.pos.x; at.y = p.pos.y; count(p, 'move', {}, Math.round(d / FEED.moveStep) * FEED.moveStep); }
    }
  }
  const offStep = play.resolve.register('custom', 'feed.step', () => (watches.length ? [{ by: null, d: 0, kind: 'feedStep', apply: () => { step(); return false; } }] : null));
  return {
    watch, FEED,
    list: (target = null) => watches.filter((W) => !target || W.target === target),
    clearBy(f = {}, why = 'cleared') { let n = 0; for (const W of [...watches]) if ((!f.by || W.by === f.by) && (!f.source || W.source === f.source) && end(W, why)) n++; return n; },
    total: (target, kind) => totals.get(target?.anime?.key ?? target?.name)?.[kind] || 0,
    reset() { for (const W of [...watches]) end(W, 'reset'); totals.clear(); lastPos.clear(); },
    dispose() { for (const W of [...watches]) end(W, 'dispose'); offStep(); for (const o of offs) o(); },
  };
}
