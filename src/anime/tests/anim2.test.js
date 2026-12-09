// Volume II cinematics (Agent 09, directive 08 s.4.6-4.7; docs/anime/anim.md s.11):
//   node tools/anime-test.mjs anim2
// What it must show:
//   - timelines advance deterministically on sim time (the same calls at the same sim times, the same bodies);
//   - cancel (an interruption, a participant leaving, the match changing) restores every participant: poses off, on
//     a safe in-court spot apart from the others, handed back to the sim, the reservation released;
//   - nothing scores from a timeline: no callback, no points, the ball never changes hands; score fires once at most;
//   - reduced quality / reduced motion / a skip / headless give the same commit / resolve / score calls at the same
//     sim times (only the frozen cutscene's real length changes);
//   - the templates handle fewer players (shorter, never padded) and refuse what they can't cast;
//   - the presentation kit draws every shot type on a (fake) page without an error, and a hold freezes the sim.
import { makeSim } from './harness.js';
import { createDirector, directorFor, safeSpots, BOUNDS, localReservations } from '../anim/timeline.js';
import * as TPL from '../anim/templates.js';
import { posing, clearAll, tickPoses, beginRenderFrame, rigFor } from '../anim/pose.js';
import { POSES2 } from '../anim/poses2.js';
import { attachAnim } from '../anim/index.js';

const NO_STOP = { stopAtOver: false };
const inCourt = (p, m = 1.0) => p.pos.x >= BOUNDS.x0 + m - 1e-6 && p.pos.x <= BOUNDS.x1 - m + 1e-6 && p.pos.y >= BOUNDS.y0 + m - 1e-6 && p.pos.y <= BOUNDS.y1 - m + 1e-6;
const minGap = (list) => { let g = Infinity; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) g = Math.min(g, Math.hypot(list[i].pos.x - list[j].pos.x, list[i].pos.y - list[j].pos.y)); return g; };
const callsOf = (tl) => tl.calls.map((c) => `${c.type}${c.fn ? ':' + c.fn : ''}@${c.simT.toFixed(4)}`);

// a practice court: you with the ball near the hoop you attack, n idle defenders in front of you
async function court(n = 3, seed = 5) {
  const sim = await makeSim({ mode: 'practice', seed });
  const hoop = sim.hoops[0], you = sim.you;
  const sx = hoop.x + hoop.dir * 30, sy = hoop.y;
  sim.layer.engine.blink(you, sx, sy, { face: hoop.dir > 0 ? Math.PI : 0, stop: true });
  const defs = [];
  for (let i = 0; i < n; i++) defs.push(sim.add({ name: `D${i}`, x: sx - hoop.dir * (6 + i * 5), y: sy + (i % 2 ? 4 : -4), brain: 'idle', hoop }));
  sim.run(0.3, null, NO_STOP);
  const D = directorFor(sim.hooks, { world: sim.world, engine: sim.layer.engine, getMatch: () => sim.match });
  return { sim, hoop, you, defs, D };
}
// a sim callback recorder
function recorder(extra = {}) {
  const log = [];
  const f = (name) => (info, args) => { log.push({ name, simT: +info.simT?.toFixed?.(4) }); return extra[name]?.(info, args); };
  const sim = { commit: f('commit'), resolve: (i) => { log.push({ name: 'resolve', simT: +i.simT.toFixed(4) }); return { made: true }; }, score: f('score'), ball: f('ball'), beat: f('beat'), pull: f('pull'), knock: f('knock'), cancel: f('cancel'), restore: (p) => log.push({ name: 'restore', who: p.name }) };
  return { sim, log };
}
// fake bodies for the director alone (no world: the plain mover)
const body = (name, x, y) => ({ name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: 0, feet: [], d: { H: 6.5 } });

