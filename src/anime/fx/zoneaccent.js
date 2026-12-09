// fx/zoneaccent.js - request 14 s.14: Zone ACCENT KINDS. A Zone communicates what it does by its kind, on whoever wears
// it, whatever his Style (the wearer's Style aura stays the primary look, compose.js; this is a secondary layer, its
// intensity is the composer's 'zone' share). Every kind has the four beats the spec asks for:
//
//   activation   a distinct moment when the Zone turns on            (zone:on, ~0.7 s)
//   persistent   a light accent while it is on                        (low intensity, never Awakening-sized)
//   feedback     a reaction to the Zone's qualifying event            (from the Styles bus, below)
//   expiration   how it goes                                          (zone:off, ~0.6 s)
//
//   kind         activation / persistent / qualifying event feedback / expiration
//   movement     chevrons ahead + streaks at the feet / slipstream streaks behind each planted foot at speed, speed
//                lines on a hard acceleration / feedback: an ankle broken by the wearer / the streaks thin out
//   shooting     ticks converge on the shooting hand / energy points orbit the held ball / the release: a ring at the
//                ball and its real trajectory traced for a second / the points scatter
//   defensive    a boundary ring opens to the reach / segmented boundary at the feet, brighter toward the nearest
//                opponent / a block or a steal: the segment toward it flares, an angular chevron at the contact /
//                segments drop one by one
//   passing      a lane preview from the hands / small marks at the hands / the pass: a sharp lane along the ball's
//                real path, a catch ring at the receiver / the marks fade
//   probability  an outcome reveal above the head (three frames cycle, stop on the outcome) / pips orbit the head (one
//                per outcome step) / a status landing on the wearer flashes the pips / the pips go out one by one
//   support      packets travel to every eligible teammate (dir 'in': from every opponent to the wearer) / a packet
//                again every few seconds, a faint tether while it flies / an arrival ring at the receiver / -
//   counter      a coil tightening at the chest / two charged ticks at the shoulders / when the counter fires (an
//                ankle break, a resisted status): a snap of straight rays at the hit and a backlash streak / the coil
//                unwinds
//   clone        the real silhouette splits left and right (afterimages) / a lagging echo while moving / a clone spawn
//                or a release: the split again / the echoes merge
//   time         a ring of ticks drawn in clockwise with a sweep / stepped ticks and a slow sweep, a temporal echo /
//                a time effect, a cooldown reset or an ability: the sweep spins, the ticks light / ticks vanish
//                counter-clockwise
//   finish       a column of chevrons rises / sparks rise at the hands with the ball / a take-off with the ball or the
//                dunk impact: a ring and rising chevrons / fade
//
// A Zone declares its accent on its definition (registerZone({ ..., accent: { kind, cols, ...params } })); otherwise
// ZONE_ACCENTS below maps the existing Zones; otherwise the kind is guessed from the Zone's blurb. Params: cols [hi,
// main, deep] (default: the owner Style's palette), r (ft, rings), look ('chain': the defensive boundary as chain
// links), dir ('out' | 'in', support), every (s, support / clone / time repeats). Presentation only: reads p.anime.zone and the bus, never writes the sim; no Math.random.
import { line, disc, ring as ringPx, diamond, pattern, mix, lighten } from './raster.js';
import { hash01, seedOf } from './prng.js';
// the marks are drawn at the composer's grant x VIS: the share asked for stays 0.45 (other Zone looks keep theirs), but
// 1-px marks dithered at 0.45 vanish while running (q14 zones pass, docs/anime/quality/ZONES.md); zero stays zero
const VIS = 1.35;
import { TAU, clamp } from './util.js';
import { motionScale, Q } from './quality.js';
import { getZone, getStyle } from '../core/style.js';

