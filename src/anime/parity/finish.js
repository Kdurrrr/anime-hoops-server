// Parity: layups, dunks and alley-oops (A5 owns this file; directive §16-18). Seeded 2026-12-04 from docs/research/bbz-parity-seed.md
// and bbz-gameplay.md, each entry keeping the research's evidence tag; 'provisional' only where the research gives
// nothing. estimate / unknown / provisional are not B:Z values (parity/index.js isProvisional). Format and rules:
// parity/index.js. Units: 'court' = fraction of the 94 ft court length; one body width is about 2 ft.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

export default {
  // Space with the ball: layup inside the small restricted arc, dunk from outside it out to dunk.maxD, a normal jump
  // beyond (contracts.js spaceKind)
  'layup.maxD':     e(4, 'ft', 'estimate', 'YlSS 2:29 caption (inside the restricted arc = layup); 4 ft arc', 'from the rim'),
  'dunk.maxD':      e(14, 'ft', 'estimate', 'YlSS 2:24 caption, takeoff 2:25.6 (mid-paint, 8-12 ft); rbxscoop: far = normal jump', 'from the rim'),
  // the dunk: gather (grounded, steering at the rim), rise (airborne, scripted to the rim spot, apex at its end),
  // finish (hanging at the rim). The score is the rim frame - the start of finish - and only if the ball is still in
  // the hands then (a block earlier in that substep wins: resolve slot 'block' runs before 'finish').
  'dunk.gather':    prov(0.15, 's'),
  'dunk.rise':      prov(0.45, 's', 'takeoff to the rim frame (0.35 made a 14 ft dunk a 36 ft/s leap)'),
  'dunk.finish':    prov(0.15, 's', 'hanging at the rim after the slam'),
  'dunk.spot':      prov(1.5, 'ft', 'the dunker\'s body at the rim frame: this far from the rim centre, on his side'),
  'dunk.drop':      prov(12, 'ft/s', 'the ball is slammed down through the ring at this speed'),
  'dunk.protect':   e('dribbleFrames', 'enum', 'community', 'fandom glossary snippet (weak): "dunking without lag" listed under dribble frames', "a steal into a dunk ankle-breaks the stealer ('dribbleFrames' | 'iframes' | 'none')"),
  'dunk.blockable': e({ gather: true, rise: true, finish: true }, 'table', 'community', 'n6XQ 0:21; basketball-zero.wiki (dunks blocked from the front)', 'phases in which the held ball is blockable (A4 applies front / side / rear)'),
  // the layup: gather, rise (to the layup spot, apex at its end), release a short arc at the rim, follow (landing)
  'layup.gather':   prov(0.15, 's'),
  'layup.rise':     prov(0.3, 's'),
  'layup.follow':   prov(0.3, 's'),
  'layup.reach':    prov(2, 'ft', 'the release spot: this far from the rim centre, on the layup side'),
  'layup.relZ':     prov(9, 'ft', 'ball height above the feet at the layup release (arm up)'),
  'layup.flight':   prov(0.45, 's', 'release to the rim'),
  'oop.universal':  e(false, 'bool', 'community', 'bbz-gameplay §13: alley-oops are style moves; in 1v1 they become layups'),
};
