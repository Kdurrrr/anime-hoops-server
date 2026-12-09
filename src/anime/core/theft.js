// Theft: a stolen instance on the thief + a suppression on the victim (directive 10 §9.5-9.6, §9.11, §9.13;
// docs/anime/styles3-core.md §3). Built on the vol II borrow machinery (an independent instance: its own cooldown
// record, rng stream keyed by the holder, target, follow-ups) with an acquisition policy of its OWN - Copycat's copy
// rules (canCopy / setCopyRules) are never read or changed here.
//
//   registerTheftPolicy(id, { kinds, excludeStyles, excludeAbilities, includeStyles, limitedStyles, expansions })
//   canSteal(abilityId, { policy = 'pillage', expand = [], by }) -> null | reason
//   const T = createTheft(layer)              (core/layer.js installs it as layer.theft)
//   T.steal(thief, victim, abilityId, opts) -> { ok, reason, override, borrowed, suppression }
//   T.stolenIn(thief, slot?) -> { slot, id, originId, from, by, left, uses } | null
//   T.instanceOf(p, abilityId) -> p's live borrowed / stolen record of it | null
// Recursion guards: a def with copies: true or steals: true is never stealable (Pillage, Total Theft set steals); a
// stolen instance is never stolen again from its holder ('stolen instance'); a copy is never taken from a stolen
// instance (core/ability.js borrow).
import { getAbility } from './ability.js';
import { getStyle } from './style.js';

const POLICIES = new Map();
// research (docs/research/bbz-styles-vol3-parity-seed.md thief.pillage.*): awakened moves never; Limited Styles only
// with Devour / Total Theft; the community exclusion lists (ids of Styles not built here are kept so a future one is
// excluded the day it registers). THIEF's config may register its own 'pillage' over this default.
export const DEVOUR_EXCLUDED = ['perfection', 'basketballgod', 'unclesam', 'cyber', 'psychic', 'rubberman', 'luka', 'dealer', 'valentine', 'copycat', 'thief'];
export function registerTheftPolicy(id, def = {}) {
  const P = {
    id, kinds: ['base'], excludeStyles: [], excludeAbilities: [], includeStyles: [], limitedStyles: null, expansions: {}, ...def,
  };
  POLICIES.set(id, P);
  return P;
}
export const getTheftPolicy = (id) => POLICIES.get(id) || null;
registerTheftPolicy('pillage', {
  kinds: ['base'], excludeStyles: DEVOUR_EXCLUDED,
  expansions: { devour: { limited: true }, totalTheft: { limited: true, includeStyles: ['copycat'] } },
});

// the policy after the active expansions (Devour, Total Theft): { kinds, styles: Set, abilities: Set, limited: bool }
function effective(policy, expand = []) {
  const P = typeof policy === 'string' ? POLICIES.get(policy) : policy;
  if (!P) return null;
  const styles = new Set(P.excludeStyles), abilities = new Set(P.excludeAbilities);
  for (const s of P.includeStyles || []) styles.delete(s);
  let limited = false, kinds = P.kinds;
  for (const x of expand || []) {
    const X = P.expansions?.[x];
    if (!X) continue;
    if (X.limited) limited = true;
    for (const s of X.excludeStyles || []) styles.add(s);
    for (const s of X.includeStyles || []) styles.delete(s);
    for (const a of X.excludeAbilities || []) abilities.add(a);
    if (X.kinds) kinds = X.kinds;
  }
  return { P, styles, abilities, limited, kinds };
}
const isLimited = (P, styleId) => (P.limitedStyles ? P.limitedStyles.includes(styleId) : !!getStyle(styleId)?.limited);

export function canSteal(abilityId, { policy = 'pillage', expand = [], by = null } = {}) {
  const ab = getAbility(abilityId);
  if (!ab) return 'unknown';
  if (ab.copies || ab.steals || (by && by === ab.id)) return 'recursive';
  if (ab.steal === false) return 'not stealable';
  const E = effective(policy, expand);
  if (!E) return 'no policy';
  if (ab.steal !== true && E.kinds && !E.kinds.includes(ab.kind)) return 'kind';
  if (E.abilities.has(ab.id)) return 'excluded';
  if (E.styles.has(ab.style)) return 'style excluded';
  if (!E.limited && isLimited(E.P, ab.style)) return 'limited';
  return null;
}

