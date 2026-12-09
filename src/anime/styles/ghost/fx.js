// GHOST presentation (request 12 §9 "VFX"): the fx2 'ghost' aura (cold spectral green wisps that rise and thin out,
// a low mist at the feet; the richer awakened form; the Spooky mist on whoever wears the Zone), the 'ghost' cue
// handler (fx3 registry: a borrowed move keeps these effects with the borrower's overlay), and the draw hooks: the
// circle of the dead and its rising wisps, the ring under the left-behind body, the ringing call (rings and a small
// pixel phone above the holder) and the green line Ghost appears along. Pixel art only: rings, wisps, streaks, mist,
// light - never a figure, a hand, a face or a mask.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim, the AI or the rules.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { ID, IDS, PALETTE as C, DEAD } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';

const TAU = Math.PI * 2, HEAD = 3.4, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('ghost.flame', 'fire', { colors: [C.white, C.mint, C.green, C.deep, C.forest], up: [1.4, 2.8], inherit: -0.4, turb: 1.6, turbFreq: 2.5, curl: 1.4, life: [0.25, 0.55], alpha: 'flame' });
  defineMat('ghost.mist', 'smoke', { colors: [C.mint, C.green, C.deep], alphaMax: 0.32, up: [0.1, 0.35], speed: [0.2, 0.6], layer: 'lower' });
  defineMat('ghost.spark', 'spark', { colors: [C.white, C.mint, C.green], speed: [1.5, 4] });
  defineV('ghost.wisp', { kind: 'streak', colors: [C.white, C.mint, C.green], life: [0.35, 0.7], len: [0.3, 0.6], speed: [0.4, 1], up: [2, 4], dir: 'random', spread: 0.3, alpha: 'fadeOut', blend: 'add', layer: 'air', vary: 0.6 });
  defineV('ghost.ring', { kind: 'shock', colors: [C.white, C.mint, C.green], core: C.white, life: [0.3, 0.38], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('ghost.dashRing', { kind: 'fring', gaps: 6, colors: [C.mint, C.green, C.deep], core: C.white, life: [0.3, 0.4], size: [0.8, 1], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('ghost.shock', { kind: 'shock', colors: [C.white, C.mint, C.green, C.deep], core: C.white, life: [0.45, 0.55], size: [3, 3.8], sizeCurve: 'easeOutCubic', w: 0.08, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('ghost.flash', { kind: 'flare', colors: [C.white, C.mint], core: '#ffffff', life: [0.1, 0.14], size: [0.3, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('ghost.shard', { kind: 'shard', colors: [C.white, C.mint, C.green, C.deep], edge: C.white, life: [0.25, 0.5], size: [0.04, 0.09], aspect: [0.2, 0.4], speed: [1.5, 4], up: [0.6, 2], spin: [3, 7], drag: 2.5, alpha: 'flickerOut', layer: 'air' });
  defineV('ghost.ghost', { kind: 'afterimage', colors: [C.green], life: [0.25, 0.35], alphaMax: 0.55 });
  defineV('ghost.ghostDark', { kind: 'afterimage', colors: [C.forest], life: [0.3, 0.42], alphaMax: 0.7 });
  defineV('ghost.streak', { kind: 'streak', colors: [C.white, C.mint, C.green], life: [0.12, 0.2], len: [0.6, 1.2], speed: [8, 14], dir: 'back', spread: 0.25, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('ghost.mote', { kind: 'spark', colors: [C.white, C.mint, C.green], life: [0.4, 0.8], size: [0.015, 0.03], speed: [0.1, 0.3], up: [0.6, 1.2], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
}
// the aura: cold green wisps that rise and thin (a ghost's flame), a mist at the feet; restrained (it is a sneak)
function profile(awake = false) {
  const k = awake ? 1.25 : 1;
  return {
    id: awake ? 'ghost.awake' : 'ghost', blend: 3, restrain: awake ? 1.1 : 1.4, style: ID, palette: C, awakened: awake,
    clocks: { fast: 9, med: 1.1, slow: 0.1, slowDepth: 0.2, expand: 0.06 },
    base: {
      outline: { cols: [C.forest, C.green], thick: [0.2, 0.6 * k], pulse: 0.9, protrude: [1, 4 * k], alpha: [0.4, 0.9], add: true },
      tongues: [
        { variant: 'flame', rate: [1, 6 * k], max: [1, 4], len: [1.0 * k, 2.0 * k], w: [1, 2], life: [0.3, 0.6], cols: [C.white, C.mint, C.green, C.deep], rise: 1.2, bend: 0.8, spread: 0.7, curl: 1.4, stretch: 0.5, h: [0.45, 0.95], front: 0.35 },
      ],
      light: { col: C.green, r: [1, 1.6], k: [0.05, 0.2] },
    },
    // (q14) the aura family: ATMOSPHERIC - being there and not there. His own real silhouette left behind as pale
    // copies even at a walk (every ~0.2 s; awakened more often and longer), a cold low mist that clings to the floor and
    // trails his motion, a faint cold light. No smoke columns (Ninja), no shadow doubles (Eclipse): the places he was.
    family: { type: 'atmospheric', front: 0.25,
      mist: { n: awake ? [3, 7] : [2, 4], r: [0.7, 1.2], spread: 1.1, col: C.mint, density: awake ? [0.2, 0.42] : [0.12, 0.28], drift: 0.3, life: [1.0, 1.6], h: 0.35 },
      smoke: null,
      light: { col: C.green, r: [0.7, awake ? 1.3 : 1.0], k: [0.03, awake ? 0.12 : 0.07] },
      ghost: { col: awake ? C.mint : C.green, every: awake ? 0.14 : 0.22, life: awake ? 0.7 : 0.5, alpha: awake ? 0.34 : 0.24, minSpeed: 2 } },
    states: { idle: 0.3, walk: 0.5, sprint: 0.85, dribble: 0.55, ability: 0.4, awakened: 0.25 },
    comps: [
      { type: 'emit', def: 'ghost.mist', rate: [1, 6 * k], at: 'feet', clock: 'med' },
      { type: 'emit', def: 'ghost.mote', rate: [1, 8 * k], at: 'ring', r: 1.0, z: [0.4, 2.6], clock: 'fast' },
      { type: 'emit', def: 'ghost.flame', rate: [1, 6 * k], at: 'body', clock: 'med' },
      ...(awake ? [
        { type: 'ring', period: 1.4, n: 2, r0: 0.5, r1: [1.3, 1.7], w: 0.03, col: C.green, alpha: [0.25, 0.7] },
        { type: 'emit', def: 'ghost.wisp', rate: [1, 4], at: 'shoulders', clock: 'med' },
      ] : []),
    ],
    trail: { style: 'thread', joint: 'body', cols: [C.white, C.mint, C.green, C.deep], core: C.white, width: 0.2, life: 0.35, minSpeed: 5, maxSpeed: 12, k: [0.2, 1] },
    motion: { accel: { thr: 22, every: 0.12, acts: [{ v: 'ghost.ghost', n: 1 }, { v: 'ghost.mote', n: 3, z: 1 }] } },
    react: { footPlant: [{ v: 'ghost.mote', n: 2, z: 0.2 }] },
    impacts: {
      thin: [{ v: 'ghost.dashRing', scale: 0.7 }, { v: 'ghost.mote', n: 8, z: 1.4 }, { v: 'ghost.ghostDark', n: 1 }],
      dash: [{ v: 'ghost.streak', n: 4, dir: 'with', spread: 0.3, z: 0.6 }, { v: 'ghost.ghost', n: 1 }, { v: 'ghost.mist', n: 4 }],
      cut: [{ v: 'ghost.dashRing', scale: 0.6 }, { v: 'ghost.shard', n: 5, z: 1 }],
      settle: [{ v: 'ghost.ring', scale: 0.6 }, { v: 'ghost.mist', n: 5 }],
      grab: [{ v: 'ghost.shock', scale: 0.5 }, { v: 'ghost.flash', n: 1, z: CHEST }, { v: 'ghost.shard', n: 10, z: 2 }, { shake: 1.4 }],
      refused: [{ v: 'ghost.ring', scale: 0.5 }, { v: 'ghost.mist', n: 4 }],
      leave: [{ v: 'ghost.ring' }, { v: 'ghost.wisp', n: 8, z: 2 }, { v: 'ghost.ghostDark', n: 1 }],
      back: [{ v: 'ghost.shock', scale: 0.4 }, { v: 'ghost.flash', n: 1, z: CHEST }, { v: 'ghost.shard', n: 6, z: 1.5 }],
      twin: [{ v: 'ghost.ring', scale: 0.8 }, { v: 'ghost.wisp', n: 10, z: 2 }, { v: 'ghost.mist', n: 6 }],
      release: [{ v: 'ghost.flash', n: 1, z: HEAD + 1 }, { v: 'ghost.spark', n: 8, z: HEAD + 1 }],
      score: [{ v: 'ghost.shock', scale: 0.6 }, { v: 'ghost.spark', n: 12, z: 1 }],
      appear: [{ v: 'ghost.shock', scale: 0.5 }, { v: 'ghost.flash', n: 1, z: CHEST }, { v: 'ghost.wisp', n: 8, z: 2 }],
      // (q14) the take is the hang-up, not a flat silhouette frame: a cold ring closing, his dark copy, wisps off it
      take: [{ v: 'ghost.dashRing', scale: 0.8 }, { v: 'ghost.ghostDark', n: 1 }, { v: 'ghost.wisp', n: 10, z: 2 }, { v: 'ghost.mist', n: 5 }, { shake: 1.2 }],
      awaken: [{ v: 'ghost.shock' }, { v: 'ghost.flash', n: 1, z: CHEST }, { v: 'ghost.wisp', n: 14, z: 2 }, { shake: 2 }],
    },
  };
}
// the Spooky look (a second aura): a cold mist around the feet, slow motes, a faint ring
function spookyProfile() {
  return {
    id: 'ghost.spooky', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 8, med: 1, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'ghost.mist', rate: [2, 8], at: 'feet', clock: 'med' },
      { type: 'emit', def: 'ghost.mote', rate: [1, 5], at: 'ring', r: 1.3, z: [0.2, 2], clock: 'fast' },
      { type: 'ring', period: 1.8, n: 1, r0: 0.6, r1: [1.2, 1.5], w: 0.02, col: C.mint, alpha: [0.2, 0.5] },
    ],
    impacts: { on: [{ v: 'ghost.ring', scale: 1.4 }, { v: 'ghost.mote', n: 10, z: 1.5 }], dunk: [{ v: 'ghost.ring', scale: 1.1 }, { v: 'ghost.wisp', n: 6, z: 2 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ultKit, Incoming Call): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'ghost ult'); }
  const PROF = profile(false), PROFA = profile(true), PROFZ = spookyProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isGhost = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = PROF.impacts[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'ghost', looks: { [IDS.spooky]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isGhost(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.spooky;
      if (!r) { r = { au: null, awake: null, z: null }; recs.set(p, r); }
      if (r.awake !== awake || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('ghost.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'ghost fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];                  // { kind, t0, dur, ... }
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 32) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const trails = new Set();
  const ballTrail = (ball) => {
    if (!ball || !v2.trail) return;
    let tr = null;
    try { tr = v2.trail(ball, { style: 'thread', joint: 'ball', cols: [C.white, C.mint, C.green, C.deep], core: '#ffffff', width: 0.1, life: 0.3, minSpeed: 0, maxSpeed: 1, minDist: 0.1 }); } catch { tr = null; }
    if (tr) { trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, 2200); }
  };

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'ghost')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'ghost:dash':
        if (s === 'gather') { play(cx, 'thin', pt(p), p); sfx('ghost.thin', p, { v: 0.5 }); }
        else if (s === 'go') {
          play(cx, 'dash', { ...pt(p), dir: Math.atan2(e.dir.y, e.dir.x) }, p);
          v3?.ghosts?.(p, { col: C.green, every: 0.04, life: 0.3, dur: e.dur || 0.45 });
          v3?.speedLines?.(pt(p, 1.5), { dir: Math.atan2(e.dir.y, e.dir.x), n: 10, col: C.mint, core: C.white, life: 0.3 });
          mark({ kind: 'dashLine', from: pt(p), dir: e.dir, dur: 0.6, who: p });
          sfx('ghost.dash', p, { v: 0.8 });
        } else if (s === 'cut') { play(cx, 'cut', pt(p, 1), p); sfx('ghost.cut', p, { v: 0.6 }); }
        else if (s === 'end') play(cx, 'settle', pt(p), p);
        break;
      case 'ghost:dead': {
        if (s === 'call') { drop((m) => m.kind === 'dead' && m.who === p); mark({ kind: 'dead', who: p, victim: e.victim, c: e.c, r: e.r || DEAD.ring, stage: 'call', dur: DEAD.call + DEAD.rise + DEAD.grab + DEAD.sink + 0.2 }); sfx('ghost.rumble', e.victim || p, { v: 0.7 }); }
        else {
          const m = marks.find((x) => x.kind === 'dead' && x.who === p);
          if (m) { m.stage = s; if (e.c) m.c = e.c; m.ts = now(); }
          if (s === 'rise') sfx('ghost.rise', e.victim || p, { v: 0.8 });
          else if (s === 'grab' && e.victim) { play(cx, 'grab', pt(e.victim, 1), e.victim); sfx('ghost.grab', e.victim, { v: 0.9 }); }
          else if (s === 'whiff' || s === 'countered' || s === 'refused') { if (e.c) play(cx, 'refused', { ...e.c, z: 0 }, null); sfx('ghost.miss', e.victim || p, { v: 0.6 }); }
          else if (s === 'sink' && e.c) sfx('ghost.sink', e.c, { v: 0.4 });
        }
        break;
      }
      case 'ghost:body':
        if (s === 'leave') { drop((m) => m.kind === 'body' && m.who === p); mark({ kind: 'body', who: p, at: e.at, dur: (e.dur || 6) + 2 }); play(cx, 'leave', { ...e.at, z: 0 }, p); sfx('ghost.leave', p, { v: 0.8 }); }
        else if (s === 'return') {
          drop((m) => m.kind === 'body' && m.who === p);
          if (e.from) { mark({ kind: 'line', a: e.from, b: pt(p), dur: 0.35 }); v2.play([{ v: 'ghost.ghost', n: 1 }], { ...e.from, z: 0 }, null); }
          play(cx, 'back', pt(p), p); sfx('ghost.return', p, { v: 0.9 });
          if (p === anime.player && e.why === 'score') fx.moveName?.('BACK IN THE BODY', { pal: ['#ffffff', C.green], rim: C.charcoal });
        }
        break;
      case 'ghost:twin':
        if (s === 'split' && e.twin) { play(cx, 'twin', { ...e.twin, z: 0 }, p); sfx('ghost.split', p, { v: 0.8 }); if (p === anime.player) fx.moveName?.('PHANTOM TWIN', { pal: ['#ffffff', C.green], rim: C.charcoal }); }
        else if (s === 'release') { if (e.from) play(cx, 'release', { x: e.from.x, y: e.from.y, z: 0 }, p); ballTrail(e.ball); sfx('ghost.release', p, { v: 0.9 }); }
        else if (s === 'score' && e.at) play(cx, 'score', { ...e.at, z: 0 }, p);
        break;
      case 'ghost:call':
        if (s === 'ring' && e.victim) { drop((m) => m.kind === 'call' && m.who === p); mark({ kind: 'call', who: p, victim: e.victim, stage: 'ring', dur: 2.2 }); sfx('ghost.ring', e.victim, { v: 0.9 }); }
        else {
          const m = marks.find((x) => x.kind === 'call' && x.who === p);
          if (m) { m.stage = s; m.ts = now(); }
          if (s === 'answer') sfx('ghost.answer', e.victim, { v: 0.7 });
          else if (s === 'appear') { if (e.from) mark({ kind: 'line', a: e.from, b: e.at, dur: 0.4 }); play(cx, 'appear', pt(p), p); }
          else if (s === 'take' && e.victim) { play(cx, 'take', pt(p, 1), p); sfx('ghost.take', p, { v: 0.9 }); }
          else if (s === 'dropped' || s === 'refused' || s === 'cancel') { if (m) m.dur = Math.min(m.dur, now() - m.t0 + 0.3); sfx('ghost.fizzle', p, { v: 0.4 }); if (p === anime.player && s === 'dropped') fx.label?.('CALL DROPPED', p.pos.x, p.pos.y, 7.5, { pal: ['#d9d9d9', '#5a5a5a'], follow: p }); }
        }
        break;
      case 'ghost:spooky':
        if (s === 'on') { if (!isGhost(p)) zw.aura(p); sfx('ghost.spooky', p, { v: 0.7 }); if (p === anime.player) fx.moveName?.('SPOOKY', { pal: ['#ffffff', C.green], rim: C.charcoal }); }
        else if (s === 'dunk') v2.play(PROFZ.impacts.dunk, pt(p), p);
        break;
      case 'ghost:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('ghost.')) sfx('ghost.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('ghost:')) handler(e, null); });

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
  // a deterministic hash for the wisps' places (presentation: never a sim stream)
  const hsh = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'dead') {
          // the circle: following him (call), locked (rise: tightening ticks), gone (grab / whiff / sink)
          const c0 = m.stage === 'call' && m.victim?.pos ? m.victim.pos : m.c;
          if (!c0) continue;
          const c = W2S(c0.x, c0.y), r = m.r * PPF;
          const fade = m.stage === 'sink' || m.stage === 'whiff' || m.stage === 'countered' || m.stage === 'refused' || m.stage === 'grab' ? Math.max(0, 1 - (t - (m.ts ?? t)) / 0.4) : 1;
          if (fade <= 0) continue;
          ctx.globalAlpha = 0.55 * fade; ellipse(ctx, c.x, c.y, r + 2, C.forest, { n: 96, squash: 0.6 });
          ctx.globalAlpha = 0.9 * fade; ellipse(ctx, c.x, c.y, r, C.green, { n: 96, dash: m.stage === 'call' ? 6 : 0, squash: 0.6, from: age * 1.4, to: age * 1.4 + TAU });
          if (m.stage !== 'call') { ctx.globalAlpha = 0.6 * fade; ellipse(ctx, c.x, c.y, r * 0.55, C.deep, { n: 48, dash: 4, squash: 0.6, from: -age * 2, to: -age * 2 + TAU }); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'body' && m.at) {
          const c = W2S(m.at.x, m.at.y), r = 1.4 * PPF;
          ctx.globalAlpha = 0.75; ellipse(ctx, c.x, c.y, r, C.green, { n: 48, squash: 0.55 });
          ctx.globalAlpha = 0.45; ellipse(ctx, c.x, c.y, r * 1.35 + Math.sin(age * 3) * 1.5, C.deep, { n: 48, dash: 4, squash: 0.55, from: age, to: age + TAU });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'dashLine' && m.from && m.dir) {
          // a fading floor streak where he went through
          const k = 1 - age / m.dur, a = W2S(m.from.x, m.from.y), b = W2S(m.from.x + m.dir.x * 22, m.from.y + m.dir.y * 22);
          ctx.globalAlpha = 0.5 * k; line(ctx, a, b, C.deep); ctx.globalAlpha = 0.8 * k; line(ctx, { x: a.x, y: a.y + 1 }, { x: b.x, y: b.y + 1 }, C.green); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'ghost ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'dead' && m.c && (m.stage === 'rise' || m.stage === 'grab')) {
          // the dead rising: thin vertical wisps climbing out of the circle's rim (lights, not figures)
          const u = Math.min(1, (t - (m.ts ?? t)) / DEAD.rise), n = 14;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + hsh(i, 7) * 0.4, rr = m.r * (0.85 + hsh(i, 3) * 0.25);
            const x = m.c.x + Math.cos(a) * rr, y = m.c.y + Math.sin(a) * rr * 0.9, h = (1.2 + 3.2 * hsh(i, 5)) * u;
            const b = W2S(x, y), top = W2S(x, y, h);
            ctx.globalAlpha = 0.85;
            for (let yy = top.y; yy <= b.y; yy++) px(ctx, b.x + (Math.sin(yy * 0.4 + age * 9 + i) > 0.6 ? 1 : 0), yy, yy - top.y < 2 ? C.white : yy - top.y < 5 ? C.mint : (yy & 1 ? C.green : C.deep));
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'call' && m.victim?.pos && seen(m.victim)) {
          // the call: rings going out from above him while it rings, a small pixel phone (a prop) by his head
          const q = m.victim, top = W2S(q.pos.x, q.pos.y, (q.z || 0) + 7.2);
          if (m.stage === 'ring') for (let k = 0; k < 3; k++) { const u = ((age * 2.2 + k / 3) % 1); ctx.globalAlpha = 0.9 * (1 - u); ellipse(ctx, top.x, top.y - 4, 3 + u * 10, k === 0 ? C.white : C.green, { n: 40, squash: 0.7 }); }
          if (m.stage === 'ring' || m.stage === 'answer' || m.stage === 'appear') {
            const ear = W2S(q.pos.x, q.pos.y, (q.z || 0) + 5.9), buzz = m.stage === 'ring' && Math.floor(age * 30) % 2 ? 1 : 0;
            ctx.globalAlpha = 1;
            px(ctx, ear.x + 3 + buzz, ear.y - 4, C.charcoal, 3, 6);
            px(ctx, ear.x + 4 + buzz, ear.y - 3, m.stage === 'ring' ? C.green : C.mint, 1, 3);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'line' && m.a && m.b) {
          const k = 1 - age / m.dur;
          ctx.globalAlpha = Math.max(0, k);
          line(ctx, W2S(m.a.x, m.a.y, 3), W2S(m.b.x, m.b.y, 3), C.mint);
          line(ctx, W2S(m.a.x, m.a.y, 2.6), W2S(m.b.x, m.b.y, 2.6), C.green);
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'ghost air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); for (const tr of trails) tr?.stop?.(); trails.clear(); marks.length = 0; },
  };
}
