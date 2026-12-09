// SKARP presentation (request 13 s.18 "Visual identity"; docs/anime/skarp.md). The request proposes yellow lightning,
// white-hot cores, orange impact flashes and black contours; the footage watched (docs/research/bbz-styles4-skarp.md)
// reads whiter and bluer, so the bolts are white at the core, yellow-white in the glow, an orange edge on impacts and a
// thin cyan fleck - with a dark contour under every forceful bolt (fx/lightning.js `dark`) so they read on any floor.
// Lightning, pressure rings, white streaks, sparks, afterimages of the real player: no creatures, no faces, no drawn
// figures. PapayaVision is warm orange with thin geometric targeting lines. Every move is drawn from the 'skarp:*'
// events (exact sim positions). Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C } from './config.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H } from '../../anim/pose.js';
const NOLOOK = 'skarp.papaya.noLook';                                    // (index.js's status id)

const TAU = Math.PI * 2;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const rimAt = (h) => (h?.rimCenter ? h.rimCenter() : h ? { x: h.x, y: h.y, z: 10 } : null);
const BOLT = ['#ffffff', C.yellow, C.orange];                            // core, colour, glow
const COLD = ['#ffffff', C.cyan, C.yellow];                               // the footage's whiter, bluer bolt
// Skarp's impact frame: black, the real player's silhouette white-hot, yellow speed lines
const FRAME = { bg: C.black, silCol: '#ffffff', lines: { n: 20, col: C.yellow, inner: 0.32 } };
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('skarp.spark', { kind: 'spark', colors: ['#ffffff', C.yellow, C.cyan], core: '#ffffff', life: [0.1, 0.22], size: [0.02, 0.04], speed: [4, 9], up: [1, 4], gravity: 14, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('skarp.flash', { kind: 'flare', colors: ['#ffffff', C.yellow], core: '#ffffff', life: [0.05, 0.09], size: [0.35, 0.5], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('skarp.impact', { kind: 'flare', colors: ['#ffffff', C.orange], core: '#ffffff', life: [0.06, 0.1], size: [0.26, 0.36], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('skarp.shard', { kind: 'poly', sides: 3, colors: [C.black, C.steel], life: [0.25, 0.45], size: [0.05, 0.09], speed: [3, 7], up: [1.5, 4], gravity: 14, spin: [8, 16], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('skarp.ring', { kind: 'shock', colors: ['#ffffff', C.yellow, C.orange], core: '#ffffff', life: [0.14, 0.2], size: [0.7, 1.0], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('skarp.press', { kind: 'fring', gaps: 10, colors: ['#ffffff', C.cyan, C.steel], core: '#ffffff', life: [0.18, 0.26], size: [0.5, 0.8], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('skarp.dust', { kind: 'smoke', colors: ['#7b7f8a', '#3e414a'], life: [0.25, 0.45], size: [0.16, 0.36], speed: [1, 2.6], dir: 'radial', up: [0.2, 0.6], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('skarp.streak', { kind: 'streak', colors: ['#ffffff', C.cyan, C.yellow], life: [0.08, 0.14], len: [0.9, 1.6], speed: [14, 22], dir: 'with', spread: 0.12, up: [-0.3, 0.3], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('skarp.ghost', { kind: 'afterimage', colors: ['#dff6ff'], life: [0.12, 0.2], alphaMax: 0.45 });
  defineV('skarp.papaya', { kind: 'flare', colors: [C.papayaPale, C.papaya], core: '#ffffff', life: [0.08, 0.12], size: [0.22, 0.3], alpha: 'spikeFade', blend: 'add', layer: 'air' });
}

// ------------------------------------------------------------ poses (on the real player; presentation only)
// the slap: the strong hand drawn back at the antic, then thrown flat across at hip height
definePose('skarp.slap', { in: 0.02, out: 0.1, dur: 0.3, at(p, u, t, o, P) {
  const k = Math.min(1, u * 2.2);
  H(P, 1, 0.15 + 0.85 * k, 0.9 - 1.5 * k, 0.55, 1, 0);
  P.crouch = 0.35; P.twist = 0.45 - 0.9 * k; P.lf = 0.35 * k;
} });
// the no-look: the body squared to the rim, the head turned away (PapayaVision's look, no face is drawn)
definePose('skarp.noLook', { in: 0.04, out: 0.12, dur: 0.5, at(p, u, t, o, P) { P.turn = 0.85; P.nod = -0.1; } });
// the crouch before a burst (Thunder Swarm, the clap's gather)
definePose('skarp.coil', { in: 0.02, out: 0.06, dur: 0.12, at(p, u, t, o, P) { P.crouch = 0.85; P.lf = 0.3; P.nod = 0.3; } });

function auraProfile(zone) {
  return {
    id: zone ? 'skarp.papaya' : 'skarp', blend: 3, restrain: 2.2, style: 'skarp', palette: C, awakened: false,
    clocks: { fast: 6, med: 1.4, slow: 0.3, slowDepth: 0.12, expand: 0.04 },
    base: {
      outline: { cols: zone ? [C.papaya, C.papayaPale] : [C.cyan, '#ffffff'], thick: [0.15, 0.35], pulse: 0.7, protrude: [1, 2], alpha: [0.35, 0.85], add: true },
      tongues: [],
      light: { col: zone ? C.papaya : C.cyan, r: [0.9, 1.3], k: [0.05, 0.14] },
    },
    comps: [{ type: 'pressureDisc', r: [0.5, 0.7], col: C.black, col2: zone ? C.papaya : C.steel, density: [0.2, 0.4] }],
    trail: { style: 'blade', joint: 'feet', cols: ['#ffffff', C.cyan, C.yellow], core: '#ffffff', width: 0.1, life: 0.16, minSpeed: 8, maxSpeed: 20, k: [0.3, 1] },
    motion: { tear: { thr: 3, minSpeed: 12, every: 0.2, acts: [{ v: 'skarp.ghost', n: 1 }] } },
    react: { takeoff: [{ v: 'skarp.press', scale: 0.7 }], land: [{ v: 'skarp.dust', n: 2 }] },
    impacts: {},
  };
}

// ------------------------------------------------------------ pixel helpers (screen pixels)
const px = (c, x, y, col, a = 1, w = 1, h = 1) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(x, y, w, h); };
function line(c, a, b, col, alpha, w = 1, dash = 0) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
  c.globalAlpha = alpha; c.fillStyle = col;
  for (let i = 0; i <= n; i++) { if (dash && Math.floor(i / dash) % 2) continue; c.fillRect(Math.round(a.x + (b.x - a.x) * i / n) - (w >> 1), Math.round(a.y + (b.y - a.y) * i / n) - (w >> 1), w, w); }
}
function floorRing(c, x, y, r, col, a, dash = 0, rot = 0) {
  const n = Math.max(12, Math.round(r * PPF * 2.4));
  c.globalAlpha = a; c.fillStyle = col;
  for (let i = 0; i < n; i++) { if (dash && Math.floor((i + rot) / dash) % 2) continue; const t = (i / n) * TAU, s = W2S(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.62, 0); c.fillRect(s.x, s.y, 1, 1); }
}
// a thin geometric reticle (PapayaVision's targeting): a dashed square turned 45 degrees with four ticks
function reticle(c, s, r, col, a, rot = 0) {
  const P = [0, 1, 2, 3].map((i) => ({ x: s.x + Math.round(Math.cos(rot + i * TAU / 4) * r), y: s.y + Math.round(Math.sin(rot + i * TAU / 4) * r * 0.62) }));
  for (let i = 0; i < 4; i++) line(c, P[i], P[(i + 1) % 4], col, a, 1, 2);
  for (const q of P) px(c, q.x - 1, q.y, col, a, 3, 1);
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v?.y ?? 0, v?.x ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? null, p?.pos?.y ?? null, o); } catch { /* (no audio) */ } };
  const say = (p, text, pal = [C.yellow, C.orange], z = 7.5) => { if (!text) return; try { fx.label?.(text, p.pos.x, p.pos.y, z, { pal, follow: p }); } catch { /* */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const mine = (p) => p === anime.player;
  const handOf = (p) => (p.J?.hand?.[1] ? p.J.hand[1] : { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 3.2 });
  const shake = (a, d) => { try { fx.shake?.(a, d); } catch { /* */ } };
  // a forceful bolt: white-hot core, yellow / cyan glow, the dark contour under it
  const bolt = (a, b, o = {}) => { try { return fx.bolt(a, b, { cols: BOLT, dark: C.black, w: 2, life: [0.08, 0.16], regen: [0.03, 0.06], branches: [1, 3], disp: 0.2, layer: 'air', ...o }); } catch { return null; } };
  const arcs = (p, n, o = {}) => { try { fx.arcs(p, { n, cols: COLD, w: 1, life: [0.05, 0.1], ...o }); } catch { /* */ } };
  const crawl = (x, y, o = {}) => { try { fx.crawl(x, y, { cols: BOLT, dark: C.black, n: 4, len: 3.5, layer: 'ground', ...o }); } catch { /* */ } };
  const strike = (x, y, o = {}) => { try { fx.strike(x, y, { cols: COLD, dark: C.black, ...o }); } catch { /* */ } };
  // a directional fan of bolts out of a point along dir (the slap's release, the clap's arrival)
  const fan = (A, dir, n, len, spread = 0.9, cols = BOLT) => { for (let i = 0; i < n; i++) { const d = dir + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0); bolt(A, { x: A.x + Math.cos(d) * len, y: A.y + Math.sin(d) * len, z: (A.z || 0) + (i % 2 ? 0.6 : -0.3) }, { cols, w: i === (n >> 1) ? 3 : 2 }); } };

  const recs = new Map();
  const PROF = { base: auraProfile(false), zone: auraProfile(true) };
  let crackleT = 0;
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, zone = !!st?.zone?.active;
      if (!r) { r = { au: null, zone: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.zone !== zone) { r.au?.detach?.(); r.au = v3.aura(p, zone ? PROF.zone : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.zone = zone; }
      r.au?.setLevel?.(zone ? 'max' : (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('skarp.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
    // the rest crackle: now and then one short thin arc jumps on him (sim time, so it pauses with the game)
    const t = now();
    if (t - crackleT > 0.9) { crackleT = t; for (const p of recs.keys()) if (seen(p) && !p.down) arcs(p, 1, { r: 0.9 }); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'skarp fx sync'); } });

  const ghosts = new Map();
  const ghostOn = (p, dur, max = 4, every = 0.03) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col: '#dff6ff', every, life: 0.2, alpha: 0.45, dur, max })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // short-lived drawings (sim time): streak (the dash's thin white line), path (the clap's scorched lane), press
  // (a pressure ring), aim (PapayaVision's targeting line to the rim)
  const marks = [];
  const mark = (m) => marks.push({ t0: now(), ...m });

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    if (!seen(p)) return;
    switch (e.type) {
      case 'skarp:lightningSlap':
        if (S === 'antic') { pose(p, 'skarp.slap', 0.34); arcs(p, 3, { r: 0.7 }); sfx('skarp.charge', p, { v: 0.6 }); }
        else if (S === 'approach') { ghostOn(p, 0.22, 3); v3.speedLines(pt(e.at, 1.4), { dir: ang(e.dir), n: 7, col: '#ffffff', core: C.cyan }); sfx('skarp.zip', p, { v: 0.7 }); }
        else if (S === 'swing') { const Hd = handOf(p); fan({ x: Hd.x, y: Hd.y, z: Hd.z }, ang(e.dir), 3, 3.2, 0.7); }
        else if (S === 'contact') {
          ghostOff(p);
          const V = pt(e.victimAt || e.at, 3), d = ang(e.dir);
          cx.play([{ v: 'skarp.flash', n: 1 }, { v: 'skarp.impact', n: 1 }, { v: 'skarp.spark', n: 14 }, { v: 'skarp.shard', n: 6 }], V);
          fan(V, d, 4, 4.5, 1.1);
          if (e.victimAt) { crawl(e.victimAt.x, e.victimAt.y, { dir: d, n: 3 }); mark({ kind: 'press', at: pt(e.victimAt), r: 3.2, life: 0.35 }); }
          try { v3.impactFrame(V, p, { dur: 0.06, frame: FRAME }); } catch { /* */ }
          shake(3, 0.18); sfx('skarp.crack', p, { v: 1 });
        } else if (S === 'whiff' || S === 'refused') { ghostOff(p); cx.play([{ v: 'skarp.spark', n: 5 }], pt(e.at, 3)); sfx('skarp.fizzle', p, { v: 0.5 }); }
        break;
      case 'skarp:thunderSwarm':
        if (S === 'crouch') { pose(p, 'skarp.coil', e.dur || 0.1); arcs(p, 4, { r: 0.8 }); mark({ kind: 'press', at: A, r: 2.2, life: 0.25 }); cx.play([{ v: 'skarp.press', n: 1 }], A); sfx('skarp.charge', p, { v: 0.8 }); }
        else if (S === 'burst') {
          ghostOn(p, 0.22, 4);
          if (e.to) mark({ kind: 'streak', from: pt(e.at), to: pt(e.to), life: 0.35, cold: e.n === 2 });
          cx.play([{ v: 'skarp.flash', n: 1, z: 2 }, { v: 'skarp.dust', n: 2 }], A);
          crawl(A.x, A.y, { dir: ang(e.dir) + Math.PI, n: 2, len: 2.5 });
          v3.speedLines(pt(e.at, 1.4), { dir: ang(e.dir), n: 9, col: '#ffffff', core: C.yellow });
          sfx(e.n === 2 ? 'skarp.crack' : 'skarp.zip', p, { v: e.n === 2 ? 0.8 : 0.9 });
        } else if (S === 'cut') { cx.play([{ v: 'skarp.spark', n: 8, z: 1 }, { v: 'skarp.dust', n: 2 }], A); crawl(A.x, A.y, { n: 2, len: 2 }); sfx('skarp.zip', p, { v: 0.7 }); }
        else if (S === 'end') { ghostOff(p); arcs(p, 2, { r: 0.8 }); }
        break;
      case 'skarp:rumbleAndFlash':
        if (S === 'gather') { arcs(p, 4, { r: 0.8 }); cx.play([{ v: 'skarp.press', n: 1 }], A); sfx('skarp.charge', p, { v: 0.8 }); }
        else if (S === 'layup') { ghostOn(p, 0.5, 3, 0.04); const R = pt(rimAt(e.hoop)); if (R) bolt(pt(p, 4), R, { cols: COLD, w: 2 }); sfx('skarp.zip', p, { v: 0.9 }); }
        else if (S === 'shot') { const R = pt(rimAt(e.hoop)); cx.play([{ v: 'skarp.flash', n: 1, z: 6 }, { v: 'skarp.spark', n: 8, z: 6 }], A); if (R) mark({ kind: 'aim', who: p, to: R, col: C.yellow, life: 0.5 }); sfx('skarp.crack', p, { v: 0.8 }); }
        else if (S === 'score' || S === 'rim') { ghostOff(p); const R = pt(rimAt(e.hoop)) || A; if (S === 'score') { strike(R.x, R.y + 0.1, { h: 30 }); cx.play([{ v: 'skarp.flash', n: 1 }, { v: 'skarp.spark', n: 12 }], R); shake(2, 0.15); sfx('skarp.thunder', p, { v: 1 }); } }
        else if (S === 'blocked') ghostOff(p);
        break;
      case 'skarp:dash':
        if (S === 'antic') { cx.play([{ v: 'skarp.flash', n: 1, z: 2 }], A); sfx('skarp.charge', p, { v: 0.6 }); }
        else if (S === 'dash') {
          ghostOn(p, (e.dur || 0.28) + 0.05, 4, 0.025);
          const F = pt(e.at, 0.15), T = pt(e.to, 0.15);
          mark({ kind: 'streak', from: F, to: T, life: 0.45, cold: true });
          // thin yellow branches off the white line, a few along it
          for (let i = 1; i <= 3; i++) { const k = i / 4, B = { x: F.x + (T.x - F.x) * k, y: F.y + (T.y - F.y) * k, z: 0.6 }; const d = ang({ x: T.x - F.x, y: T.y - F.y }) + (i % 2 ? 1.9 : -1.9); bolt(B, { x: B.x + Math.cos(d) * 1.6, y: B.y + Math.sin(d) * 1.6, z: 1.4 }, { w: 1, branches: [0, 1] }); }
          v3.speedLines(pt(e.at, 1.4), { dir: ang(e.dir), n: 12, col: '#ffffff', core: C.cyan });
          sfx('skarp.dash', p, { v: 1 });
        } else if (S === 'end') { ghostOff(p); cx.play([{ v: 'skarp.dust', n: 3 }, { v: 'skarp.spark', n: 5 }], A); }
        else if (S === 'layup') { cx.play([{ v: 'skarp.flash', n: 1, z: 4 }, { v: 'skarp.spark', n: 8, z: 4 }], A); const R = pt(rimAt(e.hoop)); if (R) bolt(pt(p, 4), R, { cols: COLD }); sfx('skarp.zip', p, { v: 0.9 }); }
        else if (S === 'score') { ghostOff(p); const R = pt(rimAt(e.hoop)) || A; strike(R.x, R.y + 0.1, { h: 30 }); cx.play([{ v: 'skarp.flash', n: 1 }, { v: 'skarp.spark', n: 12 }], R); shake(2, 0.15); sfx('skarp.thunder', p, { v: 1 }); }
        break;
      case 'skarp:thunderClap':
        if (S === 'gather') { pose(p, 'skarp.coil', (e.dur || 0.08) + 0.04); arcs(p, 5, { r: 0.9 }); mark({ kind: 'press', at: A, r: 2.6, life: 0.3 }); sfx('skarp.charge', p, { v: 1 }); }
        else if (S === 'flash') {
          // the clap: a white-hot flash where he stood, the dark shards and a pressure ring
          cx.play([{ v: 'skarp.flash', n: 1, z: 3 }, { v: 'skarp.impact', n: 1, z: 3 }, { v: 'skarp.shard', n: 5, z: 2 }, { v: 'skarp.ring', n: 1 }], A);
          ghostOn(p, 0.25, 4, 0.02); shake(3, 0.14); sfx('skarp.clap', p, { v: 1 });
        } else if (S === 'path' && e.to) {
          const F = pt(e.at), T = pt(e.to);
          // the long path bolt along the line he travels, a white lane on the floor under it
          bolt({ x: F.x, y: F.y, z: 2.6 }, { x: T.x, y: T.y, z: 2.6 }, { w: 3, disp: 0.12, branches: [2, 4], stretch: 0.5, life: [0.16, 0.24] });
          mark({ kind: 'streak', from: F, to: T, life: 0.6, cold: false, wide: true });
          sfx('skarp.thunder', p, { v: 0.9 });
        } else if (S === 'interrupt') { const V = pt(e.victim || e.at, 3); cx.play([{ v: 'skarp.flash', n: 1 }, { v: 'skarp.ring', n: 1 }], V); try { v3.impactFrame(V, p, { dur: 0.07, frame: FRAME }); } catch { /* */ } }
        else if (S === 'take') {
          ghostOff(p);
          const V = pt(e.victimAt || e.at, 3);
          cx.play([{ v: 'skarp.impact', n: 1 }, { v: 'skarp.spark', n: 12 }, { v: 'skarp.shard', n: 4 }], V);
          fan(pt(p, 3), ang({ x: V.x - p.pos.x, y: V.y - p.pos.y }), 3, 3, 0.9);
          if (e.victimAt) crawl(e.victimAt.x, e.victimAt.y, { n: 3 });
          shake(3, 0.16); sfx('skarp.crack', p, { v: 1 });
        } else if (S === 'whiff') { ghostOff(p); cx.play([{ v: 'skarp.spark', n: 5 }, { v: 'skarp.dust', n: 2 }], A); sfx('skarp.fizzle', p, { v: 0.6 }); }
        break;
      case 'skarp:papaya':
        if (S === 'on') { if (mine(p)) say(p, e.toast, [C.papayaPale, C.papaya], 8); cx.play([{ v: 'skarp.papaya', n: 1, z: 3 }, { v: 'skarp.ring', n: 1 }], A); sfx('skarp.papaya', p, { v: 0.9 }); }
        else if (S === 'noLook') { pose(p, 'skarp.noLook', 0.6); cx.play([{ v: 'skarp.papaya', n: 1, z: 6 }], A); sfx('skarp.click', p, { v: 0.8 }); }
        else if (S === 'ankle') { const V = pt(e.victimAt || e.at, 1); cx.play([{ v: 'skarp.papaya', n: 1 }, { v: 'skarp.spark', n: 6 }], V); mark({ kind: 'lock', who: p, victim: e.victim, life: 0.5 }); sfx('skarp.click', p, { v: 1 }); }
        break;
      default: break;
    }
  });

  // the floor: pressure rings, the white streaks, PapayaVision's warm ring and targeting
  anime.hooks.draw.ground?.push?.((c) => {
    try {
      const t = now();
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p) || !p.anime?.zone?.active) continue;
        const k = 0.5 + 0.5 * Math.sin(t * 5);
        floorRing(c, p.pos.x, p.pos.y, 2.0 + 0.3 * k, C.papaya, 0.45 + 0.25 * k, 3, Math.floor(t * 8));
      }
      for (const m of marks) {
        const u = (t - m.t0) / m.life;
        if (u < 0 || u > 1) continue;
        if (m.kind === 'press' && m.at) { floorRing(c, m.at.x, m.at.y, m.r * (0.4 + 0.6 * u), C.black, 0.5 * (1 - u), 0); floorRing(c, m.at.x, m.at.y, m.r * (0.4 + 0.6 * u) + 0.15, '#ffffff', 0.6 * (1 - u), 4); }
        else if (m.kind === 'streak' && m.from && m.to) {
          const a = W2S(m.from.x, m.from.y, 0), b = W2S(m.to.x, m.to.y, 0), kk = 1 - u;
          line(c, { x: a.x, y: a.y + 1 }, { x: b.x, y: b.y + 1 }, C.black, 0.35 * kk, m.wide ? 3 : 2);
          line(c, a, b, m.cold ? C.cyan : C.yellow, 0.5 * kk, m.wide ? 2 : 1);
          line(c, a, b, '#ffffff', 0.9 * kk, 1);
        }
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'skarp ground'); }
  });
  // the air: PapayaVision's thin aim line to the rim and the reticle on a defender whose ankles go
  anime.hooks.draw.air.push((c) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) {
        const m = marks[i], u = (t - m.t0) / m.life;
        if (u > 1 || u < -0.5 || (m.who && !anime.world.athletes.includes(m.who))) { marks.splice(i, 1); continue; }
        if (m.who && !seen(m.who)) continue;
        if (m.kind === 'aim' && m.to) { const a = W2S(m.who.pos.x, m.who.pos.y, (m.who.z || 0) + 6), b = W2S(m.to.x, m.to.y, m.to.z || 10); line(c, a, b, m.col || C.papaya, 0.7 * (1 - u), 1, 3); reticle(c, b, 1.2 * PPF, m.col || C.papaya, 0.8 * (1 - u), t * 3); }
        else if (m.kind === 'lock' && m.victim) { const v = m.victim, s = W2S(v.pos.x, v.pos.y, 3); reticle(c, s, (1.6 - 0.6 * u) * PPF, C.papaya, 0.9 * (1 - u), -t * 4); }
      }
      // PapayaVision in his hands from the arc: the targeting line to the rim he does not look at
      for (const p of anime.world.athletes) {
        if (!isMe(p) || !seen(p) || !p.ball || !(p.anime?.statuses || []).some((s) => s.id === NOLOOK)) continue;
        const h = layer.engine?.attackHoop?.(p), R = rimAt(h);
        if (!R) continue;
        const a = W2S(p.pos.x, p.pos.y, (p.z || 0) + 5.5), b = W2S(R.x, R.y, R.z ?? 10), k = 0.5 + 0.5 * Math.sin(t * 6);
        line(c, a, b, C.papaya, 0.25 + 0.2 * k, 1, 4);
        reticle(c, b, 0.9 * PPF, C.papayaPale, 0.5 + 0.3 * k, t * 2);
      }
      c.globalAlpha = 1;
    } catch (e) { layer.report?.(e, 'skarp air'); }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `skarp fx ${type}`); } });
  const offs = [
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('skarp.') && e.who?.isPlayer) sfx('skarp.fizzle', e.who, { v: 0.35 }); }),
  ];
  sync();
  return { recs, marks, off: () => { offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); marks.length = 0; } };
}
