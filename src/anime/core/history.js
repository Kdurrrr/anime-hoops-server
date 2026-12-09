// Ability history (directive 10 §9.3-9.4, §9.12; docs/anime/styles3-core.md §1): a bounded ring per athlete of the
// Style abilities he committed, built only from the sim's own 'ability:commit' / 'ability:resolve' / 'ability:end'
// events, so every replica (and a late joiner replaying the log) has the same history.
//
//   const H = createHistory(layer)            (core/layer.js installs it as layer.history)
//   H.last(p, { kinds, result, includeBorrowed, filter, since }) -> entry | null      the newest qualifying entry
//   H.list(p, n) -> [entry]                   newest first
//   H.running(p, filter) -> [entry]           his moves still running now (It's Mine: an enemy mid-move)
//   H.lastOf(p, abilityId) -> entry | null
//   H.viewer(viewer, q, { policy, expand }) -> { entry, x, stealable }     THIEF's Move Viewer (the X when nothing)
//   H.clear(p)
// What is recorded: every committed Style ability (base, follow-up, awakened, ultimate; borrowed and stolen ones with
// their lineage). Not recorded: kind 'test', a def with history: false, play actions (ordinary dribbles, passes,
// shots), Zones and the Awakening. A run cancelled before its commit is never recorded; a committed run that whiffs
// or is interrupted is, with result 'fail' / 'interrupted' (HISTORY.countFailed; queries take { result: 'ok' }).
// Entries are copied out on every query (nobody can mutate the ring).
import { getAbility, chainOfAbility } from './ability.js';

export const HISTORY = { max: 8, countFailed: true };

export function createHistory(layer) {
  const bus = layer.bus;
  let seq = 0;
  const ringOf = (p) => { const rec = p?.anime; if (!rec || rec.layer !== layer) return null; return (rec.history ||= []); };
  const copy = (e) => ({ ...e, followup: e.followup ? { ...e.followup } : null, chain: e.chain ? { ...e.chain } : null, lineage: e.lineage ? { ...e.lineage } : null });
  const findRun = (p, run) => { const R = ringOf(p); if (!R || !run) return null; for (let i = R.length - 1; i >= 0; i--) if (R[i].runId === run.id && R[i].run === run) return R[i]; return null; };

  function record(e) {
    const p = e.who, ab = e.ab, run = e.run, rec = p?.anime;
    if (!rec || rec.layer !== layer || !ab || !run) return;
    if (ab.kind === 'test' || ab.history === false) return;
    const R = ringOf(p), t = layer.now(), b = run.borrowed || null;
    const C = chainOfAbility(ab.id);
    const ent = {
      seq: ++seq, runId: run.id, run, who: p, key: rec.key, style: rec.style?.id ?? null, abilityId: ab.id, name: ab.name, origin: b?.origin ?? ab.style,
      kind: ab.kind, slot: run.slot, variant: p.ball ? 'onBall' : 'offBall', t, tick: Math.round(t * 120),
      result: null, reason: null, running: true, ended: null,
      followup: run.followupRef ? { from: run.followupRef.from ?? null } : null,
      chain: C && rec.chains?.has(C.chain.id) ? { id: C.chain.id, stage: C.i } : null,
      lineage: b ? { acquiredBy: b.acquiredBy || 'copy', originId: b.originId || b.id || ab.id, from: b.fromKey ?? b.from?.anime?.key ?? null, by: b.by || null } : null,
      awakened: !!rec.awaken?.active, zone: rec.zone?.active ? rec.zone.id : null,
    };
    R.push(ent);
    if (R.length > HISTORY.max) R.splice(0, R.length - HISTORY.max);
    bus.emit('history:add', { who: p, entry: copy(ent) });
  }
  const offs = [
    bus.on('ability:commit', record),
    bus.on('ability:resolve', (e) => {
      const ent = findRun(e.who, e.run); if (!ent || ent.result) return;
      ent.result = e.ok ? 'ok' : e.run?.result?.reason === 'interrupted' ? 'interrupted' : 'fail';
      ent.reason = e.ok ? null : e.run?.result?.reason ?? null;
      bus.emit('history:result', { who: e.who, entry: copy(ent) });
    }),
    bus.on('ability:end', (e) => {
      const ent = findRun(e.who, e.run); if (!ent) return;
      ent.running = false; ent.ended = layer.now(); ent.run = null;
      if (!ent.result && String(e.why || '').startsWith('interrupted')) ent.result = 'interrupted';
    }),
  ];
  // (the run reference is kept only while the run lives: a finished entry holds plain data)
  const qualifies = (e, o) => {
    if (o.kinds && !o.kinds.includes(e.kind)) return false;
    if (o.result === 'ok' && e.result !== 'ok') return false;
    if (!HISTORY.countFailed && e.result && e.result !== 'ok') return false;
    if (o.includeBorrowed === false && e.lineage) return false;
    if (e.t < (o.since ?? -Infinity)) return false;
    if (o.filter && !o.filter(copy(e))) return false;
    return true;
  };
  const out = (e) => { if (!e) return null; const c = copy(e); delete c.run; return c; };
  const H = {
    last(p, o = {}) { const R = ringOf(p); if (!R) return null; const opts = { result: 'any', ...o }; for (let i = R.length - 1; i >= 0; i--) if (qualifies(R[i], opts)) return out(R[i]); return null; },
    list(p, n = HISTORY.max) { const R = ringOf(p); return R ? R.slice(-n).reverse().map(out) : []; },
    running(p, filter = null) { const R = ringOf(p); return R ? R.filter((e) => e.running && (!filter || filter(out(e)))).reverse().map(out) : []; },
    lastOf(p, abilityId) { return H.last(p, { filter: (e) => e.abilityId === abilityId }); },
    // THIEF's Move Viewer: q's last move (base kinds by default), whether it may be taken now (layer.theft policy)
    viewer(viewer, q, { policy = 'pillage', expand = [], kinds = null } = {}) {
      const entry = H.last(q, kinds ? { kinds } : {});
      if (!entry) return { entry: null, x: true, stealable: 'no history' };
      const why = layer.theft ? layer.theft.canSteal(entry.lineage?.originId || entry.abilityId, { policy, expand, thief: viewer, victim: q }) : null;
      return { entry, x: false, stealable: why };
    },
    clear(p) { const rec = p?.anime; if (rec && rec.layer === layer) rec.history = []; },
    dispose() { for (const o of offs) o(); },
  };
  return H;
}
export const historyAbility = (e) => (e ? getAbility(e.abilityId) : null);
