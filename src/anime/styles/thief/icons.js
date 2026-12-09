// THIEF HUD icons: 9x9 pixel art, '.' transparent. Palette: directive 10 §9.2 (near-black, violet, crimson, burgundy,
// pale). Abstract marks only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { k: '#100e16', v: '#7530a8', e: '#b98ad8', c: '#8b1748', b: '#4e1029', w: '#f2dfea' };

export const ICONS = {
  // a torn fragment pulled inward: shards converging on a pale core
  pillage: { pal: PAL, px: [
    'c.......c',
    '.e.....e.',
    '..v...v..',
    '...ewe...',
    '.vvwwwvv.',
    '...ewe...',
    '..v...v..',
    '.e.....e.',
    'c.......c',
  ] },
  // a shoulder wedge driving forward, speed slivers behind
  rough: { pal: PAL, px: [
    '.........',
    'b...vv...',
    '.b..vvv..',
    'b..vvvvv.',
    '.b.vvvvwe',
    'b..vvvvv.',
    '.b..vvv..',
    'b...vv...',
    '.........',
  ] },
  // two rough zigzag bounces going forward
  dribble: { pal: PAL, px: [
    '......ww.',
    '.....e.ew',
    '....v..e.',
    '...v.....',
    '..c...ww.',
    '.v...e..w',
    'v...v..e.',
    '.c.v.....',
    '..c......',
  ] },
  // a ring broken by a line passing through it (spin, then under)
  drive: { pal: PAL, px: [
    '..vvvv...',
    '.v....v..',
    'v......v.',
    'v..wwwwwe',
    'v......v.',
    '.v....v..',
    '..vv.v...',
    '.........',
    '.cccccc..',
  ] },
  // many fragments of other colours converging
  totalTheft: { pal: PAL, px: [
    'e...c...e',
    '.v..b..v.',
    '..v.v.v..',
    'cb.vwv.bc',
    '..vwwwv..',
    'cb.vwv.bc',
    '..v.v.v..',
    '.v..b..v.',
    'e...c...e',
  ] },
  // a thin violet streak landing beside a pale ball mark
  itsMine: { pal: PAL, px: [
    'v........',
    '.v.......',
    '..v......',
    '...e..ww.',
    '....ewwww',
    '......ww.',
    '...ccc...',
    '..c...c..',
    '.........',
  ] },
};
