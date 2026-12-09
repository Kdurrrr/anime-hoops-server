// SPIDER presentation (request 12 §11 "VFX"): the fx2 'spider' aura (a thin red-white outline, quick sparks, small
// cyan perception ticks; the richer awakened form; the Senses Zone look on whoever wears it), the 'spider' cue handler
// (fx3 registry: a borrowed move keeps these effects), the poses on the real bodies (the roll, the flip, the defender
// webbed into the air, the senses' ready hands) and the draw hooks: the perception arcs round his head while a sense is
// on, the floor web of the Catch slam, the throw line. Webs themselves are play.tether records (fx/v4 draws them thin
// and taut). Pixel art only: lines, rings, sparks, light - never a spider, an emblem, a face or a mask.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim, the AI or the rules.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, SENSE, SENSES, HI, ROLL } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, HEAD = 3.4, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const wrap = (a) => { let x = a % TAU; if (x > Math.PI) x -= TAU; if (x < -Math.PI) x += TAU; return x; };
const arch = (u, h) => h * Math.sin(Math.PI * clamp(u, 0, 1));

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('spider.spark', 'spark', { colors: [C.white, '#ffd6da', C.red], speed: [2, 5] });
  defineMat('spider.dust', 'dust', { colors: ['#d8cfc0', '#9a9184'] });
  defineV('spider.strand', { kind: 'streak', colors: [C.white, C.web], life: [0.12, 0.22], len: [0.6, 1.2], speed: [6, 12], dir: 'random', spread: 0.4, alpha: 'spikeFade', layer: 'air' });
  defineV('spider.ring', { kind: 'shock', colors: [C.white, '#ffd6da', C.red], core: C.white, life: [0.26, 0.34], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('spider.webRing', { kind: 'fring', gaps: 10, colors: [C.web, C.white, C.red], core: C.white, life: [0.35, 0.45], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('spider.shock', { kind: 'shock', colors: [C.white, '#ffd6da', C.red, C.deep], core: C.white, life: [0.45, 0.55], size: [3, 3.8], sizeCurve: 'easeOutCubic', w: 0.08, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('spider.flash', { kind: 'flare', colors: [C.white, '#ffd6da'], core: '#ffffff', life: [0.08, 0.12], size: [0.3, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('spider.shard', { kind: 'shard', colors: [C.white, C.web, C.red, C.deep], edge: C.white, life: [0.25, 0.5], size: [0.04, 0.09], aspect: [0.2, 0.4], speed: [2, 5], up: [0.6, 2], spin: [3, 7], drag: 2.5, alpha: 'flickerOut', layer: 'air' });
  defineV('spider.ghost', { kind: 'afterimage', colors: [C.red], life: [0.2, 0.3], alphaMax: 0.5 });
  defineV('spider.ghostW', { kind: 'afterimage', colors: [C.white], life: [0.2, 0.3], alphaMax: 0.45 });
  defineV('spider.streak', { kind: 'streak', colors: [C.white, '#ffd6da', C.red], life: [0.12, 0.2], len: [0.6, 1.2], speed: [8, 14], dir: 'back', spread: 0.25, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('spider.glint', { kind: 'spark', colors: [C.cyan, C.white], life: [0.2, 0.35], size: [0.02, 0.035], speed: [0.2, 0.6], up: [0.2, 0.6], blend: 'add', alpha: 'fadeOut', layer: 'air' });
  defineV('spider.mote', { kind: 'spark', colors: [C.white, C.red], life: [0.3, 0.5], size: [0.015, 0.03], speed: [0.4, 1], up: [0.4, 1], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });

  // the poses on the real bodies (visual only: the real joints never move)
  // the roll: tucked low, one full turn of the body to the side he rolls, hands in
  definePose('spider.roll', { in: 0.04, out: 0.12, dur: 0.42, at(p, u, t, o, P) {
    const s = o?.side || 1, k = smooth(t / (o?.dur || 0.36));
    P.crouch = 0.9 - 0.5 * smooth((k - 0.8) / 0.2); P.drop = 0.7 * Math.sin(Math.PI * k); P.lr = 0.5 * s * Math.sin(Math.PI * k); P.nod = 0.6;
    P.spin = wrap(TAU * k * s);
    for (const q of [-1, 1]) H(P, q, 0.35, q * 0.15, 0.4, 1, 3);
  } });
  // the backflip down court: up, one turn, tucked at the top
  definePose('spider.flip', { in: 0.04, out: 0.15, dur: 0.6, at(p, u, t, o, P) {
    const k = clamp(t / (o?.dur || 0.55), 0, 1);
    P.lift = arch(k, o?.h ?? 4.5); P.spin = wrap(-TAU * smooth(k)); P.crouch = 0.3 + 0.55 * Math.sin(Math.PI * k); P.nod = -0.4 * Math.sin(Math.PI * k);
    for (const q of [-1, 1]) H(P, q, 0.2, q * 0.5, 1.4, 1, 1);
  } });
  // a defender webbed into the air: up and down again, limbs loose
  definePose('spider.lifted', { in: 0.03, out: 0.25, dur: 1.2, at(p, u, t, o, P) {
    const k = clamp(t / (o?.dur || 1.0), 0, 1), up = k < 0.45 ? smooth(k / 0.45) : 1 - smooth((k - 0.45) / 0.55);
    P.lift = (o?.h ?? 8) * up; P.crouch = 0.4; P.lf = -0.4 * up; P.nod = -0.5 * up; P.spin = wrap(1.4 * up);
    for (const q of [-1, 1]) H(P, q, -0.1, q * 1.1, 1.6 * up + 0.2, 1, 1);
  } });
  // the senses: lowered, both hands up and open, the head turned to the nearest ball side
  definePose('spider.sense', { in: 0.08, out: 0.2, dur: 3, at(p, u, t, o, P) {
    P.crouch = 0.35; P.nod = 0.1; P.wide = 0.3;
    for (const q of [-1, 1]) H(P, q, 0.55, q * 0.45, 0.9 + 0.1 * Math.sin(t * 9 + q), 1, 3);
  } });
}
// the aura: a thin red-white outline, a few quick sparks, small cyan ticks round the head (the senses)
function profile(awake = false) {
  const k = awake ? 1.25 : 1;
  return {
    id: awake ? 'spider.awake' : 'spider', blend: 3, restrain: awake ? 1.1 : 1.4, style: ID, palette: C, awakened: awake,
    clocks: { fast: 10, med: 1.4, slow: 0.12, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: { cols: [C.deep, C.red], thick: [0.2, 0.5 * k], pulse: 1.3, protrude: [1, 2.5 * k], alpha: [0.4, 0.9], add: true },
      light: { col: C.red, r: [1, 1.5], k: [0.05, 0.18] },
    },
    // (q14) aura family ELECTRIC on the GROUND, tuned into silk: DRAGLINES. A few thin, almost straight lines from
    // his feet out across the floor (jag near 0, no branches), each holding its shape for most of a second (silk, not
    // a spark) and bending away as he moves; more of them, longer, awakened. Nothing climbs the body, no motes, no
    // rings: the floor round him is webbed.
    family: [
      { type: 'electric', anchors: 'ground', n: awake ? [2, 4] : [1, 3], regen: [0.6, 1.2], segs: 3, jag: 0.02, branches: 0, branchLen: 0, reach: awake ? [1.6, 2.6] : [1.2, 2.0], duty: 0.9, crawl: 0, w: 1, pressure: 0, bend: 0.8, cols: [C.web, '#8f96a8', C.red], front: 0 },
      { type: 'atmospheric', mist: null, smoke: null, ghost: null, light: { col: C.red, r: [0.7, 1.1], k: [0.03, awake ? 0.09 : 0.05] }, front: 0.3 },
    ],
    states: { idle: 0.35, walk: 0.5, sprint: 0.95, dribble: 0.6, ability: 0.85, awakened: 0.4 },
    comps: [],
    trail: { style: 'thread', joint: 'body', cols: [C.white, C.web, C.red, C.deep], core: C.white, width: 0.12, life: 0.22, minSpeed: 6, maxSpeed: 14, k: [0.2, 1] },
    motion: { accel: { thr: 24, every: 0.12, acts: [{ v: 'spider.ghost', n: 1 }, { v: 'spider.mote', n: 3, z: 1 }] } },
    react: { footPlant: [{ v: 'spider.mote', n: 2, z: 0.2 }] },
    impacts: {
      tuck: [{ v: 'spider.dust', n: 6 }, { v: 'spider.ring', scale: 0.5 }],
      roll: [{ v: 'spider.ghost', n: 1 }, { v: 'spider.ghostW', n: 1 }, { v: 'spider.strand', n: 4, z: 2 }, { v: 'spider.streak', n: 3, dir: 'with', z: 0.6 }],
      land: [{ v: 'spider.ring', scale: 0.7 }, { v: 'spider.dust', n: 6 }, { v: 'spider.spark', n: 5, z: 0.5 }],
      sense: [{ v: 'spider.webRing', scale: 0.8 }, { v: 'spider.glint', n: 6, z: HEAD }],
      catch: [{ v: 'spider.flash', n: 1, z: CHEST }, { v: 'spider.strand', n: 8, z: CHEST }, { v: 'spider.spark', n: 6, z: CHEST }],
      web: [{ v: 'spider.strand', n: 4, z: CHEST }, { v: 'spider.flash', n: 1, z: CHEST }],
      yank: [{ v: 'spider.ring', scale: 0.8 }, { v: 'spider.streak', n: 6, dir: 'up', z: 2 }, { v: 'spider.spark', n: 8, z: 2 }, { shake: 1.2 }],
      dash: [{ v: 'spider.streak', n: 5, dir: 'with', z: 0.6 }, { v: 'spider.ghost', n: 1 }],
      throw: [{ v: 'spider.ring', scale: 0.6 }, { v: 'spider.streak', n: 6, dir: 'with', z: 1 }],
      steal: [{ v: 'spider.flash', n: 1, z: CHEST }, { v: 'spider.shard', n: 8, z: 2 }, { shake: 1.2 }],
      miss: [{ v: 'spider.ring', scale: 0.4 }, { v: 'spider.dust', n: 4 }],
      auto: [{ v: 'spider.ring', scale: 0.6 }, { v: 'spider.flash', n: 1, z: CHEST }, { v: 'spider.streak', n: 4, dir: 'with', z: 0.8 }],
      flip: [{ v: 'spider.ghost', n: 1 }, { v: 'spider.ghostW', n: 1 }, { v: 'spider.streak', n: 6, dir: 'with', z: 2 }],
      toss: [{ v: 'spider.glint', n: 6, z: HEAD + 1 }],
      slam: [{ v: 'spider.shock' }, { v: 'spider.flash', n: 1, z: HEAD }, { v: 'spider.shard', n: 16, z: 2 }, { v: 'spider.dust', n: 10 }, { shake: 2.6 }],
      awaken: [{ v: 'spider.shock', scale: 0.8 }, { v: 'spider.flash', n: 1, z: CHEST }, { v: 'spider.strand', n: 10, z: 2 }, { shake: 2 }],
    },
  };
}
// the Senses Zone look (a second aura): cyan ticks and a faint quick ring
function zoneProfile() {
  return {
    id: 'spider.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 10, med: 1.3, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'spider.glint', rate: [2, 7], at: 'ring', r: 1.1, z: [0.4, 2.6], clock: 'fast' },
      { type: 'ring', period: 1.0, n: 1, r0: 0.5, r1: [1.1, 1.4], w: 0.02, col: C.cyan, alpha: [0.2, 0.5] },
    ],
    impacts: { on: [{ v: 'spider.webRing', scale: 1.3 }, { v: 'spider.glint', n: 10, z: 1.5 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'spider ult'); }
  const PROF = profile(false), PROFA = profile(true), PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isSpider = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = PROF.impacts[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.red], rim: C.charcoal }); };

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'spider', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isSpider(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone;
      if (!r) { r = { au: null, awake: null, z: null }; recs.set(p, r); }
      if (r.awake !== awake || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('spider.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'spider fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 32) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const trails = new Set();
  const ballTrail = (ball, life = 1600) => {
    if (!ball || !v2.trail) return;
    let tr = null;
    try { tr = v2.trail(ball, { style: 'thread', joint: 'ball', cols: [C.white, C.web, C.red, C.deep], core: '#ffffff', width: 0.1, life: 0.3, minSpeed: 0, maxSpeed: 1, minDist: 0.1 }); } catch { tr = null; }
    if (tr) { trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, life); }
  };

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'spider')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'spider:roll':
        if (s === 'tuck') {
          play(cx, 'tuck', pt(p), p); sfx('spider.tuck', p, { v: 0.5 });
          if (p === anime.player && e.left != null) fx.label?.(`${Math.max(0, e.left - 1)} USES REMAINING!`, p.pos.x, p.pos.y, 7.5, { pal: ['#ffffff', C.red], follow: p });
        } else if (s === 'roll') {
          const side = e.finish ? 1 : (e.dir && p ? Math.sign(Math.cos(Math.atan2(e.dir.y, e.dir.x) - (p.facing ?? 0) - Math.PI / 2)) || 1 : 1);
          if (!e.finish) pose(p, 'spider.roll', ROLL.roll + 0.08, { side, dur: ROLL.roll });
          play(cx, 'roll', { ...pt(p), dir: dirOf(e.dir) }, p);
          v3?.ghosts?.(p, { col: C.red, every: 0.08, life: 0.22, dur: (e.dur || 0.3) * 0.8 });
          sfx('spider.roll', p, { v: 0.8 });
        } else if (s === 'end') {
          play(cx, 'land', pt(p), p);
          if (e.finish?.ok && e.finish.kind === 'dunk') { pose(p, 'dunk360', 0.9, { h: 3.6 }); name(p, 'SPIN DUNK'); }
        }
        break;
      case 'spider:sense':
        if (s === 'ready') { play(cx, 'sense', pt(p), p); sfx('spider.sense', p, { v: 0.6 }); pose(p, 'spider.sense', SENSE.dur + SENSE.ready, {}); drop((m) => m.kind === 'sense' && m.who === p); mark({ kind: 'sense', who: p, r: SENSE.range, dur: SENSE.dur + 0.2 }); }
        else if (s === 'catch') { play(cx, 'catch', pt(p, 0), p); sfx('spider.catch', p, { v: 0.9 }); name(p, e.kind === 'pass' ? 'SENSED!' : 'CAUGHT!'); drop((m) => m.kind === 'sense' && m.who === p); }
        else if (s === 'off') drop((m) => m.kind === 'sense' && m.who === p);
        break;
      case 'spider:sayHi':
        if (s === 'web') { play(cx, 'web', pt(p), p); sfx('spider.web', p, { v: 0.8 }); }
        else if (s === 'yank' && e.victim) { pose(e.victim, 'spider.lifted', 1.2, { h: e.lift || HI.lift, dur: 1.0 }); play(cx, 'yank', pt(e.victim), e.victim); sfx('spider.yank', e.victim, { v: 0.9 }); name(p, 'SAY HI'); }
        else if (s === 'dash') { play(cx, 'dash', { ...pt(p), dir: dirOf(e.dir) }, p); v3?.speedLines?.(pt(p, 1.5), { dir: dirOf(e.dir), n: 8, col: C.red, core: C.white, life: 0.3 }); v3?.ghosts?.(p, { col: C.red, every: 0.05, life: 0.25, dur: e.dur || 0.4 }); sfx('spider.snap', p, { v: 0.6 }); }
        else if (s === 'whiff') sfx('spider.miss', p, { v: 0.5 });
        break;
      case 'spider:teamwork':
        if (s === 'web' && e.mate) { play(cx, 'web', pt(p), p); sfx('spider.web', p, { v: 0.8 }); }
        else if (s === 'fly' && e.mate) {
          play(cx, 'throw', pt(e.mate), e.mate); sfx('spider.throw', e.mate, { v: 0.9 });
          v3?.ghosts?.(e.mate, { col: C.white, every: 0.05, life: 0.25, dur: e.dur || 0.4 });
          if (e.from && e.to) mark({ kind: 'throw', a: e.from, b: e.to, dur: 0.5 });
          pose(e.mate, 'spider.flip', 0.5, { h: 2.2, dur: 0.45 });
        } else if (s === 'steal') { play(cx, 'steal', pt(e.mate || p, 0), e.mate); sfx('spider.swipe', e.mate, { v: 0.9 }); name(p, 'TEAMWORK'); }
        else if (s === 'ankle' || s === 'miss') { play(cx, 'miss', pt(e.mate || p), e.mate); sfx('spider.miss', e.mate || p, { v: 0.6 }); }
        break;
      case 'spider:senses':
        if (s === 'on') { play(cx, 'sense', pt(p), p); sfx('spider.sense', p, { v: 0.8 }); name(p, 'SENSES'); drop((m) => m.kind === 'sense' && m.who === p); mark({ kind: 'sense', who: p, r: SENSE.range, dur: SENSES.dur + 0.2, long: true }); }
        else if (s === 'auto') { play(cx, 'auto', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('spider.tick', p, { v: 0.8 }); sfx('spider.roll', p, { v: 0.5 }); }
        else if (s === 'catch') { play(cx, 'catch', pt(p), p); sfx('spider.catch', p, { v: 0.9 }); }
        else if (s === 'off') drop((m) => m.kind === 'sense' && m.who === p);
        break;
      case 'spider:catch':
        if (s === 'web') { play(cx, 'web', pt(p), p); sfx('spider.web', p, { v: 1 }); name(p, 'CATCH'); }
        else if (s === 'take') { play(cx, 'catch', pt(p), p); sfx('spider.catch', p, { v: 0.9 }); }
        else if (s === 'flip') { pose(p, 'spider.flip', (e.dur || 0.55) + 0.05, { dur: e.dur || 0.55, h: 4.5 }); play(cx, 'flip', pt(p), p); v3?.ghosts?.(p, { col: C.red, every: 0.05, life: 0.3, dur: e.dur || 0.5 }); sfx('spider.flip', p, { v: 0.9 }); }
        else if (s === 'toss') { play(cx, 'toss', pt(p, HEAD), p); sfx('spider.toss', p, { v: 0.7 }); const b = anime.world.balls?.find?.((x) => !x.heldBy) || null; ballTrail(b, 1200); }
        else if (s === 'slam') { play(cx, 'slam', pt(p), p); sfx('spider.land', p, { v: 1 }); mark({ kind: 'slamWeb', at: pt(p), dur: 1.3 }); }
        else if (s === 'miss' || s === 'lost' || s === 'kept') sfx('spider.miss', p, { v: 0.6 });
        break;
      case 'spider:zone':
        if (s === 'on') { if (!isSpider(p)) zw.aura(p); sfx('spider.zone', p, { v: 0.7 }); name(p, 'SENSES'); }
        break;
      case 'spider:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('spider.')) sfx('spider.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('spider:')) handler(e, null); });

  // ------------------------------------------------------------ draw hooks
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 1, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (dash && (i % dash) >= dash / 2) continue; const a = from + ((to - from) * i) / n; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1); }
  };
  const line = (ctx, a, b, col) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)), Math.round(a.y + (dy * i) / (n || 1)), 1, 1);
  };
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'sense' && m.who?.pos && seen(m.who)) {
          // the reach of the senses: a thin dashed ring that breathes, ticks pointing in
          const c = W2S(m.who.pos.x, m.who.pos.y), r = m.r * PPF, a0 = age * 0.8;
          ctx.globalAlpha = m.long ? 0.35 : 0.55; ellipse(ctx, c.x, c.y, r, C.cyan, { n: Math.max(72, Math.round(TAU * r)), dash: 16, squash: 0.6, from: a0, to: a0 + TAU });
          ctx.globalAlpha = 0.8;
          for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU - a0; const x0 = c.x + Math.cos(a) * r, y0 = c.y + Math.sin(a) * r * 0.6; line(ctx, { x: x0, y: y0 }, { x: c.x + Math.cos(a) * (r - 4), y: c.y + Math.sin(a) * (r - 4) * 0.6 }, k & 1 ? C.white : C.red); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'slamWeb' && m.at) {
          // the Catch slam: a web of spokes and broken rings going out across the floor
          const c = W2S(m.at.x, m.at.y), u = Math.min(1, age / 0.25), fade = 1 - Math.max(0, (age - 0.7) / 0.6), R = 10 * PPF * u;
          if (fade <= 0) continue;
          ctx.globalAlpha = 0.85 * fade;
          for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + 0.13; line(ctx, c, { x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R * 0.6 }, k & 1 ? C.web : C.red); }
          for (const f of [0.3, 0.55, 0.8]) ellipse(ctx, c.x, c.y, R * f, C.web, { n: Math.max(60, Math.round(TAU * R * f)), dash: 12, squash: 0.6, from: f * 3, to: f * 3 + TAU });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'throw' && m.a && m.b) {
          const k = 1 - age / m.dur, a = W2S(m.a.x, m.a.y), b = W2S(m.b.x, m.b.y);
          ctx.globalAlpha = 0.6 * Math.max(0, k); line(ctx, a, b, C.red); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'spider ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        if (m.kind !== 'sense' || !m.who?.pos || !seen(m.who)) continue;
        // heightened perception: short white lines flicking out round the head
        const q = m.who, h = W2S(q.pos.x, q.pos.y, (q.z || 0) + 6.4), age = t - m.t0;
        for (let k = 0; k < 6; k++) {
          const a = -Math.PI / 2 + (k - 2.5) * 0.42, on = Math.sin(age * 10 + k * 1.7) > 0.2;
          if (!on) continue;
          const r0 = 5, r1 = 8 + ((k * 3) % 3);
          ctx.globalAlpha = 0.9;
          for (let rr = r0; rr <= r1; rr++) px(ctx, h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr * 0.8, rr === r1 ? C.red : C.white);
        }
        ctx.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'spider air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); for (const tr of trails) tr?.stop?.(); trails.clear(); marks.length = 0; },
  };
}
