// DEALER HUD icons: 9x9 pixel art, '.' transparent. Palette: request §20 (magenta, pale pink, purple, white, black,
// gold card accents). Cards are plain rectangles; elastic is a curved line; no faces, creatures or logo-like suits.
const PAL = { m: '#e0408a', p: '#f7b6d2', u: '#6a2c8c', w: '#fff4fa', g: '#e8c25a', k: '#2a1424' };

export const ICONS = {
  // a short forward tick, then a long arrow back (the pull)
  falseDeal: { pal: PAL, px: [
    '.........',
    '......p..',
    '.......p.',
    '..m......',
    '.mmmmmmm.',
    '..m......',
    '.........',
    '.........',
    '.........',
  ] },
  // a tall arc over a small rim
  highStakes: { pal: PAL, px: [
    '...ppp...',
    '..p...p..',
    '.p.....w.',
    '.p.....m.',
    'p........',
    'p......gg',
    'p........',
    'w........',
    '.........',
  ] },
  // a thin streak going one way, a mark pointing the other
  noLookDeal: { pal: PAL, px: [
    '.........',
    '.u.......',
    'uu.......',
    '.u.......',
    '....pppww',
    '.........',
    '.........',
    '.........',
    '.........',
  ] },
  // one card (a plain rectangle, a magenta edge, a gold corner) with a short trail
  deckBreak: { pal: PAL, px: [
    '.........',
    '....mmmm.',
    '....mwwm.',
    '.pp.mwwm.',
    '....mwwm.',
    '.pp.mwgm.',
    '....mmmm.',
    '.........',
    '.........',
  ] },
  // a narrow smear and a small card fragment ahead of it
  blinkDeal: { pal: PAL, px: [
    '.........',
    '.........',
    '......ww.',
    'uuppmm.w.',
    'uuppmmww.',
    '.........',
    '......g..',
    '.........',
    '.........',
  ] },
  // a curved elastic line from a hand point to a ball point
  finalCut: { pal: PAL, px: [
    '......mm.',
    '.....m.wm',
    '....p..mm',
    '...p.....',
    '..p......',
    '.p.......',
    'p........',
    'w........',
    '.........',
  ] },
  // three cards in a fan
  cardFlick: { pal: PAL, px: [
    '.........',
    '.mm.mm.mm',
    '.ww.ww.ww',
    '.ww.ww.ww',
    '.wg.wg.wg',
    '.mm.mm.mm',
    '.........',
    '..p.p.p..',
    '.........',
  ] },
  // the Zone: a face-down card with a gold border and a pale centre
  wildcard: { pal: PAL, px: [
    '..ggggg..',
    '..gmmmg..',
    '..gmpmg..',
    '..gpwpg..',
    '..gmpmg..',
    '..gmmmg..',
    '..ggggg..',
    '.........',
    '.........',
  ] },
};
