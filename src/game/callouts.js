// The call-out library: what the court says when something happens. Pure presentation - nothing here
// is read by the simulation, the AI or the rules. game/situations.js recognises the situation from what
// physically happened (events, bodies, the score); this file only holds the words and how they look.
//
// Each situation:
//   pri     how big a moment it is (0..110): decides which line wins when several fire at once, and the
//           tier - mega (80+: the whole screen reacts), big (45+: the banner), tag (a small word over
//           the athlete's head). Repeats lose a little each time (novelty), so the tenth euro step is
//           a tag, not a banner.
//   style   the animation (index.html: .co-<style>): pop slam splash fire ice shake topple droop lock
//           stamp spin green zip rise wobble confetti
//   sting   the sound (audio.js sting()): hype mega splash sad airball green lock ice fire crack zip
//           thud win tick horn
//   chip    the short label it becomes when a bigger line takes the banner ("STEP-BACK", "{d} FT")
//   lines   the banner text (picked from a shuffle bag: no repeat until the bag runs out)
//   subs    the line under it ({by} {on} {d} {n} {run} {score} {move} {dunk} {h} {ms} are filled in)
//   at      'on': a tag goes over the other athlete (the one it happened TO)
const S = {};
const def = (key, pri, style, sting, chip, lines, subs = [], opt = {}) => { S[key] = { key, pri, style, sting, chip, lines, subs, ...opt }; };
// (misses, turnovers, a foul you committed: a low moment - it never extends anybody's combo counter)
const NEG = new Set(['missedDunk', 'slipDunk', 'airball', 'inAndOut', 'brick', 'brickCity', 'backIron', 'glassMiss', 'openMiss', 'layupMiss', 'deadLegs', 'coolOff', 'heatCheckMiss', 'fumble', 'oob', 'noCount', 'releaseEarly', 'releaseLate', 'hardFoul', 'goaltend']);

