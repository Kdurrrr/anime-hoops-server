import './net/dmath-install.js';   // (deterministic Math before any sim module evaluates: docs/anime/net-core.md s.8)
// The anime game, multiplayer by default (directive 09; docs/anime/MP-PLAN.md): this page connects to the game server
// it was served from, enters the WORLD (directive 11: a plaza, then the rooms you pick on the phone) and draws the room
// it is in. The simulation is never the page's own:
// it is a ROOM (net/room.js) - a replica fed by the server's tick frames (net/client.js), or, with no server at all
// (a static host, ?offline=1), a local room the page steps itself. The page reads keys into InputFrames, sends them,
// and presents whatever room it has: the same effects, poses, cinematics and HUD as the single-player page
// (main.js, still there behind ?play=1 and the labs), attached again to every new room.
//
// What is presentation here and never reaches the sim: sounds, particles, the camera, hit-stop, cinematics (the room
// holds the sim for a super's length itself: net/hold.js), slow motion, name tags. A replica that disagrees with the
// server is noticed by the hash every second (client.state.hashOk) and replaced.
//
// The world (directive 11, wave 2; docs/anime/WORLD-PLAN.md): on load the page calls client.enterWorld() - you walk in
// a plaza on the Court - and Esc opens the phone (ui/phone: rooms, the host's controls, the Closet, Styles, Zones),
// the hub that replaces the F2 browser and the Tab roster. Presentation added here, none of it sim state (src/anime/
// world/*): the stage each room is on drawn in this loop (stage/render.js layers, the camera clamped to its box, a
// short fade with its name on a switch), every member in their own clothes (profile/look.js dressAthlete; the team
// jersey as a layer in a match when the room's rules say so), the watchers of a match as figures on the stage's
// spectator spots, name plates, and the match's phases as banners and feed lines. ?browser=1 (or ?quick=1) keeps the
// anime-19/20 legacy rooms and the old browser.
import { PPF, SUN, SERVER } from '../config.js';
import { drawFreeBall, drawFreeBallShadow, freeBallGroundMark, ballScreen, setBallSurface } from '../hoop.js';
import { setColliders } from '../collide.js';
import { drawPlayers, drawPlayerShadow, recordGhosts, drawBallSprite } from '../draw-player.js';
import { footstep, bounceDust, sparks, emit, updateParticles, drawParticles } from '../particles.js';
import { ring, skid, addShake, shake, speedLines, updateVfx, drawGroundVfx, drawAirVfx } from '../vfx.js';
import { initAudio, sfx as sfxAt } from '../audio.js';
import { cineStep, cineImpact, cineTrack, cineFocus, drawCine } from '../dunk/cine.js';
import { dunkFx, rimFx } from '../dunk/fx.js';
import { defenseFx, updateDefenseFx, drawDefenseFx } from '../render/defense-fx.js';
import { ARENA, ARENA_COLLIDERS, arenaSurface, buildArenaGround } from './arena.js';
import { listStyles, installVisibilityDraw } from './core/index.js';
import { loadStyles } from './styles/index.js';
import { createBar } from './ui/bar.js';
import { install as installFx } from './fx/index.js';
import { attachAnim } from './anim/index.js';
import { installLive } from './live/index.js';
import { installBuzzer } from './anim/buzzer.js';
import { install as installPlayView } from './play/view/index.js';
import { loadRoomAssets, createRoom, inputPolicy, encodeInput, STYLE_IDS, DT } from './net/room.js';
import { createInputEncoder } from './net/input.js';
import { createClient, memoryStorage } from './net/client.js';
import { candidates, parseServers, probe, rank, wsUrlOf, wakeSleepers, wakeAndWait, presenceAll } from './net/servers.js';
import { installNetUI } from './ui/net/index.js';
import { Player } from '../rig.js';
import { createPhone } from './ui/phone/index.js';
import { getStage, STAGE_IDS, STAGE_NAMES, warmStage } from './stage/index.js';
import { zonesFor, validLoadout } from './core/style.js';
import { loadProfile, saveOutfit as saveMyOutfit, saveName as saveMyName, bodySeedOf } from './profile/index.js';
import { validOutfit } from './profile/outfit.js';
import { createStageView } from './world/stage-view.js';
import { createAppearance, defaultOutfit, TEAM_COLS } from './world/appearance.js';
import { watchers, assignSpots, createFigures } from './world/spectators.js';
import { plates } from './world/nameplates.js';
import { machineDraw } from './world/machine-view.js';
import { createChat } from './world/chat.js';
import { createInputGate } from './world/input.js';
import { C as GC, TXT as GTXT, text as gText, tw as gTw, rect as gRect, clean as gClean } from './ui/net/gfx.js';
// P1 shared device (docs/portable/SHARED-DEVICE.md): key bindings, a second player on this device, pads, the local menu
import { loadBindings, saveBindings as storeBindings, keyLabel } from './input/bindings.js';
import { createLocalPlayers } from './input/local-players.js';
import { createPads } from './input/gamepad.js';
import { createLocalMenu, cleanSettings, DRILL_IDS } from './ui/local/menu.js';
import { createSharedHud } from './local/shared-hud.js';
import { createMeterView } from './play/view/meter.js';
// "Play with someone nearby" (docs/anime/PUBLIC.md): with the game server out of reach, two devices pair by a short code
// (or a QR / a pasted line) and play peer to peer, one page hosting the authority room (p2p/*, ui/local/nearby.js)
import { createNearbyScreen } from './ui/local/nearby.js';
import { createPairing } from './p2p/pair.js';
import { createNearbyHost, ROOM_ID as NEARBY_ROOM } from './p2p/host.js';
import { pipe as nearbyPipe, channelSocket, channelConn } from './p2p/socket.js';
import { simprint } from './p2p/simprint.js';
// player servers (docs/anime/SERVERS.md "Player servers"): host a game in this browser, listed on every game server,
// or find one in a list and join it (p2p/lobby.js, ui/local/pservers.js)
import { createPlayerServersScreen } from './ui/local/pservers.js';
import { listGames, createHosting, joinGame } from './p2p/lobby.js';
import { hostTimers } from './p2p/ticker.js';
import { rtcAvailable } from './p2p/rtc.js';

const Q = new URLSearchParams(location.search);
const report = (e, where) => (window.__reportError ? window.__reportError(e, where) : console.error(where, e));
const SKIP = new Set((Q.get('skip') || '').split(',').filter(Boolean));   // (dev) ?skip=anim,fx,... leaves parts of the presentation off (a desync hunt)

setColliders(ARENA_COLLIDERS);
setBallSurface(arenaSurface);
SUN.x = 0.14; SUN.y = 0.22;

// ---------------------------------------------------------------- the view (whole pixels, ~270 tall)
const out = document.getElementById('game');
const ctx = out.getContext('2d'), mk = () => document.createElement('canvas');
const shadowCv = mk(), sctx = shadowCv.getContext('2d'), lightCv = mk(), lctx = lightCv.getContext('2d');
let W = 480, H = 270, scale = 1;
// (two players on one screen see more of the court: 360 game pixels tall instead of 270, so one camera fits both)
let sharedView = false;
// (q14) the overscan of a live cinematic's pull-out (main.js has the same): k times more world at the same size on
// screen; the live lens keeps the gameplay framing until the script pulls out. W0 x H0 = the gameplay size.
const view = { k: 1, W0: 480, H0: 270 };
function resize() {
  const dpr = window.devicePixelRatio || 1;
  scale = Math.max(1, Math.round((innerHeight * dpr) / (sharedView ? 360 : 270))) / dpr;
  const W0 = Math.max(160, Math.min(1600, Math.ceil(innerWidth / scale))), H0 = Math.max(90, Math.min(900, Math.ceil(innerHeight / scale)));
  const k = view.want > 1 ? Math.max(1, Math.min(view.want, 1600 / W0, 900 / H0)) : 1;
  W = k > 1 ? W0 + 2 * Math.ceil((Math.ceil(W0 * k) - W0) / 2) : W0; H = k > 1 ? H0 + 2 * Math.ceil((Math.ceil(H0 * k) - H0) / 2) : H0;
  view.k = k; view.W0 = W0; view.H0 = H0;
  for (const c of [out, shadowCv, lightCv]) { c.width = W; c.height = H; }
  for (const c of [ctx, sctx, lctx]) c.imageSmoothingEnabled = false;
  out.style.width = `${(W * scale) / k}px`; out.style.height = `${(H * scale) / k}px`;
}
addEventListener('resize', resize); resize();
view.overscan = (k = 1) => {
  const want = k > 1.001 ? k : 1;
  if (want === (view.want || 1)) return view.k;
  const W1 = W, H1 = H; view.want = want; resize();
  cam.fx -= (W - W1) / 2; cam.fy -= (H - H1) / 2; cam.x = Math.round(cam.fx) + shake.x; cam.y = Math.round(cam.fy) + shake.y;   // (only called once the page runs)
  return view.k;
};

// ---------------------------------------------------------------- sound: heard from the camera; silent while a replica fast-forwards
const ear = { x: 0, y: 0 };
let quiet = false;
const mute = () => quiet || !!client?.muted;   // (asked at the moment of the sound: a fast-forward starts inside client.update)
const sfx = (k, x, y, ...r) => (mute() ? undefined : sfxAt(k, x == null ? x : x - ear.x, y == null ? y : y - ear.y, ...r));
const fxWorld = { sfx, surfaceAt: arenaSurface, bounceDust, ring, sparks, addShake, emit };
const dunkEvents = dunkFx(fxWorld);
const ground = buildArenaGround();
const cam = { x: 0, y: 0, fx: 0, fy: 0 };

// ---------------------------------------------------------------- input: keys -> one InputFrame a tick (net/input.js)
const enc = createInputEncoder();
const keys = new Set();
// the local room (no server): keys go through the bindings to one or two players' encoders, pads too, and Esc opens
// the local menu. The multiplayer path below (the gate, the phone) is unchanged.
const enc2 = createInputEncoder();
const lstore = { getItem: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* (no storage: kept for this visit) */ } } };
let binds = loadBindings(lstore);
const lp = createLocalPlayers({ encoders: [enc, enc2], bindings: binds, layout: 'solo' });
const pads = createPads();
let padList = [], localHintUntil = 0;
const padPrev = new Map(), padPlayer = new Map(), padHush = new Map();
const LOCAL_KEY = 'anime.local';
let localSettings = (() => { try { return cleanSettings(JSON.parse(lstore.getItem(LOCAL_KEY) || '{}')); } catch { return cleanSettings({}); } })();
const menu = createLocalMenu({
  settings: () => (local?.settings ? cleanSettings(local.settings) : localSettings),     // (what is playing now)
  bindings: () => binds,
  pads: () => padList,
  saveBindings: (b) => { binds = b; storeBindings(lstore, b); lp.setBindings(b); },
  apply: (s) => { const training = s.training || null; localSettings = cleanSettings(s); lstore.setItem(LOCAL_KEY, JSON.stringify(localSettings)); startLocal({ settings: localSettings, training }); },
  replays: () => listReplays(),
  playReplay: (meta) => playSavedReplay(meta),
  nearby: () => nearbyOffered,
  openNearby: () => nearby.open(),
  playerServers: () => !offlineByDesignPage(),
  openPlayerServers: () => pservers.open(),
  // go online from here: every game server, who plays there, Enter to go (never in the offline-by-design file)
  servers: window.__ANIME_PORTABLE__ && !SERVER ? null : { snapshot: () => serversFacade.snapshot(), refresh: () => serversFacade.refresh(), go: (u, r) => serversFacade.go(u, r), wake: (s) => serversFacade.wake(s), waking: () => serversFacade.waking(), wakeNote: () => serversFacade.wakeNote(), stopWake: () => serversFacade.stopWake() },
});
// the key labels the ability bar shows for a local player (the game's own C V B / G / T online)
const barKeys = (layout, i) => { const m = binds[layout]?.[i]; return m ? { a1: keyLabel(m.a1[0]), a2: keyLabel(m.a2[0]), a3: keyLabel(m.a3[0]), awaken: keyLabel(m.awaken[0]), zone: keyLabel(m.zone[0]) } : null; };
// player 2's athlete when this room is a local two-player one
const p2Of = (room) => (local && room && room === local.room && local.humans?.length > 1 ? room.seats[local.humans[1]]?.athlete || null : null);
const p2Athlete = () => p2Of(G?.room);
let phone = null, chat = null, gate = createInputGate({ enc });      // (the phone and the net screens join it once there is a client)

