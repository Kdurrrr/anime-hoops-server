// The expressive library: what shows without words or a full gesture.
//   EMOTES   the pixel emojis over the head (render/emoji.js): what each one means, TikTok-style - a 💀 is
//            "I'm dead (laughing)", a 🗿 is "unbothered", a 🧢 is "that's cap / a lie", a 🍳 is "cooked"
//   HEAD     micro expressions on the head alone (gesture.js micro channel): fine during live play and
//            with the ball - a nod, a shake, a stare, a glance at the sky, a drop of the chin
//   POSTURE  how the body is carried between plays (strut / slump / hunched): a mood overlay
//   IDLE     what people do while they wait (the "nobody is doing anything" moments)
// The mannequins have no faces; the face channel is the emoji (and a future face overlay would read the
// same `emotion` fields).
const E = (name, emotion, intents, intensity = 1, note = '') => ({ name, emotion, intents: Object.fromEntries(intents.split(' ').map((t) => { const [k, w] = t.split(':'); return [k, w ? +w : 1]; })), intensity, note });
export const EMOTES = {
  '💀': E('skull', 'dying laughing', 'mock rubIn laughOff:0.6 joke:0.5', 2, '"i\'m dead" - laughing at a disaster'),
  '😭': E('sob', 'crying laughing / crushed', 'mock laughOff dejected:0.4', 2, 'ironic crying (laughing) or real hurt'),
  '😂': E('joy', 'laughing', 'joke laughOff mock:0.6 tease', 1),
  '🤣': E('rofl', 'rolling laughing', 'mock joke laughOff', 2),
  '🫵': E('pointAtYou', 'you', 'challenge brag mock:0.6 rubIn:0.5 mirror:0.5 vow:0.4', 1, '"you" - aimed'),
  '👀': E('eyes', 'watching / noticing', 'watch challenge:0.5 tease:0.5 disbelief:0.4', 1),
  '🤫': E('shush', 'shh', 'silence brag:0.5 cool:0.4', 1),
  '🥶': E('cold', 'ice cold', 'cool brag:0.6 mock:0.5', 1, 'cold-blooded, or "you\'re freezing"'),
  '🥵': E('hot', 'overheated', 'tired celebrate:0.5', 1),
  '🔥': E('fire', 'on fire / hyped', 'celebrate hypeSelf hypeCrowd compliment:0.5', 2),
  '🧢': E('cap', 'that\'s a lie', 'sore dismiss protest:0.5', 1, '"cap" - calling it fake / lucky'),
  '🗿': E('moai', 'unbothered', 'stoic ignore dismiss:0.6 cool:0.6', 1, 'deadpan: not moved at all'),
  '😮‍💨': E('exhale', 'phew / tired', 'tired gratitude:0.6 frustrated:0.4 ritual:0.5', 1),
  '🍳': E('cooked', 'cooked', 'rubIn brag mock:0.6', 2, '"you\'re cooked"'),
  '🤨': E('eyebrow', 'suspicious', 'disbelief sore:0.6 question:0.5', 1),
  '😏': E('smirk', 'smug', 'brag cool tease challenge:0.5 mirror:0.6', 1),
  '🫡': E('salute', 'salute', 'respect sarcasm:0.6 acknowledge', 1),
  '💅': E('nails', 'too easy', 'cool dismiss brag', 1, 'effortless, unbothered'),
  '🐐': E('goat', 'greatest', 'brag celebrate compliment:0.5', 2),
  '🥱': E('yawn', 'bored', 'dismiss impatient tired:0.5', 1),
  '🤡': E('clown', 'clown', 'mock selfDeprecate:0.6', 2, 'calling someone (or yourself) a clown'),
  '🫠': E('melt', 'melting / overwhelmed', 'embarrassed laughOff selfDeprecate', 1),
  '😡': E('angry', 'mad', 'angry frustrated', 2),
  '🤬': E('cursing', 'cursing', 'angry protest escalate:0.5', 3),
  '😤': E('huff', 'fired up / huffing', 'hypeSelf frustrated lockIn:0.6 vow:0.5 escalate:0.6', 2),
  '🙄': E('eyeroll', 'eye roll', 'dismiss sore sarcasm:0.6', 1),
  '😒': E('unamused', 'unimpressed', 'dismiss sore stoic:0.4', 1),
  '🤦': E('facepalm', 'facepalm', 'selfBlame embarrassed disbelief:0.6', 1),
  '👏': E('clap', 'clapping', 'respect compliment sarcasm:0.5 encourage:0.5', 1),
  '🤝': E('handshake', 'handshake', 'respect greet farewell acknowledge negotiate:0.5 helpUp:0.6 deescalate:0.5', 1),
  '💯': E('hundred', 'facts', 'compliment acknowledge brag:0.5', 1),
  '🙏': E('pray', 'thanks / please', 'gratitude apologize:0.6 respect:0.5 ownCall:0.5 deescalate:0.5 ritual:0.4', 1),
  '😬': E('grimace', 'yikes', 'embarrassed disbelief apologize:0.5', 1),
  '😳': E('flushed', 'flustered', 'embarrassed disbelief', 1),
  '🤌': E('chef', 'perfect', 'cool celebrate compliment:0.5', 1),
  '🧹': E('broom', 'swept / sweep', 'rubIn dominate brag:0.6', 2, 'a sweep, a block cleaned up'),
  '🗑️': E('trash', 'garbage', 'mock dismiss sore:0.5', 2, '"that was trash"'),
  '📸': E('camera', 'poster / photo', 'rubIn brag celebrate:0.5', 2, 'somebody get that on camera'),
  '💤': E('sleep', 'sleeping on it', 'dismiss tired impatient:0.5', 1),
  '🧊': E('ice', 'ice', 'cool brag:0.6', 1),
  '🎯': E('target', 'on target', 'celebrate cool brag:0.5', 1),
  '😈': E('devil', 'evil grin', 'dominate brag challenge escalate:0.5 mirror:0.4', 2),
  '💪': E('muscle', 'strong', 'dominate hypeSelf celebrate', 1),
  '👑': E('crown', 'king', 'brag celebrate', 2),
  '🤷': E('shrug', 'shrug', 'confused dismiss:0.6 excuse:0.5 brag:0.4', 1),
  '😎': E('cool', 'cool', 'cool brag:0.6 playful:0.5', 1),
  '🫣': E('peek', 'can\'t look', 'embarrassed cool:0.6 disbelief:0.5 joke:0.4', 1, 'covering the eyes: embarrassed, or a no-look'),
  '😵': E('dizzy', 'dizzy', 'disbelief embarrassed laughOff:0.5', 2),
  '😮': E('wow', 'wow', 'disbelief compliment:0.6', 1),
  '🤯': E('mindblown', 'mind blown', 'disbelief compliment hypeCrowd:0.5', 2),
  '👋': E('wave', 'bye / hi', 'farewell greet rubIn:0.6', 1),
  '👴': E('oldman', 'old man', 'brag selfDeprecate:0.5 joke:0.5', 1),
  '🏀': E('ball', 'ball', 'challenge impatient:0.5 lockIn:0.5 ritual:0.5 negotiate:0.4', 1),
  '❓': E('question', 'what?', 'confused question negotiate:0.5', 1),
  '❗': E('exclaim', '!', 'hypeSelf protest disbelief', 1),
  '🗣️': E('speaking', 'loud', 'hypeSelf brag hypeCrowd retort', 2, 'yelling it'),
  '🔒': E('lock', 'locked', 'dominate brag lockIn', 1),
  '🧱': E('brick', 'brick', 'mock sore:0.4 selfDeprecate:0.5', 1),
  '🥲': E('smileTear', 'smiling through it', 'laughOff selfDeprecate dejected:0.5', 1),
  '😅': E('sweatSmile', 'nervous laugh', 'laughOff embarrassed apologize:0.5 ownCall:0.4 deescalate:0.5', 1),
  '😐': E('neutral', 'deadpan', 'stoic ignore', 1),
  '🙃': E('upsideDown', 'ironic', 'sarcasm laughOff joke', 1),
  '🥴': E('woozy', 'woozy', 'confused embarrassed laughOff', 1),
  '🤓': E('nerd', 'actually...', 'coachSelf tease question:0.5', 1),
  '🤪': E('zany', 'goofy', 'playful joke', 1),
  '😴': E('sleeping', 'asleep', 'dismiss tired', 1),
  '🎤': E('mic', 'mic drop', 'brag farewell:0.5', 2),
  '⚰️': E('coffin', 'buried', 'rubIn mock', 3),
  '🪦': E('headstone', 'RIP', 'rubIn mock laughOff:0.4', 3),
  '🧠': E('brain', 'IQ', 'brag coachSelf tease:0.5', 1),
  '👶': E('baby', 'baby', 'tease mock:0.6', 1),
  '💸': E('money', 'cash', 'brag celebrate', 1),
  '🌧️': E('rain', 'rain', 'idle joke:0.5', 1),
  '☔': E('umbrella', 'umbrella', 'idle joke:0.5', 1),
  '⏰': E('alarm', 'time', 'impatient', 1),
  '🫢': E('handOverMouth', 'oops', 'disbelief embarrassed mock:0.5', 1),
  '👍': E('thumbsUp', 'good', 'acknowledge respect encourage helpUp:0.5 ownCall:0.4 deescalate:0.4', 1),
  '😩': E('weary', 'ugh', 'frustrated tired dejected', 1),
  '😱': E('scream', 'shocked', 'disbelief hypeCrowd:0.5', 2),
  '💦': E('sweatDrops', 'wet', 'celebrate brag:0.5 tired:0.5', 1, 'a splash, or sweat'),
  '😊': E('smile', 'happy', 'gratitude respect:0.5 celebrate:0.5', 1),
};
// head-only micro expressions (gesture.js 'micro' channel): during live play, with or without the ball
const H = (dur, intents, note) => ({ dur, intents: Object.fromEntries(intents.split(' ').map((t) => { const [k, w] = t.split(':'); return [k, w ? +w : 1]; })), note });
export const HEAD = {
  nod: H(0.6, 'acknowledge respect stoic:0.5 cool:0.5', 'a short nod'),
  shake: H(0.7, 'disbelief dejected sore:0.6 dismiss:0.5', 'shaking the head'),
  stareDown: H(1.0, 'dominate rubIn challenge watch vow:0.5 escalate:0.4', 'the head locked on them'),
  glanceSky: H(0.8, 'gratitude frustrated:0.5 disbelief:0.5', 'eyes to the sky'),
  chinUp: H(0.8, 'cool brag hypeSelf:0.5', 'chin up, proud'),
  headDrop: H(0.9, 'dejected embarrassed selfBlame', 'chin to the chest'),
  tilt: H(0.7, 'confused question tease:0.5', 'a head tilt: what?'),
  lookAway: H(0.8, 'dismiss ignore embarrassed:0.4', 'looking away from them'),
  scan: H(1.2, 'idle watch', 'looking around'),
};
// how the body is carried between plays (a mood overlay; planned: walk styles - expr/physical.js strut /
// slumpWalk)
export const POSTURE = {
  proud: { desc: 'chest up, chin up, a slower walk', intents: ['cool', 'brag', 'celebrate'], from: 'pride, confidence' },
  slumped: { desc: 'head down, shoulders forward', intents: ['dejected', 'embarrassed'], from: 'embarrassment, frustration (game/mood.js)' },
  restless: { desc: 'bouncing on the toes, shaking out', intents: ['lockIn', 'ritual', 'idle'], from: 'excitement, restless trait' },
  loose: { desc: 'arms swinging, relaxed', intents: ['cool', 'playful'], from: 'humor, low seriousness' },
  wornOut: { desc: 'bent over, hands on the knees', intents: ['tired'], from: 'fatigue (athlete/fatigue.js)' },
};
// what people do while they wait (between plays, a long check, a ball fetched from far away):
// gestures and head moves that fit the downtime, weighted by personality (expr/engine.js idle())
export const IDLE = {
  stretch: { physical: 'stretch', who: 'anyone, more if tired or an old head' },
  shakeOut: { physical: 'shakeOut', who: 'restless, tryhards' },
  rubHands: { physical: 'rubHands', who: 'competitive, locking in' },
  wipeSweat: { physical: 'wipeSweat', who: 'tired, hot days' },
  scan: { head: 'scan', who: 'anyone (looking around the park)' },
  stareDown: { head: 'stareDown', who: 'trash talkers, tryhards at the check' },
  watchBall: { head: 'nod', who: 'the stoic' },
  tapWatch: { physical: 'tapWatch', who: 'impatient: the other one is holding it' },
  fanSelf: { physical: 'fanSelf', who: 'hot, tired' },
  armsCross: { physical: 'armsCross', who: 'stoic, sore' },
  hips: { physical: 'hips', who: 'tired, frustrated' },
  chinStroke: { physical: 'chinStroke', who: 'old heads, thinkers' },
  dab: { physical: 'dab', who: 'goofs and kids, for no reason' },
  peace: { physical: 'peace', who: 'jokers waving at people passing by' },
};
// emotes for an intent (realisation step)
export function emotesFor(intent) { const out = []; for (const [ch, e] of Object.entries(EMOTES)) if (e.intents[intent]) out.push([ch, e.intents[intent]]); return out; }
export function headFor(intent) { const out = []; for (const [k, h] of Object.entries(HEAD)) if (h.intents[intent]) out.push([k, h.intents[intent]]); return out; }