// ------------------------------------------------------------------ jump shots: makes
def('splash', 64, 'splash', 'splash', 'SPLASH', [
  'SPLAAASH', 'SPLASH!', 'WET', 'CASH', 'NOTHING BUT NET', 'DRIPPING', 'BANG!', 'MONEY', 'SPLISH SPLASH',
  'BOTTOMS', 'PURE', 'RAINDROP', 'SPLAAAAAAASH', 'H2O', 'SOAKED', 'DRENCHED', 'NET DIDN\'T MOVE... OK IT DID',
], ['{d} ft, all net', '{by}, string music', 'didn\'t even touch the rim', '{by} from {d}']);
def('deepSplash', 72, 'splash', 'splash', 'DEEP {d}FT', [
  'FROM DOWNTOWN', 'WAY DOWNTOWN', 'LOGO RANGE', 'PARKING LOT', 'FROM THE CAR', 'ZIP CODE CHANGE', 'DEEEEEP',
  'OUT OF STATE', 'FROM THE BEACH', 'FROM THE PIER', 'NEED A PASSPORT', 'LIMITLESS', 'TOO FAR? NAH', 'GPS COORDINATES',
], ['{d} feet out', '{by} pulled from {d}', 'that\'s a {d}-footer', 'range? unlimited']);
def('three', 42, 'pop', 'hype', 'FROM DEEP', [
  'FROM DEEP', 'BOMBS AWAY', 'LONG BALL', 'BULLSEYE', 'DIALED IN', 'OUTSIDE', 'BANG', 'DEEP BALL',
], ['{by} from {d} ft', 'beyond the arc']);
def('inYaFace', 74, 'shake', 'mega', 'IN YA FACE', [
  'IN YA FACE', 'IN YOUR GRILL', 'DON\'T CARE', 'THROUGH THE HAND', 'TOO EASY', 'CONTEST THAT', 'YOU WERE RIGHT THERE',
  'SEE ME?', 'HAND IN THE FACE? CUTE', 'WHO\'S GUARDING?', 'RIGHT OVER YOU', 'NOT ENOUGH',
], ['over {onS} hand', '{on} was all over it', 'a hand in the face and still', '{by} over {on}']);
def('stepback', 58, 'zip', 'zip', 'STEP-BACK', [
  'STEP-BACK', 'SEE YA', 'BACK IT UP', 'COOKED', 'CREATING SPACE', 'BYE BYE', 'MAKE SOME ROOM', 'ONE STEP BACK',
  'STEP-BACK SAUCE', 'BEEP BEEP BEEP',
], ['{by} made the room', 'one step back, two points up', '{on} couldn\'t get there']);
def('fade', 54, 'rise', 'hype', 'FADEAWAY', [
  'FADEAWAY', 'BUTTER', 'SMOOTH', 'FADE TO BLACK', 'FALLING AWAY', 'SILKY', 'THE FADE', 'FADING... MONEY', 'LEANING TOWER',
], ['falling away from {d}', '{by} with the fade', 'too smooth']);
def('turnaround', 52, 'spin', 'hype', 'TURNAROUND', [
  'TURNAROUND J', 'TURN AND BURN', 'SPIN AND WIN', 'BACK TO THE BASKET', 'SHOULDER, TURN, BUCKET', 'ABOUT FACE',
], ['{by} turned and fired', 'from the post']);
def('pullUp', 46, 'pop', 'hype', 'PULL-UP', [
  'PULL-UP J', 'STOP AND POP', 'PULL UP!', 'J ON YA', 'BRAKES & BUCKETS', 'QUICK TRIGGER', 'RISE AND FIRE',
], ['{by} pulled up from {d}', 'off the bounce']);
def('sideStep', 50, 'zip', 'zip', 'SIDE-STEP', [
  'SIDE-STEP', 'SCOOT & SHOOT', 'SIDEWAYS', 'SHIMMY & SHOOT', 'SLIDE OVER, SPLASH OVER',
], ['{by} slid to the side', 'sidestep, splash']);
def('airShot', 52, 'rise', 'hype', 'MIDAIR', [
  'MIDAIR ADJUSTMENT', 'IMPROVISED', 'IN-FLIGHT', 'MADE IT UP UP THERE', 'FREESTYLE',
], ['decided in the air', '{by} figured it out up there']);
def('bank', 50, 'pop', 'hype', 'GLASS', [
  'CALLED GLASS', 'OFF THE GLASS', 'BANK\'S OPEN', 'GLASS HOUSE', 'BANK DEPOSIT', 'WINDOW SHOT', 'OLD SCHOOL', 'USE THE BOARD',
], ['the bank is open', 'kiss off the glass']);
def('rolledIn', 46, 'wobble', 'tick', 'LUCKY ROLL', [
  'SHOOTER\'S ROLL', 'FRIENDLY BOUNCE', 'KISSED IT', 'ROLL... IN', 'LUCKY!', 'THE RIM LIKES YOU', 'GOT THE BOUNCE',
  'TOOK THE SCENIC ROUTE', 'DRAMATIC', 'AROUND AND IN', 'SUSPENSE',
], ['it thought about it', 'the rim said fine', 'round and round and in']);
def('green', 78, 'green', 'splash', 'GREEN', [
  'GREEN', 'GREEEEEN', 'GREEN FN', 'PERFECT RELEASE', 'GREEN LIGHT', 'CERTIFIED GREEN', 'PURE GREEN', 'LIME TIME',
  'GO GREEN', 'MINT', 'EXCELLENT RELEASE', 'TEXTBOOK', 'FLAWLESS', 'GREEN MACHINE', 'EMERALD', 'GREEN GREEN GREEN',
], ['perfect timing, perfect release', '{by}: no notes', 'right at the top, all net', 'the release was perfect']);
def('heatCheck', 66, 'fire', 'fire', 'HEAT CHECK', [
  'HEAT CHECK', 'HEAT CHECK PASSED', 'SURE, WHY NOT', 'IT\'S A HEATER', 'FEELING IT', 'TOO HOT', 'SHOULDN\'T HAVE... BUT DID',
], ['{n} straight, from {d}', '{by}: feeling it']);
def('swishTwo', 30, 'pop', 'tick', 'SWISH', ['SWISH', 'NET', 'ALL NET', 'CLEAN', 'SNAP', 'ZIP', 'SILK'], [], { tier: 'tag' });
def('bucket', 12, 'pop', 'tick', 'BUCKET', ['BUCKET', 'BUCKETS', 'COUNT IT', 'GOOD', 'EASY', 'NICE', 'YES', 'MONEY', 'GET BUCKETS', 'SCORE'], [], { tier: 'tag' });
def('weakHand', 40, 'pop', 'tick', 'OFF HAND', ['OFF HAND', 'WRONG HAND, NO PROBLEM', 'AMBIDEXTROUS', 'BOTH HANDS WORK', 'OTHER HAND TOO?'], ['with the off hand'], { tier: 'tag' });
def('wrongFoot', 36, 'wobble', 'tick', 'WRONG FOOT', ['WRONG FOOT', 'UNORTHODOX', 'FUNKY', 'OFF THE WRONG FOOT', 'WEIRD... WORKED'], [], { tier: 'tag' });
def('tough', 58, 'shake', 'hype', 'TOUGH', [
  'TOUGH BUCKET', 'TOUGH SHOT', 'DIFFICULTY: HIGH', 'HARD MODE', 'HOW?', 'THAT\'S RIDICULOUS', 'GOOD D, BETTER O', 'DEGREE OF DIFFICULTY',
], ['through real defense', '{on} did everything right']);