// ---------------------------------------------------------------- the world's presentation (src/anime/world/*)
let StageR = null;                                       // stage/render.js (loaded at start: canvases, browser only)
const stageView = createStageView({ getStage, create: (S) => StageR.createStageRenderer(S, { ground: S.id !== 'court' }) });
const appearance = createAppearance();
// a figure: a rig of its own, never in the world (src/rig.js Player, posed standing: world/spectators.js)
const FIG_BODY = { heightIn: 70, weightLb: 168, wingspanIn: 72, legRatio: 0.52, shoulderWidthIn: 18, hipWidthIn: 11, handSpanIn: 8.6, dominantHand: 'R', speed: 50, accel: 50, agility: 55, balance: 55, coordination: 50, strength: 45, reactionMs: 240, ballHandle: 20, vertical: 30 };
const makeFigure = ({ x, y, facing, look }) => new Player({ x, y, facing, look, stats: FIG_BODY });
const figures = createFigures({ make: makeFigure });
let stageT = 0, stageFrame = 0, closetDouble = null, startsAt = 0, fadeNow = null;
const worldMode = () => !!client && !!client.world?.entered && client.world.kind !== 'legacy';
const inWorldRoom = () => worldMode() && !!client.world.kind && !!G?.room;
const teamCols = (g) => { try { const c = g?.play?.teams?.colors?.(); if (Array.isArray(c) && c.length >= 2) return c; } catch { /* (none) */ } return TEAM_COLS; };

// ---------------------------------------------------------------- the room being shown, and its presentation
// G: everything attached to ONE room (a replica or the local room). A new room (a join, the next game, a resync) gets
// a new G and a new `anime` object: the Styles' and the layers' installs are keyed on that object.
let G = null, client = null, ui = null, local = null, mods = [], t = 0, uiDt = 1 / 60, frameNo = 0, attaching = null;

const mySeat = () => (local ? 0 : client ? client.state.seat : -1);
const me = () => { const r = G?.room, s = mySeat(); return r && s >= 0 ? r.seats[s]?.athlete || null : null; };
const seatOfAthlete = (a) => { const r = G?.room; if (!r) return -1; for (const s of r.seats) if (s.athlete === a) return s.slot; return -1; };

// every athlete's sounds and effects (callbacks the engine calls: sound, dust, shake - nothing of the sim)
const floorAt = (x, y) => { try { return arenaSurface(x, y) || 'court'; } catch { return 'court'; } };
function hookFx(a, layer) {
  a.__netFx = true;
  a.onImpact = (p, v, trip) => { sfx('bump', p.pos.x, p.pos.y, Math.min(1.5, v / 10)); if (trip) sfx('grunt', p.pos.x, p.pos.y); if (!mute()) addShake(Math.min(3, v * 0.12)); };
  a.onFall = (p) => sfx('grunt', p.pos.x, p.pos.y);
  a.onHitGround = (p) => { if (mute()) return; sfx('bump', p.pos.x, p.pos.y, 1.2); bounceDust(p.pos.x, p.pos.y, 'court', 1.6); ring(p.pos.x, p.pos.y, 0.6, 2.6, 0.4, '#ffffff', 0.5); addShake(2.5); };
  a.onDunk = (p, kind, e) => { if (mute()) return; dunkEvents(p, kind, e); if (kind === 'slam') cineImpact(e, e.hoop, p); };
  a.onGather = (p) => { if (p.ball) sfx('catch', p.ball.x, p.ball.y, Math.min(1.2, 0.6 + Math.hypot(p.vel.x, p.vel.y) * 0.03)); };
  a.onBounce = (p) => { if (mute()) return; const b = p.ball; sfx('bounce', b.x, b.y, 1, 'court'); ring(b.x, b.y, 0.2, 0.9, 0.22, '#ffffff', 0.35); };
  let lastDir = 0;
  a.onStep = (ft, spd, kind) => {
    if (mute() || layer.visibility.view(a) < 0.01) return;
    const surf = floorAt(ft.x, ft.y);           // (the stage's floor: sand on the beach, grass and stone in the forest)
    footstep(ft.x, ft.y, surf, spd);
    sfx('step', ft.x, ft.y, kind === 'sprint' || kind === 'chop' ? 1.4 : 1, surf);
    const dirNow = Math.atan2(a.vel.y, a.vel.x), cut = Math.abs(Math.atan2(Math.sin(dirNow - lastDir), Math.cos(dirNow - lastDir))) > 0.7;
    if (spd > 5 && (a.move || cut || kind === 'chop')) sfx('squeak', ft.x, ft.y, 1);
    if (kind === 'chop' || (cut && spd > 8) || (a.move && spd > 6)) skid(ft.x, ft.y, ft.yaw, 0.5 + spd * 0.04);
    lastDir = dirNow;
  };
  a.onTakeoff = (p) => { if (mute()) return; ring(p.pos.x, p.pos.y, 0.4, 1.8, 0.3, '#ffffff', 0.45); sfx('step', p.pos.x, p.pos.y, 1.5, floorAt(p.pos.x, p.pos.y)); };
  a.onLand = (p, impact = 12) => { if (mute()) return; const k = Math.min(1.5, impact / 14); sfx('bounce', p.pos.x, p.pos.y, 0.8 * k, floorAt(p.pos.x, p.pos.y)); ring(p.pos.x, p.pos.y, 0.5, 1.2 + k * 1.6, 0.35, '#ffffff', 0.5); if (impact > 15) addShake((impact - 15) * 0.25); };
}

// listeners the presentation modules add to the window / document while a room is attached: taken off with it
function scopedListeners() {
  const added = [], w0 = window.addEventListener, d0 = document.addEventListener;
  window.addEventListener = function (type, fn, o) { added.push([window, type, fn, o]); return w0.call(window, type, fn, o); };
  document.addEventListener = function (type, fn, o) { added.push([document, type, fn, o]); return d0.call(document, type, fn, o); };
  return {
    stop() { window.addEventListener = w0; document.addEventListener = d0; },
    remove() { for (const [tg, type, fn, o] of added.splice(0)) { try { tg.removeEventListener(type, fn, o); } catch { /* (gone) */ } } },
  };
}

function detach() {
  const g = G; G = null;
  if (!g) return;
  for (const f of g.cleanup.splice(0).reverse()) { try { f(); } catch (e) { report(e, 'detach'); } }
  if (window.anime === g.anime) window.anime = lobbyAnime;
  document.body.classList.remove('cine');
  try { view.overscan(1); } catch (e) { report(e, 'detach view'); }       // (q14: a room left mid-pull-out)
}

async function attach(room) {
  detach();
  if (!room) return;
  const sim = room.sim, { world, layer, play, hooks, balls, hoops } = sim;
  const g = { room, sim, world, layer, play, hooks, balls, hoops, anim: null, buzzer: null, bar: null, playView: null, cleanup: [], nSimFrame: hooks.frame.length, anime: null, ready: false };
  room.enter?.();
  // the ball's own sounds (the engine calls these; sound and dust only)
  if (!SKIP.has('ballfx')) world.fx.ball = {
    ground: (b, v, s) => { if (mute()) return; sfx('bounce', b.x, b.y, Math.min(1, v / 14), s); bounceDust(b.x, b.y, s, Math.min(1, v / 12)); },
    rim: (b, v) => { if (mute()) return; if (v > 3.5) sfx('clang', b.x, b.y, Math.min(1.2, 0.25 + v * 0.09)); else sfx('rimSoft', b.x, b.y, Math.min(1, 0.3 + v * 0.2)); if (v > 7) sparks(b.x, b.y, b.z, 3); },
    board: (b, h, v = 6) => sfx('board', b.x, b.y, Math.min(1.3, 0.25 + v * 0.08)),
    wall: (b, v) => sfx('bounce', b.x, b.y, Math.min(1, v / 12), 'wood'),
    net: (b) => sfx('swish', b.x, b.y, Math.min(1.2, (b.rimHits ? 0.45 : 0.8) + Math.abs(b.vz) * 0.02)),
  };
  if (!SKIP.has('ballfx')) world.fx.judged = () => {};
  // the page's effects on this tick's world events (main.js passes these to simFrame; a room steps itself)
  hooks.events.push((events) => {
    if (mute() || SKIP.has('events')) return;
    for (const hp of hoops) rimFx(hp, fxWorld);
    defenseFx(events, { sfx, addShake, crowdEvent: () => {}, sparks });
  });
  const A = g.anime = {
    world, hoops, balls, hooks, layer, play, room, S: { world, balls, hooks, layer, get match() { return sim.match; } },
    sfx, ctx, lctx, ear, bar: null, ai: null, KITS: [], keys,
    hud: { picking: false, update() {}, openPick() {}, closePick() {}, pickKey() {} },
    get match() { return sim.match; }, get playMatch() { return sim.match; }, get teamGame() { return null; },
    get player() { return me() || followed(); }, get cam() { return cam; }, get W() { return W; }, get H() { return H; }, get t() { return t; },
    view,                                                       // (q14: the live cinematics' pull-out overscan)
    takePresses: () => [], hookFx: (a) => hookFx(a, layer),
    engine: { drawPlayers, drawPlayerShadow, drawFreeBall, ballScreen, PPF },
    net: { pick: (k) => enc.pick(k), get client() { return client; }, get ui() { return ui; }, get room() { return room; }, get local() { return !!local; } },
  };
  window.anime = A;
  const L = scopedListeners();
  g.cleanup.push(() => L.remove());
  try {
    if (!SKIP.has('anim')) g.anim = attachAnim(A);
    if (!SKIP.has('buzzer')) g.buzzer = installBuzzer(A);
    if (g.buzzer?.dispose) g.cleanup.push(() => g.buzzer.dispose());
    if (!SKIP.has('vis')) installVisibilityDraw({ hooks, layer, viewer: () => me() || followed(), drawPlayers, rigFor: (a) => g.anim?.rigFor(a) ?? a });
    if (!SKIP.has('machine')) {                                  // the lobby's ball machine, depth-sorted with the players
      const MV = machineDraw(() => sim.match, () => me());
      hooks.draw.ground.push(MV.ground); hooks.draw.under.push(MV.under); hooks.draw.air.push(MV.air);
    }
    if (!SKIP.has('fx')) installFx(A);
    if (A.fx?.uninstall) g.cleanup.push(() => A.fx.uninstall());
    // live cinematics (src/anime/live): Awakenings with the real player; follows the room's hold (net/hold.js)
    if (!SKIP.has('live') && g.anim) { try { g.live = installLive(A); g.cleanup.push(() => g.live?.stop?.()); } catch (e) { report(e, 'live'); } }
    A.fx?.v2?.setObserverVisible?.((p) => layer.visibility.view(p) > 0.01);
    g.bar = A.bar = createBar({ keys: () => (local && room === local.room ? barKeys(lp.layout, 0) : null) });
    // (a local two-player room: each player's bar on their half, player 2's shot meter - local/shared-hud.js)
    const shud = g.shud = createSharedHud({ play, anime: A, createBar, createMeterView });
    hooks.draw.screen.push((c, w, h) => {
      const p = me(); if (!p || g.anim?.cinePlaying() || g.buzzer?.active?.()) return;
      const q = p2Of(room);
      if (!q) { g.bar.draw(c, w, h, layer.state(p), layer.now(), uiDt); return; }
      shud.bars(c, w, h, [{ st: layer.state(p), keys: barKeys('shared', 0) }, { st: layer.state(q), keys: barKeys('shared', 1) }], layer.now(), uiDt);
    });
    hooks.draw.air.push((c) => { const q = p2Of(room); if (q && !g.anim?.cinePlaying?.()) shud.meter(c, q); });
    if (!SKIP.has('playview')) {
      g.playView = A.playView = installPlayView(play, { world, view: A });
      g.cleanup.push(() => g.playView?.dispose?.());
      hooks.draw.screen.push((c, w, h) => { if (!g.anim?.cinePlaying() && !g.buzzer?.active?.()) g.playView.hud.draw(c, w, h); });
    }
    // the Styles' own effects, sounds and cinematics (each install is keyed on this room's anime object)
    if (!SKIP.has('styles')) await Promise.all(mods.map(({ id, mod }) => { try { return Promise.resolve(mod.install?.(A)).catch((e) => report(e, `style ${id} install`)); } catch (e) { report(e, `style ${id} install`); return null; } }));
  } catch (e) { report(e, 'attach'); }
  L.stop();
  // (what the presentation added to hooks.frame after the sim's own entries: run by the page itself on hold ticks)
  g.presFrame = hooks.frame.slice(g.nSimFrame);
  g.ready = true;
  if (attaching === room) { G = g; attaching = null; updateCamera(0, true); } else { for (const f of g.cleanup.splice(0).reverse()) { try { f(); } catch { /* (fine) */ } } }
}
const show = (room) => { attaching = room; attach(room).catch((e) => report(e, 'attach')); };

