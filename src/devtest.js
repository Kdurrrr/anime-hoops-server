// Dev-only movement test harness (not loaded by the game). In the browser console:
//   const { T } = await import('/src/devtest.js'); T.suite()
// Drives the athlete through scripted inputs and measures what the body actually did.
import { conditionReset } from './athlete/condition.js';
const P = () => window.player, game = () => window.game;

export function resetCarryover(p, x, y) {
  Object.assign(p, { stride: 0, lastStepT: 99, ghostT: 0, ghosts: [], hair: null, brace: null, commit: null, _handPrev: null, _touchT: null, mood: null, gesture: null, micro: null, wideArms: 0, _crowd: null });
  window.game?.highlights?.reset();          // (moods, gestures and the highlight log start over too)
  window.game?.talk?.reset();
  conditionReset(p, { ready: 1 }); p.fatigue = null;      // (a fresh, warmed-up body: athlete/condition.js)
  p.handPos = { '-1': { x, y, z: 3 }, 1: { x, y, z: 3 } };
  // (the feet's step bookkeeping too: where the last step started / aimed, its timing and lift)
  for (const f of p.feet) Object.assign(f, { t: 1, dur: 0.3, fx: f.x, fy: f.y, fz: 0, tx: f.x, ty: f.y, fyaw: f.yaw, tyaw: f.yaw, lift: 0.12, rx0: undefined, ry0: undefined });
  p.bal.dir = { x: 1, y: 0 }; p.bal.err = 0; p.bal.t = 0;
  if (p.db) { p.db.cues = []; p.db.log = []; p.db.cueT = 0; }
  if (p.sc) { p.sc.pressT = undefined; }                // (a K press stamped after the clock reset looks 'just now')
  p.lastTakeoff = undefined;        // (a move logged at t=101 would look 'just now' after the clock resets to 100)
}

