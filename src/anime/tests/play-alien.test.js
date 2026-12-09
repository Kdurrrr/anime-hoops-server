// ALIEN on the play layer (request 13 s.11; docs/anime/alien.md): Supernatural (a REAL taller body through play.forms
// - taller, longer arms, the same shoulders / hips / feet; gone on unequip, kept through a match's end), Alien Dribble
// (the stun in front, then Alien Shift x2), Alien Shift (the ball truly loose: he recovers it, or the man standing
// where it lands takes it), Dominance (the toasts; the defender pinned in front through the back-down; then C Layup /
// V Hot Step), the Layup and the Hot Step (they score; ordinary blocks refused for the Hot Step), The Reach (a shot
// from inside is blocked LOOSE, one from outside is not; a pump-fake pass inside it is knocked away), OUT OF THIS
// WORLD (no possession), Alley (solo, and the teammate's real pass in a 2v2), Poster (the dunk over the man, who goes
// down), Extraterrestrial (the caps), freedom, a determinism hash and the no-leak checks. Every sim test watches the
// ball's integrity.
import { makeSim } from './harness.js';
import { ACT, EV } from '../play/contracts.js';
import { SHOOT_EV, rimOf } from '../play/shoot.js';
import { FINISH_EV } from '../play/finish.js';
import { ScriptedController } from '../../control/scripted.js';
import { P } from '../parity/index.js';
import { SUPER, DRIBBLE, SHIFT, DOM, DLAYUP, HOTSTEP, REACH, AWAKEN, ALLEY, POSTER, ZONE } from '../styles/alien/config.js';

