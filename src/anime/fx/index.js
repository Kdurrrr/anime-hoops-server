// fx/index.js - the anime game's VFX toolkit in one object. Nothing here touches gameplay: no fx state is read by the
// sim, the AI or the rules, and every setting (quality.js) only changes what is drawn and heard.
//
//   import { createFx, install } from './fx/index.js';
//   const fx = install(window.anime);            // registers into anime.hooks; anime.fx = fx
//   fx.burst('my.preset', x, y, z) ... (docs/anime/fx.md has every call with snippets)
//
// Clocks: game effects (particles, rings, decals, trails, lightning, afterimages, auras, delayed actions) step on SIM
// time and freeze with the sim; screen effects (impact frames, overlays, typography, shake) step on REAL time. Any
// world effect can opt into real time with { rt: true } (a cinematic's cards while the sim is frozen).
// Layers (main.js hooks.draw): ground (decals, ground rings, trails, aura Layer A, ground particles/lightning, floor
// light), under/over (per depth-sorted group: afterimages, outline, tongues, body particles), air (air trails, rings,
// particles, lightning, glows), screen (overlays, impact frames, letterbox, typography); post = shake.
import { HZ as HZ0, PPF as PPF0 } from '../../config.js';
import { Q, setFx, onFx, shakeScale, cycleQuality, DEVFX } from './quality.js';
import { Pool } from './pool.js';
import { createParticles } from './particles.js';
import { createLightning } from './lightning.js';
import { createTrails } from './trails.js';
import { createSilhouettes, createAfterimages } from './afterimage.js';
import { createOutlines } from './outline.js';
import { createShapes } from './shapes.js';
import { createGlow } from './glow.js';
import { createImpacts } from './impact.js';
import { createType } from './type.js';
import { createOverlays } from './overlay.js';
import * as overlay from './overlay.js';
import { createAuras } from './aura.js';
import { createComposer } from './compose.js';
import { createZoneAccents } from './zoneaccent.js';
import { playSfx, setEar, hookGesture, initSfx } from './sfx.js';
import { createV2 } from './v2.js';
import { createV3 } from './v3.js';
import { createV4 } from './v4.js';
import { installDunkFx } from './dunk/index.js';
import { installShotFx } from './shot/index.js';

export { definePreset, PRESETS, rampOf } from './particles.js';
export { defineSfx, playSfx, setEar, initSfx } from './sfx.js';
export { LEVELS } from './aura.js';
export { textSprite } from './type.js';
export { drawGlyph } from './shapes.js';
export { glowDisc } from './glow.js';
export { Q, setFx, onFx, shakeScale, cycleQuality } from './quality.js';
export { overlay };
export { defineV, goldLayer, LAYERS, KINDS } from './v2.js';
export { dOf, dPx, D0, SIZES } from './dscale.js';
export { emperorProfile, copycatProfile, giantProfile, phantomProfile, profile2, GIANT_PALETTES, GIANT_CONFIG, EMPEROR_VISION_PALETTES, ACCENT_OF } from './profiles2.js';
export { cineScale, motionScale, dunkQ } from './quality.js';
export { installDunkFx } from './dunk/index.js';
// fx3 (directive 10): the volume III profiles, materials, the stolen overlay, the cue registry (docs/anime/fx.md s.17)
export { createV3, PASS_TRAILS } from './v3.js';
export { profile3, PROFILE3_IDS, ZONE3_IDS, ZONE_LOOK, PAL3, ACCENT3 } from './profiles3.js';
export { MATERIALS, MATERIAL_IDS, defineMat } from './materials.js';
export { corrupt, overlayActs, signatureOf, CORRUPT_PAL } from './corrupt.js';
export { createCues, modeOf } from './cues.js';

