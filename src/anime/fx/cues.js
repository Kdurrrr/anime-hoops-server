// fx/cues.js - fx3 (directive 10, audit s.7.2 / s.11.1 item 8): the per-prefix fx cue registry. A Style's effects are
// keyed on the EVENT / ABILITY PREFIX (its origin Style), not on who wears the Style, so a move borrowed by Copycat or
// stolen by Thief still draws its origin's effects around the borrower, with the right overlay on top:
//
//   own       the wearer is the origin Style                     the handler's effects, as they are
//   borrowed  a Copycat borrow (e.borrowed)                      + Copycat's gold layer (goldLayer, light)
//   stolen    a Thief theft (e.borrowed.acquiredBy 'steal' (core/theft.js), e.stolen, or the wearer is 'thief')
//                                                                + the corrupted overlay (corrupt.js)
//   guest     anyone else (a partner in a linked move)           as they are
//
//   const off = v3.cues.register('ace', (e, cx) => { ... })     one handler per prefix; returns off()
//     e   the bus event as emitted ({ type, t, who, ... }); for 'ability:*' events e.ab.id carries the prefix
//     cx  { type, name ('drive' for 'ace:drive', 'start' for 'ability:start'), ability (true for ability:*),
//           mode, origin, wearer, who, at (a fresh point at who), stage (e.stage),
//           play(acts, at?, who?)       v2.play with the mode's overlay appended (borrowed: gold, stolen: corrupted)
//           impact(name, at?, who?)     the origin profile's impact list (profiles3 / profiles2), overlaid
//           burst(def, at?, o?)         v2.burst at a point, sized by who's D
//           overlay(at?, who?)          the overlay accents alone (nothing for own / guest)
//           v2, v3 }
//   v3.cues.dispatch(e)    what the bus listener calls (tests call it directly)
//   v3.cues.bind(bus, styleOf) -> off     subscribes to every event ('*'); styleOf(p) -> the wearer's Style id
//
// When the origin has NO handler (the volume I and II Styles, whose fx.js only draws for its wearer), a borrowed or
// stolen ability still gets the origin's signature (corrupt.js signatureOf) at ability:start and ability:resolve,
// plus the overlay. An 'own' event with no handler draws nothing here (that Style's own fx.js draws it).
// Presentation only: a handler never writes game state; a throwing handler is caught and reported once.
import { corrupt, overlayActs, signatureOf } from './corrupt.js';
import { goldLayer, profile2 } from './profiles2.js';
import { profile3, PROFILE3_IDS } from './profiles3.js';
import { dOf } from './dscale.js';

const V3IDS = new Set(PROFILE3_IDS);
export function modeOf(e, origin, wearer) {
  const b = e && e.borrowed;
  if (e && (e.stolen || (b && (b.stolen || b.acquiredBy === 'steal' || b.kind === 'stolen' || b.tag === 'steal' || b.tag === 'pillage' || b.by === 'thief')))) return 'stolen';
  if (b && wearer === 'thief') return 'stolen';
  if (b) return wearer === 'thief' ? 'stolen' : 'borrowed';
  if (!wearer || !origin || wearer === origin) return 'own';
  if (wearer === 'copycat') return 'borrowed';
  if (wearer === 'thief') return 'stolen';
  return 'guest';
}

