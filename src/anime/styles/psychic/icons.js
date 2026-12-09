// PSYCHIC HUD icons: 9x9 pixel art, '.' transparent. Palette: pink-magenta, electric violet, pale cyan, white, deep
// purple (request 11 §24). Plain marks and objects only (the standing art rule: no creatures, faces, eyes or logo-like
// shapes).
const PAL = { m: '#FF4FD8', v: '#9A5CFF', c: '#9FF4FF', w: '#FFF4FD', d: '#3A1466', o: '#E8873A' };

export const ICONS = {
  // Ordinary Shot: a ball at the top of a very high dotted arc
  ordinaryShot: { pal: PAL, px: [
    '...oo....',
    '..owwo...',
    '..oooo.m.',
    '.m.oo...m',
    'm.......v',
    'm........',
    'v........',
    'v........',
    'd........',
  ] },
  // Teleport: a compressing ring, a thin streak, a bright ring
  teleport: { pal: PAL, px: [
    '.........',
    '.vv...mm.',
    'v..v.m..m',
    'v..dccw.m',
    'v..v.m..m',
    '.vv...mm.',
    '.........',
    '.........',
    '.........',
  ] },
  // Teleport Pass: a ball inside rings on one side, the matching rings on the other
  teleportPass: { pal: PAL, px: [
    '.........',
    '.mmm..vvv',
    'm.o.m.v.v',
    'mooom.v.v',
    'm.o.m.v.v',
    '.mmm..vvv',
    '..c...c..',
    '...ccc...',
    '.........',
  ] },
  // Confusion: two arrows turned against each other in a ring
  confusion: { pal: PAL, px: [
    '..vvvvv..',
    '.v.....v.',
    'v.m...c.v',
    'vmmm.ccc.',
    'v.m...c.v',
    'v.m...c.v',
    '.v.....v.',
    '..vvvvv..',
    '.........',
  ] },
  // Psychic Blitz: a low magenta streak with sparks thrown up off it
  blitz: { pal: PAL, px: [
    '.....w...',
    '...c...w.',
    '......c..',
    '..w.c....',
    '.........',
    'dvvmmmmww',
    'dvvmmmmww',
    '.........',
    '.........',
  ] },
  // Self Pass: a ball thrown along a curve into a bright ring ahead
  selfPass: { pal: PAL, px: [
    '.........',
    '...mmm...',
    '..m...m..',
    '.m.....w.',
    'oo....www',
    'oo.....w.',
    '.........',
    'ddd......',
    '.........',
  ] },
  // True Power: lines drawn inward to a white-hot point
  truePower: { pal: PAL, px: [
    'v...m...v',
    '.v..m..v.',
    '..v.m.v..',
    '...cwc...',
    'mmmwwwmmm',
    '...cwc...',
    '..v.m.v..',
    '.v..m..v.',
    'v...m...v',
  ] },
};
