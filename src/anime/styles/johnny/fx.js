// JOHNNY presentation (request 12 §19 "VFX"): the fx2 'johnny' aura (a thin turning gold line with orange motes;
// awakened: brighter, a slow golden spiral at his feet), the GoldenSpin Zone look (a floor spiral that turns faster
// with every legitimate stack - never more particles), the 'johnny' cue handler (fx3 registry: a borrowed move keeps
// these effects), two poses on the real bodies (the ball turned on the fingertips; the low forward riding crouch) and
// the draw hooks. The WORMHOLE is layered, never a plain black circle: an irregular rotating outer boundary, three
// curved golden spiral arms in the middle, a darkened purple interior and small fragments orbiting toward the centre;
// it begins small, expands, develops its rotation, holds and contracts. Also: the long golden ribbon of the dribble
// (a pink-violet edge, a white inner streak), the ball contracting into the sender's opening and out of the
// receiver's, the small moving spiral of the underground route (only for those who can see him), the spiral round the
// ball and the thin spiralling shot trail, golden horseshoe arcs and dust for the abstracted mount (no creature is
// drawn), CHIMIMIN!'s rotating boundary geometry with white-gold contact flashes, and the Golden Rotation's floor
// spiral and scoring burst. Pixel art only: never a face, eyes or a figure.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, WPASS, UNDER, HORSE, TUSK, CHIM, GOLD } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6, PHI = 1.618;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const HOT = '#ffe9a0', VIOLET = '#b07ad8', DEEP = '#1c0f2a';

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('johnny.spark', 'spark', { colors: [C.white, HOT, C.gold], speed: [2, 5] });
  defineMat('johnny.dust', 'dust', { colors: ['#c8b8a0', '#8c7c68'] });
  defineV('johnny.frag', { kind: 'shard', colors: [C.gold, C.orange, C.white, C.pink], edge: C.white, life: [0.22, 0.42], size: [0.04, 0.08], aspect: [0.25, 0.45], speed: [3, 7], up: [0.4, 2], spin: [5, 10], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('johnny.flash', { kind: 'flare', colors: [C.white, HOT], core: '#ffffff', life: [0.06, 0.1], size: [0.2, 0.3], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('johnny.pinkFlash', { kind: 'flare', colors: [C.white, C.pink], core: '#ffffff', life: [0.06, 0.1], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('johnny.ring', { kind: 'shock', colors: [C.white, HOT, C.gold], core: C.white, life: [0.24, 0.32], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('johnny.goldRing', { kind: 'fring', gaps: 8, colors: [C.gold, HOT], core: HOT, life: [0.4, 0.5], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('johnny.shock', { kind: 'shock', colors: [C.white, HOT, C.gold, C.orange], core: C.white, life: [0.5, 0.65], size: [3.5, 4.5], sizeCurve: 'easeOutCubic', w: 0.08, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('johnny.debris', { kind: 'shard', colors: ['#b89a7c', '#8a6e58', C.gold], edge: '#e8d8c8', life: [0.4, 0.7], size: [0.05, 0.1], aspect: [0.4, 0.8], speed: [3, 7], up: [2, 5], spin: [4, 9], drag: 1.5, grav: 22, alpha: 'fadeOut', layer: 'air' });
  defineV('johnny.mote', { kind: 'spark', colors: [C.gold, C.orange, HOT], life: [0.3, 0.55], size: [0.015, 0.03], speed: [0.3, 0.9], up: [0.4, 1.2], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('johnny.streak', { kind: 'streak', colors: [C.white, HOT, C.gold], life: [0.1, 0.18], len: [0.6, 1.2], speed: [9, 15], dir: 'back', spread: 0.25, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the poses on the real bodies (visual only: the real joints never move)
  // the ball turned on the fingertips of the strong hand at chest height, the other hand guiding it
  definePose('johnny.spin', { in: 0.04, out: 0.2, dur: 0.5, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.08), w = Math.sin(t * 30) * 0.08;
    P.nod = 0.15 * k; P.crouch = 0.06; P.twist = h * 0.1 * k;
    H(P, h, 0.6 * k + 0.25, h * (0.1 + w), 0.55 * k, 1, 1);
    H(P, -h, 0.45 * k + 0.2, -h * 0.25, 0.4 * k, 1, 1);
  } });
  // the riding crouch: low, leaning forward, both hands low in front (the abstracted mount)
  definePose('johnny.ride', { in: 0.05, out: 0.2, dur: 0.8, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.1), bob = Math.abs(Math.sin(t * 18)) * 0.06;
    P.crouch = 0.3 * k + bob; P.nod = -0.15 * k; P.wide = 0.4 * k;
    H(P, h, 0.5 * k + 0.2, h * 0.15, 0.1, 1, 1);
    H(P, -h, 0.5 * k + 0.2, -h * 0.15, 0.1, 1, 1);
  } });
}

const IMPACTS = {
  open: [{ v: 'johnny.mote', n: 4, z: 1 }, { v: 'johnny.frag', n: 3, z: 0.6 }],
  hop: [{ v: 'johnny.streak', n: 4, dir: 'with' }, { v: 'johnny.mote', n: 3, z: 0.8 }],
  knock: [{ v: 'johnny.flash', n: 1, z: 1.8 }, { v: 'johnny.ring', scale: 0.55 }, { v: 'johnny.dust', n: 6 }, { shake: 0.8 }],
  end: [{ v: 'johnny.pinkFlash', n: 1, z: 1.4 }, { v: 'johnny.frag', n: 6, z: 1.2 }, { v: 'johnny.goldRing', scale: 0.5 }],
  through: [{ v: 'johnny.flash', n: 1, z: 3 }, { v: 'johnny.frag', n: 5, z: 3 }],
  catch: [{ v: 'johnny.flash', n: 1, z: 3 }, { v: 'johnny.goldRing', scale: 0.45 }, { v: 'johnny.mote', n: 5, z: 2.5 }],
  sink: [{ v: 'johnny.dust', n: 6 }, { v: 'johnny.frag', n: 6, z: 0.3 }],
  rise: [{ v: 'johnny.flash', n: 1, z: 1.5 }, { v: 'johnny.ring', scale: 0.7 }, { v: 'johnny.debris', n: 8, z: 0.3 }, { v: 'johnny.dust', n: 6 }, { shake: 0.6 }],
  steal: [{ v: 'johnny.pinkFlash', n: 1, z: 2.5 }, { v: 'johnny.frag', n: 6, z: 2.4 }],
  refused: [{ v: 'johnny.goldRing', scale: 0.4 }, { v: 'johnny.mote', n: 3, z: 1.5 }],
  release: [{ v: 'johnny.pinkFlash', n: 1, z: 4.5 }, { v: 'johnny.frag', n: 5, z: 4.2 }],
  launch: [{ v: 'johnny.dust', n: 10 }, { v: 'johnny.streak', n: 6, dir: 'with' }, { v: 'johnny.ring', scale: 0.6 }],
  land: [{ v: 'johnny.ring', scale: 1.1 }, { v: 'johnny.goldRing', scale: 0.8 }, { v: 'johnny.debris', n: 10, z: 0.3 }, { v: 'johnny.dust', n: 12 }, { shake: 1.2 }],
  tusk: [{ v: 'johnny.streak', n: 8, dir: 'with' }, { v: 'johnny.frag', n: 8, z: 1 }, { v: 'johnny.ring', scale: 0.8 }],
  tuskEnd: [{ v: 'johnny.flash', n: 1, z: 1.2 }, { v: 'johnny.shock', scale: 0.35 }, { v: 'johnny.goldRing', scale: 1 }, { v: 'johnny.frag', n: 10, z: 1 }, { v: 'johnny.dust', n: 10 }, { shake: 1.4 }],
  chim: [{ v: 'johnny.goldRing', scale: 1.4 }, { v: 'johnny.mote', n: 8, z: 1.6 }],
  deflect: [{ v: 'johnny.flash', n: 1, z: 0 }, { v: 'johnny.frag', n: 10, z: 0 }, { shake: 0.8 }],
  gold: [{ v: 'johnny.goldRing', scale: 1 }, { v: 'johnny.mote', n: 8, z: 1.5 }],
  goldShot: [{ v: 'johnny.flash', n: 1, z: 4.5 }, { v: 'johnny.pinkFlash', n: 1, z: 4 }, { v: 'johnny.frag', n: 10, z: 4 }, { v: 'johnny.ring', scale: 1 }],
  score: [{ v: 'johnny.flash', n: 1, z: 10 }, { v: 'johnny.frag', n: 14, z: 10 }, { v: 'johnny.goldRing', scale: 1.4 }],
  stack: [{ v: 'johnny.goldRing', scale: 0.5 }],
  awaken: [{ v: 'johnny.shock', scale: 0.7 }, { v: 'johnny.flash', n: 1, z: CHEST }, { v: 'johnny.frag', n: 12, z: 2 }, { shake: 1.0 }],
};
// the aura (q14): the GEOMETRIC family - small gold pentagons (the golden ratio's own figure) orbiting him on one ring
// (two awakened), joined by a thin lattice, turning smoothly at 0.618 rev/s while each pentagon spins on itself at
// PHI; they draw in toward him on the strong moments. Idle low (a ring of two), awakened high. Under it a faint gold
// outline and a short ribbon off the strong hand (the spin), never the old turning thread.
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'johnny.awake' : 'johnny.base', blend: 3, restrain: awake ? 1.05 : 1.45, style: ID, palette: C, awakened: awake,
    clocks: { fast: 8, med: 1.4, slow: 0.15, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: awake ? { cols: [C.gold, HOT, C.orange], thick: [0.2, 0.45], pulse: 1.1, protrude: [1, 1.8], alpha: [0.35, 0.8], add: true }
        : { cols: [C.purple, C.orange, C.gold], thick: [0.2, 0.4], pulse: 0.9, protrude: [1, 1.5], alpha: [0.25, 0.6], add: false },
      light: { col: C.gold, r: [1, 1.4 * k], k: [0.04, 0.14] },
    },
    family: { type: 'geometric', n: awake ? [3, 5] : [1, 3], sides: 5, size: awake ? [0.2, 0.32] : [0.16, 0.24], r: [1.05, 1.4], h: awake ? [0.2, 0.85] : [0.35, 0.6], rings: awake ? 2 : 1, spin: 0.618, step: 0, selfSpin: PHI, layout: 'orbit', converge: 0.4, lattice: true, fill: 0.12, cols: ['#fff8ec', C.gold, C.orange], front: 0.6 },
    states: { idle: 0.28, walk: 0.42, sprint: 0.8, dribble: 0.6, awakened: 0.25, ability: 0.3 },
    comps: [{ type: 'emit', def: 'johnny.mote', rate: [0.5, 2.5 * k], at: 'ring', r: 0.8, z: [0.2, 2.4], clock: 'fast' }],
    trail: { style: 'ribbon', joint: 'hand', cols: awake ? [HOT, C.gold, C.orange] : [C.gold, C.orange, C.purple], core: awake ? '#ffffff' : HOT, width: 0.1, life: 0.2, minSpeed: 9, maxSpeed: 18, k: [0.15, 0.8] },
    react: { footPlant: [{ v: 'johnny.mote', n: 1, z: 0.1 }] },
    impacts: IMPACTS,
  };
}
// the GoldenSpin Zone look: gold motes and a slow ring (the stacks are the floor spiral below)
function zoneProfile() {
  return {
    id: 'johnny.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 8, med: 1.2, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'johnny.mote', rate: [1, 3], at: 'ring', r: 1.1, z: [0.1, 1.6], clock: 'fast' },
      { type: 'ring', period: 1.2, n: 1, r0: 0.6, r1: [1.1, 1.4], w: 0.03, col: C.gold, alpha: [0.25, 0.55] },
    ],
    impacts: { on: [{ v: 'johnny.goldRing', scale: 1.2 }, { v: 'johnny.mote', n: 10, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ultKit): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'johnny ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = IMPACTS[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || ['#ffffff', C.gold], rim: C.purple }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : p && typeof p.x === 'number' ? { x: p.x, y: p.y } : null);
  const myShot = (p) => layer.engine.gameBalls?.().find((b) => b.shot && !b.heldBy && (b.shot.by || b.by) === p) || null;

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'johnny', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('johnny.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    // the ribbons follow their runner; the shot trail follows his ball
    for (const m of marks) {
      if (m.kind === 'ribbon' && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 0.25) m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, t: now() }); if (m.pts.length > 120) m.pts.shift(); }
      if (m.kind === 'shotTrail' && m.who) { const b = m.ball || (m.ball = myShot(m.who)); if (b && !b.heldBy) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - b.x, l.y - b.y, (l.z - b.z) * 0.5) > 0.3) m.pts.push({ x: b.x, y: b.y, z: b.z || 0, t: now() }); if (m.pts.length > 60) m.pts.shift(); } }
      if (m.kind === 'shoes' && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 2.6) { m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, t: now(), side: (m.pts.length % 2) * 2 - 1, f: m.who.bodyFacing ?? m.who.facing ?? 0 }); if (m.pts.length > 1) sfx('johnny.hoof', m.who, { v: 0.5 }); } }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'johnny fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 64) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);
  const endRibbon = (p, kind = 'ribbon') => { const m = find((x) => x.kind === kind && x.who === p && !x.done); if (m) { m.done = now(); m.t0 = now() - 0.001; m.dur = 0.7; } };
  // a wormhole: { at, z, r (ft), dur, close (s of contraction), upright (facing the camera: in the air) }
  const portal = (at, r, dur, o = {}) => at && mark({ kind: 'portal', at: { x: at.x, y: at.y }, z: o.z || 0, r, dur, close: o.close ?? 0.15, upright: !!o.upright, who: o.who || null, follow: !!o.follow, seed: (at.x * 7.1 + at.y * 3.3) % 10 });

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'johnny')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'johnny:worm':
        if (s === 'stance') { mark({ kind: 'ribbon', who: p, pts: [], dur: 3, w: 2 }); portal(at0(p), 2.6, 0.5, { who: p, follow: true }); play(cx, 'open', pt(p), p); sfx('johnny.open', p, { v: 0.7 }); name(p, 'WORMHOLE DRIBBLE'); }
        else if (s === 'hop') { portal(e.at, 2.2, 0.34, { close: 0.12 }); if (e.to) portal(e.to, 2.2, 0.34, { close: 0.12 }); play(cx, 'hop', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('johnny.hop', p, { v: 0.7 + 0.1 * (e.n || 0) }); try { fx.afterimage?.(p, C.gold, { life: 0.25, alpha: 0.4 }); } catch { /* (no snapshot) */ } }
        else if (s === 'hit') { if (e.ok && e.victim) { play(cx, 'knock', pt(e.victim), e.victim); sfx('johnny.knock', e.victim, { v: 0.9 }); mark({ kind: 'pressure', at: e.to, dur: 0.35 }); } }
        else if (s === 'refused') play(cx, 'refused', pt(e.victim), e.victim);
        else if (s === 'end') { endRibbon(p); play(cx, 'end', pt(p), p); sfx('johnny.close', p, { v: 0.5 }); }
        break;
      case 'johnny:pass':
        if (s === 'enter') { pose(p, 'johnny.spin', WPASS.enter + 0.1, {}); portal({ x: p.pos.x + Math.cos(p.bodyFacing || 0) * 1.4, y: p.pos.y + Math.sin(p.bodyFacing || 0) * 1.4 }, 2.2, WPASS.enter + 0.25, { z: 3, upright: true }); mark({ kind: 'suck', who: p, dur: WPASS.enter }); sfx('johnny.through', p, { v: 0.8 }); name(p, 'WORMHOLE PASS'); }
        else if (s === 'open') { if (e.mate) portal(at0(e.mate), 2.2, 0.5, { z: 3, upright: true, who: e.mate, follow: true }); }
        else if (s === 'through') { if (e.mate) { play(cx, 'catch', pt(e.mate), e.mate); sfx('johnny.out', e.mate, { v: 0.8 }); mark({ kind: 'link', a: at0(p), b: e.mate, dur: 0.3 }); } play(cx, 'through', pt(p), p); }
        else if (s === 'miss') sfx('johnny.fizzle', p, { v: 0.4 });
        break;
      case 'johnny:under':
        if (s === 'sink') { portal(at0(p), 3.2, UNDER.sink + 0.4, { close: 0.25 }); play(cx, 'sink', pt(p), p); sfx('johnny.sink', p, { v: 0.8 }); name(p, 'UNDERGROUND WORMHOLE'); }
        else if (s === 'under') mark({ kind: 'route', who: p, dur: (e.dur || UNDER.dur) + 0.2 });
        else if (s === 'surface') { drop((x) => x.kind === 'route' && x.who === p); portal(at0(p), 2.6, 0.45); play(cx, 'open', pt(p), p); sfx('johnny.rise', p, { v: 0.6 }); }
        break;
      case 'johnny:emerge':
        if (s === 'rise') { drop((x) => x.kind === 'route' && x.who === p); portal(at0(p), 3.4, UNDER.rise + 0.45, { close: 0.25 }); play(cx, 'rise', pt(p), p); sfx('johnny.rise', p, { v: 1 }); name(p, 'EMERGE'); }
        else if (s === 'steal') { play(cx, 'steal', pt(p), p); sfx('johnny.steal', p, { v: 1 }); }
        else if (s === 'ankle' || s === 'refused') { play(cx, 'refused', pt(p), p); sfx('johnny.fizzle', p, { v: 0.5 }); }
        break;
      case 'johnny:shot':
        if (s === 'gather') { pose(p, 'johnny.spin', 0.3, {}); mark({ kind: 'ballSpin', who: p, dur: 0.45, k: 1 }); sfx('johnny.spin', p, { v: 0.8 }); name(p, 'WORMHOLE SHOT'); }
        else if (s === 'release') { mark({ kind: 'shotTrail', who: p, pts: [], dur: 1.8 }); play(cx, 'release', pt(p), p); sfx('johnny.release', p, { v: 0.8 }); }
        else if (s === 'miss') sfx('johnny.fizzle', p, { v: 0.35 });
        break;
      case 'johnny:horse':
        if (s === 'call') { pose(p, 'johnny.ride', HORSE.call + HORSE.dur + 0.1, {}); portal(at0(p), 2.8, HORSE.call + 0.25); mark({ kind: 'mount', who: p, dur: HORSE.call + HORSE.dur + 0.05 }); sfx('johnny.open', p, { v: 0.6 }); name(p, 'HORSE LAUNCH'); }
        else if (s === 'ride') { mark({ kind: 'shoes', who: p, pts: [], dur: 2 }); mark({ kind: 'ribbon', who: p, pts: [], dur: 2, w: 1 }); play(cx, 'launch', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('johnny.launch', p, { v: 0.9 }); }
        else if (s === 'land') { endRibbon(p); endRibbon(p, 'shoes'); play(cx, 'land', pt(p), p); sfx('johnny.land', p, { v: 0.9 }); mark({ kind: 'pressure', at: at0(p), dur: 0.5, gold: true }); }
        break;
      case 'johnny:tusk':
        if (s === 'wind') { portal(at0(p), 3.2, TUSK.wind + 0.35); sfx('johnny.open', p, { v: 0.8 }); name(p, 'TUSK DRIBBLE', ['#ffffff', C.orange]); }
        else if (s === 'run') { mark({ kind: 'ribbon', who: p, pts: [], dur: 3, w: 3, big: true }); play(cx, 'tusk', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('johnny.tusk', p, { v: 1 }); }
        else if (s === 'end') { endRibbon(p); play(cx, 'tuskEnd', pt(p), p); sfx('johnny.land', p, { v: 0.9 }); mark({ kind: 'pressure', at: at0(p), dur: 0.55, gold: true }); portal(at0(p), 3, 0.45); }
        break;
      case 'johnny:chim':
        if (s === 'open') { portal(at0(p), 3.4, 0.6, { close: 0.3 }); sfx('johnny.chim', p, { v: 0.9 }); name(p, 'CHIMIMIN!', ['#ffffff', C.pink]); }
        else if (s === 'guard') { mark({ kind: 'presence', who: p, dur: e.dur || CHIM.dur, r: e.r || CHIM.r }); play(cx, 'chim', pt(p), p); }
        else if (s === 'block') { play(cx, 'deflect', { x: e.at.x, y: e.at.y, z: e.at.z ?? 6 }, p); sfx('johnny.deflect', p, { v: 1 }); mark({ kind: 'contact', at: { x: e.at.x, y: e.at.y, z: e.at.z ?? 6 }, dur: 0.35 }); }
        else if (s === 'close') drop((x) => x.kind === 'presence' && x.who === p);
        break;
      case 'johnny:gold':
        if (s === 'call') { pose(p, 'johnny.ride', GOLD.call + GOLD.ride + 0.05, {}); mark({ kind: 'floorSpiral', who: p, dur: GOLD.call + GOLD.ride + GOLD.gather + 0.6 }); mark({ kind: 'mount', who: p, dur: GOLD.call + GOLD.ride }); play(cx, 'gold', pt(p), p); sfx('johnny.gold', p, { v: 1 }); name(p, 'GOLDEN ROTATION', ['#ffffff', C.gold]); }
        else if (s === 'ride') { mark({ kind: 'shoes', who: p, pts: [], dur: 2 }); mark({ kind: 'ribbon', who: p, pts: [], dur: 2, w: 2, curve: true }); play(cx, 'launch', { ...pt(p), dir: dirOf(e.dir) }, p); }
        else if (s === 'gather') { endRibbon(p); endRibbon(p, 'shoes'); pose(p, 'johnny.spin', GOLD.gather + 0.2, {}); mark({ kind: 'ballSpin', who: p, dur: GOLD.gather + 0.3, k: 1.6 }); sfx('johnny.spin', p, { v: 1 }); }
        else if (s === 'shot') { mark({ kind: 'shotTrail', who: p, pts: [], dur: 2.2, big: true }); play(cx, 'goldShot', pt(p), p); sfx('johnny.release', p, { v: 1 }); }
        else if (s === 'score') { if (e.rim) { play(cx, 'score', { x: e.rim.x, y: e.rim.y, z: 0 }, p); mark({ kind: 'burst', at: { x: e.rim.x, y: e.rim.y, z: e.rim.z ?? 10 }, dur: 0.7 }); } sfx('johnny.score', p, { v: 1 }); }
        else if (s === 'miss') sfx('johnny.fizzle', p, { v: 0.35 });
        break;
      case 'johnny:spin':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); mark({ kind: 'spin', who: p, dur: (e.dur || 20) + 0.2, n: 0 }); sfx('johnny.zone', p, { v: 0.7 }); name(p, 'GOLDENSPIN', ['#ffffff', C.gold]); }
        else if (s === 'stack') { const m = find((x) => x.kind === 'spin' && x.who === p); if (m) { m.n = e.n; m.kick = now(); } play(cx, 'stack', pt(p), p); sfx('johnny.stack', p, { v: 0.5 + 0.25 * (e.n || 0) }); }
        else if (s === 'off') drop((x) => x.kind === 'spin' && x.who === p);
        break;
      case 'johnny:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('johnny.')) sfx('johnny.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('johnny:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 0.55, from = 0, to = TAU, jag = 0, seed = 0 } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      if (dash && (i % dash) >= dash / 2) continue;
      const a = from + ((to - from) * i) / n, rr = r * (1 + jag * Math.sin(a * 5 + seed) * Math.sin(a * 3 - seed * 1.7));
      ctx.fillRect(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr * squash), 1, 1);
    }
  };
  const line = (ctx, a, b, col, w = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w);
  };
  // a golden spiral in pixels: the radius grows by PHI every quarter turn out to R (px); squash = the floor's
  const spiral = (ctx, c, R, rot, turns, cols, alpha, squash = 0.55, w = 1, u = 1) => {
    if (R < 2 || alpha < 0.03) return;
    ctx.globalAlpha = alpha;
    const n = Math.max(24, Math.round(R * turns * 2)), t1 = turns * TAU, tA = t1 * (1 - u);
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const th = t1 - ((t1 - tA) * i) / n, r = R * Math.pow(PHI, (th - t1) / (Math.PI / 2)), a = th + rot;
      const q = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * squash };
      if (prev) line(ctx, prev, q, cols[Math.min(cols.length - 1, Math.floor((i / n) * cols.length))], w);
      prev = q;
    }
    ctx.globalAlpha = 1;
  };
  // the WORMHOLE (layered): darkened interior, three curved spiral arms, an irregular rotating boundary, orbiting
  // fragments drawn toward the centre. k = 0..1 open, t = its age (the rotation clock)
  const wormhole = (ctx, c, R, k, t, seed, squash = 0.55) => {
    if (R * k < 1.5) return;
    const r = R * k, rot = t * 5 + seed;
    // inner: a darkened, slightly distorted interior (two stacked dark ellipses, not a flat disc)
    ctx.globalAlpha = 0.72 * k;
    for (let y = -Math.round(r * 0.55 * squash); y <= Math.round(r * 0.55 * squash); y++) { const yy = y / (r * 0.55 * squash + 0.01), hw = Math.round(r * 0.55 * Math.sqrt(Math.max(0, 1 - yy * yy)) * (1 + 0.08 * Math.sin(y * 0.9 + rot))); px(ctx, c.x - hw, c.y + y, DEEP, hw * 2 + 1, 1); }
    ctx.globalAlpha = 0.5 * k;
    ellipse(ctx, c.x, c.y, r * 0.38, C.purple, { n: 40, squash, from: rot * 0.5 });
    // middle: three curved golden spiral arms turning
    for (let i = 0; i < 3; i++) spiral(ctx, c, r * 0.95, rot + (i * TAU) / 3, 0.9, [VIOLET, C.orange, C.gold, HOT, C.white], 0.95 * k, squash, r > 10 ? 2 : 1);
    // outer: the irregular rotating boundary (jagged, dashed, two tones)
    ctx.globalAlpha = 0.95 * k;
    ellipse(ctx, c.x, c.y, r, C.gold, { n: Math.max(64, Math.round(r * 6)), squash, from: -rot * 0.7, to: -rot * 0.7 + TAU, jag: 0.12, seed, dash: 8 });
    ellipse(ctx, c.x, c.y, r - 1, HOT, { n: Math.max(64, Math.round(r * 6)), squash, from: -rot * 0.7, to: -rot * 0.7 + TAU, jag: 0.12, seed, dash: 8 });
    ctx.globalAlpha = 0.6 * k;
    ellipse(ctx, c.x, c.y, r * 1.08, C.pink, { n: Math.max(40, Math.round(r * 3)), squash, from: rot * 0.4, to: rot * 0.4 + TAU, jag: 0.15, seed: seed + 2, dash: 10 });
    // particles: small fragments orbiting inward
    ctx.globalAlpha = 0.9 * k;
    for (let i = 0; i < 9; i++) { const ph = ((t * 1.6 + i / 9) % 1), a = rot * 1.4 + i * 2.4, rr = r * (1.35 - 1 * ph); px(ctx, c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr * squash, i % 2 ? HOT : C.white, 2, 1); }
    ctx.globalAlpha = 1;
  };
  // a horseshoe prop (golden, open toward `f`): a small U of pixels, the prop the abstracted mount leaves
  const shoe = (ctx, c, f, alpha) => {
    ctx.globalAlpha = alpha;
    for (let i = 0; i <= 14; i++) { const a = f + Math.PI / 2 + (i / 14) * Math.PI, x = c.x + Math.cos(a) * 5, y = c.y + Math.sin(a) * 3.5; px(ctx, x, y, i % 7 === 3 ? C.white : i % 2 ? HOT : C.gold, 2, 1); }
    ctx.globalAlpha = 1;
  };

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'portal' && !m.upright) {
          // begin small, expand, develop rotation, hold, contract
          const k = smooth(age / 0.14) * (1 - smooth((age - m.dur + m.close) / m.close));
          const c0 = m.follow && m.who?.pos ? m.who.pos : m.at;
          if (m.who && !seen(m.who)) continue;
          wormhole(ctx, W2S(c0.x, c0.y), m.r * PPF, k, age, m.seed);
        } else if (m.kind === 'ribbon' && m.pts.length > 1) {
          // the long golden ribbon: a pink-violet edge outside, gold body, a white streak inside; fades from the tail
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? fade : 1) * clamp(1 - (t - b.t) / (m.big ? 1.3 : 0.9), 0, 1);
            if (k < 0.03) continue;
            const wob = Math.sin(i * 0.9 + t * 8) * (m.big ? 0.5 : 0.3);
            ctx.globalAlpha = 0.6 * k; line(ctx, W2S(a.x, a.y, 0.3 + wob), W2S(b.x, b.y, 0.3 + wob), VIOLET, (m.w || 2) + 2);
            ctx.globalAlpha = 0.9 * k; line(ctx, W2S(a.x, a.y, 0.3 + wob), W2S(b.x, b.y, 0.3 + wob), i % 3 ? C.gold : C.orange, m.w || 2);
            ctx.globalAlpha = k; line(ctx, W2S(a.x, a.y, 0.3 + wob), W2S(b.x, b.y, 0.3 + wob), C.white, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'pressure' && m.at) {
          const c = W2S(m.at.x, m.at.y), r = (1 + 2.6 * smooth(age / m.dur)) * PPF;
          ctx.globalAlpha = 0.8 * (1 - smooth(age / m.dur)); ellipse(ctx, c.x, c.y, r, m.gold ? C.gold : C.white, { n: 48, dash: m.gold ? 0 : 4 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'route' && m.who?.pos && seen(m.who)) {
          // the underground route: a small moving golden spiral at his feet (only for those who can see him)
          const c = W2S(m.who.pos.x, m.who.pos.y), k = smooth(age / 0.2) * fade;
          spiral(ctx, c, 2.2 * PPF, age * 7, 1.3, [C.orange, C.gold, HOT, C.white], 0.95 * k, 0.55, 2);
          ctx.globalAlpha = 0.5 * k; ellipse(ctx, c.x, c.y, 2.4 * PPF, C.pink, { n: 40, dash: 4, from: -age * 3, to: -age * 3 + TAU }); ctx.globalAlpha = 1;
        } else if (m.kind === 'shoes' && m.pts.length) {
          // the abstracted mount's golden horseshoe arcs, left and right in turn, fading
          for (const s of m.pts) { const k = clamp(1 - (t - s.t) / 0.9, 0, 1) * (m.done ? fade : 1); if (k < 0.05) continue; const r = { x: -Math.sin(s.f), y: Math.cos(s.f) }; shoe(ctx, W2S(s.x + r.x * s.side * 0.9, s.y + r.y * s.side * 0.9), s.f, 0.95 * k); }
        } else if (m.kind === 'mount' && m.who?.pos) {
          // the mount: a turning golden spiral disc under him with a short orange run of arcs (no creature)
          const c = W2S(m.who.pos.x, m.who.pos.y), k = smooth(age / 0.12) * (1 - smooth((age - m.dur + 0.1) / 0.1));
          spiral(ctx, c, 3 * PPF, -age * 9, 1.4, [C.orange, C.gold, HOT, C.white], 0.95 * k, 0.55, 2);
          ctx.globalAlpha = 0.7 * k; ellipse(ctx, c.x, c.y, 2.6 * PPF, C.gold, { n: 40, dash: 5, from: age * 4, to: age * 4 + TAU }); ctx.globalAlpha = 1;
        } else if (m.kind === 'presence' && m.who?.pos) {
          // CHIMIMIN!: rotating boundary geometry round him (two counter-turning golden pentagons, a pink dashed ring)
          const c = W2S(m.who.pos.x, m.who.pos.y), R = (m.r || CHIM.r) * PPF, k = smooth(age / 0.25) * fade;
          for (const [rr, dir, col, n] of [[R, 1, C.gold, 5], [R * 0.8, -1.4, HOT, 5]]) {
            ctx.globalAlpha = 0.85 * k;
            const pts = []; for (let i = 0; i <= n; i++) { const a = dir * age * 1.6 + (i / n) * TAU; pts.push({ x: c.x + Math.cos(a) * rr, y: c.y + Math.sin(a) * rr * 0.55 }); }
            for (let i = 1; i < pts.length; i++) line(ctx, pts[i - 1], pts[i], col, 1);
          }
          ctx.globalAlpha = 0.55 * k; ellipse(ctx, c.x, c.y, R * 1.05, C.pink, { n: 72, dash: 6, from: -age, to: -age + TAU });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'floorSpiral' && m.who?.pos) {
          // Golden Rotation: the large golden spiral on the floor under him
          const c = W2S(m.who.pos.x, m.who.pos.y), k = smooth(age / 0.3) * fade;
          spiral(ctx, c, 7 * PPF * smooth(age / 0.4), age * 3, 2.2, [C.orange, C.gold, HOT, C.white], 0.95 * k, 0.55, 2, smooth(age / 0.4));
          spiral(ctx, c, 5.5 * PPF * smooth(age / 0.4), -age * 2 + Math.PI, 2, [VIOLET, C.pink, C.white], 0.8 * k, 0.55, 1, smooth(age / 0.4));
        } else if (m.kind === 'spin' && m.who?.pos && seen(m.who)) {
          // GoldenSpin: one spiral at his feet - faster with each stack (never more particles), a flash on a new stack
          const c = W2S(m.who.pos.x, m.who.pos.y), sp = 1.5 + 2.5 * (m.n || 0), kick = m.kick ? 1 - smooth((t - m.kick) / 0.3) : 0;
          m.rot = (m.rot || 0) + sp * 0.016;
          spiral(ctx, c, (2.2 + 0.2 * (m.n || 0)) * PPF, m.rot, 1.3, [C.orange, C.gold, (m.n || 0) > 1 ? C.white : HOT], Math.min(1, (0.6 + 0.15 * (m.n || 0)) * fade + 0.4 * kick), 0.55, (m.n || 0) > 0 ? 2 : 1);
        }
      }
    } catch (e) { layer.report?.(e, 'johnny ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0, fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'portal' && m.upright) {
          const k = smooth(age / 0.12) * (1 - smooth((age - m.dur + m.close) / m.close));
          const c0 = m.follow && m.who?.pos ? m.who.pos : m.at;
          if (m.who && !seen(m.who)) continue;
          wormhole(ctx, W2S(c0.x, c0.y, m.z), m.r * PPF, k, age, m.seed, 1);
        } else if (m.kind === 'suck' && m.who?.pos) {
          // the ball contracting into the opening: a tightening spiral round the hands, the ball pixels shrinking
          const f = m.who.bodyFacing || 0, c = W2S(m.who.pos.x + Math.cos(f) * 1.4, m.who.pos.y + Math.sin(f) * 1.4, 3), u = smooth(age / m.dur);
          spiral(ctx, c, (16 - 11 * u), age * 14, 1.3, [C.orange, C.gold, C.white], 1, 1, 2);
        } else if (m.kind === 'link' && m.a && m.b?.pos) {
          // a thin dimensional distortion between the two openings (no ball travels it)
          const a = W2S(m.a.x, m.a.y, 3), b = W2S(m.b.pos.x, m.b.pos.y, 3), k = 1 - smooth(age / m.dur);
          ctx.globalAlpha = 0.45 * k;
          for (let i = 0; i < 24; i++) { const s = i / 24, w = Math.sin(s * 18 + age * 30) * 2; px(ctx, a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s + w, i % 2 ? VIOLET : C.gold, 1, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'ballSpin' && m.who?.pos) {
          // concentrated rotation round the ball in his hands (a vertical spiral at chest height)
          const f = m.who.bodyFacing || 0, c = W2S(m.who.pos.x + Math.cos(f) * 0.8, m.who.pos.y + Math.sin(f) * 0.8, (m.who.z || 0) + 4), u = smooth(age / m.dur);
          spiral(ctx, c, (9 + 7 * (1 - u)) * (m.k || 1), age * 16 * (m.k || 1), 1.6, [C.orange, C.gold, C.pink, C.white], fade, 1, 2);
        } else if (m.kind === 'shotTrail' && m.pts.length > 1) {
          // the thin spiralling shot trail: the ball's path with a gold thread wound round it
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = clamp(1 - (t - b.t) / 0.5, 0, 1) * fade;
            if (k < 0.03) continue;
            const A = W2S(a.x, a.y, a.z), B = W2S(b.x, b.y, b.z), sw = (m.big ? 4 : 2.5) * Math.sin(i * 1.3 + t * 20), sw0 = (m.big ? 4 : 2.5) * Math.sin((i - 1) * 1.3 + t * 20);
            ctx.globalAlpha = 0.9 * k; line(ctx, { x: A.x, y: A.y + sw0 }, { x: B.x, y: B.y + sw }, i % 2 ? C.gold : C.orange, 1);
            ctx.globalAlpha = 0.7 * k; line(ctx, A, B, m.big ? C.white : C.pink, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'contact' && m.at) {
          // a white-gold contact flash with angular fragments round it
          const c = W2S(m.at.x, m.at.y, m.at.z || 0), u = smooth(age / m.dur);
          ctx.globalAlpha = 0.95 * (1 - u);
          if (age < 0.08) { px(ctx, c.x - 3, c.y - 3, C.white, 7, 7); px(ctx, c.x - 1, c.y - 1, HOT, 3, 3); }
          for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3, r = 3 + 12 * u, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r; line(ctx, { x, y }, { x: x + Math.cos(a + 1.2) * 3, y: y + Math.sin(a + 1.2) * 3 }, i % 2 ? C.gold : C.white, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'burst' && m.at) {
          // the scoring confirmation at the rim: a golden spiral wave opening out, gold-white
          const c = W2S(m.at.x, m.at.y, m.at.z || 10), u = smooth(age / m.dur);
          spiral(ctx, c, 6 + 22 * u, age * 8, 1.6, [C.white, HOT, C.gold, C.orange], 0.95 * (1 - u), 0.55, 1);
          ctx.globalAlpha = 0.8 * (1 - u); ellipse(ctx, c.x, c.y, 4 + 26 * u, C.gold, { n: 56, dash: 4 }); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'johnny air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; },
  };
}
