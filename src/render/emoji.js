// Pixel-art emoji for the trash talk, drawn on the game's own pixel grid like the call-out font
// (render/pixelfont.js): each sprite is a 12x12 palette-indexed grid, two-tone (top rows lighter, bottom
// rows darker), with a 1-pixel dark outline and a hard drop shadow one pixel down-right added around it,
// cached as a 15x15 canvas at 1 canvas pixel = 1 game pixel. Faces share one round base and a set of
// eye / mouth / extra parts, so they read as one family. Presentation only: nothing here touches the game.
const S = 12, SIZE = S + 3, SPLIT = 6;          // sprite size, canvas size (outline + shadow), first bottom-tone row
const OUT = '#1b0f0a', SHADOW = '#00000080';

// palette: a char -> a colour, or [top rows, bottom rows]; '.' is empty. K is ink that gets no outline
// (motion lines, sound waves). In parts, '.' keeps what is underneath and '-' clears it.
const PALETTE = {
  k: OUT, K: OUT,
  F: ['#ffe066', '#ffb02e'],                    // face
  H: ['#ffd65e', '#f5a024'], h: ['#ffbf45', '#e08418'],   // hands (a second tone for the hand behind)
  W: ['#ffffff', '#d5dbe4'], w: '#ffffff',      // whites: eyes, bone, teeth
  g: ['#dde2e9', '#9ba5b4'], G: '#6f7a8a', d: ['#5d6474', '#3b404b'],   // metal / greys
  r: ['#ff6b5e', '#e02f2f'], m: '#5c1414', t: '#ff6f8e', p: '#ff7aa0',  // red, mouth, tongue, blush
  B: ['#bdf0ff', '#38b6ff'], b: ['#9fd8ff', '#3f8ff0'],   // tears / water, light blue
  c: ['#c8f4ff', '#62c2f5'], i: '#effcff', I: '#3a9fdd',  // cold face / ice front, ice top, ice side
  P: ['#ff9a6e', '#f0483a'], A: ['#ff8257', '#d92a2a'],   // hot face, angry face
  u: ['#c58cff', '#8445d6'],                    // devil / umbrella purple
  L: ['#ffa24d', '#e2611c'], n: '#4a1f0a',      // ball leather, seams
  f: ['#ff8a1f', '#f0381c'], O: '#ffa21f', Y: '#fff1a8', y: '#ffb000',  // flame, orange, pale yellow, yolk
  N: ['#eddcb5', '#b89260'], D: ['#c98a4a', '#8a5a2b'], C: ['#b0703e', '#74421f'],  // horn/straw, wood, coffin
  e: ['#7dffb0', '#18b85a'], E: '#0f7a3c',      // green, dark green
  a: ['#fff0a0', '#ffbe1a'], q: '#c98500',      // gold, dark gold
  s: ['#ffffff', '#c9d3e0'],                    // steam / cloud / wings
  z: ['#bdb5a8', '#857c6e'], Z: '#4f4a42',      // stone
  l: '#ff3d7f', o: '#d9781a',                   // nail polish, face crease
  v: ['#6aa8ff', '#2f5fd0'], V: '#1d3c8f',      // blue cloth
  S: ['#8494b5', '#4a5878'],                    // silhouette slate
  R: ['#e8744a', '#b84426'], M: '#e3cfa8',      // brick, mortar
  Q: ['#ffb8cc', '#f07a9c'], j: '#c24f72',      // brain, its folds
};
const NO_OUTLINE = new Set(['K']);

// ---- building blocks ----
const grid = (rows) => Array.from({ length: S }, (_, y) => [...(rows[y] || '').padEnd(S, '.').slice(0, S)]);
const blank = () => grid([]);
// a part is [y, x, rows]: stamped onto a grid ('.' keeps, '-' clears)
function put(g, [y, x, rows]) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const Y = y + j, X = x + i;
    if (ch !== '.' && Y >= 0 && X >= 0 && Y < S && X < S) g[Y][X] = ch === '-' ? '.' : ch;
  }));
  return g;
}
const comp = (g, ...parts) => parts.reduce((a, p) => put(a, p), g);
const recolor = (g, from, to) => g.map((r) => r.map((ch) => (ch === from ? to : ch)));
const over = (g, top) => g.map((r, y) => r.map((ch, x) => (top[y][x] !== '.' ? top[y][x] : ch)));
const flip180 = (g) => g.slice().reverse().map((r) => r.slice().reverse());
// where a hand / cloud (fg) lies over a face (bg), the face pixels touching it turn to ink: a drawn edge
function inlay(g, fg = 'Hh', bg = 'F') {
  const o = g.map((r) => r.slice());
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (fg.includes(g[y][x])) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (bg.includes((g[y + dy] || [])[x + dx])) o[y + dy][x + dx] = 'k';
  }
  return o;
}
// a tilt for pixel features: each column slides up or down (stair-stepped; unlike a rotation it keeps lines whole)
const tilt = (g, k) => g.map((r, y) => r.map((_, x) => { const sy = y - Math.round((S / 2 - 0.5 - x) * k); return sy >= 0 && sy < S ? g[sy][x] : '.'; }));
function rot(g, deg) {                           // nearest-neighbour turn about the centre
  const a = (deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), c = (S - 1) / 2;
  return g.map((r, y) => r.map((_, x) => {
    const dx = x - c, dy = y - c, sx = Math.round(ca * dx + sa * dy + c), sy = Math.round(-sa * dx + ca * dy + c);
    return sx >= 0 && sy >= 0 && sx < S && sy < S ? g[sy][sx] : '.';
  }));
}

