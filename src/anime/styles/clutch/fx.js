// CLUTCH presentation (request 11 §11 "Proposed visual palette", "VFX layers"): crimson, warm orange, white and
// charcoal, kept RESTRAINED - the look is precision, not power. Sharp ground marks at the two-foot stop, thin red and
// white sparks at the hands, a compact pressure ring at the slide's contact, a clean flick on the fade. No fire, no
// smoke screens, nothing that hides the release. Presentation only: it listens to the 'clutch:*' bus events and draws
// through fx3 (v3.aura with this Style's own profile object, the cue registry so a borrowed Jump Stop keeps its look),
// plays the real player's animation hooks (anim.pose / anim.dribble) and the sounds. Nothing here is read by the sim,
// the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';

const CHEST = 2.6, HAND = 1.9, HEAD = 3.4;      // heights in D (fx3's body unit)
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('clutch.spark', 'spark', { colors: [C.white, C.warm, C.main], speed: [3, 6] });
  defineMat('clutch.mote', 'ember', { colors: [C.white, C.main, C.deep], up: [0.8, 1.6] });
  defineMat('clutch.streak', 'streak', { colors: [C.white, C.main, C.deep] });
  defineMat('clutch.dust', 'smoke', { colors: ['#8a8086', '#5a5258', '#3a3438'], alphaMax: 0.3, up: [0.2, 0.5] });
  defineV('clutch.ring', { kind: 'shock', colors: [C.white, C.main, C.deep], core: C.core, life: [0.2, 0.26], size: [0.8, 1], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('clutch.stamp', { kind: 'fring', gaps: 4, colors: [C.white, C.main], core: C.core, life: [0.3, 0.36], size: [0.55, 0.65], sizeCurve: 'easeOutCubic', w: 0.03, spin: [0, 0.1], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('clutch.flick', { kind: 'flare', colors: [C.core, C.white], core: '#ffffff', life: [0.06, 0.09], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('clutch.line', { kind: 'ribbon', colors: [C.white, C.main, C.deep], life: [0.22, 0.3], size: [0.03, 0.05], speed: [1.6, 2.4], up: [2, 3], dir: 'radial', drag: 1.6, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('clutch.chip', { kind: 'shard', colors: [C.white, C.main, C.deep], edge: C.core, life: [0.2, 0.34], size: [0.025, 0.045], aspect: [0.4, 0.6], speed: [2, 4], up: [0.5, 1.2], spin: [5, 9], drag: 2.6, gravity: 3, alpha: 'hold', layer: 'air' });
  defineV('clutch.press', { kind: 'shock', colors: [C.main, C.deep, C.char], core: C.white, life: [0.32, 0.4], size: [1.2, 1.4], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('clutch.ghost', { kind: 'afterimage', colors: [C.deep], life: [0.16, 0.24], alphaMax: 0.55 });
  defineV('clutch.smear', { kind: 'smear', colors: [C.white, C.main, C.deep], life: [0.12, 0.18], size: [0.18, 0.24], len: [0.4, 0.7], stretch: 0.03, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('clutch.field', { kind: 'shock', colors: [C.main, C.deep, C.char], core: C.white, life: [0.45, 0.55], size: [2, 2.3], sizeCurve: 'easeOut', w: 0.04, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

// the Style's own fx3 profile (an object: v3 accepts it in place of a profiles3 id) - thin, steady, red and white
function profile(awake = false) {
  return {
    id: awake ? 'clutch.awake' : 'clutch', blend: 3, restrain: 1.4, style: 'clutch', palette: C, awakened: awake,
    clocks: { fast: 7, med: 1.2, slow: 0.25, slowDepth: 0.15, expand: 0.03 },
    // (q14) atmospheric, not the old playmaker arcs: a cold low mist round the feet, a pale light, and his own
    // silhouette left behind as he moves (time lagging him); crimson stays in the outline (the heart)
    family: { type: 'atmospheric', mist: { n: [3, awake ? 8 : 6], r: [0.7, 1.2], spread: 0.9, col: '#A8CCE8', density: [0.22, 0.45], drift: 0.25, life: [1.4, 2.4], h: 0.12 }, smoke: null,
      light: { col: '#CFE2F4', r: [1.0, 1.5], k: [0.04, 0.12] }, ghost: { col: '#A8CCE8', every: awake ? 0.12 : 0.18, life: 0.32, alpha: awake ? 0.4 : 0.28, minSpeed: 5 }, front: 0.3 },
    states: { idle: 0.25, walk: 0.4, dribble: 0.55, sprint: 0.85 },
    base: {
      outline: { cols: [C.deep, C.main], thick: [0.2, 0.45], pulse: 1.1, protrude: [1, awake ? 4 : 2], alpha: [0.4, 0.9], add: true },
      tongues: [
        { variant: 'pressure', rate: [0.4, awake ? 2.5 : 1.5], max: [1, awake ? 2 : 1], len: [0.5, awake ? 1.3 : 0.9], w: [1, 2], life: [0.16, 0.3], cols: [C.white, C.main, C.deep], rise: 0.8, bend: 0.5, spread: 0.6, curl: 0.4, stretch: 0.3, h: [0.2, 0.8], front: 0.4 },
      ],
      light: { col: C.main, r: [0.8, 1.6], k: [0.05, 0.2] },
    },
    comps: [
      { type: 'emit', def: 'clutch.mote', rate: [0.5, awake ? 8 : 4], at: 'feet', clock: 'fast' },
      ...(awake ? [{ type: 'ring', period: 1.25, n: 1, r0: 0.5, r1: [1.0, 1.2], w: 0.03, col: C.main, alpha: [0.25, 0.6] }] : []),
    ],
    trail: { style: 'thread', joint: 'body', cols: ['#EAF6FF', '#A8CCE8', C.main], core: C.core, edge: '#A8CCE8', width: awake ? 0.1 : 0.07, life: 0.3, minSpeed: 6, maxSpeed: 14, blend: 'add', k: [0.2, 0.8] },
    motion: {
      accel: { thr: 28, every: 0.14, acts: [{ v: 'clutch.smear', n: 1, dir: 'with' }] },
      tear: { thr: 3, minSpeed: 6, every: 0.18, acts: [{ v: 'clutch.spark', n: 3, z: 0.2 }] },
    },
    react: { footPlant: [{ v: 'clutch.mote', n: 1, z: 0.1 }], hardStop: [{ v: 'clutch.stamp', scale: 0.8 }] },
    impacts: {
      // Jump Stop: the gather (sparks at the hands), the hop (a short wake), the two-foot stop (a stamp and a ring,
      // a puff of court dust), the rise (a white flick at the release), the make (thin lines off the rim), the miss
      // (nothing loud: a couple of chips), the block (chips)
      gather: [{ v: 'clutch.spark', n: 4, z: HAND }],
      hop: [{ v: 'clutch.ghost', n: 1 }, { v: 'clutch.mote', n: 3, z: 0.2 }],
      stop: [{ v: 'clutch.stamp', scale: 1 }, { v: 'clutch.ring', scale: 0.7 }, { v: 'clutch.dust', n: 3, z: 0.1 }, { v: 'clutch.chip', n: 4, z: 0.1 }],
      release: [{ v: 'clutch.flick', n: 1, z: HEAD + 0.6 }, { v: 'clutch.spark', n: 5, z: HEAD + 0.5 }],
      make: [{ v: 'clutch.line', n: 8 }, { v: 'clutch.ring', scale: 1 }],
      miss: [{ v: 'clutch.chip', n: 3, z: 0.3 }],
      blocked: [{ v: 'clutch.chip', n: 6, z: HEAD }],
      // Pressure Defense: the low stance (a tight ring), the slide (a ghost wake), the knock (a compact pressure burst
      // and red chips), the beaten slide (dust and a dull ring: his own ankles)
      stance: [{ v: 'clutch.ring', scale: 0.6 }, { v: 'clutch.mote', n: 3, z: 0.1 }],
      slide: [{ v: 'clutch.ghost', n: 1 }, { v: 'clutch.smear', n: 1, dir: 'with' }],
      knock: [{ impact: { dur: 0.04, bg: '#ffffff', who: 'self', silCol: C.ink, lines: { n: 10, col: C.main, inner: 0.4 } } }, { v: 'clutch.press', scale: 1 }, { v: 'clutch.chip', n: 8, z: 1 }, { v: 'clutch.spark', n: 6, z: 1 }, { shake: 0.9 }],
      beaten: [{ v: 'clutch.dust', n: 4, z: 0.1 }, { v: 'clutch.ring', scale: 0.5 }],
      arrive: [{ v: 'clutch.stamp', scale: 0.7 }],
      // Clutch 3: the jab (a stamp ahead), the plant, the fade (a white flick and a thin line wake), the three (a
      // compact field and lines - the one bigger beat of the kit)
      jab: [{ v: 'clutch.stamp', scale: 0.7 }, { v: 'clutch.spark', n: 3, z: 0.2 }],
      plant: [{ v: 'clutch.ring', scale: 0.8 }],
      fade: [{ v: 'clutch.flick', n: 1, z: HEAD + 0.6 }, { v: 'clutch.ghost', n: 1 }, { v: 'clutch.line', n: 4, z: HEAD }],
      three: [{ v: 'clutch.field' }, { v: 'clutch.line', n: 12 }, { v: 'clutch.ring', scale: 1.4 }, { v: 'clutch.flick', n: 1 }, { shake: 1 }],
      // the Zone: a short lift at the feet when the ball goes loose
      hustle: [{ v: 'clutch.mote', n: 4, z: 0.1 }],
      // the Awakening's burst (after the live cinematic: on the court) - compact, at the feet
      awaken: [{ v: 'clutch.field' }, { v: 'clutch.press', scale: 1.2 }, { v: 'clutch.spark', n: 10, z: CHEST }, { shake: 1 }],
    },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const PROF = profile(false), PROFA = profile(true);
  const isClutch = (p) => layer.styleOf?.(p)?.id === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const atOf = (a, p) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir: 0 } : pt(p));
  const anim = anime.anim;
  const pose = (p, name, dur) => { try { anim?.pose?.(p, name, dur); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.white, C.main]) => { if (vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };

  // ------------------------------------------------------------ the aura: hint, active while a move runs, awakened
  const recs = new Map();     // athlete -> { A, awake }
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isClutch(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('clutch.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'clutch fx sync'); } });

  // ------------------------------------------------------------ the cue handler (prefix 'clutch': borrowed moves keep the look)
  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'clutch:jumpStop':
        if (s === 'gather') { play('gather', pt(p)); pose(p, 'anticipationCrouch', 0.12); sfx('clutch.catch', p, { v: 0.6 }); }
        else if (s === 'hop') { play('hop', pt(p)); pose(p, 'gatherBall', 0.32); sfx('clutch.hop', p, { v: 0.5 }); }
        else if (s === 'stop') { play('stop', pt(p)); pose(p, 'lowStance', 0.12); sfx('clutch.stop', p, { v: 0.8 }); }
        else if (s === 'release') { play('release', pt(p)); sfx('clutch.flick', p, { v: 0.6 }); }
        else if (s === 'rise') sfx('clutch.rise', p, { v: 0.5 });
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('clutch.swish', p, { v: 0.7 }); }
        else if (s === 'miss') { play('miss', pt(p)); sfx('clutch.clank', p, { v: 0.4 }); }
        else if (s === 'blocked') play('blocked', pt(p));
        break;
      case 'clutch:pressure':
        if (s === 'stance') { play('stance', pt(p)); pose(p, 'lowStance', 0.14); sfx('clutch.stance', p, { v: 0.5 }); }
        else if (s === 'slide') { play('slide', pt(p)); pose(p, 'defShuffle', 0.34); sfx('clutch.slide', p, { v: 0.6 }); }
        else if (s === 'knock') { play('knock', atOf(e.at, p)); pose(p, 'reachSteal', 0.2); sfx('clutch.knock', p, { v: 0.9 }); }
        else if (s === 'countered') { play('beaten', pt(p)); sfx('clutch.beaten', p, { v: 0.6 }); }
        else if (s === 'arrive') play('arrive', pt(p));
        else if (s === 'whiff') pose(p, 'reachSteal', 0.16);
        break;
      case 'clutch:clutch3':
        if (s === 'jab') { play('jab', pt(p)); drib(p, 'hesitation', { dur: THREE_JAB }); sfx('clutch.jab', p, { v: 0.7 }); if (p === anime.player) fx.moveName?.('CLUTCH 3', { pal: ['#ffffff', C.main], rim: C.ink }); }
        else if (s === 'plant') { play('plant', pt(p)); pose(p, 'shootHold', 0.1); }
        else if (s === 'fade') { pose(p, 'aceFade', 0.5); sfx('clutch.rise', p, { v: 0.5 }); }
        else if (s === 'release') { play('fade', pt(p)); sfx('clutch.flick', p, { v: 0.8 }); }
        else if (s === 'make') { play('three', atOf(e.at, p), p); sfx('clutch.swish', p, { v: 0.9 }); sfx('clutch.pulse', p, { v: 0.8 }); label(p, 'CLUTCH 3', [C.white, C.main]); }
        else if (s === 'miss') { play('miss', pt(p)); sfx('clutch.clank', p, { v: 0.5 }); }
        else if (s === 'blocked') play('blocked', pt(p));
        break;
      case 'clutch:zone':
        if (s === 'hustle' && e.on) { play('hustle', pt(p)); sfx('clutch.hustle', p, { v: 0.35 }); }
        break;
      case 'clutch:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
const THREE_JAB = 0.16;
