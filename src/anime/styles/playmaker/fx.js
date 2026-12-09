// PLAYMAKER presentation (request 11 §14 palette: teal, turquoise, white, deep blue-green; the Awakening's orange is
// observed in the showcase cutscene and kept for the awakened state only). The look is SLEIGHT OF HAND: thin turquoise
// wakes that curve, a low bounce line under the defender's legs, a split ring where the ball skips, a clean arc to the
// glass and a white board flash, a stamp and a short teal shock at the Push Off's plant. Nothing large, nothing that
// hides the ball. Presentation only: it listens to the 'playmaker:*' bus events and draws through fx3 (v3.aura with
// this Style's own profile object, the cue registry so a borrowed move keeps its look), plays the real player's
// animation hooks (anim.pose / anim.dribble) and the sounds. Nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';

const CHEST = 2.6, HAND = 1.9, HEAD = 3.4;      // heights in D (fx3's body unit)
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('playmaker.spark', 'spark', { colors: [C.white, C.turq, C.main], speed: [3, 6] });
  defineMat('playmaker.mote', 'ember', { colors: [C.white, C.turq, C.main], up: [0.6, 1.3] });
  defineMat('playmaker.streak', 'streak', { colors: [C.white, C.turq, C.deep] });
  defineMat('playmaker.dust', 'smoke', { colors: ['#7c8a88', '#56625f', '#36403e'], alphaMax: 0.28, up: [0.2, 0.5] });
  defineMat('playmaker.ember', 'ember', { colors: ['#FFF2D8', C.fire, '#C2501A'], up: [0.9, 1.8] });
  defineV('playmaker.skip', { kind: 'fring', gaps: 3, colors: [C.white, C.turq], core: C.core, life: [0.24, 0.3], size: [0.35, 0.45], sizeCurve: 'easeOutCubic', w: 0.03, spin: [0.2, 0.4], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('playmaker.ring', { kind: 'shock', colors: [C.white, C.turq, C.deep], core: C.core, life: [0.2, 0.26], size: [0.7, 0.9], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('playmaker.stamp', { kind: 'fring', gaps: 5, colors: [C.white, C.main], core: C.core, life: [0.3, 0.36], size: [0.5, 0.6], sizeCurve: 'easeOutCubic', w: 0.03, spin: [0, 0.15], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('playmaker.flick', { kind: 'flare', colors: [C.core, C.white], core: '#ffffff', life: [0.06, 0.09], size: [0.16, 0.22], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('playmaker.board', { kind: 'flare', colors: [C.core, C.turq], core: '#ffffff', life: [0.08, 0.12], size: [0.26, 0.34], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('playmaker.line', { kind: 'ribbon', colors: [C.white, C.turq, C.deep], life: [0.22, 0.3], size: [0.03, 0.05], speed: [1.6, 2.4], up: [2, 3], dir: 'radial', drag: 1.6, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('playmaker.chip', { kind: 'shard', colors: [C.white, C.turq, C.deep], edge: C.core, life: [0.2, 0.34], size: [0.025, 0.045], aspect: [0.4, 0.6], speed: [2, 4], up: [0.5, 1.2], spin: [5, 9], drag: 2.6, gravity: 3, alpha: 'hold', layer: 'air' });
  defineV('playmaker.shock', { kind: 'shock', colors: [C.turq, C.main, C.deep], core: C.white, life: [0.3, 0.38], size: [1.6, 1.8], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('playmaker.ghost', { kind: 'afterimage', colors: [C.main], life: [0.2, 0.28], alphaMax: 0.5 });
  defineV('playmaker.smear', { kind: 'smear', colors: [C.white, C.turq, C.main], life: [0.12, 0.18], size: [0.16, 0.22], len: [0.5, 0.8], stretch: 0.03, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('playmaker.field', { kind: 'shock', colors: [C.fire, '#C2501A', C.ink], core: '#FFF2D8', life: [0.45, 0.55], size: [2, 2.3], sizeCurve: 'easeOut', w: 0.04, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

// the Style's own fx3 profile: thin teal pressure tongues; awakened, a few short orange flame licks over the teal
function profile(awake = false) {
  return {
    id: awake ? 'playmaker.awake' : 'playmaker', blend: 3, restrain: 1.4, style: 'playmaker', palette: C, awakened: awake,
    clocks: { fast: 6, med: 1.1, slow: 0.25, slowDepth: 0.15, expand: 0.03 },
    // (q14) the aura FAMILY: geometric - the court as a board. Small diamonds orbit low at his shins, joined by lattice
    // lines (a play diagram), turning in four snaps a revolution (angles, not a smooth spin); they close in on an
    // ability. Quiet standing still, brighter on the move and the handle, full when awakened.
    family: { type: 'geometric', n: [3, awake ? 6 : 5], sides: 4, size: [0.14, 0.24], r: [0.95, 1.3], h: [0.06, 0.12], rings: 1, spin: 0.16, step: 4, selfSpin: 0, layout: 'orbit', converge: 0.45, lattice: true, fill: 0.25, cols: [C.white, C.turq, C.deep], front: 0.7 },
    states: { idle: 0.3, walk: 0.5, dribble: 0.62, sprint: 0.8 },
    base: {
      outline: { cols: [C.deep, C.main], thick: [0.2, 0.45], pulse: 1.2, protrude: [1, awake ? 4 : 2], alpha: [0.4, 0.9], add: true },
      tongues: [
        { variant: 'pressure', rate: [0.5, awake ? 3 : 2], max: [1, awake ? 2 : 1], len: [0.5, 0.9], w: [1, 2], life: [0.16, 0.3], cols: [C.white, C.turq, C.main], rise: 0.8, bend: 0.6, spread: 0.6, curl: 0.6, stretch: 0.3, h: [0.2, 0.8], front: 0.4 },
        ...(awake ? [{ variant: 'flame', rate: [1, 5], max: [1, 3], len: [0.4, 1.0], w: [1, 2], life: [0.18, 0.32], cols: ['#FFF2D8', C.fire, '#C2501A'], rise: 1.2, bend: 0.4, spread: 0.5, curl: 0.3, stretch: 0.4, h: [0.1, 0.6], front: 0.3 }] : []),
      ],
      light: { col: awake ? C.fire : C.main, r: [0.8, 1.6], k: [0.05, 0.2] },
    },
    comps: [
      { type: 'emit', def: awake ? 'playmaker.ember' : 'playmaker.mote', rate: [0.5, awake ? 7 : 4], at: 'feet', clock: 'fast' },
    ],
    trail: { style: 'thread', joint: 'body', cols: [C.white, C.turq, C.main], core: C.core, edge: C.turq, width: awake ? 0.12 : 0.09, life: 0.26, minSpeed: 6, maxSpeed: 14, blend: 'add', k: [0.2, 0.8] },
    motion: {
      accel: { thr: 26, every: 0.14, acts: [{ v: 'playmaker.smear', n: 1, dir: 'with' }] },
      tear: { thr: 3, minSpeed: 6, every: 0.18, acts: [{ v: 'playmaker.spark', n: 3, z: 0.2 }] },
    },
    react: { footPlant: [{ v: 'playmaker.mote', n: 1, z: 0.1 }], hardStop: [{ v: 'playmaker.stamp', scale: 0.8 }] },
    impacts: {
      // Nutmeg: the lowered dribble (a few motes at the hands), the bounce (a split skip ring at the floor and a
      // white flick through the legs), the run around (ghost and smear: the wake curves), the catch (a short ring),
      // the Nutmeg Pass (the team-mate's ring), the stun (chips at the defender), the lost ball (dust)
      low: [{ v: 'playmaker.mote', n: 3, z: HAND }],
      throw: [{ v: 'playmaker.flick', n: 1, z: 0.4 }, { v: 'playmaker.spark', n: 4, z: 0.3 }],
      skip: [{ v: 'playmaker.skip', scale: 1 }, { v: 'playmaker.chip', n: 3, z: 0.1 }],
      stun: [{ v: 'playmaker.chip', n: 6, z: CHEST }, { v: 'playmaker.ring', scale: 0.6 }],
      around: [{ v: 'playmaker.ghost', n: 1 }, { v: 'playmaker.smear', n: 1, dir: 'with' }],
      catch: [{ v: 'playmaker.ring', scale: 0.8 }, { v: 'playmaker.spark', n: 5, z: HAND }],
      pass: [{ v: 'playmaker.ring', scale: 1 }, { v: 'playmaker.line', n: 6 }],
      lost: [{ v: 'playmaker.dust', n: 3, z: 0.1 }],
      // Alley Oop: the wind-up (a stamp), the throw (a flick at the hand), the glass (a white board flash and lines),
      // the rise (a ring under the dunker), the catch (sparks at the hands), the slam (a teal shock and chips), the
      // block (chips), the miss (dust)
      wind: [{ v: 'playmaker.stamp', scale: 0.7 }],
      oopThrow: [{ v: 'playmaker.flick', n: 1, z: HEAD }, { v: 'playmaker.spark', n: 4, z: HEAD }],
      board: [{ v: 'playmaker.board', n: 1 }, { v: 'playmaker.line', n: 6 }],
      rise: [{ v: 'playmaker.ring', scale: 0.8 }, { v: 'playmaker.dust', n: 2, z: 0.1 }],
      oopCatch: [{ v: 'playmaker.spark', n: 8, z: HEAD }, { v: 'playmaker.flick', n: 1, z: HEAD + 0.6 }],
      // (no impact frames: the request forbids full-screen flashing - the slam reads through the shock and chips)
      slam: [{ v: 'playmaker.shock', scale: 1 }, { v: 'playmaker.chip', n: 8, z: 1 }, { shake: 1 }],
      blocked: [{ v: 'playmaker.chip', n: 6, z: HEAD }],
      miss: [{ v: 'playmaker.dust', n: 2, z: 0.1 }],
      // Push Off: the jab (a stamp ahead), the plant (the stun's short teal shock and chips), the pull (a ghost and
      // a smear back), the fade (a white flick), the make (lines and a ring)
      jab: [{ v: 'playmaker.stamp', scale: 0.8 }, { v: 'playmaker.spark', n: 3, z: 0.2 }],
      plant: [{ v: 'playmaker.shock', scale: 1.1 }, { v: 'playmaker.chip', n: 8, z: 0.4 }, { v: 'playmaker.dust', n: 3, z: 0.1 }, { shake: 0.8 }],
      pull: [{ v: 'playmaker.ghost', n: 1 }, { v: 'playmaker.smear', n: 1, dir: 'with' }],
      fade: [{ v: 'playmaker.flick', n: 1, z: HEAD + 0.6 }, { v: 'playmaker.ghost', n: 1 }, { v: 'playmaker.line', n: 4, z: HEAD }],
      make: [{ v: 'playmaker.line', n: 8 }, { v: 'playmaker.ring', scale: 1 }],
      // the Zone: a small ring at the feet when the press starts
      press: [{ v: 'playmaker.ring', scale: 0.6 }, { v: 'playmaker.mote', n: 3, z: 0.1 }],
      // the Awakening's burst (after the live cinematic, on the court): compact orange
      awaken: [{ v: 'playmaker.field' }, { v: 'playmaker.shock', scale: 1.1 }, { v: 'playmaker.ember', n: 10, z: CHEST }, { shake: 1 }],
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

  // ------------------------------------------------------------ the aura: hint, active while a move runs, awakened
  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isMine(p)) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('playmaker.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'playmaker fx sync'); } });

  // ------------------------------------------------------------ the cue handler (prefix 'playmaker')
  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'playmaker:nutmeg':
        if (s === 'low') { play('low', pt(p)); pose(p, 'lowBounce', 0.2); sfx('playmaker.low', p, { v: 0.5 }); named(p, 'NUTMEG'); }
        else if (s === 'throw') {
          play('throw', pt(p)); drib(p, 'btwLegs', { dur: 0.22 }); sfx('playmaker.bounce', p, { v: 0.8 });
          if (e.through) play('skip', { x: e.through.x, y: e.through.y, z: 0, dir: 0 });
          if (e.victim && e.stunned) { play('stun', pt(e.victim), e.victim); pose(e.victim, 'flinch', 0.4); sfx('playmaker.stun', e.victim, { v: 0.6 }); }
        }
        else if (s === 'around') { play('around', pt(p)); pose(p, 'plantCut', 0.18); sfx('playmaker.cut', p, { v: 0.6 }); }
        else if (s === 'catch') { play('catch', pt(p)); pose(p, 'gatherBall', 0.18); sfx('playmaker.catch', p, { v: 0.7 }); label(p, 'NUTMEG', [C.white, C.main]); }
        else if (s === 'pass') { play('pass', pt(e.by), e.by); sfx('playmaker.catch', e.by, { v: 0.7 }); label(e.by, 'NUTMEG PASS', [C.white, C.turq]); }
        else if (s === 'recovered' || s === 'lost' || s === 'loose') { play('lost', atOf(e.at, p)); }
        break;
      case 'playmaker:alleyOop':
        if (s === 'wind') { play('wind', pt(p)); pose(p, 'backboardThrow', 0.3); sfx('playmaker.wind', p, { v: 0.5 }); named(p, 'ALLEY OOP'); }
        else if (s === 'throw') { play('oopThrow', pt(p)); sfx('playmaker.throw', p, { v: 0.7 }); if (e.mate) pose(e.mate, 'point', 0.4); }
        else if (s === 'board') { play('board', atOf(e.at, p)); sfx('playmaker.glass', null, { v: 0.8 }); }
        else if (s === 'rise') { play('rise', pt(e.mate), e.mate); sfx('playmaker.rise', e.mate, { v: 0.6 }); }
        else if (s === 'catch') { play('oopCatch', pt(e.mate), e.mate); pose(e.mate, 'airCatch', 0.24); sfx('playmaker.catch', e.mate, { v: 0.8 }); }
        else if (s === 'slam') { play('slam', pt(e.mate), e.mate); sfx('playmaker.slam', e.mate, { v: 0.9 }); }
        else if (s === 'make') { label(e.by || e.mate || p, 'ALLEY OOP', [C.white, C.turq]); }
        else if (s === 'blocked') play('blocked', pt(e.mate), e.mate);
        else if (s === 'miss') { play('miss', atOf(e.at, p)); }
        break;
      case 'playmaker:pushOff':
        if (s === 'jab') { play('jab', pt(p)); pose(p, 'plantCut', 0.14); sfx('playmaker.jab', p, { v: 0.7 }); named(p, 'PUSH OFF'); }
        else if (s === 'plant') {
          play('plant', pt(p)); sfx('playmaker.push', p, { v: 0.9 });
          for (const q of e.victims || []) { play('stun', pt(q), q); pose(q, 'flinch', 0.5); }
        }
        else if (s === 'pull') { play('pull', pt(p)); drib(p, 'pullback', { dur: 0.26 }); sfx('playmaker.cut', p, { v: 0.6 }); }
        else if (s === 'fade') { play('fade', pt(p)); pose(p, 'aceFade', 0.5); sfx('playmaker.flick', p, { v: 0.8 }); }
        else if (s === 'make') { play('make', atOf(e.at, p), p); sfx('playmaker.swish', p, { v: 0.9 }); label(p, 'PUSH OFF', [C.white, C.fire]); }
        else if (s === 'miss') { play('miss', pt(p)); }
        else if (s === 'blocked') play('blocked', pt(p));
        break;
      case 'playmaker:zone':
        if (s === 'press' && e.on) { play('press', pt(p)); sfx('playmaker.press', p, { v: 0.35 }); }
        break;
      case 'playmaker:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
