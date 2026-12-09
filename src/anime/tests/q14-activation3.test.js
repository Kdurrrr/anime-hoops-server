// Request 14 s.16-17, the third activation pass (independent review r2, docs/anime/core.md "Activation and targeting"):
//   cineKeys          the ability keys' presses get past a cinematic's key capture (anim/cine.js), the others don't
//   pausedPress       a press while the game is paused is answered: refused with the slot's ability and its text
//                     (no longer quiet), or held in the last CINE_TAIL s and fired when the pause ends
//   roomHoldPresses   multiplayer: C tapped through an Awakening hold is answered IN the hold ticks (refused early,
//                     held at the end, fired after), the same events and hashes on the authority and a replica
//   landingWait       QUICK's Dash / ACE's Instinct Dash / SILVER's Skyhand / AIR's Freeze pressed mid-jump wait for
//                     the landing (bounded: LANDING_WAIT) and fire
//   busyWait          a press early in a crossover waits for its end (play matrix cell B, bounded: BUSY_WAIT)
//   targetLostRefund  a limited-use move whose target left before the resolve keeps its use; a real miss does not
//   chrolloSecond     CREATOR'S DRIBBLE's second use runs with nobody near (stuns nobody)
//   spiritShotBand    ECLIPSE's Spirit Shot from 16 ft (the 3-point family's band), not from 15
//   node tools/anime-test.mjs q14-activation3
import { Worker } from 'node:worker_threads';
import { makeSim } from './harness.js';
import { registerAbility, getAbility, CINE_TAIL, LANDING_WAIT, BUSY_WAIT } from '../core/ability.js';
import { registerStyle } from '../core/style.js';
import { ACT } from '../play/contracts.js';
import { playCine, stopCine, onKeyCapture, cinePlaying } from '../anim/cine.js';
import '../styles/quick/index.js';
import '../styles/ace/index.js';
import '../styles/silver/index.js';
import '../styles/air/index.js';
import '../styles/chrollo/index.js';
import '../styles/eclipse/index.js';
import { SPIRIT } from '../styles/eclipse/config.js';

const NO_STOP = { stopAtOver: false };
const ACQ = 0.16;                     // (more than the plain 0.15 s press buffer: the press outlived it)
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);

// ---------------------------------------------------------------- a small hidden test Style
let lose = null;
registerAbility({
  id: 'q14c.once', name: 'Q14C ONCE', kind: 'base', cooldown: 0, uses: 1, whiff: 'full',
  target: { kind: 'none' }, phases: [['go', 0.2]], resolveAt: { phase: 'go', at: 0.5 },
  resolve() { return lose === 'lost' ? { ok: false, reason: 'gone' } : lose === 'miss' ? { ok: false, reason: 'missed' } : { ok: true }; },
});
registerAbility({ id: 'q14c.tap', name: 'Q14C TAP', kind: 'base', cooldown: 4, target: { kind: 'none' }, phases: [['go', 0.1]] });
registerStyle({ id: 'q14ctest', name: 'Q14C', hidden: true, slots: { a1: 'q14c.tap', a2: 'q14c.once' } });

function listen(L, types) {
  const got = [];
  const offs = types.map((ty) => L.bus.on(ty, (e) => got.push({ type: ty, t: r3(L.now()), reason: e.reason, text: e.text, state: e.state, id: e.ab?.id ?? e.abId ?? null, quiet: !!e.quiet, useKept: !!e.useKept })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
async function court({ style, seed = 14, ball = false, D = 24 } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: () => ({ hold: true }) } });
  if (!sim.layer.play) sim.layer.play = sim.play;
  const p = sim.you; p.animeTeam = 0;
  try {
    if (!ball && p.ball) { sim.play.ball.loose(p, {}); for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1); }
    const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y, f = Math.atan2(c.y - y, c.x - x);
    sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
    p.facing = p.bodyFacing = f; p.vel.x = p.vel.y = 0;
    if (ball && !p.ball && !sim.world.athletes.some((a) => a.ball)) sim.play.ball.restart(p, {});
    sim.run(0.3, null, NO_STOP);
    return await fn({ sim, p, L: sim.layer, at: { x, y, f, c } });
  } finally { sim.dispose(); lose = null; }
}
const addOpp = (sim, x, y) => { const q = sim.add({ name: 'O', x, y, brain: 'idle' }); q.animeTeam = 1; sim.layer.engine.blink(q, x, y, { anywhere: true, stop: true }); return q; };
function job(j) {
  return new Promise((res, rej) => {
    const w = new Worker(new URL('./net-host.js', import.meta.url), { workerData: { dmath: true } });
    w.on('message', (m) => {
      if (m.ready) { w.postMessage({ id: 1, job: j }); return; }
      if (m.id !== 1) return;
      w.terminate();
      if (m.ok) res(m.result); else rej(new Error(m.error));
    });
    w.on('error', (e) => { w.terminate(); rej(e); });
  });
}