// ------------------------------------------------------------------ finishes at the rim
def('euro', 56, 'zip', 'zip', 'EURO', ['EURO STEP', 'EUROTRIP', 'EURO\'D', 'PASSPORT STAMPED', 'ZIG ZAG', 'LEFT, RIGHT, BUCKET', 'WRONG WAY, BUDDY'], ['{by} with the euro', '{on} went the wrong way']);
def('reverseLay', 54, 'spin', 'hype', 'REVERSE', ['REVERSE', 'OTHER SIDE', 'BACKWARDS?!', 'REVERSE CARD', 'USE THE RIM', 'UNDER AND UP', 'RIM PROTECTION... FOR ME'], ['around the rim', 'the rim as a shield']);
def('hop', 48, 'pop', 'hype', 'HOP STEP', ['HOP STEP', 'HOP ON IT', 'BUNNY HOP', 'JUMP STOP, BUCKET', 'HIPPITY HOP'], ['two feet, two points']);
def('spinLay', 64, 'spin', 'hype', '360', ['360 LAYUP', 'SPIN CYCLE', 'TORNADO', 'WASHING MACHINE', 'ROUND & ROUND', 'DIZZY', 'TWIRL', 'SPINNING TOP'], ['{by} spun all the way round', 'full spin, soft finish']);
def('floater', 50, 'rise', 'hype', 'FLOATER', ['TEARDROP', 'FLOATER', 'RAINBOW', 'SOFT TOUCH', 'UP & OVER', 'FLOAT LIKE A FEATHER', 'FEATHERWEIGHT', 'LOB IT IN'], ['over the big man', 'feathered in from {d}']);
def('fingerRoll', 48, 'rise', 'hype', 'FINGER ROLL', ['FINGER ROLL', 'SMOOTH ROLL', 'OLD SCHOOL ROLL', 'ROLL IT IN', 'ICE ROLL'], ['off the fingertips']);
def('scoop', 50, 'pop', 'hype', 'SCOOP', ['SCOOP', 'UNDERHAND', 'GRANNY SCOOP', 'SCOOPED', 'SHOVEL', 'ICE CREAM SCOOP'], ['from below the rim']);
def('extendLay', 48, 'pop', 'hype', 'LONG ARM', ['LONG ARMS', 'STRETCH', 'WINGSPAN', 'REACH', 'ALL ARM'], ['reached all the way']);
def('powerLay', 50, 'slam', 'thud', 'POWER', ['STRONG TO THE HOLE', 'POWER MOVE', 'BULLY BALL', 'GROWN MAN', 'THROUGH YOU', 'GO STRONG'], ['off two feet, through it']);
def('airLay', 52, 'rise', 'hype', 'HANG TIME', ['HANG TIME', 'SUSPENDED', 'FLOATING', 'AIRWALK', 'STILL UP THERE'], ['{by} hung around']);
def('circus', 66, 'wobble', 'mega', 'CIRCUS', ['CIRCUS SHOT', 'ACROBATIC', 'HOW DID THAT GO IN', 'CONTORTIONIST', 'WITCHCRAFT', 'GYMNAST', 'BENDY'], ['through all of {on}', 'contested and still']);
def('layup', 14, 'pop', 'tick', 'LAYUP', ['LAYUP', 'EASY TWO', 'FINGERTIPS', 'LAID IN', 'SOFT'], [], { tier: 'tag' });

// ------------------------------------------------------------------ dunks
def('dunk', 50, 'slam', 'thud', 'SLAM', ['SLAM', 'JAM', 'THROWN DOWN', 'FLUSH', 'HAMMER', 'BOOM', 'DUNKED IT', 'SLAM DUNK'], ['{by} threw it down', '{dunk}']);
def('powerSlam', 68, 'slam', 'mega', 'THUNDER', ['THUNDER', 'RIM\'S SHAKING', 'SHATTERED', 'EARTHQUAKE', 'SEISMIC', 'DEMOLITION', 'WRECKING BALL', 'RICHTER SCALE'], ['the whole hoop is shaking', '{dunk}, all power']);
def('windmill', 82, 'spin', 'mega', 'WINDMILL', ['WINDMILL', 'WIND IT UP', 'FULL ROTATION', 'WINDMILL CITY', 'PROPELLER', 'CRANKED IT'], ['{by} wound all the way up', 'the full windmill']);
def('tomahawk', 70, 'slam', 'mega', 'TOMAHAWK', ['TOMAHAWK', 'CHOP', 'AXE', 'TOMAHAWK CHOP', 'TIMBER-HAWK', 'BEHIND THE HEAD'], ['from way back', '{dunk}']);
def('d360', 84, 'spin', 'mega', '360', ['THREE-SIXTY', '360 SLAM', 'SPIN TO WIN', 'FULL CIRCLE', 'AROUND THE WORLD', 'HELICOPTER', 'BEYBLADE', 'ROTATION NATION'], ['all the way around', '{by} spun 360']);
def('d180', 70, 'spin', 'hype', '180', ['180', 'BACKWARDS JAM', 'SPUN IT', 'HALF TURN, FULL SLAM', 'LOOK MA, NO EYES'], ['facing the wrong way']);
def('betweenLegs', 86, 'spin', 'mega', 'BETWEEN THE LEGS', ['BETWEEN THE LEGS', 'THROUGH THE LEGS?!', 'ILLEGAL', 'ARE YOU SERIOUS', 'UNREAL', 'VIDEO GAME', 'DELETE THAT', 'NO WAY'], ['through the legs IN THE AIR', '{by}: not human']);
def('behindBack', 84, 'spin', 'mega', 'BEHIND THE BACK', ['BEHIND THE BACK', 'WHERE\'D IT GO', 'MAGICIAN', 'SLEIGHT OF HAND', 'ABRACADABRA', 'NOW YOU SEE IT'], ['behind the back, midair']);
def('cradle', 84, 'rise', 'mega', 'CRADLE', ['ROCK THE CRADLE', 'LULLABY', 'NIGHT NIGHT', 'ROCKABYE', 'SWEET DREAMS', 'BEDTIME'], ['rocked it to sleep']);
def('liberty', 82, 'rise', 'mega', 'LIBERTY', ['STATUE OF LIBERTY', 'FREEDOM', 'TORCH LIT', 'LADY LIBERTY', 'HOLD IT HIGH'], ['torch held high']);
def('reverseDunk', 68, 'spin', 'mega', 'REVERSE JAM', ['REVERSE JAM', 'REVERSE SLAM', 'NO LOOK JAM', 'BACKWARDS BOOM', 'UNDER & OVER'], ['back to the rim, still slammed']);
def('backscratcher', 72, 'slam', 'mega', 'BACKSCRATCHER', ['BACKSCRATCHER', 'SCRATCH THAT ITCH', 'ALL THE WAY BACK', 'BACK RUB'], ['ball behind the head']);
def('cockBack', 70, 'slam', 'mega', 'COCKED BACK', ['COCKED BACK', 'LOADED', 'CATAPULT', 'SLINGSHOT', 'RELOAD... FIRE'], ['loaded all the way back']);
def('doubleClutch', 72, 'rise', 'mega', 'DOUBLE CLUTCH', ['DOUBLE CLUTCH', 'HANG TIME', 'STILL UP THERE', 'PAUSE BUTTON', 'GRAVITY? NO'], ['{by} had time to think']);
def('switchHands', 70, 'zip', 'hype', 'SWITCH HANDS', ['SWITCH HANDS', 'HAND-OFF', 'SWITCHEROO', 'OTHER HAND, SLAM'], ['switched in the air']);
def('standing', 55, 'slam', 'thud', 'STANDING', ['STANDING SLAM', 'NO RUN-UP NEEDED', 'FLAT-FOOTED', 'BOING', 'POGO STICK'], ['from a standstill']);
def('dropIn', 48, 'wobble', 'tick', 'BARELY', ['BARELY', 'JUST ENOUGH', 'DROPPED IT IN', 'POLITE DUNK', 'DUNK... TECHNICALLY', 'COUNTS THOUGH'], ['by a fingernail']);
def('extendDunk', 55, 'zip', 'thud', 'LONG ARM', ['LONG ARM', 'REACHED IT', 'EXTENDO', 'FULL STRETCH'], ['arm all the way out']);
def('skyDunk', 80, 'rise', 'mega', 'SKY HIGH', ['OUT OF THE GYM', 'SKY HIGH', 'AIR TRAFFIC CONTROL', 'CLEARANCE GRANTED', 'TAKEOFF', 'TO THE MOON', 'BOUNCY', 'HEAD AT THE RIM'], ['{h} ft off the ground', 'elevator to the top floor']);
def('rimHang', 42, 'rise', 'tick', 'HANGING', ['HANGING ON', 'HANG IN THERE', 'SWINGING', 'MONKEY BARS', 'STAY UP THERE'], [], { tier: 'tag' });
def('missedDunk', 62, 'droop', 'sad', 'RIM WON', ['RIM WON', 'DENIED BY IRON', 'OOPS', 'BLEW IT', 'THE RIM SAID NO', 'CLANK-A-DUNK', 'EMBARRASSING', 'NOT LIKE THIS'], ['the rim is undefeated', '{by} missed a dunk', 'iron 1, {by} 0']);
def('slipDunk', 60, 'droop', 'sad', 'SLIPPED', ['BUTTERFINGERS', 'SLIPPED', 'LOST IT IN THE AIR', 'GREASY HANDS', 'WHERE\'S THE BALL?'], ['it got away up there']);
def('poster', 96, 'shake', 'mega', 'POSTER', [
  'POSTERIZED', 'PUT \'EM ON A POSTER', 'IN YA FACE', 'FRAME IT', 'SIT DOWN', 'RIP', 'CALL YOUR MOM', 'PRINT IT',
  'WALLPAPER', 'ON THE WALL NOW', 'CERTIFIED POSTER', 'OBITUARY', 'NO MERCY',
], ['right on top of {on}', 'framed: {on}', '{by} over {on}', 'over {on}, through {on}']);
def('posterAndOne', 98, 'shake', 'mega', 'POSTER + 1', ['AND ONE... POSTER', 'POSTER PLUS THE FOUL', 'DOUBLE DISRESPECT', 'FOUL? STILL POSTER'], ['fouled AND posterized', '{on} paid for it twice']);

