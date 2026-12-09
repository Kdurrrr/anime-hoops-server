// ACE on the play layer (directive 10 §6, §20 "ACE"; docs/anime/ace.md): Athletic Drive (no defender, a steal into it
// breaks the stealer's ankles and Ace keeps the ball, the forward knockdown once, the auto-dunk only in a real finishing
// spot), Instinct Dash (off the ball, a real jump mid-dash, a whiff with no target), Athletic Fade's distinct stages,
// 100% Drive (a valid route, an invalid one, the timeout, the paint = 2 once / outside = 0, a disconnect cancels safely),
// Too Easy's context and cleanup, Missile (2 / 3, too far, ordinary blocks can't, ability blocks can), Street Dribbler's
// charge and expiry, the freedom cases, a determinism hash and the no-leak checks. Every test guards the ball's
// integrity every frame.
//   node tools/anime-test.mjs play-ace
import { makeSim } from './harness.js';
import { ACT, EV, PROT, CAUSE } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { P } from '../parity/index.js';
import '../styles/ace/index.js';
import { DRIVE, INSTINCT, FADE, HUNDRED, TOO_EASY, MISSILE, STREET, FORMLESS, STATUS } from '../styles/ace/config.js';
import { zonePool } from '../core/style.js';
import { ScriptedController } from '../../control/scripted.js';

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  got.of = (ty, f = () => true) => got.filter((e) => e.type === ty && f(e));
  return got;
}
// the ball's integrity every frame: one holder at most, one ball, the authority's own check
function guard(sim) {
  const G = { frames: 0, twoHolders: 0, balls: 0, bad: null };
  sim.hooks.frame.push(() => {
    G.frames++;
    const holders = sim.world.athletes.filter((a) => a.ball);
    if (holders.length > 1) G.twoHolders++;
    if (holders.length + sim.balls.filter((b) => !b.heldBy && !b.test).length > 1) G.balls++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = { t: r3(sim.world.time), problems: I.problems.slice(0, 3) };
  });
  G.ok = () => G.twoHolders === 0 && G.balls === 0 && !G.bad && sim.play.integrity.twoHolders === 0;
  G.brief = () => ({ frames: G.frames, twoHolders: G.twoHolders, extraBalls: G.balls, bad: G.bad });
  return G;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
// a practice court with the play layer: you (ACE, team 0) and the listed athletes, in feet from the hoop you attack:
// { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = true, at = { d: 25, s: 0 }, others = [], style = 'ace' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: o.brain || 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.holder = () => pl.holder()?.name ?? null;
    out.rim = () => rimOf(h);
    out.rimD = () => D2(p.pos, rimOf(h));
    out.running = (id) => L.abilities.running(p).some((r) => r.ab.id === id && !r.done);
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP); return r; };
    out.leaks = () => leaks(out);
    return await fn(out);
  } finally { sim.dispose(); }
}
// what must be gone when nothing of Ace's is running: his statuses on anyone, protection windows, reservations, the
// action slot, plan state, follow, block sources of his, body filters are checked by their effects (none to read)
function leaks(o) {
  const { sim, p, L, pl } = o, out = [];
  for (const a of sim.world.athletes) for (const s of a.anime?.statuses || []) if (String(s.source || '').startsWith('ace.') || String(s.id).startsWith('ace.')) out.push(`${a.name}:${s.id}`);
  for (const a of sim.world.athletes) for (const w of a.play?.prot || []) if (String(w.source || '').startsWith('ace.') || String(w.act || '').startsWith('ace.') || String(w.act || '').startsWith('ability:ace.')) out.push(`${a.name}:prot:${w.cat}`);
  if (pl.reserve.list().some((R) => String(R.kind).startsWith('ace.') || R.kind === 'plan')) out.push('reservation');
  if (pl.plan.active()) out.push('plan');
  if (pl.plan.following(p)) out.push('follow');
  if ((p.play?.runs || []).some((r) => !r.done && String(r.id).startsWith('ability:ace.'))) out.push('slot');
  if (L.abilities.running(p).some((r) => r.ab.id.startsWith('ace.') && !r.done)) out.push('run');
  return out;
}
const act = (o, slot, intent = {}) => o.L.activate(o.p, slot, intent);
// a full-court team game (2v2) with every other athlete standing still: Ace gets the ball and a spot; `own` = feet
// behind the midline on his own half (positive), or into the attacking half (negative); s = sideways from the rim line
async function team({ seed = 5, mode = '2v2', own = 6, s = 0 } = {}, fn) {
  const sim = await makeSim({ seed, mode, play: true, you: { style: 'ace', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'ace') L.equip(p, 'ace');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    pl.ball.restart(p, { why: 'test' });
    place(sim, p, mid + h.dir * own, c.y + s, h.dir > 0 ? Math.PI : 0);
    // the others: off the lane, on both halves
    const others = sim.world.athletes.filter((a) => a !== p);
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 16 : -16), 0));
    sim.run(0.1, null, NO_STOP);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, G: guard(sim) };
    out.team = m.teamOf(p);
    out.score = () => m.score[out.team];
    out.running = (id) => L.abilities.running(p).some((r) => r.ab.id === id && !r.done);
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.6, null, NO_STOP); return r; };
    out.leaks = () => leaks(out);
    out.uses = (id) => L.abilities.stateOf(p, L.abilityDef(id)).uses;
    return await fn(out);
  } finally { sim.dispose(); }
}