export const T = {
  reset(x = 100, y = 85, facing = -Math.PI / 2, ball = true) {
    const p = P();
    Object.assign(p, { z: 0, vz: 0, grounded: true, jumpState: null, move: null, queued: null, spinLeft: 0, spinFast: false, hangState: null, reachFor: null });
    if (p.sc) p.sc.pending = null;
    p.pos.x = x; p.pos.y = y; p.vel.x = p.vel.y = 0; p.facing = p.torsoAng = p.headAng = p.bodyFacing = facing;
    Object.assign(p.bal, { state: 'ok', stumble: 0, wobble: 0 });
    const r = { x: -Math.sin(facing), y: Math.cos(facing) };
    for (const f of p.feet) Object.assign(f, { x: x + r.x * f.side * 0.5, y: y + r.y * f.side * 0.5, z: 0, planted: true, stepping: false, yaw: facing });
    game().freeBalls.length = 0;
    if (ball) { p.ball = { x, y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; p.dr.phase = 'hand'; p.dr.t = 0; } else p.ball = null;
    for (const n of game().people) if (Math.hypot(n.rig.pos.x - x, n.rig.pos.y - y) < 30) n.rig.pos.x += 300;
    p.db?.reset(); p.footReq = null;
    // (every test starts from the same state: no gait phase, lean, landing kick or rim motion left
    // over from the previous test, and the same random streams)
    Object.assign(p, { gaitS: null, crouch: 0.3, landKick: 0, brakeAmt: 0, holdT: 0, exertion: 0, sOff: 0, time: 100 });
    if (p.sc) { p.sc.dunkLog = []; p.sc.last = null; }
    p.lean = { x: 0, y: 0 }; p.leanV = { x: 0, y: 0 }; p.acc = { x: 0, y: 0 }; p.prevVel = { x: 0, y: 0 }; p.vd = { x: 0, y: 0 };
    p.stepAt = { '-1': -9, 1: -9 };
    p.dr = { hand: p.d.hand, phase: ball ? 'hand' : p.dr.phase, t: 0, Td: 0.2, Tu: 0.3, T: 0.5, catchSide: p.d.hand, low: 0, bounced: false };
    // (also: stride phase, last-step clock, hand smoothing, hair, afterimages, the dribble's cue log and
    // the crowd's mood - all used to carry over from whatever ran before)
    resetCarryover(p, x, y);
    Object.assign(game().crowd, { hype: 0, streak: 0, misses: 0 });
    window.__testFreeze = true; if (window.weather) window.weather.wet = 0;
    if (game().world) { game().world.time = 100; game().world.contacts?.clear(); }     // (the same clock base every test: perception and contact timing are relative, but float rounding isn't)
    for (const h of game().hoops) h.reset?.();
    p.reseed?.(7);
    window.__input = { dir: { x: 0, y: 0 } };
    window.__step(2);
  },
  run(secs, inputFn, extra) {
    const p = P(), m = { slide: 0, maxStumble: 0, falls: 0, lost: 0, bounces: 0, steps: 0, landings: [], maxZ: 0 };
    const prev = p.feet.map((f) => ({ x: f.x, y: f.y, planted: f.planted }));
    const ob = p.onBounce, os = p.onStep, ol = p.onLand;
    p.onBounce = (pp) => { m.bounces++; ob && ob(pp); };
    p.onStep = (ft, sp) => { m.steps++; os && os(ft, sp); };
    p.onLand = (pp, imp) => { m.landings.push(+imp.toFixed(1)); ol && ol(pp, imp); };
    let wasDown = false, had = !!p.ball;
    const n = Math.round(secs * 60);
    for (let i = 0; i < n; i++) {
      window.__input = { dir: { x: 0, y: 0 }, ...(inputFn(i / 60, p) || {}) };
      window.__step(1);
      p.feet.forEach((f, k) => { if (f.planted && prev[k].planted && p.grounded && !p.down) m.slide = Math.max(m.slide, Math.hypot(f.x - prev[k].x, f.y - prev[k].y)); prev[k] = { x: f.x, y: f.y, planted: f.planted }; });
      m.maxStumble = Math.max(m.maxStumble, p.bal.stumble);
      m.maxZ = Math.max(m.maxZ, p.z);
      if (p.down && !wasDown) m.falls++; wasDown = p.down;
      if (had && !p.ball) m.lost++; had = !!p.ball;
      extra && extra(m, p, i / 60);
    }
    p.onBounce = ob; p.onStep = os; p.onLand = ol; window.__input = { dir: { x: 0, y: 0 } };
    for (const k of ['slide', 'maxStumble', 'maxZ']) m[k] = +m[k].toFixed(3);
    m.speed = +Math.hypot(p.vel.x, p.vel.y).toFixed(1); m.end = p.down ? p.bal.state : 'up';
    return m;
  },
  dir(a) { return { x: Math.cos(a), y: Math.sin(a) }; },
  suite() {
    const R = {}, E = { x: 1, y: 0 }, W = { x: -1, y: 0 };
    this.reset(); R.standDribble = this.run(3, () => ({}));
    this.reset(); R.walkDribble = this.run(3, () => ({ dir: E, walk: true }));
    this.reset(70, 85); R.runDribble = this.run(3, () => ({ dir: E }));
    this.reset(62, 85); R.sprintDribble = this.run(3.5, () => ({ dir: E, sprint: true }));
    this.reset(100, 80); R.protect = this.run(3, () => ({ dir: this.dir(0.8), protect: true }));
    this.reset(100, 85); R.backpedal = this.run(2.5, () => ({ dir: { x: 0, y: 1 }, faceAt: -Math.PI / 2 }));
    this.reset(100, 85); R.shuffle = this.run(2.5, () => ({ dir: E, faceAt: -Math.PI / 2 }));
    // sprint then hard reverse: measure how long until moving the other way
    this.reset(62, 90, 0);
    let tRev = null;
    R.sprintReverse = this.run(4, (t) => ({ dir: t < 2 ? E : W, sprint: true }), (m, p, t) => { if (t > 2 && tRev == null && p.vel.x < -1) tRev = +(t - 2).toFixed(2); });
    R.sprintReverse.reverseTime = tRev;
    this.reset(62, 90, 0); R.sprintStop = this.run(3.2, (t) => ({ dir: t < 2 ? E : { x: 0, y: 0 }, sprint: true }));
    this.reset(100, 90); R.circles = this.run(5, (t) => ({ dir: this.dir(t * 2.2), sprint: t > 2 }));
    this.reset(100, 90); R.figure8 = this.run(6, (t) => ({ dir: this.dir(Math.sin(t * 1.6) * 2.4 + t * 0.2) }));
    this.reset(100, 90, -Math.PI / 2, false); R.jumpStill = this.run(1.6, (t) => ({ moves: t < 0.02 ? ['jump'] : [] }));
    this.reset(70, 90, 0, false); R.jumpSprint = this.run(3, (t) => ({ dir: E, sprint: true, moves: Math.abs(t - 1.5) < 0.01 ? ['jump'] : [] }));
    this.reset(110, 90, 0, false); R.jumpBack = this.run(2.4, (t) => ({ dir: W, faceAt: 0, moves: Math.abs(t - 0.8) < 0.01 ? ['jump'] : [] }));
    this.reset(100, 90, 0, false); R.jumpSpin = this.run(2, (t) => ({ moves: t < 0.02 ? ['jump'] : Math.abs(t - 0.25) < 0.01 ? ['spin'] : [] }));
    this.reset(70, 90, 0, false); R.sprintJumpSpin = this.run(3, (t) => ({ dir: E, sprint: true, moves: Math.abs(t - 1.5) < 0.01 ? ['jump'] : Math.abs(t - 1.62) < 0.01 ? ['spin'] : [] }));
    this.reset(100, 90); R.jumpWithBall = this.run(1.8, (t) => ({ moves: Math.abs(t - 0.3) < 0.01 ? ['jump'] : [] }));
    this.reset(85, 91, Math.PI); P().aimAt = game().hoops[0]; R.shotStill = this.run(2.2, (t) => ({ moves: Math.abs(t - 0.3) < 0.01 ? ['shot'] : [] }));
    this.reset(84, 91, Math.PI); P().aimAt = game().hoops[0]; R.fadeaway = this.run(2.4, (t) => ({ dir: E, faceAt: Math.PI, moves: Math.abs(t - 0.6) < 0.01 ? ['shot'] : [] }));
    return R;
  },
  // situations that SHOULD destabilise: does the body react in proportion (and recover)?
  stress() {
    const R = {}, p = P();
    // sprint straight into the kiosk wall (east face at x=23)
    this.reset(46, 76, Math.PI, false); R.wallSprint = this.run(3, () => ({ dir: { x: -1, y: 0 }, sprint: true }));
    // jog into the kiosk wall
    this.reset(36, 76, Math.PI, false); R.wallJog = this.run(2.5, () => ({ dir: { x: -1, y: 0 } }));
    // sprint into a bench (shin height) on the promenade
    this.reset(108, 120, Math.PI / 2, false); R.benchTrip = this.run(3.5, () => ({ dir: { x: 0, y: 1 }, sprint: true }));
    // sprint into a standing pedestrian
    this.reset(80, 95, 0, true);
    const npc = game().people.find((n) => !n.vehicle);
    if (npc) { npc.rig.pos.x = 100; npc.rig.pos.y = 95; npc.rig.vel.x = npc.rig.vel.y = 0; npc.state = 'act'; npc.task = { do: 'act', kind: 'look', dur: 30 }; npc.t = 0; npc.spot = null; }
    R.personBump = this.run(2.5, () => ({ dir: { x: 1, y: 0 }, sprint: true }));
    R.personBump.npc = npc ? npc.rig.bal.state + ' stumble=' + npc.rig.bal.stumble.toFixed(2) : 'none';
    // reverse at full sprint on wet pavers
    this.reset(150, promYAt(150) - 0.5, Math.PI, false); p.wet = 1; const ow = window.weather.wet; window.weather.wet = 1;
    R.wetReverse = this.run(3.5, (t) => ({ dir: { x: t < 1.6 ? -1 : 1, y: 0 }, sprint: true }));
    window.weather.wet = ow;
    // jump while sprinting sideways (landing with big lateral momentum)
    this.reset(70, 90, -Math.PI / 2, false); R.lateralLand = this.run(3, (t) => ({ dir: { x: 1, y: 0 }, sprint: true, faceAt: -Math.PI / 2, moves: Math.abs(t - 1.2) < 0.01 ? ['jump'] : [] }));
    // two full spins attempted in one jump
    this.reset(100, 90, 0, false); R.doubleSpin = this.run(2.5, (t) => ({ dir: { x: 0.5, y: 0 }, moves: t < 0.02 ? ['jump'] : Math.abs(t - 0.3) < 0.01 || Math.abs(t - 0.45) < 0.01 ? ['spin'] : [] }));
    return R;
  },
};
function promYAt(x) { return 129 + 2.2 * Math.sin(x * 0.04 + 0.6); }

// Contact sheet: run each case, crop around the athlete, save to .shots/<name>.png (dev server).
T.sheet = async (name, cases, s = 4, w = 60, h = 56, cols = 4) => {
  const g = document.getElementById('game'), rows = Math.ceil(cases.length / cols), cam = window.cam;
  const c = document.createElement('canvas'); c.width = cols * w * s; c.height = rows * (h * s + 14);
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < cases.length; i++) {
    const [label, fn] = cases[i]; fn();
    const p = P(), sx = p.pos.x * 8 - cam.x, sy = (p.pos.y - (p.z + 3.0) * 0.42) * 8 - cam.y;
    const col = i % cols, row = Math.floor(i / cols);
    x.drawImage(g, sx - w / 2, sy - h / 2, w, h, col * w * s, row * (h * s + 14) + 14, w * s, h * s);
    x.fillStyle = '#fff'; x.font = '12px monospace'; x.fillText(label, col * w * s + 4, row * (h * s + 14) + 11);
  }
  await fetch('/__shot?name=' + name, { method: 'POST', body: c.toDataURL('image/png') });
};
// Keyboard-style play: snap between the 8 directions every 0.2-1.2s, toggle sprint, stop now and
// then, throw in dribble moves. Ordinary play like this should never fall or lose the ball.
T.fuzz = (secs = 60, moves = true, seed = 1) => {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  T.reset(113, 91, 0, true);
  let dir = { x: 0, y: 0 }, sprint = false, next = 0, pend = [];
  const p = P(), stats = { falls: 0, lost: 0, maxStumble: 0, slide: 0 };
  const r = T.run(secs, (t) => {
    if (t >= next) {
      next = t + 0.2 + rnd();
      const k = Math.floor(rnd() * 10);
      dir = k >= 8 ? { x: 0, y: 0 } : { x: Math.round(Math.cos((k * Math.PI) / 4)), y: Math.round(Math.sin((k * Math.PI) / 4)) };
      const l = Math.hypot(dir.x, dir.y) || 1; dir = { x: dir.x / l, y: dir.y / l };
      sprint = rnd() < 0.45;
      if (moves && rnd() < 0.3) pend = [['crossover', 'behindBack', 'betweenLegs', 'hesitation', 'spin'][Math.floor(rnd() * 5)]];
      // keep it on the court so walls don't count
      if (p.pos.x < 75) dir = { x: 1, y: dir.y }; if (p.pos.x > 150) dir = { x: -1, y: dir.y };
      if (p.pos.y < 72) dir = { x: dir.x, y: 1 }; if (p.pos.y > 110) dir = { x: dir.x, y: -1 };
    }
    const mv = pend; pend = [];
    return { dir, sprint, moves: mv };
  }, (m, pl) => {
    // keep playing with a ball: if it got loose, put it back in hand (and count it)
    if (!pl.ball && !pl.down) { game().freeBalls.length = 0; pl.ball = { x: pl.pos.x, y: pl.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; pl.dr.phase = 'hand'; pl.dr.t = 0; }
  });
  Object.assign(stats, { falls: r.falls, lost: r.lost, maxStumble: r.maxStumble, slide: r.slide, steps: r.steps, bounces: r.bounces });
  return stats;
};
T.calm = () => { const sky = window.sky, wx = window.weather; sky.hour = 13; sky.paused = true; wx.kind = 'clear'; wx.timer = 999; wx.rain = 0; wx.wet = 0; wx.cover = 0.08; };

// ---------------------------------------------------------------- dribble moves
// Arrow helper: the screen arrow(s) that point a body-relative way for this heading + ball hand.
//   rel: f (ahead), b (behind), o (toward the off hand), s (toward the ball hand), fo, bo, fs, bs
T.arrowFor = (heading, hand, rel) => {
  // body-frame angle: 0 = ahead; +pi/2 = the athlete's right (rgt), so the off hand is at -hand*pi/2
  const sideOf = (c) => (c === 'o' ? -hand : hand);
  const fb = rel[0] === 'f' ? 1 : rel[0] === 'b' ? -1 : 0, sc = rel.length === 2 ? rel[1] : fb === 0 ? rel[0] : null;
  const ang = sc == null ? (fb > 0 ? heading : heading + Math.PI) : fb === 0 ? heading + sideOf(sc) * Math.PI / 2 : heading + sideOf(sc) * (fb > 0 ? Math.PI / 4 : 3 * Math.PI / 4);
  const x = Math.cos(ang), y = Math.sin(ang), k = [];
  if (x > 0.38) k.push('ArrowRight'); if (x < -0.38) k.push('ArrowLeft'); if (y > 0.38) k.push('ArrowDown'); if (y < -0.38) k.push('ArrowUp');
  return k;
};
const SPEED = { stand: () => ({}), walk: (d) => ({ dir: d, walk: true }), jog: (d) => ({ dir: d, speed: 8 }), run: (d) => ({ dir: d }), sprint: (d) => ({ dir: d, sprint: true }) };
// One scripted case: build up speed along `heading`, then press arrows / change WASD; measure.
T.dcase = ({ speed = 'jog', heading = 0, hand = 1, at = 1.2, rel = null, hold = 0.08, secs = 2.6, wasd = null, x = 100, y = 90, seq = null } = {}) => {
  const p = P();
  T.reset(x, y, heading, true);
  p.dr.hand = hand; p.dr.catchSide = hand;
  const H = T.dir(heading);
  const presses = seq || (rel ? [[at, rel, hold]] : []);
  const log0 = p.db.log.length;
  let prev = null, jumps = 0, maxJump = 0, legHits = 0, lastLeg = 0;
  const r = T.run(secs, (t) => {
    let base = speed === 'stand' ? {} : SPEED[speed](H);
    if (wasd) base = { ...base, ...(wasd(t, H) || {}) };
    const arrows = [];
    for (const [t0, rl, hd] of presses) if (t >= t0 && t < t0 + hd) arrows.push(...(Array.isArray(rl) ? rl : T.arrowFor(heading, hand, rl)));
    return { ...base, arrows: [...new Set(arrows)] };
  }, (m, pl) => {
    const b = pl.ball;
    if (b && prev && pl.dr.phase === prev.phase) {
      const d = Math.hypot(b.x - prev.x, b.y - prev.y, b.z - prev.z), v = Math.hypot(b.vx, b.vy, b.vz);
      const ex = d - (Math.max(v, 34) * (1 / 60) + 0.05);
      if (ex > 0) { jumps++; maxJump = Math.max(maxJump, ex); }
    }
    prev = b ? { x: b.x, y: b.y, z: b.z, phase: pl.dr.phase } : null;
    if ((pl.dr.legHits || 0) > lastLeg) legHits += pl.dr.legHits - lastLeg; lastLeg = pl.dr.legHits || 0;
  });
  const moves = p.db.log.slice(log0).filter((l) => l.move).map((l) => `${l.move}/${l.src}`);
  return { moves: moves.join(' '), lost: r.lost, falls: r.falls, slide: r.slide, stumble: r.maxStumble, legHits, teleports: jumps, hand: p.dr.hand, speed: r.speed };
};
// The matrix: every move x both hands x speeds x a few headings, by arrows.
T.dribble = (speeds = ['stand', 'jog', 'run', 'sprint'], headings = [0, Math.PI / 2, Math.PI, -Math.PI / 4]) => {
  const out = [], agg = { cases: 0, executed: 0, lost: 0, falls: 0, teleports: 0, legHits: 0, maxSlide: 0 };
  const RELS = { crossover: 'fo', transfer: 'o', behindBack: 'bo', inout: 's', hesitation: 'f', retreat: 'b' };
  for (const sp of speeds) for (const h of headings) for (const hand of [1, -1]) for (const [want, rel] of Object.entries(RELS)) {
    const r = T.dcase({ speed: sp, heading: h, hand, rel, secs: 2.4 });
    agg.cases++; if (r.moves) agg.executed++; agg.lost += r.lost; agg.falls += r.falls; agg.teleports += r.teleports; agg.legHits += r.legHits; agg.maxSlide = Math.max(agg.maxSlide, r.slide);
    if (!r.moves || r.lost || r.falls || r.teleports || r.slide > 0.12) out.push({ sp, h: +h.toFixed(2), hand, want, ...r });
  }
  return { agg, problems: out.slice(0, 30) };
};
// Ordinary keyboard play without arrows: how often does the automatic layer fire, and why?
T.fuzzWASD = (secs = 60, seed = 3, walkOnly = false) => {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  T.reset(113, 91, 0, true);
  const p = P(), log0 = p.db.log.length;
  let dir = { x: 1, y: 0 }, sprint = false, next = 0, veers = 0;
  const r = T.run(secs, (t) => {
    if (t >= next) {
      next = t + 0.3 + rnd() * 1.7;
      const cur = Math.round(Math.atan2(dir.y, dir.x) / (Math.PI / 4));
      // mostly small adjustments (veers), sometimes real cuts, rarely reversals
      const k = rnd(), step = walkOnly ? (k < 0.85 ? (rnd() < 0.5 ? -1 : 1) : 0) : k < 0.55 ? (rnd() < 0.5 ? -1 : 1) : k < 0.8 ? (rnd() < 0.5 ? -2 : 2) : k < 0.9 ? 4 : 0;
      if (Math.abs(step) === 1) veers++;
      const a = (cur + step) * Math.PI / 4; dir = { x: Math.cos(a), y: Math.sin(a) };
      sprint = !walkOnly && rnd() < 0.4;
      if (p.pos.x < 75) dir = { x: 1, y: 0 }; if (p.pos.x > 150) dir = { x: -1, y: 0 };
      if (p.pos.y < 72) dir = { x: 0, y: 1 }; if (p.pos.y > 110) dir = { x: 0, y: -1 };
    }
    return { dir, sprint, walk: walkOnly };
  }, (m, pl) => { if (!pl.ball && !pl.down) { game().freeBalls.length = 0; pl.ball = { x: pl.pos.x, y: pl.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; pl.dr.phase = 'hand'; pl.dr.t = 0; } });
  const moves = p.db.log.slice(log0).filter((l) => l.move);
  const by = {}; for (const m of moves) { const k = `${m.move}(${m.why})`; by[k] = (by[k] || 0) + 1; }
  return { perMin: +(moves.length / (secs / 60)).toFixed(1), lost: r.lost, falls: r.falls, slide: r.slide, veers, by };
};
// Arrow spam on top of random WASD: nothing may break (no NaN, no stuck state, bounded buffer).
T.fuzzArrows = (secs = 40, seed = 5) => {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  T.reset(113, 91, 0, true);
  const p = P(), log0 = p.db.log.length, K = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  let dir = { x: 1, y: 0 }, next = 0, arrows = [], aNext = 0, nan = 0, maxBuf = 0, stuck = 0, moveT = 0;
  const r = T.run(secs, (t) => {
    if (t >= next) { next = t + 0.3 + rnd(); const a = Math.floor(rnd() * 8) * Math.PI / 4; dir = rnd() < 0.15 ? { x: 0, y: 0 } : { x: Math.cos(a), y: Math.sin(a) }; if (p.pos.x < 75) dir = { x: 1, y: 0 }; if (p.pos.x > 150) dir = { x: -1, y: 0 }; if (p.pos.y < 72) dir = { x: 0, y: 1 }; if (p.pos.y > 110) dir = { x: 0, y: -1 }; }
    if (t >= aNext) { aNext = t + 0.05 + rnd() * 0.5; arrows = rnd() < 0.4 ? [] : rnd() < 0.7 ? [K[Math.floor(rnd() * 4)]] : [K[Math.floor(rnd() * 4)], K[Math.floor(rnd() * 4)]]; }
    return { dir, sprint: rnd() < 0.002 ? !0 : t % 3 < 1.5, arrows };
  }, (m, pl, t) => {
    if (!Number.isFinite(pl.pos.x) || (pl.ball && !Number.isFinite(pl.ball.x))) nan++;
    maxBuf = Math.max(maxBuf, pl.db.gest.buffer.length);
    if (pl.move?.dribble) { if (pl.move !== T._lastMv) { T._lastMv = pl.move; moveT = 0; } moveT += 1 / 60; if (moveT > 2.5) stuck++; } else moveT = 0;
    if (!pl.ball && !pl.down) { game().freeBalls.length = 0; pl.ball = { x: pl.pos.x, y: pl.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; pl.dr.phase = 'hand'; pl.dr.t = 0; }
  });
  const moves = p.db.log.slice(log0).filter((l) => l.move);
  const by = {}; for (const m of moves) by[m.move] = (by[m.move] || 0) + 1;
  return { moves: moves.length, by, lost: r.lost, falls: r.falls, nan, maxBuf, stuck, slide: r.slide };
};

// ---------------------------------------------------------------- the planner's scenarios
T.scenarios = () => {
  const p = P(), R = {}, E = { x: 1, y: 0 }, W = { x: -1, y: 0 }, N = { x: 0, y: -1 }, S = { x: 0, y: 1 };
  const moves0 = () => p.db.log.length;
  const movesSince = (k) => p.db.log.slice(k).filter((l) => l.move).map((l) => `${l.move}/${l.src}(${l.why})`).join(' ');
  // A: sprint right, snap to left with Shift held -> a transfer at the plant, then away to the left
  T.reset(80, 90, 0, true); let k = moves0(); let tRev = null;
  let r = T.run(3.4, (t) => ({ dir: t < 1.6 ? E : W, sprint: true }), (m, pl, t) => { if (t > 1.6 && tRev == null && pl.vel.x < -1) tRev = t - 1.6; });
  R.A = { moves: movesSince(k), lost: r.lost, falls: r.falls, reverse: tRev && +tRev.toFixed(2), endVx: +p.vel.x.toFixed(1) };
  // B: sprint up, then S
  T.reset(110, 110, -Math.PI / 2, true); k = moves0();
  r = T.run(3, (t) => ({ dir: t < 1.5 ? N : S, sprint: t < 1.5 }));
  R.B = { moves: movesSince(k), lost: r.lost, falls: r.falls };
  // C: walking/jogging forward (W) and pressing toward one side: the ball fakes, the body keeps going
  T.reset(110, 112, -Math.PI / 2, true); k = moves0(); let hd = [];
  r = T.run(2.6, (t) => ({ dir: N, arrows: t > 1.2 && t < 1.27 ? T.arrowFor(-Math.PI / 2, p.dr.hand, 's') : [] }), (m, pl, t) => { if (t > 1.2) hd.push(Math.atan2(pl.vel.y, pl.vel.x)); });
  R.C = { moves: movesSince(k), lost: r.lost, headingDrift: +Math.max(...hd.map((a) => Math.abs(a + Math.PI / 2))).toFixed(2) };
  // D: sprint diagonally, hold the arrow pointing back, tap the off-hand side: spin
  const dg = Math.atan2(-1, 1), DG = { x: Math.SQRT1_2, y: -Math.SQRT1_2 };
  T.reset(80, 108, dg, true); k = moves0();
  const hand0 = () => p.dr.hand;
  let spinT = null;
  r = T.run(3.2, (t) => {
    const back = t > 1.2 && t < 1.55 ? T.arrowFor(dg, hand0(), 'b') : [];
    const side = t > 1.32 && t < 1.4 ? T.arrowFor(dg, hand0(), 'o') : [];
    return { dir: DG, sprint: true, arrows: [...new Set([...back, ...side])] };
  }, (m, pl, t) => { if (pl.move?.name === 'spin' && spinT == null) spinT = t; });
  R.D = { moves: movesSince(k), lost: r.lost, falls: r.falls, stumble: r.maxStumble, slide: r.slide, spinAt: spinT && +spinT.toFixed(2), end: `${p.pos.x.toFixed(0)},${p.pos.y.toFixed(0)}` };
  // E: freestyle, scripted mix of everything for 30s: no stalls, no teleports, no stuck moves
  T.reset(100, 90, 0, true); k = moves0();
  const seq = []; let tt = 0.8; const rels = ['o', 'fo', 's', 'bo', 'b', 'f', 'o', 'o'];
  for (let i = 0; tt < 29; i++) { seq.push([tt, rels[i % rels.length], 0.08]); tt += 0.55 + (i % 3) * 0.35; }
  let stuck = 0, mT = 0;
  r = T.run(30, (t) => {
    const ph = Math.floor(t / 2.5) % 6, dirs = [E, N, W, S, { x: Math.SQRT1_2, y: Math.SQRT1_2 }, W];
    let d = dirs[ph]; if (p.pos.x < 76) d = E; if (p.pos.x > 150) d = W; if (p.pos.y < 73) d = S; if (p.pos.y > 109) d = N;
    const arrows = []; for (const [t0, rl, h] of seq) if (t >= t0 && t < t0 + h) arrows.push(...T.arrowFor(p.bodyFacing, p.dr.hand, rl));
    return { dir: d, sprint: ph % 2 === 0, arrows };
  }, (m, pl) => { if (pl.move?.dribble) { if (pl.move !== T._lastMv) { T._lastMv = pl.move; mT = 0; } mT += 1 / 60; if (mT > 2.5) stuck++; } else mT = 0; if (!pl.ball && !pl.down) { game().freeBalls.length = 0; pl.ball = { x: pl.pos.x, y: pl.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; pl.dr.phase = 'hand'; pl.dr.t = 0; } });
  const ml = p.db.log.slice(k).filter((l) => l.move);
  const by = {}; for (const l of ml) by[l.move] = (by[l.move] || 0) + 1;
  R.E = { moves: ml.length, by, lost: r.lost, falls: r.falls, stuck, slide: r.slide };
  // F: casual walking with small adjustments only
  R.F = T.fuzzWASD(30, 4, true);
  return R;
};

// ---------------------------------------------------------------- responsiveness
const TRANSFERS = new Set(['crossover', 'behindBack', 'betweenLegs', 'spin']);
const SPD = { stand: () => ({}), walk: (d) => ({ dir: d, walk: true }), jog: (d) => ({ dir: d, speed: 8 }), run: (d) => ({ dir: d }), sprint: (d) => ({ dir: d, sprint: true }) };
// press -> push (ball leaves the hand on the move) and press -> catch, over several press timings
T.latency = (moves = { crossover: 'fo', inout: 's', behindBack: 'bo' }, speeds = ['stand', 'jog', 'sprint']) => {
  const p = P(), out = {};
  for (const [name, rel] of Object.entries(moves)) for (const sp of speeds) {
    const push = [], cat = [], miss = [];
    for (const hand of [1, -1]) for (const off of [0, 0.07, 0.14, 0.21]) {
      T.reset(85, 92, 0, true); p.dr.hand = hand;
      const t0 = 1.2 + off; let tp = null, tc = null, mv = null;
      T.run(t0 + 1.4, (t) => ({ ...SPD[sp]({ x: 1, y: 0 }), arrows: t >= t0 && t < t0 + 0.08 ? T.arrowFor(0, hand, rel) : [] }), (m, pl, t) => {
        if (t < t0) return;
        if (!mv && pl.move?.dribble) mv = pl.move;
        if (mv && tp == null && mv.plan.stage !== 'ride') tp = t - t0;
        if (mv && tc == null && pl.move !== mv) tc = t - t0;
      });
      if (tp == null) miss.push(`${hand}/${off}`); else push.push(tp);
      if (tc != null) cat.push(tc);
    }
    const avg = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(3) : null), mx = (a) => (a.length ? +Math.max(...a).toFixed(3) : null);
    out[`${name}/${sp}`] = { pushAvg: avg(push), pushMax: mx(push), catchAvg: avg(cat), catchMax: mx(cat), missed: miss.length };
  }
  return out;
};
// alternate left/right taps (screen) every `iv` seconds while facing up the screen
T.combo = (iv = 0.3, speed = 'stand', secs = 4) => {
  // facing / running east along the court: up = the athlete's left, down = their right
  const p = P(), E = { x: 1, y: 0 };
  T.reset(speed === 'stand' ? 110 : 70, 92, 0, true); p.dr.hand = 1;
  const k = p.db.log.length; let lost = 0, taps = 0;
  const presses = []; for (let t = 0.8, i = 0; t < secs - 0.3; t += iv, i++) presses.push([t, i % 2 ? 'ArrowDown' : 'ArrowUp']);
  taps = presses.length;
  const r = T.run(secs, (t) => ({ ...SPD[speed](E), arrows: presses.filter(([t0]) => t >= t0 && t < t0 + 0.06).map(([, c]) => c) }), (m, pl) => {
    if (!pl.ball && !pl.down) { lost++; game().freeBalls.length = 0; pl.ball = { x: pl.pos.x, y: pl.pos.y, z: 3, vx: 0, vy: 0, vz: 0, spin: 0 }; pl.dr.phase = 'hand'; pl.dr.t = 0; }
  });
  const mv = p.db.log.slice(k).filter((l) => l.move && l.src === 'B');
  const crosses = mv.filter((l) => TRANSFERS.has(l.move));
  const gaps = crosses.slice(1).map((c, i) => c.t - crosses[i].t);
  return { taps, moves: mv.length, crosses: crosses.length, others: mv.filter((l) => !TRANSFERS.has(l.move)).map((l) => l.move).join(','), period: gaps.length ? +(gaps.reduce((a, b) => a + b, 0) / gaps.length).toFixed(3) : null, lost, falls: r.falls, legHits: 0 };
};
// WASD zig-zags (heading east, NE<->SE) and face-up shuffles (facing east, N<->S): does the ball follow?
T.zigzag = (period = 0.5, speed = 'jog', faceUp = false, secs = 4) => {
  const p = P(), NE = { x: Math.SQRT1_2, y: -Math.SQRT1_2 }, SE = { x: Math.SQRT1_2, y: Math.SQRT1_2 }, N = { x: 0, y: -1 }, S = { x: 0, y: 1 };
  T.reset(faceUp ? 110 : 80, 92, 0, true); p.dr.hand = 1;
  const k = p.db.log.length; let zigs = 0, last = null;
  const r = T.run(secs, (t) => {
    const side = Math.floor(t / period) % 2; if (t > 0.6 && side !== last) { zigs++; last = side; }
    const d = faceUp ? (side ? N : S) : (side ? NE : SE);
    return { ...SPD[speed](d), faceAt: faceUp ? 0 : null };
  });
  const mv = p.db.log.slice(k).filter((l) => l.move);
  const by = {}; for (const m of mv) by[m.move] = (by[m.move] || 0) + 1;
  return { zigs, transfers: mv.filter((l) => TRANSFERS.has(l.move)).length, by, lost: r.lost, falls: r.falls, slide: r.slide };
};

// Frame-by-frame contact sheet of a scripted sequence (saved to .shots/<name>.png by the dev server).
//   presses: [[time, arrowCodes[] | rel, holdSecs], ...]   wasd(t) -> input overrides
T.seqSheet = async (name, { speed = 'stand', heading = -Math.PI / 2, hand = 1, presses = [], wasd = null, start = 1.0, frames = 18, every = 3, x = 110, y = 100 } = {}) => {
  const p = P(), H = T.dir(heading);
  let t = 0;
  const step = (n) => {
    for (let i = 0; i < n; i++) {
      const arrows = [];
      for (const [t0, a, hd] of presses) if (t >= t0 && t < t0 + (hd ?? 0.06)) arrows.push(...(Array.isArray(a) ? a : T.arrowFor(heading, p.dr.hand, a)));
      window.__input = { ...(speed === 'stand' ? {} : SPD[speed](H)), ...(wasd ? wasd(t) || {} : {}), arrows };
      window.__step(1); t += 1 / 60;
    }
  };
  const cases = [[`t${start.toFixed(2)}`, () => { T.reset(x, y, heading, true); p.dr.hand = hand; t = 0; step(Math.round(start * 60)); }]];
  for (let i = 1; i < frames; i++) cases.push([`+${((i * every) / 60).toFixed(2)}`, () => step(every)]);
  await T.sheet(name, cases, 4, 64, 64, 6);
  window.__input = { dir: { x: 0, y: 0 } };
};

// ---------------------------------------------------------------- individual athletes
// T.useProfile('elite-handler') / T.useProfile({ attrs: {...} }) - who the player is (data, not code)
T.useProfile = (idOrProfile) => {
  const p = P(), reg = window.athletes;
  const prof = typeof idOrProfile === 'string' ? reg?.byId[idOrProfile] : idOrProfile;
  if (!prof) throw new Error('no such athlete: ' + idOrProfile);
  p.setProfile(JSON.parse(JSON.stringify(prof)));
  return p.ath.profile.name;
};

// The same scripted inputs for one athlete; what their body and hands actually did.
T.compareOne = (id) => {
  const p = P(), E = { x: 1, y: 0 }, N = { x: 0, y: -1 }, out = { athlete: T.useProfile(id) };
  // sprint from a standstill: time to 12 ft/s, top speed, stride length and cadence
  T.reset(62, 92, 0, false);
  let t12 = null, steps = 0, x0 = null, tS = null;
  const os = p.onStep; p.onStep = (ft, sp) => { if (tS != null) steps++; os && os(ft, sp); };
  let top = 0;
  let x1 = null, tE = null;
  T.run(4.6, () => ({ dir: E, sprint: true }), (m, pl, t) => { const sp = Math.hypot(pl.vel.x, pl.vel.y); top = Math.max(top, sp); if (t12 == null && sp >= 12) t12 = t; if (t >= 2.2 && tS == null) { tS = t; x0 = pl.pos.x; } if (t >= 4.4 && tE == null) { tE = t; x1 = pl.pos.x; p.onStep = os; } });
  p.onStep = os;
  out.t_0to12 = t12 && +t12.toFixed(2); out.topSpeed = +top.toFixed(1);
  out.stride = steps ? +((x1 - x0) / steps).toFixed(2) : null; out.cadence = +(steps / (tE - tS)).toFixed(2);
  // a 90deg cut at full speed: time until running the new way
  T.reset(62, 100, 0, false);
  let tc = null;
  T.run(3, (t) => ({ dir: t < 1.8 ? E : N, sprint: true }), (m, pl, t) => { if (t > 1.8 && tc == null && Math.abs(Math.atan2(pl.vel.y, pl.vel.x) + Math.PI / 2) < 0.35 && Math.hypot(pl.vel.x, pl.vel.y) > 6) tc = t - 1.8; });
  out.cut90 = tc && +tc.toFixed(2);
  // plain dribbling while jogging: catch height, bounce rhythm, losses
  T.reset(70, 92, 0, true);
  const zs = []; let ph = null;
  const rj = T.run(3, () => ({ dir: E, speed: 0.6 * p.d.runSpeed }), (m, pl) => { if (pl.dr.phase === 'hand' && ph !== 'hand' && pl.ball) zs.push(pl.ball.z); ph = pl.dr.phase; });
  out.dribbleZ = zs.length ? +(zs.reduce((a, b) => a + b, 0) / zs.length).toFixed(2) : null; out.bouncesPerSec = +(zs.length / 3).toFixed(1); out.jogLost = rj.lost;
  // crossover combos (alternating taps every 0.3s) standing and jogging; graded outcomes
  p.db.grades.length = 0;
  const cs = T.combo(0.3, 'stand'), cj = T.combo(0.3, 'jog');
  out.comboStand = `${cs.crosses}/${cs.taps} @${cs.period}s lost ${cs.lost}`;
  out.comboJog = `${cj.crosses}/${cj.taps} @${cj.period}s lost ${cj.lost}`;
  const hist = {}; for (const g of p.db.grades) hist[g.g] = (hist[g.g] || 0) + 1;
  out.grades = Object.entries(hist).sort().map(([g, n]) => `${g}:${n}`).join(' ');
  // spin standing: how long it takes
  T.reset(100, 92, 0, true);
  let s0 = null, s1 = null;
  T.run(3, (t) => ({ arrows: [...(t > 1.0 && t < 1.45 ? T.arrowFor(0, p.dr.hand, 'b') : []), ...(t > 1.13 && t < 1.21 ? T.arrowFor(0, p.dr.hand, 'o') : [])] }), (m, pl, t) => {
    if (pl.move?.name === 'spin' && pl.move.plan.stage === 'rot' && s0 == null) s0 = t;
    if (s0 != null && s1 == null && pl.move?.plan?.stage === 'flight') s1 = t;
  });
  out.spinTurn = s0 != null && s1 != null ? +(s1 - s0).toFixed(2) : null;
  return out;
};

// Change ONE attribute at a time: every capability that moves must be one that (directly, or through
// a measurement that defaults from it) depends on that attribute. Pure: no simulation.
T.isolate = async () => {
  const { Athlete } = await import('/src/athlete/athlete.js');
  const { SCHEMA } = await import('/src/athlete/schema.js');
  const base = new Athlete({});
  // which attributes each auto-defaulted measurement follows (e.g. wingspan follows height)
  const autoFrom = {};
  for (const [id, def] of Object.entries(SCHEMA)) if (def.auto) { const read = new Set(); def.auto(new Proxy(base.attrs, { get: (o, k) => { read.add(k); return o[k]; } })); autoFrom[id] = read; }
  const violations = [], report = {};
  for (const [id, def] of Object.entries(SCHEMA)) {
    if (!def.range || def.kind === 'map' || def.kind === 'side') continue;
    const v0 = base.attrs[id], span = def.range[1] - def.range[0];
    const v1 = Math.min(def.range[1], v0 + span * 0.2) === v0 ? v0 - span * 0.2 : Math.min(def.range[1], v0 + span * 0.2);
    const a = new Athlete({ attrs: { [id]: v1 } });
    const touched = new Set([id, ...Object.keys(autoFrom).filter((m) => autoFrom[m].has(id))]);
    const changed = [];
    for (const k of Object.keys(base.base)) {
      const x0 = base.base[k], x1 = a.base[k];
      if (typeof x0 !== 'number' || Math.abs(x1 - x0) < 1e-9) continue;
      changed.push(k);
      if (![...base.deps[k]].some((dep) => touched.has(dep))) violations.push(`${id} changed ${k} without declaring it`);
      if (!Number.isFinite(x1)) violations.push(`${id}: ${k} became ${x1}`);
    }
    report[id] = changed.length;
  }
  // the specific promises from the brief
  const checks = [
    ['prof_crossover', 'runSpeed'], ['prof_crossover', 'accel'], ['heightIn', 'shotSkill.three'], ['reactionMs', 'hipZ'], ['reactionMs', 'armLen'],
    ['shotThree', 'shotSkill.layup'], ['layup', 'shotSkill.three'], ['shotThree', 'shotSkill.mid'], ['fadeaway', 'sh.set.sig'], ['setPoint', 'shotSkill.three'],
    ['ballHandle', 'runSpeed'], ['speed', 'handle'], ['dominantHand', 'runSpeed'], ['tempo', 'runSpeed'], ['weightLb', 'mv.crossover.precision'],
    // defense: each attribute owns its job (stealing never makes you a shot blocker, height never a better reader)
    ['steal', 'def.block'], ['block', 'def.steal'], ['heightIn', 'def.contest'], ['heightIn', 'def.read'], ['discipline', 'def.swipe'], ['steal', 'runSpeed'], ['boxOut', 'def.contain'], ['contest', 'sh.contestK'], ['contestedShot', 'def.contest'], ['wingspanIn', 'def.steal'],
  ].map(([attr, cap]) => `${attr} -> ${cap}: ${base.deps[cap]?.has(attr) ? 'LINKED' : 'independent'}`);
  return { violations, checks, capsChangedPerAttr: report };
};

// ---------------------------------------------------------------- shooting (shoot/)
// Fast physics-only shot runs (no rendering, no park): the player, the hoops and the shot ball.
//   T.shotSim('set3', { seed: 3 })            one shot, returns its record (+ outcome)
//   T.shotBattery(['baseline'], ['set15','set3'], 200)   make %, miss kinds, release stats
//   T.shotPerfect()                           every scenario with a perfect release must score
import { stepBall } from './hoop.js';
import { trackClosest } from './shoot/outcome.js';
import { CAL } from './shoot/calibration.js';
T.CAL = CAL;      // (live calibration tweaks while measuring)
const H0 = { x: 71.25, y: 91 };
const at = (D, deg) => ({ x: H0.x + D * Math.cos((deg * Math.PI) / 180), y: H0.y + D * Math.sin((deg * Math.PI) / 180) });
const face = (x, y) => Math.atan2(H0.y - y, H0.x - x);
const tap = (t, t0, len = 0.08) => t >= t0 && t < t0 + len;
const W = { x: -1, y: 0 }, E = { x: 1, y: 0 }, N = { x: 0, y: -1 }, S = { x: 0, y: 1 };
export const SHOTS = {
  close8: { pos: at(8, 0), script: (t) => ({ press: t >= 0.15 }) },
  set15: { pos: at(15, 0), script: (t) => ({ press: t >= 0.15 }) },
  set15wing: { pos: at(15, 40), script: (t) => ({ press: t >= 0.15 }) },
  set3: { pos: at(24.4, 0), script: (t) => ({ press: t >= 0.15 }) },
  wing3: { pos: at(24.4, 45), script: (t) => ({ press: t >= 0.15 }) },
  corner3: { pos: { x: H0.x + 3, y: H0.y + 22.6 }, script: (t) => ({ press: t >= 0.15 }) },
  deep3: { pos: at(28.5, 0), script: (t) => ({ press: t >= 0.15 }) },
  hang15: { pos: at(15, 0), script: (t) => ({ press: t >= 0.15, hold: t < 1.0 }) },
  air15: { pos: at(15, 0), script: (t) => ({ moves: tap(t, 0.15, 0.02) ? ['jump'] : [], press: t >= 0.42 }) },
  // (a pull-up: let go of WASD as you press K; still pushing toward the rim would attack it)
  pullUp: { pos: at(31, 0), script: (t, p) => ({ dir: p.pos.x < H0.x + 17 ? { x: 0, y: 0 } : W, press: p.pos.x < H0.x + 17 }) },
  // (pulls up a half step earlier since realism-03: a foot on the line is a two, and this one is meant as a three)
  pullUp3: { pos: at(38, 0), script: (t, p) => ({ dir: p.pos.x < H0.x + 27.6 ? { x: 0, y: 0 } : W, press: p.pos.x < H0.x + 27.6 }) },
  fade15: { pos: at(12.5, 0), facing: Math.PI, script: (t, p) => ({ dir: E, faceAt: Math.PI, press: t >= 0.55 }) },
  sideDrift: { pos: at(17, 0), facing: Math.PI, script: (t) => ({ dir: S, faceAt: Math.PI, press: t >= 0.6 }) },
  turnaround: { pos: at(12, 0), facing: 0, script: (t) => ({ press: t >= 0.15 }) },
  // out of dribble moves (arrows): retreat -> step-back, crossover -> side-step, spin -> turnaround
  stepback: { pos: at(27, 0), script: (t, p) => ({ dir: t < 0.7 ? W : { x: 0, y: 0 }, speed: 9, arrows: tap(t, 0.7, 0.07) ? T.arrowFor(Math.PI, p.dr.hand, 'b') : [], press: t >= 1.05 }) },
  crossPull: { pos: at(30, 0), script: (t, p) => ({ dir: t >= 0.8 ? { x: 0, y: 0 } : W, arrows: tap(t, 0.6, 0.07) ? T.arrowFor(Math.PI, p.dr.hand, 'o') : [], press: t >= 0.8 }) },
  crossSide: { pos: at(19, 0), facing: -Math.PI / 2, script: (t, p) => ({ dir: N, faceAt: Math.PI, arrows: tap(t, 0.5, 0.07) ? T.arrowFor(-Math.PI / 2, p.dr.hand, 'o') : [], press: t >= 0.75 }) },
  // ---- finishes (stage 2): drives on fixed lines, K inside the layup window
  layup: drive(at(32, 0), 14),
  layupSprint: drive(at(38, 0), 16, { sprint: true }),
  layupWing: drive(at(30, 40), 14),
  layupLeft: drive(at(30, -40), 14),
  layupSide: drive(at(26, 70), 13),
  reverse: { pos: { x: H0.x + 2.6, y: H0.y + 22 }, facing: -Math.PI / 2, script: (t, p) => ({ dir: N, press: p.pos.y < H0.y + 10.5 }) },
  euro: drive(at(32, 0), 15, { arrows: ['ArrowUp'], arrowAt: 0.05 }),
  hop: drive(at(32, 0), 15, { arrows: ['ArrowRight'], arrowAt: 0.05 }),
  revArrow: { pos: { x: H0.x + 5, y: H0.y + 24 }, facing: -Math.PI / 2, script: (t, p) => { const pr = p.pos.y < H0.y + 12; return { dir: N, press: pr, arrows: pr && p.sc.last && p.time - p.sc.last.t0 > 0.04 && p.time - p.sc.last.t0 < 0.12 ? ['ArrowUp'] : [] }; } },
  power: { pos: at(5.5, 35), script: (t) => ({ press: t >= 0.15 }) },
  floater: drive(at(34, 0), 16),
  // spin dribble the way the dribble tests do it (hold back, tap the off side), then K out of it
  spinLayup: drive(at(32, 0), 0, { custom: (t, p) => {
    if (p.__s == null && p.pos.x - H0.x < 17) p.__s = t;
    const s = p.__s == null ? -1 : t - p.__s, arrows = [];
    if (s >= 0 && s < 0.4) arrows.push(...T.arrowFor(Math.PI, p.dr.hand, 'b'));
    if (s >= 0.12 && s < 0.2) arrows.push(...T.arrowFor(Math.PI, p.dr.hand, 'o'));
    return { speed: 10, arrows, press: s > 0.3 };
  } }),
  roll360: drive(at(32, 0), 14, { roll: true }),
  air360: drive(at(30, 0), 0, { custom: (t, p) => { const x = p.pos.x - H0.x; return { moves: x < 10.5 && p.grounded && !p.jumpState && !p.__j ? ((p.__j = 1), ['jump']) : !p.grounded && p.vz > 0 && !p.__f ? ((p.__f = 1), ['spin']) : [], press: !p.grounded && p.__f }; } }),
  airLayup: { pos: at(4, 25), script: (t, p) => ({ moves: tap(t, 0.15, 0.02) ? ['jump'] : [], press: t >= 0.3 && !p.grounded }) },
  reverseDeep: { pos: { x: H0.x + 2.4, y: H0.y + 20 }, facing: -Math.PI / 2, script: (t, p) => ({ dir: N, press: p.pos.y < H0.y + 8 }) },
};
// a drive along a fixed line from `pos` toward the rim; K when within `kAt` ft (opts: sprint, an arrow
// tapped `arrowAt` s after K, a spin roll after K, or a custom script)
function drive(pos, kAt, o = {}) {
  const l = Math.hypot(H0.x - pos.x, H0.y - pos.y), dir = { x: (H0.x - pos.x) / l, y: (H0.y - pos.y) / l };
  return {
    pos, facing: Math.atan2(dir.y, dir.x),
    script: (t, p) => {
      if (t < 0.02) { p.__j = 0; p.__f = 0; p.__k = null; p.__s = null; }
      const D = Math.hypot(p.pos.x - H0.x, p.pos.y - H0.y), base = { dir, sprint: !!o.sprint };
      if (o.custom) return { ...base, ...o.custom(t, p) };
      const press = D < kAt;
      if (press && p.__k == null) p.__k = t;
      const since = p.__k == null ? -1 : t - p.__k;
      let arrows = [];
      if (o.arrows && since >= o.arrowAt && since < o.arrowAt + 0.07) arrows = o.arrows;
      if (o.roll && since >= 0.04 && since < 0.3) arrows = since < 0.14 ? ['ArrowRight'] : ['ArrowRight', 'ArrowUp'];
      return { ...base, press, arrows };
    },
  };
}
T.shotSim = (name, { seed = 1, noError = false, maxT = 6, keepRec = true, each = null } = {}) => {
  const p = P(), g = game(), sc = SHOTS[name];
  if (!sc) throw new Error('no shot scenario ' + name);
  const f0 = sc.facing ?? face(sc.pos.x, sc.pos.y);
  T.reset(sc.pos.x, sc.pos.y, f0, true);
  p.dr.hand = p.d.hand;
  p.sc.seed = 1 + ((seed * 7919) % 2147483646); p.sc.noError = noError; p.sc.pending = null;
  const tally0 = { ...p.sc.tally };       // (test shots don't count in the player's practice tally)
  const h = 1 / 120;
  let pressed = false, pressT = 0, rec = null, tt = 0;
  for (let i = 0; i < maxT * 120; i++) {
    const s = sc.script(tt, p) || {};
    const moves = [...(s.moves || [])];
    if (s.press && !pressed) { pressed = true; pressT = tt; moves.push('shot'); }
    // K is a tap (held ~0.08 s) unless the scenario holds it
    const held = pressed && (s.hold ?? tt - pressT < 0.08);
    p.update(h, { dir: s.dir || { x: 0, y: 0 }, faceAt: s.faceAt ?? null, sprint: !!s.sprint, speed: s.speed, moves, arrows: s.arrows || [], shootHeld: held });
    for (const hp of g.hoops) hp.update(h, tt);
    for (const b of g.freeBalls) {
      stepBall(b, h, g.hoops, g.ballFx);
      if (b.shot && !b.shot.judged) {
        trackClosest(b);
        if (b.trail && (i & 1)) b.trail.push({ x: b.x, y: b.y, z: b.z });
        const hh = b.shot.hoop, far = Math.hypot(b.x - hh.x, b.y - hh.y) > 9 && b.z < 9;
        if ((far && b.vz < 0) || b.t > 6) g.judgeShot(b, false);
      }
    }
    each?.(p, g, tt);
    if (!rec) rec = g.freeBalls.find((b) => b.shot)?.shot || null;
    if (rec?.judged && !p.move && !p.hangState && p.grounded) break;
    tt += h;
  }
  p.sc.noError = false; p.sc.tally = tally0;
  window.__input = { dir: { x: 0, y: 0 } };
  if (!rec) return { error: 'no shot released', phase: p.sc.info.phase, tech: p.sc.info.tech, ball: p.dr.phase };
  return keepRec ? rec : { made: rec.outcome?.made, kind: rec.outcome?.kind };
};
// every scenario with a PERFECT release (zero error) must go in: proves no hidden help is needed
T.shotPerfect = (names = Object.keys(SHOTS).filter((k) => !k.startsWith('dk'))) => names.map((n) => {
  const r = T.shotSim(n, { noError: true });
  return `${n.padEnd(10)} ${r.error ? r.error + ' (' + r.tech + '/' + r.phase + ')' : `${r.tech.padEnd(10)} ${r.cat.padEnd(5)} ${r.pts}pt D${r.D} rel${r.relZ} entry ${(r.ideal?.entry * 57.3).toFixed(0)}deg v${r.ideal?.speed.toFixed(1)} -> ${r.outcome?.made ? 'MADE' : 'MISS'} ${r.outcome?.kind}`}`;
});
T.shotBattery = (ids = ['baseline'], names = ['close8', 'set15', 'set3', 'deep3'], n = 100) => {
  const out = {};
  for (const id of ids) {
    if (id !== 'current') T.useProfile(id);
    const row = {};
    for (const nm of names) {
      let made = 0, att = 0; const kinds = {}, techs = {}; let es = 0, ea = 0, eside = 0;
      for (let k = 0; k < n; k++) {
        const r = T.shotSim(nm, { seed: k + 1 });
        if (r.error) { kinds.error = (kinds.error || 0) + 1; continue; }
        att++; if (r.outcome?.made) made++;
        const kk = r.outcome?.kind || '?'; kinds[kk] = (kinds[kk] || 0) + 1; techs[r.tech] = (techs[r.tech] || 0) + 1;
        es += r.sig.s; ea += r.sig.a; eside += r.sig.side;
      }
      row[nm] = { pct: att ? +((100 * made) / att).toFixed(1) : null, att, sig: att ? `${((es / att) * 100).toFixed(2)}% ${(ea / att).toFixed(2)}d ${(eside / att).toFixed(2)}d` : '', techs, kinds };
    }
    out[id] = row;
  }
  if (!ids.includes('current')) T.useProfile('baseline');
  return out;
};
// Frame-by-frame contact sheet of a shot scenario (rendered frames; saved to .shots/shot_<name>.png)
T.shotSheet = async (name, { every = 4, frames = 24, start = 0, seed = 1, w = 64, h = 76, file = null } = {}) => {
  const sc = SHOTS[name], p = P();
  let tt = 0, pressed = false, pressT = 0;
  const step = (k) => {
    for (let i = 0; i < k; i++) {
      const s = sc.script(tt, p) || {};
      const moves = [...(s.moves || [])];
      if (s.press && !pressed) { pressed = true; pressT = tt; moves.push('shot'); }
      const held = pressed && (s.hold ?? tt - pressT < 0.08);
      window.__input = { dir: s.dir || { x: 0, y: 0 }, faceAt: s.faceAt ?? null, sprint: !!s.sprint, speed: s.speed, moves, arrows: s.arrows || [], shootHeld: held };
      window.__step(1); tt += 1 / 60;
    }
  };
  const cases = [['t0', () => { T.reset(sc.pos.x, sc.pos.y, sc.facing ?? face(sc.pos.x, sc.pos.y), true); p.dr.hand = p.d.hand; p.sc.seed = seed; tt = 0; pressed = false; step(Math.round(start * 60)); }]];
  for (let i = 1; i < frames; i++) cases.push([`+${((i * every) / 60).toFixed(2)} ${''}`, () => step(every)]);
  await T.sheet(file || 'shot_' + name, cases, 4, w, h, 6);
  window.__input = { dir: { x: 0, y: 0 } };
  return p.sc.log[p.sc.log.length - 1]?.outcome?.kind || p.sc.info.phase;
};

// ---------------------------------------------------------------- dribble -> shot sequences (the brief's list)
// Each: a dribble move (arrows, relative to the heading and ball hand), then K. Checks that the move
// happened, the shot was gathered out of it, which shot it became, and that it scores with a perfect release.
const tapRel = (t, t0, head, p, rel, len = 0.07) => (t >= t0 && t < t0 + len ? T.arrowFor(head, p.dr.hand, rel) : []);
const STILL = { x: 0, y: 0 };
Object.assign(SHOTS, {
  seqCrossPull: { pos: at(30, 0), script: (t, p) => ({ dir: t < 0.85 ? W : STILL, speed: 10, arrows: tapRel(t, 0.55, Math.PI, p, 'o'), press: t >= 0.85 }) },
  seqCrossFade3: { pos: at(23, 0), facing: Math.PI, script: (t, p) => ({ dir: t < 0.5 ? N : E, faceAt: Math.PI, speed: 8, arrows: tapRel(t, 0.35, Math.PI, p, 'o'), press: t >= 0.95 }) },
  seqCrossDrive: { pos: at(36, 0), script: (t, p) => ({ dir: W, sprint: t > 0.75, arrows: tapRel(t, 0.5, Math.PI, p, 'o'), press: Math.hypot(p.pos.x - H0.x, p.pos.y - H0.y) < 14 }) },
  seqLegsSide3: { pos: at(25, 0), script: (t, p) => ({ dir: t < 0.45 ? STILL : S, faceAt: Math.PI, speed: 9, arrows: tapRel(t, 0.25, Math.PI, p, 'o'), press: t >= 0.75 }) },
  seqBehindPull: { pos: at(31, 0), script: (t, p) => ({ dir: t < 0.95 ? W : STILL, speed: 10, arrows: tapRel(t, 0.5, Math.PI, p, 'bo', 0.09), press: t >= 0.95 }) },
  seqHesiScoop: { pos: { x: H0.x + 28, y: H0.y + 6 }, script: (t, p) => ({ dir: W, sprint: t > 0.9, arrows: tapRel(t, 0.45, Math.PI, p, 'f', 0.2), press: p.pos.x - H0.x < 13 }) },
  seqSpinReverse: { pos: { x: H0.x + 5, y: H0.y + 26 }, facing: -Math.PI / 2, script: (t, p) => {
    if (p.__s == null && p.pos.y - H0.y < 15) p.__s = t;
    const s = p.__s == null ? -1 : t - p.__s, a = [];
    if (s >= 0 && s < 0.28) a.push(...T.arrowFor(-Math.PI / 2, p.dr.hand, 'b'));
    if (s >= 0.12 && s < 0.2) a.push(...T.arrowFor(-Math.PI / 2, p.dr.hand, 'o'));
    const k = s > 0.32; if (k && p.__k == null) p.__k = t;
    if (p.__k != null && t - p.__k > 0.05 && t - p.__k < 0.12) a.push('ArrowUp');
    return { dir: N, speed: 10, arrows: a, press: k };
  } },
  seqSpinFade: { pos: at(20, 0), script: (t, p) => {
    const a = []; if (t > 0.2 && t < 0.6) a.push(...T.arrowFor(Math.PI, p.dr.hand, 'b')); if (t > 0.32 && t < 0.4) a.push(...T.arrowFor(Math.PI, p.dr.hand, 'o'));
    return { dir: t < 0.2 ? W : STILL, speed: 7, arrows: a, press: t >= 1.0 };
  } },
  seqRetreat3: { pos: at(24, 0), script: (t, p) => ({ dir: t < 0.4 ? W : STILL, speed: 8, arrows: tapRel(t, 0.4, Math.PI, p, 'b'), press: t >= 0.75 }) },
  seqInOutFloat: { pos: at(34, 0), script: (t, p) => ({ dir: W, arrows: tapRel(t, 0.45, Math.PI, p, 's'), press: Math.hypot(p.pos.x - H0.x, p.pos.y - H0.y) < 16.5 }) },
  seqComboJumper: { pos: at(18, 0), script: (t, p) => ({ arrows: [...tapRel(t, 0.2, Math.PI, p, 'o'), ...tapRel(t, 0.55, Math.PI, p, 'o'), ...tapRel(t, 0.9, Math.PI, p, 'o')], press: t >= 1.25 }) },
});
for (const k of Object.keys(SHOTS)) if (k.startsWith('seq')) { const f = SHOTS[k].script; SHOTS[k].script = (t, p) => { if (t < 0.02) { p.__s = null; p.__k = null; } return f(t, p); }; }
T.sequences = (seed = 0) => Object.keys(SHOTS).filter((k) => k.startsWith('seq')).map((n) => {
  const p = P(), r = T.shotSim(n, seed ? { seed } : { noError: true });
  const moves = p.db.hist.map((h) => h.name).join('>') || 'none';
  if (r.error) return `${n.padEnd(15)} moves ${moves} | ${r.error} (${r.tech}/${r.phase})`;
  return `${n.padEnd(15)} moves ${moves.padEnd(22)} | ${r.tech.padEnd(10)} ${r.cat} ${r.pts}pt D${r.D} from ${p.sc.last?.startKind}${r.rhythm ? ' ' + r.rhythm : ''} | ${String(r.why).slice(0, 38)} -> ${r.outcome?.made ? 'MADE' : 'miss'} ${r.outcome?.kind}`;
});

// How differently athletes SHOOT (not just how often it goes in): same scenarios, seeded; per athlete
// the make %, the technique the situation became for them, release height, gather->release time.
T.compareShots = (ids = ['baseline', 'shooter-specialist', 'rim-finisher', 'inexperienced', 'tall-long-limited', 'extreme-tiny'], names = ['set15', 'set3', 'fade15', 'layup', 'layupWing', 'reverse'], n = 30) => {
  const out = {};
  for (const id of ids) {
    T.useProfile(id);
    const row = {};
    for (const nm of names) {
      let made = 0, att = 0, rel = 0, prep = 0; const techs = {};
      for (let k = 0; k < n; k++) {
        const r = T.shotSim(nm, { seed: k + 1 });
        if (r.error) continue;
        att++; if (r.outcome?.made) made++; rel += r.relZ; prep += r.prepT; techs[r.tech] = (techs[r.tech] || 0) + 1;
      }
      row[nm] = att ? `${((100 * made) / att).toFixed(0)}% rel ${(rel / att).toFixed(1)}ft prep ${(prep / att).toFixed(2)}s ${Object.keys(techs).join('/')}` : 'no shot';
    }
    out[id] = row;
  }
  T.useProfile('baseline');
  return out;
};

// ---------------------------------------------------------------- dunks (dunk/)
// Space while driving = dunk takeoff; K in the air = dunk if the hand can get over the rim (else a layup).
//   T.dunkSim('dkRun', { noError: true })      one dunk: technique, why, outcome, rim tilt, events
//   T.dunkBattery(['baseline'], ['dkRun','dkStand'], 100)
//   T.dunkPerfect()                            every reachable dunk with zero error must score
//   T.dunkReach()                              per athlete: standing reach, need, margins
const dkDrive = (pos, spaceAt, o = {}) => drive(pos, 0, { sprint: !!o.sprint, custom: (t, p) => {
  if (t < 0.02) { p.__a = null; p.__kT = null; p.__f = 0; }
  const D = Math.hypot(p.pos.x - H0.x, p.pos.y - H0.y), moves = [];
  if (!o.noSpace && !p.__j && D < spaceAt && p.grounded) { p.__j = t; moves.push('jump'); }
  if (p.__j && !p.grounded && p.__a == null) p.__a = t;
  if (p.__kT == null) {
    if (o.kOnly && D < o.kOnly) p.__kT = t;
    else if (o.kEarly && p.__j) p.__kT = p.__j + o.kEarly;
    else if (!o.kOnly && !o.kEarly && p.__a != null) p.__kT = p.__a + (o.kDelay ?? 0.06);
  }
  const press = !o.noK && p.__kT != null && t >= p.__kT;
  // arrows after takeoff: [{ rel, at, len }] (overlapping ones are held together: a roll / chord)
  const list = o.arrows || (o.arrow ? [{ rel: o.arrow, at: o.arrowAt ?? 0.05, len: 0.08 }] : []), keys = new Set();
  const head = Math.atan2(H0.y - p.pos.y, H0.x - p.pos.x), hand = p.move?.plan?.hand ?? p.dr.hand ?? p.d.hand;
  if (p.__a != null) for (const a of list) if (t - p.__a > a.at && t - p.__a < a.at + (a.len ?? 0.08)) for (const k of T.arrowFor(head, hand, a.rel)) keys.add(k);
  if (o.spinAt != null && p.__a != null && !p.__f && t - p.__a > o.spinAt) { p.__f = 1; moves.push('spin'); }
  return { speed: o.speed, moves, press, arrows: [...keys], hold: o.hold != null && press ? t - p.__kT < o.hold : undefined };
} });
Object.assign(SHOTS, {
  dkRun: dkDrive(at(34, 0), 12.5),
  dkSprint: dkDrive(at(40, 0), 14, { sprint: true }),
  dkWing: dkDrive(at(32, 40), 12),
  dkLeft: dkDrive(at(32, -40), 12),
  dkBaseline: dkDrive({ x: H0.x + 3.5, y: H0.y + 28 }, 11),
  dkSlow: dkDrive(at(26, 0), 7.5, { speed: 7 }),
  dkKEarly: dkDrive(at(34, 0), 12.5, { kEarly: 0.08 }),
  dkHang: dkDrive(at(34, 0), 12.5, { hold: 1.6 }),
  dkPower: dkDrive(at(34, 0), 12.5, { arrow: 'f' }),
  dkNoK: dkDrive(at(34, 0), 12.5, { noK: true }),
  dkKOnly: dkDrive(at(34, 0), 0, { noSpace: true, kOnly: 14 }),
  dkStand: { pos: at(3.2, 0), script: (t) => ({ moves: tap(t, 0.15, 0.02) ? ['jump'] : [], press: t >= 0.32 }) },
  dkStandClose: { pos: at(2.2, 25), script: (t) => ({ moves: tap(t, 0.15, 0.02) ? ['jump'] : [], press: t >= 0.32 }) },
  // ---- stage 2: arrows in the air shape it (relative to the run and the ball hand), F spins it
  dkTomahawk: dkDrive(at(34, 0), 12.5, { arrow: 'b', arrowAt: 0.02 }),
  dkCockBack: dkDrive(at(34, 0), 12.5, { arrows: [{ rel: 'b', at: 0.02, len: 0.45 }] }),
  dkClutch: dkDrive(at(34, 0), 12.5, { arrows: [{ rel: 'b', at: 0.02 }, { rel: 'b', at: 0.2 }] }),
  dkWindmill: dkDrive(at(38, 0), 13.5, { sprint: true, arrow: 's', arrowAt: 0.02 }),
  dkSwitch: dkDrive(at(34, 0), 12.5, { arrow: 'o', arrowAt: 0.02 }),
  dkLegs: dkDrive(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'o', at: 0.02 }, { rel: 'o', at: 0.2 }] }),
  dkScratch: dkDrive(at(34, 0), 12.5, { arrow: 'bs', arrowAt: 0.02 }),
  dkBehind: dkDrive(at(38, 0), 13.5, { sprint: true, arrow: 'bo', arrowAt: 0.02 }),
  dkSideArm: dkDrive(at(34, 0), 12.5, { arrow: 'fs', arrowAt: 0.02 }),
  dkLiberty: dkDrive(at(34, 0), 12.5, { arrow: 'fo', arrowAt: 0.02 }),
  dkExtend: dkDrive(at(34, 0), 12.5, { arrows: [{ rel: 'f', at: 0.02, len: 0.4 }] }),
  dkCradle: dkDrive(at(38, 0), 13.5, { sprint: true, arrows: [{ rel: 'b', at: 0.0, len: 0.3 }, { rel: 's', at: 0.14, len: 0.08 }] }),
  dk360: dkDrive(at(38, 0), 13.5, { sprint: true, spinAt: 0.0 }),
  dk360Wind: dkDrive(at(38, 0), 13.5, { sprint: true, spinAt: 0.0, arrow: 's', arrowAt: 0.02 }),
  dkBaseRev: dkDrive({ x: H0.x + 3.5, y: H0.y + 28 }, 11, { spinAt: 0.0 }),
  dkStandHang: { pos: at(3.2, 0), script: (t) => ({ moves: tap(t, 0.15, 0.02) ? ['jump'] : [], press: t >= 0.32, hold: t < 2.2 }) },
});
for (const k of Object.keys(SHOTS)) if (k.startsWith('dk') && !SHOTS[k].__w) { const f = SHOTS[k].script; SHOTS[k].__w = 1; SHOTS[k].script = (t, p) => { if (t < 0.02) { p.__j = 0; p.__a = null; p.__kT = null; } return f(t, p); }; }
// ---- dribble -> dunk: a move on the way in, then Space + K with no style arrow (the athlete picks)
const dkSeq = (rel, o = {}) => ({ pos: at(o.from ?? 30, o.ang ?? 0), script: (t, p) => {
  const D = Math.hypot(p.pos.x - H0.x, p.pos.y - H0.y), head = Math.atan2(H0.y - p.pos.y, H0.x - p.pos.x), dir = { x: Math.cos(head), y: Math.sin(head) }, moves = [];
  const t0 = o.at ?? 0.3;
  let arrows = [];
  if (rel === 'spin') { if (t > t0 && t < t0 + 0.28) arrows.push(...T.arrowFor(head, p.dr.hand, 'b')); if (t > t0 + 0.12 && t < t0 + 0.2) arrows.push(...T.arrowFor(head, p.dr.hand, 'o')); }
  else arrows = tapRel(t, t0, head, p, rel, o.len ?? 0.07);
  if (!p.__j && D < (o.spaceAt ?? 13) && p.grounded && t > t0 + 0.45) { p.__j = t; moves.push('jump'); }
  if (p.__j && !p.grounded && p.__a == null) p.__a = t;
  const press = p.__a != null && t >= p.__a + 0.06;
  return { dir, sprint: t > (o.sprintAt ?? 0.2), speed: o.speed, arrows, moves, press };
} });
Object.assign(SHOTS, {
  dkSeqCross: dkSeq('o', { sprintAt: 0.6 }), dkSeqSpin: dkSeq('spin', { speed: 10, sprintAt: 0.9 }), dkSeqBehind: dkSeq('bo', { len: 0.09 }),
  dkSeqInOut: dkSeq('s'), dkSeqHesi: dkSeq('f', { len: 0.2 }),
});
for (const k of ['dkSeqCross', 'dkSeqSpin', 'dkSeqBehind', 'dkSeqInOut', 'dkSeqHesi']) { const f = SHOTS[k].script; SHOTS[k].script = (t, p) => { if (t < 0.02) { p.__j = 0; p.__a = null; p.__kT = null; } return f(t, p); }; }
// which dribble move it was, and the dunk it flowed into (and why)
T.dunkSequences = (ids = ['dunk-contest', 'all-rounder-elite'], n = 6) => {
  const out = {};
  for (const id of ids) {
    T.useProfile(id);
    out[id] = ['dkSeqCross', 'dkSeqSpin', 'dkSeqBehind', 'dkSeqInOut', 'dkSeqHesi'].map((nm) => {
      const techs = {}; let moves = '', made = 0;
      for (let k = 1; k <= n; k++) { const r = T.dunkSim(nm, { seed: k }); moves = P().db.hist.map((h) => h.name).join('>') || 'none'; const tk = r.error ? 'no dunk: ' + r.error : r.tech; techs[tk] = (techs[tk] || 0) + 1; if (r.made) made++; }
      return `${nm.padEnd(12)} ${moves.padEnd(14)} ${made}/${n} | ${Object.entries(techs).map(([k, v]) => k.replace('dunk: ', '') + ':' + v).join(' ')}`;
    });
  }
  T.useProfile('baseline');
  return out;
};
T.dunkSim = (name, o = {}) => {
  const p = P(), g = game(), h = g.hoops.reduce((a, b) => (Math.hypot(b.x - H0.x, b.y - H0.y) < Math.hypot(a.x - H0.x, a.y - H0.y) ? b : a));
  const ev = [], prev = p.onDunk; let tilt = 0, hangT = 0, maxZ = 0, tk = null;
  for (const hp of g.hoops) hp.reset();          // (a still rim and net; a fresh stride cycle: repeatable runs)
  p.gaitS = null; p.hangState = null;
  // (an empty, neutral park unless the test sets the scene; the live crowd isn't touched)
  const env0 = p.sc.env, crowd0 = { ...g.crowd };
  p.sc.env = o.env || { people: [], crowd: { hype: 0, streak: 0, misses: 0 } };
  const log0 = p.sc.dunkLog; if (!o.keepLog) p.sc.dunkLog = [];        // (no 'variety' carry-over between tests)
  const t00 = p.time;
  p.onDunk = (pp, k, e) => { ev.push(`${k}@${(pp.time - t00).toFixed(2)}`); if (k === 'takeoff') tk = { x: pp.pos.x, y: pp.pos.y }; };
  const r = T.shotSim(name, { maxT: 7, ...o, each: (pp, gg, tt) => { tilt = Math.max(tilt, h.tilt); if (pp.hangState) hangT += 1 / 120; maxZ = Math.max(maxZ, pp.z); h.events.length = 0; } });
  p.onDunk = prev; p.sc.env = env0; Object.assign(g.crowd, crowd0); if (!o.keepLog) p.sc.dunkLog = log0;
  const last = p.sc.last || {};
  if (r.error) return { name, error: r.error, tech: r.tech, phase: r.phase, events: ev.join(' '), maxZ: +maxZ.toFixed(2), held: !!p.ball && p.grounded };
  return { name, tech: r.tech, why: r.why, made: !!r.outcome?.made, kind: r.outcome?.kind, wow: r.wow, cat: r.cat, rimDeg: +(tilt * 57.3).toFixed(1), hangT: +hangT.toFixed(2), maxZ: +maxZ.toFixed(2),
    takeoffD: tk ? +Math.hypot(tk.x - H0.x, tk.y - H0.y).toFixed(1) : null, feet: last.feet, margin: r.dunk?.margin != null ? +r.dunk.margin.toFixed(2) : null, events: ev.join(' '), landed: p.grounded && !p.down };
};
T.dunkPerfect = (names = Object.keys(SHOTS).filter((k) => k.startsWith('dk') && !k.startsWith('dkSeq'))) => names.map((n) => {
  const r = T.dunkSim(n, { noError: true });
  if (n === 'dkNoK') return `${n.padEnd(11)} ${r.error && r.held ? 'no K: came down holding the ball, OK' : 'WRONG ' + JSON.stringify(r)} (${r.events})`;
  return `${n.padEnd(11)} ${r.error ? 'ERROR ' + r.error + ' (' + r.tech + '/' + r.phase + ') ' + r.events : `${String(r.tech).padEnd(22)} ${r.made ? 'MADE' : 'MISS'} ${String(r.kind).padEnd(9)} feet ${r.feet} takeoff ${r.takeoffD}ft z${r.maxZ} rim ${r.rimDeg}deg hang ${r.hangT}s wow ${r.wow} ${r.landed ? 'landed' : 'NOT LANDED'}`}`;
});
T.dunkBattery = (ids = ['baseline'], names = ['dkRun', 'dkWing', 'dkStand', 'dkSlow'], n = 60) => {
  const out = {};
  for (const id of ids) {
    if (id !== 'current') T.useProfile(id);
    const row = {};
    for (const nm of names) {
      let made = 0, att = 0, dunks = 0; const kinds = {}, techs = {};
      for (let k = 0; k < n; k++) {
        const r = T.dunkSim(nm, { seed: k + 1 });
        if (r.error) { kinds.error = (kinds.error || 0) + 1; continue; }
        att++; if (r.made) made++; if (r.cat === 'dunk') dunks++;
        kinds[r.kind] = (kinds[r.kind] || 0) + 1; techs[r.tech] = (techs[r.tech] || 0) + 1;
      }
      row[nm] = { pct: att ? +((100 * made) / att).toFixed(1) : null, dunkPct: att ? +((100 * dunks) / att).toFixed(0) : null, att, techs, kinds };
    }
    out[id] = row;
  }
  if (!ids.includes('current')) T.useProfile('baseline');
  return out;
};
T.dunkSheet = (name, o = {}) => T.shotSheet(name, { every: 3, frames: 24, w: 96, h: 110, file: 'dunk_' + name, ...o });
