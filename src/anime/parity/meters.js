// Parity: Zone and Awakening meters (lead; directive §25.1, §26.1). Seeded 2026-12-04 from docs/research/
// bbz-parity-seed.md and bbz-gameplay.md §17, each entry keeping the research's evidence tag. The play layer feeds the
// meters from its own play:* events in parity mode (W3); until then the Styles layer still uses balance.js METERS.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

export default {
  // Zone: fills in about 90 s of match time, lasts about 30 s once activated (T)
  'meters.zone.fill':   e(90, 's', 'observed', 'AJsu 2:40-4:10 and 6:25-8:00 (two cycles, ~90-95 s)', 'empty to ready on time alone'),
  'meters.zone.dur':    e(32, 's', 'observed', 'AJsu ~5:52-6:25 (one cycle, drain ~2-3 %/s)', 'active Zone'),
  'meters.zone':        prov({ score: 0.05, assist: 0.05, ankle: 0.05, turnover: -0.05 }, 'table', 'action bonuses, fractions of a full bar: scoring, passing, ankle breaks fill it and it can drop (basketballzero.fun; AJsu ~5% steps); amounts ours'),
  'meters.awaken':      e({ score: 0.1, assist: 0.1, block: 0.1, steal: 0.1, ability: 0.05 }, 'table', 'estimate', 'fill sources: basketballzero.wiki, rbxscoop; amounts unknown', 'fractions of a full meter'),
  'meters.window':      prov(12, 's', 'diminishing returns window per kind of play'),
  'meters.diminish':    prov(0.55, 'x', 'the n-th gain of a kind in the window is worth diminish^n'),
};
