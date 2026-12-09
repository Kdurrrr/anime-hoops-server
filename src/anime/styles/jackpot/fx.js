// JACKPOT presentation: the layered aura and every ability's choreography (brief s.4; directive s.6, 5.1-5.4).
// Presentation only: it listens to the layer's bus and draws through src/anime/fx. Nothing here is read by the sim, the
// AI or the rules, and it never touches a body, a ball or a status. (Visual randomness is fx/'s own Math.random.)
//
// States, one aura per athlete wearing JACKPOT (you, rivals, teammates):
//   idle      'hint'      a felt-green disc and a slow emerald flame ring at the feet, gold arcs, a card now and then
//   active    0.7         an ability running: green flame tongues, gold sparks, the emerald trail and afterimages
//   awakened  ALL IN      gold over the green, sevens and chips in the air, a slot-red rim
//   win       max         the JACKPOT pays out: gold flames, coins raining off him, confetti, a 777 ring at the feet
//   lose      0.35        BUST: the colours drain to grey-green, a red flicker, slow dark smoke
//   zone      BLUE FLASH (cool cyan sparks + bolts), YELLOW CARD (yellow cards at the hands), 777 (both, sevens orbiting)
import { definePreset, LEVELS } from '../../fx/index.js';
import { zoneWear } from '../../fx/zonewear.js';
import { PPF, HZ } from '../../../config.js';
import { PAL as C, BOUNCE } from './config.js';
import { IDS, STATUS, isLuckyPass } from './index.js';

const ID = 'jackpot';
const GOLD = ['#fff6c0', C.gold, C.coinRim];
const GREEN = ['#e8fff0', C.green, C.deep];

// ---------------------------------------------------------------- particle presets (prefixed jackpot.)
let presetsDone = false;
function presets() {
  if (presetsDone) return;
  presetsDone = true;
  definePreset('jackpot.mote', { shape: 'ember', colors: ['#e8fff0', C.green, C.deep], life: [0.5, 1.0], size: [1, 2.2], up: [1.5, 3.2], speed: [0.2, 1], drag: 1.2, turb: 3, blend: 'add', alpha: 'fadeOutSoft', flicker: 0.12, spawn: { kind: 'disc', r: 0.3 } });
  definePreset('jackpot.goldMote', { shape: 'ember', colors: ['#fff6c0', C.gold, C.coinRim], life: [0.5, 1.0], size: [1, 2.2], up: [1.5, 3.4], speed: [0.2, 1], drag: 1.2, turb: 3, blend: 'add', alpha: 'fadeOutSoft', flicker: 0.12, spawn: { kind: 'disc', r: 0.3 } });
  definePreset('jackpot.gold', { shape: 'spark', colors: ['#fff6c0', C.gold, C.coinRim], life: [0.2, 0.45], speed: [4, 9], up: [2, 6], gravity: 18, drag: 2, stretch: 0.035, blend: 'add', alpha: 'spikeFade' });
  definePreset('jackpot.card', { shape: 'card', colors: [C.gold, '#ffe9a3'], core: '#fff8e8', back: C.purple, outline: C.gold2, size: [3, 4.2], life: [0.9, 1.5], speed: [1, 3], up: [1.5, 3.5], gravity: 1.5, drag: 1.4, spin: [1, 3], flip: [4, 9], alpha: 'holdIn' });
  definePreset('jackpot.ycard', { shape: 'card', colors: [C.yellow, '#fff6a0'], core: C.yellow, back: '#c8a800', outline: '#8a7400', size: [2.6, 3.6], life: [0.5, 0.9], speed: [0.5, 2], up: [0.5, 2], gravity: 1, drag: 1.4, spin: [1, 3], flip: [4, 8], alpha: 'holdIn' });
  definePreset('jackpot.coin', { shape: 'coin', colors: [C.coin], back: C.coinRim, core: '#fff6c0', size: [2, 3], life: [0.9, 1.3], speed: [2, 5], up: [5, 9], gravity: 24, flip: [8, 14], floor: 'bounce', alpha: 'hold' });
  definePreset('jackpot.chip', { shape: 'chip', colors: [C.red, C.green, C.purple, '#2a2a3a'], colorMode: 'random', back: C.ink, size: [2.5, 3.5], life: [0.9, 1.3], speed: [3, 6], up: [4, 8], gravity: 22, spin: [2, 6], floor: 'bounce', alpha: 'hold' });
  definePreset('jackpot.die', { shape: 'die', colors: ['#f4f0ff'], core: '#f4f0ff', outline: '#2a1c36', size: [3, 3.8], life: [1, 1.4], speed: [3, 6], up: [5, 8], gravity: 24, spin: [2, 5], flip: [6, 10], floor: 'bounce', alpha: 'hold' });
  definePreset('jackpot.seven', { shape: 'glyph7', colors: ['#ffe9a3', C.gold, '#d08a10'], outline: C.ink, size: [5, 7.5], life: [0.8, 1.1], up: [3, 5], speed: [0.5, 1.5], gravity: 5, alpha: 'holdIn' });
  definePreset('jackpot.smallSeven', { shape: 'glyph7', colors: ['#ffe9a3', C.gold], outline: C.ink, size: [3, 4], life: [0.7, 1.1], up: [0.6, 1.4], speed: [0.2, 0.6], drag: 1, alpha: 'bell' });
  definePreset('jackpot.bill', { shape: 'card', colors: [C.bill, '#e8dcae'], core: '#bfe0b0', back: C.deep, outline: '#5a6a40', size: [3, 4], life: [1.2, 1.8], speed: [0.5, 2], up: [1, 3], gravity: 1.2, drag: 1.8, turb: 3, spin: [1, 3], flip: [2, 5], alpha: 'holdIn' });
  definePreset('jackpot.frag', { shape: 'shard', colors: ['#e8fff0', C.green, C.deep], size: [1.4, 2.4], life: [0.25, 0.5], speed: [3, 7], up: [1, 3], spin: [6, 12], gravity: 10, drag: 2, blend: 'add' });
  definePreset('jackpot.goldFrag', { shape: 'shard', colors: ['#fff6c0', C.gold, C.coinRim], size: [1.4, 2.6], life: [0.3, 0.6], speed: [4, 9], up: [1, 4], spin: [6, 12], gravity: 12, drag: 2, blend: 'add' });
  definePreset('jackpot.confetti', { shape: 'shard', colors: [C.gold, C.green, C.red, C.mint, C.purple], colorMode: 'random', size: [1.2, 2], life: [1, 1.6], speed: [3, 7], up: [6, 10], gravity: 9, drag: 1.5, turb: 5, spin: [4, 10], alpha: 'hold' });
  definePreset('jackpot.violet', { shape: 'star4', colors: ['#ffffff', C.violet, C.purple], life: [0.3, 0.6], size: [1.5, 3], speed: [1, 3], up: [0.5, 1.5], drag: 2, blend: 'add', alpha: 'bell' });
  definePreset('jackpot.bust', { shape: 'smoke', colors: ['#3a2a2a', '#1a1414'], size: [2, 4], sizeCurve: 'smoke', life: [0.8, 1.3], speed: [0.2, 0.8], up: [0.4, 1], drag: 1, alphaMax: 0.55, alpha: 'bell' });
  definePreset('jackpot.redSpark', { shape: 'spark', colors: ['#ffd0d0', C.lose, '#7a0c0c'], life: [0.15, 0.35], speed: [3, 7], up: [1, 3], gravity: 14, drag: 3, stretch: 0.03, blend: 'add', alpha: 'spikeFade' });
  definePreset('jackpot.blue', { shape: 'spark', colors: ['#ffffff', C.blue2, C.blue], life: [0.15, 0.35], speed: [5, 11], up: [1, 4], gravity: 12, drag: 3, stretch: 0.03, blend: 'add', alpha: 'spikeFade' });
  definePreset('jackpot.dust', { shape: 'smoke', colors: ['#6a6a5a', '#3a3a30'], size: [2, 4], sizeCurve: 'smoke', life: [0.3, 0.6], speed: [1, 3], layer: 'ground', alphaMax: 0.5, alpha: 'fadeOut' });
}

