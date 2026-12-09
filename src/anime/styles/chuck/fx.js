// CHUCK presentation (request 11 §10 "Proposed visual palette", "VFX layers"): warm orange heat, golden sparks, white
// highlights, a dark reddish-brown edge. The look is CONFIDENCE: heat that builds with every make (the aura climbs a
// level per Heat Check stack), clean flicks of fire on the release, and a comedic, dry, smoky failure when the coin
// lands wrong (no injury imagery). Presentation only: it listens to the 'chuck:*' bus events and draws through fx3
// (v3.aura with this Style's own profile object, v2 bursts, the cue registry so a borrowed Heat Check keeps its look),
// plays the real player's animation hooks (anim.pose / anim.dribble) and the sounds. Nothing here is read by the sim,
// the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';

const CHEST = 2.6, HAND = 1.9, HEAD = 3.4;      // heights in D (fx3's body unit)
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('chuck.flame', 'fire', { colors: [C.core, C.gold, C.main, C.ember, C.brown], up: [1.8, 3], turb: 1.2, turbFreq: 3.6, life: [0.18, 0.42] });
  defineMat('chuck.ember', 'ember', { colors: [C.white, C.gold, C.main], up: [1.6, 3.2] });
  defineMat('chuck.spark', 'spark', { colors: [C.white, C.gold, C.main], speed: [3, 7] });
  defineMat('chuck.smoke', 'smoke', { colors: ['#7a6a60', '#4a3c34', '#2a2220'], alphaMax: 0.45, up: [0.6, 1.2] });
  defineMat('chuck.streak', 'streak', { colors: [C.white, C.gold, C.main] });
  defineV('chuck.ring', { kind: 'shock', colors: [C.white, C.gold, C.main], core: C.core, life: [0.26, 0.32], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('chuck.heatRing', { kind: 'fring', gaps: 7, colors: [C.gold, C.main, C.ember], core: C.white, life: [0.4, 0.5], size: [0.9, 1.05], sizeCurve: 'easeOutCubic', w: 0.03, spin: [0.6, 1], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('chuck.flare', { kind: 'flare', colors: [C.core, C.gold], core: '#ffffff', life: [0.08, 0.12], size: [0.22, 0.3], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('chuck.whoosh', { kind: 'ribbon', colors: [C.core, C.gold, C.main, C.ember], life: [0.3, 0.45], size: [0.05, 0.08], speed: [2, 3.2], up: [3, 5], dir: 'radial', drag: 1.2, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('chuck.chip', { kind: 'shard', colors: [C.gold, C.main, C.ember], edge: C.white, life: [0.25, 0.45], size: [0.03, 0.06], aspect: [0.4, 0.6], speed: [2, 4], up: [0.6, 1.6], spin: [4, 9], drag: 2.4, gravity: 3, alpha: 'hold', layer: 'air' });
  defineV('chuck.daze', { kind: 'arc', colors: [C.gold, C.main], life: [0.9, 1.1], size: [0.45, 0.5], span: 1.4, w: 0.02, spin: [3, 4], alpha: 'bell', layer: 'air' });
  defineV('chuck.field', { kind: 'shock', colors: [C.main, C.ember, C.brown], core: C.gold, life: [0.5, 0.6], size: [2.4, 2.8], sizeCurve: 'easeOut', w: 0.05, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
  defineV('chuck.ghost', { kind: 'afterimage', colors: [C.ember], life: [0.2, 0.3], alphaMax: 0.7 });
  defineV('chuck.smear', { kind: 'smear', colors: [C.gold, C.main, C.ember], life: [0.14, 0.22], size: [0.22, 0.3], len: [0.5, 0.9], stretch: 0.03, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
}

// the Style's own fx3 profile (an object: v3 accepts it in place of a profiles3 id)
function profile(awake = false) {
  const P = {
    id: awake ? 'chuck.awake' : 'chuck', blend: 3, restrain: 1.1, style: 'chuck', palette: C, awakened: awake,
    clocks: { fast: 9, med: 1.6, slow: 0.2, slowDepth: 0.2, expand: 0.05 },
    base: {
      outline: { cols: [C.ember, C.main], thick: [0.25, 0.6], pulse: 1.6, protrude: [1, awake ? 6 : 4], alpha: [0.5, 1], add: true },
      tongues: [
        { variant: 'flame', rate: [2, awake ? 14 : 9], max: [2, awake ? 8 : 5], len: [0.8, awake ? 2.3 : 1.6], w: [1, 3], life: [0.18, 0.4], cols: [C.core, C.gold, C.main], rise: 1.0, bend: 1.1, spread: 0.8, curl: 0.9, stretch: 0.35, h: [0.3, 0.95], front: 0.45 },
        { variant: 'flame', rate: [1, 5], max: [1, 3], len: [1.1, 2], w: [3, 4], life: [0.25, 0.45], cols: [C.main, C.ember, C.brown], rise: 0.9, bend: 0.9, spread: 1.0, curl: 0.7, h: [0.1, 0.6], front: 0.25 },
      ],
      light: { col: C.main, r: [1, 2], k: [0.08, 0.3] },
    },
    // (q14) the aura family: FLAME as streetball heat - short, quick, cocky licks off the floor round his feet (fast and
    // jagged, embers), plus his 50/50: one or two small gold coins (eight-sided) flipping end over end round his head
    // (high self-spin; awakened, two). Not a column of fire, not a crown of shapes: a coin in the air and a hot floor.
    family: [
      { type: 'flame', n: [2, awake ? 6 : 4], h: [0.02, 0.3], r: 0.5, len: [0.4, awake ? 1.0 : 0.7], w: [1, 2], rise: 1.2, turb: 0.45, turbFreq: 3.0, lick: 0.55, rate: [1.8, 2.8], bend: 1.0, taper: 0.9, jag: 0.45, dissipate: 0.55, embers: 0.8, cols: [C.core, C.gold, C.main, C.ember], front: 0.3 },
      { type: 'geometric', n: awake ? [1, 2] : [1, 1], sides: 8, size: [0.07, 0.09], r: [0.55, 0.7], h: [1.05, 1.15], rings: 1, spin: 0.35, step: 0, selfSpin: 3.5, layout: 'orbit', converge: 0, lattice: false, fill: 1, cols: [C.gold, C.core], front: 0.5 },
    ],
    states: { idle: 0.35, walk: 0.5, sprint: 0.85, dribble: 0.6, ability: 0.5, awakened: 0.25 },
    comps: [
      { type: 'emit', def: 'chuck.ember', rate: [1, awake ? 14 : 8], at: 'ring', r: 0.9, z: [0.4, 2.6], clock: 'fast' },
      { type: 'emit', def: 'chuck.flame', rate: [1, awake ? 10 : 6], at: 'body', clock: 'med' },
      { type: 'arcs', n: 2, r: [0.75, 1.0], span: [0.3, 0.6], spin: 0.2, w: 0.02, cols: [C.gold, C.main], alpha: [0.3, 0.8] },
      ...(awake ? [{ type: 'ring', period: 1.0, n: 2, r0: 0.5, r1: [1.2, 1.5], w: 0.04, col: C.ember, alpha: [0.3, 0.7] }, { type: 'emit', def: 'chuck.heatRing', rate: [0.3, 0.8], at: 'feet' }] : []),
    ],
    trail: { style: 'flame', joint: 'body', cols: [C.core, C.gold, C.main, C.ember], core: C.white, edge: C.gold, width: awake ? 0.34 : 0.26, life: 0.25, minSpeed: 4, maxSpeed: 12, blend: 'add', k: [0.3, 1] },
    motion: {
      accel: { thr: 26, every: 0.12, acts: [{ v: 'chuck.smear', n: 1, dir: 'with' }, { v: 'chuck.ember', n: 3, z: 0.6 }] },
      tear: { thr: 3, minSpeed: 6, every: 0.16, acts: [{ v: 'chuck.spark', n: 4, z: 0.3 }] },
    },
    react: { footPlant: [{ v: 'chuck.ember', n: 2, z: 0.2 }], hardStop: [{ v: 'chuck.ring', scale: 0.5 }] },
    impacts: {
      // Heat Check: the ball warms (sparks at the hands), the hop (an ember wake), the release (a white flick), the
      // make (a fire whoosh off the rim), the miss (steam and smoke: cooled off), the block (the energy snuffed)
      gather: [{ v: 'chuck.spark', n: 6, z: HAND }, { v: 'chuck.ember', n: 6, z: HAND }],
      hop: [{ v: 'chuck.ring', scale: 0.6 }, { v: 'chuck.ember', n: 8, z: 0.4 }, { v: 'chuck.ghost', n: 1 }],
      land: [{ v: 'chuck.ring', scale: 0.45 }],
      release: [{ v: 'chuck.flare', n: 1, z: HEAD + 0.6 }, { v: 'chuck.spark', n: 8, z: HEAD + 0.5 }],
      make: [{ v: 'chuck.whoosh', n: 10 }, { v: 'chuck.ring', scale: 1.1 }, { v: 'chuck.ember', n: 18 }, { v: 'chuck.flare', n: 1 }],
      miss: [{ v: 'chuck.smoke', n: 6, z: HEAD }],
      snuff: [{ v: 'chuck.chip', n: 8 }, { v: 'chuck.smoke', n: 3 }],
      stack: [{ v: 'chuck.heatRing', scale: 1.2 }, { v: 'chuck.flame', n: 10, z: 0.3 }],
      // Dribble King: the stance (a low heat ring), each crossover (sparks at the floor), the burst, the victim's fall,
      // the fumble (a sputter of chips) and the daze (a thin arc circling the head)
      stance: [{ v: 'chuck.heatRing', scale: 0.7 }],
      cross: [{ v: 'chuck.spark', n: 4, z: 0.2 }, { v: 'chuck.smear', n: 1, dir: 'with' }],
      burst: [{ v: 'chuck.streak', n: 3, dir: 'with', spread: 0.25, z: 0.6 }, { v: 'chuck.ring', scale: 0.7 }, { v: 'chuck.ghost', n: 1 }],
      fall: [{ impact: { dur: 0.05, bg: '#ffffff', who: 'self', silCol: C.ink, lines: { n: 14, col: C.main, inner: 0.35 } } }, { v: 'chuck.ring', scale: 1 }, { v: 'chuck.chip', n: 8, z: 1 }, { shake: 1.4 }],
      fumble: [{ v: 'chuck.chip', n: 6, z: 0.8 }, { v: 'chuck.smoke', n: 2 }],
      daze: [{ v: 'chuck.daze', n: 1, z: HEAD + 0.6 }],
      // Let Me Cook!: the lock (a heat field), the crossovers (heat rising per beat), the give-up, the sure shot, the
      // score; losing: slow beats with smoke puffs, the brick's clank at the iron, the bonk on his head
      lock: [{ v: 'chuck.field' }, { v: 'chuck.heatRing', scale: 1.4 }, { v: 'chuck.flare', n: 1, z: CHEST }],
      cookCross: [{ v: 'chuck.spark', n: 6, z: 0.3 }, { v: 'chuck.smear', n: 1, dir: 'with' }, { v: 'chuck.flame', n: 4, z: 0.2 }],
      // (q14) the give-up: the heat rolls over the beaten defender - no flat silhouette frame
      giveUp: [{ v: 'chuck.field' }, { v: 'chuck.ring', scale: 1.4 }, { v: 'chuck.whoosh', n: 8 }, { v: 'chuck.ember', n: 10 }, { shake: 1.4 }],
      cookRelease: [{ v: 'chuck.flare', n: 1, z: HEAD + 0.6 }, { v: 'chuck.whoosh', n: 6, z: HEAD }, { v: 'chuck.spark', n: 12, z: HEAD + 0.5 }],
      cookScore: [{ v: 'chuck.whoosh', n: 14 }, { v: 'chuck.ring', scale: 1.6 }, { v: 'chuck.ember', n: 24 }, { v: 'chuck.flare', n: 1 }, { shake: 1.2 }],
      stumble: [{ v: 'chuck.smoke', n: 2, z: 0.3 }],
      clank: [{ v: 'chuck.chip', n: 10 }, { v: 'chuck.spark', n: 6 }],
      bonk: [{ v: 'chuck.chip', n: 4 }, { v: 'chuck.daze', n: 1, z: 0.6 }],
      // the Awakening's burst (after the live cinematic: on the court)
      awaken: [{ v: 'chuck.field' }, { v: 'chuck.whoosh', n: 12 }, { v: 'chuck.flare', n: 1, z: CHEST }, { shake: 1.6 }],
    },
  };
  return P;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const PROF = profile(false), PROFA = profile(true);
  const isChuck = (p) => layer.styleOf?.(p)?.id === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const anim = anime.anim;
  const pose = (p, name, dur) => { try { anim?.pose?.(p, name, dur); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.white, C.main]) => { if (vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };

  // ------------------------------------------------------------ the aura: hint, a level per Heat Check stack, awakened
  const recs = new Map();     // athlete -> { A, awake }
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isChuck(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const heat = (p.anime?.statuses || []).find((s) => s.id === 'chuck.heat')?.data?.n || 0;
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('chuck.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running || heat >= 2 ? 'active' : heat >= 1 ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'chuck fx sync'); } });

  // ------------------------------------------------------------ the cue handler (prefix 'chuck': borrowed moves keep the look)
  const CROSS = ['crossLR', 'btwLegs', 'crossLR', 'hesitation', 'spin', 'crossLR'];
  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'chuck:heatCheck':
        if (s === 'gather') { play('gather', pt(p, 0)); sfx('chuck.heat', p, { v: 0.5 }); pose(p, 'anticipationCrouch', 0.12); }
        else if (s === 'hop') { play('hop', pt(p)); v3.ghosts?.(p, { col: C.ember, every: 0.05, life: 0.22, dur: 0.3 }); sfx('chuck.hop', p, { v: 0.6 }); pose(p, 'aceFade', 0.36); }
        else if (s === 'land') play('land', pt(p));
        else if (s === 'release') { play('release', pt(p)); sfx('chuck.flick', p, { v: 0.6 }); }
        else if (s === 'make') { const at = e.at ? { x: e.at.x, y: e.at.y, z: 0, dir: 0 } : pt(p); play('make', at, p); play('stack', pt(p)); sfx('chuck.make', p, { v: 0.8, n: e.n }); if (e.n > 0) label(p, `HEAT x${e.n}`, [C.white, C.main]); }
        else if (s === 'miss') { play('miss', pt(p)); sfx('chuck.cool', p, { v: 0.5 }); label(p, 'COOLED OFF', ['#e8e0d8', '#6a5a50']); }
        else if (s === 'blocked') { play('snuff', e.at ? { x: e.at.x, y: e.at.y, z: e.at.z || 0, dir: 0 } : pt(p)); sfx('chuck.snuff', p, { v: 0.7 }); }
        break;
      case 'chuck:heat':
        if (e.n > e.was) play('stack', pt(p));
        break;
      case 'chuck:dribbleKing':
        if (s === 'stance') { play('stance', pt(p)); pose(p, 'lowStance', 0.16); sfx('chuck.slap', p, { v: 0.4 }); }
        else if (s === 'cross') { play('cross', pt(p)); drib(p, e.beat % 2 ? 'crossLR' : 'btwLegs', { dur: 0.14 }); sfx('chuck.slap', p, { v: 0.5, k: 1 + e.beat * 0.05 }); sfx('chuck.squeak', p, { v: 0.3, f: 1700 + e.beat * 150 }); }
        else if (s === 'burst') { play('burst', pt(p)); drib(p, 'burst', { dur: 0.24 }); sfx('chuck.burst', p, { v: 0.7 }); if (e.victim && e.knocked) play('fall', pt(e.victim, 0), e.victim); }
        else if (s === 'fumble') { play('fumble', pt(p)); play('daze', pt(p)); pose(p, 'flinch', 0.4); sfx('chuck.fumble', p, { v: 0.7 }); sfx('chuck.daze', p, { v: 0.4 }); label(p, 'FUMBLED', ['#f0e6dc', C.ember]); }
        break;
      case 'chuck:letMeCook':
        if (s === 'lock') { play('lock', pt(p)); pose(p, 'lowStance', 0.25); sfx('chuck.sizzle', p, { v: 0.6, dur: 1.4 }); if (p === anime.player) fx.moveName?.('LET ME COOK!', { pal: ['#ffffff', C.main], rim: C.ink }); }
        else if (s === 'cross') { play('cookCross', pt(p)); drib(p, CROSS[e.beat % CROSS.length], { dur: 0.14 }); sfx('chuck.slap', p, { v: 0.5 + e.level * 0.3, k: 1 + e.beat * 0.08 }); sfx('chuck.squeak', p, { v: 0.3, f: 1800 + e.beat * 200 }); }
        else if (s === 'stumble') { play('stumble', pt(p)); drib(p, 'feint', { dur: 0.3 }); sfx('chuck.slap', p, { v: 0.35, k: 0.8 }); }
        else if (s === 'giveUp') { if (e.def) play('giveUp', pt(e.def), e.def); sfx('chuck.giveUp', p, { v: 0.8 }); pose(p, 'point', 0.3); }
        else if (s === 'stepBack') { play('hop', pt(p)); pose(p, 'aceFade', 0.28); sfx('chuck.hop', p, { v: 0.5 }); }
        else if (s === 'windup') pose(p, 'shootHold', 0.18);
        else if (s === 'release') { play('cookRelease', pt(p)); pose(p, 'calmShot', 0.5); sfx('chuck.flick', p, { v: 0.8 }); }
        else if (s === 'brick') { pose(p, 'shootHold', 0.4); sfx('chuck.flick', p, { v: 0.4 }); }
        else if (s === 'iron') { play('clank', e.at ? { x: e.at.x, y: e.at.y, z: e.at.z || 0, dir: 0 } : pt(p)); sfx('chuck.clank', p, { v: 0.9 }); }
        else if (s === 'bonk') { play('bonk', pt(p, 3)); pose(p, 'flinch', 0.35); sfx('chuck.bonk', p, { v: 0.8 }); label(p, 'BONK', ['#ffffff', C.ember]); }
        else if (s === 'score') { play('cookScore', e.at ? { x: e.at.x, y: e.at.y, z: 0, dir: 0 } : pt(p)); sfx('chuck.swish', p, { v: 0.9 }); pose(p, 'victory', 0.8); }
        break;
      case 'chuck:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
