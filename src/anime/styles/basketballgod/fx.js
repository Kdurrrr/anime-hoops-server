// BASKETBALL GOD presentation (request 11 §21: golden yellow, white, electric amber, deep charcoal; observed: thin gold
// lightning and gold sparks round him, a white SUV with gold rims). Spectacular but readable: a golden floor pulse on
// each Reverse Dunk dribble that grows beat by beat (a small pulse, a pressure ring, a white-gold flash with debris, a
// ground compression), a thin gold trail on the Shammgod's push, a white-gold streak on the pull-back and a bright foot
// plant on the cut, a gold launch burst and a long ribbon for Dunk Over Heaven, the Jeep (jeep.js, a form prop drawn
// by fx.v4) for God's 3 with a flash where the ball banks off its roof. The craters and the ragdolls of a made dunk
// are the shared dunk impact's. Presentation only: nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C, FORM } from './config.js';
import { rimOf } from '../../play/shoot.js';
import { drawJeep } from './jeep.js';

const CHEST = 2.8, HAND = 3.4;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('basketballgod.bolt', 'lightning', { colors: [C.hot, C.main, C.amber], len: [0.3, 0.7] });
  defineMat('basketballgod.spark', 'spark', { colors: [C.hot, C.main, C.amber] });
  defineMat('basketballgod.ember', 'ember', { colors: [C.main, C.amber, C.white], up: [0.8, 2.0] });
  defineMat('basketballgod.dust', 'dust', { colors: ['#C8B89A', '#9A8A70', C.steel] });
  defineV('basketballgod.pulse', { kind: 'shock', colors: [C.main, C.amber, C.deep], core: C.hot, life: [0.2, 0.26], size: [0.5, 0.6], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('basketballgod.ring', { kind: 'fring', gaps: 6, colors: [C.main, C.amber, C.deep], core: C.white, life: [0.22, 0.3], size: [0.8, 1.0], sizeCurve: 'easeOutCubic', w: 0.03, spin: [0.4, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('basketballgod.wave', { kind: 'shock', colors: [C.white, C.main, C.amber], core: C.hot, life: [0.3, 0.38], size: [1.6, 2.0], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('basketballgod.press', { kind: 'shock', colors: [C.ink, C.steel, C.deep], core: C.main, life: [0.28, 0.34], size: [1.0, 1.3], sizeCurve: 'easeOut', w: 0.06, fill: true, alpha: 'heavy', layer: 'groundAura' });
  defineV('basketballgod.crack', { kind: 'crack', colors: [C.main, C.amber], dark: C.ink, life: [0.9, 1.2], size: [0.5, 0.75], branches: 5, w: 0.022, alpha: 'hold', layer: 'decal' });
  defineV('basketballgod.flare', { kind: 'flare', colors: [C.white, C.main], core: '#ffffff', life: [0.05, 0.08], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('basketballgod.debris', { kind: 'debris', colors: ['#8A7A68'], dark: C.ink, life: [0.7, 1.1], size: [0.05, 0.1], speed: [1, 2.4], dir: 'radial', up: [2, 4], gravity: 9, floor: 'bounce', spin: [3, 8], alpha: 'hold', layer: 'air', vary: 0.6 });
  defineV('basketballgod.trail', { kind: 'smear', colors: [C.main, C.amber], life: [0.12, 0.18], size: [0.035, 0.05], len: [0.8, 1.2], stretch: 0.05, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  defineV('basketballgod.streak', { kind: 'arc', colors: [C.white, C.main, C.amber], life: [0.16, 0.22], size: [0.7, 0.9], span: 1.8, w: 0.03, spin: [5, 7], alpha: 'bell', layer: 'air' });
  defineV('basketballgod.ribbon', { kind: 'smear', colors: [C.white, C.main, C.deep], life: [0.3, 0.4], size: [0.1, 0.14], len: [1.4, 2.0], stretch: 0.06, alphaMax: 0.75, alpha: 'fadeOut', layer: 'lower' });
  defineV('basketballgod.shade', { kind: 'smear', colors: [C.ink, C.steel], life: [0.3, 0.4], size: [0.16, 0.2], len: [1.4, 2.0], stretch: 0.06, alphaMax: 0.5, alpha: 'fadeOut', layer: 'lower' });
  defineV('basketballgod.ghost', { kind: 'afterimage', colors: [C.main], life: [0.18, 0.26], alphaMax: 0.4 });
  defineV('basketballgod.field', { kind: 'shock', colors: [C.main, C.amber, C.deep], core: C.white, life: [0.5, 0.6], size: [2.6, 3.0], sizeCurve: 'easeOut', w: 0.035, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'basketballgod.awake' : 'basketballgod', blend: 3, restrain: 1.5, style: 'basketballgod', palette: C, awakened: awake,
    clocks: { fast: 5, med: 1.2, slow: 0.3, slowDepth: 0.12, expand: 0.03 },
    base: {
      outline: { cols: [C.main, awake ? C.white : C.amber], thick: [0.25, 0.4], pulse: 1.1, protrude: [1, awake ? 2 : 1], alpha: [0.35, awake ? 0.85 : 0.5], add: true },
      tongues: [],                               // (q14: the shared lick tongue is gone - the electric family below is his)
      light: { col: C.main, r: [0.6, awake ? 1.5 : 0.8], k: [0.05, awake ? 0.18 : 0.08] },
    },
    // (q14 aura, fx.md s.18) ELECTRIC, a CROWN: thin gold bolts crackling round his head and shoulders (divine
    // authority), short-lived and regenerating, a few reaching down the limbs when awake; a warm gold light. Silver's
    // power is fire at the feet, Giant's the ground: his is above him.
    family: [
      { type: 'electric', n: [1, awake ? 4 : 2], regen: 0.09, segs: 7, jag: 0.5, branches: awake ? 2 : 1, branchLen: 0.35, r: 0.8, anchors: 'crown', reach: [0.6, awake ? 1.5 : 1.0], duty: [0.35, awake ? 0.8 : 0.5], crawl: 4, w: 1, pressure: 0.3, bend: 0.4, cols: [C.hot, C.main, C.deep], front: 0.6 },
      ...(awake ? [{ type: 'electric', n: [0, 2], regen: 0.12, segs: 6, jag: 0.45, branches: 0, r: 0.7, anchors: 'limbs', reach: 0.7, duty: 0.4, crawl: 6, w: 1, cols: [C.hot, C.main, C.deep], front: 0.5 }] : []),
      { type: 'atmospheric', light: { col: C.main, r: 1.1, k: [0.04, awake ? 0.16 : 0.08] } },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.7, ability: 0.35, awakened: 0.2 },
    bendGain: 0.6,                               // regal: it barely leans with his run
    comps: [
      { type: 'emit', def: 'basketballgod.bolt', rate: [0, awake ? 3.2 : 0.5], at: 'body', clock: 'fast' },
      { type: 'emit', def: 'basketballgod.ember', rate: [0.2, awake ? 3 : 0.8], at: 'body', clock: 'med' },
    ],
    trail: { style: 'ribbon', joint: 'body', cols: [C.white, C.main, C.amber], core: C.hot, edge: C.main, width: 0.1, life: 0.16, minSpeed: 11, maxSpeed: 26, blend: 'add', k: [0.1, 0.7] },
    motion: { accel: { thr: 30, every: 0.16, acts: [{ v: 'basketballgod.trail', n: 1, dir: 'with' }] } },
    react: { footPlant: [{ v: 'basketballgod.spark', n: 2, z: 0.1 }], hardStop: [{ v: 'basketballgod.dust', n: 2, z: 0.1 }] },
    impacts: {
      // the four dribbles: each heavier than the last
      drib1: [{ v: 'basketballgod.pulse', scale: 0.7 }, { v: 'basketballgod.spark', n: 3, z: 0.3 }],
      drib2: [{ v: 'basketballgod.ring', scale: 1.0 }, { v: 'basketballgod.pulse', scale: 0.9 }, { v: 'basketballgod.spark', n: 5, z: 0.3 }, { shake: 0.2 }],
      drib3: [{ v: 'basketballgod.flare', n: 1, z: 0.5 }, { v: 'basketballgod.wave', scale: 0.8 }, { v: 'basketballgod.debris', n: 5, z: 0.2 }, { v: 'basketballgod.bolt', n: 2, z: 1 }, { shake: 0.35 }],
      drib4: [{ v: 'basketballgod.press', scale: 1.0 }, { v: 'basketballgod.wave', scale: 1.0 }, { v: 'basketballgod.crack', scale: 0.7 }, { v: 'basketballgod.dust', n: 6, z: 0.2 }, { shake: 0.5 }],
      launch: [{ v: 'basketballgod.wave', scale: 1.1 }, { v: 'basketballgod.dust', n: 6, z: 0.2 }, { v: 'basketballgod.bolt', n: 3, z: 1.5 }],
      slam: [{ v: 'basketballgod.flare', n: 1, z: 10 }, { v: 'basketballgod.bolt', n: 5, z: 9.5 }, { v: 'basketballgod.spark', n: 12, z: 10 }, { shake: 0.7 }],
      push: [{ v: 'basketballgod.trail', n: 2, dir: 'with' }, { v: 'basketballgod.spark', n: 2, z: 1 }],
      pull: [{ v: 'basketballgod.streak', n: 1, z: 1.6 }, { v: 'basketballgod.ghost', n: 1 }, { v: 'basketballgod.spark', n: 4, z: 1 }],
      plant: [{ v: 'basketballgod.flare', n: 1, z: 0.2 }, { v: 'basketballgod.pulse', scale: 0.6 }, { v: 'basketballgod.dust', n: 3, z: 0.1 }],
      ankle: [{ v: 'basketballgod.press', scale: 0.6 }, { v: 'basketballgod.spark', n: 4, z: 1 }],
      gather: [{ v: 'basketballgod.ring', scale: 1.2 }, { v: 'basketballgod.ember', n: 8, z: 1 }, { v: 'basketballgod.bolt', n: 2, z: 2 }],
      soar: [{ v: 'basketballgod.press', scale: 1.4 }, { v: 'basketballgod.wave', scale: 1.5 }, { v: 'basketballgod.flare', n: 1, z: 1 }, { v: 'basketballgod.debris', n: 8, z: 0.2 }, { v: 'basketballgod.ribbon', n: 3, dir: 'with' }, { v: 'basketballgod.shade', n: 2, dir: 'with' }, { shake: 0.8 }],
      heavenSlam: [{ v: 'basketballgod.flare', n: 1, z: 10 }, { v: 'basketballgod.bolt', n: 8, z: 9.5 }, { v: 'basketballgod.spark', n: 16, z: 10 }, { shake: 1.0 }],
      jeep: [{ v: 'basketballgod.dust', n: 10, z: 0.2 }, { v: 'basketballgod.wave', scale: 1.2 }, { shake: 0.5 }],
      bounce: [{ v: 'basketballgod.flare', n: 1 }, { v: 'basketballgod.spark', n: 10 }, { v: 'basketballgod.bolt', n: 2 }],
      score: [{ v: 'basketballgod.ring', scale: 1.0, z: 10 }, { v: 'basketballgod.spark', n: 12, z: 10 }, { v: 'basketballgod.ember', n: 8, z: 10 }, { shake: 0.5 }],
      zone: [{ v: 'basketballgod.ring', scale: 1.0 }, { v: 'basketballgod.bolt', n: 3, z: 1.5 }],
      awaken: [{ v: 'basketballgod.field' }, { v: 'basketballgod.wave', scale: 1.6 }, { v: 'basketballgod.bolt', n: 6, z: 2 }, { v: 'basketballgod.dust', n: 12, z: 0.3 }, { shake: 0.8 }],
    },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const offs = [];
  try { offs.push(fx.v4?.registerProp?.(FORM.jeep, drawJeep)); } catch { /* (no v4) */ }
  const PROF = profile(false), PROFA = profile(true);
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const atOf = (a, p, dir = null) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir: dir != null ? dir : a.dir || 0 } : pt(p));
  const dirOf = (u) => (u ? Math.atan2(u.y, u.x) : null);
  const rimAt = (p) => { const h = p?.pos ? anime.layer?.engine?.attackHoop?.(p) : null, c = h ? rimOf(h) : null; return c ? { x: c.x, y: c.y, z: 0, dir: 0 } : pt(p); };
  const anim = anime.anim;
  const pose = (p, name, dur, o) => { try { anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.white, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.main], rim: C.ink }); };

  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (layer.styleOf?.(p)?.id !== ID) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('basketballgod.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'basketballgod fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'basketballgod:reverse':
        if (s === 'start') named(p, 'REVERSE DUNK');
        else if (s === 'dribble') { play(`drib${e.n}`, pt(p)); sfx(`basketballgod.drib${e.n}`, p, { v: 0.9 }); drib(p, e.side > 0 ? 'crossLR' : 'crossRL', { dur: 0.24 }); if (e.n === 4) pose(p, 'gatherPower', 0.3); }
        else if (s === 'launch' && e.ok) { play('launch', pt(p)); pose(p, 'reverseDunk', 0.9); sfx('basketballgod.rise', p, { v: 0.7 }); }
        else if (s === 'release') { play('slam', rimAt(p)); sfx('basketballgod.boom', p, { v: 1 }); }
        else if (s === 'blocked') label(p, 'BLOCKED', [C.white, C.amber]);
        break;
      case 'basketballgod:shammgod':
        if (s === 'start') named(p, 'SHAMMGOD');
        else if (s === 'push') { play('push', atOf(e.at, p, dirOf(e.dir))); drib(p, e.side > 0 ? 'crossLR' : 'crossRL', { dur: 0.16 }); }
        else if (s === 'pull') { play('pull', pt(p)); drib(p, 'pullback', { dur: 0.14 }); sfx('basketballgod.whip', p, { v: 1 }); if (e.ankle && e.victim) { play('ankle', pt(e.victim), e.victim); label(e.victim, 'ANKLES', [C.white, C.amber]); } }
        else if (s === 'cut') { play('plant', pt(p)); pose(p, 'plantCut', 0.25); sfx('basketballgod.scuff', p, { v: 0.9 }); drib(p, 'burst', { dur: 0.22 }); }
        break;
      case 'basketballgod:heaven':
        if (s === 'gather') { play('gather', pt(p)); named(p, 'DUNK OVER HEAVEN'); pose(p, 'gatherPower', 0.5); sfx('basketballgod.zap', p, { v: 0.8 }); }
        else if (s === 'launch') { play('soar', pt(p)); pose(p, 'skyAir', 1.0); sfx('basketballgod.rise', p, { v: 1 }); }
        else if (s === 'release') { play('heavenSlam', rimAt(p)); sfx('basketballgod.boom', p, { v: 1 }); }
        break;
      case 'basketballgod:gods3':
        if (s === 'drib') { named(p, "GOD'S 3"); drib(p, 'crossLR', { dur: 0.3 }); sfx('basketballgod.drib2', p, { v: 0.8 }); }
        else if (s === 'jeep') { play('jeep', atOf(e.at, p)); sfx('basketballgod.engine', p, { v: 1 }); sfx('basketballgod.horn', p, { v: 0.6 }); if (e.ankle && e.victim) { play('ankle', pt(e.victim), e.victim); label(e.victim, 'ANKLES', [C.white, C.amber]); } }
        else if (s === 'windup') pose(p, 'shootHold', 0.25);
        else if (s === 'release') play('push', pt(p, 3));
        else if (s === 'bounce') { play('bounce', atOf(e.at, p)); sfx('basketballgod.bank', p, { v: 1 }); }
        else if (s === 'score') { play('score', { x: e.at.x, y: e.at.y, z: 0, dir: 0 }, null); label(p, '+3', [C.white, C.main]); sfx('basketballgod.swish', p, { v: 1 }); }
        break;
      case 'basketballgod:zone':
        if (s === 'on') play('zone', pt(p));
        else if (s === 'dunk') play('drib1', pt(p));
        break;
      case 'basketballgod:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const o of offs) o?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
