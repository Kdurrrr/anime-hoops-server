// BASKETBALL GOD HUD icons: 9x9 pixel art, '.' transparent. Palette: gold, white, amber, charcoal (request 11 §21).
// Plain marks and objects only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { g: '#FFC92E', w: '#FFF8E6', a: '#FF9A1F', d: '#B87A0E', k: '#1E1C22', s: '#3A3842', o: '#E07A2A' };

export const ICONS = {
  // Reverse Dunk: four floor pulses growing up to a rim
  reverseDunk: { pal: PAL, px: [
    '....wwww.',
    '.....ss..',
    '..o......',
    '.ooo.....',
    '..o......',
    '.........',
    'g.g.gg.gg',
    'g.g.gg.gg',
    'kkkkkkkkk',
  ] },
  // Shammgod: a ball pushed out and pulled back on a bent gold path
  shammgod: { pal: PAL, px: [
    '.........',
    '......oo.',
    '.....oooo',
    '....g.oo.',
    '...g.....',
    '..g......',
    '...g.....',
    '....ggga.',
    '.......aa',
  ] },
  // Dunk Over Heaven: a long arc of gold from the floor to a rim high up
  dunkOverHeaven: { pal: PAL, px: [
    '...ggg...',
    '..g...g..',
    '.g....www',
    '.g.....s.',
    'g........',
    'g........',
    'a........',
    'a........',
    'kkkk.....',
  ] },
  // God's 3: a boxy white body with gold wheels, a ball banking off its roof
  gods3: { pal: PAL, px: [
    '.......o.',
    '..o...o..',
    '...oww...',
    '..wwwww..',
    '.wwwwwwww',
    '.wsswssww',
    '.wwwwwwww',
    '..gk..gk.',
    '.........',
  ] },
};
