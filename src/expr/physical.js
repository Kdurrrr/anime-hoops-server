// The physical library: everything the body can say. Three kinds of entry:
//   gesture   an upper-body overlay in gesture.js (interruptible, never the legs or the ball)
//   play      a behaviour carried out by real play (a give-back throw, the look-at-him pause, a goofy
//             dribble walk) - physics does it; the framework only knows what it means
//   planned   designed and catalogued, not built yet (the next things to add: see docs/EXPRESSION.md)
// Each entry: tier (expr/taxonomy.js TIERS), intents it can express (a gesture usually means several
// things - who does it and when decides which), aim (it is done AT someone: a target, `at`), pair (two
// people), still (wants to be standing), and a note.
//
// Format of the table: id | tier | intents (space separated, a :w weight where one meaning dominates) |
// flags (aim pair still) | note
const T = `
flex        | 3 | celebrate dominate:0.8 hypeSelf          | aim       | both arms curled up
roar        | 3 | celebrate hypeSelf dominate:0.6 angry:0.4 |           | arms up and out, chin up
point       | 2 | brag challenge rubIn:0.6 acknowledge:0.4 vow:0.4 | aim       | one arm at them
fist        | 2 | celebrate hypeSelf lockIn:0.5              |           | fist pump
shrug       | 3 | brag:0.8 confused excuse:0.5 dismiss:0.6 negotiate:0.4 | aim       | palms out low: too easy / what?
clap        | 3 | lockIn hypeSelf respect:0.7 encourage:0.5  |           | hands together
hips        | 3 | frustrated tired:0.6 dejected:0.5          |           | hands on the hips
head        | 3 | disbelief frustrated:0.6                   |           | hands on the head
down        | 1 | dejected embarrassed:0.7                   |           | head down, arms hanging
stare       | 1 | dominate rubIn:0.7 stoic watch challenge:0.6 | aim     | just looking at them
knees       | 4 | tired                                      | still     | hands on the knees, bent over
lookAt      | 3 | rubIn mock:0.7                             | aim       | stare and point down at a fallen player
shush       | 2 | silence brag:0.5                           | aim       | finger to the lips
wave        | 2 | rubIn:0.8 greet farewell dismiss:0.5       | aim       | bye-bye
tooSmall    | 2 | dominate brag rubIn:0.6                    | aim       | hand patting down
cantSee     | 2 | brag cool mock:0.6                         | aim       | hand across the face: you can't see me
shimmy      | 3 | celebrate brag:0.7 playful                 |           | shoulders shimmy
brush       | 2 | cool brag:0.6 dismiss:0.5                  |           | brushing off a shoulder
yap         | 2 | mock retort tease                          | aim       | hand opening and closing: you talk too much
mockCry     | 4 | mock rubIn:0.6                             | aim       | fists rubbing the eyes
phone       | 2 | mock rubIn:0.7                             | aim       | call somebody
goggles     | 3 | celebrate brag:0.7                         |           | three-point goggles
chefKiss    | 2 | celebrate cool compliment:0.5              |           | chef's kiss
holdPose    | 2 | cool celebrate brag:0.6                    |           | the follow-through held
facepalm    | 2 | selfBlame embarrassed disbelief:0.6 frustrated:0.5 selfDeprecate:0.5 |    | hand to the forehead
laugh       | 4 | laughOff mock joke selfDeprecate:0.5 |           | doubled over laughing
thumbsUp    | 2 | respect acknowledge apologize:0.4 encourage:0.5 | aim  | thumbs up
salute      | 2 | respect sarcasm:0.6 acknowledge            | aim       | salute (honour or mockery)
what        | 3 | protest confused disbelief frustrated:0.6  |           | arms wide, palms up
calmDown    | 3 | deescalate apologize:0.6 dismiss:0.4       | aim       | palms patting the air
yawn        | 2 | dismiss tired:0.5 mock:0.4                 |           | hand over the mouth
pointUp     | 2 | gratitude celebrate:0.5                    |           | pointing to the sky
dap         | 5 | respect greet farewell acknowledge         | aim pair  | a dap
screamHype  | 4 | celebrate hypeSelf                         | still     | fists at the belt, screaming
screamAnger | 4 | angry frustrated                           | still     | hunched over, fists shaking
screamSky   | 4 | celebrate hypeSelf angry:0.4               | still     | head back, arms flung out
andOne      | 3 | celebrate hypeSelf                         |           | and-one flex down
chestPound  | 3 | dominate hypeSelf celebrate:0.6 escalate:0.5 |           | pounding the chest
gorilla     | 4 | dominate celebrate:0.6                     | still     | gorilla chest beat
kissBicep   | 3 | brag celebrate:0.6                         |           | kissing the bicep
raiseRoof   | 4 | hypeCrowd celebrate                        |           | raise the roof
crowdUp     | 4 | hypeCrowd                                  | still     | arms pumping the crowd up
cupEar      | 2 | hypeCrowd mock:0.6 silence:0.4             |           | can't hear you
bowArrow    | 4 | celebrate cool:0.6                         | still     | drawing a bow
dab         | 3 | celebrate playful                          |           | a dab
crown       | 3 | brag celebrate:0.6                         |           | putting on the crown
belt        | 4 | brag celebrate:0.6                         | still     | the championship belt
popJersey   | 3 | brag hypeCrowd:0.6                         |           | popping the jersey
iceVeins    | 2 | cool brag:0.7                              |           | ice in the veins
nightNight  | 3 | rubIn brag:0.6                             | aim       | hands under the cheek: night night
shotMime    | 3 | brag mock:0.5 playful:0.4                  |           | miming the shot
pumpUp      | 3 | hypeSelf lockIn:0.6                        |           | pumping up
moneyRain   | 4 | brag celebrate:0.6                         | still     | making it rain
cook        | 3 | brag rubIn:0.6                             | aim       | stirring the pot: you're cooked
scoreboard  | 2 | brag rubIn:0.6                             | aim       | pointing at the score
heartHands  | 3 | playful hypeCrowd:0.6 respect:0.4          |           | heart hands
blowKiss    | 2 | tease mock:0.6 celebrate:0.4               | aim       | blowing a kiss
bow         | 4 | celebrate hypeCrowd sarcasm:0.4            | still     | a bow
micDrop     | 4 | brag farewell:0.5                          | still     | dropping the mic
dustHands   | 3 | rubIn brag cool:0.5                        |           | dusting off the hands
hotHand     | 2 | celebrate brag:0.6                         |           | too hot to touch
fanSelf     | 2 | brag tired:0.5                             |           | fanning yourself
tapWatch    | 2 | impatient brag:0.5                         | aim       | tapping the wrist
tapHead     | 2 | brag coachSelf tease:0.5                   |           | tapping the temple: iq
airplane    | 4 | celebrate playful                          |           | arms out like a plane
fingerWag   | 2 | dominate mock:0.6 protest:0.3              | aim       | not in my house
comeOn      | 2 | challenge hypeSelf:0.6 impatient:0.4 escalate:0.6 | aim       | come on, bring it
talkHand    | 2 | dismiss silence:0.6                        | aim       | talk to the hand
waveOff     | 2 | dismiss                                    | aim       | waving them off
zipLips     | 2 | silence ignore:0.6                         | aim       | zip it
watching    | 1 | watch challenge:0.6 stoic:0.6              | aim       | two fingers at the eyes, then at them
loser       | 2 | mock                                       | aim       | L on the forehead
chicken     | 4 | mock playful:0.6                           |           | chicken wings: scared
travel      | 3 | protest mock:0.5                           | aim       | the travel roll
pointFloor  | 2 | dominate rubIn:0.6                         |           | my court
slowClap    | 4 | sarcasm respect:0.5                        | aim still | a slow clap (respect or sarcasm)
armsCross   | 4 | stoic dismiss frustrated:0.4               | still     | arms crossed
nails       | 3 | cool dismiss brag:0.5                      |           | checking the nails
pointBack   | 3 | brag                                       |           | thumbs at the name on the back
punchPalm   | 3 | frustrated angry lockIn:0.4 vow:0.6 |           | fist into the palm
swat        | 2 | dismiss frustrated                         |           | swatting the air
pullHair    | 3 | frustrated disbelief angry:0.6             |           | hands pulling the hair
shakeFist   | 2 | angry frustrated escalate:0.5 | aim       | shaking a fist
coverFace   | 3 | embarrassed cool:0.6 disbelief:0.5 mock:0.4 |          | covering the face (embarrassed / no look / can't watch)
coverMouth  | 2 | disbelief embarrassed mock:0.4             |           | hand over the mouth: oh no
handsUp     | 3 | protest ownCall:0.5 apologize:0.4          |           | hands up: didn't touch you
pray        | 3 | gratitude apologize:0.4 lockIn:0.4         |           | hands together
handHeart   | 2 | respect gratitude                          | aim       | hand on the heart
headShake   | 1 | disbelief dejected sore:0.6 dismiss:0.5    |           | shaking the head
nodYes      | 1 | acknowledge respect stoic:0.6 cool:0.5     | aim       | a nod
scratchHead | 2 | confused                                   |           | scratching the head
chinStroke  | 2 | confused coachSelf cool:0.4 negotiate:0.4 |           | stroking the chin
wipeSweat   | 2 | tired cool:0.4                             |           | wiping the forehead
shakeOut    | 3 | lockIn ritual tired:0.4                    |           | shaking out the arms
rubHands    | 3 | lockIn ritual challenge:0.5                |           | rubbing the hands
timeout     | 3 | tired protest:0.4 playful:0.5              |           | the T: timeout
peace       | 2 | farewell greet cool playful:0.5            |           | a peace sign
stretch     | 4 | idle tired ritual                          | still     | arms over the head
highFive    | 5 | respect celebrate:0.5 greet farewell       | aim pair  | high five
fistBump    | 5 | respect greet farewell acknowledge         | aim pair  | fist bump
`;
// behaviours carried out by play (src/ai, game/wire.js): the framework knows what they mean
const PLAY = `
giveBackHard  | 3 | angry dominate:0.6 dismiss:0.4             | aim       | the ball handed back as a hard chest pass (ai/self.js giveBackStyle, wire.onPass)
giveBackRoll  | 3 | dismiss mock:0.5 playful:0.5               | aim       | rolled back along the ground
giveBackLob   | 3 | playful tease:0.5                          | aim       | lobbed back high
giveBackBounce| 3 | playful cool:0.5                           | aim       | a bounce pass back
lookPause     | 1 | rubIn dominate                             | aim       | the attacker stops to look at a defender on the floor (ai/offense/attack.js)
goofWalk      | 1 | playful                                    |           | dribbling the ball up messing around (ai/brain.js checkUp)
showboatMove  | 1 | brag rubIn:0.6 playful:0.5                 |           | an extra dribble move for show (ai/offense/attack.js)
goofHeave     | 1 | playful brag:0.4                           |           | a deep chuck when it's lopsided
`;
// the moves built from the first catalogue's plan (gesture.js / brain / director), and room for the next
const BUILT = `
helpUp        | 3 | helpUp respect                             | aim still | bent over, a hand down to a fallen player (they walk over first: ai/brain.js)
standOver     | 3 | rubIn dominate                             | aim still | hands on the hips, staring straight down at a fallen player
chestBump     | 5 | celebrate dominate:0.5 escalate:0.4        | aim pair  | arms back, chests into each other (a friendly one, or squaring up)
slapFloor     | 3 | lockIn challenge                           | still     | low in a stance, both hands slapping the floor
ballSpin      | 2 | playful cool idle:0.5                      | ball      | the ball spinning on a finger over the head (ballctl.js spinBall)
shortsTug     | 2 | idle ritual                                |           | pulling the shorts up
headbandFix   | 2 | ritual cool:0.4 idle:0.4                   |           | both hands to the temples, pushing the headband back
tieShoe       | 4 | idle                                       | still     | crouched down tying a shoe
sitDown       | 4 | tired dejected                             | still     | sitting on the court, leaning back on the hands
catchBreath   | 3 | tired:0.8                                  |           | hands on the hips, head down, shoulders lifting with each breath (athlete/pacing.js rest)
bendOver      | 4 | tired:0.7                                  | still     | bent forward, hands braced on the thighs, head hanging (athlete/pacing.js rest)
crouchRest    | 4 | tired:0.5                                  | still     | a brief crouch, forearms on the knees (athlete/pacing.js rest)
flatOut       | 4 | tired:0.3                                  | still     | flat out on the back after a brutal session, hands on the belly (athlete/pacing.js rest: no game on)
`;
const BUILT_PLAY = `
lieDown       | 4 | dejected playful                           |           | lying flat on the court after a loss: the real fall, a long time down, the real get-up (talk/director.js)
strut         | 1 | cool brag                                  |           | walking back with the chest out, chin up (gesture.js posture)
slumpWalk     | 1 | dejected embarrassed:0.5                   |           | walking back head down, shoulders forward (gesture.js posture)
walkaway      | 1 | cool brag                                  |           | turning for home before the shot lands - rebound position given up (ai/brain.js rebound)
ballSlam      | 3 | angry frustrated                           |           | the ball slammed into the floor: it bounces up high (wire.onPass 'slam')
ballBat       | 3 | angry dismiss:0.4                          |           | the ball batted away with a hand (wire.onPass 'bat'; a hand, never a kick - the rig never animates legs for show)
idleDribble   | 1 | ritual playful idle                        |           | bouncing the ball at the top while waiting (ai/brain.js checkUp, restless)
mimic         | 3 | mirror mock                                | aim       | copying the other one's celebration right back (talk/director.js exchange: mirror)
`;
// designed, not built yet (the next ones go here: docs/EXPRESSION.md 'Next')
const PLANNED = ``;
function parse(src, kind) {
  const out = {};
  for (const raw of src.split('\n')) {
    const line = raw.trim(); if (!line) continue;
    const [id, tier, intents, flags, note] = line.split('|').map((s) => s.trim());
    const I = {};
    for (const tok of intents.split(/\s+/)) { const [k, w] = tok.split(':'); I[k] = w ? +w : 1; }
    const F = new Set((flags || '').split(/\s+/).filter(Boolean));
    out[id] = { id, kind, tier: +tier, intents: I, aim: F.has('aim'), pair: F.has('pair'), still: F.has('still'), ball: F.has('ball'), note };
  }
  return out;
}
export const PHYSICAL = { ...parse(T, 'gesture'), ...parse(BUILT, 'gesture'), ...parse(PLAY, 'play'), ...parse(BUILT_PLAY, 'play'), ...parse(PLANNED, 'planned') };
// every gesture that can express an intent (the realisation step: expr/engine.js)
export function physicalFor(intent, { maxTier = 5, kinds = ['gesture'] } = {}) {
  const out = [];
  for (const e of Object.values(PHYSICAL)) if (kinds.includes(e.kind) && e.tier <= maxTier && e.intents[intent]) out.push([e, e.intents[intent]]);
  return out;
}
