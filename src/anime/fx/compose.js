// fx/compose.js - request 14 s.14 "Independent Zone identity": the per-athlete visual COMPOSITION of auras.
//
// Styles and Zones are picked independently. Whatever Zone a player wears, his Style's aura stays the PRIMARY look; the
// Zone adds SECONDARY accents (zoneaccent.js kinds and, for a borrowed Zone, its owner's look made into an accent with
// accentProfile below) and never replaces the Style's aura. Five layers, in priority order:
//
//   primary     the Style's aura (its motion states)                     floor 0.6
//   zone        the Zone's accents                                         floor 0.25 (never above ZONE_CAP, nor
//                                                                          above ZONE_REL x the primary's)
//   ability     temporary ability effects (the aura's ability moment)      floor 0.3
//   awakening   the Awakening enhancement (the aura's awakened moment)     floor 0.3
//   ultimate    ultimate-specific effects (the aura's ultimate moment)     floor 0.35
//
// Each layer REQUESTS an intensity 0..1 every frame (the auras and the Zone accents do it themselves); the composer
// GRANTS a share of it within a budget per quality (BUDGET): the primary first, whole; then every other requested layer
// gets up to its floor (so every active layer still reads; scaled down together when the budget is short, as at low);
// then what is left goes down the priority list. Requests made in frame n are granted for
// frame n+1 (one frame of lag, presentation only). With all five at full the total stays at the budget: they are never
// all drawn at maximum together.
//
//   const C = createComposer(core);   C.request(p, 'zone', 0.6);   C.grant(p, 'zone') -> 0..1 (a share of the request)
//   C.resolve()                        once a frame, before the auras update (fx/index.js)
//   allocate(req, budget, out)         the pure allocation (tests)
//   accentProfile(prof)                a Zone look made into an accent: no silhouette outline (that is the primary's),
//                                      fewer and shorter tongues, dimmer light and ground, role 'zone'
import { Q } from './quality.js';

export const PRIORITY = ['primary', 'zone', 'ability', 'awakening', 'ultimate'];
export const FLOORS = Object.freeze({ primary: 0.6, zone: 0.25, ability: 0.3, awakening: 0.3, ultimate: 0.35 });
export const BUDGET = Object.freeze({ low: 1.5, medium: 2.0, high: 2.4 });
export const ZONE_CAP = 0.65;
// a Zone's accents never outshine the Style: at most ZONE_REL x the primary's request (but always ZONE_MIN to read)
export const ZONE_REL = 0.85, ZONE_MIN = 0.2;
const IDX = Object.fromEntries(PRIORITY.map((k, i) => [k, i]));
const FL = PRIORITY.map((k) => FLOORS[k]);

// req, out: arrays of 5 (PRIORITY order). out[i] = the granted intensity (<= req[i]). Returns the total granted.
export function allocate(req, budget, out) {
  // the primary Style aura first, whole (its identity must read at every quality)
  out[0] = Math.min(Math.max(0, Math.min(1, req[0] || 0)), budget);
  let floorSum = 0;
  for (let i = 1; i < 5; i++) { const r = Math.max(0, Math.min(1, req[i] || 0)); out[i] = Math.min(r, FL[i]); floorSum += out[i]; }
  const zMax = out[0] > 0 ? Math.max(ZONE_MIN, ZONE_REL * out[0]) : ZONE_CAP;
  if (out[1] > zMax) { floorSum -= out[1] - zMax; out[1] = zMax; }
  // floors that don't fit what the primary left (a low budget): every floor scaled down together
  const room = budget - out[0];
  if (floorSum > room) { const s = room > 0 ? room / floorSum : 0; for (let i = 1; i < 5; i++) out[i] *= s; return budget; }
  let left = room - floorSum;
  for (let i = 1; i < 5 && left > 1e-6; i++) {
    const r = Math.min(Math.max(0, Math.min(1, req[i] || 0)), i === 1 ? zMax : 1), more = Math.min(r - out[i], left);
    if (more > 0) { out[i] += more; left -= more; }
  }
  return budget - left;
}