export const ZONE_KINDS = ['movement', 'shooting', 'defensive', 'passing', 'probability', 'support', 'counter', 'clone', 'time', 'finish'];
// the existing Zones, by what their docs and blurbs say they do (Style agents may put `accent` on the Zone instead)
export const ZONE_ACCENTS = Object.freeze({
  'flash.speedDribble': { kind: 'movement' }, 'ace.streetDribbler': { kind: 'movement' }, 'star.animalistic': { kind: 'movement' },
  'clutch.hustle': { kind: 'movement' }, 'quick.sprinter': { kind: 'movement' }, 'spider.sensesZone': { kind: 'movement' },
  'symbiote.darkness': { kind: 'movement' }, 'eclipse.samurai': { kind: 'movement' }, 'scarymonster.dinosaur': { kind: 'movement' },
  'tatlis.death': { kind: 'movement' }, 'kingnyc.liberty': { kind: 'movement' }, 'perfection.evolved': { kind: 'movement' },
  'chrollo.crimson': { kind: 'movement' },
  'sniper.limitless': { kind: 'shooting' }, 'sniper.quickDraw': { kind: 'shooting' }, 'goat.chef': { kind: 'shooting' },
  'cyber.shock': { kind: 'shooting' }, 'johnny.goldenSpin': { kind: 'shooting' }, 'ace.formless': { kind: 'shooting' },
  'lock.unbreakable': { kind: 'defensive', look: 'chain', r: 2.4 }, 'playmaker.lockdown': { kind: 'defensive' }, 'curseking.malevolentVision': { kind: 'defensive' },
  'alien.extraterrestrial': { kind: 'defensive' }, 'honoredone.infinityVision': { kind: 'defensive', r: 1.6 }, 'emperor.vision': { kind: 'defensive', r: 2.6 },
  'genius.control': { kind: 'defensive' }, 'izure.tomoware': { kind: 'defensive', r: 1.4 },
  'gold.vision': { kind: 'passing' }, 'king.majestic': { kind: 'passing' },
  'jackpot.777': { kind: 'probability' }, 'dealer.wildcard': { kind: 'probability' },
  'phantom.dime': { kind: 'support' }, 'unclesam.president': { kind: 'support' }, 'kira.manipulator': { kind: 'support' },
  'thief.devour': { kind: 'support', dir: 'in' },
  'basketballunc.oldschool': { kind: 'counter' }, 'rubberman.rubber': { kind: 'counter' }, 'valentine.loveTrain': { kind: 'counter' },
  'judgement.justice': { kind: 'counter' }, 'referee.technical': { kind: 'counter' }, 'ghoul.hunger': { kind: 'counter' },
  'luh.flawless': { kind: 'counter' }, 'luka.lukaMagic': { kind: 'counter' },
  'ninja.clone': { kind: 'clone' },
  'vampire.vampiric': { kind: 'time' }, 'psychic.ordinary': { kind: 'time' },
  'giant.posterizer': { kind: 'finish' }, 'basketballgod.realBasketball': { kind: 'finish' }, 'ghost.spooky': { kind: 'finish' },
  'air.flight': { kind: 'finish' }, 'joker.haha': { kind: 'finish' }, 'popstar.melodical': { kind: 'finish' }, 'silver.monster': { kind: 'finish' },
});
const GUESS = [
  [/clone|copy of you/i, 'clone'], [/cooldown|time|faster back/i, 'time'], [/chance|card is drawn|lever|50\/50|1 in/i, 'probability'],
  [/teammate|whole team|your team/i, 'support'], [/ankle.*(break|stun)|struck|called off|stealer/i, 'counter'],
  [/dunk/i, 'finish'], [/pass/i, 'passing'], [/shot|shoot|range/i, 'shooting'], [/block|steal|untouchable/i, 'defensive'],
];
export function guessKind(text = '') { for (const [re, k] of GUESS) if (re.test(text)) return k; return 'movement'; }
const specCache = new Map();
// the accent spec of a Zone: its own `accent`, else the table, else a guess; with colours from the owner's palette
export function accentFor(zid) {
  if (!zid) return null;
  let s = specCache.get(zid);
  if (s) return s;
  const Z = getZone(zid), base = (Z && Z.accent) || ZONE_ACCENTS[zid] || { kind: guessKind(`${Z?.blurb || ''} ${Z?.desc || ''} ${Z?.name || ''}`) };
  const pal = (Z && getStyle(Z.style)?.palette) || {};
  const main = pal.zone || pal.main || '#7fd8ff', deep = pal.deep || pal.ink || mix(main, '#000000', 0.6);
  s = { r: 2.0, dir: 'out', every: base.kind === 'support' ? 1.6 : base.kind === 'clone' ? 0.7 : 1.2, ...base, cols: base.cols || [lighten(main, 0.6), main, deep] };
  if (!ZONE_KINDS.includes(s.kind)) s.kind = 'movement';
  specCache.set(zid, s);
  return s;
}

