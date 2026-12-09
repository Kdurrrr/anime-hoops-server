// SCARY MONSTER presentation (request 12 §16 "VFX"): the fx2 'scarymonster' aura (a low dark-green pressure under
// him, a thin dark outline; awakened: the scaled form's lime rim and gold motes), the Dinosaur Zone look on whoever
// wears it, the 'scarymonster' cue handler (fx3 registry: a borrowed move keeps these effects), the poses on the real
// bodies (the skip, the revolver aim, the low aim, the predatory prowl of the form, the World stance) and the draw
// hooks: the dark afterimage and the thin green-yellow crossover ribbon of the Time Skip, the energy revolver (a short
// clean pixel barrel in his hand) and its muzzle flash, the long narrow green-gold bullet streaks, the slow marker at a
// slowed player's feet, the frozen marks and the time-fracture lines of The World with its brief colour inversion, and
// the TAIL of the form: an articulated chain from the small of his back that follows his turns with lag, sways as he
// runs, settles when he stands, and reaches down to the ball at every dribble contact. Pixel art only: lines, rings,
// sparks, a barrel as a small block - never a face, eyes, jaws, scales drawn as a creature, or a creature behind him.
// Presentation only: it listens to the layer's bus and draws; nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { zoneWear } from '../../fx/zonewear.js';
import { definePose, pose, posing, H } from '../../anim/pose.js';
import { ID, IDS, PALETTE as C, LEG, WORLD, AWAKEN, STATUS } from './config.js';
import { playOf } from './play.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const TAU = Math.PI * 2, CHEST = 2.6, LEG_FIRE = 0.22;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const bump = (u) => Math.sin(Math.PI * clamp(u, 0, 1));
const HOT = '#e8f7b0', LIME2 = '#8fc23a';

