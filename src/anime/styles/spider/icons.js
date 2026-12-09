// SPIDER HUD icons: 9x9 pixel art, '.' transparent. Palette: request §11 (electric red, white, charcoal, cyan-blue,
// pale web). Abstract marks only (the standing art rule: no creatures, faces, eyes, masks or logo-like shapes - no
// spider, no emblem).
const PAL = { r: '#ff2a3d', w: '#f4f6ff', k: '#16171d', c: '#46d6ff', p: '#e6ecf5', d: '#8e1020' };

export const ICONS = {
  // a curled arrow rolling sideways: a half ring with a head
  rollAway: { pal: PAL, px: [
    '.........',
    '..rrrr...',
    '.r....r..',
    'r......r.',
    'r....wrrw',
    'r.....ww.',
    '.r.......',
    '..dd.....',
    '.........',
  ] },
  // three short arcs closing in on a point (perception)
  shotSense: { pal: PAL, px: [
    '.c.....c.',
    'c.......c',
    'c..r.r..c',
    '...r.r...',
    '....w....',
    '...r.r...',
    'c..r.r..c',
    'c.......c',
    '.c.....c.',
  ] },
  // a thin line up from a floor mark to a burst
  sayHi: { pal: PAL, px: [
    '...w.w...',
    '..w.r.w..',
    '...w.w...',
    '....p....',
    '....p....',
    '....p....',
    '....p....',
    '..rrrrr..',
    '.d.....d.',
  ] },
  // two dots joined by a taut line, an arrow on
  teamwork: { pal: PAL, px: [
    '.........',
    'rr.......',
    'rrpp.....',
    '...ppp...',
    '......pww',
    '.....w.ww',
    '.......w.',
    '.........',
    '.........',
  ] },
  // a ring of short ticks round a bright centre
  senses: { pal: PAL, px: [
    '....c....',
    '.c..r..c.',
    '...rwr...',
    '..r.w.r..',
    'crwwwwwrc',
    '..r.w.r..',
    '...rwr...',
    '.c..r..c.',
    '....c....',
  ] },
  // a line pulled from a ball (a circle) to a hand mark
  catch: { pal: PAL, px: [
    '.......rr',
    '......r.r',
    '......rr.',
    '.....p...',
    '....p....',
    '...p.....',
    '.wp......',
    'www......',
    '.w.......',
  ] },
  // three stacked chevrons (faster)
  zone: { pal: PAL, px: [
    '.........',
    'c..c..c..',
    '.c..c..c.',
    '..c..c..c',
    '.c..c..c.',
    'c..c..c..',
    '.........',
    'rrrrrrrrr',
    '.........',
  ] },
};
