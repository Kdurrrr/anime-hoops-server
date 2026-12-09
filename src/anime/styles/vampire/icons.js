// VAMPIRE HUD icons: 9x9 pixel art, '.' transparent. Palette: request §14 (rich gold, deep green, dark burgundy, white,
// charcoal). Abstract marks only (the standing art rule: no faces, eyes, fangs, creatures or logo-like shapes):
// fractures, rings, a ball, arrows, a clean pixel road-roller drum.
const PAL = { g: '#e2b23c', y: '#fff0a0', e: '#1f5a3a', r: '#5e1a2a', w: '#f6f2e4', k: '#1c1b1f', p: '#d8f0d8', b: '#e8761c' };

export const ICONS = {
  // a gold afterimage on one side, a sharp fracture, the body and ball landed on the other
  timeSkipDribble: { pal: PAL, px: [
    '.........',
    '.gg...ww.',
    '.gg..yww.',
    'ggg.y.ww.',
    '.gg.y.wwb',
    '.g.y..w.b',
    '.g.y..w..',
    '..y......',
    '.........',
  ] },
  // a thin gold line back to a bright spot (the stored origin)
  goBack: { pal: PAL, px: [
    '.........',
    '..yw.....',
    '.ywwy....',
    '..yw.g...',
    '......g..',
    '.......g.',
    '......gg.',
    '.....ggg.',
    '.........',
  ] },
  // a short gold skip forward and a frozen ring at the landing
  timeSkipDash: { pal: PAL, px: [
    '.........',
    '...ppppp.',
    '..p.....p',
    'gg.p.w.p.',
    'ggggwww..',
    'gg.p.w.p.',
    '..p.....p',
    '...ppppp.',
    '.........',
  ] },
  // a reaching hand-line ending in a crystalline pale fragment
  freeze: { pal: PAL, px: [
    '.........',
    '......p..',
    '.....pwp.',
    '....gpwp.',
    '...g..p..',
    '..g......',
    '.g.......',
    'gg.......',
    '.........',
  ] },
  // a clean road-roller drum from the side: the drum, its axle, a short frame and a shadow under it
  steamRoller: { pal: PAL, px: [
    '..ggggg..',
    '..g...g..',
    '.kkkkkkk.',
    'kwkkkkkwk',
    'kkkgykkkk',
    'kwkkkkkwk',
    '.kkkkkkk.',
    '.........',
    'rrrrrrrrr',
  ] },
  // a clock-like ring broken by fractures, a still centre
  timeStop: { pal: PAL, px: [
    '..ggggg..',
    '.g..w..g.',
    'g...w...g',
    'g...wy..g',
    'gy..ww..g',
    'g.y.....g',
    'g..y....g',
    '.g..y..g.',
    '..ggggg..',
  ] },
};
