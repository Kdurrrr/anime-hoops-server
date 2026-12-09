// RUBBERMAN presentation (request 12 §13 "VFX"): the fx2 'rubberman' aura per gear (defense: a firm dark-red outline
// and ground pressure; offense: lighter white-gold motes), the awakened form (white cloud bits shaded pale lavender,
// gold sparks), the Rubber Zone look on whoever wears it, the 'rubberman' cue handler (fx3 registry: a borrowed move
// keeps these effects), the poses on the real bodies (the gear stance, the shoulder wind-up, the torso twist, the
// punch, the calm stance, the slip, the four Liberation dribbles, the burst) and the draw hooks: the rubber arm's fist,
// cuff and red-white stretch streak over the play.tether the sim opened (fx/v4 draws the arm itself in his own skin
// tone), the Observe awareness rings, the Gum Slap swipe arc, the Liberation timing ring (one closes on him per beat,
// four pips show the progress), the floor pulses, the burst wave, the Drums crater with pale energy in its cracks, the
// Zone's stun line. Pixel art only: lines, rings, sparks, light, a fist as a small block - never a hat, an emblem, a
// face or a creature. Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, OBSERVE, LIB, DRUMS } from './config.js';
import { playOf } from './play.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, HEAD = 3.4, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const bump = (u) => Math.sin(Math.PI * clamp(u, 0, 1));
const SKIN = '#c08860', HOT = '#ffe2a8', DARK = '#5a1018', GREEN = '#7fe08a';

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('rubberman.spark', 'spark', { colors: [C.white, HOT, C.gold], speed: [2, 5] });
  defineMat('rubberman.dust', 'dust', { colors: ['#d8cfc0', '#9a9184'] });
  defineV('rubberman.air', { kind: 'streak', colors: [C.white, C.lavender], life: [0.12, 0.2], len: [0.5, 1], speed: [6, 12], dir: 'back', spread: 0.35, alpha: 'spikeFade', layer: 'air' });
  defineV('rubberman.ring', { kind: 'shock', colors: [C.white, HOT, C.red], core: C.white, life: [0.26, 0.34], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('rubberman.redRing', { kind: 'shock', colors: [C.red, C.deep, DARK], core: C.red, life: [0.22, 0.3], size: [0.9, 1.1], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('rubberman.calmRing', { kind: 'fring', gaps: 6, colors: [C.white, C.lavender], core: C.white, life: [0.5, 0.6], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('rubberman.shock', { kind: 'shock', colors: [C.white, HOT, C.gold, C.red], core: C.white, life: [0.5, 0.6], size: [3.4, 4.2], sizeCurve: 'easeOutCubic', w: 0.09, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('rubberman.wave', { kind: 'shock', colors: [C.white, C.lavender, HOT], core: C.white, life: [0.45, 0.55], size: [2.6, 3.2], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('rubberman.flash', { kind: 'flare', colors: [C.white, HOT], core: '#ffffff', life: [0.07, 0.11], size: [0.25, 0.35], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('rubberman.goldFlash', { kind: 'flare', colors: [HOT, C.gold], core: '#ffffff', life: [0.06, 0.1], size: [0.2, 0.28], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('rubberman.shard', { kind: 'shard', colors: [C.white, C.lavender, '#b8ad9c', '#6f665a'], edge: C.white, life: [0.3, 0.6], size: [0.05, 0.1], aspect: [0.3, 0.5], speed: [2, 6], up: [1, 3], spin: [3, 7], drag: 2.5, alpha: 'flickerOut', layer: 'air' });
  defineV('rubberman.ghost', { kind: 'afterimage', colors: [C.red], life: [0.18, 0.26], alphaMax: 0.45 });
  defineV('rubberman.ghostW', { kind: 'afterimage', colors: [C.white], life: [0.2, 0.3], alphaMax: 0.45 });
  defineV('rubberman.streak', { kind: 'streak', colors: [C.white, HOT, C.red], life: [0.12, 0.2], len: [0.6, 1.2], speed: [8, 14], dir: 'back', spread: 0.25, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('rubberman.gold', { kind: 'spark', colors: [C.gold, HOT, C.white], life: [0.25, 0.45], size: [0.02, 0.04], speed: [0.6, 1.6], up: [0.4, 1.2], blend: 'add', alpha: 'fadeOut', layer: 'air' });
  defineV('rubberman.cloud', { kind: 'spark', colors: [C.white, C.white, C.lavender], life: [0.4, 0.7], size: [0.04, 0.07], speed: [0.2, 0.6], up: [0.2, 0.7], alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('rubberman.mote', { kind: 'spark', colors: [C.white, C.red], life: [0.3, 0.5], size: [0.015, 0.03], speed: [0.4, 1], up: [0.4, 1], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });

  // the poses on the real bodies (visual only: the real joints never move)
  // the gear change: a quick compress and spring up; defense ends low and wide, offense light and bouncing
  definePose('rubberman.gear', { in: 0.04, out: 0.12, dur: 0.32, at(p, u, t, o, P) {
    const k = clamp(t / 0.3, 0, 1), def = o?.gear === 'defense';
    P.crouch = def ? 0.4 + 0.45 * smooth(k) : 0.75 * bump(k * 1.4) + 0.1; P.drop = 0.25 * bump(k * 2); P.wide = def ? 0.35 : 0.1; P.nod = def ? 0.3 : -0.1;
    for (const q of [-1, 1]) H(P, q, def ? 0.45 : 0.25, q * (def ? 0.75 : 0.45), def ? -0.4 : 0.2 * Math.sin(k * 12 + q), 1, 2);
  } });
  // the wind-up: the shoulder rotates back, the reaching hand cocked behind him, then thrown at the ball
  definePose('rubberman.reach', { in: 0.03, out: 0.2, dur: 0.6, at(p, u, t, o, P) {
    const s = o?.side || 1, w = o?.wind || 0.12, k = t < w ? smooth(t / w) : 1 - smooth((t - w) / 0.08);
    P.twist = -s * 0.55 * k + s * 0.25 * (1 - k); P.lf = -0.15 * k + 0.2 * (1 - k); P.crouch = 0.35; P.nod = -0.25;
    H(P, s, -0.5 * k + 1.2 * (1 - k), s * 0.3, 0.4 + (o?.up ?? 1.4) * (1 - k), 1, 1);
    H(P, -s, 0.3, -s * 0.5, -0.5, 1, 2);
  } });
  // Gum Slap: the torso winds and whips round with the swiping arm
  definePose('rubberman.twist', { in: 0.03, out: 0.18, dur: 0.55, at(p, u, t, o, P) {
    const s = o?.side || 1, w = o?.wind || 0.14, k = t < w ? smooth(t / w) : 1 - smooth((t - w) / 0.2);
    P.twist = s * (0.7 * k - 0.5 * (1 - k)); P.crouch = 0.5; P.lr = -s * 0.15 * k; P.wide = 0.3;
    H(P, s, 0.9 - 0.6 * k, s * (1.1 - 0.4 * k), -0.2, 1, 1);
    H(P, -s, 0.3, -s * 0.5, -0.6, 1, 2);
  } });
  // the calm stance (Observe): low, loose, the free hand out, a slow sway
  definePose('rubberman.calm', { in: 0.12, out: 0.25, dur: 4, at(p, u, t, o, P) {
    P.crouch = 0.45; P.wide = 0.3; P.nod = 0.05; P.lr = 0.08 * Math.sin(t * 2.4);
    const h = p.d?.hand || 1;
    H(P, -h, 0.45, -h * 0.55, -0.2 + 0.08 * Math.sin(t * 3), 1, 2);
  } });
  // the slip: a rapid bend away from the reach (o.side: -1 left, 1 right)
  definePose('rubberman.slip', { in: 0.02, out: 0.14, dur: 0.3, at(p, u, t, o, P) {
    const s = o?.side || 1, k = bump(t / 0.28);
    P.lr = s * 0.9 * k; P.twist = -s * 0.5 * k; P.crouch = 0.6; P.nod = 0.2 * k; P.drop = 0.3 * k;
  } });
  // Undetermined Shot: the toss hand up, the striking arm pulled back, then thrown forward
  definePose('rubberman.punch', { in: 0.04, out: 0.2, dur: 0.9, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, g = o?.gather || 0.15, st = o?.strike || 0.4;
    const toss = smooth(t / g), pull = smooth((t - g) / Math.max(0.05, st - g - 0.08)), go = smooth((t - st + 0.08) / 0.08);
    P.crouch = 0.5 - 0.3 * toss; P.twist = h * (-0.6 * pull * (1 - go) + 0.3 * go); P.lf = 0.25 * go; P.nod = -0.35 * toss;
    H(P, -h, 0.3, -h * 0.2, 0.2 + 1.6 * toss * (1 - go), 1, 1);
    H(P, h, -0.6 * pull * (1 - go) + 1.3 * go, h * 0.35, 0.2 + 0.8 * go, 1, 1);
  } });
  // the four Liberation dribbles: a low crossover, a quick reverse, a big shift, the exaggerated finish
  definePose('rubberman.lib', { in: 0.03, out: 0.15, dur: 0.42, at(p, u, t, o, P) {
    const n = o?.n || 1, k = bump(t / 0.38), s = n === 1 ? -1 : n === 4 ? 0 : 1, big = [0.6, 0.7, 1, 1.3][n - 1] || 1;
    P.crouch = 0.55 + 0.25 * k * big; P.lr = s * 0.6 * k * big; P.twist = (n === 2 ? 0.9 : s * 0.4) * k; P.wide = 0.25 + 0.2 * k;
    P.lift = n === 4 ? 0.8 * k : 0; P.spin = n === 2 ? -0.9 * k : 0; P.nod = 0.25 * k;
    for (const q of [-1, 1]) H(P, q, 0.35, q * (0.6 + 0.4 * k * big), n === 4 ? 0.6 * k : -0.5, 1, 2);
  } });
  // the planted burst: feet wide, compress, arms flung out
  definePose('rubberman.burst', { in: 0.04, out: 0.25, dur: 0.6, at(p, u, t, o, P) {
    const k = t < 0.3 ? smooth(t / 0.3) : 1, out = smooth((t - 0.3) / 0.1);
    P.crouch = 0.9 * k * (1 - out) + 0.3 * out; P.wide = 0.5; P.nod = 0.3 * (1 - out) - 0.3 * out;
    for (const q of [-1, 1]) H(P, q, 0.3, q * (0.3 + 1.0 * out), -0.6 * (1 - out) + 0.9 * out, 1, 1);
  } });
  // the Drums leap: both arms high (the catch), then down through the slam
  definePose('rubberman.drums', { in: 0.04, out: 0.25, dur: 1.0, at(p, u, t, o, P) {
    const k = smooth(t / 0.3);
    P.crouch = 0.2; P.nod = -0.4 * k; P.lf = 0.1;
    for (const q of [-1, 1]) H(P, q, 0.4, q * 0.35, 0.4 + 1.6 * k, 1, 1);
  } });
}

const IMPACTS = {
  gearDef: [{ v: 'rubberman.redRing', scale: 0.8 }, { v: 'rubberman.dust', n: 6 }, { shake: 0.6 }],
  gearOff: [{ v: 'rubberman.ring', scale: 0.6 }, { v: 'rubberman.gold', n: 8, z: 1.5 }, { v: 'rubberman.air', n: 3, z: 1.5 }],
  wind: [{ v: 'rubberman.air', n: 3, z: CHEST }],
  reach: [{ v: 'rubberman.air', n: 5, z: CHEST }, { v: 'rubberman.streak', n: 3, dir: 'with', z: CHEST }],
  contact: [{ v: 'rubberman.flash', n: 1 }, { v: 'rubberman.spark', n: 6 }],
  catch: [{ v: 'rubberman.ring', scale: 0.5 }, { v: 'rubberman.spark', n: 6, z: CHEST }, { v: 'rubberman.flash', n: 1, z: CHEST }],
  miss: [{ v: 'rubberman.ring', scale: 0.35 }, { v: 'rubberman.dust', n: 3 }],
  twist: [{ v: 'rubberman.dust', n: 4 }, { v: 'rubberman.air', n: 3, z: 2 }],
  knock: [{ v: 'rubberman.flash', n: 1 }, { v: 'rubberman.spark', n: 8 }, { v: 'rubberman.streak', n: 4, dir: 'with' }, { shake: 0.8 }],
  dodged: [{ v: 'rubberman.ring', scale: 0.4 }, { v: 'rubberman.ghostW', n: 1 }],
  calm: [{ v: 'rubberman.calmRing', scale: 0.9 }, { v: 'rubberman.mote', n: 4, z: HEAD }],
  slip: [{ v: 'rubberman.ghost', n: 1 }, { v: 'rubberman.ghostW', n: 1 }, { v: 'rubberman.ring', scale: 0.4 }, { v: 'rubberman.dust', n: 4 }],
  ankle: [{ v: 'rubberman.flash', n: 1, z: 0.3 }, { v: 'rubberman.ring', scale: 0.8 }, { shake: 1 }],
  gather: [{ v: 'rubberman.dust', n: 4 }],
  toss: [{ v: 'rubberman.gold', n: 4, z: HEAD }],
  strike: [{ v: 'rubberman.goldFlash', n: 1 }, { v: 'rubberman.air', n: 6 }, { v: 'rubberman.streak', n: 5, dir: 'with' }, { shake: 1.2 }],
  beat: [{ v: 'rubberman.cloud', n: 6, z: 1.5 }, { v: 'rubberman.gold', n: 4, z: 1 }, { v: 'rubberman.ring', scale: 0.5 }],
  fail: [{ v: 'rubberman.dust', n: 5 }, { v: 'rubberman.cloud', n: 4, z: 1 }],
  burst: [{ v: 'rubberman.wave' }, { v: 'rubberman.flash', n: 1, z: CHEST }, { v: 'rubberman.cloud', n: 14, z: 1.5 }, { v: 'rubberman.gold', n: 10, z: 1.5 }, { shake: 2 }],
  take: [{ v: 'rubberman.flash', n: 1, z: CHEST }, { v: 'rubberman.spark', n: 8, z: CHEST }],
  throw: [{ v: 'rubberman.ring', scale: 0.6 }, { v: 'rubberman.air', n: 6, z: 2 }],
  board: [{ v: 'rubberman.goldFlash', n: 1 }, { v: 'rubberman.spark', n: 6 }],
  bound: [{ v: 'rubberman.dust', n: 5 }, { v: 'rubberman.ghostW', n: 1 }, { v: 'rubberman.streak', n: 4, dir: 'with', z: 0.6 }],
  leap: [{ v: 'rubberman.ring', scale: 0.7 }, { v: 'rubberman.dust', n: 6 }, { v: 'rubberman.cloud', n: 6, z: 1 }],
  slam: [{ v: 'rubberman.shock' }, { v: 'rubberman.flash', n: 1, z: HEAD }, { v: 'rubberman.shard', n: 22, z: 1 }, { v: 'rubberman.dust', n: 14 }, { v: 'rubberman.cloud', n: 12, z: 2 }, { shake: 3 }],
  awaken: [{ v: 'rubberman.wave', scale: 0.8 }, { v: 'rubberman.flash', n: 1, z: CHEST }, { v: 'rubberman.cloud', n: 12, z: 2 }, { shake: 1.6 }],
  stun: [{ v: 'rubberman.ring', scale: 0.6 }, { v: 'rubberman.spark', n: 6, z: 2 }],
};
// the aura per gear: defense a firm dark-red outline with ground pressure, offense white-gold motes; awakened: white
// cloud bits shaded lavender round the shoulders, gold sparks, lavender rings
function profile(gear = 'defense', awake = false) {
  const def = gear === 'defense' && !awake, k = awake ? 1.3 : 1;
  return {
    id: awake ? 'rubberman.awake' : `rubberman.${def ? 'def' : 'off'}`, blend: 3, restrain: awake ? 1.05 : 1.4, style: ID, palette: C, awakened: awake,
    clocks: { fast: 9, med: 1.3, slow: 0.12, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: def ? { cols: [DARK, C.deep, C.red], thick: [0.3, 0.6], pulse: 1.1, protrude: [1, 2], alpha: [0.45, 0.95], add: false }
        : { cols: awake ? [C.lavender, C.white] : [C.gold, C.white], thick: [0.2, 0.5 * k], pulse: 1.6, protrude: [1, 2.5 * k], alpha: [0.35, 0.85], add: true },
      light: { col: def ? C.red : awake ? C.white : C.gold, r: [1, 1.5 * k], k: [0.05, 0.2] },
    },
    // (q14) aura family ORGANIC from the SHOULDERS: soft rubbery limbs with a round end (tip 'bulb'), low tension so
    // they wobble and bounce (fast springy sway, quick extend, slow retract), curling up; red and firm on defense,
    // gold on offense, white cloud shaded lavender awakened, with an ATMOSPHERIC cloud mist rolling at his feet. Not
    // tentacles (no point, no hook): rubber.
    family: [
      { type: 'organic', n: awake ? [2, 4] : def ? [1, 2] : [1, 3], roots: 'shoulders', len: awake ? [0.9, 1.7] : [0.6, 1.2], thick: [3, 2], segs: 7, sway: 0.5, swayFreq: 1.8, cycle: [1.0, 1.6], extend: 0.18, retract: 0.3, tension: 0.35, curl: 0.4, up: 0.6, tip: 'bulb', lag: 0.9,
        cols: awake ? [C.white, C.lavender, '#8f7fbf'] : def ? [C.red, C.deep, DARK] : [HOT, C.gold, '#a8641c'], front: 0.45 },
      { type: 'atmospheric', mist: awake ? { n: [2, 5], r: [0.6, 1.1], spread: 1.0, col: C.white, density: [0.18, 0.4], drift: 0.25, life: [1.0, 1.8], h: 0.2 } : null, smoke: null, ghost: null,
        light: { col: def ? C.red : awake ? C.white : C.gold, r: [0.8, 1.3], k: [0.03, awake ? 0.1 : 0.06] }, front: 0.25 },
    ],
    states: { idle: 0.4, walk: 0.55, sprint: 0.9, dribble: 0.65, ability: 1, awakened: 0.45 },
    comps: [],
    trail: { style: 'ribbon', joint: 'body', cols: awake ? [C.white, C.lavender, C.gold] : def ? [C.red, C.deep, DARK] : [C.white, HOT, C.gold], core: C.white, width: 0.18, life: 0.25, minSpeed: 6, maxSpeed: 14, k: [0.2, 1] },
    motion: { accel: { thr: 24, every: 0.12, acts: [{ v: def ? 'rubberman.ghost' : 'rubberman.ghostW', n: 1 }, { v: 'rubberman.mote', n: 2, z: 1 }] } },
    react: { footPlant: [{ v: def ? 'rubberman.mote' : 'rubberman.gold', n: 2, z: 0.2 }] },
    impacts: IMPACTS,
  };
}
// the Rubber Zone look (a second aura): springy gold motes and a quick bouncing ring
function zoneProfile() {
  return {
    id: 'rubberman.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 9, med: 1.3, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'rubberman.gold', rate: [2, 6], at: 'ring', r: 1.1, z: [0.3, 2.4], clock: 'fast' },
      { type: 'ring', period: 0.7, n: 1, r0: 0.6, r1: [1.0, 1.3], w: 0.03, col: C.gold, alpha: [0.2, 0.5] },
    ],
    impacts: { on: [{ v: 'rubberman.ring', scale: 1.2 }, { v: 'rubberman.gold', n: 10, z: 1.5 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'rubberman ult'); }
  const PROFS = { def: profile('defense'), off: profile('offense'), awake: profile('offense', true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isRub = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = IMPACTS[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || ['#ffffff', C.red], rim: C.charcoal }); };
  const toast = (p, text) => { if (p === anime.player && text) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal: ['#ffffff', C.gold], follow: p }); };
  const sideTo = (p, to) => { if (!p?.pos || !to) return p?.d?.hand || 1; const a = Math.atan2(to.y - p.pos.y, to.x - p.pos.x) - (p.bodyFacing ?? p.facing ?? 0); return Math.sin(a) >= 0 ? 1 : -1; };
  const libMark = (p) => marks.find((x) => x.kind === 'lib' && x.who === p);

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'rubberman', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isRub(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone;
      const form = awake ? 'awake' : (p.anime?.rubberman?.gear === 'offense' ? 'off' : 'def');
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== form || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[form], 'hint', { observerVisible: (q) => seen(q) }); r.form = form; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('rubberman.') && x.ab.id !== IDS.gearSwitch);
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'rubberman fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 32) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const trails = new Set();
  const ballTrail = (life = 1200, cols = [C.white, HOT, C.gold, C.red]) => {
    const ball = anime.world.balls?.find?.((x) => !x.heldBy) || null;
    if (!ball || !v2.trail) return;
    let tr = null;
    try { tr = v2.trail(ball, { style: 'thread', joint: 'ball', cols, core: '#ffffff', width: 0.1, life: 0.3, minSpeed: 0, maxSpeed: 1, minDist: 0.1 }); } catch { tr = null; }
    if (tr) { trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, life); }
  };

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'rubberman')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'rubberman:gear':
        if (s === 'shift') {
          const def = e.to === 'defense';
          pose(p, 'rubberman.gear', 0.34, { gear: e.to }); play(cx, def ? 'gearDef' : 'gearOff', pt(p), p);
          sfx(def ? 'rubberman.gearDef' : 'rubberman.gearOff', p, { v: 0.7 }); mark({ kind: 'gear', who: p, gear: e.to, dur: 0.45 });
        } else if (s === 'set') toast(p, e.toast);
        break;
      case 'rubberman:gumBlock':
        if (s === 'wind') { pose(p, 'rubberman.reach', 0.9, { side: sideTo(p, e.ball), wind: 0.12, up: clamp(((e.ball?.z || 8) - 5) / 6, 0.3, 1.8) }); play(cx, 'wind', pt(p), p); sfx('rubberman.wobble', p, { v: 0.5 }); }
        else if (s === 'reach') { play(cx, 'reach', { ...pt(p), dir: dirOf(e.ball && p?.pos ? { x: e.ball.x - p.pos.x, y: e.ball.y - p.pos.y } : null) }, p); sfx('rubberman.stretch', p, { v: 0.8 }); }
        else if (s === 'contact') { play(cx, 'contact', e.ball ? { x: e.ball.x, y: e.ball.y, z: e.ball.z || 0 } : pt(p, CHEST), p); sfx('rubberman.grab', p, { v: 0.9 }); sfx('rubberman.snap', p, { v: 0.7 }); ballTrail(900, [C.white, C.red, C.deep]); name(p, 'GUM BLOCK'); }
        else if (s === 'catch') play(cx, 'catch', pt(p), p);
        else if (s === 'miss' || s === 'lost') { play(cx, 'miss', pt(p), p); sfx('rubberman.fizzle', p, { v: 0.4 }); }
        break;
      case 'rubberman:gumSlap':
        if (s === 'twist') { pose(p, 'rubberman.twist', 0.6, { side: e.side || sideTo(p, e.victim?.pos), wind: 0.14 }); play(cx, 'twist', pt(p), p); sfx('rubberman.whoosh', p, { v: 0.6 }); }
        else if (s === 'swipe') { mark({ kind: 'swipe', who: p, to: e.to, side: e.side || 1, dur: 0.35 }); sfx('rubberman.stretch', p, { v: 0.6 }); }
        else if (s === 'knock') { const a = e.to || pt(p); play(cx, 'knock', { x: a.x, y: a.y, z: 3, dir: dirOf(e.dir) }, p); sfx('rubberman.slap', p, { v: 1 }); ballTrail(800, [C.white, C.red]); name(p, 'GUM SLAP'); }
        else if (s === 'dodged') { if (e.victim) play(cx, 'dodged', pt(e.victim), e.victim); sfx('rubberman.dodge', e.victim || p, { v: 0.7 }); }
        else if (s === 'refused' || s === 'whiff') { play(cx, 'miss', pt(p), p); sfx('rubberman.snap', p, { v: 0.4 }); }
        break;
      case 'rubberman:observe':
        if (s === 'calm') { toast(p, e.toast); sfx('rubberman.calm', p, { v: 0.6 }); }
        else if (s === 'on') { pose(p, 'rubberman.calm', (e.dur || OBSERVE.dur) + 0.1, {}); play(cx, 'calm', pt(p), p); drop((m) => m.kind === 'observe' && m.who === p); mark({ kind: 'observe', who: p, dur: (e.dur || OBSERVE.dur) + 0.1 }); name(p, 'OBSERVE', ['#ffffff', C.lavender]); }
        else if (s === 'dodge') { pose(p, 'rubberman.slip', 0.3, { side: e.from?.pos ? -sideTo(p, e.from.pos) : 1 }); play(cx, 'slip', { ...pt(p), dir: dirOf(e.dir) }, p); v3?.ghosts?.(p, { col: C.white, every: 0.05, life: 0.22, dur: 0.25 }); sfx('rubberman.dodge', p, { v: 0.9 }); }
        else if (s === 'ankle') { play(cx, 'ankle', e.to || pt(p), e.victim); name(p, 'ANKLE BREAKER'); }
        else if (s === 'off') drop((m) => m.kind === 'observe' && m.who === p);
        break;
      case 'rubberman:ushot':
        if (s === 'gather') { pose(p, 'rubberman.punch', 0.95, { gather: 0.15, strike: 0.41 }); play(cx, 'gather', pt(p), p); }
        else if (s === 'toss') { play(cx, 'toss', pt(p, HEAD), p); sfx('rubberman.toss', p, { v: 0.7 }); }
        else if (s === 'punch') sfx('rubberman.stretch', p, { v: 0.9 });
        else if (s === 'strike') { const b = e.ball || pt(p, HEAD); play(cx, 'strike', { x: b.x, y: b.y, z: b.z || 0, dir: dirOf(e.vel) }, p); sfx('rubberman.punch', p, { v: 1 }); ballTrail(1600, [C.white, C.red, C.gold]); name(p, 'UNDETERMINED SHOT'); }
        else if (s === 'miss') { play(cx, 'miss', pt(p), p); sfx('rubberman.fizzle', p, { v: 0.5 }); }
        break;
      case 'rubberman:liberation':
        if (s === 'open') {
          const beats = e.beats || LIB.beats;
          toast(p, e.toast); drop((m) => m.kind === 'lib' && m.who === p);
          mark({ kind: 'lib', who: p, beats, early: e.early ?? LIB.early, late: e.late ?? LIB.late, hits: [], dur: beats[beats.length - 1] + LIB.late + 0.4 });
          sfx('rubberman.tick', p, { v: 0.6 }); name(p, 'LIBERATION DRIBBLE', ['#ffffff', C.gold]);
        } else if (s === 'beat') {
          const m = libMark(p), n = e.n || 1; if (m) m.hits.push({ n, grade: e.grade, t: now() });
          pose(p, 'rubberman.lib', 0.42, { n });
          play(cx, 'beat', pt(p), p); sfx('rubberman.drum', p, { v: 0.6 + 0.1 * n, pitch: 1 + 0.08 * (n - 1) });
          v3?.ghosts?.(p, { col: n >= 3 ? C.gold : C.white, every: 0.06, life: 0.2, dur: 0.24 });
          mark({ kind: 'pulse', at: pt(p), n, dur: 0.45 });
        } else if (s === 'fail') {
          toast(p, e.toast); play(cx, 'fail', pt(p), p); sfx('rubberman.fail', p, { v: 0.8 });
          const m = libMark(p); if (m) { m.failed = now(); m.dur = now() - m.t0 + 0.35; }
        } else if (s === 'complete') { const m = libMark(p); if (m) { m.done = now(); m.dur = now() - m.t0 + 0.3; } pose(p, 'rubberman.burst', LIB.burst + 0.1, {}); }
        else if (s === 'burst') {
          play(cx, 'burst', pt(p), p); sfx('rubberman.wave', p, { v: 1 }); mark({ kind: 'burst', at: pt(p), dur: 0.8 });
          for (const h of e.hit || []) if (h.ok && h.who) play(cx, 'stun', pt(h.who), h.who);
          name(p, 'LIBERATION', ['#ffffff', C.gold]);
        }
        break;
      case 'rubberman:drums':
        if (s === 'reach') { pose(p, 'rubberman.reach', 0.6, { side: sideTo(p, e.to), wind: 0.16, up: 0.4 }); play(cx, 'reach', pt(p), p); sfx('rubberman.stretch', p, { v: 0.9 }); name(p, 'DRUMS OF BASKETBALL', ['#ffffff', C.gold]); }
        else if (s === 'take') { play(cx, 'take', pt(p), p); sfx('rubberman.grab', p, { v: 1 }); sfx('rubberman.snap', p, { v: 0.8 }); }
        else if (s === 'throw') { play(cx, 'throw', pt(p), p); sfx('rubberman.throw', p, { v: 0.9 }); ballTrail(1400, [C.white, C.lavender, C.gold]); }
        else if (s === 'board') { play(cx, 'board', e.at, p); sfx('rubberman.board', e.at, { v: 0.9 }); }
        else if (s === 'bound') { play(cx, 'bound', { ...pt(p), dir: dirOf(e.to && p?.pos ? { x: e.to.x - p.pos.x, y: e.to.y - p.pos.y } : null) }, p); v3?.ghosts?.(p, { col: C.white, every: 0.05, life: 0.25, dur: 0.4 }); sfx('rubberman.drum', p, { v: 0.7 }); }
        else if (s === 'leap') { pose(p, 'rubberman.drums', 1.1, {}); play(cx, 'leap', pt(p), p); sfx('rubberman.stretch', p, { v: 0.8 }); sfx('rubberman.drum', p, { v: 0.8, pitch: 1.15 }); }
        else if (s === 'catch') { play(cx, 'catch', pt(p), p); sfx('rubberman.grab', p, { v: 0.9 }); }
        else if (s === 'slam') { play(cx, 'slam', pt(p), p); sfx('rubberman.drum', p, { v: 1, pitch: 1.3 }); sfx('rubberman.boom', p, { v: 1 }); mark({ kind: 'crater', at: pt(p), r: DRUMS.blastR, dur: 2.4 }); }
        else if (s === 'miss' || s === 'lost' || s === 'kept') { play(cx, 'miss', pt(p), p); sfx('rubberman.fizzle', p, { v: 0.6 }); }
        break;
      case 'rubberman:zone':
        if (s === 'on') { if (!isRub(p)) zw.aura(p); sfx('rubberman.zone', p, { v: 0.7 }); name(p, 'RUBBER', ['#ffffff', C.gold]); }
        else if (s === 'stun' && e.to) { play(cx, 'stun', e.to, e.victim); sfx('rubberman.sting', e.victim || p, { v: 0.8 }); if (e.at) mark({ kind: 'zap', a: e.at, b: e.to, dur: 0.5 }); }
        break;
      case 'rubberman:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('rubberman.')) sfx('rubberman.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('rubberman:')) handler(e, null); });

  // ------------------------------------------------------------ draw hooks
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 1, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (dash && (i % dash) >= dash / 2) continue; const a = from + ((to - from) * i) / n; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1); }
  };
  const ringN = (r) => Math.max(48, Math.round(TAU * r));
  const line = (ctx, a, b, col, w = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w);
  };
  const shade = (hex, k) => {
    const n = parseInt(String(hex).slice(1, 7), 16);
    if (!Number.isFinite(n) || String(hex)[0] !== '#') return '#5a3a28';
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  };
  // a crack: a jagged polyline out from c (deterministic per index; presentation only)
  const crack = (ctx, c, ang, R, seed, col, col2) => {
    let x = c.x, y = c.y, a = ang;
    for (let i = 1; i <= 6; i++) {
      a += Math.sin(seed * 12.9898 + i * 78.233) * 0.3;
      const nx = c.x + Math.cos(a) * R * (i / 6), ny = c.y + Math.sin(a) * R * (i / 6) * 0.6;
      line(ctx, { x, y }, { x: nx, y: ny }, col);
      if (col2) px(ctx, (x + nx) / 2, (y + ny) / 2 - 1, col2);
      x = nx; y = ny;
    }
  };
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'gear' && m.who?.pos && seen(m.who)) {
          // the gear change: a pressure ring pressed into the floor (defense: dark red, closing in; offense: gold, opening)
          const c = W2S(m.who.pos.x, m.who.pos.y), u = smooth(age / 0.3), def = m.gear === 'defense', r = (def ? 2.2 - 0.8 * u : 0.8 + 1.8 * u) * PPF;
          ctx.globalAlpha = 0.8 * (1 - smooth((age - 0.2) / 0.25));
          ellipse(ctx, c.x, c.y, r, def ? C.deep : C.gold, { n: ringN(r), squash: 0.55 });
          if (def) ellipse(ctx, c.x, c.y, r + 1, DARK, { n: ringN(r), squash: 0.55 });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'observe' && m.who?.pos && seen(m.who)) {
          // awareness: two thin white rings drifting outward and fading, red-orange accents riding them
          const c = W2S(m.who.pos.x, m.who.pos.y), tail = age > m.dur - 0.3 ? Math.max(0, (m.dur - age) / 0.3) : 1;
          for (let k = 0; k < 2; k++) {
            const u = (age * 0.7 + k * 0.5) % 1, r = (1.2 + 3.2 * u) * PPF;
            ctx.globalAlpha = 0.6 * (1 - u) * tail;
            ellipse(ctx, c.x, c.y, r, C.white, { n: ringN(r), dash: 10, squash: 0.55, from: age, to: age + TAU });
            for (let j = 0; j < 4; j++) { const a = age * 1.5 + (j / 4) * TAU; px(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.55, j & 1 ? C.red : C.gold); }
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'pulse' && m.at) {
          // a rhythmic floor pulse per good beat (bigger each stage, gold from the third)
          const c = W2S(m.at.x, m.at.y), u = smooth(age / 0.4), r = (1 + (1.5 + m.n * 0.7) * u) * PPF;
          ctx.globalAlpha = 0.85 * (1 - u);
          ellipse(ctx, c.x, c.y, r, m.n >= 3 ? C.gold : C.white, { n: ringN(r), squash: 0.55 });
          ellipse(ctx, c.x, c.y, r - 1, C.lavender, { n: ringN(r), squash: 0.55, dash: 6 });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'burst' && m.at) {
          // the Liberation wave: a broad white-gold ring across the floor with a lavender inner shade
          const c = W2S(m.at.x, m.at.y), u = smooth(age / 0.55), r = (1 + 18 * u) * PPF, fade = 1 - smooth((age - 0.35) / 0.45);
          ctx.globalAlpha = 0.85 * fade;
          ellipse(ctx, c.x, c.y, r, C.white, { n: ringN(r), squash: 0.55 });
          ellipse(ctx, c.x, c.y, r - 2, C.gold, { n: ringN(r), squash: 0.55, dash: 8 });
          ellipse(ctx, c.x, c.y, r - 4, C.lavender, { n: ringN(r), squash: 0.55, dash: 4 });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'crater' && m.at) {
          // the Drums crater: a dark bowl, cracks out with pale energy in them, gone after a while
          const c = W2S(m.at.x, m.at.y), u = smooth(age / 0.15), fade = 1 - smooth((age - m.dur + 0.8) / 0.8), R = m.r * PPF * u;
          if (fade <= 0 || R < 1) continue;
          ctx.globalAlpha = 0.55 * fade; ctx.fillStyle = '#2a2420';
          const ry = Math.max(1, Math.round(R * 0.22));
          for (let yy = -ry; yy <= ry; yy++) { const w = Math.round(R * 0.38 * Math.sqrt(Math.max(0, 1 - (yy / ry) * (yy / ry)))); ctx.fillRect(c.x - w, c.y + yy, w * 2 + 1, 1); }
          ctx.globalAlpha = 0.9 * fade;
          ellipse(ctx, c.x, c.y, R * 0.4, '#6f665a', { n: ringN(R * 0.4), squash: 0.55 });
          for (let k = 0; k < 9; k++) crack(ctx, c, (k / 9) * TAU + 0.31, R * (0.7 + 0.15 * (k % 3)), k + 1, '#3a332c', k % 2 ? C.lavender : C.white);
          ctx.globalAlpha = 0.5 * fade * (0.5 + 0.5 * Math.sin(age * 9));
          for (let k = 0; k < 9; k += 2) crack(ctx, { x: c.x, y: c.y - 1 }, (k / 9) * TAU + 0.31, R * 0.45, k + 1, C.lavender, null);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'zap' && m.a && m.b) {
          // the Zone's extra stun: a springy zig-zag from the fallen one to the stunned one
          const a = W2S(m.a.x, m.a.y, 2), b = W2S(m.b.x, m.b.y, 2), k = 1 - age / m.dur;
          const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
          ctx.globalAlpha = 0.85 * Math.max(0, k);
          let prev = a;
          for (let i = 1; i <= 8; i++) {
            const f = i / 8, off = i === 8 ? 0 : (i & 1 ? 3 : -3);
            const q = { x: a.x + dx * f - (dy / L) * off, y: a.y + dy * f + (dx / L) * off };
            line(ctx, prev, q, i & 1 ? C.gold : C.white); prev = q;
          }
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'rubberman ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      // the rubber arms: a stretch streak along the arm while it shoots out or snaps back, the sleeve cuff, the fist
      const pl = playOf(layer);
      for (const T of pl?.tether?.list?.() || []) {
        if (T.state === 'ended' || T.kind !== 'rubber' || !String(T.source || '').startsWith('rubberman.')) continue;
        const p = T.from; if (!p?.pos || !seen(p)) continue;
        const h = p.J?.hand?.[p.d?.hand || 1];
        const a = h ? W2S(h.x, h.y, h.z || 0) : W2S(p.pos.x, p.pos.y, (p.z || 0) + 3), b = W2S(T.tip.x, T.tip.y, T.tip.z);
        const skin = p.look?.skin || SKIN, len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 3) continue;
        const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        if (T.state === 'extending' || T.state === 'retracting') {
          ctx.globalAlpha = 0.75;
          const a2 = { x: a.x - uy * 3, y: a.y + ux * 3 }, b2 = { x: b.x - uy * 3 - ux * 4, y: b.y + ux * 3 - uy * 4 };
          for (let i = 0; i < 3; i++) {
            const f0 = ((t * 6 + i / 3) % 1) * 0.8, f1 = f0 + 0.15;
            line(ctx, { x: a2.x + (b2.x - a2.x) * f0, y: a2.y + (b2.y - a2.y) * f0 }, { x: a2.x + (b2.x - a2.x) * f1, y: a2.y + (b2.y - a2.y) * f1 }, i & 1 ? C.red : C.white);
          }
          ctx.globalAlpha = 1;
        }
        px(ctx, a.x - 2, a.y - 2, p.look?.jersey || C.red, 4, 4);
        const f = { x: b.x - 2, y: b.y - 2 };
        px(ctx, f.x - 1, f.y - 1, shade(skin, 0.55), 6, 6);
        px(ctx, f.x, f.y, skin, 4, 4);
        px(ctx, f.x + (ux > 0 ? 3 : 0), f.y, shade(skin, 0.8), 1, 4);
        if (T.state === 'attached') { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 30); px(ctx, f.x - 2, f.y - 2, C.white); px(ctx, f.x + 5, f.y - 2, C.white); ctx.globalAlpha = 1; }
      }
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'swipe' && m.who?.pos && m.to) {
          // Gum Slap: a wide curved white-red arc from beside him round to the target
          const p = m.who, c = W2S(p.pos.x, p.pos.y, 3), e = W2S(m.to.x, m.to.y, 3), u = smooth(age / 0.2), fade = 1 - smooth((age - 0.15) / 0.2);
          const dx = e.x - c.x, dy = e.y - c.y, L = Math.hypot(dx, dy) || 1, s = m.side || 1;
          ctx.globalAlpha = 0.85 * fade;
          let prev = null;
          for (let i = 0; i <= 18 * u; i++) {
            const f2 = i / 18, bend = Math.sin(Math.PI * f2) * L * 0.45 * s;
            const q = { x: c.x + dx * f2 - (dy / L) * bend, y: c.y + dy * f2 + (dx / L) * bend };
            if (prev) { line(ctx, prev, q, C.white, 2); line(ctx, { x: prev.x, y: prev.y + 2 }, { x: q.x, y: q.y + 2 }, C.red); }
            prev = q;
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'lib' && m.who?.pos && seen(m.who)) {
          // the Liberation timing: a ring closes on him for the next beat and turns green in its window; four pips
          // above his head fill per good press (white for perfect, gold for good), red on the failed one
          const p = m.who, c = W2S(p.pos.x, p.pos.y, 1.2), top = W2S(p.pos.x, p.pos.y, (p.z || 0) + 7.2);
          const done = m.hits.length, nb = m.beats[done];
          if (!m.failed && !m.done && nb != null) {
            const left = nb - age, u = clamp(left / 0.65, 0, 1);
            if (u < 1 && left > -m.late) {
              const r = 6 + 22 * u, green = left > 0 ? left <= m.early : -left <= m.late;
              ctx.globalAlpha = 0.9;
              ellipse(ctx, c.x, c.y, r, green ? GREEN : C.white, { n: ringN(r), squash: 0.6 });
              ellipse(ctx, c.x, c.y, 6, green ? GREEN : C.gold, { n: 40, squash: 0.6, dash: 4 });
              ctx.globalAlpha = 1;
            }
          }
          for (let i = 0; i < m.beats.length; i++) {
            const hit = m.hits[i], x = top.x - 9 + i * 6, y = top.y;
            const col = hit ? (hit.grade === 'perfect' ? '#ffffff' : C.gold) : m.failed && i === done ? C.red : '#4a4452';
            px(ctx, x - 1, y - 1, C.charcoal, 5, 5); px(ctx, x, y, col, 3, 3);
            if (hit && t - hit.t < 0.2) { ctx.globalAlpha = 0.7; px(ctx, x - 2, y - 2, C.white, 7, 1); px(ctx, x - 2, y + 4, C.white, 7, 1); ctx.globalAlpha = 1; }
          }
        }
      }
    } catch (e) { layer.report?.(e, 'rubberman air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); for (const tr of trails) tr?.stop?.(); trails.clear(); marks.length = 0; },
  };
}
