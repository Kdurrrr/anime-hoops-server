// TATLIS HUD icons: 9x9 pixel art, '.' transparent. Palette: violet, ghost white, crimson, burgundy, near-black
// (request 11 §19). Plain marks and objects only (the standing art rule: no creatures, faces, eyes, skulls or
// logo-like shapes).
const PAL = { v: '#9B5CFF', d: '#2A1048', w: '#E8E4F4', r: '#D0203A', b: '#5A0F24', k: '#08060C' };

export const ICONS = {
  // Phantom Step: a violet arc around a dark post, ending in a bright point
  phantomStep: { pal: PAL, px: [
    '..vvvv...',
    '.v....v..',
    'v..kk..v.',
    'd..kk...w',
    'd..kk...w',
    'd..kk....',
    '.d.kk....',
    '..dkk....',
    '.........',
  ] },
  // Soul Walk: dark footsteps fading into violet
  soulWalk: { pal: PAL, px: [
    '.......vv',
    '.......vv',
    '.....d...',
    '....dd...',
    '...d.....',
    '..kk.....',
    '.kk......',
    'kk.......',
    '.........',
  ] },
  // Soul Catch: a ball inside a tightening violet ring
  soulCatch: { pal: PAL, px: [
    '..vvvvv..',
    '.v.....v.',
    'v..rrr..v',
    'v.rwrrr.v',
    'v.rrrrr.v',
    'v..rrr..v',
    '.v.....v.',
    '..vvvvv..',
    '.........',
  ] },
  // Stare Down: a key cap prompt in a crimson ring
  stareDown: { pal: PAL, px: [
    '..rrrrr..',
    '.r.....r.',
    'r.wwwww.r',
    'r.wkkkw.r',
    'r.wkwkw.r',
    'r.wkkkw.r',
    'r.wwwww.r',
    '.r.....r.',
    '..rrrrr..',
  ] },
  // Death Painting: one crimson brush stroke arcing into a rim
  deathPainting: { pal: PAL, px: [
    '....rrr..',
    '..rr...r.',
    '.r......r',
    'b.......r',
    'b.....www',
    '.......w.',
    '.......w.',
    '.........',
    '.........',
  ] },
  // Scream: rings spreading from a point
  scream: { pal: PAL, px: [
    'v.......v',
    '.v..d..v.',
    '..v...v..',
    '.d.ww..d.',
    '...ww....',
    '.d.....d.',
    '..v...v..',
    '.v..d..v.',
    'v.......v',
  ] },
  // Deadly Distance: a long dark line ending in a rim
  deadlyDistance: { pal: PAL, px: [
    '.........',
    '.........',
    '......www',
    '.....v.w.',
    '...d.....',
    '.d.......',
    'r........',
    'r........',
    '.........',
  ] },
};
