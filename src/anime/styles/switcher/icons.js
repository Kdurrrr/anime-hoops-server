// SWITCHER HUD icons: 9x9 pixel art, '.' transparent. Palette: dark violet, violet-white, red-black, warm crimson, the
// orange of the ball (request 11 §25). Plain marks only (the standing art rule: no creatures, faces, eyes, hands or
// logo-like shapes).
const PAL = { v: '#5B2A9E', g: '#A879FF', w: '#F4EEFF', k: '#2B0A10', c: '#C8323C', o: '#E8873A' };

export const ICONS = {
  // Cursed Dash: a long crimson streak ending in a violet tip
  cursedDash: { pal: PAL, px: [
    '.........',
    '.........',
    'k........',
    'kcc......',
    '.kccccvgw',
    'kcc......',
    'k........',
    '.........',
    '.........',
  ] },
  // Switch: two dots and two crossing arrows between them
  switch: { pal: PAL, px: [
    'ww.....gg',
    'w.v...v.g',
    '...v.v...',
    '....w....',
    '...v.v...',
    'g.v...v.w',
    'gg.....ww',
    '.........',
    '.........',
  ] },
  // Brothers: two parallel lines converging on a ball at the rim
  brothers: { pal: PAL, px: [
    '..wwwww..',
    '....o....',
    '...ooo...',
    '..g...c..',
    '.g.....c.',
    'g.......c',
    'g.......c',
    '.........',
    '.........',
  ] },
  // Imagination: zigzag paths crossing three times, a ball above
  imagination: { pal: PAL, px: [
    '....oo...',
    '....oo...',
    '.........',
    'g...c...g',
    '.c.g.g.c.',
    '..w.w.w..',
    '.g.c.c.g.',
    'c...g...c',
    '.........',
  ] },
};
