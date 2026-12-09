// The anime game (anime-01): its own page (anime.html), its own loop, its own court - the street game's engine
// underneath it, untouched. The street game (index.html, src/main.js) never loads anything from src/anime.
//
// What it shares: the body (rig.js), the ball and the rim (hoop.js), dribbles, shots and the one release error,
// dunks, contact, the 1v1 rules and AI (game/, ai/), particles and effects. What's its own: the arena (arena.js:
// a standard court, hardwood wall to wall, given to the engine through two switches the street game never flips -
// collide.js setColliders and hoop.js setBallSurface), the kits (kits.js), the screens (hud.js), this loop.
//
// A game: pick your kit (the title screen), and a rival with a kit of their own walks on. First to 11, ones and
// twos, loser's ball. Enter runs it back; Esc goes back to the kits. (The street game's "no conjured opponents"
// is a street law: this is a match game, you came here to play one.)
import { PPF, HOOPS, SUN } from '../config.js';
import { Hoop, drawFreeBall, drawFreeBallShadow, freeBallGroundMark, ballScreen, setBallSurface } from '../hoop.js';
import { setColliders } from '../collide.js';
import { Player, Ball } from '../rig.js';
import { Dribble } from '../dribble/brain.js';
import { ShotController } from '../shoot/controller.js';
import { World } from '../game/world.js';
import { wireAthlete } from '../game/wire.js';
import { bodyContact } from '../contact/body.js';
import { handContact } from '../contact/hands.js';
import { Match } from '../game/match.js';
import { AIBrain } from '../ai/brain.js';
import { HumanController } from '../control/human.js';
import { MOVE_KEYS } from '../moves.js';
import { drawPlayers, drawPlayerShadow, drawPlayerMarker, recordGhosts, drawBallSprite } from '../draw-player.js';
import { loadProfiles, PROFILES, profileClone } from '../athlete/profiles.js';
import { fatigueReset } from '../athlete/fatigue.js';
import { lookFor } from '../looks.js';
import { BASE_LOOK } from '../stats.js';
import { footstep, bounceDust, sparks, emit, updateParticles, drawParticles } from '../particles.js';
import { ring, skid, addShake, shake, speedLines, updateVfx, drawGroundVfx, drawAirVfx } from '../vfx.js';
import { initAudio, sfx as sfxAt } from '../audio.js';
import { cineStep, cineImpact, cineTrack, cineFocus, drawCine } from '../dunk/cine.js';
import { dunkFx, rimFx } from '../dunk/fx.js';
import { setSpaceAthletes } from '../dribble/space.js';
import { defenseFx, updateDefenseFx, drawDefenseFx } from '../render/defense-fx.js';
import { mixHex } from '../ui/pixkit.js';
import { ARENA, ARENA_COLLIDERS, arenaSurface, buildArenaGround } from './arena.js';
import { KITS, KIT, applyKit, clearKit } from './kits.js';
import { createStylesLayer, listStyles, getStyle, installVisibilityDraw } from './core/index.js';
import { loadStyles } from './styles/index.js';
import { createBar } from './ui/bar.js';
import { installDevPanel } from './dev/panel.js';
import { install as installFx } from './fx/index.js';
import { DEVFX } from './fx/quality.js';
import { createStylesAI } from './ai/index.js';
import { createAnimeHud } from './hud.js';
import { simFrame } from './sim.js';
import { attachAnim } from './anim/index.js';
import { installLive } from './live/index.js';
import { installBuzzer } from './anim/buzzer.js';
import { startTeamGame, stopModes, sweepWorld, TEAM_COLS } from './modes/team.js';
import { createPlay } from './play/index.js';
import { createPlayAI } from './ai/play/brain.js';
import { install as installPlayView } from './play/view/index.js';
import { validLoadout, zonesFor } from './core/style.js';
import { loadProfile, saveLoadout, bodySeedOf } from './profile/index.js';
import { dressAthlete, setJersey, bodyLook, usualOutfit } from './profile/look.js';

// ---------------------------------------------------------------- the engine, pointed at the arena
setColliders(ARENA_COLLIDERS);
setBallSurface(arenaSurface);
// (the arena's lights are overhead: short shadows, a touch down-right; the park's sun never moves here)
SUN.x = 0.14; SUN.y = 0.22;

// ---------------------------------------------------------------- the view (the street game's: whole pixels, ~270 tall)
const out = document.getElementById('game');
const ctx = out.getContext('2d'), mk = () => document.createElement('canvas');
const shadowCv = mk(), sctx = shadowCv.getContext('2d'), lightCv = mk(), lctx = lightCv.getContext('2d');
let W = 480, H = 270;
// (q14) the overscan of a cinematic's pull-out (live/index.js): the canvas renders k times more of the world at the same
// size on screen, and the live lens shows the gameplay framing of it until the script pulls out. 1 = off (always, at
// rest). W0 x H0 is the gameplay size; the extra is even on each axis and the camera is moved by half of it, so the
// gameplay framing stays on exactly the same world pixels.
const view = { k: 1, W0: 480, H0: 270 };
function resize() {
  const dpr = window.devicePixelRatio || 1, scale = Math.max(1, Math.round((innerHeight * dpr) / 270)) / dpr;
  const W0 = Math.max(160, Math.min(1600, Math.ceil(innerWidth / scale))), H0 = Math.max(90, Math.min(900, Math.ceil(innerHeight / scale)));
  const k = view.want > 1 ? Math.max(1, Math.min(view.want, 1600 / W0, 900 / H0)) : 1;
  W = k > 1 ? W0 + 2 * Math.ceil((Math.ceil(W0 * k) - W0) / 2) : W0; H = k > 1 ? H0 + 2 * Math.ceil((Math.ceil(H0 * k) - H0) / 2) : H0;
  view.k = k; view.W0 = W0; view.H0 = H0;
  for (const c of [out, shadowCv, lightCv]) { c.width = W; c.height = H; }
  for (const c of [ctx, sctx, lctx]) c.imageSmoothingEnabled = false;
  out.style.width = `${(W * scale) / k}px`; out.style.height = `${(H * scale) / k}px`;
}
addEventListener('resize', resize); resize();
// view.overscan(k): k >= 1 (1 = off); returns the factor in force. The camera keeps its framing (see above).
view.overscan = (k = 1) => {
  const want = k > 1.001 ? k : 1;
  if (want === (view.want || 1)) return view.k;
  const W1 = W, H1 = H; view.want = want; resize();
  cam.fx -= (W - W1) / 2; cam.fy -= (H - H1) / 2; cam.x = Math.round(cam.fx) + shake.x; cam.y = Math.round(cam.fy) + shake.y;   // (only called once the page runs)
  return view.k;
};

