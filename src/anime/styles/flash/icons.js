// FLASH HUD icons: 9x9 pixel art, '.' transparent (brief s.4). Palette: video research gold / white core / amber.
const PAL = { w: '#fffbe0', y: '#ffd23a', o: '#f57d19', a: '#8d4d0a', c: '#40c8f0', b: '#e0782a' };

export const ICONS = {
  // a bolt thrown forward
  dash: { pal: PAL, px: [
    '....wyy..',
    '...wyy...',
    '..wyy....',
    '.wyyyyy..',
    '....yyo..',
    '...yyo...',
    'c.yyo....',
    '.yyo.....',
    'cyo......',
  ] },
  // the zigzag: across and gone
  quickstep: { pal: PAL, px: [
    'yyyyyyw..',
    '.....yw..',
    '....yy...',
    '...yy....',
    '..yy.....',
    '.yy......',
    'wyyyyyyy.',
    '......yyo',
    '.......y.',
  ] },
  // the ball with a lateral streak
  shoot: { pal: PAL, px: [
    '.........',
    '....bbb..',
    '...baabb.',
    'w.ybabbab',
    'wyybbbbab',
    'w.ybabbab',
    '...baabb.',
    '....bbb..',
    '.........',
  ] },
  // a 4-point star glint (the video's steal flash)
  won: { pal: PAL, px: [
    '....w....',
    '....y....',
    '...yyy...',
    '.yyywyyy.',
    'wyywwwyyw',
    '.yyywyyy.',
    '...yyy...',
    '....y....',
    '....w....',
  ] },
  // zone: a ball with sparks
  zone: { pal: PAL, px: [
    'w.......w',
    '..bbbbb..',
    '.babbbab.',
    '.bbabab.y',
    'ybbbabbb.',
    '.bbabab.y',
    '.babbbab.',
    '..bbbbb..',
    'w...y...w',
  ] },
};
