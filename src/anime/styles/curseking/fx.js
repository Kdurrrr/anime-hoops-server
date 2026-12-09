// CURSE KING presentation (request 11 §23). Cutting, never fire or beams:
//   a slash   one thin straight red line with a pale-white edge, drawn in a single frame and gone within ~0.2 s, a few
//             short crimson streaks off it; several crossing lines for a multi-cut
//   a teleport his own snapshot left behind (the real player, tinted dark red), then a thin line to where he appears
//   the shrine the view darkens (the sim's visibility record), thin red lines cross the floor, dark burgundy dust
//   the kneel a short burgundy ring pressed into the floor under the blocked man
// No creatures, mouths, eyes, hands or symbols are drawn. Presentation only: nothing here is read by the sim, the AI
// or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';
import { rimOf } from '../../play/shoot.js';

const CHEST = 2.8, HAND = 3.6;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineV('curseking.cut', { kind: 'smear', colors: [C.pale, C.main, C.crimson], life: [0.12, 0.18], size: [0.02, 0.03], len: [1.8, 2.6], stretch: 0.08, alphaMax: 0.9, alpha: 'spikeFade', layer: 'air' });
  defineV('curseking.cutLong', { kind: 'smear', colors: [C.pale, C.main, C.burgundy], life: [0.16, 0.22], size: [0.025, 0.035], len: [3.2, 4.2], stretch: 0.1, alphaMax: 0.9, alpha: 'spikeFade', layer: 'air' });
  defineV('curseking.streak', { kind: 'streak', colors: [C.pale, C.ember, C.main], life: [0.1, 0.16], size: [0.015, 0.025], len: [0.5, 0.9], dir: 'radial', speed: [5, 9], alpha: 'fadeOut', layer: 'air' });
  defineV('curseking.flash', { kind: 'flare', colors: [C.pale, C.main], core: '#ffffff', life: [0.04, 0.07], size: [0.1, 0.14], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('curseking.ghost', { kind: 'afterimage', colors: [C.crimson], life: [0.2, 0.26], alphaMax: 0.45 });
  defineV('curseking.ring', { kind: 'fring', gaps: 5, colors: [C.main, C.burgundy], core: C.pale, life: [0.25, 0.35], size: [0.6, 0.8], sizeCurve: 'easeOut', w: 0.014, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('curseking.kneel', { kind: 'shock', sides: 6, colors: [C.burgundy, C.crimson], core: C.main, life: [0.35, 0.45], size: [0.7, 0.9], sizeCurve: 'easeIn', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('curseking.wave', { kind: 'shock', sides: 9, colors: [C.main, C.crimson, C.black], core: C.pale, life: [0.3, 0.4], size: [1.6, 2.2], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('curseking.crack', { kind: 'crack', colors: [C.main], dark: C.black, life: [0.9, 1.2], size: [0.6, 0.8], branches: 5, w: 0.02, alpha: 'hold', layer: 'decal' });
  defineV('curseking.frag', { kind: 'shard', colors: [C.crimson, C.burgundy, C.black], edge: C.pale, life: [0.3, 0.45], size: [0.02, 0.035], aspect: [0.25, 0.4], dir: 'radial', speed: [3, 6], up: [1, 2.5], spin: [6, 12], drag: 2, gravity: 4, alpha: 'hold', layer: 'air' });
  defineV('curseking.line', { kind: 'streak', colors: [C.main, C.crimson], life: [0.16, 0.24], size: [0.02, 0.03], len: [1.0, 1.6], dir: 'dir', speed: [1, 2], alpha: 'fadeOut', layer: 'lower' });
  defineMat('curseking.dust', 'dust', { colors: ['#3A0712', '#1c0a0c'] });
}

function profile(awake = false) {
  return {
    id: awake ? 'curseking.awake' : 'curseking', blend: 3, restrain: 1.8, style: 'curseking', palette: C, awakened: awake,
    clocks: { fast: 3, med: 0.9, slow: 0.3, slowDepth: 0.12, expand: 0.03 },
    base: {
      outline: { cols: [C.main, awake ? C.crimson : C.burgundy], thick: [0.2, 0.3], pulse: 0.5, protrude: [1, awake ? 2 : 1], alpha: [0.3, awake ? 0.7 : 0.4], add: false },
      tongues: [],
      light: { col: C.main, r: [0.5, awake ? 1.1 : 0.7], k: [0.03, awake ? 0.12 : 0.06] },
    },
    // (q14) aura family GEOMETRIC: blades - thin pale-edged triangles on rings round him that turn in hard snaps (an
    // abrupt cut, a still beat, the next cut), closing in on the strong moments; under it the domain's black-red air.
    family: [
      { type: 'geometric', n: awake ? [3, 5] : [2, 3], sides: 3, size: awake ? [0.42, 0.62] : [0.36, 0.46], r: [1.35, 1.7], h: [0.3, 0.8], rings: awake ? 2 : 1, spin: awake ? 0.55 : 0.3, step: 6, selfSpin: 0, layout: 'orbit', converge: 0.45, lattice: false, fill: 0.75, cols: [C.pale, C.main, C.crimson], front: 0.7 },
      { type: 'atmospheric', front: 0.2, mist: { n: awake ? [3, 7] : [1, 3], r: [0.9, 1.4], spread: 1.1, col: C.burgundy, density: awake ? [0.3, 0.55] : [0.15, 0.3], drift: 0.3, life: [1.2, 2], h: 0.15 }, smoke: null, light: { col: C.main, r: [0.6, 1.0], k: awake ? [0.04, 0.12] : [0.02, 0.05] }, ghost: null },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.6, awakened: 0.22, ability: 0.3 },
    comps: awake ? [{ type: 'emit', def: 'curseking.dust', rate: [0.2, 1.0], at: 'feet', clock: 'slow' }] : [],
    trail: { style: 'segments', joint: 'body', cols: [C.pale, C.main, C.burgundy], core: C.pale, edge: C.main, width: 0.06, life: 0.12, minSpeed: 12, maxSpeed: 28, blend: 'normal', k: [0.1, 0.5] },
    motion: { accel: { thr: 30, every: 0.2, acts: [{ v: 'curseking.line', n: 1, dir: 'with' }] } },
    react: { footPlant: [] },
    impacts: {
      cut: [{ v: 'curseking.cut', n: 1, dir: 'with' }, { v: 'curseking.flash', n: 1, z: CHEST }, { v: 'curseking.streak', n: 4, z: CHEST }],
      cross: [{ v: 'curseking.cut', n: 2, dir: 'with' }, { v: 'curseking.cutLong', n: 1, dir: 'with', spread: 1.6 }, { v: 'curseking.flash', n: 1, z: CHEST }, { v: 'curseking.streak', n: 6, z: CHEST }, { v: 'curseking.frag', n: 4, z: 1.5 }],
      vanish: [{ v: 'curseking.ghost', n: 1 }, { v: 'curseking.line', n: 2, dir: 'with' }],
      appear: [{ v: 'curseking.ring', scale: 0.6 }, { v: 'curseking.flash', n: 1, z: CHEST }],
      pull: [{ v: 'curseking.cutLong', n: 1, dir: 'with' }, { v: 'curseking.streak', n: 3, z: HAND }],
      leg: [{ v: 'curseking.line', n: 3, dir: 'with' }, { v: 'curseking.ghost', n: 1 }],
      shot: [{ v: 'curseking.flash', n: 1, z: HAND + 4 }, { v: 'curseking.streak', n: 3, z: HAND + 4 }],
      make: [{ v: 'curseking.ring', scale: 0.9, z: 10 }, { v: 'curseking.cut', n: 1, z: 10 }],
      throwAll: [{ v: 'curseking.wave', scale: 1.4 }, { v: 'curseking.cutLong', n: 3, dir: 'with', spread: 1.6 }, { v: 'curseking.frag', n: 10, z: 1 }, { shake: 0.6 }],
      thrown: [{ v: 'curseking.cut', n: 1, dir: 'with', spread: 1.6 }, { v: 'curseking.frag', n: 4, z: 1 }],
      cleave: [{ v: 'curseking.cutLong', n: 2, dir: 'with' }, { v: 'curseking.wave', scale: 1.0 }, { v: 'curseking.frag', n: 8, z: 1 }, { v: 'curseking.crack', scale: 0.8 }, { shake: 0.5 }],
      shrine: [{ v: 'curseking.wave', scale: 1.8 }, { v: 'curseking.crack', scale: 1.2 }, { v: 'curseking.dust', n: 10, z: 0.1 }, { v: 'curseking.cutLong', n: 4, dir: 'with', spread: 1.6 }],
      slam: [{ v: 'curseking.crack', scale: 1.3 }, { v: 'curseking.wave', scale: 1.4 }, { v: 'curseking.flash', n: 1, z: 9 }, { v: 'curseking.frag', n: 12, z: 0.5 }, { v: 'curseking.dust', n: 8, z: 0.1 }, { shake: 1.0 }],
      kneel: [{ v: 'curseking.kneel', scale: 1 }, { v: 'curseking.crack', scale: 0.5 }],
      zone: [{ v: 'curseking.ring', scale: 1.2 }, { v: 'curseking.wave', scale: 0.8 }],
      awaken: [{ v: 'curseking.wave', scale: 1.8 }, { v: 'curseking.cutLong', n: 4, dir: 'with', spread: 1.6 }, { v: 'curseking.frag', n: 10, z: 0.4 }, { shake: 0.6 }],
    },
  };
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v3 = fx?.v3;
  if (!fx || !layer) return null;
  if (v3) defineAll();
  const PROF = profile(false), PROFA = profile(true);
  const vis = (p) => !p || (layer.visibility?.view?.(p) ?? 1) > 0.05;
  const sfx = (name, p, o = {}) => { if (!vis(p)) return; try { fx.sfx?.(name, p?.pos?.x ?? p?.x ?? null, p?.pos?.y ?? p?.y ?? null, o); } catch { /* (no audio) */ } };
  const pt = (p, z = 0) => (p?.pos ? { x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 } : p && typeof p.x === 'number' ? { x: p.x, y: p.y, z: (p.z || 0) + z, dir: 0 } : null);
  const atOf = (a, p, dir = null) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir: dir != null ? dir : a.dir || 0 } : pt(p));
  const dirOf = (u) => (u ? Math.atan2(u.y, u.x) : null);
  const rimAt = (p) => { const h = p?.pos ? anime.layer?.engine?.attackHoop?.(p) : null, c = h ? rimOf(h) : null; return c ? { x: c.x, y: c.y, z: 10, dir: 0 } : pt(p); };
  const anim = anime.anim;
  const pose = (p, name, dur, o) => { try { anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.pale, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text, pal = ['#ffffff', C.main]) => { if (p === anime.player) fx.moveName?.(text, { pal, rim: C.black }); };
  const toast = (p, text) => { if (p === anime.player) fx.toast?.(text); };

  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (layer.styleOf?.(p)?.id !== ID) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('curseking.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'curseking fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    const travel = (from, to) => { if (from && to) { play('vanish', atOf(from, p, Math.atan2(to.y - from.y, to.x - from.x))); play('appear', atOf(to, p)); } };
    switch (e.type) {
      case 'curseking:stun':
        if (s === 'hit') { play('cut', pt(e.victim, 0), e.victim); label(e.victim, e.tag === 'dism' ? 'DISMANTLED' : 'CUT'); }
        break;
      case 'curseking:reb':
        if (s === 'reach') { named(p, 'REBOUND'); pose(p, 'reachSteal', 0.4); sfx('curseking.slash', p, { v: 0.5 }); }
        else if (s === 'pull') play('pull', atOf(e.at, p));
        else if (s === 'caught') play('appear', pt(p));
        break;
      case 'curseking:slash':
        if (s === 'drive') { play('leg', atOf(e.at, p, dirOf(e.dir))); named(p, 'SLASH LAYUP'); sfx('curseking.slash', p, { v: 0.8 }); }
        break;
      case 'curseking:wslash':
        if (s === 'go') { named(p, 'WORLD RED SLASH'); sfx('curseking.slash', p, { v: 0.7 }); }
        else if (s === 'cut') { travel(e.from, e.at); play('cross', pt(e.victim), e.victim); sfx('curseking.cut', p, { v: 0.9 }); }
        else if (s === 'back') travel(e.from, e.at);
        break;
      case 'curseking:dism':
        if (s === 'appear') { travel(e.from, e.at); named(p, 'DISMANTLE'); pose(p, 'handsUpWide', 0.3); }
        else if (s === 'cut') { play('cross', pt(e.victim, 1), e.victim); sfx('curseking.cut', p, { v: 1 }); }
        else if (s === 'miss') toast(p, 'MISSED');
        break;
      case 'curseking:rld':
        if (s === 'go') { named(p, 'RED LINE DRIBBLE'); pose(p, 'crossover', 0.3); }
        else if (s === 'leg') { play('leg', atOf(e.at, p, dirOf(e.dir))); sfx('curseking.step', p, { v: 0.7 }); }
        else if (s === 'end' && e.shot) label(p, 'RED LINE SHOT');
        break;
      case 'curseking:rls':
        if (s === 'back') { travel(e.from, e.at); named(p, 'RED LINE SHOT'); pose(p, 'shootHold', 0.4); }
        else if (s === 'release') { play('shot', pt(p)); sfx('curseking.slash', p, { v: 0.6 }); }
        else if (s === 'make') play('make', rimAt(p), null);
        break;
      case 'curseking:king':
        if (s === 'cast') { named(p, 'THE KING OF CURSES'); pose(p, 'handsUpWide', 0.5); }
        else if (s === 'on') { play('throwAll', pt(p)); sfx('curseking.shrine', p, { v: 0.8 }); }
        else if (s === 'throw') play('thrown', pt(e.victim), e.victim);
        break;
      case 'curseking:cleave':
        if (s === 'dribble') { named(p, 'CLEAVE THROW'); pose(p, 'lowStance', 0.8); sfx('curseking.step', p, { v: 0.8 }); }
        else if (s === 'release') { play('cleave', pt(p)); sfx('curseking.cleave', p, { v: 1 }); }
        else if (s === 'score') { play('make', rimAt(p), null); label(p, `+${e.pts ?? 2}`); }
        break;
      case 'curseking:mdunk':
        if (s === 'shrine') { play('shrine', pt(p)); named(p, 'MALEVOLENT DUNK'); pose(p, 'handsUpWide', 0.5); sfx('curseking.shrine', p, { v: 1 }); }
        else if (s === 'behind') travel(e.from, e.at);
        else if (s === 'throw') { play('cross', pt(e.victim), e.victim); sfx('curseking.cut', p, { v: 1 }); }
        else if (s === 'launch' && e.ok) { play('slam', rimAt(p), null); sfx('curseking.slam', p, { v: 1 }); }
        else if (s === 'score') label(p, `+${e.pts ?? 3}`);
        break;
      case 'curseking:zone':
        if (s === 'on') play('zone', pt(p));
        else if (s === 'kneel') { play('kneel', pt(e.victim), e.victim); label(e.victim, 'KNEEL'); if (p === anime.player || e.victim === anime.player) fx.toast?.(e.line); sfx('curseking.kneel', e.victim, { v: 0.9 }); }
        break;
      case 'curseking:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
