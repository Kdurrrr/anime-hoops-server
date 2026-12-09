// SKARP HUD icons: 9x9 pixel art, '.' transparent. Palette: white-hot, electric yellow, deep orange, contour black,
// pale cyan. Lines, bolts and light only (no figures, no faces, no creatures, no logo-like marks).
const PAL = { w: '#f4faff', y: '#ffe143', o: '#ff982e', k: '#111217', c: '#bfefff', s: '#3a3f4c', b: '#e8862a' };

export const ICONS = {
  // a sideways bolt swung through a ball: the ball knocked off the line of the swing
  slap: { pal: PAL, px: [
    '.......bb',
    '......bob',
    '.kk....bb',
    'kwyk.....',
    '.kwyyk...',
    '...kwyyk.',
    '....kwyk.',
    '.....kk..',
    '.........',
  ] },
  // a zigzag of three legs (the drive and its cut) ending in a spark
  swarm: { pal: PAL, px: [
    '.......w.',
    '......wyw',
    '.....y.w.',
    '....y....',
    '.yyy.....',
    '..y......',
    '...y.....',
    'oyy......',
    '.........',
  ] },
  // a ball with a bolt through it rising to the rim
  rumble: { pal: PAL, px: [
    '..oooooo.',
    '...s..s..',
    '.....w...',
    '....wy...',
    '..bbyb...',
    '.bowbob..',
    '.bbybbb..',
    '..bbbb...',
    '.........',
  ] },
  // one thin white line, long yellow branches off it: the dash
  dash: { pal: PAL, px: [
    '.........',
    '..y......',
    '...y...y.',
    'wwwwwwwwk',
    '....y..y.',
    '.....y...',
    '..c......',
    '.........',
    '.........',
  ] },
  // a long bolt from one corner to a burst at the other: across the court in an instant
  clap: { pal: PAL, px: [
    'w........',
    '.w.......',
    '.yw......',
    '...yw....',
    '..y.yw...',
    '.....yw.y',
    '......wyw',
    '.....ywww',
    '......yw.',
  ] },
};