// ---------------------------------------------------------------- sound: heard from the camera
// (audio.js hears from a listener only the street game moves - here it stays at 0,0, 90+ ft from the court and
// every sound would be dropped: so positions go in relative to the middle of the view)
const ear = { x: 0, y: 0 };
const sfx = (k, x, y, ...r) => (DEVFX.sound === false ? undefined : sfxAt(k, x == null ? x : x - ear.x, y == null ? y : y - ear.y, ...r));   // (DEVFX: the dev panel's sound switch)

// ---------------------------------------------------------------- the world
const ground = buildArenaGround();
const hoops = HOOPS.map((h) => new Hoop(h));
const balls = [];
const world = new World({ hoops, balls });
world.stages.push(bodyContact, handContact);
const crowd = { hype: 0, streak: 0, misses: 0 };          // (the dunk picker reads it: nobody here yet - a later stage)
const env = { people: [], crowd, athletes: world.athletes, world };
setSpaceAthletes(world.athletes);
const fxWorld = { sfx, surfaceAt: arenaSurface, bounceDust, ring, sparks, addShake, emit };
const dunkEvents = dunkFx(fxWorld);
world.fx.ball = {
  ground: (b, v, s) => { sfx('bounce', b.x, b.y, Math.min(1, v / 14), s); bounceDust(b.x, b.y, s, Math.min(1, v / 12)); },
  rim: (b, v) => { if (v > 3.5) sfx('clang', b.x, b.y, Math.min(1.2, 0.25 + v * 0.09)); else sfx('rimSoft', b.x, b.y, Math.min(1, 0.3 + v * 0.2)); if (v > 7) sparks(b.x, b.y, b.z, 3); },
  board: (b, h, v = 6) => sfx('board', b.x, b.y, Math.min(1.3, 0.25 + v * 0.08)),
  wall: (b, v) => sfx('bounce', b.x, b.y, Math.min(1, v / 12), 'wood'),
  net: (b) => sfx('swish', b.x, b.y, Math.min(1.2, (b.rimHits ? 0.45 : 0.8) + Math.abs(b.vz) * 0.02)),
};
world.fx.judged = () => {};
const onCatch = (p, b) => sfx('bounce', b.x, b.y, 0.5, 'court');

// every athlete's sounds and effects (the street game's, on hardwood)
function hookFx(a) {
  a.onImpact = (p, v, trip) => { sfx('bump', p.pos.x, p.pos.y, Math.min(1.5, v / 10)); if (trip) sfx('grunt', p.pos.x, p.pos.y); addShake(Math.min(3, v * 0.12)); };
  a.onFall = (p) => sfx('grunt', p.pos.x, p.pos.y);
  a.onHitGround = (p) => { sfx('bump', p.pos.x, p.pos.y, 1.2); bounceDust(p.pos.x, p.pos.y, 'court', 1.6); ring(p.pos.x, p.pos.y, 0.6, 2.6, 0.4, '#ffffff', 0.5); addShake(2.5); };
  a.onDunk = (p, kind, e) => { dunkEvents(p, kind, e); if (kind === 'slam') cineImpact(e, e.hoop, p); };
  a.onGather = (p) => { if (p.ball) sfx('catch', p.ball.x, p.ball.y, Math.min(1.2, 0.6 + Math.hypot(p.vel.x, p.vel.y) * 0.03)); };
  a.onBounce = (p) => { const b = p.ball; sfx('bounce', b.x, b.y, 1, 'court'); ring(b.x, b.y, 0.2, 0.9, 0.22, '#ffffff', 0.35); };
  let lastDir = 0;
  a.onStep = (ft, spd, kind) => {
    if (layer.visibility.view(a) < 0.01) return;   // (directive 08: a hidden player's steps make no dust and no sound for you)
    footstep(ft.x, ft.y, 'court', spd);
    sfx('step', ft.x, ft.y, kind === 'sprint' || kind === 'chop' ? 1.4 : 1, 'court');
    const dirNow = Math.atan2(a.vel.y, a.vel.x), cut = Math.abs(Math.atan2(Math.sin(dirNow - lastDir), Math.cos(dirNow - lastDir))) > 0.7;
    if (spd > 5 && (a.move || cut || kind === 'chop')) sfx('squeak', ft.x, ft.y, 1);
    if (kind === 'chop' || (cut && spd > 8) || (a.move && spd > 6)) skid(ft.x, ft.y, ft.yaw, 0.5 + spd * 0.04);
    lastDir = dirNow;
  };
  a.onTakeoff = (p) => { ring(p.pos.x, p.pos.y, 0.4, 1.8, 0.3, '#ffffff', 0.45); sfx('step', p.pos.x, p.pos.y, 1.5, 'court'); };
  a.onLand = (p, impact = 12) => { const k = Math.min(1.5, impact / 14); sfx('bounce', p.pos.x, p.pos.y, 0.8 * k, 'court'); ring(p.pos.x, p.pos.y, 0.5, 1.2 + k * 1.6, 0.35, '#ffffff', 0.5); if (impact > 15) addShake((impact - 15) * 0.25); };
}

