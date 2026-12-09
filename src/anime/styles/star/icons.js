// STAR HUD icons: 9x9 pixel art, '.' transparent. Palette: red, flame orange, gold, white-hot core, maroon, violet.
// Thin lines, arcs, flames and trails only (no figures with faces, no creatures, no logo-like marks).
const PAL = { w: '#fff1cf', g: '#ffc94a', o: '#ff791b', r: '#f23839', m: '#4a1425', v: '#21162f' };

export const ICONS = {
  // a high arc up from the floor and a spark at its top
  skyLeap: { pal: PAL, px: [
    '....g....',
    '...gwg...',
    '....g....',
    '...o.o...',
    '..o...o..',
    '.r.....r.',
    '.r.....r.',
    'r.......r',
    'mmm...mmm',
  ] },
  // a falling flame line into a rim
  superDunk: { pal: PAL, px: [
    '.......w.',
    '......wg.',
    '.....go..',
    '....or...',
    '...or....',
    '..r......',
    'mmmmmmm..',
    '.m.m.m...',
    '..m.m....',
  ] },
  // speed streaks
  sprint: { pal: PAL, px: [
    '.........',
    'rr..oog..',
    '.........',
    '.rrooggw.',
    '.........',
    'rr..oog..',
    '.........',
    '..rrog...',
    '.........',
  ] },
  // a crossover zigzag ending in a flame point
  drive: { pal: PAL, px: [
    '.......w.',
    '......gg.',
    '.....o...',
    '....o....',
    '...r.....',
    '....r....',
    '.....r...',
    '....m....',
    '...m.....',
  ] },
  // a white-hot ball falling with a long trail
  meteor: { pal: PAL, px: [
    'r........',
    '.ro......',
    '..ro.....',
    '...og....',
    '....gg...',
    '.....gww.',
    '.....www.',
    '......w..',
    '.........',
  ] },
  // a line off the glass and back
  selfOop: { pal: PAL, px: [
    '........w',
    '.......gw',
    '......o.w',
    '.....o..w',
    '....r..g.',
    '...r..o..',
    '..r..r...',
    '.r..r....',
    'mmmm.....',
  ] },
  // two parallel runs and a pass between them
  starDrive: { pal: PAL, px: [
    '.........',
    'rrooggw..',
    '......g..',
    '.....o...',
    '....o....',
    '...r.....',
    '..rrooggw',
    '.........',
    '.........',
  ] },
  // a return arc
  starPass: { pal: PAL, px: [
    '..ggg....',
    '.o...o...',
    'r.....o..',
    'r......g.',
    '.......gw',
    '......www',
    '.......w.',
    '.........',
    '.........',
  ] },
  // a small four-point glint (the Awakening)
  awaken: { pal: PAL, px: [
    '....w....',
    '....g....',
    '....g....',
    '...ogo...',
    'wggowoggw',
    '...ogo...',
    '....g....',
    '....g....',
    '....w....',
  ] },
};
