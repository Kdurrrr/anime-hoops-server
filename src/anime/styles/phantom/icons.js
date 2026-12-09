// PHANTOM HUD icons: 9x9 pixel art, '.' transparent. Palette: directive 08 §8.2 (cyan, ice, deep blue, pale white).
const PAL = { w: '#e6faff', c: '#54d8f1', i: '#a7e8ff', d: '#255b8c', t: '#3dabb9', g: '#698b9c' };

export const ICONS = {
  // a fading silhouette: solid on one side, dissolving into dots on the other
  first: { pal: PAL, px: [
    '...ii....',
    '...ic.t..',
    '..ccc..t.',
    '.cic.t...',
    '..cc..t..',
    '..cc.t...',
    '.c.c...t.',
    '.c..c.t..',
    'dd..dd...',
  ] },
  // a ghost left behind and the body already past it
  drive: { pal: PAL, px: [
    '......ww.',
    '.t...wcc.',
    'ttt..ccc.',
    '.t..cic..',
    'ttt.ccc..',
    '.t.t.cc..',
    't.t.c..c.',
    '...c...c.',
    '..dd..dd.',
  ] },
  // the ball and its thin straight trail
  bullet: { pal: PAL, px: [
    '.........',
    '.....iii.',
    '....icwci',
    't.ttcwwcc',
    'ttttcccwc',
    't.ttcccci',
    '....icci.',
    '.....ii..',
    '.........',
  ] },
  // a lob arc to the rim
  oop: { pal: PAL, px: [
    '...ccc...',
    '..c...c..',
    '.c.....w.',
    '.c....www',
    'i......w.',
    'i.....ddd',
    'i......d.',
    'w........',
    'w........',
  ] },
};