// ---------------------------------------------------------------- the camera: you, or what a spectator follows
function followed() {
  const r = G?.room; if (!r) return null;
  const sp = ui?.spectate;
  if (sp?.mode === 'player' && r.seats[sp.slot]) return r.seats[sp.slot].athlete;
  const holder = G.world.athletes.find((a) => a.ball);
  return holder || null;
}
const freeCam = { x: 0, y: 0, on: false };
function updateCamera(dt, snap) {
  const g = G; if (!g) return;
  const p = me(), sp = ui?.spectate, m = g.sim.match;
  let f;
  if (p) {
    f = { x: p.pos.x + p.vel.x * 0.35, y: p.pos.y + p.vel.y * 0.35 };
    const q = p2Athlete();          // (two players on one screen: between them)
    if (q) { f.x = (f.x + q.pos.x + q.vel.x * 0.35) / 2; f.y = (f.y + q.pos.y + q.vel.y * 0.35) / 2; }
    const gh = m?.hoopOf?.(p) || g.hoops[0], holder = g.world.athletes.find((a) => a.ball);
    if (gh) { f.x += (gh.x - f.x) * 0.08; f.y += (gh.y - f.y) * 0.08; }
    if (holder && holder !== p) { f.x += (holder.pos.x - f.x) * 0.25; f.y += (holder.pos.y - f.y) * 0.25; }
  } else if (sp?.mode === 'free') {
    if (!freeCam.on) { freeCam.on = true; freeCam.x = (cam.fx + W / 2) / PPF; freeCam.y = (cam.fy + H / 2 + 22) / PPF; }
    const h = enc.held, sx = ((h >> 3) & 1) - ((h >> 1) & 1), sy = ((h >> 2) & 1) - (h & 1);
    const B = camBox();
    freeCam.x = Math.max(B.x0 + 14, Math.min(B.x1 - 14, freeCam.x + sx * 40 * dt)); freeCam.y = Math.max(B.y0 + 18, Math.min(B.y1 - 10, freeCam.y + sy * 40 * dt));
    f = { x: freeCam.x, y: freeCam.y };
  } else {
    const q = sp?.mode === 'player' ? followed() : null, b = g.balls[0], holder = g.world.athletes.find((a) => a.ball);
    f = q ? { x: q.pos.x + q.vel.x * 0.35, y: q.pos.y + q.vel.y * 0.35 } : holder ? { x: holder.pos.x, y: holder.pos.y } : b ? { x: b.x, y: b.y } : { x: (ARENA.x0 + ARENA.x1) / 2, y: (ARENA.y0 + ARENA.y1) / 2 };
  }
  if (sp?.mode !== 'free') freeCam.on = false;
  const dunker = g.world.athletes.find((a) => a.move?.shot && a.move.plan?.family === 'dunk');
  if (dunker) Object.assign(f, cineFocus(f, dunker, dunker.move.plan.hoop || g.hoops[0], dt));
  for (const fn of g.hooks.camera) Object.assign(f, fn(f, dt) || f);
  const tx = f.x * PPF - W / 2, ty = f.y * PPF - H / 2 - 22, k = snap ? 1 : Math.min(1, dt * 4);
  cam.fx += (tx - cam.fx) * k; cam.fy += (ty - cam.fy) * k;
  clampCam();
}
// what the camera may show: the stage's box (stage.camBounds, in feet), the arena's before any stage is drawn
const camBox = () => stageView.camBounds() || { x0: ARENA.x0 - 14, y0: ARENA.y0 - 18, x1: ARENA.x1 + 14, y1: ARENA.y1 + 10 };
function clampCam() {
  const B = camBox(), X0 = B.x0 * PPF, X1 = B.x1 * PPF - W, Y0 = B.y0 * PPF, Y1 = B.y1 * PPF - H;
  cam.fx = X1 > X0 ? Math.max(X0, Math.min(X1, cam.fx)) : (X0 + X1) / 2; cam.fy = Y1 > Y0 ? Math.max(Y0, Math.min(Y1, cam.fy)) : (Y0 + Y1) / 2;
  cam.x = Math.round(cam.fx) + shake.x; cam.y = Math.round(cam.fy) + shake.y;
  ear.x = (cam.fx + W / 2) / PPF; ear.y = (cam.fy + H / 2 + 22) / PPF;
}

// ---------------------------------------------------------------- render (main.js's, on the room's world)
const run = (list, ...a) => { for (const f of list) f(...a); };
const posed = (a) => { const J = a.J; return !!(J?.knee && J.sh && J.elbow && J.hand && J.chest && J.head && J.hipC); };
const toCam = (c) => c.setTransform(1, 0, 0, 1, -cam.x, -cam.y), toScreen = (c) => c.setTransform(1, 0, 0, 1, 0, 0);
function renderEmpty() {
  toScreen(ctx); ctx.fillStyle = '#0e0c18'; ctx.fillRect(0, 0, W, H);
  const B = camBox();
  cam.fx = ((B.x0 + B.x1) / 2) * PPF - W / 2; cam.fy = ((B.y0 + B.y1) / 2) * PPF - H / 2; clampCam();
  ctx.drawImage(stageView.renderer?.ground || ground, -cam.x, -cam.y);
  // (a room caught up from a view snapshot only: dots where the players and the ball are)
  const v = client?.cover;
  if (v?.athletes) {
    for (const a of v.athletes) { const x = Math.round(a.x * PPF - cam.x), y = Math.round(a.y * PPF - cam.y); ctx.fillStyle = '#1a1824'; ctx.fillRect(x - 3, y - 9, 6, 10); ctx.fillStyle = a.ball ? '#ffb347' : '#e8e4f4'; ctx.fillRect(x - 2, y - 8, 4, 8); }
  }
}
// your athlete as the page draws him while the Closet's zoom is on: a double of you facing the camera (the Closet's
// front / back), standing where you stand - the athlete himself is untouched (the sim never sees the double)
function closetSwap() {
  const view = phone?._ctx?.closet?.view, p = me();
  if (!view?.on || !p || !posed(p)) { closetDouble = null; return null; }
  if (!closetDouble || closetDouble.of !== p) closetDouble = { of: p, rig: makeFigure({ x: p.pos.x, y: p.pos.y, facing: view.face, look: p.look }), settle: 20 };
  const r = closetDouble.rig;
  r.look = p.look;
  for (let k = 0, n = closetDouble.settle || 1; k < n; k++) r.update(1 / 60, { dir: { x: 0, y: 0 }, speed: 0, sprint: false, moves: [] });
  closetDouble.settle = 0;
  r.pos.x = p.pos.x; r.pos.y = p.pos.y; r.facing = view.face; if (r.vel) { r.vel.x = 0; r.vel.y = 0; }
  return posed(r) ? { from: p, to: r } : null;
}
function render() {
  const g = G;
  if (!g) { renderEmpty(); return; }
  const { world, hoops, balls, layer, hooks, anim } = g;
  const R = stageView.renderer, st = stageT;
  const view = { x0: cam.x / PPF, y0: cam.y / PPF, x1: (cam.x + W) / PPF, y1: (cam.y + H) / PPF };
  const sview = { ...view, cam: { x: cam.x, y: cam.y }, W, H };
  const swap = closetSwap();
  const rigOf = (a) => (swap && a === swap.from ? swap.to : a);
  const figs = figures.list;
  toScreen(lctx); lctx.clearRect(0, 0, W, H); toCam(lctx);
  toScreen(ctx); ctx.fillStyle = '#0e0c18'; ctx.fillRect(0, 0, W, H);
  // the stage: what lies below its floor (the forest's valley), the floor, what lies on it (the beach's sea, towels)
  if (R?.hasBackground) { toScreen(ctx); R.background(ctx, sview, st); toScreen(ctx); }
  ctx.drawImage(R?.ground || ground, -cam.x, -cam.y);
  if (R) { toCam(ctx); R.afterGround(ctx, lctx, sview, st); }
  toCam(ctx); drawParticles(ctx, lctx, true); drawGroundVfx(ctx, view);
  toScreen(sctx); sctx.clearRect(0, 0, W, H); toCam(sctx);
  if (R) { R.shadows(sctx, sview, st); toCam(sctx); }
  for (const h of hoops) h.drawShadow(sctx);
  for (const b of balls) drawFreeBallShadow(sctx, b);
  toScreen(sctx);
  for (const a of world.athletes) if (posed(a) && layer.visibility.view(a) > 0.01) drawPlayerShadow(sctx, swap && a === swap.from ? swap.to : anim?.rigFor(a) ?? a, cam, '#000');
  for (const f of figs) if (posed(f.rig)) drawPlayerShadow(sctx, f.rig, cam, '#000');
  toScreen(ctx); ctx.globalAlpha = 0.35; ctx.drawImage(shadowCv, 0, 0); ctx.globalAlpha = 1;
  if (hooks.draw.ground.length) { toCam(ctx); run(hooks.draw.ground, ctx, cam, view); toScreen(ctx); }
  const nearHoop = (b, h) => Math.abs(b.x - h.x) < 2.5 && Math.abs(b.y - h.y) < 2.5 && b.z > 6;
  const rimOf = (a) => hoops.find((h) => Math.abs(a.pos.x - h.x) < 6.5 && Math.abs(a.pos.y - h.y) < 6.5) || null;
  const groups = [];
  for (const a of world.athletes) {
    if (!posed(a)) continue;
    const hp = rimOf(a);
    let gr = groups.find((x) => (hp && x.hoop === hp) || (!hp && !x.hoop && x.rigs.some((r) => Math.hypot(r.pos.x - a.pos.x, r.pos.y - a.pos.y) < 3.5)));
    if (!gr) groups.push(gr = { hoop: hp, rigs: [] });
    gr.rigs.push(a);
  }
  for (const gr of groups) gr.balls = gr.hoop ? balls.filter((b) => Math.hypot(b.x - gr.hoop.x, b.y - gr.hoop.y) < 5 && b.z > 3) : [];
  const rimHoops = groups.filter((x) => x.hoop).map((x) => x.hoop), rimBalls = groups.flatMap((x) => x.balls);
  const items = [
    ...groups.map((x) => ({ y: Math.max(...x.rigs.map((r) => r.pos.y)), group: x })),
    ...balls.filter((b) => !rimBalls.includes(b) && !hoops.some((h) => !rimHoops.includes(h) && nearHoop(b, h))).map((b) => ({ y: b.y, draw: (c) => drawFreeBall(c, b) })),
    // the stage's props (trees, palms, benches...) and the watchers' figures, depth-sorted with the players
    ...(R ? R.drawables(sview, st) : []),
    ...figs.filter((f) => posed(f.rig)).map((f) => ({ y: f.y, draw: (c) => { toScreen(c); drawPlayers(c, [f.rig], cam); } })),
  ].sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.group) {
      const gr = it.group; let extra = null;
      if (gr.hoop) {
        toCam(ctx); for (const b of gr.balls) freeBallGroundMark(ctx, b); toScreen(ctx);
        extra = [...gr.hoop.pieces(null), ...gr.balls.map((b) => ({ d: gr.hoop.ballDepth(b), f: (c) => drawBallSprite(c, b, ballScreen(b)) }))];
      }
      toScreen(ctx); run(hooks.draw.under, ctx, gr.rigs, cam); toScreen(ctx);
      drawPlayers(ctx, swap ? gr.rigs.map(rigOf) : gr.rigs, cam, null, extra);
      toScreen(ctx); run(hooks.draw.over, ctx, gr.rigs, cam); continue;
    }
    toCam(ctx); it.draw(ctx);
  }
  toCam(ctx);
  for (const h of hoops) if (!rimHoops.includes(h)) h.draw(ctx, (hh) => { for (const b of balls) if (nearHoop(b, hh)) drawFreeBall(ctx, b); });
  // the stage over everyone (canopies, the pavilion's roof: see-through over the players and a loose ball) and its lights
  if (R) {
    toCam(ctx);
    const see = [...world.athletes.map((a) => ({ x: a.pos.x, y: a.pos.y, z: 3.5 })), ...balls.filter((b) => !b.heldBy).map((b) => ({ x: b.x, y: b.y, z: b.z }))];
    R.overhead(ctx, sview, st, see, null);
    lctx.save(); toCam(lctx); R.lights(lctx, sview, st, sview.cam); lctx.restore(); toCam(lctx);
  }
  toCam(ctx);
  drawParticles(ctx, lctx, false); drawAirVfx(ctx); drawCine(ctx, lctx); drawDefenseFx(ctx);
  if (hooks.draw.air.length) { toCam(ctx); run(hooks.draw.air, ctx, cam, view); }
  toScreen(ctx);
  ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(lightCv, 0, 0); ctx.globalCompositeOperation = 'source-over';
  run(hooks.draw.screen, ctx, W, H); toScreen(ctx);
  run(hooks.post, ctx, W, H); toScreen(ctx);
}

