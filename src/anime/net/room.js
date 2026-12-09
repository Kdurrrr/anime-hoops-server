// The room (directive 09, A03; MP-PLAN "The room contract"; docs/anime/net-core.md): THE one constructor of an anime
// basketball match - for the server's room worker, every client's replica, the offline page and the tests. The same
// modules in the same hook order as the headless harness's page match (tests/play-qa.test.js pageMatch, the ?play=1
// page): world + contact stages, the Styles layer, the play layer, the Styles AI and the Basketball: Zero AI (on the
// authority only), the match. No DOM, no clock: one tick = simFrame at exactly 1/60 s. Nobody is `isPlayer`; which
// seats are human is replicated state (roster events), never a client's own idea.
//
//   await loadRoomAssets()                 profiles, the Styles, the Styles' AI hints (once per realm)
//   const room = createRoom({ mode, seed, styles, difficulty, authority, humans })
//   room.tick                              the next tick to run (uint32)
//   room.seats                             [{ slot, team, pos, styleId, controller, base, name, athlete }]
//                                          controller: 'human' | 'ai' | 'recovery' | 'cinematic' (in a held cinematic)
//   room.setController(slot, kind)         authority: queued; a roster event in a later tick frame, applied at a tick
//                                          boundary when the seat's athlete is at a safe point. Replica: refused.
//   room.produce(humanFrames)              AUTHORITY: (Map slot -> InputFrame bytes or decoded frame; a human seat
//                                          missing = an idle frame) -> the tick frame (Uint8Array). It runs the tick
//                                          itself: the AI's outputs are quantised into the frame as they are made and
//                                          the authority executes the decoded values
//   room.apply(frameBytes)                 replicas: decode strictly, apply, step 1/60 s (a hold tick: no step).
//                                          The authority: apply() of the frame produce() just returned commits it (no
//                                          second step - its sim already ran exactly that frame). Everywhere room.tick
//                                          and seats[].controller change only in apply(), by exactly one tick
//   room.hash() room.view() room.log room.sim room.over room.dispose()
//   inputPolicy { validate, repeat, merge, decode }   STYLE_IDS        (the server's: net-server.md s.10)
//   room.fastForward(frames, { perSlice, onProgress }) (async; a joiner)    room.rematchConfig()    room.enter()
//
// Directive 11 (W2; docs/anime/WORLD-PLAN.md, "Contracts"): the world's segments.
//   createRoom({ mode: 'lobby' | '1v1' | '2v2' | '3v3' | '5v5', stage: 'court' | 'beach' | 'forest', seed,
//                seats: [{ team, pos, ctl: 'human' | 'ai' | 'vacant', member?, loadout: { style, zone } }],
//                rules: { jerseys, aiReplace, loadoutPolicy: 'deadBall' | 'never' } })    (the older { styles, humans }
//                config keeps working; a lobby's seats are humans, `humans: [..]` = that many lobby seats)
//   room.stage / room.stageId / room.lobby; the stage id is in the room hash; dispose() takes every stage addition
//   (colliders, ball surface, the stage module's own) back to the realm's arena defaults
//   resolveStage(id)                     THE stage adapter: W3's src/anime/stage getStage(id) when it is there, else
//                                        the court fallback (play/court.js courtStage); an unknown id throws
//   lobby (authority; each a world event in a later tick frame, applied at that tick boundary everywhere):
//     room.addSeat({ seat?, member, loadout }) -> { ok, seat }   'seat.add': a human athlete at the next free lobby
//                                        spot (play/match.js LobbyMatch.spawnSpot); his seat is in the frames from the
//                                        next tick (the frame's seat count changes after the tick, as a live join's).
//                                        A removed seat's slot is reused (lowest first); up to match.lobby.max
//     room.removeSeat(seat)              'seat.remove': waits while a cinematic hold runs or a timeline holds him
//                                        (capped at maxWaitTicks); then a held ball drops loose at his feet, his
//                                        actions / ragdoll / abilities end, his Style comes off, the body goes. The
//                                        slot stays as a tombstone (kind 'none' in the frames, controller 'gone')
//   any mode:
//     room.setLoadout(seat, { style, zone }) 'loadout': lobby - at his next safe point (not mid-cinematic, not
//                                        awakened); a match - rules.loadoutPolicy 'deadBall': at the next dead ball
//                                        (prep / scoreReset / results) at a safe point, every ability slot of the new
//                                        Style on full cooldown; 'never': kept for the next game (rematchConfig)
//     room.bench(seat) / room.unbench(seat, ctl = 'ai')   = setController(seat, 'vacant' | ctl): a 'vacant' seat's
//                                        body is benched (play/roster.js bench: off the court, no collisions, not
//                                        targetable; a ball in its hands goes to a team-mate, else an opponent, else
//                                        loose), at the room's safe point (controller changes already wait for one);
//                                        any other controller puts it back at a sideline entry point (roster.entryPoint)
//     room.event({ type: 'seat.add' | 'seat.remove' | 'loadout' | 'bench' | 'unbench' | 'ctl', seat, ... })   W1's
//                                        one entry for the roster events above
//   Frames: controller / resize events as before; world events (seat.add / seat.remove / loadout) ride in a block
//   after the frame (header byte 1 = 2 then; frame.js decodes the rest unchanged). No AI in a lobby: the authority
//   makes no Styles AI and no Basketball: Zero AI there (ai/play/brain.js refuses an attach in a lobby).
// The sim never waits for anyone: presentation freezes (hit-stop, cineStep, director holds on the page, buzzer slow
// motion, the pick screen, layer.paused) never reach a room. A super cinematic is a sim hold counted in ticks
// (net/hold.js): room.sim.hold tells the page how far into it the room is.
import { HOOPS } from '../../config.js';
import { Hoop, setBallSurface } from '../../hoop.js';
import { setColliders } from '../../collide.js';
import { World } from '../../game/world.js';
import { bodyContact } from '../../contact/body.js';
import { handContact } from '../../contact/hands.js';
import { loadProfiles, PROFILES } from '../../athlete/profiles.js';
import { fatigueReset } from '../../athlete/fatigue.js';
import { setSpaceAthletes } from '../../dribble/space.js';
import { ARENA_COLLIDERS, arenaSurface } from '../arena.js';
import { courtStage, putColliders } from '../play/court.js';
import { teleport } from '../play/match.js';
import { EV } from '../play/contracts.js';
import { P } from '../parity/index.js';
import { entryIds } from '../core/ability.js';
import { getStyle, getZone, zoneAllowed } from '../core/style.js';
import { POSITIONS } from '../../team/roster.js';
import { simFrame } from '../sim.js';
import { createStylesLayer } from '../core/layer.js';
import { createPlay } from '../play/index.js';
import { createPlayAI } from '../ai/play/brain.js';
import { createStylesAI, loadHints } from '../ai/index.js';
import { loadStyles, STYLE_IDS } from '../styles/index.js';
import { directorFor } from '../anim/timeline.js';
import { pick100 } from '../styles/copycat/index.js';
import { Writer, Reader, KIND, CONTROLLERS, FrameError, VERSION as VERSION_CORE, writeHeader, writeEvents, decodeFrame } from './frame.js';
import { writeInput, readInput, NetHumanSource, RELEASE_KEYS, dirFromHeld } from './input.js';
import { createCapture, createReplayer } from './aitape.js';
import { createHolds, TICK_RATE } from './hold.js';
import { roomHash, hasher } from './hash.js';

export { STYLE_IDS };
export const DT = 1 / TICK_RATE;
export const SIZES = Object.freeze({ '1v1': 1, '2v2': 2, '3v3': 3, '5v5': 5 });
export const LOBBY = 'lobby';
export const LOADOUT_POLICIES = Object.freeze(['deadBall', 'never']);
export class RoomError extends Error { constructor(msg) { super(`room: ${msg}`); this.name = 'RoomError'; } }

