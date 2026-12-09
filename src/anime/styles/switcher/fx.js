// SWITCHER presentation (request 11 §25). The clap is the Style:
//   the exchange  at BOTH spots at once: a thin dark-violet compression ring, a sharp white-violet flash, the real
//                 player's snapshot left behind; between them two thin crossing paths
//   Cursed Dash   a dark red-purple trail, his own afterimages, a heavy foot pulse; a small black-white flash where a
//                 man trips
//   the friend    his own puppet tinted violet (play.actors draws it) - nothing drawn here; a violet ring where it
//                 appears
// No creatures, faces, hands or symbols are drawn. Presentation only: nothing here is read by the sim or the AI.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C } from './config.js';
import { rimOf } from '../../play/shoot.js';

const CHEST = 2.8;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineV('switcher.ring', { kind: 'fring', gaps: 4, colors: [C.main, C.deep], core: C.white, life: [0.2, 0.28], size: [0.9, 0.5], sizeCurve: 'easeIn', w: 0.014, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('switcher.flash', { kind: 'flare', colors: [C.white, C.glow], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('switcher.path', { kind: 'streak', colors: [C.white, C.glow, C.main], life: [0.12, 0.18], size: [0.015, 0.02], len: [1.2, 2.0], dir: 'dir', speed: [1, 2], alpha: 'fadeOut', layer: 'air' });
  defineV('switcher.warp', { kind: 'distort', colors: [C.deep], amp: 0.04, orbitR: 0.4, life: [0.16, 0.22], alphaMax: 0.3, alpha: 'bell', layer: 'lower' });
  defineV('switcher.ghost', { kind: 'afterimage', colors: [C.main], life: [0.2, 0.28], alphaMax: 0.45 });
  defineV('switcher.trail', { kind: 'smear', colors: [C.crimson, C.main, C.redBlack], life: [0.2, 0.26], size: [0.05, 0.07], len: [1.4, 2.0], stretch: 0.06, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('switcher.pulse', { kind: 'shock', colors: [C.crimson, C.redBlack], core: C.white, life: [0.16, 0.22], size: [0.8, 1.0], sizeCurve: 'easeOut', w: 0.03, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('switcher.contact', { kind: 'flare', colors: ['#ffffff', '#111111'], core: '#ffffff', life: [0.04, 0.06], size: [0.08, 0.1], alpha: 'spikeFade', flash: true, layer: 'air' });
  defineV('switcher.frag', { kind: 'shard', colors: [C.redBlack, C.main, C.deep], edge: C.white, life: [0.3, 0.42], size: [0.02, 0.035], aspect: [0.3, 0.5], dir: 'radial', speed: [2, 5], up: [1, 2.5], spin: [6, 12], drag: 2, gravity: 4, alpha: 'hold', layer: 'air' });
  defineV('switcher.crack', { kind: 'crack', colors: [C.main], dark: C.redBlack, life: [0.9, 1.2], size: [0.6, 0.8], branches: 4, w: 0.022, alpha: 'hold', layer: 'decal' });
  defineV('switcher.wave', { kind: 'shock', colors: [C.glow, C.main, C.deep], core: C.white, life: [0.3, 0.4], size: [1.6, 2.2], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineMat('switcher.dust', 'dust', { colors: ['#3a2a4a', '#20182a'] });
}

function profile(awake = false) {
  return {
    id: awake ? 'switcher.awake' : 'switcher', blend: 3, restrain: 2.0, style: 'switcher', palette: C, awakened: awake,
    clocks: { fast: 3, med: 0.9, slow: 0.3, slowDepth: 0.12, expand: 0.03 },
    base: {
      outline: { cols: [C.main, awake ? C.glow : C.deep], thick: [0.2, 0.3], pulse: 0.5, protrude: [1, awake ? 2 : 1], alpha: [0.25, awake ? 0.65 : 0.35], add: true },
      tongues: [],
      light: { col: C.main, r: [0.5, awake ? 1.1 : 0.7], k: [0.03, awake ? 0.12 : 0.06] },
    },
    // (q14) aura family ATMOSPHERIC: the TWIN - his own real silhouette echoed behind him as he moves (the friend is
    // always one step away), a low violet mist that trails the motion, a soft violet light. No flames, no tongues.
    family: {
      type: 'atmospheric', front: 0.3,
      ghost: { col: awake ? C.glow : C.main, every: awake ? 0.11 : 0.22, life: 0.26, alpha: awake ? 0.55 : 0.3, minSpeed: awake ? 4 : 7 },
      mist: { n: awake ? [3, 7] : [2, 4], r: [0.8, 1.3], spread: 1.0, col: awake ? C.main : C.deep, density: awake ? [0.25, 0.5] : [0.15, 0.3], drift: 0.7, life: [0.9, 1.6], h: 0.2 },
      smoke: null,
      light: { col: C.glow, r: [0.8, 1.4], k: awake ? [0.05, 0.14] : [0.02, 0.06] },
    },
    states: { idle: 0.3, walk: 0.5, sprint: 0.95, dribble: 0.6, awakened: 0.2, ability: 0.3 },
    comps: [],
    trail: { style: 'thread', joint: 'body', cols: [C.white, C.glow, C.main], core: C.white, edge: C.main, width: 0.05, life: 0.14, minSpeed: 12, maxSpeed: 28, blend: 'normal', k: [0.1, 0.5] },
    motion: { accel: { thr: 30, every: 0.2, acts: [{ v: 'switcher.trail', n: 1, dir: 'with' }] } },
    react: { footPlant: [] },
    impacts: {
      swapAt: [{ v: 'switcher.ring', scale: 1 }, { v: 'switcher.flash', n: 1, z: CHEST }, { v: 'switcher.ghost', n: 1 }, { v: 'switcher.warp', n: 1 }],
      path: [{ v: 'switcher.path', n: 2, dir: 'with', spread: 0.15 }],
      dash: [{ v: 'switcher.pulse', scale: 1 }, { v: 'switcher.trail', n: 3, dir: 'with' }, { v: 'switcher.ghost', n: 1 }, { v: 'switcher.dust', n: 4, z: 0.1 }],
      dashEnd: [{ v: 'switcher.pulse', scale: 0.7 }, { v: 'switcher.dust', n: 3, z: 0.1 }],
      trip: [{ v: 'switcher.contact', n: 1, z: 1 }, { v: 'switcher.frag', n: 4, z: 0.6 }],
      friend: [{ v: 'switcher.ring', scale: 1.2 }, { v: 'switcher.flash', n: 1, z: CHEST }],
      slam: [{ v: 'switcher.crack', scale: 1.2 }, { v: 'switcher.wave', scale: 1.3 }, { v: 'switcher.flash', n: 1, z: 9 }, { v: 'switcher.frag', n: 10, z: 0.5 }, { shake: 0.9 }],
      release: [{ v: 'switcher.flash', n: 1, z: 7 }, { v: 'switcher.path', n: 3, dir: 'with', spread: 0.3 }],
      make: [{ v: 'switcher.ring', scale: 0.9, z: 10 }, { v: 'switcher.flash', n: 1, z: 10 }],
      awaken: [{ v: 'switcher.wave', scale: 1.6 }, { v: 'switcher.flash', n: 1, z: CHEST }, { v: 'switcher.frag', n: 8, z: 0.4 }, { shake: 0.5 }],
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
  const named = (p, text, pal = ['#ffffff', C.main]) => { if (p === anime.player) fx.moveName?.(text, { pal, rim: C.redBlack }); };

  const recs = new Map();
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (layer.styleOf?.(p)?.id !== ID) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('switcher.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'switcher fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    // the exchange: both spots at once, two crossing paths between them
    const clap = (a, b) => {
      if (!a || !b) return;
      const d = Math.atan2(b.y - a.y, b.x - a.x);
      play('swapAt', atOf(a, p)); play('swapAt', atOf(b, p));
      play('path', { x: a.x, y: a.y, z: 1.6, dir: d }); play('path', { x: b.x, y: b.y, z: 2.2, dir: d + Math.PI });
      sfx('switcher.clap', p, { v: 1 });
    };
    switch (e.type) {
      case 'switcher:dash':
        if (s === 'go') { play('dash', atOf(e.at, p, dirOf(e.dir))); named(p, 'CURSED DASH', ['#ffffff', C.crimson]); pose(p, 'lowStance', 0.25); sfx('switcher.dash', p, { v: 1 }); }
        else if (s === 'trip') { play('trip', pt(e.victim), e.victim); label(e.victim, 'TRIPPED', [C.white, C.crimson]); sfx('switcher.trip', e.victim, { v: 0.8 }); }
        else if (s === 'end') play('dashEnd', pt(p));
        break;
      case 'switcher:switch':
        if (s === 'aim') { named(p, 'SWITCH'); pose(p, 'clap', 0.25); }
        else if (s === 'swap') clap(e.from, e.otherFrom);
        break;
      case 'switcher:clap':
        if (s === 'swap') clap(e.from, e.other);
        break;
      case 'switcher:bros':
        if (s === 'run') { named(p, 'BROTHERS'); if (e.friend) play('friend', atOf(e.friend, p)); sfx('switcher.friend', p, { v: 0.8 }); }
        else if (s === 'launch' && e.ok) { play('slam', rimAt(p), null); sfx('switcher.slam', p, { v: 1 }); }
        else if (s === 'score') label(p, `+${e.pts ?? 2}`);
        break;
      case 'switcher:imag':
        if (s === 'run') { named(p, 'IMAGINATION'); if (e.friend) play('friend', atOf(e.friend, p)); sfx('switcher.friend', p, { v: 0.8 }); }
        else if (s === 'release') { play('release', pt(p)); pose(p, 'shootHold', 0.4); }
        else if (s === 'score') { play('make', rimAt(p), null); label(p, `+${e.pts ?? 3}`); }
        break;
      case 'switcher:awaken':
        if (s === 'start') play('awaken', pt(p));
        break;
      default:
    }
  });
  return { off: () => { off?.(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
