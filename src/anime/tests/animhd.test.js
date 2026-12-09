// The HD cinematic layer (Agent 12; docs/anime/anim.md s.12):  node tools/anime-test.mjs animhd
// What it must show:
//   - every super's timeline keeps the LOGIC events (commit, resolve, score, ask, ball, path, place, hold) and the total
//     duration it had before the HD layer (the fingerprints below were taken from the code before the change);
//   - the HD renderer is a no-op in Node: no overlay, no DOM touch, hdActive() false, the pixel shots still drawn;
//   - every super's HD scene draws its key frames into a stub canvas without throwing (the eight Styles of
//     volumes I-II, every variant: reduced motion, reduced flash, low quality; volume III's four - ACE, STAR, GOLD,
//     THIEF - are drawn by anim3.test.js scenes3);
//   - the HD toolkit is deterministic (same seed, same draw calls).
import * as TPL from '../anim/templates.js';
import { EMPEROR_SEGMENTS, COPY_CHAIN_SEGMENTS } from '../anim/templates.js';

const LOGIC = new Set(['commit', 'resolve', 'score', 'ask', 'ball', 'path', 'place', 'hold']);
const r4 = (v) => (Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : v);

// ---------------------------------------------------------------- fake bodies and a hoop
export function body(name, x, y, look = {}) {
  return { name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: Math.PI, bodyFacing: Math.PI, feet: [], d: { H: 6.5 }, z: 0,
    look: { skin: '#d39a72', hair: '#1d1714', hairStyle: 'spiky', eyes: '#2a3f8f', jersey: '#3a3c46', trim: '#ffffff', ...look } };
}
export const HOOP = { x: 5.25, y: 25, dir: 1 };
const fakeAnime = () => ({ anim: { templates: TPL }, fx: null, layer: { engine: { opponentsOf: () => [] } } });

// every super's def, built the way its Style builds it (presentation callbacks empty)
export async function superDefs() {
  const me = body('ME', 30, 25), d = [body('D0', 22, 21), body('D1', 17, 29), body('D2', 12, 22)], mate = body('MATE', 26, 33);
  const A = fakeAnime(), out = {};
  const S = async (id) => import(`../styles/${id}/cine.js`);
  for (const id of ['jackpot', 'sniper', 'lock', 'flash', 'giant']) {
    const m = await S(id);
    out[`${id}.awaken`] = m.buildCine(A, me);
  }
  for (const id of ['emperor', 'copycat', 'phantom']) {
    const m = await S(id);
    out[`${id}.awaken`] = m.buildAwakening(A, me);
  }
  const emp = { id: 'emperor', title: 'EMPEROR.', caption: null, col: '#dc153a', dark: '#140006', light: '#fff1f2', eye: '#ff3151' };
  for (const n of [1, 2, 3]) out[`emperor.ult${n}`] = TPL.multiDefenderUltimate({ by: me, defenders: d.slice(0, n), hoop: HOOP, segments: EMPEROR_SEGMENTS, finish: { kind: 'scoop' }, style: emp, sim: {} });
  const cc = { id: 'copycat', title: 'COPY CHAIN', col: '#ffd34e', dark: '#2a1c08', eye: '#fffbea', light: '#fff1a1' };
  for (const n of [1, 3]) out[`copycat.chain${n}`] = TPL.multiDefenderUltimate({ by: me, defenders: d.slice(0, n), hoop: HOOP, segments: COPY_CHAIN_SEGMENTS, finish: { kind: 'dunk360', d: 6 }, pace: 1, style: cc, sim: {} });
  const ph = { id: 'phantom', title: 'PHANTOM OOP', caption: 'YOU NEVER SAW ME.', col: '#54d8f1', dark: '#0c1a2a', eye: '#e6faff', light: '#a7e8ff' };
  out['phantom.oop'] = TPL.oop({ passer: me, receiver: mate, hoop: HOOP, style: ph, openHold: 0.4 });
  out['phantom.oopSolo'] = TPL.oop({ passer: me, receiver: null, hoop: HOOP, solo: 'self', style: ph, openHold: 0.4 });
  out['giant.contact'] = TPL.contactDunk({ by: me, victim: d[0], hoop: HOOP, style: { id: 'giant', title: 'CONTACT DUNK', col: '#ff2a6a', dark: '#1a0410' } });
  out['reaction'] = TPL.reaction({ a: me, b: mate, styles: [{ id: 'star', col: '#ff3048' }, ph], hoop: HOOP, title: 'REACTION' });
  out['awakening.default'] = TPL.awakening({ id: 'x', title: 'X', col: '#ff0000' }, null, { who: me });
  return { defs: out, me, d, mate };
}

