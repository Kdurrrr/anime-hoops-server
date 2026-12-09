// Parity: the shared machinery of directive 10 (A07 owns this file; docs/anime/styles3-core.md). The planning hold
// (ACE's 100% Drive) and its route. Sources: docs/research/bbz-styles-vol3.md (§ACE, the open-questions table) and
// docs/research/bbz-styles-vol3-parity-seed.md. Format and rules: parity/index.js. Read by play/plan.js.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });

export default {
  // ---------------------------------------------------------------- the planning hold (play.plan)
  'plan.timeout':        e(6, 's', 'estimate', 'bbz-styles-vol3.md: "planning ~4.3 s seen" (IKRLCZYPQKI 7:37-7:47, 3 fps); directive 10 §6.7 (shorter than the 10 s takeover wait)', 'the planning commits by itself after this long; play.plan clamps any value to 9 s (PLAN_MAX_TIMEOUT)'),
  'plan.maxLen':         e(47, 'ft', 'estimate', 'bbz-styles-vol3.md: "route ~ half a court" (IKRLCZYPQKI 7:37-7:47)', 'the longest route; reaching it commits'),
  'plan.grow':           e(11, 'ft/s', 'estimate', 'bbz-styles-vol3.md: half a court in the ~4.3 s of planning seen (47 ft / 4.3 s)', 'the route grows this fast while planning, so a full route takes ~4.3 s'),
  'plan.turnRate':       e(1.8, 'rad', 'estimate', 'bbz-styles-vol3.md: 100% Drive "left/right controls" (wiki); the curves seen at 7:40-7:46', 'rad/s: the route heading turns toward the stick at most this fast (bounded curvature)'),
  'plan.seg':            e(2, 'ft', 'provisional', '', 'a route point every this many feet (the follow() legs and the drawn line)'),
  'plan.inset':          e(1.5, 'ft', 'provisional', '', 'the route is clamped this far inside the court lines'),
  'plan.minLen':         e(6, 'ft', 'provisional', '', 'a release commit needs at least this much route'),
  'plan.commitOnRelease': e(false, 'bool', 'adaptation', 'directive 10 §6.7 (commit on release or timeout)', 'with left/right steering, letting go of the stick goes straight on, so the default commits on length / confirm / timeout only'),
  'plan.followSpeed':    e(45, 'ft/s', 'estimate', 'roonby 2025-06-06: 100% Drive "super-speed movement"; IKRLCZYPQKI 7:46-7:47 (the run is under a second)', 'the route is run at this speed unless the Style gives a speed or a duration'),
};
