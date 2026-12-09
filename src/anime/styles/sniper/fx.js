// SNIPER presentation: the layered aura, the drawn glasses, the arc trace and every ability's choreography (brief s.4;
// directive s.7 "precise, elegant, calm and devastating from long range"; a starlight palette, reticle geometry,
// constellations, a held follow-through, silence before the release and then the swish).
// Presentation only: it listens to the layer's bus and draws through src/anime/fx. Nothing here is read by the sim, the
// AI or the rules; it never touches a body, a ball or a status. Visual randomness is fx/'s own (Math.random).
//
// States (one aura per athlete wearing SNIPER, the player, rivals and teammates alike):
//   idle      'hint'      a slow reticle and tick ring at the feet, a few motes
//   active    0.7         an ability running: the reticle tightens, stars orbit, the outline wakes
//   awakened  'awakened'  TOTAL STAR ALIGNMENT: the gold constellation turns under him, more stars, gold in the rim
//   zone      LIMITLESS (the ticks ring widens, a pale-blue rim) / QUICK DRAW (everything turns faster, motes at the hands)
import { definePreset, LEVELS } from '../../fx/index.js';
import { zoneWear } from '../../fx/zonewear.js';
import { PPF, HZ } from '../../../config.js';
import { ID, IDS, masteryOf } from './index.js';
import { CFG, PAL as C } from './config.js';

const STARCOLS = ['#ffffff', C.mint, C.emerald];

function presets() {
  definePreset('sniper.star', { shape: 'star4', colors: [C.white, C.mint, C.emerald], life: [0.7, 1.3], size: [1, 2.6], speed: [0.1, 0.4], up: [0.2, 0.6], drag: 1, blend: 'add', alpha: 'bell', flicker: 0.08 });
  definePreset('sniper.goldStar', { shape: 'star4', colors: ['#ffffff', C.gold, C.paleGold], life: [0.8, 1.4], size: [1.5, 3], speed: [0.1, 0.5], up: [0.2, 0.6], drag: 1, blend: 'add', alpha: 'bell', flicker: 0.1 });
  definePreset('sniper.orbit', { shape: 'sigil', colors: [C.white, C.mint], core: '#ffffff', life: [1.4, 2.2], size: [1, 2.2], orbit: 2.4, follow: true, spawn: { kind: 'ring', r: 1.5, z: [2.2, 5] }, blend: 'add', alpha: 'bell' });
  definePreset('sniper.burst', { shape: 'spark', colors: ['#ffffff', C.mint, C.emerald], dir: 'random', life: [0.15, 0.3], speed: [8, 14], drag: 6, stretch: 0.04, blend: 'add', alpha: 'spikeFade' });
  definePreset('sniper.dust', { shape: 'px', colors: [C.paleGold, C.mint], life: [0.6, 1], size: 1, up: [0.3, 0.8], speed: [0.1, 0.3], drag: 1, blend: 'add', alpha: 'bell' });
  definePreset('sniper.shard', { shape: 'shard', colors: ['#ffffff', C.mint, C.emerald], life: [0.35, 0.7], size: [1.5, 3], speed: [6, 12], up: [2, 5], gravity: 16, drag: 1.5, spin: [-8, 8], blend: 'add', alpha: 'fadeOut' });
  definePreset('sniper.flame', { shape: 'ember', colors: [C.flameY, C.flame, C.forest], trail: 3, life: [0.2, 0.4], size: [1, 2], speed: [0.5, 2], up: [2, 4], drag: 2, blend: 'add', alpha: 'flame' });
  definePreset('sniper.fleck', { shape: 'px', colors: ['#ffffff', C.mint], life: [0.08, 0.18], size: 1, speed: [2, 5], up: [0.5, 2], drag: 4, blend: 'add', alpha: 'spikeFade' });
}

