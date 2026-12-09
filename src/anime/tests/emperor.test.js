// EMPEROR on the Styles layer (the old path: the engine adapter; directive 08 s.17 "Emperor"):
//   node tools/anime-test.mjs emperor
// Real headless games through the harness with the emperor Style; every test watches possession on every substep
// (never two holders, never a shared Ball, never a lost or extra ball).
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { getStyle, validateStyle } from '../core/style.js';
import { getAbility, copyInfo, canCopy } from '../core/ability.js';
import { HOOPS } from '../../config.js';
import { AI, LINK, VISION_TEAM, VISION_SELF, REACH_GUARD } from '../styles/emperor/index.js';
import * as EMP_AI from '../styles/emperor/ai.js';
import { CHAIN, DRIBBLE, DRIVE, UPASS, FORCED, REACH, VISION, FORCE, COPY, AWAKEN } from '../styles/emperor/config.js';
import { threeLineDist } from '../styles/emperor/court.js';
import { registerHints } from '../ai/index.js';

registerHints('emperor', EMP_AI);

const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r3 = (v) => (v == null ? v : Math.round(v * 1000) / 1000);
const H0 = HOOPS[0];
const NO_STOP = { stopAtOver: false };

function watch(sim) {
  const W = { substeps: 0, double: 0, shared: 0, lost: 0, extra: 0, n0: null };
  sim.world.stages.push((w) => {
    W.substeps++;
    const hs = w.athletes.filter((a) => a.ball);
    if (hs.length > 1) W.double++;
    if (new Set(hs.map((a) => a.ball)).size < hs.length) W.shared++;
    const n = sim.balls.filter((b) => !b.test).length + hs.length;
    if (W.n0 == null) W.n0 = n;
    if (n < W.n0) W.lost++; if (n > W.n0) W.extra++;
  });
  W.ok = () => W.double === 0 && W.shared === 0 && W.lost === 0 && W.extra === 0;
  W.sum = () => ({ substeps: W.substeps, double: W.double, shared: W.shared, lost: W.lost, extra: W.extra });
  return W;
}
const place = (sim, p, x, y, face) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
const faceTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
function events(L, types) {
  const out = [];
  const offs = types.map((t) => L.bus.on(t, (e) => out.push({ type: t, ...e })));
  out.off = () => offs.forEach((o) => o());
  return out;
}
// a point D ft out from the rim of hoop 0 (lat across)
const spot = (D, lat = 0) => { const c = H0; return { x: c.x + H0.dir * D, y: c.y + lat }; };
// a practice court: you (Emperor) at `at` with or without the ball, and others [{ name, at, team, ball, face, style }]
// (team 0 = yours, 1 = theirs; the default is theirs)
async function court({ seed = 7, ball = true, at = spot(30), others = [], zone } = {}) {
  const sim = await makeSim({ seed, mode: 'practice', you: { style: 'emperor', ball, brain: 'idle', zone } });
  const p = sim.you, W = watch(sim);
  p.animeTeam = 0;
  place(sim, p, at.x, at.y, faceTo(at, H0));
  const os = others.map((o, i) => {
    const q = sim.add({ name: o.name || `O${i}`, x: o.at.x, y: o.at.y, brain: 'idle', ball: !!o.ball, style: o.style });
    q.animeTeam = o.team ?? 1;
    place(sim, q, o.at.x, o.at.y, o.face ?? faceTo(o.at, o.faceTo || p.pos));
    return q;
  });
  sim.run(0.4, null, NO_STOP);
  return { sim, L: sim.layer, E: sim.layer.engine, p, W, os };
}
const awaken = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });
const zoneOn = (L, p) => withDev(() => { L.dev.refill(p, 'zone'); return L.activate(p, 'zone'); });
const cur = (L, p, slot) => L.abilities.current(p, slot);

