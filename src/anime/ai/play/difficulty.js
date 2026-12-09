// The Basketball: Zero brain's difficulty (A9; directive 07 §28.3; docs/anime/play-ai.md §5). Decision quality only:
// reaction time, premature steals, fake susceptibility, ability use, positioning. The values live in parity/ai.js
// (with their evidence tags); this module registers them and reads one level.
//
//   levelOf('easy' | 'normal' | 'hard' | 0..1 | { base: 'hard', ...overrides }) -> { name, react, reactSpread, think, stealRush,
//            protRespect, fakeBite, fakeAfter, fadeRead, laneRead, posErr, gap, anticipate, conserve, abilityEff,
//            passVision, shotSel, createSpace, reqPass, freeRead, hog }
//   LEVELS                  the per-difficulty keys read from parity
//   MP_LEVELS               the per-difficulty keys for playing with humans (directive 09 §31; docs/anime/ai-control.md),
//                           kept here (adaptation: no B:Z source - they shape how an AI team-mate answers a person)
import aiParity from '../../parity/ai.js';
import { define, has, P } from '../../parity/index.js';

if (!has('ai.react')) define('ai', aiParity);

export const LEVELS = Object.freeze(['react', 'reactSpread', 'think', 'stealRush', 'protRespect', 'fakeBite', 'fakeAfter', 'fadeRead', 'laneRead', 'posErr', 'gap', 'anticipate', 'conserve', 'abilityEff', 'passVision', 'shotSel', 'createSpace']);
const NAMES = ['easy', 'normal', 'hard'];
// (adaptation, directive 09 §31) reqPass: the chance an AI handler answers a human team-mate's call for the ball (E
// without it) when the pass is on - one roll per call; freeRead: the chance an AI defender reads a free pass (thrown to a
// spot, no receiver) and steps into its line, once per pass; hog: the chance per second an AI handler who has held the
// ball past HOG_T s gives it to an open human team-mate who didn't ask
export const MP_LEVELS = Object.freeze({
  reqPass: { easy: 0.5, normal: 0.75, hard: 0.9 },
  freeRead: { easy: 0.35, normal: 0.6, hard: 0.85 },
  hog: { easy: 0.15, normal: 0.3, hard: 0.45 },
});

export function levelOf(d = 'normal') {
  const out = { name: typeof d === 'string' ? d : typeof d === 'number' ? `k${d}` : `custom(${d?.base || 'normal'})` };
  const base = d && typeof d === 'object' ? d.base || 'normal' : d;
  for (const k of LEVELS) {
    const t = P(`ai.${k}`);
    if (typeof base === 'number') {
      const u = Math.max(0, Math.min(1, base)), [a, b, f] = u < 0.5 ? [t.easy, t.normal, u / 0.5] : [t.normal, t.hard, (u - 0.5) / 0.5];
      out[k] = a + (b - a) * f;
    } else out[k] = t[NAMES.includes(base) ? base : 'normal'];
  }
  for (const [k, t] of Object.entries(MP_LEVELS)) {
    if (typeof base === 'number') {
      const u = Math.max(0, Math.min(1, base)), [a, b, f] = u < 0.5 ? [t.easy, t.normal, u / 0.5] : [t.normal, t.hard, (u - 0.5) / 0.5];
      out[k] = a + (b - a) * f;
    } else out[k] = t[NAMES.includes(base) ? base : 'normal'];
  }
  if (d && typeof d === 'object') { const { base: _b, ...o } = d; Object.assign(out, o); }
  return out;
}
