// LUKA HUD icons: 9x9 pixel art, '.' transparent. Palette: request §23 (gold, white, dark charcoal, soft royal blue).
// Abstract marks only (the standing art rule: no faces, eyes, creatures or logo-like shapes): footprints, arrows,
// arcs, a ball, a bounce line, a clock ring.
const PAL = { g: '#e8b84a', h: '#ffe7a8', w: '#f6f4ee', k: '#3a3a42', b: '#4f6fd8', o: '#e07a2a' };

export const ICONS = {
  // a zigzag of footsteps toward a ball
  isolation: { pal: PAL, px: [
    '......oo.',
    '.....oooo',
    '.....oooo',
    '..g...oo.',
    '.g.g.....',
    'g...g.g..',
    '.....g.g.',
    '..w.....g',
    '.www.....',
  ] },
  // two hops back (arcs) from a mark
  stepback: { pal: PAL, px: [
    '.........',
    '.hgg.....',
    'g...g....',
    '.....g...',
    '...hgg.g.',
    '..g...g.w',
    '.g.....ww',
    '.........',
    'kkkkkkkkk',
  ] },
  // a forward streak with trailing echoes
  magicDrive: { pal: PAL, px: [
    '.........',
    '.k..g....',
    'k..g..g..',
    '..g..g..h',
    'kgggggggw',
    '..g..g..h',
    'k..g..g..',
    '.k..g....',
    '.........',
  ] },
  // a high soft arc to a rim
  floater: { pal: PAL, px: [
    '...hhh...',
    '..h...g..',
    '.g.....g.',
    '.g......g',
    'w.......b',
    'w.....bbb',
    '.........',
    '.........',
    '.........',
  ] },
  // an upward cue, then a sideways streak
  sneakPass: { pal: PAL, px: [
    '..h......',
    '.hgh.....',
    '..g......',
    '..g......',
    '..gwwwwww',
    '..g.....w',
    '.........',
    '..k.k.k..',
    '.........',
  ] },
  // a clock ring with slowed echo marks
  illusion: { pal: PAL, px: [
    '..ggggg..',
    '.g.....g.',
    'g...w...g',
    'g...w...g',
    'g...www.g',
    'g.......g',
    '.g.....g.',
    '..ggggg..',
    'k.k.k.k.k',
  ] },
  // a long straight streak
  fullPass: { pal: PAL, px: [
    '.........',
    '.........',
    'k.......w',
    'kgggggggw',
    'khhhhhhhw',
    'kgggggggw',
    'k.......w',
    '.........',
    '.........',
  ] },
  // a V: down to the floor, up again
  bouncePass: { pal: PAL, px: [
    'g.......w',
    '.g.....w.',
    '..g...h..',
    '...g.h...',
    '....w....',
    '...www...',
    '.........',
    'kkkkkkkkk',
    '.........',
  ] },
  // left-right footwork zigzag
  trick: { pal: PAL, px: [
    '.......w.',
    '......ww.',
    '.....g...',
    '..ggg....',
    '.g.......',
    '..ggg....',
    '.....gg..',
    '.......h.',
    'k.k.k.k.k',
  ] },
  // back, then a side step
  angleStepback: { pal: PAL, px: [
    '....w....',
    '....g....',
    '....g....',
    '....g....',
    '....gggh.',
    '.......g.',
    '.......g.',
    '.......w.',
    'kkkkkkkkk',
  ] },
  // a raised ball (the fake) and a side step
  fakeStepback: { pal: PAL, px: [
    '.oo......',
    'oooo.....',
    '.oo......',
    '..h......',
    '..g......',
    '..ggggg..',
    '......g..',
    '......w..',
    'kkkkkkkkk',
  ] },
  // thin predictive paths converging on a point
  vision: { pal: PAL, px: [
    'g.......b',
    '.g.....b.',
    '..g...b..',
    '...hwh...',
    '....w....',
    '...hwh...',
    '..g...b..',
    '.g.....b.',
    'g.......b',
  ] },
};