export function createFx({ getCam, getW = () => 480, getH = () => 270, ctx = null, lctx = null, PPF = PPF0, HZ = HZ0, drawPlayers = null, getBalls = null, seed } = {}) {
  const sh = { amp: 0, decay: 0, x: 0, y: 0, kx: 0, ky: 0, ox: 0, oy: 0 }, hs = { t: 0 };
  const core = {
    PPF, HZ, Q, ctx, lctx, drawPlayers, fx: null,
    get cam() { return getCam(); },
    shake(amp, dur = 0.2) { const s = shakeScale(); if (s <= 0 || amp <= 0) return; const a = Math.min(6, amp * s); if (a > sh.amp) { sh.amp = a; sh.decay = a / Math.max(0.05, dur); } },
    kick(dx, dy) { const s = shakeScale(); if (s <= 0) return; sh.kx += dx * s; sh.ky += dy * s; },
    hitStop(sec) { hs.t = Math.max(hs.t, Math.min(0.2, sec)); },
  };
  const sil = createSilhouettes(core);
  const particles = createParticles(core), lightning = createLightning(core), trails = createTrails(core);
  const afterimages = createAfterimages(core, sil), outlines = createOutlines(core, sil), shapes = createShapes(core);
  const glow = createGlow(core), impacts = createImpacts(core, sil), type = createType(core), overlays = createOverlays(core);
  // request 14 s.14: the per-athlete composition of auras (primary Style aura > Zone accents > ability > Awakening >
  // ultimate, within a budget per quality: compose.js)
  const compose = createComposer(core);
  const auras = createAuras(core, { particles, lightning, trails, afterimages, outlines, shapes, glow, compose, play: (a, at, who, au) => play(a, at, who, au) });
  // fx2 (directive 08): D unit, 12 layers, primitives, path trails, 3-timescale auras, mist, the volume II profiles
  const v2 = createV2(core, {
    seed, getW, getH, getBalls,
    afterimage: (p, col, o) => afterimages.afterimage(p, col, o),
    renderSil: (x, p, col, out) => sil.render(x, p, col, out),
    classicAura: (p, prof, level) => auras.attach(p, prof, level),
    classicPlay: (a, at, who, au, rt) => play(a, at, who, au, rt),
    compose,
  });
  // fx3 (directive 10): the volume III auras, trails, route ribbon, cosmic backdrop, stolen overlay, cue registry
  const v3 = createV3(v2, core, { afterimage: (p, col, o) => afterimages.afterimage(p, col, o) });
  // fx4 (anime-34, Styles vol IV): forms, props, clones / actors, tethers, challenge prompts, observer effects - drawn
  // from the play layer's records (docs/anime/styles4-core.md s.13); setSources points it at the page's play / layer
  const src4 = { play: () => null, layer: () => null };
  const v4 = createV4(core, { sil, getPlay: () => src4.play(), getLayer: () => src4.layer() });
  v4.setSources = (play, layer) => { src4.play = play; src4.layer = layer; };
  // request 14 s.14: Zone accent kinds (zoneaccent.js) - activation, persistent accent, qualifying-event feedback and
  // expiration for every worn Zone, whatever the wearer's Style
  const zones = createZoneAccents(core, {
    compose, afterimage: (p, col, o) => afterimages.afterimage(p, col, o), observerVisible: (p) => v2.observerVisible(p),
    athletes: () => v2.listAthletes(), layer: () => src4.layer(),
  });

  // ---------------------------------------------------------------- actions (reactions, choreography)
  const BO = { n: 0, dir: 0, spread: undefined, speed: 1, up: 1, scale: 1, life: 1, vx: 0, vy: 0, vz: 0, r: undefined, anchor: null, owner: null, rt: false, layer: undefined, ramp: undefined, z: 0 };
  const pending = new Pool(() => ({ act: null, x: 0, y: 0, z: 0, dir: 0, speed: 0, who: null, aura: null, t: 0, rt: false }), 96);
  const dirOf = (d, at) => (typeof d === 'number' ? d : d === 'back' ? (at.dir || 0) + Math.PI : d === 'left' ? (at.dir || 0) - Math.PI / 2 : d === 'right' ? (at.dir || 0) + Math.PI / 2 : d === 'random' ? Math.random() * Math.PI * 2 : at.dir || 0);
  // play(actions, at = {x, y, z, dir}, who = athlete, aura) - see aura.js header for the action list
  function play(acts, at, who = null, aura = null, rt = false) {
    if (!acts) return;
    if (!Array.isArray(acts)) acts = [acts];
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      if (a.chance != null && Math.random() > a.chance) continue;
      if (a.at > 0) {
        const q = pending.get();
        if (!q) continue;
        q.act = a; q.x = at.x; q.y = at.y; q.z = at.z || 0; q.dir = at.dir || 0; q.speed = at.speed || 0; q.who = who; q.aura = aura; q.t = a.at; q.rt = rt || !!a.rt;
        continue;
      }
      run(a, at, who, aura, rt || !!a.rt);
    }
  }
  function run(a, at, who, aura, rt) {
    const x = at.x + (a.dx || 0), y = at.y + (a.dy || 0), z = (at.z || 0) + (a.dz || 0), dir = dirOf(a.dir, at);
    if (a.burst) {
      BO.n = a.n; BO.dir = dir; BO.spread = a.spread; BO.speed = a.speed || 1; BO.up = a.up || 1; BO.scale = a.scale || 1; BO.life = a.life || 1;
      BO.vx = a.inherit && at.speed ? Math.cos(at.dir || 0) * at.speed * a.inherit : 0; BO.vy = a.inherit && at.speed ? Math.sin(at.dir || 0) * at.speed * a.inherit : 0; BO.vz = 0;
      BO.r = a.r; BO.anchor = a.layer === 'body' ? who : null; BO.owner = null; BO.rt = rt; BO.layer = a.layer; BO.ramp = a.ramp; BO.z = a.z || 0;
      particles.burst(a.burst, x, y, z, BO);
    }
    if (a.ring) { const r = shapes.ring(x, y, z + (a.ring.z || 0), a.ring); if (r) { if (typeof a.ring.dir !== 'number') r.dir = dirOf(a.ring.dir, at); r.rt = rt || !!a.ring.rt; } }
    if (a.pulses) shapes.pulses(x, y, z + (a.pulses.z || 0), a.pulses);
    if (a.decal) { const d = shapes.decal(a.decal, x, y, a); if (d && a.alongDir) d.rot = dir + (a.decal === 'streak' ? Math.PI : 0); }
    if (a.bolt) { const L = a.bolt.len || 3, dz = a.bolt.dz ?? 0; lightning.bolt({ x, y, z: z + (a.bolt.z0 ?? 2) }, { x: x + Math.cos(dir) * L, y: y + Math.sin(dir) * L, z: z + dz }, { rt, ...a.bolt }); }
    if (a.crawl) lightning.crawl(x, y, { rt, ...a.crawl, dir: a.crawl.dir != null ? dirOf(a.crawl.dir, at) : undefined });
    if (a.strike) lightning.strike(x, y, { rt, ...a.strike });
    if (a.arcs && who) lightning.arcs(who, { n: a.arcs, rt, ...(a.arcOpts || {}) });
    if (a.glow) { const g = glow.glow(x, y, z + (a.glow.z || 0), a.glow); if (g) g.rt = rt; }
    if (a.impact) impacts.impact({ x, y, z, ...a.impact, who: a.impact.who === 'self' ? (who ? [who] : null) : a.impact.who });
    if (a.shake) core.shake(a.shake, a.shakeDur || 0.18);
    if (a.kick) core.kick(Math.cos(dir) * a.kick, Math.sin(dir) * a.kick);
    if (a.text) {
      const k = a.as || 'stamp';
      if (k === 'label') type.label(a.text, x, y, z + (a.tz ?? 7), a);
      else if (k === 'title') type.title(a.text, a);
      else if (k === 'move') type.moveName(a.text, a);
      else if (k === 'banner') type.banner(a.text, a);
      else type.stamp(a.text, x, y, z + (a.tz ?? 6), a);
    }
    if (a.sfx) playSfx(a.sfx, a.sfxAt === 'screen' ? null : x, a.sfxAt === 'screen' ? null : y, a.sfxOpts || a);
    if (a.afterimage && who) afterimages.afterimage(who, a.afterimage, a);
    if (a.pulse && aura) aura.pulse(a.pulse);
    if (a.flash && aura) aura.flash(a.flash, a.flashDur || 0.15);
    if (a.overlay) overlays.screen(a.overlay, a);
    if (a.fn) a.fn({ x, y, z, dir }, who, aura);
  }
  function updatePending(dtR, dtS) {
    for (let i = pending.n - 1; i >= 0; i--) {
      const q = pending.items[i];
      q.t -= q.rt ? dtR : dtS;
      if (q.t > 0) continue;
      const a = q.act, who = q.who, au = q.aura, rt = q.rt;
      PA.x = q.x; PA.y = q.y; PA.z = q.z; PA.dir = q.dir; PA.speed = q.speed;
      q.act = q.who = q.aura = null; pending.kill(i);
      run(a, PA, who, au, rt);
    }
  }
  const PA = { x: 0, y: 0, z: 0, dir: 0, speed: 0 };

  // ---------------------------------------------------------------- per frame
  // stats: smoothed ms per stage, and frameMs = everything fx did in the last whole frame (update + all draws)
  const stats = { update: 0, ground: 0, under: 0, over: 0, air: 0, screen: 0, post: 0, frames: 0, frameMs: 0 };
  let acc = 0;
  const T = (k, t0) => { const ms = performance.now() - t0; stats[k] = stats[k] * 0.9 + ms * 0.1; acc += ms; };
  let underAcc = 0, overAcc = 0;
  function update(dtR, dtS) {
    stats.frameMs = acc; acc = 0;
    const t0 = performance.now();
    stats.under = stats.under * 0.9 + underAcc * 0.1; stats.over = stats.over * 0.9 + overAcc * 0.1;
    underAcc = overAcc = 0;
    stats.frames++;
    hs.t = Math.max(0, hs.t - dtR);
    sh.amp = Math.max(0, sh.amp - sh.decay * dtR);
    const kk = Math.exp(-16 * dtR); sh.kx *= kk; sh.ky *= kk;
    if (Math.abs(sh.kx) < 0.5) sh.kx = 0; if (Math.abs(sh.ky) < 0.5) sh.ky = 0;
    sh.x = sh.amp > 0 ? Math.round((Math.random() - 0.5) * 2 * sh.amp) : 0; sh.y = sh.amp > 0 ? Math.round((Math.random() - 0.5) * 2 * sh.amp) : 0;
    sh.ox = sh.x + Math.round(sh.kx); sh.oy = sh.y + Math.round(sh.ky);
    updatePending(dtR, dtS);
    compose.resolve();                   // last frame's requests -> this frame's shares (compose.js)
    auras.update(dtR, dtS);
    v2.update(dtR, dtS);                 // after the classic auras: fx2 auras steer their classic base
    zones.update(dtR, dtS);
    v4.update(dtR);
    outlines.update(dtR, dtS);
    afterimages.update(dtR, dtS);
    trails.update(dtR, dtS);
    particles.update(dtR, dtS);
    lightning.update(dtR, dtS);
    shapes.update(dtR, dtS);
    glow.update(dtR, dtS);
    impacts.update(dtR); type.update(dtR); overlays.update(dtR);
    T('update', t0);
  }
  const toCam = (c) => { const cam = getCam(); c.setTransform(1, 0, 0, 1, -cam.x, -cam.y); };
  const toScreen = (c) => c.setTransform(1, 0, 0, 1, 0, 0);
  // (request 14 s.22) the dev panel's switches (quality.js DEVFX): all on unless the dev panel turned one off; only
  // the draw is skipped, every effect still steps, so a switch back on shows them where they are
  const on = (k) => DEVFX[k] !== false;
  function draw(layer, c = ctx, a1, a2) {
    const t0 = performance.now();
    const AU = on('aura'), PT = on('particles'), TR = on('trails');
    switch (layer) {
      case 'ground': {
        toCam(c); if (lctx) toCam(lctx);
        afterimages.suppressEngine();
        v2.draw('env', c); v2.draw('decal', c); toCam(c);
        shapes.draw(c, 'ground');
        if (TR) trails.draw(c, 'ground');
        v2.draw('shadow', c); toCam(c);
        if (AU) { auras.drawGround(c, lctx); zones.draw('ground', c); }
        if (PT) particles.draw(c, 'ground');
        lightning.draw(c, 'ground');
        if (AU) { v2.draw('groundAura', c); toCam(c); }
        v4.draw('ground', c); toCam(c);
        T('ground', t0);
        break;
      }
      case 'under': {                                    // a1 = rigs of this depth group
        toCam(c);
        if (TR) afterimages.draw(c, a1);
        outlines.draw(c, a1);
        if (AU) auras.drawTongues(c, a1, false);
        if (PT) particles.draw(c, 'body', a1, false);
        v2.draw('lower', c, a1, false); if (AU) v2.draw('bodyAura', c, a1, false);
        toCam(c); v4.draw('under', c, a1);
        toScreen(c);
        { const ms = performance.now() - t0; underAcc += ms; acc += ms; }
        break;
      }
      case 'over': {
        toCam(c);
        if (AU) { auras.drawTongues(c, a1, true); zones.draw('over', c, a1); }
        if (PT) particles.draw(c, 'body', a1, true);
        if (AU) v2.draw('bodyAura', c, a1, true);
        v2.draw('fore', c, a1, true);
        toCam(c); v4.draw('over', c, a1);
        toScreen(c);
        { const ms = performance.now() - t0; overAcc += ms; acc += ms; }
        break;
      }
      case 'air': {
        toCam(c);
        if (TR) trails.draw(c, 'air');
        shapes.draw(c, 'air');
        if (PT) particles.draw(c, 'air');
        lightning.draw(c, 'air');
        if (AU) { zones.draw('air', c); toCam(c); }
        v2.draw('air', c); toCam(c);
        v4.draw('air', c); toCam(c);
        if (lctx && on('lighting')) { toCam(lctx); glow.draw(lctx); }
        T('air', t0);
        break;
      }
      case 'screen': {                                   // a1 = W, a2 = H
        toScreen(c);
        const W = a1 ?? getW(), H = a2 ?? getH();
        v4.draw('screen', c, W, H); toScreen(c);
        overlays.draw(c, W, H, false);
        v2.draw('screen', c); toScreen(c);
        impacts.draw(c, W, H);
        overlays.draw(c, W, H, true);
        type.draw(c, W, H);
        c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        T('screen', t0);
        break;
      }
      default: break;
    }
  }
  // the camera shake / kick: the finished frame shifted by whole pixels (real time, so it plays through a freeze)
  function post(c, W, H) {
    const dx = sh.ox, dy = sh.oy;
    if (!dx && !dy) return;
    toScreen(c);
    c.drawImage(c.canvas, dx, dy);
    c.fillStyle = '#0e0c18';
    if (dx > 0) c.fillRect(0, 0, dx, H); else if (dx < 0) c.fillRect(W + dx, 0, -dx, H);
    if (dy > 0) c.fillRect(0, 0, W, dy); else if (dy < 0) c.fillRect(0, H + dy, W, -dy);
  }

  const fx = {
    core, stats, Q, setFx, onFx, cycleQuality, overlay,
    // particles
    burst: particles.burst, emitter: particles.emitter,
    // lightning
    bolt: lightning.bolt, arcs: lightning.arcs, crawl: lightning.crawl, strike: lightning.strike,
    // trails, afterimages, outline
    trail: trails.trail, afterimage: afterimages.afterimage, afterimages: afterimages.afterimages, outline: outlines.outline,
    // shapes, decals, light
    ring: shapes.ring, pulses: shapes.pulses, decal: shapes.decal, glow: glow.glow,
    // impact frames, camera
    impact: impacts.impact, shake: core.shake, kick: core.kick, hitStop: core.hitStop, get frozen() { return hs.t > 0; },
    // type, overlays
    title: type.title, moveName: type.moveName, stamp: type.stamp, label: type.label, banner: type.banner, screen: overlays.screen,
    // auras
    aura: auras.attach, auraOf: auras.of, auras: auras.list,
    // audio
    sfx: playSfx, initSfx,
    // choreography
    play,
    // fx2 (directive 08): fx.v2.aura / impact / trail / burst / mist / play ... (docs/anime/fx.md s.15)
    v2,
    // fx3 (directive 10): fx.v3.aura / route / cosmic / cues ... (docs/anime/fx.md s.17)
    v3,
    // fx4 (anime-34): fx.v4.registerProp / stats (docs/anime/styles4-core.md s.13)
    v4,
    // request 14 (s.13-14): the composition of auras and the Zone accent kinds (docs/anime/fx.md s.18)
    compose, zones,
    update, draw, post,
    counts() { return { particles: particles.count, dropped: particles.dropped, bolts: lightning.count, trails: trails.count, ghosts: afterimages.count, outlines: outlines.count, shapes: shapes.count, glows: glow.count, impacts: impacts.count, type: type.count, overlays: overlays.count, auras: auras.count, tongues: auras.tongues, pending: pending.n }; },
    clear() { zones.clear(); compose.clear(); v4.clear(); v2.clear(); auras.clear(); particles.clear(); lightning.clear(); trails.clear(); afterimages.clear(); outlines.clear(); shapes.clear(); glow.clear(); impacts.clear(); type.clear(); overlays.clear(); pending.clear(); hs.t = 0; sh.amp = sh.kx = sh.ky = 0; },
    install: null, uninstall: null,
  };
  core.fx = fx;

  // ---------------------------------------------------------------- hooks
  let installed = null, offZones = null;
  fx.install = (anime) => {
    if (installed) return fx;
    const H = anime.hooks, reg = [];
    const add = (list, f) => { list.push(f); reg.push([list, f]); };
    add(H.frame, (dt, sdt) => { if (anime.ear) setEar(anime.ear.x, anime.ear.y); update(dt, sdt); });
    add(H.draw.ground, (c) => draw('ground', c));
    add(H.draw.under, (c, rigs) => draw('under', c, rigs));
    add(H.draw.over, (c, rigs) => draw('over', c, rigs));
    add(H.draw.air, (c) => draw('air', c));
    add(H.draw.screen, (c, W, H2) => draw('screen', c, W, H2));
    add(H.freeze, () => (hs.t > 0 ? 0 : 1));
    add(H.post, (c, W, H2) => { const t0 = performance.now(); post(c, W, H2); T('post', t0); });
    hookGesture();
    offZones = anime.layer && anime.layer.bus ? zones.bind(anime.layer.bus) : null;
    installed = reg;
    anime.fx = fx;
    return fx;
  };
  fx.uninstall = () => {
    if (!installed) return;
    if (offZones) { offZones(); offZones = null; }
    for (const [list, f] of installed) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); }
    installed = null; fx.clear();
  };
  return fx;
}

