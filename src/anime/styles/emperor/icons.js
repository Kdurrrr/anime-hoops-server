// EMPEROR HUD icons: 9x9 pixel art, '.' transparent. Palette: directive 5.2 crimson / scarlet / blood / white / gold.
const PAL = { w: '#fff1f2', s: '#ff3151', r: '#dc153a', b: '#780d2d', g: '#ffc951', k: '#350c20' };

export const ICONS = {
  // the eye over a backward arrow (Emperor's Dribble)
  dribble: { pal: PAL, px: [
    '..rrrrr..',
    '.r.www.r.',
    'r.wsssw.r',
    '.r.www.r.',
    '..rrrrr..',
    '.........',
    '..s......',
    '.sssssss.',
    '..s......',
  ] },
  // a false route left, the real one right (Emperor Drive)
  drive: { pal: PAL, px: [
    '.......s.',
    '......ss.',
    'b...sssss',
    '.b...ss..',
    '..b..s...',
    '...b.....',
    '....w....',
    '...www...',
    '....w....',
  ] },
  // a backward streak and the ball (Emperor's Fade)
  fade: { pal: PAL, px: [
    '......rr.',
    '.....rssr',
    '.....rssr',
    '......rr.',
    '.........',
    'ssss.....',
    '.bbbb....',
    'ssss.....',
    '.........',
  ] },
  // a forceful straight pass (Ultimate Pass)
  upass: { pal: PAL, px: [
    '.........',
    '..r......',
    '.rsr.....',
    'rswsrrrrr',
    '.rsr..s.s',
    '..r....s.',
    '.........',
    '.........',
    '.........',
  ] },
  // the eye linked to the rim (Forced Shot)
  forced: { pal: PAL, px: [
    '.sssssss.',
    '..s...s..',
    '...sss...',
    '.........',
    '....w....',
    '...r.r...',
    '..r.w.r..',
    '...r.r...',
    '....r....',
  ] },
  // the ball coming back into a rising hand (Ultimate Layup)
  ulayup: { pal: PAL, px: [
    '....rr...',
    '...rssr..',
    '...rssr..',
    '....rr...',
    '..w...w..',
    '..w...w..',
    '..wwwww..',
    '...www...',
    '....w....',
  ] },
  // the red-outlined stance and a raised hand (Emperor's Reach)
  reach: { pal: PAL, px: [
    '....w....',
    '...www...',
    '....w....',
    'r..www..r',
    '.r..w..r.',
    '..rwwwr..',
    '...w.w...',
    '..r...r..',
    '.r.....r.',
  ] },
  // the ball through two legs (Nutmeg)
  nutmeg: { pal: PAL, px: [
    '..w...w..',
    '..w...w..',
    '..w...w..',
    '.w.....w.',
    '.w.rr..w.',
    'w.rssr..w',
    '..rssr...',
    '...rr....',
    '.........',
  ] },
  // a ring with a hard edge (Emperor's Defense)
  defense: { pal: PAL, px: [
    '..rrrrr..',
    '.r.....r.',
    'r..sss..r',
    'r.s...s.r',
    'r.s.w.s.r',
    'r.s...s.r',
    'r..sss..r',
    '.r.....r.',
    '..rrrrr..',
  ] },
  // the crown (the ultimate, "Emperor.")
  emperor: { pal: PAL, px: [
    '.........',
    'g...g...g',
    'gg.ggg.gg',
    'ggggggggg',
    'gwgggggwg',
    'ggggggggg',
    '.rrrrrrr.',
    '.sssssss.',
    '.........',
  ] },
  // the eye (Emperor Vision)
  vision: { pal: PAL, px: [
    '.........',
    '..rrrrr..',
    '.rsssssr.',
    'rss.w.ssr',
    'rs.www.sr',
    'rss.w.ssr',
    '.rsssssr.',
    '..rrrrr..',
    '.........',
  ] },
};