// ---------------------------------------------------------------- the aura profiles (one per state mix)
const REACT = {
  footPlant: [{ burst: 'jackpot.mote', n: 2 }],
  bounce: [{ ring: { kind: 'ellipse', r0: 0.2, r1: 1.2, life: 0.22, w: 1, cols: ['#ffffff', C.gold, C.coinRim] } }, { burst: 'jackpot.gold', n: 3 }],
  hardStop: [{ ring: { kind: 'crescent', r0: 0.6, r1: 2.4, life: 0.28, w: 2, arc: 2.6, cols: ['#ffffff', C.mint, C.green], dir: 'with' } }, { burst: 'jackpot.frag', n: 8, dir: 'with', spread: 1.6 }, { pulse: 0.3 }],
  accel: [{ decal: 'streak', alongDir: true, r: 2.2, col: C.green, life: 0.5, w: 1 }],
  steal: [{ impact: { dur: 0.06, flash: { r: 2.5, col: C.mint }, ring: { r1: 5, col: C.green } } }, { pulses: { kind: 'jagged', n: 3, gap: 0.06, r1: 4, cols: ['#ffffff', C.green, C.deep], w: 2 } }, { burst: 'jackpot.chip', n: 6 }, { burst: 'jackpot.coin', n: 8 }, { burst: 'jackpot.seven', n: 3, at: 0.08 }, { pulse: 0.6 }, { flash: '#ffffff' }],
  ankle: [{ crawl: { n: 4, len: 2.5, cols: ['#ffffff', C.green, C.purple] } }, { burst: 'jackpot.chip', n: 8 }, { pulses: { kind: 'ellipse', n: 2, r1: 3.5, cols: ['#ffffff', C.gold] } }, { shake: 2 }],
  block: [{ ring: { kind: 'star', r0: 0.4, r1: 2.4, n: 4, life: 0.2, w: 1, cols: ['#ffffff', C.gold] }, dz: 6 }, { burst: 'jackpot.chip', n: 5, dz: 6 }],
  release: [{ ring: { kind: 'rays', r0: 0.5, r1: 2.4, n: 8, life: 0.2, w: 1, cols: ['#ffffff', C.gold] }, dz: 6 }, { burst: 'jackpot.gold', n: 6, dz: 6 }],
  dunk: [{ burst: 'jackpot.coin', n: 10 }, { burst: 'jackpot.chip', n: 4 }, { pulses: { kind: 'ellipse', n: 2, r1: 3, cols: ['#ffffff', C.gold] } }, { shake: 2 }],
  zoneOn: [{ pulses: { kind: 'ellipse', n: 3, gap: 0.07, r1: 3.6, cols: ['#ffffff', C.gold, C.red], w: 2 } }, { burst: 'jackpot.seven', n: 3 }, { burst: 'jackpot.coin', n: 10 }, { flash: C.gold }],
  awakenOn: [{ impact: { dur: 0.07, flash: { r: 3, col: '#fff6c8' }, ring: { r1: 6, col: C.gold } } }, { pulses: { kind: 'jagged', n: 4, gap: 0.05, r1: 4.5, cols: ['#ffffff', C.gold, C.green], w: 2 } }, { burst: 'jackpot.chip', n: 14 }, { burst: 'jackpot.chip', n: 8, at: 0.04 }, { burst: 'jackpot.seven', n: 3, at: 0.06 }, { decal: 'glyph', glyph: 'seven', r: 2.2, col: C.gold, life: 3 }, { shake: 2 }, { flash: C.gold }],
};
function profile({ awake = false, zone = null, win = false, lose = false } = {}) {
  const gold = win || awake;
  const flame = lose ? ['#9ab0a0', '#4a6a58', '#22342a'] : gold ? ['#fff6c0', C.gold, C.green] : ['#e8fff0', C.green, '#0f8f6a'];
  const P = {
    id: `jackpot${awake ? '.A' : ''}${win ? '.W' : ''}${lose ? '.L' : ''}${zone ? '.' + zone : ''}`,
    blend: 3.5, pulse: { rate: lose ? 0.8 : 1.6, depth: 0.16 }, flicker: lose ? 0.35 : 0.12,
    ground: [
      { type: 'disc', r: [0.9, 1.7], col: lose ? '#2a3a30' : C.deep, density: [0.18, 0.42] },
      { type: 'flameRing', r: [1.0, 1.7], teeth: 9, jag: [0.25, 0.55], cols: [lose ? '#6a8a78' : gold ? C.gold : C.green, null], w: 1, spin: lose ? 0.3 : 0.9 },
      { type: 'arcs', r: [1.7, 2.3], n: 2, span: 0.6, spin: -1.4, col: lose ? '#7a2020' : awake ? C.red : C.gold, w: 1, detail: 0.7 },
    ],
    light: { col: lose ? '#4a5a50' : gold ? C.gold : C.green, r: [1.6, 3], k: [0.25, lose ? 0.35 : 0.65] },
    outline: { cols: lose ? ['#3a4a40', '#7a8a80'] : awake ? [C.red, C.gold] : [C.deep, C.green], thick: [0.25, 0.9], pulse: 1.6, protrude: [1, 10], alpha: [0.5, 1], add: !lose },
    tongues: [
      { variant: 'flame', rate: [3, 10], max: [2, 6], len: [1.6, 3.2], w: [3, 5], life: [0.4, 0.7], cols: lose ? ['#3a4a40', '#22342a', '#141c18'] : ['#1aa860', '#0b6a3e', '#063a22'], rise: 0.9, bend: 1.2, spread: 0.8, curl: 0.8, add: false },
      { variant: 'flame', rate: [5, lose ? 8 : 22], max: [3, lose ? 5 : 12], len: [1.2, 2.8], w: [2, 4], life: [0.3, 0.6], cols: flame, rise: 1, bend: 1.3, spread: 0.6, curl: 1.4, add: !lose },
    ],
    particles: [
      { preset: gold ? 'jackpot.goldMote' : 'jackpot.mote', rate: [3, lose ? 5 : 16], at: 'feet', r: 1 },
      { preset: 'jackpot.gold', rate: [0, lose ? 0 : 5], at: 'body', layer: 'air' },
      { preset: 'jackpot.chip', rate: [0, 0.9], at: 'ring', r: 1.5, z: [2, 5] },      // (q14: chips, not cards - cards are the Dealer's and the Joker's)
    ],
    // (q14) aura family GEOMETRIC: two stacked tiers of flat eight-sided chips orbiting him at the waist and chest,
    // stepping round in ten clicks like a reel or a wheel's pockets, emerald with gold edges (gold when awake), drawn
    // in toward him on a move; plus a low emerald light on the felt. Not Vampire's crown, not Luh's squares.
    family: lose ? null : [
      { type: 'geometric', n: awake ? [6, 9] : [4, 7], sides: 8, size: [0.2, 0.28], r: [1.15, awake ? 1.5 : 1.35], h: [0.42, 0.62], rings: 2, spin: awake ? 0.32 : 0.22, step: 10, selfSpin: 0, layout: 'orbit', converge: 0.5, lattice: false, fill: 0.7, cols: [gold ? '#fff6c0' : '#e8fff0', gold ? C.gold : C.green, gold ? '#7a5a10' : C.deep], front: 0.75 },
      { type: 'atmospheric', mist: null, smoke: null, ghost: null, light: { col: gold ? C.gold : C.green, r: [0.8, 1.2], k: [0.04, 0.12] }, front: 0 },
    ],
    states: { idle: 0.3, walk: 0.45, sprint: 0.8, dribble: 0.6, ability: 0.95, awakened: 0.3 },
    trail: { joint: 'body', cols: gold ? ['#fff6c0', C.gold, C.green] : ['#e8fff0', C.green, C.deep], width: 5, life: 0.32, minSpeed: 8, breakPreset: gold ? 'jackpot.goldFrag' : 'jackpot.frag', breakAngle: 0.8 },
    afterimage: { col: gold ? C.gold : C.green, minK: 0.7, every: 0.07, minSpeed: 14, life: 0.22, alpha: 0.4, add: true },
    react: { ...REACT },
  };
  if (awake) P.particles.push({ preset: 'jackpot.chip', rate: [0, 1.2], at: 'ring', r: 1.6, z: [1, 3] }, { preset: 'jackpot.smallSeven', rate: [0, 1.5], at: 'head', layer: 'air' });
  if (win) {
    P.particles.push({ preset: 'jackpot.coin', rate: [1, 5], at: 'body', layer: 'air' }, { preset: 'jackpot.confetti', rate: [0, 3], at: 'head', layer: 'air' }, { preset: 'jackpot.bill', rate: [0, 1], at: 'ring', r: 1.8, z: [3, 6] });
    P.ground.push({ type: 'glyph', glyph: 'seven', r: 2.4, spin: 0.6, col: C.gold, n: 3, alpha: 0.8 });
  }
  if (lose) {
    P.particles = [P.particles[0], { preset: 'jackpot.bust', rate: [1, 4], at: 'head', layer: 'air' }, { preset: 'jackpot.redSpark', rate: [0, 2], at: 'feet' }];
    P.afterimage = null;
  }
  if (zone === 'blue' || zone === 'triple') {
    P.particles.push({ preset: 'jackpot.blue', rate: [3, 10], at: 'feet' });
    P.bolts = { rate: [0.5, 5], r: 1.3, cols: ['#ffffff', C.blue2, C.blue], w: 1, life: [0.06, 0.12], branches: [0, 1] };
  }
  if (zone === 'yellow' || zone === 'triple') P.particles.push({ preset: 'jackpot.ycard', rate: [1, 4], at: 'hands', layer: 'air' });
  if (zone === 'triple') P.ground.push({ type: 'glyph', glyph: 'seven', r: 2.0, spin: -0.9, col: C.red, n: 3, alpha: 0.9 });
  if (zone) P.react = { ...P.react, bounce: [...REACT.bounce, { burst: zone === 'blue' ? 'jackpot.blue' : 'jackpot.gold', n: 3 }] };
  return P;
}
const CACHE = new Map();
const profileFor = (key, o) => { let P = CACHE.get(key); if (!P) { P = profile(o); CACHE.set(key, P); } return P; };
// directive 11: 777 worn by another Style - the Zone parts alone (no felt disc, no green flame: that is JACKPOT's look),
// a second aura beside the wearer's own (fx/zonewear.js)
function zoneProfile(outcome) {
  const blue = outcome === 'blue' || outcome === 'triple', yellow = outcome === 'yellow' || outcome === 'triple', triple = outcome === 'triple';
  const P = {
    id: `jackpot.zone.${outcome || 'none'}`, blend: 4, pulse: { rate: 1.6, depth: 0.12 }, flicker: 0.1,
    ground: [{ type: 'arcs', r: [1.6, 2.2], n: 2, span: 0.6, spin: -1.4, col: blue && !triple ? C.blue2 : yellow && !triple ? C.yellow : C.gold, w: 1, detail: 0.7 }],
    light: { col: blue && !triple ? C.blue2 : C.gold, r: [1.2, 2.2], k: [0.15, 0.4] },
    particles: [{ preset: 'jackpot.gold', rate: [0, 3], at: 'body', layer: 'air' }],
    react: { zoneOn: REACT.zoneOn, bounce: [{ burst: blue && !triple ? 'jackpot.blue' : 'jackpot.gold', n: 3 }] },
  };
  if (blue) {
    P.particles.push({ preset: 'jackpot.blue', rate: [3, 10], at: 'feet' });
    P.bolts = { rate: [0.5, 5], r: 1.3, cols: ['#ffffff', C.blue2, C.blue], w: 1, life: [0.06, 0.12], branches: [0, 1] };
  }
  if (yellow) P.particles.push({ preset: 'jackpot.ycard', rate: [1, 4], at: 'hands', layer: 'air' });
  if (triple) P.ground.push({ type: 'glyph', glyph: 'seven', r: 2.0, spin: -0.9, col: C.red, n: 3, alpha: 0.9 });
  return P;
}
const ZCACHE = new Map();
const zoneProfileFor = (outcome) => { let P = ZCACHE.get(outcome); if (!P) { P = zoneProfile(outcome); ZCACHE.set(outcome, P); } return P; };

