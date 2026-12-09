// LAZY WORKER HUD icons: 9x9 pixel art, '.' transparent. Palette: safety orange, hi-vis yellow, work gray, coffee.
// Objects, lines and light only (no figures, no faces, no creatures, no logo-like marks).
const PAL = { o: '#f08a24', r: '#a4511a', y: '#f2d23c', p: '#fff6c8', g: '#8d939a', s: '#4a5058', c: '#6b4226', m: '#e9d8b4', w: '#f4f4ee', n: '#7ad36a', k: '#d8483a' };

export const ICONS = {
  // a box trap propped on a stick over a ball (the box gray, the ball orange)
  trap: { pal: PAL, px: [
    '.........',
    '..sssss..',
    '.sgggggs.',
    '.s.....s.',
    '.s..c..s.',
    '....c....',
    '...ooo...',
    '..oyooo..',
    '.yyyyyyy.',
  ] },
  // a ball with a hooked arrow round it (back, then across: the lazy step-back)
  catchMe: { pal: PAL, px: [
    '..yyyy...',
    '.y....y..',
    '.y..ooo..',
    '...oyoro.',
    '...ooooo.',
    'y..oroyo.',
    'yy..ooo..',
    'yyy......',
    '.........',
  ] },
  // a frying pan with two lines of steam
  cook: { pal: PAL, px: [
    '..m..m...',
    '...m..m..',
    '..m..m...',
    '.........',
    '.sssss...',
    'sgggggs..',
    'sgcccgsss',
    '.sssss...',
    '.........',
  ] },
  // a ball tossed up over a time clock's dial (the shift is over)
  nextGame: { pal: PAL, px: [
    '......oo.',
    '.....oyo.',
    '......o..',
    '..www....',
    '.ws.sw...',
    '.w.ss.w..',
    '.ws..sw..',
    '..www....',
    '.ggggg...',
  ] },
};
