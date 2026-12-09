// Directive 11, wave 2 (I3): a Zone's presentation and its AI timing follow the Zone, whatever Style wears it.
//   node tools/anime-test.mjs world-zonefx          (ZONEFX_LOG=1 prints every AI Zone press)
//
//   fx        for seven cross pairings the Zone's own look attaches to the wearer (a Zone-only aura from the owner
//             Style's fx.js, fx/zonewear.js): the aura is live and lit, the Zone's 'on' beat (reaction / impact) and its
//             sound play for the wearer, the wearer's own Style draws none of ITS Zone look, the aura goes when the Zone
//             ends, and the frames with the Zone on draw more than the same frames without it (stub canvas call count)
//   own       a Style in its own recommended Zone keeps exactly its old look path (no Zone-only aura, its own aura's Zone
//             parts) - the regression side of the fx change
//   ai        the same pairings on the ?play=1 path (B:Z brain + Styles AI): the wearer presses T within the seeded
//             window, the press is decided with the ZONE's hint (source 'zone'), and never at a moment the Zone's hint
//             calls pointless (its own want <= 0.2) before the idle floor (ai/index.js ZONE_IDLE) takes over
//   hints     zoneHint / hintLookup: a Style in its own Zone gets its own AI.zone (source 'hint', the same function);
//             a borrowed Zone gets the owner's; every selectable Zone has a hint
//   determinism  the same pairing and seed twice: identical Zone press times
import { makeSim } from './harness.js';
import { playMatch } from './ai3.test.js';
import { loadStyles } from '../styles/index.js';
import { loadHints, hintLookup, zoneHint, hintsFor } from '../ai/index.js';
import { getZone, zonesFor } from '../core/style.js';
import { createFx } from '../fx/index.js';

const PAIRS = [
  ['jackpot', 'star.animalistic'], ['star', 'jackpot.777'], ['flash', 'giant.posterizer'], ['copycat', 'thief.devour'],
  ['sniper', 'gold.vision'], ['giant', 'ace.streetDribbler'], ['phantom', 'emperor.vision'],
];
const STYLES = ['ace', 'copycat', 'emperor', 'flash', 'giant', 'gold', 'jackpot', 'lock', 'phantom', 'sniper', 'star', 'thief'];
const ownerOf = (zid) => getZone(zid)?.style || null;
const log = (o) => { if (process.env.ZONEFX_LOG) console.log(JSON.stringify(o)); };
let loaded = null;
const ready = () => (loaded ||= loadStyles((e) => { throw e; }).then(() => loadHints()));

