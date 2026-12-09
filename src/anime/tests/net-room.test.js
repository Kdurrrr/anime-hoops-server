// The room (directive 09, A03; net/room.js): an authority and its replicas, each in its own realm (worker_threads,
// tests/net-host.js: dmath installed first, as on the server and the page), agree bit for bit - hash every second -
// with two humans' scripted input, takeovers and handbacks, a joiner fast-forwarding mid-match and a super cinematic
// held for the same number of ticks everywhere, even on a replica whose presentation tries to freeze or pause it.
// Different seeds and configs do NOT agree (the hash sees them).
import { Worker } from 'node:worker_threads';
import { ticksOf, awakenHoldOf } from '../net/hold.js';
import { loadStyles, STYLE_IDS } from '../styles/index.js';
import { getStyle } from '../core/style.js';
import { decodeFrame } from '../net/frame.js';

function job(j, { dmath = true } = {}) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./net-host.js', import.meta.url), { workerData: { dmath } });
    w.on('message', (m) => {
      if (m.ready) { w.postMessage({ id: 1, job: j }); return; }
      w.terminate();
      if (m.ok) resolve(m.result); else reject(new Error(m.error));
    });
    w.on('error', (e) => { w.terminate(); reject(e); });
  });
}
const firstDiff = (a, b) => { const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) if (!a[i] || !b[i] || a[i][0] !== b[i][0] || a[i][1] !== b[i][1]) return i; return -1; };
const r3 = (v) => +(+v).toFixed(3);

// one 3v3 authority run shared by the tests below: 60 s, humans on seats 0 and 3, seat 1 taken over by a human at
// 20 s and handed back to the AI at 40 s
const CFG3 = { mode: '3v3', seed: 3, humans: [0, 3] };
const CONTROLS3 = [{ tick: 1200, slot: 1, kind: 'human' }, { tick: 2400, slot: 1, kind: 'ai' }];
let A3 = null;
const author3 = () => (A3 ||= job({ kind: 'author', cfg: CFG3, ticks: 3600, script: 'two', controls: CONTROLS3 }));

