// The play layer: Basketball: Zero's universal basketball for the anime game (directive 07;
// docs/anime/GAMEPLAY-PLAN.md). Lead-owned. It sits between input and the engine: it runs every player's actions as
// timed state machines, keeps protection windows, resolves steals / blocks / interceptions / recoveries in a fixed
// order, and (through ball.js) owns the one ball. It is OFF unless the page or the harness turns it on
// (anime.html?play=1, makeSim({ play: true })): with it off, nothing in the anime game changes.
//
//   const play = createPlay({ world, layer, hooks, getMatch })    after createStylesLayer (its stage must run after the
//                                                                 layer's; its inputs hook runs BEFORE the layer's gate)
//   play.P(key, p)            parity values (parity/index.js)
//   play.actions / protect / resolve / input                      the lead's runtime (actions.js, protect.js, ...)
//   play.ball / pass / loose / move / dribble / steal / ankle / block / shoot / finish / court / teams / modes / match
//                             each agent module's API (its install(play) return value)
//   play.getMatch()           the match running now (the street Match today; AnimeMatch from A7)
//   play.now()                sim time (inside the stage: the end of the substep being run)
//   play.rec(p)               p.play, the athlete's play record (made on first use)
//   play.rng(p, key)          a seeded stream (the Styles layer's bank, key 'play.<key>'); never Math.random / p.rng
//   play.emit(type, payload)  on the Styles layer's bus (contracts.js EV)
//   play.integrity            { twoHolders, frames } counted every frame (tests assert twoHolders === 0)
//   play.reset(), play.dispose()
//   directive 08 (A03; docs/anime/styles2-core.md): play.reserve (reserve.js: multi-player reservations, the ball's
//   stable identity play.reserve.ball), play.reactions (reactions.js). Installed after the modules, with three gates
//   put around the lead's runtime here: actions.can (a reserved athlete starts only his reservation's actions),
//   ball.transfer / ball.release (a reserved ball moves only through its reservation; after every transfer the
//   touch pass, pass.afterTransfer, may fire) and the Styles layer's activate (layer.addGate). With no reservation and
//   no touch pass registered they change nothing.
//   directive 09 (A08): play.ragdoll (ragdoll.js), play.impacts (impact.js: play:dunk.impact, recent()).
//   directive 09 (A04): play.roster (roster.js: live seats and controllers; docs/anime/play-roster.md).
import { P, ppMods } from '../parity/index.js';
import { EV } from './contracts.js';
import { SUPPRESS } from '../core/ability.js';
import { createActions, getAction, listActions } from './actions.js';
import { createProtect } from './protect.js';
import { createResolve } from './resolve.js';
import { createInput } from './input.js';
import * as ball from './ball.js';
import * as pass from './pass.js';
import * as loose from './loose.js';
import * as move from './move.js';
import * as dribble from './dribble.js';
import * as steal from './steal.js';
import * as ankle from './ankle.js';
import * as block from './block.js';
import * as shoot from './shoot.js';
import * as finish from './finish.js';
import * as court from './court.js';
import * as teams from './teams.js';
import * as modes from './modes.js';
import * as match from './match.js';
import * as reserve from './reserve.js';
import * as reactions from './reactions.js';
import * as ragdoll from './ragdoll.js';
import * as impact from './impact.js';
import * as shotwave from './shotwave.js';
import * as inbound from './inbound.js';
import * as roster from './roster.js';
import * as mods from './mods.js';
import * as aerial from './aerial.js';
import * as plan from './plan.js';
import * as link from './link.js';
import * as time from './time.js';
import * as challenge from './challenge.js';
import * as score from './score.js';
import * as space from './space.js';
import * as forms from './forms.js';
import * as actors from './actors.js';
import * as tether from './tether.js';
import * as feed from './feed.js';
import * as guard from './guard.js';
import * as contest from './contest.js';

