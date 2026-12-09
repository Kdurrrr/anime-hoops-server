// The headless anime game: the same world main.js startGame() builds (the arena's colliders and floor, World +
// bodyContact + handContact, a 1v1 Match with the anime rules, AIBrain for anyone without a scripted controller),
// stepped by sim.js simFrame - the page's own frame - with the Styles layer installed. What a test proves here is
// what you play.
//
//   const sim = await makeSim({ seed: 1, mode: '1v1', you: { style: 'test', brain: 'ai' }, opp: { style: 'test' } });
//   sim.run(30, (sim) => { ... return false to stop });           seconds of sim time at { fps } (default 60)
//   sim.until(() => sim.match.phase === 'live', 10)                -> true if it happened within 10 s
//   sim.add({ name, x, y, brain, ball, style })                   another athlete (practice mode: blockers, targets)
//
//   mode       '1v1' (a Match, first to 11) | 'practice' (no match: you alone with a ball, plus whoever you add)
//   brain      'ai' (AIBrain, the default) | 'idle' (stands still) | fn(t, p, world) -> input | a controller object
//   profiles   load the real athlete profiles (fetch: in Node tools/anime-test.mjs shims it to read the files)
//   play       true: install the play layer (src/anime/play, directive 07) after the Styles layer -> sim.play.
//              Off by default: without it nothing here changes. Team modes ('2v2' | '3v3' | '5v5') need it and
//              play.match.start() (A7); until that is built they throw 'not built (A7)'.
// Works in Node (globalThis.window = {}) and in the browser. The engine has module-wide switches (arena colliders,
// ball surface, dribble space athletes, the catch rule): one sim at a time, and a browser page that runs one must
// reload afterwards.
import { HOOPS } from '../../config.js';
import { Hoop, setBallSurface } from '../../hoop.js';
import { setColliders } from '../../collide.js';
import { Player, Ball } from '../../rig.js';
import { Dribble } from '../../dribble/brain.js';
import { ShotController } from '../../shoot/controller.js';
import { World } from '../../game/world.js';
import { wireAthlete } from '../../game/wire.js';
import { bodyContact } from '../../contact/body.js';
import { handContact } from '../../contact/hands.js';
import { Match } from '../../game/match.js';
import { AIBrain } from '../../ai/brain.js';
import { ScriptedController } from '../../control/scripted.js';
import { loadProfiles, PROFILES, profileClone } from '../../athlete/profiles.js';
import { fatigueReset } from '../../athlete/fatigue.js';
import { setSpaceAthletes } from '../../dribble/space.js';
import { ARENA_COLLIDERS, arenaSurface } from '../arena.js';
import { simFrame } from '../sim.js';
import { createStylesLayer } from '../core/layer.js';
import { createPlay } from '../play/index.js';
import { createPlayAI } from '../ai/play/brain.js';
import '../core/test-style.js';

export const RULES_ANIME = { makeItTakeIt: false, check: true, oob: 'strict', fouls: 'record', footwork: 'blatant', to: 11 };

function controllerFor(brain, seed) {
  if (brain == null || brain === 'ai') return new AIBrain({ seed });
  if (brain === 'idle') return new ScriptedController(() => ({}));
  if (typeof brain === 'function') return new ScriptedController(brain);
  return brain;
}

