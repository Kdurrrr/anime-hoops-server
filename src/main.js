import { PPF, HZ, COURT, WORLD, HOOPS, RIM_Z, FOREST } from './config.js';
import { forest } from './maps/forest/index.js';
import { MAPS, MAP_ID, MAP_INFO, switchMap } from './maps/map.js';
import { surfaceAt, PAVILION, NODES, SPOTS } from './world.js';
import { buildGround } from './ground.js';
import { sky, updateSky, clockText } from './sky.js';
import { Compositor } from './lighting.js';
import { drawWater } from './water.js';
import { updateFoliage, foliageDrawables, drawPalmCanopy, palmShadows, bushShadows, pushBushes } from './foliage.js';
import { structureDrawables, structureShadows, structureLights, drawPavilionRoof } from './structures.js';
import { initBuildings, buildingDrawables, buildingLights, updateCars, carDrawables, carLights, carShadows, cars } from './buildings.js';
import { beachDrawables, drawTowels, beachShadows, beachLights } from './beach.js';
import { initGrass, paintGrassGround, updateGrass, grassDrawables } from './grass.js';
import { footstep, bounceDust, sparks, emit, ambientEmit, updateParticles, drawParticles } from './particles.js';
import { Hoop, FreeBall, stepBall, drawFreeBall, drawFreeBallShadow, freeBallGroundMark, ballScreen, BALL_R } from './hoop.js';
import { makeGulls, updateGulls, drawGullShadows, groundGullDrawables, drawFlyingGulls } from './gulls.js';
import { Player, Ball } from './rig.js';
import { resolveCircle } from './collide.js';
import { drawPlayer, drawPlayers, drawPlayerShadow, drawPlayerMarker, recordGhosts, drawBallSprite } from './draw-player.js';
import { MOVE_KEYS } from './moves.js';
import { fenceBalls } from './game/ballfence.js';
import { people, crowd, updatePeople, spawnPerson, startPerson, crowdEvent, lookForLooseBalls, heldBallPosition, onBump, onCrowdReact } from './people.js';
import { pickArchetype, lookFor, dressing } from './looks.js';
import { dressYou, playingLook } from './wardrobe/dress.js';
import { BASE_LOOK } from './stats.js';
import { makeDog, updateAnimals, animalDrawables, drawAnimalsOverhead, animalShadows, leashLines, onAnimalSound } from './animals.js';
import { weather, updateWeather, drawWetGround, drawRain, cloudShadows, setWeather, isRaining } from './weather.js';
import { initAudio, toggleMute, sfx, updateAmbience, sting } from './audio.js';
import { ring, skid, addShake, shake, speedLines, updateVfx, drawGroundVfx, drawAirVfx } from './vfx.js';
import { CalloutFx } from './render/callout-fx.js';
import { strangerVibe } from './athlete/stranger.js';
import { makePerson } from './population/person.js';
import { personVibe, tellsYou } from './population/vibe.js';
import { SETTINGS, SETTING_KEYS, DEFAULT_SETTING, DEFAULT_RARITY, RARITY } from './population/config/settings.js';
import { openArea, browserStorage } from './population/area.js';
import { AREA } from './population/config/area.js';
import { stream as popStream } from './population/rng.js';
import { CALENDAR, hoursPerSecond, when as calWhen, WEEKDAYS } from './population/calendar.js';
import { Embodiment, athleteLook } from './population/embody.js';
import { Talk } from './talk/director.js';
import { TalkFx } from './render/talk-fx.js';
import { PALMS } from './world.js';
import { Dribble } from './dribble/brain.js';
import { setSpacePeople, setSpaceAthletes } from './dribble/space.js';
import { loadProfiles, PROFILES, profileClone } from './athlete/profiles.js';
import { initInspector } from './athlete/inspector.js';
import { ShotController } from './shoot/controller.js';
import { classifyShot, trackClosest } from './shoot/outcome.js';
import { drawShotDebug, shotHud, dunkHud } from './shoot/debug.js';
import { dunkFx, rimFx, impressiveness } from './dunk/fx.js';
import { World } from './game/world.js';
import { wireAthlete } from './game/wire.js';
import { catchBalls } from './game/catch.js';
import { bodyContact } from './contact/body.js';
import { handContact } from './contact/hands.js';
import { drawDefOverlay } from './render/overlay-def.js';
import { Highlights } from './game/highlights.js';
import { fatigueUpdate, fatigueReset } from './athlete/fatigue.js';
import { defenseFx, updateDefenseFx, drawDefenseFx } from './render/defense-fx.js';
import { Match } from './game/match.js';
import { AIBrain } from './ai/brain.js';
import { HumanController } from './control/human.js';
import { cine, cineStep, cineImpact, cineTrack, cineFocus, cinePulse, drawCine, cineLevelName } from './dunk/cine.js';
import { createMenu } from './ui/menu.js';
import { createDevPanel } from './ui/devpanel.js';
import { createHud } from './ui/hud.js';
import { PromptFx } from './render/prompt-fx.js';
import { PersonCards } from './render/person-card.js';
import { ScoreMarks, pickMark } from './render/score-marks.js';
import { TXT } from './ui/pixkit.js';
import { PlayerFx } from './render/player-fx.js';
import { GreenMoments } from './game/green-moment.js';
import { Gamepad } from './control/gamepad.js';
import { stuffDrawables } from './render/stuff-draw.js';
import { drawCourtGuides, noteWhistle } from './render/court-guides.js';
import { Chat } from './render/chat.js';
import { startMicro } from './gesture.js';
import { startSpectate } from './team/spectate.js';           // (nba-06) watching a full-court team game
import { createBoxScore } from './ui/boxscore.js';

const VIEWS = [[480, 270], [720, 405]];
let viewIdx = 0;
let W = VIEWS[0][0], H = VIEWS[0][1];

const out = document.getElementById('game');
const mk = () => document.createElement('canvas');
const sceneCv = mk(), shadowCv = mk(), lightCv = mk();
const ctx = sceneCv.getContext('2d'), sctx = shadowCv.getContext('2d'), lctx = lightCv.getContext('2d');
let comp = null, out2d = null;
try { comp = new Compositor(out); } catch (e) { console.warn('WebGL lighting off:', e.message); out2d = out.getContext('2d'); }