export const tests = {
  // ---------------------------------------------------------------- the Style is complete
  registered() {
    const S = getStyle('emperor'), bad = validateStyle('emperor');
    const ids = ['emperor.dribble', 'emperor.drive', 'emperor.fade', 'emperor.ultimatePass', 'emperor.forcedShot', 'emperor.ultimateLayup', 'emperor.reach', 'emperor.nutmeg', 'emperor.defense', 'emperor.emperor'];
    const icons = ids.every((id) => { const a = getAbility(id); return a?.icon?.px?.length === 9 && a.icon.px.every((r) => r.length <= 9) && a.name && a.desc; });
    const ai = [...ids, 'awaken', 'zone'].every((k) => typeof AI[k]?.want === 'function' && typeof AI[k]?.intent === 'function' && AI[k].why);
    // copy metadata: decided on every slot ability, follow-ups withheld (the chain, the conversion, Nutmeg)
    const copy = Object.keys(COPY).every((id) => copyInfo(id).src === 'def' && copyInfo(id).ok === true && copyInfo(id).followups === 'none' && copyInfo(id).why)
      && canCopy('emperor.dribble') === null && canCopy('emperor.drive') !== null;
    const slots = S.slots.a1.onBall === 'emperor.dribble' && S.slots.a2.onBall === 'emperor.ultimatePass' && S.slots.a2.offBall === 'emperor.reach'
      && S.awakening.slots.a3.onBall === 'emperor.emperor' && S.awakening.slots.a3.offBall === 'emperor.defense' && S.awakening.name === AWAKEN.name;
    const ok = !bad.length && icons && ai && copy && slots && S.zones[0] === 'emperor.vision';
    return { ok, bad, icons, ai, copy, slots, drive: canCopy('emperor.drive') };
  },

  // ---------------------------------------------------------------- C: the chain
  // stage 1 needs a confronted defender close in front; it ankle-breaks him and keeps the ball; the slot becomes Drive
  async dribbleStage() {
    const far = await court({ others: [{ at: spot(48), name: 'Far' }] });
    let refused;
    try { refused = far.L.activate(far.p, 'a1'); } finally { far.sim.dispose(); }
    const c = await court({ others: [{ at: spot(24.5), name: 'D' }] });
    try {
      const { sim, L, p, os, W } = c, ev = events(L, ['ability:resolve', 'chain:stage', 'emperor:dribble']);
      const a = { ...p.pos };
      const r = L.activate(p, 'a1');
      sim.run(1.0, null, NO_STOP);
      const res = ev.find((e) => e.type === 'ability:resolve' && e.ab.id === 'emperor.dribble');
      const st = ev.find((e) => e.type === 'chain:stage');
      const ok = refused.ok === false && refused.reason === 'Enemy player must be close to you!' && r.ok && res?.ok && res.result.broke
        && (os[0].down || L.status.has(os[0], 'knockdown')) && !!p.ball && cur(L, p, 'a1') === 'emperor.drive' && st?.stage === 1
        && D2(a, p.pos) > DRIBBLE.backDist * 0.5 && p.pos.x * H0.dir > a.x * H0.dir - 0.01 && W.ok();
      return { ok, refused: refused.reason, r: r.ok ? true : r.reason, result: res?.result, moved: r3(D2(a, p.pos)), slot: cur(L, p, 'a1'), poss: W.sum() };
    } finally { c.sim.dispose(); }
  },

  // the third stage requires the Drive to end near the 3-point line: from several start spots, the Fade unlocks exactly
  // when it did, the chain ends 'gate' otherwise, and the 70 s chain cooldown lands on stage 1 at the chain's end
  async chainGate() {
    const rows = [];
    for (const D of [30, 33, 36, 39, 42]) {
      const c = await court({ at: spot(D), others: [{ at: spot(D - 5.5, 0), name: 'D' }] });
      try {
        const { sim, L, p, E, W } = c, ev = events(L, ['ability:resolve', 'chain:stage', 'chain:end', 'chain:gate']);
        L.activate(p, 'a1'); sim.run(1.0, null, NO_STOP);
        const r2 = L.activate(p, 'a1'); sim.run(1.6, null, NO_STOP);
        const res = ev.find((e) => e.type === 'ability:resolve' && e.ab.id === 'emperor.drive');
        const end = ev.find((e) => e.type === 'chain:end');
        const near = threeLineDist(p.pos.x, p.pos.y, E.attackHoop(p)) <= DRIVE.threeNear;
        const st = L.abilities.stateOf(p, getAbility('emperor.dribble'));
        rows.push({ D, drive: r2.ok, near, resNear: res?.result?.near, fade: cur(L, p, 'a1') === 'emperor.fade', end: end?.why ?? null, cd: r3(st.cd), poss: W.ok(), ball: !!p.ball });
      } finally { c.sim.dispose(); }
    }
    const ok = rows.every((r) => r.drive && r.ball && r.poss && r.fade === !!r.resNear && (r.resNear ? r.end === null : r.end === 'gate' && r.cd > CHAIN.cooldown - 3))
      && rows.some((r) => r.fade) && rows.some((r) => !r.fade);
    return { ok, rows };
  },

  // the whole chain: Dribble -> Drive -> Fade (a shot with no release error), then 70 s on the slot
  async fullChain() {
    let found = null;
    for (const D of [30, 33, 36, 39]) {
      const c = await court({ at: spot(D), others: [{ at: spot(D - 5.5, 0), name: 'D' }] });
      try {
        const { sim, L, p, W } = c, ev = events(L, ['ball:release', 'chain:end', 'emperor:fade']);
        L.activate(p, 'a1'); sim.run(1.0, null, NO_STOP);
        L.activate(p, 'a1'); sim.run(1.6, null, NO_STOP);
        if (cur(L, p, 'a1') !== 'emperor.fade') continue;
        const r = L.activate(p, 'a1');
        let rel = null;
        sim.run(4, () => { rel = ev.find((e) => e.type === 'ball:release' && e.kind === 'shot'); return rel?.ball?.shot?.judged ? true : undefined; }, NO_STOP);
        const end = ev.find((e) => e.type === 'chain:end');
        const st = L.abilities.stateOf(p, getAbility('emperor.dribble'));
        found = { D, r: r.ok, exact: rel?.exact, scored: !!rel?.ball?.scored, end: end?.why, cd: r3(st.cd), flash: ev.some((e) => e.type === 'emperor:fade' && e.stage === 'flash'), poss: W.sum(), ok: W.ok() };
        break;
      } finally { c.sim.dispose(); }
    }
    const ok = !!found && found.r && found.exact && found.scored && found.end === 'done' && found.cd > CHAIN.cooldown - 6 && found.flash && found.ok;
    return { ok, found };
  },

  // ---------------------------------------------------------------- V on ball: Ultimate Pass and its conversion
  // the receiver gets the Zone gain; C / V become Forced Shot / Ultimate Layup; Forced Shot makes ONLY that receiver
  // shoot (another team-mate never does); too far: the official toast
  async ultimatePassForced() {
    const c = await court({ at: spot(30, -6), others: [{ at: spot(20, 8), team: 0, name: 'Mate', faceTo: H0 }, { at: spot(24, -14), team: 0, name: 'Other', faceTo: H0 }, { at: spot(40, 10), name: 'Opp' }] });
    try {
      const { sim, L, p, os, W } = c, [mate, other] = os, ev = events(L, ['ability:resolve', 'ball:release', 'emperor:upass']);
      p.facing = p.bodyFacing = faceTo(p.pos, mate.pos);
      const z0 = mate.anime?.meter?.zone ?? 0;
      const r = L.activate(p, 'a2', { dir: { x: mate.pos.x - p.pos.x, y: mate.pos.y - p.pos.y } });
      sim.run(2.5, () => (mate.ball && cur(L, p, 'a1') === 'emperor.forcedShot' ? true : undefined), NO_STOP);
      const conv = { a1: cur(L, p, 'a1'), a2: cur(L, p, 'a2') };
      const gain = r3((mate.anime?.meter?.zone ?? 0) - z0);
      mate.facing = mate.bodyFacing = faceTo(mate.pos, H0);
      const f = L.activate(p, 'a1');
      let rel = null;
      sim.run(4, () => { rel = ev.find((e) => e.type === 'ball:release' && e.kind === 'shot'); return rel?.ball?.shot?.judged ? true : undefined; }, NO_STOP);
      const ok = r.ok && conv.a1 === 'emperor.forcedShot' && conv.a2 === 'emperor.ultimateLayup' && Math.abs(gain - UPASS.zoneGain) < 0.02 && f.ok
        && rel?.who === mate && !ev.some((e) => e.type === 'ball:release' && e.kind === 'shot' && e.who === other) && cur(L, p, 'a2') === 'emperor.reach' && !LINK.get(p) && W.ok();
      return { ok, r: r.ok, conv, gain, f: f.ok, fWhy: f.reason, shooter: rel?.who?.name, scored: !!rel?.ball?.scored, poss: W.sum() };
    } finally { c.sim.dispose(); }
  },
  async forcedShotTooFar() {
    const c = await court({ at: spot(30, -6), others: [{ at: spot(36, 12), team: 0, name: 'Mate', faceTo: H0 }] });
    try {
      const { sim, L, p, os, W } = c, mate = os[0];
      L.activate(p, 'a2', { dir: { x: mate.pos.x - p.pos.x, y: mate.pos.y - p.pos.y } });
      sim.run(2.5, () => (mate.ball && cur(L, p, 'a1') === 'emperor.forcedShot' ? true : undefined), NO_STOP);
      const f = L.activate(p, 'a1');
      return { ok: f.ok === false && f.reason === 'Team-mate too far away from hoop!' && !!mate.ball && W.ok(), f: f.reason, d: r3(D2(mate.pos, H0)) };
    } finally { c.sim.dispose(); }
  },
  // Ultimate Layup: the receiver passes it straight back, Emperor finishes; the conversion is used up
  async ultimateLayup() {
    const c = await court({ at: spot(14, -5), others: [{ at: spot(24, 10), team: 0, name: 'Mate', faceTo: H0 }] });
    try {
      const { sim, L, p, os, W } = c, mate = os[0], ev = events(L, ['ball:release', 'emperor:ulayup']);
      L.activate(p, 'a2', { dir: { x: mate.pos.x - p.pos.x, y: mate.pos.y - p.pos.y } });
      sim.run(2.5, () => (mate.ball && cur(L, p, 'a2') === 'emperor.ultimateLayup' ? true : undefined), NO_STOP);
      const u = L.activate(p, 'a2');
      let rel = null;
      sim.run(6, () => { rel = ev.find((e) => e.type === 'ball:release' && e.kind === 'shot' && e.who === p); return rel?.ball?.shot?.judged ? true : undefined; }, NO_STOP);
      const st = ev.filter((e) => e.type === 'emperor:ulayup').map((e) => e.stage);
      const ok = u.ok && st.includes('catch') && rel?.who === p && cur(L, p, 'a1') !== 'emperor.forcedShot' && W.ok();
      return { ok, u: u.ok, uWhy: u.reason, stages: st, scored: !!rel?.ball?.scored, poss: W.sum() };
    } finally { c.sim.dispose(); }
  },

  // ---------------------------------------------------------------- V off ball: Reach, then Nutmeg
  // contextual: V without the ball is the Reach; it catches the shot of the opponent he looks at, inside its range,
  // and that unlocks Nutmeg; an opponent shooting while Emperor looks away is not caught
  async reachCatch() {
    const run = async (look) => {
      const c = await court({ ball: false, at: spot(18), others: [{ at: spot(22, 1), name: 'Shooter', ball: true, faceTo: H0 }] });
      try {
        const { sim, L, p, os, E, W } = c, q = os[0];
        place(sim, p, p.pos.x, p.pos.y, look ? faceTo(p.pos, q.pos) : faceTo(q.pos, p.pos));
        const id = cur(L, p, 'a2');
        const r = L.activate(p, 'a2');
        sim.run(0.3, null, NO_STOP);
        E.shoot(q);
        sim.run(2.0, () => (p.ball ? true : undefined), NO_STOP);
        sim.run(0.1, null, NO_STOP);
        return { id, r: r.ok, caught: !!p.ball, nutmeg: cur(L, p, 'a2'), guard: L.status.has(p, REACH_GUARD), poss: W.ok() };
      } finally { c.sim.dispose(); }
    };
    const yes = await run(true), no = await run(false);
    const ok = yes.id === 'emperor.reach' && yes.r && yes.caught && yes.nutmeg === 'emperor.nutmeg' && yes.poss && no.r && !no.caught && no.nutmeg !== 'emperor.nutmeg' && no.poss;
    return { ok, yes, no };
  },

  // ---------------------------------------------------------------- the Awakening needs the ball
  async awakeningNeedsBall() {
    const c = await court({ ball: false });
    try {
      const { L, p } = c;
      const r = await awaken(L, p);
      return { ok: r.ok === false && r.reason === 'Must have ball to awaken!', r: r.reason };
    } finally { c.sim.dispose(); }
  },

  // ---------------------------------------------------------------- the ultimate scores once (old path)
  async ultimateOnce() {
    const c = await court({ at: spot(26), others: [{ at: spot(19, 2), name: 'D1' }, { at: spot(14, -3), name: 'D2' }] });
    try {
      const { sim, L, p, W } = c, ev = events(L, ['ability:resolve', 'ball:release', 'emperor:ult']);
      const a = await awaken(L, p);
      sim.run(0.2, null, NO_STOP);
      const id = cur(L, p, 'a3');
      const r = L.activate(p, 'a3');
      let rel = null;
      sim.run(12, () => { rel = ev.find((e) => e.type === 'ball:release' && e.kind === 'shot' && e.who === p); return rel?.ball?.shot?.judged && ev.some((e) => e.type === 'ability:resolve' && e.ab.id === 'emperor.emperor') ? true : undefined; }, NO_STOP);
      const res = ev.find((e) => e.type === 'ability:resolve' && e.ab.id === 'emperor.emperor');
      const releases = ev.filter((e) => e.type === 'ball:release' && e.kind === 'shot' && e.who === p).length;
      const st = L.abilities.stateOf(p, getAbility('emperor.emperor'));
      const again = L.activate(p, 'a3');
      const ok = a.ok && id === 'emperor.emperor' && r.ok && res?.ok && releases === 1 && !!rel?.ball?.scored && st.uses === 0 && again.ok === false && W.ok();
      return { ok, a: a.reason ?? a.ok, id, r: r.reason ?? r.ok, result: res?.result, why: res ? null : 'no resolve', releases, scored: !!rel?.ball?.scored, uses: st.uses, again: again.reason, poss: W.sum() };
    } finally { c.sim.dispose(); }
  },

  // ---------------------------------------------------------------- the Zone
  // Emperor Vision (old path): a nearby opponent's ordinary shot is rolled once; team modifiers on and then expired
  async visionOldPath() {
    const c = await court({ ball: false, at: spot(16, 6), zone: 'emperor.vision', others: [{ at: spot(20), name: 'Shooter', ball: true, faceTo: H0 }, { at: spot(30, -10), team: 0, name: 'Mate' }] });
    try {
      const { sim, L, p, os, E, W } = c, [q, mate] = os, ev = events(L, ['emperor:vision']);
      const z = await zoneOn(L, p);
      const team = L.status.has(p, VISION_TEAM) && L.status.has(mate, VISION_TEAM) && !L.status.has(q, VISION_TEAM) && L.status.has(p, VISION_SELF);
      await withDev(() => L.dev.force(p, FORCE.vision, 0));
      E.shoot(q);
      sim.run(3, null, NO_STOP);
      const rolls = ev.filter((e) => e.stage === 'roll');
      sim.run(VISION.dur, null, NO_STOP);
      const gone = !L.status.has(p, VISION_TEAM) && !L.status.has(mate, VISION_TEAM) && !L.status.has(p, VISION_SELF);
      const ok = z.ok && team && rolls.length === 1 && rolls[0].miss && rolls[0].caption === VISION.caption && gone && W.ok();
      return { ok, z: z.ok, team, rolls: rolls.map((e) => ({ miss: e.miss, roll: e.roll })), gone, poss: W.sum() };
    } finally { c.sim.dispose(); }
  },
};
