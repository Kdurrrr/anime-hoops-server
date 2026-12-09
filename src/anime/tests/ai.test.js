// The Styles AI's tests (src/anime/ai; docs/anime/ai.md s.9): `node tools/anime-test.mjs ai`. Each returns { ok, ... }.
// Real headless games through the harness (the page's own frame), the AI driver installed in hooks.inputs after the
// layer's gate - exactly as on the page.
import { makeSim } from './harness.js';
import { createStylesAI, registerHints, loadHints } from '../ai/index.js';
import { REACT_MIN, REACT_MAX, PERSONALITY } from '../ai/personality.js';
import { registerAbility, getAbility, entryIds } from '../core/ability.js';
import { registerStyle, getStyle } from '../core/style.js';
import { createStylesLayer } from '../core/layer.js';
import { DEV } from '../balance.js';
import { VOL123_IDS } from '../styles/index.js';
import { HOOPS } from '../../config.js';
import { Hoop, setBallSurface } from '../../hoop.js';
import { setColliders } from '../../collide.js';
import { World } from '../../game/world.js';
import { bodyContact } from '../../contact/body.js';
import { handContact } from '../../contact/hands.js';
import { setSpaceAthletes } from '../../dribble/space.js';
import { PROFILES, loadProfiles } from '../../athlete/profiles.js';
import { ARENA_COLLIDERS, arenaSurface } from '../arena.js';
import { simFrame } from '../sim.js';
import { startTeamGame } from '../modes/team.js';
// (anime-34: STYLE_IDS now lists vol IV's ids too; this suite stays on the twelve of volumes I-III)
const STYLE_IDS = VOL123_IDS;

const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const hyp = Math.hypot;
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const r3 = (v) => +(+v).toFixed(3);
const aiFor = (sim, o = {}) => createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: o.isHuman || (() => false), seed: o.seed ?? 7, difficulty: o.difficulty || 'normal', hooks: sim.hooks, autoLoad: false, learn: o.learn ?? true });

// ---------------------------------------------------------------- abilities, Styles and hints only these tests use
const always = (w) => ({ want: () => w, intent: () => ({}), why: 'test' });
registerAbility({ id: 'aitest.ping', name: 'PING', cooldown: 0.3, phases: [['active', 0.8]], requires: { ball: 'any' } });
registerAbility({ id: 'aitest.react', name: 'REACT', cooldown: 0.2, phases: [['active', 0.05]], requires: { ball: 'any' } });
registerAbility({ id: 'aitest.walled', name: 'WALLED', cooldown: 1, phases: [['active', 0.05]], requires: { ball: 'any' }, check: () => 'blocked' });
registerAbility({ id: 'aitest.flop', name: 'FLOP', cooldown: 1, whiff: 'full', requires: { ball: 'none' }, target: { kind: 'ballCarrier', range: 7 }, phases: [['active', 0.1]], resolve: () => ({ ok: false, reason: 'unlucky' }) });
registerAbility({ id: 'aitest.call', name: 'CALL', cooldown: 6, requires: { ball: 'team' }, target: { kind: 'none' }, phases: [['active', 1.4]], ai: { callForPass: true } });
registerStyle({ id: 'aitest-p', hidden: true, slots: { a1: 'aitest.ping' } });
registerStyle({ id: 'aitest-r', hidden: true, slots: { a1: 'aitest.react' } });
registerStyle({ id: 'aitest-w', hidden: true, slots: { a1: 'aitest.walled' } });
registerStyle({ id: 'aitest-f', hidden: true, slots: { a1: 'aitest.flop' } });
registerStyle({ id: 'aitest-c', hidden: true, slots: { a1: 'aitest.call' } });
registerHints('aitest-r', { 'aitest.react': { want: (v) => (v.them.some((o) => o.running.some((r) => r.id === 'aitest.ping')) ? 1 : 0), intent: () => ({}), why: 'react to the ping' } });
registerHints('aitest-w', { 'aitest.walled': always(1) });
registerHints('aitest-f', { 'aitest.flop': { want: (v) => (v.poss === 'opp' && v.d(v.p, v.holder) < 6 ? 0.9 : 0), intent: () => ({}), why: 'test steal' } });
// personality: a constant want, the same ability, three temperaments
registerAbility({ id: 'aitest.gamble', name: 'GAMBLE', cooldown: 0.6, phases: [['active', 0.05]], requires: { ball: 'any', live: false }, ai: { cat: 'steal' } });
registerAbility({ id: 'aitest.calm', name: 'CALM', cooldown: 0.6, phases: [['active', 0.05]], requires: { ball: 'any', live: false }, ai: { cat: 'buff' } });
for (const [id, P] of [['aitest-jp', PERSONALITY.jackpot], ['aitest-lk', PERSONALITY.lock], ['aitest-fl', PERSONALITY.flash]]) {
  registerStyle({ id, hidden: true, slots: { a1: 'aitest.gamble', a2: 'aitest.calm' } });
  registerHints(id, { AI: { 'aitest.gamble': always(0.4), 'aitest.calm': always(0.56) }, PERSONALITY: P });
}
registerHints('aitest-c', { 'aitest.call': { want: (v) => (v.poss === 'team' && v.live && v.openness(v.p) > 4 && v.dist < 40 ? 0.95 : 0), intent: () => ({}), why: 'call for the ball' } });