// what must never change: the logic events (in order), their times and the total duration
export function fingerprint(def) {
  if (!def) return null;
  if (def.events) {
    const ev = def.events.filter((e) => LOGIC.has(e.type)).map((e) => {
      const o = { t: e.type, at: r4(e.at || 0) };
      if (e.dur != null) o.dur = r4(e.dur);
      if (e.fn) o.fn = e.fn;
      if (e.who != null) o.who = typeof e.who === 'string' ? e.who : Array.isArray(e.who) ? e.who.join('+') : e.who?.name || '?';
      if (e.from) o.from = typeof e.from === 'string' ? e.from : '?';
      if (e.to) o.to = typeof e.to === 'string' ? e.to : JSON.stringify(e.to, (k, v) => (typeof v === 'number' ? r4(v) : v && v.pos ? v.name : v));
      if (e.via) o.via = e.via.length;
      if (e.ease) o.ease = e.ease;
      if (e.kind) o.kind = e.kind;
      if (e.args) o.args = Object.keys(e.args).sort().join(',');
      return o;
    });
    return { name: def.name, dur: r4(def.dur), ball: !!def.ball, lead: def.lead, cast: Object.keys(def.cast || {}).sort().join(','), minSep: def.minSep ?? null, ev };
  }
  return { name: def.name, dur: r4(def.dur), freeze: def.freeze ?? 0, skippable: def.skippable !== false, minSkip: def.minSkip ?? null };
}

