// PLAYMAKER HUD icons: 9x9 pixel art, '.' transparent. Palette: teal, turquoise, white, deep blue-green (request 11
// §14). Abstract marks only (the standing art rule: no creatures, faces, eyes or logo-like shapes).
const PAL = { w: '#F2FFFC', t: '#1FC8B4', q: '#5CF2E0', d: '#0B5E5A', k: '#062624', o: '#FF9A3A' };

export const ICONS = {
  // Nutmeg: an arch (the legs) with a low bounce line passing under it and a curve swinging round the side
  nutmeg: { pal: PAL, px: [
    '..qqq....',
    '.q...q...',
    'q..dd.q..',
    '..d..d...',
    '..d..d...',
    '..d..d...',
    'w.....t..',
    '.ww.tt.ww',
    '...t...w.',
  ] },
  // Alley Oop: a throw line up to a board bar, then down to a rising mark
  alleyOop: { pal: PAL, px: [
    '......www',
    '.....q.w.',
    '....q..w.',
    '...q...t.',
    '..q....t.',
    '.q....t..',
    't....t...',
    '.........',
    'dd...ddd.',
  ] },
  // Push Off: a forward tick, a stop bar and three chevrons stepping back
  pushOff: { pal: PAL, px: [
    '.......w.',
    '......ww.',
    '.o.....w.',
    'o..o...w.',
    '.o..o..w.',
    'o..o...w.',
    '.o.....w.',
    '......ww.',
    'tttttttt.',
  ] },
};
