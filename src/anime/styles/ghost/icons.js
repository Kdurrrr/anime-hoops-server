// GHOST HUD icons: 9x9 pixel art, '.' transparent. Palette: request §9 (spectral green, mint, dark forest, charcoal,
// ghost-white). Abstract marks only (the standing art rule: no creatures, faces, eyes, masks or logo-like shapes).
const PAL = { g: '#78ffb5', m: '#ccffe6', f: '#18362b', k: '#101619', w: '#f0fff7', d: '#2f8f66' };

export const ICONS = {
  // a pale streak going right: a bright head, a thinning green tail
  ghostDash: { pal: PAL, px: [
    '.........',
    '.........',
    'f.d..gg..',
    '.fddggmmw',
    'ffddgmmww',
    '.fddggmmw',
    'f.d..gg..',
    '.........',
    '.........',
  ] },
  // wisps rising out of a floor line, around a centre
  fromTheDead: { pal: PAL, px: [
    '..m...m..',
    '.mg.w.gm.',
    '.g..m..g.',
    '.g.gmg.g.',
    'dg.g.g.gd',
    'dd.d.d.dd',
    'fffffffff',
    '.k.k.k.k.',
    '.........',
  ] },
  // a ring on the floor, a dotted line up to a bright point above it
  outOfBody: { pal: PAL, px: [
    '....w....',
    '...mgm...',
    '....m....',
    '....g....',
    '....d....',
    '.........',
    '.dgggggd.',
    'g.......g',
    '.dgggggd.',
  ] },
  // two arcs leaving side by side for one point
  phantomTwin: { pal: PAL, px: [
    '......mw.',
    '....mm..w',
    '..dg...m.',
    '.d..gmm..',
    'd..g.....',
    'd.g......',
    '.g.......',
    'g........',
    '.........',
  ] },
  // rings going out from one point: a call
  incomingCall: { pal: PAL, px: [
    '.d.....d.',
    'd..g.g..d',
    'd.g...g.d',
    'd.g.w.g.d',
    'd.g...g.d',
    'd..g.g..d',
    '.d.....d.',
    '...mmm...',
    '....m....',
  ] },
  // the Zone: a cold mist curling in on itself
  spooky: { pal: PAL, px: [
    '.........',
    '..mmmm...',
    '.m....g..',
    '.m..g..g.',
    '.d.g.m.g.',
    '.d..gg.g.',
    '..d...g..',
    '...ddd...',
    '.fffffff.',
  ] },
};
