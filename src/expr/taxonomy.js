// The vocabulary of the expression framework (docs/EXPRESSION.md). Everything else is described in
// these terms, so a new gesture, line, emoji or scenario only has to say which of them it fits.
//
// The central idea: a SCENARIO (something that happened, or a moment between plays) gives an athlete a
// set of INTENTS (what they might want to express: celebrate, mock, respect, protest, laugh it off...).
// Their personality, mood and the context weigh those intents (or nothing at all). The chosen intent is
// then REALISED through whatever channels the moment allows - words (verbal library), the body
// (physical library), the face / an emoji / the head (expressive library) - picking items that are
// tagged with that intent. One item serves many scenarios (covering the face: embarrassed after your
// airball, "no look" after your swish, "can't see, too much shine"); one scenario offers many items.

// ---------------------------------------------------------------- intents (communicative functions)
// group: what family of meaning; val: -1 (negative feeling) .. +1; aim: directed AT someone (it can land
// on them, game/mood.js 'taunted'); edge: how much it stings when aimed (0..1); kind: true for the
// warm ones (respect cools the target down)
const I = (group, val, aim, edge, desc, extra = {}) => ({ group, val, aim, edge, desc, ...extra });
export const INTENTS = {
  // celebrating one's own moment
  celebrate: I('celebrate', 1, false, 0, 'enjoying your own success'),
  hypeSelf: I('celebrate', 0.8, false, 0, 'pumping yourself up ("let\'s go")'),
  hypeCrowd: I('celebrate', 0.8, false, 0, 'playing to the people watching'),
  gratitude: I('celebrate', 0.6, false, 0, 'thanking the sky, the rim, luck'),
  cool: I('celebrate', 0.5, false, 0, 'understated swagger: ice, no look, brushing it off'),
  // asserting over the other one
  brag: I('provoke', 0.7, true, 0.5, 'claiming you are better ("too easy")'),
  dominate: I('provoke', 0.6, true, 0.7, 'a physical show of dominance: flex at them, stare down, chest pound'),
  mock: I('provoke', 0.5, true, 0.8, 'ridiculing their failure (laughing at the airball, mock crying)'),
  rubIn: I('provoke', 0.6, true, 0.85, 'rubbing it in after embarrassing them ("look at him", night night)'),
  silence: I('provoke', 0.5, true, 0.6, 'shushing them, zip it'),
  dismiss: I('provoke', 0.2, true, 0.5, 'they are not worth it: wave off, yawn, talk to the hand'),
  challenge: I('provoke', 0.4, true, 0.4, 'daring them ("come on", "try me", "watch this")'),
  sarcasm: I('provoke', 0.2, true, 0.5, 'fake praise: slow clap, "great shot"'),
  tease: I('provoke', 0.4, true, 0.25, 'a friendly needle, more fun than mean'),
  // respect and social
  respect: I('respect', 0.6, true, 0, 'acknowledging their skill (nod, clap, salute)', { kind: true }),
  compliment: I('respect', 0.6, true, 0, 'praising a play out loud', { kind: true }),
  apologize: I('respect', -0.1, true, 0, '"my bad"', { kind: true }),
  ownCall: I('respect', 0, false, 0, 'owning your own foul / out of bounds (the pickup code)'),
  greet: I('social', 0.4, true, 0, 'hello, let\'s play', { kind: true }),
  farewell: I('social', 0.3, true, 0, 'good game, see you', { kind: true }),
  helpUp: I('respect', 0.5, true, 0, 'offering a hand to someone on the floor', { kind: true }),
  encourage: I('respect', 0.4, true, 0, '"shake it off", "you got next one"', { kind: true }),
  acknowledge: I('social', 0.1, true, 0, 'a nod, a thumbs up: message received', { kind: true }),
  negotiate: I('social', 0, true, 0, 'rules and terms: "ones and twos? make it take it?"'),
  // regret and shame
  embarrassed: I('regret', -0.6, false, 0, 'wanting to disappear: cover the face, nervous laugh'),
  dejected: I('regret', -0.7, false, 0, 'head down, shoulders down'),
  selfBlame: I('regret', -0.4, false, 0, '"my fault", facepalm'),
  vow: I('regret', 0.2, true, 0.2, '"won\'t happen again", "watch, next one"'),
  // frustration
  frustrated: I('frustration', -0.6, false, 0, 'hands on hips, "come on"'),
  angry: I('frustration', -0.8, false, 0.1, 'boiling over: scream, shake the fist'),
  protest: I('frustration', -0.4, true, 0.3, 'complaining about a call ("that\'s a foul!")'),
  excuse: I('frustration', -0.3, false, 0, 'blaming the wind, the rim, the court'),
  disbelief: I('frustration', -0.2, false, 0, '"no way", hands on the head'),
  sore: I('frustration', -0.5, true, 0.4, 'sour grapes: "lucky", "that don\'t count"'),
  // humor
  joke: I('humor', 0.5, false, 0, 'a light joke about the moment'),
  laughOff: I('humor', 0.2, false, 0, 'laughing at your own failure'),
  selfDeprecate: I('humor', 0.1, false, 0, 'roasting yourself first'),
  playful: I('humor', 0.5, false, 0, 'messing around: a dab, a dribble trick, a goofy pose'),
  // focus and composure
  lockIn: I('focus', 0.3, false, 0, '"focus", rubbing the hands, a clap'),
  ritual: I('focus', 0.1, false, 0, 'a personal routine: shake out, deep breath, dribble'),
  stoic: I('focus', 0, false, 0, 'showing nothing (which says something)'),
  coachSelf: I('focus', 0, false, 0, 'talking yourself through it ("stay low, elbow in")'),
  watch: I('focus', 0, false, 0, 'eyes on them, reading'),
  // confusion
  confused: I('inquiry', -0.1, false, 0, 'scratching the head: what happened?'),
  question: I('inquiry', 0, true, 0, 'asking: the score, the rules, whose ball'),
  // body and downtime
  tired: I('idle', -0.3, false, 0, 'hands on knees, wiping sweat'),
  idle: I('idle', 0, false, 0, 'fidgeting while waiting: look around, stretch, bounce'),
  impatient: I('idle', -0.2, true, 0.2, '"check it", tapping the wrist'),
  // responses (what an exchange can turn into: talk/director.js + expr/exchange.js)
  retort: I('response', 0.2, true, 0.5, 'talking back'),
  escalate: I('response', 0.3, true, 0.8, 'turning it up'),
  deescalate: I('response', 0.2, true, 0, 'calming it down', { kind: true }),
  ignore: I('response', 0, false, 0, 'not giving them anything'),
  mirror: I('response', 0.4, true, 0.7, 'doing their celebration right back at them'),
};
export const INTENT_GROUPS = [...new Set(Object.values(INTENTS).map((x) => x.group))];

