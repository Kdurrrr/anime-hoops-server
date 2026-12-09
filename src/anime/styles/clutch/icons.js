// CLUTCH HUD icons: 9x9 pixel art, '.' transparent. Palette: request 11 §11 (crimson, warm orange, white, charcoal).
// Abstract marks only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { w: '#FFF4EE', r: '#D8283A', o: '#FF7A2E', d: '#7A1020', c: '#2A2426' };

export const ICONS = {
  // Jump Stop: a short forward hop arc that lands on two marks (the two-foot stop)
  jumpStop: { pal: PAL, px: [
    '.........',
    '...rrr...',
    '..r...r..',
    '.o.....r.',
    'o.......w',
    '.........',
    '......w.w',
    '......w.w',
    'ccccccccc',
  ] },
  // Pressure Defense: a low wide stance line with a sweep across it
  pressure: { pal: PAL, px: [
    '.........',
    '.......w.',
    '......r..',
    '.....r...',
    'o...r....',
    '.o.r.....',
    '..r......',
    'c.......c',
    'ccc...ccc',
  ] },
  // Clutch 3: three bars stepping back and up (the fade that counts three)
  clutch3: { pal: PAL, px: [
    '......www',
    '......rrr',
    '......rrr',
    '...ooorrr',
    '...ooorrr',
    'ddddoorrr',
    'ddddoorrr',
    'dddooorrr',
    'ccccccccc',
  ] },
};