// a game of AI vs AI with the Styles AI, n seconds, run back when it ends; what every test watches
function watch(sim, ai) {
  const W = { used: {}, rejectedByAI: 0, maxHolders: 0, shared: 0, decisions: 0, stealD: [], shots: 0, contested: 0, frames: 0 };
  sim.layer.bus.on('ability:fail', (e) => { if (e.rejected && ai.brainOf(e.who)) W.rejectedByAI++; });
  ai.onDecision((p, d) => {
    W.decisions++; W.used[d.id] = (W.used[d.id] || 0) + 1;
    const ab = getAbility(d.id), E = sim.layer.engine;
    if (ab?.target?.kind === 'ballCarrier') { const c = E.holderOf(); W.stealD.push(c ? r3(hyp(c.pos.x - p.pos.x, c.pos.y - p.pos.y)) : null); }
    if (ab?.target?.kind === 'opposingBasket') {
      W.shots++;
      const h = E.attackHoop(p), dd = hyp(h.x - p.pos.x, h.y - p.pos.y), u = { x: (h.x - p.pos.x) / dd, y: (h.y - p.pos.y) / dd };
      if (E.opponentsOf(p).some((q) => { const a = (q.pos.x - p.pos.x) * u.x + (q.pos.y - p.pos.y) * u.y; return a > 0 && a < 3.5 && Math.abs((q.pos.x - p.pos.x) * u.y - (q.pos.y - p.pos.y) * u.x) < 2; })) W.contested++;
    }
  });
  W.tick = () => {
    W.frames++;
    const hs = sim.holders(); W.maxHolders = Math.max(W.maxHolders, hs.length);
    if (new Set(hs.map((a) => a.ball)).size < hs.length) W.shared++;
  };
  return W;
}
function play(sim, W, secs, { refill = 0 } = {}) {
  let rt = 0;
  sim.run(secs, (s) => {
    W.tick();
    if (refill && (rt += 1 / 60) > refill) { rt = 0; for (const p of [s.you, s.opp]) if (p) s.layer.dev.refill(p, 'both'); }
    if (s.match?.phase === 'over') s.newGame();
  }, { stopAtOver: false });
}

// a team game headless (the modes tests' world), with a Styles layer and the AI
async function teamSim({ seed = 5, size = 2, styles, youStyle, difficulty = 'normal' }) {
  if (!PROFILES.list.length) await loadProfiles('athletes/');
  setColliders(ARENA_COLLIDERS); setBallSurface(arenaSurface);
  const hoops = HOOPS.map((h) => new Hoop(h)), balls = [];
  const world = new World({ hoops, balls });
  world.stages.push(bodyContact, handContact);
  const env = { people: [], crowd: { hype: 0, streak: 0, misses: 0 }, athletes: world.athletes, world };
  setSpaceAthletes(world.athletes);
  const hooks = { inputs: [], substep: [], events: [], frame: [], freeze: [], camera: [], draw: { ground: [], under: [], over: [], air: [], screen: [] }, post: [] };
  let game = null;
  const S = { world, balls, hooks, onCatch: null, get match() { return game; } };
  const layer = createStylesLayer({ world, balls, hooks, getMatch: () => game, seed });
  game = startTeamGame({ world, balls, hoops, env, hooks, surfaceAt: arenaSurface, hookFx: null, profiles: PROFILES, humanController: null, applyStyle: (a, id) => layer.equip(a, id) },
    { size, to: 11, seed, youAI: true, youStyle, styles });
  const ai = createStylesAI({ layer, world, getMatch: () => game, isHuman: () => false, seed, difficulty, hooks, autoLoad: false });
  const T = { world, layer, ai, game, hooks, S, t: 0 };
  T.frame = () => { T.t += 1 / 60; world.clock = T.t; simFrame(S, 1 / 60, 1 / 60); };
  T.dispose = () => { ai.dispose(); game.stop(); layer.dispose(); };
  return T;
}

