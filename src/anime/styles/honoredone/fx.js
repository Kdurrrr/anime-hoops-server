// HONORED ONE presentation (request 11 §22). Three forces that read apart even without colour:
//   Blue (attraction)  particles born OUTSIDE on a ring, curving and accelerating INWARD (fx3 attract), stretched along
//                      their motion, consumed at a white-blue core; orbiting thin filaments; a darker outer boundary
//   Red (repulsion)    a short inward squeeze, then a sudden angular OUTWARD wave, a white-hot core and fragments and
//                      streaks thrown away along the push
//   Purple             the two cores side by side, a white compression, dense layered violet with dark contours, a long
//                      thick trail with a white inner streak
// The Lapse Shot's ball is the real ball (the curve is its real path); thin blue fragments ride it. The domain darkens
// every observer's view (the sim's visibility record) and white-blue points drift. Afterimages are the real player's
// snapshot (play.actors). Presentation only: nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';
import { rimOf } from '../../play/shoot.js';

const CHEST = 2.8, HAND = 3.6;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  // Blue: born outside, pulled in, consumed at the core
  defineV('honoredone.inward', { kind: 'dspark', colors: [C.main, C.cyan, C.blueCore], core: C.blueCore, life: [0.35, 0.5], size: [0.018, 0.026], spawn: { kind: 'ring', r: 1.4, z: [0.8, 3.4] }, dir: 'tangent', speed: [0.6, 1.2], attract: 9, consume: 0.08, stretch: 0.06, alpha: 'fadeIn', blend: 'add', layer: 'air' });
  defineV('honoredone.core', { kind: 'flare', colors: [C.blueCore, C.cyan], core: '#ffffff', life: [0.25, 0.35], size: [0.12, 0.16], alpha: 'bell', blend: 'add', layer: 'air' });
  defineV('honoredone.bound', { kind: 'fring', gaps: 6, colors: [C.main, '#1B2E8C'], core: C.cyan, life: [0.3, 0.4], size: [0.7, 0.55], sizeCurve: 'easeIn', w: 0.02, spin: [-1.4, -0.9], alpha: 'bell', layer: 'groundAura' });
  defineV('honoredone.filament', { kind: 'arc', colors: [C.cyan, C.main, C.blueCore], life: [0.3, 0.42], size: [0.45, 0.7], span: 1.4, w: 0.012, spin: [-4, -2.5], alpha: 'bell', layer: 'air' });
  defineV('honoredone.blueWarp', { kind: 'distort', colors: [C.main], amp: 0.05, orbitR: 0.45, life: [0.3, 0.4], alphaMax: 0.3, alpha: 'bell', layer: 'lower' });
  defineV('honoredone.blueStun', { kind: 'fring', gaps: 3, colors: [C.cyan, C.main], core: C.blueCore, life: [0.5, 0.6], size: [0.35, 0.45], w: 0.016, spin: [1, 1.6], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('honoredone.ribbon', { kind: 'smear', colors: [C.cyan, C.main], life: [0.2, 0.26], size: [0.04, 0.05], len: [1.2, 1.6], stretch: 0.05, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('honoredone.drag', { kind: 'streak', colors: [C.cyan, C.main], life: [0.12, 0.18], size: [0.02, 0.03], len: [0.6, 1.0], dir: 'dir', speed: [2, 4], alpha: 'fadeOut', layer: 'air' });
  // Red: squeeze, then the angular outward wave and what it throws
  defineV('honoredone.squeeze', { kind: 'shock', colors: [C.red, C.crimson], core: C.redCore, life: [0.1, 0.14], size: [1.0, 1.0], sizeCurve: 'fadeOut', w: 0.03, alpha: 'fadeIn', layer: 'groundAura' });
  defineV('honoredone.redWave', { kind: 'shock', sides: 7, colors: [C.red, C.crimson], core: C.redCore, life: [0.22, 0.3], size: [1.2, 1.6], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('honoredone.redCore', { kind: 'flare', colors: [C.redCore, C.red], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('honoredone.redFrag', { kind: 'shard', colors: [C.red, C.crimson, '#3A0610'], edge: C.redCore, life: [0.3, 0.45], size: [0.02, 0.035], aspect: [0.3, 0.5], dir: 'radial', speed: [3, 6], up: [1, 2.5], spin: [6, 12], drag: 2, gravity: 4, alpha: 'hold', layer: 'air' });
  defineV('honoredone.redStreak', { kind: 'streak', colors: [C.redCore, C.red], life: [0.1, 0.16], size: [0.02, 0.03], len: [0.8, 1.3], dir: 'radial', speed: [5, 9], alpha: 'fadeOut', layer: 'air' });
  defineV('honoredone.redGhost', { kind: 'afterimage', colors: [C.red], life: [0.2, 0.26], alphaMax: 0.45 });
  // Purple: the compression, the dense violet, the trail
  defineV('honoredone.white', { kind: 'flare', colors: [C.purpleCore, C.magenta], core: '#ffffff', life: [0.06, 0.1], size: [0.2, 0.28], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('honoredone.purpleWave', { kind: 'shock', colors: [C.violet, C.magenta, C.deep], core: C.purpleCore, life: [0.35, 0.45], size: [2.2, 2.8], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('honoredone.purpleTrail', { kind: 'smear', colors: [C.purpleCore, C.violet, C.deep], life: [0.26, 0.34], size: [0.12, 0.16], len: [1.6, 2.2], stretch: 0.06, alphaMax: 0.7, alpha: 'fadeOut', layer: 'lower' });
  defineV('honoredone.purpleFil', { kind: 'arc', colors: [C.magenta, C.violet, C.purpleCore], life: [0.2, 0.3], size: [0.3, 0.5], span: 1.0, w: 0.012, spin: [5, 8], alpha: 'bell', layer: 'air' });
  defineV('honoredone.purpleWarp', { kind: 'distort', colors: [C.deep], amp: 0.07, orbitR: 0.6, life: [0.35, 0.45], alphaMax: 0.35, alpha: 'bell', layer: 'lower' });
  defineV('honoredone.crater', { kind: 'crack', colors: [C.violet], dark: C.deep, life: [1.0, 1.3], size: [0.7, 0.9], branches: 6, w: 0.026, alpha: 'hold', layer: 'decal' });
  defineV('honoredone.debris', { kind: 'shard', colors: [C.deep, C.ink, C.violet], edge: C.magenta, life: [0.35, 0.5], size: [0.03, 0.05], aspect: [0.3, 0.5], speed: [2, 5], up: [3, 5], spin: [6, 12], drag: 2, gravity: 4, alpha: 'hold', layer: 'air' });
  defineMat('honoredone.dust', 'dust', { colors: ['#3a3550', '#24203a'] });
  // the domain: slow white-blue points drifting, never a drawn universe
  defineMat('honoredone.star', 'starFrag', { colors: [C.blueCore, C.cyan, C.purpleCore] });
  defineV('honoredone.ripple', { kind: 'fring', gaps: 8, colors: [C.blueCore, C.cyan], core: '#ffffff', life: [0.16, 0.22], size: [0.55, 0.75], sizeCurve: 'easeOut', w: 0.012, alpha: 'fadeOut', layer: 'groundAura' });
}

function profile(awake = false) {
  return {
    id: awake ? 'honoredone.awake' : 'honoredone', blend: 3, restrain: 1.6, style: 'honoredone', palette: C, awakened: awake,
    clocks: { fast: 3, med: 0.9, slow: 0.3, slowDepth: 0.12, expand: 0.03 },
    base: {
      outline: { cols: [C.main, awake ? C.violet : C.deep], thick: [0.2, 0.35], pulse: 0.6, protrude: [1, awake ? 2 : 1], alpha: [0.3, awake ? 0.75 : 0.4], add: true },
      tongues: [],
      light: { col: awake ? C.violet : C.main, r: [0.6, awake ? 1.3 : 0.8], k: [0.04, awake ? 0.15 : 0.07] },
    },
    comps: [
      { type: 'emit', def: 'honoredone.inward', rate: [0.3, awake ? 3 : 1.0], at: 'body', clock: 'slow' },
      ...(awake ? [{ type: 'emit', def: 'honoredone.star', rate: [0.2, 1.2], at: 'body', clock: 'slow' }] : []),
    ],
    // (q14) aura family SPATIAL: the infinity - thin incomplete ellipses at three heights turning against each other
    // (a gap he keeps round him), lens-shaped seams opening in the air that bend what is behind them, everything
    // pressed inward on the strong moments. Awakened, the seams turn violet (Blue and Red combined).
    family: { type: 'spatial', seams: awake ? [1, 3] : [0, 1], seamLen: [1.4, 2.2], curve: 0.6, life: [0.7, 1.3], r: 1.6, h: [0.3, 0.9], open: awake ? 4 : 3, refract: 2, refractR: 0.5, layers: awake ? [2, 3] : [1, 2], sides: 0, spin: 0.16, fill: 0.12, compress: 0.25, cols: [C.blueCore, C.deep, awake ? C.cyan : C.main], front: 0.5 },
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.55, awakened: 0.22, ability: 0.32 },
    trail: { style: 'smear', joint: 'body', cols: [C.cyan, C.main, C.deep], core: C.blueCore, edge: C.main, width: 0.08, life: 0.16, minSpeed: 11, maxSpeed: 26, blend: 'add', k: [0.1, 0.5] },
    motion: { accel: { thr: 30, every: 0.18, acts: [{ v: 'honoredone.drag', n: 1, dir: 'with' }] } },
    react: { footPlant: [] },
    impacts: {
      // Blue
      blueCast: [{ v: 'honoredone.core', n: 1, z: HAND }, { v: 'honoredone.inward', n: 12, z: 0 }, { v: 'honoredone.filament', n: 3, z: HAND }, { v: 'honoredone.bound', scale: 0.8 }],
      bluePull: [{ v: 'honoredone.blueWarp', n: 1 }, { v: 'honoredone.drag', n: 4, dir: 'with' }, { v: 'honoredone.ribbon', n: 2, dir: 'with' }],
      blueStun: [{ v: 'honoredone.blueStun', scale: 1 }, { v: 'honoredone.core', n: 1, z: CHEST }],
      lapse: [{ v: 'honoredone.ribbon', n: 3, dir: 'with' }, { v: 'honoredone.inward', n: 8, z: 0 }, { v: 'honoredone.blueWarp', n: 1 }],
      lapseEnd: [{ v: 'honoredone.bound', scale: 0.5 }, { v: 'honoredone.core', n: 1, z: CHEST }],
      shotGather: [{ v: 'honoredone.inward', n: 10, z: 1 }, { v: 'honoredone.filament', n: 2, z: HAND + 2 }],
      shotRelease: [{ v: 'honoredone.core', n: 1, z: HAND + 4.5 }, { v: 'honoredone.filament', n: 3, z: HAND + 4.5 }, { v: 'honoredone.bound', scale: 0.6, z: HAND + 4.5 }],
      make: [{ v: 'honoredone.bound', scale: 1.0, z: 10 }, { v: 'honoredone.core', n: 1, z: 10 }],
      // Red
      redStep: [{ v: 'honoredone.redGhost', n: 1 }, { v: 'honoredone.redStreak', n: 3, z: 1 }],
      redPush: [{ v: 'honoredone.squeeze', scale: 0.8 }, { v: 'honoredone.redWave', scale: 1.0 }, { v: 'honoredone.redCore', n: 1, z: CHEST }, { v: 'honoredone.redFrag', n: 8, z: 1 }, { v: 'honoredone.redStreak', n: 6, z: 1 }, { shake: 0.4 }],
      redHit: [{ v: 'honoredone.redFrag', n: 5, z: 1 }, { v: 'honoredone.redStreak', n: 3, z: 1 }],
      // Purple
      purpleCharge: [{ v: 'honoredone.core', n: 1, z: CHEST }, { v: 'honoredone.redCore', n: 1, z: CHEST }, { v: 'honoredone.filament', n: 2, z: CHEST }, { v: 'honoredone.squeeze', scale: 0.7 }],
      purpleGo: [{ v: 'honoredone.white', n: 1, z: CHEST }, { v: 'honoredone.purpleWarp', n: 1 }, { v: 'honoredone.purpleTrail', n: 3, dir: 'with' }, { v: 'honoredone.purpleFil', n: 3, z: CHEST }, { shake: 0.3 }],
      purpleLand: [{ v: 'honoredone.purpleWave', scale: 0.8 }, { v: 'honoredone.dust', n: 6, z: 0.1 }, { v: 'honoredone.debris', n: 4, z: 0.3 }],
      hollowCharge: [{ v: 'honoredone.core', n: 1, z: HAND + 1 }, { v: 'honoredone.redCore', n: 1, z: HAND + 1 }, { v: 'honoredone.inward', n: 10, z: 1 }, { v: 'honoredone.filament', n: 3, z: HAND + 1 }],
      hollowMerge: [{ v: 'honoredone.white', n: 1, z: HAND + 2 }, { v: 'honoredone.purpleWarp', n: 1 }, { v: 'honoredone.purpleFil', n: 4, z: HAND + 2 }],
      hollowFire: [{ v: 'honoredone.white', n: 1, z: HAND + 3 }, { v: 'honoredone.purpleWave', scale: 0.7 }, { v: 'honoredone.purpleTrail', n: 4, dir: 'with' }, { shake: 0.6 }],
      hollowMake: [{ v: 'honoredone.purpleWave', scale: 1.0, z: 10 }, { v: 'honoredone.white', n: 1, z: 10 }, { v: 'honoredone.purpleWarp', n: 1 }],
      hollowStopped: [{ v: 'honoredone.white', n: 1, z: 8 }, { v: 'honoredone.debris', n: 6, z: 6 }, { v: 'honoredone.purpleFil', n: 3, z: 8 }],
      // Maximum Dribble
      maxGather: [{ v: 'honoredone.core', n: 1, z: HAND + 3 }, { v: 'honoredone.inward', n: 18, z: 0 }, { v: 'honoredone.bound', scale: 1.4 }, { v: 'honoredone.filament', n: 4, z: HAND + 2 }, { v: 'honoredone.dust', n: 5, z: 0.1 }],
      maxBurst: [{ v: 'honoredone.white', n: 1, z: CHEST }, { v: 'honoredone.redWave', scale: 1.6 }, { v: 'honoredone.redFrag', n: 10, z: 1 }, { v: 'honoredone.redStreak', n: 8, z: 1 }, { shake: 0.7 }],
      maxRun: [{ v: 'honoredone.ribbon', n: 4, dir: 'with' }, { v: 'honoredone.drag', n: 4, dir: 'with' }],
      // the domain and the dunk
      domain: [{ v: 'honoredone.star', n: 14, z: 0.4 }, { v: 'honoredone.bound', scale: 1.8 }, { v: 'honoredone.blueWarp', n: 1 }],
      slam: [{ v: 'honoredone.crater', scale: 1.3 }, { v: 'honoredone.purpleWave', scale: 1.4 }, { v: 'honoredone.white', n: 1, z: 9 }, { v: 'honoredone.debris', n: 12, z: 0.5 }, { v: 'honoredone.dust', n: 8, z: 0.1 }, { shake: 1.0 }],
      ripple: [{ v: 'honoredone.ripple', scale: 1, z: 1.2 }],
      zone: [{ v: 'honoredone.bound', scale: 1.0 }, { v: 'honoredone.ripple', scale: 1.2, z: 1 }],
      awaken: [{ v: 'honoredone.purpleWave', scale: 1.6 }, { v: 'honoredone.white', n: 1, z: CHEST }, { v: 'honoredone.debris', n: 10, z: 0.4 }, { shake: 0.6 }],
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
  const label = (p, text, pal = [C.blueCore, C.main]) => { if (p && vis(p)) fx.label?.(text, p.pos.x, p.pos.y, 7.5, { pal, follow: p }); };
  const named = (p, text, pal = ['#ffffff', C.main]) => { if (p === anime.player) fx.moveName?.(text, { pal, rim: C.deep }); };
  const toast = (p, text) => { if (p === anime.player) fx.toast?.(text); };

  const recs = new Map(), balls = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (layer.styleOf?.(p)?.id !== ID) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('honoredone.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
    // the flying ball of a Lapse / Hollow Shot: fragments ride the real ball (it stays the ball you see)
    for (const [b, B] of balls) {
      if (b.heldBy || !anime.world.balls?.includes?.(b) || (b.shot && b.shot.judged) || (layer.now?.() ?? 0) > B.until) { balls.delete(b); continue; }
      if ((B.n = (B.n || 0) + 1) % 3) continue;
      try { v3.play?.(B.kind === 'hollow' ? [{ v: 'honoredone.purpleTrail', n: 1, dir: 'with' }, { v: 'honoredone.purpleFil', n: 1 }] : [{ v: 'honoredone.drag', n: 1, dir: 'with' }, { v: 'honoredone.inward', n: 1 }], { x: b.x, y: b.y, z: b.z || 0, dir: Math.atan2(b.vy || 0, b.vx || 0) }, null); } catch { /* */ }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'honoredone fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'honoredone:lapse':
        if (s === 'go') { play('lapse', atOf(e.at, p, dirOf(e.dir))); named(p, 'LAPSE DRIBBLE'); pose(p, 'calmShot', 0.6); sfx('honoredone.blue', p, { v: 0.7 }); }
        else if (s === 'end') play('lapseEnd', pt(p));
        break;
      case 'honoredone:stun':
        if (s === 'hit') { play(e.tag === 'rev' ? 'redHit' : 'blueStun', pt(e.victim), e.victim); label(e.victim, 'STUNNED', e.tag === 'rev' ? [C.redCore, C.red] : [C.blueCore, C.main]); }
        break;
      case 'honoredone:lshot':
        if (s === 'hop') { play('shotGather', pt(p)); named(p, 'LAPSE SHOT'); sfx('honoredone.blue', p, { v: 0.6 }); }
        else if (s === 'release') { play('shotRelease', pt(p)); sfx('honoredone.whistle', p, { v: 0.9 }); if (e.ball) balls.set(e.ball, { kind: 'lapse', until: (layer.now?.() ?? 0) + 4 }); pose(p, 'point', 0.6); }
        else if (s === 'make') play('make', rimAt(p), null);
        else if (s === 'blocked' || s === 'lost') play('redHit', pt(p));
        break;
      case 'honoredone:pull':
        if (s === 'cast') { play('blueCast', pt(p)); named(p, 'LAPSE PULL'); pose(p, 'point', 0.4); sfx('honoredone.blue', p, { v: 1 }); }
        else if (s === 'pull') { play('bluePull', atOf(e.at, e.victim, Math.atan2(p.pos.y - e.at.y, p.pos.x - e.at.x)), e.victim); label(e.victim, 'PULLED', [C.blueCore, C.main]); }
        else if (s === 'arrive') play('blueCast', pt(p));
        else if (s === 'refused' || s === 'miss') { play('redHit', pt(e.victim) || pt(p), e.victim || p); if (s === 'miss') toast(p, 'MISSED'); }
        break;
      case 'honoredone:rev':
        if (s === 'go') { named(p, 'REVERSAL DRIBBLE', ['#ffffff', C.red]); pose(p, 'crossover', 0.4); }
        else if (s === 'step') { play('redStep', atOf(e.at, p, dirOf(e.dir))); sfx('honoredone.step', p, { v: 0.8 }); }
        else if (s === 'dash') { play('redPush', pt(p)); sfx('honoredone.red', p, { v: 1 }); }
        else if (s === 'push') play('redHit', pt(e.victim), e.victim);
        break;
      case 'honoredone:hdash':
        if (s === 'charge') { play('purpleCharge', pt(p)); named(p, 'HOLLOW DASH', ['#ffffff', C.violet]); pose(p, 'lowStance', 0.3); sfx('honoredone.merge', p, { v: 0.8 }); }
        else if (s === 'go') { play('purpleGo', atOf(e.at, p, dirOf(e.dir))); sfx('honoredone.purple', p, { v: 0.7 }); }
        else if (s === 'land') play('purpleLand', pt(p));
        break;
      case 'honoredone:maxd':
        if (s === 'gather') { play('maxGather', pt(p)); named(p, 'MAXIMUM DRIBBLE'); pose(p, 'handsUpWide', 0.5); sfx('honoredone.blue', p, { v: 1 }); }
        else if (s === 'pull') play('bluePull', pt(e.victim), e.victim);
        else if (s === 'burst') { play('maxBurst', pt(p)); sfx('honoredone.red', p, { v: 1 }); }
        else if (s === 'run') play('maxRun', atOf(e.at, p, dirOf(e.dir)));
        break;
      case 'honoredone:hshot':
        if (s === 'charge') { play('hollowCharge', pt(p)); named(p, e.second ? 'HOLLOW SHOT AGAIN' : 'HOLLOW SHOT', ['#ffffff', C.violet]); pose(p, 'handsUpWide', 0.9); sfx('honoredone.merge', p, { v: 1 }); }
        else if (s === 'merge') play('hollowMerge', pt(p));
        else if (s === 'release') { play('hollowFire', pt(p)); sfx('honoredone.purple', p, { v: 1 }); if (e.ball) balls.set(e.ball, { kind: 'hollow', until: (layer.now?.() ?? 0) + 3 }); }
        else if (s === 'make') play('hollowMake', rimAt(p), null);
        else if (s === 'blocked' || s === 'miss') play('hollowStopped', pt(p));
        break;
      case 'honoredone:idunk':
        if (s === 'domain') { play('domain', pt(p)); named(p, 'INFINITY DUNK', ['#ffffff', C.cyan]); pose(p, 'handsUpWide', 0.6); sfx('honoredone.domain', p, { v: 1 }); }
        else if (s === 'stagger') label(e.victim, 'STAGGERED', [C.blueCore, C.main]);
        else if (s === 'walk') play('lapse', atOf(e.at, p, dirOf(e.dir)));
        else if (s === 'launch' && e.ok) { play('slam', rimAt(p), null); sfx('honoredone.slam', p, { v: 1 }); }
        else if (s === 'score') label(p, `+${e.pts ?? 3}`, [C.purpleCore, C.violet]);
        break;
      case 'honoredone:zone':
        if (s === 'on') play('zone', pt(p));
        else if (s === 'ripple') { play('ripple', pt(p)); sfx('honoredone.ripple', p, { v: 0.8 }); }
        break;
      case 'honoredone:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); balls.clear(); } };
}