const FACE = [
  '...FFFFFF...',
  '..FFFFFFFF..',
  '.FFFFFFFFFF.',
  'FFFFFFFFFFFF',
  'FFFFFFFFFFFF',
  'FFFFFFFFFFFF',
  'FFFFFFFFFFFF',
  'FFFFFFFFFFFF',
  'FFFFFFFFFFFF',
  '.FFFFFFFFFF.',
  '..FFFFFFFF..',
  '...FFFFFF...',
];
const face = (...parts) => comp(grid(FACE), ...parts);
const tinted = (tone, ...parts) => comp(recolor(grid(FACE), 'F', tone), ...parts);

const EYE = {
  dot: [4, 3, ['k....k', 'k....k']],
  happy: [4, 2, ['.k....k.', 'k.k..k.k']],          // ^ ^
  sad: [4, 2, ['..k..k..', 'kk....kk']],            // shut, sloping down and out
  squeeze: [3, 2, ['k......k', '.kk..kk.', 'k......k']],   // > <
  shut: [5, 2, ['kkk..kkk']],
  content: [4, 2, ['k.k..k.k', '.k....k.']],        // u u
  wide: [3, 2, ['WWW..WWW', 'WkW..WkW', 'WWW..WWW']],
  x: [3, 2, ['k.k..k.k', '.k....k.', 'k.k..k.k']],
  side: [4, 2, ['kkk..kkk', '..k....k']],           // heavy lids, looking off to the side
  up: [3, 2, ['kkk..kkk', 'WkW..WkW', 'WWW..WWW']], // rolled up
  angry: [2, 2, ['k......k', '.kk..kk.', '..k..k..', '..k..k..']],
};
const MOUTH = {
  smile: [7, 3, ['k....k', '.kkkk.']],
  grin: [7, 2, ['kkkkkkkk', 'kWWWWWWk', '.kmttmk.', '..kkkk..']],
  flat: [8, 4, ['kkkk']],
  frown: [8, 3, ['.kkkk.', 'k....k']],
  o: [7, 4, ['.kk.', 'kmmk', 'kmmk', '.kk.']],
  small: [8, 5, ['kk', 'kk']],
  teeth: [7, 2, ['kkkkkkkk', 'kWkWWkWk', 'kkkkkkkk']],
  smirk: [7, 4, ['....k', 'kkkk.']],
  tongue: [7, 3, ['kkkkkk', '.kttk.', '.kttk.', '..kk..']],
  yawn: [6, 4, ['.kk.', 'kmmk', 'kmmk', 'kttk', '.kk.']],
  wail: [7, 4, ['.kk.', 'kmmk', 'kttk', 'kkkk']],
  wavy: [8, 3, ['.kk..k', 'k..kk.']],
};
const BLUSH = [6, 1, ['pp......pp']];
const SWEAT = [0, 9, ['.B.', 'BBB', 'BBB', '.B.']];