// ---------------------------------------------------------------- assets (async, once per realm)
const ASSETS = { ready: false, loading: null };
// W3's stage module, its sim half (src/anime/stage/sim.js: getStage(id), applyStage(stage, ctx), disposeStage()) - never
// stage/index.js, whose page wiring loads the render part (canvases, the street game's maps): the sim's module graph
// (tools/mp-det.mjs --lint) stays free of browser-only code
let STAGES = null, STAGES_ERR = null;
export function loadRoomAssets({ profileBase = 'athletes/' } = {}) {
  if (ASSETS.ready) return Promise.resolve();
  if (!ASSETS.loading) {
    ASSETS.loading = (async () => {
      if (!PROFILES.list.length) await loadProfiles(profileBase);
      await loadStyles((e) => { throw e; });
      await loadHints();
      try { STAGES = await import('../stage/sim.js'); } catch (e) { STAGES = null; STAGES_ERR = String(e?.message || e); }
      ASSETS.ready = true;
    })();
  }
  return ASSETS.loading;
}
export const stageModule = () => ({ loaded: !!STAGES, error: STAGES_ERR });
// THE stage adapter: W3's descriptor when its module has it, the court fallback otherwise (missing fields filled from
// the court: colliders, floor, roam, spawns). The same code on the server and every page: the same stage everywhere.
export function resolveStage(id = 'court') {
  let S = null;
  if (typeof STAGES?.isStageId === 'function' && !STAGES.isStageId(id)) throw new RoomError(`stage ${id}: unknown`);
  try { S = STAGES?.getStage?.(id) || null; } catch (e) { throw new RoomError(`stage ${id}: ${e?.message || e}`); }
  const C = courtStage();
  if (!S) { if (id === 'court') return C; throw new RoomError(`stage ${id}: not available`); }
  if (S.colliders && S.surfaceAt && S.roam && S.spawns?.lobby?.length) return S;
  return { ...S, colliders: S.colliders || C.colliders, surfaceAt: S.surfaceAt || C.surfaceAt, roam: S.roam || C.roam, spawns: { ...C.spawns, ...(S.spawns || {}), lobby: S.spawns?.lobby?.length ? S.spawns.lobby : C.spawns.lobby } };
}
// a loadout as the sim takes it: a known, selectable Style; a Zone only if it is a selectable one (else the Style's own).
// `special`: the restricted Styles this room's rules allow (rules.special; registerStyle({ restricted: true }), e.g.
// SKARP: never dealt or listed, worn only where the server put it in the rules - docs/anime/skarp.md), with their own Zones
export function cleanLoadout(lo, special = NO_SPECIAL) {
  const id = typeof lo?.style === 'string' ? lo.style : null;
  const style = id && getStyle(id) && (STYLE_IDS.includes(id) || special.includes(id)) ? id : null;
  if (!style) return null;
  const z = typeof lo.zone === 'string' && lo.zone ? lo.zone : null;
  const zone = z && (zoneAllowed(z) || (special.includes(style) && getZone(z)?.style === style)) ? z : null;
  return zone ? { style, zone } : { style };
}
const NO_SPECIAL = Object.freeze([]);
// rules.special as the room keeps it: registered restricted Style ids only (at most 8)
export const specialOf = (rules) => (Array.isArray(rules?.special) ? rules.special.filter((id) => typeof id === 'string' && getStyle(id)?.restricted === true).slice(0, 8) : NO_SPECIAL);
// WORLD-PLAN seats -> the room's own shape: slot = team * size + k (each team's seats in their order)
function fromSeats(list, size, special = NO_SPECIAL) {
  const out = { styles: { home: [], away: [] }, ctl: new Map(), member: new Map(), pos: new Map() };
  const k = [0, 0];
  for (const s of list || []) {
    const team = s?.team === 1 ? 1 : s?.team === 0 ? 0 : -1;
    if (team < 0 || k[team] >= size) continue;
    const slot = team * size + k[team], lo = cleanLoadout(s.loadout, special);
    (team ? out.styles.away : out.styles.home)[k[team]] = lo || undefined;
    out.ctl.set(slot, CONTROLLERS.includes(s.ctl) ? s.ctl : 'ai');
    if (s.member != null) out.member.set(slot, String(s.member).slice(0, 64));
    if (POSITIONS.includes(s.pos)) out.pos.set(slot, s.pos);
    k[team]++;
  }
  return out;
}
export const roomAssetsReady = () => ASSETS.ready;
export async function openRoom(cfg) { await loadRoomAssets(cfg?.assets); return createRoom(cfg); }

// ---------------------------------------------------------------- the server's input policy (one human seat's InputFrame bytes)
// validate(bytes) -> null | reason        repeat(last) -> bytes: the held keys, no edge (a missing frame never presses
// twice)        merge([bytes...]) -> bytes: every press and release of all of them, the newest held keys / mouse / pick
// (late frames folded into one tick: no press is lost; within the tick presses come first, then releases)
// decode(bytes) -> InputFrame (produce takes the bytes or decoded frames)
const parseInput = (b) => { const r = new Reader(b); const f = readInput(r); if (r.left) r.fail(`${r.left} trailing bytes`); return f; };
// (the page's and the tests' encoder: one InputFrame { held, pressed, released, mouse, pick } -> its 5-10 bytes)
export const encodeInput = (f) => { const w = new Writer(16); writeInput(w, f); return w.done(); };
export const inputPolicy = Object.freeze({
  validate(b) {
    if (!(b instanceof Uint8Array)) return 'not bytes';
    if (b.length < 5 || b.length > 10) return `length ${b.length}`;
    try { parseInput(b); return null; } catch (e) { return String(e?.message || e); }
  },
  repeat(b) { const f = parseInput(b); return encodeInput({ held: f.held, pressed: 0, released: 0, mouse: null, pick: null }); },
  merge(list) {
    const out = { held: 0, pressed: 0, released: 0, mouse: null, pick: null };
    for (const b of list) { const f = parseInput(b); out.held = f.held; out.pressed |= f.pressed; out.released |= f.released; if (f.mouse) out.mouse = f.mouse; if (f.pick != null) out.pick = f.pick; }
    return encodeInput(out);
  },
  decode: (b) => parseInput(b),
});

const NEUTRAL = () => ({ dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false });
const FX_FIXED = Object.freeze({ quality: 'high', reducedMotion: false, reducedFlash: false });
const RELEASE_ALL = (1 << RELEASE_KEYS.length) - 1;

// the deal's seed stride: 3 (pageMatch's, unchanged for 8 Styles), else the next odd prime coprime with the number of
// Styles - with 12, seed * 3 % 12 only ever starts at 4 of them (directive 10, A07)
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const dealStride = (n) => { for (const k of [3, 5, 7, 11, 13, 17, 19, 23]) if (gcd(k, n) === 1) return k; return 1; };
// the styles a room deals when the config gives none: pageMatch's deal, for every seat (nobody is 'you')
export function dealStyles(mode, seed) {
  const size = SIZES[mode] || 1, ids = STYLE_IDS, n = ids.length, m = dealStride(n), deal = (k) => ids[(seed * m + k) % n];
  return { home: Array.from({ length: size }, (_, k) => deal(k)), away: Array.from({ length: size }, (_, k) => deal(k + size)) };
}

// (the server keeps a game's styles as one id per seat, team 0 first: the same thing as { home, away })
// (a restricted Style only where `special` allows it: its seat gets the deal)
function normStyles(st, mode, seed, special = NO_SPECIAL) {
  const size = SIZES[mode] || 1, deal = dealStyles(mode, seed);
  if (!st) return deal;
  const barred = (id) => typeof id === 'string' && getStyle(id)?.restricted === true && !special.includes(id);
  const pick = (v, d) => (typeof v === 'string' && (STYLE_IDS.includes(v) || special.includes(v)) ? v : v && typeof v === 'object' ? (barred(v.style) ? d : v) : d);
  if (Array.isArray(st)) return { home: deal.home.map((d, k) => pick(st[k], d)), away: deal.away.map((d, k) => pick(st[size + k], d)) };
  return { home: deal.home.map((d, k) => pick(st.home?.[k], d)), away: deal.away.map((d, k) => pick(st.away?.[k], d)) };
}

