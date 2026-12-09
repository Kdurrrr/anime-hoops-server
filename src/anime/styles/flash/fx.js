// FLASH presentation: the layered aura and every ability's choreography (brief s.4; directive s.9.1-9.8, 5.1-5.4).
// Presentation only: it listens to the layer's bus and draws through src/anime/fx. Nothing here is read by the sim, the
// AI or the rules, and it never touches a body, a ball or a status. Randomness here is visual (fx/ uses Math.random).
//
// States (one aura per athlete wearing FLASH, the player, rivals and teammates alike):
//   idle      'hint'   a thin gold pulse at the feet, a little crackle, ions now and then
//   active    0.7      an ability running: tongues, bolts, the trail and the afterimages wake up
//   awakened  'awakened' (I AM SPEED)  cyan bolts mixed into the gold, more of everything
//   zone      SPEED DRIBBLE: white-hot sparks at the hands and the ball, a crackle on every bounce
//   max       1        the Dash's burst and I HAVE ALREADY WON
import { definePreset, LEVELS } from '../../fx/index.js';
import { zoneWear } from '../../fx/zonewear.js';
import { ID, PALETTE as C, BOLT, WON } from './config.js';

const GOLD = [C.core, C.main, C.orange];          // [core, colour, glow] for bolts
const CYAN = [C.core, C.cyan, '#1a6f9a'];
const ZAP = [C.core, C.zone, C.main];

// ---------------------------------------------------------------- particle presets (ours, prefixed flash.)
function presets() {
  definePreset('flash.spark', { shape: 'spark', colors: [C.core, C.main, C.orange], life: [0.12, 0.3], speed: [6, 14], up: [1, 4], gravity: 14, drag: 3, stretch: 0.03, blend: 'add', alpha: 'spikeFade' });
  definePreset('flash.cyanSpark', { shape: 'spark', colors: [C.core, C.cyan, '#1a6f9a'], life: [0.1, 0.25], speed: [6, 13], up: [1, 3], gravity: 12, drag: 3, stretch: 0.03, blend: 'add', alpha: 'spikeFade' });
  definePreset('flash.boltBit', { shape: 'bolt', colors: [C.core, C.main], core: '#ffffff', size: [2, 3.5], life: [0.05, 0.12], speed: [0.5, 2], blend: 'add', alpha: 'one' });
  definePreset('flash.cyanBit', { shape: 'bolt', colors: [C.core, C.cyan], core: '#ffffff', size: [2, 3.5], life: [0.05, 0.12], speed: [0.5, 2], blend: 'add', alpha: 'one' });
  definePreset('flash.ion', { shape: 'ember', colors: [C.core, C.main, C.dark], trail: 4, life: [0.2, 0.4], size: [1, 1.8], speed: [1, 3], up: [0.5, 2], drag: 2, blend: 'add' });
  definePreset('flash.dust', { shape: 'smoke', colors: [C.dust, C.dark], size: [2, 4], sizeCurve: 'smoke', life: [0.3, 0.6], speed: [1, 3], layer: 'ground', alphaMax: 0.6, alpha: 'fadeOut' });
  definePreset('flash.hot', { shape: 'px', colors: ['#ffffff', C.zone, C.main], life: [0.08, 0.2], size: 1, speed: [2, 6], up: [0.5, 2], drag: 4, blend: 'add', alpha: 'spikeFade' });
  definePreset('flash.glint', { shape: 'star4', colors: ['#ffffff', C.zone, C.main], life: [0.18, 0.32], size: [2, 4], blend: 'add', alpha: 'bell' });
}