// ---------------------------------------------------------------- the aura profiles (lab DEMO_PROFILES.sniper's shape)
const REACT = {
  footPlant: [{ ring: { kind: 'circle', r0: 0.1, r1: 0.6, life: 0.2, w: 1, squash: 0.6, cols: ['#ffffff', C.mint] } }],
  bounce: [{ burst: 'sniper.star', n: 1, chance: 0.5 }],
  hardStop: [{ ring: { kind: 'star', n: 8, r0: 0.5, r1: 2.2, life: 0.3, w: 1, cols: STARCOLS } }],
  release: [{ impact: { dur: 0.05, flash: { r: 1.5, col: C.white }, star: { r: 3 } }, dz: 7 }, { burst: 'sniper.burst', n: 12, dz: 7 }, { ring: { kind: 'rays', r0: 0.5, r1: 2.4, n: 8, life: 0.25, w: 1, cols: STARCOLS }, dz: 7 }],
  block: [{ burst: 'sniper.shard', n: 10, dz: 6 }],
  steal: [{ ring: { kind: 'star', n: 8, r1: 3, cols: STARCOLS } }, { burst: 'sniper.burst', n: 12 }, { decal: 'glyph', glyph: 'reticle', r: 2.2, col: C.emerald, life: 1, spin: 1 }],
  ankle: [{ decal: 'glyph', glyph: 'constellation', r: 2.5, n: 8, col: C.paleGold, life: 1.2 }, { burst: 'sniper.star', n: 10 }],
  zoneOn: [{ pulses: { kind: 'circle', n: 3, gap: 0.1, r1: 3.4, w: 1, cols: ['#ffffff', C.mint, C.emerald] } }, { decal: 'glyph', glyph: 'ticks', r: 3, n: 32, col: C.mint, life: 1.4, spin: 0.8 }, { burst: 'sniper.star', n: 14 }, { flash: C.mint }],
  awakenOn: [{ pulses: { kind: 'star', n: 3, gap: 0.12, r1: 4.2, w: 1, cols: ['#ffffff', C.gold, C.paleGold] } }, { decal: 'glyph', glyph: 'constellation', r: 3.4, n: 9, col: C.gold, life: 2.4, spin: 0.2 }, { burst: 'sniper.goldStar', n: 16 }, { burst: 'sniper.star', n: 10 }, { flash: C.gold }],
};
function profile({ awake = false, zone = null } = {}) {
  const lim = zone === IDS.limitless, qd = zone === IDS.quickDraw, sp = qd ? 2.2 : 1;
  const P = {
    id: `sniper${awake ? '.awake' : ''}${zone ? `.${zone}` : ''}`, blend: 2.5, pulse: { rate: 0.5 * sp, depth: 0.1 },
    ground: [
      { type: 'glyph', glyph: 'reticle', r: [1.2, 1.7], spin: 0.25 * sp, col: C.emerald, alpha: [0.5, 0.9] },
      { type: 'glyph', glyph: 'ticks', r: lim ? [2.6, 3.4] : [1.9, 2.4], spin: -0.12 * sp, col: lim ? C.rim : C.mint, n: lim ? 36 : 24, alpha: [0.35, 0.7], detail: 0.6 },
      { type: 'glyph', glyph: 'constellation', r: [1.5, 2.1], spin: 0.06 * sp, col: C.paleGold, n: 7, seed: 11, alpha: [0.3, 0.8], detail: 0.8 },
    ],
    light: { col: awake ? C.gold : C.emerald, r: [1.2, 2], k: [0.15, 0.35] },
    outline: { cols: awake ? [C.forest, C.gold] : lim ? [C.forest, C.rim] : [C.forest, C.mint], thick: [0.05, 0.35], pulse: 0.6 * sp, protrude: [0, 2], alpha: [0.35, 0.8], add: true },
    tongues: { variant: 'geometric', rate: [1, 5 * sp], max: [2, 6], len: [1, 2], w: [1.5, 3], life: [0.8 / sp, 1.4 / sp], cols: awake ? ['#ffffff', C.gold, C.forest] : [C.white, C.emerald, C.forest], rise: 0.5, spread: 0.9, spin: 0.4 * sp },
    particles: [
      { preset: 'sniper.orbit', rate: [0.6, 3], at: 'feet', layer: 'body' },
      { preset: 'sniper.star', rate: [0.5, 4], at: 'ring', r: 1.4, z: [1, 6] },
      { preset: 'sniper.dust', rate: [1, 5], at: 'body' },
    ],
    trail: { joint: 'body', cols: ['#ffffff', C.mint, C.emerald], width: 2, life: 0.45, minSpeed: 10, taper: 1.5, breakAngle: 2.5 },
    react: { ...REACT },
    // (q14 aura, fx.md s.18) GEOMETRIC halo + ATMOSPHERIC light: a few tiny four-sided points held level with his eyes
    // that turn very slowly and draw in when he aims (converge), like stars lining up; a cool emerald light. It barely
    // leans: he is still. (Emperor's are crimson clock-steps at the feet; Genius's hexes and grid stay his.)
    family: [
      { type: 'geometric', n: [3, 6], sides: 4, size: [0.06, 0.1], r: [1.0, 0.75], h: [0.92, 0.95], rings: 1, spin: 0.05, step: 0, selfSpin: 0.25, layout: 'halo', converge: 0.55, lattice: false, fill: 1, cols: [C.white, awake ? C.gold : C.mint, C.forest], front: 0.6 },
      { type: 'atmospheric', mist: null, smoke: null, light: { col: awake ? C.gold : C.emerald, r: [0.5, 1.0], k: [0.03, 0.1] } },
    ],
    states: { idle: 0.3, walk: 0.4, sprint: 0.6, dribble: 0.55, ability: 0.5, awakened: 0.2 },
    bendGain: 0.25,
  };
  if (awake) {
    P.ground = P.ground.concat([{ type: 'glyph', glyph: 'constellation', r: [2.6, 3.2], spin: -0.04, col: C.gold, n: 9, seed: 23, alpha: [0.4, 0.85], detail: 0.5 }]);
    P.particles = P.particles.concat([{ preset: 'sniper.goldStar', rate: [1, 5], at: 'ring', r: 2.2, z: [2, 8] }]);
  }
  if (qd) P.particles = P.particles.concat([{ preset: 'sniper.fleck', rate: [4, 12], at: 'hands', layer: 'air' }]);
  if (lim) P.particles = P.particles.concat([{ preset: 'sniper.star', rate: [2, 6], at: 'ring', r: 3, z: [0.5, 3] }]);
  return P;
}
const PROFILES = {};
for (const a of [false, true]) for (const z of [null, IDS.limitless, IDS.quickDraw]) PROFILES[`${a ? 'A' : ''}${z || ''}`] = profile({ awake: a, zone: z });
// directive 11: LIMITLESS / QUICK DRAW worn by another Style - the Zone parts alone (the wide pale-blue tick ring and its
// stars; the fast tick ring and the motes at the hands), a second aura beside the wearer's own (fx/zonewear.js)
function zoneProfile(zone) {
  const lim = zone === IDS.limitless;
  return {
    id: `sniper.zone.${lim ? 'limitless' : 'quickDraw'}`, blend: 2.5, pulse: { rate: lim ? 0.5 : 1.1, depth: 0.1 },
    ground: [{ type: 'glyph', glyph: 'ticks', r: lim ? [2.6, 3.4] : [1.9, 2.4], spin: lim ? -0.12 : -0.26, col: lim ? C.rim : C.mint, n: lim ? 36 : 24, alpha: [0.35, 0.7], detail: 0.6 }],
    light: { col: lim ? C.rim : C.mint, r: [1, 1.8], k: [0.1, 0.25] },
    particles: lim ? [{ preset: 'sniper.star', rate: [2, 6], at: 'ring', r: 3, z: [0.5, 3] }] : [{ preset: 'sniper.fleck', rate: [4, 12], at: 'hands', layer: 'air' }],
    react: { zoneOn: REACT.zoneOn, release: [{ ring: { kind: 'rays', r0: 0.5, r1: 2.4, n: 8, life: 0.25, w: 1, cols: STARCOLS }, dz: 7 }] },
  };
}
const ZONE_PROFILES = { [IDS.limitless]: zoneProfile(IDS.limitless), [IDS.quickDraw]: zoneProfile(IDS.quickDraw) };