export function createCues({ v2, v3 = null, styleOf = null, report = null } = {}) {
  const reg = new Map();
  let getStyle = styleOf, errs = 0, V3 = v3;
  const stats = { dispatched: 0, handled: 0, fallback: 0, errors: 0 };
  const wrap = (acts, mode) => (mode === 'stolen' ? corrupt(acts, { k: 0.4 }) : mode === 'borrowed' ? goldLayer(acts, { k: 0.25 }) : acts);
  const ptOf = (p, z = 0) => (p && p.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0, speed: p.vel ? Math.hypot(p.vel.x, p.vel.y) : 0 } : null);
  const impactsOf = (origin) => (V3IDS.has(origin) ? profile3(origin).impacts : (profile2(origin) || {}).impacts) || {};
  const seen = new Map();          // fallback dedupe: run id + stage

  function context(e, origin, name, ability) {
    const who = e.who || null, wearer = who && getStyle ? safeStyle(who) : null, mode = modeOf(e, origin, wearer);
    const at = ptOf(who);
    const cx = {
      type: e.type, name, ability, mode, origin, wearer, who, at, stage: e.stage, v2, v3: V3,
      play: (acts, a = at, w = who) => { if (acts && a) v2.play(wrap(acts, mode), a, w); },
      impact: (nm, a = at, w = who) => { const acts = impactsOf(origin)[nm]; if (acts && a) v2.play(wrap(acts, mode), a, w); return !!acts; },
      burst: (def, a = at, o = {}) => (a ? v2.burst(def, a.x, a.y, a.z || 0, { d: dOf(who), ...o }) : 0),
      overlay: (a = at, w = who) => { const acts = overlayActs(mode); if (acts.length && a) v2.play(acts, a, w); },
    };
    return cx;
  }
  function safeStyle(p) { try { const s = getStyle(p); return s && typeof s === 'object' ? s.id ?? null : s ?? null; } catch { return null; } }

  function dispatch(e) {
    if (!e || !e.type) return false;
    stats.dispatched++;
    let prefix, name, ability = false;
    const ty = e.type, i = ty.indexOf(':');
    if (i < 0) return false;
    if (ty.startsWith('ability:') || ty.startsWith('followup:') || ty.startsWith('override:') || ty.startsWith('borrow:')) {
      const id = e.ab && e.ab.id;
      if (!id || id.indexOf('.') < 0) return false;
      prefix = id.slice(0, id.indexOf('.')); name = ty.slice(i + 1); ability = true;
    } else { prefix = ty.slice(0, i); name = ty.slice(i + 1); }
    const origin = e.origin || prefix;
    const h = reg.get(prefix);
    if (h) {
      const cx = context(e, origin, name, ability);
      try { h(e, cx); stats.handled++; } catch (err) { stats.errors++; if (report && errs++ < 3) report(err, `fx3 cue ${ty}`); }
      return true;
    }
    // no handler: a borrowed / stolen ability still shows its origin, once per run and stage
    if (ability && (name === 'start' || name === 'resolve') && e.who) {
      const cx = context(e, origin, name, ability);
      if (cx.mode !== 'borrowed' && cx.mode !== 'stolen') return false;
      const key = `${e.run?.id ?? e.run ?? e.ab.id}:${name}:${e.who.name ?? ''}`;
      if (seen.has(key)) return false;
      seen.set(key, 1); if (seen.size > 64) seen.delete(seen.keys().next().value);
      const sig = signatureOf(origin);
      if (cx.at) {
        if (sig.length) v2.play(sig, cx.at, e.who);
        // Copycat's own fx.js already adds its gold layer to a borrowed ability: only the stolen overlay here
        if (cx.mode === 'stolen') v2.play(overlayActs('stolen'), cx.at, e.who);
      }
      stats.fallback++;
      return true;
    }
    return false;
  }

  return {
    stats, dispatch, modeOf, context,
    register(prefix, fn) { reg.set(prefix, fn); return () => { if (reg.get(prefix) === fn) reg.delete(prefix); }; },
    has: (prefix) => reg.has(prefix),
    get prefixes() { return [...reg.keys()]; },
    setStyleOf(fn) { getStyle = fn; },
    setV3(x) { V3 = x; },
    bind(bus, styleOfFn = null) {
      if (styleOfFn) getStyle = styleOfFn;
      if (!bus || !bus.on) return () => {};
      return bus.on('*', (e) => dispatch(e));
    },
    clear() { reg.clear(); seen.clear(); },
  };
}