// The game fills the whole window: whole screen pixels per game pixel (crisp), about 270 game pixels tall
// (405 in wide view), as wide as the window is. (The test gate keeps the fixed 480x270 view, so nothing
// it measures moves with the window: main re-fits when the harness loads.)
let fitTesting = false;
function resize() {
  fitTesting = !!window.__testing;
  let scale;
  if (fitTesting) {
    [W, H] = VIEWS[viewIdx];
    const fit = Math.min(innerWidth / W, innerHeight / H); scale = fit >= 1 ? Math.floor(fit) : fit;
  } else {
    // (whole DEVICE pixels per game pixel: on a 125% / 150% display a CSS pixel isn't one, and pixel art
    // scaled by a fraction smears)
    const dpr = window.devicePixelRatio || 1;
    scale = Math.max(1, Math.round((innerHeight * dpr) / VIEWS[viewIdx][1])) / dpr;
    W = Math.max(160, Math.min(1600, Math.ceil(innerWidth / scale))); H = Math.max(90, Math.min(900, Math.ceil(innerHeight / scale)));   // (a hidden tab can report 0)
  }
  for (const c of [out, sceneCv, shadowCv, lightCv]) { c.width = W; c.height = H; }
  for (const c of [ctx, sctx, lctx]) c.imageSmoothingEnabled = false;
  out.style.width = `${W * scale}px`; out.style.height = `${H * scale}px`;
  out.classList.toggle('fixed-view', fitTesting);
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- world
initGrass();
const ground = buildGround();
paintGrassGround(ground.getContext('2d'));
initBuildings();
const gulls = makeGulls();
const hoops = HOOPS.map((h) => new Hoop(h));
const freeBalls = [];
// the world: every athlete, the hoops and the free balls, stepped together (game/world.js)
const world = new World({ hoops, balls: freeBalls });
// interaction passes every substep, after every athlete has moved: bodies (contact/body.js), then
// hands against the ball (contact/hands.js)
world.stages.push(bodyContact, handContact);
const player = new Player({ x: COURT.x + COURT.w / 2 - 8, y: COURT.y + 30, facing: -Math.PI / 2, ball: new Ball(COURT.x + 40, COURT.y + 30), seed: 11 });
player.isPlayer = true;
player.db = new Dribble(player);
player.sc = new ShotController(player, hoops);
wireAthlete(world, player, { surfaceAt });
// the human athlete's controller: the keyboard (or a test's window.__input), read once per frame
let humanInput = null;
const human = new HumanController(() => humanInput);
world.add(player, human);
player.sc.env = { people, crowd, athletes: world.athletes, world };   // dunks read who's around (traffic, watchers, hype)
setSpacePeople(people); setSpaceAthletes(world.athletes);
// who the player is comes from a data file (athletes/); the dev inspector (dev panel) edits it live
const inspector = initInspector(player, () => world.athletes);
loadProfiles().then(() => {
  // (real play: your own player; the test harness - devtest - keeps the all-60 reference athlete)
  const prof = PROFILES.byId[!window.__testing && PROFILES.byId[PROFILES.playId] ? PROFILES.playId : PROFILES.defaultId];
  if (prof) player.setProfile(profileClone(prof));
  window.athletes = PROFILES;
  dressAthletes();
});
window.inspector = inspector;
window.player = player; window.sky = sky; window.weather = weather;
window.game = { hoops, freeBalls, people, crowd, world, hookAthleteFx: (a) => hookAthleteFx(a) };

// ---------------------------------------------------------------- shooting, tossing, catching
const nearestHoop = () => hoops.reduce((a, b) => (Math.hypot(b.x - player.pos.x, b.y - player.pos.y) < Math.hypot(a.x - player.pos.x, a.y - player.pos.y) ? b : a));
// (shots, fumbles and tosses become free balls in game/wire.js; the world judges shots and credits the
// shooter - here the crowd reacts to it)
world.fx.judged = (rec, o) => {
  embody.onShot(rec, o.made, player);                     // (the people at the court react by who they're for: population/embody.js)
  if (o.made && rec.by === player && rec.cat !== 'dunk') pad.rumble('score');
  if (rec.by === player) { if (rec.green) greenFx.judged(player, rec, o.made); else greenFx.shot(rec); markShot(rec, o); }      // (a green goes in; anything else ends the run)
  // (a shot by somebody shooting around isn't the game: the crowd reacts to it quietly, the hype doesn't move)
  if (rec.by?.scene) return;
  const at = rec.by?.pos || player.pos;
  if (rec.cat === 'dunk') { rec.wow = +impressiveness(rec).toFixed(2); crowdEvent(o.made ? 'dunk' : 'miss', o.made ? rec.wow : 1, at); return; }
  crowdEvent(o.made ? (o.kind === 'swish' ? 'swish' : 'make') : (o.kind.startsWith('airball') ? 'airball' : 'miss'), 1, at);
};
const judgeShot = (b, made) => world.judge(b, made);
// dunks: every physical event (plant, takeoff, slam, grab, land) answered in proportion
const fxWorld = { sfx, surfaceAt, bounceDust, ring, sparks, addShake, emit };
const dunkEvents = dunkFx(fxWorld);

// the arm whipping the ball through a windmill / cock-back: a whoosh pitched by how fast it goes
const onSwing = (p, v) => sfx('whoosh', p.ball?.x ?? p.pos.x, p.ball?.y ?? p.pos.y, Math.min(1.3, 0.3 + v / 40));
window.cine = cine;
// the crowd's voice follows what people actually did (a beat after it, as reactions do)
onCrowdReact((n, at, kind, mag) => {
  const voice = (k, c, v, d) => { if (c) setTimeout(() => sfx(k, at.x, at.y, Math.min(1.6, v)), d); };
  voice('cheer', n.cheer || 0, 0.35 + 0.22 * (n.cheer || 0), 220);
  voice('ooh', (n.ooh || 0) + (kind === 'dunk' && mag > 1 ? (n.look || 0) : 0), 0.6 + 0.2 * ((n.ooh || 0) + (n.look || 0)), 120);
  voice('clap', n.clap || 0, 0.4 + 0.15 * (n.clap || 0), 380);
});

// Loose balls: every athlete reaches for one in range and takes it when a hand gets to it (game/catch.js)
const onCatch = (p, b) => sfx('bounce', b.x, b.y, 0.5, 'court');

// sounds and effects scale with how hard things actually hit (soft roll vs clang, kiss off the glass
// vs a slammed board, a light swish vs a ball ripping through)
world.fx.ball = {
  ground: (b, v, surface) => {
    sfx('bounce', b.x, b.y, Math.min(1, v / 14), surface); bounceDust(b.x, b.y, surface, Math.min(1, v / 12));
  },
  rim: (b, v) => {
    if (b.by === player && v > 2) pad.rumble('rim', Math.min(1.4, v / 8));             // (your own shot on the iron)
    if (v > 3.5) sfx('clang', b.x, b.y, Math.min(1.2, 0.25 + v * 0.09));
    else sfx('rimSoft', b.x, b.y, Math.min(1, 0.3 + v * 0.2));
    if (v > 7) sparks(b.x, b.y, b.z, 3);
  },
  board: (b, h, v = 6) => { sfx('board', b.x, b.y, Math.min(1.3, 0.25 + v * 0.08)); },
  wall: (b, v) => sfx('bounce', b.x, b.y, Math.min(1, v / 12), 'wood'),
  net: (b) => sfx('swish', b.x, b.y, Math.min(1.2, (b.rimHits ? 0.45 : 0.8) + Math.abs(b.vz) * 0.02)),
};
const ballFx = world.ballCallbacks();

Object.assign(window.game, { ballFx, judgeShot });

function hoopTest(kind) {
  const h = nearestHoop();
  let fb;
  if (kind === 'swish') fb = new FreeBall(h.x + h.dir * 0.15, h.y + (Math.random() - 0.5) * 0.2, 15, -h.dir * 0.2, 0, -2);
  if (kind === 'rattle') { const a = Math.random() * Math.PI * 2; fb = new FreeBall(h.x + Math.cos(a) * 0.62, h.y + Math.sin(a) * 0.62, 15, -Math.cos(a) * 0.4, -Math.sin(a) * 0.4, -3); }
  if (kind === 'dunk') { h.dunk(1); sfx('slam', h.x, h.y); sparks(h.x, h.y, 10, 14); crowdEvent('dunk', 1, player.pos); fb = new FreeBall(h.x, h.y, 10.4, 0, 0, -16); }
  fb.test = true; fb.age = 0; freeBalls.push(fb);
}

// ---------------------------------------------------------------- people + animals wiring
const raining = () => isRaining();
onBump((v, x, y) => { sfx('bump', x, y, Math.min(1.5, v / 8)); sfx('grunt', x, y); });
onAnimalSound((k, x, y) => sfx(k, x, y));
function hookNpc(npc) {
  npc.rig.onStep = (ft, spd) => {
    const s = surfaceAt(ft.x, ft.y);
    if (world.athletes.some((a) => Math.hypot(ft.x - a.pos.x, ft.y - a.pos.y) < 22)) sfx('step', ft.x, ft.y, 0.5, s);
    if (s === 'sand' || s === 'water') footstep(ft.x, ft.y, s, spd * 0.6);
  };
}
// start with a lived-in park: people already out doing their thing
for (let i = 0; i < (FOREST ? 0 : 12); i++) {      // (the forest starts empty: hikers come and go on their own)
  const a = pickArchetype(sky.hour, false);
  const n = NODES.filter((nd) => ['prom', 'park', 'deck', 'north', 'beach'].includes(nd.tag));
  const start = n[Math.floor(Math.random() * n.length)];
  const kind = a.kind === 'friends' ? 'walker' : a.kind;
  const npc = spawnPerson(kind, start.id, null);
  startPerson(npc);
  if (kind === 'dogwalker') makeDog(npc);
  hookNpc(npc);
}
const peopleCtx = {
  player, athletes: world.athletes, balls: freeBalls, view: null, raining: false, hot: false,
  makeDog: (npc) => makeDog(npc),
  carNear: (x) => cars.some((c) => Math.abs(c.x - x) < 32 && c.v > 3),
  onLeave: () => {},
};
let lastPeopleLen = people.length;

// ---------------------------------------------------------------- one-on-one
// Enter starts a game against an AI opponent at the nearest hoop (and leaves it); practice - alone,
// as before - is the default. While a game is on, pedestrians keep off the court.
let match = null, lastFoul = null;
// the rules: street (make it, take it; nobody calls anything - the default) or league (loser's ball,
// fouls and out of bounds called). The menu switches it, in a game or before one.
const RULESETS = { street: { makeItTakeIt: true, check: true, oob: 'strict', fouls: 'record', footwork: 'blatant' }, league: { makeItTakeIt: false, check: true, oob: 'strict', fouls: 'call', footwork: 'strict' } };     // (court-06: street calls the blatant travels - a jump and back down with it, walking)
let rulesMode = 'street';
function setRules(mode) {
  if (!RULESETS[mode] || mode === rulesMode) return;
  rulesMode = mode;
  if (match) Object.assign(match.rules, RULESETS[rulesMode]);
  chat.note(rulesMode === 'street' ? 'street rules: make it, take it - out is out, no fouls called' : "league rules: loser's ball - fouls and out of bounds called");
}
const highlights = new Highlights();
window.game.highlights = highlights;
// the call-outs: game/highlights.js decides what shows, render/callout-fx.js animates it over the canvas
// the talk: who says what to whom (src/talk/director.js) - it hears every recognised situation
const talk = new Talk();
window.game.talk = talk;
highlights.onCalls = (list) => talk.onCalls(list, world);
const TALK_LEVELS = ['full', 'emoji', 'off'];
function setTalk(level) {
  if (!TALK_LEVELS.includes(level) || level === talk.level) return;
  talk.level = level;
  chat.note(talk.level === 'full' ? 'talk on: trash talk, jokes, respect' : talk.level === 'emoji' ? 'talk: faces, no words' : 'talk off: nobody says a word');
}
function setBleep(on) {
  if (!!on === !!talk.bleepOn) return;
  talk.bleepOn = !!on;
  chat.note(talk.bleepOn ? 'bleep on: f#@k stays f#@k' : 'bleep off: uncensored');
}
const callouts = new CalloutFx({ canvas: document.getElementById('game'), sting: (k, v) => sting(k, v), shake: (a) => { if (a > 0) addShake(a); } });
const talkFx = new TalkFx({ layer: callouts.layer, sting: (k, v) => sting(k, v) });
// what people at the court say to you, and the place's small news: a bubble over them and a quiet line in the
// corner (render/chat.js), never the big banner
const chat = new Chat({ layer: callouts.layer }), chatFx = new TalkFx({ layer: callouts.layer, sting: (k, v) => sting(k, v * 0.6) });
window.game.chat = chat;
const promptFx = new PromptFx({ layer: callouts.layer });
const personCards = new PersonCards({ layer: callouts.layer });
// a little drawing over you when you score (marks-01): which one is the bucket's (render/score-marks.js). It waits a
// beat for the score to move (a make before clearing doesn't count); a game winner's is the big crown
const scoreMarks = new ScoreMarks({ layer: callouts.layer });
try { scoreMarks.on = localStorage.getItem('court.marks') !== '0'; } catch { /* (no storage: on) */ }
const marks = { streak: 0, pending: null };
function markShot(rec, o) {
  if (rec.by !== player) return;
  if (!o.made) { marks.streak = 0; return; }
  marks.streak++;
  const m = match && !match.visitorsOnly ? match : null, s = m?.score.human ?? 0, a = m?.score.ai ?? 0, to = m?.rules.to ?? 99;
  const h = player.db?.hist, last = h?.[h.length - 1], MOVES = ['crossover', 'betweenLegs', 'behindBack', 'spin', 'hesitation', 'inout', 'retreat'];
  const ctx = {
    streak: marks.streak, tough: ['heavy', 'smothered'].includes(rec.coverage?.cat),
    afterMove: !!last && MOVES.includes(last.name) && rec.t - last.t < 1.3 && rec.t >= last.t,
    gamePoint: !!m && (to - s <= 1 || to - a <= 1),
  };
  marks.pending = { kind: pickMark(rec, o, ctx), m, before: s, t: performance.now() / 1000 };
}
function markStep() {
  const P = marks.pending; if (!P) return;
  const now = performance.now() / 1000;
  // (in a game it has to count: the score moved; the game winner gets the big crown)
  if (!P.m || P.m !== match) { if (!P.m) scoreMarks.show(player, P.kind); marks.pending = null; return; }
  if (P.m.score.human > P.before) { const won = P.m.winner?.() === 'human'; scoreMarks.show(player, won ? 'crown' : P.kind, { big: won }); marks.pending = null; }
  else if (now - P.t > 0.8) marks.pending = null;
}
// over your own player: the move you just did, and the release cue while you hold K (render/player-fx.js)
const playerFx = new PlayerFx({ layer: callouts.layer });
// (the shot meter, meter-01: a green - the sting, the pad ticks, and what follows round you: game/green-moment.js)
const greenFx = new GreenMoments({ fx: callouts, balls: () => world.balls });
const onGreen = (rec) => { sting('green'); pad.rumble('green'); greenFx.released(player, rec); };
window.game.greenFx = greenFx; window.game.playerFx = playerFx; window.game.scoreMarks = scoreMarks;
try { playerFx.on.cue = localStorage.getItem('court.cue') !== '0'; playerFx.on.tags = localStorage.getItem('court.tags') !== '0'; } catch { /* (no storage: both on) */ }
const keepPref = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* (fine) */ } };
window.game.calloutsTick = () => { callouts.update(highlights, { cam, W, H, PPF, HZ }, world.athletes); talkFx.update(talk, callouts, { cam, W, H, PPF, HZ }); };   // (tests: draw it now)
const legsBar = (a) => { const e = a?.fatigue?.energy ?? 1, n = Math.round(e * 8); return '#'.repeat(n).padEnd(8, '.'); };
// the people: generated from the population (src/population) for the kind of court this is (the setting
// preset, in the menu). Nobody is conjured in play - you walk up to whoever's here. You see only what you
// could know (vibe.js); the inspector (dev panel) shows the truth.
const population = { setting: DEFAULT_SETTING, rarity: DEFAULT_RARITY };
try { const s = localStorage.getItem('bball.setting'); if (SETTINGS[s]) population.setting = s; } catch { /* (no storage) */ }
// (the forgotten court is its own map: its people come with it, and the beach never runs the forest's)
if (FOREST) population.setting = 'forest'; else if (population.setting === 'forest') population.setting = DEFAULT_SETTING;
if (FOREST) document.title = 'Forgotten Court';
window.game.population = population;
// the neighbourhood (src/population/area.js): the same regulars, schools and prospects every time you come
// back (saved in the browser); the menu starts a new one
const area = openArea(browserStorage());
window.game.area = area;
// the calendar: a 48-minute day with weekdays (population/calendar.js), so school hours, after work and
// weekends mean something; the day carries on from the area's saved day
sky.speed = hoursPerSecond(); sky.day = area.data.day || 0;
window.game.calendar = CALENDAR;
// the people who come to the court (population/embody.js): they walk in, watch, wait for next, come over
// and ask you to run; Enter plays them, R turns them down
const embody = new Embodiment({ world, area, setting: () => population.setting, rarity: population.rarity, hoops, env: { people, crowd, athletes: world.athletes, world }, surfaceAt: player.surfaceAt, fx: (a) => hookAthleteFx(a), say: (name, text, who) => chat.say(who, text, { name }), sky, now: () => performance.now() / 1000, onVisitorGame: (a, b) => startVisitorGame(a, b) });
window.game.embody = embody;
// next up: somebody from the area who'd be here now (their week decides), or a visitor (never one of the
// area's prospects - those are real people on the board)
const rollPerson = (seed) => {
  const r = popStream(seed, 71), W = calWhen(sky.day, sky.hour), when = { hour: sky.hour, weekday: W.weekday, summer: W.summer, setting: population.setting };
  if (r.R() < (AREA.localShare[population.setting] ?? 0.4)) { const id = area.pick(r, when); if (id) return area.person(id); }
  return makePerson(seed, { setting: population.setting, rarity: population.rarity, exclude: AREA.visitorExclude });
};
// what you'd know: whether you've met (and how it went), whether their name reaches you, what they tell you
const knowsOf = (person) => ({ met: (area.memoryOf(person.id)?.met || 0) > 0, recognized: person.fame.top >= 4 || (person.fame.top >= 3 && person.identity.local), told: tellsYou(person) });
const vibeOf = (person) => {
  const m = area.memoryOf(person.id);
  return personVibe(person, knowsOf(person)) + (m ? `, you're ${m.w}-${m.l} vs them` : '');
};
let strangerSeed = (Date.now() % 1000000) + 1;
function setSetting(key) {
  // (the forest is a different place, not a preset of this court: the menu's map choice goes there)
  if (FOREST || key === 'forest' || !SETTINGS[key] || key === population.setting) return;
  population.setting = key;
  try { localStorage.setItem('bball.setting', population.setting); } catch { /* (no storage) */ }
  const S = SETTINGS[population.setting];
  chat.note(`${S.label}: ${S.note}`);
}
// off the court: your game stops (the other person is a person again), the game you were watching comes back
function leaveMatch() { match.stop(); match = null; fatigueReset(player); bringBack(); peopleCtx.courtBusy = !!(match || vgame); }
function toggleMatch() {
  // (in your game, or one that's over: Enter leaves the court - a game still on over there is the one you watch)
  if (match && !match.visitorsOnly) { leaveMatch(); return; }
  const test = !!(window.__oppProfile || window.__testFreeze);
  // real play: whoever just asked you, or somebody who came to play that you walked up to - if they say yes (two
  // people playing carry on, on the other half)
  if (!test && embody.invite) { const I = embody.invite; sendAside(); return startMatchWith(I.person, embody.promote(I.npc)); }
  const tgt = test ? null : embody.askable(player);
  if (tgt && tgt.kind !== 'ped') { const r = embody.ask(tgt); if (r) { sendAside(); startMatchWith(r.person, r.athlete); } return; }
  // (two people playing: Enter calls next - you play the winner)
  if (match?.visitorsOnly) { if (!embody.youNext) { embody.youNext = true; chat.note(`you got next: you play the winner of ${match.human.name} vs ${match.opponent.name}`); } return; }
  // (tests and the dev panel's fixed opponent: an opponent walks on, as always)
  if (test) return quickOpponent(null);
  // somebody passing through (most say no)
  if (tgt) { const r = embody.ask(tgt); if (r) startMatchWith(r.person, r.athlete); return; }
  // nobody to run with: you look around
  startMicro(player, 'scan');
}
// two people's game beside yours: it runs on the other half in a scene of its own (game/match.js scene)
let vgame = null;
const VG_SCENE = { kind: 'game2' };
const otherHoop = (h) => hoops.find((x) => x !== h) || hoops[0];
// (the game you were watching goes to the other half when you start yours; back to being the one you watch after)
function sendAside() { if (match?.visitorsOnly) { vgame = match; match = null; vgame.setScene(VG_SCENE); vgame.overT = 0; } }
function bringBack() { if (!match && vgame) { match = vgame; vgame = null; match.setScene(null); setApart(true); } }
// What you and the athletes wear (src/wardrobe, docs/WARDROBE.md): you in your own hooper fit, the same every
// load (a body seeded by your profile: skin, hair, eyes); anyone on court in their own clothes, ready to play.
// The dev panel's MANNEQUINS switch puts the grey mannequin back for animation work; the test harness keeps it.
// (the marker ring under each athlete tells you and your opponent apart)
function youLook() {
  const prof = player.ath?.profile || {}, seed = [...String(prof.id || 'you')].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 11);
  const base = lookFor({ seed, identity: { age: prof.attrs?.age ?? 22, sex: prof.bio?.female ? 'f' : 'm' } }, 'player', false);
  return playingLook(dressYou(base, prof, { map: FOREST ? 'forest' : 'beach' }));
}
function dressAthletes() {
  if (window.__testing) return;
  const { item = null, itemHand } = player.look;           // (the phone stays out if it's out: phoneStep)
  player.look = { ...BASE_LOOK, ...(dressing.mannequin ? {} : youLook()), item, itemHand };
  for (const a of world.athletes) { const own = a.ownLook || a.npcLook; if (a !== player && own) a.look = { ...BASE_LOOK, ...athleteLook(own) }; }
}
// somebody walks on to play you (the test gate's reference opponent, the dev panel's fixed profile, or - from
// the dev panel only - a generated person)
function quickOpponent(person) {
  // (tests always meet the default athlete: a random stranger would make every scripted test a new one)
  const prof = window.__oppProfile ? PROFILES.byId[window.__oppProfile] : person ? person.profile : PROFILES.byId[PROFILES.defaultId];
  match = new Match(world, { human: player, hoop: nearestHoop(), hoops, env: { people, crowd, athletes: world.athletes, world }, hooks: { fx: hookAthleteFx } });
  const own = !window.__testing && person ? lookFor(person, 'player') : null;          // (in their own clothes; tests keep the mannequin)
  match.start({ profile: prof ? profileClone(prof) : undefined, brain: new AIBrain(), seed: 23, look: own ? athleteLook(own) : undefined });
  if (own) match.opponent.ownLook = own;
  Object.assign(match.rules, RULESETS[rulesMode]);
  highlights.reset(); for (const a of world.athletes) { a.mood = null; a.gesture = null; fatigueReset(a); }
  talk.reset(strangerSeed);
  peopleCtx.courtBusy = true;
  window.opponent = match.opponent;
  match.person = person; if (person) match.opponent.person = person;
  if (person) chat.note(`${prof.name} - ${vibeOf(person)}`);
}
// the phone: while the menu is open your player has theirs out (gesture.js 'texting') - both hands on it, or
// one with the ball held against the hip in the other. Distracted: walking only, no shots, no moves.
let phoneOut = false, itemWas;
function phoneStep(inp) {
  if (phoneOut) {
    Object.assign(inp, { sprint: false, walk: true, moves: [], arrows: [], shootHeld: false, protect: false, hold: true, faceAt: null });
    const g = player.gesture;
    if (g?.kind !== 'texting' && !player.move && player.grounded && !player.down && !player.jumpState) {
      player.gesture = { kind: 'texting', t: 0, dur: 1e9, at: null };
      if (itemWas === undefined) { itemWas = player.look.item ?? null; player.look.item = 'phone'; player.look.itemHand = player.d.hand === -1 ? -1 : 1; }
    }
  } else if (player.gesture?.kind === 'texting') player.gesture = null;
  if (player.gesture?.kind !== 'texting' && itemWas !== undefined) { player.look.item = itemWas; itemWas = undefined; }
}
// what Enter would do right now, shown over whoever it's about (render/prompt-fx.js)
let askTarget = null;
function currentPrompt() {
  if (window.__testFreeze || (match && !match.visitorsOnly)) { askTarget = null; return null; }
  const I = embody.invite;
  if (I && people.includes(I.npc)) return { who: I.npc.rig, parts: [{ key: 'Enter', label: 'Play' }, { key: 'R', label: 'No thanks', soft: true }] };
  if (match?.visitorsOnly) {
    if (frameNo % 4 === 0) askTarget = embody.askable(player);
    if (askTarget && askTarget.kind !== 'ped') return { who: askTarget.who, parts: [{ key: 'Enter', label: 'Ask to run' }] };
    return !embody.youNext && Math.hypot(match.hoop.x - player.pos.x, match.hoop.y - player.pos.y) < 40 ? { who: player, parts: [{ key: 'Enter', label: 'Got next' }] } : null;
  }
  if (frameNo % 4 === 0) askTarget = embody.askable(player);
  return askTarget ? { who: askTarget.who, parts: [{ key: 'Enter', label: 'Ask to run' }] } : null;
}
// Who's who (court-06): the card beside whoever your prompt is on - their name, age and height, how they come across,
// what they're here for, who they came with, your games with them (population/card.js: only what you could know) -
// and, holding Tab (the pad's Create button), a name tag over everybody near you
const cardOf = { who: null, card: null, t: -9 }, tagOf = new Map();
// ...and under the score in your game, who you're playing: age, height, where from - and your games with them
const oppInfo = { m: null, t: -9, s: '' };
function oppLine(m) {
  if (m !== oppInfo.m || t - oppInfo.t > 2) {
    oppInfo.m = m; oppInfo.t = t;
    const c = m.opponent?.person ? embody.cardFor(m.opponent) : null;
    oppInfo.s = c ? [c.lines[0]?.t, c.lines[c.lines.length - 1]?.t].filter(Boolean).join('   ') : '';
  }
  return oppInfo.s;
}
function whoIsWho(pr, now) {
  const view = { cam, W, H, PPF, HZ };
  if (window.__testing) { personCards.update(null, [], callouts, view); return; }
  const I = embody.invite, who = pr && pr.who !== player ? (I && people.includes(I.npc) && pr.who === I.npc.rig ? I.npc : askTarget ? askTarget.npc || askTarget.a : null) : null;
  if (who !== cardOf.who || now - cardOf.t > 0.6) { cardOf.who = who; cardOf.t = now; cardOf.card = who ? embody.cardFor(who) : null; }
  const tags = [];
  if (keys.has('Tab')) {
    const near = (q) => Math.hypot(q.x - player.pos.x, q.y - player.pos.y) < 34;
    const add = (w, pos, pal) => {
      if (!near(pos)) return;
      let c = tagOf.get(w); if (!c || now - c.t > 1.5) { const cd = embody.cardFor(w); c = { text: cd?.short || '', t: now, person: !!w.person?.profile }; tagOf.set(w, c); }
      if (c.text) tags.push({ who: w.rig || w, text: c.text, pal: c.person ? pal : TXT.faint });
    };
    for (const n of people) if (n.state !== 'gone' && n.rig && n.kind !== 'gull') add(n, n.rig.pos, TXT.white);
    for (const a of world.athletes) if (a !== player && a.person) add(a, a.pos, match && !match.visitorsOnly && a === match.opponent ? TXT.gold : TXT.white);
  } else if (tagOf.size) tagOf.clear();
  personCards.update(cardOf.card ? { who: cardOf.who.rig || cardOf.who, card: cardOf.card } : null, tags, callouts, view);
}
// you, set apart from a game you're not in (your ball too) - and back in when you play
const YOU_SCENE = { kind: 'you' };
const setApart = (on) => { player.scene = on ? YOU_SCENE : null; if (player.ball) player.ball.scene = on ? YOU_SCENE : null; for (const b of freeBalls) if (b.by === player) b.scene = on ? YOU_SCENE : null; };      // (shots too: court-07)
// a game between two people who walked up (A has the first ball; the court's main hoop - away from you)
function startVisitorGame(A, B) {
  const aside = !!(match && !match.visitorsOnly);
  const hoop = aside ? otherHoop(match.hoop) : hoops.reduce((a, b) => (Math.hypot(b.x - player.pos.x, b.y - player.pos.y) > Math.hypot(a.x - player.pos.x, a.y - player.pos.y) ? b : a));
  if (!aside) setApart(true);
  A.ctrl = new AIBrain(); A.scene = aside ? VG_SCENE : null; A.ball = new Ball(A.pos.x, A.pos.y); A.ball.z = 3; A.ball.scene = A.scene; A.dr.phase = 'hand';
  const m = new Match(world, { human: A, hoop, hoops, scene: aside ? VG_SCENE : null, env: { people, crowd, athletes: world.athletes, world }, hooks: { fx: hookAthleteFx, release: (a, res) => embody.demote(a, res) } });
  m.start({ athlete: B, brain: new AIBrain(), seed: 23 });
  Object.assign(m.rules, RULESETS[rulesMode]);
  for (const a of m.players) { a.mood = null; a.gesture = null; fatigueReset(a); }
  m.person = B.person; m.humanPerson = A.person;
  // (already going when you got here: somewhere in the middle of it)
  if (embody.justArrived()) { const k = 2 + Math.floor(Math.random() * 6); m.score.human = k; m.score.ai = Math.max(0, k + Math.floor(Math.random() * 5) - 2); }
  if (aside) vgame = m; else match = m;
  peopleCtx.courtBusy = true;
  if (!aside) chat.note(`${A.name} vs ${B.name} - a game just started (Enter by the court: you got next)`);
}
// a visitor game is over: winners stay (you, if you called next)
function afterVisitorGame(m = match) {
  const res = embody.afterVisitorGame(m);
  m.hooks.release = () => {};                       // (the winner stays on the court: nobody is handed back here)
  m.stop();
  if (m === vgame) {
    // (beside your game: winners stay against whoever's next; you're busy)
    vgame = null; peopleCtx.courtBusy = !!match;
    if (res.next === 'you') { embody.youNext = false; embody.demote(res.winner, {}); return; }
    if (res.next) startVisitorGame(res.winner, res.next);
    return;
  }
  match = null; peopleCtx.courtBusy = false;
  if (res.next === 'you') { setApart(false); return startMatchWith(res.winner.person, res.winner); }
  if (res.next) return startVisitorGame(res.winner, res.next);
  setApart(false);
}
// a game against somebody who's already here (they walked up; afterwards they go back to being a person)
function startMatchWith(person, athlete) {
  setApart(false);
  match = new Match(world, { human: player, hoop: vgame ? otherHoop(vgame.hoop) : nearestHoop(), hoops, env: { people, crowd, athletes: world.athletes, world }, hooks: { fx: hookAthleteFx, release: (a, res) => embody.demote(a, res) } });
  match.start({ athlete, brain: new AIBrain(), seed: 23 });
  Object.assign(match.rules, RULESETS[rulesMode]);
  highlights.reset(); for (const a of world.athletes) { a.mood = null; a.gesture = null; fatigueReset(a); }
  talk.reset(strangerSeed);
  peopleCtx.courtBusy = true;
  window.opponent = match.opponent;
  match.person = person; match.opponent.person = person;
  chat.note(`you vs ${person.profile.name} - ${vibeOf(person)}`);
}
window.toggleMatch = toggleMatch;
// stop whatever game is on, yours or two visitors' (and forget it - the frame keeps no stale match)
window.game.stopMatch = () => {
  if (vgame) { const v = vgame; vgame = null; v.hooks.release = (a) => embody.demote(a, {}); v.stop(); if (v.human && world.athletes.includes(v.human)) embody.demote(v.human, {}); }
  if (!match) { peopleCtx.courtBusy = false; return; } match.hooks.release = match.visitorsOnly ? (a) => embody.demote(a, {}) : match.hooks.release; const m = match; match = null; m.stop(); if (m.visitorsOnly && m.human && world.athletes.includes(m.human)) embody.demote(m.human, {}); peopleCtx.courtBusy = false; setApart(false); fatigueReset(player); };
