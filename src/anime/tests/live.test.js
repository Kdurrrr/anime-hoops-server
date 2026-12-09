// The live cinematics (docs/anime/live.md):  node tools/anime-test.mjs live
// What it must show:
//   - every Style has a live script, and every script file is registered;
//   - a script is as long as its Style's hold (net/hold.js), so every client shows the same moment;
//   - at its last moment everything the script moved is back: the body's slide and lift, the camera, the darkness,
//     the bars, the hero's opacity, the aura (the real player never moved, so anything else would pop);
//   - its tracks are in order and use easings that exist; its effects, shakes, flashes and cues sit inside its length;
//   - every effect draws through the real effect kit without throwing, the same way twice, and never calls
//     Math.random (a script is a pure function of time and a seed: it can be paused, sought and joined late);
//   - every sound a cue names exists, and each recipe is layered and returns its length;
//   - taking over a Style's own cinematic keeps its length, its freeze shots and its logic events.
//   - ULTIMATES (live/ult.js): every Style has an overlay script that takes nothing over, every beat draws the same
//     twice, the game's own events drive it (and nothing is ever emitted back), a shot in the air keeps the stage up,
//     and a move's own timeline keeps its logic while its dim and flat impact shot step aside.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';
import { ev, EASE } from '../live/kit.js';
import { createVfx } from '../live/vfx.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { liveCineDef, liveTimelineDef } from '../live/index.js';
import { ULT, BEATS, EXTRA, BRIEF, installUlt } from '../live/ult.js';
import { AWAKEN_HOLD, awakenHoldOf } from '../net/hold.js';
import { getStyle } from '../core/style.js';
import { superDefs, fingerprint, stubCanvas, body } from './animhd.test.js';
// (q14) every Style registers its own live script on import: load them all, so these checks see every script whichever
// other test files share the run (they used to see only what another file happened to import)
import { loadStyles, ALL_STYLE_IDS } from '../styles/index.js';
await loadStyles(() => {});
// (and those that register theirs when the page installs their effects: live.js registerLive(anime), headless-safe)
for (const id of ALL_STYLE_IDS) { try { const m = await import(`../styles/${id}/live.js`); if (typeof m.registerLive === 'function') m.registerLive(null); } catch { /* (no live.js) */ } }

const HERE = dirname(fileURLToPath(import.meta.url)), DIR = join(HERE, '..', 'live', 'scripts');
const STYLES = ['jackpot', 'sniper', 'lock', 'flash', 'emperor', 'copycat', 'giant', 'phantom', 'ace', 'star', 'gold', 'thief'];
const PASSES = new Set([undefined, 'ground', 'back', 'front', 'split']);
const TAGS = new Set([undefined, 'aura', 'energy', 'lightning', 'sparks', 'debris', 'dust', 'waves', 'ground', 'crater', 'light', 'mist', 'props']);
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
const isTrack = (v) => Array.isArray(v) && v.length > 0 && v.every((k) => Array.isArray(k) && typeof k[0] === 'number');
const num = (v) => (typeof v === 'number' ? v : Array.isArray(v) ? v.slice() : v);
const all = () => Object.values(SCRIPTS);

// every track of a script, with a name for the report
function tracksOf(sc) {
  const out = [];
  const walk = (o, at) => { for (const [k, v] of Object.entries(o || {})) { if (isTrack(v)) out.push([`${at}.${k}`, v]); else if (v && typeof v === 'object' && !Array.isArray(v) && k === 'wash') walk(v, `${at}.wash`); } };
  walk(sc.body, 'body'); walk(sc.lens, 'lens'); walk(sc.stage, 'stage'); walk(sc.aura, 'aura');
  return out;
}

