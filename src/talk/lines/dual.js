// One gesture, many meanings: the same body language says different things depending on who does it and
// when - covering the face is embarrassment after your airball, a "no look" taunt after your swish, or
// "too much drip, can't see" from a wildcard; a slow clap is respect from a good sport and sarcasm from a
// trash talker; a salute is honour or mockery. Plus the screams (the scream poses in gesture.js:
// screamHype, screamAnger, screamSky, andOne) with their words.
import { S } from './dsl.js';
export default {
  trash: S({
    iSplashed: [`🫣 🤫`, `coverFace cantSee`, `no look|didn't even look|eyes closed, still wet|i shoot that blindfolded`],
    qAfterMine: [`🫣 😎`, `coverFace cantSee`, `no look. didn't need to|i don't even watch it go in`],
    iScored: [`😎 🫵`, `cantSee`, `you can't see me|invisible|where was the D?`],
    theyAirballed: [`🫡 💀`, `salute slowClap`, `salute to the effort|great shot. really|wow. beautiful`],
    theyMissed: [`👏 😏`, `slowClap`, `wow. great shot.|clap clap clap|amazing, do it again`],
    gotStolen: [`🙄`, `handsUp`, `i didn't do nothing|that's a foul and you know it`],
    theyScored: [`🙄`, `headShake`, `nah, that don't count|nah. nah.`],
    fakedThem: [`🧠`, `tapHead`, `think!|use your head|iq too low`],
    tauntedBy: [`🤫`, `zipLips shush`, `zip it|shh, grown folks playing`],
    won: [`💤 😴`, `nightNight`, `night night|go to sleep|bedtime`],
    idleBall: [`🥱`, `yawn`, `boring|i'm falling asleep`],
    iPostered: [`🗣️ 😈`, `screamHype screamSky`, `I'M HIMMMM|AUUUUGHH|YOU SEE ME?!`],
  }),
  hothead: S({
    lost: [`😩 😡`, `coverFace screamAnger`, `i can't even look right now|AAAARGH|WHYYYYY|NOOOOOO`],
    chargedOn: [`😡`, `handsUp what`, `i was STILL|WHAT?!`],
    theyLucky: [`😤`, `headShake`, `nah. NAH.`],
    won: [`🗣️ 🔥`, `screamHype`, `LET'S GOOOOOO|AAAAAH!`],
    iMissed: [`😡`, `screamAnger`, `UGHHHH|AAARGH`],
  }),
  joker: S({
    gotCrossed: [`🫣 😂`, `coverFace laugh`, `i can't watch myself|delete that|nobody saw that right?`],
    iSplashed: [`🫣 😂`, `coverFace`, `i closed my eyes and prayed|didn't look, still counts`],
    theyAirballed: [`🫡 😂`, `salute`, `salute, brave attempt|honor to witness that`],
  }),
  fair: S({
    gotPostered: [`🫣 😅`, `coverFace`, `oof. don't replay that|ok, ok, you got me`],
    theySplashed: [`🫡 👏`, `salute`, `respect|salute, shooter`],
    eNicePlay: [`👏 🫡`, `slowClap salute`, `respect, that was cold|tip of the cap`],
    finally: [`🙏`, `pointUp`, `thank god|finally, thank you`],
    iFouledHard: [`🙏`, `handsUp`, `didn't mean to!|my bad, all ball. kidding, my bad`],
  }),
  hype: S({
    iScored: [`🗣️ 🔥 😤`, `screamHype screamSky`, `I'M HIMMMM|AUUUUGHH|AAAAAAAH|WHOOOOO|I'M THAT GUYYY`],
    iDunked: [`🗣️ 🔥`, `screamSky screamHype`, `AAAAAHHHH|SOMEBODY STOP MEEE|AUUUUGHH`],
    andOne: [`🗣️ 💪`, `andOne screamHype`, `AND ONEEEE|AUUUUGHH|PLUS ONE BABYYY`],
    iCrossed: [`👀 🔥`, `cantSee`, `WHERE'D HE GO|HE'S GONE`],
  }),
  oldhead: S({
    theyAirballed: [`🫣 👴`, `coverFace headShake`, `i can't watch this|kids these days`],
    theyScored: [`👴`, `headShake`, `kids these days|all that dancing`],
    iScored: [`👴 🧠`, `tapHead`, `iq, son|that's basketball iq`],
  }),
  young: S({
    theyMissedDunk: [`🫢 😂`, `coverMouth coverFace`, `oh nooo|i can't look haha`],
    iDunked: [`🗣️ 😮`, `screamSky screamHype`, `AHHHHHH|I'M HIMMM`],
  }),
  goof: S({
    theyDunked: [`🫣 🤪`, `coverFace`, `i didn't see anything. nope|eyes closed, it didn't happen`],
    iScored: [`🫣 🤪`, `coverFace cantSee`, `did it go in? i wasn't looking|no look, no idea`],
  }),
  shy: S({
    iAirballed: [`🫣 😳`, `coverFace coverMouth`, `don't look at me|i'm so embarrassed|please forget that`],
    gotCrossed: [`🫣`, `coverFace`, `oh no, everyone saw`],
  }),
  stoic: S({
    tauntedBy: [`🤫`, `zipLips`, `...`],
  }),
  tryhard: S({
    iBlocked: [`😤`, `pointUp`, `verticality. straight up`],
    iMissed: [`😤 😡`, `screamAnger`, `UGHHHH|COME ON`],
    fakedThem: [`🧠`, `tapHead`, `use your head|patience wins`],
  }),
  wildcard: S({
    iSplashed: [`🫣 🤪 💦`, `coverFace cantSee`, `too much drip, my eyes hurt|can't see nothing, too much shine|it's too bright in here|eyes hurt. still cash`],
    iScored: [`🫣 🥴`, `cantSee coverFace`, `i blacked out. did i score?|my eyes were closed the whole time`],
    selfTalk: [`🗣️ 🤪`, `screamSky`, `AAAAAAAA|for no reason: AAAAAH`],
  }),
  clueless: S({
    theyScored: [`🤷`, `what`, `what happened?|wait what`],
    iScored: [`🤷`, `shrug`, `i don't know how that happened`],
  }),
};