Object.defineProperty(window.game, 'match', { get: () => match });
Object.defineProperty(window.game, 'vgame', { get: () => vgame });
// the test harness just loaded (devtest-def.js): an empty court, nobody playing, you back in the game's scene -
// so every gate part starts from the same place (the court you walked up to may have had a game going:
// embody.warmStart, and two shooters running one when you arrive)
window.game.harnessArrived = () => { window.game.stopMatch(); setApart(false); embody.clear(); };

// ---------------------------------------------------------------- input
// a PlayStation controller (or any standard pad) plays like the keyboard: its buttons press the same keys,
// its left stick is analog movement (control/gamepad.js, docs/CONTROLS.md)
const pad = new Gamepad();
pad.onConnect = (name, on) => chat.note(on ? `${name} connected - Options: your phone, the Keys app has the layout` : `${name} disconnected`);
window.game.pad = pad;
try { pad.rumbleOn = localStorage.getItem('court.rumble') !== '0'; } catch { /* (on) */ }
const keys = new Set();
const pressed = [];
const arrowTaps = new Set();      // arrows pressed since the last frame (so a quick tap is never missed)
let debug = false, slow = false, frozen = false, stepFrames = 0;

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  // typing into the athlete inspector isn't playing
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  initAudio();
  // the menu (settings, the map, the controls) and the dev panel: the game keeps running under both
  if (e.code === 'Escape') { menu.toggle(); return; }
  if (e.code === 'Equal' || e.code === 'NumpadEqual') { devPanel.toggle(); return; }
  keys.add(e.code);
  if (MOVE_KEYS[e.code]) pressed.push(MOVE_KEYS[e.code]);
  if (e.code.startsWith('Arrow')) arrowTaps.add(e.code);
  if (e.code === 'KeyN') holdToggle = !holdToggle;
  if (e.code === 'Enter') toggleMatch();
  if (e.code === 'KeyR' && (!match || match.visitorsOnly || match.phase === 'over')) embody.decline();      // (somebody asked you: no thanks - also while two others play: court-06)
  if (e.code === 'KeyQ') talk.human('taunt', world);         // taunt (what fits the moment)
  if (e.code === 'KeyE') talk.human('respect', world);       // respect (clap, thumbs up, dap)
  if (e.code === 'KeyC') cycleCam();                          // the camera: follow / game / free
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft', 'AltLeft', 'Tab'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouse.right = false; });
// mouse: where you look (head + shoulders turn toward the cursor); hold right button to face it
const mouse = { x: 0, y: 0, active: 0, right: false };
let holdToggle = false;
out.addEventListener('mousemove', (e) => {
  const r = out.getBoundingClientRect();
  const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
  mouse.x = (px + cam.x) / PPF; mouse.y = (py + cam.y) / PPF; mouse.active = performance.now();
});
out.addEventListener('mousedown', (e) => { initAudio(); if (e.button === 2) mouse.right = true; });
addEventListener('mouseup', (e) => { if (e.button === 2) mouse.right = false; });
out.addEventListener('contextmenu', (e) => e.preventDefault());
function readInput() {
  let x = 0, y = 0;
  // WASD moves the athlete. The arrow keys never do: they move the BALL (dribble/gestures.js)
  if (keys.has('KeyA')) x -= 1;
  if (keys.has('KeyD')) x += 1;
  if (keys.has('KeyW')) y -= 1;
  if (keys.has('KeyS')) y += 1;
  const arrows = [...new Set([...['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].filter((k) => keys.has(k)), ...arrowTaps])];
  arrowTaps.clear();
  // the pad's left stick (control/gamepad.js), when no WASD is down: analog - a light tilt walks, halfway jogs
  // (a speed between this athlete's own walk and run), all the way runs; R2 (Shift) still sprints
  let padWalk = false, padSpeed;
  if (!x && !y && pad.move) {
    const M = pad.move; x = M.dir.x; y = M.dir.y;
    if (!(keys.has('ShiftLeft') || keys.has('ShiftRight'))) {
      if (M.mag < 0.5) padWalk = true;
      else if (M.mag < 0.85) padSpeed = player.d.walkSpeed + (player.d.runSpeed - player.d.walkSpeed) * ((M.mag - 0.5) / 0.35);
    }
  }
  const l = Math.hypot(x, y) || 1;
  const mouseLive = performance.now() - mouse.active < 2500;
  const lookAt = mouseLive ? { x: mouse.x, y: mouse.y } : null;
  // face-up: hold V (or right mouse) to keep shoulders/hips toward the cursor, or the nearest rim
  let faceAt = null;
  if (keys.has('KeyV') || mouse.right) {
    const tgt = mouseLive ? mouse : nearestHoop();
    faceAt = Math.atan2(tgt.y - player.pos.y, tgt.x - player.pos.x);
  }
  return {
    dir: { x: x / l, y: y / l }, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'), walk: keys.has('ControlLeft') || keys.has('AltLeft') || padWalk,
    protect: keys.has('KeyB'), hold: holdToggle, faceAt, lookAt, moves: pressed.splice(0), arrows, shootHeld: keys.has('KeyK'), chooseShot: true,
    ...(padSpeed != null ? { speed: padSpeed } : {}),
  };
}

// Every athlete's sounds and effects (the same for the player and an opponent): footsteps, squeaks and
// skid marks, the dribble, takeoffs and landings, bumps and falls, gathers, dunk events
function hookAthleteFx(a) {
  // dribble moves happen on their own (WASD) or on purpose (arrows); the crowd notices either way
  a.onDribbleMove = (name, src, chain) => { if (!a.scene) crowdEvent(chain >= 3 ? 'combo' : 'move', src === 'B' ? 1 : 0.6, a.pos); };
  a.onBallLeg = (p, v) => { if (v > 4) sfx('bounce', p.ball.x, p.ball.y, Math.min(0.8, v / 14), 'rubber'); };
  a.onImpact = (p, v, trip) => { sfx('bump', p.pos.x, p.pos.y, Math.min(1.5, v / 10)); if (trip) sfx('grunt', p.pos.x, p.pos.y); addShake(Math.min(3, v * 0.12)); if (p === player && v > 3) pad.rumble('bump', Math.min(1.3, v / 12)); };
  a.onFall = (p) => { sfx('grunt', p.pos.x, p.pos.y); if (p === player) pad.rumble('fall'); };
  a.onHitGround = (p) => { const s = surfaceAt(p.pos.x, p.pos.y); sfx('bump', p.pos.x, p.pos.y, 1.2); bounceDust(p.pos.x, p.pos.y, s, 1.6); ring(p.pos.x, p.pos.y, 0.6, 2.6, 0.4, '#ffffff', 0.5); addShake(2.5); };
  a.onDunk = (p, kind, e) => { dunkEvents(p, kind, e); if (kind === 'slam') { cineImpact(e, e.hoop, p); if (p === player) pad.rumble('dunk', 0.7 + 0.3 * Math.min(1.5, e.wow ?? 1)); } };
  // the hands smacking the ball as it's gathered into a shot (louder ripping it up at speed)
  a.onGather = (p) => { if (p.ball) sfx('catch', p.ball.x, p.ball.y, Math.min(1.2, 0.6 + Math.hypot(p.vel.x, p.vel.y) * 0.03)); };
  a.onBounce = (p) => {
    const b = p.ball, s = surfaceAt(b.x, b.y);
    sfx('bounce', b.x, b.y, 1, s); bounceDust(b.x, b.y, s, 0.6);
    if (s === 'court' || s === 'concrete' || s === 'pavers') ring(b.x, b.y, 0.2, 0.9, 0.22, '#ffffff', 0.35);
  };
  let lastDir = 0;
  a.onStep = (ft, spd, kind) => {
    const s = surfaceAt(ft.x, ft.y), hard = s === 'court' || s === 'concrete' || s === 'pavers' || s === 'rubber';
    footstep(ft.x, ft.y, s, spd);
    sfx('step', ft.x, ft.y, kind === 'sprint' || kind === 'chop' ? 1.4 : 1, s);
    const dirNow = Math.atan2(a.vel.y, a.vel.x);
    const cut = Math.abs(Math.atan2(Math.sin(dirNow - lastDir), Math.cos(dirNow - lastDir))) > 0.7;
    if (hard && spd > 5 && (a.move || cut || kind === 'chop')) sfx('squeak', ft.x, ft.y, 1);
    // rubber left on the court by braking chop steps and hard cuts; dust kicked up by sprinting feet
    if (hard && (kind === 'chop' || (cut && spd > 8) || (a.move && spd > 6))) {
      skid(ft.x, ft.y, ft.yaw, 0.5 + spd * 0.04);
      for (let i = 0; i < 3; i++) emit('dust', ft.x, ft.y, 0.05, { vx: -a.vel.x * 0.15 + (Math.random() - 0.5) * 3, vy: -a.vel.y * 0.15 + (Math.random() - 0.5) * 3, vz: 0.8 });
    } else if (hard && (kind === 'sprint' || kind === 'drive')) emit('dust', ft.x, ft.y, 0.05, { vx: -a.vel.x * 0.12, vy: -a.vel.y * 0.12, vz: 0.6 });
    lastDir = dirNow;
  };
  a.onTakeoff = (p) => {
    const s = surfaceAt(p.pos.x, p.pos.y);
    ring(p.pos.x, p.pos.y, 0.4, 1.8, 0.3, '#ffffff', 0.45); bounceDust(p.pos.x, p.pos.y, s, 0.9);
    sfx('step', p.pos.x, p.pos.y, 1.5, s);
  };
  a.onLand = (p, impact = 12) => {
    const s = surfaceAt(p.pos.x, p.pos.y), k = Math.min(1.5, impact / 14);
    sfx('bounce', p.pos.x, p.pos.y, 0.8 * k, s); bounceDust(p.pos.x, p.pos.y, s, 1.3 * k);
    ring(p.pos.x, p.pos.y, 0.5, 1.2 + k * 1.6, 0.35, '#ffffff', 0.5);
    if (impact > 15) addShake((impact - 15) * 0.25);
  };
}
hookAthleteFx(player);

// ---------------------------------------------------------------- camera
// Three ways to look, C to switch (also in the phone's Setup and the HUD's camera button):
//   follow  on you, eased; in your game a light lean toward the play - your opponent, the rim, a shot on its
//           way - so it never fights you. (It used to pull up to half way to your opponent plus the rim, and
//           any game on the court - one you were only standing near - dragged the view to it and held it.)
//   game    frames the game: yours (both of you and the rim, the shot all the way), or one you're watching
//           while you're near it - walk away and it lets go and comes back to you
//   free    loose: it only moves when you get near the edge of the view (no leans, no dunk moves)
const CAM_MODES = ['follow', 'game', 'free'];
let spect = null;                         // (nba-06) a team game being watched (team/spectate.js), if one is
let camMode = 'follow';
try { const m = localStorage.getItem('court.cam'); if (CAM_MODES.includes(m)) camMode = m; } catch { /* (no storage: follow) */ }
function setCamMode(m) { if (!CAM_MODES.includes(m)) return; camMode = m; try { localStorage.setItem('court.cam', m); } catch { /* (fine) */ } }
const CAM_NOTE = { follow: 'camera: follow - on you', game: 'camera: game - frames the play', free: 'camera: free - moves at the edges' };
function cycleCam() { setCamMode(CAM_MODES[(CAM_MODES.indexOf(camMode) + 1) % CAM_MODES.length]); chat.note(CAM_NOTE[camMode]); }
const cam = { x: 0, y: 0, fx: 0, fy: 0 };
function updateCamera(dt, snap) {
  // (nba-06) watching a team game: the camera follows its ball (team/spectate.js) - unless a test points it
  const sf = !window.__camTarget && spect?.focus();
  if (sf) {
    const tx = sf.x * PPF - W / 2, ty = sf.y * PPF - H / 2 - 22, k = snap ? 1 : Math.min(1, dt * 4);
    cam.fx += (tx - cam.fx) * k; cam.fy += (ty - cam.fy) * k;
    cam.fx = Math.max(0, Math.min(WORLD.w * PPF - W, cam.fx)); cam.fy = Math.max(0, Math.min(WORLD.h * PPF - H, cam.fy));
    cam.x = Math.round(cam.fx) + shake.x; cam.y = Math.round(cam.fy) + shake.y;
    return;
  }
  const test = !!window.__camTarget, mode = window.__testing ? 'game' : camMode;   // (tests keep the framing they were written with)
  const focus = window.__camTarget || { x: player.pos.x + player.vel.x * 0.35, y: player.pos.y + player.vel.y * 0.35 };
  const mine = match && (!match.visitorsOnly || window.__testing) ? match : null, lean = mode === 'game' ? 1 : mode === 'follow' ? 0.45 : 0;
  // your one-on-one: lean toward the opponent (both stay in frame) and a little toward the rim being played
  const opp = mine?.opponent;
  const duoTo = !test && opp && lean ? 1 : window.__testing ? cam.duoK || 0 : 0;        // (tests: held, as it always was)
  cam.duoK = (cam.duoK || 0) + (duoTo - (cam.duoK || 0)) * Math.min(1, dt * 2);
  if (opp && cam.duoK > 0.001) {
    const ox = opp.pos.x - focus.x, oy = opp.pos.y - focus.y, od = Math.hypot(ox, oy);
    const k = Math.min(0.5, 0.25 + Math.max(0, od - 16) * 0.02) * cam.duoK * lean;
    focus.x += ox * k + (mine.hoop.x - focus.x) * 0.12 * cam.duoK * lean; focus.y += oy * k + (mine.hoop.y - focus.y) * 0.12 * cam.duoK * lean;
  }
  // a game you're watching (game view, while you're near it): frame it - its two players and its rim
  const watched = !mine && mode === 'game' && !test ? (match?.visitorsOnly ? match : vgame) : null;
  let wk = 0, wf = null;
  if (watched) {
    const ps = watched.players, gx = (ps[0].pos.x + ps[1].pos.x + watched.hoop.x) / 3, gy = (ps[0].pos.y + ps[1].pos.y + watched.hoop.y) / 3;
    wf = { x: gx, y: gy }; wk = Math.max(0, Math.min(1, 1 - (Math.hypot(gx - player.pos.x, gy - player.pos.y) - 30) / 22));
  }
  cam.watchK = (cam.watchK || 0) + (wk - (cam.watchK || 0)) * Math.min(1, dt * 1.5);
  if (wf && cam.watchK > 0.001) { focus.x += (wf.x - focus.x) * 0.7 * cam.watchK; focus.y += (wf.y - focus.y) * 0.7 * cam.watchK; }
  // a shot in the air: lean the view toward the ball (and so the rim) while keeping the shooter in
  // frame, so you can watch it arrive (eased in and out, never a cut)
  const sb = !test && lean && freeBalls.find((b) => b.shot && !b.shot.judged && !b.scene && b.t < 3.5);
  cam.shotK = (cam.shotK || 0) + ((sb ? 1 : 0) - (cam.shotK || 0)) * Math.min(1, dt * 3);
  if (sb) cam.shotB = { x: sb.x, y: sb.y - sb.z * 0.42 + 3 * 0.42 };
  if (cam.shotB && cam.shotK > 0.01) { const k = 0.38 * cam.shotK * (mode === 'game' ? 1 : 0.6); focus.x += (cam.shotB.x - focus.x) * k; focus.y += (cam.shotB.y - focus.y) * k; }
  // a dunk in the air: lean toward the rim and lift with the athlete (dunk/cine.js)
  const dunker = world.athletes.find((a) => a.move?.shot && a.move.plan?.family === 'dunk') || player;
  if (!test && mode !== 'free') Object.assign(focus, cineFocus(focus, dunker, dunker.move?.plan?.hoop || nearestHoop(), dt));
  // near the north edge, look further up so the hotels on Ocean Drive come into view
  const lift = Math.max(0, 62 - focus.y) * 2.2;
  let tx = focus.x * PPF - W / 2, ty = focus.y * PPF - H / 2 - 22 - lift;
  // free: stay put while you're well inside the view; move only to keep you off its edges
  if (mode === 'free' && !test && !snap) {
    const bx = W * 0.3, by = H * 0.28, px = focus.x * PPF, py = focus.y * PPF - 22 - lift;
    tx = Math.max(px - W + bx, Math.min(px - bx, cam.fx)); ty = Math.max(py - H + by, Math.min(py - by, cam.fy));
  }
  const k = snap ? 1 : Math.min(1, dt * (mode === 'game' ? 5 : mode === 'free' ? 6 : 4));
  cam.fx += (tx - cam.fx) * k; cam.fy += (ty - cam.fy) * k;
  cam.fx = Math.max(0, Math.min(WORLD.w * PPF - W, cam.fx)); cam.fy = Math.max(0, Math.min(WORLD.h * PPF - H, cam.fy));
  cam.x = Math.round(cam.fx) + shake.x; cam.y = Math.round(cam.fy) + shake.y;
}
updateCamera(0, true);
const viewFeet = () => ({ x0: cam.x / PPF, y0: cam.y / PPF, x1: (cam.x + W) / PPF, y1: (cam.y + H) / PPF });
window.cam = cam;

// ---------------------------------------------------------------- render
// the game's ball: in somebody's hands, or loose (the lowest of the game's free balls)
function gameBall(m) {
  if (!m) return null;
  const h = m.players.find((a) => a.ball); if (h) return h.ball;
  let best = null; for (const b of world.balls) if (m.ownsBall(b) && !b.test && (!best || b.z < best.z)) best = b;
  return best;
}
function render(t, dt) {
  const view = viewFeet();
  const toCam = (c) => c.setTransform(1, 0, 0, 1, -cam.x, -cam.y), toScreen = (c) => c.setTransform(1, 0, 0, 1, 0, 0);
  toScreen(lctx); lctx.globalCompositeOperation = 'source-over'; lctx.fillStyle = '#000'; lctx.fillRect(0, 0, W, H);
  lctx.globalCompositeOperation = 'lighter'; toCam(lctx);

  toScreen(ctx); ctx.fillStyle = '#3a3a48'; ctx.fillRect(0, 0, W, H);
  if (FOREST) forest.background(ctx, cam, W, H, t, { wet: weather.wet });     // the valley below the cliff
  ctx.drawImage(ground, -cam.x, -cam.y);
  toCam(ctx);
  if (!FOREST) drawWater(ctx, lctx, t, cam, W, H);
  drawWetGround(ctx, view);
  drawTowels(ctx);
  drawParticles(ctx, lctx, true);
  drawGroundVfx(ctx, view);
  drawCourtGuides(ctx, match, player, gameBall(match), t, dt);      // check spot, take it back, the lines (your game)

  toScreen(sctx); sctx.clearRect(0, 0, W, H); toCam(sctx);
  if (FOREST) forest.shadows(sctx, view, t);
  else { structureShadows(sctx); palmShadows(sctx, t, view); bushShadows(sctx, view); beachShadows(sctx); carShadows(sctx); drawGullShadows(sctx, gulls); }
  animalShadows(sctx);
  for (const h of hoops) h.drawShadow(sctx);
  for (const b of freeBalls) drawFreeBallShadow(sctx, b);
  cloudShadows(sctx, t);
  toScreen(sctx);
  const visPeople = people.filter((n) => n.rig.pos.x > view.x0 - 4 && n.rig.pos.x < view.x1 + 4 && n.rig.pos.y > view.y0 - 4 && n.rig.pos.y < view.y1 + 12);
  for (const n of visPeople) drawPlayerShadow(sctx, n.rig, cam, '#000');
  // (an athlete who stepped on this very frame isn't posed yet: drawn from the next frame)
  const posed = (a) => { const J = a.J; return !!(J?.knee && J.sh && J.elbow && J.hand && J.chest && J.head && J.hipC); };
  for (const a of world.athletes) drawPlayerShadow(sctx, a, cam, '#000');

  toScreen(ctx);
  for (const a of world.athletes) if (!posed(a)) continue; else if (a === player) drawPlayerMarker(ctx, a, cam, t); else drawPlayerMarker(ctx, a, cam, t, a.visitor ? '#c9c4b8' : '#8fb6ff', a.visitor ? 0.35 : 0.7);

  const nearHoop = (b, h) => Math.abs(b.x - h.x) < 2.5 && Math.abs(b.y - h.y) < 2.5 && b.z > 6;
  // at the rim, the athlete and the hoop (and balls up there) are depth-sorted together, piece by
  // piece: a hand reaching over the front of the rim, a head under the glass
  // (athletes in contact range are drawn together too: a reach across a body, a hand over a head)
  const rimOf = (a) => hoops.find((h) => Math.abs(a.pos.x - h.x) < 6.5 && Math.abs(a.pos.y - h.y) < 6.5) || null;
  const groups = [];
  for (const a of world.athletes) {
    if (!posed(a)) continue;                         // (stepped on this very frame: drawn from the next one)
    const hp = rimOf(a);
    let g = groups.find((g) => (hp && g.hoop === hp) || (!hp && !g.hoop && g.rigs.some((r) => Math.hypot(r.pos.x - a.pos.x, r.pos.y - a.pos.y) < 3.5)));
    if (!g) groups.push(g = { hoop: hp, rigs: [] });
    g.rigs.push(a);
  }
  for (const g of groups) g.balls = g.hoop ? freeBalls.filter((b) => Math.hypot(b.x - g.hoop.x, b.y - g.hoop.y) < 5 && b.z > 3) : [];
  const rimHoops = groups.filter((g) => g.hoop).map((g) => g.hoop), rimBalls = groups.flatMap((g) => g.balls);
  const items = [
    ...(FOREST ? forest.drawables(view, t) : [...buildingDrawables(view), ...carDrawables(view), ...structureDrawables(view, t), ...beachDrawables(view, t)]),
    ...foliageDrawables(view, t), ...grassDrawables(view), ...(FOREST ? [] : groundGullDrawables(gulls)), ...animalDrawables(view),
    ...stuffDrawables(embody.stashList(), view),          // people's things on the benches and the floor (population/embody.js)
    ...visPeople.map((n) => ({ y: n.rig.pos.y, rig: n.rig })), ...groups.map((g) => ({ y: Math.max(...g.rigs.map((r) => r.pos.y)), group: g })),
    ...freeBalls.filter((b) => !rimBalls.includes(b) && !hoops.some((h) => !rimHoops.includes(h) && nearHoop(b, h))).map((b) => ({ y: b.y, draw: (c) => drawFreeBall(c, b) })),
  ];
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    if (it.group) {
      const g = it.group;
      toScreen(ctx);
      let extra = null;
      if (g.hoop) {
        // (their shadows first, on the ground; then the balls as pieces among the hoop and the bodies)
        toCam(ctx); for (const b of g.balls) freeBallGroundMark(ctx, b); toScreen(ctx);
        extra = [...g.hoop.pieces(null), ...g.balls.map((b) => ({ d: g.hoop.ballDepth(b), f: (c) => drawBallSprite(c, b, ballScreen(b)) }))];
      }
      drawPlayers(ctx, g.rigs, cam, debug ? player : null, extra);
      continue;
    }
    if (it.rig) { toScreen(ctx); drawPlayer(ctx, it.rig, cam, false); continue; }
    toCam(ctx); it.draw(ctx);
  }

  toScreen(ctx); leashLines(ctx, cam);
  toCam(ctx);
  for (const h of hoops) if (!rimHoops.includes(h)) h.draw(ctx, (hh) => { for (const b of freeBalls) if (nearHoop(b, hh)) drawFreeBall(ctx, b); });
  if (debug) for (const a of world.athletes) drawShotDebug(ctx, a, a === player ? freeBalls : []);
  if (debug && world.athletes.length > 1) drawDefOverlay(ctx, world);
  for (const p of PALMS) if (p.x > view.x0 - 14 && p.x < view.x1 + 14 && p.y > view.y0 - 4 && p.y < view.y1 + 30) drawPalmCanopy(ctx, p);
  // the forest's crowns: over everything, see-through where they'd hide you or the ball
  if (FOREST) forest.overhead(ctx, view, t, [{ x: player.pos.x, y: player.pos.y, z: 3.5 }, ...freeBalls.filter((b) => !b.heldBy).map((b) => ({ x: b.x, y: b.y, z: b.z }))], sctx);
  const under = player.pos.x > PAVILION.x0 - 2 && player.pos.x < PAVILION.x1 + 2 && player.pos.y > PAVILION.y0 - 2 && player.pos.y < PAVILION.y1 + 3;
  if (!FOREST && view.x1 > PAVILION.x0 - 4) drawPavilionRoof(ctx, t, under);
  if (!FOREST) drawFlyingGulls(ctx, gulls);
  drawAnimalsOverhead(ctx, view);
  drawParticles(ctx, lctx, false);
  drawAirVfx(ctx);
  drawCine(ctx, lctx);
  drawDefenseFx(ctx);
  if (FOREST) forest.lights(lctx, view, t, cam, weather.cover);
  else { structureLights(lctx, t); buildingLights(lctx, t); carLights(lctx); beachLights(lctx, t); }
  toScreen(ctx); toScreen(lctx);
  drawRain(ctx, W, H, dt);

  if (FOREST && comp) forest.rays(comp, cam, W, H, view, t, weather.cover);     // light shafts through the canopy
  if (comp) comp.render(sceneCv, shadowCv, lightCv, sky, t, cinePulse(cam, H));
  else { out2d.drawImage(sceneCv, 0, 0); out2d.globalAlpha = 0.3; out2d.drawImage(shadowCv, 0, 0); out2d.globalAlpha = 1; }
}

// ---------------------------------------------------------------- loop
let devText = '';                    // (the full readout - speed, feet, balance... - shown in the dev panel)
let last = performance.now(), t = 0, frameNo = 0;
// One bad frame must never stop the game: the loop always schedules the next frame, and the error
// is shown on screen (index.html's error box) instead of leaving a silent blank canvas.
function frame(now) {
  try { frameBody(now); } catch (e) { window.__reportError?.(e, 'frame'); last = now; }
  if (!manualStep) requestAnimationFrame(frame);
}
function frameBody(now) {
  // (the first frame's timestamp can be a hair earlier than the module's start time: give it a real
  // step so every body has been posed once before anything is drawn)
  const dt = frameNo === 0 ? 1 / 60 : Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  const cpu0 = performance.now();
  if (!!window.__testing !== fitTesting) resize();             // (the test harness just loaded: its fixed view)
  // (dev) frozen: nothing moves until '.' steps one frame
  // (the cinematic layer can hold the world for a hit-pause or slow it around a big slam; never when
  // stepping frame by frame)
  const cineK = cineStep(dt, match ? match.players : world.athletes.filter((a) => !a.scene));
  let sdt = dt * (slow ? 0.2 : 1) * (manualStep || frozen ? 1 : cineK) * (spect ? spect.timeK() : 1);   // (nba-06: the watched game's speed)
  if (frozen && !manualStep) { if (stepFrames > 0) { stepFrames--; sdt = 1 / 60; } else sdt = 0; }
  t += sdt;
  // (tests freeze the sky and weather: rain arriving mid-run would change traction between runs)
  if (!window.__testFreeze) { updateSky(sdt); updateWeather(sdt); }
  // window.__input lets automated tests drive the athlete exactly like a player would
  pad.poll(now / 1000);                  // (the controller presses its keys before the keys are read: control/gamepad.js)
  const inp = window.__input ? { dir: { x: 0, y: 0 }, ...window.__input, moves: (window.__input.moves || []).splice(0) } : readInput();
  for (const a of world.athletes) a.wet = weather.wet;
  if (!window.__input && !window.__testing) phoneStep(inp);      // (the test harness owns the athlete: no phone)
  humanInput = inp;
  world.clock = window.__testFreeze ? world.time : t;      // (tests: the net's sway runs on simulation time, so every run is the same)
  world.pollInputs(sdt);
  const n = Math.max(1, Math.ceil(sdt / (1 / 120))), h = sdt / n;
  if (sdt > 0) for (let i = 0; i < n; i++) world.step(h, i === 0, i);
  // (a ball out of a game rolls a little way off the court and stops against the fence round it: game/ballfence.js)
  if (sdt > 0) { fenceBalls(freeBalls, match); fenceBalls(freeBalls, vgame); }
  // (your own loose balls are always yours to pick up, out of a game of yours: a game between two others starting or
  // ending while one was in the air - or lying there - used to leave it in their scene, out of your reach and theirs
  // to take. They go where you are)
  if (!match || match.visitorsOnly) { const sc = player.scene ?? null; for (const b of freeBalls) if (b.by === player && !b.heldBy && (b.scene ?? null) !== sc) b.scene = sc; }
  // (controls-03: a jab and go let the hold go - N is off now)
  if (player.releaseHold && holdToggle) holdToggle = false;
  for (const hp of hoops) rimFx(hp, fxWorld);    // breakaway release / snap-back sounds
  for (let i = freeBalls.length - 1; i >= 0; i--) if (freeBalls[i].life <= 0 && !freeBalls[i].heldBy) freeBalls.splice(i, 1);
  for (const b of freeBalls) if (b.heldBy) heldBallPosition(b);
  for (const a of world.athletes) a.ath.update(sdt);          // temporary modifiers wear off
  // a game wears the legs down (athlete/fatigue.js). (realism-01: the resting poses in a dead ball - hands on the knees
  // or hips, bent over, sitting - come from the body's condition, athlete/condition.js, not a random roll here)
  if (match && match.phase !== 'over' && sdt > 0) for (const a of match.players) fatigueUpdate(a, sdt);
  if (sdt > 0) catchBalls(world, onCatch);
  if (sdt > 0) match?.update(sdt);
  if (sdt > 0) vgame?.update(sdt);
  spect?.update(dt);                                          // (nba-06) the score bug and the box score
  if (vgame && vgame.phase === 'over') { vgame.overT = (vgame.overT || 0) + sdt; if (vgame.overT > 4) afterVisitorGame(vgame); }
  // (a game between visitors: a moment after it's over, winners stay)
  if (match?.visitorsOnly && match.phase === 'over') { match.overT = (match.overT || 0) + sdt; if (match.overT > 4) afterVisitorGame(); }
  // your game is over: a few seconds for the last bucket, the handshake and the talk, then you're off the court by
  // yourself (court-06; Enter still leaves sooner). The test harness keeps a finished game to look at
  if (match && !match.visitorsOnly && match.phase === 'over' && !window.__testing && !window.__oppProfile) { match.overT = (match.overT || 0) + sdt; if (match.overT > 6) leaveMatch(); }
  if (area.data.day !== sky.day) { area.data.day = sky.day; area.save(); }
  // (a finished game against somebody from the area: they remember it)
  if (match && match.phase === 'over' && !match.recorded && match.person && area.data.people[match.person.id]) { match.recorded = true; area.recordResult(match.person.id, { won: match.winner() === 'human', you: match.score.human, them: match.score.ai }); }
  defenseFx(world.events, { sfx, addShake, crowdEvent, sparks });    // blocks, strips, pokes: what they look and sound like
  // what just happened that anyone would remember: the crowd, the moods, body language, the call-out
  if (sdt > 0 && !match?.visitorsOnly) { highlights.update(world, world.events, sdt, { crowdEvent, score: () => match && { a: match.score.human, b: match.score.ai, to: match.rules.to }, env: () => ({ raining: peopleCtx.raining, night: sky.night }) }); talk.update(world, world.events, sdt, { raining: peopleCtx.raining, crowd: crowd.hype, night: sky.night }); }
  callouts.update(highlights, { cam, W, H, PPF, HZ }, world.athletes);
  talkFx.update(talk, callouts, { cam, W, H, PPF, HZ });
  chat.bleepOn = talk.bleepOn; chat.update(dt); chatFx.update(chat, callouts, { cam, W, H, PPF, HZ });
  { const pr = currentPrompt(); if (pr && pad.usingPad) pr.pad = true; promptFx.update(pr, callouts, { cam, W, H, PPF, HZ }); whoIsWho(pr, t); }   // (on the controller: its buttons)
  player.sc.meterOn = playerFx.on.cue;
  playerFx.update(player, player.sc, callouts, { cam, W, H, PPF, HZ }, dt);
  greenFx.update(dt, { cam, W, H, PPF, HZ });
  markStep(); scoreMarks.update(callouts, { cam, W, H, PPF, HZ }, dt);
  for (const e of world.events) if (e.k === 'free' && e.why === 'shot' && e.by === player && e.b?.shot?.green) onGreen(e.b.shot);
  // fouls are recorded, not whistled (casual game): an obvious one gets an "ooh" and a line on the HUD
  for (const e of world.events) if (e.k === 'foul' && e.severity !== 'light') { lastFoul = { kind: e.kind, on: e.on, t }; if (e.victim) sfx('ooh', e.victim.pos.x, e.victim.pos.y, e.severity === 'flagrant' ? 1.2 : 0.8); }
  for (const e of world.events) if (e.k === 'whistle' && match && !match.visitorsOnly && match.involves(e)) {
    noteWhistle(e, gameBall(match));
    // (court-06: out of bounds says who it's off and whose ball it is; a travel who walked)
    if (e.kind === 'out of bounds' || e.kind === 'travelling') { const mine = e.on === player; chat.note(`${e.kind === 'travelling' ? 'travel' : 'out of bounds'} - ${e.kind === 'travelling' ? 'on' : 'off'} ${mine ? 'you' : e.on?.name || 'them'}: ${mine ? 'their' : 'your'} ball`); }
  }
  world.events.length = 0;
  cineTrack(world.athletes, sdt, onSwing);
  updateVfx(sdt);
  updateDefenseFx(sdt, freeBalls);
  for (const a of world.athletes) {
    recordGhosts(a, sdt); speedLines(a, sdt);
    // long sprints: a little sweat flicks off
    a.exertion = Math.max(0, (a.exertion || 0) + sdt * (a.sprinting ? 1 : -0.5));
    if (a.exertion > 4 && Math.random() < sdt * 3) { const hd = a.J.head; emit('splash', hd.x, hd.y, hd.z, { vx: (Math.random() - 0.5) * 3 - a.vel.x * 0.1, vy: (Math.random() - 0.5) * 3 - a.vel.y * 0.1, vz: 3 }); }
  }
  const view = viewFeet();
  peopleCtx.view = view; peopleCtx.raining = raining(); peopleCtx.hot = sky.hour > 12 && sky.hour < 15 && weather.cover < 0.3;
  // (what the people who came for the court look at: the ball in a game, the ball or you otherwise)
  { const holder = match?.players.find((a) => a.ball); const loose = match && freeBalls.find((b) => !b.scene && !b.test); peopleCtx.focus = holder ? holder.ball : loose || player.ball || player.pos; }
  embody.update(sdt, { testFreeze: !!window.__testFreeze, raining: peopleCtx.raining, match, vgame, player, now: performance.now() / 1000 });
  peopleCtx.significance = window.__testFreeze ? 0 : embody.significance({ match });
  updatePeople(sdt, t, peopleCtx);
  if (people.length > lastPeopleLen) for (const npc of people.slice(lastPeopleLen)) hookNpc(npc);
  lastPeopleLen = people.length;
  lookForLooseBalls(freeBalls, world.athletes, { inPlay: (b) => world.match?.inPlay(b) });
  // loose balls bump into people (and make them flinch)
  for (const b of freeBalls) {
    if (b.heldBy || b.z > 6.5) continue;
    for (const npc of people) {
      const p = npc.rig.pos, dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
      if (d < 0.85 + BALL_R && d > 1e-3 && npc.fetch?.ball !== b) {
        const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
        b.x = p.x + nx * (0.85 + BALL_R); b.y = p.y + ny * (0.85 + BALL_R);
        if (vn < 0) { b.vx -= 1.3 * vn * nx; b.vy -= 1.3 * vn * ny; }
        if (-vn > 6 && !npc.react) { npc.react = { kind: 'bumped', delay: 0.05, t: 0, dur: 1.4, from: { x: b.x, y: b.y } }; npc.emote = { icon: npc.traits.grumpy > 0.6 ? 'angry' : '!', t: 1.3 }; sfx('bounce', b.x, b.y, 0.6, 'grass'); }
      }
    }
  }
  const movers = [...world.athletes, ...people.map((n) => n.rig)].map((r) => ({ x: r.pos.x, y: r.pos.y, vx: r.vel.x, vy: r.vel.y }));
  updateAnimals(sdt, { movers, balls: freeBalls, people, raining: peopleCtx.raining });
  if (!FOREST) updateGulls(gulls, sdt, t, movers);
  const pushers = [...world.athletes.flatMap((a) => [{ x: a.pos.x, y: a.pos.y, r: 1.6 }, ...a.feet.map((f) => ({ x: f.x, y: f.y, r: 1.1 }))]), ...people.map((n) => ({ x: n.rig.pos.x, y: n.rig.pos.y, r: 1.4 }))];
  updateGrass(sdt, t, pushers, view);
  if (FOREST) forest.update(sdt, t, movers, view);           // undergrowth parts when you walk through it
  pushBushes(movers.map((m) => ({ x: m.x, y: m.y, speed: Math.hypot(m.vx, m.vy) })), sdt);
  if (!FOREST) updateCars(sdt, people.map((n) => n.rig.pos).concat(world.athletes.map((a) => a.pos)));
  ambientEmit(sdt, t, view, peopleCtx.raining ? { ...sky, night: 0, sunElev: -1 } : sky, FOREST ? forest.leafSources : PALMS);   // no fireflies/motes in a downpour
  updateParticles(sdt, t);
  updateFoliage(t, frameNo, view);
  const watchers = people.filter((n) => n.task?.kind === 'watch' && n.state === 'act').length;
  updateAmbience({ listener: player.pos, wind: weather.rain + (weather.kind === 'windy' ? 1 : 0.3), rain: weather.rain, watchers, hype: crowd.hype, night: sky.night, carsNear: cars.filter((c) => Math.abs(c.x - player.pos.x) < 40).length / 3 }, t);
  updateCamera(dt, false);
  render(t, sdt);
  window.frameMs = (window.frameMs || 0) * 0.9 + (performance.now() - cpu0) * 0.1;

  if (++frameNo % 6 === 0) {
    hud.update(ui.hud());
  }
  if (frameNo % 6 === 0 && devPanel.isOpen) {
    const spd = Math.hypot(player.vel.x, player.vel.y);
    devText =
      `${WEEKDAYS[calWhen(sky.day, sky.hour).weekday]} ${clockText()}${sky.paused ? ' (paused)' : ''}  ${weather.kind}\n` +
      `people ${people.length}  watching ${watchers}\n` +
      `hype ${'#'.repeat(Math.round(crowd.hype * 10)).padEnd(15, '.')}\n` +
      `streak ${crowd.streak}  misses ${crowd.misses}\n` +
      `shots   2s ${player.sc.tally.m2}/${player.sc.tally.a2}  3s ${player.sc.tally.m3}/${player.sc.tally.a3}\n` +
      (match?.visitorsOnly ? `watching  ${match.human.name} ${match.score.human} - ${match.score.ai} ${match.opponent.name}  (to ${match.rules.to})\n  ${embody.youNext ? 'you got next' : 'Enter: you got next'}\n` : match ? `1v1     you ${match.score.human} - ${match.score.ai} ${match.opponent?.name || 'AI'}  (to ${match.rules.to}, ${rulesMode})\n${match.person ? '  vs ' + vibeOf(match.person) + '\n' : match.bio ? '  vs ' + strangerVibe({ bio: match.bio, attrs: match.opponent.ath.attrs }) + '\n' : ''}  ${match.phase === 'over' ? (match.winner() === 'human' ? 'YOU WIN' : 'AI WINS') + ' - Enter: again' : match.roleOf(player) + '  ' + match.phase + (match.poss.why ? ' (' + match.poss.why + ')' : '')}\n  AI ${match.opponent?.ctrl?.info?.state || '-'}${human.info.hint ? '\n  > ' + human.info.hint : ''}${lastFoul && t - lastFoul.t < 2.5 ? '\n  foul: ' + lastFoul.kind + ' (' + lastFoul.on + ')' : ''}\n  fouls  you ${match.poss.ref.count.you || 0}  AI ${match.poss.ref.count.ai || 0}\n  legs   you ${legsBar(player)}  AI ${legsBar(match.opponent)}\n${debug ? '  mood you ' + (player.mood?.summary() || '-') + '\n  mood AI  ' + (match.opponent?.mood?.summary() || '-') + '\n' : ''}` : `practice   ${SETTINGS[population.setting].label}\n${(() => { const c = embody.summary(); return `  court: ${c.here} here, ${c.shooting} shooting, ${c.waiting} next, ${c.watching} watching\n`; })()}`)+ `\n` +
      `speed   ${(spd * 0.6818).toFixed(1)} mph${player.sprinting ? ' sprint' : ''}${inp.walk ? ' walk' : ''}${inp.faceAt != null ? ' face-up' : ''}\n` +
      `feet    ${player.feet.map((f) => (f.planted ? 'planted' : f.stepping ? 'swing' : 'air')).join(' / ')}\n` +
      `balance ${player.down ? player.bal.state.toUpperCase() + ' (' + player.bal.kind + ')' : (100 - Math.min(100, player.bal.stumble * 100)).toFixed(0) + '%'}\n` +
      `air     ${player.grounded ? (player.jumpState ? player.jumpState.phase : '-') : player.z.toFixed(1) + ' ft' + (player.spinLeft ? ' spinning' : '')}\n` +
      `surface ${player.surface}${player.wet > 0.2 ? ' (wet)' : ''}\n` +
      `ball    ${player.ball ? player.dr.phase + (inp.protect ? ' protect' : '') + (inp.hold ? ' held' : '') : 'loose'}\n` +
      `move    ${player.move ? player.move.name + (player.move.dribble ? ' (' + (player.move.plan.src === 'B' ? 'arrows' : 'auto') + ')' : '') : '-'}\n` +
      (debug && player.db ? `dribble ${player.db.info.move} ${player.db.info.src} q${(player.db.info.q ?? 1).toFixed(2)}\n  ${String(player.db.info.why || '').slice(0, 34)}\n  hand ${player.dr.hand > 0 ? 'R' : 'L'}  buf ${player.db.gest.buffer.filter((e) => !e.used).length}${player.footReq ? '  plant ' + Object.keys(player.footReq).map((k) => (k > 0 ? 'R' : 'L')).join('') : ''}\n` : '') +
      (debug ? shotHud(player) + dunkHud(player, hoops) : '') +
      `${frozen ? 'FROZEN (dev panel: step)  ' : ''}${slow ? 'SLOW-MO  ' : ''}${debug ? 'RIG  ' : ''}${viewIdx ? 'WIDE' : ''}${comp ? '' : '  (no WebGL)'}  cine:${cineLevelName()}  ${window.frameMs.toFixed(1)}ms`;
  }
}
let manualStep = false;
requestAnimationFrame(frame);
// debugging aid: step the simulation by hand (e.g. while the tab is in the background)
window.__step = (n = 1, ms = 16.7) => { manualStep = true; try { let tt = last; for (let i = 0; i < n; i++) { tt += ms; frameBody(tt); } } finally { manualStep = false; } };   // (tests: errors propagate)
void SPOTS;

// ---------------------------------------------------------------- the menu (Esc) and the dev panel (=)
// Everything src/ui can see or change, in one place: the panels keep no game state of their own, so a
// setting changed there is the same as one changed anywhere else. (Nothing here runs until a panel is
// used - the test gate never opens one.)
let mutedNow = false;
function newNeighborhood() {
  area.reset(); embody.clear();
  chat.note('new neighborhood: different regulars, different schools, a new #1 prospect');
}
function setRarity(r) {
  if (!RARITY[r] || r === population.rarity) return;
  population.rarity = r; embody.d.rarity = r; embody.enc.rarity = r;
}
// (dev) somebody in particular walks up a few steps from you, through the encounter model (so whoever
// they'd come with comes too, and they do what they'd do)
let devSeed = 900001;
function devBring(kind) {
  const mk = (c) => makePerson(devSeed++, { setting: population.setting, rarity: population.rarity, exclude: AREA.visitorExclude, constraints: c });
  let person = null, intent = null;
  if (kind === 'challenger') { person = mk({ notable: false, pathway: ['compLocal', 'streetballer', 'regular', 'formerCollege', 'd2'][devSeed % 5] }); intent = 'challenge'; }
  else if (kind === 'nba') person = mk({ pathway: 'nba' });
  else if (kind === 'creator') person = mk({ notable: 'contentCreator' });
  else if (kind === 'legend') person = mk({ notable: 'streetballLegend' });
  else if (kind === 'oldhead') person = mk({ notable: false, age: 48 + (devSeed % 14), pathway: ['formerCollege', 'expRec', 'formerHS'][devSeed % 3] });
  else if (kind === 'prospect') { const b = area.data.board[0]; person = b && area.person(b.id); if (!person) return 'this neighborhood has no board'; }
  else if (kind === 'next') { person = mk({ notable: false }); intent = 'waitNext'; }
  if (!person) return 'nobody';
  const e = embody.bring(person, { player, match }, { intent, near: { x: player.pos.x + 10, y: player.pos.y + 9 } });
  if (!e) return `${person.profile.name} is already here`;
  return `${person.profile.name}: ${person.class.label}${e.size > 1 ? ` (+${e.size - 1} with them)` : ''}`;
}
const ui = {
  sound: Object.assign((kind, v = 1) => { initAudio(); sting(kind, v); }, { on: { get: () => !mutedNow, set: (on) => { initAudio(); if (!!on === mutedNow) mutedNow = toggleMute(); } } }),
  // the glass HUD (src/ui/hud.js): the day and the sky; the score in a game; their score when watching
  hud: () => {
    const w = calWhen(sky.day, sky.hour), you = area.data.you, c = embody.summary();
    // (the temperature: a Miami day - warmest mid-afternoon, a few degrees off in rain; the forest ridge cooler)
    const tempF = Math.round((FOREST ? 58 : 79) + (FOREST ? 9 : 6) * Math.cos(((sky.hour - 15) / 24) * 2 * Math.PI) - (weather.rain || 0) * 5 - (weather.cover || 0) * 2);
    const cond = player.cond, shots = player.sc?.tally ? `${player.sc.tally.m2 + player.sc.tally.m3}/${player.sc.tally.a2 + player.sc.tally.a3}` : '0/0';
    const base = {
      weekday: WEEKDAYS[w.weekday], clock: clockText(), weather: weather.kind, night: sky.night > 0.5, temp: tempF,
      hype: crowd.hype, streak: crowd.streak, camera: camMode, court: c, record: `${you.w || 0}-${you.l || 0}`, youNext: !!embody.youNext, pad: pad.usingPad,
      energy: cond ? Math.max(0, Math.min(1, (cond.imm ?? 1) * (1 - (cond.exh || 0) * 0.5))) : (player.fatigue?.energy ?? 1), legs: cond ? Math.max(0, 1 - (cond.legs || 0)) : 1,
      energyCap: cond ? Math.max(0, Math.min(1, (cond.cap ?? 1) * (1 - (cond.exh || 0) * 0.5))) : 1,      // (realism-01: the ceiling a short rest refills to)
      shots, fouls: match && !match.visitorsOnly ? match.poss?.ref?.count?.you || 0 : 0, crowd: people.filter((n) => n.state === 'act' && /watch/i.test(n.task?.kind || '')).length,
    };
    if (!match) return { ...base, mode: 'free' };
    const m = match, sa = m.score.human, sb = m.score.ai, to = m.rules.to;
    const short = (n) => String(n || '').split(' from ')[0];        // ("Andres from Miami Gardens" -> Andres)
    const off = m.phase === 'over' ? null : m.poss?.off, poss = (a) => (!off ? null : off === a ? 'a' : 'b');
    if (m.visitorsOnly) return { ...base, mode: 'watch', a: short(m.human.name), b: short(m.opponent?.name), sa, sb, to, poss: poss(m.human), youNext: !!embody.youNext };
    const over = m.phase === 'over', gp = !over && (sa === to - 1 || sb === to - 1);
    const hint = m.phase === 'check' ? (m.poss?.off === player ? 'check it up' : 'they check it up') : human.info.hint || '';
    return { ...base, mode: over ? 'over' : 'game', b: short(m.opponent?.name) || 'Opponent', opp: oppLine(m), sa, sb, to, won: over && m.winner() === 'human', hint, hot: gp, poss: poss(player), legsA: player.fatigue?.energy ?? 1, legsB: m.opponent?.fatigue?.energy ?? 1, foul: lastFoul && t - lastFoul.t < 2.5 ? lastFoul.kind : null };
  },
  rules: { get: () => rulesMode, set: setRules },
  talk: { get: () => talk.level, set: setTalk },
  bleep: { get: () => !!talk.bleepOn, set: setBleep },
  // WHERE
  maps: MAPS.map((id) => ({ id, ...MAP_INFO[id] })), map: MAP_ID,
  mapLabel: () => MAP_INFO[MAP_ID]?.label || MAP_ID,
  goMap: (id) => { if (id !== MAP_ID && MAPS.includes(id)) switchMap(id); },
  settings: FOREST ? [] : SETTING_KEYS.filter((k) => k !== 'forest').map((k) => ({ id: k, label: SETTINGS[k].label, note: SETTINGS[k].note })),
  setting: { get: () => population.setting, set: setSetting },
  rarities: Object.keys(RARITY),
  rarity: { get: () => population.rarity, set: setRarity },
  area: () => { const b = area.data.board[0], top = b ? area.person(b.id) : null; return { you: area.data.you, schools: area.data.schools.map((x) => x.name), regulars: Object.values(area.data.people).filter((x) => x.role === 'regular').length, top: top && { name: top.profile.name, school: top.area?.school || top.history.school || 'around here' } }; },
  newNeighborhood,
  // WORLD
  day: () => { const w = calWhen(sky.day, sky.hour); return { day: sky.day, weekday: WEEKDAYS[w.weekday], clock: clockText(), summer: w.summer, school: w.school }; },
  hour: { get: () => sky.hour, step: (d) => { if (d > 0) { if (sky.hour + 1 >= 24) sky.day++; sky.hour = (sky.hour + 1) % 24; } else { if (sky.hour < 1) sky.day = Math.max(0, sky.day - 1); sky.hour = (sky.hour + 23) % 24; } } },
  paused: { get: () => !!sky.paused, set: (v) => { sky.paused = !!v; } },
  weather: { get: () => weather.kind, set: (k) => setWeather(k) },
  // OPTIONS
  wide: { get: () => viewIdx === 1, set: (v) => { viewIdx = v ? 1 : 0; resize(); } },
  camera: { get: () => camMode, set: setCamMode, modes: CAM_MODES, cycle: cycleCam },
  cue: { get: () => playerFx.on.cue, set: (v) => { playerFx.on.cue = !!v; keepPref('court.cue', v); } },
  showMoves: { get: () => playerFx.on.tags, set: (v) => { playerFx.on.tags = !!v; keepPref('court.tags', v); } },
  marks: { get: () => scoreMarks.on, set: (v) => { scoreMarks.on = !!v; keepPref('court.marks', v); } },
  // the controller (control/gamepad.js)
  pad: { connected: () => pad.connected, name: () => (pad.connected ? pad.name : 'none connected'), sony: () => pad.sony, usingPad: () => pad.usingPad,
    rumble: { get: () => pad.rumbleOn, set: (v) => { pad.rumbleOn = !!v; keepPref('court.rumble', v); } } },
  hudOn: { get: () => hud.on, set: (v) => { hud.on = v; } },
  phone: (on) => { phoneOut = !!on; },
  cine: { get: () => cine.level, set: (l) => { cine.level = l; } },
  devToggle: () => devPanel.toggle(),
  // the dev panel
  dev: {
    readout: () => {
      const c = embody.summary(), m = match, w = calWhen(sky.day, sky.hour);
      return [
        `frame  ${(window.frameMs || 0).toFixed(1)} ms   view ${W}x${H}${comp ? '' : ' (no WebGL)'}`,
        `world  ${people.length} people  ${world.athletes.length} athletes  ${freeBalls.length} balls`,
        `court  ${c.here} here  ${c.shooting} shoot  ${c.waiting} next  ${c.watching} watch`,
        `buzz   ${c.buzz.toFixed(2)}  hype ${crowd.hype.toFixed(2)}  sig ${(peopleCtx.significance || 0).toFixed(2)}`,
        `clock  day ${sky.day} ${WEEKDAYS[w.weekday]} ${sky.hour.toFixed(2)}h${sky.paused ? ' paused' : ''}${w.school ? ' school' : ''}`,
        `place  ${MAP_ID} / ${population.setting} / ${population.rarity}`,
        m ? `match  ${m.visitorsOnly ? 'visitors ' : ''}${m.phase} ${m.score.human}-${m.score.ai}  AI ${m.opponent?.ctrl?.info?.state || '-'}` : 'match  -',
        m?.opponent ? `vs     ${m.opponent.name}  ${m.person ? m.person.class.label : m.opponent.ath?.profile?.id || ''}` : `ask    ${askTarget ? askTarget.person.profile.name + '  ' + (askTarget.person.class?.label || '') : '-'}`,
        `you    ${player.ath?.profile?.id || '?'}${window.__testing ? '  TEST HARNESS' : ''}${window.__testFreeze ? '  TEST FREEZE' : ''}${window.__oppProfile ? '  opp=' + window.__oppProfile : ''}`,
      ].join('\n') + '\n\n' + devText;
    },
    debug: { get: () => debug, set: (v) => { debug = !!v; } },
    slow: { get: () => slow, set: (v) => { slow = !!v; } },
    frozen: { get: () => frozen, set: (v) => { frozen = !!v; } },
    mannequins: { get: () => dressing.mannequin, set: (v) => { dressing.mannequin = !!v; dressAthletes(); } },
    step: () => { frozen = true; stepFrames++; return 'frozen - stepped one frame'; },
    hoopTest: (k) => { hoopTest(k); },
    inspector: () => { inspector.toggle(); },
    bring: devBring,
    visitorGame: () => { if (match) return 'a game is already on'; embody.lastGame = 0; const a = devBring('next'), b = devBring('next'); return `${a} / ${b} - they run one once both are at the court`; },
    clearCourt: () => { window.game.stopMatch(); embody.clear(); return 'the court is empty'; },
    quickOpponent: () => { if (match) return 'a game is already on'; strangerSeed++; const p = rollPerson(strangerSeed); quickOpponent(p); return `${p.profile.name} walked on: ${p.class.label}`; },
    opp: { get: () => window.__oppProfile || '', set: (v) => { window.__oppProfile = v || null; } },
    profiles: () => PROFILES.list.map((x) => ({ id: x.id, name: x.name })),
    loadTests: async () => { const m = await import('./devtest-def.js'); window.T = m.T; return `window.T is ready (${Object.keys(m.T).length} tools)`; },
  },
};
window.game.ui = ui;
const menu = createMenu(ui), devPanel = createDevPanel(ui), hud = createHud(ui, () => menu);
window.game.menu = menu; window.game.devPanel = devPanel; window.game.hud = hud;
pad.menu = menu;                 // (the phone open: the controller's d-pad, cross and circle steer it)
// the court already has a life when you get here (population/embody.js warmStart) - not under the test harness
// (nba-06) ?nba=1 or ?nba=finals2016: a full-court team game to watch (team/spectate.js); the park's own pickup games
// stay off the court while it's on
const NBA_Q = !window.__testing && new URLSearchParams(location.search).get('nba');
if (NBA_Q) { spect = startSpectate(NBA_Q, { world, hoops, env: { people, crowd, athletes: world.athletes, world }, player, surfaceAt: player.surfaceAt, fx: hookAthleteFx, ui: createBoxScore() }); embody.d.onVisitorGame = null; }
if (!window.__testing && !spect) embody.warmStart({ player, match: null, vgame: null });
