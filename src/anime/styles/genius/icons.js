// GENIUS HUD icons: 9x9 pixel art, '.' transparent. Palette: request §22 (neon green, dark green, white, black, cyan).
// Lines, brackets, grids and arrows: no faces, figures, eyes or logo-like marks (a target is four corner brackets
// with nothing in the middle).
const PAL = { n: '#39ff7a', d: '#0e5a2e', w: '#f2fff6', c: '#5cf2ff', m: '#1fb45a', k: '#04140a' };

export const ICONS = {
  // a straight charged line ending in an arrowhead, the tail fanning (the charge)
  targetPass: { pal: PAL, px: [
    '.........',
    '......n..',
    'm.....wn.',
    '.mmnnnwww',
    'dddmnnww.',
    '.mmnnnwww',
    'm.....wn.',
    '......n..',
    '.........',
  ] },
  // four corner brackets (a lock-on), a thin tie line from below-left
  lockdownTarget: { pal: PAL, px: [
    'nn.....nn',
    'n.......n',
    '.........',
    '.........',
    '.........',
    '.........',
    'n.......n',
    'nn..c..nn',
    '...c.....',
  ] },
  // a low path that dips under a bar (the man) and comes up the far side
  slowIq: { pal: PAL, px: [
    '....d....',
    '....d....',
    '....d....',
    '....d....',
    '....d....',
    'w...d...n',
    '.m..d..n.',
    '..mnnnn..',
    '.........',
  ] },
  // a thin hexagon, the edges lit
  screen: { pal: PAL, px: [
    '..nnnnn..',
    '.n.....n.',
    'n.......n',
    'n...m...n',
    'n..m.m..n',
    'n.......n',
    'n.......n',
    '.n.....n.',
    '..nnnnn..',
  ] },
  // a floor grid crossed by a bar (abilities off)
  disable: { pal: PAL, px: [
    'm.m.m.m.w',
    '.......w.',
    'm.m.m.w.m',
    '.....w...',
    'm.m.w.m.m',
    '...w.....',
    'm.w.m.m.m',
    '.w.......',
    'w.m.m.m.m',
  ] },
  // three thin fan lines, one lit white (the chosen path) bending back toward the bottom
  decline: { pal: PAL, px: [
    'd...m...d',
    '.d..m..d.',
    '..d.m.d..',
    '...dmd...',
    '....w....',
    '...w.....',
    '..w......',
    '.wn......',
    'wn.......',
  ] },
  // the Zone: a small grid square, a bright corner
  control: { pal: PAL, px: [
    'wnnnnnnn.',
    'n..m..m..',
    'n..m..m..',
    'nmmmmmmm.',
    'n..m..m..',
    'n..m..m..',
    'nmmmmmmm.',
    'n..m..m..',
    '.........',
  ] },
};