// ---------------------------------------------------------------- tiers: how much body a thing needs
// (and so when it fits without getting in the way of basketball)
export const TIERS = {
  0: { name: 'face', desc: 'an emoji over the head; no body at all', live: true },
  1: { name: 'head', desc: 'the head only (a nod, a stare, a shake); fine during play, even with the ball', live: true },
  2: { name: 'one arm', desc: 'one free arm (a point, a wave, a thumbs up); not with the ball', live: false },
  3: { name: 'upper body', desc: 'both arms, standing or walking (a shrug, a flex, a clap)', live: false },
  4: { name: 'stage', desc: 'a whole moment: stationary, longer, big (a bow, an airplane, a mic drop)', live: false },
  5: { name: 'pair', desc: 'two people together (dap, high five, fist bump, helping someone up)', live: false },
};
// ---------------------------------------------------------------- windows: when there is room for it
export const WINDOWS = {
  live: { desc: 'the ball is live: emoji and head only, never words; never costs a step', maxTier: 1, words: false },
  justAfter: { desc: 'right after a play ends (a make, a block that ends it): up to the upper body; words wait a beat', maxTier: 3, words: true },
  dead: { desc: 'dead ball, walking it back, fetching the ball: anything up to a stage moment', maxTier: 5, words: true },
  check: { desc: 'the check-up at the top: talk, rituals, staring each other down', maxTier: 5, words: true },
  over: { desc: 'the game is over: celebrations, handshakes, sore losers', maxTier: 5, words: true },
};
// ---------------------------------------------------------------- channels
export const CHANNELS = {
  verbal: 'words in a speech bubble (talk/lines, expr/verbal.js)',
  physical: 'the body: gestures (gesture.js) and behaviours carried out by play (give-back throws, the look-at-him pause)',
  emote: 'an emoji over the head (render/emoji.js)',
  head: 'head-only micro expressions (gesture.js micro channel)',
};
// registers of language (the bleep is separate: talk/bleep.js)
export const REGISTERS = { clean: 'nothing anyone would mind', street: 'slang and attitude', profane: 'swears (bleeped by default)' };
