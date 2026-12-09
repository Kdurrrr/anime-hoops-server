// CHROLLO presentation (request 11 §19: a supernatural administrator manipulating the rules - black, crimson, deep
// burgundy, dark violet, white-red highlights). Crimson-black streaks and a sharp lateral slash with his own
// afterimages on the Creator's Dribble, red-white stun sparks; a narrow black-red ribbon on the Cut with a small ground
// marker at its start, a red filament and a pressure ring on the Cut Back; the Cloak is a dark tint over his real body
// with a crimson edge, shadow ribbons and torn particles; a false trail on the Snatchback; smoke peeling and a small
// release flash on the Delayed Floater; a thin targeting line and a contact flash on the Intercept; Time Erasure greys
// the screen with a crimson vignette (the slowed bodies keep their trails), small red marks pulse on the marked; Time
// Skip leaves a crimson line and a flash per hop; the Counter keeps a thin black-red outline and fractures on a
// counter; Creator's Secret opens a small page list of the Styles (the unavailable ones dimmed) and pulls the chosen
// Style's colours into him. Presentation only: nothing here is read by the sim, the AI or the rules.
import { defineV } from '../../fx/prims.js';
import { defineMat } from '../../fx/materials.js';
import { ID, PALETTE as C, STATUS } from './config.js';
import { rimOf } from '../../play/shoot.js';

