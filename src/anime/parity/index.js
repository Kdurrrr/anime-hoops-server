// The Basketball: Zero parity registry (directive 07 §34; docs/anime/GAMEPLAY-PLAN.md part 2.12).
// Every universal gameplay number of the anime game lives here, once, with its unit and its evidence:
//
//   { v, unit, ev, src }     v    the value (number, bool, string, list or object)
//                            unit 's' | 'ft' | 'ft/s' | 'ft/s2' | 'court' (fraction of the court's length, 94 ft)
//                                 | 'courtW' (fraction of its width, 50 ft) | 'rad' | 'count' | 'x' | 'bool' | 'enum'
//                                 | 'list' | 'table' | 'pts' | 'frac'
//                            ev   the research tag (docs/research/bbz-gameplay.md "How to read this"):
//                                 'observed' (frames measured; 'footage' is the same) | 'official' (the game's own
//                                 text) | 'community' (wiki, guide, narrator) | 'estimate' (derived, method given) |
//                                 'unknown' (no source settles it) | 'provisional' (research gives nothing: our pick)
//                                 | 'adaptation' (an original design for the anime game, not a B:Z value: src names
//                                 the directive section it adapts, note says why; directive 09)
//                                 estimate / unknown / provisional / adaptation are NOT B:Z values (isProvisional()).
//                            src  where it comes from (clip + timestamp, doc + section). Required unless provisional.
//
// One file per area (each owned by one agent, so nobody edits the same file); this index is the one registry:
//   P(key, p?)          the value in engine units (court fractions become feet), with p's pp.* caps applied
//   entry(key)          the raw entry ({ key, area, v, unit, ev, src })
//   has(key), keys(prefix), areas()
//   override(key, v)    dev only (balance.js DEV.on): a live value for tuning; clearOverrides()
//   validate()          a list of problems (empty = fine); the tests assert it
//   dump(prefix)        rows for docs, the dev panel and the QA report
//   ppMods(p)           p's pp.* caps from its statuses (strongest buff and debuff per family, families multiply,
//                       clamped by PP_CAPS) - play/index.js refreshes p.play.mods with it every frame
//
// No stamina anywhere (the user's standing rule): there are no stamina keys and validate() refuses any.
import { COURT } from '../../config.js';
import { DEV } from '../balance.js';
import core from './core.js';
import meters from './meters.js';
import move from './move.js';
import dribble from './dribble.js';
import defense from './defense.js';
import shoot from './shoot.js';
import finish from './finish.js';
import ball from './ball.js';
import pass from './pass.js';
import match from './match.js';
import dunk from './dunk.js';
import shotwave from './shotwave.js';
import roster from './roster.js';
import abilities3 from './abilities3.js';

export const EVIDENCE = Object.freeze(['observed', 'official', 'footage', 'community', 'estimate', 'unknown', 'provisional', 'adaptation']);
export const isProvisional = (ev) => ev === 'estimate' || ev === 'unknown' || ev === 'provisional' || ev === 'adaptation';
export const UNITS = Object.freeze(['s', 'ft', 'ft/s', 'ft/s2', 'court', 'courtW', 'rad', 'count', 'x', 'bool', 'enum', 'list', 'table', 'pts', 'frac']);
export const COURT_LEN = COURT.w;          // 94 ft (the long axis, x)
export const COURT_WID = COURT.h;          // 50 ft
export const courtFt = (frac) => frac * COURT_LEN;
export const ftCourt = (ft) => ft / COURT_LEN;

// clamps for the combined pp.* caps on one key, after the families multiply (a Zone + a Style + an Awakening never
// run away). Keys not listed use `default`.
export const PP_CAPS = {
  default: { mul: [0.25, 3], add: [-5, 5] },
  'dribble.charges': { mul: [1, 1], add: [-3, 3] },
};

const REG = new Map(), OVR = new Map(), AREAS = [];
const problems = [];

export function define(area, entries) {
  AREAS.push(area);
  for (const [key, e] of Object.entries(entries || {})) {
    if (REG.has(key)) { problems.push(`${key}: defined in ${REG.get(key).area} and ${area}`); continue; }
    REG.set(key, Object.freeze({ key, area, v: e?.v, unit: e?.unit, ev: e?.ev, src: e?.src ?? '', note: e?.note ?? '' }));
  }
}
define('core', core); define('meters', meters); define('move', move); define('dribble', dribble); define('defense', defense);
define('shoot', shoot); define('finish', finish); define('ball', ball); define('pass', pass); define('match', match);
define('dunk', dunk); define('shotwave', shotwave); define('roster', roster); define('abilities3', abilities3);

