// AIR presentation (request 13 s.8 "Visual identity"; docs/anime/air.md): crimson, white, charcoal, metallic gold. A
// clean, controlled look - thin crimson edges and white streaks that rise off him (grace, lift), never fire. Every move
// is drawn from the 'air:*' events (exact sim positions) through the cue registry (v3.cues.register('air', ...)), so a
// borrowed Air move draws Air's effects with the right overlay. Presentation only: nothing here is read by the sim.
import { ID, PALETTE as C } from './config.js';
import { defineV } from '../../fx/prims.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const HAND = 1.9, HEAD = 3.4, CHEST = 2.6;
let defined = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('air.mote', { kind: 'spark', colors: ['#ffffff', C.white, C.pink], core: '#ffffff', life: [0.2, 0.4], size: [0.02, 0.04], speed: [0.1, 0.4], up: [1.5, 3], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('air.lift', { kind: 'streak', colors: [C.white, C.pink, C.crimson], life: [0.14, 0.26], len: [0.35, 0.7], speed: [3, 6], up: [4, 8], dir: 'radial', alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('air.edge', { kind: 'dspark', colors: [C.white, C.crimson], life: [0.1, 0.2], size: [0.02, 0.035], speed: [0.4, 1.2], up: [1, 3], drag: 2, stretch: 0.06, alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('air.press', { kind: 'shock', colors: [C.crimson, C.deep], core: C.white, life: [0.26, 0.32], size: [0.9, 1.1], sizeCurve: 'easeOut', w: 0.04, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('air.ring', { kind: 'fring', gaps: 8, colors: [C.white, C.pink, C.crimson], core: '#ffffff', life: [0.3, 0.38], size: [0.9, 1.1], sizeCurve: 'easeOutCubic', w: 0.025, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('air.shock', { kind: 'shock', colors: [C.white, C.pink, C.crimson, C.deep], core: '#ffffff', life: [0.4, 0.5], size: [2.6, 3.2], sizeCurve: 'easeOutCubic', w: 0.06, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('air.flash', { kind: 'flare', colors: ['#ffffff', C.pink], core: '#ffffff', life: [0.08, 0.12], size: [0.3, 0.4], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('air.gold', { kind: 'flare', colors: ['#fff0b5', C.gold], core: '#ffffff', life: [0.12, 0.18], size: [0.3, 0.45], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('air.goldSpark', { kind: 'spark', colors: ['#ffffff', '#fff0b5', C.gold], life: [0.25, 0.45], size: [0.02, 0.04], speed: [0.6, 1.6], up: [2, 5], gravity: 6, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('air.slam', { kind: 'streak', colors: ['#ffffff', C.pink, C.crimson], life: [0.12, 0.2], len: [0.8, 1.4], speed: [8, 14], dir: 'with', spread: 0.25, up: [-6, -3], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('air.frame', { kind: 'poly', sides: 4, colors: ['#ffffff', C.white], life: [0.3, 0.4], size: [0.45, 0.5], sizeCurve: 'easeOut', spin: [0, 0], w: 0.02, alpha: 'holdIn', layer: 'air', essential: true });
  defineV('air.stun', { kind: 'fring', gaps: 5, colors: [C.white, C.crimson], core: '#ffffff', life: [0.4, 0.5], size: [0.45, 0.55], w: 0.02, spin: [1.5, 2.5], alpha: 'fadeOut', layer: 'air' });
  defineV('air.dust', { kind: 'smoke', colors: ['#8a8a9a', '#3a3a48'], life: [0.35, 0.6], size: [0.25, 0.45], speed: [0.6, 1.6], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('air.ghost', { kind: 'afterimage', colors: [C.crimson], life: [0.25, 0.35], alphaMax: 0.6 });
}

// the aura on every AIR wearer: a thin crimson-and-white edge, white motes and short lift streaks; the awakened form
// adds gold (the champion's colour) and a slow dashed ring
function auraProfile(awake) {
  const P = {
    id: awake ? 'air.awake' : 'air', blend: 3, restrain: 1.4, style: 'air', palette: C, awakened: awake,
    clocks: { fast: 8, med: 1.3, slow: 0.1, slowDepth: 0.14, expand: 0.06 },
    base: {
      outline: { cols: [C.charcoal, C.crimson], thick: [0.2, awake ? 0.7 : 0.5], pulse: 0.9, protrude: [1, awake ? 6 : 4], alpha: [0.5, 1], add: true },
      tongues: [],
      light: { col: C.crimson, r: [1, 1.8], k: [0.08, 0.3] },
    },
    // (q14) the aura FAMILY: air, not fire - a low white haze of moving air at the feet, a thin crimson-white
    // flicker (the tongue is gone), light; it barely leans (bendGain) because he floats rather than pushes
    family: [
      { type: 'atmospheric', mist: { n: [3, awake ? 7 : 5], r: [0.6, awake ? 1.2 : 0.9], spread: 1.0, col: '#e4e4f0', density: [0.15, awake ? 0.4 : 0.28], drift: 1.4, life: [0.6, 1.1], h: 0.15 }, smoke: null, light: { col: C.white, r: [0.9, 1.3], k: [0.04, awake ? 0.14 : 0.08] }, ghost: { col: C.crimson, every: 0.1, life: 0.3, alpha: 0.35, minSpeed: 6 } },
    ],
    states: { idle: 0.25, walk: 0.4, sprint: 0.9, dribble: 0.55, ability: 0.4, awakened: 0.2 },
    bendGain: 0.35,
    comps: [
      { type: 'pressureDisc', r: [0.55, 0.85], col: C.charcoal, col2: C.deep, density: [0.25, 0.5] },
      { type: 'emit', def: 'air.mote', rate: [3, 14], at: 'body', clock: 'med' },
      { type: 'emit', def: 'air.edge', rate: [1, 6], at: 'shoulders', clock: 'fast' },
      { type: 'emit', def: 'air.lift', rate: [0, 3], at: 'feet', minK: 0.4, speedRate: 1 },
    ],
    trail: { style: 'blade', joint: 'body', cols: ['#ffffff', C.white, C.pink, C.crimson], core: '#ffffff', width: 0.14, life: 0.26, minSpeed: 4, maxSpeed: 10, k: [0.3, 1] },
    motion: {
      rise: { thr: 3, every: 0.08, acts: [{ v: 'air.lift', n: 3, z: 0.4 }, { v: 'air.mote', n: 2, z: 1.2 }] },
      tear: { thr: 2.6, minSpeed: 7, every: 0.2, acts: [{ v: 'air.ghost', n: 1 }, { v: 'air.edge', n: 3, z: 0.6 }] },
    },
    react: {
      takeoff: [{ v: 'air.ring', scale: 0.7 }, { v: 'air.lift', n: 5 }],
      land: [{ v: 'air.press', scale: 0.7 }, { v: 'air.dust', n: 2 }],
    },
    impacts: {},
  };
  if (awake) P.comps.push(
    { type: 'emit', def: 'air.goldSpark', rate: [1, 4], at: 'body', clock: 'med' },
    { type: 'ring', period: 1.3, n: 1, r0: 0.6, r1: [1.1, 1.4], w: 0.03, col: C.gold, alpha: [0.3, 0.7] },
  );
  return P;
}
// the trophy prop: a small gold cup with two handles on a charcoal base (a clean pixel object)
function drawTrophy(c, x, y, pr, { t }) {
  const gold = pr.col || C.gold, hi = pr.col2 || '#ffffff', s = Math.max(1, Math.round((pr.h ?? 1.2) * 3));
  const top = y - s * 4;
  c.fillStyle = C.charcoal; c.fillRect(x - s * 2, y - s, s * 4, s);
  c.fillStyle = gold; c.fillRect(x - s, y - s * 2, s * 2, s);
  c.fillRect(x - Math.max(1, s >> 1), y - s * 3, Math.max(1, s), s);
  c.fillRect(x - s * 2, top, s * 4, s * 2);
  c.fillRect(x - s * 3, top, s, Math.max(1, s));
  c.fillRect(x + s * 2, top, s, Math.max(1, s));
  c.fillRect(x - s * 3, top + s, Math.max(1, s >> 1) || 1, s);
  c.fillRect(x + s * 3 - 1, top + s, Math.max(1, s >> 1) || 1, s);
  // a glint that runs across the cup
  const gx = Math.round(x - s * 2 + ((t * 3) % 1) * s * 4);
  c.fillStyle = hi; c.fillRect(gx, top, 1, s * 2);
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  registerUlt(ID, ULT_KIT, { impactFrames: false });
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isAir = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };
  const offProp = fx.v4?.registerProp?.('air.trophy', drawTrophy) || null;

  // ------------------------------------------------------------ the aura on every AIR wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isAir(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'air.flight';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('air.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'air fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map();
  const ghostOn = (p, col, dur) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every: 0.05, life: 0.3, alpha: 0.5, dur })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  const flights = new Map();          // zone wearers -> emitter

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'air:fadeaway':
        if (S === 'fake') { try { v3.falseSilhouette(p, Math.atan2(e.dir.y, e.dir.x), { col: C.crimson, dist: 0.9, life: 0.3, alpha: 0.55, def: 'air.edge' }); } catch { /* */ } sfx('air.fake', p, { v: 0.5 }); }
        else if (S === 'plant') {
          cx.play([{ v: 'air.press' }, { v: 'air.dust', n: 3 }], A);
          if (e.victim && e.stunned) cx.play([{ v: 'air.stun', n: 1, z: HEAD + 0.4 }, { v: 'air.edge', n: 6, z: CHEST }], pt(e.victimAt), e.victim);
          sfx('air.plant', p, { v: 0.6 });
        } else if (S === 'rise') { ghostOn(p, C.crimson, 0.6); cx.play([{ v: 'air.ring', scale: 0.8 }, { v: 'air.lift', n: 6 }], A); sfx('air.rise', p, { v: 0.6 }); }
        else if (S === 'release') { cx.play([{ v: 'air.flash', n: 1, z: HEAD }, { v: 'air.edge', n: 5, z: HEAD }]); }
        else if (S === 'score') { ghostOff(p); sfx('air.swish', p, { v: 0.6 }); }
        else if (S === 'blocked') ghostOff(p);
        break;
      case 'air:dribble':
        if (S === 'step' || S === 'cross') { ghostOn(p, S === 'step' ? C.white : C.crimson, 0.18); cx.play([{ v: 'air.edge', n: 3, z: 0.4 }], A); sfx('air.step', p, { v: 0.5 }); }
        else if (S === 'plant') {
          cx.play([{ v: 'air.press', scale: 1.1 }, { v: 'air.dust', n: 4 }, { v: 'air.flash', n: 1, z: 0.3 }], A);
          if (e.victim && e.ankle) cx.play([{ v: 'air.stun', n: 1, z: HEAD }, { v: 'air.edge', n: 8, z: 1 }], pt(e.victimAt), e.victim);
          sfx('air.plant', p, { v: 0.8 });
        } else if (S === 'dash') { ghostOn(p, C.crimson, DRIB_GHOST); v3.speedLines(pt(p.pos, 1.2), { dir: Math.atan2(e.dir.y, e.dir.x), n: 6, col: C.crimson, core: '#ffffff' }); sfx('air.dash', p, { v: 0.7 }); }
        break;
      case 'air:freeze':
        if (S === 'freeze') {
          // the stopped moment: a white square frame round the ball, the court flickers once (screen invert, gentle)
          cx.play([{ v: 'air.frame', n: 1 }, { v: 'air.flash', n: 1 }], pt(e.ball));
          cx.play([{ v: 'air.frame', n: 1, scale: 1.6 }], pt(e.shooterAt, HEAD), e.shooter);
          sfx('air.freeze', p, { v: 0.8 });
        } else if (S === 'rise') { ghostOn(p, C.white, 0.6); cx.play([{ v: 'air.ring' }, { v: 'air.lift', n: 8 }], A); sfx('air.rise', p, { v: 0.8 }); }
        else if (S === 'block') {
          const at = { ...pt(e.ball), dir: Math.atan2(e.vel.vy, e.vel.vx) };
          cx.play([{ v: 'air.flash', n: 1 }, { v: 'air.slam', n: 7 }, { v: 'air.edge', n: 10 }], at);
          if (e.shooter && e.stunned) cx.play([{ v: 'air.stun', n: 1, z: HEAD + 0.4 }], pt(e.shooterAt), e.shooter);
          v3.speedLines(at, { dir: at.dir, n: 8, col: '#ffffff', core: C.crimson });
          sfx('air.block', p, { v: 1 });
        } else if (S === 'whiff') { ghostOff(p); cx.play([{ v: 'air.dust', n: 2 }], A); sfx('air.whiff', p, { v: 0.4 }); }
        else if (S === 'land') { ghostOff(p); cx.play([{ v: 'air.press', scale: 0.7 }], A); }
        break;
      case 'air:flyingDunk':
        if (S === 'gather') { cx.play([{ v: 'air.press' }, { v: 'air.goldSpark', n: 4, z: 0.3 }], A); sfx('air.plant', p, { v: 0.6 }); }
        else if (S === 'takeoff' || S === 'leap') { ghostOn(p, C.gold, 1.2); cx.play([{ v: 'air.shock', scale: 0.5 }, { v: 'air.lift', n: 10 }, { v: 'air.goldSpark', n: 8, z: 0.6 }], A); sfx('air.rise', p, { v: 1 }); }
        else if (S === 'catch') { cx.play([{ v: 'air.gold', n: 1 }, { v: 'air.goldSpark', n: 6 }], A); sfx('air.catch', p, { v: 0.7 }); }
        else if (S === 'rim') { cx.play([{ v: 'air.gold', n: 1, z: 6 }, { v: 'air.goldSpark', n: 12, z: 6 }]); }
        else if (S === 'score') { ghostOff(p); sfx('air.chime', p, { v: 0.9 }); }
        else if (S === 'miss' || S === 'kept' || S === 'blocked') ghostOff(p);
        break;
      case 'air:trophy':
        if (S === 'show') { cx.play([{ v: 'air.gold', n: 1, z: HAND + 0.6 }, { v: 'air.goldSpark', n: 8, z: HAND + 0.6 }]); sfx('air.chime', p, { v: 0.6 }); }
        else if (S === 'reach' && e.victim) cx.play([{ v: 'air.edge', n: 4, z: HAND }], pt(e.victimAt), e.victim);
        else if (S === 'take') { cx.play([{ v: 'air.ring' }, { v: 'air.goldSpark', n: 10, z: HAND }]); ghostOn(p, C.gold, 0.25); sfx('air.snatch', p, { v: 0.8 }); }
        break;
      case 'air:flight':
        if (S === 'on') { cx.play([{ v: 'air.shock', scale: 0.6 }, { v: 'air.lift', n: 12 }], A); sfx('air.rise', p, { v: 0.6 }); }
        else if (S === 'fade') { ghostOn(p, C.white, 0.5); cx.play([{ v: 'air.lift', n: 6 }], A); }
        break;
      default: break;
    }
  });
  const DRIB_GHOST = 0.3;

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `air fx ${type}`); } });
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('air.chime', e.who, { v: 0.7 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('air.') && e.who?.isPlayer) sfx('air.whiff', e.who, { v: 0.35 }); }),
    // FLIGHT on anyone who wears it: white lift streaks at the feet while it lasts
    on('zone:on', (e) => { if (e.who && e.zone?.id === 'air.flight' && !flights.has(e.who)) { try { flights.set(e.who, v2.emitter?.('air.lift', e.who, 3)); } catch { /* */ } } }),
    on('zone:off', (e) => { const em = e.who && flights.get(e.who); if (em !== undefined) { try { em?.stop?.(); } catch { /* */ } flights.delete(e.who); } }),
  ];
  sync();
  return { recs, off: () => { offCues(); offProp?.(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); for (const em of flights.values()) { try { em?.stop?.(); } catch { /* */ } } flights.clear(); } };
}
void HAND;