// ------------------------------------------------------------------ fouls and bodies
def('andOne', 80, 'stamp', 'horn', 'AND ONE', ['AND ONE', 'AND-ONE!', 'AND ONE, BABY', 'COUNT IT', 'PLUS THE HARM', 'THROUGH CONTACT', 'FOUL? DON\'T CARE', 'AND 1!!'], ['through the foul', '{on} fouled and it still went', 'count it']);
def('hardFoul', 44, 'shake', 'thud', 'HARD FOUL', ['HARD FOUL', 'WELCOME TO THE PARK', 'NO LAYUPS', 'HACK', 'GOT HACKED', 'THAT\'S A FOUL'], ['{by} on {on}'], { tier: 'tag', at: 'on' });
def('charge', 66, 'stamp', 'thud', 'CHARGE', ['TOOK THE CHARGE', 'CHARGE!', 'TAKE ONE FOR THE TEAM', 'BRICK WALL', 'PLANTED', 'OFFENSIVE FOUL', 'SACRIFICE'], ['{by} stood their ground', '{on} ran right through']);
def('trucked', 70, 'shake', 'crack', 'TRUCKED', ['TRUCKED', 'BULLDOZER', 'RUN OVER', 'FREIGHT TRAIN', 'BOWLING BALL', 'STEAMROLLED', 'BEEP BEEP, MOVE'], ['{on} got flattened', 'through {on}']);
def('bodied', 52, 'shake', 'thud', 'BODIED', ['BODIED', 'WALL UP', 'STONE WALL', 'NOT THROUGH HERE', 'BOUNCED OFF', 'ROAD CLOSED'], ['{on} bounced off {by}']);

