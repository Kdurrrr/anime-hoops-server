// KING HUD icons: 9x9 pixel art, '.' transparent. Palette: royal gold, dark purple, white, black, amber.
// Lines, arcs and objects only (no figures with faces, no creatures, no logo-like marks).
const PAL = { g: '#e0b02c', a: '#ff9f1a', l: '#fff1b8', p: '#4a1f6e', v: '#7d3fb0', w: '#fbf8ef', k: '#120d18' };

export const ICONS = {
  // a short purple dash one way (the look), a long gold streak the other way (the pass)
  noLook: { pal: PAL, px: [
    '.........',
    'pv.......',
    '.pv......',
    '..v......',
    '...wllgga',
    '...v.....',
    '..pv.....',
    '.p.......',
    '.........',
  ] },
  // a body falling backward: a tilted bar, a skid line and a gold contact burst
  flop: { pal: PAL, px: [
    '......a..',
    '.....ala.',
    '......a..',
    '..vv.....',
    '...vv....',
    '....vv...',
    '.....vv..',
    'ggg...p..',
    '.kkkkkkkk',
  ] },
  // a ball tossed up in an arc over a rim bar, a rising streak to catch it
  selfAlley: { pal: PAL, px: [
    '...gg....',
    '..g..a...',
    '.g....a..',
    'w......a.',
    'w..kkkkk.',
    'w....w...',
    'l........',
    'g........',
    'g........',
  ] },
  // a ball popping between two marks, a thick gold run line across
  turnover: { pal: PAL, px: [
    '..l......',
    '.lal.....',
    '..l......',
    'p...p....',
    '.........',
    'vvvgggga.',
    'vvgggggaa',
    'vvvgggga.',
    '.........',
  ] },
  // a tall gold-white vertical streak ending in a hand-flat bar, a purple wave below
  kingsBlock: { pal: PAL, px: [
    'wwwwwww..',
    '..lgl....',
    '...g.....',
    '...g.....',
    '...a.....',
    '...a.....',
    '...g.....',
    '.vvvvv...',
    'p.....p..',
  ] },
  // three upward gold spikes over a purple bar: an energy crest (light, not a crown logo)
  majestic: { pal: PAL, px: [
    '.l..l..l.',
    '.g..g..g.',
    '.g.ag.ag.',
    'ga.ga.ga.',
    'ggggggggg',
    'vvvvvvvvv',
    'ppppppppp',
    '.........',
    '.........',
  ] },
};