// ---------------------------------------------------------------- a stub 2D canvas (counts the draw calls)
export function stubCanvas(w = 480, h = 270, log = null) {
  const cv = { width: w, height: h, style: {} };
  const props = { globalAlpha: 1, lineWidth: 1, font: '10px sans-serif', canvas: cv, filter: 'none', globalCompositeOperation: 'source-over', imageSmoothingEnabled: true };
  const special = {
    measureText: (s) => ({ width: String(s).length * 6 }),
    getImageData: (x, y, ww, hh) => ({ data: new Uint8ClampedArray(Math.max(4, Math.min(4096, ww * hh * 4))) }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createPattern: () => ({}),
  };
  const ctx = new Proxy(props, {
    get(o, k) {
      if (k in special) { return (...a) => { if (log) log.push(String(k)); return special[k](...a); }; }
      if (k in o) return o[k];
      return (...a) => { if (log) log.push(`${String(k)}:${a.length}`); };
    },
    set(o, k, v) { o[k] = v; return true; },
  });
  cv.getContext = () => ctx;
  return cv;
}

// the baseline fingerprints, taken from the code before the HD layer (2026-12-05)
const BASELINE = {
  "jackpot.awaken": {"name": "jackpot.allIn", "dur": 3.6, "freeze": 0, "skippable": true, "minSkip": 0.2},
  "sniper.awaken": {"name": "sniper.starAlignment", "dur": 3.9, "freeze": 0, "skippable": true, "minSkip": null},
  "lock.awaken": {"name": "lock.onlyDefender", "dur": 4, "freeze": 0, "skippable": true, "minSkip": null},
  "flash.awaken": {"name": "flash.iAmSpeed", "dur": 3.6, "freeze": 0, "skippable": true, "minSkip": null},
  "giant.awaken": {"name": "giant.nothingAgainstMe", "dur": 3.8, "freeze": 0, "skippable": true, "minSkip": null},
  "emperor.awaken": {"name": "emperor.awakening", "dur": 3.2, "ball": false, "lead": "self", "cast": "self", "minSep": null, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 2.35}, {"t": "resolve", "at": 2.35}]},
  "copycat.awaken": {"name": "copycat.awakening", "dur": 3.2, "ball": false, "lead": "self", "cast": "self", "minSep": null, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 2.35}, {"t": "resolve", "at": 2.35}]},
  "phantom.awaken": {"name": "phantom.awakening", "dur": 3.4281, "ball": false, "lead": "self", "cast": "self", "minSep": null, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 2.5781}, {"t": "resolve", "at": 2.5781}]},
  "emperor.ult1": {"name": "emperor.ultimate", "dur": 3.1, "ball": true, "lead": "self", "cast": "d0,self", "minSep": 2.4, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.6}, {"t": "path", "at": 0.6, "dur": 0.25, "who": "d0", "to": "{\"x\":20.1136,\"y\":25}", "ease": "out"}, {"t": "path", "at": 0.84, "dur": 0.48, "who": "self", "to": "{\"x\":16.7136,\"y\":23.8}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 1.04, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 1.4, "dur": 0.35, "who": "self", "to": "{\"x\":8.25,\"y\":25}", "ease": "out"}, {"t": "resolve", "at": 1.95}, {"t": "score", "at": 2.25}]},
  "emperor.ult2": {"name": "emperor.ultimate", "dur": 3.85, "ball": true, "lead": "self", "cast": "d0,d1,self", "minSep": 2.4, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.6}, {"t": "path", "at": 0.6, "dur": 0.25, "who": "d0", "to": "{\"x\":23.2031,\"y\":25}", "ease": "out"}, {"t": "path", "at": 0.84, "dur": 0.48, "who": "self", "to": "{\"x\":19.8031,\"y\":23.8}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 1.04, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 1.4, "dur": 0.25, "who": "d1", "to": "{\"x\":16.4063,\"y\":25}", "ease": "out"}, {"t": "path", "at": 1.625, "dur": 0.45, "who": "self", "to": "{\"x\":13.0063,\"y\":26.2}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 1.8125, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 2.15, "dur": 0.35, "who": "self", "to": "{\"x\":8.25,\"y\":25}", "ease": "out"}, {"t": "resolve", "at": 2.7}, {"t": "score", "at": 3}]},
  "emperor.ult3": {"name": "emperor.ultimate", "dur": 4.65, "ball": true, "lead": "self", "cast": "d0,d1,d2,self", "minSep": 2.4, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.6}, {"t": "path", "at": 0.6, "dur": 0.25, "who": "d0", "to": "{\"x\":24.8214,\"y\":25}", "ease": "out"}, {"t": "path", "at": 0.84, "dur": 0.48, "who": "self", "to": "{\"x\":21.4214,\"y\":23.8}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 1.04, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 1.4, "dur": 0.25, "who": "d1", "to": "{\"x\":19.6429,\"y\":25}", "ease": "out"}, {"t": "path", "at": 1.625, "dur": 0.45, "who": "self", "to": "{\"x\":16.2429,\"y\":26.2}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 1.8125, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 2.15, "dur": 0.25, "who": "d2", "to": "{\"x\":14.4643,\"y\":25}", "ease": "out"}, {"t": "path", "at": 2.39, "dur": 0.48, "who": "self", "to": "{\"x\":11.0643,\"y\":23.8}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 2.59, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 2.95, "dur": 0.35, "who": "self", "to": "{\"x\":8.25,\"y\":25}", "ease": "out"}, {"t": "resolve", "at": 3.5}, {"t": "score", "at": 3.8}]},
  "copycat.chain1": {"name": "copycat.ultimate", "dur": 3.8, "ball": true, "lead": "self", "cast": "d0,self", "minSep": 2.4, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.6}, {"t": "path", "at": 0.6, "dur": 0.25, "who": "d0", "to": "{\"x\":24.1406,\"y\":25}", "ease": "out"}, {"t": "path", "at": 0.87, "dur": 0.54, "who": "self", "to": "{\"x\":20.7406,\"y\":23.8}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 1.095, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 1.5, "dur": 0.3, "who": "self", "to": "{\"x\":18.2813,\"y\":25}", "ease": "out"}, {"t": "path", "at": 2.1, "dur": 0.35, "who": "self", "to": "{\"x\":11.25,\"y\":25}", "ease": "out"}, {"t": "resolve", "at": 2.65}, {"t": "score", "at": 2.95}]},
  "copycat.chain3": {"name": "copycat.ultimate", "dur": 4.8, "ball": true, "lead": "self", "cast": "d0,d1,d2,self", "minSep": 2.4, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.6}, {"t": "path", "at": 0.6, "dur": 0.25, "who": "d0", "to": "{\"x\":26.3942,\"y\":25}", "ease": "out"}, {"t": "path", "at": 0.87, "dur": 0.54, "who": "self", "to": "{\"x\":22.9942,\"y\":23.8}", "via": 1, "ease": "smooth"}, {"t": "ask", "at": 1.095, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 1.5, "dur": 0.175, "who": "d1", "to": "{\"x\":22.7885,\"y\":25}", "ease": "out"}, {"t": "path", "at": 1.65, "dur": 0.3, "who": "self", "to": "{\"x\":19.3885,\"y\":26.2}", "via": 1, "ease": "in"}, {"t": "ask", "at": 1.775, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 2, "dur": 0.175, "who": "d2", "to": "{\"x\":19.1827,\"y\":25}", "ease": "out"}, {"t": "path", "at": 2.15, "dur": 0.3, "who": "self", "to": "{\"x\":15.7827,\"y\":23.8}", "via": 1, "ease": "in"}, {"t": "ask", "at": 2.275, "fn": "beat", "args": "defender,i,segment"}, {"t": "path", "at": 2.5, "dur": 0.3, "who": "self", "to": "{\"x\":15.5769,\"y\":25}", "ease": "out"}, {"t": "path", "at": 3.1, "dur": 0.35, "who": "self", "to": "{\"x\":11.25,\"y\":25}", "ease": "out"}, {"t": "resolve", "at": 3.65}, {"t": "score", "at": 3.95}]},
  "phantom.oop": {"name": "phantom.oop", "dur": 2.6, "ball": true, "lead": "passer", "cast": "passer,receiver", "minSep": null, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.4}, {"t": "ball", "at": 0.7, "from": "passer", "to": "receiver", "kind": "oop"}, {"t": "path", "at": 0.5, "dur": 0.85, "who": "receiver", "to": "{\"x\":7.65,\"y\":26}"}, {"t": "resolve", "at": 1.5}, {"t": "score", "at": 1.95}]},
  "phantom.oopSolo": {"name": "phantom.oop", "dur": 2.6, "ball": true, "lead": "passer", "cast": "passer", "minSep": null, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.4}, {"t": "ball", "at": 0.7, "from": "passer", "to": "passer", "kind": "selfLob"}, {"t": "path", "at": 0.85, "dur": 0.85, "who": "passer", "to": "{\"x\":7.65,\"y\":25}"}, {"t": "resolve", "at": 1.5}, {"t": "score", "at": 1.95}]},
  "giant.contact": {"name": "giant.contactDunk", "dur": 2.35, "ball": true, "lead": "self", "cast": "self,victim", "minSep": 2, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 0.3}, {"t": "ask", "at": 0.3, "fn": "pull", "args": "victim"}, {"t": "path", "at": 0.3, "dur": 0.3, "who": "victim", "to": "{\"of\":\"self\",\"f\":2.6,\"toward\":{\"x\":5.25,\"y\":25}}", "ease": "in"}, {"t": "path", "at": 0.6, "dur": 0.45, "who": "self", "to": "{\"hoop\":{\"x\":5.25,\"y\":25,\"dir\":1},\"d\":2.6}"}, {"t": "path", "at": 0.6, "dur": 0.45, "who": "victim", "to": "{\"hoop\":{\"x\":5.25,\"y\":25,\"dir\":1},\"d\":1.2,\"side\":-1.8}"}, {"t": "resolve", "at": 1.5}, {"t": "score", "at": 1.6}, {"t": "ask", "at": 1.6, "fn": "knock", "args": "victim"}]},
  "reaction": {"name": "starxphantom.reaction", "dur": 3.8, "ball": true, "lead": "a", "cast": "a,b", "minSep": null, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 1}, {"t": "ball", "at": 1.35, "from": "a", "to": "b", "kind": "reaction"}, {"t": "path", "at": 1.2, "dur": 1.3, "who": "b", "to": "{\"x\":7.85,\"y\":25.8}", "ease": "in"}, {"t": "resolve", "at": 2.65}, {"t": "score", "at": 3.15}]},
  "awakening.default": {"name": "x.awakening", "dur": 3.2, "ball": false, "lead": "self", "cast": "self", "minSep": null, "ev": [{"t": "commit", "at": 0}, {"t": "hold", "at": 0, "dur": 2.35}, {"t": "resolve", "at": 2.35}]},
};

