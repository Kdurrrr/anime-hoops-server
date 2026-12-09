// FETCH presentation (request 11 §13 "VFX"): dark green, desaturated forest green, black, pale green-white impact
// highlights. The look is ANIMAL MOVEMENT - a compressed ground pulse and a short dust spray at the push-off, a narrow
// green-white streak, a curved translucent ribbon and two or three of his own afterimages through the dive, a compact
// flash when the hands take the ball, dust spread along the landing; the euro step's curved ribbon and plant sparks,
// a thin bright trail on the floater. No creature is drawn: the predator is in how he moves. Presentation only: it
// listens to the 'fetch:*' bus events and draws through fx3 (v3.aura with this Style's own profile object, ghosts,
// pass trails, the cue registry), plays the real player's poses and the sounds. Nothing here is read by the sim.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C, DIVE, CATCH, FLOATER } from './config.js';

const CHEST = 2.6;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('fetch.mote', 'ember', { colors: [C.pale, C.forest, C.main], up: [0.3, 0.8] });
  defineMat('fetch.spark', 'spark', { colors: [C.core, C.pale, C.main], speed: [3, 6] });
  defineMat('fetch.dust', 'smoke', { colors: ['#b0a898', '#857d70', '#5a544a'], alphaMax: 0.34, up: [0.15, 0.4] });
  defineMat('fetch.smoke', 'smoke', { colors: [C.deep, C.black, '#1a2a1e'], alphaMax: 0.28, up: [0.05, 0.2] });
  defineMat('fetch.streak', 'streak', { colors: [C.core, C.pale, C.main] });
  defineV('fetch.pulse', { kind: 'shock', colors: [C.pale, C.main, C.deep], core: C.core, life: [0.18, 0.24], size: [0.7, 0.9], sizeCurve: 'easeOut', w: 0.06, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('fetch.ring', { kind: 'shock', colors: [C.core, C.pale, C.main], core: C.core, life: [0.2, 0.26], size: [0.8, 1], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('fetch.kick', { kind: 'shard', colors: ['#b0a898', '#857d70', C.forest], edge: '#cfc8b8', life: [0.2, 0.34], size: [0.02, 0.04], aspect: [0.5, 0.8], speed: [2, 5], up: [0.5, 1.6], spin: [3, 7], drag: 2.4, gravity: 6, alpha: 'hold', layer: 'air' });
  defineV('fetch.smear', { kind: 'smear', colors: [C.pale, C.main, C.deep], life: [0.14, 0.2], size: [0.22, 0.3], len: [0.8, 1.2], stretch: 0.035, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('fetch.arc', { kind: 'arc', colors: [C.pale, C.main], life: [0.22, 0.3], size: [0.7, 0.9], span: 1.4, w: 0.02, spin: [4, 6], alpha: 'bell', layer: 'air' });
  defineV('fetch.flick', { kind: 'flare', colors: [C.core, C.pale], core: '#ffffff', life: [0.06, 0.09], size: [0.16, 0.24], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('fetch.chip', { kind: 'shard', colors: [C.core, C.pale, C.main], edge: C.core, life: [0.2, 0.32], size: [0.025, 0.045], aspect: [0.3, 0.5], speed: [2.5, 5], up: [0.5, 1.4], spin: [5, 9], drag: 2.6, gravity: 4, alpha: 'hold', layer: 'air' });
  defineV('fetch.claw', { kind: 'shard', colors: [C.pale, C.main, C.black], edge: C.core, life: [0.16, 0.24], size: [0.06, 0.09], aspect: [0.12, 0.18], speed: [3, 6], up: [0, 0.4], spin: [0, 1], drag: 4, gravity: 0, alpha: 'hold', layer: 'air' });
}

function profile(awake = false) {
  return {
    id: awake ? 'fetch.awake' : 'fetch', blend: 3, restrain: 1.25, style: 'fetch', palette: C, awakened: awake,
    clocks: { fast: 7, med: 1.2, slow: 0.22, slowDepth: 0.18, expand: 0.03 },
    // (q14) the spatial family as claw marks: short, slightly curved tears that open low round him and close fast,
    // pale lips on a black void (no drawn animal; the old dark smoke at the feet read as a blob and is gone)
    family: { type: 'spatial', seams: [1, awake ? 3 : 2], seamLen: [0.7, awake ? 1.3 : 1.0], curve: 0.15, life: [0.35, 0.6], r: 1.0, h: [0.15, 0.7], open: awake ? 3 : 2, refract: 0, layers: 1, sides: 0, spin: 0, fill: 0, compress: 0,
      cols: [C.pale, C.black, C.deep], front: 0.5 },
    states: { idle: 0.25, walk: 0.4, dribble: 0.5, sprint: 0.9 },
    base: {
      // (q14 climax pass) no dark outline: the outline layer is cut from the REAL body, so in the Awakening (the posed
      // body crouched on all fours, the real one standing) it showed as a flat dark-green mass behind him - the "blob"
      // low, thin green flame tongues (awake: more of them; the dark pressure is the low smoke at his feet - dark
      // tongues on the body read as a blob at this scale)
      tongues: [{ variant: awake ? 'flame' : 'pressure', rate: [0.5, awake ? 2.5 : 1.5], max: [1, awake ? 2 : 1], len: [0.3, awake ? 0.8 : 0.6], w: [1, 1], life: [0.14, 0.24], cols: awake ? [C.pale, C.main, C.forest] : [C.pale, C.forest, C.main], rise: 0.6, bend: 0.8, spread: 0.6, curl: 0.4, stretch: 0.3, h: [0.1, 0.7], front: 0.2 }],
      light: { col: C.main, r: [0.8, 1.6], k: [0.05, awake ? 0.22 : 0.14] },
    },
    comps: [
      { type: 'emit', def: 'fetch.mote', rate: [0.3, awake ? 5 : 2], at: 'feet', clock: 'med' },
    ],
    // a curved translucent ribbon (the dive, the euro step): dark green with a pale edge, short-lived
    trail: { style: 'ribbon', joint: 'body', cols: [C.pale, C.main, C.forest, C.deep], core: C.pale, edge: C.deep, width: awake ? 0.22 : 0.16, life: 0.3, minSpeed: 7, maxSpeed: 22, blend: 'alpha', k: [0.15, 0.8] },
    motion: {
      accel: { thr: 26, every: 0.16, acts: [{ v: 'fetch.smear', n: 1, dir: 'with' }, { v: 'fetch.dust', n: 2, z: 0.1 }] },
      tear: { thr: 2.5, minSpeed: 7, every: 0.18, acts: [{ v: 'fetch.arc', n: 1, z: 1 }] },
    },
    react: { footPlant: [{ v: 'fetch.dust', n: 1, z: 0.1 }], hardStop: [{ v: 'fetch.ring', scale: 0.6 }] },
    impacts: {
      crouch: [{ v: 'fetch.pulse', scale: 0.5 }, { v: 'fetch.dust', n: 2, z: 0.1 }],
      dive: [{ v: 'fetch.pulse', scale: 0.8 }, { v: 'fetch.kick', n: 11, z: 0.1 }, { v: 'fetch.smear', n: 1, dir: 'with' }],
      grab: [{ v: 'fetch.flick', n: 1, z: 1.6 }, { v: 'fetch.chip', n: 5, z: 1.4 }],
      land: [{ v: 'fetch.dust', n: 5, z: 0.1 }, { v: 'fetch.kick', n: 6, z: 0.1 }],
      miss: [{ v: 'fetch.dust', n: 2, z: 0.1 }],
      plant: [{ v: 'fetch.spark', n: 4, z: 0.1 }, { v: 'fetch.dust', n: 1, z: 0.1 }],
      step2: [{ v: 'fetch.smear', n: 1, dir: 'with' }, { v: 'fetch.arc', n: 1, z: 1.2 }, { v: 'fetch.spark', n: 5, z: 0.1 }],
      release: [{ v: 'fetch.flick', n: 1, z: 7 }, { v: 'fetch.mote', n: 4, z: 6.5 }],
      make: [{ v: 'fetch.ring', scale: 0.7 }, { v: 'fetch.mote', n: 5, z: 0.2 }],
      lock: [{ v: 'fetch.flick', n: 1, z: CHEST }],
      launch: [{ v: 'fetch.pulse', scale: 1 }, { v: 'fetch.kick', n: 12, z: 0.1 }, { v: 'fetch.smear', n: 1, dir: 'with' }, { v: 'fetch.claw', n: 3, z: 1.2 }],
      snatch: [{ v: 'fetch.flick', n: 1, z: 2 }, { v: 'fetch.chip', n: 9, z: 2 }, { v: 'fetch.ring', scale: 0.6 }, { shake: 0.5 }],
      skid: [{ v: 'fetch.dust', n: 6, z: 0.1 }, { v: 'fetch.kick', n: 8, z: 0.1 }, { v: 'fetch.ring', scale: 0.8 }],
      awaken: [{ v: 'fetch.pulse', scale: 1.4 }, { v: 'fetch.claw', n: 5, z: 1.4 }, { v: 'fetch.dust', n: 2, z: 0.1 }, { shake: 0.8 }],
    },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const PROF = profile(false), PROFA = profile(true);
  const isFetch = (p) => layer.styleOf?.(p)?.id === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0, dir = null) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: dir ?? p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: dir ?? 0 } : null);
  const anim = anime.anim;
  const pose = (p, name, dur, o) => { try { anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const ghosts = (p, o) => { try { v3?.ghosts?.(p, o); } catch { /* (no ghosts) */ } };
  const trail = (ball, o) => { try { return v3?.passTrail?.(ball, 'gold', o) || null; } catch { return null; } };
  const lines = (at, o) => { try { v3?.speedLines?.(at, o); } catch { /* (none) */ } };
  const label = (p, text, pal = [C.core, C.main]) => { if (vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const FLOAT_TRAIL = { style: 'blade', cols: [C.core, C.pale, C.main], core: '#ffffff', width: 0.06, life: 0.22 };

  // ------------------------------------------------------------ the aura: hint; active while a dive runs; awakened
  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isFetch(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.style === ID || /^fetch\./.test(x.ab.id));
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'fetch fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'fetch:dive':
        if (s === 'crouch') { play('crouch', pt(p)); pose(p, 'skyCrouch', DIVE.crouch + 0.06); sfx('fetch.load', p, { v: 0.6 }); }
        else if (s === 'dive') {
          play('dive', pt(p, 0, e.heading)); pose(p, 'lungeSnatch', DIVE.maxDur);
          lines(pt(p, 1.2, e.heading + Math.PI), { n: 6, col: C.pale, core: C.core, len: 1.4, r: 0.8, life: 0.2 });
          ghosts(p, { col: C.main, every: 0.09, life: 0.22, dur: DIVE.maxDur * 0.8, max: 3 }); sfx('fetch.push', p, { v: 0.7 });
        } else if (s === 'catch') { play('grab', pt(p)); sfx('fetch.grab', p, { v: 0.8 }); }
        else if (s === 'miss') play('miss', pt(p));
        else if (s === 'roll') { play('land', pt(p, 0, e.heading)); pose(p, 'r.getup', DIVE.roll + DIVE.recover + 0.05, { dur: DIVE.roll + DIVE.recover }); sfx('fetch.thud', p, { v: 0.6 }); sfx('fetch.roll', p, { v: 0.5 }); }
        break;
      case 'fetch:floater':
        if (s === 'step1') { play('plant', pt(p)); pose(p, 'plantCut', FLOATER.step1 + 0.04); sfx('fetch.plant', p, { v: 0.6 }); }
        else if (s === 'step2') { play('step2', pt(p)); pose(p, 'gatherBall', FLOATER.step2 + 0.04); sfx('fetch.plant', p, { v: 0.7 }); }
        else if (s === 'rise') pose(p, 'hookRelease', FLOATER.rise + 0.3);
        else if (s === 'release') { play('release', pt(p)); if (e.ball) trail(e.ball, FLOAT_TRAIL); sfx('fetch.flick', p, { v: 0.6 }); }
        else if (s === 'make') { play('make', e.at ? { x: e.at.x, y: e.at.y, z: 0, dir: 0 } : pt(p)); sfx('fetch.swish', p, { v: 0.6 }); }
        break;
      case 'fetch:catch':
        if (s === 'acquire') {
          play('lock', pt(p)); pose(p, 'anticipationCrouch', CATCH.plant + 0.05); sfx('fetch.lock', p, { v: 0.7 });
          if (e.ball) lines({ x: e.ball.x, y: e.ball.y, z: e.ball.z || 0, dir: Math.atan2(p.pos.y - e.ball.y, p.pos.x - e.ball.x) }, { n: 3, col: C.main, core: C.pale, len: 2.4, r: 0.5, life: 0.22 });
        } else if (s === 'dive') {
          play('launch', pt(p, 0, e.heading)); pose(p, 'lungeSnatch', CATCH.maxDur);
          ghosts(p, { col: C.deep, every: 0.07, life: 0.24, dur: CATCH.maxDur * 0.8, max: 3 }); sfx('fetch.push', p, { v: 0.9 });
        } else if (s === 'catch') { play('snatch', pt(p)); sfx('fetch.snatch', p, { v: 0.9 }); if (e.victim) label(e.victim, 'FETCHED', [C.core, C.main]); if (p === anime.player) fx.moveName?.('CATCH', { pal: ['#ffffff', C.main], rim: C.ink }); }
        else if (s === 'roll') { play('skid', pt(p, 0, e.heading)); pose(p, 'r.getup', CATCH.roll + CATCH.recover + 0.05, { dur: CATCH.roll + CATCH.recover }); sfx('fetch.thud', p, { v: 0.7 }); }
        break;
      case 'fetch:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