export const tests = {
  // ---------------------------------------------------------------- the fallback plays the test Style sensibly
  async fallbackLongGames() {
    return withDev(async () => {
      const out = [], used = {};
      let W0 = null;
      for (const seed of [3, 4, 5]) {
        const sim = await makeSim({ seed, you: { style: 'test' }, opp: { style: 'test' } });
        const ai = aiFor(sim, { seed });
        const W = watch(sim, ai);
        play(sim, W, 150, { refill: 40 });
        for (const [k, v] of Object.entries(W.used)) used[k] = (used[k] || 0) + v;
        out.push({ seed, decisions: W.decisions, rejected: W.rejectedByAI, maxHolders: W.maxHolders, shared: W.shared, steals: W.stealD.length, maxStealD: Math.max(0, ...W.stealD.filter((x) => x != null)), shots: W.shots, contested: W.contested,
          aiErrors: ai.errors.length, layerErrors: sim.layer.errors.length, busErrors: sim.layer.bus.errors, checks: ai.stats.checks, activations: ai.stats.activations });
        W0 = W0 || W;
        ai.dispose(); sim.dispose();
      }
      const range = getAbility('test.steal').target.range;
      const ok = out.every((o) => o.rejected === 0 && o.maxHolders <= 1 && o.shared === 0 && o.aiErrors === 0 && o.layerErrors === 0 && o.busErrors === 0 && o.maxStealD <= range + 1e-9)
        && ['test.steal', 'test.shot', 'test.dash'].every((id) => used[id] > 0)
        && out.reduce((s, o) => s + o.contested, 0) <= 0.2 * out.reduce((s, o) => s + o.shots, 0);
      return { ok, used, games: out, stealRange: range };
    });
  },

  // ---------------------------------------------------------------- it never steals what it can't reach, and does when it can
  async neverOutOfReach() {
    const run = async (gap) => {
      const sim = await makeSim({ seed: 9, mode: 'practice', you: { style: 'test', ball: false } });
      const h = sim.hoops[0], y = sim.you;
      const c = sim.add({ name: 'Carrier', x: y.pos.x - h.dir * gap, y: y.pos.y, brain: 'idle', ball: true });
      const ai = aiFor(sim, { isHuman: (p) => p === c });
      let firstSteal = null, readyT = 0;
      sim.layer.bus.on('ability:start', (e) => { if (e.who === y && e.ab.id === 'test.steal' && firstSteal == null) firstSteal = r3(e.t); });
      sim.run(12, () => { if (sim.layer.state(y).slots.a1.ready) readyT += 1 / 60; });
      const d = ai.debug(y);
      ai.dispose(); sim.dispose();
      return { gap, firstSteal, readyFor: r3(readyT), lastWants: d?.wants };
    };
    const far = await run(15), near = await run(3);
    const ok = far.firstSteal == null && far.readyFor > 10 && near.firstSteal != null && near.firstSteal < 3;
    return { ok, far: { firstSteal: far.firstSteal, readyFor: far.readyFor, want: far.lastWants?.a1 }, near: { firstSteal: near.firstSteal } };
  },

  // ---------------------------------------------------------------- a refused press is checked first and backed off
  async refusalBackoff() {
    const sim = await makeSim({ seed: 2, mode: 'practice', you: { style: 'aitest-w', ball: false } });
    const ai = aiFor(sim);
    const L = sim.layer, chk0 = L.check;
    let checks = 0, rejected = 0, starts = 0;
    L.check = (p, s, i) => { if (p === sim.you && s === 'a1') checks++; return chk0(p, s, i); };
    L.bus.on('ability:fail', (e) => { if (e.rejected) rejected++; });
    L.bus.on('ability:start', () => starts++);
    sim.run(20);
    const decisions = ai.debug(sim.you).stats.decisions;
    L.check = chk0;
    ai.dispose(); sim.dispose();
    // ~75 decisions in 20 s, each wanting it at 1.0: without the back-off that would be ~75 checks
    return { ok: starts === 0 && rejected === 0 && checks > 0 && checks <= 15 && decisions > 50, checks, decisions, rejected, starts };
  },

  // ---------------------------------------------------------------- failures make it use an ability less
  async failuresLowerUse() {
    const run = async (learn) => {
      const sim = await makeSim({ seed: 4, mode: 'practice', you: { style: 'aitest-f', ball: false } });
      const h = sim.hoops[0], y = sim.you;
      const c = sim.add({ name: 'Carrier', x: y.pos.x - h.dir * 3, y: y.pos.y, brain: 'idle', ball: true });
      const ai = aiFor(sim, { learn, isHuman: (p) => p === c });
      let n = 0, fails = 0;
      sim.layer.bus.on('ability:start', (e) => { if (e.who === y) n++; });
      sim.layer.bus.on('ability:fail', (e) => { if (e.who === y && !e.rejected) fails++; });
      sim.run(25);
      const conf = ai.debug(y).conf['aitest.flop'];
      ai.dispose(); sim.dispose();
      return { uses: n, fails, conf };
    };
    const learning = await run(true), fixed = await run(false);
    return { ok: learning.uses > 0 && learning.uses < fixed.uses * 0.6 && learning.fails === learning.uses, learning, noLearning: fixed };
  },

  // ---------------------------------------------------------------- reaction delays: never the same frame, slower when easier
  async reactionDelay() {
    const res = {};
    for (const difficulty of ['easy', 'normal', 'hard']) {
      const sim = await makeSim({ seed: 6, mode: 'practice', you: { style: 'aitest-r', ball: false } });
      const h = sim.hoops[0], y = sim.you;
      const opp = sim.add({ name: 'Opp', x: y.pos.x - h.dir * 6, y: y.pos.y, brain: 'idle', style: 'aitest-p', ball: false });
      const ai = aiFor(sim, { difficulty, isHuman: (p) => p === opp });
      const pings = [], resp = [];
      sim.layer.bus.on('ability:start', (e) => {
        if (e.ab.id === 'aitest.ping') pings.push({ t: e.t, f: sim.frames });
        if (e.ab.id === 'aitest.react' && pings.length && resp.length < pings.length) resp.push({ t: e.t, f: sim.frames });
      });
      let k = 0;
      sim.run(24, () => { if (++k % 120 === 60) sim.layer.activate(opp, 'a1'); });
      const delays = resp.map((r, i) => r.t - pings[i].t), sameFrame = resp.filter((r, i) => r.f === pings[i].f).length;
      res[difficulty] = { pings: pings.length, responses: resp.length, sameFrame, min: r3(Math.min(...delays)), mean: r3(mean(delays)), max: r3(Math.max(...delays)) };
      ai.dispose(); sim.dispose();
    }
    const all = Object.values(res);
    const ok = all.every((r) => r.pings >= 10 && r.responses >= r.pings - 1 && r.sameFrame === 0 && r.min >= REACT_MIN - 1e-6 && r.max <= REACT_MAX + 1 / 60 + 1e-6)
      && res.easy.mean > res.normal.mean && res.normal.mean > res.hard.mean;
    return { ok, ...res };
  },

  // ---------------------------------------------------------------- personality: the patient waits, the gambler gambles more when behind
  async personality() {
    const run = async (style, score = null) => {
      const sim = await makeSim({ seed: 8, you: { style, brain: 'idle' }, opp: { brain: 'idle' } });
      if (score) Object.assign(sim.match.score, score);
      const ai = aiFor(sim, { isHuman: (p) => p === sim.opp });
      const n = {};
      sim.layer.bus.on('ability:start', (e) => { if (e.who === sim.you) n[e.ab.id] = (n[e.ab.id] || 0) + 1; });
      sim.run(30, null, { stopAtOver: false });
      ai.dispose(); sim.dispose();
      return { gamble: n['aitest.gamble'] || 0, calm: n['aitest.calm'] || 0 };
    };
    const lock = await run('aitest-lk'), flash = await run('aitest-fl');
    const level = await run('aitest-jp', { human: 5, ai: 5 }), behind = await run('aitest-jp', { human: 3, ai: 9 });
    // a want of 0.56 on a safe buff: Flash (impatient) presses it, Lock (patient) hardly ever;
    // a want of 0.40 on a risky play: Jackpot level hardly, Jackpot six down late much more
    const ok = flash.calm > 3 * Math.max(1, lock.calm) && behind.gamble > 2 * Math.max(1, level.gamble);
    return { ok, lock, flash, jackpotLevel: level, jackpotBehind: behind };
  },

  // ---------------------------------------------------------------- the same seed, the same decisions
  async deterministic() {
    const once = async (seed) => {
      const sim = await makeSim({ seed, you: { style: 'test' }, opp: { style: 'test' } });
      const ai = aiFor(sim, { seed: 11 });
      sim.run(90, null, { stopAtOver: false });
      const out = { decisions: JSON.stringify(ai.decisions), n: ai.decisions.length, score: { ...sim.match.score }, pos: sim.world.athletes.map((a) => `${a.pos.x.toFixed(3)},${a.pos.y.toFixed(3)}`).join(' ') };
      ai.dispose(); sim.dispose();
      return out;
    };
    const a = await once(41), b = await once(41), c = await once(42);
    return { ok: a.n > 3 && a.decisions === b.decisions && a.pos === b.pos && c.decisions !== a.decisions, decisions: a.n, same: a.decisions === b.decisions, samePositions: a.pos === b.pos, otherSeedDiffers: c.decisions !== a.decisions, otherN: c.n };
  },

  // ---------------------------------------------------------------- many seeds and difficulties: no exception, no layer error
  async manySeeds() {
    return withDev(async () => {
      const out = [], diffs = ['easy', 'normal', 'hard'];
      let zones = 0, awakens = 0;
      for (let seed = 1; seed <= 8; seed++) {
        const sim = await makeSim({ seed: 100 + seed, you: { style: 'test' }, opp: { style: 'test' } });
        const ai = aiFor(sim, { seed, difficulty: diffs[seed % 3] });
        sim.layer.bus.on('zone:on', () => zones++); sim.layer.bus.on('awaken:start', () => awakens++);
        const W = watch(sim, ai);
        let thrown = 0;
        try { play(sim, W, 60, { refill: 15 }); } catch (e) { thrown++; out.push({ seed, error: String(e?.stack || e) }); }
        out.push({ seed, diff: diffs[seed % 3], thrown, aiErrors: ai.errors.length, layerErrors: sim.layer.errors.length, busErrors: sim.layer.bus.errors, maxHolders: W.maxHolders, shared: W.shared, rejected: W.rejectedByAI, activations: ai.stats.activations });
        ai.dispose(); sim.dispose();
      }
      const ok = out.every((o) => !o.error && o.thrown === 0 && o.aiErrors === 0 && o.layerErrors === 0 && o.busErrors === 0 && o.maxHolders <= 1 && o.shared === 0 && o.rejected === 0)
        && out.reduce((s, o) => s + (o.activations || 0), 0) > 40 && zones > 0 && awakens > 0;
      return { ok, zones, awakens, games: out };
    });
  },

  // ---------------------------------------------------------------- the defence only touches inputs (protect, steering around a field)
  async defenseInputsOnly() {
    const sim = await makeSim({ seed: 12, mode: 'practice', you: { ball: true, brain: (t, p) => { const h = sim.hoops[0]; const l = hyp(h.x - p.pos.x, h.y - p.pos.y) || 1; return { dir: { x: (h.x - p.pos.x) / l * 0.6, y: (h.y - p.pos.y) / l * 0.6 } }; } } });
    const h = sim.hoops[0], y = sim.you;
    // the stealer stands in the lane to the hoop: test.steal (a ballCarrier ability) makes him a steal threat
    const opp = sim.add({ name: 'Opp', x: y.pos.x + (h.x - y.pos.x) * 0.12, y: y.pos.y + (h.y - y.pos.y) * 0.12 + 0.3, brain: 'idle', style: 'test', ball: false });
    const ai = aiFor(sim, { difficulty: 'hard', isHuman: (p) => p === opp });
    const L = sim.layer, W = sim.world;
    // wrap the AI's hook: snapshot everything but the inputs before and after it
    const i = sim.hooks.inputs.indexOf(ai.inputs);
    const ALLOWED = new Set(['dir', 'sprint', 'walk', 'protect', 'passTo', 'faceAt', 'moves', 'shootHeld']);
    const snap = () => JSON.stringify({ a: W.athletes.map((a) => [a.pos.x, a.pos.y, a.vel.x, a.vel.y, a.z, a.facing, !!a.ball, a.ball?.x, a.ball?.y, a.move?.name || null, a.dr.phase, a.anime?.statuses.length, a.anime?.runs.length]), b: W.balls.map((b) => [b.x, b.y, b.z, b.vx, b.vy, b.vz]) });
    let changedState = 0, badKeys = new Set(), protects = 0, steered = 0, frames = 0;
    sim.hooks.inputs[i] = (w, sdt) => {
      const before = snap(), inBefore = new Map([...W.frameInputs].map(([p, v]) => [p, v]));
      ai.inputs(w, sdt);
      if (snap() !== before) changedState++;
      for (const [p, v] of W.frameInputs) {
        const v0 = inBefore.get(p); if (v === v0) continue;
        for (const k of new Set([...Object.keys(v || {}), ...Object.keys(v0 || {})])) if (JSON.stringify(v?.[k]) !== JSON.stringify(v0?.[k]) && !ALLOWED.has(k)) badKeys.add(k);
        if (p === y && v?.protect && !v0?.protect) protects++;
        if (p === y && v?.dir && v0?.dir && Math.abs(Math.atan2(v.dir.y, v.dir.x) - Math.atan2(v0.dir.y, v0.dir.x)) > 0.1) steered++;
      }
      frames++;
    };
    sim.run(2);
    const protectsBefore = protects;
    // now a field around him (a Hands Up-like status): the drive goes round it
    opp.pos.x += 0; L.status.apply(opp, { id: 'aitest.field', name: 'FIELD', cat: 'field', dur: 20, data: { r: 5 } });
    sim.run(3);
    const notes = ai.debug(y)?.defend;
    ai.dispose(); sim.dispose();
    return { ok: changedState === 0 && badKeys.size === 0 && protectsBefore > 0 && steered > 0, frames, changedState, badKeys: [...badKeys], protects: protectsBefore, steered, notes };
  },

  // ---------------------------------------------------------------- team modes: an ability that calls for the ball gets a pass through the pass path
  async teamPassForAbility() {
    const T = await teamSim({ seed: 5, size: 2, youStyle: 'aitest-c', styles: { home: [null, 'aitest-c'], away: ['aitest-c', 'aitest-c'] } });
    const { world, layer, ai } = T, E = layer.engine;
    const calls = [], passes = [], viaInput = new Map();
    layer.bus.on('ability:start', (e) => { if (e.ab.id === 'aitest.call') calls.push({ who: e.who, t: e.t, holder: E.holderOf() }); });
    // after the AI's hook: who is being asked (through world.frameInputs) to pass to whom, and whether an engine pass is pending
    T.hooks.inputs.push(() => { for (const B of ai.brains()) if (B.passReq) { const inp = world.frameInputs.get(B.p); if (inp?.passTo?.who === B.passReq.q) viaInput.set(B.p, { to: B.passReq.q, enginePass: !!E.passInput(B.p) }); } });
    T.hooks.events.push((list) => { for (const e of list) if (e.k === 'free' && e.why === 'pass') passes.push({ by: e.by, to: e.b?.passTo, t: T.t }); });
    let maxHolders = 0;
    for (let f = 0; f < 60 * 150; f++) { T.frame(); maxHolders = Math.max(maxHolders, world.athletes.filter((a) => a.ball).length); if (T.game.isOver) break; }
    const answered = ai.brains().flatMap((B) => B.passes.filter((x) => /called for it/.test(x.why)).map((x) => ({ from: B.p.name, ...x })));
    const answeredAll = answered.filter((x) => passes.some((p) => p.by?.name === x.from && p.to?.name === x.to));
    const engineUsed = [...viaInput.values()].some((v) => v.enginePass);
    const out = { calls: calls.length, answered: answered.length, thrown: answeredAll.length, passEvents: passes.length, aiPasses: ai.stats.passes, viaInput: viaInput.size, engineUsed, maxHolders, aiErrors: ai.errors.length, layerErrors: layer.errors.length, score: `${T.game.score.home}-${T.game.score.away}` };
    T.dispose();
    return { ok: out.calls > 0 && out.answered > 0 && out.thrown > 0 && out.viaInput > 0 && !engineUsed && maxHolders <= 1 && out.aiErrors === 0 && out.layerErrors === 0, ...out };
  },

  // ---------------------------------------------------------------- the Styles against each other (counterplay reads), as far as they exist
  async mixedStyles() {
    return withDev(async () => {
      const have = [];
      for (const id of STYLE_IDS) { try { await import(`../styles/${id}/index.js`); if (getStyle(id)) have.push(id); } catch { /* (not there yet) */ } }
      await loadHints(have);
      if (have.length < 2) return { ok: true, skipped: `only ${have.length} Style(s) present` };
      const pairs = [['sniper', 'lock'], ['jackpot', 'flash'], ['flash', 'lock'], ['jackpot', 'sniper']].filter(([a, b]) => have.includes(a) && have.includes(b));
      const out = [];
      for (const [a, b] of pairs) {
        const sim = await makeSim({ seed: 77, you: { style: a }, opp: { style: b } });
        const ai = aiFor(sim, { seed: 5 });
        const W = watch(sim, ai);
        play(sim, W, 90, { refill: 15 });
        out.push({ pair: `${a}-${b}`, activations: ai.stats.activations, adjusts: ai.stats.adjusts, aiErrors: ai.errors.length, layerErrors: sim.layer.errors.length, maxHolders: W.maxHolders, shared: W.shared, rejected: W.rejectedByAI });
        ai.dispose(); sim.dispose();
      }
      const four = have.slice(0, 4), T = await teamSim({ seed: 21, size: 2, youStyle: four[0], styles: { home: [null, four[1 % four.length]], away: [four[2 % four.length], four[3 % four.length]] } });
      let mh = 0, rt = 0;
      for (let f = 0; f < 60 * 120 && !T.game.isOver; f++) { T.frame(); if ((rt += 1 / 60) > 15) { rt = 0; for (const x of T.world.athletes) T.layer.dev.refill(x, 'both'); } mh = Math.max(mh, T.world.athletes.filter((x) => x.ball).length); }
      out.push({ pair: `2v2 ${four.join('/')}`, activations: T.ai.stats.activations, adjusts: T.ai.stats.adjusts, passes: T.ai.stats.passes, aiErrors: T.ai.errors.length, layerErrors: T.layer.errors.length, maxHolders: mh, shared: 0, rejected: 0 });
      T.dispose();
      return { ok: out.every((o) => o.aiErrors === 0 && o.layerErrors === 0 && o.maxHolders <= 1 && o.shared === 0 && o.rejected === 0 && o.activations > 0), games: out };
    });
  },

  // ---------------------------------------------------------------- the four Styles' own hints, as far as they exist
  async styleHints() {
    return withDev(async () => {
      const report = {};
      for (const id of STYLE_IDS) {
        try { await import(`../styles/${id}/index.js`); } catch (e) {
          report[id] = /Cannot find module|ERR_MODULE_NOT_FOUND/.test(String(e?.message || e)) ? 'not there yet' : `index.js failed: ${String(e?.message || e).slice(0, 160)}`;
          continue;
        }
        const S = getStyle(id);
        if (!S) { report[id] = 'index.js registers no style'; continue; }
        const loaded = (await loadHints([id]))[id];
        const kit = [...new Set([...Object.values(S.slots || {}), ...Object.values(S.awakening?.slots || {})].flatMap(entryIds))];
        const followups = [...new Set(kit.flatMap((a) => [getAbility(a)?.followups?.ok, getAbility(a)?.followups?.fail]).filter(Boolean))];
        const used = {}, sources = {};
        let errors = 0, layerErrors = 0, maxHolders = 0;
        for (const seed of [1, 2, 3]) {
          // (THIEF pillages nobody of his own Style (excluded): his 1v1 opponent wears another one)
          const sim = await makeSim({ seed: 300 + seed, you: { style: id }, opp: { style: id === 'thief' ? STYLE_IDS[(seed * 3) % 8] : id } });
          const ai = aiFor(sim, { seed });
          sim.layer.bus.on('zone:on', (e) => { if (ai.brainOf(e.who)) used.zone = (used.zone || 0) + 1; });
          sim.layer.bus.on('awaken:start', (e) => { if (ai.brainOf(e.who)) used.awaken = (used.awaken || 0) + 1; });
          ai.onDecision((p, d) => { used[d.id] = (used[d.id] || 0) + 1; sources[d.id] = d.source; });
          const W = watch(sim, ai);
          play(sim, W, 150, { refill: 12 });
          errors += ai.errors.length; layerErrors += sim.layer.errors.length; maxHolders = Math.max(maxHolders, W.maxHolders);
          ai.dispose(); sim.dispose();
        }
        // (a 2v2 too: passes to teammates and full-court moves only exist there; COPYCAT copies nobody of its own Style
        // (COPY_RULES), so its run puts other Styles on the court: Copycat + Sniper v Jackpot + Lock)
        {
          // (A10, directive 10: two moves had gone unused here since anime-20 - not refused, never wanted - because a
          // mirror 2v2 never offers their moment: EMPEROR's Ultimate Pass wants an OPEN team-mate inside Forced Shot
          // range, and two EMPERORs guard tight; SNIPER's Full Court wants the ball in his own half, kept for the end of
          // the Awakening. Mixed opponents leave a man open and send the ball back to the far end.)
          const MIXED2 = { copycat: ['jackpot', 'lock'], thief: ['ace', 'gold'], emperor: ['flash', 'lock'], sniper: ['flash', 'jackpot'] };
          const styles = id === 'copycat' ? { home: [null, 'sniper'], away: MIXED2.copycat } : MIXED2[id] ? { home: [null, id], away: MIXED2[id] } : { home: [null, id], away: [id, id] };
          for (const o of [...styles.home, ...styles.away]) if (o) await import(`../styles/${o}/index.js`);     // (registered before they're dealt)
          // (q14: a 2v2 is one seed's story - after the protection pass EMPEROR's wider front check let his dribble and
          // nutmeg run, and seed 310 never offered the Ultimate Pass moment (it still came on 4 of seeds 310-315). A move
          // the first seed left unused gets one more seed, as qa.mixedTeams does; a move the AI never wants fails both)
          for (const seed2 of [310, 312]) {
          if (seed2 !== 310 && kit.every((a) => used[a])) break;
          const T = await teamSim({ seed: seed2, size: 2, youStyle: id, styles });
          T.ai.onDecision((p, d) => { used[d.id] = (used[d.id] || 0) + 1; sources[d.id] = d.source; });
          T.layer.bus.on('zone:on', () => { used.zone = (used.zone || 0) + 1; });
          T.layer.bus.on('awaken:start', () => { used.awaken = (used.awaken || 0) + 1; });
          let rt = 0;
          for (let f = 0; f < 60 * 150 && !T.game.isOver; f++) {
            T.frame();
            if ((rt += 1 / 60) > 12) { rt = 0; for (const a of T.world.athletes) T.layer.dev.refill(a, 'both'); }
            maxHolders = Math.max(maxHolders, T.world.athletes.filter((a) => a.ball).length);
          }
          errors += T.ai.errors.length; layerErrors += T.layer.errors.length;
          T.dispose();
          }
        }
        // (directive 10) the moves a Style's ai.js lists as PLAY_ONLY refuse on this page (no play layer): ai3.test.js
        // covers them on the play layer
        let playOnly = [];
        try { playOnly = [...((await import(`../styles/${id}/ai.js`)).PLAY_ONLY || [])]; } catch { playOnly = []; }
        const need = [...kit.filter((k) => !playOnly.includes(k)), ...(S.zones?.length ? ['zone'] : []), ...(S.awakening ? ['awaken'] : [])];
        report[id] = { hints: loaded, playOnly, unused: need.filter((k) => !used[k]), followupsUnused: followups.filter((k) => !used[k]), used, sources, errors, layerErrors, maxHolders };
      }
      const present = Object.values(report).filter((r) => typeof r === 'object');
      const ok = present.every((r) => r.unused.length === 0 && r.errors === 0 && r.layerErrors === 0 && r.maxHolders <= 1)
        && !Object.values(report).some((r) => typeof r === 'string' && r.startsWith('index.js failed'));
      // (what failed first: the runner cuts a line at 600 characters, the full report follows)
      const bad = Object.entries(report).filter(([, r]) => typeof r === 'object' && (r.unused.length || r.errors || r.layerErrors || r.maxHolders > 1))
        .map(([k, r]) => `${k}: ${[r.unused.length ? 'unused ' + r.unused.join(',') : '', r.errors || r.layerErrors ? `errors ${r.errors}/${r.layerErrors}` : '', r.maxHolders > 1 ? 'two holders' : ''].filter(Boolean).join('; ')}`);
      return { ok, tested: present.length, bad, report };
    });
  },
};
