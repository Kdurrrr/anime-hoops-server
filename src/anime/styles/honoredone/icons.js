// HONORED ONE HUD icons: 9x9 pixel art, '.' transparent. Palette: royal blue, cyan, white-blue core (Blue), scarlet,
// crimson (Red), violet, magenta, white-purple (Purple), dark (request 11 §22). Plain marks and objects only (the
// standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { b: '#3A6BFF', c: '#5CE6FF', w: '#E6F7FF', r: '#FF2B3C', k: '#8C0A20', v: '#9B3CFF', m: '#E23CFF', p: '#F7E8FF', d: '#160A2E', o: '#E8873A' };

export const ICONS = {
  // Lapse Dribble: a ball, a thin blue curve passing a small dark bar
  lapseDribble: { pal: PAL, px: [
    '.........',
    '.....ccb.',
    '...cb....',
    '..c...d..',
    '.c....d..',
    '.c....d..',
    'oo.......',
    'oo.......',
    '.........',
  ] },
  // Lapse Shot: a ball at the end of a bowed curve
  lapseShot: { pal: PAL, px: [
    '......oo.',
    '......oo.',
    '.....b...',
    '....c....',
    '...c.....',
    '...c.....',
    '....b....',
    '.....bb..',
    '.........',
  ] },
  // Lapse Pull: a white-blue core, lines drawn in to it from one side
  lapsePull: { pal: PAL, px: [
    '.........',
    'b...c....',
    '.b..c..b.',
    '..bcwcb..',
    'cccwwwbbb',
    '..bcwcb..',
    '.b..c..b.',
    'b...c....',
    '.........',
  ] },
  // Reversal Dribble: a zigzag of red strokes, the last one a dash
  reversalDribble: { pal: PAL, px: [
    '.........',
    'r.....kk.',
    '.r...k...',
    '..r.k....',
    '...k.....',
    '..k.r....',
    '.k...r...',
    'k.....rrp',
    '.........',
  ] },
  // Hollow Dash: a blue core and a red core meeting into a violet streak
  hollowDash: { pal: PAL, px: [
    '.bb......',
    'bwb......',
    '.bb.vvvmp',
    '...vvvmpp',
    '.rr.vvvmp',
    'rwr......',
    '.rr......',
    '.........',
    '.........',
  ] },
  // Maximum Dribble: a large blue ring with marks drawn in, a ball under it
  maximumDribble: { pal: PAL, px: [
    '..bbbbb..',
    '.b..c..b.',
    'b..cwc..b',
    'b.cwwwc.b',
    'b..cwc..b',
    '.b..c..b.',
    '..bbbbb..',
    '...oo....',
    '...oo....',
  ] },
  // Hollow Shot: a white-purple core with a violet ring and a thick trail
  hollowShot: { pal: PAL, px: [
    '.........',
    '.....mmm.',
    '....mppvm',
    'vvvvmpppm',
    'dvvvmppvm',
    '.....mmm.',
    '.........',
    '.........',
    '.........',
  ] },
  // Infinity Dunk: a dark square field with white points and a rim bar
  infinityDunk: { pal: PAL, px: [
    'ddddddddd',
    'dw.d.d.wd',
    'd.d.oo.dd',
    'dd.doo.dd',
    'd.kkkkk.d',
    'dw.d...wd',
    'd.d.d.d.d',
    'dd.d.w.dd',
    'ddddddddd',
  ] },
};