let made = false;
function defineAll() {
  if (made) return; made = true;
  defineMat('scarymonster.spark', 'spark', { colors: [C.white, HOT, C.lime], speed: [2, 5] });
  defineMat('scarymonster.dust', 'dust', { colors: ['#b8b29c', '#7f7a66'] });
  defineV('scarymonster.air', { kind: 'streak', colors: [C.lime, C.green], life: [0.1, 0.18], len: [0.5, 1], speed: [7, 13], dir: 'back', spread: 0.3, alpha: 'spikeFade', layer: 'air' });
  defineV('scarymonster.ring', { kind: 'shock', colors: [C.white, HOT, C.lime], core: C.white, life: [0.24, 0.32], size: [1, 1.2], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('scarymonster.darkRing', { kind: 'shock', colors: [C.green, C.deep, C.black], core: C.green, life: [0.26, 0.34], size: [0.9, 1.1], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('scarymonster.goldRing', { kind: 'fring', gaps: 6, colors: [C.gold, HOT], core: HOT, life: [0.4, 0.5], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.02, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('scarymonster.shock', { kind: 'shock', colors: [C.white, HOT, C.lime, C.green], core: C.white, life: [0.5, 0.6], size: [3.2, 4], sizeCurve: 'easeOutCubic', w: 0.09, fill: true, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('scarymonster.flash', { kind: 'flare', colors: [C.white, HOT], core: '#ffffff', life: [0.06, 0.1], size: [0.22, 0.32], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('scarymonster.limeFlash', { kind: 'flare', colors: [HOT, C.lime], core: '#ffffff', life: [0.05, 0.09], size: [0.16, 0.24], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('scarymonster.frag', { kind: 'shard', colors: [C.lime, C.gold, C.green, C.white], edge: C.white, life: [0.2, 0.4], size: [0.04, 0.08], aspect: [0.3, 0.5], speed: [3, 7], up: [0.5, 2], spin: [4, 8], drag: 3, alpha: 'flickerOut', layer: 'air' });
  defineV('scarymonster.ghost', { kind: 'afterimage', colors: [C.black], life: [0.22, 0.3], alphaMax: 0.55 });
  defineV('scarymonster.ghostG', { kind: 'afterimage', colors: [C.green], life: [0.18, 0.26], alphaMax: 0.45 });
  defineV('scarymonster.streak', { kind: 'streak', colors: [C.white, HOT, C.lime], life: [0.1, 0.18], len: [0.6, 1.2], speed: [9, 15], dir: 'back', spread: 0.2, alpha: 'spikeFade', blend: 'add', layer: 'groundAura' });
  defineV('scarymonster.gold', { kind: 'spark', colors: [C.gold, HOT, C.white], life: [0.25, 0.45], size: [0.02, 0.04], speed: [0.6, 1.6], up: [0.4, 1.2], blend: 'add', alpha: 'fadeOut', layer: 'air' });
  defineV('scarymonster.mote', { kind: 'spark', colors: [C.lime, C.green], life: [0.3, 0.5], size: [0.015, 0.03], speed: [0.3, 0.9], up: [0.2, 0.8], blend: 'add', alpha: 'fadeOutSoft', layer: 'air', vary: 0.5 });

  // the poses on the real bodies (visual only: the real joints never move)
  // the skip: low, the body leans across, the hands cross low (the ball changes hands)
  definePose('scarymonster.skip', { in: 0.02, out: 0.14, dur: 0.34, at(p, u, t, o, P) {
    const s = o?.side || 1, k = bump(t / 0.3), x = smooth(t / 0.2);
    P.crouch = 0.55 + 0.2 * k; P.lr = s * 0.55 * k; P.twist = -s * 0.35 * k; P.nod = 0.25; P.wide = 0.3 * k;
    for (const q of [-1, 1]) H(P, q, 0.45, q * 0.35 + s * (0.5 * x - 0.25), -0.8, 1, 2);
  } });
  // the energy revolver: the strong arm straight out at the target, the body side-on, a small recoil at the shot
  definePose('scarymonster.aim', { in: 0.04, out: 0.16, dur: 0.4, at(p, u, t, o, P) {
    const h = p.d?.hand || 1, low = o?.low ? 1 : 0, fire = o?.fire ?? 0.2, rec = bump((t - fire) / 0.12);
    P.crouch = 0.25 + 0.25 * low; P.twist = -h * 0.35; P.nod = 0.15 * low; P.lf = -0.1 * rec;
    H(P, h, 1.35 - 0.3 * rec, h * 0.05, 0.25 - 0.85 * low + 0.25 * rec, 1, 1);
    H(P, -h, 0.25, -h * 0.5, -0.5, 1, 2);
  } });
  // the form's prowl: low, leaning forward, head down, the hands loose and forward (runs as long as the form)
  definePose('scarymonster.prowl', { in: 0.25, out: 0.3, dur: Infinity, at(p, u, t, o, P) {
    const v = Math.hypot(p.vel?.x || 0, p.vel?.y || 0), run = clamp(v / 18, 0, 1);
    P.crouch = 0.4 + 0.15 * run; P.lf = 0.2 + 0.25 * run; P.nod = 0.25 + 0.1 * run; P.wide = 0.15;
    if (!p.ball) for (const q of [-1, 1]) H(P, q, 0.55 + 0.15 * Math.sin(t * 9 + q), q * 0.4, -0.7, 1, 2);
  } });
  // The World: a sharp stance, both arms thrown out
  definePose('scarymonster.world', { in: 0.03, out: 0.25, dur: 0.6, at(p, u, t, o, P) {
    const k = smooth(t / 0.15), out = smooth((t - 0.2) / 0.2);
    P.crouch = 0.6 * k * (1 - out) + 0.2 * out; P.wide = 0.45; P.nod = -0.3 * out;
    for (const q of [-1, 1]) H(P, q, 0.3, q * (0.4 + 0.9 * out), -0.5 * (1 - out) + 0.7 * out, 1, 1);
  } });
}

const IMPACTS = {
  skip: [{ v: 'scarymonster.dust', n: 4 }, { v: 'scarymonster.air', n: 3, z: 1.2 }],
  flick: [{ v: 'scarymonster.limeFlash', n: 1, z: 1.2 }, { v: 'scarymonster.frag', n: 6, z: 1.4 }],
  stun: [{ v: 'scarymonster.flash', n: 1, z: 0.2 }, { v: 'scarymonster.frag', n: 8, z: 2 }, { v: 'scarymonster.darkRing', scale: 0.6 }, { shake: 0.8 }],
  draw: [{ v: 'scarymonster.mote', n: 4, z: CHEST }],
  muzzle: [{ v: 'scarymonster.flash', n: 1 }, { v: 'scarymonster.limeFlash', n: 1 }, { v: 'scarymonster.gold', n: 5 }],
  receive: [{ v: 'scarymonster.ring', scale: 0.55 }, { v: 'scarymonster.gold', n: 8, z: CHEST }, { v: 'scarymonster.limeFlash', n: 1, z: CHEST }],
  legHit: [{ v: 'scarymonster.limeFlash', n: 1, z: 0.2 }, { v: 'scarymonster.frag', n: 6, z: 0.3 }, { v: 'scarymonster.dust', n: 6 }, { v: 'scarymonster.goldRing', scale: 0.6 }],
  knock: [{ v: 'scarymonster.flash', n: 1 }, { v: 'scarymonster.frag', n: 8 }, { v: 'scarymonster.streak', n: 4, dir: 'with' }, { shake: 0.8 }],
  pull: [{ v: 'scarymonster.limeFlash', n: 1 }, { v: 'scarymonster.gold', n: 6 }],
  deflect: [{ v: 'scarymonster.spark', n: 6 }, { v: 'scarymonster.ring', scale: 0.35 }],
  catch: [{ v: 'scarymonster.ring', scale: 0.45 }, { v: 'scarymonster.gold', n: 5, z: CHEST }],
  miss: [{ v: 'scarymonster.darkRing', scale: 0.35 }, { v: 'scarymonster.dust', n: 3 }],
  worldOn: [{ v: 'scarymonster.shock' }, { v: 'scarymonster.flash', n: 1, z: CHEST }, { v: 'scarymonster.frag', n: 14, z: 2 }, { shake: 1.6 }],
  restore: [{ v: 'scarymonster.shock', scale: 0.8 }, { v: 'scarymonster.gold', n: 10, z: 2 }, { shake: 1 }],
  awaken: [{ v: 'scarymonster.shock', scale: 0.7 }, { v: 'scarymonster.flash', n: 1, z: CHEST }, { v: 'scarymonster.frag', n: 12, z: 1.5 }, { v: 'scarymonster.dust', n: 10 }, { shake: 1.6 }],
  steal: [{ v: 'scarymonster.flash', n: 1, z: CHEST }, { v: 'scarymonster.frag', n: 8, z: 2 }],
  tap: [{ v: 'scarymonster.spark', n: 3 }, { v: 'scarymonster.dust', n: 2 }],
  pickup: [{ v: 'scarymonster.goldRing', scale: 0.7 }, { v: 'scarymonster.gold', n: 6, z: 1.5 }],
};
// the aura: base a dark green pressure low on the floor, a thin dark outline; awakened (the form): the lime rim, gold
// motes, faster pressure rings
function profile(awake = false) {
  const k = awake ? 1.3 : 1;
  return {
    id: awake ? 'scarymonster.awake' : 'scarymonster.base', blend: 3, restrain: awake ? 1.05 : 1.4, style: ID, palette: C, awakened: awake,
    clocks: { fast: 9, med: 1.3, slow: 0.12, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: awake ? { cols: [C.lime, HOT, C.green], thick: [0.25, 0.55], pulse: 1.4, protrude: [1, 2.2], alpha: [0.45, 0.9], add: true }
        : { cols: [C.black, C.deep, C.green], thick: [0.3, 0.6], pulse: 1.1, protrude: [1, 2], alpha: [0.45, 0.95], add: false },
      light: { col: awake ? C.lime : C.green, r: [1, 1.5 * k], k: [0.05, 0.2] },
    },
    // (q14) aura families ORGANIC + ATMOSPHERIC: THE COLD-BLOODED BODY. Short tapering ridge spines rooted along his
    // spine (organic, low and swept back, slow), a humid green haze that clings to his feet and trails his motion
    // (atmospheric mist); awakened the spines grow longer and the haze thickens (his real tail is drawn by the form
    // hook below). Never a creature, a head or a face. The trail is a heavy dithered smear, not the shared thread.
    family: [
      { type: 'organic', n: awake ? [3, 4] : [2, 3], roots: 'spine', len: awake ? [0.45, 0.8] : [0.3, 0.55], thick: [3, 1], segs: 5, sway: 0.25, swayFreq: 0.5, cycle: [1.8, 2.8], extend: 0.3, retract: 0.2, tension: 0.8, curl: 0.3, up: 1.0, tip: 'point', lag: 1.3, cols: [C.lime, C.green, C.black], front: 0.3 },
      { type: 'atmospheric', mist: { n: awake ? [3, 6] : [2, 4], r: [0.6, 1.1], spread: 1.0, col: awake ? '#1c3a1c' : '#142a14', density: [0.2, awake ? 0.45 : 0.32], drift: 0.6, life: [1.0, 1.8], h: 0.08 }, smoke: null, light: { col: C.green, r: [0.7, 1.2], k: [0.03, awake ? 0.12 : 0.07] }, ghost: null, front: 0.4 },
    ],
    states: { idle: 0.25, walk: 0.45, sprint: 0.9, dribble: 0.6, ability: 0.95, awakened: 0.35 },
    comps: [],
    trail: { style: 'smear', joint: 'body', cols: awake ? [C.lime, C.green, C.deep] : [C.green, C.deep, C.black], core: awake ? HOT : C.green, width: 0.2, life: 0.22, minSpeed: 7, maxSpeed: 16, k: [0.2, 0.9] },
    impacts: IMPACTS,
  };
}
// the Dinosaur Zone look (a second aura): gold motes low to the floor and a slow green ring
function zoneProfile() {
  return {
    id: 'scarymonster.zone', blend: 4, restrain: 1.3, zone: true, clocks: { fast: 9, med: 1.3, slow: 0.1, slowDepth: 0.15 },
    comps: [
      { type: 'emit', def: 'scarymonster.gold', rate: [2, 6], at: 'ring', r: 1.1, z: [0.1, 1.4], clock: 'fast' },
      { type: 'ring', period: 1.0, n: 1, r0: 0.6, r1: [1.1, 1.4], w: 0.03, col: C.gold, alpha: [0.2, 0.5] },
    ],
    impacts: { on: [{ v: 'scarymonster.darkRing', scale: 1.2 }, { v: 'scarymonster.gold', n: 10, z: 1 }] },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2) return null;
  defineAll();
  // (q14) his live ultimate overlay (live.js ULT_KIT): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'scarymonster ult'); }
  const PROFS = { base: profile(false), awake: profile(true) }, PROFZ = zoneProfile();
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis?.view ? true : Vis.view(p) > 0.01;
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const now = () => layer.now?.() ?? 0;
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: p.dir || 0 } : null);
  const play = (cx, name, at, who) => { const acts = IMPACTS[name]; if (!acts || !at) return; if (cx?.play) cx.play(acts, at, who); else v2.play(acts, at, who); };
  const dirOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const name = (p, text, pal) => { if (p === anime.player) fx.moveName?.(text, { pal: pal || ['#ffffff', C.lime], rim: C.black }); };
  const toast = (p, text) => { if (p === anime.player && text) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal: ['#ffffff', C.lime], follow: p }); };
  const formOn = (p) => !!playOf(layer)?.forms?.has?.(p, STATUS.form);
  const handOf = (p) => { const h = p?.J?.hand?.[p.d?.hand || 1]; return h ? { x: h.x, y: h.y, z: h.z || 0 } : p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + 3 } : null; };

  // ------------------------------------------------------------ the aura (own wearers; the Zone on anyone) and the prowl
  const recs = new Map();
  const zw = zoneWear(anime, { style: ID, name: 'scarymonster', looks: { [IDS.zone]: () => PROFZ }, attach: (p, prof) => v2.aura(p, prof, 'active', { observerVisible: (q) => seen(q) }) || null });
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      const mine = isMine(p), form = formOn(p);
      if (!mine && !form) { if (r) { r.au?.detach?.(); r.z?.detach?.(); r.prowl?.stop?.(); recs.delete(p); } continue; }
      const awake = form || (mine && !!p.anime?.awaken?.active), zone = p.anime?.zone?.active && p.anime.zone.id === IDS.zone;
      const kind = awake ? 'awake' : 'base';
      if (!r) { r = { au: null, form: null, z: null, prowl: null, tail: null }; recs.set(p, r); }
      if (r.form !== kind || !r.au || r.au.alive === false) { r.au?.detach?.(); r.au = v2.aura(p, PROFS[kind], 'hint', { observerVisible: (q) => seen(q) }); r.form = kind; }
      if (zone && mine && (!r.z || r.z.alive === false)) { r.z = v2.aura(p, PROFZ, 'active', { observerVisible: (q) => seen(q) }); v2.play(PROFZ.impacts.on, pt(p), p, r.z); }
      if ((!zone || !mine) && r.z) { r.z.detach?.(); r.z = null; }
      // the form's prowl: restarted whenever another pose (a move's) has finished
      if (form && !posing(p) && !p.down) r.prowl = pose(p, 'scarymonster.prowl', Infinity, {});
      if (!form && r.prowl) { r.prowl.stop?.(); r.prowl = null; }
      if (!form) r.tail = null;
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('scarymonster.'));
      r.au?.setLevel?.(awake ? 'awakened' : running || zone ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); r.z?.detach?.(); r.prowl?.stop?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'scarymonster fx sync'); } });

  // ------------------------------------------------------------ marks the draw hooks read (presentation state only)
  const marks = [];
  const mark = (m) => { marks.push({ t0: now(), ...m }); if (marks.length > 40) marks.shift(); return marks[marks.length - 1]; };
  const drop = (pred) => { for (let i = marks.length - 1; i >= 0; i--) if (pred(marks[i])) marks.splice(i, 1); };
  const trails = new Set();
  const ballTrail = (life = 1000, cols = [C.white, HOT, C.lime]) => {
    const ball = anime.world.balls?.find?.((x) => !x.heldBy) || null;
    if (!ball || !v2.trail) return;
    let tr = null;
    try { tr = v2.trail(ball, { style: 'thread', joint: 'ball', cols, core: '#ffffff', width: 0.08, life: 0.25, minSpeed: 0, maxSpeed: 1, minDist: 0.1 }); } catch { tr = null; }
    if (tr) { trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, life); }
  };
  let world = null;   // { who, t0, on, restore } - The World as the viewer sees it

  // ------------------------------------------------------------ the cue handler (fx3 registry, prefix 'scarymonster')
  const handler = (e, cx) => {
    const p = e.who, s = e.stage;
    switch (e.type) {
      case 'scarymonster:tskip':
        if (s === 'start') { pose(p, 'scarymonster.skip', 0.34, { side: e.side || 1 }); sfx('scarymonster.skip', p, { v: 0.8 }); }
        else if (s === 'skip') {
          if (e.from && p?.pos) { try { fx.afterimage?.(p, C.black, { dx: e.from.x - p.pos.x, dy: e.from.y - p.pos.y, life: 0.32, alpha: 0.6 }); } catch { /* (no snapshot) */ } }
          play(cx, 'skip', { ...pt(p), dir: dirOf(e.dir) }, p);
          mark({ kind: 'skip', who: p, from: e.from, dir: e.dir, side: e.side || 1, dur: 0.32 });
          v3?.ghosts?.(p, { col: C.green, every: 0.04, life: 0.2, dur: 0.2 });
        } else if (s === 'flick') {
          play(cx, 'flick', pt(p), p); sfx('scarymonster.flick', p, { v: 0.8 });
          if (e.stunned && e.victim) { play(cx, 'stun', pt(e.victim), e.victim); mark({ kind: 'frags', at: e.to, dur: 0.4 }); }
          name(p, 'TIME SKIP');
        }
        break;
      case 'scarymonster:revolver':
        if (s === 'draw') { pose(p, 'scarymonster.aim', 0.3, { fire: 0.14 }); play(cx, 'draw', pt(p), p); sfx('scarymonster.draw', p, { v: 0.6 }); mark({ kind: 'gun', who: p, to: e.to, dur: 0.32, fire: 0.14 }); }
        else if (s === 'fire') { const h = handOf(p); play(cx, 'muzzle', h ? { ...h, dir: dirOf(e.to && p?.pos ? { x: e.to.x - p.pos.x, y: e.to.y - p.pos.y } : null) } : pt(p, CHEST), p); sfx('scarymonster.shot', p, { v: 0.9 }); ballTrail(900, [C.white, C.white, C.lime]); name(p, 'REVOLVER PASS'); }
        else if (s === 'catch') { const q = e.mate; if (q) { play(cx, 'receive', pt(q), q); sfx('scarymonster.catch', q, { v: 0.8 }); mark({ kind: 'boost', who: q, dur: 2.5 }); } }
        else if (s === 'miss') { play(cx, 'miss', pt(p), p); sfx('scarymonster.fizzle', p, { v: 0.4 }); }
        break;
      case 'scarymonster:leg':
        if (s === 'aim') { pose(p, 'scarymonster.aim', 0.42, { low: true, fire: LEG_FIRE }); sfx('scarymonster.draw', p, { v: 0.5 }); mark({ kind: 'gun', who: p, to: e.to, dur: 0.38, fire: LEG_FIRE, low: true }); }
        else if (s === 'hit') {
          const q = e.victim, h = handOf(p);
          sfx('scarymonster.shot', p, { v: 0.8 });
          if (h && e.to) mark({ kind: 'streak', a: h, b: { x: e.to.x, y: e.to.y, z: 0.3 }, dur: 0.2, low: true });
          if (q) { play(cx, 'legHit', pt(q), q); sfx('scarymonster.thump', q, { v: 0.9 }); sfx('scarymonster.slow', q, { v: 0.6 }); drop((m) => m.kind === 'slow' && m.who === q); mark({ kind: 'slow', who: q, dur: e.dur || LEG.dur }); }
          name(p, 'LEG SHOT');
        } else if (s === 'miss') { play(cx, 'miss', pt(p), p); sfx('scarymonster.fizzle', p, { v: 0.4 }); }
        break;
      case 'scarymonster:bullet':
        if (s === 'aim') { pose(p, 'scarymonster.aim', 0.42, { fire: 0.3 }); sfx('scarymonster.draw', p, { v: 0.6 }); mark({ kind: 'gun', who: p, to: e.to, dur: 0.4, fire: 0.3 }); }
        else if (s === 'knock' || s === 'pull' || s === 'fail') {
          const h = handOf(p), to = e.to;
          sfx('scarymonster.shot', p, { v: 1 }); sfx('scarymonster.whistle', p, { v: 0.6 });
          if (h && to) mark({ kind: 'streak', a: h, b: { x: to.x, y: to.y, z: to.z ?? 3.5 }, dur: 0.22 });
          if (s === 'knock') { play(cx, 'knock', { x: to.x, y: to.y, z: to.z ?? 3.5, dir: dirOf(p?.pos ? { x: p.pos.x - to.x, y: p.pos.y - to.y } : null) }, p); sfx('scarymonster.knock', e.victim || p, { v: 1 }); ballTrail(1600, [C.gold, C.lime, C.green]); name(p, 'BULLET PRESSURE'); }
          else if (s === 'pull') { play(cx, 'pull', { x: to.x, y: to.y, z: to.z ?? 1 }, p); ballTrail(1600, [C.gold, C.lime, C.green]); name(p, 'BULLET PRESSURE'); }
          else if (to) { play(cx, 'deflect', { x: to.x, y: to.y, z: to.z ?? 3 }, p); sfx('scarymonster.deflect', e.victim || p, { v: 0.7 }); }
          else { play(cx, 'miss', pt(p), p); sfx('scarymonster.fizzle', p, { v: 0.4 }); }
        } else if (s === 'catch') play(cx, 'catch', pt(p), p);
        break;
      case 'scarymonster:world':
        if (s === 'stop') { pose(p, 'scarymonster.world', 0.6, {}); sfx('scarymonster.world', p, { v: 1 }); world = { who: p, t0: now(), on: false, restore: null }; toast(p, e.toast); name(p, 'THE WORLD', ['#ffffff', C.lime]); }
        else if (s === 'on') {
          play(cx, 'worldOn', pt(p), p);
          if (!world || world.who !== p) world = { who: p, t0: now() - WORLD.stop, on: false, restore: null };
          world.on = now(); world.frozen = (e.frozen || []).filter((f) => f.ok).map((f) => f.who);
        } else if (s === 'restore') { play(cx, 'restore', pt(p), p); sfx('scarymonster.restore', p, { v: 0.9 }); if (world) world.restore = now(); else world = { who: p, t0: now(), on: null, restore: now() }; }
        break;
      case 'scarymonster:zone':
        if (s === 'on') { if (!isMine(p)) zw.aura(p); sfx('scarymonster.zone', p, { v: 0.7 }); name(p, 'DINOSAUR', ['#ffffff', C.gold]); }
        else if (s === 'pickup') { play(cx, 'pickup', pt(p), p); sfx('scarymonster.steal', p, { v: 0.5 }); }
        break;
      case 'scarymonster:awaken':
        if (s === 'start') {
          play(cx, 'awaken', pt(p), p); sfx('scarymonster.growl', p, { v: 0.6 });
          if (e.stole) { play(cx, 'steal', e.from || pt(e.stole), e.stole); sfx('scarymonster.steal', p, { v: 0.9 }); }
        }
        break;
      default:
        if (e.type === 'ability:fail' && e.who === anime.player && e.ab?.id?.startsWith('scarymonster.')) sfx('scarymonster.fizzle', p, { v: 0.35 });
    }
  };
  const offCue = v3?.cues?.register?.(ID, handler) || null;
  const offBus = offCue ? null : layer.bus.on('*', (e) => { if (String(e.type || '').startsWith('scarymonster:')) handler(e, null); });

  // ------------------------------------------------------------ draw helpers
  const px = (ctx, x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const ellipse = (ctx, cx, cy, r, col, { dash = 0, n = 64, squash = 1, from = 0, to = TAU } = {}) => {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (dash && (i % dash) >= dash / 2) continue; const a = from + ((to - from) * i) / n; ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r * squash), 1, 1); }
  };
  const ringN = (r) => Math.max(48, Math.round(TAU * r));
  const line = (ctx, a, b, col, w = 1) => {
    const dx = b.x - a.x, dy = b.y - a.y, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0, o = w >> 1;
    ctx.fillStyle = col;
    for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(a.x + (dx * i) / (n || 1)) - o, Math.round(a.y + (dy * i) / (n || 1)) - o, w, w);
  };

  // ------------------------------------------------------------ the tail (presentation state per wearer, sim-time steps)
  // a chain of N joints from the small of his back: each follows the one before at a fixed length with lag (turns
  // swing it out, then it trails), sways with his run, rests near the floor when he stands, and its last joints reach
  // down to the ball at every dribble contact (the ball's own low point: the tail meets it, never the other way round)
  const TN = 9, TL = AWAKEN.tail.h / TN;
  function tailStep(p, r, dt) {
    const f = p.bodyFacing ?? p.facing ?? 0, fx0 = Math.cos(f), fy0 = Math.sin(f), v = Math.hypot(p.vel?.x || 0, p.vel?.y || 0), t = now();
    const root = { x: p.pos.x - fx0 * 0.45, y: p.pos.y - fy0 * 0.45, z: (p.z || 0) + 1.7 };
    if (!r.tail || r.tail.length !== TN + 1 || Math.hypot(r.tail[0].x - root.x, r.tail[0].y - root.y) > 6) {
      r.tail = []; for (let i = 0; i <= TN; i++) r.tail.push({ x: root.x - fx0 * TL * i, y: root.y - fy0 * TL * i, z: Math.max(0.2, root.z - i * 0.28) });
    }
    const T = r.tail;
    T[0].x = root.x; T[0].y = root.y; T[0].z = root.z;
    const sway = Math.sin(t * (4 + v * 0.35)) * clamp(v / 14, 0.15, 1) * 0.55;
    const b = p.ball, low = b && Number.isFinite(b.z) && b.z < 1.4 ? 1 - b.z / 1.4 : 0;
    r.contact = low > 0.55;
    for (let i = 1; i <= TN; i++) {
      const u = i / TN, side = { x: -fy0, y: fx0 }, sw = sway * u * u;
      // the rest pose: straight back from his facing, curving down to the floor, the sway sideways
      const curl = 0.22 * Math.sin(Math.PI * u) + sw * 0.6;
      let tx = T[i - 1].x - fx0 * TL + side.x * curl, ty = T[i - 1].y - fy0 * TL + side.y * curl, tz = 0.12 + (root.z - 0.12) * (1 - u) * (1 - u);
      // the dribble: the last third reaches round to the ball's low point
      if (low > 0 && u > 0.6 && b) { const k = low * (u - 0.6) / 0.4; tx += (b.x - tx) * k; ty += (b.y - ty) * k; tz += ((b.z || 0) - tz) * k; }
      const lag = 1 - Math.exp(-dt * (14 - 7 * u));
      T[i].x += (tx - T[i].x) * lag; T[i].y += (ty - T[i].y) * lag; T[i].z += (tz - T[i].z) * lag;
      // keep the segment length (the chain never stretches)
      const dx = T[i].x - T[i - 1].x, dy = T[i].y - T[i - 1].y, dz = T[i].z - T[i - 1].z, d = Math.hypot(dx, dy, dz) || 1, k2 = TL / d;
      if (d > TL) { T[i].x = T[i - 1].x + dx * k2; T[i].y = T[i - 1].y + dy * k2; T[i].z = T[i - 1].z + dz * k2; }
    }
    if (r.contact && !r.wasContact && t - (r.lastTap || -9) > 0.18) { r.lastTap = t; v2.play(IMPACTS.tap, { x: T[TN].x, y: T[TN].y, z: 0.1 }, p); sfx('scarymonster.tap', p, { v: 0.4 }); }
    r.wasContact = r.contact;
  }
  function tailDraw(ctx, p, r) {
    const T = r.tail; if (!T) return;
    // its shadow on the floor first, then the chain from the tip in (the root last: over the body's back)
    ctx.globalAlpha = 0.25;
    for (let i = 1; i <= TN; i++) line(ctx, W2S(T[i - 1].x, T[i - 1].y, 0), W2S(T[i].x, T[i].y, 0), C.black, Math.max(1, Math.round(3 * (1 - i / TN))));
    ctx.globalAlpha = 1;
    for (let i = TN; i >= 1; i--) {
      const u = i / TN, a = W2S(T[i - 1].x, T[i - 1].y, T[i - 1].z), b = W2S(T[i].x, T[i].y, T[i].z), w = Math.max(1, Math.round(1 + 2 * (1 - u)));
      if (w > 1) line(ctx, a, b, C.black, w + 1);
      line(ctx, a, b, w > 1 ? C.green : LIME2, w);
      if (w > 1) line(ctx, { x: a.x, y: a.y - 1 }, { x: b.x, y: b.y - 1 }, i % 3 === 0 ? C.lime : LIME2, 1);
    }
    if (r.contact) { const e = W2S(T[TN].x, T[TN].y, T[TN].z); px(ctx, e.x - 1, e.y - 1, HOT, 3, 3); }
  }
  let lastT = null;
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = now(), dt = lastT == null ? 1 / 60 : clamp(t - lastT, 0, 0.1);
      lastT = t;
      // the tails of the form (under the bodies: behind him); hidden while his own live cinematic draws its own
      const lr = anime.live?.run;
      for (const [p, r] of recs) {
        if (!p?.pos || !formOn(p) || !seen(p)) continue;
        if (lr && lr.who === p && lr.T < lr.dur) { r.tail = null; continue; }
        if (dt > 0) tailStep(p, r, dt);
        tailDraw(ctx, p, r);
      }
      for (let i = marks.length - 1; i >= 0; i--) if (t - marks[i].t0 > marks[i].dur) marks.splice(i, 1);
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'slow' && m.who?.pos && seen(m.who)) {
          // the slow: a green-gold ring at his feet with chevrons pressing down, fading at the end
          const c = W2S(m.who.pos.x, m.who.pos.y), tail = clamp((m.dur - age) / 0.4, 0, 1), r = 1.1 * PPF;
          ctx.globalAlpha = 0.8 * tail;
          ellipse(ctx, c.x, c.y, r, C.gold, { n: ringN(r), squash: 0.55, dash: 8, from: age * 2, to: age * 2 + TAU });
          ellipse(ctx, c.x, c.y, r - 2, C.lime, { n: ringN(r), squash: 0.55, dash: 4, from: -age * 3, to: -age * 3 + TAU });
          const k = (age * 2) % 1;
          for (const sx of [-1, 1]) { const x = c.x + sx * (r + 2), y = c.y - 6 + Math.round(k * 5); px(ctx, x - 1, y, C.gold, 3, 1); px(ctx, x, y + 1, C.gold); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'frags' && m.at) {
          // the flick's angular contact fragments on the floor
          const c = W2S(m.at.x, m.at.y), u = smooth(age / 0.3);
          ctx.globalAlpha = 0.9 * (1 - u);
          for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3, d = 3 + 9 * u; px(ctx, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d * 0.55, k & 1 ? C.lime : C.white, 2, 1); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'boost' && m.who?.pos && seen(m.who)) {
          // the Revolver receiver: a small gold tick ring while his quicker shot lasts
          const c = W2S(m.who.pos.x, m.who.pos.y), r = 0.9 * PPF, tail = clamp((m.dur - age) / 0.3, 0, 1);
          ctx.globalAlpha = 0.6 * tail;
          ellipse(ctx, c.x, c.y, r, C.gold, { n: ringN(r), squash: 0.55, dash: 6, from: age * 3, to: age * 3 + TAU });
          ctx.globalAlpha = 1;
        }
      }
      // The World: the frozen ones hold their place (a still white tick ring at their feet)
      if (world?.on && !world.restore) for (const q of world.frozen || []) {
        if (!q?.pos || !seen(q)) continue;
        const c = W2S(q.pos.x, q.pos.y), r = 1.2 * PPF;
        ctx.globalAlpha = 0.75; ellipse(ctx, c.x, c.y, r, C.white, { n: 24, squash: 0.55 }); ctx.globalAlpha = 1;
        for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.785; px(ctx, c.x + Math.cos(a) * (r + 2), c.y + Math.sin(a) * (r + 2) * 0.55, C.lime, 2, 2); }
      }
    } catch (e) { layer.report?.(e, 'scarymonster ground'); }
  });
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const m of marks) {
        const age = t - m.t0;
        if (m.kind === 'skip' && m.who?.pos && m.from) {
          // the crossover ribbon: a thin green-yellow arc at ball height from where he was to where he is
          const a = W2S(m.from.x, m.from.y, 1.3), b = W2S(m.who.pos.x, m.who.pos.y, 1.3), u = smooth(age / 0.1), fade = 1 - smooth((age - 0.12) / 0.2);
          const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
          ctx.globalAlpha = 0.9 * fade;
          let prev = null;
          for (let i = 0; i <= 12 * u; i++) {
            const f2 = i / 12, bend = Math.sin(Math.PI * f2) * 5 * (m.side || 1);
            const q = { x: a.x + dx * f2 - (dy / L) * bend, y: a.y + dy * f2 + (dx / L) * bend };
            if (prev) { line(ctx, prev, q, i & 1 ? C.lime : HOT); }
            prev = q;
          }
          // the sharp foot-contact flash where he lands
          if (age < 0.08) { const f = W2S(m.who.pos.x, m.who.pos.y, 0); px(ctx, f.x - 3, f.y, C.white, 7, 1); px(ctx, f.x, f.y - 2, C.white, 1, 4); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'gun' && m.who?.pos && seen(m.who)) {
          // the energy revolver: a short clean pixel barrel in his strong hand, pointed at the target; a muzzle flash
          const h = handOf(m.who); if (!h) continue;
          const to = m.to || { x: h.x + Math.cos(m.who.bodyFacing ?? 0), y: h.y + Math.sin(m.who.bodyFacing ?? 0) };
          const a = W2S(h.x, h.y, h.z), d = W2S(to.x, to.y, m.low ? 0.3 : h.z), L = Math.hypot(d.x - a.x, d.y - a.y) || 1, ux = (d.x - a.x) / L, uy = (d.y - a.y) / L;
          const out = smooth(age / 0.08), fade = 1 - smooth((age - m.dur + 0.08) / 0.08);
          ctx.globalAlpha = fade;
          const tip = { x: a.x + ux * 7 * out, y: a.y + uy * 7 * out };
          line(ctx, { x: a.x - uy, y: a.y + ux }, { x: tip.x - uy, y: tip.y + ux }, C.black, 2);
          line(ctx, a, tip, C.lime, 2);
          line(ctx, { x: a.x - uy * 1.5, y: a.y + ux * 1.5 }, { x: a.x - uy * 3 - ux, y: a.y + ux * 3 - uy }, C.deep, 2);   // the grip
          px(ctx, tip.x - 1, tip.y - 1, C.gold, 2, 2);
          if (age >= m.fire && age < m.fire + 0.06) { px(ctx, tip.x + ux * 2 - 2, tip.y + uy * 2 - 2, '#ffffff', 5, 5); px(ctx, tip.x + ux * 5 - 1, tip.y + uy * 5 - 1, HOT, 3, 3); }
          ctx.globalAlpha = 1;
        } else if (m.kind === 'streak' && m.a && m.b) {
          // a long narrow green-gold pressure streak with a white core, gone in a blink, a bright flash at the far end
          const a = W2S(m.a.x, m.a.y, m.a.z), b = W2S(m.b.x, m.b.y, m.b.z), u = smooth(age / 0.05), fade = 1 - smooth((age - 0.05) / (m.dur - 0.05));
          const e = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
          ctx.globalAlpha = 0.9 * fade;
          line(ctx, { x: a.x, y: a.y + 1 }, { x: e.x, y: e.y + 1 }, C.gold);
          line(ctx, a, e, C.lime);
          const s0 = 0.3 + 0.7 * u; line(ctx, { x: a.x + (e.x - a.x) * s0 * 0.6, y: a.y + (e.y - a.y) * s0 * 0.6 }, e, '#ffffff');
          if (u >= 1 && age < 0.12) { px(ctx, b.x - 2, b.y - 2, '#ffffff', 5, 5); px(ctx, b.x - 4, b.y, HOT, 9, 1); px(ctx, b.x, b.y - 4, HOT, 1, 9); }
          ctx.globalAlpha = 1;
        }
      }
    } catch (e) { layer.report?.(e, 'scarymonster air'); }
  });
  // The World as the viewer sees it: a full colour inversion at the stop and at the restore (brief), and between them
  // a dim green-black cast with sharp time-fracture lines at the screen's edges (the field stays readable)
  anime.hooks.draw.screen?.push?.((ctx, W, Hh) => {
    try {
      if (!world) return;
      const t = now(), age = t - world.t0;
      if (world.restore && t - world.restore > 0.5) { world = null; return; }
      if (age > WORLD.stop + WORLD.dur + WORLD.restore + 1) { world = null; return; }
      const inv = world.restore ? 1 - smooth((t - world.restore) / 0.35) : age < WORLD.stop + 0.1 ? smooth(age / 0.06) : 1 - smooth((age - WORLD.stop - 0.1) / 0.25);
      ctx.save();
      if (inv > 0.02) { ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = inv; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, Hh); }
      if (world.on && !world.restore) {
        const k = smooth((t - world.on) / 0.3);
        ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.35 * k; ctx.fillStyle = '#8fb08a'; ctx.fillRect(0, 0, W, Hh);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.7 * k;
        // the fractures: jagged lines in from the corners (fixed shapes, slow pulse)
        const pulse = 0.6 + 0.4 * Math.sin((t - world.on) * 6);
        for (let i = 0; i < 6; i++) {
          const cx0 = i % 2 ? W : 0, cy0 = i < 2 ? 0 : i < 4 ? Hh : Hh / 2;
          let x = cx0, y = cy0;
          const ang = Math.atan2(Hh / 2 - cy0, W / 2 - cx0) + Math.sin(i * 12.9898) * 0.35;
          ctx.globalAlpha = 0.6 * k * pulse;
          for (let j = 1; j <= 5; j++) {
            const a = ang + Math.sin(i * 78.233 + j * 3.1) * 0.5, L = Math.min(W, Hh) * 0.05;
            const nx = x + Math.cos(a) * L, ny = y + Math.sin(a) * L;
            line(ctx, { x, y }, { x: nx, y: ny }, j % 2 ? C.lime : '#ffffff', j < 3 ? 2 : 1);
            x = nx; y = ny;
          }
        }
        // the clock: five ticks counting down along the top edge
        const left = Math.max(0, WORLD.dur - (t - world.on)), n = Math.ceil(left);
        for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.8 * k; px(ctx, W / 2 - 22 + i * 10, 6, i < n ? C.lime : '#3a3a3a', 6, 3); }
      }
      ctx.restore();
    } catch (e) { layer.report?.(e, 'scarymonster screen'); }
  });

  return {
    zones: zw,
    off: () => { ultOff?.(); offCue?.(); offBus?.(); for (const r of recs.values()) { r.au?.detach?.(); r.z?.detach?.(); r.prowl?.stop?.(); } recs.clear(); zw?.off(); for (const tr of trails) tr?.stop?.(); trails.clear(); marks.length = 0; world = null; },
  };
}
