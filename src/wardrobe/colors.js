// Colourways for the wardrobe. Every garment picks its colours from a role (the outfit's main colour, a
// neutral, an accent, the team colours) or from a fixed list of its own (denim washes, khaki, straw).
// Saturated pixel-art colours in the game's own range (looks.js TOPS), lighter and brighter at the beach,
// earthier in the forest, darker at night.

// named lists (a garment can name one as its colour source)
export const C = {
  // Miami pastels and brights (the beach default)
  miami: ['#ff8fb1', '#7fd8d0', '#ffd36e', '#c6a8ff', '#ff9a6a', '#9fe0a8', '#8ec9ff', '#fff3d6', '#ff6f9a', '#36b5ad'],
  // loud: neon and primaries (hype, trash talkers, creators, streetballers)
  loud: ['#c8ff3a', '#ff3fa4', '#3ff0ff', '#ff7a1a', '#ff4f5a', '#ffe14d', '#7a5cff', '#2fd67a'],
  // muted: what the quiet ones wear
  muted: ['#45475a', '#5a5f6e', '#6e6a62', '#3d4a5c', '#5c4a52', '#4a5a4a', '#8a8478'],
  // neutrals (bottoms, shoes, basics)
  neutral: ['#1f2030', '#f5f3ee', '#9a9aa6', '#45475a', '#22305a', '#efe6d2', '#c9b48a'],
  black: ['#1f2030', '#26283a'],
  white: ['#f5f3ee', '#fffaf0'],
  heather: ['#9a9aa6', '#b4b4be', '#7e7f8c'],
  cream: ['#efe6d2', '#f5ecd8', '#fff3d6'],
  khaki: ['#c9b48a', '#b8a070', '#d8c8a0', '#8a7a5a'],
  brown: ['#6a4a30', '#8a5a3a', '#4a3424'],
  olive: ['#6b6e3a', '#5a6a3a', '#7a7a4a'],
  navy: ['#22305a', '#1d2848'],
  // the forest: earth, pine, rust, sand
  earth: ['#6b6e3a', '#8a5a3a', '#c9a77a', '#3f5a46', '#7a6a5a', '#b0473a', '#5a4a3a', '#a89060', '#2f4a3a'],
  // denim washes
  denim: ['#8fb0d8', '#6f94c4', '#4f78b0', '#3a5a90', '#2c4470'],
  denimBlack: ['#33343e', '#45464f'],
  // work and safety
  hivis: ['#d8ff2a', '#ff8a1a'],
  scrubs: ['#36a5a0', '#2f5a9a', '#22305a', '#7a2a4a', '#4a8a6a', '#8a6ab0'],
  // things with their own colours
  straw: ['#e8d29a', '#d8c080'],
  gold: ['#ffd24a'],
  silver: ['#d8dde8'],
  skinTone: ['#f6d2b5'],
  lens: ['#1a1424', '#2a1a3a', '#3a1a1a', '#1a2a3a', '#4a2a10'],
  lensLoud: ['#ff4fa0', '#3ff0ff', '#ffb000', '#7a5cff'],
};

// team / school colour pairs [main, trim] (school tees, team shorts, jerseys, varsity jackets): colours
// only, no real team marks
export const TEAMS = [
  ['#b8202e', '#1f2030'], ['#f08a24', '#1f6b4a'], ['#1f3a8a', '#ffc65a'], ['#2a7a4a', '#f5f3ee'],
  ['#5a2a8a', '#ffc65a'], ['#e8e4dc', '#1f2030'], ['#d8323c', '#f5f3ee'], ['#0f8f8f', '#ff6f9a'],
  ['#1f2030', '#ffc65a'], ['#2f5fd0', '#f5f3ee'], ['#7a2a3a', '#efe6d2'], ['#9a9aa6', '#1f3a8a'],
];

// prints: a base and the colours painted over it
export const PRINTS = {
  tropical: [['#2a7a5a', '#7fd36c', '#ff6f9a'], ['#f5f3ee', '#36b5ad', '#ff9a4d'], ['#1f2a4a', '#7fd8d0', '#ffd36e'], ['#ff8fb1', '#2a7a5a', '#fff3d6']],
  airbrush: [['#ff6f9a', '#ffc65a', '#36b5ad'], ['#36b5ad', '#c6a8ff', '#ffe14d'], ['#7a5cff', '#ff3fa4', '#3ff0ff'], ['#ff7a1a', '#ffe14d', '#ff3fa4']],
  plaid: [['#b8202e', '#1f2030', '#e8e4dc'], ['#2f5a3a', '#1f2030', '#c9b48a'], ['#22305a', '#5a7ab0', '#e8e4dc'], ['#8a5a3a', '#efe6d2', '#1f2030'], ['#7a2a3a', '#45475a', '#ffc65a']],
  camo: [['#5a6a3a', '#3f4a2a', '#8a7a4a'], ['#7a7a7a', '#4a4a4a', '#b4b4b4']],
  graphic: [['#f5f3ee', '#ff4f5a', '#1f2030'], ['#1f2030', '#ffe14d', '#ff6f9a'], ['#9a9aa6', '#2f5fd0', '#f5f3ee'], ['#fff3d6', '#36b5ad', '#ff9a4d']],
};

// a whole outfit's palette: main, neutral and accent lists, set by the fit and the person
//   tone: 'miami' | 'loud' | 'muted' | 'earth' | 'neutral'; night darkens; the forest goes earthy
export function paletteFor(tone, { map = 'beach', night = false } = {}) {
  let main = C[tone] || C.miami, accent = tone === 'muted' ? C.neutral : C.loud;
  if (map === 'forest' && tone !== 'loud') { main = [...C.earth, ...C.muted.slice(0, 3)]; accent = ['#b0473a', '#ffc65a', '#36b5ad', '#ff9a4d']; }
  if (night && tone !== 'loud') main = [...C.muted, ...C.black, ...C.navy, ...main.slice(0, 3)];
  return { main, neutral: C.neutral, accent };
}
