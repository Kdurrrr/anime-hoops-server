// JOKER HUD icons: 9x9 pixel art, '.' transparent. Palette: toxic green, violet, black, pale white, a little yellow.
// Smoke, cards, lines and props only (no faces, no grins, no figures, no creatures, no logo-like marks).
const PAL = { g: '#39ff14', l: '#b8ff9a', v: '#bf00ff', p: '#5a1a86', k: '#0c0a10', w: '#f2efe6', y: '#ffd23a', o: '#ff8a1f' };

export const ICONS = {
  // a puff of violet smoke with green flecks, a gap where the body was
  smokeTrick: { pal: PAL, px: [
    '...ppp...',
    '..pvvvp..',
    '.pv...vp.',
    'pv.g...vp',
    'pv.....vp',
    'pv...g.vp',
    '.pv...vp.',
    '..pvvvp..',
    '...ppp...',
  ] },
  // a playing card (pale, violet edge) with a green spiral pulling a dot in
  wildCard: { pal: PAL, px: [
    '.vvvvvv..',
    '.vwwwwv..',
    '.vwggwv..',
    '.vwg.wv..',
    '.vwgg.v.y',
    '.vwwwwv.y',
    '.vvvvvv..',
    '.........',
    '..ggggg..',
  ] },
  // a low zig-zag dribble line ducking under a bar, a burst at the end
  laughBreaker: { pal: PAL, px: [
    'vvvvvv...',
    '.........',
    'g.......l',
    '.g.....l.',
    '..g...l.w',
    '...g.l...',
    '....g...w',
    '.........',
    'kkkkkkkkk',
  ] },
  // two matching bars, one solid and one dotted, a mirror line between them
  trickMirror: { pal: PAL, px: [
    '....w....',
    '.gg.w.g.g',
    '.gg.w....',
    '.gg.w.g.g',
    '.gg.w....',
    '.gg.w.g.g',
    '.gg.w....',
    '.vv.w.v.v',
    '....w....',
  ] },
  // a rubber duck (a prop: yellow body, orange beak), a green arc away from it
  ducky: { pal: PAL, px: [
    '......ggg',
    '.yy....g.',
    'yyyo...g.',
    '.yy...g..',
    'yyyyy.g..',
    'yyyyyy...',
    '.yyyy....',
    '.........',
    'vvvvvvvvv',
  ] },
  // the zone: green and violet sparks round a dark ring
  haha: { pal: PAL, px: [
    'g...v...g',
    '...ppp...',
    '..p...p..',
    'v.p.k.p.v',
    '..p...p..',
    '...ppp...',
    'g...v...g',
    '.........',
    'lllllllll',
  ] },
};
