// VALENTINE HUD icons: 9x9 pixel art, '.' transparent. Palette: request §17 (rose-pink, lavender, gold, white, deep
// indigo). Abstract marks only (the standing art rule: no faces, eyes, creatures or logo-like shapes): seams, zigzags,
// a flag shape, mirrored bars, a ball.
const PAL = { p: '#f07aae', l: '#b9a2e8', g: '#e8c25a', w: '#fff6fa', i: '#25184a', b: '#e8761c' };

export const ICONS = {
  // a pink-gold zigzag ending in a long dash arrow
  flagBreaker: { pal: PAL, px: [
    '.........',
    '.p.......',
    '..p...g..',
    '...p.g.g.',
    '....g...g',
    '...p.....',
    '..pwwwww.',
    '.p.....w.',
    '.........',
  ] },
  // a vertical seam with a small plain flag coming out of it toward a ball
  flagSlam: { pal: PAL, px: [
    '.........',
    '.g.pppp..',
    '.g.ppp...',
    '.gwp.....',
    '.g.......',
    '.gw....b.',
    '.g....bbb',
    '.g.....b.',
    '.........',
  ] },
  // two mirrored halves: one light, one dark (the world flipped)
  invertedWorld: { pal: PAL, px: [
    '.........',
    '.wwwiiii.',
    '.wllgiii.',
    '.wlgilli.',
    '.wgiwlli.',
    '.giwwlli.',
    '.iiwwwwl.',
    '.iiiiwww.',
    '.........',
  ] },
  // a tall gold opening with white hands-bar meeting a ball
  skyBlock: { pal: PAL, px: [
    '....b....',
    '...bbb...',
    '..wwbww..',
    '..g...g..',
    '..gp.pg..',
    '..gp.pg..',
    '..gp.pg..',
    '..ggggg..',
    '.........',
  ] },
  // three symmetric bars round a centre (duplicates)
  duplication: { pal: PAL, px: [
    '.........',
    '....p....',
    '....p....',
    '.l..w..l.',
    '.l.www.l.',
    '.l..w..l.',
    '.........',
    '..g...g..',
    '.........',
  ] },
  // three dots on the way up to a ring (the relay to the rim)
  dirtyDeeds: { pal: PAL, px: [
    '..ggggg..',
    '...www...',
    '.....p...',
    '...p.....',
    '.....p...',
    '...b.....',
    '..bbb....',
    '...b.....',
    '.........',
  ] },
};
