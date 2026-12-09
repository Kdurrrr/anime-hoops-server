// Parity: movement and aim (A3 owns this file; directive §6). Seeded 2026-12-04 from docs/research/bbz-parity-seed.md
// and bbz-gameplay.md, each entry keeping the research's evidence tag; 'provisional' only where the research gives
// nothing. estimate / unknown / provisional are not B:Z values (parity/index.js isProvisional). Format and rules:
// parity/index.js. Units: 'court' = fraction of the 94 ft court length; one body width is about 2 ft.
// play/move.js reads every value here; docs/anime/play-move.md explains them.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });

export default {
  // ---- speeds: the same for everyone (no attributes, no stamina)
  'move.run':       e(15, 'ft/s', 'estimate', 'bbz-parity-seed: Roblox default 16 studs/s; B:Z value unknown', 'ordinary move speed, the same for everyone'),
  'move.ballRun':   e(15, 'ft/s', 'estimate', 'bbz-parity-seed: no source says the ball slows you', 'on-ball move speed = ordinary'),
  'move.sprintMul': e(1.33, 'x', 'estimate', 'bbz-gameplay §4: a RUN button exists (YlSS 0:46); multiplier unknown', 'sprint over run (no stamina)'),
  'move.sprintAnyDir': prov(true, 'bool', 'sprint also counts strafing and back-pedalling while facing the aim (B:Z shift lock + RUN: unknown)'),
  'move.walk':      prov(5, 'ft/s', 'slow walk (our own; B:Z has none documented)'),
  // ---- arcade response: near-instant (directive §6: no heavy inertia unless the reference shows it)
  'move.accel':     prov(120, 'ft/s2', 'arcade: 0 to run speed in about 0.1 s'),
  'move.decel':     prov(140, 'ft/s2', 'arcade: a stop from run speed in about 0.1 s'),
  'move.backMul':   prov(1, 'x', 'back-pedalling while facing the aim (shift lock strafes at full speed: bbz-gameplay §4)'),
  'move.sideMul':   prov(1, 'x', 'strafing across the aim'),
  'move.turnRate':  prov(30, 'rad', 'rad/s, facing toward the aim'),
  // ---- facing vs aim (directive §6.1-6.2). 'whenAiming': face the aim while it is pointed on purpose (mouse, the
  // face-the-hoop key, an AI's setAim, or an action that asks for it) or while standing; otherwise face the run.
  // 'always': shift lock all the time. 'move': never (face the run; actions may still ask).
  'move.face':      e('whenAiming', 'enum', 'community', 'bbz-gameplay §4: shift lock strafes and back-pedals facing the camera (eekyMZ 2:00, 5:20); players may play without it', "'whenAiming' | 'always' | 'move'"),
  // ---- scripted bursts (dash, the evasive dribble)
  'move.burstSteady':    prov(true, 'bool', 'a burst that runs into a body stops there but never falls or fumbles (engine contact would floor it at 18 ft/s; B:Z shows no such falls)'),
  'move.burstSteadyMax': prov(0.5, 'frac', 'the engine stumble a burst is held under (0.95 fumbles the ball, 1 falls)'),
  // ---- scripted movement for abilities (dash) when the caller gives no speed of its own
  'move.dash.speed': prov(30, 'ft/s', 'a dash with no speed given (the engine drive default)'),
  'move.dash.dist':  prov(12, 'ft', 'a dash with no distance or duration given'),
};