const SCENE_TIMES = 0.05;
async function sceneRun(variant = {}, log = null) {
  const H = await import('../anim/hd/index.js');
  const core = await import('../anim/hd/core.js');
  core.setCanvasFactory((w, h) => stubCanvas(w, h));
  const { defs, me } = await superDefs();
  const cv = stubCanvas(480, 270, log), g = cv.getContext('2d');
  const O = { W: 480, H: 270, s: 1, game: stubCanvas(480, 270), cv, g };
  const st = { reducedMotion: !!variant.rm, reducedFlash: !!variant.rf, quality: variant.q || 'high', shake: true };
  const runs = [
    ['jackpot.allIn', defs['jackpot.awaken']], ['sniper.starAlignment', defs['sniper.awaken']], ['lock.onlyDefender', defs['lock.awaken']],
    ['flash.iAmSpeed', defs['flash.awaken']], ['giant.nothingAgainstMe', defs['giant.awaken']], ['emperor.awakening', defs['emperor.awaken']],
    ['copycat.awakening', defs['copycat.awaken']], ['phantom.awakening', defs['phantom.awaken']],
    ['jackpot.slot', { dur: 2.9, shots: [{ type: 'title', at: 1.95, dur: 0.9, text: 'JACKPOT!!' }] }],
    ['jackpot.slot', { dur: 2.9, shots: [{ type: 'title', at: 2.1, dur: 0.75, text: 'BUST' }] }],
  ];
  const frames = {};
  for (const [name, def] of runs) {
    const sc = H.sceneFor(name);
    if (!sc) throw new Error(`no scene ${name}`);
    const shots = def.shots || def.events || [];
    let n = 0;
    for (let t = 0; t <= def.dur + 1e-6; t += SCENE_TIMES) {
      for (const hold of [true, false]) {
        const R = H.makeR(g, O, { v: def, name, t, dur: def.dur, shots, who: me, cast: { self: me }, hold, kind: def.shots ? 'cine' : 'tl' }, st);
        g.save(); sc.draw(R); g.restore(); n++;
      }
    }
    frames[name] = (frames[name] || 0) + n;
  }
  core.setCanvasFactory(null);
  return frames;
}

