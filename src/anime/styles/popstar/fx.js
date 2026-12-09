// POPSTAR presentation (request 13 s.17 "Visual identity"; docs/anime/popstar.md): stage pink, spotlight cyan, violet,
// a little glitter gold. Everything pulses on ONE tempo (beat.js, read from sim time): the floor tiles under him, the
// sound rings of the dribble, the red ring under the slowed, the Melodical pulse. The guitar is a pixel prop drawn in
// the real player's hands (the rig's J.hand joints; a pose puts the hands where a guitar is held). No figures, no
// faces, no notes-as-logos: light, rings, tiles, a prop. Every move is drawn from the 'popstar:*' events (exact sim
// positions). Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, FLIP, STRINGS } from './config.js';
import { BEAT, beatAt, pulse } from './beat.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H } from '../../anim/pose.js';
import { markMusic } from '../../fx/sfx.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';
const SLOW = 'popstar.strings.slow', GROOVE = 'popstar.groove', BEAM_SPEED = 'popstar.beam.speed';   // (index.js's status ids)

const TAU = Math.PI * 2;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('popstar.spark', { kind: 'spark', colors: ['#ffffff', C.pale, C.pink, C.cyan], core: '#ffffff', life: [0.16, 0.3], size: [0.02, 0.04], speed: [2, 5], up: [1, 3.5], gravity: 12, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('popstar.glitter', { kind: 'poly', sides: 4, colors: [C.gold, C.pink, C.cyan, C.white], life: [0.4, 0.7], size: [0.04, 0.07], speed: [1, 3], up: [1.5, 3], gravity: 5, spin: [5, 10], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('popstar.flash', { kind: 'flare', colors: ['#ffffff', C.pale], core: '#ffffff', life: [0.07, 0.11], size: [0.3, 0.42], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('popstar.contact', { kind: 'flare', colors: ['#ffffff', C.pink], core: '#ffffff', life: [0.06, 0.1], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('popstar.floor', { kind: 'shock', colors: ['#ffffff', C.pink, C.violet], core: '#ffffff', life: [0.16, 0.22], size: [0.5, 0.7], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('popstar.ring', { kind: 'fring', gaps: 8, colors: ['#ffffff', C.cyan, C.violet], core: '#ffffff', life: [0.26, 0.34], size: [0.9, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('popstar.dust', { kind: 'smoke', colors: ['#8a7aa0', '#4a3e5e'], life: [0.3, 0.5], size: [0.18, 0.4], speed: [0.6, 1.6], dir: 'radial', up: [0.3, 0.7], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('popstar.streak', { kind: 'streak', colors: ['#ffffff', C.pink, C.cyan], life: [0.1, 0.18], len: [0.6, 1.1], speed: [8, 14], dir: 'with', spread: 0.2, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('popstar.ghost', { kind: 'afterimage', colors: [C.pink], life: [0.2, 0.3], alphaMax: 0.4 });
}

// ------------------------------------------------------------ poses (on the real player; presentation only)
// the flip: one full visual turn and a lift while he rises to the rim (the dunk's own pose underneath)
definePose('popstar.flip', { in: 0.02, out: 0.08, dur: FLIP.flip, at(p, u, t, o, P) {
  const k = u < 1 ? (1 - Math.cos(Math.PI * u)) / 2 : 1;
  let a = TAU * k; a = Math.atan2(Math.sin(a), Math.cos(a));
  P.spin = a; P.lift = 0.6 * Math.sin(Math.PI * Math.min(1, u));
} });
// the guitar held: the off hand out on the neck, the strong hand at the strings, strumming down on every half beat
// (o.now: the shared clock, so the strum lands on the same beat as every pulse on the court)
definePose('popstar.guitar', { in: 0.08, out: 0.14, dur: STRINGS.strum, at(p, u, t, o, P) {
  const s = Math.exp(-6 * (((o?.now?.() ?? t) / (BEAT / 2)) % 1));
  H(P, -1, 0.55, -0.55, -0.35, 1, 1);
  H(P, 1, 0.45, -0.35, -1.05 + 0.25 * s, 1, 0);
  P.crouch = 0.25; P.twist = -0.18; P.nod = 0.25;
} });

function auraProfile(awake) {
  const P = {
    id: awake ? 'popstar.awake' : 'popstar', blend: 3, restrain: 2.1, style: 'popstar', palette: C, awakened: awake,
    clocks: { fast: 4, med: 1 / BEAT, slow: 0.25, slowDepth: 0.15, expand: 0.05 },
    base: {
      outline: { cols: [C.magenta, C.pink], thick: [0.2, awake ? 0.6 : 0.35], pulse: 0.6, protrude: [1, awake ? 3 : 2], alpha: [0.45, 0.95], add: true },
      tongues: [{ variant: 'flame', rate: [0, awake ? 3 : 1.5], max: [1, 2], len: [0.3, awake ? 0.9 : 0.6], w: [1, 2], life: [0.25, 0.4], cols: [C.pale, C.pink, C.violet], rise: 0.8, bend: 0.2, spread: 0.4, curl: 0.1, stretch: 0.4, h: [0.3, 0.9], front: 0.45 }],
      light: { col: C.pink, r: [1, 1.5], k: [0.06, 0.18] },
    },
    // (q14) the aura family: GEOMETRIC as stage lights - small square floor lights round his feet (a halo of 6-8)
    // that step one place on every beat (spin 0.25 rev/s, 8 steps a turn = one snap a beat at 120 BPM: a light chase),
    // under a soft turquoise stage light. (Playmaker and Judgement turn squares slowly at the feet; these chase.)
    family: [
      { type: 'geometric', n: awake ? [6, 8] : [4, 6], sides: 4, size: [0.1, awake ? 0.16 : 0.13], r: [0.85, awake ? 1.15 : 1.0], h: [0.02, 0.02], rings: 1, spin: 0.25, step: 8, selfSpin: 0, layout: 'halo', converge: 0, lattice: false, fill: 0.85, cols: [C.pink, C.cyan, C.violet], front: 0.3 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: C.cyan, r: [0.7, awake ? 1.3 : 0.9], k: [0.04, awake ? 0.14 : 0.08] } },
    ],
    states: { idle: 0.35, walk: 0.5, sprint: 0.8, dribble: 0.6, ability: 0.45, awakened: 0.25 },
    comps: [{ type: 'pressureDisc', r: [0.55, 0.8], col: C.deep, col2: C.violet, density: [0.25, 0.45] }],
    trail: { style: 'blade', joint: 'feet', cols: [C.pale, C.pink, C.cyan], core: '#ffffff', width: 0.12, life: 0.2, minSpeed: 6, maxSpeed: 15, k: [0.3, 1] },
    motion: { tear: { thr: 2.8, minSpeed: 9, every: 0.22, acts: [{ v: 'popstar.ghost', n: 1 }] } },
    react: { takeoff: [{ v: 'popstar.floor', scale: 0.7 }], land: [{ v: 'popstar.contact', n: 1 }, { v: 'popstar.dust', n: 2 }] },
    impacts: {},
  };
  if (awake) P.comps.push(
    { type: 'emit', def: 'popstar.spark', rate: [0.5, 1.5], at: 'body', clock: 'med' },
    { type: 'ring', period: BEAT * 4, n: 1, r0: 0.6, r1: [1.0, 1.3], w: 0.03, col: C.cyan, alpha: [0.25, 0.45] },
  );
  return P;
}

// ------------------------------------------------------------ pixel helpers (screen pixels)
const px = (c, x, y, col, a = 1, w = 1, h = 1) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(x, y, w, h); };
function line(c, a, b, col, alpha, w = 1, dash = 0) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
  c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i <= n; i++) { if (dash && Math.floor(i / dash) % 2) continue; c.fillRect(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n), w, w); }
}
// an ellipse of floor pixels (r in ft), dashed / beat-lit
function floorRing(c, x, y, r, col, a, dash = 0, rot = 0) {
  const n = Math.max(12, Math.round(r * PPF * 2.4));
  c.globalAlpha = a; c.fillStyle = col;
  for (let i = 0; i < n; i++) { if (dash && Math.floor((i + rot) / dash) % 2) continue; const t = (i / n) * TAU, s = W2S(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.62, 0); c.fillRect(s.x, s.y, 1, 1); }
}
// the guitar (screen pixels): a wood body (an 8 x 6 rounded block, pink guard) at B, the neck a 2-px dark line to N,
// a head of 3 px; the strings a pale line lit by `lit`
export function drawGuitar(c, B, N, a, lit = 0) {
  line(c, B, N, C.dark, a, 2);
  px(c, N.x - 1, N.y - 1, C.dark, a, 3, 3);
  for (let yy = -3; yy <= 3; yy++) for (let xx = -4; xx <= 4; xx++) if (xx * xx / 16 + yy * yy / 9 <= 1) px(c, B.x + xx, B.y + yy, Math.abs(yy) === 3 || Math.abs(xx) === 4 ? C.dark : C.wood, a);
  px(c, B.x + 1, B.y - 1, C.pink, a, 2, 2);
  if (lit > 0.05) line(c, B, N, C.pale, a * lit, 1);
  c.globalAlpha = 1;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  // (q14) the music bus takes the live Awakening's track and chord; BEAM's live overlay (live.js ultKit)
  markMusic('live.popstar.track', 'live.popstar.chord');
  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'popstar ult'); }
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v?.y ?? 0, v?.x ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const say = (p, text, pal = [C.pink, C.violet], z = 7.5) => { if (!text) return; try { fx.label?.(text, p.pos.x, p.pos.y, z, { pal, follow: p }); } catch { /* */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const mine = (p) => p === anime.player;
  const has = (p, id) => (p.anime?.statuses || []).some((s) => s.id === id);
  const chestOf = (p) => (p.J?.chest ? p.J.chest : { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 3.6 });

  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      r.au?.setLevel?.(awake || st?.zone?.active ? 'max' : (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('popstar.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'popstar fx sync'); } });

  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur, every = 0.05) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every, life: 0.26, alpha: 0.4, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  const SHOT_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.pink, C.cyan], core: '#ffffff', width: 0.05, life: 0.22, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const ballTrail = (ms) => { const ball = anime.world?.balls?.[0] || null; if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, SHOT_TRAIL); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  function stopTrails() { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); }
  // short-lived drawings (sim time): guitar (in his hands), fling (sound arcs round the ball), leap (a pink lane of
  // light), beam (a column and a sweeping ring), sound (rings off a point)
  const marks = [];
  const mark = (m) => marks.push({ t0: now(), ...m });
  const guitarOn = (p, life) => { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].kind === 'guitar' && marks[i].who === p) marks.splice(i, 1); mark({ kind: 'guitar', who: p, life }); };

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    if (!seen(p)) return;
    switch (e.type) {
      case 'popstar:flipDunk':
        if (S === 'gather') { cx.play([{ v: 'popstar.contact', n: 1 }, { v: 'popstar.dust', n: 2 }], A); sfx('popstar.step', p, { v: 0.7 }); }
        else if (S === 'run') { ghostOn(p, C.pink, FLIP.run + 0.1, 0.05); v3.speedLines(pt(e.at, 1.2), { dir: ang(e.dir), n: 6, col: C.pink, core: '#ffffff' }); sfx('popstar.bound', p, { v: 0.8 }); }
        else if (S === 'flip') { pose(p, 'popstar.flip', e.dur || FLIP.flip); cx.play([{ v: 'popstar.floor', n: 1 }, { v: 'popstar.streak', n: 4, z: 3 }], A); sfx('popstar.flip', p, { v: 0.9 }); }
        else if (S === 'rim') { ghostOff(p); const R = pt(rimAt(e.hoop)) || A; cx.play([{ v: 'popstar.flash', n: 1 }, { v: 'popstar.spark', n: 10 }, { v: 'popstar.glitter', n: 8 }], R); sfx('popstar.slam', p, { v: 1 }); }
        else if (S === 'blocked') ghostOff(p);
        else if (S === 'groove') { if (mine(p)) say(p, e.toast, [C.cyan, C.violet], 8); cx.play([{ v: 'popstar.ring', n: 1 }], A); sfx('popstar.groove', p, { v: 0.8 }); }
        break;
      case 'popstar:musicFling':
        if (S === 'on') { mark({ kind: 'fling', who: p, life: e.dur || 3 }); if (mine(p)) say(p, e.toast, [C.pink, C.violet], 8); sfx('popstar.beat', p, { v: 0.8 }); }
        else if (S === 'fling' && e.victim) { const V = pt(e.at); mark({ kind: 'lane', from: V, dir: e.dir, len: e.dist || 9, life: 0.6 }); cx.play([{ v: 'popstar.flash', n: 1, z: 2 }, { v: 'popstar.spark', n: 8, z: 2 }], V); v3.speedLines(pt(e.at, 1.2), { dir: ang(e.dir), n: 8, col: C.cyan, core: '#ffffff' }); sfx('popstar.fling', p, { v: 1 }); }
        else if (S === 'off') { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].kind === 'fling' && marks[i].who === p) marks.splice(i, 1); }
        break;
      case 'popstar:soulStrings':
        if (S === 'strum') { pose(p, 'popstar.guitar', (e.dur || STRINGS.strum) + 0.2, { now }); guitarOn(p, (e.dur || STRINGS.strum) + 0.25); sfx('popstar.strum', p, { v: 0.9 }); }
        else if (S === 'play') { mark({ kind: 'sound', at: pt(e.at), r: e.r || STRINGS.r, life: 0.7 }); cx.play([{ v: 'popstar.ring', n: 1 }, { v: 'popstar.spark', n: 6, z: 3 }], A); sfx('popstar.chord', p, { v: 0.9 }); }
        break;
      case 'popstar:guitarSlam':
        if (S === 'strum') { guitarOn(p, 3); cx.play([{ v: 'popstar.flash', n: 1, z: 3 }, { v: 'popstar.spark', n: 6, z: 3 }], A); sfx('popstar.strum', p, { v: 1 }); }
        else if (S === 'leap') { ghostOn(p, C.cyan, (e.dur || 0.5) + 0.1, 0.03); mark({ kind: 'lane', from: pt(e.at), to: pt(e.to), life: 0.9 }); sfx('popstar.leap', p, { v: 1 }); }
        else if (S === 'takeoff') { cx.play([{ v: 'popstar.floor', n: 1 }, { v: 'popstar.dust', n: 3 }], A); }
        else if (S === 'rim') { ghostOff(p); const R = pt(rimAt(e.hoop)) || A; cx.play([{ v: 'popstar.flash', n: 1 }, { v: 'popstar.spark', n: 14 }, { v: 'popstar.glitter', n: 12 }], R); mark({ kind: 'sound', at: { x: R.x, y: R.y, z: 0 }, r: 10, life: 0.6 }); sfx('popstar.slam', p, { v: 1 }); }
        else if (S === 'blocked') ghostOff(p);
        break;
      case 'popstar:beam':
        if (S === 'charge') { pose(p, 'popstar.guitar', (e.dur || 0.5) + 0.6, { now }); guitarOn(p, (e.dur || 0.5) + 0.7); sfx('popstar.charge', p, { v: 1 }); }
        else if (S === 'beam') {
          mark({ kind: 'beam', who: p, at: pt(e.at), life: 0.9 });
          cx.play([{ v: 'popstar.flash', n: 1, z: 4 }, { v: 'popstar.spark', n: 12, z: 4 }], A);
          for (const q of e.hit || []) cx.play([{ v: 'popstar.contact', n: 1 }, { v: 'popstar.spark', n: 4, z: 2 }], pt(q));
          sfx('popstar.beam', p, { v: 1 });
        }
        break;
      case 'popstar:melodical':
        if (S === 'on') { cx.play([{ v: 'popstar.ring', n: 1 }, { v: 'popstar.glitter', n: 10, z: 3 }], A); sfx('popstar.chord', p, { v: 0.8 }); }
        else if (S === 'dunk') { ghostOn(p, C.cyan, 0.8, 0.04); }
        else if (S === 'ragdoll') { cx.play([{ v: 'popstar.flash', n: 1, z: 4 }, { v: 'popstar.spark', n: 8, z: 4 }], A); sfx('popstar.fling', p, { v: 0.9 }); }
        else if (S === 'chain') { const F = pt(e.first), V = pt(e.victim); if (F && V) mark({ kind: 'lane', from: F, to: V, life: 0.5 }); cx.play([{ v: 'popstar.contact', n: 1 }, { v: 'popstar.spark', n: 6, z: 2 }], A); if (e.victim === anime.player || mine(p)) say(e.victim || p, e.toast, [C.pink, C.deep], 7); sfx('popstar.fling', p, { v: 0.8 }); }
        break;
      case 'popstar:awaken':
        if (S === 'start') cx.play([{ v: 'popstar.glitter', n: 12, z: 4 }], A);
        break;
      default: break;
    }
  });

  // the floor (ground): the beat tiles under every Popstar, the red rings under the slowed, the sound / lane marks
  anime.hooks.draw.ground?.push?.((c) => {
    try {
      const t = now(), k = pulse(t), n = beatAt(t).n;
      for (const p of anime.world.athletes) {
        if (!seen(p)) continue;
        if (isMe(p)) {
          const big = !!(p.anime?.awaken?.active || p.anime?.zone?.active);
          // four floor tiles round his feet, two lit per beat (alternating), brighter when awakened / in the Zone
          for (let i = 0; i < 4; i++) { if ((i + n) % 2) continue; const a = i * TAU / 4 + Math.PI / 4, s = W2S(p.pos.x + Math.cos(a) * 1.6, p.pos.y + Math.sin(a) * 1.0, 0); px(c, s.x - 2, s.y - 1, i % 2 ? C.cyan : C.pink, (big ? 0.55 : 0.25) * k, 4, 3); }
          if (p.anime?.zone?.active) floorRing(c, p.pos.x, p.pos.y, 2.2 + 1.6 * (1 - k), C.pink, 0.6 * k, 3, n);
        }
        if (has(p, SLOW)) floorRing(c, p.pos.x, p.pos.y, 1.5, '#ff3a3a', 0.45 + 0.35 * k, 2, n);
      }
      for (const m of marks) {
        const u = (t - m.t0) / m.life;
        if (u < 0 || u > 1) continue;
        if (m.kind === 'sound' && m.at) for (let j = 0; j < 3; j++) { const v = u * 1.4 - j * 0.18; if (v > 0 && v < 1) floorRing(c, m.at.x, m.at.y, m.r * v, j % 2 ? C.cyan : C.pink, 0.7 * (1 - v), 4, j * 2); }
        else if (m.kind === 'lane' && m.from) {
          const to = m.to || { x: m.from.x + (m.dir?.x ?? 0) * m.len, y: m.from.y + (m.dir?.y ?? 0) * m.len };
          const a = W2S(m.from.x, m.from.y, 0), b = W2S(to.x, to.y, 0), kk = 1 - u;
          line(c, a, b, C.pink, 0.7 * kk, 2); line(c, a, b, C.pale, 0.8 * kk, 1, 3);
        } else if (m.kind === 'beam' && m.at) floorRing(c, m.at.x, m.at.y, 3 + 40 * Math.min(1, u * 1.6), C.cyan, 0.75 * (1 - u), 5, 0);
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'popstar ground'); }
  });
  // the air: the guitar in his hands, the dribble's sound arcs, the beam's column
  anime.hooks.draw.air.push((c) => {
    try {
      const t = now(), k = pulse(t);
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i], u = (t - m.t0) / m.life;
        if (u > 1 || u < -0.5 || (m.who && !anime.world.athletes.includes(m.who))) { marks.splice(i, 1); continue; }
        if (m.who && !seen(m.who)) continue;
        if (m.kind === 'guitar') {
          const p = m.who, J = p.J, fade = Math.min(1, u * m.life * 10) * Math.min(1, (1 - u) * m.life * 8);
          let Bw, Nw;
          if (J?.hand?.[1] && J?.hand?.[-1] && !p.ball) {
            // held: the body just behind the strong hand, the neck out through the off hand
            const hs = J.hand[1], hw = J.hand[-1], dx = hw.x - hs.x, dy = hw.y - hs.y, dz = hw.z - hs.z;
            Bw = { x: hs.x - dx * 0.15, y: hs.y - dy * 0.15, z: hs.z - dz * 0.15 - 0.2 }; Nw = { x: hw.x + dx * 0.25, y: hw.y + dy * 0.25, z: hw.z + dz * 0.25 + 0.3 };
          } else {
            // the ball in his hands: slung across the chest, the neck over the shoulder
            const ch = chestOf(p), f = p.facing ?? 0, r = { x: -Math.sin(f), y: Math.cos(f) };
            Bw = { x: ch.x + r.x * 0.5, y: ch.y + r.y * 0.5, z: ch.z - 0.9 }; Nw = { x: ch.x - r.x * 0.9, y: ch.y - r.y * 0.9, z: ch.z + 1.4 };
          }
          drawGuitar(c, W2S(Bw.x, Bw.y, Bw.z), W2S(Nw.x, Nw.y, Nw.z), fade, k);
        } else if (m.kind === 'fling') {
          // two arcs of sound off the ball on every beat (the auto-dribble's tempo)
          const p = m.who, b = p.ball ? (anime.world?.balls || []).find((x) => x.heldBy === p) : null, at = b ? { x: b.x, y: b.y, z: b.z || 2 } : { ...chestOf(p), z: 2 };
          const s = W2S(at.x, at.y, at.z), r = Math.round(3 + 7 * (1 - k));
          for (const sd of [-1, 1]) for (let j = -2; j <= 2; j++) px(c, s.x + sd * r, s.y + j * 2, j % 2 ? C.cyan : C.pink, 0.8 * k);
        } else if (m.kind === 'beam' && m.at) {
          // a column of light straight up from him, its edges cyan, white at the core
          const a = W2S(m.at.x, m.at.y, 0), top = W2S(m.at.x, m.at.y, 30), kk = 1 - u, w = Math.round(2 + 5 * kk);
          px(c, a.x - w - 1, top.y, C.cyan, 0.5 * kk, 1, a.y - top.y); px(c, a.x + w, top.y, C.cyan, 0.5 * kk, 1, a.y - top.y);
          px(c, a.x - w, top.y, C.pink, 0.35 * kk, 2 * w, a.y - top.y); px(c, a.x - 1, top.y, '#ffffff', 0.9 * kk, 2, a.y - top.y);
        }
      }
      // the groove / encore buffs: a small lit tick under the feet of the one carrying them
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p)) continue;
        if (has(p, BEAM_SPEED) || has(p, GROOVE)) { const s = W2S(p.pos.x, p.pos.y, 0); px(c, s.x - 3, s.y + 3, has(p, BEAM_SPEED) ? C.cyan : C.pink, 0.4 + 0.4 * k, 6, 1); }
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'popstar air'); }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `popstar fx ${type}`); } });
  const offs = [
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('popstar.') && e.who?.isPlayer) sfx('popstar.whiff', e.who, { v: 0.35 }); }),
  ];
  sync();
  return { recs, marks, off: () => { ultOff?.(); offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); marks.length = 0; } };
}
