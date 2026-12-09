// ECLIPSE HUD icons: 9x9 pixel art, '.' transparent. Palette: request §21 (dark indigo, deep violet, pale white,
// silver, black). Curved slashes, a triangle, streaks and plain bars: no faces, figures, swords drawn as objects or
// logo-like marks.
const PAL = { i: '#3a2f8c', v: '#6b3fa8', w: '#eeeaf8', s: '#b9bcd0', g: '#9c86e8', k: '#1a1430' };

export const ICONS = {
  // a rising curved slash over a small rim
  skyKatana: { pal: PAL, px: [
    '.....wwg.',
    '...gwg...',
    '..gw.....',
    '.gw......',
    '.w.......',
    'gv.......',
    'v.....ss.',
    'i......s.',
    '.........',
  ] },
  // a triangle drawn by three thin lit edges, the corners bright
  triSlash: { pal: PAL, px: [
    '....w....',
    '...g.g...',
    '...v.v...',
    '..g...g..',
    '..v...v..',
    '.g.....g.',
    '.v.....v.',
    'wgvgvgvgw',
    '.........',
  ] },
  // a narrow crescent streak with a white inner edge and a dark smear
  bladeDash: { pal: PAL, px: [
    '.........',
    '.......w.',
    '.....gw..',
    'kkiivww..',
    'kkiivww..',
    '.....gw..',
    '.......w.',
    '.........',
    '.........',
  ] },
  // five thin upright bars abreast (the clones), the middle one bright, a release spark above
  spiritShot: { pal: PAL, px: [
    '....w....',
    '...g.g...',
    '.........',
    '.v.vwv.v.',
    '.v.vwv.v.',
    '.v.vwv.v.',
    '.i.iwi.i.',
    '.i.i.i.i.',
    '.........',
  ] },
  // two dark routes converging on a bright contact point
  cloneSteal: { pal: PAL, px: [
    'i.......i',
    '.i.....i.',
    '..v...v..',
    '...v.v...',
    '....w....',
    '...gwg...',
    '....s....',
    '.........',
    '.........',
  ] },
  // the Zone: a thin crescent with a single silver edge
  samurai: { pal: PAL, px: [
    '...vvv...',
    '..v...w..',
    '.v.....w.',
    '.v.......',
    '.v.......',
    '.v.....s.',
    '..v...s..',
    '...iii...',
    '.........',
  ] },
};
