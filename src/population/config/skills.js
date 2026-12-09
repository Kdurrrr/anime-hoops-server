// How a person's ratings are built from their pathway centre (config/anchors.js through the shot table),
// their hidden gifts and their life. Every rating is individual: a domain z-score per person (so a
// great shooter can be a bad handler), a per-rating noise, a skill focus, age, build, style and rust.
// The rating scale: 60 = an average NBA player (the gray baseline).

// which centre each rating hangs off (shoot: from open3/set15; close: from close8; finish: from the
// layup anchor; skill: the mean of the three; ath / iq: the pathway's own athletic and IQ centres)
export const DOMAIN_OF = {
  shooting: 'shoot', finishing: 'finish', dunking: 'dunk', handling: 'skill', moves: 'skill',
  defense: 'skill', rebounding: 'skill', athletic: 'ath',
};
export const OWN_DOMAIN = { shotThree: 'three', shotDeep: 'three', shotMid: 'mid', shotClose: 'close', shotTouch: 'close', anticipation: 'iq', defIQ: 'iq', discipline: 'iq', offIQ: 'iq', composure: 'composure', hustle: 'motor', stamina: 'ath' };
// each person has an independent z per family of skills (a shooter who can't dribble, a defender who
// can't shoot); `feel` (overall touch for the game) is shared by all of them
export const Z_FAMILY = { shooting: 'zShoot', finishing: 'zFinish', dunking: 'zFinish', handling: 'zHandle', moves: 'zHandle', defense: 'zDef', rebounding: 'zReb' };
export const FEEL_SHARE = 0.65;          // how much of a skill's deviation is general feel vs that family
export const RATING_NOISE = 4;
// jumping: the game's vertical scale starts high (a 0 still jumps ~19" standing; 60 = ~33"), so most
// people who play pickup sit low on it - the jump ratings use their own centre from the athletic one
// (most rec players can't dunk; nearly every D1 player can)
export const JUMP = { k: 1.35, b: -30, ids: ['vertical', 'explosiveness'] };           // per-rating noise (sd, rating points)
export const ATH_NOISE = 5;

// skill focus: what kind of player they turned into (offsets in rating points, by id or by group)
export const FOCUS = {
  shooter: { w: 18, k: { shooting: 10, shotThree: 4, shotDeep: 3, handling: 2, finishing: -3, defense: -3 } },
  slasher: { w: 15, k: { finishing: 10, speed: 5, accel: 6, explosiveness: 6, handling: 5, shooting: -6, dunking: 6 } },
  big: { w: 12, k: { strength: 4, block: 12, interiorD: 12, rebounding: 13, finishing: 3, shotClose: 6, shotThree: -12, shotDeep: -14, handling: -10, moves: -8, onBallD: -4 } },
  handler: { w: 14, k: { handling: 12, moves: 10, combo: 6, shooting: 2, finishing: 2, strength: -4 } },
  defender: { w: 10, k: { defense: 12, lateral: 6, hustle: 6, anticipation: 5, shooting: -4 } },
  allround: { w: 12, k: { handling: 3, moves: 3, shooting: 3, finishing: 3, defense: 3, rebounding: 3 } },
  raw: { w: 9, k: { speed: 5, accel: 5, explosiveness: 8, vertical: 10, strength: 3, handling: -8, moves: -8, shooting: -8, finishing: -3, dunking: 8 } },
  crafty: { w: 0, k: { shooting: 6, shotTouch: 10, fadeaway: 8, turnaround: 8, floater: 10, fingerRoll: 8, anticipation: 8, defIQ: 8, discipline: 6, moves: 2, prof_fake: 12 } },
  none: { w: 6, k: { handling: -5, moves: -7, shooting: -4, finishing: -4, defense: -5 } },
};
// beginners and casuals often have no focus at all; old heads are often crafty
export const FOCUS_NONE = { beginner: 0.7, casual: 0.35 };
export const CRAFTY_FROM_AGE = 42;

// street (+1) vs coached (-1): handles and flair up and defense / discipline down on the street, the
// reverse in a program (rating points at style = +-1)
export const STYLE_K = { handling: 4, moves: 6, combo: 3, prof_fake: 2, defense: -3, discipline: -6, defIQ: -4, boxOut: -4, contest: -3 };

// ages: athletic growth for teenagers (kidK = years under 18), the decline after the prime, and the
// experience that comes with years (IQ, touch, composure)
export const AGE = {
  kidFrom: 18,
  athletic: { speed: [2.0, 0.65, 0.2], accel: [1.8, 0.65, 0.2], decel: [1.4, 0.6, 0], lateral: [1.6, 0.65, 0.2], agility: [1.3, 0.8, 0], footSpeed: [1.0, 0.8, 0],
    explosiveness: [2.2, 0.8, 0.25], strength: [4.0, 0, 0], vertical: [2.6, 0.8, 0.25], balance: [1.0, 0, 0], bodyControl: [1.0, 0, 0], coordination: [1.4, 0, 0],
    rotation: [1.0, 0.5, 0], landing: [0.7, 0.8, 0], stamina: [0, 0.7, 0] },     // [per year under 18, per year over 38, per year over 29]
  oldFrom: 38, primeEnd: 29, strengthOld: 50, balanceOld: 55,
  iqPerYear: 0.5, iqFrom: 26, iqMax: 12, kidIq: 2.0,
  composureOld: 8,
  // the shooting / skill centres already describe a level; teenagers on a level are still growing into it
  hsSkillPerYear: 2.5,     // a 15-year-old on a pathway is ~5 points under its (17-year-old) centre
};
// women and girls: the same skill scale (absolute: 60 = an average NBA player), lower power numbers
export const SEX = {
  female: { athletic: -6, strength: -16, vertical: -14, explosiveness: -8, speed: -6, dunking: -14, shooting: -1, finishing: -2, interiorD: -4, block: -8 },
};
// rust for former players: points lost per year since they last played organized, capped
export const RUST = { handling: [0.6, 8], moves: [0.6, 8], defense: [0.7, 10], shooting: [0.25, 5], finishing: [0.4, 6], dunking: [0.8, 12], rebounding: [0.5, 7] };
// conditioning (0..1, from life and build) moves stamina and the legs
export const CONDITION = { stamina: 22, speed: 6, accel: 5, vertical: 7, lateral: 5 };
// reaction time (ms): from athletic gift and age
export const REACTION = { base: 232, perAth: -1.4, kid: 6, old: 1.6, sd: 14 };