// ------------------------------------------------------------------ defense
def('block', 62, 'stamp', 'thud', 'BLOCKED', ['BLOCKED', 'SWAT', 'GET THAT OUTTA HERE', 'NOPE', 'DENIED', 'NOT TODAY', 'SEND IT BACK', 'NO SIR', 'BLOCKED SHOT'], ['{by} got a hand on it', '{on} got sent back']);
def('rejection', 88, 'stamp', 'mega', 'REJECTED', ['REJECTED', 'RETURN TO SENDER', 'NOT IN MY HOUSE', 'GET IT OUT', 'WRONG ADDRESS', 'VOLLEYBALL SPIKE', 'SWATTED', 'NO FLY ZONE', 'BLOCK PARTY', 'MY HOUSE MY RULES', 'GET THAT WEAK STUFF OUT'], ['{by} sent it back', 'not in {byS} house', 'sorry {on}']);
def('chase', 90, 'zip', 'mega', 'CHASE-DOWN', ['CHASE-DOWN', 'FROM BEHIND', 'NEVER GIVE UP', 'HUSTLE', 'COULDN\'T OUTRUN IT', 'SNEAK ATTACK', 'BEHIND YOU!', 'RUN IT DOWN'], ['{by} ran {on} down', 'never quit on the play']);
def('stuffed', 90, 'stamp', 'mega', 'STUFFED', ['STUFFED', 'DUNK DENIED', 'NOT ON MY WATCH', 'SENT BACK UP', 'CANCELED', 'DUNK? NO', 'DENIED AT THE RIM'], ['{by} stuffed the dunk', '{on} tried to dunk on {by}. no.']);
def('swatOut', 86, 'shake', 'mega', 'INTO THE CROWD', ['INTO THE CROWD', 'TO THE BEACH', 'IN THE OCEAN', 'SOUVENIR', 'GO GET IT', 'SECTION 12', 'FETCH'], ['swatted out of the court', 'somebody go get that']);
def('pinned', 84, 'stamp', 'mega', 'PINNED', ['PINNED', 'GLASS PIN', 'STAPLED', 'STUCK ON THE BOARD', 'FRAMED ON THE GLASS'], ['pinned against the glass']);
def('smallBlock', 40, 'pop', 'tick', 'SMALL BUT MIGHTY', ['SMALL BUT MIGHTY', 'SIZE DOESN\'T MATTER', 'BIG HOPS', 'GIANT KILLER'], [], { tier: 'tag' });
def('steal', 60, 'zip', 'zip', 'STEAL', ['STOLEN', 'PICKPOCKET', 'YOINK', 'SNATCHED', 'THIEF', 'TAKEAWAY', 'MINE NOW', 'SWIPED', 'STICKY FINGERS', 'GIMME', 'SHOPLIFTED'], ['{by} took it', 'right off {on}', 'too loose, {on}']);
def('picked', 64, 'zip', 'zip', 'PICKED', ['PICKED HIS POCKET', 'CHECK YOUR POCKETS', 'WALLET\'S GONE', 'STRIPPED', 'POCKET WATCHING', 'CLEAN PICK', 'PICKED CLEAN'], ['{by} stripped {on}', '{on} never saw it']);
def('stealScore', 66, 'zip', 'hype', 'STEAL + SCORE', ['STEAL & SCORE', 'TAKEAWAY + BUCKET', 'TURNOVER TAX', 'FREE MONEY', 'INTEREST PAID', 'TOLL PAID', 'GIFT RECEIVED'], ['from the steal', '{on} paid for that turnover']);
def('lockdown', 66, 'lock', 'lock', 'LOCKDOWN', ['LOCKDOWN', 'LOCKED UP', 'CLAMPED', 'ON LOCK', 'NOTHING EASY', 'IN THE JERSEY', 'SHADOW', 'ERASED', 'SMOTHERED', 'PADLOCK', 'NO AIR', 'NO SPACE'], ['{by} gave {on} nothing', 'contested and stopped', 'nothing open, nothing easy']);
def('lockdownMode', 80, 'lock', 'lock', 'LOCKDOWN MODE', ['LOCKDOWN MODE', 'THE WALL', 'SHUTDOWN', 'NO VACANCY', 'CLOSED FOR BUSINESS', 'DOOR\'S LOCKED', '{n} STOPS IN A ROW', 'NOTHING GETS IN'], ['{n} stops in a row', '{on} can\'t get anything']);
def('stop', 24, 'lock', 'tick', 'STOP', ['STOP', 'GET BACK', 'NOT TODAY', 'BALL\'S MINE', 'D UP', 'DEFENSE'], [], { tier: 'tag' });
def('clutchStop', 74, 'lock', 'lock', 'CLUTCH STOP', ['BIG STOP', 'CLUTCH D', 'NOT ON MY WATCH', 'SURVIVED', 'STILL ALIVE', 'NOT YET'], ['a stop with {on} on game point']);
def('jumpBall', 46, 'shake', 'thud', 'JUMP BALL', ['JUMP BALL', 'HELD BALL', 'TUG OF WAR', 'MINE! NO, MINE!', 'GIMME THAT', 'LET GO'], ['nobody\'s letting go']);
def('bit', 50, 'rise', 'tick', 'HE BIT', ['BIT ON IT', 'UP FAKE', 'GOT \'EM IN THE AIR', 'BYE BYE', 'FLY AWAY', 'AIRBORNE', 'BAITED', 'HOOK, LINE, SINKER', 'TOO EAGER'], ['{on} left the floor', 'the fake got {on}'], { at: 'on' });
def('fakeScore', 62, 'pop', 'hype', 'FAKE & BAKE', ['FAKE & BAKE', 'FOOLED YA', 'PATIENCE PAYS', 'FAKE, THEN BUCKET', 'SHOT FAKE SPECIAL', 'GOT \'EM'], ['off the pump fake', '{on} bit, {by} scored']);
def('ankles', 92, 'topple', 'crack', 'ANKLES', [
  'ANKLES', 'BROKE THE ANKLES', 'TIMBER', 'CALL THE TRAINER', 'SIT DOWN', 'MAN DOWN', 'WHERE YOU GOING?', 'SHOOK',
  'COOKED', 'ANKLE TAX', 'ICE SKATES', 'FLOOR SEATS', 'DOWN GOES', 'EARTHQUAKE', 'GRAVITY CHECK',
], ['{on} hit the floor', 'give {on} a minute', 'off the {move}', '{by} with the {move}']);
def('stagger', 58, 'wobble', 'crack', 'SHOOK', ['SHOOK \'EM', 'WOBBLY', 'SHAKE & BAKE', 'LOST \'EM', 'SEE YA LATER', 'TWISTED', 'PRETZEL', 'SPUN AROUND', 'JELLY LEGS'], ['{on} bought the {move}', 'off the {move}']);
def('ankleScore', 76, 'fire', 'mega', 'ANKLES + BUCKET', ['ADDING INSULT', 'SALT IN THE WOUND', 'AND THE BUCKET', 'COMBO FINISHED', 'DOUBLE DISRESPECT', 'FINISH HIM... OFF'], ['broke them, then scored', '{on}: still on the floor']);
def('combo', 44, 'wobble', 'tick', 'COOKING', ['COOKING', 'DRIBBLE SHOW', 'TOO MUCH SAUCE', 'HANDLES', 'YO-YO', 'MIXTAPE', 'ON A STRING', 'DANCE CLASS', 'SAUCE'], [], { tier: 'tag' });
def('comboScore', 58, 'wobble', 'hype', 'SHAKE & BAKE', ['SHAKE & BAKE', 'MIX & FINISH', 'CHEF\'S KISS', 'HANDLES + BUCKET', 'TOO SMOOTH', 'COOKED & SERVED'], ['{n} moves, then the bucket', 'off a {n}-move combo']);

