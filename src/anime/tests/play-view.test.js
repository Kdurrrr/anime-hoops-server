// The play layer's presentation (A8; directive 07 §29-30; docs/anime/play-view.md):
//   node tools/anime-test.mjs play-view
// The view (src/anime/play/view) is installed headless on a fake canvas, together with the real fx/ toolkit and anim/
// poses, and every draw hook runs every frame. What it must show:
//   - presentation never changes the sim: the trace hash is the same with the view on and off (1v1 and 5v5);
//   - it reacts to every play event it is meant to (dribble burst, steals, ankle breaks, blocks, shots, fakes, fades,
//     dunks, passes, requests, possession) without an error;
//   - the ball sits in the posed hand: it crosses sides in a crossover, rises with a shot, goes over the head on a dunk;
//   - the HUD: charges (Zone-raised max), failed-action reasons, the scoreboard and clock of a team match;
//   - the level table (ordinary play never above Level 2) and the crowd budgets in 5v5, with the measured frame cost.
// Global shims (document, addEventListener) are installed per test and removed afterwards.
import { makeSim } from './harness.js';
import { install as installView } from '../play/view/index.js';
import { LEVELS, ACTION_LEVEL, crowdFactor, applyCrowd, restoreCrowd } from '../play/view/levels.js';
import { FAKE_TOP } from '../play/view/poses.js';
import { createFx, Q } from '../fx/index.js';
import { BUDGETS } from '../fx/quality.js';
import { attachAnim } from '../anim/index.js';
import { EV, ACT, REASON } from '../play/contracts.js';

const NO_STOP = { stopAtOver: false };

