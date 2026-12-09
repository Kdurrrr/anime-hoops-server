// Volume III cinematics (Agent 09, directive 10 s.5.3, s.6-9; docs/anime/anim.md s.13):
//   node tools/anime-test.mjs anim3
// What it must show:
//   - every template builds for its id, as a PRESENTATION def (no logic event, no reservation), its phases in order
//     and back to back, its length inside the directive window; the Awakenings' lengths are the room's holds;
//   - a timeline never writes sim state: a live 1v1 with every ultimate playing on the page director stays
//     bit-identical (bodies, balls, score, holders) to the same 1v1 without them;
//   - a mid-sequence join starts at the current phase (the earlier one-shots never fire, nothing restarts); the gates
//     wait for the sim's moment, open on it, jump forward to it, time out; seekPhase never goes back;
//   - a sim cancel ends it cleanly: poses off, no sim call, cineSync forgets it and ignores a replayed start;
//   - the dribble segments hand the drawn ball across without a jump; the vol III poses solve, and the air poses lift
//     only from the sim's p.z (no fake height) unless asked;
//   - the four Awakening scenes draw (all settings), Star's never covers the court with an opaque full frame, and no
//     vol III art uses a face / eye close-up; the pose variation is deterministic.
import { readFileSync } from 'node:fs';
import { makeSim } from './harness.js';
import { createDirector, directorFor } from '../anim/timeline.js';
import * as T3 from '../anim/templates3.js';
import { SEGMENT_IDS, chainEvents, TOO_EASY_SEGMENTS, ballAt } from '../anim/dribble3.js';
import { POSES3, AIR_POSES3, vary, varied } from '../anim/poses3.js';
import { posing, clearAll, tickPoses, beginRenderFrame, rigFor, pose } from '../anim/pose.js';
import { body, stubCanvas } from './animhd.test.js';

const NO_STOP = { stopAtOver: false };
const LOGIC = new Set(['commit', 'resolve', 'score', 'ask', 'ball', 'path', 'place']);
const HOOP = { x: 5.25, y: 25, dir: 1 };
const HI = () => ({ quality: 'high', reducedMotion: false, reducedFlash: false });
const route = (p) => [{ x: p.pos.x, y: p.pos.y }, { x: p.pos.x - 8, y: p.pos.y + 6 }, { x: p.pos.x - 16, y: p.pos.y - 4 }, { x: HOOP.x + 4, y: HOOP.y }];

// every template, on any cast (fake bodies or a sim's athletes)
function allDefs(a, b, c, hoop = HOOP, o = {}) {
  return {
    tooEasy: T3.tooEasy({ by: a, defender: b, hoop, ...o }),
    imBetter: T3.imBetter({ by: a, defenders: [b, c].filter(Boolean), hoop, ...o }),
    itsMine: T3.itsMine({ by: a, victim: b, ...o }),
    meteorStrike: T3.meteorStrike({ by: a, hoop, ...o }),
    selfOop: T3.selfOop({ by: a, hoop, ...o }),
    starDrivePass: T3.starDrive({ star: a, mate: b, hoop, mode: 'pass', ...o }),
    starDriveFinish: T3.starDrive({ star: a, mate: b, hoop, ...o }),
    hundredRun: T3.hundredRun({ by: a, route: route(a), eligible: true, hoop, ...o }),
    reaction3: T3.reaction3({ phantom: a, star: b, hoop, ...o }),
    goldenEye: T3.goldenEye({ by: a, at: b, ...o }),
    missile: T3.missile({ by: a, hoop, ...o }),
    aceFade: T3.aceFade({ by: a, hoop, ...o }),
    awakenAce: T3.awakening3('ace', a, o), awakenStar: T3.awakening3('star', a, o), awakenGold: T3.awakening3('gold', a, o), awakenThief: T3.awakening3('thief', a, o),
  };
}
const cast3 = () => [body('A', 30, 25), body('B', 22, 21), body('C', 17, 29)];