// ---------------------------------------------------------------- the players
const RIVALS = ['Riku', 'Kaito', 'Sora', 'Ren', 'Jin', 'Haru', 'Nao', 'Yuki'];
const seedOf = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 11);
// a uniform in the kit's colours, on a body of their own (the AI rivals: directive 11 keeps their kit uniforms)
function uniform(kit, who, number) {
  const body = lookFor({ seed: seedOf(who), identity: { age: 21, sex: 'm' } }, 'player', false) || {};
  const look = { ...BASE_LOOK, ...body, mannequin: false, jersey: kit.col, trim: '#ffffff', shorts: mixHex(kit.col, '#000000', 0.45), socks: '#f2f0f6', shoes: '#1a1824', shoeAccent: kit.col, number };
  delete look.wear; delete look.outfit;
  return look;
}
let humanInput = null;
const human = new HumanController(() => humanInput);
// ?play=1: the play layer reads your action keys itself (play/input.js); the engine only gets your movement, so the
// street controller's check-ups, shot hold and K assist never run under Basketball: Zero rules
const playHuman = { info: { role: '-', state: 'human' }, read() {
  const r = humanInput || { dir: { x: 0, y: 0 } };
  return { dir: r.dir, sprint: !!r.sprint, walk: false, faceAt: null, lookAt: null, moves: [], arrows: [], shootHeld: false, pass: 0 };
} };
let player = null, match = null, teamGame = null, playMatch = null, games = 0, yourKit = null, yourZone = null, anim = null;
// your profile (directive 11, profile/index.js): your name, your Closet outfit ('court.fit', the street game's), and the
// loadout - the Style ('anime.kit') and the Zone ('anime.zone') kept apart, so a new Style never resets your Zone
const profile = loadProfile();
yourKit = profile.loadout.style; yourZone = profile.loadout.zone;

// ---------------------------------------------------------------- picks: the Styles (core/), or the anime-01 kits until any Style is loaded
// the game being played now: the play layer's match (?play=1), a 2v2/3v3 team game, or the 1v1
const cur = () => playMatch || teamGame || match;
const pickIds = () => { const s = listStyles(); return s.length ? s.map((x) => x.id) : KITS.map((k) => k.id); };
const badge = (id) => { const s = getStyle(id); if (s) return { id, name: s.name, col: s.palette?.main || '#9aa0c8' }; const k = KIT[id]; return k ? { id, name: k.name, col: k.col } : null; };
// put a pick on an athlete: a Style through the layer (its passive, slots, meters), a kit through its modifier
function wear(p, id, zone = null) {
  if (!p) return;
  if (layer.styleOf(p)) layer.unequip(p);
  clearKit(p);
  // (directive 11: any Zone with any Style; none asked or one not available -> the Style's recommended one)
  if (getStyle(id)) layer.equip(p, id, { zone: validLoadout({ style: id, zone }).zone });
  else if (KIT[id]) applyKit(p, id);
  p.pick = badge(id);
}

function newYou() {
  if (player) world.remove(player);
  const h = hoops[0], x = h.x + h.dir * 25, y = h.y + 6;
  player = new Player({ name: 'You', x, y, facing: Math.atan2(h.y - y, h.x - x), ball: new Ball(x, y), seed: 11 });
  player.isPlayer = true;
  player.db = new Dribble(player);
  player.sc = new ShotController(player, hoops);
  player.sc.env = env;
  wireAthlete(world, player, { surfaceAt: arenaSurface });
  world.add(player, new URLSearchParams(location.search).get('play') === '1' ? playHuman : human);
  hookFx(player);
  const prof = PROFILES.byId[PROFILES.playId] || PROFILES.byId[PROFILES.defaultId];
  if (prof) player.setProfile(profileClone(prof));
  wear(player, yourKit, yourZone);
  dressYou();
  window.player = player;
}
// directive 11: you wear your own clothes - the Closet's outfit, or (never opened) the street game's usual hooper fit -
// on the body your name gives you. No jersey in a 1v1 (the ring under you tells you apart); the team modes put the team
// jersey over it as a layer (modes/team.js teamLook; startPlay below), and your outfit underneath never changes.
function dressYou(jersey = null) {
  if (!player) return;
  const seed = bodySeedOf(profile.name);
  const outfit = profile.outfit || usualOutfit(bodyLook(seed), player.ath?.profile || {}, { map: 'beach' });
  dressAthlete(player, { outfit, bodySeed: seed, jersey });
}

