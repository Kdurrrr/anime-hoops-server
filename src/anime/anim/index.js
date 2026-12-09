// anim/index.js - the anim module's one entry (Agent 09): poses, reactions, cinematics, portraits, camera.
//
//   import { attachAnim } from './anim/index.js';
//   const anim = attachAnim(window.anime);      // idempotent: registers its hooks once, returns the API
//   anim.pose(p, 'handsUpWide', 3.3, { gameplay: true });   anim.react.stunned(victim, 2);   anim.playCine({...})
//
// The hooks it registers on anime.hooks (main.js extension points; nothing in main.js is edited):
//   frame(dt, sdt)    pose clocks (sim or real), reaction marks, the cinematic (real dt), the camera; new-game cleanup
//   freeze(dt)        the running cinematic's sim speed (1 when none)
//   camera(f, dt)     focus / widen / cuts / impulses
//   draw.under        swaps each posed athlete for its render proxy IN the group's rigs array (kept LAST in the
//                     list so other under-hooks see the real athletes); draw.over puts the real ones back FIRST
//                     (and draws the stun marks)
//   draw.air          the cinematic's 'air' shots;  draw.screen: its 'world' shots;  post: punch-in + 'top' shots
// main.js integration that would make it complete (lead): see docs/anime/anim.md s.9 (the shadow pass reading
// anim.rigFor, a hook call on new game).
// Volume II (directive 08): timeline.js (structured multi-participant timelines on SIM time; its director hooks
// freeze + inputs), present.js (the presentation kit's passes), templates.js (awakening, multiDefenderUltimate,
// contactDunk, oop, reaction), poses2.js (directional poses for the new moves). docs/anime/anim.md s.11.
// Directive 09 (A08): ragdoll.js, the dunk knockback's procedural ragdoll pose, driven each frame from the sim's
// ragdoll state (docs/anime/play-dunk-impact.md §6).
// Volume III (directive 10): templates3.js (presentation-only Awakenings + ultimates driven by sim events, cineSync),
// dribble3.js (the dribble segment library, ball attached across segments), poses3.js (releases, dunks, Sky Leap,
// the Golden Eye lunge), smear.js (smears, the route ghost, the light glint). docs/anime/anim.md s.13.
import * as poseLib from './pose.js';
import * as react from './react.js';
import * as cine from './cine.js';
import * as camera from './camera.js';
import { drawPortrait, drawPanelFrame, speedLines } from './portrait.js';
import { fxSettings } from './util.js';
import { directorFor, createDirector, safeSpot, safeSpots, pointOf, moveBody, BOUNDS } from './timeline.js';
import * as present from './present.js';
import * as templates from './templates.js';
import { POSES2 } from './poses2.js';
import * as templates3 from './templates3.js';
import * as dribble3 from './dribble3.js';
import { POSES3, vary, varied } from './poses3.js';
import * as smear from './smear.js';
import { tickRagdolls, clearRagdolls } from './ragdoll.js';
import * as hd from './hd/index.js';

let API = null;
const TL_SKIP = new Set(['KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG', 'Space', 'Enter', 'NumpadEnter']);

