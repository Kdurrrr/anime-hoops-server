// PERFECTION HUD icons: 9x9 pixel art, '.' transparent. Palette: lime, emerald, gold, white core, magenta (request 11
// §18 and the observed Awakening light). Plain marks and objects only (the standing art rule: no creatures, faces,
// eyes or logo-like shapes).
const PAL = { g: '#9BFF3C', d: '#0F6B3A', y: '#FFD23C', w: '#FBFFF0', m: '#FF4FC8', k: '#0A0F0A' };

export const ICONS = {
  // Perfect Dribble: a low ball and a short lime ribbon
  perfectDribble: { pal: PAL, px: [
    '.........',
    '.........',
    '.........',
    'gggg.....',
    '.dddgg...',
    '......yy.',
    '.....ywwy',
    '.....yyyy',
    'kkkkkkkkk',
  ] },
  // Perfect Move: two stacked chevrons (a second dash)
  perfectMove: { pal: PAL, px: [
    '.g...g...',
    '..g...g..',
    '...g...g.',
    '....w...w',
    '...g...g.',
    '..g...g..',
    '.g...g...',
    '.........',
    'ddddddddd',
  ] },
  // Perfect Slam: a ball driven down into a cracked floor
  perfectSlam: { pal: PAL, px: [
    '...yyy...',
    '..ywwwy..',
    '..yyyyy..',
    '...ggg...',
    '....g....',
    '.g..g..g.',
    'wgggwgggw',
    'k.k.k.k.k',
    '.k..k..k.',
  ] },
  // The Perfect Shot: a narrow trail rising to a bright point
  perfectShot: { pal: PAL, px: [
    '.......ww',
    '......wyw',
    '.....g.w.',
    '....g....',
    '...g.....',
    '..d......',
    '.d.......',
    'd........',
    '.........',
  ] },
  // Instant Grab: filaments pulling a ball into an open hand
  instantGrab: { pal: PAL, px: [
    'yy.......',
    'yy.g.....',
    '...g.g...',
    '.....g.g.',
    '..g....gw',
    '...g...ww',
    '.....g.ww',
    '.......w.',
    '.........',
  ] },
  // Perfect Defense: an angular flash in front of a wall bar
  perfectDefense: { pal: PAL, px: [
    'w...g...w',
    '.w..g..w.',
    '..w.g.w..',
    '...www...',
    'gggwwwggg',
    '...www...',
    '..d...d..',
    '.d.....d.',
    'kkkkkkkkk',
  ] },
  // Unwilling Run: two parallel trails, one lime, one magenta
  unwillingRun: { pal: PAL, px: [
    '.........',
    'ggggggw..',
    '.........',
    '...k.k...',
    '..k...k..',
    '.........',
    'mmmmmmw..',
    '.........',
    '.........',
  ] },
  // Unwilling Assist: a bright line ending in a ball
  unwillingAssist: { pal: PAL, px: [
    '.........',
    '.........',
    'm.....yy.',
    '.ggggywwy',
    '.....yyy.',
    '.........',
    '.........',
    '.........',
    '.........',
  ] },
  // Perfect Self Alley: a ball high over a rim, an arrow up
  selfAlley: { pal: PAL, px: [
    '...yyy...',
    '...ywy...',
    '....g....',
    '....g....',
    'ww.ggg.ww',
    'wwwwwwwww',
    '.k.....k.',
    '..k...k..',
    '...kkk...',
  ] },
};
