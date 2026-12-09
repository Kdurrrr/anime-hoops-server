// KIRA HUD icons: 9x9 pixel art, '.' transparent. Palette: request §15 (dark crimson, blood red, deep violet, black,
// parchment white). Abstract marks only (the standing art rule: no faces, eyes, creatures, logo-like shapes or
// vehicles): written strokes, a pulse line, streaks, a jagged bolt, a ring.
const PAL = { r: '#e0283c', m: '#b3122b', h: '#ff8a8a', v: '#4b1f6e', k: '#2a1c22', p: '#efe6d2' };

export const ICONS = {
  // a written stroke over a page line, a red mark at its end
  writtenFate: { pal: PAL, px: [
    '.........',
    '......pp.',
    '.....pp..',
    '....pp...',
    '...pp....',
    '..pp...r.',
    '.p....rhr',
    '.......r.',
    'kkkkkkkkk',
  ] },
  // a pulse line that spikes and then goes flat
  heartAttack: { pal: PAL, px: [
    '.........',
    '...r.....',
    '...r.....',
    '..r.r....',
    'mm..r.mmm',
    '....r.m..',
    '.....r...',
    '.........',
    '.........',
  ] },
  // a long straight streak with a bright head
  deathDrive: { pal: PAL, px: [
    '.........',
    '.........',
    'vv.......',
    'mmmmmmhh.',
    'rrrrrrrhp',
    'mmmmmmhh.',
    'vv.......',
    '.........',
    '.........',
  ] },
  // two heavy parallel streaks into a burst on the floor
  causeOfDeath: { pal: PAL, px: [
    '.........',
    'mm.....h.',
    'mmmm..h.h',
    '.mmmmm.h.',
    '...mmmm..',
    '.mm..mmm.',
    'mmmm..mh.',
    '.......h.',
    'kkkkkkkkk',
  ] },
  // a thin jagged bolt over a dark floor
  newWorld: { pal: PAL, px: [
    '.....h...',
    '....r....',
    '...r.....',
    '...rr....',
    '....r....',
    '...r.....',
    '..r......',
    'vvvvvvvvv',
    'kkkkkkkkk',
  ] },
  // a vertical line striking down into a ring
  finalJudgment: { pal: PAL, px: [
    '....p....',
    '....p....',
    '....p....',
    '....h....',
    '..mmrmm..',
    '.m..r..m.',
    '.m.....m.',
    '..mmmmm..',
    '.........',
  ] },
  // the Zone: three short strokes converging on a dot
  manipulator: { pal: PAL, px: [
    'r.......r',
    '.r.....r.',
    '..m...m..',
    '.........',
    '....h....',
    '.........',
    '....m....',
    '....r....',
    '....r....',
  ] },
};
