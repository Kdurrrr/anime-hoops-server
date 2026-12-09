// SCARY MONSTER HUD icons: 9x9 pixel art, '.' transparent. Palette: request §16 (dark reptilian green, lime, earthy
// gold, black, pale white). Abstract marks only (the standing art rule: no creatures, faces, eyes, claws drawn as a
// hand, masks or logo-like shapes): streaks, rings, fractures, a ball, a short pixel barrel.
const PAL = { g: '#2f6b3a', l: '#b6e34a', o: '#c9a23a', k: '#0e120c', w: '#f2f4e8', d: '#17361d', b: '#e8761c' };

export const ICONS = {
  // a dark afterimage left behind, the body skipped across, the ball switching sides
  timeSkipCrossover: { pal: PAL, px: [
    '.........',
    '.dd...ll.',
    '.dd...ll.',
    'ddd..lll.',
    '.dd.b.ll.',
    '.d..b..l.',
    '.d.l.l.l.',
    '...o.o...',
    '.........',
  ] },
  // a short energy barrel and a ball leaving it on a thin white streak
  revolverPass: { pal: PAL, px: [
    '.........',
    '.........',
    'llll.....',
    'lwwlwwwbb',
    'llll...bb',
    '.ll......',
    '.ll......',
    '.........',
    '.........',
  ] },
  // a low streak into a floor mark at someone's feet (a small gold burst on the ground)
  legShot: { pal: PAL, px: [
    '.........',
    '.........',
    '.........',
    'll.......',
    '.lll.....',
    '...lll...',
    '.....lo.o',
    '......ooo',
    'gggggggog',
  ] },
  // a very long streak from the edge to a ball, a contact flash on it
  bulletPressure: { pal: PAL, px: [
    '.......w.',
    '......wbw',
    '.....obbo',
    '....o.bb.',
    '...l.....',
    '..l......',
    '.l.......',
    'l........',
    '.........',
  ] },
  // a ring with time-fracture lines through it, inverted colours inside
  theWorld: { pal: PAL, px: [
    '..kkkkk..',
    '.kwwlwwk.',
    'kwwwlwwwk',
    'kwlllwwwk',
    'kwwwllllk',
    'kwwwlwwwk',
    'kwwwlwwwk',
    '.kwwwlwk.',
    '..kkkkk..',
  ] },
};
