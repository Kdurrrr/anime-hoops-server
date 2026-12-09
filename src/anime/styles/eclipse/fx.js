// ECLIPSE presentation (request 12 §21 "VFX"): dark indigo, deep violet, pale white, silver - sharp curved slashes,
// angular trails, clone deception, lunar pressure and clean geometric field lines. The fx2 'eclipse' aura (a thin
// indigo line, pale motes; awakened: a brighter violet-white outline), the SAMURAI Zone look, the 'eclipse' cue
// handler (fx3 registry: a borrowed move keeps these effects), and the draw hooks: Sky Katana's thin silver-violet
// take-off slash, the indigo airborne ribbon that follows the real body, angular fragments and - only when the dunk
// is MADE - a white-violet burst, a crescent pressure wave, a crater and debris; Tri-Slash's luminous leg edges, the
// field (corners flash, a dark translucent fill in scanlines that keeps the court readable, fine energy running the
// perimeter, motes drawn to the corners), small silver streaks under teammates inside and a dark violet pressure
// accent over opponents inside (their own darkening is layer.visibility's 'dark', drawn by fx/v4 for them only);
// Blade Dash's crescent streak (white inner edge, black outer smear, his afterimage, a compact endpoint flash); Spirit
// Shot's clone outlines, short spatial seams on every shuffle and the white release; Clone Steal's two dark routes,
// silver contact flashes and the possession flash. The clones themselves are play.actors drawn by fx/v4 with his own
// renderer. Pixel art only: no faces, figures, swords drawn as objects or logos. Presentation only: nothing here is
// read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, TRI } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('eclipse.spark', 'spark', { colors: [C.pale, C.glow, C.violet], speed: [2, 6] });
  defineMat('eclipse.dust', 'dust', { colors: ['#6c6a7a', '#47445a'] });
  defineMat('eclipse.debris', 'glass', { colors: ['#5a5868', '#3a3848', C.silver], glint: false, size: [0.03, 0.07], alphaMax: 0.9 });
  defineV('eclipse.flash', { kind: 'flare', colors: [C.pale, C.glow], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('eclipse.ring', { kind: 'shock', colors: [C.pale, C.glow], core: '#ffffff', life: [0.2, 0.28], size: [0.6, 0.8], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('eclipse.darkRing', { kind: 'fring', gaps: 12, colors: [C.violet, C.ink], core: C.glow, life: [0.35, 0.45], size: [0.9, 1.1], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('eclipse.mote', { kind: 'spark', colors: [C.pale, C.glow, C.silver], life: [0.25, 0.45], size: [0.012, 0.022], speed: [0.3, 0.8], up: [0.3, 1], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  // angular fragments: thin pale slivers with a violet edge
  defineV('eclipse.shard', { kind: 'shard', colors: [C.pale, C.silver, C.glow], edge: C.violet, life: [0.2, 0.36], size: [0.03, 0.06], aspect: [0.15, 0.3], speed: [3, 8], up: [0.5, 2.5], spin: [6, 11], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('eclipse.streak', { kind: 'streak', colors: [C.pale, C.glow, C.violet], life: [0.08, 0.14], len: [0.6, 1.2], speed: [10, 18], dir: 'back', spread: 0.12, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the vault: knees tucked, both hands carrying the ball high (visual only)
  definePose('eclipse.vault', { in: 0.04, out: 0.12, dur: 0.7, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.12);
    P.crouch = 0.18 * k; P.twist = -0.2 * k;
    H(P, h, 0.4, h * 0.1, 0.9 * k, 1, 1);
  } });
  // the drawn-edge cut on the real body: the arm sweeps across (Blade Dash, Clone Steal's strike)
  definePose('eclipse.cut', { in: 0.02, out: 0.14, dur: 0.26, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.08);
    P.twist = 0.45 * (1 - k) - 0.35 * k;
    H(P, h, 0.5, h * (0.5 - 1.0 * k), 0.3, 1, 1);
  } });
}

const IMPACTS = {
  flash: [{ v: 'eclipse.flash', n: 1, z: 2 }, { v: 'eclipse.shard', n: 3, z: 2 }],
  frag: [{ v: 'eclipse.shard', n: 4, z: 1.5 }],
  stun: [{ v: 'eclipse.flash', n: 1, z: CHEST }, { v: 'eclipse.shard', n: 5, z: CHEST }, { v: 'eclipse.ring', scale: 0.4 }],
  steal: [{ v: 'eclipse.flash', n: 1, z: 3 }, { v: 'eclipse.ring', scale: 0.5 }, { v: 'eclipse.shard', n: 4, z: 3 }],
  takeoff: [{ v: 'eclipse.flash', n: 1, z: 1 }, { v: 'eclipse.shard', n: 6, z: 1.5 }, { v: 'eclipse.dust', n: 4 }],
  release: [{ v: 'eclipse.flash', n: 1, z: 8.6 }, { v: 'eclipse.mote', n: 6, z: 8 }],
  burst: [{ v: 'eclipse.streak', n: 5, dir: 'with' }, { v: 'eclipse.dust', n: 3 }],
  slam: [{ v: 'eclipse.flash', n: 1, z: 3 }, { v: 'eclipse.ring', scale: 1.6 }, { v: 'eclipse.darkRing', scale: 1.3 }, { v: 'eclipse.shard', n: 10, z: 2 }, { v: 'eclipse.debris', n: 12 }, { v: 'eclipse.dust', n: 10 }, { shake: 1 }],
  refused: [{ v: 'eclipse.darkRing', scale: 0.35 }],
  corner: [{ v: 'eclipse.flash', n: 1, z: 0.6 }, { v: 'eclipse.mote', n: 4, z: 0.5 }],
  awaken: [{ v: 'eclipse.darkRing', scale: 1.3 }, { v: 'eclipse.flash', n: 1, z: CHEST }, { v: 'eclipse.shard', n: 8, z: 2 }, { shake: 0.6 }],
};
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'eclipse.awake' : 'eclipse.base', blend: 3, restrain: awake ? 1.15 : 1.6, style: ID, palette: C, awakened: awake,
    clocks: { fast: 5, med: 1.2, slow: 0.15, slowDepth: 0.12, expand: 0.04 },
    base: {
      outline: awake ? { cols: [C.pale, C.glow, C.violet], thick: [0.2, 0.45], pulse: 0.7, protrude: [1, 1.6], alpha: [0.45, 0.85], add: true }
        : { cols: [C.ink, C.main, C.violet], thick: [0.2, 0.4], pulse: 0.5, protrude: [1, 1.4], alpha: [0.3, 0.55], add: false },
      light: { col: C.violet, r: [0.8, 1.1 * k], k: [0.04, 0.12] },
    },
    // (q14) aura families ATMOSPHERIC + GEOMETRIC: THE ECLIPSED LIGHT. A pool of umbra-dark haze lies at his feet and
    // trails him (his shadow taking the light), a small cold light; behind his head a thin halo of fine pale points
    // that barely turns (the corona). No flame, no motes. The trail is a thin band with mirror glints (a blade's light).
    family: [
      { type: 'atmospheric', mist: { n: awake ? [3, 5] : [2, 3], r: [0.7, 1.2], spread: 0.6, col: '#0b0816', density: [0.3, awake ? 0.6 : 0.45], drift: 0.3, life: [1.0, 1.6], h: 0.05 }, smoke: null, light: { col: C.pale, r: [0.5, 0.9], k: [0.02, awake ? 0.1 : 0.05] }, ghost: null, front: 0.3 },
      { type: 'geometric', n: awake ? [8, 12] : [6, 8], sides: 3, size: [0.05, awake ? 0.09 : 0.07], r: [0.75, 0.95], h: [1, 1], rings: 1, spin: 0.04, step: 0, selfSpin: 0.2, layout: 'halo', converge: 0.2, lattice: false, fill: 0, cols: ['#ffffff', C.pale, C.glow], front: 0 },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.8, dribble: 0.55, ability: 0.95, awakened: 0.35 },
    comps: [],
    trail: { style: 'shards', joint: 'body', cols: awake ? [C.pale, C.silver, C.violet] : [C.silver, C.violet, C.ink], core: '#ffffff', width: 0.08, life: 0.18, minSpeed: 7, maxSpeed: 16, k: [0.15, 0.8] },
    react: { footPlant: [] },
    impacts: IMPACTS,
  };
}
function zoneProfile() {
  return {
    id: 'eclipse.zone', blend: 4, restrain: 1.4, zone: true, clocks: { fast: 5, med: 1, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'eclipse.mote', rate: [0.8, 2.5], at: 'ring', r: 1, z: [0.3, 2.5], clock: 'fast' },
      { type: 'ring', period: 1.6, n: 1, r0: 0.6, r1: [1.0, 1.25], w: 0.025, col: C.glow, alpha: [0.2, 0.4] },
    ],
    trail: { style: 'thread', joint: 'body', cols: [C.pale, C.silver, C.violet], core: '#ffffff', width: 0.08, life: 0.16, minSpeed: 6, maxSpeed: 16, k: [0.2, 0.9] },
    impacts: { on: [{ v: 'eclipse.darkRing', scale: 1 }, { v: 'eclipse.mote', n: 8, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'eclipse ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && p.pos && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, nm, at, who) => { const acts = IMPACTS[nm]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || [C.pale, C.violet], rim: C.ink }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : p && typeof p.x === 'number' ? { x: p.x, y: p.y } : null);
  const ghost = (p, o = {}) => { try { fx.afterimage?.(p, o.col || C.violet, { life: o.life ?? 0.3, alpha: o.alpha ?? 0.35 }); } catch { /* (no snapshot) */ } };

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 90) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);
  const fields = new Map();              // Tri-Slash fields on screen: id -> { A, B, C, t0, until, closing, inside: Map q -> mate }

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'eclipse', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('eclipse.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    const t = now();
    for (const m of marks) {
      // paths follow the real body while their move runs
      if ((m.kind === 'legPath' || m.kind === 'ribbon') && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1], z = m.kind === 'ribbon' ? (m.who.z || 0) : 0; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 0.2 || Math.abs((l.z || 0) - z) > 0.3) m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, z, t }); if (m.pts.length > 80) m.pts.shift(); }
    }
    for (const [id, F] of fields) if (t > F.until + 0.6) fields.delete(id);
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'eclipse fx sync'); } });

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'eclipse')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage, q = e.victim;
    switch (e.type) {
      case 'eclipse:sky':
        if (s === 'gather') { name(p, 'SKY KATANA'); sfx('eclipse.hum', p, { v: 0.5 }); }
        else if (s === 'approach') { mark({ kind: 'ribbon', who: p, pts: [], dur: 1.6 }); ghost(p, { col: C.main, life: 0.3, alpha: 0.35 }); sfx('eclipse.dash', p, { v: 0.7 }); }
        else if (s === 'vault') {
          pose(p, 'eclipse.vault', (e.rise || 0.6) + 0.2, {});
          if (e.over) { mark({ kind: 'takeoff', at: { ...e.over, z: 6.2 }, dir: dirOf({ x: (e.rim?.x ?? e.at.x) - e.at.x, y: (e.rim?.y ?? e.at.y) - e.at.y }), dur: 0.45 }); play(cx, 'takeoff', { x: e.over.x, y: e.over.y, z: 5.5, dir: 0 }, p); }
          sfx('eclipse.cut', p, { v: 0.9 });
        } else if (s === 'impact') {
          const r = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (r) { r.done = now(); r.t0 = now(); r.dur = 0.35; }
          play(cx, 'slam', { x: e.at.x, y: e.at.y, z: 0, dir: 0 }, p);
          mark({ kind: 'crescent', at: e.at, dur: 0.7 }); mark({ kind: 'crater', at: e.at, r: 6, dur: 2.4 });
          sfx('eclipse.impact', p, { v: 1 });
          for (const o of e.hits || []) sfx('eclipse.fall', o, { v: 0.5 });
        } else if (s === 'blocked' || s === 'miss') {
          const r = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (r) { r.done = now(); r.t0 = now(); r.dur = 0.25; }
          sfx('eclipse.fizzle', p, { v: 0.45 });
        }
        break;
      case 'eclipse:tri':
        if (s === 'leg') {
          if (e.n === 1) { name(p, 'TRI-SLASH'); drop((m) => m.kind === 'legPath' && m.who === p); mark({ kind: 'legPath', who: p, pts: [], dur: 1.4, id: e.id }); }
          ghost(p, { col: C.violet, life: 0.22, alpha: 0.3 }); sfx('eclipse.leg', p, { v: 0.7 });
        } else if (s === 'open') {
          fields.set(e.id, { A: e.A, B: e.B, C: e.C, t0: now(), until: now() + (e.dur || TRI.dur), closing: null, inside: new Map(), who: p });
          const m = find((x) => x.kind === 'legPath' && x.id === e.id); if (m) { m.done = now(); m.t0 = now(); m.dur = 0.5; }
          for (const v of [e.A, e.B, e.C]) play(cx, 'corner', { x: v.x, y: v.y, z: 0, dir: 0 }, p);
          sfx('eclipse.corner', p, { v: 0.8 }); sfx('eclipse.field', p, { v: 0.6 });
        } else if (s === 'enter' || s === 'leave') {
          const F = fields.get(e.id); if (!F || !q) break;
          if (s === 'enter') { F.inside.set(q, !!e.mate); if (!e.mate) sfx('eclipse.stun', q, { v: 0.35 }); } else F.inside.delete(q);
        } else if (s === 'close' || s === 'fizzle') {
          const F = fields.get(e.id); if (F) { F.closing = now(); F.until = Math.min(F.until, now() + 0.45); F.inside.clear(); }
          if (s === 'fizzle') { sfx('eclipse.fizzle', p, { v: 0.4 }); drop((m) => m.kind === 'legPath' && m.id === e.id); }
        }
        break;
      case 'eclipse:blade':
        if (s === 'windup') { name(p, 'BLADE DASH'); }
        else if (s === 'dash') { ghost(p, { col: C.main, life: 0.32, alpha: 0.45 }); pose(p, 'eclipse.cut', 0.26, {}); mark({ kind: 'crescentStreak', from: e.from, who: p, dir: e.dir, dur: 0.5 }); play(cx, 'burst', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('eclipse.dash', p, { v: 1 }); }
        else if (s === 'steal') { play(cx, 'steal', pt(p), p); mark({ kind: 'endFlash', who: p, dur: 0.3 }); sfx('eclipse.steal', p, { v: 1 }); }
        else if (s === 'ankle' || s === 'refused') { if (q) play(cx, 'refused', pt(q), q); sfx('eclipse.fizzle', p, { v: 0.45 }); }
        else if (s === 'miss') { mark({ kind: 'endFlash', who: p, dur: 0.22, dim: true }); sfx('eclipse.fizzle', p, { v: 0.3 }); }
        { const m = (s !== 'windup' && s !== 'dash') ? find((x) => x.kind === 'crescentStreak' && x.who === p && !x.done) : null; if (m) { m.done = now(); m.to = at0(p); } }
        break;
      case 'eclipse:spirit':
        if (s === 'form') { name(p, 'SPIRIT SHOT', [C.pale, C.violet]); mark({ kind: 'spirit', who: p, spots: e.spots, dur: 1.6 }); for (const v of e.spots || []) mark({ kind: 'seam', at: v, dur: 0.4 }); sfx('eclipse.seam', p, { v: 0.9 }); }
        else if (s === 'swap') { if (e.from && e.to) { mark({ kind: 'seam', at: e.from, dur: 0.3 }); mark({ kind: 'seam', at: e.to, dur: 0.3 }); } ghost(p, { col: C.main, life: 0.25, alpha: 0.4 }); sfx('eclipse.swap', p, { v: 0.7 }); }
        else if (s === 'release' || s === 'pass') {
          play(cx, 'release', pt(p), p); sfx('eclipse.release', p, { v: 1 }); sfx('eclipse.fade', p, { v: 0.6 });
          for (const v of e.clones || []) { mark({ kind: 'dissolve', at: v, dur: 0.45 }); play(cx, 'frag', { x: v.x, y: v.y, z: 2, dir: 0 }, p); }
          drop((m) => m.kind === 'spirit' && m.who === p);
          if (s === 'release' && e.from && e.rim) mark({ kind: 'arc', from: e.from, to: e.rim, dur: (e.flight || 1.1) + 0.2, peak: 6 });
        } else if (s === 'miss') { drop((m) => m.kind === 'spirit' && m.who === p); sfx('eclipse.fizzle', p, { v: 0.4 }); }
        break;
      case 'eclipse:clone':
        if (s === 'emerge') { name(p, 'CLONE STEAL', [C.pale, C.violet]); for (const c of e.clones || []) { mark({ kind: 'seam', at: c.at, dur: 0.4 }); mark({ kind: 'route', from: c.at, to: c.to || (q ? at0(q) : c.at), dur: 0.9 }); } sfx('eclipse.seam', p, { v: 0.9 }); }
        else if (s === 'run') { ghost(p, { col: C.main, life: 0.3, alpha: 0.4 }); pose(p, 'eclipse.cut', 0.3, {}); sfx('eclipse.dash', p, { v: 0.9 }); }
        else if (s === 'disrupt') { if (q) { play(cx, 'stun', pt(q), q); mark({ kind: 'slashMark', at: at0(q), dur: 0.35 }); } sfx('eclipse.slash', q || p, { v: 0.8 }); }
        else if (s === 'steal') { play(cx, 'steal', pt(p), p); mark({ kind: 'endFlash', who: p, dur: 0.35 }); if (q) mark({ kind: 'slashMark', at: at0(q), dur: 0.35 }); sfx('eclipse.steal', p, { v: 1 }); sfx('eclipse.fade', p, { v: 0.5 }); }
        else if (s === 'refused' || s === 'miss') { if (q) play(cx, 'refused', pt(q), q); sfx('eclipse.fizzle', p, { v: 0.4 }); }
        break;
      case 'eclipse:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); name(p, 'SAMURAI', [C.pale, C.violet]); sfx('eclipse.zone', p, { v: 0.8 }); }
        break;
      case 'eclipse:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('eclipse.')) sfx('eclipse.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('eclipse:')) handler(e, null); });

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
  // a curved crescent slash in screen space: centre c, radius r, from angle a0 over span, thickest in the middle
  const crescentPx = (ctx, c, r, a0, span, cols, k = 1) => {
    const N = Math.max(8, Math.round(r * span * 0.8));
    for (let i = 0; i <= N; i++) {
      const s = i / N, a = a0 + span * s, w = Math.sin(Math.PI * s) * 2.2 * k;
      const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r * 0.62;
      px(ctx, x, y, cols[0]);
      if (w > 0.8) px(ctx, x - Math.cos(a), y - Math.sin(a) * 0.62, cols[1]);
      if (w > 1.6) px(ctx, x - Math.cos(a) * 2, y - Math.sin(a) * 1.24, cols[2]);
    }
  };
  const crack = (ctx, c, a, len, seed, col, glow) => {
    let x = c.x, y = c.y;
    const n = 5, step = len / n;
    for (let i = 0; i < n; i++) {
      const j = (((seed * 7 + i * 13) % 5) - 2) * 0.12, nx = x + Math.cos(a + j) * step, ny = y + Math.sin(a + j) * step * 0.55;
      line(ctx, { x, y }, { x: nx, y: ny }, col, 1);
      if (glow && i < 3) px(ctx, nx, ny - 1, glow);
      x = nx; y = ny;
    }
  };
  // the field: scanline spans of the screen triangle (a dark translucent fill, every other row lighter: the court stays
  // readable), the three lit edges, energy running round the perimeter, motes drawn to the corners
  function drawField(ctx, F, t) {
    const age = t - F.t0, life = Math.max(0.01, F.until - F.t0), closing = F.closing != null;
    const fin = closing ? 1 - smooth((t - F.closing) / 0.45) : 1 - smooth((age - life + 0.5) / 0.5);
    const k = smooth(age / 0.18) * fin;
    if (k <= 0.01) return;
    const S = [F.A, F.B, F.C].map((v) => W2S(v.x, v.y));
    const y0 = Math.min(...S.map((v) => v.y)), y1 = Math.max(...S.map((v) => v.y));
    for (let y = y0; y <= y1; y++) {
      let xa = Infinity, xb = -Infinity;
      for (let i = 0; i < 3; i++) {
        const P = S[i], Q = S[(i + 1) % 3];
        if ((y < Math.min(P.y, Q.y)) || (y > Math.max(P.y, Q.y)) || P.y === Q.y) continue;
        const x = P.x + ((y - P.y) * (Q.x - P.x)) / (Q.y - P.y);
        if (x < xa) xa = x; if (x > xb) xb = x;
      }
      if (xb < xa) continue;
      ctx.globalAlpha = (y & 1 ? 0.16 : 0.24) * k;
      px(ctx, xa, y, (y >> 1) & 1 ? C.ink : C.main, Math.max(1, Math.round(xb - xa)), 1);
    }
    // the edges: a dark under-line and a thin lit line
    for (let i = 0; i < 3; i++) {
      const P = S[i], Q = S[(i + 1) % 3];
      ctx.globalAlpha = 0.45 * k; line(ctx, P, Q, C.violet, 3);
      ctx.globalAlpha = 0.95 * k; line(ctx, P, Q, C.glow, 1);
    }
    // energy round the perimeter: six bright dashes travelling one way
    const per = [0, 1, 2].map((i) => Math.hypot(S[(i + 1) % 3].x - S[i].x, S[(i + 1) % 3].y - S[i].y)), tot = per[0] + per[1] + per[2];
    ctx.globalAlpha = k;
    for (let j = 0; j < 6; j++) {
      let d = ((age * 60 + (j * tot) / 6) % tot + tot) % tot;
      let i = 0; while (i < 2 && d > per[i]) { d -= per[i]; i++; }
      const P = S[i], Q = S[(i + 1) % 3], f = per[i] ? d / per[i] : 0;
      const x = P.x + (Q.x - P.x) * f, y = P.y + (Q.y - P.y) * f;
      px(ctx, x - 1, y, C.pale, 3, 1); px(ctx, x, y - 1, '#ffffff', 1, 1);
    }
    // the corners: a flash at the opening, then a small steady diamond
    for (const v of S) {
      const fl = 1 - smooth(age / 0.35);
      ctx.globalAlpha = k;
      px(ctx, v.x - 1, v.y, C.pale, 3, 1); px(ctx, v.x, v.y - 1, C.pale, 1, 3);
      if (fl > 0.02) { ctx.globalAlpha = fl; const r = 2 + age * 30; line(ctx, { x: v.x - r, y: v.y }, { x: v.x + r, y: v.y }, '#ffffff'); line(ctx, { x: v.x, y: v.y - r * 0.6 }, { x: v.x, y: v.y + r * 0.6 }, '#ffffff'); }
    }
    // motes drifting from the middle to the corners
    const cen = { x: (S[0].x + S[1].x + S[2].x) / 3, y: (S[0].y + S[1].y + S[2].y) / 3 };
    for (let j = 0; j < 9; j++) {
      const v = S[j % 3], u = ((age * 0.7 + j * 0.37) % 1);
      ctx.globalAlpha = k * 0.8 * Math.sin(Math.PI * u);
      px(ctx, cen.x + (v.x - cen.x) * u, cen.y + (v.y - cen.y) * u, j % 2 ? C.silver : C.glow);
    }
    // who is inside: silver streaks under teammates (moving), a dark violet pressure accent under opponents
    for (const [q, mate] of F.inside) {
      if (!q.pos || !seen(q)) continue;
      const c = W2S(q.pos.x, q.pos.y);
      if (mate) {
        const sp = Math.hypot(q.vel?.x || 0, q.vel?.y || 0);
        if (sp < 2) continue;
        const bx = -(q.vel.x / sp), by = -(q.vel.y / sp);
        ctx.globalAlpha = 0.7 * k;
        for (let i = 0; i < 3; i++) line(ctx, { x: c.x + by * (i - 1) * 3, y: c.y - bx * (i - 1) * 2 }, { x: c.x + bx * (5 + i * 2) * 1.6 + by * (i - 1) * 3, y: c.y + by * (5 + i * 2) - bx * (i - 1) * 2 }, i === 1 ? C.pale : C.silver);
      } else {
        const pul = 0.5 + 0.5 * Math.sin(age * 6 + c.x * 0.1);
        ctx.globalAlpha = (0.5 + 0.3 * pul) * k;
        ellipse(ctx, c.x, c.y, 1.3 * PPF, C.violet, { n: 30 }); ellipse(ctx, c.x, c.y, 0.95 * PPF, C.ink, { n: 26, dash: 4 });
        const h = W2S(q.pos.x, q.pos.y, (q.z || 0) + 6.6);
        px(ctx, h.x - 2, h.y, C.violet, 5, 1); px(ctx, h.x - 1, h.y + 1, C.violet, 3, 1); px(ctx, h.x, h.y + 2, C.glow, 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const F of fields.values()) if (!F.who || seen(F.who) || true) drawField(ctx, F, t);
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'legPath' && m.pts.length > 1) {
          // the legs: a thin luminous edge on the floor where he went
          for (let i = 1; i < m.pts.length; i++) {
            const a = W2S(m.pts[i - 1].x, m.pts[i - 1].y), b = W2S(m.pts[i].x, m.pts[i].y), k = (m.done ? fade : 1);
            ctx.globalAlpha = 0.5 * k; line(ctx, a, b, C.violet, 3); ctx.globalAlpha = 0.95 * k; line(ctx, a, b, C.pale, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'crater' && m.at) {
          // the made dunk's crater: a dark bowl, cracks with violet light in them, gone after a while
          const c = W2S(m.at.x, m.at.y), k = smooth(age / 0.12), f2 = 1 - smooth((age - m.dur + 0.8) / 0.8), R = m.r * PPF * k;
          if (f2 <= 0 || R < 1) continue;
          ctx.globalAlpha = 0.5 * f2; ctx.fillStyle = '#1c1a28';
          const ry = Math.max(1, Math.round(R * 0.2));
          for (let yy = -ry; yy <= ry; yy++) { const w = Math.round(R * 0.36 * Math.sqrt(Math.max(0, 1 - (yy / ry) * (yy / ry)))); ctx.fillRect(c.x - w, c.y + yy, w * 2 + 1, 1); }
          ctx.globalAlpha = 0.9 * f2;
          for (let k2 = 0; k2 < 8; k2++) crack(ctx, c, (k2 / 8) * TAU + 0.2, R * (0.65 + 0.15 * (k2 % 3)), k2 + 3, '#2c2a3a', k2 % 2 ? C.glow : C.pale);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'crescent' && m.at) {
          // the crescent pressure wave: two arcs racing out on the floor, the leading one white, then violet
          const c = W2S(m.at.x, m.at.y), r = (1 + u * 11) * PPF;
          ctx.globalAlpha = 1 - u;
          crescentPx(ctx, c, r, -Math.PI * 0.85, Math.PI * 0.7, ['#ffffff', C.glow, C.violet], 1);
          crescentPx(ctx, c, r * 0.9, Math.PI * 0.15, Math.PI * 0.7, [C.pale, C.violet, C.main], 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'spirit' && m.spots) {
          // under each of the five spots: a thin silver-violet outline ring (the same for the real one: the viewer
          // must read the ball, not the ring)
          const k = smooth(age / 0.2) * fade;
          for (const v of m.spots) { const c = W2S(v.x, v.y); ctx.globalAlpha = 0.7 * k; ellipse(ctx, c.x, c.y, 1.1 * PPF, C.glow, { n: 30 }); ctx.globalAlpha = 0.5 * k; ellipse(ctx, c.x, c.y, 1.35 * PPF, C.silver, { n: 34, dash: 6 }); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'route' && m.from && m.to) {
          // a clone's route: a short thin streak that runs out to its mark (the head of the path only, never a line
          // across the court), a violet core over an ink shadow
          const a = W2S(m.from.x, m.from.y), b = W2S(m.to.x, m.to.y), k = smooth(age / 0.55), k0 = Math.max(0, k - 0.3);
          const s0 = { x: a.x + (b.x - a.x) * k0, y: a.y + (b.y - a.y) * k0 }, e2 = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
          ctx.globalAlpha = 0.45 * fade; line(ctx, s0, e2, C.ink, 2); ctx.globalAlpha = 0.85 * fade; line(ctx, s0, e2, C.violet, 1); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'eclipse ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'ribbon' && m.pts.length > 1) {
          // Sky Katana: the dark indigo airborne ribbon behind the real body (a violet core, angular joints)
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? fade : 1) * clamp(1 - (t - b.t) / 0.5, 0, 1);
            if (k < 0.03) continue;
            const A = W2S(a.x, a.y, (a.z || 0) + 2.4), B = W2S(b.x, b.y, (b.z || 0) + 2.4);
            ctx.globalAlpha = 0.55 * k; line(ctx, A, B, C.main, 4);
            ctx.globalAlpha = 0.9 * k; line(ctx, A, B, C.glow, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'takeoff' && m.at) {
          // the take-off slash over the defender's head: a thin silver-violet crescent cut
          const c = W2S(m.at.x, m.at.y, m.at.z), k = smooth(age / 0.06);
          ctx.globalAlpha = 1 - u; crescentPx(ctx, c, (6 + 10 * k) , m.dir - 0.9 - Math.PI / 2, 1.8 * k, ['#ffffff', C.glow, C.violet], 1); ctx.globalAlpha = 1;
        } else if (m.kind === 'crescentStreak' && m.from && m.who?.pos) {
          // Blade Dash: a crescent streak from the start to where he is (or ended): black smear, indigo body, white edge
          const to = m.to || at0(m.who), A = W2S(m.from.x, m.from.y, 1.6), B = W2S(to.x, to.y, 1.6), k = m.done ? 1 - smooth((t - m.done) / 0.3) : 1;
          if (k <= 0.02) continue;
          const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          const N = Math.max(6, Math.round(L));
          for (let i = 0; i <= N; i++) {
            const s = i / N, bow = Math.sin(Math.PI * s) * Math.min(6, L * 0.12), x = A.x + dx * s + nx * bow, y = A.y + dy * s + ny * bow, w = Math.sin(Math.PI * s);
            ctx.globalAlpha = 0.5 * k; px(ctx, x - nx * 2, y - ny * 2, C.ink, 1, 1);
            ctx.globalAlpha = 0.85 * k; px(ctx, x - nx, y - ny, C.main); if (w > 0.4) px(ctx, x, y, C.violet);
            ctx.globalAlpha = k; if (w > 0.25) px(ctx, x + nx, y + ny, '#ffffff');
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'endFlash' && m.who?.pos) {
          const c = W2S(m.who.pos.x, m.who.pos.y, 3);
          ctx.globalAlpha = (m.dim ? 0.5 : 1) * (1 - u); ellipse(ctx, c.x, c.y, 2 + u * 7, m.dim ? C.silver : '#ffffff', { n: 20, squash: 1 }); ellipse(ctx, c.x, c.y, 1 + u * 5, C.glow, { n: 16, squash: 1, dash: 4 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'seam' && m.at) {
          // a short spatial seam: a tall thin pale slit that opens and closes
          const b = W2S(m.at.x, m.at.y, 0), h = Math.round(7 * PPF * Math.sin(Math.PI * u) * 0.12) + 2;
          ctx.globalAlpha = 0.9 * (1 - u * 0.5); px(ctx, b.x, b.y - h * 4, '#ffffff', 1, h * 4); px(ctx, b.x - 1, b.y - h * 3, C.glow, 1, h * 2); px(ctx, b.x + 1, b.y - h * 3, C.violet, 1, h * 2); ctx.globalAlpha = 1;
        } else if (m.kind === 'dissolve' && m.at) {
          // a clone dissipating: pale slivers rising from where it stood
          ctx.globalAlpha = 1 - u;
          for (let i = 0; i < 7; i++) { const c = W2S(m.at.x + ((i * 37) % 7 - 3) * 0.25, m.at.y, 1 + i * 0.8 + u * 3); px(ctx, c.x, c.y, i % 2 ? C.glow : C.pale, 1, 2); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'slashMark' && m.at) {
          // a silver-white contact cut across a body
          const c = W2S(m.at.x, m.at.y, 3), k = smooth(age / 0.05);
          ctx.globalAlpha = 1 - u; line(ctx, { x: c.x - 7 * k, y: c.y + 4 * k }, { x: c.x + 7 * k, y: c.y - 4 * k }, '#ffffff'); line(ctx, { x: c.x - 6 * k, y: c.y + 5 * k }, { x: c.x + 6 * k, y: c.y - 3 * k }, C.silver); ctx.globalAlpha = 1;
        } else if (m.kind === 'arc' && m.from && m.to) {
          // Spirit Shot: a thin pale arc to the rim, drawn as the ball flies, then fading
          const N = 30, k = smooth(age / Math.max(0.2, m.dur - 0.2));
          ctx.globalAlpha = 0.7 * fade;
          for (let i = 0; i < N * k; i++) {
            const s = i / N, x = m.from.x + (m.to.x - m.from.x) * s, y = m.from.y + (m.to.y - m.from.y) * s, z = m.from.z + (m.to.z - m.from.z) * s + m.peak * Math.sin(Math.PI * s), c = W2S(x, y, z);
            px(ctx, c.x, c.y, i % 3 ? C.glow : '#ffffff');
          }
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'eclipse air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; fields.clear(); },
  };
}