// ---------------------------------------------------------------- the world: stage, clothes, watchers, plates, phases
// once a frame, before drawing: the room's stage, every member's look, the watchers' figures (all presentation)
function worldFrame(dt) {
  const g = G;
  // (the room's stage; before its replica is up - joining, catching up - the stage the room says it is on)
  const sid = g?.room?.stageId || (worldMode() && client.world.kind ? client.world.stage : null);
  if (sid && stageView.want(sid)) closetDouble = null;
  fadeNow = stageView.fade(dt);                // (the fade's clock runs with the page's, drawn or not)
  stageT += dt; stageFrame++;
  const R = stageView.renderer;
  if (R && g) {
    const view = { x0: cam.x / PPF, y0: cam.y / PPF, x1: (cam.x + W) / PPF, y1: (cam.y + H) / PPF, cam: { x: cam.x, y: cam.y }, W, H };
    try { R.update(dt, stageT, { athletes: g.world.athletes, view, frameNo: stageFrame }); } catch (e) { report(e, 'stage update'); }
  }
  if (!g || !inWorldRoom()) { figures.sync([]); return; }
  const w = client.world, members = w.members || [], match = !g.room.lobby;
  appearance.sync(g.room.seats, members, { match, jerseys: !!w.config?.jerseys, cols: teamCols(g) });
  const S = stageView.stage;
  const list = match ? watchers(members) : members.filter((m) => m.watching);
  figures.sync(S ? assignSpots(list, S.spawns?.spectate || []) : []);
  figures.update(dt);
}
function worldPlates() {
  const g = G;
  if (!g || !inWorldRoom()) return [];
  // (a plate only over someone on screen: one off the edge isn't pinned to it)
  const w = client.world, toScreen = (a) => { const P = ballScreen({ x: a.pos.x, y: a.pos.y, z: (a.z || 0) + 7.4 }), x = Math.round(P.x - cam.x), y = Math.round(P.y - cam.y) - 4; return x < -8 || x > W + 8 || y < 10 || y > H + 40 ? null : { x, y }; };
  const vis = (a) => { try { return g.layer.visibility.view(a) > 0.01; } catch { return true; } };
  return plates({ seats: g.room.seats.filter((s) => s.athlete && vis(s.athlete)), members: w.members || [], figures: figures.list, me: client.state.session, match: !g.room.lobby, jerseys: !!w.config?.jerseys, cols: teamCols(g), toScreen });
}
// the banners over the game: the stage's fade with its name, the match starting, the results
function worldOverlay(c) {
  const f = fadeNow;
  if (f) {
    c.save(); c.globalAlpha = Math.min(1, f.alpha); c.fillStyle = '#0b0a14'; c.fillRect(0, 0, W, H); c.restore();
    if (f.alpha > 0.25) { const s = gClean(f.name, 20, ''); gText(c, s, Math.floor(W / 2), Math.floor(H / 2) - 4, GTXT.gold, 'center'); }
  }
  if (!worldMode() || !client.world.kind) return;
  const w = client.world, ph = w.phase;
  let line = null, sub = null, pal = GTXT.gold;
  if (ph === 'starting') { const s = Math.max(0, Math.ceil((startsAt - performance.now()) / 1000)); line = s > 0 ? `MATCH STARTS IN ${s}` : 'TIP-OFF'; sub = (w.config?.format || '').toUpperCase(); }
  else if (ph === 'results') { line = 'FINAL'; const sc = scoreText(w.score); sub = sc ? `${sc} - BACK TO THE LOBBY SOON` : 'BACK TO THE LOBBY SOON'; pal = GTXT.white; }
  if (!line) return;
  const ww = Math.max(gTw(line), sub ? gTw(sub) : 0) + 20, hh = sub ? 27 : 17, x = Math.floor((W - ww) / 2), y = Math.max(28, Math.floor(H * 0.18));
  gRect(c, GC.ink, x - 1, y - 1, ww + 2, hh + 2); gRect(c, GC.panel, x, y, ww, hh); gRect(c, GC.gold, x, y + hh - 1, ww, 1);
  gText(c, line, x + Math.floor(ww / 2), y + 4, pal, 'center');
  if (sub) gText(c, sub, x + Math.floor(ww / 2), y + 15, GTXT.faint, 'center');
}
const scoreText = (sc) => { if (!sc) return ''; const a = Array.isArray(sc) ? sc : [sc.home ?? sc[0] ?? sc.a, sc.away ?? sc[1] ?? sc.b]; return a.every((v) => Number.isFinite(v)) ? `${a[0]} - ${a[1]}` : ''; };

