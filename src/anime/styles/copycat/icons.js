// COPYCAT HUD icons: 9x9 pixel art, '.' transparent. Palette: directive s.6.2 golds (original art).
const PAL = { w: '#fffbea', y: '#ffd34e', p: '#fff1a1', o: '#ed9d27', a: '#b87313', g: '#3ee07a' };

export const ICONS = {
  // a figure and its mirrored reflection
  copy: { pal: PAL, px: [
    '.y.....p.',
    'yyy...ppp',
    '.y..a..p.',
    'yyy.a.ppp',
    '.y..a..p.',
    '.y..a..p.',
    'y.y.a.p.p',
    'y.y.a.p.p',
    '.........',
  ] },
  // two steps of a zigzag, the ball at the end
  flowstep: { pal: PAL, px: [
    '.......ww',
    '......wyw',
    '.....yww.',
    '....yy...',
    '...o.....',
    '..yy.....',
    '.y..yy...',
    'y.....yy.',
    '.........',
  ] },
  // an arrow through a bar
  burst: { pal: PAL, px: [
    '....a....',
    '....a.y..',
    '....a.yy.',
    'wyyyyyyyy',
    'wyyyyyyyy',
    '....a.yy.',
    '....a.y..',
    '....a....',
    '.........',
  ] },
  // a gold frame round a star: every awakened move on the court
  copy100: { pal: PAL, px: [
    'yyyyyyyyy',
    'y.......y',
    'y...w...y',
    'y..www..y',
    'y.wwwww.y',
    'y..w.w..y',
    'y.......y',
    'yyyyyyyyy',
    '.........',
  ] },
  // four links ending at a rim
  chain: { pal: PAL, px: [
    '......ooo',
    'g.....o.o',
    '.y...wooo',
    '..p.w....',
    '...y.....',
    '..y......',
    '.y.......',
    'y........',
    '.........',
  ] },
};