let OWNER = null;          // the room whose colliders / floor / dribble space are in force in this realm (see enter)
// (the match states a 'deadBall' loadout may land in)
const DEAD_STATES = new Set(['prep', 'scoreReset', 'results']);
export function createRoom(cfg = {}) {
  OWNER = null;            // (creating a room sets the module-wide state: every room re-enters at its next step)
  if (!ASSETS.ready) throw new RoomError('assets not loaded: await loadRoomAssets() first');
  const mode = cfg.mode || '3v3', lobby = mode === LOBBY, size = lobby ? 0 : SIZES[mode];
  if (!lobby && !size) throw new RoomError(`mode ${mode}`);
  const seed = (cfg.seed ?? 1) >>> 0, difficulty = cfg.difficulty || 'normal', authority = !!cfg.authority;
  const stage = resolveStage(cfg.stage || 'court'), stageId = stage.id;
  const rules = {
    jerseys: cfg.rules?.jerseys !== false, aiReplace: cfg.rules?.aiReplace !== false,
    loadoutPolicy: LOADOUT_POLICIES.includes(cfg.rules?.loadoutPolicy) ? cfg.rules.loadoutPolicy : 'deadBall',
    special: specialOf(cfg.rules),          // (the restricted Styles the server allowed in this room: fixed for the segment)
  };
  const clean = (lo) => cleanLoadout(lo, rules.special);
  // (I1) rules.matchTicks: a match this many ticks long (the server's MATCH_TICKS, its tests): the clock is that long
  // and a tie at the buzzer ends it too (no sudden death), so it always reaches the results
  const matchTicks = !lobby && Number.isInteger(cfg.rules?.matchTicks) && cfg.rules.matchTicks > 0 ? cfg.rules.matchTicks : 0;
  if (matchTicks) rules.matchTicks = matchTicks;
  const seatCfg = !lobby && Array.isArray(cfg.seats) ? fromSeats(cfg.seats, size, rules.special) : null;
  const styles = lobby ? null : normStyles(seatCfg ? seatCfg.styles : cfg.styles, mode, seed, rules.special);
  const recoveryTicks = cfg.recoveryTicks ?? 0, maxWaitTicks = cfg.maxWaitTicks ?? 600;
  const humans0 = new Set(lobby ? [] : cfg.humans || []), vacant0 = new Set();
  if (seatCfg) for (const [slot, c] of seatCfg.ctl) { if (c === 'human') humans0.add(slot); else if (c === 'vacant') vacant0.add(slot); }

  // ------------------------------------------------------------ the world (harness makeSim: the stage, contact)
  putColliders(stage.colliders); setBallSurface(stage.surfaceAt);
  const hoops = HOOPS.map((h) => new Hoop(h)), balls = [];
  const world = new World({ hoops, balls });
  world.stages.push(bodyContact, handContact);
  const env = { people: [], crowd: { hype: 0, streak: 0, misses: 0 }, athletes: world.athletes, world };
  setSpaceAthletes(world.athletes);
  const hooks = { inputs: [], substep: [], events: [], frame: [], freeze: [], camera: [], draw: { ground: [], under: [], over: [], air: [], screen: [] }, post: [] };
  let match = null;
  const getMatch = () => match;
  const S = { world, balls, hooks, onCatch: null, get match() { return match; } };

  // ------------------------------------------------------------ the Styles layer and the play layer
  const layer = createStylesLayer({ world, balls, hooks, getMatch, seed });
  // (a room is never paused by a page's cinematic: presentation can't refuse an ability on one replica only)
  Object.defineProperty(layer, 'paused', { configurable: true, get: () => () => false, set: () => {} });
  const play = createPlay({ world, layer, hooks, getMatch });
  play.court?.useStage?.(stage);

  // ------------------------------------------------------------ seats (filled once the match has spawned)
  const seats = [], seatOf = new Map();
  const isHumanSeat = (p) => { const s = seatOf.get(p); return s ? s.base !== 'ai' : false; };

  // ------------------------------------------------------------ the AI: run on the authority, a tape on replicas
  // (a lobby has none at all: humans only - directive 11)
  let stylesAI = null, playAI = null, cap = null, rep = null;
  if (authority) {
    cap = createCapture({ world, play, layer });
    if (!lobby) {
      stylesAI = createStylesAI({ layer, world, getMatch, isHuman: isHumanSeat, seed, difficulty, autoLoad: false });
      hooks.inputs.push(cap.wrapHook(stylesAI.inputs));
      playAI = createPlayAI(play, { difficulty, styles: stylesAI, seed });
    }
  } else {
    rep = createReplayer({ world, play, layer });
    hooks.inputs.push(rep.hook);
  }
  // the director the Styles' sim timelines run on (Copy Chain, the Emperor's ultimate): headless semantics - its holds
  // take no sim time (the room holds instead) - created now so its hook has one fixed place
  const D = directorFor(hooks, { world, engine: layer.engine, getMatch, settings: () => FX_FIXED });
  Object.defineProperty(D, 'present', { configurable: true, get: () => false, set: () => {} });
  const holds = createHolds({ bus: layer.bus, director: D, rules: cfg.holds });

  // ------------------------------------------------------------ humans: InputFrames in, the sim's input path out
  const idleCtrl = { playBrain: true, idle: true, info: { role: '-', state: 'recovery' }, read: () => NEUTRAL() };
  // (first in hooks.inputs, as main.js's: play.input's human sources follow the seats - play.reset clears them)
  const syncHumans = () => {
    for (const s of seats) {
      if (s.gone) continue;
      const want = s.base === 'human', has = play.input.isHuman(s.athlete);
      if (want && !has) play.input.setHuman(s.athlete, s.src.source);
      else if (!want && has) play.input.setHuman(s.athlete, null);
    }
  };
  hooks.inputs.unshift(syncHumans);
  // (last in hooks.inputs, as main.js's ability hook: C V B T G, then the Copycat menu key, slot order)
  const netHook = (w) => {
    for (const s of seats) {
      if (s.base !== 'human') continue;
      const p = s.athlete;
      // (buffer: a press a moment too early - mid-move, in a stun's last frames - waits for its window, as on the single-player page;
      // cfg.buffer false: the first rooms' behaviour, for replaying their saved logs)
      if (!cfg.abilityKeys) for (const slot of s.src.takeAbilities()) layer.activate(p, slot, { dir: w.frameInputs.get(p)?.dir, buffer: cfg.buffer !== false });
      const k = s.src.takePick();
      // (a digit: the Copycat menu first, else the running ability's own pick - THIEF's Move Viewer, directive 10)
      if (k != null) { const r = pick100(p, k); if (!r?.ok && layer.pick) layer.pick(p, k); }
    }
  };
  hooks.inputs.push(netHook);
  // (request 14 s.17, every press answers: an ability press in a HOLD tick - the sim doesn't step - is answered in that
  // tick, the same on the authority and every replica (the frame's inputs, the hold's ticks): in the hold's last
  // CINE_TAIL s it waits in the press buffer and fires on the first step after the hold; earlier it is refused 'in a
  // cinematic' - never an action seconds later. cfg.buffer false (the first rooms' logs): kept, delivered after it)
  const holdPresses = () => {
    if (cfg.buffer === false) return;
    const left = holds.state.left / TICK_RATE;
    for (const s of seats) {
      if (s.base !== 'human' || s.gone) continue;
      for (const slot of s.src.takeAbilities()) { const d = dirFromHeld(s.src.held); layer.pausedPress(s.athlete, slot, { dir: d && (d.x || d.y) ? d : undefined, buffer: true }, left); }
    }
  };

  // ------------------------------------------------------------ the match (or the lobby)
  const brainFor = (a, info) => {
    const slot = info.team * size + info.slot;
    if (authority) return cap.wrapBrain(playAI.brainFor(a, info), slot, a);
    return rep.ctrl(slot);
  };
  function mkSeat(slot, team, k, a) {
    return {
      slot, team, get pos() { return a.playTeam?.pos || (lobby ? null : 'F'); }, name: a.name, athlete: a,
      base: 'ai', src: new NetHumanSource({ abilityKeys: !!cfg.abilityKeys }), pending: null, waited: 0, leaving: false, recoveryLeft: 0, info: { team, slot: k, pos: a.playTeam?.pos ?? null, you: false },
      member: null, gone: false, benched: false, nextLoadout: null,
      get styleId() { return layer.styleOf(a)?.id || null; },
      get zoneId() { return a.anime?.zoneId || null; },
      pub: 'ai',            // the controller as of the last applied frame (the authority: published at apply)
      get controller() { return this.gone ? 'gone' : holds.involves(a) ? 'cinematic' : this.pub; },
    };
  }
  // a lobby athlete: on nobody's team, at the next free lobby spot, his Style (the seed's deal when none is given)
  const nameTaken = (n) => world.athletes.some((q) => q.name === n) || seats.some((x) => !x.gone && x.name === n);
  // at: a carried spot { x, y, face } (a lobby segment that follows another one: everybody stays where he was), used
  // when it is a finite point inside the roam bounds; else the next free lobby spot
  const carried = (at) => !!at && Number.isFinite(at.x) && Number.isFinite(at.y) && play.court.inRoam(at.x, at.y, 0);
  function lobbyBody(slot, member, lo, spot = null) {
    let base = member != null && String(member) !== '' ? String(member).slice(0, 24) : `Player ${slot + 1}`, name = base;
    for (let i = 2; nameTaken(name); i++) name = `${base} ${i}`;
    const at = carried(spot) ? { x: spot.x, y: spot.y, face: Number.isFinite(spot.face) ? spot.face : 0 } : match.spawnSpot();
    const ids = STYLE_IDS, style = lo?.style || ids[(seed * dealStride(ids.length) + slot) % ids.length];
    const a = play.teams.spawnFree({ name, seed: 7000 + slot * 13 + (seed % 89) * 3, x: at.x, y: at.y, facing: at.face, styleId: style, zone: lo?.zone || null, profiles: PROFILES, hoops, env, surfaceAt: stage.surfaceAt, ctrl: idleCtrl });
    teleport(a, at.x, at.y, at.face);
    // a carried seat (a lobby roll) keeps his cooldowns, charges, uses and meters - only for the same Style
    if (carried(spot) && a.anime && (!spot.style || spot.style === layer.styleOf(a)?.id)) {
      if (Array.isArray(spot.abil) && a.anime.abil) for (const e of spot.abil) if (Array.isArray(e) && typeof e[0] === 'string' && e[1] && typeof e[1] === 'object') {
        // (a field the carry left out was not finite there: Infinity, or null for cdOverride - abil states are made lazily,
        // so the fresh athlete may have none yet)
        const st = { cd: 0, cdMax: Infinity, charges: Infinity, chargesMax: Infinity, uses: Infinity, usesMax: Infinity, cdOverride: null };
        for (const f of Object.keys(st)) if (Number.isFinite(e[1][f])) st[f] = e[1][f];
        a.anime.abil.set(e[0], st);
      }
      if (Array.isArray(spot.meter) && a.anime.meter) { const m = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0); a.anime.meter.awaken = m(spot.meter[0]); a.anime.meter.zone = m(spot.meter[1]); }
    }
    match.addMember(a);
    const s = mkSeat(slot, null, slot, a);
    s.member = member != null && String(member) !== '' ? String(member).slice(0, 64) : null;
    return s;
  }
  if (lobby) {
    match = play.match.start({ mode: LOBBY, seed: 500 + seed });
    if (!match) throw new RoomError('the lobby did not start');
    // the lobby's first seats: config, the same on every replica (not events)
    const first = Array.isArray(cfg.seats) ? cfg.seats : Array.from({ length: Math.max(0, (cfg.humans || []).length) }, () => ({}));
    first.slice(0, P('match.lobby.max')).forEach((x, k) => {
      const s = lobbyBody(k, x?.member ?? null, clean(x?.loadout), x?.at || null);
      seats.push(s); seatOf.set(s.athlete, s);
    });
    // (a carried ball: where the last segment's was, at rest)
    const cb = cfg.ball;
    if (cb && carried(cb)) for (const b of balls) if (match.ownsBall(b) && !b.heldBy) { b.x = cb.x; b.y = cb.y; b.z = Number.isFinite(cb.z) && cb.z > 0 ? Math.min(cb.z, 3) : 0.5; b.vx = 0; b.vy = 0; b.vz = 0; }
  } else {
    match = play.match.start({ mode, you: null, seed: 500 + seed, styles, env, hoops, surfaceAt: stage.surfaceAt, profiles: PROFILES, brainFor, ...(matchTicks ? { rules: { clock: matchTicks * DT, overtime: 'none' } } : {}) });
    if (!match) throw new RoomError(`mode ${mode} did not start`);
    for (let team = 0; team < 2; team++) {
      match.teams[team].forEach((a, k) => {
        const s = mkSeat(team * size + k, team, k, a);
        seats.push(s); seatOf.set(a, s);
      });
    }
  }
  for (const a of world.athletes) fatigueReset(a);
  // ------------------------------------------------------------ live team size (directive 09 s.11; play/roster.js)
  // room.resize(n) on the authority -> a 'resize' event in a tick frame -> play.roster.resize(n) on every replica at
  // that tick boundary. The roster brings each new athlete on at its own safe moment (a frame end); the roster asks
  // this adapter for his AI then, and his room seat is appended after that step - on every replica after the same
  // tick, so the frames' seat count changes on the same tick everywhere. New slots follow the old ones (a slot is an
  // index into room.seats; the team is the seat's own field).
  const newcomers = [];
  let pendingSize = 0;
  const teamSize = () => (lobby ? 0 : match ? Math.max(...[0, 1].map((t) => seats.filter((s) => s.team === t).length), match.teams[0].length, match.teams[1].length) : size);
  if (!lobby) play.roster?.useAI?.({
    attach(p, info = {}) {
      const known = seatOf.get(p) || newcomers.find((n) => n.athlete === p);
      if (known) return aiCtrl(known, 'ai');
      // (until his seat is in the frames - the end of this tick - he stands: a tick has no tape for him yet)
      const s = mkSeat(seats.length + newcomers.length, info.team, info.slot, p);
      s.gate = { playBrain: true, idle: true, info: { role: '-', state: 'joining' }, read: () => NEUTRAL() };
      s.inner = aiCtrl(s, 'ai');
      newcomers.push(s);
      return s.gate;
    },
    detach(p) { if (authority) playAI?.detach?.(p); },
  });
  // the lobby's arrivals of this tick (seat.add): in the world now, in the frames from the next tick
  const arrivals = [], reserved = new Set();
  const seatNewcomers = () => {
    for (const s of newcomers.splice(0)) {
      seats.push(s); seatOf.set(s.athlete, s);
      if (s.athlete.ctrl === s.gate) s.athlete.ctrl = s.inner;
      s.gate = s.inner = null;
    }
    arrivals.sort((a, b) => a.slot - b.slot);
    for (const s of arrivals.splice(0)) {
      if (seats[s.slot]?.gone) seats[s.slot] = s;
      else if (s.slot === seats.length) seats.push(s);
      else { errors.push(`seat.add ${s.slot}: no such slot`); continue; }
      seatOf.set(s.athlete, s);
      reserved.delete(s.slot);
      setBase(s, 'human');
    }
  };
  function doResize(n) {
    if (lobby || typeof play.roster?.resize !== 'function') return;
    const cur = teamSize();
    if (!(n > cur)) return;                                                 // (a room only grows: nobody is taken off)
    // the new athletes' Styles: dealt from the room's seed, the same everywhere
    // (the first one the team doesn't have yet, from a seeded start)
    const ids = STYLE_IDS, st = { home: [], away: [] };
    for (const team of [0, 1]) {
      const have = new Set(seats.filter((x) => x.team === team).map((x) => x.styleId)), list = team ? st.away : st.home;
      for (let k = cur; k < n; k++) {
        let i = (seed * dealStride(ids.length) + team * 5 + k * 7 + 11) % ids.length, tries = 0;
        while (have.has(ids[i]) && tries++ < ids.length) i = (i + 1) % ids.length;
        have.add(ids[i]); list.push(ids[i]);
      }
    }
    try { const r = play.roster.resize(n, { styles: st }); if (!r.ok) errors.push(`resize ${n}: ${r.reason}`); } catch (e) { errors.push(`resize ${n}: ${e.message}`); }
  }
  const applyEvent = (e) => { if (e.type === 'resize') doResize(e.size); else setBase(seats[e.slot], e.controller); };

  // the seat's AI controller from now on: the authority attaches a brain at the sim as it is (ai/play attach: no
  // reset, a settle time, the held keys inherited; 'recovery' = its withholding mode), a replica plays the tape
  function aiCtrl(s, kind) {
    if (!authority) return rep.ctrl(s.slot);
    const p = s.athlete;
    const b = typeof playAI.attach === 'function'
      ? playAI.attach(p, { team: s.info.team, slot: s.info.slot, pos: s.info.pos, recovery: kind === 'recovery', takeover: true, ctrl: false })
      : playAI.brainFor(p, s.info);
    return cap.wrapBrain(b, s.slot, p);
  }
  // the bench (directive 11): a 'vacant' seat's body off the court; any other controller puts it back on first
  function benchSeat(s) {
    if (lobby || s.benched || s.gone) return;
    let r = null;
    try { r = play.roster?.bench?.(s.athlete, { why: 'vacant' }); } catch (e) { errors.push(`bench ${s.slot}: ${e.message}`); }
    s.benched = !!r?.ok;
  }
  function unbenchSeat(s) {
    if (!s.benched) return;
    try { play.roster?.unbench?.(s.athlete, { why: 'seat' }); } catch (e) { errors.push(`unbench ${s.slot}: ${e.message}`); }
    s.benched = !!play.roster?.benched?.(s.athlete);
  }
  function setBase(s, kind) {
    const p = s.athlete;
    if (s.benched && kind !== 'vacant') unbenchSeat(s);
    let ctrl;
    if (kind === 'human') { ctrl = s.src.ctrl; if (authority) playAI?.detach?.(p); }
    else if (kind === 'vacant') ctrl = idleCtrl;                             // (the body stands - then goes to the bench)
    else ctrl = aiCtrl(s, kind);
    s.src.clear();
    s.base = kind; s.leaving = false; s.letGo = false; s.pending = null; s.waited = 0;
    s.recoveryLeft = kind === 'recovery' ? recoveryTicks : 0;
    // (the live-roster layer, A04, when present owns the sim operation; else the fixed-seat fallback)
    let done = false;
    if (!lobby && typeof play.roster?.setController === 'function') {
      // (the room already waited for its own safe point; a human seat's source goes with its controller)
      try { const r = play.roster.setController(p, { controller: kind, ctrl, source: kind === 'human' ? s.src.source : undefined, force: true }); done = r?.ok !== false && p.ctrl === ctrl; } catch (e) { play.report?.(e, 'room roster'); }
    }
    if (!done) p.ctrl = ctrl;
    play.input.setHuman(p, kind === 'human' ? s.src.source : null);
    if (kind === 'vacant') benchSeat(s);
  }

  // the initial controllers: config, the same on every replica (not events)
  for (const s of seats) {
    if (lobby || humans0.has(s.slot)) { setBase(s, 'human'); s.pub = 'human'; }
    else if (vacant0.has(s.slot)) { setBase(s, 'vacant'); s.pub = 'vacant'; }
    if (seatCfg?.member.has(s.slot)) s.member = seatCfg.member.get(s.slot);
  }
  // the configured positions (labels: swapped with the team-mate who has it)
  if (seatCfg?.pos.size && play.roster?.setPos) {
    for (const [slot, pos] of seatCfg.pos) {
      const s = seats[slot], R = play.roster, rs = s && R.seatOf(s.athlete);
      if (!rs || rs.pos === pos) continue;
      const other = R.seats().find((x) => x.team === rs.team && x.pos === pos);
      if (other) R.swap(rs.slot, other.slot); else R.setPos(rs.slot, pos);
    }
    for (const s of seats) s.info.pos = s.athlete.playTeam?.pos ?? s.info.pos;
  }

  // ------------------------------------------------------------ safe points (controller changes wait for one)
  const heldAny = (p) => { const h = p.play?.held; if (!h) return false; for (const k in h) if (h[k] != null) return true; return false; };
  function safe(p) {
    if (holds.state.left > 0) return false;
    if (play.actions.runs(p).length) return false;
    if (p.move?.shot) return false;
    if (heldAny(p)) return false;
    if (play.reserve?.of?.(p)) return false;
    if ((p.anime?.runs || []).some((r) => !r.done)) return false;
    if (holds.inTimeline(p)) return false;
    if (p.grounded === false) return false;
    return true;
  }
  const dueEvents = () => {
    const ev = [];
    if (pendingSize) { ev.push({ type: 'resize', size: pendingSize }); pendingSize = 0; }
    for (const s of seats) {
      if (s.gone) continue;
      if (s.base === 'recovery' && recoveryTicks > 0 && !s.pending && --s.recoveryLeft <= 0) s.pending = 'ai';   // (opt-in: the server's grace usually decides)
      if (!s.pending) continue;
      if (s.pending === s.base) { s.pending = null; s.leaving = false; continue; }
      if (safe(s.athlete) || ++s.waited >= maxWaitTicks) ev.push({ type: 'controller', slot: s.slot, controller: s.pending, forced: s.waited >= maxWaitTicks });
    }
    return ev;
  };
  // a 'vacant' body the bench refused (its ball could go nowhere): tried again at every tick boundary, everywhere
  const retryBench = () => { if (lobby) return; for (const s of seats) if (s.base === 'vacant' && !s.benched && !s.gone && safe(s.athlete)) benchSeat(s); };

  // ------------------------------------------------------------ world events (directive 11): queued on the authority
  const wq = [];
  const awakened = (p) => !!p?.anime?.awaken?.active || !!layer.state?.(p)?.awaken?.active;
  function loadoutDue(s, q) {
    if (s.benched) return true;                       // (off the court: nothing of it is running)
    const p = s.athlete;
    if (holds.state.left > 0 || holds.involves(p) || holds.inTimeline(p) || awakened(p)) return false;
    if (q.dead && !DEAD_STATES.has(match.state)) return false;
    return safe(p);
  }
  const dueWorld = () => {
    const out = [], removed = new Set(), max = P('match.lobby.max');
    let live = liveSeats();
    for (let i = 0; i < wq.length; i++) {
      const q = wq[i];
      let due = false;
      // (a reused slot: once the seat.remove ahead of it has gone - in an earlier tick or earlier in this one; and
      // never past the lobby's size while a leaver is still on his way out)
      // (and never past something still queued ahead of it for the same slot: an add, then its remove, then this)
      if (q.type === 'seat.add') { due = !wq.some((o, j) => j < i && o.slot === q.slot && o.type !== 'loadout') && (q.slot >= seats.length || !!seats[q.slot]?.gone || removed.has(q.slot)) && live < max; if (due) live++; }
      else {
        const s = seats[q.slot];
        // (a remove behind its own seat's add - see removeSeat - waits for the add to land)
        if (!s && (out.some((o) => o.type === 'seat.add' && o.slot === q.slot) || wq.some((o, j) => j < i && o.type === 'seat.add' && o.slot === q.slot))) continue;
        if (!s || s.gone) { wq.splice(i--, 1); continue; }
        // (a ball he caught this very frame can't change hands again until the next one: engine canTransfer)
        if (q.type === 'seat.remove') due = (holds.state.left <= 0 && !holds.inTimeline(s.athlete) && (!s.athlete.ball || play.engine.canTransfer())) || ++q.waited >= maxWaitTicks;
        else if (q.type === 'loadout') due = loadoutDue(s, q);
      }
      if (due) { out.push({ type: q.type, slot: q.slot, member: q.member, style: q.style, zone: q.zone }); wq.splice(i--, 1); if (q.type === 'seat.remove') { removed.add(q.slot); live--; } }
    }
    return out;
  };
  // every ability slot of p's Style on its full cooldown, every charge spent (a Style swapped in mid-match)
  function fullCooldowns(p) {
    const rec = p.anime;
    if (!rec?.style || !layer.abilities?.stateOf) return;
    for (const sl of ['a1', 'a2', 'a3']) for (const id of entryIds(rec.slotMap?.[sl])) {
      const ab = layer.abilityDef(id); if (!ab) continue;
      const st = layer.abilities.stateOf(p, ab);
      if (!(st.cdMax > 0)) continue;
      st.charges = 0; st.cd = st.cdMax;
    }
  }
  function applyLoadout(s, style, zone) {
    const p = s.athlete;
    try { layer.equip(p, style, zone ? { zone } : {}); } catch (e) { errors.push(`loadout ${s.slot}: ${e.message}`); return; }
    if (!lobby) fullCooldowns(p);
    play.emit(EV.MATCH + 'loadout', { who: p, style, zone: p.anime?.zoneId ?? null, lobby, slot: s.slot });
  }
  function lobbyRemove(s) {
    const p = s.athlete;
    match.removeMember(p, 'left');                                         // (a held ball: loose at his feet)
    try { play.actions.end(p, 'left'); } catch (e) { play.report?.(e, 'room leave actions'); }
    try { play.ragdoll?.end?.(p, 'left'); } catch (e) { play.report?.(e, 'room leave ragdoll'); }
    try { play.reserve?.of?.(p)?.cancel?.('left'); } catch (e) { play.report?.(e, 'room leave reservation'); }
    play.input.setHuman(p, null);
    play.emit(EV.MATCH + 'roster', { who: p, change: 'leave', slot: s.slot, team: null, pos: null, controller: s.base, from: s.base, why: 'left' });
    play.teams.despawnFree(p);                                             // (his Style off: his abilities end)
    p.ctrl = null; p.play = null;
    seatOf.delete(p);
    s.src.clear();
    s.gone = true; s.base = 'gone'; s.pending = null; s.leaving = false;
  }
  function applyWorld(e) {
    if (e.type === 'seat.add') {
      const s = lobbyBody(e.slot, e.member || null, e.style ? { style: e.style, zone: e.zone || null } : null);
      arrivals.push(s);
    } else if (e.type === 'seat.remove') lobbyRemove(seats[e.slot]);
    else if (e.type === 'loadout') applyLoadout(seats[e.slot], e.style, e.zone || null);
  }
  // a replica's check of a frame's world events before anything changes (they come from the authority: a bad one is a
  // desync or a forged frame)
  function checkWorld(list) {
    const gone = new Set(), took = new Set();
    let appends = 0, live = seats.filter((s) => !s.gone).length;
    for (const e of list) {
      const s = seats[e.slot];
      if (e.type === 'seat.add') {
        if (!lobby) throw new RoomError('seat.add outside a lobby');
        const free = (s?.gone || gone.has(e.slot)) && !took.has(e.slot);
        if (!free && e.slot !== seats.length + appends) throw new RoomError(`seat.add: slot ${e.slot} is not free`);
        if (!free) appends++;
        took.add(e.slot);
        if (e.style && !clean({ style: e.style })) throw new RoomError(`seat.add: style ${e.style}`);
        if (++live > P('match.lobby.max')) throw new RoomError('seat.add: the lobby is full');
      } else {
        if (!s || s.gone || gone.has(e.slot)) throw new RoomError(`${e.type}: no seat ${e.slot}`);
        if (e.type === 'seat.remove') { if (!lobby) throw new RoomError('seat.remove outside a lobby'); gone.add(e.slot); live--; }
        else if (!clean({ style: e.style })) throw new RoomError(`loadout: style ${e.style}`);
      }
    }
  }

  // ------------------------------------------------------------ one tick
  let t = 0, disposed = false, staged = null;
  const errors = [];
  const log = [];
  // the engine's module-wide state as THIS room needs it: the stage's solids plus the play court's walls while its
  // match has them up (play/court.js applyWalls), the stage's floor, its athletes for the dribble space, the stage
  // module's own (W3: crater surface ...). (Resetting to the arena alone took the walls away on a page - the server
  // kept its own - and the first body to reach a wall desynced.) A realm can hold more than one room for a moment (a
  // page's next game, a resync): whichever room steps next takes the state back (OWNER).
  const enter = () => {
    if (STAGES?.applyStage) { try { STAGES.applyStage(stage, { play, world, room }); } catch (e) { errors.push(`stage ${stageId}: ${e?.message || e}`); } }
    putColliders(play.court?.colliders ? play.court.colliders() : ARENA_COLLIDERS); setBallSurface(stage.surfaceAt); setSpaceAthletes(world.athletes); OWNER = room;
  };
  const step = () => {
    if (OWNER !== room) enter();
    setSpaceAthletes(world.athletes);
    t += DT; world.clock = t;
    simFrame(S, DT, DT, null);
  };
  // (a 'recovery' seat is the AI in its recovery mode, ai/play: it keeps playing while the person is away)
  const expectKind = (base, hold) => (base === 'gone' ? 'none' : base === 'human' ? 'human' : base === 'ai' || base === 'recovery' ? (hold ? 'none' : 'ai') : 'idle');
  const publish = () => { for (const s of seats) s.pub = s.base; };
  const liveSeats = () => seats.filter((s) => !s.gone).length;

  const room = {
    mode, seed, authority, size, lobby, stage, stageId, rules, cfg: { ...cfg, mode, seed, difficulty, styles, stage: stageId, rules },
    get tick() { return room._tick; }, _tick: 0,
    seats,
    log, errors, catchingUp: false,
    sim: null,
    setController(slot, kind) {
      const s = seats[slot];
      if (!s || s.gone) return { ok: false, reason: 'no such seat' };
      if (!CONTROLLERS.includes(kind)) return { ok: false, reason: `controller ${kind}` };
      if (!authority) return { ok: false, reason: 'replica: controllers change through tick frames' };
      if (lobby) return { ok: false, reason: 'lobby: humans only (seat.add / seat.remove)' };
      s.pending = kind === s.base ? null : kind; s.waited = 0;
      s.leaving = s.base === 'human' && kind !== 'human'; s.letGo = false;
      return { ok: true, queued: s.pending != null };
    },
    // directive 11: the bench is the 'vacant' controller; unbench = any other one (default: the AI)
    bench(slot) { return room.setController(slot, 'vacant'); },
    unbench(slot, ctl = 'ai') { return ctl === 'vacant' ? { ok: false, reason: 'unbench to vacant' } : room.setController(slot, ctl); },
    addSeat({ seat = null, member = null, loadout = null } = {}) {
      if (!authority) return { ok: false, reason: 'replica: seats change through tick frames' };
      if (!lobby) return { ok: false, reason: 'seat.add: lobby only (a match grows with resize)' };
      if (disposed) return { ok: false, reason: 'disposed' };
      // (seats on their way out count as gone: their seat.add waits for room in dueWorld)
      const adds = wq.filter((q) => q.type === 'seat.add').length, removes = wq.filter((q) => q.type === 'seat.remove').length;
      if (liveSeats() - removes + adds >= P('match.lobby.max')) return { ok: false, reason: 'full' };
      const appendAt = seats.length + [...reserved].filter((k) => k >= seats.length).length;
      // (a seat whose seat.remove is queued is free already: the add waits for it in dueWorld - the server reuses the
      // lowest free number the moment someone leaves)
      const removing = (k) => wq.some((q) => q.type === 'seat.remove' && q.slot === k);
      // (or one still on its way in whose leave is queued behind it - the last word on k is a remove)
      const lastOn = (k) => { for (let j = wq.length - 1; j >= 0; j--) if (wq[j].slot === k && wq[j].type !== 'loadout') return wq[j].type; return null; };
      const free = (k) => (!!seats[k] && (seats[k].gone || removing(k)) && !reserved.has(k)) || (reserved.has(k) && lastOn(k) === 'seat.remove');
      let slot = seat;
      if (slot == null) { slot = appendAt; for (let k = 0; k < seats.length; k++) if (free(k)) { slot = k; break; } }
      else if (!(Number.isInteger(slot) && (free(slot) || slot === appendAt))) return { ok: false, reason: `seat ${seat} is not free` };
      const lo = clean(loadout);
      const m = member == null ? '' : String(member).slice(0, MAX_STR);
      wq.push({ type: 'seat.add', slot, member: m, style: lo?.style || '', zone: lo?.zone || '', waited: 0 });
      reserved.add(slot);
      return { ok: true, queued: true, seat: slot };
    },
    removeSeat(slot) {
      if (!authority) return { ok: false, reason: 'replica: seats change through tick frames' };
      if (!lobby) return { ok: false, reason: 'seat.remove: lobby only (a match seat goes vacant)' };
      const add = wq.findIndex((q) => q.type === 'seat.add' && q.slot === slot);
      if (add >= 0) {
        // an append with a later append queued behind it stays (added, then removed): the slot numbers the server gave
        // out are contiguous, and a replica takes an append only at the end (WORLD-QA.md bug 2: someone who joined and
        // left before his seat came, while someone else's came after - 'seat.add: slot 1 is not free', a resync)
        if (slot >= seats.length && wq.some((q) => q.type === 'seat.add' && q.slot > slot)) { wq.push({ type: 'seat.remove', slot, waited: 0 }); return { ok: true, queued: true }; }
        wq.splice(add, 1); reserved.delete(slot); return { ok: true, queued: false, cancelled: true };
      }
      const s = seats[slot];
      if (!s || s.gone) return { ok: false, reason: 'no such seat' };
      if (wq.some((q) => q.type === 'seat.remove' && q.slot === slot)) return { ok: true, queued: true };
      for (let i = wq.length - 1; i >= 0; i--) if (wq[i].slot === slot) wq.splice(i, 1);     // (his waiting loadout goes too)
      wq.push({ type: 'seat.remove', slot, waited: 0 });
      return { ok: true, queued: true };
    },
    // policy: the room's loadoutPolicy unless the server says otherwise (the host may change it mid-match: the segment's
    // rules were fixed when it started; W1 sends the policy in force with each loadout event)
    setLoadout(slot, loadout = {}, policy = rules.loadoutPolicy) {
      if (!authority) return { ok: false, reason: 'replica: loadouts change through tick frames' };
      const s = seats[slot];
      if (!s || s.gone) return { ok: false, reason: 'no such seat' };
      const lo = clean(loadout);
      if (!lo) return { ok: false, reason: `style ${loadout?.style}` };
      for (let i = wq.length - 1; i >= 0; i--) if (wq[i].type === 'loadout' && wq[i].slot === slot) wq.splice(i, 1);
      if (!lobby && policy === 'never') { s.nextLoadout = lo; return { ok: true, queued: true, when: 'next game' }; }
      wq.push({ type: 'loadout', slot, style: lo.style, zone: lo.zone || '', dead: !lobby, waited: 0 });
      return { ok: true, queued: true, when: lobby ? 'safe point' : 'dead ball' };
    },
    // W1's one entry for the roster events (WORLD-PLAN s.4)
    event(e = {}) {
      switch (e.type) {
        case 'seat.add': return room.addSeat({ seat: e.seat ?? null, member: e.member ?? null, loadout: e.loadout ?? null });
        case 'seat.remove': return room.removeSeat(e.seat);
        case 'loadout': return room.setLoadout(e.seat, e.loadout || e, e.policy || rules.loadoutPolicy);
        case 'bench': return room.bench(e.seat);
        case 'unbench': return room.unbench(e.seat, e.ctl || 'ai');
        case 'ctl': case 'controller': return room.setController(e.seat ?? e.slot, e.ctl ?? e.controller);
        default: return { ok: false, reason: `event ${e.type}` };
      }
    },
    get pendingWorld() { return wq.map((q) => ({ type: q.type, slot: q.slot })); },
    // (diagnostics) why each queued world event is still waiting
    worldWaits() {
      return wq.map((q) => {
        const s = seats[q.slot], p = s?.athlete, why = [];
        if (q.type === 'loadout' && p) {
          if (s.benched) return { type: q.type, slot: q.slot, why: [] };
          if (holds.state.left > 0) why.push('hold'); if (holds.involves(p)) why.push('involved'); if (holds.inTimeline(p)) why.push('timeline');
          if (awakened(p)) why.push('awakened'); if (q.dead && !DEAD_STATES.has(match.state)) why.push(`state ${match.state}`);
          if (play.actions.runs(p).length) why.push('action'); if (p.move?.shot) why.push('shot'); if (heldAny(p)) why.push('held');
          if (play.reserve?.of?.(p)) why.push('reserve'); if ((p.anime?.runs || []).some((r) => !r.done)) why.push('runs'); if (p.grounded === false) why.push('air');
        }
        return { type: q.type, slot: q.slot, why };
      });
    },
    // (I1) a lobby's quiet moment: nobody holds a ball, no pass in the air, no cinematic hold, no world event waiting,
    // nobody mid-action / mid-air (safe). The server rolls a long lobby into a new segment at one (net-world.md).
    quiet() {
      if (disposed || staged) return false;
      if (holds.state.left > 0 || wq.length) return false;
      if (play.ball?.flight?.()) return false;
      for (const s of seats) {
        if (s.gone) continue;
        if (s.pending || s.athlete.ball || !safe(s.athlete)) return false;
      }
      return !balls.some((b) => b.heldBy);
    },
    // what a following lobby segment carries over: each live seat's spot and facing, its Style and Zone, and the free
    // ball's spot. -> { seats: [{ slot, member, x, y, face, style, zone }], ball: { x, y, z } | null }
    carry() {
      const out = { seats: [], ball: null };
      for (const s of seats) {
        if (s.gone) continue;
        const p = s.athlete;
        // (and his ability states and meters: a roll never resets a cooldown - WORLD-REPORT known issue, fixed)
        const rec = p.anime, abil = [];
        // (finite numbers only: the carry reaches a joiner as JSON, where Infinity - e.g. uses: Infinity - turns into null
        // and the replica would differ from the worker; a field left out keeps the fresh state's value on both sides)
        if (rec?.abil) for (const [k, st] of rec.abil) {
          const o = {};
          for (const f of ['cd', 'cdMax', 'charges', 'chargesMax', 'uses', 'usesMax', 'cdOverride']) if (Number.isFinite(st[f])) o[f] = st[f];
          abil.push([k, o]);
        }
        const meter = rec?.meter ? [rec.meter.awaken, rec.meter.zone] : null;
        out.seats.push({ slot: s.slot, member: s.member, x: p.pos.x, y: p.pos.y, face: p.facing ?? 0, style: s.styleId, zone: s.zoneId, abil, meter });
      }
      const b = balls.find((x) => match?.ownsBall?.(x) && !x.heldBy);
      if (b) out.ball = { x: b.x, y: b.y, z: b.z };
      return out;
    },
    produce(humanFrames = null) {
      if (!authority) throw new RoomError('produce: not the authority');
      if (disposed) throw new RoomError('disposed');
      const tick = room._tick;
      const events = dueEvents(), wev = dueWorld();
      for (const e of events) applyEvent(e);
      for (const e of wev) applyWorld(e);
      retryBench();
      const hold = holds.take(tick);
      if (staged) throw new RoomError(`produce: tick ${staged.tick} was produced and not applied yet`);
      const get = (k) => (!humanFrames ? undefined : humanFrames instanceof Map ? humanFrames.get(k) : humanFrames[k]);
      const inputs = [];
      for (const s of seats) {
        if (s.base !== 'human') { inputs.push(null); continue; }
        let f = get(s.slot);
        if (f instanceof Uint8Array || f instanceof ArrayBuffer) { try { f = parseInput(f instanceof Uint8Array ? f : new Uint8Array(f)); } catch (e) { errors.push(`tick ${tick} seat ${s.slot}: ${e.message}`); f = null; } }
        // (a seat that is leaving lets go of everything once; a missing frame is an idle one - the server repeats held
        // keys itself, inputPolicy.repeat)
        if (s.leaving) f = { held: 0, pressed: 0, released: s.letGo ? 0 : RELEASE_ALL, mouse: null, pick: null };
        else if (!f) f = { held: 0, pressed: 0, released: 0, mouse: null, pick: null };
        f = { held: f.held | 0, pressed: f.pressed | 0, released: f.released | 0, mouse: f.mouse || null, pick: f.pick ?? null };
        // (quantised exactly as a replica will read it)
        let q;
        try { q = parseInput(encodeInput(f)); } catch (e) { errors.push(`tick ${tick} seat ${s.slot}: ${e.message}`); q = { held: 0, pressed: 0, released: 0, mouse: null, pick: null }; }
        s.src.push(q, world.time);
        if (s.leaving) s.letGo = true;
        inputs.push(q);
      }
      if (!hold) { cap.begin(seats.length); step(); } else holdPresses();
      // the frame
      const body = new Writer(256);
      let flags = hold ? 1 : 0;
      for (const s of seats) {                    // (a newcomer of this very step is not in `seats` yet)
        const kind = expectKind(s.base, hold);
        body.u8(KIND.indexOf(kind));
        if (kind === 'human') writeInput(body, inputs[s.slot]);
        else if (kind === 'ai') {
          const rec = cap.seat(s.slot);
          if (rec.n > 255) throw new FrameError(`seat ${s.slot}: ${rec.n} AI calls in one tick`);
          if (rec.read) body.bytes(rec.read); else body.u8(0);
          body.u8(rec.n); body.bytes(rec.ops);
        }
      }
      if (!hold) { const st = cap.styles(); if (st.n) { flags |= 4; body.u16(st.n); body.bytes(st.ops); } }
      if (events.length) { flags |= 2; writeEvents(body, events); }
      const w = new Writer(8 + body.n);
      writeHeader(w, tick, flags, seats.length);
      w.bytes(body.done());
      const bytes = withWorldEvents(w.done(), wev);
      if (!hold) holds.after(tick);
      seatNewcomers();
      staged = { tick, bytes };
      return bytes;
    },
    apply(bytes) {
      if (disposed) throw new RoomError('disposed');
      if (authority) {
        // (its sim already ran this very frame in produce: applying it commits the tick)
        if (!staged || !(bytes === staged.bytes || sameBytes(bytes, staged.bytes))) throw new RoomError('apply on the authority: only the frame it just produced');
        const tick = staged.tick;
        staged = null;
        publish();
        room._tick = tick + 1;
        log.push(bytes);
        return { ok: true, tick };
      }
      const tick = room._tick;
      const { core, events: wev } = splitWorldEvents(bytes);                       // (throws FrameError: nothing applied)
      const fr = decodeFrame(core, { nSeats: seats.length, world, tick });       // (throws FrameError: nothing applied)
      // validate everything before changing anything: the bases after the events, the hold, each seat's kind
      const base = seats.map((s) => s.base);
      for (const e of fr.events) if (e.type === 'controller') base[e.slot] = e.controller;
      for (const e of wev) if (e.type === 'seat.remove' && e.slot < base.length) base[e.slot] = 'gone';
      checkWorld(wev);
      const left = holds.state.left;
      const hold = left > 0;
      if (hold !== fr.hold) throw new RoomError(`tick ${tick}: hold ${fr.hold ? 'on' : 'off'} in the frame, ${hold ? 'on' : 'off'} here (desync)`);
      for (let i = 0; i < seats.length; i++) {
        const k = expectKind(base[i], hold);
        if (fr.seats[i].kind !== k) throw new RoomError(`tick ${tick}: seat ${i} is ${fr.seats[i].kind} in the frame, ${k} here`);
      }
      // apply
      for (const e of fr.events) applyEvent(e);
      for (const e of wev) applyWorld(e);
      retryBench();
      holds.take(tick);
      for (let i = 0; i < seats.length; i++) if (fr.seats[i].kind === 'human') seats[i].src.push(fr.seats[i].input, world.time);
      if (hold) holdPresses();
      if (!hold) {
        rep.feed(fr);
        step();
        rep.check();
        if (rep.errors.length) { errors.push(...rep.errors.splice(0)); throw new RoomError(`tick ${tick}: ${errors[errors.length - 1]}`); }
        holds.after(tick);
      }
      seatNewcomers();
      publish();
      room._tick = tick + 1;
      log.push(bytes);
      return { ok: true, tick };
    },
    // the authority: grow both teams to n a side (2v2 -> 3v3) without stopping the game; a 'resize' event in the
    // next tick frame. Replica: refused.
    resize(n) {
      if (!authority) return { ok: false, reason: 'replica: the size changes through tick frames' };
      if (lobby) return { ok: false, reason: 'lobby: no teams (seat.add)' };
      if (typeof play.roster?.resize !== 'function') return { ok: false, reason: 'no live roster' };
      if (!Number.isInteger(n) || n <= teamSize() || n > 5) return { ok: false, reason: `size ${n}` };
      pendingSize = n;
      return { ok: true, queued: true };
    },
    get teamSize() { return teamSize(); },
    // the room's hash: the sim's (net/hash.js), the stage, the mode and the seats (tombstones, the bench, members, Zones)
    hash: () => {
      const H = hasher();
      H.n(roomHash(room)).s(stageId).s(stage.hash ?? '-').s(mode);
      for (const s of seats) H.s(s.gone ? 'x' : s.benched ? 'b' : 'o').s(s.member ?? '~').s(s.gone ? '-' : s.athlete.anime?.zoneId ?? '-');
      return H.v;
    },
    // the game is over (results): the server starts the next game as a new room (rematchConfig) - a new log segment
    // (a lobby never is: it ends when the room starts its next segment)
    get over() { return !lobby && !!match && (match.state === 'results' || match.state === 'stopped'); },
    view() {
      const m = match;
      return {
        tick: room._tick, time: world.time, hold: holds.state.left > 0 ? { kind: holds.state.kind, name: holds.state.name, left: holds.state.left, total: holds.state.total } : null,
        stage: stageId, lobby,
        state: m?.state ?? null, over: room.over, score: m ? [...m.score] : [0, 0], clock: lobby ? null : m?.clock ?? null, possTeam: m?.possTeam ?? null,
        athletes: seats.map((s) => {
          if (s.gone) return { slot: s.slot, gone: true, controller: 'gone' };
          const p = s.athlete;
          return { slot: s.slot, name: p.name, x: p.pos.x, y: p.pos.y, z: p.z, facing: p.facing, ball: !!p.ball, controller: s.controller, ...(s.benched ? { benched: true } : {}) };
        }),
        balls: balls.map((b) => ({ x: b.x, y: b.y, z: b.z, held: b.heldBy ? seatOf.get(b.heldBy)?.slot ?? -1 : null })),
      };
    },
    // a joiner: the log since the game started, applied in slices (presentation muted meanwhile: room.catchingUp)
    async fastForward(frames, { perSlice = 600, onProgress = null, yieldFn = null } = {}) {
      room.catchingUp = true;
      try {
        let i = 0;
        while (i < frames.length) {
          const end = Math.min(frames.length, i + perSlice);
          for (; i < end; i++) room.apply(frames[i]);
          onProgress?.(i, frames.length);
          if (i < frames.length) await (yieldFn ? yieldFn() : new Promise((r) => setTimeout(r, 0)));
        }
      } finally { room.catchingUp = false; }
      return room._tick;
    },
    // a rematch is a new room (a new log segment): the same seats, styles and humans, the next game's seed (a seat's
    // loadout kept for the next game goes in; a lobby: the seats that are there now)
    rematchConfig() {
      if (lobby) {
        return { ...cfg, mode: LOBBY, stage: stageId, rules, seed: (seed + 1000) >>> 0, game: (cfg.game || 0) + 1, humans: undefined,
          seats: seats.filter((s) => !s.gone).map((s) => ({ ctl: 'human', member: s.member, loadout: s.nextLoadout || { style: s.styleId, zone: s.zoneId } })) };
      }
      const st = (team) => seats.filter((s) => s.team === team).map((s) => (s.nextLoadout ? { ...s.nextLoadout } : s.styleId));
      return { ...cfg, mode: `${teamSize()}v${teamSize()}`, stage: stageId, rules, difficulty, styles: { home: st(0), away: st(1) }, seats: undefined, seed: (seed + 1000) >>> 0, humans: seats.filter((s) => s.base === 'human').map((s) => s.slot), game: (cfg.game || 0) + 1 };
    },
    enter,
    dispose() {
      if (disposed) return;
      disposed = true;
      holds.dispose();
      try { match?.stop(); } catch { /* (gone) */ }
      playAI?.dispose(); stylesAI?.dispose(); cap?.dispose();
      D.dispose();
      play.dispose(); layer.dispose();
      // every stage addition back to the realm's defaults (the arena's solids and floor): the next segment, on any
      // stage, starts clean
      try { STAGES?.disposeStage?.({}); } catch (e) { errors.push(`stage ${stageId} dispose: ${e?.message || e}`); }
      putColliders(ARENA_COLLIDERS); setBallSurface(arenaSurface);
      OWNER = null;        // (the room still alive re-enters)
    },
    get disposed() { return disposed; },
    get leaks() { return cap ? { ...cap.leaks } : {}; },
    get captureStats() { return cap ? cap.stats : null; },
    get aiErrors() { return stylesAI ? stylesAI.errors : []; },
    // (directive 11: the lobby's no-AI assertion reads these)
    get ai() { return { styles: !!stylesAI, play: !!playAI, attaches: playAI?.stats?.attaches ?? 0 }; },
  };
  room.sim = {
    world, layer, play, hooks, balls, hoops, env, director: D, hold: holds.state, present: false, stage,
    get match() { return match; }, get catchingUp() { return room.catchingUp; }, get tick() { return room._tick; },
  };
  return room;
}
// ---------------------------------------------------------------- world events (directive 11): a block after the frame
// [frame with header byte 1 = WORLD_VERSION] [u8 n, events] [u16 the block's length]. An event: u8 type, u8 slot, then
// seat.add: str member, str style, str zone; loadout: str style, str zone (str: u8 length, UTF-16 units; zone '' = the
// Style's own). frame.js reads the frame in front unchanged (byte 1 put back to its version).
const WORLD_VERSION = 2;
const WTYPES = Object.freeze(['seat.add', 'seat.remove', 'loadout']);
const MAX_STR = 64;
function wStr(w, v) { const t = v == null ? '' : String(v); if (t.length > MAX_STR) throw new FrameError(`string too long (${t.length})`); w.u8(t.length); for (let i = 0; i < t.length; i++) w.u16(t.charCodeAt(i)); }
function rStr(r) { const n = r.u8(); if (n > MAX_STR) r.fail(`string ${n}`); r.need(n * 2); let t = ''; for (let i = 0; i < n; i++) t += String.fromCharCode(r.u16()); return t; }
export function withWorldEvents(core, ev) {
  if (!ev.length) return core;
  if (ev.length > 255) throw new FrameError('too many world events');
  const w = new Writer(64);
  w.u8(ev.length);
  for (const e of ev) {
    const t = WTYPES.indexOf(e.type);
    if (t < 0 || !(e.slot >= 0 && e.slot < 256)) throw new FrameError(`world event ${e.type}/${e.slot}`);
    w.u8(t + 1).u8(e.slot);
    if (e.type === 'seat.add') { wStr(w, e.member); wStr(w, e.style); wStr(w, e.zone); }
    else if (e.type === 'loadout') { wStr(w, e.style); wStr(w, e.zone); }
  }
  const blk = w.done();
  if (blk.length > 0xffff) throw new FrameError('world events too long');
  const out = new Uint8Array(core.length + blk.length + 2);
  out.set(core); out.set(blk, core.length);
  out[1] = WORLD_VERSION;
  new DataView(out.buffer).setUint16(out.length - 2, blk.length, true);
  return out;
}
// -> { core (the frame as frame.js reads it), events } (strict: a malformed block throws a FrameError)
export function splitWorldEvents(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes[1] !== WORLD_VERSION) return { core: bytes, events: [] };
  if (bytes.length < 10) throw new FrameError('world frame too short');
  const n = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint16(bytes.length - 2, true);
  const end = bytes.length - 2, start = end - n;
  if (n < 3 || start < 8) throw new FrameError(`world block ${n}`);
  // (a copy, always: a Node Buffer's slice() is a view, and writing byte 1 through it changed the caller's frame - the
  // test client's kept frames lost their world block that way)
  const core = Uint8Array.prototype.slice.call(bytes, 0, start); core[1] = VERSION_CORE;
  const r = new Reader(bytes, start, end), events = [];
  const k = r.u8(); if (!k) r.fail('empty world events');
  for (let i = 0; i < k; i++) {
    const t = r.u8(), slot = r.u8();
    if (t < 1 || t > WTYPES.length) r.fail(`world event type ${t}`);
    const e = { type: WTYPES[t - 1], slot };
    if (e.type === 'seat.add') { e.member = rStr(r); e.style = rStr(r); e.zone = rStr(r); }
    else if (e.type === 'loadout') { e.style = rStr(r); e.zone = rStr(r); }
    events.push(e);
  }
  if (r.left !== 0) r.fail(`${r.left} trailing bytes in the world block`);
  return { core, events };
}
function sameBytes(a, b) {
  if (!(a instanceof Uint8Array) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
