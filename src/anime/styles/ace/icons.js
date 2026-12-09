// ACE HUD icons: 9x9 pixel art, '.' transparent. Palette: directive 10 §6.2 (cobalt, electric blue, cyan-white, navy,
// indigo, the pale core). Thin lines, streaks and rings only: no creature, face, eye or logo-like mark.
const PAL = { k: '#EAF7FF', c: '#CCEDFF', b: '#387FFF', o: '#1948D2', n: '#081634', i: '#252063' };

export const ICONS = {
  // the drive: a low ball and a long jagged streak stretching back
  drive: { pal: PAL, px: [
    '.........',
    '.........',
    'o..b.....',
    '.oo.bb.cc',
    'n..o..bkk',
    '.nn.oo.cc',
    'n..n.....',
    '.........',
    '.........',
  ] },
  // the instinct: a thin glint pair, then a curving line closing on a point
  instinct: { pal: PAL, px: [
    '.........',
    'kk..kk...',
    '.........',
    '......c..',
    '.....b.b.',
    '...ob..k.',
    '.no......',
    'n........',
    '.........',
  ] },
  // the fade: two zigzag crosses, then the arc up and away
  fade: { pal: PAL, px: [
    '......ckk',
    '.....b...',
    '....b....',
    '...o.....',
    'b.b......',
    '.b.b.....',
    'b...b....',
    '.o.o.....',
    'n.n......',
  ] },
  // 100% drive: a bending route ribbon ending in a closed double ring
  hundred: { pal: PAL, px: [
    '.....kkk.',
    '....k.c.k',
    '....kc.ck',
    '...b.kkk.',
    '..b......',
    '..o......',
    '...o.....',
    '..o......',
    '.nn......',
  ] },
  // too easy: seven tight zigzags climbing to a leap mark
  tooEasy: { pal: PAL, px: [
    '.......kk',
    '......c..',
    '.....b...',
    'b.b.b....',
    '.b.b.b...',
    'o.o.o....',
    '.o.o.o...',
    'n.n.n....',
    '.........',
  ] },
  // missile: one narrow white-blue streak with a thin cobalt edge
  missile: { pal: PAL, px: [
    '.........',
    '.........',
    '......oo.',
    '...obbbbo',
    'nnobkkkkk',
    '...obbbbo',
    '......oo.',
    '.........',
    '.........',
  ] },
};