// ------------------------------------------------------------------ rebounds
def('offBoard', 34, 'pop', 'tick', '2ND CHANCE', ['CRASHED THE GLASS', 'EXTRA LIFE', 'SECOND CHANCE', 'OWN MISS, OWN BALL', 'BOARD MAN', 'HUSTLE'], [], { tier: 'tag' });
def('putback', 52, 'slam', 'hype', 'PUTBACK', ['PUTBACK', 'CLEAN-UP', 'TRASH MAN', 'GARBAGE BUCKET', 'SECOND CHANCE BUCKET', 'RECYCLED', 'NOTHING WASTED'], ['off the offensive board']);
def('skyBoard', 40, 'rise', 'tick', 'SKY BOARD', ['SKY HIGH', 'UP THERE', 'HIGH POINT', 'ELEVATOR', 'GO GET IT'], [], { tier: 'tag' });
def('boxOut', 30, 'lock', 'tick', 'BOXED OUT', ['BOXED OUT', 'HIT & GET', 'SEALED', 'POSITION', 'WORK DONE EARLY', 'BACKED \'EM DOWN'], [], { tier: 'tag' });
def('outReb', 38, 'pop', 'tick', 'OUTWORKED', ['OUTWORKED', 'BIG HEART', 'WANTED IT MORE', 'SMALL BUT FIERCE'], [], { tier: 'tag' });
def('hustle', 26, 'pop', 'tick', 'HUSTLE', ['SAVED IT', 'HUSTLE PLAY', 'SCRAPPY', 'STILL MINE'], [], { tier: 'tag' });

