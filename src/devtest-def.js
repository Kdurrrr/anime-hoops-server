// Defense / one-on-one development tests, and the regression gate every stage must pass.
//   const { T } = await import('/src/devtest-def.js')
//   T.regressSave('motion')   record a baseline part (motion | shots | dunks) to tests/baseline_<part>.json
//   T.regress('motion')       re-measure and diff against the baseline (empty diff = pass)
// Parts are run separately (each fits comfortably in one console call).
import { T, resetCarryover } from './devtest.js';
// (the harness always measures the all-60 reference athlete, never your play profile)
window.__testing = true;
window.game?.harnessArrived?.();          // (an empty court: whatever was going on when the page loaded stops - main.js)
try { const reg = window.athletes; if (reg?.byId?.[reg.defaultId]) T.useProfile(reg.defaultId); } catch { /* (profiles not loaded yet: boot picks the reference) */ }
export { T };

const r3 = (v) => (typeof v === 'number' ? +v.toFixed(3) : v);
const pickSuite = (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Object.fromEntries(['slide', 'maxStumble', 'falls', 'lost', 'maxZ', 'end', 'speed', 'reverseTime'].filter((f) => v[f] != null).map((f) => [f, r3(v[f])]))]));
const pct = (b) => Object.fromEntries(Object.entries(b).map(([id, row]) => [id, Object.fromEntries(Object.entries(row).map(([n, r]) => [n, { pct: r.pct, techs: r.techs }]))]));

// what each part measures
const PARTS = {
  motion: () => {
    const suite = pickSuite(T.suite()), combo = T.combo(), iso = T.isolate();
    return { suite, combo: Object.fromEntries(Object.entries(combo).map(([k, v]) => [k, r3(v)])), isolate: Object.keys(iso.violations || {}).length };
  },
  shots: () => {
    T.useProfile('baseline');
    return { sequences: T.sequences(), shotPerfect: T.shotPerfect(), battery: pct(T.shotBattery(['baseline'], ['set15', 'set3', 'layup', 'close8'], 50)) };
  },
  dunks: () => {
    const perfect = {};
    for (const id of ['baseline', 'dunk-contest', 'power-dunker']) { T.useProfile(id); perfect[id] = T.dunkPerfect(); }
    T.useProfile('baseline');
    return { perfect, battery: pct(T.dunkBattery(['baseline', 'dunk-contest'], ['dkRun', 'dkWindmill', 'dkStand'], 12)) };
  },
};

