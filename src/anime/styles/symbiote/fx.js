// SYMBIOTE presentation (request 12 §12 "VFX"): the fx2 'symbiote' aura (a dark purple outline with pale violet edge
// light, slow ink motes, a few curling wisps; the heavier awakened version under the suit; the Darkness Zone look on
// whoever wears it), the 'symbiote' cue handler (fx3 registry: a borrowed move keeps these effects), the poses on the
// real bodies (the reach, the lean of a pull, the swing, the slam gather) and the draw hooks: organic strands curling
// round him while Tendril Evade is up, torn tendril remnants on the floor after a latch, and the RAHHHHH crater with
// its ribbons that pull back in. The tendrils themselves are play.tether records (fx/v4 draws them, kind 'tendril').
// Pixel art only: lines, arcs, light - never a creature, a face, eyes or teeth. The suit is the play.forms look.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim, the AI or the rules.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, EVADE, PARASITE } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, HEAD = 3.4, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('symbiote.ink', 'dust', { colors: [C.black, C.purple, C.blue] });
  defineMat('symbiote.spark', 'spark', { colors: [C.white, C.violet, C.mid], speed: [2, 5] });
  defineV('symbiote.wisp', { kind: 'streak', colors: [C.purple, C.mid, C.violet], life: [0.2, 0.35], len: [0.5, 1.1], speed: [2, 5], dir: 'random', spread: 0.6, alpha: 'fadeOut', layer: 'air' });
  defineV('symbiote.mote', { kind: 'spark', colors: [C.black, C.purple, C.mid], life: [0.4, 0.7], size: [0.02, 0.04], speed: [0.2, 0.6], up: [0.3, 0.8], alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('symbiote.glint', { kind: 'spark', colors: [C.violet, C.white], life: [0.2, 0.35], size: [0.02, 0.035], speed: [0.2, 0.6], up: [0.2, 0.6], blend: 'add', alpha: 'fadeOut', layer: 'air' });
  defineV('symbiote.ring', { kind: 'shock', colors: [C.violet, C.mid, C.purple], core: C.white, life: [0.28, 0.36], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('symbiote.pressure', { kind: 'shock', colors: [C.black, C.purple, C.mid], core: C.violet, life: [0.35, 0.45], size: [1.6, 2], sizeCurve: 'easeOutCubic', w: 0.1, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('symbiote.crater', { kind: 'shock', colors: [C.white, C.violet, C.mid, C.purple, C.black], core: C.white, life: [0.55, 0.65], size: [3.4, 4.2], sizeCurve: 'easeOutCubic', w: 0.12, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('symbiote.flash', { kind: 'flare', colors: [C.white, C.violet], core: '#ffffff', life: [0.08, 0.12], size: [0.3, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('symbiote.shard', { kind: 'shard', colors: [C.black, C.purple, C.mid, C.violet], edge: C.violet, life: [0.3, 0.55], size: [0.04, 0.1], aspect: [0.2, 0.4], speed: [2, 6], up: [0.6, 2], spin: [3, 7], drag: 2.5, alpha: 'flickerOut', layer: 'air' });
  defineV('symbiote.ghost', { kind: 'afterimage', colors: [C.purple], life: [0.22, 0.32], alphaMax: 0.55 });
  defineV('symbiote.ghostV', { kind: 'afterimage', colors: [C.violet], life: [0.2, 0.3], alphaMax: 0.4 });
  defineV('symbiote.streak', { kind: 'streak', colors: [C.black, C.purple, C.mid], life: [0.14, 0.24], len: [0.7, 1.4], speed: [8, 14], dir: 'back', spread: 0.3, alpha: 'spikeFade', layer: 'groundAura' });

  // the poses on the real bodies (visual only: the real joints never move)
  // the reach: the strong hand thrown forward, the body leaning after it
  definePose('symbiote.reach', { in: 0.04, out: 0.15, dur: 0.35, at(p, u, t, o, P) {
    const k = smooth(t / 0.12);
    P.crouch = 0.3 * k; P.nod = 0.25 * k; P.lf = 0.25 * k;
    H(P, 1, 0.3 + 0.8 * k, 0.15, 0.6 + 0.4 * k, 1, 3); H(P, -1, 0.1, -0.5, 0.3, 1, 3);
  } });
  // pulled along a tether: leaned far forward, both arms out ahead
  definePose('symbiote.pulled', { in: 0.05, out: 0.15, dur: 0.7, at(p, u, t, o, P) {
    P.crouch = 0.25; P.lf = 0.55; P.nod = 0.35; P.lift = 0.6 * Math.sin(Math.PI * clamp(t / (o?.dur || 0.6), 0, 1));
    for (const q of [-1, 1]) H(P, q, 0.95, q * 0.2, 1.2, 1, 3);
  } });
  // the slam gather: deep and wide, arms back
  definePose('symbiote.gather', { in: 0.04, out: 0.1, dur: 0.3, at(p, u, t, o, P) {
    P.crouch = 0.85; P.wide = 0.8; P.nod = 0.4;
    for (const q of [-1, 1]) H(P, q, -0.5, q * 0.9, 0.5, 1, 1);
  } });
}
// the aura: a dark purple outline with pale violet edge light, ink motes, curling wisps
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'symbiote.awake' : 'symbiote', blend: 3, restrain: awake ? 1.05 : 1.4, style: ID, palette: C, awakened: awake,
    clocks: { fast: 6, med: 0.9, slow: 0.1, slowDepth: 0.25, expand: 0.06 },
    base: {
      outline: { cols: [C.black, C.purple, C.mid], thick: [0.25, 0.6 * k], pulse: 0.9, protrude: [1, 3 * k], alpha: [0.45, 0.9], add: false },
      light: { col: C.mid, r: [1, 1.6], k: [0.05, 0.16] },
    },
    // (q14 aura, fx.md s.18) ORGANIC: the living mass - thick black tendrils rooted on his back and shoulders, pointed,
    // tense, that reach out, hang, curl and are drawn back in on their own cycle (awake: more, longer, split tips),
    // lagging behind his run; a low dark mist pooling at his feet. Tatlis's ink is at the feet with hooked tips: these
    // grow from the upper body.
    family: [
      { type: 'organic', n: [1, awake ? 4 : 2], roots: awake ? 'back' : 'shoulders', len: [0.9, awake ? 2.4 : 1.4], thick: [5, 1], segs: 10, sway: 0.45, swayFreq: 0.8, cycle: [1.2, 2.0], extend: 0.22, retract: 0.3, tension: 0.6, curl: 0.8, up: 0.35, tip: awake ? 'split' : 'point', lag: 1.6, cols: ['#9a90c8', '#0b0912', '#4a3e6b'], front: 0.3 },
      { type: 'atmospheric', mist: { n: awake ? 5 : 3, r: 0.9, spread: 0.6, col: '#0b0912', density: 0.7, drift: 0.2, life: 1.2, h: 0.4 }, light: { col: C.mid, r: 1.0, k: [0.03, awake ? 0.12 : 0.06] } },
    ],
    states: { idle: 0.3, walk: 0.5, sprint: 0.9, dribble: 0.6, ability: 0.4, awakened: 0.2 },
    bendGain: 1.3,
    comps: [
      { type: 'emit', def: 'symbiote.mote', rate: [1, 5 * k], at: 'ring', r: 0.9, z: [0.2, 2.4], clock: 'med' },
      { type: 'emit', def: 'symbiote.wisp', rate: [0.5, 2.5 * k], at: 'body', clock: 'med' },
      ...(awake ? [
        { type: 'ring', period: 1.4, n: 2, r0: 0.6, r1: [1.3, 1.7], w: 0.04, col: C.purple, alpha: [0.3, 0.7] },
        { type: 'emit', def: 'symbiote.glint', rate: [1, 3], at: 'shoulders', clock: 'fast' },
      ] : []),
    ],
    trail: { style: 'thread', joint: 'body', cols: [C.violet, C.mid, C.purple, C.black], core: C.violet, width: 0.22, life: 0.3, minSpeed: 6, maxSpeed: 14, k: [0.2, 1] },
    motion: { accel: { thr: 24, every: 0.12, acts: [{ v: 'symbiote.ghost', n: 1 }, { v: 'symbiote.mote', n: 3, z: 1 }] } },
    react: { footPlant: [{ v: 'symbiote.mote', n: 2, z: 0.2 }] },
    impacts: {
      reach: [{ v: 'symbiote.wisp', n: 4, z: CHEST }],
      latch: [{ v: 'symbiote.flash', n: 1, z: CHEST }, { v: 'symbiote.shard', n: 8, z: 2 }, { v: 'symbiote.ring', scale: 0.7 }, { shake: 1 }],
      dash: [{ v: 'symbiote.ghost', n: 1 }, { v: 'symbiote.ghostV', n: 1 }, { v: 'symbiote.streak', n: 5, dir: 'with', z: 0.6 }, { v: 'symbiote.ink', n: 4 }],
      take: [{ v: 'symbiote.flash', n: 1, z: CHEST }, { v: 'symbiote.glint', n: 8, z: CHEST }, { v: 'symbiote.wisp', n: 5, z: CHEST }],
      miss: [{ v: 'symbiote.ring', scale: 0.4 }, { v: 'symbiote.ink', n: 4 }],
      evade: [{ v: 'symbiote.wisp', n: 8, z: 1.5 }, { v: 'symbiote.ring', scale: 0.6 }],
      swing: [{ v: 'symbiote.ghost', n: 1 }, { v: 'symbiote.streak', n: 6, dir: 'with', z: 1 }, { v: 'symbiote.flash', n: 1, z: CHEST }],
      pull: [{ v: 'symbiote.streak', n: 6, dir: 'with', z: 1.2 }, { v: 'symbiote.ghostV', n: 1 }],
      arrive: [{ v: 'symbiote.ring', scale: 0.6 }, { v: 'symbiote.ink', n: 6 }],
      stun: [{ v: 'symbiote.pressure' }, { v: 'symbiote.flash', n: 1, z: CHEST }, { v: 'symbiote.wisp', n: 8, z: 2 }, { shake: 1.2 }],
      roar: [{ v: 'symbiote.pressure', scale: 1.2 }, { v: 'symbiote.wisp', n: 10, z: 2 }, { shake: 1.4 }],
      cut: [{ v: 'symbiote.ghost', n: 1 }, { v: 'symbiote.streak', n: 6, dir: 'with', z: 0.6 }, { v: 'symbiote.ink', n: 5 }],
      slam: [{ v: 'symbiote.crater' }, { v: 'symbiote.flash', n: 1, z: HEAD }, { v: 'symbiote.shard', n: 20, z: 2 }, { v: 'symbiote.ink', n: 14 }, { shake: 3 }],
      awaken: [{ v: 'symbiote.pressure', scale: 1.4 }, { v: 'symbiote.flash', n: 1, z: CHEST }, { v: 'symbiote.wisp', n: 12, z: 2 }, { shake: 2 }],
    },
  };
}
// the Darkness Zone look (a second aura): ink motes and a low dark ring
function zoneProfile() {
  return {
    id: 'symbiote.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 6, med: 1, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'symbiote.mote', rate: [2, 6], at: 'ring', r: 1.1, z: [0.2, 2.2], clock: 'med' },
      { type: 'ring', period: 1.3, n: 1, r0: 0.5, r1: [1.1, 1.4], w: 0.03, col: C.purple, alpha: [0.25, 0.55] },
    ],
    impacts: { on: [{ v: 'symbiote.pressure', scale: 1.1 }, { v: 'symbiote.glint', n: 8, z: 1.5 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  registerUlt(ID, ULT_KIT, { impactFrames: false });                        // (q14) RAHHHHH's live overlay (live.js)
  const PROF = profile(false), PROFA = profile(true), PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = PROF.impacts[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.violet], rim: C.black }); };

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'symbiote', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone;
      if (!r) { r = { au: null, awake: null, z: null }; recs.set(p, r); }
      if (r.awake !== awake || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('symbiote.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'symbiote fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), seed: marks.length * 7 + 3, ...m }); if (marks.length > 32) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'symbiote')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'symbiote:dribble':
        if (s === 'reach') { pose(p, 'symbiote.reach', 0.35, {}); play(cx, 'reach', pt(p, 0), p); sfx('symbiote.lash', p, { v: 0.8 }); }
        else if (s === 'latch' && e.victim) { play(cx, 'latch', pt(e.victim), e.victim); sfx('symbiote.latch', e.victim, { v: 0.9 }); mark({ kind: 'torn', at: pt(e.victim), from: pt(p), dur: 0.9 }); name(p, 'TENDRIL DRIBBLE'); }
        else if (s === 'refused' || s === 'slip') sfx('symbiote.miss', p, { v: 0.5 });
        else if (s === 'dash') { play(cx, 'dash', { ...pt(p), dir: dirOf(e.dir) }, p); v3?.ghosts?.(p, { col: C.purple, every: 0.06, life: 0.25, dur: e.dur || 0.3 }); sfx('symbiote.dash', p, { v: 0.8 }); }
        break;
      case 'symbiote:snatch':
        if (s === 'reach') { pose(p, 'symbiote.reach', 0.35, {}); play(cx, 'reach', pt(p), p); sfx('symbiote.lash', p, { v: 0.8 }); }
        else if (s === 'take') { play(cx, 'take', pt(p), p); sfx('symbiote.reel', p, { v: 0.7 }); sfx('symbiote.take', p, { v: 0.9 }); name(p, 'TENDRIL SNATCH'); if (e.from) mark({ kind: 'reel', a: e.from, b: pt(p), dur: 0.3 }); else if (e.victim) mark({ kind: 'reel', a: pt(e.victim, CHEST), b: pt(p), dur: 0.3 }); }
        else if (s === 'ankle' || s === 'miss') { play(cx, 'miss', pt(p), p); sfx('symbiote.miss', p, { v: 0.6 }); }
        break;
      case 'symbiote:evade':
        if (s === 'on') { play(cx, 'evade', pt(p), p); sfx('symbiote.curl', p, { v: 0.6 }); drop((m) => m.kind === 'curl' && m.who === p); mark({ kind: 'curl', who: p, dur: EVADE.dur + 0.1 }); }
        else if (s === 'swing') { drop((m) => m.kind === 'curl' && m.who === p); play(cx, 'swing', { ...pt(p), dir: 0 }, p); v3?.ghosts?.(p, { col: C.purple, every: 0.05, life: 0.25, dur: e.dur || 0.3 }); sfx('symbiote.evade', p, { v: 0.9 }); name(p, 'EVADED'); if (e.to) mark({ kind: 'reel', a: pt(p, CHEST), b: { ...e.to, z: 6 }, dur: 0.3 }); }
        else if (s === 'off') drop((m) => m.kind === 'curl' && m.who === p);
        break;
      case 'symbiote:pull':
        if (s === 'reach') { pose(p, 'symbiote.reach', 0.3, {}); play(cx, 'reach', pt(p), p); sfx('symbiote.lash', p, { v: 0.9 }); }
        else if (s === 'pull') { pose(p, 'symbiote.pulled', (e.dur || 0.5) + 0.05, { dur: e.dur || 0.5 }); play(cx, 'pull', { ...pt(p), dir: dirOf(e.dir) }, p); v3?.ghosts?.(p, { col: C.violet, every: 0.05, life: 0.25, dur: e.dur || 0.4 }); sfx('symbiote.stretch', p, { v: 0.8 }); sfx('symbiote.rush', p, { v: 0.6 }); }
        else if (s === 'take') { play(cx, 'take', pt(p), p); sfx('symbiote.take', p, { v: 0.9 }); name(p, 'TENDRIL PULL'); }
        else if (s === 'arrive') play(cx, 'arrive', pt(p), p);
        else if (s === 'ankle' || s === 'miss') { play(cx, 'miss', pt(p), p); sfx('symbiote.miss', p, { v: 0.6 }); }
        break;
      case 'symbiote:parasite':
        if (s === 'reach') { pose(p, 'symbiote.reach', 0.35, {}); play(cx, 'reach', pt(p), p); sfx('symbiote.lash', p, { v: 0.9 }); }
        else if (s === 'stun' && e.victim) { play(cx, 'stun', pt(e.victim), e.victim); pose(e.victim, 'flinch', 0.5, {}); sfx('symbiote.stun', e.victim, { v: 0.9 }); mark({ kind: 'wrapT', who: e.victim, dur: Math.min(0.8, e.dur || PARASITE.stun) }); name(p, 'PARASITE'); }
        else if (s === 'refused' || s === 'whiff') sfx('symbiote.miss', p, { v: 0.5 });
        break;
      case 'symbiote:swing':
        if (s === 'reach') { play(cx, 'reach', pt(p), p); sfx('symbiote.lash', p, { v: 0.9 }); }
        else if (s === 'swing') { pose(p, 'symbiote.pulled', (e.dur || 0.4) + 0.05, { dur: e.dur || 0.4 }); play(cx, 'swing', { ...pt(p), dir: dirOf(e.dir) }, p); v3?.ghosts?.(p, { col: C.purple, every: 0.05, life: 0.25, dur: e.dur || 0.4 }); sfx('symbiote.stretch', p, { v: 0.8 }); name(p, 'TENDRIL SWING'); }
        else if (s === 'arrive') { play(cx, 'arrive', pt(p), p); sfx('symbiote.latch', p, { v: 0.5 }); }
        break;
      case 'symbiote:rahhh':
        if (s === 'roar') { play(cx, 'roar', pt(p), p); sfx('symbiote.roar', p, { v: 1 }); name(p, 'RAHHHHH'); pose(p, 'symbiote.gather', 0.28, {}); }
        else if (s === 'cut') {
          play(cx, 'cut', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('symbiote.cut', p, { v: 0.9 });
          v3?.ghosts?.(p, { col: C.purple, every: 0.04, life: 0.3, dur: e.dur || 0.3 });
          for (const q of e.past || []) if (q?.pos) pose(q, 'flinch', 0.45, {});
          mark({ kind: 'reel', a: pt(p, 1), b: { x: p.pos.x + (e.dir?.x || 0) * 5, y: p.pos.y + (e.dir?.y || 0) * 5, z: 0.5 }, dur: 0.25 });
        } else if (s === 'rise') pose(p, 'symbiote.gather', 0.15, {});
        else if (s === 'slam') { play(cx, 'slam', e.hoop ? { x: e.hoop.x, y: e.hoop.y, z: 0, dir: 0 } : pt(p), p); sfx('symbiote.slam', p, { v: 1 }); mark({ kind: 'crater', at: e.hoop ? { x: e.hoop.x, y: e.hoop.y } : pt(p), dur: 1.6 }); }
        else if (s === 'lost' || s === 'kept') sfx('symbiote.miss', p, { v: 0.6 });
        break;
      case 'symbiote:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('symbiote.zone', p, { v: 0.7 }); name(p, 'DARKNESS'); }
        break;
      case 'symbiote:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('symbiote.')) sfx('symbiote.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('symbiote:')) handler(e, null); });

  // ------------------------------------------------------------ draw hooks
  const px = (ctx, x, y, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const line = (ctx, a, b, col, w = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)), Math.round(a.y + (dy * i) / (n || 1)), w, w);
  };
  // an organic strand from a to b: dark body, a slow sine bend, tapering, pale edge near the tip
  const strand = (ctx, a, b, { bend = 4, ph = 0, n = 10, w0 = 2, alpha = 1 } = {}) => {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    let prev = a;
    ctx.globalAlpha = alpha;
    for (let i = 1; i <= n; i++) {
      const k = i / n, off = Math.sin(ph + k * Math.PI) * bend * (1 - k * 0.5);
      const q = { x: a.x + dx * k + nx * off, y: a.y + dy * k + ny * off };
      line(ctx, prev, q, k < 0.6 ? C.black : k < 0.9 ? C.purple : C.violet, Math.max(1, Math.round(w0 * (1 - k * 0.7))));
      prev = q;
    }
    ctx.globalAlpha = 1;
  };
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, k = age / m.dur;
        if (m.kind === 'torn' && m.at) {
          // torn tendril remnants where a latch let go: short curled strands that shrink and fade
          const c = W2S(m.at.x, m.at.y);
          for (let j = 0; j < 4; j++) { const a = j * 1.6 + m.seed, L = (6 + j * 2) * (1 - k); strand(ctx, c, { x: c.x + Math.cos(a) * L, y: c.y + Math.sin(a) * L * 0.6 }, { bend: 2, ph: age * 6 + j, n: 5, w0: 2, alpha: 0.85 * (1 - k) }); }
        } else if (m.kind === 'crater' && m.at) {
          // the RAHHHHH crater: a dark burst with ribbons going out, then pulling back in (never left in the floor)
          const c = W2S(m.at.x, m.at.y), grow = smooth(age / 0.25), back = smooth((age - 0.7) / 0.8), R = 11 * PPF * grow * (1 - back * 0.85);
          if (R < 1) continue;
          ctx.globalAlpha = 0.55 * (1 - back);
          ctx.fillStyle = C.black;
          for (let y = -R * 0.6; y <= R * 0.6; y += 2) { const w = Math.sqrt(Math.max(0, 1 - (y / (R * 0.6)) ** 2)) * R * 0.55; ctx.fillRect(Math.round(c.x - w), Math.round(c.y + y), Math.round(w * 2), 1); }
          ctx.globalAlpha = 1;
          for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU + 0.2; strand(ctx, c, { x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R * 0.6 }, { bend: 5, ph: j * 1.3 + age * 4, n: 9, w0: 3, alpha: 0.9 * (1 - back) }); }
        }
      }
    } catch (e) { layer.report?.(e, 'symbiote ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'curl' && m.who?.pos && seen(m.who)) {
          // Tendril Evade armed: three small strands curling round his body
          const q = m.who;
          for (let j = 0; j < 3; j++) {
            const z = 1 + j * 1.6, a0 = age * 3 + j * 2.1;
            const c = W2S(q.pos.x, q.pos.y, (q.z || 0) + z);
            for (let s = 0; s < 7; s++) { const a = a0 + s * 0.4, r = 5 - s * 0.3; px(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.45, s < 4 ? C.black : s < 6 ? C.purple : C.violet); }
          }
        } else if (m.kind === 'wrapT' && m.who?.pos && seen(m.who)) {
          // Parasite's brief wrap on the stunned opponent (gone in under a second: never left on him)
          const q = m.who, k = 1 - age / m.dur;
          for (let j = 0; j < 3; j++) { const c = W2S(q.pos.x, q.pos.y, (q.z || 0) + 1.2 + j * 1.3); ctx.globalAlpha = 0.9 * k; for (let s = 0; s < 10; s++) { const a = age * 8 + s * 0.6 + j; px(ctx, c.x + Math.cos(a) * 4, c.y + Math.sin(a) * 1.8, s % 3 ? C.black : C.violet); } }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'reel' && m.a && m.b) {
          // a strand snapping back to his hand (the snatch's reel, the swing's anchor, a cut's lash)
          const k = age / m.dur, a = W2S(m.a.x, m.a.y, m.a.z || 0), b = W2S(m.b.x, m.b.y, m.b.z || CHEST);
          const tip = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
          strand(ctx, b, tip, { bend: 3, ph: age * 10, n: 8, w0: 2, alpha: 1 - k * 0.6 });
        }
      }
    } catch (e) { layer.report?.(e, 'symbiote air'); }
  });

  return {
    zones: zw,
    off: () => { offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; },
  };
}