// ---------------------------------------------------------------- the local room (no server): the page is the authority
const localStyles = () => { let s = null; try { s = localStorage.getItem('anime.kit'); } catch { /* (no storage) */ } return s && STYLE_IDS.includes(s) ? s : null; };
// cfg.settings (the local menu's, or the last match's): players, team, mode, AI; without it the page's query
// (?mode, ?ai, ?players=2) and then the saved settings. Two players: player 2 on the other team's first seat (versus)
// or on seat 1 (same team), both humans of this one room, each with their own encoder (input/local-players.js).
// a training room (ui/local/menu.js DRILLS): your side is human, the other side is benched (OPEN COURT, ABILITY TEST)
// or an AI defender (1-ON-1). Built from the room's own seat list and a fixed clock - no change to the sim.
const TRAIN_TICKS = 36000;                                      // a 10-minute clock; Esc leaves, the buzzer restarts the drill
function trainingSeats(size, drill) {
  const away = drill === 'oneonone' ? 'ai' : 'vacant';
  const seats = [];
  for (let i = 0; i < size; i++) seats.push({ team: 0, ctl: 'human', loadout: { style: localStyles() } });
  for (let i = 0; i < size; i++) seats.push({ team: 1, ctl: away });
  return seats;
}
function fillMeters(room, humans) {                             // ability drill: awaken + zone to full for the human seats
  const layer = room.sim?.layer; if (!layer?.meters) return;
  const rec = local?.rec, tick = room.tick;                     // a recording keeps the pokes so the replay matches
  for (const slot of humans) { const a = room.seats[slot]?.athlete; if (a) try {
    layer.meters.add(a, 'awaken', 1); layer.meters.add(a, 'zone', 1);
    if (rec) rec.pokes.push({ tick, slot, what: 'awaken', amt: 1 }, { tick, slot, what: 'zone', amt: 1 });
  } catch { /* not ready */ } }
}
function startLocal(cfg = {}) {
  const prev = local?.room;
  const fromQuery = !cfg.settings;
  const S = cleanSettings({ ...localSettings, ...(cfg.settings || {}), ...(fromQuery && Q.get('players') ? { players: Q.get('players') === '2' ? 2 : 1 } : {}) });
  const training = DRILL_IDS.includes(cfg.training) ? cfg.training : (fromQuery && DRILL_IDS.includes(Q.get('train')) ? Q.get('train') : null);
  if (training) {
    const players = S.players === 2 ? 2 : 1, tmode = players === 2 ? '2v2' : '1v1', tdiff = (fromQuery && Q.get('ai')) || S.ai;
    const tseed = cfg.seed ?? ((Date.now() & 0x7fffffff) >>> 0);
    const roomCfg = { mode: tmode, seed: tseed, styles: [localStyles()], difficulty: tdiff, seats: trainingSeats(players, training), rules: { matchTicks: TRAIN_TICKS } };
    const room = createRoom({ ...roomCfg, authority: true });
    const humans = []; for (let i = 0; i < players; i++) humans.push(i);
    local = { room, acc: 0, overAt: 0, mode: tmode, humans, settings: { ...S, mode: tmode, ai: tdiff }, training, rec: { cfg: roomCfg, frames: [], hashes: [], pokes: [], mode: tmode, training, ts: Date.now(), saved: false } };
    if (training === 'ability') fillMeters(room, humans);
    lp.setLayout(humans.length > 1 ? 'shared' : 'solo'); enc2.blur(); enc2.take();
    if (sharedView !== humans.length > 1) { sharedView = humans.length > 1; resize(); }
    if (!prev) localHintUntil = performance.now() + 10000;
    show(room);
    if (prev) { try { prev.dispose(); } catch { /* (gone) */ } }
    return;
  }
  const mode = cfg.mode || (fromQuery && Q.get('mode')) || S.mode, seed = cfg.seed ?? ((Date.now() & 0x7fffffff) >>> 0);
  const styles = cfg.styles || [localStyles()];
  const difficulty = (fromQuery && Q.get('ai')) || S.ai, size = parseInt(mode, 10) || 3;
  const humans = S.players === 2 ? [0, S.team === 'coop' && size > 1 ? 1 : size] : [0];
  const roomCfg = { mode, seed, styles, difficulty, humans };
  const room = createRoom({ ...roomCfg, authority: true });
  local = { room, acc: 0, overAt: 0, mode, humans, settings: { ...S, mode, ai: difficulty }, training: null, rec: { cfg: roomCfg, frames: [], hashes: [], pokes: [], mode, training: null, ts: Date.now(), saved: false } };
  lp.setLayout(humans.length > 1 ? 'shared' : 'solo'); enc2.blur(); enc2.take();
  if (sharedView !== humans.length > 1) { sharedView = humans.length > 1; resize(); }
  if (!prev) localHintUntil = performance.now() + 10000;
  show(room);
  if (prev) { try { prev.dispose(); } catch { /* (gone) */ } }
}
// ---------------------------------------------------------------- local replays (P1, docs/portable/SHARED-DEVICE.md)
// Record a finished local match and play any of the last few back offline. A recording is the authority room's own
// per-tick produce() frames (which already carry every AI seat's input) plus the createRoom config, the meter pokes
// (ability drill) and a hash checkpoint every 300 ticks. Playback is the SAME path the dev ?replay= uses: the frames
// re-applied on a replica, its hash checked against the checkpoints. No simulation change - a replay only re-applies
// recorded input. Stored in localStorage (a ring of the last few), not fetched.
const REPLAYS_KEY = 'anime.replays';                 // localStorage: the index (newest first)
const REPLAY_ITEM = (id) => 'anime.replay.' + id;    // localStorage: one saved replay's full data
const MAX_REPLAYS = 5;                               // keep the last few; the oldest is evicted
const REC_MAX = 36000;                               // stop recording a match past 10 min of game time (keeps it small)
const enc64 = (u) => { let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
const b64dec = (b64) => { const b = atob(b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
function listReplays() {
  try { const a = JSON.parse(lstore.getItem(REPLAYS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
// write the blob and the index; if storage is full, drop the oldest saved replay and retry (never throws)
function saveReplay(rec, room) {
  if (!rec || rec.saved || !rec.frames.length) return;
  rec.saved = true;
  const id = rec.ts, v = room.view();
  const meta = { id, mode: rec.mode, training: rec.training || null, score: v.score || null, ticks: rec.frames.length, ts: rec.ts };
  const blob = JSON.stringify({ cfg: rec.cfg, frames: rec.frames, hashes: rec.hashes, pokes: rec.pokes, ...meta });
  let index = [meta, ...listReplays().filter((m) => m.id !== id)];
  for (let tries = 0; tries <= MAX_REPLAYS; tries++) {
    try {
      localStorage.setItem(REPLAY_ITEM(id), blob);
      while (index.length > MAX_REPLAYS) { const old = index.pop(); try { localStorage.removeItem(REPLAY_ITEM(old.id)); } catch { /* gone */ } }
      localStorage.setItem(REPLAYS_KEY, JSON.stringify(index));
      return;
    } catch {
      if (index.length <= 1) { try { localStorage.removeItem(REPLAY_ITEM(id)); } catch { /* gone */ } return; }
      const old = index.pop(); try { localStorage.removeItem(REPLAY_ITEM(old.id)); } catch { /* gone */ }
    }
  }
}
function playSavedReplay(meta) {
  if (!meta) return false;
  let j = null; try { j = JSON.parse(localStorage.getItem(REPLAY_ITEM(meta.id)) || 'null'); } catch { j = null; }
  if (!j || !j.frames || !j.frames.length) return false;
  beginReplay(j, { fromMenu: true, settings: local?.settings || localSettings });
  return true;
}
// (dev) ?replay=tests/<log>.json: a saved game (tools/mp-hunt.mjs --save, or a page's POST /__save) replayed on a
// replica WITH the whole presentation attached, its hash checked against the log's after every tick it has one for.
// A difference means something the page draws or plays changed the sim. window.animeNet.local.replay has the result.
function beginReplay(j, opts = {}) {
  const room = createRoom({ ...j.cfg, authority: false });
  const two = (j.cfg.humans && j.cfg.humans.length > 1) || (Array.isArray(j.cfg.seats) && j.cfg.seats.filter((s) => s.ctl === 'human').length > 1);
  local = { room, acc: 0, overAt: 0, mode: j.cfg.mode, humans: [], settings: opts.settings || null, training: j.training || null,
    replay: { j, dec: b64dec, want: new Map(j.hashes || []), i: 0, same: 0, first: null, err: null, done: false, fromMenu: !!opts.fromMenu, speed: Math.max(1, +(Q.get('speed') || 1)) } };
  lp.setLayout('solo'); enc2.blur(); enc2.take();
  if (sharedView !== !!two) { sharedView = !!two; resize(); }
  show(room);
}
async function startReplay(url) {
  const j = await (await fetch(url, { cache: 'no-store' })).json();
  beginReplay(j);
}
function stepReplay(dt) {
  const L = local, R = L.replay, room = L.room; let n = 0;
  if (R.done) return 0;
  L.acc = Math.min(0.25, L.acc + dt * R.speed);
  while (L.acc >= DT && n < 6 * R.speed) {
    L.acc -= DT;
    if (R.i >= R.j.frames.length) { R.done = true; break; }
    const tick = room.tick;
    try {
      for (const k of R.j.pokes || []) if (k.tick === tick) room.sim.layer.meters.add(room.seats[k.slot].athlete, k.what || 'awaken', k.amt ?? 1);
      room.apply(R.dec(R.j.frames[R.i++]));
    } catch (e) { R.err = { tick, error: String(e.message || e) }; R.done = true; break; }
    n++;
    if (R.want.has(tick)) { if (R.want.get(tick) === room.hash()) R.same++; else { R.first = tick; R.done = true; break; } }
  }
  return n;
}
function stepLocal(dt) {
  const L = local; let n = 0;
  if (L.replay) return stepReplay(dt);
  if (menu.isOpen || nearby.isOpen) { L.acc = 0; enc.take(); enc2.take(); return 0; }       // (the local menu, or the nearby screen, pauses the local room)
  L.acc = Math.min(0.25, L.acc + dt);
  while (L.acc >= DT && n < 6) {
    L.acc -= DT;
    const room = L.room;
    const frames = new Map([[0, enc.take()]]);
    if (L.humans.length > 1) frames.set(L.humans[1], enc2.take());
    const pre = room.tick;                                      // (the replay keys a hash by the tick BEFORE the frame)
    const produced = room.produce(frames);
    room.apply(produced);
    n++;
    // record this match (local replays): the produced frame, and a hash every 300 ticks; drop the recording if a match
    // runs past REC_MAX rather than keep a truncated one
    if (L.rec) {
      if (L.rec.frames.length < REC_MAX) { L.rec.frames.push(enc64(produced)); if (pre % 300 === 0) L.rec.hashes.push([pre, room.hash()]); }
      else L.rec = null;
    }
    // ability drill: keep Awaken and Zone topped up (every ~2 s of game time) so every ability stays testable
    if (L.training === 'ability' && room.tick % 120 === 0) fillMeters(room, L.humans);
    // (a hold tick's log entry is kept like any other; offline nobody replays it: keep the log short)
    if (room.log.length > 4096) room.log.splice(0, 2048);
  }
  if (L.room.over) { if (!L.overAt) { L.overAt = performance.now(); if (L.rec) saveReplay(L.rec, L.room); } else if (performance.now() - L.overAt > 9000) startLocal({ mode: `${L.room.teamSize}v${L.room.teamSize}`, settings: L.settings, training: L.training }); }
  return n;
}

// ---------------------------------------------------------------- the loop
let last = performance.now();
let lastRaf = performance.now();
function frame(now) {
  lastRaf = performance.now();
  try { step(now); } catch (e) { report(e, 'frame'); last = now; }
  requestAnimationFrame(frame);
}
// a tab that gets no animation frames (hidden, minimised, behind another tab or window): a timer keeps the replica
// fed, the connection alive and your seat sending (idle) input, undrawn
setInterval(() => { if (!document.hidden && performance.now() - lastRaf < 250) return; try { step(performance.now(), true); } catch (e) { report(e, 'hidden frame'); } }, 100);
document.addEventListener('visibilitychange', () => { keys.clear(); gate.blur(); lp.blur(); });
// pads (input/gamepad.js): pad k plays for player k in a shared room (every pad for player 1 alone); Start opens the
// local menu, where the d-pad / stick move, A chooses and B goes back. A button still held when the menu closes is
// ignored until it is let go (no jump from the A that chose RESUME).
const PAD_MENU_KEYS = { ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight', Space: 'Enter', KeyE: 'Escape' };
function pollPads() {
  padList = pads.poll();
  const seen = new Set(), wasOpen = menu.isOpen;
  padList.filter((p) => p.standard).forEach((p, i) => {
    seen.add(p.index);
    const prev = padPrev.get(p.index) || [];
    if (p.menu) { lp.blur(); keys.clear(); menu.toggle(); }
    if (menu.isOpen) { if (wasOpen) for (const c of p.codes) if (!prev.includes(c) && PAD_MENU_KEYS[c]) menu.key(PAD_MENU_KEYS[c], true); }
    else {
      if (wasOpen || p.menu) padHush.set(p.index, new Set(p.codes));
      const hush = padHush.get(p.index);
      if (hush) for (const c of [...hush]) if (!p.codes.includes(c)) hush.delete(c);
      const player = lp.layout === 'shared' ? i : 0;
      const old = padPlayer.get(p.index);
      if (old != null && old !== player) lp.padInput(old, p.index, []);
      padPlayer.set(p.index, player);
      if (player < lp.players) lp.padInput(player, p.index, hush ? p.codes.filter((c) => !hush.has(c)) : p.codes);
    }
    padPrev.set(p.index, p.codes);
  });
  // (a pad that went away lets go of everything it held)
  for (const [idx, player] of padPlayer) if (!seen.has(idx)) { lp.padInput(player, idx, []); padPlayer.delete(idx); padPrev.delete(idx); padHush.delete(idx); }
}
function step(now, noDraw) {
  const raw = frameNo++ === 0 ? 1 / 60 : Math.max(0, (now - last) / 1000), dt = Math.min(0.1, raw), dtNet = Math.min(1.5, raw); last = now; uiDt = dt;
  if (hosting?.serverOnly && !nearbyGame) { if (!noDraw) serverOnlyDraw(); return; }
  const blocked = !!ui?.blocksGame?.();
  gate.sync();                    // (a key the phone blocks now - it opened, or a text field took the keys - is let go)
  let n = 0;
  if (local) { if (!local.replay) { try { pollPads(); } catch (e) { report(e, 'pads'); } } if (G && G.room === local.room) n = stepLocal(dt); }
  else if (client) {
    const st = client.state;
    if (st.seat >= 0 && st.phase === 'live' && !blocked && ui?.screen === 'none') client.setInput(encodeInput(enc.take()));
    else if (st.seat >= 0 && st.phase === 'live') { enc.take(); client.setInput(encodeInput({ held: 0, pressed: 0, released: 1, mouse: null, pick: null })); }
    else enc.take();
    // (the presentation of a replica is attached once it is live: a fast-forward runs with nothing listening)
    quiet = st.phase !== 'live';
    n = client.update(dtNet) | 0;
    const r = client.replica;
    if (r && st.phase === 'live' && r !== G?.room && r !== attaching) show(r);
    if (!r && (G || attaching)) { attaching = null; detach(); }
  }
  const g = G;
  if (g) {
    if (!SKIP.has('hookfx')) for (const a of g.world.athletes) if (!a.__netFx) hookFx(a, g.layer);
    const hold = g.sim.hold.left > 0;
    // the visual clock: the sim's own ticks, shaped by the presentation's slow motion and hit-stop (never the sim's)
    let slow = 1; if (!SKIP.has('freeze')) for (const f of g.hooks.freeze) { try { slow = Math.min(slow, f(dt) ?? 1); } catch (e) { report(e, 'freeze'); } }
    const sdt = hold ? 0 : Math.min(0.1, n * DT) * (SKIP.has('cinestep') ? 1 : cineStep(dt, g.world.athletes)) * Math.max(0.15, slow);
    t += sdt;
    // (a held super: the room runs no sim step, so the presentation's frame hooks - poses, the cinematic, the camera -
    // are run here, with no sim time)
    if ((hold || n === 0) && !SKIP.has('presframe')) for (const f of g.presFrame || []) { try { f(dt, 0); } catch (e) { report(e, 'frame hook'); } }
    if (!SKIP.has('track')) cineTrack(g.world.athletes, sdt, () => {});
    updateVfx(sdt); updateDefenseFx(sdt, g.balls);
    if (!SKIP.has('ghosts')) for (const a of g.world.athletes) { if (g.layer.visibility.view(a) < 0.01) continue; recordGhosts(a, sdt); speedLines(a, sdt); }
    updateParticles(sdt, t);
    if (!SKIP.has('camera')) updateCamera(dt, false);
    if (frameNo % 6 === 0) document.body.classList.toggle('cine', !!g.anim?.cinePlaying());
  }
  if (!SKIP.has('world')) { try { worldFrame(dt); } catch (e) { report(e, 'world'); } }
  if (phone) { try { phone.update(dt); } catch (e) { report(e, 'phone'); } }
  if (noDraw || SKIP.has('render')) { if (ui) { try { ui.update(dt); } catch (e) { report(e, 'net ui'); } } return; }
  render();
  if (ui) {
    try {
      ui.update(dt);
      const toTag = (a) => { const P = ballScreen({ x: a.pos.x, y: a.pos.y, z: (a.z || 0) + 7.4 }); return { x: Math.round(P.x - cam.x), y: Math.round(P.y - cam.y) - 4 }; };
      if (worldMode()) ui.setTags(phone?._ctx?.closet?.view?.on ? [] : worldPlates());
      else if (g) ui.nameTags(g.world.athletes, toTag);
      if (!g?.live?.hudOff?.()) { toScreen(ctx); ui.draw(ctx, W, H); }
    } catch (e) { report(e, 'net ui'); }
  }
  try { toScreen(ctx); worldOverlay(ctx); } catch (e) { report(e, 'world overlay'); }
  if (local && !local.replay) { try { toScreen(ctx); localOverlay(ctx); } catch (e) { report(e, 'local overlay'); } }
  if (nearby.isOpen || nearbyGame || performance.now() < nearbyNoteUntil) { try { toScreen(ctx); nearbyOverlay(ctx); } catch (e) { report(e, 'nearby overlay'); } }
  if (pservers.isOpen || invite.isOpen) { try { toScreen(ctx); (invite.isOpen ? invite : pservers).draw(ctx, W, H); } catch (e) { report(e, 'player servers'); } }
  if (local?.replay?.fromMenu) { try { toScreen(ctx); replayOverlay(ctx); } catch (e) { report(e, 'replay overlay'); } }
  try { if (chat && worldMode()) { toScreen(ctx); chat.draw(ctx, W, H); } } catch (e) { report(e, 'chat'); }
}

// the local room's overlay: P1 / P2 tags and edge markers (two players), the menu hint, the menu
function localOverlay(c) {
  const q = p2Athlete();
  if (q && G?.shud && !G.anim?.cinePlaying?.()) G.shud.tags(c, W, H, cam, [{ athlete: me(), label: 'P1' }, { athlete: q, label: 'P2' }], ballScreen);
  if (!menu.isOpen) {
    const drill = local?.training ? { open: 'TRAINING: OPEN COURT', oneonone: 'TRAINING: 1-ON-1', ability: 'TRAINING: ABILITY TEST' }[local.training] : null;
    if (drill) gText(c, `${drill} - ESC: MENU`, 6, 6, GTXT.faint);
    else if (performance.now() < localHintUntil) gText(c, nearbyOffered ? 'ESC: MENU - PLAY WITH SOMEONE NEARBY' : 'ESC: MENU - 2 PLAYERS, CONTROLS', 6, 6, GTXT.faint);
    if (offlineUntil && performance.now() < offlineUntil) gText(c, 'PLAYING OFFLINE', Math.floor(W / 2), 6, GTXT.faint, 'center');   // online build fell back (s.4.11: neutral)
  }
  menu.draw(c, W, H);
}
// a saved local replay playing back: a small marker with elapsed / total game time and how to leave
function replayOverlay(c) {
  const R = local.replay, total = R.j.frames.length, cur = Math.min(R.i, total);
  const clock = (ticks) => { const s = Math.floor(ticks / 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const line = R.done ? 'REPLAY - DONE - ESC: MENU' : `REPLAY  ${clock(cur)} / ${clock(total)} - ESC: MENU`;
  gText(c, line, Math.floor(W / 2), 6, GTXT.gold, 'center');
}
// keys in the local room: the menu while it is open (Esc opens it), Enter after the final whistle, then the bindings.
// Ctrl / Cmd combinations are the browser's (reload, close ...), never a game key.
function localKeyDown(e) {
  if (menu.isOpen) { e.preventDefault(); menu.key(e.code, true); return; }
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) { lp.blur(); keys.clear(); menu.open(); } return; }
  if (!e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && local.room.over) { startLocal({ mode: `${local.room.teamSize}v${local.room.teamSize}`, settings: local.settings, training: local.training }); return; }
  if (e.ctrlKey || e.metaKey) return;
  const pl = lp.down(e.code, e.repeat);
  if (pl >= 0) { e.preventDefault(); if (pl === 0) keys.add(e.code); }
  else if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
}
// ---------------------------------------------------------------- keys and mouse (the net screens first, then the game)
// the phone first (Esc opens it; while it's open only W A S D reach the game, a text field takes every key), then the
// net screens, then the game: world/input.js
addEventListener('keydown', (e) => {
  initAudio();
  // the nearby screen takes every key while it is open (Ctrl+V goes on to the browser: its paste event brings the text)
  if (nearby.isOpen) { if (!e.ctrlKey && !e.metaKey) e.preventDefault(); nearby.key(e); return; }
  // player servers: the invite screen, then the list / your server's panel, take every key while open
  if (invite.isOpen) { if (!e.ctrlKey && !e.metaKey) e.preventDefault(); invite.key(e); if (!invite.isOpen && hosting) pservers.open('panel'); return; }
  if (pservers.isOpen) { if (!e.ctrlKey && !e.metaKey) e.preventDefault(); if (!e.repeat || !['Enter', 'NumpadEnter', 'Escape'].includes(e.code)) pservers.key(e); if (!pservers.isOpen) { keys.clear(); gate.blur(); } return; }
  // (hosting and playing: Esc opens your server's panel, not the leave question)
  if (nearbyGame && nearbyGame.kind === 'server' && nearbyGame.role === 'host' && e.code === 'Escape' && !e.repeat && (!ui || ui.screen === 'none')) { e.preventDefault(); keys.clear(); gate.blur(); pservers.open('panel'); return; }
  // a nearby game: Esc asks before it leaves (the game itself keeps going meanwhile)
  if (nearbyGame && !e.repeat && (e.code === 'Escape' || (nearbyGame.confirm && (e.code === 'Enter' || e.code === 'NumpadEnter'))) && (!ui || ui.screen === 'none')) {
    e.preventDefault();
    if (e.code === 'Escape') nearbyGame.confirm = !nearbyGame.confirm; else endNearby('YOU LEFT THE NEARBY GAME');
    return;
  }
  // watching a saved local replay: Esc stops it and returns to a playable local room; other keys do nothing
  if (local?.replay?.fromMenu) { if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); startLocal({ settings: local.settings || localSettings }); } return; }
  if (local && !local.replay) { localKeyDown(e); return; }
  // chat (the user's request 2026-12-07): open, it takes every key; Enter opens it in the world when nothing else is up
  if (chat?.isOpen) { if (chat.key(e)) { if (e.code === 'Enter' || e.code === 'Escape') e.preventDefault(); } return; }
  if (chat && !e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter') && worldMode() && !phone?.isOpen && !phone?.typing && !(local && local.room.over)) {
    e.preventDefault(); keys.clear(); gate.blur(); chat.open(); return;
  }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F2', 'F8'].includes(e.code)) e.preventDefault();
  if (!e.repeat && local && !local.replay && e.code === 'Enter' && local.room.over && !phone?.isOpen) { startLocal({ mode: `${local.room.teamSize}v${local.room.teamSize}`, settings: local.settings, training: local.training }); return; }
  const k = gate.down(e.code, { repeat: e.repeat, key: e.key });
  if (k === 'phone' || k === 'ui' || (k === 'blocked' && phone?.typing)) e.preventDefault();
  if (k === 'game') keys.add(e.code);
});
addEventListener('keyup', (e) => { if (local && !local.replay) { menu.key(e.code, false); lp.up(e.code); keys.delete(e.code); return; } gate.up(e.code); keys.delete(e.code); });
addEventListener('blur', () => { keys.clear(); gate.blur(); lp.blur(); });
const gamePx = (e) => { const r = out.getBoundingClientRect(), k = W / (r.width || W); return { x: Math.floor((e.clientX - r.left) * k), y: Math.floor((e.clientY - r.top) * k) }; };
out.addEventListener('mousemove', (e) => { const p = gamePx(e); if (nearby.isOpen) { nearby.mouse(p.x, p.y, 'move'); return; } if (invite.isOpen) { invite.mouse(p.x, p.y, 'move'); return; } if (pservers.isOpen) { pservers.mouse(p.x, p.y, 'move'); return; } if (local && menu.isOpen) { menu.mouse(p.x, p.y, 'move'); return; } if (ui && ui.mouse(p.x, p.y, 'move')) return; if (gate.mouseOk()) enc.mouse((p.x + cam.x) / PPF, (p.y + cam.y) / PPF); });
out.addEventListener('mousedown', (e) => { initAudio(); const p = gamePx(e); if (nearby.isOpen) { nearby.mouse(p.x, p.y, 'down'); return; } if (invite.isOpen) { invite.mouse(p.x, p.y, 'down'); return; } if (pservers.isOpen) { pservers.mouse(p.x, p.y, 'down'); return; } if (local && menu.isOpen) { menu.mouse(p.x, p.y, 'down'); return; } if (ui) ui.mouse(p.x, p.y, 'down'); });
out.addEventListener('mouseup', (e) => { const p = gamePx(e); if (ui) ui.mouse(p.x, p.y, 'up'); });
out.addEventListener('wheel', (e) => { const p = gamePx(e); if (ui && ui.mouse(p.x, p.y, 'wheel', Math.sign(e.deltaY))) e.preventDefault(); }, { passive: false });

// ---------------------------------------------------------------- start
// (before a room: the same object shape the labs and the dev console expect, with nothing in it)
const lobbyAnime = { world: null, hooks: null, layer: null, sfx, ctx, lctx, ear, get cam() { return cam; }, get W() { return W; }, get H() { return H; }, get t() { return t; }, engine: { drawPlayers, drawPlayerShadow, drawFreeBall, ballScreen, PPF },
  net: { pick: (k) => enc.pick(k), get client() { return client; }, get ui() { return ui; }, get room() { return G?.room || null; }, get local() { return !!local; } } };
window.anime = lobbyAnime;
window.animeNet = {
  get client() { return client; }, get ui() { return ui; }, get room() { return G?.room || null; }, get G() { return G; }, get local() { return local; }, startLocal, enc, me,
  // (P1 shared device: the second encoder, the key router, the local menu, pads, bindings, settings)
  enc2, lp, menu, p2: () => p2Athlete(), get pads() { return padList; }, get bindings() { return binds; }, get localSettings() { return localSettings; }, get training() { return local?.training || null; },
  // (P1 local replays: list the saved ones, play one back, inspect the running replay; saveReplay forces the current
  // match's recording to be saved now - a match otherwise saves itself at the final whistle)
  listReplays: () => listReplays(), playReplay: (meta) => playSavedReplay(meta), get replay() { return local?.replay || null; },
  saveReplay: () => { const L = local; if (L?.rec && !L.replay) { saveReplay(L.rec, L.room); return L.rec.ts; } return null; },
  // (the world's presentation, for the tests and the console)
  phone: null, stageView, figures, appearance, get gate() { return gate; }, get cam() { return cam; }, worldPlates: () => worldPlates(), get you() { return you; },
  // (dev, tests) run n frames right now, as the loop would: for a hidden page, where requestAnimationFrame doesn't fire
  tick(n = 1, dt = 1 / 60) { const t0 = performance.now(); for (let i = 0; i < n; i++) step(last + dt * 1000); return (performance.now() - t0) / Math.max(1, n); },
  // (nearby play: the screen, the pairing, the game in progress - tools/portable/nearby_test.py drives these)
  get nearby() { return nearby; }, get nearbyPair() { return nearbyPair; }, get nearbyOffered() { return nearbyOffered; }, nearbyGame: null,
  get servers() { return servers; }, serversApp: () => serversFacade,
  get nearbyHost() { return nearbyGame?.host || null; }, get inNearbyGame() { return !!nearbyGame; },
  // (player servers: the screen, the invite screen, this page's server when it hosts - tools/pservers_test.py)
  get pservers() { return pservers; }, get invite() { return invite; }, get invitePair() { return invitePair; }, hosting: null,
};

const storage = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* (fine) */ } }, remove: (k) => { try { sessionStorage.removeItem(k); } catch { /* (fine) */ } } };
const playerName = () => {
  let n = Q.get('name');
  try { n = n || localStorage.getItem('anime.name'); if (!n) { n = `Player${Math.floor(100 + Math.random() * 900)}`; localStorage.setItem('anime.name', n); } } catch { n = n || 'Player'; }   // (a display name: not sim state)
  return String(n).slice(0, 16);
};
// ---------------------------------------------------------------- several game servers (docs/anime/SERVERS.md)
// The main server says which others exist (/__servers; a hosted build may also carry ANIME_SERVERS). With more than one,
// the page times them all and joins the best (the main one while its ping is fine); if the connection stays down a few
// seconds it moves to the next; whenever a player can't stay on the main server the sleeping free hosts are woken.
// With one server nothing here changes anything.
const servers = { list: [], ranked: [], current: null, seen: null, seenAt: 0, waking: null, wakeNote: '' };
const pageFetch = (u, o) => window.fetch(u, o);
async function fetchServers(base = '') {
  let listed = [];
  try { const r = await fetch(`${base}/__servers`, { cache: 'no-store' }); if (r.ok) listed = parseServers(await r.json()); } catch { /* (an older server: none) */ }
  if (!listed.length && globalThis.ANIME_SERVERS) listed = parseServers(globalThis.ANIME_SERVERS);
  return listed;
}
async function pickServer(base) {
  const now = () => performance.now();
  // the main server first; its list only when it answered (a server that is down is asked nothing more). When it is
  // down, a hosted build still knows the others (ANIME_SERVERS). The offline-by-design file asks nobody anything.
  const own = candidates(base, [])[0];
  const main = await probe(own, { fetch: pageFetch, now, timeoutMs: 10000 });
  let listed = [];
  if (!(window.__ANIME_PORTABLE__ && !base)) {
    if (main.info) listed = await fetchServers(base);
    else if (globalThis.ANIME_SERVERS) listed = parseServers(globalThis.ANIME_SERVERS);
  }
  servers.list = candidates(base, listed);
  if (servers.list.length < 2) {
    servers.ranked = main.info ? [{ ...servers.list[0], info: main.info, ms: main.ms }] : [];
  } else {
    const others = await Promise.all(servers.list.slice(1).map((s) => probe(s, { fetch: pageFetch, now })));
    servers.ranked = rank([{ ...servers.list[0], info: main.info, ms: main.ms }, ...others]);
    const want = Q.get('server');                       // the Servers app's "go": that server first, when it is up
    const i = want ? servers.ranked.findIndex((s) => s.url === want.replace(/\/+$/, '')) : -1;
    if (i > 0) servers.ranked.unshift(...servers.ranked.splice(i, 1));
    if (!servers.ranked.length || !servers.ranked[0].main) wakeSleepers(servers.list, { fetch: pageFetch });
  }
  servers.current = servers.ranked[0] || null;
  return servers.current;
}
/** The connection has been down a while: the next server on the list (only when there is one). */
function nextServer() {
  const i = servers.ranked.indexOf(servers.current), next = servers.ranked[i + 1];
  wakeSleepers(servers.list, { fetch: pageFetch });
  if (!next || !client) return false;
  servers.current = next;
  client.url = wsUrlOf(next, location); client.attempt = 0;
  ui?.notify?.(`MOVED TO ${next.name}`, 'info');
  return true;
}
/** The Servers app's view: everyone on every server, refreshed when it is opened (at most every 4 s). */
const serversFacade = {
  snapshot: () => servers.seen,
  refresh: async () => {
    if (servers.seen && performance.now() - servers.seenAt < 4000) return servers.seen;
    // (offline from the start, ?offline=1: the list is asked for only now, when someone looks)
    if (!servers.list.length && !offlineByDesignPage()) servers.list = candidates(SERVER || '', await fetchServers(SERVER || ''));
    wakeSleepers(servers.list, { fetch: pageFetch });
    servers.seen = await presenceAll(servers.list, { fetch: pageFetch, now: () => performance.now(), current: client ? servers.current?.url : null });
    servers.seenAt = performance.now();
    return servers.seen;
  },
  // the "wake" button: wake that sleeping server, count the seconds, and join it the moment it is up
  wake: (s) => {
    if (!s || servers.waking) return;
    const w = { name: s.name, url: s.url, since: performance.now(), stop: false };
    servers.waking = w; servers.wakeNote = '';
    wakeAndWait(s, { fetch: pageFetch, now: () => performance.now(), sleep: (ms) => new Promise((r) => setTimeout(r, ms)), build: client ? servers.current?.info?.build || null : null, stopped: () => w.stop })
      .then((r) => {
        if (w.stop || servers.waking !== w) return;
        servers.waking = null; servers.seenAt = 0;
        if (r && r.info && !r.wrongBuild) { ui?.notify?.(`${s.name} IS UP - JOINING`, 'info'); serversFacade.go(s.url, null); return; }
        servers.wakeNote = r && r.wrongBuild ? `${s.name} IS ON ANOTHER VERSION` : `${s.name} DID NOT WAKE UP - TRY AGAIN`;
      }, () => { if (servers.waking === w) { servers.waking = null; servers.wakeNote = `${s.name} DID NOT WAKE UP - TRY AGAIN`; } });
  },
  waking: () => (servers.waking ? { name: servers.waking.name, url: servers.waking.url, secs: Math.floor((performance.now() - servers.waking.since) / 1000) } : null),
  wakeNote: () => servers.wakeNote,
  stopWake: () => { if (servers.waking) servers.waking.stop = true; servers.waking = null; },
  // the player servers' list (ui/local/pservers.js): this page goes offline from the game server and opens it
  players: () => { const q = new URLSearchParams(location.search); q.set('offline', '1'); q.set('players', '1'); q.delete('room'); location.search = q.toString(); },
  go: (url, room) => {
    const q = new URLSearchParams(location.search);
    q.set('server', url || ''); if (room) q.set('room', room); else q.delete('room');
    q.delete('offline');                                 // (from the offline menu: online now)
    try { sessionStorage.removeItem('anime.net.token'); } catch { /* (fine: a stale token is refused there and a new session made) */ }
    location.search = q.toString();
  },
};
async function fetchBuild(base = '') {
  try { const r = await fetch(`${base}/__build`, { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return j && j.ws ? j : null; } catch { return null; }
}
// The online build tried the server and it was not reachable (or the first connection never came up): play offline, and
// SAY so, neutrally - a short "PLAYING OFFLINE" line, never an error dialog, never a word about why (s.4.11). The
// portable / offline build is offline by design and shows nothing. (LAN is a later fallback on this same path - P4.)
let offlineUntil = 0;
const offlineNote = () => { offlineUntil = performance.now() + 6000; };
function fallbackOffline() {
  if (local) return;                                  // already in a local room
  try { client?.dispose?.(); } catch { /* (gone) */ }
  client = null; ui = null;                            // the net UI only draws while `ui` is set; worldMode() is false with no client
  offlineNote();
  nearbyOffered = !offlineByDesignPage();
  startLocal();
}

// ---------------------------------------------------------------- play with someone nearby (no game server)
// docs/anime/PUBLIC.md "Nearby play". Offered (the local menu's first row, the hint line) only when an online build found
// no game server: the offline-by-design file never shows it. Pairing is p2p/pair.js on the nearby screen; once the data
// channel is open the local room goes and this page becomes a replica of the nearby host, exactly as of a server: the
// host's page runs that host (p2p/host.js) and reaches it through an in-memory pipe, the guest through the channel.
let nearbyOffered = false, nearbyGame = null, nearbyNote = '', nearbyNoteUntil = 0;
const offlineByDesignPage = () => !!window.__ANIME_PORTABLE__ && !SERVER;
const nearbyPrint = () => simprint({ createRoom, STYLE_IDS });
const nearbyPair = createPairing({
  base: SERVER || '',
  simprint: nearbyPrint,
  me: () => ({ name: playerName(), kit: localStyles() }),
  mode: () => cleanSettings(localSettings).mode,
  onConnected: (c) => { try { startNearbyGame(c); } catch (e) { report(e, 'nearby start'); endNearby('THE NEARBY GAME COULD NOT START'); } },
});
async function nearbyCopy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* (no permission: the old way) */ }
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return !!ok;
  } catch { return false; }
}
// the camera reader where the browser has one (BarcodeDetector: Android, ChromeOS, macOS); elsewhere: paste
const nearbyScanner = (() => {
  let stream = null, video = null, timer = null;
  return {
    available: () => typeof window.BarcodeDetector === 'function' && !!navigator.mediaDevices?.getUserMedia,
    async start(onText) {
      try {
        const det = new window.BarcodeDetector({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        video = document.createElement('video'); video.muted = true; video.playsInline = true; video.srcObject = stream; await video.play();
        const look = async () => { timer = null; if (!video) return; try { const r = await det.detect(video); const t = r.find((x) => x.rawValue)?.rawValue; if (t) { onText(t); return; } } catch { /* (next frame) */ } if (video) timer = setTimeout(look, 250); };
        look();
        return true;
      } catch { this.stop(); return false; }
    },
    stop() { if (timer) clearTimeout(timer); timer = null; try { stream?.getTracks().forEach((t) => t.stop()); } catch { /* (gone) */ } stream = null; video = null; },
    frame(c, x, y, w, h) { if (video && video.readyState >= 2) { c.imageSmoothingEnabled = false; c.drawImage(video, x, y, w, h); } },
  };
})();
const nearby = createNearbyScreen({ pair: nearbyPair, copy: nearbyCopy, scanner: nearbyScanner });
document.addEventListener('paste', (e) => {
  const scr = nearby.isOpen ? nearby : typeof invite !== 'undefined' && invite.isOpen ? invite : null;
  if (!scr) return;
  const t = e.clipboardData?.getData('text') || '';
  if (t) { e.preventDefault(); scr.paste(t); }
});

/** The data channel is open: the local room goes; the host's page starts the nearby host; both connect a net client. */
function startNearbyGame({ role, pc, dc, peer, kind = 'nearby' }) {
  nearby.close(); menu.close(); if (pservers.isOpen) pservers.close();
  const prev = local?.room;
  local = null; attaching = null; detach();
  if (prev) { try { prev.dispose(); } catch { /* (gone) */ } }
  if (sharedView) { sharedView = false; resize(); }
  lp.setLayout('solo'); lp.blur(); keys.clear();
  const build = nearbyPrint();
  let host = null, socket;
  if (role === 'host') {
    const S = cleanSettings(localSettings), size = parseInt(S.mode, 10) || 1;
    // your Style on your seat (the first of the home team), your friend's on theirs (the first of the away team)
    const styles = new Array(size * 2).fill(null);
    styles[0] = localStyles();
    if (typeof peer.kit === 'string' && STYLE_IDS.includes(peer.kit)) styles[size] = peer.kit;
    host = createNearbyHost({
      // (?nearbyticks=N: a match N ticks long - the tests' short full match; play/match rules.matchTicks)
      createRoom, inputPolicy, build, styleIds: [...STYLE_IDS], game: { mode: S.mode, difficulty: S.ai, styles, ...(+Q.get('nearbyticks') > 0 ? { rules: { matchTicks: Math.floor(+Q.get('nearbyticks')) } } : {}) },
      onError: (e) => { report(e, 'nearby host'); endNearby('THE NEARBY GAME STOPPED'); },
    });
    const own = nearbyPipe();
    host.attach(own.conn, { label: playerName() });
    const friend = host.attach(channelConn(dc), { label: (peer.name || 'FRIEND').slice(0, 16) });
    const leave = () => { if (nearbyGame && nearbyGame.host === host) endNearby('YOUR FRIEND LEFT'); };
    dc.addEventListener('close', leave);
    pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') leave(); });
    void friend;
    host.start();
    socket = own.socket;
  } else {
    socket = channelSocket(dc);
  }
  nearbyGame = { role, pc, dc, host, peer, kind, confirm: false, since: performance.now() };
  startNearbyClient(socket, build);
}
/** The page's net client on the nearby host: the legacy-room path (no world, no phone), joining its one room. */
function startNearbyClient(socket, build) {
  client = createClient({
    url: `nearby://${nearbyGame.role}`, createRoom, inputPolicy, WebSocket: function NearbySocket() { return socket; }, now: () => performance.now(),
    storage: memoryStorage(), name: playerName(), build, autoReconnect: false,
  });
  ui = installNetUI(lobbyAnime, { client, hooks: {
    styles: () => listStyles().map((s) => ({ id: s.id, name: s.name, palette: s.palette })),
    seatOf: (a) => seatOfAthlete(a),
    reload: () => {},
    world: () => false,
  } });
  gate = createInputGate({ enc, phone: null, ui });
  client.on('joined', () => { if (G && G.room !== client.replica) { attaching = null; detach(); } });
  client.on('left', () => { attaching = null; detach(); });
  client.on('error', (e) => report(e, 'nearby net'));
  client.on('welcome', () => client.join(NEARBY_ROOM, { seat: 'auto' }));
  client.on('reload', () => endNearby('YOUR GAMES ARE DIFFERENT VERSIONS'));
  client.on('close', () => endNearby(nearbyGame?.role === 'guest' ? 'THE HOST LEFT' : 'THE NEARBY GAME ENDED'));
  client.connect().catch(() => endNearby('THE NEARBY GAME COULD NOT START'));
  window.animeNet.nearbyGame = nearbyGame;
}
/** Back to the local room (either side left, or the link broke), with a short neutral line saying so. */
function endNearby(why) {
  const N = nearbyGame;
  if (!N) return;
  nearbyGame = null; window.animeNet.nearbyGame = null;
  const c = client; client = null; ui = null; gate = createInputGate({ enc });
  try { c?.close(); } catch { /* (gone) */ }
  attaching = null; detach();
  try { N.host?.stop(); } catch { /* (gone) */ }
  try { N.dc?.close(); } catch { /* (gone) */ }
  try { N.pc?.close(); } catch { /* (gone) */ }
  if (hosting && hosting.host === N.host) dropHosting();
  nearbyNote = why; nearbyNoteUntil = performance.now() + 6000;
  keys.clear();
  startLocal();
}
function nearbyOverlay(c) {
  if (nearby.isOpen) { nearby.draw(c, W, H); return; }
  if (nearbyGame?.confirm) {
    const line = nearbyGame.kind === 'server' ? 'LEAVE THIS SERVER?' : 'LEAVE THE NEARBY GAME?', sub = 'ENTER: LEAVE - ESC: KEEP PLAYING', ww = Math.max(gTw(line), gTw(sub)) + 20, hh = 27;
    const x = Math.floor((W - ww) / 2), y = Math.max(28, Math.floor(H * 0.3));
    gRect(c, GC.ink, x - 1, y - 1, ww + 2, hh + 2); gRect(c, GC.panel, x, y, ww, hh); gRect(c, GC.gold, x, y + hh - 1, ww, 1);
    gText(c, line, x + Math.floor(ww / 2), y + 4, GTXT.gold, 'center'); gText(c, sub, x + Math.floor(ww / 2), y + 15, GTXT.faint, 'center');
  } else if (nearbyGame && performance.now() - nearbyGame.since < 8000) {
    const srv = nearbyGame.kind === 'server';
    gText(c, srv ? (nearbyGame.role === 'host' ? 'YOUR SERVER IS UP - ESC: ITS PANEL' : `ON ${String(nearbyGame.peer?.name || 'A PLAYER SERVER').toUpperCase()} - ESC: LEAVE`) : nearbyGame.role === 'host' ? 'NEARBY GAME - YOU HOST - ESC: LEAVE' : 'NEARBY GAME - ESC: LEAVE', Math.floor(W / 2), srv ? 30 : 6, GTXT.gold, 'center');
  }
  if (!nearbyGame && performance.now() < nearbyNoteUntil) gText(c, nearbyNote, Math.floor(W / 2), 16, GTXT.warn, 'center');
}


// ---------------------------------------------------------------- player servers (docs/anime/SERVERS.md "Player servers")
// Host a game in this browser - on your own computer and network - and list it on every game server this page knows, so
// anyone can find it while any one of them is up; or find one in the list and join it. The game is the nearby game's
// (p2p/host.js runs the authority room here; every page, this one included, is a replica of it), so a joining page
// becomes a guest exactly as in a nearby game. With no list server in reach, the host invites people by hand (the nearby
// screen's code / line / QR, each one straight into the running server).
let hosting = null, lobbyList = [];
const NOTICE_KEY = 'anime.pserversNotice';
async function lobbyServers() {
  if (offlineByDesignPage()) return [];
  if (!servers.list.length) servers.list = candidates(SERVER || '', await fetchServers(SERVER || ''));
  lobbyList = servers.list.map((s) => ({ name: s.main ? (/workers\.dev/.test(s.url || location.host) ? 'CLOUD' : 'MAIN') : String(s.name).toUpperCase(), url: s.url }));
  return lobbyList;
}
const pserversPrint = () => nearbyPrint();
const pservers = createPlayerServersScreen({
  now: () => Date.now(),
  list: async () => listGames(await lobbyServers(), { fetch: pageFetch, sp: pserversPrint() }),
  join: async (g, password) => {
    const c = await joinGame(g, { fetch: pageFetch, sp: pserversPrint(), me: { name: playerName(), kit: localStyles() }, password });
    startNearbyGame({ role: 'guest', pc: c.pc, dc: c.dc, peer: c.peer, kind: 'server' });
  },
  host: (cfg) => startHosting(cfg),
  hosting: () => (hosting ? { key: hosting.lobby.key, info: hosting.info, state: hosting.lobby.state, serverOnly: hosting.serverOnly, playing: !hosting.serverOnly } : null),
  stop: () => stopHosting('YOUR SERVER STOPPED'),
  invite: () => invite.open(),
  defaults: () => ({ name: `${playerName()}'S SERVER`, mode: cleanSettings(localSettings).mode }),
  notice: { seen: () => { try { return lstore.getItem(NOTICE_KEY) === '1'; } catch { return false; } }, ok: () => { try { lstore.setItem(NOTICE_KEY, '1'); } catch { /* (asked again next time) */ } } },
});
// inviting one more player by hand (no list server needed): the nearby screen's pairing, straight into the server
const invitePair = createPairing({
  base: SERVER || '',
  simprint: nearbyPrint,
  me: () => ({ name: hosting?.info.name || playerName(), kit: null }),
  mode: () => hosting?.info.mode || '1v1',
  onConnected: (c) => { if (hosting) { hosting.lobby.adopt(c.pc, c.dc, c.peer?.name || 'PLAYER'); invite.close(); pservers.open('panel'); } else { try { c.pc.close(); } catch { /* (gone) */ } } },
});
const invite = createNearbyScreen({
  pair: invitePair, copy: nearbyCopy, scanner: nearbyScanner, title: 'INVITE SOMEONE TO YOUR SERVER', foot: 'BY CODE NEEDS THE INTERNET - BY HAND NEEDS NOTHING',
  choices: [
    { id: 'host', label: 'BY CODE - SHOW 6 CHARACTERS', hint: 'THEY CHOOSE PLAY WITH SOMEONE NEARBY - JOIN' },
    { id: 'hostHand', label: 'BY HAND - A QR / A LINE', hint: 'THEY CHOOSE JOIN WITH NO INTERNET' },
    { id: 'back', label: 'BACK', hint: '' },
  ],
});
/** Start hosting: the local room goes; this page runs the server (and plays on it, unless "only run the server"). */
function startHosting(cfg) {
  if (hosting) throw new Error('YOU ARE HOSTING ALREADY');
  if (!rtcAvailable()) throw new Error('THIS BROWSER CANNOT HOST (NO WEBRTC)');
  if (nearbyGame) throw new Error('LEAVE THE GAME YOU ARE IN FIRST');
  menu.close(); nearby.close();
  const prev = local?.room;
  local = null; attaching = null; detach();
  if (prev) { try { prev.dispose(); } catch { /* (gone) */ } }
  if (sharedView) { sharedView = false; resize(); }
  lp.setLayout('solo'); lp.blur(); keys.clear();
  const build = nearbyPrint(), S = cleanSettings(localSettings), size = parseInt(cfg.mode, 10) || 1;
  const styles = new Array(size * 2).fill(null);
  if (!cfg.serverOnly) styles[0] = localStyles();
  const timers = hostTimers();
  const host = createNearbyHost({
    createRoom, inputPolicy, build, styleIds: [...STYLE_IDS], name: cfg.name,
    setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout,
    cfg: { maxPlayers: cfg.max, maxMembers: cfg.max + 3 },
    game: { mode: cfg.mode, difficulty: S.ai, styles, ...(+Q.get('nearbyticks') > 0 ? { rules: { matchTicks: Math.floor(+Q.get('nearbyticks')) } } : {}) },
    onError: (e) => { report(e, 'player server'); stopHosting('YOUR SERVER STOPPED'); },
  });
  const lobby = createHosting({ servers: lobbyList, sp: build, info: { name: cfg.name, mode: cfg.mode, max: cfg.max, password: cfg.password || '' }, host });
  hosting = { host, lobby, timers, info: { name: cfg.name, mode: cfg.mode, max: cfg.max, password: cfg.password || '' }, serverOnly: !!cfg.serverOnly };
  host.start();
  lobby.start();
  if (!cfg.serverOnly) {
    const own = nearbyPipe();
    host.attach(own.conn, { label: playerName() });
    nearbyGame = { role: 'host', kind: 'server', pc: null, dc: null, host, peer: { name: cfg.name }, confirm: false, since: performance.now() };
    startNearbyClient(own.socket, build);
  } else pservers.open('panel');
  window.animeNet.hosting = hosting;
}
/** Hosting's own parts (the room's host is stopped by whoever calls this). */
function dropHosting() {
  const h = hosting;
  if (!h) return;
  hosting = null; window.animeNet.hosting = null;
  try { invitePair.cancel(); invite.close(); } catch { /* (closed) */ }
  try { h.lobby.stop(); } catch { /* (gone) */ }
  try { h.host.stop(); } catch { /* (gone) */ }
  try { h.timers.dispose(); } catch { /* (gone) */ }
}
function stopHosting(why) {
  if (!hosting) return;
  if (nearbyGame && nearbyGame.host === hosting.host) { endNearby(why); return; }
  dropHosting();
  if (pservers.isOpen) pservers.close();
  nearbyNote = why; nearbyNoteUntil = performance.now() + 6000;
  startLocal();
}
// a server-only page draws only the panel (no game: it barely uses the computer)
let serverOnlyFrame = 0;
function serverOnlyDraw() {
  if (serverOnlyFrame++ % 3) return;
  if (!pservers.isOpen) pservers.open('panel');
  toScreen(ctx); ctx.fillStyle = '#0e0c18'; ctx.fillRect(0, 0, W, H);
  try { invite.isOpen ? invite.draw(ctx, W, H) : pservers.draw(ctx, W, H); } catch (e) { report(e, 'server panel'); }
}

// ---------------------------------------------------------------- you and the phone (world mode)
// your name ('anime.name'), your Closet outfit ('court.fit', the street game's; never opened: the usual hooper fit on
// your body, the same one everybody else draws for you) and your loadout ('anime.kit' / 'anime.zone')
const you = { name: 'You', outfit: null, saved: null };
function loadYou() {
  you.name = playerName();
  const P = loadProfile();
  you.saved = P.outfit; you.loadout = P.loadout;
  you.outfit = P.outfit || defaultOutfit(bodySeedOf(you.name));
}
function sendProfile() {
  const o = you.outfit && validOutfit(you.outfit);
  client.setProfile(o ? { name: you.name, outfit: o } : { name: you.name });
  const lo = you.loadout?.style ? validLoadout({ style: you.loadout.style, zone: you.loadout.zone || null }) : null;
  if (lo?.style && lo.zone) client.setLoadout({ style: lo.style, zone: lo.zone });
}
const phoneStyles = () => listStyles().map((s) => ({ id: s.id, name: s.name, title: s.title, rarity: s.rarity, palette: s.palette, blurb: s.blurb || s.desc, moves: s.moves || [], awakening: s.awakening?.name, zones: (s.zones || []).map((z) => (typeof z === 'string' ? { id: z } : z)) }));
function installPhone() {
  loadYou();
  if (!chat) chat = createChat({ client, gfx: { text: gText, tw: gTw, rect: gRect, clean: gClean, C: GC, TXT: GTXT } });
  window.animeNet && (window.animeNet.chat = chat);
  phone = createPhone({
    client,
    profile: {
      get name() { return you.name; },
      get outfit() { return you.outfit; },
      saveOutfit(o) { const c = saveMyOutfit(o); you.saved = o ? c : null; you.outfit = you.saved || defaultOutfit(bodySeedOf(you.name)); return o ? c : null; },
      saveName(n) { const c = saveMyName(n); if (c) { you.name = c; if (!you.saved) you.outfit = defaultOutfit(bodySeedOf(c)); } return c; },
    },
    styles: phoneStyles,
    zones: () => { try { return zonesFor(null).map((z) => ({ id: z.id, name: z.name, blurb: z.blurb, style: z.style })); } catch { return null; } },
    stages: () => STAGE_IDS.map((id) => ({ id, name: STAGE_NAMES[id] || id })),
    gameCanvas: out,
    // the Closet's zoom: where you are on the canvas (game pixels, the middle of you)
    closetAnchor: () => { const p = me(); if (!p) return null; const P = ballScreen({ x: p.pos.x, y: p.pos.y, z: 3.2 }); return { x: P.x - cam.x, y: P.y - cam.y, W, H }; },
    sound: (n, v) => { if (!mute()) sfxAt(n, null, null, v); },
    servers: servers.list.length > 1 ? serversFacade : null,
  });
  window.animeNet.phone = phone;
}
// the room's phases and its host, as lines in the feed (the phone keeps its own notes) and the banners' clocks
function worldEvents() {
  const say = (s, kind = 'info') => { if (worldMode() && client.world.kind === 'world') ui.notify(s, kind); };
  client.on('phase', ({ phase, prev, stage, inMs }) => {
    if (phase === 'starting') startsAt = performance.now() + (inMs || 3000);
    if (!prev) return;
    if (phase !== prev) {
      if (phase === 'starting') say('MATCH STARTING', 'you');
      else if (phase === 'match') say('MATCH ON - GOOD LUCK', 'you');
      else if (phase === 'results') say('FINAL WHISTLE', 'info');
      else if (phase === 'lobby' && prev === 'starting') say('MATCH CALLED OFF', 'warn');
      else if (phase === 'lobby') say('BACK TO THE LOBBY', 'info');
    } else if (stage) say(`MAP: ${STAGE_NAMES[stage] || stage}`, 'info');
  });
  client.on('host', ({ isHost, host, name }) => {
    if (!host) return;
    const m = (client.world.members || []).find((x) => (x.id ?? x.session) === host);
    say(isHost ? 'YOU ARE THE HOST' : `${name || m?.name || 'SOMEONE'} IS THE HOST`, isHost ? 'you' : 'info');
  });
}

(async () => {
  const [, loaded, R] = await Promise.all([loadRoomAssets(), loadStyles((e, w) => report(e, w)), import('./stage/render.js')]);
  mods = loaded; StageR = R;
  // ONE server endpoint: the configured Worker (config.js SERVER, set on the hosted-online build) or, when that is
  // empty, the origin this page was served from. The build tries it once (/__build) and falls back to a local room if
  // it is not there. "Offline by design" = an inlined build (the fetch shim's marker) with NO server configured, i.e.
  // the portable/offline file: it is meant to be offline, so it shows no "PLAYING OFFLINE" note. Every other build
  // (hosted-online, the Worker-served page) is an online build that reports the fallback neutrally.
  const base = SERVER || '';
  const offlineByDesign = !!window.__ANIME_PORTABLE__ && !base;
  const info = Q.get('offline') === '1' || Q.get('replay') ? null : (await pickServer(base))?.info || null;
  if (Q.get('replay')) await startReplay(Q.get('replay'));
  else if (!info) {
    // no game server reachable: a local room, you on seat 0 and the AI everywhere else
    client = null;
    startLocal();
    if (!offlineByDesign && Q.get('offline') !== '1') offlineNote();   // online build, server unreachable: say we are offline
    // ... and offer a game with someone nearby (peer to peer; never in the offline-by-design file; ?nearby=1 on any page)
    if ((!offlineByDesign && Q.get('offline') !== '1') || Q.get('nearby') === '1') nearbyOffered = true;
    if (Q.get('players') === '1' && !offlineByDesign) pservers.open();
  } else {
    const url = wsUrlOf(servers.current, location);
    client = createClient({
      url, createRoom, inputPolicy, WebSocket: window.WebSocket, now: () => performance.now(), storage, name: playerName(), build: info.build,
      fetchBuild: async () => (await fetchBuild(servers.current?.url ?? base))?.build ?? info.build,
    });
    // down for a while (never came up: 6 s; dropped mid-game: 12 s) with another server on the list: go there
    if (servers.ranked.length > 1) {
      let downSince = 0, welcomed = false;
      client.on('welcome', () => { welcomed = true; });
      setInterval(() => {
        if (!client || client.state.phase !== 'connecting') { downSince = 0; return; }
        if (!downSince) { downSince = performance.now(); return; }
        if (performance.now() - downSince < (welcomed ? 12000 : 6000)) return;
        downSince = 0; nextServer();
      }, 1000);
    }
    const legacy = Q.get('browser') === '1' || Q.get('quick') === '1';
    ui = installNetUI(lobbyAnime, { client, hooks: {
      styles: () => listStyles().map((s) => ({ id: s.id, name: s.name, palette: s.palette })),
      seatOf: (a) => seatOfAthlete(a),
      reload: () => location.reload(),
      world: () => worldMode(),
    } });
    if (!legacy) installPhone();
    gate = createInputGate({ enc, phone, ui });
    // the server runs another build (it was restarted on new code): RELOAD NEEDED, and the page reloads itself a
    // moment later - at most twice a minute, so a server that keeps answering a different build can't loop it
    client.on('reload', () => {
      ui.needReload?.();
      attaching = null; detach();
      let n = 0, at = 0;
      try { [n, at] = (sessionStorage.getItem('anime.autoReload') || '0,0').split(',').map(Number); } catch { /* (no storage) */ }
      if (Date.now() - at > 60000) n = 0;
      if (n >= 2) return;
      try { sessionStorage.setItem('anime.autoReload', `${n + 1},${Date.now()}`); } catch { /* (no storage) */ }
      setTimeout(() => location.reload(), 1500);
    });
    client.on('joined', () => { if (G && G.room !== client.replica) { attaching = null; detach(); } });
    client.on('left', () => { attaching = null; detach(); if (legacy && ui.screen === 'none') ui.open('browser'); });
    client.on('error', (e) => report(e, 'net'));
    let opened = false;
    // the world (default): into a plaza on every fresh welcome (a resumed session is put back where it was); your name,
    // clothes and loadout go with you. Legacy (?browser=1, ?quick=1): the old server browser / quick join, as before
    client.on('welcome', (w) => {
      if (legacy) return; sendProfile();
      const goRoom = !w?.resumed && Q.get('room');      // the Servers app's "go" into a room on this server (once)
      if (goRoom && !servers.roomTried) { servers.roomTried = true; client.joinRoom(goRoom); }
      else if (!w?.resumed || !client.state.room) client.enterWorld();
      // the forest floor takes ~3.5 s to paint the first time: do it in idle time now, not when a host picks the forest
      warmStage('forest', { delayMs: 3000 });
    });
    client.on('state', () => { if (legacy && !opened && client.state.phase === 'lobby' && !client.state.room) { opened = true; if (Q.get('quick') === '1') client.join('*', { seat: 'auto' }); else ui.open('browser'); } });
    worldEvents();
    // first-run: if the very first connection never comes up, fall back to offline quietly - no error dialog (s.4.11)
    client.connect().catch(() => fallbackOffline());
  }
  requestAnimationFrame(frame);
})().catch((e) => report(e, 'start'));