export const tests = {
  // the public surface the server (A02) drives: produce(Map slot -> bytes) + apply on the authority, tick +1 per
  // apply, seat controllers published at apply, a missing human frame idle, view() small, STYLE_IDS, the policy
  contract: async () => {
    const C = await job({ kind: 'contract' });
    const bad = Object.entries(C).filter(([k, v]) => v === false).map(([k]) => k);
    return { ok: bad.length === 0, bad, viewBytes: C.viewBytes };
  },
  // 3v3, 60 s: the replica (with a page's presentation trying to freeze / pause it) matches every second
  sync3v3: async () => {
    const A = await author3();
    const B = await job({ kind: 'replica', cfg: CFG3, frames: A.frames, presentation: true });
    const d = firstDiff(A.hashes, B.hashes);
    return {
      ok: d < 0 && A.hashes.length === 60 && B.ticks === 3600 && !Object.keys(A.stats.leaks).length && A.stats.aiErrors === 0 && !A.stats.errors.length && !B.errors.length,
      firstDiff: d, hashes: A.hashes.length, score: A.stats.score, replicaScore: B.score, msPerTick: r3(A.stats.msPerTick), replicaMsPerTick: r3(B.applyMs),
      bytesPerTick: r3(A.stats.bytesPerTick), maxBytes: A.stats.maxBytes, viewBytes: A.stats.viewBytes, byOp: A.stats.byOp,
    };
  },
  // 2v2, 60 s, humans on seats 0 and 2
  sync2v2: async () => {
    const cfg = { mode: '2v2', seed: 5, humans: [0, 2] };
    const A = await job({ kind: 'author', cfg, ticks: 3600, script: 'two' });
    const B = await job({ kind: 'replica', cfg, frames: A.frames });
    const d = firstDiff(A.hashes, B.hashes);
    return { ok: d < 0 && A.hashes.length === 60 && !Object.keys(A.stats.leaks).length && !B.errors.length, firstDiff: d, score: A.stats.score, bytesPerTick: r3(A.stats.bytesPerTick), msPerTick: r3(A.stats.msPerTick) };
  },
  // a takeover (AI -> human) and a handback (human -> AI) mid-match: each a roster event in one tick frame, at a safe
  // point, seen on the replica at exactly the same tick; the score and the possession don't move with it
  takeoverHandback: async () => {
    const A = await author3();
    const B = await job({ kind: 'replica', cfg: CFG3, frames: A.frames });
    const seat1 = A.events.filter((e) => e[1] === 1), rep1 = B.events.filter((e) => e[1] === 1);
    const ctl = seat1.filter((e) => e[2] === 'human' || e[2] === 'ai');
    const inFrames = [];
    A.frames.forEach((f, i) => { if (f[6] & 2) inFrames.push([i, decodeFrame(f, { nSeats: 6 }).events.map((e) => `${e.slot}:${e.controller}`).join()]); });
    const untouched = ctl.every((e) => e[3].score.join() === e[4].score.join() && e[3].poss === e[4].poss && Math.abs(e[3].clock - e[4].clock) < 0.02);
    return {
      ok: ctl.length === 2 && ctl[0][2] === 'human' && ctl[1][2] === 'ai' && ctl[0][0] >= 1200 && ctl[1][0] >= 2400 && ctl[1][0] < 3000 && untouched
        && JSON.stringify(seat1.map((e) => e.slice(0, 3))) === JSON.stringify(rep1.map((e) => e.slice(0, 3))) && inFrames.length === 2,
      events: ctl.map((e) => e.slice(0, 3)), waitedTicks: ctl.map((e, i) => e[0] - CONTROLS3[i].tick), inFrames, untouched,
    };
  },
  // a dropped human (directive 09 s.9-10): his seat goes to 'recovery' - the AI plays it in its withholding mode, the
  // tape carries it like any AI seat - then to plain 'ai' when the grace ends, and back to him when he returns. The
  // athlete keeps moving through all of it, nothing resets, every replica agrees every second
  recoveryPlays: async () => {
    const cfg = { mode: '3v3', seed: 7, humans: [0, 3] };
    const controls = [{ tick: 600, slot: 0, kind: 'recovery' }, { tick: 1500, slot: 0, kind: 'ai' }, { tick: 2100, slot: 0, kind: 'human' }];
    const A = await job({ kind: 'author', cfg, ticks: 3000, script: 'two', controls, track: [0] });
    const B = await job({ kind: 'replica', cfg, frames: A.frames });
    const J = await job({ kind: 'replica', cfg, frames: A.frames, joinAt: 1200 });
    const d = firstDiff(A.hashes, B.hashes), dj = firstDiff(A.hashes.filter((h) => h[0] >= 1200), J.hashes);
    const ev = A.events.filter((e) => e[1] === 0 && e[2] !== 'cinematic').map((e) => e.slice(0, 3));
    // the tape: in the recovery ticks seat 0's frames are AI frames (not idle ones)
    const kinds = {};
    const at = (name) => ev.find((e) => e[2] === name)?.[0] ?? Infinity;
    A.frames.forEach((f, i) => { if (f[6] & 1) return; const k = decodeFrame(f, { nSeats: null }).seats[0].kind; const span = i >= at('human') ? 'back' : i >= at('ai') ? 'ai' : i >= at('recovery') ? 'recovery' : 'human0'; (kinds[span] ||= {})[k] = (kinds[span][k] || 0) + 1; });
    const untouched = A.events.filter((e) => e[1] === 0 && e[2] !== 'cinematic').every((e) => e[3].score.join() === e[4].score.join() && e[3].poss === e[4].poss && Math.abs(e[3].clock - e[4].clock) < 0.02);
    const T = A.track[0];
    return {
      ok: d < 0 && dj < 0 && ev.map((e) => e[2]).join() === 'recovery,ai,human' && Object.keys(kinds.recovery || {}).join() === 'ai' && Object.keys(kinds.ai || {}).join() === 'ai'
        && Object.keys(kinds.back || {}).join() === 'human' && untouched && T.byBase.recovery > 30 && !A.stats.errors.length && !B.errors.length && !J.errors.length && A.rosterCheck.length === 0,
      firstDiff: d, joinerDiff: dj, events: ev, kinds, untouched, pathFt: Object.fromEntries(Object.entries(T.byBase).map(([k, v]) => [k, r3(v)])), ballTicks: T.ball, rosterCheck: A.rosterCheck,
    };
  },
  // live 2v2 -> 3v3 (directive 09 s.11): a 'resize' event in one tick frame; each new athlete comes on at the roster's
  // safe moment, on the same tick on every replica; the score, the clock and the possession don't move with it; a
  // joiner replaying the log ends at the same hash
  resizeLive: async () => {
    // (the Styles pinned, as in cinematicHold: every new Style changes what a seed deals; with vol IV's Referee dealt a
    // basket landed on the very tick the grow applied, so the score moved across it)
    const cfg = { mode: '2v2', seed: 5, humans: [0, 2], styles: { home: ['giant', 'phantom', 'ace'], away: ['star', 'gold', 'thief'] } };
    const controls = [{ tick: 600, kind: 'resize', size: 3 }];
    const A = await job({ kind: 'author', cfg, ticks: 3000, script: 'two', controls });
    const B = await job({ kind: 'replica', cfg, frames: A.frames });
    const J = await job({ kind: 'replica', cfg, frames: A.frames, joinAt: 1800 });
    const d = firstDiff(A.hashes, B.hashes), dj = firstDiff(A.hashes.filter((h) => h[0] >= 1800), J.hashes);
    const evFrames = [];
    A.frames.forEach((f, i) => { if (f[6] & 2) { const e = decodeFrame(f, { nSeats: null }).events.filter((x) => x.type === 'resize'); if (e.length) evFrames.push([i, e[0].size]); } });
    const untouched = A.sizeLog.every((e) => e[2].score.join() === e[3].score.join() && e[2].poss === e[3].poss && Math.abs(e[2].clock - e[3].clock) < 0.02 && e[2].state === e[3].state);
    const teams = [0, 1].map((t) => A.seats.filter((x) => x.team === t).length);
    return {
      ok: d < 0 && dj < 0 && evFrames.length === 1 && evFrames[0][0] === 600 && A.seats.length === 6 && teams.join() === '3,3' && A.teamSize === 3 && B.seats.length === 6 && J.seats.length === 6
        && JSON.stringify(A.sizeLog.map((e) => e.slice(0, 2))) === JSON.stringify(B.sizeLog) && untouched && A.seats.every((x) => !!x.styleId) && JSON.stringify(A.seats) === JSON.stringify(B.seats)
        && !A.stats.errors.length && !B.errors.length && !J.errors.length && A.stats.aiErrors === 0 && A.rosterCheck.length === 0,
      firstDiff: d, joinerDiff: dj, evFrames, sizeLog: A.sizeLog.map((e) => e.slice(0, 2)), waitedTicks: A.sizeLog.map((e) => e[0] - 600), untouched, seats: A.seats.map((x) => `${x.slot}:${x.team}:${x.pos}:${x.styleId}`), score: A.stats.score, errors: [...A.stats.errors, ...B.errors, ...J.errors].slice(0, 4), rosterCheck: A.rosterCheck,
    };
  },
  // a joiner at 40 s: fast-forwards the log in slices (progress reported), then follows live and matches
  joiner: async () => {
    const A = await author3();
    const B = await job({ kind: 'replica', cfg: CFG3, frames: A.frames, joinAt: 2400, perSlice: 600 });
    const after = A.hashes.filter((h) => h[0] >= 2400);
    const d = firstDiff(after, B.hashes);
    return {
      ok: d < 0 && B.hashes.length === after.length && B.progress.length === 4 && B.progress[3][0] === 2400 && B.ticks === 3600,
      firstDiff: d, progress: B.progress, ffMs: Math.round(B.ffMs), ffSpeed: `${r3(40 / (B.ffMs / 1000))}x real time`,
    };
  },
  // a super cinematic: seat 0's Awakening meter is filled at 15 s and it presses G - the room holds for the Style's
  // authored cinematic length in ticks (the sim doesn't step), the same ticks on the replica, presentation regardless
  cinematicHold: async () => {
    // (the styles pinned to seed 3's deal from before vol IV: seat 0 is Flash, whose Awakening needs no ball)
    const cfg = { mode: '3v3', seed: 3, humans: [0, 3], styles: { home: ['flash', 'emperor', 'copycat'], away: ['giant', 'phantom', 'ace'] } };
    const pokes = [{ tick: 900, slot: 0, what: 'awaken' }];
    const A = await job({ kind: 'author', cfg, ticks: 1500, script: 'awaken', pokes });
    const B = await job({ kind: 'replica', cfg, frames: A.frames, pokes, presentation: true });
    // (the room's own rule: the table, else the Style's awakening.hold - vol IV - else the default)
    await loadStyles();
    const h = A.holdList[0] || null, S = h ? STYLE_IDS.map((id) => getStyle(id)).find((x) => x?.awakening?.cine === h.name) : null;
    const want = h ? ticksOf(awakenHoldOf(h.name, S)) : null;
    const d = firstDiff(A.hashes, B.hashes);
    return {
      ok: !!h && h.kind === 'awaken' && h.total === want && A.holdTicks >= Math.min(want, 1500 - h.start) && A.holdTicks === B.holdTicks && JSON.stringify(A.holdList) === JSON.stringify(B.holdList) && B.ticks === 1500 && d < 0,
      hold: h, ticks: want, holdTicks: [A.holdTicks, B.holdTicks], firstDiff: d,
    };
  },
  // different seeds / configs do NOT match: another seed's sim hashes differently from the first second; a replica
  // built with the wrong seed or styles disagrees (hash) and one with the wrong mode refuses the frames
  mismatch: async () => {
    const A = await author3();
    const short = A.frames.slice(0, 600);
    const other = await job({ kind: 'author', cfg: { ...CFG3, seed: 4 }, ticks: 120, script: 'two' });
    const wrongSeed = await job({ kind: 'replica', cfg: { ...CFG3, seed: 4 }, frames: short }).catch((e) => ({ threw: String(e.message).split('\n')[0] }));
    const styles = { home: ['flash', 'flash', 'flash'], away: ['giant', 'giant', 'giant'] };
    const wrongStyles = await job({ kind: 'replica', cfg: { ...CFG3, styles }, frames: short }).catch((e) => ({ threw: String(e.message).split('\n')[0] }));
    const wrongMode = await job({ kind: 'replica', cfg: { ...CFG3, mode: '2v2' }, frames: short }).catch((e) => ({ threw: String(e.message).split('\n')[0] }));
    const differs = (R) => !!R.threw || firstDiff(A.hashes.slice(0, 10), R.hashes) >= 0;
    return {
      ok: other.hashes[0][1] !== A.hashes[0][1] && differs(wrongSeed) && differs(wrongStyles) && !!wrongMode.threw,
      seeds: [A.hashes[0][1], other.hashes[0][1]], wrongSeed: wrongSeed.threw || `diverged at ${firstDiff(A.hashes.slice(0, 10), wrongSeed.hashes)} s`,
      wrongStyles: wrongStyles.threw || `diverged at ${firstDiff(A.hashes.slice(0, 10), wrongStyles.hashes)} s`, wrongMode: wrongMode.threw,
    };
  },
  // the arena walls stay in the collision grid for the room that steps: after room.enter() (a page attaching its
  // presentation), after another room in the same realm is created or disposed (a page's next game, a resync). Without
  // them a body runs through the wall on that side only - the desync the first browser session showed.
  async wallsStay() {
    const r = await job({ kind: 'walls' });
    return { ok: r.created && r.stepped && r.afterEnter && r.afterOtherDisposed && r.withOtherAlive && r.otherAlive, ...r };
  },
  // a long session with everything pressed: three humans (every key, the mouse, the Copycat menu's digits), awakenings
  // for all of them, all the timeline Styles - the authority and a replica agree after every tick
  async longSessionEveryTick() {
    const cfg = { mode: '3v3', seed: 77123, styles: { home: ['emperor', 'phantom', 'flash'], away: ['copycat', 'sniper', 'lock'] }, difficulty: 'normal', humans: [0, 1, 3] };
    const pokes = []; for (let t = 600; t < 4200; t += 600) for (const s of cfg.humans) pokes.push({ tick: t + s * 97, slot: s, what: 'awaken' });
    const A = await job({ kind: 'author', cfg, ticks: 4200, script: 'hunt', pokes, hashEvery: 1 });
    const B = await job({ kind: 'replica', cfg, frames: A.frames, pokes, hashEvery: 1 });
    let same = 0, first = null;
    for (let i = 0; i < A.hashes.length; i++) { if (B.hashes[i] && B.hashes[i][1] === A.hashes[i][1]) same++; else { first = A.hashes[i][0]; break; } }
    return { ok: first == null && same === 4200 && A.holds >= 2 && B.holds === A.holds, same, first, holds: A.holds, kinds: [...new Set(A.holdList.map((h) => h.name))] };
  },
};