export function attachAnim(anime) {
  if (!anime) throw new Error('attachAnim: pass window.anime');
  if (anime.anim && anime.anim.__attached) return anime.anim;
  const H = anime.hooks;
  camera.bindCamera(anime); cine.bindCine(anime); present.bindPresent(anime); hd.bindHD(anime);
  // volume II timelines: the page's director presents (holds freeze the sim, shots draw); the Styles get the same
  // director from directorFor(layer.hooks) (anime.hooks is the layer's hooks)
  // A networked room (anime.room; net/room.js, net-main.js): the director on the layer's hooks is the ROOM's - it never
  // presents, its timelines are the sim's (Copy Chain, the Emperor's ultimate) and their holds are the room's own tick
  // holds, the same on the server and every replica. So this page presents on a director of its OWN: what a Style's
  // cine plays with anim.play (an awakening cutscene) is a picture over the room's hold - it reserves nobody, moves
  // no body and adds no hold to the sim. (Played on the room's director it added a second hold on this page alone:
  // a desync at the first Copycat / Phantom / Emperor awakening.) The sim director's cues still reach the Styles'
  // fx and sfx (cue hooks only draw and play sounds).
  const roomMode = !!anime.room;
  const D = roomMode
    ? createDirector({ present: true, world: anime.world, getMatch: () => anime.match, engine: anime.layer?.engine || null,
      reserve: ({ who = [], kind } = {}) => ({ ok: true, kind, who: [...who], live: true, release() { this.live = false; } }), move: () => {} })
    : directorFor(H, { present: true, world: anime.world, getMatch: () => anime.match, engine: anime.layer?.engine || null });
  if (roomMode) {
    const SD = directorFor(H);
    try { SD.configure({ fx: (name, pl) => D.fx?.(name, pl), sfx: (name, pl) => D.sfx?.(name, pl) }); } catch { /* (no sim director) */ }
  }
  let lastMatch = anime.match;
  const swapped = [];          // [rigs, index, real] triples for the current group (draw.under -> draw.over)

  const frame = (dt, sdt) => {
    poseLib.beginRenderFrame();
    if (anime.match !== lastMatch) { lastMatch = anime.match; newGame(); }
    if (roomMode) D.step(dt, sdt);               // (its own director has no hooks of its own: stepped here)
    poseLib.tickPoses(dt, sdt, anime.world.athletes);
    tickRagdolls(anime.world.athletes);          // (directive 09: the dunk knockback's ragdoll pose, from the sim state)
    react.tickMarks(dt);
    cine.tickCine(dt);
    camera.tickCamera(dt);
    keepOrder();
  };
  const under = (ctx, rigs) => {
    swapped.length = 0;
    for (let i = 0; i < rigs.length; i++) {
      const q = poseLib.rigFor(rigs[i]);
      if (q !== rigs[i]) { swapped.push(rigs, i, rigs[i]); rigs[i] = q; }
    }
  };
  const over = (ctx, rigs, cam) => {
    react.drawMarks(ctx, rigs, cam, anime.engine.PPF || 8, 0.42);
    for (let i = 0; i < swapped.length; i += 3) swapped[i][swapped[i + 1]] = swapped[i + 2];
    swapped.length = 0;
  };
  // our under-hook runs last and our over-hook first, whoever attaches after us
  function keepOrder() {
    const u = H.draw.under, o = H.draw.over;
    if (u[u.length - 1] !== under) { const i = u.indexOf(under); if (i >= 0) u.splice(i, 1); u.push(under); }
    if (o[0] !== over) { const i = o.indexOf(over); if (i >= 0) o.splice(i, 1); o.unshift(over); }
  }
  function newGame() { D.cancelAll('new game'); cine.stopCine('new game'); poseLib.clearAll(); clearRagdolls(); react.clearMarks(); camera.cameraReset(); }

  H.frame.push(frame);
  H.freeze.push(cine.freezeHook);
  H.camera.push((f, dt) => camera.cameraHook(f, dt));
  H.draw.under.push(under); H.draw.over.unshift(over);
  H.draw.air.push((ctx, cam) => { cine.airPass(ctx, cam); present.airPass(D, ctx, cam); });
  H.draw.screen.push((ctx, W, Hh) => { cine.worldPass(ctx, W, Hh); present.worldPass(D, ctx, W, Hh); });
  H.post.push((ctx, W, Hh) => { cine.topPass(ctx, W, Hh); present.topPass(D, ctx, W, Hh); });
  // the HD cinematic layer (anim/hd, Agent 12): its own full-resolution overlay canvas above the game canvas, drawn
  // after the pixel passes; hidden (and free) when nothing plays, off with localStorage 'anime.fx' cineHD === false
  H.post.push(() => { try { hd.renderFrame(anime, D); } catch (e) { (globalThis.__reportError || console.error)(e, 'anim.hd'); } });
  addEventListener('keydown', cine.onKeyCapture, true);
  // a timeline's hold (a frozen cutscene): the same keys skip it (after 0.2 s), every key is swallowed meanwhile -
  // except the ability keys' presses, which go on to the game to be answered (request 14 s.17, as cine.onKeyCapture)
  addEventListener('keydown', (e) => {
    const tl = D.holding(); if (!tl) return;
    if (!e.repeat && TL_SKIP.has(e.code) && tl.def.skippable !== false && tl.T >= (tl.def.minSkip ?? 0.2)) tl.skip();
    if (!e.repeat && cine.PASS_KEYS.has(e.code)) return;
    if (e.code !== 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); } else tl.skip();
  }, true);
  addEventListener('blur', cine.onBlur);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cine.onBlur(); });

  API = {
    __attached: true,
    // poses
    pose: poseLib.pose, clearPose: poseLib.clearPose, clearAll: poseLib.clearAll, definePose: poseLib.definePose,
    poseNames: poseLib.poseNames, posing: poseLib.posing, currentPose: poseLib.currentPose, rigFor: poseLib.rigFor, rigsFor: poseLib.rigsFor,
    H: poseLib.H, F: poseLib.F, rel: poseLib.rel, aimAngle: poseLib.aimAngle, sideOf: poseLib.sideOf,
    // reactions
    react,
    // cinematics
    playCine: cine.playCine, cinePlaying: cine.cinePlaying, stopCine: cine.stopCine,
    // portraits
    drawPortrait, drawPanelFrame, speedLines,
    // camera
    camera: { focus: camera.focus, widen: camera.widen, release: camera.release, impulse: camera.impulse, whip: camera.whip, punch: camera.punch, punchOff: camera.punchOff, state: camera.camState },
    fxSettings, newGame,
    // volume II: timelines on sim time, the presentation kit, the templates, the new poses (docs/anime/anim.md s.11)
    // the HD cinematic layer (docs/anime/anim.md s.12): Styles register their scenes here
    hd,
    director: D, play: (def) => D.play(def), templates, safeSpot, safeSpots, pointOf, moveBody, BOUNDS, poses2: POSES2,
    // volume III (docs/anime/anim.md s.13): presentation timelines driven by sim events; one cineSync per caller
    templates3, cineSync: () => templates3.cineSync(D), dribble: dribble3.dribble, dribble3, poses3: POSES3, vary, varied, smear, B: poseLib.B,
  };
  anime.anim = API;
  return API;
}
export const anim = () => API;