export async function makeSim(opts = {}) {
  const { seed = 1, mode = '1v1', you: Y = {}, opp: O = {}, profiles = true, layer: withLayer = true, rules = {}, play: withPlay = false } = opts;
  const TEAM_MODES = ['2v2', '3v3', '5v5'];
  if (TEAM_MODES.includes(mode) && !withPlay) throw new Error(`makeSim: mode '${mode}' needs { play: true }`);
  if (profiles && !PROFILES.list.length) await loadProfiles(opts.profileBase || 'athletes/');
  if (typeof window === 'undefined') globalThis.window = {};

  setColliders(ARENA_COLLIDERS); setBallSurface(arenaSurface);
  const hoops = HOOPS.map((h) => new Hoop(h)), balls = [];
  const world = new World({ hoops, balls });
  world.stages.push(bodyContact, handContact);
  const env = { people: [], crowd: { hype: 0, streak: 0, misses: 0 }, athletes: world.athletes, world };
  setSpaceAthletes(world.athletes);
  const hooks = { inputs: [], substep: [], events: [], frame: [], freeze: [], camera: [], draw: { ground: [], under: [], over: [], air: [], screen: [] }, post: [] };
  const sim = { world, balls, hoops, hooks, env, match: null, you: null, opp: null, layer: null, t: 0, frames: 0, seed };
  const S = { world, balls, hooks, onCatch: null, get match() { return sim.match; } };
  sim.S = S;

  const prof = (id) => { const p = PROFILES.byId[id]; return p ? profileClone(p) : null; };
  let seeds = 0;
  // an athlete the way main.js makes 'you' (Player + dribble + shot controller + wiring)
  sim.add = (o = {}) => {
    const h = o.hoop || hoops[0], x = o.x ?? h.x + h.dir * 25, y = o.y ?? h.y + 6;
    const a = new Player({ name: o.name || `A${++seeds}`, x, y, facing: o.facing ?? Math.atan2(h.y - y, h.x - x), ball: o.ball === true ? new Ball(x, y) : o.ball == null ? (o.isPlayer ? new Ball(x, y) : null) : o.ball || null, seed: o.seed ?? 101 + seeds * 17 });
    if (o.isPlayer) a.isPlayer = true;
    a.db = new Dribble(a);
    a.sc = new ShotController(a, hoops); a.sc.env = env;
    wireAthlete(world, a, { surfaceAt: arenaSurface });
    world.add(a, controllerFor(o.brain, o.brainSeed ?? (seed * 13 + seeds * 7 + 5)));
    const pr = prof(o.profile || (o.isPlayer ? PROFILES.playId : null) || PROFILES.defaultId);
    if (pr) a.setProfile(pr);
    fatigueReset(a);
    if (o.style && sim.layer) sim.layer.equip(a, o.style, { zone: o.zone, slots: o.slots });
    return a;
  };

  // you and (1v1) a match against a rival walking on - main.js startGame(); newGame() runs it back like Enter does
  let games = 0;
  const youOpts = () => ({ ...Y, name: 'You', isPlayer: true, seed: Y.seed ?? 11, ball: Y.ball ?? true, brain: Y.brain ?? (mode === 'practice' ? 'idle' : 'ai'), brainSeed: seed * 13 + games * 101 + 5, style: null });
  function startMatch() {
    const m = new Match(world, { human: sim.you, hoop: hoops[0], hoops, env, hooks: {} });
    m.start({ profile: prof(O.profile || PROFILES.defaultId) || undefined, brain: controllerFor(O.brain, seed * 7 + games * 31 + 1), seed: O.seed ?? 23 + seed + games, name: O.name || 'Riku' });
    Object.assign(m.rules, RULES_ANIME, rules);
    sim.match = m; sim.opp = m.opponent;
    for (const a of world.athletes) fatigueReset(a);
  }
  function equipAll() {
    if (!sim.layer) return;
    if (Y.style) sim.layer.equip(sim.you, Y.style, { zone: Y.zone, slots: Y.slots });
    if (sim.opp && O.style) sim.layer.equip(sim.opp, O.style, { zone: O.zone, slots: O.slots });
  }
  sim.you = sim.add(youOpts());
  if (mode === '1v1') startMatch();
  if (withLayer) {
    sim.layer = createStylesLayer({ world, balls, hooks, getMatch: () => sim.match, seed });
    equipAll();
  }
  if (withPlay) {
    if (!sim.layer) throw new Error('makeSim: { play: true } needs the Styles layer');
    sim.play = createPlay({ world, layer: sim.layer, hooks, getMatch: () => sim.match });
    // { playAI: true }: the Basketball: Zero brain (ai/play) for spawned players (and you, with you.brain 'ai');
    // off, team modes keep the legacy AIBrain bridge the play tests were written against
    if (opts.playAI) sim.playAI = createPlayAI(sim.play, { difficulty: opts.aiDifficulty || 'normal', seed });
    if (TEAM_MODES.includes(mode)) {
      const m = sim.play.match.start({ mode, sim, brainFor: sim.playAI ? (a, info) => sim.playAI.brainFor(a, info) : undefined });
      if (!m) { sim.play.dispose(); sim.layer.dispose(); throw new Error(`makeSim: mode '${mode}' is not built (A7)`); }
      sim.match = m;
    }
  }
  sim.newGame = () => {
    games++;
    if (sim.match) { sim.match.stop(); sim.match = null; sim.opp = null; }
    for (const b of [...balls]) balls.splice(balls.indexOf(b), 1);
    world.remove(sim.you);
    sim.you = sim.add(youOpts());
    if (mode === '1v1') startMatch();
    if (TEAM_MODES.includes(mode)) sim.match = sim.play.match.start({ mode, sim, brainFor: sim.playAI ? (a, info) => sim.playAI.brainFor(a, info) : undefined });
    sim.layer?.reset({ seed: seed + games * 1000 });
    equipAll();
    sim.games = games;
  };

  // one frame of the page's loop (dt real seconds; hooks.freeze can slow or stop the sim as on the page)
  sim.frame = (dt = 1 / 60) => {
    let slow = 1; for (const f of hooks.freeze) slow = Math.min(slow, f(dt) ?? 1);
    const sdt = dt * slow;
    sim.t += sdt; world.clock = sim.t;
    simFrame(S, dt, sdt, null);
    sim.frames++;
  };
  sim.run = (seconds, onFrame = null, { fps = 60, stopAtOver = true } = {}) => {
    const dt = 1 / fps, n = Math.round(seconds * fps);
    for (let i = 0; i < n; i++) {
      sim.frame(dt);
      if (onFrame && onFrame(sim) === false) return false;
      if (stopAtOver && sim.match?.phase === 'over') return false;
    }
    return true;
  };
  sim.until = (pred, maxS = 10, { fps = 60 } = {}) => {
    const dt = 1 / fps, n = Math.round(maxS * fps);
    if (pred(sim)) return true;
    for (let i = 0; i < n; i++) { sim.frame(dt); if (pred(sim)) return true; }
    return false;
  };
  // who holds a ball right now (never more than one) and whether any Ball object is shared
  sim.holders = () => world.athletes.filter((a) => a.ball);
  sim.dispose = () => { sim.match?.stop(); sim.playAI?.dispose(); sim.play?.dispose(); sim.layer?.dispose(); };
  return sim;
}
