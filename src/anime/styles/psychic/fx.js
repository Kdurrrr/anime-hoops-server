// PSYCHIC presentation (request 11 §24: floating movement and telekinetic attraction - pink-magenta, electric violet,
// pale cyan, white, deep purple; fluid and layered, never Honored One's blue / red / purple forces). Floating motes
// drawn up round him; thin violet filaments and a white-magenta ball core on the Ordinary Shot's lift; a compressing
// ring, a narrow streak and a soft white-violet flash on the Teleport (the real player reappears, actors leave his
// snapshot where he was); matching rings at both ends of the Teleport Pass (no beam left behind); violet rings and
// orbiting fragments round a confused man (the status label says INVERTED); a broad pressure field, ribbons and
// contact flashes on the Blitz; a pink-white streak and a catch flash on the Self Pass; the pull, the rising
// fragments and the crater of True Power. Presentation only: nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C, STATUS } from './config.js';
import { rimOf } from '../../play/shoot.js';

const CHEST = 2.8, HAND = 3.6;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('psychic.mote', 'ember', { colors: [C.main, C.violet, C.white, C.cyan], up: [0.5, 1.4] });
  defineMat('psychic.spark', 'spark', { colors: [C.white, C.main, C.cyan], speed: [3, 8] });
  defineMat('psychic.bolt', 'lightning', { colors: [C.violet, C.main, C.white] });
  defineV('psychic.ring', { kind: 'fring', gaps: 4, colors: [C.main, C.violet, C.deep], core: C.white, life: [0.22, 0.3], size: [0.5, 0.65], sizeCurve: 'easeOutCubic', w: 0.022, spin: [0.6, 1.0], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('psychic.squeeze', { kind: 'shock', colors: [C.violet, C.main], core: C.white, life: [0.12, 0.16], size: [1.2, 1.2], sizeCurve: 'fadeOut', w: 0.03, alpha: 'fadeIn', layer: 'groundAura' });
  defineV('psychic.pulse', { kind: 'shock', colors: [C.main, C.violet, C.deep], core: C.white, life: [0.24, 0.32], size: [1.1, 1.4], sizeCurve: 'easeOut', w: 0.035, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('psychic.wave', { kind: 'shock', colors: [C.violet, C.main, C.cyan], core: C.white, life: [0.4, 0.5], size: [2.4, 3.0], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('psychic.crater', { kind: 'crack', colors: [C.main], dark: C.deep, life: [0.9, 1.2], size: [0.6, 0.8], branches: 5, w: 0.024, alpha: 'hold', layer: 'decal' });
  defineV('psychic.flare', { kind: 'flare', colors: [C.white, C.main], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('psychic.soft', { kind: 'flare', colors: [C.white, C.violet], core: C.white, life: [0.1, 0.14], size: [0.2, 0.28], alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('psychic.frag', { kind: 'shard', colors: [C.violet, C.deep, C.main], edge: C.white, life: [0.35, 0.5], size: [0.02, 0.035], aspect: [0.3, 0.5], speed: [0.5, 1.5], up: [2, 3.5], spin: [2, 5], drag: 1.5, gravity: -0.5, alpha: 'bell', layer: 'air' });
  defineV('psychic.debris', { kind: 'shard', colors: [C.deep, C.ink, C.violet], edge: C.main, life: [0.3, 0.45], size: [0.025, 0.04], aspect: [0.3, 0.5], speed: [2, 5], up: [2, 4], spin: [6, 12], drag: 2, gravity: 4, alpha: 'hold', layer: 'air' });
  defineV('psychic.streak', { kind: 'smear', colors: [C.main, C.violet], life: [0.12, 0.16], size: [0.05, 0.07], len: [1.2, 1.8], stretch: 0.05, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  defineV('psychic.ribbon', { kind: 'smear', colors: [C.violet, C.deep, C.main], life: [0.18, 0.24], size: [0.1, 0.13], len: [1.0, 1.4], stretch: 0.05, alphaMax: 0.55, alpha: 'fadeOut', layer: 'lower' });
  defineV('psychic.filament', { kind: 'arc', colors: [C.main, C.violet, C.cyan], life: [0.3, 0.4], size: [0.5, 0.8], span: 1.6, w: 0.014, spin: [3, 5], alpha: 'bell', layer: 'air' });
  defineV('psychic.orbit', { kind: 'orbit', symbol: 'diamond', orbitR: 0.6, orbit: 2.2, colors: [C.main, C.violet, C.cyan], core: C.white, life: [0.5, 0.7], size: [0.02, 0.03], space: 'local', spawn: { z: [1.2, 3.2] }, alpha: 'bell', blend: 'add', layer: 'bodyAura', rot: [0, 6.28] });
  defineV('psychic.ghost', { kind: 'afterimage', colors: [C.main], life: [0.2, 0.28], alphaMax: 0.45 });
  defineV('psychic.warp', { kind: 'distort', colors: [C.violet], amp: 0.05, orbitR: 0.4, life: [0.3, 0.4], alphaMax: 0.3, alpha: 'bell', layer: 'lower' });
  defineV('psychic.field', { kind: 'shock', colors: [C.deep, C.violet, C.main], core: C.white, life: [0.5, 0.6], size: [2.6, 3.0], sizeCurve: 'easeOut', w: 0.035, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'psychic.awake' : 'psychic', blend: 3, restrain: 1.6, style: 'psychic', palette: C, awakened: awake,
    clocks: { fast: 4, med: 1.0, slow: 0.3, slowDepth: 0.14, expand: 0.03 },
    base: {
      outline: { cols: [C.violet, awake ? C.main : C.deep], thick: [0.2, 0.35], pulse: 0.7, protrude: [1, awake ? 2 : 1], alpha: [0.3, awake ? 0.8 : 0.45], add: true },
      light: { col: awake ? C.main : C.violet, r: [0.6, awake ? 1.4 : 0.8], k: [0.04, awake ? 0.16 : 0.07] },
    },
    // (q14) the aura family: GEOMETRIC as floating rubble - small tumbling four-sided chips of the floor that ride slow
    // tilted orbits at several heights up the body (two rings counter-turning, smooth, no snaps: fluid), with a soft
    // violet light. Idle: two or three chips at the knees; awakened: a whole drifting field. (Honored One's spatial
    // seams and Perfection's triangle crown are other shapes.)
    family: [
      { type: 'geometric', n: awake ? [4, 8] : [2, 4], sides: 4, size: [0.07, awake ? 0.12 : 0.1], r: [0.95, awake ? 1.5 : 1.2], h: awake ? [0.15, 0.85] : [0.15, 0.45], rings: 2, spin: awake ? 0.22 : 0.14, step: 0, selfSpin: 1.6, layout: 'orbit', converge: 0.4, lattice: false, fill: 0.7, cols: [C.white, C.violet, C.deep], front: 0.55 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: awake ? C.main : C.violet, r: [0.6, awake ? 1.2 : 0.8], k: [0.03, awake ? 0.12 : 0.06] } },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.8, dribble: 0.5, ability: 0.4, awakened: 0.25 },
    comps: [
      { type: 'emit', def: 'psychic.mote', rate: [0.4, awake ? 4 : 1.2], at: 'feet', clock: 'slow' },
      { type: 'emit', def: 'psychic.orbit', rate: [0.1, awake ? 1.5 : 0.4], at: 'body', clock: 'slow' },
    ],
    trail: { style: 'ribbon', joint: 'body', cols: [C.violet, C.main, C.deep], core: C.white, edge: C.main, width: 0.1, life: 0.16, minSpeed: 10, maxSpeed: 24, blend: 'add', k: [0.1, 0.6] },
    motion: { accel: { thr: 30, every: 0.16, acts: [{ v: 'psychic.streak', n: 1, dir: 'with' }] } },
    react: { footPlant: [{ v: 'psychic.mote', n: 1, z: 0.1 }] },
    impacts: {
      lift: [{ v: 'psychic.ring', scale: 0.6, z: HAND }, { v: 'psychic.filament', n: 2, z: HAND }, { v: 'psychic.mote', n: 6, z: 0.3 }, { v: 'psychic.frag', n: 4, z: 0.4 }],
      release: [{ v: 'psychic.flare', n: 1, z: HAND + 5 }, { v: 'psychic.ring', scale: 0.8, z: HAND + 5 }, { v: 'psychic.spark', n: 6, z: HAND + 5 }],
      make: [{ v: 'psychic.pulse', scale: 1.0, z: 10 }, { v: 'psychic.spark', n: 8, z: 10 }],
      blocked: [{ v: 'psychic.spark', n: 6, z: HAND }],
      compress: [{ v: 'psychic.squeeze', scale: 1 }, { v: 'psychic.ghost', n: 1 }, { v: 'psychic.bolt', n: 2, z: CHEST }],
      appear: [{ v: 'psychic.soft', n: 1, z: CHEST }, { v: 'psychic.pulse', scale: 0.9 }, { v: 'psychic.spark', n: 7, z: CHEST }, { v: 'psychic.bolt', n: 2, z: CHEST }],
      streak: [{ v: 'psychic.streak', n: 2, dir: 'with' }],
      gather: [{ v: 'psychic.ring', scale: 0.5, z: HAND }, { v: 'psychic.ring', scale: 0.35, z: HAND }, { v: 'psychic.mote', n: 5, z: HAND }],
      arrive: [{ v: 'psychic.ring', scale: 0.5, z: HAND }, { v: 'psychic.flare', n: 1, z: HAND }, { v: 'psychic.spark', n: 5, z: HAND }],
      cast: [{ v: 'psychic.filament', n: 1, z: HAND }, { v: 'psychic.mote', n: 3, z: HAND }],
      confuse: [{ v: 'psychic.ring', scale: 0.7, z: 0.2 }, { v: 'psychic.orbit', n: 4 }, { v: 'psychic.warp', n: 1 }],
      confTick: [{ v: 'psychic.ring', scale: 0.55, z: 0.15 }, { v: 'psychic.orbit', n: 2 }],
      refused: [{ v: 'psychic.spark', n: 4, z: CHEST }],
      slide: [{ v: 'psychic.wave', scale: 0.7 }, { v: 'psychic.ribbon', n: 3, dir: 'with' }, { v: 'psychic.debris', n: 4, z: 0.3 }, { v: 'psychic.warp', n: 1 }],
      knock: [{ v: 'psychic.flare', n: 1, z: CHEST }, { v: 'psychic.spark', n: 6, z: CHEST }, { v: 'psychic.frag', n: 4, z: 1 }, { shake: 0.4 }],
      fly: [{ v: 'psychic.ribbon', n: 3, dir: 'with' }, { v: 'psychic.frag', n: 6, z: 1 }, { v: 'psychic.ghost', n: 1 }],
      slam: [{ v: 'psychic.crater', scale: 1.2 }, { v: 'psychic.wave', scale: 1.2 }, { v: 'psychic.debris', n: 10, z: 0.5 }, { v: 'psychic.spark', n: 10, z: 8 }, { shake: 0.9 }],
      toss: [{ v: 'psychic.streak', n: 2, dir: 'with' }, { v: 'psychic.spark', n: 4, z: HAND }],
      tele: [{ v: 'psychic.squeeze', scale: 0.8 }, { v: 'psychic.soft', n: 1, z: CHEST }, { v: 'psychic.pulse', scale: 0.7 }],
      catch: [{ v: 'psychic.flare', n: 1, z: HAND }, { v: 'psychic.ring', scale: 0.5, z: HAND }, { v: 'psychic.filament', n: 1, z: HAND }],
      raise: [{ v: 'psychic.filament', n: 2, z: HAND + 0.6 }, { v: 'psychic.ring', scale: 0.7 }, { v: 'psychic.mote', n: 6, z: 0.4 }],
      pull: [{ v: 'psychic.wave', scale: 0.8 }, { v: 'psychic.warp', n: 1 }, { v: 'psychic.ribbon', n: 2, dir: 'with' }],
      take: [{ v: 'psychic.flare', n: 1, z: HAND }, { v: 'psychic.pulse', scale: 1.0 }, { v: 'psychic.frag', n: 8, z: 0.6 }],
      zone: [{ v: 'psychic.ring', scale: 0.9 }, { v: 'psychic.mote', n: 8, z: 0.4 }],
      awaken: [{ v: 'psychic.field' }, { v: 'psychic.wave', scale: 1.5 }, { v: 'psychic.frag', n: 14, z: 0.4 }, { shake: 0.7 }],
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
  const label = (p, text, pal = [C.white, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.main], rim: C.deep }); };
  const toast = (p, text) => { if (p === anime.player) fx.toast?.(text); };

  const recs = new Map(), confT = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (layer.styleOf?.(p)?.id !== ID) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('psychic.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
    // a confused man: small violet rings and orbiting fragments every ~0.6 s while it lasts
    const now = layer.now?.() ?? 0;
    for (const q of anime.world.athletes) {
      if (!(q.anime?.statuses || []).some((s) => s.id === STATUS.confused)) { confT.delete(q); continue; }
      if (now - (confT.get(q) ?? -1) < 0.6 || !vis(q)) continue;
      confT.set(q, now);
      try { v3.play?.(PROF.impacts.confTick, pt(q), q); } catch { /* (v3 without play) */ }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'psychic fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'psychic:shot':
        if (s === 'lift') { play('lift', pt(p)); named(p, 'ORDINARY SHOT'); pose(p, 'calmShot', 0.7); sfx('psychic.lift', p, { v: 0.9 }); }
        else if (s === 'release') { play('release', pt(p)); sfx('psychic.release', p, { v: 0.9 }); }
        else if (s === 'make') play('make', rimAt(p), null);
        else if (s === 'blocked' || s === 'lost') play('blocked', pt(p));
        break;
      case 'psychic:tele':
        if (s === 'compress') { play('compress', pt(p)); named(p, 'TELEPORT'); sfx('psychic.blinkIn', p, { v: 0.9 }); }
        else if (s === 'appear') { play('streak', atOf(e.from, p, dirOf(e.dir))); play('appear', pt(p)); sfx('psychic.blinkOut', p, { v: 0.9 }); }
        break;
      case 'psychic:pass':
        if (s === 'gather') { play('gather', pt(p)); named(p, 'TELEPORT PASS'); pose(p, 'point', 0.35); sfx('psychic.pass', p, { v: 0.7 }); }
        else if (s === 'arrive') { play('gather', atOf(e.from, p)); play('arrive', pt(e.mate), e.mate); sfx('psychic.pass', e.mate, { v: 0.9 }); }
        else if (s === 'none' || s === 'refused') toast(p, 'NO TEAMMATE');
        break;
      case 'psychic:conf':
        if (s === 'cast') { play('cast', pt(p)); named(p, 'CONFUSION'); pose(p, 'point', 0.3); }
        else if (s === 'hit') { play('confuse', pt(e.victim), e.victim); label(e.victim, 'INVERTED', [C.white, C.violet]); sfx('psychic.wobble', e.victim, { v: 1 }); if (e.victim === anime.player) toast(e.victim, 'INVERTED ENEMY MOVEMENT'); }
        else if (s === 'refused' || s === 'miss') play('refused', pt(e.victim) || pt(p), e.victim || p);
        break;
      case 'psychic:blitz':
        if (s === 'go') { play('slide', pt(p)); named(p, 'PSYCHIC BLITZ'); pose(p, 'shoulderCharge', 0.5); sfx('psychic.whoosh', p, { v: 1 }); }
        else if (s === 'knock') { play('knock', pt(e.victim), e.victim); sfx('psychic.thump', e.victim, { v: 0.9 }); }
        else if (s === 'grab') { play('take', pt(p)); label(p, 'GOT IT', [C.white, C.main]); }
        else if (s === 'fly') { play('fly', atOf(e.at, p, dirOf(e.dir))); sfx('psychic.whoosh', p, { v: 0.9 }); }
        else if (s === 'make' || s === 'release') play('slam', rimAt(p), null);
        else if (s === 'refused') play('refused', pt(e.victim), e.victim);
        break;
      case 'psychic:self':
        if (s === 'toss') { play('toss', atOf(e.at, p, dirOf(e.dir))); named(p, 'SELF PASS'); pose(p, 'gatherBall', 0.25); sfx('psychic.zip', p, { v: 1 }); }
        else if (s === 'tele') { play('streak', atOf(e.from, p)); play('tele', pt(p)); sfx('psychic.blinkOut', p, { v: 0.8 }); }
        else if (s === 'catch') { play('catch', pt(p)); sfx('psychic.pass', p, { v: 0.7 }); }
        break;
      case 'psychic:true':
        if (s === 'raise') { play('raise', pt(p)); named(p, 'TRUE POWER'); pose(p, 'handsUpWide', 0.9); sfx('psychic.pull', p, { v: 1 }); }
        else if (s === 'pull') { play('pull', pt(e.victim), e.victim); label(e.victim, 'PULLED', [C.white, C.violet]); }
        else if (s === 'take') { play('take', pt(p)); sfx('psychic.thump', p, { v: 1 }); }
        else if (s === 'fly') { play('fly', atOf(e.at, p, dirOf(e.dir))); sfx('psychic.whoosh', p, { v: 1 }); }
        else if (s === 'launch' && e.ok) { play('slam', rimAt(p), null); sfx('psychic.slam', p, { v: 1 }); }
        else if (s === 'score') { play('make', atOf(e.at, p), null); label(p, `+${e.pts ?? 3}`, [C.white, C.main]); }
        break;
      case 'psychic:zone':
        if (s === 'on') play('zone', pt(p));
        break;
      case 'psychic:awaken':
        if (s === 'start') { if (e.from) play('streak', atOf(e.from, p)); play('awaken', pt(p)); sfx('psychic.limiter', p, { v: 1 }); }
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
