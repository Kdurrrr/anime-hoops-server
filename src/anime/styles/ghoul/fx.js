// GHOUL presentation (request 13 s.21 "Visual identity"; docs/anime/ghoul.md): deep crimson, hot red, burgundy,
// near-black, pale white. The kagune are drawn as segmented, tense appendages rooted at the REAL player's back (the
// 'ghoul.kagune' prop kind): each a chain of points that lags his body, sways on its own clock (no two in step) and
// snaps - whip-like, not fluid like Symbiote's - with dark plates along a red core and a pointed tip. No eyes, no face,
// no creature. Every move is drawn from the 'ghoul:*' events through the cue registry; nothing here is read by the sim.
import { ID, PALETTE as C } from './config.js';
import { KAGUNE } from './index.js';
import { defineV } from '../../fx/prims.js';
import { definePose, H } from '../../anim/pose.js';
import { registerUlt } from '../../live/ult.js';
import { ultKit } from './live.js';
import { PPF, HZ } from '../../../config.js';
import { tendril, FOUR } from './kagune.js';

const HAND = 1.9, HEAD = 3.4, CHEST = 2.6;
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('ghoul.mote', { kind: 'spark', colors: [C.red, C.crimson, C.pale], core: '#ffffff', life: [0.2, 0.36], size: [0.02, 0.035], speed: [0.2, 0.5], up: [0.6, 1.6], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('ghoul.shard', { kind: 'poly', sides: 3, colors: [C.crimson, C.red, C.black], life: [0.2, 0.4], size: [0.05, 0.1], speed: [3, 8], up: [1, 4], gravity: 16, spin: [6, 12], w: 0.015, alpha: 'fadeOut', layer: 'air' });
  defineV('ghoul.flash', { kind: 'flare', colors: ['#ffffff', C.red], core: '#ffffff', life: [0.07, 0.11], size: [0.26, 0.38], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('ghoul.slash', { kind: 'streak', colors: ['#ffffff', C.red, C.crimson], life: [0.1, 0.18], len: [1.0, 1.8], speed: [14, 20], dir: 'with', spread: 0.35, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('ghoul.floor', { kind: 'shock', colors: ['#ffffff', C.red, C.crimson], core: '#ffffff', life: [0.14, 0.2], size: [0.45, 0.6], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('ghoul.ring', { kind: 'fring', gaps: 5, colors: ['#ffffff', C.red, C.crimson, C.burgundy], core: '#ffffff', life: [0.3, 0.38], size: [1.0, 1.3], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('ghoul.stun', { kind: 'fring', gaps: 4, colors: ['#ffffff', C.red, C.black], core: '#ffffff', life: [0.36, 0.46], size: [0.4, 0.5], w: 0.02, spin: [3, 5], alpha: 'fadeOut', layer: 'air' });
  defineV('ghoul.dust', { kind: 'smoke', colors: [C.burgundy, C.black, '#2a0612'], life: [0.3, 0.5], size: [0.2, 0.4], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('ghoul.ghost', { kind: 'afterimage', colors: [C.crimson], life: [0.18, 0.28], alphaMax: 0.4 });
}

// the lunge (Hungered Pressure, Predator's Grasp): low and forward, one arm driven out at the ball
definePose('ghoul.lunge', { in: 0.04, out: 0.16, dur: 0.4, at(p, u, t, o, P) {
  P.crouch = 0.6; P.lf = 0.6; P.wide = 0.5; P.nod = 0.2;
  H(P, 1, 1.3, 0.2, 0.0, 1, 1);
  H(P, -1, -0.3, -0.6, -0.9, 1, 2);
} });

// ------------------------------------------------------------ the kagune (the 'ghoul.kagune' prop kind)
// (q14) Drawn by kagune.js tendril(): the same tapering, segmented, pointed limbs as the Awakening and the ultimate,
// rooted at the anchor on his lower back, each on its own sway clock, leaning away from where he runs. Pure: no chain
// state. One kagune rises behind him; two or more fan out in pairs (low ones sideways, high ones up and curling).
const SOLO = { side: 1, elev: 1.25, curl: 0.5, f: 0.75, ph: 1.3, L: 1 };
export function drawKagune(c, X, Y, pr, { p, t }) {
  const n = Math.min(4, pr.n || 1), vx = p.vel?.x ?? p.vx ?? 0, lean = Math.max(-0.5, Math.min(0.5, -vx / 30));
  const map = (dx, dy, dz) => [X + dx * PPF, Y + (dy - dz * HZ) * PPF];
  for (let k = 0; k < n; k++) {
    const K = n === 1 ? SOLO : FOUR[n === 2 ? k * 2 + 1 : k];
    tendril(c, map, { ...K, n: 7, L: (pr.h ?? 3) * K.L, grow: 1, t, elev: K.elev + lean * K.side, sway: 0.28, w0: (pr.px || 3) + 1, back: 0.3, a: 0.95 });
  }
}

function auraProfile(awake) {
  const P = {
    id: awake ? 'ghoul.awake' : 'ghoul', blend: 3, restrain: 1.6, style: 'ghoul', palette: C, awakened: awake,
    clocks: { fast: 9, med: 1.4, slow: 0.12, slowDepth: 0.14, expand: 0.05 },
    base: {
      outline: { cols: [C.black, C.crimson], thick: [0.2, awake ? 0.7 : 0.45], pulse: 1.1, protrude: [1, awake ? 4 : 2], alpha: [0.5, 1], add: false },
      tongues: [],
      light: { col: C.crimson, r: [1, 1.6], k: [0.08, 0.22] },
    },
    // (q14) the ORGANIC family: kagune rooted at the hips - tapering, tense (whip, not rubber), pointed, curling - never
    // a creature. One short one flickers out at rest; four long ones awakened. Idle low, awakened high.
    family: { type: 'organic', n: awake ? [2, 4] : [0, 1], roots: 'hips', len: awake ? [1.4, 2.8] : [0.6, 1.3], thick: [4, 1], segs: 8, sway: 0.3, swayFreq: 1.1, cycle: awake ? [1.6, 2.6] : [1.2, 2.0], extend: 0.25, retract: 0.12, tension: 0.85, curl: 0.8, up: 0.45, tip: 'point', lag: 1.2, cols: ['#ff6f8f', C.crimson, C.black], front: 0.2 },
    states: { idle: 0.3, walk: 0.4, sprint: 0.75, dribble: 0.5, awakened: 0.3 },
    comps: [{ type: 'emit', def: 'ghoul.mote', rate: [1, awake ? 5 : 2], at: 'body', clock: 'med' }],
    trail: { style: 'segments', joint: 'feet', cols: [C.red, C.crimson, C.black], core: C.pale, width: 0.1, life: 0.22, minSpeed: 7, maxSpeed: 15, k: [0.2, 0.8] },
    motion: { tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'ghoul.ghost', n: 1 }] } },
    react: { takeoff: [{ v: 'ghoul.floor', scale: 0.8 }], land: [{ v: 'ghoul.floor', scale: 0.9 }, { v: 'ghoul.dust', n: 2 }] },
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
  try { ultOff = registerUlt(ID, ultKit, { impactFrames: false }); } catch (e) { layer.report?.(e, 'ghoul ult'); }
  const offProp = fx.v4?.registerProp?.(KAGUNE, drawKagune);
  const isMe = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v.y ?? 0, v.x ?? 0);
  const sfx = (name, p, o = {}) => { try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const say = (p, text, pal = ['#ffffff', C.red]) => { try { fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); } catch { /* */ } };
  const pose = (p, name, dur, o) => { try { anime.anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };

  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint'); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'ghoul.hunger';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('ghoul.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'ghoul fx sync'); } });

  // the move kagune: a quick lash drawn in the air pass from p to a point (Rampage, Pressure, Grasp, Centipede)
  const lashes = [];   // { p, to, t0, dur, n }
  const tn = () => performance.now() / 1000;
  const lash = (p, to, dur = 0.35, n = 2) => { if (p && to) lashes.push({ p, to: { x: to.x, y: to.y }, t0: tn(), dur, n }); };
  const ghosts = new Map();
  const ghostOn = (p, dur) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col: C.crimson, every: 0.05, life: 0.24, alpha: 0.4, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'ghoul:tendrilRampage':
        if (S === 'lash') { if (e.victimAt) lash(p, e.victimAt, 0.4, 3); cx.play([{ v: 'ghoul.floor', scale: 0.7 }], A); sfx('ghoul.lash', p, { v: 0.9 }); }
        else if (S === 'dash') { ghostOn(p, 0.4); v3.speedLines(pt(p.pos, 1.0), { dir: ang({ x: e.to.x - A.x, y: e.to.y - A.y }), n: 6, col: C.red, core: '#ffffff' }); sfx('ghoul.dash', p, { v: 0.8 }); }
        else if (S === 'past') { ghostOff(p); if (e.stunned && e.victimAt) { cx.play([{ v: 'ghoul.stun', n: 1, z: HEAD + 0.4 }, { v: 'ghoul.slash', n: 3, z: CHEST }], pt(e.victimAt)); sfx('ghoul.stun', p, { v: 0.7 }); } }
        break;
      case 'ghoul:tendrilFade':
        if (S === 'back') { lash(p, { x: A.x + Math.cos(p.facing || 0) * -3, y: A.y + Math.sin(p.facing || 0) * -3 }, 0.3, 2); cx.play([{ v: 'ghoul.floor', scale: 0.6 }, { v: 'ghoul.dust', n: 2 }], A); }
        else if (S === 'score') { cx.play([{ v: 'ghoul.ring' }, { v: 'ghoul.shard', n: 6, z: 1 }], A); sfx('ghoul.score', p, { v: 0.8 }); }
        break;
      case 'ghoul:hungeredPressure':
        if (S === 'lunge') { pose(p, 'ghoul.lunge', 0.3); if (e.victimAt) lash(p, e.victimAt, 0.3, 3); sfx('ghoul.lash', p, { v: 0.9 }); }
        else if (S === 'steal') { if (e.victimAt) cx.play([{ v: 'ghoul.flash', n: 1, z: HAND }, { v: 'ghoul.shard', n: 6, z: HAND }], pt(e.victimAt)); sfx('ghoul.grab', p, { v: 0.9 }); }
        else if (S === 'dash') { ghostOn(p, 0.4); cx.play([{ v: 'ghoul.slash', n: 3, z: 1.2 }], { ...A, dir: ang(e.dir) }); sfx('ghoul.dash', p, { v: 0.8 }); }
        else if (S === 'whiff') sfx('ghoul.whiff', p, { v: 0.4 });
        break;
      case 'ghoul:kaguneLeap':
        if (S === 'wind') { cx.play([{ v: 'ghoul.floor', scale: 0.7 }, { v: 'ghoul.dust', n: 3 }], A); }
        else if (S === 'leap') { ghostOn(p, 0.5); lash(p, e.to, 0.45, 4); v3.speedLines(pt(p.pos, 1.0), { dir: ang(e.dir), n: 7, col: C.crimson, core: '#ffffff' }); sfx('ghoul.dash', p, { v: 0.9 }); }
        else if (S === 'steal') { ghostOff(p); if (e.victimAt) cx.play([{ v: 'ghoul.flash', n: 1, z: HAND }, { v: 'ghoul.shard', n: 8, z: HAND }], pt(e.victimAt)); sfx('ghoul.grab', p, { v: 1 }); }
        else if (S === 'land') { ghostOff(p); cx.play([{ v: 'ghoul.floor', scale: 0.8 }, { v: 'ghoul.dust', n: 3 }], A); }
        break;
      case 'ghoul:kaguneDrive':
        if (S === 'drive') { ghostOn(p, 0.4); lash(p, e.to, 0.36, 2); sfx('ghoul.dash', p, { v: 0.9 }); }
        else if (S === 'stun') { ghostOff(p); cx.play([{ v: 'ghoul.ring', scale: 0.8 }, { v: 'ghoul.dust', n: 4 }], A); for (const q of e.victimsAt || []) cx.play([{ v: 'ghoul.stun', n: 1, z: HEAD + 0.4 }], pt(q)); if ((e.victimsAt || []).length) sfx('ghoul.stun', p, { v: 0.8 }); }
        break;
      case 'ghoul:predatorsGrasp':
        if (S === 'reach') { pose(p, 'ghoul.lunge', 0.45); if (e.victimAt) lash(p, e.victimAt, 0.5, 4); sfx('ghoul.lash', p, { v: 1 }); }
        else if (S === 'pull') { if (e.from) cx.play([{ v: 'ghoul.flash', n: 1, z: HAND }, { v: 'ghoul.shard', n: 6, z: HAND }], pt(e.from)); sfx('ghoul.grab', p, { v: 1 }); }
        break;
      case 'ghoul:centipedeFastbreak':
        if (S === 'grab') { if (e.victimAt) lash(p, e.victimAt, 0.8, 4); sfx('ghoul.lash', p, { v: 1 }); sfx('ghoul.hum', p, { v: 0.7 }); }
        else if (S === 'take') { if (e.from) cx.play([{ v: 'ghoul.flash', n: 1, z: HAND }, { v: 'ghoul.shard', n: 8, z: HAND }], pt(e.from)); sfx('ghoul.grab', p, { v: 1 }); }
        else if (S === 'release') { cx.play([{ v: 'ghoul.ring', scale: 0.7 }, { v: 'ghoul.slash', n: 4, z: 7 }], A); sfx('ghoul.launch', p, { v: 1 }); }
        else if (S === 'score') { cx.play([{ v: 'ghoul.ring' }, { v: 'ghoul.shard', n: 10, z: 1 }], A); say(p, '+3'); sfx('ghoul.score', p, { v: 1 }); }
        break;
      case 'ghoul:hunger':
        if (S === 'on') { cx.play([{ v: 'ghoul.ring', scale: 0.6 }], A); sfx('ghoul.hum', p, { v: 0.6 }); }
        else if (S === 'feed' && e.victimAt) { lash(p, e.victimAt, 0.4, 1); cx.play([{ v: 'ghoul.stun', n: 1, z: HEAD + 0.4 }], pt(e.victimAt)); sfx('ghoul.feed', p, { v: 0.8 }); }
        break;
      default: break;
    }
  });

  // the move kagune in the air pass: segmented lashes from his back to the point, out and back in `dur`
  anime.hooks.draw.air?.push?.((c) => {
    if (!lashes.length) return;
    const t = tn();
    for (let i = lashes.length - 1; i >= 0; i--) {
      const L = lashes[i], k = (t - L.t0) / L.dur;
      if (k >= 1 || !anime.world.athletes.includes(L.p)) { lashes.splice(i, 1); continue; }
      // (q14) the same limbs as the Awakening (kagune.js), shot out of the lower back at the point and drawn back
      const out = k < 0.4 ? 1 - (1 - k / 0.4) ** 3 : 1 - ((k - 0.4) / 0.6) ** 3, p = L.p, X = p.pos.x * PPF, Y = (p.pos.y - CHEST * HZ) * PPF;
      const aim = { dx: L.to.x - p.pos.x, dy: L.to.y - p.pos.y, dz: HAND - CHEST }, D = Math.hypot(aim.dx, aim.dy) + 0.5;
      const map = (dx, dy, dz) => [X + dx * PPF, Y + (dy - dz * HZ) * PPF];
      for (let j = 0; j < L.n; j++) tendril(c, map, { n: 8, L: Math.min(16, D) * 1.05, grow: out, side: (Math.sign(aim.dx) || 1) * (j % 2 ? -1 : 1), elev: 0.4 + j * 0.22, curl: 0.4, back: 0.1, t: t + j, f: 1.4, ph: j * 2, sway: 0.12, w0: 3, aim, aimK: 0.9 });
    }
  });

  const bus = layer.bus;
  const offs = [bus.on('ability:fail', (e) => { try { if (e.ab?.id?.startsWith('ghoul.') && e.who?.isPlayer) sfx('ghoul.whiff', e.who, { v: 0.35 }); } catch { /* */ } })];
  sync();
  return { recs, off: () => { ultOff?.(); offCues(); offProp?.(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); lashes.length = 0; } };
}
