// FLASH tests (directive s.19 "Flash" + the shared systems that touch it): `node tools/anime-test.mjs flash`.
// Every test is a real headless game through the harness (tests/harness.js) with the flash Style, and every one watches
// possession on every substep (never two holders, never a shared Ball, never a lost ball).
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { COURT, HOOPS } from '../../config.js';
import { AI, chooseVariant } from '../styles/flash/index.js';
import { DASH, QUICK, SHOOT, WON, ZONE } from '../styles/flash/config.js';
import { threeLineDist, fwdOf, rgtOf } from '../styles/flash/court.js';
import * as FLASH_AI from '../styles/flash/ai.js';
import { createStylesAI, registerHints } from '../ai/index.js';
import { createStylesLayer } from '../core/layer.js';
import { Hoop, setBallSurface } from '../../hoop.js';
import { setColliders } from '../../collide.js';
import { World } from '../../game/world.js';
import { bodyContact } from '../../contact/body.js';
import { handContact } from '../../contact/hands.js';
import { setSpaceAthletes } from '../../dribble/space.js';
import { PROFILES, loadProfiles } from '../../athlete/profiles.js';
import { ARENA_COLLIDERS, arenaSurface } from '../arena.js';
import { simFrame } from '../sim.js';
import { startTeamGame } from '../modes/team.js';

registerHints('flash', FLASH_AI);

const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r3 = (v) => Math.round(v * 1000) / 1000;
const H0 = HOOPS[0];

// possession, every substep: holders, shared Balls, the ball count (held + free game balls)
function watch(sim) {
  const W = { substeps: 0, double: 0, shared: 0, lost: 0, extra: 0, n0: null };
  const stage = (w) => {
    W.substeps++;
    const hs = w.athletes.filter((a) => a.ball);
    if (hs.length > 1) W.double++;
    if (new Set(hs.map((a) => a.ball)).size < hs.length) W.shared++;
    const free = sim.balls.filter((b) => !b.test).length, n = free + hs.length;
    if (W.n0 == null) W.n0 = n;                    // (as many balls as the game started with: 1, or 0 on an empty court)
    if (n < W.n0) W.lost++; if (n > W.n0) W.extra++;
  };
  sim.world.stages.push(stage);
  W.ok = () => W.double === 0 && W.shared === 0 && W.lost === 0 && W.extra === 0;
  W.sum = () => ({ substeps: W.substeps, double: W.double, shared: W.shared, lost: W.lost, extra: W.extra });
  return W;
}
const place = (sim, p, x, y, face) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; };
function events(L, types) {
  const out = [];
  for (const t of types) L.bus.on(t, (e) => out.push({ type: t, ...e }));
  return out;
}
// a practice court with you (Flash) and whoever is listed: [{ name, x, y, face, brain, ball, style }]
async function court({ seed = 7, ball = true, at = null, face = null, others = [], brain = 'idle' } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { style: 'flash', ball, brain } });
  const p = sim.you, W = watch(sim);
  const x = at?.x ?? H0.x + 25, y = at?.y ?? H0.y;
  place(sim, p, x, y, face ?? Math.atan2(H0.y - y, H0.x - x));
  const os = others.map((o) => { const q = sim.add({ name: o.name || 'D', x: o.x, y: o.y, brain: o.brain || 'idle', ball: !!o.ball, style: o.style }); place(sim, q, o.x, o.y, o.face ?? Math.atan2(y - o.y, x - o.x)); return q; });
  sim.run(0.4);
  return { sim, L: sim.layer, p, W, os };
}
const awaken = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });

