// QUICK HUD icons: 9x9 pixel art, '.' transparent. Palette: request 11 §12 (magenta, rose-red, pale pink, white,
// burgundy). Abstract marks only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { w: '#FFF6FA', m: '#E8307A', r: '#FF5A78', p: '#FFC6D8', d: '#6A1030' };

export const ICONS = {
  // Dash: a long streak that curves up at its head
  dash: { pal: PAL, px: [
    '.........',
    '.......w.',
    '......wp.',
    '.....wp..',
    '....wm...',
    '..wpm....',
    'dmrr.....',
    'dd.......',
    '.........',
  ] },
  // Boost: three stacked chevrons pointing forward
  boost: { pal: PAL, px: [
    '.........',
    'd..m..w..',
    '.d..m..w.',
    '..d..m..w',
    '.d..m..w.',
    'd..m..w..',
    '.........',
    '.........',
    '.........',
  ] },
  // Speed: a ring of motion with long trailing lines
  speed: { pal: PAL, px: [
    '....www..',
    'ddmm...w.',
    '......p.w',
    'drrmm.p.w',
    '......p.w',
    'ddmm...w.',
    '....www..',
    '.........',
    '.........',
  ] },
};
