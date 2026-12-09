// ALIEN HUD icons: 9x9 pixel art, '.' transparent. Palette: extraterrestrial green, cyan, silver, white, black.
// Lines, arcs, domes and objects only (no figures with faces, no creatures, no logo-like marks).
const PAL = { w: '#f4fff8', g: '#5cff8a', l: '#b8ffcc', c: '#4ee6f0', i: '#c8fbff', s: '#b8c4cc', k: '#06100c', d: '#0d3a26' };

export const ICONS = {
  // a low small dribble: the ball close to the floor, a short arrow, a little stun ring ahead
  dribble: { pal: PAL, px: [
    '.....ccc.',
    '....c...c',
    '.....ccc.',
    '.........',
    '.gg..ll..',
    'gwwg..ll.',
    'gwwg..l..',
    '.gg......',
    'kkkkkkkkk',
  ] },
  // a sideways shift: a streak to the side and the ball hanging loose ahead of it
  shift: { pal: PAL, px: [
    '.........',
    '......gg.',
    '.....gwwg',
    '.....gwwg',
    'ccccc.gg.',
    '.iiiii...',
    'ccccc....',
    '.........',
    'kkkkkkkkk',
  ] },
  // dominance: a heavy bar pushed forward against a block, toward a rim
  dominance: { pal: PAL, px: [
    '......ggg',
    '.......g.',
    '.........',
    'ss.......',
    'sswww....',
    'ssllww...',
    'sswww....',
    'ss.......',
    'kkkkkkkkk',
  ] },
  // the layup: a slow step (dots) then a fast rising arc to a rim
  layup: { pal: PAL, px: [
    '.....ggg.',
    '......g..',
    '....l....',
    '...l.....',
    '..l......',
    '.w.......',
    '.........',
    'c.c......',
    'kkkkkkkkk',
  ] },
  // the hot step: two hop marks and a straight drop into the rim
  hotStep: { pal: PAL, px: [
    '....gggg.',
    '.....gg..',
    '......w..',
    '......w..',
    '...ii.w..',
    '.........',
    'cc.......',
    '.........',
    'kkkkkkkkk',
  ] },
  // the reach: a dome over the floor with a sparse curved line
  reach: { pal: PAL, px: [
    '...ccc...',
    '.cc...cc.',
    'c..ggg..c',
    'c.g...g.c',
    'cg.....gc',
    'c.......c',
    'c...w...c',
    'ddddddddd',
    'kkkkkkkkk',
  ] },
  // the alley: a long leap arc from far, the ball meeting it high, the rim
  alley: { pal: PAL, px: [
    '...lll.gg',
    '..l...wg.',
    '.l.......',
    'l........',
    'l........',
    '.........',
    '.........',
    'c........',
    'kkkkkkkkk',
  ] },
  // the poster: a big straight drop through the rim, the floor cracking under it
  poster: { pal: PAL, px: [
    '.ggggggg.',
    '..g.w.g..',
    '....w....',
    '....w....',
    '....i....',
    '..c.i.c..',
    '.c..c..c.',
    'ccc.c.ccc',
    'kkkkkkkkk',
  ] },
  // the zone: a ring of reach and a long upward line
  zone: { pal: PAL, px: [
    '....w....',
    '....l....',
    '..cclcc..',
    '.c..g..c.',
    'c...g...c',
    '.c..g..c.',
    '..ccgcc..',
    '....g....',
    'kkkkkkkkk',
  ] },
};
