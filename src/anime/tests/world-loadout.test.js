// Directive 11 (W4): Style and Zone picked independently (docs/anime/zones.md). Real play-layer practice courts
// (makeSim { play: true }) with all twelve Styles loaded:
//   api                  zonesFor / validLoadout / layer.equip: any selectable Zone with any Style, exactly as asked;
//                        unknown, hidden (FORMLESS, SHADOW) and test Zones refused; COPYCAT has no recommended Zone
//   components           every Zone declares its components; DEVOUR's Pillage part is Style-specific (THIEF only)
//   jackpotAnimalistic   JACKPOT's moves + ANIMALISTIC's jump / speed / block window, no 777 roll ever; then a switch
//                        to JACKPOT + 777 takes every ANIMALISTIC boost away
//   star777              STAR's moves + 777's outcome (forced 777: speed, range, two dribbles), nothing of ANIMALISTIC
//   flashPosterizer      FLASH + POSTERIZER: the dunk's protection from ordinary blocks and the paint speed, no GIANT
//   copycatDevour        COPYCAT + DEVOUR: the drain, the gain and the block-range cut; no Pillage created, the Pillage
//                        component reported inactive; the cut ends with a switch
//   sniperGoldVision     SNIPER + GOLD VISION: passes, dribbles, one more charge; a Zone-only switch (layer.setZone)
//                        ends it at once
//   giantStreetDribbler  GIANT + STREET DRIBBLER: one more dribble, faster with the ball
//   phantomEmperorVision PHANTOM + EMPEROR VISION: the team's dribble speed, +1 dribble, ankle immunity, the miss roll
//                        on an opponent's shot; a Style switch takes the team buff off the team-mate
//   switchCleanup        DIME's boost a Zone left on a team-mate goes with a switch; refused Zones are reported
//   node tools/anime-test.mjs world-loadout
import { makeSim } from './harness.js';
import { loadStyles, STYLE_IDS, VOL123_IDS } from '../styles/index.js';
import { zonesFor, validLoadout, zoneComponents, getZone, listZones, getStyle, styleAbilityIds } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import { P } from '../parity/index.js';
import { ACT, EV, PROT } from '../play/contracts.js';
import { SHOOT_EV } from '../play/shoot.js';
import { ANIMAL } from '../styles/star/config.js';
import { ANIMAL_STATUS } from '../styles/star/index.js';
import { STATUS as JP_STATUS } from '../styles/jackpot/index.js';
import { ZONE777, PLAY as JP_PLAY } from '../styles/jackpot/config.js';
import { ZONE_SPEED } from '../styles/giant/index.js';
import { DEVOUR } from '../styles/thief/config.js';
import { VISION as GOLD } from '../styles/gold/config.js';
import { STREET } from '../styles/ace/config.js';
import { VISION as EMP, FORCE as EMP_FORCE } from '../styles/emperor/config.js';
import { VISION_TEAM, VISION_SELF } from '../styles/emperor/index.js';
import { DIME_STATUS, dimeBoost } from '../styles/phantom/index.js';

await loadStyles((e, w) => { throw new Error(`${w}: ${e?.message || e}`); });

const NO_STOP = { stopAtOver: false };
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function guard(sim) {
  const G = { twoHolders: 0, bad: null, errors: 0 };
  sim.hooks.frame.push(() => {
    if (sim.world.athletes.filter((a) => a.ball).length > 1) G.twoHolders++;
    const I = sim.play.ball.integrity();
    if (!I.ok && !G.bad) G.bad = I.problems.slice(0, 3);
  });
  G.ok = () => G.twoHolders === 0 && !G.bad && sim.layer.errors.length === 0;
  G.brief = () => ({ twoHolders: G.twoHolders, bad: G.bad, layerErrors: sim.layer.errors.map((e) => `${e.where}: ${e.error?.message || e.error}`).slice(0, 3) });
  return G;
}
// a practice court: you (style + zone, team 0) at { d, s } ft out from the rim, the others listed the same way
async function court({ style, zone, seed = 7, ball = false, at = { d: 25, s: 0 }, others = [] }, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play: true, you: { style, zone, ball, brain: () => ({ hold: true }) } });
  if (!sim.layer.play) sim.layer.play = sim.play;
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, pl = sim.play, h = sim.hoops[0], c = h.rimCenter();
    const spot = (o) => ({ x: c.x + h.dir * o.d, y: c.y + (o.s || 0) });
    const place = (a, o, face = null) => { const q = spot(o); const f = face ?? Math.atan2(c.y - q.y, c.x - q.x); L.engine.blink(a, q.x, q.y, { anywhere: true, stop: true, face: f }); a.facing = a.bodyFacing = f; a.vel.x = a.vel.y = 0; };
    const out = { sim, p, L, pl, h, place, spot };
    for (const o of others) {
      const q = spot(o), a = sim.add({ name: o.name, x: q.x, y: q.y, brain: 'idle', ball: !!o.ball, style: o.style, zone: o.zone });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    place(p, at);
    for (const o of others) place(out[o.name], o);
    if (ball && !p.ball && !sim.world.athletes.some((a) => a.ball)) pl.ball.restart(p, {});
    sim.run(0.1, null, NO_STOP);
    out.G = guard(sim);
    out.run = (s) => sim.run(s, null, NO_STOP);
    out.zoneOn = (who = p) => { who.anime.meter.zone = 1; return L.activate(who, 'zone'); };
    out.ids = (who = p) => (who.anime?.statuses || []).map((s) => s.id);
    return await fn(out);
  } finally { sim.dispose(); }
}
const slotIds = (L, p) => Object.values(L.state(p)?.slots || {}).filter(Boolean).map((s) => s.id);
const REAL = (z) => STYLE_IDS.includes(z.style);

