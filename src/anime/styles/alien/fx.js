// ALIEN presentation (request 13 s.11 "Visual identity"; docs/anime/alien.md): extraterrestrial green, cyan, silver,
// white, black - calm and unnatural, never noisy. The taller body is REAL (the sim's play.forms body): nothing here
// stretches a sprite. The Reach is drawn as exactly the volume the sim blocks in (REACH.r round him): a faint green
// floor field, a thin cyan rim, a few sparse curved lines over a transparent dome, motes floating in it, and a bright
// patch where a shot touches it. Every move is drawn from the 'alien:*' events (exact sim positions) through the cue
// registry. No creature, no figure, no face: light, lines and his own body. Presentation only: nothing here is read by
// the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, REACH } from './config.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H, F } from '../../anim/pose.js';

const TAU = Math.PI * 2, HAND = 1.9, HEAD = 3.6, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('alien.mote', { kind: 'spark', colors: ['#ffffff', C.lime, C.green], core: '#ffffff', life: [0.35, 0.6], size: [0.02, 0.03], speed: [0.05, 0.25], up: [0.8, 1.8], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('alien.glint', { kind: 'spark', colors: ['#ffffff', C.ice, C.cyan], life: [0.2, 0.4], size: [0.02, 0.04], speed: [1, 3], up: [1, 3], gravity: 5, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('alien.chip', { kind: 'poly', sides: 4, colors: [C.silver, '#7d8a94'], life: [0.3, 0.5], size: [0.05, 0.09], speed: [2, 5], up: [2, 5], gravity: 16, spin: [5, 10], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('alien.flash', { kind: 'flare', colors: ['#ffffff', C.lime], core: '#ffffff', life: [0.07, 0.11], size: [0.28, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('alien.catch', { kind: 'flare', colors: ['#ffffff', C.ice, C.cyan], core: '#ffffff', life: [0.1, 0.15], size: [0.45, 0.6], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('alien.contact', { kind: 'flare', colors: ['#ffffff', C.lime], core: '#ffffff', life: [0.06, 0.1], size: [0.16, 0.24], alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('alien.stun', { kind: 'fring', gaps: 4, colors: [C.ice, C.cyan], core: '#ffffff', life: [0.3, 0.4], size: [0.3, 0.42], w: 0.02, spin: [3, 4], alpha: 'fadeOut', layer: 'air' });
  defineV('alien.pulse', { kind: 'shock', colors: [C.green, C.deep], core: C.lime, life: [0.26, 0.32], size: [0.9, 1.1], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('alien.wave', { kind: 'fring', gaps: 6, colors: [C.lime, C.green, C.cyan, C.deep], core: '#ffffff', life: [0.36, 0.44], size: [1.4, 1.8], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('alien.quake', { kind: 'shock', colors: [C.lime, C.green, C.deep], core: '#ffffff', life: [0.4, 0.5], size: [2.2, 2.6], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('alien.ring', { kind: 'fring', gaps: 3, colors: [C.lime, C.green], core: '#ffffff', life: [0.3, 0.4], size: [0.35, 0.5], w: 0.02, spin: [2, 3], alpha: 'fadeOut', layer: 'air' });
  defineV('alien.streak', { kind: 'streak', colors: ['#ffffff', C.lime, C.green, C.cyan], life: [0.12, 0.2], len: [0.7, 1.2], speed: [8, 14], dir: 'with', spread: 0.2, up: [-1, 1], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('alien.rise', { kind: 'streak', colors: ['#ffffff', C.lime, C.green], life: [0.16, 0.26], len: [0.6, 1.1], speed: [2, 4], up: [8, 12], dir: 'radial', alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('alien.dust', { kind: 'smoke', colors: ['#8a948e', '#3a443e'], life: [0.3, 0.55], size: [0.2, 0.45], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('alien.ghost', { kind: 'afterimage', colors: [C.green], life: [0.25, 0.35], alphaMax: 0.45 });
}

// ------------------------------------------------------------ poses (on the real player; presentation only)
// the small dribble: low and long, the ball hand down by the floor, the off arm out as a shield
definePose('alien.dribble', { in: 0.06, out: 0.14, dur: 0.6, at(p, u, t, o, P) {
  P.crouch = 0.65; P.lf = 0.35; P.wide = 0.35; P.nod = 0.1; P.twist = 0.1 * Math.sin(t * 18);
  H(P, 1, 0.35, 0.55, -1.75 + 0.12 * Math.sin(t * 22), 1, 3);
  H(P, -1, 0.55, -0.9, -0.6, 1, 2);
} });
// the shift: the whole long body leaning into the side step, arms trailing, the ball hand open (it is loose)
definePose('alien.shift', { in: 0.04, out: 0.16, dur: 0.35, at(p, u, t, o, P) {
  const s = o?.side ?? 1;
  P.crouch = 0.45; P.lf = 0.2; P.lr = 0.55 * s; P.twist = 0.25 * s; P.wide = 0.5;
  H(P, 1, 0.3, 0.9, -0.8, 1, 1);
  H(P, -1, -0.2, -0.9, -0.9, 1, 1);
} });
// the back-down: low, the shoulder into the man, the off forearm bar out in front, the ball low and away
definePose('alien.dominance', { in: 0.08, out: 0.16, dur: 1.3, at(p, u, t, o, P) {
  P.crouch = 0.7; P.lf = 0.45; P.wide = 0.45; P.nod = 0.25; P.twist = -0.35;
  H(P, -1, 0.9, -0.35, 0.2, 1, 2);
  H(P, 1, -0.2, 0.75, -1.5, 1, 3);
} });
// The Reach: tall and wide, both arms up and out (his whole wingspan held over the dome)
definePose('alien.reach', { in: 0.12, out: 0.3, dur: 0.8, at(p, u, t, o, P) {
  P.crouch = 0.05; P.lf = -0.1; P.wide = 0.6; P.nod = -0.15;
  H(P, 1, 0.15, 1.6, 1.6, 1, 1);
  H(P, -1, 0.15, -1.6, 1.6, 1, 1);
} });
// a hop of the Hot Step: knees up, arms out for balance
definePose('alien.hop', { in: 0.03, out: 0.08, dur: 0.24, at(p, u, t, o, P) {
  P.crouch = 0.35 + 0.3 * Math.sin(Math.PI * u); P.lf = 0.25; P.wide = 0.4; P.lift = 0.5 * Math.sin(Math.PI * u);
  H(P, 1, 0.5, 0.7, -0.5, 1, 3);
  H(P, -1, 0.5, -0.9, -0.3, 1, 2);
  F(P, o?.n === 1 ? 1 : -1, 0.3, 0.3, 1, 0.6 * Math.sin(Math.PI * u));
} });

// the aura on every ALIEN wearer: a deep green disc, a thin green-cyan edge, a few slow motes floating up; the
// awakened body adds a slow cyan ring
function auraProfile(awake) {
  const P = {
    id: awake ? 'alien.awake' : 'alien', blend: 3, restrain: 1.8, style: 'alien', palette: C, awakened: awake,
    clocks: { fast: 5, med: 1.0, slow: 0.1, slowDepth: 0.14, expand: 0.05 },
    base: {
      outline: { cols: [C.deep, C.green], thick: [0.2, awake ? 0.7 : 0.45], pulse: 0.6, protrude: [1, awake ? 4 : 2], alpha: [0.5, 1], add: true },
      tongues: [],
      light: { col: C.green, r: [1, 1.8], k: [0.08, 0.26] },
    },
    // (q14) GRAVITY OFF: the GEOMETRIC family as weightless debris - small hollow silver-green chips drifting round him
    // on two slow smooth orbits (no stepped snap), each one tumbling on its own; and the SPATIAL family as a faint lens
    // (thin curved seams, shifted strips where the budget allows: the air bending), a soft green light at the feet.
    // Not stepped or filled like Genius, Perfection, Luh or Curse King; not a torn seam (Chrollo, Kira, Fetch).
    family: [
      { type: 'geometric', n: awake ? [6, 9] : [4, 6], sides: 5, size: [0.2, awake ? 0.3 : 0.26], r: [1.35, awake ? 1.75 : 1.6], h: [0.25, 1.35], rings: 2, spin: 0.09, step: 0, selfSpin: 1.3, layout: 'orbit', converge: 0, lattice: false, fill: 0, cols: [C.white, C.silver, C.deep], front: 0.5 },
      { type: 'spatial', seams: awake ? [1, 2] : [0, 1], seamLen: [0.8, awake ? 1.3 : 1.0], curve: 0.7, life: [0.8, 1.3], r: [1.3, 1.6], h: [0.05, 0.4], open: 1, refract: awake ? 2 : 1, refractR: 0.9, layers: 1, sides: 0, spin: 0.08, fill: 0, compress: 0.05, cols: [C.lime, C.cyan, C.deep], front: 0.4 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: C.green, r: [0.9, 1.3], k: [0.05, awake ? 0.16 : 0.1] } },
    ],
    states: { idle: 0.35, walk: 0.45, sprint: 0.6, dribble: 0.5, ability: 0.4, awakened: 0.3 },
    bendGain: 0.35,                               // weightless: it hardly trails when he runs
    comps: [
      { type: 'pressureDisc', r: [0.6, 0.85], col: C.deep, col2: C.green, density: [0.3, 0.5] },
      { type: 'emit', def: 'alien.mote', rate: [2, 7], at: 'body', clock: 'med' },
    ],
    trail: { style: 'segments', joint: 'body', cols: ['#ffffff', C.lime, C.green, C.deep], core: '#ffffff', width: 0.1, life: 0.3, minSpeed: 7, maxSpeed: 15, k: [0.2, 0.8] },
    motion: {
      rise: { thr: 3, every: 0.1, acts: [{ v: 'alien.rise', n: 2, z: 0.4 }] },
      tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'alien.ghost', n: 1 }] },
    },
    react: {
      takeoff: [{ v: 'alien.pulse', scale: 0.6 }, { v: 'alien.rise', n: 3 }],
      land: [{ v: 'alien.contact', n: 1 }, { v: 'alien.dust', n: 2 }],
    },
    impacts: {},
  };
  if (awake) P.comps.push(
    { type: 'emit', def: 'alien.glint', rate: [1, 3], at: 'body', clock: 'med' },
    { type: 'ring', period: 1.6, n: 1, r0: 0.6, r1: [1.1, 1.5], w: 0.03, col: C.cyan, alpha: [0.3, 0.55] },
  );
  return P;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isAlien = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v?.y ?? v?.vy ?? 0, v?.x ?? v?.vx ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const unpose = (p) => { try { anime.anim?.clearPose?.(p); } catch { /* (no anim) */ } };

  // ------------------------------------------------------------ the aura on every ALIEN wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isAlien(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'alien.extraterrestrial';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('alien.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
    for (const [p] of domes) if (!anime.world.athletes.includes(p)) domes.delete(p);
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'alien fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur, every = 0.06) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every, life: 0.3, alpha: 0.42, dur })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // thin trails on the REAL ball (never hiding it): the loose Shift ball, the Alley pass, the finishes
  const LOOSE_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.ice, C.cyan], core: '#ffffff', width: 0.05, life: 0.22, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const PASS_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.ice, C.cyan, C.deep], core: '#ffffff', width: 0.05, life: 0.4, minSpeed: 0, maxSpeed: 1, minDist: 0.08 };
  const ballTrail = (ball, ms, spec = LOOSE_TRAIL) => { if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, spec); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  const curBall = () => anime.world?.balls?.find?.((b) => !b.heldBy) || anime.world?.balls?.[0] || null;
  const rimOfP = (p) => pt(rimAt(layer.engine?.attackHoop?.(p)));

  // ------------------------------------------------------------ The Reach: the dome (exactly REACH.r round him)
  const domes = new Map();          // p -> { t0, t1, r, hits: [{ t0, x, y, z }] }
  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'alien:dribble':
        if (S === 'start') {
          pose(p, 'alien.dribble', 0.58);
          cx.play([{ v: 'alien.contact', n: 1 }, { v: 'alien.glint', n: 2, z: 0.3 }], A);
          for (const q of e.victims || []) cx.play([{ v: 'alien.stun', n: 1, z: HEAD + 0.5 }, { v: 'alien.glint', n: 3, z: HEAD }], pt(q.pos), q);
          sfx('alien.tap', p, { v: 0.7 }); if (e.victims?.length) sfx('alien.stun', p, { v: 0.6 });
        } else if (S === 'end') unpose(p);
        break;
      case 'alien:shift':
        if (S === 'release') {
          // the phase: a green afterimage left where he was, cyan lines along the shift, the loose ball's thin trail
          const side = Math.sign((e.dir?.x || 0) * Math.cos((p.bodyFacing ?? p.facing ?? 0) + Math.PI / 2) + (e.dir?.y || 0) * Math.sin((p.bodyFacing ?? p.facing ?? 0) + Math.PI / 2)) || 1;
          pose(p, 'alien.shift', 0.34, { side });
          ghostOn(p, C.green, 0.34, 0.04);
          v3.speedLines(pt(e.at, 1.6), { dir: ang(e.dir), n: 6, col: C.cyan, core: '#ffffff' });
          cx.play([{ v: 'alien.pulse', scale: 0.5 }, { v: 'alien.contact', n: 1 }], { ...A, dir: ang(e.dir) });
          for (const q of e.victims || []) cx.play([{ v: 'alien.stun', n: 1, z: HEAD + 0.5 }], pt(q.pos), q);
          ballTrail(curBall(), 450); sfx('alien.shift', p, { v: 0.8 });
        } else if (S === 'recover') { ghostOff(p); cx.play([{ v: 'alien.glint', n: 3, z: HAND }], A); sfx('alien.recover', p, { v: 0.6 }); }
        else if (S === 'taken') { ghostOff(p); cx.play([{ v: 'alien.dust', n: 2 }], pt(e.byAt)); }
        else if (S === 'free') ghostOff(p);
        break;
      case 'alien:dominance':
        if (S === 'grab') {
          pose(p, 'alien.dominance', 1.3);
          if (e.victim) cx.play([{ v: 'alien.flash', n: 1, z: CHEST }, { v: 'alien.ring', n: 2, z: CHEST }], pt(e.victimAt), e.victim);
          sfx('alien.press', p, { v: 0.8 });
        } else if (S === 'push') { cx.play([{ v: 'alien.dust', n: 3 }, { v: 'alien.pulse', scale: 0.5 }], { ...A, dir: ang(e.dir) }); emitDust(p, 1100); }
        else if (S === 'pair') { unpose(p); cx.play([{ v: 'alien.ring', n: 1, z: HEAD + 0.6 }], A); }
        break;
      case 'alien:domLayup':
        if (S === 'approach') ghostOn(p, C.deep, DLAYUP_T, 0.1);
        else if (S === 'release') { ghostOff(p); ghostOn(p, C.green, 0.4, 0.04); cx.play([{ v: 'alien.rise', n: 4 }], A); sfx('alien.rise', p, { v: 0.7 }); }
        else if (S === 'score') { cx.play([{ v: 'alien.flash', n: 1 }, { v: 'alien.glint', n: 5 }], rimOfP(p) || A); }
        else if (S === 'blocked') ghostOff(p);
        break;
      case 'alien:hotStep':
        if (S === 'hop') { pose(p, 'alien.hop', 0.22, { n: e.n }); ghostOn(p, e.n === 1 ? C.cyan : C.green, 0.22, 0.04); cx.play([{ v: 'alien.contact', n: 1 }, { v: 'alien.glint', n: 2, z: 0.2 }], A); sfx('alien.hop', p, { v: 0.6 }); }
        else if (S === 'takeoff') { unpose(p); ghostOn(p, C.green, 0.6, 0.05); cx.play([{ v: 'alien.pulse', scale: 0.7 }, { v: 'alien.rise', n: 5 }], A); sfx('alien.rise', p, { v: 0.9 }); }
        else if (S === 'rim') { ghostOff(p); cx.play([{ v: 'alien.flash', n: 1 }, { v: 'alien.streak', n: 5 }, { v: 'alien.ring', n: 2 }], rimOfP(p) || A); sfx('alien.slam', p, { v: 0.9 }); }
        else if (S === 'blocked') ghostOff(p);
        break;
      case 'alien:reach':
        if (S === 'on') {
          domes.set(p, { t0: now(), t1: now() + (e.dur || REACH.dur), r: e.r || REACH.r, hits: [], motes: (Math.abs(Math.round(p.pos.x * 31 + p.pos.y * 17)) % 97) });
          pose(p, 'alien.reach', 0.8);
          cx.play([{ v: 'alien.wave', n: 1, scale: 1.2 }, { v: 'alien.glint', n: 6, z: HEAD }], A);
          sfx('alien.dome', p, { v: 0.8 });
        } else if (S === 'block') {
          const d = domes.get(p); if (d) d.hits.push({ t0: now(), x: e.at?.x ?? p.pos.x, y: e.at?.y ?? p.pos.y, z: e.at?.z ?? 8 });
          cx.play([{ v: 'alien.catch', n: 1 }, { v: 'alien.glint', n: 6 }, { v: 'alien.ring', n: 2 }], pt(e.at) || A);
          sfx('alien.reachBlock', p, { v: 1 });
        } else if (S === 'pump') { cx.play([{ v: 'alien.flash', n: 1 }, { v: 'alien.glint', n: 4 }], pt(e.at)); sfx('alien.reachBlock', p, { v: 0.6 }); }
        else if (S === 'off') { domes.delete(p); sfx('alien.domeOff', p, { v: 0.5 }); }
        break;
      case 'alien:alley':
        if (S === 'crouch') { cx.play([{ v: 'alien.pulse', scale: 0.6 }, { v: 'alien.glint', n: 3, z: 0.4 }], A); }
        else if (S === 'leap') {
          // the long green-white takeoff ribbon
          ghostOn(p, C.green, 1.2, 0.035);
          v3.speedLines(pt(e.at, 2), { dir: ang({ x: (e.to?.x ?? 0) - (e.at?.x ?? 0), y: (e.to?.y ?? 0) - (e.at?.y ?? 0) }), n: 8, col: C.lime, core: '#ffffff' });
          cx.play([{ v: 'alien.wave', n: 1 }, { v: 'alien.rise', n: 6 }, { v: 'alien.dust', n: 3 }], A);
          sfx('alien.leap', p, { v: 0.9 });
        } else if (S === 'pass') { if (e.ok) { ballTrail(curBall(), 1200, PASS_TRAIL); sfx('alien.pass', e.from || p, { v: 0.7 }); } }
        else if (S === 'catch') { cx.play([{ v: 'alien.catch', n: 1, z: HAND + 1 }, { v: 'alien.ring', n: 2, z: HAND + 1 }, { v: 'alien.glint', n: 6, z: HAND + 1 }], pt(p.pos, p.z || 0)); }
        else if (S === 'rim') { ghostOff(p); heavy(cx, p, A); }
        else if (S === 'miss' || S === 'kept' || S === 'blocked') ghostOff(p);
        break;
      case 'alien:poster':
        if (S === 'drive') { ghostOn(p, C.green, 1.2, 0.05); v3.speedLines(pt(e.at, 1.4), { dir: ang({ x: (e.to?.x ?? 0) - (e.at?.x ?? 0), y: (e.to?.y ?? 0) - (e.at?.y ?? 0) }), n: 8, col: C.green, core: '#ffffff' }); sfx('alien.drive', p, { v: 0.8 }); }
        else if (S === 'rise') { cx.play([{ v: 'alien.pulse', scale: 0.8 }, { v: 'alien.rise', n: 6 }], A); sfx('alien.rise', p, { v: 1 }); }
        else if (S === 'impact') {
          ghostOff(p);
          heavy(cx, p, pt(e.at));
          cx.play([{ v: 'alien.quake', n: 1 }, { v: 'alien.chip', n: 8 }, { v: 'alien.dust', n: 5 }], { ...pt(e.at), z: 0 });
          for (const q of e.victims || []) cx.play([{ v: 'alien.dust', n: 3 }, { v: 'alien.stun', n: 1, z: HEAD }], pt(q.pos), q);
          sfx('alien.quake', p, { v: 1 });
        } else if (S === 'blocked') ghostOff(p);
        break;
      case 'alien:zone':
        if (S === 'on') { cx.play([{ v: 'alien.wave', scale: 0.7 }, { v: 'alien.glint', n: 8, z: CHEST }], A); sfx('alien.zone', p, { v: 0.6 }); }
        break;
      default: break;
    }
  });
  // the heavy green impact at the rim (the Alley's and the Poster's dunk)
  function heavy(cx, p, A) {
    const R = rimOfP(p) || A;
    cx.play([{ v: 'alien.flash', n: 1 }, { v: 'alien.streak', n: 8 }, { v: 'alien.ring', n: 3 }, { v: 'alien.glint', n: 8 }], R);
    sfx('alien.slam', p, { v: 1 });
  }
  const DLAYUP_T = 0.42;
  const dusts = new Map();
  function emitDust(p, ms) { try { const em = v2.emitter?.('alien.dust', p, 10); if (!em) return; dusts.set(p, em); setTimeout(() => { em?.stop?.(); if (dusts.get(p) === em) dusts.delete(p); }, ms); } catch { /* */ } }

  // ------------------------------------------------------------ the dome's draw hooks: the floor field, then the shell
  const px = (ctx, x, y, col, a, w = 1) => { ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fillRect(x, y, w, 1); };
  const domeK = (d, t) => Math.min(1, (t - d.t0) / 0.25) * Math.min(1, Math.max(0, (d.t1 - t) / 0.4));
  // a point on the hemisphere of radius R round (cx, cy): elevation e, azimuth f (world)
  const onDome = (x, y, R, e, f) => W2S(x + R * Math.cos(e) * Math.cos(f), y + R * Math.cos(e) * Math.sin(f), R * Math.sin(e));
  const hitK = (d, t, sx, sy) => { let k = 0; for (const h of d.hits) { const u = (t - h.t0) / 0.5; if (u < 0 || u > 1) continue; const s = W2S(h.x, h.y, h.z), dd = Math.hypot(sx - s.x, sy - s.y); if (dd < 26) k = Math.max(k, (1 - u) * (1 - dd / 26)); } return k; };
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (const [p, d] of domes) {
        if (!seen(p)) continue;
        const k = domeK(d, t); if (k <= 0) continue;
        const c = W2S(p.pos.x, p.pos.y), r = Math.round(d.r * PPF);
        // a faint green field: a sparse dither over the floor inside it (the bodies stay readable)
        ctx.fillStyle = C.green;
        for (let yy = -r; yy <= r; yy += 4) {
          const half = Math.floor(Math.sqrt(Math.max(0, r * r - yy * yy)));
          for (let xx = -half + ((yy / 4) & 1) * 2; xx <= half; xx += 4) { ctx.globalAlpha = 0.1 * k; ctx.fillRect(c.x + xx, c.y + yy, 1, 1); }
        }
        // the rim on the floor: a thin cyan circle, a brighter tick turning slowly round it
        const nr = Math.max(64, Math.round(TAU * r));
        for (let i = 0; i < nr; i++) { const a = (i / nr) * TAU; px(ctx, Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * r), C.cyan, 0.8 * k); }
        for (let i = 0; i < 4; i++) { const a = t * 0.5 + (i / 4) * TAU; px(ctx, Math.round(c.x + Math.cos(a) * r) - 1, Math.round(c.y + Math.sin(a) * r), C.ice, 0.95 * k, 3); }
        ctx.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'alien ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const [p, d] of domes) {
        if (!seen(p)) continue;
        const k = domeK(d, t); if (k <= 0) continue;
        const x = p.pos.x, y = p.pos.y, R = d.r;
        // the shell: a few latitude rings and slow-turning meridians (sparse curved lines over a transparent dome);
        // the back half dimmer than the front, a contact patch brightening where a shot touched it
        const lat = [0.45, 0.85, 1.22];
        for (const e of lat) {
          const n = Math.round(110 * Math.cos(e)) + 20;
          for (let i = 0; i < n; i += 2) {
            const f = (i / n) * TAU, s = onDome(x, y, R, e, f), back = Math.sin(f) < 0, hk = hitK(d, t, s.x, s.y);
            px(ctx, s.x, s.y, hk > 0.2 ? '#ffffff' : C.green, (back ? 0.2 : 0.42) * k + 0.6 * hk);
          }
        }
        for (let m = 0; m < 6; m++) {
          const f = t * 0.25 + (m / 6) * TAU, back = Math.sin(f) < 0;
          for (let i = 0; i < 40; i++) {
            const e = (i / 40) * (Math.PI / 2), s = onDome(x, y, R, e, f), hk = hitK(d, t, s.x, s.y);
            if (i % 2) continue;
            px(ctx, s.x, s.y, hk > 0.2 ? '#ffffff' : C.cyan, (back ? 0.16 : 0.36) * k + 0.6 * hk);
          }
        }
        // floating particles inside it: slow motes rising and fading (deterministic from the dome's own clock)
        for (let i = 0; i < 18; i++) {
          const h1 = ((i * 73 + d.motes * 31) % 101) / 101, h2 = ((i * 151 + d.motes * 7) % 103) / 103, ph = ((t - d.t0) * 0.25 + h2) % 1;
          const f = h1 * TAU, rr = R * 0.85 * Math.sqrt(h2), z = ph * R * 0.7;
          const s = W2S(x + Math.cos(f) * rr, y + Math.sin(f) * rr, z);
          px(ctx, s.x, s.y, i % 3 ? C.lime : C.ice, 0.7 * k * Math.sin(Math.PI * ph));
        }
        ctx.globalAlpha = 1;
        for (let i = d.hits.length - 1; i >= 0; i--) if (t - d.hits[i].t0 > 0.6) d.hits.splice(i, 1);
      }
    } catch (e) { layer.report?.(e, 'alien air'); }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `alien fx ${type}`); } });
  const stopTrails = () => { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); };
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('alien.awaken', e.who, { v: 0.6 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('alien.') && e.who?.isPlayer) sfx('alien.whiff', e.who, { v: 0.35 }); }),
    on('style:unequip', (e) => { if (e.who) domes.delete(e.who); }),
  ];
  sync();
  return { recs, domes, off: () => { offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); domes.clear(); for (const em of dusts.values()) { try { em?.stop?.(); } catch { /* */ } } dusts.clear(); } };
}
void HAND;