const NAMES = { arc: 'PERFECT ARC', quick: 'QUICK RELEASE', full: 'FULL COURT', star: 'STAR SHOT' };

// ---------------------------------------------------------------- install
export function installFx(anime, { cine } = {}) {
  const fx = anime.fx, layer = anime.layer;
  if (!fx || !layer) return null;
  presets();
  const recs = new Map();           // athlete -> { au, key, runs, peak, peakUntil, awakePending, hold }
  const shots = [];                 // tracked Sniper shots in flight: { who, kind, ball, pts: [], done, fade, trails, em }
  const now = () => layer.now?.() ?? anime.world?.time ?? 0;
  const isSniper = (p) => layer.styleOf?.(p)?.id === ID;
  const pt = (p, z = 0) => ({ x: p.pos.x, y: p.pos.y, z: (p.z || 0) + z, dir: p.bodyFacing ?? p.facing ?? 0 });
  const lowMotion = () => !!fx.Q?.reducedMotion;
  const anim = () => anime.anim;
  const pal = (a = C.white, b = C.emerald) => ({ pal: [a, b], rim: C.forest });
  // LIMITLESS / QUICK DRAW follow their wearer (directive 11): SNIPER's own aura for a SNIPER, a Zone-only one for others
  const zw = zoneWear(anime, { style: ID, name: 'sniper', looks: { [IDS.limitless]: () => ZONE_PROFILES[IDS.limitless], [IDS.quickDraw]: () => ZONE_PROFILES[IDS.quickDraw] } });

  function rec(p) {
    let r = recs.get(p);
    if (!r) { r = { p, au: null, key: null, runs: new Map(), peak: 0, peakUntil: 0, awakePending: false }; recs.set(p, r); }
    return r;
  }
  const peak = (r, k, dur) => { r.peak = k; r.peakUntil = now() + dur; };
  function sync() {
    const t = now();
    for (const p of anime.world.athletes) {
      let r = recs.get(p);
      if (!isSniper(p)) { if (r) { r.au?.detach(); recs.delete(p); } continue; }
      r = rec(p);
      const st = p.anime, awake = !!st?.awaken?.active, zone = st?.zone?.active ? st.zone.id : null;
      const key = `${awake ? 'A' : ''}${zone && PROFILES[zone] ? zone : ''}`;
      if (!r.au || !r.au.alive) { r.au = fx.aura(p, PROFILES[key], 'hint'); r.key = key; }
      else if (r.key !== key) { r.au.setProfile(PROFILES[key]); r.key = key; }
      let lv = awake ? LEVELS.awakened : zone ? LEVELS.active : LEVELS.hint;
      if (r.runs.size) lv = Math.max(lv, 0.7);
      if (t < r.peakUntil) lv = Math.max(lv, r.peak);
      r.au.setLevel(lv);
      if (r.awakePending && !anim()?.cinePlaying?.()) {
        r.awakePending = false; r.au.react('awakenOn', pt(p));
        fx.moveName('TOTAL STAR ALIGNMENT', pal('#ffffff', C.gold));
      }
    }
    for (const [p, r] of recs) if (!anime.world.athletes.includes(p)) { r.au?.detach(); recs.delete(p); }
  }

  // ------------------------------------------------------------ the arc trace: the flying ball's path, sampled in sim
  // time, drawn as a clean dotted line (white core, mint, emerald), held after the result and then faded
  function track(who, kind, ball) {
    const cols = kind === 'full' ? ['#ffffff', C.flameY, C.flame] : kind === 'star' || isAwake(who) ? ['#ffffff', C.gold, C.emerald] : ['#ffffff', C.mint, C.emerald];
    const s = { who, kind, ball, pts: [], done: false, fade: 0, last: -1, cols, trails: [], em: null };
    s.trails.push(fx.trail(ball, { cols, width: kind === 'full' ? 4 : 3, life: 0.5, minSpeed: 2, maxSpeed: 40, layer: 'air', taper: 1, minWidth: 1, breakAngle: 3 }));
    if (kind === 'full') s.em = fx.emitter('sniper.flame', ball, 40, {});
    else s.em = fx.emitter('sniper.star', ball, 10, {});
    shots.push(s);
    if (shots.length > 6) end(shots.shift(), true);
    return s;
  }
  const isAwake = (p) => !!p?.anime?.awaken?.active;
  function end(s, now = false) {
    s.done = true; s.em?.stop?.(); s.em = null;
    for (const t of s.trails) t?.stop?.();
    if (now) s.fade = 0;
  }
  function stepShots(dtS) {
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], b = s.ball;
      if (!s.done) {
        const tt = now();
        if (b && tt - s.last >= 0.04 && s.pts.length < 400) { s.pts.push(b.x, b.y, b.z); s.last = tt; }
        if (!b || b.heldBy || b.shot?.judged || (b.z <= 0.5 && s.pts.length > 6)) { end(s); s.fade = 1.2; }
      } else {
        s.fade -= dtS;
        if (s.fade <= 0) shots.splice(i, 1);
      }
    }
  }
  function drawShots(ctx) {
    for (const s of shots) {
      const P = s.pts, n = P.length / 3; if (n < 2) continue;
      const a = s.done ? Math.max(0, Math.min(1, s.fade / 1.2)) : 1;
      for (let i = 0; i < n; i += 1) {
        if (i % 2) continue;                                         // dotted
        const x = Math.round(P[i * 3] * PPF), y = Math.round((P[i * 3 + 1] - P[i * 3 + 2] * HZ) * PPF);
        ctx.globalAlpha = a * 0.9; ctx.fillStyle = s.cols[1]; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3);
        ctx.globalAlpha = a; ctx.fillStyle = s.cols[0]; ctx.fillRect(x, y, 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  }
  const tracked = (ball) => shots.find((s) => s.ball === ball && !s.done);

  // ------------------------------------------------------------ the glasses (anime looks carry no wear: the Style draws
  // them, over the eyes the engine draws, following any visual pose through anim.rigFor)
  function drawGlasses(ctx, rigs, cam) {
    for (const p0 of rigs) {
      if (!isSniper(p0) || p0.down) continue;
      const p = anim()?.rigFor?.(p0) || p0, J = p.J; if (!J?.head) continue;
      const R = (p.d?.headR ?? 0.45) * PPF, a = p.headAng ?? p.facing ?? 0, hf = { x: Math.cos(a), y: Math.sin(a) }, hr = { x: -Math.sin(a), y: Math.cos(a) };
      const cx = J.head.x * PPF - cam.x, cy = (J.head.y - (J.head.z + 0.5) * HZ) * PPF - cam.y;
      const nod = (p.ov && p.ov.nod) || 0, lit = isAwake(p0) ? C.gold : C.mint;
      const eyes = [];
      for (const side of [-1, 1]) {
        const dx = hf.x * 0.8 + hr.x * side * 0.62, dy = hf.y * 0.8 + hr.y * side * 0.62;
        if (dy < -0.12) continue;
        eyes.push([Math.round(cx + dx * R * 0.6), Math.round(cy + dy * R * 0.45 + 1 + nod * 1.5)]);
      }
      for (const [ex, ey] of eyes) {
        ctx.fillStyle = C.ink; ctx.fillRect(ex - 2, ey - 2, 5, 4);
        ctx.fillStyle = C.teal; ctx.fillRect(ex - 1, ey - 1, 3, 2);
        ctx.fillStyle = lit; ctx.fillRect(ex - 1, ey - 1, 1, 1);
      }
      if (eyes.length === 2) { const [[x0, y0], [x1, y1]] = eyes; ctx.fillStyle = C.ink; ctx.fillRect(Math.min(x0, x1) + 3, Math.round((y0 + y1) / 2) - 1, Math.max(0, Math.abs(x1 - x0) - 5), 1); }
    }
  }

  anime.hooks.frame.push((dt, sdt) => { try { sync(); stepShots(sdt ?? dt); } catch (e) { layer.report?.(e, 'sniper fx'); } });
  anime.hooks.draw.air.push((ctx) => { try { drawShots(ctx); } catch (e) { layer.report?.(e, 'sniper trace'); } });
  anime.hooks.draw.over.push((ctx, rigs, cam) => { try { drawGlasses(ctx, rigs, cam); } catch (e) { layer.report?.(e, 'sniper glasses'); } });

  const bus = layer.bus;
  const on = (type, fn) => bus.on(type, (e) => { try { fn(e); } catch (err) { layer.report?.(err, `sniper fx ${type}`); } });
  const mine = (e) => e.who && isSniper(e.who);

  // ------------------------------------------------------------ ability runs: silence, the reticle, the aim
  on('ability:start', (e) => {
    const id = e.ab?.id; if (!id?.startsWith('sniper.') || !e.who) return;
    const p = e.who, r = rec(p), at = pt(p);
    r.runs.set(e.run || id, id);
    if (id === IDS.arc) {
      fx.decal('glyph', at.x, at.y, { glyph: 'reticle', r: 2.2, col: C.emerald, life: 0.9, spin: 1.6 });
      fx.ring(at.x, at.y, 0, { kind: 'circle', r0: 3.2, r1: 0.8, life: CFG.arc.aim + 0.05, w: 1, cols: ['#ffffff', C.mint] });
      fx.sfx('sniper.aim', at.x, at.y, { v: 0.8, dur: CFG.arc.aim });
    } else if (id === IDS.quick) {
      fx.ring(at.x, at.y, 0, { kind: 'circle', r0: 2.2, r1: 0.6, life: CFG.quick.snap + 0.04, w: 1, cols: ['#ffffff', C.emerald] });
      fx.sfx('sniper.tick', at.x, at.y, { v: 0.8, f: 4186 });
    } else if (id === IDS.full) {
      peak(r, LEVELS.max, CFG.full.gather + 0.4);
      anim()?.pose?.(p, 'glassesAdjust', CFG.full.gather, {});
      fx.decal('glyph', at.x, at.y, { glyph: 'constellation', r: 3.2, n: 9, col: C.gold, life: 2.4, spin: 0.3 });
      fx.pulses(at.x, at.y, 0, { kind: 'star', n: 3, gap: 0.15, r1: 4, w: 1, cols: ['#ffffff', C.gold, C.paleGold] });
      r.flame = fx.emitter('sniper.flame', p, 30, { joint: 'ball' });
      fx.screen('letterbox', { life: CFG.full.gather + 1.6, in: 0.25, out: 0.4 });
      fx.moveName(NAMES.full, pal(C.flameY, C.flame));
      fx.sfx('sniper.turn', at.x, at.y, { v: 1 });
      fx.play([{ sfx: 'sniper.ignite', v: 0.8, at: 0.3 }], at);
    } else if (id === IDS.relay) {
      fx.label('STAR RELAY', at.x, at.y, 8, pal('#ffffff', C.gold));
    }
  });
  on('ability:end', (e) => {
    if (!e.who || !recs.has(e.who)) return;
    const r = recs.get(e.who); r.runs.delete(e.run || e.ab?.id);
    if (e.ab?.id === IDS.full && r.flame) { r.flame.stop?.(); r.flame = null; }
    if (e.ab?.id === IDS.relay && r.passTrail) { r.passTrail.stop?.(); r.passTrail = null; }
  });
  on('ability:fail', (e) => { if (e.ab?.id?.startsWith('sniper.') && e.who?.isPlayer) fx.sfx('sniper.refuse', e.who.pos.x, e.who.pos.y, { v: 0.5 }); });

  // the move's name as the shot goes up (Perfect Arc: the mastery count beside it)
  on('sniper:shot', (e) => {
    const p = e.who; if (!p) return;
    const name = NAMES[e.kind] || 'SNIPE';
    if (e.kind === 'arc' && e.mastery > 0) fx.moveName(`${name} x${e.mastery + 1}`, pal());
    else if (e.kind !== 'full') fx.moveName(name, e.kind === 'star' ? pal('#ffffff', C.gold) : pal());
    if (e.kind === 'star') { const at = pt(p); fx.ring(at.x, at.y, at.z + 4, { kind: 'star', n: 8, r0: 0.4, r1: 2.6, life: 0.3, w: 1, layer: 'air', cols: ['#ffffff', C.gold, C.paleGold] }); }
  });
  // the release: one clean snap, the reaction, the trace begins; the follow-through is held
  on('sniper:release', (e) => {
    const p = e.who, r = rec(p), at = pt(p), b = e.ball;
    fx.auraOf(p)?.react('release', at);
    fx.sfx(e.kind === 'quick' ? 'sniper.quick' : 'sniper.release', at.x, at.y, { v: 1 });
    if (r.flame) { r.flame.stop?.(); r.flame = null; }
    peak(r, 0.9, e.kind === 'quick' ? 0.4 : CFG.arc.followT);
    if (e.kind !== 'quick') anim()?.pose?.(p, 'shootHold', CFG.arc.followT, {});
    if (b) {
      track(p, e.kind, b);
      if (e.kind !== 'quick') fx.sfx('sniper.shimmer', at.x, at.y, { v: 0.6, dur: 1.2 });
    }
  });
  // the result: a make rings the stars at the rim; a miss is quiet
  on('sniper:judged', (e) => {
    const p = e.who, s = shots.find((q) => q.ball === e.ball);
    if (s && !s.done) { end(s); s.fade = 1.2; }
    const h = e.rec?.hoop || anime.hoops?.find?.((q) => e.ball && Math.hypot(q.x - e.ball.x, q.y - e.ball.y) < 6);
    const x = h?.x ?? e.ball?.x ?? p.pos.x, y = h?.y ?? e.ball?.y ?? p.pos.y, z = h?.z ?? 10;
    const n = masteryOf(layer, p) || 0;
    if (e.made) {
      const gold = e.kind === 'full' || e.kind === 'star' || isAwake(p);
      const cols = gold ? ['#ffffff', C.gold, C.paleGold] : STARCOLS;
      fx.ring(x, y, z, { kind: 'rays', n: 12, r0: 0.5, r1: e.kind === 'full' ? 5 : 3.2, life: 0.4, w: 1, layer: 'air', cols });
      fx.pulses(x, y, z, { kind: 'circle', n: 2, gap: 0.1, r1: 3, w: 1, layer: 'air', cols: [C.rim, C.mint] });     // the rim wave
      fx.burst(gold ? 'sniper.goldStar' : 'sniper.star', x, y, z, { n: e.kind === 'full' ? 24 : 12 });
      fx.burst('sniper.burst', x, y, z, { n: 10 });
      if (e.kind === 'full') { fx.title('FROM THE STARS', { pal: ['#ffffff', C.gold], rim: C.forest }); fx.decal('glyph', x, y, { glyph: 'constellation', r: 4, n: 9, col: C.gold, life: 2.5, spin: 0.2 }); }
      fx.sfx('sniper.swish', x, y, { v: 1, n: 3 + n });
    } else fx.sfx('sniper.miss', x, y, { v: 0.6 });
  });
  // blocked: the light shatters where the hand met it
  on('ball:block', (e) => {
    const s = e.ball && tracked(e.ball); if (!s) return;
    const at = e.at || { x: e.ball.x, y: e.ball.y, z: e.ball.z };
    end(s); s.fade = 0.6;
    fx.burst('sniper.shard', at.x, at.y, at.z, { n: 18 });
    fx.ring(at.x, at.y, at.z, { kind: 'jagged', r0: 0.3, r1: 2.6, life: 0.25, w: 1, layer: 'air', cols: ['#ffffff', C.mint, C.emerald] });
    fx.impact({ x: at.x, y: at.y, z: at.z, dur: 0.06, flash: { r: 1.8, col: C.white }, star: { r: 3 } });
    fx.stamp('BLOCKED', at.x, at.y, at.z + 2, { pal: ['#ffffff', C.red], rim: C.ink });
    fx.sfx('sniper.shatter', at.x, at.y, { v: 1 });
  });
  // Perfect Arc mastery climbing (a small star ring) or lost (two notes down)
  on('sniper:mastery', (e) => {
    const p = e.who; if (!p) return;
    const at = pt(p);
    if (e.n > 0) { fx.ring(at.x, at.y, 0, { kind: 'star', n: 4 + Math.min(4, e.n), r0: 0.4, r1: 1.6 + e.n * 0.2, life: 0.4, w: 1, cols: STARCOLS }); fx.sfx('sniper.mastery', at.x, at.y, { v: 0.7, n: e.n }); }
    else fx.sfx('sniper.reset', at.x, at.y, { v: 0.5 });
  });

  // ------------------------------------------------------------ the relay: the call, the linked pass, the leap
  on('sniper:relayCall', (e) => {
    const p = e.who, h = e.holder, at = pt(p);
    fx.decal('glyph', at.x, at.y, { glyph: 'star', r: 1.8, col: C.gold, life: 1.2, spin: 0.6 });
    fx.pulses(at.x, at.y, 0, { kind: 'star', n: 2, gap: 0.12, r1: 2.6, w: 1, cols: ['#ffffff', C.gold] });
    if (h) fx.ring(h.pos.x, h.pos.y, 0, { kind: 'circle', r0: 0.4, r1: 2, life: 0.4, w: 1, cols: ['#ffffff', C.gold] });
    if (e.human && h) fx.label('PASS!', h.pos.x, h.pos.y, 7.5, pal('#ffffff', C.gold));
    fx.sfx('sniper.call', at.x, at.y, { v: 0.8 });
  });
  on('sniper:relayPass', (e) => {
    const b = e.ball; if (!b) return;
    const r = rec(e.who); r.passTrail?.stop?.();
    r.passTrail = fx.trail(b, { cols: ['#ffffff', C.mint, C.emerald], width: 2, life: 0.4, minSpeed: 2, layer: 'air', minWidth: 1 });
    fx.sfx('sniper.link', b.x, b.y, { v: 0.8 });
  });
  on('sniper:relayLeap', (e) => {
    const p = e.who, at = pt(p);
    fx.ring(at.x, at.y, 0, { kind: 'star', n: 8, r0: 0.4, r1: 2.4, life: 0.3, w: 1, cols: ['#ffffff', C.gold, C.paleGold] });
    fx.burst('sniper.goldStar', at.x, at.y, 1, { n: 6 });
  });
  on('sniper:relay', (e) => { if (!e.ok && e.who) fx.sfx('sniper.fade', e.who.pos.x, e.who.pos.y, { v: 0.4 }); });

  // ------------------------------------------------------------ meters: the Zone and the Awakening
  on('zone:on', (e) => {
    if (!e.who || !zw.on(e.who)) return;
    const lim = e.zone?.id === IDS.limitless;
    (zw.own(e.who) ? fx.auraOf(e.who) : zw.aura(e.who))?.react('zoneOn', pt(e.who));
    fx.moveName(lim ? 'LIMITLESS' : 'QUICK DRAW', lim ? pal('#ffffff', C.rim) : pal('#ffffff', C.mint));
    fx.sfx(lim ? 'sniper.limitless' : 'sniper.quickDraw', e.who.pos.x, e.who.pos.y, { v: 0.9 });
  });
  on('zone:off', (e) => { if (e.who && (e.zone?.id === IDS.limitless || e.zone?.id === IDS.quickDraw)) fx.sfx('sniper.fade', e.who.pos.x, e.who.pos.y, { v: 0.5 }); });
  // the awakening burst lands when the cinematic hands back to play (sim-time effects would sit frozen under it)
  on('awaken:start', (e) => { if (mine(e)) rec(e.who).awakePending = true; });
  on('awaken:end', (e) => {
    if (!e.who || !recs.has(e.who)) return;
    fx.play([{ burst: 'sniper.goldStar', n: 8 }, { ring: { kind: 'star', n: 7, r0: 2.4, r1: 0.4, life: 0.5, w: 1, cols: [C.gold, C.paleGold] } }], pt(e.who));
    fx.sfx('sniper.fade', e.who.pos.x, e.who.pos.y, { v: 0.6 });
  });
  on('layer:reset', () => { for (const s of shots) end(s, true); shots.length = 0; for (const r of recs.values()) { r.runs.clear(); r.flame?.stop?.(); r.flame = null; } });

  sync();
  return { recs, shots, profiles: PROFILES, cine, zones: zw };
}