export const tests = {
  // every id builds, presentation only, the right names; the awakenings' lengths are the room's holds; refusals
  build: () => {
    const [a, b, c] = cast3();
    const defs = { ...allDefs(a, b, c), hundredPlan: T3.hundredPlan({ by: a, route: route(a), ok: true }) };
    const bad = [];
    for (const [k, d] of Object.entries(defs)) {
      if (!d || d.ok === false) { bad.push(`${k}: refused ${d?.why}`); continue; }
      if (!d.presentation || d.ball || d.restore !== 'none') bad.push(`${k}: not presentation`);
      if (d.events.some((e) => LOGIC.has(e.type))) bad.push(`${k}: logic event`);
      if (d.events.some((e) => e.type === 'manga' || e.type === 'panel')) bad.push(`${k}: face/eye panel`);
      if (!k.startsWith('awaken') && d.events.some((e) => e.type === 'hold')) bad.push(`${k}: an ultimate holds`);
    }
    const aw = Object.entries(T3.AWAKEN3).map(([id, A]) => { const d = T3.awakening3(id, a); return { id, name: d.name, dur: +d.dur.toFixed(3), hold: d.events.find((e) => e.type === 'hold')?.dur, A: A.hold }; });
    const awOk = aw.every((x) => x.name === T3.AWAKEN3[x.id].cine && Math.abs(x.dur - x.A) < 1e-9 && Math.abs(x.hold - x.A) < 1e-9 && T3.AWAKEN_HOLD3[x.name] === x.A);
    // the room's table (net/hold.js, A07): where it already lists ours, the same length
    let room = {};
    try { room = readFileSync(new URL('../net/hold.js', import.meta.url), 'utf8'); } catch { room = ''; }
    const roomSays = Object.fromEntries(Object.keys(T3.AWAKEN_HOLD3).map((n) => { const m = String(room).match(new RegExp(`['"]${n.replace('.', '\\.')}['"]\\s*:\\s*([0-9.]+)`)); return [n, m ? +m[1] : null]; }));
    const roomOk = Object.entries(roomSays).every(([n, v]) => v == null || Math.abs(v - T3.AWAKEN_HOLD3[n]) < 1e-9);
    const refusals = [T3.tooEasy({ by: a, defender: null, hoop: HOOP }), T3.itsMine({ by: a, victim: a }), T3.imBetter({ by: a, defenders: [], hoop: HOOP }), T3.starDrive({ star: a, mate: a, hoop: HOOP }), T3.awakening3('nobody', a), T3.reaction3({ phantom: a, star: a, hoop: HOOP })];
    const refOk = refusals.every((r) => r.ok === false && r.why);
    const named = Object.keys(T3.TEMPLATES3).length === 12;
    return { ok: !bad.length && awOk && roomOk && refOk && named, bad, aw, roomSays, refusals: refusals.map((r) => r.why) };
  },

  // phases: in order, back to back from 0, ending inside the def; events and gates inside it; gates in order
  phasesOrdered: () => {
    const [a, b, c] = cast3();
    const bad = [], seen = {};
    for (const pace of [1, 1.6]) for (const [k, d] of Object.entries(allDefs(a, b, c, HOOP, { pace }))) {
      const ph = d.phases || [];
      if (ph.length < 2) bad.push(`${k}: ${ph.length} phases`);
      if (Math.abs(ph[0]?.at ?? 1) > 1e-9) bad.push(`${k}: first phase not at 0`);
      for (let i = 1; i < ph.length; i++) if (Math.abs(ph[i].at - (ph[i - 1].at + ph[i - 1].dur)) > 1e-9 || !(ph[i].dur > 0)) bad.push(`${k}: ${ph[i].name} out of order`);
      const last = ph[ph.length - 1]; if (Math.abs(last.at + last.dur - d.dur) > 1e-9) bad.push(`${k}: phases end ${last.at + last.dur} vs ${d.dur}`);
      for (const e of d.events) if (!(e.at >= -1e-9 && e.at <= d.dur + 1e-9)) bad.push(`${k}: ${e.type} at ${e.at}`);
      for (let i = 0; i < d.gates.length; i++) { const g = d.gates[i]; if (!(g.at > 0 && g.at <= d.dur + 1e-9) || (i && g.at < d.gates[i - 1].at)) bad.push(`${k}: gate ${g.name}`); }
      const pl = ph[ph.length - 1];
      if (T3.phaseAt(d, pl.at + 1e-6) !== pl.name || T3.phaseStart(d, ph[1].name) !== ph[1].at) bad.push(`${k}: phaseAt/phaseStart`);
      if (pace === 1) seen[k] = ph.map((p) => p.name).join(' > ');
    }
    // Too Easy: seven crossovers, each one shorter than the first (escalating), then the leap over the defender
    const te = allDefs(a, b, c).tooEasy, xs = te.phases.filter((p) => /^x\d$/.test(p.name));
    const esc = xs.length === 7 && TOO_EASY_SEGMENTS.length === 7 && te.phases.findIndex((p) => p.name === 'leap') > te.phases.findIndex((p) => p.name === 'x7');
    // I'm Better's beats in the directive's order; It's Mine's five
    const imb = allDefs(a, b, c).imBetter.phases.map((p) => p.name).slice(0, 6).join(',') === 'challenge,deception,control,gather,reverse,destruction';
    const mine = allDefs(a, b, c).itsMine.phases.map((p) => p.name).join(',') === 'observation,blackout,appearance,theft,reveal';
    return { ok: !bad.length && esc && imb && mine, bad: bad.slice(0, 12), seen };
  },

  // total lengths inside the directive / lead windows (ours are shorter adaptations of the reference's)
  windows: () => {
    const [a, b, c] = cast3();
    const out = {}, bad = [];
    for (const [k, d] of Object.entries(allDefs(a, b, c))) {
      const w = T3.WINDOWS3[k]; out[k] = +d.dur.toFixed(2);
      if (!w) bad.push(`${k}: no window`); else if (d.dur < w[0] - 1e-9 || d.dur > w[1] + 1e-9) bad.push(`${k}: ${d.dur.toFixed(2)} outside ${w}`);
    }
    // the chemical reaction stretched toward the reference's ~7 s still fits; 100% Drive's run is ~2.7 s
    const slow = T3.reaction3({ phantom: a, star: b, hoop: HOOP, pace: 2 }).dur;
    const hr = T3.hundredRun({ by: a, route: route(a), eligible: true, hoop: HOOP }), run = hr.phases.find((p) => p.name === 'run'), go = hr.phases.find((p) => p.name === 'go');
    const exec = run.dur + go.dur;
    const plan = T3.hundredPlan({ by: a, route: route(a) }).phases.find((p) => p.name === 'plan').dur;
    const ok = !bad.length && slow <= T3.WINDOWS3.reaction3[1] && slow >= 6 && exec >= 2.4 && exec <= 3.0 && Math.abs(plan - 4.3) < 1e-9;
    return { ok, out, bad, reactionAtPace2: +slow.toFixed(2), hundredExec: +exec.toFixed(2), hundredPlan: plan };
  },

  // nothing touches the sim: a live 1v1 with every ultimate on the page director (poses, camera, the rig proxies
  // asked for every frame) hashes the same as the same 1v1 without them; no sim call is ever made
  neverTouchesSim: async () => {
    const runOnce = async (withTl) => {
      const sim = await makeSim({ mode: '1v1', seed: 11 });
      try {
        sim.until((s) => s.match.phase === 'live', 6);
        const D = directorFor(sim.hooks, { world: sim.world, engine: sim.layer.engine, getMatch: () => sim.match, present: true, settings: HI });
        const you = sim.you, opp = sim.opp, hoop = sim.hoops[0];
        const tls = [];
        const before = { score: JSON.stringify(sim.match.score) };
        let h = 0x811c9dc5 >>> 0;
        const mix = (v) => { h ^= (Math.round((v || 0) * 1e5) | 0); h = Math.imul(h, 0x01000193) >>> 0; };
        let k = 0;
        const order = Object.entries(allDefs(you, opp, null, hoop)).filter(([n]) => !n.startsWith('awaken'));
        sim.run(6, (s) => {
          if (withTl && k < order.length && s.frames % 20 === 0) { const tl = D.play(allDefs(you, opp, null, hoop)[order[k][0]]); tls.push(tl); k++; }
          if (withTl) { for (const tl of tls) { if (!tl.ended && tl.waiting?.()) tl.open(tl.waiting()); } }
          tickPoses(1 / 60, 1 / 60, s.world.athletes); beginRenderFrame();
          for (const a of s.world.athletes) { rigFor(a); mix(a.pos.x); mix(a.pos.y); mix(a.vel.x); mix(a.vel.y); mix(a.z); mix(a.facing); mix(a.ball ? 1 : 0); }
          for (const b of s.balls) { mix(b.pos?.x ?? b.x); mix(b.pos?.y ?? b.y); mix(b.z); }
          return undefined;
        }, NO_STOP);
        const calls = tls.reduce((n, tl) => n + (tl.calls?.length || 0), 0);
        return { hash: h.toString(16), score: JSON.stringify(sim.match.score), before, holders: sim.holders().map((a) => a.name).join(','), played: tls.filter((t) => t.ok).length, calls, why: tls.map((t) => t.why || 'live').join(',') };
      } finally { clearAll(); sim.dispose(); }
    };
    const a = await runOnce(true), b = await runOnce(false);
    const ok = a.hash === b.hash && a.score === b.score && a.holders === b.holders && a.played >= 12 && a.calls === 0;
    return { ok, same: a.hash === b.hash, played: a.played, calls: a.calls, score: a.score, holders: a.holders, ends: a.why };
  },

  // a mid-sequence join: Too Easy started 0.05 s into its 5th crossover is at x5 at once; the one-shot cues already
  // past (lock, the x1..x5 crosses) never fire, the rest (x6, x7, the leap, the slam) do; seekPhase only goes forward; a startAt past the end ends it
  midJoin: () => {
    const log = [];
    const D = createDirector({ present: true, settings: HI, fx: (name, p) => log.push(`${name}#${p.beat ?? ''}`) });
    const [a, b] = cast3();
    const def0 = T3.tooEasy({ by: a, defender: b, hoop: HOOP });
    const x5 = T3.phaseStart(def0, 'x5');
    const tl = D.play(T3.tooEasy({ by: a, defender: b, hoop: HOOP, startAt: x5 + 0.05, eventId: 'tx1' }));
    const at0 = { T: +tl.T.toFixed(3), phase: T3.phaseAt(tl.def, tl.T), seeked: tl.seeked, posing: posing(a) };
    for (let i = 0; i < 400 && !tl.ended; i++) { D.step(1 / 60, 1 / 60); if (tl.waiting()) tl.open(tl.waiting()); }
    const early = log.filter((x) => x === 'ace.tooEasy.lock#' || /cross#[0-4]$/.test(x));
    const later = ['ace.tooEasy.cross#5', 'ace.tooEasy.cross#6', 'ace.tooEasy.leap#', 'ace.tooEasy.slam#'].every((n) => log.includes(n));
    // forward only, through cineSync
    const sync = T3.cineSync(D);
    const t2 = sync.play('k1', T3.meteorStrike({ by: a, hoop: HOOP, eventId: 'k1' }));
    const fwd = sync.phase('k1', 'chase'), atChase = T3.phaseAt(t2.def, t2.T), back = sync.phase('k1', 'windup');
    const t3 = D.play(T3.goldenEye({ by: a, startAt: 9 }));
    for (let i = 0; i < 3; i++) D.step(1 / 60, 1 / 60);
    clearAll();
    const ok = at0.phase === 'x5' && at0.seeked === 1 && Math.abs(at0.T - (x5 + 0.05)) < 1e-6 && !early.length && later && tl.why === 'end'
      && fwd && atChase === 'chase' && back === false && t3.ended;
    return { ok, at0, early, later, fwd, atChase, back, lateEnd: t3.why };
  },

  // gates: the picture waits at 'board' for the sim, opens on it; 'catch' times out (max) and goes on; 'rim' opened
  // before the picture got there jumps forward to it
  gates: () => {
    const D = createDirector({ present: true, settings: HI });
    const [a] = cast3();
    const tl = D.play(T3.meteorStrike({ by: a, hoop: HOOP }));
    const board = tl.gates.find((g) => g.name === 'board'), catchG = tl.gates.find((g) => g.name === 'catch'), rim = tl.gates.find((g) => g.name === 'rim');
    for (let i = 0; i < 45; i++) D.step(1 / 60, 1 / 60);                   // 0.75 s: past the board's 0.55
    const waitBoard = { waiting: tl.waiting(), T: +tl.T.toFixed(3) };
    const opened = tl.open('board');
    for (let i = 0; i < 4; i++) D.step(1 / 60, 1 / 60);
    const moved = tl.T > board.at + 1e-6;
    for (let i = 0; i < 120 && !catchG.open; i++) D.step(1 / 60, 1 / 60);      // never opened: times out after max
    const timedOut = catchG.open && catchG.timedOut && catchG.wait >= catchG.max - 1e-9;
    const before = tl.T, jumped = tl.open('rim');
    const atRim = Math.abs(tl.T - rim.at) < 1e-6 && tl.T > before && rim.open;
    const again = tl.open('rim');                                            // (already open: no-op)
    for (let i = 0; i < 200 && !tl.ended; i++) D.step(1 / 60, 1 / 60);
    clearAll();
    const ok = waitBoard.waiting === 'board' && Math.abs(waitBoard.T - board.at) < 1e-6 && opened && moved && timedOut && jumped && atRim && again === false && tl.why === 'end';
    return { ok, waitBoard, opened, moved, timedOut, catchWait: +catchG.wait.toFixed(3), atRim, end: tl.why };
  },

  // a sim cancel: the picture stops at once (poses off, camera released, no sim call); cineSync drops it and ignores
  // a replayed start of the same move; alive() going false cancels too
  cancel: () => {
    const D = createDirector({ present: true, settings: HI });
    const [a, b] = cast3();
    const sync = T3.cineSync(D);
    const tl = sync.play('m1', T3.itsMine({ by: a, victim: b, eventId: 'm1' }));
    for (let i = 0; i < 70; i++) D.step(1 / 60, 1 / 60);
    const mid = { posing: posing(a) || posing(b), keys: sync.keys().join(','), cam: tl.camFocus };
    const did = sync.cancel('m1');
    const after = { ended: tl.ended, why: tl.why, posing: posing(a) || posing(b), cam: tl.camFocus, calls: tl.calls.length, keys: sync.keys().length, listed: D.list.includes(tl) };
    const replay = sync.play('m1', T3.itsMine({ by: a, victim: b, eventId: 'm1' }));
    const fresh = sync.play('m2', T3.itsMine({ by: a, victim: b, eventId: 'm2' }));
    let alive = true;
    const t3 = D.play(T3.imBetter({ by: a, defenders: [b], hoop: HOOP, alive: () => alive }));
    D.step(1 / 60, 1 / 60); alive = false; D.step(1 / 60, 1 / 60);
    sync.clear('end of test');
    clearAll();
    const ok = mid.posing && mid.keys === 'm1' && did && after.ended && after.why === 'sim cancel' && !after.posing && after.cam === false && after.calls === 0 && after.keys === 0 && !after.listed
      && replay === null && fresh && fresh.ok && fresh.ended && t3.ended && t3.why === 'invalid';
    return { ok, mid, after, replayIgnored: replay === null, aliveCancel: t3.why };
  },

  // the dribble library on a real body: every segment back to back; the drawn ball (the rig proxy's) never jumps
  // between frames, the segments' grip is visible (the drawn ball leaves the engine's), and nothing is left posed
  dribbleContinuity: async () => {
    const sim = await makeSim({ mode: 'practice', seed: 3 });
    try {
      const p = sim.you;
      sim.run(0.3, null, NO_STOP);
      if (!p.ball) return { ok: false, why: 'no ball in practice' };
      const D = createDirector({ present: true, settings: HI });
      const list = [...SEGMENT_IDS, ...TOO_EASY_SEGMENTS];
      const ch = chainEvents('self', list, 0);
      const tl = D.play({ name: 'drib.test', presentation: true, cast: { self: p }, lead: 'self', dur: ch.dur, events: ch.events });
      // the seams: where one segment hands over to the next, and how far apart its end and the next one's start are
      const seams = ch.events.slice(1).map((e) => e.at);
      const raw = list.slice(1).map((x, i) => { const A = ballAt(list[i].id || list[i], 1, list[i].side ?? 1), Bq = ballAt(x.id || x, 0, x.side ?? 1); return Math.hypot(A.f - Bq.f, A.r - Bq.r, A.z - Bq.z); });
      let prev = null, prevT = 0, maxJump = 0, maxAt = 0, seamJump = 0, off = 0, n = 0, bad = 0;
      for (let i = 0; i < Math.ceil(ch.dur * 60) + 2 && !tl.ended; i++) {
        D.step(1 / 60, 1 / 60);
        tickPoses(1 / 60, 1 / 60, sim.world.athletes); beginRenderFrame();
        const r = rigFor(p), b = r.ball;
        if (!b || ![b.x, b.y, b.z].every(Number.isFinite)) { bad++; continue; }
        const q = { x: b.x, y: b.y, z: b.z };
        if (prev) {
          const j = Math.hypot(q.x - prev.x, q.y - prev.y, q.z - prev.z);
          if (j > maxJump) { maxJump = j; maxAt = tl.T; }
          if (seams.some((s) => s > prevT - 1e-9 && s <= tl.T + 1e-9)) seamJump = Math.max(seamJump, j);
        }
        if (Math.hypot(q.x - p.ball.x, q.y - p.ball.y, q.z - p.ball.z) > 0.3) off++;
        prev = q; prevT = tl.T; n++;
      }
      clearAll();
      // a pop would add a whole seam offset (up to ~1.7 ft) in one frame on top of the motion: the seams must be no
      // faster than the dribbles themselves (a fast crossover is ~0.6 ft a frame, 36 ft/s), nothing above 60 ft/s
      const maxRaw = Math.max(...raw);
      const ok = n > 100 && !bad && seamJump < 0.75 && maxJump < 1.0 && maxRaw > 0.8 && off > n * 0.3 && tl.ended && !posing(p);
      return { ok, frames: n, segments: list.length, dur: +ch.dur.toFixed(2), seamJump: +seamJump.toFixed(3), maxJump: +maxJump.toFixed(3), maxAt: +maxAt.toFixed(2), maxSeamOffset: +maxRaw.toFixed(2), gripped: off, bad };
    } finally { clearAll(); sim.dispose(); }
  },

  // the vol III poses solve to finite joints on a real body; the air poses add no height of their own (the sim's p.z
  // is the jump) unless opts.h asks for an arch
  poses3: async () => {
    const sim = await makeSim({ mode: 'practice', seed: 2 });
    try {
      const p = sim.you;
      sim.run(0.3, null, NO_STOP);
      const bad = [], lift = {}, arch = {};
      const front = () => ({ x: p.pos.x + Math.cos(p.bodyFacing) * 4, y: p.pos.y + Math.sin(p.bodyFacing) * 4, z: 10 });
      for (const name of POSES3) {
        for (const h of [undefined, 3]) {
          const hd = pose(p, name, 1, { at: front(), h });
          tickPoses(0.5, 0.5, sim.world.athletes); beginRenderFrame();
          const r = rigFor(p);
          const fin = r !== p && ['head', 'hipC'].every((k) => Number.isFinite(r.J[k]?.x) && Number.isFinite(r.J[k]?.z)) && Number.isFinite(r.J.hand?.[1]?.x) && (!r.ball || Number.isFinite(r.ball.z));
          if (!fin) bad.push(name);
          (h ? arch : lift)[name] = +((r.z || 0) - (p.z || 0)).toFixed(2);
          hd.stop(true); clearAll();
        }
      }
      const noFake = Object.values(lift).every((v) => Math.abs(v) < 0.05);
      const archOk = AIR_POSES3.filter((n) => POSES3.includes(n)).every((n) => arch[n] > 1);
      return { ok: !bad.length && noFake && archOk, bad, lift, arch };
    } finally { clearAll(); sim.dispose(); }
  },

  // the four Awakening scenes draw at every setting; Star's never fills the frame opaque (the court shows through);
  // no vol III art draws a face or an eye close-up
  scenes3: async () => {
    const H = await import('../anim/hd/index.js');
    const core = await import('../anim/hd/core.js');
    core.setCanvasFactory((w, h) => stubCanvas(w, h));
    const me = body('ME', 30, 25);
    const out = {}, opaque = {};
    for (const v of [{}, { rm: true }, { rf: true }, { q: 'low' }]) {
      const st = { reducedMotion: !!v.rm, reducedFlash: !!v.rf, quality: v.q || 'high', shake: true };
      for (const id of Object.keys(T3.AWAKEN3)) {
        const def = T3.awakening3(id, me), name = def.name, sc = H.sceneFor(name);
        if (!sc) return { ok: false, why: `no scene ${name}` };
        const cv = fullStub(name, opaque), g = cv.getContext('2d'), O = { W: 480, H: 270, s: 1, game: stubCanvas(480, 270), cv, g };
        const shots = def.events.map((e) => ({ ...e, who: me }));
        let n = 0;
        for (let t = 0; t <= def.dur + 1e-6; t += 0.04) {
          for (const hold of [true, false]) { const R = H.makeR(g, O, { v: def, name, t, dur: def.dur, shots, who: me, cast: { self: me }, hold, kind: 'tl' }, st); g.save(); sc.draw(R); g.restore(); n++; }
        }
        out[`${id}${JSON.stringify(v)}`] = n;
      }
    }
    const src = readFileSync(new URL('../anim/hd/scenes3.js', import.meta.url), 'utf8');
    const faceFree = !/eyeCloseUp|eyeSlit|eyeMode|view: '(front|3q|side)'/.test(src);
    const names = H.sceneNames();
    const listed = Object.values(T3.AWAKEN3).every((a) => names.includes(a.cine));
    return { ok: Object.values(out).every((n) => n > 100) && !(opaque['star.brightestStar'] > 0) && (opaque['gold.differentLevel'] > 0) && faceFree && listed, opaque, faceFree, listed, scenes: names.length };
  },

  // pose variation: deterministic per athlete and key, and it does vary between athletes
  vary: () => {
    const ps = ['A', 'B', 'C', 'D', 'E', 'F'].map((n, i) => body(n, i, 0));
    const a1 = JSON.stringify(vary(ps[0], 'cross')), a2 = JSON.stringify(vary(ps[0], 'cross'));
    const all = new Set(ps.map((p) => JSON.stringify(vary(p, 'cross'))));
    const v = varied(ps[1], 'dunk', 1, { side: 1 });
    return { ok: a1 === a2 && all.size > 1 && v.dur > 0.7 && v.dur < 1.3 && v.opts.side != null, distinct: all.size, sample: JSON.parse(a1), varied: v };
  },
};

// a stub canvas that counts opaque full-frame fills (a plain colour over the whole 480x270)
function fullStub(name, opaque) {
  const cv = stubCanvas(480, 270), g = cv.getContext('2d');
  const proxy = new Proxy(g, {
    get(o, k) {
      if (k === 'fillRect') return (x, y, w, h) => { const fs = o.fillStyle; if (typeof fs === 'string' && fs[0] === '#' && x <= 0 && y <= 0 && w >= 480 && h >= 270 && (o.globalAlpha ?? 1) >= 1) opaque[name] = (opaque[name] || 0) + 1; };
      return o[k];
    },
    set(o, k, v) { o[k] = v; return true; },
  });
  cv.getContext = () => proxy;
  return cv;
}
