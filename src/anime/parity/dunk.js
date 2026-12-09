// Parity: the destructive dunk's gameplay side (A08, directive 09 §18-§23; docs/anime/play-dunk-impact.md). The dunk
// impact, its radial knockback and the ragdoll it causes are an original adaptation (B:Z has none of it): every entry
// here is tagged 'adaptation', with the directive section it adapts as its source and the why in the note. Quality
// settings never change these (they are the sim's; the fx read the event). Units: one body width (D, a character's
// ground footprint) is about 2 ft; the court is 94 x 50 ft. Format and rules: parity/index.js.
const a = (v, unit, src, note) => ({ v, unit, ev: 'adaptation', src, note });

export default {
  // ---------------------------------------------------------------- what kind of dunk it is (impact.js classify)
  // the dunk's tier comes from where it came from (the ability or reservation the dunker is in, a Zone), then the
  // approach speed, then an Awakening. Sources are tried in this order; the first one the dunker is in wins.
  // { id: ability id | reservation kind | zone id, kind: the event's kind, tier, i: base intensity 0..1 }
  'dunk.source': a([
    { id: 'giant.nam', kind: 'giant.nam', tier: 'ultimate', i: 0.85 },
    { id: 'copycat.copyChain', kind: 'copycat.copyChain', tier: 'super', i: 0.7 },
    { id: 'giant.contactDunk', kind: 'contact', tier: 'super', i: 0.65 },
    { id: 'phantom.oop', kind: 'oop', tier: 'super', i: 0.6 },
    { id: 'emperor.ultimateLayup', kind: 'emperor.ultimateLayup', tier: 'power', i: 0.55 },
    { id: 'giant.postDunk', kind: 'giant.postDunk', tier: 'power', i: 0.5 },
    { id: 'flash.quickstep', kind: 'flash.quickstep', tier: 'power', i: 0.45 },
    { id: 'giant.posterizer', kind: 'posterizer', tier: 'power', i: 0.6 },
    // directive 10 (A07; the new Styles' named finishes - tiers by the move's weight in the kit: the awakened ultimates
    // ultimate / super, the base specials super / power. The chemical reaction's dunk is keyed by its reaction id)
    { id: 'star.meteor', kind: 'star.meteor', tier: 'ultimate', i: 0.9 },
    { id: 'ace.tooEasy', kind: 'ace.tooEasy', tier: 'ultimate', i: 0.85 },
    { id: 'gold.imBetter', kind: 'gold.imBetter', tier: 'ultimate', i: 0.85 },
    { id: 'star.superDunk', kind: 'star.superDunk', tier: 'super', i: 0.7 },
    { id: 'star-phantom', kind: 'reaction', tier: 'super', i: 0.7 },
    { id: 'ace.hundred', kind: 'ace.hundred', tier: 'super', i: 0.7 },
    { id: 'star.starDrive', kind: 'star.starDrive', tier: 'super', i: 0.65 },
    { id: 'star.selfOop', kind: 'star.selfOop', tier: 'super', i: 0.6 },
    { id: 'ace.missile', kind: 'ace.missile', tier: 'power', i: 0.5 },
    { id: 'gold.drive', kind: 'gold.drive', tier: 'power', i: 0.45 },
    { id: 'star.drive', kind: 'star.drive', tier: 'power', i: 0.5 },
    { id: 'ace.drive', kind: 'ace.drive', tier: 'power', i: 0.5 },
  ], 'list', 'directive 09 §19.4, §26; directive 10 (the vol. III rows)', "a Style's named dunk is louder than Space's: its id, the event kind A09 dresses, the tier and a base intensity"),
  'dunk.base':        a({ kind: 'dunk', tier: 'ordinary', i: 0.3 }, 'table', 'directive 09 §18', 'Space with the ball, no ability: an ordinary dunk'),
  'dunk.oop':         a({ kind: 'oop', tier: 'power', i: 0.45 }, 'table', 'directive 09 §19.4', 'an alley-oop finish with no named source (a reaction, an ability oop)'),
  // the approach speed (the dunker's speed at the gather): an ordinary dunk at a sprint is a power dunk; the speed adds
  // up to `k` intensity between `from` and `full`
  'dunk.speed':       a({ power: 18, from: 12, full: 20, k: 0.25 }, 'table', 'directive 09 §19.1', 'ft/s: move.run 15, a sprint 20 (move.sprintMul 1.33); only a real sprint makes a power dunk'),
  'dunk.awaken':      a({ up: 1, cap: 'super', i: 0.15 }, 'table', 'directive 09 §26', 'an Awakened dunker hits one tier harder (never past super: ultimate is for the named ultimates) and adds intensity'),
  'dunk.zone':        a(0.1, 'frac', 'directive 09 §26 (JACKPOT: a winning state intensifies)', 'intensity added while the dunker has a Zone on'),
  'dunk.styleBias':   a({ giant: 0.15, star: 0.1 }, 'table', 'directive 09 §26 (GIANT); directive 10 §7 (STAR, the dunker)', 'per-Style intensity added (the big man and the dunker hit harder)'),
  'dunk.tierOrder':   a(['ordinary', 'power', 'super', 'ultimate'], 'list', 'directive 09 §20.3', 'the four dunk tiers, weakest first'),

  // ---------------------------------------------------------------- the knockback (impact.js resolve)
  // per dunk tier: the knockback radius (ft, from the floor under the rim) and the strongest victim tier
  'dunk.tier': a({
    ordinary: { radius: 7, top: 'medium' },
    power: { radius: 9, top: 'heavy' },
    super: { radius: 11, top: 'heavy' },
    ultimate: { radius: 14, top: 'ultimate' },
  }, 'table', 'directive 09 §20.3, §23.2', 'radius ~3.5D / 4.5D / 5.5D / 7D (D = 2 ft): a little past the crater, so the defenders under the rim feel it and the wings do not'),
  // falloff: strength s = (1 - d / radius) ^ exp; the victim tier steps down from the top below these strengths
  'dunk.falloff':     a({ exp: 0.8, steps: [0.5, 0.2] }, 'table', 'directive 09 §23.2', 'closest hardest, the edge a stumble: s >= 0.5 the top tier, >= 0.2 one below, else two below (never under light)'),
  'dunk.victimOrder': a(['light', 'medium', 'heavy', 'ultimate'], 'list', 'directive 09 §23.3', 'the four victim tiers, weakest first'),
  // per victim tier: displacement (ft) and the whole ragdoll (s, the gameplay lock) as [min, max]; where inside the
  // range is k = 0.65 s + 0.35 intensity
  'dunk.knock': a({
    light: { dist: [0.6, 1.5], dur: [0.15, 0.3] },
    medium: { dist: [2, 4], dur: [0.4, 0.8] },
    heavy: { dist: [4, 7], dur: [0.7, 1.2] },
    ultimate: { dist: [7, 11], dur: [1.0, 1.8] },
  }, 'table', 'directive 09 §23.3-23.4', 'durations are the directive\'s starting ranges; distances tuned to a 94 x 50 ft court (heavy: out of the paint, never across it)'),
  'dunk.knock.k':     a({ s: 0.65, i: 0.35 }, 'table', 'directive 09 §23.2', 'where in the tier range: this much strength, this much dunk intensity'),
  // teammates of the dunker: 'none' | 'cosmetic' (a stumble pose, no displacement, no lock) | 'reduced' (strength x
  // mul, at most maxTier) | 'full' (as an opponent)
  'dunk.knock.friendly': a({ mode: 'reduced', mul: 0.5, maxTier: 'light' }, 'table', 'directive 09 §23.1', 'teammates get a short stumble at most: the dunker\'s own team never pays for his dunk'),
  'dunk.knock.margin':   a(1.5, 'ft', 'directive 09 §23.7', 'a destination stays this far inside the playable court'),
  'dunk.knock.minSep':   a(2.2, 'ft', 'directive 09 §23.7', 'a destination keeps this far from every other body and every other destination (about one body width plus room)'),
  'dunk.knock.redirect': a({ min: 0.6, step: 0.35, tries: 4 }, 'table', 'directive 09 §23.7', 'pushed into a wall or corner: if the clamped push keeps less than min of its length, turn it by step rad each way up to tries times and keep the longest'),
  // the ragdoll's phases as fractions of its duration (play/ragdoll.js): hit -> air -> ground -> slide -> settle ->
  // getup. The body moves during hit..slide: `airShare` of the distance in the air (fast), the rest on the floor
  // (eased out)
  'dunk.ragdoll.phases': a({
    light: { hit: 0.15, air: 0, ground: 0, slide: 0.5, settle: 0.35, getup: 0 },
    medium: { hit: 0.06, air: 0.2, ground: 0.06, slide: 0.3, settle: 0.18, getup: 0.2 },
    heavy: { hit: 0.05, air: 0.22, ground: 0.05, slide: 0.28, settle: 0.15, getup: 0.25 },
    ultimate: { hit: 0.04, air: 0.25, ground: 0.05, slide: 0.26, settle: 0.15, getup: 0.25 },
  }, 'table', 'directive 09 §23.5-23.6', 'the lifecycle the directive lists; a light hit is a stumble (no air, no floor)'),
  'dunk.ragdoll.airShare': a(0.55, 'frac', 'directive 09 §23.5', 'thrown: most of the distance in the air, the rest a slide'),
  'dunk.ragdoll.restart':  a('end', 'enum', 'directive 09 §23.8', "'end': every gameplay ragdoll ends before the next possession goes live (the restart), so the dunker can't steal from someone still down; the visual aftermath may go on"),

  // ---------------------------------------------------------------- the crater (sim state for late joiners; A09 draws it)
  'dunk.crater.life':   a(6, 's', 'directive 09 §19 (1500-6000 ms crater fade), §7.4', 'play.impacts.recent() keeps an impact this long: a late joiner draws the crater at its age'),
  'dunk.crater.D':      a(2, 'ft', 'directive 09 §20.3', 'D, the ordinary character footprint the crater sizes are measured in'),
  'dunk.crater.radius': a({ ordinary: [1.5, 2.5], power: [2.5, 3.5], super: [3.5, 5], ultimate: [5, 7] }, 'table', 'directive 09 §20.3', 'crater radius in D by dunk tier, [min, max] by intensity'),
};
