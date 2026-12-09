// GENIUS presentation (request 12 §22 "VFX"): neon green, dark green, white, black, cyan accents - predictive lines,
// thin geometric grids, angular analysis fragments, target brackets, controlled scanning, a clean shield. The fx2
// 'genius' aura (a thin green line; awakened: a sharper green-white outline with fine trails), the CONTROL Zone look,
// the 'genius' cue handler (fx3 registry: a borrowed move keeps these effects), and the draw hooks: Target Pass's charge
// (thin lines converging on the ball, more and brighter by level - never rings round a dot), the narrow ribbon that
// follows the real ball (white core at a high charge), the release pulse and the knockback fragments; Lockdown Target's
// thin connection to the holder with short predictive lines from his motion, a flash at each hit (the wheel itself is
// the shared challenge prompt, fx/v4); Slow IQ's thin floor path through the man, small chevrons, the white-green floor
// mark and the dribble-restored ticks; Screen's hexagon (the same polygon the sim tests: a thin translucent fill, green
// edges, a bright contact edge and a short local wave); Disable's court grid (aligned to the court, subtle darkening,
// moving points), corner-bracket locks over the affected opponents; Decline's predicted lines, the chosen one white-
// green, the cut streak and the recovery flash; CONTROL's bracket highlight on a pump-faker. Pixel art only: no faces,
// figures, eyes or logos. Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, SCREEN } from './config.js';
import { hexCorners } from './index.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('genius.spark', 'spark', { colors: [C.white, C.main, C.cyan], speed: [2, 6] });
  defineMat('genius.dust', 'dust', { colors: ['#6c7a70', '#4a5a50'] });
  defineV('genius.flash', { kind: 'flare', colors: [C.white, C.main], core: '#ffffff', life: [0.05, 0.08], size: [0.12, 0.18], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('genius.ring', { kind: 'shock', colors: [C.white, C.main], core: '#ffffff', life: [0.18, 0.26], size: [0.5, 0.7], sizeCurve: 'easeOutCubic', w: 0.025, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('genius.gapRing', { kind: 'fring', gaps: 6, colors: [C.main, C.dark], core: C.cyan, life: [0.3, 0.4], size: [0.8, 1], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('genius.mote', { kind: 'spark', colors: [C.main, C.cyan, C.white], life: [0.25, 0.45], size: [0.012, 0.02], speed: [0.3, 0.8], up: [0.2, 0.8], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  // angular analysis fragments: small flat slivers, a dark green edge
  defineV('genius.frag', { kind: 'shard', colors: [C.white, C.main, C.cyan], edge: C.dark, life: [0.2, 0.34], size: [0.025, 0.05], aspect: [0.2, 0.4], speed: [3, 7], up: [0.4, 2], spin: [5, 10], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('genius.streak', { kind: 'streak', colors: [C.white, C.main, C.mid], life: [0.08, 0.13], len: [0.5, 1], speed: [10, 16], dir: 'back', spread: 0.1, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the charge: the ball gathered at the chest, the body set more forcefully as the charge grows (visual only)
  definePose('genius.charge', { in: 0.06, out: 0.1, dur: 1.6, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 1.0);
    P.crouch = 0.08 + 0.14 * k; P.twist = -0.15 - 0.2 * k;
    H(P, h, 0.35, h * 0.05, 0.4 + 0.1 * k, 1, 1);
  } });
  // the throw: the arm drives through (Target Pass release, Decline's take)
  definePose('genius.throw', { in: 0.02, out: 0.12, dur: 0.22, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.06);
    P.twist = -0.35 + 0.7 * k;
    H(P, h, 0.4 + 0.5 * k, h * 0.1, 0.5, 1, 1);
  } });
  // the shield stance: feet wide, arms set in front (Screen)
  definePose('genius.brace', { in: 0.05, out: 0.12, dur: 2.8, at(p, u, t, o, P) {
    P.crouch = 0.16;
    H(P, 1, 0.45, 0.25, 0.4, 1, 1); H(P, -1, 0.45, -0.25, 0.4, 1, 1);
  } });
}

const IMPACTS = {
  release: [{ v: 'genius.flash', n: 1, z: 3 }, { v: 'genius.streak', n: 4, dir: 'with' }],
  pulse: [{ v: 'genius.flash', n: 1, z: 3 }, { v: 'genius.ring', scale: 0.7 }, { v: 'genius.frag', n: 5, z: 3 }, { shake: 0.25 }],
  knock: [{ v: 'genius.flash', n: 1, z: CHEST }, { v: 'genius.frag', n: 6, z: CHEST }, { v: 'genius.ring', scale: 0.4 }],
  hit: [{ v: 'genius.flash', n: 1, z: 6.8 }, { v: 'genius.mote', n: 4, z: 6.5 }],
  floor: [{ v: 'genius.ring', scale: 0.45 }, { v: 'genius.frag', n: 4, z: 0.5 }, { v: 'genius.dust', n: 2 }],
  stun: [{ v: 'genius.flash', n: 1, z: CHEST }, { v: 'genius.frag', n: 4, z: CHEST }],
  restore: [{ v: 'genius.mote', n: 6, z: 2 }],
  contact: [{ v: 'genius.flash', n: 1, z: 2.2 }, { v: 'genius.frag', n: 7, z: 2 }, { v: 'genius.ring', scale: 0.5 }, { shake: 0.3 }],
  take: [{ v: 'genius.flash', n: 1, z: 3 }, { v: 'genius.ring', scale: 0.6 }, { v: 'genius.frag', n: 5, z: 3 }],
  burst: [{ v: 'genius.streak', n: 5, dir: 'with' }, { v: 'genius.dust', n: 2 }],
  refused: [{ v: 'genius.gapRing', scale: 0.35 }],
  awaken: [{ v: 'genius.gapRing', scale: 1.3 }, { v: 'genius.flash', n: 1, z: CHEST }, { v: 'genius.frag', n: 8, z: 2 }, { shake: 0.4 }],
};
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'genius.awake' : 'genius.base', blend: 3, restrain: awake ? 1.2 : 1.7, style: ID, palette: C, awakened: awake,
    clocks: { fast: 5, med: 1.2, slow: 0.15, slowDepth: 0.1, expand: 0.03 },
    base: {
      outline: awake ? { cols: [C.white, C.main, C.mid], thick: [0.2, 0.4], pulse: 0.5, protrude: [1, 1.4], alpha: [0.45, 0.8], add: true }
        : { cols: [C.dark, C.mid, C.main], thick: [0.2, 0.35], pulse: 0.4, protrude: [1, 1.3], alpha: [0.25, 0.5], add: false },
      light: { col: C.main, r: [0.7, 1.0 * k], k: [0.03, 0.1] },
    },
    // (q14) aura family GEOMETRIC: THE SOLVED SPACE. A few small hexagons in a flat orbit that turn in exact steps
    // (never smooth), joined by a thin lattice; when he holds still they converge to a tight ring (the answer). Edges
    // only, no fill, no motes. The trail is angular segments: his path decimated into exact straight pieces.
    family: { type: 'geometric', n: awake ? [3, 6] : [2, 4], sides: 6, size: [0.22, 0.3], r: [0.75, awake ? 1.1 : 0.9], h: [0.4, 1.6], rings: awake ? 2 : 1, spin: 0.5, step: 6, selfSpin: 0, layout: 'orbit', converge: 0.6, lattice: true, fill: 0, cols: [C.white, C.main, C.dark], front: 0.5 },
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.55, ability: 0.9, awakened: 0.35 },
    comps: [],
    trail: { style: 'segments', joint: 'body', cols: awake ? [C.white, C.cyan, C.main] : [C.main, C.mid, C.dark], core: awake ? '#ffffff' : C.main, width: 0.06, life: 0.18, minSpeed: 7, maxSpeed: 16, k: [0.12, 0.7] },
    react: { footPlant: [] },
    impacts: IMPACTS,
  };
}
function zoneProfile() {
  return {
    id: 'genius.zone', blend: 4, restrain: 1.4, zone: true, clocks: { fast: 5, med: 1, slow: 0.1, slowDepth: 0.12 },
    comps: [
      { type: 'emit', def: 'genius.mote', rate: [0.6, 2], at: 'ring', r: 1, z: [0.3, 2.5], clock: 'fast' },
      { type: 'ring', period: 1.8, n: 1, r0: 0.6, r1: [1.0, 1.2], w: 0.02, col: C.main, alpha: [0.2, 0.35] },
    ],
    trail: { style: 'thread', joint: 'body', cols: [C.white, C.main, C.cyan], core: '#ffffff', width: 0.07, life: 0.14, minSpeed: 6, maxSpeed: 16, k: [0.2, 0.8] },
    impacts: { on: [{ v: 'genius.gapRing', scale: 1 }, { v: 'genius.mote', n: 8, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT, { impactFrames: false }); } catch (e) { layer.report?.(e, 'genius ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility, E = layer.engine;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && p.pos && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, nm, at, who) => { const acts = IMPACTS[nm]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || [C.white, C.main], rim: C.ink }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : p && typeof p.x === 'number' ? { x: p.x, y: p.y } : null);
  const ghost = (p, o = {}) => { try { fx.afterimage?.(p, o.col || C.main, { life: o.life ?? 0.25, alpha: o.alpha ?? 0.3 }); } catch { /* (no snapshot) */ } };
  const ballOf = () => { try { return E.gameBalls?.()[0] || anime.world?.balls?.find((b) => !b.test) || null; } catch { return null; } };

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 90) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);
  let grid = null;                        // Disable's court grid: { who, t0, until, off }
  const locks = new Map();                // Lockdown Target: Genius -> { q, t0, hits, flash, done }

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'genius', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('genius.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    const t = now();
    // the pass ribbon follows the real ball while it flies
    for (const m of marks) {
      if (m.kind !== 'ribbon' || m.done) continue;
      const b = ballOf();
      if (!b || b.heldBy || t - m.t0 > 2.4) { m.done = t; m.t0 = t; m.dur = 0.3; continue; }
      const l = m.pts[m.pts.length - 1];
      if (!l || Math.hypot(l.x - b.x, l.y - b.y) > 0.3) m.pts.push({ x: b.x, y: b.y, z: b.z || 0, t });
      if (m.pts.length > 50) m.pts.shift();
    }
    if (grid && t > grid.until + 1.2) grid = null;
    for (const [p, Lk] of locks) if (Lk.done && t - Lk.done > 0.5) locks.delete(p);
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'genius fx sync'); } });

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'genius')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage, q = e.victim;
    switch (e.type) {
      case 'genius:target':
        if (s === 'charge') { name(p, 'TARGET PASS'); pose(p, 'genius.charge', 1.6, {}); drop((m) => m.kind === 'charge' && m.who === p); mark({ kind: 'charge', who: p, level: 0, dur: 1.8 }); sfx('genius.scan', p, { v: 0.5 }); }
        else if (s === 'level') { const m = find((x) => x.kind === 'charge' && x.who === p); if (m) m.level = e.level; sfx('genius.charge', p, { v: 0.4 + 0.2 * e.level }); }
        else if (s === 'aim') { if (q) sfx('genius.lock', p, { v: 0.4 }); }
        else if (s === 'release') {
          drop((m) => m.kind === 'charge' && m.who === p);
          pose(p, 'genius.throw', 0.22, {});
          play(cx, e.k >= 0.66 ? 'pulse' : 'release', { ...pt(p), dir: dirOf(e.dir) }, p);
          mark({ kind: 'ribbon', who: p, pts: [], k: e.k, dur: 2.6 });
          sfx('genius.release', p, { v: 0.6 + 0.4 * e.k });
        } else if (s === 'knock') { play(cx, 'knock', pt(q), q); sfx('genius.knock', q, { v: 0.9 }); }
        else if (s === 'miss') { drop((m) => m.kind === 'charge' && m.who === p); sfx('genius.fizzle', p, { v: 0.4 }); }
        else if (s === 'refused') { if (q) play(cx, 'refused', pt(q), q); }
        break;
      case 'genius:lock':
        if (s === 'set') { name(p, 'LOCKDOWN TARGET'); locks.set(p, { q, t0: now(), hits: 0, flash: -9, done: 0 }); sfx('genius.lock', p, { v: 0.8 }); }
        else if (s === 'wheel') { sfx('genius.tick', p, { v: 0.4 }); }
        else if (s === 'hit') { const Lk = locks.get(p); if (Lk) { Lk.hits = e.n; Lk.flash = now(); } play(cx, 'hit', pt(q), q); sfx('genius.hit', p, { v: 0.8 }); }
        else if (s === 'grab') { play(cx, 'take', pt(p), p); sfx('genius.grab', p, { v: 1 }); }
        else if (s === 'fail') { const Lk = locks.get(p); if (Lk) Lk.failed = now(); sfx('genius.fail', p, { v: 0.7 }); }
        else if (s === 'end') { const Lk = locks.get(p); if (Lk) Lk.done = now(); }
        break;
      case 'genius:iq':
        if (s === 'read') { name(p, 'SLOW IQ'); mark({ kind: 'iqPath', from: e.at, dir: e.dir, to: e.to, dur: 1.4 }); sfx('genius.scan', p, { v: 0.5 }); }
        else if (s === 'tunnel') { ghost(p, { life: 0.25 }); sfx('genius.skip', p, { v: 0.8 }); }
        else if (s === 'stun') { play(cx, 'stun', pt(q), q); play(cx, 'floor', { x: q.pos.x, y: q.pos.y, z: 0, dir: 0 }, q); mark({ kind: 'floorMark', at: at0(q), dur: 0.6 }); sfx('genius.stun', q, { v: 0.8 }); }
        else if (s === 'catch') { play(cx, 'restore', pt(p), p); mark({ kind: 'restore', who: p, n: e.n || 3, dur: 0.7 }); sfx('genius.restore', p, { v: 0.8 }); }
        else if (s === 'miss' || s === 'refused') { sfx('genius.fizzle', p, { v: 0.4 }); }
        break;
      case 'genius:screen':
        if (s === 'raise') { name(p, 'SCREEN'); pose(p, 'genius.brace', (e.dur || 2.7) + 0.1, {}); drop((m) => m.kind === 'shield' && m.who === p); mark({ kind: 'shield', who: p, c: e.at, r: e.r || SCREEN.r, rot: e.rot || 0, dur: (e.dur || 2.7) + 0.4, hits: [] }); sfx('genius.shield', p, { v: 0.8 }); }
        else if (s === 'contact') { const m = find((x) => x.kind === 'shield' && x.who === p); if (m) m.hits.push({ at: e.at, dir: e.dir, t: now() }); play(cx, 'contact', { x: e.at.x, y: e.at.y, z: 2, dir: dirOf(e.dir) }, p); sfx('genius.contact', p, { v: 1 }); }
        else if (s === 'drop') { const m = find((x) => x.kind === 'shield' && x.who === p); if (m) { m.dropT = now(); m.dur = now() - m.t0 + 0.3; } sfx('genius.drop', p, { v: 0.6 }); }
        else if (s === 'refused') { if (q) play(cx, 'refused', pt(q), q); }
        break;
      case 'genius:disable':
        if (s === 'cast') { name(p, 'DISABLE', [C.white, C.main]); sfx('genius.grid', p, { v: 1 }); }
        else if (s === 'on') { grid = { who: p, t0: now(), until: e.until ?? now() + 15, off: null }; }
        else if (s === 'lock') { if (q) { mark({ kind: 'lockMark', who: q, dur: 0.8 }); play(cx, 'hit', pt(q), q); } sfx('genius.lock', q || p, { v: 0.6 }); }
        else if (s === 'off') { if (grid && grid.who === p) { grid.off = now(); grid.until = Math.min(grid.until, now()); } sfx('genius.off', p, { v: 0.7 }); }
        break;
      case 'genius:decline':
        if (s === 'read') { name(p, 'DECLINE', [C.white, C.main]); mark({ kind: 'predict', from: e.to, options: e.options || [], chosen: null, dur: 1.6 }); sfx('genius.read', p, { v: 0.9 }); }
        else if (s === 'throw') { const m = find((x) => x.kind === 'predict' && !x.chosen); if (m) { m.chosen = e.to; m.tc = now(); } }
        else if (s === 'cut') { ghost(p, { col: C.mid, life: 0.3, alpha: 0.4 }); mark({ kind: 'cutStreak', from: e.at, who: p, dur: 0.45 }); play(cx, 'burst', { ...pt(p), dir: dirOf({ x: e.to.x - e.at.x, y: e.to.y - e.at.y }) }, p); sfx('genius.dash', p, { v: 0.9 }); }
        else if (s === 'take') { pose(p, 'genius.throw', 0.2, {}); play(cx, 'take', pt(p), p); mark({ kind: 'pullLine', from: e.from, who: p, dur: 0.3 }); sfx('genius.pull', p, { v: 1 }); }
        else if (s === 'past') { ghost(p, { col: C.main, life: 0.3, alpha: 0.4 }); play(cx, 'burst', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('genius.dash', p, { v: 0.8 }); }
        else if (s === 'miss') { drop((m) => m.kind === 'predict'); sfx('genius.fizzle', p, { v: 0.4 }); }
        break;
      case 'genius:control':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); name(p, 'CONTROL', [C.white, C.main]); sfx('genius.zone', p, { v: 0.8 }); }
        else if (s === 'fake' && q && (p === anime.player || !anime.player || E.sameTeam?.(p, anime.player))) { mark({ kind: 'fakeMark', who: q, dur: 0.7 }); sfx('genius.lock', q, { v: 0.4 }); }
        else if (s === 'fakeSteal' || s === 'pick') { play(cx, 'take', pt(p), p); sfx('genius.grab', p, { v: 0.9 }); }
        break;
      case 'genius:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('genius.')) sfx('genius.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('genius:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const line = (ctx, a, b, col, w = 1, dash = 0) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) { if (dash && (i % dash) >= dash / 2) continue; ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w); }
  };
  // four corner brackets round c (screen px), half-size h; nothing in the middle
  const brackets = (ctx, c, h, col, L = 3) => {
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = c.x + sx * h, y = c.y + sy * h;
      line(ctx, { x, y }, { x: x - sx * L, y }, col); line(ctx, { x, y }, { x, y: y - sy * L }, col);
    }
  };
  // a chevron (a small angle mark, not an icon) at c pointing along ang
  const chevron = (ctx, c, ang, col, s = 3) => {
    const ux = Math.cos(ang), uy = Math.sin(ang) * 0.6, nx = -uy, ny = ux;
    line(ctx, { x: c.x - ux * s + nx * s, y: c.y - uy * s + ny * s }, c, col); line(ctx, { x: c.x - ux * s - nx * s, y: c.y - uy * s - ny * s }, c, col);
  };
  // a filled convex polygon (screen px) in scanlines, every other row lighter: a translucent fill the court shows through
  function fillPoly(ctx, S, cols, alpha) {
    const y0 = Math.min(...S.map((v) => v.y)), y1 = Math.max(...S.map((v) => v.y)), n = S.length;
    for (let y = y0; y <= y1; y++) {
      let xa = Infinity, xb = -Infinity;
      for (let i = 0; i < n; i++) {
        const P = S[i], Q = S[(i + 1) % n];
        if (y < Math.min(P.y, Q.y) || y > Math.max(P.y, Q.y) || P.y === Q.y) continue;
        const x = P.x + ((y - P.y) * (Q.x - P.x)) / (Q.y - P.y);
        if (x < xa) xa = x; if (x > xb) xb = x;
      }
      if (xb < xa) continue;
      ctx.globalAlpha = alpha * (y & 1 ? 0.6 : 1);
      px(ctx, xa, y, (y >> 1) & 1 ? cols[0] : cols[1], Math.max(1, Math.round(xb - xa)), 1);
    }
  }

  // ------------------------------------------------------------ ground
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      // Disable: a thin neon grid aligned to the court, a subtle darkening, points running its lines
      if (grid) {
        const age = t - grid.t0, fin = grid.off != null ? 1 - smooth((t - grid.off) / 1.0) : 1, k = smooth(age / 0.5) * fin;
        if (k > 0.01) {
          const lo = E.clampToBounds(-1e6, -1e6, 0), hi = E.clampToBounds(1e6, 1e6, 0), G = 4;
          const A = W2S(lo.x, lo.y), B = W2S(hi.x, hi.y);
          ctx.globalAlpha = 0.24 * k; px(ctx, A.x, A.y, C.ink, B.x - A.x, B.y - A.y);
          // (every fourth line a brighter major line; the unfolding front a white edge while it runs)
          const reveal = smooth(age / 0.6), major = (v) => Math.round(v / G) % 4 === 0;
          for (let x = Math.ceil(lo.x / G) * G; x <= hi.x; x += G) { const a = W2S(x, lo.y), b = W2S(x, lo.y + (hi.y - lo.y) * reveal); ctx.globalAlpha = (major(x) ? 0.7 : 0.42) * k; line(ctx, a, b, major(x) ? C.main : C.mid); }
          for (let y = Math.ceil(lo.y / G) * G; y <= hi.y; y += G) { const a = W2S(lo.x, y), b = W2S(lo.x + (hi.x - lo.x) * reveal, y); ctx.globalAlpha = (major(y) ? 0.7 : 0.42) * k; line(ctx, a, b, major(y) ? C.main : C.mid); }
          if (reveal < 0.99) { const fy = W2S(lo.x, lo.y + (hi.y - lo.y) * reveal), fx2 = W2S(lo.x + (hi.x - lo.x) * reveal, lo.y); ctx.globalAlpha = 0.85 * k; line(ctx, { x: A.x, y: fy.y }, { x: B.x, y: fy.y }, C.white); line(ctx, { x: fx2.x, y: A.y }, { x: fx2.x, y: B.y }, C.white); }
          ctx.globalAlpha = 0.9 * k;
          for (let j = 0; j < 14; j++) {
            const along = ((age * (0.12 + (j % 3) * 0.05) + j * 0.137) % 1), row = (j * 7) % Math.max(1, Math.floor((hi.y - lo.y) / G));
            const P = j % 2 ? W2S(lo.x + (hi.x - lo.x) * along, Math.ceil(lo.y / G) * G + row * G) : W2S(Math.ceil(lo.x / G) * G + ((j * 5) % Math.max(1, Math.floor((hi.x - lo.x) / G))) * G, lo.y + (hi.y - lo.y) * along);
            px(ctx, P.x - 1, P.y, j % 4 ? C.main : C.cyan, 3, 1);
          }
          ctx.globalAlpha = 1;
        }
      }
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'iqPath' && m.from && m.dir) {
          // Slow IQ: the thin floor path the ball takes through the man, chevrons running along it
          const L = 14, a = W2S(m.from.x, m.from.y), b = W2S(m.from.x + m.dir.x * L, m.from.y + m.dir.y * L), k = smooth(age / 0.15);
          const e2 = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
          ctx.globalAlpha = 0.5 * fade; line(ctx, a, e2, C.dark, 3); ctx.globalAlpha = 0.95 * fade; line(ctx, a, e2, C.main, 1, 6);
          const ang = Math.atan2(m.dir.y, m.dir.x);
          for (let i = 0; i < 3; i++) { const s = ((age * 1.6 + i / 3) % 1) * k, c = { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s }; ctx.globalAlpha = fade * Math.sin(Math.PI * s); chevron(ctx, c, ang, C.white); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'floorMark' && m.at) {
          // a white-green floor mark: a short cross of lines that opens and fades
          const c = W2S(m.at.x, m.at.y), r = 2 + u * 9;
          ctx.globalAlpha = 1 - u; line(ctx, { x: c.x - r, y: c.y }, { x: c.x + r, y: c.y }, C.white); line(ctx, { x: c.x, y: c.y - r * 0.55 }, { x: c.x, y: c.y + r * 0.55 }, C.main);
          brackets(ctx, c, 3 + u * 6, C.main, 2); ctx.globalAlpha = 1;
        } else if (m.kind === 'shield' && m.c) {
          // Screen: the hexagon (the sim's own polygon), a thin translucent fill, green edges; a contact lights its edge
          const S = hexCorners(m.c, m.r, m.rot).map((v) => W2S(v.x, v.y)), k = smooth(age / 0.15) * (m.dropT != null ? 1 - smooth((t - m.dropT) / 0.3) : 1);
          if (k <= 0.01) continue;
          fillPoly(ctx, S, [C.dark, C.mid], 0.16 * k);
          for (let i = 0; i < 6; i++) { ctx.globalAlpha = 0.45 * k; line(ctx, S[i], S[(i + 1) % 6], C.dark, 3); ctx.globalAlpha = 0.95 * k; line(ctx, S[i], S[(i + 1) % 6], C.main); }
          // the inner structure: three thin lines corner to corner, a faint refraction shimmer
          for (let i = 0; i < 3; i++) { ctx.globalAlpha = (0.18 + 0.1 * Math.sin(age * 5 + i)) * k; line(ctx, S[i], S[i + 3], C.cyan, 1, 4); }
          for (const h of m.hits) {
            const a2 = t - h.t; if (a2 > 0.5) continue;
            const c = W2S(h.at.x, h.at.y), e3 = 1 - a2 / 0.5;
            ctx.globalAlpha = e3 * k; for (let i = 0; i < 6; i++) { const A = S[i], B = S[(i + 1) % 6], mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }; if (Math.hypot(mid.x - c.x, mid.y - c.y) < m.r * PPF * 0.75) line(ctx, A, B, '#ffffff', 2); }
            const rr = (1 - e3) * 10 + 2; ctx.globalAlpha = e3 * 0.8 * k; line(ctx, { x: c.x - rr, y: c.y }, { x: c.x + rr, y: c.y }, C.white); line(ctx, { x: c.x, y: c.y - rr * 0.6 }, { x: c.x, y: c.y + rr * 0.6 }, C.white);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'predict' && m.from) {
          // Decline: thin predicted lines to each option; when the throw goes, the wrong ones fade, the chosen one goes white-green
          const a = W2S(m.from.x, m.from.y), k = smooth(age / 0.2), cut = m.tc != null ? smooth((t - m.tc) / 0.12) : 0;
          for (const o of m.options) {
            const b = W2S(o.x, o.y), e2 = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
            const chosen = m.chosen && Math.hypot(o.x - m.chosen.x, o.y - m.chosen.y) < 1;
            ctx.globalAlpha = (chosen ? 0.95 : 0.7 * (1 - cut)) * fade;
            line(ctx, a, e2, chosen && cut > 0 ? C.white : C.main, 1, chosen && cut > 0 ? 0 : 4);
          }
          if (m.chosen && cut > 0 && !m.options.some((o) => Math.hypot(o.x - m.chosen.x, o.y - m.chosen.y) < 1)) { ctx.globalAlpha = 0.95 * fade; line(ctx, a, W2S(m.chosen.x, m.chosen.y), C.white); }
          ctx.globalAlpha = 1;
        }
      }
      // Lockdown Target: the connection on the floor, the holder's predicted motion
      for (const [p, Lk] of locks) {
        const q = Lk.q;
        if (!p.pos || !q?.pos || !seen(p) || !seen(q)) continue;
        const fin = Lk.failed != null ? 1 - smooth((t - Lk.failed) / 0.15) : Lk.done ? 1 - smooth((t - Lk.done) / 0.3) : 1;
        if (fin <= 0.01) continue;
        const a = W2S(p.pos.x, p.pos.y), b = W2S(q.pos.x, q.pos.y), fl = clamp(1 - (t - Lk.flash) / 0.25, 0, 1);
        ctx.globalAlpha = (0.55 + 0.4 * fl) * fin; line(ctx, a, b, fl > 0 ? C.white : C.main, 1, fl > 0 ? 0 : 3);
        const sp = Math.hypot(q.vel?.x || 0, q.vel?.y || 0);
        if (sp > 1.5) for (let i = 1; i <= 3; i++) { const P = W2S(q.pos.x + q.vel.x * 0.12 * i, q.pos.y + q.vel.y * 0.12 * i); ctx.globalAlpha = (0.7 - i * 0.18) * fin; px(ctx, P.x - 1, P.y, C.cyan, 3, 1); }
        ctx.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'genius ground'); }
  });

  // ------------------------------------------------------------ air
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'charge' && m.who?.pos) {
          // Target Pass charge: thin lines converging on the ball at the chest - more of them and brighter by level
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 3.1), n = 3 + m.level * 2;
          for (let i = 0; i < n; i++) {
            const ang = (i / n) * TAU + age * 0.8, ph = (age * (1.2 + m.level * 0.6) + i * 0.27) % 1, r0 = 10 - ph * 7, r1 = r0 - 2 - m.level;
            ctx.globalAlpha = (0.4 + m.level * 0.18) * Math.sin(Math.PI * ph);
            line(ctx, { x: c.x + Math.cos(ang) * r0, y: c.y + Math.sin(ang) * r0 * 0.7 }, { x: c.x + Math.cos(ang) * Math.max(1, r1), y: c.y + Math.sin(ang) * Math.max(1, r1) * 0.7 }, m.level >= 2 ? C.white : C.main);
          }
          if (m.level >= 3) { ctx.globalAlpha = 0.6 + 0.3 * Math.sin(age * 30); px(ctx, c.x - 1, c.y, '#ffffff', 3, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'ribbon' && m.pts.length > 1) {
          // the pass ribbon behind the real ball: narrow (never hiding it), a white core from a high charge
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? 1 - smooth((t - m.done) / 0.3) : 1) * clamp(1 - (t - b.t) / 0.35, 0, 1);
            if (k < 0.03) continue;
            const A = W2S(a.x, a.y, a.z), B = W2S(b.x, b.y, b.z);
            ctx.globalAlpha = 0.5 * k; line(ctx, A, B, C.dark, m.k >= 0.66 ? 3 : 2);
            ctx.globalAlpha = 0.95 * k; line(ctx, A, B, m.k >= 0.66 ? '#ffffff' : C.main, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'restore' && m.who?.pos) {
          // the dribbles back: small ticks rising over him, one per charge
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 7 + u * 1.2);
          ctx.globalAlpha = 1 - u;
          for (let i = 0; i < m.n; i++) px(ctx, c.x - (m.n - 1) * 2 + i * 4, c.y - (i === Math.floor(m.n / 2) ? 1 : 0), i % 2 ? C.white : C.main, 2, 2);
          ctx.globalAlpha = 1;
        } else if ((m.kind === 'lockMark' || m.kind === 'fakeMark') && m.who?.pos && seen(m.who)) {
          // a small green geometric lock over a disabled opponent / a highlighted pump-faker: corner brackets closing
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 3), h = 9 - smooth(age / 0.2) * 3;
          ctx.globalAlpha = (m.kind === 'fakeMark' ? 0.9 : 0.8) * fade; brackets(ctx, c, h, m.kind === 'fakeMark' ? C.cyan : C.main, 3); ctx.globalAlpha = 1;
        } else if (m.kind === 'cutStreak' && m.from && m.who?.pos) {
          const A = W2S(m.from.x, m.from.y, 1.6), B = W2S(m.who.pos.x, m.who.pos.y, 1.6);
          ctx.globalAlpha = 0.5 * (1 - u); line(ctx, A, B, C.dark, 3); ctx.globalAlpha = (1 - u); line(ctx, A, B, C.white, 1); ctx.globalAlpha = 1;
        } else if (m.kind === 'pullLine' && m.from && m.who?.pos) {
          const A = W2S(m.from.x, m.from.y, 3), B = W2S(m.who.pos.x, m.who.pos.y, 3.2);
          ctx.globalAlpha = 1 - u; line(ctx, A, B, C.main, 1, 3); ctx.globalAlpha = 1;
        }
      }
      // the Disable lock stays over every disabled opponent (small brackets, steady) while the grid lasts
      if (grid && grid.off == null) {
        for (const q of anime.world.athletes) {
          if (!q.pos || !seen(q) || !(layer.status.list?.(q) || []).some((s) => s.id === 'genius.disable.lock')) continue;
          const c = W2S(q.pos.x, q.pos.y, (q.z || 0) + 7.2);
          ctx.globalAlpha = 0.75; brackets(ctx, c, 3, C.main, 2); px(ctx, c.x - 2, c.y, C.main, 5, 1);
        }
        ctx.globalAlpha = 1;
      }
      // Lockdown Target: a small bracket over the holder, a flash at each hit
      for (const [p, Lk] of locks) {
        const q = Lk.q;
        if (!q?.pos || !seen(q) || Lk.done) continue;
        const c = W2S(q.pos.x, q.pos.y, (q.z || 0) + 3), fl = clamp(1 - (t - Lk.flash) / 0.25, 0, 1);
        ctx.globalAlpha = 0.7 + 0.3 * fl; brackets(ctx, c, 8 + fl * 3, fl > 0 ? '#ffffff' : C.main, 3); ctx.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'genius air'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; grid = null; locks.clear(); },
  };
}