export const tests = {
  async api() {
    // (the twelve of volumes I-III: vol IV's Zones join the list as their Styles land and test themselves)
    const real = listZones().filter((z) => VOL123_IDS.includes(z.style));
    const pickable = real.filter((z) => !z.hidden).map((z) => z.id);
    const OLD = (z) => REAL(z) && VOL123_IDS.includes(z.style);
    const forCopy = zonesFor('copycat').filter(OLD), forStar = zonesFor('star').filter(OLD);
    const out = {
      pickable: pickable.length,
      copycatAll: pickable.every((id) => forCopy.some((z) => z.id === id)) && forCopy.length === pickable.length,
      copycatNoneRecommended: forCopy.every((z) => !z.recommended),
      starFirst: forStar[0]?.id === 'star.animalistic' && forStar[0].recommended && forStar.filter((z) => z.recommended).length === 1,
      hiddenOut: !zonesFor('ace').some((z) => z.id === 'ace.formless' || z.id === 'phantom.shadow'),
      testOut: !zonesFor('star').some((z) => z.id === 'test.zone'),
    };
    const V = (lo) => validLoadout(lo);
    const cases = {
      cross: V({ style: 'star', zone: 'jackpot.777' }),
      none: V({ style: 'star' }),
      copycatNone: V({ style: 'copycat', zone: null }),
      unknownZone: V({ style: 'star', zone: 'nope.zone' }),
      hiddenZone: V({ style: 'ace', zone: 'ace.formless' }),
      limitedOff: V({ style: 'phantom', zone: 'phantom.shadow' }),
      testZone: V({ style: 'star', zone: 'test.zone' }),
      unknownStyle: V({ style: 'nobody', zone: 'star.animalistic' }),
      hiddenStyle: V({ style: 'test', zone: 'test.zone' }),
      badType: V({ style: 'star', zone: 42 }),
    };
    const okCases = cases.cross.ok && cases.cross.zone === 'jackpot.777' && cases.cross.recommended === false
      && cases.none.ok && cases.none.zone === 'star.animalistic' && cases.copycatNone.ok && cases.copycatNone.zone === null
      && !cases.unknownZone.ok && cases.unknownZone.zone === 'star.animalistic' && !cases.hiddenZone.ok && !cases.limitedOff.ok && !cases.testZone.ok
      && !cases.unknownStyle.ok && cases.unknownStyle.style === null && !cases.hiddenStyle.ok && !cases.badType.ok;
    // layer.equip: exactly as asked; a refused Zone falls back to the recommended one and says so
    const eq = await court({ style: 'giant', zone: 'thief.devour' }, async ({ p, L }) => {
      const a = p.anime.zoneId, aRef = p.anime.zoneRefused;
      L.equip(p, 'giant', { zone: 'ace.formless' });
      const b = p.anime.zoneId, bRef = p.anime.zoneRefused?.zone;
      L.equip(p, 'giant', { zone: 'ace.formless', allowHidden: true });
      const c = p.anime.zoneId;
      L.equip(p, 'copycat', { zone: 'star.animalistic' });
      const d = p.anime.zoneId;
      L.equip(p, 'copycat', {});
      const e = p.anime.zoneId;
      return { a, aRef, b, bRef, c, d, e, state: L.state(p).zone?.id };
    });
    const okEq = eq.a === 'thief.devour' && eq.aRef === null && eq.b === 'giant.posterizer' && eq.bRef === 'ace.formless' && eq.c === 'ace.formless'
      && eq.d === 'star.animalistic' && eq.e === null && eq.state === undefined;
    const ok = Object.values(out).slice(1).every((v) => v === true) && pickable.filter((id) => VOL123_IDS.includes(real.find((z) => z.id === id)?.style)).length === 12 && okCases && okEq;
    return { ok, ...out, cases: Object.fromEntries(Object.entries(cases).map(([k, v]) => [k, `${v.ok}:${v.style}/${v.zone}`])), eq };
  },

  async components() {
    const real = listZones().filter((z) => STYLE_IDS.includes(z.style));
    const bad = [];
    for (const Z of real) {
      if (!Z.components?.length) bad.push(`${Z.id}: no components`);
      for (const c of Z.components || []) {
        if (!c.id || !c.text || !['general', 'style'].includes(c.kind) || !c.tag) bad.push(`${Z.id}.${c.id}: malformed`);
        if (c.kind === 'style' && !(c.needs?.ability && getAbility(c.needs.ability)) && !(c.needs?.style && getStyle(c.needs.style))) bad.push(`${Z.id}.${c.id}: needs nothing registered`);
      }
    }
    // (vol I-III's only style component is PILLAGE; vol IV Zones may add their own, checked by `bad` above)
    const styleSpecific = real.filter((Z) => VOL123_IDS.includes(Z.style)).flatMap((Z) => (Z.components || []).filter((c) => c.kind === 'style').map((c) => `${Z.id}.${c.id}`));
    const asCopycat = zoneComponents('thief.devour', 'copycat'), asThief = zoneComponents('thief.devour', 'thief');
    const pill = asCopycat.find((c) => c.id === 'pillage');
    // every general component is active for every Style
    const generalAlways = real.every((Z) => STYLE_IDS.every((s) => zoneComponents(Z.id, s).filter((c) => c.kind === 'general').every((c) => c.active)));
    const ok = !bad.length && styleSpecific.join() === 'thief.devour.pillage' && pill && !pill.active && /THIEF/.test(pill.why) && /PILLAGE/i.test(pill.why)
      && asCopycat.filter((c) => c.kind === 'general').every((c) => c.active) && asThief.every((c) => c.active) && generalAlways
      && styleAbilityIds('thief').includes('thief.pillage') && !styleAbilityIds('copycat').includes('thief.pillage');
    return { ok, bad, styleSpecific, pillage: pill, generalAlways, zones: real.length };
  },

  async jackpotAnimalistic() {
    return court({ style: 'jackpot', zone: 'star.animalistic', ball: true, others: [{ name: 'D', d: 21, s: 0, style: 'lock' }] }, async ({ sim, p, L, run, zoneOn, ids, G }) => {
      const rolls = listen(sim, ['slot:roll', 'zone:on']);
      const base = { jump: P('jump.height', p), blockTo: P('block.active.to', p), run: P('move.run', p) };
      const moves = slotIds(L, p);
      const z = zoneOn(); run(0.2);
      const on = { jump: P('jump.height', p), blockTo: P('block.active.to', p), run: P('move.run', p), statuses: ids().filter((i) => i.startsWith('star.')), outcome: L.state(p).zone?.outcome };
      // JACKPOT's own move works with it on (its own roll, never the Zone's)
      const a1 = L.activate(p, 'a1', {}); run(1.5);
      const zoneRolls = rolls.filter((e) => e.type === 'slot:roll' && e.key === 'jackpot.777').length, ownRolls = rolls.filter((e) => e.type === 'slot:roll' && e.key !== 'jackpot.777').map((e) => e.key);
      // the switch: JACKPOT + 777 - nothing of ANIMALISTIC is left
      L.equip(p, 'jackpot', { zone: 'jackpot.777' }); run(0.1);
      const after = { jump: P('jump.height', p), blockTo: P('block.active.to', p), run: P('move.run', p), statuses: ids().filter((i) => i.startsWith('star.')), zone: p.anime.zoneId };
      rolls.off();
      const ok = z.ok && moves.every((id) => getAbility(id)?.style === 'jackpot') && moves.length >= 2
        && near(on.jump, base.jump * ANIMAL.jump) && near(on.blockTo, base.blockTo * ANIMAL.blockTo) && on.run > base.run && on.outcome === null
        && on.statuses.includes(ANIMAL_STATUS.speed) && on.statuses.includes(ANIMAL_STATUS.body) && zoneRolls === 0 && a1.ok && a1.ab?.style === 'jackpot'
        && near(after.jump, base.jump) && near(after.blockTo, base.blockTo) && near(after.run, base.run) && after.statuses.length === 0 && after.zone === 'jackpot.777' && G.ok();
      return { ok, z: z.ok, moves, base, on, a1: a1.ok ? a1.ab.id : a1.reason, zoneRolls, ownRolls, after, G: G.brief() };
    });
  },

  async star777() {
    return withDev(() => court({ style: 'star', zone: 'jackpot.777' }, async ({ sim, p, L, run, zoneOn, ids, G }) => {
      const rolls = listen(sim, ['slot:roll']);
      const base = { run: P('move.run', p), range: P('shoot.range.max', p), charges: P('dribble.charges', p), jump: P('jump.height', p) };
      L.dev.force(p, 'jackpot.777', 'triple');
      const z = zoneOn(); run(0.2);
      const st = L.state(p);
      const on = { run: P('move.run', p), range: P('shoot.range.max', p), charges: P('dribble.charges', p), jump: P('jump.height', p), ids: ids() };
      const zoneRolls = rolls.filter((e) => e.key === 'jackpot.777');
      rolls.off();
      const moves = slotIds(L, p);
      const ok = z.ok && z.outcome === 'triple' && st.zone.outcome === 'triple' && st.zone.outcomeName === '777' && zoneRolls.length === 1
        && moves.every((id) => getAbility(id)?.style === 'star')
        && near(on.run, base.run * ZONE777.speed) && near(on.range, base.range * JP_PLAY.zoneRange) && near(on.charges, base.charges + JP_PLAY.zoneDribbles)
        && [JP_STATUS.zSpeed, JP_STATUS.zRange, JP_STATUS.zDribble].every((i) => on.ids.includes(i))
        && !on.ids.some((i) => i.startsWith('star.animalistic')) && near(on.jump, base.jump) && G.ok();
      return { ok, z, outcomeName: st.zone.outcomeName, zoneRolls: zoneRolls.length, moves, base, on: { ...on, ids: on.ids.filter((i) => i.startsWith('jackpot') || i.startsWith('star')) }, G: G.brief() };
    }));
  },

  async flashPosterizer() {
    return court({ style: 'flash', zone: 'giant.posterizer', at: { d: 30, s: 0 }, ball: true }, async ({ sim, p, L, pl, run, place, zoneOn, ids, G }) => {
      const giants = () => sim.world.athletes.filter((a) => a.anime?.style?.id === 'giant').length;
      const z = zoneOn(); run(0.2);
      const outside = ids().includes(ZONE_SPEED);
      place(p, { d: 15, s: 0 }); run(0.1);
      const inside = ids().includes(ZONE_SPEED);
      // a dunk with a shot-blocker under the rim who jumps at it (play-giant posterizer, with FLASH dunking)
      place(p, { d: 9, s: 0 });
      const d = sim.add({ name: 'Blocker', brain: 'idle' }); d.animeTeam = 1; place(d, { d: 4, s: 0.8 }, Math.PI); run(0.3);
      const ev = listen(sim, [EV.BLOCK, SHOOT_EV.SCORED, 'giant:zone']);
      const dk = pl.input.press(p, ACT.DUNK, {});
      const prot = { block: false, ability: false }; let jumped = false;
      sim.run(2.5, (S) => {
        if (S.play.actions.is(p, ACT.DUNK)) { if (S.play.protect.has(p, PROT.BLOCK)) prot.block = true; if (S.play.protect.has(p, PROT.BLOCK_ABILITY)) prot.ability = true; }
        if (!jumped && S.play.actions.is(p, ACT.DUNK) && S.play.actions.can(d, ACT.JUMP).ok) { jumped = true; S.play.input.press(d, ACT.JUMP, { toward: { x: p.pos.x, y: p.pos.y } }); }
      }, NO_STOP);
      ev.off();
      const blocks = ev.filter((e) => e.type === EV.BLOCK).length, scored = ev.filter((e) => e.type === SHOOT_EV.SCORED).length, guardOn = ev.some((e) => e.type === 'giant:zone' && e.stage === 'dunkGuard');
      const ok = z.ok && !outside && inside && (dk.ok || dk.buffered) && prot.block && !prot.ability && guardOn && jumped && blocks === 0 && scored === 1 && giants() === 0
        && slotIds(L, p).every((id) => getAbility(id)?.style === 'flash') && G.ok();
      return { ok, z: z.ok, speed: { outside, inside }, dunk: dk.ok ? 'ok' : dk.reason, prot, guardOn, jumped, blocks, scored, giants: giants(), G: G.brief() };
    });
  },

  async copycatDevour() {
    return court({ style: 'copycat', zone: 'thief.devour', others: [{ name: 'A', d: 30, s: 4, style: 'jackpot' }, { name: 'B', d: 20, s: -6, style: 'lock' }] },
      async ({ sim, p, L, pl, run, zoneOn, A, B, G }) => {
        A.anime.meter.zone = 0.5; B.anime.meter.zone = 0.05;
        const base = pl.mods.read(A, 'block.r'), mine0 = p.anime.meter.zone;
        const ev = listen(sim, ['thief:devour']);
        const z = zoneOn(); run(0.1);
        const on = ev.find((e) => e.stage === 'on');
        const cut = pl.mods.read(A, 'block.r');
        const noPillage = !slotIds(L, p).includes('thief.pillage') && !p.anime.abil.has('thief.pillage') && !p.anime.thief
          && !(p.anime.runs || []).some((r) => r.ab.id === 'thief.pillage') && L.styleOf(p).id === 'copycat';
        const pick = L.pick(p, 1);
        const comp = zoneComponents('thief.devour', L.styleOf(p).id);
        // the switch: the cut on the enemies ends with the Zone
        L.equip(p, 'copycat', { zone: 'star.animalistic' }); run(0.1);
        const after = pl.mods.read(A, 'block.r'), left = pl.mods.list(A).length + pl.mods.list(B).length;
        ev.off();
        const res = {
          z: z.ok, drained: on?.drained?.map((x) => `${x.who?.name}:${(+x.amt).toFixed(3)}`), gain: on?.gain, got: on?.got, mine0,
          cut: cut / base, after: after / base, left, noPillage, pick: pick.ok ? 'picked' : pick.reason,
          pillage: comp.find((c) => c.id === 'pillage'), general: comp.filter((c) => c.kind === 'general').every((c) => c.active),
        };
        const drainedA = on?.drained?.find((x) => x.who === A)?.amt ?? 0, drainedB = on?.drained?.find((x) => x.who === B)?.amt ?? 0;
        res.ok = z.ok && near(drainedA, DEVOUR.enemyDrain) && near(drainedB, 0.05) && on.got > 0 && near(cut, base * DEVOUR.blockMul) && near(after, base) && left === 0
          && noPillage && !pick.ok && res.pillage && !res.pillage.active && res.general && G.ok();
        res.G = G.brief();
        return res;
      });
  },

  async sniperGoldVision() {
    return court({ style: 'sniper', zone: 'gold.vision', ball: true }, async ({ sim, p, L, pl, run, zoneOn, G }) => {
      const keys = ['pass.speed', 'dribble.speedMul', 'dribble.distMul', 'dribble.charges'];
      const read = () => Object.fromEntries(keys.map((k) => [k, P(k, p)]));
      const base = read();
      const z = zoneOn(); run(0.1);
      const on = read();
      const ev = listen(sim, ['zone:off']);
      const sw = L.setZone(p, 'sniper.limitless'); run(0.1);
      const after = read(), off = ev.find((e) => e.type === 'zone:off');
      ev.off();
      const ok = z.ok && near(on['pass.speed'], base['pass.speed'] * GOLD.passSpeed) && near(on['dribble.speedMul'], base['dribble.speedMul'] * GOLD.dribbleSpeed)
        && near(on['dribble.distMul'], base['dribble.distMul'] * GOLD.dribbleDist) && near(on['dribble.charges'], base['dribble.charges'] + GOLD.extraDribble)
        && slotIds(L, p).every((id) => getAbility(id)?.style === 'sniper')
        && sw.ok && sw.zone === 'sniper.limitless' && p.anime.zoneId === 'sniper.limitless' && L.styleOf(p).id === 'sniper' && off?.why === 'switch'
        && keys.every((k) => near(after[k], base[k])) && pl.mods.list(p).length === 0 && G.ok();
      return { ok, z: z.ok, base, on, sw, offWhy: off?.why, after, G: G.brief() };
    });
  },

  async giantStreetDribbler() {
    return court({ style: 'giant', zone: 'ace.streetDribbler', ball: true }, async ({ sim, p, L, run, zoneOn, G }) => {
      const base = { charges: P('dribble.charges', p), ballRun: P('move.ballRun', p) };
      const had = !!p.ball;
      const z = zoneOn(); run(0.2);
      const on = { charges: P('dribble.charges', p), ballRun: P('move.ballRun', p) };
      const ok = had && z.ok && near(on.charges, base.charges + STREET.extraDribble) && near(on.ballRun, base.ballRun * STREET.ballSpeed)
        && slotIds(L, p).every((id) => getAbility(id)?.style === 'giant') && G.ok();
      return { ok, had, z: z.ok, base, on, G: G.brief() };
    });
  },

  async phantomEmperorVision() {
    return withDev(() => court({ style: 'phantom', zone: 'emperor.vision', at: { d: 16, s: 6 }, others: [{ name: 'Mate', d: 22, s: -8, team: 0, style: 'jackpot' }, { name: 'Shooter', d: 20, s: 0, team: 1, style: 'lock' }] },
      async ({ sim, p, L, pl, run, zoneOn, ids, Mate, Shooter, G }) => {
        pl.ball.restart(Shooter, {}); run(0.2);
        const base = { mate: P('move.ballRun', Mate), charges: P('dribble.charges', p) };
        const z = zoneOn(); run(0.1);
        const on = { mate: P('move.ballRun', Mate), charges: P('dribble.charges', p), mateStatus: ids(Mate).includes(VISION_TEAM), self: L.status.get(p, VISION_SELF) };
        // the miss roll on the opponent's ordinary shot inside the radius (forced miss)
        const ev = listen(sim, ['emperor:vision', SHOOT_EV.RELEASE]);
        L.dev.force(p, EMP_FORCE.vision, 0);
        const c = sim.hoops[0].rimCenter();
        pl.shoot.begin(Shooter, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
        run(2.6);
        ev.off();
        const roll = ev.find((e) => e.type === 'emperor:vision' && e.stage === 'roll'), rel = ev.find((e) => e.type === SHOOT_EV.RELEASE && e.who === Shooter);
        // the switch: the team buff comes off the team-mate
        L.equip(p, 'giant', {}); run(0.1);
        const after = { mate: P('move.ballRun', Mate), mateStatus: ids(Mate).includes(VISION_TEAM) };
        const ok = z.ok && near(on.mate, base.mate * EMP.teamDribbleSpeed) && on.mateStatus && near(on.charges, base.charges + EMP.extraDribble)
          && !!on.self?.immune?.abilityAnkle && !!on.self?.immune?.failedStealAnkle
          && roll?.miss === true && rel?.odds === 0 && !after.mateStatus && near(after.mate, base.mate)
          && slotIds(L, Mate).every((id) => getAbility(id)?.style === 'jackpot') && G.ok();
        return { ok, z: z.ok, base, on: { ...on, self: !!on.self }, roll: roll ? { miss: roll.miss } : null, odds: rel?.odds ?? null, after, G: G.brief() };
      }));
  },

  async switchCleanup() {
    return court({ style: 'phantom', zone: 'phantom.dime', others: [{ name: 'Mate', d: 22, s: -8, team: 0, style: 'sniper' }] }, async ({ sim, p, L, run, zoneOn, ids, Mate, G }) => {
      const base = P('move.run', Mate);
      const z = zoneOn(); run(0.1);
      dimeBoost(L, p, Mate); run(0.1);
      const boosted = ids(Mate).includes(DIME_STATUS) && P('move.run', Mate) > base;
      // a Zone end alone keeps the boost (its own few seconds: phantom's rule) ...
      L.meters.endZone(p, 'test'); run(0.05);
      const keptOnEnd = ids(Mate).includes(DIME_STATUS);
      // ... a switch takes it off
      L.equip(p, 'star', { zone: 'jackpot.777' }); run(0.1);
      const gone = !ids(Mate).includes(DIME_STATUS) && near(P('move.run', Mate), base);
      // setZone refusals: unknown, hidden; the same Zone is a no-op
      const r1 = L.setZone(p, 'nope'), r2 = L.setZone(p, 'ace.formless'), r3 = L.setZone(p, 'jackpot.777');
      const ok = z.ok && boosted && keptOnEnd && gone && !r1.ok && r1.reason === 'unknown zone' && !r2.ok && r2.reason === 'not available' && r3.ok && r3.same && p.anime.zoneId === 'jackpot.777' && G.ok();
      return { ok, z: z.ok, boosted, keptOnEnd, gone, r1, r2, r3, G: G.brief() };
    });
  },
};