// ---- the sprites ----
const SPRITES = {
  skull: () => grid([
    '...WWWWWW...',
    '.WWWWWWWWWW.',
    'WWWWWWWWWWWW',
    'WWWWWWWWWWWW',
    'WWkkkWWkkkWW',
    'WWkkkWWkkkWW',
    'WWWkkWWkkWWW',
    '.WWWWkkWWWW.',
    '..WWWWWWWW..',
    '..WWkWWkWW..',
    '..WWkWWkWW..',
    '...WWWWWW...',
  ]),
  sob: () => face(EYE.sad, MOUTH.wail, [6, 2, ['BB....BB', 'BB....BB', 'BB....BB', 'BB....BB', 'BB....BB', '.B....B.']]),
  joy: () => face(EYE.happy, MOUTH.grin, [3, 0, ['B..........B', 'BB........BB', 'B..........B']]),
  rofl: () => over(grid(FACE), tilt(comp(blank(), EYE.squeeze, MOUTH.grin, [2, 0, ['B..........B', 'BB........BB', '.B........B.']]), 0.4)),
  pointAtYou: () => grid([
    '............',
    '............',
    '.....HHHH.vv',
    'HHHHHHHHHHvv',
    'HYHHHHHHHHvv',
    '....HkkkkHvv',
    '....HHHHHHvv',
    '....HkkkkHvv',
    '....HHHHHHvv',
    '.....HHHHHvv',
    '............',
    '............',
  ]),
  eyes: () => grid([
    '............',
    '............',
    '.WWW....WWW.',
    'WWWWW..WWWWW',
    'WWWWW..WWWWW',
    'WWkkW..WWkkW',
    'WWkkW..WWkkW',
    'WWkkW..WWkkW',
    'WWWWW..WWWWW',
    'WWWWW..WWWWW',
    '.WWW....WWW.',
    '............',
  ]),
  shush: () => inlay(face([2, 1, ['kk....kk']], [3, 2, ['k......k', 'k......k']], [5, 4, ['.HH.', '.HH.', '.HH.', '.HH.', 'HHHH', 'HHHH', '.HH.']])),
  cold: () => tinted('c', EYE.dot, [2, 2, ['kk....kk']], MOUTH.teeth, [0, 3, ['wwwwww']], [1, 2, ['ww.ww.ww']]),
  hot: () => tinted('P', EYE.sad, MOUTH.tongue, [1, 0, ['.B........B.', 'BB........BB', 'BB........BB']]),
  fire: () => grid([
    '.....f......',
    '.....ff.....',
    '....fff..f..',
    '...fffff.ff.',
    '..ffffOffff.',
    '..fffOOOfff.',
    '.ffOOOOOOff.',
    '.ffOOYYOOff.',
    'ffOOYYYYOOff',
    'ffOYYYYYYOff',
    '.ffOYYYYOff.',
    '..ffffffff..',
  ]),
  cap: () => grid([
    '............',
    '............',
    '.....VV.....',
    '...vvvvvv...',
    '..vvvvVvvv..',
    '.vwwvvVvvvv.',
    '.vwwvvVvvvv.',
    '.vvvvvvVvvvv',
    'VVVVVVVVVVVV',
    '......VVVVVV',
    '............',
    '............',
  ]),
  moai: () => grid([
    '..zzzzzzzz..',
    '.zzzzzzzzzz.',
    '.zzzzzzzzzz.',
    '.ZZZZzzZZZZ.',
    '.zZZzzzzZZz.',
    '.zzzzZZzzzz.',
    '.zzzzZZzzzz.',
    '.zzzZZZZzzz.',
    '.zzzzzzzzzz.',
    '.zzZZZZZZzz.',
    '.zzzzzzzzzz.',
    '..zzzzzzzz..',
  ]),
  exhale: () => inlay(face(EYE.content, [8, 5, ['kk']], [6, 7, ['..ss.', '.ssss', 'sssss', '.ssss', '..ss.']]), 's'),
  cooked: () => grid([
    '............',
    '..dddddd....',
    '.dGGGGGGd...',
    'dGGWWWWGGd..',
    'dGWWWWWWGd..',
    'dGWWYyWWGddd',
    'dGWWyyWWGddd',
    'dGWWWWWGGd..',
    'dGGWWWGGGd..',
    '.dGGGGGGd...',
    '..dddddd....',
    '............',
  ]),
  eyebrow: () => face([1, 2, ['.kk.....', 'k..k....']], [3, 7, ['kkk']], [4, 3, ['k', 'k']], [5, 7, ['kk']], [8, 4, ['kkkk']]),
  smirk: () => face(EYE.side, MOUTH.smirk),
  salute: () => comp(inlay(face([5, 3, ['k....k', 'k....k']], [9, 4, ['kkkk']], [0, 0, ['HHH.........', 'HHHHH.......', '.HHHHHHH....', '...HHHHHH...']])), [1, 1, ['k', '.k', '..k']]),
  nails: () => grid([
    '....ll......',
    '.ll.ll.ll...',
    '.HH.HH.HH.ll',
    '.HH.HH.HH.HH',
    '.HH.HH.HH.HH',
    '.HHHHHHHHHHH',
    'HHHHHHHHHHHH',
    'HHHHHHHHHHH.',
    '.HHHHHHHHHH.',
    '..HHHHHHHH..',
    '...HHHHHH...',
    '...HHHHHH...',
  ]),
  goat: () => grid([
    'NN........NN',
    '.NN......NN.',
    '..NN....NN..',
    '...WWWWWW...',
    'WWWWWWWWWWWW',
    '.WWWkWWkWWW.',
    '...WWWWWW...',
    '...WWWWWW...',
    '...WWWWWW...',
    '...WkWWkW...',
    '....WWWW....',
    '.....gg.....',
  ]),
  yawn: () => face([4, 2, ['kkk..kkk']], MOUTH.yawn),
  clown: () => tinted('W', [1, 0, ['vv........vv', 'vvv......vvv', 'vv........vv']], [2, 3, ['v....v']], EYE.dot, [5, 5, ['rr', 'rr']], [8, 2, ['r......r', '.rrrrrr.']]),
  melt: () => grid([
    '............',
    '............',
    '....FFFF....',
    '..FFFFFFFF..',
    '.FFkFFFFkFF.',
    '.FFkFFFFkFF.',
    '.FFFFFFFFFF.',
    '.FkFFFFFFkF.',
    'FFFkkkkkkFFF',
    'FFFFFFFFFFFF',
    'FFFFFFFFFFFF',
    '.FF.FFFF.FF.',
  ]),
  angry: () => tinted('A', EYE.angry, MOUTH.frown),
  cursing: () => tinted('A', EYE.angry, [6, 1, ['kkkkkkkkkk', 'kwkwkYkrrk', 'kkwkkYkkrk', 'kwkwkkkrkk', 'kkkkkYkkkk']]),
  huff: () => face([2, 2, ['k......k', '.kk..kk.']], [5, 3, ['kk..kk']], [8, 4, ['.kk.', 'k..k']], [8, 0, ['ss........ss', 'sss......sss', '.s........s.']]),
  eyeroll: () => face(EYE.up, MOUTH.flat),
  unamused: () => face(EYE.side, MOUTH.frown),
  facepalm: () => grid([
    '...FFFFFF...',
    '..kHHHHkFF..',
    '.kHHHHHHkFF.',
    'kHHHHHHHHkFF',
    'kHHHHHHHkFFF',
    'kHHHHHHkFkkF',
    '.kHHHkkFFFFF',
    '.kHHkFFFFFFF',
    'kHHkFFkkkkFF',
    'kHHkFFFFFFF.',
    'kHHkFFFFFF..',
    'kHHk.FFFF...',
  ]),
  clap: () => grid([
    '.K...KK...K.',
    '..K......K..',
    '..HH....HH..',
    '.HHHH..HHHH.',
    '.HHHH..HHHH.',
    'HHHHH..HHHHH',
    'HHHHk..kHHHH',
    'HHHHH..HHHHH',
    '.HHHH..HHHH.',
    '.HHH....HHH.',
    '..HH....HH..',
    '..vv....vv..',
  ]),
  handshake: () => grid([
    '............',
    '............',
    '...HHHHh....',
    '..HHHHHhh...',
    '.vHkHkHhhr..',
    'vvHHHHHhhrr.',
    'vvvhhkhkhrrr',
    'vvv.hhhh.rrr',
    'vv.......rrr',
    'v.........rr',
    '............',
    '............',
  ]),
  hundred: () => grid([
    '............',
    '.r..rr...rr.',
    'rr.r..r.r..r',
    '.r.r..r.r..r',
    '.r.r..r.r..r',
    '.r.r..r.r..r',
    '.r..rr...rr.',
    '............',
    'rrrrrrrrrrr.',
    '............',
    '.rrrrrrrrrrr',
    '............',
  ]),
  pray: () => grid([
    '...K.HkH.K..',
    '.....HkH....',
    '.K..HHkHH..K',
    '....HHkHH...',
    '...HHHkHHH..',
    '...HHHkHHH..',
    '...HHHkHHH..',
    '...kHHkHHk..',
    '....HHkHH...',
    '...vvvkvvv..',
    '...vvvkvvv..',
    '...vvvkvvv..',
  ]),
  grimace: () => face(EYE.dot, MOUTH.teeth),
  flushed: () => face(EYE.wide, BLUSH, MOUTH.small),
  chef: () => grid([
    '.....HH.....',
    '....HHHH....',
    '.K..HkHH..K.',
    'K..HHkHHH..K',
    '...HkHHkH...',
    '..hhhHHkHH..',
    '..hhhhHHHH..',
    '..hhhhHHHH..',
    '...hhHHHH...',
    '....HHHH....',
    '....vvvv....',
    '....vvvv....',
  ]),
  broom: () => grid([
    '..........DD',
    '.........DD.',
    '........DD..',
    '.......DD...',
    '......DD....',
    '....rrr.....',
    '...rrrr.....',
    '..NNNNN.....',
    '.NNNNNNN....',
    'NNkNNkNN....',
    'NkNNkNN.....',
    'NNNNN.......',
  ]),
  trash: () => grid([
    '....gggg....',
    '.gggggggggg.',
    '.GGGGGGGGGG.',
    '..gggggggg..',
    '..ggGggGgg..',
    '..ggGggGgg..',
    '..ggGggGgg..',
    '..ggGggGgg..',
    '..ggGggGgg..',
    '..ggGggGgg..',
    '..gggggggg..',
    '...gggggg...',
  ]),
  camera: () => grid([
    '..........Y.',
    '.........YwY',
    '..ddd.....Y.',
    '.ddddd......',
    'dddddddddddd',
    'ddddggggdddd',
    'dddgbbbbgddd',
    'dddgbwbbgddd',
    'dddgbbbbgddd',
    'ddddggggdddd',
    'dddddddddddd',
    '............',
  ]),
  sleep: () => grid([
    '.........bbb',
    '..........b.',
    '.........bbb',
    '.....bbbb...',
    '.......b....',
    '......b.....',
    '.....bbbb...',
    'bbbbb.......',
    '...b........',
    '..b.........',
    '.b..........',
    'bbbbb.......',
  ]),
  ice: () => grid([
    '............',
    '...iiiiiiiii',
    '..iiiiiiiiiI',
    '.iiiiiiiiiII',
    'cccccccccIII',
    'cwcccccccIII',
    'cwcccccccIII',
    'cccccccccIII',
    'cccccccccIII',
    'cccccccccII.',
    'cccccccccI..',
    'ccccccccc...',
  ]),
  target: () => comp(grid([
    '...rrrrrr...',
    '..rrrrrrrr..',
    '.rrWWWWWWrr.',
    'rrWWWWWWWWrr',
    'rrWWrrrrWWrr',
    'rrWWrrrrWWrr',
    'rrWWrrrrWWrr',
    'rrWWrrrrWWrr',
    'rrWWWWWWWWrr',
    '.rrWWWWWWrr.',
    '..rrrrrrrr..',
    '...rrrrrr...',
  ]), [0, 6, ['....bb', '....bb', '...k..', '..k...', '.k....', 'k.....']]),
  devil: () => tinted('u', [0, 0, ['u..........u', 'uu........uu', '.u........u.']], EYE.angry, [7, 2, ['k......k', '.kWWWWk.', '..kkkk..']]),
  muscle: () => grid([
    '.......HHH..',
    '......HHHHH.',
    '......HkHkH.',
    '.......HHHH.',
    '........HHH.',
    '...HHH..HHH.',
    '..HHHHH.HHH.',
    '.HHHHHHkHHH.',
    'HHHHHHHHHHH.',
    'HHHHHHHHHH..',
    'HHHHHHHHH...',
    '.HHHHHH.....',
  ]),
  crown: () => grid([
    '............',
    '.Y...YY...Y.',
    '.a...aa...a.',
    '.aa..aa..aa.',
    '.aaa.aa.aaa.',
    '.aaaaaaaaaa.',
    '.aaaarraaaa.',
    '.abaarraaba.',
    '.aaaaaaaaaa.',
    '.qqqqqqqqqq.',
    '.qqqqqqqqqq.',
    '............',
  ]),
  shrug: () => grid([
    '....FFFF....',
    '...FFFFFF...',
    'H..FkFFkF..H',
    'HH.FFFFFF.HH',
    '.H.FkkkkF.H.',
    '.HH.FFFF.HH.',
    '..HHvvvvHH..',
    '...vvvvvv...',
    '...vvvvvv...',
    '...vvvvvv...',
    '...vvvvvv...',
    '............',
  ]),
  cool: () => face([3, 0, ['kkkkkkkkkkkk', '.kGkk..kGkk.', '..kk....kk..']], MOUTH.smile),
  peek: () => comp(inlay(face([2, 0, ['.HH.HH', 'HHH.HH', 'HHH.HH', 'HHHHHH', 'HHHHHH', 'HHHHHH', 'HHHHHHH', '.HHHHHH', '..HHHHH', '...HHHH']])),
    [3, 3, ['W', 'k']], [3, 7, ['WWW', 'WkW', 'WWW']], [8, 8, ['kk']]),
  dizzy: () => face(EYE.x, MOUTH.o),
  wow: () => face([2, 2, ['.kk..kk.']], EYE.dot, MOUTH.o),
  mindblown: () => grid([
    '..OO.OO.OO..',
    '.OYYOYYOYYO.',
    'OYwwYwwYwwYO',
    'OYwwwwwwwwYO',
    '.OOYYYYYYOO.',
    'FFFOOOOOOFFF',
    'FWWWFFFFWWWF',
    'FWkWFFFFWkWF',
    'FFFFFkkFFFFF',
    '.FFFkmmkFFF.',
    '..FFFkkFFF..',
    '...FFFFFF...',
  ]),
  wave: () => grid([
    '.......HH...',
    '.K..HH.HH.HH',
    'K...HH.HH.HH',
    '.K..HH.HH.HH',
    'K...HHHHHHHH',
    '...HHHHHHHHH',
    '...HHHHHHHHH',
    '...HHHHHHHHH',
    '....HHHHHHH.',
    '.....HHHHHH.',
    '.....HHHHH..',
    '.....HHHHH..',
  ]),
  oldman: () => face([1, 7, ['w']], [2, 4, ['oooo']], [3, 2, ['gg....gg']], [4, 0, ['g..k....k..g', 'gg.k....k.gg', 'gg........gg', 'g..gggggg..g', '..g......g..']]),
  ball: () => grid([
    '...LLnLL....',
    '..LnLnLnL...',
    '.LnLLnLLnL..',
    'LnLLLnLLLnL.',
    'LnLLLnLLLnL.',
    'nnnnnnnnnnn.',
    'LnLLLnLLLnL.',
    'LnLLLnLLLnL.',
    '.LnLLnLLnL..',
    '..LnLnLnL...',
    '...LLnLL....',
    '............',
  ]),
  question: () => grid([
    '...rrrrrr...',
    '..rrrrrrrr..',
    '..rr....rr..',
    '........rr..',
    '.......rrr..',
    '......rrr...',
    '.....rrr....',
    '.....rr.....',
    '.....rr.....',
    '............',
    '.....rr.....',
    '.....rr.....',
  ]),
  exclaim: () => grid([
    '....rrrr....',
    '....rrrr....',
    '....rrrr....',
    '....rrrr....',
    '.....rr.....',
    '.....rr.....',
    '.....rr.....',
    '.....rr.....',
    '............',
    '.....rr.....',
    '.....rr.....',
    '............',
  ]),
  speaking: () => grid([
    '..SSSS......',
    '.SSSSSS.....',
    'SSSSSSSS..w.',
    'SSSSSSSS...w',
    'SSSSSSSSS..w',
    'SSSSSSSS.w.w',
    'SSSSSSS....w',
    'SSSSSSSS..w.',
    '.SSSSSS.....',
    '..SSSS......',
    '..SSSS......',
    '..SSSS......',
  ]),
  // the second batch (talk library)
  lock: () => grid([
    '....gggg....',
    '...gggggg...',
    '..gg....gg..',
    '..gg....gg..',
    '..gg....gg..',
    '.aaaaaaaaaa.',
    '.aaaaaaaaaa.',
    '.aaaakkaaaa.',
    '.aaaakkaaaa.',
    '.aaaakkaaaa.',
    '.aaaaaaaaaa.',
    '.qqqqqqqqqq.',
  ]),
  brick: () => grid([
    '............',
    'RRRRRMRRRRRR',
    'RRRRRMRRRRRR',
    'MMMMMMMMMMMM',
    'RRMRRRRRRMRR',
    'RRMRRRRRRMRR',
    'MMMMMMMMMMMM',
    'RRRRRMRRRRRR',
    'RRRRRMRRRRRR',
    'MMMMMMMMMMMM',
    'RRMRRRRRRMRR',
    'RRMRRRRRRMRR',
  ]),
  smileTear: () => face(EYE.happy, MOUTH.smile, [6, 9, ['B', 'B', 'B']]),
  sweatSmile: () => face(EYE.happy, MOUTH.grin, SWEAT),
  neutral: () => face(EYE.dot, [8, 3, ['kkkkkk']]),
  upsideDown: () => flip180(face(EYE.dot, MOUTH.smile)),
  woozy: () => face([4, 3, ['k', 'k']], [5, 7, ['kk']], BLUSH, MOUTH.wavy),
  nerd: () => face([3, 0, ['kkkkk..kkkkk', 'kWWWkkkkWWWk', 'kWkWk..kWkWk', 'kkkkk..kkkkk']], [8, 3, ['kkkkkk', '.kWWk.', '..kk..']]),
  zany: () => face([3, 2, ['WWW', 'WkW', 'WWW']], [5, 7, ['kkk']], MOUTH.tongue),
  sleeping: () => face(EYE.content, [8, 5, ['kk']], [0, 8, ['bbbb', '..b.', '.b..', 'bbbb']]),
  mic: () => grid([
    '.......ggg..',
    '......ggggg.',
    '......gGgGg.',
    '......ggggg.',
    '.......ggg..',
    '......dd....',
    '.....dd.....',
    '....dd......',
    '...dd.......',
    '..dd........',
    '.dd.........',
    '............',
  ]),
  coffin: () => grid([
    '...CCCCCC...',
    '..CCCCCCCC..',
    '.CCCCaaCCCC.',
    '.CCCaaaaCCC.',
    '.CCCCaaCCCC.',
    '..CCCaaCCC..',
    '..CCCaaCCC..',
    '..CCCCCCCC..',
    '...CCCCCC...',
    '...CCCCCC...',
    '....CCCC....',
    '....CCCC....',
  ]),
  headstone: () => grid([
    '...zzzzz....',
    '.zzzzzzzzz..',
    'zzzzzzzzzzz.',
    'zZZzzZzZZzz.',
    'zZzZzZzZzZz.',
    'zZZzzZzZZzz.',
    'zZzZzZzZzzz.',
    'zzzzzzzzzzz.',
    'zzzzzzzzzzz.',
    'zzzzzzzzzzz.',
    'eeeeeeeeeeee',
    '.e.e.e.e.e.e',
  ]),
  brain: () => grid([
    '............',
    '...QQQQQQ...',
    '.QQjjQQjjQQ.',
    'QQjQQjjQQjQQ',
    'QjQQjQQjQQjQ',
    'QQjjQQjQjjQQ',
    'QjQQjjQQQQjQ',
    'QQjQQQjjQjQQ',
    '.QQjjQQQjQQ.',
    '..QQQQQQQQ..',
    '......QQ....',
    '............',
  ]),
  baby: () => face([0, 5, ['kk', '.k']], EYE.dot, BLUSH, [7, 4, ['.vv.', 'vwwv', '.vv.']]),
  money: () => grid([
    'ss........ss',
    'sss......sss',
    '.sss....sss.',
    '..eeeeeeee..',
    '.eEeeEEeeEe.',
    '.eeeEeeeeee.',
    '.eeeeEEeeee.',
    '.eeeeeeEeee.',
    '.eEeeEEeeEe.',
    '..eeeeeeee..',
    '............',
    '............',
  ]),
  rain: () => grid([
    '...ggg.gg...',
    '..gggggggg..',
    '.gggggggggg.',
    'gggggggggggg',
    'gggggggggggg',
    '.gggggggggg.',
    '............',
    '..B...B...B.',
    '.B...B...B..',
    '............',
    '...B...B....',
    '..B...B.....',
  ]),
  umbrella: () => grid([
    '.B...uu...B.',
    '...uuuuuu...',
    '.uuuuuuuuuu.',
    'uuuuuuuuuuuu',
    'uuuuuuuuuuuu',
    'u..uu.d.uu.u',
    '......d.....',
    '......d.....',
    '......d.....',
    '......d.....',
    '...d..d.....',
    '....dd......',
  ]),
  alarm: () => grid([
    '.rr......rr.',
    'rrr......rrr',
    'rr.rrrrrr.rr',
    '..rWWWWWWr..',
    '.rWWWkWWWWr.',
    '.rWWWkWWWWr.',
    '.rWWWkkkWWr.',
    '.rWWWWWWWWr.',
    '.rWWWWWWWWr.',
    '..rWWWWWWr..',
    '...rrrrrr...',
    '..r......r..',
  ]),
  handOverMouth: () => comp(inlay(face([1, 2, ['.kk..kk.']], EYE.wide, [6, 2, ['..HHHHH.', '.HHHHHHH', 'HHHHHHHH', 'HHHHHHHH', '.HHHHHHH', '..HHHHH.']])), [8, 2, ['kk']], [10, 3, ['kk']]),
  thumbsUp: () => grid([
    '.....HH.....',
    '....HHH.....',
    '....HHH.....',
    '...HHHH.....',
    'vvHHHHHHHHH.',
    'vvHHHHkkkkHH',
    'vvHHHHHHHHHH',
    'vvHHHHkkkkHH',
    'vvHHHHHHHHH.',
    'vvHHHHkkkkH.',
    'vvHHHHHHHH..',
    '............',
  ]),
  weary: () => face([2, 2, ['..k..k..', 'kk....kk']], [5, 2, ['kkk..kkk']], [7, 3, ['.kkkk.', 'kmmmmk', 'kmttmk', '.kkkk.']]),
  scream: () => inlay(comp(grid(FACE).map((r, y) => (y < 4 ? r.map((ch) => (ch === 'F' ? 'c' : ch)) : r)),
    [3, 2, ['WWW..WWW', 'WkW..WkW', 'WWW..WWW']], [7, 4, ['.kk.', 'kmmk', 'kmmk', 'kmmk', '.kk.']],
    [6, 0, ['H..........H', 'HH........HH', 'HHH......HHH', 'HHH......HHH', '.HH......HH.']]), 'H', 'Fc'),
  sweatDrops: () => grid([
    '..B.........',
    '.BB.........',
    '.BwB....B...',
    'BBBB...BB...',
    'BBBB...BwB..',
    '.BB...BBBB..',
    '......BBBB..',
    '...B...BB...',
    '..BB........',
    '..BwB.......',
    '.BBBB.......',
    '..BB........',
  ]),
  smile: () => face(EYE.happy, BLUSH, MOUTH.smile),
};

