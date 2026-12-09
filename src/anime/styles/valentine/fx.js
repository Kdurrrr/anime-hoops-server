// VALENTINE presentation (request 12 §17 "VFX"): the fx2 'valentine' aura (a thin pink-gold line with a few lavender
// motes; awakened: brighter, gold-rimmed, slow mirrored fragments), the LoveTrain Zone look, the 'valentine' cue handler
// (fx3 registry: a borrowed move keeps these effects), two poses on the real bodies (the open-handed call that sends a
// duplicate, the presented ball of Duplication) and the draw hooks: vertical dimensional seams (a gold-edged slit with
// a pink core that opens and closes) wherever a duplicate steps out or he reverses, alternating pink-gold ribbons along
// the Flag Breaker's zigzag with a white-gold burst at its end, a clean pixel FLAG prop carried by the Flag Slam
// duplicate (a pole and a plain striped pennant - no emblem) with a white-pink contact flash and a gold pressure ring,
// Inverted World's region (a slow lavender-gold ring round him) and a small mirrored mark over every affected
// opponent, the tall Sky Block opening with angular fragments at the ball, the relay's thin white passing streaks
// (Duplication / Dirty Dunks) and gold energy to the buffed teammates, the Dirty Dunk's golden fracture and pink-white
// crater, and LoveTrain's pink arc to the opponent an ankle break was sent to. The duplicates themselves are the
// shared actors (play.actors), drawn by fx/v4.js with his own renderer. Pixel art only: never a face, eyes or a figure.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, INV, DUP, DIRTY } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const HOT = '#fff0b8', PINK2 = '#c84f8a', POLE = '#d8d2c8';

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('valentine.spark', 'spark', { colors: [C.white, HOT, C.pink], speed: [2, 5] });
  defineMat('valentine.dust', 'dust', { colors: ['#c8b8c0', '#8c7c88'] });
  defineV('valentine.frag', { kind: 'shard', colors: [C.pink, C.lav, C.white, C.gold], edge: C.white, life: [0.22, 0.42], size: [0.04, 0.08], aspect: [0.25, 0.45], speed: [3, 7], up: [0.4, 2], spin: [3, 7], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('valentine.flash', { kind: 'flare', colors: [C.white, '#ffd0e4'], core: '#ffffff', life: [0.06, 0.1], size: [0.2, 0.3], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('valentine.goldFlash', { kind: 'flare', colors: [HOT, C.gold], core: '#ffffff', life: [0.06, 0.1], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('valentine.ring', { kind: 'shock', colors: [C.white, '#ffd0e4', C.pink], core: C.white, life: [0.24, 0.32], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('valentine.goldRing', { kind: 'fring', gaps: 8, colors: [C.gold, HOT], core: HOT, life: [0.4, 0.5], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('valentine.lavRing', { kind: 'shock', colors: [C.lav, C.indigo], core: C.lav, life: [0.3, 0.4], size: [0.9, 1.1], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('valentine.shock', { kind: 'shock', colors: [C.white, HOT, C.gold, C.pink], core: C.white, life: [0.5, 0.65], size: [3.5, 4.5], sizeCurve: 'easeOutCubic', w: 0.08, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('valentine.crater', { kind: 'shock', colors: [C.white, '#ffd0e4', PINK2, C.indigo], core: C.white, life: [0.5, 0.7], size: [0.8, 1.0], sizeCurve: 'easeOutCubic', w: 0.12, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('valentine.debris', { kind: 'shard', colors: ['#b89a7c', '#8a6e58', C.gold, PINK2], edge: '#e8d8c8', life: [0.5, 0.9], size: [0.06, 0.12], aspect: [0.4, 0.8], speed: [4, 9], up: [3, 7], spin: [4, 9], drag: 1.5, grav: 22, alpha: 'fadeOut', layer: 'air' });
  defineV('valentine.mote', { kind: 'spark', colors: [C.pink, C.gold, C.lav], life: [0.3, 0.55], size: [0.015, 0.03], speed: [0.3, 0.9], up: [0.4, 1.2], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('valentine.goldMote', { kind: 'spark', colors: [C.gold, HOT], life: [0.4, 0.7], size: [0.015, 0.03], speed: [0.2, 0.6], up: [0.6, 1.4], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('valentine.streak', { kind: 'streak', colors: [C.white, '#ffd0e4', C.pink], life: [0.1, 0.18], len: [0.6, 1.2], speed: [9, 15], dir: 'back', spread: 0.25, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the poses on the real bodies (visual only: the real joints never move)
  // the call: one open hand thrown out toward where the duplicate goes, chin up
  definePose('valentine.call', { in: 0.03, out: 0.18, dur: 0.45, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.1);
    P.nod = -0.25 * k; P.twist = h * 0.2 * k; P.wide = 0.25;
    H(P, -h, 0.6 + 0.6 * k, -h * 0.3, 0.6 * k, 1, 1);
  } });
  // Duplication: the ball presented in front at chest height, the other hand open to the side (symmetry)
  definePose('valentine.present', { in: 0.05, out: 0.25, dur: 1.6, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.15);
    P.nod = -0.2 * k; P.crouch = 0.08; P.wide = 0.3;
    H(P, h, 0.55 * k + 0.3, h * 0.05, 0.3 * k, 1, 1);
    H(P, -h, 0.2, -h * (0.4 + 0.7 * k), 0.1, 1, 1);
  } });
}

const IMPACTS = {
  seam: [{ v: 'valentine.goldFlash', n: 1, z: 2 }, { v: 'valentine.frag', n: 5, z: 2 }],
  zig: [{ v: 'valentine.mote', n: 3, z: 0.8 }, { v: 'valentine.dust', n: 2 }],
  dash: [{ v: 'valentine.streak', n: 5, dir: 'with' }, { v: 'valentine.ring', scale: 0.6 }],
  end: [{ v: 'valentine.flash', n: 1, z: 1.6 }, { v: 'valentine.goldFlash', n: 1, z: 1.2 }, { v: 'valentine.frag', n: 8, z: 1.4 }, { v: 'valentine.goldRing', scale: 0.6 }],
  knock: [{ v: 'valentine.flash', n: 1, z: 1.8 }, { v: 'valentine.ring', scale: 0.55 }, { v: 'valentine.dust', n: 6 }, { shake: 0.8 }],
  slam: [{ v: 'valentine.flash', n: 1, z: 2.4 }, { v: 'valentine.goldRing', scale: 0.8 }, { v: 'valentine.frag', n: 10, z: 2 }, { v: 'valentine.dust', n: 8 }, { shake: 1.2 }],
  refused: [{ v: 'valentine.lavRing', scale: 0.45 }, { v: 'valentine.mote', n: 3, z: 1.5 }],
  invert: [{ v: 'valentine.lavRing', scale: 1.2 }, { v: 'valentine.mote', n: 8, z: 1.6 }],
  enter: [{ v: 'valentine.lavRing', scale: 0.4 }],
  block: [{ v: 'valentine.flash', n: 1, z: 0 }, { v: 'valentine.frag', n: 12, z: 0 }, { shake: 0.8 }],
  pass: [{ v: 'valentine.goldFlash', n: 1, z: 2.2 }, { v: 'valentine.mote', n: 3, z: 2 }],
  buff: [{ v: 'valentine.goldRing', scale: 0.6 }, { v: 'valentine.goldMote', n: 6, z: 1.6 }],
  rise: [{ v: 'valentine.flash', n: 1, z: 2.4 }, { v: 'valentine.frag', n: 8, z: 2 }, { v: 'valentine.ring', scale: 0.7 }],
  impact: [{ v: 'valentine.flash', n: 1, z: 1 }, { v: 'valentine.crater' }, { v: 'valentine.shock', scale: 0.5 }, { v: 'valentine.ring', scale: 1.6 }, { v: 'valentine.goldRing', scale: 1.1 }, { v: 'valentine.debris', n: 18, z: 0.5 }, { v: 'valentine.dust', n: 14 }, { shake: 2.4 }],
  redirect: [{ v: 'valentine.flash', n: 1, z: 2 }, { v: 'valentine.ring', scale: 0.5 }],
  back: [{ v: 'valentine.goldFlash', n: 1, z: 1.6 }, { v: 'valentine.goldRing', scale: 0.5 }],
  awaken: [{ v: 'valentine.shock', scale: 0.7 }, { v: 'valentine.flash', n: 1, z: CHEST }, { v: 'valentine.frag', n: 12, z: 2 }, { shake: 1.0 }],
};
// the aura: base a thin pink-gold line and a few lavender motes; awakened: brighter, gold-rimmed
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'valentine.awake' : 'valentine.base', blend: 3, restrain: awake ? 1.05 : 1.45, style: ID, palette: C, awakened: awake,
    clocks: { fast: 8, med: 1.2, slow: 0.1, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: awake ? { cols: [C.gold, HOT, C.pink], thick: [0.25, 0.55], pulse: 1.1, protrude: [1, 2.2], alpha: [0.45, 0.9], add: true }
        : { cols: [C.indigo, C.pink, C.gold], thick: [0.25, 0.5], pulse: 0.9, protrude: [1, 1.8], alpha: [0.4, 0.8], add: false },
      light: { col: C.pink, r: [1, 1.4 * k], k: [0.05, 0.16] },
    },
    // (q14) the aura family: SPATIAL - short straight seams (no bow) that tear open beside him with a pink void and
    // a gold lip, plus an atmospheric pink GHOST: when he moves, copies of him are left a step behind (his own
    // sprite, re-posed by the shared aura; never a drawn figure). Idle: a seam now and then; awakened: more, wider.
    family: [
      { type: 'spatial', seams: awake ? [1, 3] : [0, 1], seamLen: [1.4, awake ? 2.4 : 1.8], curve: 0, life: [0.5, 0.9], r: 1.1, h: [0.4, 1.2], open: awake ? 4 : 2, refract: awake ? 2 : 1, refractR: 0.4, layers: 1, sides: 0, spin: 0, fill: 0.1, compress: 0.05, cols: [HOT, C.indigo, C.pink], front: 0.5 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: C.pink, r: [0.8, 1.2], k: [0.03, awake ? 0.12 : 0.06] }, ghost: { col: awake ? C.pink : C.lav, every: awake ? 0.09 : 0.14, life: awake ? 0.3 : 0.2, alpha: awake ? 0.45 : 0.3, minSpeed: awake ? 6 : 9 }, front: 0.3 },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.6, awakened: 0.3, ability: 0.35 },
    comps: [
      { type: 'emit', def: 'valentine.mote', rate: [0.5, 2 * k], at: 'ring', r: 0.8, z: [0.2, 2.4], clock: 'fast' },
      ...(awake ? [{ type: 'emit', def: 'valentine.goldMote', rate: [0.5, 2], at: 'ring', r: 1, z: [0.1, 1.4], clock: 'fast' }] : []),
    ],
    trail: { style: 'smear', joint: 'body', cols: awake ? [C.gold, HOT, C.pink] : [C.pink, C.lav, C.indigo], core: awake ? HOT : C.pink, width: 0.14, life: 0.2, minSpeed: 6, maxSpeed: 16, k: [0.2, 1] },
    react: { footPlant: [{ v: 'valentine.mote', n: 1, z: 0.1 }] },
    impacts: IMPACTS,
  };
}
// the LoveTrain Zone look: pink motes and a slow gold ring
function zoneProfile() {
  return {
    id: 'valentine.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 8, med: 1.2, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'valentine.mote', rate: [1, 4], at: 'ring', r: 1.1, z: [0.1, 1.6], clock: 'fast' },
      { type: 'ring', period: 1.2, n: 1, r0: 0.6, r1: [1.1, 1.4], w: 0.03, col: C.gold, alpha: [0.25, 0.55] },
    ],
    impacts: { on: [{ v: 'valentine.goldRing', scale: 1.2 }, { v: 'valentine.mote', n: 10, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ultKit): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'valentine ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = IMPACTS[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || ['#ffffff', C.pink], rim: C.indigo }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : null);

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'valentine', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('valentine.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    // the Flag Breaker ribbon: sample the runner's path while it runs
    for (const m of marks) if (m.kind === 'ribbon' && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 0.25) m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, t: now(), leg: m.leg }); if (m.pts.length > 80) m.pts.shift(); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'valentine fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 64) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'valentine')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'valentine:flag':
        if (s === 'start') { mark({ kind: 'ribbon', who: p, pts: [], leg: 0, dur: 3 }); name(p, 'FLAG BREAKER'); }
        else if (s === 'leg') {
          const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) m.leg = e.n;
          if (e.n > 1) mark({ kind: 'seam', at: e.at, dur: 0.3, h: 3.2 });
          play(cx, 'zig', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('valentine.zig', p, { v: 0.8 });
        } else if (s === 'dash') { const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) m.leg = 4; play(cx, 'dash', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('valentine.dash', p, { v: 0.9 }); try { fx.afterimage?.(p, C.pink, { life: 0.3, alpha: 0.45 }); } catch { /* (no snapshot) */ } }
        else if (s === 'hit') { if (e.ok && e.victim) { play(cx, 'knock', pt(e.victim), e.victim); sfx('valentine.knock', e.victim, { v: 0.9 }); mark({ kind: 'pressure', at: e.to, dur: 0.35 }); } }
        else if (s === 'refused') play(cx, 'refused', pt(e.victim), e.victim);
        else if (s === 'end') { const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) { m.done = now(); m.t0 = now() - 0.001; m.dur = 0.5; } play(cx, 'end', pt(p), p); }
        break;
      case 'valentine:slam':
        if (s === 'seam') { pose(p, 'valentine.call', 0.45, {}); mark({ kind: 'seam', at: e.seam, dur: 0.55, h: 5 }); mark({ kind: 'flag', who: p, dur: 1.2 }); play(cx, 'seam', { ...e.seam, z: 0 }, p); sfx('valentine.seam', p, { v: 0.8 }); sfx('valentine.mirror', p, { v: 0.6 }); name(p, 'FLAG SLAM'); }
        else if (s === 'hit') { const f = find((x) => x.kind === 'flag' && x.who === p); if (f) f.hit = now(); play(cx, 'slam', { ...e.to, z: 0 }, e.victim); sfx('valentine.flag', e.victim, { v: 1 }); mark({ kind: 'pressure', at: e.to, dur: 0.45, gold: true }); }
        else if (s === 'refused') { play(cx, 'refused', { ...e.at, z: 0 }, e.victim); sfx('valentine.fizzle', p, { v: 0.4 }); }
        else if (s === 'miss') sfx('valentine.fizzle', p, { v: 0.35 });
        else if (s === 'end') { sfx('valentine.close', p, { v: 0.5 }); drop((x) => x.kind === 'flag' && x.who === p && !x.hit); }
        break;
      case 'valentine:inverted':
        if (s === 'cast') { pose(p, 'valentine.call', 0.45, {}); sfx('valentine.invert', p, { v: 0.8 }); name(p, 'INVERTED WORLD', ['#ffffff', C.lav]); }
        else if (s === 'open') { mark({ kind: 'region', who: p, dur: e.dur || INV.dur, r: e.r || INV.r }); play(cx, 'invert', pt(p), p); try { fx.afterimage?.(p, C.lav, { dx: 0.8, dy: 0, life: 0.4, alpha: 0.35 }); fx.afterimage?.(p, C.pink, { dx: -0.8, dy: 0, life: 0.4, alpha: 0.35 }); } catch { /* (no snapshot) */ } }
        else if (s === 'enter') { if (e.victim) { mark({ kind: 'flipped', who: e.victim, dur: e.dur || INV.each }); play(cx, 'enter', pt(e.victim), e.victim); sfx('valentine.enter', e.victim, { v: 0.6 }); } }
        else if (s === 'close') drop((x) => x.kind === 'region' && x.who === p);
        break;
      case 'valentine:sky':
        if (s === 'seam') { pose(p, 'valentine.call', 0.45, {}); mark({ kind: 'seam', at: e.seam, dur: 0.9, h: 8, tall: true }); play(cx, 'seam', { ...e.seam, z: 0 }, p); sfx('valentine.sky', p, { v: 0.9 }); name(p, 'SKY BLOCK'); }
        else if (s === 'block') { play(cx, 'block', { x: e.at.x, y: e.at.y, z: e.at.z ?? 8 }, e.victim || p); sfx('valentine.block', e.victim || p, { v: 1 }); mark({ kind: 'shards', at: { x: e.at.x, y: e.at.y, z: e.at.z ?? 8 }, dur: 0.4 }); }
        else if (s === 'refused' || s === 'miss') sfx('valentine.fizzle', p, { v: 0.35 });
        else if (s === 'fade') sfx('valentine.close', p, { v: 0.4 });
        break;
      case 'valentine:dup':
        if (s === 'open') { pose(p, 'valentine.present', DUP.open + DUP.pass * DUP.passes + 0.2, {}); for (const sp of e.spots || []) { mark({ kind: 'seam', at: sp, dur: 0.5, h: 4.2 }); play(cx, 'seam', { ...sp, z: 0 }, p); } sfx('valentine.seam', p, { v: 0.9 }); sfx('valentine.mirror', p, { v: 0.7 }); name(p, 'DUPLICATION', ['#ffffff', C.gold]); }
        else if (s === 'pass') { mark({ kind: 'pass', a: e.from, b: e.to, dur: DUP.pass + 0.15, n: e.n }); play(cx, 'pass', { ...e.to, z: 0 }, p); sfx('valentine.pass', p, { v: 0.6 + 0.1 * (e.n || 0) }); }
        else if (s === 'buff') { for (const q of e.team || []) mark({ kind: 'energy', a: at0(p), b: q, dur: 0.5 }); sfx('valentine.buff', p, { v: 0.9 }); play(cx, 'buff', pt(p), p); }
        break;
      case 'valentine:dirty':
        if (s === 'open') { pose(p, 'valentine.present', 0.6, {}); name(p, 'DIRTY DUNKS DONE DIRT CHEAP', ['#ffffff', C.gold]); }
        else if (s === 'dup') { mark({ kind: 'seam', at: e.spot, dur: 0.55, h: 4.8 }); play(cx, 'seam', { ...e.spot, z: 0 }, p); sfx('valentine.seam', p, { v: 0.8 }); }
        else if (s === 'pass') { mark({ kind: 'pass', a: e.from, b: e.to, dur: DIRTY.stage + 0.15, n: e.n, curve: true }); play(cx, 'pass', { ...e.to, z: 0 }, p); sfx('valentine.pass', p, { v: 0.8 }); }
        else if (s === 'rise') { if (e.from) mark({ kind: 'seam', at: e.from, dur: 0.4, h: 4 }); play(cx, 'rise', pt(p), p); sfx('valentine.rise', p, { v: 1 }); mark({ kind: 'converge', who: p, dur: 0.6 }); }
        else if (s === 'slam') { play(cx, 'impact', { x: p.pos.x, y: p.pos.y, z: 0 }, p); sfx('valentine.boom', p, { v: 1 }); mark({ kind: 'crack', at: at0(p), dur: 2.6 }); for (const h of e.hit || []) if (h.ok) play(cx, 'knock', pt(h.who), h.who); }
        break;
      case 'valentine:love':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('valentine.zone', p, { v: 0.7 }); name(p, 'LOVETRAIN', ['#ffffff', C.gold]); }
        else if (s === 'redirect') { if (e.victim) { mark({ kind: 'arc', a: at0(p), b: e.victim, dur: 0.5 }); play(cx, 'redirect', pt(p), p); sfx('valentine.redirect', p, { v: 0.8 }); } }
        else if (s === 'back') { play(cx, 'back', pt(p), p); sfx('valentine.back', p, { v: 0.8 }); if (e.from) mark({ kind: 'pass', a: e.from, b: at0(p), dur: 0.25 }); }
        else if (s === 'fizzle') sfx('valentine.fizzle', p, { v: 0.3 });
        break;
      case 'valentine:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('valentine.')) sfx('valentine.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('valentine:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 0.55, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (dash && (i % dash) >= dash / 2) continue; const a = from + ((to - from) * i) / n; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1); }
  };
  const line = (ctx, a, b, col, w = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w);
  };
  // a jagged fracture out from c (fixed shapes from the seed): the Dirty Dunk's golden floor fracture
  const fracture = (ctx, c, size, seed, cols, alpha, arms = 6) => {
    ctx.globalAlpha = alpha;
    for (let k = 0; k < arms; k++) {
      let x = c.x, y = c.y;
      const a0 = (k / arms) * TAU + Math.sin(seed * 12.9 + k * 7.1) * 0.4;
      for (let j = 0; j < 3; j++) {
        const a = a0 + Math.sin(seed * 3.3 + k * 1.7 + j * 2.9) * 0.5, L = size * (0.45 + 0.25 * j);
        const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L * 0.6;
        line(ctx, { x, y }, { x: nx, y: ny }, cols[(k + j) % cols.length], j < 2 ? 2 : 1);
        x = nx; y = ny;
      }
    }
    ctx.globalAlpha = 1;
  };
  // the vertical dimensional seam: a thin slit standing on the floor - gold edges, a pink core, a white centre line;
  // it opens from a point (height and width), holds, and closes to a line
  const seam = (ctx, c, h, open, alpha, tall) => {
    const H0 = Math.round(h * PPF * HZ * open), w = Math.max(1, Math.round((tall ? 4 : 3) * open)), top = c.y - H0;
    if (H0 < 2) return;
    ctx.globalAlpha = alpha * 0.55; px(ctx, c.x - w - 1, top + 2, C.indigo, w * 2 + 3, H0 - 2);
    ctx.globalAlpha = alpha; px(ctx, c.x - w, top, C.gold, 1, H0); px(ctx, c.x + w, top, C.gold, 1, H0);
    if (w > 1) { ctx.globalAlpha = alpha * 0.85; px(ctx, c.x - w + 1, top + 1, C.pink, w * 2 - 1, H0 - 2); }
    ctx.globalAlpha = alpha; px(ctx, c.x, top - 2, C.white, 1, H0 + 3);
    px(ctx, c.x - 1, top - 3, HOT, 3, 1); px(ctx, c.x - 1, c.y, HOT, 3, 1);
    ctx.globalAlpha = 1;
  };
  // the FLAG prop: a thin pole and a plain pennant in three horizontal stripes (pink, white, gold) - no emblem.
  // x, y = the pole's foot in px; lean = radians; wave = cloth phase; k = scale
  function flag(ctx, x, y, lean, wave, k, alpha) {
    const L = Math.round(26 * k), tx = x + Math.sin(lean) * L, ty = y - Math.cos(lean) * L;
    ctx.globalAlpha = alpha;
    line(ctx, { x, y }, { x: tx, y: ty }, POLE, 1);
    px(ctx, Math.round(tx) - 1, Math.round(ty) - 2, C.gold, 3, 2);
    const cw = Math.round(14 * k), ch = Math.round(9 * k), side = Math.sin(lean) >= 0 ? 1 : -1;
    for (let i = 0; i < cw; i++) {
      const off = Math.round(Math.sin(wave + i * 0.5) * 1.2 * (i / cw)), cx0 = Math.round(tx + side * (i + 1)), cy0 = Math.round(ty + 1 + off + (Math.sin(lean) * i * 0.4));
      const s1 = Math.round(ch / 3);
      px(ctx, cx0, cy0, C.pink, 1, s1); px(ctx, cx0, cy0 + s1, C.white, 1, s1); px(ctx, cx0, cy0 + 2 * s1, C.gold, 1, ch - 2 * s1);
    }
    ctx.globalAlpha = 1;
  }

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'ribbon' && m.pts.length > 1) {
          // alternating pink-gold ribbons along the zigzag (the leg decides the colour), fading from the tail
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? fade : 1) * clamp(1 - (t - b.t) / 0.9, 0, 1);
            if (k < 0.03) continue;
            ctx.globalAlpha = 0.85 * k;
            const col = b.leg >= 4 ? C.white : b.leg % 2 ? C.pink : C.gold;
            line(ctx, W2S(a.x, a.y, 0.3), W2S(b.x, b.y, 0.3), col, b.leg >= 4 ? 2 : 2);
            line(ctx, W2S(a.x, a.y, 0.9), W2S(b.x, b.y, 0.9), b.leg % 2 ? C.lav : HOT, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'pressure' && m.at) {
          const c = W2S(m.at.x, m.at.y), r = (1 + 2.4 * smooth(age / m.dur)) * PPF;
          ctx.globalAlpha = 0.8 * (1 - smooth(age / m.dur)); ellipse(ctx, c.x, c.y, r, m.gold ? C.gold : C.white, { n: 48, dash: m.gold ? 0 : 4 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'region' && m.who?.pos && seen(m.who)) {
          // Inverted World's region: a slow lavender ring at his feet with gold ticks, and a thin mirrored inner ring
          const c = W2S(m.who.pos.x, m.who.pos.y), r = (m.r || INV.r) * PPF, k = smooth(age / 0.3) * fade;
          ctx.globalAlpha = 0.8 * k;
          ellipse(ctx, c.x, c.y, r, C.lav, { n: Math.max(96, Math.round(TAU * r / 2)), dash: 8, from: age * 0.3, to: age * 0.3 + TAU });
          ellipse(ctx, c.x, c.y + 1, r, C.indigo, { n: Math.max(96, Math.round(TAU * r / 2)), dash: 8, from: age * 0.3, to: age * 0.3 + TAU });
          ctx.globalAlpha = 0.9 * k;
          for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU - age * 0.3; px(ctx, c.x + Math.cos(a) * r - 1, c.y + Math.sin(a) * r * 0.55 - 1, C.gold, 3, 2); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'crack' && m.at) {
          // the Dirty Dunk's golden fracture and an irregular pink-white crater rim
          const c = W2S(m.at.x, m.at.y), k = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4)), u = smooth(age / 0.1);
          fracture(ctx, c, 16 * u, 4, [C.gold, HOT, C.white], 0.9 * k, 7);
          ctx.globalAlpha = 0.7 * k;
          for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, rr = (2.2 + 0.4 * Math.sin(i * 2.7)) * PPF * u; px(ctx, c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * 0.55, i % 3 ? C.pink : C.white, 2, 1); }
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'valentine ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now(), pl = layer.play || layer.world?.play || null;
      for (const m of marks) {
        const age = t - m.t0, fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'seam' && m.at) {
          const open = smooth(age / 0.12) * (1 - smooth((age - m.dur + 0.15) / 0.15));
          seam(ctx, W2S(m.at.x, m.at.y), m.h || 4, open, 0.95, !!m.tall);
        } else if (m.kind === 'flag' && m.who) {
          // the flag the duplicate carries: on its shoulder while it tracks, swung down on the holder at the hit
          const A = (pl?.actors?.of?.(m.who) || []).find((a) => a.source === IDS.flagSlam);
          const base = A ? A.pos : null;
          if (!base) continue;
          const c = W2S(base.x, base.y, 1.2), sw = m.hit ? smooth((t - m.hit) / 0.1) : 0, f = A.facing || 0;
          const lean = (Math.cos(f) >= 0 ? 1 : -1) * (0.25 + 1.2 * sw);
          flag(ctx, c.x + Math.round(Math.cos(f) * 4), c.y, lean, age * 14, 0.9, m.hit ? 1 - smooth((t - m.hit - 0.25) / 0.2) : smooth(age / 0.15));
          if (m.hit && t - m.hit < 0.12) { ctx.globalAlpha = 1 - (t - m.hit) / 0.12; px(ctx, c.x - 4, c.y - 22, C.white, 9, 9); px(ctx, c.x - 2, c.y - 20, '#ffd0e4', 5, 5); ctx.globalAlpha = 1; }
        } else if (m.kind === 'pass' && m.a && m.b) {
          // a thin white passing streak with a bright head travelling from a to b (curved for the dunk relay)
          const u = smooth(age / Math.max(0.05, m.dur - 0.12)), a = W2S(m.a.x, m.a.y, 3), b = W2S(m.b.x, m.b.y, 3);
          const bend = m.curve ? 10 : 4, mid = { x: (a.x + b.x) / 2 - (b.y - a.y) * 0.12, y: (a.y + b.y) / 2 - bend };
          const P = (k) => ({ x: (1 - k) * (1 - k) * a.x + 2 * (1 - k) * k * mid.x + k * k * b.x, y: (1 - k) * (1 - k) * a.y + 2 * (1 - k) * k * mid.y + k * k * b.y });
          ctx.globalAlpha = 0.9 * fade;
          let prev = P(Math.max(0, u - 0.35));
          for (let i = 1; i <= 8; i++) { const k = Math.max(0, u - 0.35) + (Math.min(u, 1) - Math.max(0, u - 0.35)) * (i / 8), q = P(k); line(ctx, prev, q, i > 5 ? C.white : i > 2 ? '#ffd0e4' : C.pink, 1); prev = q; }
          const h = P(Math.min(1, u)); px(ctx, h.x - 1, h.y - 1, C.white, 3, 3); px(ctx, h.x, h.y - 2, HOT, 1, 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'energy' && m.a && m.b?.x != null) {
          // gold energy travelling to a buffed teammate
          const u = smooth(age / m.dur), a = W2S(m.a.x, m.a.y, 2), b = W2S(m.b.x, m.b.y, 2), h = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - Math.sin(Math.PI * u) * 8 };
          ctx.globalAlpha = 0.9 * (1 - smooth((age - m.dur * 0.8) / (m.dur * 0.2))); px(ctx, h.x - 1, h.y - 1, C.gold, 3, 3); px(ctx, h.x, h.y, HOT, 1, 1); ctx.globalAlpha = 1;
        } else if (m.kind === 'arc' && m.a && m.b?.pos) {
          // LoveTrain: a thin pink arc from him to the opponent the ankle break was sent to
          const a = W2S(m.a.x, m.a.y, 3), b = W2S(m.b.pos.x, m.b.pos.y, 3), u = smooth(age / 0.15);
          ctx.globalAlpha = 0.85 * fade;
          let prev = a;
          for (let i = 1; i <= 12; i++) { const k = (i / 12) * u, q = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * 14 }; line(ctx, prev, q, i % 2 ? C.pink : C.gold, 1); prev = q; }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'shards' && m.at) {
          // Sky Block's angular fragments round the ball contact
          const c = W2S(m.at.x, m.at.y, m.at.z || 0), u = smooth(age / m.dur);
          ctx.globalAlpha = 0.9 * (1 - u);
          for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3, r = 3 + 12 * u, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r; line(ctx, { x, y }, { x: x + Math.cos(a + 1.2) * 3, y: y + Math.sin(a + 1.2) * 3 }, i % 2 ? C.gold : C.white, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'converge' && m.who?.pos) {
          // the final takeoff: ribbons converging into him from the sides
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 2.4), u = smooth(age / m.dur);
          ctx.globalAlpha = 0.85 * (1 - u);
          for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.6, r = 26 * (1 - u) + 3; line(ctx, { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.6 }, { x: c.x + Math.cos(a + 0.5) * (r - 6), y: c.y + Math.sin(a + 0.5) * (r - 6) * 0.6 }, i % 2 ? C.pink : C.gold, 2); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'flipped' && m.who?.pos && seen(m.who)) {
          // the status feedback over an affected opponent: a small mirrored pair of chevrons, slowly turning over
          const c = W2S(m.who.pos.x, m.who.pos.y, 7.4), k = Math.cos(age * 3);
          ctx.globalAlpha = 0.9 * fade;
          const dy = Math.round(3 * k);
          line(ctx, { x: c.x - 4, y: c.y - dy }, { x: c.x, y: c.y + dy }, C.lav, 1); line(ctx, { x: c.x, y: c.y + dy }, { x: c.x + 4, y: c.y - dy }, C.lav, 1);
          line(ctx, { x: c.x - 4, y: c.y + dy - 4 }, { x: c.x, y: c.y - dy - 4 }, C.gold, 1); line(ctx, { x: c.x, y: c.y - dy - 4 }, { x: c.x + 4, y: c.y + dy - 4 }, C.gold, 1);
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'valentine air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; },
  };
}
