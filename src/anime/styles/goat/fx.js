// GOAT presentation (request 13 s.10 "Visual identity"; docs/anime/goat.md): golden yellow, royal blue, white, dark
// navy, small green success accents. Not Sniper's high precise arcs: RHYTHM - blue-gold curved ribbons, two to four
// afterimages, sharp white floor contacts, small golden fragments, a thin trail on the REAL ball that never hides it.
// Goat Charge is the real player with horns (a pixel prop on his own head), a low ram pose that leans into turns and a
// wedge of gold light in front of him - no goat is drawn (the owner's rule). Every move is drawn from the 'goat:*'
// events (exact sim positions) through the cue registry. Presentation only: nothing here is read by the sim.
import { ID, PALETTE as C } from './config.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H, F } from '../../anim/pose.js';

const HAND = 1.9, HEAD = 3.6, CHEST = 2.6;
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('goat.mote', { kind: 'spark', colors: ['#ffffff', C.light, C.gold], core: '#ffffff', life: [0.25, 0.45], size: [0.02, 0.035], speed: [0.1, 0.4], up: [1, 2.5], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('goat.glint', { kind: 'spark', colors: ['#ffffff', C.light, C.gold], life: [0.2, 0.4], size: [0.02, 0.04], speed: [1, 3], up: [1, 3], gravity: 6, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('goat.frag', { kind: 'poly', sides: 4, colors: [C.light, C.gold], life: [0.25, 0.45], size: [0.06, 0.1], speed: [2, 5], up: [2, 5], gravity: 16, spin: [5, 10], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('goat.flash', { kind: 'flare', colors: ['#ffffff', C.light], core: '#ffffff', life: [0.07, 0.11], size: [0.28, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('goat.contact', { kind: 'flare', colors: ['#ffffff', C.sky], core: '#ffffff', life: [0.06, 0.1], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('goat.horn', { kind: 'flare', colors: [C.light, C.gold], core: '#ffffff', life: [0.1, 0.15], size: [0.35, 0.5], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('goat.pulse', { kind: 'shock', colors: [C.gold, C.blue], core: C.light, life: [0.26, 0.32], size: [0.9, 1.1], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('goat.wave', { kind: 'fring', gaps: 6, colors: [C.light, C.gold, C.sky, C.blue], core: '#ffffff', life: [0.36, 0.44], size: [1.4, 1.8], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('goat.ring', { kind: 'fring', gaps: 3, colors: [C.light, C.gold], core: '#ffffff', life: [0.3, 0.4], size: [0.35, 0.5], w: 0.02, spin: [2, 3], alpha: 'fadeOut', layer: 'air' });
  defineV('goat.green', { kind: 'flare', colors: ['#ffffff', C.green], core: '#ffffff', life: [0.12, 0.18], size: [0.4, 0.55], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('goat.streak', { kind: 'streak', colors: ['#ffffff', C.light, C.gold, C.sky], life: [0.12, 0.2], len: [0.7, 1.2], speed: [8, 14], dir: 'with', spread: 0.2, up: [-1, 1], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('goat.rise', { kind: 'streak', colors: ['#ffffff', C.light, C.sky], life: [0.14, 0.22], len: [0.4, 0.8], speed: [3, 6], up: [7, 11], dir: 'radial', alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('goat.smoke', { kind: 'smoke', colors: ['#f4f4ff', '#c8d0e8'], life: [0.3, 0.5], size: [0.2, 0.4], speed: [0.6, 1.6], dir: 'radial', up: [0.4, 1], alpha: 'fadeOut', layer: 'air' });
  defineV('goat.dust', { kind: 'smoke', colors: ['#9a8a70', '#4a3e30'], life: [0.3, 0.55], size: [0.2, 0.45], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('goat.ghost', { kind: 'afterimage', colors: [C.blue], life: [0.25, 0.35], alphaMax: 0.5 });
}

// ------------------------------------------------------------ poses (on the real player; presentation only)
// the charge: low, chest over the toes, the head down (the horns forward), arms swept back - leaning into the turn
definePose('goat.charge', { in: 0.08, out: 0.14, dur: 2.4, at(p, u, t, o, P) {
  const run = (p.anime?.runs || []).find((r) => !r.done && r.ab?.id === 'goat.charge');
  const turn = Math.max(-1, Math.min(1, (run?.data?.turn || 0) / 3));
  P.crouch = 0.8; P.lf = 1.05; P.lr = turn * 0.55; P.nod = 0.75; P.twist = turn * 0.25; P.wide = 0.1;
  for (const s of [-1, 1]) H(P, s, -0.75, s * 0.5, -1.25, 1, 2);
} });
// the nap: flat on his back, one hand behind his head, one knee up - easy, sure
definePose('goat.sleep', { in: 0.22, out: 0.25, dur: 1.4, at(p, u, t, o, P) {
  const br = Math.sin(t * 3) * 0.03;
  P.drop = 1.85; P.crouch = 0.95; P.lf = -1.25 + br; P.lr = 0.1; P.nod = 0.05; P.twist = 0.15;
  H(P, 1, -0.6, 0.35, 0.3, 1, 1);
  H(P, -1, 0.1, -0.9, -1.6, 1, 3);
  F(P, 1, 0.9, 0.35, 1, 0.5);
  F(P, -1, 1.4, -0.45, 1, 0);
} });
// the release flick held for a beat (a quick-release follow-through)
definePose('goat.flick', { in: 0.04, out: 0.12, dur: 0.35, at(p, u, t, o, P) {
  P.crouch = 0.1; P.lf = -0.05; P.nod = -0.2;
  H(P, 1, 0.55, 0.15, 1.4, 1, 1);
  H(P, -1, 0.35, -0.25, 0.6, 1, 1);
} });

// the horns: two curved pixel horns on his head (an object; no face, no creature)
// (q14) They grow out of the CROWN of the head and sweep up and out, tips turned outward - entirely above the head, so
// nothing sits across the face (a dark band with gold pixels over the head read as a mask with eyes). The body of a
// horn is always light gold (a dark prop colour, like the awakened navy, is taken as the shadow instead), lit on top,
// shaded gold underneath, with a 1 px navy shadow under it (volume) and a white glint on the tip.
const lum = (h) => { const n = parseInt(String(h || '#000000').slice(1, 7), 16) || 0; return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
const HORN = [[2, -7], [3, -8], [3, -9], [4, -10], [5, -11], [6, -11], [7, -10]];
function drawHorns(c, x, y, prop, o) {
  const k = Math.max(1, Math.round((o?.PPF || 6) * (prop.w || 1.1) / 6));
  const lit = prop.col && lum(prop.col) > 110 ? prop.col : C.light, shade = prop.col2 && lum(prop.col2) > 90 ? prop.col2 : C.gold;
  const px = (s, X, Y) => [Math.round(x + s * X * k - (s < 0 ? k : 0)), Math.round(y + Y * k)];
  c.fillStyle = C.navy;                                                          // the shadow under each horn
  for (const s of [-1, 1]) for (const [X, Y] of HORN) { const [a, b] = px(s, X, Y); c.fillRect(a, b + k, k, k); }
  for (const s of [-1, 1]) for (const [i, [X, Y]] of HORN.entries()) {
    const [a, b] = px(s, X, Y);
    c.fillStyle = i < 2 ? shade : lit; c.fillRect(a, b, k, k);                    // the base darker, the sweep lit
    if (i > 0 && i < HORN.length - 1) { c.fillStyle = shade; c.fillRect(a, b + k - 1, k, 1); }   // the underside
  }
  c.fillStyle = C.white;
  for (const s of [-1, 1]) { const [X, Y] = HORN[HORN.length - 1], [a, b] = px(s, X, Y); c.fillRect(a, b, 1, 1); }
}

// the aura on every GOAT wearer: a navy disc, a thin blue-gold edge, a few gold motes; the awakened form adds a slow
// gold ring and green-tipped sparks
function auraProfile(awake) {
  const P = {
    id: awake ? 'goat.awake' : 'goat', blend: 3, restrain: 1.6, style: 'goat', palette: C, awakened: awake,
    clocks: { fast: 7, med: 1.3, slow: 0.12, slowDepth: 0.14, expand: 0.05 },
    base: {
      outline: { cols: [C.navy, C.gold], thick: [0.2, awake ? 0.7 : 0.45], pulse: 0.8, protrude: [1, awake ? 4 : 2], alpha: [0.5, 1], add: true },
      tongues: [],
      light: { col: C.gold, r: [1, 1.8], k: [0.08, 0.28] },
    },
    // (q14) the GEOMETRIC family worn as a HALO: small gold diamonds turning slowly in a ring over his head (where the
    // horns sit), snapping a little on each step of their turn - the calm, exact, unhurried; and soft warm light at the
    // feet. Not an orbit at the waist (Genius, Perfection, Luh), not a crown (Kingnyc).
    family: [
      { type: 'geometric', n: awake ? [6, 8] : [5, 6], sides: 4, size: [0.3, awake ? 0.36 : 0.34], r: [2.5, awake ? 2.8 : 2.6], h: [2.25, 2.35], rings: 1, spin: awake ? 0.32 : 0.22, step: 8, selfSpin: 0.4, layout: 'halo', converge: 0.2, lattice: false, fill: 0, cols: [C.white, C.gold, C.light], front: 0.5 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: C.gold, r: [0.8, 1.2], k: [0.04, awake ? 0.14 : 0.08] } },
    ],
    states: { idle: 0.45, walk: 0.5, sprint: 0.7, dribble: 0.6, ability: 0.35, awakened: 0.3 },
    bendGain: 0.5,                                // the calm: the halo barely leans when he runs
    comps: [
      { type: 'pressureDisc', r: [0.6, 0.85], col: C.navy, col2: C.blue, density: [0.3, 0.5] },
      { type: 'emit', def: 'goat.mote', rate: [2, 9], at: 'body', clock: 'med' },
    ],
    trail: { style: 'thread', joint: 'feet', cols: ['#ffffff', C.light, C.gold, C.blue], core: '#ffffff', width: 0.08, life: 0.3, minSpeed: 7, maxSpeed: 15, k: [0.2, 0.8] },
    motion: {
      rise: { thr: 3, every: 0.1, acts: [{ v: 'goat.rise', n: 2, z: 0.4 }] },
      tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'goat.ghost', n: 1 }] },
    },
    react: {
      takeoff: [{ v: 'goat.pulse', scale: 0.6 }, { v: 'goat.rise', n: 3 }],
      land: [{ v: 'goat.contact', n: 1 }, { v: 'goat.dust', n: 2 }],
    },
    impacts: {},
  };
  if (awake) P.comps.push(
    { type: 'emit', def: 'goat.glint', rate: [1, 3], at: 'body', clock: 'med' },
    { type: 'ring', period: 1.4, n: 1, r0: 0.6, r1: [1.1, 1.4], w: 0.03, col: C.gold, alpha: [0.3, 0.6] },
  );
  return P;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  try { fx.v4?.registerProp?.('goat.horns', drawHorns); } catch { /* (no v4) */ }
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isGoat = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v.y ?? v.vy ?? 0, v.x ?? v.vx ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const unpose = (p) => { try { anime.anim?.clearPose?.(p); } catch { /* (no anim) */ } };

  // ------------------------------------------------------------ the aura on every GOAT wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isGoat(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'goat.chef';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('goat.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'goat fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map(), trails = new Set(), emitters = new Map();
  const ghostOn = (p, col, dur, every = 0.06) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every, life: 0.3, alpha: 0.45, dur })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // a thin trail behind the REAL ball (never hiding it), stopped after ms
  const SHOT_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.light, C.gold, C.sky], core: '#ffffff', width: 0.05, life: 0.2, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const GREEN_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.light, C.gold, C.blue], core: '#ffffff', width: 0.09, life: 0.42, minSpeed: 0, maxSpeed: 1, minDist: 0.08 };
  const MOON_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.sky, C.blue, C.navy], core: '#ffffff', width: 0.07, life: 0.55, minSpeed: 0, maxSpeed: 1, minDist: 0.08 };
  const ballTrail = (ball, ms, spec = SHOT_TRAIL) => { if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, spec); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  const curBall = () => anime.world?.balls?.find?.((b) => !b.heldBy) || null;
  const emitOn = (p, def, rate, ms) => { try { const em = v2.emitter?.(def, p, rate); if (!em) return; emitters.set(p, em); setTimeout(() => { em?.stop?.(); if (emitters.get(p) === em) emitters.delete(p); }, ms); } catch { /* */ } };

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'goat:dribble':
        if (S === 'cross') { ghostOn(p, C.blue, 0.55, 0.08); cx.play([{ v: 'goat.contact', n: 1 }, { v: 'goat.glint', n: 3, z: 0.3 }], A); sfx('goat.cross', p, { v: 0.7 }); }
        else if (S === 'dash') {
          v3.speedLines(pt(p.pos, 1.2), { dir: ang(e.dir), n: e.long ? 8 : 5, col: C.gold, core: '#ffffff' });
          cx.play([{ v: 'goat.pulse', scale: 0.6 }, { v: 'goat.contact', n: 1 }, { v: 'goat.frag', n: 4, z: 0.4 }], { ...A, dir: ang(e.dir) });
          sfx('goat.burst', p, { v: 0.8 });
        } else if (S === 'knock') { cx.play([{ v: 'goat.flash', n: 1, z: CHEST }, { v: 'goat.frag', n: 6, z: CHEST }, { v: 'goat.dust', n: 3 }], pt(e.victimAt), e.victim); sfx('goat.knock', e.victim || p, { v: 0.8 }); }
        else if (S === 'end') { ghostOff(p); if (e.sky) cx.play([{ v: 'goat.ring', n: 1, z: HEAD + 0.6 }], A); }
        break;
      case 'goat:skyLob':
        if (S === 'step') {
          // two distinct curved gold trails, one per step, and a compact white foot flash
          ghostOn(p, e.n === 1 ? C.gold : C.light, 0.25, 0.05);
          cx.play([{ v: 'goat.contact', n: 1 }, { v: 'goat.glint', n: 2, z: 0.2 }], A);
          sfx('goat.step', p, { v: 0.6 });
        } else if (S === 'gather') { ghostOff(p); cx.play([{ v: 'goat.rise', n: 4 }], A); ballTrail(p.ball || curBall(), 1300); sfx('goat.lob', p, { v: 0.7 }); }
        else if (S === 'score') { cx.play([{ v: 'goat.green', n: 1, z: 10 }], rimAt(p.anime ? anime.layer.engine?.attackHoop?.(p) : null) || A); sfx('goat.swish', p, { v: 0.7 }); }
        else if (S === 'blocked') ghostOff(p);
        break;
      case 'goat:charge':
        if (S === 'morph') { cx.play([{ v: 'goat.flash', n: 1, z: CHEST }, { v: 'goat.pulse' }, { v: 'goat.smoke', n: 6, z: 1.5 }], A); sfx('goat.morph', p, { v: 0.8 }); }
        else if (S === 'go') { pose(p, 'goat.charge', 2.4); ghostOn(p, C.gold, 2.4, 0.07); emitOn(p, 'goat.dust', 14, 2400); sfx('goat.charge', p, { v: 0.9 }); }
        else if (S === 'hit') {
          // the compact horn-level impact accent
          const at = pt(e.victimAt, 0, ang(e.dir));
          cx.play([{ v: 'goat.horn', n: 1, z: HEAD }, { v: 'goat.frag', n: 8, z: HEAD }, { v: 'goat.streak', n: 4, z: HEAD }, { v: 'goat.dust', n: 4 }], at, e.victim);
          sfx('goat.ram', p, { v: 1 });
        } else if (S === 'kick') cx.play([{ v: 'goat.glint', n: 3 }], A);
        else if (S === 'reform') { unpose(p); ghostOff(p); const em = emitters.get(p); try { em?.stop?.(); } catch { /* */ } emitters.delete(p); cx.play([{ v: 'goat.flash', n: 1, z: CHEST }, { v: 'goat.smoke', n: 5, z: 1.5 }, { v: 'goat.glint', n: 5, z: CHEST }], A); sfx('goat.reform', p, { v: 0.6 }); }
        break;
      case 'goat:sleepShot':
        if (S === 'gather') { if (e.variant === 'long') ghostOn(p, C.blue, 0.6, 0.08); }
        else if (S === 'release') {
          // a white release flash, a narrow blue-gold streak on the real ball, a few restrained golden glints
          cx.play([{ v: 'goat.flash', n: 1, z: 9 }, { v: 'goat.glint', n: 4, z: 9 }], A);
          ballTrail(curBall(), 1500); ghostOff(p); sfx('goat.release', p, { v: 0.8 });
          if (e.variant === 'quick') pose(p, 'goat.flick', 0.3);
        } else if (S === 'early') { for (const q of e.victims || []) cx.play([{ v: 'goat.dust', n: 3 }, { v: 'goat.ring', n: 1, z: HEAD }], pt(q.pos), q); }
        else if (S === 'rest') { pose(p, 'goat.sleep', e.dur || 1.2); cx.play([{ v: 'goat.dust', n: 4 }], A); sfx('goat.nap', p, { v: 0.6 }); }
        else if (S === 'wake') unpose(p);
        else if (S === 'score') sfx('goat.three', p, { v: 0.5 });
        else if (S === 'blocked') ghostOff(p);
        break;
      case 'goat:fullCourtGreen':
        if (S === 'charge') { cx.play([{ v: 'goat.ring', n: 2, z: HAND + 1 }, { v: 'goat.pulse', scale: 0.8 }, { v: 'goat.wave', n: 1, scale: 0.7 }], A); emitOn(p, 'goat.mote', 30, 500); emitOn(p, 'goat.rise', 22, 500); sfx('goat.charging', p, { v: 0.9 }); }
        else if (S === 'release') {
          cx.play([{ v: 'goat.flash', n: 1, z: 9 }, { v: 'goat.green', n: 1, z: 9 }, { v: 'goat.ring', n: 3, z: 9 }, { v: 'goat.glint', n: 8, z: 9 }], A);
          ballTrail(curBall(), 3200, GREEN_TRAIL); sfx('goat.green', p, { v: 1 });
        } else if (S === 'score') { cx.play([{ v: 'goat.green', n: 1 }, { v: 'goat.glint', n: 8 }], pt(rimAt(anime.layer.engine?.attackHoop?.(p)))); sfx('goat.three', p, { v: 0.8 }); }
        break;
      case 'goat:moonShot':
        if (S === 'moon') { cx.play([{ v: 'goat.ring', n: 2, z: HAND + 1.5 }, { v: 'goat.glint', n: 6, z: HAND + 1.5 }], A); sfx('goat.moon', p, { v: 0.9 }); }
        else if (S === 'release') { cx.play([{ v: 'goat.flash', n: 1, z: 9 }, { v: 'goat.glint', n: 6, z: 9 }], A); ballTrail(curBall(), 2600, MOON_TRAIL); sfx('goat.release', p, { v: 0.9 }); }
        else if (S === 'score') { cx.play([{ v: 'goat.flash', n: 1 }, { v: 'goat.ring', n: 2 }], pt(rimAt(anime.layer.engine?.attackHoop?.(p)))); sfx('goat.three', p, { v: 0.9 }); }
        break;
      case 'goat:chef':
        if (S === 'convert') {
          // the miss turns: a gold crescent sweep around the ball and its new line to the rim
          cx.play([{ v: 'goat.streak', n: 8 }, { v: 'goat.ring', n: 2 }, { v: 'goat.glint', n: 6 }], pt(e.ball));
          v3.speedLines(pt(e.ball), { dir: 0, n: 10, col: C.gold, core: '#ffffff' });
          ballTrail(curBall(), 1600, GREEN_TRAIL); sfx('goat.chef', p, { v: 0.9 });
        } else if (S === 'on') { cx.play([{ v: 'goat.wave', scale: 0.6 }, { v: 'goat.glint', n: 8, z: CHEST }], A); sfx('goat.chef', p, { v: 0.5 }); }
        break;
      default: break;
    }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `goat fx ${type}`); } });
  const stopTrails = () => { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); };
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('goat.three', e.who, { v: 0.6 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('goat.') && e.who?.isPlayer) sfx('goat.whiff', e.who, { v: 0.35 }); }),
    on('play:aerial.catch', () => { if (trails.size) stopTrails(); }),
  ];
  sync();
  return { recs, off: () => { offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); for (const em of emitters.values()) { try { em?.stop?.(); } catch { /* */ } } emitters.clear(); } };
}
void HAND;