// ---- emoji -> sprite (fully-qualified forms first; bare and gendered forms point to the same sprite) ----
const TABLE = [
  ['💀', 'skull', '☠️', '☠'], ['😭', 'sob'], ['😂', 'joy'], ['🤣', 'rofl'], ['🫵', 'pointAtYou'], ['👀', 'eyes'],
  ['🤫', 'shush'], ['🥶', 'cold'], ['🥵', 'hot'], ['🔥', 'fire'], ['🧢', 'cap'], ['🗿', 'moai'], ['😮‍💨', 'exhale'],
  ['🍳', 'cooked'], ['🤨', 'eyebrow'], ['😏', 'smirk'], ['🫡', 'salute'], ['💅', 'nails'], ['🐐', 'goat'], ['🥱', 'yawn'],
  ['🤡', 'clown'], ['🫠', 'melt'], ['😡', 'angry', '😠'], ['🤬', 'cursing'], ['😤', 'huff'], ['🙄', 'eyeroll'],
  ['😒', 'unamused'], ['🤦', 'facepalm', '🤦‍♂️', '🤦‍♀️'], ['👏', 'clap'], ['🤝', 'handshake'], ['💯', 'hundred'],
  ['🙏', 'pray'], ['😬', 'grimace'], ['😳', 'flushed'], ['🤌', 'chef'], ['🧹', 'broom'], ['🗑️', 'trash', '🗑'],
  ['📸', 'camera'], ['💤', 'sleep'], ['🧊', 'ice'], ['🎯', 'target'], ['😈', 'devil'], ['💪', 'muscle'], ['👑', 'crown'],
  ['🤷', 'shrug', '🤷‍♂️', '🤷‍♀️'], ['😎', 'cool'], ['🫣', 'peek'], ['😵', 'dizzy', '😵‍💫'], ['😮', 'wow'],
  ['🤯', 'mindblown'], ['👋', 'wave'], ['👴', 'oldman'], ['🏀', 'ball'], ['❓', 'question', '❔', '❓️'],
  ['❗', 'exclaim', '❕', '❗️'], ['🗣️', 'speaking', '🗣'],
  ['🔒', 'lock'], ['🧱', 'brick'], ['🥲', 'smileTear'], ['😅', 'sweatSmile'], ['😐', 'neutral'], ['🙃', 'upsideDown'],
  ['🥴', 'woozy'], ['🤓', 'nerd'], ['🤪', 'zany'], ['😴', 'sleeping'], ['🎤', 'mic'], ['⚰️', 'coffin', '⚰'],
  ['🪦', 'headstone'], ['🧠', 'brain'], ['👶', 'baby'], ['💸', 'money'], ['🌧️', 'rain', '🌧'], ['☔', 'umbrella', '☔️'],
  ['⏰', 'alarm', '⏰️'], ['🫢', 'handOverMouth'],
  ['👍', 'thumbsUp'], ['😩', 'weary', '😫'], ['😱', 'scream'], ['💦', 'sweatDrops'], ['😊', 'smile'],
];
export const EMOJI = {};
for (const [ch, name, ...alt] of TABLE) for (const c of [ch, ...alt]) EMOJI[c] = name;
export const EMOJI_LIST = TABLE.map((t) => t[0]);