// ---------------------------------------------------------------- a fake 2D canvas: every call and property is a no-op
function stub() {
  const store = {};
  const f = function () {};
  const P = new Proxy(f, {
    get(t, k) {
      if (k in store) return store[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then' || k === Symbol.iterator) return undefined;
      if (k === 'width' || k === 'height') return 8;
      return P;
    },
    set(t, k, v) { store[k] = v; return true; },
    apply() { return P; },
  });
  return P;
}
function shim() {
  const saved = { document: globalThis.document, add: globalThis.addEventListener, rem: globalThis.removeEventListener };
  globalThis.document = { createElement: () => stub(), addEventListener() {}, removeEventListener() {}, hidden: false };
  if (!globalThis.addEventListener) globalThis.addEventListener = () => {};
  if (!globalThis.removeEventListener) globalThis.removeEventListener = () => {};
  return () => {
    if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document;
    if (saved.add === undefined) delete globalThis.addEventListener; else globalThis.addEventListener = saved.add;
    if (saved.rem === undefined) delete globalThis.removeEventListener; else globalThis.removeEventListener = saved.rem;
  };
}

// the page's window.anime, as far as fx/, anim/ and the view read it
async function withView(sim, fn) {
  const unshim = shim();
  let pv = null, fx = null;
  try {
    let drawPlayers = null;
    try { ({ drawPlayers } = await import('../../draw-player.js')); } catch { drawPlayers = null; }
    const ctx = stub(), lctx = stub(), cam = { x: 0, y: 0 };
    const anime = {
      hooks: sim.hooks, world: sim.world, ctx, lctx, cam, W: 480, H: 270, ear: { x: 0, y: 0 },
      engine: { drawPlayers, PPF: 8 },
      get player() { return sim.you; }, get match() { return sim.match; },
    };
    fx = createFx({ getCam: () => anime.cam, getW: () => anime.W, getH: () => anime.H, ctx, lctx, PPF: 8, drawPlayers });
    fx.install(anime);
    attachAnim(anime);
    pv = installView(sim.play, { world: sim.world, view: anime });
    const H = sim.hooks, run = (list, ...a) => { for (const f of list) f(...a); };
    // one rendered frame, the way main.js render() calls the hooks (camera on you)
    const draw = () => {
      const you = sim.you;
      if (you) { cam.x = Math.round(you.pos.x * 8 - 240); cam.y = Math.round(you.pos.y * 8 - 135 - 22); anime.ear.x = you.pos.x; anime.ear.y = you.pos.y; }
      run(H.draw.ground, ctx, cam, null);
      const rigs = sim.world.athletes.filter((a) => a.J?.head);
      run(H.draw.under, ctx, rigs, cam);
      run(H.draw.over, ctx, rigs, cam);
      run(H.draw.air, ctx, cam, null);
      run(H.draw.screen, ctx, 480, 270);
      pv.hud.draw(ctx, 480, 270);
      run(H.post, ctx, 480, 270);
    };
    return await fn({ pv, fx, anime, draw });
  } finally {
    pv?.dispose();
    fx?.uninstall();
    unshim();
  }
}

// the trace: every athlete's position, height and ball, every free ball, the score (play-core's recipe)
function hasher() {
  let h = 0x811c9dc5 >>> 0;
  const mix = (v) => { h ^= (Math.round(v * 1e4) | 0); h = Math.imul(h, 0x01000193) >>> 0; };
  return {
    frame(s) {
      for (const a of s.world.athletes) { mix(a.pos.x); mix(a.pos.y); mix(a.z || 0); mix(a.ball ? 1 : 0); }
      for (const b of s.balls) { mix(b.x); mix(b.y); mix(b.z); }
      const sc = s.match?.score; mix(Array.isArray(sc) ? sc[0] : sc?.human ?? -1); mix(Array.isArray(sc) ? sc[1] : sc?.ai ?? -1);
    },
    get hex() { return h.toString(16); },
  };
}
async function trace(opts, secs, withV) {
  const sim = await makeSim(opts);
  try {
    const H = hasher();
    if (!withV) { sim.run(secs, (s) => H.frame(s), NO_STOP); return { hash: H.hex, frames: sim.frames }; }
    return await withView(sim, async ({ pv, fx, draw }) => {
      let maxP = 0, maxAura = 0;
      const t0 = performance.now();
      sim.run(secs, (s) => { H.frame(s); draw(); const c = fx.counts(); maxP = Math.max(maxP, c.particles); maxAura = Math.max(maxAura, Q.budget.auraParticles); }, NO_STOP);
      const wall = performance.now() - t0, f = Math.max(1, pv.stats.frames), T = pv.stats.total;
      return {
        hash: H.hex, frames: sim.frames, errors: pv.errors.slice(0, 3), events: Object.values(pv.stats.events).reduce((a, b) => a + b, 0),
        seen: { bursts: pv.stats.bursts, steals: pv.stats.steals, ankles: pv.stats.ankles, blocks: pv.stats.blocks, dunks: pv.stats.dunks, possessions: pv.stats.possessions },
        viewMs: +((T.frame + T.ground + T.air + T.hud) / f).toFixed(4), fxMs: +(fx.stats.update + fx.stats.ground + fx.stats.under + fx.stats.over + fx.stats.air + fx.stats.screen).toFixed(4),
        wallMsPerFrame: +(wall / sim.frames).toFixed(3), split: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +(v / f).toFixed(4)])), maxParticles: maxP, particleCap: Q.budget.particles, dropped: fx.counts().dropped, auraPerPlayer: maxAura, crowd: pv.crowd,
      };
    });
  } finally { sim.dispose(); }
}

