// CYBER presentation (request 12 §10 "VFX"): the fx2 'cyber' aura (a thin cyan rim, a few digital pixels; awakened:
// cyan-yellow and brighter), the Shock Zone look on whoever wears it, the 'cyber' cue handler (fx3 registry: a borrowed
// move keeps these effects), the poses on the real bodies (the implant brace, the launch, the sprinter's start, the
// reach, the Moon's brace) and the draw hooks: every acquired implant on its own limb (a graphite plate along the
// forearm or shin with a cyan circuit line and a lit joint - two arms, two legs, each visible), the implant scan
// (cyan lines over the limb, fragments assembling, the attach flash), the Projectile's charge rings and recoil streaks,
// the dashes' afterimages with RGB separation and floor sparks, Mine's target brackets and streak, Try Me's thin
// digital perimeter (and its collapse), the Moon's armoured limbs (every implant, brighter, flickering before the crash),
// Hyperthought's colour separation with the frozen marks, and the PSYCHO meter: under every Cyber on the court, and as
// a bar beside the HUD for your own athlete. Pixel art only: plates, lines, rings, squares - never a face, eyes, a drawn
// robot or a surgical picture. Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { pixelText } from '../../../render/pixelfont.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, H } from '../../anim/pose.js';
import { ID, IDS, LIMBS, isArm, PALETTE as C, PSY, TRY, MOON, HYPER } from './config.js';
import { psychoOf, recOf } from './index.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const bump = (u) => Math.sin(Math.PI * clamp(u, 0, 1));
const HOT = '#f6ffb0';

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('cyber.spark', 'spark', { colors: [C.white, C.cyan, C.yellow], speed: [2, 6] });
  defineMat('cyber.dust', 'dust', { colors: ['#9fb3c2', '#5f6f7c'] });
  defineV('cyber.pix', { kind: 'shard', colors: [C.cyan, C.yellow, C.white, C.magenta], edge: C.white, life: [0.18, 0.34], size: [0.03, 0.06], aspect: [0.9, 1], speed: [2, 6], up: [0.3, 1.5], spin: [0, 0], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('cyber.ring', { kind: 'shock', colors: [C.white, C.cyan, C.cyan], core: C.white, life: [0.22, 0.3], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('cyber.yring', { kind: 'fring', gaps: 8, colors: [C.yellow, HOT], core: HOT, life: [0.35, 0.45], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('cyber.shock', { kind: 'shock', colors: [C.white, C.cyan, C.yellow, C.steel], core: C.white, life: [0.5, 0.6], size: [3, 3.8], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('cyber.flash', { kind: 'flare', colors: [C.white, C.cyan], core: '#ffffff', life: [0.05, 0.09], size: [0.2, 0.3], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('cyber.yflash', { kind: 'flare', colors: [HOT, C.yellow], core: '#ffffff', life: [0.05, 0.08], size: [0.16, 0.24], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('cyber.streak', { kind: 'streak', colors: [C.white, C.cyan, C.yellow], life: [0.08, 0.16], len: [0.6, 1.4], speed: [10, 18], dir: 'back', spread: 0.15, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('cyber.floor', { kind: 'spark', colors: [C.white, C.cyan], life: [0.1, 0.2], size: [0.02, 0.03], speed: [2, 5], up: [0.1, 0.4], blend: 'add', alpha: 'fadeOut', layer: 'groundAura' });
  defineV('cyber.mote', { kind: 'spark', colors: [C.cyan, C.white], life: [0.25, 0.45], size: [0.015, 0.025], speed: [0.3, 0.9], up: [0.2, 0.8], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });
  defineV('cyber.ghostC', { kind: 'afterimage', colors: [C.cyan], life: [0.22, 0.3], alphaMax: 0.5 });
  defineV('cyber.ghostY', { kind: 'afterimage', colors: [C.yellow], life: [0.16, 0.22], alphaMax: 0.35 });

  // the poses on the real bodies (visual only: the real joints never move)
  // the implant brace: still, chin down, the arms held slightly out from the body (the scan reads them)
  definePose('cyber.brace', { in: 0.06, out: 0.2, dur: 1.5, at(p, u, t, o, P) {
    const k = smooth(t / 0.2);
    P.crouch = 0.15 * k; P.nod = 0.3 * k; P.wide = 0.2 * k;
    for (const q of [-1, 1]) H(P, q, 0.25, q * (0.55 + 0.15 * k), -0.9, 1, 1);
  } });
  // the launch: the ball gathered at the augmented arm, the arm forward, the torso braced; a recoil at the fire
  definePose('cyber.launch', { in: 0.04, out: 0.2, dur: 0.85, at(p, u, t, o, P) {
    const s = o?.arm || 1, fire = o?.fire ?? 0.57, out = smooth((t - 0.1) / 0.3), rec = bump((t - fire) / 0.18);
    P.crouch = 0.3 + 0.2 * out; P.twist = -s * 0.4 * out; P.lf = 0.2 * out - 0.35 * rec; P.wide = 0.35;
    H(P, s, 0.4 + 1.0 * out - 0.4 * rec, s * 0.15, 0.6 * out, 1, 1);
    H(P, -s, 0.3, -s * 0.5, -0.4, 1, 2);
  } });
  // the sprinter's start: low, the lead knee forward, the arms back - then the run carries him
  definePose('cyber.sprint', { in: 0.03, out: 0.2, dur: 0.6, at(p, u, t, o, P) {
    const k = smooth(t / 0.12), go = smooth((t - 0.16) / 0.1);
    P.crouch = 0.85 * k * (1 - go) + 0.35 * go; P.lf = 0.7 * k; P.nod = 0.4 * k;
    for (const q of [-1, 1]) H(P, q, -0.5 * (1 - go) + 0.3 * go, q * 0.4, -0.6, 1, 2);
  } });
  // Mine's reach: low and long, the strong arm out at the ball
  definePose('cyber.reach', { in: 0.03, out: 0.18, dur: 0.6, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, k = smooth(t / 0.1);
    P.crouch = 0.5 * k; P.lf = 0.55 * k; P.nod = 0.2;
    H(P, h, 1.4, h * 0.1, -0.4, 1, 1); H(P, -h, -0.2, -h * 0.5, -0.6, 1, 2);
  } });
  // the Moon: braced low, then rising with the arms out
  definePose('cyber.moon', { in: 0.05, out: 0.3, dur: 1.1, at(p, u, t, o, P) {
    const k = smooth(t / 0.3), up = smooth((t - 0.8) / 0.2);
    P.crouch = 0.75 * k * (1 - up) + 0.1 * up; P.wide = 0.5; P.nod = 0.35 * (1 - up) - 0.2 * up;
    for (const q of [-1, 1]) H(P, q, 0.3, q * (0.5 + 0.7 * up), -0.8 * (1 - up) + 0.4 * up, 1, 1);
  } });
}

const IMPACTS = {
  attach: [{ v: 'cyber.flash', n: 1 }, { v: 'cyber.pix', n: 8 }, { v: 'cyber.ring', scale: 0.4 }],
  launch: [{ v: 'cyber.flash', n: 1 }, { v: 'cyber.yflash', n: 1 }, { v: 'cyber.streak', n: 5, dir: 'with' }, { shake: 0.8 }],
  dashGo: [{ v: 'cyber.dust', n: 4 }, { v: 'cyber.floor', n: 6 }, { v: 'cyber.yring', scale: 0.5 }],
  dashStop: [{ v: 'cyber.floor', n: 5 }, { v: 'cyber.dust', n: 3 }],
  steal: [{ v: 'cyber.flash', n: 1, z: CHEST }, { v: 'cyber.pix', n: 8, z: 2 }, { v: 'cyber.yring', scale: 0.6 }],
  whiff: [{ v: 'cyber.pix', n: 6, z: 2 }, { v: 'cyber.dust', n: 3 }],
  counter: [{ v: 'cyber.flash', n: 1, z: CHEST }, { v: 'cyber.yflash', n: 1, z: CHEST }, { v: 'cyber.pix', n: 12, z: 2 }, { v: 'cyber.ring', scale: 0.7 }, { shake: 0.9 }],
  psycho: [{ v: 'cyber.shock', scale: 0.6 }, { v: 'cyber.pix', n: 14, z: 2 }, { shake: 1.2 }],
  crash: [{ v: 'cyber.pix', n: 16, z: 2.5 }, { v: 'cyber.dust', n: 6 }],
  moon: [{ v: 'cyber.shock' }, { v: 'cyber.flash', n: 1, z: CHEST }, { v: 'cyber.pix', n: 18, z: 2 }, { shake: 1.6 }],
  hyper: [{ v: 'cyber.shock', scale: 0.8 }, { v: 'cyber.pix', n: 12, z: 2 }],
  restore: [{ v: 'cyber.ring', scale: 1.4 }, { v: 'cyber.pix', n: 8, z: 2 }],
  awaken: [{ v: 'cyber.shock', scale: 0.7 }, { v: 'cyber.flash', n: 1, z: CHEST }, { v: 'cyber.pix', n: 12, z: 2 }],
};
// the aura: a thin cyan rim, a few digital pixels; awakened: cyan-yellow, brighter, faster; the Psycho burst: a
// red-magenta glitching rim, quicker and denser (the over-clocked look)
function psychoProfile() {
  const P = profile(false);
  P.id = 'cyber.psycho'; P.restrain = 1;
  P.clocks = { ...P.clocks, fast: 16, med: 3.2 };
  P.base = { outline: { cols: [C.red, C.magenta, C.white], thick: [0.25, 0.55], pulse: 3.4, protrude: [1, 2], alpha: [0.5, 0.95], add: true }, light: { col: C.red, r: [1, 1.5], k: [0.06, 0.2] } };
  P.comps = [{ type: 'emit', def: 'cyber.mote', rate: [4, 9], at: 'ring', r: 0.9, z: [0.2, 3], clock: 'fast' }];
  P.trail = { ...P.trail, cols: [C.red, C.magenta, C.white], core: C.white };
  // (q14) the burst: the same signal family going haywire - the traces on most of the time, red; red echoes
  P.family = [
    { ...P.family[0], n: [1, 3], duty: 0.75, regen: [0.03, 0.06], jag: 0.1, cols: [C.white, C.red, C.magenta] },
    { ...P.family[1], light: { col: C.red, r: [0.8, 1.2], k: [0.05, 0.12] }, ghost: { col: C.red, every: 0.08, life: 0.16, alpha: 0.45, minSpeed: 5 } },
  ];
  return P;
}
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'cyber.awake' : 'cyber.base', blend: 3, restrain: awake ? 1.05 : 1.4, style: ID, palette: C, awakened: awake,
    clocks: { fast: 10, med: 1.6, slow: 0.12, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: awake ? { cols: [C.cyan, C.yellow, C.white], thick: [0.22, 0.5], pulse: 1.6, protrude: [1, 2], alpha: [0.45, 0.9], add: true }
        : { cols: [C.cyan, C.steel, C.graphite], thick: [0.2, 0.45], pulse: 1.2, protrude: [1, 1.8], alpha: [0.35, 0.8], add: false },
      light: { col: C.cyan, r: [1, 1.4 * k], k: [0.04, 0.16] },
    },
    // (q14) aura families ELECTRIC + ATMOSPHERIC: THE SIGNAL. Short, almost straight traces crawling along his real
    // arms (hand to shoulder: the implants), on for a third of the time at most and re-rolled fast - a flicker, never a
    // bolt or a flame; and when he runs, his own real silhouette left behind in cyan (the echo / frame skip). No motes,
    // no ring.
    family: [
      { type: 'electric', anchors: 'limbs', n: awake ? [1, 2] : [0, 2], regen: [0.04, 0.09], segs: 4, jag: 0.05, branches: 0, branchLen: 0, duty: awake ? 0.45 : 0.3, crawl: 18, w: 1, pressure: 0, bend: 0.2, cols: [C.white, C.cyan, C.graphite], front: 0.6 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: C.cyan, r: [0.7, 1.1 * k], k: [0.03, awake ? 0.1 : 0.06] }, ghost: { col: awake ? C.magenta : C.cyan, every: awake ? 0.1 : 0.18, life: 0.16, alpha: awake ? 0.45 : 0.32, minSpeed: awake ? 7 : 10 }, front: 0.3 },
    ],
    states: { idle: 0.3, walk: 0.42, sprint: 0.95, dribble: 0.55, ability: 0.85, awakened: 0.4 },
    comps: [],
    trail: { style: 'torn', joint: 'body', cols: awake ? [C.cyan, C.magenta, C.white] : [C.cyan, C.steel, C.graphite], core: awake ? C.white : C.cyan, width: 0.14, life: 0.2, minSpeed: 7, maxSpeed: 18, k: [0.2, 1] },
    motion: { accel: { thr: 24, every: 0.12, acts: [{ v: 'cyber.ghostC', n: 1 }, { v: 'cyber.floor', n: 2 }] } },
    react: { footPlant: [{ v: 'cyber.floor', n: 1, z: 0.05 }] },
    impacts: IMPACTS,
  };
}
// the Shock Zone look (a second aura): small cyan arcs low on the floor and a thin dashed ring
function zoneProfile() {
  return {
    id: 'cyber.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 10, med: 1.5, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'cyber.floor', rate: [2, 6], at: 'ring', r: 1, z: [0.05, 0.4], clock: 'fast' },
      { type: 'ring', period: 0.9, n: 1, r0: 0.6, r1: [1.0, 1.3], w: 0.03, col: C.cyan, alpha: [0.2, 0.5] },
    ],
    impacts: { on: [{ v: 'cyber.ring', scale: 1.1 }, { v: 'cyber.pix', n: 8, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'cyber ult'); }
  const PROFS = { base: profile(false), awake: profile(true), psycho: psychoProfile() }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = IMPACTS[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || ['#ffffff', C.cyan], rim: C.graphite }); };
  const toast = (p, text, pal) => { if (p === anime.player && text) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal: pal || ['#ffffff', C.cyan], follow: p }); };
  const ghost = (p, col, o = {}) => { try { fx.afterimage?.(p, col, { life: 0.3, alpha: 0.5, ...o }); } catch { /* (no snapshot) */ } };
  const joints = (p, k) => {
    const J = p?.J; if (!J) return null;
    const s = k === 'armL' || k === 'legL' ? -1 : 1;
    return isArm(k) ? (J.elbow?.[s] && J.hand?.[s] ? [J.elbow[s], J.hand[s]] : null) : (J.knee?.[s] && J.ankle?.[s] ? [J.knee[s], J.ankle[s]] : null);
  };

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone)
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'cyber', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      const mine = isMine(p), has = !!recOf(p);
      if (!mine && !has) { if (r) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); } continue; }
      const awake = mine && !!p.anime?.awaken?.active, zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone;
      const st = recOf(p)?.state, kind = st === 'psycho' ? 'psycho' : awake || st === 'moon' ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null }; recs.set(p, r); }
      if (mine && (r.form !== kind || !r.au || r.au.alive === false)) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && mine && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if ((!zone || !mine) && r.z) { r.z.detach?.(); r.z = null; }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('cyber.'));
      r.au?.setLevel?.(awake || kind === 'psycho' ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'cyber fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 40) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const trails = new Set();
  const ballTrail = (life = 1000) => {
    const ball = anime.world.balls?.find?.((x) => !x.heldBy) || null;
    if (!ball || !v2.trail) return;
    let tr = null;
    try { tr = v2.trail(ball, { style: 'thread', joint: 'ball', cols: [HOT, C.yellow, C.cyan], core: '#ffffff', width: 0.07, life: 0.22, minSpeed: 0, maxSpeed: 1, minDist: 0.1 }); } catch { tr = null; }
    if (tr) { trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, life); }
  };
  let hyper = null;     // { who, t0, on, off, frozen } - Hyperthought as the viewer sees it
  const lit = new Map(); // p -> { k: t (when that implant came on) }

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'cyber')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'cyber:implant':
        if (s === 'brace') { pose(p, 'cyber.brace', 1.45, {}); sfx('cyber.click', p, { v: 0.7 }); mark({ kind: 'scan', who: p, limb: e.limb, dur: 1.2 }); }
        else if (s === 'scan') sfx('cyber.scan', p, { v: 0.8 });
        else if (s === 'attach') {
          const j = joints(p, e.limb);
          play(cx, 'attach', j ? { x: j[0].x, y: j[0].y, z: j[0].z || 0 } : pt(p, CHEST), p); sfx('cyber.attach', p, { v: 0.9 });
          (lit.get(p) || lit.set(p, {}).get(p))[e.limb] = now();
          toast(p, e.toast); name(p, 'IMPLANT');
        } else if (s === 'full') { toast(p, e.toast); sfx('cyber.fail', p, { v: 0.4 }); }
        break;
      case 'cyber:proj':
        if (s === 'gather') { pose(p, 'cyber.launch', 0.85, { arm: e.arm || 1, fire: 0.57 }); sfx('cyber.click', p, { v: 0.5 }); }
        else if (s === 'charge') { sfx('cyber.charge', p, { v: 0.8 }); mark({ kind: 'charge', who: p, dur: 0.4 }); }
        else if (s === 'fire') {
          play(cx, 'launch', e.from ? { ...e.from, dir: dirOf(e.vel ? { x: e.vel.vx, y: e.vel.vy } : null) } : pt(p, 5), p); sfx('cyber.launch', p, { v: 1 });
          ballTrail(1600); mark({ kind: 'recoil', who: p, from: e.from, vel: e.vel, dur: 0.25 }); name(p, 'PROJECTILE');
        } else if (s === 'miss') sfx('cyber.fail', p, { v: 0.4 });
        break;
      case 'cyber:dash':
        if (s === 'crouch') { pose(p, 'cyber.sprint', 0.6, {}); sfx('cyber.click', p, { v: 0.5 }); }
        else if (s === 'go') { play(cx, 'dashGo', { ...pt(p), dir: dirOf(e.dir) }, p); sfx('cyber.dash', p, { v: 0.9 }); mark({ kind: 'echoes', who: p, dur: (e.dur || 0.4) + 0.05, every: 0.05, last: -1 }); name(p, 'DASH THROUGH'); }
        else if (s === 'settle') { play(cx, 'dashStop', pt(p), p); sfx('cyber.stop', p, { v: 0.6 }); }
        break;
      case 'cyber:try':
        if (s === 'arm') { toast(p, e.toast); sfx('cyber.dare', p, { v: 0.7 }); }
        else if (s === 'on') { drop((m) => m.kind === 'dare' && m.who === p); mark({ kind: 'dare', who: p, dur: e.dur || TRY.window }); name(p, 'TRY ME'); }
        else if (s === 'counter') {
          drop((m) => m.kind === 'dare' && m.who === p);
          play(cx, 'counter', pt(e.victim || p), e.victim || p); sfx('cyber.counter', p, { v: 1 });
          mark({ kind: 'echoes', who: p, dur: 1.2, every: 0.08, last: -1 });
          if (e.victim) mark({ kind: 'frozen', who: e.victim, dur: TRY.stun });
        } else if (s === 'fail') { drop((m) => m.kind === 'dare' && m.who === p); mark({ kind: 'collapse', who: p, dur: 0.45 }); toast(p, e.toast, ['#ffffff', C.magenta]); sfx('cyber.fail', p, { v: 0.6 }); mark({ kind: 'lock', who: p, dur: e.dur || TRY.lock }); }
        else if (s === 'unlock') drop((m) => m.kind === 'lock' && m.who === p);
        break;
      case 'cyber:mine':
        if (s === 'lock') { sfx('cyber.lock', p, { v: 0.7 }); if (e.victim) mark({ kind: 'brackets', who: e.victim, dur: 0.6 }); }
        else if (s === 'dash') { pose(p, 'cyber.reach', 0.6, {}); sfx('cyber.dash', p, { v: 0.8 }); mark({ kind: 'streak', a: e.from, who: p, dur: 0.35 }); mark({ kind: 'echoes', who: p, dur: 0.35, every: 0.04, last: -1 }); }
        else if (s === 'steal') { play(cx, 'steal', e.to || pt(p, CHEST), p); sfx('cyber.steal', p, { v: 1 }); name(p, 'MINE'); }
        else if (s === 'fail') { play(cx, 'whiff', e.to || pt(p, 2), p); sfx('cyber.whiff', p, { v: 0.6 }); mark({ kind: 'broken', who: p, dur: 0.4 }); }
        break;
      case 'cyber:psycho':
        if (s === 'on') { play(cx, 'psycho', pt(p), p); sfx('cyber.psycho', p, { v: 0.9 }); toast(p, e.toast, ['#ffffff', C.red]); name(p, 'PSYCHO', ['#ffffff', C.red]); lit.delete(p); }
        else if (s === 'warn') { sfx('cyber.warn', p, { v: 0.7 }); toast(p, e.state === 'moon' ? 'SYSTEM FAILURE IMMINENT' : 'PSYCHO CRASH IMMINENT', ['#ffffff', C.red]); }
        else if (s === 'crash') { play(cx, 'crash', pt(p), p); sfx('cyber.crash', p, { v: 0.9 }); toast(p, e.toast, ['#ffffff', C.red]); lit.delete(p); mark({ kind: 'crash', who: p, dur: 1.2 }); }
        else if (s === 'clear') lit.delete(p);
        break;
      case 'cyber:moon':
        if (s === 'brace') { pose(p, 'cyber.moon', 1.1, {}); sfx('cyber.click', p, { v: 0.8 }); mark({ kind: 'assemble', who: p, dur: 1.05 }); }
        else if (s === 'build') sfx('cyber.build', p, { v: 0.9 });
        else if (s === 'on') { play(cx, 'moon', pt(p), p); sfx('cyber.moon', p, { v: 1 }); name(p, 'THE MOON', ['#ffffff', C.yellow]); }
        break;
      case 'cyber:hyper':
        if (s === 'cast') { sfx('cyber.hyper', p, { v: 1 }); hyper = { who: p, t0: now(), on: null, off: null, frozen: [] }; name(p, 'HYPERTHOUGHT', ['#ffffff', C.yellow]); }
        else if (s === 'on') {
          play(cx, 'hyper', pt(p), p);
          if (!hyper || hyper.who !== p) hyper = { who: p, t0: now() - 0.3, on: null, off: null, frozen: [] };
          hyper.on = now(); hyper.frozen = (e.frozen || []).filter((f) => f.ok).map((f) => f.who); hyper.kind = e.kind;
          mark({ kind: 'echoes', who: p, dur: HYPER.freeze, every: 0.07, last: -1, long: true });
        } else if (s === 'dunk') sfx('cyber.launch', p, { v: 0.7 });
        else if (s === 'off') { play(cx, 'restore', pt(p), p); sfx('cyber.restore', p, { v: 0.9 }); if (hyper) hyper.off = now(); drop((m) => m.kind === 'echoes' && m.who === p && m.long); }
        break;
      case 'cyber:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('cyber.zone', p, { v: 0.7 }); name(p, 'SHOCK', ['#ffffff', C.cyan]); }
        break;
      case 'cyber:awaken':
        if (s === 'start') { play(cx, 'awaken', pt(p), p); sfx('cyber.click', p, { v: 0.6 }); }
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('cyber.')) sfx('cyber.fail', p, { v: 0.3 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('cyber:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const line = (ctx, a, b, col, w = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w);
  };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 0.55, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (dash && (i % dash) >= dash / 2) continue; const a = from + ((to - from) * i) / n; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1); }
  };
  // one implant on its limb: a graphite plate along the forearm / shin, a steel edge, a cyan circuit line, a lit joint
  function plate(ctx, p, k, glow, flick) {
    const j = joints(p, k); if (!j) return;
    const a = W2S(j[0].x, j[0].y, j[0].z || 0), b0 = W2S(j[1].x, j[1].y, j[1].z || 0);
    const b = { x: a.x + (b0.x - a.x) * 0.85, y: a.y + (b0.y - a.y) * 0.85 };
    line(ctx, a, b, C.graphite, 3);
    line(ctx, { x: a.x, y: a.y - 1 }, { x: b.x, y: b.y - 1 }, C.steel, 1);
    if (flick) return;
    ctx.globalAlpha = 0.6 + 0.4 * glow;
    line(ctx, { x: a.x + (b.x - a.x) * 0.2, y: a.y + (b.y - a.y) * 0.2 }, { x: a.x + (b.x - a.x) * 0.8, y: a.y + (b.y - a.y) * 0.8 }, C.cyan, 1);
    px(ctx, a.x - 1, a.y - 1, glow > 0.5 ? C.white : C.cyan, 2, 2);
    px(ctx, b.x, b.y, C.yellow, 1, 1);
    ctx.globalAlpha = 1;
  }
  const font = new Map();
  const label = (ctx, s, x, y, pal) => { const key = s + pal.join(); let c = font.get(key); if (!c) { c = pixelText(s, pal); font.set(key, c); if (font.size > 60) font.delete(font.keys().next().value); } ctx.drawImage(c, Math.round(x), Math.round(y)); return c.width; };

  // ------------------------------------------------------------ ground: perimeters, brackets, the lock, frozen marks, the meter under him
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now();
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0, q = m.who;
        if (!q?.pos || !seen(q)) continue;
        const c = W2S(q.pos.x, q.pos.y);
        if (m.kind === 'dare') {
          // Try Me: a thin cyan digital perimeter, rotating dashes, binary-like pixels rising off it
          const r = 1.6 * PPF, k = smooth(age / 0.15), end = clamp((m.dur - age) / 0.3, 0, 1);
          ctx.globalAlpha = 0.85 * k * (0.5 + 0.5 * end);
          ellipse(ctx, c.x, c.y, r, C.cyan, { n: 72, dash: 6, from: age * 1.5, to: age * 1.5 + TAU });
          ellipse(ctx, c.x, c.y, r - 2, C.steel, { n: 48, dash: 3, from: -age * 2, to: -age * 2 + TAU });
          for (let b = 0; b < 6; b++) { const a = (b / 6) * TAU + age * 0.8, u = ((age * 1.4 + b * 0.37) % 1); px(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.55 - u * 10, b % 2 ? C.cyan : C.white, b % 3 ? 1 : 2, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'collapse') {
          // the perimeter collapses inward, broken
          const r = 1.6 * PPF * (1 - smooth(age / 0.4));
          ctx.globalAlpha = 0.7 * (1 - age / m.dur);
          ellipse(ctx, c.x, c.y, r, C.magenta, { n: 40, dash: 4 });
          ctx.globalAlpha = 1;
        } else if (m.kind === 'lock') {
          // pass or shoot: a small locked square under him (no dribble), blinking slowly
          if (Math.floor(age * 3) % 2 === 0) { ctx.globalAlpha = 0.85; px(ctx, c.x - 4, c.y + 3, C.magenta, 9, 1); px(ctx, c.x - 4, c.y + 3, C.magenta, 1, 3); px(ctx, c.x + 4, c.y + 3, C.magenta, 1, 3); ctx.globalAlpha = 1; }
        } else if (m.kind === 'brackets') {
          // Mine's target: four digital corner brackets closing on the holder
          const r = Math.round((1.6 - 0.6 * smooth(age / 0.15)) * PPF), y = c.y - Math.round(2.2 * HZ * PPF);
          ctx.globalAlpha = 0.9 * (1 - smooth((age - m.dur + 0.15) / 0.15));
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { px(ctx, c.x + sx * r - (sx > 0 ? 3 : 0), y + sy * r, C.cyan, 4, 1); px(ctx, c.x + sx * r, y + sy * r - (sy > 0 ? 3 : 0), C.cyan, 1, 4); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'frozen') {
          // Try Me's stun: a still white ring and four cyan ticks
          const r = 1.2 * PPF;
          ctx.globalAlpha = 0.75; ellipse(ctx, c.x, c.y, r, C.white, { n: 24 }); ctx.globalAlpha = 1;
          for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.785; px(ctx, c.x + Math.cos(a) * (r + 2), c.y + Math.sin(a) * (r + 2) * 0.55, C.cyan, 2, 2); }
        } else if (m.kind === 'crash') {
          // the crash: digital pixels falling off him, a broken grey ring
          ctx.globalAlpha = 0.8 * (1 - age / m.dur);
          ellipse(ctx, c.x, c.y, 1.3 * PPF, '#7a8590', { n: 40, dash: 5 });
          ctx.globalAlpha = 1;
        }
      }
      // Hyperthought: the frozen hold their place (a still cyan ring and yellow ticks)
      if (hyper?.on && !hyper.off) for (const q of hyper.frozen || []) {
        if (!q?.pos || !seen(q)) continue;
        const c = W2S(q.pos.x, q.pos.y), r = 1.2 * PPF;
        ctx.globalAlpha = 0.75; ellipse(ctx, c.x, c.y, r, C.cyan, { n: 24 }); ctx.globalAlpha = 1;
        for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; px(ctx, c.x + Math.cos(a) * (r + 2), c.y + Math.sin(a) * (r + 2) * 0.55, C.yellow, 2, 2); }
      }
      // the Psycho meter under every Cyber who has one (a short bar at his feet: cyan, red at the top, draining in a burst)
      for (const p of anime.world.athletes) {
        const R = recOf(p); if (!R || !p.pos || !seen(p)) continue;
        const v = psychoOf(p, t) / PSY.max; if (v <= 0.001 && R.state === 'normal') continue;
        const c = W2S(p.pos.x, p.pos.y), w = 14, x = c.x - (w >> 1), y = c.y + 6;
        ctx.globalAlpha = 0.85;
        px(ctx, x - 1, y - 1, '#05070c', w + 2, 4);
        const hot = R.state !== 'normal' || v > 0.75;
        px(ctx, x, y, hot ? (R.state === 'moon' ? C.yellow : C.red) : C.cyan, Math.max(1, Math.round(w * v)), 2);
        ctx.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'cyber ground'); }
  });

  // ------------------------------------------------------------ air: implants on the limbs, the scan, charge, recoil, streaks, echoes
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      // the implants (and the Moon's full set): one plate per limb, a newly attached one bright for a moment
      for (const p of anime.world.athletes) {
        const R = recOf(p); if (!R || !p.pos || !seen(p) || !p.J) continue;
        const moon = R.state === 'moon', left = moon ? R.until - t : Infinity;
        const flicker = moon && left < MOON.warn && Math.floor(t * (10 + (MOON.warn - left) * 4)) % 3 === 0;
        for (const k of LIMBS) {
          if (!moon && !R.implants[k]) continue;
          const t1 = lit.get(p)?.[k], glow = t1 != null ? 1 - smooth((t - t1) / 0.8) : moon ? 0.6 + 0.4 * Math.sin(t * 6 + LIMBS.indexOf(k)) : 0.3;
          plate(ctx, p, k, glow, flicker && LIMBS.indexOf(k) % 2 === 0);
        }
      }
      for (const m of marks) {
        const age = t - m.t0, q = m.who;
        if (m.kind === 'scan' && q?.pos && seen(q)) {
          // the implant scan: thin cyan lines travelling along the chosen limb (or his body), fragments assembling
          const j = m.limb ? joints(q, m.limb) : null;
          const a = j ? W2S(j[0].x, j[0].y, j[0].z || 0) : W2S(q.pos.x, q.pos.y, 4.5), b = j ? W2S(j[1].x, j[1].y, j[1].z || 0) : W2S(q.pos.x, q.pos.y, 0.3);
          const u = smooth(clamp((age - 0.3) / 0.7, 0, 1)), dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          if (age > 0.25 && age < 1.05) {
            for (let s = 0; s < 3; s++) {
              const f = (u + s * 0.33) % 1, cx0 = a.x + dx * f, cy0 = a.y + dy * f;
              ctx.globalAlpha = 0.85; line(ctx, { x: cx0 - nx * 4, y: cy0 - ny * 4 }, { x: cx0 + nx * 4, y: cy0 + ny * 4 }, s === 1 ? C.white : C.cyan, 1); ctx.globalAlpha = 1;
            }
            // small hexagon-ish frames and fragments flying in to the limb
            for (let f = 0; f < 6; f++) {
              const k = clamp((age - 0.3 - f * 0.08) / 0.45, 0, 1), ang = f * 1.047 + 0.3, d = 12 * (1 - smooth(k));
              if (k <= 0 || k >= 1) continue;
              const tx = a.x + dx * 0.5 + Math.cos(ang) * d, ty = a.y + dy * 0.5 + Math.sin(ang) * d * 0.7;
              px(ctx, tx - 1, ty - 1, f % 2 ? C.cyan : C.steel, 2, 2);
            }
          }
          if (age > 1.0 && age < 1.1) { const mx = a.x + dx * 0.5, my = a.y + dy * 0.5; px(ctx, mx - 3, my, C.white, 7, 1); px(ctx, mx, my - 3, C.white, 1, 7); }
        } else if (m.kind === 'charge' && q?.pos && seen(q)) {
          // the Projectile's charge: short cyan ticks converging on the forward hand, a small yellow cross spark (no rings
          // round a dot: over the head that read as an eye)
          const h = q.J?.hand?.[q.d?.hand || 1]; if (!h) continue;
          const c = W2S(h.x, h.y, h.z || 0), u = smooth(age / m.dur), R0 = 7 * (1 - u) + 2;
          ctx.globalAlpha = 0.9;
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + u * 1.2, ca = Math.cos(a), sa = Math.sin(a);
            line(ctx, { x: c.x + ca * R0, y: c.y + sa * R0 * 0.8 }, { x: c.x + ca * (R0 + 2), y: c.y + sa * (R0 + 2) * 0.8 }, i % 2 ? C.white : C.cyan, 1);
          }
          const k = u > 0.6 ? C.white : HOT;
          px(ctx, c.x - 2, c.y, k, 5, 1); px(ctx, c.x, c.y - 2, k, 1, 5);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'recoil' && m.from && m.vel) {
          // the launch: a narrow white-cyan burst along the line, angular recoil streaks back past him
          const a = W2S(m.from.x, m.from.y, m.from.z), l = Math.hypot(m.vel.vx, m.vel.vy) || 1, ux = m.vel.vx / l, uy = m.vel.vy / l, fade = 1 - smooth(age / m.dur);
          ctx.globalAlpha = fade;
          line(ctx, a, { x: a.x + ux * 14, y: a.y + uy * 14 }, C.white, 1);
          line(ctx, { x: a.x + uy * 2, y: a.y - ux * 2 }, { x: a.x + ux * 9 + uy * 2, y: a.y + uy * 9 - ux * 2 }, C.cyan, 1);
          for (const s of [-1, 1]) line(ctx, { x: a.x - ux * 3 + uy * s * 3, y: a.y - uy * 3 - ux * s * 3 }, { x: a.x - ux * 10 + uy * s * 6, y: a.y - uy * 10 - ux * s * 6 }, s > 0 ? C.yellow : C.cyan, 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'streak' && m.a && q?.pos) {
          // Mine: a narrow cyan movement streak from where he was to the man
          const a = W2S(m.a.x, m.a.y, 1.6), b = W2S(q.pos.x, q.pos.y, 1.6), fade = 1 - smooth(age / m.dur);
          ctx.globalAlpha = 0.85 * fade; line(ctx, a, b, C.cyan, 1); line(ctx, { x: a.x, y: a.y + 2 }, { x: b.x, y: b.y + 2 }, C.yellow, 1); ctx.globalAlpha = 1;
        } else if (m.kind === 'broken' && q?.pos) {
          // a refused Mine: the digital trail breaks into a few offset segments
          const c = W2S(q.pos.x, q.pos.y, 1.6);
          ctx.globalAlpha = 0.8 * (1 - age / m.dur);
          for (let s = 0; s < 4; s++) px(ctx, c.x - 10 + s * 5 + (s % 2 ? 1 : -1), c.y + (s % 2 ? 2 : -2), C.cyan, 3, 1);
          ctx.globalAlpha = 1;
        } else if (m.kind === 'assemble' && q?.pos && seen(q)) {
          // the Moon: dark plates fly in to the four limbs, yellow-white lines light them
          for (const k of LIMBS) {
            const j = joints(q, k); if (!j) continue;
            const a = W2S(j[0].x, j[0].y, j[0].z || 0), u = smooth((age - 0.3) / 0.45);
            for (let f = 0; f < 3; f++) { const ang = f * 2.1 + LIMBS.indexOf(k), d = 14 * (1 - u); if (u >= 1) continue; px(ctx, a.x + Math.cos(ang) * d - 1, a.y + Math.sin(ang) * d * 0.7 - 1, C.graphite, 3, 2); px(ctx, a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d * 0.7 - 2, C.steel, 2, 1); }
            if (age > 0.7) { ctx.globalAlpha = 0.9 * (1 - smooth((age - 0.95) / 0.1)); px(ctx, a.x - 2, a.y, HOT, 5, 1); ctx.globalAlpha = 1; }
          }
        }
      }
      // the echoes: his own silhouette left behind in cyan, with yellow / magenta offsets (RGB separation) - a few
      for (const m of marks) {
        if (m.kind !== 'echoes' || !m.who?.pos || !seen(m.who)) continue;
        const age = t - m.t0, n = Math.floor(age / m.every);
        if (n === m.last) continue;
        m.last = n;
        const q = m.who, f = q.bodyFacing ?? q.facing ?? 0, sx = -Math.sin(f) * 0.25, sy = Math.cos(f) * 0.25;
        ghost(q, C.cyan, { life: m.long ? 0.5 : 0.28, alpha: 0.45 });
        if (n % 2 === 0) { ghost(q, C.magenta, { dx: sx, dy: sy, life: 0.16, alpha: 0.28 }); ghost(q, C.yellow, { dx: -sx, dy: -sy, life: 0.16, alpha: 0.28 }); }
      }
    } catch (e) { layer.report?.(e, 'cyber air'); }
  });

  // ------------------------------------------------------------ screen: Hyperthought's grading, the Psycho tint, your Psycho bar
  anime.hooks.draw.screen?.push?.((ctx, W, Hh) => {
    try {
      const t = now();
      ctx.save();
      if (hyper) {
        if ((hyper.off && t - hyper.off > 0.4) || t - hyper.t0 > HYPER.cast + HYPER.freeze + 2) hyper = null;
        else {
          const k = hyper.off ? 1 - smooth((t - hyper.off) / 0.35) : smooth((t - hyper.t0) / 0.3);
          // a cyan-yellow grade over the frozen world (no flashing), and a thin chromatic offset band at the edges
          ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.3 * k; ctx.fillStyle = '#9fe8d8'; ctx.fillRect(0, 0, W, Hh);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.25 * k; ctx.fillStyle = C.cyan; ctx.fillRect(0, 0, 3, Hh); ctx.fillRect(W - 3, 0, 3, Hh);
          ctx.fillStyle = C.magenta; ctx.fillRect(3, 0, 2, Hh); ctx.fillRect(W - 5, 0, 2, Hh);
          ctx.fillStyle = C.yellow; ctx.fillRect(0, 0, W, 2); ctx.fillRect(0, Hh - 2, W, 2);
        }
      }
      const me = anime.player, R = recOf(me);
      if (R && me?.pos) {
        // your own burst: a pulsing red edge (never a full-screen flash)
        if (R.state === 'psycho') { const k = 0.5 + 0.5 * Math.sin(t * 7); ctx.globalAlpha = 0.18 + 0.12 * k; ctx.fillStyle = C.red; ctx.fillRect(0, 0, W, 3); ctx.fillRect(0, Hh - 3, W, 3); ctx.fillRect(0, 0, 3, Hh); ctx.fillRect(W - 3, 0, 3, Hh); }
        // the PSYCHO bar just above the C slot (the corner left of the slots is the dribble panel's)
        const total = 3 * 88 + 2 * 4, x0 = Math.round(W / 2 - total / 2), y0 = Hh - 20 - 8, mx = x0 + 2, y = y0 - 11;
        const v = psychoOf(me, t) / PSY.max, col = R.state === 'moon' ? C.yellow : R.state === 'psycho' || v > 0.75 ? C.red : C.cyan;
        ctx.globalAlpha = 1;
        px(ctx, mx - 1, y - 1, '#0b0a14', 62, 9); px(ctx, mx, y, '#191630', 60, 7);
        px(ctx, mx, y, col, Math.round(60 * clamp(v, 0, 1)), 7);
        for (let i = 1; i < 10; i++) px(ctx, mx + i * 6, y, '#0b0a14', 1, 7);
        const lab = R.state === 'moon' ? `THE MOON ${Math.ceil(Math.max(0, R.until - t))}` : R.state === 'psycho' ? 'PSYCHO!' : `PSYCHO ${Math.round(v * 100)}%`;
        label(ctx, lab, mx, y - 10, R.state !== 'normal' ? ['#ffffff', col] : ['#c8f6ff', C.cyan]);
        // the implants: four small squares (arms, legs) right of the label
        LIMBS.forEach((k, i) => px(ctx, mx + 44 + i * 4, y - 8, R.implants[k] || R.state === 'moon' ? (isArm(k) ? C.yellow : C.cyan) : '#3a3658', 3, 3));
      }
      ctx.restore();
    } catch (e) { layer.report?.(e, 'cyber screen'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); } recs.clear(); zw?.off(); for (const tr of trails) tr?.stop?.(); trails.clear(); marks.length = 0; hyper = null; lit.clear(); },
  };
}
