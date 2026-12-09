// NINJA presentation (request 13 s.19 "Visual identity"; docs/anime/ninja.md): chakra orange, gold, a white core,
// crimson accents, charcoal. Layered white smoke for the copies (never one opaque disc), thin orange streaks, a blue
// swirl for Ninja Step, energy tails drawn as lagging chains rooted on the REAL player (the 'ninja.tails' prop kind -
// tapered, each tail on its own clock: no two move in step). No fox, no creature, no face. Every move is drawn from
// the 'ninja:*' events (exact sim positions) through the cue registry. Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C } from './config.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H } from '../../anim/pose.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';

const HAND = 1.9, HEAD = 3.4, CHEST = 2.6, TAU = Math.PI * 2;
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('ninja.mote', { kind: 'spark', colors: [C.gold, C.orange, C.core], core: '#ffffff', life: [0.2, 0.38], size: [0.02, 0.035], speed: [0.2, 0.5], up: [1, 2.2], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('ninja.smoke', { kind: 'smoke', colors: [C.smoke, '#cfc8bc', '#fffaf0'], life: [0.25, 0.65], size: [0.25, 0.55], speed: [0.6, 2.2], dir: 'radial', up: [0.4, 1.2], alpha: 'fadeOut', layer: 'air' });
  defineV('ninja.smokeIn', { kind: 'smoke', colors: [C.charcoal, '#4a4440', C.smoke], life: [0.16, 0.24], size: [0.3, 0.5], speed: [-3.5, -2], dir: 'radial', up: [0.2, 0.6], alpha: 'fadeOut', layer: 'air' });
  defineV('ninja.ember', { kind: 'spark', colors: ['#ffffff', C.gold, C.orange, C.crimson], life: [0.15, 0.3], size: [0.02, 0.04], speed: [2, 6], up: [1, 4], gravity: 10, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('ninja.flash', { kind: 'flare', colors: ['#ffffff', C.core, C.gold], core: '#ffffff', life: [0.07, 0.11], size: [0.28, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('ninja.blue', { kind: 'flare', colors: ['#ffffff', C.blue], core: '#ffffff', life: [0.1, 0.16], size: [0.25, 0.35], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('ninja.swirl', { kind: 'fring', gaps: 3, colors: ['#ffffff', C.blue, '#3a78c0'], core: '#ffffff', life: [0.2, 0.28], size: [0.3, 0.45], w: 0.014, spin: [8, 12], alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('ninja.floor', { kind: 'shock', colors: ['#ffffff', C.gold, C.orange], core: '#ffffff', life: [0.14, 0.2], size: [0.45, 0.6], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('ninja.ring', { kind: 'fring', gaps: 6, colors: ['#ffffff', C.gold, C.orange, C.crimson], core: '#ffffff', life: [0.3, 0.38], size: [1.0, 1.3], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('ninja.streak', { kind: 'streak', colors: ['#ffffff', C.gold, C.orange], life: [0.1, 0.18], len: [0.6, 1.0], speed: [8, 13], dir: 'with', spread: 0.2, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('ninja.stun', { kind: 'fring', gaps: 5, colors: ['#ffffff', C.orange, C.crimson], core: '#ffffff', life: [0.36, 0.46], size: [0.4, 0.5], w: 0.02, spin: [3, 5], alpha: 'fadeOut', layer: 'air' });
  defineV('ninja.fire', { kind: 'smoke', colors: [C.orange, C.crimson, C.gold], life: [0.2, 0.4], size: [0.2, 0.4], speed: [1, 3], dir: 'radial', up: [1, 2.5], alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('ninja.slash', { kind: 'streak', colors: ['#ffffff', C.crimson, '#7a1416'], life: [0.12, 0.2], len: [1.4, 2.2], speed: [16, 22], dir: 'with', spread: 0.05, up: [-0.3, 0.3], alpha: 'fadeOutFast', blend: 'add', layer: 'air' });
  defineV('ninja.ghost', { kind: 'afterimage', colors: [C.orange], life: [0.2, 0.3], alphaMax: 0.45 });
}

// ------------------------------------------------------------ poses (on the real player; presentation only)
// the Ninja Run: leaning far forward, both arms swept straight back, low and quick
definePose('ninja.run', { in: 0.12, out: 0.2, dur: 6, at(p, u, t, o, P) {
  P.crouch = 0.35; P.lf = 0.75; P.nod = 0.15; P.twist = 0.05 * Math.sin(t * 16);
  H(P, 1, -1.1, 0.45, -0.2, 1, 2);
  H(P, -1, -1.1, -0.45, -0.2, 1, 2);
} });
// the gather before Clone Blitz / the Tail Bomb charge: low, the hands together at the chest (no symbol drawn)
definePose('ninja.gather', { in: 0.05, out: 0.12, dur: 0.4, at(p, u, t, o, P) {
  P.crouch = 0.6; P.lf = 0.3; P.wide = 0.4;
  H(P, 1, 0.7, -0.1, -0.6, 1, 2);
  H(P, -1, 0.7, 0.1, -0.6, 1, 2);
} });

// ------------------------------------------------------------ the tails (the 'ninja.tails' prop kind)
// Each tail is a chain of points rooted on the anchor at his back: every point chases a target set by its parent's
// angle (its own sway clock: frequency and phase from the tail's index, so no two tails move in step) and lags behind
// it, so the tail trails the body when he moves. Drawn tapered (thick at the root), the tip in the second colour.
const chains = new Map();   // `${form.uid}|${prop.id}|${k}` -> { pts, t }
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
function pxLine(c, x0, y0, x1, y1, w) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), r = Math.max(1, Math.round(w));
  for (let i = 0; i <= n; i++) { const k = i / n; c.fillRect(Math.round(x0 + (x1 - x0) * k - r / 2), Math.round(y0 + (y1 - y0) * k - r / 2), r, r); }
}
export function drawTails(c, X, Y, pr, { p, t, form }) {
  const n = pr.n || 1, segs = n > 3 ? 7 : 6, L = ((pr.h ?? 3) * PPF) / segs, back = Math.cos(p.facing || 0) >= 0 ? -1 : 1;
  for (let k = 0; k < n; k++) {
    const key = `${form?.uid ?? 0}|${pr.id}|${k}`, h = hash(key);
    let S = chains.get(key);
    if (!S) { S = { pts: Array.from({ length: segs + 1 }, (_, i) => [X + back * i * L, Y]), t }; chains.set(key, S); }
    const dt = Math.min(0.1, Math.max(0, t - S.t)); S.t = t;
    const fan = n > 1 ? (k / (n - 1) - 0.5) * (n > 3 ? 2.4 : 1.4) : 0;
    const f = 1.1 + ((h % 97) / 97) * 1.6, ph = ((h >> 8) % 628) / 100, amp = 0.35 + ((h >> 16) % 30) / 100;
    const P = S.pts; P[0][0] = X; P[0][1] = Y;
    const follow = 1 - Math.exp(-dt * 14);
    for (let i = 1; i <= segs; i++) {
      const w = Math.sin(t * f * TAU * 0.5 + ph - i * 0.55) * amp * (i / segs);
      const a = Math.atan2(-0.75 + fan * 0.5, back * (1 - Math.abs(fan) * 0.25)) + fan * 0.35 + w;
      const tx = P[i - 1][0] + Math.cos(a) * L, ty = P[i - 1][1] + Math.sin(a) * L;
      P[i][0] += (tx - P[i][0]) * follow; P[i][1] += (ty - P[i][1]) * follow;
      const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], d = Math.hypot(dx, dy) || 1;
      P[i][0] = P[i - 1][0] + (dx / d) * L; P[i][1] = P[i - 1][1] + (dy / d) * L;
    }
    // (q14) chakra, not fur: a crimson edge, an orange body and a white-hot core that flickers along the length, and
    // the last segments break up into rising embers instead of ending in a tip (no tail shape, no creature)
    const w0 = (pr.px || 3) * Math.max(1, PPF / 8);
    for (let i = 1; i <= segs - 1; i++) {
      const taper = 1 - (i - 1) / segs, fl = 0.8 + 0.35 * Math.sin(t * 23 + i * 1.7 + k * 2.3), w = Math.max(1, w0 * taper * fl);
      c.globalAlpha = 0.85; c.fillStyle = C.crimson; pxLine(c, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], w + 1);
      c.fillStyle = pr.col || C.orange; pxLine(c, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], w);
      if (i < segs - 2) { c.fillStyle = i < 2 ? C.core : pr.col2 || C.gold; c.globalAlpha = 0.7; pxLine(c, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1], Math.max(1, w * 0.35)); }
    }
    const E = P[segs - 1], F2 = P[segs];
    for (let e = 0; e < 3; e++) {
      const u = ((t * 2.2 + e / 3 + k * 0.37) % 1), ex = E[0] + (F2[0] - E[0]) * (0.5 + u) + Math.sin(t * 9 + e * 2 + k) * 2, ey = E[1] + (F2[1] - E[1]) * (0.5 + u) - u * 6;
      c.globalAlpha = 0.9 * (1 - u); c.fillStyle = e ? C.gold : C.core; c.fillRect(Math.round(ex), Math.round(ey), 1, 1);
    }
    c.globalAlpha = 1;
  }
}

function auraProfile(awake) {
  const P = {
    id: awake ? 'ninja.awake' : 'ninja', blend: 3, restrain: 1.6, style: 'ninja', palette: C, awakened: awake,
    clocks: { fast: 8, med: 1.3, slow: 0.12, slowDepth: 0.14, expand: 0.05 },
    base: {
      outline: { cols: [C.crimson, C.orange], thick: [0.2, awake ? 0.7 : 0.45], pulse: 0.9, protrude: [1, awake ? 4 : 2], alpha: [0.5, 1], add: true },
      tongues: [],
      light: { col: C.orange, r: [1, 1.6], k: [0.08, 0.24] },
    },
    // (q14) the ATMOSPHERIC family: white smoke curling off him and, when he runs, his own real silhouette left behind
    // as charcoal shadow copies (the clones are afterimages, never drawn figures); under it a short tight chakra lick
    // at the feet. Idle almost nothing, awakened full.
    family: [
      { type: 'atmospheric', mist: null, smoke: { n: awake ? [1, 4] : [0, 2], rise: 1.3, col: C.smoke, w: 2, life: [0.6, 1.0] }, light: { col: C.orange, r: [0.9, 1.4], k: [0.04, awake ? 0.16 : 0.08] }, ghost: { col: '#2c2624', every: awake ? 0.07 : 0.12, life: awake ? 0.34 : 0.22, alpha: awake ? 0.6 : 0.4, minSpeed: awake ? 7 : 10 }, front: 0.4 },
      { type: 'flame', n: awake ? [2, 6] : [0, 3], h: [0.02, 0.35], r: 0.4, len: [0.35, awake ? 0.9 : 0.55], w: [1, 2], rise: 1.4, turb: 0.5, turbFreq: 3.2, lick: 0.6, rate: [1.6, 2.4], bend: 1.2, taper: 0.85, jag: 0.5, dissipate: 0.5, embers: 0.6, cols: [C.core, C.gold, C.orange, C.crimson], front: 0.3 },
    ],
    states: { idle: 0.25, walk: 0.4, sprint: 0.95, dribble: 0.55, awakened: 0.25 },
    comps: [{ type: 'emit', def: 'ninja.mote', rate: [1, awake ? 6 : 3], at: 'feet', clock: 'med' }],
    trail: { style: 'smear', joint: 'feet', cols: [C.smoke, '#bdb6aa', C.charcoal], width: 0.12, life: 0.24, minSpeed: 8, maxSpeed: 16, k: [0.2, 0.8] },
    motion: { tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'ninja.ghost', n: 1 }] } },
    react: { takeoff: [{ v: 'ninja.floor', scale: 0.8 }], land: [{ v: 'ninja.floor', scale: 0.9 }] },
    impacts: {},
  };
  return P;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ultKit): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'ninja ult'); }
  const offProp = fx.v4?.registerProp?.('ninja.tails', drawTails);
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v.y ?? 0, v.x ?? 0);
  const sfx = (name, p, o = {}) => { try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const sfxAt = (name, a, o = {}) => { try { fx.sfx?.(name, a?.x ?? null, a?.y ?? null, o); } catch { /* */ } };
  const say = (p, text, pal = ['#ffffff', C.orange]) => { try { fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); } catch { /* */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const unpose = (p) => { try { anime.anim?.clearPose?.(p); } catch { /* */ } };

  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint'); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'ninja.clone';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('ninja.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
    // tail chains of forms that ended
    if (chains.size > 64) chains.clear();
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'ninja fx sync'); } });

  const ghosts = new Map();
  const ghostOn = (p, col, dur) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every: 0.05, life: 0.26, alpha: 0.42, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // the Tail Bomb sphere in flight: p -> { t0, dur, from, to }
  const bombs = new Map();
  const tn = () => performance.now() / 1000;
  // white smoke in layers: an inner flash, irregular puffs, small orange accents
  const smokeAt = (cx, a, n = 5) => cx.play([{ v: 'ninja.flash', n: 1, z: CHEST * 0.6 }, { v: 'ninja.smoke', n, z: 1.2 }, { v: 'ninja.ember', n: 3, z: 1.4 }], a);

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'ninja:cloneBlitz':
        if (S === 'gather') { pose(p, 'ninja.gather', 0.16); cx.play([{ v: 'ninja.floor', scale: 0.7 }], A); for (const c of e.clones || []) smokeAt(cx, pt(c), 4); sfx('ninja.puff', p, { v: 0.8 }); }
        else if (S === 'dash') { ghostOn(p, C.orange, 0.45); v3.speedLines(pt(p.pos, 1.0), { dir: ang(e.dir), n: 6, col: C.orange, core: '#ffffff' }); cx.play([{ v: 'ninja.streak', n: 4, z: 1.2 }], { ...A, dir: ang(e.dir) }); sfx('ninja.burst', p, { v: 0.8 }); }
        else if (S === 'pop') { ghostOff(p); for (const c of e.pops || []) { smokeAt(cx, pt(c), 6); cx.play([{ v: 'ninja.fire', n: 3, z: 1.2 }], pt(c)); } sfx('ninja.pop', p, { v: 0.8 }); }
        break;
      case 'ninja:ninjaStep':
        if (S === 'swirl') { cx.play([{ v: 'ninja.swirl', n: 2, z: HAND }, { v: 'ninja.blue', n: 1, z: HAND }], A); sfx('ninja.swirl', p, { v: 0.8 }); }
        else if (S === 'blink') { if (e.from) smokeAt(cx, pt(e.from), 5); cx.play([{ v: 'ninja.blue', n: 1, z: CHEST }, { v: 'ninja.swirl', n: 1, z: CHEST }], A); sfx('ninja.blink', p, { v: 0.8 }); }
        else if (S === 'score') { cx.play([{ v: 'ninja.ring' }, { v: 'ninja.ember', n: 8, z: 1 }], A); sfx('ninja.score', p, { v: 0.8 }); }
        break;
      case 'ninja:shadowBlock':
        if (S === 'vortex') { cx.play([{ v: 'ninja.smokeIn', n: 10, z: 1.2 }, { v: 'ninja.floor', scale: 0.6 }], A); sfx('ninja.vortex', p, { v: 0.8 }); }
        else if (S === 'block') {
          if (e.from) smokeAt(cx, pt(e.from), 5);
          smokeAt(cx, A, 4);
          if (e.ball) cx.play([{ v: 'ninja.flash', n: 1, z: 0 }, { v: 'ninja.streak', n: 3, z: 0 }, { v: 'ninja.ember', n: 6, z: 0 }], { ...pt(e.ball), dir: ang({ x: e.vel.vx, y: e.vel.vy }) });
          say(p, 'BLOCKED', ['#ffffff', C.crimson]);
          sfx('ninja.block', p, { v: 0.9 });
        } else if (S === 'whiff') sfx('ninja.whiff', p, { v: 0.4 });
        break;
      case 'ninja:shadowRelay':
        if (S === 'flash') { cx.play([{ v: 'ninja.flash', n: 1, z: CHEST }], A); sfx('ninja.blink', p, { v: 0.6 }); }
        else if (S === 'toss') {
          if (e.to) cx.play([{ v: 'ninja.blue', n: 1, z: 5 }, { v: 'ninja.smoke', n: 4, z: 5 }], pt(e.to));
          for (const q of e.passedAt || []) cx.play([{ v: 'ninja.fire', n: 5, z: CHEST }, { v: 'ninja.ember', n: 4, z: CHEST }], pt(q));
          ghostOn(p, C.orange, (e.t || 0.6) + 0.1);
          sfx('ninja.toss', p, { v: 0.8 });
        } else if (S === 'catch') { ghostOff(p); cx.play([{ v: 'ninja.blue', n: 1, z: HAND }, { v: 'ninja.smoke', n: 4, z: 2 }], A); sfx('ninja.catch', p, { v: 0.8 }); }
        else if (S === 'miss') { ghostOff(p); sfx('ninja.whiff', p, { v: 0.4 }); }
        break;
      case 'ninja:ninjaFade':
        if (S === 'back') { ghostOn(p, C.orange, 0.3); cx.play([{ v: 'ninja.floor', scale: 0.6 }], A); }
        else if (S === 'score') { cx.play([{ v: 'ninja.ring' }, { v: 'ninja.ember', n: 8, z: 1 }], A); sfx('ninja.score', p, { v: 0.8 }); }
        break;
      case 'ninja:shadowLaunch':
        if (S === 'launch') { cx.play([{ v: 'ninja.ring', scale: 0.8 }, { v: 'ninja.smoke', n: 5, z: 0.4 }, { v: 'ninja.ember', n: 6, z: 1 }], A); ghostOn(p, C.orange, 0.6); sfx('ninja.burst', p, { v: 0.9 }); }
        else if (S === 'score') { ghostOff(p); cx.play([{ v: 'ninja.ring' }, { v: 'ninja.fire', n: 6, z: 9 }], A); sfx('ninja.score', p, { v: 0.9 }); }
        break;
      case 'ninja:ninjaRun':
        if (S === 'on') { pose(p, 'ninja.run', e.dur || 6); cx.play([{ v: 'ninja.floor', scale: 0.6 }, { v: 'ninja.smoke', n: 3, z: 0.4 }], A); ghostOn(p, C.orange, e.dur || 6); sfx('ninja.run', p, { v: 0.7 }); }
        else if (S === 'off') { unpose(p); ghostOff(p); }
        break;
      case 'ninja:stealCutscene':
        if (S === 'slash') { if (e.from) smokeAt(cx, pt(e.from), 4); cx.play([{ v: 'ninja.slash', n: 3, z: CHEST }, { v: 'ninja.flash', n: 1, z: CHEST }], { ...A, dir: ang({ x: e.victimAt.x - A.x, y: e.victimAt.y - A.y }) }); sfx('ninja.slash', p, { v: 0.9 }); }
        else if (S === 'swarm') { if (e.victim) for (let i = 0; i < 4; i++) cx.play([{ v: 'ninja.smoke', n: 3, z: 1.2 }], { x: e.victim.pos.x + Math.cos(i * 1.57) * 4, y: e.victim.pos.y + Math.sin(i * 1.57) * 3.2, z: 0 }); sfx('ninja.puff', p, { v: 0.8 }); }
        else if (S === 'smash') { cx.play([{ v: 'ninja.ring' }, { v: 'ninja.fire', n: 8, z: CHEST }, { v: 'ninja.smoke', n: 6, z: 1 }], A); say(p, 'SMASH', ['#ffffff', C.crimson]); sfx('ninja.smash', p, { v: 1 }); }
        break;
      case 'ninja:tailDribble':
        if (S === 'on') { cx.play([{ v: 'ninja.ring', scale: 0.7 }, { v: 'ninja.ember', n: 8, z: 1.5 }], A); sfx('ninja.tails', p, { v: 0.8 }); }
        break;
      case 'ninja:nineTails':
        if (S === 'rise') { cx.play([{ v: 'ninja.smoke', n: 8, z: 1 }, { v: 'ninja.flash', n: 1, z: CHEST }], A); sfx('ninja.tails', p, { v: 1 }); }
        else if (S === 'on') cx.play([{ v: 'ninja.ring' }, { v: 'ninja.fire', n: 6, z: 2 }], A);
        else if (S === 'off') smokeAt(cx, A, 6);
        break;
      case 'ninja:tailBomb':
        if (S === 'charge') { pose(p, 'ninja.gather', 0.45); cx.play([{ v: 'ninja.smokeIn', n: 6, z: CHEST }], A); sfx('ninja.charge', p, { v: 0.9 }); }
        else if (S === 'fly') bombs.set(p, { t0: tn(), dur: e.dur || 0.4, from: { x: A.x, y: A.y, z: CHEST + 0.5 }, to: e.to });
        else if (S === 'burst') {
          bombs.delete(p);
          cx.play([{ v: 'ninja.ring', scale: 1.4 }, { v: 'ninja.fire', n: 10, z: 1.5 }, { v: 'ninja.smoke', n: 6, z: 1 }, { v: 'ninja.flash', n: 1, z: 1.5 }], A);
          for (const q of e.victimsAt || []) cx.play([{ v: 'ninja.stun', n: 1, z: HEAD + 0.4 }], pt(q));
          sfxAt('ninja.boom', A, { v: 1 });
        }
        break;
      case 'ninja:clone':
        if (S === 'copy') { smokeAt(cx, A, 4); sfxAt('ninja.puff', A, { v: 0.6 }); }
        else if (S === 'on') cx.play([{ v: 'ninja.ring', scale: 0.6 }], A);
        break;
      default: break;
    }
  });

  // the Tail Bomb sphere: a pixel ball of red-black energy with an orange rim, flying ahead
  anime.hooks.draw.air?.push?.((c) => {
    if (!bombs.size) return;
    const t = tn();
    for (const [p, d] of [...bombs]) {
      const k = Math.min(1, (t - d.t0) / Math.max(0.05, d.dur));
      if (t - d.t0 > 1.5 || !d.to) { bombs.delete(p); continue; }
      const x = d.from.x + (d.to.x - d.from.x) * k, y = d.from.y + (d.to.y - d.from.y) * k, z = d.from.z + ((d.to.z ?? 3) - d.from.z) * k;
      const X = Math.round(x * PPF), Y = Math.round((y - z * HZ) * PPF), r = Math.max(3, Math.round(PPF * 0.9));
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const q = Math.hypot(dx, dy) / r;
        if (q > 1) continue;
        c.fillStyle = q > 0.8 ? C.orange : q > 0.5 ? C.crimson : (dx + dy) % 2 ? C.charcoal : '#5a1010';
        c.fillRect(X + dx, Y + dy, 1, 1);
      }
    }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `ninja fx ${type}`); } });
  const offs = [
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('ninja.') && e.who?.isPlayer) sfx('ninja.whiff', e.who, { v: 0.35 }); }),
  ];
  sync();
  return { recs, off: () => { ultOff?.(); offCues(); offProp?.(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); bombs.clear(); chains.clear(); } };
}
