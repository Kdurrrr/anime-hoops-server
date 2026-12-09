// UNCLE SAM HUD icons: 9x9 pixel art, '.' transparent. Palette: red, white, blue, gold, silver. Objects, lines and
// light only (no figures, no faces, no creatures, no flags or logo-like marks).
const PAL = { r: '#d8283a', d: '#8e1324', w: '#f6f6f2', b: '#2a4fd0', n: '#142a6e', g: '#f0c24a', p: '#fff4cc', s: '#b9c2cc', t: '#5b6470', e: '#efe2bd', i: '#6a4a26' };

export const ICONS = {
  // a rolled document: a parchment sheet with ink lines, rolled ends, a gold seal dot
  declaration: { pal: PAL, px: [
    '.........',
    '.ieeeeei.',
    '.eiiiiie.',
    '.eeeeeee.',
    '.eiiiie..',
    '.eeeeeee.',
    '.eiiig...',
    '.ieeeeei.',
    '.........',
  ] },
  // two swept wings of light (red / blue edges, white cores) over a ball path rising to the right
  eagleDrive: { pal: PAL, px: [
    'r.......b',
    'rw.....wb',
    '.rw...wb.',
    '..rwpwb..',
    '....g....',
    '...g.....',
    '..g......',
    '.g.......',
    'g........',
  ] },
  // a short silver launcher tube angled up, a white streak and a gold spark from its mouth
  starShot: { pal: PAL, px: [
    '.......p.',
    '......gwg',
    '.....w.p.',
    '....w....',
    '...ss....',
    '..sst....',
    '.sst.....',
    'tst......',
    '.t.......',
  ] },
  // a level launcher tube, a straight streak with red and blue edges
  cannonPass: { pal: PAL, px: [
    '.........',
    '.........',
    '.....rrrr',
    'sssswwwww',
    'ssttbbbb.',
    'tt.......',
    '.t.......',
    '.........',
    '.........',
  ] },
  // a column of light falling on a ring: white core, red and blue sides, a gold floor ring
  freedom: { pal: PAL, px: [
    '...rwb...',
    '...rwb...',
    '...rwb...',
    '...rpb...',
    '...rpb...',
    '..rpppb..',
    '.g.ppp.g.',
    'g.......g',
    '.ggggggg.',
  ] },
  // three rising bars (red, white, blue) with a gold glint above: the team lifted
  president: { pal: PAL, px: [
    '.......p.',
    '......g.g',
    '.......b.',
    '.....w.b.',
    '.....w.b.',
    '...r.w.b.',
    '...r.w.b.',
    '...r.w.b.',
    '.sssssss.',
  ] },
};