await import('../styles/alien/index.js');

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
// a practice court with the play layer: you (ALIEN unless style says otherwise, team 0) and the listed athletes, in feet
// from the hoop you attack: { d (out from the baseline), s (sideways) }
async function court({ seed = 7, ball = false, at = { d: 25, s: 0 }, others = [], style = 'alien' } = {}, fn) {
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
    out.alienStatuses = (q = p) => (q.anime?.statuses || []).filter((s) => String(s.id).startsWith('alien.') || String(s.source || '').startsWith('alien.')).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
// a full-court team game (2v2) with every other athlete standing still (a real match: the special scoring needs one).
// `at` = { d, s }: feet out from the rim ALIEN attacks, sideways; `ball`: ALIEN gets the ball
async function team({ seed = 5, ball = true, at = { d: 15, s: 0 } } = {}, fn) {
  const sim = await makeSim({ seed, mode: '2v2', play: true, you: { style: 'alien', brain: 'idle' } });
  try {
    const m = sim.match, pl = sim.play, L = sim.layer, E = L.engine, p = sim.you;
    sim.until(() => m.state === 'live', 8);
    for (const a of sim.world.athletes) if (a !== p) a.ctrl = new ScriptedController(() => ({}));
    if (p.anime?.style?.id !== 'alien') L.equip(p, 'alien');
    const h = E.attackHoop(p), c = rimOf(h), mid = (sim.world.hoops[0].x + sim.world.hoops[1].x) / 2;
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const others = sim.world.athletes.filter((a) => a !== p);
    // (ball: false - the ball goes to a teammate, never left in his hands from the tip)
    if (ball) pl.ball.restart(p, { why: 'test' });
    else { const mate = sim.world.athletes.find((a) => a !== p && m.teamOf(a) === m.teamOf(p)); if (mate) pl.ball.restart(mate, { why: 'test' }); }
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
    out.alienStatusesOf = (q) => (q.anime?.statuses || []).filter((x) => String(x.id).startsWith('alien.') || String(x.source || '').startsWith('alien.')).map((x) => x.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const stages = (ev, type) => ev.filter((e) => e.type === type).map((e) => e.stage);
const scoredBy = (ev, who) => ev.filter((e) => e.type === SHOOT_EV.SCORED && e.who === who);
const cdOf = (L, p, slot) => L.state(p).slots[slot].cd;
const stunned = (q) => (q.anime?.statuses || []).some((s) => s.flags?.stunned || s.cat === 'stun');
const bodyOf = (p) => ({ H: r3(p.d.H), sh: r3(p.d.shoulderHalf), hip: r3(p.d.hipHalf), arm: r3(p.d.armLen) });
const looseBall = (sim) => sim.balls.find((b) => !b.heldBy && !b.test) || null;

export const tests = {
  // ---------------------------------------------------------------- passive: SUPERNATURAL
  // the same athlete as another Style and as ALIEN: taller and longer-armed, the shoulders and hips unchanged (the
  // footprint never grows); unequip -> the body is his own again; equip again -> back
  async supernaturalBody() {
    const base = await court({ style: 'goat', at: { d: 25, s: 0 } }, async (o) => bodyOf(o.p));
    return court({ at: { d: 25, s: 0 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const on = { form: pl.forms.has(p, SUPER.form), ...bodyOf(p) };
      L.unequip(p); sim.run(0.1, null, NO_STOP);
      const off = { form: pl.forms.has(p, SUPER.form), ...bodyOf(p) };
      L.equip(p, 'alien'); sim.run(0.1, null, NO_STOP);
      const again = { form: pl.forms.has(p, SUPER.form), ...bodyOf(p) };
      const kH = on.H / base.H, kArm = on.arm / base.arm;
      const ok = on.form && kH > 1.1 && kH < SUPER.height + 0.01 && kArm > 1.1 && on.sh === base.sh && on.hip === base.hip
        && !off.form && off.H === base.H && off.arm === base.arm && again.form && again.H === on.H;
      return { ok, base, on, off, again, kH: r3(kH), kArm: r3(kArm) };
    });
  },
  // the body stays through a match's end (forms cleared: it is put back); a Zone or an Awakening on another Style never
  // gives it; the taller body is a real reach: his standing block reach is higher
  async supernaturalKept() {
    return team({ ball: false, at: { d: 20, s: 0 } }, async (o) => {
      const { sim, p, pl, L, mates } = o;
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.2, null, NO_STOP);
      const after = pl.forms.has(p, SUPER.form);
      const q = mates[0];
      const other = { style: q.anime?.style?.id, form: pl.forms.has(q, SUPER.form) };
      const reach = r3(p.d.H + p.d.armLen), reachQ = r3(q.d.H + q.d.armLen);
      void L;
      const ok = after && !other.form && other.style !== 'alien' && reach > reachQ;
      return { ok, after, other, reach, reachQ };
    });
  },
  // ---------------------------------------------------------------- C on ball: ALIEN DRIBBLE -> ALIEN SHIFT
  // a defender right in front is stunned; C becomes ALIEN SHIFT with two uses; no ball: the toast
  async dribbleStunsAndShift() {
    const none = await court({ ball: false }, async (o) => { const r = o.L.activate(o.p, 'a1'); return r.ok || r.reason; });
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'Q', d: 22.5, s: 0.5, team: 1 }] }, async (o) => {
      const { sim, p, L, Q, G } = o;
      const ev = listen(sim, ['alien:dribble']);
      const x0 = { ...p.pos }, r = L.activate(p, 'a1');
      let qStun = false;
      sim.run(0.75, () => { if (stunned(Q)) qStun = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'alien:dribble'), start = ev.find((e) => e.stage === 'start');
      const O = L.state(p).slots.a1?.override;
      const moved = D2(x0, p.pos);
      const ok = none === DRIBBLE.toastBall && r.ok && st.includes('start') && st.includes('end') && start.victims.includes(Q) && qStun
        && O?.id === 'alien.shift' && O.uses === DRIBBLE.shiftUses && moved > 1 && moved < DRIBBLE.creep + 1 && !!p.ball && G.ok();
      return { ok, none, r: r.ok || r.reason, stages: st, qStun, override: O && { id: O.id, uses: O.uses }, moved: r3(moved), guard: G.brief() };
    });
  },
  // the Shift: the ball leaves his hand LOOSE (nobody holds it for a moment), he steps into it and recovers it; twice;
  // then C is Alien Dribble again, on its cooldown
  async shiftLooseAndRecovered() {
    return court({ ball: true, at: { d: 26, s: 0 }, others: [{ name: 'Q', d: 22.5, s: 1.5, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, G } = o;
      L.activate(p, 'a1'); sim.run(0.8, null, NO_STOP);
      const ev = listen(sim, ['alien:shift']);
      const shifts = [];
      for (let i = 0; i < 2; i++) {
        const x0 = { ...p.pos }, r = L.activate(p, 'a1');
        let loose = false;
        sim.run(1.0, () => { if (!pl.holder()) loose = true; }, NO_STOP);
        const lb = looseBall(sim);
        shifts.push({ r: r.ok || r.reason, loose, moved: r3(D2(x0, p.pos)), has: !!p.ball, lb: lb && [r3(lb.x - p.pos.x), r3(lb.y - p.pos.y), r3(lb.z), r3(lb.vx), r3(lb.vy)], p: [r3(p.pos.x), r3(p.pos.y)] });
        sim.run(0.2, null, NO_STOP);
      }
      ev.off();
      const st = stages(ev, 'alien:shift');
      const a1 = L.state(p).slots.a1;
      const ok = shifts.every((s) => s.r === true && s.loose && s.has && s.moved > SHIFT.len - 1.5) && st.filter((x) => x === 'release').length === 2
        && st.filter((x) => x === 'recover').length === 2 && !a1.override && a1.id === 'alien.dribble' && a1.cd > 50 && G.ok();
      return { ok, shifts, stages: st, a1: { id: a1.id, cd: r3(a1.cd), override: a1.override?.id ?? null }, guard: G.brief() };
    });
  },
  // the ball is really loose: a man standing where it lands takes it (the shift goes away from the closest defender)
  async shiftTakenByOpponent() {
    return court({ ball: true, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl, E, G } = o;
      L.activate(p, 'a1'); sim.run(0.8, null, NO_STOP);
      // the closest defender on one side, another man on the other side where the ball will land
      const h = E.attackHoop(p), c = rimOf(h), F = { x: (c.x - p.pos.x) / D2(c, p.pos), y: (c.y - p.pos.y) / D2(c, p.pos) }, R = { x: -F.y, y: F.x };
      const near = sim.add({ name: 'N', x: p.pos.x + R.x * 2.6, y: p.pos.y + R.y * 2.6, brain: 'idle', facing: 0 }); near.animeTeam = 1;
      const L0 = SHIFT.len + SHIFT.ballLead;
      const far = sim.add({ name: 'T', x: p.pos.x - R.x * L0, y: p.pos.y - R.y * L0, brain: 'idle', facing: 0 }); far.animeTeam = 1;
      sim.run(0.05, null, NO_STOP);
      const ev = listen(sim, ['alien:shift']);
      const r = L.activate(p, 'a1');
      sim.run(1.2, null, NO_STOP);
      ev.off();
      const taken = ev.find((e) => e.stage === 'taken');
      const ok = r.ok && !!taken && taken.by === far && pl.holder() === far && !p.ball && G.ok();
      return { ok, r: r.ok || r.reason, stages: stages(ev, 'alien:shift'), by: taken?.by?.name ?? null, holder: pl.holder()?.name ?? null, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V on ball: DOMINANCE
  async dominanceRefusals() {
    const far = await court({ ball: true, at: { d: 30, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return { r: r.ok || r.reason, cd: cdOf(o.L, o.p, 'a2') }; });
    const close = await court({ ball: true, at: { d: 6, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return { r: r.ok || r.reason, cd: cdOf(o.L, o.p, 'a2') }; });
    const ok = far.r === DOM.toastFar && close.r === DOM.toastClose && far.cd === 0 && close.cd === 0;
    return { ok, far, close };
  },
  // the man in front is pinned (stunned, held right in front of him) and pushed back toward the rim; then C / V are
  // LAYUP / HOT STEP for a moment
  async dominancePinsAndPair() {
    return court({ ball: true, at: { d: 19, s: 0 }, others: [{ name: 'Q', d: 15, s: 0.3, team: 1 }] }, async (o) => {
      const { sim, p, L, Q, h, G } = o;
      const ev = listen(sim, ['alien:dominance']);
      const c = rimOf(h), dQ0 = D2(Q.pos, c), r = L.activate(p, 'a2');
      let maxGap = 0, minGap = 99, pinned = false;
      sim.run(1.3, () => {
        if (stunned(Q)) pinned = true;
        if (o.pl && L.state(p).slots.a2.override == null && ev.some((e) => e.stage === 'push') && !ev.some((e) => e.stage === 'pair')) { const g = D2(Q.pos, p.pos); maxGap = Math.max(maxGap, g); minGap = Math.min(minGap, g); }
      }, NO_STOP);
      ev.off();
      const st = stages(ev, 'alien:dominance'), grab = ev.find((e) => e.stage === 'grab');
      const s = L.state(p).slots;
      const ok = r.ok && grab?.victim === Q && pinned && ['grab', 'push', 'pair'].every((x) => st.includes(x)) && D2(Q.pos, c) < dQ0 - 1.5
        && maxGap < DOM.stuckGap + 0.6 && s.a1.override?.id === 'alien.domLayup' && s.a2.override?.id === 'alien.hotStep' && !!p.ball && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, pinned, dQ: [r3(dQ0), r3(D2(Q.pos, c))], gap: [r3(minGap), r3(maxGap)], pair: [s.a1.override?.id, s.a2.override?.id], guard: G.brief() };
    });
  },
  // the pair scores: LAYUP (a real layup, 2 points); HOT STEP (two hops and a dunk, 2 points); using one ends the other
  async layupAndHotStepScore() {
    const run = (slot) => team({ ball: true, at: { d: 19, s: 0 } }, async (o) => {
      const { sim, p, L, G } = o;
      const s0 = o.score();
      const d = L.activate(p, 'a2'); sim.run(1.35, null, NO_STOP);
      const ev = listen(sim, ['alien:domLayup', 'alien:hotStep', SHOOT_EV.SCORED]);
      const other = slot === 'a1' ? 'a2' : 'a1';
      const r = L.activate(p, slot);
      sim.run(0.1, null, NO_STOP);
      const otherGone = !L.state(p).slots[other].override;
      sim.run(4, null, NO_STOP);
      ev.off();
      return { dom: d.ok || d.reason, r: r.ok || r.reason, pts: o.score() - s0, otherGone, st: [...stages(ev, 'alien:domLayup'), ...stages(ev, 'alien:hotStep')], g: G.ok() };
    });
    const lay = await run('a1'), hot = await run('a2');
    const ok = lay.dom === true && lay.r === true && lay.pts === 2 && lay.otherGone && lay.st.includes('score') && lay.g
      && hot.dom === true && hot.r === true && hot.pts === 2 && hot.otherGone && hot.st.filter((x) => x === 'hop').length === 2 && hot.st.includes('score') && hot.g;
    return { ok, lay, hot };
  },
  // the Hot Step is "normally unblockable": an ordinary jump block at the rim is refused through it
  async hotStepRefusesOrdinaryBlock() {
    return court({ ball: true, at: { d: 19, s: 0 }, others: [{ name: 'B', d: 4.5, s: 0.5, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, B, G } = o;
      L.activate(p, 'a2'); sim.run(1.35, null, NO_STOP);
      const ev = listen(sim, [EV.BLOCK, 'alien:hotStep', FINISH_EV.RIM]);
      const r = L.activate(p, 'a2');
      let jumped = false;
      sim.run(3, () => { if (!jumped && ev.some((e) => e.stage === 'takeoff')) { jumped = true; pl.actions.request?.(B, ACT.JUMP, {}); } }, NO_STOP);
      ev.off();
      const blocked = ev.some((e) => e.type === EV.BLOCK && e.shooter === p);
      const ok = r.ok && jumped && !blocked && stages(ev, 'alien:hotStep').includes('rim') && G.ok();
      return { ok, r: r.ok || r.reason, jumped, blocked, stages: stages(ev, 'alien:hotStep'), guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- V off ball: THE REACH
  // a shot from a shooter inside the dome is blocked LOOSE (no possession awarded, nothing scored); from outside the
  // dome the same shot goes up untouched
  async reachBlocksInsideOnly() {
    const shoot = (M) => (M) => M;
    void shoot;
    const run = (d) => court({ at: { d: 14, s: 0 }, others: [{ name: 'M', d, s: 3, team: 1, ball: true }] }, async (o) => {
      const { sim, p, L, pl, M, h, G } = o;
      const ev = listen(sim, ['alien:reach', EV.BLOCK, SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const r = L.activate(p, 'a2');
      sim.run(0.2, null, NO_STOP);
      const c = h.rimCenter();
      const sh = pl.shoot.begin(M, { aim: { x: c.x, y: c.y }, hold: true });
      let holderAfter = 'x', loose = false;
      sim.run(3, () => {
        const b = ev.find((e) => e.type === EV.BLOCK);
        if (b && holderAfter === 'x') { holderAfter = pl.holder()?.name ?? null; loose = !!looseBall(sim); }
      }, NO_STOP);
      ev.off();
      const blk = ev.find((e) => e.type === EV.BLOCK && e.who === p);
      return { r: r.ok || r.reason, sh: sh.ok, block: !!blk, outcome: blk?.outcome ?? null, holderAfter, loose, scored: scoredBy(ev, M).length, released: ev.some((e) => e.type === SHOOT_EV.RELEASE && e.who === M), st: stages(ev, 'alien:reach'), cd: cdOf(L, p, 'a2'), g: G.ok() };
    });
    const inside = await run(20), outside = await run(30);
    const ok = inside.r === true && inside.sh && inside.block && inside.outcome === 'loose' && inside.holderAfter === null && inside.loose && inside.scored === 0 && inside.st.includes('block') && inside.cd > 50 && inside.g
      && outside.r === true && outside.released && !outside.block && outside.g;
    return { ok, inside, outside };
  },
  // a pump-fake pass inside the dome is knocked away; with the ball he can't raise it (V is Dominance)
  async reachPumpAndBall() {
    const withBall = await court({ ball: true, at: { d: 30, s: 0 } }, async (o) => { const r = o.L.activate(o.p, 'a2'); return r.ok || r.reason; });
    return court({ at: { d: 14, s: 0 }, others: [{ name: 'M', d: 18, s: 3, team: 1, ball: true }, { name: 'K', d: 18, s: -8, team: 1 }] }, async (o) => {
      const { sim, p, L, pl, M, K, G } = o;
      const ev = listen(sim, ['alien:reach']);
      const r = L.activate(p, 'a2');
      sim.run(0.2, null, NO_STOP);
      const pass = pl.pass.throw(M, { to: K, pump: true });
      sim.run(1.5, null, NO_STOP);
      ev.off();
      const pump = ev.find((e) => e.stage === 'pump');
      const ok = withBall === DOM.toastFar && r.ok && pass?.ok && !!pump && !K.ball && G.ok();
      return { ok, withBall, r: r.ok || r.reason, pass: pass ? pass.ok ?? pass : null, pump: !!pump, kHas: !!K.ball, guard: G.brief() };
    });
  },
  // The Reach's global cooldown: his other moves wait REACH.gcd s (an ordinary cooldown the HUD counts down), then work
  async reachGlobalCooldown() {
    return court({ at: { d: 14, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G } = o;
      const r = L.activate(p, 'a2');
      const cd = (id) => r3(L.abilities.stateOf(p, { id }).cd);
      const at0 = { dribble: cd('alien.dribble'), dom: cd('alien.dominance'), reach: cd('alien.reach') };
      sim.run(REACH.dur + 0.5, null, NO_STOP);
      pl.ball.restart(p, { why: 'test' });
      const dr = L.activate(p, 'a1');
      const ok = r.ok && at0.dribble === REACH.gcd && at0.dom === REACH.gcd && at0.reach > 50 && dr.ok && G.ok();
      return { ok, r: r.ok || r.reason, at0, dribble: dr.ok || dr.reason };
    });
  },
  // ---------------------------------------------------------------- OUT OF THIS WORLD
  // no possession: refused with the ball; without it: the Alley / Reach / Poster slots, a little higher jump
  async awakenNoBall() {
    const withBall = await court({ ball: true, at: { d: 25, s: 0 } }, async (o) => { const r = o.awaken(); return r.ok || r.reason; });
    return court({ ball: false, at: { d: 25, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const j0 = P('jump.height', p);
      const r = o.awaken(); sim.run(3.2, null, NO_STOP);
      const s = L.state(p).slots, on = { slots: [s.a1?.id, s.a2?.id, s.a3?.id], jump: r3(P('jump.height', p) / j0), form: o.pl.forms.has(p, SUPER.form) };
      L.meters.endAwaken(p, 'test'); sim.run(0.2, null, NO_STOP);
      const off = { jump: r3(P('jump.height', p) / j0), form: o.pl.forms.has(p, SUPER.form) };
      const ok = withBall !== true && r.ok && on.slots[0] === 'alien.alley' && on.slots[2] === 'alien.poster' && Math.abs(on.jump - AWAKEN.jump) < 0.01 && on.form && off.jump === 1 && off.form;
      return { ok, withBall, r: r.ok || r.reason, on, off };
    });
  },
  // ---------------------------------------------------------------- C awakened: ALLEY
  // solo, with the ball: the long leap from the arc and the dunk (2 points); once
  async alleySolo() {
    return team({ ball: false, at: { d: 22, s: 0 } }, async (o) => {
      const { sim, p, L, pl, G } = o;
      o.awaken();
      pl.ball.restart(p, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      const s0 = o.score(), x0 = { ...p.pos };
      const ev = listen(sim, ['alien:alley', SHOOT_EV.SCORED]);
      const r = L.activate(p, 'a1');
      let maxZ = 0;
      sim.run(4, () => { maxZ = Math.max(maxZ, p.z || 0); }, NO_STOP);
      ev.off();
      const again = L.activate(p, 'a1');
      const st = stages(ev, 'alien:alley');
      const ok = r.ok && ['crouch', 'leap', 'dunk', 'score'].every((x) => st.includes(x)) && o.score() - s0 === 2 && maxZ > 3 && D2(x0, p.pos) > 8 && again.ok !== true && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, pts: o.score() - s0, maxZ: r3(maxZ), went: r3(D2(x0, p.pos)), again: again.ok || again.reason, guard: G.brief() };
    });
  },
  // a teammate with the ball: he is reserved, throws the REAL pass, Alien catches it in the air and dunks (2 points);
  // the refusals: too far from the rim; the ball with an opponent
  async alleyWithTeammate() {
    return team({ ball: false, at: { d: 22, s: 4 } }, async (o) => {
      const { sim, p, L, pl, mates, opps, c, G } = o;
      o.awaken();
      const m = mates[0];
      place(sim, m, c.x + o.h.dir * 26, c.y - 10, 0);
      pl.ball.restart(m, { why: 'test' }); sim.run(0.1, null, NO_STOP);
      // too far first
      place(sim, p, c.x + o.h.dir * 33, c.y + 4, 0); sim.run(0.05, null, NO_STOP);
      const far = L.activate(p, 'a1');
      place(sim, p, c.x + o.h.dir * 22, c.y + 4, Math.PI); sim.run(0.05, null, NO_STOP);
      const s0 = o.score();
      const ev = listen(sim, ['alien:alley', SHOOT_EV.SCORED, EV.PASS_CATCH]);
      const r = L.activate(p, 'a1');
      let R = 0;
      sim.run(4, () => { R = Math.max(R, pl.reserve.list().length); }, NO_STOP);
      ev.off();
      const st = stages(ev, 'alien:alley'), pass = ev.find((e) => e.stage === 'pass');
      // the ball with an opponent: refused
      const opp = await team({ ball: false, at: { d: 22, s: 0 } }, async (q) => { q.awaken(); q.pl.ball.restart(q.opps[0], { why: 'test' }); q.sim.run(0.1, null, NO_STOP); const x = q.L.activate(q.p, 'a1'); return x.ok || x.reason; });
      void opps;
      const ok = far.reason === ALLEY.toastFar && r.ok && pass?.ok === true && pass.from === m && ['leap', 'pass', 'catch', 'dunk', 'score'].every((x) => st.includes(x)) && R >= 1
        && o.score() - s0 === 2 && pl.reserve.list().length === 0 && opp === ALLEY.toastMate && G.ok();
      return { ok, far: far.ok || far.reason, r: r.ok || r.reason, stages: st, pts: o.score() - s0, R, opp, guard: G.brief() };
    });
  },
  // ---------------------------------------------------------------- B awakened: POSTER
  // on their side with the ball: the drive, the rise over the man in the way, the dunk (2 points); he goes down
  async posterOverDefender() {
    return team({ ball: false, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl, opps, c, G } = o;
      o.awaken();
      pl.ball.restart(p, { why: 'test' });
      const v = opps[0];
      place(sim, v, c.x + o.h.dir * 6, c.y + 0.5, Math.PI);
      sim.run(0.1, null, NO_STOP);
      const s0 = o.score();
      const ev = listen(sim, ['alien:poster', SHOOT_EV.SCORED, 'play:ragdoll.start']);
      const r = L.activate(p, 'a3');
      let down = false;
      sim.run(4.5, () => { if (v.down || pl.ragdoll?.active?.(v)) down = true; }, NO_STOP);
      ev.off();
      const st = stages(ev, 'alien:poster'), imp = ev.find((e) => e.stage === 'impact');
      const ok = r.ok && ['drive', 'rise', 'impact', 'score'].every((x) => st.includes(x)) && ev.find((e) => e.stage === 'drive')?.victim === v && (imp?.victims || []).includes(v) && down
        && o.score() - s0 === 2 && pl.reserve.list().length === 0 && G.ok();
      return { ok, r: r.ok || r.reason, stages: st, victim: ev.find((e) => e.stage === 'drive')?.victim?.name ?? null, down, pts: o.score() - s0, guard: G.brief() };
    });
  },
  async posterRefusals() {
    return team({ ball: false, at: { d: 26, s: 0 } }, async (o) => {
      const { sim, p, L, pl, c } = o;
      o.awaken();
      const noBall = L.activate(p, 'a3');
      pl.ball.restart(p, { why: 'test' });
      place(sim, p, c.x + o.h.dir * 60, c.y, 0); sim.run(0.1, null, NO_STOP);
      const side = L.activate(p, 'a3');
      const ok = noBall.reason === POSTER.toastBall && side.reason === POSTER.toastSide;
      return { ok, noBall: noBall.ok || noBall.reason, side: side.ok || side.reason };
    });
  },
  // ---------------------------------------------------------------- T: EXTRATERRESTRIAL
  async zoneCaps() {
    return court({ ball: false, at: { d: 25, s: 0 } }, async (o) => {
      const { sim, p, L } = o;
      const keys = ['block.r', 'block.active.to', 'steal.range', 'jump.height', 'shoot.range.three'];
      const b0 = Object.fromEntries(keys.map((k) => [k, P(k, p)]));
      L.meters.add(p, 'zone', 1); const r = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      const on = Object.fromEntries(keys.map((k) => [k, r3(P(k, p) / b0[k])]));
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      const off = Object.fromEntries(keys.map((k) => [k, r3(P(k, p) / b0[k])]));
      const want = { 'block.r': ZONE.blockR, 'block.active.to': ZONE.blockTime, 'steal.range': ZONE.steal, 'jump.height': ZONE.jump, 'shoot.range.three': ZONE.range };
      const ok = r.ok && keys.every((k) => Math.abs(on[k] - want[k]) < 0.01 && off[k] === 1);
      return { ok, r: r.ok || r.reason, on, off };
    });
  },
  // ---------------------------------------------------------------- freedom, determinism, leaks
  async freedom() {
    return court({ ball: true, at: { d: 18, s: -3 } }, async (o) => {
      const { sim, p, L, G } = o;
      const d = L.activate(p, 'a1'); sim.run(3, null, NO_STOP);
      const keys = Object.keys(L.state(p).slots);
      const ok = d.ok && keys.every((k) => ['a1', 'a2', 'a3', 'awaken', 'zone'].includes(k)) && G.ok();
      return { ok, dribble: d.ok || d.reason, keys };
    });
  },
  async determinism() {
    const runOnce = () => court({ seed: 9, ball: true, at: { d: 20, s: 1 }, others: [{ name: 'Q', d: 16, s: 1.5, team: 1 }] }, async (o) => {
      const { sim, p, L, Q } = o;
      const ev = listen(sim, ['alien:dribble', 'alien:shift', 'alien:dominance', 'alien:domLayup', SHOOT_EV.RELEASE, SHOOT_EV.SCORED]);
      const trace = [];
      let f = 0;
      L.activate(p, 'a1');
      sim.run(0.8, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(Q.pos.x), r3(Q.pos.y)]); }, NO_STOP);
      L.activate(p, 'a1');
      sim.run(1.0, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      L.activate(p, 'a2');
      sim.run(1.4, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(Q.pos.x), r3(Q.pos.y)]); }, NO_STOP);
      L.activate(p, 'a1');
      sim.run(3, () => { if (f++ % 6 === 0) trace.push([r3(p.pos.x), r3(p.pos.y), r3(p.z || 0)]); }, NO_STOP);
      ev.off();
      const s = JSON.stringify({ trace, ev: ev.map((e) => [e.type, e.stage ?? null, e.why ?? null, r3(e.t)]) });
      let hsh = 2166136261; for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 16777619) >>> 0; }
      return { hsh, n: trace.length, events: ev.length, list: ev.map((e) => e.stage || e.why).join(' ') };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hsh === b.hsh && a.n > 40 && a.events > 6, a, b };
  },
  async noLeaks() {
    return team({ ball: false, at: { d: 20, s: 4 } }, async (o) => {
      const { sim, p, L, pl } = o;
      const all = () => sim.world.athletes.flatMap((a) => o.alienStatusesOf(a).map((id) => `${a.name}:${id}`)).filter((x) => !x.endsWith('alien.supernatural.boot'));
      const out = {};
      const rr = L.activate(p, 'a2'); sim.run(0.3, null, NO_STOP);
      out.reach = rr.ok || rr.reason; out.vol = pl.block.volumes().filter((v) => v.source === 'alien.reach').length;
      o.awaken();
      pl.ball.restart(p, { why: 'test' });
      const pr = L.activate(p, 'a3'); sim.run(0.3, null, NO_STOP);
      out.poster = pr.ok || pr.reason;
      out.midR = pl.reserve.list().length;
      L.meters.endAwaken(p, 'test');
      sim.run(12, null, NO_STOP);
      out.awaken = { statuses: all(), R: pl.reserve.list().length, vol: pl.block.volumes().filter((v) => v.source === 'alien.reach').length, forms: pl.forms.of(p).map((f) => f.id) };
      L.meters.add(p, 'zone', 1); const zr = L.activate(p, 'zone'); sim.run(0.2, null, NO_STOP);
      out.zoneOn = all().length; out.zr = zr.ok || zr.reason;
      L.meters.endZone(p, 'test'); sim.run(0.1, null, NO_STOP);
      out.zone = { statuses: all(), mods: sim.world.athletes.reduce((n, a) => n + pl.mods.list(a).length, 0) };
      L.cleanupSource(p, 'leave'); L.unequip(p); sim.run(0.1, null, NO_STOP);
      out.leave = { statuses: all(), runs: (p.anime?.runs || []).filter((r) => !r.done).length, forms: pl.forms.of(p).length, noCatch: p.noCatch === true };
      L.equip(p, 'alien'); sim.run(0.1, null, NO_STOP);
      pl.emit(EV.MATCH + 'results', { who: null }); sim.run(0.1, null, NO_STOP);
      out.end = { statuses: all(), R: pl.reserve.list().length, forms: pl.forms.of(p).map((f) => f.id) };
      const ok = out.reach === true && out.vol === 1 && out.poster === true && out.midR === 1 && out.awaken.statuses.length === 0 && out.awaken.R === 0 && out.awaken.vol === 0
        && out.awaken.forms.join() === SUPER.form && out.zoneOn > 0 && out.zone.statuses.length === 0 && out.zone.mods === 0
        && out.leave.statuses.length === 0 && out.leave.runs === 0 && out.leave.forms === 0 && !out.leave.noCatch
        && out.end.statuses.length === 0 && out.end.R === 0 && out.end.forms.join() === SUPER.form;
      return { ok, ...out };
    });
  },
};
