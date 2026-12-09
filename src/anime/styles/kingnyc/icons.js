// KING OF NYC HUD icons: 9x9 pixel art, '.' transparent. Palette: bright orange, royal blue, white, dark navy, a little
// gold. Lines, arcs and objects only (no figures with faces, no creatures, no logo-like marks).
const PAL = { o: '#f58426', h: '#ffc27a', b: '#016bb6', s: '#5fb0ee', n: '#0b1f3a', g: '#d9b44a', w: '#fbfbf7' };

export const ICONS = {
  // a zig-zag of two crossovers (orange, blue) ending in a dash to the side
  redline: { pal: PAL, px: [
    '.........',
    'o...b....',
    '.o.b.b...',
    '..o...b..',
    '.........',
    '...wwhhoo',
    '.........',
    '.n.n.n...',
    '.........',
  ] },
  // a curved ribbon wrapping round a dot (the defender), an arrow out
  counterStep: { pal: PAL, px: [
    '..ooo....',
    '.o...o...',
    'o.....o..',
    'o..n..o..',
    'o.....o..',
    '.b...b...',
    '..bbb.ww.',
    '.......ww',
    '......ww.',
  ] },
  // a thin orange streak into a key frame (a plain square with a bar: the QTE)
  clash: { pal: PAL, px: [
    '....nnnnn',
    '....nwwwn',
    'oohhnw.wn',
    '....nwwwn',
    '....nnnnn',
    '.........',
    'bbbb.....',
    '.........',
    '.........',
  ] },
  // a long orange-blue streak forward
  drive: { pal: PAL, px: [
    '.........',
    '.........',
    'bbs......',
    'oohhhw...',
    'ooohhhwww',
    'oohhhw...',
    'bbs......',
    '.........',
    '.........',
  ] },
  // a high soft arc over a hop mark
  floater: { pal: PAL, px: [
    '...hhh...',
    '..h...h..',
    '.o.....o.',
    '.o.....w.',
    'o......nn',
    'o........',
    'w........',
    'b........',
    'bb.......',
  ] },
  // a band with seven short rays (a crown of rays: an object, not a logo)
  crown: { pal: PAL, px: [
    '....w....',
    '.s..s..s.',
    '..s.s.s..',
    's..sss..s',
    '.sssssss.',
    '.bgbgbgb.',
    '.bbbbbbb.',
    '.........',
    '.........',
  ] },
  // three floor marks, a sharp zig and a long release line up
  clutch: { pal: PAL, px: [
    '........w',
    '.......h.',
    '......o..',
    '.....o...',
    'b...o....',
    '.b.b.....',
    '..b......',
    '.........',
    'g.g.g....',
  ] },
  // the zone: a soft floater arc over two blue floor bands
  liberty: { pal: PAL, px: [
    '..hhhh...',
    '.o....o..',
    'o......o.',
    '.........',
    'sssssssss',
    'bbbbbbbbb',
    '.........',
    'nnnnnnnnn',
    '.........',
  ] },
};
