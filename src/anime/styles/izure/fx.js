// IZURE presentation (request 11 §15 palette refined from the showcase: neon blue, cyan, electric violet, pale white,
// indigo; yellow only as a spark accent). SHARPER and more erratic than Flash or Quick: thin neon streaks, afterimages
// left at each displacement, violet fragments and short jagged violet arcs, white-blue floor flashes; everything
// dissipates in ~0.2 s. Instinct III escalates (stacked afterimages, a fracture ring). Presentation only: it listens to
// the 'izure:*' bus events and draws through fx3 (v3.aura with this Style's own profile object, the cue registry),
// plays the real player's animation hooks and the sounds. Nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';

const CHEST = 2.6, HAND = 1.9, HEAD = 3.4;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('izure.spark', 'spark', { colors: [C.white, C.cyan, C.violet], speed: [4, 8] });
  defineMat('izure.frag', 'spark', { colors: [C.violet, C.deep, C.white], speed: [2, 5] });
  defineMat('izure.mote', 'ember', { colors: [C.white, C.cyan, C.main], up: [0.6, 1.4] });
  defineMat('izure.yellow', 'spark', { colors: ['#FFFFFF', C.spark], speed: [3, 6] });
  defineV('izure.flash', { kind: 'shock', colors: [C.white, C.cyan, C.main], core: C.core, life: [0.14, 0.2], size: [0.5, 0.7], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('izure.ring', { kind: 'fring', gaps: 6, colors: [C.white, C.violet], core: C.core, life: [0.2, 0.26], size: [0.6, 0.8], sizeCurve: 'easeOutCubic', w: 0.025, spin: [0.5, 1], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('izure.fracture', { kind: 'shock', colors: [C.violet, C.main, C.deep], core: C.white, life: [0.28, 0.34], size: [1.6, 1.9], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('izure.flare', { kind: 'flare', colors: [C.core, C.cyan], core: '#ffffff', life: [0.05, 0.08], size: [0.18, 0.24], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('izure.ghost', { kind: 'afterimage', colors: [C.main], life: [0.18, 0.24], alphaMax: 0.6 });
  defineV('izure.ghostV', { kind: 'afterimage', colors: [C.violet], life: [0.22, 0.3], alphaMax: 0.5 });
  defineV('izure.streak', { kind: 'smear', colors: [C.white, C.cyan, C.main], life: [0.1, 0.16], size: [0.12, 0.18], len: [0.7, 1.1], stretch: 0.04, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  defineV('izure.slash', { kind: 'ribbon', colors: [C.white, C.violet, C.deep], life: [0.14, 0.2], size: [0.025, 0.04], speed: [2.4, 3.4], up: [1, 2], dir: 'radial', drag: 2, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('izure.chip', { kind: 'shard', colors: [C.white, C.violet, C.deep], edge: C.core, life: [0.16, 0.26], size: [0.02, 0.035], aspect: [0.3, 0.5], speed: [3, 5], up: [0.5, 1.2], spin: [6, 10], drag: 3, gravity: 3, alpha: 'hold', layer: 'air' });
  defineV('izure.field', { kind: 'shock', colors: [C.cyan, C.violet, C.deep], core: C.white, life: [0.4, 0.5], size: [2, 2.3], sizeCurve: 'easeOut', w: 0.035, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'izure.awake' : 'izure', blend: 3, restrain: 1.3, style: 'izure', palette: C, awakened: awake,
    clocks: { fast: 9, med: 1.6, slow: 0.3, slowDepth: 0.15, expand: 0.03 },
    base: {
      outline: { cols: [C.deep, C.main], thick: [0.2, 0.4], pulse: 2.2, protrude: [1, awake ? 4 : 2], alpha: [0.4, 0.9], add: true },
      tongues: [],                               // (q14: the electric family below carries his aura)
      light: { col: C.main, r: [0.8, 1.6], k: [0.05, 0.2] },
    },
    // (q14 aura, fx.md s.18) ELECTRIC on the LIMBS, interrupted: short jagged bolts from each hand to its shoulder (the
    // ball hands), re-cut fast and OFF half the time (a stutter, not a glow), crawling; and his own silhouette left
    // behind in cyan at a high rate when he cuts at speed (segmented afterimages). Idle: a rare tick; sprint / awake: busy.
    family: [
      { type: 'electric', n: [1, awake ? 4 : 2], regen: [0.04, 0.09], segs: 8, jag: 0.42, branches: [0, awake ? 2 : 1], branchLen: 0.3, r: 0.7, anchors: 'limbs', reach: 1, duty: awake ? 0.55 : 0.4, crawl: 16, w: [1, 1], pressure: 0.35, bend: 0.3, cols: [C.white, C.cyan, C.violet], front: 0.6 },
      { type: 'atmospheric', front: 0.2, mist: null, smoke: null, light: { col: C.cyan, r: [0.6, 1.0], k: [0.02, awake ? 0.1 : 0.05] }, ghost: { col: awake ? C.violet : C.main, every: awake ? 0.07 : 0.12, life: 0.16, alpha: awake ? 0.5 : 0.3, minSpeed: awake ? 8 : 11 } },
    ],
    states: { idle: 0.25, walk: 0.4, sprint: 0.95, dribble: 0.75, ability: 0.35, awakened: 0.15 },
    comps: [
      { type: 'emit', def: 'izure.mote', rate: [0.5, awake ? 8 : 4], at: 'feet', clock: 'fast' },
      { type: 'ring', period: 1.0, n: 1, r0: 0.6, r1: [0.9, 1.0], w: 0.02, col: C.cyan, alpha: [0.25, 0.55] },
      ...(awake ? [{ type: 'emit', def: 'izure.yellow', rate: [0.5, 3], at: 'feet', clock: 'fast' }] : []),
    ],
    trail: { style: 'blade', joint: 'body', cols: [C.white, C.cyan, C.main], core: C.core, edge: C.violet, width: awake ? 0.18 : 0.13, life: 0.16, minSpeed: 6, maxSpeed: 16, blend: 'add', k: [0.2, 0.9] },
    motion: {
      accel: { thr: 24, every: 0.1, acts: [{ v: 'izure.ghost', n: 1 }, { v: 'izure.streak', n: 1, dir: 'with' }] },
      tear: { thr: 2.5, minSpeed: 6, every: 0.14, acts: [{ v: 'izure.frag', n: 3, z: 0.3 }] },
    },
    react: { footPlant: [{ v: 'izure.mote', n: 1, z: 0.1 }], hardStop: [{ v: 'izure.flash', scale: 0.7 }] },
    impacts: {
      // Instinct I: one streak, a white-blue floor flash, two afterimages, violet fragments - gone in ~0.2 s
      i1: [{ v: 'izure.flash', scale: 1 }, { v: 'izure.ghost', n: 2 }, { v: 'izure.streak', n: 1, dir: 'with' }, { v: 'izure.frag', n: 5, z: HAND }],
      // Instinct II: each displacement leaves an afterimage, a violet slash and a flash
      i2: [{ v: 'izure.ghostV', n: 1 }, { v: 'izure.flash', scale: 0.7 }, { v: 'izure.slash', n: 3, z: CHEST }, { v: 'izure.chip', n: 3, z: 1 }],
      // Instinct III: stacked afterimages, a bright narrow burst, a violet fracture ring, speed lines
      // (no impact frame here: the request forbids a full-screen flash on the blind)
      i3: [{ v: 'izure.ghost', n: 3 }, { v: 'izure.ghostV', n: 2 }, { v: 'izure.fracture', scale: 1 }, { v: 'izure.flare', n: 1, z: CHEST }, { v: 'izure.slash', n: 6, z: CHEST }],
      blind: [{ v: 'izure.ring', scale: 1 }, { v: 'izure.chip', n: 4, z: HEAD }],
      ready: [{ v: 'izure.field' }, { v: 'izure.yellow', n: 8, z: CHEST }],
      // Fast Step: a long streak, several afterimages, a violet fork, a white-hot endpoint
      fast: [{ v: 'izure.ghost', n: 3 }, { v: 'izure.streak', n: 2, dir: 'with' }, { v: 'izure.slash', n: 4, z: CHEST }],
      fastEnd: [{ v: 'izure.flare', n: 1, z: CHEST }, { v: 'izure.flash', scale: 1 }, { v: 'izure.frag', n: 4, z: 1 }],
      // (no impact frames in this Style: the request forbids full-screen flashing - the hits read through rings and sparks)
      hit: [{ v: 'izure.flare', n: 1, z: CHEST }, { v: 'izure.chip', n: 8, z: CHEST }, { v: 'izure.ring', scale: 0.7 }, { shake: 0.7 }],
      // Last Push: the outline on, a sharp response to each steal attempt, the endings
      lastOn: [{ v: 'izure.ring', scale: 0.9 }, { v: 'izure.mote', n: 4, z: 0.1 }],
      evade: [{ v: 'izure.ghost', n: 2 }, { v: 'izure.flare', n: 1, z: HAND }, { v: 'izure.frag', n: 6, z: HAND }],
      corner: [{ v: 'izure.ghost', n: 1 }, { v: 'izure.flare', n: 1, z: HEAD + 0.6 }],
      wrap: [{ v: 'izure.ghostV', n: 2 }, { v: 'izure.slash', n: 5, z: CHEST }],
      dash: [{ v: 'izure.streak', n: 2, dir: 'with' }, { v: 'izure.ghost', n: 2 }],
      // Fakeout: afterimages along the false legs, the bite (a ring at the defender)
      leg: [{ v: 'izure.ghost', n: 1 }, { v: 'izure.streak', n: 1, dir: 'with' }],
      bite: [{ v: 'izure.ring', scale: 0.8 }, { v: 'izure.chip', n: 4, z: HEAD }],
      shot: [{ v: 'izure.flare', n: 1, z: HEAD + 0.6 }, { v: 'izure.spark', n: 5, z: HEAD }],
      make: [{ v: 'izure.slash', n: 8 }, { v: 'izure.ring', scale: 1 }],
      miss: [{ v: 'izure.chip', n: 3, z: 0.3 }],
      blocked: [{ v: 'izure.chip', n: 6, z: HEAD }],
      // Try Harder: the false afterimage left in front, the cuts, the neon-white release, the three
      tStep: [{ v: 'izure.ghost', n: 2 }, { v: 'izure.flash', scale: 1 }],
      tCut: [{ v: 'izure.ghostV', n: 1 }, { v: 'izure.slash', n: 3, z: CHEST }, { v: 'izure.flash', scale: 0.6 }],
      tRelease: [{ v: 'izure.ring', scale: 1 }, { v: 'izure.flare', n: 1, z: HEAD + 0.6 }, { v: 'izure.spark', n: 8, z: HEAD }, { shake: 0.8 }],
      three: [{ v: 'izure.field' }, { v: 'izure.slash', n: 12 }, { v: 'izure.yellow', n: 8, z: 1 }, { shake: 1 }],
      zone: [{ v: 'izure.ring', scale: 0.8 }],
      awaken: [{ v: 'izure.field' }, { v: 'izure.fracture', scale: 1.2 }, { v: 'izure.yellow', n: 10, z: CHEST }, { shake: 1 }],
    },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const PROF = profile(false), PROFA = profile(true);
  const isMine = (p) => layer.styleOf?.(p)?.id === ID;
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const atOf = (a, p) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir: 0 } : pt(p));
  const anim = anime.anim;
  const pose = (p, name, dur) => { try { anim?.pose?.(p, name, dur); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.white, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.main], rim: C.ink }); };

  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('izure.') && !x.free) || layer.status?.has?.(p, 'izure.lastPush');
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'izure fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'izure:instinct1':
        if (s === 'cut') { play('i1', atOf(e.at, p)); drib(p, 'crossLR', { dur: 0.14 }); sfx('izure.zip', p, { v: 0.7 }); named(p, 'INSTINCT I'); }
        break;
      case 'izure:instinct2':
        if (s === 'seg') { play('i2', atOf(e.at, p)); if (e.n === 0) named(p, 'INSTINCT II'); drib(p, e.n % 2 ? 'crossLR' : 'btwLegs', { dur: 0.12 }); sfx('izure.blink', p, { v: 0.5 + e.n * 0.08 }); }
        break;
      case 'izure:instinct3':
        if (s === 'burst') {
          play('i3', atOf(e.at, p)); drib(p, 'burst', { dur: 0.2 }); sfx('izure.crack', p, { v: 0.9 }); named(p, 'INSTINCT III');
          for (const q of e.victims || []) { play('blind', pt(q), q); pose(q, 'flinch', 0.5); }
        }
        break;
      case 'izure:chain':
        if (s === 'step' && e.meter >= 1) { play('ready', pt(p)); sfx('izure.ready', p, { v: 0.8 }); label(p, 'SPEED DEMON READY', [C.white, C.violet]); }
        break;
      case 'izure:fastStep':
        if (s === 'dash') { play('fast', atOf(e.at, p)); pose(p, 'plantCut', 0.12); sfx('izure.bolt', p, { v: 0.8 }); named(p, 'FAST STEP'); }
        else if (s === 'hit') { play('hit', atOf(e.at, e.victim), e.victim); pose(e.victim, 'flinch', 0.5); sfx('izure.hit', e.victim, { v: 0.8 }); }
        else if (s === 'end') play('fastEnd', pt(p));
        break;
      case 'izure:lastPush':
        if (s === 'on') { play('lastOn', pt(p)); sfx('izure.on', p, { v: 0.6 }); named(p, 'LAST PUSH'); }
        else if (s === 'evade') { play('evade', pt(p)); drib(p, 'spin', { dur: 0.14 }); sfx('izure.blink', p, { v: 0.8 }); if (e.victim) label(e.victim, 'TOO SLOW', [C.white, C.violet]); }
        else if (s === 'corner') { play('corner', pt(p)); sfx('izure.zip', p, { v: 0.6 }); }
        else if (s === 'wrap') { play('wrap', pt(p)); drib(p, 'spin', { dur: 0.3 }); sfx('izure.zip', p, { v: 0.7 }); }
        else if (s === 'dash') { play('dash', pt(p)); sfx('izure.bolt', p, { v: 0.6 }); }
        else if (s === 'release') { play('shot', pt(p)); sfx('izure.flick', p, { v: 0.7 }); }
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('izure.swish', p, { v: 0.8 }); }
        else if (s === 'miss') play('miss', pt(p));
        else if (s === 'blocked') play('blocked', pt(p));
        break;
      case 'izure:fakeout':
        if (s === 'leg') { play('leg', atOf(e.at, p)); if (e.n === 0) named(p, 'FAKEOUT'); sfx('izure.blink', p, { v: 0.4 + e.n * 0.06 }); }
        else if (s === 'bite') { play('bite', atOf(e.at, e.victim), e.victim); pose(e.victim, 'flinch', 0.5); label(e.victim, 'FAKED OUT', [C.white, C.violet]); }
        else if (s === 'shot') { pose(p, 'shootHold', 0.12); }
        else if (s === 'release') { play('shot', pt(p)); sfx('izure.flick', p, { v: 0.8 }); }
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('izure.swish', p, { v: 0.8 }); }
        else if (s === 'miss') play('miss', pt(p));
        else if (s === 'blocked') play('blocked', pt(p));
        break;
      case 'izure:tryHarder':
        if (s === 'step') { play('tStep', atOf(e.at, p)); sfx('izure.zip', p, { v: 0.8 }); named(p, 'TRY HARDER'); if (e.victim) pose(e.victim, 'flinch', 0.8); }
        else if (s === 'cut') { play('tCut', atOf(e.at, p)); drib(p, e.n % 2 ? 'crossLR' : 'btwLegs', { dur: 0.1 }); sfx('izure.blink', p, { v: 0.7 }); }
        else if (s === 'set') pose(p, 'shootHold', 0.12);
        else if (s === 'release') { play('tRelease', pt(p)); sfx('izure.crack', p, { v: 0.9 }); }
        else if (s === 'three') { play('three', atOf(e.at, p), p); sfx('izure.three', p, { v: 0.9 }); label(p, 'TRY HARDER', [C.white, C.spark]); }
        break;
      case 'izure:zone':
        if (s === 'on') { play('zone', pt(p)); sfx('izure.on', p, { v: 0.4 }); }
        break;
      case 'izure:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