// ---------------------------------------------------------------- install
export function installFx(anime) {
  const fx = anime.fx, layer = anime.layer;
  if (!fx || !layer) return null;
  presets();
  const recs = new Map();                 // athlete -> { au, key, runs, peak, peakUntil, awakePending }
  const tracked = new Map();              // a Lucky Pass ball -> its thrower (to see who ends up with it)
  const now = () => layer.now?.() ?? 0;
  const isJp = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0, speed: Math.hypot(p.vel?.x || 0, p.vel?.y || 0) });
  const anim = () => anime.anim;
  const lowMotion = () => !!fx.Q.reducedMotion;
  const has = (p, id) => !!p.anime?.statuses?.some((s) => s.id === id);
  const sfx = (name, x, y, o = {}) => fx.sfx(name, x, y, o);
  // 777 follows its wearer (directive 11): JACKPOT's own aura carries it for a JACKPOT, a Zone-only aura for anyone else
  const zw = zoneWear(anime, { style: ID, name: 'jackpot', looks: { [IDS.zone]: (p, z) => zoneProfileFor(z?.outcome || 'triple') } });

  function rec(p) {
    let r = recs.get(p);
    if (!r) { r = { p, au: null, key: null, runs: new Map(), peak: 0, peakUntil: 0, awakePending: false }; recs.set(p, r); }
    return r;
  }
  function sync() {
    const t = now();
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isJp(p)) { if (r) { r.au?.detach(); recs.delete(p); } continue; }
      r = rec(p);
      const st = p.anime, awake = !!st?.awaken?.active, zone = st?.zone?.active && st.zone.id === IDS.zone ? st.zone.outcome : null;
      const win = has(p, STATUS.win), lose = !win && has(p, STATUS.lose);
      const key = `${awake ? 'A' : ''}${win ? 'W' : ''}${lose ? 'L' : ''}${zone || ''}`;
      const P = profileFor(key, { awake, zone, win, lose });
      if (!r.au || !r.au.alive) { r.au = fx.aura(p, P, 'hint'); r.key = key; }
      else if (r.key !== key) { r.au.setProfile(P); r.key = key; }
      let lv = win ? LEVELS.max : awake ? LEVELS.awakened : zone ? LEVELS.active : LEVELS.hint;
      if (r.runs.size) lv = Math.max(lv, 0.7);
      if (t < r.peakUntil) lv = Math.max(lv, r.peak);
      if (lose) lv = Math.min(lv, 0.35);
      r.au.setLevel(lv);
      if (r.awakePending && !anim()?.cinePlaying?.()) { r.awakePending = false; r.au.react('awakenOn', pt(p)); }
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach(); recs.delete(p); }
    // Lucky Pass balls: who ends up with one (an Intercept takes it: the card seal shatters)
    for (const b of anime.balls || []) if (isLuckyPass(b) && !tracked.has(b)) tracked.set(b, { by: b.by, t: t });
    for (const [b, T] of tracked) {
      const holder = anime.world.athletes.find((a) => a.ball === b);
      if (holder) {
        tracked.delete(b);
        const at = pt(holder, 4);
        if (T.by && !layer.engine.sameTeam(holder, T.by)) {
          fx.play([{ burst: 'jackpot.chip', n: 8, dir: 'random' }, { burst: 'jackpot.goldFrag', n: 14 }, { ring: { kind: 'jagged', r0: 0.4, r1: 2.6, life: 0.22, w: 2, cols: ['#ffffff', C.gold, C.purple] } }], at);
          fx.stamp('BUSTED', at.x, at.y, 7, { pal: ['#ffd0d0', C.lose], rim: C.ink });
          sfx('jackpot.shatter', at.x, at.y, { v: 0.9 });
        } else {
          fx.play([{ burst: 'jackpot.gold', n: 6 }, { ring: { kind: 'circle', r0: 0.3, r1: 1.4, life: 0.16, w: 1, cols: ['#ffffff', C.gold] } }], at);
          sfx('jackpot.coin', at.x, at.y, { v: 0.6 });
        }
      } else if (!(anime.balls || []).includes(b) || t - T.t > 4) tracked.delete(b);
    }
  }
  const peak = (r, k, dur) => { r.peak = k; r.peakUntil = now() + dur; };
  anime.hooks.frame.push(() => { try { sync(); } catch (e) { layer.report?.(e, 'jackpot fx sync'); } });

  // a Lucky Pass ball in the air: a gold card seal orbiting it (air layer, world pixels)
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = now();
      for (const b of tracked.keys()) {
        if (!(anime.balls || []).includes(b)) continue;
        const X = Math.round(b.x * PPF), Y = Math.round((b.y - b.z * HZ) * PPF);
        for (let i = 0; i < 3; i++) {
          const a = t * 9 + (i / 3) * Math.PI * 2, x = X + Math.round(Math.cos(a) * 5), y = Y + Math.round(Math.sin(a) * 3);
          ctx.fillStyle = C.ink; ctx.fillRect(x - 2, y - 3, 4, 6);
          ctx.fillStyle = C.gold; ctx.fillRect(x - 1, y - 2, 2, 4);
        }
      }
    } catch (e) { layer.report?.(e, 'jackpot pass seal'); }
  });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `jackpot fx ${type}`); } });
  const mine = (e) => e.ab?.id?.startsWith('jackpot.') && e.who;

  on('ability:start', (e) => { if (mine(e)) rec(e.who).runs.set(e.run || e.ab.id, e.ab.id); });
  on('ability:end', (e) => { if (e.who && recs.has(e.who)) recs.get(e.who).runs.delete(e.run || e.ab?.id); });

  // ------------------------------------------------------------ every ability's beats, from its phases
  on('ability:phase', (e) => {
    if (!mine(e)) return;
    const p = e.who, r = rec(p), at = pt(p), id = e.ab.id, d = e.run?.data || {}, ph = e.phase;
    if (id === IDS.bounce) {
      // (the route is planned as the bounce phase starts: it's in run.data from the bypass on)
      if (ph === 'prep') {                       // anticipation: down low, the ball by the floor, a gold glint
        anim()?.pose(p, 'lowBounce', 0.5, {});
        fx.play([{ burst: 'jackpot.gold', n: 4 }, { ring: { kind: 'ellipse', r0: 1.6, r1: 0.4, life: 0.12, w: 1, cols: ['#ffffff', C.gold] } }], at);
        sfx('jackpot.card', at.x, at.y, { v: 0.5 });
      } else if (ph === 'bypass') {             // the swing round him: emerald streak, afterimages, cards fanned behind
        const P = d.plan, b = P?.bounce || at;
        const dt = Math.max(0, BOUNCE.ballBounceAt * (BOUNCE.bounceT + BOUNCE.bypass) - BOUNCE.bounceT);
        fx.play([{ ring: { kind: 'ellipse', r0: 0.2, r1: 1.8, life: 0.25, w: 2, cols: ['#ffffff', C.gold, C.coinRim] }, at: dt }, { burst: 'jackpot.coin', n: 5, at: dt }, { decal: 'glyph', glyph: 'card', r: 1.2, col: C.gold, life: 1.2, at: dt }, { sfx: 'jackpot.bounce', at: dt, v: 0.9 }], { x: b.x, y: b.y, z: 0, dir: at.dir });
        peak(r, LEVELS.max, 0.4);
        fx.afterimage(p, C.green, { life: 0.3, alpha: 0.6, add: true });
        fx.afterimage(p, C.gold, { life: 0.22, alpha: 0.5, add: true });
        fx.play([{ burst: 'jackpot.chip', n: 4, dir: 'back', spread: 1.2 }, { burst: 'jackpot.frag', n: 6, dir: 'back', spread: 1 }], at);
        fx.moveName('LUCKY BOUNCE', { pal: ['#e8fff0', C.green], rim: C.deep });
        sfx('jackpot.swish', at.x, at.y, { v: 0.9 });
      }
    } else if (id === IDS.pass || id === IDS.passSteal) {
      if (ph === 'windup') {                     // the card seal behind the ball
        fx.play([{ decal: 'glyph', glyph: 'card', r: 1.4, col: C.gold, life: 0.8 }, { burst: 'jackpot.chip', n: 3, dz: 4 }, { ring: { kind: 'rays', r0: 0.4, r1: 1.8, n: 6, life: 0.16, w: 1, cols: ['#ffffff', C.gold] }, dz: 4 }], at);
        sfx('jackpot.seal', at.x, at.y, { v: 0.9 });
      } else if (ph === 'release') {
        fx.moveName('LUCKY PASS', { pal: ['#fff6c8', C.gold], rim: C.deep });
        fx.afterimage(p, C.gold, { life: 0.2, alpha: 0.5, add: true });
      }
    } else if (id === IDS.steal) {
      if (ph === 'windup') { anim()?.pose(p, 'anticipationCrouch', 0.15); fx.play([{ burst: 'jackpot.mote', n: 6 }, { ring: { kind: 'ellipse', r0: 2, r1: 0.4, life: 0.14, w: 1, cols: ['#ffffff', C.green] } }], at); sfx('jackpot.card', at.x, at.y, { v: 0.6, pitch: 0.8 }); }
      else if (ph === 'track') { peak(r, 0.9, 0.4); fx.afterimage(p, C.green, { life: 0.25, alpha: 0.55, add: true }); fx.play([{ burst: 'jackpot.dust', n: 3, dir: 'back', spread: 0.8 }, { decal: 'streak', alongDir: true, r: 2.4, col: C.green, life: 0.6, w: 1 }], at); }
      else if (ph === 'strike') { const T = d.tgt, aim = T?.kind === 'carrier' ? T.who.pos : T?.ball; anim()?.pose(p, 'reachSteal', 0.2, aim ? { at: { x: aim.x, y: aim.y, z: 3 } } : {}); }
    } else if (id === IDS.dash) {
      if (ph === 'plant') { anim()?.pose(p, 'lean', 0.12, { dir: e.run?.target?.dir ? Math.atan2(e.run.target.dir.y, e.run.target.dir.x) : at.dir }); fx.play([{ burst: 'jackpot.coin', n: 4, dir: 'back', spread: 1 }], at); }
      else if (ph === 'dash') {
        peak(r, LEVELS.max, 1.0);
        const dd = e.run?.target?.dir, a = dd ? Math.atan2(dd.y, dd.x) : at.dir;
        fx.play([{ burst: 'jackpot.coin', n: 8, dir: a + Math.PI, spread: 1.2 }, { burst: 'jackpot.dust', n: 5, dir: a + Math.PI, spread: 0.9 }, { ring: { kind: 'directional', r0: 0.4, r1: 2.6, life: 0.18, w: 2, cols: ['#ffffff', C.gold, C.green] } }], { ...at, dir: a });
        fx.afterimage(p, C.gold, { life: 0.3, alpha: 0.6, add: true });
        if (!lowMotion()) fx.kick(Math.cos(a) * 2, Math.sin(a) * 2);
        fx.moveName('LUCKY DASH', { pal: ['#fff6c8', C.gold], rim: C.deep });
        sfx('jackpot.dash', at.x, at.y, { v: 1 });
      } else if (ph === 'stop') { fx.play([{ burst: 'jackpot.coin', n: 5 }, { ring: { kind: 'ellipse', r0: 0.3, r1: 2, life: 0.2, w: 1, cols: ['#ffffff', C.gold] } }], at); sfx('jackpot.coin', at.x, at.y, { v: 0.6 }); }
    } else if (id === IDS.stun) {
      const q = d.q;
      if (ph === 'gesture') { anim()?.pose(p, 'point', 0.3, q ? { at: q } : {}); fx.play([{ burst: 'jackpot.violet', n: 6, dz: 5 }], at); }
      else if (ph === 'cast' && q) {
        const v = pt(q);
        fx.play([{ decal: 'glyph', glyph: 'dice', r: 1.8, col: C.violet, life: 3 }, { pulses: { kind: 'hex', n: 2, gap: 0.08, r1: 2.6, cols: ['#ffffff', C.violet, C.purple], w: 1 } }, { burst: 'jackpot.violet', n: 10, dz: 4 }, { burst: 'jackpot.die', n: 2, dz: 6 }], v);
        fx.bolt(p, q, { jA: 'hand', jB: 'chest', life: [0.2, 0.26], regen: [0.04, 0.07], branches: [0, 1], cols: ['#ffffff', C.violet, C.purple], w: 1 });
        fx.moveName('LUCKY STUN', { pal: ['#f4f0ff', C.violet], rim: C.ink });
        sfx('jackpot.curse', v.x, v.y, { v: 1 });
      }
    } else if (id === IDS.dice) {
      if (ph === 'roll') { anim()?.pose(p, 'reachSteal', 0.25, { dir: at.dir }); fx.play([{ burst: 'jackpot.die', n: 2, dir: 'with', spread: 0.5, dz: 4 }, { burst: 'jackpot.gold', n: 5, dz: 4 }], at); fx.moveName('LOADED DICE', { pal: ['#f4f0ff', C.violet], rim: C.ink }); sfx('jackpot.rattle', at.x, at.y, { v: 0.9 }); }
    } else if (id === IDS.shot) {
      if (ph === 'gather') { fx.play([{ decal: 'glyph', glyph: 'seven', r: 1.6, col: C.gold, life: 1.2 }, { burst: 'jackpot.smallSeven', n: 2, dz: 6 }], at); }
      else if (ph === 'shot') { peak(r, LEVELS.max, 0.6); fx.moveName('LUCKY SHOT', { pal: ['#fff6c8', C.gold], rim: C.deep }); fx.play([{ ring: { kind: 'rays', r0: 0.5, r1: 2.8, n: 8, life: 0.22, w: 1, cols: ['#ffffff', C.gold] }, dz: 6 }, { burst: 'jackpot.coin', n: 6, dz: 6 }], at); sfx('jackpot.ding', at.x, at.y, { v: 1 }); }
    } else if (id === IDS.pull) {
      if (ph === 'sigil') { anim()?.pose(p, 'handsUpWide', 0.3); fx.play([{ decal: 'glyph', glyph: 'seven', r: 2, col: C.violet, life: 2 }, { burst: 'jackpot.violet', n: 6 }], at); }
      else if (ph === 'pull') { fx.moveName('LUCKY PULL', { pal: ['#f4f0ff', C.violet], rim: C.ink }); sfx('jackpot.pull', at.x, at.y, { v: 1 }); }
    } else if (id === IDS.jackpot) {
      if (ph === 'spin') anim()?.pose(p, 'gatherPower', 0.3);
    }
  });

  // ------------------------------------------------------------ results
  on('ability:resolve', (e) => {
    if (!mine(e)) return;
    const p = e.who, at = pt(p), id = e.ab.id, res = e.result || {}, d = e.run?.data || {};
    if (id === IDS.bounce && e.ok && res.victim) {
      const q = res.victim, v = pt(q, 5);
      anim()?.react?.stunned(q, 1.0, { marks: true });
      fx.play([{ burst: 'jackpot.chip', n: 6 }, { burst: 'jackpot.smallSeven', n: 2 }], v);
      fx.stamp('LUCKY!', v.x, v.y, 7, { pal: ['#fff6c8', C.gold], rim: C.deep });
      sfx('jackpot.chips', v.x, v.y, { v: 0.8 });
    } else if (id === IDS.steal) {
      if (e.ok) {
        const b = p.ball || at;
        fx.auraOf(p)?.react('steal', { x: b.x ?? at.x, y: b.y ?? at.y, z: 3, dir: at.dir });
        fx.impact({ x: at.x, y: at.y, z: 3, dur: 0.06, bg: lowMotion() ? undefined : C.deep, who: res.victim ? [p, res.victim] : [p], silCol: C.ink, lines: { n: 20, col: C.gold, inner: 0.35 }, hitStop: lowMotion() ? 0 : 0.05 });
        fx.moveName('JACKPOT STEAL', { pal: ['#e8fff0', C.green], rim: C.deep });
        sfx('jackpot.snatch', at.x, at.y, { v: 1 });
      } else {
        fx.play([{ burst: 'jackpot.dust', n: 4 }, { burst: 'jackpot.chip', n: 2 }], at);
        if (e.run?.result?.reason === 'crossed up') fx.stamp('CROSSED!', at.x, at.y, 6, { pal: ['#ffd0d0', C.lose], rim: C.ink });
        sfx('jackpot.whiff', at.x, at.y, { v: 0.7 });
      }
    } else if (id === IDS.pull && e.ok && res.dunk) {
      fx.stamp('PULLED!', at.x, at.y, 8, { pal: ['#f4f0ff', C.violet], rim: C.ink });
    }
  });
  // the follow-up waiting in a slot: a coin ping over the player
  on('followup:unlock', (e) => { if (e.who && isJp(e.who)) { fx.play([{ burst: 'jackpot.coin', n: 3, dz: 7 }], pt(e.who)); sfx('jackpot.ready', e.who.pos.x, e.who.pos.y, { v: 0.6 }); } });
  // a pulled ball: violet motes ride it home (the possession arrives by the ordinary catch)
  on('possession', (e) => { if (e.how === 'luckyPull' && e.who) fx.play([{ burst: 'jackpot.violet', n: 8 }], pt(e.who, 4)); });

  // ------------------------------------------------------------ JACKPOT's result lands as the slot cinematic hands back
  on('status:apply', (e) => {
    const s = e.status, q = e.who;
    if (!s || e.refreshed || !q) return;
    if (s.id === STATUS.win) {
      const at = pt(q);
      fx.play([{ burst: 'jackpot.coin', n: 20 }, { burst: 'jackpot.confetti', n: 24 }, { burst: 'jackpot.bill', n: 8 }, { burst: 'jackpot.seven', n: 3 }, { pulses: { kind: 'ellipse', n: 3, gap: 0.08, r1: 4, cols: ['#ffffff', C.gold, C.red], w: 2 } }], at);
      rec(q).au?.flash('#fff6c8', 0.25);
      peak(rec(q), LEVELS.max, 1);
      fx.shake(2);
    } else if (s.id === STATUS.lose) {
      const at = pt(q);
      fx.play([{ burst: 'jackpot.bust', n: 10 }, { burst: 'jackpot.redSpark', n: 8 }, { burst: 'jackpot.chip', n: 4 }], at);
      rec(q).au?.flash(C.lose, 0.2);
    } else if (s.id === STATUS.ankles) {
      // the WIN's dribble: ankles broken by a Jackpot
      const by = s.by, at = pt(q);
      if (by) fx.auraOf(by)?.react('ankle', at);
      fx.decal('crack', at.x, at.y, { r: 2.2, branches: 5, life: 2, col: '#101313', col2: C.gold, w: 1 });
      fx.stamp('ANKLES!', at.x, at.y, 7, { pal: ['#fff6c8', C.gold], rim: C.deep });
      sfx('jackpot.chips', at.x, at.y, { v: 1 });
    } else if (s.id === STATUS.luckyStun) {
      anim()?.react?.stunned(q, s.dur ?? 3, { marks: true });
    } else if (s.id === STATUS.crossed) {
      anim()?.react?.stumble(q, s.dur ?? 0.9, { dir: q.facing + Math.PI });
    }
  });
  on('status:expire', (e) => { if (e.who && (e.status?.id === STATUS.win || e.status?.id === STATUS.lose)) sfx('jackpot.fizzle', e.who.pos.x, e.who.pos.y, { v: 0.6 }); });

  // ------------------------------------------------------------ meters: the Zone and the Awakening
  on('zone:on', (e) => {
    if (!e.who || e.zone?.id !== IDS.zone) return;
    (zw.own(e.who) ? fx.auraOf(e.who) : zw.aura(e.who))?.react('zoneOn', pt(e.who));
    const name = { blue: 'BLUE FLASH', yellow: 'YELLOW CARD', triple: '777' }[e.outcome] || '777';
    const pal = e.outcome === 'blue' ? ['#ffffff', C.blue] : e.outcome === 'yellow' ? ['#ffffff', C.yellow] : ['#fff6c8', C.red];
    fx.moveName(name, { pal, rim: C.ink });
    sfx('jackpot.zone', e.who.pos.x, e.who.pos.y, { v: 0.9 });
  });
  on('zone:off', (e) => { if (e.who && e.zone?.id === IDS.zone) sfx('jackpot.fizzle', e.who.pos.x, e.who.pos.y, { v: 0.5 }); });
  on('awaken:start', (e) => { if (e.who && isJp(e.who)) rec(e.who).awakePending = true; });
  on('awaken:end', (e) => { if (e.who && recs.has(e.who)) { fx.play([{ burst: 'jackpot.chip', n: 6 }, { burst: 'jackpot.mote', n: 6 }], pt(e.who)); sfx('jackpot.fizzle', e.who.pos.x, e.who.pos.y, { v: 0.6 }); } });

  // any Jackpot's release, dunk and block (not only the abilities)
  on('ball:release', (e) => { if (e.who && isJp(e.who) && e.kind === 'dunk') fx.auraOf(e.who)?.react('dunk', pt(e.who)); else if (e.who && isJp(e.who) && e.kind === 'shot') fx.auraOf(e.who)?.react('release', pt(e.who)); });
  on('ball:block', (e) => { if (e.by && isJp(e.by)) fx.auraOf(e.by)?.react('block', e.at ? { ...e.at, dir: 0 } : pt(e.by, 6)); });
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('jackpot.') && e.who?.isPlayer && e.rejected) sfx('jackpot.fizzle', e.who.pos.x, e.who.pos.y, { v: 0.35 }); });

  sync();
  return { recs, profileFor, zones: zw };
}
export const install = installFx;
