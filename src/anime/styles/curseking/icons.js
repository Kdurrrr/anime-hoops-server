// CURSE KING HUD icons: 9x9 pixel art, '.' transparent. Palette: blood red, deep crimson, burgundy, pale red-white,
// black, the orange of the ball (request 11 §23). Plain marks and objects only (the standing art rule: no creatures,
// faces, eyes, mouths, hands or logo-like shapes).
const PAL = { r: '#B0102A', k: '#6E0A1C', b: '#3A0712', w: '#FFE3E3', d: '#0B0506', o: '#E8873A' };

export const ICONS = {
  // Rebound: a ball pulled down a thin red line from the rim height
  rebound: { pal: PAL, px: [
    '.wwww....',
    '..r......',
    '...r.....',
    '....r....',
    '.....r...',
    '......oo.',
    '......oo.',
    '.........',
    '.........',
  ] },
  // Slash Layup: a diagonal slash up to a ball
  slashLayup: { pal: PAL, px: [
    '......oo.',
    '......oo.',
    '.....w...',
    '....r....',
    '...r.....',
    '..r......',
    '.k.......',
    'k........',
    '.........',
  ] },
  // World Red Slash: four short crossing cuts
  worldSlash: { pal: PAL, px: [
    'w.......w',
    '.r.....r.',
    '..r...r..',
    '...r.r...',
    '....w....',
    '...r.r...',
    '..r...r..',
    '.k.....k.',
    'k.......k',
  ] },
  // Dismantle: a ball cut by a long pale line
  dismantle: { pal: PAL, px: [
    '........w',
    '.......r.',
    '..oo..r..',
    '.oooor...',
    '.ooor....',
    '..or.....',
    '.r.......',
    'k........',
    '.........',
  ] },
  // Red Line Dribble: a bent red line in four legs, a ball at the end
  redLineDribble: { pal: PAL, px: [
    '.........',
    'rr.......',
    '..r......',
    '...rrr...',
    '......r..',
    '.......r.',
    '......rr.',
    '.....oo..',
    '.....oo..',
  ] },
  // Red Line Shot: a ball rising off a short line stepping back
  redLineShot: { pal: PAL, px: [
    '......oo.',
    '......oo.',
    '.....r...',
    '....r....',
    '...r.....',
    '.........',
    '.kkkk....',
    '.........',
    '.........',
  ] },
  // The King of Curses: a ball inside a dark jagged ring
  kingOfCurses: { pal: PAL, px: [
    '..r.k.r..',
    '.k.....k.',
    'r.......r',
    '...ooo...',
    'k..ooo..k',
    '...ooo...',
    'r.......r',
    '.k.....k.',
    '..r.k.r..',
  ] },
  // Cleave Throw: one heavy horizontal cut under an arcing ball
  cleaveThrow: { pal: PAL, px: [
    '...oo....',
    '..o..o...',
    '.o....o..',
    'o......o.',
    '.........',
    'wwwwwwwww',
    'rrrrrrrrr',
    'kkkkkkkkk',
    '.........',
  ] },
  // Malevolent Dunk: a rim over a field of crossing red lines
  malevolentDunk: { pal: PAL, px: [
    '.wwwwwww.',
    '..w...w..',
    '...ooo...',
    '...ooo...',
    'r.r.r.r.r',
    '.k.k.k.k.',
    'r.r.r.r.r',
    'bbbbbbbbb',
    '.........',
  ] },
};