export function validate() {
  const out = [...problems];
  for (const e of REG.values()) {
    if (!EVIDENCE.includes(e.ev)) out.push(`${e.key}: evidence '${e.ev}' is not one of ${EVIDENCE.join(', ')}`);
    if (!UNITS.includes(e.unit)) out.push(`${e.key}: unit '${e.unit}' is unknown`);
    if (e.ev !== 'provisional' && !e.src) out.push(`${e.key}: '${e.ev}' needs a source`);
    if (e.v === undefined) out.push(`${e.key}: no value`);
    if (/stamina/i.test(e.key)) out.push(`${e.key}: no stamina in the anime game`);
    if (['s', 'ft', 'ft/s', 'court', 'courtW', 'count'].includes(e.unit) && !(typeof e.v === 'number' && e.v >= 0)) out.push(`${e.key}: a ${e.unit} must be a number >= 0`);
  }
  return out;
}

export const has = (key) => REG.has(key);
export const entry = (key) => REG.get(key) || null;
export const keys = (prefix = '') => [...REG.keys()].filter((k) => k.startsWith(prefix));
export const areas = () => [...AREAS];

function toEngine(e, v) {
  if (typeof v !== 'number') return v;
  if (e.unit === 'court') return v * COURT_LEN;
  if (e.unit === 'courtW') return v * COURT_WID;
  return v;
}
// the value, in engine units, with the athlete's pp.* caps (numbers only). An unknown key throws: a typo must not
// silently read as undefined in gameplay.
export function P(key, p = null) {
  const e = REG.get(key);
  if (!e) throw new Error(`parity: unknown key '${key}'`);
  let v = OVR.has(key) ? OVR.get(key) : e.v;
  v = toEngine(e, v);
  if (p && typeof v === 'number') {
    const m = p.play?.mods?.[key];
    if (m) v = v * m.mul + m.add;
  }
  return v;
}
// the value as written (court fractions stay fractions), no caps
export const raw = (key) => { const e = REG.get(key); if (!e) throw new Error(`parity: unknown key '${key}'`); return OVR.has(key) ? OVR.get(key) : e.v; };

export function override(key, v) {
  if (!DEV.on || !REG.has(key)) return false;
  OVR.set(key, v);
  return true;
}
export const clearOverrides = () => { OVR.clear(); };
export const overrides = () => Object.fromEntries(OVR);

export function dump(prefix = '') {
  return keys(prefix).map((k) => { const e = REG.get(k); return { key: k, area: e.area, v: OVR.has(k) ? OVR.get(k) : e.v, unit: e.unit, ev: e.ev, src: e.src, overridden: OVR.has(k) }; });
}
export function evidenceCount() {
  const c = Object.fromEntries(EVIDENCE.map((x) => [x, 0]));
  for (const e of REG.values()) c[e.ev] = (c[e.ev] || 0) + 1;
  return c;
}

// p's pp.* caps from its statuses (the Styles layer's records): a status cap { 'pp.dribble.charges': { add: 1 } }
// becomes p.play.mods['dribble.charges']. Same family rule as core/status.js, but its own clamps (PP_CAPS): the
// engine's STACK_CAPS would cut an add of +1 charge to +0.3.
export function ppMods(p) {
  const fam = new Map();
  for (const s of p?.anime?.statuses || []) {
    if (!s.caps) continue;
    for (const [k0, e] of Object.entries(s.caps)) {
      if (!k0.startsWith('pp.')) continue;
      const k = k0.slice(3);
      let F = fam.get(s.family); if (!F) fam.set(s.family, (F = {}));
      const f = F[k] || (F[k] = { hi: 1, lo: 1, ahi: 0, alo: 0 });
      const mul = e.mul ?? 1, add = e.add ?? 0;
      if (mul > f.hi) f.hi = mul; if (mul < f.lo) f.lo = mul;
      if (add > f.ahi) f.ahi = add; if (add < f.alo) f.alo = add;
    }
  }
  const out = {};
  for (const F of fam.values()) for (const [k, f] of Object.entries(F)) {
    const o = out[k] || (out[k] = { mul: 1, add: 0 });
    o.mul *= f.hi * f.lo; o.add += f.ahi + f.alo;
  }
  for (const k of Object.keys(out)) {
    const cap = { ...PP_CAPS.default, ...(PP_CAPS[k] || {}) }, o = out[k];
    o.mul = Math.max(cap.mul[0], Math.min(cap.mul[1], o.mul));
    o.add = Math.max(cap.add[0], Math.min(cap.add[1], o.add));
    if (o.mul === 1 && o.add === 0) delete out[k];
  }
  return out;
}
