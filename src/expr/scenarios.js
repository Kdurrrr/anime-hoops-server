// The scenario index: every moment of a game of one-on-one where somebody might express something -
// the plays, the outcomes, and just as much the moments where nobody is doing anything (the check, the
// walk back, fetching the ball, waiting, the weather, the crowd, the end of the game).
//
// Each scenario: phase (where in the game), window (expr/taxonomy.js WINDOWS: how much room there is),
// rel (how much it asks to be reacted to, 0..1), detect (live: recognised now / planned: catalogued),
// how it's recognised (`keys`: situation keys from game/situations.js + highlights.js, or a director
// source), the intents of the one who did it (doer) and of the one it happened to (target), and the
// scenario lines it has (`talk`: talk/lines trigger names, doer/target).
//
// Table: id | phase | window | rel | detect | keys / source | doer intents | target intents | talk doer/target
const ROWS = `
# ---- encounters: people who come to the court (population/embody.js: they walk in, ask, wait, watch, notice)
askToRun      | court    | dead      | 0.5  | live    | @embody:askToRun            | greet negotiate:0.6 question:0.4 | greet acknowledge | -/-
challengeYou  | court    | dead      | 0.8  | live    | @embody:challenge           | challenge brag:0.4 dominate:0.3 | challenge lockIn:0.5 laughOff:0.4 | -/-
hesitate      | court    | dead      | 0.3  | live    | @embody:hesitate            | watch question:0.6 selfDeprecate:0.4 | encourage:0.5 watch | -/-
declined      | court    | dead      | 0.4  | live    | @embody:decline             | dismiss:0.5 sore:0.4 acknowledge laughOff:0.4 | acknowledge | -/-
gotNext       | court    | dead      | 0.4  | live    | @embody:waitNext            | challenge:0.5 lockIn watch impatient:0.4 | watch | -/-
recognized    | court    | dead      | 0.6  | live    | @embody:recognized          | cool acknowledge:0.6 hypeCrowd:0.4 | disbelief watch hypeCrowd:0.5 | -/-
knownRematch  | court    | dead      | 0.7  | live    | @embody:rematch             | vow challenge sore:0.4 | brag:0.5 acknowledge challenge:0.4 | -/-
friendCheer   | court    | justAfter | 0.5  | live    | @embody:friendScored        | hypeCrowd celebrate | celebrate:0.5 gratitude:0.4 | -/-
filmed        | court    | dead      | 0.4  | live    | @embody:crew                | cool:0.6 hypeSelf:0.5 brag:0.4 | watch | -/-
crowdForName  | court    | dead      | 0.5  | live    | @embody:buzz                | hypeCrowd:0.5 cool | watch hypeCrowd | -/-
# ---- before the game
arrive        | pregame  | dead      | 1    | live    | @matchStart                 | greet challenge:0.5 negotiate:0.4 | greet watch:0.5 | greet/greetBack
rulesTalk     | pregame  | dead      | 0.6  | live    | @matchStart+                | negotiate question:0.4 | negotiate acknowledge | -/-
sizeUp        | pregame  | dead      | 0.5  | live    | @matchStart                 | watch stoic challenge:0.5 | watch | -/-
# ---- the check-up
walkUp        | check    | check     | 0.3  | live    | @check                      | ritual lockIn hypeSelf:0.6 | watch challenge:0.6 | checkOff/checkDef
checkAfterMake| check    | check     | 0.45 | live    | @check:scorerKeeps          | brag:0.8 hypeSelf cool | vow lockIn frustrated:0.5 | checkOff/checkDef
checkAfterStop| check    | check     | 0.4  | live    | @check:afterStop            | lockIn vow:0.6 | challenge brag:0.5 | checkOff/checkDef
gamePointCheck| check    | check     | 0.75 | live    | @check:gamePoint            | lockIn hypeSelf challenge | lockIn vow challenge | gamePointCheck/gamePointCheck
ballSlam      | check    | dead      | 0.6  | live    | @ballSlam                   | angry frustrated | tease laughOff deescalate:0.5 dismiss:0.4 | -/-
holdingBall   | check    | check     | 0.7  | live    | @idleBall                   | ritual cool:0.5 | impatient | -/idleBall
checkPass     | check    | check     | 0.2  | live    | @checkPass                  | acknowledge challenge:0.5 | acknowledge | -/-
# ---- live play: offense
jabStep       | offense  | live      | 0.15 | live    | @jab                        | challenge watch | watch | -/-
moveAttempt   | offense  | live      | 0.1  | live    | @moveAttempt                | playful:0.4 | stoic dismiss:0.5 | -/-
combo         | offense  | live      | 0.35 | live    | combo                       | brag playful | watch stoic | -/-
stagger       | offense  | live      | 0.6  | live    | stagger                     | brag rubIn:0.6 cool:0.5 celebrate:0.4 | frustrated embarrassed vow:0.5 | iCrossed/gotCrossed
ankles        | offense  | live      | 0.95 | live    | ankles                      | rubIn mock brag cool:0.5 celebrate:0.4 helpUp:0.3 laughOff:0.2 | embarrassed angry:0.6 excuse laughOff:0.6 | iCrossed/gotCrossed
pumpFakeBite  | offense  | live      | 0.65 | live    | bit                         | rubIn:0.6 mock:0.6 brag cool:0.6 | selfBlame frustrated:0.6 | fakedThem/bitOnFake
pumpFakeHeld  | offense  | live      | 0.2  | live    | @fakeHeld                   | frustrated:0.4 | cool dismiss | -/-
drive         | offense  | live      | 0.1  | live    | @drive                      | hypeSelf | lockIn | -/-
# ---- the shot
release       | shot     | live      | 0.15 | live    | @release                    | cool watch | watch | -/-
greenRelease  | shot     | live      | 0.7  | live    | green                       | cool celebrate brag | disbelief sore:0.5 | iSplashed/theySplashed
walkawayShot  | shot     | live      | 0.3  | live    | @walkaway                   | cool brag | watch | -/-
# ---- makes
make          | make     | justAfter | 0.3  | live    | bucket swishTwo layup stepback fade turnaround pullUp sideStep airShot euro reverseLay hop spinLay floater fingerRoll scoop extendLay powerLay airLay weakHand | celebrate brag:0.6 cool:0.6 | frustrated respect:0.5 sore:0.4 | iScored/theyScored
splash        | make     | justAfter | 0.55 | live    | three splash deepSplash makeItRain heatCheck | celebrate cool brag silence:0.3 | frustrated respect:0.6 disbelief:0.5 | iSplashed/theySplashed
dunk          | make     | justAfter | 0.7  | live    | dunk powerSlam windmill tomahawk d360 d180 betweenLegs behindBack cradle liberty reverseDunk backscratcher cockBack doubleClutch switchHands standing dropIn extendDunk skyDunk | celebrate dominate hypeCrowd | disbelief respect:0.6 frustrated | iDunked/theyDunked
poster        | make     | justAfter | 1    | live    | poster posterAndOne         | dominate rubIn celebrate silence:0.4 hypeCrowd:0.5 apologize:0.2 | embarrassed angry protest | iPostered/gotPostered
tough         | make     | justAfter | 0.6  | live    | inYaFace tough circus       | brag celebrate cool | disbelief sore respect:0.5 | toughMake/theyHitTough
andOne        | make     | justAfter | 0.9  | live    | andOne                      | celebrate dominate hypeSelf | protest frustrated | andOne/fouledAndOne
luckyMake     | make     | justAfter | 0.55 | live    | rolledIn                    | gratitude laughOff:0.5 brag:0.4 | sore disbelief | luckyMake/theyLucky
crossAndScore | make     | justAfter | 0.95 | live    | ankleScore                  | rubIn brag celebrate cool:0.5 celebrate:0.6 | embarrassed angry | crossAndScore/crossedAndScored
fakeAndScore  | make     | justAfter | 0.65 | live    | fakeScore                   | brag rubIn:0.5 cool | selfBlame frustrated | fakedThem/bitOnFake
comboScore    | make     | justAfter | 0.5  | live    | comboScore                  | brag celebrate cool | frustrated respect:0.4 | iScored/theyScored
putback       | make     | justAfter | 0.4  | live    | putback                     | hypeSelf celebrate | frustrated selfBlame:0.5 | iScored/theyScored
stealScore    | make     | justAfter | 0.6  | live    | stealScore                  | rubIn brag | selfBlame frustrated | iScored/theyScored
answered      | make     | justAfter | 0.8  | live    | answered                    | retort brag challenge | acknowledge frustrated:0.5 | answered/gotAnswered
finally       | make     | justAfter | 0.55 | live    | iceBreaker                  | gratitude celebrate | - | finally/-
rimHang       | make     | justAfter | 0.5  | live    | rimHang                     | dominate celebrate | frustrated | -/-
noCount       | make     | dead      | 0.65 | live    | noCount                     | confused selfBlame protest:0.5 | joke laughOff:0.5 | noCount/-
goaltend      | make     | dead      | 0.5  | live    | goaltend                    | protest disbelief | - | goaltended/-
# ---- misses
miss          | miss     | live      | 0.17 | live    | brick backIron glassMiss openMiss layupMiss deadLegs coolOff heatCheckMiss | frustrated excuse selfBlame:0.6 laughOff:0.5 | mock:0.5 sarcasm:0.4 encourage:0.3 | iMissed/theyMissed
inAndOut      | miss     | live      | 0.3  | live    | inAndOut                    | disbelief frustrated | gratitude | iMissed/theyMissed
airball       | miss     | justAfter | 0.85 | live    | airball                     | embarrassed laughOff excuse | mock rubIn encourage:0.4 laughOff:0.4 joke:0.4 | iAirballed/theyAirballed
missedDunk    | miss     | justAfter | 0.9  | live    | missedDunk slipDunk         | embarrassed disbelief laughOff | mock rubIn laughOff:0.5 encourage:0.4 | iMissedDunk/theyMissedDunk
coldStreak    | miss     | justAfter | 0.6  | live    | brickCity                   | frustrated dejected selfDeprecate:0.5 | mock tease encourage:0.4 | imCold/theyCold
# ---- defense
block         | defense  | justAfter | 0.85 | live    | block rejection stuffed swatOut pinned smallBlock | dominate celebrate rubIn silence:0.4 lockIn:0.5 cool:0.4 | protest frustrated embarrassed:0.5 | iBlocked/gotBlocked
chaseDown     | defense  | justAfter | 0.95 | live    | chase                       | celebrate dominate hypeCrowd | disbelief embarrassed | iBlocked/gotBlocked
steal         | defense  | justAfter | 0.75 | live    | steal picked                | rubIn brag celebrate cool:0.5 hypeSelf:0.5 | protest selfBlame | iStole/gotStolen
lockdown      | defense  | dead      | 0.55 | live    | lockdown lockdownMode clutchStop | dominate brag lockIn | frustrated vow | iLocked/gotLocked
stop          | defense  | dead      | 0.2  | live    | stop                        | lockIn acknowledge:0.4 | frustrated:0.4 | -/-
charge        | defense  | dead      | 0.7  | live    | charge                      | celebrate dominate:0.5 | protest frustrated | tookCharge/chargedOn
# ---- bodies
trucked       | contact  | justAfter | 0.8  | live    | trucked bodied              | dominate brag | protest angry | iTrucked/gotTrucked
hardFoul      | contact  | dead      | 0.7  | live    | hardFoul                    | apologize dismiss:0.5 dominate:0.4 | protest angry | iFouledHard/gotFouledHard
opponentDown  | contact  | dead      | 0.6  | live    | @fall                       | helpUp rubIn:0.6 apologize:0.5 laughOff:0.3 | embarrassed laughOff angry:0.4 | -/-
gotUp         | contact  | dead      | 0.25 | live    | @gotUp                      | ritual vow:0.5 | - | -/-
jumpBall      | contact  | dead      | 0.55 | live    | jumpBall                    | protest joke:0.6 negotiate:0.5 | protest joke:0.6 | jumpBall/jumpBall
# ---- rebounds and loose balls
offBoard      | rebound  | live      | 0.15 | live    | offBoard                    | hypeSelf | frustrated:0.5 | offBoard/-
boxOut        | rebound  | live      | 0.2  | live    | boxOut                      | lockIn brag:0.4 | frustrated | -/-
skyBoard      | rebound  | live      | 0.3  | live    | skyBoard                    | celebrate | disbelief | -/-
hustle        | rebound  | live      | 0.2  | live    | hustle                      | hypeSelf | - | -/-
fumble        | turnover | dead      | 0.5  | live    | fumble                      | embarrassed selfBlame laughOff:0.5 | mock rubIn:0.5 | -/-
outOfBounds   | turnover | dead      | 0.5  | live    | oob                         | protest ownCall excuse | acknowledge | iWentOut/-
travel        | turnover | dead      | 0.4  | live    | @travel                     | protest:0.3 | protest mock:0.5 | -/-
# ---- streaks, runs, the score
hot           | score    | dead      | 0.7  | live    | heating onFire zone         | brag celebrate cool | frustrated disbelief | imHot/theyHot
run           | score    | dead      | 0.6  | live    | run                         | brag dominate | frustrated vow | myRun/theirRun
leadChange    | score    | dead      | 0.5  | live    | leadChange                  | brag hypeSelf | frustrated vow | tookLead/lostLead
tied          | score    | dead      | 0.4  | live    | tied                        | hypeSelf challenge | vow lockIn | tiedIt/theyTied
gamePoint     | score    | dead      | 0.6  | live    | gamePoint nextWins          | lockIn brag:0.5 | lockIn vow | gamePoint/theirGamePoint
savedGamePoint| score    | dead      | 0.6  | live    | savedGP                     | hypeSelf vow | frustrated | savedGP/theySaved
firstBucket   | score    | dead      | 0.35 | live    | firstBlood                  | celebrate brag:0.5 | vow:0.5 | firstBucket/-
blowout       | score    | dead      | 0.4  | live    | @blowout                    | dismiss playful brag | dejected vow | -/-
# ---- the end
win           | end      | over      | 1    | live    | win gameWinner winDunk blowout | celebrate brag farewell:0.6 | farewell respect:0.6 sore:0.5 angry:0.4 | won/lost
winSkunk      | end      | over      | 1    | live    | skunk                       | brag rubIn celebrate farewell:0.5 respect:0.3 | embarrassed dejected sore | wonSkunk/lostSkunk
winComeback   | end      | over      | 1    | live    | comeback                    | celebrate hypeSelf | dejected angry | wonComeback/lostComeback
handshake     | end      | over      | 0.6  | live    | @gameOver+                  | farewell respect | farewell respect sore:0.4 | -/-
rematch       | end      | over      | 0.5  | live    | @rematch                    | challenge negotiate | challenge negotiate | -/-
# ---- downtime: nobody is playing
deadWait      | downtime | dead      | 0.2  | live    | @wait                       | idle ritual watch | idle | -/-
fetchBall     | downtime | dead      | 0.35 | live    | @fetch                      | frustrated:0.5 joke idle | impatient joke:0.5 | -/-
strangerFetch | downtime | dead      | 0.4  | live    | @strangerFetch              | gratitude | gratitude | -/-
tired         | downtime | dead      | 0.6  | live    | @tired                      | tired | tease:0.4 | tired/-
rain          | downtime | dead      | 0.45 | live    | @rain                       | joke excuse idle | joke | rain/-
selfTalk      | downtime | dead      | 0.6  | live    | @selfTalk                   | coachSelf joke angry:0.5 | confused:0.4 | selfTalk/-
crowdLoud     | downtime | dead      | 0.3  | live    | @crowd                      | hypeCrowd | dismiss | -/-
nightLights   | downtime | dead      | 0.15 | live    | @night                      | idle joke | idle | -/-
# ---- the social layer (one person doing something at the other)
tauntedBy     | social   | dead      | 0.85 | live    | @taunt                      | - | retort escalate laughOff deescalate ignore mirror acknowledge | -/tauntedBy
respected     | social   | dead      | 0.75 | live    | @respect                    | - | respect acknowledge deescalate:0.5 dismiss:0.3 | -/respectedBy
ignored       | social   | dead      | 0.3  | live    | @ignored                    | frustrated:0.5 laughOff challenge | - | -/-
mirrored      | social   | dead      | 0.6  | live    | @mirror                     | - | laughOff angry:0.6 respect:0.4 | -/-
beef          | social   | check     | 0.5  | live    | @beef                       | vow challenge retort | watch | -/-
# ---- the human's keys
humanTaunt    | human    | dead      | 1    | live    | Q                           | brag mock rubIn challenge cool | - | qNeutral/-
humanRespect  | human    | dead      | 1    | live    | E                           | respect compliment acknowledge | - | eRespect/-
`;
const parseIntents = (s) => { const o = {}; if (!s || s === '-') return o; for (const t of s.split(/\s+/)) { const [k, w] = t.split(':'); o[k] = w ? +w : 1; } return o; };
export const SCENARIOS = {};
for (const raw of ROWS.split('\n')) {
  const line = raw.trim(); if (!line || line.startsWith('#')) continue;
  const [id, phase, window, rel, detect, keys, doer, target, talk] = line.split('|').map((s) => s.trim());
  const [td, tt] = (talk || '-/-').split('/');
  const src = keys.startsWith('@') || keys === 'Q' || keys === 'E' ? keys : null;
  const live = detect === 'live' && !src;
  SCENARIOS[id] = { id, phase, window, rel: +rel, detect, source: src, keys: live ? keys.split(/\s+/).filter(Boolean) : [],
    describe: live || src ? null : keys, doer: parseIntents(doer), target: parseIntents(target), talk: { doer: td === '-' ? null : td, target: tt === '-' ? null : tt } };
}
// a recognised situation key (game/situations.js / highlights.js) -> its scenario
export const KEY_TO_SCENARIO = {};
for (const s of Object.values(SCENARIOS)) for (const k of s.keys) KEY_TO_SCENARIO[k] = s.id;
// a talk trigger -> the scenario and role it belongs to (for lines written per trigger)
export const TRIGGER_TO_SCENARIO = {};
for (const s of Object.values(SCENARIOS)) {
  if (s.talk.doer && !TRIGGER_TO_SCENARIO[s.talk.doer]) TRIGGER_TO_SCENARIO[s.talk.doer] = { id: s.id, role: 'doer' };
  if (s.talk.target && !TRIGGER_TO_SCENARIO[s.talk.target]) TRIGGER_TO_SCENARIO[s.talk.target] = { id: s.id, role: 'target' };
}
