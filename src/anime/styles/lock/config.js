// LOCK's numbers. Every value says where it comes from and its unit:
//   wiki   docs/research/anime-styles-wiki.md section 4 (RG-L, RG-UNB, RG-AWK)
//   video  docs/research/anime-styles-video.md "LOCK" (rdLY 0:51.9-0:55.4 Hands Up, 7:34.5-7:46.3 awakening)
//   dir    docs/requests/06-anime-styles.md section 8 (the directive's own suggestion)
//   invented  ours: the sources say nothing; chosen to sit sanely next to the street game's physics
// Times are sim seconds, distances feet, speeds ft/s.
const C = {
  // ---------------------------------------------------------------- the Style
  passive: {
    'def.block': 0.04,          // invented: add to the 0..1 shot-blocking skill (a Center, defensive Style; wiki: "extremely strong defense")
    'def.contest': 0.04,        // invented: add to the 0..1 contest skill
  },

  // ---------------------------------------------------------------- C: INTERCEPT
  intercept: {
    cooldown: 65,               // wiki (RG-L): 65 s
    whiffCooldown: 6,           // invented: a read with no pass taken costs 6 s, not the full 65 s (a guess at a lane, not a use)
    read: 1.0,                  // invented: s the read stays open waiting for a pass (it ends the moment one is taken)
    snap: 0.1,                  // invented: s, the hands closing on the ball (the resolve is at its start)
    secure: 0.15,                // invented: s, pulling the ball into a protected hold
    range: 11,                  // invented: ft, the farthest (horizontally) a pass can be from you where you take it
    capture: 2.4,               // invented: ft, hand reach out from the body axis at the moment of the catch (arm + lean)
    plant: 0.06,                // invented: s, planting the foot before the lunge starts
    lunge: 24,                  // invented: ft/s, the lunge into the lane (a defender's burst; street runSpeed tops out ~17)
    hop: 1.0,                   // invented: ft above standing reach a pass can still be taken at (a small hop)
    horizon: 1.4,               // invented: s of a pass's flight looked ahead when planning (a lob is in the air up to ~1.4 s)
    outletWindow: 2.5,          // invented: s the OUTLET follow-up stays in the slot after an interception (wiki: "pass back or keep")
    outletCone: 1.0,            // invented: rad half-angle around the stick for the outlet's receiver
    outletOpen: 4,              // invented: ft, a teammate with no opponent this close is "open"
    outletSpeed: 40,            // invented: ft/s, OUTLET on the play layer (play.pass.throw) = the engine's 'hard' rope pass the old path throws
  },

  // ---------------------------------------------------------------- V: HANDS UP (the forcefield)
  handsUp: {
    cooldown: 60,               // wiki (RG-L): 60 s; directive: 60 s default
    dur: 3.3,                   // video: the dome holds ~3.3 s (0:52.0-0:55.3); inside the wiki's 3-5 s
    raise: 0.22,                // video: the white flash sphere lasts ~0.2-0.3 s at activation; s from the press to the field
    fade: 0.3,                  // video: "shrinks and fades ... in ~0.3 s"; visual only, the volume ends when this starts
    radiusK: 0.8,               // video: "~1.6 body heights wide" -> radius = 0.8 x body height (6.5 ft x p.d.kH): 5.2 ft for 6'6"
    heightK: 2.2,               // invented: vertical reach = 2.2 x standing reach (p.d.standReach): ~17.7 ft for 6'6". Tuned in
                                //   the page (2026-12-04): at 1.8 (14.4 ft) a high-release jumper 5 ft away arced over the top
                                //   (apex 16.1 ft) and scored; "blocks any shot" (wiki) needs the arc of a jumper taken next
                                //   to him to pass through it. The drawn dome is this same volume.
    restitution: 0.5,           // invented: share of the normal speed a ball keeps bouncing off it
    keep: 0.75,                 // invented: share of the tangential speed it keeps (the rest is the field's grip)
    minOut: 5,                  // invented: ft/s, the least a ball leaves the surface with (it never creeps along it)
    move: { runSpeed: 0.55, accel: 0.6 },   // dir: "movement multiplier 0.45-0.60" (0.55); wiki "slows you heavily"; accel invented
    press: { runSpeed: 0.8, accel: 0.8 },   // invented from video: "the handler slows inside the dome then backs out"
    catchWindow: 1.2,           // invented: s after a deflection that the defender may take the ball straight off the field
    rimGuard: 0.25,             // invented: ft around the ball's radius over the ring where the field never acts (inside the hoop)
    blockPop: 9,                // invented: ft/s a held ball is knocked out of a shooter's hands when it enters the field
    ground: 1.5,                // QA F2 ("stands its ground"): ft the most a body running into him moves him while it's up
    brace: 0.6,                 // QA F2: the stumble a body running into him is held under while it's up (he rocks, never falls)
    // the play layer's held-ball block volume (play.block.addVolume takes a cylinder): one that sits inside the dome
    volR: 0.9,                  // invented: x R, the cylinder's radius (the dome is 0.83 R wide at 10 ft, a dunker's ball height)
    volZ: 0.75,                 // invented: x Hz, its top (~13 ft for 6'6": a shooter's ball at his apex is in it)
  },

  // ---------------------------------------------------------------- awakening: ONLY DEFENDER (G)
  awaken: {
    dur: 30,                    // invented: the wiki lists no duration (balance.js AWAKEN.dur default); it ends early once CLAMPS is spent
    caps: { 'def.steal': 0.06, 'def.block': 0.06, 'def.contest': 0.06 },   // invented: adds while awakened ("absolute confidence in defense")
    cine: 4.0,                  // invented: s of the cinematic (the reference runs ~11.8 s; anim.md: ours 2.5-4 s, same beats)
  },

  // ---------------------------------------------------------------- B (awakened): CLAMPS
  clamps: {
    uses: 1,                    // wiki (RG-L): one use
    range: 13,                  // invented: ft to the carrier at the press
    lock: 0.32,                 // invented: s closing the gap (pressure lines converge)
    strike: 0.14,               // invented: s, the strike (resolves half-way)
    recover: 1.1,               // invented: s chasing / setting up after the strike
    dash: 34,                   // invented: ft/s of the closing dash (a burst, under the street game's 40 ft/s dash cap in core tests)
    stopShort: 2.2,             // invented: ft in front of the carrier the dash aims to stop
    reach: 5,                   // invented: ft, the strike lands if you are this close at the resolve
    knock: 8,                   // invented: ft/s the ball is knocked loose (toward your side), defensive half
    knockUp: 3.5,               // invented: ft/s upward
    stun: 0.6,                  // invented: s the robbed carrier is stunned ("?!" marks in the video montage)
    chase: 26,                  // invented: ft/s running down the loose ball
    tossDelay: 0.2,             // invented: s holding the ball before the backboard toss
    oopRange: 26,               // invented: ft from the attacked rim a teammate may be to get the toss
    bankT: 0.4,                 // invented: s from the glass to his hands (the drop off the board)
    bankIn: 0.85,               // invented: s at most from your hands to the glass (longer tosses go firmer)
    glassZ: 11.5,               // invented: ft, the solver's first aim on the glass (the board spans 9.5-13.5 ft)
    catchZ: 6.2,                // invented: ft, the height the toss comes to the teammate at (his chest/head: he catches it standing)
    lead: 0.25,                 // invented: s of the teammate's run led
    miss: 1.5,                  // invented: ft the solved toss may miss the catch point by before falling back to a lob pass
  },

  // ---------------------------------------------------------------- T: zone UNBREAKABLE
  unbreakable: {
    dur: 20,                    // invented: the wiki gives no duration (balance.js ZONE.dur default)
    immune: { failedStealAnkle: true },   // wiki (RG-UNB): "a failed steal will not break your ankle" - this category only
    dunkReach: 0.45,            // invented: ft between your hand and a dunker's ball that counts as a block (see the zone's step)
    missWindow: 0.8,            // QA F4: s after his own reach came up empty that the street engine can't put him down
    holdStumble: 0.9,           // QA F4: the stumble he is held under in that window (the engine falls at 1); he still wobbles
  },
};
export default C;
