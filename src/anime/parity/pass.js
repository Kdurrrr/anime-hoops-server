// Parity: passing, interception and requests (A6 owns this file; directive §15). Seeded 2026-12-04 from docs/research/bbz-parity-seed.md
// and bbz-gameplay.md, each entry keeping the research's evidence tag; 'provisional' only where the research gives
// nothing. estimate / unknown / provisional are not B:Z values (parity/index.js isProvisional). Format and rules:
// parity/index.js. Units: 'court' = fraction of the 94 ft court length; one body width is about 2 ft.
// Used by play/pass.js. docs/anime/play-ball.md.
const e = (v, unit, ev, src, note = '') => ({ v, unit, ev, src, note });
const prov = (v, unit, note = '') => ({ v, unit, ev: 'provisional', src: '', note });
// directive 09 (A06): our adaptation of the user's design rule, tagged adaptation with the directive as its source
// (parity/index.js has no 'adaptation' tag yet: the lead may retag these)
const D09 = (v, unit, sec, note) => ({ v, unit, ev: 'adaptation', src: `directive 09 ${sec}`, note });

export default {
  // ---- targeting
  'pass.target':      e('highlight', 'enum', 'official', 'Ip16 1:44 hint "while looking at a team-mate"; WFr 4:49 highlight', 'aim at a teammate; the one targeted is highlighted'),
  'pass.cone':        e(0.436, 'rad', 'estimate', 'bbz-parity-seed', 'half-angle (25 deg) around the aim'),
  'pass.tie':         e('nearestAim', 'enum', 'estimate', 'bbz-parity-seed', "two teammates in the cone: the one nearest the aim line ('nearestAim') | 'nearest'"),
  'pass.noTarget':    D09('free', 'enum', '§14.1-14.3', "no teammate in the cone: 'free' (a free-direction pass along the aim) | 'refuse' (the old reading of WFr 4:49: no highlight, no pass)"),
  'pass.assist':      D09(1, 'frac', '§14.5', 'aim-assist strength for an ordinary pass: 1 = thrown to the highlighted receiver, 0 = manual passing (no receiver picked, exactly along the aim); in between part way. Per athlete: play.pass.setAssist(p, k)'),
  'pass.range':       prov(0.7, 'court'),
  // ---- the throw and the flight
  'pass.windup':      prov(0.12, 's'),
  'pass.recovery':    prov(0.12, 's'),
  'pass.speed':       e(50, 'ft/s', 'estimate', 'unknown in B:Z (estimate 45-60)'),
  'pass.z':           prov(4.2, 'ft', 'the height the pass arrives at (the receiver\'s chest)'),
  'pass.track':       D09(false, 'bool', '§14.2', 'an ordinary pass homes on its receiver after the release (no: it flies its planned arc with a bounded correction, pass.correct.*)'),
  'pass.track.ability': prov(true, 'bool', "an ability's pass (throw() called by a Style: Lucky Pass, OUTLET, Bullet, the touch pass...) follows its receiver as it was built; the cinematic categories always do"),
  'pass.lead':        prov(true, 'bool', 'aim an assisted pass where the receiver will be (his velocity x the flight time)'),
  'pass.lead.k':      D09(1, 'frac', '§14.2', 'lead prediction: the share of the receiver velocity x flight time added to the aim point'),
  'pass.lead.max':    D09(12, 'ft', '§14.2', 'the lead offset is capped here (a sprinter 40 ft away is led, not overthrown)'),
  'pass.correct.max': D09(3, 'ft', '§14.2', 'maximum target correction after the release: the planned point moves at most this far (x pass.assist) toward where the receiver will be'),
  'pass.correct.rate': D09(10, 'ft/s', '§14.2', 'how fast that correction may move the planned point (no sudden curve)'),
  'pass.catch.grace': D09(0.12, 's', '§15.4', 'an assisted pass nobody caught by its planned arrival + this is a loose ball (its own physics)'),
  'pass.free.dist':   D09(30, 'ft', '§14.3', 'a free pass with no aimed point (keys, facing) is thrown to this distance along the aim; past it, a loose ball'),
  'pass.free.min':    D09(8, 'ft', '§14.3', 'an aimed point (the mouse) nearer than this is thrown this far'),
  'pass.contact.dv':  D09(5, 'ft/s', '§14.3, §15.4', 'a velocity change beyond gravity this big in one substep is a contact (backboard, rim): the flight ends as a loose ball'),
  'pass.maxT':        prov(2.0, 's', 'a flight nobody caught by then is a loose ball'),
  'pass.catch.r':     e(3, 'ft', 'estimate', 'unknown in B:Z'),
  // ---- interception
  'pass.intercept':   e('jump', 'enum', 'community', 'n6XQ 0:41; eekyMZ 10:14, 12:51', 'defenders intercept by jumping into the lane; no auto-absorb'),
  'pass.intercept.r': e(3, 'ft', 'estimate', 'as for blocks (block.r)', 'a jumping defender\'s reach around the lane (the fallback volume when play.block has none)'),
  'pass.intercept.outcome': prov('catch', 'enum', "'catch' (the interceptor holds it: directive §27 situation 6) | 'deflect' (a loose ball)"),
  'pass.pump':        e({ allowed: true, blockable: false }, 'table', 'community', 'eekyMZ 9:32; YlSS caption 3:03', 'hold shoot, pass in the air (casual: unblockable; ranked: blockable; ranked 2v2: off)'),
  // ---- request
  'pass.request.dur': prov(1.2, 's', 'the call-for-ball marker (B:Z: R "CALL")'),
  'pass.request.cd':  prov(1.0, 's', 'between two calls'),
};