// the usual way in: build from the page's window.anime and register into its hooks (idempotent)
export function install(anime = window.anime) {
  if (anime.fx) return anime.fx;
  const fx = createFx({
    getCam: () => anime.cam, getW: () => anime.W, getH: () => anime.H, ctx: anime.ctx, lctx: anime.lctx,
    PPF: anime.engine?.PPF ?? PPF0, drawPlayers: anime.engine?.drawPlayers, getBalls: () => anime.balls,
  });
  fx.v2.setAthletes(() => anime.world?.athletes);
  // (q14) where a live cinematic has slid the body (the render proxy's own point): the aura follows it
  fx.core.rigOf = (p) => anime.anim?.rigFor?.(p) ?? p;
  fx.v4.setSources(() => anime.play ?? null, () => anime.layer ?? null);
  fx.install(anime);
  // fx3: the per-prefix cue registry listens to the Styles bus, so a borrowed or stolen move draws its origin's effects
  try {
    const L = anime.layer;
    if (L && L.bus) {
      const off = fx.v3.cues.bind(L.bus, (p) => L.styleOf?.(p)?.id ?? null);
      const un = fx.uninstall;
      fx.uninstall = () => { off(); un(); };
    }
  } catch (e) { console.warn('fx: fx3 cues not bound', e); }
  // directive 09 (A09): the destructive dunk impact - craters, shockwaves, debris, camera, impact frames, the layered
  // boom. Listens to the play bus ('play:dunk.impact'); anime.fx.dunk.test({ tier, style }) fires a synthetic one.
  try {
    const dunk = installDunkFx(anime, { fx });
    fx.dunk = dunk;
    const un = fx.uninstall, cl = fx.clear;
    fx.uninstall = () => { dunk.uninstall(); fx.dunk = null; un(); };
    fx.clear = () => { cl(); dunk.clear(); };
  } catch (e) { console.warn('fx: dunk impact not installed', e); }
  // the made-shot wave (the user's request 2026-12-05): a lightning bolt on the shooter and on the rim, and wind rings
  // for 'play:shot.impact' (play/shotwave.js); anime.fx.shot.test({ cls: 'three', style }) fires a synthetic one
  try {
    const shot = installShotFx(anime, { fx });
    fx.shot = shot;
    const un = fx.uninstall, cl = fx.clear;
    fx.uninstall = () => { shot.uninstall(); fx.shot = null; un(); };
    fx.clear = () => { cl(); shot.clear(); };
  } catch (e) { console.warn('fx: shot wave not installed', e); }
  return fx;
}
