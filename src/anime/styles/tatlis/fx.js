// TATLIS presentation (request 11 §19: undead, shadow, souls - near-black smoke, deep violet soul light, ghost white,
// crimson accents). Heavy and cold, never noisy: black smoke and violet wisps on the Phantom Step with shadow
// afterimages (sim actors of his own snapshot), a dark outline and drifting smoke through Soul Walk, a violet ring
// tightening on Soul Catch, the Stare Down prompt (fx/v4 draws the challenge itself; the black-and-white screen is the
// visibility effect), crimson brush strokes on Death Painting, black rings for the Scream, a dark swallow at the rim
// for Deadly Distance. Presentation only: nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';
import { rimOf } from '../../play/shoot.js';

const CHEST = 2.8, HAND = 3.4;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('tatlis.smoke', 'dust', { colors: [C.ink, C.smoke, C.deep] });
  defineMat('tatlis.wisp', 'ember', { colors: [C.main, C.deep, C.ghost], up: [0.6, 1.6] });
  defineMat('tatlis.chip', 'spark', { colors: [C.ghost, C.main, C.crimson], speed: [3, 7] });
  defineV('tatlis.ring', { kind: 'fring', gaps: 5, colors: [C.main, C.deep, C.ink], core: C.ghost, life: [0.2, 0.28], size: [0.55, 0.7], sizeCurve: 'easeOutCubic', w: 0.025, spin: [-0.6, -0.3], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('tatlis.pulse', { kind: 'shock', colors: [C.deep, C.main, C.ink], core: C.ghost, life: [0.26, 0.34], size: [1.2, 1.5], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('tatlis.black', { kind: 'shock', colors: [C.ink, C.smoke, C.deep], core: C.main, life: [0.4, 0.5], size: [2.2, 2.8], sizeCurve: 'easeOut', w: 0.06, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('tatlis.red', { kind: 'shock', colors: [C.crimson, C.wine], core: C.ghost, life: [0.3, 0.4], size: [1.4, 1.8], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('tatlis.crack', { kind: 'crack', colors: [C.main], dark: C.ink, life: [0.8, 1.1], size: [0.5, 0.7], branches: 4, w: 0.02, alpha: 'hold', layer: 'decal' });
  defineV('tatlis.flare', { kind: 'flare', colors: [C.ghost, C.main], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('tatlis.shard', { kind: 'shard', colors: [C.main, C.deep, C.ghost], edge: C.ghost, life: [0.2, 0.3], size: [0.02, 0.035], aspect: [0.25, 0.45], speed: [2, 5], up: [1, 2.2], spin: [6, 12], drag: 2.6, gravity: 3, alpha: 'hold', layer: 'air' });
  defineV('tatlis.ribbon', { kind: 'smear', colors: [C.ink, C.smoke, C.deep], life: [0.16, 0.22], size: [0.12, 0.15], len: [0.9, 1.3], stretch: 0.05, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  defineV('tatlis.edge', { kind: 'smear', colors: [C.main, C.deep], life: [0.12, 0.18], size: [0.04, 0.06], len: [0.9, 1.3], stretch: 0.05, alphaMax: 0.55, alpha: 'fadeOut', layer: 'lower' });
  defineV('tatlis.brush', { kind: 'arc', colors: [C.crimson, C.wine, C.ink], life: [0.3, 0.4], size: [1.0, 1.4], span: 2.2, w: 0.05, spin: [2, 3], alpha: 'bell', layer: 'air' });
  defineV('tatlis.ghost', { kind: 'afterimage', colors: [C.ink], life: [0.22, 0.3], alphaMax: 0.45 });
  defineV('tatlis.field', { kind: 'shock', colors: [C.ink, C.deep, C.main], core: C.ghost, life: [0.5, 0.6], size: [2.6, 3.0], sizeCurve: 'easeOut', w: 0.035, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'tatlis.awake' : 'tatlis', blend: 3, restrain: 1.6, style: 'tatlis', palette: C, awakened: awake,
    clocks: { fast: 4, med: 1.0, slow: 0.25, slowDepth: 0.14, expand: 0.03 },
    base: {
      outline: { cols: [C.ink, awake ? C.main : C.deep], thick: [0.25, 0.4], pulse: 0.9, protrude: [1, awake ? 2 : 1], alpha: [0.4, awake ? 0.9 : 0.55], add: false },
      tongues: [],                               // (q14: the shared lick tongue is gone - the organic family below is his)
      light: { col: awake ? C.main : C.deep, r: [0.6, awake ? 1.4 : 0.8], k: [0.04, awake ? 0.16 : 0.07] },
    },
    // (q14 aura, fx.md s.18) ORGANIC + ATMOSPHERIC: torn ink tendrils rooted at his feet, hooked at the tip, swaying
    // slowly; a low ink smoke and, when he moves fast, his own dark silhouette left behind (the phantom step)
    family: [
      { type: 'organic', n: [2, awake ? 5 : 3], roots: 'feet', len: [1.0, awake ? 2.6 : 1.3], thick: [4, 1], segs: 8, sway: 0.6, swayFreq: 0.55, cycle: [1.8, 2.8], extend: 0.4, retract: 0.25, tension: 0.4, curl: 1.2, up: 0.75, tip: 'hook', lag: 1.3, cols: ['#4F7FA8', C.deep, C.ink], front: 0.35 },
      { type: 'atmospheric', smoke: { n: awake ? 3 : 2, rise: 0.6, col: C.smoke, w: 3, life: 1.4 }, mist: null, light: { col: awake ? '#2F7FB0' : C.deep, r: 1.0, k: [0.03, awake ? 0.12 : 0.05] }, ghost: { col: C.ink, every: 0.09, life: 0.32, alpha: 0.5, minSpeed: 11 } },
    ],
    states: { idle: 0.3, walk: 0.5, sprint: 0.85, dribble: 0.6 },
    comps: [
      { type: 'emit', def: 'tatlis.smoke', rate: [0.4, awake ? 4 : 1.4], at: 'feet', clock: 'med' },
      { type: 'emit', def: 'tatlis.wisp', rate: [0.1, awake ? 2 : 0.6], at: 'body', clock: 'slow' },
    ],
    trail: { style: 'ribbon', joint: 'body', cols: [C.ink, C.smoke, C.deep], core: C.deep, edge: C.main, width: 0.12, life: 0.18, minSpeed: 10, maxSpeed: 24, blend: 'normal', k: [0.1, 0.7] },
    motion: { accel: { thr: 30, every: 0.16, acts: [{ v: 'tatlis.ribbon', n: 1, dir: 'with' }] } },
    react: { footPlant: [{ v: 'tatlis.smoke', n: 1, z: 0.1 }], hardStop: [{ v: 'tatlis.smoke', n: 2, z: 0.1 }] },
    impacts: {
      step: [{ v: 'tatlis.ribbon', n: 3, dir: 'with' }, { v: 'tatlis.edge', n: 1, dir: 'with' }, { v: 'tatlis.ghost', n: 2 }, { v: 'tatlis.smoke', n: 4, z: 0.2 }, { v: 'tatlis.wisp', n: 3, z: 1 }],
      walk: [{ v: 'tatlis.pulse', scale: 0.8 }, { v: 'tatlis.smoke', n: 6, z: 0.3 }, { v: 'tatlis.wisp', n: 4, z: 1.2 }],
      held: [{ v: 'tatlis.ring', scale: 0.7, z: 0.2 }, { v: 'tatlis.wisp', n: 3, z: 1.5 }],
      lunge: [{ v: 'tatlis.ribbon', n: 2, dir: 'with' }, { v: 'tatlis.smoke', n: 3, z: 0.2 }],
      choke: [{ v: 'tatlis.ring', scale: 0.5, z: HAND }, { v: 'tatlis.chip', n: 6, z: HAND }, { v: 'tatlis.flare', n: 1, z: HAND }],
      throw: [{ v: 'tatlis.pulse', scale: 0.8 }, { v: 'tatlis.smoke', n: 5, z: 0.3 }, { shake: 0.4 }],
      miss: [{ v: 'tatlis.smoke', n: 3, z: 0.3 }],
      prompt: [{ v: 'tatlis.red', scale: 0.8 }, { v: 'tatlis.ring', scale: 0.9 }],
      hit: [{ v: 'tatlis.flare', n: 1, z: CHEST }, { v: 'tatlis.red', scale: 1.0 }, { v: 'tatlis.chip', n: 8, z: CHEST }, { shake: 0.4 }],
      drive: [{ v: 'tatlis.ribbon', n: 3, dir: 'with' }, { v: 'tatlis.ghost', n: 2 }, { v: 'tatlis.smoke', n: 4, z: 0.2 }],
      slam: [{ v: 'tatlis.crack', scale: 1.2 }, { v: 'tatlis.black', scale: 1.0 }, { v: 'tatlis.smoke', n: 10, z: 0.2 }, { v: 'tatlis.shard', n: 8, z: 1 }, { shake: 0.8 }],
      vanish: [{ v: 'tatlis.smoke', n: 8, z: 0.6 }, { v: 'tatlis.black', scale: 0.6 }],
      grip: [{ v: 'tatlis.smoke', n: 6, z: 0.6 }, { v: 'tatlis.brush', n: 1, z: CHEST }, { v: 'tatlis.red', scale: 0.7 }],
      paint: [{ v: 'tatlis.brush', n: 2, z: HAND + 1 }, { v: 'tatlis.chip', n: 6, z: HAND }],
      score: [{ v: 'tatlis.red', scale: 1.2, z: 10 }, { v: 'tatlis.chip', n: 10, z: 10 }, { v: 'tatlis.smoke', n: 6, z: 9 }, { shake: 0.6 }],
      wind: [{ v: 'tatlis.smoke', n: 6, z: 0.4 }, { v: 'tatlis.ring', scale: 0.8 }],
      scream: [{ v: 'tatlis.black', scale: 1.6 }, { v: 'tatlis.pulse', scale: 1.8 }, { v: 'tatlis.smoke', n: 12, z: 0.4 }, { shake: 1.0 }],
      gather: [{ v: 'tatlis.ring', scale: 0.9 }, { v: 'tatlis.wisp', n: 6, z: HAND }],
      release: [{ v: 'tatlis.flare', n: 1, z: HAND + 1 }, { v: 'tatlis.smoke', n: 6, z: HAND }],
      zone: [{ v: 'tatlis.ring', scale: 0.9 }, { v: 'tatlis.smoke', n: 6, z: 0.4 }],
      awaken: [{ v: 'tatlis.field' }, { v: 'tatlis.black', scale: 1.4 }, { v: 'tatlis.smoke', n: 14, z: 0.3 }, { shake: 0.8 }],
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
  const rimAt = (p) => { const h = p?.pos ? anime.layer?.engine?.attackHoop?.(p) : null, c = h ? rimOf(h) : null; return c ? { x: c.x, y: c.y, z: 10, dir: 0 } : pt(p); };
  const anim = anime.anim;
  const pose = (p, name, dur, o) => { try { anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.ghost, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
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
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('tatlis.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'tatlis fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'tatlis:phantom':
        if (s === 'go') { play('step', pt(p)); named(p, 'PHANTOM STEP'); sfx('tatlis.whoosh', p, { v: 0.9 }); }
        else if (s === 'end') play('step', pt(p));
        break;
      case 'tatlis:walk':
        if (s === 'cast') { named(p, 'SOUL WALK'); sfx('tatlis.drone', p, { v: 0.8 }); }
        else if (s === 'walk') { play('walk', pt(p)); if (e.victim) { play('held', pt(e.victim), e.victim); label(e.victim, 'HELD', [C.ghost, C.main]); } }
        break;
      case 'tatlis:catch':
        if (s === 'lunge') { play('lunge', atOf(e.at, p)); named(p, 'SOUL CATCH'); sfx('tatlis.whoosh', p, { v: 0.7 }); }
        else if (s === 'steal') { play('choke', pt(e.victim) || pt(p), e.victim); sfx('tatlis.grab', p, { v: 1 }); }
        else if (s === 'throw') play('throw', pt(e.victim), e.victim);
        else if (s === 'refused' || s === 'miss') play('miss', pt(p));
        break;
      case 'tatlis:stare':
        if (s === 'bar') { if (e.n > 0) label(p, `STARE ${Math.round((e.n / e.of) * 100)}%`, [C.ghost, C.crimson]); }
        else if (s === 'prompt') { play('prompt', pt(p)); named(p, 'STARE DOWN'); sfx('tatlis.beat', p, { v: 1 }); }
        else if (s === 'hit') { play('hit', pt(p)); sfx('tatlis.hit', p, { v: 1 }); }
        else if (s === 'miss') { play('miss', pt(p)); label(p, 'MISS', [C.ghost, C.crimson]); sfx('tatlis.fail', p, { v: 0.9 }); }
        else if (s === 'steal') { play('choke', pt(e.victim), e.victim); label(e.victim, 'STARED DOWN', [C.ghost, C.crimson]); sfx('tatlis.grab', p, { v: 1 }); }
        else if (s === 'drive') { play('drive', atOf(e.at, p)); sfx('tatlis.whoosh', p, { v: 1 }); }
        else if (s === 'release') play('slam', rimAt(p));
        break;
      case 'tatlis:paint':
        if (s === 'vanish') { play('vanish', pt(p)); named(p, 'DEATH PAINTING'); sfx('tatlis.drone', p, { v: 0.9 }); }
        else if (s === 'grip') { play('grip', pt(e.victim), e.victim); sfx('tatlis.brush', p, { v: 0.9 }); }
        else if (s === 'throw') { play('paint', pt(e.victim), e.victim); sfx('tatlis.brush', p, { v: 1 }); }
        else if (s === 'score') { play('score', atOf(e.at, p), null); sfx('tatlis.erupt', p, { v: 0.9 }); }
        break;
      case 'tatlis:scream':
        if (s === 'wind') { play('wind', pt(p)); named(p, 'SCREAM'); }
        else if (s === 'scream') { play('scream', pt(p)); sfx('tatlis.howl', p, { v: 1 }); }
        break;
      case 'tatlis:deadly':
        if (s === 'gather') { play('gather', pt(p)); named(p, 'DEADLY DISTANCE'); sfx('tatlis.drone', p, { v: 0.8 }); }
        else if (s === 'release') { play('release', pt(p)); sfx('tatlis.swallow', p, { v: 1 }); }
        else if (s === 'score') { play('score', atOf(e.at, p), null); label(p, 'DUNK', [C.ghost, C.main]); sfx('tatlis.erupt', p, { v: 0.9 }); }
        break;
      case 'tatlis:zone':
        if (s === 'on' || s === 'steal') play('zone', pt(p));
        break;
      case 'tatlis:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