// ------------------------------------------------------------------ misses
def('airball', 70, 'droop', 'airball', 'AIRBALL', [
  'AIRBALL', 'AIIIIRBALL', 'AIR-BALL! AIR-BALL!', 'ALL AIR', 'NOT EVEN CLOSE', 'WHAT WAS THAT', 'MISSED EVERYTHING',
  'OCEAN BALL', 'SEAGULL AIRSPACE', 'BREEZY', 'WINDY TODAY?', 'HOUSTON...', 'NO RIM, NO NET, NO NOTHING',
], ['{by}... from {d} ft', '{dir}', 'the crowd will remember', 'the seagulls saw that']);
def('inAndOut', 50, 'wobble', 'sad', 'IN & OUT', ['IN AND OUT', 'RIM SAID NO', 'HEARTBREAKER', 'SO CLOSE', 'CRUEL', 'LIP OUT', 'TEASE', 'NOOOOO', 'RIMMED OUT'], ['it was in. then it wasn\'t', 'halfway down and back out']);
def('brick', 26, 'droop', 'sad', 'BRICK', ['BRICK', 'CLANK', 'BRICKLAYER', 'MASONRY', 'IRON', 'CONSTRUCTION ZONE', 'BUILD A HOUSE', 'THUD'], [], { tier: 'tag' });
def('brickCity', 58, 'ice', 'ice', 'ICE COLD', ['BRICK CITY', 'ICE COLD', 'CAN\'T BUY ONE', 'SLUMPING', 'THE RIM HATES YOU', 'COLD STREAK', 'FROZEN', 'BRRRR'], ['{n} misses in a row', '{by}: ice cold']);
def('backIron', 22, 'droop', 'tick', 'BACK IRON', ['BACK IRON', 'TOO STRONG', 'OFF THE BACK', 'LONG'], [], { tier: 'tag' });
def('glassMiss', 30, 'droop', 'tick', 'GLASS ONLY', ['WRONG ANGLE', 'GLASS, NO RIM', 'BACKBOARD ONLY', 'BANK CLOSED'], [], { tier: 'tag' });
def('openMiss', 34, 'droop', 'sad', 'WIDE OPEN', ['WIDE OPEN...', 'UNGUARDED BRICK', 'NOBODY THERE', 'ALL ALONE, ALL MISS'], [], { tier: 'tag' });
def('layupMiss', 46, 'droop', 'sad', 'BLEW IT', ['BLEW THE LAYUP', 'BUNNY MISSED', 'EASIEST SHOT', 'HOW DID THAT MISS', 'LAY-DOWN', 'OOF'], ['wide open at the rim']);
def('deadLegs', 30, 'droop', 'tick', 'DEAD LEGS', ['DEAD LEGS', 'RUNNING ON EMPTY', 'TIRED', 'NO LEGS'], [], { tier: 'tag' });
def('coolOff', 36, 'ice', 'tick', 'COOLED OFF', ['COOLED OFF', 'STREAK OVER', 'BACK TO EARTH', 'IT HAD TO END'], [], { tier: 'tag' });
def('heatCheckMiss', 50, 'droop', 'sad', 'HEAT CHECK FAILED', ['HEAT CHECK FAILED', 'TOO FAR', 'GOT GREEDY', 'COOLED OFF', 'REAL HOT... NOT'], ['a heat check from {d} ft']);
def('fumble', 46, 'droop', 'sad', 'BUTTERFINGERS', ['BUTTERFINGERS', 'LOST THE HANDLE', 'OOPS', 'GREASY', 'DROPPED IT', 'TURNOVER', 'BALL DON\'T LIE'], ['nobody touched it']);
def('oob', 46, 'stamp', 'thud', 'OUT', ['OUT OF BOUNDS', 'OUT!', 'STAY IN THE LINES', 'WRONG SIDE OF THE LINE', 'ON THE LINE'], ['other way']);
def('noCount', 56, 'stamp', 'sad', 'NO COUNT', ['DIDN\'T CLEAR IT', 'WASHED OUT', 'TAKE IT BACK FIRST', 'NO BASKET', 'DOESN\'T COUNT'], ['clear it past the arc first', 'take it back next time']);
def('releaseEarly', 20, 'pop', 'tick', 'EARLY', ['SLIGHTLY EARLY', 'EARLY', 'WAY EARLY'], [], { tier: 'tag', fixed: true });
def('releaseLate', 20, 'pop', 'tick', 'LATE', ['SLIGHTLY LATE', 'LATE', 'WAY LATE'], [], { tier: 'tag', fixed: true });

// ------------------------------------------------------------------ streaks and feelings
def('heating', 56, 'fire', 'fire', 'HEATING UP', ['HEATING UP', 'WARMING UP', 'GETTING HOT', 'TEMPERATURE RISING', 'FEELING IT', 'SIMMERING'], ['{n} in a row', '{by}: getting hot']);
def('onFire', 72, 'fire', 'fire', 'ON FIRE', ['ON FIRE', 'CAN\'T MISS', 'SCORCHING', 'FIRE ALARM', 'CALL THE FIRE DEPT', 'BLAZING', 'SPICY'], ['{n} straight', '{by}: on fire']);
def('zone', 82, 'fire', 'fire', 'IN THE ZONE', ['IN THE ZONE', 'UNCONSCIOUS', 'MICROWAVE', 'UNSTOPPABLE', 'GOD MODE', 'CHEAT CODES', 'SOMEBODY STOP THIS', 'VIDEO GAME NUMBERS', 'NUCLEAR'], ['{n} in a row', 'no answer from {on}']);
def('iceBreaker', 50, 'rise', 'hype', 'FINALLY', ['FINALLY', 'SEAL BROKEN', 'THERE IT IS', 'ABOUT TIME', 'WELCOME BACK', 'IT\'S ALIVE'], ['after {n} misses']);
def('answered', 62, 'stamp', 'hype', 'ANSWERED', ['ANSWERED', 'RIGHT BACK AT YA', 'NOT SO FAST', 'RECEIPTS', 'RESPONSE', 'SAME TO YOU', 'RETURN FIRE', 'CALL & RESPONSE'], ['{by} answered right back', 'right back at {on}']);
def('onFumes', 38, 'pop', 'tick', 'ON FUMES', ['RUNNING ON FUMES', 'GUTS', 'DIG DEEP', 'SECOND WIND', 'TIRED? NAH'], [], { tier: 'tag' });
def('mismatch', 32, 'pop', 'tick', 'SIZE', ['TOO BIG', 'SIZE MISMATCH', 'BIG FELLA', 'SHOT OVER IT', 'HEIGHT ADVANTAGE'], [], { tier: 'tag' });
def('giantSlayer', 50, 'pop', 'hype', 'GIANT SLAYER', ['GIANT SLAYER', 'BIG HEART', 'SMALL BUT DEADLY', 'UNDERDOG', 'DAVID WINS'], ['at the rim, over somebody bigger']);
def('makeItRain', 68, 'splash', 'splash', 'IN THE RAIN', ['MAKE IT RAIN', 'WET ON WET', 'SINGIN\' IN THE RAIN', 'RAIN OR SHINE', 'MONSOON', 'STORM WARNING', 'DOWNPOUR'], ['in the rain, from {d}']);
def('goaltend', 60, 'stamp', 'thud', 'GOALTEND', ['GOALTENDING', 'TOO LATE', 'COUNT IT ANYWAY', 'ILLEGAL', 'NICE TRY'], ['it was on the way down']);
def('nightOwl', 30, 'pop', 'tick', 'UNDER THE LIGHTS', ['UNDER THE LIGHTS', 'NIGHT GAME', 'MIDNIGHT HOOPS'], [], { tier: 'tag' });

