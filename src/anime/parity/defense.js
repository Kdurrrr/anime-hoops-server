// Parity: steals, ankle breaks, jumps, blocks and body contact (A4 owns this file; directive §9, §10, §14; docs/anime/play-defense.md).
// Seeded 2026-12-04 from docs/research/bbz-parity-seed.md and bbz-gameplay.md, each entry keeping the research's
// evidence tag; 'provisional' only where the research gives nothing. estimate / unknown / provisional are not B:Z
// values (parity/index.js isProvisional). Format and rules: parity/index.js. One body width is about 2 ft.
// Used by play/steal.js, play/ankle.js and play/block.js.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

// the engine's gravity (mathx.js G, ft/s2): the jump's height follows from its airtime
const G = 32;
const AIR = 0.7;

export default {
  // ---- steal (E in B:Z; K without the ball here)
  'steal.range':        e(4.5, 'ft', 'estimate', 'Ip16 0:37.4: a lunge of about one body length at a handler 1-1.5 body widths away', 'stealer centre to handler centre; x steal.dirMul by the side you come from'),
  'steal.dirMul':       e({ front: 0.8, side: 1, rear: 1 }, 'table', 'estimate', 'rbxscoop: steal from the side or behind, not head-on', 'the directional hitboxes: range multiplier by where the stealer stands relative to the handler\'s facing'),
  'steal.sides':        prov({ front: 0.785, side: 2.356 }, 'table', 'half-angles (rad) from the handler\'s facing: front <= 45 deg, side <= 135 deg, rear beyond'),
  'steal.cone':         e(1.22, 'rad', 'estimate', 'bbz-parity-seed', 'half-angle (70 deg) of the stealer\'s reach around his lunge direction'),
  'steal.rearOk':       e(true, 'bool', 'community', 'rbxscoop: steal from the side or behind', 'no penalty for side or rear steals (false: no rear steals)'),
  'steal.airReach':     prov(1.0, 'ft', 'extra reach of a steal made in the air, on top of the lunge (jump + E "can extend defensive pressure": basketballzerowiki.wiki x2, 81QI 5:47; the amount is ours)'),
  'steal.maxZ':         prov(7, 'ft', 'no ordinary steal on a ball higher than this above the stealer\'s feet (a jump raises it: jump + steal)'),
  'steal.startup':      e(0.15, 's', 'estimate', 'Ip16 0:37.4-0:37.8; 1:40.6-1:41.0 (0.2-0.4 s lunge to result)'),
  'steal.active':       e(0.2, 's', 'estimate', 'same clips', 'the hitbox is live this long; one result per attempt'),
  'steal.recovery':     e(0.4, 's', 'estimate', 'unknown in B:Z', 'after a whiff or a refused steal (a successful steal skips it)'),
  'steal.cooldown':     e(1.0, 's', 'estimate', 'sources warn against spamming; value unknown', 'from the press (commit); presses inside it are refused'),
  'steal.lunge':        prov(1.5, 'ft', 'the reach-in during the active window (scripted)'),
  'steal.slow':         prov(0.5, 'x', 'movement during startup and recovery'),
  'steal.whiffAnkle':   e(false, 'bool', 'unknown', 'bbz-gameplay §7: no penalty reported for a whiff', 'only a steal into dribble frames ankle-breaks'),
  'steal.shotPrep':     e(true, 'bool', 'unknown', 'bbz-gameplay §7: ordinary E against a shooter unknown; directive §9.7 (no free protection for shot prep)', 'a grounded shooter (shot prep) can be stolen'),
  'steal.air':          e('deflect', 'enum', 'estimate', 'directive §9.7; bbz-gameplay §12 (contact on the ball in the air = BLOCKED, a loose ball)', "a steal reaching an airborne holder's ball: 'deflect' (a loose ball, a block-class event) | 'none'"),

  // ---- ankle break: about 2.0 s on the floor in total
  'ankle.down':         e(1.4, 's', 'observed', 'Ip16 1:41.0 down -> lying until ~1:42.4'),
  'ankle.getup':        e(0.6, 's', 'observed', 'Ip16 ~1:42.4 -> back up by ~1:43.0', 'down + getup = 2.0 s'),
  'ankle.slowMul':      e(0, 'x', 'community', 'eekyMZ 1:02 "they cannot move"', 'movement during the get-up'),
  'ankle.restack':      prov('higher', 'enum', "a new trigger on someone already down: 'higher' (only a cause higher in immunity.order restarts it) | 'never' | 'always'"),
  'ankle.after':        prov(0, 's', 'immunity to the same cause after getting up (B:Z: repeat unknown)'),

  // ---- body contact (the engine's balance system floors runners at arcade speed; B:Z shows no such falls)
  'contact.soften':     e(true, 'bool', 'estimate', 'no fall from running into a body in any clip (absence only)', 'an athlete modifier sets ct.brace for every play athlete'),
  'contact.brace':      prov(8, 'x', 'ct.brace for everyone: the engine divides contact instability by it (falls at stumble 1)'),

  // ---- jump (Space without the ball)
  'body.reachStanding': prov(8.5, 'ft', 'hand reach standing, everyone the same'),
  'jump.load':          prov(0.1, 's'),
  'jump.air':           e(AIR, 's', 'estimate', 'eekyMZ 3:44.9-3:45.6 (a shooter, observed); assumed the same for a blocker'),
  'jump.height':        e(+(G * AIR * AIR / 8).toFixed(3), 'ft', 'estimate', 'from jump.air with the engine gravity (32 ft/s2)', 'apex above the floor'),
  'jump.land':          prov(0.1, 's', 'landing phase'),
  'jump.cooldown':      e(1.0, 's', 'estimate', 'a cooldown exists (eekyMZ 11:38; WFr 12:22); value unknown', 'from landing'),

  // ---- block
  'block.active.from':  e(0.15, 's', 'estimate', 'the middle 0.4 s of the jump', 'after takeoff'),
  'block.active.to':    e(0.55, 's', 'estimate', 'the middle 0.4 s of the jump', 'after takeoff'),
  'block.r':            e(3, 'ft', 'estimate', 'DtMO 0:29.4: contact just above the shooter', 'horizontal radius of the block volume'),
  'block.reach':        e(11, 'ft', 'estimate', 'must meet a ball released at the shooter apex', 'top of the block volume at the jump apex (hand height)'),
  'block.z0':           prov(1.5, 'ft', 'bottom of the block volume above the jumper\'s feet (low enough for a chest pass in the lane)'),
  'block.airPush':      prov({ speed: 6, hold: 0.85, max: 11, minRun: 2 }, 'table', 'ft/s. Original top-down adaptation (user request 2026-12-04): a jump without the ball pushes the jumper toward args.toward / the held move keys / his run (standing still: straight up), so a contest closes ~4 ft over the jump. speed = the along-direction speed at takeoff, hold = the fraction of it kept until landing, max = cap, minRun = run speed below which a jump with nothing held goes straight up'),
  'block.perJump':      prov(1, 'count', 'blocks one jump can make'),
  'block.outcome':      e('loose', 'enum', 'observed', 'DtMO 0:29.4-0:30.6 (one sample)', "a block makes a loose ball: neither side owns it ('loose' | 'deflect' | 'capture')"),
  'block.pop':          prov({ up: 14, back: 10 }, 'table', 'ft/s: the ball pops up and back from the blocked shooter (DtMO 0:30.0-0:30.6; speeds ours)'),
  // dunk blocks: front always, side sometimes, rear never (n6XQ 0:21; basketball-zero.wiki). "Sometimes" is geometry
  // and timing, never a roll (directive §27): inside the side band the reachable part of it scales with the contact's
  // closeness to the jump apex (play/block.js sideOk)
  'block.dunk':         e({ front: 1.05, side: 1.4 }, 'table', 'community', 'n6XQ 0:21; basketball-zero.wiki', 'half-angles (rad) from the dunker heading: front (60 deg) always; side band to 80 deg, all of it at the apex, none at the window edges; rear never'),
  'block.ability.sides': prov(false, 'bool', 'an ability volume (addVolume) follows the dunk side rule too'),
};