// ---------------------------------------------------------------- the aura profiles (one per state mix)
const REACT = {
  footPlant: [{ burst: 'flash.spark', n: 4, dir: 'back', spread: 1.5 }, { crawl: { n: 1, len: 1.2, life: [0.05, 0.1] }, chance: 0.5 }],
  hardStop: [{ crawl: { n: 4, len: 2.2 } }, { ring: { kind: 'jagged', r0: 0.4, r1: 2.4, life: 0.22, w: 2, cols: ['#ffffff', C.main, C.orange] } }, { burst: 'flash.spark', n: 10 }, { burst: 'flash.dust', n: 5 }, { sfx: 'flash.plant', v: 0.6 }],
  accel: [{ decal: 'streak', alongDir: true, r: 3, col: C.main, life: 0.4, w: 1 }, { burst: 'flash.dust', n: 3, dir: 'back', spread: 0.8 }],
  steal: [{ strike: { cols: GOLD } }, { impact: { dur: 0.06, flash: { r: 2.5, col: C.core } } }, { burst: 'flash.spark', n: 20 }, { pulse: 0.8 }, { flash: '#ffffff' }],
  ankle: [{ crawl: { n: 5, len: 3 } }, { burst: 'flash.spark', n: 10 }, { pulse: 0.6 }],
  release: [{ ring: { kind: 'rays', r0: 0.6, r1: 2.6, n: 8, life: 0.2, w: 1, cols: ['#ffffff', C.main] }, dz: 6 }, { burst: 'flash.hot', n: 10, dz: 6 }, { pulse: 0.4 }],
  dunk: [{ strike: { cols: GOLD } }, { crawl: { n: 6, len: 3.5 } }, { decal: 'scorch', r: 2.2, col: C.dark, life: 3 }, { shake: 3 }],
  zoneOn: [{ pulses: { kind: 'jagged', n: 3, gap: 0.06, r1: 3.2, cols: ['#ffffff', C.zone, C.main], w: 2 } }, { burst: 'flash.hot', n: 18 }, { crawl: { n: 6, len: 2.6 } }, { flash: C.zone }],
  awakenOn: [{ strike: { cols: CYAN } }, { strike: { cols: GOLD }, at: 0.06 }, { pulses: { kind: 'jagged', n: 4, gap: 0.05, r1: 4.5, cols: ['#ffffff', C.cyan, C.main], w: 2 } }, { crawl: { n: 8, len: 4 } }, { burst: 'flash.cyanSpark', n: 16 }, { burst: 'flash.spark', n: 16 }, { decal: 'scorch', r: 2.6, col: C.dark, life: 4 }, { shake: 2 }, { flash: C.cyan }],
};
function profile({ awake = false, zone = false } = {}) {
  const bolts = awake ? [C.core, C.cyan, C.main] : GOLD;
  const P = {
    id: `flash${awake ? '.awake' : ''}${zone ? '.zone' : ''}`, blend: 6, flicker: awake ? 0.35 : 0.25, pulse: { rate: 3, depth: 0.12 },
    ground: [
      { type: 'pulse', r: [1, 1.6], rate: awake ? 3.5 : 2.5, col: awake ? C.cyan : C.main, w: 1 },
      { type: 'streaks', n: 5, len: [1.6, 3.4], col: C.main },
      { type: 'crackle', rate: [0.4, awake ? 6 : 4], len: [1, 2.2], n: 2, cols: awake ? [C.core, C.cyan, C.main] : GOLD },
    ],
    light: { col: awake ? '#8fd8ff' : C.gold, r: [1.4, 2.8], k: [0.2, 0.55] },
    outline: { cols: awake ? [C.cyan, C.main] : [C.orange, C.main], thick: [0.1, 0.6], pulse: 3, protrude: [2, 14], alpha: [0.4, 1], add: true },
    tongues: { variant: 'electric', rate: [2, awake ? 20 : 15], max: [2, 8], len: [0.8, 1.8], w: [1, 2], life: [0.06, 0.14], cols: awake ? ['#ffffff', C.cyan, C.main] : ['#ffffff', C.main, C.orange], rise: 0.5, bend: 1.6, spread: 0.9 },
    bolts: { rate: [1, awake ? 16 : 12], r: 1.3, cols: bolts, w: 1, life: BOLT.life, branches: [0, 2] },
    particles: [
      { preset: 'flash.ion', rate: [1, 10], at: 'body', layer: 'air' },
      { preset: awake ? 'flash.cyanBit' : 'flash.boltBit', rate: [0, 4], at: 'ring', r: 1.2, z: [0.5, 5], layer: 'air' },
    ],
    trail: { joint: 'body', cols: awake ? ['#ffffff', C.cyan, C.main] : ['#ffffff', C.main, C.orange], width: 4, life: 0.4, minSpeed: 6, maxSpeed: 24, taper: 0.9, breakPreset: 'flash.spark', breakAngle: 0.7, breakN: 8 },
    afterimage: { col: awake ? C.cyan : C.main, minK: 0.45, every: 0.045, minSpeed: 11, life: BOLT.ghostLife[1] * 0.6, alpha: 0.5, add: true },
    react: { ...REACT },
    // (q14 aura, fx.md s.18) ELECTRIC on the GROUND + ATMOSPHERIC: his charge lives in the floor (short gold arcs that
    // crawl between points round his feet, never on his limbs - Izure's are on the limbs, Basketball God's on the crown)
    // and he leaves his real silhouette behind when he goes (the ghost, gold, only at a run)
    family: [
      { type: 'electric', anchors: 'ground', n: [1, awake ? 3 : 2], regen: [0.05, 0.1], segs: 6, jag: 0.45, branches: [0, 1], branchLen: 0.3, r: 1.1, reach: 1.4, duty: awake ? 0.55 : 0.4, crawl: 20, w: 1, pressure: 0.2, bend: 0.2, cols: awake ? ['#ffffff', C.cyan, C.main] : ['#ffffff', C.main, C.orange] },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: awake ? '#8fd8ff' : C.gold, r: [0.6, 1.2], k: [0.04, 0.14] }, ghost: { col: awake ? C.cyan : C.main, every: 0.08, life: 0.22, alpha: 0.35, minSpeed: 9 } },
    ],
    states: { idle: 0.25, walk: 0.4, sprint: 1, dribble: 0.65, ability: 0.4, awakened: 0.2 },
    bendGain: 1.4,                                       // he is all lean: the aura is dragged hard by his speed
  };
  if (zone) {
    P.particles = P.particles.concat([
      { preset: 'flash.hot', rate: [6, 18], at: 'hands', layer: 'air' },
      { preset: 'flash.hot', rate: [4, 12], at: 'ball', layer: 'air' },
    ]);
    P.react.bounce = [{ burst: 'flash.hot', n: 5 }, { crawl: { n: 1, len: 1.2, life: [0.05, 0.09], cols: ZAP }, chance: 0.6 }, { sfx: 'flash.tick', v: 0.35, chance: 0.5 }];
  }
  return P;
}
const PROFILES = { '': profile(), A: profile({ awake: true }), Z: profile({ zone: true }), AZ: profile({ awake: true, zone: true }) };
// directive 11: SPEED DRIBBLE worn by another Style - the Zone parts alone (white-hot sparks at the hands and the ball,
// a crackle on every bounce), a second aura beside the wearer's own (fx/zonewear.js)
const ZONE_ID = 'flash.speedDribble';
const ZONE_PROFILE = {
  id: 'flash.zone.speedDribble', blend: 6, flicker: 0.2, pulse: { rate: 3, depth: 0.12 },
  ground: [{ type: 'crackle', rate: [0.4, 3], len: [1, 2], n: 2, cols: ZAP }],
  light: { col: C.zone, r: [1, 2], k: [0.1, 0.3] },
  particles: [
    { preset: 'flash.hot', rate: [6, 18], at: 'hands', layer: 'air' },
    { preset: 'flash.hot', rate: [4, 12], at: 'ball', layer: 'air' },
  ],
  react: {
    zoneOn: REACT.zoneOn,
    bounce: [{ burst: 'flash.hot', n: 5 }, { crawl: { n: 1, len: 1.2, life: [0.05, 0.09], cols: ZAP }, chance: 0.6 }, { sfx: 'flash.tick', v: 0.35, chance: 0.5 }],
  },
};

