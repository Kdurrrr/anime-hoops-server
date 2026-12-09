// CYBER HUD icons: 9x9 pixel art, '.' transparent. Palette: request §10 (neon cyan, electric yellow, digital magenta,
// dark graphite, white core). Abstract marks only (the standing art rule: no faces, eyes, creatures or logo-like shapes):
// plates, circuit lines, streaks, brackets, a ball.
const PAL = { c: '#27f2ff', y: '#edff42', m: '#ff39b8', k: '#141923', s: '#3a4a5c', w: '#e8fcff', b: '#e8761c' };

export const ICONS = {
  // a limb plate with a circuit line and a bright joint
  implant: { pal: PAL, px: [
    '.........',
    '..sss....',
    '..sccs...',
    '..sccws..',
    '...sccys.',
    '....scccs',
    '.....sss.',
    '.........',
    '.........',
  ] },
  // a ball leaving a forward plate on a thin cyan-yellow line
  projectile: { pal: PAL, px: [
    '.........',
    '.......bb',
    '.....y.bb',
    '....c....',
    '...c.....',
    'ssw......',
    'scc......',
    'ss.......',
    '.........',
  ] },
  // a sprinter's streaks: long cyan, short yellow, a magenta offset
  dashThrough: { pal: PAL, px: [
    '.........',
    'mcccccc..',
    '......cw.',
    '..yyyy...',
    '.mcccccw.',
    '..yyy....',
    'mcccc....',
    '.........',
    '.........',
  ] },
  // a thin cyan perimeter round a ball, a yellow spark at its edge
  tryMe: { pal: PAL, px: [
    '..ccccc..',
    '.c.....c.',
    'c..bb...c',
    'c..bb...y',
    'c.......c',
    '.c.....c.',
    '..ccccc..',
    '.........',
    '.........',
  ] },
  // target brackets on a ball, a streak in from the side
  mine: { pal: PAL, px: [
    'cc.....cc',
    'c.......c',
    '...bb....',
    'mcc.bb...',
    '...bb....',
    'c.......c',
    'cc.....cc',
    '.........',
    '.........',
  ] },
  // stacked dark plates lit by yellow lines (the transformation)
  theMoon: { pal: PAL, px: [
    '.kkkkkkk.',
    '.kyyyyyk.',
    '.kkkkkkk.',
    '.kccccck.',
    '.kkkkkkk.',
    '.kyyyyyk.',
    '.kkkkkkk.',
    '..c...c..',
    '.........',
  ] },
  // a frozen tick mark split into cyan / magenta / yellow offsets (the colour separation)
  hyperthought: { pal: PAL, px: [
    '....c....',
    '...mcy...',
    '....c....',
    '.c..c..y.',
    'mcy.w.mcy',
    '.c.....y.',
    '....c....',
    '...mcy...',
    '....c....',
  ] },
};
