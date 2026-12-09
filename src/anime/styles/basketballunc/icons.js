// BASKETBALL UNC HUD icons: 9x9 pixel art, '.' transparent. Palette: warm gold, sepia, muted white, dark brown
// (request 11 §16). Plain objects and marks only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { w: '#EFE6CF', g: '#E8B44A', s: '#A07848', b: '#3A2618', o: '#FFB070', k: '#6B4423' };

export const ICONS = {
  // Cane Effect: a crook cane striking two floor ticks
  caneEffect: { pal: PAL, px: [
    '...kkk...',
    '..k...k..',
    '......k..',
    '......k..',
    '......k..',
    '......k..',
    '......k..',
    '..w.g.k.g',
    '.www.ggg.',
  ] },
  // Unc Relay: an out-and-back pass (two arrows)
  uncRelay: { pal: PAL, px: [
    '.........',
    '.....g...',
    'gggggggg.',
    '.....g...',
    '.........',
    '...w.....',
    '.wwwwwwww',
    '...w.....',
    '.........',
  ] },
  // Wheelchair Dash: a wheel with spokes and two speed lines
  wheelchairDash: { pal: PAL, px: [
    '.........',
    '....sss..',
    '...s.w.s.',
    'gg.swwws.',
    '...s.w.s.',
    'g...sss..',
    '.........',
    '.bbbbbbb.',
    '.........',
  ] },
  // Unc Block: a cane hook catching a falling ball (a dot), a curved streak
  uncBlock: { pal: PAL, px: [
    '.....oo..',
    '....oooo.',
    '.....oo..',
    '..w......',
    '.w..kkk..',
    '.w.k...k.',
    '...k.....',
    '...k.....',
    '...k.....',
  ] },
  // Still Got It in Me: a low sedan silhouette and an upward streak
  stillGotIt: { pal: PAL, px: [
    '......w..',
    '.....ww..',
    '......w..',
    '..gggg...',
    '.g.ww.g..',
    'gggggggg.',
    'gsggggsg.',
    '.b....b..',
    '.........',
  ] },
};
