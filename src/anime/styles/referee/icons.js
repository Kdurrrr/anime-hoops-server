// REFEREE HUD icons: 9x9 pixel art, '.' transparent. Palette: black, white, silver, yellow-gold, a little red. Lines,
// arcs and objects only (no figures with faces, no creatures, no logo-like marks).
const PAL = { w: '#f4f4f0', k: '#0d0d10', s: '#aeb4bb', t: '#5d636b', g: '#e8c25a', p: '#fff3c4', r: '#e2353a', b: '#7a1f24', e: '#f3ead2' };

export const ICONS = {
  // a closed book seen at an angle (cover, page edge) under a rising streak
  bookDunk: { pal: PAL, px: [
    '......p..',
    '.....g...',
    '....w....',
    '...w.....',
    '.........',
    '.bbbbbbb.',
    '.beeeeeb.',
    '.bbbbbbbk',
    '..kkkkkk.',
  ] },
  // the sphere: a thin white circle with two latitude lines and a red mark
  foul: { pal: PAL, px: [
    '..wwwww..',
    '.w.....w.',
    'w.sssss.w',
    'w.......w',
    'w.sssss.w',
    'w...r...w',
    '.w.....w.',
    '..wwwww..',
    '.........',
  ] },
  // a bench: a plank on two legs, a gold dash out of it
  bench: { pal: PAL, px: [
    '.........',
    '......gp.',
    '.....g...',
    '.........',
    'sssssss..',
    'tttttttt.',
    '.k....k..',
    '.k....k..',
    '.........',
  ] },
  // two dots passed on a zig-zag route to a high point (the rim)
  youLadiesAlright: { pal: PAL, px: [
    '.......ww',
    '......p.w',
    '.k...g...',
    '..g.g....',
    '...g...k.',
    '..g......',
    '.g.......',
    'w........',
    '.........',
  ] },
  // three floor marks rising in brightness, then a thin release line
  threeStepShot: { pal: PAL, px: [
    '........w',
    '.......p.',
    '......g..',
    '.....g...',
    '.........',
    '.........',
    '.........',
    't..s..w..',
    't..s..w..',
  ] },
  // the zone: a T made of two bars (the technical signal) with a red accent
  technical: { pal: PAL, px: [
    '.........',
    'wwwwwwwww',
    'wwwwwwwww',
    '....w....',
    '....w....',
    '....w....',
    '....w....',
    '...rrr...',
    '.........',
  ] },
};