function startGame() {
  anim?.newGame();
  if (teamGame) { teamGame.stop(); teamGame = null; }
  if (playMatch) { playMatch.stop(); playMatch = null; }
  stopModes(world); match = null;
  for (const b of [...balls]) balls.splice(balls.indexOf(b), 1);
  layer.reset({ seed: 23 + games });              // (nothing of the last game's statuses, meters, runs)
  newYou();
  sweepWorld(world);                          // (the replaced you's frameInputs entry)
  // the rival: a kit that isn't yours, a name, the reference body (the kit makes the difference for now)
  const others = pickIds().filter((id) => id !== yourKit), rid = others[(games * 7 + 3) % others.length], name = RIVALS[games % RIVALS.length];
  games++;
  match = new Match(world, { human: player, hoop: hoops[0], hoops, env, hooks: { fx: hookFx } });
  const prof = PROFILES.byId[PROFILES.defaultId];
  match.start({ profile: prof ? profileClone(prof) : undefined, brain: new AIBrain(), seed: 23 + games, name, look: uniform(badge(rid), name, 7 + games) });
  Object.assign(match.rules, { makeItTakeIt: false, check: true, oob: 'strict', fouls: 'record', footwork: 'blatant', to: 11 });
  wear(match.opponent, rid);
  for (const a of world.athletes) fatigueReset(a);
  window.match = match;
}
// 2v2 / 3v3 (modes/team.js): you and AI teammates against a team, half court, to 11 by ones and twos
function startTeam(size) {
  anim?.newGame();
  if (match) { match.stop(); match = null; }
  if (teamGame) { teamGame.stop(); teamGame = null; }
  if (playMatch) { playMatch.stop(); playMatch = null; }
  layer.reset({ seed: 500 + games });
  newYou();
  // everyone wears a Style: yours, then the others in turn (a different deal each game)
  const ids = pickIds(), n = ids.length, g = games, deal = (k) => ids[(g * 3 + k) % n];
  const styles = { home: [null, deal(1), deal(2)], away: [deal(3), deal(0), deal(1)] };
  teamGame = startTeamGame({ world, balls, hoops, env, hooks, humanController: human, surfaceAt: arenaSurface, hookFx,
    profiles: PROFILES, applyStyle: (a, id) => wear(a, id, a === player ? yourZone : null) },
  { size, to: 11, seed: 500 + games++, you: player, youStyle: yourKit, styles });
  for (const a of world.athletes) fatigueReset(a);
  window.match = teamGame;
}
// ?play=1 (directive 07): every mode is the play layer's AnimeMatch - 1v1 half court, 2v2 / 3v3 / 5v5 full court, a
// 7:20 clock, invisible walls, the scored-on team restarts (play/match.js). Everyone wears a Style.
const PLAY_SIZE = { '1v1': 1, '2v2': 2, '3v3': 3, '5v5': 5 };
function startPlay(mode) {
  anim?.newGame();
  if (match) { match.stop(); match = null; }
  if (teamGame) { teamGame.stop(); teamGame = null; }
  if (playMatch) { playMatch.stop(); playMatch = null; }
  layer.reset({ seed: 500 + games });
  newYou();
  const size = PLAY_SIZE[mode] || 1, ids = pickIds(), n = ids.length, g = games, deal = (k) => ids[(g * 3 + k) % n];
  const styles = { home: Array.from({ length: size }, (_, k) => (k ? deal(k) : null)), away: Array.from({ length: size }, (_, k) => deal(k + size)) };
  // (directive 11: your own clothes stay on - uniform: false; a team mode puts the team jersey over them as a layer)
  playMatch = playLayer.match.start({ mode, you: player, seed: 500 + games++, styles, env, hoops, surfaceAt: arenaSurface, profiles: PROFILES, fx: hookFx,
    brainFor: playBrainFor || undefined, uniform: false });
  if (size > 1) setJersey(player, { col: playLayer.teams?.colors?.()?.[0] || TEAM_COLS[0], trim: '#ffffff', number: player.playTeam?.number ?? 1 });
  for (const a of world.athletes) fatigueReset(a);
  window.match = playMatch;
}
// the AI brain for the play layer's spawned players (A9's Basketball: Zero brain, once it is wired; else the default)
let playBrainFor = null;
// the mode the pick screen chose
const play = () => (PLAY_ON ? startPlay(pickChoice.mode) : pickChoice.mode === '2v2' ? startTeam(2) : pickChoice.mode === '3v3' ? startTeam(3) : startGame());

// ---------------------------------------------------------------- the screens
// (until the Styles are in, the pick shows the anime-01 kits in the Style cards' shape)
const styleCards = () => {
  const S = listStyles();
  if (!S.length) return KITS.map((k) => ({ id: k.id, name: k.name, title: k.role, palette: { main: k.col }, blurb: k.blurb, moves: [], zones: [] }));
  // (directive 11: zones = the Style's recommended Zones (a hint on its card); allZones = every Zone it may wear,
  // recommended first - Z cycles through these)
  return S.map((s) => ({ id: s.id, name: s.name, title: s.title, rarity: s.rarity, palette: s.palette, blurb: s.blurb, moves: s.moves || [],
    awakening: s.awakening?.name, zones: zonesFor(s.id).filter((z) => z.recommended), allZones: zonesFor(s.id) }));
};
let pickChoice = { mode: '1v1', zone: null };
const hud = createAnimeHud({
  styles: styleCards,
  onPick: (c) => {
    if (!badge(c.style)) return;
    yourKit = c.style; yourZone = c.zone || null; pickChoice = c;
    profile.loadout = { style: yourKit, zone: yourZone };
    saveLoadout(profile.loadout);
    hud.closePick(); play();
  },
});

// ---------------------------------------------------------------- extension points (anime-02)
// The Styles layer, its effects, poses, cinematics and the labs plug in here (never by editing this loop):
//   inputs(world, sdt)     after the controllers are read, before the substeps (world.frameInputs)
//   substep(h, i)          after each world substep (sim seconds; never called while frozen)
//   events(list)           once a frame with world.events, before they are cleared
//   frame(dt, sdt)         once a frame after the sim (dt real seconds, sdt sim seconds: 0 while frozen)
//   freeze(dt) -> 0..1     a sim-speed factor (cinematics, hit-stop); the smallest wins
//   camera(f, dt) -> f     move the camera focus {x, y} (feet)
//   draw.ground|air (ctx, cam, view)       world layers, ctx in camera transform
//   draw.under|over (ctx, rigs, cam)       around each depth-sorted group of players, ctx in screen transform
//   draw.screen (ctx, W, H)                screen space, after the world (impact frames, titles, letterbox)
//   post(ctx, W, H)                        last: whole-frame effects (the punch-in crop)
const hooks = { inputs: [], substep: [], events: [], frame: [], freeze: [], camera: [], draw: { ground: [], under: [], over: [], air: [], screen: [] }, post: [] };
const run = (list, ...a) => { for (const f of list) f(...a); };
// the simulation's state, shared with sim.js (and the same shape the headless tests build)
const S = { world, balls, hooks, onCatch, get match() { return cur(); } };