// ---------------------------------------------------------------- install
export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer;
  if (!fx || !layer) return null;
  presets();
  const recs = new Map();            // athlete -> { au, key, runs: Map(run -> id), peak, dimUntil, dash: {...} }
  const now = () => layer.now?.() ?? 0;
  const isFlash = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0, speed: Math.hypot(p.vel?.x || 0, p.vel?.y || 0) });
  const angOf = (d) => (d ? Math.atan2(d.y, d.x) : 0);
  const anim = () => anime.anim;
  const lowMotion = () => !!fx.Q.reducedMotion;
  // SPEED DRIBBLE follows its wearer (directive 11): FLASH's own aura for a FLASH, a Zone-only aura for anyone else
  const zw = zoneWear(anime, { style: ID, name: 'flash', looks: { [ZONE_ID]: () => ZONE_PROFILE } });

  function rec(p) {
    let r = recs.get(p);
    if (!r) { r = { p, au: null, key: null, runs: new Map(), peak: 0, peakUntil: 0, dimUntil: 0, link: null, ghostT: 0 }; recs.set(p, r); }
    return r;
  }
  function sync() {
    const t = now();
    for (const p of anime.world.athletes) {
      const on = isFlash(p);
      let r = recs.get(p);
      if (!on) { if (r) { r.au?.detach(); recs.delete(p); } continue; }
      r = rec(p);
      const st = p.anime, awake = !!st?.awaken?.active, zone = !!st?.zone?.active && st.zone.id === ZONE_ID;
      const key = `${awake ? 'A' : ''}${zone ? 'Z' : ''}`;
      if (!r.au || !r.au.alive) { r.au = fx.aura(p, PROFILES[key], 'hint'); r.key = key; }
      else if (r.key !== key) { r.au.setProfile(PROFILES[key]); r.key = key; }
      let lv = awake ? LEVELS.awakened : zone ? LEVELS.active : LEVELS.hint;
      if (r.runs.size) lv = Math.max(lv, 0.7);
      if (t < r.peakUntil) lv = Math.max(lv, r.peak);
      if (t < r.dimUntil) lv = 0.12;                          // I HAVE ALREADY WON's stillness: the aura sinks
      r.au.setLevel(lv);
      if (r.awakePending && !anime.anim?.cinePlaying?.()) { r.awakePending = false; r.au.react('awakenOn', pt(p)); fx.sfx('flash.whip', p.pos.x, p.pos.y, { v: 0.8, pitch: 0.85 }); }
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach(); recs.delete(p); }
  }
  const peak = (r, k, dur) => { r.peak = k; r.peakUntil = now() + dur; };
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'flash fx sync'); } });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `flash fx ${type}`); } });

  // ability runs: the active level while one runs
  on('ability:start', (e) => { if (e.ab?.id?.startsWith('flash.') && e.who) rec(e.who).runs.set(e.run || e.ab.id, e.ab.id); });
  on('ability:end', (e) => { if (e.who && recs.has(e.who)) recs.get(e.who).runs.delete(e.run || e.ab?.id); });

  // ------------------------------------------------------------ Dash: compression, the crack, the burst, the plant
  on('flash:dash', (e) => {
    const p = e.who, r = rec(p), d = angOf(e.dir), at = pt(p);
    at.dir = d;
    switch (e.stage) {
      case 'prep':                                     // the one white body frame; energy pulled in
        fx.afterimage(p, '#ffffff', { life: 0.12, alpha: 0.9, add: true });
        fx.ring(at.x, at.y, 0, { kind: 'jagged', r0: 2.4, r1: 0.3, life: 0.08, w: 1, n: 9, cols: ['#ffffff', C.main] });
        fx.arcs(p, { n: 3, cols: GOLD });
        r.au?.flash('#ffffff', 0.08);
        fx.sfx('flash.charge', at.x, at.y, { v: 0.7, dur: 0.07 });
        break;
      case 'go': {                                     // the whip-crack: scorch, dust thrown back, a bolt ahead
        peak(r, LEVELS.max, 0.4);
        const f = e.from || at;
        fx.decal('scorch', f.x, f.y, { r: 1.4, col: C.dark, life: 2.2 });
        fx.crawl(f.x, f.y, { n: 3, len: 2.4, dir: d + Math.PI, fan: 0.8, cols: GOLD });
        fx.play([{ burst: 'flash.dust', n: 6, dir: 'back', spread: 0.9 }, { burst: 'flash.spark', n: 8, dir: 'back', spread: 1.2 },
          { ring: { kind: 'directional', r0: 0.4, r1: 2.6, life: 0.18, w: 2, cols: ['#ffffff', C.main, C.orange] } }], { ...f, dir: d });
        if (!lowMotion()) fx.kick(Math.cos(d) * 2, Math.sin(d) * 2);
        fx.afterimage(p, C.main, { life: BOLT.ghostLife[1], alpha: 0.6, add: true });
        fx.sfx('flash.whip', f.x, f.y, { v: 1 });
        // the start point stays linked to the body by a living bolt for the whole burst
        r.link = fx.bolt({ x: f.x, y: f.y, z: 3 }, p, { jB: 'body', life: [0.3, 0.34], regen: BOLT.regen, branches: BOLT.branches, cols: e.ball ? GOLD : GOLD, w: 2, stretch: 0.6 });
        break;
      }
      case 'burst':
        fx.afterimage(p, C.core, { life: 0.22, alpha: 0.5, add: true });
        fx.play([{ burst: 'flash.boltBit', n: 4, dir: 'back', spread: 0.6 }], at);
        break;
      case 'plant': {                                  // skid, a crawl of current, a jagged ring; an edge plant fizzles
        const t = e.to || at;
        fx.decal('streak', t.x, t.y, { r: 3.2, rot: d + Math.PI, col: C.main, life: 1.2, w: 1 });
        fx.crawl(t.x, t.y, { n: e.edge ? 2 : 4, len: e.edge ? 1.4 : 2.4, cols: GOLD });
        fx.ring(t.x, t.y, 0, { kind: 'jagged', r0: 0.4, r1: 2.2, life: 0.2, w: 2, n: 9, cols: ['#ffffff', C.main, C.orange] });
        fx.play([{ burst: 'flash.spark', n: 10, dir: d, spread: 1.4 }, { burst: 'flash.dust', n: 5, dir: d, spread: 1 }], { ...t, dir: d });
        fx.sfx(e.edge ? 'flash.fizzle' : 'flash.plant', t.x, t.y, { v: 0.8 });
        break;
      }
      default: break;
    }
  });
  on('followup:unlock', (e) => {
    if (e.who && isFlash(e.who) && e.ab?.id === 'flash.shoot') {
      const p = e.who;
      fx.label('SHOOT!', p.pos.x, p.pos.y, 8, { pal: ['#ffffff', C.cyan] });
      fx.sfx('flash.ready', p.pos.x, p.pos.y, { v: 0.7 });
      rec(p).au?.flash(C.cyan, 0.2);
    }
  });

  // ------------------------------------------------------------ Quickstep Drive: plant, the ball across, the burst
  on('flash:qs', (e) => {
    const p = e.who, r = rec(p), at = pt(p), d = angOf(e.dir);
    switch (e.stage) {
      case 'plant': {
        const side = e.side ? angOf(e.side) : d;
        anim()?.pose(p, 'plantCut', 0.22, { dir: side });
        fx.play([{ burst: 'flash.spark', n: 6, dir: side + Math.PI, spread: 1.2 }, { crawl: { n: 2, len: 1.6, dir: side + Math.PI, cols: GOLD } }], { ...at, dir: side });
        fx.ring(at.x, at.y, 0, { kind: 'directional', dir: side, r0: 0.3, r1: 1.8, life: 0.14, w: 1, cols: ['#ffffff', C.main] });
        fx.sfx('flash.step', at.x, at.y, { v: 0.8 });
        break;
      }
      case 'cross':                                   // the ball whips across: a bolt between the hands
        if (e.variant !== 'euro') fx.bolt(p, p, { jA: 'handL', jB: 'handR', life: [0.12, 0.18], regen: [0.03, 0.05], branches: [1, 2], cols: GOLD, w: 1 });
        fx.sfx('flash.crackle', at.x, at.y, { v: 0.5, dur: 0.12 });
        break;
      case 'burst':
        peak(r, 0.9, 0.35);
        anim()?.pose(p, 'lean', 0.18, { dir: d });
        fx.afterimage(p, C.main, { life: BOLT.ghostLife[1], alpha: 0.6, add: true });
        fx.decal('streak', at.x, at.y, { r: 2.6, rot: d + Math.PI, col: C.main, life: 1, w: 1 });
        fx.play([{ burst: 'flash.dust', n: 4, dir: 'back', spread: 0.8 }, { ring: { kind: 'directional', r0: 0.3, r1: 2.2, life: 0.16, w: 2, cols: ['#ffffff', C.main, C.orange] } }], { ...at, dir: d });
        if (!lowMotion()) fx.kick(Math.cos(d) * 1.5, Math.sin(d) * 1.5);
        fx.sfx('flash.whip', at.x, at.y, { v: 0.85, pitch: 1.15 });
        break;
      case 'move':                                    // the dribble engine's own move, named small over him
        if (e.move) fx.label(String(e.move).replace(/([A-Z])/g, ' $1').toUpperCase(), at.x, at.y, 7.5, { pal: [C.core, C.main] });
        break;
      case 'euro':                                    // the white-violet flash as the step reaches the paint
        peak(r, 0.95, 0.5);
        fx.afterimage(p, C.violet, { life: 0.3, alpha: 0.7, add: true });
        fx.play([{ glow: { r: 2.6, col: C.violet, life: 0.25 }, dz: 3 }, { ring: { kind: 'jagged', r0: 0.4, r1: 2.8, life: 0.2, w: 2, cols: ['#ffffff', C.violet, C.main] } },
          { burst: 'flash.spark', n: 10 }, { crawl: { n: 3, len: 2 } }], at);
        fx.moveName('QUICKSTEP', { pal: ['#ffffff', C.violet], rim: C.dark });
        fx.sfx('flash.whip', at.x, at.y, { v: 0.9, pitch: 1.3 });
        break;
      default: break;
    }
  });
  on('flash:resist', (e) => {
    const q = e.victim; if (!q) return;
    fx.play([{ burst: 'flash.spark', n: 6 }, { ring: { kind: 'circle', r0: 0.5, r1: 1.6, life: 0.16, w: 1, cols: ['#ffffff', '#9a9a9a'] } }], pt(q, 3));
    fx.sfx('flash.fizzle', q.pos.x, q.pos.y, { v: 0.7 });
  });

  // ------------------------------------------------------------ the victims: ankles (knockdowns) and stuns by a Flash
  on('ankle', (e) => {
    const by = e.by, q = e.victim || e.who;
    if (!by || !q || !isFlash(by)) return;
    const at = pt(q);
    fx.auraOf(by)?.react('ankle', at);
    fx.decal('crack', at.x, at.y, { r: 2.4, branches: 6, life: 2.2, col: '#1a1024', col2: C.main, w: 1 });
    fx.crawl(at.x, at.y, { n: 5, len: 2.8, cols: GOLD });
    fx.stamp('ANKLES!', at.x, at.y, 7, { pal: [C.core, C.main], rim: C.dark });
    fx.impact({ x: at.x, y: at.y, z: 3, dur: 0.06, flash: { r: 2, col: C.core }, hitStop: lowMotion() ? 0 : 0.04 });
    fx.shake(2);
    fx.sfx('flash.ankle', at.x, at.y, { v: 1 });
  });
  on('status:apply', (e) => {
    const s = e.status, q = e.who;
    if (!s || e.refreshed || !q || s.cat !== 'stun' || !s.by || !isFlash(s.by) || !String(s.source || s.id || '').length) return;
    const R = anim()?.react;
    const from = s.by.pos, away = Math.atan2(q.pos.y - from.y, q.pos.x - from.x);
    if (s.name === 'ALREADY WON') R?.stunned(q, s.dur ?? WON.victimStun);
    else { R?.stumble(q, s.dur ?? 0.6, { dir: away }); fx.label('OFF BALANCE', q.pos.x, q.pos.y, 7.5, { pal: [C.core, C.amber] }); }
  });

  // ------------------------------------------------------------ SHOOT!: spark, the lateral streak, arrive square
  on('flash:shoot', (e) => {
    const p = e.who, r = rec(p), at = pt(p);
    switch (e.stage) {
      case 'spark':                                    // the afterimage forms where he stood (visual continuity)
        peak(r, LEVELS.max, 0.5);
        fx.afterimage(p, C.cyan, { life: 0.4, alpha: 0.8, add: true });
        fx.arcs(p, { n: 4, cols: CYAN });
        fx.sfx('flash.charge', at.x, at.y, { v: 0.8, dur: 0.06 });
        break;
      case 'hop':
        fx.afterimage(p, C.main, { life: 0.25, alpha: 0.6, add: true });
        break;
      case 'arrive': {
        const path = e.path || [e.from, e.to];
        for (let i = 1; i < path.length; i++) if (path[i - 1] && path[i]) fx.bolt({ ...path[i - 1], z: 2.5 }, { ...path[i], z: 2.5 }, { life: [0.22, 0.3], regen: [0.03, 0.06], branches: [1, 2], cols: [C.core, C.cyan, C.main], w: 2, stretch: 0.5 });
        const f = e.from || at, d = Math.atan2(at.y - f.y, at.x - f.x);
        fx.decal('streak', at.x, at.y, { r: Math.hypot(at.x - f.x, at.y - f.y), rot: d + Math.PI, col: C.cyan, life: 1, w: 1 });
        fx.play([{ glow: { r: 2.2, col: C.core, life: 0.18 }, dz: 3 }, { ring: { kind: 'circle', r0: 0.4, r1: 2.4, life: 0.16, w: 2, cols: ['#ffffff', C.main] } }, { burst: 'flash.spark', n: 10 }], at);
        r.au?.flash('#ffffff', 0.12);
        fx.sfx('flash.zip', at.x, at.y, { v: 1 });
        fx.moveName('SHOOT!', { pal: ['#ffffff', C.cyan], rim: C.dark });
        break;
      }
      case 'shot':
        fx.auraOf(p)?.react('release', at);
        fx.sfx('flash.release', at.x, at.y, { v: 0.9 });
        break;
      default: break;
    }
  });

  // ------------------------------------------------------------ I HAVE ALREADY WON: still -> zigzag -> reveal -> strike
  on('flash:won', (e) => {
    const p = e.who, r = rec(p), at = pt(p);
    switch (e.stage) {
      case 'still':                                    // stillness sells speed: the aura sinks, one glint in the eyes
        r.dimUntil = now() + WON.still;
        fx.play([{ burst: 'flash.glint', n: 1, dz: 5.6 }], at);
        fx.sfx('flash.hush', at.x, at.y, { v: 0.8 });
        break;
      case 'zip': {
        r.dimUntil = 0; peak(r, LEVELS.max, 0.9);
        const pts = [e.from, ...(e.pts || []), e.dest].filter(Boolean);
        for (let i = 1; i < pts.length; i++) fx.bolt({ ...pts[i - 1], z: 3 }, { ...pts[i], z: 3 }, { life: [0.3, 0.4], regen: [0.03, 0.06], branches: [1, 3], cols: [C.core, C.cyan, C.main], w: 2, stretch: 0.7 });
        if (e.from) fx.afterimage(p, '#ffffff', { life: 0.4, alpha: 0.8, add: true });
        fx.moveName('I HAVE ALREADY WON', { pal: ['#ffffff', C.cyan], rim: C.dark });
        fx.sfx('flash.zip', at.x, at.y, { v: 1, pitch: 0.9 });
        if (!lowMotion()) fx.screen('flash', { life: 0.05, col: C.core, in: 0, out: 0.04, a: 0.35 });
        break;
      }
      case 'hop':
        fx.afterimage(p, C.cyan, { life: 0.3, alpha: 0.6, add: true });
        break;
      case 'reveal':                                   // the silhouette behind him, before anyone hears it
        fx.afterimage(p, '#ffffff', { life: 0.3, alpha: 0.9, add: true });
        fx.play([{ ring: { kind: 'star', r0: 0.3, r1: 2.2, n: 4, life: 0.2, w: 1, cols: ['#ffffff', C.cyan] }, dz: 4 }, { burst: 'flash.glint', n: 2, dz: 4 }], at);
        break;
      case 'strike': {                                 // the delayed impact: the ball pops, the light lands late
        const b = e.at || at;
        fx.auraOf(p)?.react('steal', { x: b.x, y: b.y, z: b.z ?? 4, dir: angOf(e.dir) });
        fx.impact({ x: b.x, y: b.y, z: b.z ?? 4, dur: 0.09, flash: { r: 2.6, col: C.core }, hitStop: lowMotion() ? 0 : 0.06 });        // (q14) no flat frame: a local flash, then the floor bolts
        fx.crawl(b.x, b.y, { n: 5, len: 3, cols: CYAN });
        fx.ring(b.x, b.y, b.z ?? 4, { kind: 'star', r0: 0.5, r1: 4, n: 4, life: 0.3, w: 2, cols: ['#ffffff', C.cyan, C.main], layer: 'air' });
        fx.play([{ burst: 'flash.cyanSpark', n: 14 }, { burst: 'flash.spark', n: 12 }], { x: b.x, y: b.y, z: b.z ?? 4 });
        if (e.victim) fx.stamp('ALREADY WON', e.victim.pos.x, e.victim.pos.y, 8, { pal: ['#ffffff', C.cyan], rim: C.dark });
        fx.shake(3);
        fx.sfx('flash.won', b.x, b.y, { v: 1 });
        break;
      }
      case 'recover':
        if (e.to) fx.bolt(p, { x: e.to.x, y: e.to.y, z: 2 }, { jA: 'hand', life: [0.15, 0.2], branches: [1, 2], cols: CYAN, w: 1 });
        fx.sfx('flash.whip', at.x, at.y, { v: 0.6, pitch: 1.2 });
        break;
      default: break;
    }
  });

  // ------------------------------------------------------------ meters: the Zone and the Awakening
  on('zone:on', (e) => { if (e.who && zw.on(e.who)) { (zw.own(e.who) ? fx.auraOf(e.who) : zw.aura(e.who))?.react('zoneOn', pt(e.who)); fx.moveName('SPEED DRIBBLE', { pal: ['#ffffff', C.zone], rim: C.dark }); fx.sfx('flash.zoneOn', e.who.pos.x, e.who.pos.y, { v: 0.9 }); } });
  on('zone:off', (e) => { if (e.who && e.zone?.id === ZONE_ID) fx.sfx('flash.fizzle', e.who.pos.x, e.who.pos.y, { v: 0.5 }); });
  // the awakening burst lands when the cinematic hands back to play (sim-time effects would sit frozen under it)
  on('awaken:start', (e) => { if (e.who && isFlash(e.who)) rec(e.who).awakePending = true; });
  on('awaken:end', (e) => { if (e.who && recs.has(e.who)) { fx.play([{ burst: 'flash.cyanSpark', n: 8 }, { crawl: { n: 2, len: 1.6, cols: CYAN } }], pt(e.who)); fx.sfx('flash.fizzle', e.who.pos.x, e.who.pos.y, { v: 0.6 }); } });

  // a Flash shooter's release and dunk (any shot, not only SHOOT!)
  on('ball:release', (e) => { if (e.who && isFlash(e.who) && e.kind === 'dunk') fx.auraOf(e.who)?.react('dunk', pt(e.who)); });
  // the failure sounds: an ability refused (cooldown, busy) gives the dull fizzle, not the crack
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('flash.') && e.who?.isPlayer) fx.sfx('flash.fizzle', e.who.pos.x, e.who.pos.y, { v: 0.4 }); });

  sync();
  return { recs, profiles: PROFILES, zones: zw };
}
