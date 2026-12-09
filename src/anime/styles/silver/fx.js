// SILVER presentation (request 11 §17; the rework's observed look: toxic green streaks and dark smoke over a charcoal and
// silver-white body, the request's deep violet kept as the outer ribbon). Heavy and physical, never a screen flash: big
// silver-violet ground pulses and raised debris at every take-off, white-hot angular contacts, a wide pressure fan on
// the swat, a long green-white streak with a violet edge behind a swatted ball until it is free, green motion smears
// on the dashes, dark dust behind him, a crater (cracks, fragments, two pressure waves) on the slams. Presentation only:
// nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C, STATUS } from './config.js';

const CHEST = 2.8, HAND = 2.2;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('silver.dust', 'dust', { colors: [C.ink, C.dark, C.steel] });
  defineMat('silver.smoke', 'dust', { colors: [C.ink, C.dark, C.deep], size: [0.08, 0.16], alphaMax: 0.45, life: [0.4, 0.7] });
  defineMat('silver.chip', 'spark', { colors: [C.core, C.silver, C.main], speed: [3, 7] });
  defineMat('silver.mote', 'ember', { colors: [C.main, C.deep, C.violetHi], up: [0.5, 1.4] });
  defineV('silver.ring', { kind: 'fring', gaps: 6, colors: [C.silver, C.main, C.violet], core: C.core, life: [0.2, 0.28], size: [0.6, 0.8], sizeCurve: 'easeOutCubic', w: 0.03, spin: [0.3, 0.6], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('silver.pulse', { kind: 'shock', colors: [C.silver, C.violetHi, C.violet], core: C.core, life: [0.26, 0.34], size: [1.4, 1.7], sizeCurve: 'easeOut', w: 0.045, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('silver.wave', { kind: 'shock', colors: [C.main, C.deep, C.violet], core: C.silver, life: [0.34, 0.44], size: [2.2, 2.6], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('silver.crack', { kind: 'crack', colors: [C.dark], dark: C.ink, life: [0.9, 1.2], size: [0.6, 0.85], branches: 4, w: 0.022, alpha: 'hold', layer: 'decal' });
  defineV('silver.crackS', { kind: 'crack', colors: [C.dark], dark: C.ink, life: [0.6, 0.8], size: [0.35, 0.5], branches: 2, w: 0.016, alpha: 'hold', layer: 'decal' });
  defineV('silver.flare', { kind: 'flare', colors: [C.core, C.silver], core: '#ffffff', life: [0.05, 0.08], size: [0.18, 0.26], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('silver.shard', { kind: 'shard', colors: [C.silver, C.steel, C.main], edge: C.core, life: [0.2, 0.32], size: [0.025, 0.04], aspect: [0.3, 0.5], speed: [3, 6], up: [1, 2.2], spin: [6, 12], drag: 2.5, gravity: 6, alpha: 'hold', layer: 'air' });
  defineV('silver.debris', { kind: 'shard', colors: [C.dark, C.steel, C.ink], edge: C.silver, life: [0.4, 0.6], size: [0.04, 0.07], aspect: [0.4, 0.7], speed: [2, 5], up: [2, 4], spin: [4, 9], drag: 1.6, gravity: 9, alpha: 'hold', layer: 'air' });
  defineV('silver.streak', { kind: 'smear', colors: [C.core, C.main, C.deep], life: [0.12, 0.18], size: [0.12, 0.16], len: [0.9, 1.4], stretch: 0.05, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  defineV('silver.edge', { kind: 'smear', colors: [C.violetHi, C.violet], life: [0.16, 0.22], size: [0.16, 0.2], len: [1.0, 1.5], stretch: 0.05, alphaMax: 0.45, alpha: 'fadeOut', layer: 'lower' });
  defineV('silver.fan', { kind: 'arc', colors: [C.core, C.silver, C.main], life: [0.16, 0.22], size: [1.2, 1.5], span: 2.0, w: 0.03, spin: [5, 7], alpha: 'bell', layer: 'air' });
  defineV('silver.ghost', { kind: 'afterimage', colors: [C.main], life: [0.18, 0.26], alphaMax: 0.45 });
  defineV('silver.field', { kind: 'shock', colors: [C.main, C.violet, C.dark], core: C.silver, life: [0.45, 0.55], size: [2.4, 2.8], sizeCurve: 'easeOut', w: 0.035, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'silver.awake' : 'silver', blend: 3, restrain: 1.4, style: 'silver', palette: C, awakened: awake,
    clocks: { fast: 6, med: 1.3, slow: 0.3, slowDepth: 0.14, expand: 0.03 },
    base: {
      outline: { cols: [C.ink, awake ? C.main : C.steel], thick: [0.25, 0.4], pulse: 1.4, protrude: [1, awake ? 3 : 1], alpha: [0.4, awake ? 0.9 : 0.6], add: false },
      tongues: [],                               // (q14: the flame family below carries his fire)
      bendGain: 1.4,                             // (q14: the fire leans hard against his run)
      light: { col: awake ? C.main : C.violetHi, r: [0.6, awake ? 1.6 : 1.0], k: [0.04, awake ? 0.2 : 0.1] },
    },
    // (q14 aura, fx.md s.18) FLAME + ground ELECTRIC: low, heavy green fire rooted round his feet that leans hard
    // against his run (bendGain), licking and tearing; thin green cracks crawl along the floor round him when awake
    family: [
      { type: 'flame', n: [3, awake ? 9 : 5], h: [0.02, 0.45], r: 0.6, len: [0.5, awake ? 1.9 : 1.0], w: [2, awake ? 4 : 3], rise: 0.8, turb: 0.45, turbFreq: 2.4, lick: 0.7, rate: [1.4, 2.2], bend: 1.4, taper: 0.7, jag: 0.5, dissipate: 0.45, embers: awake ? 0.6 : 0.2, cols: [C.core, C.main, C.deep, C.ink], front: 0.45 },
      ...(awake ? [{ type: 'electric', n: [1, 2], regen: [0.1, 0.2], segs: 6, jag: 0.3, branches: [0, 1], branchLen: 0.3, r: 1.1, anchors: 'ground', reach: 1.4, duty: 0.5, w: [1, 1], cols: [C.core, C.main, C.deep], front: 0 }] : []),
    ],
    states: { idle: 0.3, walk: 0.5, sprint: 0.95, dribble: 0.65 },
    comps: [
      { type: 'emit', def: 'silver.mote', rate: [0.2, awake ? 5 : 1.5], at: 'feet', clock: 'med' },
      { type: 'ring', period: 1.4, n: 1, r0: 0.65, r1: [0.9, 1.0], w: 0.025, col: awake ? C.main : C.violet, alpha: [0.2, 0.5] },
    ],
    trail: { style: 'blade', joint: 'body', cols: [C.core, C.main, C.deep], core: C.core, edge: C.violet, width: 0.12, life: 0.16, minSpeed: 10, maxSpeed: 24, blend: 'normal', k: [0.1, 0.7] },
    motion: {
      accel: { thr: 28, every: 0.12, acts: [{ v: 'silver.streak', n: 1, dir: 'with' }] },
      tear: { thr: 2.8, minSpeed: 8, every: 0.16, acts: [{ v: 'silver.dust', n: 2, z: 0.1 }] },
    },
    react: { footPlant: [{ v: 'silver.dust', n: 1, z: 0.1 }], hardStop: [{ v: 'silver.dust', n: 3, z: 0.1 }] },
    impacts: {
      // the jumps: a silver-violet ground pulse, raised debris, a small crack; the land a short ring and dark dust
      load: [{ v: 'silver.dust', n: 3, z: 0.1 }, { v: 'silver.ring', scale: 0.6 }],
      launch: [{ v: 'silver.pulse', scale: 1.1 }, { v: 'silver.crackS', scale: 0.8 }, { v: 'silver.debris', n: 6, z: 0.2 }, { v: 'silver.streak', n: 2, dir: 'up' }, { v: 'silver.dust', n: 5, z: 0.1 }, { shake: 0.6 }],
      land: [{ v: 'silver.ring', scale: 0.9 }, { v: 'silver.dust', n: 5, z: 0.1 }, { shake: 0.4 }],
      // the swat: a white-hot angular contact, a wide pressure fan, fragments
      swat: [{ v: 'silver.flare', n: 1 }, { v: 'silver.fan', n: 1 }, { v: 'silver.shard', n: 8 }, { v: 'silver.chip', n: 10 }, { shake: 0.8 }],
      free: [{ v: 'silver.ring', scale: 0.7 }, { v: 'silver.chip', n: 4, z: 0.4 }],
      // Juggernaut: a heavy smear, dark dust behind, foot sparks, a short landing ring
      jugGo: [{ v: 'silver.streak', n: 2, dir: 'with' }, { v: 'silver.edge', n: 1, dir: 'with' }, { v: 'silver.smoke', n: 4, z: 0.1 }, { v: 'silver.chip', n: 4, z: 0.1 }],
      jugHop: [{ v: 'silver.chip', n: 4, z: 0.1 }, { v: 'silver.dust', n: 3, z: 0.1 }],
      jugLand: [{ v: 'silver.ring', scale: 0.8 }, { v: 'silver.dust', n: 4, z: 0.1 }],
      // Silver Push: pressure shadow, violet at the shoulders, a contact flash, a short shockwave
      grip: [{ v: 'silver.smoke', n: 5, z: 0.3 }, { v: 'silver.mote', n: 4, z: CHEST }],
      pin: [{ v: 'silver.flare', n: 1, z: CHEST }, { v: 'silver.ring', scale: 0.8 }, { v: 'silver.chip', n: 6, z: CHEST }, { shake: 0.4 }],
      push: [{ v: 'silver.fan', n: 1, z: CHEST }, { v: 'silver.pulse', scale: 0.7 }, { v: 'silver.shard', n: 5, z: CHEST }, { shake: 0.5 }],
      back: [{ v: 'silver.smoke', n: 4, z: 0.2 }, { v: 'silver.edge', n: 1, dir: 'with' }],
      release: [{ v: 'silver.chip', n: 4, z: HAND + 1 }],
      burst: [{ v: 'silver.streak', n: 3, dir: 'with' }, { v: 'silver.edge', n: 1, dir: 'with' }, { v: 'silver.ghost', n: 2 }, { v: 'silver.smoke', n: 3, z: 0.1 }],
      aside: [{ v: 'silver.flare', n: 1, z: CHEST }, { v: 'silver.shard', n: 5, z: CHEST }, { v: 'silver.fan', n: 1, z: CHEST }, { shake: 0.5 }],
      // Dirty Shove: a short dark pressure move, a contact flash, angular fragments
      wind: [{ v: 'silver.smoke', n: 3, z: 0.5 }],
      shove: [{ v: 'silver.flare', n: 1, z: CHEST }, { v: 'silver.shard', n: 7, z: CHEST }, { v: 'silver.ring', scale: 0.6 }, { shake: 0.5 }],
      dribbled: [{ v: 'silver.dust', n: 2, z: 0.1 }],
      // Titan Smash / the Posterizer: the crater - a big crack, debris, dense dust, two pressure waves, a silver-white
      // core and violet residue (the shared dunk impact adds its own)
      gather: [{ v: 'silver.smoke', n: 4, z: 0.1 }, { v: 'silver.ring', scale: 0.7 }],
      drive: [{ v: 'silver.streak', n: 2, dir: 'with' }, { v: 'silver.dust', n: 4, z: 0.1 }],
      crater: [{ v: 'silver.crack', scale: 1.3 }, { v: 'silver.crackS', scale: 1.0 }, { v: 'silver.pulse', scale: 1.4 }, { v: 'silver.wave', scale: 1.1 }, { v: 'silver.debris', n: 12, z: 0.3 }, { v: 'silver.shard', n: 10, z: 1 }, { v: 'silver.dust', n: 12, z: 0.1 }, { v: 'silver.mote', n: 8, z: 0.5 }, { shake: 1.0 }],
      stun: [{ v: 'silver.ring', scale: 0.6 }],
      // Earthshake: heavy compression, an upward streak, a catch burst, a big landing wave
      charge: [{ v: 'silver.smoke', n: 6, z: 0.1 }, { v: 'silver.crackS', scale: 0.9 }, { v: 'silver.mote', n: 6, z: 0.4 }],
      catch: [{ v: 'silver.flare', n: 1 }, { v: 'silver.ring', scale: 1 }, { v: 'silver.chip', n: 10 }],
      quake: [{ v: 'silver.wave', scale: 1.2 }, { v: 'silver.crack', scale: 1.0 }, { v: 'silver.debris', n: 8, z: 0.2 }, { v: 'silver.dust', n: 8, z: 0.1 }, { shake: 0.8 }],
      // Monster Ascend: a massive ground pulse, a column of streaks, a bright release, heavy landing dust
      ascend: [{ v: 'silver.pulse', scale: 1.5 }, { v: 'silver.wave', scale: 1.0 }, { v: 'silver.streak', n: 4, dir: 'up' }, { v: 'silver.debris', n: 8, z: 0.2 }, { v: 'silver.dust', n: 8, z: 0.1 }, { shake: 0.8 }],
      three: [{ v: 'silver.field', scale: 0.8 }, { v: 'silver.chip', n: 12, z: 3 }, { shake: 0.8 }],
      make: [{ v: 'silver.chip', n: 8, z: 3 }],
      miss: [{ v: 'silver.dust', n: 2, z: 0.1 }],
      blocked: [{ v: 'silver.dust', n: 3, z: 0.2 }],
      frame: [{ v: 'silver.smoke', n: 6, z: 0.4 }, { v: 'silver.ring', scale: 0.8 }],
      thrown: [{ v: 'silver.debris', n: 6, z: 0.3 }, { v: 'silver.dust', n: 6, z: 0.1 }],
      zone: [{ v: 'silver.ring', scale: 0.9 }, { v: 'silver.mote', n: 6, z: 0.4 }],
      awaken: [{ v: 'silver.field' }, { v: 'silver.wave', scale: 1.4 }, { v: 'silver.crack', scale: 1.2 }, { v: 'silver.debris', n: 12, z: 0.3 }, { v: 'silver.dust', n: 12, z: 0.1 }, { shake: 1.0 }],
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
  const atOf = (a, p, dir = null) => (a ? { x: a.x, y: a.y, z: a.z || 0, dir: dir != null ? dir : a.dir || 0 } : pt(p));
  const dirOf = (u) => (u ? Math.atan2(u.y, u.x) : null);
  const anim = anime.anim;
  const pose = (p, name, dur, o) => { try { anim?.pose?.(p, name, dur, o); } catch { /* (no anim) */ } };
  const drib = (p, id, o) => { try { anim?.dribble?.(p, id, o); } catch { /* (no anim) */ } };
  const label = (p, text, pal = [C.silver, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.main], rim: C.ink }); };

  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('silver.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'silver fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'silver:skyhand':
        if (s === 'load') { pose(p, 'skyCrouch', SKY_POSE.load); named(p, 'SKYHAND'); play('load', pt(p)); }
        else if (s === 'jump') { pose(p, 'skyAir', 1.1); play('launch', atOf(e.at, p, dirOf(e.dir))); sfx('silver.launch', p, { v: 0.9 }); }
        else if (s === 'block') { play('swat', atOf(e.at, p)); pose(p, 'handsUpWide', 0.3); sfx('silver.swat', p, { v: 1 }); label(p, 'SKYHAND', [C.silver, C.main]); if (e.shooter) pose(e.shooter, 'flinch', 0.4); }
        else if (s === 'swat') { play('swat', atOf(e.at, p, dirOf(e.dir))); }
        else if (s === 'land') { pose(p, 'skyLand', 0.3); play('land', pt(p)); }
        else if (s === 'miss') { pose(p, 'skyLand', 0.3); play('land', pt(p)); }
        else if (s === 'free') play('free', atOf(e.at, p));
        break;
      case 'silver:jug':
        if (s === 'go') { play('jugGo', atOf(e.at, p, dirOf(e.dir))); named(p, 'JUGGERNAUT'); sfx('silver.whoosh', p, { v: 0.9 }); }
        else if (s === 'hop') { play('jugHop', pt(p)); }
        else if (s === 'land') { play('jugLand', pt(p)); sfx('silver.shove', p, { v: 0.4 }); }
        break;
      case 'silver:push':
        if (s === 'grip') { pose(p, 'shoulderCharge', 0.3); named(p, 'SILVER PUSH'); play('grip', pt(p)); sfx('silver.grip', p, { v: 0.8 }); }
        else if (s === 'pin') { play('pin', atOf(e.at, e.victim), e.victim); pose(e.victim, 'pinned', e.dur || 2); label(e.victim, 'PINNED', [C.silver, C.violetHi]); sfx('silver.shove', e.victim, { v: 0.6 }); }
        break;
      case 'silver:fade':
        if (s === 'shove') { pose(p, 'shoulderCharge', 0.25); named(p, 'PUSH FADE'); }
        else if (s === 'push') { play('push', atOf(e.at, e.victim, dirOf(e.dir)), e.victim); sfx('silver.shove', e.victim, { v: 0.9 }); }
        else if (s === 'back') { play('back', atOf(e.at, p, dirOf(e.dir))); sfx('silver.whoosh', p, { v: 0.6 }); }
        else if (s === 'release') play('release', pt(p));
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('silver.three', p, { v: 0.6 }); }
        else if (s === 'miss') play('miss', pt(p));
        break;
      case 'silver:dpush':
        if (s === 'shove') { pose(p, 'shoulderCharge', 0.2); named(p, 'DRIBBLE PUSH'); }
        else if (s === 'aside') { play('aside', atOf(e.at, e.victim, dirOf(e.dir)), e.victim); sfx('silver.shove', e.victim, { v: 0.9 }); label(e.victim, 'MOVED', [C.silver, C.main]); }
        else if (s === 'burst') { play('burst', atOf(e.at, p, dirOf(e.dir))); drib(p, 'burst', { dur: 0.3 }); sfx('silver.whoosh', p, { v: 1 }); }
        break;
      case 'silver:shove':
        if (s === 'wind') { play('wind', pt(p)); named(p, 'DIRTY SHOVE'); pose(p, 'shoulderCharge', 0.25); }
        else if (s === 'hit') { play('shove', atOf(e.at, e.victim, dirOf(e.dir)), e.victim); sfx('silver.shove', e.victim, { v: 1 }); label(e.victim, 'SHOVED', [C.silver, C.violetHi]); }
        else if (s === 'dribbled') { play('dribbled', pt(e.victim)); label(e.victim, 'TOO SLIPPERY', [C.silver, C.steel]); }
        break;
      case 'silver:titan':
        if (s === 'gather') { pose(p, 'gatherPower', 0.2); named(p, 'TITAN SMASH'); play('gather', pt(p)); sfx('silver.grip', p, { v: 0.7 }); }
        else if (s === 'drive') { play('drive', atOf(e.at, p, dirOf(e.dir))); sfx('silver.whoosh', p, { v: 0.8 }); }
        else if (s === 'launch') { play('launch', pt(p)); }
        else if (s === 'slam') { play('crater', atOf(e.at, p)); sfx('silver.boom', p, { v: 1 }); if (e.victim) { play('stun', pt(e.victim), e.victim); label(e.victim, 'SMASHED', [C.silver, C.main]); } }
        break;
      case 'silver:earth':
        if (s === 'charge') { pose(p, 'skyCrouch', 0.45); named(p, 'EARTHSHAKE'); play('charge', pt(p)); sfx('silver.rumble', p, { v: 0.9 }); }
        else if (s === 'jump') { pose(p, 'skyAir', 1.2); play('launch', atOf(e.at, p, dirOf(e.dir))); play('ascend', atOf(e.at, p, dirOf(e.dir))); sfx('silver.launch', p, { v: 1 }); }
        else if (s === 'catch') { play('catch', atOf(e.at, p)); sfx('silver.swat', p, { v: 0.9 }); if (e.ok) label(p, 'MINE', [C.silver, C.main]); }
        else if (s === 'land') { pose(p, 'skyLand', 0.35); play('quake', pt(p)); sfx('silver.boom', p, { v: 0.8 }); }
        break;
      case 'silver:ascend':
        if (s === 'gather') { pose(p, 'gatherPower', 0.4); named(p, 'MONSTER ASCEND'); play('charge', pt(p)); sfx('silver.rumble', p, { v: 0.9 }); }
        else if (s === 'rise') { play('ascend', pt(p)); sfx('silver.launch', p, { v: 1 }); }
        else if (s === 'score') { play('three', atOf(e.at, p), p); sfx('silver.three', p, { v: 0.9 }); label(p, 'MONSTER', [C.silver, C.main]); }
        break;
      case 'silver:poster':
        if (s === 'frame') { play('frame', pt(p)); named(p, 'SILVER POSTERIZER'); sfx('silver.rumble', p, { v: 0.8 }); if (e.victim) pose(e.victim, 'handsUpWide', 1.4); }
        else if (s === 'gather') { play('drive', pt(p)); sfx('silver.whoosh', p, { v: 0.9 }); }
        else if (s === 'launch') { play('launch', pt(p)); }
        else if (s === 'thrown') { play('crater', pt(p)); play('thrown', atOf(e.at, e.victim, dirOf(e.dir)), e.victim); sfx('silver.boom', p, { v: 1 }); label(e.victim, 'POSTERIZED', [C.silver, C.main]); }
        else if (s === 'score') { play('three', atOf(e.at, p), p); sfx('silver.three', p, { v: 0.9 }); }
        break;
      case 'silver:zone':
        if (s === 'on') { play('zone', pt(p)); sfx('silver.on', p, { v: 0.5 }); }
        break;
      case 'silver:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  // the swatted ball's streak: while the recovery lock holds, a long green-white smear with a violet edge behind the
  // ball and fading fragments (read from the lock status each frame; presentation clock only)
  let lastTrail = 0;
  anime.hooks.frame.push(() => {
    try {
      const pl = layer.play; if (!pl?.ball || !v3) return;
      const t = layer.now?.() ?? 0;
      if (t - lastTrail < 0.04) return; lastTrail = t;
      const locked = anime.world.athletes.some((a) => (a.anime?.statuses || []).some((s) => s.id === STATUS.lock));
      if (!locked) return;
      const b = pl.ball.state().ball; if (!b || b.heldBy) return;
      const sp = Math.hypot(b.vx || 0, b.vy || 0); if (sp < 4) return;
      const a = Math.atan2(b.vy || 0, b.vx || 0), at = { x: b.x, y: b.y, z: b.z || 0, dir: a + Math.PI };
      fx.v2?.play?.([{ v: 'silver.streak', n: 1, dir: 'with' }, { v: 'silver.edge', n: 1, dir: 'with' }, { v: 'silver.chip', n: 1 }], at, null);
    } catch (e) { layer.report?.(e, 'silver ball trail'); }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
const SKY_POSE = { load: 0.16 };