// ---------------------------------------------------------------- a counting stub canvas (every call is a no-op)
function stub(counter) {
  const store = {};
  const P = new Proxy(function () {}, {
    get(t, k) {
      if (k in store) return store[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then' || k === Symbol.iterator) return undefined;
      if (k === 'width' || k === 'height') return 8;
      return P;
    },
    set(t, k, v) { store[k] = v; return true; },
    apply() { if (counter) counter.n++; return P; },
  });
  return P;
}
function shim() {
  const saved = { document: globalThis.document };
  globalThis.document = { createElement: () => stub(null), addEventListener() {}, removeEventListener() {}, hidden: false };
  return () => { if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document; };
}

// ---------------------------------------------------------------- the page's fx on a headless sim, every Style's fx.js
async function withFx(sim, fn) {
  const unshim = shim();
  const calls = { n: 0 }, ctx = stub(calls), lctx = stub(calls), cam = { x: 0, y: 0 };
  const rec = { auras: [], sfx: [], names: [], plays: [] };
  let fx = null;
  try {
    const anime = { hooks: sim.hooks, world: sim.world, layer: sim.layer, ctx, lctx, cam, W: 480, H: 270, ear: { x: 0, y: 0 }, engine: { PPF: 8 }, balls: sim.balls, get player() { return sim.you; } };
    fx = createFx({ getCam: () => cam, getW: () => 480, getH: () => 270, ctx, lctx, PPF: 8, getBalls: () => sim.balls, seed: 7 });
    fx.v2.setAthletes(() => sim.world.athletes);
    fx.install(anime);
    const offCues = fx.v3.cues.bind(sim.layer.bus, (p) => sim.layer.styleOf?.(p)?.id ?? null);
    // the recorder: who gets which aura, which sounds, which move names, which beats
    const t = () => sim.layer.now();
    const wrap = (obj, key, f, after = null) => { const o = obj[key]; obj[key] = (...a) => { f(...a); const r = o.apply(obj, a); return after ? after(r, ...a) : r; }; };
    // an aura's beats (its react: zoneOn, reappear, predict ...) count as plays for its athlete
    const spy = (au, p) => { if (au && typeof au.react === 'function' && !au.__spied) { const r0 = au.react; au.react = (name, ...x) => { rec.plays.push({ t: t(), who: p?.name, react: name }); return r0.call(au, name, ...x); }; au.__spied = true; } return au; };
    wrap(fx, 'aura', (p, prof) => rec.auras.push({ t: t(), who: p?.name, id: prof?.id, lib: 'classic' }), (au, p) => spy(au, p));
    wrap(fx.v2, 'aura', (p, prof) => rec.auras.push({ t: t(), who: p?.name, id: typeof prof === 'string' ? prof : prof?.id, lib: 'fx2' }), (au, p) => spy(au, p));
    wrap(fx.v2, 'impact', (prof, name, at, who) => rec.plays.push({ t: t(), who: who?.name, impact: name }));
    wrap(fx.v2, 'play', (acts, at, who) => rec.plays.push({ t: t(), who: who?.name, n: acts?.length || 0 }));
    wrap(fx, 'play', (acts, at, who) => rec.plays.push({ t: t(), who: who?.name, n: acts?.length || 0 }));
    fx.sfx = (name, x, y) => { rec.sfx.push({ t: t(), name, x, y }); };
    wrap(fx, 'moveName', (text) => rec.names.push({ t: t(), text }));
    anime.fx = fx;
    const handles = {};
    for (const id of STYLES) {
      const m = await import(`../styles/${id}/fx.js`);
      handles[id] = (m.installFx || m.installLock || m.install)(anime) || null;
    }
    const H = sim.hooks, run = (list, ...a) => { for (const f of list) f(...a); };
    const draw = () => {
      const you = sim.you;
      cam.x = Math.round(you.pos.x * 8 - 240); cam.y = Math.round(you.pos.y * 8 - 135);
      run(H.draw.ground, ctx, cam, null);
      const rigs = sim.world.athletes.filter((a) => a.J?.head);
      run(H.draw.under, ctx, rigs, cam); run(H.draw.over, ctx, rigs, cam); run(H.draw.air, ctx, cam, null); run(H.draw.screen, ctx, 480, 270);
    };
    try { return await fn({ fx, anime, handles, rec, calls, draw }); } finally { offCues(); }
  } finally { try { fx?.uninstall?.(); } catch { /* */ } unshim(); }
}

async function zoneFxPair(style, zid, seed) {
  await ready();
  const owner = ownerOf(zid);
  const sim = await makeSim({ seed, mode: 'practice', you: { style, brain: 'idle' } });
  try {
    const p = sim.you;
    const opp = sim.add({ name: 'Opp', x: p.pos.x + 6, y: p.pos.y + 2, brain: 'idle', style: owner === 'lock' ? 'flash' : 'lock' });
    const z = sim.layer.setZone(p, zid);
    return await withFx(sim, async ({ handles, rec, calls, draw }) => {
      const step = (n) => { for (let i = 0; i < n; i++) { sim.frame(1 / 60); draw(); } };
      step(30);                                                     // settle: every Style aura attached
      // the window without the Zone: the same frames, counted
      const c0 = calls.n; step(60); const callsOff = calls.n - c0;
      const a0 = rec.auras.length, s0 = rec.sfx.length, n0 = rec.names.length, pl0 = rec.plays.length;
      p.anime.meter.zone = 1;
      const act = sim.layer.activate(p, 'zone', {});
      const c1 = calls.n; step(60); const callsOn = calls.n - c1;
      const zw = handles[owner]?.zones, zr = zw?.recs?.get(p) || null;
      const ownZ = handles[style]?.zones;
      const aurasOn = rec.auras.slice(a0).filter((a) => a.who === p.name).map((a) => a.id);
      const sfxOn = rec.sfx.slice(s0).map((s) => s.name);
      const playsOn = rec.plays.slice(pl0).filter((x) => x.who === p.name).length;
      const namesOn = rec.names.slice(n0).map((x) => x.text);
      const K = zr?.au?.K ?? 0;
      // the wearer's own Style must not draw ITS Zone look for a borrowed Zone
      const ownLook = style === 'jackpot' ? (handles.jackpot.recs.get(p)?.key || '') : style === 'star' ? (handles.star.recs.get(p)?.au?.zoneId || null) : style === 'flash' ? (handles.flash.recs.get(p)?.key || '') : style === 'sniper' ? (handles.sniper.recs.get(p)?.key || '') : '';
      const zoneOn = !!p.anime.zone.active;
      sim.layer.meters.endZone(p, 'time');
      step(2);
      const dropped = !zw?.recs?.has(p);
      const ok = !!z?.ok && !!act?.ok && zoneOn && !!zr && zr.au?.alive !== false && K > 0.1 && aurasOn.length >= 1
        && sfxOn.some((n) => n.startsWith(`${owner}.`)) && playsOn >= 1 && !ownLook && !ownZ?.recs?.has(p) && dropped && callsOn > callsOff;
      return { ok, pair: `${style}+${zid}`, aura: aurasOn, K: +K.toFixed(2), sfx: [...new Set(sfxOn.filter((n) => n.startsWith(`${owner}.`)))], names: namesOn, plays: playsOn,
        drawCalls: { zoneOn: callsOn, zoneOff: callsOff }, ownLook: ownLook || null, dropped, act: act?.reason || 'ok', opp: opp.name };
    });
  } finally { sim.dispose?.(); }
}

async function ownZonePair(style, seed) {
  await ready();
  const sim = await makeSim({ seed, mode: 'practice', you: { style, brain: 'idle' } });
  try {
    const p = sim.you, zid = p.anime.zoneId;
    sim.add({ name: 'Opp', x: p.pos.x + 6, y: p.pos.y + 2, brain: 'idle', style: 'lock' });
    return await withFx(sim, async ({ handles, rec, draw }) => {
      const step = (n) => { for (let i = 0; i < n; i++) { sim.frame(1 / 60); draw(); } };
      step(20);
      const s0 = rec.sfx.length;
      p.anime.meter.zone = 1;
      const act = sim.layer.activate(p, 'zone', {});
      step(30);
      const zw = handles[style]?.zones, r = handles[style]?.recs?.get(p);
      const look = r ? (r.key ?? r.zone ?? r.au?.zoneId ?? r.A?.zoneId ?? null) : null;
      const sfx = [...new Set(rec.sfx.slice(s0).map((s) => s.name).filter((n) => n.startsWith(`${style}.`)))];
      const ok = !!act?.ok && !!zw && !zw.recs.has(p) && (handles[style]?.recs ? !!r : true) && sfx.length > 0;
      return { ok, style, zone: zid, look, sfx };
    });
  } finally { sim.dispose?.(); }
}

// ---------------------------------------------------------------- the AI: the ?play=1 path, 1v1, a borrowed Zone
async function zoneAIPair(style, zid, { seed = 1, secs = 40, other = 'lock' } = {}) {
  const sim = await playMatch('1v1', { seed, home: [style], away: [other === style ? 'flash' : other] });
  try {
    const p = sim.you, sAI = sim.stylesAI;
    const z = sim.layer.setZone(p, zid);
    p.anime.meter.zone = 1;
    const presses = [];
    const off = sAI.onDecision((q, d) => {
      if (q !== p || d.slot !== 'zone') return;
      const B = sAI.brainOf(p), v = sAI.view(p), h = hintLookup(B?.styleId, 'zone', zid);
      let own = null; try { own = +(+h.want(v)).toFixed(3); } catch { own = null; }
      const H = hintsFor(B?.styleId)?.AI?.zone;
      let styleWant = null; try { styleWant = H && H !== h ? +(+H.want(v)).toFixed(3) : null; } catch { styleWant = null; }
      presses.push({ t: +d.t.toFixed(3), source: d.source, want: +(+d.want).toFixed(3), zoneWant: own, styleWant, readyFor: +((B?.readyFor?.zone ?? 0)).toFixed(2), ball: !!p.ball, why: String(d.why || '').slice(0, 60) });
    });
    const offOff = sim.layer.bus.on('zone:off', (e) => { if (e.who === p) p.anime.meter.zone = 1; });
    sim.run(secs, null, { stopAtOver: false });
    off(); offOff();
    // nonsense: the Zone's own hint calls the moment pointless and the idle floor (3 s ready) hasn't taken over
    const nonsense = presses.filter((x) => x.zoneWant != null && x.zoneWant <= 0.2 && x.readyFor < 3);
    const errors = [...(sAI.errors || []), ...(sim.layer.errors || [])].map((e) => String(e.where)).slice(0, 4);
    log({ pair: `${style}+${zid}`, seed, presses });
    return { pair: `${style}+${zid}`, z: !!z?.ok, presses, nonsense, errors };
  } finally { sim.dispose(); }
}

export const tests = {
  async fx() {
    const out = [];
    let k = 0;
    for (const [s, z] of PAIRS) out.push(await zoneFxPair(s, z, 40 + k++));
    const bad = out.filter((o) => !o.ok);
    return { ok: bad.length === 0, pairs: out.length, bad, results: out.map((o) => ({ pair: o.pair, aura: o.aura, K: o.K, sfx: o.sfx, names: o.names, plays: o.plays, drawCalls: o.drawCalls })) };
  },

  async own() {
    const out = [];
    for (const s of ['jackpot', 'star', 'flash', 'giant', 'gold', 'emperor', 'phantom', 'thief', 'sniper', 'ace', 'lock']) out.push(await ownZonePair(s, 60));
    const bad = out.filter((o) => !o.ok);
    return { ok: bad.length === 0, styles: out.length, bad, results: out };
  },

  async hints() {
    await ready();
    const own = [], borrowed = [], missing = [];
    for (const s of STYLES) {
      for (const z of zonesFor(s)) {
        const h = hintLookup(s, 'zone', z.id), zh = zoneHint(z.id);
        if (!zh) { missing.push(z.id); continue; }
        if (z.style === s) { if (!(h.source === 'hint' && h.want === hintsFor(s)?.AI?.zone?.want)) own.push(`${s}:${z.id}:${h.source}`); }
        else if (!(h.source === 'zone' && h.want === zh.hint.want && zh.style === z.style)) borrowed.push(`${s}:${z.id}:${h.source}`);
      }
    }
    const total = STYLES.reduce((n, s) => n + zonesFor(s).length, 0);
    return { ok: own.length === 0 && borrowed.length === 0 && missing.length === 0 && total > 100, pairs: total, own, borrowed, missing };
  },

  async ai() {
    await ready();
    const out = [];
    let k = 0;
    for (const [s, z] of PAIRS) out.push(await zoneAIPair(s, z, { seed: 11 + k++, secs: 40 }));
    const bad = out.filter((o) => !o.z || !o.presses.length || o.presses.some((x) => x.source !== 'zone') || o.nonsense.length || o.errors.length);
    return {
      ok: bad.length === 0, pairs: out.length, presses: out.reduce((n, o) => n + o.presses.length, 0),
      bad: bad.map((o) => ({ pair: o.pair, presses: o.presses.slice(0, 4), nonsense: o.nonsense, errors: o.errors })),
      results: out.map((o) => ({ pair: o.pair, n: o.presses.length, first: o.presses[0] || null, zoneWant: o.presses.map((x) => x.zoneWant), styleWant: o.presses.map((x) => x.styleWant) })),
    };
  },

  async determinism() {
    await ready();
    const a = await zoneAIPair('flash', 'giant.posterizer', { seed: 5, secs: 40 });
    const b = await zoneAIPair('flash', 'giant.posterizer', { seed: 5, secs: 40 });
    const ta = a.presses.map((x) => x.t).join(','), tb = b.presses.map((x) => x.t).join(',');
    return { ok: a.presses.length > 0 && ta === tb, a: ta, b: tb };
  },
};
