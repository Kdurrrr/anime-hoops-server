// QUICK presentation (request 11 §12 "VFX"): magenta, rose-red, pale pink, white, burgundy. The look is SUSTAINED
// speed - long narrow ribbons with a thin white core that bend with the steering, three or four fading afterimages,
// dust pulses at foot plants, curved air streaks - never Flash's dense lightning. Presentation only: it listens to the
// 'quick:*' bus events and draws through fx3 (v3.aura with this Style's own profile object, ghosts, the cue registry),
// plays the real player's animation hooks and the sounds. Nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C, DASH, BOOST } from './config.js';

const CHEST = 2.6;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('quick.mote', 'ember', { colors: [C.white, C.pale, C.main], up: [0.4, 1] });
  defineMat('quick.spark', 'spark', { colors: [C.white, C.pale, C.rose], speed: [3, 6] });
  defineMat('quick.dust', 'smoke', { colors: ['#b9a8ae', '#8a7a80', '#5a4a50'], alphaMax: 0.32, up: [0.2, 0.5] });
  defineMat('quick.streak', 'streak', { colors: [C.white, C.pale, C.main] });
  defineV('quick.ring', { kind: 'shock', colors: [C.white, C.pale, C.main], core: C.core, life: [0.2, 0.26], size: [0.8, 1], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('quick.puff', { kind: 'shock', colors: [C.pale, C.main, C.deep], core: C.white, life: [0.26, 0.32], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.05, fill: true, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('quick.air', { kind: 'arc', colors: [C.white, C.pale], life: [0.22, 0.3], size: [0.6, 0.8], span: 1.2, w: 0.015, spin: [5, 7], alpha: 'bell', layer: 'air' });
  defineV('quick.wind', { kind: 'ribbon', colors: [C.white, C.pale, C.main], life: [0.25, 0.35], size: [0.02, 0.035], speed: [2, 3], up: [0.2, 0.6], dir: 'radial', drag: 1.4, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('quick.ghost', { kind: 'afterimage', colors: [C.main], life: [0.2, 0.28], alphaMax: 0.6 });
  defineV('quick.smear', { kind: 'smear', colors: [C.white, C.pale, C.main], life: [0.12, 0.18], size: [0.2, 0.26], len: [0.6, 1], stretch: 0.03, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  defineV('quick.flick', { kind: 'flare', colors: [C.core, C.pale], core: '#ffffff', life: [0.06, 0.09], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('quick.chip', { kind: 'shard', colors: [C.white, C.rose, C.main], edge: C.core, life: [0.2, 0.32], size: [0.025, 0.045], aspect: [0.4, 0.6], speed: [2, 4], up: [0.5, 1.2], spin: [5, 9], drag: 2.6, gravity: 3, alpha: 'hold', layer: 'air' });
}

function profile(awake = false) {
  return {
    id: awake ? 'quick.awake' : 'quick', blend: 3, restrain: 1.3, style: 'quick', palette: C, awakened: awake,
    clocks: { fast: 8, med: 1.4, slow: 0.25, slowDepth: 0.15, expand: 0.03 },
    base: {
      outline: { cols: [C.deep, C.main], thick: [0.2, 0.45], pulse: 1.3, protrude: [1, awake ? 4 : 2], alpha: [0.4, 0.9], add: true },
      tongues: [],                               // (q14: the wind family below carries his aura)
      bendGain: 2.2,                             // (q14: the streamers lie flat behind him when he runs)
      light: { col: C.main, r: [0.8, 1.6], k: [0.05, 0.2] },
    },
    // (q14 aura, fx.md s.18) WIND, not fire: the flame family's tongues used as thin airflow streamers - one pixel wide,
    // barely rising, no dark edge, peeling off his body at every height and laid flat behind him by the bend springs
    // (they whip past on a stop, swing over on a reversal); low pale dust kicked from the feet trails the motion.
    // Idle is a few short wisps; sprinting / Speed lays out long streamers.
    family: [
      { type: 'flame', n: [2, awake ? 10 : 6], h: [0.15, 0.95], r: 0.45, len: [0.5, awake ? 2.6 : 1.8], w: [1, awake ? 2 : 1], rise: 0.12, turb: 0.18, turbFreq: 3.2, lick: 0.15, rate: [2.2, 3.4], bend: 2.4, taper: 1.4, jag: 0.1, dissipate: 0.7, embers: 0, cols: [C.white, C.pale, awake ? C.rose : C.main], front: 0.5, add: true },
      { type: 'atmospheric', front: 0.3, mist: { n: [0, awake ? 5 : 3], r: [0.4, 0.8], spread: 0.7, col: '#b9a8ae', density: [0.1, 0.3], drift: 1.6, life: [0.5, 0.9], h: 0.1 }, smoke: null, light: null, ghost: null },
    ],
    states: { idle: 0.25, walk: 0.45, sprint: 1, dribble: 0.6, ability: 0.35, awakened: 0.15 },
    comps: [
      { type: 'emit', def: 'quick.mote', rate: [0.5, awake ? 8 : 4], at: 'feet', clock: 'fast' },
      ...(awake ? [{ type: 'arcs', n: 2, r: [0.8, 1.0], span: [0.3, 0.5], spin: 0.4, w: 0.015, cols: [C.white, C.pale], alpha: [0.25, 0.6] }] : []),
    ],
    // the long narrow ribbon with a thin white core (it bends with the path: the steering is visible)
    trail: { style: 'ribbon', joint: 'body', cols: [C.white, C.pale, C.rose, C.main, C.deep], core: C.core, edge: C.main, width: awake ? 0.24 : 0.18, life: 0.38, minSpeed: 5, maxSpeed: 16, blend: 'add', k: [0.2, 1] },
    motion: {
      accel: { thr: 24, every: 0.14, acts: [{ v: 'quick.smear', n: 1, dir: 'with' }, { v: 'quick.dust', n: 2, z: 0.1 }] },
      tear: { thr: 2.5, minSpeed: 6, every: 0.16, acts: [{ v: 'quick.air', n: 1, z: 1.2 }] },
    },
    react: { footPlant: [{ v: 'quick.dust', n: 1, z: 0.1 }], hardStop: [{ v: 'quick.ring', scale: 0.7 }] },
    impacts: {
      lean: [{ v: 'quick.dust', n: 3, z: 0.1 }, { v: 'quick.ring', scale: 0.5 }],
      dash: [{ v: 'quick.puff', scale: 0.7 }, { v: 'quick.wind', n: 6 }, { v: 'quick.ghost', n: 1 }],
      turn: [{ v: 'quick.air', n: 2, z: 1 }, { v: 'quick.dust', n: 2, z: 0.1 }],
      settle: [{ v: 'quick.ring', scale: 0.8 }, { v: 'quick.dust', n: 3, z: 0.1 }],
      jump: [{ v: 'quick.ring', scale: 0.6 }, { v: 'quick.flick', n: 1, z: CHEST }],
      boost: [{ v: 'quick.puff', scale: 0.9 }, { v: 'quick.wind', n: 8 }, { v: 'quick.spark', n: 5, z: 0.5 }],
      boostOff: [{ v: 'quick.mote', n: 4, z: 0.2 }],
      speed: [{ v: 'quick.puff', scale: 1.3 }, { v: 'quick.wind', n: 12 }, { v: 'quick.flick', n: 1, z: CHEST }, { v: 'quick.spark', n: 8, z: 1 }],
      evade: [{ v: 'quick.smear', n: 1, dir: 'with' }, { v: 'quick.chip', n: 6, z: 1.2 }, { v: 'quick.flick', n: 1, z: 1.4 }],
      zone: [{ v: 'quick.mote', n: 5, z: 0.1 }],
      awaken: [{ v: 'quick.puff', scale: 1.5 }, { v: 'quick.wind', n: 14 }, { v: 'quick.flick', n: 1, z: CHEST }, { shake: 0.9 }],
    },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const PROF = profile(false), PROFA = profile(true);
  const isQuick = (p) => layer.styleOf?.(p)?.id === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const anim = anime.anim;
  const pose = (p, name, dur) => { try { anim?.pose?.(p, name, dur); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const ghosts = (p, o) => { try { v3?.ghosts?.(p, o); } catch { /* (no ghosts) */ } };
  const label = (p, text, pal = [C.white, C.main]) => { if (vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const has = (p, id) => (p.anime?.statuses || []).some((s) => s.id === id);

  // ------------------------------------------------------------ the aura: hint; active while a speed move runs; awakened
  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isQuick(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active || has(p, 'quick.speed');
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id === 'quick.dash') || has(p, 'quick.boost');
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'quick fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'quick:dash':
        if (s === 'lean') { play('lean', pt(p)); pose(p, 'lean', DASH.lean + 0.1); sfx('quick.grip', p, { v: 0.6 }); }
        else if (s === 'dash') { play('dash', pt(p)); ghosts(p, { col: C.main, every: 0.07, life: 0.24, dur: DASH.dur, max: 4 }); sfx('quick.rush', p, { v: 0.6, dur: DASH.dur }); }
        else if (s === 'turn') { play('turn', pt(p)); sfx('quick.turn', p, { v: 0.4 }); }
        else if (s === 'jump') play('jump', pt(p));
        else if (s === 'settle') { play('settle', pt(p)); pose(p, 'plantCut', 0.14); sfx('quick.settle', p, { v: 0.5 }); }
        break;
      case 'quick:boost':
        if (s === 'on') { play('boost', pt(p)); ghosts(p, { col: C.rose, every: 0.12, life: 0.2, dur: BOOST.dur, max: 3 }); sfx('quick.boost', p, { v: 0.7 }); }
        else if (s === 'off') { play('boostOff', pt(p)); sfx('quick.fade', p, { v: 0.3 }); }
        break;
      case 'quick:speed':
        if (s === 'on') { play('speed', pt(p)); sfx('quick.speed', p, { v: 0.8 }); if (p === anime.player) fx.moveName?.('SPEED', { pal: ['#ffffff', C.main], rim: C.ink }); }
        else if (s === 'evade') { play('evade', pt(p)); drib(p, 'crossLR', { dur: 0.16, side: e.side }); sfx('quick.evade', p, { v: 0.8 }); if (e.victim) label(e.victim, 'TOO SLOW', ['#ffffff', C.main]); }
        break;
      case 'quick:zone':
        if (s === 'on') { play('zone', pt(p)); sfx('quick.zone', p, { v: 0.35 }); }
        break;
      case 'quick:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
