// GOLD HUD icons: 9x9 pixel art, '.' transparent. Palette: directive 10 §8.2 (metallic gold, radiant yellow, pale
// cream, dark bronze, deep black, electric amber). Thin lines, arcs, a ball and sharp shards only: no creature, no face,
// no eye, no logo (the "eye" of Golden Eye is a thin horizontal glint).
const PAL = { g: '#e4aa24', y: '#ffd746', c: '#fff0b5', b: '#6d4310', k: '#100e12', a: '#f6a61b', w: '#fffbe8' };

export const ICONS = {
  // two crossover zig-zags and a spin hook
  street: { pal: PAL, px: [
    '..y...y..',
    '.y.g.y.g.',
    'y...g...g',
    '.b.g.b.g.',
    '..b...b..',
    '....ggg..',
    '...g...g.',
    '...g.ay..',
    '....ab...',
  ] },
  // a bent arm line and a fast straight pass streak
  elbow: { pal: PAL, px: [
    '.........',
    '.bg......',
    '..bg.....',
    '...bg....',
    '...g.....',
    '..g..cyya',
    '.g..cyywy',
    '.....cya.',
    '.........',
  ] },
  // two arrows passing each other (out and back)
  force: { pal: PAL, px: [
    '.........',
    '......y..',
    'gggggggy.',
    '......y..',
    '.........',
    '..a......',
    '.aaaaaaab',
    '..a......',
    '.........',
  ] },
  // a needle-thin line with a white core, converging marks
  needle: { pal: PAL, px: [
    '...g.....',
    '....g....',
    '.........',
    'bggyycwww',
    '.........',
    '....g....',
    '...g.....',
    '.........',
    '.........',
  ] },
  // converging angular brackets on a ball
  pressure: { pal: PAL, px: [
    'g.......g',
    '.g.....g.',
    '..g.a.g..',
    '...aya...',
    '..aywya..',
    '...aya...',
    '..g.a.g..',
    '.g.....g.',
    'g.......g',
  ] },
  // a ball pulled into a hand-shaped bracket by a thin line
  catch: { pal: PAL, px: [
    '.........',
    '......ay.',
    '.....aywa',
    '..g..aya.',
    '..g...a..',
    '..g..g...',
    '..gggg...',
    '..bbb....',
    '.........',
  ] },
  // a chain of linked diamonds (segments joined)
  handles: { pal: PAL, px: [
    '.........',
    '.g...g...',
    'g.g.g.g.g',
    '.g.y.g.y.',
    '..y.y.y.y',
    '...y...y.',
    '.........',
    '.bbbbbbb.',
    '.........',
  ] },
  // side-to-side slashes rising to a point
  drive: { pal: PAL, px: [
    '....w....',
    '...yy....',
    '..g..y...',
    '...g..y..',
    '..g..y...',
    '.g..a....',
    '..g..a...',
    '.g..a....',
    'b..b.....',
  ] },
  // a forward arrow that snaps back (feint then snatchback)
  fake: { pal: PAL, px: [
    '.........',
    '.....bb..',
    '......bb.',
    'yyyyyyybb',
    'y.....bb.',
    'y....bb..',
    'ya.......',
    'aaa......',
    '.a.......',
  ] },
  // a thin horizontal glint pair and a gold line to a ball (no eye drawn)
  goldenEye: { pal: PAL, px: [
    '.........',
    'cww.wwc..',
    '.........',
    '....g....',
    '.....g...',
    '......ay.',
    '.....aywa',
    '......ay.',
    '.........',
  ] },
  // a curved reverse arc over a cracked floor line
  imBetter: { pal: PAL, px: [
    '..yyyy...',
    '.y....y..',
    'g......w.',
    'g.....www',
    '.g.....w.',
    '..g......',
    '.........',
    'k.b.k.b.k',
    '.k.g.k.g.',
  ] },
  // Gold Vision: two nested square frames and tick marks
  vision: { pal: PAL, px: [
    'g.g.g.g.g',
    '.........',
    'g.yyyyy.g',
    '..y...y..',
    'g.y.w.y.g',
    '..y...y..',
    'g.yyyyy.g',
    '.........',
    'g.g.g.g.g',
  ] },
};
