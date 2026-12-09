// POPSTAR HUD icons: 9x9 pixel art, '.' transparent. Palette: stage pink, cyan, violet, gold, guitar wood. Objects,
// lines and light only (no figures, no faces, no creatures, no logo-like marks).
const PAL = { p: '#ff4fb4', m: '#c0247e', c: '#4fe0ff', v: '#7a4cff', d: '#2a1250', w: '#fbf6ff', g: '#ffd35a', o: '#e0782c', b: '#a0522d', k: '#3a1d0f' };

export const ICONS = {
  // a ball at the top of a looping arc (the flip) over a rim line
  flipDunk: { pal: PAL, px: [
    '...ppp...',
    '..p...p..',
    '.p..oo.p.',
    '.p.oooo..',
    '....oo...',
    '.........',
    '..ggggg..',
    '...g.g...',
    '.........',
  ] },
  // a ball with two sound arcs flung off to one side
  musicFling: { pal: PAL, px: [
    '.........',
    '......c..',
    '..oo...c.',
    '.oooo..c.',
    '.oooo..c.',
    '..oo...c.',
    '.....pc..',
    '....p....',
    '.........',
  ] },
  // a guitar: body, neck, a pink pick-guard
  soulStrings: { pal: PAL, px: [
    '.......kk',
    '......kk.',
    '.....k...',
    '..bbk....',
    '.bbpbb...',
    '.bpbbb...',
    '.bbbbb...',
    '..bbb....',
    '.........',
  ] },
  // the guitar swung down, a gold impact line under it
  guitarSlam: { pal: PAL, px: [
    'kk.......',
    '.kk......',
    '...k.....',
    '....kbb..',
    '...bbpbb.',
    '...bbbbb.',
    '....bbb..',
    '.gggggggg',
    '.........',
  ] },
  // a beam: a bright vertical column with violet edges
  beam: { pal: PAL, px: [
    '...vwv...',
    '...vwv...',
    '...cwc...',
    '...cwc...',
    '..vcwcv..',
    '..vcwcv..',
    '.vccwccv.',
    'ppppppppp',
    '.........',
  ] },
  // a note-like stack of three pulse rings (sound, not a symbol)
  melodical: { pal: PAL, px: [
    '.........',
    '..ppppp..',
    '.p.....p.',
    'p..ccc..p',
    'p.c...c.p',
    'p..ccc..p',
    '.p.....p.',
    '..ppppp..',
    '.........',
  ] },
};
