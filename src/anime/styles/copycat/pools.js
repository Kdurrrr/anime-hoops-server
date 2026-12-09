// COPYCAT's pools and the All Seeing / 100% Copy lists: pure reads of the shared registry (core/ability.js copy
// metadata, core/style.js copyPool) and of what Copycat can see. No randomness, no side effects. index.js and ai.js
// both read from here (ai.js must not import index.js: the AI loader imports ai.js on its own).
import { copyPool } from '../../core/style.js';
import { getAbility, canCopy } from '../../core/ability.js';
import { PALETTE, ACCENT, ALL, COPY100 } from './config.js';
import { unit, aimOf, aimed, classOf, styleName } from './court.js';

export const IDS = { copy: 'copycat.copy', flow: 'copycat.flowstep', burst: 'copycat.burst', copy100: 'copycat.copy100', chain: 'copycat.copyChain', awaken: 'copycat.perfectCopy' };

// ---------------------------------------------------------------- copy pools (the shared metadata, never a list of ours)
// the moves of q's Style Copycat may borrow: kind 'base' = the Style's slots (base moves), 'awakened' = its Awakening's
// awakened / ultimate moves. -> { ids, refused: [{ id, reason }], style }
export function poolOf(layer, q, kind = 'base') {
  const S = layer.styleOf(q);
  if (!S) return { ids: [], refused: [], style: null };
  const by = kind === 'base' ? IDS.copy : IDS.copy100;
  const r = copyPool(S.id, { kind, by });
  const want = kind === 'base' ? (ab) => ab.kind === 'base' : (ab) => COPY100.kinds.includes(ab.kind);
  return { ids: r.ids.filter((id) => want(getAbility(id))), refused: r.refused.filter((x) => { const ab = getAbility(x.id); return !ab || want(ab); }), style: S };
}

// ---------------------------------------------------------------- ALL SEEING (passive)
// Up to ALL.max players Copycat can see, nearest the aim first. Each label: who, team ('mate' | 'opp'), the Style's
// name, copy eligibility ('copyable' | 'excluded' | 'no moves' | 'no style') and, while BURST is up (ALL.showCls), the
// Shooter / Slasher tag. Hidden players are never in it (visibility.canSee); nothing private is read.
export function allSeeing(layer, p, { dir = null, max = ALL.max, intent = null } = {}) {
  if (!p || layer.styleOf(p)?.id !== 'copycat') return [];
  const d = dir ? unit(dir.x, dir.y) : aimOf(layer, p, intent || {});
  const burstUp = layer.abilities.current(p, 'a2') === IDS.burst;
  const list = aimed(layer, p, d, { range: ALL.range, cone: Math.PI });
  // the labels favour the aim's cone, then the rest by distance
  list.sort((a, b) => (a.ang <= ALL.cone ? 0 : 1) - (b.ang <= ALL.cone ? 0 : 1) || (a.ang * 12 + a.d * 0.04) - (b.ang * 12 + b.d * 0.04));
  return list.slice(0, Math.max(0, max)).map(({ q, d: dist }) => {
    const S = layer.styleOf(q), pool = poolOf(layer, q, 'base');
    const copy = !S ? 'no style' : pool.ids.length ? 'copyable' : pool.refused.some((r) => r.reason === 'style excluded') ? 'excluded' : 'no moves';
    const cls = ALL.showCls === 'always' || burstUp ? classOf(layer, q).cls : null;
    return { who: q, name: q.name, team: layer.engine.sameTeam(p, q) ? 'mate' : 'opp', style: S?.id ?? null, styleName: styleName(S), copy, cls, d: +dist.toFixed(1) };
  });
}

// the menu: every awakened move of every Style on the court (each id once), with its compatibility. -> [entry]
export function menu100(layer, p) {
  const E = layer.engine, out = [], seenIds = new Set();
  for (const q of E.participants()) {
    if (q === p || !layer.world.athletes.includes(q)) continue;
    if (!COPY100.mates && E.sameTeam(p, q)) continue;
    const pool = poolOf(layer, q, 'awakened');
    if (!pool.style) continue;
    const rows = [...pool.ids.map((id) => ({ id, reason: null })), ...pool.refused.map((r) => ({ id: r.id, reason: r.reason }))];
    for (const { id, reason } of rows) {
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      const ab = getAbility(id);
      out.push({
        id, name: ab?.name || id, origin: pool.style.id, styleName: styleName(pool.style), icon: ab?.icon || null, desc: ab?.desc || '',
        needBall: ab?.requires?.ball || 'any', half: ab?.requires?.half || null, from: q, mate: E.sameTeam(p, q),
        compatible: !reason, reason: reason || null, accent: ACCENT[pool.style.id] || PALETTE.main,
      });
    }
  }
  return out;
}
// is entry id still a valid pick for p now? null = yes, else why
export function pickWhy(layer, p, id) {
  if (!id) return 'no pick';
  const e = menu100(layer, p).find((x) => x.id === id);
  if (!e) return 'not on the court';
  if (!e.compatible) return e.reason || 'not copyable';
  const w = canCopy(id, { by: IDS.copy100 });
  return w || null;
}