export const tests = {
  // the capture listener: an ability key's press goes on (not stopped) both inside the minimum skip time and as a
  // skip; a movement key, Space and Enter are still swallowed; a key repeat is swallowed
  cineKeys() {
    const ev = (code, repeat = false) => { const e = { code, repeat, stopped: false, preventDefault() {}, stopImmediatePropagation() { e.stopped = true; } }; return e; };
    const c = playCine({ name: 'q14c', dur: 3, shots: [] });
    const out = {};
    for (const k of ['KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG', 'KeyW', 'KeyK', 'Space', 'Enter']) { const e = ev(k); onKeyCapture(e); out[k] = e.stopped ? 'swallowed' : 'passed'; }
    const rep = ev('KeyC', true); onKeyCapture(rep);
    const early = !!cinePlaying();
    c.t = 1;                                    // (past minSkip: C skips it, and still passes)
    const sk = ev('KeyC'); onKeyCapture(sk);
    const skipped = !cinePlaying() && !sk.stopped;
    stopCine('test');
    const ok = ['KeyC', 'KeyV', 'KeyB', 'KeyT', 'KeyG'].every((k) => out[k] === 'passed') && ['KeyW', 'KeyK', 'Space', 'Enter'].every((k) => out[k] === 'swallowed') && rep.stopped && early && skipped;
    return { ok, keys: out, repeatSwallowed: rep.stopped, stillPlayingAfterEarlyPresses: early, skipAndPass: skipped };
  },

  // a press while paused answers on the slot (its ability on the event - the Style's fizzle plays - not quiet), one
  // in the tail is held and fires when the pause ends; pausedPress with an explicit `left` (the room's hold) agrees
  async pausedPress() {
    return court({ style: 'q14ctest' }, async ({ sim, p, L }) => {
      let paused = true, left = 2.5;
      L.paused = () => paused; L.pausedLeft = () => left;
      const ev = listen(L, ['ability:fail', 'ability:buffer', 'ability:start']);
      const early = L.activate(p, 'a1', { buffer: true });
      const f = ev.find((e) => e.type === 'ability:fail');
      const slotText = L.state(p).slots.a1?.lastFail?.text ?? null;
      left = CINE_TAIL - 0.1;
      const tail = L.activate(p, 'a1', { buffer: true });
      paused = false;
      sim.run(0.05, null, NO_STOP);
      const fired = ev.some((e) => e.type === 'ability:start' && e.id === 'q14c.tap');
      L.dev.resetCooldowns?.(p);
      sim.run(0.3, null, NO_STOP);
      // the room's form: explicit seconds left, the layer not paused
      const ev2 = listen(L, ['ability:fail', 'ability:buffer']);
      const far = L.pausedPress(p, 'a1', { buffer: true }, 3);
      const near = L.pausedPress(p, 'a1', { buffer: true }, 0.2);
      ev2.off(); ev.off();
      const ok = !early.ok && !early.buffered && f && !f.quiet && f.id === 'q14c.tap' && f.text === 'in a cinematic' && slotText === 'in a cinematic'
        && tail.buffered && fired && !far.buffered && near.buffered && ev2.some((e) => e.type === 'ability:fail' && e.reason === 'cinematic') && ev2.some((e) => e.state === 'buffered');
      return { ok, early: { reason: early.reason, text: f?.text, id: f?.id, quiet: f?.quiet }, slotText, tail: !!tail.buffered, fired, room: { far: !!far.buffered, near: !!near.buffered } };
    });
  },

  // multiplayer: seat 0 (FLASH) awakens at ~15 s and taps C every 9 ticks. Every C tapped in a hold tick is answered
  // in that tick (refused 'cinematic', or held in the hold's last CINE_TAIL s), a held one fires after the hold, and
  // the replica (with a page's presentation pausing its layer) records the same answers and hashes
  async roomHoldPresses() {
    const cfg = { mode: '3v3', seed: 3, humans: [0, 3], styles: { home: ['flash', 'emperor', 'copycat'], away: ['giant', 'phantom', 'ace'] } };
    const pokes = [{ tick: 900, slot: 0, what: 'awaken' }];
    const watch = ['ability:fail', 'ability:buffer', 'ability:start'];
    const A = await job({ kind: 'author', cfg, ticks: 1400, script: 'awakenPress', pokes, watch, hashEvery: 30 });
    const B = await job({ kind: 'replica', cfg, frames: A.frames, pokes, watch, presentation: true, hashEvery: 30 });
    const h = A.holdList[0];
    const inHold = (t) => h && t >= h.start && t < h.start + h.total;
    const taps = []; for (let t = h ? h.start : 0; h && t < h.start + h.total; t++) if (t % 9 === 4) taps.push(t);
    const mine = A.watched.filter((w) => w[2] === 0 && w[3] === 'a1');
    const answers = taps.map((t) => { const e = mine.filter((w) => w[0] === t); return { t, left: h.start + h.total - 1 - t, said: e.map((w) => `${w[1].split(':')[1]}${w[5] ? '/' + w[5] : ''} ${w[4] ?? ''}`.trim()) }; });
    const unanswered = answers.filter((a) => !a.said.length);
    const refusedEarly = answers.filter((a) => a.left / 60 > CINE_TAIL + 0.02).every((a) => a.said.some((s) => s.startsWith('fail') && s.includes('cinematic')));
    const heldLate = answers.filter((a) => a.left / 60 < CINE_TAIL - 0.02).every((a) => a.said.some((s) => s.startsWith('buffer/buffered')));
    const after = h ? mine.filter((w) => w[0] >= h.start + h.total - 1 && w[0] <= h.start + h.total + 30).map((w) => `${w[0] - h.start - h.total} ${w[1].split(':')[1]}${w[5] ? '/' + w[5] : ''} ${w[4] ?? ''}`) : [];
    const firedAfter = after.some((s) => / (buffer\/fired|buffer\/dropped|start)/.test(s));
    const sameAnswers = JSON.stringify(A.watched) === JSON.stringify(B.watched);
    const sameHash = A.hashes.length === B.hashes.length && A.hashes.every((x, i) => x[1] === B.hashes[i][1]);
    const ok = !!h && taps.length > 10 && !unanswered.length && refusedEarly && heldLate && firedAfter && sameAnswers && sameHash && !inHold(-1);
    return { ok, hold: h, taps: taps.length, unanswered: unanswered.slice(0, 3), refusedEarly, heldLate, after, sameAnswers, sameHash, sample: answers.slice(-5), errors: [A.stats.errors, B.errors] };
  },

  // pressed 0.15 s into a jump (the press used to drop after 0.3 s, before the landing): each waits for the landing
  // and fires (or opens its window: AIR's Freeze), within LANDING_WAIT of the press
  async landingWait() {
    const out = {};
    for (const [style, slot, id] of [['quick', 'a1', 'quick.dash'], ['ace', 'a1', 'ace.instinct'], ['silver', 'a1', 'silver.skyhand'], ['air', 'a2', 'air.freeze']]) {
      out[id] = await court({ style }, async ({ sim, p, L }) => {
        const q = addOpp(sim, p.pos.x + 14, p.pos.y + 6);
        const S = L.state(p).slots;
        const sl = Object.keys(S).find((k) => S[k]?.id === id) || slot;
        const ev = listen(L, ['ability:fail', 'ability:buffer', 'ability:start', 'ability:window']);
        sim.play.input.press(p, ACT.JUMP, {});
        let t0 = null, r = null, landT = null;
        sim.run(1.6, () => {
          const air = !p.grounded || (p.z || 0) > 0.05;
          if (r == null && air && t0 == null) t0 = L.now();
          if (r == null && t0 != null && L.now() - t0 >= 0.15) r = L.activate(p, sl, { buffer: true });
          if (r && landT == null && p.grounded && !(p.z > 0.05)) landT = L.now();
        }, NO_STOP);
        ev.off();
        void q;
        const go = ev.find((e) => (e.type === 'ability:start' && e.id === id) || (e.type === 'ability:buffer' && e.state === 'fired') || (e.type === 'ability:window' && e.state === 'open'));
        const drop = ev.find((e) => e.type === 'ability:buffer' && e.state === 'dropped');
        return { slot: sl, pressed: !!r, buffered: !!r?.buffered, reason: r?.reason, landAfter: landT != null && t0 != null ? r3(landT - t0 - 0.15) : null, ran: !!go, at: go ? r3(go.t - (t0 + 0.15)) : null, dropped: drop ? drop.reason : null };
      });
    }
    const ok = Object.values(out).every((x) => x.pressed && x.buffered && x.ran && !x.dropped && x.at <= LANDING_WAIT + 0.05) && Object.values(out).some((x) => x.at > 0.3);
    return { ok, out, LANDING_WAIT };
  },

  // a press 0.15 s into a crossover (play matrix 'dribble.active.*' = B) waits for the burst to end and fires
  async busyWait() {
    return court({ style: 'ace', ball: true }, async ({ sim, p, L }) => {
      const id = 'ace.fade', S = L.state(p).slots, sl = Object.keys(S).find((k) => S[k]?.id === id);
      const ev = listen(L, ['ability:fail', 'ability:buffer', 'ability:start']);
      const d = sim.play.input.press(p, ACT.DRIBBLE, { dir: 'left' });
      let t0 = null, r = null, wait = null;
      sim.run(1.2, () => {
        const run = sim.play.actions.current(p);
        if (t0 == null && run && /dribble/.test(run.id)) t0 = L.now();
        if (r == null && t0 != null && L.now() - t0 >= 0.15) { wait = sim.play.actions.waitLeft(p, 'ability:' + id); r = L.activate(p, sl, { buffer: true }); }
      }, NO_STOP);
      ev.off();
      const go = ev.find((e) => (e.type === 'ability:start' && e.id === id));
      const drop = ev.find((e) => e.type === 'ability:buffer' && e.state === 'dropped');
      const ok = !!t0 && !!r && r.buffered && r.reason === 'busy' && wait > 0 && !!go && !drop && go.t - (t0 + 0.15) > ACQ && go.t - (t0 + 0.15) <= BUSY_WAIT + 0.02;
      return { ok, id, slot: sl, dribble: !!d, pressed: !!r, res: r && (r.ok || `${r.reason}${r.buffered ? ' buffered' : ''}`), waitLeft: r3(wait), ran: !!go, after: go && t0 != null ? r3(go.t - t0 - 0.15) : null, dropped: drop?.reason ?? null };
    });
  },

  // a one-use move whose resolve says the target left ('gone') keeps its use ("(use kept)" on the slot); a real
  // miss spends it (whiff 'full'); a limited move with a real target kind re-acquires by default
  async targetLostRefund() {
    const one = (how) => court({ style: 'q14ctest' }, async ({ sim, p, L }) => {
      lose = how;
      const ev = listen(L, ['ability:fail', 'ability:refund']);
      const r = L.activate(p, 'a2', {});
      sim.run(0.4, null, NO_STOP);
      ev.off();
      const st = L.abilities.stateOf(p, getAbility('q14c.once'));
      return { ran: r.ok, uses: st.uses, text: L.state(p).slots.a2?.lastFail?.text ?? null, refund: ev.some((e) => e.type === 'ability:refund') };
    });
    const lost = await one('lost'), miss = await one('miss'), hit = await one(null);
    const reacq = ['lock.clamps', 'flash.alreadyWon'].map((id) => getAbility(id)).filter(Boolean).every((a) => a.target.reacquire === true);
    const ok = lost.ran && lost.uses === 1 && lost.refund && /use kept/.test(lost.text || '') && miss.ran && miss.uses === 0 && !miss.refund && hit.uses === 0 && reacq;
    return { ok, lost, miss, hit, reacquireDefault: reacq };
  },

  // CREATOR'S DRIBBLE: the first use, then the second with nobody within 7 ft - it runs (moves him), stuns nobody
  async chrolloSecond() {
    return court({ style: 'chrollo', ball: true }, async ({ sim, p, L }) => {
      const S = L.state(p).slots, sl = Object.keys(S).find((k) => S[k]?.id === 'chrollo.creatorsDribble');
      const ev = listen(L, ['ability:start', 'ability:fail', 'ability:buffer']);
      const a = L.activate(p, sl, {});
      sim.run(0.9, null, NO_STOP);
      if (!p.ball) sim.play.ball.restart(p, {});
      const from = { x: p.pos.x, y: p.pos.y };
      const b = L.activate(p, sl, { buffer: true });
      sim.run(0.6, null, NO_STOP);
      ev.off();
      const starts = ev.filter((e) => e.type === 'ability:start' && e.id === 'chrollo.creatorsDribble').length;
      const moved = r3(Math.hypot(p.pos.x - from.x, p.pos.y - from.y));
      return { ok: a.ok && b.ok && starts === 2 && moved > 3, first: a.ok || a.reason, second: b.ok || b.text || b.reason, starts, moved };
    });
  },

  // SPIRIT SHOT: 16 ft from the rim passes the band check, 15 ft is refused with the arc toast, 31 ft too far
  async spiritShotBand() {
    const at = (D) => court({ style: 'eclipse', ball: true, D }, async ({ p, L }) => {
      L.dev.refill?.(p, 'awaken', 1); L.activate(p, 'awaken', {});
      const ab = getAbility('eclipse.spiritShot');
      const ctx = { p, ab, layer: L, engine: L.engine, data: {}, intent: {}, target: null, now: () => L.now() };
      let r; try { r = ab.check(ctx); } catch (e) { r = 'threw ' + e.message; }
      return r ?? null;
    });
    const r15 = await at(15.2), r16 = await at(16.5), r24 = await at(24), r31 = await at(31);
    const bandOk = (r) => r == null || !/3-point|hoop/i.test(String(r));
    const ok = SPIRIT.minD === 16 && !bandOk(r15) && bandOk(r16) && bandOk(r24) && !bandOk(r31);
    return { ok, minD: SPIRIT.minD, at15: r15, at16: r16, at24: r24, at31: r31 };
  },
};