T.measure = (part) => { if (!PARTS[part]) throw new Error('parts: ' + Object.keys(PARTS).join(', ')); return PARTS[part](); };
T.regressSave = async (part) => {
  const m = T.measure(part);
  await fetch('/__save?name=baseline_' + part, { method: 'POST', body: JSON.stringify(m, null, 1) });
  return 'saved baseline_' + part;
};
// numbers within a small tolerance (pedestrian / timing noise), everything else exact
function diff(a, b, path = '', out = []) {
  if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > Math.max(0.02, 0.03 * Math.abs(a))) out.push(`${path}: ${a} -> ${b}`); return out; }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], path ? `${path}.${k}` : k, out);
    return out;
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${path}: ${JSON.stringify(a)} -> ${JSON.stringify(b)}`);
  return out;
}
T.regress = async (part) => {
  const base = await (await fetch('/tests/baseline_' + part + '.json', { cache: 'no-store' })).json();
  const now = T.measure(part), d = diff(base, now);
  return { part, pass: d.length === 0, diffs: d.slice(0, 40) };
};

// ---------------------------------------------------------------- two-athlete harness
// T.spawnOpp(profileId) adds a test opponent (a full athlete, scripted); T.duel(secs, playerFn, oppFn)
// drives both - the player through window.__input as in every other test, the opponent through a
// ScriptedController - and records what happened between them (distance, contacts, falls).
import { makeAthlete } from './game/match.js';
import { ScriptedController } from './control/scripted.js';
import { PROFILES, profileClone } from './athlete/profiles.js';

const G = () => window.game;
T.resetAthlete = (p, x, y, facing = 0, ball = false) => {
  Object.assign(p, { z: 0, vz: 0, grounded: true, jumpState: null, move: null, queued: null, spinLeft: 0, spinFast: false, hangState: null, reachFor: null });
  if (p.sc) { p.sc.pending = null; p.sc.dunkLog = []; p.sc.last = null; }
  p.pos.x = x; p.pos.y = y; p.vel.x = p.vel.y = 0; p.facing = p.torsoAng = p.headAng = p.bodyFacing = facing;
  Object.assign(p.bal, { state: 'ok', stumble: 0, wobble: 0 });
  const r = { x: -Math.sin(facing), y: Math.cos(facing) };
  for (const f of p.feet) Object.assign(f, { x: x + r.x * f.side * 0.5, y: y + r.y * f.side * 0.5, z: 0, planted: true, stepping: false, yaw: facing });
  if (ball) { p.ball = { x, y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; p.dr.phase = 'hand'; p.dr.t = 0; } else p.ball = null;
  p.db?.reset(); p.footReq = null;
  Object.assign(p, { gaitS: null, crouch: 0.3, landKick: 0, brakeAmt: 0, holdT: 0, exertion: 0, sOff: 0, time: 100 });
  p.lean = { x: 0, y: 0 }; p.leanV = { x: 0, y: 0 }; p.acc = { x: 0, y: 0 }; p.prevVel = { x: 0, y: 0 }; p.vd = { x: 0, y: 0 };
  p.stepAt = { '-1': -9, 1: -9 };
  p.dr = { hand: p.d.hand, phase: ball ? 'hand' : p.dr.phase, t: 0, Td: 0.2, Tu: 0.3, T: 0.5, catchSide: p.d.hand, low: 0, bounced: false };
  resetCarryover(p, x, y);
  p.reseed?.(p.isPlayer ? 7 : 23);
};
T.clearOpp = () => {
  if (G().match?.visitorsOnly) G().stopMatch();      // (two visitors' game: stopped outright, not 'got next')
  if (G().match) window.toggleMatch();
  const w = G().world;
  for (const a of [...w.athletes]) if (a !== window.player) w.remove(a);
  w.contacts?.clear();
  T.opp = null;
};
T.spawnOpp = (profileId = 'baseline', seed = 23) => {
  T.clearOpp();
  const w = G().world, prof = PROFILES.byId[profileId];
  T.opp = makeAthlete(w, { name: 'Test ' + profileId, x: 0, y: 0, seed, profile: prof ? profileClone(prof) : undefined, hoops: G().hoops, env: { people: G().people, crowd: G().crowd, athletes: w.athletes, world: w }, surfaceAt: window.player.surfaceAt, fx: G().hookAthleteFx, ctrl: new ScriptedController(() => ({})) });
  return T.opp;
};
// place both: the player at (px, py) facing pf, the opponent at (ox, oy) facing of
T.place = ({ px = 100, py = 90, pf = 0, ox = 104, oy = 90, of = Math.PI, pBall = false, oBall = false } = {}) => {
  T.reset(px, py, pf, pBall);
  T.resetAthlete(T.opp, ox, oy, of, oBall);
  G().world.contacts?.clear();
  window.__step(1);
};
T.duel = (secs, pFn, oFn, extra) => {
  const p = window.player, o = T.opp, w = G().world;
  o.ctrl = new ScriptedController((t, a, ww) => oFn?.(t, a, ww) || {});
  const log = [], push = w.events.push;
  w.events.push = function (...e) { log.push(...e); return push.apply(this, e); };
  const m = { minDist: 99, pen: [], grades: [], falls: { p: 0, o: 0 }, maxStumble: { p: 0, o: 0 }, maxSpeed: { p: 0, o: 0 }, p0: { ...p.pos }, o0: { ...o.pos } };
  let downP = false, downO = false;
  try {
    for (let i = 0, n = Math.round(secs * 60); i < n; i++) {
      const t = i / 60;
      window.__input = { dir: { x: 0, y: 0 }, ...(pFn?.(t, p) || {}) };
      window.__step(1);
      m.minDist = Math.min(m.minDist, Math.hypot(p.pos.x - o.pos.x, p.pos.y - o.pos.y));
      for (const s of w.contacts?.values() || []) m.pen.push({ t, pen: s.pen });
      if (p.down && !downP) m.falls.p++; downP = p.down;
      if (o.down && !downO) m.falls.o++; downO = o.down;
      m.maxStumble.p = Math.max(m.maxStumble.p, p.bal.stumble); m.maxStumble.o = Math.max(m.maxStumble.o, o.bal.stumble);
      m.maxSpeed.p = Math.max(m.maxSpeed.p, Math.hypot(p.vel.x, p.vel.y)); m.maxSpeed.o = Math.max(m.maxSpeed.o, Math.hypot(o.vel.x, o.vel.y));
      extra?.(m, t, p, o);
    }
  } finally { w.events.push = push; window.__input = { dir: { x: 0, y: 0 } }; }
  m.grades = log.filter((e) => e.k === 'contact').map((e) => `${e.grade}:${e.dv.toFixed(1)}${e.initiator ? (e.initiator === p ? '<p' : '<o') : ''}`);
  m.pMoved = +Math.hypot(p.pos.x - m.p0.x, p.pos.y - m.p0.y).toFixed(2); m.oMoved = +Math.hypot(o.pos.x - m.o0.x, o.pos.y - m.o0.y).toFixed(2);
  m.minDist = +m.minDist.toFixed(2);
  for (const k of ['p', 'o']) { m.maxStumble[k] = +m.maxStumble[k].toFixed(2); m.maxSpeed[k] = +m.maxSpeed[k].toFixed(1); }
  m.end = { p: { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2) }, o: { x: +o.pos.x.toFixed(2), y: +o.pos.y.toFixed(2) } };
  return m;
};
const sd = (xs) => { const mu = xs.reduce((a, b) => a + b, 0) / (xs.length || 1); return Math.sqrt(xs.reduce((a, b) => a + (b - mu) ** 2, 0) / (xs.length || 1)); };

// Stage 6/7: body contact. Pass-through, sticking, jitter and launches; then who wins physically.
T.contactTests = (profP = 'baseline', profO = 'baseline') => {
  T.useProfile(profP); T.spawnOpp(profO);
  const R = {}, E = { x: 1, y: 0 }, W = { x: -1, y: 0 };
  // 1) the opponent sprints head-on into the player standing still
  T.place({ px: 100, py: 90, pf: Math.PI, ox: 86, oy: 90, of: 0 });
  R.headOn = T.duel(2, () => ({}), () => ({ dir: E, sprint: true }));
  // 2) leaning: the opponent keeps walking into the player, who pushes back - steady, no jitter
  T.place({ px: 100, py: 90, pf: Math.PI, ox: 98, oy: 90, of: 0 });
  R.lean = T.duel(3, () => ({ dir: W, walk: true, faceAt: Math.PI }), () => ({ dir: E, walk: true, faceAt: 0 }));
  const late = R.lean.pen.filter((q) => q.t > 1).map((q) => q.pen);
  R.lean.penSd = +sd(late).toFixed(4); R.lean.penMean = +(late.reduce((a, b) => a + b, 0) / (late.length || 1)).toFixed(3); delete R.lean.pen;
  // 3) glancing: running past with a shoulder offset
  T.place({ px: 100, py: 90, pf: -Math.PI / 2, ox: 88, oy: 91.2, of: 0 });
  R.glance = T.duel(2, () => ({}), () => ({ dir: E }));
  // 4) both run at each other
  T.place({ px: 104, py: 90, pf: Math.PI, ox: 92, oy: 90, of: 0 });
  R.bothRun = T.duel(2, () => ({ dir: W }), () => ({ dir: E }));
  // 5) the opponent runs into the player while the player walks sideways (moving, not set)
  T.place({ px: 100, py: 90, pf: Math.PI, ox: 86, oy: 90, of: 0 });
  R.intoMoving = T.duel(2, (t) => ({ dir: { x: 0, y: t < 0.45 ? 1 : -1 }, walk: true, faceAt: Math.PI }), () => ({ dir: E, sprint: true }));
  for (const k of Object.keys(R)) if (R[k].pen) delete R[k].pen;
  T.clearOpp(); T.useProfile('baseline');
  return R;
};

// Stage 7: physical matchups. Directional relationships only (the numbers are provisional):
//   push battles go to the heavier / stronger / lower athlete; a set athlete moves less than a moving
//   one; an athlete in the air is moved more than one on the ground; same vs same is even.
T.pushBattle = (profP, profO, secs = 3) => {
  T.useProfile(profP); T.spawnOpp(profO);
  T.place({ px: 100, py: 90, pf: Math.PI, ox: 98.6, oy: 90, of: 0 });
  const m = T.duel(secs, () => ({ dir: { x: -1, y: 0 }, walk: true, faceAt: Math.PI }), () => ({ dir: { x: 1, y: 0 }, walk: true, faceAt: 0 }));
  const mid = (m.end.p.x + m.end.o.x) / 2;
  T.clearOpp(); T.useProfile('baseline');
  // ground the PLAYER gained (pushed the opponent back toward -x) in ft
  return { gained: +(99.3 - mid).toFixed(2), falls: m.falls, grades: m.grades };
};
T.runInto = (profP, profO, { moving = false, jump = false, glance = 0 } = {}) => {
  T.useProfile(profP); T.spawnOpp(profO);
  // (moving: the target slides across the runner's path at 3 ft/s, crossing it as the runner arrives)
  T.place({ px: 100, py: moving ? 87.3 : 90, pf: Math.PI, ox: 88, oy: 90 + glance, of: 0 });
  const m = T.duel(1.6, () => (moving ? { dir: { x: 0, y: 1 }, speed: 3, faceAt: Math.PI } : {}),
    (t) => ({ dir: { x: 1, y: 0 }, moves: jump && Math.abs(t - 0.45) < 0.01 ? ['jump'] : [] }),
    (mm, t, p, o) => {
      // (pDv: the target's velocity change along the runner's line in the frame of impact = its share of the momentum)
      if (mm.hitAt == null && G().world.contacts?.size) { mm.hitAt = t; mm.oVel0 = { ...(mm.lastOv || o.vel) }; mm.oz = o.z; mm.px0 = p.pos.x; mm.pDv = +(p.vel.x - (mm.lastPv?.x ?? 0)).toFixed(2); mm.off = +(p.pos.y - o.pos.y).toFixed(2); }
      if (mm.hitAt != null && mm.after == null && t >= mm.hitAt + 0.15) mm.after = { ...o.vel };
      mm.lastPv = { ...p.vel }; mm.lastOv = { ...o.vel };
    });
  const p = window.player, o = T.opp, ang = (v) => Math.atan2(v.y, v.x);
  const out = { hitAt: m.hitAt, off: m.off, pDv: m.pDv, pPushedX: +(p.pos.x - (m.px0 ?? 100)).toFixed(2), oDeflect: m.after ? +Math.abs(ang(m.after) - ang(m.oVel0)).toFixed(2) : null, oSpeedLoss: m.after ? +(Math.hypot(m.oVel0.x, m.oVel0.y) - Math.hypot(m.after.x, m.after.y)).toFixed(1) : null, hitZ: m.oz != null ? +m.oz.toFixed(2) : null, grades: m.grades, stumble: m.maxStumble, falls: m.falls };
  T.clearOpp(); T.useProfile('baseline');
  return out;
};
T.matchupTests = () => {
  const R = {};
  R.evenPush = T.pushBattle('baseline', 'baseline');
  R.bigPushesSmall = T.pushBattle('def-strong-interior', 'def-quick-small');
  R.smallPushesBig = T.pushBattle('def-quick-small', 'def-strong-interior');
  R.strongVsTall = T.pushBattle('def-strong-interior', 'def-rim-protector');
  R.intoSet = T.runInto('baseline', 'baseline');
  R.intoMoving = T.runInto('baseline', 'baseline', { moving: true });
  R.bigIntoSmall = T.runInto('def-quick-small', 'def-strong-interior');
  R.smallIntoBig = T.runInto('def-strong-interior', 'def-quick-small');
  R.headOn = T.runInto('baseline', 'baseline');
  R.glancing = T.runInto('baseline', 'baseline', { glance: 1.3 });
  return R;
};

// Directional checks for stages 6-7 (pass/fail), and the numbers behind them for the regression gate
T.contactChecks = () => {
  const c = T.contactTests(), m = {
    set: T.runInto('baseline', 'baseline'), moving: T.runInto('baseline', 'baseline', { moving: true }), air: T.runInto('baseline', 'baseline', { jump: true }),
    bigIntoSmall: T.runInto('def-quick-small', 'def-strong-interior'), smallIntoBig: T.runInto('def-strong-interior', 'def-quick-small'),
    glance: T.runInto('baseline', 'baseline', { glance: 1.3 }),
    even: T.pushBattle('baseline', 'baseline'), bigPush: T.pushBattle('def-strong-interior', 'def-quick-small'), smallPush: T.pushBattle('def-quick-small', 'def-strong-interior'),
  };
  const checks = {
    noPassThrough: Object.values(c).every((r) => r.minDist > 0.9),
    noJitterLeaning: c.lean.penSd < 0.02,
    noLaunch: Object.values(c).every((r) => r.maxSpeed.p < 19 && r.maxSpeed.o < 19),
    setMovesLessThanMoving: m.set.pDv < m.moving.pDv,
    airborneMovesLess: m.air.pDv < m.set.pDv && m.air.oSpeedLoss > m.set.oSpeedLoss,
    bigMovesSmallMore: m.bigIntoSmall.pDv > m.smallIntoBig.pDv * 2,
    glancingSlidesOff: m.glance.oSpeedLoss < 0.3 * m.set.oSpeedLoss && m.glance.pDv < 0.6 * m.set.pDv,
    evenPushIsEven: Math.abs(m.even.gained) < 0.3,
    strongerWinsPush: m.bigPush.gained > 1 && m.smallPush.gained < -1,
  };
  const nums = { lean: { penSd: c.lean.penSd, penMean: c.lean.penMean }, headOn: c.headOn.pMoved, bothRun: c.bothRun.maxStumble, dv: Object.fromEntries(['set', 'moving', 'air', 'bigIntoSmall', 'smallIntoBig', 'glance'].map((k) => [k, m[k].pDv])), push: { even: m.even.gained, big: m.bigPush.gained, small: m.smallPush.gained } };
  return { pass: Object.values(checks).every(Boolean), checks, nums };
};
PARTS.contact = () => { const r = T.contactChecks(); return { checks: r.checks, nums: r.nums }; };

// ---------------------------------------------------------------- stage 8: possession
// A one-on-one game with both athletes scripted: a shot, the rebound or the make, the clear, the role
// flip; a fumble recovered by each side; the ball after a make is only the new offense's.
const toward = (a, x, y, sprint = false) => { const dx = x - a.pos.x, dy = y - a.pos.y, d = Math.hypot(dx, dy); return d > 0.5 ? { dir: { x: dx / d, y: dy / d }, sprint: sprint && d > 6 } : {}; };
const chaseBall = (a, w) => { const b = w.balls[0]; return b ? toward(a, b.x, b.y, true) : {}; };
// go get the ball, then take it out beyond the arc (the clear)
const getAndClear = (a, w) => {
  if (!a.ball) return chaseBall(a, w);
  const h = w.match.hoop, dx = a.pos.x - h.x, dy = a.pos.y - h.y, d = Math.hypot(dx, dy);
  // (out toward the middle of the floor, never over a sideline - like the AI)
  const ang = Math.max(-0.9, Math.min(0.9, Math.atan2(dy, dx * h.dir))), T = { x: h.x + Math.cos(ang) * h.dir * 25.5, y: h.y + Math.sin(ang) * 25.5 };
  return d < 25.5 ? toward(a, T.x, T.y) : {};
};
T.startMatch = (oppFn = () => ({}), { profile = 'baseline', rules } = {}) => {
  T.clearOpp(); T.useProfile(profile);
  T.reset(100, 90, 0, true);
  window.toggleMatch();
  const m = G().match;
  // (these scripted tests check the state machine under the strict ruleset; the casual flow - make-it-
  // take-it, check-ups, nobody calling anything - has its own tests)
  Object.assign(m.rules, { makeItTakeIt: false, check: false, oob: 'strict', fouls: 'call' }, rules || {});
  m.poss.state = 'live';
  m.talk = false;                          // (scripted mechanics tests: nobody talks, nobody gets in anybody's head)
  m.opponent.ctrl = new ScriptedController((t, a, w) => oppFn(t, a, w) || {});
  T.opp = m.opponent;
  T.resetAthlete(m.opponent, m.opponent.pos.x, m.opponent.pos.y, m.opponent.facing, false);
  return m;
};
T.play = (secs, pFn, until) => {
  const m = G().match, p = window.player;
  for (let i = 0, n = Math.round(secs * 60); i < n; i++) {
    window.__input = { dir: { x: 0, y: 0 }, ...(pFn?.(i / 60, p, G().world) || {}) };
    window.__step(1);
    if (until?.(m)) break;
  }
  window.__input = { dir: { x: 0, y: 0 } };
  return m;
};
const shootNow = (t) => (t < 0.08 ? { moves: t < 0.017 ? ['shot'] : [], shootHeld: true } : {});
T.possessionTests = () => {
  const R = {};
  // 1) a three from the top, then whatever happens: the opponent gets it, clears it, has the ball
  let m = T.startMatch((t, a, w) => (t < 0.4 ? {} : getAndClear(a, w)));
  T.play(9, (t) => shootNow(t), (mm) => mm.poss.state === 'live' && mm.poss.off === T.opp);
  R.shotThenFlip = { end: m.phase, off: m.poss.off === T.opp ? 'ai' : 'you', score: { ...m.score }, history: m.poss.history.map((h) => `${h.to}(${h.off}:${h.why})`).join(' > '), doubleHold: m.poss.doubleHold };
  // 2) a made layup (no release error): dead ball - the scorer can't pick it up, the opponent can
  m = T.startMatch((t, a, w) => (t < 1.5 ? {} : getAndClear(a, w)));
  const p = window.player, h = m.hoop;
  T.resetAthlete(p, h.x + h.dir * 4, h.y + 0.5, Math.atan2(-0.5, -h.dir * 4), true); p.sc.noError = true;
  T.resetAthlete(T.opp, h.x + h.dir * 14, h.y + 8, 0, false);
  let scorerTouched = false;
  T.play(8, (t, pp, w) => (t < 0.08 ? shootNow(t) : m.poss.state === 'dead' ? chaseBall(pp, w) : {}), (mm) => { if (mm.poss.state === 'dead' && p.ball) scorerTouched = true; return mm.poss.state === 'live' && mm.poss.off === T.opp; });
  p.sc.noError = false;
  R.madeLayup = { end: m.phase, off: m.poss.off === T.opp ? 'ai' : 'you', score: { ...m.score }, scorerTouchedDeadBall: scorerTouched, history: m.poss.history.map((h) => `${h.to}(${h.off}:${h.why})`).join(' > '), doubleHold: m.poss.doubleHold };
  // 3) a fumble: the opponent dives on it (a steal: clear) ...
  m = T.startMatch((t, a, w) => (w.balls.length || a.ball ? getAndClear(a, w) : {}));
  T.resetAthlete(T.opp, p.pos.x - 3, p.pos.y + 4, -Math.PI / 2, false);     // (clear of the player's body, on the ball's side)
  T.play(0.3, () => ({}));
  { const b = p.ball; p.ball = null; p.onLoseBall(p, b, 'test fumble'); }
  T.play(6, () => ({}), (mm) => mm.poss.state === 'live' && mm.poss.off === T.opp);
  R.fumbleStolen = { end: m.phase, off: m.poss.off === T.opp ? 'ai' : 'you', history: m.poss.history.map((h) => `${h.to}(${h.off}:${h.why})`).join(' > '), doubleHold: m.poss.doubleHold };
  // ... and the player recovers their own fumble (still their ball, no clear)
  m = T.startMatch(() => ({}));
  T.play(0.3, () => ({}));
  { const b = p.ball; p.ball = null; p.onLoseBall(p, b, 'test fumble'); }
  T.play(4, (t, pp, w) => chaseBall(pp, w), (mm) => mm.poss.state === 'live' && p.ball);
  R.fumbleRecovered = { end: m.phase, off: m.poss.off === T.opp ? 'ai' : 'you', history: m.poss.history.map((h) => `${h.to}(${h.off}:${h.why})`).join(' > ') };
  // 4) a missed long shot: the defense rebounds (clear, flip) / the shooter rebounds it (stays offense)
  const miss = (who) => {
    const mm = T.startMatch((t, a, w) => (who === 'ai' && t > 0.3 ? getAndClear(a, w) : {}), { profile: 'inexperienced' });
    const hh = mm.hoop;
    T.resetAthlete(p, hh.x + hh.dir * 31, hh.y + 3, Math.atan2(-3, -hh.dir * 31), true); p.sc.seed = 5;
    T.resetAthlete(T.opp, hh.x + hh.dir * 8, hh.y - 9, 0, false);
    T.play(9, (t, pp, w) => (t < 0.08 ? shootNow(t) : who === 'you' && (mm.poss.state === 'rebound' || mm.poss.state === 'shot') && t > 1 ? chaseBall(pp, w) : {}), (q) => q.poss.history.length > 1 && q.poss.state === 'live');
    return { end: mm.phase, off: mm.poss.off === T.opp ? 'ai' : 'you', score: { ...mm.score }, history: mm.poss.history.map((h) => `${h.to}(${h.off}:${h.why})`).join(' > '), doubleHold: mm.poss.doubleHold };
  };
  R.missDefRebound = miss('ai');
  R.missOffRebound = miss('you');
  T.clearOpp(); T.useProfile('baseline');
  return R;
};
PARTS.possession = () => T.possessionTests();

// ---------------------------------------------------------------- stage 9: perception
import { Perception } from './ai/perception.js';
// The player stands, then sprints off at t0. When does the opponent's perception see them moving?
// (measured lag = perceived-speed crossing - true-speed crossing; configured = def.lag)
T.perceptionLag = (profO = 'baseline') => {
  T.useProfile('baseline'); T.spawnOpp(profO);
  T.place({ px: 100, py: 90, pf: 0, ox: 106, oy: 90, of: Math.PI });
  const per = new Perception(T.opp), p = window.player, w = G().world;
  let tTrue = null, tSeen = null;
  for (let i = 0; i < 120; i++) {
    const t = i / 60;
    window.__input = t < 0.5 ? { dir: { x: 0, y: 0 } } : { dir: { x: 0, y: 1 }, sprint: true };
    window.__step(1);
    per.observe(w);
    const s = per.seen(p);
    if (tTrue == null && Math.hypot(p.vel.x, p.vel.y) > 3) tTrue = t;
    if (tSeen == null && s && Math.hypot(s.vel.x, s.vel.y) > 3) tSeen = t;
  }
  window.__input = { dir: { x: 0, y: 0 } };
  const out = { profile: profO, configured: +T.opp.d.def.lag.toFixed(3), measured: tSeen != null && tTrue != null ? +(tSeen - tTrue).toFixed(3) : null };
  T.clearOpp();
  return out;
};
T.perceptionTests = () => ['baseline', 'def-quick-small', 'def-elite', 'def-long-slow-react', 'def-inexperienced'].map((id) => T.perceptionLag(id));

// ---------------------------------------------------------------- stage 10: AI containment
import { AIBrain } from './ai/brain.js';
// The real AI defends a scripted ball handler. Per scenario: share of time it is between the handler
// and the rim, the average gap, times beaten, how long until the handler reaches the rim (if ever),
// and how many contacts it took. Scenario coordinates are relative to the match hoop (x toward the
// court, y across), so they work at either end.
const HANDLER = {
  stand: { at: [25, 0], secs: 3, fn: () => ({}) },
  walkIn: { at: [25, 0], secs: 5, fn: (t, p, h) => ({ dir: T.toHoop(p, h), walk: true }) },
  driveStraight: { at: [26, 0], secs: 4, fn: (t, p, h) => (t > 0.6 ? { dir: T.toHoop(p, h), sprint: true } : {}) },
  driveAngle: { at: [20, 14], secs: 4, fn: (t, p, h) => (t > 0.6 ? { dir: T.toHoop(p, h), sprint: true } : {}) },
  circle: { at: [22, -10], secs: 5, fn: (t, p, h) => { const a = Math.atan2(p.pos.y - h.y, (p.pos.x - h.x) * h.dir); const tang = { x: -Math.sin(a) * h.dir, y: Math.cos(a) }; return { dir: tang }; } },
  sprintStop: { at: [27, 6], secs: 4, fn: (t, p, h) => (t > 0.5 && t < 1.4 ? { dir: T.toHoop(p, h), sprint: true } : t >= 1.4 && t < 2 ? {} : t >= 2 ? { dir: T.toHoop(p, h), sprint: true } : {}) },
  baseline: { at: [12, 22], secs: 4, fn: (t, p, h) => (t > 0.5 ? { dir: T.toHoop(p, h), sprint: true } : {}) },
  zigzag: { at: [27, 0], secs: 4.5, fn: (t, p, h) => { if (t < 0.4) return {}; const u = T.toHoop(p, h), k = Math.floor((t - 0.4) / 0.55) % 2 ? 1 : -1; const d = { x: u.x * 0.5 - u.y * k, y: u.y * 0.5 + u.x * k }, l = Math.hypot(d.x, d.y); return { dir: { x: d.x / l, y: d.y / l }, sprint: true }; } },
  crossDrive: { at: [25, 3], secs: 4, fn: (t, p, h) => (t < 0.6 ? {} : t < 1.1 ? { dir: { x: 0, y: -1 }, sprint: true } : { dir: T.toHoop(p, h), sprint: true }) },
};
T.toHoop = (p, h) => { const dx = h.x - p.pos.x, dy = h.y - p.pos.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d }; };
T.contain = (name, profO = 'baseline', { profP = 'baseline', Brain = null, hands = false } = {}) => {
  const sc = HANDLER[name];
  const m = T.startMatch(() => ({}), { profile: profP });
  T.useProfile(profP);
  const h = m.hoop, p = window.player;
  const P = { x: h.x + h.dir * sc.at[0], y: h.y + sc.at[1] };
  T.resetAthlete(p, P.x, P.y, Math.atan2(h.y - P.y, h.x - P.x), true);
  // the defender starts in a sensible spot: 5 ft toward the rim
  const u = T.toHoop(p, h);
  { const prof = PROFILES.byId[profO]; if (prof) T.opp.setProfile(profileClone(prof)); }
  T.resetAthlete(T.opp, P.x + u.x * 5, P.y + u.y * 5, Math.atan2(-u.y, -u.x), false);
  T.opp.ctrl = new (Brain || AIBrain)();
  const R = { between: 0, gapSum: 0, n: 0, beaten: 0, rimAt: null, contacts: 0, falls: 0, states: {} };
  let wasBeaten = false;
  const push = G().world.events.push, w = G().world;
  w.events.push = function (...e) { for (const x of e) if (x.k === 'contact') R.contacts++; return push.apply(this, e); };
  w.noHands = !hands;          // (containment is about movement; steals and pokes are tested on their own)
  m.poss.ref.off = true;       // (...and so are the referee's calls)
  try {
    for (let i = 0, n = Math.round(sc.secs * 60); i < n; i++) {
      const t = i / 60;
      window.__input = { dir: { x: 0, y: 0 }, ...(sc.fn(t, p, h) || {}) };
      window.__step(1);
      const o = T.opp, uu = T.toHoop(p, h), D = Math.hypot(h.x - p.pos.x, h.y - p.pos.y);
      const ahead = (o.pos.x - p.pos.x) * uu.x + (o.pos.y - p.pos.y) * uu.y, lat = Math.abs((o.pos.x - p.pos.x) * -uu.y + (o.pos.y - p.pos.y) * uu.x);
      if (ahead > 0.3 && lat < Math.max(2, ahead * 0.6)) R.between++;
      R.gapSum += Math.hypot(o.pos.x - p.pos.x, o.pos.y - p.pos.y); R.n++;
      const beaten = ahead < -0.5; if (beaten && !wasBeaten) R.beaten++; wasBeaten = beaten;
      if (R.rimAt == null && D < 5) R.rimAt = +t.toFixed(2);
      R.states[o.ctrl.info.state] = (R.states[o.ctrl.info.state] || 0) + 1;
      if (o.down) R.falls++;
      // the defense took it away (a strip, a poke): containment is over - record it and stop
      if (!p.ball && m.poss.state !== 'shot') { R.lostAt = +t.toFixed(2); break; }
    }
  } finally { w.events.push = push; w.noHands = false; window.__input = { dir: { x: 0, y: 0 } }; }
  const out = { name, def: profO, lostAt: R.lostAt ?? null, between: +(R.between / R.n).toFixed(2), gap: +(R.gapSum / R.n).toFixed(1), beaten: R.beaten, rimAt: R.rimAt, contacts: R.contacts, fell: R.falls > 0, states: Object.entries(R.states).map(([k, v]) => `${k}:${v}`).join(' ') };
  return out;
};
T.containMatrix = (profiles = ['baseline'], names = Object.keys(HANDLER)) => {
  const out = [];
  for (const prof of profiles) for (const nm of names) out.push(T.contain(nm, prof));
  T.clearOpp(); T.useProfile('baseline');
  return out;
};
// (a throwaway run first: the very first duel on a fresh page differs from every later one - some
// state settles in on the first run; known issue, see the roadmap)
T.warmUp = () => { T.contain('driveAngle'); T.clearOpp(); };
PARTS.contain = () => {
  T.warmUp();
  const strip = (r) => ({ between: r.between, gap: r.gap, beaten: r.beaten, rimAt: r.rimAt, lostAt: r.lostAt });
  const base = Object.fromEntries(T.containMatrix(['baseline']).map((r) => [r.name, strip(r)]));
  const vs = Object.fromEntries(T.containMatrix(['def-elite', 'def-inexperienced'], ['zigzag', 'circle', 'crossDrive']).map((r) => [r.def + ':' + r.name, strip(r)]));
  return { base, vs };
};

// ---------------------------------------------------------------- stages 11-13: stance, footwork, human defense
import { HumanController } from './control/human.js';
import { Ball } from './rig.js';
import { stepBall } from './hoop.js';
// hand the ball to an athlete mid-game (its possession)
T.giveBall = (a) => {
  const m = G().match, w = G().world;
  for (const q of w.athletes) q.ball = null;
  w.balls.length = 0;
  a.ball = new Ball(a.pos.x, a.pos.y); a.dr.phase = 'hand'; a.dr.t = 0;
  m.poss.state = 'live'; m.poss.off = a;
};
// the human controller never changes where WASD points (no magnetism), defending or not
T.dirUnchangedCheck = (n = 400) => {
  const m = T.startMatch(() => ({}));
  T.giveBall(T.opp);
  const hc = new HumanController(() => T._raw), w = G().world, p = window.player;
  let bad = 0, faced = 0;
  for (let i = 0; i < n; i++) {
    const a = (i * 2.399) % (Math.PI * 2), on = i % 3 !== 0;
    T._raw = { dir: on ? { x: Math.cos(a), y: Math.sin(a) } : { x: 0, y: 0 }, sprint: i % 5 === 0, moves: [], arrows: [], shootHeld: i % 7 === 0 };
    p.pos.x = T.opp.pos.x + Math.cos(a * 3) * (2 + (i % 14)); p.pos.y = T.opp.pos.y + Math.sin(a * 3) * (2 + (i % 14));
    const out = hc.read(p, w, 1 / 60);
    if (out.dir.x !== T._raw.dir.x || out.dir.y !== T._raw.dir.y) bad++;
    if (out.faceAt != null) faced++;
  }
  T.clearOpp();
  return { n, dirChanged: bad, facedUp: faced };
};
// the stance by context, as numbers: crouch depth and hand heights for the player defending a
// scripted dribbler (far / close / shooter in range / K held / sprinting)
T.stanceCases = (prof = 'baseline') => {
  const out = {};
  const run = (label, place, keys, secs = 0.8) => {
    const m = T.startMatch(() => ({}), { profile: prof });
    const h = m.hoop, p = window.player, o = T.opp;
    T.resetAthlete(o, h.x + h.dir * place.o[0], h.y + place.o[1], Math.atan2(-place.o[1], -h.dir * place.o[0]), true);
    T.giveBall(o);
    T.resetAthlete(p, h.x + h.dir * place.p[0], h.y + place.p[1], Math.atan2(o.pos.y - (h.y + place.p[1]), o.pos.x - (h.x + h.dir * place.p[0])), false);
    T.play(secs, (t) => keys(t, p, h));
    const J = p.J, hz = [J.hand[1].z, J.hand[-1].z].map((z) => +(z - J.sh[1].z).toFixed(2));
    out[label] = { crouch: +p.crouch.toFixed(2), handsAboveShoulder: hz, gait: p.gaitS?.on ? p.gaitS.type : 'stand', faceUp: p.input?.faceAt != null };
  };
  run('far', { o: [30, 0], p: [12, 0] }, () => ({}));
  run('onBall', { o: [27, 0], p: [23, 0] }, () => ({}));
  run('shooterRange', { o: [20, 4], p: [16, 3] }, () => ({}));
  run('handsUpK', { o: [20, 4], p: [16, 3] }, (t) => ({ shootHeld: t > 0.2 }));
  run('slide', { o: [24, 0], p: [20, 0] }, () => ({ dir: { x: 0, y: 1 } }));
  run('sprint', { o: [24, 0], p: [20, 0] }, () => ({ dir: { x: 0, y: 1 }, sprint: true }));
  T.clearOpp();
  return out;
};

// ---------------------------------------------------------------- stage 14: commitment
// The player defending (a defense intent on the input) goes hard one way, then reverses. Graded by how
// committed the body was: slide < run < sprint; better balance absorbs more. Falls: rare, nonzero.
T.commitReverse = (prof = 'baseline', how = 'run', revAt = 1.0) => {
  T.useProfile(prof);
  T.reset(100, 90, Math.PI / 2, false);
  const p = window.player, def = { handler: { x: 100, y: 70 }, ball: null, handsUp: 0, onBall: false };
  const base = how === 'slide' ? { faceAt: -Math.PI / 2 } : how === 'sprint' ? { sprint: true } : {};
  const r = T.run(revAt + 1.6, (t) => ({ ...base, def, dir: { x: t < revAt ? 1 : -1, y: 0 } }));
  const out = { prof, how, maxStumble: r.maxStumble, falls: r.falls, end: r.end, kick: +(p.commit?.last || 0).toFixed(2) };
  T.useProfile('baseline');
  return out;
};
T.commitTests = () => {
  const R = [];
  for (const prof of ['def-elite', 'baseline', 'def-inexperienced', 'def-rim-protector']) for (const how of ['slide', 'run', 'sprint']) R.push(T.commitReverse(prof, how));
  return R;
};
PARTS.commit = () => {
  const R = Object.fromEntries(T.commitTests().map((r) => [r.prof + ':' + r.how, { kick: r.kick, maxStumble: r.maxStumble, falls: r.falls }]));
  let falls = 0; for (let i = 0; i < 6; i++) falls += T.commitReverse('inexperienced', 'sprint', 0.9 + i * 0.06).falls;
  R.inexperiencedSprintFalls = falls;
  return R;
};

// ---------------------------------------------------------------- stage 15: deception vs perceiving defenders
// The same scripted move against different defenders. A jab / sell one way, then a crossover the other
// way and a drive. What changes is only who is defending: how late they see it, how much they believe
// the sell, how committed they were, how well they absorb the reversal.
const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
const DECEIVE = {
  // sell toward the ball hand, cross to the off hand, drive
  crossover: (t, p, h, st) => {
    const u = T.toHoop(p, h), sideA = (p.d.hand > 0 ? 1 : -1) * 0.9;
    if (t < 0.3) return {};
    if (t < 0.95) return { dir: rot(u, sideA), speed: 9 };
    if (!st.crossed) { st.crossed = true; st.h0 = Math.atan2(p.vel.y, p.vel.x); }
    return { dir: rot(u, -sideA * 0.85), sprint: true, arrows: t < 1.05 ? T.arrowFor(st.h0, p.dr.hand, 'o') : [] };
  },
  // straight in, a hesitation (brake hard), then go
  hesitation: (t, p, h) => { const u = T.toHoop(p, h); if (t < 0.3) return {}; if (t < 0.95) return { dir: u, speed: 10 }; if (t < 1.35) return { dir: { x: 0, y: 0 } }; return { dir: rot(u, 0.35), sprint: true }; },
  // a jab step toward the ball hand (short, sharp), then a crossover and a drive the other way
  jab: (t, p, h, st) => {
    const u = T.toHoop(p, h), sideA = (p.d.hand > 0 ? 1 : -1) * 1.2;
    if (t < 0.4) return {};
    if (t < 0.85) return { dir: rot(u, sideA), speed: 5.5 };
    if (!st.crossed) { st.crossed = true; st.h0 = Math.atan2(u.y, u.x); }
    return { dir: rot(u, -sideA * 0.6), sprint: true, arrows: t < 0.93 ? T.arrowFor(st.h0, p.dr.hand, 'o') : [] };
  },
  // a hard lateral burst (a real threat to go that way), then a crossover back across at full speed
  burst: (t, p, h, st) => {
    const u = T.toHoop(p, h), side = rot(u, Math.PI / 2 * (p.d.hand > 0 ? 1 : -1));
    if (t < 0.3) return {};
    if (t < 0.95) return { dir: { x: side.x * 0.95 + u.x * 0.3, y: side.y * 0.95 + u.y * 0.3 }, sprint: true };
    if (!st.crossed) { st.crossed = true; st.h0 = Math.atan2(p.vel.y, p.vel.x); }
    return { dir: { x: -side.x * 0.8 + u.x * 0.6, y: -side.y * 0.8 + u.y * 0.6 }, sprint: true, arrows: t < 1.03 ? T.arrowFor(st.h0, p.dr.hand, 'o') : [] };
  },
  // the in-and-out: a sold crossover (body and ball fake to the off-hand side) that stays in the
  // ball hand, then a drive to the ball side - nothing but sellable tells point the wrong way
  inout: (t, p, h, st) => {
    const u = T.toHoop(p, h), ballSide = (p.d.hand > 0 ? 1 : -1);
    if (t < 0.3) return {};
    if (t < 0.75) return { dir: u, speed: 6 };
    if (t < 1.1) { if (st.h0 == null) st.h0 = Math.atan2(u.y, u.x); return { dir: u, speed: 4, arrows: t < 0.83 ? T.arrowFor(st.h0, p.dr.hand, 's') : [] }; }
    st.crossed = true;
    return { dir: rot(u, ballSide * 0.75), sprint: true };
  },
  // control: just drive at an angle (no sell)
  plain: (t, p, h) => { const u = T.toHoop(p, h); return t < 0.3 ? {} : { dir: rot(u, -0.75), sprint: true }; },
};
T.deceive = (name, defProf = 'baseline', handProf = 'elite-handler', secs = 2.6) => {
  const m = T.startMatch(() => ({}), { profile: handProf });
  const h = m.hoop, p = window.player;
  const P = { x: h.x + h.dir * 24, y: h.y + 1 };
  T.resetAthlete(p, P.x, P.y, Math.atan2(h.y - P.y, h.x - P.x), true);
  const u = T.toHoop(p, h);
  { const prof = PROFILES.byId[defProf]; if (prof) T.opp.setProfile(profileClone(prof)); }
  T.resetAthlete(T.opp, P.x + u.x * 4.5, P.y + u.y * 4.5, Math.atan2(-u.y, -u.x), false);
  T.opp.ctrl = new AIBrain();
  const st = {}, o = T.opp;
  const R = { maxStumble: 0, falls: 0, kick: 0, rimAt: null, beatenAt: null, sepMax: 0 };
  let was = false;
  for (let i = 0, n = Math.round(secs * 60); i < n; i++) {
    const t = i / 60;
    window.__input = { dir: { x: 0, y: 0 }, ...(DECEIVE[name](t, p, h, st) || {}) };
    window.__step(1);
    R.maxStumble = Math.max(R.maxStumble, o.bal.stumble); if (o.down && !was) R.falls++; was = o.down;
    R.kick = Math.max(R.kick, o.commit?.last || 0);
    const uu = T.toHoop(p, h), ahead = (o.pos.x - p.pos.x) * uu.x + (o.pos.y - p.pos.y) * uu.y;
    const lat = Math.abs((o.pos.x - p.pos.x) * -uu.y + (o.pos.y - p.pos.y) * uu.x);
    if (t > 0.95) R.sepMax = Math.max(R.sepMax, ahead < 0.5 ? lat + Math.max(0, -ahead) : 0);
    // how far the defender went with the sell (toward the ball-hand side), measured when the cross starts
    if (st.crossed && R.shift == null) { const side = rot(T.toHoop({ pos: P }, h), Math.PI / 2 * (p.d.hand > 0 ? 1 : -1)); R.shift = (o.pos.x - (P.x + u.x * 4.5)) * side.x + (o.pos.y - (P.y + u.y * 4.5)) * side.y; }
    if (R.beatenAt == null && ahead < -0.5 && t > 0.95) R.beatenAt = +t.toFixed(2);
    if (R.rimAt == null && Math.hypot(h.x - p.pos.x, h.y - p.pos.y) < 5) R.rimAt = +t.toFixed(2);
  }
  window.__input = { dir: { x: 0, y: 0 } };
  return { name, def: defProf, shift: R.shift != null ? +R.shift.toFixed(2) : null, sep: +R.sepMax.toFixed(1), beatenAt: R.beatenAt, rimAt: R.rimAt, stumble: +R.maxStumble.toFixed(2), kick: +R.kick.toFixed(2), falls: R.falls, lost: !p.ball && !m.poss.shot };
};
T.deceptionTests = (names = ['crossover', 'hesitation', 'plain'], defs = ['def-weak-technical', 'baseline', 'def-gambler', 'def-inexperienced']) => {
  const R = [];
  for (const nm of names) for (const d of defs) R.push(T.deceive(nm, d));
  T.clearOpp(); T.useProfile('baseline');
  return R;
};
PARTS.deceive = () => (T.warmUp(), 0) || Object.fromEntries(T.deceptionTests(['inout', 'crossover'], ['def-weak-technical', 'baseline', 'def-gambler']).map((r) => [r.name + ':' + r.def, { sep: r.sep, beatenAt: r.beatenAt, rimAt: r.rimAt, stumble: r.stumble }]));

// ---------------------------------------------------------------- stages 16-18: hands, steals, loose balls
// a defender in a stance right next to a dribbler, hands active but never swiping: the dribble survives
T.passiveDefender = (secs = 60, prof = 'baseline') => {
  const m = T.startMatch(() => ({}), { profile: prof });
  const h = m.hoop, p = window.player, o = T.opp;
  T.resetAthlete(p, h.x + h.dir * 22, h.y, Math.atan2(0, -h.dir), true);
  T.resetAthlete(o, h.x + h.dir * 19.4, h.y + 0.4, Math.atan2(0, h.dir), false);
  // the defender just stays in its stance, tracing the ball with the ball-side hand (no swipes)
  o.ctrl = new ScriptedController((t, a) => ({ faceAt: Math.atan2(p.pos.y - a.pos.y, p.pos.x - a.pos.x), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: p.ball ? { x: p.ball.x, y: p.ball.y, z: p.ball.z } : null, handsUp: 0, onBall: true } }));
  const touches = { brush: 0, tip: 0, bobble: 0, poke: 0, slap: 0, strip: 0, reachIn: 0 };
  const w = G().world, push = w.events.push;
  w.events.push = function (...e) { for (const x of e) { if (x.k === 'touch') touches[x.kind] = (touches[x.kind] || 0) + 1; if (x.k === 'reachIn') touches.reachIn++; } return push.apply(this, e); };
  let lost = 0, had = true;
  try {
    // the handler dribbles in place and side to side, staying right in front of the defender
    T.play(secs, (t) => { const ph = Math.floor(t / 1.5) % 4; if (!p.ball && had) lost++; had = !!p.ball; if (!p.ball) return {}; return ph === 1 ? { dir: { x: 0, y: 1 }, walk: true, faceAt: Math.atan2(o.pos.y - p.pos.y, o.pos.x - p.pos.x) } : ph === 3 ? { dir: { x: 0, y: -1 }, walk: true, faceAt: Math.atan2(o.pos.y - p.pos.y, o.pos.x - p.pos.x) } : { faceAt: Math.atan2(o.pos.y - p.pos.y, o.pos.x - p.pos.x) }; });
  } finally { w.events.push = push; }
  T.clearOpp();
  return { secs, lost, touches };
};
// scripted swipes at a dribbling ball: the outcome is graded by how hard / how squarely the hand hits
T.pokeTests = (secs = 12) => {
  const R = [];
  for (const [label, prof, protect] of [['baseline', 'baseline', false], ['elite stealer', 'def-elite', false], ['vs protect', 'def-elite', true], ['weak stealer', 'def-inexperienced', false]]) {
    const m = T.startMatch(() => ({}), { profile: 'baseline' });
    const h = m.hoop, p = window.player, o = T.opp;
    { const prof2 = PROFILES.byId[prof]; if (prof2) o.setProfile(profileClone(prof2)); }
    T.resetAthlete(p, h.x + h.dir * 22, h.y, Math.atan2(0, -h.dir), true);
    T.resetAthlete(o, h.x + h.dir * 19.6, h.y + 0.6, Math.atan2(0, h.dir), false);
    const out = { label, swipes: 0, kinds: {}, lost: 0 };
    let had = true;
    o.ctrl = new ScriptedController((t, a) => {
      const def = { handler: { x: p.pos.x, y: p.pos.y }, ball: p.ball ? { x: p.ball.x, y: p.ball.y, z: p.ball.z, vx: p.ball.vx, vy: p.ball.vy } : null, handsUp: 0, onBall: true };
      const go = p.ball && Math.floor(t * 10) % 12 === 0 && !a.move;
      if (go) out.swipes++;
      return { faceAt: Math.atan2(p.pos.y - a.pos.y, p.pos.x - a.pos.x), def, moves: go ? ['swipe'] : [] };
    });
    const w = G().world, push = w.events.push;
    w.events.push = function (...e) { for (const x of e) if (x.k === 'touch' && x.by === o) out.kinds[x.kind] = (out.kinds[x.kind] || 0) + 1; return push.apply(this, e); };
    try { T.play(secs, (t) => { if (!p.ball && had) out.lost++; had = !!p.ball; if (!p.ball) { const fb = w.balls[0]; return fb ? { dir: T.toHoop({ pos: p.pos }, { x: fb.x, y: fb.y }), sprint: true } : {}; } return { faceAt: Math.atan2(o.pos.y - p.pos.y, o.pos.x - p.pos.x), protect }; }); } finally { w.events.push = push; }
    R.push(out);
  }
  T.clearOpp();
  return R;
};

// steal spam: the same drive against the normal AI and against one that swipes every chance it gets
class SpamBrain extends AIBrain {
  read(p, w, dt) { const o = super.read(p, w, dt); if ((this.spamT = (this.spamT || 0) + dt) > 0.35 && !p.move) { this.spamT = 0; return { ...o, moves: [...(o.moves || []), 'swipe'] }; } return o; }
}
T.stealSpam = () => {
  const run = (Brain) => {
    const m = T.startMatch(() => ({}), { profile: 'baseline' });
    const h = m.hoop, p = window.player;
    const P = { x: h.x + h.dir * 24, y: h.y + 4 };
    T.resetAthlete(p, P.x, P.y, Math.atan2(h.y - P.y, h.x - P.x), true);
    const u = T.toHoop(p, h);
    T.resetAthlete(T.opp, P.x + u.x * 4, P.y + u.y * 4, Math.atan2(-u.y, -u.x), false);
    T.opp.ctrl = new Brain();
    let rimAt = null, lost = 0, had = true, maxSt = 0;
    T.play(4, (t) => { if (!p.ball && had) lost++; had = !!p.ball; maxSt = Math.max(maxSt, T.opp.bal.stumble); if (rimAt == null && Math.hypot(h.x - p.pos.x, h.y - p.pos.y) < 5) rimAt = +t.toFixed(2); return t < 0.8 ? {} : { dir: rot(T.toHoop(p, h), t < 1.6 ? 0.6 : -0.5), sprint: true }; });
    return { rimAt, lost, defStumble: +maxSt.toFixed(2) };
  };
  const out = {};
  // and in the containment scenarios: does swiping all the time cost position?
  for (const nm of ['zigzag', 'crossDrive', 'driveAngle']) {
    const a = T.contain(nm, 'baseline', { hands: true }), z = T.contain(nm, 'baseline', { Brain: SpamBrain, hands: true });
    out[nm] = { normal: { between: a.between, rimAt: a.rimAt, beaten: a.beaten }, spam: { between: z.between, rimAt: z.rimAt, beaten: z.beaten } };
  }
  T.clearOpp();
  return out;
};
// a ball rolling loose between two athletes: who gets it follows position, reach and timing
T.looseBall = (offset = 0, profP = 'baseline', profO = 'baseline') => {
  const m = T.startMatch(() => ({}), { profile: profP });
  const h = m.hoop, p = window.player, o = T.opp;
  { const pr = PROFILES.byId[profO]; if (pr) o.setProfile(profileClone(pr)); }
  const X = h.x + h.dir * 18, Y = h.y;
  T.resetAthlete(p, X - 5, Y - 4, 0, false); T.resetAthlete(o, X + 5, Y - 4, Math.PI, false);
  for (const q of G().world.athletes) q.ball = null;
  const w = G().world; w.balls.length = 0;
  m.poss.set('loose', p, 'test');
  // drop a ball between them (rolling slowly toward the player's side)
  // (offset > 0: the ball is closer to the opponent)
  p.onLoseBall(p, { x: X + offset, y: Y, z: 2, vx: 0, vy: 0.5, vz: 0 }, 'test drop');
  o.ctrl = new ScriptedController((t, a, ww) => { const b = ww.balls[0]; if (!b) return {}; const dx = b.x - a.pos.x, dy = b.y - a.pos.y, d = Math.hypot(dx, dy); return d > 0.3 ? { dir: { x: dx / d, y: dy / d }, sprint: d > 4 } : {}; });
  let winner = null, tie = false;
  const push = w.events.push;
  w.events.push = function (...e) { for (const x of e) { if (x.k === 'catch' && !winner) winner = x.p === p ? 'player' : 'opp'; if (x.k === 'tieUp') tie = true; } return push.apply(this, e); };
  try { T.play(3, (t, pp, ww) => { const b = ww.balls[0]; if (!b) return {}; const dx = b.x - pp.pos.x, dy = b.y - pp.pos.y, d = Math.hypot(dx, dy); return d > 0.3 ? { dir: { x: dx / d, y: dy / d }, sprint: d > 4 } : {}; }, () => winner || tie); } finally { w.events.push = push; }
  return { offset, profP, profO, winner, tie };
};
T.looseBallTests = () => {
  const R = [];
  for (const off of [-2, -1, 0, 1, 2]) R.push(T.looseBall(off));
  R.push(T.looseBall(0, 'def-quick-small', 'baseline'), T.looseBall(0, 'baseline', 'def-quick-small'), T.looseBall(0, 'def-rim-protector', 'def-quick-small'));
  T.clearOpp(); T.useProfile('baseline');
  return R;
};
PARTS.hands = () => ({ passive: T.passiveDefender(12), pokes: T.pokeTests(6).map((r) => ({ label: r.label, lost: r.lost, strips: r.kinds.strip || 0 })), loose: T.looseBallTests().map((r) => r.winner || (r.tie ? 'tie' : '-')) });

// ---------------------------------------------------------------- stages 19-20: coverage, contested shots
// The player shoots a set jumper; a scripted defender in front does one thing. Coverage is read off the
// shot record (rec.coverage) and the contest cause off its error causes (must appear once at most).
T.contestShot = ({ D = 18, defAt = 3, defProf = 'baseline', handsUp = 0, jumpAt = null, seed = 1, noDef = false, lat = 0, threat = 0.8 } = {}) => {
  const m = T.startMatch(() => ({}), { profile: 'baseline' });
  const h = m.hoop, p = window.player, o = T.opp;
  { const pr = PROFILES.byId[defProf]; if (pr) o.setProfile(profileClone(pr)); }
  const P = { x: h.x + h.dir * D, y: h.y };
  T.resetAthlete(p, P.x, P.y, Math.atan2(0, -h.dir), true);
  if (noDef) T.resetAthlete(o, P.x + h.dir * 40, P.y + 20, 0, false);
  else T.resetAthlete(o, P.x - h.dir * defAt, P.y + lat, Math.atan2(0, h.dir), false);
  p.sc.seed = seed;
  o.ctrl = new ScriptedController((t, a) => ({ faceAt: Math.atan2(p.pos.y - a.pos.y, p.pos.x - a.pos.x), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: p.ball ? { x: p.ball.x, y: p.ball.y, z: p.ball.z } : null, handsUp: handsUp || (!a.grounded ? 1 : 0), onBall: true, shooterThreat: threat }, moves: jumpAt != null && Math.abs(t - (0.5 + jumpAt)) < 0.009 ? ['jump'] : [] }));
  // (the shot log is capped: watch for a new last entry, not a longer log)
  const last0 = p.sc.log[p.sc.log.length - 1];
  T.play(3.2, (t) => (t >= 0.5 && t < 0.58 ? { moves: t < 0.517 ? ['shot'] : [], shootHeld: true } : {}), () => { const l = p.sc.log[p.sc.log.length - 1]; return l !== last0 && l?.outcome; });
  const rec = p.sc.log[p.sc.log.length - 1];
  if (!rec || rec === last0) return { error: 'no shot' };
  const contestCauses = (rec.sig?.causes || []).filter((c) => String(c).startsWith('contest')).length;
  return { cov: rec.coverage, made: !!rec.outcome?.made, tech: rec.tech, contestCauses, tRel: rec.prepT };
};
T.coverageTests = () => {
  const c = (o) => { const r = T.contestShot(o); return r.cov ? `${r.cov.cat} ${r.cov.score} (hand ${r.cov.hand} body ${r.cov.body} sight ${r.cov.sight} early ${r.cov.early}) x${r.contestCauses} ${r.tech}` : JSON.stringify(r); };
  const R = {
    open: c({ noDef: true }),
    handsDown: c({ threat: 0 }), oneHandUp: c({}), handsUp: c({ handsUp: 1 }),
    far6: c({ defAt: 6, handsUp: 1 }), close2: c({ defAt: 2.2, handsUp: 1 }),
    tall: c({ defProf: 'def-rim-protector', handsUp: 1 }), short: c({ defProf: 'def-quick-small', handsUp: 1 }),
    jumpOnTime: c({ jumpAt: 0.12 }), jumpEarly: c({ jumpAt: -0.35 }),
    offLine: c({ handsUp: 1, lat: 3 }),
  };
  T.clearOpp();
  return R;
};
// make rates: open vs contested (same shots, same seeds)
T.contestBattery = (D = 24, n = 16, defAt = 3) => {
  const out = {};
  for (const [k, o] of [['open', { noDef: true }], ['handsDown', { threat: 0 }], ['handsUp', { handsUp: 1 }]]) {
    let made = 0, att = 0, causes = 0;
    for (let i = 1; i <= n; i++) { const r = T.contestShot({ D, defAt, seed: i, ...o }); if (r.error) continue; att++; if (r.made) made++; causes = Math.max(causes, r.contestCauses); }
    out[k] = { pct: att ? Math.round((100 * made) / att) : null, att, maxContestCauses: causes };
  }
  T.clearOpp();
  return out;
};
T.contestRate = (cond = 'open', D = 24, n = 20, from = 1) => {
  const o = { open: { noDef: true }, handsDown: { threat: 0 }, handsUp: { handsUp: 1 }, jumpOnTime: { jumpAt: 0.12 }, tall: { defProf: 'def-rim-protector', handsUp: 1 } }[cond];
  let made = 0, att = 0, sig = 0, causes = 0; const cats = {};
  for (let i = from; i < from + n; i++) { const r = T.contestShot({ D, defAt: 3, seed: i, ...o }); if (r.error) continue; att++; if (r.made) made++; causes = Math.max(causes, r.contestCauses); const c = r.cov?.cat || 'none'; cats[c] = (cats[c] || 0) + 1; }
  T.clearOpp();
  return { cond, D, pct: att ? Math.round((100 * made) / att) : null, att, cats, maxContestCauses: causes };
};
PARTS.coverage = () => T.coverageTests();

// ---------------------------------------------------------------- stage 21: pump fakes and discipline
// The handler squares up at 18 ft, pump fakes (F), then drives. Who leaves their feet on the fake, and
// what it costs them; then the same against a real shot (the disciplined defender jumps WITH it).
T.pumpFake = (defProf = 'baseline', { real = false } = {}) => {
  const m = T.startMatch(() => ({}), { profile: 'baseline' });
  const h = m.hoop, p = window.player;
  const P = { x: h.x + h.dir * 18, y: h.y + 2 };
  T.resetAthlete(p, P.x, P.y, Math.atan2(h.y - P.y, h.x - P.x), true);
  const u = T.toHoop(p, h);
  { const pr = PROFILES.byId[defProf]; if (pr) T.opp.setProfile(profileClone(pr)); }
  T.resetAthlete(T.opp, P.x + u.x * 3.6, P.y + u.y * 3.6, Math.atan2(-u.y, -u.x), false);
  T.opp.ctrl = new AIBrain();
  const o = T.opp, R = { jumpedAt: null, rimAt: null, beaten: false, shot: null };
  let last0 = p.sc.log[p.sc.log.length - 1];
  T.play(3, (t) => {
    if (R.jumpedAt == null && !o.grounded && o.z > 0.3) R.jumpedAt = +t.toFixed(2);
    const uu = T.toHoop(p, h);
    if (!R.beaten && (o.pos.x - p.pos.x) * uu.x + (o.pos.y - p.pos.y) * uu.y < -0.5) R.beaten = +t.toFixed(2);
    if (R.rimAt == null && Math.hypot(h.x - p.pos.x, h.y - p.pos.y) < 5) R.rimAt = +t.toFixed(2);
    if (real) return t >= 0.6 && t < 0.68 ? { moves: t < 0.617 ? ['shot'] : [], shootHeld: true } : {};
    if (t >= 0.6 && t < 0.617) return { moves: ['spin'] };
    if (t < 1.05) return {};
    return { dir: rot(uu, 0.55), sprint: true };
  }, () => R.rimAt != null);
  const l = p.sc.log[p.sc.log.length - 1];
  if (real && l !== last0) R.shot = l?.coverage?.cat + ' ' + (l?.outcome ? (l.outcome.made ? 'made' : 'missed') : '');
  T.clearOpp();
  return { def: defProf, real, ...R };
};
T.pumpFakeTests = () => {
  const R = [];
  for (const d of ['def-weak-technical', 'baseline', 'def-gambler', 'def-inexperienced']) R.push(T.pumpFake(d));
  for (const d of ['def-weak-technical', 'def-gambler']) R.push(T.pumpFake(d, { real: true }));
  return R;
};
PARTS.pumpfake = () => T.pumpFakeTests();

// ---------------------------------------------------------------- stages 22-23: blocks, goaltending
// The player finishes (layup from a drive, or a jumper); the AI defends from a spot. Counted: touches
// of the shot by the defender and what they were (block, goaltend, interference), and the outcome.
T.blockTry = ({ defProf = 'def-rim-protector', kind = 'layup', seed = 1, defSpot = [3, 0.5] } = {}) => {
  const m = T.startMatch(() => ({}), { profile: 'baseline' });
  const h = m.hoop, p = window.player, o = T.opp;
  { const pr = PROFILES.byId[defProf]; if (pr) o.setProfile(profileClone(pr)); }
  const start = kind === 'layup' ? { x: h.x + h.dir * 16, y: h.y + 3 } : { x: h.x + h.dir * 15, y: h.y + 1 };
  T.resetAthlete(p, start.x, start.y, Math.atan2(h.y - start.y, h.x - start.x), true);
  T.resetAthlete(o, h.x + h.dir * defSpot[0], h.y + defSpot[1], Math.atan2(start.y - h.y, start.x - h.x), false);
  o.ctrl = new AIBrain(); p.sc.seed = seed;
  const touches = [];
  const w = G().world, push = w.events.push, last0 = p.sc.log[p.sc.log.length - 1];
  w.events.push = function (...e) { for (const x of e) if (x.k === 'touch' && x.by === o && x.b?.shot) touches.push(x.kind); else if (x.k === 'touch' && x.by === o && x.holder === p && (x.kind === 'block' || x.kind === 'strip')) touches.push(x.kind + '(held)'); return push.apply(this, e); };
  try {
    T.play(4, (t) => {
      if (kind === 'layup') return t < 0.3 ? {} : !p.move?.shot && Math.hypot(h.x - p.pos.x, h.y - p.pos.y) < 7.5 && t < 2.5 ? { dir: T.toHoop(p, h), moves: ['shot'], shootHeld: true } : { dir: T.toHoop(p, h), sprint: false };
      return t >= 0.5 && t < 0.58 ? { moves: t < 0.517 ? ['shot'] : [], shootHeld: true } : {};
    }, () => { const l = p.sc.log[p.sc.log.length - 1]; return l !== last0 && l?.outcome; });
  } finally { w.events.push = push; }
  const l = p.sc.log[p.sc.log.length - 1];
  return { defProf, kind, seed, touches: touches.join(',') || '-', shot: l !== last0 ? `${l.tech} ${l.coverage?.cat || ''} ${l.outcome ? (l.outcome.made ? 'made' : 'missed') : l.goaltend || '?'}` : 'no shot', score: { ...m.score } };
};
T.blockTests = (n = 5) => {
  const R = [];
  for (const d of ['def-rim-protector', 'baseline', 'def-quick-small']) {
    const rows = []; for (let i = 1; i <= n; i++) rows.push(T.blockTry({ defProf: d, kind: 'layup', seed: i }));
    R.push({ defProf: d, kind: 'layup', blocks: rows.filter((r) => /block/.test(r.touches)).length, touched: rows.filter((r) => r.touches !== '-').length, made: rows.filter((r) => / made/.test(r.shot)).length, n, ex: rows.map((r) => r.touches + ' ' + r.shot).slice(0, 3) });
  }
  T.clearOpp();
  return R;
};
// goaltending: a tall defender under the rim jumps at different moments; a touch on the way down counts the basket
T.goaltendSweep = () => {
  const out = [];
  for (const jt of [1.15, 1.25, 1.35, 1.45, 1.55]) {
    const m = T.startMatch(() => ({}), { profile: 'baseline' });
    const h = m.hoop, p = window.player, o = T.opp;
    { const pr = PROFILES.byId['def-rim-protector']; if (pr) o.setProfile(profileClone(pr)); }
    T.resetAthlete(p, h.x + h.dir * 15, h.y, Math.atan2(0, -h.dir), true); p.sc.noError = true;
    T.resetAthlete(o, h.x + h.dir * 1.3, h.y, Math.atan2(0, h.dir), false);
    o.ctrl = new ScriptedController((t, a, ww) => { const sb = ww.balls.find((fb) => fb.shot); return { faceAt: Math.atan2(0, h.dir), def: { handler: { x: p.pos.x, y: p.pos.y }, ball: null, handsUp: 1, onBall: false, block: sb && !a.grounded ? { x: sb.x, y: sb.y, z: sb.z } : null }, moves: Math.abs(t - jt) < 0.009 ? ['jump'] : [] }; });
    const kinds = [], w = G().world, push = w.events.push;
    w.events.push = function (...e) { for (const x of e) if (x.k === 'touch' && x.by === o) kinds.push(x.kind); return push.apply(this, e); };
    try { T.play(2.6, (t) => (t >= 0.3 && t < 0.38 ? { moves: t < 0.317 ? ['shot'] : [], shootHeld: true } : {})); } finally { w.events.push = push; p.sc.noError = false; }
    out.push({ jumpAt: jt, touches: kinds.join(',') || '-', score: m.score.human, phase: m.phase, why: m.poss.why });
  }
  T.clearOpp();
  return out;
};

// ---------------------------------------------------------------- stages 27-29, 34: whole games, AI vs AI
// T.aiGame.start(profP, profO) then T.aiGame.run(secs) as often as needed (each call fits the console
// time limit); T.aiGame.report() summarises; T.aiGame.stop() gives the player back to the keyboard.
T.aiGame = {
  start(profP = 'baseline', profO = 'baseline', rules = {}) {
    // (a whole game should depend as little as possible on what happened before it: the crowd is calm
    // and every random draw comes from one seeded stream until stop() - the park's animals and
    // pedestrians still live their own lives, so whole games are smoke tests, not exact snapshots)
    if (!this.savedRandom) { this.savedRandom = Math.random; let sd = 99991; Math.random = () => { let t = (sd = (sd + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    G().crowd.hype = 0; G().crowd.streak = 0; G().crowd.misses = 0;
    T.clearOpp(); T.useProfile(profP);
    T.reset(100, 90, 0, true);
    window.toggleMatch();
    const m = G().match; Object.assign(m.rules, rules);
    { const pr = PROFILES.byId[profO]; if (pr) m.opponent.setProfile(profileClone(pr)); }
    const p = window.player;
    this.humanCtrl = p.ctrl; p.ctrl = new AIBrain(); p.ctrl.isHumanStandIn = true;
    this.m = m; this.t = 0; this.lastChange = 0; this.lastHist = 0; this.stuck = []; this.events = { whistle: [], touch: {}, shots: 0, made: 0, byCat: {}, reb: {} };
    const w = G().world, push = w.events.push, self = this;
    this.push = push;
    w.events.push = function (...e) { for (const x of e) { if (x.k === 'whistle') self.events.whistle.push(x.kind); if (x.k === 'touch') self.events.touch[x.kind] = (self.events.touch[x.kind] || 0) + 1; if (x.k === 'possession' && /rebound/.test(x.why)) self.events.reb[x.why] = (self.events.reb[x.why] || 0) + 1; if (x.k === 'judged') { self.events.shots++; if (x.made) self.events.made++; const r = x.rec || {}, k2 = (r.cat || '?') + '/' + (r.coverage?.cat || 'open'); const c = (self.events.byCat[k2] = self.events.byCat[k2] || [0, 0]); c[0]++; if (x.made) c[1]++; } } return push.apply(this, e); };
    return 'started';
  },
  run(secs = 30) {
    const m = this.m;
    for (let i = 0, n = Math.round(secs * 60); i < n; i++) {
      window.__input = { dir: { x: 0, y: 0 } };
      window.__step(1); this.t += 1 / 60;
      const hl = m.poss.history[m.poss.history.length - 1];          // (the newest entry: the list is capped)
      if (hl !== this.lastHist) { this.lastHist = hl; this.lastChange = this.t; }
      if (this.t - this.lastChange > 15) { this.stuck.push({ t: +this.t.toFixed(1), phase: m.phase, ai: m.opponent.ctrl.info.state, you: window.player.ctrl.info?.state }); this.lastChange = this.t; }
      if (m.phase === 'over') break;
    }
    return this.report();
  },
  report() {
    const m = this.m;
    const fouls = {}; for (const f of m.poss.ref.fouls) { const k = f.on + ':' + f.kind; fouls[k] = (fouls[k] || 0) + 1; }
    return { fouls, t: +this.t.toFixed(1), score: { ...m.score }, phase: m.phase, why: m.poss.why, possessions: m.poss.history.filter((h) => h.to === 'live').length, whistles: this.events.whistle, touches: this.events.touch, shots: this.events.shots, made: this.events.made, byCat: Object.fromEntries(Object.entries(this.events.byCat).map(([k, [n, mk]]) => [k, mk + '/' + n])), reb: this.events.reb, stuck: this.stuck, doubleHold: m.poss.doubleHold, last: m.poss.history.slice(-6).map((h) => `${h.to}(${h.off}:${h.why})`).join(' > ') };
  },
  stop() {
    const w = G().world; if (this.push) w.events.push = this.push;
    if (this.savedRandom) { Math.random = this.savedRandom; this.savedRandom = null; }
    if (this.humanCtrl) window.player.ctrl = this.humanCtrl;
    T.clearOpp(); T.useProfile('baseline');
    return 'stopped';
  },
};

// ================================================================ refinement phase: ball security
// Uncontested dribbling the way a player actually plays: WASD changes every 0.25-1.2 s (180s, 90s,
// diagonals, stops), sprint on and off, arrow moves now and then. Every loss is recorded with its
// cause (the dribble's own diagnosis) and what the body was doing.
import { arrowFor } from './control/arrows.js';
T.handleStress = ({ secs = 40, seed = 1, prof = 'baseline', arrows = true, sprintP = 0.45, minHold = 0.25, shadow = false, probe = null } = {}) => {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  T.clearOpp(); T.useProfile(prof);
  T.reset(113, 91, 0, true);
  // (shadow: a defender stays in the handler's jersey, 2.6 ft in front of him, wherever he goes)
  if (shadow) { T.spawnOpp('baseline'); T.resetAthlete(T.opp, 116, 91, Math.PI, false); T.opp.ctrl = new ScriptedController((t, a) => { const q = window.player, f = { x: Math.cos(q.facing), y: Math.sin(q.facing) }, tx = q.pos.x + f.x * 2.6, ty = q.pos.y + f.y * 2.6, dx = tx - a.pos.x, dy = ty - a.pos.y, l = Math.hypot(dx, dy); return { dir: l > 0.4 ? { x: dx / l, y: dy / l } : { x: 0, y: 0 }, sprint: l > 3, faceAt: Math.atan2(q.pos.y - a.pos.y, q.pos.x - a.pos.x) }; }); }
  const p = window.player, losses = [];
  let dir = { x: 1, y: 0 }, sprint = false, next = 0, tap = null, tapUntil = 0, turns = 0;
  const ol = p.onLoseBall;
  p.onLoseBall = (q, b, why) => { losses.push({ t: +p.time.toFixed(2), why, grade: p.db?.lastGrade?.why || '', sp: +Math.hypot(p.vel.x, p.vel.y).toFixed(1), move: p.move?.name || p.db?.info?.move || '-', phase: p.dr.phase }); ol?.(q, b, why); };
  try {
    T.run(secs, (t) => {
      if (t >= next) {
        next = t + minHold + rnd();
        const k = Math.floor(rnd() * 11);
        const nd = k >= 9 ? { x: 0, y: 0 } : { x: Math.round(Math.cos((k * Math.PI) / 4)), y: Math.round(Math.sin((k * Math.PI) / 4)) };
        const l = Math.hypot(nd.x, nd.y) || 1; if (nd.x * dir.x + nd.y * dir.y < -0.5) turns++;
        dir = { x: nd.x / l, y: nd.y / l }; sprint = rnd() < sprintP;
        if (p.pos.x < 80) dir = { x: 1, y: dir.y }; if (p.pos.x > 148) dir = { x: -1, y: dir.y };
        if (p.pos.y < 74) dir = { x: dir.x, y: 1 }; if (p.pos.y > 108) dir = { x: dir.x, y: -1 };
        if (arrows && rnd() < 0.35) { const rel = ['o', 's', 'b', 'fo', 'bo', 'f'][Math.floor(rnd() * 6)]; tap = arrowFor(Math.atan2(p.vel.y, p.vel.x) || p.facing, p.dr.hand, rel); tapUntil = t + 0.07; }
      }
      const a = t < tapUntil ? tap : [];
      return { dir, sprint, arrows: a };
    }, (m, pl) => { probe?.(pl); if (!pl.ball && !pl.down) { G().freeBalls.length = 0; pl.ball = { x: pl.pos.x, y: pl.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; pl.dr.phase = 'hand'; pl.dr.t = 0; } });
  } finally { p.onLoseBall = ol; if (shadow) T.clearOpp(); }
  const why = {}; for (const L of losses) { const k = L.why + (L.grade ? ' | ' + L.grade.split(',')[0] : ''); why[k] = (why[k] || 0) + 1; }
  T.useProfile('baseline');
  return { prof, secs, seed, lost: losses.length, turns, perMin: +(losses.length / (secs / 60)).toFixed(2), why, sample: losses.slice(0, 6) };
};
PARTS.handling = () => ({
  random: [1, 2, 3].map((seed) => T.handleStress({ secs: 12, seed }).lost),
  wasdOnly: T.handleStress({ secs: 12, seed: 5, arrows: false }).lost,
  inexperienced: T.handleStress({ secs: 12, seed: 7, prof: 'inexperienced' }).lost,
});

// the casual flow with the human in it: the AI scored (its ball), the player grabs the ball anyway -
// the game understands it's still the AI's; the player gives it back, sets up, takes the check and
// returns it (everything through the real human controller and keys: walking and K)
T.casualCheck = () => {
  T.clearOpp(); T.useProfile('baseline'); T.reset(100, 90, 0, false);
  window.toggleMatch();
  const m = G().match, p = window.player, o = m.opponent, h = m.hoop;
  T.resetAthlete(o, h.x + h.dir * 10, h.y + 6, 0, false);
  T.resetAthlete(p, h.x + h.dir * 14, h.y - 3, 0, false);
  m.poss.set('dead', o, 'test: the AI scored');
  // the ball just came through the net
  o.onLoseBall?.(o, { x: h.x + h.dir * 3, y: h.y, z: 2, vx: h.dir * 4, vy: -2, vz: 0 }, 'test drop');
  const tr = [], w = G().world, push = w.events.push;
  w.events.push = function (...e) { for (const x of e) { if (x.k === 'possession') tr.push(`${x.state}(${x.off === p ? 'you' : 'ai'}:${x.why})`); if (x.k === 'catch') tr.push('catch:' + (x.p === p ? 'you' : 'ai')); if (x.k === 'free' && x.why === 'pass') tr.push('pass:' + (x.by === p ? 'you' : 'ai')); } return push.apply(this, e); };
  const hints = new Set();
  try {
    T.play(16, (t, pp, ww) => {
      const hint = pp.ctrl.info.hint; if (hint) hints.add(hint);
      const fb = ww.balls[0];
      // the player: go get the ball if it's loose, otherwise set up in front of the check spot
      if (!pp.ball && fb && (m.phase === 'dead' || (m.phase === 'check' && m.canCatch(pp)))) return { dir: T.toHoop(pp, { x: fb.x, y: fb.y }), sprint: true };
      if (m.phase === 'check' || m.phase === 'dead') { const cs = m.checkSpot, u = T.toHoop({ pos: cs }, h), T0 = { x: cs.x + u.x * 6, y: cs.y + u.y * 6 }; const d = Math.hypot(T0.x - pp.pos.x, T0.y - pp.pos.y); return d > 0.8 ? { dir: T.toHoop(pp, T0) } : {}; }
      return {};
    }, (mm) => mm.phase === 'live');
  } finally { w.events.push = push; }
  const out = { end: m.phase, off: m.poss.off === p ? 'you' : 'ai', flow: tr.join(' > '), hints: [...hints], doubleHold: m.poss.doubleHold };
  T.clearOpp();
  return out;
};
PARTS.casual = () => ({ check: T.casualCheck() });

// one defensive personality against the same baseline attacker: what it does, what it gives up
T.archetype = (defProf, secs = 34) => {
  T.aiGame.start('baseline', defProf);
  const r = T.aiGame.run(secs);
  const m = G().match, o = m.opponent;
  T.aiGame.stop();
  const aiFouls = Object.fromEntries(Object.entries(r.fouls).filter(([k]) => k.startsWith('ai:')).map(([k, v]) => [k.slice(3), v]));
  // (fouls per possession it defended: a defender that keeps scoring - make-it-take-it - defends less)
  const defPoss = m.poss.history.filter((h) => h.to === 'live' && h.off === 'you').length;
  const nF = Object.values(aiFouls).reduce((a, b) => a + b, 0);
  return { defProf, score: r.score, aiFouls, defPoss, perPoss: +(nF / Math.max(1, defPoss)).toFixed(2), touches: r.touches, shots: r.shots, made: r.made, stuck: r.stuck.length, doubleHold: r.doubleHold };
};
// (a smoke test: three whole games run clean - no stall, no double possession, everyone defends. The
// foul counts of 20 s games are emergent and noisy: T.archetype(id, 60) for a look at the personalities)
PARTS.archetypes = () => Object.fromEntries(['def-lockdown', 'def-conservative-rim', 'def-physical-dirty'].map((d) => { const r = T.archetype(d, 20); return [d, { stuck: r.stuck, defended: r.defPoss >= 1, doubleHold: r.doubleHold }]; }));

// ================================================================ research phase: rebounding / box-out
// A miss off the iron from a set spot: the ball is launched at a point just off the ring (it hits the
// rim and - nearly always - stays out), the shooter where it went up, the defender a step in front;
// then both play it with their real brains (the shooter stands in on an AI brain). Who gets it, where,
// how high, whether the box-out happened and held.
T.reboundCase = ({ D = 16, ang = 0, defAt = 4, lat = 0, profP = 'baseline', profO = 'baseline', off = 1.15, offAng = 0, secs = 3.5, jumper = true, seed = 0 } = {}) => {
  const m = T.startMatch(() => ({}), { profile: profP });
  const h = m.hoop, p = window.player, o = m.opponent, w = G().world;
  { const pr = PROFILES.byId[profO]; if (pr) o.setProfile(profileClone(pr)); }
  const c = h.rimCenter(), A = Math.atan2(0, h.dir) + ang;
  const S = { x: c.x + Math.cos(A) * D, y: c.y + Math.sin(A) * D };
  const u = T.toHoop({ pos: S }, c);
  T.resetAthlete(p, S.x, S.y, Math.atan2(u.y, u.x), false);
  T.resetAthlete(o, S.x + u.x * defAt - u.y * lat, S.y + u.y * defAt + u.x * lat, Math.atan2(-u.y, -u.x), false);
  for (const q of w.athletes) q.ball = null;
  w.balls.length = 0;
  const humanCtrl = p.ctrl; p.ctrl = new AIBrain({ seed: seed * 7 + 1 }); p.ctrl.isHumanStandIn = true;
  o.ctrl = new AIBrain({ seed: seed * 13 + 3 });
  // the miss: aimed at a point `off` ft from the rim centre (offAng 0: long, PI: short, +-PI/2: the sides)
  const fa = Math.atan2(u.y, u.x) + offAng, Tg = { x: c.x + Math.cos(fa) * off, y: c.y + Math.sin(fa) * off, z: c.z + 0.1 };
  const Z0 = 8, dd = Math.hypot(Tg.x - S.x, Tg.y - S.y), tau = 0.62 + dd * 0.022;
  // (aimed through the drag: a few dry flights, correcting where it crosses the rim height coming down)
  const L0 = { x: S.x + u.x * 0.5, y: S.y + u.y * 0.5 };
  let V = { x: (Tg.x - L0.x) / tau, y: (Tg.y - L0.y) / tau, z: (Tg.z - Z0) / tau + 16 * tau };
  for (let it = 0; it < 6; it++) {
    const b = { x: L0.x, y: L0.y, z: Z0, vx: V.x, vy: V.y, vz: V.z, wx: 0, wy: 0, wz: 0, spin: 0, keep: true, life: 9, t: 0 };
    let X = null;
    for (let k = 0; k < 400 && !X; k++) { const pz = b.z; stepBall(b, 1 / 120, [], {}); if (b.vz < 0 && pz > Tg.z && b.z <= Tg.z) X = { x: b.x, y: b.y }; }
    if (!X) { V.z *= 1.04; continue; }
    V.x += (Tg.x - X.x) / tau; V.y += (Tg.y - X.y) / tau;
  }
  // (a jump shot: the shooter is up in the air at the release and comes down ~0.45 s later)
  if (jumper === true) { p.grounded = false; p.z = 1.4; p.vz = 4.5; }
  // (a runner: going at the rim, a short hop, still carrying the run)
  else if (jumper === 'runner') { p.grounded = false; p.z = 0.8; p.vz = 3; p.vel.x = u.x * 9; p.vel.y = u.y * 9; }
  p.onShoot(p, { x: L0.x, y: L0.y, z: Z0, vx: V.x, vy: V.y, vz: V.z, w: { x: 0, y: 0, z: 0 }, rec: { hoop: h, dir: { x: u.x, y: u.y }, from: { x: S.x, y: S.y }, D, pts: 2, cat: 'mid', tech: 'test miss', test: true } });
  let res = null, boxT = 0, jumps = { p: 0, o: 0 }, wasAir = { p: false, o: false };
  const push = w.events.push;
  w.events.push = function (...e) { for (const x of e) { if (x.k === 'catch' && !res) res = { by: x.p === p ? 'shooter' : 'defender', z: +x.from.z.toFixed(1), air: !x.p.grounded, at: +Math.hypot(x.from.x - c.x, x.from.y - c.y).toFixed(1) }; if (x.k === 'judged' && x.made && !res) res = { by: 'made' }; if (x.k === 'tieUp' && !res) res = { by: 'tie' }; } return push.apply(this, e); };
  try {
    T.play(secs, () => {
      if (o.ctrl.info.state === 'box out') boxT += 1 / 60;
      for (const [k, q] of [['p', p], ['o', o]]) { if (!q.grounded && !wasAir[k]) jumps[k]++; wasAir[k] = !q.grounded; }
      window.__input = null; return null;
    }, () => !!res);
  } finally { w.events.push = push; p.ctrl = humanCtrl; }
  return { D, ang: +ang.toFixed(2), offAng: +offAng.toFixed(2), profP, profO, ...(res || { by: 'none' }), boxT: +boxT.toFixed(2), jumps, boxed: o.ctrl.rb?.box };
};
// a spread of misses (distances, angles, long / short / sides): the defender's share, by profile
// kind 'jumper': the defender a step in front (inside position); 'level': side by side, the box-out and
// the bodies decide; 'beaten': the defender trailing a close shot (the shooter's ball, mostly)
T.reboundSet = (profO = 'baseline', profP = 'baseline', n = 12, kind = 'jumper') => {
  const out = { profO, profP, kind, defender: 0, shooter: 0, made: 0, tie: 0, none: 0, air: 0, boxT: 0, cases: [] };
  for (let i = 0; i < n; i++) {
    const D = kind === 'jumper' ? [8, 14, 20, 24][i % 4] : kind === 'level' ? [9, 12, 15][i % 3] : [5, 7, 9][i % 3];
    const ang = [-0.7, 0.3, 0, 0.8, -0.3, 0.5][i % 6], offAng = [0, Math.PI, Math.PI / 2, -Math.PI / 2, 0.6, Math.PI - 0.5][(i * 5) % 6];
    const defAt = kind === 'jumper' ? 4 : kind === 'level' ? 0.5 : -1.5, lat = kind === 'jumper' ? 0 : (i % 2 ? 2.6 : -2.6);
    const r = T.reboundCase({ D, ang, offAng, profO, profP, defAt, lat, seed: i + 1, jumper: kind === 'jumper' ? true : kind === 'beaten' ? 'runner' : false });
    out[r.by] = (out[r.by] || 0) + 1; if (r.air) out.air++; out.boxT += r.boxT;
    out.cases.push(`${r.by}${r.air ? '^' : ''}@${r.at ?? '-'}ft z${r.z ?? '-'} box${r.boxed ? r.boxT : '-'}`);
  }
  out.boxT = +(out.boxT / n).toFixed(2);
  T.clearOpp(); T.useProfile('baseline');
  return out;
};
// rebounding in the regression gate: who gets the miss from in front (inside position), level and
// trailing (the shooter's head start), all with the real brains
PARTS.rebounds = () => {
  const r = ['jumper', 'level', 'beaten'].map((k) => T.reboundSet('baseline', 'baseline', 6, k));
  return Object.fromEntries(r.map((x) => [x.kind, { defender: x.defender, shooter: x.shooter, tie: x.tie }]));
};
// frame sheet of one rebound case (.shots/<name>.png): crops centred between the two athletes
T.reboundSheet = async (name, opts = {}, frames = [0, 12, 24, 30, 36, 42, 48, 54, 60, 66, 72, 84]) => {
  const g = document.getElementById('game'), cam = window.cam, s = 3, w = 96, h = 76, cols = 6;
  const c = document.createElement('canvas'); c.width = cols * w * s; c.height = Math.ceil(frames.length / cols) * (h * s + 14);
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
  const orig = T.play; let k = 0, i = 0, res;
  T.play = (secs, fn, until) => orig(secs, (t, pp, ww) => {
    if (frames[k] === i) {
      const o = ww.athletes.find((a) => a !== pp), mx = (pp.pos.x + o.pos.x) / 2, my = (pp.pos.y + o.pos.y) / 2;
      const sx = mx * 8 - cam.x, sy = (my - 4 * 0.42) * 8 - cam.y, col = k % cols, row = Math.floor(k / cols);
      x.drawImage(g, sx - w / 2, sy - h / 2, w, h, col * w * s, row * (h * s + 14) + 14, w * s, h * s);
      x.fillStyle = '#fff'; x.font = '12px monospace'; x.fillText(`${(i / 60).toFixed(2)}s ${o.ctrl.info.state} / ${pp.ctrl.info.state}`, col * w * s + 4, row * (h * s + 14) + 11);
      k++;
    }
    i++;
    return fn(t, pp, ww);
  }, () => false);
  try { res = T.reboundCase({ secs: 1.6, ...opts }); } finally { T.play = orig; }
  await fetch('/__shot?name=' + name, { method: 'POST', body: c.toDataURL('image/png') });
  return res;
};

// ================================================================ research phase: personality, mood, highlights
import { Mood } from './game/mood.js';
// guards and directions (flashy handoff 29/30): neutral = no effect; personality never touches what an
// athlete CAN do; the same events move different personalities differently
T.moodTests = () => {
  const p = window.player, out = {};
  T.useProfile('baseline');
  out.neutralZero = Object.values(new Mood(p).motives()).every((v) => v === 0);
  // personality changes nothing but d.persona (abilities, physics, style untouched)
  const strip = (d) => { const o = { ...d }; delete o.persona; return JSON.stringify(o); };
  const base = strip(p.d);
  const pr = profileClone(PROFILES.byId.baseline); Object.assign(pr.attrs, { ego: 1, temper: 1, expressive: 1, selfBelief: 1 });
  p.setProfile(pr); out.abilitiesUntouched = strip(p.d) === base;
  // the same two embarrassments, three personalities
  const react = (id) => {
    T.useProfile(id); const m = new Mood(p);
    m.feel('highlightOn', 1); m.feel('highlightOn', 0.8); m.feel('miss'); m.feel('miss');
    const M = m.motives(); return Object.fromEntries(Object.entries(M).map(([k, v]) => [k, +v.toFixed(2)]));
  };
  out.stoic = react('persona-stoic'); out.hothead = react('persona-hothead'); out.showman = react('persona-showman');
  // and success: the heat check
  T.useProfile('baseline'); { const m = new Mood(p); for (let i = 0; i < 3; i++) m.feel('make', 0.6); out.heatAfter3 = +m.motives().heat.toFixed(2); }
  out.directions = { gamble: out.hothead.gamble > out.stoic.gamble, answer: out.hothead.answer > out.stoic.answer && out.showman.answer > out.stoic.answer, showoffOnlyShowman: out.showman.showoff > 0 && out.stoic.showoff === 0 };
  T.useProfile('baseline');
  return out;
};
// a whole game between two personalities (same abilities): the moments, the body language, the moods
T.personaGame = (profP = 'persona-showman', profO = 'persona-stoic', secs = 40) => {
  T.aiGame.start(profP, profO);
  const m = T.aiGame.m, p = window.player, o = m.opponent, H = window.game.highlights;
  const gest = { you: {}, ai: {} }, prev = new Map();
  for (let i = 0, n = Math.round(secs / 0.25); i < n; i++) {
    T.aiGame.run(0.25);
    for (const [k, a] of [['you', p], ['ai', o]]) { const g = a.gesture; if (g && prev.get(a) !== g) { gest[k][g.kind] = (gest[k][g.kind] || 0) + 1; prev.set(a, g); } }
  }
  const r = { profP, profO, score: { ...m.score }, highlights: H.log.map((h) => `${h.label}(${h.by})`), gestures: gest, moodYou: p.mood?.summary(), moodAI: o.mood?.summary() };
  T.aiGame.stop();
  return r;
};
PARTS.persona = () => { const r = T.moodTests(); return { neutralZero: r.neutralZero, abilitiesUntouched: r.abilitiesUntouched, directions: r.directions, heatAfter3: r.heatAfter3 }; };

// ================================================================ research phase: fatigue (now a view of athlete/condition.js)
import { fatigueOf, applyFatigue, fatigueReset } from './athlete/fatigue.js';
import { releaseSigma } from './shoot/accuracy.js';
import { staminaParts, body as condBody, drive as condDrive } from './devtest-stamina.js';
T.fatigueTests = () => {
  const p = window.player, out = {};
  // the old view still works: the same 40 s of hard running, three general-stamina ratings (driven
  // straight through the condition model on standalone bodies)
  const drain = (stamina) => { const b = condBody('baseline', { stamina }); condDrive(b, 40, () => ({ speed: b.ath.base.runSpeed * 1.15 })); return +fatigueOf(b).energy.toFixed(2); };
  out.energyAfter40sRun = { stamina30: drain(30), stamina60: drain(60), stamina90: drain(90) };
  out.moreStaminaLasts = out.energyAfter40sRun.stamina90 > out.energyAfter40sRun.stamina60 && out.energyAfter40sRun.stamina60 > out.energyAfter40sRun.stamina30;
  // exhausted: what the body loses and the shot's named cause
  T.clearOpp(); T.reset(100, 90, 0, false); T.useProfile('baseline');
  const run0 = p.d.runSpeed, jump0 = p.d.jumpVel;
  applyFatigue(p, 1);
  out.exhausted = { topSpeed: +(p.cond.perf.vAvail / (run0 * p.d.sprintMul)).toFixed(3), jump: +(p.d.jumpVel / jump0).toFixed(3) };
  const sig = releaseSigma(p, { cat: 'three', tech: 'set' }, { D: 24, vAlong: 0, vLat: 0, yawRate: 0, inst: 0, tRel: 0, tPref: 0, rush: 0 });
  out.shotCause = (sig.causes.find((c) => c.startsWith('tired')) || '').replace(/ x[0-9.]+$/, '') || null;
  // a new game no longer makes anyone fresh (fatigue carries over); only a hard reset does
  fatigueReset(p); out.carriesOver = p.cond.exh > 0.5;
  fatigueReset(p, true); out.freshAgain = p.d.jumpVel === jump0 && p.cond.exh === 0;
  T.reset(100, 90, 0, false);
  return out;
};
PARTS.fatigue = () => T.fatigueTests();
Object.assign(PARTS, staminaParts(T));
import { defenseParts } from './devtest-defense.js';
Object.assign(PARTS, defenseParts(T));
import { scoringParts } from './devtest-scoring.js';
Object.assign(PARTS, scoringParts(T));
import { handlingParts } from './devtest-handling.js';
Object.assign(PARTS, handlingParts(T));
import { teamParts } from './devtest-team.js';
Object.assign(PARTS, teamParts(T));
import { courtParts } from './devtest-court.js';
Object.assign(PARTS, courtParts(T));
import { controlsParts } from './devtest-controls.js';
Object.assign(PARTS, controlsParts(T));
import { gamepadParts } from './devtest-gamepad.js';
Object.assign(PARTS, gamepadParts(T));
import { meterParts } from './devtest-meter.js';
Object.assign(PARTS, meterParts(T));
import { rulesParts } from './devtest-rules.js';
Object.assign(PARTS, rulesParts(T));
import { marksParts } from './devtest-marks.js';
Object.assign(PARTS, marksParts(T));
import { animeParts } from './devtest-anime.js';
Object.assign(PARTS, animeParts(T));

// ================================================================ research phase: adaptation (stage 30)
// The same shot fake, again and again, at one defender (the same brain: it remembers): does it stop
// working - and does it work again once the defender hasn't seen it for a while (memory fades)?
// Each rep: player set at 18 ft with the ball, defender in front; a pump fake at 0.6 s; did the
// defender leave the floor in the next 0.8 s?
T.fakeHabit = (defProf = 'def-gambler', reps = 8, after = 3, seed = 5) => {
  const m = T.startMatch(() => ({}), { profile: 'baseline' });
  const h = m.hoop, p = window.player, o = T.opp;
  { const pr = PROFILES.byId[defProf]; if (pr) o.setProfile(profileClone(pr)); }
  const brain = new AIBrain({ seed });
  const one = () => {
    const P = { x: h.x + h.dir * 18, y: h.y + 2 };
    T.resetAthlete(p, P.x, P.y, Math.atan2(h.y - P.y, h.x - P.x), true);
    const u = T.toHoop(p, h);
    T.resetAthlete(o, P.x + u.x * 3.6, P.y + u.y * 3.6, Math.atan2(-u.y, -u.x), false);
    o.ctrl = brain; m.poss.state = 'live';
    let bit = false;
    T.play(1.6, (t) => { if (t > 0.6 && !o.grounded && o.z > 0.3) bit = true; return t >= 0.6 && t < 0.617 ? { moves: ['spin'] } : {}; });
    return bit ? 1 : 0;
  };
  const first = [], fresh = [];
  for (let i = 0; i < reps; i++) first.push(one());
  // ...a few minutes of other things (the memory fades), then the same fake again
  brain.mem.update(240);
  for (let i = 0; i < after; i++) fresh.push(one());
  T.clearOpp();
  return { defProf, first: first.join(''), afterBreak: fresh.join(''), fakeHab: +brain.mem.fakeHab().toFixed(2), seen: +brain.mem.fakes.seen.toFixed(1) };
};
PARTS.adapt = () => ({ gambler: T.fakeHabit('def-gambler', 10), baseline: T.fakeHabit('baseline', 10), lockdown: T.fakeHabit('def-lockdown', 10) });

// ================================================================ research phase: visual review of real play
// Frame sheet of an AI-vs-AI game (.shots/<name>.png): run to `from` seconds (or until `when(m)` is
// true after that), then crop around the action (the ball, or the athletes' midpoint) every `every`
// frames. For looking at what tests can't see: snaps between poses, sliding feet, instant turns.
T.gameSheet = async (name, { profP = 'baseline', profO = 'baseline', from = 6, when = null, n = 18, every = 5, cols = 6, w = 104, h = 80, s = 3 } = {}) => {
  T.aiGame.start(profP, profO);
  const m = T.aiGame.m, g = document.getElementById('game'), cam = window.cam;
  T.aiGame.run(from);
  if (when) for (let i = 0; i < 1200 && !when(m); i++) T.aiGame.run(1 / 60);
  const c = document.createElement('canvas'); c.width = cols * w * s; c.height = Math.ceil(n / cols) * (h * s + 14);
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
  const states = [];
  for (let k = 0; k < n; k++) {
    T.aiGame.run(every / 60);
    const ath = G().world.athletes, hb = ath.find((a) => a.ball), fb = G().world.balls[0];
    const mx = hb ? hb.pos.x : (ath[0].pos.x + ath[1].pos.x) / 2, my = hb ? hb.pos.y : (ath[0].pos.y + ath[1].pos.y) / 2;
    const sx = mx * 8 - cam.x, sy = (my - 4 * 0.42) * 8 - cam.y, col = k % cols, row = Math.floor(k / cols);
    x.drawImage(g, sx - w / 2, sy - h / 2, w, h, col * w * s, row * (h * s + 14) + 14, w * s, h * s);
    const lbl = `${(T.aiGame.t).toFixed(2)} ${m.phase} ${hb ? (hb.isPlayer ? 'P' : 'O') + ':' + (hb.move?.name || hb.dr.phase) : ''}`;
    x.fillStyle = '#fff'; x.font = '12px monospace'; x.fillText(lbl, col * w * s + 4, row * (h * s + 14) + 11);
    states.push(lbl);
  }
  T.aiGame.stop();
  await fetch('/__shot?name=' + name, { method: 'POST', body: c.toDataURL('image/png') });
  return states;
};

// ================================================================ call-outs (game/situations.js + game/callouts.js)
// Synthetic court: two plain bodies and a match, events fed straight into a fresh Highlights - each
// situation checked on its own, deterministic (no rig, no physics). Then T.calloutGame for real play.
import { Highlights } from './game/highlights.js';
import { CALLOUTS, libraryStats } from './game/callouts.js';
const CO_STYLES = new Set(['pop', 'slam', 'splash', 'fire', 'ice', 'shake', 'topple', 'droop', 'lock', 'stamp', 'spin', 'green', 'zip', 'rise', 'wobble', 'confetti']);
const CO_STINGS = new Set(['tick', 'hype', 'mega', 'horn', 'win', 'splash', 'green', 'sad', 'airball', 'lock', 'ice', 'fire', 'crack', 'zip', 'thud']);
T.calloutTests = () => {
  const out = {};
  const st = libraryStats(), all = Object.values(CALLOUTS);
  out.library = { situations: st.situations, lines: st.lines, atLeast400: st.lines >= 400, dupes: st.dupes.length,
    badStyle: all.filter((c) => !CO_STYLES.has(c.style)).map((c) => c.key), badSting: all.filter((c) => !CO_STINGS.has(c.sting)).map((c) => c.key),
    empty: all.filter((c) => !c.lines.length || !c.chip).map((c) => c.key) };
  const mk = (isPlayer, x) => ({ isPlayer, pos: { x, y: 0 }, vel: { x: 0, y: 0 }, d: { H: 6.5, hand: 1, persona: {} }, grounded: true, z: 0, vz: 0, bal: { state: 'ok' }, time: 0 });
  const setup = () => {
    const you = mk(true, 0), ai = mk(false, 4);
    const m = { phase: 'live', score: { human: 0, ai: 0 }, rules: { to: 11 }, poss: { state: 'live', off: you }, inside: () => true };
    const w = { athletes: [you, ai], balls: [], match: m };
    you.world = ai.world = w;
    const H = new Highlights();
    const step = (events = [], dt = 1 / 60) => H.update(w, events, dt, {});
    step();
    return { you, ai, m, w, H, step };
  };
  const shot = (by, o = {}) => ({ cat: o.cat || 'three', tech: o.tech || 'set', pts: o.pts ?? 3, D: o.D ?? 24, hand: 'R', coverage: { cat: o.cov || 'open' }, wrongFoot: false,
    sig: { s: 0.02, a: 1, side: 1, causes: o.causes || ['three skill 80'] }, e: { s: o.err ?? 0.005, a: 0.2, side: 0.2 }, from: { x: 20, y: 0 }, dunk: o.dunk, by, metered: o.metered, green: o.green });
  const judged = (by, made, rec, kind) => ({ k: 'judged', by, made, rec, o: { kind } });
  const L = (S) => S.H.label ? { key: S.H.label.key, text: S.H.label.text, chips: S.H.label.chips.slice(), tier: S.H.label.tier } : null;
  const keys = (S) => S.H.calls.map((c) => c.key);
  // a green on the shot meter that swishes from 28 ft: GREEN, with the deep three and the first bucket as chips
  { const S = setup(); S.m.score.human = 2; S.step([judged(S.you, true, shot(S.you, { D: 28, metered: true, green: true }), 'swish')]); out.green = L(S); }
  // the same shot released late: not green (still from downtown)
  { const S = setup(); S.m.score.human = 2; S.step([judged(S.you, true, shot(S.you, { D: 28, causes: ['three skill 80', 'timing late 80ms'] }), 'swish')]); out.lateNotGreen = L(S)?.key; }
  // a swish that was outside one sigma: not green either
  { const S = setup(); S.m.score.human = 2; S.step([judged(S.you, true, shot(S.you, { D: 22, err: 0.03 }), 'swish')]); out.wildNotGreen = L(S)?.key; }
  { const S = setup(); S.step([judged(S.you, false, shot(S.you, { D: 22 }), 'airball short')]); out.airball = { ...L(S), sub: S.H.label?.sub }; }
  { const S = setup(); for (let i = 0; i < 3; i++) S.step([judged(S.you, false, shot(S.you, { D: 18, pts: 2, cat: 'mid' }), 'front rim')]); out.brickCity = keys(S); }
  { const S = setup(); S.m.score.human = 1; S.step([judged(S.you, true, shot(S.you, { D: 18, pts: 2, cat: 'mid', cov: 'heavy' }), 'rim in')]); out.inYaFace = L(S); }
  // the end of a game: from a tie, a shutout, a comeback
  { const S = setup(); S.m.score.human = 10; S.m.score.ai = 10; S.step(); S.m.score.human = 11; S.m.poss.state = 'over'; S.step([judged(S.you, true, shot(S.you, { D: 18, pts: 2, cat: 'mid' }), 'swish')]); out.gameWinner = L(S); }
  { const S = setup(); S.m.score.ai = 10; S.step(); S.m.score.ai = 11; S.m.poss.state = 'over'; S.step([judged(S.ai, true, shot(S.ai, { D: 18, pts: 2, cat: 'mid' }), 'rim in')]); out.skunk = L(S); }
  { const S = setup(); S.m.score.ai = 5; S.step(); S.m.score.human = 10; S.m.score.ai = 9; S.step(); S.m.score.human = 11; S.m.poss.state = 'over'; S.step([judged(S.you, true, shot(S.you, { D: 5, pts: 2, cat: 'layup', tech: 'euro' }), 'rim in')]); out.comeback = L(S); }
  { const S = setup(); S.m.score.human = 1; S.step([judged(S.you, true, shot(S.you, { D: 1, pts: 2, cat: 'dunk', dunk: { tech: 'windmill', power: 0.8, height: 2.6, label: 'windmill' } }), 'swish')]); out.windmill = L(S);
    // something smaller while it's still up joins it as a chip
    S.step(); S.H.call('heating', S.you, S.ai, { n: 3 }); S.H.flush(); out.joinsAsChip = { key: S.H.label?.key, chips: S.H.label?.chips.slice() }; }
  { const S = setup(); S.step([judged(S.you, false, shot(S.you, { D: 20, pts: 2, cat: 'mid', cov: 'heavy' }), 'front rim')]); S.step([{ k: 'possession', state: 'clear', off: S.ai, why: 'defensive rebound' }]); out.lockdown = L(S); }
  { const S = setup(); for (let i = 0; i < 3; i++) S.step([{ k: 'possession', state: 'clear', off: S.ai, why: 'defensive rebound' }]); out.lockdownMode = { ...L(S), badges: S.H.badges(S.ai) }; }
  { const S = setup(); S.step([{ k: 'possession', state: 'clear', off: S.ai, why: 'steal' }]); const a = L(S)?.key; for (let i = 0; i < 60; i++) S.step(); S.m.score.ai = 1; S.step([judged(S.ai, true, shot(S.ai, { D: 4, pts: 2, cat: 'layup', tech: 'layup' }), 'rim in')]); out.steal = { first: a, then: keys(S) }; }
  // the pump fake: the defender leaves the floor while the shooter holds it; a bucket right after
  { const S = setup(); S.you.ball = {}; S.ai.grounded = false; S.ai.vz = 7; S.step(); const a = L(S)?.key; S.you.ball = null; S.ai.grounded = true; S.m.score.human = 1; S.step([judged(S.you, true, shot(S.you, { D: 16, pts: 2, cat: 'mid' }), 'rim in')]); out.fake = { bite: a, then: L(S)?.key }; }
  // the human's own release: a timing tag the moment it leaves the hand
  { const S = setup(); S.step([{ k: 'free', why: 'shot', by: S.you, b: { shot: shot(S.you, { cat: 'mid', causes: ['mid skill 70', 'timing late 95ms'] }) } }]); out.releaseTag = S.H.tags.map((g) => g.text); }
  // novelty: the eighth time is a tag, not a banner
  { const S = setup(); const tiers = []; for (let i = 0; i < 8; i++) { S.H.label = null; S.H.call('euro', S.you, S.ai, {}); S.H.flush(); tiers.push(S.H.calls[S.H.calls.length - 1].tier); } out.novelty = tiers; }
  // practice (no game): nothing at all
  { const H = new Highlights(), you = mk(true, 0); H.update({ athletes: [you], balls: [], match: null }, [judged(you, true, shot(you), 'swish')], 1 / 60, {}); out.practiceSilent = H.calls.length === 0; }
  return out;
};
PARTS.callouts = () => {
  const r = T.calloutTests();
  return {
    library: { atLeast400: r.library.atLeast400, dupes: r.library.dupes, badStyle: r.library.badStyle, badSting: r.library.badSting, empty: r.library.empty },
    green: r.green?.key, greenChips: r.green?.chips, lateNotGreen: r.lateNotGreen, wildNotGreen: r.wildNotGreen, airball: r.airball?.key, brickCity: r.brickCity,
    inYaFace: r.inYaFace?.key, gameWinner: r.gameWinner?.key, skunk: r.skunk?.key, comeback: r.comeback?.key, windmill: r.windmill?.key, joinsAsChip: r.joinsAsChip,
    lockdown: r.lockdown?.key, lockdownMode: r.lockdownMode?.key, steal: r.steal, fake: r.fake, releaseTag: r.releaseTag, novelty: r.novelty, practiceSilent: r.practiceSilent,
  };
};
// a real AI-vs-AI game: what got called, how often, and whether it ever piles up
T.calloutGame = (secs = 90, profP = 'baseline', profO = 'baseline') => {
  T.aiGame.start(profP, profO);
  const H = window.game.highlights;
  for (let s = 0; s < secs; s += 15) T.aiGame.run(Math.min(15, secs - s));
  const c = H.calls, by = {}, tiers = { mega: 0, big: 0, tag: 0 };
  for (const x of c) { by[x.key] = (by[x.key] || 0) + 1; tiers[x.tier]++; }
  let burst = 0;
  for (const x of c) burst = Math.max(burst, c.filter((y) => y.tier !== 'tag' && y.t >= x.t && y.t < x.t + 3).length);
  const r = { secs, score: { ...T.aiGame.m.score }, perMin: +((c.length / secs) * 60).toFixed(1), tiers, maxBannersIn3s: burst, keys: by, err: document.getElementById('err')?.textContent || '',
    sample: c.slice(0, 40).map((x) => `${x.t} ${x.by} ${x.key}="${x.text}"${x.chips.length ? ' [' + x.chips.join(', ') + ']' : ''}`) };
  T.aiGame.stop();
  return r;
};

// ================================================================ talk (src/talk) and random strangers (athlete/stranger.js)
import { Talk, REL, TRIGGERS } from './talk/director.js';
import { LIB, MIAMI, libStats } from './talk/lines/index.js';
import { voiceBlend, dominant, FAMILIES } from './talk/voice.js';
import { bleep, hasStrong } from './talk/bleep.js';
import { hasEmoji } from './render/emoji.js';
import { GESTURES } from './gesture.js';
import { makeStranger } from './athlete/stranger.js';
import { moodOf as moodOfT } from './game/mood.js';
// (a few words that must never appear in anybody's mouth - stored encoded so they aren't spelled out here)
const BANNED = ['cmV0YXJk', 'ZmFnZ290', 'bmlnZ2Vy', 'bmlnZ2E=', 'cHN5Y2hv', 'c2NoaXpv', 'dHJhbm55', 'Yml0Y2g=', 'd2hvcmU=', 'c2x1dA==', 'Y3VudA=='].map((b) => atob(b));
// a voice preset per family (what a person mostly made of that voice looks like)
export const TALK_PRESETS = {
  trash: { trash: 0.9, ego: 0.7, respect: 0.2, chatty: 0.85 }, hothead: { temper: 0.95, composure: 0.25, trash: 0.2 }, joker: { humor: 0.95, chatty: 0.7 },
  fair: { respect: 0.95, trash: 0 }, hype: { hype: 0.95, expressive: 0.9, chatty: 0.7 }, stoic: { expressive: 0.05, chatty: 0.05, composure: 0.9, humor: 0.1 },
  oldhead: { age: 60 }, young: { age: 11, expressive: 0.6 }, goof: { serious: -0.9, humor: 0.6 }, tryhard: { serious: 1, humor: 0.1 },
  shy: { selfBelief: -0.9, chatty: 0.2 }, wildcard: { erratic: 0.95 }, clueless: { iq: 0.2 },
};
T.talkTests = () => {
  const out = {};
  const st = libStats(MIAMI);
  const allLines = [];
  for (const byTrig of Object.values(LIB)) for (const tones of Object.values(byTrig)) for (const e of Object.values(tones)) allLines.push(...e.lines);
  for (const tones of Object.values(MIAMI)) for (const l of Object.values(tones)) allLines.push(...l);
  const covered = new Set(); for (const f of Object.values(LIB)) for (const t of Object.keys(f)) covered.add(t);
  out.library = {
    scenarios: st.scenarios, lines: st.lines, enough: st.scenarios >= 700 && st.lines >= 2500,
    missingEmoji: st.emoji.filter((e) => !hasEmoji(e)), missingGestures: st.gestures.filter((g) => !GESTURES[g]),
    triggersWithoutLines: TRIGGERS.filter((t) => !covered.has(t)), unknownTriggers: [...covered].filter((t) => !REL[t]),
    banned: allLines.filter((l) => BANNED.some((w) => l.toLowerCase().includes(w))),
    unbleeped: allLines.filter((l) => hasStrong(bleep(l, true))),
    bleepsSomething: allLines.some((l) => bleep(l, true) !== l),
  };
  // every voice preset is mostly that voice
  out.presets = Object.fromEntries(Object.entries(TALK_PRESETS).map(([k, P]) => [k, dominant(voiceBlend(P))]));
  out.presetsMatch = Object.entries(out.presets).every(([k, v]) => k === v);
  // a synthetic court: two plain bodies and a match; Talk driven directly
  const mk = (isPlayer, persona, x) => ({ isPlayer, pos: { x, y: 0 }, vel: { x: 0, y: 0 }, d: { H: 6.5, hand: 1, persona: { ...persona } }, grounded: true, z: 0, vz: 0, bal: { state: 'ok' }, time: 0 });
  const court = (pp = {}, po = {}, score = [0, 0], phase = 'dead') => {
    const you = mk(true, pp, 0), ai = mk(false, po, 6);
    const m = { phase, score: { human: score[0], ai: score[1] }, rules: { to: 11 }, poss: { state: phase, off: you, checkStage: null }, human: you, opponent: ai };
    const w = { athletes: [you, ai], balls: [], match: m };
    const tk = new Talk(31); tk.started = true;
    return { you, ai, m, w, tk };
  };
  // tone: a hothead who's losing and rattled says the losing lines; the same moment winning doesn't
  {
    const lines = (score, mad) => { const C = court({}, { ...TALK_PRESETS.hothead }, score); if (mad) { const M = moodOfT(C.ai); M.frustration = 0.8; M.embarrassment = 0.5; } const res = []; for (let i = 0; i < 40; i++) { C.ai.gesture = null; const u = C.tk.say(C.ai, C.you, 'theyScored', C.w, { fam: 'hothead', force: true }); if (u) res.push(u.tone); } return res; };
    const down = lines([8, 2], true), up = lines([2, 8], false);
    out.toneHothead = { losingDown: down.filter((t) => t === 'down').length / down.length, winningDown: up.filter((t) => t === 'down').length / up.length };
  }
  {
    const tones = (score) => { const C = court({}, { ...TALK_PRESETS.trash }, score); const r = []; for (let i = 0; i < 30; i++) { const u = C.tk.say(C.ai, C.you, 'iScored', C.w, { fam: 'trash', force: true }); if (u) r.push(u.tone); } return r; };
    const up = tones([2, 9]), down = tones([9, 2]);
    out.toneTrash = { winningUp: up.filter((t) => t === 'up').length / up.length, losingUp: down.filter((t) => t === 'up').length / down.length };
  }
  // a fair player never talks trash (whatever the moment)
  {
    const C = court({}, { ...TALK_PRESETS.fair }); const fams = {};
    for (const trig of ['theyScored', 'iScored', 'iCrossed', 'theyAirballed', 'won', 'lost', 'tauntedBy', 'gotPostered']) for (let i = 0; i < 25; i++) { C.tk.out = []; C.ai.gesture = null; const u = C.tk.say(C.ai, C.you, trig, C.w, { force: true }); if (u) fams[u.fam] = (fams[u.fam] || 0) + 1; }
    out.fairFamilies = fams; out.fairNeverTrash = !fams.trash;
  }
  // how often people talk: a quiet regular vs a chatterbox trash talker over the same 400 moments
  {
    const count = (persona) => { const C = court({}, persona); let text = 0, emo = 0; const sc = [['make', 'doer'], ['make', 'target'], ['ankles', 'doer'], ['airball', 'target'], ['block', 'target'], ['walkUp', 'target']]; for (let i = 0; i < 400; i++) { const S = C.tk.S(C.ai); S.cool = 0; S.emoCool = 0; S.gestCool = 0; C.tk.lastText = -9; C.ai.gesture = null; const [sid, role] = sc[i % sc.length]; const u = C.tk.consider(C.ai, C.you, sid, role, C.w); if (u?.text) text++; else if (u) emo++; } return { text, emo }; };
    out.rate = { neutral: count({}), trash: count(TALK_PRESETS.trash), stoic: count(TALK_PRESETS.stoic) };
    out.rateOrdered = out.rate.stoic.text < out.rate.neutral.text && out.rate.neutral.text < out.rate.trash.text;
  }
  // a taunt gets under a hot temper's skin; composure keeps it out
  {
    const under = (persona) => { const C = court({ ...TALK_PRESETS.trash }, persona); C.tk.say(C.you, C.ai, 'qNeutral', C.w, { fam: 'trash', force: true, manual: true }); return +moodOfT(C.ai).frustration.toFixed(3); };
    out.tauntLands = { hothead: under({ temper: 0.9, composure: 0.2 }), cool: under({ temper: 0.1, composure: 0.95 }) };
    out.tauntOrdered = out.tauntLands.hothead > out.tauntLands.cool * 3;
  }
  // live play: a face, no words (the words wait for the dead ball and then come out)
  {
    const C = court({}, { ...TALK_PRESETS.trash }, [0, 0], 'live');
    const u = C.tk.say(C.ai, C.you, 'iCrossed', C.w, { fam: 'trash' });
    const liveText = !!u?.text, queued = C.tk.S(C.ai).queue.length;
    C.m.phase = 'dead'; C.m.poss.state = 'dead'; C.tk.S(C.ai).cool = 0; C.tk.lastText = -9;
    C.tk.update(C.w, [], 1 / 60, {});
    const after = C.tk.out.find((x) => x.who === C.ai);
    out.live = { textWhileLive: liveText, queued, saidAtDeadBall: !!after?.text };
  }
  // the human's Q: a taunt that fits (after their own make), and the AI may answer
  {
    const C = court({}, { ...TALK_PRESETS.trash, chatty: 0.9 }, [5, 3]);
    C.tk.S(C.you).lastMine = { trig: 'iScored', t: 0 };
    const u = C.tk.human('taunt', C.w);
    out.humanQ = { trig: u?.trig, fam: u?.fam, replyQueued: C.tk.pending.some((x) => x.sid === 'tauntedBy') };
    const C2 = court({}, { ...TALK_PRESETS.fair }); const e = C2.tk.human('respect', C2.w);
    out.humanE = { trig: e?.trig, fam: e?.fam, replyQueued: C2.tk.pending.some((x) => x.sid === 'respected') };
  }
  out.bleep = { on: bleep('that was fucking soft'), off: bleep('that was fucking soft', false) };
  return out;
};
T.strangerTests = (n = 1000) => {
  const lv = {}, fam = {}, warn = [], names = new Set(); const kids = [], adults = [], olds = [];
  for (let i = 1; i <= n; i++) {
    const p = makeStranger(i * 7919);
    lv[p.bio.level] = (lv[p.bio.level] || 0) + 1; fam[p.bio.family] = (fam[p.bio.family] || 0) + 1; names.add(p.name);
    if (p.warnings.length) warn.push(p.id + ': ' + p.warnings[0]);
    const a = p.attrs, r = { H: a.heightIn, sp: a.speed, iq: a.defIQ };
    (p.bio.age < 15 ? kids : p.bio.age >= 50 ? olds : adults).push(r);
  }
  const avg = (l, k) => +(l.reduce((s, x) => s + x[k], 0) / Math.max(1, l.length)).toFixed(1);
  const pct = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +((v / n) * 100).toFixed(1)]));
  const L = pct(lv), F = pct(fam);
  const same = JSON.stringify(makeStranger(4242)) === JSON.stringify(makeStranger(4242));
  return {
    levels: L, families: F, warnings: warn.slice(0, 5), valid: warn.length === 0, deterministic: same, uniqueNames: names.size,
    body: { kidsH: avg(kids, 'H'), adultsH: avg(adults, 'H'), oldSpeed: avg(olds, 'sp'), adultSpeed: avg(adults, 'sp'), oldIQ: avg(olds, 'iq'), adultIQ: avg(adults, 'iq') },
    ladderOk: (L.scrub || 0) + (L.rec || 0) > 50 && (L.scrub || 0) + (L.rec || 0) < 68 && (L.pro || 0) <= 2,
    kidsShorter: avg(adults, 'H') - avg(kids, 'H') > 6, oldSlower: avg(adults, 'sp') - avg(olds, 'sp') > 12, oldSmarter: avg(olds, 'iq') > avg(adults, 'iq'),
    everyoneShowsUp: ['fair', 'hype', 'joker', 'trash', 'stoic', 'tryhard', 'hothead', 'goof', 'shy', 'wildcard', 'clueless', 'regular'].every((k) => (F[k] || 0) > 0.5),
  };
};
PARTS.talk = () => {
  const r = T.talkTests();
  return {
    enough: r.library.enough, missingEmoji: r.library.missingEmoji, missingGestures: r.library.missingGestures, triggersWithoutLines: r.library.triggersWithoutLines,
    banned: r.library.banned, unbleeped: r.library.unbleeped, presetsMatch: r.presetsMatch, hothead: r.toneHothead.losingDown > 0.5 && r.toneHothead.winningDown === 0,
    trash: r.toneTrash.winningUp > 0.5 && r.toneTrash.losingUp === 0, fairNeverTrash: r.fairNeverTrash, rateOrdered: r.rateOrdered, tauntOrdered: r.tauntOrdered,
    live: r.live, humanQ: r.humanQ.trig === 'qAfterMine', humanE: r.humanE.trig === 'eRespect', bleep: r.bleep,
  };
};
PARTS.strangers = () => { const r = T.strangerTests(600); return { valid: r.valid, deterministic: r.deterministic, ladderOk: r.ladderOk, kidsShorter: r.kidsShorter, oldSlower: r.oldSlower, oldSmarter: r.oldSmarter, everyoneShowsUp: r.everyoneShowsUp }; };
// real play: who talked, how much, when (text only between plays), how the ball got handed back
T.talkGame = (secs = 60, profP = 'baseline', profO = 'baseline', strangerSeed = null) => {
  T.aiGame.start(profP, profO);
  const m = T.aiGame.m, tk = window.game.talk;
  if (strangerSeed != null) { const s = makeStranger(strangerSeed); m.opponent.setProfile(profileClone(s)); m.opponent.name = s.name; }
  const w = G().world, push = w.events.push, styles = {};
  w.events.push = function (...e) { for (const x of e) if (x.k === 'free' && x.why === 'pass') styles[x.b?.passStyle || 'normal'] = (styles[x.b?.passStyle || 'normal'] || 0) + 1; return push.apply(this, e); };
  let maxPer = 0;
  for (let s = 0; s < secs; s += 15) { T.aiGame.run(Math.min(15, secs - s)); for (const a of w.athletes) maxPer = Math.max(maxPer, tk.out.filter((u) => u.who === a).length); }
  w.events.push = push;
  const L = tk.log, text = L.filter((l) => l.text), liveText = text.filter((l) => l.live && !l.manual);
  const fams = {}; for (const l of L) fams[`${l.who}:${l.fam}`] = (fams[`${l.who}:${l.fam}`] || 0) + 1;
  const r = { secs, score: { ...m.score }, perMin: +((L.length / secs) * 60).toFixed(1), textPerMin: +((text.length / secs) * 60).toFixed(1), liveText: liveText.length, maxBubblesPerAthlete: maxPer, giveBacks: styles, families: fams,
    err: document.getElementById('err')?.textContent || '', sample: L.slice(0, 30).map((l) => `${l.t} ${l.who} ${l.trig}/${l.fam}/${l.tone} ${l.emoji || ''} ${l.gest || ''} ${l.text ? '"' + l.text + '"' : ''}`) };
  T.aiGame.stop();
  return r;
};

// ================================================================ the expression framework (src/expr, docs/EXPRESSION.md)
import { validate as exprValidate, stats as exprStats } from './expr/validate.js';
import { chooseIntent as exprChoose, realize as exprRealize, ExprMemory } from './expr/engine.js';
import { INTENTS as EXPR_INTENTS } from './expr/taxonomy.js';
import { PHYSICAL as EXPR_PHYSICAL } from './expr/physical.js';
import { mulberry32 } from './ai/rng.js';
T.exprTests = () => {
  const out = {};
  const v = exprValidate({ hasEmoji });
  out.validate = { ok: v.ok, problems: v.problems.slice(0, 10), orphans: v.orphanIntents };
  out.stats = exprStats();
  const mk = (persona) => ({ isPlayer: false, pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, d: { H: 6.5, hand: 1, persona: { ...persona } }, grounded: true, z: 0, vz: 0, bal: { state: 'ok' }, time: 0 });
  const rng = mulberry32(99), ctx = (o = {}) => ({ t: 0, window: 'dead', lead: 0, ...o });
  const draw = (persona, sid, role, n = 400, c = {}) => { const p = mk(persona), mem = new ExprMemory(), res = {}; for (let i = 0; i < n; i++) { const k = exprChoose(sid, role, p, ctx(c), rng, mem) || 'none'; res[k] = (res[k] || 0) + 1; } return res; };
  // restraint: most small moments pass in silence for a regular person
  { const r = draw({}, 'miss', 'target'); out.restraint = +((r.none || 0) / 400).toFixed(2); }
  // personality separation on the same moment (you broke their ankles)
  { const fair = draw({ respect: 0.95, trash: 0 }, 'ankles', 'doer'), trash = draw({ trash: 0.9, ego: 0.7, respect: 0.2, chatty: 0.85 }, 'ankles', 'doer');
    const provoke = (r) => Object.entries(r).filter(([k]) => EXPR_INTENTS[k]?.group === 'provoke').reduce((a, [, n]) => a + n, 0);
    out.separation = { fairProvoke: provoke(fair), fairMockRubIn: (fair.mock || 0) + (fair.rubIn || 0), trashProvoke: provoke(trash), fairHelpUp: fair.helpUp || 0 };
    out.separationOk = out.separation.fairMockRubIn === 0 && out.separation.fairProvoke < 0.1 * out.separation.trashProvoke && out.separation.fairHelpUp > 60; }
  // league rules dial provocation down
  { const st = draw({ trash: 0.8, ego: 0.6, respect: 0.3 }, 'poster', 'doer', 400), lg = draw({ trash: 0.8, ego: 0.6, respect: 0.3 }, 'poster', 'doer', 400, { league: true });
    const pv = (r) => (r.rubIn || 0) + (r.dominate || 0) + (r.silence || 0); out.league = { street: pv(st), league: pv(lg) }; }
  // live play: never words, never more than the head; with the ball: no gesture at all
  { const p = mk({ expressive: 0.9, chatty: 0.9 }), mem = new ExprMemory(); let words = 0, bigGest = 0, ballGest = 0;
    for (let i = 0; i < 300; i++) { const R = exprRealize('celebrate', p, ctx({ window: 'live' }), rng, mem); if (R.words) words++; if (R.gesture && EXPR_PHYSICAL[R.gesture].tier > 1) bigGest++; const R2 = exprRealize('celebrate', p, ctx({ window: 'dead', ballInHands: true }), rng, mem); if (R2.gesture) ballGest++; }
    out.live = { heldWords: words, bigGest, ballGest }; out.liveOk = bigGest === 0 && ballGest === 0; }
  // repetition: the same moment again and again doesn't keep picking the same gesture / emoji
  { const p = mk({ expressive: 0.9 }), mem = new ExprMemory(); const g = [], e = []; let t = 0;
    for (let i = 0; i < 12; i++) { t += 3; const R = exprRealize('celebrate', p, ctx({ t }), rng, mem); if (R.gesture) { g.push(R.gesture); mem.mark('g:' + R.gesture, t); } if (R.emoji) { e.push(R.emoji); mem.mark('e:' + R.emoji, t); } }
    const rep = (a) => a.filter((x, i) => i && a[i - 1] === x).length; out.repetition = { gestures: new Set(g).size + '/' + g.length, emoji: new Set(e).size + '/' + e.length, backToBack: rep(g) + rep(e) }; out.repetitionOk = rep(g) + rep(e) <= 1; }
  // exchanges: a taunt at a hothead heats up more than one at a good sport; never deeper than the cap
  { const dist = (tgt) => { const res = { heated: 0, cool: 0, maxDepth: 0 }; for (let seed = 1; seed <= 80; seed++) { const you = mk({ trash: 0.9, ego: 0.7, respect: 0.2, chatty: 0.9 }), ai = mk(tgt); you.isPlayer = true; you.pos = { x: 0, y: 0 }; ai.pos = { x: 3, y: 0 };
      const m = { phase: 'dead', score: { human: 6, ai: 4 }, rules: { to: 11 }, poss: { state: 'dead', off: you, checkStage: null }, human: you, opponent: ai }; const w = { athletes: [you, ai], balls: [], match: m };
      const tk = new Talk(seed); tk.started = true; tk.say(you, ai, 'iScored', w, { scenario: 'make', role: 'doer', intent: 'brag', force: true, text: 'too easy' });
      for (let i = 0; i < 600; i++) tk.update(w, [], 1 / 60, {});
      const r = tk.log.find((l) => l.who === 'ai' && l.scenario === 'tauntedBy'); if (r && (r.intent === 'retort' || r.intent === 'escalate' || r.intent === 'mirror')) res.heated++; else res.cool++;
      for (const th of tk.ex.threads) res.maxDepth = Math.max(res.maxDepth, th.depth); } return res; };
    const hot = dist({ temper: 0.9, composure: 0.2, trash: 0.4, chatty: 0.8 }), fair = dist({ respect: 0.95, composure: 0.8, humor: 0.6, trash: 0 });
    out.exchange = { hothead: hot, fair }; out.exchangeOk = hot.heated > fair.heated * 3 && hot.maxDepth <= 3 && fair.maxDepth <= 3; }
  return out;
};
PARTS.expr = () => { const r = T.exprTests(); return { validate: r.validate.ok, problems: r.validate.problems, restraint: r.restraint > 0.4, separationOk: r.separationOk, league: r.league.league < r.league.street, liveOk: r.liveOk, repetitionOk: r.repetitionOk, exchangeOk: r.exchangeOk }; };

// a frame sheet of the built-out moves (.shots/<name>.png): each move on the player (and on the opponent
// where it takes two / needs someone on the floor), cropped around the pair at three moments
import { startGesture as tGesture, startPosture as tPosture } from './gesture.js';
T.exprSheet = async (name = 'expr_moves', moves = ['helpUp', 'standOver', 'chestBump', 'slapFloor', 'ballSpin', 'shortsTug', 'headbandFix', 'tieShoe', 'sitDown', 'strut', 'slump', 'lieDown', 'dap'], at = [0.35, 0.9, 1.6]) => {
  const m = T.startMatch(() => ({}));
  const p = window.player, o = T.opp, g = document.getElementById('game'), cam = window.cam;
  const s = 3, w = 96, h = 84, cols = at.length * 2;
  const c = document.createElement('canvas'); c.width = cols * w * s; c.height = Math.ceil(moves.length / 2) * (h * s + 14);
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.font = '12px monospace';
  for (let k = 0; k < moves.length; k++) {
    const mv = moves[k], X = 90, Y = m.hoop.y + 8;
    m.poss.state = 'dead';
    T.resetAthlete(p, X, Y, 0, mv === 'ballSpin'); T.resetAthlete(o, X + 3, Y, Math.PI, false);
    p.gesture = o.gesture = null; p.posture = o.posture = null;
    let pin = { dir: { x: 0, y: 0 }, hold: mv === 'ballSpin' };
    const keepDead = () => { m.poss.state = 'check'; m.poss.checkStage = null; m.poss.t = 0; };
    if (mv === 'helpUp' || mv === 'standOver') { o.fall({ x: 1, y: 0 }); o.bal.downT = 5; T.play(0.6, () => pin); tGesture(p, mv, { at: o }); }
    else if (mv === 'chestBump' || mv === 'dap') { tGesture(p, mv, { at: o }); tGesture(o, mv, { at: p }); }
    else if (mv === 'strut' || mv === 'slump') { tPosture(p, mv, 4); pin = { dir: { x: 0, y: 1 }, walk: true }; }
    else if (mv === 'lieDown') { p.fall({ x: -1, y: 0 }); p.bal.downT = 3; }
    else tGesture(p, mv, { at: o });
    let t = 0;
    for (let i = 0; i < at.length; i++) {
      T.play(at[i] - t, () => { keepDead(); return pin; }); t = at[i];
      const solo = mv === 'strut' || mv === 'slump', mx = solo ? p.pos.x : (p.pos.x + o.pos.x) / 2, my = solo ? p.pos.y : (p.pos.y + o.pos.y) / 2, sx = mx * 8 - cam.x, sy = (my - 3 * 0.42) * 8 - cam.y;
      const col = (k % 2) * at.length + i, row = Math.floor(k / 2);
      x.drawImage(g, sx - w / 2, sy - h / 2, w, h, col * w * s, row * (h * s + 14) + 14, w * s, h * s);
      x.fillStyle = '#ddd'; x.fillText(`${mv} ${at[i]}s`, col * w * s + 4, row * (h * s + 14) + 11);
    }
  }
  T.clearOpp();
  await fetch('/__shot?name=' + name, { method: 'POST', body: c.toDataURL('image/png') });
  return 'ok';
};

// ================================================================ the population (src/population, docs/POPULATION.md)
// T.person(seed, ctx)            one generated person (ctx: { setting, rarity, constraints })
// T.populationTests(n, ctx)      every population check (the same report as `node tools/pop-report.mjs`)
// T.shotCurve(n, step)           re-measure the shot table (rating -> open make %) after a calibration change;
//                                paste the result into src/population/config/shot-table.js
import { makePerson } from './population/person.js';
import { populationReport } from './population/report.js';
T.person = (seed = 1, ctx = {}) => makePerson(seed, ctx);
T.populationTests = (n = 10000, ctx = { setting: 'beach' }) => populationReport(n, ctx, { bodies: 120 });
T.shotCurve = async (n = 120, step = 5) => {
  const { SCHEMA } = await import('./athlete/schema.js');
  const ids = Object.entries(SCHEMA).filter(([, d]) => d.kind === 'rating' && (d.group === 'shooting' || d.group === 'finishing')).map(([k]) => k);
  const rows = {};
  for (let r = 0; r <= 100; r += step) {
    const rr = Math.min(99, r), attrs = {};
    for (const k of ids) attrs[k] = rr;
    window.player.setProfile({ id: 'shotcurve', name: 'shotcurve', attrs });
    if (window.weather) window.weather.wet = 0;
    const b = T.shotBattery(['current'], ['layup', 'close8', 'set15', 'set3'], n).current;
    rows[rr] = { layup: b.layup.pct, close: b.close8.pct, mid: b.set15.pct, three: b.set3.pct };
    await new Promise((res) => setTimeout(res, 20));
  }
  T.useProfile('baseline');
  return rows;
};
PARTS.population = () => { const r = populationReport(10000, { setting: 'beach' }, { bodies: 60 }); return Object.fromEntries(Object.entries(r.checks).map(([k, c]) => [k, c.ok])); };

// ---------------------------------------------------------------- ratings that show in play (population stage 3)
// T.tierRep(pathway, q)        the person at quantile q (0.5 = median) of a pathway's overall, as a profile
// T.tierBattery(paths, n)      open threes / 15 ft / layups and dunking for each level's median person
// T.iqTests(secs)              offIQ 20 vs 85 attacking the same defender: bad shots, points per shot; 60 replays today exactly
// T.securityTests(secs)        a weak handler with a defender in his jersey loses the ball; strong handlers don't change
// T.tierGames(pairs, secs)     level vs level: points per possession -> make-it-take-it win probability to 11
import { PROFILES as PROF_REG } from './athlete/profiles.js';
import { SCHEMA as SCHEMA_DT } from './athlete/schema.js';
import { bodyOf as popBody } from './population/anchors.js';
import { ANCHORS as POP_ANCHORS } from './population/config/anchors.js';
import { PATHWAYS as POP_PATHS } from './population/config/pathways.js';
T.tierRep = (pathway, q = 0.5, n = 41) => {
  if (pathway === 'you') return PROF_REG.byId.you;
  const hs = POP_PATHS[pathway]?.group === 'hs';
  const ps = []; for (let i = 0; i < n; i++) ps.push(makePerson(9001 + i * 131, { constraints: { pathway, sex: 'm', age: hs ? 17 : 24, notable: false } }));
  ps.sort((a, b) => a.ovr - b.ovr);
  const p = ps[Math.min(n - 1, Math.max(0, Math.round(q * (n - 1))))];
  const prof = JSON.parse(JSON.stringify(p.profile)); prof.id = `tier-${pathway}-${q}`; prof.ovr = p.ovr;
  // (the median: every rating at its own median across the sample - the typical member of the level,
  // not one real person who might happen to be a hot shooter or a slow big)
  if (q === 0.5) for (const k of Object.keys(prof.attrs)) { if (typeof prof.attrs[k] !== 'number') continue; const v = ps.map((x) => x.profile.attrs[k]).sort((a, b) => a - b); prof.attrs[k] = v[n >> 1]; }
  PROF_REG.byId[prof.id] = prof;          // (registered so T.useProfile / aiGame.start can take it)
  return prof;
};
T.tierBattery = (paths = ['beginner', 'casual', 'rec', 'regular', 'varsityStarter', 'you', 'compLocal', 'streetballer', 'd2', 'd1', 'nba'], n = 60) => {
  const out = {};
  for (const k of paths) {
    const prof = T.tierRep(k); T.useProfile(prof.id);
    const b = T.shotBattery(['current'], ['set3', 'set15', 'layup'], n).current, body = popBody(prof.attrs);
    const A = POP_ANCHORS[k === 'you' ? 'you' : POP_PATHS[k].target];
    out[k] = { ovr: prof.ovr ?? null, open3: [A.open3, b.set3.pct], set15: [A.set15, b.set15.pct], layup: [A.layup, b.layup.pct], dunk: body.canDunk, vertIn: +body.standVertIn.toFixed(1), sprint: +body.sprint.toFixed(1) };
  }
  T.useProfile('baseline');
  return out;
};
T.iqTests = (secs = 90) => {
  const run = (offIQ) => {
    T.aiGame.start('baseline', 'baseline');
    const m = T.aiGame.m, o = m.opponent, w = G().world;
    { const prof = JSON.parse(JSON.stringify(PROF_REG.byId.baseline)); prof.id = 'iq-' + offIQ; if (offIQ != null) prof.attrs = { ...prof.attrs, offIQ }; o.setProfile(prof); }
    const shots = [], push = w.events.push;
    w.events.push = function (...e) { for (const x of e) if (x.k === 'free' && x.why === 'shot' && x.by === o) { const h = m.hoop, D = Math.hypot(h.x - o.pos.x, h.y - o.pos.y), q = window.player, gap = Math.hypot(q.pos.x - o.pos.x, q.pos.y - o.pos.y); shots.push({ D, gap, out: D > o.d.shot.range + 0.5, t: +o.time.toFixed(2) }); } return push.apply(this, e); };
    try { T.aiGame.run(secs); } finally { w.events.push = push; }
    const r = { shots: shots.length, contested: shots.filter((x) => x.gap < 3.2).length, outOfRange: shots.filter((x) => x.out).length, pts: m.score.ai, sig: shots.map((x) => x.t).join(',') };
    T.aiGame.stop();
    return r;
  };
  const ref = run(null), sixty = run(60), low = run(20), high = run(85);
  const bad = (r) => (r.contested + r.outOfRange) / Math.max(1, r.shots), pps = (r) => r.pts / Math.max(1, r.shots);
  return { low: { ...low, sig: undefined, badRate: +bad(low).toFixed(2), perShot: +pps(low).toFixed(2) }, high: { ...high, sig: undefined, badRate: +bad(high).toFixed(2), perShot: +pps(high).toFixed(2) },
    parity: ref.sig === sixty.sig && ref.pts === sixty.pts, moreBadShots: bad(low) >= 1.5 * bad(high) && low.shots > 0, betterPerShot: pps(high) >= pps(low) + 0.1 };
};
T.securityTests = (secs = 30) => {
  const weak = JSON.parse(JSON.stringify(PROF_REG.byId.baseline)); weak.id = 'weak-handler';
  for (const [id, d] of Object.entries(SCHEMA_DT)) if (d.kind === 'rating' && (d.group === 'handling' || d.group === 'moves')) weak.attrs[id] = 15;
  PROF_REG.byId[weak.id] = weak;
  const go = (prof, shadow) => {
    let r;
    const ol = T.spawnOpp;
    if (shadow) {
      // (the defender: in the handler's jersey, 2.6 ft in front, wherever they go; hands down - no reaching)
      T.__shadow = true;
    }
    const plans = []; let last = null;
    r = T.handleStress({ secs, seed: 3, prof, shadow, probe: (pl) => { const pp = pl.move?.plan; if (pp && pp !== last && pp.err) { last = pp; plans.push(pp); } } });
    T.__shadow = false; void ol;
    const mean = (f) => plans.length ? +(plans.reduce((a, x) => a + f(x), 0) / plans.length).toFixed(3) : 0;
    return { perMin: r.perMin, lost: r.lost, moves: plans.length, press: mean((x) => x.press || 0), q: mean((x) => x.q), astray: mean((x) => Math.hypot(x.err.x, x.err.y)) };
  };
  const out = { weakAlone: go('weak-handler', false), weakPressed: go('weak-handler', true), baseAlone: go('baseline', false), basePressed: go('baseline', true) };
  // (what changed: a weak handler's moves go further astray with a defender on him; a handler at 45+ never
  // feels the pressure term at all - lost balls are reported, but a minute of them is too noisy to judge)
  out.weakLosesUnderPressure = out.weakPressed.press > 0.3 && out.weakPressed.astray >= 1.6 * out.weakAlone.astray;
  out.ordinaryStaysSafe = out.basePressed.press === 0 && out.baseAlone.press === 0;
  return out;
};
// win probability to `to` (win by 1), make-it-take-it: a make keeps the ball. pA / pB: chance a
// possession scores; a2 / b2: share of makes worth 2 (beyond the arc). A has the first ball.
T.winProb = (pA, a2, pB, b2, to = 11) => {
  const memo = new Map();
  const f = (x, y, ball) => {
    if (x >= to) return 1; if (y >= to) return 0;
    const k = x * 1000 + y * 2 + ball; if (memo.has(k)) return memo.get(k);
    let v;
    if (ball === 0) v = pA * ((1 - a2) * f(x + 1, y, 0) + a2 * f(x + 2, y, 0)) + (1 - pA) * f(x, y, 1);
    else v = pB * ((1 - b2) * f(x, y + 1, 1) + b2 * f(x, y + 2, 1)) + (1 - pB) * f(x, y, 0);
    memo.set(k, v); return v;
  };
  // (both miss forever: the chain only moves on scores - solve the miss loop: alternating misses repeat)
  const g = (x, y, ball) => f(x, y, ball);
  const loopSafe = (pA, pB) => pA + pB > 1e-4;
  if (!loopSafe(pA, pB)) return 0.5;
  // iterative value iteration over the finite grid (handles the ball going back and forth on misses)
  const N = to + 2, V = [new Float64Array(N * N), new Float64Array(N * N)];
  for (let it = 0; it < 400; it++) for (let x = to - 1; x >= 0; x--) for (let y = to - 1; y >= 0; y--) {
    const val = (xx, yy, b) => (xx >= to ? 1 : yy >= to ? 0 : V[b][xx * N + yy]);
    V[0][x * N + y] = pA * ((1 - a2) * val(x + 1, y, 0) + a2 * val(x + 2, y, 0)) + (1 - pA) * val(x, y, 1);
    V[1][x * N + y] = pB * ((1 - b2) * val(x, y + 1, 1) + b2 * val(x, y + 2, 1)) + (1 - pB) * val(x, y, 0);
  }
  void g;
  return V[0][0] * 0.5 + V[1][0] * 0.5;           // (who gets the ball first: a coin)
};
T.tierGames = (pairs = [['nba', 'd1'], ['d1', 'varsityStarter'], ['topAreaProspect', 'rec'], ['you', 'casual'], ['varsityStarter', 'varsityRole'], ['streetballer', 'd2']], secs = 150) => {
  const out = {};
  for (const [a, b] of pairs) {
    const A = T.tierRep(a), B = T.tierRep(b);
    T.aiGame.start(A.id, B.id);
    const m = T.aiGame.m, poss = { human: 0, ai: 0 }, made = { human: [0, 0], ai: [0, 0] };
    // (a possession: every time play goes live - after a check, a clear, or an offensive board keeps it)
    let wasLive = false, lastOff = null, last = { ...m.score };
    for (let t = 0; t < secs; t += 0.25) {
      T.aiGame.run(0.25);
      const off = m.poss.off === window.player ? 'human' : m.poss.off ? 'ai' : null, live = m.poss.state === 'live';
      if (live && off && (!wasLive || off !== lastOff)) poss[off]++;
      wasLive = live; lastOff = off;
      for (const side of ['human', 'ai']) { const d = m.score[side] - last[side]; if (d > 0) made[side][d >= 2 ? 1 : 0]++; }
      last = { ...m.score };
      if (m.phase === 'over') { m.score.human = 0; m.score.ai = 0; last = { human: 0, ai: 0 }; m.poss.set('check', m.poss.off, 'next game'); }
    }
    T.aiGame.stop();
    const pA = (made.human[0] + made.human[1]) / Math.max(1, poss.human), pB = (made.ai[0] + made.ai[1]) / Math.max(1, poss.ai);
    const a2 = made.human[1] / Math.max(1, made.human[0] + made.human[1]), b2 = made.ai[1] / Math.max(1, made.ai[0] + made.ai[1]);
    out[`${a} vs ${b}`] = { poss, made, pA: +pA.toFixed(2), pB: +pB.toFixed(2), win: +T.winProb(Math.min(0.97, pA), a2, Math.min(0.97, pB), b2).toFixed(2), ovr: [A.ovr, B.ovr] };
  }
  return out;
};
// T.iqDecisions(n): the AI's real offense brain (ai/offense/attack.js) in staged looks - a hand in the
// face from 16 ft, an open shot 3 ft past its range, an open 15-footer - n tries each, by offIQ.
// Deterministic and fast; 60 must decide exactly like an athlete without the rating at all.
import { attack as tAttack } from './ai/offense/attack.js';
T.iqDecisions = (n = 200) => {
  const p = window.player, hoop = G().hoops[0];
  const looks = { contested16: { D: 16, gap: 3.7 }, openPastRange: { D: null, gap: 9 }, open15: { D: 15, gap: 9 } };
  const run = (offIQ) => {
    const prof = JSON.parse(JSON.stringify(PROF_REG.byId.baseline)); prof.id = 'iqd-' + offIQ;
    if (offIQ != null) prof.attrs = { ...prof.attrs, offIQ };
    p.setProfile(prof);
    const rng = mulberry32(77), out = {}, trail = [];
    for (const [k, L] of Object.entries(looks)) {
      const D = L.D ?? p.d.shot.range + 3;
      T.reset(hoop.x + hoop.dir * D, hoop.y, Math.atan2(0, -hoop.dir), true);
      const u = { x: -hoop.dir, y: 0 };
      const s = { pos: { x: p.pos.x - u.x * L.gap, y: p.pos.y }, vel: { x: 0, y: 0 }, grounded: true, z: 0, down: false };
      let shots = 0;
      for (let i = 0; i < n; i++) {
        const ai = { off: { t: 2, intend: null, planT: 0, moveT: 1.9, fakeT: -9, probe: 1 }, info: {}, mem: { myFake() {}, fakeWorks: () => 0.5 }, rng, lopsided: 0 };
        const o = tAttack(ai, p, { hoop }, s, 1 / 30);
        const shot = (o.moves || []).includes('shot'); if (shot) shots++; trail.push(shot ? 1 : 0);
      }
      out[k] = +(shots / n).toFixed(2);
    }
    return { out, trail: trail.join('') };
  };
  const unset = run(null), sixty = run(60), low = run(20), high = run(85);
  T.useProfile('baseline');
  return { low: low.out, sixty: sixty.out, high: high.out, parity: unset.trail === sixty.trail,
    // (per decision - the brain decides 30 times a second, so 15% means it fires almost at once)
    lowTakesContested: low.out.contested16 >= 0.15 && high.out.contested16 <= 0.02, lowShootsPastRange: low.out.openPastRange >= high.out.openPastRange + 0.15, everyoneTakesOpen: Math.min(low.out.open15, sixty.out.open15, high.out.open15) >= 0.9 };
};
PARTS.tiers = () => {
  const iq = T.iqDecisions(150), sec = T.securityTests(20), bat = T.tierBattery(['beginner', 'rec', 'd1', 'nba'], 40);
  return { iqParity: iq.parity, iqTakesContested: iq.lowTakesContested, iqPastRange: iq.lowShootsPastRange, iqOpenLooks: iq.everyoneTakesOpen, weakLosesUnderPressure: sec.weakLosesUnderPressure, ordinaryStaysSafe: sec.ordinaryStaysSafe,
    shootingOrdered: bat.beginner.open3[1] <= bat.rec.open3[1] && bat.rec.open3[1] <= bat.d1.open3[1] && bat.d1.open3[1] <= bat.nba.open3[1] + 5,
    beginnerNoDunk: !bat.beginner.dunk, d1Dunks: bat.d1.dunk && bat.nba.dunk };
};

// ---------------------------------------------------------------- the persistent area (population stage 4)
// T.areaTests(seed)   schools and rosters, the board, schedules, picks, memory, save / load / reset
//                     (an in-memory store: never touches your saved neighborhood)
import { areaReport } from './population/area-report.js';
T.areaTests = (seed = 4242) => areaReport(seed);
PARTS.area = () => Object.fromEntries(Object.entries(areaReport(4242).checks).map(([k, c]) => [k, c.ok]));

// ---------------------------------------------------------------- other people on the court (population stage 5)
// T.bystanderTests(secs): a real AI-vs-AI game while three people shoot around at the other hoop with
// their own balls (a `scene` of their own) and one stands at the sideline. Nothing of theirs may leak into the
// game: no double holds, no possession / catch / score involving them, the AI never picks up their ball,
// the game keeps moving. And without them the bookkeeping is the identity (players === athletes).
T.bystanderTests = (secs = 40) => {
  const out = {};
  // (identity: no bystanders)
  T.aiGame.start('baseline', 'baseline');
  { const m = T.aiGame.m; let same = true; for (let i = 0; i < 120; i++) { T.aiGame.run(1 / 60); const a = G().world.athletes, pl = m.players; if (pl.length !== a.length || pl.some((x, j) => x !== a[j])) same = false; } out.identity = same; }
  T.aiGame.stop();
  T.aiGame.start('baseline', 'baseline');
  const m = T.aiGame.m, w = G().world, hoop = G().hoops.find((h) => h !== m.hoop) || G().hoops[1];
  const scene = { kind: 'shootAround', hoop, id: 'test' }, vis = [];
  const script = (v) => (t, a) => {
    const st = (a.__sa ||= { lastShot: -9, t: 0 }); st.t = t;
    if (a.ball) {
      const dx = hoop.x - a.pos.x, dy = hoop.y - a.pos.y, D = Math.hypot(dx, dy);
      if (D > 17 || D < 9) { const tx = hoop.x - hoop.dir * 13 + (v - 1) * 2, ty = hoop.y + (v - 1) * 7; const ex = tx - a.pos.x, ey = ty - a.pos.y, l = Math.hypot(ex, ey) || 1; return { dir: { x: ex / l, y: ey / l } }; }
      if (t - st.lastShot > 2.4) { st.lastShot = t; return { dir: { x: 0, y: 0 }, moves: ['shot'], shootHeld: false, faceAt: Math.atan2(dy, dx) }; }
      return { dir: { x: 0, y: 0 }, faceAt: Math.atan2(dy, dx) };
    }
    const b = w.balls.find((x) => x.scene === scene && !x.heldBy) || null;
    if (!b) return { dir: { x: 0, y: 0 } };
    const ex = b.x - a.pos.x, ey = b.y - a.pos.y, l = Math.hypot(ex, ey) || 1;
    return { dir: { x: ex / l, y: ey / l }, sprint: l > 6 };
  };
  for (let i = 0; i < 3; i++) {
    const x = hoop.x - hoop.dir * (12 + i * 2), y = hoop.y + (i - 1) * 7;
    const v = makeAthlete(w, { name: 'Shooter ' + i, x, y, facing: Math.atan2(hoop.y - y, hoop.x - x), seed: 301 + i, profile: profileClone(PROFILES.byId.baseline), hoops: G().hoops, env: m.env, surfaceAt: window.player.surfaceAt, ctrl: new ScriptedController(script(i)) });
    v.scene = scene; v.visitor = true;
    v.ball = new Ball(v.pos.x, v.pos.y); Object.assign(v.ball, { z: 3, scene }); v.dr.phase = 'hand';
    vis.push(v);
  }
  { const v = makeAthlete(w, { name: 'Waiting', x: 140, y: 120, facing: -Math.PI / 2, seed: 311, profile: profileClone(PROFILES.byId.baseline), hoops: G().hoops, env: m.env, surfaceAt: window.player.surfaceAt, ctrl: new ScriptedController(() => ({ dir: { x: 0, y: 0 } })) }); v.scene = scene; v.visitor = true; vis.push(v); }
  const push = w.events.push, leaks = { possession: 0, catch: 0, judgedScore: 0 }, vShots = { n: 0, made: 0 }, scoreBy = { you: 0, ai: 0 };
  let partMade = { you: 0, ai: 0 };
  w.events.push = function (...e) {
    for (const x of e) {
      if (x.k === 'possession' && vis.includes(x.off)) leaks.possession++;
      if (x.k === 'catch' && m.isIn(x.p) && x.from?.scene) leaks.catch++;
      if (x.k === 'catch' && vis.includes(x.p) && !x.from?.scene) leaks.catch++;
      if (x.k === 'judged' && vis.includes(x.by)) { vShots.n++; if (x.made) vShots.made++; }
      if (x.k === 'judged' && m.isIn(x.by) && x.made) partMade[x.by.isPlayer ? 'you' : 'ai']++;
    }
    return push.apply(this, e);
  };
  let doubleHold = 0;
  const s0 = { ...m.score };
  try { for (let t = 0; t < secs; t += 1) { T.aiGame.run(1); doubleHold = Math.max(doubleHold, m.poss.doubleHold); } } finally { w.events.push = push; }
  const rep = T.aiGame.report();
  for (const v of vis) w.remove(v);
  for (let i = w.balls.length - 1; i >= 0; i--) if (w.balls[i].scene === scene) w.balls.splice(i, 1);
  T.aiGame.stop();
  Object.assign(out, { doubleHold, leaks, visitorShots: vShots, possessions: rep.possessions, stuck: rep.stuck.length, score: rep.score,
    noLeaks: doubleHold === 0 && leaks.possession === 0 && leaks.catch === 0, theyShot: vShots.n >= 3, gameMoves: rep.possessions >= 2 && rep.stuck.length === 0 });
  return out;
};
PARTS.bystanders = () => { const r = T.bystanderTests(40); return { identity: r.identity, noLeaks: r.noLeaks, theyShot: r.theyShot, gameMoves: r.gameMoves }; };

// ---------------------------------------------------------------- the encounter model (population stage 6)
// T.encounterSim(setting, days)   who comes to the court, when, with whom, what they want (the same
//                                 model as `node tools/encounter-sim.mjs`)
import { simulate as encSimulate, encounterChecks } from './population/encounter-report.js';
T.encounterSim = (setting = 'beach', days = 60) => { const R = encSimulate({ setting, days }); return { ...R, checks: encounterChecks(R) }; };
PARTS.encounters = () => { const out = {}; for (const s of ['beach', 'neighborhood', 'famous']) { const R = encSimulate({ setting: s, days: 60 }); out[s] = encounterChecks(R); } return out; };

// ---------------------------------------------------------------- people at the court (population stage 7)
// T.encounterLive(secs): the encounter model in the real game, the freeze lifted for a while - people
// arrive and walk in; a challenger (started near the court, to skip the walk in) comes over and asks;
// Enter plays him (he becomes an athlete exactly where he stood); the game runs; afterwards he's a person
// again. No errors, the head count stays capped. (Clears everyone it brought when it's done.)
import { when as calWhenT } from './population/calendar.js';
// (the live court tests run real frames: the weather moves on its own - a shower sends everybody at the
// court to shelter, as it should - so they pin clear skies and put the weather back afterwards)
const clearSkies = () => { const wx = { ...window.weather }; Object.assign(window.weather, { kind: 'clear', rain: 0, cover: 0.1, wet: 0, timer: 1e9 }); return () => Object.assign(window.weather, wx); };
T.encounterLive = (secs = 90) => {
  const E = G().embody, sky = window.sky, was = window.__testFreeze, R = { errors: '' }, skies = clearSkies();
  T.clearOpp(); window.__testFreeze = false; E.clear(); sky.hour = 17.6;
  E.noRuns = true;          // (two shooting at one hoop would start a game of their own mid-test - embody.runFromShooters; courtFlow covers it)
  const people = G().people, player = window.player, errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  try {
    const step = (s) => { for (let i = 0; i < Math.round(s * 2); i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); } };
    // a challenger, near the court
    const W = calWhenT(sky.day, sky.hour); let g = null;
    for (let i = 0; i < 600 && !g; i++) { const e = E.enc.arrive(W, { youThere: true }); if (e && e.visits[0].intent === 'challenge' && e.visits.length === 1) g = e; else if (e) for (const v of e.visits) E.enc.court.remove(v.id); }
    R.challenger = !!g;
    if (g) {
      E.spawnGroup(g, { player, match: null });
      const npc = E.npcs.get(g.visits[0].id);
      npc.rig.pos.x = player.pos.x + 10; npc.rig.pos.y = player.pos.y + 9; npc.state = 'walk'; npc.path = null;   // (the walk in is over: next errand is to come over)
      // (they put their things down first - social stage 4: a walk to the bench and back, ~20-30 s - then come over)
      let t = 0; while (t < 70 && !E.invite) { step(0.5); t += 0.5; }
      R.asked = !!E.invite; R.askedAfter = t;
      if (E.invite) {
        const at = { x: E.invite.npc.rig.pos.x, y: E.invite.npc.rig.pos.y };
        window.toggleMatch();
        const m = G().match;
        R.promoted = !!m && !!m.opponent.person && Math.hypot(m.opponent.pos.x - at.x, m.opponent.pos.y - at.y) < 0.5;
        step(12);
        R.played = !!m && m.players.length === 2 && ['live', 'check', 'clear', 'dead', 'shot', 'loose', 'rebound'].includes(m.phase);
        const name = m.opponent.name;
        window.toggleMatch();
        // (your game with them is over and they're somebody again - a person, or already in a game of their own:
        // a sore loser or two waiting for next can start one the moment you walk off)
        const mine = G().match && G().match.isIn(player);
        R.demoted = !mine && (people.some((n) => n.embodied && n.person?.profile?.name === name) || G().world.athletes.some((x) => x !== player && x.name === name));
      }
    }
    // the rest: people come and go on their own
    step(secs);
    R.arrivals = E.enc.events.filter((e) => e.k === 'arrive').length;
    R.present = people.filter((n) => n.embodied).length;
    R.capOk = R.present <= 30;
    R.frameMs = +window.frameMs.toFixed(2);
  } finally {
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
    if (G().match) window.toggleMatch();
    E.clear(); E.noRuns = false; window.__testFreeze = was; skies();
  }
  R.ok = !R.errors && R.challenger && R.asked && R.promoted && R.played && R.demoted && R.capOk;
  return R;
};
PARTS.encounterLive = () => { const r = T.encounterLive(60); return { noErrors: !r.errors, asked: !!r.asked, promoted: !!r.promoted, played: !!r.played, demoted: !!r.demoted, capOk: !!r.capOk }; };

// ---------------------------------------------------------------- shooting around (population stage 8)
// T.shootAroundTests(secs): four people who came to shoot around (one of them a kid) step on at the free
// hoop as athletes with their own balls - they shoot, chase their rebounds, stay at their hoop, never touch
// your ball; better shooters make more. T.perfTest(): frame time with 0 and with 4 of them.
import { lookFor as lookForT, bodyFor as bodyForT } from './looks.js';
import { makePerson as mkPersonT, makeCompanion as mkKidT } from './population/person.js';
import { spawnPerson as spawnPersonT } from './people.js';
const tSpawnShooter = (E, person, role = 'player', i = 0) => {
  const npc = spawnPersonT(role === 'kid' ? 'kid' : 'hooper', null, null, { at: { x: 150 - i * 3, y: 100 + i * 3 }, look: lookForT(person, role), stats: bodyForT(person), person, visit: { id: 'test-' + i, intent: 'shootAround', since: 0, until: 999 } });
  npc.embodied = true; npc.role = role; npc.person = person; npc.visit = { id: 'test-' + i, intent: 'shootAround', since: 0, until: 999 };
  E.npcs.set(npc.visit.id, npc);
  return E.promoteShooter(npc, G().hoops[1]);
};
T.shootAroundTests = (secs = 40) => {
  const E = G().embody, w = G().world, was = window.__testFreeze, R = {}, skies = clearSkies();
  T.clearOpp(); E.clear(); window.__testFreeze = false;
  T.reset(90, 91, 0, true);
  window.__testFreeze = false;
  const errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  const shooters = [mkPersonT(5101, { constraints: { pathway: 'd1', sex: 'm', age: 21 } }), mkPersonT(5102, { constraints: { pathway: 'beginner', sex: 'm', age: 24 } }), mkPersonT(5103, { constraints: { pathway: 'rec', sex: 'f', age: 30 } })];
  const ath = shooters.map((p, i) => tSpawnShooter(E, p, 'player', i));
  const kid = mkKidT(77); kid.shootsAround = true; ath.push(tSpawnShooter(E, kid, 'kid', 3));
  const stats = new Map(ath.map((a) => [a, { shots: 0, made: 0 }]));
  const push = w.events.push, stepWas = E.enc.step; let touchedYours = 0, leftHoop = 0;
  w.events.push = function (...e) { for (const x of e) { if (x.k === 'judged' && stats.has(x.by)) { stats.get(x.by).shots++; if (x.made) stats.get(x.by).made++; } if (x.k === 'catch' && stats.has(x.p) && !x.from?.scene) touchedYours++; } return push.apply(this, e); };
  try {
    // (nobody else arrives meanwhile: a visitor game starting at their hoop - social stage 7 - sends them off it, as it should;
    // and they don't start one themselves - two shooting at one hoop run one after a while, embody.runFromShooters)
    E.enc.step = () => []; E.noRuns = true;
    for (let t = 0; t < secs * 2; t++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); for (const a of ath) if (Math.hypot(a.pos.x - a.scene.hoop.x, a.pos.y - a.scene.hoop.y) > 60) leftHoop++; }   // (chasing a long rebound is fine; the other hoop is 83 ft away)
  } finally { w.events.push = push; E.enc.step = stepWas; E.noRuns = false; }
  R.per = ath.map((a) => ({ who: a.name, ...stats.get(a) }));
  R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
  R.shotsTotal = R.per.reduce((s, x) => s + x.shots, 0);
  const d1 = stats.get(ath[0]), beg = stats.get(ath[1]);
  R.betterShooterMakesMore = d1.shots >= 3 && (d1.made / d1.shots) > (beg.made / Math.max(1, beg.shots));
  R.ok = !R.errors && R.shotsTotal >= 8 && touchedYours === 0 && leftHoop === 0;
  R.touchedYours = touchedYours; R.leftHoop = leftHoop;
  E.clear(); window.__testFreeze = was; skies();
  return R;
};
T.perfTest = (frames = 240) => {
  const E = G().embody, was = window.__testFreeze;
  T.clearOpp(); E.clear(); T.reset(90, 91, 0, true); window.__testFreeze = false;
  const time = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(1); } return (performance.now() - t0) / n; };
  time(30); const base = time(frames);
  for (let i = 0; i < 4; i++) tSpawnShooter(E, mkPersonT(5200 + i, { constraints: { pathway: 'rec', sex: 'm', age: 25 } }), 'player', i);
  time(30); const four = time(frames);
  E.clear(); window.__testFreeze = was;
  return { baseMs: +base.toFixed(2), withFourMs: +four.toFixed(2), perAthleteMs: +((four - base) / 4).toFixed(2), ok: (four - base) / 4 <= 1.2 };
};
PARTS.shootAround = () => { const r = T.shootAroundTests(30); return { ok: r.ok, noErrors: !r.errors, theyShoot: r.shotsTotal >= 8, stayAtTheirHoop: r.leftHoop === 0, neverYourBall: r.touchedYours === 0 }; };

// ---------------------------------------------------------------- visitor games (population stage 9)
// T.visitorGameTests(secs): two people waiting for next start a game of their own (you set apart, your
// ball too - their game never touches it); their makes count for them; Enter calls next; when it's over
// the winner stays and plays you. (The test ends their game itself: 11-0, over.)
import { act as actT, nextTask as nextTaskT } from './people.js';
T.visitorGameTests = (secs = 40) => {
  const E = G().embody, w = G().world, was = window.__testFreeze, R = {}, skies = clearSkies();
  T.clearOpp(); E.clear(); T.reset(60, 70, 0, true); window.__testFreeze = false;
  const errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  try {
    const mk = (seed, pw, i) => { const person = mkPersonT(seed, { constraints: { pathway: pw, sex: 'm', age: 26 } }); const npc = spawnPersonT('hooper', null, null, { at: { x: 120 + i * 4, y: 122 }, look: lookForT(person), stats: bodyForT(person), person, visit: { id: 'vg-' + i, intent: 'waitNext', since: 0, until: 999 } }); npc.embodied = true; npc.role = 'player'; npc.person = person; npc.visit = { id: 'vg-' + i, intent: 'waitNext', since: 0, until: 999 }; npc.tasks = [actT('waitNext', 999)]; npc.state = 'walk'; npc.path = []; E.npcs.set(npc.visit.id, npc); return npc; };
    mk(6101, 'compLocal', 0); mk(6102, 'rec', 1);
    let t = 0; while (t < 20 && !G().match) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); t += 0.5; }
    const m = G().match;
    R.started = !!m && m.visitorsOnly; R.startedAfter = t;
    if (R.started) {
      R.youApart = window.player.scene?.kind === 'you' && (!window.player.ball || window.player.ball.scene?.kind === 'you');
      const push = w.events.push; let leak = 0, theirMakes = 0;
      w.events.push = function (...e) { for (const x of e) { if (x.k === 'catch' && x.p === window.player && !x.from?.scene) leak++; if (x.k === 'catch' && m.isIn(x.p) && x.from?.scene) leak++; if (x.k === 'judged' && m.isIn(x.by) && x.made) theirMakes++; } return push.apply(this, e); };
      window.toggleMatch();
      R.youGotNext = E.youNext;
      try { for (let i = 0; i < secs * 2 && G().match === m; i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); } } finally { w.events.push = push; }
      R.scoreCounts = theirMakes === 0 || m.score.human + m.score.ai > 0;
      R.leaks = leak;
      // (speed it up: game point both ways - the next bucket ends it)
      // (the end of their game, forced: 11-0 and over - then winners stay, and you're next)
      if (G().match === m) { m.score.human = 11; m.score.ai = 0; m.poss.set('over', m.poss.off, 'game'); for (let i = 0; i < 40 && G().match === m; i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); } }
      const m2 = G().match;
      R.youPlayWinner = !!m2 && m2 !== m && m2.isIn(window.player) && !!m2.opponent.person && window.player.scene == null;
      if (m2) window.toggleMatch();
    }
  } finally {
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
    if (G().match) G().stopMatch();
    E.clear(); window.player.scene = null; window.__testFreeze = was; skies();
  }
  R.ok = !R.errors && R.started && R.youApart && R.youGotNext && R.leaks === 0 && R.youPlayWinner;
  return R;
};
PARTS.visitorGames = () => { const r = T.visitorGameTests(30); return { ok: !!r.ok, started: !!r.started, youApart: !!r.youApart, noLeaks: r.leaks === 0, youPlayWinner: !!r.youPlayWinner, noErrors: !r.errors }; };

// ---------------------------------------------------------------- crowds and recognition (population stage 10)
// T.crowdTests(): an NBA player shooting around at the free hoop with ordinary people walking nearby - they
// recognise him (point, film, the HUD says who it is), what's on the court pulls watchers (significance),
// and a friend cheers his bucket.
T.crowdTests = (secs = 16) => {
  const E = G().embody, was = window.__testFreeze, people = G().people, R = {}, skies = clearSkies();
  T.clearOpp(); E.clear(); T.reset(80, 91, 0, true); window.__testFreeze = false;
  const errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  try {
    const star = mkPersonT(7301, { constraints: { pathway: 'nba', sex: 'm', age: 27 } });
    const a = tSpawnShooter(E, star, 'player', 0);
    a.visit.groupId = 'G-test'; a.visit.recognized = false;
    // a friend who came with him, and ordinary people walking by close to the court
    const friend = mkPersonT(7302, { constraints: { pathway: 'rec', sex: 'm', age: 27 } });
    const fn = spawnPersonT('hooper', null, null, { at: { x: a.pos.x - 6, y: a.pos.y + 14 }, look: lookForT(friend), stats: bodyForT(friend), person: friend, visit: { id: 'friend', groupId: 'G-test', intent: 'watch', since: 0, until: 999 } });
    fn.embodied = true; fn.role = 'player'; fn.person = friend; fn.visit = { id: 'friend', groupId: 'G-test', intent: 'watch', since: 0, until: 999 }; fn.tasks = [actT('watchGame', 999)]; fn.state = 'walk'; fn.path = []; E.npcs.set('friend', fn);
    const walkers = [];
    for (let i = 0; i < 6; i++) { const n = spawnPersonT('walker', null, null, { at: { x: a.pos.x - 10 + i * 4, y: 126 } }); n.traits.fan = 0.9; n.tasks = [actT('look', 999)]; n.state = 'walk'; n.path = []; walkers.push(n); }
    R.significance = +E.significance({ match: null }).toFixed(2);
    let recog = 0;
    for (let t = 0; t < secs * 2; t++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); recog = Math.max(recog, walkers.filter((n) => n.react && (n.react.kind === 'film' || n.react.kind === 'point')).length); }
    R.recognisedBy = recog; R.flagged = !!a.visit.recognized;
    E.cheerFor(a);
    R.friendCheers = fn.react?.kind === 'cheer';
    for (const n of walkers) { const i = people.indexOf(n); if (i >= 0) people.splice(i, 1); }
  } finally {
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
    E.clear(); window.__testFreeze = was; skies();
  }
  R.ok = !R.errors && R.recognisedBy >= 1 && R.flagged && R.significance >= 1 && R.friendCheers;
  return R;
};
PARTS.crowd = () => { const r = T.crowdTests(16); return { ok: !!r.ok, recognised: r.recognisedBy >= 1 && !!r.flagged, significance: r.significance >= 1, friendCheers: !!r.friendCheers, noErrors: !r.errors }; };

// ---------------------------------------------------------------- benches (social stage 2)
// T.benchTests(): the seats on the benches. Nobody picks a seat with someone's things on it (spot.stuff),
// even one they planned to sit on; a seat taken while they walked over is swapped for another; strangers
// leave a seat between them (on a bench and along a tier of the stands) while friends sit side by side;
// and a pixel probe: a seated person's head and torso are not covered by their own seat (the courtside
// team bench, a promenade bench, a bench seen side-on - its north seat and its middle one - and the
// stands, a middle tier and the top one). The probe draws the person alone, then the person with the
// seat sorted the way the game sorts them, and counts how many upper-body pixels survive; it also proves
// it would catch the old bug (the whole bench, or the whole stands, drawn after its sitter).
import { freeSpot as freeSpotT, people as peopleT, go as goT, lieDown as lieDownT, getUp as getUpT } from './people.js';
import { BENCHES as BENCHES_T, SPOTS as SPOTS_T, STANDS as STANDS_T } from './world.js';
import { structureDrawables as structDrawT } from './structures.js';
import { drawPlayer as drawPlayerT } from './draw-player.js';
T.benchTests = () => {
  const R = { errors: '' }, park = BENCHES_T.filter((b) => b.kind === 'park'), team = BENCHES_T.filter((b) => b.kind === 'team');
  const all = BENCHES_T.flatMap((b) => b.spots), stands = SPOTS_T.filter((s) => s.kind === 'stand'), made = [];
  const saved = [...all, ...stands].map((s) => [s, s.taken, s.stuff]);
  const errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  const mk = (at, kind = 'walker') => { const n = spawnPersonT(kind, null, null, { at: { x: at.x, y: at.y } }); n.tasks = []; n.state = 'walk'; n.path = []; made.push(n); return n; };
  const sit = (s) => { const n = mk(s); n.spot = s; s.taken = n; n.tasks = [actT('watch', 9999, { spot: s })]; nextTaskT(n); n.rig.pos.x = s.x; n.rig.pos.y = s.y; n.rig.facing = s.a; return n; };
  try {
    for (const s of [...all, ...stands]) { s.taken = null; s.stuff = null; }
    // 1) things on every other seat: 200 searches from round the park never pick one of those seats
    for (const s of all) if (s.slot % 2 === 0) s.stuff = { kind: 'bag', test: true };
    const rr = mulberry32(77);
    let bad = 0, found = 0;
    for (let k = 0; k < 200; k++) { const s = freeSpotT(['bench'], { x: 10 + rr() * 200, y: 50 + rr() * 90 }, 60); if (s) { found++; if (s.stuff) bad++; } }
    R.searched = found; R.picked = bad;
    // ... nor does someone who planned to sit there and finds a bag on it when they set off
    const bagged = park[1].spots[0], walker = mk({ x: bagged.x + 5, y: bagged.y });
    walker.tasks = [goT({ spot: bagged }), actT('sit', 999, { spot: bagged })]; nextTaskT(walker);
    R.liveAvoidsStuff = !!walker.spot && walker.spot !== bagged && !walker.spot.stuff;
    // ... and a seat someone else took meanwhile is swapped for another
    for (const s of all) s.stuff = null;
    const took = park[2].spots[1], first = sit(took), late = mk({ x: took.x + 5, y: took.y });
    late.tasks = [goT({ spot: took }), actT('sit', 999, { spot: took })]; nextTaskT(late);
    R.takenRepick = took.taken === first && !!late.spot && late.spot !== took;
    for (const n of [walker, late]) { if (n.spot?.taken === n) n.spot.taken = null; n.spot = null; }
    took.taken = null;
    // 2) strangers spread out, friends sit together
    const B = park[3], T4 = team[0];
    const a = sit(B.spots[0]), b = mk(B.spots[1]);
    const sB = freeSpotT(['bench'], B.spots[1], 4, undefined, b);
    const c = sit(T4.spots[0]), d = mk(T4.spots[1]);
    const sT = freeSpotT(['bench'], T4.spots[1], 4, undefined, d);
    const tier = stands.filter((s) => s.tier === 0), st0 = sit(tier[5]), st1 = mk(tier[6]);
    const sS = freeSpotT(['stand'], tier[6], 5, (q) => q.tier === 0, st1);   // (along the row; the tier above is free too)
    R.strangersSpread = sB === B.spots[2] && sT === T4.spots[2] && sS === tier[7];
    st0.spot.taken = null; st0.spot = null; st0.state = 'walk'; st0.rig.pos.x += 300;
    const pal = mk(B.spots[2]); a.group = pal.group = { members: [a, pal], leader: a };
    const sF = freeSpotT(['bench'], B.spots[2], 4, undefined, pal);
    const mate = mk(T4.spots[3]); c.visit = { groupId: 'G-bench' }; mate.visit = { groupId: 'G-bench' };
    const sM = freeSpotT(['bench'], T4.spots[3], 4, undefined, mate);
    R.friendsTogether = sF === B.spots[1] && sM === T4.spots[1];
    for (const n of [a, c]) { n.spot.taken = null; n.spot = null; n.state = 'walk'; n.rig.pos.x += 300; }
    // 3) the pixel probe
    const prom = park.find((p) => Math.sin(p.a) > 0.5), side = park.find((p) => Math.abs(Math.cos(p.a)) > 0.5);
    // (and the stands: someone on a middle tier and someone on the top one)
    const stand = (k) => stands.filter((s) => s.tier === k)[4];
    const cases = { team: [T4, T4.spots[1]], prom: [prom, prom.spots[1]], sideNorth: [side, side.spots[0]], sideMiddle: [side, side.spots[1]], standsTier1: ['stands', stand(1)], standsTop: ['stands', stand(STANDS_T.tiers - 1)] };
    const sitters = Object.fromEntries(Object.entries(cases).map(([k, [, s]]) => [k, sit(s)]));
    for (const n of Object.values(sitters)) if (n.spot.kind === 'stand') n.inStands = true;
    window.__step(45);
    // (person n on seat bn - a bench, or 'stands': of their pixels (upper: only above the hips), how many
    // survive the seat drawn the way the game sorts it, and how many survive it drawn after them)
    const probe = (n, bn, upper) => {
      const at = bn === 'stands' ? n.rig.pos : bn;
      const ox = Math.round(at.x * 8) - 64, oy = Math.round(at.y * 8) - 64, cv = document.createElement('canvas'); cv.width = 128; cv.height = 112;
      const g = cv.getContext('2d', { willReadFrequently: true }), cam = { x: ox, y: oy, fx: 0, fy: 0 };
      const parts = structDrawT({ x0: at.x - 8, x1: at.x + 8, y0: at.y - 8, y1: at.y + 8 }, 0).filter((dd) => (bn === 'stands' ? dd.stands : dd.bench === bn));
      const render = (order) => {
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
        for (const it of order) { if (it.rig) { g.setTransform(1, 0, 0, 1, 0, 0); drawPlayerT(g, it.rig, cam, false); } else { g.setTransform(1, 0, 0, 1, -ox, -oy); it.draw(g); } }
        g.setTransform(1, 0, 0, 1, 0, 0); return g.getImageData(0, 0, cv.width, cv.height).data;
      };
      const me = { y: n.rig.pos.y, rig: n.rig };
      const alone = render([me]), sorted = render([...parts, me].sort((p, q) => p.y - q.y)), oldWay = render([me, ...parts]);
      const hipY = upper ? Math.round((n.rig.J.hipC.y - n.rig.J.hipC.z * 0.42) * 8 - oy) : cv.height;
      let px = 0, kept = 0, keptOld = 0;
      for (let y = 0; y < Math.min(hipY, cv.height); y++) for (let x = 0; x < cv.width; x++) {
        const o = (y * cv.width + x) * 4;
        if (alone[o + 3] < 255) continue;              // (their own solid pixels: the soft shadow under them blends with whatever is below)
        px++;
        const same = (arr) => arr[o] === alone[o] && arr[o + 1] === alone[o + 1] && arr[o + 2] === alone[o + 2] && arr[o + 3] === alone[o + 3];
        if (same(sorted)) kept++; if (same(oldWay)) keptOld++;
      }
      return { px, shown: px ? +(kept / px).toFixed(3) : 0, oldWay: px ? +(keptOld / px).toFixed(3) : 0 };
    };
    R.probe = {};
    for (const [k, [bn]] of Object.entries(cases)) R.probe[k] = probe(sitters[k], bn, true);
    R.oldBugCaught = R.probe.team.oldWay < 0.9 && R.probe.prom.oldWay < 0.9 && R.probe.standsTier1.oldWay < 0.9;
    R.sitterShows = Object.values(R.probe).every((p) => p.px > 40 && p.shown >= 0.97);
    // 4) lying down: across a whole bench, two seats along a tier - nobody can sit on them, they lie flat,
    // they show over the seat (all of them, not just the upper body), and getting up frees the seats
    for (const n of Object.values(sitters)) { if (n.spot?.taken === n) n.spot.taken = null; n.spot = null; n.state = 'walk'; n.rig.pos.x += 300; }
    const liers = { prom: [prom, prom.spots[1]], side: [side, side.spots[1]], team: [team[1], team[1].spots[2]], stands: ['stands', stands.filter((s) => s.tier === 2)[6]] };
    const ln = Object.fromEntries(Object.entries(liers).map(([k, [, s]]) => [k, sit(s)]));
    for (const n of Object.values(ln)) if (n.spot.kind === 'stand') n.inStands = true;
    window.__step(20);
    R.lieDown = Object.values(ln).map((n) => lieDownT(n)).every(Boolean);
    const covered = Object.values(ln).flatMap((n) => (n.lie ? n.lie.cover : []));
    R.lieClaims = R.lieDown && ln.prom.lie.cover.length === 3 && ln.team.lie.cover.length === 4 && ln.stands.lie.cover.length === 2 && covered.every((q) => q.taken?.lie?.cover.includes(q));
    let onLier = 0;
    for (let k = 0; k < 200; k++) { const s = freeSpotT(['bench', 'stand'], { x: 10 + rr() * 200, y: 50 + rr() * 90 }, 60); if (s && covered.includes(s)) onLier++; }
    const late2 = mk({ x: prom.spots[0].x + 6, y: prom.spots[0].y });
    late2.tasks = [goT({ spot: prom.spots[0] }), actT('sit', 999, { spot: prom.spots[0] })]; nextTaskT(late2);
    R.nobodySitsOnLier = onLier === 0 && !covered.includes(late2.spot) && prom.spots[0].taken === ln.prom;
    if (late2.spot?.taken === late2) late2.spot.taken = null;
    late2.spot = null;
    window.__step(150);
    R.liesFlat = Object.values(ln).every((n) => { const J = n.rig.J; return Math.hypot(J.head.x - J.hipC.x, J.head.y - J.hipC.y) > 1.5 * (n.rig.d.kH || 1) && J.head.z - J.hipC.z < 1.0; });
    R.lyingProbe = {};
    for (const [k, [bn]] of Object.entries(liers)) R.lyingProbe[k] = probe(ln[k], bn, false);
    R.lierShows = Object.values(R.lyingProbe).every((p) => p.px > 60 && p.shown >= 0.97);
    for (const n of Object.values(ln)) getUpT(n);
    R.getUpFrees = covered.every((q) => !q.taken || Object.values(ln).some((n) => n.spot === q && q.taken === n)) && BENCHES_T.every((b) => !b.lier);
  } catch (e) { R.errors = String(e?.stack || e).slice(0, 300); } finally {
    for (const n of made) { getUpT(n); if (n.spot?.taken === n) n.spot.taken = null; const i = peopleT.indexOf(n); if (i >= 0) peopleT.splice(i, 1); }
    for (const [s, tk, st] of saved) { s.taken = tk; s.stuff = st; }
    if (!R.errors && (errEl?.textContent || '') !== err0) R.errors = errEl.textContent.slice(0, 200);
  }
  R.noStuffPicked = R.picked === 0 && R.searched > 50;
  R.ok = !R.errors && R.noStuffPicked && R.liveAvoidsStuff && R.takenRepick && R.strangersSpread && R.friendsTogether && R.sitterShows && R.oldBugCaught
    && R.lieClaims && R.nobodySitsOnLier && R.liesFlat && R.lierShows && R.getUpFrees;
  return R;
};
PARTS.benches = () => {
  const r = T.benchTests();
  return { ok: !!r.ok, noStuffPicked: !!r.noStuffPicked, liveAvoidsStuff: !!r.liveAvoidsStuff, takenRepick: !!r.takenRepick, strangersSpread: !!r.strangersSpread, friendsTogether: !!r.friendsTogether, sitterShows: !!r.sitterShows, probeCatchesOldBug: !!r.oldBugCaught,
    lieClaimsSeats: !!r.lieClaims, nobodySitsOnLier: !!r.nobodySitsOnLier, liesFlat: !!r.liesFlat, lierShows: !!r.lierShows, getUpFreesSeats: !!r.getUpFrees, noErrors: !r.errors };
};

// ---------------------------------------------------------------- paths around things (social stage 3)
// T.navTests(): the grid (navgrid.js) finds a way between 200 seeded pairs of clear spots and no leg of any
// way goes through anything solid; people sent home from mid-court, the beach, a courtside bench, the kiosk
// and the fitness corner all get out, never stuck for 2 seconds on the way.
import { navGrid as navGridT, planPath as planPathT, los as losT, blockedAt as blockedAtT } from './navgrid.js';
import { spawnPerson as spawnPersonNav, nextTask as nextTaskNav, people as peopleNav } from './people.js';
T.navTests = (secs = 150) => {
  const R = {}, errEl = document.getElementById('err'), err0 = errEl?.textContent || '', skies = clearSkies();
  navGridT();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const free = () => { for (;;) { const x = rnd() * 219, y = rnd() * 160; if (!blockedAtT(x, y)) return { x, y }; } };
  let found = 0, bad = 0;
  for (let k = 0; k < 200; k++) {
    const a = free(), b = free(), way = planPathT(a, b);
    if (!way) continue; found++;
    let cur = a; for (const q of way) { if (!losT(cur, q, 0.3)) bad++; cur = q; }
  }
  R.found = found; R.badLegs = bad;
  // people going home from awkward places
  const starts = { midCourt: { x: 113, y: 91 }, beach: { x: 100, y: 153 }, courtsideBench: { x: 86, y: 119 }, kiosk: { x: 26, y: 76 }, fitness: { x: 12, y: 108 } };
  const ws = {};
  try {
    for (const [k, at] of Object.entries(starts)) { const n = spawnPersonNav('walker', null, null, { at }); n.tasks = [{ do: 'leave' }]; nextTaskNav(n); ws[k] = { n, maxStuck: 0, out: false }; }
    for (let s = 0; s < secs * 2; s++) {
      window.__input = { dir: { x: 0, y: 0 } }; window.__step(30);
      for (const w of Object.values(ws)) { if (w.out) continue; if (!peopleNav.includes(w.n)) w.out = true; else w.maxStuck = Math.max(w.maxStuck, w.n.stuck || 0); }
      if (Object.values(ws).every((w) => w.out)) break;
    }
  } finally {
    window.__input = null;
    for (const w of Object.values(ws)) { const i = peopleNav.indexOf(w.n); if (i >= 0) peopleNav.splice(i, 1); }
    skies();
  }
  R.out = Object.fromEntries(Object.entries(ws).map(([k, w]) => [k, w.out]));
  R.stillIn = Object.entries(ws).filter(([, w]) => !w.out).map(([k, w]) => `${k}@${w.n.rig.pos.x.toFixed(0)},${w.n.rig.pos.y.toFixed(0)} ${w.n.state}/${w.n.task?.do || w.n.task?.kind || '-'} pi ${w.n.pi}/${w.n.path?.length || 0}`).join(' ');
  R.maxStuck = +Math.max(...Object.values(ws).map((w) => w.maxStuck)).toFixed(1);
  R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
  R.ok = found === 200 && bad === 0 && Object.values(ws).every((w) => w.out) && R.maxStuck < 2 && !R.errors;
  return R;
};
PARTS.nav = () => { const r = T.navTests(); return { ok: !!r.ok, allFound: r.found === 200, noLegThroughThings: r.badLegs === 0, everyoneGetsOut: Object.values(r.out).every(Boolean), neverStuck2s: r.maxStuck < 2, noErrors: !r.errors }; };

// ---------------------------------------------------------------- people's things (social stage 4)
// T.stuffTests(): people who came to play put their things down (a courtside seat, or the floor by the
// court); nobody sits on them; with no seat free they go on the floor; owners pick them up when they go,
// and nothing's left behind.
import { SPOTS as SPOTS_S } from './world.js';
import { makePerson as makePersonS } from './population/person.js';
T.stuffTests = (secs = 60) => {
  const E = G().embody, R = {}, was = window.__testFreeze, errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  const step = (s) => { for (let i = 0; i < Math.round(s * 2); i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); } };
  const pl = window.player, held = [], ours = new Set(), stepWas = E.enc.step, skies = clearSkies();
  T.clearOpp(); E.clear(); window.__testFreeze = false; E.lastGame = 1e9;
  try {
    E.enc.step = () => [];                              // (nobody else walks in while this runs: only the people it brings)
    pl.pos.x = 100; pl.pos.y = 100;
    const bring = (seed, intent = 'waitNext') => E.bring(makePersonS(seed, { constraints: { pathway: 'compLocal', notable: false, age: 24 } }), { player: pl, match: null }, { intent, near: { x: 100, y: 112 }, alone: true }), track = (e) => { if (e) ours.add(e.visits[0].id); return e; };
    for (const s of [9101, 9102, 9103, 9104]) track(bring(s));
    R.brought = ours.size;
    step(10); for (let k = 0; k < secs && [...ours].some((id) => !E.stashes.get(id)?.down); k++) step(1);
    const st = [...ours].map((id) => E.stashes.get(id)).filter(Boolean);
    R.stashes = st.length; R.allDown = ours.size === 4 && st.length === 4 && st.every((x) => x.down);
    if (!R.allDown) R.why = [...ours].map((id) => { const n = E.npcs.get(id), s = E.stashes.get(id); return `${id}:${s ? (s.down ? 'down' : 'up') : 'none'}:${n ? (G().people.includes(n) ? 'live' : 'gone') + '/' + (n.task?.kind || n.task?.do) : 'no npc'}`; }).join(' ');
    R.seatsWithStuffFree = st.filter((x) => x.spot).every((x) => !x.spot.taken);
    // the benches and stands all taken: the next one goes on the floor
    for (const q of SPOTS_S) if ((q.kind === 'bench' || q.kind === 'stand') && !q.taken && !q.stuff) { q.taken = { fake: true }; held.push(q); }
    const e = track(bring(9105)); for (let k = 0; k < 40 && !(e && E.stashes.get(e.visits[0].id)?.down); k++) step(1);
    const f = e && E.stashes.get(e.visits[0].id);
    R.floorWhenFull = !!f && !!f.floor && f.down;
    if (!R.floorWhenFull) R.whyFloor = !e ? 'not brought' : !f ? 'no stash' : `${f.floor ? 'floor' : 'seat'} down=${f.down}`;
    for (const q of held) q.taken = null; held.length = 0;
    // they go home: back for their things first
    for (const id of ours) E.sendHome(id);
    for (let k = 0; k < 90 && [...ours].some((id) => E.stashes.has(id)); k++) step(1);
    R.pickedUp = ![...ours].some((id) => E.stashes.has(id));
    R.ownersWentHome = ![...E.npcs.values()].some((n) => n.task?.kind === 'pickup');
    E.clear(); R.nothingLeft = E.stashes.size === 0 && !SPOTS_S.some((q) => q.stuff);
  } finally {
    for (const q of held) q.taken = null;
    E.enc.step = stepWas; window.__input = null; E.clear(); E.lastGame = 0; window.__testFreeze = was; skies();
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
  }
  R.ok = R.allDown && R.seatsWithStuffFree && R.floorWhenFull && R.pickedUp && R.nothingLeft && !R.errors;
  return R;
};
PARTS.stuff = () => { const r = T.stuffTests(); return { ok: !!r.ok, allDown: !!r.allDown, nobodyOnStuff: !!r.seatsWithStuffFree, floorWhenFull: !!r.floorWhenFull, pickedUp: !!r.pickedUp, nothingLeft: !!r.nothingLeft, noErrors: !r.errors }; };

// ---------------------------------------------------------------- watchers and asking anybody (social stages 5 + 6)
// T.watchersTests(): somebody's friend cheers their bucket, somebody on their phone misses it, somebody who
// knows you cheers yours. T.askTests(): passers-by say yes at their kind's rate (3000 asks each), a friend
// watching says yes far more than a stranger, the phone makes it less likely, a kid never; and one who says
// yes puts their things down and comes over to play.
import { pedestrianAnswer as pedAnswerT, BASE_YES as BASE_YES_T } from './population/ask.js';
T.watchersTests = () => {
  const E = G().embody, was = window.__testFreeze, people = G().people, R = {}, errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  T.clearOpp(); E.clear(); T.reset(80, 91, 0, true); window.__testFreeze = false;
  try {
    const star = mkPersonT(7401, { constraints: { pathway: 'compLocal', sex: 'm', age: 22 } });
    const a = tSpawnShooter(E, star, 'player', 0); a.visit.groupId = 'G-w';
    const watcher = (seed, id, attn, extra = {}) => {
      const per = mkPersonT(seed, { constraints: { pathway: 'rec', sex: 'm', age: 30 } });
      const v = { id, groupId: extra.groupId || null, intent: 'watch', since: 0, until: 999, leaderId: extra.leaderId ?? null };
      const n = spawnPersonT('hooper', null, null, { at: { x: a.pos.x - 6 + seed % 5, y: a.pos.y + 14 }, look: lookForT(per), stats: bodyForT(per), person: per, visit: v });
      n.embodied = true; n.role = 'player'; n.person = per; n.visit = v; n.attn = attn; n.tasks = [actT('watchGame', 999)]; n.state = 'walk'; n.path = []; E.npcs.set(id, n);
      return n;
    };
    const friend = watcher(7402, 'w-friend', 'engaged', { groupId: 'G-w', leaderId: 'x' });
    const phone = watcher(7403, 'w-phone', 'phone', { groupId: 'G-w', leaderId: 'x' });
    const fan = watcher(7404, 'w-fan', 'engaged');
    if (G().area) G().area.data.memory[fan.person.id] = { met: 2, w: 1, l: 1 };
    for (let i = 0; i < 4; i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); }
    for (const n of [friend, phone, fan]) n.react = null;
    E.onShot({ by: a, cat: 'jump' }, true, window.player);
    R.friendCheers = ['cheer', 'clap'].includes(friend.react?.kind);
    R.phoneIgnores = !phone.react;
    R.fanNotForThem = !fan.react;
    for (const n of [friend, phone, fan]) n.react = null;
    E.onShot({ by: window.player, cat: 'jump' }, true, window.player);
    R.fanCheersYou = ['cheer', 'clap'].includes(fan.react?.kind);
    for (const n of [friend, phone, fan]) n.react = null;
    E.onShot({ by: a, cat: 'dunk' }, true, window.player);
    R.phoneLooksUpForDunk = phone.react?.kind === 'look';
    if (G().area) delete G().area.data.memory[fan.person.id];
  } finally {
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
    E.clear(); window.__testFreeze = was;
  }
  R.ok = R.friendCheers && R.phoneIgnores && R.fanNotForThem && R.fanCheersYou && R.phoneLooksUpForDunk && !R.errors;
  return R;
};
PARTS.watchers = () => { const r = T.watchersTests(); return { ok: !!r.ok, friendCheers: !!r.friendCheers, phoneIgnores: !!r.phoneIgnores, fanCheersYou: !!r.fanCheersYou, phoneLooksUpForDunk: !!r.phoneLooksUpForDunk, noErrors: !r.errors }; };

T.askTests = () => {
  const R = { rates: {} };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rate = (who, ctx = {}, n = 3000) => { let y = 0; for (let i = 0; i < n; i++) if (pedAnswerT(who, ctx, rnd).yes) y++; return y / n; };
  let inBand = true;
  for (const [k, b] of Object.entries(BASE_YES_T)) { const r = rate({ kind: k }); R.rates[k] = +r.toFixed(3); if (Math.abs(r - b) > Math.max(0.015, b * 0.3)) inBand = false; }
  R.ratesInBand = inBand;
  const plain = rate({ kind: 'walker' }), friend = rate({ kind: 'walker', watching: true, friendOfPlayer: true }), phone = rate({ kind: 'walker', item: 'phone' });
  R.friendBeatsStranger = friend > plain * 4; R.phoneLess = phone < plain * 0.7;
  R.kidNever = rate({ kind: 'walker', kid: true }) === 0; R.mostSayNo = plain < 0.1;
  // one who says yes (the dice loaded): their things down, then over to play
  const E = G().embody, was = window.__testFreeze, people = G().people, errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  T.clearOpp(); E.clear(); T.reset(100, 120, 0, true); window.__testFreeze = false;
  const rr = E.r.R, skies = clearSkies();
  try {
    const n = spawnPersonT('walker', null, null, { at: { x: window.player.pos.x + 3, y: window.player.pos.y } });
    E.r.R = () => 0.001; E.askPasserBy(n); E.r.R = rr;
    R.becameSomebody = !!n.embodied && !!n.person?.profile;
    let t = 0; for (; t < 45 && !E.invite; t += 0.5) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); }
    const st = n.visit && E.stashes.get(n.visit.id);
    R.thingsDown = !!st && st.down; R.cameOver = !!E.invite && E.invite.npc === n;
  } finally {
    E.r.R = rr; window.__input = null;
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
    E.clear(); window.__testFreeze = was; skies();
  }
  R.ok = R.ratesInBand && R.friendBeatsStranger && R.phoneLess && R.kidNever && R.mostSayNo && R.becameSomebody && R.thingsDown && R.cameOver && !R.errors;
  return R;
};
PARTS.ask = () => { const r = T.askTests(); return { ok: !!r.ok, ratesInBand: !!r.ratesInBand, friendBeatsStranger: !!r.friendBeatsStranger, phoneLess: !!r.phoneLess, kidNever: !!r.kidNever, mostSayNo: !!r.mostSayNo, yesPutsThingsDownAndComesOver: !!(r.becameSomebody && r.thingsDown && r.cameOver), noErrors: !r.errors }; };

// ---------------------------------------------------------------- two games at once, a court already in use (social stage 7)
// T.twoGamesTests(): two people's game on one half while you play on the other - both keep going, no ball,
// catch or foul crosses from one to the other, only your game talks, the frame stays quick.
// T.warmStartTests(): the court you walk up to has been in use - busier at 5 pm than at 7 am, often empty
// first thing.
import { makePerson as makePersonTG } from './population/person.js';
T.twoGamesTests = (secs = 60) => {
  const E = G().embody, w = G().world, pl = window.player, R = {}, was = window.__testFreeze, errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  const step = (s) => { for (let i = 0; i < Math.round(s * 2); i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); } };
  const stepWas = E.enc.step, skies = clearSkies();
  T.clearOpp(); G().stopMatch(); E.clear(); window.__testFreeze = false; E.warmT = null; E.lastGame = 0;
  const push = w.events.push; let leaks = 0, crossFouls = 0, otherTalks = 0;
  try {
    E.enc.step = () => [];
    pl.pos.x = 90; pl.pos.y = 95; pl.facing = 0;
    const bring = (seed, pw, intent, near) => E.bring(makePersonTG(seed, { constraints: { pathway: pw, notable: false, age: 25 } }), { player: pl, match: G().match }, { intent, near, alone: true });
    bring(9301, 'compLocal', 'waitNext', { x: 140, y: 118 }); bring(9302, 'regular', 'waitNext', { x: 140, y: 118 });
    for (let k = 0; k < 40 && !G().match; k++) step(1);
    R.theyStarted = !!G().match && G().match.visitorsOnly;
    bring(9303, 'rec', 'challenge', { x: pl.pos.x + 6, y: pl.pos.y + 4 });
    for (let k = 0; k < 40 && !E.invite; k++) step(1);
    if (E.invite) window.toggleMatch();
    const mine = G().match, theirs = G().vgame;
    R.twoGames = !!mine && !mine.visitorsOnly && !!theirs && w.matches.length === 2 && mine.hoop !== theirs.hoop;
    if (R.twoGames) {
      w.events.push = function (...e) {
        for (const x of e) {
          if (x.k === 'catch' && x.p && x.from && (x.p.scene ?? null) !== (x.from.scene ?? null)) leaks++;
          if (x.k === 'foul' && x.by?.pos && x.victim?.pos && w.matchOf(x.by) !== w.matchOf(x.victim)) crossFouls++;
        }
        return push.apply(this, e);
      };
      const phases = new Set(), t0 = performance.now(); let frames = 0, ms = 0;
      for (let k = 0; k < secs && G().vgame === theirs; k++) {
        step(1); phases.add(theirs.phase); frames += 60; ms = Math.max(ms, window.frameMs || 0);
        if (G().talk.out.some((u) => theirs.isIn(u.who))) otherTalks++;
      }
      R.theirGameMoves = phases.size >= 3 || G().vgame !== theirs;
      R.leaks = leaks; R.crossFouls = crossFouls; R.otherTalks = otherTalks; R.frameMs = +ms.toFixed(1); void t0; void frames;
    }
  } finally {
    w.events.push = push; E.enc.step = stepWas; window.__input = null;
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
    G().stopMatch(); E.clear(); window.__testFreeze = was; skies();
  }
  R.ok = R.theyStarted && R.twoGames && R.theirGameMoves && !R.leaks && !R.crossFouls && !R.otherTalks && R.frameMs < 20 && !R.errors;
  return R;
};
PARTS.twoGames = () => { const r = T.twoGamesTests(); return { ok: !!r.ok, twoGames: !!r.twoGames, theirGameMoves: !!r.theirGameMoves, noLeaks: !r.leaks, noCrossFouls: !r.crossFouls, onlyYoursTalks: !r.otherTalks, quick: r.frameMs < 20, noErrors: !r.errors }; };

T.warmStartTests = (n = 20) => {
  const E = G().embody, sky = window.sky, R = {}, hourWas = sky.hour, seedWas = E.seed, was = window.__testFreeze;
  window.__testFreeze = false;
  const count = (h) => { const out = []; for (let k = 0; k < n; k++) { E.clear(); E.seed = 5000 + k * 17; E.enc = E.newModel(); sky.hour = h; E.warmStart({ player: window.player, match: null, vgame: null }); out.push([...E.npcs.values()].filter((x) => x.role === 'player').length); } E.clear(); return out; };
  try {
    const eve = count(17), morn = count(7.2);
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    R.evening = +mean(eve).toFixed(1); R.morning = +mean(morn).toFixed(1);
    R.busierEvening = R.evening > R.morning * 1.5;
    R.eveningHasPlayers = eve.filter((x) => x >= 2).length / n >= 0.6;
    R.morningOftenEmpty = morn.filter((x) => x === 0).length / n >= 0.25;
  } finally { sky.hour = hourWas; E.seed = seedWas; E.enc = E.newModel(); E.clear(); window.__testFreeze = was; }
  R.ok = R.busierEvening && R.eveningHasPlayers && R.morningOftenEmpty;
  return R;
};
PARTS.warmStart = () => { const r = T.warmStartTests(); return { ok: !!r.ok, busierEvening: !!r.busierEvening, eveningHasPlayers: !!r.eveningHasPlayers, morningOftenEmpty: !!r.morningOftenEmpty }; };

// ---------------------------------------------------------------- a structured, calm 1v1 (court flow)
// T.courtFlowTests(): the street rules call out of bounds (the ball handler steps out: the other side's
// ball); the court guides draw the check spot and the take-it-back arc; the AI that has missed twice at
// the rim backs it out instead of going straight back up; two people shooting at one hoop run one after a
// while; an ordinary miss is a small word, not the banner, and the same call isn't shown twice running;
// what people say goes to the chat (a bubble and a quiet line), never the banner.
import { drawCourtGuides as guidesT } from './render/court-guides.js';
import { attack as attackT } from './ai/offense/attack.js';
import { makePerson as makePersonCF } from './population/person.js';
T.courtFlowTests = () => {
  const R = {}, g = G(), E = g.embody, pl = window.player, was = window.__testFreeze, errEl = document.getElementById('err'), err0 = errEl?.textContent || '';
  const step = (s) => { for (let i = 0; i < Math.round(s * 2); i++) { window.__input = { dir: { x: 0, y: 0 } }; window.__step(30); } };
  const stepWas = E.enc.step, sayWas = E.d.onVisitorGame;
  try {
    // 1) out of bounds: live, with the ball, over the sideline
    T.clearOpp(); g.stopMatch(); E.clear(); T.reset(100, 91, 0, true); window.toggleMatch();
    let m = g.match;
    R.hasGame = !!m && !!m.opponent;
    if (m) {
      R.streetCallsOut = m.rules.oob === 'strict';
      m.poss.set('live', pl, 'test');
      pl.pos.y = m.half.y1 + 1.5; window.__input = { dir: { x: 0, y: 0 } }; window.__step(2);
      R.outIsTheirs = m.poss.state === 'dead' && m.poss.off === m.opponent && /out of bounds/.test(m.poss.why);
      // 2) the guides: drawn on a canvas of their own, in each state that has one
      const cv = document.createElement('canvas'); cv.width = 2000; cv.height = 1600; const c2 = cv.getContext('2d', { willReadFrequently: true });
      const lit = () => { const d = c2.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; c2.clearRect(0, 0, cv.width, cv.height); return n; };
      m.poss.set('check', pl, 'test'); guidesT(c2, m, pl, pl.ball, 1, 1 / 60); R.checkPx = lit();
      m.poss.set('clear', pl, 'test'); guidesT(c2, m, pl, pl.ball, 1, 1 / 60); R.clearPx = lit();
      m.poss.set('clear', m.opponent, 'test'); guidesT(c2, m, pl, pl.ball, 1, 1 / 60); R.clearTheirsPx = lit();
      R.guidesDraw = R.checkPx > 60 && R.clearPx > 600 && R.clearTheirsPx > 200;
      // 3) the AI at the rim, me right in front of it: going up (no misses yet) - and after two misses there,
      // backing it out instead (attack() called directly, with what it would see of me)
      const o = m.opponent, ai = o.ctrl, h = m.hoop;
      o.pos.x = h.x + h.dir * 4; o.pos.y = h.y + 1; pl.pos.x = h.x + h.dir * 2.2; pl.pos.y = h.y + 0.6;
      const seen = { pos: { x: pl.pos.x, y: pl.pos.y }, vel: { x: 0, y: 0 }, grounded: true, z: 0, down: false };
      ai.rimMiss = []; ai.off = null;
      const go = attackT(ai, o, m, seen, 1 / 30);
      R.firstGoesUp = (go.moves || []).includes('shot');
      ai.rimMiss = [ai.t, ai.t]; ai.off = null;
      const back = attackT(ai, o, m, seen, 1 / 30), toRim = { x: h.x - o.pos.x, y: h.y - o.pos.y };
      R.aiBacksOut = ai.info.state === 'reset' && !(back.moves || []).includes('shot') && back.dir.x * toRim.x + back.dir.y * toRim.y < 0;
    }
    T.clearOpp(); g.stopMatch(); E.clear();
    // 4) two shooting at one hoop run one (their time to shoot first set short)
    window.__testFreeze = false; E.enc.step = () => []; E.lastGame = 0;
    let started = null; E.d.onVisitorGame = (a, b) => { started = [a, b]; return sayWas(a, b); };
    const shooters = [makePersonCF(6101, { constraints: { pathway: 'rec', sex: 'm', age: 24 } }), makePersonCF(6102, { constraints: { pathway: 'rec', sex: 'm', age: 27 } })].map((p, i) => tSpawnShooter(E, p, 'player', i));
    for (const a of shooters) a.runAfter = 1;
    step(4);
    R.shootersRunOne = !!started && !!g.match && g.match.visitorsOnly;
    g.stopMatch(); E.clear(); E.d.onVisitorGame = sayWas; E.enc.step = stepWas; window.__testFreeze = was;
    // 5) on screen: a missed layup is a word over the head; the same call again isn't shown
    { const you = { isPlayer: true, pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, d: { H: 6.5, persona: {} } }, ai = { isPlayer: false, pos: { x: 4, y: 0 }, vel: { x: 0, y: 0 }, d: { H: 6.5, persona: {} } };
      const H = new Highlights();
      H.call('layupMiss', ai, you, {}); H.flush();
      R.missIsSmall = !H.label && H.tags.length === 1;
      H.call('layupMiss', ai, you, {}); H.flush();
      R.repeatHidden = H.tags.length === 1 && H.calls.length === 2;
      H.call('airball', ai, you, {}); H.flush();
      R.airballStillBig = H.label?.key === 'airball'; }
    // 6) what people say: the chat, not the banner
    { const C = g.chat, before = g.highlights.label?.id ?? null, n0 = C.feed.length;
      E.d.say('Tester', 'nah, I got the dog', pl);
      R.saysToChat = C.out.some((u) => u.who === pl && /dog/.test(u.text)) && C.feed.length === Math.min(4, n0 + 1) && (g.highlights.label?.id ?? null) === before;
      C.clear(); }
  } finally {
    window.__input = null; E.enc.step = stepWas; E.d.onVisitorGame = sayWas; window.__testFreeze = was;
    R.errors = (errEl?.textContent || '') === err0 ? '' : errEl.textContent.slice(0, 200);
    T.clearOpp(); g.stopMatch(); E.clear();
  }
  R.ok = R.hasGame && R.streetCallsOut && R.outIsTheirs && R.guidesDraw && R.firstGoesUp && R.aiBacksOut && R.shootersRunOne && R.missIsSmall && R.repeatHidden && R.airballStillBig && R.saysToChat && !R.errors;
  return R;
};
PARTS.courtFlow = () => { const r = T.courtFlowTests(); return { ok: !!r.ok, streetCallsOut: !!r.streetCallsOut, outIsTheirs: !!r.outIsTheirs, guidesDraw: !!r.guidesDraw, firstGoesUp: !!r.firstGoesUp, aiBacksOut: !!r.aiBacksOut, shootersRunOne: !!r.shootersRunOne, missIsSmall: !!r.missIsSmall, repeatHidden: !!r.repeatHidden, airballStillBig: !!r.airballStillBig, saysToChat: !!r.saysToChat, noErrors: !r.errors }; };

// ---------------------------------------------------------------- the dunk library (realism overhaul: docs/requests/03-scoring.md 19-25)
// src/devtest-dunks.js: the 25 new dunks done as asked and in; the 42 new spin pairings; everybody's own package;
// varied choice from it; unpractised dunks executed worse; the new arrow gestures. (Booleans only: a borderline
// flight can make one spin pairing step down from run to run.)
import './devtest-dunks.js';
PARTS.dunkLibrary = () => { const r = T.dunkLibraryTests(); return { ok: !!r.ok, newDunks: r.newCount, newSpins: r.newSpins, allNewDoneAsAsked: r.newDoneAsAsked === r.newCount, allAskedMade: !!r.allAskedMade, spinsMostlyDone: r.spinsDone >= 0.8 * r.newSpins, spinsMade: r.spinsMade >= 0.95 * r.spinsDone, pkgSensible: !!r.pkgSensible, autoVaried: !!r.autoVaried, unpractisedWorse: !!r.unpractised.worse, gesturesOk: !!r.gesturesOk }; };
