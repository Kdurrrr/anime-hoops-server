// IZURE HUD icons: 9x9 pixel art, '.' transparent. Palette: neon blue, cyan, electric violet, pale white, indigo
// (request 11 §15, refined from the showcase). Abstract marks only (the standing art rule: no creatures, faces, eyes
// or logo-like shapes).
const PAL = { w: '#EEF4FF', b: '#2E9BFF', c: '#5FF0FF', v: '#9A5CFF', d: '#24206A', y: '#FFE45C' };

export const ICONS = {
  // Instinct I: one sharp streak and a single pip
  instinct1: { pal: PAL, px: [
    '.........',
    '.........',
    '......c..',
    '.....cw..',
    'bbbbcww..',
    '.....cw..',
    '......c..',
    '.........',
    '.v.......',
  ] },
  // Instinct II: a zigzag of streaks, two pips
  instinct2: { pal: PAL, px: [
    '.......w.',
    '......c..',
    '..b..c...',
    '.b.bc....',
    'b...b..c.',
    '.....b.w.',
    '......bc.',
    '.........',
    '.v.v.....',
  ] },
  // Instinct III: three stacked streaks breaking into a burst, three pips
  instinct3: { pal: PAL, px: [
    'bbbb..w.w',
    '.......w.',
    'bbbbbcwww',
    '.......w.',
    'bbbb..w.w',
    '.........',
    '..v......',
    '.........',
    '.v.v.v...',
  ] },
  // Fast Step: a long streak with a forked violet tip
  fastStep: { pal: PAL, px: [
    '.........',
    '......v..',
    '.....v...',
    'dbbbbccww',
    '.....v...',
    '......v..',
    '.......v.',
    '.........',
    '.........',
  ] },
  // Last Push: a ring of short dashes around a centre mark (the evasive dribble), an exit arrow
  lastPush: { pal: PAL, px: [
    '..c.c.c..',
    '.c.....c.',
    'c.......w',
    '....b...w',
    'c..bwb.ww',
    '....b...w',
    'c.......w',
    '.c.....c.',
    '..c.c.c..',
  ] },
  // Fakeout: arrows pointing opposite ways with a centre bar
  fakeout: { pal: PAL, px: [
    '.........',
    '.v.......',
    'vvvvv....',
    '.v.......',
    '....w....',
    '.......c.',
    '....ccccc',
    '.......c.',
    '.........',
  ] },
  // Try Harder: three bars rising, with a yellow spark at the top
  tryHarder: { pal: PAL, px: [
    '.......y.',
    '......yby',
    '.......b.',
    '....c..b.',
    '....c..b.',
    '.v..c..b.',
    '.v..c..b.',
    '.v..c..b.',
    'ddddddddd',
  ] },
};
