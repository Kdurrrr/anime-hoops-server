// LUKA presentation (request 12 §23 "VFX"): restrained on purpose - the footwork is the show. The fx2 'luka' aura (q14:
// the atmospheric family - floor mist, a faint gold light, step ghosts at speed, shard sparks off the feet), the Luka Magic Zone look, the 'luka' cue handler (fx3
// registry: a borrowed move keeps these effects), poses on the real bodies (the low hesitation, the shot set point for
// stepbacks and fakes, the one-handed floater) and the draw hooks: small white floor-contact flashes on each plant,
// thin golden backward arcs for each hop of a stepback, a faint gold afterimage of the real player at the spot he left,
// a white-gold shooting core at the release and a narrow trail behind the ball (high and thin for the floater), the
// golden movement ribbon of the drive with soft afterimages, a short upward gold cue for the floater fake before the
// sneak pass's white-gold streak, the Illusion's thin gold time ripple and the gold spatial lines from where each
// opponent stands to where he goes back, the rocket pass's long gold-white streak with a black outer line, the bounce
// pass's floor impact and rising trail, Luka Vision's thin gold predictive paths. The black-and-white grading is the
// sim's observer effect (layer.visibility.effect 'desat'), drawn by fx/v4. Pixel art only: no faces, eyes or figures.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, ILLUS } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const HOT = C.hot, INK = '#121216';

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('luka.spark', 'spark', { colors: [C.white, HOT, C.gold], speed: [2, 5] });
  defineMat('luka.dust', 'dust', { colors: ['#bdb8ae', '#8a857c'] });
  defineV('luka.flash', { kind: 'flare', colors: [C.white, HOT], core: '#ffffff', life: [0.05, 0.08], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('luka.ring', { kind: 'shock', colors: [C.white, HOT], core: C.white, life: [0.18, 0.24], size: [0.7, 0.9], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('luka.goldRing', { kind: 'fring', gaps: 10, colors: [C.gold, HOT], core: HOT, life: [0.35, 0.45], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('luka.mote', { kind: 'spark', colors: [C.gold, HOT, C.white], life: [0.25, 0.45], size: [0.012, 0.024], speed: [0.3, 0.8], up: [0.3, 1], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('luka.chip', { kind: 'shard', colors: [C.white, HOT, C.gold], edge: C.white, life: [0.16, 0.3], size: [0.03, 0.05], aspect: [0.3, 0.5], speed: [3, 6], up: [0.5, 2], spin: [5, 9], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('luka.streak', { kind: 'streak', colors: [C.white, HOT, C.gold], life: [0.08, 0.14], len: [0.5, 1], speed: [9, 14], dir: 'back', spread: 0.2, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the poses on the real bodies (visual only: the real joints never move)
  // the low hesitation: chest over the knees, the ball low on the strong side, the guide arm out
  definePose('luka.hesi', { in: 0.05, out: 0.18, dur: 0.4, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.08);
    P.crouch = 0.3 * k; P.nod = 0.18 * k; P.wide = 0.45 * k; P.twist = h * 0.12 * k;
    H(P, h, 0.45, h * 0.4, -2.1 * k - 0.2 * (1 - k), 1, 0);
    H(P, -h, 0.35, -h * 0.65, -1.1, 1, 1);
  } });
  // the set point: the ball raised to the forehead with both hands (a stepback's gather, the shot fake)
  definePose('luka.set', { in: 0.04, out: 0.14, dur: 0.3, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.07);
    P.crouch = 0.12; P.nod = -0.08 * k;
    H(P, h, 0.4, h * 0.15, 0.5 * k - 0.6 * (1 - k), 1, 1);
    H(P, -h, 0.38, -h * 0.05, 0.35 * k - 0.6 * (1 - k), 1, 1);
  } });
  // the floater: one hand under the ball, lifted high and soft, the off arm out for balance
  definePose('luka.float', { in: 0.04, out: 0.2, dur: 0.45, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.12);
    P.nod = -0.1 * k; P.crouch = 0.05;
    H(P, h, 0.5, h * 0.12, 0.2 + 1.6 * k, 1, 1);
    H(P, -h, 0.2, -h * 0.7, -0.6, 1, 1);
  } });
}

const IMPACTS = {
  plant: [{ v: 'luka.ring', scale: 0.4 }],
  knock: [{ v: 'luka.flash', n: 1, z: 1.8 }, { v: 'luka.ring', scale: 0.7 }, { v: 'luka.dust', n: 6 }, { shake: 0.6 }],
  release: [{ v: 'luka.flash', n: 1, z: 7 }, { v: 'luka.chip', n: 4, z: 7 }],
  burst: [{ v: 'luka.streak', n: 5, dir: 'with' }, { v: 'luka.dust', n: 4 }],
  catch: [{ v: 'luka.flash', n: 1, z: 4 }, { v: 'luka.goldRing', scale: 0.45 }],
  bounce: [{ v: 'luka.flash', n: 1, z: 0.2 }, { v: 'luka.chip', n: 6, z: 0.2 }, { v: 'luka.dust', n: 5 }],
  steal: [{ v: 'luka.flash', n: 1, z: 2.6 }, { v: 'luka.chip', n: 5, z: 2.4 }],
  refused: [{ v: 'luka.goldRing', scale: 0.35 }],
  ripple: [{ v: 'luka.goldRing', scale: 1.6 }, { v: 'luka.mote', n: 8, z: 1.6 }],
  score: [{ v: 'luka.flash', n: 1, z: 10 }, { v: 'luka.chip', n: 10, z: 10 }, { v: 'luka.goldRing', scale: 1.2 }],
  push: [{ v: 'luka.ring', scale: 0.5 }, { v: 'luka.chip', n: 3, z: 1.6 }],
  awaken: [{ v: 'luka.goldRing', scale: 1.4 }, { v: 'luka.flash', n: 1, z: CHEST }, { v: 'luka.chip', n: 8, z: 2 }, { shake: 0.8 }],
};
// the aura (q14): an atmospheric strobe of his own body and low court dust; awakened: a warmer, tighter strobe
function profile(awake = false) {
  const k = awake ? 1.25 : 1;
  return {
    id: awake ? 'luka.awake' : 'luka.base', blend: 3, restrain: awake ? 1.15 : 1.6, style: ID, palette: C, awakened: awake,
    clocks: { fast: 6, med: 1.2, slow: 0.12, slowDepth: 0.15, expand: 0.04 },
    base: {
      outline: awake ? { cols: [C.gold, HOT, C.white], thick: [0.2, 0.45], pulse: 0.9, protrude: [1, 1.8], alpha: [0.4, 0.8], add: true }
        : { cols: [C.ink, C.gold, HOT], thick: [0.2, 0.4], pulse: 0.7, protrude: [1, 1.5], alpha: [0.3, 0.6], add: false },
      light: { col: C.gold, r: [0.9, 1.2 * k], k: [0.04, 0.12] },
    },
    // (q14 aura, fx.md s.18) ATMOSPHERIC and almost nothing - the footwork is the show: a stroboscopic chain of his own
    // silhouette left behind on every change of pace (warm grey, short-lived), a pinch of wood-coloured court dust
    // kicked low round the sneakers, a faint warm light. The shared thread trail and the ring of motes are gone: a
    // thin 'shards' glint at the feet instead. Idle barely there; dribbling and moving fast are where it lives.
    family: [{ type: 'atmospheric', front: 0.2,
      mist: { n: awake ? [1, 3] : [0, 2], r: [0.4, 0.7], spread: 0.5, col: '#5e4c38', density: [0.1, 0.22], drift: 0.7, life: [0.35, 0.6], h: 0.04 }, smoke: null,
      light: { col: C.gold, r: [0.8, 1.1], k: [0.02, 0.07] },
      ghost: { col: '#e8e0cc', every: awake ? 0.07 : 0.1, life: 0.2, alpha: awake ? 0.32 : 0.22, minSpeed: 6 } }],
    states: { idle: 0.15, walk: 0.3, dribble: 0.6, sprint: 0.75, ability: 0.3, awakened: 0.15 },
    comps: [],
    trail: { style: 'shards', joint: 'feet', cols: awake ? [C.white, HOT, C.gold] : [C.white, C.gold, C.ink], core: C.white, width: 0.06, life: 0.14, minSpeed: 8, maxSpeed: 16, k: [0.1, 0.6] },
    react: { footPlant: [{ v: 'luka.ring', scale: 0.25 }] },
    impacts: IMPACTS,
  };
}
function zoneProfile() {
  return {
    id: 'luka.zone', blend: 4, restrain: 1.4, zone: true, clocks: { fast: 6, med: 1, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'luka.mote', rate: [0.8, 2.5], at: 'ring', r: 1, z: [0.1, 1.4], clock: 'fast' },
      { type: 'ring', period: 1.4, n: 1, r0: 0.6, r1: [1.0, 1.3], w: 0.025, col: C.gold, alpha: [0.2, 0.45] },
    ],
    impacts: { on: [{ v: 'luka.goldRing', scale: 1.1 }, { v: 'luka.mote', n: 8, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ultKit): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'luka ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = IMPACTS[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || ['#ffffff', C.gold], rim: C.ink }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : p && typeof p.x === 'number' ? { x: p.x, y: p.y } : null);
  const ghost = (p, o = {}) => { try { fx.afterimage?.(p, o.col || C.gold, { life: o.life ?? 0.3, alpha: o.alpha ?? 0.35, add: !!o.add }); } catch { /* (no snapshot) */ } };
  const myBall = (p) => layer.engine.gameBalls?.().find((b) => !b.heldBy && (b.shot?.by || b.by || b.pass?.by) === p) || null;

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  // (q14) his own live Awakening lights him itself and poses his body off his real spot (the step-back): the Style aura
  // drawn at the real spot is hidden while it plays
  const inLive = (p) => { const R = anime.live?.run; return !!R && !R.ov && R.who === p && R.T < R.dur; };
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'luka', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) && !inLive(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('luka.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
      // while his own live Awakening plays (the sim may be held, so the aura's own update is not running): hide it now
      if (r.au && inLive(p)) { r.au.visible = false; const B = r.au.base; if (B) { B.k = 0; B.target = 0; if (B.ol) B.ol.k = 0; } }
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    // ribbons follow their runner; ball trails follow the ball; the drive leaves soft afterimages
    const t = now();
    for (const m of marks) {
      if (m.kind === 'ribbon' && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 0.25) m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, t }); if (m.pts.length > 120) m.pts.shift(); if (m.echo && t - (m.lastEcho || 0) > 0.07) { m.lastEcho = t; ghost(m.who, { col: '#d8d8d8', life: 0.28, alpha: 0.3 }); } }
      if (m.kind === 'ballTrail' && m.who) { const b = m.ball || (m.ball = myBall(m.who)); if (b && !b.heldBy) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - b.x, l.y - b.y, (l.z - b.z) * 0.5) > 0.3) m.pts.push({ x: b.x, y: b.y, z: b.z || 0, t }); if (m.pts.length > 80) m.pts.shift(); } }
      if (m.kind === 'echo' && m.who?.pos && t - (m.last || 0) > 0.35 && seen(m.who)) { m.last = t; ghost(m.who, { col: '#9a9aa2', life: 0.45, alpha: 0.25 }); }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'luka fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 80) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);
  const endRibbon = (p) => { const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) { m.done = now(); m.t0 = now() - 0.001; m.dur = 0.6; } };
  const plant = (cx, p, at) => { const a = at || at0(p); if (!a) return; mark({ kind: 'contact', at: a, dur: 0.22 }); play(cx, 'plant', { x: a.x, y: a.y, z: 0 }, p); sfx('luka.squeak', p, { v: 0.5 }); };

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'luka')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'luka:iso':
        if (s === 'read') { name(p, 'ISOLATION'); sfx('luka.grey', p, { v: 0.6 }); sfx('luka.dribble', p, { v: 0.6 }); mark({ kind: 'ballThread', who: p, dur: 1.1 }); }
        else if (s === 'hesi') { pose(p, 'luka.hesi', 0.34, {}); sfx('luka.dribble', p, { v: 0.7 }); plant(cx, p); }
        else if (s === 'cross') { sfx('luka.cross', p, { v: 0.8 }); ghost(p, { col: '#e0e0e0', life: 0.3, alpha: 0.35 }); }
        else if (s === 'threat') { plant(cx, p); mark({ kind: 'press', who: p, dir: e.dir, dur: 0.25 }); }
        else if (s === 'pull') { ghost(p, { col: C.gold, life: 0.35, alpha: 0.4 }); mark({ kind: 'arc', a: at0(p), dir: e.dir, len: 2.4, dur: 0.45 }); sfx('luka.hop', p, { v: 0.7 }); }
        else if (s === 'hit') { if (e.ok && e.victim) { play(cx, 'knock', pt(e.victim), e.victim); sfx('luka.knock', e.victim, { v: 0.9 }); } }
        else if (s === 'refused') play(cx, 'refused', pt(e.victim), e.victim);
        else if (s === 'end') { plant(cx, p); sfx('luka.color', p, { v: 0.4 }); }
        break;
      case 'luka:step':
        if (s === 'jab') { name(p, 'STEPBACK'); plant(cx, p); }
        else if (s === 'plant') plant(cx, p);
        else if (s === 'hop') { mark({ kind: 'arc', a: at0(p), dir: { x: -e.dir.x, y: -e.dir.y }, len: e.n === 1 ? 3.6 : 2.4, dur: 0.5 }); sfx('luka.hop', p, { v: 0.6 }); }
        else if (s === 'land') plant(cx, p);
        else if (s === 'gather') { pose(p, 'luka.set', 0.25, {}); if (e.from) mark({ kind: 'origin', at: e.from, dur: 0.7 }); plant(cx, p); }
        else if (s === 'release') { shotFx(cx, p, false); }
        else if (s === 'miss') sfx('luka.fizzle', p, { v: 0.35 });
        break;
      case 'luka:angle': case 'luka:fake': {
        const label = e.type === 'luka:fake' ? 'FAKE AND STEPBACK' : 'ANGLE STEPBACK';
        if (s === 'fake') { name(p, label); pose(p, 'luka.set', 0.32, {}); sfx('luka.fake', p, { v: 0.6 }); }
        else if (s === 'decel') { name(p, label); plant(cx, p); }
        else if (s === 'plant' || s === 'cancel') plant(cx, p);
        else if (s === 'back') { mark({ kind: 'arc', a: at0(p), dir: { x: -e.dir.x, y: -e.dir.y }, len: 3.2, dur: 0.5 }); sfx('luka.hop', p, { v: 0.6 }); ghost(p, { col: C.gold, life: 0.3, alpha: 0.3 }); }
        else if (s === 'side') { mark({ kind: 'arc', a: at0(p), dir: e.dir, len: 3.2, dur: 0.5, side: true }); sfx('luka.hop', p, { v: 0.6 }); }
        else if (s === 'gather') { pose(p, 'luka.set', 0.25, {}); if (e.from) mark({ kind: 'origin', at: e.from, dur: 0.7 }); plant(cx, p); }
        else if (s === 'release') shotFx(cx, p, false);
        else if (s === 'miss') sfx('luka.fizzle', p, { v: 0.35 });
        break;
      }
      case 'luka:drive':
        if (s === 'hesi') { name(p, 'MAGIC DRIVE'); pose(p, 'luka.hesi', 0.2, {}); plant(cx, p); sfx('luka.dribble', p, { v: 0.6 }); }
        else if (s === 'burst') { mark({ kind: 'ribbon', who: p, pts: [], dur: 3, w: 2, echo: true }); play(cx, 'burst', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('luka.drive', p, { v: 0.9 }); }
        else if (s === 'finish' || s === 'end') { endRibbon(p); plant(cx, p); }
        break;
      case 'luka:float':
        if (s === 'gather') { name(p, 'FLOATER'); pose(p, 'luka.float', 0.45, {}); plant(cx, p); }
        else if (s === 'release') shotFx(cx, p, true);
        else if (s === 'miss') sfx('luka.fizzle', p, { v: 0.35 });
        break;
      case 'luka:sneak':
        if (s === 'fake') { name(p, 'MAGIC SNEAK PASS'); pose(p, 'luka.float', 0.3, {}); mark({ kind: 'cue', who: p, dur: 0.3 }); sfx('luka.fake', p, { v: 0.6 }); }
        else if (s === 'pass') { if (e.mate) { mark({ kind: 'streak', a: at0(p), b: e.mate, dur: 0.35, w: 1 }); mark({ kind: 'false', a: at0(p), dir: p.bodyFacing ?? 0, dur: 0.3 }); mark({ kind: 'ballTrail', who: p, pts: [], dur: 1.6, col: C.white }); watchCatch(p, e.mate); } sfx('luka.pass', p, { v: 0.8 }); }
        else if (s === 'miss') sfx('luka.fizzle', p, { v: 0.35 });
        break;
      case 'luka:illusion':
        if (s === 'cast') { name(p, 'LUKA ILLUSION'); mark({ kind: 'ripple', at: at0(p), dur: 0.9 }); play(cx, 'ripple', pt(p), p); sfx('luka.illusion', p, { v: 0.9 }); }
        else if (s === 'slow') { for (const m of e.marks || []) { mark({ kind: 'stored', who: m.who, at: m.at, dur: (e.dur || ILLUS.dur) + 0.4 }); mark({ kind: 'echo', who: m.who, dur: e.dur || ILLUS.dur }); } }
        else if (s === 'restore') { drop((x) => x.kind === 'echo'); for (const m of e.moves || []) if (m.ok) mark({ kind: 'link', a: m.from, b: m.to, dur: 0.5 }); sfx('luka.restore', p, { v: 0.9 }); }
        else if (s === 'end') { drop((x) => (x.kind === 'stored' || x.kind === 'echo')); sfx('luka.color', p, { v: 0.5 }); }
        break;
      case 'luka:pass':
        if (s === 'windup') name(p, e.kind === 'bounce' ? 'MAGIC BOUNCE PASS' : 'MAGIC FULL PASS');
        else if (s === 'throw') { mark({ kind: 'ballTrail', who: p, pts: [], dur: 2.2, rocket: e.kind !== 'bounce', col: e.kind === 'bounce' ? C.gold : C.white }); sfx(e.kind === 'bounce' ? 'luka.pass' : 'luka.rocket', p, { v: 0.9 }); if (e.mate) watchCatch(p, e.mate); }
        else if (s === 'bounce') { play(cx, 'bounce', { x: e.at.x, y: e.at.y, z: 0 }, p); mark({ kind: 'contact', at: e.at, dur: 0.3, big: true }); sfx('luka.bounce', { x: e.at.x, y: e.at.y }, { v: 1 }); }
        else if (s === 'hit') { if (e.ok && e.victim) { play(cx, 'knock', pt(e.victim), e.victim); sfx('luka.knock', e.victim, { v: 0.9 }); mark({ kind: 'contact', at: e.at, dur: 0.25 }); } }
        else if (s === 'miss') sfx('luka.fizzle', p, { v: 0.35 });
        break;
      case 'luka:trick':
        if (s === 'left') { name(p, 'LUKA TRICK', ['#ffffff', C.gold]); mark({ kind: 'ribbon', who: p, pts: [], dur: 2, w: 1 }); sfx('luka.trick', p, { v: 0.9 }); plant(cx, p); ghost(p, { col: '#e0e0e0', life: 0.3 }); }
        else if (s === 'right' || s === 'final') { plant(cx, p); ghost(p, { col: s === 'final' ? C.gold : '#e0e0e0', life: 0.3 }); }
        else if (s === 'hit') { if (e.ok && e.victim) { play(cx, 'knock', pt(e.victim), e.victim); sfx('luka.knock', e.victim, { v: 0.9 }); } }
        else if (s === 'steal') { play(cx, 'steal', pt(p), p); sfx('luka.steal', p, { v: 1 }); }
        else if (s === 'ankle' || s === 'refused') { play(cx, 'refused', pt(p), p); sfx('luka.fizzle', p, { v: 0.5 }); }
        else if (s === 'end') endRibbon(p);
        break;
      case 'luka:vision':
        if (s === 'read') { name(p, 'LUKA VISION', ['#ffffff', C.gold]); sfx('luka.vision', p, { v: 1 }); if (e.victim) mark({ kind: 'paths', who: p, q: e.victim, dur: 0.9 }); }
        else if (s === 'take') { play(cx, 'steal', pt(p), p); sfx('luka.steal', p, { v: 1 }); }
        else if (s === 'run') { mark({ kind: 'ribbon', who: p, pts: [], dur: 3, w: 2, echo: true }); sfx('luka.drive', p, { v: 0.9 }); }
        else if (s === 'lob') { endRibbon(p); sfx('luka.pass', p, { v: 0.8 }); mark({ kind: 'ballTrail', who: p, pts: [], dur: 2, col: C.gold }); }
        else if (s === 'self') endRibbon(p);
        else if (s === 'score') { const r = layer.engine.attackHoop?.(p); if (r) play(cx, 'score', { x: r.x, y: r.y, z: 0 }, p); sfx('luka.score', p, { v: 1 }); }
        else if (s === 'passes') name(p, 'PERFECT PASSING 30s', ['#ffffff', C.gold]);
        else if (s === 'refused' || s === 'ankle' || s === 'miss') sfx('luka.fizzle', p, { v: 0.5 });
        break;
      case 'luka:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('luka.zone', p, { v: 0.7 }); name(p, 'LUKA MAGIC', ['#ffffff', C.gold]); }
        else if (s === 'push') { if (e.victim) { play(cx, 'push', pt(e.victim), e.victim); mark({ kind: 'press', who: p, dir: e.dir, dur: 0.22 }); } sfx('luka.push', p, { v: 0.7 }); }
        break;
      case 'luka:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('luka.')) sfx('luka.fizzle', p, { v: 0.35 });
    }
  };
  function shotFx(cx, p, soft) {
    play(cx, 'release', pt(p), p);
    mark({ kind: 'core', who: p, dur: 0.18 });
    mark({ kind: 'ballTrail', who: p, pts: [], dur: 1.8, soft, col: soft ? HOT : C.gold });
    sfx(soft ? 'luka.float' : 'luka.release', p, { v: 0.8 });
  }
  // the receiver's confirmation when the pass is in his hands (one listener; a watch lasts 3 s)
  const watching = new Map();
  const watchCatch = (p, q) => { watching.set(q, { from: p, t0: now() }); };
  const offCatch = layer.bus.on('play:pass.catch', (e) => {
    const w = watching.get(e.who); if (!w) return; watching.delete(e.who);
    if (now() - w.t0 > 3) return;
    play(null, 'catch', pt(e.who), e.who); sfx('luka.catch', e.who, { v: 0.8 });
  });
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('luka:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 0.55, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      if (dash && (i % dash) >= dash / 2) continue;
      const a = from + ((to - from) * i) / n;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1);
    }
  };
  const line = (ctx, a, b, col, w = 1, dash = 0) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) { if (dash && (i % dash) >= dash / 2) continue; ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w); }
  };

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'contact' && m.at) {
          // a small white floor-contact flash: a bright core and a thin ring opening out
          const c = W2S(m.at.x, m.at.y), r = (m.big ? 1.6 : 0.9) * PPF * (0.4 + smooth(u));
          ctx.globalAlpha = 0.9 * (1 - u);
          if (age < 0.06) px(ctx, c.x - 2, c.y - 1, C.white, 5, 3);
          ellipse(ctx, c.x, c.y, r, m.big ? HOT : C.white, { n: 32, dash: m.big ? 0 : 4 });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'arc' && m.a) {
          // a thin golden backward arc: the hop's path drawn as a low curve behind him, white at its head
          const d = m.dir || { x: 1, y: 0 }, A = m.a, n = 14, k = smooth(age / 0.12) * fade;
          let prev = null;
          for (let i = 0; i <= n; i++) {
            const s = i / n, h = Math.sin(s * Math.PI) * (m.side ? 0.5 : 0.9);
            const q = W2S(A.x - d.x * m.len * (1 - s), A.y - d.y * m.len * (1 - s), h);
            if (prev) { ctx.globalAlpha = 0.9 * k * (0.3 + 0.7 * s); line(ctx, prev, q, s > 0.8 ? C.white : i % 3 ? C.gold : HOT, 1); }
            prev = q;
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'origin' && m.at) {
          // the faint mark of where he started: a dashed gold oval and a short vertical tick
          const c = W2S(m.at.x, m.at.y);
          ctx.globalAlpha = 0.6 * fade; ellipse(ctx, c.x, c.y, 1.3 * PPF, C.gold, { n: 40, dash: 4 }); line(ctx, { x: c.x, y: c.y }, { x: c.x, y: c.y - 0.9 * PPF }, C.gold, 1, 2); ctx.globalAlpha = 1;
        } else if (m.kind === 'ribbon' && m.pts.length > 1) {
          // the golden movement ribbon: a charcoal edge, a gold body, a white inner streak; fades from the tail
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? fade : 1) * clamp(1 - (t - b.t) / 0.6, 0, 1);
            if (k < 0.03) continue;
            ctx.globalAlpha = 0.45 * k; line(ctx, W2S(a.x, a.y, 0.25), W2S(b.x, b.y, 0.25), INK, (m.w || 1) + 2);
            ctx.globalAlpha = 0.85 * k; line(ctx, W2S(a.x, a.y, 0.25), W2S(b.x, b.y, 0.25), C.gold, m.w || 1);
            ctx.globalAlpha = k; line(ctx, W2S(a.x, a.y, 0.25), W2S(b.x, b.y, 0.25), C.white, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'press' && m.who?.pos) {
          // restrained gold pressure ahead of him: three short ticks in an arc
          const f = m.dir ? Math.atan2(m.dir.y, m.dir.x) : (m.who.bodyFacing ?? 0), c = W2S(m.who.pos.x, m.who.pos.y), r = (1.4 + 1.2 * u) * PPF;
          ctx.globalAlpha = 0.85 * (1 - u);
          for (const da of [-0.45, 0, 0.45]) { const a = f + da, p0 = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r * 0.55 }; line(ctx, p0, { x: p0.x + Math.cos(a) * 3, y: p0.y + Math.sin(a) * 1.7 }, C.gold, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'ripple' && m.at) {
          // the thin gold time ripple: two dashed rings, the second lagging
          const c = W2S(m.at.x, m.at.y);
          for (const [lag, col] of [[0, C.gold], [0.18, HOT]]) { const v = clamp((age - lag) / (m.dur - lag), 0, 1); if (v <= 0) continue; ctx.globalAlpha = 0.85 * (1 - v); ellipse(ctx, c.x, c.y, (1 + 14 * smooth(v)) * PPF, col, { n: 120, dash: 6, from: age * 0.8, to: age * 0.8 + TAU }); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'stored' && m.at) {
          // the spot each slowed opponent goes back to: a thin dashed gold ring, a small clock-hand tick turning
          if (m.who && !seen(m.who)) continue;
          const c = W2S(m.at.x, m.at.y), k = smooth(age / 0.3) * fade;
          ctx.globalAlpha = 0.75 * k; ellipse(ctx, c.x, c.y, 1.5 * PPF, C.gold, { n: 48, dash: 5, from: -age * 0.6, to: -age * 0.6 + TAU });
          const a = -Math.PI / 2 + age * 1.2; line(ctx, c, { x: c.x + Math.cos(a) * 1.1 * PPF, y: c.y + Math.sin(a) * 0.6 * PPF }, HOT, 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'link' && m.a && m.b) {
          // the gold spatial line from where he stood to where he goes back, drawn from the far end in
          const A = W2S(m.a.x, m.a.y, 0.2), B = W2S(m.b.x, m.b.y, 0.2), k = 1 - smooth(u);
          ctx.globalAlpha = 0.9 * k; line(ctx, A, { x: A.x + (B.x - A.x) * smooth(age / 0.15), y: A.y + (B.y - A.y) * smooth(age / 0.15) }, C.gold, 1);
          ctx.globalAlpha = 0.6 * k; line(ctx, { x: A.x, y: A.y + 1 }, { x: B.x, y: B.y + 1 }, HOT, 1, 3);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'paths' && m.who?.pos && m.q?.pos) {
          // Luka Vision: thin gold predictive paths - from him to the holder, and on toward the other rim - drawn in
          const a = W2S(m.who.pos.x, m.who.pos.y, 0.15), b = W2S(m.q.pos.x, m.q.pos.y, 0.15), k = smooth(age / 0.3) * fade;
          const h = layer.engine.attackHoop?.(m.who), r = h ? W2S(h.x, h.y, 0.15) : null;
          ctx.globalAlpha = 0.85 * k; line(ctx, a, { x: a.x + (b.x - a.x) * smooth(age / 0.35), y: a.y + (b.y - a.y) * smooth(age / 0.35) }, C.gold, 1, 4);
          if (r) { ctx.globalAlpha = 0.6 * k; line(ctx, b, { x: b.x + (r.x - b.x) * smooth((age - 0.2) / 0.5), y: b.y + (r.y - b.y) * smooth((age - 0.2) / 0.5) }, HOT, 1, 6); }
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'luka ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'ballTrail' && m.pts.length > 1) {
          // a narrow trail behind the ball: gold (white for passes), thin; the rocket pass gets a black outer line
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = clamp(1 - (t - b.t) / (m.soft ? 0.7 : 0.4), 0, 1) * fade;
            if (k < 0.03) continue;
            const A = W2S(a.x, a.y, a.z), B = W2S(b.x, b.y, b.z);
            if (m.rocket) { ctx.globalAlpha = 0.5 * k; line(ctx, { x: A.x, y: A.y + 1 }, { x: B.x, y: B.y + 1 }, INK, 2); }
            ctx.globalAlpha = 0.9 * k; line(ctx, A, B, m.col || C.gold, 1);
            if (m.soft && i % 4 === 0) { ctx.globalAlpha = k; px(ctx, B.x + 2, B.y - 2, C.white, 1, 1); }
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'core' && m.who?.pos) {
          // the white-gold shooting core above his hands at the release
          const f = m.who.bodyFacing || 0, c = W2S(m.who.pos.x + Math.cos(f) * 0.6, m.who.pos.y + Math.sin(f) * 0.6, (m.who.z || 0) + 7.2), k = 1 - u;
          ctx.globalAlpha = k; px(ctx, c.x - 1, c.y - 3, C.white, 3, 7); px(ctx, c.x - 3, c.y - 1, C.white, 7, 3); px(ctx, c.x, c.y, HOT, 1, 1);
          ctx.globalAlpha = 0.7 * k; line(ctx, { x: c.x, y: c.y - 6 }, { x: c.x, y: c.y - 6 - 8 * u }, C.gold, 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'cue' && m.who?.pos) {
          // the floater fake's short upward gold cue at the hands
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 6), k = 1 - u;
          ctx.globalAlpha = 0.9 * k; line(ctx, { x: c.x, y: c.y }, { x: c.x, y: c.y - 4 - 10 * smooth(u) }, C.gold, 1); px(ctx, c.x - 1, c.y - 4 - 10 * smooth(u), HOT, 3, 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'streak' && m.a && m.b?.pos) {
          // the sneak pass's narrow white-gold directional streak
          const A = W2S(m.a.x, m.a.y, 4), B = W2S(m.b.pos.x, m.b.pos.y, 4), k = 1 - smooth(u);
          ctx.globalAlpha = 0.85 * k; line(ctx, A, { x: A.x + (B.x - A.x) * smooth(age / 0.12), y: A.y + (B.y - A.y) * smooth(age / 0.12) }, C.white, 1);
          ctx.globalAlpha = 0.5 * k; line(ctx, { x: A.x, y: A.y + 1 }, { x: A.x + (B.x - A.x) * smooth(age / 0.12), y: A.y + 1 + (B.y - A.y) * smooth(age / 0.12) }, C.gold, 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'false' && m.a) {
          // the subtle false trail: a short faint line up and on along the floater's direction (the fake)
          const A = W2S(m.a.x, m.a.y, 6), k = 0.4 * (1 - u);
          ctx.globalAlpha = k; line(ctx, A, { x: A.x + Math.cos(m.dir) * 10, y: A.y - 8 + Math.sin(m.dir) * 5 }, HOT, 1, 2); ctx.globalAlpha = 1;
        } else if (m.kind === 'ballThread' && m.who?.pos && m.who.ball) {
          // Isolation: a thin gold thread from the hand to the floor where the ball works
          const f = m.who.bodyFacing || 0, c = W2S(m.who.pos.x + Math.cos(f) * 0.9, m.who.pos.y + Math.sin(f) * 0.9, 0.2), k = 0.6 * fade;
          ctx.globalAlpha = k; line(ctx, { x: c.x, y: c.y - 2.2 * PPF * HZ }, c, C.gold, 1, 2); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'luka air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); offCatch?.(); watching.clear(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; },
  };
}