// ------------------------------------------------------------------ the score
def('firstBlood', 50, 'pop', 'hype', 'FIRST BUCKET', ['FIRST BUCKET', 'FIRST BLOOD', 'SETTING THE TONE', 'HERE WE GO', 'TIP-OFF SPECIAL', 'OPENING ACT'], ['{score}']);
def('tied', 52, 'pop', 'hype', 'TIED', ['ALL TIED UP', 'EVEN', 'TIED GAME', 'ALL SQUARE', 'BALL GAME NOW', 'DEAD EVEN'], ['{score}']);
def('leadChange', 64, 'zip', 'hype', 'LEAD CHANGE', ['LEAD CHANGE', 'TAKES THE LEAD', 'FLIPPED IT', 'NEW LEADER', 'SEE YOU UP HERE', 'ON TOP NOW'], ['{score}']);
def('run', 60, 'fire', 'fire', '{run}-0 RUN', ['{run}-0 RUN', 'ON A RUN', 'RUNNING AWAY', 'STAMPEDE', 'NO ANSWER', 'SOMEBODY CALL TIMEOUT'], ['{run} unanswered', '{score}']);
def('gamePoint', 58, 'pop', 'hype', 'GAME POINT', ['GAME POINT', 'ONE MORE', 'NEXT ONE WINS IT', 'CLOSE IT OUT', 'SMELL IT', 'ONE AWAY'], ['{score}', 'one more for {by}']);
def('nextWins', 66, 'shake', 'horn', 'NEXT WINS', ['NEXT BUCKET WINS', 'SUDDEN DEATH', 'WINNER TAKES ALL', 'NERVES', 'THIS IS IT'], ['{score}']);
def('savedGP', 62, 'pop', 'hype', 'STILL ALIVE', ['STILL ALIVE', 'NOT YET', 'SAVED IT', 'NOT DONE', 'EXTENDING IT', 'PULSE CHECK: OK'], ['{on} was on game point']);
def('win', 100, 'confetti', 'win', 'GAME', ['GAME', 'THAT\'S GAME', 'BALL GAME', 'GG', 'WINNER', 'GAME OVER', 'TAKE A SEAT', 'NEXT!', 'GOOD GAME'], ['{score}', '{by} win{s} it']);
def('gameWinner', 104, 'confetti', 'win', 'GAME WINNER', ['GAME WINNER', 'CLUTCH', 'ICE IN THE VEINS', 'WALK-OFF', 'COLD BLOODED', 'SAY GOODNIGHT', 'DAGGER', 'BANG. GAME.'], ['{score}', 'from a tie, to win it']);
def('winDunk', 102, 'confetti', 'win', 'SLAM THE DOOR', ['SLAM THE DOOR', 'SHUT IT DOWN', 'EXCLAMATION POINT', 'END OF STORY', 'SIGNED, SEALED, SLAMMED'], ['{score}', 'won it with a dunk']);
def('skunk', 106, 'confetti', 'win', 'SKUNKED', ['SKUNKED', 'SHUTOUT', 'DONUT', 'BAGEL', 'ZERO', 'WIPED OUT', 'CLEAN SHEET', 'NOT ONE BUCKET'], ['{score}', '{on} didn\'t score']);
def('comeback', 105, 'confetti', 'win', 'COMEBACK', ['COMEBACK', 'NEVER IN DOUBT', 'FROM THE DEAD', 'RESURRECTION', 'BACK FROM THE GRAVE', 'WHAT A COMEBACK'], ['{score}', 'down {n} and came back']);
def('blowout', 101, 'confetti', 'win', 'BLOWOUT', ['BLOWOUT', 'NOT CLOSE', 'MERCY', 'SCHOOL\'S IN SESSION', 'LESSON TAUGHT', 'DOMINANT'], ['{score}']);

for (const k of NEG) if (S[k]) S[k].neg = true;
export const CALLOUTS = S;
export const TIER = (pri) => (pri >= 80 ? 'mega' : pri >= 45 ? 'big' : 'tag');

// how many lines the library has (the tests check it stays big and clean)
export function libraryStats() {
  let lines = 0, subs = 0; const dupes = []; const seen = new Map();
  for (const k of Object.keys(S)) {
    lines += S[k].lines.length; subs += S[k].subs.length;
    for (const l of S[k].lines) { if (seen.has(l) && seen.get(l) === k) dupes.push(k + ':' + l); seen.set(l, k); }
  }
  return { situations: Object.keys(S).length, lines, subs, dupes };
}

// fill {tokens} from what happened
export function fill(str, ctx) {
  return str.replace(/\{(\w+)\}/g, (m, k) => (ctx[k] != null ? String(ctx[k]) : m)).replace(/\s+\{\w+\}/g, '');
}

// a shuffle bag per situation: every line once before any comes back
export class LinePicker {
  constructor(rng) { this.rng = rng; this.bags = {}; this.last = {}; }
  pick(key, kind = 'lines') {
    const C = S[key], list = C?.[kind];
    if (!list?.length) return null;
    const id = key + ':' + kind;
    let bag = this.bags[id];
    if (!bag || !bag.length) {
      bag = this.bags[id] = list.map((_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag.length > 1 && bag[bag.length - 1] === this.last[id]) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    const i = bag.pop(); this.last[id] = i;
    return list[i];
  }
}
