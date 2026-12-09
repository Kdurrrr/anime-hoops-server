// CHUCK HUD icons: 9x9 pixel art, '.' transparent. Palette: request 11 §10 (warm orange, golden yellow, white, the dark
// reddish-brown). Abstract marks only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { w: '#FFF6E0', g: '#FFC83A', o: '#FF8A1F', e: '#C2401A', b: '#5A2410' };

export const ICONS = {
  // the Heat Check: a ball up high, a hop arrow back and a rising heat line
  heatCheck: { pal: PAL, px: [
    '......gw.',
    '.....ogg.',
    '....o....',
    '...e.....',
    '..e...g..',
    'bb...o.o.',
    '.b..e...e',
    '..b......',
    'bbb......',
  ] },
  // Dribble King: a zigzag of crossovers across a low line, half bright, half dark
  dribbleKing: { pal: PAL, px: [
    '.........',
    'g...g....',
    '.o.o.o...',
    '..e...e.b',
    '.......b.',
    '.....bb..',
    '....b....',
    'ooooobbbb',
    '.........',
  ] },
  // Let Me Cook!: three heat waves rising off a flat pan line (a prop mark, nothing living)
  letMeCook: { pal: PAL, px: [
    '..g..g..g',
    '.o..o..o.',
    '..o..o..o',
    '.e..e..e.',
    '..e..e..e',
    '.........',
    'bbbbbbbbb',
    '.bwwwwwb.',
    '..bbbbb..',
  ] },
};