export function createTheft(layer) {
  const bus = layer.bus, A = layer.abilities;
  const T = {
    canSteal: (id, o = {}) => canSteal(id, o),
    instanceOf: (p, id) => A.instanceOf(p, id),
    // opts: { slot = 'a1', by = 'thief.pillage', policy = 'pillage', expand = [], requireHistory = true, allowStolen,
    //         window = 20, uses = 1, consumeAt = 'commit', cooldown, followups = 'own', keepOnAwaken = true,
    //         suppress: { dur = 15, scope = 'ability' } | false, restoreOnEnd = false, onEnd(why, O) }
    steal(thief, victim, abilityId, opts = {}) {
      const E = layer.engine;
      const R = (reason) => { bus.emit('theft:refused', { who: thief, victim, ab: getAbility(abilityId), reason }); return { ok: false, reason }; };
      if (!thief?.anime?.style || thief.anime.layer !== layer) return R('no style');
      if (!victim?.anime || victim.anime.layer !== layer || victim === thief) return R('not an opponent');
      if (E.sameTeam(thief, victim)) return R('not an opponent');
      const ab = getAbility(abilityId);
      if (!ab) return R('unknown');
      const by = opts.by || 'thief.pillage';
      if (opts.requireHistory !== false) {
        const h = layer.history?.last(victim, { filter: (e) => e.abilityId === ab.id || e.lineage?.originId === ab.id });
        if (!h) return R('no history');
        if (h.lineage?.acquiredBy === 'steal' && !opts.allowStolen) return R('stolen instance');
      }
      if (!opts.allowStolen && A.instanceOf(victim, ab.id)?.acquiredBy === 'steal') return R('stolen instance');
      const why = canSteal(ab.id, { policy: opts.policy || 'pillage', expand: opts.expand || [], by });
      if (why) return R(why);
      const slot = opts.slot || 'a1';
      let sup = null;
      const b = A.borrow(thief, ab.id, {
        slot, from: victim, by, force: true, allowStolen: true, acquiredBy: 'steal', origin: ab.style,
        window: opts.window ?? 20, uses: opts.uses ?? 1, consumeAt: opts.consumeAt || 'commit', cooldown: opts.cooldown,
        followups: opts.followups ?? 'own', keepOnAwaken: opts.keepOnAwaken !== false, tag: 'stolen',
        onEnd: (w, O) => {
          bus.emit('theft:end', { who: thief, victim, ab, slot, why: w });
          if (opts.restoreOnEnd && sup) A.unsuppress(victim, ab.id, { by: thief, source: by, why: 'returned' });
          try { opts.onEnd?.(w, O); } catch (e) { layer.report(e, 'theft onEnd'); }
        },
      });
      if (!b.ok) return R(b.reason || 'refused');
      if (opts.suppress !== false) {
        const S = opts.suppress || {};
        sup = A.suppress(victim, ab.id, { by: thief, source: by, dur: S.dur ?? 15, scope: S.scope || 'ability' });
      }
      bus.emit('theft:start', { who: thief, victim, ab, slot, borrowed: b.borrowed, suppression: sup });
      return { ok: true, reason: null, override: b.override, borrowed: b.borrowed, suppression: sup };
    },
    stolenIn(thief, slot = null) {
      const rec = thief?.anime; if (!rec) return null;
      for (const s of slot ? [slot] : ['a1', 'a2', 'a3']) {
        const O = rec.slots[s]?.override;
        if (O?.borrowed?.acquiredBy === 'steal') return { slot: s, id: O.id, originId: O.borrowed.originId, from: O.borrowed.from, by: O.borrowed.by, left: O.left, uses: O.uses };
      }
      return null;
    },
  };
  return T;
}