// install order: the ball first (everyone reads it), then what moves bodies, then what resolves, then the game
// (directive 08, installed after the modules: they wrap the ball and the actions)
// directive 09 (A08; docs/anime/play-dunk-impact.md): play.ragdoll (ragdoll.js: knockdowns), play.impacts (impact.js: the
// dunk impact, play:dunk.impact, its radial knockback and recent() for late joiners); play.shotwaves (shotwave.js: a made
// mid-range shot or three blows the opponents near the rim and near the shooter back, play:shot.impact)
// the inbound after a basket (inbound.js: the scorer passes it in; it wraps actions.can and actions.moveMode)
// directive 09 (A04; docs/anime/play-roster.md): play.roster (roster.js: seats, takeover / leave at safe ticks, live
// joins and 2v2 -> 3v3, positions; a hooks.frame step that only reads unless a roster change is waiting)
// directive 10 (A07; docs/anime/styles3-core.md): play.mods (per-player modifiers by source), play.aerial (catch volumes
// in the air, self-passes, the backboard self-pass, rise / hang), play.plan (ACE's 100% Drive planning hold: everyone
// else held, the clock stopped, a route steered) and play.link (linked transactions: Force Pass, Star Drive / Pass)
// anime-34 (Styles vol IV, docs/anime/styles4-core.md): play.time (per-player time scale / freeze), play.challenge
// (QTE, rhythm, timing wheel, vote), play.score (special scoring transactions), play.space (swap, position history,
// rewind), play.forms (transformations, props, body proportions), play.actors (cosmetic clones / cinematic actors),
// play.tether (webs, tendrils, rubber, elastic), play.feed (committed-action counts), play.guard (the protection /
// counter matrix). Installed after the others (they read play.reserve, play.mods, play.protect); each is default-off.
// request 14 (docs/anime/play-defense.md §8): play.contest (contest.js) - the one defensive resolution every block,
// steal, deflect, tip, knock, pull and Style capture goes through; play.ball.loose / transfer are gated by it below.
const EXTRA = Object.freeze([['reserve', reserve], ['mods', mods], ['aerial', aerial], ['plan', plan], ['link', link], ['reactions', reactions], ['ragdoll', ragdoll], ['impacts', impact], ['shotwaves', shotwave], ['inbound', inbound], ['roster', roster],
  ['guard', guard], ['contest', contest], ['time', time], ['challenge', challenge], ['score', score], ['space', space], ['forms', forms], ['actors', actors], ['tether', tether], ['feed', feed]]);
export const MODULES = Object.freeze([['ball', ball], ['pass', pass], ['loose', loose], ['move', move], ['dribble', dribble], ['steal', steal], ['ankle', ankle], ['block', block], ['shoot', shoot], ['finish', finish], ['court', court], ['teams', teams], ['modes', modes], ['match', match]]);

export function newRec() {
  return { runs: [], prot: [], cds: {}, buf: null, held: {}, holdUntil: {}, released: {}, aim: null, aimSet: null, mouse: null, faceLock: false, chord: null, mods: {}, lastFail: null, charges: null, data: {} };
}