export const tests = {
  // presentation never changes the sim: 1v1 (the legacy bridge AI presses dribbles, steals, shots) with the view and
  // all of fx/ and anim/ drawing every frame, against the same seed without them
  async sameTraceWithView1v1() {
    const opts = { seed: 3, mode: '1v1', you: { brain: 'ai' }, play: true };
    const off = await trace(opts, 20, false), on = await trace(opts, 20, true);
    const ok = off.hash === on.hash && off.frames === on.frames && on.errors.length === 0 && on.events > 0;
    return { ok, off: off.hash, on: on.hash, frames: on.frames, events: on.events, seen: on.seen, errors: on.errors, viewMs: on.viewMs };
  },

  // the same in 5v5 (A7's match, ten athletes), plus the crowd budgets and the frame cost
  async sameTraceWithView5v5() {
    const opts = { seed: 4, mode: '5v5', you: { brain: 'ai' }, play: true };
    const off = await trace(opts, 12, false), on = await trace(opts, 12, true);
    const base = BUDGETS[Q.quality].auraParticles;
    const ok = off.hash === on.hash && on.errors.length === 0 && on.crowd === 10 && on.auraPerPlayer === Math.round(base * crowdFactor(10))
      && on.maxParticles <= on.particleCap && Q.budget === BUDGETS[Q.quality];
    return { ok, off: off.hash, on: on.hash, frames: on.frames, events: on.events, seen: on.seen, errors: on.errors, perf: { viewMs: on.viewMs, split: on.split, fxMs: on.fxMs, wallMsPerFrame: on.wallMsPerFrame, maxParticles: on.maxParticles, cap: on.particleCap, dropped: on.dropped, auraPerPlayer: on.auraPerPlayer, auraBase: base }, restored: Q.budget === BUDGETS[Q.quality] };
  },

  // the evasive dribble: a burst pose, the protection cue for its window, the charge spent on the HUD; then at zero
  // charges the refusal shows its reason
  async dribbleBurstAndCharges() {
    const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
    try {
      return await withView(sim, async ({ pv, anime, draw }) => {
        sim.run(0.5, () => draw(), NO_STOP);
        const max = pv.hud.charges.state().max;
        const r = sim.play.dribble.evade(sim.you, { dir: 'left' });
        let pose = null, prot = false;
        sim.run(0.6, () => { draw(); pose = pose || anime.anim.currentPose(sim.you); prot = prot || pv.readability.isProtected(sim.you); }, NO_STOP);
        const after = pv.hud.charges.state();
        sim.play.dribble.set(sim.you, 0);
        sim.run(0.1, () => draw(), NO_STOP);
        const r2 = sim.play.dribble.evade(sim.you, { dir: 'right' });
        sim.run(0.1, () => draw(), NO_STOP);
        const f = pv.hud.fails.state();
        // a Zone-raised max (status pp.dribble.charges): the HUD shows the extra pip in the Zone colour
        const ok = r.ok && pose === 'play.burst' && prot && pv.stats.bursts === 1 && after.n === max - 1 && !r2.ok && f.reason === REASON.NO_CHARGES && f.showing && pv.errors.length === 0;
        return { ok, evade: r.ok, pose, protectedCue: prot, bursts: pv.stats.bursts, charges: { max, after: after.n }, refused: r2.reason, fail: f, errors: pv.errors };
      });
    } finally { sim.dispose(); }
  },

  // every other reaction, from synthetic bus events (they change nothing in the sim): steal (success, whiff,
  // refused), ankle break down/up, a block at its contact point, a shot with its fade, a pump fake continuing the
  // prep, a dunk (takeoff, rim), a pass highlight, a request, a catch, an interception, a change of possession
  async reactsToPlayEvents() {
    const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
    try {
      const you = sim.you, opp = sim.add({ name: 'Def', x: you.pos.x + 3, y: you.pos.y, brain: 'idle' });
      return await withView(sim, async ({ pv, anime, draw }) => {
        const A = anime.anim, play = sim.play, em = (type, e) => play.emit(type, e), step = (s = 0.05) => sim.run(s, () => draw(), NO_STOP);
        const at = (p, z = 4) => ({ x: p.pos.x, y: p.pos.y, z });
        const got = {};
        step();
        em(EV.ACT_START, { who: opp, act: ACT.STEAL, args: {} }); step(); got.reach = A.currentPose(opp);
        em(EV.STEAL, { who: opp, target: you, result: 'steal', side: 'front' }); step(); got.secure = A.currentPose(opp);
        em(EV.STEAL, { who: opp, target: null, result: 'whiff' }); step();
        em(EV.STEAL, { who: opp, target: you, result: 'refused' }); step();
        em(EV.ANKLE, { who: opp, by: you, cause: 'failedStealAnkle', dur: 2, state: 'down' }); step(); got.ankleMark = !!pv.readability.ankleOf(opp);
        em(EV.ANKLE, { who: opp, by: you, cause: 'failedStealAnkle', state: 'up' }); step(); got.ankleClear = !pv.readability.ankleOf(opp);
        em(EV.LOOSE, { who: opp, why: 'block', at: { x: you.pos.x, y: you.pos.y, z: 9.5 } }); step(); got.swat = A.currentPose(opp);
        em(EV.BLOCK, { who: opp, target: you }); step();                                   // the same block reported twice: one impact
        em(EV.ACT_START, { who: you, act: ACT.SHOOT, args: {} }); step(0.05); got.prep = A.currentPose(you);
        em(EV.ACT_START, { who: you, act: ACT.PUMP_FAKE, args: {} }); step(); got.fake = A.currentPose(you);
        const fakeRun = A.posing(you) && got.fake === 'play.pumpFake';
        em(EV.ACT_START, { who: you, act: ACT.SHOOT, args: { fade: { x: -1, y: 0 } } }); step(0.05);
        em(EV.BALL_RELEASE, { who: you, kind: 'shot', ball: { ...at(you, 7), vx: 0, vy: 0 } }); step(); got.fade = A.currentPose(you);
        em(EV.ACT_START, { who: you, act: ACT.SHOOT, args: {} }); step(0.05);                // A5's fade: 'left' of the aim
        em('play:shoot.decide', { who: you, as: 'shot', fade: 'left' }); step();
        em(EV.BALL_RELEASE, { who: you, kind: 'shot', ball: { ...at(you, 7), vx: 0, vy: 0 } }); step(); got.fadeA5 = A.currentPose(you);
        em(EV.ACT_START, { who: you, act: ACT.DUNK, args: {} }); step(); got.gather = A.currentPose(you);
        em(EV.ACT_PHASE, { who: you, act: ACT.DUNK, phase: 'rise', dur: 0.4 }); step();
        em(EV.ACT_PHASE, { who: you, act: ACT.DUNK, phase: 'finish', dur: 0.2 }); step(); got.rimBeforeSlam = pv.stats.dunks;
        em('play:finish.rim', { who: you, kind: 'dunk', ok: true }); step(); got.rimAfterSlam = pv.stats.dunks;   // A5's slam
        em(EV.BALL_SCORE, { who: you, ball: at(you, 10), pts: 2 }); step();                // the rim frame already showed: no second
        em(EV.HIGHLIGHT, { who: you, target: opp }); step();
        em(EV.PASS_REQUEST, { who: opp, until: play.now() + 1, state: 'on' }); step(); got.request = pv.readability.requestOf(opp) != null && A.currentPose(opp) === 'play.request';
        em(EV.PASS_CATCH, { who: opp, from: you, flightT: 0.4 }); step(); got.catch = A.currentPose(opp);
        em(EV.PASS_INTERCEPT, { who: opp, from: you, to: null, ball: at(opp) }); step();
        em(EV.TRANSFER, { who: opp, from: you, how: 'steal', teamChange: true }); step();
        em(EV.ACT_FAIL, { who: you, act: ACT.PASS, reason: REASON.NO_HIGHLIGHT }); step(); got.fail = pv.hud.fails.state().reason;
        step(0.6);
        const S = pv.stats;
        const ok = got.reach === 'reachSteal' && got.secure === 'play.secure' && got.ankleMark && got.ankleClear && got.swat === 'play.swat'
          && got.prep === 'play.shotPrep' && fakeRun && got.fade === 'play.fade' && got.fadeA5 === 'play.fade' && got.rimBeforeSlam === 0 && got.rimAfterSlam === 1 && got.gather === 'play.dunk' && got.request && got.catch === 'play.catch'
          && got.fail === REASON.NO_HIGHLIGHT && S.steals.steal === 1 && S.steals.whiff === 1 && S.steals.refused === 1 && S.ankles === 1 && S.blocks === 1
          && S.dunks === 1 && S.fades === 2 && S.fakes === 1 && S.possessions === 1 && pv.errors.length === 0;
        return { ok, got, stats: { steals: S.steals, ankles: S.ankles, blocks: S.blocks, dunks: S.dunks, fades: S.fades, fakes: S.fakes, possessions: S.possessions }, errors: pv.errors };
      });
    } finally { sim.dispose(); }
  },

  // the ball in the posed hand (§29.2): a crossover moves the drawn ball to the other side of the body, a release
  // lifts it with the shooting hand, a dunk takes it over the head (the real ball is the engine's: the hash tests pin it)
  async ballFollowsTheHand() {
    const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
    try {
      return await withView(sim, async ({ anime, draw }) => {
        const A = anime.anim, p = sim.you;
        sim.run(0.5, () => draw(), NO_STOP);
        if (!p.ball) return { ok: false, why: 'no ball' };
        const side = (b) => { const f = p.bodyFacing ?? p.facing ?? 0; return (b.x - p.pos.x) * -Math.sin(f) + (b.y - p.pos.y) * Math.cos(f); };
        const lat0 = side(p.ball), s = lat0 >= 0 ? 1 : -1;
        A.pose(p, 'play.burst', 0.6, { dir: (p.facing ?? 0) - s * Math.PI / 2, side: s, kind: 'cross' });
        sim.run(0.3, () => draw(), NO_STOP);
        const q = A.rigFor(p), latX = side(q.ball || p.ball);
        A.clearPose(p, { immediate: true });
        A.pose(p, 'play.release', 0.6, { side: s });
        sim.run(0.15, () => draw(), NO_STOP);
        const zRel = (A.rigFor(p).ball || p.ball).z - p.ball.z;
        A.clearPose(p, { immediate: true });
        A.pose(p, 'play.dunk', 0.6, { side: s, stage: 'rise' });
        // (an idle holder keeps bouncing the ball: the drawn ball rides the hand only while the hand has it)
        let zDunk = -Infinity, head = 0, held = 0;
        sim.run(0.3, () => { draw(); const qd = A.rigFor(p); if (qd !== p && qd.ball && qd.ball !== p.ball) { held++; if (qd.ball.z > zDunk) { zDunk = qd.ball.z; head = qd.J?.head?.z ?? 0; } } }, NO_STOP);
        A.clearPose(p, { immediate: true });
        const ok = Math.sign(latX) === -s && Math.abs(latX) > 0.4 && zRel > 1 && held > 0 && zDunk > head;
        return { ok, before: +lat0.toFixed(2), crossed: +latX.toFixed(2), releaseLift: +zRel.toFixed(2), dunkBall: +zDunk.toFixed(2), head: +head.toFixed(2), heldFrames: held, fakeTop: FAKE_TOP };
      });
    } finally { sim.dispose(); }
  },

  // the pump fake's first frames are the shot's (§13: a defender can't tell them apart until FAKE_TOP)
  async pumpFakeMatchesShot() {
    const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
    try {
      return await withView(sim, async ({ anime, draw }) => {
        const A = anime.anim, p = sim.you;
        sim.run(0.3, () => draw(), NO_STOP);
        const handsAt = (name, secs) => {
          A.clearPose(p, { immediate: true });
          A.pose(p, name, 1, { side: 1, in: 0 });
          const out = [];
          sim.run(secs, () => { draw(); const q = A.rigFor(p), f = p.bodyFacing ?? p.facing ?? 0, c = Math.cos(f), s = Math.sin(f); out.push([-1, 1].map((k) => { const h = q.J.hand[k]; const dx = h.x - p.pos.x, dy = h.y - p.pos.y; return [dx * c + dy * s, -dx * s + dy * c, h.z - (p.z || 0)]; })); }, NO_STOP);
          return out;
        };
        const early = Math.floor(FAKE_TOP * 60) - 1;
        const shot = handsAt('play.shotPrep', 0.4), fake = handsAt('play.pumpFake', 0.4);
        A.clearPose(p, { immediate: true });
        let maxEarly = 0, late = 0;
        for (let i = 0; i < Math.min(shot.length, fake.length); i++) {
          let d = 0; for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) d = Math.max(d, Math.abs(shot[i][k][j] - fake[i][k][j]));
          if (i < early) maxEarly = Math.max(maxEarly, d); else late = Math.max(late, d);
        }
        const ok = maxEarly < 0.15 && late > 0.5;
        return { ok, framesCompared: early, maxEarlyDiffFt: +maxEarly.toFixed(3), maxLateDiffFt: +late.toFixed(3) };
      });
    } finally { sim.dispose(); }
  },

  // the scoreboard and clock of a team match read AnimeMatch.hudState; team markers come from teams.identity
  async scoreboardAndTeams() {
    const sim = await makeSim({ seed: 5, mode: '5v5', you: { brain: 'ai' }, play: true });
    try {
      return await withView(sim, async ({ pv, draw }) => {
        sim.run(4, () => draw(), NO_STOP);
        const s = pv.hud.scoreboard.state(), m = sim.match;
        const mates = sim.world.athletes.filter((a) => a !== sim.you && sim.play.teams.teamOf(a) === sim.play.teams.teamOf(sim.you)).length;
        const ok = !!s && s.clock === m.clockText() && s.home === m.score[0] && s.away === m.score[1] && s.cols[0] === sim.play.teams.colors()[0] && mates === 4 && pv.errors.length === 0;
        return { ok, board: s, mates, errors: pv.errors };
      });
    } finally { sim.dispose(); }
  },

  // the hierarchy: levels 0-6, caps never shrinking up the ladder, ordinary play at most Level 2, no screen-wide frame
  // or hit-stop below Level 5; the crowd factor and the budget swap restore exactly
  levelsAndCrowd() {
    const keys = ['particles', 'rings', 'ghosts', 'impulse', 'shake', 'gain'];
    const mono = LEVELS.every((L, i) => i === 0 || keys.every((k) => L[k] >= LEVELS[i - 1][k]));
    const ordinary = Math.max(...Object.values(ACTION_LEVEL));
    const noBig = LEVELS.filter((L) => L.level < 5).every((L) => !L.lines && L.hitStop === 0);
    const base = BUDGETS[Q.quality];
    applyCrowd(10); const crowd = Q.budget.auraParticles;
    restoreCrowd(); const back = Q.budget === base;
    const ok = LEVELS.length === 7 && LEVELS.every((L, i) => L.level === i) && mono && ordinary <= 2 && noBig
      && crowdFactor(2) === 1 && crowdFactor(10) < crowdFactor(6) && crowd === Math.round(base.auraParticles * crowdFactor(10)) && back;
    return { ok, mono, ordinary, noBig, crowd, base: base.auraParticles, back };
  },

  // dispose takes everything back: hooks, listeners, budgets
  async disposeIsClean() {
    const sim = await makeSim({ seed: 7, mode: 'practice', you: { brain: 'idle' }, play: true });
    try {
      const before = { frame: sim.hooks.frame.length, ground: sim.hooks.draw.ground.length, air: sim.hooks.draw.air.length };
      const unshim = shim();
      let pv;
      try {
        pv = installView(sim.play, { world: sim.world, view: { hooks: sim.hooks, get player() { return sim.you; } } });
        sim.run(0.2, null, NO_STOP);
        pv.dispose();
      } finally { unshim(); }
      const n0 = Object.values(pv.stats.events).reduce((a, b) => a + b, 0);
      sim.play.emit(EV.STEAL, { who: sim.you, result: 'whiff' });
      const n1 = Object.values(pv.stats.events).reduce((a, b) => a + b, 0);
      const after = { frame: sim.hooks.frame.length, ground: sim.hooks.draw.ground.length, air: sim.hooks.draw.air.length };
      const ok = JSON.stringify(before) === JSON.stringify(after) && n0 === n1 && Q.budget === BUDGETS[Q.quality];
      return { ok, before, after, events: [n0, n1] };
    } finally { sim.dispose(); }
  },
};