// a stub synth voice (fx/sfx.js makeVoice): the same methods, nothing else
function stubVoice() {
  const log = [], node = { g: { gain: {} }, src: {}, f: {} };
  const s = { t: 0, p: 1, v: 1, out: {} };
  for (const m of ['osc', 'noise', 'bell', 'metal', 'crackle', 'sweep']) s[m] = (...a) => { log.push([m, ...a.filter((x) => typeof x !== 'object')]); return node; };
  s.arp = (freqs, step, o) => { log.push(['arp', freqs.length, step]); void o; };
  s.trem = (n, rate, depth) => { if (!n?.g) throw new Error('trem needs a voice node'); log.push(['trem', rate, depth]); };
  return { s, log };
}
const baseSounds = () => new Set([...readFileSync(join(HERE, '..', 'live', 'sound.js'), 'utf8').matchAll(/defineSfx\('([^']+)'/g)].map((m) => m[1]));

function ctxOf(sc, anime, seed = 4242) {
  const who = body('ME', 30, 25), foes = [body('D0', 22, 21), body('D1', 36, 29), body('D2', 27, 31)];
  anime.world = { athletes: [who, ...foes] };
  return { R: { sc, T: 0, dur: sc.dur, seed, who, x: 30, y: 25, s: 1, m: 1, st: {} }, T: 0, x: 30, y: 25, hx: 30, hy: 25, hz: 0, who, s: 1, m: 1, P: sc.pal || {}, seed, own: true, anime, foes: () => foes, live: null };
}

export const tests = {
  // every Style has one, every file is registered, every cinematic name leads somewhere
  async registered() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js') && !['index.js', 'util.js'].includes(f)).map((f) => basename(f, '.js')).sort();
    const have = Object.keys(SCRIPTS).sort();
    const missing = STYLES.filter((id) => !SCRIPTS[id]), loose = files.filter((f) => !SCRIPTS[f]);
    const dead = Object.entries(CINE_STYLE).filter(([, id]) => !SCRIPTS[id]).map(([n]) => n);
    const wrongId = Object.entries(SCRIPTS).filter(([k, sc]) => sc.id !== k).map(([k]) => k);
    return { ok: !missing.length && !loose.length && !dead.length && !wrongId.length, have, missing, loose, dead, wrongId };
  },

  // as long as the hold the room runs for it
  async lengths() {
    const bad = [];
    for (const sc of all()) {
      const names = Object.entries(CINE_STYLE).filter(([, id]) => id === sc.id).map(([n]) => n);
      if (!names.includes(sc.name)) bad.push({ id: sc.id, why: 'name not in CINE_STYLE', name: sc.name });
      // (vol IV Styles set awakening.hold on the Style instead of an AWAKEN_HOLD row: styles4-core §14)
      const holds = names.filter((n) => AWAKEN_HOLD[n] != null || Number.isFinite(getStyle(sc.id)?.awakening?.hold)).map((n) => awakenHoldOf(n, getStyle(sc.id)));
      if (!holds.length) bad.push({ id: sc.id, why: 'no hold' });
      for (const h of holds) if (!near(h, sc.dur, 1e-6)) bad.push({ id: sc.id, why: 'dur != hold', dur: sc.dur, hold: h });
      if (!(sc.tail >= 0 && sc.tail <= 8)) bad.push({ id: sc.id, why: 'tail outside 0..8 s', tail: sc.tail });
    }
    return { ok: !bad.length, n: all().length, bad };
  },

  // at the last moment everything is back where the game has it
  async restores() {
    const bad = [];
    for (const sc of all()) {
      const T = sc.dur, b = sc.body || {}, L = sc.lens || {}, S = sc.stage || {};
      const chk = (what, v, want, e = 0.011) => { if (!near(v, want, e)) bad.push({ id: sc.id, what, v, want }); };
      if (b.slide) { const v = num(ev(b.slide, T)); chk('slide.x', v[0], 0); chk('slide.y', v[1], 0); }
      if (b.lift) chk('lift', ev(b.lift, T), 0);
      if (b.spin) { const sp = ev(b.spin, T); chk('spin (whole turns)', Math.abs(sp / (Math.PI * 2) - Math.round(sp / (Math.PI * 2))), 0, 0.01); }
      if (b.fSon) chk('fSon', ev(b.fSon, T), 0);
      if (b.fWon) chk('fWon', ev(b.fWon, T), 0);
      chk('lens.z', ev(L.z, T, 1), 1, 0.006);
      for (const k of ['ox', 'oy', 'roll']) if (L[k]) chk(`lens.${k}`, ev(L[k], T), 0, 0.006);
      for (const k of ['dark', 'bars', 'vign', 'rim', 'floor', 'mono', 'heroTintA']) if (S[k]) chk(`stage.${k}`, ev(S[k], T), 0);
      if (S.wash?.a) chk('stage.wash.a', ev(S.wash.a, T), 0);
      if (S.heroA) chk('stage.heroA', ev(S.heroA, T), 1);
      if (sc.aura?.k) chk('aura.k', ev(sc.aura.k, T), 0);
      // and never out of range on the way
      for (let t = 0; t <= T; t += 1 / 30) {
        const z = ev(L.z, t, 1); if (z > 2.06 || z < 0.5) { bad.push({ id: sc.id, what: 'lens.z range', t, z }); break; }   // (q14: under 1 = a pull-out)
        const hA = S.heroA ? ev(S.heroA, t) : 1; if (hA < 0 || hA > 1.001) { bad.push({ id: sc.id, what: 'heroA range', t, hA }); break; }
      }
    }
    return { ok: !bad.length, bad: bad.slice(0, 24) };
  },

  // keys in order, easings that exist, numbers that are numbers
  async tracks() {
    const bad = []; let n = 0;
    for (const sc of all()) for (const [name, tr] of tracksOf(sc)) {
      n++;
      for (let i = 0; i < tr.length; i++) {
        const k = tr[i];
        if (i && k[0] < tr[i - 1][0]) bad.push({ id: sc.id, name, why: 'time goes back', i, t: k[0] });
        if (k[2] != null && !EASE[k[2]]) bad.push({ id: sc.id, name, why: 'unknown ease', ease: k[2] });
        const vals = Array.isArray(k[1]) ? k[1] : [k[1]];
        if (vals.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.push({ id: sc.id, name, why: 'not finite', i });
        if (Array.isArray(k[1]) && Array.isArray(tr[0][1]) && k[1].length !== tr[0][1].length) bad.push({ id: sc.id, name, why: 'length changes', i });
        if (Array.isArray(k[1]) !== Array.isArray(tr[0][1])) bad.push({ id: sc.id, name, why: 'number and array mixed', i });
      }
    }
    return { ok: !bad.length && n > 0, n, bad: bad.slice(0, 24) };
  },

  // effects, shakes, flashes, impact frames and cues sit inside the script, and the flashes are short
  async timeline() {
    const bad = []; const known = baseSounds();
    for (const sc of all()) {
      const end = sc.dur + (sc.tail ?? 4) + 0.01, own = new Set(Object.keys(sc.sounds || {}));
      const B = (why, o = {}) => bad.push({ id: sc.id, why, ...o });
      if (!Array.isArray(sc.fx) || sc.fx.length < 6) B('fewer than 6 effect items');
      (sc.fx || []).forEach((it, i) => {
        if (!(it.t >= 0) || !(it.d > 0) || typeof it.fn !== 'function') B('bad fx item', { i });
        if (!PASSES.has(it.pass)) B('unknown pass', { i, pass: it.pass });
        if (!TAGS.has(it.tag)) B('unknown tag', { i, tag: it.tag });
        if (it.t + it.d > end) B('fx past the end', { i, t: it.t, d: it.d });
      });
      (sc.shake || []).forEach((s, i) => { if (!(s.t >= 0 && s.t < sc.dur) || !(s.amp > 0 && s.amp <= 16) || !(s.f > 0) || !(s.d > 0)) B('bad shake', { i, s }); });
      (sc.flash || []).forEach((f, i) => { if (!(f.t >= 0 && f.t < sc.dur) || !(f.d > 0 && f.d <= 0.16)) B('flash too long or misplaced', { i, t: f.t, d: f.d }); });
      (sc.impact || []).forEach((f, i) => { if (!(f.t >= 0 && f.t < sc.dur) || !(f.d > 0 && f.d <= 0.14) || !Array.isArray(f.frames) || !f.frames.length) B('bad impact frame', { i, t: f.t, d: f.d }); });
      (sc.lines || []).forEach((f, i) => { if (!(f.t >= 0 && f.t + f.d <= sc.dur + 0.01)) B('speed lines past the end', { i }); });
      let nSfx = 0;
      (sc.cues || []).forEach((cu, i) => {
        if (!(cu.t >= 0 && cu.t <= end)) B('cue outside the script', { i, t: cu.t });
        if (cu.sfx) { nSfx++; if (!own.has(cu.sfx) && !known.has(cu.sfx)) B('sound not defined', { i, sfx: cu.sfx }); }
        if (cu.ghost && cu.at != null && !(cu.at >= 0 && cu.at <= sc.dur)) B('ghost dated outside the script', { i });
      });
      if (nSfx < 4) B('fewer than 4 sound cues', { nSfx });
      for (const name of own) if (!name.startsWith(`live.${sc.id}.`)) B('sound named outside live.<id>.', { name });
      if (!sc.title?.text) B('no title');
      if (!sc.pal) B('no palette');
    }
    return { ok: !bad.length, bad: bad.slice(0, 24) };
  },

  // every effect draws through the real kit, the same twice, with no Math.random
  async drawsSame() {
    const bad = []; let calls = 0, items = 0;
    const anime = { engine: { PPF: 8 }, W: 480, H: 270, layer: { engine: { attackHoop: () => ({ x: 5.25, y: 25, dir: 1 }), opponentsOf: () => [] } } };
    const g = createVfx(anime);
    const hadDoc = typeof document !== 'undefined';
    if (!hadDoc) globalThis.document = { createElement: () => stubCanvas(4, 4) };          // fx/raster.js builds its dither patterns on a canvas
    const rnd = Math.random; let rolled = 0;
    Math.random = () => { rolled++; return rnd(); };
    try {
      for (const sc of all()) {
        const run = () => {
          const log = [], cv = stubCanvas(480, 270, log), lv = stubCanvas(480, 270, log);
          const C = ctxOf(sc, anime);
          for (const it of sc.fx || []) {
            for (const u of [0, 0.02, 0.25, 0.5, 0.8, 1]) {
              const lt = u * it.d; C.T = C.R.T = it.t + lt;
              const P = it.pass === 'split' ? ['back', 'front'] : [it.pass || 'front'];
              for (const pass of P) { g.begin(cv.getContext('2d'), lv.getContext('2d'), { x: 0, y: 0 }, pass, C.T, 1, 1); it.fn(g, lt, C, it); g.end(); }
            }
          }
          if (sc.body?.fn) for (let t = 0; t <= sc.dur; t += 0.1) { const P = { hand: [{}, {}], foot: [{}, {}], wrist: [0, 0] }; sc.body.fn(P, C.who, t, C.R, 1, 1); log.push(['body', JSON.stringify(P)]); }
          return log;
        };
        let a = null, b = null;
        try { a = run(); b = run(); } catch (e) { bad.push({ id: sc.id, why: 'threw', e: String(e?.stack || e).slice(0, 400) }); continue; }
        items += (sc.fx || []).length; calls += a.length;
        if (a.length < 50) bad.push({ id: sc.id, why: 'draws almost nothing', n: a.length });
        if (JSON.stringify(a) !== JSON.stringify(b)) bad.push({ id: sc.id, why: 'not the same twice' });
      }
    } finally { Math.random = rnd; if (!hadDoc) delete globalThis.document; }
    if (rolled) bad.push({ why: 'Math.random was called', rolled });
    return { ok: !bad.length, items, calls, bad };
  },

  // each Style's own sounds: layered, a real length, only the synth's methods
  async sounds() {
    const bad = []; let n = 0;
    for (const sc of all()) for (const [name, fn] of Object.entries(sc.sounds || {})) {
      n++;
      const { s, log } = stubVoice();
      let d = NaN;
      try { d = fn(s); } catch (e) { bad.push({ name, why: 'threw', e: String(e).slice(0, 200) }); continue; }
      if (!(d > 0 && d <= 6)) bad.push({ name, why: 'length', d });
      if (log.length < 2) bad.push({ name, why: 'a single layer', n: log.length });
    }
    return { ok: !bad.length, n, bad };
  },

  // the hand-over keeps what the game needs from the Styles' own cinematics
  async takeoverKeepsLogic() {
    const { defs } = await superDefs();
    const bad = []; let n = 0;
    for (const [k, def] of Object.entries(defs)) {
      if (!def) continue;
      n++;
      if (def.events) {
        const t = liveTimelineDef(def);
        if (JSON.stringify(fingerprint(t)) !== JSON.stringify(fingerprint(def))) bad.push({ k, why: 'logic events or length changed' });
        if (t.events.length > def.events.length || !t.live) bad.push({ k, why: 'not filtered' });
        if (t.dur !== def.dur || t.cast !== def.cast || t.name !== def.name) bad.push({ k, why: 'dur, cast or name changed' });
      } else {
        const c = liveCineDef(def);
        const keep = (def.shots || []).filter((s) => s.type === 'freeze' || s.type === 'slow').length;
        if (c.shots.length !== keep || !c.live) bad.push({ k, why: 'freeze or slow shots lost', keep, got: c.shots.length });
        if (c.dur !== def.dur || c.freeze !== def.freeze || c.who !== def.who || c.onEnd !== def.onEnd || c.name !== def.name) bad.push({ k, why: 'dur, freeze, who, onEnd or name changed' });
        if (c.shots.some((s) => s.type === 'panel' || s.type === 'manga')) bad.push({ k, why: 'a drawn shot survived' });
      }
    }
    return { ok: !bad.length && n > 8, n, bad };
  },

  // ---------------------------------------------------------------- the ULTIMATES (live/ult.js): overlay scripts
  // every Style has one; each beat (and a blink) gives real items; an overlay takes nothing over (no body, no lens)
  async ultKits() {
    const bad = []; let n = 0;
    // (anime-34: Styles vol IV register their own with registerUlt: the twelve must be there, every extra has its script)
    if (STYLES.some((id) => !ULT[id]) || Object.keys(ULT).some((id) => !SCRIPTS[id])) bad.push({ why: 'not one per Style', have: Object.keys(ULT) });
    for (const [id, sc] of Object.entries(ULT)) {
      if (sc.id !== `ult.${id}` || !sc.overlay || sc.pal !== SCRIPTS[id].pal) bad.push({ id, why: 'id, overlay or palette' });
      if (sc.body || sc.lens || sc.shake || sc.flash || sc.title || sc.cues) bad.push({ id, why: 'an overlay takes nothing over' });
      if (!(sc.stage?.dark > 0.3 && sc.stage.dark < 0.7) || !(sc.stage.pool >= 30)) bad.push({ id, why: 'stage: play must stay readable', stage: sc.stage });
      if (!sc.trail?.col || !(sc.aura?.h >= 8) || sc.aura.k != null) bad.push({ id, why: 'trail or aura' });
      // request 14: a kit may drop the shared finish frame (impactFrames null, a Style-shaped finish); if it has frames,
      // they are a real silhouette on a dark field
      if (sc.impactFrames != null && (!(sc.impactFrames.length >= 1) || sc.impactFrames.some((f) => !f.sil || !f.bg || /^#f/i.test(f.bg)))) bad.push({ id, why: 'impact frame: a real silhouette on a dark field' });
      for (const kind of [...BEATS, 'dash']) {
        const list = kind === 'dash' ? sc.dash() : sc.beat(kind);
        if (!Array.isArray(list) || !list.length) { bad.push({ id, kind, why: 'no items' }); continue; }
        for (const it of list) { n++; if (typeof it.fn !== 'function' || !(it.d > 0 && it.d <= 6) || !(it.t >= 0 && it.t < 1) || !PASSES.has(it.pass) || !TAGS.has(it.tag)) bad.push({ id, kind, why: 'item', t: it.t, d: it.d, pass: it.pass, tag: it.tag }); }
      }
      for (const it of sc.fx) if (typeof it.fn !== 'function' || it.d != null || !PASSES.has(it.pass) || !TAGS.has(it.tag)) bad.push({ id, why: 'ambient item', tag: it.tag });
      if (sc.beat('nope') != null) bad.push({ id, why: 'an unknown beat gave items' });
    }
    // no two Styles answer a finish with the same shapes
    const sig = (sc) => sc.beat('finish').map((it) => String(it.fn).replace(/[0-9.]+/g, '').length).join();
    const sigs = new Set(Object.values(ULT).map(sig));
    if (sigs.size !== Object.keys(ULT).length) bad.push({ why: 'two Styles share a finish', n: sigs.size });
    return { ok: !bad.length && n > 150, n, bad };
  },

  // every beat of every Style draws through the real kit, the same twice, with no Math.random
  async ultDrawsSame() {
    const bad = []; let calls = 0;
    const anime = { engine: { PPF: 8 }, W: 480, H: 270, layer: { engine: { attackHoop: () => ({ x: 5.25, y: 25, dir: 1 }), opponentsOf: () => [] } } };
    const g = createVfx(anime);
    const hadDoc = typeof document !== 'undefined';
    if (!hadDoc) globalThis.document = { createElement: () => stubCanvas(4, 4) };
    const rnd = Math.random; let rolled = 0;
    Math.random = () => { rolled++; return rnd(); };
    try {
      for (const [id, sc] of Object.entries(ULT)) {
        const run = () => {
          const log = [], cv = stubCanvas(480, 270, log), lv = stubCanvas(480, 270, log);
          const C = ctxOf(sc, anime); C.env = 1; C.spd = 12; C.pu = 0.5;
          const draw = (it, lt, b) => { const P = it.pass === 'split' ? ['back', 'front'] : [it.pass || 'front']; for (const pass of P) { g.begin(cv.getContext('2d'), lv.getContext('2d'), { x: 0, y: 0 }, pass, lt, 1, 1); it.fn(g, lt, C, b); g.end(); } };
          for (const it of sc.fx) for (const lt of [0, 0.3, 1.1, 2.6]) draw(it, lt, it);
          for (const kind of [...BEATS, 'dash']) for (const z of [0, 6]) {
            const list = kind === 'dash' ? sc.dash() : sc.beat(kind);
            for (const it of list) { const b = { ...it, x: 30, y: 25, z, x1: 22, y1: 27, seed: 977, kind }; for (const u of [0, 0.03, 0.3, 0.6, 0.95]) draw(it, u * it.d, b); }
          }
          return log;
        };
        let a = null, b = null;
        try { a = run(); b = run(); } catch (e) { bad.push({ id, why: 'threw', e: String(e?.stack || e).slice(0, 400) }); continue; }
        calls += a.length;
        if (a.length < 200) bad.push({ id, why: 'draws almost nothing', n: a.length });
        if (JSON.stringify(a) !== JSON.stringify(b)) bad.push({ id, why: 'not the same twice' });
      }
    } finally { Math.random = rnd; if (!hadDoc) delete globalThis.document; }
    if (rolled) bad.push({ why: 'Math.random was called', rolled });
    return { ok: !bad.length, calls, bad };
  },

  // the wiring: the game's own events drive the stage, and nothing is ever said back to the game
  async ultWiring() {
    const bad = [], say = (why, o) => bad.push({ why, ...o });
    const mk = () => {
      const subs = new Map(), calls = [], hooks = { frame: [] };
      const bus = { on: (t, f) => { if (!subs.has(t)) subs.set(t, []); subs.get(t).push(f); return () => {}; }, emit: () => { throw new Error('the overlay emitted on the game bus'); } };
      const fire = (t, e) => { for (const f of subs.get(t) || []) f(e); };
      const api = { run: null };
      api.ult = {
        start: (sc, who, o) => { calls.push(['start', sc.id, who.name, o?.tag]); api.run = { ov: true, who }; return api.run; },
        beat: (kind) => { calls.push(['beat', kind]); return true; },
        end: (linger, force) => { calls.push(['end', linger, !!force]); },
        soft: (on) => { calls.push(['soft', !!on]); },
      };
      const anime = { layer: { bus }, hooks, anim: { director: null } };
      const u = installUlt(anime, api);
      return { fire, calls, api, hooks, u, frame: () => { for (const f of hooks.frame) f(1 / 60, 1 / 60); } };
    };
    const me = body('ME', 30, 25), foe = body('D0', 22, 21);
    const kinds = (c) => c.filter((x) => x[0] === 'beat').map((x) => x[1]).join();
    // 1. a dunk ultimate from start to end
    {
      const { fire, calls } = mk(), run = { id: 1 }, ab = { id: 'star.selfOop' };
      fire('ability:start', { who: me, ab: { id: 'star.comet' }, slot: 'a1', run: { id: 9 } });
      if (calls.length) say('a move that is not an ultimate started the stage', { calls });
      fire('ability:start', { who: me, ab, slot: 'a3', run });
      if (calls[0]?.[1] !== 'ult.star' || calls[0][3] !== 'star.selfOop' || kinds(calls) !== 'start') say('start', { calls });
      fire('ability:phase', { who: foe, ab: { id: 'x.y' }, run: { id: 2 } }); fire('play:ball.score', { who: foe }); fire('play:finish.rim', { who: foe });
      if (kinds(calls) !== 'start') say('another player moved the stage', { calls });
      fire('ability:phase', { who: me, ab, run }); fire('ability:commit', { who: me, ab, run }); fire('ability:resolve', { who: me, ab, run, ok: true }); fire('ability:resolve', { who: me, ab, run, ok: false });
      fire('play:finish.rim', { who: me });
      if (kinds(calls) !== 'start,step,hit,hit,finish') say('beats', { got: kinds(calls) });
      fire('ability:end', { who: me, ab, run });
      const end = calls.filter((x) => x[0] === 'end').pop();
      if (!end || !(end[1] > 0.3 && end[1] < 1.5)) say('end linger', { end });
    }
    // 2. a shot in the air when the move ends: the stage waits for it, softer, and the basket closes it
    {
      const { fire, calls } = mk(), run = { id: 1 }, ab = { id: 'sniper.fullCourt' };
      fire('ability:start', { who: me, ab, slot: 'a3', run }); fire('sniper:shot', { who: me, ab }); fire('ability:end', { who: me, ab, run });
      const end = calls.filter((x) => x[0] === 'end').pop(), soft = calls.filter((x) => x[0] === 'soft').pop();
      if (!end || !(end[1] >= 3) || !soft?.[1]) say('the stage did not wait for the shot', { end, soft });
      fire('play:ball.score', { who: me });
      const end2 = calls.filter((x) => x[0] === 'end').pop(), soft2 = calls.filter((x) => x[0] === 'soft').pop();
      if (!(end2[1] < 1.5) || !end2[2] || soft2[1] || kinds(calls) !== 'start,hit,finish') say('the basket did not close it', { end2, soft2, got: kinds(calls) });
    }
    // 3. a cancel ends it at once; a special in EXTRA starts it; an unknown Style does not
    {
      const { fire, calls } = mk(), run = { id: 1 }, ab = { id: 'star.meteor' };
      if (!EXTRA.has('star.meteor')) say('EXTRA');
      fire('ability:start', { who: me, ab: { id: 'nobody.big' }, slot: 'a3', run: { id: 5 } });
      if (calls.length) say('an unknown Style started the stage');
      fire('ability:start', { who: me, ab, slot: 'a1', run }); fire('ability:cancel', { who: me, ab, run });
      const end = calls.filter((x) => x[0] === 'end').pop();
      if (calls[0]?.[1] !== 'ult.star' || !end || !(end[1] <= 0.2)) say('cancel', { calls });
    }
    // 3b. a long field on the ultimate's key (the Emperor's Defense): the stage answers the call and leaves early
    {
      const { fire, calls } = mk(), run = { id: 1 }, ab = { id: 'emperor.defense' };
      fire('ability:start', { who: me, ab, slot: 'a3', run });
      const end = calls.filter((x) => x[0] === 'end').pop();
      if (!BRIEF.has('emperor.defense') || calls[0]?.[1] !== 'ult.emperor' || !end || !(end[1] > 0.5 && end[1] < 2)) say('a field move kept the stage', { calls });
    }
    // 4. the move's own timeline: started BEFORE the move is announced, adopted; its impacts are the hits and the
    //    finish; its dim, vignette and flat impact shot are switched off, everything else is left alone
    {
      const { fire, calls, api, frame } = mk(), run = { id: 1 }, ab = { id: 'emperor.emperor' };
      const { defs } = await superDefs(), def = defs['emperor.ult3'], who = def.cast.self;
      const before = JSON.stringify(fingerprint(def)), nEv = def.events.length;
      const tl = { ok: true, T: 0, ended: false, cancelled: false, pres: def.events.filter((e) => !['commit', 'resolve', 'score', 'ask', 'ball', 'path', 'place', 'hold'].includes(e.type)).map((e) => ({ ...e, off: false })) };
      api.tlStarted(tl, def);
      fire('ability:start', { who, ab, slot: 'a3', run });
      const off = tl.pres.filter((s) => s.off).map((s) => s.type), on = tl.pres.filter((s) => !s.off).map((s) => s.type);
      if (!off.length || off.some((t) => !['dim', 'vignette', 'impact'].includes(t)) || on.some((t) => ['dim', 'vignette', 'impact'].includes(t))) say('shots switched off', { off });
      if (!on.includes('titleCard') || !on.includes('pose') || !on.includes('zoom')) say('a shot of the move was lost', { on: [...new Set(on)] });
      if (JSON.stringify(fingerprint(def)) !== before || def.events.length !== nEv) say('the timeline def was changed');
      fire('ability:end', { who, ab, run });                       // (the ability is over, its timeline is not: no end yet)
      if (calls.some((x) => x[0] === 'end')) say('ended while its timeline was running', { calls });
      for (let t = 0; t <= def.dur + 0.01; t += 1 / 30) { tl.T = t; frame(); }
      const k = kinds(calls).split(','), imp = def.events.filter((e) => e.type === 'impact').length;
      if (k.filter((x) => x === 'finish').length !== 1 || k.filter((x) => x === 'hit').length !== imp - 1 || k[k.length - 1] !== 'finish' || !k.includes('step')) say('timeline marks', { k, imp });
      tl.ended = true; frame();
      if (!calls.some((x) => x[0] === 'end')) say('no end after its timeline');
    }
    return { ok: !bad.length, bad };
  },
};