export const tests = {
  // ---------------------------------------------------------------- Athletic Drive
  // nobody around: the drive still runs (a movement move), the full length, toward the rim by default, ball kept; no
  // fake ankle or knock event
  async driveNoDefender() {
    return court({ at: { d: 36, s: -18 } }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['ace:drive', EV.ANKLE]);
      const d0 = o.rimD(), x0 = { ...p.pos };
      const r = act(o, 'a1', {});
      let maxV = 0;
      sim.hooks.frame.push(() => { maxV = Math.max(maxV, Math.hypot(p.vel.x, p.vel.y)); });
      sim.run(DRIVE.loose + DRIVE.step + DRIVE.drive + DRIVE.recover + 0.3, null, NO_STOP);
      ev.off();
      const moved = D2(x0, p.pos), d1 = o.rimD();
      const stages = ev.of('ace:drive').map((e) => e.stage);
      const ok = r.ok && moved > 25 && d1 < d0 - 20 && maxV > DRIVE.speed * 0.8 && stages.includes('end')
        && !stages.includes('knock') && !stages.includes('ankle') && ev.of(EV.ANKLE).length === 0 && !o.running('ace.drive') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? 'ok' : r.reason, moved: r3(moved), d0: r3(d0), d1: r3(d1), maxV: r3(maxV), ball: !!p.ball, stages, leaks: o.leaks(), guard: G.brief() };
    });
  },
  // the user's tuning (2026-12-06): a human walks the drive freely - the body goes where the stick points the moment
  // it points there (a full turn-around too), stands when the stick is let go, and the drive keeps running through
  // both (its frames and protection); the AI's drive is unchanged (driveNoDefender)
  async driveFreeSteer() {
    return court({ at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, pl, G } = o;
      // the stick by time into the drive phase: up, then flipped down at 0.15 s, then let go at 0.3 s
      const UP = { x: 0, y: -1 }, DOWN = { x: 0, y: 1 }, NONE = { x: 0, y: 0 };
      let tDrive = null, stick = UP;
      p.ctrl = new ScriptedController(() => ({ dir: stick }));
      pl.input.setHuman(p, () => ({}));
      try {
        const ev = listen(sim, ['ace:drive']);
        const samples = [];
        sim.hooks.frame.push(() => {
          if (tDrive == null && ev.of('ace:drive', (e) => e.stage === 'drive').length) tDrive = sim.play.now();
          if (tDrive == null) return;
          const t = sim.play.now() - tDrive;
          stick = t < 0.15 ? UP : t < 0.3 ? DOWN : NONE;
          samples.push({ t, vx: p.vel.x, vy: p.vel.y, run: o.running('ace.drive') });
        });
        const r = act(o, 'a1', {});
        sim.run(DRIVE.loose + DRIVE.step + DRIVE.drive + DRIVE.recover + 0.5, null, NO_STOP);
        ev.off();
        const last = (t1) => samples.filter((q) => q.t < t1).pop() || {};
        const first = (t0, f) => samples.find((q) => q.t >= t0 && f(q));
        const up = last(0.15), down = last(0.3), still = last(0.45);
        const flipLag = (first(0.15, (q) => q.vy > DRIVE.speed * 0.5)?.t ?? 99) - 0.15;
        const stopLag = (first(0.3, (q) => Math.hypot(q.vx, q.vy) < 0.5)?.t ?? 99) - 0.3;
        const ok = r.ok && up.vy < -DRIVE.speed * 0.5 && down.vy > DRIVE.speed * 0.5 && flipLag <= 0.1
          && Math.hypot(still.vx, still.vy) < 0.5 && stopLag <= 0.1 && still.run && !!p.ball && !o.running('ace.drive') && o.leaks().length === 0 && G.ok();
        return { ok, r: r.ok ? 'ok' : r.reason, up: r3(up.vy), down: r3(down.vy), flipLag: r3(flipLag), still: r3(Math.hypot(still.vx, still.vy)), stopLag: r3(stopLag), runningWhenStill: still.run, ball: !!p.ball, leaks: o.leaks(), guard: G.brief() };
      } finally { pl.input.setHuman(p, null); }
    });
  },
  // a steal into the drive hits DRIBBLE frames: the stealer is ankle-broken, Ace keeps the ball, once per attempt
  async driveStealAnkles() {
    return court({ at: { d: 30, s: -10 }, others: [{ name: 'S', d: 30, s: -7.6 }] }, async (o) => {
      const { sim, p, pl, S, G } = o;
      const ev = listen(sim, ['ace:drive', EV.STEAL, EV.ANKLE]);
      const r = act(o, 'a1', { dir: { x: 0, y: -1 } });          // along the floor, away from S
      sim.run(0.06, null, NO_STOP);
      pl.input.setAim(S, { x: p.pos.x, y: p.pos.y });
      const st = pl.input.press(S, ACT.STEAL, {});
      sim.run(1.6, null, NO_STOP);
      ev.off();
      const steal = ev.of(EV.STEAL, (e) => e.who === S)[0], ank = ev.of('ace:drive', (e) => e.stage === 'ankle')[0];
      const ok = r.ok && st?.ok !== false && steal?.result === 'ankle' && !!ank && ank.victim === S && (S.down || ev.of(EV.ANKLE, (e) => e.who === S).length > 0)
        && o.holder() === p.name && G.ok();
      return { ok, r: r.ok, steal: steal?.result ?? null, ankleEv: !!ank, sDown: !!S.down, holder: o.holder(), guard: G.brief() };
    });
  },
  // the first opponent met in front goes down ONCE (a second one in the lane is not knocked, nobody twice)
  async driveKnockOnce() {
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'A', d: 27, s: 0 }, { name: 'B', d: 17, s: 0.5 }] }, async (o) => {
      const { sim, p, A, B, G } = o;
      const ev = listen(sim, ['ace:drive', EV.ANKLE]);
      const r = act(o, 'a1', {});
      sim.run(DRIVE.loose + DRIVE.step + DRIVE.drive + 0.4, null, NO_STOP);
      ev.off();
      const knocks = ev.of('ace:drive', (e) => e.stage === 'knock' && e.ok);
      const ankA = ev.of(EV.ANKLE, (e) => e.who === A && e.state === 'down').length, ankB = ev.of(EV.ANKLE, (e) => e.who === B && e.state === 'down').length;
      const ok = r.ok && knocks.length === 1 && knocks[0].victim === A && ankA === 1 && ankB === 0 && G.ok();
      return { ok, knocks: knocks.map((k) => k.victim.name), ankA, ankB, ball: !!p.ball, guard: G.brief() };
    });
  },
  // the auto-dunk: only inside the dunk ring, in front of the rim, through the shared dunk (style ace on its source),
  // scoring once; from a drive that never gets there, no dunk and no points
  async driveAutoDunkOnlyNearRim() {
    const near = await court({ at: { d: 26, s: 2 } }, async (o) => {
      const { sim, p, pl, G } = o;
      const ev = listen(sim, ['ace:drive', 'play:dunk.impact', EV.BALL_SCORE]);
      const r = act(o, 'a1', {});
      sim.run(3.2, null, NO_STOP);
      ev.off();
      const dunk = ev.of('ace:drive', (e) => e.stage === 'dunk')[0], imp = ev.of('play:dunk.impact')[0], scores = ev.of(EV.BALL_SCORE);
      const dAt = dunk ? D2(dunk.at, o.rim()) : null;
      return { ok: r.ok && !!dunk && dAt <= DRIVE.autoDunkRange + 0.6 && scores.length === 1 && G.ok(), dunkAt: r3(dAt), impact: imp ? { style: imp.style ?? imp.src?.style ?? null } : null, scores: scores.length, guard: G.brief() };
    });
    const away = await court({ at: { d: 30, s: -20 } }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['ace:drive', EV.BALL_SCORE]);
      const r = act(o, 'a1', { dir: { x: 0, y: 1 } });              // across the floor at 30 ft: never near the rim
      sim.run(3.0, null, NO_STOP);
      ev.off();
      const dunk = ev.of('ace:drive', (e) => e.stage === 'dunk').length, scores = ev.of(EV.BALL_SCORE).length;
      return { ok: r.ok && dunk === 0 && scores === 0 && !!p.ball && G.ok(), dunk, scores, ball: !!p.ball, guard: G.brief() };
    });
    return { ok: near.ok && away.ok, near, away };
  },

  // ---------------------------------------------------------------- Instinct Dash
  // off the ball, a loose ball 20 ft away: the dash reaches it fast (no need to face it), Ace holds it, stage 'reach'
  async instinctChasesLooseBall() {
    return court({ ball: true, at: { d: 22, s: -12 } }, async (o) => {
      const { sim, p, pl, G } = o;
      const r0 = pl.ball.release(p, 'drop', { vel: { vx: 0, vy: 0, vz: 0 } });
      const b = sim.balls.find((x) => !x.heldBy);
      if (b) { const q = o.pos({ d: 22, s: 8 }); b.x = q.x; b.y = q.y; b.vx = b.vy = 0; }
      p.facing = p.bodyFacing = Math.atan2(-1, 0);
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, ['ace:instinct']);
      const t0 = sim.play.now(), r = act(o, 'a1', {});
      let tGot = null;
      sim.hooks.frame.push(() => { if (tGot == null && p.ball) tGot = sim.play.now() - t0; });
      sim.run(INSTINCT.prep + INSTINCT.maxDur + 0.3, null, NO_STOP);
      ev.off();
      const stages = ev.of('ace:instinct').map((e) => e.stage), prep = ev.of('ace:instinct', (e) => e.stage === 'prep')[0];
      const ok = r0.ok && r.ok && prep?.target === 'loose' && stages.includes('reach') && !!p.ball && tGot != null && tGot < 1.2 && o.leaks().length === 0 && G.ok();
      return { ok, r0: r0.ok, r: r.ok ? r.ok : r.reason, target: prep?.target ?? null, stages, tGot: r3(tGot), ball: !!p.ball, leaks: o.leaks(), guard: G.brief() };
    });
  },
  // the compatibility rule: a real jump (ACT.JUMP, its block window) starts mid-dash; the dash lets the body go
  async instinctJumpMidDash() {
    return court({ ball: false, at: { d: 34, s: -10 }, others: [{ name: 'O', d: 12, s: 6, ball: true }] }, async (o) => {
      const { sim, p, pl, G } = o;
      const ev = listen(sim, ['ace:instinct', EV.ACT_START]);
      const r = act(o, 'a1', {});
      sim.run(INSTINCT.prep + 0.35, null, NO_STOP);
      const runningBefore = o.running('ace.instinct'), speed = Math.hypot(p.vel.x, p.vel.y);
      const j = pl.input.press(p, ACT.JUMP, {});
      let maxZ = 0;
      sim.hooks.frame.push(() => { maxZ = Math.max(maxZ, p.z || 0); });
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const jumpStart = ev.of(EV.ACT_START, (e) => e.who === p && e.act === ACT.JUMP).length, stages = ev.of('ace:instinct').map((e) => e.stage);
      const ok = r.ok && runningBefore && speed > INSTINCT.speed * 0.7 && j?.ok !== false && jumpStart === 1 && maxZ > 1 && stages.includes('jump') && o.holder() === 'O' && G.ok();
      return { ok, r: r.ok, runningBefore, speed: r3(speed), jump: j, jumpStart, maxZ: r3(maxZ), stages, holder: o.holder(), guard: G.brief() };
    });
  },
  // freedom: no ball to chase (a teammate holds it): the dash runs along the aim and completes as a whiff - no
  // possession change, no fake reach
  async instinctWhiffNoTarget() {
    return court({ ball: false, at: { d: 30, s: -12 }, others: [{ name: 'M', d: 20, s: 10, ball: true, team: 0 }] }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['ace:instinct']);
      const x0 = { ...p.pos }, r = act(o, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(INSTINCT.prep + INSTINCT.maxDur + 0.3, null, NO_STOP);
      ev.off();
      const stages = ev.of('ace:instinct').map((e) => e.stage), moved = D2(x0, p.pos);
      const ok = r.ok && stages.includes('whiff') && !stages.includes('reach') && moved > 20 && o.holder() === 'M' && !o.running('ace.instinct') && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? true : r.reason, stages, moved: r3(moved), holder: o.holder(), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // "Dribbleable": the carrier's evasive dribble as Ace closes in breaks the pursuit
  async instinctBeatenByDribble() {
    return court({ ball: false, at: { d: 30, s: -14 }, others: [{ name: 'O', d: 20, s: 8, ball: true }] }, async (o) => {
      const { sim, p, pl, O, G } = o;
      const ev = listen(sim, ['ace:instinct', EV.DRIBBLE]);
      let pressed = null;
      sim.hooks.frame.push(() => { if (!pressed && o.running('ace.instinct') && D2(p.pos, O.pos) < INSTINCT.dribbleR - 0.5) { pl.input.setAim(O, { x: O.pos.x + 10, y: O.pos.y }); pressed = pl.input.press(O, ACT.DRIBBLE, { dir: { x: 0, y: 1 } }) || { ok: false }; } });
      const r = act(o, 'a1', {});
      sim.run(INSTINCT.prep + INSTINCT.maxDur + 0.3, null, NO_STOP);
      ev.off();
      const stages = ev.of('ace:instinct').map((e) => e.stage), bursts = ev.of(EV.DRIBBLE, (e) => e.who === O && e.phase === 'burst').length;
      const ok = r.ok && !!pressed?.ok && bursts >= 1 && stages.includes('dribbled') && o.holder() === 'O' && G.ok();
      return { ok, pressed, bursts, stages, holder: o.holder(), guard: G.brief() };
    });
  },
  // one C cooldown: a drive with the ball, then without the ball C (Instinct Dash) is on the same cooldown
  async sharedCooldownC() {
    return court({ at: { d: 30, s: -16 }, others: [{ name: 'M', d: 26, s: -2, team: 0 }] }, async (o) => {
      const { sim, p, pl, L, M } = o;
      const r1 = act(o, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(DRIVE.loose + DRIVE.step + DRIVE.drive + DRIVE.recover + 0.2, null, NO_STOP);
      const pass = pl.pass.throw(p, { to: M });
      sim.run(1.2, null, NO_STOP);
      const r2 = act(o, 'a1', {});
      const st = L.abilities.stateOf(p, L.abilityDef('ace.instinct'));
      const ok = r1.ok && pass.ok && !p.ball && L.abilities.current(p, 'a1') === 'ace.instinct' && !r2.ok && r2.reason === 'cooldown' && st.cd > DRIVE.cooldown - 5;
      return { ok, r1: r1.ok, pass: pass.ok, slot: L.abilities.current(p, 'a1'), r2: r2.reason ?? r2.ok, cd: r3(st.cd) };
    });
  },

  // ---------------------------------------------------------------- Athletic Fade
  // the distinct stages in order (cross one way, cross back, the dash to the side, the release), ~1.4-1.6 s to the
  // release; the assist only for a release near / past the arc; it is the universal jump shot (SHOOT_EV.RELEASE)
  async fadeStages() {
    return court({ at: { d: 25, s: 0 } }, async (o) => {
      const { sim, p, G } = o;
      const ev = listen(sim, ['ace:fade', SHOOT_EV.RELEASE]);
      const t0 = sim.play.now(), x0 = { ...p.pos }, r = act(o, 'a2', {});
      const marks = {};
      sim.hooks.frame.push(() => { const ph = o.L.abilities.running(p).find((x) => x.ab.id === 'ace.fade' && !x.done); if (ph) marks[ph.ctx.phase] = { ...p.pos }; });
      sim.run(3.0, null, NO_STOP);
      ev.off();
      const fe = ev.of('ace:fade'), stages = fe.map((e) => e.stage), rel = ev.of(SHOOT_EV.RELEASE, (e) => e.who === p)[0];
      const c1 = marks.cross1, c2 = marks.cross2, ds = marks.dash;
      const lateral = (a) => { const F = { x: o.rim().x - x0.x, y: o.rim().y - x0.y }, l = Math.hypot(F.x, F.y); return ((a.x - x0.x) * -F.y + (a.y - x0.y) * F.x) / l; };
      const relT = rel ? rel.t - t0 : null, relEv = fe.find((e) => e.stage === 'release');
      const distinct = !!(c1 && c2 && ds) && Math.sign(lateral(c1)) !== Math.sign(lateral(c2)) && Math.abs(lateral(ds)) > 4;
      const ok = r.ok && stages.join(',') === 'cross1,cross2,dash,release' && distinct && !!rel && relT > 1.2 && relT < 1.9 && relEv?.assisted === true && !o.running('ace.fade') && G.ok();
      return { ok, r: r.ok ? true : r.reason, stages, lat: { c1: c1 && r3(lateral(c1)), c2: c2 && r3(lateral(c2)), dash: ds && r3(lateral(ds)) }, relT: r3(relT), assisted: relEv?.assisted, guard: G.brief() };
    });
  },
  // a defender right in front is knocked down once by the fade; too far from the hoop the fade refuses
  async fadeKnockAndRange() {
    const knock = await court({ at: { d: 26, s: 0 }, others: [{ name: 'A', d: 24, s: 0 }] }, async (o) => {
      const { sim, A, G } = o;
      const ev = listen(sim, ['ace:fade', EV.ANKLE]);
      const r = act(o, 'a2', {});
      sim.run(2.6, null, NO_STOP);
      ev.off();
      const k = ev.of('ace:fade', (e) => e.stage === 'knock' && e.ok).length, ank = ev.of(EV.ANKLE, (e) => e.who === A && e.state === 'down').length;
      return { ok: r.ok && k === 1 && ank === 1 && G.ok(), r: r.ok ? true : r.reason, k, ank };
    });
    const far = await court({ at: { d: 40, s: 0 } }, async (o) => {
      const r = act(o, 'a2', {});
      return { ok: !r.ok && r.reason === 'Too far away from hoop!', reason: r.reason, text: r.text };
    });
    return { ok: knock.ok && far.ok, knock, far };
  },

  // ---------------------------------------------------------------- the Awakening, 100% Drive
  // possession required; the moves swap in (C 100% Drive with the ball, V Too Easy, B Missile)
  async awakeningNeedsBall() {
    const off = await court({ ball: false, at: { d: 25, s: 0 } }, async (o) => { o.L.meters.add(o.p, 'awaken', 1); const r = o.L.activate(o.p, 'awaken'); return { ok: !r.ok, reason: r.reason }; });
    const on = await court({ at: { d: 25, s: 0 } }, async (o) => {
      const { L, p } = o;
      const r = o.awaken();
      const ids = ['a1', 'a2', 'a3'].map((s) => L.abilities.current(p, s));
      return { ok: r.ok && p.anime.awaken.active && ids.join(',') === 'ace.hundred,ace.tooEasy,ace.missile', ids };
    });
    return { ok: off.ok && on.ok, off, on };
  },
  // own side only: from the attacking half the press is refused with the reference's toast, nothing spent
  async hundredWrongSide() {
    return team({ own: -20 }, async (o) => {
      const r0 = o.awaken();
      const r = o.L.activate(o.p, 'a1', {});
      return { ok: r0.ok && !r.ok && r.reason === HUNDRED.wrongSide && o.uses('ace.hundred') === 1 && !o.pl.plan.active(), r0: r0.ok, reason: r.reason, uses: o.uses('ace.hundred') };
    });
  },
  // a valid route into the paint: the match is held (others frozen, the clock stopped) while it plans; Ace runs it in
  // ~2.4-2.7 s; it ends in the paint and the shared dunk scores 2 exactly once; the use is spent; nothing leaks
  async hundredPaintScoresTwo() {
    return team({ own: 6 }, async (o) => {
      const { sim, pl, m, p, others, G } = o;
      o.awaken();
      const ev = listen(sim, ['ace:hundred', 'plan:commit', EV.BALL_SCORE, 'play:dunk.impact']);
      const s0 = o.score(), other0 = m.score[1 - o.team], at0 = others.map((a) => ({ ...a.pos }));
      const r = o.L.activate(p, 'a1', {});
      sim.run(1.0, null, NO_STOP);
      const held = others.every((a, i) => D2(a.pos, at0[i]) < 0.05) && pl.plan.active()?.who === p, clockHeld = !!pl.match?.clockHeld?.();
      sim.run(8, () => o.running('ace.hundred'), NO_STOP);
      sim.run(1.5, null, NO_STOP);
      ev.off();
      const commit = ev.of('ace:hundred', (e) => e.stage === 'commit')[0], runE = ev.of('ace:hundred', (e) => e.stage === 'run')[0];
      const scores = ev.of(EV.BALL_SCORE), imp = ev.of('play:dunk.impact')[0];
      const gained = o.score() - s0;
      const ok = r.ok && held && clockHeld && !!commit && commit.eligible && !!runE && runE.runDur >= 1.6 && runE.runDur <= 2.8 && scores.length === 1 && gained === 2 && m.score[1 - o.team] === other0
        && o.uses('ace.hundred') === 0 && !pl.plan.active() && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? true : r.reason, held, clockHeld, commit: commit ? { len: commit.len, eligible: commit.eligible, why: commit.why } : null, runDur: runE?.runDur, scores: scores.length, gained, impact: imp?.style ?? null, uses: o.uses('ace.hundred'), stages: ev.of('ace:hundred').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // a route that ends outside the paint: Ace runs it, keeps the ball, no points; the use is spent
  async hundredOutsideNoPoints() {
    return team({ own: 6, s: -10 }, async (o) => {
      const { sim, pl, p, G } = o;
      o.awaken();
      const ev = listen(sim, ['ace:hundred']);
      const s0 = o.score(), r = o.L.activate(p, 'a1', { steer: { x: 0, y: -1 } });
      sim.run(9, () => o.running('ace.hundred'), NO_STOP);
      sim.run(0.5, null, NO_STOP);
      ev.off();
      const ok = r.ok && o.score() === s0 && !!p.ball && o.uses('ace.hundred') === 0 && !pl.plan.active() && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? true : r.reason, gained: o.score() - s0, ball: !!p.ball, uses: o.uses('ace.hundred'), stages: ev.of('ace:hundred').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
    });
  },
  // an invalid route (shorter than the minimum) is cancelled safely: nothing runs, nothing is spent, the match goes on
  async hundredInvalidRouteSafe() {
    const keep = HUNDRED.timeout;
    HUNDRED.timeout = 0.4;
    try {
      return await team({ own: 6 }, async (o) => {
        const { sim, pl, p, G } = o;
        o.awaken();
        const ev = listen(sim, ['ace:hundred']);
        const x0 = { ...p.pos }, r = o.L.activate(p, 'a1', {});
        sim.run(1.5, null, NO_STOP);
        ev.off();
        const inv = ev.of('ace:hundred', (e) => e.stage === 'invalid')[0];
        const ok = r.ok && !!inv && !ev.of('ace:hundred', (e) => e.stage === 'run').length && o.uses('ace.hundred') === 1 && !pl.plan.active() && !pl.match.clockHeld() && D2(x0, p.pos) < 1.5 && !!p.ball && o.leaks().length === 0 && G.ok();
        return { ok, r: r.ok ? true : r.reason, invalid: inv ? inv.len : null, uses: o.uses('ace.hundred'), plan: !!pl.plan.active(), clockHeld: pl.match.clockHeld(), stages: ev.of('ace:hundred').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
      });
    } finally { HUNDRED.timeout = keep; }
  },
  // a human who never confirms: the plan commits at its timeout (shorter than the 10 s takeover wait) - the match is
  // never held longer than that
  async hundredTimeoutNoFreeze() {
    const keep = HUNDRED.grow;
    HUNDRED.grow = 4;
    try {
      return await team({ own: 6 }, async (o) => {
        const { sim, pl, p } = o;
        o.awaken();
        pl.input.setHuman(p, () => ({ down: new Set(), pressed: [], released: [] }));
        const ev = listen(sim, ['plan:commit', 'plan:start']);
        const r = o.L.activate(p, 'a1', {});
        sim.run(HUNDRED.timeout + 0.5, null, NO_STOP);
        ev.off();
        const st = ev.of('plan:start')[0], cm = ev.of('plan:commit')[0];
        const held = cm && st ? cm.t - st.t : null;
        pl.input.setHuman(p, null);
        const ok = r.ok && !!cm && cm.why === 'timeout' && held <= HUNDRED.timeout + 0.05 && held < 9 && !pl.match.clockHeld() && !pl.plan.held(o.others[0]);
        return { ok, r: r.ok ? true : r.reason, why: cm?.why ?? null, held: r3(held), clockHeld: pl.match.clockHeld() };
      });
    } finally { HUNDRED.grow = keep; }
  },
  // the activator leaving mid-plan (the seat vacated) cancels it safely: the hold ends, nothing spent, no route runs
  async hundredLeaveCancels() {
    return team({ own: 6 }, async (o) => {
      const { sim, pl, p } = o;
      o.awaken();
      const ev = listen(sim, ['ace:hundred', 'plan:cancel']);
      const r = o.L.activate(p, 'a1', {});
      sim.run(0.5, null, NO_STOP);
      const seat = pl.roster?.seatOf?.(p);
      const rm = seat ? pl.roster.remove(seat.slot, { vacate: true }) : { ok: false, reason: 'no seat' };
      sim.run(1.0, null, NO_STOP);
      ev.off();
      const cancel = ev.of('plan:cancel')[0];
      const ok = r.ok && !!rm.ok && !!cancel && !pl.plan.active() && !pl.match.clockHeld() && !ev.of('ace:hundred', (e) => e.stage === 'run').length && pl.reserve.list().every((R) => R.kind !== 'plan');
      return { ok, r: r.ok ? true : r.reason, rm, cancel: cancel?.why ?? null, plan: !!pl.plan.active(), clockHeld: pl.match.clockHeld() };
    });
  },

  // ---------------------------------------------------------------- Too Easy
  // the context: refused outside the paint ('Must be inside the paint!') and with nobody close ('Opponent must be
  // close!'); in context: one reserved sequence (7 distinct crosses, the defender held, released), the leap with real
  // elevation over him, the shared dunk scoring 2 once, no ankle events, nothing left on the defender
  async tooEasyContextAndCleanup() {
    const outside = await court({ at: { d: 25, s: 0 }, others: [{ name: 'D', d: 22, s: 0 }] }, async (o) => { o.awaken(); const r = act(o, 'a2', {}); return { ok: !r.ok && r.reason === TOO_EASY.needPaint, reason: r.reason }; });
    const alone = await court({ at: { d: 10, s: 0 } }, async (o) => { o.awaken(); const r = act(o, 'a2', {}); return { ok: !r.ok && r.reason === TOO_EASY.needClose, reason: r.reason }; });
    const run = await court({ at: { d: 12, s: 1 }, others: [{ name: 'D', d: 8, s: 1 }] }, async (o) => {
      const { sim, p, pl, D, G } = o;
      o.awaken();
      const ev = listen(sim, ['ace:tooEasy', EV.ANKLE, EV.BALL_SCORE, 'play:dunk.impact']);
      const r = act(o, 'a2', {});
      let maxZ = 0, dFrozen = true;
      const dAt = { ...D.pos };
      sim.hooks.frame.push(() => {
        maxZ = Math.max(maxZ, p.z || 0);
        const run0 = o.L.abilities.running(p).find((x) => x.ab.id === 'ace.tooEasy' && !x.done);
        if (run0 && /^x\d$/.test(run0.ctx.phase) && D2(D.pos, dAt) > 0.3) dFrozen = false;
      });
      sim.run(TOO_EASY.lockDur + 2.2, null, NO_STOP);
      ev.off();
      const crosses = ev.of('ace:tooEasy', (e) => e.stage === 'cross'), shifts = crosses.map((e) => `${r3(e.to.x - e.at.x)},${r3(e.to.y - e.at.y)}`);
      const scores = ev.of(EV.BALL_SCORE).length, ank = ev.of(EV.ANKLE).length, imp = ev.of('play:dunk.impact')[0];
      const dStatus = (D.anime?.statuses || []).filter((s) => String(s.id).startsWith('ace.')).length;
      const ok = r.ok && crosses.length === 7 && new Set(shifts).size === 7 && dFrozen && maxZ > 3 && scores === 1 && ank === 0 && dStatus === 0 && !pl.reserve.of(D) && o.leaks().length === 0 && G.ok();
      return { ok, r: r.ok ? true : r.reason, crosses: crosses.length, distinct: new Set(shifts).size, dFrozen, maxZ: r3(maxZ), scores, ankles: ank, impact: imp?.style ?? null, dStatus, stages: ev.of('ace:tooEasy').map((e) => e.stage), leaks: o.leaks(), guard: G.brief() };
    });
    return { ok: outside.ok && alone.ok && run.ok, outside, alone, run };
  },

  // ---------------------------------------------------------------- Missile
  // 2 from inside the arc, 3 from beyond it; refused too far ("Too far away from hoop!"); a fast flight
  async missilePointsAndRange() {
    const two = await court({ at: { d: 18, s: 4 } }, async (o) => {
      const { sim, G } = o; o.awaken();
      const ev = listen(sim, ['ace:missile', EV.BALL_SCORE]);
      const t0 = sim.play.now(), r = act(o, 'a3', {});
      sim.run(2.0, null, NO_STOP); ev.off();
      const sc = ev.of(EV.BALL_SCORE)[0], rel = ev.of('ace:missile', (e) => e.stage === 'release')[0];
      return { ok: r.ok && rel?.pts === 2 && sc?.pts === 2 && sc.t - t0 < 1.5 && G.ok(), r: r.ok ? true : r.reason, pts: rel?.pts, scored: sc?.pts ?? null, tScore: sc ? r3(sc.t - t0) : null, stages: ev.of('ace:missile').map((e) => e.stage) };
    });
    const three = await court({ at: { d: 27, s: 0 } }, async (o) => {
      const { sim, G } = o; o.awaken();
      const ev = listen(sim, ['ace:missile', EV.BALL_SCORE]);
      const r = act(o, 'a3', {});
      sim.run(2.0, null, NO_STOP); ev.off();
      const sc = ev.of(EV.BALL_SCORE)[0], rel = ev.of('ace:missile', (e) => e.stage === 'release')[0];
      return { ok: r.ok && rel?.pts === 3 && sc?.pts === 3 && G.ok(), r: r.ok ? true : r.reason, pts: rel?.pts, scored: sc?.pts ?? null };
    });
    const far = await court({ at: { d: 36, s: 0 } }, async (o) => { o.awaken(); const r = act(o, 'a3', {}); return { ok: !r.ok && r.reason === MISSILE.tooFar, reason: r.reason }; });
    return { ok: two.ok && three.ok && far.ok, two, three, far };
  },
  // counterplay: an ordinary jump block in its face can't touch it; an ABILITY block volume (Lock / Giant / Emperor
  // style: play.block.addVolume) can
  async missileBlockedOnlyByAbilities() {
    const jump = await court({ at: { d: 20, s: 0 }, others: [{ name: 'B', d: 17, s: -2 }] }, async (o) => {
      const { sim, pl, B, G } = o; o.awaken();
      const ev = listen(sim, [EV.BLOCK, EV.BALL_SCORE]);
      const r = act(o, 'a3', {});
      sim.run(0.12, null, NO_STOP);
      const j = pl.input.press(B, ACT.JUMP, {});
      sim.run(2.0, null, NO_STOP); ev.off();
      return { ok: r.ok && j?.ok !== false && ev.of(EV.BLOCK).length === 0 && ev.of(EV.BALL_SCORE).length === 1 && G.ok(), r: r.ok ? true : r.reason, jump: j, blocks: ev.of(EV.BLOCK).length, scores: ev.of(EV.BALL_SCORE).length };
    });
    const ability = await court({ at: { d: 20, s: 0 }, others: [{ name: 'B', d: 17, s: -2 }] }, async (o) => {
      const { sim, pl, p, B, G } = o; o.awaken();
      const off = pl.block.addVolume(B, () => ({ x: p.pos.x, y: p.pos.y, r: 6, z0: 0, z1: 14 }), { source: 'test.abilityBlock', ability: true, outcome: 'loose' });
      const ev = listen(sim, [EV.BLOCK, EV.BALL_SCORE, 'ace:missile']);
      const r = act(o, 'a3', {});
      sim.run(2.0, null, NO_STOP); ev.off(); off();
      const bl = ev.of(EV.BLOCK)[0];
      return { ok: r.ok && !!bl && bl.ability === true && ev.of(EV.BALL_SCORE).length === 0 && G.ok(), r: r.ok ? true : r.reason, block: bl ? { who: bl.who?.name, ability: bl.ability } : null, scores: ev.of(EV.BALL_SCORE).length, stages: ev.of('ace:missile').map((e) => e.stage) };
    });
    return { ok: jump.ok && ability.ok, jump, ability };
  },

  // ---------------------------------------------------------------- the Zones
  // Street Dribbler: a 4th ordinary dribble through the charge system and more speed with the ball; at its end the
  // speed is gone, the maximum is back to 3 and the count is valid (never above the max, never negative)
  async streetDribblerExpires() {
    return court({ at: { d: 25, s: 0 } }, async (o) => {
      const { sim, p, pl, L } = o;
      const c0 = pl.dribble.charges(p);
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.3, null, NO_STOP);
      const c1 = pl.dribble.charges(p), top1 = P('move.ballRun', p), zoneId = p.anime.zone.id;
      sim.run(STREET.dur + 0.5, null, NO_STOP);
      const c2 = pl.dribble.charges(p), top2 = P('move.ballRun', p);
      const left = (p.anime?.statuses || []).filter((s) => String(s.id).startsWith('ace.')).map((s) => s.id);
      const ok = z.ok && zoneId === 'ace.streetDribbler' && c0.max === 3 && c1.max === 4 && top1 > P('move.ballRun') * 1.1 && c2.max === 3 && c2.n <= 3 && c2.n >= 0 && Math.abs(top2 - P('move.ballRun')) < 1e-9 && !p.anime.zone.active && left.length === 0;
      return { ok, z: z.ok ? true : z.reason, zone: zoneId, c0, c1, c2, top1: r3(top1), top2: r3(top2), left };
    });
  },
  // Formless: registered, hidden, off the standard pool; equipped explicitly it gives the full no-look assist only
  // inside the arc, at the ordinary shot speed (the newer version), and nothing is left after it
  async formlessHiddenNewerVersion() {
    const pool = zonePool('ace');
    return court({ at: { d: 12, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const eq = L.equip(p, 'ace', { zone: 'ace.formless', allowHidden: true });
      if (!p.ball) sim.play.ball.restart(p, { why: 'test' });
      L.meters.add(p, 'zone', 1);
      const z = L.activate(p, 'zone');
      sim.run(0.2, null, NO_STOP);
      const inside = P('shoot.aimAssist', p), prepIn = P('shoot.prep', p);
      const q = o.pos({ d: 27, s: 0 });
      place(sim, p, q.x, q.y, 0);
      sim.run(0.2, null, NO_STOP);
      const outside = P('shoot.aimAssist', p);
      L.meters.endZone(p, 'test');
      sim.run(0.1, null, NO_STOP);
      const after = (p.anime?.statuses || []).filter((s) => String(s.id).startsWith('ace.')).length;
      const ok = !pool.includes('ace.formless') && pool.includes('ace.streetDribbler') && FORMLESS.enabled === false && z.ok && p.anime.zone.id === 'ace.formless' && inside >= 1 && outside < 1 && Math.abs(prepIn - P('shoot.prep')) < 1e-9 && after === 0;
      return { ok, pool, eq: eq?.ok ?? eq, zone: z.ok ? p.anime.zone.id : z.reason, inside, outside, prepIn, after };
    });
  },

  // ---------------------------------------------------------------- freedom, determinism, leaks
  // ordinary passing is never gated (no Style rule in the way), and a refusal is a clear reason with nothing spent
  async freedomAndRefusals() {
    return court({ at: { d: 25, s: 0 }, others: [{ name: 'M', d: 30, s: 12, team: 0 }] }, async (o) => {
      const { sim, p, pl, L, M } = o;
      const pass = pl.pass.throw(p, { to: M });
      sim.run(1.0, null, NO_STOP);
      const got = o.holder() === 'M';
      const v = act(o, 'a2', {}), b = act(o, 'a3', {});
      const st = L.abilities.stateOf(p, L.abilityDef('ace.fade'));
      return { ok: pass.ok && got && !v.ok && v.reason === 'need ball' && !b.ok && st.cd <= 0, pass: pass.ok, got, v: v.reason, b: b.reason, cd: st.cd };
    });
  },
  // the same seed twice: the same positions, events and score (seeded streams only)
  async determinismHash() {
    const once = async () => court({ seed: 11, at: { d: 30, s: -6 }, others: [{ name: 'A', d: 24, s: -5 }, { name: 'S', d: 30, s: -3.5 }] }, async (o) => {
      const { sim, p, pl } = o;
      const log = [];
      const ev = listen(sim, ['ace:drive', 'ace:fade', 'ace:missile', EV.STEAL, EV.ANKLE, EV.BALL_SCORE]);
      act(o, 'a1', {});
      sim.run(0.1, null, NO_STOP);
      pl.input.setAim(o.S, { x: p.pos.x, y: p.pos.y }); pl.input.press(o.S, ACT.STEAL, {});
      sim.run(3.0, null, NO_STOP);
      if (!p.ball) pl.ball.restart(p, { why: 'test' });
      o.awaken();
      const q = o.pos({ d: 26, s: 3 });
      place(sim, p, q.x, q.y, 0);
      sim.run(0.2, null, NO_STOP);
      act(o, 'a3', {});
      sim.run(2.0, null, NO_STOP);
      ev.off();
      for (const e of ev) log.push(`${e.type}:${e.stage || e.result || e.state || ''}:${r3(e.t)}`);
      for (const a of sim.world.athletes) log.push(`${a.name}:${r3(a.pos.x)},${r3(a.pos.y)}`);
      let hsh = 2166136261;
      for (const ch of log.join('|')) { hsh ^= ch.charCodeAt(0); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: log.length, ev: ev.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hsh === b.hsh && a.ev > 5, a, b };
  },
  // nothing leaks after the Awakening ends, nor after the match stops mid-plan
  async noLeaks() {
    const aw = await court({ at: { d: 25, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      o.awaken();
      L.meters.endAwaken(p, 'test');
      sim.run(0.2, null, NO_STOP);
      const slots = ['a1', 'a2', 'a3'].map((s) => L.abilities.current(p, s));
      return { ok: !p.anime.awaken.active && o.leaks().length === 0 && slots[0] === 'ace.drive' && slots[1] === 'ace.fade', leaks: o.leaks(), slots };
    });
    const mid = await team({ own: 6 }, async (o) => {
      const { sim, pl, p, m } = o;
      o.awaken();
      o.L.activate(p, 'a1', {});
      sim.run(0.6, null, NO_STOP);
      const planning = !!pl.plan.active();
      pl.reset?.();
      sim.run(0.5, null, NO_STOP);
      return { ok: planning && !pl.plan.active() && !pl.match.clockHeld?.() && o.leaks().length === 0, planning, plan: !!pl.plan.active(), leaks: o.leaks() };
    });
    return { ok: aw.ok && mid.ok, aw, mid };
  },

  // Ace's base moves run as independent instances on another Style (Copycat's borrow; Thief's theft uses the same
  // runtime): a borrowed Drive on a Flash player drives, carries the borrow on its events (A08's registry draws Ace's
  // effects with the borrower's overlay) and cleans up; a borrowed Fadeaway shoots; the awakened three refuse a copy
  async borrowedMovesRunAndClean() {
    const A = await court({ style: 'flash', at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['ace:drive']);
      const b = L.abilities.borrow(p, 'ace.drive', { slot: 'a1', by: 'copycat.copy', origin: 'ace' });
      const x0 = { ...p.pos };
      const r = L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(2.6, null, NO_STOP);
      const moved = Math.hypot(p.pos.x - x0.x, p.pos.y - x0.y);
      const tagged = ev.length > 0 && ev.every((e) => e.borrowed && e.origin === 'ace');
      const refuse = ['ace.hundred', 'ace.tooEasy', 'ace.missile'].map((id) => L.abilities.borrow(p, id, { slot: 'a3', by: 'copycat.copy', origin: 'ace' }));
      return { ok: b.ok && r.ok && moved > 15 && tagged && refuse.every((x) => !x.ok) && G.ok(), r: r.ok || r.reason, moved: +moved.toFixed(1), tagged, refuse: refuse.map((x) => x.reason), leaks: o.leaks() };
    });
    const F = await court({ style: 'flash', at: { d: 24, s: 2 } }, async (f) => {
      const evF = listen(f.sim, ['ace:fade']);
      const bf = f.L.abilities.borrow(f.p, 'ace.fade', { slot: 'a2', by: 'copycat.copy', origin: 'ace' });
      const rf = f.L.activate(f.p, 'a2', {});
      f.sim.run(2.6, null, NO_STOP);
      const shot = evF.some((e) => e.stage === 'release' && e.borrowed);
      return { ok: bf.ok && rf.ok && shot && f.G.ok(), why: rf.reason || bf.reason || null, shot, leaks: f.leaks() };
    });
    const ok = A.ok && !A.leaks.length && F.ok && !F.leaks.length;
    return { ok, drive: A, fade: F };
  },
};