export const tests = {
  // ---------------------------------------------------------------- the Style is complete
  registered() {
    const S = getStyle('flash'), bad = validateStyle('flash');
    const ids = ['flash.dash', 'flash.quickstep', 'flash.shoot', 'flash.alreadyWon'];
    const icons = ids.every((id) => { const a = getAbility(id); return a?.icon?.px?.length && a.icon.px.every((r) => r.length <= 9) && a.icon.px.length <= 9 && a.name; });
    const ai = ['flash.dash', 'flash.quickstep', 'flash.shoot', 'flash.alreadyWon', 'awaken', 'zone'].every((k) => typeof AI[k]?.want === 'function' && typeof AI[k]?.intent === 'function' && AI[k].why);
    const ok = !bad.length && icons && ai && S.awakening?.name === 'I AM SPEED' && S.awakening.slots.a3 === 'flash.alreadyWon'
      && getZone('flash.speedDribble')?.name === 'SPEED DRIBBLE' && S.dev?.forces?.length >= 6 && typeof S.dev.draw === 'function' && S.palette.main && S.blurb && S.moves.length;
    return { ok, bad, icons, ai, cooldowns: ids.map((id) => getAbility(id).cooldown) };
  },
  // ---------------------------------------------------------------- Dash
  async dashOnBall() {
    const { sim, L, p, W } = await court({});
    const p0 = { ...p.pos }, ev = events(L, ['ability:resolve']);
    const r = L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
    let peak = 0, kept = true;
    sim.run(0.8, () => { peak = Math.max(peak, Math.hypot(p.vel.x, p.vel.y)); if (!p.ball) kept = false; });
    const dist = D2(p.pos, p0), res = ev.find((e) => e.ab?.id === 'flash.dash');
    const ok = r.ok && dist > 11 && dist < 20 && kept && peak > 40 && res?.ok && W.ok() && L.state(p).slots.a1.cd > 45;
    return { ok, dist: r3(dist), peak: r3(peak), kept, result: res?.result, poss: W.sum() };
  },
  async dashOffBall() {
    const { sim, L, p, W } = await court({ ball: false });
    const p0 = { ...p.pos };
    const out = [];
    for (const dir of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }]) {
      withDev(() => L.dev.resetCooldowns(p));
      const a = { ...p.pos }, r = L.activate(p, 'a1', { dir });
      sim.run(0.8);
      out.push({ ok: r.ok, dx: r3(p.pos.x - a.x), dy: r3(p.pos.y - a.y) });
    }
    const ok = out.every((o) => o.ok) && out[0].dx > 10 && out[1].dx < -10 && out[2].dy > 10 && !p.ball && W.ok();
    return { ok, out, poss: W.sum(), moved: r3(D2(p.pos, p0)) };
  },
  async dashBoundary() {
    // practice (full court): straight at the sideline from 5 ft away
    const a = await court({ at: { x: H0.x + 20, y: COURT.y + 5 } });
    const r = a.L.activate(a.p, 'a1', { dir: { x: 0, y: -1 } });
    a.sim.run(0.8);
    const inside = a.p.pos.y > COURT.y && a.p.pos.y < COURT.y + COURT.h, ev1 = a.p.anime && r.ok;
    // 1v1 (strict half): at the half line - the dash stops at the legal edge, no turnover
    const sim = await makeSim({ seed: 3, mode: '1v1', you: { style: 'flash', brain: 'idle' }, opp: { brain: 'idle' } });
    const W = watch(sim);
    sim.run(0.5);
    // (straight into live play with the ball: the check-up is the street game's, not what this tests)
    if (!sim.you.ball) return { ok: false, why: 'you have no ball at the start' };
    sim.match.poss.set('live', null, 'test');
    const p = sim.you, mid = COURT.x + COURT.w / 2, hb = sim.match.half;
    place(sim, p, mid - 6 * Math.sign(mid - H0.x), H0.y + 8, H0.x < mid ? 0 : Math.PI);
    if (!p.ball) { const holder = sim.holders()[0]; return { ok: false, why: 'no ball', holder: holder?.name, phase: sim.match.phase }; }
    const poss0 = sim.match.poss?.off === p;
    const r2 = sim.layer.activate(p, 'a1', { dir: { x: Math.sign(mid - H0.x), y: 0 } });
    sim.run(1);
    const legal = p.pos.x > hb.x0 && p.pos.x < hb.x1, stillMine = !!p.ball;
    const ok = r.ok && inside && r2.ok && legal && stillMine && W.ok() && a.W.ok();
    return { ok, practiceY: r3(a.p.pos.y), r2: r2.reason || 'ok', x: r3(p.pos.x), half: [hb.x0, hb.x1], stillMine, poss0, phase: sim.match.phase, poss: W.sum() };
  },
  async dashPhase() {
    // a defender 6 ft in the path: the burst slips through him; with a field status on him, it doesn't
    const run = async (field) => {
      const { sim, L, p, W, os } = await court({ at: { x: H0.x + 30, y: H0.y }, others: [{ name: 'Wall', x: H0.x + 24, y: H0.y }] });
      const d = os[0];
      if (field) L.status.apply(d, { id: 'test.field', cat: 'field', dur: 5 });
      const x0 = p.pos.x;
      L.activate(p, 'a1', { dir: { x: -1, y: 0 } });
      sim.run(0.8);
      return { past: (d.pos.x - p.pos.x) > 1, moved: r3(x0 - p.pos.x), poss: W.ok() };
    };
    const free = await run(false), solid = await run(true);
    return { ok: free.past && !solid.past && free.poss && solid.poss, free, solid };
  },
  // ---------------------------------------------------------------- Quickstep Drive
  async crossoverDirections() {
    const one = async (side) => {
      const x = H0.x + 26, y = H0.y;
      const { sim, L, p, W, os } = await court({ at: { x, y }, face: Math.PI, others: [{ name: 'Guard', x: x - 3.5, y }] });
      const R = rgtOf(p.bodyFacing), s = side === 'right' ? 1 : -1, ev = events(L, ['ability:resolve', 'ankle']);
      const y0 = { ...p.pos };
      const r = L.activate(p, 'a2', { dir: { x: R.x * s, y: R.y * s } });
      sim.run(1.2);
      const res = ev.find((e) => e.type === 'ability:resolve' && e.ab?.id === 'flash.quickstep');
      const lat = (p.pos.x - y0.x) * R.x + (p.pos.y - y0.y) * R.y;
      return { ok: r.ok, variant: res?.result?.variant, move: res?.result?.move, lat: r3(lat), ankle: ev.some((e) => e.type === 'ankle'), down: os[0].down || !!L.status.get(os[0], 'knockdown'), ball: !!p.ball, poss: W.ok() };
    };
    const L1 = await one('left'), R1 = await one('right');
    // no stick: straight ahead into a defender shading to one side -> across, away from him
    const { sim, L, p, os } = await court({ at: { x: H0.x + 26, y: H0.y }, face: Math.PI, others: [{ name: 'Shade', x: H0.x + 22.5, y: H0.y - 1.2 }] });
    const auto = chooseVariant({ p, engine: L.engine, layer: L, intent: {}, rngFor: () => null }, { useForce: false });
    const Rr = rgtOf(p.bodyFacing), shadeSide = (os[0].pos.x - p.pos.x) * Rr.x + (os[0].pos.y - p.pos.y) * Rr.y > 0 ? 'right' : 'left';
    const ok = L1.ok && R1.ok && L1.variant === 'left' && R1.variant === 'right' && L1.lat < -4 && R1.lat > 4 && L1.ball && R1.ball && L1.poss && R1.poss
      && !!(L1.move || R1.move) && auto === (shadeSide === 'right' ? 'left' : 'right');
    return { ok, left: L1, right: R1, auto, shadeSide };
  },
  async backDribble() {
    const x = H0.x + 26, y = H0.y;
    const { sim, L, p, W, os } = await court({ at: { x, y }, face: Math.PI, others: [{ name: 'Press', x: x - 3, y }] });
    const F = fwdOf(p.bodyFacing), ev = events(L, ['ability:resolve']);
    const gap0 = D2(p.pos, os[0].pos);
    const r = L.activate(p, 'a2', { dir: { x: -F.x, y: -F.y } });
    let wobble = false;
    sim.run(1.0, () => { if (L.status.get(os[0], 'stun')) wobble = true; });
    const res = ev.find((e) => e.ab?.id === 'flash.quickstep'), gap = D2(p.pos, os[0].pos);
    const ok = r.ok && res?.result?.variant === 'back' && gap - gap0 >= 4.5 && !!p.ball && wobble && W.ok();
    return { ok, gap0: r3(gap0), gap: r3(gap), move: res?.result?.move, wobble, victims: res?.result?.victims };
  },
  async nearRimLayup() {
    // 10.5 ft out, facing the rim, a defender off to the side: the Eurostep into the engine's own layup
    const x = H0.x + 10.5, y = H0.y + 1;
    const { sim, L, p, W } = await court({ at: { x, y }, others: [{ name: 'Help', x: H0.x + 4, y: H0.y + 5 }] });
    const ev = events(L, ['ability:resolve']);
    let family = null, euro = null, released = false;
    sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'free' && e.why === 'shot' && e.by === p) released = true; });
    const r = L.activate(p, 'a2', { dir: { x: H0.x - x, y: H0.y - y } });
    sim.run(2.5, () => { const pl = p.move?.shot ? p.move.plan : null; if (pl) { family = pl.family || family; if (pl.euroSide) euro = pl.euroSide; } });
    const res = ev.find((e) => e.ab?.id === 'flash.quickstep');
    const ok = r.ok && res?.result?.variant === "euro" && family === "layup" && !!euro && released && W.ok();
    return { ok, variant: res?.result?.variant, family, euro, released, poss: W.sum() };
  },
  async ankleReactions() {
    const x = H0.x + 26, y = H0.y;
    const one = async (o, immune = false) => {
      const { sim, L, p, os } = await court({ at: { x, y }, face: Math.PI, others: [o] });
      if (immune) L.status.apply(os[0], { id: 'test.unbreakable', cat: 'immune', immune: { abilityAnkle: true }, dur: 5 });
      const R = rgtOf(p.bodyFacing), ev = events(L, ['ankle', 'status:resist']);
      L.activate(p, 'a2', { dir: R });
      let fell = false, downFor = 0;
      sim.run(2.2, () => { if (os[0].down) { fell = true; downFor += 1 / 60; } });
      const st = ev.find((e) => e.type === 'ankle');
      return { fell, dur: st ? r3(st.dur) : null, downFor: r3(downFor), resisted: ev.some((e) => e.type === 'status:resist') };
    };
    const square = await one({ name: 'Square', x: x - 3.5, y });
    const far = await one({ name: 'Far', x: x - 10, y });
    const away = await one({ name: 'Away', x: x - 3.5, y, face: Math.PI });              // facing away from the handler
    const behind = await one({ name: 'Behind', x: x + 3.5, y });                         // behind the handler
    const read = await one({ name: 'Read', x: x - 3, y: y + rgtOf(Math.PI).y * 3 });     // already on the new side
    const immune = await one({ name: 'Unbreakable', x: x - 3.5, y }, true);
    const ok = square.fell && square.dur >= 0.8 && square.dur <= 1.2 && !far.fell && !away.fell && !behind.fell && !read.fell && !immune.fell && immune.resisted;
    return { ok, square, far, away, behind, read, immune };
  },
  // ---------------------------------------------------------------- SHOOT!
  async shootNeedsTheDash() {
    const start = { x: H0.x + 23.75 + 14.3, y: H0.y };
    const toHoop = { x: -1, y: 0 };
    const slotAfterDash = async ({ awake, at, dir }) => {
      const c = await court({ at, face: Math.PI });
      if (awake) await awaken(c.L, c.p);
      c.L.activate(c.p, 'a1', { dir });
      c.sim.run(0.7);
      const h = c.L.engine.attackHoop(c.p);
      return { c, fu: c.L.state(c.p).slots.a1.followup?.id || null, line: r3(threeLineDist(c.p.pos.x, c.p.pos.y, h)) };
    };
    const near = await slotAfterDash({ awake: true, at: start, dir: toHoop });
    const notAwake = await slotAfterDash({ awake: false, at: start, dir: toHoop });
    const far = await slotAfterDash({ awake: true, at: { x: H0.x + 32, y: H0.y + 12 }, dir: { x: 0, y: -1 } });
    // use it: a flash to the right (facing the hoop), then a shot with no release error
    const { c } = near, p = c.p, L = c.L, ev = events(L, ['ball:release', 'ability:resolve']);
    const h = L.engine.attackHoop(p), face = Math.atan2(h.y - p.pos.y, h.x - p.pos.x), R = rgtOf(face), a = { ...p.pos };
    let maxHop = 0, prev = { ...p.pos };
    const r = L.activate(p, 'a1', {});
    c.sim.run(1.6, () => { maxHop = Math.max(maxHop, D2(p.pos, prev)); prev = { ...p.pos }; });
    const lat = (p.pos.x - a.x) * R.x + (p.pos.y - a.y) * R.y;
    const rel = ev.find((e) => e.type === 'ball:release');
    const ok = near.fu === 'flash.shoot' && !notAwake.fu && !far.fu && r.ok && lat > SHOOT.dist * 0.7 && maxHop < SHOOT.dist && rel?.exact === true && c.W.ok();
    return { ok, near: { fu: near.fu, line: near.line }, notAwake: notAwake.fu, far: { fu: far.fu, line: far.line }, used: r.ok || r.reason, lateral: r3(lat), maxHopPerFrame: r3(maxHop), exact: rel?.exact ?? null, poss: c.W.sum() };
  },

  // ---------------------------------------------------------------- I HAVE ALREADY WON
  async alreadyWon() {
    const cx = H0.x + 12, cy = H0.y + 2;
    const c = await court({ ball: false, at: { x: H0.x + 26, y: H0.y + 6 }, others: [{ name: 'Carrier', x: cx, y: cy, ball: true, face: Math.PI }] });
    const { sim, L, p, W, os } = c, q = os[0];
    const notAwake = L.check(p, 'a3').reason;
    await awaken(L, p);
    const ev = events(L, ['ability:resolve', 'possession']);
    const r = L.activate(p, 'a3', {});
    let behind = false;
    sim.run(1.6, () => { if (!behind && L.state(p).running.some((x) => x.phase === 'reveal')) behind = D2(p.pos, q.pos) < WON.behind + 1.5; });
    const res = ev.find((e) => e.type === 'ability:resolve' && e.ab?.id === 'flash.alreadyWon');
    const again = L.check(p, 'a3').reason;
    const ok1 = r.ok && res?.ok && behind && !q.ball && !!p.ball && p.anime.awaken.active && again && W.ok();
    // target validity: in the air, the other half, no carrier
    const air = await court({ ball: false, at: { x: H0.x + 22, y: H0.y }, others: [{ name: 'Jumper', x: cx, y: cy, ball: true }] });
    await awaken(air.L, air.p);
    air.os[0].requestJump(1);
    air.sim.until(() => !air.os[0].grounded, 1);
    const inAir = air.L.check(air.p, 'a3').reason;
    const mid = COURT.x + COURT.w / 2;
    const other = await court({ ball: false, at: { x: mid - 6, y: H0.y }, others: [{ name: 'Over', x: mid + 10, y: H0.y, ball: true }] });
    await awaken(other.L, other.p);
    const otherHalf = other.L.check(other.p, 'a3').reason;
    const ok = ok1 && notAwake && inAir === 'in air' && otherHalf === 'not your half';
    return { ok, used: r.ok || r.reason, behind, stolen: !!p.ball, carrierHas: !!q.ball, stillAwake: p.anime.awaken.active, again, notAwake, inAir, otherHalf, poss: W.sum() };
  },

  // ---------------------------------------------------------------- Zone: SPEED DRIBBLE
  async speedDribbleZone() {
    const { sim, L, p, W } = await court({});
    const base = { run: p.d.runSpeed, exit: p.d.moves.crossover.exit, width: p.d.moves.crossover.width, push: p.d.sprintPush, ctl: p.d.moveControlSpeed, sprint: p.d.sprintMul };
    const r = await withDev(() => { L.dev.refill(p, 'zone'); return L.activate(p, 'zone'); });
    sim.run(0.1);
    const on = { run: p.d.runSpeed / base.run, exit: p.d.moves.crossover.exit / base.exit, width: p.d.moves.crossover.width / base.width, push: p.d.sprintPush / base.push, ctl: p.d.moveControlSpeed / base.ctl, sprint: p.d.sprintMul / base.sprint };
    // no ball: on-ball speed off, the rest stays
    const drop = L.engine.dropBall(p, { vx: 0, vy: 0, vz: 1 });
    sim.run(0.05);
    const offBall = p.d.runSpeed / base.run;
    sim.run(ZONE.dur + 0.5);
    const after = { run: p.d.runSpeed / base.run, exit: p.d.moves.crossover.exit / base.exit, push: p.d.sprintPush / base.push, active: p.anime.zone.active, statuses: L.status.list(p).filter((s) => s.id.startsWith('flash.')).length };
    const n = (a, b) => Math.abs(a - b) < 1e-6;
    const ok = r.ok && n(on.run, ZONE.run) && n(on.exit, ZONE.exit) && n(on.width, ZONE.width) && n(on.push, ZONE.push) && n(on.ctl, ZONE.control) && n(on.sprint, 1)
      && drop.ok && n(offBall, 1) && !after.active && n(after.run, 1) && n(after.exit, 1) && n(after.push, 1) && after.statuses === 0 && W.ok();
    return { ok, on, offBall, after };
  },

  // ================================================================ shared systems (brief s.6)
  // spam: a second press while the Dash runs and after it is refused; a stun in the prep cancels it before the commit
  // (no cooldown paid, no drive left behind)
  async spamAndCancel() {
    const { sim, L, p, W } = await court({ others: [{ name: 'Stunner', x: H0.x + 40, y: H0.y + 10 }] });
    const r1 = L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
    sim.run(0.1);
    const r2 = L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
    sim.run(0.8);
    const r3_ = L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
    await withDev(() => L.dev.resetCooldowns(p));
    const before = { ...p.pos }, ev = events(L, ['ability:cancel', 'ability:end']);
    const r4 = L.activate(p, 'a1', { dir: { x: 1, y: 0 } });
    sim.run(1 / 60);
    L.engine.stun(p, 0.3, { by: null, name: 'TEST' });
    sim.run(0.8);
    const moved = D2(p.pos, before), cd = L.state(p).slots.a1.cd;
    const cancelled = ev.some((e) => e.ab?.id === 'flash.dash' && (e.type === 'ability:cancel' || /cancel|stun/.test(String(e.why))));
    const ok = r1.ok && !r2.ok && !r3_.ok && r4.ok && cancelled && cd === 0 && moved < 3 && W.ok();
    return { ok, r2: r2.reason, r3: r3_.reason, cancelled, cdAfterCancel: cd, moved: r3(moved), poss: W.sum() };
  },

  // simultaneous: the Quickstep and a defender's steal pressed in the same frame - one change of hands at most, the
  // ball always somewhere legal, nobody holding two
  async simultaneousQuickstepVsSteal() {
    const out = [];
    for (const seed of [2, 5, 8, 13]) {
      const { sim, L, p, W, os } = await court({ seed, face: Math.PI, others: [{ name: 'Thief', x: H0.x + 21, y: H0.y + 0.5, style: 'test' }] });
      const q = os[0], ev = events(L, ['possession']);
      const a = L.activate(p, 'a2', { dir: { x: -1, y: 0 } }), b = L.activate(q, 'a1');
      sim.run(1.6);
      const changes = ev.filter((e) => e.how !== 'grab' || e.from).length;
      out.push({ seed, qs: a.ok || a.reason, steal: b.ok || b.reason, changes, holder: sim.holders()[0]?.name ?? null, ok: W.ok() });
    }
    const ok = out.every((o) => o.ok && o.changes <= 2) && out.some((o) => o.qs === true && o.steal === true);
    return { ok, out };
  },

  // the ball changes hands mid-Dash (a steal in the burst): the run carries on without it, no ball is carried off
  async possessionChangeMidDash() {
    const { sim, L, p, W, os } = await court({ others: [{ name: 'Taker', x: H0.x + 25, y: H0.y - 3 }] });
    const q = os[0];
    const r = L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
    sim.run(0.15);
    const st = L.engine.steal(p, q, { anyPhase: true, how: 'test' });
    sim.run(0.8);
    const ok = r.ok && st.ok && !p.ball && !!q.ball && W.ok() && !L.state(p).slots.a1.active;
    return { ok, steal: st.ok || st.reason, youHave: !!p.ball, takerHas: !!q.ball, poss: W.sum() };
  },

  // a new game in the middle of I HAVE ALREADY WON (full court pushed): the run ends, the bounds come back to the half,
  // nothing of Flash's is left on anyone
  async restartMidRun() {
    const sim = await makeSim({ seed: 4, mode: '1v1', you: { style: 'flash', brain: 'idle' }, opp: { brain: 'idle' } });
    const W = watch(sim), L = sim.layer, p = sim.you;
    sim.run(0.5);
    sim.match.poss.set('live', null, 'test');
    const q = sim.match.opponent;
    if (!q.ball) {
      const h = sim.holders()[0];
      if (h) L.engine.steal(h, q, { anyPhase: true, teammate: true, how: 'test' });
      else L.engine.grab(q, L.engine.looseBalls()[0] || sim.balls.find((b) => !b.heldBy), { anyPhase: true, how: 'test' });
    }
    const B0 = { ...L.engine.bounds() };
    await awaken(L, p);
    sim.run(0.1);
    const hq = L.engine.attackHoop(q);
    place(sim, q, hq.x + 12 * hq.dir, hq.y, Math.PI);
    place(sim, p, hq.x + 24 * hq.dir, hq.y + 6, 0);
    const r = await withDev(() => L.activate(p, 'a3'));
    sim.run(WON.still + WON.zip * 0.5);
    const mid = { active: L.state(p).slots.a3.active };
    sim.newGame();
    sim.run(0.5);
    const B1 = L.engine.bounds();
    const left = L.status.list(p).concat(L.status.list(q)).filter((s) => String(s.id).startsWith('flash.'));
    const ok = r.ok && mid.active && !L.state(p)?.slots.a3?.active && !L.state(sim.you)?.slots.a3?.active && B1.x0 === B0.x0 && B1.x1 === B0.x1 && left.length === 0 && W.double === 0 && W.shared === 0;
    return { ok, r: r.ok || r.reason, mid, bounds: [B0.x0, B0.x1, B1.x0, B1.x1], left: left.map((s) => s.id), poss: W.sum() };
  },

  // frame independence: the same Dash at 30, 60 and 144 fps covers the same ground (sim seconds, 120 Hz substeps)
  async fpsIndependence() {
    const out = {};
    for (const fps of [30, 60, 144]) {
      const { sim, L, p } = await court({});
      const a = { ...p.pos };
      L.activate(p, 'a1', { dir: { x: 0, y: -1 } });
      sim.run(0.8, null, { fps });
      out[fps] = r3(D2(p.pos, a));
    }
    const v = Object.values(out), ok = Math.max(...v) - Math.min(...v) < 0.6;
    return { ok, dist: out };
  },

  // determinism: the same seed gives the same AI-vs-AI Flash game (positions, score, every ability event)
  async determinism() {
    const run = async () => {
      const sim = await makeSim({ seed: 21, you: { style: 'flash' }, opp: { style: 'flash' } });
      const ai = createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: () => false, seed: 21, hooks: sim.hooks, autoLoad: false });
      const log = [];
      sim.layer.bus.on('ability:start', (e) => log.push(`${r3(e.t)}:${e.who.name}:${e.ab.id}`));
      await withDev(async () => { for (const q of [sim.you, sim.opp]) sim.layer.dev.refill(q, 'both'); });
      sim.run(40, null, { stopAtOver: false });
      const sig = `${sim.world.athletes.map((a) => `${r3(a.pos.x)},${r3(a.pos.y)}`).join('|')}#${log.join(';')}`;
      ai.dispose(); sim.dispose();
      return { sig, n: log.length };
    };
    const a = await run(), b = await run();
    return { ok: a.sig === b.sig && a.n > 0, events: a.n, same: a.sig === b.sig };
  },

  // the AI: Flash vs Flash with the Styles AI over long games - every ability used, nothing refused, possession clean
  async aiLongGames() {
    return withDev(async () => {
      const used = {}, games = [];
      for (const seed of [3, 6, 9]) {
        const sim = await makeSim({ seed, you: { style: 'flash' }, opp: { style: 'flash' } });
        const ai = createStylesAI({ layer: sim.layer, world: sim.world, getMatch: () => sim.match, isHuman: () => false, seed, hooks: sim.hooks, autoLoad: false });
        const W = watch(sim);
        let rejected = 0, rt = 0;
        const fails = {};
        sim.layer.bus.on('ability:fail', (e) => { if (e.rejected) { rejected++; fails[e.reason] = (fails[e.reason] || 0) + 1; } });
        sim.layer.bus.on('ability:start', (e) => { used[e.ab.id] = (used[e.ab.id] || 0) + 1; });
        sim.layer.bus.on('awaken:start', () => { used.awaken = (used.awaken || 0) + 1; });
        sim.layer.bus.on('zone:on', () => { used.zone = (used.zone || 0) + 1; });
        sim.run(150, (s) => {
          if ((rt += 1 / 60) > 30) { rt = 0; for (const q of [s.you, s.opp]) s.layer.dev.refill(q, 'both'); }
          if (s.match?.phase === 'over') s.newGame();
        }, { stopAtOver: false });
        games.push({ seed, rejected, fails, double: W.double, shared: W.shared, aiErrors: ai.errors.length, layerErrors: sim.layer.errors.length, busErrors: sim.layer.bus.errors, decisions: ai.stats.decisions, activations: ai.stats.activations });
        ai.dispose(); sim.dispose();
      }
      const need = ['flash.dash', 'flash.quickstep', 'flash.shoot', 'flash.alreadyWon', 'awaken', 'zone'];
      const missing = need.filter((k) => !used[k]);
      const ok = !missing.length && games.every((g) => g.double === 0 && g.shared === 0 && g.aiErrors === 0 && g.layerErrors === 0 && g.busErrors === 0);
      return { ok, used, missing, games };
    });
  },

  // team modes: a 2v2 and a 3v3 of Flash AIs - abilities fire for every team member, possession stays clean
  async teamModes() {
    const out = [];
    for (const size of [2, 3]) {
      const T = await teamSim({ seed: 7 + size, size });
      const used = {}, who = new Set();
      let maxH = 0, shared = 0;
      T.layer.bus.on('ability:start', (e) => { used[e.ab.id] = (used[e.ab.id] || 0) + 1; who.add(e.who); });
      await withDev(async () => {
        for (let i = 0; i < 60 * 90; i++) {
          if (i % (60 * 30) === 0) for (const a of T.world.athletes) if (a.anime) T.layer.dev.refill(a, 'both');
          T.frame();
          const hs = T.world.athletes.filter((a) => a.ball);
          maxH = Math.max(maxH, hs.length); if (new Set(hs.map((a) => a.ball)).size < hs.length) shared++;
          if (T.game.isOver) break;
        }
      });
      out.push({ size, used, athletesUsing: who.size, maxHolders: maxH, shared, aiErrors: T.ai.errors.length, layerErrors: T.layer.errors.length, busErrors: T.layer.bus.errors });
      T.dispose();
    }
    const ok = out.every((o) => o.maxHolders <= 1 && o.shared === 0 && o.aiErrors === 0 && o.layerErrors === 0 && o.busErrors === 0 && o.used['flash.dash'] > 0 && o.athletesUsing >= o.size);
    return { ok, out };
  },
};

