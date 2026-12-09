// SYMBIOTE HUD icons: 9x9 pixel art, '.' transparent. Palette: request §12 (near-black, dark purple, deep blue-black,
// pale violet, white). Abstract marks only (the standing art rule: no creatures, faces, eyes, teeth or logo-like
// shapes - no emblem): curling strands, hooks and arrows.
const PAL = { k: '#090a10', p: '#29213b', b: '#121928', v: '#a5a0c9', w: '#f2f2f8', m: '#4a3e6b' };

export const ICONS = {
  // a strand hooking a point, an arrow going past it
  tendrilDribble: { pal: PAL, px: [
    '.........',
    '.mmm.....',
    'm...m..v.',
    'm....mvwv',
    '.p....v..',
    '..p......',
    '...pp.ww.',
    '.....wwww',
    '......ww.',
  ] },
  // a strand curled round a small ball, pulled back
  tendrilSnatch: { pal: PAL, px: [
    '......vv.',
    '.....v..v',
    '.....v.wv',
    '......vv.',
    '....mm...',
    '...m.....',
    '..p......',
    '.pp......',
    'kk.......',
  ] },
  // two curls round a body line, a forward arc
  tendrilEvade: { pal: PAL, px: [
    '....vvv..',
    '...v...w.',
    '..m.....w',
    '.m.ppp...',
    '.m.p.p...',
    '.m.ppp...',
    '..m......',
    '...mmm...',
    '.........',
  ] },
  // a long straight strand, an arrow coming along it
  tendrilPull: { pal: PAL, px: [
    '........v',
    '.......v.',
    '......m..',
    '.....m...',
    '....p....',
    '.w.p.....',
    'ww.......',
    'www......',
    '.........',
  ] },
  // a strand ending in a spiral of short dashes (a stun)
  parasite: { pal: PAL, px: [
    '..vvvvv..',
    '.v.....v.',
    'v..www..v',
    'v.w...w.v',
    'v..w.w..v',
    '.v..m..v.',
    '....m....',
    '...pp....',
    '..kk.....',
  ] },
  // a high arc with a body mark at its end
  tendrilSwing: { pal: PAL, px: [
    '..mmmmm..',
    '.m.....m.',
    'p.......m',
    'p.......v',
    'k......ww',
    '.......ww',
    '.........',
    '.........',
    '.........',
  ] },
  // three zig-zag cuts down to a heavy ring
  rahhh: { pal: PAL, px: [
    'v........',
    '.v.......',
    '..vvvv...',
    '.....v...',
    '...vvv...',
    '...v.....',
    '..wwwww..',
    '.w.....w.',
    '..mmmmm..',
  ] },
  // the Zone: a dark ring with violet ticks
  zone: { pal: PAL, px: [
    '....v....',
    '..ppppp..',
    '.p.....p.',
    '.p.....p.',
    'vp..w..pv',
    '.p.....p.',
    '.p.....p.',
    '..ppppp..',
    '....v....',
  ] },
};