// skin tones, gender signs and variation selectors fall back to the plain sprite ('👏🏽' -> '👏')
function nameOf(ch) {
  if (ch == null) return null;
  const s = String(ch);
  if (EMOJI[s]) return EMOJI[s];
  const t = s.replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/\u200D[\u2640\u2642]\uFE0F?/g, '').replace(/[\uFE0E\uFE0F]/g, '');
  return EMOJI[t] || null;
}
export function hasEmoji(ch) { return nameOf(ch) !== null; }

// ---- drawing ----
const colorAt = (ch, y) => { const p = PALETTE[ch]; return Array.isArray(p) ? p[y < SPLIT ? 0 : 1] : p; };
function render(g) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const x = c.getContext('2d');
  const solid = (i, j) => i >= 0 && j >= 0 && i < S && j < S && g[j][i] !== '.' && !NO_OUTLINE.has(g[j][i]);
  // outline: every empty pixel touching the sprite (canvas = sprite + 1), its shadow one down-right, then the art
  const edge = [];
  for (let j = -1; j <= S; j++) for (let i = -1; i <= S; i++) {
    if (solid(i, j)) continue;
    let near = false;
    for (let dj = -1; dj <= 1 && !near; dj++) for (let di = -1; di <= 1 && !near; di++) near = solid(i + di, j + dj);
    if (near) edge.push([i, j]);
  }
  x.fillStyle = SHADOW; for (const [i, j] of edge) if (!solid(i + 1, j + 1)) x.fillRect(i + 2, j + 2, 1, 1);
  x.fillStyle = OUT; for (const [i, j] of edge) x.fillRect(i + 1, j + 1, 1, 1);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const ch = g[j][i];
    if (ch === '.') continue;
    const col = colorAt(ch, j);
    if (!col) continue;
    x.fillStyle = col; x.fillRect(i + 1, j + 1, 1, 1);
  }
  return c;
}
const cache = new Map();
// the sprite for an emoji as a 15x15 canvas (12x12 art + outline + shadow), cached; null if we have none
export function emojiCanvas(ch) {
  const name = nameOf(ch);
  if (!name) return null;
  let c = cache.get(name);
  if (!c) { c = render(SPRITES[name]()); cache.set(name, c); }
  return c;
}
// a DOM element showing it at `px` screen pixels per game pixel (nearest-neighbour, crisp), like pixelEl
export function emojiEl(ch, px) {
  const src = emojiCanvas(ch);
  if (!src) return null;
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
  c.className = 'px';
  c.style.width = `${(src.width * px).toFixed(1)}px`; c.style.height = `${(src.height * px).toFixed(1)}px`;
  return c;
}
// every sprite in one canvas, `cols` to a row (for reviewing the set)
export function emojiSheet(cols = 10) {
  const cell = SIZE + 1, rows = Math.ceil(EMOJI_LIST.length / cols);
  const c = document.createElement('canvas');
  c.width = cols * cell + 1; c.height = rows * cell + 1;
  const x = c.getContext('2d');
  EMOJI_LIST.forEach((ch, k) => x.drawImage(emojiCanvas(ch), 1 + (k % cols) * cell, 1 + Math.floor(k / cols) * cell));
  return c;
}
