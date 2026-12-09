// JUDGEMENT presentation (request 12 §18 "VFX"): formal, heavy, gold on dark - judicial geometry, gavel impacts,
// precise vertical energy and thin lightning. The fx2 'judgement' aura (a thin gold line, amber motes; awakened: a
// brighter gold outline), the JUSTICE Zone look, the 'judgement' cue handler (fx3 registry: a borrowed move keeps these
// effects), the gavel prop on the real hand (a plain pixel block on a handle: play.forms carries it, this file draws
// it and swings it), and the draw hooks: the dribble's amber-white floor flash and angular fragments, the drive's
// alternating amber ribbons and the real player's afterimages, the swap's thin gold brackets closing on the target, the
// strike's dark-gold spatial streak and the narrow gold ball line, the slam's fracture from the contact point with
// debris, thunder's converging bolts and the pressure ring, the trial's gold boundaries round the two parties and the
// courtroom panel (the actual choices and the live tally, for everyone), the verdict, and Justice's range ring. The
// court's darkening during the trial is the sim's observer effect (visibility 'dark', drawn by fx/v4). Pixel art only:
// no faces, eyes, figures or logos. Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { pixelText } from '../../../render/pixelfont.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, SLAM, ZONE, GUILTY } from './config.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';
import { drawGavel } from './gavel.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const hash = (n) => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return (x >>> 8) / 16777216; };

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('judgement.spark', 'spark', { colors: [C.white, C.gold, C.amber], speed: [2, 6] });
  defineMat('judgement.dust', 'dust', { colors: ['#8a7a64', '#5c4e3c'] });
  defineV('judgement.flash', { kind: 'flare', colors: [C.white, C.gold], core: '#ffffff', life: [0.05, 0.08], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('judgement.ring', { kind: 'shock', colors: [C.gold, C.main], core: C.white, life: [0.2, 0.28], size: [0.7, 0.9], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('judgement.darkRing', { kind: 'fring', gaps: 10, colors: [C.brown, C.ink], core: C.main, life: [0.35, 0.45], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('judgement.mote', { kind: 'spark', colors: [C.gold, C.amber, C.main], life: [0.25, 0.45], size: [0.012, 0.024], speed: [0.3, 0.8], up: [0.3, 1], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('judgement.chip', { kind: 'shard', colors: [C.white, C.gold, C.amber], edge: C.white, life: [0.18, 0.32], size: [0.03, 0.05], aspect: [0.3, 0.5], speed: [3, 7], up: [0.5, 2.5], spin: [5, 9], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('judgement.debris', { kind: 'shard', colors: ['#6e5a44', C.brown, C.main], edge: C.amber, life: [0.4, 0.7], size: [0.05, 0.09], aspect: [0.4, 0.7], speed: [4, 9], up: [3, 7], spin: [3, 7], drag: 1.2, grav: 30, alpha: 'fadeOut', layer: 'air' });
  defineV('judgement.streak', { kind: 'streak', colors: [C.white, C.gold, C.brown], life: [0.08, 0.14], len: [0.6, 1.2], speed: [10, 16], dir: 'back', spread: 0.15, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });

  // the slam / thunder pose on the real body: the gavel hand up high, then down (visual only)
  definePose('judgement.raise', { in: 0.06, out: 0.12, dur: 0.6, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.12);
    P.crouch = 0.08 * k; P.nod = -0.08 * k;
    H(P, h, 0.25, h * 0.25, 1.5 * k - 1.2 * (1 - k), 1, 1);
    H(P, -h, 0.25, -h * 0.4, -1.1, 1, 1);
  } });
  definePose('judgement.strike', { in: 0.02, out: 0.2, dur: 0.3, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.05);
    P.crouch = 0.18 * k; P.nod = 0.2 * k;
    H(P, h, 0.8, h * 0.2, 1.4 * (1 - k) - 0.6 * k, 1, 1);
  } });
}

const IMPACTS = {
  flash: [{ v: 'judgement.flash', n: 1, z: 0.4 }, { v: 'judgement.ring', scale: 0.4 }, { v: 'judgement.chip', n: 5, z: 0.4 }],
  fall: [{ v: 'judgement.flash', n: 1, z: 1.6 }, { v: 'judgement.darkRing', scale: 0.6 }, { v: 'judgement.dust', n: 6 }, { shake: 0.5 }],
  stun: [{ v: 'judgement.flash', n: 1, z: CHEST }, { v: 'judgement.chip', n: 4, z: CHEST }],
  burst: [{ v: 'judgement.streak', n: 6, dir: 'with' }, { v: 'judgement.dust', n: 4 }],
  blink: [{ v: 'judgement.ring', scale: 0.4 }, { v: 'judgement.mote', n: 5, z: 2 }],
  ball: [{ v: 'judgement.flash', n: 1, z: 8 }, { v: 'judgement.chip', n: 6, z: 8 }],
  slam: [{ v: 'judgement.flash', n: 1, z: 0.4 }, { v: 'judgement.ring', scale: 1.4 }, { v: 'judgement.darkRing', scale: 1.6 }, { v: 'judgement.debris', n: 11, z: 0.3 }, { v: 'judgement.chip', n: 18, z: 0.3 }, { v: 'judgement.dust', n: 14 }, { shake: 1.2 }],
  rim: [{ v: 'judgement.flash', n: 1, z: 10 }, { v: 'judgement.ring', scale: 1.2 }, { v: 'judgement.debris', n: 8, z: 0.3 }, { v: 'judgement.dust', n: 10 }, { shake: 1 }],
  pulse: [{ v: 'judgement.flash', n: 1, z: 6 }, { v: 'judgement.ring', scale: 2.4 }, { v: 'judgement.darkRing', scale: 2 }, { shake: 1.4 }],
  bolt: [{ v: 'judgement.flash', n: 1, z: 2 }, { v: 'judgement.chip', n: 5, z: 1 }],
  refused: [{ v: 'judgement.darkRing', scale: 0.35 }],
  verdict: [{ v: 'judgement.flash', n: 1, z: CHEST }, { v: 'judgement.ring', scale: 1 }, { v: 'judgement.chip', n: 8, z: 2 }, { shake: 0.7 }],
  awaken: [{ v: 'judgement.darkRing', scale: 1.4 }, { v: 'judgement.flash', n: 1, z: CHEST }, { v: 'judgement.chip', n: 8, z: 2 }, { shake: 0.8 }],
};
// the aura (q14): heavy and still. ELECTRIC family anchored at the CROWN - a thin gold bolt now and then from just
// over his head (judgement from above, short duty, no flicker between), and a GEOMETRIC low ring of squares at his
// feet that turn in quarter-turn SNAPS (step 4: a boundary being set, never a smooth spin). Idle almost still,
// awakened heavy. The shared thread trail is gone: a short segmented trail (a ruled line) instead.
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'judgement.awake' : 'judgement.base', blend: 3, restrain: awake ? 1.15 : 1.6, style: ID, palette: C, awakened: awake,
    clocks: { fast: 5, med: 1, slow: 0.12, slowDepth: 0.12, expand: 0.04 },
    base: {
      outline: awake ? { cols: [C.gold, C.main, C.white], thick: [0.2, 0.45], pulse: 0.3, protrude: [1, 1.4], alpha: [0.4, 0.8], add: true }
        : { cols: [C.ink, C.brown, C.main], thick: [0.2, 0.4], pulse: 0.2, protrude: [1, 1.2], alpha: [0.3, 0.5], add: false },
      light: { col: C.gold, r: [0.8, 1.1 * k], k: [0.04, 0.12] },
    },
    family: [
      { type: 'electric', n: awake ? [1, 2] : [0, 1], regen: [0.08, 0.14], segs: 7, jag: 0.35, branches: [0, 1], branchLen: 0.3, r: 0.9, anchors: 'crown', reach: 1.0, duty: awake ? 0.35 : 0.2, crawl: 0, w: [1, 2], pressure: 0.6, bend: 0.1, cols: ['#fff6e0', C.gold, C.brown], front: 0.6 },
      { type: 'geometric', n: awake ? [4, 4] : [2, 4], sides: 4, size: [0.16, 0.24], r: [1.0, 1.2], h: [0.02, 0.06], rings: 1, spin: 0.25, step: 4, selfSpin: 0, layout: 'orbit', converge: 0.5, lattice: true, fill: 0.2, cols: ['#fff6e0', C.gold, C.brown], front: 0.5 },
    ],
    states: { idle: 0.25, walk: 0.35, sprint: 0.7, dribble: 0.5, awakened: 0.3, ability: 0.35 },
    comps: [{ type: 'emit', def: 'judgement.mote', rate: [0.3, 1.5 * k], at: 'ring', r: 0.7, z: [0.2, 2.2], clock: 'fast' }],
    trail: { style: 'segments', joint: 'body', cols: awake ? [C.gold, C.white, C.amber] : [C.main, C.brown, C.ink], core: awake ? C.white : C.gold, width: 0.1, life: 0.18, minSpeed: 7, maxSpeed: 16, k: [0.15, 0.8] },
    react: { footPlant: [{ v: 'judgement.ring', scale: 0.22 }] },
    impacts: IMPACTS,
  };
}
function zoneProfile() {
  return {
    id: 'judgement.zone', blend: 4, restrain: 1.4, zone: true, clocks: { fast: 5, med: 1, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'judgement.mote', rate: [0.8, 2.5], at: 'ring', r: 1, z: [0.1, 1.4], clock: 'fast' },
      { type: 'ring', period: 1.8, n: 1, r0: 0.6, r1: [1.0, 1.3], w: 0.025, col: C.main, alpha: [0.2, 0.45] },
    ],
    impacts: { on: [{ v: 'judgement.darkRing', scale: 1.1 }, { v: 'judgement.mote', n: 8, z: 1 }] },
  };
}

// the gavel swings, per athlete (presentation state: the prop drawer reads it)
const SWINGS = new Map();

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ultKit): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'judgement ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, nm, at, who) => { const acts = IMPACTS[nm]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || [C.white, C.gold], rim: C.ink }); };
  const at0 = (p) => (p?.pos ? { x: p.pos.x, y: p.pos.y } : p && typeof p.x === 'number' ? { x: p.x, y: p.y } : null);
  const ghost = (p, o = {}) => { try { fx.afterimage?.(p, o.col || C.main, { life: o.life ?? 0.3, alpha: o.alpha ?? 0.35 }); } catch { /* (no snapshot) */ } };
  const decal = (kind, x, y, o) => { try { fx.decal?.(kind, x, y, o); } catch { /* (no decals) */ } };
  const swing = (p, kind, dur) => SWINGS.set(p, { t0: now(), kind, dur });

  // ------------------------------------------------------------ the gavel prop (q14: a barrel head and a turned handle with volume, gavel.js)
  const offProp = fx.v4?.registerProp?.('judgement.gavel', (c, x, y, prop, o) => {
    const p = o.p, S = SWINGS.get(p), t = now(), f = p.bodyFacing ?? p.facing ?? 0, sx = Math.cos(f) >= 0 ? 1 : -1;
    // the angle in the screen plane: resting forward-down; 'raise' lifts it over the head; 'strike' brings it down hard
    let a = -0.5;
    if (S) {
      const u = clamp((t - S.t0) / Math.max(0.05, S.dur), 0, 1);
      if (S.kind === 'raise') a = -0.5 - 1.6 * smooth(u * 3);
      else if (S.kind === 'strike') a = u < 0.35 ? -2.1 + 2.6 * smooth(u / 0.35) : 0.5;
      else if (S.kind === 'swing') a = u < 0.5 ? -0.5 - 1.2 * smooth(u * 2) : -1.7 + 2.4 * smooth((u - 0.5) * 2);
    }
    // (q14) a prop with volume and a floor shadow (gavel.js), the handle along the swing angle from the real hand
    const fl = p.pos ? W2S(p.pos.x, p.pos.y, 0).y + 2 : null;
    drawGavel(c, x, y, Math.sin(-a) * sx, -Math.cos(-a), { s: PPF / 10, floorY: fl });
  }) || null;

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 80) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const find = (pred) => marks.find(pred);
  let trial = null;                     // the courtroom panel: { by, victim, t0, id, verdict, vt, counts, coin }

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'judgement', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone, kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if (!zone && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('judgement.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
    for (const [p, S] of SWINGS) if (now() - S.t0 > S.dur + 1 || !anime.world.athletes.includes(p)) SWINGS.delete(p);
    const t = now();
    for (const m of marks) {
      if (m.kind === 'ribbon' && m.who?.pos && !m.done) { const l = m.pts[m.pts.length - 1]; if (!l || Math.hypot(l.x - m.who.pos.x, l.y - m.who.pos.y) > 0.25) m.pts.push({ x: m.who.pos.x, y: m.who.pos.y, t, s: m.side || 1 }); if (m.pts.length > 120) m.pts.shift(); if (t - (m.lastEcho || 0) > 0.06) { m.lastEcho = t; ghost(m.who, { col: C.brown, life: 0.3, alpha: 0.35 }); } }
    }
    // the trial's live tally (the sim's own challenge view: votes as they are cast)
    if (trial && !trial.verdict) {
      const V = (layer.play || anime.world?.play)?.challenge?.list?.().find((x) => x.id === trial.id);
      if (V?.vote) { const n = V.vote.votes.filter((x) => x.vote != null).length; if (n > (trial.n || 0)) sfx('judgement.vote', trial.by, { v: 0.5 }); trial.n = n; trial.counts = { guilty: V.vote.votes.filter((x) => x.vote === 'guilty').length, 'not guilty': V.vote.votes.filter((x) => x.vote === 'not guilty').length }; trial.left = V.left; }
    }
    if (trial && trial.verdict && t - trial.vt > 1.4) trial = null;
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'judgement fx sync'); } });

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'judgement')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage, q = e.victim;
    switch (e.type) {
      case 'judgement:dribble':
        if (s === 'bounce') { name(p, 'JUDGEMENT DRIBBLE'); mark({ kind: 'press', who: p, dur: 0.4 }); sfx('judgement.tap', p, { v: 0.6 }); }
        else if (s === 'strike') { play(cx, 'flash', pt(p), p); mark({ kind: 'frag', at: at0(p), dur: 0.3 }); sfx('judgement.tap', p, { v: 0.9 }); }
        else if (s === 'hit') { if (e.ok && q) { play(cx, 'fall', pt(q), q); mark({ kind: 'stunMark', who: q, dur: 1.2 }); sfx('judgement.fall', q, { v: 0.9 }); } }
        else if (s === 'refused' || s === 'miss') { if (q) play(cx, 'refused', pt(q), q); sfx('judgement.fizzle', p, { v: 0.4 }); }
        break;
      case 'judgement:drive':
        if (s === 'left') { name(p, 'JUDGEMENT DRIVE'); mark({ kind: 'ribbon', who: p, pts: [], dur: 1.6, side: 1 }); sfx('judgement.step', p, { v: 0.6 }); }
        else if (s === 'right') { const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) m.side = -1; play(cx, 'flash', pt(p), p); sfx('judgement.step', p, { v: 0.7 }); }
        else if (s === 'launch') { play(cx, 'burst', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('judgement.rush', p, { v: 0.9 }); }
        else if (s === 'end') { const m = find((x) => x.kind === 'ribbon' && x.who === p && !x.done); if (m) { m.done = now(); m.t0 = now(); m.dur = 0.55; } }
        break;
      case 'judgement:swap':
        if (s === 'cast') { name(p, 'JUDGEMENT SWAP'); if (q) mark({ kind: 'brackets', who: q, dur: (e.dur || 0.3) + 0.25 }); sfx('judgement.bracket', p, { v: 0.6 }); }
        else if (s === 'hit') { if (q) { play(cx, 'stun', pt(q), q); mark({ kind: 'pressure', at: at0(q), dur: 0.5 }); if (e.ok) mark({ kind: 'stunMark', who: q, dur: 2 }); sfx('judgement.stun', q, { v: 0.9 }); } }
        else if (s === 'dribbling' || s === 'refused' || s === 'miss') { drop((m) => m.kind === 'brackets' && m.who === q); if (q) play(cx, 'refused', pt(q), q); sfx('judgement.fizzle', p, { v: 0.5 }); }
        break;
      case 'judgement:strike':
        if (s === 'gather' || s === 'toss') { name(p, 'GAVEL STRIKE'); swing(p, 'swing', 0.5); }
        else if (s === 'blink') { mark({ kind: 'seam', a: e.from, b: at0(p), dur: 0.35 }); play(cx, 'blink', pt(p), p); ghost(p, { col: C.brown, life: 0.25 }); sfx('judgement.blink', p, { v: 0.8 }); }
        else if (s === 'swing') { swing(p, 'strike', 0.25); pose(p, 'judgement.strike', 0.25, {}); }
        else if (s === 'release') { play(cx, 'ball', pt(p), p); mark({ kind: 'trajectory', from: at0(p), to: e.rim, dur: 0.6 }); sfx('judgement.gavel', p, { v: 1 }); }
        else if (s === 'dunk') { sfx('judgement.gavel', p, { v: 0.9 }); swing(p, 'strike', 0.35); }
        else if (s === 'impact') { if (e.at) { play(cx, 'rim', { x: e.at.x, y: e.at.y, z: 0 }, p); decal('crack', e.at.x, e.at.y, { r: 3, branches: 7, life: 2.5, col: C.ink, col2: C.main, w: 1 }); } sfx('judgement.boom', p, { v: 0.9 }); }
        else if (s === 'miss') sfx('judgement.fizzle', p, { v: 0.4 });
        break;
      case 'judgement:slam':
        if (s === 'raise') { name(p, 'GAVEL SLAM'); swing(p, 'raise', 0.6); pose(p, 'judgement.raise', 0.6, {}); }
        else if (s === 'jump') { swing(p, 'raise', 0.4); }
        else if (s === 'impact') {
          swing(p, 'strike', 0.3); pose(p, 'judgement.strike', 0.3, {});
          play(cx, 'slam', { x: e.at.x, y: e.at.y, z: 0 }, p);
          decal('crack', e.at.x, e.at.y, { r: SLAM.r * 0.45, branches: 9, life: 3, col: C.ink, col2: C.main, w: 1 });
          decal('scorch', e.at.x, e.at.y, { r: 1.6, col: C.brown, life: 2.4 });
          mark({ kind: 'fracture', at: e.at, dur: 0.9, seed: Math.round(e.at.x * 7 + e.at.y * 13) });
          sfx('judgement.boom', p, { v: 1 });
        } else if (s === 'hit') { if (q) { play(cx, 'stun', pt(q), q); if (e.lost) sfx('judgement.tap', q, { v: 0.5 }); } }
        break;
      case 'judgement:thunder':
        if (s === 'charge') { name(p, 'THUNDER CALL', [C.white, C.gold]); swing(p, 'raise', 1.4); pose(p, 'judgement.raise', 1.4, {}); mark({ kind: 'charge', who: p, dur: (e.dur || 0.9) + 0.5 }); sfx('judgement.charge', p, { v: 0.9 }); }
        else if (s === 'pulse') { swing(p, 'strike', 0.35); play(cx, 'pulse', pt(p), p); mark({ kind: 'pulseRing', at: at0(p), dur: 0.7 }); sfx('judgement.thunder', p, { v: 1 }); }
        else if (s === 'hit') { if (q) { play(cx, 'bolt', pt(q), q); mark({ kind: 'strike', at: at0(q), dur: 0.35, seed: (q.name || '').length * 13 }); } }
        break;
      case 'judgement:guilty':
        if (s === 'call') { name(p, 'GUILTY', [C.white, C.gold]); swing(p, 'raise', GUILTY.call + GUILTY.vote); pose(p, 'judgement.raise', 0.6, {}); mark({ kind: 'court', who: p, to: q, dur: GUILTY.call + GUILTY.vote + GUILTY.verdict + 0.4 }); sfx('judgement.court', p, { v: 0.8 }); }
        else if (s === 'vote') { trial = { by: p, victim: q, t0: now(), id: e.id, counts: { guilty: 0, 'not guilty': 0 }, n: 0, left: e.dur, verdict: null }; }
        else if (s === 'verdict') {
          if (trial) { trial.verdict = e.verdict; trial.vt = now(); trial.counts = e.counts || trial.counts; trial.coin = e.coin; } else trial = { by: p, victim: q, t0: now(), verdict: e.verdict, vt: now(), counts: e.counts || {}, coin: e.coin };
          swing(p, 'strike', 0.3); pose(p, 'judgement.strike', 0.3, {}); play(cx, 'verdict', pt(p), p); sfx('judgement.gavel', p, { v: 1 });
          sfx(e.verdict === 'guilty' ? 'judgement.guilty' : 'judgement.acquit', p, { v: 0.9 });
          if (e.took && q) play(cx, 'stun', pt(q), q);
        } else if (s === 'cancel' || s === 'refused') { drop((m) => m.kind === 'court' && m.who === p); if (trial && trial.by === p && !trial.verdict) trial = null; sfx('judgement.fizzle', p, { v: 0.4 }); }
        break;
      case 'judgement:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('judgement.zone', p, { v: 0.7 }); name(p, 'JUSTICE', [C.white, C.gold]); drop((m) => m.kind === 'range' && m.who === p); mark({ kind: 'range', who: p, dur: (e.dur || 20) + 0.1, r: e.r || ZONE.r }); }
        else if (s === 'punish') { if (q) { play(cx, 'bolt', pt(q), q); mark({ kind: 'strike', at: at0(q), dur: 0.35, seed: 7 }); sfx('judgement.punish', q, { v: 1 }); } }
        else if (s === 'off') drop((m) => m.kind === 'range' && m.who === p);
        break;
      case 'judgement:awaken':
        if (s === 'start') play(cx, 'awaken', pt(p), p);
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('judgement.')) sfx('judgement.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('judgement:')) handler(e, null); });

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
  const bolt = (ctx, a, b, seed, col, disp = 4) => {
    const n = 7; let prev = a;
    for (let i = 1; i <= n; i++) {
      const u = i / n, j = i === n ? 0 : (hash(seed * 31 + i) - 0.5) * 2 * disp;
      const q = { x: a.x + (b.x - a.x) * u + j, y: a.y + (b.y - a.y) * u };
      line(ctx, prev, q, col, 1); prev = q;
    }
  };
  // a diamond (a square on its corner) of radius r px: the judicial geometry
  const diamond = (ctx, cx, cy, r, col, sq = 0.55) => { const T = { x: cx, y: cy - r * sq }, R = { x: cx + r, y: cy }, B = { x: cx, y: cy + r * sq }, Lp = { x: cx - r, y: cy }; line(ctx, T, R, col); line(ctx, R, B, col); line(ctx, B, Lp, col); line(ctx, Lp, T, col); };
  const font = new Map();
  const label = (ctx, s, x, y, pal) => { const key = s + pal.join(); let c = font.get(key); if (!c) { c = pixelText(s, pal); font.set(key, c); if (font.size > 60) font.delete(font.keys().next().value); } ctx.drawImage(c, Math.round(x), Math.round(y)); return c.width; };

  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'press' && m.who?.pos) {
          // the compact dribble: a thin dark pressure ring tightening on his feet
          const c = W2S(m.who.pos.x, m.who.pos.y);
          ctx.globalAlpha = 0.8 * (1 - u); ellipse(ctx, c.x, c.y, (2 - 1.2 * u) * PPF, C.brown, { n: 44 }); ellipse(ctx, c.x, c.y, (2.2 - 1.2 * u) * PPF, C.ink, { n: 44, dash: 4 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'frag' && m.at) {
          // the amber-white floor flash and a few angular gold fragments flying out on the floor
          const c = W2S(m.at.x, m.at.y);
          ctx.globalAlpha = 0.9 * (1 - u); if (age < 0.07) px(ctx, c.x - 3, c.y - 1, C.white, 7, 3);
          for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = (0.6 + 2.2 * smooth(u)) * PPF; diamond(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.55, 2, i % 2 ? C.gold : C.amber, 0.8); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'ribbon' && m.pts.length > 1) {
          // the drive: alternating amber / dark-gold ribbons, then the long forward pressure streak
          for (let i = 1; i < m.pts.length; i++) {
            const a = m.pts[i - 1], b = m.pts[i], k = (m.done ? fade : 1) * clamp(1 - (t - b.t) / 0.55, 0, 1);
            if (k < 0.03) continue;
            const A = W2S(a.x, a.y, 0.3), B = W2S(b.x, b.y, 0.3), col = b.s > 0 ? C.amber : C.main;
            ctx.globalAlpha = 0.5 * k; line(ctx, A, B, C.brown, 5);
            ctx.globalAlpha = 0.85 * k; line(ctx, A, B, col, 3);
            ctx.globalAlpha = k; line(ctx, A, B, C.white, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'pressure' && m.at) {
          // dark pressure beneath the target: a filled dark ellipse that shrinks
          const c = W2S(m.at.x, m.at.y);
          ctx.globalAlpha = 0.5 * (1 - u);
          for (let r = (1.6 - u) * PPF; r > 1; r -= 2) ellipse(ctx, c.x, c.y, r, C.ink, { n: 40 });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'seam' && m.a && m.b) {
          // the teleport: a short dark-gold spatial streak from where he was to where he is, closing from the back
          const A = W2S(m.a.x, m.a.y, 1.5), B = W2S(m.b.x, m.b.y, 1.5), k = smooth(u), S = { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k };
          ctx.globalAlpha = 0.8 * (1 - u); line(ctx, S, B, C.brown, 3); line(ctx, S, B, C.gold, 1); ctx.globalAlpha = 1;
        } else if (m.kind === 'fracture' && m.at) {
          // the slam: a large angular fracture from the actual contact, lines that draw out and then fade
          const c = W2S(m.at.x, m.at.y), grow = smooth(age / 0.15);
          ctx.globalAlpha = 0.9 * fade;
          for (let i = 0; i < 8; i++) {
            const a = i * (TAU / 8) + hash(m.seed + i) * 0.5, L1 = (2 + hash(m.seed + i * 3) * 2.5) * PPF * grow, k1 = { x: c.x + Math.cos(a) * L1, y: c.y + Math.sin(a) * L1 * 0.55 };
            const a2 = a + (hash(m.seed + i * 5) - 0.5) * 0.9, L2 = L1 * 0.6, k2 = { x: k1.x + Math.cos(a2) * L2, y: k1.y + Math.sin(a2) * L2 * 0.55 };
            line(ctx, c, k1, C.ink, 2); line(ctx, k1, k2, C.ink, 1); line(ctx, c, k1, i % 2 ? C.main : C.amber, 1);
          }
          if (age < 0.08) px(ctx, c.x - 4, c.y - 2, C.white, 9, 4);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'pulseRing' && m.at) {
          // thunder's large expanding pressure ring (dashed gold, thin; the court stays readable)
          const c = W2S(m.at.x, m.at.y), r = (1 + 22 * smooth(u)) * PPF;
          ctx.globalAlpha = 0.85 * (1 - u); ellipse(ctx, c.x, c.y, r, C.gold, { n: 140, dash: 6 }); ellipse(ctx, c.x, c.y, r - 2, C.white, { n: 140, dash: 10 }); ctx.globalAlpha = 1;
        } else if (m.kind === 'court' && m.who?.pos) {
          // the trial: thin gold boundaries round the two parties (a diamond each) and a gold line between them
          const k = smooth(age / 0.35) * fade, A = W2S(m.who.pos.x, m.who.pos.y);
          ctx.globalAlpha = 0.9 * k; diamond(ctx, A.x, A.y, 2.6 * PPF, C.gold); diamond(ctx, A.x, A.y, 2.9 * PPF, C.brown);
          if (m.to?.pos && seen(m.to)) { const B = W2S(m.to.pos.x, m.to.pos.y); diamond(ctx, B.x, B.y, 2.6 * PPF, C.amber); diamond(ctx, B.x, B.y, 2.9 * PPF, C.brown); ctx.globalAlpha = 0.5 * k; line(ctx, A, B, C.main, 1, 6); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'range' && m.who?.pos) {
          // Justice's range: a slow dashed gold ring, faint
          const c = W2S(m.who.pos.x, m.who.pos.y);
          ctx.globalAlpha = 0.25 * smooth(age / 0.4) * fade; ellipse(ctx, c.x, c.y, (m.r || ZONE.r) * PPF, C.main, { n: 160, dash: 8 }); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'judgement ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0, u = clamp(age / m.dur, 0, 1), fade = 1 - smooth((age - m.dur * 0.6) / (m.dur * 0.4));
        if (m.kind === 'brackets' && m.who?.pos) {
          // thin golden targeting brackets closing on the target
          if (!seen(m.who)) continue;
          const c = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 2.8), r = Math.round((14 - 7 * smooth(age / 0.25))), a = 0.95 * fade;
          ctx.globalAlpha = a;
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { px(ctx, c.x + sx * r - (sx > 0 ? 3 : 0), c.y + sy * r * 1.3, C.gold, 4, 1); px(ctx, c.x + sx * r, c.y + sy * r * 1.3 - (sy > 0 ? 3 : 0), C.gold, 1, 4); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'stunMark' && m.who?.pos) {
          // a compact localized stun: three small gold sparks circling over his head
          if (!seen(m.who)) continue;
          ctx.globalAlpha = smooth(age / 0.15) * fade;
          for (let i = 0; i < 3; i++) { const a = age * 6 + i * (TAU / 3), c = W2S(m.who.pos.x + Math.cos(a) * 0.9, m.who.pos.y + Math.sin(a) * 0.5, (m.who.z || 0) + 6.4); px(ctx, c.x, c.y, i ? C.gold : C.white, 2, 1); px(ctx, c.x, c.y - 1, C.amber, 1, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'trajectory' && m.from && m.to) {
          // the narrow gold trajectory: a thin dotted arc toward the rim, drawn once and fading
          const N = 22, k = smooth(age / 0.25);
          ctx.globalAlpha = 0.8 * fade;
          for (let i = 0; i < N * k; i++) {
            const s = i / N, x = m.from.x + (m.to.x - m.from.x) * s, y = m.from.y + (m.to.y - m.from.y) * s, z = 8 + (m.to.z - 8) * s + 7 * Math.sin(Math.PI * s), c = W2S(x, y, z);
            px(ctx, c.x, c.y, i % 3 ? C.gold : C.white, 1, 1);
          }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'charge' && m.who?.pos) {
          // Thunder Call's charge: thin white-gold bolts converging from round him onto the raised gavel
          const top = W2S(m.who.pos.x + 0.3, m.who.pos.y, (m.who.z || 0) + 7.5), seed = Math.floor(age * 12);
          ctx.globalAlpha = 0.9 * fade;
          for (let i = 0; i < 4; i++) { if (hash(seed * 7 + i) < 0.35) continue; const a = i * (TAU / 4) + seed * 0.4, far = W2S(m.who.pos.x + Math.cos(a) * 5, m.who.pos.y + Math.sin(a) * 3, 9 + 3 * hash(seed + i)); bolt(ctx, far, top, seed * 13 + i, i % 2 ? C.gold : C.white, 3); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'strike' && m.at) {
          // a branching gold-white bolt straight down onto a man
          const top = W2S(m.at.x, m.at.y, 16), bot = W2S(m.at.x, m.at.y, 0), seed = m.seed + Math.floor(age * 20);
          ctx.globalAlpha = 1 - u; bolt(ctx, top, bot, seed, C.white, 3); bolt(ctx, top, { x: bot.x + 6, y: bot.y - 10 }, seed + 3, C.gold, 2); ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'judgement air'); }
  });

  // ------------------------------------------------------------ screen: the courtroom panel (everyone sees the trial)
  anime.hooks.draw.screen?.push?.((ctx, W) => {
    try {
      if (!trial) return;
      const t = now(), k = smooth((t - trial.t0) / 0.25);
      // a juror on this screen already has the shared vote prompt (fx/v4 drawChallenge, at H * 0.3) with the tally:
      // then the panel is the title and the clock only, kept above that prompt
      let juror = false;
      try { const v = layer.visibility?.viewer?.(), V = (layer.play || anime.world?.play)?.challenge?.list?.().find((x) => x.id === trial.id); juror = !!(v && V?.who?.includes(v)); } catch { juror = false; }
      const slim = juror && !trial.verdict;
      const pw = 152, ph = slim ? 20 : 46, x0 = Math.round(W / 2 - pw / 2), y0 = slim ? 22 : 26;
      ctx.save();
      ctx.globalAlpha = 0.85 * k; px(ctx, x0, y0, C.ink, pw, ph); ctx.globalAlpha = k;
      px(ctx, x0, y0, C.gold, pw, 1); px(ctx, x0, y0 + ph - 1, C.gold, pw, 1); px(ctx, x0, y0, C.main, 1, ph); px(ctx, x0 + pw - 1, y0, C.main, 1, ph);
      const who = trial.victim?.name ? String(trial.victim.name).toUpperCase().slice(0, 12) : 'THE HOLDER';
      label(ctx, `TRIAL: ${who}`, x0 + 6, y0 + 4, [C.white, C.gold]);
      const g = trial.counts?.guilty || 0, ng = trial.counts?.['not guilty'] || 0;
      if (slim) {
        const left = clamp((trial.left ?? 0) / GUILTY.vote, 0, 1);
        px(ctx, x0 + 6, y0 + ph - 5, C.brown, pw - 12, 2); px(ctx, x0 + 6, y0 + ph - 5, C.gold, Math.round((pw - 12) * left), 2);
      } else if (!trial.verdict) {
        label(ctx, `UP  GUILTY ${g}`, x0 + 6, y0 + 16, [C.gold, C.brown]);
        label(ctx, `DOWN NOT GUILTY ${ng}`, x0 + 6, y0 + 26, [C.white, C.brown]);
        const left = clamp((trial.left ?? 0) / GUILTY.vote, 0, 1);
        px(ctx, x0 + 6, y0 + ph - 6, C.brown, pw - 12, 2); px(ctx, x0 + 6, y0 + ph - 6, C.gold, Math.round((pw - 12) * left), 2);
      } else {
        const gu = trial.verdict === 'guilty';
        label(ctx, gu ? 'GUILTY' : trial.verdict === 'void' ? 'MISTRIAL' : 'NOT GUILTY', x0 + 6, y0 + 17, gu ? [C.gold, C.ink] : [C.white, C.brown]);
        label(ctx, `${g} - ${ng}${trial.coin ? ' TIE: THE COURT FLIPS' : ''}`, x0 + 6, y0 + 29, [C.amber, C.brown]);
      }
      ctx.restore();
    } catch (e) { layer.report?.(e, 'judgement screen'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); offProp?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); marks.length = 0; SWINGS.clear(); trial = null; },
  };
}
