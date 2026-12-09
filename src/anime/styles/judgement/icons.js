// JUDGEMENT HUD icons: 9x9 pixel art, '.' transparent. Palette: request §18 (dark brown, warm gold, black, white, deep
// violet, amber). Plain objects and abstract marks only (the standing art rule: no faces, eyes, creatures or logo-like
// shapes): a gavel as a plain block on a handle, brackets, a floor ring, a vertical bolt, two balance bars.
const PAL = { g: '#f2c14e', m: '#c8962e', a: '#ffb347', w: '#fff6e0', b: '#4a2e1a', v: '#3b2457', k: '#2a1d14' };

export const ICONS = {
  // a ball low between two short floor strokes, a gold flash beside it
  judgementDribble: { pal: PAL, px: [
    '.........',
    '......a..',
    '.....awa.',
    '......a..',
    '..mm.....',
    '.mggm....',
    '.mggm....',
    '..mm.....',
    'kkkkkkkkk',
  ] },
  // two short side strokes, then a long gold streak forward
  judgementDrive: { pal: PAL, px: [
    '.........',
    'a.a......',
    '.........',
    'mmmmmmgg.',
    'bbbbbbbgw',
    'mmmmmmgg.',
    '.........',
    'a.a......',
    '.........',
  ] },
  // thin gold targeting brackets closing on a dark point
  judgementSwap: { pal: PAL, px: [
    'gg.....gg',
    'g.......g',
    '.........',
    '....a....',
    '...aka...',
    '....a....',
    '.........',
    'g.......g',
    'gg.....gg',
  ] },
  // a gavel (a block on a handle) striking a ball up and away
  gavelStrike: { pal: PAL, px: [
    '......a.a',
    '.......w.',
    'mmmm..a.a',
    'mggm.....',
    'mmmm.....',
    '..b......',
    '..b......',
    '..b......',
    '.........',
  ] },
  // the gavel head down on a cracked floor line
  gavelSlam: { pal: PAL, px: [
    '....b....',
    '....b....',
    '....b....',
    '..mmmmm..',
    '..mgggm..',
    '..mmmmm..',
    'a.......a',
    'kkk.k.kkk',
    '...k.k...',
  ] },
  // a thin vertical bolt down into a wide gold ring
  thunderCall: { pal: PAL, px: [
    '....w....',
    '...g.....',
    '....g....',
    '...a.....',
    '....g....',
    '.mmmgmmm.',
    'm...w...m',
    '.mmmmmmm.',
    '.........',
  ] },
  // two balance bars on a post (the vote): one tipped
  guilty: { pal: PAL, px: [
    '....w....',
    'gg..m....',
    '..ggm....',
    '....mgg..',
    'a...m..gg',
    '....m...a',
    '....m....',
    '..bbbbb..',
    '.........',
  ] },
  // the Zone: a slow ring with a gold point at its top
  justice: { pal: PAL, px: [
    '....g....',
    '..m.w.m..',
    '.m.....m.',
    'm.......m',
    'm...a...m',
    'm.......m',
    '.m.....m.',
    '..mmmmm..',
    '.........',
  ] },
};
