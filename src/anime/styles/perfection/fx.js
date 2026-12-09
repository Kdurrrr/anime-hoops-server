// PERFECTION presentation (request 11 §18: controlled overwhelming superiority - bright lime, golden highlights, a
// white-hot core, dark emerald and black contours; the observed magenta ground light of the Awakening as an accent).
// Clean and exact, never noisy: crisp lime ribbons with a gold edge on the dashes, a small ground-pressure pulse, tight
// green compression around the ball on the Perfect Shot with a gold-white release flash, thin green filaments and
// curved inward motes on Instant Grab, an angular flash and a ripple on the Perfect Defense teleport (a lime
// afterimage stays where he was - a sim actor of his own snapshot), a collapse on Ability Missed, two parallel trails
// and a thin connection during Unwilling Run, a long green-gold ribbon, a crater and gold cracks on the slams.
// Presentation only: nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';

const CHEST = 2.8, HAND = 3.4;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('perfection.dust', 'dust', { colors: [C.ink, C.deep, '#2a3a2a'] });
  defineMat('perfection.chip', 'spark', { colors: [C.core, C.main, C.gold], speed: [3, 7] });
  defineMat('perfection.mote', 'ember', { colors: [C.main, C.gold, C.pale], up: [0.4, 1.2] });
  defineV('perfection.ring', { kind: 'fring', gaps: 4, colors: [C.main, C.gold, C.deep], core: C.core, life: [0.18, 0.24], size: [0.55, 0.7], sizeCurve: 'easeOutCubic', w: 0.025, spin: [0.4, 0.7], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('perfection.pulse', { kind: 'shock', colors: [C.main, C.gold, C.deep], core: C.core, life: [0.24, 0.3], size: [1.2, 1.5], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('perfection.pink', { kind: 'shock', colors: [C.pink, C.main], core: C.core, life: [0.3, 0.4], size: [1.6, 2.0], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('perfection.wave', { kind: 'shock', colors: [C.gold, C.main, C.deep], core: C.core, life: [0.34, 0.44], size: [2.2, 2.6], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('perfection.crack', { kind: 'crack', colors: [C.gold], dark: C.ink, life: [0.9, 1.2], size: [0.6, 0.85], branches: 4, w: 0.022, alpha: 'hold', layer: 'decal' });
  defineV('perfection.crackS', { kind: 'crack', colors: [C.gold], dark: C.ink, life: [0.6, 0.8], size: [0.35, 0.5], branches: 2, w: 0.016, alpha: 'hold', layer: 'decal' });
  defineV('perfection.flare', { kind: 'flare', colors: [C.core, C.gold], core: '#ffffff', life: [0.05, 0.08], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('perfection.shard', { kind: 'shard', colors: [C.main, C.gold, C.pale], edge: C.core, life: [0.18, 0.28], size: [0.02, 0.035], aspect: [0.25, 0.45], speed: [3, 6], up: [1, 2.2], spin: [6, 12], drag: 2.6, gravity: 5, alpha: 'hold', layer: 'air' });
  defineV('perfection.debris', { kind: 'shard', colors: [C.ink, C.deep, '#33402f'], edge: C.gold, life: [0.4, 0.6], size: [0.04, 0.07], aspect: [0.4, 0.7], speed: [2, 5], up: [2, 4], spin: [4, 9], drag: 1.6, gravity: 9, alpha: 'hold', layer: 'air' });
  defineV('perfection.ribbon', { kind: 'smear', colors: [C.core, C.main, C.deep], life: [0.12, 0.16], size: [0.1, 0.13], len: [0.9, 1.3], stretch: 0.05, alphaMax: 0.75, alpha: 'fadeOut', layer: 'lower' });
  defineV('perfection.edge', { kind: 'smear', colors: [C.gold, C.main], life: [0.12, 0.18], size: [0.05, 0.07], len: [0.9, 1.3], stretch: 0.05, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('perfection.fan', { kind: 'arc', colors: [C.core, C.gold, C.main], life: [0.14, 0.2], size: [1.0, 1.3], span: 1.6, w: 0.028, spin: [5, 7], alpha: 'bell', layer: 'air' });
  defineV('perfection.ghost', { kind: 'afterimage', colors: [C.main], life: [0.16, 0.22], alphaMax: 0.4 });
  defineV('perfection.field', { kind: 'shock', colors: [C.main, C.pink, C.deep], core: C.core, life: [0.45, 0.55], size: [2.4, 2.8], sizeCurve: 'easeOut', w: 0.035, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'perfection.awake' : 'perfection', blend: 3, restrain: 1.6, style: 'perfection', palette: C, awakened: awake,
    clocks: { fast: 5, med: 1.2, slow: 0.3, slowDepth: 0.12, expand: 0.03 },
    base: {
      outline: { cols: [C.ink, awake ? C.main : C.deep], thick: [0.2, 0.35], pulse: 1.2, protrude: [1, awake ? 2 : 1], alpha: [0.35, awake ? 0.85 : 0.5], add: false },
      tongues: [],                               // (q14: the shared lick tongue is gone - the geometric family below is his)
      light: { col: awake ? C.main : C.deep, r: [0.6, awake ? 1.5 : 0.9], k: [0.04, awake ? 0.18 : 0.08] },
    },
    // (q14 aura, fx.md s.18) GEOMETRIC: a flat ring of small triangles round his feet that turns in exact snaps
    // (clockwork, never smooth; a second ring at the waist when awake) and draws in tight when he acts
    family: { type: 'geometric', n: [awake ? 6 : 4, awake ? 10 : 6], sides: 3, size: [0.24, awake ? 0.42 : 0.3], r: [1.05, 1.3], h: [0.04, awake ? 0.55 : 0.04], rings: awake ? 2 : 1, spin: 0.25, step: 20, selfSpin: 0, layout: 'orbit', converge: 0.45, lattice: false, fill: 0.4, cols: [C.core, C.main, C.deep], front: 0.5 },
    states: { idle: 0.3, walk: 0.45, sprint: 0.8, dribble: 0.55 },
    comps: [
      { type: 'emit', def: 'perfection.mote', rate: [0.2, awake ? 4 : 1.2], at: 'feet', clock: 'med' },
      { type: 'ring', period: 1.6, n: 1, r0: 0.6, r1: [0.85, 0.95], w: 0.02, col: awake ? C.pink : C.main, alpha: [0.2, 0.45] },
    ],
    trail: { style: 'ribbon', joint: 'body', cols: [C.core, C.main, C.deep], core: C.core, edge: C.gold, width: 0.1, life: 0.14, minSpeed: 10, maxSpeed: 24, blend: 'normal', k: [0.1, 0.7] },
    motion: { accel: { thr: 30, every: 0.14, acts: [{ v: 'perfection.ribbon', n: 1, dir: 'with' }] } },
    react: { footPlant: [{ v: 'perfection.dust', n: 1, z: 0.1 }], hardStop: [{ v: 'perfection.dust', n: 2, z: 0.1 }] },
    impacts: {
      dash: [{ v: 'perfection.ribbon', n: 2, dir: 'with' }, { v: 'perfection.edge', n: 1, dir: 'with' }, { v: 'perfection.ghost', n: 1 }, { v: 'perfection.pulse', scale: 0.5 }, { v: 'perfection.chip', n: 4, z: 0.3 }],
      move: [{ v: 'perfection.ribbon', n: 3, dir: 'with' }, { v: 'perfection.edge', n: 2, dir: 'with' }, { v: 'perfection.ghost', n: 2 }, { v: 'perfection.pulse', scale: 0.7 }, { v: 'perfection.shard', n: 5, z: 1 }],
      gather: [{ v: 'perfection.ring', scale: 0.8 }, { v: 'perfection.mote', n: 5, z: 0.4 }],
      drive: [{ v: 'perfection.ribbon', n: 2, dir: 'with' }, { v: 'perfection.dust', n: 3, z: 0.1 }],
      launch: [{ v: 'perfection.pulse', scale: 1.0 }, { v: 'perfection.debris', n: 5, z: 0.2 }, { v: 'perfection.dust', n: 4, z: 0.1 }],
      crater: [{ v: 'perfection.crack', scale: 1.3 }, { v: 'perfection.crackS', scale: 1.0 }, { v: 'perfection.pulse', scale: 1.4 }, { v: 'perfection.wave', scale: 1.1 }, { v: 'perfection.debris', n: 12, z: 0.3 }, { v: 'perfection.shard', n: 10, z: 1 }, { v: 'perfection.dust', n: 10, z: 0.1 }, { shake: 1.0 }],
      compress: [{ v: 'perfection.ring', scale: 0.5, z: HAND }, { v: 'perfection.mote', n: 4, z: HAND }],
      release: [{ v: 'perfection.flare', n: 1, z: HAND + 2 }, { v: 'perfection.shard', n: 6, z: HAND + 2 }, { v: 'perfection.chip', n: 4, z: HAND + 2 }],
      make: [{ v: 'perfection.ring', scale: 0.7, z: 10 }, { v: 'perfection.chip', n: 8, z: 10 }],
      miss: [{ v: 'perfection.dust', n: 2, z: 0.1 }],
      reach: [{ v: 'perfection.ring', scale: 0.6, z: HAND }, { v: 'perfection.mote', n: 4, z: HAND }],
      pull: [{ v: 'perfection.flare', n: 1 }, { v: 'perfection.chip', n: 6 }],
      absorb: [{ v: 'perfection.flare', n: 1, z: HAND }, { v: 'perfection.ring', scale: 0.5, z: HAND }, { v: 'perfection.chip', n: 6, z: HAND }],
      stance: [{ v: 'perfection.ring', scale: 1.0 }, { v: 'perfection.mote', n: 4, z: 0.6 }],
      teleport: [{ v: 'perfection.flare', n: 1, z: CHEST }, { v: 'perfection.fan', n: 1, z: CHEST }, { v: 'perfection.pulse', scale: 0.9 }, { v: 'perfection.shard', n: 6, z: CHEST }, { shake: 0.3 }],
      block: [{ v: 'perfection.flare', n: 1 }, { v: 'perfection.fan', n: 1 }, { v: 'perfection.shard', n: 8 }, { v: 'perfection.chip', n: 8 }, { shake: 0.6 }],
      steal: [{ v: 'perfection.flare', n: 1, z: HAND }, { v: 'perfection.ring', scale: 0.6, z: HAND }, { v: 'perfection.chip', n: 6, z: HAND }],
      missed: [{ v: 'perfection.dust', n: 3, z: 0.2 }, { v: 'perfection.ring', scale: 0.4 }],
      target: [{ v: 'perfection.ring', scale: 0.8 }, { v: 'perfection.pink', scale: 0.6 }],
      run: [{ v: 'perfection.pink', scale: 0.7 }, { v: 'perfection.mote', n: 6, z: 1 }],
      assist: [{ v: 'perfection.flare', n: 1, z: HAND }, { v: 'perfection.ring', scale: 0.7, z: HAND }],
      caught: [{ v: 'perfection.ring', scale: 0.8 }, { v: 'perfection.chip', n: 8, z: HAND }],
      blink: [{ v: 'perfection.flare', n: 1, z: CHEST }, { v: 'perfection.pulse', scale: 1.0 }, { v: 'perfection.pink', scale: 0.8 }, { v: 'perfection.shard', n: 6, z: CHEST }],
      toss: [{ v: 'perfection.ribbon', n: 3, dir: 'up' }, { v: 'perfection.mote', n: 6, z: HAND }],
      catch: [{ v: 'perfection.flare', n: 1 }, { v: 'perfection.ring', scale: 0.9 }, { v: 'perfection.chip', n: 10 }],
      three: [{ v: 'perfection.field', scale: 0.8 }, { v: 'perfection.chip', n: 12, z: 3 }, { shake: 0.8 }],
      zone: [{ v: 'perfection.ring', scale: 0.9 }, { v: 'perfection.mote', n: 6, z: 0.4 }],
      awaken: [{ v: 'perfection.field' }, { v: 'perfection.wave', scale: 1.4 }, { v: 'perfection.pink', scale: 1.3 }, { v: 'perfection.debris', n: 10, z: 0.3 }, { shake: 0.8 }],
    },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const PROF = profile(false), PROFA = profile(true);
  const isMine = (p) => layer.styleOf?.(p)?.id === ID || layer.moveset?.of?.(p)?.style === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const atOf = (a, p, dir = null) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir: dir != null ? dir : a.dir || 0 } : pt(p));
  const dirOf = (u) => (u ? Math.atan2(u.y, u.x) : null);
  const anim = anime.anim;
  const pose = (p, name, dur, o) => { try { anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.core, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.main], rim: C.ink }); };
  const toast = (p, text) => { if (p === anime.player) fx.toast?.(text); };

  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (layer.styleOf?.(p)?.id !== ID) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('perfection.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'perfection fx sync'); } });

  // what is in the air right now (read from the events; presentation clock): the grab's pull, the run's connection
  const pulls = new Map(), runs = new Map();
  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'perfection:drib':
        if (s === 'go') { play('dash', atOf(e.at, p, dirOf(e.dir))); named(p, 'PERFECT DRIBBLE'); drib(p, 'burst', { dur: 0.2 }); pose(p, 'lowStance', 0.2); sfx('perfection.zip', p, { v: 0.8 }); }
        break;
      case 'perfection:move':
        if (s === 'go') { play('move', atOf(e.at, p, dirOf(e.dir))); named(p, 'PERFECT MOVE'); drib(p, 'burst', { dur: 0.26 }); sfx('perfection.zip', p, { v: 1 }); }
        break;
      case 'perfection:slam':
        if (s === 'gather') { play('gather', pt(p)); named(p, 'PERFECT SLAM'); pose(p, 'gatherPower', 0.16); sfx('perfection.pulse', p, { v: 0.6 }); }
        else if (s === 'drive') { play('drive', atOf(e.at, p, dirOf(e.dir))); sfx('perfection.zip', p, { v: 0.8 }); }
        else if (s === 'launch') play('launch', pt(p));
        else if (s === 'shot') play('compress', pt(p));
        else if (s === 'release') play('release', pt(p));
        else if (s === 'slam') { play('crater', atOf(e.at, p)); sfx('perfection.boom', p, { v: 1 }); if (e.victim) label(e.victim, 'ROCKED', [C.core, C.gold]); }
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('perfection.on', p, { v: 0.5 }); }
        else if (s === 'miss') play('miss', pt(p));
        break;
      case 'perfection:shot':
        if (s === 'set') { play('compress', pt(p)); named(p, 'THE PERFECT SHOT'); }
        else if (s === 'release') { play('release', pt(p)); sfx('perfection.pop', p, { v: 1 }); }
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('perfection.on', p, { v: 0.6 }); label(p, 'PERFECT', [C.core, C.gold]); }
        else if (s === 'miss') play('miss', pt(p));
        break;
      case 'perfection:grab':
        if (s === 'reach') { play('reach', pt(p)); named(p, 'INSTANT GRAB'); pose(p, 'handsUpWide', 0.3); sfx('perfection.hum', p, { v: 0.8 }); }
        else if (s === 'pull') { play('pull', atOf(e.at, p)); pulls.set(p, { until: (layer.now?.() ?? 0) + 0.7 }); }
        else if (s === 'caught') { pulls.delete(p); play('absorb', pt(p)); sfx('perfection.pop', p, { v: 0.6 }); }
        else { pulls.delete(p); }
        break;
      case 'perfection:def':
        if (s === 'stance') { play('stance', pt(p)); named(p, 'PERFECT DEFENSE'); pose(p, 'lowStance', 1.0); toast(p, e.toast); }
        else if (s === 'teleport') { play('teleport', pt(p)); sfx('perfection.snap', p, { v: 1 }); pose(p, 'handsUpWide', 0.5); }
        else if (s === 'block') { play('block', atOf(e.at, p)); sfx('perfection.pop', p, { v: 1 }); label(p, 'PERFECT', [C.core, C.main]); }
        else if (s === 'steal') { play('steal', pt(p)); label(e.victim, 'FAKE READ', [C.core, C.main]); sfx('perfection.pop', p, { v: 0.8 }); }
        else if (s === 'contest') label(p, 'CONTESTED', [C.core, C.deep]);
        else if (s === 'missed' || s === 'refused') { play('missed', pt(p)); label(p, 'ABILITY MISSED', [C.core, C.pink]); sfx('perfection.collapse', p, { v: 0.8 }); }
        break;
      case 'perfection:unw':
        if (s === 'target') { play('target', pt(e.victim) || pt(p), e.victim); named(p, 'UNWILLING RUN'); sfx('perfection.pulse', p, { v: 0.8 }); }
        else if (s === 'run') { play('run', pt(e.victim), e.victim); runs.set(p, { q: e.victim }); label(e.victim, 'UNWILLING', [C.core, C.pink]); }
        else if (s === 'assist') { play('assist', pt(e.victim), e.victim); named(p, 'UNWILLING ASSIST'); sfx('perfection.zip', e.victim, { v: 0.8 }); }
        else if (s === 'caught') { runs.delete(p); play('caught', pt(p)); }
        else { runs.delete(p); }
        break;
      case 'perfection:alley':
        if (s === 'gather') { play('gather', pt(p)); named(p, 'PERFECT SELF ALLEY'); pose(p, 'gatherPower', 0.3); sfx('perfection.pulse', p, { v: 0.9 }); }
        else if (s === 'blink') { play('blink', pt(p)); sfx('perfection.snap', p, { v: 1 }); }
        else if (s === 'toss') { play('toss', pt(p)); sfx('perfection.zip', p, { v: 0.7 }); }
        else if (s === 'rise') play('launch', pt(p));
        else if (s === 'catch') { play('catch', atOf(e.at, p)); sfx('perfection.pop', p, { v: 0.8 }); }
        else if (s === 'thrown') { play('crater', pt(p)); sfx('perfection.boom', p, { v: 1 }); if (e.victim) label(e.victim, 'POSTERIZED', [C.core, C.main]); }
        else if (s === 'score') { play('three', atOf(e.at, p), p); sfx('perfection.on', p, { v: 0.9 }); }
        break;
      case 'perfection:zone':
        if (s === 'on') { play('zone', pt(p)); sfx('perfection.on', p, { v: 0.5 }); }
        else if (s === 'teleport') { play('teleport', pt(p)); sfx('perfection.snap', p, { v: 0.8 }); }
        break;
      case 'perfection:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  // the filaments of a pull and the connection of a run, drawn every few frames along the line (presentation clock)
  let last = 0;
  anime.hooks.frame.push(() => {
    try {
      if (!v3 || (!pulls.size && !runs.size)) return;
      const t = layer.now?.() ?? 0;
      if (t - last < 0.045) return; last = t;
      const b = layer.play?.ball?.state?.().ball;
      for (const [p, P] of pulls) {
        if (t > P.until || !b || b.heldBy) { pulls.delete(p); continue; }
        for (let i = 1; i <= 3; i++) { const k = i / 4; fx.v2?.play?.([{ v: 'perfection.chip', n: 1 }], { x: p.pos.x + (b.x - p.pos.x) * k, y: p.pos.y + (b.y - p.pos.y) * k, z: HAND + ((b.z || 0) - HAND) * k, dir: Math.atan2(p.pos.y - b.y, p.pos.x - b.x) }, null); }
      }
      for (const [p, R] of runs) {
        const q = R.q, S = p.anime?.perfectionUnw;
        if (!S || S.caught || !q) { runs.delete(p); continue; }
        fx.v2?.play?.([{ v: 'perfection.edge', n: 1, dir: 'with' }], { x: p.pos.x, y: p.pos.y, z: 0.3, dir: Math.atan2(p.vel?.y || 0, p.vel?.x || 0) + Math.PI }, p);
        fx.v2?.play?.([{ v: 'perfection.edge', n: 1, dir: 'with' }], { x: q.pos.x, y: q.pos.y, z: 0.3, dir: Math.atan2(q.vel?.y || 0, q.vel?.x || 0) + Math.PI }, q);
        fx.v2?.play?.([{ v: 'perfection.chip', n: 1 }], { x: (p.pos.x + q.pos.x) / 2, y: (p.pos.y + q.pos.y) / 2, z: CHEST, dir: 0 }, null);
      }
    } catch (e) { layer.report?.(e, 'perfection lines'); }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
