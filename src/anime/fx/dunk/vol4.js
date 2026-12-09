// fx/dunk/vol4.js - the impact compositions of the 45 Styles vol IV (request 14 s.19) plus the request-14 upgrades of
// Star, Giant and Emperor. Pure data. Each Style picks a deliberate combination (s.12: not everything at random):
//
//   crack   the fracture pattern (crater.js -> cracks4.js): its direction pattern and its major fracture count
//   cp      the crater composition (s.19 "crater architecture"):
//             dep     depression shape: round perfect oval shallow deep terrace square diamond star5 crescent scallop
//                     twin lopsided pit poly
//             depth   0.5 (a shallow scrape) .. 1.6 (a pit): number and darkness of the depth shades
//             edge    raised-edge geometry: slab thick clean spike blocks plow lip none
//             stretch / shift   oval stretch along (or across: negative) the dunk and a shift of the hole along it (x Rd)
//             delay   impact delay: seconds between the rim contact (flash at 0) and the ground giving way
//             build   seconds the crater takes to open (0.28 is the old default); elastic: it overshoots and settles
//             life    lifetime multiplier; debV / debUp debris launch speed / height; dustLife slow dust; skew fragment
//                     size distribution (> 1: a few big pieces, < 1: many small ones)
//             sec     secondary pressure events [{ at (s after the delay), s (radius x), w (width x), shake (px) }]
//             freeze  [t0, t1]: debris hangs in the air between t0 and t1 (time manipulation)
//             flash   the contact flash shape: disc slit square cross ring small star
//   k4      the Style's own animated marks (marks4.js): shock shapes, secondary pressure, residual energy, air bursts
//   own     true: its marks REPLACE the shared jagged ring and pressure wave (vol IV); false: they add to them
//   p4      particle features (particles.js spawnStyle4): float freeze orbit pillar knives cards digital stars notes
//           wisps poof smoke crawl feathers chunks skid stream slowdust bounce blast motes puffs goo thump scatter
//   sfx     the audio accent (fx/sfx.js ACCENT4); the accent's timing follows cp.delay and cp.sec
export function vol4Variants(N, SH) {
  const S = (id, o) => ({
    ...N, id, sfx: id, k4: id, own: true, p4: [], shape: SH.SHARD, shapeP: 0.2, ...o,
    frame: o.frame || { bg: o.hot, sil: o.dark, lines: o.main },
    cp: { dep: 'round', depth: 1, edge: 'slab', delay: 0, build: 0.28, life: 1, debV: 1, debUp: 1, dustLife: 1, skew: 1, sec: [], freeze: null, flash: 'disc', stretch: 1, shift: 0, ...(o.cp || {}) },
  });
  return {
    // ---------------------------------------------------------------- request 11
    chuck: S('chuck', { main: '#FF8A1F', hot: '#FFFDF4', deep: '#C2401A', dark: '#5A2410', alt: '#FFC83A', crack: 'lopsided', wobble: 1.2, p4: ['bounce'],
      cp: { dep: 'lopsided', edge: 'slab', build: 0.2, life: 0.9, debV: 1.1, sec: [{ at: 0.24, s: 0.6, w: 0.7, shake: 1.2 }, { at: 0.42, s: 0.35, w: 0.5, shake: 0.6 }] } }),
    clutch: S('clutch', { main: '#D8283A', hot: '#FFF4EE', deep: '#7A1020', dark: '#2A2426', alt: '#FF7A2E', crack: 'cross', rMul: 0.85, thick: 0.9, wobble: 0.2, dustMul: 0.6, sparkMul: 0.6, fragMul: 0.7, energyP: 0.25,
      cp: { dep: 'perfect', edge: 'clean', build: 0.12, life: 0.75, flash: 'cross' } }),
    quick: S('quick', { main: '#E8307A', hot: '#FFFFFF', deep: '#6A1030', dark: '#2a0a18', alt: '#FFC6D8', crack: 'skid', wobble: 0.4, ribbonMul: 1.6, p4: ['stream'],
      cp: { dep: 'oval', stretch: 1.9, shift: 0.35, depth: 0.8, edge: 'slab', build: 0.1, life: 0.8, debV: 1.3, debUp: 0.6, flash: 'slit' } }),
    fetch: S('fetch', { main: '#2F8A4A', hot: '#F4FFF4', deep: '#14381F', dark: '#0a1c10', alt: '#D8F5DC', crack: 'rake', p4: ['scatter'],
      cp: { dep: 'round', edge: 'slab', delay: 0.04, debV: 1.25, debUp: 0.5 } }),
    playmaker: S('playmaker', { main: '#1FC8B4', hot: '#F2FFFC', deep: '#C2501A', dark: '#3a1808', alt: '#FF9A3A', crack: 'route', wobble: 0.3, energyP: 0.6,
      cp: { dep: 'round', edge: 'slab', life: 1 } }),
    izure: S('izure', { main: '#2E9BFF', hot: '#EEF4FF', deep: '#9A5CFF', dark: '#140a2e', alt: '#FFE45C', crack: 'zigzag', energyP: 0.7, sparkMul: 1.3,
      cp: { dep: 'round', edge: 'slab', build: 0.08, life: 0.85, flash: 'square' } }),
    basketballunc: S('basketballunc', { main: '#E8B44A', hot: '#EFE6CF', deep: '#A07848', dark: '#6B4423', alt: '#FFB070', crack: 'poke', dustMul: 1.6, energyP: 0.2, p4: ['slowdust'],
      cp: { dep: 'pit', depth: 1.2, edge: 'lip', delay: 0.1, dustLife: 1.5, debV: 0.8 } }),
    silver: S('silver', { main: '#A8AEB8', hot: '#E8ECF2', deep: '#26242A', dark: '#121114', alt: '#3DFF8A', crack: 'heavy', shape: SH.SHARD, thick: 1.6, rMul: 1.05, fragMul: 0.8, fragSize: 1.7, dustMul: 1.5, energyP: 0.25, sparkMul: 0.6, bass: 1.4, heavy: true, p4: ['chunks'],
      frame: { bg: '#121114', sil: '#E8ECF2', lines: '#A8AEB8' },
      cp: { dep: 'deep', depth: 1.6, edge: 'thick', delay: 0.05, life: 1.15, debV: 0.7, debUp: 0.75, skew: 1.8, sec: [{ at: 0.3, s: 1.2, w: 1.6, shake: 4 }] } }),
    perfection: S('perfection', { main: '#9BFF3C', hot: '#FBFFF0', deep: '#0F6B3A', dark: '#082814', alt: '#FFD23C', crack: 'symmetric', wobble: 0, thick: 0.9, dustMul: 0.4, fragMul: 0.5, sparkMul: 0.7, energyP: 1,
      cp: { dep: 'perfect', edge: 'clean', build: 0.2, life: 0.9, skew: 0.6, flash: 'star' } }),
    chrollo: S('chrollo', { main: '#E0203C', hot: '#FFE6EA', deep: '#6A0F24', dark: '#0C0610', alt: '#5A2A86', crack: 'compress', energyP: 0.5, p4: ['freeze'],
      frame: { bg: '#0C0610', sil: '#FFE6EA', lines: '#E0203C' },
      cp: { dep: 'round', depth: 1.1, edge: 'slab', freeze: [0.12, 0.62] } }),
    tatlis: S('tatlis', { main: '#9B5CFF', hot: '#f0e6ff', deep: '#2A1048', dark: '#08060C', alt: '#D0203A', crack: 'ink', wobble: 1.3, energyP: 0.35, dust: ['#2a2234', '#16121c'], p4: ['wisps'],
      frame: { bg: '#08060C', sil: '#f0e6ff', lines: '#9B5CFF' },
      cp: { dep: 'round', depth: 1.5, edge: 'none', dustLife: 1.3 } }),
    basketballgod: S('basketballgod', { main: '#FFC92E', hot: '#FFF8E6', deep: '#B87A0E', dark: '#3a2604', alt: '#FF9A1F', crack: 'terrace', rMul: 1.15, thick: 1.3, fragMul: 1.2, ribbonMul: 1.6, energyP: 0.6, p4: ['pillar'],
      cp: { dep: 'terrace', depth: 1.3, edge: 'thick', life: 1.2, sec: [{ at: 0.1, s: 1.15, w: 1.2, shake: 2.5 }, { at: 0.22, s: 1.35, w: 1.4, shake: 3 }], flash: 'star' } }),
    honoredone: S('honoredone', { main: '#5CE6FF', hot: '#F7E8FF', deep: '#9B3CFF', dark: '#10082a', alt: '#FF2B3C', crack: 'pinch', wobble: 0.3, energyP: 0.6, p4: ['pull'],
      cp: { dep: 'perfect', depth: 1.2, edge: 'clean', delay: 0.14, build: 0.1, flash: 'ring' } }),
    curseking: S('curseking', { main: '#B0102A', hot: '#FFE3E3', deep: '#6E0A1C', dark: '#0B0506', alt: '#3A0712', crack: 'slash', wobble: 0, energyP: 0.5, sparkMul: 0.8,
      frame: { bg: '#0B0506', sil: '#FFE3E3', lines: '#B0102A' },
      cp: { dep: 'poly', depth: 1.2, edge: 'slab', delay: 0.06, flash: 'slit' } }),
    psychic: S('psychic', { main: '#FF4FD8', hot: '#FFF4FD', deep: '#9A5CFF', dark: '#3A1466', alt: '#9FF4FF', crack: 'ripple', wobble: 0.4, dustMul: 0.6, p4: ['float'],
      cp: { dep: 'shallow', depth: 0.7, edge: 'clean', build: 0.4, life: 1.05 } }),
    switcher: S('switcher', { main: '#A879FF', hot: '#F4EEFF', deep: '#5B2A9E', dark: '#2B0A10', alt: '#C8323C', crack: 'twin', energyP: 0.45,
      cp: { dep: 'twin', edge: 'slab', sec: [{ at: 0.12, s: 0.8, w: 0.8, shake: 1.5 }] } }),
    // ---------------------------------------------------------------- request 12
    ghost: S('ghost', { main: '#78FFB5', hot: '#f0fff7', deep: '#2f8f66', dark: '#0e2a1e', alt: '#ccffe6', crack: 'wisp', thick: 0.6, dustMul: 0.5, fragMul: 0.6, energyP: 0.8, p4: ['wisps'], dust: ['#d8f5e8', '#a8d0bf'],
      cp: { dep: 'round', depth: 0.6, edge: 'none', build: 0.35, life: 0.9 } }),
    cyber: S('cyber', { main: '#27F2FF', hot: '#e8fcff', deep: '#2a3a4a', dark: '#05070c', alt: '#EDFF42', crack: 'grid', shape: SH.BLOCK, shapeP: 0.6, wobble: 0, energyP: 0.6, sparkMul: 1.2, p4: ['digital'],
      cp: { dep: 'square', edge: 'blocks', build: 0.14, flash: 'square' } }),
    spider: S('spider', { main: '#FF2A3D', hot: '#ffffff', deep: '#8a1020', dark: '#1a0408', alt: '#e6ecf5', crack: 'web', thick: 0.7, wobble: 0.1, energyP: 0.2,
      cp: { dep: 'round', edge: 'slab' } }),
    symbiote: S('symbiote', { main: '#A5A0C9', hot: '#f2f2f8', deep: '#29213B', dark: '#121928', alt: '#6a5f9a', crack: 'sinew', wobble: 0.8, energyP: 0.3, dust: ['#3a3448', '#22202e'], p4: ['goo'],
      cp: { dep: 'round', depth: 1.3, edge: 'lip', life: 1.1 } }),
    rubberman: S('rubberman', { main: '#ffb43c', hot: '#fff8ee', deep: '#e8323c', dark: '#4a1a10', alt: '#ffe2a8', crack: 'scallop', wobble: 0.5, energyP: 0.2, dust: ['#fffaf0', '#e8e2d8'], p4: ['puffs'],
      cp: { dep: 'scallop', depth: 0.9, edge: 'lip', build: 0.5, elastic: true } }),
    vampire: S('vampire', { main: '#e2b23c', hot: '#fff0a0', deep: '#7a5a14', dark: '#0c0b0e', alt: '#d8f0d8', crack: 'daggers', shape: SH.KNIFE, shapeP: 0.5, wobble: 0, energyP: 0.5, p4: ['knives'],
      frame: { bg: '#0c0b0e', sil: '#fff0a0', lines: '#e2b23c' },
      cp: { dep: 'perfect', edge: 'slab', freeze: [0.1, 0.5] } }),
    kira: S('kira', { main: '#e0283c', hot: '#ffe9e9', deep: '#B3122B', dark: '#2a0408', alt: '#ff8a8a', crack: 'blast2', energyP: 0.4, dustMul: 1.3, p4: ['blast'],
      cp: { dep: 'round', depth: 1.2, edge: 'slab', delay: 0.32, build: 0.12, debV: 1.3 } }),
    scarymonster: S('scarymonster', { main: '#B6E34A', hot: '#f2f4e8', deep: '#2F6B3A', dark: '#0e200f', alt: '#c9a23a', crack: 'swipe', energyP: 0.35,
      cp: { dep: 'round', edge: 'plow', delay: 0.16 } }),
    valentine: S('valentine', { main: '#f07aae', hot: '#fff6fa', deep: '#a0386a', dark: '#2a0a1c', alt: '#e8c25a', crack: 'seams', energyP: 0.3,
      cp: { dep: 'round', edge: 'slab' } }),
    judgement: S('judgement', { main: '#f2c14e', hot: '#fff6e0', deep: '#C8962E', dark: '#4a2e1a', alt: '#ffb347', crack: 'square', wobble: 0, thick: 1.2, energyP: 0.45,
      cp: { dep: 'square', depth: 1.2, edge: 'thick', delay: 0.08, sec: [{ at: 0.18, s: 1.1, w: 1.2, shake: 2 }], flash: 'square' } }),
    johnny: S('johnny', { main: '#F2C230', hot: '#fff8ec', deep: '#a07a10', dark: '#1c0f2a', alt: '#f4b8c8', crack: 'goldspiral', wobble: 0, energyP: 0.7, p4: ['orbit'],
      cp: { dep: 'perfect', edge: 'clean', flash: 'ring' } }),
    dealer: S('dealer', { main: '#E0408A', hot: '#fff4fa', deep: '#6a2c8c', dark: '#2a0c30', alt: '#e8c25a', crack: 'fan', shape: SH.CARD, shapeP: 0.55, wobble: 0.1, energyP: 0.35, p4: ['cards'],
      cp: { dep: 'diamond', stretch: 1.3, edge: 'clean' } }),
    eclipse: S('eclipse', { main: '#9c86e8', hot: '#f4f2ff', deep: '#6b3fa8', dark: '#1a1030', alt: '#b9bcd0', crack: 'crescent', wobble: 0.1, energyP: 0.5,
      cp: { dep: 'crescent', edge: 'slab' } }),
    genius: S('genius', { main: '#39FF7A', hot: '#f2fff6', deep: '#1fb45a', dark: '#062012', alt: '#5cf2ff', crack: 'polar', thick: 0.6, wobble: 0, dustMul: 0.6, energyP: 0.35,
      cp: { dep: 'perfect', edge: 'clean', build: 0.18, sec: [{ at: 0.1, s: 0.8, w: 0.5 }, { at: 0.2, s: 1.0, w: 0.5 }] } }),
    luka: S('luka', { main: '#E8B84A', hot: '#fffaf0', deep: '#8a6a20', dark: '#1a1410', alt: '#e0e0e0', crack: 'natural', energyP: 0, sparkMul: 0.3, dustMul: 1.2, p4: ['skid'],
      cp: { dep: 'round', edge: 'slab', life: 0.9, flash: 'small' } }),
    // ---------------------------------------------------------------- request 13
    air: S('air', { main: '#e32948', hot: '#f8f8ff', deep: '#7a0f24', dark: '#15161d', alt: '#fff0b5', crack: 'feather', thick: 0.6, wobble: 0.2, dustMul: 0.5, fragMul: 0.55, sparkMul: 0.8, energyP: 0.15, ribbonMul: 1.8, p4: ['feathers'],
      cp: { dep: 'perfect', depth: 0.8, edge: 'clean', build: 0.12, life: 0.7, debUp: 0.7, flash: 'cross' } }),
    king: S('king', { main: '#e0b02c', hot: '#fff1b8', deep: '#7d3fb0', dark: '#2a1040', alt: '#ff9f1a', crack: 'plow', thick: 1.3, fragSize: 1.2, energyP: 0.35, heavy: false,
      cp: { dep: 'oval', stretch: 1.35, shift: 0.4, edge: 'plow', depth: 1.1, debV: 1.15, sec: [{ at: 0.14, s: 0.9, w: 1.3, shake: 2 }] } }),
    goat: S('goat', { main: '#f2c230', hot: '#fff3b0', deep: '#2f63e0', dark: '#0c1a40', alt: '#9cc8ff', crack: 'arcs', rMul: 0.9, wobble: 0.2, energyP: 0.55,
      cp: { dep: 'round', edge: 'clean', build: 0.1, life: 0.8 } }),
    alien: S('alien', { main: '#5cff8a', hot: '#f4fff8', deep: '#1f8a44', dark: '#0a2014', alt: '#c8fbff', crack: 'crop', wobble: 0, dustMul: 0.5, energyP: 0.6, p4: ['motes'],
      cp: { dep: 'perfect', depth: 0.9, edge: 'none', build: 0.3 } }),
    kingnyc: S('kingnyc', { main: '#f58426', hot: '#fbfbf7', deep: '#a04c10', dark: '#10203a', alt: '#5fb0ee', crack: 'lateral', energyP: 0.4, p4: ['skid'],
      cp: { dep: 'oval', stretch: -1.6, edge: 'slab' } }),
    joker: S('joker', { main: '#bf00ff', hot: '#f2efe6', deep: '#2a0f40', dark: '#12061c', alt: '#39ff14', crack: 'scatter', wobble: 1.5, energyP: 0.4, p4: ['smoke'], dust: ['#6a3a8a', '#3a1a50'],
      cp: { dep: 'star', edge: 'spike', delay: 0.12 } }),
    referee: S('referee', { main: '#f4f4f0', hot: '#ffffff', deep: '#6e747b', dark: '#141416', alt: '#e8c25a', crack: 'stripes', wobble: 0, energyP: 0.2,
      cp: { dep: 'round', edge: 'clean', sec: [{ at: 0.14, s: 0.7, w: 0.6, shake: 1 }] } }),
    unclesam: S('unclesam', { main: '#d8283a', hot: '#fff4cc', deep: '#2a4ad8', dark: '#0a1440', alt: '#f6f6f2', crack: 'star5', shape: SH.STAR, shapeP: 0.4, wobble: 0.1, energyP: 0.5, p4: ['stars'],
      cp: { dep: 'star5', edge: 'slab', flash: 'star' } }),
    lazyworker: S('lazyworker', { main: '#f2d23c', hot: '#fff6c8', deep: '#f08a24', dark: '#3a2a10', alt: '#e9d8b4', crack: 'hairline', rMul: 0.75, thick: 0.5, dustMul: 0.4, fragMul: 0.35, sparkMul: 0.3, energyP: 0.1, ribbonMul: 0.3,
      cp: { dep: 'round', depth: 0.6, edge: 'none', delay: 0.15, build: 0.6, life: 0.8, debV: 0.5, debUp: 0.4, flash: 'small' } }),
    popstar: S('popstar', { main: '#3ff2e0', hot: '#fbf6ff', deep: '#c0247e', dark: '#2a0a24', alt: '#ff4fb4', crack: 'wave', wobble: 0, energyP: 0.6, p4: ['notes'],
      cp: { dep: 'perfect', edge: 'clean', sec: [{ at: 0.18, s: 0.8, w: 0.6, shake: 1 }, { at: 0.36, s: 0.9, w: 0.6, shake: 1 }, { at: 0.54, s: 1.0, w: 0.6, shake: 1 }] } }),
    skarp: S('skarp', { main: '#ffe143', hot: '#ffffff', deep: '#ff982e', dark: '#2a1a04', alt: '#bfefff', crack: 'fork', thick: 0.8, wobble: 0.4, energyP: 1, sparkMul: 1.7, p4: ['crawl'],
      cp: { dep: 'round', edge: 'slab', build: 0.05, flash: 'star' } }),
    ninja: S('ninja', { main: '#ff9c2e', hot: '#fff8dc', deep: '#c83132', dark: '#2a1006', alt: '#ffd85a', crack: 'swirl', wobble: 0.2, energyP: 0.55, p4: ['poof'], dust: ['#fbf6ec', '#d8d0c0'],
      cp: { dep: 'round', edge: 'slab' } }),
    luh: S('luh', { main: '#9d49f5', hot: '#f5f7ff', deep: '#2a1640', dark: '#0c0614', alt: '#ff3b3b', crack: 'eq', thick: 1.4, energyP: 0.4, bass: 1.4, p4: ['thump'],
      frame: { bg: '#0c0614', sil: '#f5f7ff', lines: '#9d49f5' },
      cp: { dep: 'deep', depth: 1.4, edge: 'thick', sec: [{ at: 0.3, s: 1.05, w: 1.6, shake: 3 }, { at: 0.6, s: 1.1, w: 1.4, shake: 2.5 }] } }),
    ghoul: S('ghoul', { main: '#ff325a', hot: '#f5e8ef', deep: '#b50932', dark: '#100b12', alt: '#43091b', crack: 'thorn', wobble: 0.7, energyP: 0.45,
      frame: { bg: '#100b12', sil: '#f5e8ef', lines: '#ff325a' },
      cp: { dep: 'round', depth: 1.2, edge: 'spike' } }),
  };
}

// request 14 upgrades of three originals: their own waves stay (own: false), the crater composition and marks are new
export function upgrades(SH) {
  return {
    // STAR: an elongated scorched streak toward the rim, flame tongues, ember residue
    star: { crack: 'streak', k4: 'star', own: false, cp: { dep: 'oval', stretch: 1.8, shift: -0.45, depth: 1.1, edge: 'plow', delay: 0, build: 0.16, life: 1, debV: 1.15, debUp: 1, dustLife: 1, skew: 1, sec: [], freeze: null, flash: 'disc' } },
    // GIANT: a very wide shallow compression, long straight fractures, slow dust
    giant: { crack: 'longline', k4: 'giant', own: false, p4: ['slowdust'], cp: { dep: 'shallow', stretch: 1, shift: 0, depth: 0.75, edge: 'thick', delay: 0.06, build: 0.45, life: 1.1, debV: 0.75, debUp: 0.8, dustLife: 1.7, skew: 1.6, sec: [], freeze: null, flash: 'disc' } },
    // EMPEROR: the floor eye is gone; a calculated mark instead (nested squares closing on the point)
    emperor: { k4: 'emperor', own: false },
  };
}
void 0;