// ---------------------------------------------------------------- the Styles layer (core/): abilities, statuses, meters, for everyone
const layer = createStylesLayer({ world, balls, hooks, getMatch: () => cur(), seed: 1 });
// (no ability starts while a cinematic plays or a timeline's hold freezes the game; the ability keys' presses reach the
// layer meanwhile - anim/cine.js - and each is answered: core/layer.js pausedPress)
layer.paused = () => !!anim?.cinePlaying() || !!anim?.director?.holding?.();
// (request 14 F-F: a press in the cinematic's last moment waits in the press buffer and fires when it ends)
layer.pausedLeft = () => {
  const c = anim?.cinePlaying(), h = anim?.director?.holding?.() ? anim.director.holdLeft?.() ?? Infinity : 0;
  return Math.max(c ? Math.max(0, (c.dur ?? 0) - (c.t ?? 0)) : 0, h);
};
S.layer = layer;
// the Styles AI (ai/): AI players use the same layer.activate as your keys, with reaction delays, and defend against Styles
const stylesAI = createStylesAI({ layer, world, getMatch: () => cur(), isHuman: (p) => p === player, seed: 1, difficulty: 'normal', hooks });
// the play layer (play/, directive 07: Basketball: Zero's universal basketball): only with anime.html?play=1. Off, the
// page is exactly what it was: nothing below is created and no listener is added.
const PLAY_ON = new URLSearchParams(location.search).get('play') === '1';
const playLayer = PLAY_ON ? createPlay({ world, layer, hooks, getMatch: () => cur() }) : null;
// the Basketball: Zero AI (ai/play): every AI athlete plays through the same play actions as your keys
const playAI = playLayer ? createPlayAI(playLayer, { difficulty: 'normal', styles: stylesAI, seed: 7 }) : null;
if (playAI) playBrainFor = (a, info) => playAI.brainFor(a, info);
if (playLayer) {
  // your raw keys and mouse for play.input (its own listeners; the street-game input above is untouched)
  const raw = { down: new Set(), pressed: [], released: [], mouse: null };
  addEventListener('keydown', (e) => { if (e.repeat || hud.picking) return; raw.down.add(e.code); raw.pressed.push(e.code); });
  addEventListener('keyup', (e) => { if (raw.down.delete(e.code)) raw.released.push(e.code); });
  addEventListener('blur', () => { for (const c of raw.down) raw.released.push(c); raw.down.clear(); });
  out.addEventListener('mousemove', (e) => {
    const r = out.getBoundingClientRect(), k = W / (r.width || W);
    raw.mouse = { x: ((e.clientX - r.left) * k + cam.x) / PPF, y: ((e.clientY - r.top) * k + cam.y) / PPF, t: world.time };
  });
  const source = () => ({ down: raw.down, pressed: raw.pressed.splice(0), released: raw.released.splice(0), mouse: raw.mouse });
  // you are re-made every game: point play.input at the current you (before the play layer's own inputs hook)
  hooks.inputs.unshift(() => { if (player && !playLayer.input.isHuman(player)) playLayer.input.setHuman(player, source); });
}

