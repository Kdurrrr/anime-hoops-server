// KIRA presentation (request 12 §15 "VFX"): thin red markings, small abstract written strokes, opponent-specific
// indicators and inward pressure. The fx2 'kira' aura (a dark-red thread, a few red motes; awakened: a crimson outline),
// the MANIPULATOR Zone look, the 'kira' cue handler (fx3 registry: a borrowed move keeps these effects), a writing pose
// on the real body, and the draw hooks: the strokes forming at his hand, a dark-red target outline on the marked man,
// the Heart Attack symbol over a marked opponent with its three pips (one goes dark per counted action), the inward
// contraction when a curse lands, Death Drive's thick red-violet trail with the real player's afterimages and its
// endpoint fragments, Cause of Death's converging warning lines and the heavy crossing streak (abstract: no vehicle is
// drawn), the New World's thin red lightning round him and the floor-contact flashes of a trip, the Final Judgment's
// floating red strokes over the frozen men. The New World's darker court is the sim's observer effect (visibility
// 'dark', drawn by fx/v4). Pixel art only: no faces, eyes, figures or logos. Presentation only: nothing here is read by
// the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, HEART, CAUSE } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
// a small deterministic hash (presentation: the shapes of the strokes and the bolts)
const hash = (n) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return (x >>> 8) / 16777216; };

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('kira.spark', 'spark', { colors: [C.paper, C.hot, C.red], speed: [2, 5] });
  defineMat('kira.dust', 'dust', { colors: ['#8a7f7a', '#5c5250'] });
  defineV('kira.flash', { kind: 'flare', colors: [C.paper, C.hot], core: '#ffffff', life: [0.05, 0.08], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('kira.ring', { kind: 'shock', colors: [C.red, C.main], core: C.hot, life: [0.2, 0.28], size: [0.7, 0.9], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kira.darkRing', { kind: 'fring', gaps: 12, colors: [C.main, C.violet], core: C.red, life: [0.35, 0.45], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('kira.mote', { kind: 'spark', colors: [C.red, C.main, C.hot], life: [0.25, 0.45], size: [0.012, 0.024], speed: [0.3, 0.8], up: [0.3, 1], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('kira.chip', { kind: 'shard', colors: [C.paper, C.hot, C.red], edge: C.paper, life: [0.16, 0.3], size: [0.03, 0.05], aspect: [0.3, 0.5], speed: [3, 6], up: [0.5, 2], spin: [5, 9], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('kira.streak', { kind: 'streak', colors: [C.hot, C.red, C.violet], life: [0.08, 0.14], len: [0.6, 1.2], speed: [10, 16], dir: 'back', spread: 0.15, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the writing gesture on the real body: the writing hand at the chest making short strokes, the other hand holding
  // the page (visual only: the real joints never move)
  definePose('kira.write', { in: 0.05, out: 0.16, dur: 0.35, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.07), w = Math.sin(t * 38) * 0.12;
    P.nod = 0.16 * k; P.crouch = 0.04;
    H(P, h, 0.55, h * (0.08 + w), 0.25 * k - 1.2 * (1 - k), 1, 1);
    H(P, -h, 0.5, -h * 0.15, 0.05 * k - 1.2 * (1 - k), 1, 1);
  } });
}

const IMPACTS = {
  mark: [{ v: 'kira.ring', scale: 0.45 }, { v: 'kira.mote', n: 4, z: 2 }],
  fall: [{ v: 'kira.flash', n: 1, z: 1.8 }, { v: 'kira.ring', scale: 0.7 }, { v: 'kira.dust', n: 6 }, { shake: 0.6 }],
  curse: [{ v: 'kira.flash', n: 1, z: CHEST }, { v: 'kira.darkRing', scale: 0.8 }, { v: 'kira.chip', n: 5, z: 2.2 }, { shake: 0.5 }],
  burst: [{ v: 'kira.streak', n: 6, dir: 'with' }, { v: 'kira.dust', n: 4 }],
  land: [{ v: 'kira.chip', n: 5, z: 0.6 }, { v: 'kira.ring', scale: 0.4 }],
  strike: [{ v: 'kira.flash', n: 1, z: 1.5 }, { v: 'kira.chip', n: 8, z: 1.2 }, { v: 'kira.dust', n: 10 }, { v: 'kira.ring', scale: 1 }, { shake: 1 }],
  trip: [{ v: 'kira.ring', scale: 0.4 }, { v: 'kira.chip', n: 3, z: 0.4 }],
  refused: [{ v: 'kira.darkRing', scale: 0.35 }],
  world: [{ v: 'kira.darkRing', scale: 1.6 }, { v: 'kira.mote', n: 10, z: 1.6 }, { shake: 0.6 }],
  score: [{ v: 'kira.flash', n: 1, z: 10 }, { v: 'kira.chip', n: 10, z: 10 }, { v: 'kira.darkRing', scale: 1.3 }],
  dunk: [{ v: 'kira.ring', scale: 0.6 }, { v: 'kira.mote', n: 6, z: 3 }],
  awaken: [{ v: 'kira.darkRing', scale: 1.4 }, { v: 'kira.flash', n: 1, z: CHEST }, { v: 'kira.chip', n: 8, z: 2 }, { shake: 0.8 }],
};
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'kira.awake' : 'kira.base', blend: 3, restrain: awake ? 1.15 : 1.6, style: ID, palette: C, awakened: awake,
    clocks: { fast: 6, med: 1.1, slow: 0.12, slowDepth: 0.15, expand: 0.04 },
    base: {
      outline: awake ? { cols: [C.red, C.main, C.hot], thick: [0.2, 0.45], pulse: 0.9, protrude: [1, 1.8], alpha: [0.45, 0.85], add: true }
        : { cols: [C.ink, C.main, C.red], thick: [0.2, 0.4], pulse: 0.7, protrude: [1, 1.5], alpha: [0.3, 0.6], add: false },
      light: { col: C.red, r: [0.8, 1.1 * k], k: [0.04, 0.12] },
    },
    // (q14) aura families SPATIAL + ATMOSPHERIC: THE WRITTEN SEAM. Short red seams open in the air round him (a red
    // lip, a black void) and close again - the world cut where he wrote; under them a low dark ink mist at his feet.
    // No flames, no tongues, no motes. The trail is a crisp blade edge (a pen stroke).
    family: [
      { type: 'spatial', seams: awake ? [2, 3] : [1, 2], seamLen: [0.5, awake ? 0.9 : 0.7], curve: 0.12, life: [0.35, 0.6], r: [0.6, 0.9], h: [0.4, 2.4], open: [1, 2], refract: 1, refractR: 2, layers: 1, fill: 0, cols: [C.red, C.ink, C.main], front: 0.5 },
      { type: 'atmospheric', mist: { n: awake ? [2, 5] : [1, 3], r: [0.6, 1.0], spread: 0.8, col: '#1a0a10', density: [0.15, awake ? 0.4 : 0.28], drift: 0.4, life: [0.8, 1.4], h: 0.15 }, smoke: null, light: { col: C.main, r: [0.7, 1.1], k: [0.03, awake ? 0.12 : 0.06] }, ghost: null, front: 0.2 },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.55, ability: 0.9, awakened: 0.35 },
    comps: [],
    trail: { style: 'blade', joint: 'body', cols: awake ? [C.hot, C.red, C.main] : [C.red, C.main, C.ink], core: awake ? '#ffffff' : C.hot, width: 0.07, life: 0.16, minSpeed: 7, maxSpeed: 16, k: [0.15, 0.8] },
    react: { footPlant: [] },
    impacts: IMPACTS,
  };
}
function zoneProfile() {
  return {
    id: 'kira.zone', blend: 4, restrain: 1.4, zone: true, clocks: { fast: 6, med: 1, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'kira.mote', rate: [0.8, 2.5], at: 'ring', r: 1, z: [0.1, 1.4], clock: 'fast' },
      { type: 'ring', period: 1.6, n: 1, r0: 0.6, r1: [1.0, 1.3], w: 0.025, col: C.main, alpha: [0.2, 0.45] },
    ],
    impacts: { on: [{ v: 'kira.darkRing', scale: 1.1 }, { v: 'kira.mote', n: 8, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT, { impactFrames: false }); } catch (e) { layer.report?.(e, 'kira ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, nm, at, who) => { const acts = IMPACTS[nm]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || [C.paper, C.red], rim: C.ink }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : p && typeof p.x === 'number' ? { x: p.x, y: p.y } : null);
  const ghost = (p, o = {}) => { try { fx.afterimage?.(p, o.col || C.red, { life: o.life ?? 0.3, alpha: o.alpha ?? 0.35 }); } catch { /* (no snapshot) */ } };

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 80) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'kira', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('kira.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    const t = now();
    for (const m of marks) {
      if (m.kind === 'ribbon' && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 0.25) m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, t }); if (m.pts.length > 120) m.pts.shift(); if (t - (m.lastEcho || 0) > 0.05) { m.lastEcho = t; ghost(m.who, { col: C.main, life: 0.3, alpha: 0.35 }); } }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'kira fx sync'); } });

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'kira')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage, q = e.victim;
    switch (e.type) {
      case 'kira:fate':
        if (s === 'write') { name(p, 'WRITTEN FATE'); pose(p, 'kira.write', 0.36, {}); sfx('kira.write', p, { v: 0.7 }); mark({ kind: 'strokes', who: p, dur: 0.5 }); if (q) mark({ kind: 'target', who: q, dur: 0.6 }); }
        else if (s === 'mark') { if (q) { play(cx, 'mark', pt(q), q); sfx('kira.mark', q, { v: 0.7 }); mark({ kind: 'press', who: p, to: q, dur: 0.25 }); } }
        else if (s === 'hit') { if (e.ok && q) { play(cx, 'fall', pt(q), q); sfx('kira.fall', q, { v: 0.9 }); } }
        else if (s === 'refused' || s === 'miss') { if (q) play(cx, 'refused', pt(q), q); sfx('kira.fizzle', p, { v: 0.4 }); }
        break;
      case 'kira:heart':
        if (s === 'write') { name(p, 'HEART ATTACK'); pose(p, 'kira.write', 0.3, {}); sfx('kira.write', p, { v: 0.6 }); mark({ kind: 'strokes', who: p, dur: 0.4 }); }
        else if (s === 'mark') { if (q) { drop((m) => m.kind === 'curse' && m.who === q); mark({ kind: 'curse', who: q, by: p, dur: (e.dur || HEART.dur) + 0.2, n: { dribble: 0, pumpFake: 0, shot: 0 }, pulse: 0 }); play(cx, 'mark', pt(q), q); sfx('kira.mark', q, { v: 0.6 }); } }
        else if (s === 'count') { const m = find((x) => x.kind === 'curse' && x.who === q); if (m) { m.n[e.kind] = e.n; m.pulse = now(); } sfx('kira.tick', q, { v: 0.5 }); }
        else if (s === 'curse') { drop((m) => m.kind === 'curse' && m.who === q); if (q) { mark({ kind: 'contract', at: at0(q), dur: 0.35 }); play(cx, 'curse', pt(q), q); sfx('kira.curse', q, { v: 1 }); } }
        else if (s === 'fade') { drop((m) => m.kind === 'curse' && m.who === q); if (q) sfx('kira.fade', q, { v: 0.4 }); }
        else if (s === 'refused') { drop((m) => m.kind === 'curse' && m.who === q); if (q) play(cx, 'refused', pt(q), q); sfx('kira.fizzle', q, { v: 0.4 }); }
        break;
      case 'kira:drive':
        if (s === 'crouch') { name(p, 'DEATH DRIVE'); mark({ kind: 'compress', who: p, dur: 0.16 }); sfx('kira.crouch', p, { v: 0.6 }); }
        else if (s === 'dash') { mark({ kind: 'ribbon', who: p, pts: [], dur: 1.4 }); play(cx, 'burst', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('kira.rush', p, { v: 0.9 }); }
        else if (s === 'end') { const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) { m.done = now(); m.t0 = now(); m.dur = 0.55; } play(cx, 'land', pt(p), p); }
        break;
      case 'kira:cause':
        if (s === 'call') { name(p, 'CAUSE OF DEATH'); sfx('kira.write', p, { v: 0.5 }); if (q) mark({ kind: 'target', who: q, dur: 0.3 }); }
        else if (s === 'warn') { mark({ kind: 'warn', at: e.to, dir: e.dir, dur: e.dur || CAUSE.warn }); sfx('kira.warn', { x: e.to.x, y: e.to.y }, { v: 0.8 }); }
        else if (s === 'strike') { mark({ kind: 'strike', at: e.to, dir: e.dir, dur: 0.4 }); }
        else if (s === 'hit') { if (q) { play(cx, 'strike', pt(q), q); sfx('kira.strike', q, { v: 1 }); } }
        else if (s === 'dodged' || s === 'refused' || s === 'miss') sfx('kira.fizzle', p, { v: 0.5 });
        break;
      case 'kira:world':
        if (s === 'call') { name(p, 'NEW WORLD', [C.paper, C.red]); }
        else if (s === 'on') { play(cx, 'world', pt(p), p); sfx('kira.world', p, { v: 0.9 }); drop((m) => m.kind === 'bolts' && m.who === p); mark({ kind: 'bolts', who: p, dur: (e.dur || 15) + 0.1 }); }
        else if (s === 'trip') { if (e.ok && q) { play(cx, 'trip', pt(q), q); sfx('kira.trip', q, { v: 0.7 }); mark({ kind: 'flash', at: at0(q), dur: 0.25 }); } }
        else if (s === 'end') drop((m) => m.kind === 'bolts' && m.who === p);
        break;
      case 'kira:final':
        if (s === 'write') { name(p, 'FINAL JUDGMENT', [C.paper, C.red]); pose(p, 'kira.write', 0.55, {}); sfx('kira.freeze', p, { v: 1 }); for (const f of e.frozen || []) mark({ kind: 'frozen', who: f, dur: (e.dur || 3) + 0.1 }); }
        else if (s === 'run') mark({ kind: 'ribbon', who: p, pts: [], dur: 2 });
        else if (s === 'finish') { const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) { m.done = now(); m.t0 = now(); m.dur = 0.5; } }
        else if (s === 'score') { const r = layer.engine.attackHoop?.(p); if (r) play(cx, 'score', { x: r.x, y: r.y, z: 0 }, p); sfx('kira.judgment', p, { v: 1 }); }
        else if (s === 'end') drop((m) => m.kind === 'frozen');
        break;
      case 'kira:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('kira.zone', p, { v: 0.7 }); name(p, 'MANIPULATOR', [C.paper, C.red]); }
        else if (s === 'dunk') { if (e.mate) { play(cx, 'dunk', pt(e.mate), e.mate); mark({ kind: 'press', who: p, to: e.mate, dur: 0.3 }); } sfx('kira.dunk', e.mate || p, { v: 0.8 }); }
        break;
      case 'kira:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('kira.')) sfx('kira.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('kira:')) handler(e, null); });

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
  // a thin jagged bolt between two screen points (seeded midpoint jitter)
  const bolt = (ctx, a, b, seed, col, disp = 4) => {
    const n = 6; let prev = a;
    for (let i = 1; i <= n; i++) {
      const u = i / n, j = i === n ? 0 : (hash(seed * 31 + i) - 0.5) * 2 * disp;
      const q = { x: a.x + (b.x - a.x) * u - (b.y - a.y) / 40 * j, y: a.y + (b.y - a.y) * u + (b.x - a.x) / 40 * j };
      line(ctx, prev, q, col, 1); prev = q;
    }
  };
  // a small abstract written stroke: three connected 1-px segments, seeded
  const glyph = (ctx, x, y, seed, col) => {
    let a = { x, y };
    for (let i = 0; i < 3; i++) { const b = { x: a.x + Math.round((hash(seed + i * 7) - 0.3) * 4), y: a.y + Math.round((hash(seed + i * 13) - 0.5) * 4) }; line(ctx, a, b, col, 1); a = b; }
  };

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'target' && m.who?.pos) {
          // the dark-red target outline: a thin ring that tightens on him
          if (!seen(m.who)) continue;
          const c = W2S(m.who.pos.x, m.who.pos.y), r = (2.2 - 0.9 * smooth(age / 0.25)) * PPF;
          ctx.globalAlpha = 0.9 * fade; ellipse(ctx, c.x, c.y, r, C.main, { n: 48 }); ellipse(ctx, c.x, c.y, r + 1, C.ink, { n: 48, dash: 4 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'contract' && m.at) {
          // the curse landing: dark-red rings contracting onto the spot
          const c = W2S(m.at.x, m.at.y);
          for (const lag of [0, 0.08]) { const v = clamp((age - lag) / (m.dur - lag), 0, 1); ctx.globalAlpha = 0.85 * (1 - v * 0.6); ellipse(ctx, c.x, c.y, (3 - 2.6 * smooth(v)) * PPF, lag ? C.main : C.red, { n: 56 }); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'ribbon' && m.pts.length > 1) {
          // Death Drive / the judgment run: a thick red-violet trail, a white-red central streak, fading from the tail
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? fade : 1) * clamp(1 - (t - b.t) / 0.5, 0, 1);
            if (k < 0.03) continue;
            const A = W2S(a.x, a.y, 0.3), B = W2S(b.x, b.y, 0.3);
            ctx.globalAlpha = 0.5 * k; line(ctx, A, B, C.violet, 5);
            ctx.globalAlpha = 0.85 * k; line(ctx, A, B, C.main, 3);
            ctx.globalAlpha = k; line(ctx, A, B, C.hot, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'compress' && m.who?.pos) {
          // the low compression: a dark-red ring closing in on his feet
          const c = W2S(m.who.pos.x, m.who.pos.y);
          ctx.globalAlpha = 0.8 * (1 - u); ellipse(ctx, c.x, c.y, (1.8 - 1.2 * u) * PPF, C.main, { n: 40 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'warn' && m.at && m.dir) {
          // the approach cue: two dashed red lines converging on the spot from Kira's side, a ring tightening
          const c = W2S(m.at.x, m.at.y), d = m.dir, n = { x: -d.y, y: d.x }, k = smooth(u);
          for (const s of [-1, 1]) {
            const a = W2S(m.at.x - d.x * 14 + n.x * s * 1.6, m.at.y - d.y * 14 + n.y * s * 1.6), b = W2S(m.at.x - d.x * (14 - 13 * k) + n.x * s * 1.6, m.at.y - d.y * (14 - 13 * k) + n.y * s * 1.6);
            ctx.globalAlpha = 0.85; line(ctx, a, b, C.red, 1, 4);
          }
          ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(age * 22)); ellipse(ctx, c.x, c.y, (2.4 - 0.8 * k) * PPF, C.red, { n: 48, dash: 6 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'strike' && m.at && m.dir) {
          // the heavy crossing streak: a wide dark band with a red edge, swept through the spot, then dust settling
          const d = m.dir, n = { x: -d.y, y: d.x }, head = -10 + 24 * smooth(age / 0.12), k = 1 - smooth((age - 0.12) / 0.28);
          for (let w = -1.3; w <= 1.3; w += 0.43) {
            const a = W2S(m.at.x + d.x * (head - 9) + n.x * w, m.at.y + d.y * (head - 9) + n.y * w), b = W2S(m.at.x + d.x * head + n.x * w, m.at.y + d.y * head + n.y * w);
            ctx.globalAlpha = 0.75 * k; line(ctx, a, b, Math.abs(w) > 1.2 ? C.red : C.ink, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'flash' && m.at) {
          // a sharp floor-contact flash where a man trips
          const c = W2S(m.at.x, m.at.y);
          ctx.globalAlpha = 0.9 * (1 - u); if (age < 0.06) px(ctx, c.x - 2, c.y - 1, C.paper, 5, 3); ellipse(ctx, c.x, c.y, (0.5 + u) * PPF, C.red, { n: 28, dash: 4 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'press' && m.who?.pos && m.to?.pos) {
          // narrow pressure from him toward the man: three short ticks along the line
          const a = W2S(m.who.pos.x, m.who.pos.y, 0.3), b = W2S(m.to.pos.x, m.to.pos.y, 0.3);
          ctx.globalAlpha = 0.85 * (1 - u);
          for (const s of [0.3, 0.5, 0.7]) { const v = clamp(s + u * 0.3, 0, 1), c = { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v }; px(ctx, c.x - 1, c.y, C.red, 3, 1); }
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'kira ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'strokes' && m.who?.pos) {
          // small written strokes forming beside his writing hand, one after another
          const f = m.who.bodyFacing || 0, c = W2S(m.who.pos.x + Math.cos(f) * 0.7, m.who.pos.y + Math.sin(f) * 0.7, (m.who.z || 0) + 4.2);
          for (let i = 0; i < 4; i++) { const on = smooth((age - i * 0.07) / 0.06); if (on <= 0) continue; ctx.globalAlpha = on * fade; glyph(ctx, c.x - 6 + i * 4, c.y - 2 - (i % 2) * 3, i * 11 + 5, i % 2 ? C.red : C.main); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'curse' && m.who?.pos) {
          // the Heart Attack symbol over a marked man: a small dark-red stroke and its pips (three dribbles, one fake,
          // one shot - a pip goes dark per counted action); it pulses at each count
          if (!seen(m.who)) continue;
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 9.6), k = smooth(age / 0.2) * fade, pul = clamp(1 - (t - (m.pulse || -9)) / 0.2, 0, 1);
          ctx.globalAlpha = k; glyph(ctx, c.x - 2, c.y - 1, 23, pul > 0 ? C.hot : C.red); glyph(ctx, c.x + 1, c.y, 41, C.main);
          const need = HEART.dribbles, got = m.n?.dribble || 0;
          for (let i = 0; i < need; i++) px(ctx, c.x - 4 + i * 3, c.y + 4, i < got ? C.ink : C.red, 2, 2);
          px(ctx, c.x + 6, c.y + 4, m.n?.pumpFake ? C.ink : C.violet, 1, 2); px(ctx, c.x + 8, c.y + 4, m.n?.shot ? C.ink : C.violet, 1, 2);
          if (pul > 0) { ctx.globalAlpha = 0.6 * pul; ellipse(ctx, c.x + 1, c.y + 2, 6 + 3 * (1 - pul), C.red, { n: 24, squash: 0.7 }); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'bolts' && m.who?.pos) {
          // the New World round Kira: two or three thin red bolts flickering from him to the floor, re-drawn every 0.1 s
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 3), seed = Math.floor(age * 10);
          ctx.globalAlpha = 0.85 * fade;
          for (let i = 0; i < 3; i++) {
            if (hash(seed * 5 + i) < 0.45) continue;
            const a = hash(seed * 9 + i * 3) * TAU, end = W2S(m.who.pos.x + Math.cos(a) * 3.5, m.who.pos.y + Math.sin(a) * 2, 0);
            bolt(ctx, c, end, seed * 17 + i, i % 2 ? C.red : C.hot, 3);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'frozen' && m.who?.pos) {
          // Final Judgment: floating red strokes circling each frozen man
          if (!seen(m.who)) continue;
          const k = smooth(age / 0.25) * fade;
          ctx.globalAlpha = k;
          for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + age * 0.8, c = W2S(m.who.pos.x + Math.cos(a) * 1.8, m.who.pos.y + Math.sin(a) * 1.1, 3 + 1.2 * Math.sin(a * 2 + age)); glyph(ctx, c.x, c.y, i * 19 + 3, i % 2 ? C.red : C.main); }
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'kira air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; },
  };
}
