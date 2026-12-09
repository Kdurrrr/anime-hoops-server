// KING presentation (request 13 s.9 "Visual identity"; docs/anime/king.md): royal gold, dark purple, white, black,
// amber. Not Air's grace: FORCE - heavy gold pressure waves along the floor, thick gold run trails with a purple
// shadow under them, angular gold fragments, compact gold contact flashes. Every move is drawn from the 'king:*'
// events (exact sim positions) through the cue registry (v3.cues.register('king', ...)). Presentation only: nothing
// here is read by the sim.
import { ID, PALETTE as C } from './config.js';
import { defineV } from '../../fx/prims.js';
import { registerUlt } from '../../live/ult.js';
import { ULT_KIT } from './live.js';

const HAND = 1.9, HEAD = 3.4, CHEST = 2.6;
let defined = false, ultOn = false;
function defineAll() {
  if (defined) return;
  defined = true;
  defineV('king.mote', { kind: 'spark', colors: ['#ffffff', C.light, C.gold], core: '#ffffff', life: [0.25, 0.45], size: [0.02, 0.04], speed: [0.1, 0.4], up: [1, 2.5], alpha: 'fadeOut', blend: 'add', layer: 'bodyAura' });
  defineV('king.spark', { kind: 'spark', colors: ['#ffffff', C.light, C.gold, C.amber], life: [0.2, 0.4], size: [0.02, 0.045], speed: [1.5, 4], up: [1.5, 4], gravity: 10, alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('king.frag', { kind: 'poly', sides: 3, colors: [C.light, C.gold, C.amber], life: [0.3, 0.55], size: [0.08, 0.16], speed: [2, 6], up: [2, 6], gravity: 18, spin: [4, 9], w: 0.02, alpha: 'fadeOut', layer: 'air' });
  defineV('king.flash', { kind: 'flare', colors: ['#ffffff', C.light], core: '#ffffff', life: [0.08, 0.12], size: [0.3, 0.45], alpha: 'spikeFade', blend: 'add', flash: true, layer: 'air' });
  defineV('king.contact', { kind: 'flare', colors: [C.light, C.gold], core: '#ffffff', life: [0.1, 0.15], size: [0.35, 0.5], alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('king.press', { kind: 'shock', colors: [C.gold, C.purple], core: C.light, life: [0.28, 0.34], size: [1, 1.2], sizeCurve: 'easeOut', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('king.wave', { kind: 'fring', gaps: 6, colors: [C.light, C.gold, C.amber, C.purple], core: '#ffffff', life: [0.38, 0.46], size: [1.6, 2], sizeCurve: 'easeOutCubic', w: 0.05, alpha: 'fadeOut', layer: 'groundAura' });
  defineV('king.shock', { kind: 'shock', colors: ['#ffffff', C.light, C.gold, C.purple], core: '#ffffff', life: [0.45, 0.55], size: [3, 3.6], sizeCurve: 'easeOutCubic', w: 0.07, alpha: 'fadeOut', layer: 'groundAura', cine: true });
  defineV('king.skid', { kind: 'streak', colors: [C.gold, C.amber, C.purple], life: [0.2, 0.35], len: [0.4, 0.8], speed: [3, 6], dir: 'with', spread: 0.3, up: [0, 0.2], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('king.streak', { kind: 'streak', colors: ['#ffffff', C.light, C.gold], life: [0.12, 0.2], len: [0.8, 1.4], speed: [8, 14], dir: 'with', spread: 0.2, up: [-1, 1], alpha: 'fadeOutFast', blend: 'add', layer: 'air', essential: true });
  defineV('king.rise', { kind: 'streak', colors: ['#ffffff', C.light, C.gold], life: [0.14, 0.24], len: [0.5, 0.9], speed: [3, 6], up: [8, 12], dir: 'radial', alpha: 'fadeOut', blend: 'add', layer: 'air' });
  defineV('king.bolt', { kind: 'dspark', colors: [C.violet, C.gold, '#ffffff'], life: [0.08, 0.16], size: [0.02, 0.035], speed: [1, 3], up: [0, 3], drag: 2, stretch: 0.1, alpha: 'spikeFade', blend: 'add', layer: 'air' });
  defineV('king.stun', { kind: 'fring', gaps: 4, colors: [C.light, C.purple], core: '#ffffff', life: [0.4, 0.5], size: [0.45, 0.55], w: 0.02, spin: [1.5, 2.5], alpha: 'fadeOut', layer: 'air' });
  defineV('king.dust', { kind: 'smoke', colors: ['#9a8a70', '#4a3e30'], life: [0.35, 0.6], size: [0.25, 0.5], speed: [0.6, 1.8], dir: 'radial', up: [0.3, 0.8], alpha: 'fadeOut', layer: 'groundAura' });
  defineV('king.ghost', { kind: 'afterimage', colors: [C.purple], life: [0.25, 0.35], alphaMax: 0.55 });
}

// the aura on every KING wearer (q14): the ORGANIC family as a MANTLE - broad velvet strands hanging from his back,
// purple with a gold edge, heavy and slow; they trail when he runs and swing past rest when he stops (the bend
// springs), the way a royal cape would. Not fire, not lightning, not a crown (Kingnyc wears the crown; Emperor's
// power is the eye): weight. A low violet haze and warm light at his feet (Majestic's violet). The awakened form adds
// rising gold fragments and a slow amber ring. Idle is low, the Awakening high.
function auraProfile(awake) {
  const P = {
    id: awake ? 'king.awake' : 'king', blend: 3, restrain: 1.5, style: 'king', palette: C, awakened: awake,
    clocks: { fast: 6, med: 1.1, slow: 0.1, slowDepth: 0.16, expand: 0.05 },
    base: {
      outline: { cols: [C.black, C.gold], thick: [0.25, awake ? 0.7 : 0.45], pulse: 0.5, protrude: [1, awake ? 3 : 2], alpha: [0.4, awake ? 0.9 : 0.7], add: true },
      tongues: [],                               // (q14: the shared geometric tongue is gone - the mantle is his)
      light: { col: C.gold, r: [0.8, 1.6], k: [0.05, awake ? 0.22 : 0.12] },
    },
    family: [
      { type: 'organic', n: awake ? [3, 5] : [3, 4], roots: 'back', len: [1.0, awake ? 2.0 : 1.6], thick: [7, 3], segs: 9, sway: 0.45, swayFreq: 0.5, cycle: [3.5, 5], extend: 0.12, retract: 0.08, tension: 0.1, curl: 0.6, up: -0.35, tip: 'split', lag: 1.1, cols: [C.gold, C.violet, C.black], front: 0.3 },
      { type: 'atmospheric', mist: { n: [2, awake ? 5 : 3], r: [0.5, 0.9], spread: 0.7, col: C.violet, density: [0.12, awake ? 0.3 : 0.2], drift: 0.2, life: [1.4, 2.2], h: 0.08 }, smoke: null, light: { col: C.amber, r: [0.7, 1.0], k: [0.03, awake ? 0.12 : 0.06] } },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.85, dribble: 0.6, ability: 0.35, awakened: 0.25 },
    bendGain: 1.0,                               // the mantle trails and swings: it is the one thing on him that moves freely
    comps: [
      { type: 'pressureDisc', r: [0.6, 0.85], col: C.purple, col2: C.black, density: [0.3, 0.55] },
      { type: 'emit', def: 'king.mote', rate: [1, 6], at: 'body', clock: 'med' },
      { type: 'emit', def: 'king.bolt', rate: [0, 2], at: 'shoulders', clock: 'fast', minK: 0.6 },
    ],
    trail: { style: 'smear', joint: 'body', cols: [C.violet, C.purple, C.black], core: C.gold, width: 0.16, life: 0.28, minSpeed: 8, maxSpeed: 16, k: [0.2, 0.8] },
    motion: {
      rise: { thr: 3, every: 0.1, acts: [{ v: 'king.rise', n: 2, z: 0.4 }] },
      tear: { thr: 2.6, minSpeed: 8, every: 0.2, acts: [{ v: 'king.ghost', n: 1 }, { v: 'king.skid', n: 2 }] },
    },
    react: {
      takeoff: [{ v: 'king.press', scale: 0.7 }, { v: 'king.rise', n: 4 }],
      land: [{ v: 'king.press', scale: 0.8 }, { v: 'king.dust', n: 2 }],
    },
    impacts: {},
  };
  if (awake) P.comps.push(
    { type: 'emit', def: 'king.frag', rate: [1, 3], at: 'body', clock: 'med' },
    { type: 'ring', period: 1.5, n: 1, r0: 0.6, r1: [1.2, 1.5], w: 0.035, col: C.amber, alpha: [0.3, 0.65] },
  );
  return P;
}

export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer, v2 = fx?.v2, v3 = fx?.v3;
  if (!fx || !layer || !v2 || !v3) return null;
  defineAll();
  // (q14) KING'S BLOCK's live ultimate overlay (the page only: this file is never loaded headless)
  if (!ultOn) { try { registerUlt(ID, ULT_KIT); ultOn = true; } catch (e) { layer.report?.(e, 'king ult'); } }
  const Vis = layer.visibility;
  const seen = (p) => !p || !Vis ? true : Vis.view(p) > 0.01;
  const isKing = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (a, z = 0, dir = 0) => (a ? { x: a.x ?? a.pos?.x, y: a.y ?? a.pos?.y, z: (a.z || 0) + z, dir } : null);
  const ang = (v) => Math.atan2(v.y ?? v.vy ?? 0, v.x ?? v.vx ?? 0);
  const sfx = (name, p, o = {}) => { if (p && !seen(p)) return; try { fx.sfx?.(name, p?.pos.x ?? null, p?.pos.y ?? null, o); } catch { /* (no audio) */ } };

  // ------------------------------------------------------------ the aura on every KING wearer
  const recs = new Map();
  const PROF = { base: auraProfile(false), awake: auraProfile(true) };
  function sync() {
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isKing(p)) { if (r) { r.au?.detach?.(); recs.delete(p); } continue; }
      const st = p.anime, awake = !!st?.awaken?.active;
      if (!r) { r = { au: null, awake: null }; recs.set(p, r); }
      if (!r.au || r.au.alive === false || r.awake !== awake) { r.au?.detach?.(); r.au = v3.aura(p, awake ? PROF.awake : PROF.base, 'hint', { observerVisible: (q) => seen(q) }); r.awake = awake; }
      const zone = st?.zone?.active && st.zoneId === 'king.majestic';
      r.au?.setLevel?.(awake ? 'max' : zone || (st?.runs || []).some((x) => !x.done && x.ab?.id?.startsWith('king.')) ? 'active' : 'hint');
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach?.(); recs.delete(p); }
  }
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'king fx sync'); } });

  // ------------------------------------------------------------ per-move handles
  const ghosts = new Map(), trails = new Set();
  const ghostOn = (p, col, dur) => { ghostOff(p); try { ghosts.set(p, v3.ghosts(p, { col, every: 0.05, life: 0.3, alpha: 0.5, dur })); } catch { /* */ } };
  function ghostOff(p) { const g = ghosts.get(p); if (g) { try { g.stop(); } catch { /* */ } ghosts.delete(p); } }
  // a thin gold streak behind the passed / tossed ball (the REAL ball), stopped on the catch
  const PASS_TRAIL = { style: 'thread', joint: 'ball', cols: ['#ffffff', C.light, C.gold], core: '#ffffff', width: 0.06, life: 0.16, minSpeed: 0, maxSpeed: 1, minDist: 0.1 };
  const ballTrail = (ball, ms) => { if (!ball || !v2?.trail) return; try { const tr = v2.trail(ball, PASS_TRAIL); trails.add(tr); setTimeout(() => { tr?.stop?.(); trails.delete(tr); }, ms); } catch { /* */ } };
  const curBall = () => anime.world?.balls?.find?.((b) => !b.heldBy) || null;
  const majestic = new Map();

  const offCues = v3.cues.register(ID, (e, cx) => {
    const p = e.who;
    if (!p) return;
    const S = e.stage, A = e.at ? pt(e.at) : cx.at;
    switch (e.type) {
      case 'king:noLookPass':
        // the false cue: a purple silhouette leaning the way he looks; the release: a white core, the gold thread
        if (S === 'look') { try { v3.falseSilhouette(p, e.look, { col: C.purple, dist: 0.8, life: 0.3, alpha: 0.5, def: 'king.bolt' }); } catch { /* */ } sfx('king.look', p, { v: 0.5 }); }
        else if (S === 'release') {
          const dir = e.toAt ? Math.atan2(e.toAt.y - p.pos.y, e.toAt.x - p.pos.x) : 0;
          cx.play([{ v: 'king.flash', n: 1, z: CHEST }, { v: 'king.streak', n: 3, z: CHEST }], { ...pt(p.pos, 0), dir });
          ballTrail(curBall(), 1100); sfx('king.pass', p, { v: 0.8 });
        } else if (S === 'catch' || S === 'force') {
          cx.play([{ v: 'king.contact', n: 1, z: CHEST }, { v: 'king.spark', n: 5, z: CHEST }], A, e.shooter);
          if (S === 'force') cx.play([{ v: 'king.wave', scale: 0.5 }], A, e.shooter);
          sfx('king.catch', e.shooter || p, { v: 0.6 });
        }
        break;
      case 'king:flop':
        if (S === 'set') { cx.play([{ v: 'king.press', scale: 0.6 }], A); sfx('king.brace', p, { v: 0.5 }); }
        else if (S === 'contact') {
          const mid = e.victimAt ? { x: (A.x + e.victimAt.x) / 2, y: (A.y + e.victimAt.y) / 2, z: 0 } : A;
          cx.play([{ v: 'king.contact', n: 1, z: CHEST }, { v: 'king.spark', n: 6, z: CHEST }], mid);
          cx.play([{ v: 'king.skid', n: 6 }, { v: 'king.dust', n: 4 }], { ...A, dir: ang(e.dir) });
          sfx('king.contact', p, { v: 0.9 });
        } else if (S === 'fail') { cx.play([{ v: 'king.dust', n: 3 }, { v: 'king.stun', n: 1, z: HEAD + 0.4 }], A); sfx('king.fail', p, { v: 0.6 }); }
        break;
      case 'king:selfAlley':
        if (S === 'drive') { ghostOn(p, C.purple, 0.5); cx.play([{ v: 'king.press' }, { v: 'king.spark', n: 4, z: 0.2 }], A); sfx('king.drive', p, { v: 0.7 }); }
        else if (S === 'toss') { cx.play([{ v: 'king.flash', n: 1, z: HAND + 2 }], A); ballTrail(curBall(), 900); sfx('king.toss', p, { v: 0.6 }); }
        else if (S === 'leap') { cx.play([{ v: 'king.press', scale: 1.2 }, { v: 'king.rise', n: 6 }, { v: 'king.dust', n: 3 }], A); sfx('king.leap', p, { v: 0.8 }); }
        else if (S === 'catch') { cx.play([{ v: 'king.contact', n: 1 }, { v: 'king.spark', n: 8 }], A); sfx('king.catch', p, { v: 0.7 }); }
        else if (S === 'rim') { ghostOff(p); cx.play([{ v: 'king.flash', n: 1, z: 6 }, { v: 'king.frag', n: 10, z: 6 }]); }
        else if (S === 'score') { cx.play([{ v: 'king.wave' }], A); sfx('king.royal', p, { v: 0.5 }); }
        else if (S === 'blocked') { ghostOff(p); cx.play([{ v: 'king.dust', n: 2 }], A); }
        else if (S === 'miss' || S === 'kept') ghostOff(p);
        break;
      case 'king:turnover':
        if (S === 'lock') {
          // the lock-down: purple and gold bolts crackle round the handler
          cx.play([{ v: 'king.bolt', n: 10, z: CHEST }, { v: 'king.stun', n: 1, z: HEAD + 0.4 }], pt(e.victimAt), e.victim);
          cx.play([{ v: 'king.press', scale: 0.8 }], A);
          sfx('king.lock', p, { v: 0.8 });
        } else if (S === 'strip') { cx.play([{ v: 'king.flash', n: 1, z: HAND }, { v: 'king.frag', n: 6, z: HAND }], A); sfx('king.catch', p, { v: 0.8 }); }
        else if (S === 'run') { ghostOn(p, C.purple, 2.2); v3.speedLines(pt(p.pos, 1.2), { dir: ang(e.dir), n: 6, col: C.gold, core: '#ffffff' }); sfx('king.drive', p, { v: 0.9 }); }
        else if (S === 'giveBack') ballTrail(curBall(), 800);
        else if (S === 'dunk') { cx.play([{ v: 'king.press', scale: 1.3 }, { v: 'king.rise', n: 8 }], A); sfx('king.leap', p, { v: 1 }); }
        else if (S === 'score') { ghostOff(p); cx.play([{ v: 'king.shock', scale: 0.6 }, { v: 'king.frag', n: 12 }], A); sfx('king.royal', p, { v: 0.8 }); }
        else if (S === 'blocked' || S === 'kept' || S === 'refused') ghostOff(p);
        break;
      case 'king:kingsBlock':
        if (S === 'close') { ghostOn(p, C.light, 0.4); v3.speedLines(pt(p.pos, 1.2), { dir: Math.atan2(e.to.y - p.pos.y, e.to.x - p.pos.x), n: 8, col: '#ffffff', core: C.gold }); sfx('king.drive', p, { v: 1 }); }
        else if (S === 'swat') {
          // the heavy hand contact, a gold-white vertical streak, a broad pressure wave the way the dunker goes
          const at = { ...pt(e.ball), dir: ang(e.dir) };
          cx.play([{ v: 'king.flash', n: 1 }, { v: 'king.contact', n: 1 }, { v: 'king.frag', n: 10 }, { v: 'king.streak', n: 6 }], at);
          cx.play([{ v: 'king.rise', n: 10 }, { v: 'king.wave', scale: 1.2 }], A);
          v3.speedLines(at, { dir: at.dir, n: 10, col: C.light, core: '#ffffff' });
          sfx('king.block', p, { v: 1 });
        } else if (S === 'land') { ghostOff(p); cx.play([{ v: 'king.press' }, { v: 'king.dust', n: 4 }], A); }
        else if (S === 'whiff') { ghostOff(p); sfx('king.whiff', p, { v: 0.4 }); }
        break;
      case 'king:majestic':
        if (S === 'on') { cx.play([{ v: 'king.shock', scale: 0.5 }, { v: 'king.frag', n: 8 }], A); sfx('king.royal', p, { v: 0.6 }); }
        else if (S === 'block') { cx.play([{ v: 'king.flash', n: 1 }, { v: 'king.frag', n: 8 }, { v: 'king.streak', n: 4 }], A); sfx('king.block', p, { v: 0.9 }); }
        break;
      default: break;
    }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `king fx ${type}`); } });
  const stopTrails = () => { for (const tr of trails) { try { tr?.stop?.(); } catch { /* */ } } trails.clear(); };
  const offs = [
    on('awaken:start', (e) => { if (e.style?.id === ID && e.who) sfx('king.royal', e.who, { v: 0.7 }); }),
    on('ability:fail', (e) => { if (e.ab?.id?.startsWith('king.') && e.who?.isPlayer) sfx('king.whiff', e.who, { v: 0.35 }); }),
    on('play:pass.catch', () => { if (trails.size) stopTrails(); }),
    on('play:aerial.catch', () => { if (trails.size) stopTrails(); }),
    // MAJESTIC on anyone who wears it: gold motes rising off him while it lasts
    on('zone:on', (e) => { if (e.who && e.zone?.id === 'king.majestic' && !majestic.has(e.who)) { try { majestic.set(e.who, v2.emitter?.('king.mote', e.who, 4)); } catch { /* */ } } }),
    on('zone:off', (e) => { const em = e.who && majestic.get(e.who); if (em !== undefined) { try { em?.stop?.(); } catch { /* */ } majestic.delete(e.who); } }),
  ];
  sync();
  return { recs, off: () => { offCues(); for (const o of offs) o(); for (const p of [...ghosts.keys()]) ghostOff(p); stopTrails(); for (const em of majestic.values()) { try { em?.stop?.(); } catch { /* */ } } majestic.clear(); } };
}
void HAND;