export const tests = {
  // the Emperor ultimate twice from the same seed: the same calls, the same sim times, the same bodies every frame
  deterministic: async () => {
    const runOnce = async () => {
      const { sim, hoop, you, defs, D } = await court(3, 5);
      try {
        const R = recorder();
        const tl = D.play(TPL.multiDefenderUltimate({ by: you, defenders: defs, hoop, style: { id: 'emperor', title: 'EMPEROR', col: '#d01818', dark: '#2a0000', eye: '#ff3048' }, sim: R.sim }));
        if (!tl.ok) return { err: tl.why };
        let h = 0x811c9dc5 >>> 0;
        const mix = (v) => { h ^= (Math.round(v * 1e4) | 0); h = Math.imul(h, 0x01000193) >>> 0; };
        sim.run(8, (s) => { for (const a of s.world.athletes) { mix(a.pos.x); mix(a.pos.y); } return !tl.ended || undefined; }, NO_STOP);
        return { calls: callsOf(tl), log: R.log.map((x) => x.name), hash: h.toString(16), why: tl.why, simT: +tl.simT.toFixed(4), gap: +minGap([you, ...defs]).toFixed(2), inCourt: [you, ...defs].every((p) => inCourt(p)), youHasBall: !!you.ball, segments: tl.def.segments };
      } finally { sim.dispose(); }
    };
    const a = await runOnce(), b = await runOnce();
    const order = a.log.filter((x) => x !== 'restore');
    const ok = !a.err && a.why === 'end' && a.hash === b.hash && JSON.stringify(a.calls) === JSON.stringify(b.calls)
      && JSON.stringify(order) === JSON.stringify(['commit', 'beat', 'beat', 'beat', 'resolve', 'score']) && a.inCourt && a.gap >= 2.0 && a.youHasBall;
    return { ok, a: { ...a, calls: a.calls.length }, sameHash: a.hash === b.hash, order, firstCalls: a.calls.slice(0, 6) };
  },

  // cancel mid-way (interruption): poses off, everyone safe and apart, sim.cancel once, restore per participant,
  // the reservation released; then a participant leaving and the match changing cancel too
  cancelRestores: async () => {
    const { sim, hoop, you, defs, D } = await court(1, 7);
    try {
      D.configure({ present: true });                  // (poses and holds too: the strictest cleanup)
      const R = recorder();
      const v = defs[0];
      const tl = D.play(TPL.contactDunk({ by: you, victim: v, hoop, style: { id: 'giant', col: '#8a3cff', dark: '#1a0630', title: 'CONTACT DUNK' }, sim: R.sim }));
      if (!tl.ok) return { ok: false, why: tl.why };
      sim.run(0.9, null, NO_STOP);
      const mid = { posing: posing(you) || posing(v), paths: tl.paths.size, reserved: localReservations().athletes };
      tl.cancel('interruption');
      const after = { posing: posing(you) || posing(v), reserved: localReservations(), gap: +minGap([you, v]).toFixed(2), inCourt: inCourt(you) && inCourt(v) };
      const names = R.log.map((x) => x.name);
      const ok1 = tl.ended && tl.why === 'interruption' && mid.posing && mid.reserved === 2 && !after.posing && after.reserved.athletes === 0 && !after.reserved.ball
        && after.inCourt && after.gap >= 2.0 - 1e-6 && names.filter((x) => x === 'cancel').length === 1 && names.filter((x) => x === 'restore').length === 2
        && !names.includes('resolve') && !names.includes('score');
      // a participant leaving the world
      const R2 = recorder();
      const tl2 = D.play(TPL.contactDunk({ by: you, victim: v, hoop, sim: R2.sim }));
      sim.run(0.5, null, NO_STOP);
      sim.world.remove(v);
      sim.run(0.05, null, NO_STOP);
      const ok2 = tl2.ok && tl2.ended && tl2.why === 'participant left' && localReservations().athletes === 0 && !posing(you);
      // the match changing under it
      let m = { id: 1 };
      const D3 = createDirector({ getMatch: () => m, present: false });
      const a = body('A', 30, 20), b = body('B', 34, 20);
      const R3 = recorder();
      const tl3 = D3.play(TPL.contactDunk({ by: a, victim: b, hoop, sim: R3.sim }));
      D3.step(1 / 60, 0.2); m = { id: 2 }; D3.step(1 / 60, 1 / 60);
      const ok3 = tl3.ended && tl3.why === 'match end' && R3.log.filter((x) => x.name === 'restore').length === 2;
      return { ok: ok1 && ok2 && ok3, mid, after, names, leave: { why: tl2.why }, matchEnd: { why: tl3.why } };
    } finally { clearAll(); sim.dispose(); }
  },

  // nothing scores from a timeline: a contact dunk with NO sim callbacks in a live 1v1 leaves the score, the balls and
  // the holder alone; with callbacks, two score events still call score once
  neverScores: async () => {
    const sim = await makeSim({ mode: '1v1', seed: 9, you: { brain: 'idle' }, opp: { brain: 'idle' } });
    try {
      sim.until((s) => s.match.phase === 'live', 6);
      const hoop = sim.hoops[0], you = sim.you, opp = sim.opp;
      const D = directorFor(sim.hooks, { world: sim.world, engine: sim.layer.engine, getMatch: () => sim.match });
      const before = { score: { ...sim.match.score }, balls: sim.balls.length, holders: sim.holders().map((a) => a.name), ball: (sim.holders()[0] || {}).ball || null };
      const tl = D.play(TPL.contactDunk({ by: you, victim: opp, hoop }));
      if (!tl.ok) return { ok: false, why: tl.why };
      sim.run(4, () => (!tl.ended ? undefined : false), NO_STOP);
      const after = { score: { ...sim.match.score }, balls: sim.balls.length, holders: sim.holders().map((a) => a.name), ball: (sim.holders()[0] || {}).ball || null };
      const ok1 = tl.why === 'end' && JSON.stringify(before.score) === JSON.stringify(after.score) && before.balls === after.balls
        && JSON.stringify(before.holders) === JSON.stringify(after.holders) && before.ball === after.ball && tl.calls.some((c) => c.type === 'score');
      // score twice in a def: called once
      let scores = 0;
      const D2 = createDirector({});
      const t2 = D2.play({ name: 'x', cast: { self: body('S', 30, 20) }, events: [{ type: 'commit' }, { type: 'resolve', at: 0.1 }, { type: 'score', at: 0.2 }, { type: 'score', at: 0.3 }], sim: { score: () => { scores++; } } });
      for (let i = 0; i < 40; i++) D2.step(1 / 60, 1 / 60);
      const ok2 = scores === 1 && t2.errors.some((e) => /score twice/.test(e)) && t2.why === 'end';
      return { ok: ok1 && ok2, before: { ...before, ball: !!before.ball }, after: { ...after, ball: !!after.ball }, scores, errors: t2.errors };
    } finally { clearAll(); sim.dispose(); }
  },

  // quality, reduced motion, a skip, headless: the same logic calls at the same sim times
  reducedQuality: () => {
    const runWith = (present, settings, skipAt = null) => {
      const D = createDirector({ present, settings: () => settings });
      const a = body('P', 40, 25), b = body('R', 50, 30), hoop = { x: 30.25, y: 25, dir: 1 };
      const R = recorder();
      const tl = D.play(TPL.oop({ passer: a, receiver: b, hoop, style: { id: 'phantom', col: '#5ff0ff', dark: '#071a2a', title: 'PHANTOM OOP' }, sim: R.sim }));
      let real = 0, frames = 0, frozen = 0;
      while (!tl.ended && frames < 2000) {
        const k = D.freezeHook(1 / 60), sdt = (1 / 60) * k;
        if (k === 0) frozen++;
        if (skipAt != null && real >= skipAt) tl.skip();
        D.step(1 / 60, sdt); real += 1 / 60; frames++;
      }
      return { calls: callsOf(tl), real: +real.toFixed(3), frozen, why: tl.why, bPos: [+b.pos.x.toFixed(4), +b.pos.y.toFixed(4)] };
    };
    const high = runWith(true, { quality: 'high' });
    const low = runWith(true, { quality: 'low', reducedMotion: true, reducedFlash: true });
    const headless = runWith(false, { quality: 'high' });
    const skipped = runWith(true, { quality: 'high' }, 0.1);
    const same = (x) => JSON.stringify(x.calls) === JSON.stringify(high.calls) && JSON.stringify(x.bPos) === JSON.stringify(high.bPos);
    const logic = high.calls.filter((c) => /^(commit|resolve|score|ball)/.test(c));
    return { ok: same(low) && same(headless) && same(skipped) && low.real < high.real && headless.frozen === 0 && high.frozen > 0 && skipped.real < high.real && logic.length === 4 && high.why === 'end',
      logic, real: { high: high.real, low: low.real, headless: headless.real, skipped: skipped.real }, frozenFrames: { high: high.frozen, low: low.frozen } };
  },

  // templates: fewer defenders = a shorter sequence (never padded); refusals; Copy Chain hands out its segments
  templates: () => {
    const hoop = { x: 30.25, y: 25, dir: 1 }, me = body('Me', 65, 25);
    const d = [body('A', 55, 22), body('B', 50, 28), body('C', 45, 24)];
    const e3 = TPL.multiDefenderUltimate({ by: me, defenders: d, hoop });
    const e1 = TPL.multiDefenderUltimate({ by: me, defenders: d.slice(0, 1), hoop });
    const e0 = TPL.multiDefenderUltimate({ by: me, defenders: [], hoop });
    const cc2 = TPL.multiDefenderUltimate({ by: me, defenders: d.slice(0, 2), hoop, segments: TPL.COPY_CHAIN_SEGMENTS, finish: { kind: 'dunk360' } });
    const cc1 = TPL.multiDefenderUltimate({ by: me, defenders: d.slice(0, 1), hoop, segments: TPL.COPY_CHAIN_SEGMENTS, finish: { kind: 'dunk360' } });
    const aw = TPL.awakening({ id: 'emperor', title: 'KING OF THE COURT', caption: 'THEY SHALL FEAR YOU.', col: '#d01818' }, null, { who: me });
    const awP = TPL.awakening({ id: 'phantom' }, { build: { dur: 0.9, shots: [{ type: 'fx', name: 'phantom.mist' }] } }, { who: me });
    const oopNo = TPL.oop({ passer: me, receiver: null, hoop });
    const oopSelf = TPL.oop({ passer: me, receiver: null, hoop, solo: 'self' });
    const re1 = TPL.reaction({ a: me, b: null, hoop });
    const cd = TPL.contactDunk({ by: me, victim: me, hoop });
    // run each that can play, headless, and check the logic order
    const order = (def) => {
      const D = createDirector({});
      const R = recorder();
      const tl = D.play({ ...def, sim: R.sim });
      for (let i = 0; i < 1200 && !tl.ended; i++) D.step(1 / 60, 1 / 60);
      return { why: tl.why, log: R.log.filter((x) => x.name !== 'restore').map((x) => x.name), cast: Object.keys(def.cast).length };
    };
    const r = { e3: order(e3), e1: order(e1), cc2: order(cc2), aw: order(aw), self: order(oopSelf) };
    const ok = e3.dur > e1.dur && e0.ok === false && Object.keys(e1.cast).length === 2
      && JSON.stringify(cc2.segments.map((s) => s.id)) === '["jackpot","ace","clutch"]' && cc2.segments[1].defenders.length === 1
      && JSON.stringify(cc1.segments.map((s) => s.id)) === '["jackpot","clutch"]'
      && oopNo.ok === false && oopSelf.mode === 'self' && Object.keys(oopSelf.cast).length === 1 && re1.ok === false && cd.ok === false
      && r.e3.log.join() === 'commit,beat,beat,beat,resolve,score' && r.e1.log.join() === 'commit,beat,resolve,score'
      && r.cc2.log.join() === 'commit,beat,beat,resolve,score' && r.aw.log.join() === 'commit,resolve' && r.self.log.join() === 'commit,ball,resolve,score'
      && Object.values(r).every((x) => x.why === 'end') && aw.phases.length === 5 && awP.events.some((e) => e.name === 'phantom.mist');
    return { ok, durs: { e3: +e3.dur.toFixed(2), e1: +e1.dur.toFixed(2), cc2: +cc2.dur.toFixed(2), aw: +aw.dur.toFixed(2) }, runs: r, refusals: { e0: e0.why, oop: oopNo.why, reaction: re1.why, contact: cd.why } };
  },

  // safe spots: a pile in a corner comes out apart and inside the lines
  safeSpots: () => {
    const corner = { x: BOUNDS.x0 - 3, y: BOUNDS.y0 - 3 };
    const s = safeSpots([corner, corner, corner, corner, corner], { minSep: 2.6, margin: 1.5 });
    let gap = Infinity; for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) gap = Math.min(gap, Math.hypot(s[i].x - s[j].x, s[i].y - s[j].y));
    const inside = s.every((q) => q.x >= BOUNDS.x0 + 1.5 - 1e-9 && q.y >= BOUNDS.y0 + 1.5 - 1e-9 && q.x <= BOUNDS.x1 - 1.5 + 1e-9 && q.y <= BOUNDS.y1 - 1.5 + 1e-9);
    return { ok: inside && gap >= 2.6 - 1e-6, gap: +gap.toFixed(3), spots: s.map((q) => [+q.x.toFixed(2), +q.y.toFixed(2)]) };
  },

  // the new poses solve on a real body: a proxy with finite joints; dunk360 turns it, the air poses lift it
  poses: async () => {
    const sim = await makeSim({ mode: 'practice', seed: 2 });
    try {
      const p = sim.you;
      sim.run(0.3, null, NO_STOP);
      const { pose } = await import('../anim/pose.js');
      const bad = [], seen = {};
      for (const name of POSES2) {
        const front = { x: p.pos.x + Math.cos(p.bodyFacing) * 4, y: p.pos.y + Math.sin(p.bodyFacing) * 4 };   // (postUp turns its back on it)
        const h = pose(p, name, 1, { at: front });
        tickPoses(0.5, 0.5, sim.world.athletes); beginRenderFrame();
        const r = rigFor(p);
        const fin = r !== p && ['head', 'hipC'].every((k) => Number.isFinite(r.J[k]?.x) && Number.isFinite(r.J[k]?.z)) && Number.isFinite(r.J.hand?.[1]?.x);
        if (!fin) bad.push(name);
        seen[name] = { lift: +((r.z || 0) - (p.z || 0)).toFixed(2), turn: +(Math.abs(Math.atan2(Math.sin((r.bodyFacing ?? p.bodyFacing) - p.bodyFacing), Math.cos((r.bodyFacing ?? p.bodyFacing) - p.bodyFacing)))).toFixed(2) };
        h.stop(true);
      }
      clearAll();
      return { ok: !bad.length && seen.dunk360.turn > 0.5 && seen.dunk360.lift > 1 && seen.elevate.lift > 1 && seen.postUp.turn > 0.5, bad, seen };
    } finally { clearAll(); sim.dispose(); }
  },

  // a fake page: every kit shot draws without an error, the hold freezes the sim, a skip key ends the hold
  pageDraw: async () => {
    const unshim = shim();
    const sim = await makeSim({ mode: 'practice', seed: 4 });
    try {
      const ctx = stub(), cam = { x: 0, y: 0 };
      const anime = { hooks: sim.hooks, world: sim.world, ctx, lctx: stub(), cam, W: 480, H: 270, engine: { drawPlayers: null, PPF: 8 }, layer: sim.layer, get match() { return sim.match; } };
      const anim = attachAnim(anime);
      const you = sim.you, q = sim.add({ name: 'Q', x: you.pos.x + 6, y: you.pos.y + 2, brain: 'idle' }), hoop = sim.hoops[0];
      const H = sim.hooks, run = (list, ...a) => { for (const f of list) f(...a); };
      const draw = () => { run(H.draw.air, ctx, cam, null); run(H.draw.screen, ctx, 480, 270); run(H.post, ctx, 480, 270); };
      const kit = [
        { type: 'hold', at: 0, dur: 0.5 }, { type: 'commit', at: 0 },
        { type: 'letterbox', at: 0, dur: 0.5 }, { type: 'vignette', col: '#200000', at: 0, dur: 1 }, { type: 'dim', around: 'self', at: 0, dur: 0.4 },
        { type: 'mono', manga: true, at: 0.1, dur: 0.2 }, { type: 'flood', col: '#d01818', at: 0.2, dur: 0.1 },
        { type: 'manga', at: 0, dur: 0.5, panels: [{ kind: 'face', rect: [0, 0, 0.5, 0.5], slide: 'left' }, { kind: 'eye', who: 'q', at: 0.1, rect: [0.5, 0.5, 0.5, 0.4], tint: [0, 1] }, { kind: 'silhouette', at: 0.2, rect: [0.1, 0.6, 0.3, 0.3] }, { kind: 'hands', at: 0.3, rect: [0.6, 0, 0.3, 0.3] }] },
        { type: 'caption', text: 'THEY SHALL FEAR YOU.', at: 0.1, dur: 0.4 }, { type: 'subtitle', text: 'I am the shadow to your light.', at: 0.1, dur: 0.4 },
        { type: 'impact', frames: ['invert', 'black', '#d01818'], at: 0.3, dur: 0.12 }, { type: 'flash', at: 0.45, dur: 0.03 }, { type: 'black', at: 0.46, dur: 0.03 },
        { type: 'titleCard', text: 'EMPEROR', sub: 'the absolute king', bar: '#d01818', at: 0.35, dur: 0.15 }, { type: 'title', text: 'GO', at: 0.4, dur: 0.1 },
        { type: 'speedlines', center: 'self', at: 0.2, dur: 0.2 }, { type: 'panel', kind: 'eye', at: 0.3, dur: 0.2 },
        { type: 'focus', on: 'self', at: 0 }, { type: 'zoom', on: 'self', k: 3, at: 0.5, dur: 0.3 }, { type: 'widen', on: 'self', b: 'q', at: 0.8, dur: 0.2 },
        { type: 'path', who: 'q', to: { of: 'self', f: 3, toward: { x: hoop.x, y: hoop.y } }, at: 0.5, dur: 0.4 },
        { type: 'motionlines', who: 'q', col: '#8a3cff', at: 0.5, dur: 0.4 }, { type: 'elevate', who: 'self', h: 3, pose: 'dunk360', at: 0.5, dur: 0.6, opts: { at: { x: hoop.x, y: hoop.y } } },
        { type: 'ballArc', from: 'self', to: { hoop, d: 0 }, at: 0.5, dur: 0.5 }, { type: 'pose', who: 'q', name: 'pinned', at: 0.9, pdur: 0.3 },
        { type: 'fx', name: 'test.burst', at: 0.6 }, { type: 'sfx', name: 'test.hit', at: 0.6 },
        { type: 'resolve', at: 0.9 }, { type: 'score', at: 1.0 }, { type: 'restoreCamera', at: 1.1 },
      ];
      const cues = [];
      anim.director.configure({ fx: (n) => cues.push(n), sfx: (n) => cues.push(n), settings: () => ({ quality: 'high' }) });
      const tl = anim.play({ name: 'kit', cast: { self: you, q }, events: kit, dur: 1.3 });
      if (!tl.ok) return { ok: false, why: tl.why };
      const t0 = sim.t;
      sim.run(0.25, () => { draw(); }, NO_STOP);
      const frozenSim = sim.t - t0;                 // the hold: no sim time passed
      sim.run(2, () => { draw(); return tl.ended ? false : undefined; }, NO_STOP);
      // a second hold, skipped by a key (the capture listener's logic)
      const tl2 = anim.play({ name: 'skip', cast: { self: you }, events: [{ type: 'hold', at: 0, dur: 5 }, { type: 'commit' }, { type: 'resolve', at: 5 }] });
      sim.run(0.3, () => { draw(); }, NO_STOP);
      const holding = !!anim.director.holding();
      tl2.skip();
      sim.run(0.1, () => { draw(); }, NO_STOP);
      return { ok: tl.why === 'end' && !tl.errors.length && frozenSim === 0 && cues.join() === 'test.burst,test.hit' && holding && tl2.why === 'end' && callsOf(tl2).length === 2,
        why: tl.why, errors: tl.errors.slice(0, 3), frozenSim, cues, tl2: { why: tl2.why, calls: callsOf(tl2) } };
    } finally { clearAll(); sim.dispose(); unshim(); }
  },
};

// ---------------------------------------------------------------- a fake 2D canvas and page (as play-view.test.js)
function stub() {
  const store = {};
  const f = function () {};
  const P = new Proxy(f, {
    get(t, k) {
      if (k in store) return store[k];
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'then' || k === Symbol.iterator) return undefined;
      if (k === 'width' || k === 'height') return 8;
      return P;
    },
    set(t, k, v) { store[k] = v; return true; },
    apply() { return P; },
  });
  return P;
}
function shim() {
  const saved = { document: globalThis.document, add: globalThis.addEventListener, rem: globalThis.removeEventListener };
  globalThis.document = { createElement: () => stub(), addEventListener() {}, removeEventListener() {}, hidden: false };
  if (!globalThis.addEventListener) globalThis.addEventListener = () => {};
  if (!globalThis.removeEventListener) globalThis.removeEventListener = () => {};
  return () => {
    if (saved.document === undefined) delete globalThis.document; else globalThis.document = saved.document;
    if (saved.add === undefined) delete globalThis.addEventListener; else globalThis.addEventListener = saved.add;
    if (saved.rem === undefined) delete globalThis.removeEventListener; else globalThis.removeEventListener = saved.rem;
  };
}
