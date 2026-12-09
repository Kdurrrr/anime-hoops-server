// RUBBERMAN HUD icons: 9x9 pixel art, '.' transparent. Palette: request §13 (warm red, golden orange, white, pale
// lavender, dark charcoal). Abstract marks only (the standing art rule: no creatures, faces, eyes, masks or logo-like
// shapes - no straw hat, no emblem): stretched lines, fists as small blocks, rings, waves.
const PAL = { r: '#e8323c', g: '#ffb43c', w: '#fff8ee', l: '#c9b8f0', k: '#1e1a22', d: '#8a1420', s: '#e0a478' };

export const ICONS = {
  // two arrows turning round each other (a gear change)
  gearSwitch: { pal: PAL, px: [
    '..rrrr...',
    '.r....r..',
    'r.....rr.',
    'r....rrrr',
    '.........',
    'gggg....g',
    '.gg.....g',
    '..g....g.',
    '...gggg..',
  ] },
  // a long stretched arm up to a ball (a ring) with a fist at the end
  gumBlock: { pal: PAL, px: [
    '......gg.',
    '.....g..g',
    '.....g..g',
    '....ssgg.',
    '...ss....',
    '..ss.....',
    '.ss......',
    'dd.......',
    'd........',
  ] },
  // a wide curved swipe with sparks at its end
  gumSlap: { pal: PAL, px: [
    '.........',
    '...wwww..',
    '..w....w.',
    '.r......w',
    'r.....g.w',
    'r......g.',
    '.r...g...',
    '..ss.....',
    '..ss.....',
  ] },
  // a calm centre with two thin rings round it
  observe: { pal: PAL, px: [
    '...lll...',
    '.l.....l.',
    'l..www..l',
    'l.w...w.l',
    'l.w.r.w.l',
    'l.w...w.l',
    'l..www..l',
    '.l.....l.',
    '...lll...',
  ] },
  // a ball high up, a straight streak from below out to the right (the punch)
  undeterminedShot: { pal: PAL, px: [
    '.gg......',
    'g..g.wwww',
    'g..gw....',
    '.ggw.....',
    '..w......',
    '.s.......',
    '.s.......',
    'ss.......',
    'dd.......',
  ] },
  // four pips rising on a beat line (the rings)
  liberationDribble: { pal: PAL, px: [
    '.......w.',
    '......w.w',
    '....g..w.',
    '...g.g...',
    '.r..g....',
    'r.r......',
    '.r.......',
    '.........',
    'lllllllll',
  ] },
  // a ball off a board line, down into a burst
  drums: { pal: PAL, px: [
    '........w',
    '.gg.....w',
    'g..g...ww',
    '.gg..w..w',
    '...w....w',
    '..w......',
    '.w.w.w...',
    'w.wgw.w..',
    '.gwgwg...',
  ] },
  // a stretched spring (the Zone)
  zone: { pal: PAL, px: [
    '.........',
    'g...g...g',
    '.g.g.g.g.',
    '..g...g..',
    '.........',
    'r...r...r',
    '.r.r.r.r.',
    '..r...r..',
    '.........',
  ] },
};