// a team game headless (as tests/ai.test.js builds it): every athlete wearing FLASH, the Styles AI driving them all
async function teamSim({ seed = 5, size = 2 }) {
  if (!PROFILES.list.length) await loadProfiles('athletes/');
  setColliders(ARENA_COLLIDERS); setBallSurface(arenaSurface);
  const hoops = HOOPS.map((h) => new Hoop(h)), balls = [];
  const world = new World({ hoops, balls });
  world.stages.push(bodyContact, handContact);
  const env = { people: [], crowd: { hype: 0, streak: 0, misses: 0 }, athletes: world.athletes, world };
  setSpaceAthletes(world.athletes);
  const hooks = { inputs: [], substep: [], events: [], frame: [], freeze: [], camera: [], draw: { ground: [], under: [], over: [], air: [], screen: [] }, post: [] };
  let game = null;
  const S = { world, balls, hooks, onCatch: null, get match() { return game; } };
  const layer = createStylesLayer({ world, balls, hooks, getMatch: () => game, seed });
  const all = Array.from({ length: size }, () => 'flash');
  game = startTeamGame({ world, balls, hoops, env, hooks, surfaceAt: arenaSurface, hookFx: null, profiles: PROFILES, humanController: null, applyStyle: (a, id) => layer.equip(a, id) },
    { size, to: 11, seed, youAI: true, youStyle: 'flash', styles: { home: all, away: all } });
  const ai = createStylesAI({ layer, world, getMatch: () => game, isHuman: () => false, seed, hooks, autoLoad: false });
  const T = { world, layer, ai, game, hooks, S, t: 0 };
  T.frame = () => { T.t += 1 / 60; world.clock = T.t; simFrame(S, 1 / 60, 1 / 60); };
  T.dispose = () => { ai.dispose(); game.stop(); layer.dispose(); };
  return T;
}
