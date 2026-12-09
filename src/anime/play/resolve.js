// The ordered interaction pass (lead; docs/anime/GAMEPLAY-PLAN.md part 2.8). Once per substep, in the play stage,
// after the actions stepped: every gameplay outcome between two athletes (a block, a steal, an interception, a
// loose-ball collection, a finish) is decided here, in a fixed order, so the same inputs always give the same result.
//
//   play.resolve.register(slot, id, fn) -> off()     slot: one of contracts.js SLOT; id: a unique name
//       fn(play, h) -> [claim, ...] | null            claims this substep (no side effects while gathering!)
//       claim = { by, target?, d, kind?, apply() -> result | false }
//   play.resolve.run(h)                               the stage calls it
//   play.resolve.log                                  the last 64 applied claims { t, slot, id, kind, by, target, d, result }
//
// Order: slots in SLOT order (block, steal, intercept, collect, finish, custom). Inside a slot, every resolver's claims
// are pooled and sorted by distance d, then the claimant's world order, then the target's, then the resolver id, then
// the claim's own index - never by registration order. Each claim's apply() runs in that order and re-checks the
// world as it is by then (the first steal may already have moved the ball: the next returns false).
import { SLOT, EV } from './contracts.js';

export function createResolve(play) {
  const slots = new Map(SLOT.map((s) => [s, []]));
  const R = {
    log: [], applied: 0,
    register(slot, id, fn) {
      const list = slots.get(slot);
      if (!list) throw new Error(`resolve: unknown slot '${slot}' (one of ${SLOT.join(', ')})`);
      if (list.some((r) => r.id === id)) throw new Error(`resolve: '${id}' is already registered`);
      const r = { id, fn };
      list.push(r);
      list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      return () => { const i = list.indexOf(r); if (i >= 0) list.splice(i, 1); };
    },
    slots() { return SLOT.map((s) => ({ slot: s, resolvers: slots.get(s).map((r) => r.id) })); },
    run(h) {
      const A = play.world.athletes, idx = (p) => (p ? A.indexOf(p) : -1);
      for (const slot of SLOT) {
        const list = slots.get(slot);
        if (!list.length) continue;
        const claims = [];
        for (const r of list) {
          let got = null;
          try { got = r.fn(play, h); } catch (e) { play.report(e, `resolve ${slot}/${r.id}`); }
          if (got) got.forEach((c, k) => { if (c) claims.push({ ...c, _id: r.id, _k: k }); });
        }
        if (!claims.length) continue;
        claims.sort((a, b) => (a.d ?? 0) - (b.d ?? 0) || idx(a.by) - idx(b.by) || idx(a.target) - idx(b.target) || (a._id < b._id ? -1 : a._id > b._id ? 1 : 0) || a._k - b._k);
        for (const c of claims) {
          let result = false;
          try { result = c.apply ? c.apply() : false; } catch (e) { play.report(e, `resolve apply ${slot}/${c._id}`); }
          if (!result) continue;
          R.applied++;
          const entry = { t: play.now(), slot, id: c._id, kind: c.kind ?? slot, by: c.by ?? null, target: c.target ?? null, d: c.d ?? 0, result };
          R.log.push(entry); if (R.log.length > 64) R.log.shift();
          play.emit(EV.RESOLVE, { who: c.by ?? null, slot, id: c._id, kind: entry.kind, target: entry.target, result });
        }
      }
    },
    reset() { R.log.length = 0; },
  };
  return R;
}
