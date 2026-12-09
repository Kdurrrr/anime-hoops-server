// FETCH HUD icons: 9x9 pixel art, '.' transparent. Palette: request 11 §13 (dark green, desaturated forest green,
// black, pale green-white). Abstract marks only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { w: '#F4FFF4', p: '#D8F5DC', m: '#2F8A4A', f: '#4E7A5A', d: '#14381F', k: '#070D09' };

export const ICONS = {
  // Dive: a low flat arc ending at a ball-dot
  dive: { pal: PAL, px: [
    '.........',
    '.........',
    '...fmmp..',
    '.ff....p.',
    'f.......w',
    '.......pw',
    '........d',
    'ddddddddd',
    '.........',
  ] },
  // Floater: a step-across zig-zag under a high soft arc
  floater: { pal: PAL, px: [
    '...ppp...',
    '..p...p..',
    '.m.....w.',
    'm.......w',
    '.........',
    '.f.......',
    '..f.f....',
    '...f.f...',
    'dd....fdd',
  ] },
  // Catch: three angled streaks converging on a dot (the targeting read)
  catch: { pal: PAL, px: [
    'k......m.',
    '.k....m..',
    '..k..m...',
    '...kw....',
    'mmmmwwp..',
    '...kw....',
    '..k..m...',
    '.k....m..',
    'k......m.',
  ] },
};
