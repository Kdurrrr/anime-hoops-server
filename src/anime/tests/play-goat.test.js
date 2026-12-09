// GOAT on the play layer (request 13 s.10; docs/anime/goat.md): Goat Dribble (the crossover, the burst - long past the
// man in front, who goes down - and Sky Lob Layup unlocked at or inside the arc), Sky Lob Layup (two euro steps and the
// lob that scores; refused outside the paint), Goat Charge (the horns, ankle-proof, no hands: the handler in his way
// goes down and the ball is knocked loose, never caught), Sleep Shot (quick at the arc, a fade from deep, sure unless
// blocked; refused in the paint / the other half; an early jumper falls; the nap locks him), THE GOAT (True Goat form
// and the faster run), Full Court Green (own half only; ordinary blocks can't touch it), Moon Shot (3 points, once,
// even off the rim), Chef (the caps; a would-be miss turned into one sure three), freedom, a determinism hash and the
// no-leak checks. Every sim test watches the ball's integrity.
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { DRIBBLE, SKY, CHARGE, SLEEP, AWAKEN, GREEN, MOON, CHEF } from '../styles/goat/config.js';

await import('../styles/goat/index.js');

const NO_STOP = { stopAtOver: false };
const r3 = (x) => (x == null ? x : Math.round(x * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.play.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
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
// a practice court with the play layer: you (GOAT unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'goat' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p), pl = sim.play;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pl, pos };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: o.brain || 'idle', ball: !!o.ball, facing: 0, style: o.style });
      a.animeTeam = o.team ?? 0; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
    place(sim, p, pos(at).x, pos(at).y, at.face ?? toward(pos(at), h));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, o.face ?? toward(pos(o), pos(at)));
    sim.run(0.05, null, NO_STOP);
    out.G = guard(sim);
    out.holder = () => pl.holder()?.name ?? null;
    out.awaken = () => { L.meters.add(p, 'awaken', 1); return L.activate(p, 'awaken'); };
    out.goatStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('goat.') || String(s.source || '').startsWith('goat.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one).
// `at` = { d, s }: feet out from the rim GOAT attacks, sideways; `ball`: GOAT gets the ball
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'goat', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'goat') L.equip(p, 'goat');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const others = sim.world.athletes.filter((a) => a !== p);
    if (ball) pl.ball.restart(p, { why: 'test' });
    place(sim, p, pos(at).x, pos(at).y, Math.atan2(c.y - pos(at).y, c.x - pos(at).x));
    others.forEach((a, i) => place(sim, a, mid + h.dir * (10 + i * 6) * (i % 2 ? 1 : -1), c.y + (i % 2 ? 18 : -18), 0));
    sim.run(0.1, null, NO_STOP);
    const out = { sim, m, pl, L, E, p, h, c, mid, others, pos, G: guard(sim) };
    out.team = m.teamOf(p);
    out.mates = others.filter((a) => m.teamOf(a) === out.team);
    out.opps = others.filter((a) => m.teamOf(a) !== out.team);
    out.score = () => m.score[out.team];
    out.awaken = () => { L.meters.add(p, 'awaken', 1); const r = L.activate(p, 'awaken'); sim.run(3.4, null, NO_STOP); return r; };
    out.holder = () => pl.holder();
    out.goatStatusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('goat.') || String(x.source || '').startsWith('goat.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const scoredBy = (ev, who) => ev.filter((e) => e.type === SHOOT_EV.SCORED && e.who === who);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;

export const tests = {
  // ---------------------------------------------------------------- C on ball: GOAT DRIBBLE
  // a defender right in front: the crossover, the LONG burst past him (he goes down), and from the arc Sky Lob opens
  async dribbleLongKnocks() {
    return court({ ball: true, at: { d: 34, s: 0 }, others: [{ name: 'Q', d: 31, s: 0.5, team: 1 }] }, async (o) => {
      const { sim, p, L, E, Q, G } = o;
      const ev = listen(sim, ['goat:dribble', 'play:ragdoll.start']);
      const x0 = { ...p.pos }, r = L.activate(p, 'a1');
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'goat:dribble'), dash = ev.find((e) => e.stage === 'dash'), kn = ev.find((e) => e.stage === 'knock'), end = ev.find((e) => e.stage === 'end');
      const moved = D2(x0, p.pos);
      const ok = r.ok && ['cross', 'dash', 'knock', 'end'].every((x) => st.includes(x)) && dash?.long === true && kn?.fell === true && kn.victim === Q
        && moved > DRIBBLE.longLen - 1.5 && !!p.ball && end?.sky === true && L.state(p).slots.a1?.followup?.id === 'goat.skyLob' && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, long: dash?.long, fell: kn?.fell, moved: r3(moved), sky: end?.sky, D: r3(E && D2(p.pos, rimOf(E.attackHoop(p)))), guard: G.brief() };
    });
  },
  // nobody in front: the short burst; ending inside the arc unlocks SKY LOB LAYUP in C - the two euro steps and the
  // lob, which scores
  async dribbleIntoSkyLob() {
    return court({ ball: true, at: { d: 24, s: 2 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['goat:dribble', 'goat:skyLob', SHOOT_EV.SCORED]);
      const x0 = { ...p.pos }, r = L.activate(p, 'a1');
      sim.run(0.7, null, NO_STOP);
      const moved = D2(x0, p.pos), entry = L.state(p).slots.a1;
      const r2 = L.activate(p, 'a1');
      let maxZ = 0;
      sim.run(3.4, () => { maxZ = Math.max(maxZ, p.z || 0); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'goat:dribble'), sk = stages(ev, 'goat:skyLob'), steps = ev.filter((e) => e.stage === 'step');
      const ok = r.ok && st.includes('end') && ev.find((e) => e.stage === 'end')?.sky === true && Math.abs(moved - DRIBBLE.dashLen - DRIBBLE.crossLen * 0.3) < 2.5
        && r2.ok && steps.length === 2 && steps[0].side === -steps[1].side && ['gather', 'score'].every((x) => sk.includes(x)) && scoredBy(ev, p).length === 1 && maxZ > 1 && G.ok();
      return { ok, r: r.ok || r.reason, r2: r2.ok || r2.reason, moved: r3(moved), entry: entry?.followup ?? entry?.id ?? null, stages: st, sky: sk, scored: scoredBy(ev, p).length, maxZ: r3(maxZ), guard: G.brief() };
    });
  },
  // ending deep gives no follow-up; outside the paint, Sky Lob itself is refused (and the follow-up is kept)
  async skyLobRange() {
    const deep = await court({ ball: true, at: { d: 40, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['goat:dribble']);
      L.activate(p, 'a1'); sim.run(0.8, null, NO_STOP); ev.off();
      const end = ev.find((e) => e.stage === 'end');
      const r2 = L.activate(p, 'a1');
      return { sky: end?.sky, r2: r2.ok ? 'ran' : r2.reason };
    });
    const mid = await court({ ball: true, at: { d: 36, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const ev = listen(sim, ['goat:dribble']);
      L.activate(p, 'a1'); sim.run(0.8, null, NO_STOP); ev.off();
      const end = ev.find((e) => e.stage === 'end');
      const r2 = L.activate(p, 'a1');
      return { sky: end?.sky, r2: r2.ok ? 'ran' : r2.reason };
    });
    const ok = deep.sky === false && deep.r2 !== 'ran' && mid.sky === true && mid.r2 === SKY.toast;
    return { ok, deep, mid };
  },
  // the follow-up lives only while he keeps the ball: once it is gone, C is Goat Charge again at once
  async skyLobGoesWithTheBall() {
    return court({ ball: true, at: { d: 24, s: 2 }, others: [{ name: 'M', d: 30, s: 12, team: 0 }] }, async (o) => {
      const { sim, p, L, pl, M } = o;
      L.activate(p, 'a1'); sim.run(0.8, null, NO_STOP);
      const before = L.state(p).slots.a1?.followup?.id ?? null;
      pl.ball.restart(M, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const after = L.state(p).slots.a1?.followup?.id ?? null;
      return { ok: before === 'goat.skyLob' && after == null, before, after };
    });
  },
  // ---------------------------------------------------------------- C off ball: GOAT CHARGE
  // horns on (a form with the prop), ankle-proof; the handler in the way goes down, the ball is knocked loose along the
  // charge and Goat never catches it while he is a goat
  async chargeKnocksBallLoose() {
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'H', d: 22, s: 0.4, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, H, G } = o;
      const ev = listen(sim, ['goat:charge']);
      const r = L.activate(p, 'a1');
      let form = false, immune = false, caught = 0;
      sim.run(CHARGE.morph + CHARGE.dur, () => {
        if (pl.forms.has(p, 'goat.charge')) form = true;
        if ((p.anime?.statuses || []).some((s) => s.id === 'goat.charge.form' && s.immune?.abilityAnkle)) immune = true;
        if (p.ball) caught++;
      }, NO_STOP);
      const hit = ev.find((e) => e.stage === 'hit');
      sim.run(0.6, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'goat:charge');
      const ok = r.ok && form && immune && ['morph', 'go', 'hit', 'reform'].every((x) => st.includes(x)) && hit?.victim === H && hit.knocked && hit.fell
        && !H.ball && caught === 0 && !pl.forms.has(p, 'goat.charge') && p.noCatch !== true && G.ok();
      return { ok, r: r.ok || r.reason, form, immune, stages: st, hit: hit && { knocked: hit.knocked, fell: hit.fell }, caught, holder: o.holder(), guard: G.brief() };
    });
  },
  // a protected handler (knockback immunity) is not thrown, and keeps the ball
  async chargeRespectsImmunity() {
    return court({ at: { d: 34, s: 0 }, others: [{ name: 'H', d: 22, s: 0.4, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, H, G } = o;
      L.status.apply(H, { id: 'test.anchor', name: null, cat: 'buff', dur: 5, source: 'test', immune: { knockback: true } });
      const ev = listen(sim, ['goat:charge']);
      const r = L.activate(p, 'a1');
      sim.run(CHARGE.morph + CHARGE.dur + 0.4, null, NO_STOP);
      ev.off();
      const hit = ev.find((e) => e.stage === 'hit');
      const ok = r.ok && (!hit || (!hit.knocked && !hit.fell)) && !!H.ball && !H.down && G.ok();
      return { ok, r: r.ok || r.reason, hit: hit && { knocked: hit.knocked, fell: hit.fell, why: hit.why }, holder: o.holder() };
    });
  },
  // ---------------------------------------------------------------- V: SLEEP SHOT
  // the quick release at the arc and the fadeaway from deep both go in (nobody contests); then the nap: he can't move
  async sleepShotQuickAndLong() {
    const one = (d) => court({ ball: true, at: { d, s: 3 } }, async (o) => {
      const { sim, p, L, G } = o;
      const ev = listen(sim, ['goat:sleepShot', SHOOT_EV.SCORED, SHOOT_EV.RELEASE]);
      const r = L.activate(p, 'a2');
      let restAt = null, drift = 0;
      sim.run(5, () => {
        const rs = ev.find((e) => e.stage === 'rest');
        if (rs && !restAt) restAt = { ...p.pos };
        if (restAt && !ev.some((e) => e.stage === 'wake')) drift = Math.max(drift, D2(restAt, p.pos));
      }, NO_STOP);
      ev.off();
      const st = stages(ev, 'goat:sleepShot'), g = ev.find((e) => e.stage === 'gather'), rel = ev.find((e) => e.type === SHOOT_EV.RELEASE);
      return { r: r.ok || r.reason, variant: g?.variant, stages: st, scored: scoredBy(ev, p).length, fade: rel?.fade ?? null, drift: r3(drift), ok: G.ok() };
    });
    const quick = await one(22), long = await one(36);
    const good = (x, v) => x.r === true && x.variant === v && ['gather', 'rise', 'release', 'rest', 'wake'].every((s) => x.stages.includes(s)) && x.scored === 1 && x.drift < 0.3 && x.ok;
    return { ok: good(quick, 'quick') && good(long, 'long') && long.fade != null && quick.fade == null, quick, long };
  },
  async sleepShotRefusals() {
    const paint = await court({ ball: true, at: { d: 7, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return { r: r.reason, cd: cdOf(o.L, o.p, 'a2') }; });
    const back = await team({ ball: true, at: { d: 60, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return { r: r.reason, cd: cdOf(o.L, o.p, 'a2') }; });
    return { ok: paint.r === SLEEP.toastPaint && back.r === SLEEP.toastHalf && paint.cd === 0 && back.cd === 0, paint, back };
  },
  // a defender who jumps before Goat leaves the floor falls down when the ball is released; the shot still goes
  async sleepShotEarlyJumperFalls() {
    return court({ ball: true, at: { d: 24, s: 0 }, others: [{ name: 'Q', d: 20, s: 0.5, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, Q, G } = o;
      const ev = listen(sim, ['goat:sleepShot', SHOOT_EV.SCORED, EV.BLOCK]);
      const r = L.activate(p, 'a2');
      pl.actions.start(Q, ACT.JUMP, {});
      sim.run(4, null, NO_STOP);
      ev.off();
      const st = stages(ev, 'goat:sleepShot'), early = ev.find((e) => e.stage === 'early');
      const ok = r.ok && !!early && early.victims.includes(Q) && early.text === SLEEP.early && !st.includes('blocked') && scoredBy(ev, p).length === 1 && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, early: !!early, scored: scoredBy(ev, p).length, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- G: THE GOAT
  // needs the ball; True Goat: the horns form and the faster run for the Awakening, both gone when it ends
  async awakenTrueGoat() {
    return court({ ball: true, at: { d: 30, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const run0 = P('move.run', p);
      const aw = o.awaken(); sim.run(3.2, null, NO_STOP);
      const on = { form: pl.forms.has(p, 'goat.trueGoat'), run: r3(P('move.run', p) / run0), slots: [L.state(p).slots.a1?.id, L.state(p).slots.a3?.id] };
      L.meters.endAwaken(p, 'test'); sim.run(0.2, null, NO_STOP);
      const off = { form: pl.forms.has(p, 'goat.trueGoat'), run: r3(P('move.run', p) / run0) };
      const noBall = await court({ ball: false, at: { d: 30, s: 0 } }, async (q) => q.awaken());
      const ok = aw.ok && on.form && Math.abs(on.run - AWAKEN.speed) < 0.01 && !off.form && off.run === 1 && !noBall.ok;
      return { ok, aw: aw.ok || aw.reason, on, off, noBall: noBall.reason };
    });
  },
  // ---------------------------------------------------------------- awakened C: FULL COURT GREEN
  // from his own half it goes in, and a defender jumping right in front of him can't block it (ordinary blocks are
  // refused); in the attacking half it is refused
  async fullCourtGreen() {
    const side = await team({ ball: true, at: { d: 30, s: 0 } }, async (o) => { o.awaken(); const r = o.L.activate(o.p, 'a1'); return { r: r.reason, left: o.L.abilities.usesLeft(o.p, 'goat.fullCourtGreen') }; });
    const tryOne = (delay) => team({ ball: true, at: { d: 64, s: 4 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      o.awaken();
      const q = o.opps[0], qa = pos({ d: 61, s: 4 });
      place(sim, q, qa.x, qa.y, Math.atan2(p.pos.y - qa.y, p.pos.x - qa.x));
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['goat:fullCourtGreen', SHOOT_EV.SCORED, EV.BLOCK]);
      const s0 = o.score();
      const r = L.activate(p, 'a1');
      sim.run(GREEN.charge + delay, null, NO_STOP);
      pl.actions.start(q, ACT.JUMP, {});
      sim.run(5.5, null, NO_STOP);
      ev.off();
      return { r: r.ok || r.reason, stages: stages(ev, 'goat:fullCourtGreen'), blocked: ev.some((e) => e.type === EV.BLOCK), dScore: o.score() - s0, left: L.abilities.usesLeft(p, 'goat.fullCourtGreen'), ok: G.ok() };
    });
    const runs = [];
    for (const dl of [0, 0.1, 0.2]) runs.push(await tryOne(dl));
    const ok = side.r === GREEN.toastSide && side.left === 1 && runs.every((x) => x.r === true && !x.blocked && x.dScore === 3 && x.stages.includes('release') && x.stages.includes('score') && x.left === 0 && x.ok);
    return { ok, side, runs };
  },
  // ---------------------------------------------------------------- awakened B: MOON SHOT
  // a three out to half court: the lunar beat (the ball reserved), the fadeaway, 3 points registered once; refused
  // inside the arc, past half court and without the ball
  async moonShotThree() {
    return team({ ball: true, at: { d: 32, s: -3 } }, async (o) => {
      const { sim, p, L, pl, pos, G } = o;
      o.awaken();
      const ev = listen(sim, ['goat:moonShot', SHOOT_EV.SCORED, 'score:award']);
      const s0 = o.score();
      const r = L.activate(p, 'a3');
      let reserved = false;
      sim.run(MOON.spin + 4.5, () => { if (pl.reserve.list().length) reserved = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'goat:moonShot'), sc = ev.find((e) => e.stage === 'score');
      const again = L.activate(p, 'a3');
      const close = { ...pos({ d: 14, s: 0 }) };
      pl.ball.restart(p, { why: 'test' }); place(sim, p, close.x, close.y, 0);
      const ok = r.ok && reserved && ['moon', 'release', 'fade', 'score'].every((x) => st.includes(x)) && sc?.points === 3 && o.score() - s0 === 3
        && L.abilities.usesLeft(p, 'goat.moonShot') === 0 && !again.ok && pl.reserve.list().length === 0 && G.ok();
      return { ok, r: r.ok || r.reason, reserved, stages: st, points: sc?.points, dScore: o.score() - s0, again: again.reason, guard: G.brief() };
    });
  },
  async moonShotRefusals() {
    return team({ ball: true, at: { d: 14, s: 0 } }, async (o) => {
      const { sim, p, L, pl, pos } = o;
      o.awaken();
      const close = L.activate(p, 'a3');
      const far = pos({ d: 52, s: 0 }); place(sim, p, far.x, far.y, 0); sim.run(0.05, null, NO_STOP);
      const tooFar = L.activate(p, 'a3');
      const ok3 = pos({ d: 30, s: 0 }); place(sim, p, ok3.x, ok3.y, 0);
      pl.ball.restart(o.mates[0], { why: 'test' }); sim.run(0.05, null, NO_STOP);
      const noBall = L.activate(p, 'a3');
      const ok = close.reason === MOON.toastClose && tooFar.reason === MOON.toastFar && noBall.reason === MOON.toastBall && L.abilities.usesLeft(p, 'goat.moonShot') === 1;
      return { ok, close: close.reason, tooFar: tooFar.reason, noBall: noBall.reason };
    });
  },
  // ---------------------------------------------------------------- T: CHEF
  // the caps (prep faster, range longer, aim assist); and a would-be miss (an on-target jump shot whose make roll
  // failed) turned by the Zone's roll into one sure three (the Zone's stream is forced to convert here: the roll itself
  // is the seeded 10% stream)
  async chefCapsAndConvert() {
    return team({ ball: true, at: { d: 27, s: 6 } }, async (o) => {
      const { sim, p, L, pl, pos, c } = o;
      const prep0 = P('shoot.prep', p), range0 = P('shoot.range.three', p);
      L.meters.add(p, 'zone', 1); const z = L.activate(p, 'zone'); sim.run(0.1, null, NO_STOP);
      const caps = { z: z.ok || z.reason, prep: r3(P('shoot.prep', p) / prep0), range: r3(P('shoot.range.three', p) / range0) };
      const orig = L.rng.for;
      L.rng.for = function (who, key) { return key === 'goat.chef' ? { next: () => 0.01 } : orig.call(this, who, key); };
      const ev = listen(sim, ['goat:chef', SHOOT_EV.RELEASE, SHOOT_EV.SCORED, 'score:award']);
      let tries = 0, conv = null, s0 = 0, dScore = null;
      try {
        for (const d of [33, 35, 37, 39, 41, 34, 36, 38]) {
          tries++;
          const at = pos({ d, s: 6 });
          pl.ball.restart(p, { why: 'test' }); place(sim, p, at.x, at.y, Math.atan2(c.y - at.y, c.x - at.x)); sim.run(0.1, null, NO_STOP);
          s0 = o.score();
          const n0 = ev.length;
          pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true });
          sim.run(3.5, null, NO_STOP);
          const mine = ev.slice(n0);
          const rel = mine.find((e) => e.type === SHOOT_EV.RELEASE);
          if (rel?.why === 'roll missed') { conv = { why: rel.why, kind: rel.kind, chef: mine.find((e) => e.type === 'goat:chef' && e.stage === 'convert') || null, awards: mine.filter((e) => e.type === 'score:award').length }; dScore = o.score() - s0; break; }
          if (mine.some((e) => e.stage === 'convert')) { conv = { wrong: rel?.why }; break; }
        }
      } finally { L.rng.for = orig; }
      ev.off();
      const ok = caps.z === true && Math.abs(caps.prep - CHEF.speed) < 0.01 && Math.abs(caps.range - CHEF.range) < 0.01
        && !!conv?.chef && conv.awards === 1 && dScore === 3;
      return { ok, caps, tries, conv: conv && { ...conv, chef: !!conv.chef }, dScore };
    });
  },
  // a make never rolls, and no roll converts while the Zone is off
  async chefOnlyWouldBeMisses() {
    return team({ ball: true, at: { d: 33, s: 6 } }, async (o) => {
      const { sim, p, L, pl, pos, c } = o;
      const orig = L.rng.for; let rolls = 0;
      L.rng.for = function (who, key) { if (key === 'goat.chef') { rolls++; return { next: () => 0.01 }; } return orig.call(this, who, key); };
      const ev = listen(sim, ['goat:chef', SHOOT_EV.RELEASE]);
      try {
        for (const d of [33, 37]) {
          const at = pos({ d, s: 6 });
          pl.ball.restart(p, { why: 'test' }); place(sim, p, at.x, at.y, Math.atan2(c.y - at.y, c.x - at.x)); sim.run(0.1, null, NO_STOP);
          pl.shoot.begin(p, { aim: { x: c.x, y: c.y }, hold: true }); sim.run(3.5, null, NO_STOP);
        }
      } finally { L.rng.for = orig; }
      ev.off();
      const ok = rolls === 0 && !ev.some((e) => e.type === 'goat:chef');
      return { ok, rolls, releases: ev.filter((e) => e.type === SHOOT_EV.RELEASE).map((e) => e.why) };
    });
  },
  // ---------------------------------------------------------------- freedom
  async freedom() {
    return court({ ball: true, at: { d: 22, s: -4 } }, async (o) => {
      const { sim, p, L, G } = o;
      const sl = L.activate(p, 'a2'); sim.run(4, null, NO_STOP);
      const keys = Object.keys(L.state(p).slots);
      const ok = sl.ok && keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k)) && G.ok();
      return { ok, sleep: sl.ok || sl.reason, keys };
    });
  },
  // ---------------------------------------------------------------- determinism
  async determinism() {
    const runOnce = () => court({ seed: 9, ball: true, at: { d: 27, s: 1 }, others: [{ name: 'Q', d: 24, s: 1.5, team: 1 }] }, async (o) => {
      const { sim, p, L, Q } = o;
      const ev = listen(sim, ['goat:dribble', 'goat:skyLob', 'goat:sleepShot', SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const trace = [];
      let f = 0;
      L.activate(p, 'a1');
      sim.run(0.8, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(Q.pos.x), r3(Q.pos.y)]); }, NO_STOP);
      L.activate(p, 'a1');
      sim.run(3, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, e.why ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length, list: ev.map((e) => e.stage || e.why).join(' ') };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 30 && a.events > 6, a, b };
  },
  async noLeaks() {
    return team({ ball: true, at: { d: 32, s: 4 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.goatStatusesOf(a).map((id) => `${a.name}:${id}`));
      const out = {};
      o.awaken();
      const mr = L.activate(p, 'a3'); sim.run(0.4, null, NO_STOP);
      out.moon = mr.ok || mr.reason;
      out.midR = pl.reserve.list().length;
      L.meters.endAwaken(p, 'test');
      sim.run(5, null, NO_STOP);
      out.awaken = { statuses: all(), R: pl.reserve.list().length, forms: pl.forms.of(p).length };
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zoneOn = all().length; out.zr = zr.ok || zr.reason;
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      out.zone = { statuses: all(), mods: sim.world.athletes.reduce((n, a) => n + pl.mods.list(a).length, 0) };
      pl.ball.restart(o.mates[0], { why: 'test' });
      let cr = { ok: false };
      for (let i = 0; i < 40 && !cr.ok; i++) { sim.run(0.1, null, NO_STOP); cr = L.activate(p, 'a1'); }
      sim.run(0.5, null, NO_STOP);
      out.charge = cr.ok || cr.reason;
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, forms: pl.forms.of(p).length, noCatch: p.noCatch === true };
      L.equip(p, 'goat'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length };
      const ok = out.moon === true && out.midR === 1 && out.awaken.statuses.length === 0 && out.awaken.R === 0 && out.awaken.forms === 0 && out.zoneOn > 0
        && out.zone.statuses.length === 0 && out.zone.mods === 0 && out.charge === true && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.forms === 0 && !out.leave.noCatch
        && out.end.statuses.length === 0 && out.end.R === 0;
      return { ok, ...out };
    });
  },
};
