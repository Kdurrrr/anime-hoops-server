// The buzzer beater's state machine (anim/buzzer.js; presentation only):
//   node tools/anime-test.mjs buzzer
// What it must show: it starts only for a shot in the air in the last CFG.window seconds (or in 'ending'), the
// playback speed goes down and always comes back to exactly 1, a make and a miss both end it, a held or judged ball
// never starts it, and a stuck shot hits the safety stop.
import { createBuzzerLogic, CFG } from '../anim/buzzer.js';

const hoop = { x: 71, y: 91 };
const mkMatch = (o = {}) => ({ rules: { clock: 440 }, sudden: false, state: 'live', clock: 1.5, score: [20, 20], teamOf: (p) => p.team, ...o });
const mkBall = (o = {}) => ({ x: 50, y: 91, z: 9, vx: 14, vy: 0, vz: 6, heldBy: null, shot: { hoop, by: { team: 0 }, matchPts: 2 }, ...o });
const run = (L, env, n, dt = 1 / 60, each) => { for (let i = 0; i < n; i++) { L.step(dt, { ...env, scored: false }); each?.(i); } };

export const tests = {
  // off outside the last seconds, on inside them, and in 'ending'
  trigger() {
    const early = createBuzzerLogic(); run(early, { match: mkMatch({ clock: 30 }), balls: [mkBall()], hoops: [hoop] }, 30);
    const late = createBuzzerLogic(); run(late, { match: mkMatch({ clock: CFG.window - 0.1 }), balls: [mkBall()], hoops: [hoop] }, 30);
    const ending = createBuzzerLogic(); run(ending, { match: mkMatch({ state: 'ending', clock: 0 }), balls: [mkBall()], hoops: [hoop] }, 30);
    const held = createBuzzerLogic(); run(held, { match: mkMatch(), balls: [mkBall({ heldBy: {} })], hoops: [hoop] }, 30);
    const judged = createBuzzerLogic(); run(judged, { match: mkMatch(), balls: [mkBall({ shot: { hoop, judged: true } })], hoops: [hoop] }, 30);
    const noClock = createBuzzerLogic(); run(noClock, { match: mkMatch({ rules: { clock: 0 } }), balls: [mkBall()], hoops: [hoop] }, 30);
    const ok = early.state.phase === 'off' && early.state.slow === 1 && late.state.phase === 'flight' && late.state.slow < 0.6
      && ending.state.phase === 'flight' && held.state.phase === 'off' && judged.state.phase === 'off' && noClock.state.phase === 'off';
    return { ok, early: early.state.phase, late: [late.state.phase, +late.state.slow.toFixed(3)], ending: ending.state.phase, held: held.state.phase, judged: judged.state.phase, noClock: noClock.state.phase };
  },
  // flight -> drop near the rim -> made -> off, and the speed is back at exactly 1
  made() {
    const L = createBuzzerLogic(), m = mkMatch(), b = mkBall(), env = { match: m, balls: [b], hoops: [hoop] };
    run(L, env, 40); const flight = L.state.phase, sFlight = L.state.slow;
    b.x = hoop.x - 3; b.vz = -8; run(L, env, 40); const drop = L.state.phase, sDrop = L.state.slow;
    b.shot.judged = true; L.step(1 / 60, { ...env, scored: true }); const made = L.state.phase;
    let minSlow = 1; run(L, env, 60 * 4, 1 / 60, () => { minSlow = Math.min(minSlow, L.state.slow); });
    const ok = flight === 'flight' && drop === 'drop' && sDrop < sFlight && made === 'made' && L.state.phase === 'off' && L.state.slow === 1 && L.state.stake === 'win';
    return { ok, flight, drop, made, end: L.state.phase, slow: [+sFlight.toFixed(3), +sDrop.toFixed(3), L.state.slow], stake: L.state.stake };
  },
  // a miss ends it sooner; what the shot is worth: a win when tied, a tie when 2 down with a 2, nothing when 5 down
  missAndStake() {
    const L = createBuzzerLogic(), b = mkBall(), env = { match: mkMatch({ score: [18, 20] }), balls: [b], hoops: [hoop] };
    run(L, env, 30); const stakeTie = L.state.stake;
    b.shot.judged = true; run(L, env, 2); const miss = L.state.phase;
    run(L, env, 60 * 2);
    const far = createBuzzerLogic(); run(far, { match: mkMatch({ score: [15, 20] }), balls: [mkBall()], hoops: [hoop] }, 5);
    const three = createBuzzerLogic(); run(three, { match: mkMatch({ score: [18, 20] }), balls: [mkBall({ shot: { hoop, by: { team: 0 }, matchPts: 3 } })], hoops: [hoop] }, 5);
    const ok = stakeTie === 'tie' && miss === 'miss' && L.state.phase === 'off' && L.state.slow === 1 && far.state.stake === null && three.state.stake === 'win';
    return { ok, stakeTie, miss, end: L.state.phase, slow: L.state.slow, far: far.state.stake, three: three.state.stake };
  },
  // a shot that never gets judged: the safety stop, and the speed returns
  safety() {
    const L = createBuzzerLogic(), env = { match: mkMatch({ state: 'ending', clock: 0 }), balls: [mkBall()], hoops: [hoop] };
    let t = 0, offAt = null;
    for (let i = 0; i < 60 * 14; i++) { L.step(1 / 60, { ...env, scored: false }); t += 1 / 60; if (i > 10 && L.state.phase === 'off' && offAt == null) offAt = t; if (offAt != null) env.balls = []; }
    const ok = offAt != null && offAt <= CFG.maxReal + 0.2 && L.state.slow === 1;
    return { ok, offAt: offAt && +offAt.toFixed(2), slow: L.state.slow };
  },
};
