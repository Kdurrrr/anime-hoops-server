// AIR HUD icons: 9x9 pixel art, '.' transparent. Palette: crimson, white, charcoal, metallic gold.
// Lines, arcs and objects only (no figures with faces, no creatures, no logo-like marks).
const PAL = { w: '#f8f8ff', r: '#e32948', d: '#7a0f24', k: '#15161d', g: '#e7c369', p: '#ff9fb0' };

export const ICONS = {
  // a high arc leaving backward from a planted mark: the fadeaway's flight
  fadeaway: { pal: PAL, px: [
    '..wwww...',
    '.w....p..',
    'w......r.',
    'w.......r',
    '.........',
    '......d..',
    '.....rr..',
    '....rrd..',
    '...kkkk..',
  ] },
  // two side steps and a burst: three offset slashes and a streak
  dribble: { pal: PAL, px: [
    '.r.......',
    'r........',
    '.r..w....',
    '...w.....',
    '....w....',
    '......rrw',
    '.....rrrw',
    '......rrw',
    'kk.kk.kk.',
  ] },
  // a ball held in a frozen frame: a ring, a square bracket of white, a downward strike
  freeze: { pal: PAL, px: [
    'ww.....ww',
    'w..rrr..w',
    '..rpwpr..',
    '..rwwwr..',
    '..rpwpr..',
    'w..rrr..w',
    'ww..r..ww',
    '....d....',
    '...ddd...',
  ] },
  // a long glide line from the floor to a rim
  flyingDunk: { pal: PAL, px: [
    '......ggg',
    '.....g.g.',
    '....w....',
    '...wr....',
    '..wr.....',
    '.wr......',
    'wr.......',
    'r........',
    'kkkk.....',
  ] },
  // a trophy cup (an object, no figure)
  trophy: { pal: PAL, px: [
    'g.ggggg.g',
    'g.gwggg.g',
    '.ggwggg..',
    '..ggggg..',
    '...ggg...',
    '....g....',
    '....g....',
    '..ggggg..',
    '..kkkkk..',
  ] },
  // Zone FLIGHT: two rising wing-like arcs of streaks
  flight: { pal: PAL, px: [
    'r.......r',
    'pr.....rp',
    '.pr...rp.',
    '..wr.rw..',
    '...w.w...',
    '....w....',
    '.........',
    '...ddd...',
    '..kkkkk..',
  ] },
};