// ---------------------------------------------------------------- input (the street game's keys)
const keys = new Set(), pressed = [], arrowTaps = new Set();
// the Styles' keys (Basketball: Zero's layout): edge presses, read once a frame by the Styles layer (anime.takePresses)
const ABILITY_KEYS = { KeyC: 'a1', KeyV: 'a2', KeyB: 'a3', KeyT: 'zone', KeyG: 'awaken' }, abilityPresses = [], passPresses = [];
let holdToggle = false;
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  initAudio();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (hud.picking) { hud.pickKey(e.code); return; }
  if (e.code === 'Escape') { dev?.close(); hud.openPick(yourKit, { mode: pickChoice.mode, zone: yourZone }); return; }
  if (e.code === 'Equal') { dev?.toggle(); return; }
  if (e.code === 'Enter' && (playMatch ? playMatch.state === 'results' : teamGame ? teamGame.isOver : match?.phase === 'over')) { play(); return; }
  keys.add(e.code);
  if (MOVE_KEYS[e.code]) pressed.push(MOVE_KEYS[e.code]);
  if (e.code.startsWith('Arrow')) arrowTaps.add(e.code);
  if (e.code === 'KeyN') holdToggle = !holdToggle;
  if (ABILITY_KEYS[e.code]) abilityPresses.push(ABILITY_KEYS[e.code]);
  if (e.code === 'KeyE') passPresses.push(1);                     // (team modes: pass)
  // (a digit: the running ability's own pick - THIEF's Move Viewer / Pillage target, directive 10; Copycat's 100% COPY
  // menu takes its digits first, in its capture listener)
  { const dg = /^(Digit|Numpad)([0-9])$/.exec(e.code); if (dg && player && layer.pick) layer.pick(player, +dg[2]); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function readInput() {
  let x = 0, y = 0;
  if (keys.has('KeyA')) x -= 1; if (keys.has('KeyD')) x += 1; if (keys.has('KeyW')) y -= 1; if (keys.has('KeyS')) y += 1;
  const arrows = [...new Set([...['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].filter((k) => keys.has(k)), ...arrowTaps])];
  arrowTaps.clear();
  const l = Math.hypot(x, y) || 1, h = (playMatch ? playMatch.hoopOf(player) : teamGame ? teamGame.hoopOf(player) : match?.hoop) || hoops[0];
  const faceAt = keys.has('KeyQ') ? Math.atan2(h.y - player.pos.y, h.x - player.pos.x) : null;     // (Q: V is an ability here)
  return { dir: { x: x / l, y: y / l }, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'), walk: keys.has('ControlLeft') || keys.has('AltLeft'),
    protect: keys.has('KeyR'), hold: holdToggle, faceAt, lookAt: null, moves: pressed.splice(0), arrows, shootHeld: keys.has('KeyK'), chooseShot: true,
    pass: passPresses.splice(0).length, passHeld: keys.has('KeyE') };
}

// ---------------------------------------------------------------- camera (on you, leaning toward your rival and the rim)
const cam = { x: 0, y: 0, fx: 0, fy: 0 };
function updateCamera(dt, snap) {
  if (!player) return;
  const f = { x: player.pos.x + player.vel.x * 0.35, y: player.pos.y + player.vel.y * 0.35 };
  const opp = teamGame ? teamGame.opponent : match?.opponent, gh = (playMatch ? playMatch.hoopOf(player) : teamGame ? teamGame.hoop : match?.hoop) || hoops[0];
  if (opp) { f.x += (opp.pos.x - f.x) * 0.3 + (gh.x - f.x) * 0.08; f.y += (opp.pos.y - f.y) * 0.3 + (gh.y - f.y) * 0.08; }
  const holder = teamGame?.holder;                               // (a team game: lean a little to the ball too)
  if (holder && holder !== player && holder !== opp) { f.x += (holder.pos.x - f.x) * 0.15; f.y += (holder.pos.y - f.y) * 0.15; }
  const dunker = world.athletes.find((a) => a.move?.shot && a.move.plan?.family === 'dunk');
  // (DEVFX: the dev panel's camera switch - off, the view just follows the game: no dunk lean, no choreography)
  if (dunker && DEVFX.camera !== false) Object.assign(f, cineFocus(f, dunker, dunker.move.plan.hoop || gh, dt));
  if (DEVFX.camera !== false) for (const fn of hooks.camera) Object.assign(f, fn(f, dt) || f);
  const tx = f.x * PPF - W / 2, ty = f.y * PPF - H / 2 - 22, k = snap ? 1 : Math.min(1, dt * 4);
  cam.fx += (tx - cam.fx) * k; cam.fy += (ty - cam.fy) * k;
  // (kept over the arena: a little of the stands at the edges, never the empty world)
  const X0 = (ARENA.x0 - 14) * PPF, X1 = (ARENA.x1 + 14) * PPF - W, Y0 = (ARENA.y0 - 18) * PPF, Y1 = (ARENA.y1 + 10) * PPF - H;
  cam.fx = X1 > X0 ? Math.max(X0, Math.min(X1, cam.fx)) : (X0 + X1) / 2; cam.fy = Y1 > Y0 ? Math.max(Y0, Math.min(Y1, cam.fy)) : (Y0 + Y1) / 2;
  cam.x = Math.round(cam.fx) + shake.x; cam.y = Math.round(cam.fy) + shake.y;
  ear.x = (cam.fx + W / 2) / PPF; ear.y = (cam.fy + H / 2 + 22) / PPF;
}

// ---------------------------------------------------------------- render
const posed = (a) => { const J = a.J; return !!(J?.knee && J.sh && J.elbow && J.hand && J.chest && J.head && J.hipC); };
function render(t) {
  const view = { x0: cam.x / PPF, y0: cam.y / PPF, x1: (cam.x + W) / PPF, y1: (cam.y + H) / PPF };
  const toCam = (c) => c.setTransform(1, 0, 0, 1, -cam.x, -cam.y), toScreen = (c) => c.setTransform(1, 0, 0, 1, 0, 0);
  toScreen(lctx); lctx.clearRect(0, 0, W, H); toCam(lctx);
  toScreen(ctx); ctx.fillStyle = '#0e0c18'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(ground, -cam.x, -cam.y);
  toCam(ctx); if (DEVFX.particles !== false) drawParticles(ctx, lctx, true); drawGroundVfx(ctx, view);
  // shadows: the arena's lights are overhead, so they sit right under everyone
  toScreen(sctx); sctx.clearRect(0, 0, W, H); toCam(sctx);
  for (const h of hoops) h.drawShadow(sctx);
  for (const b of balls) drawFreeBallShadow(sctx, b);
  toScreen(sctx);
  // (directive 08 visibility: someone hidden from your team casts no shadow - core/visibility.js)
  for (const a of world.athletes) if (layer.visibility.view(a) > 0.01) drawPlayerShadow(sctx, anim?.rigFor(a) ?? a, cam, '#000');       // (a posed body casts its pose)
  toScreen(ctx); ctx.globalAlpha = 0.35; ctx.drawImage(shadowCv, 0, 0); ctx.globalAlpha = 1;
  if (hooks.draw.ground.length) { toCam(ctx); run(hooks.draw.ground, ctx, cam, view); toScreen(ctx); }
  // the kit's colour under each player (?play=1: the play view's team rings instead)
  for (const a of world.athletes) {
    if (!posed(a) || playView) continue;
    const team = teamGame ? teamGame.teamOf(a) : -1, col = team >= 0 ? TEAM_COLS[team] : a.pick?.col, va = layer.visibility.view(a);
    if (col && va > 0.01) drawPlayerMarker(ctx, a, cam, t, col, (a === player ? 1 : 0.75) * va);
  }
  // athletes, hoops and balls depth-sorted (at the rim, piece by piece: the street game's way)
  const nearHoop = (b, h) => Math.abs(b.x - h.x) < 2.5 && Math.abs(b.y - h.y) < 2.5 && b.z > 6;
  const rimOf = (a) => hoops.find((h) => Math.abs(a.pos.x - h.x) < 6.5 && Math.abs(a.pos.y - h.y) < 6.5) || null;
  const groups = [];
  for (const a of world.athletes) {
    if (!posed(a)) continue;
    const hp = rimOf(a);
    let g = groups.find((g) => (hp && g.hoop === hp) || (!hp && !g.hoop && g.rigs.some((r) => Math.hypot(r.pos.x - a.pos.x, r.pos.y - a.pos.y) < 3.5)));
    if (!g) groups.push(g = { hoop: hp, rigs: [] });
    g.rigs.push(a);
  }
  for (const g of groups) g.balls = g.hoop ? balls.filter((b) => Math.hypot(b.x - g.hoop.x, b.y - g.hoop.y) < 5 && b.z > 3) : [];
  const rimHoops = groups.filter((g) => g.hoop).map((g) => g.hoop), rimBalls = groups.flatMap((g) => g.balls);
  const items = [
    ...groups.map((g) => ({ y: Math.max(...g.rigs.map((r) => r.pos.y)), group: g })),
    ...balls.filter((b) => !rimBalls.includes(b) && !hoops.some((h) => !rimHoops.includes(h) && nearHoop(b, h))).map((b) => ({ y: b.y, draw: (c) => drawFreeBall(c, b) })),
  ].sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.group) {
      const g = it.group; let extra = null;
      if (g.hoop) {
        toCam(ctx); for (const b of g.balls) freeBallGroundMark(ctx, b); toScreen(ctx);
        extra = [...g.hoop.pieces(null), ...g.balls.map((b) => ({ d: g.hoop.ballDepth(b), f: (c) => drawBallSprite(c, b, ballScreen(b)) }))];
      }
      toScreen(ctx); run(hooks.draw.under, ctx, g.rigs, cam); toScreen(ctx);
      drawPlayers(ctx, g.rigs, cam, null, extra);
      toScreen(ctx); run(hooks.draw.over, ctx, g.rigs, cam); continue;
    }
    toCam(ctx); it.draw(ctx);
  }
  toCam(ctx);
  for (const h of hoops) if (!rimHoops.includes(h)) h.draw(ctx, (hh) => { for (const b of balls) if (nearHoop(b, hh)) drawFreeBall(ctx, b); });
  if (DEVFX.particles !== false) drawParticles(ctx, lctx, false); drawAirVfx(ctx); drawCine(ctx, lctx); drawDefenseFx(ctx);
  if (hooks.draw.air.length) { toCam(ctx); run(hooks.draw.air, ctx, cam, view); }
  // (a team game: who E passes to, while you have the ball)
  const rcv = teamGame?.human?.info?.receiver;
  if (rcv && player?.ball) {
    toCam(ctx); const P = ballScreen({ x: rcv.pos.x, y: rcv.pos.y, z: 8.6 }), x = Math.round(P.x), y = Math.round(P.y);
    ctx.fillStyle = '#fff4c8'; ctx.fillRect(x - 2, y - 3, 5, 1); ctx.fillRect(x - 1, y - 2, 3, 1); ctx.fillRect(x, y - 1, 1, 1);
  }
  toScreen(ctx);
  // the light buffer (spark glows, rim flashes, energy light) adds on top
  if (DEVFX.lighting !== false) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(lightCv, 0, 0); ctx.globalCompositeOperation = 'source-over'; }   // (DEVFX: lighting)
  run(hooks.draw.screen, ctx, W, H); toScreen(ctx);
  run(hooks.post, ctx, W, H); toScreen(ctx);
}

// ---------------------------------------------------------------- loop
let last = performance.now(), t = 0, frameNo = 0, uiDt = 1 / 60;
function frame(now) {
  try { step(now); } catch (e) { window.__reportError?.(e, 'frame'); last = now; }
  requestAnimationFrame(frame);
}
function step(now) {
  const dt = frameNo++ === 0 ? 1 / 60 : Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now; uiDt = dt;
  if (!player) { render(t); return; }
  let slow = 1; for (const f of hooks.freeze) slow = Math.min(slow, f(dt) ?? 1);
  const sdt = hud.picking ? 0 : dt * cineStep(dt, cur()?.players || world.athletes) * slow;
  t += sdt;
  humanInput = hud.picking ? { dir: { x: 0, y: 0 }, moves: [], arrows: [] } : readInput();
  world.clock = t;
  simFrame(S, dt, sdt, (events) => {
    for (const hp of hoops) rimFx(hp, fxWorld);
    defenseFx(events, { sfx, addShake, crowdEvent: () => {}, sparks });
  });
  cineTrack(world.athletes, sdt, () => {});
  updateVfx(sdt); updateDefenseFx(sdt, balls);
  for (const a of world.athletes) { if (layer.visibility.view(a) < 0.01) continue; recordGhosts(a, sdt); speedLines(a, sdt); }   // (hidden: no ghosts, no speed lines)
  updateParticles(sdt, t);
  updateCamera(dt, frameNo < 3);
  render(t);
  if (frameNo % 6 === 0) { hud.update(hudState()); document.body.classList.toggle('cine', !!anim?.cinePlaying()); }
}
function hudState() {
  if (playMatch) return {};                                        // (?play=1: the play view draws the scoreboard)
  if (teamGame) return teamGame.hudState();
  if (!match || !player) return {};
  const opp = match.opponent, over = match.phase === 'over';
  return {
    you: { name: 'you', col: player.pick?.col, label: player.pick?.name, score: match.score.human },
    them: opp ? { name: opp.name, col: opp.pick?.col, label: opp.pick?.name, score: match.score.ai } : null,
    to: match.rules.to, phase: over ? '' : (human.info.hint || ''),        // (the controller's own hint: 'K: check it up'...)
    over: over ? { won: match.winner() === 'human' } : null,
  };
}

// ---------------------------------------------------------------- start: the kits first
window.anime = {
  world, hoops, balls, hud, KITS, startGame, hooks, S, sfx, ctx, lctx, ear, layer, bar: null, ai: stylesAI,
  get match() { return cur(); }, get teamGame() { return teamGame; }, get playMatch() { return playMatch; }, startTeam, startPlay: (mode) => (playLayer ? (startPlay(mode), playMatch) : null), hookFx, get player() { return player; }, get cam() { return cam; }, get W() { return W; }, get H() { return H; },
  view,                                                   // (q14: the live cinematics' pull-out overscan)
  get t() { return t; }, takePresses: () => abilityPresses.splice(0), keys,
  setKit: (id) => { if (badge(id)) { yourKit = id; play(); } },
  // (dev) wear a pick now, without restarting the game: you (and your zone), the rival (null = nothing)
  setStyle: (id, { zone = null } = {}) => { if (!badge(id) || !player) return false; yourKit = id; yourZone = zone; wear(player, id, zone); return true; },
  // (directive 11) your profile, and putting the Zone on alone (the Style, its cooldowns and the Zone meter stay)
  profile, dressYou, setZone: (zone) => { if (!player) return { ok: false, reason: 'no player' }; const r = layer.setZone(player, zone || null); if (r.ok) { yourZone = r.zone; profile.loadout.zone = r.zone; saveLoadout({ zone: r.zone }); } return r; },
  setRivalStyle: (id) => { const q = cur()?.opponent; if (!q) return false; if (id && badge(id)) wear(q, id); else { if (layer.styleOf(q)) layer.unequip(q); clearKit(q); q.pick = null; } return true; },
  engine: { drawPlayers, drawPlayerShadow, drawFreeBall, ballScreen, PPF },
  // (dev, tests) run n whole frames of `dt` s right now, as the loop would: for a hidden page, where
  // requestAnimationFrame doesn't fire. Returns the frame time (ms per frame, mean) it measured.
  tick(n = 1, dt = 1 / 60) { const t0 = performance.now(); for (let i = 0; i < n; i++) step(last + dt * 1000); return (performance.now() - t0) / Math.max(1, n); },
};
// poses, reactions, cinematics, camera (anim/): always on
if (playLayer) window.anime.play = playLayer;           // (?play=1 only)
if (playAI) window.anime.playAI = playAI;
anim = attachAnim(window.anime);
window.anime.anim = anim;                               // (the dev panel's cinematic inspection)
// the buzzer beater (?play=1): slow motion, the camera on the ball, the clock (presentation only; after anim's punch-in pass)
const buzzer = playLayer ? installBuzzer(window.anime) : null;
// who you can see (directive 08 §8.3): your team's view; hidden bodies are taken out of the draw, translucent ones
// composited at their alpha (its under-hook goes first, before anim's proxy swap)
installVisibilityDraw({ hooks, layer, viewer: () => player, drawPlayers, rigFor: (a) => anim?.rigFor(a) ?? a });
// the effects toolkit (fx/): particles, lightning, trails, auras, impact frames, type, overlays, sound (anime.fx)
installFx(window.anime);
// live cinematics (src/anime/live): Awakenings with the real player, real time; presentation only
try { installLive(window.anime); } catch (e) { window.__reportError?.(e, 'live'); }
window.anime.fx?.v2?.setObserverVisible?.((p) => layer.visibility.view(p) > 0.01);   // (directive 08: a hidden player's aura, trail and steps don't give him away)
// your ability slots, meters and statuses (ui/bar.js), on the canvas
const bar = window.anime.bar = createBar();
hooks.draw.screen.push((c, w, h) => { if (player && !hud.picking && !anim?.cinePlaying() && !buzzer?.active()) bar.draw(c, w, h, layer.state(player), layer.now(), uiDt); });
// the play view (play/view, directive 07): team rings and markers, dribble charges, failed-action cues, the scoreboard
const playView = playLayer ? installPlayView(playLayer, { world, view: window.anime }) : null;
if (playView) {
  window.anime.playView = playView;
  hooks.draw.screen.push((c, w, h) => { if (player && !hud.picking && !anim?.cinePlaying() && !buzzer?.active()) playView.hud.draw(c, w, h); });
}
// C V B T G: once a frame, before the substeps (the same call the AI makes)
hooks.inputs.push((w) => {
  const list = abilityPresses.splice(0);
  if (!player || hud.picking) return;
  // (buffer: a press a moment early - the end of a cooldown, a recovery, a target about to arrive - waits and fires when
  // it is legal: core/ability.js, parity input.buffer; docs/anime/abilities-audit.md)
  for (const slot of list) layer.activate(player, slot, { dir: w.frameInputs.get(player)?.dir, buffer: true });
});
// the dev panel ('=', or ?dev=1): developer only
const dev = installDevPanel(window.anime);
window.anime.devPanel = dev;                            // (its QA lab is anime.devlab: dev/devlab.js)
// labs (dev): anime.html?lab=fx loads src/anime/fx/lab.js, ?lab=anim src/anime/anim/lab.js... each exports install(anime)
const lab = new URLSearchParams(location.search).get('lab');
if (lab && /^[a-z0-9-]+$/.test(lab)) import(`./${lab}/lab.js`).then((m) => m.install?.(window.anime)).catch((e) => window.__reportError?.(e, 'lab'));
// (dev) the stages in the single-player page: ?play=1&stage=beach|forest|court (W3's hook wiring; installStage lives in
// stage/render.js or, before it moved, stage/index.js)
const stageQ = new URLSearchParams(location.search).get('stage');
if (stageQ && !lab && /^[a-z]+$/.test(stageQ)) import('./stage/render.js').then((R) => (R.installStage ? R : import('./stage/index.js'))).then((m) => m.installStage(window.anime, stageQ)).catch((e) => window.__reportError?.(e, 'stage'));
Promise.all([loadProfiles(), loadStyles((e, w) => window.__reportError?.(e, w))]).then(([, mods]) => {
  for (const { id, mod } of mods) { try { Promise.resolve(mod.install?.(window.anime)).catch((e) => window.__reportError?.(e, `style ${id} install`)); } catch (e) { window.__reportError?.(e, `style ${id} install`); } }   // (an async install's rejection is caught too)
  stylesAI.load?.();
  // (directive 11: a Style that isn't there falls back; the saved Zone is kept unless it can't be worn)
  if (!pickIds().includes(yourKit)) yourKit = pickIds()[0];
  if (yourZone && !zonesFor(yourKit).some((z) => z.id === yourZone)) yourZone = null;
  newYou(); updateCamera(0, true);
  hud.openPick(yourKit, { zone: yourZone });
  if (new URLSearchParams(location.search).get('dev')) dev.open();
  requestAnimationFrame(frame);
});