export function createPlay({ world, layer, hooks = null, getMatch = null } = {}) {
  if (!world || !layer) throw new Error('createPlay: a world and a Styles layer are required');
  let subT = 0;
  const play = { world, layer, hooks, bus: layer.bus, engine: layer.engine, P, disposed: false, errors: [], integrity: { twoHolders: 0, frames: 0 }, version: 1 };
  play.now = () => world.time + subT;
  play.emit = (type, payload = {}) => layer.bus.emit(type, { t: play.now(), ...payload });
  play.report = (e, where = '') => { play.errors.push({ error: e, where, t: world.time }); if (play.errors.length <= 5) (globalThis.console || {}).error?.(`[anime play] ${where}`, e); };
  play.rec = (p) => p.play || (p.play = newRec());
  play.rng = (p, key) => layer.rng.for(p, `play.${key}`);
  play.paused = () => { try { return !!layer.paused?.(); } catch { return false; } };
  play.getMatch = () => (getMatch ? getMatch() : null);
  play.attackHoop = (p) => { try { return layer.engine.attackHoop(p); } catch { return null; } };
  play.holder = () => world.athletes.find((a) => a.ball) || null;
  // the lobby's many balls (LobbyMatch.multiBall, the user's request 2026-12-07): any number of holders and free balls
  // at once. A match keeps one ball, one holder.
  play.multiBall = () => { try { return !!layer.engine.match?.multiBall; } catch { return false; } };
  play.holders = () => world.athletes.filter((a) => a.ball);
  play.gameBall = () => play.holder()?.ball || layer.engine.gameBalls()[0] || null;
  play.ballIncoming = (p) => !!play.ball?.incoming?.(p);

  play.actions = createActions(play);
  play.protect = createProtect(play);
  play.resolve = createResolve(play);
  play.input = createInput(play);
  play.getAction = getAction;                      // (lookups; modules register with actions.js registerAction at import)
  play.listActions = listActions;
  for (const [name, mod] of MODULES) {
    try { play[name] = mod.install ? mod.install(play) || {} : {}; } catch (e) { play.report(e, `install ${name}`); play[name] = {}; }
  }
  for (const [name, mod] of EXTRA) {
    try { play[name] = mod.install(play) || {}; } catch (e) { play.report(e, `install ${name}`); play[name] = {}; }
  }
  // ---------------------------------------------------------------- the directive-08 gates (A03)
  const can0 = play.actions.can, transfer0 = play.ball.transfer, release0 = play.ball.release, loose0 = play.ball.loose;
  play.actions.can = function (p, id, args = {}, o = {}) {
    const why = play.reserve.actionGate?.(p, id, args, o) || play.plan?.actionGate?.(p, id, args, o) || play.time?.actionGate?.(p, id, args, o) || play.challenge?.actionGate?.(p, id, args, o);
    if (why) return { ok: false, reason: why, cell: null };
    return can0.call(this, p, id, args, o);
  };
  if (transfer0) {
    play.ball.transfer = function (from, to, how, opts = {}) {
      const why = play.reserve.ballGate?.(from, to, how, opts) || play.contest?.gateTransfer?.(from, to, how, opts);
      if (why) { play.ball.counts.refusals++; return { ok: false, reason: why }; }
      let r;
      try { r = transfer0.call(this, from, to, how, opts); } finally { play.contest?.clearPass?.(); }
      if (r?.ok) { try { play.pass?.afterTransfer?.(to, how); } catch (e) { play.report(e, 'touch pass'); } }
      return r;
    };
  }
  // request 14: a knock / tip / block of someone else's ball goes through play.contest (contest.js gateLoose) unless
  // the caller already decided it there (opts.contest); a self-drop (fumble, drop, toss) is never gated
  if (loose0) {
    play.ball.loose = function (ball = null, opts = {}) {
      const why = play.contest?.gateLoose?.(ball, opts);
      if (why) { play.ball.counts.refusals++; return { ok: false, reason: why }; }
      try { return loose0.call(this, ball, opts); } finally { play.contest?.clearPass?.(); }
    };
    play.ball.deflect = (ball = null, { by = null, vel = null, ...rest } = {}) => play.ball.loose(ball, { by, vel, why: 'deflect', ...rest });
  }
  if (release0) {
    play.ball.release = function (p, how, spec = {}) {
      const why = play.reserve.releaseGate?.(p, how, spec);
      if (why) return { ok: false, reason: why };
      return release0.call(this, p, how, spec);
    };
  }
  const offGate = layer.addGate ? layer.addGate((p, slot) => (play.disposed ? null : play.reserve.abilityGate?.(p, slot) || null)) : () => {};

  // ---------------------------------------------------------------- the engine systems the registered actions replace
  const NONE = Symbol('none');   // nothing saved (distinct from 'the world had no flag', saved as undefined)
  let handsWas = NONE;
  function engineOff() {
    const hands = listActions().some((id) => getAction(id).takes?.hands);
    if (hands && handsWas === NONE) { handsWas = world.noHands; world.noHands = true; }
    else if (!hands && handsWas !== NONE) { if (handsWas === undefined) delete world.noHands; else world.noHands = handsWas; handsWas = NONE; }
  }

  // ---------------------------------------------------------------- the stage (every substep, after the Styles stage)
  play.stage = (w, h) => {
    if (w !== world || play.disposed) return;
    subT = h;
    try {
      play.protect.step(h);
      play.actions.step(h);
      play.input.stepBuffer();
      play.resolve.run(h);
    } catch (e) { play.report(e, 'stage'); } finally { subT = 0; }
  };
  world.stages.push(play.stage);

  // ---------------------------------------------------------------- hooks
  const onInputs = (w, sdt) => {
    if (play.disposed) return;
    engineOff();
    try { if (sdt > 0) play.input.frame(); else play.input.commit(); } catch (e) { play.report(e, 'inputs'); }
  };
  const onFrame = () => {
    if (play.disposed) return;
    for (const p of world.athletes) if (p.play || p.anime?.statuses?.length) play.rec(p).mods = ppMods(p);
    // one ball, one holder: counted every frame (ball.js adds its own checks)
    const holders = world.athletes.filter((a) => a.ball).length;
    play.integrity.frames++;
    if (holders > 1 && !play.multiBall()) { play.integrity.twoHolders++; play.emit(EV.INTEGRITY, { who: null, kind: 'twoHolders', holders }); }
    try { play.ball?.check?.(); } catch (e) { play.report(e, 'ball check'); }
  };
  if (hooks) { hooks.inputs.unshift(onInputs); hooks.frame.push(onFrame); }
  play.inputsHook = onInputs; play.frameHook = onFrame;

  // request 14 (§28, a restart is a reset for ball-bound work): at a restart after a basket every ability run tied to
  // the ball ends - one holding the action slot, a reservation, an open score transaction, a ball requirement or a
  // 'dead' cancel rule - and every open score transaction closes, so nothing of the old possession acts in the new one
  play.endBallWork = (why = 'restart') => {
    const L = layer;
    try { play.score?.cancelOpen?.(why); } catch (e) { play.report(e, 'endBallWork score'); }
    for (const p of world.athletes) {
      for (const run of L.abilities?.running?.(p) || []) {
        if (run.done || !run.committed) continue;
        const ab = run.ab;
        const R = play.reserve?.of?.(p);
        const tied = ab.requires?.ball === 'own' || (ab.cancelOn || []).includes('dead') || (R && R.by === p) || (p.play?.runs || []).some((r) => r.id === 'ability:' + ab.id && !r.done);
        if (tied) { try { L.abilities.cancelRun(run, why); } catch (e) { play.report(e, 'endBallWork run'); } }
      }
    }
  };

  play.reset = () => {
    play.actions.reset(); play.protect.reset(); play.resolve.reset();
    for (const p of world.athletes) p.play = null;
    play.integrity.twoHolders = 0; play.integrity.frames = 0;
    for (const [name] of [...MODULES, ...EXTRA]) { try { play[name]?.reset?.(); } catch (e) { play.report(e, `reset ${name}`); } }
  };
  const offReset = layer.bus.on('layer:reset', () => { if (!play.disposed) play.reset(); });

  // meters: the play layer's steals, blocks and ankle breaks feed the Zone / Awakening meters (once each), and the
  // layer's own engine-event paths for those three stand down
  layer.playMeters = true;
  layer.play = play;          // the Styles find the play layer here (styles/*/play.js)
  layer.zoneTrickle = 1 / P('meters.zone.fill');   // the Zone fills on time alone in ~90 s (observed), not 150 s
  const offMeters = [
    layer.bus.on(EV.STEAL, (e) => { if (!play.disposed && e.result === 'steal' && e.who) { layer.playEvent?.('steal', e.who, { victim: e.target }); layer.playEvent?.('stop', e.who, { how: 'steal' }); } }),
    layer.bus.on(EV.BLOCK, (e) => { if (!play.disposed && e.who) { layer.playEvent?.('block', e.who, { shooter: e.shooter || null }); layer.bus.emit('ball:block', { who: e.who, ball: e.ball || null, by: e.who, at: e.at || null }); } }),
    layer.bus.on(EV.ANKLE, (e) => { if (!play.disposed && e.state === 'down' && e.by) layer.meters.gain(e.by, 'ankle'); }),
    // directive 10 (A07): what a source placed on others (suppressions, mods, plans, links) is lifted when the source
    // leaves / is handed to the AI / taken over (SUPPRESS.cleanup), and every suppression ends with the match
    layer.bus.on(EV.MATCH + 'roster', (e) => {
      if (play.disposed || !e.who) return;
      const c = SUPPRESS.cleanup, why = e.change;
      if ((why === 'leave' && c.leave) || (why === 'release' && c.release) || (why === 'takeover' && c.takeover)) layer.cleanupSource?.(e.who, why);
    }),
    ...['results', 'stopped'].map((s) => layer.bus.on(EV.MATCH + s, () => { if (!play.disposed && SUPPRESS.cleanup.matchEnd) layer.abilities?.clearSuppressions?.({}, 'match end'); })),
  ];

  play.dispose = () => {
    if (play.disposed) return;
    for (const [name] of [...EXTRA, ...MODULES]) { try { play[name]?.dispose?.(); } catch (e) { play.report(e, `dispose ${name}`); } }
    offGate();
    play.actions.reset(); play.protect.reset(); play.input.reset();
    play.disposed = true;
    const i = world.stages.indexOf(play.stage); if (i >= 0) world.stages.splice(i, 1);
    if (hooks) { for (const [list, fn] of [[hooks.inputs, onInputs], [hooks.frame, onFrame]]) { const k = list.indexOf(fn); if (k >= 0) list.splice(k, 1); } }
    if (handsWas !== NONE) { if (handsWas === undefined) delete world.noHands; else world.noHands = handsWas; handsWas = NONE; }
    offReset(); for (const off of offMeters) off(); layer.playMeters = false;
    if (layer.play === play) { layer.play = null; delete layer.zoneTrickle; }
    for (const p of world.athletes) p.play = null;
  };
  return play;
}
