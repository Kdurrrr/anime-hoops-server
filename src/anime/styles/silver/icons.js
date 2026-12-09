// SILVER HUD icons: 9x9 pixel art, '.' transparent. Palette: toxic green, deep green, silver-white, steel, deep violet
// (request 11 §17 and the rework's observed green). Plain objects and marks only (the standing art rule: no
// creatures, faces, eyes or logo-like shapes).
const PAL = { g: '#3DFF8A', d: '#14A050', w: '#E8ECF2', s: '#A8AEB8', v: '#9A6AD0', k: '#5B2A86' };

export const ICONS = {
  // Skyhand: an open hand high over a ball knocked sideways (a streak)
  skyhand: { pal: PAL, px: [
    '.w.w.w...',
    '.wwwww...',
    '..www....',
    '..www.ss.',
    '.......s.',
    'ggggg.ss.',
    '......s..',
    '.........',
    'kkk...kkk',
  ] },
  // Juggernaut: a long green streak ending in a small hop arc
  juggernaut: { pal: PAL, px: [
    '.........',
    '......ww.',
    '.....w..w',
    '.........',
    'ggggggg..',
    'dddddd...',
    '.........',
    '.kkkkkkk.',
    '.........',
  ] },
  // Silver Push: two blocks pressed together, pressure marks
  silverPush: { pal: PAL, px: [
    '.........',
    '.ww.v.ss.',
    '.ww.v.ss.',
    '.wwwvvss.',
    '.ww.v.ss.',
    '.ww.v.ss.',
    '.........',
    '.kkkkkkk.',
    '.........',
  ] },
  // Push Fade: a backward arrow and a ball arcing up
  pushFade: { pal: PAL, px: [
    '......ww.',
    '.....w..w',
    '....w....',
    '...w.....',
    '.g.......',
    'gggggg...',
    '.g.......',
    '.........',
    '.kkkkk...',
  ] },
  // Dribble Push: a forward green streak past a grey block
  dribblePush: { pal: PAL, px: [
    '..ss.....',
    '..ss.....',
    '.........',
    'ggggggg..',
    'dddddddg.',
    'ggggggg..',
    '.........',
    '.....ss..',
    '.....ss..',
  ] },
  // Dirty Shove: a short heavy push line hitting a mark, chips flying
  dirtyShove: { pal: PAL, px: [
    '......w..',
    '.....w.w.',
    'kkkk.....',
    'vvvvvw...',
    'kkkk.....',
    '.....w.w.',
    '......w..',
    '.........',
    '.........',
  ] },
  // Titan Smash: a ring with a downward bolt through it, cracks below
  titanSmash: { pal: PAL, px: [
    '....w....',
    '....w....',
    '.sssgsss.',
    '..s.g.s..',
    '...sgs...',
    '....g....',
    '.d.ggg.d.',
    '..d...d..',
    '.d.....d.',
  ] },
  // Earthshake: an upward streak over ground cracks
  earthshake: { pal: PAL, px: [
    '....w....',
    '...www...',
    '....g....',
    '....g....',
    '....g....',
    '...ggg...',
    'kkkkkkkkk',
    '.k..k..k.',
    'k..k.k..k',
  ] },
  // Monster Ascend: a tall column and a ball at its top
  monsterAscend: { pal: PAL, px: [
    '...ww....',
    '...ww....',
    '.........',
    '...gg....',
    '...gg....',
    '..vggv...',
    '..vggv...',
    '.vvggvv..',
    'kkkkkkkk.',
  ] },
  // Silver Posterizer: a ring and a heavy downward arc over a small block
  posterizer: { pal: PAL, px: [
    'ww.......',
    '.ww......',
    '..wwg....',
    '....gg...',
    '.sssssss.',
    '..s.g.s..',
    '...sss...',
    '.....kk..',
    '.....kk..',
  ] },
};