const ACT = 0.7, OFF = 0.6, FBN = 4, MKN = 12, TRN = 32, PKN = 6;
export function createZoneAccents(core, deps = {}) {
  const recs = new Map();
  const stats = { activations: 0, feedback: 0, expirations: 0 };
  const now = { t: 0 };
  const vis = (p) => !deps.observerVisible || deps.observerVisible(p) !== false;
  function make(p, zid) {
    const spec = accentFor(zid);
    const I = {
      p, zid, spec, kind: spec.kind, cols: spec.cols, t: 0, act: ACT, off: -1, K: 0, seed: seedOf(p && p.name, zid), outcome: null,
      fb: new Float32Array(FBN * 6), fbn: 0,                                 // age, x, y, z, dir, code
      mk: new Float32Array(MKN * 5), mkn: 0,                                 // x, y, dir, age, len
      tr: new Float32Array(TRN * 3), trn: 0, trBall: null, trAge: 0, trKind: 0,
      pk: new Array(PKN).fill(null), pkT: new Float32Array(PKN), pkFrom: new Array(PKN).fill(null),
      planted: [true, true], spPrev: 0, air: false, rep: 0, sweep: 0, sweepV: 0,
    };
    stats.activations++;
    return I;
  }
  function feedback(I, x, y, z, dir, code = 0) {
    let i = I.fbn < FBN ? I.fbn++ : 0;
    if (i === 0 && I.fbn >= FBN) for (let j = 1; j < FBN; j++) if (I.fb[j * 6] > I.fb[i * 6]) i = j;      // full: the oldest goes
    const o = i * 6; I.fb[o] = 0; I.fb[o + 1] = x; I.fb[o + 2] = y; I.fb[o + 3] = z; I.fb[o + 4] = dir; I.fb[o + 5] = code;
    stats.feedback++;
  }
  const ghost = (p, col, o) => { if (deps.afterimage && p && p.J) deps.afterimage(p, col, o); };
  function onActivate(I) {
    const p = I.p, c = I.cols;
    if (I.kind === 'clone') { const f = (p.bodyFacing ?? p.facing ?? 0) + Math.PI / 2; for (const s of [-1, 1]) ghost(p, c[1], { life: 0.45, alpha: 0.5, add: false, dx: Math.cos(f) * 1.1 * s, dy: Math.sin(f) * 0.7 * s }); }
    if (I.kind === 'support') sendPackets(I);
  }
  function onExpire(I) {
    stats.expirations++;
    if (I.kind === 'clone') ghost(I.p, I.cols[1], { life: 0.3, alpha: 0.35, add: false });
  }
  function eligible(I) {
    const all = deps.athletes ? deps.athletes() || [] : [], L = deps.layer ? deps.layer() : null, E = L && L.engine, p = I.p, out = [];
    for (const q of all) {
      if (!q || q === p || !q.pos) continue;
      const same = E && E.sameTeam ? E.sameTeam(p, q) : q.team === p.team;
      if ((I.spec.dir === 'in') !== same) out.push(q);
    }
    return out;
  }
  function sendPackets(I) {
    const qs = eligible(I);
    for (let i = 0; i < PKN; i++) { I.pk[i] = i < qs.length ? qs[i] : null; I.pkT[i] = 0; }
  }

  function update(dtR, dtS) {
    const dt = dtS;
    now.t += dt;
    if (dt <= 0) return;
    const all = deps.athletes ? deps.athletes() || [] : [];
    for (const p of all) {
      const z = p && p.anime && p.anime.zone, zid = z && z.active ? z.id || p.anime.zoneId : null;
      let I = recs.get(p);
      if (zid && (!I || I.zid !== zid || I.off >= 0)) {
        if (I && I.off < 0) onExpire(I);
        I = make(p, zid); I.outcome = z.outcome ?? null; recs.set(p, I); onActivate(I);
      } else if (!zid && I && I.off < 0) { I.off = 0; onExpire(I); }
    }
    for (const [p, I] of recs) {
      if (!all.includes(p)) { recs.delete(p); continue; }
      I.t += dt; if (I.act > 0) I.act = Math.max(0, I.act - dt);
      if (I.off >= 0) { I.off += dt; if (I.off >= OFF) { recs.delete(p); continue; } }
      // intensity: a low persistent level, the beats on top, the composer's share of it
      const beat = Math.max(I.act / ACT, I.fbn ? 0.8 : 0);
      const want = clamp(0.45 + 0.55 * beat, 0, 1) * (I.off >= 0 ? 1 - I.off / OFF : 1);
      if (deps.compose && I.off < 0) deps.compose.request(p, 'zone', want);
      I.K = want * (deps.compose ? deps.compose.grant(p, 'zone') : 1);
      for (let i = I.fbn - 1; i >= 0; i--) { I.fb[i * 6] += dt; if (I.fb[i * 6] > 0.6) { const j = --I.fbn; for (let k = 0; k < 6; k++) I.fb[i * 6 + k] = I.fb[j * 6 + k]; } }
      for (let i = I.mkn - 1; i >= 0; i--) { I.mk[i * 5 + 3] += dt; if (I.mk[i * 5 + 3] > 0.45) { const j = --I.mkn; for (let k = 0; k < 5; k++) I.mk[i * 5 + k] = I.mk[j * 5 + k]; } }
      kindUpdate(I, dt);
    }
  }
  function kindUpdate(I, dt) {
    const p = I.p, v = p.vel, sp = v ? Math.hypot(v.x || 0, v.y || 0) : 0, dir = sp > 0.5 ? Math.atan2(v.y, v.x) : (p.bodyFacing ?? p.facing ?? 0);
    const acc = (sp - I.spPrev) / Math.max(1e-3, dt); I.spPrev = sp;
    if (I.off >= 0) return;
    switch (I.kind) {
      case 'movement': {
        if (p.feet) for (let i = 0; i < 2 && i < p.feet.length; i++) {
          const pl = !!p.feet[i].planted;
          if (pl && !I.planted[i] && sp > 5 && I.mkn < MKN) { const o = I.mkn++ * 5; I.mk[o] = p.feet[i].x ?? p.pos.x; I.mk[o + 1] = p.feet[i].y ?? p.pos.y; I.mk[o + 2] = dir; I.mk[o + 3] = 0; I.mk[o + 4] = Math.min(1.4, 0.4 + sp / 22); }
          I.planted[i] = pl;
        }
        if (acc > 30 && sp > 7 && I.rep <= 0) { I.rep = 0.35; feedback(I, p.pos.x, p.pos.y, 2.5, dir, 1); }
        break;
      }
      case 'shooting': case 'passing':
        if (I.trBall) {
          const b = I.trBall; I.trAge += dt;
          if (I.trn < TRN && (I.trAge * 30 | 0) >= I.trn) { const o = I.trn++ * 3; I.tr[o] = b.x; I.tr[o + 1] = b.y; I.tr[o + 2] = b.z || 0; }
          const holder = I.kind === 'passing' && deps.athletes ? (deps.athletes() || []).find((q) => q.ball === b) : null;
          if (holder && holder !== p) { feedback(I, holder.pos.x, holder.pos.y, 0, dir, 2); I.trBall = null; }
          else if (I.trAge > (I.kind === 'shooting' ? 1.1 : 0.8) || (b.shot && b.shot.judged)) I.trBall = null;
        } else if (I.trn && I.trAge > 0) { I.trAge += dt; if (I.trAge > 1.6) I.trn = 0; }
        break;
      case 'support':
        I.rep += dt;
        if (I.rep >= I.spec.every) { I.rep = 0; sendPackets(I); }
        for (let i = 0; i < PKN; i++) {
          const q = I.pk[i];
          if (!q) continue;
          I.pkT[i] += dt / 0.45;
          if (I.pkT[i] >= 1) { const at = I.spec.dir === 'in' ? p : q; feedback(I, at.pos.x, at.pos.y, 0, 0, 2); I.pk[i] = null; }
        }
        break;
      case 'clone': case 'time':
        I.rep += dt;
        if (I.rep >= I.spec.every * (I.kind === 'time' ? 1 : 1) && sp > 3) { I.rep = 0; ghost(p, I.cols[1], { life: 0.4, alpha: 0.3, add: false, dx: -(v.x || 0) * 0.08, dy: -(v.y || 0) * 0.08 }); }
        break;
      case 'finish': {
        const air = (p.z || 0) > 0.5;
        if (air && !I.air && p.ball) feedback(I, p.pos.x, p.pos.y, 0, dir, 1);
        I.air = air;
        break;
      }
      default: break;
    }
    if (I.rep > 0 && I.kind === 'movement') I.rep -= dt;
    I.sweepV = Math.max(0.5, I.sweepV * Math.exp(-2 * dt));
    I.sweep += dt * I.sweepV * motionScale();
  }

  // ---------------------------------------------------------------- the Styles bus: qualifying events
  function bind(bus) {
    if (!bus || !bus.on) return () => {};
    const offs = [];
    const on = (ev, f) => offs.push(bus.on(ev, (e) => { try { f(e || {}); } catch { /* presentation only */ } }));
    const I = (p) => { const r = p && recs.get(p); return r && r.off < 0 ? r : null; };
    const at = (q) => (q && q.pos ? q.pos : null);
    on('zone:on', (e) => { const r = I(e.who); if (r) { r.outcome = e.outcome ?? r.outcome; r.act = ACT; } });
    on('ball:release', (e) => {
      const r = I(e.who);
      if (!r) return;
      const b = e.ball, p = e.who;
      if ((e.kind === 'shot' && (r.kind === 'shooting' || r.kind === 'finish')) || (e.kind === 'pass' && r.kind === 'passing')) {
        r.trBall = b || null; r.trn = 0; r.trAge = 0;
        feedback(r, b ? b.x : p.pos.x, b ? b.y : p.pos.y, b ? b.z || 0 : 4, 0, 0);
      } else if (r.kind === 'clone') { onActivate(r); feedback(r, p.pos.x, p.pos.y, 0, 0, 0); }
    });
    on('ball:block', (e) => { const r = I(e.who || e.by); if (r && r.kind === 'defensive') { const a = e.at || at(e.who); if (a) feedback(r, a.x, a.y, a.z || 0, Math.atan2(a.y - r.p.pos.y, a.x - r.p.pos.x), 1); } });
    on('possession', (e) => { const r = I(e.to); if (r && r.kind === 'defensive' && e.how === 'steal') { const a = at(e.from) || at(e.to); feedback(r, a.x, a.y, 0, Math.atan2(a.y - r.p.pos.y, a.x - r.p.pos.x), 1); } });
    on('ankle', (e) => {
      const by = I(e.by), vic = I(e.victim || e.who);
      if (by && (by.kind === 'counter' || by.kind === 'movement')) { const a = at(e.victim || e.who) || at(e.by); feedback(by, a.x, a.y, 0, Math.atan2(a.y - by.p.pos.y, a.x - by.p.pos.x), 3); }
      if (vic && vic !== by && vic.kind === 'counter') feedback(vic, vic.p.pos.x, vic.p.pos.y, 0, 0, 3);
    });
    on('status:resist', (e) => { const r = I(e.who); if (r && (r.kind === 'counter' || r.kind === 'defensive')) feedback(r, r.p.pos.x, r.p.pos.y, 0, 0, 3); });
    on('status:apply', (e) => { const r = I(e.who); if (r && r.kind === 'probability') feedback(r, r.p.pos.x, r.p.pos.y, 0, 0, 0); });
    on('actor:spawn', (e) => { const r = I(e.who); if (r && r.kind === 'clone') { onActivate(r); feedback(r, r.p.pos.x, r.p.pos.y, 0, 0, 0); } });
    for (const ev of ['time:apply', 'cooldown:reset', 'ability:start']) on(ev, (e) => { const r = I(e.who); if (r && r.kind === 'time') { r.sweepV = 6; feedback(r, r.p.pos.x, r.p.pos.y, 0, 0, 0); } });
    on('play:dunk.impact', (e) => { const r = I(e.who); if (r && r.kind === 'finish') { const a = e.pos || at(e.who); feedback(r, a.x, a.y, 0, 0, 2); } });
    return () => { for (const f of offs) try { f && f(); } catch { /* */ } };
  }

  // ---------------------------------------------------------------- drawing (ctx in the camera transform, world px)
  const PX = (x) => x * core.PPF, PY = (y, z = 0) => (y - z * core.HZ) * core.PPF;
  const dith = (c, col, a) => { const f = pattern(col, a); if (!f) return false; c.fillStyle = f; return true; };
  // layer: 'ground' (floor), 'over' (in front of the body), 'air' (above everything)
  function draw(layer, c, rigs = null) {
    if (!recs.size) return;
    const ms = motionScale(), flashOk = !Q.reducedFlash;
    c.globalCompositeOperation = 'source-over';
    for (const I of recs.values()) {
      const p = I.p;
      if (!p || !p.pos || !p.J || I.K < 0.03 || !vis(p)) continue;
      if (layer === 'over' && rigs && rigs.indexOf(p) < 0) continue;
      const K = Math.min(1, I.K * VIS), cols = I.cols, hi = flashOk ? cols[0] : cols[1], X = PX(p.pos.x), Y = PY(p.pos.y), a = I.act / ACT, ex = I.off >= 0 ? I.off / OFF : 0;
      const H = (p.d && p.d.H) || 6.4, chestZ = (p.J.chest ? p.J.chest.z : H * 0.65);
      c.globalAlpha = 1;
      switch (I.kind) {
        case 'movement':
          if (layer === 'ground') {
            for (let i = 0; i < I.mkn; i++) {
              const o = i * 5, u = I.mk[o + 3] / 0.45, d = I.mk[o + 2], L = I.mk[o + 4] * core.PPF * (1 - u * 0.5), x0 = PX(I.mk[o]), y0 = PY(I.mk[o + 1]);
              // (q14 zones) a foot trail reads: two strokes, at least ~0.6 cover while fresh (a faint 1-px dither vanished)
              if (!dith(c, cols[1], (1 - u) * Math.max(0.6, K * 1.4))) continue;
              const nx = -Math.sin(d), ny = Math.cos(d) * 0.6;
              line(c, x0, y0, x0 - Math.cos(d) * L, y0 - Math.sin(d) * L * 0.6, 1);
              line(c, x0 + nx * 2, y0 + ny * 2, x0 + nx * 2 - Math.cos(d) * L * 0.6, y0 + ny * 2 - Math.sin(d) * L * 0.36, 1);
              c.fillStyle = hi; c.fillRect(Math.round(x0), Math.round(y0), 1, 1);
            }
            if (a > 0) {
              const f = p.bodyFacing ?? p.facing ?? 0;
              for (let k = 0; k < 3; k++) {
                const r = (0.6 + k * 0.5 + (1 - a) * 1.2) * core.PPF;
                if (!dith(c, k ? cols[1] : hi, a * K)) continue;
                ringPx(c, X, Y, r, r * 0.5, 1, f - 0.5, f + 0.5);
              }
            }
          }
          if (layer === 'air') fbDraw(c, I, K, (o, u) => {                     // speed lines on a hard acceleration
            const d = I.fb[o + 4], x0 = PX(I.fb[o + 1]), y0 = PY(I.fb[o + 2], I.fb[o + 3]);
            if (!dith(c, cols[1], (1 - u) * K)) return;
            for (let k = -1; k <= 1; k += 2) { const ox = -Math.sin(d) * k * 5, oy = Math.cos(d) * k * 3; line(c, x0 + ox - Math.cos(d) * 6, y0 + oy - Math.sin(d) * 4, x0 + ox - Math.cos(d) * (14 + u * 10), y0 + oy - Math.sin(d) * (9 + u * 6), 1); }
          });
          break;
        case 'shooting': case 'finish': {
          const hand = p.J.hand && p.J.hand[(p.d && p.d.hand) || 1], b = p.ball;
          if (layer === 'over' && I.kind === 'shooting') {
            const cx = b ? PX(b.x) : hand ? PX(hand.x) : X, cy = b ? PY(b.y, b.z || 0) : hand ? PY(hand.y, hand.z) : PY(p.pos.y, chestZ);
            const n = 4, rr = (b ? 5 : 3) + 4 * a + 6 * ex, sp = I.t * 2.2 * ms;
            if (dith(c, cols[1], K * (1 - ex))) for (let k = 0; k < n; k++) { const an = sp + (k / n) * TAU; diamond(c, cx + Math.cos(an) * rr, cy + Math.sin(an) * rr * 0.7, k % 2 ? 1 : 2, k % 2 ? 1 : 2); }
            if (a > 0 && dith(c, hi, a)) for (let k = 0; k < 6; k++) { const an = (k / 6) * TAU, r0 = 4 + a * 10; line(c, cx + Math.cos(an) * r0, cy + Math.sin(an) * r0, cx + Math.cos(an) * (r0 + 3), cy + Math.sin(an) * (r0 + 3), 1); }
          }
          if (layer === 'over' && I.kind === 'finish' && hand) {
            const cx = PX(hand.x), cy = PY(hand.y, hand.z);
            if ((b || a > 0) && dith(c, cols[1], K * (1 - ex))) for (let k = 0; k < 4; k++) { const u = ((I.t * 1.6 * ms + k / 4) % 1); c.fillRect(Math.round(cx + (hash01(I.seed + k) - 0.5) * 8), Math.round(cy - u * 14), k % 2 ? 1 : 2, 2); }
          }
          if (layer === 'air') {
            if (I.kind === 'finish' && a > 0) { const top = PY(p.pos.y, H + 1); for (let k = 0; k < 3; k++) { const yy = top - k * 5 - (1 - a) * 10; if (dith(c, k ? cols[1] : hi, a)) { line(c, X - 3, yy + 3, X, yy, 1); line(c, X, yy, X + 3, yy + 3, 1); } } }
            traceDraw(c, I, K, false);
            fbDraw(c, I, K, (o, u) => { const x0 = PX(I.fb[o + 1]), y0 = PY(I.fb[o + 2], I.fb[o + 3]), r = 3 + u * 10; if (dith(c, u < 0.2 ? hi : cols[1], (1 - u) * K * 1.2)) ringPx(c, x0, y0, r, r * (I.fb[o + 3] > 0.5 ? 1 : 0.5), 1); });
          }
          break;
        }
        case 'defensive': {
          const R = (I.spec.r || 2) * core.PPF * (a > 0 ? 0.3 + 0.7 * (1 - a * a) : 1), segs = 6, rot = I.t * 0.25 * ms;
          if (layer === 'ground') {
            // the nearest opponent: his side of the boundary is the brighter one
            let nd = 1e9, na = null;
            for (const q of (deps.athletes ? deps.athletes() || [] : [])) { if (!q || q === p || !q.pos) continue; const L2 = deps.layer ? deps.layer() : null; if (L2 && L2.engine && L2.engine.sameTeam && L2.engine.sameTeam(p, q)) continue; const dd = Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y); if (dd < nd) { nd = dd; na = Math.atan2(q.pos.y - p.pos.y, q.pos.x - p.pos.x); } }
            for (let k = 0; k < segs; k++) {
              if (ex > 0 && k < Math.floor(ex * segs * 1.2)) continue;                          // segments drop one by one
              const a0 = rot + (k / segs) * TAU, a1 = a0 + TAU / segs * 0.62, mid = (a0 + a1) / 2;
              const near = na != null && Math.cos(mid - na) > 0.75, hit = fbNear(I, mid);
              if (!dith(c, hit || near ? hi : cols[1], K * (hit ? 1 : near ? 1 : 0.75))) continue;
              if (I.spec.look === 'chain') chainArc(c, X, Y, R, a0, a1, hit, near); else ringPx(c, X, Y, R, R * 0.5, hit ? 2 : 1, a0, a1);
            }
          }
          if (layer === 'air') fbDraw(c, I, K, (o, u) => {                       // an angular chevron at the contact
            const d = I.fb[o + 4], x0 = PX(I.fb[o + 1]), y0 = PY(I.fb[o + 2], I.fb[o + 3] + 3), s2 = 4 + u * 4;
            if (!dith(c, u < 0.25 ? hi : cols[1], (1 - u) * K * 1.3)) return;
            line(c, x0 - Math.cos(d + 0.7) * s2, y0 - Math.sin(d + 0.7) * s2, x0, y0, 1); line(c, x0, y0, x0 - Math.cos(d - 0.7) * s2, y0 - Math.sin(d - 0.7) * s2, 1);
          });
          break;
        }
        case 'passing': {
          if (layer === 'over' && p.J.hand) {
            const f = p.bodyFacing ?? p.facing ?? 0;
            for (const sd of [-1, 1]) {
              const h = p.J.hand[sd]; if (!h) continue;
              const hx = PX(h.x), hy = PY(h.y, h.z);
              if (dith(c, cols[1], K * (1 - ex) * (((I.t * 2) | 0) % 2 === (sd > 0 ? 1 : 0) ? 1 : 0.5))) diamond(c, hx, hy, 2, 2);
              if (a > 0 && dith(c, hi, a)) line(c, hx, hy, hx + Math.cos(f) * 10 * (1 - a * 0.5), hy + Math.sin(f) * 6 * (1 - a * 0.5), 1);
            }
          }
          if (layer === 'air') {
            traceDraw(c, I, K, true);
            fbDraw(c, I, K, (o, u) => {
              const x0 = PX(I.fb[o + 1]), y0 = PY(I.fb[o + 2], I.fb[o + 3]), code = I.fb[o + 5];
              if (code !== 2) return;                                               // the catch ring at the receiver
              const r = 4 + u * 8;
              if (dith(c, u < 0.2 ? hi : cols[1], (1 - u) * K * 1.2)) { ringPx(c, x0, y0, r, r * 0.5, 1); for (let k = 0; k < 4; k++) { const an = k * TAU / 4 + 0.4; line(c, x0 + Math.cos(an) * (r + 1), y0 + Math.sin(an) * (r + 1) * 0.5, x0 + Math.cos(an) * (r + 4), y0 + Math.sin(an) * (r + 4) * 0.5, 1); } }
            });
          }
          break;
        }
        case 'probability': {
          if (layer !== 'air') break;
          const top = PY(p.pos.y, H + 1.4), n = outcomeN(I), rev = clamp(I.t / 1.3, 0, 1);
          if (I.t < 1.6) {
            // the reveal: three frames, the lit one cycling (fast, then slowing), stopping on the outcome
            const spin = I.t < 0.75, tick = spin ? ((I.t * 18 * (1 - I.t * 0.8)) | 0) % 3 : -1, fade = I.t > 1.3 ? 1 - (I.t - 1.3) / 0.3 : 1;
            for (let k = 0; k < 3; k++) {
              const fx0 = Math.round(X - 10 + k * 7), fy0 = Math.round(top - 8);
              if (dith(c, cols[2], 0.9 * fade)) { c.fillRect(fx0, fy0, 6, 1); c.fillRect(fx0, fy0 + 8, 6, 1); c.fillRect(fx0, fy0, 1, 9); c.fillRect(fx0 + 5, fy0, 1, 9); }
              const lit = spin ? k === tick : k < n;
              if (lit && dith(c, spin ? cols[1] : hi, fade)) c.fillRect(fx0 + 1, fy0 + 1, 4, 7);
            }
          } else if (rev >= 1) {
            for (let k = 0; k < n; k++) {
              if (ex > 0 && k >= Math.ceil(n * (1 - ex))) continue;
              const an = I.t * 0.8 * ms + (k / n) * TAU, fl = fbAny(I);
              if (dith(c, fl ? hi : cols[1], K * (fl ? 1 : 0.8))) c.fillRect(Math.round(X + Math.cos(an) * 7) - 1, Math.round(top + Math.sin(an) * 2) - 1, 2, fl ? 3 : 2);
            }
          }
          break;
        }
        case 'support': {
          if (layer !== 'air') break;
          const sx = PX(p.pos.x), sy = PY(p.pos.y, chestZ);
          // between sends: the next packets wait, orbiting the chest
          let flying = false; for (let i = 0; i < PKN; i++) if (I.pk[i]) flying = true;
          if (!flying && dith(c, cols[1], K * (1 - ex))) for (let k = 0; k < 2; k++) { const an = I.t * 3 * ms + k * Math.PI; diamond(c, sx + Math.cos(an) * 7, sy + Math.sin(an) * 2, 2, 2); }
          for (let i = 0; i < PKN; i++) {
            const q = I.pk[i]; if (!q || !q.pos || !vis(q)) continue;
            const u = clamp(I.pkT[i], 0, 1), qx = PX(q.pos.x), qy = PY(q.pos.y, (q.J && q.J.chest ? q.J.chest.z : chestZ)), inw = I.spec.dir === 'in';
            const ax = inw ? qx : sx, ay = inw ? qy : sy, bx = inw ? sx : qx, by = inw ? sy : qy, arc = Math.min(18, Math.hypot(bx - ax, by - ay) * 0.2);
            const x = ax + (bx - ax) * u, y = ay + (by - ay) * u - Math.sin(Math.PI * u) * arc;
            if (dith(c, cols[1], 0.18 * K)) line(c, ax, ay, bx, by, 1);
            if (dith(c, cols[1], K)) { const xb = ax + (bx - ax) * Math.max(0, u - 0.08), yb = ay + (by - ay) * Math.max(0, u - 0.08) - Math.sin(Math.PI * Math.max(0, u - 0.08)) * arc; line(c, xb, yb, x, y, 1); }
            c.fillStyle = hi; diamond(c, x, y, 2, 2);
          }
          fbDraw(c, I, K, (o, u) => { const x0 = PX(I.fb[o + 1]), y0 = PY(I.fb[o + 2]), r = 3 + u * 9; if (dith(c, cols[1], (1 - u) * K)) ringPx(c, x0, y0, r, r * 0.5, 1); });
          break;
        }
        case 'counter': {
          const cx = X, cy = PY(p.pos.y, chestZ);
          if (layer === 'over') {
            if (a > 0 || ex > 0) { const r = a > 0 ? 4 + a * 12 : 4 + ex * 14, al = a > 0 ? 1 - a * 0.3 : 1 - ex; if (dith(c, cols[1], al * K)) for (let k = 0; k < 2; k++) { const a0 = I.t * 5 * ms * (k ? -1 : 1) + k * Math.PI; ringPx(c, cx, cy, r, r * 0.6, 1, a0, a0 + 2.2); } }
            else if (dith(c, cols[2], 0.6 * K)) { const a0 = I.t * 1.2 * ms; ringPx(c, cx, cy, 7, 4, 1, a0, a0 + 1.6); }     // a faint coil, held
            const blink = ((I.t * 1.4) % 1) < 0.5;
            if (p.J.sh && dith(c, blink ? cols[1] : cols[2], K)) for (const sd of [-1, 1]) { const s = p.J.sh[sd]; if (!s) continue; const sx = PX(s.x), sy = PY(s.y, s.z + 0.4); line(c, sx - 1, sy + 1, sx, sy - 1, 1); line(c, sx, sy - 1, sx + 1, sy + 1, 1); }
          }
          if (layer === 'air') fbDraw(c, I, K, (o, u) => {
            const x0 = PX(I.fb[o + 1]), y0 = PY(I.fb[o + 2], chestZ * 0.6), L = 4 + u * 10;
            if (!dith(c, u < 0.2 ? hi : cols[1], (1 - u) * K * 1.4)) return;
            for (let k = 0; k < 6; k++) { const an = k * TAU / 6; line(c, x0 + Math.cos(an) * 2, y0 + Math.sin(an) * 2, x0 + Math.cos(an) * L, y0 + Math.sin(an) * L * 0.7, 1); }
            if (Math.hypot(x0 - cx, y0 - cy) > 6 && u < 0.5) line(c, cx, cy, x0 + (cx - x0) * u, y0 + (cy - y0) * u, 1);     // the backlash
          });
          break;
        }
        case 'time': {
          if (layer !== 'ground') break;
          const R = 1.8 * core.PPF, n = 12, step = Math.floor(I.t * 2 * ms) / n * TAU * 0.25;
          for (let k = 0; k < n; k++) {
            if (a > 0 && k / n > 1 - a) continue;                                   // drawn in clockwise
            if (ex > 0 && k / n < ex) continue;                                     // vanish counter-clockwise
            const an = step + (k / n) * TAU, lit = fbAny(I);
            if (!dith(c, lit ? hi : cols[1], K * (lit ? 1 : 0.85))) continue;
            line(c, X + Math.cos(an) * R, Y + Math.sin(an) * R * 0.5, X + Math.cos(an) * (R + 3), Y + Math.sin(an) * (R + 3) * 0.5, 1);
          }
          const sw = I.sweep * TAU * 0.5;
          if (dith(c, cols[1], 0.6 * K * (1 - ex))) line(c, X, Y, X + Math.cos(sw) * R, Y + Math.sin(sw) * R * 0.5, 1);
          break;
        }
        default: break;
      }
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  // (look 'chain', LOCK's UNBREAKABLE) a boundary segment as taut chain links: face-on links (two parallel strokes)
  // and edge-on ones (one short stroke) in turn, and a dial notch pointing in at its middle; pulled tighter (no gaps)
  // on the side of the nearest opponent or a hit
  function chainArc(c, X, Y, R, a0, a1, hit, near) {
    const n = Math.max(3, Math.round(R * (a1 - a0) / 4)), gap = hit || near ? 0 : 0.6;
    for (let i = 0; i < n; i++) {
      const an = a0 + (i + 0.5) / n * (a1 - a0), x = X + Math.cos(an) * R, y = Y + Math.sin(an) * R * 0.5;
      let tx = -Math.sin(an), ty = Math.cos(an) * 0.5; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const L = (i % 2 ? 1 : 1.6) - gap * 0.4, nx = -ty, ny = tx;
      if (i % 2) line(c, x - tx * L, y - ty * L, x + tx * L, y + ty * L, 1);
      else for (const k of [-0.7, 0.7]) line(c, x - tx * L + nx * k, y - ty * L + ny * k, x + tx * L + nx * k, y + ty * L + ny * k, 1);
    }
    const am = (a0 + a1) / 2, mx = X + Math.cos(am) * R, my = Y + Math.sin(am) * R * 0.5;
    line(c, mx, my, mx - Math.cos(am) * 3, my - Math.sin(am) * 1.5, 1);
  }
  function fbDraw(c, I, K, f) { for (let i = 0; i < I.fbn; i++) { const o = i * 6, u = I.fb[o] / 0.6; if (u < 1) f(o, u); } }
  const fbAny = (I) => I.fbn > 0;
  function fbNear(I, ang) { for (let i = 0; i < I.fbn; i++) { const o = i * 6; if (I.fb[o] < 0.3 && I.fb[o + 5] === 1 && Math.cos(I.fb[o + 4] - ang) > 0.8) return true; } return false; }
  function outcomeN(I) {
    const o = I.outcome;
    if (o == null) return 1 + ((I.seed >>> 3) % 3);
    if (typeof o === 'number') return clamp(Math.round(o), 1, 3);
    if (o === 'triple' || o === 'both' || o === 'ace') return 3;
    return 1 + (seedOf(String(o)) % 2);
  }
  // the ball's real path, recorded at 30 Hz: dotted for a shot, a sharp lane for a pass
  function traceDraw(c, I, K, lane) {
    if (I.trn < 2) return;
    const fade = I.trBall ? 1 : clamp(1 - I.trAge / 1.6, 0, 1), cols = I.cols, step = Q.quality === 'low' ? 2 : 1;
    if (fade <= 0) return;
    for (let i = step; i < I.trn; i += step) {
      const o = i * 3, q = (i - step) * 3, x0 = PX(I.tr[q]), y0 = PY(I.tr[q + 1], I.tr[q + 2]), x1 = PX(I.tr[o]), y1 = PY(I.tr[o + 1], I.tr[o + 2]);
      if (!lane && i % 2) continue;
      const f = pattern(i > I.trn - 3 ? cols[0] : cols[1], fade * K * (0.5 + 0.5 * i / I.trn));
      if (!f) continue;
      c.fillStyle = f;
      line(c, x0, y0, x1, y1, 1);
    }
  }

  return {
    recs, stats, update, draw, bind,
    of: (p) => recs.get(p) || null,
    event(p, name, at = null) { const I = recs.get(p); if (!I || I.off >= 0) return false; const a = at || p.pos; feedback(I, a.x, a.y, a.z || 0, a.dir || 0, name === 'contact' ? 1 : name === 'arrive' ? 2 : name === 'counter' ? 3 : 0); if (I.kind === 'time') I.sweepV = 6; return true; },
    get count() { return recs.size; },
    clear() { recs.clear(); },
  };
}
