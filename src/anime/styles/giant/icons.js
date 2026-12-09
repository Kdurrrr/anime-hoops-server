// GIANT HUD icons: 9x9 pixel art, '.' transparent (brief s.4). Palette: the footage default (config PALETTE_ID): deep
// magenta, pink, light pink, a white core, the dust brown.
import { PALETTE as C } from './config.js';

const PAL = { w: C.core, m: C.main, d: C.deep, l: C.light, k: C.dark, b: '#e0782a', u: C.dust };

export const ICONS = {
  // a broad back turned into a smaller body: the post-up
  postForm: { pal: PAL, px: [
    '.........',
    '..mm.....',
    '.mmmm.ll.',
    'mmmmmmll.',
    'mmmmm.l..',
    'mmmmm.ll.',
    '.mm.m.l..',
    '.mm.m.l..',
    'uuuuuuuuu',
  ] },
  // the hammer down through the ring
  postDunk: { pal: PAL, px: [
    '...bbb...',
    '..bbbbb..',
    '...bbb...',
    '....m....',
    'wwwwmwwww',
    '.k..m..k.',
    '..k.m.k..',
    '...kmk...',
    '....l....',
  ] },
  // the hook: the arm up and away, the ball on a high arc
  postHook: { pal: PAL, px: [
    '.....bb..',
    '....b..b.',
    '...m....l',
    '..mm....l',
    '.mmm...l.',
    '.mmm.....',
    '..m......',
    '.m.m.....',
    'uuuuuuuuu',
  ] },
  // the step back: the plant and the band left behind
  postStep: { pal: PAL, px: [
    '......bb.',
    '..m...bb.',
    '.mmm.....',
    'llmm.d...',
    '..mm..d..',
    'll.m...d.',
    '..m.m....',
    '.m...m...',
    'uuuuuuuuu',
  ] },
  // the shoulder forward, the pressure cone ahead
  charge: { pal: PAL, px: [
    '.....l...',
    '..mm..l..',
    '.mmmm..l.',
    'mmmmmw..l',
    'mmmmmw..l',
    '.mmmm..l.',
    '..mm..l..',
    '.m..m.l..',
    'uuuuuuuuu',
  ] },
  // the hand high over the ball
  snatch: { pal: PAL, px: [
    '..w.w.w..',
    '..wwwww..',
    '...www...',
    '..bbbbb..',
    '..bbbbb..',
    '...bbb...',
    '....m....',
    '...mmm...',
    '..m.m.m..',
  ] },
  // the defender flattened under the rim
  nam: { pal: PAL, px: [
    'wwwwwwwww',
    '.k.....k.',
    '..kmmmk..',
    '...mmm...',
    '..mmmmm..',
    '...mmm...',
    '.........',
    'lllllllll',
    'uuuuuuuuu',
  ] },
  // one hand, the ball, a second body pulled in
  contactDunk: { pal: PAL, px: [
    '..bbb....',
    '..bbbm...',
    '....mm...',
    '...mmm.l.',
    '...mm..l.',
    'l..mm.ll.',
    '.l.m.m.l.',
    '..l....l.',
    'uuuuuuuuu',
  ] },
  // zone: a ball inside a ring of pressure
  zone: { pal: PAL, px: [
    '.mmmmmmm.',
    'm.......m',
    'm..bbb..m',
    'm.bbbbb.m',
    'm.bbbbb.m',
    'm..bbb..m',
    'm.......m',
    '.mmmmmmm.',
    'uuuuuuuuu',
  ] },
};