export const tests = {
  // every super keeps its logic events and its duration (the presentation was redrawn, the timing never changed)
  async logicUnchanged() {
    const { defs } = await superDefs();
    const bad = [];
    for (const [k, def] of Object.entries(defs)) {
      const a = JSON.stringify(fingerprint(def)), b = JSON.stringify(BASELINE[k]);
      if (a !== b) bad.push({ k, now: a.slice(0, 300), was: (b || '').slice(0, 300) });
    }
    return { ok: !bad.length && Object.keys(BASELINE).length === Object.keys(defs).length, n: Object.keys(defs).length, bad };
  },
  // headless: no overlay, no DOM touch; the pixel renderer keeps every shot
  async noopInNode() {
    const H = await import('../anim/hd/index.js');
    const before = typeof document;
    const active = H.hdActive();
    H.renderFrame(null, { list: [] });
    H.renderFrame({ ctx: null }, { list: [{ present: true, name: 'jackpot.allIn', view: {}, pres: [], T: 1, dur: 3 }] });
    const skip = H.hdSkip({ def: { name: 'jackpot.allIn' } }, { type: 'panel' });
    return { ok: !active && !skip && H.overlayOf() === null && typeof document === before, active, skip };
  },
  // every scene draws every 0.05 s of its cinematic (held and not) without throwing, in every variant
  async scenesDraw() {
    const out = {};
    for (const v of [{}, { rm: true }, { rf: true }, { q: 'low' }]) {
      const f = await sceneRun(v);
      out[JSON.stringify(v)] = Object.values(f).reduce((a, b) => a + b, 0);
    }
    const H = await import('../anim/hd/index.js');
    return { ok: Object.values(out).every((n) => n > 500) && H.sceneNames().length >= 9, frames: out, scenes: H.sceneNames().length };
  },
  // the same frames draw the same calls (seeded variation only)
  async deterministic() {
    const a = [], b = [];
    // (one pass first: the first pass fills lazy caches and draws differently; this test used to lean on the tests
    // before it in this file for that, and failed when run alone)
    await sceneRun({}, []);
    await sceneRun({}, a); await sceneRun({}, b);
    return { ok: a.length > 10000 && a.length === b.length && a.every((x, i) => x === b[i]), calls: a.length };
  },
  // the stage's figure: every pose and view draws, and the dribble's ball goes hand -> floor -> hand
  async stageFigure() {
    const S = await import('../anim/hd/stage.js');
    const g = stubCanvas().getContext('2d');
    for (const n of Object.keys(S.POSES)) for (const view of ['front', 'back']) S.fig(g, body('X', 0, 0).look, S.pose(n, { view }), { sil: n === 'loom' ? '#000000' : null });
    const ys = []; for (let t = 0; t < 1; t += 0.05) ys.push(S.dribble(t, { rate: 2 }).ball.y);
    return { ok: Math.max(...ys) > -10 && Math.min(...ys) < -30, low: Math.max(...ys), high: Math.min(...ys) };
  },
  // the anime athlete (hero.js): every pose in every view and mood draws, joints stay finite; the close-up eye with
  // every sigil and eye mode, the big hand in every grip, blended poses
  async heroFigure() {
    const HR = await import('../anim/hd/hero.js');
    const g = stubCanvas().getContext('2d');
    const looks = [body('X', 0, 0).look, { hairStyle: 'spiky', number: 7 }, { hairStyle: 'afro', skin: '#6a4028' }, { hairStyle: 'long' }, { hairStyle: 'ponytail' }, { hairStyle: 'bun' }, { hairStyle: 'cap' }, { hairStyle: 'buzz' }];
    let n = 0, bad = 0;
    const views = ['front', '3q', 'side', 'back', 'back3q'], moods = Object.keys(HR.EXPR);
    for (const name of Object.keys(HR.HPOSES)) for (const view of views) {
      const look = looks[n % looks.length], mood = moods[n % moods.length];
      const j = HR.hero(g, look, HR.heroPose(name, { view, expr: { mood } }), { t: n * 0.1, rim: n % 2 ? '#ffd040' : null, sil: n % 5 === 0 ? '#000000' : null, eyeMode: n % 3 ? undefined : 'glow', glow: '#ff3050' });
      for (const p of [j?.arm?.L?.wr, j?.arm?.R?.wr, j?.leg?.L?.an, j?.head]) if (p && ![].concat(p.x ?? p[0], p.y ?? p[1]).every(Number.isFinite)) bad++;
      n++;
    }
    HR.hero(g, looks[1], HR.blend(HR.heroPose('stomp'), HR.heroPose('land'), 0.5), { t: 1 });
    for (const sigil of ['star', 'ring', 'crown', 'slit', 'mirror', 'cross', 'bolt']) for (const mode of ['normal', 'narrow', 'wide', 'closed']) { HR.eyeCloseUp(g, looks[0], { x: 240, y: 135, w: 400, sigil, mode, t: 1, glint: true }); n++; }
    for (const kind of ['spread', 'fist', 'grip', 'point', 'open']) { HR.bigHand(g, looks[0], { x: 240, y: 135, s: 10, kind, ball: kind === 'spread' ? 5 : 0, squash: 0.5 }); n++; }
    HR.heroBall(g, 10, 10, 6, 1, {});
    return { ok: bad === 0 && n > 100, drawn: n, bad };
  },
  // the pixel pass (core.pixelize): alpha becomes on/off, the registered colours stay exact, every soft (anti-aliased
  // or gradient) pixel snaps to the frame's small palette, and a lone snapped pixel joins its neighbours
  async pixelPass() {
    const core = await import('../anim/hd/core.js');
    const W = 64, H = 48, data = new Uint8ClampedArray(W * H * 4);
    const put = (x, y, r, gg, b, a = 255) => { const i = (y * W + x) * 4; data[i] = r; data[i + 1] = gg; data[i + 2] = b; data[i + 3] = a; };
    for (let y = 4; y < 40; y++) for (let x = 4; x < 30; x++) put(x, y, 0xdc, 0x15, 0x3a);       // a kept colour
    for (let y = 4; y < 40; y++) for (let x = 34; x < 60; x++) put(x, y, 20, 11, 25);             // a flat area (unregistered)
    for (let x = 0; x < W; x++) put(x, 44, x * 4, 255 - x * 4, 128, x % 3 ? 255 : 90);             // a gradient row, some soft alpha
    for (let y = 4; y < 40; y++) put(30, y, 0xdc, 0x15, 0x3a, 100);                                // an anti-aliased edge (alpha < 128)
    for (let y = 4; y < 40; y++) put(31, y, 0x9a, 0x40, 0x50, 200);                                // a soft edge (alpha >= 128)
    put(10, 10, 0xd0, 0x20, 0x40);                                                                 // a near shade inside the red: an orphan
    let out = null;
    const g = { getImageData: () => ({ data }), putImageData: (img) => { out = img.data; } };
    core.FRAME_PAL.clear(); core.keep('#dc153a', '#ffffff');
    core.pixelize(g, W, H);
    const cols = new Set();
    let soft = 0;
    for (let i = 0; i < W * H; i++) { const a = out[i * 4 + 3]; if (a !== 0 && a !== 255) soft++; if (a) cols.add((out[i * 4] << 16) | (out[i * 4 + 1] << 8) | out[i * 4 + 2]); }
    const at = (x, y) => (out[(y * W + x) * 4] << 16) | (out[(y * W + x) * 4 + 1] << 8) | out[(y * W + x) * 4 + 2];
    const red = 0xdc153a, keptExact = at(5, 5) === red, orphan = at(10, 10) === red, aaGone = out[(4 * W + 30) * 4 + 3] === 0, flat = at(40, 20) === ((20 << 16) | (11 << 8) | 25);
    const rowCols = new Set(); for (let x = 0; x < W; x++) if (out[(44 * W + x) * 4 + 3]) rowCols.add(at(x, 44));
    core.FRAME_PAL.clear();
    return { ok: soft === 0 && keptExact && orphan && aaGone && flat && cols.size <= 2 + 56 && rowCols.size <= 3, soft, colours: cols.size, gradientRow: rowCols.size, keptExact, orphan, aaGone, flat };
  },
  // the buffer is the game canvas's size (1 buffer px = 1 game px) and it reaches the overlay nearest-neighbour at a
  // whole-number scale (4x at 1920x1080), smoothing off at the moment of the draw
  async upscaleNearest() {
    const core = await import('../anim/hd/core.js');
    const R = await import('../anim/hd/render.js');
    core.setCanvasFactory((w, h) => stubCanvas(w, h));
    const pb = R.pixelBuffer({ game: stubCanvas(480, 270), dpr: 1 });
    core.setCanvasFactory(null);
    const sizes = [[1920, 1080, 1], [1440, 810, 1], [1440, 810, 1.25], [960, 540, 2], [480, 270, 1]].map(([w, h, d]) => core.overlaySize(w, h, d, 480, 270));
    const calls = [];
    const og = { imageSmoothingEnabled: true, setTransform() {}, clearRect() {}, drawImage(...a) { calls.push({ smooth: this.imageSmoothingEnabled, a }); } };
    const k = R.upscale({ g: og, W: 1920, H: 1080 }, pb.c, 480, 270);
    const c = calls[0], [, , , , , , , dw, dh] = c?.a || [];
    const whole = sizes.every((s) => Number.isInteger(s.k) && s.W === 480 * s.k && s.H === 270 * s.k);
    return { ok: pb.O.W === 480 && pb.O.H === 270 && k === 4 && c && c.smooth === false && dw === 1920 && dh === 1080 && whole, buffer: [pb.O.W, pb.O.H], k, smoothing: c?.smooth, dest: [dw, dh], sizes: sizes.map((s) => `${s.W}x${s.H}@${s.k}`) };
  },
};