export function createComposer(core = { Q }) {
  const recs = new Map();
  const mk = () => ({ req: new Float32Array(5), next: new Float32Array(5), grant: new Float32Array(5), share: new Float32Array(5).fill(1), idle: 0 });
  const budgetOf = () => { const q = (core.Q || Q).quality; return BUDGET[q] ?? BUDGET.high; };
  return {
    recs,
    request(p, layer, v) {
      const i = IDX[layer];
      if (!p || i == null || !(v > 0)) return;
      let r = recs.get(p);
      if (!r) recs.set(p, r = mk());
      if (v > r.next[i]) r.next[i] = Math.min(1, v);
    },
    // a share 0..1 of what this layer asked for last frame (1 when there is nothing to share yet)
    grant(p, layer) { const r = recs.get(p), i = IDX[layer]; return r && i != null ? r.share[i] : 1; },
    granted(p, layer) { const r = recs.get(p), i = IDX[layer]; return r && i != null ? r.grant[i] : 0; },
    requested(p, layer) { const r = recs.get(p), i = IDX[layer]; return r && i != null ? r.req[i] : 0; },
    resolve() {
      const B = budgetOf();
      for (const [p, r] of recs) {
        let any = false;
        for (let i = 0; i < 5; i++) { r.req[i] = r.next[i]; r.next[i] = 0; if (r.req[i] > 0) any = true; }
        if (!any) { if (++r.idle > 30) recs.delete(p); r.share.fill(1); r.grant.fill(0); continue; }
        r.idle = 0;
        allocate(r.req, B, r.grant);
        for (let i = 0; i < 5; i++) r.share[i] = r.req[i] > 0 ? r.grant[i] / r.req[i] : 1;
      }
    },
    total(p) { const r = recs.get(p); if (!r) return 0; let s = 0; for (let i = 0; i < 5; i++) s += r.grant[i]; return s; },
    get budget() { return budgetOf(); },
    clear() { recs.clear(); },
  };
}

// ---------------------------------------------------------------- a Zone look as a secondary accent
const cache = new WeakMap();
const sc = (v, k) => (typeof v === 'number' ? v * k : Array.isArray(v) ? v.map((x) => x * k) : v);
function accentClassic(b) {
  if (!b) return b;
  const out = { ...b };
  delete out.outline;                                             // the silhouette rim belongs to the primary aura
  delete out.afterimage;
  if (b.tongues) out.tongues = (Array.isArray(b.tongues) ? b.tongues : [b.tongues]).slice(0, 2).map((t) => ({ ...t, rate: sc(t.rate ?? [4, 14], 0.5), max: sc(t.max ?? [3, 12], 0.4), len: sc(t.len ?? [1, 2], 0.7), front: Math.min(t.front ?? 0.55, 0.35) }));
  if (b.light) out.light = { ...b.light, k: sc(b.light.k ?? [0.2, 0.6], 0.5) };
  if (b.ground) out.ground = b.ground.map((g) => ({ ...g, alpha: sc(g.alpha ?? 1, 0.6) }));
  if (b.trail) out.trail = { ...b.trail, k: sc(b.trail.k ?? [0.3, 1], 0.6) };
  if (b.family) out.family = undefined;                           // families are a Style's identity, not a Zone's
  return out;
}
export function accentProfile(prof) {
  if (!prof || typeof prof !== 'object') return prof;
  if (prof.role === 'zone' && prof.__accent) return prof;
  let a = cache.get(prof);
  if (a) return a;
  a = accentClassic(prof);
  if (prof.base) a.base = accentClassic(prof.base);
  if (prof.trail && prof.comps) a.trail = { ...prof.trail, k: sc(prof.trail.k ?? [0.3, 1], 0.6) };
  a.id = `${prof.id || 'zone'}.accent`;
  a.role = 'zone'; a.zone = true; a.__accent = true;
  cache.set(prof, a);
  return a;
}
export const isZoneRole = (prof) => !!prof && (prof.role === 'zone' || prof.zone === true);
