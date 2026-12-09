// CHROLLO HUD icons: 9x9 pixel art, '.' transparent. Palette: crimson, deep burgundy, dark violet, white-red, black
// (request 11 §19). Plain marks and objects only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { r: '#E0203C', b: '#6A0F24', v: '#5A2A86', w: '#FFE6EA', k: '#0C0610', o: '#E8873A' };

export const ICONS = {
  // Creator's Dribble: a ball, a streak forward, a sharp turn sideways
  creatorsDribble: { pal: PAL, px: [
    '.........',
    '....rrw..',
    '....r....',
    '....r....',
    '....r....',
    '.oo.r....',
    'owwor....',
    'oooob....',
    '.oo......',
  ] },
  // Creator's Cut: a thin ribbon from a small marker
  creatorsCut: { pal: PAL, px: [
    '.........',
    '......rw.',
    '.....r...',
    '....r....',
    '...b.....',
    '..b......',
    '.........',
    'v.v......',
    '.v.......',
  ] },
  // Cut Back: a filament from the end back to the marker
  cutBack: { pal: PAL, px: [
    '.........',
    '.......k.',
    '......r..',
    '.....r...',
    '....r....',
    '...r.....',
    '.wr......',
    'wrw......',
    '.w.......',
  ] },
  // Creator Cloak: a dark orb with a crimson edge
  creatorCloak: { pal: PAL, px: [
    '.........',
    '...rrr...',
    '..rkkkr..',
    '.rkkbkkr.',
    '.rkbvbkr.',
    '.rkkbkkr.',
    '..rkkkr..',
    '...rrr...',
    '.........',
  ] },
  // Snatchback: a sharp streak back, an arrow head
  snatchback: { pal: PAL, px: [
    '.........',
    '.........',
    '..w......',
    '.wr......',
    'wrrrrrbb.',
    '.wr......',
    '..w......',
    '.........',
    '.........',
  ] },
  // Delayed Floater: a ball at the top of a short soft arc, a dot pause
  delayedFloater: { pal: PAL, px: [
    '.....oo..',
    '....owwo.',
    '....oooo.',
    '.....oo..',
    '...r.....',
    '..r......',
    '.r.......',
    '.r.w.w.w.',
    'k........',
  ] },
  // Creator Intercept: a thin targeting line crossing a pass path
  creatorIntercept: { pal: PAL, px: [
    '.........',
    'v.v.v.v.v',
    '.........',
    '....r....',
    '....r....',
    '..rrwrr..',
    '....r....',
    '....r....',
    '.........',
  ] },
  // Time Erasure: a slowed clock-like ring with a still hand (a plain ring and a line)
  timeErasure: { pal: PAL, px: [
    '...vvv...',
    '..v...v..',
    '.v..w..v.',
    '.v..w..v.',
    '.v..wrrv.',
    '.v.....v.',
    '..v...v..',
    '...vvv...',
    '.........',
  ] },
  // Time Skip: three dots stepping, crimson
  timeSkip: { pal: PAL, px: [
    '.........',
    '.......ww',
    '......rww',
    '....r....',
    '...ww....',
    '..rww....',
    'r........',
    'w........',
    '.........',
  ] },
  // Creator Counter: a thin outline broken by a reversal flash
  creatorCounter: { pal: PAL, px: [
    '..rrrrr..',
    '.r.....r.',
    'r...w...r',
    'r..www..r',
    'r...w...r',
    'r.......r',
    '.r.....r.',
    '..r...r..',
    '...rrr...',
  ] },
  // Creator's Secret: an open book (two plain pages)
  creatorsSecret: { pal: PAL, px: [
    '.........',
    '.........',
    'bwww.wwwb',
    'bwkw.wkwb',
    'bwww.wwwb',
    'bwkw.wkwb',
    'bwwwrwwwb',
    'bbbbrbbbb',
    '.........',
  ] },
};