const CHEST = 2.8, HAND = 3.6;
let DEFINED = false;
function defineAll() {
  if (DEFINED) return; DEFINED = true;
  defineMat('chrollo.mote', 'ember', { colors: [C.main, C.burgundy, C.white], up: [0.4, 1.0] });
  defineMat('chrollo.spark', 'spark', { colors: [C.white, C.main, C.red], speed: [3, 8] });
  defineMat('chrollo.bolt', 'lightning', { colors: [C.main, C.burgundy, C.white] });
  defineMat('chrollo.smoke', 'smoke', { colors: [C.ink, C.burgundy, C.violet] });
  defineV('chrollo.ring', { kind: 'fring', gaps: 3, colors: [C.main, C.burgundy, C.ink], core: C.white, life: [0.22, 0.3], size: [0.5, 0.65], sizeCurve: 'easeOutCubic', w: 0.02, spin: [0.6, 1.0], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('chrollo.mark', { kind: 'fring', gaps: 6, colors: [C.red, C.main], core: C.white, life: [0.3, 0.4], size: [0.32, 0.4], sizeCurve: 'fadeOut', w: 0.018, spin: [1.5, 2.2], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('chrollo.pulse', { kind: 'shock', colors: [C.main, C.burgundy, C.ink], core: C.white, life: [0.24, 0.32], size: [1.0, 1.3], sizeCurve: 'easeOut', w: 0.032, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('chrollo.wave', { kind: 'shock', colors: [C.burgundy, C.main, C.violet], core: C.white, life: [0.4, 0.5], size: [2.4, 3.0], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('chrollo.squeeze', { kind: 'shock', colors: [C.ink, C.main], core: C.white, life: [0.12, 0.16], size: [1.0, 1.0], sizeCurve: 'fadeOut', w: 0.03, alpha: 'fadeIn', layer: 'groundAura' });
  defineV('chrollo.flare', { kind: 'flare', colors: [C.white, C.main], core: '#ffffff', life: [0.05, 0.08], size: [0.14, 0.2], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('chrollo.frag', { kind: 'shard', colors: [C.ink, C.burgundy, C.main], edge: C.white, life: [0.35, 0.5], size: [0.02, 0.035], aspect: [0.3, 0.5], speed: [0.8, 2], up: [1.5, 3], spin: [3, 6], drag: 1.5, gravity: 2, alpha: 'bell', layer: 'air' });
  defineV('chrollo.chip', { kind: 'shard', colors: [C.ink, C.burgundy], edge: C.main, life: [0.3, 0.45], size: [0.025, 0.04], aspect: [0.3, 0.5], speed: [2, 4.5], up: [1.5, 3], spin: [6, 12], drag: 2, gravity: 5, alpha: 'hold', layer: 'air' });
  defineV('chrollo.streak', { kind: 'smear', colors: [C.main, C.ink], life: [0.12, 0.16], size: [0.05, 0.07], len: [1.3, 1.9], stretch: 0.05, alphaMax: 0.75, alpha: 'fadeOut', layer: 'lower' });
  defineV('chrollo.slash', { kind: 'smear', colors: [C.white, C.main, C.red], life: [0.08, 0.12], size: [0.03, 0.045], len: [1.4, 2.0], stretch: 0.04, alphaMax: 0.9, alpha: 'fadeOutFast', layer: 'air' });
  defineV('chrollo.ribbon', { kind: 'smear', colors: [C.ink, C.burgundy, C.main], life: [0.2, 0.26], size: [0.08, 0.11], len: [1.0, 1.4], stretch: 0.05, alphaMax: 0.6, alpha: 'fadeOut', layer: 'lower' });
  defineV('chrollo.filament', { kind: 'arc', colors: [C.main, C.red, C.white], life: [0.25, 0.35], size: [0.4, 0.7], span: 1.4, w: 0.012, spin: [3, 5], alpha: 'bell', layer: 'air' });
  defineV('chrollo.orbit', { kind: 'orbit', symbol: 'diamond', orbitR: 0.55, orbit: 2.4, colors: [C.main, C.burgundy, C.ink], core: C.white, life: [0.5, 0.7], size: [0.02, 0.03], space: 'local', spawn: { z: [1.2, 3.2] }, alpha: 'bell', blend: 'add', layer: 'bodyAura', rot: [0, 6.28] });
  defineV('chrollo.ghost', { kind: 'afterimage', colors: [C.main], life: [0.2, 0.28], alphaMax: 0.45 });
  defineV('chrollo.warp', { kind: 'distort', colors: [C.burgundy], amp: 0.05, orbitR: 0.4, life: [0.3, 0.4], alphaMax: 0.3, alpha: 'bell', layer: 'lower' });
  defineV('chrollo.crack', { kind: 'crack', colors: [C.main], dark: C.ink, life: [0.8, 1.1], size: [0.45, 0.6], branches: 4, w: 0.02, alpha: 'hold', layer: 'decal' });
  defineV('chrollo.field', { kind: 'shock', colors: [C.ink, C.burgundy, C.main], core: C.white, life: [0.5, 0.6], size: [2.6, 3.0], sizeCurve: 'easeOut', w: 0.035, fill: true, alpha: 'heavy', layer: 'groundAura', cine: true });
}

function profile(awake = false) {
  return {
    id: awake ? 'chrollo.awake' : 'chrollo', blend: 3, restrain: 1.6, style: 'chrollo', palette: C, awakened: awake,
    clocks: { fast: 4, med: 1.0, slow: 0.3, slowDepth: 0.14, expand: 0.03 },
    base: {
      outline: { cols: [C.burgundy, awake ? C.main : C.ink], thick: [0.2, 0.35], pulse: 0.6, protrude: [1, awake ? 2 : 1], alpha: [0.3, awake ? 0.8 : 0.45], add: false },
      tongues: [],
      light: { col: awake ? C.main : C.burgundy, r: [0.6, awake ? 1.3 : 0.8], k: [0.04, awake ? 0.14 : 0.06] },
    },
    // (q14) the SPATIAL family: thin time seams opening and closing in the air round him (a page torn in the picture),
    // one at rest, three awakened; a slow stepped clock of 12 ticks at his feet (marks). Idle low, awakened high.
    family: { type: 'spatial', seams: awake ? [2, 4] : [0, 1], seamLen: [1.0, awake ? 2.2 : 1.2], curve: 0.15, life: [0.6, 1.1], r: 1.2, h: [0.35, 1.1], open: awake ? 4 : 2, refract: awake ? 2 : 0, refractR: 0.5, layers: 1, sides: 0, spin: 0.05, fill: 0.08, compress: 0.1, cols: ['#ffe6f0', C.ink, '#ff3ca0'], front: 0.5 },
    states: { idle: 0.3, walk: 0.4, sprint: 0.65, dribble: 0.5, awakened: 0.5 },
    comps: [
      { type: 'marks', n: 12, r: 0.62, len: 0.06, spin: awake ? 0.08 : 0.03, col: awake ? '#b98ae8' : C.burgundy, shape: 'tick' },
      { type: 'emit', def: 'chrollo.mote', rate: [0.3, awake ? 3 : 1], at: 'feet', clock: 'slow' },
      { type: 'emit', def: 'chrollo.orbit', rate: [0.1, awake ? 1.2 : 0.3], at: 'body', clock: 'slow' },
    ],
    trail: { style: 'thread', joint: 'body', cols: ['#ffe6f0', '#b98ae8', C.violet], core: C.white, width: 0.06, life: 0.14, minSpeed: 10, maxSpeed: 24, k: [0.1, 0.6] },
    motion: { accel: { thr: 30, every: 0.16, acts: [{ v: 'chrollo.streak', n: 1, dir: 'with' }] } },
    react: { footPlant: [{ v: 'chrollo.mote', n: 1, z: 0.1 }] },
    impacts: {
      drib: [{ v: 'chrollo.streak', n: 2, dir: 'with' }, { v: 'chrollo.chip', n: 4, z: 0.2 }, { v: 'chrollo.ghost', n: 1 }],
      side: [{ v: 'chrollo.slash', n: 2, dir: 'with' }, { v: 'chrollo.ghost', n: 1 }, { v: 'chrollo.chip', n: 3, z: 0.2 }],
      wide: [{ v: 'chrollo.wave', scale: 0.7 }, { v: 'chrollo.spark', n: 4, z: CHEST }],
      stun: [{ v: 'chrollo.flare', n: 1, z: CHEST }, { v: 'chrollo.spark', n: 6, z: CHEST }, { v: 'chrollo.ring', scale: 0.45, z: 0.15 }],
      cut: [{ v: 'chrollo.ribbon', n: 2, dir: 'with' }, { v: 'chrollo.mark', scale: 0.8, z: 0.05 }, { v: 'chrollo.frag', n: 3, z: 0.5 }],
      cutEnd: [{ v: 'chrollo.flare', n: 1, z: CHEST }],
      clap: [{ v: 'chrollo.squeeze', scale: 0.8 }, { v: 'chrollo.filament', n: 2, z: CHEST }],
      back: [{ v: 'chrollo.pulse', scale: 0.9 }, { v: 'chrollo.spark', n: 6, z: CHEST }, { v: 'chrollo.ghost', n: 1 }],
      cloak: [{ v: 'chrollo.squeeze', scale: 0.9 }, { v: 'chrollo.ring', scale: 0.7 }, { v: 'chrollo.frag', n: 6, z: 1.2 }, { v: 'chrollo.warp', n: 1 }],
      cloakTick: [{ v: 'chrollo.ribbon', n: 1, dir: 'with' }, { v: 'chrollo.frag', n: 2, z: 1.4 }],
      snatch: [{ v: 'chrollo.streak', n: 3, dir: 'against' }, { v: 'chrollo.ghost', n: 1 }, { v: 'chrollo.chip', n: 3, z: 0.3 }],
      peel: [{ v: 'chrollo.frag', n: 6, z: 1.6 }, { v: 'chrollo.ring', scale: 0.5, z: HAND }],
      release: [{ v: 'chrollo.flare', n: 1, z: HAND + 4 }, { v: 'chrollo.spark', n: 5, z: HAND + 4 }],
      make: [{ v: 'chrollo.pulse', scale: 0.9, z: 10 }, { v: 'chrollo.spark', n: 7, z: 10 }],
      lock: [{ v: 'chrollo.filament', n: 1, z: HAND }, { v: 'chrollo.streak', n: 2, dir: 'with' }],
      icpt: [{ v: 'chrollo.flare', n: 1, z: HAND }, { v: 'chrollo.spark', n: 7, z: HAND }, { v: 'chrollo.ring', scale: 0.5, z: HAND }],
      erase: [{ v: 'chrollo.field' }, { v: 'chrollo.wave', scale: 1.4 }, { v: 'chrollo.frag', n: 10, z: 0.6 }, { shake: 0.4 }],
      mark: [{ v: 'chrollo.mark', scale: 1, z: 0.1 }, { v: 'chrollo.spark', n: 4, z: CHEST }],
      markTick: [{ v: 'chrollo.mark', scale: 0.8, z: 0.1 }],
      hop: [{ v: 'chrollo.flare', n: 1, z: CHEST }, { v: 'chrollo.ghost', n: 1 }, { v: 'chrollo.pulse', scale: 0.6 }],
      hopFrom: [{ v: 'chrollo.squeeze', scale: 0.7 }, { v: 'chrollo.streak', n: 2, dir: 'with' }],
      counterOn: [{ v: 'chrollo.ring', scale: 0.8 }, { v: 'chrollo.orbit', n: 4 }],
      counterTick: [{ v: 'chrollo.ring', scale: 0.55, z: 0.1 }],
      counter: [{ v: 'chrollo.flare', n: 1, z: CHEST }, { v: 'chrollo.wave', scale: 0.8 }, { v: 'chrollo.frag', n: 8, z: 1.4 }, { shake: 0.5 }],
      secret: [{ v: 'chrollo.ring', scale: 1.0 }, { v: 'chrollo.orbit', n: 6 }, { v: 'chrollo.mote', n: 8, z: 0.5 }],
      take: [{ v: 'chrollo.pulse', scale: 1.1 }, { v: 'chrollo.flare', n: 1, z: CHEST }, { v: 'chrollo.spark', n: 10, z: CHEST }],
      fade: [{ v: 'chrollo.ghost', n: 1 }, { v: 'chrollo.streak', n: 2, dir: 'against' }],
      zone: [{ v: 'chrollo.ring', scale: 0.9 }, { v: 'chrollo.mote', n: 8, z: 0.4 }],
      awaken: [{ v: 'chrollo.field' }, { v: 'chrollo.wave', scale: 1.5 }, { v: 'chrollo.crack', scale: 1.1 }, { v: 'chrollo.frag', n: 14, z: 0.4 }, { shake: 0.7 }],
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
  const named = (p, text) => { if (p === anime.player) fx.moveName?.(text, { pal: ['#ffffff', C.main], rim: C.ink }); };
  const toast = (p, text) => { if (p === anime.player) fx.toast?.(text); };
  let grade = null;
  const gradeOff = () => { for (const g of grade || []) try { g?.end?.(); } catch { /* */ } grade = null; };

  const recs = new Map(), tick = new Map();
  const has = (q, id) => (q.anime?.statuses || []).some((s) => s.id === id);
  function sync() {
    if (!v3) return;
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (layer.styleOf?.(p)?.id !== ID) { if (r) { r.A?.detach?.(); recs.delete(p); } continue; }
      const awake = !!p.anime?.awaken?.active;
      if (!r || r.A?.alive === false || r.awake !== awake) { r?.A?.detach?.(); r = { A: v3.aura(p, awake ? PROFA : PROF, 'hint', { observerVisible: (q) => vis(q) }), awake }; recs.set(p, r); }
      const running = (layer.abilities.running(p) || []).some((x) => x.ab.id.startsWith('chrollo.') && !x.free);
      r.A.setLevel(awake ? 'awakened' : running || has(p, STATUS.cloak) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.A?.detach?.(); recs.delete(p); }
    // the slow pulses: the orb's ribbons, the red marks, the counter's outline
    const now = layer.now?.() ?? 0;
    for (const q of anime.world.athletes) {
      const k = has(q, STATUS.cloak) ? ['cloakTick', 0.18] : has(q, STATUS.mark) ? ['markTick', 0.5] : has(q, STATUS.counter) ? ['counterTick', 0.9] : null;
      if (!k) { tick.delete(q); continue; }
      if (now - (tick.get(q) ?? -1) < k[1] || !vis(q)) continue;
      tick.set(q, now);
      try { v3.play?.(PROF.impacts[k[0]], pt(q), q); } catch { /* (v3 without play) */ }
    }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'chrollo fx sync'); } });

  const off = v3?.cues?.register?.(ID, (e, cx) => {
    const p = e.who, s = e.stage, I = PROF.impacts;
    const play = (name, at, who = p) => { if (at && I[name]) cx.play(I[name], at, who); };
    switch (e.type) {
      case 'chrollo:drib':
        if (s === 'go') { play('drib', atOf(e.at, p, dirOf(e.dir))); named(p, "CREATOR'S DRIBBLE"); sfx('chrollo.snap', p, { v: 0.9 }); }
        else if (s === 'stun' && e.first && e.n) play('wide', pt(p));
        else if (s === 'side') { play('side', atOf(e.at, p, dirOf(e.dir))); sfx('chrollo.swish', p, { v: 0.9 }); }
        break;
      case 'chrollo:stun':
        if (s === 'hit') { play('stun', pt(e.victim), e.victim); label(e.victim, 'STUNNED', [C.white, C.red]); sfx('chrollo.stun', e.victim, { v: 0.8 }); }
        break;
      case 'chrollo:cut':
        if (s === 'go') { play('cut', atOf(e.at, p, dirOf(e.dir))); named(p, "CREATOR'S CUT"); sfx('chrollo.tear', p, { v: 0.9 }); }
        break;
      case 'chrollo:back':
        if (s === 'clap') { play('clap', pt(p)); named(p, 'CUT BACK'); pose(p, 'clap', 0.2); sfx('chrollo.clap', p, { v: 1 }); }
        else if (s === 'appear') { play('hopFrom', atOf(e.from, p)); play('back', pt(p)); }
        break;
      case 'chrollo:cloak':
        if (s === 'wrap') { named(p, 'CREATOR CLOAK'); sfx('chrollo.hum', p, { v: 0.9 }); }
        else if (s === 'on') play('cloak', pt(p));
        else if (s === 'off') play('peel', pt(p));
        break;
      case 'chrollo:snatch':
        if (s === 'snap') { play('snatch', atOf(e.at, p, dirOf(e.dir))); named(p, 'SNATCHBACK'); sfx('chrollo.suck', p, { v: 1 }); label(p, 'NEXT DRIBBLE+', [C.white, C.main]); }
        break;
      case 'chrollo:float':
        if (s === 'peel') { play('peel', pt(p)); named(p, 'DELAYED FLOATER'); pose(p, 'calmShot', 0.6); sfx('chrollo.hold', p, { v: 0.8 }); }
        else if (s === 'release') { play('release', pt(p)); sfx('chrollo.release', p, { v: 0.9 }); }
        else if (s === 'make') play('make', rimAt(p), null);
        break;
      case 'chrollo:icpt':
        if (s === 'lock') { play('lock', atOf(e.at, p)); named(p, 'CREATOR INTERCEPT'); }
        else if (s === 'catch') { play('icpt', pt(p)); sfx('chrollo.catch', p, { v: 1 }); }
        else if (s === 'miss') toast(p, 'MISSED');
        break;
      case 'chrollo:erase':
        if (s === 'snap') { named(p, 'TIME ERASURE'); pose(p, 'handsUpWide', 0.4); sfx('chrollo.erase', p, { v: 1 }); }
        else if (s === 'on') {
          play('erase', pt(p));
          gradeOff();
          try { grade = [fx.screen?.('mono', { life: e.dur ?? 5, in: 0.2, out: 0.3, a: 0.55 }), fx.screen?.('vignette', { life: e.dur ?? 5, in: 0.2, out: 0.3, a: 0.5, col: C.burgundy })]; } catch { grade = null; }
        }
        else if (s === 'mark') { play('mark', pt(e.victim), e.victim); label(e.victim, 'MARKED', [C.white, C.red]); sfx('chrollo.tick', e.victim, { v: 0.9 }); }
        else if (s === 'end') gradeOff();
        break;
      case 'chrollo:skip':
        if (s === 'go') { named(p, 'TIME SKIP'); gradeOff(); }
        else if (s === 'hop') { play('hopFrom', atOf(e.from, p)); play('hop', pt(p)); sfx('chrollo.skip', p, { v: 1 }); }
        break;
      case 'chrollo:counter':
        if (s === 'on') { play('counterOn', pt(p)); named(p, 'CREATOR COUNTER'); sfx('chrollo.hum', p, { v: 0.7 }); }
        else if (s === 'steal' || s === 'block') { play('counter', pt(p)); label(p, e.msg, [C.white, C.main]); toast(p, e.msg); sfx('chrollo.counter', p, { v: 1 }); }
        break;
      case 'chrollo:secret':
        if (s === 'open') {
          play('secret', pt(p)); named(p, "CREATOR'S SECRET"); sfx('chrollo.page', p, { v: 1 });
          // the page list: every documented choice, the missing ones marked unavailable
          if (p === anime.player) for (const [i, c] of (e.offered || []).entries()) fx.label?.(`${c.id.toUpperCase()}${c.ok ? (c.id === e.pick ? ' <' : '') : ' (N/A)'}`, p.pos.x, p.pos.y, 9 + i * 1.6, { pal: c.ok ? [C.white, c.id === e.pick ? C.main : C.burgundy] : ['#8a7a80', C.ink], follow: p, life: 1.2 });
        }
        else if (s === 'take') { play('take', pt(p)); label(p, e.style || e.pick, [C.white, e.palette?.main || C.main]); sfx('chrollo.chord', p, { v: 1 }); }
        break;
      case 'chrollo:fade':
        play('fade', atOf(e.from, p));
        break;
      case 'chrollo:zone':
        if (s === 'on') play('zone', pt(p));
        break;
      case 'chrollo:awaken':
        if (s === 'start') { play('awaken', pt(p)); sfx('chrollo.pulse', p, { v: 1 }); }
        else if (s === 'end') gradeOff();
        break;
      default:
    }
  });
  return { off: () => { off?.(); gradeOff(); for (const r of recs.values()) r.A?.detach?.(); recs.clear(); } };
}
