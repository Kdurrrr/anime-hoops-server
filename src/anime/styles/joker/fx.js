// JOKER presentation (request 13 s.13 "Visual identity"; docs/anime/joker.md): toxic green, violet, black, pale white,
// small yellow accents. Irregular smoke, distorted afterimages, abrupt changes of energy and playful props - chaotic
// but readable: small bursts, never a cloud over the release. Every move is drawn from the 'joker:*' events (exact sim
// positions) through the cue registry. Nothing drawn here gives an invisible Joker away: his move effects are drawn
// only for viewers who can see him (layer.visibility.view), and the smoke traces that opponents see while he is hidden
// are sparse puffs where he WAS a moment ago (a lag, not a marker). The rubber duck is a pixel prop drawn in the air
// pass from the DUCKY events (the real ball never leaves his hands). Presentation only: nothing here is read by the sim.
import { PPF, HZ } from '../../../config.js';
import { ID, PALETTE as C, HAHA } from './config.js';
import { defineV } from '../../fx/prims.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './ult.js';

const HAND = 1.9, HEAD = 3.4, CHEST = 2.6, TAU = Math.PI * 2;
const W2S = (x, y, z = 0) => ({ x: Math.round(x * PPF), y: Math.round((y - z * HZ) * PPF) });
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('joker.mote', { kind: 'spark', colors: [C.lime, C.green, C.violet], core: '#ffffff', life: [0.22, 0.4], size: [0.02, 0.035], speed: [0.2, 0.5], up: [1, 2.2], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('joker.smoke', { kind: 'smoke', colors: [C.violet, C.purple, '#2a0f40'], life: [0.35, 0.6], size: [0.25, 0.5], speed: [0.4, 1.4], dir: 'radial', up: [0.4, 1.0], alpha: 'fadeOut', layer: 'air' });
  defineV('joker.smokeIn', { kind: 'smoke', colors: [C.purple, '#2a0f40', C.black], life: [0.18, 0.26], size: [0.3, 0.5], speed: [-3.5, -2], dir: 'radial', up: [0.2, 0.6], alpha: 'fadeOut', layer: 'air' });
  defineV('joker.trace', { kind: 'smoke', colors: [C.purple, '#2a0f40'], life: [0.4, 0.6], size: [0.18, 0.3], speed: [0.1, 0.4], dir: 'radial', up: [0.2, 0.5], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('joker.frag', { kind: 'poly', sides: 3, colors: [C.green, C.lime, C.violet], life: [0.2, 0.4], size: [0.05, 0.1], speed: [3, 7], up: [1, 4], gravity: 16, spin: [6, 12], w: 0.015, alpha: 'fadeOut', layer: 'air' });
  defineV('joker.card', { kind: 'poly', sides: 4, colors: [C.pale, C.green, C.violet], life: [0.3, 0.55], size: [0.08, 0.12], speed: [1.5, 4], up: [1.5, 3.5], gravity: 6, spin: [4, 9], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('joker.spark', { kind: 'spark', colors: ['#ffffff', C.lime, C.green, C.yellow], life: [0.16, 0.32], size: [0.02, 0.04], speed: [2, 5], up: [1, 3.5], gravity: 12, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('joker.contact', { kind: 'flare', colors: ['#ffffff', C.lime], core: '#ffffff', life: [0.07, 0.11], size: [0.22, 0.32], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('joker.flash', { kind: 'flare', colors: ['#ffffff', C.lime, C.green], core: '#ffffff', life: [0.08, 0.12], size: [0.32, 0.45], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('joker.floor', { kind: 'shock', colors: ['#ffffff', C.lime, C.green], core: '#ffffff', life: [0.14, 0.2], size: [0.45, 0.6], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('joker.floorV', { kind: 'shock', colors: ['#ffffff', C.violet, C.purple], core: '#ffffff', life: [0.14, 0.2], size: [0.45, 0.6], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('joker.pulse', { kind: 'fring', gaps: 7, colors: ['#ffffff', C.lime, C.green, C.violet], core: '#ffffff', life: [0.3, 0.38], size: [1.1, 1.4], sizeCurve: 'easeOutCubic', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('joker.tear', { kind: 'fring', gaps: 3, colors: [C.violet, C.lime, '#ffffff'], core: '#ffffff', life: [0.18, 0.26], size: [0.35, 0.5], w: 0.012, spin: [3, 5], alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('joker.streak', { kind: 'streak', colors: ['#ffffff', C.lime, C.green], life: [0.1, 0.18], len: [0.6, 1.0], speed: [8, 13], dir: 'with', spread: 0.2, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('joker.streakV', { kind: 'streak', colors: ['#ffffff', C.violet, C.purple], life: [0.1, 0.18], len: [0.5, 0.9], speed: [7, 12], dir: 'with', spread: 0.25, up: [-0.5, 0.5], alpha: 'fadeOutFast', blend: 'add', layer: 'air' });
  defineV('joker.stun', { kind: 'fring', gaps: 5, colors: ['#ffffff', C.green, C.violet], core: '#ffffff', life: [0.36, 0.46], size: [0.4, 0.5], w: 0.02, spin: [3, 5], alpha: 'fadeOut', layer: 'air' });
  defineV('joker.glint', { kind: 'spark', colors: ['#ffffff', C.yellow], core: '#ffffff', life: [0.18, 0.3], size: [0.025, 0.04], speed: [0.2, 0.6], up: [0.4, 1.2], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('joker.ghost', { kind: 'afterimage', colors: [C.violet], life: [0.2, 0.3], alphaMax: 0.45 });
}

// the aura on every JOKER wearer: a dark violet disc, a thin green edge, green and violet motes; the awakened form adds
// tumbling card-shaped flecks and a slow violet ring (no faces, no grins: smoke, cards, sparks)
// (q14 aura, fx.md s.18) FLAME, but sick and unhinged: an acid fire that won't burn steady - thin jagged lime and
// violet tongues with a lot of turbulence at a high, jittery frequency, licking sideways as much as up, flaring and
// dying on its own odd clock - and a thin violet smoke wisping off it. Low and lazy at rest (a few flickers round the
// shins), wild in the sprint and the dribble, tall in the awakened state. The shared lick tongue, the pressure disc and
// the ring are gone; the green-violet foot blade stays.
function auraProfile(awake) {
  const P = {
    id: awake ? 'joker.awake' : 'joker', blend: 3, restrain: 1.6, style: 'joker', palette: C, awakened: awake,
    clocks: { fast: 11, med: 2.3, slow: 0.17, slowDepth: 0.3, expand: 0.05 },
    base: {
      outline: { cols: [C.purple, C.green], thick: [0.2, awake ? 0.55 : 0.35], pulse: 2.2, protrude: [1, awake ? 3 : 1], alpha: [0.35, awake ? 0.85 : 0.6], add: true },
      tongues: [],
      light: { col: C.green, r: [0.7, awake ? 1.4 : 1.0], k: [0.04, awake ? 0.18 : 0.1] },
    },
    family: [
      { type: 'flame', n: [2, awake ? 8 : 5], h: [0.05, awake ? 0.9 : 0.55], r: 0.45, len: [0.35, awake ? 1.25 : 0.8], w: [1, 2], rise: 0.4, turb: 0.42, turbFreq: 2.6, lick: 0.55, rate: [0.9, 1.6], bend: 0.9, taper: 0.9, jag: 0.48, dissipate: 0.6, embers: 0.3,
        cols: ['#ffffff', C.lime, C.green, C.violet, C.purple], front: 0.45 },
      { type: 'atmospheric', mist: null, smoke: { n: awake ? [1, 3] : [0, 2], rise: 0.9, col: C.purple, w: 2, life: [0.5, 0.9] }, light: { col: C.violet, r: [0.6, 1.0], k: [0.02, awake ? 0.08 : 0.05] }, front: 0.3 },
    ],
    states: { idle: 0.25, walk: 0.4, sprint: 0.9, dribble: 0.85, ability: 0.6, awakened: 0.2 },
    bendGain: 1.5,                               // loose and wild: it whips with every jerk of the body
    comps: [
      { type: 'emit', def: 'joker.mote', rate: [1, awake ? 5 : 3], at: 'body', clock: 'med' },
    ],
    trail: { style: 'blade', joint: 'feet', cols: ['#ffffff', C.lime, C.green, C.violet], core: '#ffffff', width: 0.14, life: 0.22, minSpeed: 6, maxSpeed: 15, k: [0.3, 1] },
    motion: {
      tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'joker.ghost', n: 1 }, { v: 'joker.trace', n: 1 }] },
    },
    react: {
      takeoff: [{ v: 'joker.floor', scale: 0.8 }],
      land: [{ v: 'joker.floorV', scale: 0.9 }, { v: 'joker.trace', n: 2 }],
    },
    impacts: {},
  };
  if (awake) P.comps.push({ type: 'emit', def: 'joker.card', rate: [0.5, 1.5], at: 'body', clock: 'med' });
  return P;
}

// the rubber duck: a pixel prop (yellow body, a head, an orange beak - no eye), u px per cell, facing +1 / -1
function drawDuck(c, X, Y, u, f, spin = 0) {
  const flip = Math.cos(spin) >= 0 ? f : -f;
  const R = (dx, dy, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(X + (flip > 0 ? dx : -dx - w) * u), Math.round(Y + dy * u), Math.round(w * u), Math.round(h * u)); };
  R(-3, -1, 6, 1, C.black); R(-3.5, 0, 7, 3, C.black); R(-1, -4, 4, 4, C.black);          // the outline
  R(-3, 0, 6, 2.5, C.yellow); R(-2.5, -0.5, 4, 1, C.yellow);                               // the body
  R(-0.5, -3.5, 3, 3, C.yellow);                                                           // the head
  R(2.5, -2.2, 1.6, 1, C.orange);                                                          // the beak
  R(-3, 1.8, 6, 0.7, '#d9a010');                                                           // the belly shade
  R(-2.5, 0.3, 1.5, 0.6, '#fff3a8');                                                       // a highlight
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
  const ang = (v) => Math.atan2(v.y ?? 0, v.x ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const sfxAt = (name, a, o = {}) => { try { fx.sfx?.(name, a?.x ?? null, a?.y ?? null, o); } catch { /* */ } };
  const say = (p, text, pal = ['#ffffff', C.green]) => { try { fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); } catch { /* */ } };

  // ------------------------------------------------------------ the aura on every JOKER wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMe(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'joker.haha';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('joker.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }

  // ------------------------------------------------------------ the smoke traces opponents see while he is hidden:
  // every 0.32 s a faint puff where he stood 0.35 s before (his own team sees his ghost body instead)
  const hist = new Map();       // p -> [{ t, x, y }]
  function traces() {
    const t = now();
    for (const p of anime.world.athletes) {
      if (!isMe(p) || !(p.anime?.statuses || []).some((s) => s.id === 'joker.smoke')) { hist.delete(p); continue; }
      let H = hist.get(p); if (!H) { H = { pts: [], last: -1 }; hist.set(p, H); }
      H.pts.push({ t, x: p.pos.x, y: p.pos.y }); while (H.pts.length && t - H.pts[0].t > 0.6) H.pts.shift();
      if (seen(p) || t - H.last < 0.32) continue;
      const old = H.pts.find((q) => t - q.t <= 0.36) || H.pts[0];
      H.last = t;
      try { v2.burst('joker.trace', old.x, old.y, 0.3, { n: 2 }); } catch { /* */ }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); traces(); } catch (e) { layer.report?.(e, 'joker fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every: 0.05, life: 0.26, alpha: 0.42, dur, max: 3 })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // a thin green thread behind the released ball (the REAL ball), stopped on the next catch
  const SHOT_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.lime, C.green], core: '#ffffff', width: 0.05, life: 0.2, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const ballTrail = (spec, ms) => { const ball = anime.world?.balls?.find?.((b) => !b.heldBy) || null; if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, spec); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  // the duck (DUCKY): p -> { mode, t0, dur, from, to, q }
  const ducks = new Map();
  const tn = () => performance.now() / 1000;

  // stages that are drawn even when the viewer cannot see him (they happen where everyone can see: the smoke at the
  // spot he vanishes from, the reveal, the clone popping, the zone's tax on someone else)
  const ALWAYS = new Set(['puff', 'reveal', 'off', 'pop', 'tax']);
  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    if (!seen(p) && !ALWAYS.has(S)) return;
    switch (e.type) {
      case 'joker:smokeTrick':
        if (S === 'puff') {
          // dark purple smoke contracting round him, green fragments, the body about to fade
          cx.play([{ v: 'joker.smokeIn', n: 10, z: 1.2 }, { v: 'joker.frag', n: 5, z: CHEST }, { v: 'joker.floorV', scale: 0.8 }], A);
          sfxAt('joker.smoke', A, { v: 0.7 });
        } else if (S === 'hide') { cx.play([{ v: 'joker.smoke', n: 6, z: 1 }, { v: 'joker.spark', n: 3, z: CHEST }], A); sfxAt('joker.vanish', A, { v: 0.6 }); }
        else if (S === 'reveal') {
          // the smoke tears away, a green-white release flash
          cx.play([{ v: 'joker.flash', n: 1, z: CHEST }, { v: 'joker.tear', n: 1, z: CHEST }, { v: 'joker.smoke', n: 5, z: 1.2 }, { v: 'joker.frag', n: 4, z: CHEST }], A);
          sfxAt('joker.reveal', A, { v: 0.7 });
        } else if (S === 'off') { cx.play([{ v: 'joker.pulse', scale: 0.55 }, { v: 'joker.smoke', n: 3, z: 1 }], A); sfxAt('joker.reform', A, { v: 0.5 }); }
        break;
      case 'joker:wildCard':
        if (S === 'gather') {
          // purple-green energy contracting round the ball, wherever it is
          if (e.ball) cx.play([{ v: 'joker.smokeIn', n: 6, z: 0 }, { v: 'joker.spark', n: 4, z: 0 }], pt(e.ball));
          cx.play([{ v: 'joker.card', n: 3, z: HAND }], A);
          sfx('joker.flick', p, { v: 0.7 });
        } else if (S === 'teleport') {
          // a thin violet tear where it was, a green-white distortion and a sharp catch flash in his hands
          if (e.from) cx.play([{ v: 'joker.tear', n: 1, z: 0 }, { v: 'joker.streakV', n: 3, z: 0 }], { ...pt(e.from), dir: ang({ x: A.x - e.from.x, y: A.y - e.from.y }) });
          cx.play([{ v: 'joker.flash', n: 1, z: HAND }, { v: 'joker.tear', n: 1, z: HAND }, { v: 'joker.spark', n: 6, z: HAND }], A);
          if (p === anime.player || e.victim === anime.player) say(p, e.toast);
          sfx('joker.catch', p, { v: 0.9 });
        } else if (S === 'fail') {
          // broken energy fragments, a small dissipating smoke
          if (e.ball) cx.play([{ v: 'joker.frag', n: 5, z: 0 }, { v: 'joker.smoke', n: 2, z: 0.3 }], pt(e.ball));
          if (p === anime.player) say(p, e.toast, ['#d9d9d9', C.purple]);
          sfx('joker.fizzle', p, { v: 0.7 });
        }
        break;
      case 'joker:laughBreaker':
        if (S === 'duck') {
          cx.play([{ v: 'joker.floorV', scale: 0.7 }, { v: 'joker.trace', n: 3 }], A);
          say(p, e.toast);
          ghostOn(p, C.violet, 0.6);
          sfx('joker.duck', p, { v: 0.8 }); sfx('joker.laugh', p, { v: 0.6 });
        } else if (S === 'dash') {
          // a purple-green motion ribbon across, white-green foot contacts, a little smoke
          v3.speedLines(pt(p.pos, 1.0), { dir: ang(e.dir), n: 6, col: C.green, core: '#ffffff' });
          cx.play([{ v: 'joker.streak', n: 3, z: HAND - 1 }, { v: 'joker.streakV', n: 2, z: 0.6 }], { ...A, dir: ang(e.dir) });
          cx.play([{ v: 'joker.contact', n: 1, z: 0.1 }, { v: 'joker.smoke', n: 2, z: 0.4 }], A);
          sfx('joker.dash', p, { v: 0.7 });
        } else if (S === 'stun') {
          ghostOff(p);
          cx.play([{ v: 'joker.floor' }, { v: 'joker.contact', n: 1, z: 0.1 }, { v: 'joker.smoke', n: 2, z: 0.4 }], A);
          for (const q of e.victims || []) cx.play([{ v: 'joker.stun', n: 1, z: HEAD + 0.4 }, { v: 'joker.contact', n: 1, z: CHEST }], pt(q.pos), q);
          if ((e.victims || []).length) sfx('joker.stun', p, { v: 0.6 });
        }
        break;
      case 'joker:trickMirror':
        if (S === 'split') { cx.play([{ v: 'joker.flash', n: 1, z: CHEST }, { v: 'joker.frag', n: 5, z: CHEST }], A); sfx('joker.split', p, { v: 0.8 }); }
        else if (S === 'on') {
          if (e.clone) cx.play([{ v: 'joker.smoke', n: 4, z: 1 }, { v: 'joker.spark', n: 4, z: CHEST }], pt(e.clone));
          // his line - for him only (shown over the real one, it would tell them which is which)
          if (p === anime.player) say(p, e.toast);
        } else if (S === 'pop') {
          cx.play([{ v: 'joker.frag', n: 8, z: CHEST }, { v: 'joker.card', n: 4, z: CHEST }, { v: 'joker.smoke', n: 3, z: 1 }], A);
          try { fx.label?.(e.toast, A.x, A.y, 7.5, { pal: ['#ffffff', C.violet] }); } catch { /* */ }
          sfxAt('joker.pop', A, { v: 0.8 });
        } else if (S === 'off' && e.why !== 'popped' && e.why !== 'replaced') {
          // the clone dissipates into violet-green fragments
          cx.play([{ v: 'joker.frag', n: 6, z: CHEST }, { v: 'joker.smoke', n: 2, z: 1 }], A);
          sfxAt('joker.reform', A, { v: 0.4 });
        }
        break;
      case 'joker:ducky':
        if (S === 'lazy') { cx.play([{ v: 'joker.floorV', scale: 0.6 }], A); sfx('joker.laugh', p, { v: 0.4 }); }
        else if (S === 'show') { ducks.set(p, { mode: 'hand', t0: tn() }); cx.play([{ v: 'joker.flash', n: 1, z: HAND }, { v: 'joker.card', n: 3, z: HAND }], A); if (seen(p)) say(p, e.toast); sfx('joker.squeak', p, { v: 0.8 }); }
        else if (S === 'throw') { ducks.set(p, { mode: 'fly', t0: tn(), dur: e.dur, from: { x: A.x, y: A.y, z: HAND }, to: { x: e.to.x, y: e.to.y, z: e.victim ? HAND + 0.6 : 0 } }); sfx('joker.throw', p, { v: 0.7 }); }
        else if (S === 'catch') { ducks.set(p, { mode: 'held', t0: tn(), q: e.victim }); if (e.victim) cx.play([{ v: 'joker.contact', n: 1, z: HAND + 0.6 }], pt(e.victim.pos), e.victim); sfx('joker.squeak', p, { v: 0.6 }); }
        else if (S === 'bounce') { ducks.set(p, { mode: 'floor', t0: tn(), to: A }); cx.play([{ v: 'joker.contact', n: 1, z: 0 }], A); sfx('joker.squeak', p, { v: 0.5 }); }
        else if (S === 'back') { ducks.set(p, { mode: 'fly', t0: tn(), dur: e.dur, from: { x: A.x, y: A.y, z: e.victim ? HAND + 0.6 : 0 }, to: { x: e.to.x, y: e.to.y, z: HAND } }); if (seen(p)) say(p, e.toast); sfx('joker.throw', p, { v: 0.6 }); }
        else if (S === 'morph') {
          ducks.delete(p);
          // the white-green transformation burst at the ball
          cx.play([{ v: 'joker.flash', n: 1, z: HAND }, { v: 'joker.tear', n: 1, z: HAND }, { v: 'joker.spark', n: 8, z: HAND }, { v: 'joker.card', n: 3, z: HAND }], A);
          sfx('joker.morph', p, { v: 0.8 });
        } else if (S === 'release') { cx.play([{ v: 'joker.contact', n: 1, z: 7 }, { v: 'joker.spark', n: 3, z: 7 }], A); ballTrail(SHOT_TRAIL, 2200); sfx('joker.release', p, { v: 0.7 }); }
        // (q14) the make: no ring - the ultimate overlay throws the deck up (ult.js); here only sparks and the sound
        else if (S === 'score') { cx.play([{ v: 'joker.spark', n: 6, z: 1 }, { v: 'joker.glint', n: 5 }], A); sfx('joker.score', p, { v: 0.9 }); }
        break;
      case 'joker:haha':
        if (S === 'on') { cx.play([{ v: 'joker.pulse', scale: 0.6 }, { v: 'joker.card', n: 4, z: CHEST }], A); sfx('joker.laugh', p, { v: 0.45 }); }
        else if (S === 'tax' && e.victim) {
          cx.play([{ v: 'joker.tear', n: 1, z: HEAD + 0.4 }], pt(e.victim.pos), e.victim);
          if (seen(e.victim)) { try { fx.label?.('HA', e.victim.pos.x, e.victim.pos.y, 7, { pal: [C.green, C.purple], follow: e.victim }); } catch { /* */ } }
          sfxAt('joker.tax', e.victim.pos, { v: 0.5 });
        }
        break;
      default: break;
    }
  });

  // ------------------------------------------------------------ the floor: Haha's radius (the tax's real size)
  anime.hooks.draw.ground.push((ctx) => {
    try {
      const t = tn();
      for (const p of anime.world.athletes) {
        const st = p.anime;
        if (!isMe(p) || !st?.zone?.active || st.zoneId !== 'joker.haha' || !seen(p)) continue;
        const c = W2S(p.pos.x, p.pos.y), r = Math.round(HAHA.r * PPF), n = Math.max(64, Math.round(TAU * r));
        // a dashed violet ring exactly HAHA.r round him, green ticks chasing round it
        for (let i = 0; i < n; i++) {
          if ((i >> 2) % 2) continue;
          const a = (i / n) * TAU + t * 0.4;
          ctx.globalAlpha = 0.45; ctx.fillStyle = C.violet;
          ctx.fillRect(Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * r), 1, 1);
        }
        for (let i = 0; i < 3; i++) { const a = -t * 0.9 + (i / 3) * TAU; ctx.globalAlpha = 0.85; ctx.fillStyle = C.green; ctx.fillRect(Math.round(c.x + Math.cos(a) * r) - 1, Math.round(c.y + Math.sin(a) * r), 3, 1); }
        ctx.globalAlpha = 1;
      }
    } catch (e) { layer.report?.(e, 'joker ground'); }
  });
  // ------------------------------------------------------------ the air: the rubber duck
  anime.hooks.draw.air?.push?.((c) => {
    if (!ducks.size) return;
    const t = tn(), u = Math.max(1, Math.round(PPF / 6));
    for (const [p, d] of [...ducks]) {
      if (!anime.world.athletes.includes(p) || t - d.t0 > 3) { ducks.delete(p); continue; }
      if (!seen(p)) continue;
      let x, y, z, spin = 0;
      const f = Math.cos(p.facing || 0) >= 0 ? 1 : -1;
      if (d.mode === 'hand') { const b = p.ball; x = b ? b.x : p.pos.x; y = b ? b.y : p.pos.y; z = (b ? b.z : HAND) + 0.9; }
      else if (d.mode === 'fly') {
        const k = Math.min(1, (t - d.t0) / Math.max(0.05, d.dur));
        x = d.from.x + (d.to.x - d.from.x) * k; y = d.from.y + (d.to.y - d.from.y) * k;
        z = d.from.z + (d.to.z - d.from.z) * k + 4 * Math.sin(Math.PI * k);
        spin = k * TAU * 2;
        // a small purple-green prop trail
        for (let i = 1; i <= 3; i++) {
          const kk = Math.max(0, k - i * 0.06), s = W2S(d.from.x + (d.to.x - d.from.x) * kk, d.from.y + (d.to.y - d.from.y) * kk, d.from.z + (d.to.z - d.from.z) * kk + 4 * Math.sin(Math.PI * kk));
          c.globalAlpha = 0.5 - i * 0.12; c.fillStyle = i % 2 ? C.green : C.violet; c.fillRect(s.x - u, s.y - u, 2 * u, 2 * u);
        }
        c.globalAlpha = 1;
      } else if (d.mode === 'held' && d.q) { x = d.q.pos.x; y = d.q.pos.y; z = HEAD + 0.9; }
      else if (d.mode === 'floor') { const k = Math.min(1, (t - d.t0) / 0.5); x = d.to.x; y = d.to.y; z = 1.2 * Math.abs(Math.sin(Math.PI * 2 * k)) * (1 - k); }
      else continue;
      const s = W2S(x, y, z);
      drawDuck(c, s.x, s.y, u, f, spin);
    }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `joker fx ${type}`); } });
  const stopTrails = () => { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); };
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('joker.laugh', e.who, { v: 0.6 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('joker.') && e.who?.isPlayer) sfx('joker.whiff', e.who, { v: 0.35 }); }),
    on('play:pass.catch', () => { if (trails.size) stopTrails(); }),
  ];
  // (q14) his live ultimate overlay (ult.js): registered here, the page only
  let ultOff = null;
  try { ultOff = registerUlt(ID, ULT_KIT); } catch (e) { layer.report?.(e, 'joker ult'); }
  sync();
  return { recs, off: () => { offCues(); ultOff?.(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); ducks.clear(); hist.clear(); } };
}
