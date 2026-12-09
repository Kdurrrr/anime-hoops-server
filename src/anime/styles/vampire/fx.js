// VAMPIRE presentation (request 12 §14 "VFX"): the fx2 'vampire' aura (a thin rising gold line and sharp angular motes;
// awakened: a brighter gold-green aura with slow geometric fragments), the Vampiric Zone look, the 'vampire' cue handler
// (fx3 registry: a borrowed move keeps these effects), the poses on the real bodies (the compress of the skip, the poised
// Freeze stance and its reach, the arm thrown up that calls the road roller, the Time Stop gesture) and the draw hooks:
// thin angular time fractures at a skip's origin and landing, the actual-character afterimage left behind, the golden
// line of Go Back, the reach ring of the stance, the crystalline frozen marks and dark outline ticks on every athlete a
// Vampire move has frozen (their own poses simply stop: the sim doesn't step them), the ROAD ROLLER (a clean pixel prop:
// a charcoal drum with white rim highlights in a gold frame with a small cab and exhaust, its shadow growing under it,
// a slight wobble while it falls, the crater, debris and dust at the impact, then it lifts away), and Time Stop as the
// viewer sees it (a gold pressure ring, a brief colour turn, a stilled green-grey cast with angular fractures at the
// screen's edges and a five-tick clock; a gold-white release). Pixel art only: never a face, fangs, eyes or a creature.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, FREEZE, ROLLER, STOP } from './config.js';
import { playOf } from './play.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const bump = (u) => Math.sin(Math.PI * clamp(u, 0, 1));
const HOT = '#fff0a0', DARK = '#0c0b0e', STEEL = '#3a3940', STEEL2 = '#56545e';

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('vampire.spark', 'spark', { colors: [C.white, HOT, C.gold], speed: [2, 5] });
  defineMat('vampire.dust', 'dust', { colors: ['#b8b09a', '#827b68'] });
  defineV('vampire.shard', { kind: 'shard', colors: [C.gold, HOT, C.white, C.green], edge: C.white, life: [0.2, 0.4], size: [0.04, 0.08], aspect: [0.25, 0.45], speed: [3, 7], up: [0.4, 2], spin: [3, 7], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('vampire.crystal', { kind: 'shard', colors: [C.pale, C.white, '#a8d8b8'], edge: C.white, life: [0.3, 0.55], size: [0.03, 0.06], aspect: [0.3, 0.5], speed: [1.5, 4], up: [0.5, 1.6], spin: [2, 5], drag: 4, alpha: 'flickerOut', layer: 'air' });
  defineV('vampire.flash', { kind: 'flare', colors: [C.white, HOT], core: '#ffffff', life: [0.06, 0.1], size: [0.2, 0.3], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('vampire.paleFlash', { kind: 'flare', colors: [C.pale, C.white], core: '#ffffff', life: [0.06, 0.1], size: [0.16, 0.24], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('vampire.ring', { kind: 'shock', colors: [C.white, HOT, C.gold], core: C.white, life: [0.24, 0.32], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('vampire.greenRing', { kind: 'shock', colors: [C.green, C.charcoal], core: C.green, life: [0.26, 0.34], size: [0.9, 1.1], sizeCurve: 'easeOutCubic', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('vampire.goldRing', { kind: 'fring', gaps: 8, colors: [C.gold, HOT], core: HOT, life: [0.4, 0.5], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('vampire.shock', { kind: 'shock', colors: [C.white, HOT, C.gold, C.green], core: C.white, life: [0.5, 0.65], size: [3.5, 4.5], sizeCurve: 'easeOutCubic', w: 0.08, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('vampire.crater', { kind: 'shock', colors: [C.charcoal, '#2a2620', C.burgundy], core: C.charcoal, life: [0.5, 0.7], size: [1.3, 1.6], sizeCurve: 'easeOutCubic', w: 0.12, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('vampire.debris', { kind: 'shard', colors: ['#6e675a', '#9a917c', C.charcoal, STEEL2], edge: '#c8c0a8', life: [0.5, 0.9], size: [0.06, 0.12], aspect: [0.4, 0.8], speed: [4, 9], up: [3, 7], spin: [4, 9], drag: 1.5, grav: 22, alpha: 'fadeOut', layer: 'air' });
  defineV('vampire.mote', { kind: 'spark', colors: [C.gold, HOT], life: [0.3, 0.55], size: [0.015, 0.03], speed: [0.3, 0.9], up: [0.4, 1.2], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('vampire.greenMote', { kind: 'spark', colors: [C.green, '#3d8a5e'], life: [0.3, 0.5], size: [0.015, 0.03], speed: [0.2, 0.7], up: [0.2, 0.8], alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('vampire.streak', { kind: 'streak', colors: [C.white, HOT, C.gold], life: [0.1, 0.18], len: [0.6, 1.2], speed: [9, 15], dir: 'back', spread: 0.25, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the poses on the real bodies (visual only: the real joints never move)
  // the skip's compression: a short gather down and in, the ball tucked
  definePose('vampire.compress', { in: 0.02, out: 0.12, dur: 0.24, at(p, u, t, o, P) {
    const k = bump(t / 0.2);
    P.crouch = 0.5 * k + 0.15; P.nod = 0.2 * k; P.wide = 0.2;
    for (const q of [-1, 1]) H(P, q, 0.35, q * 0.3, -0.7, 1, 2);
  } });
  // FREEZE: the poised stance - tall, chin up, the off hand raised and open toward the space in front
  definePose('vampire.stance', { in: 0.08, out: 0.2, dur: Infinity, at(p, u, t, o, P) {
    const h = p.d?.hand || 1;
    P.crouch = 0.1; P.nod = -0.25; P.twist = h * 0.25; P.wide = 0.25; P.lf = -0.05;
    H(P, -h, 1.0 + 0.05 * Math.sin(t * 3), -h * 0.15, 0.35, 1, 1);
  } });
  // the grab: the hand snaps out at the defender, then holds
  definePose('vampire.reach', { in: 0.02, out: 0.18, dur: 0.4, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.08);
    P.lf = 0.25 * k; P.twist = h * 0.35; P.nod = -0.1;
    H(P, -h, 1.25 * k + 0.4 * (1 - k), -h * 0.05, 0.4, 1, 1);
  } });
  // STEAM ROLLER: an arm thrown up high, then a downward sweep at the target
  definePose('vampire.summon', { in: 0.04, out: 0.2, dur: 0.75, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, up = smooth(t / 0.15), down = smooth((t - 0.45) / 0.15);
    P.nod = -0.35 * up + 0.2 * down; P.wide = 0.35; P.lf = -0.1 * up + 0.2 * down;
    H(P, h, 0.4 + 0.6 * down, h * 0.2, 1.6 * up * (1 - down) - 0.2 * down, 1, 1);
    H(P, -h, 0.2, -h * 0.6, -0.3, 1, 2);
  } });
  // TIME STOP: both arms flung wide, head back - held a moment, then settled
  definePose('vampire.stop', { in: 0.03, out: 0.3, dur: 0.8, at(p, u, t, o, P) {
    const k = smooth(t / 0.12), out = smooth((t - 0.5) / 0.25);
    P.wide = 0.5 * k * (1 - out) + 0.2; P.nod = -0.4 * k * (1 - out); P.crouch = 0.15 * k;
    for (const q of [-1, 1]) H(P, q, 0.3, q * (0.5 + 0.9 * k * (1 - out)), 0.6 * k * (1 - out) - 0.4 * out, 1, 1);
  } });
}

const IMPACTS = {
  compress: [{ v: 'vampire.flash', n: 1, z: 1.4 }, { v: 'vampire.mote', n: 4, z: 1.5 }],
  land: [{ v: 'vampire.flash', n: 1, z: 1.4 }, { v: 'vampire.shard', n: 8, z: 1.5 }, { v: 'vampire.greenRing', scale: 0.55 }, { v: 'vampire.dust', n: 3 }],
  back: [{ v: 'vampire.flash', n: 1, z: 1.6 }, { v: 'vampire.goldRing', scale: 0.6 }, { v: 'vampire.mote', n: 6, z: 1.5 }],
  dash: [{ v: 'vampire.streak', n: 5, dir: 'with' }, { v: 'vampire.shard', n: 6, z: 1.2 }, { v: 'vampire.ring', scale: 0.7 }],
  frozen: [{ v: 'vampire.paleFlash', n: 1, z: 2 }, { v: 'vampire.crystal', n: 8, z: 2 }],
  catch: [{ v: 'vampire.paleFlash', n: 1, z: 2.2 }, { v: 'vampire.crystal', n: 12, z: 2.2 }, { v: 'vampire.goldRing', scale: 0.5 }, { shake: 0.6 }],
  whiff: [{ v: 'vampire.greenRing', scale: 0.4 }, { v: 'vampire.mote', n: 3, z: 1 }],
  summon: [{ v: 'vampire.mote', n: 8, z: 3 }, { v: 'vampire.goldRing', scale: 0.5 }],
  impact: [{ v: 'vampire.flash', n: 1, z: 1 }, { v: 'vampire.crater' }, { v: 'vampire.shock', scale: 0.55 }, { v: 'vampire.debris', n: 16, z: 0.5 }, { v: 'vampire.dust', n: 14 }, { shake: 2.2 }],
  stopOn: [{ v: 'vampire.shock' }, { v: 'vampire.flash', n: 1, z: CHEST }, { v: 'vampire.shard', n: 14, z: 2 }, { shake: 1.4 }],
  restore: [{ v: 'vampire.shock', scale: 0.8 }, { v: 'vampire.flash', n: 1, z: CHEST }, { v: 'vampire.mote', n: 10, z: 2 }, { shake: 0.8 }],
  ankle: [{ v: 'vampire.shard', n: 8, z: 1 }, { v: 'vampire.goldRing', scale: 0.5 }],
  awaken: [{ v: 'vampire.shock', scale: 0.7 }, { v: 'vampire.flash', n: 1, z: CHEST }, { v: 'vampire.shard', n: 12, z: 2 }, { shake: 1.2 }],
  steal: [{ v: 'vampire.goldRing', scale: 0.6 }, { v: 'vampire.mote', n: 6, z: 1.5 }],
};
// the aura: base a thin gold line rising, a few angular motes, a dark outline; awakened: brighter, gold-green, slow
// geometric fragments and a gold rim
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'vampire.awake' : 'vampire.base', blend: 3, restrain: awake ? 1.05 : 1.45, style: ID, palette: C, awakened: awake,
    clocks: { fast: 8, med: 1.2, slow: 0.1, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: awake ? { cols: [C.gold, HOT, C.green], thick: [0.25, 0.55], pulse: 1.2, protrude: [1, 2.2], alpha: [0.45, 0.9], add: true }
        : { cols: [C.charcoal, C.burgundy, C.gold], thick: [0.25, 0.5], pulse: 0.9, protrude: [1, 1.8], alpha: [0.4, 0.85], add: false },
      light: { col: C.gold, r: [1, 1.4 * k], k: [0.05, 0.18] },
    },
    // (q14) aura families GEOMETRIC + ATMOSPHERIC: THE STOPPED CLOCK. A thin crown of small gold diamonds over his
    // head that does not spin smoothly: it ticks (twelve snaps a turn, like a second hand); in motion the atmospheric
    // ghost leaves his own silhouette behind in gold (the moment he left), a small gold light. No flames, no motes.
    // The trail is angular segments with chevrons (a clock hand's ticks), not the shared thread.
    family: [
      { type: 'geometric', n: awake ? [5, 7] : [4, 5], sides: 4, size: [0.12, awake ? 0.2 : 0.16], r: [0.9, 1.1], h: [1, 1], rings: 1, spin: 0.08, step: 12, selfSpin: 0, layout: 'crown', converge: 0.5, lattice: awake, fill: 0.5, cols: [C.white, C.gold, C.burgundy], front: 0.8 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: C.gold, r: [0.6, 1.0], k: [0.03, awake ? 0.12 : 0.07] }, ghost: { col: C.gold, every: awake ? 0.09 : 0.14, life: awake ? 0.4 : 0.28, alpha: awake ? 0.42 : 0.3, minSpeed: 9 }, front: 0 },
    ],
    states: { idle: 0.3, walk: 0.42, sprint: 0.85, dribble: 0.6, ability: 0.95, awakened: 0.3 },
    comps: [],
    trail: { style: 'segments', joint: 'body', cols: awake ? [HOT, C.gold, C.burgundy] : [C.gold, C.burgundy, C.charcoal], core: awake ? C.white : HOT, width: 0.1, life: 0.24, minSpeed: 7, maxSpeed: 16, k: [0.15, 0.9] },
    react: { footPlant: [] },
    impacts: IMPACTS,
  };
}
// the Vampiric Zone look (a second aura): burgundy motes and a slow dark-red ring
function zoneProfile() {
  return {
    id: 'vampire.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 8, med: 1.2, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'vampire.mote', rate: [1, 4], at: 'ring', r: 1.1, z: [0.1, 1.6], clock: 'fast' },
      { type: 'ring', period: 1.2, n: 1, r0: 0.6, r1: [1.1, 1.4], w: 0.03, col: C.burgundy, alpha: [0.25, 0.55] },
    ],
    impacts: { on: [{ v: 'vampire.greenRing', scale: 1.2 }, { v: 'vampire.mote', n: 10, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'vampire ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = IMPACTS[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || ['#ffffff', C.gold], rim: C.charcoal }); };
  const toast = (p, text) => { if (p === anime.player && text) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal: ['#ffffff', C.gold], follow: p }); };

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'vampire', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); r.st?.stop?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null, st: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('vampire.'));
      // the Freeze stance pose ends with its ability (a cancel too)
      if (stances.has(p) && !(layer.abilities.running(p) || []).some((x) => x.ab.id === IDS.freeze)) { stances.get(p)?.stop?.(); stances.delete(p); }
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); r.st?.stop?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'vampire fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 48) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  let stop = null;    // { who, t0, on, restore } - Time Stop as the viewer sees it
  const stances = new Map();   // p -> pose handle (Freeze)

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'vampire')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'vampire:skip':
        if (s === 'compress') { pose(p, 'vampire.compress', 0.24, {}); play(cx, 'compress', pt(p), p); sfx('vampire.tick', p, { v: 0.8 }); }
        else if (s === 'skip') {
          if (e.from && p?.pos) { try { fx.afterimage?.(p, C.white, { dx: e.from.x - p.pos.x, dy: e.from.y - p.pos.y, life: 0.4, alpha: 0.55 }); } catch { /* (no snapshot) */ } }
          mark({ kind: 'fracture', at: e.from, dur: 0.45, seed: 1 });
          mark({ kind: 'fracture', at: at0(p), dur: 0.5, seed: 2, big: true });
          mark({ kind: 'seam', at: at0(p), dur: 0.22 });
          if (!fx.afterimage) v3?.ghosts?.(p, { col: C.white, every: 0.03, life: 0.25, dur: 0.1 });
          play(cx, 'land', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('vampire.snap', p, { v: 0.9 });
          name(p, 'TIME SKIP');
        } else if (s === 'miss') { play(cx, 'whiff', pt(p), p); sfx('vampire.fizzle', p, { v: 0.4 }); }
        break;
      case 'vampire:back':
        if (s === 'fold') { if (e.to) mark({ kind: 'link', a: at0(p), b: e.to, who: p, dur: 0.35 }); sfx('vampire.back', p, { v: 0.8 }); }
        else if (s === 'back') {
          if (e.from && p?.pos) { try { fx.afterimage?.(p, C.gold, { dx: e.from.x - p.pos.x, dy: e.from.y - p.pos.y, life: 0.3, alpha: 0.5 }); } catch { /* (no snapshot) */ } }
          mark({ kind: 'link', a: e.from, b: at0(p), dur: 0.4, fade: true });
          mark({ kind: 'fracture', at: at0(p), dur: 0.4, seed: 3 });
          play(cx, 'back', pt(p), p); name(p, 'GO BACK');
        } else if (s === 'miss') { play(cx, 'whiff', pt(p), p); sfx('vampire.fizzle', p, { v: 0.4 }); }
        break;
      case 'vampire:dash':
        if (s === 'charge') { pose(p, 'vampire.compress', 0.2, {}); sfx('vampire.tick', p, { v: 0.7 }); }
        else if (s === 'skip') {
          if (e.from && p?.pos) { try { fx.afterimage?.(p, C.white, { dx: e.from.x - p.pos.x, dy: e.from.y - p.pos.y, life: 0.3, alpha: 0.5 }); } catch { /* (no snapshot) */ } }
          mark({ kind: 'slash', a: e.from, b: at0(p), dur: 0.3 });
          mark({ kind: 'negative', at: at0(p), dur: 0.14 });
          play(cx, 'dash', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('vampire.snap', p, { v: 0.9 });
          for (const q of e.frozen || []) { play(cx, 'frozen', pt(q), q); sfx('vampire.crystal', q, { v: 0.6 }); }
          name(p, 'TIME SKIP DASH');
        }
        break;
      case 'vampire:freeze':
        if (s === 'stance') { stances.get(p)?.stop?.(); stances.set(p, pose(p, 'vampire.stance', Infinity, {})); mark({ kind: 'reach', who: p, dur: e.dur || FREEZE.window, r: e.r || FREEZE.reach }); sfx('vampire.stance', p, { v: 0.6 }); name(p, 'FREEZE'); }
        else {
          stances.get(p)?.stop?.(); stances.delete(p); drop((m) => m.kind === 'reach' && m.who === p);
          if (s === 'reach') { pose(p, 'vampire.reach', 0.4, {}); sfx('vampire.grab', p, { v: 0.8 }); if (e.to) mark({ kind: 'grab', who: p, to: e.victim, dur: 0.3 }); }
          else if (s === 'catch') { const q = e.victim; play(cx, 'catch', pt(q), q); sfx('vampire.crystal', q, { v: 1 }); }
          else { play(cx, 'whiff', pt(p), p); sfx('vampire.fizzle', p, { v: 0.4 }); }
        }
        break;
      case 'vampire:roller':
        if (s === 'summon') { pose(p, 'vampire.summon', 0.75, {}); play(cx, 'summon', pt(p), p); sfx('vampire.fall', e.victim || p, { v: 0.9 }); drop((m) => m.kind === 'roller' && m.who === p); mark({ kind: 'roller', who: p, victim: e.victim, spot: null, fall: e.fall || ROLLER.fall, dur: (e.fall || ROLLER.fall) + ROLLER.settle + ROLLER.lift + 0.1 }); name(p, 'STEAM ROLLER'); }
        else if (s === 'lock') { const m = marks.find((x) => x.kind === 'roller' && x.who === p); if (m && e.spot) m.spot = { ...e.spot }; }
        else if (s === 'impact') {
          const m = marks.find((x) => x.kind === 'roller' && x.who === p);
          if (m) { m.landed = now(); if (e.spot) m.spot = { ...e.spot }; }
          if (e.spot) { play(cx, 'impact', { x: e.spot.x, y: e.spot.y, z: 0 }, e.hit || p); sfx('vampire.boom', e.hit || p, { v: 1 }); mark({ kind: 'crater', at: e.spot, dur: 2.4 }); }
          if (e.hit) { play(cx, 'frozen', pt(e.hit), e.hit); }
        } else if (s === 'lift') { const m = marks.find((x) => x.kind === 'roller' && x.who === p); if (m) m.lift = now(); sfx('vampire.lift', p, { v: 0.5 }); }
        break;
      case 'vampire:stop':
        if (s === 'windup') { pose(p, 'vampire.stop', 0.8, {}); sfx('vampire.tick', p, { v: 0.9 }); stop = { who: p, t0: now(), on: null, restore: null }; toast(p, e.toast); name(p, 'TIME STOP', ['#ffffff', C.gold]); }
        else if (s === 'on') { play(cx, 'stopOn', pt(p), p); sfx('vampire.stop', p, { v: 1 }); sfx('vampire.hum', p, { v: 0.6 }); if (!stop || stop.who !== p) stop = { who: p, t0: now(), on: null, restore: null }; stop.on = now(); mark({ kind: 'pressure', who: p, at: at0(p), dur: 0.7 }); }
        else if (s === 'mark') { const q = e.victim; if (q) { mark({ kind: 'doom', who: q, dur: 6 }); sfx('vampire.mark', q, { v: 0.6 }); } }
        else if (s === 'restore') {
          play(cx, 'restore', pt(p), p); sfx('vampire.resume', p, { v: 0.9 });
          if (stop) stop.restore = now(); else stop = { who: p, t0: now(), on: null, restore: now() };
          drop((m) => m.kind === 'doom');
          for (const q of e.ankles || []) play(cx, 'ankle', pt(q), q);
        }
        break;
      case 'vampire:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('vampire.zone', p, { v: 0.7 }); name(p, 'VAMPIRIC', ['#ffffff', C.burgundy]); }
        else if (s === 'steal') { play(cx, 'steal', pt(p), p); sfx('vampire.mark', p, { v: 0.5 }); }
        else if (s === 'recover') play(cx, 'back', pt(p), p);
        break;
      case 'vampire:awaken':
        if (s === 'start') { play(cx, 'awaken', pt(p), p); }
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('vampire.')) sfx('vampire.fizzle', p, { v: 0.35 });
    }
  };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : null);
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('vampire:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 0.55, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (dash && (i % dash) >= dash / 2) continue; const a = from + ((to - from) * i) / n; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1); }
  };
  const fillEllipse = (ctx, cx, cy, rx, ry, col) => { ctx.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1)))); ctx.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1); } };
  const line = (ctx, a, b, col, w = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w);
  };
  // a thin angular time fracture: a few jagged straight segments out from c (fixed shapes from the seed)
  const fracture = (ctx, c, size, seed, cols, alpha) => {
    ctx.globalAlpha = alpha;
    for (let k = 0; k < 5; k++) {
      let x = c.x, y = c.y;
      const a0 = (k / 5) * TAU + Math.sin(seed * 12.9 + k * 7.1) * 0.5;
      for (let j = 0; j < 3; j++) {
        const a = a0 + Math.sin(seed * 3.3 + k * 1.7 + j * 2.9) * 0.6, L = size * (0.5 + 0.25 * j);
        const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L * 0.6;
        line(ctx, { x, y }, { x: nx, y: ny }, cols[(k + j) % cols.length], j < 2 ? 2 : 1);
        x = nx; y = ny;
      }
    }
    ctx.globalAlpha = 1;
  };
  // the ROAD ROLLER: a clean pixel prop seen from the 3/4 top-down camera - the front drum (charcoal, white rim
  // highlights, rolling stripes), a gold frame and engine box behind it, a small dark cab and an exhaust stack. x, y =
  // the drum's ground centre in px; z = its height in ft; wob = a small sideways wobble (px); k = scale.
  function roller(ctx, x, y, z, wob, k, alpha = 1) {
    const S = (v) => Math.max(1, Math.round(v * k));
    const X = Math.round(x + wob), Y = Math.round(y - z * HZ * PPF);
    const dw = S(30), dh = S(14), bw = S(26), bh = S(16);
    ctx.globalAlpha = alpha;
    // the body (engine box) behind the drum, the cab on it, the exhaust
    px(ctx, X - (bw >> 1), Y - dh - bh + S(4), C.gold, bw, bh);
    px(ctx, X - (bw >> 1), Y - dh - bh + S(4), HOT, bw, 1);
    px(ctx, X - (bw >> 1), Y - dh + S(3), '#a67c1e', bw, S(2));
    for (let i = 0; i < 3; i++) px(ctx, X - (bw >> 1) + S(3), Y - dh - bh + S(8) + i * S(3), '#8a6618', S(8), 1);   // the grille
    px(ctx, X - S(2), Y - dh - bh - S(6), DARK, S(12), S(10));
    px(ctx, X - S(1), Y - dh - bh - S(5), '#5a6a78', S(10), S(4));      // the cab window (glass, no figure)
    px(ctx, X - (bw >> 1) + S(2), Y - dh - bh - S(8), STEEL, S(2), S(8));
    px(ctx, X - (bw >> 1) + S(2), Y - dh - bh - S(9), DARK, S(2), 1);
    // the drum: a cylinder lying across, rim highlights, rolling stripes
    px(ctx, X - (dw >> 1) - S(2), Y - dh, C.gold, S(2), dh);             // the yoke arms
    px(ctx, X + (dw >> 1), Y - dh, C.gold, S(2), dh);
    px(ctx, X - (dw >> 1), Y - dh, STEEL, dw, dh);
    px(ctx, X - (dw >> 1), Y - dh, STEEL2, dw, S(3));
    px(ctx, X - (dw >> 1), Y - S(3), DARK, dw, S(3));
    for (let i = 1; i < 5; i++) px(ctx, X - (dw >> 1) + Math.round((dw * i) / 5), Y - dh + S(2), '#2c2b31', 1, dh - S(4));
    px(ctx, X - (dw >> 1), Y - dh + S(4), C.white, 1, dh - S(8));         // rim highlights
    px(ctx, X + (dw >> 1) - 1, Y - dh + S(4), C.white, 1, dh - S(8));
    px(ctx, X - (dw >> 1) + S(2), Y - dh + 1, '#8c8a96', dw - S(4), 1);
    ctx.globalAlpha = 1;
  }

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'fracture' && m.at) {
          const c = W2S(m.at.x, m.at.y), u = smooth(age / 0.08), fade = 1 - smooth((age - m.dur * 0.5) / (m.dur * 0.5));
          fracture(ctx, c, (m.big ? 14 : 9) * u, m.seed, [C.gold, C.white, HOT], 0.95 * fade);
        } else if (m.kind === 'seam' && m.at) {
          // the landing seam: a thin vertical white-gold cut through where he reappears, closing fast
          const c = W2S(m.at.x, m.at.y), k = 1 - smooth(age / m.dur), h = Math.round(46 * k);
          ctx.globalAlpha = 0.9 * k;
          px(ctx, Math.round(c.x) - 1, Math.round(c.y) - h, C.gold, 3, h + 4);
          px(ctx, Math.round(c.x), Math.round(c.y) - h - 4, C.white, 1, h + 8);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'reach' && m.who?.pos && seen(m.who)) {
          // the Freeze stance's reach: a dashed gold ring at his feet, ticking inward as the window runs out
          const c = W2S(m.who.pos.x, m.who.pos.y), r = (m.r || FREEZE.reach) * PPF, left = clamp(1 - age / m.dur, 0, 1);
          ctx.globalAlpha = 0.55 * smooth(age / 0.12);
          ellipse(ctx, c.x, c.y, r, C.gold, { n: Math.max(64, Math.round(TAU * r / 2)), dash: 6, from: age * 0.6, to: age * 0.6 + TAU });
          ellipse(ctx, c.x, c.y, r * left, C.pale, { n: 48, dash: 4, from: -age, to: -age + TAU });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'roller' && (m.victim?.pos || m.spot)) {
          // the growing shadow: it follows the victim until the lock, then stays; dark and wide as the roller nears
          const s = m.spot || m.victim.pos, c = W2S(s.x, s.y), u = clamp(age / m.fall, 0, 1), lifted = m.lift ? smooth((t - m.lift) / ROLLER.lift) : 0;
          const rx = Math.round((1.2 + 2.4 * u) * PPF * (1 - 0.5 * lifted)), ry = Math.max(1, Math.round(rx * 0.45));
          ctx.globalAlpha = (0.25 + 0.45 * u) * (1 - lifted);
          fillEllipse(ctx, c.x, c.y, rx, ry, DARK);
          ctx.globalAlpha = 1;
          if (!m.landed && m.spot) ellipse(ctx, c.x, c.y, ROLLER.hitR * PPF, C.gold, { n: 72, dash: 6 });
        } else if (m.kind === 'crater' && m.at) {
          // the crater: a dark dented ring with cracks running out, fading
          const c = W2S(m.at.x, m.at.y), fade = 1 - smooth((age - m.dur + 0.6) / 0.6), r = 2.6 * PPF;
          ctx.globalAlpha = 0.55 * fade; fillEllipse(ctx, c.x, c.y, Math.round(r), Math.round(r * 0.5), '#1a1815'); ctx.globalAlpha = 0.8 * fade;
          ellipse(ctx, c.x, c.y, r, '#8a826e', { n: 64 });
          fracture(ctx, c, 11, 7, ['#151310', '#3a352c'], 0.85 * fade);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'pressure' && m.at) {
          // Time Stop's gold pressure ring sweeping out from him
          const c = W2S(m.at.x, m.at.y), u = smooth(age / m.dur), r = (2 + 26 * u) * PPF;
          ctx.globalAlpha = 0.8 * (1 - u);
          ellipse(ctx, c.x, c.y, r, C.gold, { n: Math.max(96, Math.round(TAU * r / 3)) });
          ellipse(ctx, c.x, c.y, r - 2, C.white, { n: Math.max(96, Math.round(TAU * r / 3)), dash: 6 });
          ctx.globalAlpha = 1;
        }
      }
      // every athlete a Vampire move holds frozen: a still pale-green crystalline ring and dark outline ticks
      const pl = playOf(layer);
      for (const en of pl?.time?.all?.() || []) {
        const q = en.who;
        if (!q?.pos || en.scale > 0 || !String(en.source || '').startsWith('vampire.') || !seen(q)) continue;
        const c = W2S(q.pos.x, q.pos.y), r = 1.15 * PPF;
        ctx.globalAlpha = 0.8; ellipse(ctx, c.x, c.y, r, C.pale, { n: 40 }); ctx.globalAlpha = 1;
        for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.5; px(ctx, c.x + Math.cos(a) * (r + 2), c.y + Math.sin(a) * (r + 2) * 0.55, k & 1 ? C.white : C.pale, 2, 2); }
      }
    } catch (e) { layer.report?.(e, 'vampire ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now(), pl = playOf(layer);
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'link' && m.a && (m.b || m.who?.pos)) {
          // Go Back: a thin golden line joins both positions, brightening at the stored origin
          const b0 = m.b || m.who.pos, a = W2S(m.a.x, m.a.y, 1.4), b = W2S(b0.x, b0.y, 1.4), fade = m.fade ? 1 - smooth(age / m.dur) : smooth(age / 0.08);
          ctx.globalAlpha = 0.85 * fade; line(ctx, a, b, C.gold); line(ctx, { x: a.x, y: a.y - 1 }, { x: b.x, y: b.y - 1 }, HOT);
          px(ctx, b.x - 2, b.y - 2, C.white, 5, 5); ctx.globalAlpha = 1;
        } else if (m.kind === 'slash' && m.a && m.b) {
          // Time Skip Dash: a golden directional slash along the skip, sharp at the head
          const a = W2S(m.a.x, m.a.y, 1.2), b = W2S(m.b.x, m.b.y, 1.2), u = smooth(age / 0.05), fade = 1 - smooth((age - 0.06) / (m.dur - 0.06));
          const e = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
          ctx.globalAlpha = 0.9 * fade;
          line(ctx, { x: a.x, y: a.y + 1 }, { x: e.x, y: e.y + 1 }, C.burgundy, 2);
          line(ctx, a, e, C.gold, 2);
          line(ctx, { x: a.x + (e.x - a.x) * 0.5, y: a.y + (e.y - a.y) * 0.5 }, e, C.white);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'negative' && m.at) {
          // the brief negative-colour accent at the landing: a few thin offset slices of difference across his body
          // (a time cut, never a box and never full screen)
          const c = W2S(m.at.x, m.at.y, 2.5), k = 1 - smooth(age / m.dur), r = Math.round(1.6 * PPF);
          ctx.save(); ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = 0.8 * k; ctx.fillStyle = '#ffffff';
          for (let i = 0; i < 5; i++) { const off = Math.round(Math.sin(i * 2.3 + 1) * r * 0.5), y = Math.round(c.y - r * 1.4 + i * r * 0.62); ctx.fillRect(Math.round(c.x - r + off), y, Math.round(r * (1.2 + 0.4 * Math.cos(i * 1.7))), i % 2 ? 1 : 2); }
          ctx.restore();
        } else if (m.kind === 'grab' && m.who?.pos && m.to?.pos) {
          // the reach: a thin gold line from his hand to the defender, a pale crystalline knot at the contact
          const h = m.who.J?.hand?.[-(m.who.d?.hand || 1)] || null, a = h ? W2S(h.x, h.y, h.z || 0) : W2S(m.who.pos.x, m.who.pos.y, 3), b = W2S(m.to.pos.x, m.to.pos.y, 3);
          const fade = 1 - smooth((age - 0.15) / 0.15);
          ctx.globalAlpha = fade; line(ctx, a, b, C.gold); px(ctx, b.x - 2, b.y - 2, C.pale, 5, 5); px(ctx, b.x - 1, b.y - 1, C.white, 3, 3); ctx.globalAlpha = 1;
        } else if (m.kind === 'doom' && m.who?.pos && seen(m.who)) {
          // a stopped opponent he dribbled at: a small gold cross above the head (his ankles go when time moves)
          const c = W2S(m.who.pos.x, m.who.pos.y, 7.2), k = 0.7 + 0.3 * Math.sin(age * 8);
          ctx.globalAlpha = k; line(ctx, { x: c.x - 3, y: c.y - 3 }, { x: c.x + 3, y: c.y + 3 }, C.gold, 2); line(ctx, { x: c.x - 3, y: c.y + 3 }, { x: c.x + 3, y: c.y - 3 }, C.gold, 2); ctx.globalAlpha = 1;
        } else if (m.kind === 'roller' && (m.victim?.pos || m.spot)) {
          // the roller itself: falling from high above (eased in, a small wobble), settled, then lifting away
          const s = m.spot || m.victim.pos, c = W2S(s.x, s.y), u = clamp(age / m.fall, 0, 1);
          const fallZ = 16 * (1 - u * u), lift = m.lift ? smooth((t - m.lift) / ROLLER.lift) : 0;
          const z = m.landed ? 18 * lift * lift : fallZ, wob = m.landed ? 0 : Math.round(Math.sin(age * 22) * 2 * (1 - u));
          const sq = m.landed && t - m.landed < 0.08 ? 1 : 0;
          roller(ctx, c.x, c.y + sq, z, wob, 0.9 * (1 + 0.15 * (1 - u)), 1 - lift);
        }
      }
      void pl;
    } catch (e) { layer.report?.(e, 'vampire air'); }
  });
  // Time Stop as the viewer sees it: a brief colour turn at the stop and at the restore (eased, once each - no strobe),
  // between them a still green-grey cast, angular gold fractures in from the screen's edges and a five-tick clock
  anime.hooks.draw.screen?.push?.((ctx, W, Hh) => {
    try {
      if (!stop) return;
      const t = now(), age = t - stop.t0;
      if (stop.restore && t - stop.restore > 0.5) { stop = null; return; }
      if (age > STOP.dribble + STOP.dur + STOP.restore + 1) { stop = null; return; }
      const turn = stop.restore ? 0.6 * (1 - smooth((t - stop.restore) / 0.35)) : stop.on ? 0.6 * (1 - smooth((t - stop.on) / 0.35)) : 0;
      ctx.save();
      if (turn > 0.02) { ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = turn; ctx.fillStyle = '#e8d8a0'; ctx.fillRect(0, 0, W, Hh); }
      if (stop.on && !stop.restore) {
        const k = smooth((t - stop.on) / 0.3);
        ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = 0.6 * k; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, Hh);
        ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.3 * k; ctx.fillStyle = '#9fb898'; ctx.fillRect(0, 0, W, Hh);
        ctx.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 8; i++) {
          const cx0 = i % 2 ? W : 0, cy0 = (i >> 1) % 2 ? Hh : 0;
          const x0 = i < 4 ? cx0 : W / 2 + (i % 2 ? 1 : -1) * W * 0.25, y0 = i < 4 ? cy0 : (i % 2 ? 0 : Hh);
          let x = x0, y = y0;
          const ang = Math.atan2(Hh / 2 - y0, W / 2 - x0) + Math.sin(i * 12.9898) * 0.3;
          ctx.globalAlpha = 0.65 * k;
          for (let j = 1; j <= 4; j++) {
            const a = ang + Math.sin(i * 78.233 + j * 3.1) * 0.55, L = Math.min(W, Hh) * 0.045;
            const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L;
            line(ctx, { x, y }, { x: nx, y: ny }, j % 2 ? C.gold : '#ffffff', j < 3 ? 2 : 1);
            x = nx; y = ny;
          }
        }
        const left = Math.max(0, STOP.dur - (t - stop.on)), n = Math.ceil(left);
        for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.85 * k; px(ctx, W / 2 - 22 + i * 10, 6, i < n ? C.gold : '#3a3a3a', 6, 3); }
      }
      ctx.restore();
    } catch (e) { layer.report?.(e, 'vampire screen'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); for (const s of stances.values()) s?.stop?.(); stances.clear(); zw?.off(); marks.length = 0; stop = null; },
  };
}
