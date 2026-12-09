// GOAT HUD icons: 9x9 pixel art, '.' transparent. Palette: golden yellow, royal blue, white, dark navy, a green accent.
// Lines, arcs and objects only (no figures with faces, no creatures, no logo-like marks).
const PAL = { w: '#f8fbff', y: '#f2c230', l: '#fff3b0', b: '#2f63e0', s: '#9cc8ff', n: '#121c3a', g: '#5fe08a' };

export const ICONS = {
  // a crossover: the ball's path from one side to the other, then a burst
  dribble: { pal: PAL, px: [
    '.y.......',
    'y.y......',
    '...y...ww',
    '....y.wbb',
    '...y..wbb',
    '..y....ww',
    '.y.......',
    'y........',
    'nnnn.....',
  ] },
  // two euro steps (offset marks) and a high soft lob to a rim
  skyLob: { pal: PAL, px: [
    '....lll..',
    '...l...l.',
    '..l....yy',
    '.l.......',
    'w........',
    '..y......',
    '.y.......',
    '...y.....',
    'nnnnn....',
  ] },
  // two curved horns over a charge streak (an object: horns, no head)
  charge: { pal: PAL, px: [
    '.yy...yy.',
    'y.......y',
    'y.l...l.y',
    '.yl...ly.',
    '.........',
    'bbbbbww..',
    '.sssss...',
    '.........',
    'nnnnnnnnn',
  ] },
  // a ball on a long arc, and a flat line (lying down) under it
  sleepShot: { pal: PAL, px: [
    '...yyyy..',
    '..y....y.',
    '.y......w',
    'y........',
    '.........',
    '.........',
    'n........',
    'bbbbbbb..',
    'nnnnnnnn.',
  ] },
  // a long low trajectory across the floor ending in a green flash
  green: { pal: PAL, px: [
    '.......g.',
    '......gwg',
    '....yy.g.',
    '..yy.....',
    '.y.......',
    'y........',
    'y........',
    '.........',
    'nnnnnnnnn',
  ] },
  // a crescent (light, not a face) over a star field
  moon: { pal: PAL, px: [
    '..lll....',
    '.l..w..w.',
    'l........',
    'l.....w..',
    'l........',
    '.l...w...',
    '..lll....',
    '.......s.',
    'nnnnnnnnn',
  ] },
  // Zone CHEF: three rising sparks over a short rim line
  chef: { pal: PAL, px: [
    '.y...y...',
    '..l.l..y.',
    '...w..l..',
    '..l.w....',
    '.y...l...',
    '.........',
    '..bbbbb..',
    '...sss...',
    '..nnnnn..',
  ] },
};
